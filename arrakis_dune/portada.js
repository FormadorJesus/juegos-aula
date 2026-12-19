/**
 * arrakis_dune/portada.js
 * Portada cinematográfica estilo Dune 2000 usando los biomas, Shai-Hulud,
 * Ciudadela y Ornitóptero reales (240×150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const manifest = {
    sea: './arrakis_dune/assets/biomes/sea_sand.jpg',
    especia: './arrakis_dune/assets/biomes/especia.jpg',
    agua: './arrakis_dune/assets/biomes/agua.jpg',
    plastiacero: './arrakis_dune/assets/biomes/plastiacero.jpg',
    cristal: './arrakis_dune/assets/biomes/cristal.jpg',
    destiltraje: './arrakis_dune/assets/biomes/destiltraje.jpg',
    desierto: './arrakis_dune/assets/biomes/desierto.jpg',
    worm: './arrakis_dune/assets/sprites/shai_hulud.png',
    sietch: './arrakis_dune/assets/sprites/sietch.png',
    ciudadela: './arrakis_dune/assets/sprites/ciudadela.png',
    orni: './arrakis_dune/assets/sprites/ornitoptero.png'
  };
  Object.entries(manifest).forEach(([k, src]) => {
    const im = new Image();
    im.src = src;
    imgs[k] = im;
  });

  function ok(k) {
    return imgs[k] && imgs[k].complete && imgs[k].naturalWidth > 0;
  }

  function hexClip(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.72;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  root.PortadasPixel.register('arrakis_dune', function (ctx, w, h, t, B) {
    // 1. Mar de arena crepuscular de Arrakis
    if (ok('sea')) {
      ctx.drawImage(imgs.sea, 0, 0, w, h);
      ctx.fillStyle = 'rgba(20, 10, 4, 0.42)';
      ctx.fillRect(0, 0, w, h);
    } else {
      B.sky('portada_arrakis_sky', h, ['#1a0d06', '#581c0c', '#9a3412', '#d97706']);
    }

    // Resplandor solar de Canopus arriba a la izquierda
    const sun = ctx.createRadialGradient(34, 24, 4, 34, 24, 95);
    sun.addColorStop(0, 'rgba(255, 224, 130, 0.42)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // 2. Mosaico hexagonal cinematográfico de Arrakis
    const hexes = [
      { cx: 82,  cy: 64,  k: 'especia' },
      { cx: 122, cy: 64,  k: 'agua' },
      { cx: 162, cy: 64,  k: 'plastiacero' },
      { cx: 62,  cy: 89,  k: 'cristal' },
      { cx: 102, cy: 89,  k: 'desierto' },
      { cx: 142, cy: 89,  k: 'especia' },
      { cx: 182, cy: 89,  k: 'destiltraje' },
      { cx: 82,  cy: 114, k: 'plastiacero' },
      { cx: 122, cy: 114, k: 'especia' },
      { cx: 162, cy: 114, k: 'cristal' }
    ];

    hexes.forEach((hx) => {
      ctx.save();
      hexClip(ctx, hx.cx, hx.cy, 22);
      ctx.clip();
      if (ok(hx.k)) ctx.drawImage(imgs[hx.k], hx.cx - 24, hx.cy - 20, 48, 40);
      else { ctx.fillStyle = '#b45309'; ctx.fillRect(hx.cx - 24, hx.cy - 20, 48, 40); }
      ctx.restore();

      hexClip(ctx, hx.cx, hx.cy, 22);
      ctx.strokeStyle = '#241208';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });

    // 3. Sietch y Ciudadela reales en perspectiva
    if (ok('sietch')) ctx.drawImage(imgs.sietch, 58, 72, 26, 26);
    if (ok('ciudadela')) ctx.drawImage(imgs.ciudadela, 146, 70, 36, 36);

    // 4. Shai-Hulud colosal emergiendo del centro
    const rise = Math.sin(t * 2.6) * 2.2;
    if (ok('worm')) {
      ctx.drawImage(imgs.worm, 78, 46 + rise, 56, 56);
    }

    // 5. Ornitóptero cruzando el cielo
    const ox = ((t * 28) % (w + 64)) - 32;
    const oy = 22 + Math.sin(t * 3) * 4;
    if (ok('orni')) {
      ctx.drawImage(imgs.orni, ox, oy, 30, 30);
    }

    // 6. Polvo brillante de Especia Melange + viñeta
    for (let i = 0; i < 20; i++) {
      const spx = ((t * (18 + (i % 4) * 5) + B.hash(i * 37) * w) % w);
      const spy = 18 + B.hash(i * 53) * (h - 24);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.65)' : 'rgba(249, 115, 22, 0.5)';
      ctx.fillRect(Math.round(spx), Math.round(spy), 2, 2);
    }

    const vig = ctx.createRadialGradient(w / 2, h / 2, 42, w / 2, h / 2, 148);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10, 4, 2, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
})(typeof window !== 'undefined' ? window : globalThis);
