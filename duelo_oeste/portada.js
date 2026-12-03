/**
 * duelo_oeste/portada.js
 * Portada Pixel Art 16-bit animada para Duelo en el Oeste (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawMiniCowboy(B, cx, groundY, dir, ponchoCol, trimCol, shooting) {
    // Piernas y botas
    B.rect(cx - 5, groundY - 12, 4, 12, '#1e293b');
    B.rect(cx + 1, groundY - 12, 4, 12, '#334155');
    B.rect(cx - 6, groundY - 4, 5, 4, '#5c2d16');
    B.rect(cx + 1, groundY - 4, 5, 4, '#78350f');
    // Poncho
    B.rect(cx - 7, groundY - 25, 14, 14, ponchoCol);
    B.hline(cx - 7, groundY - 14, 14, trimCol);
    // Cabeza
    B.rect(cx - 4, groundY - 33, 8, 8, '#f5c7a3');
    B.px(cx + dir * 2, groundY - 30, '#0f172a');
    // Sombrero vaquero
    B.rect(cx - 10, groundY - 35, 20, 3, '#78350f');
    B.rect(cx - 6, groundY - 40, 12, 6, '#92400e');
    B.hline(cx - 6, groundY - 36, 12, '#f59e0b');
    // Brazo y revólver
    if (shooting) {
      B.rect(cx + (dir > 0 ? 5 : -13), groundY - 22, 8, 3, ponchoCol);
      B.rect(cx + (dir > 0 ? 12 : -18), groundY - 23, 6, 3, '#cbd5e1');
    } else {
      B.rect(cx + dir * 5, groundY - 20, 3, 7, ponchoCol);
    }
  }

  root.PortadasPixel.register('duelo_oeste', function (ctx, w, h, t, B) {
    const groundY = Math.round(h * 0.78);

    // 1. Atardecer del Viejo Oeste con tramado Bayer
    B.sky('portada_duelo_oeste', groundY, [
      '#2e1065', '#7c2d12', '#c2410c', '#f59e0b', '#fde68a'
    ]);

    // Gran sol dorado
    B.circle(Math.round(w / 2), groundY - 14, 24, '#fef08a', 0.28);
    B.circle(Math.round(w / 2), groundY - 14, 16, '#fde047');
    B.circle(Math.round(w / 2), groundY - 14, 11, '#fffbeb');

    // Nubes
    const cx1 = Math.floor(((t * 6) % (w + 30)) - 20);
    B.cloud(cx1, 16, '#fef08a', '#fb923c', '#9a3412');

    // Siluetas de Saloon y cactus
    B.rect(8, groundY - 44, 42, 44, '#451a03');
    B.rect(14, groundY - 34, 9, 9, '#fde047');
    B.rect(31, groundY - 34, 9, 9, '#fde047');
    B.rect(w - 50, groundY - 40, 42, 40, '#451a03');
    B.rect(w - 42, groundY - 30, 10, 9, '#fbbf24');

    // Cactus
    B.rect(64, groundY - 22, 4, 22, '#14532d');
    B.rect(60, groundY - 15, 4, 3, '#14532d');
    B.rect(60, groundY - 20, 3, 6, '#14532d');

    // Suelo polvoriento
    B.rect(0, groundY, w, h - groundY, '#9a5b2c');
    B.hline(0, groundY, w, '#f59e0b');

    // Planta rodadora animada
    const twX = Math.floor(((t * 24) % (w + 30)) - 15);
    const twY = groundY + 4 - Math.round(Math.abs(Math.sin(t * 5)) * 5);
    B.circle(twX, twY, 4, '#78350f');
    B.px(twX - 1, twY - 1, '#d97706');

    // Ciclo de disparo alterno entre los dos pistoleros
    const phase = t % 2.4;
    const p1Shoot = phase > 0.6 && phase < 1.25;
    const p2Shoot = phase > 1.7 && phase < 2.35;

    // 2. Dos pistoleros enfrentados
    drawMiniCowboy(B, 56, groundY + 4, 1, '#0284c7', '#fde047', p1Shoot);
    drawMiniCowboy(B, w - 56, groundY + 4, -1, '#dc2626', '#fde047', p2Shoot);

    // 3. Destello y bala cruzando la pantalla
    if (p1Shoot) {
      const prog = (phase - 0.6) / 0.65;
      if (prog < 0.25) B.circle(76, groundY - 18, 6, '#fde047');
      const bx = Math.round(76 + prog * (w - 150));
      B.rect(bx - 12, groundY - 19, 14, 2, '#fde047');
      B.rect(bx, groundY - 19, 4, 2, '#ffffff');
    }
    if (p2Shoot) {
      const prog = (phase - 1.7) / 0.65;
      if (prog < 0.25) B.circle(w - 76, groundY - 18, 6, '#fde047');
      const bx = Math.round((w - 76) - prog * (w - 150));
      B.rect(bx, groundY - 19, 14, 2, '#fde047');
      B.rect(bx - 2, groundY - 19, 4, 2, '#ffffff');
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
