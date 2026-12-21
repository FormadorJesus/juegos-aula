/**
 * defensa_cartesiana/portada.js
 * Portada animada HD (240x150) para Comando Cartesiano: Defensa Orbital.
 * Muestra el plano cartesiano espacial con la Tierra en (0,0), asteroides entrantes,
 * un misil interceptor en vuelo y una detonación activa de radio 1 unidad.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  root.PortadasPixel.register('defensa_cartesiana', function (ctx, w, h, t, B) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    const cx = Math.round(w * 0.56);
    const cy = Math.round(h * 0.52);
    const u = 13;

    // 1. Fondo espacial profundo
    const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, w * 0.72);
    bg.addColorStop(0, '#0c203d');
    bg.addColorStop(0.5, '#061124');
    bg.addColorStop(1, '#030711');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Estrellas
    for (let i = 0; i < 42; i++) {
      const sx = B.hash(i * 17 + 5) * w;
      const sy = B.hash(i * 31 + 11) * h;
      const a = 0.25 + 0.65 * Math.abs(Math.sin(t * 2.1 + i));
      ctx.fillStyle = i % 5 === 0 ? '#bae6fd' : '#e2e8f0';
      ctx.globalAlpha = a;
      ctx.fillRect(Math.round(sx), Math.round(sy), i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;

    // 2. Mini consola lateral izquierda simbólica (dos bloques de teclado)
    ctx.fillStyle = 'rgba(11, 19, 32, 0.92)';
    ctx.fillRect(0, 0, 56, h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56.5, 0);
    ctx.lineTo(56.5, h);
    ctx.stroke();

    // Pantalla mini (x, y)
    ctx.fillStyle = '#070d17';
    ctx.fillRect(5, 16, 46, 16);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.strokeRect(5.5, 16.5, 45, 15);
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('(-4, 3)', 28, 24.5);

    // Dos miniteclados X (cian) e Y (ámbar)
    for (let k = 0; k < 2; k++) {
      const ox = k === 0 ? 6 : 30;
      ctx.fillStyle = k === 0 ? '#38bdf8' : '#fbbf24';
      ctx.fillRect(ox, 38, 20, 2);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const isNeg = r === 3 && c === 0;
          ctx.fillStyle = isNeg ? '#9f1239' : '#1b2a42';
          ctx.fillRect(ox + c * 7, 43 + r * 9, 5.5, 7);
        }
      }
    }
    // Botón disparar naranja
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(6, 86, 44, 12);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 6.5px sans-serif';
    ctx.fillText('DISPARAR', 28, 92.5);

    // 3. Cuadrícula y ejes del plano cartesiano a la derecha
    ctx.save();
    ctx.beginPath();
    ctx.rect(57, 0, w - 57, h);
    ctx.clip();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      const gx = Math.round(cx + i * u) + 0.5;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();

      const gy = Math.round(cy - i * u) + 0.5;
      ctx.beginPath();
      ctx.moveTo(57, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Eje X cian y Eje Y ámbar
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(60, cy);
    ctx.lineTo(w - 6, cy);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
    ctx.beginPath();
    ctx.moveTo(cx, 8);
    ctx.lineTo(cx, h - 8);
    ctx.stroke();

    // 4. Ciclo animado: misil volando hacia (-4, 3) y explotando con radio 1 unidad
    const cycle = (t * 0.48) % 1;
    const tx = cx - 4 * u;
    const ty = cy - 3 * u;

    // Asteroide 1 acercándose hacia (-4, 3) desde el cuadrante II
    const ast1Dist = cycle < 0.52 ? 1.5 - cycle * 1.4 : -1;
    if (ast1Dist > 0) {
      const ax = tx - ast1Dist * 18;
      const ay = ty - ast1Dist * 13.5;
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - 12, ay - 9);
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(ax, ay, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Asteroide 2 en cuadrante IV acercándose lentamente
    const p2 = (t * 0.14) % 1;
    const a2x = cx + (5.2 - p2 * 3.1) * u;
    const a2y = cy + (3.6 - p2 * 2.1) * u;
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(a2x, a2y);
    ctx.lineTo(a2x + 11, a2y + 7.5);
    ctx.stroke();
    ctx.fillStyle = '#c2410c';
    ctx.beginPath();
    ctx.arc(a2x, a2y, 3.3, 0, Math.PI * 2);
    ctx.fill();

    if (cycle < 0.48) {
      // Misil en vuelo desde (0,0) hacia (-4, 3)
      const p = cycle / 0.48;
      const mx = cx + (tx - cx) * p;
      const my = cy + (ty - cy) * p;

      // Retícula objetivo
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(tx, ty, u, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Estela misil
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(mx, my, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Explosión activa de radio 1 unidad en (-4, 3)
      const ep = (cycle - 0.48) / 0.52;
      const rad = ep < 0.2 ? u * (0.25 + (ep / 0.2) * 0.75) : (ep < 0.8 ? u : u * (1 - (ep - 0.8) * 2.2));
      const alpha = ep < 0.8 ? 0.92 : Math.max(0, 1 - (ep - 0.8) / 0.2);

      const eg = ctx.createRadialGradient(tx, ty, 0, tx, ty, Math.max(1, rad));
      eg.addColorStop(0, `rgba(255, 255, 255, ${0.9 * alpha})`);
      eg.addColorStop(0.45, `rgba(253, 224, 71, ${0.65 * alpha})`);
      eg.addColorStop(0.85, `rgba(249, 115, 22, ${0.38 * alpha})`);
      eg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(1, rad), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(1, rad), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Tierra en el origen (0, 0) con escudo verde esmeralda
    const er = 8.5;
    const atmo = ctx.createRadialGradient(cx, cy, er * 0.6, cx, cy, er * 1.8);
    atmo.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
    atmo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(cx, cy, er * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(cx, cy, er, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(cx - 2.5 + Math.sin(t * 0.7) * 2.5, cy - 1.5, 3.6, 2.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 3 - Math.sin(t * 0.7) * 2, cy + 2.5, 2.8, 2, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, er + 3.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
