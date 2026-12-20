/* ==========================================================================
   MOTOR GRÁFICO HD ESTILO STAR TREK (NAVES DE LA FLOTA ESTELAR, ESCUDOS,
   EMISORES SUBESPACIALES Y EFECTOS ASTROMÉTRICOS 32-BIT)
   ========================================================================== */

const PixelArt = (() => {
  const images = {
    bg: null,
    ships: {}
  };

  let initialized = false;

  function loadImg(src) {
    const im = new Image();
    im.src = src;
    return im;
  }

  function ready(im) {
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  function init() {
    if (initialized) return;
    initialized = true;
    images.bg = loadImg('assets/bg/starfleet_sector.jpg');
    const catalog = typeof STARFLEET_SHIPS !== 'undefined'
      ? STARFLEET_SHIPS
      : [
          { id: 'enterprise', img: 'assets/ships/enterprise.png' },
          { id: 'voyager', img: 'assets/ships/voyager.png' },
          { id: 'defiant', img: 'assets/ships/defiant.png' }
        ];
    for (const s of catalog) {
      images.ships[s.id] = loadImg(s.img);
    }
  }

  /* ------------------------------------------------------------------------
     1. FONDO ESPACIAL HD DEL SECTOR DE LA FLOTA ESTELAR
     ------------------------------------------------------------------------ */
  function drawSectorBackdrop(ctx, cw, ch, revealedAlpha = 0) {
    const bg = ready(images.bg);
    if (bg) {
      const sc = Math.max(cw / bg.naturalWidth, ch / bg.naturalHeight);
      const dw = bg.naturalWidth * sc;
      const dh = bg.naturalHeight * sc;
      const dx = (cw - dw) * 0.5;
      const dy = (ch - dh) * 0.42;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bg, dx, dy, dw, dh);
      // Suave velo astrométrico oscuro para máximo contraste de curvas y ejes
      const dim = 0.24 + revealedAlpha * 0.34;
      ctx.fillStyle = `rgba(3, 7, 16, ${dim.toFixed(3)})`;
      ctx.fillRect(0, 0, cw, ch);

      // Viñeta cinematográfica sutil en los bordes
      const vg = ctx.createRadialGradient(cw * 0.45, ch * 0.48, Math.min(cw, ch) * 0.22, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.78);
      vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vg.addColorStop(1, 'rgba(2, 5, 14, 0.58)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, ch);
      grad.addColorStop(0, '#040814');
      grad.addColorStop(0.5, '#071126');
      grad.addColorStop(1, '#03060f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  /* ------------------------------------------------------------------------
     2. NAVE DE LA FLOTA ESTELAR HD + GÓNDOLAS WARP + ESCUDO DEFLECTOR
     ------------------------------------------------------------------------ */
  function getShipMeta(shipId) {
    if (typeof STARFLEET_SHIPS !== 'undefined') {
      return STARFLEET_SHIPS.find((s) => s.id === shipId) || STARFLEET_SHIPS[0];
    }
    return {
      id: 'enterprise',
      nacelleOffsets: [[-0.31, 0.44], [0.31, 0.44]],
      warpColor: '#5ce1ff'
    };
  }

  function drawStarship(ctx, cx, cy, opts = {}) {
    init();
    const shipId = opts.shipId || 'enterprise';
    const meta = getShipMeta(shipId);
    const sprite = ready(images.ships[shipId]) || ready(images.ships.enterprise);
    const mode = opts.mode || 'idle'; // idle | boost | warp
    const time = opts.time || 0;
    const size = opts.size || 74;
    const bank = opts.bank || 0;
    const hasShields = Boolean(opts.hasShields);
    const shieldSurge = opts.shieldSurge || 0;
    const impactFlash = opts.impactFlash || 0;
    const warpCharge = opts.warpCharge || 0;

    ctx.save();
    ctx.translate(cx, cy);
    if (Math.abs(bank) > 0.003) {
      ctx.rotate(bank);
    }

    // Estiramiento sutil durante Salto Warp
    if (mode === 'warp' && warpCharge > 0.35) {
      const stretch = 1 + (warpCharge - 0.35) * 0.45;
      ctx.scale(1 / Math.sqrt(stretch), stretch);
    }

    // A) Resplandor de góndolas warp y chorros de impulso traseros
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flicker = 0.88 + 0.12 * Math.sin(time * 28);
    const jetLen = mode === 'warp'
      ? size * (0.85 + warpCharge * 0.7)
      : mode === 'boost'
        ? size * 0.52 * flicker
        : size * 0.24 * flicker;
    const jetW = mode === 'warp' ? size * 0.14 : mode === 'boost' ? size * 0.095 : size * 0.065;

    for (const [nxFrac, nyFrac] of meta.nacelleOffsets) {
      const nx = nxFrac * size;
      const ny = nyFrac * size;
      const jg = ctx.createLinearGradient(nx, ny - 4, nx, ny + jetLen);
      if (mode === 'warp') {
        jg.addColorStop(0, '#ffffff');
        jg.addColorStop(0.25, '#8cf4ff');
        jg.addColorStop(0.65, 'rgba(255, 196, 72, 0.75)');
        jg.addColorStop(1, 'rgba(80, 190, 255, 0)');
      } else if (mode === 'boost') {
        jg.addColorStop(0, '#ffffff');
        jg.addColorStop(0.35, '#5ce1ff');
        jg.addColorStop(0.75, 'rgba(0, 180, 255, 0.45)');
        jg.addColorStop(1, 'rgba(0, 120, 255, 0)');
      } else {
        jg.addColorStop(0, 'rgba(220, 250, 255, 0.9)');
        jg.addColorStop(0.45, 'rgba(92, 225, 255, 0.5)');
        jg.addColorStop(1, 'rgba(0, 120, 255, 0)');
      }
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.ellipse(nx, ny + jetLen * 0.42, jetW, jetLen * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Anillos de campo warp durante la carga de Salto Warp
    if (mode === 'warp' && warpCharge > 0) {
      for (let r = 0; r < 2; r++) {
        const phase = (warpCharge * 2.2 + r * 0.5) % 1;
        const radX = size * (0.45 + phase * 0.55);
        const radY = size * (0.55 + phase * 0.65);
        ctx.strokeStyle = `rgba(120, 232, 255, ${(1 - phase) * 0.85})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, radX, radY, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // B) Sombra suave de profundidad + Sprite HD de la nave
    if (sprite) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.shadowColor = mode === 'warp'
        ? 'rgba(120, 235, 255, 0.85)'
        : 'rgba(92, 200, 255, 0.35)';
      ctx.shadowBlur = mode === 'warp' ? 22 : 10;
      ctx.drawImage(sprite, -size * 0.5, -size * 0.5, size, size);
      ctx.restore();
    } else {
      // Fallback vectorial minimalista mientras carga la imagen
      ctx.fillStyle = '#d9e4f2';
      ctx.beginPath();
      ctx.arc(0, -size * 0.14, size * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5ce1ff';
      ctx.fillRect(-size * 0.32, size * 0.08, size * 0.1, size * 0.34);
      ctx.fillRect(size * 0.22, size * 0.08, size * 0.1, size * 0.34);
    }

    // C) Burbuja de escudo deflector estilo Star Trek (elipse energética translúcida)
    if (impactFlash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const a = Math.min(1, impactFlash);
      const sg = ctx.createRadialGradient(0, 0, size * 0.25, 0, 0, size * 0.64);
      sg.addColorStop(0, 'rgba(255, 80, 60, 0)');
      sg.addColorStop(0.75, `rgba(255, 90, 55, ${0.35 * a})`);
      sg.addColorStop(1, `rgba(255, 190, 90, ${0.85 * a})`);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.56, size * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 120, 80, ${0.95 * a})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    } else if (shieldSurge > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const a = Math.min(1, shieldSurge);
      const sg = ctx.createRadialGradient(0, 0, size * 0.22, 0, 0, size * 0.66);
      sg.addColorStop(0, 'rgba(34, 229, 138, 0)');
      sg.addColorStop(0.76, `rgba(34, 229, 138, ${0.28 * a})`);
      sg.addColorStop(1, `rgba(130, 255, 210, ${0.82 * a})`);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.56, size * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(110, 255, 195, ${0.9 * a})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    } else if (hasShields) {
      ctx.save();
      const pulse = 0.16 + 0.08 * Math.sin(time * 3.2);
      ctx.strokeStyle = `rgba(102, 204, 255, ${pulse + 0.16})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -time * 18;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.54, size * 0.61, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     3. EMISORES DE BARRERA SUBESPACIAL HD (PILONES DE TITANIO + LCARS)
     ------------------------------------------------------------------------ */
  function drawEmitter(ctx, side, cx, cy, time, scanned = false, scale = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    if (side === 'right') ctx.scale(-1, 1);
    ctx.scale(scale, scale);

    const coreCol = scanned ? '#22e58a' : '#ff5268';
    const glowCol = scanned ? 'rgba(34, 229, 138, 0.55)' : 'rgba(255, 82, 104, 0.55)';
    const trimCol = '#ffaa33';
    const pulse = 0.65 + 0.35 * Math.sin(time * 7);

    // Resplandor de emisión
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(14, 0, 2, 14, 0, 26);
    g.addColorStop(0, glowCol);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(14, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cuerpo principal metálico biselado
    const bodyGrad = ctx.createLinearGradient(-14, -26, -14, 26);
    bodyGrad.addColorStop(0, '#5a6b88');
    bodyGrad.addColorStop(0.25, '#2b364d');
    bodyGrad.addColorStop(0.55, '#1b2234');
    bodyGrad.addColorStop(1, '#3b4a66');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#8aa4cc';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-14, -26, 22, 52, [4, 10, 10, 4]);
    ctx.fill();
    ctx.stroke();

    // Franjas LCARS ámbar superior e inferior
    ctx.fillStyle = trimCol;
    ctx.fillRect(-10, -21, 12, 4);
    ctx.fillRect(-10, 17, 12, 4);

    // Pinzas enfocadoras frontales
    ctx.fillStyle = '#8da5c9';
    ctx.beginPath();
    ctx.moveTo(6, -16);
    ctx.lineTo(18, -11);
    ctx.lineTo(16, -6);
    ctx.lineTo(6, -9);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(6, 16);
    ctx.lineTo(18, 11);
    ctx.lineTo(16, 6);
    ctx.lineTo(6, 9);
    ctx.closePath();
    ctx.fill();

    // Tubo condensador central animado
    ctx.fillStyle = '#0a101e';
    ctx.fillRect(-7, -12, 7, 24);
    const barH = 6 + pulse * 14;
    ctx.fillStyle = coreCol;
    ctx.fillRect(-6, -barH / 2, 5, barH);

    // Núcleo emisor brillante en la boquilla
    ctx.fillStyle = coreCol;
    ctx.beginPath();
    ctx.arc(11, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(12, 0, 2.5 * pulse + 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     4. IMPACTO DE ESCUDOS / ONDA DE CHOQUE CINEMATOGRÁFICA
     ------------------------------------------------------------------------ */
  function drawExplosion(ctx, cx, cy, progress, scale = 1) {
    const p = Math.max(0, Math.min(1, progress));
    const fade = 1 - p;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';

    // Onda expansiva principal
    const r = (18 + p * 74) * scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
    grad.addColorStop(0, `rgba(255, 250, 220, ${0.85 * fade})`);
    grad.addColorStop(0.35, `rgba(255, 165, 50, ${0.65 * fade})`);
    grad.addColorStop(0.7, `rgba(255, 62, 88, ${0.42 * fade})`);
    grad.addColorStop(1, 'rgba(255, 40, 80, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Anillo de choque nítido
    ctx.strokeStyle = `rgba(255, 210, 120, ${0.9 * fade})`;
    ctx.lineWidth = Math.max(1, 3.5 * fade);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();

    // Destello en cruz anamórfica (estilo Star Trek lens flare)
    if (p < 0.55) {
      const lf = 1 - p / 0.55;
      const len = (55 + p * 60) * scale;
      const fg = ctx.createLinearGradient(-len, 0, len, 0);
      fg.addColorStop(0, 'rgba(255, 160, 80, 0)');
      fg.addColorStop(0.5, `rgba(255, 255, 255, ${0.95 * lf})`);
      fg.addColorStop(1, 'rgba(255, 160, 80, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(-len, -2.5, len * 2, 5);
    }

    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     5. ESTRELLAS HD CON BRILLO SUTIL
     ------------------------------------------------------------------------ */
  function drawPixelStar(ctx, x, y, kind, color, alpha, twinklePhase) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = color;
    if (kind === 0) {
      ctx.fillRect(x, y, 1.4, 1.4);
    } else if (kind === 1) {
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const arm = 3.5 + twinklePhase * 3.5;
      ctx.fillRect(x - arm, y - 0.5, arm * 2, 1);
      ctx.fillRect(x - 0.5, y - arm, 1, arm * 2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     6. RETÍCULA ASTROMÉTRICA LCARS SOBRE EL EJE X
     ------------------------------------------------------------------------ */
  function drawPixelReticle(ctx, x, y, time, color = '#ffaa33') {
    const pulse = Math.sin(time * 5.5) * 2.5;
    ctx.save();
    ctx.translate(x, y);

    // Anillo exterior pulsante
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 11 + pulse * 0.4, 0, Math.PI * 2);
    ctx.stroke();

    // Diamante central de precisión
    ctx.fillStyle = '#070c18';
    ctx.strokeStyle = '#66ccff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Corchetes LCARS laterales
    const off = 15 + pulse;
    ctx.strokeStyle = '#66ccff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-off + 4, -8);
    ctx.lineTo(-off, -8);
    ctx.lineTo(-off, 8);
    ctx.lineTo(-off + 4, 8);
    ctx.moveTo(off - 4, -8);
    ctx.lineTo(off, -8);
    ctx.lineTo(off, 8);
    ctx.lineTo(off - 4, 8);
    ctx.stroke();

    ctx.restore();
  }

  return {
    init,
    drawSectorBackdrop,
    drawStarship,
    drawExplosion,
    drawEmitter,
    drawPixelStar,
    drawPixelReticle
  };
})();
