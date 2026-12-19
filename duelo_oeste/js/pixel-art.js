/**
 * duelo_oeste/js/pixel-art.js
 * ============================================================================
 * RENDERIZADOR CINEMATOGRÁFICO PELÍCULA DEL OESTE (32-BIT HD MODULAR)
 * ============================================================================
 * Compone en tiempo real pistoleros y pistoleras HD (2 géneros × 4 atuendos ×
 * 6 paletas de color × 4 tonos de piel × 4 sombreros × 4 armas de fuego)
 * sobre los 5 panoramas cinematográficos del Viejo Oeste.
 */
(function (root) {
  'use strict';

  const CFG = root.WEST_CONFIG;
  const ASSETS = {};
  const TINT_CACHE = new Map();

  // Precargar todos los sprites HD modulares del Oeste
  ['poncho', 'chaleco', 'gabardina', 'bandido'].forEach((o) => {
    ['m', 'f'].forEach((g) => {
      const im = new Image();
      im.src = `./assets/outfits/${o}_${g}.png`;
      ASSETS[`outfit:${o}:${g}`] = im;
    });
  });
  ['vaquero', 'sheriff', 'forajido', 'bandana'].forEach((h) => {
    const im = new Image();
    im.src = `./assets/hats/${h}.png`;
    ASSETS[`hat:${h}`] = im;
  });
  ['revolver', 'oro', 'plata', 'carabina'].forEach((w) => {
    const im = new Image();
    im.src = `./assets/weapons/${w}.png`;
    ASSETS[`weapon:${w}`] = im;
  });

  function getImg(key) {
    const im = ASSETS[key];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  function hexToRgb(hex) {
    const h = String(hex || '#dc2626').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Factores de tono de piel (respecto al tono base dorado/claro del sprite original)
  const SKIN_MULT = {
    claro:  [1.06, 1.04, 1.02],
    dorado: [0.96, 0.90, 0.82],
    bronce: [0.80, 0.69, 0.58],
    oscuro: [0.58, 0.46, 0.37]
  };

  /**
   * Recolorea en caché la prenda carmesí principal (poncho/chaleco/gabardina/pañuelo)
   * a cualquiera de las 6 paletas de WEST_CONFIG y ajusta el tono de piel sin manchar
   * botas, cuero ni sombras.
   */
  function getTintedOutfit(outfitId, gender, paletteId, skinId) {
    const gKey = gender === 'f' ? 'f' : 'm';
    const oKey = outfitId || 'poncho';
    const pKey = paletteId || 'carmesi';
    const sKey = skinId || 'claro';
    const baseImg = getImg(`outfit:${oKey}:${gKey}`);
    if (!baseImg) return null;

    if (pKey === 'carmesi' && sKey === 'claro') return baseImg;

    const cacheKey = `${oKey}:${gKey}:${pKey}:${sKey}`;
    if (TINT_CACHE.has(cacheKey)) return TINT_CACHE.get(cacheKey);

    const pal = (CFG.paletas || []).find((p) => p.id === pKey);
    const [tr, tg, tb] = pal ? hexToRgb(pal.main) : [220, 38, 38];
    const [sr, sg, sb] = SKIN_MULT[sKey] || SKIN_MULT.claro;

    const off = document.createElement('canvas');
    off.width = 256;
    off.height = 256;
    const octx = off.getContext('2d');
    octx.drawImage(baseImg, 0, 0, 256, 256);

    const imgData = octx.getImageData(0, 0, 256, 256);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a < 20) continue;
      const r = d[i] / 255;
      const g = d[i + 1] / 255;
      const b = d[i + 2] / 255;
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const df = mx - mn;
      const sat = mx > 0.001 ? df / mx : 0;

      const py = (i >> 2) >> 8; // y en 256×256

      // 1. Prenda carmesí del Oeste (excluyendo rostro/barbilla py < 66) -> nueva paleta elegida
      if (pKey !== 'carmesi' && py >= 66 && sat > 0.48 && r === mx && r > g * 1.82 && g < 0.35 && b < 0.32) {
        const lum = Math.min(1.28, (0.34 * r + 0.52 * g + 0.14 * b) * 1.65);
        d[i]     = Math.min(255, Math.round(tr * lum));
        d[i + 1] = Math.min(255, Math.round(tg * lum));
        d[i + 2] = Math.min(255, Math.round(tb * lum));
        continue;
      }

      // 2. Piel (rostro y manos en parte superior del sprite) -> ajuste suave de tono
      if (sKey !== 'claro') {
        if (py < 138 && r > 0.55 && g > 0.32 && b > 0.20 && r > g && g > b && (r - b) > 0.12 && (r - b) < 0.46 && sat < 0.56) {
          d[i]     = Math.min(255, Math.round(d[i] * sr));
          d[i + 1] = Math.min(255, Math.round(d[i + 1] * sg));
          d[i + 2] = Math.min(255, Math.round(d[i + 2] * sb));
        }
      }
    }

    octx.putImageData(imgData, 0, 0);
    if (TINT_CACHE.size > 64) TINT_CACHE.clear();
    TINT_CACHE.set(cacheKey, off);
    return off;
  }

  // Calibración exacta sobre lienzo base 256×256 (mirando hacia la derecha)
  const HAT_POS = {
    vaquero:  { sz: 74, x: 63, y: -6 },
    sheriff:  { sz: 74, x: 63, y: -6 },
    forajido: { sz: 70, x: 65, y: -10 },
    bandana:  { sz: 54, x: 73, y: 6 }
  };

  const WEAPON_POS = {
    revolver: { w: 62, h: 42, x: 171, y: 55 },
    oro:      { w: 62, h: 42, x: 171, y: 55 },
    plata:    { w: 62, h: 42, x: 171, y: 55 },
    carabina: { w: 100, h: 66, x: 152, y: 42 }
  };

  function drawHDGunslinger(ctx, player, cx, bottomY, size, opts) {
    const o = opts || {};
    const state = o.state || 'idle';
    const t = o.t || 0;
    const facing = o.facing || 1;
    const gKey = player.gender === 'f' ? 'f' : 'm';

    const bodyImg = getTintedOutfit(player.outfitId, gKey, player.paletteId, player.skinId);
    const hatImg = getImg(`hat:${player.hatId || 'vaquero'}`);
    const weapImg = getImg(`weapon:${player.weaponId || 'revolver'}`);
    if (!bodyImg) return;

    const scale = size / 256;
    const phase = facing > 0 ? 0 : 1.7;

    let offsetX = 0;
    let offsetY = Math.sin(t * 3.6 + phase) * 2.2;
    let bodyTilt = 0;
    let hatLift = 0;
    let weapRecoilX = 0;
    let weapRecoilRot = 0;

    if (state === 'shoot') {
      offsetX = -6;
      weapRecoilX = -8;
      weapRecoilRot = -0.18;
    } else if (state === 'jam') {
      offsetX = Math.sin(t * 36) * 3;
      weapRecoilRot = 0.24;
    } else if (state === 'hurt') {
      offsetX = -16;
      bodyTilt = -0.14;
      hatLift = -22;
    } else if (state === 'victory') {
      offsetY = -Math.abs(Math.sin(t * 6.5)) * 14;
      hatLift = -4;
      weapRecoilRot = -0.35;
    } else if (state === 'defeated') {
      offsetY = 58;
      bodyTilt = -1.32;
      hatLift = -14;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // Sombra cálida en el polvo del Oeste
    ctx.fillStyle = 'rgba(22, 11, 4, 0.52)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY, size * (state === 'defeated' ? 0.34 : 0.25), size * 0.052, 0, 0, Math.PI * 2);
    ctx.fill();

    // Posicionar anclado a los pies
    ctx.translate(cx, bottomY);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.scale(scale, scale);

    // Aura dorada de victoria
    if (state === 'victory') {
      const ag = ctx.createRadialGradient(0, -120, 12, 0, -120, 112);
      ag.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
      ag.addColorStop(0.55, 'rgba(245, 158, 11, 0.16)');
      ag.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, -120, 112, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(offsetX, offsetY);
    ctx.rotate(bodyTilt);
    ctx.translate(-118, -244);

    // 1. Cuerpo y atuendo del Oeste
    ctx.drawImage(bodyImg, 0, 0, 256, 256);

    // 2. Arma de fuego en la mano derecha extendida
    if (weapImg && state !== 'defeated') {
      const wp = WEAPON_POS[player.weaponId || 'revolver'] || WEAPON_POS.revolver;
      ctx.save();
      ctx.translate(184 + weapRecoilX, 74);
      const sway = state === 'idle' ? Math.sin(t * 3.6 + phase) * 0.035 : 0;
      ctx.rotate(weapRecoilRot + sway);
      ctx.drawImage(weapImg, wp.x - 184, wp.y - 74, wp.w, wp.h);
      ctx.restore();
    }

    // 3. Sombrero del Oeste
    if (hatImg) {
      const hp = HAT_POS[player.hatId || 'vaquero'] || HAT_POS.vaquero;
      const hy = hp.y + (gKey === 'f' ? 2 : 0) + hatLift;
      ctx.drawImage(hatImg, hp.x, hy, hp.sz, hp.sz);
    }

    // 4. Humo gris de arma encasquillada
    if (state === 'jam') {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
      for (let i = 0; i < 3; i++) {
        const p = ((t * 1.8 + i * 0.33) % 1);
        ctx.globalAlpha = (1 - p) * 0.7;
        ctx.beginPath();
        ctx.arc(218 + Math.sin(t * 6 + i) * 6, 66 - p * 32, 6 + p * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 5. Estrellas doradas girando si está derrotado
    if (state === 'defeated') {
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(102 + Math.cos(a) * 28, 30 + Math.sin(a) * 10, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Destello cálido al recibir impacto
    if (state === 'hurt' && Math.floor(t * 18) % 2 === 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawGunslingerPreview(canvas, player, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Fondo cálido estilo cartel de película del Oeste
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3a1a0d');
    grad.addColorStop(0.55, '#8c4218');
    grad.addColorStop(1, '#3d1f0d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const sun = ctx.createRadialGradient(w * 0.5, h * 0.32, 4, w * 0.5, h * 0.32, w * 0.65);
    sun.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
    sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    const spriteSize = Math.min(w, h) * 0.96;
    drawHDGunslinger(ctx, player, w * 0.44, h * 0.92, spriteSize, {
      state: 'idle',
      t: t || 0,
      facing: 1
    });
  }

  // ===========================================================================
  // 2. ESCENARIO COMPLETO DEL DUELO CINEMATOGRÁFICO (920×296 HD)
  // ===========================================================================
  function drawDuelStage(canvas, state, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    // 1. Panorama HD del Oeste a resolución completa
    const bg = root.WestFondos.get(state.backgroundId);
    bg.draw(ctx, W, H, t);

    const groundY = Math.round(H * (bg.groundYRatio || 0.76)) + Math.round(H * 0.08);
    const fighterSize = Math.round(H * 0.74);
    const p1X = Math.round(W * 0.16);
    const p2X = Math.round(W * 0.84);

    // 2. Ambos pistoleros HD enfrentados en el polvo del camino
    drawHDGunslinger(ctx, state.players[0], p1X, groundY, fighterSize, {
      state: state.animState[0],
      t,
      facing: 1
    });
    drawHDGunslinger(ctx, state.players[1], p2X, groundY, fighterSize, {
      state: state.animState[1],
      t,
      facing: -1
    });

    // 3. Efectos de disparo, bala trazadora y partículas en espacio lógico 460×148 escalado a W×H
    const sx = W / 460;
    const sy = H / 148;
    ctx.save();
    ctx.scale(sx, sy);

    // Destello cinematográfico de cañón (muzzle flash)
    if (state.muzzleFlash > 0) {
      const shooter = state.lastShooter;
      const mx = shooter === 0 ? 460 * 0.16 + 44 : 460 * 0.84 - 44;
      const my = (groundY / sy) - (fighterSize / sy) * 0.66;
      const r = 10 + state.muzzleFlash * 16;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(mx, my, 1, mx, my, r);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(0.42, `rgba(253, 224, 71, ${state.muzzleFlash})`);
      fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bala trazadora dorada
    if (state.bullet) {
      const b = state.bullet;
      const dir = b.dir;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.fillRect(b.x - dir * 38, b.y - 1.2, 38, 2.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(b.x - dir * 18, b.y - 0.8, 18, 1.8);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(b.x - 3, b.y - 2, 6, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(b.x - 2, b.y - 1, 4, 2);
    }

    // Partículas de pólvora, chispas y polvo
    if (state.particles) {
      state.particles.draw(ctx);
    }

    // Cartel flotante de tiempo de disparo en lo alto del cielo
    if (state.callout && state.callout.life > 0) {
      const c = state.callout;
      const alpha = Math.max(0, Math.min(1, c.life / 0.35));
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 12px "Rye", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(12, 7, 4, 0.85)';
      ctx.fillText(c.text, 231, 25);
      ctx.fillStyle = c.color || '#fde047';
      ctx.fillText(c.text, 230, 24);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  root.WestPixelArt = {
    drawGunslingerPreview,
    drawDuelStage
  };
})(typeof window !== 'undefined' ? window : globalThis);
