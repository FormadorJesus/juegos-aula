/**
 * sala_movil/portada.js
 * Portada Pixel Art 16-bit animada para Sala Móvil · Mandos Secretos (240x150).
 * Muestra la pizarra digital con código QR central comunicándose por HTTPS
 * con 3 móviles con cartas secretas ocultas.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const QR_PATTERN = [
    'XXX.X.XXX',
    'X.X..XX.X',
    'XXX.X.XXX',
    '....XX...',
    'X.XX.XX.X',
    '...X..X..',
    'XXX.XX.XX',
    'X.X..X..X',
    'XXX.X.XXX'
  ];

  root.PortadasPixel.register('sala_movil', function (ctx, w, h, t, B) {
    // 1. Fondo nocturno de red HTTPS 16-bit
    B.sky('portada_sala_movil', h, ['#07111f', '#0d1d36', '#112947', '#081526']);

    for (let x = 20; x < w; x += 28) {
      B.vline(x, 0, h, '#38bdf8', 0.1);
    }
    for (let y = 16; y < h; y += 22) {
      B.hline(0, y, w, '#10b981', 0.08);
    }

    // 2. Pizarra central con QR
    const bx = 54;
    const by = 14;
    const bw = 132;
    const bh = 62;
    B.rect(bx - 3, by - 3, bw + 6, bh + 6, '#38bdf8');
    B.rect(bx - 1, by - 1, bw + 2, bh + 2, '#0c4a6e');
    B.rect(bx, by, bw, bh, '#0b1829');

    // Mini QR en el lado izquierdo de la pizarra
    B.rect(bx + 10, by + 10, 42, 42, '#f8fafc');
    B.pattern(bx + 13, by + 13, QR_PATTERN, { X: '#0f172a' }, 4);

    // Cartas boca abajo en la pizarra (esperando revelación)
    const reveal = Math.sin(t * 2.2) > 0.35;
    const cardColors = ['#f59e0b', '#10b981', '#f43f5e'];
    for (let i = 0; i < 3; i++) {
      const cx = bx + 62 + i * 21;
      const cy = by + 16 + Math.round(Math.sin(t * 3 + i) * 2);
      B.rect(cx, cy, 17, 28, '#020617');
      B.rect(cx + 1, cy + 1, 15, 26, reveal ? cardColors[i] : '#1e3a5f');
      B.hline(cx + 2, cy + 2, 13, '#ffffff', 0.4);
      if (reveal) {
        B.rect(cx + 5, cy + 9, 7, 9, '#fef08a');
      } else {
        // Candado / dorso secreto
        B.rect(cx + 6, cy + 12, 5, 5, '#38bdf8');
        B.rect(cx + 7, cy + 10, 3, 2, '#94a3b8');
      }
    }

    // 3. Tres móviles abajo enviando paquetes HTTPS hacia la pizarra
    const phoneXs = [44, 120, 196];
    const phoneColors = ['#f59e0b', '#10b981', '#f43f5e'];
    const py = 96;

    for (let i = 0; i < 3; i++) {
      const px = phoneXs[i];
      // Línea de enlace HTTPS
      B.line(px, py - 2, bx + bw / 2 + (i - 1) * 28, by + bh + 2, phoneColors[i], 0.45);

      // Paquete luminoso viajando del móvil a la pizarra
      const prog = (t * 0.9 + i * 0.33) % 1;
      const dotX = px + (bx + bw / 2 + (i - 1) * 28 - px) * prog;
      const dotY = (py - 2) + (by + bh + 2 - (py - 2)) * prog;
      B.rect(dotX - 2, dotY - 2, 4, 4, '#fde047');

      // Carcasa del móvil
      B.rect(px - 14, py, 28, 42, '#020617');
      B.rect(px - 12, py + 2, 24, 38, '#1e293b');
      B.rect(px - 10, py + 5, 20, 30, '#091120');
      // Mano privada de 2 cartas en la pantalla del móvil
      B.rect(px - 8, py + 12, 7, 14, phoneColors[i]);
      B.rect(px + 1, py + 10, 7, 14, '#38bdf8');
      B.hline(px - 4, py + 37, 8, '#64748b');
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
