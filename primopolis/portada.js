/**
 * primopolis/portada.js
 * Portada Pixel Art 16-bit animada para PrimoPolis: Imperio de Números (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  root.PortadasPixel.register('primopolis', function (ctx, w, h, t, B) {
    // 1. Cielo diurno 16-bit con nubes suaves
    B.sky('portada_primopolis', 66, [
      '#1e3a8a', '#2563eb', '#38bdf8', '#7dd3fc', '#bae6fd'
    ]);

    const c1 = ((t * 5) % (w + 40)) - 24;
    const c2 = ((t * 3.5 + 115) % (w + 40)) - 24;
    B.cloud(c1, 14, '#ffffff', '#e0f2fe', '#bae6fd');
    B.cloud(c2, 26, '#ffffff', '#e0f2fe', '#93c5fd');

    // Montañas lejanas
    B.ridge(68, 22, 0.045, 0.9, '#334155', '#cbd5e1', 15);
    B.ridge(74, 15, 0.065, 2.4, '#1e3a5f');

    // 2. Valle verde en perspectiva con cuadrícula sutil
    B.rect(0, 68, w, h - 68, '#4d8c4a');
    for (let y = 72; y < h; y += 10) {
      B.hline(0, y, w, '#437d41');
    }
    for (let x = 0; x < w; x += 20) {
      B.vline(x, 68, h - 68, '#458043', 0.45);
    }

    // Plaza empedrada central
    B.ellipse(120, 102, 34, 13, '#475569');
    B.ellipse(120, 101, 31, 11, '#cbd5e1');
    B.ellipse(120, 101, 27, 9, '#94a3b8');

    // 3. Carreteras empedradas desde la mina azul (izq) y fábrica roja (der) hacia la Ciudad Central
    // Vía izquierda (J1 Azul)
    B.rect(36, 102, 64, 9, '#1e293b');
    B.rect(36, 103, 64, 7, '#cbd5e1');
    for (let x = 40; x < 98; x += 6) {
      B.vline(x, 103, 7, '#78350f');
    }
    B.rect(36, 105, 64, 3, '#2563eb');

    // Vía derecha (J2 Rojo)
    B.rect(140, 102, 64, 9, '#1e293b');
    B.rect(140, 103, 64, 7, '#cbd5e1');
    for (let x = 144; x < 202; x += 6) {
      B.vline(x, 103, 7, '#78350f');
    }
    B.rect(140, 105, 64, 3, '#dc2626');

    // 4. Ciudad Central PrimoPolis con cúpula dorada y banderas ondeando
    const cx = 96;
    const cy = 50;
    const wave = Math.floor(t * 5) % 2;

    // Murallas
    B.rect(cx + 4, cy + 32, 40, 16, '#64748b');
    B.rect(cx + 6, cy + 34, 36, 12, '#94a3b8');
    for (let x = cx + 4; x <= cx + 40; x += 6) {
      B.rect(x, cy + 29, 3, 4, '#cbd5e1');
    }

    // Torres laterales
    [cx + 2, cx + 36].forEach((tx, idx) => {
      B.rect(tx, cy + 16, 10, 32, '#475569');
      B.rect(tx + 1, cy + 17, 7, 30, '#94a3b8');
      B.rect(tx - 1, cy + 12, 12, 4, '#1e3a8a');
      B.rect(tx + 1, cy + 9, 8, 4, '#2563eb');
      B.rect(tx + 3, cy + 7, 4, 2, '#fde047');
      B.rect(tx + 4, cy + 22, 2, 4, '#fde047');
      B.vline(tx + 5, cy + 1, 7, '#f59e0b');
      B.rect(tx + (idx === 0 ? 6 : -1), cy + 2 + wave, 6, 3, idx === 0 ? '#3b82f6' : '#ef4444');
    });

    // Palacio y Cúpula Dorada
    B.rect(cx + 12, cy + 18, 24, 30, '#e2e8f0');
    B.rect(cx + 29, cy + 18, 7, 30, '#94a3b8');
    B.rect(cx + 14, cy + 13, 20, 6, '#d97706');
    B.rect(cx + 17, cy + 9, 14, 5, '#f59e0b');
    B.rect(cx + 20, cy + 6, 8, 4, '#fbbf24');
    B.rect(cx + 22, cy + 4, 4, 2, '#fef08a');
    B.vline(cx + 24, cy - 2, 7, '#fde047');
    // Arco de Tesorería
    B.rect(cx + 19, cy + 35, 10, 13, '#f59e0b');
    B.rect(cx + 21, cy + 37, 6, 11, '#1e1b18');
    B.rect(cx + 21, cy + 44, 6, 4, '#fde047');

    // 5. Mina Azul (Izquierda) con vagoneta y roca
    const mx = 16;
    const my = 80;
    B.ellipse(mx + 14, my + 24, 16, 10, '#475569');
    B.ellipse(mx + 13, my + 20, 13, 8, '#64748b');
    B.rect(mx + 4, my + 12, 20, 4, '#2563eb');
    B.rect(mx + 6, my + 10, 16, 3, '#60a5fa');
    B.rect(mx + 6, my + 16, 3, 14, '#78350f');
    B.rect(mx + 19, my + 16, 3, 14, '#78350f');
    B.rect(mx + 9, my + 18, 10, 12, '#0f172a');
    B.rect(mx + 13, my + 19, 3, 3, wave ? '#fef08a' : '#f59e0b');

    // 6. Fábrica Cuadrado/Cubo Roja (Derecha) con humo animado
    const fx = 192;
    const fy = 78;
    const puff = Math.floor(t * 4) % 4;
    B.rect(fx + 5, fy + 2, 5, 12, '#475569');
    B.rect(fx + 22, fy + 2, 5, 12, '#475569');
    B.rect(fx + 6, fy - 2 - puff, 4, 3, '#f1f5f9', 0.85);
    B.rect(fx + 23, fy - 4 - ((puff + 2) % 4), 4, 3, '#e2e8f0', 0.8);
    B.rect(fx + 2, fy + 14, 28, 18, '#334155');
    B.rect(fx + 1, fy + 11, 30, 4, '#dc2626');
    B.rect(fx + 3, fy + 9, 26, 3, '#f87171');
    B.rect(fx + 9, fy + 18, 14, 10, '#7e22ce');
    B.rect(fx + 11, fy + 20, 10, 6, wave ? '#e879f9' : '#c084fc');
    B.rect(fx + 14, fy + 21, 4, 4, '#ffffff');

    // 7. Transportes animados circulando hacia la Ciudad Central
    const u1 = (t * 0.45) % 1;
    const tr1x = Math.round(44 + u1 * 48);
    B.rect(tr1x, 99, 12, 6, '#1e3a8a');
    B.rect(tr1x + 1, 100, 10, 4, '#3b82f6');
    B.rect(tr1x + 2, 97, 6, 3, '#fde047');
    B.rect(tr1x + 2, 105, 2, 2, '#0f172a');
    B.rect(tr1x + 8, 105, 2, 2, '#0f172a');

    const u2 = ((t * 0.45) + 0.5) % 1;
    const tr2x = Math.round(190 - u2 * 48);
    B.rect(tr2x, 99, 13, 6, '#7f1d1d');
    B.rect(tr2x + 1, 100, 11, 4, '#ef4444');
    B.rect(tr2x + 5, 97, 6, 3, '#e879f9');
    B.rect(tr2x + 2, 105, 2, 2, '#0f172a');
    B.rect(tr2x + 9, 105, 2, 2, '#0f172a');

    // 8. Chispas de monedas subiendo de la Ciudad Central (pulso cada 5s simulado)
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.9 + i * 0.25) % 1;
      const sx = 112 + i * 6 + Math.sin(t * 4 + i) * 3;
      const sy = 52 - p * 26;
      const a = 1 - p;
      B.rect(sx, sy, 3, 3, '#fbbf24', a);
      B.px(sx + 1, sy + 1, '#fef9c3', a);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
