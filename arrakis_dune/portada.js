/**
 * arrakis_dune/portada.js
 * Portada Pixel Art 16-bit animada para Arrakis: Colonos de Dune (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawHex(ctx, cx, cy, r, fill, border, highlight) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(cy + Math.sin(a) * r * 0.62);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();

    if (highlight) {
      ctx.fillStyle = highlight;
      ctx.fillRect(Math.round(cx - r * 0.4), Math.round(cy - r * 0.25), Math.round(r * 0.8), 2);
    }
  }

  root.PortadasPixel.register('arrakis_dune', function (ctx, w, h, t, B) {
    // 1. Cielo crepuscular de Arrakis con dos soles
    B.sky('portada_arrakis_sky', 72, [
      '#1e1120', '#581c28', '#9a3412', '#d97706', '#f59e0b'
    ]);

    // Estrellas tenues en el cenit
    for (let i = 0; i < 18; i++) {
      const sx = Math.round(B.hash(i * 19 + 3) * w);
      const sy = Math.round(B.hash(i * 41 + 7) * 28);
      const a = 0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i));
      B.px(sx, sy, '#fef3c7', a);
    }

    // Sol grande (Canopus) y luna secundaria
    B.circle(54, 34, 15, '#fde047', 0.28);
    B.circle(54, 34, 11, '#f59e0b');
    B.circle(54, 34, 8, '#fef08a');
    B.circle(86, 22, 5, '#fed7aa', 0.85);
    B.circle(87, 21, 3, '#fffbeb');

    // Cordilleras de basalto del Muro Escudo
    B.ridge(74, 24, 0.042, 1.3, '#5c2c16');
    B.ridge(78, 16, 0.068, 3.1, '#7c3a1a');

    // 2. Mar de Arena Profundo en perspectiva
    B.rect(0, 74, w, h - 74, '#92400e');
    for (let y = 76; y < h; y += 6) {
      B.hline(0, y, w, '#b45309', 0.45);
    }

    // 3. Tablero hexagonal estilo Catán en perspectiva sobre Arrakis
    const hexes = [
      { cx: 92,  cy: 95,  fill: '#d97706', hl: '#fbbf24' }, // Especia
      { cx: 120, cy: 95,  fill: '#0284c7', hl: '#38bdf8' }, // Agua
      { cx: 148, cy: 95,  fill: '#b45309', hl: '#ea580c' }, // Plastiacero
      { cx: 78,  cy: 112, fill: '#475569', hl: '#94a3b8' }, // Cristal
      { cx: 106, cy: 112, fill: '#e5b869', hl: '#fef3c7' }, // Desierto (Gusano)
      { cx: 134, cy: 112, fill: '#d97706', hl: '#fde047' }, // Especia
      { cx: 162, cy: 112, fill: '#4d7c0f', hl: '#84cc16' }, // Sietch
      { cx: 92,  cy: 129, fill: '#b45309', hl: '#f97316' }, // Plastiacero
      { cx: 120, cy: 129, fill: '#d97706', hl: '#fbbf24' }, // Especia
      { cx: 148, cy: 129, fill: '#475569', hl: '#cbd5e1' }  // Cristal
    ];

    hexes.forEach((hx) => {
      drawHex(ctx, hx.cx, hx.cy, 16, hx.fill, '#451a03', hx.hl);
    });

    // Fichas numéricas miniatura en algunos hexágonos
    [hexes[0], hexes[1], hexes[5], hexes[8]].forEach((hx, idx) => {
      B.circle(hx.cx, hx.cy, 4, '#fef3c7');
      B.px(hx.cx, hx.cy, idx % 2 === 0 ? '#dc2626' : '#1e293b');
    });

    // Rutas comerciales y Sietches en los vértices
    B.line(92, 105, 106, 102, '#10b981');
    B.line(92, 106, 106, 103, '#10b981');
    B.line(134, 102, 148, 105, '#ef4444');
    B.line(134, 103, 148, 106, '#ef4444');

    // Sietch Atreides (verde)
    B.rect(89, 100, 7, 6, '#047857');
    B.rect(90, 98, 5, 3, '#10b981');
    B.px(92, 96, '#fde047');

    // Ciudadela Harkonnen (roja)
    B.rect(144, 98, 9, 8, '#7f1d1d');
    B.rect(145, 95, 4, 4, '#ef4444');
    B.rect(149, 97, 3, 2, '#f87171');
    B.px(146, 94, '#fde047');

    // 4. Shai-Hulud emergiendo en el centro del desierto (animado)
    const rise = Math.round(Math.sin(t * 2.8) * 3);
    const wx = 106;
    const wy = 112 + rise;
    // Anillos del cuerpo del gusano
    B.ellipse(wx + 12, wy + 5, 7, 4, '#78350f');
    B.ellipse(wx + 6, wy + 2, 8, 5, '#92400e');
    B.ellipse(wx, wy - 3, 9, 7, '#a16207');
    B.ellipse(wx, wy - 4, 7, 5, '#ca8a04');
    // Boca con dientes cristalinos
    B.circle(wx - 2, wy - 5, 4, '#290d07');
    B.px(wx - 4, wy - 7, '#fef3c7');
    B.px(wx, wy - 7, '#fef3c7');
    B.px(wx - 4, wy - 3, '#fef3c7');
    B.px(wx, wy - 3, '#fef3c7');
    B.px(wx - 2, wy - 5, '#f97316');

    // 5. Ornitóptero cruzando el cielo con alas batiendo
    const ox = ((t * 26) % (w + 48)) - 24;
    const oy = 42 + Math.round(Math.sin(t * 3.5) * 3);
    const flap = Math.floor(t * 14) % 2;
    B.rect(ox, oy, 12, 4, '#334155');
    B.rect(ox + 8, oy + 1, 4, 2, '#38bdf8');
    B.rect(ox - 4, oy + 1, 5, 2, '#475569');
    // Alas batientes
    B.line(ox + 5, oy, ox + 1, oy + (flap ? -6 : -2), '#cbd5e1');
    B.line(ox + 6, oy, ox + 10, oy + (flap ? -5 : -1), '#e2e8f0');

    // 6. Tormenta de partículas brillantes de Especia Melange
    for (let i = 0; i < 22; i++) {
      const spx = ((t * (18 + (i % 4) * 6) + B.hash(i * 37) * w) % w);
      const spy = 68 + Math.round(B.hash(i * 53) * (h - 74) + Math.sin(t * 3 + i) * 2);
      const bright = (Math.floor(t * 6) + i) % 3 === 0;
      B.px(spx, spy, bright ? '#fde047' : '#fb923c', bright ? 0.95 : 0.65);
    }

    // 7. Dos dados 16-bit flotando en esquina superior derecha
    const bob = Math.round(Math.sin(t * 3.2) * 2);
    // Dado 1
    B.rect(194, 16 + bob, 14, 14, '#451a03');
    B.rect(195, 17 + bob, 12, 12, '#fef3c7');
    B.rect(197, 19 + bob, 2, 2, '#b45309');
    B.rect(203, 19 + bob, 2, 2, '#b45309');
    B.rect(200, 22 + bob, 2, 2, '#b45309');
    B.rect(197, 25 + bob, 2, 2, '#b45309');
    B.rect(203, 25 + bob, 2, 2, '#b45309');
    // Dado 2
    B.rect(211, 22 - bob, 14, 14, '#451a03');
    B.rect(212, 23 - bob, 12, 12, '#fde68a');
    B.rect(214, 25 - bob, 2, 2, '#dc2626');
    B.rect(220, 25 - bob, 2, 2, '#dc2626');
    B.rect(214, 31 - bob, 2, 2, '#dc2626');
    B.rect(220, 31 - bob, 2, 2, '#dc2626');
  });
})(typeof window !== 'undefined' ? window : globalThis);
