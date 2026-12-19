/**
 * duelo_oeste/portada.js
 * Portada Cinematográfica Película del Oeste (240x150) con Calle Mayor HD,
 * Sheriff Clara (mujer) vs Forajido Jack (hombre) con sombreros y revólveres HD.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    bg:  'duelo_oeste/assets/bg/pueblo_oeste.jpg',
    f1:  'duelo_oeste/assets/outfits/chaleco_f.png',
    h1:  'duelo_oeste/assets/hats/sheriff.png',
    w1:  'duelo_oeste/assets/weapons/plata.png',
    m2:  'duelo_oeste/assets/outfits/poncho_m.png',
    h2:  'duelo_oeste/assets/hats/vaquero.png',
    w2:  'duelo_oeste/assets/weapons/oro.png'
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

  function drawCoverFighter(ctx, cx, groundY, facing, bodyKey, hatKey, weapKey, bob) {
    const body = ready(bodyKey);
    const hat = ready(hatKey);
    const weap = ready(weapKey);
    if (!body) return;

    const size = 78;
    const sc = size / 256;

    ctx.fillStyle = 'rgba(24, 12, 4, 0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY, 20, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, groundY + bob);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.scale(sc, sc);
    ctx.translate(-118, -244);

    ctx.drawImage(body, 0, 0, 256, 256);
    if (weap) ctx.drawImage(weap, 171, 55, 62, 42);
    if (hat) ctx.drawImage(hat, 63, -5, 74, 74);
    ctx.restore();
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

    const sg = ctx.createLinearGradient(w * 0.85, 0, w * 0.2, h);
    sg.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
    sg.addColorStop(1, 'rgba(20, 10, 4, 0.35)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    const groundY = Math.round(h * 0.88);
    const twX = ((t * 26) % (w + 30)) - 15;
    const twY = groundY - 4 - Math.abs(Math.sin(t * 5.2)) * 5;
    ctx.fillStyle = 'rgba(72, 42, 18, 0.85)';
    ctx.beginPath();
    ctx.arc(twX, twY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    const phase = t % 2.6;
    const p1Shoot = phase > 0.65 && phase < 1.3;
    const p2Shoot = phase > 1.8 && phase < 2.45;
    const bob1 = Math.sin(t * 4.2) * 1.1;
    const bob2 = Math.sin(t * 4.2 + 1.8) * 1.1;

    drawCoverFighter(ctx, 48, groundY, 1, 'f1', 'h1', 'w1', bob1);
    drawCoverFighter(ctx, w - 48, groundY, -1, 'm2', 'h2', 'w2', bob2);

    const my = groundY - 52;
    if (p1Shoot) {
      const prog = (phase - 0.65) / 0.65;
      if (prog < 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(84, my, 1, 84, my, 14);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.5, 'rgba(253, 224, 71, 0.85)');
        fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(84, my, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const bx = 84 + prog * (w - 168);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.fillRect(bx - 18, my - 1.2, 18, 2.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 2, my - 1.5, 5, 3);
    }
    if (p2Shoot) {
      const prog = (phase - 1.8) / 0.65;
      if (prog < 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(w - 84, my, 1, w - 84, my, 14);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.5, 'rgba(253, 224, 71, 0.85)');
        fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(w - 84, my, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const bx = (w - 84) - prog * (w - 168);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.fillRect(bx, my - 1.2, 18, 2.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 3, my - 1.5, 5, 3);
    }

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
