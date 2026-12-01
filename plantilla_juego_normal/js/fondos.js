/**
 * plantilla_juego_normal/js/fondos.js
 * ============================================================================
 * BIBLIOTECA DE FONDOS VARIADOS ANIMADOS EN PIXEL ART 16-BIT
 * ============================================================================
 * Incluye 5 biomas detallados con cielo tramado Bayer 4x4, capas en perspectiva
 * y animaciones ambientales (luciérnagas, lava, olas, aurora boreal, estrellas).
 *
 * Para añadir un fondo nuevo desde cualquier juego:
 *   PixelFondos.register({
 *     id: 'mi_escenario',
 *     nombre: 'Mi Escenario',
 *     icono: '🏜️',
 *     subtitulo: 'Descripción breve',
 *     groundYRatio: 0.78,
 *     accentColor: '#f59e0b',
 *     draw(ctx, w, h, t, helpers) { ... }
 *   });
 */
(function (root) {
  'use strict';

  const PE = root.PixelEngine;
  const skyCache = new Map();

  function getCachedSky(key, w, h, skyH, stops) {
    const fullKey = `${key}_${w}x${h}_${skyH}`;
    if (skyCache.has(fullKey)) return skyCache.get(fullKey);
    const off = document.createElement('canvas');
    off.width = w;
    off.height = skyH;
    const octx = off.getContext('2d');
    const b = PE.createBrush(octx, w, skyH);
    b.ditherSky(0, skyH, stops);
    skyCache.set(fullKey, off);
    return off;
  }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function drawPixelCloud(b, x, y, scale, cLight, cMid, cShade) {
    const s = scale || 1;
    b.rect(x + 4 * s, y, 16 * s, 4 * s, cLight);
    b.rect(x + 2 * s, y + 2 * s, 22 * s, 5 * s, cLight);
    b.rect(x, y + 4 * s, 26 * s, 4 * s, cMid);
    b.rect(x + 2 * s, y + 7 * s, 22 * s, 2 * s, cShade);
  }

  function drawMountainRidge(b, w, baseY, amp, freq, phase, color, snowColor, snowCut) {
    for (let x = 0; x < w; x++) {
      const n1 = Math.sin(x * freq + phase);
      const n2 = Math.sin(x * freq * 2.13 + phase * 1.7) * 0.45;
      const n3 = Math.abs(Math.sin(x * freq * 0.65 + phase * 0.5)) * 0.55;
      const h = Math.max(4, Math.round((0.5 + 0.5 * (n1 * 0.55 + n2 + n3)) * amp));
      const topY = baseY - h;
      b.vline(x, topY, h, color);
      if (snowColor && h > snowCut) {
        const capH = Math.min(h - snowCut + 2, 10);
        b.vline(x, topY, capH, snowColor);
      }
    }
  }

  function drawPineTree(b, cx, groundY, h, cDark, cMid, cLight, sway) {
    // Tronco
    b.rect(cx - 1, groundY - 5, 3, 6, '#3f2818');
    b.vline(cx + 1, groundY - 5, 6, '#26170d');
    const tiers = Math.max(3, Math.floor(h / 5));
    for (let i = 0; i < tiers; i++) {
      const ty = groundY - 5 - i * 4;
      const halfW = Math.max(1, Math.round((tiers - i) * 1.65 + 1));
      const sw = i >= tiers - 2 ? sway : 0;
      b.rect(cx - halfW + sw, ty - 3, halfW * 2 + 1, 4, cDark);
      b.rect(cx - halfW + 1 + sw, ty - 4, Math.max(1, halfW * 2 - 2), 3, cMid);
      if (halfW >= 2) {
        b.hline(cx - halfW + 2 + sw, ty - 4, Math.max(1, halfW - 1), cLight);
      }
    }
    b.px(cx + sway, groundY - 5 - tiers * 4, cLight);
  }

  function drawPalmTree(b, x, groundY, h, dir, sway) {
    // Tronco curvado en segmentos pixel-art
    let tx = x;
    for (let i = 0; i < h; i++) {
      const ratio = i / h;
      tx = x + Math.round(dir * ratio * ratio * 10 + sway * ratio);
      const ty = groundY - i;
      const shade = i % 3 === 0 ? '#5c3a21' : '#85522f';
      b.rect(tx - 1, ty, 3, 1, shade);
      b.px(tx - 1, ty, '#a86b3e');
    }
    const topX = tx;
    const topY = groundY - h;
    // Cocos
    b.rect(topX - 1, topY + 1, 2, 2, '#4a2c16');
    b.rect(topX + 1, topY + 2, 2, 2, '#5c3a21');
    // Hojas arqueadas
    const fronds = [
      [-1, -2, 13], [-1, 0, 11], [1, -2, 13], [1, 0, 11], [0, -3, 8]
    ];
    fronds.forEach(([dx, dy, len]) => {
      for (let k = 1; k <= len; k++) {
        const fx = topX + dx * k + (dx === 0 ? Math.round(sway * 0.5) : 0);
        const fy = topY + Math.round(dy * (k * 0.35) + (k * k) * 0.055);
        b.rect(fx, fy, 2, 2, k < len * 0.55 ? '#22c55e' : '#15803d');
        if (k % 2 === 0) b.px(fx, fy - 1, '#4ade80');
      }
    });
  }

  /* ==========================================================================
   * 1. BOSQUE ENCANTADO AL ATARDECER
   * ========================================================================== */
  const BG_BOSQUE = {
    id: 'bosque',
    nombre: 'Bosque Encantado',
    icono: '🌲',
    subtitulo: 'Atardecer dorado con luciérnagas y pinos 16-bit',
    groundYRatio: 0.78,
    accentColor: '#10b981',
    draw(ctx, w, h, t) {
      const b = PE.createBrush(ctx, w, h);
      const groundY = Math.round(h * this.groundYRatio);

      // Cielo atardecer tramado Bayer
      const sky = getCachedSky('bosque', w, h, groundY, [
        '#11223a', '#1e3a5f', '#3b5278', '#c26d47', '#f59e0b', '#fde68a'
      ]);
      ctx.drawImage(sky, 0, 0);

      // Sol poniente con halo cálido
      const sunX = Math.round(w * 0.72);
      const sunY = Math.round(groundY * 0.48);
      const pulse = Math.sin(t * 2) * 1.2;
      b.circle(sunX, sunY, Math.round(18 + pulse), '#fde047', 0.16);
      b.circle(sunX, sunY, 12, '#fef08a', 0.35);
      b.circle(sunX, sunY, 8, '#fffbeb');

      // Nubes suaves desplazándose
      for (let i = 0; i < 4; i++) {
        const cx = Math.floor(((i * 98 + t * (4 + i * 1.4)) % (w + 40)) - 30);
        const cy = Math.round(12 + (i % 3) * 14);
        drawPixelCloud(b, cx, cy, 1, '#fef3c7', '#f5b971', '#b45309');
      }

      // Montañas lejanas
      drawMountainRidge(b, w, groundY - 8, Math.round(h * 0.27), 0.025, 0.7, '#283d59', '#4f6b8a', Math.round(h * 0.21));
      // Colinas intermedias
      drawMountainRidge(b, w, groundY, Math.round(h * 0.16), 0.036, 2.2, '#1b4332');

      // Bosque de pinos en silueta y primer plano
      const treeCount = Math.max(8, Math.floor(w / 24));
      for (let i = 0; i < treeCount; i++) {
        const tx = Math.round((i + 0.4) * (w / treeCount) + (hash(i * 3) - 0.5) * 10);
        const th = Math.round(16 + hash(i * 7) * 18);
        const sway = Math.round(Math.sin(t * 1.8 + i) * 0.6);
        drawPineTree(b, tx, groundY + 1, th, '#0d2b1e', '#164a32', '#2d7a4d', sway);
      }

      // Suelo de pradera y camino empedrado pixel-art
      b.rect(0, groundY, w, h - groundY, '#143826');
      b.hline(0, groundY, w, '#34d399');
      b.hline(0, groundY + 1, w, '#10b981');
      // Camino de tierra/piedra central
      const pathY = groundY + 8;
      b.rect(0, pathY, w, h - pathY, '#4a3525');
      b.hline(0, pathY, w, '#785a3d');
      for (let x = 4; x < w; x += 14) {
        const off = Math.round(hash(x) * 6);
        b.rect(x, pathY + 3 + off, 7, 3, '#6b4f36');
        b.hline(x + 1, pathY + 3 + off, 5, '#8c6b4a');
      }
      // Briznas de hierba y flores silvestres
      for (let x = 3; x < w; x += 7) {
        const sw = Math.round(Math.sin(t * 2.6 + x * 0.2) * 0.6);
        b.px(x + sw, groundY - 1, '#6ee7b7');
        if (hash(x * 11) > 0.72) {
          b.px(x, groundY + 3, hash(x * 13) > 0.5 ? '#fde047' : '#fb7185');
        }
      }

      // Luciérnagas animadas
      for (let i = 0; i < 16; i++) {
        const fx = Math.round(hash(i * 19) * w + Math.sin(t * (0.9 + hash(i) * 0.8) + i * 2) * 10);
        const fy = Math.round(groundY - 6 - hash(i * 23) * (h * 0.45) + Math.cos(t * 1.6 + i) * 5);
        const blink = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.5 + i * 1.3));
        b.px(fx, fy, '#fef08a', blink);
        if (blink > 0.75) {
          b.px(fx - 1, fy, '#bef264', 0.35);
          b.px(fx + 1, fy, '#bef264', 0.35);
        }
      }
    }
  };

  /* ==========================================================================
   * 2. FORTALEZA VOLCÁNICA
   * ========================================================================== */
  const BG_VOLCAN = {
    id: 'volcan',
    nombre: 'Fortaleza Volcánica',
    icono: '🌋',
    subtitulo: 'Río de magma burbujeante, basalto y brasas 16-bit',
    groundYRatio: 0.77,
    accentColor: '#f97316',
    draw(ctx, w, h, t) {
      const b = PE.createBrush(ctx, w, h);
      const groundY = Math.round(h * this.groundYRatio);

      const sky = getCachedSky('volcan', w, h, groundY, [
        '#140b12', '#2b121b', '#521b1d', '#8c2d19', '#c2410c'
      ]);
      ctx.drawImage(sky, 0, 0);

      // Volcán principal al fondo con humo animado
      const vx = Math.round(w * 0.68);
      const vBase = groundY - 6;
      const vTop = Math.round(h * 0.24);
      for (let y = vTop; y < vBase; y++) {
        const progress = (y - vTop) / Math.max(1, vBase - vTop);
        const halfW = Math.round(8 + progress * 68);
        b.hline(vx - halfW, y, halfW * 2, '#1f1419');
        // Vetas de lava descendiendo por el cono
        if (progress > 0.08 && progress < 0.85) {
          const lx = vx + Math.round(Math.sin(y * 0.22) * 3);
          b.rect(lx, y, 2, 1, (y + Math.floor(t * 8)) % 4 === 0 ? '#fde047' : '#f97316');
        }
      }
      // Resplandor del cráter
      b.hline(vx - 7, vTop, 14, '#fde047');
      b.hline(vx - 9, vTop - 1, 18, '#fb923c', 0.6);
      // Columnas de humo
      for (let i = 0; i < 6; i++) {
        const age = (t * 0.35 + i / 6) % 1;
        const sx = vx + Math.round(Math.sin(age * 5 + i) * 7 + age * 14);
        const sy = Math.round(vTop - 4 - age * 28);
        const sr = Math.round(4 + age * 7);
        b.circle(sx, sy, sr, '#2d1f26', 0.55 * (1 - age));
      }

      // Cordillera volcánica lejana
      drawMountainRidge(b, w, groundY - 8, Math.round(h * 0.22), 0.032, 1.4, '#29151a');

      // Puente / almenas de fortaleza de basalto en plano medio
      const wallY = groundY - 20;
      b.rect(0, wallY, w, 14, '#262028');
      for (let x = 0; x < w; x += 18) {
        b.rect(x + 2, wallY - 5, 9, 5, '#362d38');
        b.hline(x + 2, wallY - 5, 9, '#574a59');
        // Arcos con resplandor de lava detrás
        b.rect(x + 5, wallY + 3, 8, 10, '#f97316');
        b.rect(x + 6, wallY + 5, 6, 8, '#fde047', 0.55 + 0.25 * Math.sin(t * 3 + x));
      }

      // Río de magma animado bajo las almenas
      b.rect(0, groundY - 7, w, 8, '#ea580c');
      for (let x = 0; x < w; x += 6) {
        const wave = Math.sin(t * 2.5 + x * 0.14);
        b.rect(x, groundY - 5 + Math.round(wave), 4, 2, wave > 0.2 ? '#fef08a' : '#f97316');
      }

      // Plataforma de obsidiana donde se sitúan los participantes
      b.rect(0, groundY, w, h - groundY, '#1c1917');
      b.hline(0, groundY, w, '#78716c');
      b.hline(0, groundY + 1, w, '#44403c');
      // Grietas incandescentes en la roca
      for (let x = 14; x < w; x += 42) {
        b.hline(x, groundY + 7, 14, '#ea580c', 0.7);
        b.hline(x + 3, groundY + 7, 7, '#fde047', 0.5 + 0.4 * Math.sin(t * 3.2 + x));
      }

      // Brasas ascendentes
      for (let i = 0; i < 24; i++) {
        const life = (t * (0.28 + hash(i * 5) * 0.25) + hash(i * 17)) % 1;
        const ex = Math.round(hash(i * 29) * w + Math.sin(t * 3 + i) * 6);
        const ey = Math.round(groundY - life * (h * 0.85));
        const col = life < 0.35 ? '#fef08a' : (life < 0.7 ? '#fb923c' : '#ef4444');
        b.px(ex, ey, col, 1 - life * 0.6);
      }
    }
  };

  /* ==========================================================================
   * 3. COSTA TROPICAL 16-BIT
   * ========================================================================== */
  const BG_COSTA = {
    id: 'costa',
    nombre: 'Costa Tropical',
    icono: '🌴',
    subtitulo: 'Olas turquesa, palmeras mecidas y brisa marina',
    groundYRatio: 0.78,
    accentColor: '#0ea5e9',
    draw(ctx, w, h, t) {
      const b = PE.createBrush(ctx, w, h);
      const groundY = Math.round(h * this.groundYRatio);
      const horizonY = Math.round(h * 0.52);

      const sky = getCachedSky('costa', w, h, horizonY, [
        '#0369a1', '#0ea5e9', '#38bdf8', '#7dd3fc', '#e0f2fe'
      ]);
      ctx.drawImage(sky, 0, 0);

      // Sol radiante
      const sunX = Math.round(w * 0.22);
      const sunY = Math.round(h * 0.2);
      b.circle(sunX, sunY, 15, '#fef08a', 0.25);
      b.circle(sunX, sunY, 9, '#fde047');
      b.circle(sunX - 2, sunY - 2, 4, '#fffbeb');

      // Nubes esponjosas
      for (let i = 0; i < 4; i++) {
        const cx = Math.floor(((i * 95 + t * (5 + i * 1.2)) % (w + 40)) - 30);
        const cy = Math.round(10 + (i % 2) * 15);
        drawPixelCloud(b, cx, cy, 1, '#ffffff', '#e0f2fe', '#93c5fd');
      }

      // Isla lejana con faro diminuto
      const islX = Math.round(w * 0.76);
      b.circle(islX, horizonY + 4, 20, '#0f766e');
      b.circle(islX + 12, horizonY + 5, 14, '#115e59');
      // Faro
      b.rect(islX - 2, horizonY - 19, 4, 10, '#f8fafc');
      b.rect(islX - 2, horizonY - 16, 4, 2, '#ef4444');
      b.rect(islX - 3, horizonY - 21, 6, 2, '#dc2626');
      if (Math.sin(t * 4) > 0) {
        b.px(islX, horizonY - 20, '#fef08a');
        b.hline(islX + 3, horizonY - 20, 8, '#fef08a', 0.4);
      }

      // Océano animado por bandas
      const seaH = groundY - horizonY;
      b.rect(0, horizonY, w, seaH, '#0284c7');
      b.rect(0, horizonY + Math.round(seaH * 0.45), w, Math.round(seaH * 0.55), '#06b6d4');
      // Reflejos del sol y crestas de olas
      for (let row = 0; row < seaH; row += 4) {
        const y = horizonY + row;
        const shift = Math.floor(t * (8 + row * 0.4));
        for (let x = 0; x < w; x += 22) {
          const wx = (x + shift + row * 5) % w;
          b.hline(wx, y, 6 + (row % 5), row > seaH * 0.65 ? '#e0f2fe' : '#7dd3fc', 0.75);
        }
        // Destello solar vertical
        const shimmerW = Math.max(4, Math.round(14 - row * 0.15 + Math.sin(t * 4 + row) * 3));
        b.hline(sunX - Math.floor(shimmerW / 2), y + 1, shimmerW, '#fef08a', 0.5);
      }

      // Velero pequeño navegando en el horizonte
      const boatX = Math.floor(((t * 6) % (w + 30)) - 15);
      const boatY = horizonY + 3 + Math.round(Math.sin(t * 3) * 0.8);
      b.hline(boatX, boatY, 7, '#7c2d12');
      b.hline(boatX + 1, boatY + 1, 5, '#431407');
      b.vline(boatX + 3, boatY - 6, 6, '#fef3c7');
      b.rect(boatX + 4, boatY - 5, 2, 4, '#ffffff');
      b.px(boatX + 6, boatY - 2, '#ffffff');

      // Espuma de la orilla
      const foamOffset = Math.round(Math.sin(t * 2.8) * 1.5);
      b.hline(0, groundY - 2 + foamOffset, w, '#f0f9ff');
      b.hline(0, groundY - 1 + foamOffset, w, '#bae6fd');

      // Arena dorada de la playa
      b.rect(0, groundY, w, h - groundY, '#eab308');
      b.rect(0, groundY + 2, w, h - groundY - 2, '#facc15');
      b.rect(0, groundY + 10, w, h - groundY - 10, '#d97706');
      for (let x = 5; x < w; x += 9) {
        const sy = groundY + 4 + Math.round(hash(x * 7) * (h - groundY - 6));
        b.px(x, sy, '#fef08a');
        b.px(x + 3, sy + 1, '#b45309');
      }

      // Palmeras en los laterales (dejan el centro libre para los participantes)
      const sway = Math.sin(t * 2.1) * 1.8;
      drawPalmTree(b, 20, groundY + 5, 42, 1, sway);
      drawPalmTree(b, w - 22, groundY + 5, 46, -1, -sway * 0.9);

      // Gaviotas animadas
      for (let i = 0; i < 3; i++) {
        const gx = Math.floor(((i * 115 + t * (14 + i * 3)) % (w + 24)) - 12);
        const gy = Math.round(18 + i * 11 + Math.sin(t * 3 + i) * 3);
        const wingUp = Math.sin(t * 7 + i * 2) > 0;
        b.px(gx, gy, '#ffffff');
        b.px(gx - 2, gy + (wingUp ? -1 : 1), '#f8fafc');
        b.px(gx - 1, gy, '#e2e8f0');
        b.px(gx + 1, gy, '#e2e8f0');
        b.px(gx + 2, gy + (wingUp ? -1 : 1), '#f8fafc');
      }
    }
  };

  /* ==========================================================================
   * 4. CIUDADELA ESTELAR (NOCHE CÓSMICA)
   * ========================================================================== */
  const BG_ESPACIO = {
    id: 'espacio',
    nombre: 'Ciudadela Estelar',
    icono: '🌌',
    subtitulo: 'Planeta anillado, estrellas fugaces y plataforma espacial',
    groundYRatio: 0.78,
    accentColor: '#38bdf8',
    draw(ctx, w, h, t) {
      const b = PE.createBrush(ctx, w, h);
      const groundY = Math.round(h * this.groundYRatio);

      const sky = getCachedSky('espacio', w, h, groundY, [
        '#040914', '#08152b', '#0d2342', '#133759', '#194a6e'
      ]);
      ctx.drawImage(sky, 0, 0);

      // Estrellas parpadeantes en 2 capas
      for (let i = 0; i < 48; i++) {
        const sx = Math.round(hash(i * 13 + 1) * w);
        const sy = Math.round(hash(i * 29 + 3) * (groundY - 12));
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.2 + hash(i) * 2.4) + i));
        const col = i % 5 === 0 ? '#bae6fd' : (i % 7 === 0 ? '#fef08a' : '#f8fafc');
        b.star(sx, sy, col, i % 9 === 0 && tw > 0.7);
      }

      // Estrella fugaz periódica
      const shootPhase = (t * 0.22) % 1;
      if (shootPhase < 0.16) {
        const p = shootPhase / 0.16;
        const sx = Math.round(w * 0.18 + p * w * 0.36);
        const sy = Math.round(14 + p * 34);
        b.px(sx, sy, '#ffffff');
        b.px(sx - 2, sy - 1, '#7dd3fc', 0.8);
        b.px(sx - 4, sy - 2, '#38bdf8', 0.45);
        b.px(sx - 6, sy - 3, '#0ea5e9', 0.2);
      }

      // Planeta anillado 16-bit
      const px = Math.round(w * 0.76);
      const py = Math.round(h * 0.25);
      // Anillo trasero
      for (let dx = -24; dx <= 24; dx++) {
        const ry = Math.round(Math.sin(dx * 0.08) * 3 - dx * 0.18);
        if (dx < -9 || dx > 9) {
          b.px(px + dx, py + ry, '#38bdf8', 0.65);
          b.px(px + dx, py + ry + 1, '#f59e0b', 0.55);
        }
      }
      b.circle(px, py, 13, '#0284c7');
      b.circle(px - 2, py - 2, 10, '#38bdf8');
      b.circle(px + 3, py + 2, 9, '#0c4a6e', 0.55);
      b.hline(px - 10, py - 2, 18, '#bae6fd', 0.45);
      b.hline(px - 9, py + 3, 17, '#7dd3fc', 0.35);
      // Anillo delantero
      for (let dx = -22; dx <= 22; dx++) {
        const ry = Math.round(Math.cos(dx * 0.06) * 2 + dx * 0.18);
        b.px(px + dx, py + ry + 2, '#fde047', 0.85);
        b.px(px + dx, py + ry + 3, '#38bdf8', 0.65);
      }

      // Horizonte de ciudadela futurista con balizas parpadeantes
      const towers = [
        [18, 36, 12], [38, 24, 10], [62, 42, 14], [95, 28, 12],
        [w - 110, 32, 14], [w - 80, 46, 13], [w - 50, 26, 12], [w - 28, 38, 14]
      ];
      towers.forEach(([tx, th, tw], idx) => {
        b.rect(tx, groundY - th, tw, th, '#0f1f38');
        b.vline(tx, groundY - th, th, '#1e3a5f');
        // Ventanas iluminadas
        for (let wy = groundY - th + 4; wy < groundY - 6; wy += 5) {
          b.hline(tx + 3, wy, tw - 6, idx % 2 === 0 ? '#38bdf8' : '#fde047', 0.65);
        }
        // Baliza superior
        if (Math.sin(t * 3.5 + idx * 1.4) > 0.1) {
          b.px(tx + Math.floor(tw / 2), groundY - th - 2, idx % 2 === 0 ? '#22d3ee' : '#f43f5e');
        }
      });

      // Plataforma metálica estelar con luces guía
      b.rect(0, groundY, w, h - groundY, '#111827');
      b.hline(0, groundY, w, '#38bdf8');
      b.hline(0, groundY + 1, w, '#0284c7');
      b.rect(0, groundY + 3, w, 4, '#1e293b');
      // Franjas luminosas en perspectiva
      for (let x = 12; x < w; x += 28) {
        const pulse = 0.45 + 0.55 * Math.sin(t * 3 - x * 0.05);
        b.rect(x, groundY + 8, 12, 2, '#22d3ee', pulse);
        b.rect(x + 2, groundY + 14, 8, 2, '#f59e0b', 0.45);
      }
    }
  };

  /* ==========================================================================
   * 5. CUMBRE GLACIAL (AURORA BOREAL)
   * ========================================================================== */
  const BG_GLACIAR = {
    id: 'glaciar',
    nombre: 'Cumbre Glacial',
    icono: '❄️',
    subtitulo: 'Aurora boreal ondulante, cristal de hielo y nieve animada',
    groundYRatio: 0.78,
    accentColor: '#22d3ee',
    draw(ctx, w, h, t) {
      const b = PE.createBrush(ctx, w, h);
      const groundY = Math.round(h * this.groundYRatio);

      const sky = getCachedSky('glaciar', w, h, groundY, [
        '#071324', '#0d223b', '#133554', '#1d4f73'
      ]);
      ctx.drawImage(sky, 0, 0);

      // Estrellas polares
      for (let i = 0; i < 28; i++) {
        const sx = Math.round(hash(i * 41) * w);
        const sy = Math.round(hash(i * 19) * (groundY * 0.45));
        b.px(sx, sy, '#e0f2fe', 0.45 + 0.5 * Math.sin(t * 2 + i));
      }

      // Aurora boreal pixel-art ondulante
      for (let x = 0; x < w; x += 2) {
        const wave = Math.sin(x * 0.025 + t * 0.9) * 9 + Math.cos(x * 0.05 - t * 0.55) * 5;
        const baseY = Math.round(h * 0.24 + wave);
        const ribbonH = Math.round(14 + Math.sin(x * 0.04 + t * 1.4) * 5);
        b.rect(x, baseY, 2, Math.round(ribbonH * 0.5), '#34d399', 0.32);
        b.rect(x, baseY + Math.round(ribbonH * 0.4), 2, Math.round(ribbonH * 0.5), '#22d3ee', 0.26);
        b.rect(x, baseY + ribbonH - 2, 2, 2, '#a7f3d0', 0.5);
      }

      // Picos nevados con cumbres heladas
      drawMountainRidge(b, w, groundY - 4, Math.round(h * 0.34), 0.022, 1.9, '#1e3a5f', '#e0f2fe', Math.round(h * 0.16));
      drawMountainRidge(b, w, groundY, Math.round(h * 0.19), 0.038, 0.3, '#2d537a', '#bae6fd', Math.round(h * 0.11));

      // Obeliscos de cristal lateral
      const crystals = [[24, 24], [w - 30, 28]];
      crystals.forEach(([cx, ch], idx) => {
        b.rect(cx, groundY - ch, 6, ch, '#38bdf8');
        b.vline(cx + 1, groundY - ch + 2, ch - 2, '#e0f2fe');
        b.rect(cx + 2, groundY - ch - 4, 2, 4, '#bae6fd');
        if (Math.sin(t * 3 + idx * 2) > 0.3) {
          b.star(cx + 2, groundY - ch - 5, '#ffffff', true);
        }
      });

      // Suelo de nieve y hielo cristalino
      b.rect(0, groundY, w, h - groundY, '#cbd5e1');
      b.hline(0, groundY, w, '#ffffff');
      b.hline(0, groundY + 1, w, '#e0f2fe');
      b.rect(0, groundY + 7, w, h - groundY - 7, '#94a3b8');
      // Reflejos de hielo
      for (let x = 10; x < w; x += 26) {
        b.hline(x, groundY + 4, 10, '#7dd3fc', 0.7);
        b.hline(x + 4, groundY + 11, 14, '#e0f2fe', 0.45);
      }

      // Nieve pixelada cayendo en 2 profundidades
      for (let i = 0; i < 36; i++) {
        const speed = i % 2 === 0 ? 18 : 11;
        const sx = Math.round((hash(i * 31) * w + Math.sin(t * 1.4 + i) * 10 + w) % w);
        const sy = Math.round((hash(i * 53) * h + t * speed) % h);
        b.px(sx, sy, i % 2 === 0 ? '#ffffff' : '#bae6fd', i % 2 === 0 ? 0.9 : 0.6);
      }
    }
  };

  /* ==========================================================================
   * REGISTRO PÚBLICO DE FONDOS
   * ========================================================================== */
  const registry = [];

  function register(bgDef) {
    if (!bgDef || !bgDef.id) return;
    const idx = registry.findIndex((b) => b.id === bgDef.id);
    if (idx >= 0) registry[idx] = bgDef;
    else registry.push(bgDef);
  }

  function list() {
    return registry.slice();
  }

  function get(id) {
    return registry.find((b) => b.id === id) || registry[0];
  }

  function draw(ctx, id, w, h, t) {
    const bg = get(id);
    if (!bg) return;
    ctx.imageSmoothingEnabled = false;
    bg.draw(ctx, w, h, t || 0);
  }

  register(BG_BOSQUE);
  register(BG_VOLCAN);
  register(BG_COSTA);
  register(BG_ESPACIO);
  register(BG_GLACIAR);

  root.PixelFondos = {
    register,
    list,
    get,
    draw
  };
})(typeof window !== 'undefined' ? window : globalThis);
