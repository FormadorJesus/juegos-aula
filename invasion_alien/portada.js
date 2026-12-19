/**
 * invasion_alien/portada.js
 * Portada Cinematográfica estilo películas de Alien (LV-426 / Nostromo, 240x150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    bg:    'invasion_alien/assets/bg/base_lunar.jpg',
    queen: 'invasion_alien/assets/aliens/boss.png',
    drone: 'invasion_alien/assets/aliens/scout.png',
    tank:  'invasion_alien/assets/aliens/tank.png',
    t1:    'invasion_alien/assets/turrets/centinela.png',
    t2:    'invasion_alien/assets/turrets/valkiria.png',
    t3:    'invasion_alien/assets/turrets/tesla.png',
    t4:    'invasion_alien/assets/turrets/titan.png'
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

  root.PortadasPixel.register('invasion_alien', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Cubierta industrial LV-426 bajo lluvia y focos halógenos
    const bg = ready('bg');
    if (bg) {
      const sc = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * sc;
      const dh = bg.naturalHeight * sc;
      ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#071217';
      ctx.fillRect(0, 0, w, h);
    }

    // Escáner verde/cyan tipo Motion Tracker
    const scanY = ((t * 0.45) % 1) * h;
    ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
    ctx.fillRect(0, scanY - 4, w, 6);

    // 2. Haces de plasma y láser defensivo disparando hacia arriba
    const shotY1 = h - 30 - ((t * 95) % (h - 46));
    const shotY2 = h - 30 - (((t * 95) + 52) % (h - 46));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(w * 0.16 - 1.5, shotY1, 3, 14);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(w * 0.62 - 1.5, shotY2, 3, 14);
    if (Math.sin(t * 4.2) > 0.3) {
      ctx.fillStyle = 'rgba(163, 230, 53, 0.55)';
      ctx.fillRect(w * 0.84 - 2.5, 16, 5, h - 46);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.84 - 1, 16, 2, h - 46);
    }
    ctx.restore();

    // 3. Xenomorfos descendiendo (Drone, Reina Alien central, Praetorian)
    const d1 = ready('drone');
    const qn = ready('queen');
    const tk = ready('tank');
    const dy1 = 18 + ((t * 10) % 28);
    const qy  = 10 + Math.sin(t * 2.5) * 4;
    const ty1 = 22 + ((t * 8 + 14) % 24);

    if (d1) ctx.drawImage(d1, w * 0.16 - 20, dy1, 40, 40);
    if (qn) ctx.drawImage(qn, w * 0.46 - 30, qy, 60, 60);
    if (tk) ctx.drawImage(tk, w * 0.82 - 22, ty1, 44, 44);

    // 4. 4 Torretas Centinela Coloniales en la barricada inferior
    ['t1', 't2', 't3', 't4'].forEach((tkKey, idx) => {
      const im = ready(tkKey);
      if (!im) return;
      const cx = (idx + 0.5) * (w / 4);
      ctx.drawImage(im, cx - 19, h - 38, 38, 38);
    });

    // Viñeta oscura cinematográfica
    const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(2, 6, 9, 0.48)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
