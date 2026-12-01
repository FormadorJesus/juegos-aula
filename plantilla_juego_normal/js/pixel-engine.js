/**
 * plantilla_juego_normal/js/pixel-engine.js
 * ============================================================================
 * MOTOR REUTILIZABLE DE PIXEL ART 16-BIT
 * ============================================================================
 * Proporciona:
 * - PixelGrid: lienzo discreto para sprites con dithering Bayer 2x2 y 4x4,
 *   silueta automática (outline 1px), espejado horizontal y patrones ASCII.
 * - PixelBrush: pincel rápido sobre Canvas 2D para fondos animados 16-bit.
 * - PixelParticles: sistema ligero de partículas pixel-perfect (chispas,
 *   confeti, humo, destellos) sobre el escenario.
 */
(function (root) {
  'use strict';

  const BAYER2 = [
    [0, 2],
    [3, 1]
  ];

  const BAYER4 = [
    [ 0,  8,  2, 10],
    [12,  4, 14,  6],
    [ 3, 11,  1,  9],
    [15,  7, 13,  5]
  ];

  function bayerThreshold(x, y, use4) {
    if (use4) {
      return (BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;
    }
    return (BAYER2[((y % 2) + 2) % 2][((x % 2) + 2) % 2] + 0.5) / 4;
  }

  /**
   * Buffer 2D de precisión exacta (sin anti-aliasing) para sprites 16-bit.
   */
  class PixelGrid {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.data = new Array(w * h).fill(null);
    }

    clear() {
      this.data.fill(null);
    }

    set(x, y, color) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h || !color) return;
      this.data[iy * this.w + ix] = color;
    }

    px(x, y, color) {
      this.set(x, y, color);
    }

    get(x, y) {
      if (x < 0 || x >= this.w || y < 0 || y >= this.h) return null;
      return this.data[y * this.w + x];
    }

    rect(x, y, w, h, color) {
      const x0 = Math.round(x);
      const y0 = Math.round(y);
      const rw = Math.round(w);
      const rh = Math.round(h);
      for (let j = 0; j < rh; j++) {
        for (let i = 0; i < rw; i++) {
          this.set(x0 + i, y0 + j, color);
        }
      }
    }

    ditherRect(x, y, w, h, colorA, colorB, ratio, use4) {
      const x0 = Math.round(x);
      const y0 = Math.round(y);
      const rw = Math.round(w);
      const rh = Math.round(h);
      const r = ratio === undefined ? 0.5 : ratio;
      for (let j = 0; j < rh; j++) {
        for (let i = 0; i < rw; i++) {
          const t = bayerThreshold(x0 + i, y0 + j, use4);
          this.set(x0 + i, y0 + j, r > t ? colorB : colorA);
        }
      }
    }

    hline(x, y, len, color) {
      for (let i = 0; i < len; i++) this.set(x + i, y, color);
    }

    vline(x, y, len, color) {
      for (let j = 0; j < len; j++) this.set(x, y + j, color);
    }

    line(x0, y0, x1, y1, color) {
      let ix0 = Math.round(x0);
      let iy0 = Math.round(y0);
      const ix1 = Math.round(x1);
      const iy1 = Math.round(y1);
      const dx = Math.abs(ix1 - ix0);
      const dy = Math.abs(iy1 - iy0);
      const sx = ix0 < ix1 ? 1 : -1;
      const sy = iy0 < iy1 ? 1 : -1;
      let err = dx - dy;
      while (true) {
        this.set(ix0, iy0, color);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; ix0 += sx; }
        if (e2 < dx)  { err += dx; iy0 += sy; }
      }
    }

    circle(cx, cy, r, color) {
      const r2 = r * r + 0.25;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r2) {
            this.set(cx + dx, cy + dy, color);
          }
        }
      }
    }

    ellipse(cx, cy, rx, ry, color) {
      for (let y = -ry; y <= ry; y++) {
        for (let x = -rx; x <= rx; x++) {
          if ((x * x) / (rx * rx + 0.25) + (y * y) / (ry * ry + 0.25) <= 1) {
            this.set(cx + x, cy + y, color);
          }
        }
      }
    }

    pattern(ox, oy, rows, map) {
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        for (let c = 0; c < row.length; c++) {
          const ch = row[c];
          if (ch !== '.' && ch !== ' ' && map[ch]) {
            this.set(ox + c, oy + r, map[ch]);
          }
        }
      }
    }

    /**
     * Añade un contorno pixel-art nítido de 1 px alrededor de los píxeles sólidos.
     */
    applyOutline(outlineColor) {
      const col = outlineColor || '#111622';
      const copy = this.data.slice();
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          if (copy[y * this.w + x] !== null) continue;
          for (let d = 0; d < 4; d++) {
            const nx = x + dirs[d][0];
            const ny = y + dirs[d][1];
            if (nx >= 0 && nx < this.w && ny >= 0 && ny < this.h && copy[ny * this.w + nx] !== null) {
              this.data[y * this.w + x] = col;
              break;
            }
          }
        }
      }
    }

    mirrorH() {
      const out = new Array(this.w * this.h).fill(null);
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          out[y * this.w + (this.w - 1 - x)] = this.data[y * this.w + x];
        }
      }
      this.data = out;
    }

    /**
     * Dibuja la cuadrícula en un Canvas 2D agrupando tramos horizontales del mismo color
     * para máximo rendimiento a 60 FPS.
     */
    render(ctx, offsetX, offsetY, scale) {
      const ox = Math.round(offsetX || 0);
      const oy = Math.round(offsetY || 0);
      const s = scale || 1;
      for (let y = 0; y < this.h; y++) {
        let x = 0;
        while (x < this.w) {
          const color = this.data[y * this.w + x];
          if (!color) {
            x++;
            continue;
          }
          let run = 1;
          while (x + run < this.w && this.data[y * this.w + x + run] === color) {
            run++;
          }
          ctx.fillStyle = color;
          ctx.fillRect(ox + x * s, oy + y * s, run * s, s);
          x += run;
        }
      }
    }
  }

  /**
   * Pincel rápido pixel-perfect para escenarios y fondos animados 16-bit.
   */
  function createBrush(ctx, width, height) {
    function px(x, y, color, alpha) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= width || iy < 0 || iy >= height) return;
      if (alpha !== undefined && alpha < 1) {
        const prev = ctx.globalAlpha;
        ctx.globalAlpha = prev * alpha;
        ctx.fillStyle = color;
        ctx.fillRect(ix, iy, 1, 1);
        ctx.globalAlpha = prev;
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(ix, iy, 1, 1);
      }
    }

    function rect(x, y, w, h, color, alpha) {
      const x0 = Math.round(x);
      const y0 = Math.round(y);
      const rw = Math.round(w);
      const rh = Math.round(h);
      if (rw <= 0 || rh <= 0) return;
      if (alpha !== undefined && alpha < 1) {
        const prev = ctx.globalAlpha;
        ctx.globalAlpha = prev * alpha;
        ctx.fillStyle = color;
        ctx.fillRect(x0, y0, rw, rh);
        ctx.globalAlpha = prev;
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(x0, y0, rw, rh);
      }
    }

    function hline(x, y, len, color, alpha) {
      rect(x, y, len, 1, color, alpha);
    }

    function vline(x, y, len, color, alpha) {
      rect(x, y, 1, len, color, alpha);
    }

    function circle(cx, cy, r, color, alpha) {
      const r2 = r * r + 0.25;
      const prev = ctx.globalAlpha;
      if (alpha !== undefined && alpha < 1) ctx.globalAlpha = prev * alpha;
      ctx.fillStyle = color;
      for (let dy = -r; dy <= r; dy++) {
        const span = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
        ctx.fillRect(Math.round(cx - span), Math.round(cy + dy), span * 2 + 1, 1);
      }
      if (alpha !== undefined && alpha < 1) ctx.globalAlpha = prev;
    }

    function ditherBand(yStart, h, colorTop, colorBottom) {
      for (let dy = 0; dy < h; dy++) {
        const y = Math.round(yStart + dy);
        if (y < 0 || y >= height) continue;
        const ratio = dy / Math.max(1, h - 1);
        if (ratio <= 0.08) {
          ctx.fillStyle = colorTop;
          ctx.fillRect(0, y, width, 1);
        } else if (ratio >= 0.92) {
          ctx.fillStyle = colorBottom;
          ctx.fillRect(0, y, width, 1);
        } else {
          ctx.fillStyle = colorTop;
          ctx.fillRect(0, y, width, 1);
          ctx.fillStyle = colorBottom;
          for (let x = 0; x < width; x++) {
            if (ratio > bayerThreshold(x, y, true)) {
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      }
    }

    /**
     * Cielo degradado en bandas con tramado Bayer 16-bit.
     * stops: array de colores hex de arriba a abajo.
     */
    function ditherSky(yStart, totalH, stops) {
      if (!stops || stops.length === 0) return;
      if (stops.length === 1) {
        rect(0, yStart, width, totalH, stops[0]);
        return;
      }
      const segments = stops.length - 1;
      const segH = totalH / segments;
      for (let i = 0; i < segments; i++) {
        const y0 = Math.floor(yStart + i * segH);
        const y1 = Math.ceil(yStart + (i + 1) * segH);
        ditherBand(y0, Math.max(1, y1 - y0), stops[i], stops[i + 1]);
      }
    }

    function star(cx, cy, color, big) {
      px(cx, cy, color);
      if (big) {
        px(cx - 1, cy, color, 0.6);
        px(cx + 1, cy, color, 0.6);
        px(cx, cy - 1, color, 0.6);
        px(cx, cy + 1, color, 0.6);
      }
    }

    return { px, rect, hline, vline, circle, ditherBand, ditherSky, star };
  }

  /**
   * Sistema de partículas pixel-perfect para efectos de acierto, fallo y confeti.
   */
  class PixelParticles {
    constructor() {
      this.items = [];
    }

    burst(x, y, colors, count, options) {
      const opts = Object.assign({
        speedMin: 20,
        speedMax: 85,
        gravity: 130,
        lifeMin: 0.45,
        lifeMax: 1.0,
        sizeMin: 1,
        sizeMax: 3,
        spreadUp: true
      }, options || {});

      for (let i = 0; i < (count || 18); i++) {
        const angle = opts.spreadUp
          ? -Math.PI * (0.12 + Math.random() * 0.76)
          : Math.random() * Math.PI * 2;
        const spd = opts.speedMin + Math.random() * (opts.speedMax - opts.speedMin);
        this.items.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          gravity: opts.gravity,
          life: opts.lifeMin + Math.random() * (opts.lifeMax - opts.lifeMin),
          maxLife: opts.lifeMax,
          size: Math.round(opts.sizeMin + Math.random() * (opts.sizeMax - opts.sizeMin)),
          color: colors[i % colors.length]
        });
      }
    }

    update(dt) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const p = this.items[i];
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.items.splice(i, 1);
      }
    }

    draw(ctx) {
      for (let i = 0; i < this.items.length; i++) {
        const p = this.items[i];
        const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.6)));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }

    clear() {
      this.items.length = 0;
    }
  }

  root.PixelEngine = {
    PixelGrid,
    createBrush,
    PixelParticles,
    bayerThreshold
  };
})(typeof window !== 'undefined' ? window : globalThis);
