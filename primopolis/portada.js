/**
 * primopolis/portada.js
 * Portada HD animada estilo Steampunk Victoriano para PrimoPolis (240x150):
 * Cielo cobrizo de atardecer con dirigible en movimiento, mapa cartográfico de latón,
 * Ciudadela Central con engranajes giratorios, Mina Azul, Factoría Roja y locomotoras a vapor.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    city: 'primopolis/assets/buildings/city.png',
    mine1: 'primopolis/assets/buildings/mine_1.png',
    div5: 'primopolis/assets/buildings/div5_2.png',
    loco1: 'primopolis/assets/transports/loco_1.png',
    dread2: 'primopolis/assets/transports/dread_2.png'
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

  function drawGear(ctx, cx, cy, rOut, rIn, teeth, angle, fill, stroke) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const pts = [
        [a0, rIn], [a0 + step * 0.22, rIn],
        [a0 + step * 0.34, rOut], [a0 + step * 0.66, rOut], [a0 + step * 0.78, rIn]
      ];
      pts.forEach(([a, r], idx) => {
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0 && idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, rIn * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawZeppelin(ctx, x, y, sc) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    // Globo bronce-sepia
    const g = ctx.createLinearGradient(0, -10, 0, 10);
    g.addColorStop(0, '#f7dc88');
    g.addColorStop(0.55, '#c4863b');
    g.addColorStop(1, '#6e4118');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#2b1a0e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Aletas y góndola
    ctx.fillStyle = '#9c342b';
    ctx.fillRect(-24, -4, 6, 8);
    ctx.fillStyle = '#472d18';
    ctx.fillRect(-7, 9, 14, 5);
    ctx.fillStyle = '#ffe89c';
    ctx.fillRect(-4, 10, 3, 2);
    ctx.fillRect(1, 10, 3, 2);
    ctx.restore();
  }

  root.PortadasPixel.register('primopolis', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Cielo Steampunk sepia-cobrizo de atardecer industrial
    const sky = ctx.createLinearGradient(0, 0, 0, 74);
    sky.addColorStop(0, '#291c18');
    sky.addColorStop(0.42, '#693d26');
    sky.addColorStop(0.78, '#c98a47');
    sky.addColorStop(1, '#f0ce84');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, 76);

    // Engranajes gigantes monumentales en el horizonte
    drawGear(ctx, 42, 62, 28, 22, 12, t * 0.28, 'rgba(94, 56, 26, 0.36)', 'rgba(247, 212, 126, 0.3)');
    drawGear(ctx, 198, 58, 32, 25, 14, -t * 0.22, 'rgba(94, 56, 26, 0.36)', 'rgba(247, 212, 126, 0.3)');
    drawGear(ctx, 120, 62, 36, 29, 14, t * 0.35, 'rgba(186, 130, 44, 0.42)', 'rgba(255, 232, 150, 0.5)');

    // Dirigible victoriano cruzando el cielo
    const zx = ((t * 11) % (w + 64)) - 32;
    drawZeppelin(ctx, zx, 22 + Math.sin(t * 2) * 2.5, 0.72);

    // 2. Valle cartográfico de pergamino y bronce
    const land = ctx.createLinearGradient(0, 72, 0, h);
    land.addColorStop(0, '#b59a6b');
    land.addColorStop(0.5, '#967c52');
    land.addColorStop(1, '#5e482c');
    ctx.fillStyle = land;
    ctx.fillRect(0, 72, w, h - 72);

    // Cuadrícula sutil de plano de ingeniero
    ctx.strokeStyle = 'rgba(54, 34, 16, 0.18)';
    ctx.lineWidth = 1;
    for (let y = 80; y < h; y += 14) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 20; x < w; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 72); ctx.lineTo(x, h); ctx.stroke();
    }

    // 3. Vías férreas de bronce (J1 Azul izquierda, J2 Rojo derecha)
    ctx.fillStyle = '#2e1d10';
    ctx.fillRect(26, 108, w - 52, 11);
    ctx.fillStyle = '#c4a678';
    ctx.fillRect(26, 110, w - 52, 7);
    for (let x = 30; x < w - 30; x += 7) {
      ctx.fillStyle = '#5c3416';
      ctx.fillRect(x, 109, 2.5, 9);
    }
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(28, 112.5, 88, 2.5);
    ctx.fillStyle = '#dc4437';
    ctx.fillRect(124, 112.5, 88, 2.5);

    // Plaza central de latón
    ctx.fillStyle = '#d4b885';
    ctx.strokeStyle = '#c89646';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(120, 104, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4. Nubes de vapor subiendo de los edificios
    for (let i = 0; i < 4; i++) {
      const p = ((t * 0.55 + i * 0.25) % 1 + 1) % 1;
      const a = Math.sin(p * Math.PI) * 0.6;
      ctx.fillStyle = `rgba(255, 248, 232, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(38 + p * 8, 78 - p * 26, 3 + p * 6, 0, Math.PI * 2);
      ctx.arc(204 + p * 8, 76 - p * 26, 3 + p * 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Edificios HD Steampunk reales
    const city = ready('city');
    if (city) ctx.drawImage(city, 85, 36, 70, 70);

    const mine1 = ready('mine1');
    if (mine1) ctx.drawImage(mine1, 6, 68, 52, 52);

    const div5 = ready('div5');
    if (div5) ctx.drawImage(div5, w - 58, 68, 52, 52);

    // 6. Locomotoras de vapor circulando hacia la Ciudadela
    const u1 = (t * 0.42) % 1;
    const loco1 = ready('loco1');
    if (loco1) {
      const lx1 = 44 + u1 * 50;
      ctx.drawImage(loco1, lx1, 100 + Math.sin(t * 16) * 0.7, 28, 18);
    }

    const u2 = ((t * 0.42) + 0.5) % 1;
    const dread2 = ready('dread2');
    if (dread2) {
      const lx2 = 174 - u2 * 50;
      ctx.save();
      ctx.translate(lx2 + 14, 109 + Math.sin(t * 16 + 1) * 0.7);
      ctx.scale(-1, 1);
      ctx.drawImage(dread2, -14, -9, 28, 18);
      ctx.restore();
    }

    // 7. Chispas doradas de pago sobre la cúpula
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.8 + i * 0.25) % 1;
      const sx = 110 + i * 7 + Math.sin(t * 4 + i) * 3;
      const sy = 44 - p * 24;
      ctx.fillStyle = `rgba(255, 232, 138, ${(1 - p).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Marco de latón remachado
    ctx.strokeStyle = 'rgba(212, 161, 76, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(2.5, 2.5, w - 5, h - 5);

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
