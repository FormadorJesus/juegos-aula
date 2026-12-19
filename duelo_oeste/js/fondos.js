/**
 * duelo_oeste/js/fondos.js
 * ============================================================================
 * 5 ESCENARIOS CINEMATOGRÁFICOS ESTILO PELÍCULA DEL OESTE (32-BIT HD)
 * ============================================================================
 */
(function (root) {
  'use strict';

  const IMG_CACHE = {};

  function getBgImg(id) {
    if (!IMG_CACHE[id]) {
      const im = new Image();
      im.src = `./assets/bg/${id}.jpg`;
      IMG_CACHE[id] = im;
    }
    const im = IMG_CACHE[id];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  function drawCoverImage(ctx, img, w, h, offsetYRatio) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) * (offsetYRatio !== undefined ? offsetYRatio : 0.62);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawAnimatedTumbleweed(ctx, w, h, groundY, t, speed, phase) {
    const r = Math.max(3, Math.round(h * 0.036));
    const x = ((t * speed + phase) % (w + r * 6)) - r * 3;
    const bounce = Math.abs(Math.sin(t * 4.8 + phase)) * (r * 1.4);
    const y = groundY + r * 0.4 - bounce;
    const rot = t * (speed > 0 ? 5.2 : -5.2) + phase;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(72, 42, 18, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 120, 56, 0.85)';
    ctx.lineWidth = Math.max(1, r * 0.22);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
      ctx.lineTo(Math.cos(a + 0.5) * r * 1.05, Math.sin(a + 0.5) * r * 1.05);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDustMotes(ctx, w, h, t, color, count) {
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const x = ((i * 83 + t * (16 + (i % 4) * 9)) % (w + 20)) - 10;
      const y = h * 0.18 + ((i * 47 + Math.sin(t * 1.7 + i) * 14) % (h * 0.74));
      const sz = Math.max(1.2, (h / 260) * (1.2 + (i % 3) * 0.6));
      ctx.globalAlpha = 0.28 + 0.25 * Math.sin(t * 2.5 + i);
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.restore();
  }

  function drawCinemaOverlay(ctx, w, h, sunColor, vigAlpha) {
    ctx.save();
    if (sunColor) {
      const sg = ctx.createLinearGradient(w * 0.8, 0, w * 0.22, h);
      sg.addColorStop(0, sunColor);
      sg.addColorStop(0.55, 'rgba(251, 191, 36, 0.04)');
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);
    }
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.52, w * 0.24, w * 0.5, h * 0.52, w * 0.68);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, `rgba(18, 9, 4, ${vigAlpha})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function makeCinemaBg(meta) {
    // Preload immediately
    getBgImg(meta.id);
    return {
      id: meta.id,
      nombre: meta.nombre,
      icono: meta.icono,
      subtitulo: meta.subtitulo,
      groundYRatio: meta.groundYRatio || 0.76,
      draw(ctx, w, h, t) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        const img = getBgImg(meta.id);
        const groundY = Math.round(h * (meta.groundYRatio || 0.76));

        if (img) {
          drawCoverImage(ctx, img, w, h, meta.offsetYRatio);
        } else {
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, meta.fallbackTop);
          g.addColorStop(0.65, meta.fallbackMid);
          g.addColorStop(1, meta.fallbackBot);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }

        // Efectos atmosféricos específicos de cada película del Oeste
        if (meta.id === 'pueblo_oeste') {
          drawCinemaOverlay(ctx, w, h, 'rgba(254, 240, 138, 0.22)', 0.34);
          drawDustMotes(ctx, w, h, t, '#fde68a', 14);
          drawAnimatedTumbleweed(ctx, w, h, groundY, t, Math.max(18, w * 0.045), 14);
        } else if (meta.id === 'canon_rojo') {
          drawCinemaOverlay(ctx, w, h, 'rgba(251, 146, 60, 0.24)', 0.36);
          drawDustMotes(ctx, w, h, t, '#fdba74', 16);
          drawAnimatedTumbleweed(ctx, w, h, groundY, t, Math.max(20, w * 0.05), 42);
        } else if (meta.id === 'via_tren') {
          drawCinemaOverlay(ctx, w, h, 'rgba(253, 224, 71, 0.18)', 0.32);
          // Humo de locomotora derivando suavemente en lo alto
          ctx.fillStyle = 'rgba(226, 214, 198, 0.22)';
          for (let i = 0; i < 4; i++) {
            const p = ((t * 0.25 + i * 0.25) % 1);
            const sx = w * 0.76 + p * w * 0.18;
            const sy = h * 0.12 - p * h * 0.08;
            ctx.beginPath();
            ctx.arc(sx, sy, h * (0.04 + p * 0.06), 0, Math.PI * 2);
            ctx.fill();
          }
          drawDustMotes(ctx, w, h, t, '#fef08a', 12);
        } else if (meta.id === 'noche_luna') {
          drawCinemaOverlay(ctx, w, h, 'rgba(147, 197, 253, 0.14)', 0.44);
          drawDustMotes(ctx, w, h, t, '#bae6fd', 10);
          drawAnimatedTumbleweed(ctx, w, h, groundY, t, Math.max(14, w * 0.035), 25);
        } else if (meta.id === 'mina_oro') {
          // Resplandor cálido parpadeante de los faroles de aceite de la mina
          const flick = 0.85 + 0.15 * Math.sin(t * 11.5);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const lg = ctx.createRadialGradient(w * 0.36, h * 0.46, 2, w * 0.36, h * 0.46, w * 0.18 * flick);
          lg.addColorStop(0, 'rgba(253, 224, 71, 0.26)');
          lg.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = lg;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
          drawCinemaOverlay(ctx, w, h, 'rgba(245, 158, 11, 0.14)', 0.45);
          drawDustMotes(ctx, w, h, t, '#fcd34d', 12);
        }

        ctx.restore();
      }
    };
  }

  const registry = [
    makeCinemaBg({
      id: 'pueblo_oeste',
      nombre: 'Calle Mayor al Mediodía',
      icono: '🌅',
      subtitulo: 'Saloon, oficina del Sheriff y polvo dorado',
      groundYRatio: 0.76,
      offsetYRatio: 0.65,
      fallbackTop: '#7c2d12',
      fallbackMid: '#d97706',
      fallbackBot: '#92400e'
    }),
    makeCinemaBg({
      id: 'canon_rojo',
      nombre: 'Cañón de Monument Valley',
      icono: '🏜️',
      subtitulo: 'Mesetas rojas al atardecer y cactus gigantes',
      groundYRatio: 0.76,
      offsetYRatio: 0.68,
      fallbackTop: '#7c2d12',
      fallbackMid: '#ea580c',
      fallbackBot: '#9a3412'
    }),
    makeCinemaBg({
      id: 'via_tren',
      nombre: 'Puente del Expreso de Hierro',
      icono: '🚂',
      subtitulo: 'Locomotora a vapor cruzando el barranco',
      groundYRatio: 0.77,
      offsetYRatio: 0.62,
      fallbackTop: '#92400e',
      fallbackMid: '#f59e0b',
      fallbackBot: '#78350f'
    }),
    makeCinemaBg({
      id: 'noche_luna',
      nombre: 'Pueblo Fantasma bajo la Luna',
      icono: '🌕',
      subtitulo: 'Duelo nocturno con faroles del Saloon',
      groundYRatio: 0.76,
      offsetYRatio: 0.66,
      fallbackTop: '#0f172a',
      fallbackMid: '#1e3a5f',
      fallbackBot: '#334155'
    }),
    makeCinemaBg({
      id: 'mina_oro',
      nombre: 'Mina del Cañón de Oro',
      icono: '⛏️',
      subtitulo: 'Vías de vagoneta y faroles en el desfiladero',
      groundYRatio: 0.78,
      offsetYRatio: 0.68,
      fallbackTop: '#29150c',
      fallbackMid: '#78350f',
      fallbackBot: '#451a03'
    })
  ];

  root.WestFondos = {
    list() { return registry.slice(); },
    get(id) { return registry.find((b) => b.id === id) || registry[0]; },
    getBgImg
  };
})(typeof window !== 'undefined' ? window : globalThis);
