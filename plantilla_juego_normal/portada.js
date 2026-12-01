/**
 * plantilla_juego_normal/portada.js
 * Portada Pixel Art 16-bit animada para la Plantilla Base de Juegos Normales (240x150).
 * Al clonar la plantilla con crear-juego.mjs, este archivo se adapta automáticamente
 * al nuevo juego y sirve como punto de partida para personalizar su portada del índice.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawMiniHero(B, cx, groundY, pal, hatType, t, phase) {
    const hop = Math.round(Math.abs(Math.sin(t * 4.5 + phase)) * 4);
    const y = groundY - hop;
    B.ellipse(cx, groundY + 2, 9, 3, '#000000', 0.4);
    // Capa
    B.rect(cx - 8, y - 18, 5, 13, pal.dark);
    // Piernas y cuerpo
    B.rect(cx - 4, y - 7, 3, 7, '#1e293b');
    B.rect(cx + 2, y - 7, 3, 7, '#1e293b');
    B.rect(cx - 6, y - 19, 13, 13, pal.main);
    B.rect(cx - 5, y - 18, 5, 10, pal.light);
    B.hline(cx - 6, y - 9, 13, '#f59e0b');
    // Cabeza
    B.rect(cx - 5, y - 28, 11, 9, '#f6d1b1');
    B.px(cx - 2, y - 24, '#0f172a');
    B.px(cx + 3, y - 24, '#0f172a');
    // Tocado
    if (hatType === 'crown') {
      B.rect(cx - 5, y - 31, 11, 3, '#f59e0b');
      B.px(cx - 4, y - 33, '#fde047');
      B.px(cx, y - 34, '#fde047');
      B.px(cx + 4, y - 33, '#fde047');
    } else if (hatType === 'helm') {
      B.rect(cx - 6, y - 30, 13, 4, '#cbd5e1');
      B.rect(cx - 1, y - 34, 3, 4, pal.main);
    } else {
      B.rect(cx - 6, y - 30, 13, 3, '#1e293b');
      B.hline(cx - 5, y - 27, 11, '#38bdf8');
    }
    // Brillo de equipo
    B.star(cx + 9, y - 20, '#fde047', Math.sin(t * 6 + phase) > 0.3);
  }

  root.PortadasPixel.register('plantilla_juego_normal', function (ctx, w, h, t, B) {
    const groundY = Math.round(h * 0.76);

    // 1. Cielo atardecer fantasía 16-bit con tramado Bayer
    B.sky('portada_plantilla', groundY, [
      '#0f1f3d', '#1d3c6a', '#2b5b84', '#d97706', '#f59e0b', '#fde68a'
    ]);

    // Sol y nubes
    B.circle(Math.round(w * 0.76), 34, 15, '#fef08a', 0.25);
    B.circle(Math.round(w * 0.76), 34, 9, '#fffbeb');
    for (let i = 0; i < 3; i++) {
      const cx = Math.floor(((i * 88 + t * (6 + i)) % (w + 30)) - 24);
      B.cloud(cx, 12 + i * 11, '#fffbeb', '#fde68a', '#d97706');
    }

    // Montañas + colinas boscosas
    B.ridge(groundY - 6, 36, 0.028, 1.1, '#1e3a5f', '#e0f2fe', 24);
    B.ridge(groundY, 18, 0.042, 2.4, '#14532d');

    // Cascada animada pixel-art en el centro
    const wfX = Math.round(w * 0.52);
    B.rect(wfX - 6, groundY - 22, 12, 22, '#0284c7');
    for (let dy = 0; dy < 22; dy += 4) {
      const wy = groundY - 22 + ((dy + Math.floor(t * 18)) % 22);
      B.hline(wfX - 4, wy, 8, '#bae6fd');
    }
    B.ellipse(wfX, groundY, 14, 3, '#e0f2fe', 0.75);

    // 2. Pradera pixel-art + camino empedrado
    B.rect(0, groundY, w, h - groundY, '#15803d');
    B.hline(0, groundY, w, '#4ade80');
    B.rect(0, groundY + 7, w, h - groundY - 7, '#166534');

    // 3. Tres héroes personalizables saltando en el escenario
    drawMiniHero(B, 56, groundY + 12, { main: '#dc2626', light: '#f87171', dark: '#7f1d1d' }, 'helm', t, 0);
    drawMiniHero(B, 120, groundY + 14, { main: '#2563eb', light: '#60a5fa', dark: '#1e3a8a' }, 'crown', t, 1.4);
    drawMiniHero(B, 184, groundY + 12, { main: '#059669', light: '#34d399', dark: '#065f46' }, 'visor', t, 2.8);

    // Luciérnagas doradas flotando
    for (let i = 0; i < 12; i++) {
      const fx = Math.round(B.hash(i * 17) * w + Math.sin(t * 1.4 + i) * 7);
      const fy = Math.round(groundY - 8 - B.hash(i * 29) * 55 + Math.cos(t * 2 + i) * 4);
      B.px(fx, fy, '#fef08a', 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i)));
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
