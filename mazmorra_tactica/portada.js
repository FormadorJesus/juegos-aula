/**
 * mazmorra_tactica/portada.js
 * Portada Pixel Art 16-bit animada para Mazmorra Táctica d20 (240×150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  root.PortadasPixel.register('mazmorra_tactica', function (ctx, w, h, t, B) {
    // 1. Fondo de cámara de mazmorra con muros 2.5D arriba
    B.rect(0, 0, w, h, '#101320');
    // Sillares del muro norte
    B.rect(0, 0, w, 46, '#23293d');
    B.rect(0, 44, w, 3, '#586384');
    for (let row = 0; row < 3; row++) {
      const y = 8 + row * 12;
      B.hline(0, y, w, '#121521', 1);
      const off = (row % 2) * 14;
      for (let x = off; x < w; x += 28) {
        B.rect(x, y, 1, 12, '#121521');
      }
    }

    // 2. Cuadrícula táctica de losas de piedra
    const tile = 20;
    const startY = 48;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 12; c++) {
        const tx = c * tile;
        const ty = startY + r * tile;
        B.rect(tx, ty, tile, tile, '#161a28');
        B.rect(tx + 1, ty + 1, tile - 2, tile - 2, (r + c) % 2 === 0 ? '#2b3246' : '#252b3d');
        B.hline(tx + 1, ty + 1, tile - 2, '#3a435d', 0.8);
      }
    }

    // 3. Zona de alcance de movimiento iluminada alrededor del Guerrero activo
    const pulse = 0.24 + 0.1 * Math.sin(t * 4);
    const moveTiles = [[2,1],[3,1],[4,1],[2,2],[4,2],[2,3],[3,3],[4,3],[5,2]];
    moveTiles.forEach(([c, r]) => {
      B.rect(c * tile + 1, startY + r * tile + 1, tile - 2, tile - 2, '#38bdf8', pulse);
    });

    // 4. Recuadro dorado iluminado del personaje activo (c=3, r=2)
    const ax = 3 * tile, ay = startY + 2 * tile;
    B.rect(ax + 1, ay + 1, tile - 2, tile - 2, '#fde047', 0.25);
    B.rect(ax, ay, tile, 2, '#fde047');
    B.rect(ax, ay + tile - 2, tile, 2, '#fde047');
    B.rect(ax, ay, 2, tile, '#fde047');
    B.rect(ax + tile - 2, ay, 2, tile, '#fde047');

    // 5. Rayo de Línea de Visión verde hacia el Esqueleto enemigo (c=9, r=2)
    const ex = 9 * tile + 10, ey = startY + 2 * tile + 10;
    for (let i = 0; i < 16; i++) {
      const f = i / 15;
      const lx = Math.round(ax + 10 + (ex - (ax + 10)) * f);
      const ly = Math.round(ay + 10 + (ey - (ay + 10)) * f);
      if (i % 2 === 0) B.rect(lx - 1, ly - 1, 3, 2, '#4ade80', 0.9);
    }

    // 6. Dos antorchas encendidas en el muro con halo cálido animado
    const flick = Math.floor(t * 9) % 2;
    [48, 192].forEach((tx) => {
      B.circle(tx, 26, 22 + flick * 2, '#f59e0b', 0.18);
      B.rect(tx - 2, 24, 4, 11, '#542c11');
      B.rect(tx - 3, 18 - flick, 6, 7 + flick, '#f97316');
      B.rect(tx - 2, 16 - flick, 4, 5, '#fde047');
      B.px(tx, 14 - flick, '#ffffff');
    });

    // 7. Cofre del tesoro en (c=6, r=0)
    const cx = 6 * tile + 3, cy = startY + 4;
    B.rect(cx, cy, 14, 11, '#110c1a');
    B.rect(cx + 1, cy + 1, 12, 9, '#8a4f21');
    B.rect(cx + 1, cy + 1, 12, 3, '#c27b3c');
    B.rect(cx + 6, cy + 4, 2, 4, '#f5c236');

    // 8. Guerrero (activo, rojo/acero) en (c=3, r=2)
    const bob = Math.floor(t * 5) % 2;
    B.rect(ax + 5, ay + 2 + bob, 10, 6, '#cbd5e1'); // yelmo
    B.rect(ax + 7, ay + bob, 6, 2, '#ef4444');      // penacho
    B.rect(ax + 5, ay + 8 + bob, 10, 7, '#dc2626'); // coraza
    B.rect(ax + 2, ay + 8 + bob, 4, 7, '#f5c236');  // escudo
    B.rect(ax + 15, ay + 3 + bob, 2, 10, '#f1f5f9');// espada

    // 9. Mago aliado (azul) en (c=2, r=3)
    const mx = 2 * tile, my = startY + 3 * tile;
    B.rect(mx + 6, my + 1 + bob, 8, 5, '#2563eb');
    B.rect(mx + 4, my + 5 + bob, 12, 2, '#f5c236');
    B.rect(mx + 6, my + 7 + bob, 8, 9, '#1d4ed8');
    B.rect(mx + 15, my + 4 + bob, 2, 12, '#8a4f21');
    B.rect(mx + 14, my + 2 + bob, 4, 3, flick ? '#38bdf8' : '#e0faff');

    // 10. Esqueleto + Ogro 2x2 enemigos a la derecha
    B.rect(ex - 5, ey - 8 + bob, 10, 6, '#e2e8f0');
    B.px(ex - 2, ey - 5 + bob, '#ef4444');
    B.px(ex + 2, ey - 5 + bob, '#ef4444');
    B.rect(ex - 4, ey - 1 + bob, 8, 8, '#cbd5e1');
    B.rect(ex - 9, ey - 4 + bob, 2, 9, '#94a3b8');

    // Ogro jefe en la esquina inferior derecha
    const ox = 10 * tile, oy = startY + 3 * tile - 6;
    B.rect(ox + 2, oy + bob, 18, 16, '#70624f');
    B.rect(ox + 4, oy + 2 + bob, 14, 6, '#9c8b73');
    B.px(ox + 7, oy + 4 + bob, '#ef4444');
    B.px(ox + 13, oy + 4 + bob, '#ef4444');
    B.rect(ox + 20, oy - 4 + bob, 5, 18, '#8a4f21');

    // 11. Mini barra de iniciativa en la parte superior
    B.rect(4, 4, 88, 12, '#0c0e16', 0.85);
    B.rect(6, 6, 16, 8, '#dc2626');
    B.rect(24, 6, 16, 8, '#2563eb');
    B.rect(42, 6, 16, 8, '#22c55e');
    B.rect(60, 6, 16, 8, '#991b1b');
    B.rect(6, 5, 16, 1, '#fde047');
  });
})(typeof window !== 'undefined' ? window : globalThis);
