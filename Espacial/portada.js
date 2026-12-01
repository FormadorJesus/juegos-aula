/**
 * Espacial/portada.js
 * Portada Pixel Art 16-bit animada para Galaxia Matemática (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawShip(B, cx, cy, dir, pal, t) {
    const hover = Math.round(Math.sin(t * 4.5 + (dir > 0 ? 0 : 2)) * 3);
    const y = cy + hover;

    // Estela de propulsor de plasma
    const jet = 6 + Math.floor((Math.sin(t * 32 + dir) + 1) * 4);
    B.rect(cx - dir * (16 + jet), y - 2, jet, 5, pal.jet);
    B.rect(cx - dir * (15 + Math.floor(jet * 0.6)), y - 1, Math.max(2, Math.floor(jet * 0.6)), 3, '#ffffff');

    // Alas superior e inferior
    B.rect(cx - 12, y - 12, 16, 4, pal.dark);
    B.rect(cx - 8, y - 9, 14, 4, pal.main);
    B.rect(cx - 12, y + 9, 16, 4, pal.dark);
    B.rect(cx - 8, y + 6, 14, 4, pal.main);

    // Fuselaje principal
    B.rect(cx - 15, y - 5, 28, 11, pal.main);
    B.rect(cx - 12, y - 4, 24, 4, pal.light);
    B.rect(cx + dir * 10, y - 3, 7, 7, pal.light);
    B.rect(cx + dir * 15, y - 1, 5, 3, '#f8fafc');

    // Cabina cristalina
    B.rect(cx + dir * 2 - 4, y - 3, 9, 5, '#0f172a');
    B.rect(cx + dir * 2 - 3, y - 2, 7, 3, pal.cockpit);
    B.hline(cx + dir * 2 - 2, y - 2, 4, '#ffffff');

    // Cañones laterales
    B.hline(cx + dir * 4, y - 11, 10, '#cbd5e1');
    B.hline(cx + dir * 4, y + 11, 10, '#cbd5e1');
  }

  root.PortadasPixel.register('Espacial', function (ctx, w, h, t, B) {
    // 1. Espacio profundo con nebulosa tramada
    B.sky('portada_espacial', h, [
      '#030712', '#07142b', '#0d2240', '#0a1930', '#040914'
    ]);

    // Estrellas en 2 capas con parallax
    for (let i = 0; i < 55; i++) {
      const speed = i % 3 === 0 ? 12 : 5;
      const sx = Math.floor(((B.hash(i * 19) * w - t * speed) % w + w) % w);
      const sy = Math.round(B.hash(i * 37) * h);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.5 + i));
      const col = i % 6 === 0 ? '#7dd3fc' : (i % 9 === 0 ? '#fde047' : '#f8fafc');
      B.star(sx, sy, col, i % 11 === 0 && tw > 0.7, tw);
    }

    // Planeta anillado en el fondo
    const px = Math.round(w * 0.52);
    const py = Math.round(h * 0.28);
    for (let dx = -24; dx <= 24; dx++) {
      const ry = Math.round(-dx * 0.2);
      if (Math.abs(dx) > 10) B.px(px + dx, py + ry, '#38bdf8', 0.6);
    }
    B.circle(px, py, 13, '#0369a1');
    B.circle(px - 2, py - 2, 10, '#0ea5e9');
    B.circle(px + 3, py + 3, 8, '#082f49', 0.55);
    for (let dx = -22; dx <= 22; dx++) {
      const ry = Math.round(dx * 0.2 + 2);
      B.px(px + dx, py + ry, '#fde047', 0.85);
    }

    // Asteroides pixel-art flotando
    for (let i = 0; i < 4; i++) {
      const ax = Math.floor(((B.hash(i * 43) * w + t * (4 + i)) % (w + 20)) - 10);
      const ay = Math.round(h * 0.76 + Math.sin(t + i * 2) * 8);
      B.circle(ax, ay, 4 + (i % 2), '#475569');
      B.circle(ax - 1, ay - 1, 2, '#94a3b8');
      B.px(ax + 1, ay + 1, '#1e293b');
    }

    // 2. Disparos láser y torpedos cruzándose
    const p1 = (t * 1.15) % 1;
    const p2 = (t * 1.15 + 0.5) % 1;
    const lx1 = Math.round(62 + p1 * 116);
    B.rect(lx1, Math.round(h * 0.44), 16, 3, '#22d3ee');
    B.hline(lx1 + 2, Math.round(h * 0.44) + 1, 12, '#ffffff');

    const lx2 = Math.round(178 - p2 * 116);
    B.rect(lx2, Math.round(h * 0.62), 14, 3, '#f97316');
    B.hline(lx2 + 2, Math.round(h * 0.62) + 1, 10, '#fef08a');

    // Escudo energético parpadeante en impacto
    if (p1 > 0.85) {
      B.circle(w - 46, Math.round(h * 0.52), 20, '#38bdf8', 0.22);
      B.vline(w - 65, Math.round(h * 0.52) - 14, 28, '#7dd3fc', 0.8);
    }
    if (p2 > 0.85) {
      B.circle(46, Math.round(h * 0.52), 20, '#f59e0b', 0.22);
      B.vline(65, Math.round(h * 0.52) - 14, 28, '#fde047', 0.8);
    }

    // 3. Dos naves espaciales 16-bit enfrentadas
    drawShip(B, 46, Math.round(h * 0.52), 1, {
      main: '#0284c7', light: '#38bdf8', dark: '#0c4a6e', cockpit: '#fde047', jet: '#22d3ee'
    }, t);

    drawShip(B, w - 46, Math.round(h * 0.52), -1, {
      main: '#dc2626', light: '#f87171', dark: '#7f1d1d', cockpit: '#38bdf8', jet: '#f97316'
    }, t + 0.9);
  });
})(typeof window !== 'undefined' ? window : globalThis);
