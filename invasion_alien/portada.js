/**
 * invasion_alien/portada.js
 * Portada Pixel Art 16-bit animada para Invasión Alien: Torres de Energía (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawMiniAlien(B, cx, cy, col, eye, frame) {
    B.ellipse(cx, cy, 8, 5, col);
    B.rect(cx - 5, cy - 3, 10, 2, '#ffffff', 0.35);
    B.rect(cx - 4, cy - 1, 3, 2, '#0f172a');
    B.rect(cx + 1, cy - 1, 3, 2, '#0f172a');
    B.px(cx - 3, cy, eye);
    B.px(cx + 2, cy, eye);
    B.rect(cx - 6 + frame, cy + 5, 2, 3, col);
    B.rect(cx + 4 - frame, cy + 5, 2, 3, col);
  }

  function drawMiniTower(B, cx, cy, mainCol, glowCol) {
    B.rect(cx - 8, cy + 6, 16, 6, '#334155');
    B.rect(cx - 6, cy, 12, 7, mainCol);
    B.rect(cx - 2, cy - 7, 4, 8, '#cbd5e1');
    B.rect(cx - 2, cy - 9, 4, 3, glowCol);
    B.rect(cx - 1, cy + 2, 2, 2, glowCol);
  }

  root.PortadasPixel.register('invasion_alien', function (ctx, w, h, t, B) {
    // 1. Fondo espacial con nebulosa
    B.sky('portada_invasion_alien', h, [
      '#030712', '#09152c', '#132042', '#0d1a33', '#09111f'
    ]);

    for (let i = 0; i < 42; i++) {
      const sx = Math.round(B.hash(i * 19) * w);
      const sy = Math.round(B.hash(i * 37) * h);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.5 + i));
      B.star(sx, sy, i % 5 === 0 ? '#7dd3fc' : '#f8fafc', i % 11 === 0 && tw > 0.7, tw);
    }

    // 2. Panel izquierdo: Turbina generadora girando
    B.rect(6, 16, 66, 106, '#0d1729', 0.92);
    B.hline(6, 16, 66, '#38bdf8');
    B.hline(6, 121, 66, '#1e3a5f');
    B.vline(6, 16, 106, '#1e3a5f');
    B.vline(71, 16, 106, '#38bdf8');

    const tx = 39;
    const ty = 64;
    B.circle(tx, ty, 22, '#1e293b');
    B.circle(tx, ty, 18, '#09111f');
    B.circle(tx, ty, 16, '#0ea5e9', 0.25);

    const ang = t * 4.5;
    for (let i = 0; i < 6; i++) {
      const a = ang + (i * Math.PI) / 3;
      B.line(tx, ty, tx + Math.cos(a) * 15, ty + Math.sin(a) * 15, '#e2e8f0');
    }
    B.circle(tx, ty, 6, '#0ea5e9');
    B.circle(tx, ty, 3, '#fde047');

    // Conducto de energía desde la turbina a las 4 torres
    B.rect(72, 106, 162, 6, '#1e293b');
    for (let i = 0; i < 6; i++) {
      const px = 74 + Math.floor(((t * 58 + i * 28) % 154));
      B.rect(px, 108, 10, 2, '#fde047');
    }

    // 3. Parte derecha: 4 carriles verticales con aliens y 4 torres
    const startX = 82;
    const laneW = 38;
    const frame = Math.floor(t * 4) % 2;

    for (let i = 0; i < 4; i++) {
      const lx = startX + i * laneW;
      const cx = lx + 19;
      if (i > 0) {
        for (let y = 14; y < 110; y += 6) {
          B.rect(lx, y, 1, 3, '#38bdf8', 0.35);
        }
      }
      // Portal superior
      B.ellipse(cx, 14, 12, 3, '#a855f7', 0.6);
    }

    // Aliens descendiendo en distintos carriles
    const y0 = 28 + Math.round(((t * 14) % 44));
    const y1 = 44 + Math.round(((t * 18 + 18) % 38));
    const y2 = 24 + Math.round(((t * 11 + 30) % 46));
    const y3 = 36 + Math.round(((t * 16 + 10) % 42));

    drawMiniAlien(B, startX + 19, y0, '#22c55e', '#fde047', frame);
    drawMiniAlien(B, startX + 57, y1, '#38bdf8', '#ffffff', frame); // congelado
    drawMiniAlien(B, startX + 95, y2, '#9333ea', '#a3e635', frame); // tanque
    drawMiniAlien(B, startX + 133, y3, '#f97316', '#fef08a', frame);

    // Disparos de las torres (plasma, hielo, veneno, láser)
    const shotY1 = 104 - Math.floor(((t * 95) % 72));
    B.rect(startX + 18, shotY1, 3, 10, '#fde047');
    B.vline(startX + 19, shotY1, 10, '#ffffff');

    const shotY2 = 104 - Math.floor(((t * 95 + 36) % 72));
    B.rect(startX + 56, shotY2, 3, 10, '#38bdf8');
    B.vline(startX + 57, shotY2, 10, '#e0f2fe');

    // Rayo perforante en carril 3
    if (Math.sin(t * 5) > 0.35) {
      B.rect(startX + 93, 20, 4, 86, '#a3e635', 0.7);
      B.rect(startX + 94, 20, 2, 86, '#ffffff', 0.9);
    }

    // 4 torres defensivas
    drawMiniTower(B, startX + 19, 114, '#0ea5e9', '#fde047');
    drawMiniTower(B, startX + 57, 114, '#0284c7', '#7dd3fc');
    drawMiniTower(B, startX + 95, 114, '#10b981', '#a3e635');
    drawMiniTower(B, startX + 133, 114, '#f59e0b', '#fbbf24');
  });
})(typeof window !== 'undefined' ? window : globalThis);
