/**
 * invasion_alien/js/pixel-art.js
 * ============================================================================
 * RENDERIZADOR PIXEL ART 16-BIT:
 * - Turbina Generadora de Energía (con rotor giratorio, bobinas y arcos)
 * - 4 Modelos de Torres Defensivas + indicadores visuales de mejoras instaladas
 * - 6 Tipos de Alienígenas Invasores animados + escarcha/veneno/escudos
 * - Campo de Batalla de 4 Carriles Verticales, proyectiles, enlaces y efectos
 * ============================================================================
 */
(function (root) {
  'use strict';

  const { PixelGrid, createBrush } = root.PixelEngine;

  // ===========================================================================
  // 1. TURBINA GENERADORA DE ENERGÍA (Canvas 220x96 en el panel izquierdo)
  // ===========================================================================
  function drawTurbineCanvas(canvas, state, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const w = canvas.width;
    const h = canvas.height;
    const B = createBrush(ctx, w, h);

    const pal = state.palette || { main: '#0ea5e9', light: '#7dd3fc', dark: '#0369a1', glow: '#38bdf8' };
    const rpm = state.turbineRpm || 0.25;         // 0.25 reposo -> 1.0 turbo
    const angle = state.turbineAngle || (t * 2);
    const pulse = state.energyPulse || 0;         // 1 -> 0 al acertar
    const stall = state.stallFlash || 0;          // 1 -> 0 al fallar
    const energy = state.energy || 0;
    const maxEnergy = state.maxEnergy || 8;

    // Fondo de sala de generadores 16-bit
    B.rect(0, 0, w, h, '#09111f');
    for (let y = 0; y < h; y += 8) {
      B.hline(0, y, w, '#0e1a30');
    }
    for (let x = 0; x < w; x += 16) {
      B.vline(x, 0, h, '#0d182b');
    }

    // Tubería y cable de energía que salen hacia la derecha (hacia las torres)
    const pipeY = Math.round(h * 0.5);
    B.rect(86, pipeY - 7, w - 86, 14, '#1e293b');
    B.hline(86, pipeY - 7, w - 86, '#475569');
    B.hline(86, pipeY + 6, w - 86, '#0f172a');
    B.rect(86, pipeY - 3, w - 86, 6, '#0a1628');

    // Flujo luminoso por el conducto hacia las torres
    const coreColor = stall > 0.1 ? '#f43f5e' : (pulse > 0.1 ? '#fde047' : pal.glow);
    const flowSpeed = 45 + rpm * 120;
    const activeGlow = energy > 0 || pulse > 0.1;
    if (activeGlow) {
      B.rect(86, pipeY - 2, w - 86, 4, pal.dark);
      for (let i = 0; i < 5; i++) {
        const fx = 90 + Math.floor(((t * flowSpeed + i * 28) % (w - 92)));
        B.rect(fx, pipeY - 2, 12, 4, coreColor);
        B.hline(fx + 2, pipeY - 1, 8, '#ffffff');
      }
    }
    // Flechas direccionales en el conducto
    const arrowX = w - 18 + Math.round(Math.sin(t * 8) * 2);
    B.rect(arrowX, pipeY - 4, 2, 9, coreColor, activeGlow ? 0.9 : 0.3);
    B.rect(arrowX + 2, pipeY - 3, 2, 7, coreColor, activeGlow ? 0.9 : 0.3);
    B.rect(arrowX + 4, pipeY - 2, 2, 5, coreColor, activeGlow ? 0.9 : 0.3);
    B.rect(arrowX + 6, pipeY - 1, 2, 3, '#ffffff', activeGlow ? 0.95 : 0.3);

    // Chasis principal de la turbina generadora (izquierda)
    const cx = 42;
    const cy = Math.round(h * 0.5);

    // Soportes metálicos
    B.rect(14, h - 12, 56, 10, '#1e293b');
    B.hline(14, h - 12, 56, '#64748b');
    B.rect(19, h - 9, 7, 4, '#0f172a');
    B.rect(58, h - 9, 7, 4, '#0f172a');

    // Bobinas de cobre superior
    B.rect(24, 3, 36, 9, '#92400e');
    for (let x = 27; x < 58; x += 5) {
      B.rect(x, 4, 3, 7, '#f59e0b');
      B.vline(x, 4, 7, '#fde68a');
    }
    B.rect(20, 11, 44, 3, '#475569');

    // Carcasa circular blindada
    B.circle(cx, cy, 26, '#0f172a');
    B.circle(cx, cy, 24, '#334155');
    B.circle(cx, cy, 22, '#1e293b');
    B.circle(cx, cy, 19, '#09111f');

    // Aura energética interna según RPM y pulso
    const auraAlpha = Math.min(0.65, 0.12 + rpm * 0.3 + pulse * 0.45);
    B.circle(cx, cy, 17, stall > 0.1 ? '#ef4444' : pal.main, auraAlpha);

    // Aspas giratorias del rotor (6 palas pixel-art)
    const numBlades = 6;
    for (let i = 0; i < numBlades; i++) {
      const a = angle + (i * Math.PI * 2) / numBlades;
      const x1 = cx + Math.cos(a) * 5;
      const y1 = cy + Math.sin(a) * 5;
      const x2 = cx + Math.cos(a) * 16;
      const y2 = cy + Math.sin(a) * 16;
      const perpX = -Math.sin(a) * 1.8;
      const perpY = Math.cos(a) * 1.8;
      B.line(x1, y1, x2, y2, '#e2e8f0');
      B.line(x1 + perpX, y1 + perpY, x2 + perpX * 0.6, y2 + perpY * 0.6, '#94a3b8');
      B.line(x1 - perpX * 0.5, y1 - perpY * 0.5, x2 - perpX * 0.3, y2 - perpY * 0.3, pal.light);
    }

    // Núcleo de plasma central
    B.circle(cx, cy, 7, '#0f172a');
    B.circle(cx, cy, 5, stall > 0.1 ? '#ef4444' : pal.main);
    B.circle(cx, cy, 3, stall > 0.1 ? '#fca5a5' : (pulse > 0.15 ? '#ffffff' : pal.light));
    B.px(cx - 1, cy - 1, '#ffffff');

    // Remaches metálicos alrededor del aro exterior
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rx = Math.round(cx + Math.cos(a) * 22.8);
      const ry = Math.round(cy + Math.sin(a) * 22.8);
      B.rect(rx - 1, ry - 1, 2, 2, '#94a3b8');
    }

    // Arcos eléctricos cuando la turbina acelera o se activa
    if (pulse > 0.05 || rpm > 0.55) {
      const arcCol = pulse > 0.2 ? '#fde047' : '#7dd3fc';
      for (let k = 0; k < 3; k++) {
        const a0 = t * 9 + k * 2.1;
        const ax0 = Math.round(cx + Math.cos(a0) * 11);
        const ay0 = Math.round(cy + Math.sin(a0) * 11);
        const ax1 = Math.round(cx + Math.cos(a0 + 0.55) * 18);
        const ay1 = Math.round(cy + Math.sin(a0 + 0.55) * 18);
        const midX = Math.round((ax0 + ax1) / 2 + Math.sin(t * 45 + k * 7) * 3);
        const midY = Math.round((ay0 + ay1) / 2 + Math.cos(t * 41 + k * 5) * 3);
        B.line(ax0, ay0, midX, midY, arcCol);
        B.line(midX, midY, ax1, ay1, '#ffffff');
      }
    }

    // Medidor de celdas de energía (batería arriba a la derecha)
    const meterX = 86;
    const meterY = 8;
    const cellW = 14;
    const cellGap = 3;
    B.rect(meterX - 4, meterY - 3, maxEnergy * (cellW + cellGap) + 5, 16, '#0f172a');
    B.hline(meterX - 4, meterY - 3, maxEnergy * (cellW + cellGap) + 5, '#334155');
    for (let i = 0; i < maxEnergy; i++) {
      const x0 = meterX + i * (cellW + cellGap);
      const filled = i < energy;
      B.rect(x0, meterY, cellW, 10, filled ? (pulse > 0.15 && i === energy - 1 ? '#fde047' : pal.main) : '#172033');
      if (filled) {
        B.hline(x0 + 1, meterY + 1, cellW - 2, '#ffffff', 0.65);
        B.hline(x0 + 1, meterY + 8, cellW - 2, pal.dark);
      }
    }

    // Indicador inferior de potencia / bobina activa
    const barY = h - 18;
    B.rect(86, barY, w - 96, 11, '#0f172a');
    const rpmW = Math.round((w - 100) * Math.min(1, rpm));
    B.rect(88, barY + 2, rpmW, 7, stall > 0.1 ? '#ef4444' : (rpm > 0.6 ? '#f59e0b' : '#10b981'));
    B.hline(88, barY + 2, rpmW, '#ffffff', 0.35);

    // Chispas de partículas de turbina si existen
    if (state.turbineParticles) {
      state.turbineParticles.draw(ctx);
    }
  }

  // ===========================================================================
  // 2. SPRITES 16-BIT DE LAS TORRES DEFENSIVAS (32x34 px)
  // ===========================================================================
  function buildTowerGrid(tower, palette, modelId, t) {
    const g = new PixelGrid(32, 34);
    const pal = palette || { main: '#0ea5e9', light: '#7dd3fc', dark: '#0369a1', glow: '#38bdf8' };
    const up = tower.upgrades || { power: 0, cryo: 0, poison: 0, linkLeft: 0, linkRight: 0, pierce: 0 };
    const recoil = Math.round((tower.recoil || 0) * 3);
    const pulseOn = Math.sin(t * 7 + (tower.lane || 0)) > 0;

    // Color del cañón según efecto elemental dominante
    let barrelGlow = pal.glow;
    if (up.cryo > 0 && up.poison > 0) barrelGlow = pulseOn ? '#38bdf8' : '#a3e635';
    else if (up.cryo > 0) barrelGlow = '#38bdf8';
    else if (up.poison > 0) barrelGlow = '#a3e635';
    else if (up.pierce > 0) barrelGlow = '#fde047';

    // Base acorazada inferior (común pero estilizada por modelo)
    g.rect(5, 24, 22, 8, '#334155');
    g.rect(7, 25, 18, 5, '#475569');
    g.hline(6, 24, 20, '#94a3b8');
    g.hline(5, 31, 22, '#1e293b');
    // Patas de anclaje
    g.rect(3, 27, 4, 5, '#1e293b');
    g.rect(25, 27, 4, 5, '#1e293b');
    g.px(4, 28, '#64748b');
    g.px(26, 28, '#64748b');

    // Antenas de enlace lateral si tiene linkLeft / linkRight
    if (up.linkLeft > 0) {
      g.rect(1, 18, 4, 3, '#a855f7');
      g.px(1, 17, '#e9d5ff');
      g.px(2, 19, pulseOn ? '#ffffff' : '#c084fc');
    }
    if (up.linkRight > 0) {
      g.rect(27, 18, 4, 3, '#a855f7');
      g.px(30, 17, '#e9d5ff');
      g.px(29, 19, pulseOn ? '#ffffff' : '#c084fc');
    }

    // Cuerpo principal según el modelo de torreta elegido
    if (modelId === 'valkiria') {
      // Doble ala aerodinámica
      g.rect(6, 16, 20, 9, pal.dark);
      g.rect(8, 14, 16, 10, pal.main);
      g.rect(11, 15, 10, 6, pal.light);
      // Doble cañón lateral
      g.rect(8, 5 + recoil, 4, 11, '#cbd5e1');
      g.rect(20, 5 + recoil, 4, 11, '#cbd5e1');
      g.rect(9, 4 + recoil, 2, 4, barrelGlow);
      g.rect(21, 4 + recoil, 2, 4, barrelGlow);
      // Aletas
      g.rect(4, 19, 3, 5, pal.light);
      g.rect(25, 19, 3, 5, pal.light);
    } else if (modelId === 'tesla') {
      // Base y bobina eléctrica con anillos
      g.rect(7, 17, 18, 8, pal.dark);
      g.rect(9, 15, 14, 9, pal.main);
      g.rect(13, 6 + recoil, 6, 11, '#64748b');
      g.hline(10, 8 + recoil, 12, '#cbd5e1');
      g.hline(11, 11 + recoil, 10, '#cbd5e1');
      g.hline(11, 14 + recoil, 10, '#94a3b8');
      g.circle(16, 5 + recoil, 3, barrelGlow);
      g.px(15, 4 + recoil, '#ffffff');
    } else if (modelId === 'titan') {
      // Torreta pesada cuadrada de gran blindaje
      g.rect(5, 14, 22, 11, pal.dark);
      g.rect(7, 15, 18, 9, pal.main);
      g.hline(7, 15, 18, pal.light);
      // Cañón central ancho
      g.rect(11, 4 + recoil, 10, 11, '#475569');
      g.rect(13, 3 + recoil, 6, 10, '#cbd5e1');
      g.rect(14, 3 + recoil, 4, 4, barrelGlow);
      // Hombreras acorazadas
      g.rect(6, 13, 4, 4, '#94a3b8');
      g.rect(22, 13, 4, 4, '#94a3b8');
    } else {
      // Centinela (clásico futurista equilibrado)
      g.rect(7, 15, 18, 10, pal.dark);
      g.rect(9, 14, 14, 10, pal.main);
      g.rect(11, 15, 10, 4, pal.light);
      // Cañón central
      g.rect(12, 4 + recoil, 8, 11, '#64748b');
      g.rect(14, 3 + recoil, 4, 11, '#e2e8f0');
      g.rect(14, 2 + recoil, 4, 3, barrelGlow);
    }

    // Mejoras visuales dinámicas sobre la torre:
    // Potencia >= 1: aletas reforzadas / bocacha dorada
    if (up.power >= 1) {
      g.rect(11, 6 + recoil, 2, 4, '#f59e0b');
      g.rect(19, 6 + recoil, 2, 4, '#f59e0b');
    }
    if (up.power >= 3) {
      g.rect(10, 4 + recoil, 2, 3, '#fde047');
      g.rect(20, 4 + recoil, 2, 3, '#fde047');
    }

    // Módulo Criogénico: cristales de hielo cyan en el costado izquierdo
    if (up.cryo > 0) {
      g.rect(6, 17, 3, 5, '#0284c7');
      g.rect(7, 16, 2, 4, '#7dd3fc');
      g.px(7, 15, '#ffffff');
    }

    // Módulo Venenoso: cápsula tóxica verde en el costado derecho
    if (up.poison > 0) {
      g.rect(23, 17, 3, 5, '#3f6212');
      g.rect(23, 18, 2, 3, '#a3e635');
      g.px(24, 18, '#ecfccb');
    }

    // Láser perforante: núcleo dorado brillante en el centro
    if (up.pierce > 0) {
      g.rect(14, 18, 4, 4, '#f59e0b');
      g.rect(15, 19, 2, 2, '#fef08a');
    } else {
      // Visor / núcleo estándar
      g.rect(14, 18, 4, 3, '#0f172a');
      g.rect(15, 19, 2, 1, barrelGlow);
    }

    g.applyOutline('#080d17');
    return g;
  }

  function drawTowerPreview(canvas, palette, modelId, upgrades, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Pequeño pedestal espacial
    const B = createBrush(ctx, canvas.width, canvas.height);
    B.rect(0, 0, canvas.width, canvas.height, '#0b1426');
    B.ellipse(canvas.width / 2, canvas.height - 10, 26, 6, palette.main, 0.25);

    const grid = buildTowerGrid({ lane: 0, recoil: 0, upgrades: upgrades || {} }, palette, modelId, t || 0);
    const scale = Math.max(1, Math.floor(Math.min(canvas.width / 36, canvas.height / 38)));
    const ox = Math.round((canvas.width - grid.w * scale) / 2);
    const oy = Math.round((canvas.height - grid.h * scale) / 2);
    grid.render(ctx, ox, oy, scale);
  }

  // ===========================================================================
  // 3. SPRITES 16-BIT DE ALIENÍGENAS INVASORES (26x24 ó 38x32 para Jefe)
  // ===========================================================================
  function buildAlienGrid(alien, t) {
    const def = root.ALIEN_CONFIG.aliens[alien.type] || root.ALIEN_CONFIG.aliens.scout;
    const isBoss = Boolean(def.isBoss);
    const g = new PixelGrid(isBoss ? 40 : 28, isBoss ? 32 : 24);
    const frame = Math.floor(t * (alien.frozenTimer > 0 ? 1.8 : 5.2) + alien.id) % 2;

    // Si está congelado, tinta azul hielo; si recibe impacto, destello blanco
    const hit = alien.hitFlash > 0;
    const frozen = alien.frozenTimer > 0;
    const cMain = hit ? '#ffffff' : (frozen ? '#38bdf8' : def.colors.main);
    const cLight = hit ? '#ffffff' : (frozen ? '#e0f2fe' : def.colors.light);
    const cDark = hit ? '#e2e8f0' : (frozen ? '#0369a1' : def.colors.dark);
    const cEye = hit ? '#fde047' : def.colors.eye;
    const cAcc = hit ? '#ffffff' : (frozen ? '#bae6fd' : def.colors.accent);

    if (alien.type === 'scout') {
      // Clásico invasor orgánico con antenas y tentáculos
      g.ellipse(14, 11, 8, 6, cMain);
      g.ellipse(14, 9, 6, 3, cLight);
      g.rect(7, 13, 14, 3, cDark);
      // Antenas
      g.line(9, 5, 7, 2 + frame, cAcc);
      g.line(19, 5, 21, 2 + (1 - frame), cAcc);
      g.px(7, 2 + frame, cEye);
      g.px(21, 2 + (1 - frame), cEye);
      // Ojos brillantes
      g.rect(9, 9, 4, 3, '#0f172a');
      g.rect(15, 9, 4, 3, '#0f172a');
      g.rect(10, 10, 2, 2, cEye);
      g.rect(16, 10, 2, 2, cEye);
      // Patas / tentáculos animados
      const shift = frame === 0 ? 0 : 1;
      g.rect(6 + shift, 16, 3, 5, cMain);
      g.rect(11, 16, 2, 4 + shift, cDark);
      g.rect(15, 16, 2, 5 - shift, cDark);
      g.rect(19 - shift, 16, 3, 5, cMain);
    } else if (alien.type === 'raider') {
      // Dron interceptor veloz en forma de flecha
      g.rect(11, 3, 6, 4, cDark);
      g.rect(8, 6, 12, 6, cMain);
      g.rect(5, 9, 18, 5, cMain);
      g.rect(10, 7, 8, 4, cLight);
      // Alas barridas hacia atrás
      g.rect(3, 6 + frame, 3, 8, cAcc);
      g.rect(22, 6 + frame, 3, 8, cAcc);
      // Punta afilada inferior
      g.rect(11, 14, 6, 4, cLight);
      g.rect(13, 18, 2, 3, cEye);
      // Visor rojo/amarillo
      g.rect(10, 11, 8, 2, '#0f172a');
      g.rect(11, 11, 6, 2, cEye);
      // Propulsor superior
      g.rect(12, 1, 4, 2 + frame, '#fde047');
    } else if (alien.type === 'tank') {
      // Acorazado púrpura ancho y pesado
      g.rect(4, 5, 20, 13, cDark);
      g.rect(6, 4, 16, 13, cMain);
      g.rect(8, 5, 12, 4, cLight);
      // Placas de blindaje laterales
      g.rect(3, 8, 4, 8, '#64748b');
      g.rect(21, 8, 4, 8, '#64748b');
      g.vline(4, 9, 6, '#cbd5e1');
      g.vline(23, 9, 6, '#cbd5e1');
      // 3 ojos cíclopes luminosos
      g.rect(8, 10, 12, 4, '#0f172a');
      g.rect(9, 11, 2, 2, cEye);
      g.rect(13, 11, 2, 2, cEye);
      g.rect(17, 11, 2, 2, cEye);
      // Pinzas inferiores
      g.rect(6, 18, 5, 3 + frame, cAcc);
      g.rect(17, 18, 5, 4 - frame, cAcc);
    } else if (alien.type === 'shielded') {
      // Platillo cibernético con generador de escudo
      g.ellipse(14, 11, 10, 5, cDark);
      g.ellipse(14, 10, 9, 4, cMain);
      g.ellipse(14, 7, 5, 4, cLight);
      // Luces rotatorias
      const blink = frame === 0 ? cEye : '#ffffff';
      g.rect(7, 10, 2, 2, blink);
      g.rect(13, 11, 2, 2, cEye);
      g.rect(19, 10, 2, 2, blink);
      // Núcleo inferior
      g.rect(11, 15, 6, 3, cAcc);
    } else if (alien.type === 'stalker') {
      // Mantis alienígena ágil con guadañas
      g.ellipse(14, 9, 6, 5, cMain);
      g.ellipse(14, 7, 4, 2, cLight);
      g.rect(10, 13, 8, 5, cDark);
      // Guadañas laterales articuladas
      g.line(8, 10, 3, 14 + frame * 2, cAcc);
      g.line(3, 14 + frame * 2, 6, 20, cLight);
      g.line(20, 10, 25, 14 + (1 - frame) * 2, cAcc);
      g.line(25, 14 + (1 - frame) * 2, 22, 20, cLight);
      // Ojos rasgados neón
      g.rect(10, 8, 3, 2, cEye);
      g.rect(15, 8, 3, 2, cEye);
    } else if (alien.type === 'boss') {
      // NAVE NODRIZA JEFE (40x32)
      g.rect(6, 6, 28, 16, cDark);
      g.rect(9, 4, 22, 17, cMain);
      g.rect(12, 5, 16, 5, cLight);
      // Alas masivas acorazadas
      g.rect(2, 9, 6, 12, '#475569');
      g.rect(32, 9, 6, 12, '#475569');
      g.rect(4, 11, 3, 8, cAcc);
      g.rect(33, 11, 3, 8, cAcc);
      // Puente de mando amenazador
      g.rect(11, 11, 18, 5, '#0f172a');
      g.rect(13, 12, 4, 3, cEye);
      g.rect(18, 12, 4, 3, frame === 0 ? '#ffffff' : cEye);
      g.rect(23, 12, 4, 3, cEye);
      // Cañones inferiores y núcleo
      g.rect(9, 21, 5, 5 + frame, '#64748b');
      g.rect(26, 21, 5, 5 + frame, '#64748b');
      g.rect(16, 20, 8, 7, cDark);
      g.rect(18, 22, 4, 4, cAcc);
      // Propulsores traseros
      g.rect(11, 1, 4, 3 + frame, '#fde047');
      g.rect(25, 1, 4, 3 + (1 - frame), '#fde047');
    }

    g.applyOutline('#070b14');
    return g;
  }

  // ===========================================================================
  // 4. RENDER DEL CAMPO DE BATALLA DE 4 CARRILES VERTICALES (280x312 px)
  // ===========================================================================
  function drawBattlefield(canvas, state, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const w = canvas.width;
    const h = canvas.height;
    const B = createBrush(ctx, w, h);

    const bg = root.AlienFondos.get(state.backgroundId);
    bg.draw(ctx, w, h, t);

    const laneCount = 4;
    const laneW = w / laneCount;
    const topPortalY = 14;
    const defenseLineY = h - 46; // Si un alien cruza esta línea, alcanza las torres

    // Dibujar los 4 carriles verticales con separadores tácticos
    for (let i = 0; i < laneCount; i++) {
      const lx = Math.round(i * laneW);
      const lw = Math.round(laneW);

      // Fondo sutil alternado por carril + resaltado si el puntero está encima o tiene peligro
      const hasDanger = state.aliens.some((a) => a.lane === i && a.progress > 0.72);
      const isHover = state.hoverLane === i && state.energy > 0 && !state.paused && !state.gameOver;

      if (i % 2 === 1) {
        B.rect(lx, 0, lw, h, '#000000', 0.12);
      }
      if (isHover) {
        B.rect(lx + 1, topPortalY, lw - 2, defenseLineY - topPortalY, state.palette.glow, 0.14);
      }
      if (hasDanger) {
        const warnAlpha = 0.12 + 0.14 * Math.abs(Math.sin(t * 9));
        B.rect(lx + 1, topPortalY, lw - 2, defenseLineY - topPortalY, '#ef4444', warnAlpha);
      }

      // Separador de carril punteado
      if (i > 0) {
        for (let y = topPortalY; y < defenseLineY; y += 6) {
          B.rect(lx, y, 1, 3, bg.accentColor || '#38bdf8', 0.38);
        }
      }

      // Portal de invasión superior en cada carril
      const cx = Math.round(lx + lw / 2);
      B.ellipse(cx, 8, 19, 5, '#090d16', 0.85);
      B.ellipse(cx, 8, 15, 3, '#a855f7', 0.45 + 0.25 * Math.sin(t * 4 + i));
      B.hline(cx - 10, 8, 20, '#e9d5ff', 0.65);

      // Número de carril sutil en la parte superior
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`C${i + 1}`, cx, 22);
    }

    // Franja de advertencia antes de las torres (Línea de defensa)
    B.rect(0, defenseLineY - 2, w, 4, '#1e293b');
    for (let x = 0; x < w; x += 12) {
      B.rect(x, defenseLineY - 1, 6, 2, '#f59e0b', 0.78);
    }

    // Plataforma blindada inferior donde descansan las 4 torres
    B.rect(0, defenseLineY + 2, w, h - (defenseLineY + 2), bg.deckColor || '#131d31');
    B.hline(0, defenseLineY + 2, w, '#475569');
    for (let i = 1; i < laneCount; i++) {
      B.vline(Math.round(i * laneW), defenseLineY + 2, h - defenseLineY, '#0f172a');
    }

    // Conductos de enlace entre torres adyacentes (si tienen linkLeft / linkRight)
    for (let i = 0; i < laneCount - 1; i++) {
      const tLeft = state.towers[i];
      const tRight = state.towers[i + 1];
      const linked = (tLeft && tLeft.upgrades.linkRight > 0) || (tRight && tRight.upgrades.linkLeft > 0);
      if (linked) {
        const x1 = Math.round((i + 0.5) * laneW) + 12;
        const x2 = Math.round((i + 1.5) * laneW) - 12;
        const ly = h - 22;
        B.rect(x1, ly - 1, x2 - x1, 3, '#3b0764');
        B.hline(x1, ly, x2 - x1, '#c084fc');
        const sparkX = x1 + Math.floor(((t * 36 + i * 11) % Math.max(4, x2 - x1 - 4)));
        B.rect(sparkX, ly - 1, 4, 3, '#fde047');
      }
    }

    // Dibujar arcos eléctricos de disparo en cadena activos
    for (let i = 0; i < state.chainArcs.length; i++) {
      const arc = state.chainArcs[i];
      const x1 = Math.round((arc.fromLane + 0.5) * laneW);
      const x2 = Math.round((arc.toLane + 0.5) * laneW);
      const y = h - 24;
      const steps = 6;
      let px = x1;
      let py = y;
      for (let s = 1; s <= steps; s++) {
        const nx = Math.round(x1 + ((x2 - x1) * s) / steps);
        const ny = s === steps ? y : Math.round(y + Math.sin(t * 60 + s * 3 + i) * 5);
        B.line(px, py, nx, ny, '#e9d5ff');
        B.line(px, py + 1, nx, ny + 1, '#a855f7');
        px = nx;
        py = ny;
      }
    }

    // Dibujar láseres / proyectiles en vuelo
    for (let i = 0; i < state.projectiles.length; i++) {
      const pr = state.projectiles[i];
      const cx = Math.round((pr.lane + 0.5) * laneW);
      const py = Math.round(pr.y);

      if (pr.isBeam) {
        // Rayo láser perforante vertical brillante
        const alpha = Math.max(0, Math.min(1, pr.life / pr.maxLife));
        B.rect(cx - 4, pr.endY, 8, Math.max(4, pr.startY - pr.endY), pr.color, alpha * 0.45);
        B.rect(cx - 2, pr.endY, 4, Math.max(4, pr.startY - pr.endY), pr.color, alpha * 0.9);
        B.rect(cx - 1, pr.endY, 2, Math.max(4, pr.startY - pr.endY), '#ffffff', alpha);
      } else {
        // Proyectil plasma / cryo / veneno
        B.rect(cx - 3, py - 6, 6, 12, pr.color, 0.4);
        B.rect(cx - 2, py - 5, 4, 10, pr.color);
        B.rect(cx - 1, py - 4, 2, 7, '#ffffff');
        if (pr.cryo > 0) {
          B.px(cx - 3, py, '#bae6fd');
          B.px(cx + 3, py, '#bae6fd');
        }
        if (pr.poison > 0) {
          B.px(cx - 2, py + 5, '#a3e635');
          B.px(cx + 2, py + 6, '#bef264');
        }
      }
    }

    // Dibujar alienígenas invasores (ordenados por Y para profundidad limpia)
    const sortedAliens = state.aliens.slice().sort((a, b) => a.progress - b.progress);
    for (let i = 0; i < sortedAliens.length; i++) {
      const al = sortedAliens[i];
      const cx = Math.round((al.lane + 0.5) * laneW);
      const cy = Math.round(topPortalY + 12 + al.progress * (defenseLineY - topPortalY - 20));
      al._screenX = cx;
      al._screenY = cy;

      const grid = buildAlienGrid(al, t);
      const ox = Math.round(cx - grid.w / 2);
      const oy = Math.round(cy - grid.h / 2);
      grid.render(ctx, ox, oy, 1);

      // Escudo energético cyan si aún tiene armor > 0
      if (al.armor > 0) {
        const shR = al.isBoss ? 22 : 14;
        for (let a = 0; a < 16; a++) {
          const ang = (a * Math.PI * 2) / 16 + t * 2;
          const sx = Math.round(cx + Math.cos(ang) * shR);
          const sy = Math.round(cy + Math.sin(ang) * (shR * 0.72));
          B.rect(sx, sy, 2, 2, '#22d3ee', 0.75);
        }
      }

      // Efecto visual de congelación (cristales de hielo)
      if (al.frozenTimer > 0) {
        B.rect(ox + 2, oy + grid.h - 4, grid.w - 4, 3, '#bae6fd', 0.75);
        B.px(ox + 4, oy + 3, '#ffffff');
        B.px(ox + grid.w - 5, oy + 5, '#e0f2fe');
      }

      // Efecto visual de envenenamiento (burbujas verdes subiendo)
      if (al.poisonTimer > 0) {
        for (let b = 0; b < 3; b++) {
          const bx = cx - 6 + b * 6;
          const by = oy - ((Math.floor(t * 14 + b * 5 + al.id) % 9));
          B.rect(bx, by, 2, 2, b % 2 === 0 ? '#a3e635' : '#4ade80');
        }
      }

      // Barra de vida (y escudo) sobre el alienígena
      const barW = al.isBoss ? 36 : 22;
      const barX = Math.round(cx - barW / 2);
      const barY = oy - 6;
      B.rect(barX - 1, barY - 1, barW + 2, 5, '#090d16');
      const hpRatio = Math.max(0, Math.min(1, al.hp / al.maxHp));
      const hpCol = hpRatio > 0.55 ? '#22c55e' : (hpRatio > 0.28 ? '#f59e0b' : '#ef4444');
      B.rect(barX, barY, Math.round(barW * hpRatio), 3, hpCol);
      if (al.armor > 0 && al.maxArmor > 0) {
        const armRatio = Math.max(0, Math.min(1, al.armor / al.maxArmor));
        B.hline(barX, barY - 2, Math.round(barW * armRatio), '#38bdf8');
      }
    }

    // Dibujar las 4 torres defensivas en la base
    for (let i = 0; i < laneCount; i++) {
      const tower = state.towers[i];
      const cx = Math.round((i + 0.5) * laneW);
      const ty = h - 38;

      // Halo de disponibilidad cuando hay energía >= 1
      if (state.energy > 0 && !state.gameOver) {
        const readyAlpha = 0.16 + 0.14 * Math.abs(Math.sin(t * 5 + i * 0.7));
        B.ellipse(cx, h - 10, 18, 6, state.palette.glow, readyAlpha);
      }

      // Destello de disparo (muzzle flash)
      if (tower.muzzleFlash > 0) {
        const mf = tower.muzzleFlash;
        B.circle(cx, ty + 2, Math.round(6 + mf * 5), '#fde047', mf * 0.75);
        B.circle(cx, ty + 2, Math.round(3 + mf * 3), '#ffffff', mf);
      }

      const grid = buildTowerGrid(tower, state.palette, state.towerModel, t);
      grid.render(ctx, Math.round(cx - grid.w / 2), ty, 1);

      // Nivel de daño discreto en la esquina inferior
      const dmg = root.AlienGameHelpers ? root.AlienGameHelpers.getTowerDamage(tower) : (2 + tower.upgrades.power);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(cx + 12, h - 13, 14, 10);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`D${dmg}`, cx + 19, h - 6);
    }

    // Partículas de explosiones, escarcha y chispas
    if (state.particles) {
      state.particles.draw(ctx);
    }

    // Textos flotantes pixelados (+pts, -daño, ❄️, ☠️)
    ctx.textAlign = 'center';
    for (let i = 0; i < state.popups.length; i++) {
      const pop = state.popups[i];
      const alpha = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.5)));
      ctx.globalAlpha = alpha;
      ctx.font = pop.big ? 'bold 10px monospace' : 'bold 8px monospace';
      ctx.fillStyle = '#090d16';
      ctx.fillText(pop.text, Math.round(pop.x) + 1, Math.round(pop.y) + 1);
      ctx.fillStyle = pop.color || '#fde047';
      ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    }
    ctx.globalAlpha = 1;
  }

  root.AlienPixelArt = {
    drawTurbineCanvas,
    drawTowerPreview,
    drawBattlefield
  };
})(typeof window !== 'undefined' ? window : globalThis);
