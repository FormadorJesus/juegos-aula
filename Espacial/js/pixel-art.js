/**
 * Espacial/js/pixel-art.js
 * Motor gráfico HD estilo Robotech / Macross OVA para Galaxia Matemática:
 * - Naves Veritech modulares HD (480x360): 4 chasis (VF-1S, Super Strike, VF-19 Shadow, SDF-1)
 *   x 4 sistemas de alas/barrera x 3 armamentos x 2 escuadrones (UN Spacy Skull vs Bermellón)
 * - Animaciones 60 FPS: propulsores vernier con diamantes Mach, Barrera Pinpoint hexagonal rotatoria,
 *   arcos Space-Fold, fogonazos GU-11/Reflex, chispas de impacto y humo/arcos de avería
 * - Fondo orbital Macross HD (1280x720) con planeta anillado, atmósfera terrestre y trazadoras lejanas
 * - Capa de combate HD (960x480): ráfagas láser GU-11, orbe Reflex eléctrico y enjambre de
 *   micro-misiles Macross (Itano Circus) con estelas curvas de humo blanco y explosiones cel-shaded
 */
(function (root) {
  'use strict';

  const SHIP_W = 480;
  const SHIP_H = 360;
  const BG_W = 1280;
  const BG_H = 720;
  const FX_W = 960;
  const FX_H = 480;

  // Posiciones exactas de las toberas en espacio 480x360 (mirando a la derecha)
  const THRUSTER_NOZZLES = {
    interceptor: [
      { x: 76, y: 174, h: 19 },
      { x: 80, y: 210, h: 21 }
    ],
    cruiser: [
      { x: 64, y: 122, h: 24 },
      { x: 70, y: 172, h: 20 },
      { x: 76, y: 214, h: 22 }
    ],
    stealth: [
      { x: 76, y: 176, h: 18 },
      { x: 84, y: 204, h: 16 }
    ],
    dreadnought: [
      { x: 58, y: 124, h: 18 },
      { x: 58, y: 156, h: 18 },
      { x: 58, y: 188, h: 18 },
      { x: 58, y: 220, h: 18 }
    ]
  };

  function getPalettes() {
    const data = root.EspacialData;
    if (data && data.PALETTES) return data.PALETTES;
    return {
      teams: {
        1: {
          main: '#0284c7', light: '#38bdf8', bright: '#67e8f9', glow: '#e0f2fe',
          thrusterCore: '#ffffff', thrusterMid: '#7dd3fc', thrusterOuter: '#2563eb',
          shieldLine: '#38bdf8', shieldBright: '#a5f3fc'
        },
        2: {
          main: '#e11d48', light: '#fb7185', bright: '#fda4af', glow: '#ffe4e6',
          thrusterCore: '#ffffff', thrusterMid: '#fda4af', thrusterOuter: '#e11d48',
          shieldLine: '#fb7185', shieldBright: '#fbcfe8'
        }
      }
    };
  }

  /* ==========================================================================
   * PRECARGA DE ACTIVOS MODULARES ROBOTECH HD
   * ========================================================================== */
  const assetCache = new Map();

  function loadAsset(key, src) {
    if (assetCache.has(key)) return assetCache.get(key);
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    assetCache.set(key, img);
    return img;
  }

  function getReady(key) {
    const im = assetCache.get(key);
    return (im && im.complete && im.naturalWidth > 0) ? im : null;
  }

  function preloadAssets() {
    const hulls = ['interceptor', 'cruiser', 'stealth', 'dreadnought'];
    const shields = ['light', 'titanium', 'plasma', 'quantum'];
    const weapons = ['laser', 'plasma', 'missile'];
    [1, 2].forEach((t) => {
      hulls.forEach((h) => loadAsset(`hull_${h}_${t}`, `assets/hulls/${h}_${t}.png`));
      shields.forEach((s) => loadAsset(`shield_${s}_${t}`, `assets/shields/${s}_${t}.png`));
      weapons.forEach((w) => loadAsset(`weapon_${w}_${t}`, `assets/weapons/${w}_${t}.png`));
    });
    loadAsset('bg_orbit', 'assets/bg/macross_orbit.jpg');
  }

  preloadAssets();

  /* ==========================================================================
   * EFECTOS DE NAVE VERITECH: PROPULSORES VERNIER, BARRERA PINPOINT Y ESTADOS
   * ========================================================================== */
  function drawVernierPlume(ctx, nx, ny, h, team, state, nowSec, seed) {
    if (state === 'defeat') {
      // Propulsor averiado con humo oscuro y chispazos intermitentes
      const p = (nowSec * 2.2 + seed * 0.31) % 1;
      ctx.save();
      ctx.fillStyle = `rgba(71, 85, 105, ${(0.55 * (1 - p)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(nx - 14 - p * 44, ny - p * 18, 8 + p * 14, 0, Math.PI * 2);
      ctx.fill();
      if (Math.sin(nowSec * 28 + seed * 5) > 0.45) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.ellipse(nx - 10, ny, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    const isAttack = state === 'attack';
    const isVictory = state === 'victory';
    const flicker = 0.86 + 0.24 * Math.sin(nowSec * 52 + seed * 2.1);
    const len = (isVictory ? 94 : (isAttack ? 88 : 56)) * flicker;
    const radY = (h * 0.56) * (isAttack ? 1.25 : 1.0);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Cono exterior de plasma vernier
    const outerCol = isVictory ? '#f59e0b' : team.thrusterOuter;
    const midCol = isVictory ? '#fde047' : team.thrusterMid;
    const g = ctx.createLinearGradient(nx + 4, ny, nx - len, ny);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.24, midCol);
    g.addColorStop(0.62, outerCol);
    g.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(nx + 4, ny - radY);
    ctx.quadraticCurveTo(nx - len * 0.42, ny - radY * 0.72, nx - len, ny);
    ctx.quadraticCurveTo(nx - len * 0.42, ny + radY * 0.72, nx + 4, ny + radY);
    ctx.closePath();
    ctx.fill();

    // Núcleo incandescente + diamantes Mach (estilo anime aeroespacial)
    const core = ctx.createLinearGradient(nx + 2, ny, nx - len * 0.55, ny);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.65, '#e0f2fe');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(nx - len * 0.22, ny, len * 0.28, radY * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Anillos Mach
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let d = 1; d <= 2; d++) {
      const dx = nx - len * (0.28 * d);
      ctx.beginPath();
      ctx.moveTo(dx + 5, ny);
      ctx.lineTo(dx, ny - radY * 0.34);
      ctx.lineTo(dx - 5, ny);
      ctx.lineTo(dx, ny + radY * 0.34);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawPinpointBarrier(ctx, team, nowSec, isHit) {
    // Barrera Pinpoint icónica de Robotech / Macross: campo energético + facetas hexagonales rotatorias
    const cx = 252;
    const cy = 180;
    const rx = 205;
    const ry = 148;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Aura elíptica translúcida
    const aura = ctx.createRadialGradient(cx, cy, ry * 0.55, cx, cy, rx * 1.04);
    aura.addColorStop(0, 'rgba(0,0,0,0)');
    aura.addColorStop(0.74, isHit ? 'rgba(255, 255, 255, 0.22)' : `${team.shieldLine}18`);
    aura.addColorStop(0.95, isHit ? 'rgba(255, 255, 255, 0.55)' : `${team.shieldLine}55`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();

    // Anillo principal segmentado con pulso rotatorio
    ctx.strokeStyle = isHit ? '#ffffff' : team.shieldBright;
    ctx.lineWidth = isHit ? 3.2 : 2.0;
    ctx.setLineDash([28, 12, 10, 12]);
    ctx.lineDashOffset = -nowSec * 65;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3 Escudos Pinpoint hexagonales orbitando el perímetro (firma visual Macross!)
    for (let i = 0; i < 3; i++) {
      const ang = nowSec * 1.35 + i * ((Math.PI * 2) / 3);
      const hx = cx + Math.cos(ang) * rx;
      const hy = cy + Math.sin(ang) * ry;
      const hr = 18 + Math.sin(nowSec * 6 + i) * 2;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang);
      ctx.fillStyle = isHit ? 'rgba(255,255,255,0.45)' : `${team.shieldLine}44`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = Math.cos(a) * (hr * 0.55);
        const py = Math.sin(a) * hr;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFoldConduitFx(ctx, team, nowSec) {
    // Pulsos cuánticos Space-Fold entre alas flotantes y fuselaje
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.5 + 0.5 * Math.sin(nowSec * 9);
    const pts = [[184, 104, 196, 148], [234, 98, 238, 148], [184, 256, 196, 212], [234, 262, 238, 212]];
    pts.forEach(([x0, y0, x1, y1], idx) => {
      const midX = (x0 + x1) * 0.5 + Math.sin(nowSec * 28 + idx * 3) * 7;
      const midY = (y0 + y1) * 0.5;
      ctx.strokeStyle = team.shieldBright;
      ctx.lineWidth = 2.6 + pulse * 1.6;
      ctx.globalAlpha = 0.45 + pulse * 0.45;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(midX, midY);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawShipStateFx(ctx, config, team, state, nowSec) {
    if (state === 'attack') {
      const w = config.weapon || 'laser';
      const glowA = w === 'plasma' ? '#e879f9' : (w === 'missile' ? '#fb923c' : '#38bdf8');
      const tips = w === 'laser'
        ? [[392, 113], [400, 245]]
        : w === 'plasma'
          ? [[380, 111], [380, 250]]
          : [[348, 110], [348, 250]];

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.8 + 0.35 * Math.sin(nowSec * 45);
      tips.forEach(([tx, ty]) => {
        const rg = ctx.createRadialGradient(tx, ty, 2, tx, ty, 38 * pulse);
        rg.addColorStop(0, '#ffffff');
        rg.addColorStop(0.35, glowA);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(tx, ty, 38 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Cruz anamórfica estilo anime 80s
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tx - 24 * pulse, ty - 1.5, 58 * pulse, 3);
        ctx.fillRect(tx - 1.5, ty - 22 * pulse, 3, 44 * pulse);
      });
      ctx.restore();
    } else if (state === 'hit') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const p = (nowSec * 4.5 + i * 0.13) % 1;
        const ang = i * 0.68 + 0.3;
        const dist = 16 + p * 85;
        const sx = 250 + Math.cos(ang) * dist;
        const sy = 180 + Math.sin(ang) * dist * 0.7;
        ctx.strokeStyle = i % 2 === 0 ? '#fef08a' : '#f97316';
        ctx.lineWidth = 2.6;
        ctx.globalAlpha = 1 - p;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - Math.cos(ang) * 16, sy - Math.sin(ang) * 12);
        ctx.stroke();
      }
      ctx.restore();
    } else if (state === 'victory') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) {
        const phase = (nowSec * 1.5 + i * 0.27) % 1;
        const ang = nowSec * 1.1 + i * ((Math.PI * 2) / 8);
        const sx = 245 + Math.cos(ang) * 175;
        const sy = 180 + Math.sin(ang) * 125;
        const s = 4 + Math.sin(phase * Math.PI) * 10;
        ctx.fillStyle = '#fef08a';
        ctx.globalAlpha = Math.sin(phase * Math.PI);
        ctx.fillRect(sx - s, sy - 1.2, s * 2, 2.4);
        ctx.fillRect(sx - 1.2, sy - s, 2.4, s * 2);
      }
      ctx.restore();
    } else if (state === 'defeat') {
      // Humo negro espeso y cortocircuitos eléctricos sobre el fuselaje
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const p = (nowSec * 0.85 + i * 0.21) % 1;
        const sx = 175 + i * 38 + Math.sin(nowSec * 3 + i) * 14;
        const sy = 195 - p * 135;
        const r = 16 + p * 28;
        const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
        sg.addColorStop(0, `rgba(51, 65, 85, ${(0.72 * (1 - p)).toFixed(2)})`);
        sg.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Chispazo eléctrico intermitente
      if (Math.sin(nowSec * 19) > 0.2) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(220, 168);
        ctx.lineTo(242, 150);
        ctx.lineTo(256, 174);
        ctx.lineTo(282, 158);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function renderShipCanvas(entry, nowSec) {
    const { canvas, ctx, config, playerNum, state } = entry;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, SHIP_W, SHIP_H);

    const palettes = getPalettes();
    const team = palettes.teams[playerNum] || palettes.teams[1];
    const hull = config.hull || 'interceptor';
    const shield = config.shield || 'titanium';
    const weapon = config.weapon || 'laser';
    const flipX = playerNum === 2;

    // Dinámica de flotación orbital suave, retroceso al disparar y temblor en impacto
    let ox = 0;
    let oy = 0;
    let rot = 0;
    if (state === 'idle') {
      oy = Math.sin(nowSec * 2.8 + playerNum * 1.9) * 6;
      rot = Math.sin(nowSec * 1.7 + playerNum) * 0.018;
    } else if (state === 'attack') {
      ox = -14 * Math.abs(Math.sin(nowSec * 18));
      rot = -0.025;
    } else if (state === 'hit') {
      ox = Math.sin(nowSec * 65) * 9;
      oy = Math.cos(nowSec * 52) * 6;
      rot = Math.sin(nowSec * 45) * 0.04;
    } else if (state === 'victory') {
      oy = Math.sin(nowSec * 3.8) * 9 - 6;
      rot = -0.045;
    } else if (state === 'defeat') {
      oy = 16;
      rot = 0.085;
    }

    // Espejar horizontalmente para Nave 2 (mira hacia la izquierda)
    ctx.translate(SHIP_W * 0.5, SHIP_H * 0.5);
    if (flipX) ctx.scale(-1, 1);
    ctx.translate(ox, oy);
    ctx.rotate(rot);
    ctx.translate(-SHIP_W * 0.5, -SHIP_H * 0.5);

    // 1. Halo dorado de victoria detrás de la nave
    if (state === 'victory') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const vg = ctx.createRadialGradient(240, 180, 20, 240, 180, 210);
      vg.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
      vg.addColorStop(0.6, 'rgba(245, 158, 11, 0.14)');
      vg.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.arc(240, 180, 210, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Estelas de propulsores vernier animados
    const nozzles = THRUSTER_NOZZLES[hull] || THRUSTER_NOZZLES.interceptor;
    nozzles.forEach((n, idx) => {
      drawVernierPlume(ctx, n.x, n.y, n.h, team, state, nowSec, idx);
    });

    // 3. Capas modulares HD Studio-Nue (Alas/Blindaje -> Armamento -> Chasis Veritech)
    const shieldImg = getReady(`shield_${shield}_${playerNum}`);
    const weaponImg = getReady(`weapon_${weapon}_${playerNum}`);
    const hullImg = getReady(`hull_${hull}_${playerNum}`);

    if (shieldImg) ctx.drawImage(shieldImg, 0, 0, SHIP_W, SHIP_H);
    if (weaponImg) ctx.drawImage(weaponImg, 0, 0, SHIP_W, SHIP_H);
    if (hullImg) {
      ctx.drawImage(hullImg, 0, 0, SHIP_W, SHIP_H);
    } else {
      // Fallback limpio mientras cargan los PNG
      ctx.fillStyle = team.main;
      ctx.beginPath();
      ctx.roundRect(120, 145, 240, 70, 16);
      ctx.fill();
    }

    // 4. Efectos animados de alas Space-Fold o Barrera Pinpoint Macross
    if (shield === 'quantum' && state !== 'defeat') {
      drawFoldConduitFx(ctx, team, nowSec);
    }
    if (shield === 'plasma' && state !== 'defeat') {
      drawPinpointBarrier(ctx, team, nowSec, state === 'hit');
    }

    // 5. Destello de impacto sobre la silueta
    if (state === 'hit' && Math.sin(nowSec * 45) > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255, 245, 230, 0.52)';
      ctx.fillRect(0, 0, SHIP_W, SHIP_H);
      ctx.restore();
    }

    // 6. Efectos de estado (fogonazos, chispas, humo de derrota)
    drawShipStateFx(ctx, config, team, state, nowSec);

    if (state === 'defeat') {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(10, 15, 28, 0.35)';
      ctx.fillRect(0, 0, SHIP_W, SHIP_H);
      ctx.restore();
    }

    ctx.restore();
  }

  /* ==========================================================================
   * FONDO ORBITAL MACROSS HD ANIMADO (1280x720)
   * ========================================================================== */
  let bgState = null;

  function initSpaceBackdrop(canvas) {
    if (!canvas) return;
    canvas.width = BG_W;
    canvas.height = BG_H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;

    const stars = [];
    const cols = ['#ffffff', '#bae6fd', '#fde68a', '#fbcfe8', '#93c5fd'];
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: Math.random() * BG_W,
        y: Math.random() * (BG_H * 0.85),
        r: i < 65 ? 0.9 : (i < 95 ? 1.5 : 2.1),
        speed: i < 65 ? 4 : (i < 95 ? 11 : 22),
        color: cols[i % cols.length],
        phase: Math.random() * Math.PI * 2
      });
    }

    const distantTracers = [];
    for (let i = 0; i < 4; i++) {
      distantTracers.push({
        x: 320 + Math.random() * 640,
        y: 340 + Math.random() * 140,
        vx: (i % 2 === 0 ? 1 : -1) * (140 + Math.random() * 90),
        vy: (Math.random() - 0.5) * 40,
        color: i % 2 === 0 ? '#38bdf8' : '#fb7185',
        phase: Math.random() * 6
      });
    }

    bgState = {
      canvas,
      ctx,
      stars,
      distantTracers,
      comet: null
    };

    ensureLoopRunning();
  }

  function renderSpaceBackdrop(nowSec) {
    if (!bgState) return;
    const { ctx, stars, distantTracers } = bgState;
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    const bgImg = getReady('bg_orbit');
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, BG_W, BG_H);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, BG_H);
      g.addColorStop(0, '#020510');
      g.addColorStop(0.7, '#0a1836');
      g.addColorStop(1, '#040917');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, BG_W, BG_H);
    }

    // Estrellas parallax vivas sobre el fondo orbital
    stars.forEach((s) => {
      const sx = ((s.x - nowSec * s.speed) % BG_W + BG_W) % BG_W;
      const tw = 0.45 + 0.55 * Math.sin(nowSec * 3.2 + s.phase);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Destellos sutiles de batalla orbital lejana (cazas en el horizonte)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    distantTracers.forEach((tr) => {
      const cycle = (nowSec + tr.phase) % 4.5;
      if (cycle < 0.75) {
        const px = tr.x + tr.vx * cycle;
        const py = tr.y + tr.vy * cycle;
        ctx.strokeStyle = tr.color;
        ctx.globalAlpha = (1 - cycle / 0.75) * 0.45;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - tr.vx * 0.14, py - tr.vy * 0.14);
        ctx.stroke();
      }
    });

    // Cometa fugaz ocasional
    const cCycle = nowSec % 11;
    if (cCycle < 1.3) {
      const t = cCycle / 1.3;
      const cx = 240 + t * 620;
      const cy = 62 + t * 185;
      const cg = ctx.createLinearGradient(cx, cy, cx - 95, cy - 28);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      cg.addColorStop(0.35, 'rgba(103, 232, 249, 0.55)');
      cg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = cg;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = Math.sin(t * Math.PI);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 95, cy - 28);
      ctx.stroke();
    }
    ctx.restore();

    // Sutil retícula táctica de radar UN Spacy en la zona inferior
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const y = BG_H - 115 + i * 38;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(BG_W, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  /* ==========================================================================
   * CAPA DE EFECTOS DE COMBATE HD (960x480):
   * - GU-11 / Láser Pulsos gemelos
   * - Cañón Reflex / Plasma con rayos eléctricos
   * - ENJAMBRE DE MICRO-MISILES MACROSS (ITANO CIRCUS!) con estelas curvas de humo
   * - Explosiones anime multi-fase cel-shaded
   * ========================================================================== */
  let fxState = null;

  function initBattleFx(canvas) {
    if (!canvas) return;
    canvas.width = FX_W;
    canvas.height = FX_H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    fxState = {
      canvas,
      ctx,
      projectiles: [],
      explosions: [],
      particles: []
    };
    ensureLoopRunning();
  }

  function spawnExplosion(x, y, weapon) {
    if (!fxState) return;
    const w = weapon || 'laser';
    fxState.explosions.push({
      x,
      y,
      weapon: w,
      age: 0,
      maxAge: w === 'missile' ? 32 : 28,
      scale: w === 'missile' ? 1.05 : 1.2
    });

    const colors = w === 'plasma'
      ? ['#ffffff', '#f5d0fe', '#d946ef', '#7e22ce', '#38bdf8']
      : (w === 'missile'
        ? ['#ffffff', '#fef08a', '#fb923c', '#ef4444', '#f97316']
        : ['#ffffff', '#bae6fd', '#38bdf8', '#fde047']);

    const count = w === 'missile' ? 18 : 28;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 3.5 + Math.random() * 11;
      fxState.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: colors[i % colors.length],
        size: 2.5 + Math.random() * 4.5,
        life: 16 + Math.floor(Math.random() * 16),
        maxLife: 32,
        glow: true
      });
    }
  }

  function fireProjectile(opts) {
    if (!fxState) {
      if (opts && typeof opts.onImpact === 'function') {
        setTimeout(opts.onImpact, 320);
      }
      return;
    }

    const fromPlayer = opts.fromPlayer === 2 ? 2 : 1;
    const weapon = opts.weapon || 'laser';
    const isMiss = Boolean(opts.isMiss);
    const startX = fromPlayer === 1 ? 175 : FX_W - 175;
    const endX = fromPlayer === 1 ? FX_W - 165 : 165;
    const baseY = 262;

    if (weapon === 'missile') {
      // ¡AUTÉNTICO ITANO CIRCUS MACROSS! Enjambre de 9 micro-misiles en curvas S con humo blanco!
      const missileCount = 9;
      for (let idx = 0; idx < missileCount; idx++) {
        const spread = (idx - 4) / 4; // -1 .. +1
        const sign = idx % 2 === 0 ? 1 : -1;
        fxState.projectiles.push({
          weapon: 'missile',
          fromPlayer,
          isMiss,
          startX,
          endX: isMiss ? (fromPlayer === 1 ? FX_W + 60 : -60) : endX + (Math.random() * 34 - 17),
          startY: baseY + (idx % 2 === 0 ? -42 : 42) + spread * 14,
          endY: isMiss ? (sign > 0 ? 45 : FX_H - 45) : baseY + spread * 44,
          arcAmp: sign * (65 + Math.abs(spread) * 85),
          waveFreq: 1.5 + (idx % 3) * 0.55,
          waveAmp: sign * (18 + (idx % 4) * 11),
          progress: -idx * 0.065,
          speed: 0.036 + (idx % 3) * 0.003,
          trail: [],
          impacted: false,
          onImpact: idx === 4 ? opts.onImpact : null
        });
      }
    } else if (weapon === 'laser') {
      // Doble ráfaga de cañones GU-11 / Láser Pulsos
      [0, 1].forEach((burst) => {
        fxState.projectiles.push({
          weapon: 'laser',
          fromPlayer,
          isMiss,
          startX,
          endX: isMiss ? (fromPlayer === 1 ? FX_W + 80 : -80) : endX,
          startY: baseY,
          endY: isMiss ? 78 : baseY,
          arcAmp: isMiss ? -54 : 0,
          progress: -burst * 0.24,
          speed: 0.068,
          impacted: false,
          onImpact: burst === 0 ? opts.onImpact : null
        });
      });
    } else {
      // Cañón Reflex / Orbe de Plasma masivo con relámpagos anime
      fxState.projectiles.push({
        weapon: 'plasma',
        fromPlayer,
        isMiss,
        startX,
        endX: isMiss ? (fromPlayer === 1 ? FX_W + 80 : -80) : endX,
        startY: baseY,
        endY: isMiss ? 86 : baseY,
        arcAmp: isMiss ? -60 : 0,
        progress: 0,
        speed: 0.048,
        impacted: false,
        onImpact: opts.onImpact || null
      });
    }

    ensureLoopRunning();
  }

  function stepBattleFx() {
    if (!fxState) return;
    const { ctx, projectiles, explosions, particles } = fxState;
    if (!projectiles.length && !explosions.length && !particles.length) {
      ctx.clearRect(0, 0, FX_W, FX_H);
      return;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, FX_W, FX_H);

    // 1. Proyectiles HD
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.progress += p.speed;
      if (p.progress < 0) continue;

      const t = Math.min(1, p.progress);
      const dir = p.fromPlayer === 1 ? 1 : -1;

      let x = p.startX + (p.endX - p.startX) * t;
      let y = p.startY + (p.endY - p.startY) * t + Math.sin(t * Math.PI) * p.arcAmp;
      if (p.weapon === 'missile') {
        // Bucle S-curve icónico de Itano Circus
        y += Math.sin(t * Math.PI * p.waveFreq) * p.waveAmp * (1 - t);
      }

      if (p.weapon === 'laser') {
        const beamCol = p.fromPlayer === 1 ? '#38bdf8' : '#fb7185';
        const glowCol = p.fromPlayer === 1 ? '#67e8f9' : '#fda4af';

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        [-42, 42].forEach((dy) => {
          const by = y + dy;
          const tailX = x - dir * 125;
          // Halo exterior
          const lg = ctx.createLinearGradient(x, by, tailX, by);
          lg.addColorStop(0, '#ffffff');
          lg.addColorStop(0.2, glowCol);
          lg.addColorStop(0.65, beamCol);
          lg.addColorStop(1, 'rgba(0,0,0,0)');

          ctx.strokeStyle = lg;
          ctx.lineWidth = 11;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, by);
          ctx.lineTo(tailX, by);
          ctx.stroke();

          // Núcleo blanco láser
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.moveTo(x + dir * 4, by);
          ctx.lineTo(x - dir * 68, by);
          ctx.stroke();

          // Destello frontal
          const fg = ctx.createRadialGradient(x, by, 1, x, by, 18);
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.45, glowCol);
          fg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(x, by, 18, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        particles.push({
          x: x - dir * 48,
          y: y + (Math.random() < 0.5 ? -42 : 42) + (Math.random() * 8 - 4),
          vx: -dir * 2.5,
          vy: (Math.random() - 0.5) * 2.2,
          color: glowCol,
          size: 2.5,
          life: 10,
          maxLife: 10,
          glow: true
        });
      } else if (p.weapon === 'plasma') {
        // Orbe Reflex de Plasma con arcos eléctricos anime
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Estela de plasma incandescente
        const tailG = ctx.createLinearGradient(x, y, x - dir * 160, y);
        tailG.addColorStop(0, 'rgba(245, 208, 254, 0.92)');
        tailG.addColorStop(0.35, 'rgba(217, 70, 239, 0.65)');
        tailG.addColorStop(0.7, 'rgba(126, 34, 206, 0.25)');
        tailG.addColorStop(1, 'rgba(126, 34, 206, 0)');
        ctx.strokeStyle = tailG;
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - dir * 155, y);
        ctx.stroke();

        // Esfera principal Reflex
        const rad = 28 + Math.sin(t * 40) * 4;
        const og = ctx.createRadialGradient(x, y, 3, x, y, rad * 1.45);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.35, '#f5d0fe');
        og.addColorStop(0.65, '#d946ef');
        og.addColorStop(1, 'rgba(126, 34, 206, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(x, y, rad * 1.45, 0, Math.PI * 2);
        ctx.fill();

        // Relámpagos de plasma chispeantes
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        for (let a = 0; a < 4; a++) {
          const ang = t * 18 + a * (Math.PI * 0.5);
          const mx = x + Math.cos(ang) * 26 + (Math.random() * 14 - 7);
          const my = y + Math.sin(ang) * 26 + (Math.random() * 14 - 7);
          const ex = x + Math.cos(ang) * 48;
          const ey = y + Math.sin(ang) * 48;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(ang) * 10, y + Math.sin(ang) * 10);
          ctx.lineTo(mx, my);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
        ctx.restore();

        particles.push({
          x: x - dir * 24,
          y: y + (Math.random() - 0.5) * 32,
          vx: -dir * 2.2,
          vy: (Math.random() - 0.5) * 3,
          color: Math.random() < 0.5 ? '#e879f9' : '#38bdf8',
          size: 3.5,
          life: 14,
          maxLife: 14,
          glow: true
        });
      } else {
        // MICRO-MISIL MACROSS (ITANO CIRCUS!) con estela curva espesa de humo blanco
        p.trail.push({ x, y });
        if (p.trail.length > 26) p.trail.shift();

        // Dibujar cinta de humo blanco estilo anime 1984
        if (p.trail.length > 2) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let k = 1; k < p.trail.length; k++) {
            const frac = k / p.trail.length;
            const a = p.trail[k - 1];
            const b = p.trail[k];
            ctx.strokeStyle = `rgba(226, 232, 240, ${(frac * 0.68).toFixed(2)})`;
            ctx.lineWidth = 3 + frac * 7.5;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Orientación exacta del micro-misil según su vector de velocidad
        const prev = p.trail.length >= 2 ? p.trail[p.trail.length - 2] : { x: x - dir * 10, y };
        const ang = Math.atan2(y - prev.y, x - prev.x);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);

        // Llama brillante del micro-cohete
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fl = ctx.createRadialGradient(-10, 0, 1, -12, 0, 14);
        fl.addColorStop(0, '#ffffff');
        fl.addColorStop(0.4, '#fde047');
        fl.addColorStop(0.8, '#f97316');
        fl.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = fl;
        ctx.beginPath();
        ctx.arc(-10, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Cuerpo cel-shaded del micro-misil con ojiva naranja
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-10, -3.2, 18, 6.4, 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(7, -3.2);
        ctx.lineTo(14, 0);
        ctx.lineTo(7, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (p.progress >= 1 && !p.impacted) {
        p.impacted = true;
        if (!p.isMiss) {
          spawnExplosion(p.endX, p.endY, p.weapon);
        }
        if (typeof p.onImpact === 'function') {
          p.onImpact();
        }
        projectiles.splice(i, 1);
      }
    }

    // 2. Explosiones anime Macross multi-fase (flash -> onda expansiva -> bola de fuego cel-shaded -> humo)
    for (let i = explosions.length - 1; i >= 0; i--) {
      const ex = explosions[i];
      ex.age++;
      const prog = ex.age / ex.maxAge;
      const sc = ex.scale || 1;

      ctx.save();
      // Onda expansiva luminosa
      ctx.globalCompositeOperation = 'lighter';
      const ringR = (20 + prog * 118) * sc;
      const ringCol = ex.weapon === 'plasma' ? '#e879f9' : (ex.weapon === 'laser' ? '#67e8f9' : '#fde047');
      ctx.strokeStyle = ringCol;
      ctx.globalAlpha = Math.max(0, 1 - prog);
      ctx.lineWidth = Math.max(1.5, (1 - prog) * 7);
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Bola de fuego principal
      if (prog < 0.78) {
        const coreR = (14 + Math.sin((prog / 0.78) * Math.PI) * 66) * sc;
        const fg = ctx.createRadialGradient(ex.x, ex.y, 2, ex.x, ex.y, coreR);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.28, ex.weapon === 'plasma' ? '#f5d0fe' : '#fef08a');
        fg.addColorStop(0.6, ex.weapon === 'plasma' ? '#d946ef' : '#f97316');
        fg.addColorStop(0.88, ex.weapon === 'plasma' ? '#7e22ce' : '#dc2626');
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 1 - prog * 0.45;
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, coreR, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Humo residual oscuro
        ctx.globalCompositeOperation = 'source-over';
        const smokeR = (38 + (prog - 0.75) * 90) * sc;
        const sg = ctx.createRadialGradient(ex.x, ex.y, 4, ex.x, ex.y, smokeR);
        sg.addColorStop(0, `rgba(71, 85, 105, ${(0.55 * (1 - prog) * 4).toFixed(2)})`);
        sg.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, smokeR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (ex.age >= ex.maxAge) {
        explosions.splice(i, 1);
      }
    }

    // 3. Partículas y metralla incandescente
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life--;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      if (pt.glow) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0.1, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  /* ==========================================================================
   * REGISTRO DE NAVES Y BUCLE FLUIDO 60 FPS
   * ========================================================================== */
  const shipsRegistry = new Map();
  let rafId = null;

  function ensureLoopRunning() {
    if (rafId !== null) return;
    if (typeof root.requestAnimationFrame !== 'function') return;
    rafId = root.requestAnimationFrame(tickLoop);
  }

  function tickLoop(ts) {
    rafId = root.requestAnimationFrame(tickLoop);
    const nowSec = ts / 1000;

    shipsRegistry.forEach((entry) => {
      if (!entry.canvas.isConnected) return;
      if (entry.stateUntil && ts >= entry.stateUntil) {
        entry.state = 'idle';
        entry.stateUntil = 0;
      }
      renderShipCanvas(entry, nowSec);
    });

    if (bgState && bgState.canvas.isConnected) {
      renderSpaceBackdrop(nowSec);
    }

    if (fxState && fxState.canvas.isConnected) {
      stepBattleFx();
    }
  }

  function registerShip(slotId, containerOrCanvas, config, playerNum) {
    if (!containerOrCanvas) return null;
    let canvas;
    if (containerOrCanvas.tagName && containerOrCanvas.tagName.toLowerCase() === 'canvas') {
      canvas = containerOrCanvas;
    } else {
      canvas = containerOrCanvas.querySelector('canvas.hd-ship-canvas, canvas.pixel-ship-canvas');
      if (!canvas) {
        containerOrCanvas.innerHTML = '';
        canvas = document.createElement('canvas');
        canvas.className = 'hd-ship-canvas pixel-ship-canvas';
        containerOrCanvas.appendChild(canvas);
      }
    }

    canvas.width = SHIP_W;
    canvas.height = SHIP_H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;

    const entry = {
      slotId,
      canvas,
      ctx,
      config: Object.assign({}, config),
      playerNum: playerNum === 2 ? 2 : 1,
      state: 'idle',
      stateFrame: 0,
      stateUntil: 0
    };

    shipsRegistry.set(slotId, entry);
    renderShipCanvas(entry, performance.now() / 1000);
    ensureLoopRunning();
    return canvas;
  }

  function updateShipConfig(slotId, config) {
    const entry = shipsRegistry.get(slotId);
    if (!entry) return;
    entry.config = Object.assign({}, config);
    renderShipCanvas(entry, performance.now() / 1000);
  }

  function setShipState(slotId, state, durationMs) {
    const entry = shipsRegistry.get(slotId);
    if (!entry) return;
    entry.state = state || 'idle';
    entry.stateFrame = 0;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    entry.stateUntil = durationMs ? now + durationMs : 0;
    renderShipCanvas(entry, now / 1000);
  }

  function clearFx() {
    if (!fxState) return;
    fxState.projectiles.length = 0;
    fxState.explosions.length = 0;
    fxState.particles.length = 0;
    fxState.ctx.clearRect(0, 0, FX_W, FX_H);
  }

  root.EspacialPixelArt = {
    SHIP_W,
    SHIP_H,
    BG_W,
    BG_H,
    FX_W,
    FX_H,
    registerShip,
    updateShipConfig,
    setShipState,
    initSpaceBackdrop,
    initBattleFx,
    fireProjectile,
    spawnExplosion,
    clearFx
  };
})(typeof window !== 'undefined' ? window : globalThis);
