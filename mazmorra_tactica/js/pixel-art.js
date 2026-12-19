/**
 * mazmorra_tactica/js/pixel-art.js
 * ============================================================================
 * CARGADOR Y MOTOR DE ASSETS PIXEL ART ESTILO DIABLO (32-BIT GÓTICO)
 * ============================================================================
 * Gestiona todos los sprites, tilesets, mobiliario, trampas y retratos PNG
 * de alta definición en `assets/`, con soporte modular para añadir nuevos
 * personajes o monstruos mediante `registrarAsset(categoria, id, ruta)`.
 */
(function (root) {
  'use strict';

  function detectarBaseAssets() {
    if (typeof document === 'undefined') return './assets/';
    const scripts = document.getElementsByTagName('script');
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].src || '';
      if (/js\/pixel-art\.js(\?.*)?$/i.test(src)) {
        return src.replace(/js\/pixel-art\.js(\?.*)?$/i, 'assets/');
      }
    }
    return './assets/';
  }

  const ASSETS_BASE = detectarBaseAssets();
  const images = new Map();
  const readyCallbacks = new Set();

  const THEMES = {
    cripta:    { voidBg: '#070506', ambientDark: 'rgba(6, 4, 8, 0.72)',   floorPrefix: 'floor_cripta' },
    fortaleza: { voidBg: '#090605', ambientDark: 'rgba(10, 5, 4, 0.70)',  floorPrefix: 'floor_fortaleza' },
    caverna:   { voidBg: '#060508', ambientDark: 'rgba(5, 4, 10, 0.74)',  floorPrefix: 'floor_caverna' }
  };

  function loadImage(key, relPath) {
    if (images.has(key)) return images.get(key);
    const img = new Image();
    img._loaded = false;
    img.onload = () => {
      img._loaded = true;
      readyCallbacks.forEach((fn) => { try { fn(key, img); } catch (_) {} });
    };
    img.onerror = () => { img._failed = true; };
    img.src = relPath.startsWith('http') || relPath.startsWith('/') ? relPath : (ASSETS_BASE + relPath);
    images.set(key, img);
    return img;
  }

  // Se activará automáticamente a `true` al incorporar la hoja de retratos/sprites femeninos 32-bit
  const FEMALE_ART_READY = false;

  function preloadAll() {
    ['guerrero', 'picaro', 'mago', 'clerigo'].forEach((id) => {
      loadImage(`hero:${id}`, `heroes/${id}.png`);
      loadImage(`portrait:${id}`, `portraits/${id}.png`);
      if (FEMALE_ART_READY) {
        loadImage(`hero:${id}_f`, `heroes/${id}_f.png`);
        loadImage(`portrait:${id}_f`, `portraits/${id}_f.png`);
      }
    });
    ['goblin', 'esqueleto', 'orco', 'ogro'].forEach((id) => {
      loadImage(`enemy:${id}`, `enemies/${id}.png`);
      loadImage(`portrait:${id}`, `portraits/${id}.png`);
    });
    [
      'cofre_cerrado', 'cofre_abierto', 'columna', 'mesa', 'altar',
      'brasero', 'puerta_cerrada', 'salida', 'antorcha_muro',
      'trampa_foso', 'trampa_runa', 'trampa_dardos', 'trampa_cuchilla'
    ].forEach((id) => {
      loadImage(`prop:${id}`, `props/${id}.png`);
    });
    for (let i = 0; i < 4; i++) {
      loadImage(`tile:floor_cripta_${i}`, `tiles/floor_cripta_${i}.png`);
      loadImage(`tile:floor_fortaleza_${i}`, `tiles/floor_fortaleza_${i}.png`);
      loadImage(`tile:floor_caverna_${i}`, `tiles/floor_caverna_${i}.png`);
      loadImage(`tile:wall_front_${i}`, `tiles/wall_front_${i}.png`);
      loadImage(`tile:wall_top_${i}`, `tiles/wall_top_${i}.png`);
    }
  }

  function getImage(key) {
    const img = images.get(key);
    return (img && img._loaded && img.naturalWidth > 0) ? img : null;
  }

  function getHeroSprite(hero) {
    if (!hero) return null;
    if (FEMALE_ART_READY && hero.genero === 'f') {
      const fImg = getImage(`hero:${hero.claseId}_f`);
      if (fImg) return fImg;
    }
    return getImage(`hero:${hero.claseId}`);
  }

  function registrarAsset(key, relPath) {
    return loadImage(key, relPath);
  }

  function onAssetReady(cb) {
    readyCallbacks.add(cb);
    return () => readyCallbacks.delete(cb);
  }

  function getPortraitKey(entity) {
    if (!entity) return null;
    if (entity.claseId) {
      if (FEMALE_ART_READY && entity.genero === 'f') {
        return `portrait:${entity.claseId}_f`;
      }
      return `portrait:${entity.claseId}`;
    }
    return `portrait:${entity.spriteId || entity.tipoId || 'goblin'}`;
  }

  /**
   * Dibuja un retrato estilo Diablo en alta definición dentro de cualquier `<canvas>`.
   */
  function drawPortrait(canvas, entity) {
    if (!canvas || !entity) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const key = getPortraitKey(entity);
    const img = getImage(key) || (entity.claseId ? getImage(`portrait:${entity.claseId}`) : null);
    if (img) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, 0, 0, w, h);
      // Si el héroe está caído a 0 PG, tinte sombrío carmesí
      if (entity.pg !== undefined && entity.pg <= 0) {
        ctx.fillStyle = 'rgba(120, 12, 16, 0.58)';
        ctx.fillRect(0, 0, w, h);
      }
      // Marco interior biselado gótico
      ctx.strokeStyle = 'rgba(214, 168, 78, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);

      // Emblema discreto de género en esquina inferior derecha para héroes
      if (entity.claseId && (entity.genero === 'm' || entity.genero === 'f') && w >= 48) {
        const sz = Math.max(16, Math.round(w * 0.24));
        const bx = w - sz - 3;
        const by = h - sz - 3;
        ctx.fillStyle = entity.genero === 'f' ? 'rgba(131, 24, 67, 0.88)' : 'rgba(23, 37, 84, 0.88)';
        ctx.fillRect(bx, by, sz, sz);
        ctx.strokeStyle = '#d4a346';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, by, sz, sz);
        ctx.fillStyle = '#fef3c7';
        ctx.font = `bold ${Math.round(sz * 0.72)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(entity.genero === 'f' ? '♀' : '♂', bx + sz / 2, by + sz / 2 + 0.5);
      }
    } else {
      // Fondo provisional mientras termina de cargar la imagen (y redibuja al cargar)
      ctx.fillStyle = '#181113';
      ctx.fillRect(0, 0, w, h);
      const raw = images.get(key);
      if (raw && !raw._loaded && !raw._failed) {
        const unsub = onAssetReady((k) => {
          if (k === key) {
            unsub();
            drawPortrait(canvas, entity);
          }
        });
      }
    }
  }

  preloadAll();

  root.MazmorraPixelArt = {
    THEMES,
    ASSETS_BASE,
    FEMALE_ART_READY,
    getImage,
    getHeroSprite,
    registrarAsset,
    onAssetReady,
    drawPortrait,
    preloadAll
  };
})(typeof window !== 'undefined' ? window : globalThis);
