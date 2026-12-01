/**
 * motos/portada.js
 * Portada Pixel Art 16-bit animada para Moto GP Matemático (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawMoto(B, cx, cy, scale, pal, lean, t) {
    const s = scale || 1;
    const bob = Math.round(Math.sin(t * 22 + cx) * 0.7);
    const y = cy + bob;
    const x = cx + Math.round(lean * 2);

    // Sombra bajo la moto
    B.ellipse(x, y + Math.round(10 * s), Math.round(13 * s), Math.round(3 * s), '#090d16', 0.55);

    // Llama de escape turbo
    const flame = 2 + Math.floor((Math.sin(t * 36 + cx) + 1) * 2.5);
    B.rect(x - Math.round((13 + flame) * s), y + Math.round(4 * s), Math.round(flame * s), Math.round(3 * s), '#f97316');
    B.rect(x - Math.round((12 + Math.floor(flame * 0.6)) * s), y + Math.round(5 * s), Math.round(Math.max(1, flame * 0.6) * s), Math.round(1 * s), '#fef08a');

    // Rueda trasera y delantera (con llantas giratorias)
    const wheelSpin = Math.floor(t * 18) % 2;
    [-8, 9].forEach((wx) => {
      B.circle(x + Math.round(wx * s), y + Math.round(6 * s), Math.round(5 * s), '#111827');
      B.circle(x + Math.round(wx * s), y + Math.round(6 * s), Math.round(3 * s), '#475569');
      B.px(x + Math.round((wx + (wheelSpin ? 1 : -1)) * s), y + Math.round(6 * s), '#e2e8f0');
      B.px(x + Math.round(wx * s), y + Math.round((6 + (wheelSpin ? -1 : 1)) * s), '#e2e8f0');
    });

    // Chasis y carenado aerodinámico
    B.rect(x - Math.round(11 * s), y + Math.round(1 * s), Math.round(22 * s), Math.round(5 * s), pal.dark);
    B.rect(x - Math.round(9 * s), y - Math.round(1 * s), Math.round(19 * s), Math.round(5 * s), pal.main);
    B.rect(x + Math.round(4 * s), y - Math.round(3 * s), Math.round(8 * s), Math.round(5 * s), pal.light);
    // Franja dorsal y parabrisas
    B.hline(x - Math.round(7 * s), y + Math.round(1 * s), Math.round(14 * s), pal.accent);
    B.rect(x + Math.round(8 * s), y - Math.round(5 * s), Math.round(4 * s), Math.round(3 * s), '#38bdf8');
    B.px(x + Math.round(10 * s), y - Math.round(4 * s), '#e0f2fe');

    // Piloto inclinado con mono y casco 16-bit
    B.rect(x - Math.round(4 * s), y - Math.round(6 * s), Math.round(9 * s), Math.round(6 * s), pal.main);
    B.rect(x - Math.round(3 * s), y - Math.round(6 * s), Math.round(7 * s), Math.round(2 * s), pal.light);
    // Casco aerodinámico
    B.circle(x + Math.round(3 * s), y - Math.round(8 * s), Math.round(4 * s), pal.helmet);
    B.rect(x + Math.round(4 * s), y - Math.round(9 * s), Math.round(3 * s), Math.round(2 * s), '#0f172a');
    B.px(x + Math.round(5 * s), y - Math.round(9 * s), '#7dd3fc');
  }

  root.PortadasPixel.register('motos', function (ctx, w, h, t, B) {
    const horizon = Math.round(h * 0.48);

    // 1. Cielo de circuito al atardecer con tramado Bayer
    B.sky('portada_motos', horizon, [
      '#0c2448', '#1d4ed8', '#38bdf8', '#f59e0b', '#fde68a'
    ]);

    // Sol poniente sobre las montañas
    const sunX = Math.round(w * 0.74);
    const sunY = horizon - 18;
    B.circle(sunX, sunY, 16, '#fde047', 0.22);
    B.circle(sunX, sunY, 10, '#fef08a');
    B.circle(sunX - 2, sunY - 2, 5, '#fffbeb');

    // Nubes rápidas
    for (let i = 0; i < 3; i++) {
      const cx = Math.floor(((i * 92 + t * (9 + i * 2)) % (w + 32)) - 24);
      B.cloud(cx, 10 + i * 9, '#fffbeb', '#fde68a', '#f59e0b');
    }

    // Montañas + gradas del circuito
    B.ridge(horizon, 24, 0.032, 0.8, '#1e3a5f', '#60a5fa', 18);
    // Gradas con público animado
    B.rect(6, horizon - 14, 72, 14, '#1e293b');
    B.hline(6, horizon - 14, 72, '#94a3b8');
    for (let gx = 10; gx < 74; gx += 4) {
      const cheer = Math.sin(t * 9 + gx) > 0.3 ? -1 : 0;
      const col = ['#ef4444', '#facc15', '#38bdf8', '#f8fafc'][gx % 4];
      B.rect(gx, horizon - 10 + cheer, 2, 3, col);
      B.rect(gx + 1, horizon - 5, 2, 3, '#cbd5e1');
    }

    // Arco de meta con bandera a cuadros ondeante
    const archX = Math.round(w * 0.5);
    B.rect(archX - 42, horizon - 22, 4, 24, '#cbd5e1');
    B.rect(archX + 38, horizon - 22, 4, 24, '#cbd5e1');
    B.rect(archX - 42, horizon - 24, 84, 7, '#0f172a');
    for (let cx = 0; cx < 80; cx += 4) {
      const wv = Math.floor(t * 4) % 2;
      const isW = ((cx / 4) + wv) % 2 === 0;
      B.rect(archX - 40 + cx, horizon - 23, 4, 2, isW ? '#f8fafc' : '#111827');
      B.rect(archX - 40 + cx, horizon - 21, 4, 2, isW ? '#111827' : '#f8fafc');
    }

    // 2. Pista en perspectiva estilo Super Hang-On animada
    const roadH = h - horizon;
    const speedScroll = t * 14;
    for (let dy = 0; dy < roadH; dy++) {
      const y = horizon + dy;
      const z = (dy + 1) / roadH; // 0 en horizonte -> 1 abajo
      const curve = Math.sin(t * 1.1) * (1 - z) * (1 - z) * 26;
      const centerX = w * 0.5 + curve;
      const roadHalfW = Math.round(16 + Math.pow(z, 1.15) * (w * 0.46));
      const stripeIdx = Math.floor(10 / (z + 0.08) - speedScroll);
      const isAlt = ((stripeIdx % 2) + 2) % 2 === 0;

      // Césped lateral en franjas
      B.hline(0, y, w, isAlt ? '#15803d' : '#166534');
      // Pianos rojo y blanco
      const curbW = Math.max(2, Math.round(3 + z * 9));
      B.hline(centerX - roadHalfW - curbW, y, curbW, isAlt ? '#ef4444' : '#f8fafc');
      B.hline(centerX + roadHalfW, y, curbW, isAlt ? '#ef4444' : '#f8fafc');
      // Asfalto
      B.hline(centerX - roadHalfW, y, roadHalfW * 2, isAlt ? '#334155' : '#1e293b');
      // Líneas centrales discontinuas
      if (isAlt) {
        const dashW = Math.max(1, Math.round(1 + z * 3));
        B.hline(centerX - dashW / 2, y, dashW, '#fde047');
      }
    }

    // Líneas de velocidad cinematográficas en los bordes
    for (let i = 0; i < 6; i++) {
      const phase = ((t * 1.9 + i * 0.19) % 1);
      const sy = Math.round(horizon + 12 + phase * (roadH - 16));
      const sx = i % 2 === 0 ? Math.round(16 * (1 - phase)) : Math.round(w - 22 + phase * 10);
      B.hline(sx, sy, 12, '#fef08a', 0.45 * (1 - phase));
    }

    // 3. Tres motos de carreras 16-bit adelantándose
    const sway = Math.sin(t * 1.8);
    drawMoto(B, Math.round(w * 0.66 + Math.cos(t * 1.6) * 8), horizon + 20, 0.8, {
      main: '#10b981', light: '#34d399', dark: '#065f46', accent: '#fde047', helmet: '#f8fafc'
    }, -sway * 0.5, t + 1);

    drawMoto(B, Math.round(w * 0.34 + Math.sin(t * 2.1) * 10), horizon + 34, 1.0, {
      main: '#2563eb', light: '#60a5fa', dark: '#1e3a8a', accent: '#38bdf8', helmet: '#fde047'
    }, sway * 0.7, t + 0.4);

    drawMoto(B, Math.round(w * 0.54 + Math.sin(t * 2.4) * 14), horizon + 50, 1.25, {
      main: '#dc2626', light: '#f87171', dark: '#991b1b', accent: '#fef08a', helmet: '#f8fafc'
    }, sway, t);
  });
})(typeof window !== 'undefined' ? window : globalThis);
