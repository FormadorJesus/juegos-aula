/**
 * duelo_oeste/js/pixel-art.js
 * ============================================================================
 * RENDERIZADOR PIXEL ART 16-BIT:
 * - Pistoleros personalizables (48x56 px): sombrero, piel, poncho/chaleco/
 *   gabardina/bandido, paleta y revólver/carabina
 * - Estados animados: idle, shoot, jam, hurt, defeated, victory
 * - Escenario completo del duelo con bala trazadora, humo, chispas y carteles
 * ============================================================================
 */
(function (root) {
  'use strict';

  const { PixelGrid, createBrush } = root.PixelEngine;
  const CFG = root.WEST_CONFIG;

  function findById(arr, id) {
    return arr.find((x) => x.id === id) || arr[0];
  }

  // ===========================================================================
  // 1. CONSTRUCTOR DE SPRITE DE PISTOLERO 16-BIT (48x56 mirando a la derecha)
  // ===========================================================================
  function buildGunslingerGrid(player, options) {
    const opts = options || {};
    const state = opts.state || 'idle';
    const t = opts.t || 0;
    const facing = opts.facing || 1; // 1 = derecha, -1 = izquierda

    const pal = findById(CFG.paletas, player.paletteId);
    const skin = findById(CFG.pieles, player.skinId);
    const weapon = findById(CFG.armas, player.weaponId);

    const g = new PixelGrid(48, 56);

    // Derrotado: tumbado en el polvo con sombrero caído y estrellas girando
    if (state === 'defeated') {
      // Cuerpo tendido horizontalmente
      g.rect(10, 44, 24, 7, pal.dark);
      g.rect(12, 43, 18, 6, pal.main);
      g.rect(28, 45, 9, 5, '#451a03'); // botas
      g.rect(6, 43, 7, 7, skin.base);  // cabeza
      g.rect(7, 45, 2, 1, '#0f172a');  // ojos X
      g.rect(10, 45, 2, 1, '#0f172a');
      // Sombrero caído al lado
      g.rect(3, 49, 12, 2, '#78350f');
      g.rect(5, 46, 8, 3, '#92400e');
      // Estrellas orbitando sobre la cabeza
      const a1 = t * 5.5;
      const sx1 = Math.round(10 + Math.cos(a1) * 6);
      const sy1 = Math.round(37 + Math.sin(a1) * 2);
      const sx2 = Math.round(10 + Math.cos(a1 + Math.PI) * 6);
      const sy2 = Math.round(37 + Math.sin(a1 + Math.PI) * 2);
      g.rect(sx1, sy1, 2, 2, '#fde047');
      g.rect(sx2, sy2, 2, 2, '#fef08a');

      g.applyOutline('#140c08');
      if (facing < 0) g.mirrorH();
      return g;
    }

    const breathe = state === 'idle' ? Math.round(Math.sin(t * 3.8 + (facing > 0 ? 0 : 1.5)) * 0.7) : 0;
    const hurtShift = state === 'hurt' ? -3 : 0;
    const vicJump = state === 'victory' ? -Math.round(Math.abs(Math.sin(t * 7)) * 3) : 0;
    const ox = hurtShift;
    const oy = breathe + vicJump;
    const flash = state === 'hurt' && Math.floor(t * 24) % 2 === 0;

    const cMain = flash ? '#ffffff' : pal.main;
    const cLight = flash ? '#ffffff' : pal.light;
    const cDark = flash ? '#fde047' : pal.dark;
    const cTrim = pal.trim;

    // --- PIERNAS Y BOTAS VAQUERAS CON ESPUELAS ---
    const stanceW = state === 'shoot' ? 2 : 0;
    g.rect(17 + ox - stanceW, 38 + oy, 5, 11, '#334155');
    g.rect(24 + ox + stanceW, 38 + oy, 5, 11, '#1e293b');
    // Botas de cuero marrón
    g.rect(16 + ox - stanceW, 47 + oy, 7, 5, '#78350f');
    g.rect(24 + ox + stanceW, 47 + oy, 7, 5, '#5c2d16');
    g.hline(16 + ox - stanceW, 51 + oy, 7, '#451a03');
    g.hline(24 + ox + stanceW, 51 + oy, 7, '#451a03');
    // Espuelas doradas
    g.px(15 + ox - stanceW, 50 + oy, '#fde047');
    g.px(23 + ox + stanceW, 50 + oy, '#fde047');

    // --- CINTURÓN CON CARTUCHERA Y HEBILLA ---
    g.rect(16 + ox, 35 + oy, 14, 3, '#451a03');
    g.rect(21 + ox, 35 + oy, 4, 3, '#f59e0b');
    g.px(22 + ox, 36 + oy, '#fef08a');
    // Funda lateral
    g.rect(15 + ox, 36 + oy, 3, 6, '#78350f');

    // --- TORSO SEGÚN ATUENDO ELEGIDO ---
    const wind = Math.round(Math.sin(t * 5.2 + (facing > 0 ? 0 : 2)) * 1);
    if (player.outfitId === 'poncho') {
      // Poncho del Oeste ondeando al viento
      g.rect(15 + ox, 22 + oy, 16, 13, cMain);
      g.rect(16 + ox, 22 + oy, 14, 4, cLight);
      g.hline(15 + ox, 31 + oy, 16, cTrim);
      g.hline(15 + ox, 33 + oy, 16, cDark);
      // Cola ondeante del poncho atrás
      g.rect(12 + ox + wind, 25 + oy, 4, 11, cDark);
      g.rect(13 + ox + wind, 26 + oy, 2, 8, cMain);
    } else if (player.outfitId === 'gabardina') {
      // Gabardina larga de cazarrecompensas
      g.rect(16 + ox, 22 + oy, 14, 14, cDark);
      g.rect(19 + ox, 23 + oy, 8, 12, '#e2e8f0'); // camisa interior
      g.rect(16 + ox, 22 + oy, 4, 13, cMain);
      g.rect(26 + ox, 22 + oy, 4, 13, cMain);
      // Faldón ondeante
      g.rect(13 + ox + wind, 35 + oy, 5, 11, cDark);
      g.rect(14 + ox + wind, 36 + oy, 3, 9, cMain);
    } else if (player.outfitId === 'bandido') {
      // Camisa oscura + pañuelo al cuello
      g.rect(16 + ox, 22 + oy, 14, 13, '#1e293b');
      g.rect(17 + ox, 23 + oy, 12, 11, cDark);
      g.rect(18 + ox, 22 + oy, 10, 5, cMain);
      g.rect(20 + ox, 26 + oy, 6, 3, cLight); // pico pañuelo
    } else {
      // Chaleco de Sheriff sobre camisa clara
      g.rect(16 + ox, 22 + oy, 14, 13, '#f1f5f9');
      g.rect(17 + ox, 22 + oy, 12, 12, cMain);
      g.rect(21 + ox, 23 + oy, 4, 11, '#f8fafc');
      // Estrella de Sheriff en el pecho
      g.rect(25 + ox, 25 + oy, 3, 3, '#fde047');
      g.px(26 + ox, 26 + oy, '#ffffff');
    }

    // --- CABEZA Y ROSTRO ---
    // Cabello largo trenzado si es mujer (100% estilo Oeste clásico)
    if (player.gender === 'f') {
      g.rect(14 + ox, 13 + oy, 5, 11, '#2a1810');
      g.rect(13 + ox, 21 + oy, 4, 6, '#3b2216');
      g.px(15 + ox, 24 + oy, cMain); // cinta del pelo
    }

    g.rect(18 + ox, 12 + oy, 10, 10, skin.base);
    g.vline(18 + ox, 13 + oy, 8, skin.shadow);
    g.hline(19 + ox, 21 + oy, 8, skin.shadow);

    // Pañuelo facial si es bandido
    if (player.outfitId === 'bandido') {
      g.rect(18 + ox, 17 + oy, 10, 5, cMain);
      g.hline(19 + ox, 17 + oy, 8, cTrim);
    } else {
      // Expresión intensa / boca
      g.hline(23 + ox, 19 + oy, 3, skin.shadow);
    }

    // Ojos mirando al rival
    if (state === 'hurt') {
      g.px(24 + ox, 15 + oy, '#0f172a');
      g.px(26 + ox, 16 + oy, '#0f172a');
    } else {
      g.rect(24 + ox, 15 + oy, 2, 2, '#0f172a');
      g.px(25 + ox, 15 + oy, '#ffffff');
    }

    // --- SOMBRERO DEL OESTE (salta ligeramente al recibir impacto) ---
    const hatLift = state === 'hurt' ? -5 : (state === 'victory' ? -2 : 0);
    const hy = oy + hatLift;

    if (player.hatId === 'sheriff') {
      g.rect(12 + ox, 10 + hy, 22, 3, '#78350f');
      g.rect(15 + ox, 5 + hy, 16, 6, '#92400e');
      g.hline(15 + ox, 9 + hy, 16, '#f59e0b');
      g.rect(21 + ox, 6 + hy, 3, 3, '#fde047'); // placa dorada
    } else if (player.hatId === 'forajido') {
      g.rect(11 + ox, 10 + hy, 24, 3, '#1e293b');
      g.rect(16 + ox, 4 + hy, 14, 7, '#0f172a');
      g.hline(16 + ox, 9 + hy, 14, cMain);
    } else if (player.hatId === 'bandana') {
      g.rect(17 + ox, 9 + hy, 12, 4, cMain);
      g.hline(17 + ox, 11 + hy, 12, cTrim);
      // Pluma decorativa
      g.line(16 + ox, 10 + hy, 13 + ox, 4 + hy, '#fde047');
      g.px(13 + ox, 4 + hy, '#ffffff');
    } else {
      // Vaquero clásico
      g.rect(11 + ox, 10 + hy, 24, 3, '#92400e');
      g.hline(12 + ox, 10 + hy, 22, '#d97706');
      g.rect(16 + ox, 5 + hy, 14, 6, '#b45309');
      g.rect(20 + ox, 5 + hy, 5, 2, '#78350f'); // hendidura
      g.hline(16 + ox, 9 + hy, 14, '#451a03');
    }

    // --- BRAZO Y ARMA SEGÚN ESTADO ---
    if (state === 'shoot') {
      // Brazo completamente extendido disparando
      g.rect(26 + ox, 24 + oy, 10, 4, cMain);
      g.rect(35 + ox, 24 + oy, 3, 4, skin.base);
      // Arma apuntando
      if (weapon.id === 'carabina') {
        g.rect(34 + ox, 23 + oy, 12, 3, weapon.col);
        g.hline(37 + ox, 23 + oy, 9, weapon.accent);
      } else {
        g.rect(37 + ox, 22 + oy, 8, 3, weapon.col);
        g.hline(38 + ox, 22 + oy, 7, weapon.accent);
        g.rect(37 + ox, 25 + oy, 3, 3, '#78350f');
      }
    } else if (state === 'victory') {
      // Brazo levantado celebrando
      g.rect(27 + ox, 16 + oy, 4, 10, cMain);
      g.rect(27 + ox, 13 + oy, 4, 4, skin.base);
      g.rect(28 + ox, 7 + oy, 3, 6, weapon.col);
      g.px(29 + ox, 7 + oy, weapon.accent);
    } else if (state === 'jam') {
      // Arma a medio sacar encasquillada + humillo gris
      g.rect(26 + ox, 27 + oy, 7, 4, cMain);
      g.rect(32 + ox, 28 + oy, 5, 3, weapon.col);
      g.circle(37 + ox, 25 + oy, 2, '#94a3b8');
      g.px(39 + ox, 22 + oy, '#cbd5e1');
    } else {
      // En guardia: mano tensa sobre la cartuchera lista para desenfundar
      const twitch = Math.sin(t * 9) > 0.7 ? 1 : 0;
      g.rect(25 + ox, 25 + oy, 4, 9, cMain);
      g.rect(26 + ox + twitch, 33 + oy, 4, 4, skin.base);
    }

    g.applyOutline('#140c08');
    if (facing < 0) g.mirrorH();
    return g;
  }

  function drawGunslingerPreview(canvas, player, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Fondo cálido estilo cartel del Oeste con silueta de atardecer
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3a1a0d');
    grad.addColorStop(0.58, '#8a3d14');
    grad.addColorStop(1, '#4a2511');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(28, 14, 5, 0.55)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h - 12, w * 0.3, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    const grid = buildGunslingerGrid(player, { state: 'idle', t: t || 0, facing: 1 });
    const scale = Math.max(1, Math.floor(Math.min(w / 48, h / 56)));
    const ox = Math.round((w - grid.w * scale) / 2);
    const oy = Math.round((h - grid.h * scale) / 2) + 2;
    grid.render(ctx, ox, oy, scale);
  }

  // ===========================================================================
  // 2. ESCENARIO COMPLETO DEL DUELO CINEMATOGRÁFICO (920×296 HD con lógica 460×148)
  // ===========================================================================
  function drawDuelStage(canvas, state, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    // 1. Panorama HD del Oeste a resolución completa
    const bg = root.WestFondos.get(state.backgroundId);
    bg.draw(ctx, W, H, t);

    // 2. Capa lógica 460×148 escalada limpiamente para mantener física de bala y partículas intactas
    const sx = W / 460;
    const sy = H / 148;
    const w = 460;
    const h = 148;

    ctx.save();
    ctx.scale(sx, sy);
    ctx.imageSmoothingEnabled = false;
    const B = createBrush(ctx, w, h);

    const groundY = Math.round(h * (bg.groundYRatio || 0.76));
    const scale = 2;
    const p1X = Math.round(w * 0.16);
    const p2X = Math.round(w * 0.84);
    const spriteY = groundY - 50 * scale + 16;

    // Sombras proyectadas en el polvo del camino
    B.ellipse(p1X, groundY + 13, 26, 5, '#1c1008', 0.52);
    B.ellipse(p2X, groundY + 13, 26, 5, '#1c1008', 0.52);

    // Pistolero 1 (izquierda mirando a la derecha)
    const g1 = buildGunslingerGrid(state.players[0], {
      state: state.animState[0],
      t,
      facing: 1
    });
    g1.render(ctx, Math.round(p1X - (g1.w * scale) / 2), spriteY, scale);

    // Pistolero 2 (derecha mirando a la izquierda)
    const g2 = buildGunslingerGrid(state.players[1], {
      state: state.animState[1],
      t,
      facing: -1
    });
    g2.render(ctx, Math.round(p2X - (g2.w * scale) / 2), spriteY, scale);

    // Destello cinematográfico de disparo (muzzle flash)
    if (state.muzzleFlash > 0) {
      const shooter = state.lastShooter;
      const mx = shooter === 0 ? p1X + 46 : p2X - 46;
      const my = spriteY + 23 * scale;
      const r = 8 + state.muzzleFlash * 14;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(mx, my, 1, mx, my, r);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(0.45, `rgba(253, 224, 71, ${state.muzzleFlash})`);
      fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bala volando con estela dorada
    if (state.bullet) {
      const b = state.bullet;
      const dir = b.dir;
      B.rect(b.x - dir * 36, b.y - 1, 36, 3, '#fde047', 0.55);
      B.rect(b.x - dir * 18, b.y, 18, 2, '#ffffff', 0.9);
      B.rect(b.x - 3, b.y - 2, 6, 4, '#f59e0b');
      B.rect(b.x - 2, b.y - 1, 4, 2, '#ffffff');
    }

    // Partículas de pólvora, polvo y estrellas
    if (state.particles) {
      state.particles.draw(ctx);
    }

    // Cartel flotante de tiempo de disparo o fallo en el centro del cielo
    if (state.callout && state.callout.life > 0) {
      const c = state.callout;
      const alpha = Math.max(0, Math.min(1, c.life / 0.35));
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090d16';
      ctx.fillText(c.text, Math.round(w / 2) + 1, 25);
      ctx.fillStyle = c.color || '#fde047';
      ctx.fillText(c.text, Math.round(w / 2), 24);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  root.WestPixelArt = {
    drawGunslingerPreview,
    drawDuelStage
  };
})(typeof window !== 'undefined' ? window : globalThis);
