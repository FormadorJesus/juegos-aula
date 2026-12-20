/**
 * motos/js/pixel-art.js
 * Motor gráfico fotorrealista HD para Moto GP Matemático:
 * - Sprites fotorrealistas HD (360x240) de 4 modelos de moto x 4 equipos + 4 cascos MotoGP
 * - Animación realista: caballito sobre eje trasero, llamas de escape titanio, humo y chispas de frenada,
 *   desenfoque rotacional de ruedas y telemetría de velocidad en vivo
 * - Circuitos aéreos fotorrealistas HD (900x525) con fotografía aérea por bioma, asfalto texturizado FIA,
 *   pianos biselados, parrilla de salida, arco con semáforo LED y motos orientadas según tangente
 * - Tira lateral panorámica de velocidad HD (960x220) con scroll fotorrealista y velocímetro MotoGP
 */
(function (root) {
  'use strict';

  // Dimensiones lógicas base de los waypoints (circuitos.js) y resolución HD real de renderizado
  const BASE_W = 360;
  const BASE_H = 210;
  const TRACK_SCALE = 2.5;
  const TRACK_W = Math.round(BASE_W * TRACK_SCALE); // 900
  const TRACK_H = Math.round(BASE_H * TRACK_SCALE); // 525

  const BIKE_W = 360;
  const BIKE_H = 240;

  const SPRINT_W = 960;
  const SPRINT_H = 220;

  // Geometría medida exactamente sobre los 4 PNG 360x240 de estudio:
  // helmet: { x, y, size, rotDeg }
  // rearWheel / frontWheel: { x, y, r }
  // exhaust: { x, y }
  // brakeLight: { x, y }
  // headlight: { x, y }
  const BIKE_ANCHORS = {
    superbike: {
      helmet:     { x: 222, y: 52, size: 72, rotDeg: 14 },
      rearWheel:  { x: 64,  y: 185, r: 44 },
      frontWheel: { x: 294, y: 186, r: 42 },
      exhaust:    { x: 52,  y: 112 },
      brakeLight: { x: 35,  y: 92 },
      headlight:  { x: 312, y: 116 }
    },
    turbo: {
      helmet:     { x: 208, y: 43, size: 68, rotDeg: 12 },
      rearWheel:  { x: 72,  y: 184, r: 44 },
      frontWheel: { x: 290, y: 184, r: 44 },
      exhaust:    { x: 88,  y: 170 },
      brakeLight: { x: 58,  y: 124 },
      headlight:  { x: 292, y: 108 }
    },
    rally: {
      helmet:     { x: 198, y: 40, size: 62, rotDeg: 6 },
      rearWheel:  { x: 96,  y: 186, r: 42 },
      frontWheel: { x: 266, y: 185, r: 42 },
      exhaust:    { x: 86,  y: 144 },
      brakeLight: { x: 62,  y: 124 },
      headlight:  { x: 244, y: 92 }
    },
    cyber: {
      helmet:     { x: 222, y: 50, size: 72, rotDeg: 16 },
      rearWheel:  { x: 62,  y: 184, r: 44 },
      frontWheel: { x: 298, y: 185, r: 42 },
      exhaust:    { x: 118, y: 184 },
      brakeLight: { x: 46,  y: 96 },
      headlight:  { x: 314, y: 114 }
    }
  };

  function getData() {
    return root.MotosData;
  }

  function getTeamPalette(teamId) {
    const data = getData();
    return (data && data.TEAM_PALETTES && data.TEAM_PALETTES[teamId]) || data.TEAM_PALETTES[1];
  }

  /* ==========================================================================
   * PRECARGA DE ACTIVOS HD FOTORREALISTAS (MOTOS, CASCOS Y CIRCUITOS)
   * ========================================================================== */
  const assetCache = new Map();
  const pendingPreviewDraws = new Map(); // canvas -> circuit
  let asphaltPatternCanvas = null;

  function notifyAssetLoaded() {
    // Re-renderizar miniaturas de circuitos ya pintadas en cuanto lleguen sus fotografías aéreas
    pendingPreviewDraws.forEach((circuit, canvas) => {
      if (canvas && canvas.isConnected) {
        drawCircuitPreview(canvas, circuit, true);
      } else {
        pendingPreviewDraws.delete(canvas);
      }
    });
    // Regenerar capa estática del circuito en carrera si estaba esperando foto aérea
    if (raceView.circuit && raceView.curve) {
      rebuildStaticTrackLayer();
    }
    // Refrescar previews de motos del garaje / HUD / podio
    bikeRegistry.forEach((item) => renderSingleBike(item));
  }

  function loadAsset(key, src) {
    if (assetCache.has(key)) return assetCache.get(key);
    const img = new Image();
    img.decoding = 'async';
    img.onload = notifyAssetLoaded;
    img.src = src;
    assetCache.set(key, img);
    return img;
  }

  function getReadyImage(key) {
    const im = assetCache.get(key);
    return (im && im.complete && im.naturalWidth > 0) ? im : null;
  }

  function preloadAllAssets() {
    const models = ['superbike', 'turbo', 'rally', 'cyber'];
    const helmets = ['classic', 'aero', 'bolt', 'crown'];
    const circuits = ['costa_sol', 'urbano_neon', 'sierra_nevada', 'sahara_dunas', 'sakura_intl', 'volcan_magma'];

    models.forEach((m) => {
      for (let t = 1; t <= 4; t++) {
        loadAsset(`bike_${m}_${t}`, `assets/bikes/${m}_${t}.png`);
      }
    });
    helmets.forEach((h) => {
      for (let t = 1; t <= 4; t++) {
        loadAsset(`helmet_${h}_${t}`, `assets/helmets/${h}_${t}.png`);
      }
    });
    circuits.forEach((cid) => {
      loadAsset(`aerial_${cid}`, `assets/circuits/aerial_${cid}.jpg`);
      loadAsset(`sprint_${cid}`, `assets/circuits/sprint_${cid}.jpg`);
    });
  }

  // Patrón fino de grano de asfalto realista reutilizable
  function getAsphaltTexture() {
    if (asphaltPatternCanvas) return asphaltPatternCanvas;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const cx = c.getContext('2d');
    cx.fillStyle = 'rgba(0,0,0,0)';
    cx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 420; i++) {
      const x = (i * 37) % 64;
      const y = (i * 53 + (i % 7) * 9) % 64;
      const light = i % 3 === 0;
      cx.fillStyle = light ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      cx.fillRect(x, y, 1 + (i % 2), 1);
    }
    asphaltPatternCanvas = c;
    return c;
  }

  preloadAllAssets();

  /* ==========================================================================
   * RENDERIZADO FOTORREALISTA DE MOTO + CASCO + EFECTOS DINÁMICOS
   * ========================================================================== */
  function drawWheelMotionBlur(ctx, wx, wy, r, phase, team, isCyber, intensity) {
    ctx.save();
    ctx.translate(wx, wy);
    const rot = phase * (intensity > 1 ? 14 : 6);
    ctx.rotate(rot);

    // Reflejo metálico giratorio sobre la llanta y disco de freno
    ctx.strokeStyle = isCyber
      ? team.light
      : `rgba(226, 232, 240, ${(0.18 * intensity).toFixed(2)})`;
    ctx.lineWidth = isCyber ? 2.4 : 2.2;
    for (let i = 0; i < 3; i++) {
      const a0 = i * ((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.64, a0, a0 + 0.72);
      ctx.stroke();
    }

    // Destello del disco de freno perforado
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.16 * intensity).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.40, 0.3, 1.4);
    ctx.stroke();
    ctx.restore();
  }

  function drawExhaustFlame(ctx, ex, ey, phase, team) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flicker = 0.85 + 0.30 * Math.sin(phase * 48);
    const len = 54 * flicker;

    // Halo exterior naranja/calor
    const outer = ctx.createRadialGradient(ex - len * 0.25, ey, 2, ex - len * 0.45, ey, len);
    outer.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    outer.addColorStop(0.24, 'rgba(125, 211, 252, 0.85)'); // llama azul titanio MotoGP
    outer.addColorStop(0.55, 'rgba(249, 115, 22, 0.65)');
    outer.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.ellipse(ex - len * 0.45, ey, len * 0.65, 13 * flicker, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Núcleo incandescente direccional
    const core = ctx.createLinearGradient(ex, ey, ex - len * 0.95, ey - 8);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.35, '#bae6fd');
    core.addColorStop(0.75, team.flameMid || '#fde047');
    core.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(ex + 2, ey - 5);
    ctx.lineTo(ex - len, ey - 10 * flicker);
    ctx.lineTo(ex - len * 0.72, ey + 2);
    ctx.lineTo(ex + 2, ey + 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSkidEffects(ctx, rx, ry, phase) {
    ctx.save();
    // Nubes volumétricas de humo de neumático quemado
    for (let i = 0; i < 6; i++) {
      const p = ((phase * 3.2 + i * 0.17) % 1);
      const sx = rx - 14 - p * 86;
      const sy = ry + 28 - p * 34 + Math.sin(phase * 12 + i) * 5;
      const rad = 14 + p * 26;
      const alpha = (1 - p) * 0.45;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad);
      g.addColorStop(0, `rgba(226, 232, 240, ${alpha.toFixed(2)})`);
      g.addColorStop(0.6, `rgba(148, 163, 184, ${(alpha * 0.55).toFixed(2)})`);
      g.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chispas incandescentes de estribera/frenada
    ctx.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 9; s++) {
      const sp = ((phase * 5.4 + s * 0.13) % 1);
      const x0 = rx + 6 - sp * 78;
      const y0 = ry + 36 - Math.sin(sp * Math.PI) * (10 + (s % 4) * 6);
      ctx.strokeStyle = s % 2 === 0 ? '#fef08a' : '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + 10, y0 + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRealisticBike(ctx, targetW, targetH, riderCfg, nowSec, state, opts) {
    const teamId = riderCfg.id || 1;
    const team = getTeamPalette(teamId);
    const bikeType = riderCfg.bike || 'superbike';
    const helmetType = riderCfg.helmet || 'classic';
    const anchor = BIKE_ANCHORS[bikeType] || BIKE_ANCHORS.superbike;

    const bikeImg = getReadyImage(`bike_${bikeType}_${teamId}`);
    const helmImg = getReadyImage(`helmet_${helmetType}_${teamId}`);

    const scale = Math.min(targetW / BIKE_W, targetH / BIKE_H);
    const offX = (targetW - BIKE_W * scale) * 0.5;
    const offY = (targetH - BIKE_H * scale) * 0.5;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(offX, offY);
    ctx.scale(scale, scale);

    const isBoost = state === 'boost' || state === 'victory';
    const isSkid = state === 'skid';
    const isMoving = Boolean(opts && opts.moving);

    // Sombra de contacto realista sobre el suelo/asfalto
    const shadowScaleX = isBoost ? 0.86 : 1.0;
    const shadowGrad = ctx.createRadialGradient(180, 228, 12, 180, 228, 148);
    shadowGrad.addColorStop(0, 'rgba(2, 6, 14, 0.72)');
    shadowGrad.addColorStop(0.6, 'rgba(2, 6, 14, 0.36)');
    shadowGrad.addColorStop(1, 'rgba(2, 6, 14, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(176, 228, 152 * shadowScaleX, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Efectos traseros antes de la moto (humo de derrape)
    if (isSkid) {
      drawSkidEffects(ctx, anchor.rearWheel.x, anchor.rearWheel.y, nowSec);
    }

    // Dinámica de suspensión y caballito pivotando exactamente sobre el eje de la rueda trasera
    const vibY = isBoost
      ? Math.sin(nowSec * 42) * 1.4
      : isSkid
        ? Math.sin(nowSec * 36) * 2.1
        : Math.sin(nowSec * 14) * 0.9;
    const pitchRad = isBoost
      ? (-0.115 - Math.sin(nowSec * 9) * 0.018)
      : isSkid
        ? (0.045 + Math.sin(nowSec * 18) * 0.015)
        : (isMoving ? -0.012 : 0);

    ctx.save();
    ctx.translate(anchor.rearWheel.x, anchor.rearWheel.y + vibY);
    ctx.rotate(pitchRad);
    ctx.translate(-anchor.rearWheel.x, -anchor.rearWheel.y);

    // Llama de escape titanio en boost/victoria
    if (isBoost) {
      drawExhaustFlame(ctx, anchor.exhaust.x, anchor.exhaust.y, nowSec, team);
    }

    // Haz de faro delantero sutil en movimiento o circuitos nocturnos
    if (isMoving || (opts && opts.headlight)) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hl = anchor.headlight;
      const beam = ctx.createLinearGradient(hl.x, hl.y, hl.x + 115, hl.y + 22);
      beam.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
      beam.addColorStop(0.5, 'rgba(224, 242, 254, 0.16)');
      beam.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(hl.x, hl.y - 6);
      ctx.lineTo(hl.x + 120, hl.y - 18);
      ctx.lineTo(hl.x + 120, hl.y + 42);
      ctx.lineTo(hl.x, hl.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Dibujar fotografía de estudio HD de la moto + piloto
    if (bikeImg) {
      ctx.drawImage(bikeImg, 0, 0, BIKE_W, BIKE_H);
    } else {
      // Fallback limpio mientras cargan los PNG
      ctx.fillStyle = team.main;
      ctx.beginPath();
      ctx.roundRect(60, 90, 240, 100, 18);
      ctx.fill();
    }

    // Superponer el casco fotorrealista personalizado en la cabeza del piloto
    if (helmImg) {
      const h = anchor.helmet;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate((h.rotDeg * Math.PI) / 180);
      ctx.drawImage(helmImg, -h.size * 0.5, -h.size * 0.5, h.size, h.size);
      ctx.restore();
    }

    // Desenfoque rotacional realista sobre ambas ruedas
    const wheelIntensity = isBoost ? 1.55 : (isMoving ? 1.0 : 0.45);
    if (!isSkid) {
      drawWheelMotionBlur(ctx, anchor.rearWheel.x, anchor.rearWheel.y, anchor.rearWheel.r, nowSec, team, bikeType === 'cyber', wheelIntensity);
    }
    drawWheelMotionBlur(ctx, anchor.frontWheel.x, anchor.frontWheel.y, anchor.frontWheel.r, nowSec + 0.4, team, bikeType === 'cyber', wheelIntensity);

    // Piloto trasero LED de freno/lluvia (brillo rojo intenso al frenar/derrapar)
    if (isSkid) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bl = anchor.brakeLight;
      const bg = ctx.createRadialGradient(bl.x, bl.y, 1, bl.x, bl.y, 26);
      bg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      bg.addColorStop(0.25, 'rgba(239, 68, 68, 0.92)');
      bg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // Fin pivote caballito

    // Estelas aerodinámicas rápidas en boost
    if (isBoost) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const p = ((nowSec * 3.8 + i * 0.21) % 1);
        const lx = 330 - p * 340;
        const ly = 36 + i * 38;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.42)' : `${team.cssLight}88`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 42, ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Destellos dorados de celebración en podio
    if (state === 'victory') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) {
        const phase = (nowSec * 1.4 + i * 0.37) % 1;
        const sx = 45 + ((i * 43) % 275);
        const sy = 18 + ((i * 29) % 120) - phase * 18;
        const alpha = Math.sin(phase * Math.PI) * 0.9;
        const rad = 2.5 + (i % 3) * 1.4;
        const g = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, rad * 3);
        g.addColorStop(0, `rgba(254, 240, 138, ${alpha.toFixed(2)})`);
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, rad * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  /* ==========================================================================
   * REGISTRO DE PREVIEWS DE MOTOS ANIMADAS (GARAJE / PODIO / HUD)
   * ========================================================================== */
  const bikeRegistry = new Map();

  function registerBikePreview(key, containerOrCanvas, riderCfg, opts) {
    if (!containerOrCanvas) return;
    let canvas = containerOrCanvas;
    if (canvas.tagName !== 'CANVAS') {
      canvas = containerOrCanvas.querySelector('canvas');
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = BIKE_W;
        canvas.height = BIKE_H;
        canvas.className = 'hd-bike-canvas';
        containerOrCanvas.innerHTML = '';
        containerOrCanvas.appendChild(canvas);
      }
    } else if (canvas.width < BIKE_W) {
      canvas.width = BIKE_W;
      canvas.height = BIKE_H;
    }
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    bikeRegistry.set(key, {
      canvas,
      ctx,
      cfg: Object.assign({}, riderCfg),
      state: (opts && opts.state) || 'idle',
      stateUntil: 0
    });
    renderSingleBike(bikeRegistry.get(key), performance.now() / 1000);
  }

  function unregisterBikePreview(key) {
    bikeRegistry.delete(key);
  }

  function updateBikePreview(key, riderCfg) {
    const item = bikeRegistry.get(key);
    if (!item) return;
    item.cfg = Object.assign({}, item.cfg, riderCfg);
    renderSingleBike(item, performance.now() / 1000);
  }

  function setBikePreviewState(key, state, durationMs) {
    const item = bikeRegistry.get(key);
    if (!item) return;
    item.state = state;
    item.stateUntil = durationMs ? performance.now() + durationMs : 0;
    renderSingleBike(item, performance.now() / 1000);
  }

  function renderSingleBike(item, nowSec) {
    if (!item || !item.ctx || !item.canvas) return;
    const t = nowSec !== undefined ? nowSec : performance.now() / 1000;
    item.ctx.clearRect(0, 0, item.canvas.width, item.canvas.height);
    drawRealisticBike(item.ctx, item.canvas.width, item.canvas.height, item.cfg, t, item.state, { moving: false });
  }

  /* ==========================================================================
   * GEOMETRÍA CATMULL-ROM CERRADA Y REPARAMETRIZACIÓN POR ARCO (ESCALA HD)
   * ========================================================================== */
  function buildTrackCurve(waypoints, samplesTotal, scale) {
    const sc = scale || TRACK_SCALE;
    const n = waypoints.length;
    const raw = [];
    const stepsPerSeg = 30;

    for (let i = 0; i < n; i++) {
      const p0 = waypoints[(i - 1 + n) % n];
      const p1 = waypoints[i];
      const p2 = waypoints[(i + 1) % n];
      const p3 = waypoints[(i + 2) % n];

      for (let s = 0; s < stepsPerSeg; s++) {
        const t = s / stepsPerSeg;
        const t2 = t * t;
        const t3 = t2 * t;
        const x = 0.5 * (
          (2 * p1[0]) +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
        ) * sc;
        const y = 0.5 * (
          (2 * p1[1]) +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
        ) * sc;
        raw.push({ x, y });
      }
    }

    const cum = [0];
    let totalLen = 0;
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1];
      const b = raw[i % raw.length];
      totalLen += Math.hypot(b.x - a.x, b.y - a.y);
      cum.push(totalLen);
    }

    const count = samplesTotal || 480;
    const points = [];
    let j = 0;
    for (let k = 0; k < count; k++) {
      const target = (k / count) * totalLen;
      while (j < raw.length - 1 && cum[j + 1] < target) j++;
      const segLen = Math.max(0.0001, cum[j + 1] - cum[j]);
      const frac = (target - cum[j]) / segLen;
      const a = raw[j];
      const b = raw[(j + 1) % raw.length];
      points.push({
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac
      });
    }

    for (let k = 0; k < count; k++) {
      const prev = points[(k - 1 + count) % count];
      const next = points[(k + 1) % count];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      points[k].tx = dx / len;
      points[k].ty = dy / len;
      points[k].nx = -dy / len;
      points[k].ny = dx / len;
    }

    return { points, totalLen };
  }

  function sampleTrack(curve, progress01) {
    const pts = curve.points;
    const n = pts.length;
    const wrapped = ((progress01 % 1) + 1) % 1;
    const fIdx = wrapped * n;
    const i0 = Math.floor(fIdx) % n;
    const i1 = (i0 + 1) % n;
    const frac = fIdx - Math.floor(fIdx);
    const a = pts[i0];
    const b = pts[i1];
    const tx = a.tx + (b.tx - a.tx) * frac;
    const ty = a.ty + (b.ty - a.ty) * frac;
    const tlen = Math.hypot(tx, ty) || 1;
    return {
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
      tx: tx / tlen,
      ty: ty / tlen,
      nx: -ty / tlen,
      ny: tx / tlen
    };
  }

  function traceClosedPath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
  }

  /* ==========================================================================
   * CIRCUITO AÉREO FOTORREALISTA HD (900x525) — FOTOGRAFÍA AÉREA + ASFALTO FIA
   * ========================================================================== */
  function drawRealisticTrackStatic(ctx, w, h, circuit, curve) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1. Fotografía aérea satelital del bioma
    const aerial = getReadyImage(`aerial_${circuit.id}`);
    if (aerial) {
      const sc = Math.max(w / aerial.naturalWidth, h / aerial.naturalHeight);
      const dw = aerial.naturalWidth * sc;
      const dh = aerial.naturalHeight * sc;
      ctx.drawImage(aerial, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, circuit.skyTop);
      g.addColorStop(0.25, circuit.groundB);
      g.addColorStop(1, circuit.groundA);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // Ligero oscurecimiento cinematográfico en bordes para contrastar el trazado MotoGP
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(4, 8, 16, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    const pts = curve.points;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 2. Sombra de terreno / escapatoria de grava FIA alrededor del trazado
    ctx.save();
    traceClosedPath(ctx, pts);
    ctx.strokeStyle = 'rgba(8, 12, 18, 0.55)';
    ctx.lineWidth = 66;
    ctx.stroke();

    // Escapatoria de grava clara/arena fina exterior
    const gravelCol = circuit.biome === 'volcano'
      ? 'rgba(54, 46, 44, 0.78)'
      : circuit.biome === 'city'
        ? 'rgba(30, 41, 59, 0.85)'
        : circuit.biome === 'desert'
          ? 'rgba(180, 132, 76, 0.72)'
          : 'rgba(148, 144, 132, 0.65)';
    ctx.strokeStyle = gravelCol;
    ctx.lineWidth = 58;
    ctx.stroke();
    ctx.restore();

    // 3. Pianos FIA (kerbs) biselados alternando colores del circuito
    ctx.save();
    traceClosedPath(ctx, pts);
    ctx.strokeStyle = circuit.kerbB;
    ctx.lineWidth = 48;
    ctx.stroke();

    ctx.setLineDash([14, 14]);
    ctx.strokeStyle = circuit.kerbA;
    ctx.lineWidth = 48;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 4. Borde de hormigón / límite exterior oscuro del asfalto
    traceClosedPath(ctx, pts);
    ctx.strokeStyle = '#11161f';
    ctx.lineWidth = 41;
    ctx.stroke();

    // 5. Superficie principal de asfalto fotorrealista con grano agregado
    traceClosedPath(ctx, pts);
    ctx.strokeStyle = circuit.biome === 'city' ? '#1e2430' : (circuit.biome === 'volcano' ? '#232020' : '#262d38');
    ctx.lineWidth = 37;
    ctx.stroke();

    // Textura fina de grano de asfalto sobre la pista
    const pat = ctx.createPattern(getAsphaltTexture(), 'repeat');
    if (pat) {
      traceClosedPath(ctx, pts);
      ctx.strokeStyle = pat;
      ctx.lineWidth = 36;
      ctx.stroke();
    }

    // Líneas blancas continuas de límite de pista (Track Limits FIA)
    traceClosedPath(ctx, pts);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 33.5;
    ctx.stroke();

    // Interior del asfalto entre límites blancos
    traceClosedPath(ctx, pts);
    ctx.strokeStyle = circuit.biome === 'city' ? '#212836' : (circuit.biome === 'volcano' ? '#262221' : '#2b3340');
    ctx.lineWidth = 30.5;
    ctx.stroke();

    // Trazo oscuro de goma acumulada (racing line realista)
    traceClosedPath(ctx, pts);
    ctx.strokeStyle = 'rgba(10, 14, 22, 0.36)';
    ctx.lineWidth = 14;
    ctx.stroke();

    // Brillo sutil central de asfalto pulido
    traceClosedPath(ctx, pts);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // 6. Línea de salida/meta a cuadros HD + cajones de parrilla MotoGP
    const startPt = sampleTrack(curve, 0);
    const angle = Math.atan2(startPt.ty, startPt.tx);

    ctx.save();
    ctx.translate(startPt.x, startPt.y);
    ctx.rotate(angle);

    // Cajones de parrilla de salida (detrás de la meta)
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
    ctx.lineWidth = 1.6;
    const gridSlots = [[-20, -9], [-28, 0], [-36, 9], [-44, -4]];
    gridSlots.forEach(([gx, gy]) => {
      ctx.beginPath();
      ctx.moveTo(gx + 5, gy - 4);
      ctx.lineTo(gx + 10, gy - 4);
      ctx.lineTo(gx + 10, gy + 4);
      ctx.lineTo(gx + 5, gy + 4);
      ctx.stroke();
    });

    // Franja a cuadros de meta (2 filas x 8 cuadros)
    const sq = 4;
    for (let row = 0; row < 2; row++) {
      for (let col = -4; col < 4; col++) {
        ctx.fillStyle = ((row + col + 8) % 2 === 0) ? '#f8fafc' : '#0f172a';
        ctx.fillRect(row * sq - sq, col * sq, sq, sq);
      }
    }

    // Sombra proyectada por el puente/arco de meta sobre el asfalto
    ctx.fillStyle = 'rgba(2, 6, 14, 0.42)';
    ctx.fillRect(8, -22, 9, 44);

    // Arco metálico de meta (estructura truss realista)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5, -28, 10, 56);
    const trussGrad = ctx.createLinearGradient(0, -28, 0, 28);
    trussGrad.addColorStop(0, '#94a3b8');
    trussGrad.addColorStop(0.5, '#e2e8f0');
    trussGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = trussGrad;
    ctx.fillRect(-3.5, -26, 7, 52);
    // Franja roja MotoGP en el arco
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-2, -20, 4, 40);
    ctx.restore();

    ctx.restore();
  }

  /* ==========================================================================
   * MINIATURA HD PARA TARJETAS DE SELECCIÓN DE CIRCUITO
   * ========================================================================== */
  function drawCircuitPreview(canvas, circuit, skipRegister) {
    if (!canvas || !circuit) return;
    if (!skipRegister) {
      pendingPreviewDraws.set(canvas, circuit);
    }

    // Actualizar resolución interna del canvas de miniatura a HD (360x210)
    if (canvas.width < 360 || canvas.height < 210) {
      canvas.width = 360;
      canvas.height = 210;
    }

    const off = document.createElement('canvas');
    off.width = TRACK_W;
    off.height = TRACK_H;
    const octx = off.getContext('2d');
    const curve = buildTrackCurve(circuit.waypoints, 360, TRACK_SCALE);
    drawRealisticTrackStatic(octx, TRACK_W, TRACK_H, circuit, curve);

    // Marcadores de sectores limpios en la miniatura
    for (let s = 1; s < circuit.parts; s++) {
      const pt = sampleTrack(curve, s / circuit.parts);
      octx.save();
      octx.fillStyle = '#090d16';
      octx.beginPath();
      octx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#facc15';
      octx.beginPath();
      octx.arc(pt.x, pt.y, 7.2, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    }

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }

  /* ==========================================================================
   * MOTO AÉREA REALISTA ORIENTADA EN PISTA + ETIQUETA TELEMETRÍA MOTOGP
   * ========================================================================== */
  function drawAerialTrackBike(ctx, x, y, angleRad, rider, isActive, nowSec, isNight) {
    const team = getTeamPalette(rider.id);

    ctx.save();

    // Halo pulsante de telemetría si es el piloto activo
    if (isActive) {
      const pulse = 18 + Math.sin(nowSec * 6.5) * 3.5;
      const halo = ctx.createRadialGradient(x, y, 4, x, y, pulse + 8);
      halo.addColorStop(0, 'rgba(250, 204, 21, 0.35)');
      halo.addColorStop(0.6, 'rgba(250, 204, 21, 0.14)');
      halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, pulse + 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Transformación orientada exactamente a la tangente del circuito
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);

    // Cono de faro delantero en circuitos nocturnos o volcánicos
    if (isNight || isActive) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamLen = isNight ? 58 : 34;
      const bg = ctx.createLinearGradient(12, 0, 12 + beamLen, 0);
      bg.addColorStop(0, isNight ? 'rgba(254, 249, 195, 0.55)' : 'rgba(254, 249, 195, 0.25)');
      bg.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(11, -2.5);
      ctx.lineTo(12 + beamLen, -13);
      ctx.lineTo(12 + beamLen, 13);
      ctx.lineTo(11, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Sombra realista proyectada sobre el asfalto
    ctx.fillStyle = 'rgba(2, 6, 14, 0.62)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 15, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Neumáticos delantero y trasero (slicks negros)
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.roundRect(-14, -2.8, 9, 5.6, 2.5);
    ctx.roundRect(6, -2.5, 9, 5.0, 2.5);
    ctx.fill();

    // Carenado aerodinámico vista cenital realista
    const bodyGrad = ctx.createLinearGradient(-12, -5, 13, 5);
    bodyGrad.addColorStop(0, team.dark);
    bodyGrad.addColorStop(0.5, team.main);
    bodyGrad.addColorStop(1, team.light);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-12, -3.5);
    ctx.lineTo(4, -5.8);
    ctx.quadraticCurveTo(14, -4.5, 15, 0);
    ctx.quadraticCurveTo(14, 4.5, 4, 5.8);
    ctx.lineTo(-12, 3.5);
    ctx.closePath();
    ctx.fill();

    // Borde metálico / alerones MotoGP
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Cúpula oscura aerodinámica
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(9, 0, 4.2, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.beginPath();
    ctx.ellipse(9.5, -0.6, 2.2, 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Piloto en mono oscuro + hombros del equipo
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 7, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.main;
    ctx.beginPath();
    ctx.ellipse(0, -3.6, 3.2, 1.5, 0.25, 0, Math.PI * 2);
    ctx.ellipse(0, 3.6, 3.2, 1.5, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Casco MotoGP cenital con brillo especular
    ctx.fillStyle = team.light;
    ctx.beginPath();
    ctx.arc(3.5, 0, 3.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Visera del casco
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(5.1, 0, 2.3, -0.8, 0.8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(2.4, -1.2, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // Fin rotación de la moto

    // Etiqueta de telemetría MotoGP (J1..J4) siempre horizontal encima de la moto
    const tagW = 30;
    const tagH = 16;
    const tx = Math.round(x - tagW * 0.5);
    const ty = Math.round(y - 28);

    ctx.fillStyle = 'rgba(8, 12, 20, 0.90)';
    ctx.beginPath();
    ctx.roundRect(tx, ty, tagW, tagH, 4);
    ctx.fill();

    ctx.strokeStyle = isActive ? '#facc15' : team.cssMain;
    ctx.lineWidth = isActive ? 1.8 : 1.3;
    ctx.stroke();

    // Franja lateral de color de escudería
    ctx.fillStyle = team.cssMain;
    ctx.beginPath();
    ctx.roundRect(tx + 2, ty + 2, 4, tagH - 4, 1.5);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`J${rider.id}`, tx + tagW * 0.5 + 2, ty + tagH * 0.5 + 0.5);

    ctx.restore();
  }

  /* ==========================================================================
   * MOTOR PRINCIPAL DEL CIRCUITO EN CARRERA + TIRA PANORÁMICA DE VELOCIDAD HD
   * ========================================================================== */
  const raceView = {
    trackCanvas: null,
    trackCtx: null,
    staticLayer: null,
    sprintCanvas: null,
    sprintCtx: null,
    circuit: null,
    curve: null,
    riders: [],
    activeRiderId: 1,
    activeSectorIndex: 0,
    trafficLight: 'idle',
    particles: [],
    sprintScroll: 0,
    sprintSpeed: 6.0,
    displayKmh: 214,
    sprintState: 'idle',
    sprintStateUntil: 0,
    dashAnimations: []
  };

  function rebuildStaticTrackLayer() {
    if (!raceView.circuit || !raceView.curve) return;
    const off = document.createElement('canvas');
    off.width = TRACK_W;
    off.height = TRACK_H;
    const octx = off.getContext('2d');
    drawRealisticTrackStatic(octx, TRACK_W, TRACK_H, raceView.circuit, raceView.curve);
    raceView.staticLayer = off;
  }

  function initRaceStage(trackCanvas, sprintCanvas) {
    if (trackCanvas) {
      trackCanvas.width = TRACK_W;
      trackCanvas.height = TRACK_H;
    }
    if (sprintCanvas) {
      sprintCanvas.width = SPRINT_W;
      sprintCanvas.height = SPRINT_H;
    }
    raceView.trackCanvas = trackCanvas;
    raceView.trackCtx = trackCanvas ? trackCanvas.getContext('2d') : null;
    if (raceView.trackCtx) raceView.trackCtx.imageSmoothingEnabled = true;

    raceView.sprintCanvas = sprintCanvas;
    raceView.sprintCtx = sprintCanvas ? sprintCanvas.getContext('2d') : null;
    if (raceView.sprintCtx) raceView.sprintCtx.imageSmoothingEnabled = true;
  }

  function loadCircuit(circuit, ridersList) {
    raceView.circuit = circuit;
    raceView.curve = buildTrackCurve(circuit.waypoints, 480, TRACK_SCALE);
    raceView.particles = [];
    raceView.dashAnimations = [];
    raceView.activeSectorIndex = 0;
    raceView.trafficLight = 'idle';

    rebuildStaticTrackLayer();

    raceView.riders = (ridersList || []).map((r, idx) => ({
      id: r.id,
      name: r.name,
      bike: r.bike,
      helmet: r.helmet,
      visualProgress: 0,
      targetProgress: 0,
      laneOffset: (idx - ((ridersList.length - 1) / 2)) * 9.5,
      gridStagger: (idx - ((ridersList.length - 1) / 2)) * 0.0085,
      facingLeft: false
    }));
  }

  function setActiveRaceContext(riderId, sectorIndex, trafficLight) {
    raceView.activeRiderId = riderId;
    raceView.activeSectorIndex = sectorIndex;
    if (trafficLight !== undefined) {
      raceView.trafficLight = trafficLight;
    }
  }

  function setTrafficLight(state) {
    raceView.trafficLight = state;
  }

  function animateRiderSector(riderId, fromProgress, toProgress, isCorrect, durationMs) {
    const dur = durationMs || 1100;
    raceView.dashAnimations = raceView.dashAnimations.filter((a) => a.riderId !== riderId);
    raceView.dashAnimations.push({
      riderId,
      from: fromProgress,
      to: toProgress,
      startTime: performance.now(),
      duration: dur,
      kind: isCorrect ? 'boost' : 'skid'
    });

    raceView.sprintState = isCorrect ? 'boost' : 'skid';
    raceView.sprintStateUntil = performance.now() + dur + 380;
  }

  function snapRidersProgress(progressMap) {
    raceView.dashAnimations = [];
    raceView.riders.forEach((r) => {
      if (progressMap[r.id] !== undefined) {
        r.visualProgress = progressMap[r.id];
        r.targetProgress = progressMap[r.id];
      }
    });
  }

  function spawnTrackParticle(x, y, kind, team) {
    const count = kind === 'boost' ? 2 : 2;
    for (let i = 0; i < count; i++) {
      raceView.particles.push({
        x: x + (Math.random() * 8 - 4),
        y: y + (Math.random() * 8 - 4),
        vx: (Math.random() - 0.5) * 1.4,
        vy: -0.4 - Math.random() * 1.0,
        life: 18 + Math.floor(Math.random() * 14),
        maxLife: 32,
        kind,
        color: kind === 'boost'
          ? (Math.random() > 0.45 ? '#7dd3fc' : (team.flameMid || '#fde047'))
          : (Math.random() > 0.35 ? '#cbd5e1' : '#f97316'),
        size: kind === 'boost' ? (3 + Math.random() * 3) : (5 + Math.random() * 5)
      });
    }
  }

  function renderTrackFrame(now) {
    const ctx = raceView.trackCtx;
    const circuit = raceView.circuit;
    const curve = raceView.curve;
    if (!ctx || !circuit || !curve || !raceView.staticLayer) return;

    const nowSec = now / 1000;
    const isNight = circuit.biome === 'city' || circuit.biome === 'volcano';

    // 1. Capa estática HD (fotografía aérea + asfalto FIA)
    ctx.clearRect(0, 0, TRACK_W, TRACK_H);
    ctx.drawImage(raceView.staticLayer, 0, 0);

    // 2. Resaltado de telemetría del tramo activo actual sobre el asfalto
    const parts = circuit.parts;
    const secIdx = Math.max(0, Math.min(parts - 1, raceView.activeSectorIndex));
    const startIdx = Math.floor((secIdx / parts) * curve.points.length);
    const endIdx = Math.floor(((secIdx + 1) / parts) * curve.points.length);
    const pulseAlpha = 0.24 + 0.14 * Math.sin(nowSec * 5.2);

    ctx.save();
    ctx.beginPath();
    for (let i = startIdx; i <= endIdx; i++) {
      const p = curve.points[i % curve.points.length];
      if (i === startIdx) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulseAlpha.toFixed(2)})`;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Línea animada de dirección sobre el tramo activo
    ctx.setLineDash([12, 16]);
    ctx.lineDashOffset = -(nowSec * 48);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 3. Efectos atmosféricos sutiles por bioma
    ctx.save();
    if (circuit.biome === 'coast') {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) {
        const sx = (i * 59 + Math.sin(nowSec * 1.3 + i) * 18) % TRACK_W;
        const sy = 16 + (i * 19) % 72;
        const a = 0.25 + 0.35 * Math.max(0, Math.sin(nowSec * 3.8 + i * 1.7));
        ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
        ctx.fillRect(sx, sy, 6, 1.5);
      }
    } else if (circuit.biome === 'sakura') {
      for (let k = 0; k < 18; k++) {
        const px = ((k * 67 + nowSec * (28 + (k % 3) * 10)) % (TRACK_W + 20)) - 10;
        const py = ((k * 43 + nowSec * (16 + (k % 4) * 6)) % (TRACK_H + 20)) - 10;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(nowSec * 1.8 + k);
        ctx.fillStyle = k % 2 === 0 ? 'rgba(251, 207, 232, 0.85)' : 'rgba(244, 114, 182, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.8, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (circuit.biome === 'volcano') {
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 22; k++) {
        const phase = (nowSec * 0.45 + k * 0.19) % 1;
        const ex = (k * 47 + Math.sin(nowSec * 2 + k) * 16) % TRACK_W;
        const ey = TRACK_H - phase * TRACK_H;
        const a = Math.sin(phase * Math.PI) * 0.85;
        ctx.fillStyle = k % 2 === 0 ? `rgba(251, 146, 60, ${a.toFixed(2)})` : `rgba(254, 240, 138, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.6 + (k % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (circuit.biome === 'city') {
      // Focos halógenos parpadeando suavemente en el perímetro
      ctx.globalCompositeOperation = 'lighter';
      const towers = [[195, 170], [775, 195], [245, 455], [780, 445]];
      towers.forEach(([fx, fy], idx) => {
        const pulse = 0.22 + 0.06 * Math.sin(nowSec * 3 + idx);
        const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 42);
        fg.addColorStop(0, `rgba(224, 242, 254, ${(pulse * 2.2).toFixed(2)})`);
        fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy, 42, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();

    // 4. Hitos numerados de sector (estilo balizas fibra de carbono MotoGP)
    for (let s = 1; s < parts; s++) {
      const frac = s / parts;
      const pt = sampleTrack(curve, frac);
      const bx = pt.x + pt.nx * 36;
      const by = pt.y + pt.ny * 36;
      const isCurrent = s === secIdx;
      const isDone = s < secIdx;

      ctx.save();
      // Línea de enlace sutil al asfalto
      ctx.strokeStyle = isCurrent ? 'rgba(250, 204, 21, 0.7)' : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pt.x + pt.nx * 18, pt.y + pt.ny * 18);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Cápsula circular del sector
      ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
      ctx.beginPath();
      ctx.arc(bx, by, 12.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isCurrent ? '#facc15' : (isDone ? '#22c55e' : '#475569');
      ctx.lineWidth = isCurrent ? 2.4 : 1.8;
      ctx.stroke();

      ctx.fillStyle = isCurrent ? '#facc15' : (isDone ? '#4ade80' : '#e2e8f0');
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(s + 1), bx, by + 0.5);
      ctx.restore();
    }

    // Semáforo LED en el arco de salida
    const startPt = sampleTrack(curve, 0);
    const lx = startPt.x;
    const ly = startPt.y - 34;
    const lightCol = raceView.trafficLight === 'green'
      ? '#22c55e'
      : raceView.trafficLight === 'red'
        ? '#ef4444'
        : raceView.trafficLight === 'amber'
          ? '#facc15'
          : '#475569';

    ctx.save();
    ctx.fillStyle = '#090d14';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(lx - 22, ly - 8, 44, 15, 4);
    ctx.fill();
    ctx.stroke();

    [-12, 0, 12].forEach((dx) => {
      if (raceView.trafficLight !== 'idle') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gl = ctx.createRadialGradient(lx + dx, ly - 0.5, 1, lx + dx, ly - 0.5, 11);
        gl.addColorStop(0, lightCol);
        gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.arc(lx + dx, ly - 0.5, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = lightCol;
      ctx.beginPath();
      ctx.arc(lx + dx, ly - 0.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // 5. Actualizar animaciones de avance de las motos
    const stillActive = [];
    raceView.dashAnimations.forEach((anim) => {
      const t = Math.min(1, (now - anim.startTime) / anim.duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const rider = raceView.riders.find((r) => r.id === anim.riderId);
      if (rider) {
        rider.visualProgress = anim.from + (anim.to - anim.from) * eased;
        const pt = sampleTrack(curve, rider.visualProgress);
        if (t < 0.96 && Math.random() < 0.78) {
          spawnTrackParticle(
            pt.x + pt.nx * rider.laneOffset,
            pt.y + pt.ny * rider.laneOffset,
            anim.kind,
            getTeamPalette(rider.id)
          );
        }
      }
      if (t < 1) {
        stillActive.push(anim);
      } else if (rider) {
        rider.visualProgress = anim.to;
      }
    });
    raceView.dashAnimations = stillActive;

    // 6. Dibujar partículas volumétricas de pista (llama azul/dorada o humo de derrape)
    for (let i = raceView.particles.length - 1; i >= 0; i--) {
      const p = raceView.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) {
        raceView.particles.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      if (p.kind === 'boost') ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.size * 1.4);
      g.addColorStop(0, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Dibujar todas las motos orientadas al circuito (la activa al final para máxima claridad)
    const sortedForDraw = raceView.riders.slice().sort((a, b) => {
      if (a.id === raceView.activeRiderId) return 1;
      if (b.id === raceView.activeRiderId) return -1;
      return a.id - b.id;
    });

    sortedForDraw.forEach((r) => {
      const baseProg = Math.min(0.998, Math.max(0, r.visualProgress));
      const prog = ((baseProg + (r.gridStagger || 0)) % 1 + 1) % 1;
      const pt = sampleTrack(curve, prog);
      const angle = Math.atan2(pt.ty, pt.tx);
      const rx = pt.x + pt.nx * r.laneOffset;
      const ry = pt.y + pt.ny * r.laneOffset;
      drawAerialTrackBike(ctx, rx, ry, angle, r, r.id === raceView.activeRiderId, nowSec, isNight);
    });
  }

  /* ==========================================================================
   * TIRA PANORÁMICA LATERAL DE VELOCIDAD HD (960x220) — TELEMETRÍA MOTOGP
   * ========================================================================== */
  function renderSprintStrip(now) {
    const ctx = raceView.sprintCtx;
    const circuit = raceView.circuit;
    if (!ctx || !circuit) return;

    const nowSec = now / 1000;
    const activeState = now < raceView.sprintStateUntil ? raceView.sprintState : 'idle';
    const targetSpeed = activeState === 'boost' ? 24.0 : (activeState === 'skid' ? 3.8 : 11.0);
    const targetKmh = activeState === 'boost' ? 338 : (activeState === 'skid' ? 86 : 226);

    raceView.sprintSpeed += (targetSpeed - raceView.sprintSpeed) * 0.11;
    raceView.displayKmh += (targetKmh - raceView.displayKmh) * 0.09;
    raceView.sprintScroll = (raceView.sprintScroll + raceView.sprintSpeed) % 1280;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1. Panorama fotorrealista con scroll parallax fluido (parte superior: 0..154px)
    const panoH = 158;
    const pano = getReadyImage(`sprint_${circuit.id}`);
    if (pano) {
      const scrollX = Math.floor((raceView.sprintScroll * 0.65) % 1280);
      ctx.drawImage(pano, -scrollX, 0, 1280, panoH);
      ctx.drawImage(pano, 1280 - scrollX, 0, 1280, panoH);
    } else {
      const sg = ctx.createLinearGradient(0, 0, 0, panoH);
      sg.addColorStop(0, circuit.skyTop);
      sg.addColorStop(0.7, circuit.skyBot);
      sg.addColorStop(1, circuit.groundA);
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, SPRINT_W, panoH);
    }

    // 2. Piano superior FIA en perspectiva (y = 148..156)
    const roadTop = 152;
    const kerbPeriod = 64;
    const kerbOff = (raceView.sprintScroll * 2.2) % kerbPeriod;
    for (let x = -kerbOff; x < SPRINT_W + kerbPeriod; x += 32) {
      const idx = Math.floor((x + kerbOff) / 32);
      ctx.fillStyle = idx % 2 === 0 ? circuit.kerbA : circuit.kerbB;
      ctx.fillRect(x, roadTop - 5, 33, 6);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, roadTop + 1, SPRINT_W, 2);

    // 3. Asfalto fotorrealista con perspectiva, reflejos y líneas de alta velocidad (y = 153..220)
    const asphaltGrad = ctx.createLinearGradient(0, roadTop, 0, SPRINT_H);
    if (circuit.biome === 'city') {
      asphaltGrad.addColorStop(0, '#141923');
      asphaltGrad.addColorStop(0.45, '#1e2636');
      asphaltGrad.addColorStop(1, '#0e131c');
    } else {
      asphaltGrad.addColorStop(0, '#1e242d');
      asphaltGrad.addColorStop(0.5, '#2b3340');
      asphaltGrad.addColorStop(1, '#181e27');
    }
    ctx.fillStyle = asphaltGrad;
    ctx.fillRect(0, roadTop + 1, SPRINT_W, SPRINT_H - roadTop);

    // Línea blanca superior del borde de pista
    ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.fillRect(0, roadTop + 3, SPRINT_W, 2.5);

    // Estrías horizontales de grano de asfalto en movimiento (efecto velocidad 250+ km/h)
    const grainOff = (raceView.sprintScroll * 3.8) % 240;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let row = 0; row < 7; row++) {
      const ry = roadTop + 10 + row * 8;
      const len = 36 + (row % 3) * 28;
      for (let x = -grainOff + (row * 47) % 120; x < SPRINT_W + 120; x += 140) {
        ctx.fillRect(x, ry, len, 1.5);
      }
    }

    // Marcas viales discontinuas centrales en movimiento rápido
    const dashPeriod = 140;
    const dashOff = (raceView.sprintScroll * 3.1) % dashPeriod;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.42)';
    for (let x = -dashOff; x < SPRINT_W + dashPeriod; x += dashPeriod) {
      ctx.fillRect(x, roadTop + 30, 56, 3.5);
    }

    // Piano inferior FIA en primer plano
    for (let x = -kerbOff * 1.15; x < SPRINT_W + kerbPeriod; x += 40) {
      const idx = Math.floor((x + kerbOff * 1.15) / 40);
      ctx.fillStyle = idx % 2 === 0 ? circuit.kerbB : circuit.kerbA;
      ctx.fillRect(x, SPRINT_H - 7, 41, 7);
    }

    // 4. Moto fotorrealista del piloto activo rodando sobre el asfalto
    const activeRider = raceView.riders.find((r) => r.id === raceView.activeRiderId) || raceView.riders[0];
    if (activeRider) {
      const boostShift = activeState === 'boost' ? 62 : (activeState === 'skid' ? -36 : 0);
      const bikeBoxW = 246;
      const bikeBoxH = 164;
      const bx = Math.round(SPRINT_W * 0.36 + boostShift);
      const by = 48;

      ctx.save();
      ctx.translate(bx, by);
      drawRealisticBike(ctx, bikeBoxW, bikeBoxH, activeRider, nowSec, activeState, {
        moving: true,
        headlight: circuit.biome === 'city' || circuit.biome === 'volcano'
      });
      ctx.restore();
    }

    // 5. Viñeta lateral de cámara broadcast + widget de telemetría de velocidad MotoGP
    const camVig = ctx.createLinearGradient(0, 0, SPRINT_W, 0);
    camVig.addColorStop(0, 'rgba(6, 10, 18, 0.45)');
    camVig.addColorStop(0.12, 'rgba(6, 10, 18, 0)');
    camVig.addColorStop(0.88, 'rgba(6, 10, 18, 0)');
    camVig.addColorStop(1, 'rgba(6, 10, 18, 0.55)');
    ctx.fillStyle = camVig;
    ctx.fillRect(0, 0, SPRINT_W, SPRINT_H);

    // Mini HUD de telemetría en esquina superior derecha
    const kmhVal = Math.round(raceView.displayKmh + Math.sin(nowSec * 9) * 2);
    const hudW = 148;
    const hudH = 44;
    const hx = SPRINT_W - hudW - 14;
    const hy = 12;

    ctx.fillStyle = 'rgba(8, 12, 20, 0.78)';
    ctx.beginPath();
    ctx.roundRect(hx, hy, hudW, hudH, 6);
    ctx.fill();
    ctx.strokeStyle = activeState === 'boost'
      ? 'rgba(56, 189, 248, 0.85)'
      : activeState === 'skid'
        ? 'rgba(239, 68, 68, 0.85)'
        : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Velocidad digital
    ctx.fillStyle = activeState === 'boost' ? '#7dd3fc' : (activeState === 'skid' ? '#f87171' : '#f8fafc');
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(kmhVal), hx + 86, hy + 23);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 10px "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KM/H', hx + 92, hy + 17);

    const statusTxt = activeState === 'boost' ? 'TURBO' : (activeState === 'skid' ? 'FRENO' : '6.ª');
    ctx.fillStyle = activeState === 'boost' ? '#38bdf8' : (activeState === 'skid' ? '#ef4444' : '#facc15');
    ctx.font = '800 10px "Chakra Petch", sans-serif';
    ctx.fillText(statusTxt, hx + 92, hy + 31);

    ctx.restore();
  }

  /* ==========================================================================
   * BUCLE DE ANIMACIÓN FLUIDO 60 FPS
   * ========================================================================== */
  function animationLoop(now) {
    const nowSec = now / 1000;

    bikeRegistry.forEach((item) => {
      if (item.stateUntil && now > item.stateUntil) {
        item.state = 'idle';
        item.stateUntil = 0;
      }
      renderSingleBike(item, nowSec);
    });

    if (raceView.circuit && raceView.trackCanvas) {
      renderTrackFrame(now);
    }
    if (raceView.circuit && raceView.sprintCanvas) {
      renderSprintStrip(now);
    }

    root.requestAnimationFrame(animationLoop);
  }

  root.requestAnimationFrame(animationLoop);

  root.MotosPixelArt = {
    registerBikePreview,
    unregisterBikePreview,
    updateBikePreview,
    setBikePreviewState,
    drawCircuitPreview,
    initRaceStage,
    loadCircuit,
    setActiveRaceContext,
    setTrafficLight,
    animateRiderSector,
    snapRidersProgress
  };
})(typeof window !== 'undefined' ? window : globalThis);
