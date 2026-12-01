/**
 * js/portadas-engine.js
 * ============================================================================
 * MOTOR COMPARTIDO DE PORTADAS PIXEL ART 16-BIT DINÁMICAS PARA EL ÍNDICE
 * ============================================================================
 * Cada juego registra su escena animada en su propio archivo `<carpeta>/portada.js`:
 *
 *   window.PortadasPixel.register('mi_juego', function (ctx, w, h, t, B) {
 *     // Dibuja fotograma animado 16-bit en resolución 240x150
 *   });
 */
(function (root) {
  'use strict';

  const BAYER4 = [
    [ 0,  8,  2, 10],
    [12,  4, 14,  6],
    [ 3, 11,  1,  9],
    [15,  7, 13,  5]
  ];

  const skyCache = new Map();
  const registry = new Map();
  const loadedScripts = new Set();

  function bayer4(x, y) {
    return (BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;
  }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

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
        const e2 = err * 2;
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

    function pattern(ox, oy, rows, map, scale) {
      const s = scale || 1;
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        for (let c = 0; c < row.length; c++) {
          const ch = row[c];
          if (ch !== '.' && ch !== ' ' && map[ch]) {
            rect(ox + c * s, oy + r * s, s, s, map[ch]);
          }
        }
      }
    }

    function sky(cacheKey, skyH, stops) {
      const key = `${cacheKey}_${width}x${skyH}`;
      let off = skyCache.get(key);
      if (!off) {
        off = document.createElement('canvas');
        off.width = width;
        off.height = skyH;
        const octx = off.getContext('2d');
        const segs = Math.max(1, stops.length - 1);
        const segH = skyH / segs;
        for (let i = 0; i < segs; i++) {
          const y0 = Math.floor(i * segH);
          const y1 = Math.ceil((i + 1) * segH);
          const cTop = stops[i];
          const cBot = stops[Math.min(i + 1, stops.length - 1)];
          const bandH = Math.max(1, y1 - y0);
          for (let dy = 0; dy < bandH; dy++) {
            const y = y0 + dy;
            if (y >= skyH) continue;
            const ratio = dy / Math.max(1, bandH - 1);
            octx.fillStyle = cTop;
            octx.fillRect(0, y, width, 1);
            if (ratio > 0.06) {
              octx.fillStyle = cBot;
              if (ratio >= 0.94) {
                octx.fillRect(0, y, width, 1);
              } else {
                for (let x = 0; x < width; x++) {
                  if (ratio > bayer4(x, y)) octx.fillRect(x, y, 1, 1);
                }
              }
            }
          }
        }
        skyCache.set(key, off);
      }
      ctx.drawImage(off, 0, 0);
    }

    function cloud(x, y, cLight, cMid, cShade) {
      rect(x + 4, y, 14, 3, cLight);
      rect(x + 2, y + 2, 20, 4, cLight);
      rect(x, y + 4, 24, 3, cMid);
      rect(x + 2, y + 6, 20, 2, cShade);
    }

    function ridge(baseY, amp, freq, phase, color, snowColor, snowCut) {
      for (let x = 0; x < width; x++) {
        const n1 = Math.sin(x * freq + phase);
        const n2 = Math.sin(x * freq * 2.1 + phase * 1.6) * 0.42;
        const n3 = Math.abs(Math.sin(x * freq * 0.7 + phase * 0.5)) * 0.52;
        const mh = Math.max(4, Math.round((0.5 + 0.5 * (n1 * 0.55 + n2 + n3)) * amp));
        vline(x, baseY - mh, mh, color);
        if (snowColor && mh > snowCut) {
          vline(x, baseY - mh, Math.min(8, mh - snowCut + 2), snowColor);
        }
      }
    }

    return { px, rect, hline, vline, line, circle, ellipse, star, pattern, sky, cloud, ridge, hash };
  }

  /**
   * Portada genérica animada de respaldo para cualquier juego nuevo sin portada.js propio.
   */
  function drawFallback(ctx, w, h, t, B) {
    B.sky('fallback_arcade', h, ['#071326', '#102647', '#1b3e6b', '#0f172a']);
    for (let i = 0; i < 36; i++) {
      const sx = Math.round(hash(i * 17) * w);
      const sy = Math.round(hash(i * 31) * (h * 0.65));
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i));
      B.star(sx, sy, i % 3 === 0 ? '#fde047' : '#bae6fd', i % 7 === 0, tw);
    }
    const groundY = Math.round(h * 0.74);
    B.rect(0, groundY, w, h - groundY, '#0d1b2a');
    B.hline(0, groundY, w, '#38bdf8');
    // Perspectiva retro animada
    const offset = (t * 14) % 16;
    for (let i = 0; i < 5; i++) {
      const y = groundY + Math.round(Math.pow((i * 16 + offset) / 80, 1.5) * (h - groundY));
      B.hline(0, y, w, '#0ea5e9', 0.35);
    }
    // Bloque flotante pixel-art con estrella
    const cx = Math.round(w / 2);
    const cy = Math.round(h * 0.44 + Math.sin(t * 3.5) * 4);
    B.rect(cx - 18, cy - 16, 36, 32, '#101522');
    B.rect(cx - 16, cy - 14, 32, 28, '#f59e0b');
    B.rect(cx - 15, cy - 13, 30, 6, '#fde047');
    B.rect(cx - 15, cy + 8, 30, 5, '#b45309');
    B.pattern(cx - 6, cy - 6, [
      '.....YY.....',
      '....YYYY....',
      '.YYYYYYYYYY.',
      '..YYYYYYYY..',
      '...YYYYYY...',
      '..YYY..YYY..',
      '.YY......YY.'
    ], { Y: '#fffbeb' });
  }

  function register(id, drawFn) {
    if (!id || typeof drawFn !== 'function') return;
    registry.set(String(id), drawFn);
  }

  function loadScript(carpeta, filename, cacheBust) {
    const key = `${carpeta}/${filename}`;
    if (loadedScripts.has(key)) return Promise.resolve();
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = `./${encodeURIComponent(carpeta)}/${filename}${cacheBust || ''}`;
      script.async = true;
      script.onload = () => {
        loadedScripts.add(key);
        resolve();
      };
      script.onerror = () => resolve();
      document.head.appendChild(script);
    });
  }

  function draw(canvas, id, t) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const w = canvas.width;
    const h = canvas.height;
    const B = createBrush(ctx, w, h);
    const fn = registry.get(String(id)) || drawFallback;
    fn(ctx, w, h, t || 0, B);
  }

  root.PortadasPixel = {
    register,
    loadScript,
    draw,
    createBrush,
    hash
  };
})(typeof window !== 'undefined' ? window : globalThis);
