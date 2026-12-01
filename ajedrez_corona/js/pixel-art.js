/**
 * ajedrez_corona/js/pixel-art.js
 * ============================================================================
 * MOTOR DE SPRITES PIXEL ART 16-BIT ANIMADOS DE TROPAS MEDIEVALES + VFX
 * ============================================================================
 */
(function (root) {
  'use strict';

  const SPRITE_W = 36;
  const SPRITE_H = 40;

  const ARMIES = {
    w: {
      name: 'Reino de Marfil',
      out: '#111827',
      rim: '#ffffff',
      armorHi: '#ffffff',
      armorMid: '#e2e8f0',
      armorSh: '#94a3b8',
      armorDk: '#64748b',
      clothHi: '#60a5fa',
      clothMid: '#2563eb',
      clothSh: '#1e40af',
      goldHi: '#fef08a',
      goldMid: '#f59e0b',
      goldSh: '#b45309',
      woodHi: '#d97706',
      woodMid: '#92400e',
      woodSh: '#5c2d0c',
      skinHi: '#fde6c4',
      skinMid: '#eab689',
      skinSh: '#c28558',
      horseHi: '#f8fafc',
      horseMid: '#cbd5e1',
      horseSh: '#64748b',
      orbHi: '#e0f2fe',
      orbMid: '#38bdf8',
      orbSh: '#0284c7',
      eye: '#0f172a',
      baseTop: '#f1f5f9',
      baseRim: '#f59e0b',
      baseSh: '#64748b',
      spark: '#fde047'
    },
    b: {
      name: 'Legión Obsidiana',
      out: '#05070d',
      rim: '#94a3b8',
      armorHi: '#94a3b8',
      armorMid: '#475569',
      armorSh: '#1e293b',
      armorDk: '#0f172a',
      clothHi: '#f87171',
      clothMid: '#dc2626',
      clothSh: '#7f1d1d',
      goldHi: '#fde68a',
      goldMid: '#d97706',
      goldSh: '#78350f',
      woodHi: '#a16207',
      woodMid: '#713f12',
      woodSh: '#422006',
      skinHi: '#f5cba7',
      skinMid: '#d99a6c',
      skinSh: '#9e633b',
      horseHi: '#64748b',
      horseMid: '#334155',
      horseSh: '#0f172a',
      orbHi: '#fecaca',
      orbMid: '#f43f5e',
      orbSh: '#9f1239',
      eye: '#fde047',
      baseTop: '#334155',
      baseRim: '#ef4444',
      baseSh: '#090d16',
      spark: '#f87171'
    }
  };

  class PixelGrid {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.data = new Array(w * h).fill(null);
    }
    set(x, y, col) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h || !col) return;
      this.data[iy * this.w + ix] = col;
    }
    rect(x, y, w, h, col) {
      const x0 = Math.round(x);
      const y0 = Math.round(y);
      const rw = Math.round(w);
      const rh = Math.round(h);
      for (let j = 0; j < rh; j++) {
        for (let i = 0; i < rw; i++) {
          this.set(x0 + i, y0 + j, col);
        }
      }
    }
    hline(x, y, len, col) { this.rect(x, y, len, 1, col); }
    vline(x, y, len, col) { this.rect(x, y, 1, len, col); }
    line(x0, y0, x1, y1, col) {
      let ix0 = Math.round(x0), iy0 = Math.round(y0);
      const ix1 = Math.round(x1), iy1 = Math.round(y1);
      const dx = Math.abs(ix1 - ix0), dy = Math.abs(iy1 - iy0);
      const sx = ix0 < ix1 ? 1 : -1, sy = iy0 < iy1 ? 1 : -1;
      let err = dx - dy;
      while (true) {
        this.set(ix0, iy0, col);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = err * 2;
        if (e2 > -dy) { err -= dy; ix0 += sx; }
        if (e2 < dx) { err += dx; iy0 += sy; }
      }
    }
    ellipse(cx, cy, rx, ry, col) {
      for (let y = -ry; y <= ry; y++) {
        for (let x = -rx; x <= rx; x++) {
          if ((x * x) / (rx * rx + 0.25) + (y * y) / (ry * ry + 0.25) <= 1) {
            this.set(cx + x, cy + y, col);
          }
        }
      }
    }
    applyOutline(outColor, rimColorForDark) {
      const copy = this.data.slice();
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          if (copy[y * this.w + x] !== null) continue;
          let touch = false;
          for (let d = 0; d < 4; d++) {
            const nx = x + dirs[d][0], ny = y + dirs[d][1];
            if (nx >= 0 && nx < this.w && ny >= 0 && ny < this.h && copy[ny * this.w + nx] !== null) {
              touch = true;
              break;
            }
          }
          if (touch) {
            if (rimColorForDark && y < this.h - 6 && copy[(y + 1) * this.w + x] !== null && (y === 0 || copy[(y - 1) * this.w + x] === null)) {
              this.data[y * this.w + x] = rimColorForDark;
            } else {
              this.data[y * this.w + x] = outColor;
            }
          }
        }
      }
    }
    toCanvas() {
      const cv = document.createElement('canvas');
      cv.width = this.w;
      cv.height = this.h;
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      for (let y = 0; y < this.h; y++) {
        let x = 0;
        while (x < this.w) {
          const col = this.data[y * this.w + x];
          if (!col) { x++; continue; }
          let run = 1;
          while (x + run < this.w && this.data[y * this.w + x + run] === col) run++;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, run, 1);
          x += run;
        }
      }
      return cv;
    }
  }

  function drawPedestal(g, P, width) {
    const cx = 18;
    const hw = Math.floor((width || 20) / 2);
    g.rect(cx - hw, 35, hw * 2, 3, P.baseSh);
    g.rect(cx - hw + 1, 34, hw * 2 - 2, 2, P.baseTop);
    g.hline(cx - hw + 1, 36, hw * 2 - 2, P.baseRim);
  }

  function drawLancero(g, P, frame, state) {
    const bob = (frame === 1 || frame === 2) ? -1 : 0;
    const attack = state === 'attack';
    const sel = state === 'selected';
    const yOff = bob + (sel ? -1 : 0);

    drawPedestal(g, P, 18);

    const step = (state === 'move' || attack) ? (frame % 2 === 0 ? 1 : -1) : 0;
    g.rect(13, 30 + (step > 0 ? -1 : 0), 4, 4, P.armorDk);
    g.rect(19, 30 + (step < 0 ? -1 : 0), 4, 4, P.armorDk);
    g.hline(13, 30 + (step > 0 ? -1 : 0), 4, P.armorSh);
    g.hline(19, 30 + (step < 0 ? -1 : 0), 4, P.armorSh);

    g.rect(12, 21 + yOff, 12, 9, P.clothMid);
    g.rect(13, 21 + yOff, 4, 8, P.clothHi);
    g.rect(20, 22 + yOff, 4, 8, P.clothSh);
    g.hline(12, 27 + yOff, 12, P.goldSh);
    g.rect(16, 26 + yOff, 4, 2, P.goldHi);

    g.rect(10, 20 + yOff, 4, 4, P.armorMid);
    g.hline(10, 20 + yOff, 3, P.armorHi);
    g.rect(22, 20 + yOff, 4, 4, P.armorSh);
    g.hline(22, 20 + yOff, 3, P.armorMid);

    g.rect(14, 15 + yOff, 8, 5, P.skinMid);
    g.rect(14, 15 + yOff, 4, 3, P.skinHi);
    g.set(16, 17 + yOff, P.eye);
    g.set(20, 17 + yOff, P.eye);

    g.rect(13, 11 + yOff, 10, 5, P.armorMid);
    g.rect(14, 10 + yOff, 8, 2, P.armorHi);
    g.hline(11, 14 + yOff, 14, P.armorSh);
    g.hline(12, 13 + yOff, 12, P.armorHi);
    g.rect(17, 8 + yOff, 2, 2, P.clothHi);
    g.set(18, 9 + yOff, P.goldHi);

    const shY = 22 + yOff + (frame === 2 ? -1 : 0);
    g.rect(8, shY, 7, 7, P.armorMid);
    g.rect(9, shY + 1, 5, 5, P.clothMid);
    g.vline(11, shY + 1, 5, P.goldHi);
    g.hline(9, shY + 3, 5, P.goldMid);
    g.rect(9, shY + 7, 5, 2, P.armorSh);
    g.rect(10, shY + 9, 3, 1, P.armorDk);
    g.hline(8, shY, 7, P.armorHi);

    if (attack) {
      g.line(23, 25 + yOff, 33, 12 + yOff, P.woodMid);
      g.line(23, 24 + yOff, 32, 12 + yOff, P.woodHi);
      g.rect(31, 9 + yOff, 3, 4, P.armorHi);
      g.set(33, 8 + yOff, '#ffffff');
      g.set(34, 10 + yOff, P.spark);
    } else {
      const spearShift = (frame === 1) ? -1 : 0;
      g.vline(26, 8 + yOff + spearShift, 25, P.woodMid);
      g.vline(27, 9 + yOff + spearShift, 24, P.woodSh);
      const wave = (frame % 2 === 0) ? 0 : 1;
      g.rect(28, 11 + yOff + spearShift, 4, 3, P.clothMid);
      g.hline(28, 11 + yOff + spearShift, 3, P.clothHi);
      g.rect(31, 12 + yOff + spearShift + wave, 2, 2, P.goldMid);
      g.rect(25, 5 + yOff + spearShift, 3, 4, P.armorMid);
      g.vline(26, 3 + yOff + spearShift, 5, P.armorHi);
      if (frame === 0 || sel) g.set(26, 2 + yOff + spearShift, '#ffffff');
    }
  }

  function drawCaballero(g, P, frame, state) {
    const attack = state === 'attack';
    const sel = state === 'selected';
    const rear = (attack || sel || frame === 2) ? -1 : 0;
    const headNod = (frame === 1 || frame === 2) ? 1 : 0;

    drawPedestal(g, P, 22);

    const frontLift = (attack || sel) ? -3 : (frame === 2 ? -2 : 0);
    g.rect(20, 29, 4, 5, P.horseSh);
    g.rect(24, 28, 3, 6, P.horseMid);
    g.hline(20, 33, 4, P.armorDk);
    g.hline(24, 33, 3, P.armorDk);
    g.rect(10, 28 + frontLift, 4, 6 - Math.max(0, -frontLift - 1), P.horseMid);
    g.rect(14, 29 + Math.floor(frontLift / 2), 3, 5, P.horseSh);
    g.hline(10, 33 + frontLift, 4, P.armorDk);

    const tailWave = (frame % 2 === 0) ? 0 : 1;
    g.rect(27, 23 + rear, 4, 3, P.horseSh);
    g.rect(29, 25 + rear + tailWave, 4, 4, P.horseMid);
    g.rect(31, 28 + rear + tailWave, 2, 2, P.horseHi);

    g.rect(10, 21 + rear, 18, 9, P.horseMid);
    g.rect(11, 21 + rear, 15, 3, P.horseHi);
    g.rect(11, 23 + rear, 16, 6, P.clothMid);
    g.rect(12, 23 + rear, 6, 4, P.clothHi);
    g.rect(21, 24 + rear, 6, 5, P.clothSh);
    g.hline(11, 28 + rear, 16, P.goldHi);
    g.hline(11, 23 + rear, 16, P.goldMid);

    const hy = 11 + rear + headNod;
    g.rect(10, hy + 4, 8, 9, P.horseMid);
    g.rect(11, hy + 4, 3, 8, P.horseHi);
    g.rect(16, hy + 3, 3, 9, P.armorMid);
    g.vline(18, hy + 3, 8, P.goldMid);
    g.rect(5, hy + 2, 11, 6, P.horseMid);
    g.rect(6, hy + 1, 9, 3, P.horseHi);
    g.rect(4, hy + 4, 4, 4, P.horseSh);
    g.rect(6, hy + 1, 6, 4, P.armorHi);
    g.hline(5, hy + 5, 5, P.goldMid);
    g.set(9, hy + 3, P.eye);
    g.rect(11, hy - 1, 2, 3, P.horseHi);
    g.rect(14, hy - 1, 2, 3, P.horseMid);

    const ky = 10 + rear;
    g.rect(17, ky + 6, 8, 7, P.armorMid);
    g.rect(18, ky + 6, 3, 6, P.armorHi);
    g.rect(22, ky + 7, 3, 5, P.armorSh);
    g.rect(16, ky + 8, 5, 6, P.clothMid);
    g.vline(18, ky + 8, 6, P.goldHi);
    g.hline(16, ky + 8, 5, P.armorHi);

    g.rect(18, ky, 7, 6, P.armorMid);
    g.rect(18, ky, 4, 3, P.armorHi);
    g.hline(18, ky + 3, 5, P.out);
    g.hline(19, ky + 2, 3, P.goldHi);

    const plumeWave = (frame === 1 || frame === 3) ? 1 : 0;
    g.rect(21, ky - 3, 5, 3, P.clothHi);
    g.rect(24, ky - 2 + plumeWave, 6, 3, P.clothMid);
    g.rect(28, ky + plumeWave, 4, 3, P.clothSh);
    g.set(22, ky - 3, P.goldHi);

    if (attack) {
      g.line(18, ky + 8, 3, ky + 3, P.armorHi);
      g.line(18, ky + 9, 4, ky + 4, P.goldMid);
      g.rect(2, ky + 1, 3, 3, '#ffffff');
      g.set(1, ky + 2, P.spark);
    } else {
      g.line(23, ky + 9, 29, 3 + rear, P.armorMid);
      g.line(24, ky + 9, 30, 3 + rear, P.armorHi);
      g.rect(29, 2 + rear, 2, 2, P.goldHi);
    }
  }

  function drawTorre(g, P, frame, state) {
    const attack = state === 'attack';
    const sel = state === 'selected';
    const shake = (state === 'move' && frame % 2 === 1) ? 1 : 0;

    drawPedestal(g, P, 24);

    g.rect(8 + shake, 28, 20, 6, P.armorSh);
    g.rect(9 + shake, 28, 9, 5, P.armorMid);
    g.hline(8 + shake, 28, 20, P.armorHi);

    g.rect(10 + shake, 14, 16, 15, P.armorMid);
    g.rect(10 + shake, 14, 6, 15, P.armorHi);
    g.rect(21 + shake, 14, 5, 15, P.armorSh);

    g.hline(10 + shake, 18, 16, P.armorDk);
    g.hline(10 + shake, 23, 16, P.armorDk);
    g.vline(15 + shake, 14, 4, P.armorDk);
    g.vline(21 + shake, 18, 5, P.armorDk);
    g.vline(14 + shake, 23, 5, P.armorDk);

    g.rect(14 + shake, 25, 8, 9, P.woodSh);
    g.rect(15 + shake, 24, 6, 10, P.woodMid);
    g.hline(15 + shake, 27, 6, P.armorDk);
    g.hline(15 + shake, 30, 6, P.armorDk);
    g.vline(18 + shake, 24, 10, P.woodSh);
    g.rect(16 + shake, 19, 4, 4, P.clothMid);
    g.rect(17 + shake, 20, 2, 2, P.goldHi);

    g.rect(7 + shake, 11, 22, 4, P.armorMid);
    g.hline(7 + shake, 11, 22, P.armorHi);
    g.hline(7 + shake, 14, 22, P.armorDk);
    g.rect(7 + shake, 7, 5, 5, P.armorMid);
    g.rect(7 + shake, 7, 3, 4, P.armorHi);
    g.rect(15 + shake, 7, 6, 5, P.armorMid);
    g.rect(15 + shake, 7, 3, 4, P.armorHi);
    g.rect(24 + shake, 7, 5, 5, P.armorSh);
    g.rect(24 + shake, 7, 2, 4, P.armorMid);

    const flameH = (frame % 2 === 0) ? 2 : 3;
    g.rect(9 + shake, 6 - (flameH - 2), 2, flameH, '#f59e0b');
    g.set(9 + shake, 5 - (flameH - 2), '#fef08a');
    g.rect(25 + shake, 6 - (flameH - 2), 2, flameH, '#f59e0b');
    g.set(25 + shake, 5 - (flameH - 2), '#fef08a');

    g.vline(18 + shake, 1, 7, P.goldMid);
    g.set(18 + shake, 1, P.goldHi);
    const w1 = (frame === 1 || frame === 2) ? 1 : 0;
    const w2 = (frame === 2 || frame === 3) ? 1 : 0;
    g.rect(19 + shake, 2, 4, 3, P.clothMid);
    g.hline(19 + shake, 2, 4, P.clothHi);
    g.rect(23 + shake, 2 + w1, 4, 3, P.clothMid);
    g.rect(27 + shake, 3 + w2, 3, 2, P.goldHi);

    if (attack || sel) {
      g.rect(16 + shake, 8, 4, 3, P.spark);
      if (attack) {
        g.line(18, 9, 32, 5, '#fef08a');
        g.rect(31, 4, 3, 3, '#ffffff');
      }
    }
  }

  function drawAlfil(g, P, frame, state) {
    const bob = (frame === 1 || frame === 2) ? -1 : 0;
    const attack = state === 'attack';
    const sel = state === 'selected';
    const yOff = bob + (sel ? -1 : 0);

    drawPedestal(g, P, 20);

    g.rect(11, 23 + yOff, 14, 11 - yOff, P.clothMid);
    g.rect(12, 22 + yOff, 5, 12 - yOff, P.clothHi);
    g.rect(20, 23 + yOff, 5, 11 - yOff, P.clothSh);
    g.rect(16, 21 + yOff, 4, 13 - yOff, P.armorMid);
    g.vline(17, 21 + yOff, 13 - yOff, P.goldHi);
    g.vline(18, 21 + yOff, 13 - yOff, P.goldMid);
    g.hline(10, 33, 16, P.goldSh);

    g.rect(10, 19 + yOff, 16, 5, P.armorMid);
    g.rect(11, 19 + yOff, 7, 3, P.armorHi);
    g.hline(10, 23 + yOff, 16, P.goldMid);

    g.rect(15, 14 + yOff, 6, 5, P.skinMid);
    g.rect(15, 14 + yOff, 3, 3, P.skinHi);
    g.set(16, 16 + yOff, P.eye);
    g.set(19, 16 + yOff, P.eye);

    g.rect(13, 8 + yOff, 10, 7, P.armorMid);
    g.rect(14, 5 + yOff, 8, 5, P.armorHi);
    g.rect(15, 3 + yOff, 6, 3, P.armorHi);
    g.rect(17, 1 + yOff, 2, 2, P.goldHi);
    g.hline(13, 13 + yOff, 10, P.goldMid);
    g.hline(14, 12 + yOff, 8, P.goldHi);
    g.line(19, 5 + yOff, 22, 9 + yOff, P.clothSh);
    g.line(18, 6 + yOff, 21, 10 + yOff, P.goldMid);

    const orbPulse = (frame === 1 || frame === 3) ? 1 : 0;
    const sx = attack ? 29 : 27;
    g.vline(sx, 12 + yOff, 22 - yOff, P.woodMid);
    g.vline(sx + 1, 13 + yOff, 21 - yOff, P.woodSh);
    g.hline(sx - 1, 12 + yOff, 4, P.goldMid);

    const oy = (attack ? 6 : 8) + yOff - orbPulse;
    g.ellipse(sx, oy, attack ? 4 : 3, attack ? 4 : 3, P.orbSh);
    g.ellipse(sx, oy, 2, 2, P.orbMid);
    g.rect(sx - 1, oy - 1, 2, 2, P.orbHi);
    g.set(sx - 1, oy - 1, '#ffffff');
    if (frame % 2 === 0 || attack || sel) {
      g.set(sx - 3, oy - 2, P.orbHi);
      g.set(sx + 3, oy + 1, P.goldHi);
    }
  }

  function drawReina(g, P, frame, state) {
    const bob = (frame === 1 || frame === 2) ? -1 : 0;
    const attack = state === 'attack';
    const sel = state === 'selected';
    const yOff = bob + (sel ? -1 : 0);

    drawPedestal(g, P, 22);

    const capeWave = (frame === 1 || frame === 2) ? 1 : 0;
    g.rect(7 - capeWave, 20 + yOff, 5, 13 - yOff, P.clothSh);
    g.rect(8, 19 + yOff, 4, 13 - yOff, P.clothMid);
    g.rect(24, 20 + yOff, 5 + capeWave, 13 - yOff, P.clothSh);

    g.rect(11, 24 + yOff, 14, 10 - yOff, P.armorMid);
    g.rect(12, 24 + yOff, 5, 10 - yOff, P.armorHi);
    g.rect(20, 24 + yOff, 5, 10 - yOff, P.armorSh);
    g.rect(15, 22 + yOff, 6, 12 - yOff, P.clothMid);
    g.rect(16, 22 + yOff, 2, 11 - yOff, P.clothHi);
    g.hline(12, 23 + yOff, 12, P.goldHi);

    g.rect(12, 17 + yOff, 12, 6, P.armorMid);
    g.rect(13, 17 + yOff, 5, 5, P.armorHi);
    g.rect(10, 17 + yOff, 3, 4, P.goldMid);
    g.rect(23, 17 + yOff, 3, 4, P.goldSh);

    g.rect(14, 11 + yOff, 8, 6, P.skinMid);
    g.rect(15, 11 + yOff, 4, 4, P.skinHi);
    g.set(16, 13 + yOff, P.eye);
    g.set(20, 13 + yOff, P.eye);
    g.rect(12, 11 + yOff, 2, 6, P.goldSh);
    g.rect(22, 11 + yOff, 2, 6, P.goldSh);

    g.rect(12, 8 + yOff, 12, 4, P.goldMid);
    g.hline(12, 10 + yOff, 12, P.goldHi);
    g.rect(11, 5 + yOff, 2, 4, P.goldHi);
    g.rect(14, 4 + yOff, 2, 5, P.goldHi);
    g.rect(17, 2 + yOff, 2, 7, P.goldHi);
    g.rect(20, 4 + yOff, 2, 5, P.goldMid);
    g.rect(23, 5 + yOff, 2, 4, P.goldMid);
    g.set(11, 4 + yOff, '#ffffff');
    g.set(17, 1 + yOff, P.clothHi);
    g.set(24, 4 + yOff, '#ffffff');
    if (frame === 0 || frame === 2) g.set(17, 0 + yOff, '#ffffff');

    if (attack) {
      g.line(24, 21 + yOff, 34, 9 + yOff, P.armorHi);
      g.line(24, 22 + yOff, 33, 10 + yOff, '#ffffff');
      g.rect(22, 20 + yOff, 5, 2, P.goldHi);
      g.set(34, 8 + yOff, P.spark);
      g.set(32, 7 + yOff, '#ffffff');
    } else {
      const swY = sel ? -2 : 0;
      g.vline(28, 7 + yOff + swY, 15, P.armorHi);
      g.vline(29, 8 + yOff + swY, 14, P.armorMid);
      g.set(28, 6 + yOff + swY, '#ffffff');
      g.hline(26, 21 + yOff + swY, 6, P.goldHi);
      g.vline(28, 22 + yOff + swY, 4, P.goldSh);
      if (frame === 1) g.set(28, 10 + yOff + swY, '#ffffff');
    }
  }

  function drawRey(g, P, frame, state) {
    const bob = (frame === 1 || frame === 2) ? -1 : 0;
    const attack = state === 'attack';
    const sel = state === 'selected';
    const yOff = bob + (sel ? -1 : 0);

    drawPedestal(g, P, 24);

    const sway = (frame === 1 || frame === 2) ? 1 : 0;
    g.rect(6 - sway, 18 + yOff, 6, 16 - yOff, P.clothSh);
    g.rect(7, 18 + yOff, 4, 15 - yOff, P.clothMid);
    g.rect(24, 18 + yOff, 6 + sway, 16 - yOff, P.clothSh);
    g.rect(25, 18 + yOff, 4, 15 - yOff, P.clothMid);

    g.rect(11, 18 + yOff, 14, 16 - yOff, P.armorMid);
    g.rect(11, 18 + yOff, 6, 15 - yOff, P.armorHi);
    g.rect(20, 18 + yOff, 5, 15 - yOff, P.armorSh);
    g.rect(14, 21 + yOff, 8, 12 - yOff, P.clothMid);
    g.vline(17, 21 + yOff, 11 - yOff, P.goldHi);
    g.vline(18, 21 + yOff, 11 - yOff, P.goldMid);
    g.hline(14, 25 + yOff, 8, P.goldHi);

    g.rect(8, 17 + yOff, 5, 5, P.goldMid);
    g.hline(8, 17 + yOff, 4, P.goldHi);
    g.rect(23, 17 + yOff, 5, 5, P.goldSh);
    g.hline(23, 17 + yOff, 4, P.goldMid);

    g.rect(14, 12 + yOff, 8, 6, P.skinMid);
    g.rect(14, 12 + yOff, 4, 3, P.skinHi);
    g.set(16, 14 + yOff, P.eye);
    g.set(20, 14 + yOff, P.eye);
    g.rect(14, 16 + yOff, 8, 3, P.armorHi);
    g.rect(15, 18 + yOff, 6, 2, P.armorMid);

    g.rect(12, 8 + yOff, 12, 4, P.goldMid);
    g.hline(12, 10 + yOff, 12, P.goldHi);
    g.rect(13, 6 + yOff, 10, 3, P.clothMid);
    g.hline(12, 8 + yOff, 12, P.goldHi);
    g.set(14, 10 + yOff, P.clothHi);
    g.set(18, 10 + yOff, '#ffffff');
    g.set(21, 10 + yOff, P.clothHi);
    g.rect(17, 0 + yOff, 2, 7, P.goldHi);
    g.rect(15, 2 + yOff, 6, 2, P.goldHi);
    g.set(17, 1 + yOff, '#ffffff');

    if (attack) {
      g.line(25, 22 + yOff, 34, 8 + yOff, P.armorHi);
      g.line(26, 22 + yOff, 35, 9 + yOff, '#ffffff');
      g.hline(23, 21 + yOff, 6, P.goldHi);
      g.set(34, 7 + yOff, P.spark);
    } else {
      const swY = sel ? -2 : 0;
      g.rect(28, 10 + yOff + swY, 3, 18, P.armorMid);
      g.vline(28, 9 + yOff + swY, 19, P.armorHi);
      g.set(29, 8 + yOff + swY, '#ffffff');
      g.hline(26, 26 + yOff + swY, 7, P.goldHi);
      g.rect(28, 27 + yOff + swY, 3, 4, P.goldSh);
    }
  }

  const spriteCache = new Map();

  function getSpriteCanvas(color, type, state, frame) {
    const f = ((frame % 4) + 4) % 4;
    const st = state || 'idle';
    const key = `${color}_${type}_${st}_${f}`;
    let cv = spriteCache.get(key);
    if (cv) return cv;

    const P = ARMIES[color] || ARMIES.w;
    const g = new PixelGrid(SPRITE_W, SPRITE_H);

    switch (type) {
      case 'p': drawLancero(g, P, f, st); break;
      case 'n': drawCaballero(g, P, f, st); break;
      case 'r': drawTorre(g, P, f, st); break;
      case 'b': drawAlfil(g, P, f, st); break;
      case 'q': drawReina(g, P, f, st); break;
      case 'k': drawRey(g, P, f, st); break;
      default: drawLancero(g, P, f, st); break;
    }

    g.applyOutline(P.out, color === 'b' ? P.rim : null);
    cv = g.toCanvas();
    spriteCache.set(key, cv);
    return cv;
  }

  function drawPiece(ctx, piece, cx, cy, tileSize, opts) {
    const o = opts || {};
    const t = o.t || 0;
    const state = o.state || 'idle';
    const scale = o.scale || 1;
    const phase = (piece.id || 1) * 0.73;

    const fps = state === 'selected' ? 6.5 : (state === 'attack' ? 10 : 3.4);
    const frame = Math.floor((t * fps + phase) % 4);
    const sprite = getSpriteCanvas(piece.color, piece.type, state, frame);

    const drawH = tileSize * 0.96 * scale;
    const drawW = drawH * (SPRITE_W / SPRITE_H);
    const liftY = o.liftY || 0;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 10, 18, 0.36)';
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy + tileSize * 0.36,
      tileSize * 0.30 * (o.shadowScale || 1),
      tileSize * 0.11 * (o.shadowScale || 1),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    const x = Math.round(cx - drawW / 2);
    const y = Math.round(cy - drawH / 2 - tileSize * 0.06 - liftY);

    if (o.alpha !== undefined && o.alpha < 1) {
      ctx.globalAlpha = o.alpha;
    }

    ctx.drawImage(sprite, x, y, Math.round(drawW), Math.round(drawH));
    ctx.restore();
  }

  function renderPreviewCanvas(canvas, color, type, t, state) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const piece = { color, type, id: 1 };
    drawPiece(ctx, piece, canvas.width / 2, canvas.height * 0.54, Math.min(canvas.width, canvas.height) * 0.92, {
      t: t || 0,
      state: state || 'idle'
    });
  }

  class BattleVFX {
    constructor() {
      this.particles = [];
      this.slashes = [];
      this.floats = [];
    }

    spawnDust(x, y, count) {
      const n = count || 8;
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n + Math.random() * 0.5;
        const speed = 18 + Math.random() * 44;
        this.particles.push({
          x,
          y: y + 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.5 - 12,
          size: 3 + Math.floor(Math.random() * 4),
          color: Math.random() > 0.4 ? '#e2d4b7' : '#b8a382',
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          gravity: 40
        });
      }
    }

    spawnClash(x, y, attackerColor) {
      const palette = attackerColor === 'w'
        ? ['#ffffff', '#fde047', '#60a5fa', '#f59e0b']
        : ['#ffffff', '#f87171', '#fbbf24', '#ef4444'];

      for (let i = 0; i < 22; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 45 + Math.random() * 145;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          size: 3 + Math.floor(Math.random() * 4),
          color: palette[i % palette.length],
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          gravity: 220
        });
      }

      this.slashes.push({
        x,
        y,
        color: attackerColor === 'w' ? '#fef08a' : '#fca5a5',
        life: 0.34,
        maxLife: 0.34
      });
    }

    spawnPromotion(x, y) {
      const cols = ['#fef08a', '#f59e0b', '#ffffff', '#38bdf8'];
      for (let i = 0; i < 26; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 35 + Math.random() * 110;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 65,
          size: 3 + Math.floor(Math.random() * 4),
          color: cols[i % cols.length],
          life: 0.55 + Math.random() * 0.45,
          maxLife: 1.0,
          gravity: 130
        });
      }
    }

    spawnFloat(x, y, text, color) {
      this.floats.push({
        x,
        y,
        text,
        color: color || '#fef08a',
        life: 1.15,
        maxLife: 1.15
      });
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const s = this.slashes[i];
        s.life -= dt;
        if (s.life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i];
        f.life -= dt;
        f.y -= 26 * dt;
        if (f.life <= 0) this.floats.splice(i, 1);
      }
    }

    draw(ctx) {
      ctx.save();
      for (let i = 0; i < this.slashes.length; i++) {
        const s = this.slashes[i];
        const ratio = s.life / s.maxLife;
        const r = (1 - ratio) * 34 + 8;
        ctx.globalAlpha = Math.min(1, ratio * 1.4);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(s.x - r, s.y - r * 0.7);
        ctx.lineTo(s.x + r, s.y + r * 0.7);
        ctx.moveTo(s.x + r * 0.8, s.y - r * 0.8);
        ctx.lineTo(s.x - r * 0.8, s.y + r * 0.8);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r * 0.85, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
      }
      for (let i = 0; i < this.floats.length; i++) {
        const f = this.floats[i];
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life / (f.maxLife * 0.65)));
        ctx.font = '800 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(9, 13, 22, 0.92)';
        ctx.strokeText(f.text, Math.round(f.x), Math.round(f.y));
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
      }
      ctx.restore();
    }
  }

  const BOARD_THEMES = {
    piedra: {
      name: 'Piedra Real',
      light: '#e8dcc4',
      lightAccent: '#dfd0b3',
      dark: '#745e49',
      darkAccent: '#68533f',
      frameOuter: '#2c221b',
      frameInner: '#4a3829',
      frameGold: '#d99b26',
      coord: '#e8d5ad'
    },
    esmeralda: {
      name: 'Bosque Real',
      light: '#e7ebd9',
      lightAccent: '#dce2cb',
      dark: '#4d6f5a',
      darkAccent: '#42624f',
      frameOuter: '#1c2b22',
      frameInner: '#2d4436',
      frameGold: '#d99b26',
      coord: '#d9ead3'
    },
    castillo: {
      name: 'Pizarra y Mármol',
      light: '#dfe5ec',
      lightAccent: '#d2dbe5',
      dark: '#526275',
      darkAccent: '#475668',
      frameOuter: '#18202c',
      frameInner: '#293548',
      frameGold: '#eab308',
      coord: '#cbd5e1'
    }
  };

  root.ChessPixelArt = {
    SPRITE_W,
    SPRITE_H,
    ARMIES,
    BOARD_THEMES,
    getSpriteCanvas,
    drawPiece,
    renderPreviewCanvas,
    BattleVFX
  };
})(typeof window !== 'undefined' ? window : globalThis);
