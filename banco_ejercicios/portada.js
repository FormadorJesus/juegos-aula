/**
 * banco_ejercicios/portada.js
 * Portada Pixel Art 16-bit animada para Banco de Ejercicios Matemáticos (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const GLYPHS = {
    pi: [
      'XXXXXXX',
      '.XX.XX.',
      '.XX.XX.',
      '.XX.XX.',
      '.XX..XX'
    ],
    plus: [
      '..XX..',
      '..XX..',
      'XXXXXX',
      '..XX..',
      '..XX..'
    ],
    root: [
      '...XXXX',
      '...XX..',
      'XX.XX..',
      '.XXXX..',
      '..XX...'
    ],
    eq: [
      '......',
      'XXXXXX',
      '......',
      'XXXXXX',
      '......'
    ]
  };

  root.PortadasPixel.register('banco_ejercicios', function (ctx, w, h, t, B) {
    // 1. Bóveda tecnológica / pizarra 16-bit
    B.sky('portada_banco', h, ['#071320', '#0c2233', '#113347', '#0a1926']);

    // Circuitos luminosos de fondo
    for (let x = 16; x < w; x += 32) {
      B.vline(x, 0, h, '#10b981', 0.14);
    }
    for (let y = 18; y < h; y += 26) {
      B.hline(0, y, w, '#38bdf8', 0.12);
    }

    // 2. Gran Pizarra Digital 16-bit en el centro
    const bx = 30;
    const by = 18;
    const bw = w - 60;
    const bh = 68;
    B.rect(bx - 3, by - 3, bw + 6, bh + 6, '#f59e0b');
    B.rect(bx - 1, by - 1, bw + 2, bh + 2, '#92400e');
    B.rect(bx, by, bw, bh, '#0b2b26');
    B.hline(bx, by, bw, '#10b981', 0.5);

    // Símbolos matemáticos pixel-art flotando en la pizarra
    const keys = ['pi', 'plus', 'root', 'eq'];
    const colors = ['#fde047', '#38bdf8', '#34d399', '#f8fafc'];
    keys.forEach((k, i) => {
      const gx = bx + 18 + i * 40;
      const gy = by + 24 + Math.round(Math.sin(t * 3 + i * 1.4) * 5);
      B.pattern(gx, gy, GLYPHS[k], { X: colors[i] }, 2);
    });

    // Barra de escaneo sutil sobre la pizarra
    const scanY = by + Math.floor(((t * 28) % bh));
    B.hline(bx, scanY, bw, '#34d399', 0.25);

    // 3. Cuatro cristales de respuesta A / B / C / D iluminándose en secuencia
    const activeIdx = Math.floor(t * 1.5) % 4;
    const cardW = 40;
    const gap = 8;
    const startX = Math.round((w - (cardW * 4 + gap * 3)) / 2);
    const cardY = 98;
    const palette = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b'];

    for (let i = 0; i < 4; i++) {
      const cx = startX + i * (cardW + gap);
      const isLit = i === activeIdx;
      const lift = isLit ? -3 : 0;
      B.rect(cx, cardY + lift, cardW, 20, '#0f172a');
      B.rect(cx + 1, cardY + 1 + lift, cardW - 2, 18, isLit ? palette[i] : '#1e293b');
      B.hline(cx + 1, cardY + 1 + lift, cardW - 2, isLit ? '#ffffff' : palette[i], isLit ? 0.7 : 0.85);
      // Línea simulando respuesta
      B.rect(cx + 10, cardY + 8 + lift, 20, 4, isLit ? '#ffffff' : '#94a3b8');
      if (isLit) {
        B.star(cx + cardW - 4, cardY - 2 + lift, '#fde047', true);
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
