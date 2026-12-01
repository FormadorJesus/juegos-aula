/**
 * radar/portada.js
 * Portada Pixel Art 16-bit animada para Operación Radar Subterráneo (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawMiner(B, cx, y, helmetColor, t) {
    const dig = Math.round(Math.sin(t * 10 + cx) * 1);
    // Cuerpo y mono minero
    B.rect(cx - 4, y - 9, 9, 9, '#334155');
    B.rect(cx - 3, y - 8, 7, 5, '#475569');
    // Cabeza y casco con linterna
    B.rect(cx - 3, y - 15, 7, 6, '#e0a97c');
    B.rect(cx - 4, y - 17, 9, 3, helmetColor);
    B.rect(cx - 1, y - 17, 3, 2, '#fef08a');
    // Haz de luz de la linterna
    B.rect(cx + 3, y - 17, 10, 4, '#fef08a', 0.25);
    // Pico / taladro
    B.vline(cx + 6, y - 10 + dig, 9, '#94a3b8');
    B.hline(cx + 4, y - 10 + dig, 5, '#e2e8f0');
  }

  root.PortadasPixel.register('radar', function (ctx, w, h, t, B) {
    const surfaceY = 30;

    // 1. Cielo nocturno sobre la superficie minera
    B.sky('portada_radar', surfaceY, ['#07111e', '#11223a', '#1e3a5f']);
    for (let i = 0; i < 16; i++) {
      B.px(Math.round(B.hash(i * 19) * w), Math.round(B.hash(i * 31) * (surfaceY - 6)), '#bae6fd', 0.7);
    }

    // Estación de radar en la superficie
    const rx = Math.round(w * 0.5);
    B.rect(0, surfaceY - 3, w, 4, '#365314');
    B.rect(rx - 10, surfaceY - 9, 20, 7, '#334155');
    B.hline(rx - 10, surfaceY - 9, 20, '#94a3b8');
    // Antena parabólica giratoria
    B.vline(rx, surfaceY - 17, 8, '#cbd5e1');
    const dishTilt = Math.round(Math.sin(t * 2.5) * 3);
    B.hline(rx - 7 + dishTilt, surfaceY - 18, 14, '#e2e8f0');
    B.px(rx + dishTilt, surfaceY - 20, Math.sin(t * 8) > 0 ? '#34d399' : '#fde047');

    // 2. Estratos geológicos subterráneos pixel-art
    B.rect(0, surfaceY, w, 26, '#5c3a21');
    B.rect(0, surfaceY + 26, w, 34, '#3f2a1d');
    B.rect(0, surfaceY + 60, w, 34, '#292524');
    B.rect(0, surfaceY + 94, w, h - surfaceY - 94, '#1c1917');
    // Textura de rocas y vetas
    for (let i = 0; i < 36; i++) {
      const gx = Math.round(B.hash(i * 23) * w);
      const gy = surfaceY + 4 + Math.round(B.hash(i * 41) * (h - surfaceY - 10));
      B.rect(gx, gy, 4 + (i % 4), 2, i % 2 === 0 ? '#1c1917' : '#785a3d', 0.55);
    }

    // Cristales subterráneos brillantes
    const gems = [
      [26, 78, '#22d3ee'], [52, 108, '#34d399'],
      [w - 30, 82, '#fbbf24'], [w - 56, 114, '#38bdf8']
    ];
    gems.forEach(([gx, gy, col], idx) => {
      const glow = 0.4 + 0.4 * Math.sin(t * 4 + idx);
      B.circle(gx, gy, 6, col, glow * 0.35);
      B.rect(gx - 2, gy - 4, 4, 7, col);
      B.px(gx - 1, gy - 3, '#ffffff');
    });

    // 3. Galerías verticales excavadas con puntales de madera
    const shafts = [48, w - 48];
    shafts.forEach((sx, idx) => {
      const depth = 64 + Math.round(Math.sin(t * 1.4 + idx) * 6);
      B.rect(sx - 11, surfaceY, 22, depth, '#120f0d');
      B.vline(sx - 11, surfaceY, depth, '#78350f');
      B.vline(sx + 10, surfaceY, depth, '#78350f');
      for (let ty = surfaceY + 10; ty < surfaceY + depth; ty += 14) {
        B.hline(sx - 10, ty, 20, '#92400e');
      }
      drawMiner(B, sx, surfaceY + depth - 1, idx === 0 ? '#e11d48' : '#2563eb', t);
    });

    // 4. Cono de escáner radar geológico + ondas sonar hacia el cofre
    const chestY = h - 34;
    for (let dy = 0; dy < chestY - surfaceY; dy += 2) {
      const ratio = dy / (chestY - surfaceY);
      const halfW = Math.round(4 + ratio * 38);
      B.hline(rx - halfW, surfaceY + dy, halfW * 2, '#10b981', 0.12);
    }
    // Ondas sonar descendentes
    for (let i = 0; i < 3; i++) {
      const wave = ((t * 0.7 + i / 3) % 1);
      const wy = Math.round(surfaceY + 8 + wave * (chestY - surfaceY - 12));
      const ww = Math.round(8 + wave * 34);
      B.hline(rx - ww, wy, ww * 2, '#34d399', (1 - wave) * 0.85);
    }

    // 5. Cofre Faraónico Egipcio oculto brillando en la cámara profunda
    B.ellipse(rx, chestY + 2, 26, 12, '#090706');
    const aura = 0.28 + 0.22 * Math.sin(t * 5);
    B.circle(rx, chestY, 18, '#f59e0b', aura);
    B.rect(rx - 13, chestY - 6, 26, 13, '#d97706');
    B.rect(rx - 12, chestY - 8, 24, 4, '#facc15');
    B.hline(rx - 13, chestY - 2, 26, '#fef08a');
    B.rect(rx - 3, chestY - 4, 6, 6, '#38bdf8');
    B.px(rx - 1, chestY - 3, '#ffffff');
    // Destellos de señal compacta
    B.star(rx - 16, chestY - 9, '#fef08a', Math.sin(t * 6) > 0);
    B.star(rx + 16, chestY - 7, '#34d399', Math.cos(t * 6) > 0);

    // Regla lateral de cota (m)
    B.rect(6, surfaceY + 4, 6, h - surfaceY - 14, '#0f172a', 0.85);
    for (let ry = surfaceY + 8; ry < h - 14; ry += 10) {
      B.hline(7, ry, 4, ry > chestY - 10 ? '#34d399' : '#64748b');
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
