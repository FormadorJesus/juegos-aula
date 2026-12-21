/**
 * defensa_cartesiana/js/renderer.js
 * Renderizador HD Canvas 2D para el plano cartesiano orbital, Tierra en (0,0),
 * asteroides, misiles interceptores y detonaciones de radio 1 unidad.
 */
(function (root) {
  'use strict';

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  // Estrellas deterministas de fondo espacial profundo
  const STARS = Array.from({ length: 130 }, (_, i) => ({
    u: hash(i * 19 + 3),
    v: hash(i * 37 + 11),
    size: hash(i * 53 + 7) > 0.84 ? 2.0 : (hash(i * 71) > 0.45 ? 1.35 : 0.9),
    phase: hash(i * 97) * Math.PI * 2,
    speed: 0.7 + hash(i * 113) * 1.9,
    tint: i % 9 === 0 ? '#bae6fd' : (i % 13 === 0 ? '#fde68a' : '#e2e8f0')
  }));

  // Continentes estilizados para la Tierra giratoria en (0,0) (coordenadas normalizadas en disco)
  const CONTINENTS = [
    { lon: 0.0, lat: -0.18, rx: 0.36, ry: 0.24, rot: 0.25 },
    { lon: 0.75, lat: 0.26, rx: 0.26, ry: 0.20, rot: -0.35 },
    { lon: 1.95, lat: -0.08, rx: 0.40, ry: 0.28, rot: 0.12 },
    { lon: 3.15, lat: 0.22, rx: 0.32, ry: 0.19, rot: -0.18 },
    { lon: 4.35, lat: -0.25, rx: 0.30, ry: 0.22, rot: 0.3 },
    { lon: 5.30, lat: 0.10, rx: 0.24, ry: 0.26, rot: -0.1 }
  ];

  const CLOUDS = [
    { lon: 0.5, lat: -0.34, rx: 0.34, ry: 0.08 },
    { lon: 2.1, lat: 0.14, rx: 0.38, ry: 0.09 },
    { lon: 3.8, lat: -0.10, rx: 0.30, ry: 0.07 },
    { lon: 5.1, lat: 0.32, rx: 0.32, ry: 0.08 }
  ];

  class CartesianRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 800;
      this.height = 600;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.originX = 400;
      this.originY = 300;
      this.unitPx = 30;
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      this.width = Math.max(300, Math.floor(rect.width));
      this.height = Math.max(300, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }

    computeMetrics(maxCoord) {
      this.originX = this.width * 0.5;
      this.originY = this.height * 0.5;
      const pad = Math.min(this.width, this.height) * 0.045;
      const usable = Math.min(this.width, this.height) - pad * 2;
      // Espacio suficiente para mostrar [-maxCoord, +maxCoord] con margen exterior de 0.75 unidades
      this.unitPx = usable / (2 * (maxCoord + 0.75));
    }

    worldToScreen(wx, wy) {
      return {
        x: this.originX + wx * this.unitPx,
        y: this.originY - wy * this.unitPx
      };
    }

    render(state) {
      const ctx = this.ctx;
      const maxCoord = state.maxCoord || 10;
      this.computeMetrics(maxCoord);

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Sacudida de cámara por impacto en la Tierra
      if (state.shakeTime > 0) {
        const mag = state.shakeIntensity * (state.shakeTime / 0.45);
        const ox = (Math.random() * 2 - 1) * mag;
        const oy = (Math.random() * 2 - 1) * mag;
        ctx.translate(ox, oy);
      }

      // 1. Espacio profundo + estrellas + barrido radar sutil
      this.drawSpaceBackdrop(ctx, state.time, maxCoord);

      // 2. Plano Cartesiano: cuadrícula, cuadrantes, ejes numerados X e Y
      this.drawCartesianPlane(ctx, maxCoord, state.options);

      // 3. Mira asistida previa al disparo (solo si el docente/jugador la activa)
      if (state.options.showAssist && state.previewTarget) {
        this.drawAssistPreview(ctx, state.previewTarget.x, state.previewTarget.y, state.time);
      }

      // 4. Líneas de trayectoria previstas de asteroides
      if (state.options.showTrajectories) {
        this.drawAsteroidTrajectories(ctx, state.asteroids);
      }

      // 5. Misiles interceptores y marcadores de objetivo fijado
      this.drawMissiles(ctx, state.missiles, state.time);

      // 6. Asteroides entrantes
      this.drawAsteroids(ctx, state.asteroids, state.time);

      // 7. Explosiones activas de radio 1 unidad
      this.drawExplosions(ctx, state.explosions, state.time);

      // 8. Tierra en el origen (0, 0) + escudo planetario + torreta orbital
      this.drawEarth(ctx, state);

      // 9. Partículas y escombros
      this.drawParticles(ctx, state.particles);

      // 10. Textos flotantes de puntuación / combos / alertas
      this.drawFloatingTexts(ctx, state.floatingTexts);

      // 11. Destello rojo de impacto en bordes de pantalla
      if (state.damageFlash > 0) {
        const alpha = Math.min(0.42, state.damageFlash * 0.42);
        const grad = ctx.createRadialGradient(
          this.originX, this.originY, this.unitPx * 2,
          this.originX, this.originY, Math.max(this.width, this.height) * 0.65
        );
        grad.addColorStop(0, 'rgba(244, 63, 94, 0)');
        grad.addColorStop(1, `rgba(244, 63, 94, ${alpha})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      ctx.restore();
    }

    drawSpaceBackdrop(ctx, time, maxCoord) {
      const w = this.width;
      const h = this.height;
      const cx = this.originX;
      const cy = this.originY;

      const bgGrad = ctx.createRadialGradient(cx, cy, this.unitPx * 0.5, cx, cy, Math.max(w, h) * 0.72);
      bgGrad.addColorStop(0, '#0a1930');
      bgGrad.addColorStop(0.42, '#061020');
      bgGrad.addColorStop(1, '#030711');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Estrellas sutiles con centelleo
      for (let i = 0; i < STARS.length; i++) {
        const s = STARS[i];
        const alpha = 0.24 + 0.52 * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase));
        ctx.fillStyle = s.tint;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(s.u * w, s.v * h, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Anillos orbitales de distancia radar muy tenues (radio 5 y maxCoord)
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.075)';
      ctx.lineWidth = 1;
      const rings = maxCoord >= 10 ? [5, maxCoord] : [4, maxCoord];
      rings.forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r * this.unitPx, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Barrido radar táctico ultra-sutil (estilo NORAD)
      const sweepAngle = (time * 0.42) % (Math.PI * 2);
      const sweepR = maxCoord * this.unitPx;
      ctx.translate(cx, cy);
      ctx.rotate(sweepAngle);
      const sweepGrad = ctx.createLinearGradient(0, 0, sweepR, -sweepR * 0.22);
      sweepGrad.addColorStop(0, 'rgba(56, 189, 248, 0.06)');
      sweepGrad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, sweepR, -0.26, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawCartesianPlane(ctx, maxCoord, options) {
      const u = this.unitPx;
      const cx = this.originX;
      const cy = this.originY;
      const span = maxCoord * u;

      // Límites visibles extendidos en todo el lienzo derecho
      const maxXUnits = Math.ceil(this.width * 0.5 / u) + 1;
      const maxYUnits = Math.ceil(this.height * 0.5 / u) + 1;

      // 1. Cuadrícula secundaria extendida suavemente fuera del cuadrado principal
      ctx.save();
      for (let i = -maxXUnits; i <= maxXUnits; i++) {
        if (i === 0) continue;
        const x = Math.round(cx + i * u) + 0.5;
        const inside = Math.abs(i) <= maxCoord;
        const isMajor = i % 5 === 0;
        ctx.strokeStyle = inside
          ? (isMajor ? 'rgba(148, 163, 184, 0.24)' : 'rgba(148, 163, 184, 0.11)')
          : 'rgba(148, 163, 184, 0.045)';
        ctx.lineWidth = inside && isMajor ? 1.15 : 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
        ctx.stroke();
      }

      for (let j = -maxYUnits; j <= maxYUnits; j++) {
        if (j === 0) continue;
        const y = Math.round(cy - j * u) + 0.5;
        const inside = Math.abs(j) <= maxCoord;
        const isMajor = j % 5 === 0;
        ctx.strokeStyle = inside
          ? (isMajor ? 'rgba(148, 163, 184, 0.24)' : 'rgba(148, 163, 184, 0.11)')
          : 'rgba(148, 163, 184, 0.045)';
        ctx.lineWidth = inside && isMajor ? 1.15 : 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
      }

      // Marco perimetral del sector activo [-maxCoord, +maxCoord]
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(cx - span, cy - span, span * 2, span * 2);

      // Esquinas tácticas del sector
      const cornerLen = Math.max(10, u * 0.45);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 2;
      const corners = [
        [-1, -1], [1, -1], [-1, 1], [1, 1]
      ];
      corners.forEach(([sx, sy]) => {
        const px = cx + sx * span;
        const py = cy + sy * span;
        ctx.beginPath();
        ctx.moveTo(px - sx * cornerLen, py);
        ctx.lineTo(px, py);
        ctx.lineTo(px, py - sy * cornerLen);
        ctx.stroke();
      });

      // 2. Indicadores sutiles de cuadrantes (I, II, III, IV)
      if (options.showQuadrants) {
        ctx.font = `700 ${Math.max(10, Math.min(13, u * 0.36))}px "Chakra Petch", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const qOff = Math.max(1.8, maxCoord - 1.35);
        const quads = [
          { x: qOff, y: qOff, label: 'I (+, +)' },
          { x: -qOff, y: qOff, label: 'II (−, +)' },
          { x: -qOff, y: -qOff, label: 'III (−, −)' },
          { x: qOff, y: -qOff, label: 'IV (+, −)' }
        ];
        quads.forEach((q) => {
          const p = this.worldToScreen(q.x, q.y);
          ctx.fillStyle = 'rgba(148, 163, 184, 0.26)';
          ctx.fillText(q.label, p.x, p.y);
        });
      }

      // 3. Eje X (Cian táctico) y Eje Y (Ámbar aeroespacial)
      const axisExtend = span + u * 0.48;

      // Eje X
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(cx - axisExtend, cy);
      ctx.lineTo(cx + axisExtend, cy);
      ctx.stroke();

      // Flecha Eje X positiva
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(cx + axisExtend + 6, cy);
      ctx.lineTo(cx + axisExtend - 4, cy - 5);
      ctx.lineTo(cx + axisExtend - 4, cy + 5);
      ctx.closePath();
      ctx.fill();

      // Eje Y
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy + axisExtend);
      ctx.lineTo(cx, cy - axisExtend);
      ctx.stroke();

      // Flecha Eje Y positiva
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(cx, cy - axisExtend - 6);
      ctx.lineTo(cx - 5, cy - axisExtend + 4);
      ctx.lineTo(cx + 5, cy - axisExtend + 4);
      ctx.closePath();
      ctx.fill();

      // 4. Marcas y números de ambos ejes
      const labelFontSize = Math.max(9.5, Math.min(13, u * 0.36));
      ctx.font = `700 ${labelFontSize}px "JetBrains Mono", monospace`;

      // Ticks y etiquetas del eje X
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let i = -maxCoord; i <= maxCoord; i++) {
        if (i === 0) continue;
        const px = cx + i * u;
        const major = i % 5 === 0;
        ctx.strokeStyle = major ? '#7dd3fc' : 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = major ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.moveTo(px, cy - (major ? 5.5 : 3.5));
        ctx.lineTo(px, cy + (major ? 5.5 : 3.5));
        ctx.stroke();

        // Si el espacio es muy compacto en ±12, mostrar todos pero con fuente clara
        const txt = i < 0 ? `−${Math.abs(i)}` : String(i);
        const ly = cy + 8;
        ctx.fillStyle = 'rgba(4, 9, 19, 0.78)';
        const tw = ctx.measureText(txt).width;
        ctx.fillRect(px - tw * 0.5 - 2, ly - 1, tw + 4, labelFontSize + 2);

        ctx.fillStyle = major ? '#e0f2fe' : '#93c5fd';
        ctx.fillText(txt, px, ly);
      }

      // Ticks y etiquetas del eje Y
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let j = -maxCoord; j <= maxCoord; j++) {
        if (j === 0) continue;
        const py = cy - j * u;
        const major = j % 5 === 0;
        ctx.strokeStyle = major ? '#fde68a' : 'rgba(251, 191, 36, 0.72)';
        ctx.lineWidth = major ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - (major ? 5.5 : 3.5), py);
        ctx.lineTo(cx + (major ? 5.5 : 3.5), py);
        ctx.stroke();

        const txt = j < 0 ? `−${Math.abs(j)}` : String(j);
        const lx = cx - 9;
        const tw = ctx.measureText(txt).width;
        ctx.fillStyle = 'rgba(4, 9, 19, 0.78)';
        ctx.fillRect(lx - tw - 2, py - labelFontSize * 0.55, tw + 4, labelFontSize + 2);

        ctx.fillStyle = major ? '#fef3c7' : '#fcd34d';
        ctx.fillText(txt, lx, py);
      }

      // Etiquetas "X" e "Y" en los extremos de los ejes
      ctx.font = `800 ${Math.max(12, Math.min(15, u * 0.46))}px "Orbitron", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('X', cx + axisExtend + 10, cy);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('Y', cx, cy - axisExtend - 9);

      ctx.restore();
    }

    drawAssistPreview(ctx, wx, wy, time) {
      const p = this.worldToScreen(wx, wy);
      const u = this.unitPx;
      const pulse = 0.65 + 0.35 * Math.sin(time * 6);

      ctx.save();
      // Proyecciones suaves a los ejes X e Y para apoyo pedagógico
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, this.originY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(this.originX, p.y);
      ctx.stroke();

      // Círculo de radio 1 unidad previsto
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.42 * pulse})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, u, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Retícula central
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.6;
      const r = 7;
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y);
      ctx.lineTo(p.x + r, p.y);
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x, p.y + r);
      ctx.stroke();

      ctx.restore();
    }

    drawAsteroidTrajectories(ctx, asteroids) {
      if (!asteroids.length) return;
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.1;
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        const p = this.worldToScreen(a.x, a.y);
        const dist = Math.hypot(a.x, a.y);
        const urgent = dist < 3.6;
        ctx.strokeStyle = urgent ? 'rgba(251, 113, 133, 0.34)' : 'rgba(251, 191, 36, 0.16)';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(this.originX, this.originY);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawMissiles(ctx, missiles, time) {
      if (!missiles.length) return;
      const u = this.unitPx;

      for (let i = 0; i < missiles.length; i++) {
        const m = missiles[i];
        const cur = this.worldToScreen(m.x, m.y);
        const tgt = this.worldToScreen(m.tx, m.ty);
        const start = this.worldToScreen(m.startX, m.startY);

        ctx.save();

        // 1. Retícula de objetivo fijado en (tx, ty) + perímetro previsto r = 1
        const pulse = 0.55 + 0.45 * Math.sin(time * 12 + i);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.28 + pulse * 0.2})`;
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(tgt.x, tgt.y, u, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Cruz táctica en el punto exacto (tx, ty)
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.8;
        const cr = 7;
        ctx.beginPath();
        ctx.moveTo(tgt.x - cr, tgt.y - cr);
        ctx.lineTo(tgt.x + cr, tgt.y + cr);
        ctx.moveTo(tgt.x + cr, tgt.y - cr);
        ctx.lineTo(tgt.x - cr, tgt.y + cr);
        ctx.stroke();

        // Etiqueta de coordenadas del misil en vuelo
        const label = `(${m.tx}, ${m.ty})`;
        ctx.font = '700 11px "JetBrains Mono", monospace';
        const tw = ctx.measureText(label).width;
        const lx = tgt.x + 10;
        const ly = tgt.y - 12;
        ctx.fillStyle = 'rgba(7, 14, 26, 0.86)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(lx - 4, ly - 10, tw + 8, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx, ly - 2);

        // 2. Estela luminosa clásica estilo Missile Command desde la Tierra hasta el misil
        const trailGrad = ctx.createLinearGradient(start.x, start.y, cur.x, cur.y);
        trailGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
        trailGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.65)');
        trailGrad.addColorStop(1, '#ffffff');
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(cur.x, cur.y);
        ctx.stroke();

        // 3. Cabeza del misil interceptor orientada hacia el destino
        const angle = Math.atan2(tgt.y - start.y, tgt.x - start.x);
        ctx.translate(cur.x, cur.y);
        ctx.rotate(angle);

        // Halo motor
        ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.beginPath();
        ctx.arc(-5, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();

        // Cuerpo del interceptor
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-4, -3.4);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 3.4);
        ctx.closePath();
        ctx.fill();

        // Llama propulsora
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(-3, -2);
        ctx.lineTo(-10 - Math.random() * 4, 0);
        ctx.lineTo(-3, 2);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }
    }

    drawAsteroids(ctx, asteroids, time) {
      const u = this.unitPx;
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        const p = this.worldToScreen(a.x, a.y);
        const rPx = Math.max(6.5, a.radius * u);
        const dist = Math.hypot(a.x, a.y);

        ctx.save();

        // 1. Estela térmica de reentrada (en sentido contrario al movimiento)
        const tailLen = Math.max(18, rPx * 3.1);
        // El asteroide viaja hacia (0,0), así que su cola apunta hacia (a.x, a.y)
        const dirAngle = Math.atan2(-a.y, a.x); // en coords pantalla (Y invertida)
        const tx = p.x + Math.cos(dirAngle) * tailLen;
        const ty = p.y + Math.sin(dirAngle) * tailLen;

        const tailGrad = ctx.createLinearGradient(p.x, p.y, tx, ty);
        tailGrad.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
        tailGrad.addColorStop(0.45, 'rgba(239, 68, 68, 0.32)');
        tailGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = Math.max(3, rPx * 0.9);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        // 2. Alerta de proximidad cuando se acerca a la Tierra
        if (dist < 3.4) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 14 + i);
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.35 + pulse * 0.55})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rPx + 4 + pulse * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 3. Cuerpo rocoso facetado rotando
        ctx.translate(p.x, p.y);
        ctx.rotate(a.rotation);

        // Resplandor cálido exterior
        ctx.shadowColor = 'rgba(249, 115, 22, 0.55)';
        ctx.shadowBlur = 10;

        ctx.beginPath();
        for (let k = 0; k < a.vertices.length; k++) {
          const v = a.vertices[k];
          const vx = Math.cos(v.angle) * rPx * v.scale;
          const vy = Math.sin(v.angle) * rPx * v.scale;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();

        const rockGrad = ctx.createRadialGradient(-rPx * 0.3, -rPx * 0.3, rPx * 0.1, 0, 0, rPx * 1.15);
        rockGrad.addColorStop(0, '#fdba74');
        rockGrad.addColorStop(0.35, '#9a6b4c');
        rockGrad.addColorStop(0.8, '#4a3529');
        rockGrad.addColorStop(1, '#261a14');
        ctx.fillStyle = rockGrad;
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fed7aa';
        ctx.lineWidth = 1.15;
        ctx.stroke();

        // Pequeños cráteres para volumen 3D
        ctx.fillStyle = 'rgba(28, 18, 14, 0.52)';
        ctx.beginPath();
        ctx.arc(rPx * 0.22, -rPx * 0.12, rPx * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-rPx * 0.24, rPx * 0.22, rPx * 0.14, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawExplosions(ctx, explosions, time) {
      if (!explosions.length) return;
      const u = this.unitPx;

      for (let i = 0; i < explosions.length; i++) {
        const e = explosions[i];
        const p = this.worldToScreen(e.x, e.y);
        const rPx = Math.max(2, e.currentRadius * u);
        const alpha = e.alpha;

        ctx.save();

        // 1. Halo de plasma aditivo dentro del radio activo
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rPx);
        grad.addColorStop(0, `rgba(255, 255, 255, ${0.88 * alpha})`);
        grad.addColorStop(0.32, `rgba(253, 224, 71, ${0.65 * alpha})`);
        grad.addColorStop(0.68, `rgba(249, 115, 22, ${0.42 * alpha})`);
        grad.addColorStop(0.92, `rgba(56, 189, 248, ${0.32 * alpha})`);
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rPx, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalCompositeOperation = 'source-over';

        // 2. Anillo geométrico exacto de radio = 1 unidad (muestra el límite real de impacto)
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.9 * alpha})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rPx, 0, Math.PI * 2);
        ctx.stroke();

        // Arco giratorio táctico interior
        const spin = time * 4 + i * 1.7;
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.65 * alpha})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rPx * 0.84, spin, spin + Math.PI * 0.55);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x, p.y, rPx * 0.84, spin + Math.PI, spin + Math.PI * 1.55);
        ctx.stroke();

        // Etiqueta sutil r=1 mientras la explosión está en su fase activa plena
        if (e.phase === 'active' && u >= 20) {
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillStyle = `rgba(254, 249, 195, ${0.85 * alpha})`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('r=1', p.x, p.y);
        }

        ctx.restore();
      }
    }

    drawEarth(ctx, state) {
      const cx = this.originX;
      const cy = this.originY;
      const u = this.unitPx;
      // Radio visual de la Tierra: ~0.56 unidades para dejar despejados (±1,0) y (0,±1)
      const earthR = Math.max(13, u * 0.56);
      const shieldR = earthR * 1.32;
      const time = state.time;

      ctx.save();

      // 1. Resplandor atmosférico exterior
      const atmo = ctx.createRadialGradient(cx, cy, earthR * 0.75, cx, cy, earthR * 1.75);
      atmo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      atmo.addColorStop(0.6, 'rgba(14, 165, 233, 0.12)');
      atmo.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = atmo;
      ctx.beginPath();
      ctx.arc(cx, cy, earthR * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // 2. Globo terrestre recortado en círculo perfecto
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, earthR, 0, Math.PI * 2);
      ctx.clip();

      // Océanos con gradiente esférico
      const ocean = ctx.createRadialGradient(
        cx - earthR * 0.32, cy - earthR * 0.32, earthR * 0.1,
        cx, cy, earthR * 1.15
      );
      ocean.addColorStop(0, '#38bdf8');
      ocean.addColorStop(0.45, '#0284c7');
      ocean.addColorStop(0.85, '#0c4a6e');
      ocean.addColorStop(1, '#082f49');
      ctx.fillStyle = ocean;
      ctx.fillRect(cx - earthR, cy - earthR, earthR * 2, earthR * 2);

      // Continentes rotando suavemente
      const rot = time * 0.22;
      for (let i = 0; i < CONTINENTS.length; i++) {
        const c = CONTINENTS[i];
        const a = (c.lon + rot) % (Math.PI * 2);
        const vis = Math.cos(a);
        if (vis < -0.25) continue;
        const px = cx + Math.sin(a) * earthR * 0.85;
        const py = cy + c.lat * earthR;
        const scaleX = Math.max(0.25, Math.cos(a) * 0.85 + 0.25);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(c.rot);
        ctx.fillStyle = i % 2 === 0 ? '#22c55e' : '#16a34a';
        ctx.beginPath();
        ctx.ellipse(0, 0, earthR * c.rx * scaleX, earthR * c.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pequeño tono tierras altas
        ctx.fillStyle = 'rgba(217, 249, 157, 0.28)';
        ctx.beginPath();
        ctx.ellipse(-earthR * 0.04, -earthR * 0.03, earthR * c.rx * scaleX * 0.45, earthR * c.ry * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Casquetes polares tenues
      ctx.fillStyle = 'rgba(241, 245, 249, 0.62)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - earthR * 0.94, earthR * 0.46, earthR * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, cy + earthR * 0.95, earthR * 0.42, earthR * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Nubes translúcidas en movimiento
      const cloudRot = time * 0.34;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      for (let i = 0; i < CLOUDS.length; i++) {
        const cl = CLOUDS[i];
        const a = (cl.lon + cloudRot) % (Math.PI * 2);
        if (Math.cos(a) < -0.1) continue;
        const px = cx + Math.sin(a) * earthR * 0.88;
        const py = cy + cl.lat * earthR;
        ctx.beginPath();
        ctx.ellipse(px, py, earthR * cl.rx * Math.max(0.3, Math.cos(a)), earthR * cl.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sombra de terminador 3D para dar volumen real
      const shade = ctx.createRadialGradient(
        cx - earthR * 0.35, cy - earthR * 0.35, earthR * 0.25,
        cx + earthR * 0.18, cy + earthR * 0.18, earthR * 1.15
      );
      shade.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      shade.addColorStop(0.58, 'rgba(2, 6, 23, 0)');
      shade.addColorStop(1, 'rgba(2, 6, 23, 0.62)');
      ctx.fillStyle = shade;
      ctx.fillRect(cx - earthR, cy - earthR, earthR * 2, earthR * 2);

      ctx.restore(); // fin clip globo

      // Borde atmosférico nítido
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, earthR, 0, Math.PI * 2);
      ctx.stroke();

      // 3. Anillo de escudo orbital segmentado según vidas restantes
      const ratio = state.shields / state.maxShields;
      const shieldColor = ratio > 0.5 ? '#34d399' : (ratio > 0.25 ? '#fbbf24' : '#f43f5e');
      if (state.shields > 0) {
        const segArc = (Math.PI * 2) / state.maxShields;
        for (let s = 0; s < state.maxShields; s++) {
          const active = s < state.shields;
          const a0 = s * segArc - Math.PI * 0.5 + 0.08 + time * 0.15;
          const a1 = (s + 1) * segArc - Math.PI * 0.5 - 0.08 + time * 0.15;
          ctx.strokeStyle = active ? shieldColor : 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = active ? 2.4 : 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy, shieldR, a0, a1);
          ctx.stroke();
        }
      }

      // 4. Torreta lanzadora orbital en el anillo apuntando hacia el último disparo
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.turretAngle);
      const tDist = shieldR + 1.5;
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tDist + 7, 0);
      ctx.lineTo(tDist - 2, -4);
      ctx.lineTo(tDist - 2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Destello de boca al lanzar misil
      if (state.muzzleFlash > 0) {
        ctx.fillStyle = `rgba(253, 224, 71, ${state.muzzleFlash})`;
        ctx.beginPath();
        ctx.arc(tDist + 9, 0, 6 * state.muzzleFlash, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Etiqueta discreta (0,0) en el cuadrante I (zona libre de números de ejes)
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(186, 230, 253, 0.82)';
      ctx.fillText('(0,0)', cx + shieldR * 0.78, cy - shieldR * 0.58);

      ctx.restore();
    }

    drawParticles(ctx, particles) {
      if (!particles.length) return;
      ctx.save();
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const p = this.worldToScreen(pt.x, pt.y);
        const a = Math.max(0, pt.life / pt.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.2, pt.size * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawFloatingTexts(ctx, texts) {
      if (!texts.length) return;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < texts.length; i++) {
        const ft = texts[i];
        const p = this.worldToScreen(ft.x, ft.y);
        const a = Math.min(1, (ft.life / ft.maxLife) * 1.6);
        ctx.globalAlpha = Math.max(0, a);
        ctx.font = `800 ${ft.size || 13}px "Chakra Petch", sans-serif`;
        ctx.strokeStyle = 'rgba(4, 9, 19, 0.9)';
        ctx.lineWidth = 3.5;
        ctx.strokeText(ft.text, p.x, p.y);
        ctx.fillStyle = ft.color || '#fde047';
        ctx.fillText(ft.text, p.x, p.y);
      }
      ctx.restore();
    }
  }

  root.CartesianRenderer = CartesianRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
