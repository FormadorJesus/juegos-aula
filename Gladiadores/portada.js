/**
 * Gladiadores/portada.js
 * Portada Pixel Art 16-bit animada para Coliseo Matemático (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawBrazier(B, x, y, t) {
    // Soporte de hierro
    B.rect(x - 3, y + 6, 7, 10, '#334155');
    B.rect(x - 5, y + 4, 11, 4, '#475569');
    B.hline(x - 5, y + 4, 11, '#94a3b8');
    // Fuego pixel-art animado
    const f1 = Math.round(Math.sin(t * 14 + x) * 1.5);
    const f2 = Math.round(Math.cos(t * 18 + x) * 1.2);
    B.circle(x, y + 1, 5, '#ea580c');
    B.circle(x + f1 * 0.5, y - 2, 4, '#f97316');
    B.rect(x - 2 + f2, y - 6, 4, 5, '#facc15');
    B.rect(x - 1 + f1, y - 8, 2, 4, '#fef08a');
    B.px(x + f2, y - 10 - (Math.floor(t * 12) % 3), '#fde047');
  }

  function drawGladiator(B, cx, groundY, facing, pal, weaponType, lunge, t) {
    const x = cx + Math.round(lunge * facing);
    const bob = Math.round(Math.sin(t * 5 + (facing > 0 ? 0 : 2)) * 0.8);
    const y = groundY + bob;

    // Sombra en la arena
    B.ellipse(x, groundY + 3, 12, 3, '#78350f', 0.45);

    // Capa romana
    const wave = Math.round(Math.sin(t * 6) * 1.4);
    B.rect(x - facing * 9 + wave, y - 24, 7, 16, pal.dark);
    B.rect(x - facing * 8 + wave, y - 23, 5, 14, pal.main);

    // Piernas y sandalias romanas
    B.rect(x - 5, y - 11, 4, 11, '#d99a6c');
    B.rect(x + 2, y - 11, 4, 11, '#c68652');
    B.rect(x - 5, y - 5, 4, 5, '#78350f');
    B.rect(x + 2, y - 5, 4, 5, '#78350f');
    B.hline(x - 5, y - 4, 4, '#f59e0b');
    B.hline(x + 2, y - 4, 4, '#f59e0b');

    // Faldellín y coraza
    B.rect(x - 7, y - 15, 15, 5, pal.main);
    B.rect(x - 6, y - 26, 13, 12, pal.armor);
    B.rect(x - 5, y - 25, 6, 9, pal.armorLight);
    B.rect(x - 7, y - 16, 15, 2, '#f59e0b');

    // Cabeza y casco romano 16-bit
    B.rect(x - 5, y - 35, 11, 9, '#94a3b8');
    B.rect(x - 4, y - 34, 9, 3, '#e2e8f0');
    B.rect(x - 4, y - 31, 9, 4, '#1e293b');
    B.px(x + facing * 2, y - 30, '#fde047');
    // Cresta emplumada
    B.rect(x - 3, y - 40, 7, 5, pal.main);
    B.hline(x - 4, y - 41, 8, pal.light);

    // Escudo en brazo trasero
    const shX = x - facing * 10;
    B.rect(shX - 3, y - 24, 7, 13, '#f59e0b');
    B.rect(shX - 2, y - 23, 5, 11, pal.main);
    B.px(shX, y - 18, '#fef08a');

    // Arma hacia el centro
    const armX = x + facing * 8;
    const armY = y - 22;
    if (weaponType === 'sword') {
      B.line(armX, armY, armX + facing * 17, armY - 9, '#e2e8f0');
      B.line(armX, armY + 1, armX + facing * 16, armY - 8, '#94a3b8');
      B.rect(armX - 1, armY - 2, 3, 5, '#f59e0b');
    } else {
      // Maza de púas
      B.line(armX, armY + 1, armX + facing * 15, armY - 8, '#78350f');
      B.circle(armX + facing * 16, armY - 9, 4, '#64748b');
      B.px(armX + facing * 16, armY - 13, '#f8fafc');
      B.px(armX + facing * 20, armY - 9, '#f8fafc');
      B.px(armX + facing * 16, armY - 5, '#f8fafc');
    }
  }

  root.PortadasPixel.register('Gladiadores', function (ctx, w, h, t, B) {
    const arenaTop = Math.round(h * 0.62);

    // 1. Cielo atardecer imperial
    B.sky('portada_gladiadores', arenaTop, [
      '#1e3a8a', '#3b82f6', '#d97706', '#f59e0b', '#fde68a'
    ]);

    // Sol cálido
    B.circle(w - 42, 24, 14, '#fef08a', 0.25);
    B.circle(w - 42, 24, 8, '#fffbeb');

    // 2. Arquitectura del Coliseo Romano con arcos en dos niveles
    B.rect(0, 28, w, arenaTop - 28, '#cbb089');
    B.hline(0, 28, w, '#f7ead4');
    B.hline(0, 50, w, '#785a3d');
    B.hline(0, 74, w, '#785a3d');
    for (let ax = 8; ax < w - 8; ax += 22) {
      // Arcos superiores
      B.rect(ax, 34, 12, 15, '#291d14');
      B.rect(ax + 2, 32, 8, 3, '#291d14');
      // Gradas con público animado
      B.rect(ax, 54, 14, 18, '#4a3828');
      for (let px = 0; px < 12; px += 4) {
        const hop = Math.sin(t * 7 + ax + px) > 0.35 ? -1 : 0;
        const c = ['#ef4444', '#facc15', '#f8fafc', '#3b82f6'][(ax + px) % 4];
        B.rect(ax + 1 + px, 60 + hop, 2, 3, c);
        B.rect(ax + 2 + px, 66, 2, 3, '#e2e8f0');
      }
    }

    // Palco Imperial SPQR central
    const px = Math.round(w / 2);
    B.rect(px - 22, 26, 44, 34, '#7f1d1d');
    B.hline(px - 23, 26, 46, '#eab308');
    B.hline(px - 22, 59, 44, '#eab308');
    B.rect(px - 16, 32, 32, 9, '#450a0a');
    B.hline(px - 12, 36, 24, '#fde047');

    // Muro podium + estandartes ondeantes
    B.rect(0, arenaTop - 16, w, 16, '#785a3d');
    B.hline(0, arenaTop - 16, w, '#edd9b9');
    [34, 72, w - 76, w - 38].forEach((bx, i) => {
      const wv = Math.round(Math.sin(t * 4 + i) * 1);
      const col = i < 2 ? '#991b1b' : '#1e3a8a';
      B.rect(bx + wv, arenaTop - 14, 12, 16, col);
      B.hline(bx + wv, arenaTop - 14, 12, '#eab308');
      B.rect(bx + 3 + wv, arenaTop + 2, 6, 3, col);
    });

    // 3. Suelo de arena dorada
    B.rect(0, arenaTop, w, h - arenaTop, '#e8b263');
    B.rect(0, arenaTop + 16, w, h - arenaTop - 16, '#d99848');
    B.ellipse(px, arenaTop + 26, 98, 16, '#b8732d', 0.35);

    // Braseros con fuego pixel-art en los lados
    drawBrazier(B, 22, arenaTop - 4, t);
    drawBrazier(B, w - 22, arenaTop - 4, t + 1.3);

    // 4. Duelo animado de 2 gladiadores + chispas de choque
    const cycle = (t * 1.45) % 1;
    const lunge = cycle < 0.25 ? Math.sin((cycle / 0.25) * Math.PI) * 14 : 0;

    drawGladiator(B, px - 36, arenaTop + 26, 1, {
      main: '#dc2626', light: '#f87171', dark: '#7f1d1d', armor: '#d97706', armorLight: '#fbbf24'
    }, 'sword', lunge, t);

    drawGladiator(B, px + 36, arenaTop + 26, -1, {
      main: '#2563eb', light: '#60a5fa', dark: '#1e3a8a', armor: '#94a3b8', armorLight: '#e2e8f0'
    }, 'mace', lunge, t);

    // Destello de choque de armas en el punto máximo
    if (lunge > 8) {
      const cy = arenaTop + 1;
      B.circle(px, cy, 8, '#fde047', 0.45);
      B.star(px, cy, '#ffffff', true);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + t * 5;
        const r = 6 + (lunge - 8) * 2.2;
        B.px(px + Math.cos(ang) * r, cy + Math.sin(ang) * r, i % 2 === 0 ? '#fef08a' : '#f97316');
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
