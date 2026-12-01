/**
 * funciones/portada.js
 * Portada Pixel Art 16-bit animada para Misión Dominio: Navegación Cósmica (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  root.PortadasPixel.register('funciones', function (ctx, w, h, t, B) {
    // 1. Cielo espacial profundo con nebulosa cian-azul
    B.sky('portada_funciones', h, [
      '#030917', '#081833', '#0e284d', '#091b36', '#040a17'
    ]);

    // Estrellas parpadeantes
    for (let i = 0; i < 45; i++) {
      const sx = Math.round(B.hash(i * 13) * w);
      const sy = Math.round(B.hash(i * 29) * h);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + i));
      B.star(sx, sy, i % 4 === 0 ? '#7dd3fc' : '#f8fafc', i % 9 === 0, tw);
    }

    // 2. Ejes de coordenadas cartesianas pixel-art
    const axisY = Math.round(h * 0.56);
    const axisX = Math.round(w * 0.5);
    B.hline(12, axisY, w - 24, '#38bdf8', 0.42);
    B.vline(axisX, 12, h - 24, '#38bdf8', 0.32);
    for (let x = 24; x < w - 20; x += 16) {
      B.vline(x, axisY - 2, 5, '#7dd3fc', 0.55);
    }

    // 3. Brecha segura (punto fuera del dominio: asíntota vertical x = breachX)
    const breachX = Math.round(w * 0.64);
    const pulse = 0.35 + 0.35 * Math.sin(t * 5);
    B.rect(breachX - 9, 8, 18, h - 16, '#10b981', 0.14 + pulse * 0.12);
    for (let y = 10; y < h - 10; y += 6) {
      B.rect(breachX, y, 2, 3, '#34d399', 0.85);
    }
    // Círculo hueco indicando discontinuidad en el eje X
    B.circle(breachX, axisY, 5, '#34d399');
    B.circle(breachX, axisY, 3, '#061529');

    // 4. Barrera de función racional (onda magenta peligrosa con asíntota en breachX)
    for (let x = 14; x < w - 14; x += 2) {
      const dist = x - breachX;
      if (Math.abs(dist) < 9) continue; // Brecha fuera del dominio
      const val = (260 / dist) + Math.sin(x * 0.08 - t * 3.5) * 4;
      const py = Math.round(axisY - val);
      if (py >= 6 && py <= h - 10) {
        // Resplandor neón magenta
        B.rect(x - 1, py - 2, 4, 5, '#ec4899', 0.35);
        B.rect(x, py - 1, 2, 3, '#f43f5e');
        B.px(x, py, '#fbcfe8');
      }
    }

    // 5. Nave / OVNI 16-bit alineándose y cruzando la brecha segura
    const cycle = (t * 0.45) % 1;
    let shipX, shipY;
    if (cycle < 0.55) {
      // Se acerca horizontalmente a la brecha
      const p = cycle / 0.55;
      shipX = Math.round(34 + p * (breachX - 34));
      shipY = Math.round(h * 0.78 + Math.sin(t * 6) * 2);
    } else {
      // Atraviesa la brecha verticalmente en salto seguro
      const p = (cycle - 0.55) / 0.45;
      shipX = breachX;
      shipY = Math.round(h * 0.78 - p * (h * 0.68));
      // Estela de propulsión esmeralda
      for (let k = 1; k <= 5; k++) {
        B.rect(shipX - 3, shipY + 6 + k * 4, 6, 3, '#34d399', 0.8 - k * 0.14);
      }
    }

    // Dibujo de la nave/OVNI 16-bit
    B.ellipse(shipX, shipY + 2, 13, 4, '#0ea5e9', 0.35);
    B.rect(shipX - 11, shipY - 1, 22, 4, '#64748b');
    B.rect(shipX - 9, shipY - 2, 18, 3, '#cbd5e1');
    B.rect(shipX - 5, shipY - 6, 10, 5, '#0284c7');
    B.rect(shipX - 4, shipY - 5, 8, 3, '#7dd3fc');
    B.hline(shipX - 3, shipY - 5, 4, '#ffffff');
    // Luces perimetrales alternas
    const blink = Math.floor(t * 8) % 2;
    B.px(shipX - 8, shipY, blink ? '#fde047' : '#34d399');
    B.px(shipX, shipY + 1, blink ? '#34d399' : '#fde047');
    B.px(shipX + 8, shipY, blink ? '#fde047' : '#34d399');
  });
})(typeof window !== 'undefined' ? window : globalThis);
