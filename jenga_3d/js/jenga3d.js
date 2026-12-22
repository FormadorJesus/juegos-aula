/**
 * jenga_3d/js/jenga3d.js
 * ============================================================================
 * MOTOR 3D INTERACTIVO Y FÍSICA DE ESTABILIDAD PARA TORRE JENGA 3D
 * ============================================================================
 * - Renderizado 3D en perspectiva sobre Canvas 2D HD (sin dependencias externas)
 * - Órbita 360° libre (arrastrar ratón/táctil), inclinación vertical y zoom
 * - Ordenación BSP exacta por niveles respecto a la altura de cámara (0 solapamientos)
 * - Textura procedural de veta de madera con iluminación cálida y oclusión
 * - Selección exacta por polígono proyectado (picking 3D fiable desde cualquier ángulo)
 * - Extracción limpia animada, desplazamiento de niveles superiores al fallar,
 *   cálculo real de centro de masas / inestabilidad y derrumbe 3D con rebotes.
 */
(function (root) {
  'use strict';

  const BLOCK_L = 3.0;     // Longitud de ficha (eje largo)
  const BLOCK_W = 0.96;    // Anchura de ficha (3 fichas + holgura = ~3.0)
  const BLOCK_H = 0.60;    // Altura de ficha
  const SLOT_GAP = 1.015;  // Separación entre centros de ranuras (-1, 0, +1)

  // Paletas cálidas de madera natural (arce, haya, roble, cedro)
  const WOOD_PALETTES = [
    { name: 'arce',  base: [232, 192, 138], grain: 'rgba(148, 92, 38, 0.20)', edge: 'rgba(255, 240, 212, 0.45)' },
    { name: 'haya',  base: [219, 171, 114], grain: 'rgba(132, 78, 30, 0.22)', edge: 'rgba(255, 232, 198, 0.40)' },
    { name: 'roble', base: [204, 152, 96],  grain: 'rgba(112, 64, 22, 0.24)', edge: 'rgba(250, 222, 182, 0.36)' },
    { name: 'cedro', base: [192, 138, 84],  grain: 'rgba(98, 52, 18, 0.24)',  edge: 'rgba(246, 210, 168, 0.34)' }
  ];

  // 8 vértices locales de un prisma centrado en (0,0,0) de dimensiones (hx*2, hy*2, hz*2)
  const UNIT_VERTS = [
    [-1, -1, -1], [ 1, -1, -1], [ 1,  1, -1], [-1,  1, -1],
    [-1, -1,  1], [ 1, -1,  1], [ 1,  1,  1], [-1,  1,  1]
  ];

  // 6 caras del cubo con índices en sentido CCW visto desde fuera y normal local
  const CUBE_FACES = [
    { idx: [4, 5, 6, 7], n: [ 0,  0,  1], kind: 'side' },   // +Z
    { idx: [1, 0, 3, 2], n: [ 0,  0, -1], kind: 'side' },   // -Z
    { idx: [5, 1, 2, 6], n: [ 1,  0,  0], kind: 'side' },   // +X
    { idx: [0, 4, 7, 3], n: [-1,  0,  0], kind: 'side' },   // -X
    { idx: [3, 7, 6, 2], n: [ 0,  1,  0], kind: 'top'  },   // +Y (superior)
    { idx: [0, 1, 5, 4], n: [ 0, -1,  0], kind: 'bottom' }  // -Y (inferior)
  ];

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hashSeed(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function normalize3(v) {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  // Rotación Euler XYZ sobre un punto 3D
  function rotateEuler(p, rx, ry, rz) {
    let x = p[0], y = p[1], z = p[2];
    if (rx) {
      const c = Math.cos(rx), s = Math.sin(rx);
      const ny = y * c - z * s;
      const nz = y * s + z * c;
      y = ny; z = nz;
    }
    if (ry) {
      const c = Math.cos(ry), s = Math.sin(ry);
      const nx = x * c + z * s;
      const nz = -x * s + z * c;
      x = nx; z = nz;
    }
    if (rz) {
      const c = Math.cos(rz), s = Math.sin(rz);
      const nx = x * c - y * s;
      const ny = x * s + y * c;
      x = nx; y = ny;
    }
    return [x, y, z];
  }

  function pointInPoly2D(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y;
      const xj = pts[j].x, yj = pts[j].y;
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  class Jenga3DEngine {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = Object.assign({
        layers: 15,
        sensitivity: 'normal', // 'normal' | 'tensa'
        onBlockClick: null,
        onHoverChange: null,
        onStabilityChange: null,
        onCollapseComplete: null,
        onWoodImpact: null
      }, options || {});

      // Cámara orbital 3D
      this.camera = {
        yaw: 0.68,
        targetYaw: 0.68,
        pitch: 0.34,
        targetPitch: 0.34,
        distance: 14.5,
        targetDistance: 14.5,
        targetY: 4.5,
        aimY: 4.5,
        fov: 520,
        autoRotate: false
      };

      // Iluminación cálida de taller
      this.lightDir = normalize3([0.52, 0.78, 0.44]);
      this.fillLightDir = normalize3([-0.65, 0.25, -0.55]);

      // Estado de la torre
      this.layersCount = this.opts.layers;
      this.sensitivity = this.opts.sensitivity;
      this.blocks = [];
      this.hoveredId = null;
      this.selectedId = null;
      this.interactive = true;

      // Estabilidad física y balanceo
      this.instability = 0;        // 0..100
      this.leanX = 0;              // Inclinación acumulada en X (radianes)
      this.leanZ = 0;              // Inclinación acumulada en Z (radianes)
      this.targetLeanX = 0;
      this.targetLeanZ = 0;
      this.leanDirX = 0.72;        // Dirección dominante de desequilibrio
      this.leanDirZ = 0.69;
      this.criticalLayer = 0;
      this.swayPhase = 0;
      this.joltEnergy = 0;

      // Animaciones activas
      this.extracting = null;      // { block, dir, progress, onDone }
      this.collapsed = false;
      this.collapseTime = 0;
      this.collapseNotified = false;
      this.dustParticles = [];

      // Caché de polígonos visibles para hit-testing preciso
      this.hitFaces = [];

      // Control de puntero (arrastre 3D vs toque)
      this.pointer = {
        down: false,
        id: null,
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        moved: false,
        vx: 0,
        vy: 0
      };

      this.width = 800;
      this.height = 600;
      this.dpr = 1;
      this._rafId = null;
      this._lastTs = 0;

      this._bindEvents();
      this.resize();
      this.resetTower(this.layersCount, this.sensitivity);
      this.start();
    }

    setInteractive(flag) {
      this.interactive = Boolean(flag);
      if (!this.interactive) {
        this.hoveredId = null;
        this.canvas.style.cursor = 'grab';
      }
    }

    setAutoRotate(flag) {
      this.camera.autoRotate = Boolean(flag);
    }

    rotateBy(deltaYaw) {
      this.camera.autoRotate = false;
      this.camera.targetYaw += deltaYaw;
    }

    setViewPreset(preset) {
      this.camera.autoRotate = false;
      if (preset === 'front') {
        this.camera.targetPitch = 0.24;
        this.camera.targetDistance = this._defaultDistance();
      } else if (preset === 'top') {
        this.camera.targetPitch = 0.96;
        this.camera.targetDistance = this._defaultDistance() * 1.12;
      } else if (preset === 'low') {
        this.camera.targetPitch = 0.12;
        this.camera.targetDistance = this._defaultDistance() * 0.92;
      }
    }

    zoomBy(delta) {
      this.camera.targetDistance = clamp(this.camera.targetDistance + delta, 8.5, 24.5);
    }

    _defaultDistance() {
      return 10.8 + this.layersCount * 0.34;
    }

    resetTower(layersCount, sensitivity) {
      if (layersCount) this.layersCount = layersCount;
      if (sensitivity) this.sensitivity = sensitivity;

      this.blocks = [];
      this.hoveredId = null;
      this.selectedId = null;
      this.extracting = null;
      this.collapsed = false;
      this.collapseTime = 0;
      this.collapseNotified = false;
      this.dustParticles = [];
      this.instability = 0;
      this.leanX = 0;
      this.leanZ = 0;
      this.targetLeanX = 0;
      this.targetLeanZ = 0;
      this.joltEnergy = 0;

      // Dirección aleatoria inicial de tendencia natural de la torre
      const ang = Math.random() * Math.PI * 2;
      this.leanDirX = Math.cos(ang);
      this.leanDirZ = Math.sin(ang);

      let idCounter = 1;
      for (let layer = 0; layer < this.layersCount; layer++) {
        const axis = layer % 2 === 0 ? 'x' : 'z';
        for (let slot = -1; slot <= 1; slot++) {
          const seed = layer * 13 + (slot + 2) * 31 + idCounter;
          const woodIdx = (layer + slot + 4 + Math.floor(hashSeed(seed) * 2)) % WOOD_PALETTES.length;
          // Microimperfección artesanal realista
          const microX = (hashSeed(seed + 1) - 0.5) * 0.024;
          const microZ = (hashSeed(seed + 2) - 0.5) * 0.024;
          const microRot = (hashSeed(seed + 3) - 0.5) * 0.008;

          this.blocks.push({
            id: idCounter++,
            layer,
            slot,          // -1 (izq), 0 (centro), +1 (der)
            axis,          // 'x' = largo en X, 'z' = largo en Z
            woodIdx,
            seed,
            removed: false,
            offsetX: microX,
            offsetZ: microZ,
            targetOffsetX: microX,
            targetOffsetZ: microZ,
            rotY: microRot,
            targetRotY: microRot,
            hoverPull: 0,
            pullOut: 0,
            pullDir: 1,
            alpha: 1,
            joltFlash: 0,
            // Física de derrumbe 3D
            px: 0, py: 0, pz: 0,
            vx: 0, vy: 0, vz: 0,
            rx: 0, ry: 0, rz: 0,
            vrx: 0, vry: 0, vrz: 0,
            bounced: 0
          });
        }
      }

      const towerHeight = this.layersCount * BLOCK_H;
      this.camera.targetY = towerHeight * 0.48;
      this.camera.aimY = towerHeight * 0.48;
      this.camera.targetDistance = this._defaultDistance();
      this.camera.distance = this.camera.targetDistance;
      this.camera.targetPitch = 0.34;

      this.recomputeStability();
    }

    getBlockById(id) {
      return this.blocks.find((b) => b.id === id) || null;
    }

    getLayerBlocks(layer) {
      return this.blocks.filter((b) => !b.removed && b.layer === layer);
    }

    getTopOccupiedLayer() {
      let maxL = 0;
      for (let i = 0; i < this.blocks.length; i++) {
        if (!this.blocks[i].removed && this.blocks[i].layer > maxL) {
          maxL = this.blocks[i].layer;
        }
      }
      return maxL;
    }

    /**
     * Comprueba si una ficha se puede tocar/extraer y su nivel de riesgo.
     */
    inspectBlock(block) {
      if (!block || block.removed) {
        return { removable: false, reason: 'Ya extraída', risk: 'none' };
      }
      const topLayer = this.getTopOccupiedLayer();
      if (block.layer >= topLayer) {
        return { removable: false, reason: 'Nivel superior (corona bloqueada)', risk: 'locked' };
      }
      const siblings = this.getLayerBlocks(block.layer);
      if (siblings.length <= 1) {
        return { removable: false, reason: 'Último pilar del nivel', risk: 'locked' };
      }

      // Evaluar riesgo si se extrae o si se falla
      const remainingAfter = siblings.filter((b) => b.id !== block.id);
      const layersAbove = topLayer - block.layer;
      let risk = 'bajo';
      let riskLabel = 'Riesgo bajo';

      if (remainingAfter.length === 1) {
        if (remainingAfter[0].slot === 0) {
          risk = layersAbove >= 8 ? 'medio' : 'bajo';
          riskLabel = risk === 'medio' ? 'Riesgo medio' : 'Riesgo bajo';
        } else {
          risk = 'alto';
          riskLabel = '¡Riesgo alto! (apoyo lateral)';
        }
      } else if (layersAbove >= 10) {
        risk = 'medio';
        riskLabel = 'Riesgo medio (base baja)';
      }

      return {
        removable: true,
        reason: '',
        risk,
        riskLabel,
        layersAbove,
        siblingsCount: siblings.length,
        slotName: block.slot === 0 ? 'Central' : (block.slot === -1 ? 'Izquierda' : 'Derecha')
      };
    }

    selectBlock(id) {
      this.selectedId = id;
    }

    clearSelection() {
      this.selectedId = null;
    }

    /**
     * Animación de extracción limpia cuando el jugador ACIERTA la operación.
     */
    extractBlockClean(blockId, onDone) {
      const block = this.getBlockById(blockId);
      if (!block || block.removed) {
        if (onDone) onDone();
        return;
      }

      // Sacar la ficha hacia el lado más cercano a la cámara para efecto visual claro
      const camDirX = Math.sin(this.camera.yaw);
      const camDirZ = Math.cos(this.camera.yaw);
      const dir = block.axis === 'x'
        ? (camDirX >= 0 ? 1 : -1)
        : (camDirZ >= 0 ? 1 : -1);

      this.selectedId = block.id;
      this.extracting = {
        block,
        dir,
        progress: 0,
        onDone: () => {
          block.removed = true;
          block.pullOut = 0;
          block.alpha = 0;
          this.selectedId = null;
          this.extracting = null;
          // Recalcular estabilidad real tras quitar el soporte (pero sin derrumbar sola en acierto limpio)
          this.recomputeStability({ capBelowCollapse: true });
          if (onDone) onDone(this.getStabilitySnapshot());
        }
      };
    }

    /**
     * Cuando el jugador FALLA la operación:
     * desplaza todas las fichas que están POR ENCIMA de la ficha tocada,
     * incrementa el desequilibrio y dispara el derrumbe si supera el límite crítico.
     */
    applyFailureDisplacement(blockId) {
      const block = this.getBlockById(blockId);
      if (!block) return { collapsed: false, displacedCount: 0, instability: this.instability };

      const sensMul = this.sensitivity === 'tensa' ? 1.28 : 1.0;

      // Rotar ligeramente la dirección de desequilibrio pero manteniendo coherencia acumulativa
      const jitterAng = (Math.random() - 0.5) * 0.52;
      const cosA = Math.cos(jitterAng), sinA = Math.sin(jitterAng);
      const ndx = this.leanDirX * cosA - this.leanDirZ * sinA;
      const ndz = this.leanDirX * sinA + this.leanDirZ * cosA;
      const nlen = Math.hypot(ndx, ndz) || 1;
      this.leanDirX = ndx / nlen;
      this.leanDirZ = ndz / nlen;

      // Si el nivel tocado tiene apoyo lateral desequilibrado, empujar hacia el lado débil
      const siblings = this.getLayerBlocks(block.layer);
      let avgSlot = 0;
      siblings.forEach((b) => { avgSlot += b.slot; });
      avgSlot /= Math.max(1, siblings.length);
      if (Math.abs(avgSlot) > 0.25) {
        if (block.axis === 'x') {
          this.leanDirZ = lerp(this.leanDirZ, -Math.sign(avgSlot), 0.45);
        } else {
          this.leanDirX = lerp(this.leanDirX, -Math.sign(avgSlot), 0.45);
        }
        const l2 = Math.hypot(this.leanDirX, this.leanDirZ) || 1;
        this.leanDirX /= l2;
        this.leanDirZ /= l2;
      }

      // Sacudir ligeramente la ficha tocada (se quedó atascada)
      block.joltFlash = 1.0;
      block.targetRotY += (Math.random() - 0.5) * 0.05;

      // Desplazar TODAS las fichas estrictamente POR ENCIMA de block.layer
      const topLayer = this.getTopOccupiedLayer();
      const totalAboveLayers = Math.max(1, topLayer - block.layer);
      let displacedCount = 0;

      // Base de desplazamiento por fallo: cuanto más abajo esté la ficha fallada, mayor impacto
      const heightFactor = 0.78 + (totalAboveLayers / Math.max(1, this.layersCount)) * 0.65;
      const baseShift = 0.165 * sensMul * heightFactor;

      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        if (b.removed || b.layer <= block.layer) continue;

        const relLayer = b.layer - block.layer; // 1, 2, 3...
        const cascade = 0.65 + (relLayer / totalAboveLayers) * 0.85;
        const perBlockNoiseX = (Math.random() - 0.5) * 0.085 * sensMul;
        const perBlockNoiseZ = (Math.random() - 0.5) * 0.085 * sensMul;

        b.targetOffsetX += this.leanDirX * baseShift * cascade + perBlockNoiseX;
        b.targetOffsetZ += this.leanDirZ * baseShift * cascade + perBlockNoiseZ;
        b.targetRotY += (Math.random() - 0.5) * 0.075 * sensMul * (0.6 + 0.4 * cascade);
        b.joltFlash = 1.0;
        displacedCount++;
      }

      // Partículas de polvo de madera en el plano de cizalladura
      const shearY = (block.layer + 1) * BLOCK_H;
      for (let p = 0; p < 16; p++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.6 + Math.random() * 1.1;
        this.dustParticles.push({
          x: Math.cos(a) * r,
          y: shearY + (Math.random() - 0.5) * 0.25,
          z: Math.sin(a) * r,
          vx: Math.cos(a) * (0.8 + Math.random() * 1.2),
          vy: 0.4 + Math.random() * 1.1,
          vz: Math.sin(a) * (0.8 + Math.random() * 1.2),
          life: 0.7 + Math.random() * 0.45,
          maxLife: 1.15,
          size: 2.5 + Math.random() * 2.5
        });
      }

      this.joltEnergy = 1.0;
      this.selectedId = null;

      // Recalcular estabilidad física real
      const snap = this.recomputeStability({ capBelowCollapse: false });

      if (snap.instability >= 100) {
        this.triggerCollapse(this.criticalLayer);
      }

      return {
        collapsed: this.collapsed,
        displacedCount,
        instability: snap.instability,
        criticalLayer: snap.criticalLayer
      };
    }

    /**
     * Calcula la estabilidad real capa por capa:
     * - Centro de masas acumulado de los bloques superiores
     * - Margen respecto al polígono/intervalo de apoyo del nivel inferior
     * - Penalización por pilares laterales únicos y desplazamiento acumulado
     */
    recomputeStability(options) {
      const opts = options || {};
      const sensMul = this.sensitivity === 'tensa' ? 1.22 : 1.0;
      const topLayer = this.getTopOccupiedLayer();

      let maxLayerStress = 0;
      let worstLayer = 0;
      let weightedLeanX = 0;
      let weightedLeanZ = 0;
      let totalShiftEnergy = 0;
      let activeBlocksCount = 0;

      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        if (b.removed) continue;
        activeBlocksCount++;
        totalShiftEnergy += Math.hypot(b.targetOffsetX, b.targetOffsetZ);
      }

      for (let layer = 0; layer < topLayer; layer++) {
        const support = this.getLayerBlocks(layer);
        if (support.length === 0) {
          maxLayerStress = 1.5;
          worstLayer = layer;
          break;
        }

        // Centro de masas de todos los bloques por encima de `layer`
        let sumX = 0, sumZ = 0, countAbove = 0;
        for (let i = 0; i < this.blocks.length; i++) {
          const b = this.blocks[i];
          if (b.removed || b.layer <= layer) continue;
          const nom = this._nominalCenter(b, true);
          sumX += nom.x;
          sumZ += nom.z;
          countAbove++;
        }
        if (countAbove === 0) continue;

        const comX = sumX / countAbove;
        const comZ = sumZ / countAbove;

        // Extensión del apoyo real en este nivel
        let minX = Infinity, maxX = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;
        for (let s = 0; s < support.length; s++) {
          const sb = support[s];
          const nom = this._nominalCenter(sb, true);
          const hx = sb.axis === 'x' ? BLOCK_L * 0.5 : BLOCK_W * 0.5;
          const hz = sb.axis === 'z' ? BLOCK_L * 0.5 : BLOCK_W * 0.5;
          minX = Math.min(minX, nom.x - hx);
          maxX = Math.max(maxX, nom.x + hx);
          minZ = Math.min(minZ, nom.z - hz);
          maxZ = Math.max(maxZ, nom.z + hz);
        }

        // Margen real de seguridad: distancia del centro de masas al borde más cercano del apoyo
        const marginX = Math.min(comX - minX, maxX - comX);
        const marginZ = Math.min(comZ - minZ, maxZ - comZ);

        // Con 3 fichas completas el margen nominal es ~1.5; con 2 (centro+lado) es ~0.5;
        // si margin <= 0 el centro de masas se salió del apoyo (vuelco físico).
        const safeRef = 0.78;
        const edgeStressX = marginX <= 0
          ? 1.15 + Math.abs(marginX) * 0.9
          : Math.pow(clamp(1 - marginX / safeRef, 0, 1), 1.65);
        const edgeStressZ = marginZ <= 0
          ? 1.15 + Math.abs(marginZ) * 0.9
          : Math.pow(clamp(1 - marginZ / safeRef, 0, 1), 1.65);

        // Penalización estructural moderada según los apoyos restantes en este nivel
        let pillarPenalty = 0;
        if (support.length === 1) {
          pillarPenalty = support[0].slot === 0 ? 0.16 : 0.52;
        } else if (support.length === 2) {
          const slotsSum = support[0].slot + support[1].slot;
          pillarPenalty = Math.abs(slotsSum) > 0 ? 0.04 : 0.02;
        }

        const edgeCombined = Math.max(edgeStressX, edgeStressZ) * 0.72 + Math.min(edgeStressX, edgeStressZ) * 0.28;
        const layerStress = (edgeCombined + pillarPenalty) * sensMul;
        if (layerStress > maxLayerStress) {
          maxLayerStress = layerStress;
          worstLayer = layer;
          weightedLeanX = comX - (minX + maxX) * 0.5;
          weightedLeanZ = comZ - (minZ + maxZ) * 0.5;
        }
      }

      // Aporte del desplazamiento acumulado por fallos (restando la microimperfección artesanal inicial ~0.014)
      const avgShift = Math.max(0, (totalShiftEnergy / Math.max(1, activeBlocksCount)) - 0.022);
      const shiftStress = (avgShift / 0.42) * 0.82 * sensMul;

      let rawInstability = Math.max(maxLayerStress * 86, maxLayerStress * 42 + shiftStress * 78);
      if (avgShift === 0 && maxLayerStress < 0.04) {
        rawInstability = 0;
      }
      if (opts.capBelowCollapse && rawInstability >= 90) {
        // En extracción limpia nunca se derrumba sola: queda al límite con mucha tensión
        rawInstability = Math.min(88, Math.max(this.instability + 4, 80));
      }

      this.instability = clamp(Math.round(rawInstability), 0, 100);
      this.criticalLayer = worstLayer;

      // Inclinación visual suave de la torre (en radianes) proporcional a la inestabilidad
      const leanMag = (this.instability / 100) * 0.085;
      const lLen = Math.hypot(weightedLeanX, weightedLeanZ);
      const dirX = lLen > 0.02 ? weightedLeanX / lLen : this.leanDirX;
      const dirZ = lLen > 0.02 ? weightedLeanZ / lLen : this.leanDirZ;
      this.targetLeanX = dirX * leanMag;
      this.targetLeanZ = dirZ * leanMag;

      const snap = this.getStabilitySnapshot();
      if (typeof this.opts.onStabilityChange === 'function') {
        this.opts.onStabilityChange(snap);
      }
      return snap;
    }

    getStabilitySnapshot() {
      const remaining = this.blocks.filter((b) => !b.removed).length;
      const extracted = this.blocks.length - remaining;
      let status = 'estable';
      if (this.collapsed || this.instability >= 100) status = 'derrumbada';
      else if (this.instability >= 75) status = 'critica';
      else if (this.instability >= 45) status = 'inestable';
      return {
        instability: this.instability,
        stability: Math.max(0, 100 - this.instability),
        status,
        criticalLayer: this.criticalLayer,
        remaining,
        extracted
      };
    }

    /**
     * Dispara el derrumbe físico 3D de la torre a partir del nivel crítico.
     */
    triggerCollapse(pivotLayer) {
      if (this.collapsed) return;
      this.collapsed = true;
      this.collapseTime = 0;
      this.collapseNotified = false;
      this.hoveredId = null;
      this.selectedId = null;
      this.interactive = false;

      const fallDirX = this.leanDirX || 0.7;
      const fallDirZ = this.leanDirZ || 0.7;
      const pivotY = Math.max(0, pivotLayer) * BLOCK_H;

      // Alejar suavemente la cámara para ver toda la caída
      this.camera.targetDistance = clamp(this._defaultDistance() * 1.28, 13, 23);
      this.camera.targetPitch = 0.42;

      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        if (b.removed) continue;

        const world = this._blockStandingTransform(b);
        b.px = world.x;
        b.py = world.y;
        b.pz = world.z;
        b.rx = world.rx;
        b.ry = world.ry;
        b.rz = world.rz;

        const heightAbovePivot = Math.max(0.25, b.py - pivotY);
        const isAbove = b.layer >= pivotLayer;
        const push = isAbove
          ? (1.8 + heightAbovePivot * 0.78)
          : (0.45 + Math.random() * 0.9);

        b.vx = fallDirX * push + (Math.random() - 0.5) * 2.6;
        b.vz = fallDirZ * push + (Math.random() - 0.5) * 2.6;
        b.vy = isAbove ? (0.4 + Math.random() * 1.3) : (0.1 + Math.random() * 0.5);

        b.vrx = (Math.random() - 0.5) * 4.5 + fallDirZ * (isAbove ? 2.4 : 0.7);
        b.vry = (Math.random() - 0.5) * 3.8;
        b.vrz = (Math.random() - 0.5) * 4.5 - fallDirX * (isAbove ? 2.4 : 0.7);
        b.bounced = 0;
      }

      // Nube dramática de virutas/polvo
      for (let p = 0; p < 34; p++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.3 + Math.random() * 1.6;
        this.dustParticles.push({
          x: Math.cos(a) * r,
          y: pivotY + Math.random() * 3.5,
          z: Math.sin(a) * r,
          vx: fallDirX * 2.5 + Math.cos(a) * (1.2 + Math.random() * 2.0),
          vy: 1.0 + Math.random() * 2.8,
          vz: fallDirZ * 2.5 + Math.sin(a) * (1.2 + Math.random() * 2.0),
          life: 1.0 + Math.random() * 0.8,
          maxLife: 1.8,
          size: 3 + Math.random() * 3.5
        });
      }
    }

    _nominalCenter(b, useTarget) {
      const ox = useTarget ? b.targetOffsetX : b.offsetX;
      const oz = useTarget ? b.targetOffsetZ : b.offsetZ;
      const slotOffset = b.slot * SLOT_GAP;
      if (b.axis === 'x') {
        return { x: ox, z: slotOffset + oz };
      }
      return { x: slotOffset + ox, z: oz };
    }

    _blockStandingTransform(b) {
      const base = this._nominalCenter(b, false);
      const y = b.layer * BLOCK_H + BLOCK_H * 0.5;
      const hRatio = y / Math.max(1, this.layersCount * BLOCK_H);

      // Oscilación sutil proporcional a la inestabilidad + sacudida reciente
      const swayAmp = (this.instability > 25 ? (this.instability - 20) / 80 : 0) * 0.022 + this.joltEnergy * 0.036;
      const swayX = Math.sin(this.swayPhase * 3.6) * swayAmp * hRatio * hRatio;
      const swayZ = Math.cos(this.swayPhase * 2.9) * swayAmp * hRatio * hRatio;

      const totalLeanX = this.leanX * hRatio * hRatio + swayX;
      const totalLeanZ = this.leanZ * hRatio * hRatio + swayZ;

      // Extracción / hover a lo largo del eje largo de la ficha
      const slideDist = b.pullOut * 3.85 + b.hoverPull * 0.24;
      const pullX = b.axis === 'x' ? slideDist * b.pullDir : 0;
      const pullZ = b.axis === 'z' ? slideDist * b.pullDir : 0;

      return {
        x: base.x + totalLeanX * y * 1.45 + pullX,
        y,
        z: base.z + totalLeanZ * y * 1.45 + pullZ,
        rx: totalLeanZ * 1.1,
        ry: b.rotY,
        rz: -totalLeanX * 1.1
      };
    }

    /* ========================================================================
     * PROYECCIÓN 3D Y CÁMARA
     * ======================================================================== */
    _computeCameraBasis() {
      const yaw = this.camera.yaw;
      const pitch = this.camera.pitch;
      const dist = this.camera.distance;
      const target = [0, this.camera.aimY, 0];

      const camPos = [
        target[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
        target[1] + Math.sin(pitch) * dist,
        target[2] + Math.cos(yaw) * Math.cos(pitch) * dist
      ];

      const forward = normalize3([
        target[0] - camPos[0],
        target[1] - camPos[1],
        target[2] - camPos[2]
      ]);
      const worldUp = [0, 1, 0];
      const right = normalize3(cross3(forward, worldUp));
      const up = cross3(right, forward);

      const scale = Math.min(this.width, this.height) * 0.92;
      return { camPos, forward, right, up, scale, cx: this.width * 0.5, cy: this.height * 0.54 };
    }

    _project(p, cam) {
      const dx = p[0] - cam.camPos[0];
      const dy = p[1] - cam.camPos[1];
      const dz = p[2] - cam.camPos[2];

      const vx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
      const vy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
      const vz = dx * cam.forward[0] + dy * cam.forward[1] + dz * cam.forward[2];

      if (vz <= 0.25) return null;
      const factor = cam.scale / vz;
      return {
        x: cam.cx + vx * factor,
        y: cam.cy - vy * factor,
        z: vz
      };
    }

    /* ========================================================================
     * BUCLE DE ACTUALIZACIÓN Y RENDERIZADO
     * ======================================================================== */
    start() {
      if (this._rafId) return;
      this._lastTs = performance.now();
      const loop = (ts) => {
        const dt = Math.min(0.05, (ts - this._lastTs) / 1000);
        this._lastTs = ts;
        this._update(dt);
        this._render();
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }

    destroy() {
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      this._unbindEvents();
    }

    resize() {
      const rect = this.canvas.parentElement
        ? this.canvas.parentElement.getBoundingClientRect()
        : this.canvas.getBoundingClientRect();
      this.width = Math.max(300, Math.round(rect.width));
      this.height = Math.max(260, Math.round(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
    }

    _update(dt) {
      this.swayPhase += dt;
      this.joltEnergy = Math.max(0, this.joltEnergy - dt * 1.45);

      // Inercia suave de cámara
      if (!this.pointer.down) {
        if (Math.abs(this.pointer.vx) > 0.0005 || Math.abs(this.pointer.vy) > 0.0005) {
          this.camera.targetYaw += this.pointer.vx * dt * 60;
          this.camera.targetPitch = clamp(this.camera.targetPitch + this.pointer.vy * dt * 60, 0.10, 1.18);
          this.pointer.vx *= Math.pow(0.88, dt * 60);
          this.pointer.vy *= Math.pow(0.88, dt * 60);
        } else if (this.camera.autoRotate && !this.selectedId && !this.extracting) {
          this.camera.targetYaw += dt * 0.22;
        }
      }

      const camEase = 1 - Math.exp(-10 * dt);
      this.camera.yaw = lerp(this.camera.yaw, this.camera.targetYaw, camEase);
      this.camera.pitch = lerp(this.camera.pitch, this.camera.targetPitch, camEase);
      this.camera.distance = lerp(this.camera.distance, this.camera.targetDistance, camEase);
      this.camera.aimY = lerp(this.camera.aimY, this.camera.targetY, camEase * 0.7);

      const leanEase = 1 - Math.exp(-5.5 * dt);
      this.leanX = lerp(this.leanX, this.targetLeanX, leanEase);
      this.leanZ = lerp(this.leanZ, this.targetLeanZ, leanEase);

      // Animar extracción limpia
      if (this.extracting) {
        const ex = this.extracting;
        ex.progress = Math.min(1, ex.progress + dt * 1.65);
        // Curva suave ease-in-out
        const ease = ex.progress < 0.5
          ? 2 * ex.progress * ex.progress
          : 1 - Math.pow(-2 * ex.progress + 2, 2) / 2;
        ex.block.pullDir = ex.dir;
        ex.block.pullOut = ease;
        ex.block.alpha = ex.progress > 0.72 ? clamp(1 - (ex.progress - 0.72) / 0.28, 0, 1) : 1;
        if (ex.progress >= 1) {
          ex.onDone();
        }
      }

      // Actualizar bloques
      const blockEase = 1 - Math.exp(-9 * dt);
      if (!this.collapsed) {
        for (let i = 0; i < this.blocks.length; i++) {
          const b = this.blocks[i];
          if (b.removed) continue;
          b.offsetX = lerp(b.offsetX, b.targetOffsetX, blockEase);
          b.offsetZ = lerp(b.offsetZ, b.targetOffsetZ, blockEase);
          b.rotY = lerp(b.rotY, b.targetRotY, blockEase);
          b.joltFlash = Math.max(0, b.joltFlash - dt * 2.2);

          const isHighlighted = (b.id === this.hoveredId || b.id === this.selectedId) && !this.extracting;
          const targetPull = b.id === this.selectedId ? 1.15 : (isHighlighted ? 0.65 : 0);
          if (isHighlighted) {
            const camDirX = Math.sin(this.camera.yaw);
            const camDirZ = Math.cos(this.camera.yaw);
            b.pullDir = b.axis === 'x' ? (camDirX >= 0 ? 1 : -1) : (camDirZ >= 0 ? 1 : -1);
          }
          b.hoverPull = lerp(b.hoverPull, targetPull, 1 - Math.exp(-14 * dt));
        }
      } else {
        // Simulación física de derrumbe 3D
        this.collapseTime += dt;
        const gravity = -19.5;
        let impactsThisFrame = 0;

        for (let i = 0; i < this.blocks.length; i++) {
          const b = this.blocks[i];
          if (b.removed) continue;
          b.joltFlash = Math.max(0, b.joltFlash - dt * 2.4);

          b.vy += gravity * dt;
          b.px += b.vx * dt;
          b.py += b.vy * dt;
          b.pz += b.vz * dt;
          b.rx += b.vrx * dt;
          b.ry += b.vry * dt;
          b.rz += b.vrz * dt;

          // Colisión con la mesa (y = BLOCK_H * 0.5)
          const floorY = BLOCK_H * 0.52;
          if (b.py < floorY) {
            b.py = floorY;
            if (Math.abs(b.vy) > 1.4 && b.bounced < 3) {
              b.vy = -b.vy * 0.34;
              b.vx *= 0.72;
              b.vz *= 0.72;
              b.vrx *= 0.62;
              b.vry *= 0.68;
              b.vrz *= 0.62;
              b.bounced++;
              impactsThisFrame++;
            } else {
              b.vy = 0;
              b.vx *= Math.pow(0.82, dt * 60);
              b.vz *= Math.pow(0.82, dt * 60);
              b.vrx *= Math.pow(0.75, dt * 60);
              b.vry *= Math.pow(0.75, dt * 60);
              b.vrz *= Math.pow(0.75, dt * 60);
              // Aplanar suavemente sobre la mesa
              b.rx = lerp(b.rx, Math.round(b.rx / (Math.PI * 0.5)) * (Math.PI * 0.5), 1 - Math.exp(-6 * dt));
              b.rz = lerp(b.rz, Math.round(b.rz / (Math.PI * 0.5)) * (Math.PI * 0.5), 1 - Math.exp(-6 * dt));
            }
          }
        }

        if (impactsThisFrame > 0 && typeof this.opts.onWoodImpact === 'function') {
          this.opts.onWoodImpact(Math.min(1, impactsThisFrame / 4));
        }

        if (!this.collapseNotified && this.collapseTime >= 2.05) {
          this.collapseNotified = true;
          if (typeof this.opts.onCollapseComplete === 'function') {
            this.opts.onCollapseComplete();
          }
        }
      }

      // Actualizar partículas de polvo de madera
      for (let i = this.dustParticles.length - 1; i >= 0; i--) {
        const p = this.dustParticles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.dustParticles.splice(i, 1);
          continue;
        }
        p.vy -= 4.2 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += p.vz * dt;
        p.vx *= 0.96;
        p.vz *= 0.96;
      }
    }

    _render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Fondo cálido de taller de carpintería / estudio
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.36, 30, w * 0.5, h * 0.52, Math.max(w, h) * 0.78);
      bg.addColorStop(0, '#3a2b20');
      bg.addColorStop(0.48, '#241a13');
      bg.addColorStop(1, '#130d09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Halo cálido de lámpara cenital
      const lamp = ctx.createRadialGradient(w * 0.52, h * 0.14, 10, w * 0.52, h * 0.18, w * 0.45);
      lamp.addColorStop(0, 'rgba(255, 224, 168, 0.12)');
      lamp.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);

      const cam = this._computeCameraBasis();

      // 2. Plataforma giratoria (Lazy Susan de nogal) y sombra de la torre
      this._drawTurntable(ctx, cam);

      // 3. Renderizar fichas en orden BSP exacto
      this.hitFaces = [];
      const activeBlocks = this.blocks.filter((b) => !b.removed);

      if (!this.collapsed) {
        // Agrupar por nivel y ordenar niveles por |layerY - camY| descendente (BSP exacto)
        const byLayer = new Map();
        for (let i = 0; i < activeBlocks.length; i++) {
          const b = activeBlocks[i];
          if (!byLayer.has(b.layer)) byLayer.set(b.layer, []);
          byLayer.get(b.layer).push(b);
        }

        const layerNums = Array.from(byLayer.keys()).sort((la, lb) => {
          const ya = (la + 0.5) * BLOCK_H;
          const yb = (lb + 0.5) * BLOCK_H;
          return Math.abs(yb - cam.camPos[1]) - Math.abs(ya - cam.camPos[1]);
        });

        for (let li = 0; li < layerNums.length; li++) {
          const layerBlocks = byLayer.get(layerNums[li]);
          // Dentro del mismo nivel, las 3 fichas son paralelas: ordenar por distancia a cámara descendente
          layerBlocks.sort((a, b) => {
            const ta = this._blockStandingTransform(a);
            const tb = this._blockStandingTransform(b);
            const da = Math.hypot(ta.x - cam.camPos[0], ta.y - cam.camPos[1], ta.z - cam.camPos[2]);
            const db = Math.hypot(tb.x - cam.camPos[0], tb.y - cam.camPos[1], tb.z - cam.camPos[2]);
            return db - da;
          });

          for (let bi = 0; bi < layerBlocks.length; bi++) {
            const b = layerBlocks[bi];
            const tf = this._blockStandingTransform(b);
            this._drawBlock(ctx, cam, b, tf);
          }
        }
      } else {
        // Durante el derrumbe, ordenar todos los cuerpos rígidos por profundidad de vista descendente
        const sorted = activeBlocks.map((b) => {
          const p = this._project([b.px, b.py, b.pz], cam);
          return { b, z: p ? p.z : 9999 };
        }).sort((a, b) => b.z - a.z);

        for (let i = 0; i < sorted.length; i++) {
          const b = sorted[i].b;
          this._drawBlock(ctx, cam, b, {
            x: b.px, y: b.py, z: b.pz,
            rx: b.rx, ry: b.ry, rz: b.rz
          });
        }
      }

      // 4. Partículas de virutas / polvo de madera
      this._drawDust(ctx, cam);

      // 5. Indicador discreto de ángulo de giro en esquina inferior derecha
      this._drawCompassHud(ctx, w, h);

      ctx.restore();
    }

    _drawTurntable(ctx, cam) {
      const segments = 48;
      const radiusOuter = 4.6;
      const radiusInner = 3.85;
      const rimThickness = 0.28;

      // Proyectar borde inferior (espesor de madera de la peana)
      const bottomPts = [];
      const topPts = [];
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const px = Math.cos(a) * radiusOuter;
        const pz = Math.sin(a) * radiusOuter;
        const ptTop = this._project([px, 0, pz], cam);
        const ptBot = this._project([px, -rimThickness, pz], cam);
        if (ptTop && ptBot) {
          topPts.push(ptTop);
          bottomPts.push(ptBot);
        }
      }

      if (topPts.length < 12) return;

      // Sombra suave bajo la peana
      const centerBot = this._project([0, -rimThickness - 0.05, 0], cam);
      if (centerBot) {
        ctx.save();
        ctx.beginPath();
        bottomPts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y + 7);
          else ctx.lineTo(p.x, p.y + 7);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fill();
        ctx.restore();
      }

      // Canto lateral de la peana
      ctx.save();
      ctx.beginPath();
      bottomPts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fillStyle = '#3d2516';
      ctx.fill();

      // Superficie superior de la plataforma giratoria
      ctx.beginPath();
      topPts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();

      const centerTop = this._project([0, 0, 0], cam);
      if (centerTop) {
        const grad = ctx.createRadialGradient(
          centerTop.x - 18, centerTop.y - 12, 8,
          centerTop.x, centerTop.y, Math.max(80, this.width * 0.34)
        );
        grad.addColorStop(0, '#6e472b');
        grad.addColorStop(0.65, '#52331d');
        grad.addColorStop(1, '#3b2313');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = '#52331d';
      }
      ctx.fill();

      ctx.strokeStyle = 'rgba(245, 200, 140, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Aro interior grabado con marcas cada 45° para sentir el giro 3D
      ctx.beginPath();
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const p = this._project([Math.cos(a) * radiusInner, 0.008, Math.sin(a) * radiusInner], cam);
        if (!p) continue;
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = 'rgba(253, 224, 165, 0.16)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const p1 = this._project([Math.cos(a) * (radiusInner - 0.18), 0.01, Math.sin(a) * (radiusInner - 0.18)], cam);
        const p2 = this._project([Math.cos(a) * (radiusOuter - 0.16), 0.01, Math.sin(a) * (radiusOuter - 0.16)], cam);
        if (p1 && p2) {
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = k % 2 === 0 ? 'rgba(253, 224, 165, 0.32)' : 'rgba(253, 224, 165, 0.16)';
          ctx.lineWidth = k % 2 === 0 ? 1.8 : 1.0;
          ctx.stroke();
        }
      }

      // Sombra proyectada de la base de la torre sobre la mesa
      const baseHalf = 1.62;
      const shOffsetX = -this.lightDir[0] * 0.45 + this.leanX * 4.5;
      const shOffsetZ = -this.lightDir[2] * 0.45 + this.leanZ * 4.5;
      const shCorners = [
        [-baseHalf + shOffsetX, 0.012, -baseHalf + shOffsetZ],
        [ baseHalf + shOffsetX, 0.012, -baseHalf + shOffsetZ],
        [ baseHalf + shOffsetX, 0.012,  baseHalf + shOffsetZ],
        [-baseHalf + shOffsetX, 0.012,  baseHalf + shOffsetZ]
      ].map((pt) => this._project(pt, cam)).filter(Boolean);

      if (shCorners.length === 4 && !this.collapsed) {
        ctx.beginPath();
        ctx.moveTo(shCorners[0].x, shCorners[0].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(shCorners[i].x, shCorners[i].y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(12, 6, 3, 0.44)';
        ctx.fill();
      }

      ctx.restore();
    }

    _drawBlock(ctx, cam, b, tf) {
      const hx = (b.axis === 'x' ? BLOCK_L : BLOCK_W) * 0.5;
      const hy = BLOCK_H * 0.5;
      const hz = (b.axis === 'z' ? BLOCK_L : BLOCK_W) * 0.5;

      // Transformar los 8 vértices al mundo y proyectar
      const worldVerts = new Array(8);
      const projVerts = new Array(8);
      for (let i = 0; i < 8; i++) {
        const uv = UNIT_VERTS[i];
        const local = [uv[0] * hx, uv[1] * hy, uv[2] * hz];
        const rot = rotateEuler(local, tf.rx, tf.ry, tf.rz);
        const wp = [rot[0] + tf.x, rot[1] + tf.y, rot[2] + tf.z];
        worldVerts[i] = wp;
        projVerts[i] = this._project(wp, cam);
        if (!projVerts[i]) return;
      }

      const palette = WOOD_PALETTES[b.woodIdx];
      const isHovered = b.id === this.hoveredId && this.interactive && !this.collapsed;
      const isSelected = b.id === this.selectedId;
      const info = this.inspectBlock(b);
      const isLocked = !info.removable && isHovered;

      // Oclusión ambiental sutil hacia las capas inferiores
      const heightAO = 0.87 + 0.13 * (b.layer / Math.max(1, this.layersCount));

      // Evaluar las 6 caras, filtrar backfaces y ordenar las visibles por profundidad
      const visibleFaces = [];
      for (let f = 0; f < CUBE_FACES.length; f++) {
        const face = CUBE_FACES[f];
        const wn = rotateEuler(face.n, tf.rx, tf.ry, tf.rz);

        // Centro de la cara en mundo
        const i0 = face.idx[0], i1 = face.idx[1], i2 = face.idx[2], i3 = face.idx[3];
        const fcx = (worldVerts[i0][0] + worldVerts[i2][0]) * 0.5;
        const fcy = (worldVerts[i0][1] + worldVerts[i2][1]) * 0.5;
        const fcz = (worldVerts[i0][2] + worldVerts[i2][2]) * 0.5;

        const toCam = [cam.camPos[0] - fcx, cam.camPos[1] - fcy, cam.camPos[2] - fcz];
        if (dot3(wn, toCam) <= 0) continue; // Cara oculta (backface culling)

        const pts = [projVerts[i0], projVerts[i1], projVerts[i2], projVerts[i3]];
        const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;
        visibleFaces.push({ face, wn, pts, avgZ });
      }

      visibleFaces.sort((a, c) => c.avgZ - a.avgZ);

      ctx.save();
      ctx.globalAlpha = b.alpha;

      for (let vf = 0; vf < visibleFaces.length; vf++) {
        const { face, wn, pts } = visibleFaces[vf];

        // Iluminación difusa cálida + luz de relleno
        const keyLight = Math.max(0, dot3(wn, this.lightDir));
        const fillLight = Math.max(0, dot3(wn, this.fillLightDir)) * 0.24;
        const ambient = 0.40;
        let shade = clamp((ambient + keyLight * 0.62 + fillLight) * heightAO, 0.34, 1.14);

        // Caras finales (testa de la madera) ligeramente más oscuras y ricas
        const isEndCap = (b.axis === 'x' && Math.abs(face.n[0]) > 0.5) ||
                         (b.axis === 'z' && Math.abs(face.n[2]) > 0.5);
        if (isEndCap) shade *= 0.88;

        let r = Math.round(palette.base[0] * shade);
        let g = Math.round(palette.base[1] * shade);
        let bl = Math.round(palette.base[2] * shade);

        // Realce por selección, hover o sacudida de fallo
        if (b.joltFlash > 0.01) {
          const jf = b.joltFlash * 0.45;
          r = Math.round(lerp(r, 239, jf));
          g = Math.round(lerp(g, 83, jf));
          bl = Math.round(lerp(bl, 64, jf));
        } else if (isSelected) {
          r = Math.min(255, Math.round(lerp(r, 253, 0.36)));
          g = Math.min(255, Math.round(lerp(g, 210, 0.32)));
          bl = Math.round(lerp(bl, 92, 0.25));
        } else if (isHovered && !isLocked) {
          r = Math.min(255, Math.round(r * 1.13 + 12));
          g = Math.min(255, Math.round(g * 1.11 + 8));
          bl = Math.min(255, Math.round(bl * 1.05));
        } else if (isLocked) {
          r = Math.round(lerp(r, 148, 0.25));
          g = Math.round(lerp(g, 118, 0.25));
          bl = Math.round(lerp(bl, 108, 0.25));
        }

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[2].x, pts[2].y);
        ctx.lineTo(pts[3].x, pts[3].y);
        ctx.closePath();

        ctx.fillStyle = `rgb(${clamp(r, 0, 255)}, ${clamp(g, 0, 255)}, ${clamp(bl, 0, 255)})`;
        ctx.fill();

        // Veta de madera sutil siguiendo el eje largo de la ficha
        if (!isEndCap && b.alpha > 0.35) {
          this._drawWoodGrain(ctx, pts, palette.grain, b.seed + vf * 7);
        }

        // Borde biselado limpio
        if (isSelected) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.1;
        } else if (isHovered && !isLocked) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.8;
        } else if (isLocked) {
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.72)';
          ctx.lineWidth = 1.4;
        } else {
          ctx.strokeStyle = 'rgba(42, 22, 10, 0.48)';
          ctx.lineWidth = 0.9;
        }
        ctx.stroke();

        // Registrar cara para picking 3D (el último pintado encima gana al hacer clic)
        if (!this.collapsed && !this.extracting) {
          this.hitFaces.push({ blockId: b.id, pts });
        }
      }

      ctx.restore();
    }

    _drawWoodGrain(ctx, pts, color, seed) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.85;
      const lines = 2;
      for (let i = 1; i <= lines; i++) {
        const t = (i / (lines + 1)) + (hashSeed(seed + i * 5) - 0.5) * 0.14;
        const ax = lerp(pts[0].x, pts[3].x, t);
        const ay = lerp(pts[0].y, pts[3].y, t);
        const bx = lerp(pts[1].x, pts[2].x, t);
        const by = lerp(pts[1].y, pts[2].y, t);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawDust(ctx, cam) {
      if (!this.dustParticles.length) return;
      ctx.save();
      for (let i = 0; i < this.dustParticles.length; i++) {
        const p = this.dustParticles[i];
        const sp = this._project([p.x, p.y, p.z], cam);
        if (!sp) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1) * 0.78;
        ctx.fillStyle = `rgba(236, 198, 144, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, p.size * (10 / Math.max(5, sp.z)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawCompassHud(ctx, w, h) {
      const deg = ((Math.round((this.camera.yaw * 180) / Math.PI) % 360) + 360) % 360;
      const cx = w - 38;
      const cy = h - 34;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 14, 10, 0.55)';
      ctx.strokeStyle = 'rgba(245, 200, 140, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Aguja indicando ángulo orbital
      const ang = -this.camera.yaw - Math.PI * 0.5;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12);
      ctx.stroke();

      ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${deg}°`, cx, cy + 12);
      ctx.restore();
    }

    /* ========================================================================
     * INTERACCIÓN: ÓRBITA 3D + PICKING EXACTO DE FICHAS
     * ======================================================================== */
    _pickBlockAt(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      // Recorrer de atrás hacia adelante (la última cara dibujada está al frente)
      for (let i = this.hitFaces.length - 1; i >= 0; i--) {
        if (pointInPoly2D(x, y, this.hitFaces[i].pts)) {
          return this.hitFaces[i].blockId;
        }
      }
      return null;
    }

    _bindEvents() {
      this._onPointerDown = (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        this.camera.autoRotate = false;
        this.pointer.down = true;
        this.pointer.id = e.pointerId;
        this.pointer.startX = e.clientX;
        this.pointer.startY = e.clientY;
        this.pointer.lastX = e.clientX;
        this.pointer.lastY = e.clientY;
        this.pointer.moved = false;
        this.pointer.vx = 0;
        this.pointer.vy = 0;
        if (this.canvas.setPointerCapture) {
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
        this.canvas.style.cursor = 'grabbing';
      };

      this._onPointerMove = (e) => {
        if (this.pointer.down && e.pointerId === this.pointer.id) {
          const dx = e.clientX - this.pointer.lastX;
          const dy = e.clientY - this.pointer.lastY;
          const totalDist = Math.hypot(e.clientX - this.pointer.startX, e.clientY - this.pointer.startY);
          if (totalDist > 6) {
            this.pointer.moved = true;
          }
          if (this.pointer.moved) {
            const dyaw = -dx * 0.0085;
            const dpitch = dy * 0.0062;
            this.camera.targetYaw += dyaw;
            this.camera.targetPitch = clamp(this.camera.targetPitch + dpitch, 0.10, 1.18);
            this.pointer.vx = dyaw * 0.65;
            this.pointer.vy = dpitch * 0.65;
          }
          this.pointer.lastX = e.clientX;
          this.pointer.lastY = e.clientY;
          return;
        }

        // Hover en escritorio cuando se puede elegir ficha
        if (this.interactive && !this.collapsed && !this.extracting) {
          const hitId = this._pickBlockAt(e.clientX, e.clientY);
          if (hitId !== this.hoveredId) {
            this.hoveredId = hitId;
            const blk = hitId ? this.getBlockById(hitId) : null;
            const info = blk ? this.inspectBlock(blk) : null;
            this.canvas.style.cursor = (info && info.removable) ? 'pointer' : (hitId ? 'not-allowed' : 'grab');
            if (typeof this.opts.onHoverChange === 'function') {
              this.opts.onHoverChange(blk, info);
            }
          }
        }
      };

      this._onPointerUp = (e) => {
        if (!this.pointer.down || e.pointerId !== this.pointer.id) return;
        const wasTap = !this.pointer.moved;
        this.pointer.down = false;
        this.pointer.id = null;
        this.canvas.style.cursor = 'grab';

        if (wasTap && this.interactive && !this.collapsed && !this.extracting) {
          const hitId = this._pickBlockAt(e.clientX, e.clientY);
          if (hitId) {
            const blk = this.getBlockById(hitId);
            const info = this.inspectBlock(blk);
            if (typeof this.opts.onBlockClick === 'function') {
              this.opts.onBlockClick(blk, info);
            }
          }
        }
      };

      this._onWheel = (e) => {
        e.preventDefault();
        const delta = e.deltaY > 0 ? 1.1 : -1.1;
        this.zoomBy(delta);
      };

      this._onResize = () => this.resize();

      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);
      this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
      window.addEventListener('resize', this._onResize);
    }

    _unbindEvents() {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
      this.canvas.removeEventListener('wheel', this._onWheel);
      window.removeEventListener('resize', this._onResize);
    }
  }

  root.Jenga3DEngine = Jenga3DEngine;
})(typeof window !== 'undefined' ? window : globalThis);
