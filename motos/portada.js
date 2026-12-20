/**
 * motos/portada.js
 * Portada fotorrealista HD animada estilo MotoGP para Moto GP Matemático (240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    bg:    'motos/assets/bg/hero_grid.jpg',
    b1:    'motos/assets/bikes/superbike_1.png',
    h1:    'motos/assets/helmets/aero_1.png',
    b2:    'motos/assets/bikes/cyber_2.png',
    h2:    'motos/assets/helmets/bolt_2.png',
    b3:    'motos/assets/bikes/turbo_3.png',
    h3:    'motos/assets/helmets/crown_3.png'
  };

  Object.entries(SOURCES).forEach(([k, src]) => {
    const im = new Image();
    im.src = src;
    imgs[k] = im;
  });

  function ready(k) {
    const im = imgs[k];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  function drawCoverBike(ctx, cx, cy, scale, bikeKey, helmKey, helmAnchor, pitch, t, flameColor) {
    const bike = ready(bikeKey);
    const helm = ready(helmKey);
    if (!bike) return;

    const bw = 360 * scale;
    const bh = 240 * scale;
    const bob = Math.sin(t * 18 + cx) * 0.7;

    ctx.save();
    ctx.translate(cx, cy + bob);

    // Sombra realista sobre el asfalto
    const sg = ctx.createRadialGradient(0, bh * 0.43, 2, 0, bh * 0.43, bw * 0.42);
    sg.addColorStop(0, 'rgba(4, 8, 16, 0.78)');
    sg.addColorStop(0.65, 'rgba(4, 8, 16, 0.35)');
    sg.addColorStop(1, 'rgba(4, 8, 16, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, bh * 0.43, bw * 0.44, Math.max(3, bh * 0.065), 0, 0, Math.PI * 2);
    ctx.fill();

    // Pivote de inclinación / aceleración
    ctx.rotate(pitch);

    // Llama de escape titanio
    const fl = (12 + Math.sin(t * 42 + cx) * 4) * scale * 2.1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ex = -bw * 0.34;
    const ey = bh * 0.02;
    const fg = ctx.createRadialGradient(ex - fl * 0.3, ey, 0.5, ex - fl * 0.4, ey, fl);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.32, '#7dd3fc');
    fg.addColorStop(0.7, flameColor || 'rgba(249, 115, 22, 0.85)');
    fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(ex - fl * 0.4, ey, fl * 0.7, Math.max(2, 5.5 * scale * 1.8), -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Foto de estudio HD de la moto
    ctx.drawImage(bike, -bw * 0.5, -bh * 0.5, bw, bh);

    // Casco MotoGP personalizado
    if (helm && helmAnchor) {
      const hx = (helmAnchor.x - 180) * scale;
      const hy = (helmAnchor.y - 120) * scale;
      const hs = helmAnchor.size * scale;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate((helmAnchor.rotDeg * Math.PI) / 180);
      ctx.drawImage(helm, -hs * 0.5, -hs * 0.5, hs, hs);
      ctx.restore();
    }

    ctx.restore();
  }

  root.PortadasPixel.register('motos', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Fondo fotorrealista de recta de salida MotoGP al atardecer
    const bg = ready('bg');
    if (bg) {
      const sc = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * sc;
      const dh = bg.naturalHeight * sc;
      ctx.drawImage(bg, (w - dw) * 0.5, (h - dh) * 0.55, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#1e293b');
      g.addColorStop(0.55, '#c2410c');
      g.addColorStop(1, '#111827');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // Pulso de luces del semáforo de salida y focos del estadio
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lightPulse = 0.25 + 0.18 * Math.sin(t * 4.5);
    const gantryGlow = ctx.createRadialGradient(w * 0.56, h * 0.34, 2, w * 0.56, h * 0.34, 28);
    gantryGlow.addColorStop(0, `rgba(239, 68, 68, ${(lightPulse + 0.2).toFixed(2)})`);
    gantryGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = gantryGlow;
    ctx.beginPath();
    ctx.arc(w * 0.56, h * 0.34, 28, 0, Math.PI * 2);
    ctx.fill();

    // Estelas cinematográficas de alta velocidad
    for (let i = 0; i < 8; i++) {
      const p = (t * 2.2 + i * 0.14) % 1;
      const sx = w - p * (w + 60);
      const sy = h * 0.62 + (i % 4) * 14;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.32)' : 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(sx, sy, 28 + (i % 3) * 14, 1.3);
    }
    ctx.restore();

    // 2. Tres motos fotorrealistas HD adelantándose sobre el asfalto
    const sway = Math.sin(t * 2.1);

    // Moto verde al fondo izquierdo
    drawCoverBike(
      ctx,
      w * 0.28 + Math.cos(t * 1.7) * 7,
      h * 0.66,
      0.21,
      'b3', 'h3',
      { x: 208, y: 43, size: 68, rotDeg: 12 },
      -0.04 - sway * 0.02,
      t + 1.1,
      'rgba(74, 222, 128, 0.8)'
    );

    // Ciber Moto azul en segundo plano derecho
    drawCoverBike(
      ctx,
      w * 0.72 + Math.sin(t * 2.0) * 8,
      h * 0.72,
      0.26,
      'b2', 'h2',
      { x: 222, y: 50, size: 72, rotDeg: 16 },
      -0.06 + sway * 0.02,
      t + 0.4,
      'rgba(56, 189, 248, 0.85)'
    );

    // Superbike GP roja en primer plano haciendo caballito de aceleración
    drawCoverBike(
      ctx,
      w * 0.46 + Math.sin(t * 2.3) * 11,
      h * 0.80,
      0.34,
      'b1', 'h1',
      { x: 222, y: 52, size: 72, rotDeg: 14 },
      -0.11 - Math.sin(t * 4.2) * 0.02,
      t,
      'rgba(249, 115, 22, 0.9)'
    );

    // Viñeta deportiva sutil
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(4, 8, 16, 0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
