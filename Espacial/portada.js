/**
 * Espacial/portada.js
 * Portada HD estilo Robotech / Macross OVA para Galaxia Matemática (240x150):
 * VF-1S Valkiria (Escuadrón Skull) vs VF-1 Super Strike (Escuadrón Bermellón)
 * en órbita sobre Saturno con ráfagas láser GU-11, micro-misiles Itano Circus y Barrera Pinpoint.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    bg:  'Espacial/assets/bg/macross_orbit.jpg',
    h1:  'Espacial/assets/hulls/interceptor_1.png',
    s1:  'Espacial/assets/shields/light_1.png',
    w1:  'Espacial/assets/weapons/laser_1.png',
    h2:  'Espacial/assets/hulls/cruiser_2.png',
    s2:  'Espacial/assets/shields/titanium_2.png',
    w2:  'Espacial/assets/weapons/missile_2.png'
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

  function drawCoverValkyrie(ctx, cx, cy, scale, facing, hKey, sKey, wKey, t, jetColor) {
    const hull = ready(hKey);
    const shield = ready(sKey);
    const weapon = ready(wKey);
    if (!hull) return;

    const sw = 480 * scale;
    const sh = 360 * scale;
    const bob = Math.sin(t * 3.4 + (facing > 0 ? 0 : 1.8)) * 3.2;

    ctx.save();
    ctx.translate(cx, cy + bob);
    if (facing < 0) ctx.scale(-1, 1);

    // Estelas vernier brillantes
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const jLen = (24 + Math.sin(t * 38 + facing) * 7) * scale * 2.1;
    [-0.02, 0.08].forEach((yo) => {
      const jy = sh * yo;
      const jx = -sw * 0.34;
      const jg = ctx.createLinearGradient(jx, jy, jx - jLen, jy);
      jg.addColorStop(0, '#ffffff');
      jg.addColorStop(0.35, jetColor);
      jg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.ellipse(jx - jLen * 0.45, jy, jLen * 0.65, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    if (shield) ctx.drawImage(shield, -sw * 0.5, -sh * 0.5, sw, sh);
    if (weapon) ctx.drawImage(weapon, -sw * 0.5, -sh * 0.5, sw, sh);
    ctx.drawImage(hull, -sw * 0.5, -sh * 0.5, sw, sh);
    ctx.restore();
  }

  root.PortadasPixel.register('Espacial', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Fondo orbital Macross HD
    const bg = ready('bg');
    if (bg) {
      const sc = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * sc;
      const dh = bg.naturalHeight * sc;
      ctx.drawImage(bg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    } else {
      ctx.fillStyle = '#040917';
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Micro-misiles Macross (Itano Circus) con estelas curvas blancas desde la derecha
    const mProg = (t * 0.72) % 1;
    [-1, 0, 1].forEach((idx) => {
      const p = Math.max(0, Math.min(1, mProg - (idx + 1) * 0.08));
      if (p <= 0) return;
      const sx = w - 62;
      const ex = 56;
      const sy = h * 0.54 + idx * 10;
      const ey = h * 0.52 + idx * 6;
      const amp = (idx === 0 ? -18 : idx * 24);

      // Estela curva de humo blanco
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const steps = 14;
      for (let s = 0; s <= steps; s++) {
        const u = Math.max(0, p - (1 - s / steps) * 0.34);
        const ux = sx + (ex - sx) * u;
        const uy = sy + (ey - sy) * u + Math.sin(u * Math.PI) * amp;
        if (s === 0) ctx.moveTo(ux, uy);
        else ctx.lineTo(ux, uy);
      }
      ctx.stroke();

      // Cabeza luminosa del micro-misil
      const mx = sx + (ex - sx) * p;
      const my = sy + (ey - sy) * p + Math.sin(p * Math.PI) * amp;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 3. Ráfaga láser GU-11 cian disparada por la VF-1S izquierda
    const lProg = (t * 1.15) % 1;
    const lx = 66 + lProg * (w - 122);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [-10, 11].forEach((dy) => {
      const ly = h * 0.52 + dy;
      const lg = ctx.createLinearGradient(lx, ly, lx - 28, ly);
      lg.addColorStop(0, '#ffffff');
      lg.addColorStop(0.4, '#67e8f9');
      lg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - 28, ly);
      ctx.stroke();
    });

    // Destello de Barrera Pinpoint al recibir impacto
    if (lProg > 0.84) {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w - 50, h * 0.54, 30, 24, 0, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Dos cazas Veritech estilo Robotech enfrentados en órbita
    drawCoverValkyrie(ctx, 54, h * 0.54, 0.195, 1, 'h1', 's1', 'w1', t, '#38bdf8');
    drawCoverValkyrie(ctx, w - 54, h * 0.55, 0.195, -1, 'h2', 's2', 'w2', t + 0.7, '#fb7185');

    // Viñeta orbital
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.3, w * 0.5, h * 0.5, w * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(2, 6, 18, 0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
