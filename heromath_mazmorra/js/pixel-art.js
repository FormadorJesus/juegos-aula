/**
 * js/pixel-art.js
 * Motor gráfico HD estilo Ni no Kuni / Studio Ghibli para HeroMath:
 * - 6 clases de héroes ilustrados HD (320x320) con aura/círculo rúnico dinámico del color del equipo
 * - 6 criaturas/familiares de santuario ilustrados HD con animaciones fluidas a 60 FPS
 * - Props de mazmorra pintados a mano: faroles encantados, puertas rúnicas, cofres, Gran Cofre Real, escaleras y estela
 * - Texturas de tablero en acuarela/gouache (muros musgosos, pasillos de adoquín y salas de santuario)
 * - Efectos de combate animados (estocada, destello mágico, chispas doradas y sacudida de impacto)
 */
window.HeroMath = window.HeroMath || {};

window.HeroMath.PixelArt = (function () {
  'use strict';

  const SIZE = 256;
  let rafId = null;
  let startMs = 0;

  // Caché de imágenes HD precargadas
  const assetCache = new Map();

  function loadAsset(key, src) {
    if (assetCache.has(key)) return assetCache.get(key);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      // Repintar tan pronto cargue cualquier ilustración
      paintAll();
    };
    img.src = src;
    assetCache.set(key, img);
    return img;
  }

  function getReady(key) {
    const im = assetCache.get(key);
    return (im && im.complete && im.naturalWidth > 0) ? im : null;
  }

  function preloadAssets() {
    const heroes = ['guerrero', 'mago', 'ladron', 'arquero', 'clerigo', 'paladin'];
    const enemies = ['goblin', 'esqueleto', 'orco', 'arana', 'momia', 'gargola'];
    const props = ['torch', 'door', 'door_open', 'chest', 'grand_chest', 'chest_open', 'stairs', 'tomb'];

    heroes.forEach(id => loadAsset(`hero_${id}`, `assets/heroes/${id}.png`));
    enemies.forEach(id => loadAsset(`enemy_${id}`, `assets/enemies/${id}.png`));
    props.forEach(id => loadAsset(`prop_${id}`, `assets/props/${id}.png`));
    loadAsset('bg_setup', 'assets/bg/setup_vista.jpg');
    loadAsset('bg_duel', 'assets/bg/duel_arena.jpg');
  }

  preloadAssets();

  // --- Utilidades de color ---
  function hexToRgba(hex, alpha) {
    const clean = String(hex || '#3498db').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map(ch => ch + ch).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function drawStar(ctx, cx, cy, outerR, innerR, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = (i % 2 === 0) ? outerR : innerR;
      const a = (i * Math.PI) / 4;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // --- Círculo mágico / pedestal del color de equipo bajo el héroe ---
  function drawHeroPedestal(ctx, colorHex, colorDark, t, phase) {
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.6 + phase);

    // Aura ambiental suave detrás del héroe en el color de equipo
    ctx.save();
    const aura = ctx.createRadialGradient(SIZE * 0.5, SIZE * 0.56, 12, SIZE * 0.5, SIZE * 0.56, SIZE * 0.44);
    aura.addColorStop(0, hexToRgba(colorHex, 0.24 * pulse));
    aura.addColorStop(0.65, hexToRgba(colorHex, 0.09 * pulse));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(SIZE * 0.5, SIZE * 0.56, SIZE * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // Sombra cálida de apoyo + anillo rúnico estilo Vademécum del Mago
    const cy = SIZE * 0.905;
    ctx.fillStyle = 'rgba(54, 34, 20, 0.34)';
    ctx.beginPath();
    ctx.ellipse(SIZE * 0.5, cy, 70, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexToRgba(colorHex, 0.88);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(SIZE * 0.5, cy, 78, 19, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 240, 178, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(SIZE * 0.5, cy, 85, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawEnemyShadow(ctx, isBoss, t, phase) {
    const cy = SIZE * 0.91;
    ctx.save();
    if (isBoss) {
      const pulse = 0.8 + 0.2 * Math.sin(t * 3.1 + phase);
      const aura = ctx.createRadialGradient(SIZE * 0.5, SIZE * 0.52, 16, SIZE * 0.5, SIZE * 0.52, SIZE * 0.48);
      aura.addColorStop(0, `rgba(255, 204, 72, ${0.28 * pulse})`);
      aura.addColorStop(0.6, `rgba(245, 158, 11, ${0.12 * pulse})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(SIZE * 0.5, SIZE * 0.52, SIZE * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(48, 28, 18, 0.36)';
    ctx.beginPath();
    ctx.ellipse(SIZE * 0.5, cy, isBoss ? 82 : 70, isBoss ? 19 : 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAttackEffect(ctx, isHero, colorHex, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cx = isHero ? SIZE * 0.68 : SIZE * 0.32;
    const cy = SIZE * 0.46;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 76);
    grad.addColorStop(0, 'rgba(255, 252, 224, 0.92)');
    grad.addColorStop(0.45, isHero ? hexToRgba(colorHex || '#f5c542', 0.55) : 'rgba(255, 130, 50, 0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 76, 0, Math.PI * 2);
    ctx.fill();

    // Arco de tajo / conjuro mágico estilo JRPG
    ctx.strokeStyle = '#fff9d6';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isHero) {
      ctx.arc(SIZE * 0.46, SIZE * 0.5, 92, -Math.PI * 0.36, Math.PI * 0.24);
    } else {
      ctx.arc(SIZE * 0.54, SIZE * 0.5, 92, Math.PI * 0.76, Math.PI * 1.36);
    }
    ctx.stroke();

    // Estrellas de impacto mágico
    drawStar(ctx, cx + (isHero ? 18 : -18), cy - 30, 14, 5, '#fffbe0', 0.95);
    drawStar(ctx, cx + (isHero ? 26 : -26), cy + 24, 10, 4, '#ffd45e', 0.9);
    ctx.restore();
  }

  function drawAmbientSparkles(ctx, t, phase, color, count, yMin, yMax) {
    for (let i = 0; i < count; i++) {
      const seed = phase * 1.7 + i * 2.31;
      const p = ((t * 0.42 + seed * 0.19) % 1 + 1) % 1;
      const x = SIZE * (0.18 + 0.64 * (0.5 + 0.5 * Math.sin(seed * 3.7 + t * 0.9)));
      const y = SIZE * (yMax - p * (yMax - yMin));
      const alpha = Math.sin(p * Math.PI) * 0.85;
      const r = 4.5 + 3.5 * Math.sin(t * 4.5 + seed);
      drawStar(ctx, x, y, r, r * 0.36, color, alpha);
    }
  }

  function renderCanvas(canvas, nowSec) {
    if (!canvas || !canvas.getContext) return;
    if (canvas.width !== SIZE) canvas.width = SIZE;
    if (canvas.height !== SIZE) canvas.height = SIZE;

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, SIZE, SIZE);

    const kind = canvas.dataset.pxKind;
    const id = canvas.dataset.pxId || '';
    const phase = Number(canvas.dataset.pxPhase || 0) * 1.35;
    const pose = canvas.dataset.pxPose || 'idle';
    const t = typeof nowSec === 'number' ? nowSec : (performance.now() - startMs) * 0.001;

    if (kind === 'hero') {
      const colorHex = canvas.dataset.pxColor || '#3498db';
      const colorDark = canvas.dataset.pxDark || '#1f618d';
      drawHeroPedestal(ctx, colorHex, colorDark, t, phase);

      const img = getReady(`hero_${id}`) || getReady('hero_guerrero');
      if (img) {
        const bob = Math.sin(t * 2.9 + phase) * 3.8;
        const breathe = 1 + Math.sin(t * 2.9 + phase) * 0.015;
        const dx = pose === 'attack' ? 14 : (pose === 'hit' ? -10 : 0);
        const rot = pose === 'attack' ? 0.07 : (pose === 'hit' ? -0.09 : Math.sin(t * 1.45 + phase) * 0.012);

        ctx.save();
        ctx.translate(SIZE * 0.5 + dx, SIZE * 0.91 + bob);
        ctx.rotate(rot);
        ctx.scale(1 / breathe, breathe);
        const drawSize = SIZE * 0.91;
        ctx.drawImage(img, -drawSize * 0.5, -drawSize, drawSize, drawSize);
        ctx.restore();
      }

      if (id === 'mago' || id === 'clerigo' || id === 'paladin') {
        drawAmbientSparkles(ctx, t, phase, id === 'mago' ? '#aef7ff' : '#fff5b8', 3, 0.14, 0.65);
      }

      if (pose === 'attack') {
        drawAttackEffect(ctx, true, colorHex, t);
      }
    } else if (kind === 'enemy') {
      const isBoss = id === 'gargola';
      drawEnemyShadow(ctx, isBoss, t, phase);

      const img = getReady(`enemy_${id}`) || getReady('enemy_goblin');
      if (img) {
        const speed = isBoss ? 2.4 : 3.2;
        const bob = Math.sin(t * speed + phase) * (isBoss ? 5.5 : 4.0);
        const breathe = 1 + Math.sin(t * speed + phase) * 0.018;
        const dx = pose === 'attack' ? -14 : (pose === 'hit' ? 10 : 0);
        const rot = pose === 'attack' ? -0.08 : (pose === 'hit' ? 0.1 : Math.sin(t * 1.6 + phase) * 0.014);

        ctx.save();
        ctx.translate(SIZE * 0.5 + dx, SIZE * 0.91 + bob);
        ctx.rotate(rot);
        ctx.scale(1 / breathe, breathe);
        const drawSize = SIZE * (isBoss ? 0.95 : 0.9);
        ctx.drawImage(img, -drawSize * 0.5, -drawSize, drawSize, drawSize);
        ctx.restore();
      }

      if (isBoss || id === 'momia' || id === 'arana') {
        const sparkCol = isBoss ? '#ffe078' : (id === 'momia' ? '#7dffb3' : '#ffc966');
        drawAmbientSparkles(ctx, t, phase, sparkCol, isBoss ? 4 : 2, 0.12, 0.72);
      }

      if (pose === 'attack') {
        drawAttackEffect(ctx, false, '#ff8a3d', t);
      }
    } else if (kind === 'prop') {
      const img = getReady(`prop_${id}`);

      // Halos y luces ambientales por tipo de prop
      if (id === 'torch') {
        const fl = 0.85 + 0.18 * Math.sin(t * 9.5 + phase) + 0.08 * Math.sin(t * 17 + phase);
        ctx.save();
        const g = ctx.createRadialGradient(SIZE * 0.54, SIZE * 0.52, 8, SIZE * 0.54, SIZE * 0.52, SIZE * 0.48 * fl);
        g.addColorStop(0, 'rgba(255, 245, 190, 0.72)');
        g.addColorStop(0.45, 'rgba(255, 185, 65, 0.35)');
        g.addColorStop(1, 'rgba(255, 140, 20, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(SIZE * 0.54, SIZE * 0.52, SIZE * 0.48 * fl, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (id === 'grand_chest') {
        const pulse = 0.82 + 0.18 * Math.sin(t * 3.4 + phase);
        ctx.save();
        const g = ctx.createRadialGradient(SIZE * 0.5, SIZE * 0.54, 12, SIZE * 0.5, SIZE * 0.54, SIZE * 0.48 * pulse);
        g.addColorStop(0, 'rgba(255, 248, 196, 0.65)');
        g.addColorStop(0.55, 'rgba(247, 190, 62, 0.25)');
        g.addColorStop(1, 'rgba(247, 190, 62, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(SIZE * 0.5, SIZE * 0.54, SIZE * 0.48 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (img) {
        const floatY = (id === 'grand_chest') ? Math.sin(t * 2.8 + phase) * 3.5 : 0;
        const pad = id === 'stairs' ? 8 : 10;
        ctx.drawImage(img, pad, pad + floatY, SIZE - pad * 2, SIZE - pad * 2);
      }

      if (id === 'torch') {
        drawAmbientSparkles(ctx, t, phase, '#fff0a8', 3, 0.08, 0.52);
      } else if (id === 'grand_chest') {
        drawAmbientSparkles(ctx, t, phase, '#fff8c2', 5, 0.06, 0.72);
      } else if (id === 'chest') {
        drawAmbientSparkles(ctx, t, phase, '#fff5bd', 2, 0.14, 0.52);
      } else if (id === 'door') {
        const glowA = 0.28 + 0.22 * Math.sin(t * 3.0 + phase);
        drawStar(ctx, SIZE * 0.58, SIZE * 0.58, 16, 6, '#9cf7ff', glowA);
      }
    }

    // Destello cálido de impacto para pose 'hit'
    if (pose === 'hit') {
      const flash = Math.sin(t * 28) > 0;
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = flash ? 'rgba(255, 92, 72, 0.48)' : 'rgba(255, 250, 232, 0.48)';
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.restore();
    }
  }

  function isElementVisible(el) {
    return !!(el && el.offsetParent !== null);
  }

  function paintAll(nowSec) {
    const t = typeof nowSec === 'number' ? nowSec : (performance.now() - startMs) * 0.001;
    const nodes = document.querySelectorAll('canvas.pixel-sprite');
    for (let i = 0; i < nodes.length; i++) {
      if (isElementVisible(nodes[i])) {
        renderCanvas(nodes[i], t);
      }
    }
  }

  function loop(ts) {
    if (!startMs) startMs = ts;
    paintAll((ts - startMs) * 0.001);
    rafId = window.requestAnimationFrame(loop);
  }

  function startLoop() {
    if (rafId !== null || typeof window === 'undefined') return;
    startMs = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  function installBoardTextures() {
    if (typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--tex-wall', 'url("../assets/tiles/wall.jpg")');
    rootStyle.setProperty('--tex-corridor', 'url("../assets/tiles/corridor.jpg")');
    rootStyle.setProperty('--tex-room', 'url("../assets/tiles/room.jpg")');
  }

  // --- Helpers HTML compatibles con el resto del motor ---
  function escAttr(v) {
    return String(v || '').replace(/"/g, '&quot;');
  }

  function createHeroCanvasHTML(claseId, colorHex, colorOscuro, opts) {
    const o = opts || {};
    const cls = o.className ? `pixel-sprite ${o.className}` : 'pixel-sprite';
    const phase = typeof o.phase === 'number' ? o.phase : ((claseId || '').length % 4);
    const pose = o.pose || 'idle';
    return `<canvas class="${escAttr(cls)}" width="${SIZE}" height="${SIZE}" data-px-kind="hero" data-px-id="${escAttr(claseId || 'guerrero')}" data-px-color="${escAttr(colorHex || '#3498db')}" data-px-dark="${escAttr(colorOscuro || '#1f618d')}" data-px-phase="${phase}" data-px-pose="${escAttr(pose)}"></canvas>`;
  }

  function createEnemyCanvasHTML(enemyId, opts) {
    const o = opts || {};
    const cls = o.className ? `pixel-sprite ${o.className}` : 'pixel-sprite';
    const phase = typeof o.phase === 'number' ? o.phase : ((enemyId || '').length % 4);
    const pose = o.pose || 'idle';
    return `<canvas class="${escAttr(cls)}" width="${SIZE}" height="${SIZE}" data-px-kind="enemy" data-px-id="${escAttr(enemyId || 'goblin')}" data-px-phase="${phase}" data-px-pose="${escAttr(pose)}"></canvas>`;
  }

  function createPropCanvasHTML(propId, opts) {
    const o = opts || {};
    const cls = o.className ? `pixel-sprite ${o.className}` : 'pixel-sprite';
    const phase = typeof o.phase === 'number' ? o.phase : 0;
    return `<canvas class="${escAttr(cls)}" width="${SIZE}" height="${SIZE}" data-px-kind="prop" data-px-id="${escAttr(propId)}" data-px-phase="${phase}"></canvas>`;
  }

  function setPose(target, pose, durationMs) {
    const canvas = target && target.tagName === 'CANVAS'
      ? target
      : (target ? target.querySelector('canvas.pixel-sprite') : null);
    if (!canvas) return;
    canvas.dataset.pxPose = pose || 'idle';
    renderCanvas(canvas);
    if (durationMs && pose !== 'idle') {
      setTimeout(() => {
        if (canvas.dataset.pxPose === pose) {
          canvas.dataset.pxPose = 'idle';
          renderCanvas(canvas);
        }
      }, durationMs);
    }
  }

  function init() {
    installBoardTextures();
    paintAll();
    startLoop();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return {
    init,
    paintAll,
    renderCanvas,
    setPose,
    createHeroCanvasHTML,
    createEnemyCanvasHTML,
    createPropCanvasHTML
  };
})();
