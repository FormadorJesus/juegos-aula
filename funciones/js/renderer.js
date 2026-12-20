/* ==========================================================================
   MOTOR GRÁFICO ASTROMÉTRICO HTML5 CANVAS (STAR TREK HD + GRÁFICA EXACTA)
   ========================================================================== */

const SpaceRenderer = (() => {
  const X_MIN = -8;
  const X_MAX = 8;
  const Y_MIN = -5;
  const Y_MAX = 5;

  let canvas = null;
  let ctx = null;
  let frameEl = null;
  let cw = 800;
  let ch = 480;
  let lastFrameTime = performance.now();
  let isDraggingAxis = false;
  let hoverX = null;
  let lastDragSnap = null;
  let trailTimer = 0;

  let hooks = {
    getState: null,
    getCurrentWave: null,
    onEvaluateArrival: null,
    onEvaluateWarpResult: null,
    onPickX: null
  };

  function initStars(state) {
    state.stars = [];
    const colors = ['#f2f8ff', '#b8e4ff', '#7bdcff', '#ffd98a', '#ffcca0'];
    for (let i = 0; i < 110; i++) {
      const roll = Math.random();
      const layer = roll < 0.62 ? 0 : roll < 0.88 ? 1 : 2;
      state.stars.push({
        x: Math.random(),
        y: Math.random(),
        layer,
        speed: layer === 0 ? (0.014 + Math.random() * 0.02)
          : layer === 1 ? (0.036 + Math.random() * 0.04)
          : (0.075 + Math.random() * 0.06),
        alpha: layer === 0 ? (0.25 + Math.random() * 0.35)
          : layer === 1 ? (0.48 + Math.random() * 0.38)
          : (0.75 + Math.random() * 0.25),
        color: colors[Math.floor(Math.random() * colors.length)],
        twinkleOffset: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.5 + Math.random() * 2.8
      });
    }
  }

  function resize() {
    if (!canvas || !frameEl) return;
    const rect = frameEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = Math.max(300, Math.floor(rect.width));
    ch = Math.max(280, Math.floor(rect.height));
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Geometría vertical limpia sin solapamiento entre gráfica, eje X y nave
  function getPlotBounds() {
    const padX = Math.max(46, Math.round(cw * 0.06));
    const top = 26;
    const bottom = Math.round(ch * 0.60);
    return {
      left: padX,
      right: cw - padX,
      top,
      bottom,
      width: cw - padX * 2,
      height: Math.max(120, bottom - top)
    };
  }

  function getAxisY() {
    return Math.round(ch * 0.68);
  }

  function getLaunchYNorm() {
    return 0.875;
  }

  function getShipPixelSize() {
    return Math.max(48, Math.min(82, Math.round(ch * 0.175)));
  }

  function getBarrierY() {
    const b = getPlotBounds();
    return (b.top + b.bottom) * 0.5;
  }

  function worldToScreenX(x) {
    const b = getPlotBounds();
    return b.left + ((x - X_MIN) / (X_MAX - X_MIN)) * b.width;
  }

  function screenToWorldX(sx) {
    const b = getPlotBounds();
    const t = (sx - b.left) / b.width;
    return X_MIN + t * (X_MAX - X_MIN);
  }

  function worldToScreenY(y) {
    const b = getPlotBounds();
    return b.bottom - ((y - Y_MIN) / (Y_MAX - Y_MIN)) * b.height;
  }

  function spawnParticles(x, y, color, count, opts = {}) {
    const state = hooks.getState();
    if (!state) return;
    const palette = Array.isArray(color) ? color : [color];
    const minSpd = opts.minSpeed ?? 60;
    const maxSpd = opts.maxSpeed ?? 230;
    const minSize = opts.minSize ?? 2.2;
    const maxSize = opts.maxSize ?? 5.5;
    const decayMin = opts.decayMin ?? 0.85;
    const decayMax = opts.decayMax ?? 1.75;

    for (let i = 0; i < count; i++) {
      const ang = opts.angle !== undefined
        ? opts.angle + (Math.random() - 0.5) * (opts.spread ?? 0.6)
        : Math.random() * Math.PI * 2;
      const spd = minSpd + Math.random() * (maxSpd - minSpd);
      const size = minSize + Math.random() * (maxSize - minSize);
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        decay: decayMin + Math.random() * (decayMax - decayMin),
        size,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    }
  }

  function triggerExplosion(x, y) {
    const state = hooks.getState();
    if (!state) return;
    state.explosion = { x, y, progress: 0 };
    state.impactFlash = 1.1;
    spawnParticles(x, y, ['#ffffff', '#ffdd88', '#ff8833', '#ff425a', '#66ccff'], 42, {
      minSpeed: 75,
      maxSpeed: 280,
      minSize: 2.2,
      maxSize: 5.5,
      decayMin: 0.75,
      decayMax: 1.5
    });
  }

  function triggerShieldFlash(x, y) {
    const state = hooks.getState();
    if (!state) return;
    state.shieldSurge = 1.3;
    spawnParticles(x, y, ['#22e58a', '#9dffcf', '#66ccff', '#ffffff'], 46, {
      minSpeed: 70,
      maxSpeed: 260,
      minSize: 2.2,
      maxSize: 5.2,
      decayMin: 0.7,
      decayMax: 1.4
    });
  }

  /* ------------------------------------------------------------------------
     DIBUJO DEL FONDO ESPACIAL + ESTRELLAS + ESTELAS WARP
     ------------------------------------------------------------------------ */
  function drawBackground(state, wave, dt) {
    PixelArt.drawSectorBackdrop(ctx, cw, ch, state.revealed ? state.scanAlpha : 0);

    const isWarpActive = state.phase === 'WARP' && Boolean(wave && wave.isAllReals) && state.warpProgress > 0.35;
    const isFlying = state.phase === 'FLYING' || state.phase === 'CROSSING';

    ctx.save();
    for (const s of state.stars) {
      const mult = isWarpActive ? 22 : isFlying ? 3.2 : 1;
      s.y += s.speed * dt * mult;
      if (s.y > 1.04) {
        s.y = -0.04;
        s.x = Math.random();
      }
      const sx = s.x * cw;
      const sy = s.y * ch;

      if (isWarpActive) {
        const streakLen = 28 + s.layer * 28;
        const sg = ctx.createLinearGradient(sx, sy - streakLen, sx, sy + 4);
        sg.addColorStop(0, 'rgba(102, 204, 255, 0)');
        sg.addColorStop(0.65, s.layer === 2 ? 'rgba(255, 196, 86, 0.85)' : 'rgba(102, 215, 255, 0.85)');
        sg.addColorStop(1, '#ffffff');
        ctx.strokeStyle = sg;
        ctx.lineWidth = s.layer === 2 ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy - streakLen);
        ctx.lineTo(sx, sy + 2);
        ctx.stroke();
      } else {
        const tw = 0.5 + 0.5 * Math.sin(state.time * s.twinkleSpeed + s.twinkleOffset);
        const alpha = s.alpha * (0.65 + 0.35 * tw) * (state.revealed ? 0.6 : 1);
        PixelArt.drawPixelStar(ctx, sx, sy, s.layer, s.color, alpha, tw);
      }
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     EMISORES Y BARRERA SUBESPACIAL OCULTA (ANTES DE RESOLVER/REVELAR)
     ------------------------------------------------------------------------ */
  function drawBarrierEmitters(state, scanned) {
    const b = getPlotBounds();
    const midY = getBarrierY();
    const scale = cw < 560 ? 0.8 : 1;
    PixelArt.drawEmitter(ctx, 'left', b.left - 12, midY, state.time, scanned, scale);
    PixelArt.drawEmitter(ctx, 'right', b.right + 12, midY, state.time, scanned, scale);
  }

  function drawMysteryBarrier(state) {
    const b = getPlotBounds();
    const midY = getBarrierY();
    const bandH = Math.min(64, b.height * 0.28);

    // Marco sutil del área de sensores astrométricos
    ctx.save();
    ctx.strokeStyle = 'rgba(102, 204, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.strokeRect(b.left, b.top, b.width, b.height);
    ctx.setLineDash([]);
    ctx.restore();

    // Halo de barrera subespacial (ámbar/carmesí/cian estilo Star Trek)
    const g = ctx.createLinearGradient(0, midY - bandH, 0, midY + bandH);
    g.addColorStop(0, 'rgba(255, 66, 96, 0)');
    g.addColorStop(0.32, 'rgba(255, 136, 48, 0.20)');
    g.addColorStop(0.5, 'rgba(255, 66, 102, 0.48)');
    g.addColorStop(0.68, 'rgba(255, 136, 48, 0.20)');
    g.addColorStop(1, 'rgba(255, 66, 96, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.left, midY - bandH, b.width, bandH * 2);

    // Ondas sinusoidales subespaciales animadas
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      ctx.lineWidth = layer === 1 ? 3.2 : 1.7;
      ctx.strokeStyle = layer === 1
        ? 'rgba(255, 92, 118, 0.92)'
        : layer === 0
          ? 'rgba(255, 178, 66, 0.65)'
          : 'rgba(102, 204, 255, 0.55)';
      for (let px = b.left; px <= b.right; px += 5) {
        const t = (px - b.left) / b.width;
        const amp = (12 + layer * 6) * Math.sin(state.time * 2.1 + layer);
        const py = midY + Math.sin(t * 20 + state.time * (2.8 + layer * 1.2)) * amp
                        + Math.cos(t * 8 - state.time * 1.9) * 6;
        if (px === b.left) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();

    drawBarrierEmitters(state, false);

    // Sondas tácticas de impactos previos fallidos (sin revelar toda la gráfica)
    if (state.probes && state.probes.length > 0) {
      for (const probe of state.probes) {
        if (probe.x < X_MIN || probe.x > X_MAX) continue;
        const px = worldToScreenX(probe.x);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 86, 98, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px, midY);
        ctx.lineTo(px, getAxisY());
        ctx.stroke();
        ctx.setLineDash([]);

        // Ping de impacto en la barrera
        ctx.fillStyle = '#ff4b64';
        ctx.beginPath();
        ctx.arc(px, midY, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd2a6';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Mini-etiqueta con el valor f(x) medido (elevada para no tocar el cartel central)
        const tag = `f(${formatNum(probe.x)})=${probe.valText}`;
        ctx.font = '700 11px "JetBrains Mono", Consolas, monospace';
        const tw = ctx.measureText(tag).width + 12;
        const rx = Math.max(b.left + 4, Math.min(b.right - tw - 4, px - tw / 2));
        const ry = Math.max(b.top + 4, midY - 46);
        ctx.fillStyle = 'rgba(26, 8, 16, 0.9)';
        ctx.strokeStyle = 'rgba(255, 92, 114, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(rx, ry, tw, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffcad2';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, rx + tw / 2, ry + 10);
        ctx.restore();
      }
    }

    // Etiqueta central estilo LCARS
    ctx.save();
    const label = 'BARRERA SUBESPACIAL ACTIVA · ESCÁNER EN ESPERA';
    ctx.font = '700 12.5px "Rajdhani", "Segoe UI", sans-serif';
    const tw = Math.min(b.width - 24, ctx.measureText(label).width + 32);
    const rx = cw / 2 - tw / 2;
    const ry = midY - 14;
    ctx.fillStyle = 'rgba(6, 11, 22, 0.88)';
    ctx.strokeStyle = 'rgba(255, 170, 51, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(rx, ry, tw, 28, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd28e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cw / 2, midY);
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     GRÁFICA ASTROMÉTRICA EXACTA DE f(x) Y SU DOMINIO
     ------------------------------------------------------------------------ */
  function buildSampleXs(wave) {
    const steps = 640;
    const dx = (X_MAX - X_MIN) / steps;
    const xs = [];
    for (let i = 0; i <= steps; i++) {
      xs.push(X_MIN + i * dx);
    }
    // Insertar extremos exactos de radicales y vecindades de asíntotas para precisión sin huecos
    for (const [cxVal] of (wave.closedDots || [])) {
      if (cxVal >= X_MIN && cxVal <= X_MAX) {
        xs.push(cxVal);
        if (cxVal - 1e-4 >= X_MIN) xs.push(cxVal - 1e-4);
        if (cxVal + 1e-4 <= X_MAX) xs.push(cxVal + 1e-4);
      }
    }
    for (const ax of (wave.asymptotes || [])) {
      if (ax >= X_MIN && ax <= X_MAX) {
        xs.push(ax);
        if (ax - 0.008 >= X_MIN) xs.push(ax - 0.008);
        if (ax + 0.008 <= X_MAX) xs.push(ax + 0.008);
      }
    }
    for (const hx of (wave.holes || [])) {
      if (hx >= X_MIN && hx <= X_MAX) {
        xs.push(hx);
      }
    }
    xs.sort((a, b) => a - b);
    return xs;
  }

  function drawRevealedFunction(state, wave) {
    const b = getPlotBounds();
    const alpha = Math.min(1, state.scanAlpha);
    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Rejilla astrométrica cartesiana
    ctx.strokeStyle = 'rgba(102, 178, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let x = X_MIN; x <= X_MAX; x++) {
      const sx = worldToScreenX(x);
      ctx.beginPath();
      ctx.moveTo(sx, b.top);
      ctx.lineTo(sx, b.bottom);
      ctx.stroke();
    }
    for (let y = Y_MIN; y <= Y_MAX; y++) {
      const sy = worldToScreenY(y);
      ctx.beginPath();
      ctx.moveTo(b.left, sy);
      ctx.lineTo(b.right, sy);
      ctx.stroke();
    }

    // 2. Zonas de vacío seguro (intervalos fuera del dominio)
    for (const [a, c] of (wave.voidIntervals || [])) {
      const x1 = worldToScreenX(Math.max(X_MIN, a));
      const x2 = worldToScreenX(Math.min(X_MAX, c));
      if (x2 > x1) {
        ctx.fillStyle = 'rgba(34, 229, 138, 0.13)';
        ctx.fillRect(x1, b.top, x2 - x1, b.height);
        ctx.strokeStyle = 'rgba(34, 229, 138, 0.62)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(x1, b.top, x2 - x1, b.height);
        ctx.setLineDash([]);

        if (x2 - x1 > 82) {
          ctx.fillStyle = '#38f59d';
          ctx.font = '700 12px "Rajdhani", "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText('CORREDOR SEGURO', (x1 + x2) / 2, b.top + 8);
        }
      }
    }

    // 3. Asíntotas verticales (portales puntuales seguros en esmeralda)
    const asymptotes = (wave.asymptotes || []).filter((ax) => ax >= X_MIN && ax <= X_MAX);
    asymptotes.forEach((ax, idx) => {
      const sx = worldToScreenX(ax);
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 5.5);
      ctx.fillStyle = `rgba(34, 229, 138, ${0.15 * pulse})`;
      ctx.fillRect(sx - 9, b.top, 18, b.height);

      ctx.strokeStyle = '#22e58a';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, b.top);
      ctx.lineTo(sx, b.bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Etiqueta escalonada para evitar colisión si hay dos asíntotas cercanas (ej. x=2 y x=3)
      const tag = `x = ${formatNum(ax)}`;
      ctx.font = '700 12px "JetBrains Mono", Consolas, monospace';
      const tw = ctx.measureText(tag).width + 14;
      const staggerY = (idx % 2 === 1 && idx > 0 && Math.abs(ax - asymptotes[idx - 1]) <= 1.8) ? 28 : 0;
      const tagY = b.top + 6 + staggerY;
      ctx.fillStyle = 'rgba(4, 24, 16, 0.92)';
      ctx.strokeStyle = '#22e58a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2, tagY, tw, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5cffb0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, sx, tagY + 11);
    });

    // 4. Guías para discontinuidades evitables (huecos, ej. rat5 x = 0)
    for (const hx of (wave.holes || [])) {
      if (hx < X_MIN || hx > X_MAX) continue;
      const sx = worldToScreenX(hx);
      ctx.strokeStyle = 'rgba(34, 229, 138, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, b.top + 28);
      ctx.lineTo(sx, b.bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      const tag = `hueco x=${formatNum(hx)}`;
      ctx.font = '700 11.5px "JetBrains Mono", Consolas, monospace';
      const tw = ctx.measureText(tag).width + 12;
      ctx.fillStyle = 'rgba(4, 24, 16, 0.92)';
      ctx.strokeStyle = '#22e58a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2, b.top + 6, tw, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5cffb0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, sx, b.top + 17);
    }

    // 5. Ejes cartesianos principales
    const zeroX = worldToScreenX(0);
    const zeroY = worldToScreenY(0);
    ctx.strokeStyle = 'rgba(205, 232, 255, 0.52)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(b.left, zeroY);
    ctx.lineTo(b.right, zeroY);
    ctx.moveTo(zeroX, b.top);
    ctx.lineTo(zeroX, b.bottom);
    ctx.stroke();

    // Marcas numéricas discretas en el eje Y
    ctx.fillStyle = 'rgba(180, 212, 245, 0.68)';
    ctx.font = '700 11px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const yv of [-4, -2, 2, 4]) {
      const sy = worldToScreenY(yv);
      ctx.fillText(String(yv), zeroX - 6, sy);
    }

    // 6. Curva real f(x) como barrera de plasma rojo-ámbar de alta precisión
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.left, b.top, b.width, b.height);
    ctx.clip();

    const sampleXs = buildSampleXs(wave);

    const drawCurvePass = (color, width, blur) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
      ctx.beginPath();
      let penDown = false;
      let prevY = null;

      for (let i = 0; i < sampleXs.length; i++) {
        const x = sampleXs[i];
        const y = wave.evalFn(x);
        if (!Number.isFinite(y) || Math.abs(y) > 45) {
          penDown = false;
          prevY = null;
          continue;
        }
        if (prevY !== null && Math.abs(y - prevY) > 5.5) {
          penDown = false;
        }
        const sx = worldToScreenX(x);
        const sy = worldToScreenY(y);
        if (!penDown) {
          ctx.moveTo(sx, sy);
          penDown = true;
        } else {
          ctx.lineTo(sx, sy);
        }
        prevY = y;
      }
      ctx.stroke();
    };

    drawCurvePass('rgba(255, 62, 102, 0.44)', 9, 16);
    drawCurvePass('#ff466e', 3.6, 8);
    drawCurvePass('#ffd8b8', 1.5, 0);

    // 7. Puntos cerrados (incluidos en el dominio) y abiertos (huecos excluidos)
    for (const [pxVal, pyVal] of (wave.closedDots || [])) {
      if (pxVal >= X_MIN && pxVal <= X_MAX) {
        const sx = worldToScreenX(pxVal);
        const sy = worldToScreenY(pyVal);
        ctx.fillStyle = '#ff466e';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    for (const [pxVal, pyVal] of (wave.openDots || [])) {
      if (pxVal >= X_MIN && pxVal <= X_MAX) {
        const sx = worldToScreenX(pxVal);
        const sy = worldToScreenY(pyVal);
        ctx.fillStyle = '#060c18';
        ctx.strokeStyle = '#22e58a';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(sx, sy, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();

    drawBarrierEmitters(state, true);
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     EJE X TÁCTICO INTERACTIVO
     ------------------------------------------------------------------------ */
  function drawXAxisBar(state, wave) {
    const b = getPlotBounds();
    const axisY = getAxisY();

    // Base de riel astrométrico
    ctx.strokeStyle = 'rgba(102, 204, 255, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.left, axisY);
    ctx.lineTo(b.right, axisY);
    ctx.stroke();

    // Si la función está revelada, sombrear intervalos seguros y extremos sobre el propio eje X
    if (state.revealed && wave) {
      for (const [a, c] of (wave.voidIntervals || [])) {
        const x1 = worldToScreenX(Math.max(X_MIN, a));
        const x2 = worldToScreenX(Math.min(X_MAX, c));
        if (x2 > x1) {
          ctx.save();
          ctx.strokeStyle = '#22e58a';
          ctx.lineWidth = 6;
          ctx.shadowColor = 'rgba(34, 229, 138, 0.7)';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(x1, axisY);
          ctx.lineTo(x2, axisY);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Marcas enteras y medias (-8 a +8)
    for (let v = X_MIN; v <= X_MAX; v += 0.5) {
      const sx = worldToScreenX(v);
      const isInt = Math.abs(v - Math.round(v)) < 1e-6;
      const tickH = isInt ? 9 : 4.5;
      ctx.strokeStyle = isInt ? '#7bdcff' : 'rgba(123, 220, 255, 0.38)';
      ctx.lineWidth = isInt ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, axisY - tickH);
      ctx.lineTo(sx, axisY + tickH);
      ctx.stroke();

      if (isInt) {
        // En pantallas muy estrechas mostrar pares para que no se solapen
        if (cw < 430 && Math.abs(v) % 2 === 1) continue;
        ctx.fillStyle = v === 0 ? '#ffbb44' : '#d2e8ff';
        ctx.font = v === 0
          ? '800 14px "JetBrains Mono", Consolas, monospace'
          : '700 12.5px "JetBrains Mono", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(String(v), sx, axisY + 12);
      }
    }

    // Marcadores de extremos cerrados / abiertos cuando la gráfica está revelada
    if (state.revealed && wave) {
      for (const [cxVal] of (wave.closedDots || [])) {
        if (cxVal >= X_MIN && cxVal <= X_MAX) {
          const sx = worldToScreenX(cxVal);
          ctx.fillStyle = '#ff466e';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, axisY, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      const openMarks = [...(wave.asymptotes || []), ...(wave.holes || [])];
      for (const ox of openMarks) {
        if (ox >= X_MIN && ox <= X_MAX) {
          const sx = worldToScreenX(ox);
          ctx.fillStyle = '#060c18';
          ctx.strokeStyle = '#22e58a';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(sx, axisY, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Marcas de sondas fallidas previas sobre el eje X
    if (!state.revealed && state.probes && state.probes.length > 0) {
      for (const probe of state.probes) {
        if (probe.x < X_MIN || probe.x > X_MAX) continue;
        const sx = worldToScreenX(probe.x);
        ctx.strokeStyle = '#ff5268';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx - 4.5, axisY - 4.5);
        ctx.lineTo(sx + 4.5, axisY + 4.5);
        ctx.moveTo(sx + 4.5, axisY - 4.5);
        ctx.lineTo(sx - 4.5, axisY + 4.5);
        ctx.stroke();
      }
    }

    // Vista previa sutil al pasar el ratón por el visor
    if (hoverX !== null && (state.phase === 'IDLE' || (state.phase === 'RESULT' && !state.waveSolved))) {
      const hx = worldToScreenX(hoverX);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 178, 66, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(hx, b.top);
      ctx.lineTo(hx, axisY);
      ctx.stroke();
      ctx.setLineDash([]);

      const hTag = `x = ${formatNum(hoverX)}`;
      ctx.font = '700 11.5px "JetBrains Mono", Consolas, monospace';
      const tw = ctx.measureText(hTag).width + 12;
      const rx = Math.max(b.left, Math.min(b.right - tw, hx - tw / 2));
      ctx.fillStyle = 'rgba(10, 16, 30, 0.86)';
      ctx.strokeStyle = 'rgba(255, 178, 66, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(rx, axisY - 30, tw, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd28e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hTag, rx + tw / 2, axisY - 20);
      ctx.restore();
    }

    // Retícula astrométrica de la coordenada seleccionada
    if (state.hasSelection && state.selectedX >= X_MIN && state.selectedX <= X_MAX) {
      const tx = worldToScreenX(state.selectedX);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 178, 66, 0.62)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(tx, b.top);
      ctx.lineTo(tx, axisY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      PixelArt.drawPixelReticle(ctx, tx, axisY, state.time, '#ffaa33');
    }
  }

  /* ------------------------------------------------------------------------
     DIBUJO DE LA NAVE, PARTÍCULAS Y EXPLOSIÓN
     ------------------------------------------------------------------------ */
  function drawSpaceship(state, wave) {
    const sx = worldToScreenX(state.shipX);
    const hoverBob = state.phase === 'IDLE' ? Math.sin(state.time * 3.1) * 2.5 : 0;
    const sy = ch * state.shipYNorm + hoverBob;

    let mode = 'idle';
    if (state.phase === 'WARP') {
      mode = 'warp';
    } else if (state.phase === 'FLYING' || state.phase === 'AIMING' || state.phase === 'CROSSING') {
      mode = 'boost';
    }

    // Estela luminosa de Salto Warp bajo la nave
    if (state.phase === 'WARP' && wave && wave.isAllReals && state.warpProgress > 0.35) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowW = 34 + Math.sin(state.time * 26) * 8;
      const wg = ctx.createLinearGradient(sx, sy - 30, sx, ch);
      wg.addColorStop(0, 'rgba(255, 250, 210, 0.72)');
      wg.addColorStop(0.35, 'rgba(102, 224, 255, 0.52)');
      wg.addColorStop(1, 'rgba(102, 204, 255, 0)');
      ctx.fillStyle = wg;
      ctx.fillRect(sx - glowW / 2, sy - 6, glowW, ch - sy + 20);
      ctx.restore();
    }

    PixelArt.drawStarship(ctx, sx, sy, {
      shipId: state.shipId || 'enterprise',
      mode,
      time: state.time,
      size: getShipPixelSize(),
      bank: state.shipBank || 0,
      hasShields: state.shields > 0,
      shieldSurge: state.shieldSurge || 0,
      impactFlash: state.impactFlash || 0,
      warpCharge: state.phase === 'WARP' ? state.warpProgress : 0
    });
  }

  function emitThrusterTrail(state, wave, dt) {
    trailTimer += dt;
    const isWarp = state.phase === 'WARP' && Boolean(wave && wave.isAllReals) && state.warpProgress > 0.3;
    const isFlying = state.phase === 'FLYING' || state.phase === 'CROSSING';
    const interval = isWarp ? 0.018 : isFlying ? 0.025 : 0.085;
    if (trailTimer < interval) return;
    trailTimer = 0;

    const sx = worldToScreenX(state.shipX);
    const sy = ch * state.shipYNorm + getShipPixelSize() * 0.42;

    if (isWarp) {
      spawnParticles(sx + (Math.random() - 0.5) * 20, sy, ['#ffffff', '#9ef6ff', '#ffca66', '#5ce1ff'], 3, {
        angle: Math.PI / 2,
        spread: 0.4,
        minSpeed: 150,
        maxSpeed: 300,
        minSize: 2.2,
        maxSize: 5,
        decayMin: 1.4,
        decayMax: 2.3
      });
    } else if (isFlying) {
      spawnParticles(sx + (Math.random() - 0.5) * 14, sy, ['#ffffff', '#22e58a', '#66ccff'], 2, {
        angle: Math.PI / 2,
        spread: 0.32,
        minSpeed: 95,
        maxSpeed: 205,
        minSize: 2,
        maxSize: 4.2,
        decayMin: 1.5,
        decayMax: 2.4
      });
    } else if (state.phase === 'IDLE') {
      spawnParticles(sx + (Math.random() - 0.5) * 10, sy, ['#66ccff', '#3898ff'], 1, {
        angle: Math.PI / 2,
        spread: 0.25,
        minSpeed: 35,
        maxSpeed: 75,
        minSize: 1.6,
        maxSize: 3,
        decayMin: 1.8,
        decayMax: 2.8
      });
    }
  }

  function updateAndDrawParticles(state, dt) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      const r = Math.max(1, p.size * (0.45 + 0.55 * p.life) * 0.55);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function updateAndDrawExplosion(state, dt) {
    if (!state.explosion) return;
    state.explosion.progress += dt * 1.75;
    if (state.explosion.progress >= 1) {
      state.explosion = null;
      return;
    }
    const scale = cw < 560 ? 0.85 : 1.1;
    PixelArt.drawExplosion(ctx, state.explosion.x, state.explosion.y, state.explosion.progress, scale);
  }

  /* ------------------------------------------------------------------------
     BUCLE PRINCIPAL DE ANIMACIÓN (SIN TELETRANSPORTACIONES)
     ------------------------------------------------------------------------ */
  function animate(now) {
    const state = hooks.getState();
    const wave = hooks.getCurrentWave();
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    state.time += dt;

    const prevShipX = state.shipX;
    const launchY = getLaunchYNorm();
    const barrierNorm = getBarrierY() / ch;

    if (state.phase === 'IDLE' && state.hasSelection) {
      const clamped = Math.max(X_MIN, Math.min(X_MAX, state.selectedX));
      state.shipX += (clamped - state.shipX) * Math.min(1, dt * 11);
      state.shipYNorm += (launchY - state.shipYNorm) * Math.min(1, dt * 8);
    } else if (state.phase === 'IDLE') {
      state.shipYNorm += (launchY - state.shipYNorm) * Math.min(1, dt * 8);
    } else if (state.phase === 'AIMING') {
      const diff = state.targetX - state.shipX;
      state.shipX += diff * Math.min(1, dt * 12);
      if (Math.abs(diff) < 0.03) {
        state.shipX = state.targetX;
        state.phase = 'FLYING';
      }
    } else if (state.phase === 'FLYING') {
      state.shipYNorm -= dt * 1.18;
      if (state.shipYNorm <= barrierNorm) {
        if (wave && wave.isOutsideDomain(state.targetX)) {
          // Cruce seguro: abrir brecha, revelar gráfica y continuar volando suavemente hasta arriba
          state.revealed = true;
          state.scanAlpha = Math.max(state.scanAlpha, 0.25);
          state.phase = 'CROSSING';
          const sx = worldToScreenX(state.targetX);
          triggerShieldFlash(sx, getBarrierY());
          SoundFX.success();
        } else {
          // Impacto contra la barrera: NO revelar toda la gráfica; rebotar suavemente
          state.shipYNorm = barrierNorm + 0.035;
          state.phase = 'RECOIL';
          hooks.onEvaluateArrival(false);
        }
      }
    } else if (state.phase === 'CROSSING') {
      // Vuelo fluido atravesando la brecha hasta el sector seguro superior
      state.shipYNorm -= dt * 1.25;
      if (state.shipYNorm <= 0.14) {
        state.shipYNorm = 0.14;
        hooks.onEvaluateArrival(true);
      }
    } else if (state.phase === 'RECOIL') {
      // Retroceso amortiguado tras impacto contra escudos
      state.shipYNorm += (launchY - state.shipYNorm) * Math.min(1, dt * 5.2);
      if (Math.abs(launchY - state.shipYNorm) < 0.015) {
        state.shipYNorm = launchY;
        state.phase = 'RESULT';
      }
    } else if (state.phase === 'WARP') {
      state.warpProgress += dt * 1.15;
      if (wave && wave.isAllReals) {
        // Carga de góndolas (0..0.38) y salto Warp fulgurante (0.38..1)
        if (state.warpProgress > 0.38) {
          state.shipYNorm -= dt * 1.65;
          state.revealed = true;
        }
        if (state.warpProgress >= 1) {
          state.shipYNorm = 0.14;
          hooks.onEvaluateWarpResult(true);
        }
      } else {
        // Salto Warp fallido: la nave intenta acercarse a la barrera y rebota al detectar brechas reales
        if (!state.warpBounced) {
          state.shipYNorm -= dt * 1.1;
          if (state.shipYNorm <= barrierNorm + 0.04) {
            state.warpBounced = true;
            state.shakeTime = 0.42;
            SoundFX.impact();
            triggerExplosion(worldToScreenX(state.shipX), getBarrierY());
          }
        } else {
          state.shipYNorm += (launchY - state.shipYNorm) * Math.min(1, dt * 5.5);
          if (state.warpProgress >= 1 && Math.abs(launchY - state.shipYNorm) < 0.04) {
            state.shipYNorm = launchY;
            hooks.onEvaluateWarpResult(false);
          }
        }
      }
    }

    // Inclinación lateral suave
    const vx = (state.shipX - prevShipX) / Math.max(0.001, dt);
    const targetBank = Math.max(-0.22, Math.min(0.22, vx * 0.018));
    state.shipBank = (state.shipBank || 0) + (targetBank - (state.shipBank || 0)) * Math.min(1, dt * 12);

    if (state.shieldSurge > 0) {
      state.shieldSurge = Math.max(0, state.shieldSurge - dt * 1.15);
    }
    if (state.impactFlash > 0) {
      state.impactFlash = Math.max(0, state.impactFlash - dt * 1.6);
    }
    if (state.revealed && state.scanAlpha < 1) {
      state.scanAlpha = Math.min(1, state.scanAlpha + dt * 3.2);
    }

    emitThrusterTrail(state, wave, dt);

    // Sacudida de cámara al impactar
    ctx.save();
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      const mag = state.shakeTime * 16;
      ctx.translate(Math.round((Math.random() - 0.5) * mag), Math.round((Math.random() - 0.5) * mag));
    }

    drawBackground(state, wave, dt);
    if (wave) {
      if (!state.revealed) {
        drawMysteryBarrier(state);
      } else {
        drawRevealedFunction(state, wave);
      }
    }
    drawXAxisBar(state, wave);
    drawSpaceship(state, wave);
    updateAndDrawParticles(state, dt);
    updateAndDrawExplosion(state, dt);

    // Destello anamórfico azul-dorado durante Salto Warp exitoso
    if (state.phase === 'WARP' && wave && wave.isAllReals && state.warpProgress > 0.35) {
      const wp = (state.warpProgress - 0.35) / 0.65;
      const flash = Math.sin(wp * Math.PI) * 0.45;
      const g = ctx.createRadialGradient(cw / 2, ch / 2, 16, cw / 2, ch / 2, Math.max(cw, ch) * 0.68);
      g.addColorStop(0, `rgba(255, 250, 225, ${flash})`);
      g.addColorStop(0.55, `rgba(102, 220, 255, ${flash * 0.72})`);
      g.addColorStop(1, 'rgba(102, 204, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
    }

    ctx.restore();
    requestAnimationFrame(animate);
  }

  /* ------------------------------------------------------------------------
     INTERACCIÓN TÁCTIL / RATÓN SOBRE EL VISOR ASTROMÉTRICO
     ------------------------------------------------------------------------ */
  function canPickOnCanvas(state) {
    return state && (state.phase === 'IDLE' || (state.phase === 'RESULT' && !state.waveSolved));
  }

  function pickXFromPointer(e, playTick = false) {
    const state = hooks.getState();
    if (!canPickOnCanvas(state)) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const rawX = screenToWorldX(px);
    const clamped = Math.max(X_MIN, Math.min(X_MAX, rawX));
    const snapped = Math.round(clamped * 2) / 2;
    hooks.onPickX(snapped, 'canvas');
    if (playTick && snapped !== lastDragSnap) {
      lastDragSnap = snapped;
      SoundFX.navTick();
    }
  }

  function bindPointerEvents() {
    canvas.addEventListener('pointerdown', (e) => {
      const state = hooks.getState();
      if (!canPickOnCanvas(state)) return;
      isDraggingAxis = true;
      lastDragSnap = null;
      canvas.setPointerCapture(e.pointerId);
      pickXFromPointer(e, false);
      SoundFX.click();
    });

    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const rawX = screenToWorldX(px);
      if (rawX >= X_MIN - 0.4 && rawX <= X_MAX + 0.4) {
        hoverX = Math.max(X_MIN, Math.min(X_MAX, Math.round(rawX * 2) / 2));
      } else {
        hoverX = null;
      }
      if (isDraggingAxis) {
        pickXFromPointer(e, true);
      }
    });

    canvas.addEventListener('pointerleave', () => {
      hoverX = null;
    });
    canvas.addEventListener('pointerup', () => { isDraggingAxis = false; });
    canvas.addEventListener('pointercancel', () => { isDraggingAxis = false; });
  }

  function init(config) {
    canvas = config.canvas;
    frameEl = config.frameEl;
    ctx = canvas.getContext('2d');
    hooks = {
      getState: config.getState,
      getCurrentWave: config.getCurrentWave,
      onEvaluateArrival: config.onEvaluateArrival,
      onEvaluateWarpResult: config.onEvaluateWarpResult,
      onPickX: config.onPickX
    };
    PixelArt.init();
    initStars(config.getState());
    resize();
    bindPointerEvents();
  }

  function startLoop() {
    lastFrameTime = performance.now();
    requestAnimationFrame(animate);
  }

  return {
    init,
    startLoop,
    resize,
    worldToScreenX,
    screenToWorldX,
    getBarrierY,
    getLaunchYNorm,
    spawnParticles,
    triggerExplosion,
    triggerShieldFlash
  };
})();
