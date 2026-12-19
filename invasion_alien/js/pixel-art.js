/**
 * invasion_alien/js/pixel-art.js
 * ============================================================================
 * RENDERIZADOR CINEMATOGRÁFICO ESTILO PELÍCULAS DE ALIEN (32-BIT HD)
 * ============================================================================
 * - Turbina Reactor Weyland-Yutani + Rastreador de Movimiento (Motion Tracker)
 * - 4 Torretas Centinela Coloniales HD con tintado dinámico de energía y mejoras
 * - 6 Xenomorfos biomecánicos HD (incluida Reina Alien Jefe)
 * - Campo de defensa de 4 carriles HD (680×480) con haces láser, criogenia y ácido
 */
(function (root) {
  'use strict';

  const ASSETS = {};
  const TURRET_TINT_CACHE = new Map();

  ['scout', 'raider', 'tank', 'shielded', 'stalker', 'boss'].forEach((id) => {
    const im = new Image();
    im.src = `./assets/aliens/${id}.png`;
    ASSETS[`alien:${id}`] = im;
  });
  ['centinela', 'valkiria', 'tesla', 'titan'].forEach((id) => {
    const im = new Image();
    im.src = `./assets/turrets/${id}.png`;
    ASSETS[`turret:${id}`] = im;
  });

  function getImg(key) {
    const im = ASSETS[key];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  function hexToRgb(hex) {
    const h = String(hex || '#0ea5e9').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  /**
   * Recolorea los núcleos y tiras de energía cyan (#00E5FF) de las 4 torretas
   * coloniales a cualquiera de las 6 paletas de energía elegidas por el equipo.
   */
  function getTintedTurret(modelId, palette) {
    const mKey = modelId || 'centinela';
    const baseImg = getImg(`turret:${mKey}`);
    if (!baseImg) return null;
    const palId = (palette && palette.id) || 'cobalto';
    if (palId === 'cobalto') return baseImg;

    const cacheKey = `${mKey}:${palId}`;
    if (TURRET_TINT_CACHE.has(cacheKey)) return TURRET_TINT_CACHE.get(cacheKey);

    const [tr, tg, tb] = hexToRgb((palette && palette.glow) || '#38bdf8');
    const off = document.createElement('canvas');
    off.width = 160;
    off.height = 160;
    const octx = off.getContext('2d');
    octx.drawImage(baseImg, 0, 0, 160, 160);

    const imgData = octx.getImageData(0, 0, 160, 160);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      // Detectar núcleo/tiras cyan/azul eléctrico
      if (b > 130 && g > 110 && (b - r) > 45) {
        const lum = Math.min(1.25, (0.25 * r + 0.55 * g + 0.2 * b) / 185);
        d[i]     = Math.min(255, Math.round(tr * lum));
        d[i + 1] = Math.min(255, Math.round(tg * lum));
        d[i + 2] = Math.min(255, Math.round(tb * lum));
      }
    }
    octx.putImageData(imgData, 0, 0);
    if (TURRET_TINT_CACHE.size > 32) TURRET_TINT_CACHE.clear();
    TURRET_TINT_CACHE.set(cacheKey, off);
    return off;
  }

  // ===========================================================================
  // 1. TURBINA REACTOR WEYLAND-YUTANI + RASTREADOR CRT (520×148 HD)
  // ===========================================================================
  function drawTurbineCanvas(canvas, state, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    const pal = state.palette || { main: '#0ea5e9', light: '#7dd3fc', dark: '#0369a1', glow: '#38bdf8' };
    const rpm = state.turbineRpm || 0.25;
    const angle = state.turbineAngle || (t * 2.2);
    const pulse = state.energyPulse || 0;
    const stall = state.stallFlash || 0;
    const energy = state.energy || 0;
    const maxEnergy = state.maxEnergy || 8;

    // Fondo metálico oscuro de sala de generadores USCSS Nostromo
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#071014');
    bg.addColorStop(0.5, '#0b171d');
    bg.addColorStop(1, '#050b0e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rejilla industrial sutil
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    const step = Math.max(12, Math.round(h / 6));
    for (let x = 0; x < w; x += step * 2) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Franja industrial amarilla/negra superior e inferior
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    for (let sx = 0; sx < w; sx += 24) {
      ctx.fillRect(sx, 0, 12, 4);
      ctx.fillRect(sx + 12, h - 4, 12, 4);
    }

    const cx = Math.round(h * 0.58);
    const cy = Math.round(h * 0.5);
    const outerR = Math.round(h * 0.39);
    const pipeX = cx + outerR - 4;
    const pipeH = Math.round(h * 0.22);

    // Conducto blindado de energía hacia las 4 torretas
    ctx.fillStyle = '#18242c';
    ctx.fillRect(pipeX, cy - pipeH / 2, w - pipeX - 10, pipeH);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(pipeX, cy - pipeH / 2, w - pipeX - 10, pipeH);
    ctx.fillStyle = '#071117';
    ctx.fillRect(pipeX + 2, cy - pipeH * 0.28, w - pipeX - 14, pipeH * 0.56);

    const coreColor = stall > 0.1 ? '#ef4444' : (pulse > 0.1 ? '#fde047' : pal.glow);
    const activeGlow = energy > 0 || pulse > 0.1;

    // Pulsos de plasma fluyendo por el conducto
    if (activeGlow) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = pal.dark;
      ctx.fillRect(pipeX + 4, cy - pipeH * 0.22, w - pipeX - 18, pipeH * 0.44);
      const span = Math.max(40, w - pipeX - 24);
      const speed = (65 + rpm * 180) * (w / 260);
      for (let i = 0; i < 6; i++) {
        const fx = pipeX + 4 + ((t * speed + i * (span / 6)) % span);
        const pw = Math.round(w * 0.06);
        const pg = ctx.createLinearGradient(fx, cy, fx + pw, cy);
        pg.addColorStop(0, 'rgba(0,0,0,0)');
        pg.addColorStop(0.5, coreColor);
        pg.addColorStop(1, '#ffffff');
        ctx.fillStyle = pg;
        ctx.fillRect(fx, cy - pipeH * 0.22, pw, pipeH * 0.44);
      }
      ctx.restore();
    }

    // Carcasa blindada de la turbina (izquierda)
    ctx.fillStyle = '#0d161c';
    ctx.beginPath(); ctx.arc(cx, cy, outerR + 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Halo energético interno
    const aura = ctx.createRadialGradient(cx, cy, outerR * 0.15, cx, cy, outerR * 0.92);
    aura.addColorStop(0, stall > 0.1 ? 'rgba(239, 68, 68, 0.72)' : (pulse > 0.15 ? 'rgba(253, 224, 71, 0.78)' : 'rgba(56, 189, 248, 0.42)'));
    aura.addColorStop(0.6, stall > 0.1 ? 'rgba(185, 28, 28, 0.25)' : 'rgba(14, 165, 233, 0.16)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(cx, cy, outerR * 0.92, 0, Math.PI * 2); ctx.fill();

    // Aspas metálicas giratorias
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(outerR * 0.22, -3);
      ctx.lineTo(outerR * 0.84, -6);
      ctx.lineTo(outerR * 0.84, 3);
      ctx.lineTo(outerR * 0.22, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(outerR * 0.24, -3, outerR * 0.56, 2);
    }
    ctx.restore();

    // Núcleo del reactor central
    ctx.fillStyle = '#091117';
    ctx.beginPath(); ctx.arc(cx, cy, outerR * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = coreColor;
    ctx.beginPath(); ctx.arc(cx, cy, outerR * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - 2, cy - 2, outerR * 0.09, 0, Math.PI * 2); ctx.fill();

    // Barra de celdas de carga de munición/energía (estilo visor Colonial Marine)
    const cellsX = pipeX + 12;
    const cellGap = 5;
    const totalCellW = w - cellsX - 18;
    const cellW = Math.floor((totalCellW - cellGap * (maxEnergy - 1)) / maxEnergy);
    const cellH = Math.round(h * 0.14);
    const cellY = h - cellH - 12;

    for (let i = 0; i < maxEnergy; i++) {
      const bx = cellsX + i * (cellW + cellGap);
      const filled = i < energy;
      ctx.fillStyle = filled ? (pulse > 0.2 && i === energy - 1 ? '#fde047' : pal.glow) : '#122028';
      ctx.fillRect(bx, cellY, cellW, cellH);
      ctx.strokeStyle = filled ? '#e0f2fe' : '#2b3e4c';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, cellY, cellW, cellH);
    }

    // Telemetría CRT superior derecha
    ctx.fillStyle = stall > 0.1 ? '#f87171' : '#86efac';
    ctx.font = `700 ${Math.max(10, Math.round(h * 0.13))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    const rpmVal = Math.round(480 + rpm * 2400);
    ctx.fillText(`WY-REACTOR ${rpmVal} RPM`, w - 14, Math.round(h * 0.22));

    ctx.restore();
  }

  // ===========================================================================
  // 2. VISTA PREVIA HD DE TORRETA COLONIAL (Setup + Modal Mejoras)
  // ===========================================================================
  function drawTowerPreview(canvas, palette, modelId, upgrades, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // Plataforma industrial oscura LV-426
    const bg = ctx.createRadialGradient(w / 2, h * 0.46, 6, w / 2, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#132732');
    bg.addColorStop(0.65, '#091218');
    bg.addColorStop(1, '#04080b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Halo de energía de la paleta seleccionada
    const glowCol = (palette && palette.glow) || '#38bdf8';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(w / 2, h * 0.52, 4, w / 2, h * 0.52, w * 0.44);
    rg.addColorStop(0, glowCol);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.26 + 0.08 * Math.sin((t || 0) * 4);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.52, w * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const tImg = getTintedTurret(modelId, palette);
    const bob = Math.sin((t || 0) * 3) * 1.5;
    if (tImg) {
      const sz = Math.min(w, h) * 0.84;
      ctx.drawImage(tImg, (w - sz) / 2, (h - sz) / 2 + bob, sz, sz);
    }

    // Insignias visuales de mejoras instaladas
    const up = upgrades || {};
    if (up.cryo > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(w * 0.2, h * 0.22, 6, 0, Math.PI * 2); ctx.fill();
    }
    if (up.poison > 0) {
      ctx.fillStyle = '#a3e635';
      ctx.beginPath(); ctx.arc(w * 0.8, h * 0.22, 6, 0, Math.PI * 2); ctx.fill();
    }
    if (up.pierce > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w / 2, 4); ctx.lineTo(w / 2, h * 0.2); ctx.stroke();
    }

    ctx.restore();
  }

  // ===========================================================================
  // 3. CAMPO DE BATALLA DE 4 CARRILES HD ESTILO ALIEN (680×480)
  // ===========================================================================
  function drawBattlefield(canvas, state, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const sc = h / 240; // factor respecto a la lógica original (2.0 en 680×480)

    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Escenario cinematográfico Alien HD
    const bg = root.AlienFondos.get(state.backgroundId);
    bg.draw(ctx, w, h, t);

    const laneCount = 4;
    const laneW = w / laneCount;
    const topPortalY = Math.round(16 * sc);
    const defenseLineY = Math.round(h - 46 * sc);

    // 2. Carriles tácticos, alertas de proximidad y compuertas de entrada Xenomorfa
    for (let i = 0; i < laneCount; i++) {
      const lx = Math.round(i * laneW);
      const lw = Math.round(laneW);
      const cx = Math.round(lx + lw / 2);

      const hasDanger = state.aliens.some((a) => a.lane === i && a.progress > 0.72);
      const isHover = state.hoverLane === i && state.energy > 0 && !state.paused && !state.gameOver;

      if (isHover) {
        ctx.fillStyle = state.palette.glow;
        ctx.globalAlpha = 0.14;
        ctx.fillRect(lx + 2, topPortalY, lw - 4, defenseLineY - topPortalY);
        ctx.globalAlpha = 1;
      }
      if (hasDanger) {
        const warnAlpha = 0.14 + 0.14 * Math.abs(Math.sin(t * 9));
        ctx.fillStyle = `rgba(239, 68, 68, ${warnAlpha})`;
        ctx.fillRect(lx + 2, topPortalY, lw - 4, defenseLineY - topPortalY);
      }

      // Separador láser táctico entre carriles
      if (i > 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = Math.max(1, sc * 0.75);
        ctx.setLineDash([6 * sc, 6 * sc]);
        ctx.beginPath();
        ctx.moveTo(lx, topPortalY);
        ctx.lineTo(lx, defenseLineY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Brecha / compuerta superior de ventilación alienígena
      ctx.fillStyle = 'rgba(4, 10, 14, 0.86)';
      ctx.beginPath();
      ctx.ellipse(cx, 10 * sc, 24 * sc, 6 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.42 + 0.28 * Math.sin(t * 3.5 + i)})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Indicador de carril estilo terminal MU-TH-UR
      ctx.fillStyle = 'rgba(134, 239, 172, 0.75)';
      ctx.font = `700 ${Math.round(8 * sc)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`SEC-0${i + 1}`, cx, 24 * sc);
    }

    // 3. Línea de barricada / peligro industrial antes de las torretas
    ctx.fillStyle = 'rgba(12, 19, 26, 0.88)';
    ctx.fillRect(0, defenseLineY - 3 * sc, w, 6 * sc);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
    for (let x = 0; x < w; x += 14 * sc) {
      ctx.fillRect(x, defenseLineY - 1.5 * sc, 7 * sc, 3 * sc);
    }

    // Plataforma blindada inferior para las 4 torretas
    const deckG = ctx.createLinearGradient(0, defenseLineY + 3 * sc, 0, h);
    deckG.addColorStop(0, 'rgba(12, 20, 26, 0.82)');
    deckG.addColorStop(1, 'rgba(5, 9, 13, 0.94)');
    ctx.fillStyle = deckG;
    ctx.fillRect(0, defenseLineY + 3 * sc, w, h - (defenseLineY + 3 * sc));

    // 4. Conductos de enlace entre torretas adyacentes
    for (let i = 0; i < laneCount - 1; i++) {
      const tLeft = state.towers[i];
      const tRight = state.towers[i + 1];
      const linked = (tLeft && tLeft.upgrades.linkRight > 0) || (tRight && tRight.upgrades.linkLeft > 0);
      if (linked) {
        const x1 = Math.round((i + 0.5) * laneW) + 18 * sc;
        const x2 = Math.round((i + 1.5) * laneW) - 18 * sc;
        const ly = h - 22 * sc;
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3 * sc;
        ctx.beginPath(); ctx.moveTo(x1, ly); ctx.lineTo(x2, ly); ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.5 * sc;
        const sp = x1 + ((t * 60 * sc + i * 20) % Math.max(8, x2 - x1 - 8));
        ctx.beginPath(); ctx.moveTo(sp, ly); ctx.lineTo(sp + 8 * sc, ly); ctx.stroke();
      }
    }

    // 5. Arcos eléctricos de disparo en cadena
    for (let i = 0; i < state.chainArcs.length; i++) {
      const arc = state.chainArcs[i];
      const x1 = Math.round((arc.fromLane + 0.5) * laneW);
      const x2 = Math.round((arc.toLane + 0.5) * laneW);
      const y = h - 24 * sc;
      ctx.save();
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 2.5 * sc;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      for (let s = 1; s <= 6; s++) {
        const nx = x1 + ((x2 - x1) * s) / 6;
        const ny = s === 6 ? y : y + Math.sin(t * 60 + s * 3 + i) * 6 * sc;
        ctx.lineTo(nx, ny);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 6. Proyectiles de pulso, láser perforante, criogenia y ácido
    for (let i = 0; i < state.projectiles.length; i++) {
      const pr = state.projectiles[i];
      const cx = Math.round((pr.lane + 0.5) * laneW);
      const py = Math.round(pr.y);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (pr.isBeam) {
        const alpha = Math.max(0, Math.min(1, pr.life / pr.maxLife));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pr.color;
        ctx.fillRect(cx - 5 * sc, pr.endY, 10 * sc, Math.max(6, pr.startY - pr.endY));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 2 * sc, pr.endY, 4 * sc, Math.max(6, pr.startY - pr.endY));
      } else {
        const rg = ctx.createRadialGradient(cx, py, 1, cx, py, 11 * sc);
        rg.addColorStop(0, '#ffffff');
        rg.addColorStop(0.45, pr.color);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(cx, py, 11 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 1.5 * sc, py - 6 * sc, 3 * sc, 12 * sc);
      }
      ctx.restore();
    }

    // 7. Xenomorfos invasores HD (ordenados por profundidad)
    const sortedAliens = state.aliens.slice().sort((a, b) => a.progress - b.progress);
    for (let i = 0; i < sortedAliens.length; i++) {
      const al = sortedAliens[i];
      const cx = Math.round((al.lane + 0.5) * laneW);
      const cy = Math.round(topPortalY + 14 * sc + al.progress * (defenseLineY - topPortalY - 24 * sc));
      al._screenX = cx;
      al._screenY = cy;

      const xImg = getImg(`alien:${al.typeId || 'scout'}`);
      const baseSz = al.isBoss ? 68 * sc : (al.typeId === 'tank' ? 48 * sc : 42 * sc);
      const scuttling = Math.sin(t * (al.frozenTimer > 0 ? 3 : 10) + al.id) * 2.2 * sc;
      const swayRot = Math.sin(t * (al.frozenTimer > 0 ? 2 : 7) + al.id) * 0.055;

      // Sombra orgánica húmeda sobre la rejilla metálica
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + baseSz * 0.36, baseSz * 0.36, baseSz * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx + scuttling * 0.45, cy);
      ctx.rotate(swayRot);

      if (xImg) {
        ctx.drawImage(xImg, -baseSz / 2, -baseSz / 2, baseSz, baseSz);
        // Destello blanco/ácido al recibir disparo
        if (al.hitFlash > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          ctx.drawImage(xImg, -baseSz / 2, -baseSz / 2, baseSz, baseSz);
          ctx.restore();
        }
      }
      ctx.restore();

      // Escudo bio-energético cyan si tiene armor > 0
      if (al.armor > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
        ctx.lineWidth = 2 * sc;
        ctx.setLineDash([4 * sc, 3 * sc]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, baseSz * 0.48, baseSz * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Efecto de congelación criogénica
      if (al.frozenTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.38)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + baseSz * 0.32, baseSz * 0.42, baseSz * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Efecto de ácido/veneno corrosivo
      if (al.poisonTimer > 0) {
        ctx.fillStyle = '#a3e635';
        for (let b = 0; b < 3; b++) {
          const bx = cx + (b - 1) * 10 * sc;
          const by = cy - baseSz * 0.35 - ((t * 28 + b * 9 + al.id) % (16 * sc));
          ctx.beginPath();
          ctx.arc(bx, by, 2.2 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Barra de vida y escudo sobre el Xenomorfo
      const barW = (al.isBoss ? 44 : 28) * sc;
      const barH = 4 * sc;
      const barX = Math.round(cx - barW / 2);
      const barY = Math.round(cy - baseSz * 0.52 - 4 * sc);
      ctx.fillStyle = 'rgba(4, 9, 14, 0.9)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
      const hpRatio = Math.max(0, Math.min(1, al.hp / al.maxHp));
      ctx.fillStyle = hpRatio > 0.55 ? '#22c55e' : (hpRatio > 0.28 ? '#f59e0b' : '#ef4444');
      ctx.fillRect(barX, barY, Math.round(barW * hpRatio), barH);
      if (al.armor > 0 && al.maxArmor > 0) {
        const armRatio = Math.max(0, Math.min(1, al.armor / al.maxArmor));
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(barX, barY - 3 * sc, Math.round(barW * armRatio), 2 * sc);
      }
    }

    // 8. Las 4 Torretas Centinela Coloniales HD
    for (let i = 0; i < laneCount; i++) {
      const tower = state.towers[i];
      const cx = Math.round((i + 0.5) * laneW);
      const ty = Math.round(h - 24 * sc);
      const tSz = Math.round(44 * sc);

      // Halo táctico de energía cargada lista para disparar
      if (state.energy > 0 && !state.gameOver) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const alpha = 0.2 + 0.14 * Math.abs(Math.sin(t * 5 + i * 0.7));
        const rg = ctx.createRadialGradient(cx, ty, 4, cx, ty, tSz * 0.62);
        rg.addColorStop(0, state.palette.glow);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(cx, ty, tSz * 0.62, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Fogonazo de disparo
      if (tower.muzzleFlash > 0) {
        const mf = tower.muzzleFlash;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(cx, ty - tSz * 0.44, 2, cx, ty - tSz * 0.44, (14 + mf * 12) * sc);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.45, `rgba(253, 224, 71, ${mf})`);
        fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(cx, ty - tSz * 0.44, (14 + mf * 12) * sc, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      const tImg = getTintedTurret(state.towerModel, state.palette);
      const recoil = tower.recoil ? tower.recoil * 4 * sc : 0;
      if (tImg) {
        ctx.drawImage(tImg, cx - tSz / 2, ty - tSz / 2 + recoil, tSz, tSz);
      }

      // Etiqueta de potencia de daño
      const dmg = root.AlienGameHelpers ? root.AlienGameHelpers.getTowerDamage(tower) : (2 + tower.upgrades.power);
      const bw = 18 * sc;
      const bh = 11 * sc;
      ctx.fillStyle = 'rgba(4, 10, 14, 0.92)';
      ctx.fillRect(cx + 12 * sc, h - bh - 3 * sc, bw, bh);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 12 * sc, h - bh - 3 * sc, bw, bh);
      ctx.fillStyle = '#fde047';
      ctx.font = `800 ${Math.round(7.5 * sc)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`D${dmg}`, cx + 12 * sc + bw / 2, h - 5.5 * sc);
    }

    // 9. Partículas de explosiones, ácido y escarcha
    if (state.particles) {
      state.particles.draw(ctx);
    }

    // 10. Textos flotantes (+pts, -daño, ❄️, ☠️)
    ctx.textAlign = 'center';
    for (let i = 0; i < state.popups.length; i++) {
      const pop = state.popups[i];
      const alpha = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.5)));
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round((pop.big ? 11 : 9) * sc)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#04090d';
      ctx.fillText(pop.text, Math.round(pop.x) + 1.5, Math.round(pop.y) + 1.5);
      ctx.fillStyle = pop.color || '#fde047';
      ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  root.AlienPixelArt = {
    drawTurbineCanvas,
    drawTowerPreview,
    drawBattlefield
  };
})(typeof window !== 'undefined' ? window : globalThis);
