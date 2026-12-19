/**
 * Gladiadores/portada.js
 * Portada Cinematográfica Roma Épica Arenosa (240x150) con sprites HD reales del Coliseo.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    bg: 'Gladiadores/assets/bg/colosseum.jpg',
    a1: 'Gladiadores/assets/armors/bronze_p1.png',
    h1: 'Gladiadores/assets/helmets/murmillo_p1.png',
    w1: 'Gladiadores/assets/weapons/sword_p1.png',
    a2: 'Gladiadores/assets/armors/segmentata_f_p2.png',
    h2: 'Gladiadores/assets/helmets/thraex_p2.png',
    w2: 'Gladiadores/assets/weapons/mace_p2.png',
    brazier: 'Gladiadores/assets/props/brazier.png',
    banner1: 'Gladiadores/assets/props/banner_p1.png',
    banner2: 'Gladiadores/assets/props/banner_p2.png'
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

  function drawFighter(ctx, cx, groundY, facing, armorKey, helmKey, weapKey, weapDeg, lunge, t) {
    const arm = ready(armorKey);
    const helm = ready(helmKey);
    const weap = ready(weapKey);
    if (!arm) return;

    const bob = Math.sin(t * 4.5 + (facing > 0 ? 0 : 1.7)) * 1.4;
    const size = 78;
    const x = cx + lunge * facing;

    // Sombra cálida sobre la arena
    ctx.fillStyle = 'rgba(24, 12, 4, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x, groundY + 1, 21, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, groundY - size * 0.92 + bob);
    if (facing < 0) ctx.scale(-1, 1);

    // Escala relativa a 256×256
    const s = size / 256;
    ctx.scale(s, s);
    ctx.translate(-128, 0);

    // 1. Cuerpo y armadura
    ctx.drawImage(arm, 0, 0, 256, 256);

    // 2. Arma en puño derecho (70, 139)
    if (weap) {
      ctx.save();
      ctx.translate(70 + lunge * 1.1, 139 - lunge * 0.4);
      const deg = weapDeg + lunge * 2.2;
      ctx.rotate((deg * Math.PI) / 180);
      ctx.drawImage(weap, -110 * 0.22, -110 * 0.78, 110, 110);
      ctx.restore();
    }

    // 3. Casco romano
    if (helm) {
      ctx.drawImage(helm, 86, 4, 80, 80);
    }

    ctx.restore();
  }

  root.PortadasPixel.register('Gladiadores', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Panorama real del Coliseo bañado por el sol
    const bg = ready('bg');
    if (bg) {
      const scale = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * scale;
      const dh = bg.naturalHeight * scale;
      ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#451a03');
      g.addColorStop(0.55, '#b45309');
      g.addColorStop(1, '#d97706');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // Haces de sol dorado oblicuos y viñeta cinematográfica
    const sunGrad = ctx.createLinearGradient(w * 0.75, 0, w * 0.2, h);
    sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
    sunGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.06)');
    sunGrad.addColorStop(1, 'rgba(20, 10, 4, 0.35)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Estandartes SPQR ondeantes y braseros en los flancos
    const b1 = ready('banner1');
    const b2 = ready('banner2');
    const br = ready('brazier');
    const sway = Math.sin(t * 3.2) * 1.6;
    if (b1) ctx.drawImage(b1, 7 + sway * 0.4, 48, 22, 34);
    if (b2) ctx.drawImage(b2, w - 29 - sway * 0.4, 48, 22, 34);

    if (br) {
      [18, w - 18].forEach((bx, idx) => {
        const flick = 0.85 + 0.15 * Math.sin(t * 13 + idx * 2.1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(bx, 104, 2, bx, 104, 18 * flick);
        fg.addColorStop(0, 'rgba(255, 210, 100, 0.65)');
        fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(bx, 104, 18 * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.drawImage(br, bx - 14, 92, 28, 36);
      });
    }

    // 3. Duelo épico de gladiadores sobre la arena
    const cycle = (t * 1.15) % 1;
    const lunge = cycle < 0.26 ? Math.sin((cycle / 0.26) * Math.PI) * 16 : 0;
    const groundY = h - 14;

    drawFighter(ctx, w * 0.31, groundY, 1, 'a1', 'h1', 'w1', 22, lunge, t);
    drawFighter(ctx, w * 0.69, groundY, -1, 'a2', 'h2', 'w2', 24, lunge, t);

    // 4. Choque de acero y polvo dorado en el impacto
    if (lunge > 9) {
      const cx = w * 0.5;
      const cy = groundY - 38;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      cg.addColorStop(0.4, 'rgba(253, 224, 71, 0.7)');
      cg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + t * 6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 4, cy + Math.sin(ang) * 4);
        ctx.lineTo(cx + Math.cos(ang) * (12 + (lunge - 9) * 2), cy + Math.sin(ang) * (12 + (lunge - 9) * 2));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Motas de polvo arenoso flotando al sol
    ctx.fillStyle = 'rgba(254, 243, 199, 0.45)';
    for (let i = 0; i < 10; i++) {
      const px = ((i * 37 + t * (10 + (i % 3) * 5)) % (w + 16)) - 8;
      const py = 58 + ((i * 29 + Math.sin(t * 2 + i) * 8) % (h - 66));
      ctx.fillRect(px, py, 1.8, 1.8);
    }

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
