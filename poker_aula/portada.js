/**
 * poker_aula/portada.js
 * Portada Pixel Art 16-bit animada para Póker de Aula: Texas Hold'em (240x150).
 * Mesa ovalada verde esmeralda, 5 cartas comunitarias, fichas doradas y 4 asientos.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  root.PortadasPixel.register('poker_aula', function (ctx, w, h, t, B) {
    // 1. Fondo salón nocturno cálido 16-bit
    B.sky('portada_poker', h, ['#07121e', '#0c1d2e', '#0e2829', '#081518']);

    // 2. Mesa ovalada de madera + tapete verde esmeralda
    B.ellipse(w / 2, h / 2 + 4, 102, 54, '#3b2314');
    B.ellipse(w / 2, h / 2 + 4, 96, 48, '#b45309');
    B.ellipse(w / 2, h / 2 + 4, 93, 45, '#0f5132');
    B.ellipse(w / 2, h / 2 + 4, 82, 36, '#156643');

    // 3. 5 cartas comunitarias en el centro (3 boca arriba + 2 volteándose)
    const revealed = Math.min(5, 3 + Math.floor((t * 0.9) % 3));
    const cardW = 18;
    const cardH = 26;
    const gap = 4;
    const startX = Math.round((w - (cardW * 5 + gap * 4)) / 2);
    const cy = Math.round(h / 2 - 10);
    const suitColors = ['#dc2626', '#0f172a', '#dc2626', '#0f172a', '#dc2626'];

    for (let i = 0; i < 5; i++) {
      const cx = startX + i * (cardW + gap);
      const lift = i === revealed - 1 ? Math.round(Math.sin(t * 6) * 2) : 0;
      if (i < revealed) {
        B.rect(cx, cy + lift, cardW, cardH, '#cbd5e1');
        B.rect(cx + 1, cy + 1 + lift, cardW - 2, cardH - 2, '#f8fafc');
        // Símbolo central (pica/corazón pixel)
        B.rect(cx + 3, cy + 3 + lift, 3, 4, suitColors[i]);
        B.rect(cx + 6, cy + 9 + lift, 6, 8, suitColors[i]);
        B.rect(cx + 5, cy + 11 + lift, 8, 4, suitColors[i]);
      } else {
        B.rect(cx, cy, cardW, cardH, '#93c5fd');
        B.rect(cx + 1, cy + 1, cardW - 2, cardH - 2, '#1d4ed8');
        B.rect(cx + 4, cy + 5, cardW - 8, cardH - 10, '#1e3a8a');
      }
    }

    // 4. Montón de fichas doradas y rojas sobre el tapete (bote)
    const potY = cy + cardH + 6;
    for (let s = 0; s < 4; s++) {
      B.rect(w / 2 - 16, potY + 8 - s * 2, 10, 3, s % 2 === 0 ? '#f59e0b' : '#fde047');
      B.rect(w / 2 - 3, potY + 9 - s * 2, 10, 3, s % 2 === 0 ? '#ef4444' : '#fca5a5');
      B.rect(w / 2 + 10, potY + 10 - s * 2, 10, 3, s % 2 === 0 ? '#38bdf8' : '#bae6fd');
    }

    // 5. Cuatro asientos/móviles con sus 2 cartas secretas en las esquinas
    const seats = [
      { x: 18, y: 16, col: '#38bdf8' },
      { x: w - 42, y: 16, col: '#f59e0b' },
      { x: 18, y: h - 34, col: '#10b981' },
      { x: w - 42, y: h - 34, col: '#f43f5e' }
    ];
    const activeSeat = Math.floor(t * 1.1) % 4;

    seats.forEach((s, idx) => {
      const lit = idx === activeSeat;
      if (lit) {
        B.rect(s.x - 2, s.y - 2, 28, 22, '#fde047', 0.85);
      }
      B.rect(s.x, s.y, 24, 18, '#0f172a');
      B.rect(s.x + 1, s.y + 1, 22, 16, '#1e293b');
      B.hline(s.x + 1, s.y + 1, 22, s.col);
      // 2 mini cartas ocultas
      B.rect(s.x + 4, s.y + 5, 7, 10, '#2563eb');
      B.rect(s.x + 13, s.y + 5, 7, 10, '#2563eb');
    });
  });
})(typeof window !== 'undefined' ? window : globalThis);
