/**
 * plantilla_juego_normal/js/pixel-art.js
 * ============================================================================
 * SPRITES 16-BIT ANIMADOS DE PARTICIPANTES (48x56) Y RENDER DE ESCENARIO
 * ============================================================================
 * Dibuja personajes pixel-art detallados con contorno automático 1px,
 * sombreado en 3 tonos, parpadeo, capa ondeante, 4 arquetipos, 4 tocados,
 * 4 accesorios, 6 paletas de color y 4 tonos de piel.
 */
(function (root) {
  'use strict';

  const PE = root.PixelEngine;
  const CFG = root.NormalGameConfig;

  const SPRITE_W = 48;
  const SPRITE_H = 56;

  const METAL = {
    light: '#f1f5f9',
    base: '#94a3b8',
    dark: '#475569',
    goldL: '#fef08a',
    gold: '#f59e0b',
    goldD: '#92400e',
    leather: '#78350f',
    leatherL: '#b45309',
    leatherD: '#451a03',
    outline: '#101522'
  };

  /**
   * Construye un PixelGrid 48x56 del participante en el estado y tiempo indicados.
   * @param {Object} p - Participante ({ paleta, piel, arquetipo, tocado, accesorio })
   * @param {Object} [opts] - { state: 'idle'|'action'|'hurt'|'victory', t: number, facing: 1|-1 }
   */
  function buildCharacterGrid(p, opts) {
    const o = Object.assign({ state: 'idle', t: 0, facing: 1 }, opts || {});
    const g = new PE.PixelGrid(SPRITE_W, SPRITE_H);
    const pal = CFG.getPalette(p.paleta);
    const skin = CFG.getSkin(p.piel);
    const t = o.t || 0;

    const isVictory = o.state === 'victory';
    const isAction = o.state === 'action';
    const isHurt = o.state === 'hurt';

    // Cinemática por fotogramas discretos (estilo 16-bit)
    const breathe = Math.round(Math.sin(t * 4.2)) > 0 ? 1 : 0;
    const jumpY = isVictory
      ? -Math.round(Math.abs(Math.sin(t * 7.5)) * 7)
      : (isAction ? -2 : 0);
    const bodyY = 18 + breathe + jumpY;
    const headY = 7 + breathe + jumpY;
    const hurtShift = isHurt ? Math.round(Math.sin(t * 36) * 2) : 0;
    const cx = 23 + hurtShift;

    // 1. CAPA / BUFANDA ONDEANTE DETRÁS DEL CUERPO
    const capeWave = Math.round(Math.sin(t * 5.2) * 1.4);
    const capeLen = p.arquetipo === 'mago' ? 22 : (p.arquetipo === 'caballero' ? 19 : 14);
    for (let dy = 0; dy < capeLen; dy++) {
      const sway = Math.round((dy / capeLen) * (capeWave - 2));
      const wCape = 9 + Math.floor(dy * 0.25);
      g.hline(cx - 7 + sway, bodyY + 4 + dy, wCape, pal.dark);
      g.hline(cx - 6 + sway, bodyY + 4 + dy, Math.max(2, wCape - 3), pal.main);
    }

    // 2. PIERNAS Y BOTAS 16-BIT
    const legY = bodyY + 17;
    const leftLegOff = isVictory ? -1 : 0;
    const rightLegOff = isVictory ? -1 : 0;
    // Pantalón / grebas
    g.rect(cx - 5, legY + leftLegOff, 4, 8, p.arquetipo === 'caballero' ? METAL.base : '#1e293b');
    g.rect(cx + 2, legY + rightLegOff, 4, 8, p.arquetipo === 'caballero' ? METAL.base : '#1e293b');
    g.vline(cx - 5, legY + leftLegOff, 7, p.arquetipo === 'caballero' ? METAL.light : '#334155');
    g.vline(cx + 2, legY + rightLegOff, 7, p.arquetipo === 'caballero' ? METAL.light : '#334155');
    // Botas reforzadas
    g.rect(cx - 6, legY + 7 + leftLegOff, 6, 4, METAL.leather);
    g.hline(cx - 6, legY + 7 + leftLegOff, 5, METAL.leatherL);
    g.hline(cx - 6, legY + 10 + leftLegOff, 6, METAL.leatherD);

    g.rect(cx + 1, legY + 7 + rightLegOff, 6, 4, METAL.leather);
    g.hline(cx + 1, legY + 7 + rightLegOff, 5, METAL.leatherL);
    g.hline(cx + 1, legY + 10 + rightLegOff, 6, METAL.leatherD);

    // 3. TORSO SEGÚN ARQUETIPO
    if (p.arquetipo === 'caballero') {
      // Coraza de acero con tabardo del color del equipo
      g.rect(cx - 7, bodyY + 2, 15, 15, METAL.base);
      g.rect(cx - 6, bodyY + 3, 13, 6, METAL.light);
      g.rect(cx - 3, bodyY + 3, 7, 14, pal.main);
      g.vline(cx, bodyY + 4, 12, pal.accent);
      // Hombreras blindadas
      g.rect(cx - 10, bodyY + 2, 4, 6, METAL.light);
      g.rect(cx - 10, bodyY + 5, 4, 3, METAL.dark);
      g.rect(cx + 7, bodyY + 2, 4, 6, METAL.light);
      g.rect(cx + 7, bodyY + 5, 4, 3, METAL.dark);
    } else if (p.arquetipo === 'mago') {
      // Túnica larga con ribete dorado y runas
      g.rect(cx - 7, bodyY + 2, 15, 19, pal.main);
      g.rect(cx - 6, bodyY + 3, 6, 17, pal.light);
      g.rect(cx + 3, bodyY + 3, 4, 17, pal.dark);
      g.vline(cx, bodyY + 2, 19, METAL.gold);
      g.hline(cx - 7, bodyY + 20, 15, METAL.gold);
      // Cuello místico
      g.rect(cx - 6, bodyY + 1, 13, 3, pal.accent);
    } else if (p.arquetipo === 'ingeniero') {
      // Chaleco técnico con núcleo luminoso y correas
      g.rect(cx - 7, bodyY + 2, 15, 15, '#334155');
      g.rect(cx - 6, bodyY + 3, 13, 13, pal.main);
      g.rect(cx - 5, bodyY + 3, 3, 13, pal.dark);
      g.rect(cx + 3, bodyY + 3, 3, 13, pal.dark);
      // Núcleo energético en el pecho
      g.rect(cx - 2, bodyY + 6, 5, 5, '#0f172a');
      g.rect(cx - 1, bodyY + 7, 3, 3, '#38bdf8');
      g.px(cx, bodyY + 8, '#ffffff');
    } else {
      // Explorador: túnica aventurera + bandolera de cuero
      g.rect(cx - 7, bodyY + 2, 15, 15, pal.main);
      g.rect(cx - 6, bodyY + 3, 6, 13, pal.light);
      g.rect(cx + 3, bodyY + 3, 4, 13, pal.dark);
      g.line(cx - 6, bodyY + 3, cx + 6, bodyY + 14, METAL.leatherL);
      g.line(cx - 6, bodyY + 4, cx + 5, bodyY + 14, METAL.leather);
      // Pañuelo al cuello
      g.rect(cx - 6, bodyY + 1, 13, 3, pal.accent);
    }

    // Cinturón con hebilla dorada
    g.rect(cx - 7, bodyY + 14, 15, 3, METAL.leatherD);
    g.hline(cx - 7, bodyY + 14, 15, METAL.leather);
    g.rect(cx - 2, bodyY + 14, 5, 3, METAL.gold);
    g.px(cx, bodyY + 15, METAL.goldL);

    // 4. BRAZOS Y MANOS
    const armLift = isAction ? -5 : (isVictory ? -7 : 0);
    // Brazo izquierdo
    g.rect(cx - 10, bodyY + 5 + Math.min(0, armLift), 3, 9, pal.dark);
    g.rect(cx - 10, bodyY + 12 + armLift, 3, 3, skin.base);
    // Brazo derecho (sostiene accesorio)
    const rHandX = cx + 8 + (isAction ? 2 : 0);
    const rHandY = bodyY + 11 + armLift;
    g.rect(cx + 8, bodyY + 5 + Math.round(armLift * 0.6), 3, 8, pal.light);
    g.rect(rHandX, rHandY, 3, 3, skin.base);

    // 5. CABEZA Y ROSTRO EXPRESIVO
    g.rect(cx - 6, headY + 2, 13, 11, skin.base);
    g.rect(cx - 5, headY + 1, 11, 12, skin.base);
    g.rect(cx - 5, headY + 2, 4, 9, skin.light);
    g.rect(cx + 4, headY + 3, 3, 9, skin.shadow);
    // Rubor sutil en mejillas
    g.px(cx - 4, headY + 9, '#f472b6');
    g.px(cx + 4, headY + 9, '#f472b6');

    // Ojos (con parpadeo periódico o gesto según estado)
    const isBlinking = !isAction && !isHurt && (t % 3.8) > 3.65;
    if (isHurt) {
      // Ojos cerrados en X/V
      g.hline(cx - 4, headY + 7, 3, '#0f172a');
      g.hline(cx + 2, headY + 7, 3, '#0f172a');
      g.hline(cx - 1, headY + 10, 3, '#7f1d1d');
    } else if (isBlinking) {
      g.hline(cx - 4, headY + 8, 3, '#0f172a');
      g.hline(cx + 2, headY + 8, 3, '#0f172a');
    } else {
      g.rect(cx - 4, headY + 6, 3, 3, '#0f172a');
      g.px(cx - 4, headY + 6, '#ffffff');
      g.rect(cx + 2, headY + 6, 3, 3, '#0f172a');
      g.px(cx + 2, headY + 6, '#ffffff');
      // Sonrisa en victoria / acción
      if (isVictory || isAction) {
        g.hline(cx - 1, headY + 10, 3, '#991b1b');
        g.px(cx, headY + 10, '#ffffff');
      } else {
        g.hline(cx - 1, headY + 10, 3, skin.shadow);
      }
    }

    // 6. CABELLO / TOCADO / CASCO
    const hairMain = pal.id === 'ambar' ? '#451a03' : '#1e293b';
    const hairLight = pal.id === 'ambar' ? '#78350f' : '#475569';
    if (p.tocado === 'ninguno') {
      // Cabello estilizado con flequillo
      g.rect(cx - 7, headY - 1, 15, 4, hairMain);
      g.rect(cx - 5, headY - 2, 11, 2, hairLight);
      g.rect(cx - 7, headY + 2, 2, 5, hairMain);
      g.rect(cx + 6, headY + 2, 2, 5, hairMain);
      g.px(cx - 3, headY + 2, hairMain);
      g.px(cx + 1, headY + 2, hairMain);
      // Cinta de aventurero
      g.hline(cx - 6, headY + 2, 13, pal.accent);
    } else if (p.tocado === 'casco_alado') {
      // Casco 16-bit de acero con cresta y alitas laterales
      g.rect(cx - 7, headY - 1, 15, 5, METAL.base);
      g.rect(cx - 5, headY - 2, 11, 3, METAL.light);
      g.hline(cx - 6, headY + 3, 13, METAL.gold);
      // Cresta del equipo
      g.rect(cx - 1, headY - 5, 3, 4, pal.main);
      g.px(cx, headY - 5, pal.light);
      // Alitas blancas
      g.rect(cx - 10, headY - 1, 3, 4, '#f8fafc');
      g.px(cx - 11, headY - 2, '#e2e8f0');
      g.rect(cx + 8, headY - 1, 3, 4, '#f8fafc');
      g.px(cx + 11, headY - 2, '#e2e8f0');
    } else if (p.tocado === 'corona') {
      // Cabello + Corona dorada real con gema
      g.rect(cx - 7, headY, 15, 3, hairMain);
      g.rect(cx - 6, headY - 3, 13, 4, METAL.gold);
      g.hline(cx - 6, headY - 3, 13, METAL.goldL);
      g.rect(cx - 6, headY - 5, 2, 2, METAL.goldL);
      g.rect(cx - 1, headY - 6, 3, 3, METAL.goldL);
      g.rect(cx + 5, headY - 5, 2, 2, METAL.goldL);
      g.px(cx, headY - 2, pal.main);
      g.px(cx - 4, headY - 2, '#38bdf8');
      g.px(cx + 4, headY - 2, '#38bdf8');
    } else if (p.tocado === 'visor') {
      // Casco ligero + visor luminoso cian 16-bit
      g.rect(cx - 7, headY - 1, 15, 5, '#1e293b');
      g.rect(cx - 5, headY - 2, 11, 2, '#475569');
      g.rect(cx - 6, headY + 5, 13, 4, '#0f172a');
      g.rect(cx - 5, headY + 6, 11, 2, '#22d3ee');
      g.hline(cx - 4, headY + 6, 4, '#e0f2fe');
      // Antena lateral
      g.vline(cx - 8, headY - 3, 7, METAL.base);
      g.px(cx - 8, headY - 4, Math.sin(t * 6) > 0 ? '#fde047' : '#38bdf8');
    }

    // 7. ACCESORIO / EQUIPO EN MANO
    if (p.accesorio === 'espada') {
      // Espada rúnica con destello
      const sx = rHandX + 2;
      const sy = rHandY;
      g.rect(sx - 2, sy - 1, 5, 2, METAL.gold);
      g.vline(sx, sy + 1, 3, METAL.leather);
      g.rect(sx - 1, sy - 14, 3, 13, METAL.base);
      g.vline(sx - 1, sy - 13, 12, METAL.light);
      g.px(sx, sy - 15, '#ffffff');
      if (isAction || Math.sin(t * 5) > 0.65) {
        g.px(sx, sy - 10, '#38bdf8');
        g.px(sx, sy - 6, '#38bdf8');
      }
    } else if (p.accesorio === 'baculo') {
      // Báculo de madera noble + orbe de cristal animado
      const bx = rHandX + 2;
      const by = rHandY + 7;
      g.vline(bx, by - 22, 23, METAL.leatherL);
      g.vline(bx + 1, by - 22, 23, METAL.leatherD);
      const orbY = by - 25 + Math.round(Math.sin(t * 5) * 0.7);
      g.circle(bx, orbY, 3, pal.accent);
      g.circle(bx, orbY, 2, '#38bdf8');
      g.px(bx - 1, orbY - 1, '#ffffff');
    } else if (p.accesorio === 'escudo') {
      // Escudo heráldico en brazo izquierdo
      const ex = cx - 14;
      const ey = bodyY + 6 + Math.min(0, armLift);
      g.rect(ex, ey, 9, 11, METAL.gold);
      g.rect(ex + 1, ey + 1, 7, 9, pal.main);
      g.vline(ex + 4, ey + 2, 7, pal.accent);
      g.hline(ex + 2, ey + 5, 5, pal.accent);
      g.rect(ex + 2, ey + 11, 5, 2, METAL.gold);
      g.rect(ex + 3, ey + 13, 3, 1, METAL.goldD);
    } else if (p.accesorio === 'llave') {
      // Llave estelar / herramienta dorada de ingeniero
      const kx = rHandX + 2;
      const ky = rHandY;
      g.rect(kx - 1, ky - 11, 3, 13, METAL.gold);
      g.vline(kx - 1, ky - 10, 11, METAL.goldL);
      g.circle(kx, ky - 13, 3, METAL.goldL);
      g.px(kx, ky - 13, '#38bdf8');
      g.rect(kx + 2, ky - 5, 3, 2, METAL.gold);
      g.rect(kx + 2, ky - 2, 2, 2, METAL.goldD);
    }

    // 8. CONTORNO PIXEL-ART 1PX
    g.applyOutline(METAL.outline);

    // 9. DESTELLOS DE ACCIÓN / VICTORIA (ENCIMA DEL CONTORNO)
    if (isAction || isVictory) {
      const sparkOffset = Math.round(Math.sin(t * 10) * 2);
      g.px(cx - 14, headY + sparkOffset, '#fef08a');
      g.px(cx + 15, headY - sparkOffset, '#38bdf8');
      g.px(cx, headY - 8 - Math.abs(sparkOffset), '#ffffff');
    }

    if (o.facing === -1) {
      g.mirrorH();
    }

    return g;
  }

  /**
   * Dibuja un participante en un canvas de vista previa (ej. tarjeta de personalización).
   */
  function renderPreview(canvas, participant, bgId, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Fondo miniatura sutil del escenario elegido
    if (bgId && root.PixelFondos) {
      root.PixelFondos.draw(ctx, bgId, w, h, t || 0);
      // Oscurecido muy ligero para destacar el sprite
      ctx.fillStyle = 'rgba(10, 15, 28, 0.18)';
      ctx.fillRect(0, 0, w, h);
    }

    // Sombra ovalada en el suelo
    const sx = Math.round((w - SPRITE_W) / 2);
    const sy = Math.round(h - SPRITE_H - 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(sx + 13, sy + SPRITE_H - 9, 22, 4);
    ctx.fillRect(sx + 16, sy + SPRITE_H - 10, 16, 6);

    const grid = buildCharacterGrid(participant, { state: 'idle', t: t || 0 });
    grid.render(ctx, sx, sy, 1);
  }

  /**
   * Renderiza el escenario completo en vivo (360x180):
   * fondo animado + todos los participantes + puntero de turno + partículas + textos flotantes.
   */
  function renderStage(canvas, state) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const w = canvas.width;
    const h = canvas.height;
    const t = state.time || 0;

    // 1. Fondo animado 16-bit
    const bg = root.PixelFondos.get(state.fondoId);
    root.PixelFondos.draw(ctx, state.fondoId, w, h, t);
    const groundY = Math.round(h * ((bg && bg.groundYRatio) || 0.78));

    // 2. Posicionar participantes de forma equilibrada sobre la plataforma
    const participants = state.participants || [];
    const count = participants.length;
    const spacing = w / (count + 1);

    participants.forEach((p, idx) => {
      const centerX = Math.round(spacing * (idx + 1));
      const pal = CFG.getPalette(p.paleta);
      const isActive = idx === state.activeIndex;
      const animState = (p.animUntil && t < p.animUntil) ? p.animState : 'idle';
      const footY = groundY + 12;

      // Aro pulsante bajo el participante activo
      if (isActive) {
        const pulse = Math.round(Math.sin(t * 6) * 2);
        ctx.fillStyle = pal.accent;
        ctx.globalAlpha = 0.3;
        ctx.fillRect(centerX - 18 - pulse, footY - 4, 36 + pulse * 2, 7);
        ctx.globalAlpha = 0.85;
        ctx.fillRect(centerX - 15, footY - 3, 30, 1);
        ctx.fillRect(centerX - 15, footY + 2, 30, 1);
        ctx.globalAlpha = 1;
      }

      // Sombra en el suelo
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(centerX - 11, footY - 3, 22, 4);
      ctx.fillRect(centerX - 8, footY - 4, 16, 6);

      // Sprite 16-bit del participante
      const facing = (count >= 2 && idx >= Math.ceil(count / 2)) ? -1 : 1;
      const grid = buildCharacterGrid(p, { state: animState, t: t + idx * 0.4, facing });
      const drawX = centerX - Math.floor(SPRITE_W / 2);
      const drawY = footY - SPRITE_H + 8;
      grid.render(ctx, drawX, drawY, 1);

      // Flecha dorada flotante sobre el participante activo
      if (isActive) {
        const arrowY = drawY - 6 + Math.round(Math.sin(t * 7) * 2);
        ctx.fillStyle = '#101522';
        ctx.fillRect(centerX - 5, arrowY - 1, 10, 3);
        ctx.fillRect(centerX - 3, arrowY + 2, 6, 2);
        ctx.fillRect(centerX - 1, arrowY + 4, 2, 2);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(centerX - 4, arrowY, 8, 2);
        ctx.fillRect(centerX - 2, arrowY + 2, 4, 2);
        ctx.fillRect(centerX, arrowY + 4, 1, 1);
      }

      // Etiqueta compacta con nombre y puntuación bajo los pies
      const label = `${p.nombre.slice(0, 10)} · ${p.score}`;
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const tw = Math.min(82, Math.ceil(ctx.measureText(label).width) + 8);
      const pillY = Math.min(h - 14, footY + 6);
      ctx.fillStyle = isActive ? pal.dark : 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(centerX - Math.floor(tw / 2), pillY, tw, 11);
      ctx.strokeStyle = isActive ? pal.accent : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(centerX - Math.floor(tw / 2) + 0.5, pillY + 0.5, tw - 1, 10);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, centerX, pillY + 8);
    });

    // 3. Partículas pixel-art
    if (state.particles) {
      state.particles.draw(ctx);
    }

    // 4. Textos flotantes (+100 PTS, ¡RACHA!, etc.)
    if (state.floats && state.floats.length) {
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      state.floats.forEach((f) => {
        const alpha = Math.max(0, Math.min(1, f.life / 0.5));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#0f172a';
        ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
        ctx.fillStyle = f.color || '#fde047';
        ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
      });
      ctx.globalAlpha = 1;
    }
  }

  root.PixelArt = {
    SPRITE_W,
    SPRITE_H,
    buildCharacterGrid,
    renderPreview,
    renderStage
  };
})(typeof window !== 'undefined' ? window : globalThis);
