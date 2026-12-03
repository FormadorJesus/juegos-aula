/**
 * invasion_alien/js/pixel-engine.js
 * ============================================================================
 * MOTOR DE PIXEL ART 16-BIT (PixelGrid, PixelBrush, PixelParticles)
 * ============================================================================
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

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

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

    applyOutline(outlineColor) {
      const col = outlineColor || '#090d16';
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

    render(ctx, offsetX, offsetY, scale) {
      const ox = Math.round(offsetX || 0);
      const oy = Math.round(offsetY || 0);
      const s = scale || 1;
      for (let y = 0; y < this.h; y++) {
        let x = 0;
        while (x < this.w) {
          const color = this.data[y * this.w + x];
          if (!color) { x++; continue; }
          let run = 1;
          while (x + run < this.w && this.data[y * this.w + x + run] === color) run++;
          ctx.fillStyle = color;
          ctx.fillRect(ox + x * s, oy + y * s, run * s, s);
          x += run;
        }
      }
    }
  }

  const skyCache = new Map();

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

    function line(x0, y0, x1, y1, color, alpha) {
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
        px(ix0, iy0, color, alpha);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; ix0 += sx; }
        if (e2 < dx)  { err += dx; iy0 += sy; }
      }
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

    function ellipse(cx, cy, rx, ry, color, alpha) {
      const prev = ctx.globalAlpha;
      if (alpha !== undefined && alpha < 1) ctx.globalAlpha = prev * alpha;
      ctx.fillStyle = color;
      for (let dy = -ry; dy <= ry; dy++) {
        const ratio = 1 - (dy * dy) / (ry * ry + 0.25);
        if (ratio < 0) continue;
        const span = Math.floor(rx * Math.sqrt(ratio));
        ctx.fillRect(Math.round(cx - span), Math.round(cy + dy), span * 2 + 1, 1);
      }
      if (alpha !== undefined && alpha < 1) ctx.globalAlpha = prev;
    }

    function ditherSky(cacheKey, totalH, stops) {
      const key = `${cacheKey}_${width}x${totalH}`;
      let off = skyCache.get(key);
      if (!off) {
        off = document.createElement('canvas');
        off.width = width;
        off.height = totalH;
        const octx = off.getContext('2d');
        const segs = Math.max(1, stops.length - 1);
        const segH = totalH / segs;
        for (let i = 0; i < segs; i++) {
          const y0 = Math.floor(i * segH);
          const y1 = Math.ceil((i + 1) * segH);
          const cTop = stops[i];
          const cBot = stops[Math.min(i + 1, stops.length - 1)];
          const bandH = Math.max(1, y1 - y0);
          for (let dy = 0; dy < bandH; dy++) {
            const y = y0 + dy;
            if (y >= totalH) continue;
            const ratio = dy / Math.max(1, bandH - 1);
            octx.fillStyle = cTop;
            octx.fillRect(0, y, width, 1);
            if (ratio > 0.06) {
              octx.fillStyle = cBot;
              if (ratio >= 0.94) {
                octx.fillRect(0, y, width, 1);
              } else {
                for (let x = 0; x < width; x++) {
                  if (ratio > bayerThreshold(x, y, true)) octx.fillRect(x, y, 1, 1);
                }
              }
            }
          }
        }
        skyCache.set(key, off);
      }
      ctx.drawImage(off, 0, 0);
    }

    function star(cx, cy, color, big, alpha) {
      px(cx, cy, color, alpha);
      if (big) {
        const a = (alpha === undefined ? 1 : alpha) * 0.55;
        px(cx - 1, cy, color, a);
        px(cx + 1, cy, color, a);
        px(cx, cy - 1, color, a);
        px(cx, cy + 1, color, a);
      }
    }

    return { px, rect, hline, vline, line, circle, ellipse, ditherSky, star, hash };
  }

  class PixelParticles {
    constructor() {
      this.items = [];
    }

    burst(x, y, colors, count, options) {
      const opts = Object.assign({
        speedMin: 18,
        speedMax: 85,
        gravity: 90,
        lifeMin: 0.35,
        lifeMax: 0.85,
        sizeMin: 1,
        sizeMax: 3,
        spreadUp: false
      }, options || {});

      for (let i = 0; i < (count || 16); i++) {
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
    bayerThreshold,
    hash
  };
})(typeof window !== 'undefined' ? window : globalThis);
