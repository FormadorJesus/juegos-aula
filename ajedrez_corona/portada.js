/**
 * ajedrez_corona/portada.js
 * Portada Pixel Art 16-bit animada para Ajedrez de la Corona: Batalla Medieval (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  root.PortadasPixel.register('ajedrez_corona', function (ctx, w, h, t, B) {
    // 1. Cielo nocturno medieval sobre el castillo
    B.sky('portada_ajedrez_corona', h, [
      '#0b1020', '#162038', '#252a42', '#3a2d3a', '#1d1822'
    ]);

    // Estrellas tenues
    for (let i = 0; i < 32; i++) {
      const sx = Math.round(B.hash(i * 19) * w);
      const sy = Math.round(B.hash(i * 37) * (h * 0.45));
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 2.1 + i));
      B.star(sx, sy, i % 5 === 0 ? '#fde68a' : '#e2e8f0', i % 11 === 0, tw);
    }

    // Silueta de murallas del castillo al fondo
    const wallY = 74;
    B.rect(0, wallY, w, 24, '#141926');
    for (let x = 0; x < w; x += 14) {
      B.rect(x, wallY - 5, 8, 6, '#141926');
    }
    B.rect(18, 46, 22, 34, '#1b2234');
    B.rect(200, 46, 22, 34, '#1b2234');
    const flick = Math.floor(t * 8) % 2;
    B.rect(27, 56, 4, 5, flick ? '#f59e0b' : '#fde047');
    B.rect(209, 56, 4, 5, flick ? '#fde047' : '#f59e0b');

    // 2. Tablero de ajedrez en perspectiva 16-bit
    const boardTop = 88;
    const rows = 5;
    const cols = 8;
    for (let r = 0; r < rows; r++) {
      const y0 = boardTop + Math.round((r / rows) * (h - boardTop));
      const y1 = boardTop + Math.round(((r + 1) / rows) * (h - boardTop));
      const rowH = Math.max(1, y1 - y0);
      const pad = Math.round((1 - r / rows) * 24);
      const span = w - pad * 2;
      for (let c = 0; c < cols; c++) {
        const x0 = pad + Math.round((c / cols) * span);
        const x1 = pad + Math.round(((c + 1) / cols) * span);
        const light = (r + c) % 2 === 0;
        B.rect(x0, y0, Math.max(1, x1 - x0), rowH, light ? '#e6d6b8' : '#6b5643');
      }
    }
    B.hline(22, boardTop, w - 44, '#d99b26');

    // 3. Torre Bastión de fondo (derecha) con estandarte ondeante
    const rx = 176;
    const ry = 54;
    B.rect(rx, ry + 10, 26, 30, '#334155');
    B.rect(rx + 2, ry + 10, 9, 28, '#475569');
    B.rect(rx - 3, ry + 6, 32, 5, '#475569');
    B.rect(rx - 3, ry + 2, 7, 5, '#64748b');
    B.rect(rx + 9, ry + 2, 8, 5, '#64748b');
    B.rect(rx + 22, ry + 2, 7, 5, '#334155');
    B.rect(rx + 8, ry + 24, 10, 16, '#1e1b18');
    const bw = Math.floor(t * 5) % 2;
    B.vline(rx + 13, ry - 10, 13, '#f59e0b');
    B.rect(rx + 14, ry - 9, 8, 5, '#dc2626');
    B.rect(rx + 22, ry - 8 + bw, 7, 4, '#ef4444');

    // 4. Caballero Blanco (izquierda) saltando hacia el centro
    const leap = Math.abs(Math.sin(t * 2.6));
    const kx = Math.round(52 + Math.sin(t * 1.4) * 14);
    const ky = Math.round(80 - leap * 10);
    B.ellipse(kx + 12, 108, 13, 3, '#0f172a', 0.45);
    B.rect(kx + 2, ky + 12, 22, 11, '#e2e8f0');
    B.rect(kx + 4, ky + 14, 18, 8, '#2563eb');
    B.hline(kx + 4, ky + 21, 18, '#fde047');
    B.rect(kx + 4, ky + 22, 4, 7, '#cbd5e1');
    B.rect(kx + 18, ky + 21, 4, 7, '#94a3b8');
    B.rect(kx + 16, ky + 2, 9, 12, '#f8fafc');
    B.rect(kx + 22, ky + 3, 8, 6, '#e2e8f0');
    B.px(kx + 25, ky + 5, '#0f172a');
    B.rect(kx + 8, ky - 2, 9, 10, '#f8fafc');
    B.rect(kx + 9, ky - 8, 7, 7, '#e2e8f0');
    B.hline(kx + 11, ky - 5, 4, '#0f172a');
    B.rect(kx + 4, ky - 10 + (bw ? 1 : 0), 7, 4, '#60a5fa');
    B.line(kx + 14, ky + 4, kx + 40, ky - 2, '#fde047');
    B.line(kx + 14, ky + 5, kx + 40, ky - 1, '#f8fafc');

    // 5. Lancero Negro (derecha) en guardia con escudo y lanza
    const lx = Math.round(142 - Math.sin(t * 1.4) * 10);
    const ly = Math.round(84 + (bw ? -1 : 0));
    B.ellipse(lx + 8, 110, 10, 3, '#0f172a', 0.45);
    B.rect(lx + 4, ly + 8, 10, 11, '#dc2626');
    B.rect(lx + 4, ly + 18, 4, 6, '#1e293b');
    B.rect(lx + 10, ly + 18, 4, 6, '#1e293b');
    B.rect(lx + 5, ly, 8, 8, '#334155');
    B.hline(lx + 3, ly + 4, 12, '#64748b');
    B.rect(lx + 1, ly + 9, 6, 9, '#1e293b');
    B.vline(lx + 3, ly + 10, 7, '#f59e0b');
    B.line(lx + 8, ly + 11, lx - 14, ly + 3, '#92400e');
    B.rect(lx - 17, ly + 1, 5, 4, '#cbd5e1');

    // 6. Chispas doradas de choque en el centro
    if (Math.sin(t * 1.4) > 0.35) {
      const cx = 112;
      const cy = 83;
      const sp = Math.floor(t * 14) % 3;
      B.line(cx - 5 - sp, cy - 5, cx + 5 + sp, cy + 5, '#fef08a');
      B.line(cx + 5 + sp, cy - 5, cx - 5 - sp, cy + 5, '#ffffff');
      B.star(cx, cy, '#f59e0b', true, 0.95);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
