/**
 * mazmorra_tactica/portada.js
 * Portada animada estilo Diablo Gótico usando los sprites y losas reales (240×150).
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const list = {
    floor: './mazmorra_tactica/assets/tiles/floor_cripta_0.png',
    wall: './mazmorra_tactica/assets/tiles/wall_front_0.png',
    guerrero: './mazmorra_tactica/assets/heroes/guerrero.png',
    mago: './mazmorra_tactica/assets/heroes/mago.png',
    esqueleto: './mazmorra_tactica/assets/enemies/esqueleto.png',
    ogro: './mazmorra_tactica/assets/enemies/ogro.png',
    brasero: './mazmorra_tactica/assets/props/brasero.png',
    cofre: './mazmorra_tactica/assets/props/cofre_abierto.png'
  };
  Object.entries(list).forEach(([k, src]) => {
    const im = new Image();
    im.src = src;
    imgs[k] = im;
  });

  function ready(k) {
    return imgs[k] && imgs[k].complete && imgs[k].naturalWidth > 0;
  }

  root.PortadasPixel.register('mazmorra_tactica', function (ctx, w, h, t, B) {
    ctx.fillStyle = '#070506';
    ctx.fillRect(0, 0, w, h);

    const tile = 30;
    // Muros norte 3/4
    for (let x = 0; x < w; x += tile) {
      if (ready('wall')) ctx.drawImage(imgs.wall, x, 0, tile, 42);
      else B.rect(x, 0, tile, 42, '#282120');
    }
    // Losas de catedral gótica
    for (let y = 42; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        if (ready('floor')) ctx.drawImage(imgs.floor, x, y, tile, tile);
        else B.rect(x, y, tile, tile, '#1e191a');
      }
    }

    // Recuadro rúnico activo bajo el Guerrero
    const pulse = 0.25 + 0.14 * Math.sin(t * 4);
    ctx.fillStyle = `rgba(212, 162, 76, ${pulse})`;
    ctx.fillRect(48, 72, 42, 42);
    ctx.strokeStyle = '#f5d896';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(48.5, 72.5, 41, 41);

    // Rayo de Línea de Visión hacia el Esqueleto
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(72, 92);
    ctx.lineTo(155, 86);
    ctx.stroke();
    ctx.restore();

    // Props y personajes reales
    if (ready('cofre')) ctx.drawImage(imgs.cofre, 102, 44, 34, 34);
    if (ready('brasero')) {
      ctx.drawImage(imgs.brasero, 12, 34, 32, 36);
      ctx.drawImage(imgs.brasero, 198, 34, 32, 36);
    }

    const bob = Math.sin(t * 3.5) * 1.5;
    if (ready('mago')) ctx.drawImage(imgs.mago, 12, 86 + bob, 44, 44);
    if (ready('guerrero')) ctx.drawImage(imgs.guerrero, 46, 68 - bob, 48, 48);
    if (ready('esqueleto')) ctx.drawImage(imgs.esqueleto, 134, 64 + bob, 44, 44);
    if (ready('ogro')) ctx.drawImage(imgs.ogro, 166, 66 - bob, 72, 72);

    // Halos cálidos de fuego Diablo
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [28, 214].forEach((cx) => {
      const r = 46 + Math.sin(t * 9 + cx) * 4;
      const g = ctx.createRadialGradient(cx, 50, 2, cx, 50, r);
      g.addColorStop(0, 'rgba(255, 160, 50, 0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, 50, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Viñeta oscura gótica
    const vig = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 145);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5, 2, 3, 0.65)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
})(typeof window !== 'undefined' ? window : globalThis);
