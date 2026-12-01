/**
 * heromath_mazmorra/portada.js
 * Portada Pixel Art 16-bit animada para HeroMath: La Mazmorra Matemática (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawWallTorch(B, x, y, t) {
    const fl = Math.sin(t * 14 + x) * 1.5;
    B.circle(x, y - 4, 22 + Math.round(fl), '#f59e0b', 0.14);
    B.circle(x, y - 4, 12, '#fb923c', 0.2);
    B.rect(x - 1, y, 3, 9, '#78350f');
    B.rect(x - 2, y - 1, 5, 2, '#94a3b8');
    B.circle(x, y - 4, 3, '#ea580c');
    B.rect(x - 1 + Math.round(fl * 0.4), y - 8, 3, 4, '#facc15');
    B.px(x + Math.round(fl * 0.5), y - 9, '#ffffff');
  }

  root.PortadasPixel.register('heromath_mazmorra', function (ctx, w, h, t, B) {
    const floorY = Math.round(h * 0.62);

    // 1. Muro de piedra de mazmorra con sillares 16-bit
    B.rect(0, 0, w, floorY, '#1c1917');
    for (let row = 0; row < floorY; row += 12) {
      const shift = (row / 12) % 2 === 0 ? 0 : 12;
      for (let col = -12; col < w; col += 24) {
        const bx = col + shift;
        const shade = ((row + col) % 36 === 0) ? '#332d29' : '#292524';
        B.rect(bx + 1, row + 1, 22, 10, shade);
        B.hline(bx + 1, row + 1, 22, '#44403c');
      }
    }

    // Gran arco de mazmorra central con reja de hierro
    const cx = Math.round(w * 0.5);
    B.rect(cx - 28, 20, 56, floorY - 20, '#09090b');
    B.circle(cx, 32, 28, '#09090b');
    B.rect(cx - 32, 20, 5, floorY - 20, '#57534e');
    B.rect(cx + 27, 20, 5, floorY - 20, '#57534e');
    // Barrotes de hierro
    for (let gx = cx - 22; gx <= cx + 22; gx += 9) {
      B.vline(gx, 14, floorY - 14, '#3f3f46');
    }

    // Antorchas en las paredes con luz pulsante
    drawWallTorch(B, 34, 42, t);
    drawWallTorch(B, w - 34, 42, t + 1.6);

    // 2. Tablero estilo HeroQuest en perspectiva
    B.rect(0, floorY, w, h - floorY, '#262220');
    const tileRows = 5;
    for (let r = 0; r < tileRows; r++) {
      const y0 = floorY + Math.round((r / tileRows) * (h - floorY));
      const y1 = floorY + Math.round(((r + 1) / tileRows) * (h - floorY));
      const cols = 8;
      for (let c = 0; c < cols; c++) {
        const x0 = Math.round((c / cols) * w);
        const x1 = Math.round(((c + 1) / cols) * w);
        const isLight = (r + c) % 2 === 0;
        B.rect(x0, y0, x1 - x0, y1 - y0, isLight ? '#44403c' : '#292524');
        B.hline(x0, y0, x1 - x0, '#57534e', 0.45);
      }
    }

    // 3. Cofre del tesoro dorado con destellos en el centro-fondo
    const chX = cx;
    const chY = floorY + 2;
    B.ellipse(chX, chY + 9, 13, 3, '#000000', 0.5);
    B.rect(chX - 11, chY - 5, 22, 13, '#78350f');
    B.rect(chX - 11, chY - 7, 22, 4, '#b45309');
    B.rect(chX - 11, chY - 2, 22, 2, '#f59e0b');
    B.vline(chX - 8, chY - 7, 15, '#f59e0b');
    B.vline(chX + 7, chY - 7, 15, '#f59e0b');
    B.rect(chX - 2, chY - 3, 4, 5, '#fde047');
    // Chispas doradas sobre el cofre
    for (let i = 0; i < 4; i++) {
      const sy = chY - 12 - ((Math.floor(t * 14) + i * 5) % 14);
      const sx = chX - 8 + i * 5;
      B.star(sx, sy, '#fde047', i % 2 === 0, 0.85);
    }

    // 4. Héroe Caballero (izquierda) avanzando con espada rúnica
    const hx = 62;
    const hy = floorY + 28 + Math.round(Math.sin(t * 4.5) * 1.2);
    B.ellipse(hx, floorY + 32, 11, 3, '#000000', 0.45);
    // Capa azul real
    B.rect(hx - 10, hy - 22, 7, 16, '#1e3a8a');
    B.rect(hx - 9, hy - 21, 5, 14, '#2563eb');
    // Piernas y armadura
    B.rect(hx - 4, hy - 9, 3, 9, '#64748b');
    B.rect(hx + 2, hy - 9, 3, 9, '#64748b');
    B.rect(hx - 6, hy - 22, 13, 14, '#94a3b8');
    B.rect(hx - 5, hy - 21, 6, 10, '#e2e8f0');
    B.rect(hx - 2, hy - 21, 5, 12, '#2563eb');
    // Yelmo con penacho dorado
    B.rect(hx - 5, hy - 32, 11, 10, '#cbd5e1');
    B.hline(hx - 3, hy - 27, 7, '#0f172a');
    B.rect(hx - 2, hy - 36, 5, 4, '#f59e0b');
    // Espada brillante
    B.rect(hx + 8, hy - 27, 3, 14, '#e2e8f0');
    B.px(hx + 9, hy - 28, '#38bdf8');
    B.rect(hx + 6, hy - 14, 7, 2, '#f59e0b');

    // 5. Monstruo Guardián de la Mazmorra (derecha) con ojos brillantes
    const mx = w - 62;
    const my = floorY + 26 + Math.round(Math.sin(t * 5.2 + 1) * 1.6);
    B.ellipse(mx, floorY + 31, 12, 3, '#000000', 0.45);
    // Cuerpo de Orco/Goblin acorazado
    B.rect(mx - 5, my - 9, 4, 9, '#14532d');
    B.rect(mx + 2, my - 9, 4, 9, '#14532d');
    B.rect(mx - 8, my - 23, 17, 15, '#7f1d1d');
    B.rect(mx - 6, my - 21, 13, 10, '#991b1b');
    // Cabeza verde con cuernos y ojos rojos
    B.rect(mx - 6, my - 33, 13, 10, '#16a34a');
    B.rect(mx - 5, my - 32, 11, 4, '#22c55e');
    B.rect(mx - 9, my - 35, 3, 4, '#f1f5f9');
    B.rect(mx + 7, my - 35, 3, 4, '#f1f5f9');
    B.rect(mx - 4, my - 29, 3, 2, '#fde047');
    B.rect(mx + 2, my - 29, 3, 2, '#fde047');
    B.px(mx - 3, my - 29, '#ef4444');
    B.px(mx + 3, my - 29, '#ef4444');
    // Hacha pixel-art
    B.vline(mx - 12, my - 31, 20, '#78350f');
    B.rect(mx - 17, my - 30, 6, 8, '#cbd5e1');
    B.vline(mx - 17, my - 29, 6, '#f8fafc');
  });
})(typeof window !== 'undefined' ? window : globalThis);
