/**
 * duelo_oeste/portada.js
 * Portada Cinematográfica Película del Oeste (240x150) con Calle Mayor HD y Pistoleros.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    bg: 'duelo_oeste/assets/bg/pueblo_oeste.jpg',
    f1: 'duelo_oeste/assets/outfits/chaleco_f.png',
    f2: 'duelo_oeste/assets/outfits/poncho_f.png'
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

  root.PortadasPixel.register('duelo_oeste', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    const bg = ready('bg');
    if (bg) {
      const sc = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * sc;
      const dh = bg.naturalHeight * sc;
      ctx.drawImage(bg, (w - dw) / 2, (h - dh) * 0.62, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#7c2d12');
      g.addColorStop(0.6, '#d97706');
      g.addColorStop(1, '#92400e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // Haces de sol dorado Spaghetti Western + viñeta
    const sg = ctx.createLinearGradient(w * 0.85, 0, w * 0.2, h);
    sg.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
    sg.addColorStop(1, 'rgba(20, 10, 4, 0.35)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    // Planta rodadora cruzando la calle polvorienta
    const groundY = Math.round(h * 0.86);
    const twX = ((t * 26) % (w + 30)) - 15;
    const twY = groundY - 4 - Math.abs(Math.sin(t * 5.2)) * 5;
    ctx.fillStyle = 'rgba(72, 42, 18, 0.85)';
    ctx.beginPath();
    ctx.arc(twX, twY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Ciclo de duelo con desenfunde y bala dorada
    const phase = t % 2.6;
    const p1Shoot = phase > 0.65 && phase < 1.3;
    const p2Shoot = phase > 1.8 && phase < 2.45;
    const bob1 = Math.sin(t * 4.2) * 1.1;
    const bob2 = Math.sin(t * 4.2 + 1.8) * 1.1;

    // Sombras en el polvo
    ctx.fillStyle = 'rgba(28, 14, 4, 0.5)';
    ctx.beginPath();
    ctx.ellipse(54, groundY, 20, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(w - 54, groundY, 20, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const f1 = ready('f1');
    const f2 = ready('f2');
    if (f1) {
      ctx.drawImage(f1, 16, groundY - 76 + bob1, 78, 78);
    }
    if (f2) {
      ctx.save();
      ctx.translate(w - 16, groundY - 76 + bob2);
      ctx.scale(-1, 1);
      ctx.drawImage(f2, 0, 0, 78, 78);
      ctx.restore();
    }

    // Destello y bala trazadora dorada
    if (p1Shoot) {
      const prog = (phase - 0.65) / 0.65;
      const my = groundY - 46;
      if (prog < 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(84, my, 1, 84, my, 14);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.5, 'rgba(253, 224, 71, 0.8)');
        fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(84, my, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const bx = 84 + prog * (w - 168);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.fillRect(bx - 18, my - 1.2, 18, 2.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 2, my - 1.5, 5, 3);
    }
    if (p2Shoot) {
      const prog = (phase - 1.8) / 0.65;
      const my = groundY - 46;
      if (prog < 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(w - 84, my, 1, w - 84, my, 14);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.5, 'rgba(253, 224, 71, 0.8)');
        fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(w - 84, my, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const bx = (w - 84) - prog * (w - 168);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.fillRect(bx, my - 1.2, 18, 2.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 3, my - 1.5, 5, 3);
    }

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
