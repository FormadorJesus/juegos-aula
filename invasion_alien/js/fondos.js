/**
 * invasion_alien/js/fondos.js
 * ============================================================================
 * 5 ESCENARIOS CINEMATOGRÁFICOS ESTILO PELÍCULAS DE ALIEN (LV-426 / NOSTROMO)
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

  function drawCover(ctx, img, w, h) {
    const sc = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * sc;
    const dh = img.naturalHeight * sc;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function drawAtmosphericMist(ctx, w, h, t, color, count) {
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const p = ((t * (0.08 + (i % 3) * 0.04) + i * 0.19) % 1);
      const x = ((i * 137 + t * (12 + (i % 4) * 5)) % (w + 120)) - 60;
      const y = h * 0.12 + p * h * 0.72;
      const r = h * (0.08 + (i % 3) * 0.04);
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.11;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRadarScanline(ctx, w, h, t, accent) {
    const sy = ((t * 0.28) % 1) * h;
    ctx.save();
    const g = ctx.createLinearGradient(0, sy - 18, 0, sy + 2);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, accent);
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = g;
    ctx.fillRect(0, sy - 18, w, 20);
    ctx.restore();
  }

  function makeAlienBg(meta) {
    getBgImg(meta.id);
    return {
      id: meta.id,
      nombre: meta.nombre,
      icono: meta.icono,
      subtitulo: meta.subtitulo,
      accentColor: meta.accentColor,
      deckColor: meta.deckColor,
      draw(ctx, w, h, t) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        const img = getBgImg(meta.id);
        if (img) {
          drawCover(ctx, img, w, h);
        } else {
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#050a0e');
          g.addColorStop(1, '#0e1a21');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }

        // Atmósfera oscura tipo Ridley Scott / James Cameron + vapor y escáner táctico
        if (meta.id === 'base_lunar') {
          drawAtmosphericMist(ctx, w, h, t, '#67e8f9', 8);
        } else if (meta.id === 'colonia_marte') {
          drawAtmosphericMist(ctx, w, h, t, '#fb923c', 8);
        } else if (meta.id === 'orbita_estelar') {
          drawAtmosphericMist(ctx, w, h, t, '#93c5fd', 6);
        } else if (meta.id === 'estacion_glacial') {
          drawAtmosphericMist(ctx, w, h, t, '#e0f2fe', 10);
        } else if (meta.id === 'fortaleza_volcan') {
          drawAtmosphericMist(ctx, w, h, t, '#86efac', 9);
        }

        drawRadarScanline(ctx, w, h, t, meta.accentColor);

        // Viñeta industrial cinematográfica
        const vg = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.22, w * 0.5, h * 0.5, w * 0.74);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(2, 6, 9, 0.52)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, w, h);

        ctx.restore();
      }
    };
  }

  const registry = [
    makeAlienBg({
      id: 'base_lunar',
      nombre: 'Colonia LV-426',
      icono: '🌧️',
      subtitulo: 'Hadley’s Hope bajo tormenta y focos halógenos',
      accentColor: '#38bdf8',
      deckColor: '#0c151c'
    }),
    makeAlienBg({
      id: 'colonia_marte',
      nombre: 'Procesador Atmosférico',
      icono: '☢️',
      subtitulo: 'Plataforma oxidada bajo tormenta de polvo rojo',
      accentColor: '#f59e0b',
      deckColor: '#1a110b'
    }),
    makeAlienBg({
      id: 'orbita_estelar',
      nombre: 'Hangar USCSS Sulaco',
      icono: '🚀',
      subtitulo: 'Cubierta de carga pesada y esclusa estelar',
      accentColor: '#60a5fa',
      deckColor: '#0b121c'
    }),
    makeAlienBg({
      id: 'estacion_glacial',
      nombre: 'Sector Criogénico',
      icono: '❄️',
      subtitulo: 'Pasarelas heladas y cámaras de hipersueño',
      accentColor: '#67e8f9',
      deckColor: '#0a1924'
    }),
    makeAlienBg({
      id: 'fortaleza_volcan',
      nombre: 'Nido Xenomorfo',
      icono: '🧬',
      subtitulo: 'Colmena biomecánica sobre el núcleo del reactor',
      accentColor: '#4ade80',
      deckColor: '#0d140e'
    })
  ];

  root.AlienFondos = {
    list() { return registry.slice(); },
    get(id) { return registry.find((b) => b.id === id) || registry[0]; },
    getBgImg
  };
})(typeof window !== 'undefined' ? window : globalThis);
