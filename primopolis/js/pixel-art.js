/**
 * primopolis/js/pixel-art.js
 * ============================================================================
 * MOTOR DE SPRITES PIXEL ART 16-BIT DETALLADOS Y TERRENO PARA PRIMOPOLIS
 * - Ciudad Central (Metrópolis / Tesorería con torre del reloj y banderas)
 * - Yacimientos de Números Primos (roca con vetas cristalinas brillantes)
 * - Minas (bocamina de madera, raíles, vagoneta, farol y polea animada)
 * - Fábricas: Cuadrado (x²), Cubo (x³), Multiplicadora (A×B) con humo y engranajes
 * - Transportes animados por carretera (vagoneta, camión de carga, convoy real)
 * - Iconos pixel-art de herramientas (vía, dinamita, compra hostil)
 * ============================================================================
 */
(function (root) {
  'use strict';

  const TEAM_PALETTES = {
    1: {
      hi: '#93c5fd',
      mid: '#2563eb',
      sh: '#1d4ed8',
      dk: '#1e3a8a',
      accent: '#38bdf8'
    },
    2: {
      hi: '#fca5a5',
      mid: '#dc2626',
      sh: '#b91c1c',
      dk: '#7f1d1d',
      accent: '#fb7185'
    }
  };

  const PRIME_CRYSTALS = {
    2:  { hi: '#fef08a', mid: '#f59e0b', sh: '#b45309' },
    3:  { hi: '#fed7aa', mid: '#f97316', sh: '#c2410c' },
    5:  { hi: '#a7f3d0', mid: '#10b981', sh: '#047857' },
    7:  { hi: '#bae6fd', mid: '#0ea5e9', sh: '#0369a1' },
    11: { hi: '#e9d5ff', mid: '#a855f7', sh: '#7e22ce' },
    13: { hi: '#fecdd3', mid: '#f43f5e', sh: '#be123c' }
  };

  function hash2(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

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
        if (e2 < dx)  { err += dx; iy0 += sy; }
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

    applyOutline(outColor) {
      const copy = this.data.slice();
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          if (copy[y * this.w + x] !== null) continue;
          for (let d = 0; d < 4; d++) {
            const nx = x + dirs[d][0];
            const ny = y + dirs[d][1];
            if (nx >= 0 && nx < this.w && ny >= 0 && ny < this.h && copy[ny * this.w + nx] !== null) {
              this.data[y * this.w + x] = outColor;
              break;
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

  const spriteCache = new Map();
  let terrainCanvas = null;

  function cached(key, builder) {
    if (spriteCache.has(key)) return spriteCache.get(key);
    const cv = builder();
    spriteCache.set(key, cv);
    return cv;
  }

  // ===========================================================================
  // 1. CIUDAD CENTRAL (48x48) - Metrópolis fortificada con cúpula dorada
  // ===========================================================================
  function buildCitySprite(frame) {
    const g = new PixelGrid(48, 48);
    const wave = frame % 2;
    const glint = frame === 1 || frame === 3;

    // Base de plataforma empedrada
    g.ellipse(24, 41, 21, 5, '#475569');
    g.ellipse(24, 40, 20, 4, '#94a3b8');
    g.ellipse(24, 39, 18, 3, '#cbd5e1');

    // Murallas laterales
    g.rect(7, 27, 34, 13, '#64748b');
    g.rect(8, 28, 32, 11, '#94a3b8');
    g.rect(8, 36, 32, 3, '#475569');
    // Textura de sillares
    for (let x = 9; x < 39; x += 4) {
      g.set(x, 30, '#64748b');
      g.set(x + 2, 33, '#64748b');
    }
    // Almenas de la muralla
    for (let x = 7; x <= 39; x += 4) {
      g.rect(x, 25, 2, 3, '#cbd5e1');
      g.set(x, 25, '#f8fafc');
    }

    // Torres laterales (izquierda y derecha)
    [6, 34].forEach((tx, idx) => {
      g.rect(tx, 16, 8, 23, '#64748b');
      g.rect(tx + 1, 17, 6, 21, '#94a3b8');
      g.rect(tx + 5, 17, 2, 21, '#475569');
      // Tejado azul real de las torres
      g.rect(tx - 1, 14, 10, 3, '#1e3a8a');
      g.rect(tx, 12, 8, 3, '#2563eb');
      g.rect(tx + 2, 10, 4, 2, '#60a5fa');
      g.rect(tx + 3, 9, 2, 1, '#fde047');
      // Ventanas iluminadas
      g.rect(tx + 3, 21, 2, 3, '#fde047');
      g.rect(tx + 3, 28, 2, 3, '#f59e0b');
      // Estandarte ondeante
      g.vline(tx + 4, 5, 5, '#f59e0b');
      const dir = idx === 0 ? 1 : -1;
      g.rect(tx + 4 + (dir > 0 ? 1 : -4), 5 + wave, 4, 2, idx === 0 ? '#3b82f6' : '#ef4444');
      g.rect(tx + 4 + (dir > 0 ? 1 : -3), 5 + wave, 2, 1, '#fde047');
    });

    // Palacio Central y Cúpula del Tesoro
    g.rect(14, 17, 20, 22, '#cbd5e1');
    g.rect(15, 18, 18, 20, '#e2e8f0');
    g.rect(28, 18, 5, 20, '#94a3b8');
    // Columnas frontales
    [16, 20, 27, 31].forEach((cx) => {
      g.vline(cx, 22, 16, '#f8fafc');
      g.vline(cx + 1, 22, 16, '#94a3b8');
    });

    // Cúpula dorada brillante
    g.rect(16, 13, 16, 5, '#d97706');
    g.rect(18, 10, 12, 4, '#f59e0b');
    g.rect(20, 8, 8, 3, '#fbbf24');
    g.rect(22, 6, 4, 2, '#fef08a');
    // Brillo especular en la cúpula
    g.rect(19, 10, 3, 2, '#fef9c3');
    g.set(20, 9, '#ffffff');
    // Aguja y moneda corona
    g.vline(24, 2, 5, '#fde047');
    g.rect(23, 3, 3, 2, glint ? '#ffffff' : '#fbbf24');

    // Reloj / Emblema central
    g.ellipse(24, 21, 3, 3, '#1e293b');
    g.ellipse(24, 21, 2, 2, '#fef08a');
    g.set(24, 21, '#b45309');
    if (frame % 2 === 0) {
      g.set(24, 20, '#1e293b');
      g.set(25, 21, '#1e293b');
    } else {
      g.set(24, 20, '#1e293b');
      g.set(24, 22, '#1e293b');
    }

    // Gran Arco de Entrada de la Tesorería
    g.rect(20, 30, 8, 9, '#78350f');
    g.rect(21, 29, 6, 10, '#f59e0b');
    g.rect(22, 31, 4, 8, '#1e1b18');
    // Brillo cálido interior de monedas
    g.rect(22, 36, 4, 3, '#fbbf24');
    g.set(23, 36, '#fef08a');
    g.set(24, 37, '#fde047');

    // Destello dorado animado
    if (glint) {
      g.set(24, 1, '#ffffff');
      g.set(23, 2, '#fef08a');
      g.set(25, 2, '#fef08a');
    }

    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 2. YACIMIENTO PRIMO (32x32) - Roca mineral con vetas cristalinas
  // ===========================================================================
  function pickDepositCrystal(value) {
    if (value >= 160) return PRIME_CRYSTALS[13];
    if (value >= 100) return PRIME_CRYSTALS[11];
    if (value >= 60)  return PRIME_CRYSTALS[7];
    if (value >= 30)  return PRIME_CRYSTALS[5];
    if (value >= 18)  return PRIME_CRYSTALS[3];
    return PRIME_CRYSTALS[2];
  }

  function buildDepositSprite(value, frame) {
    const g = new PixelGrid(32, 32);
    const c = pickDepositCrystal(value);

    // Sombra y base de grava
    g.ellipse(16, 25, 13, 4, '#334155');
    // Cuerpo de roca en capas
    g.ellipse(16, 19, 12, 8, '#475569');
    g.ellipse(15, 17, 10, 7, '#64748b');
    g.ellipse(14, 14, 7, 5, '#94a3b8');
    // Facetas de sombra
    g.rect(20, 16, 6, 7, '#334155');
    g.rect(17, 21, 9, 4, '#334155');
    g.rect(8, 20, 5, 4, '#475569');

    // Cristales minerales saliendo de la roca
    // Cristal central grande
    g.rect(13, 8, 5, 9, c.sh);
    g.rect(14, 7, 4, 8, c.mid);
    g.rect(14, 8, 2, 6, c.hi);
    g.set(15, 6, '#ffffff');

    // Cristal izquierdo
    g.rect(8, 12, 4, 7, c.sh);
    g.rect(9, 11, 3, 6, c.mid);
    g.rect(9, 12, 1, 4, c.hi);

    // Cristal derecho
    g.rect(19, 12, 4, 7, c.sh);
    g.rect(20, 11, 3, 6, c.mid);
    g.rect(20, 12, 1, 3, c.hi);

    // Vetas incrustadas en la piedra
    g.rect(11, 20, 3, 2, c.mid);
    g.set(11, 20, c.hi);
    g.rect(18, 19, 3, 2, c.mid);
    g.set(18, 19, c.hi);
    g.rect(15, 22, 2, 2, c.mid);

    // Destello animado
    if (frame % 2 === 0) {
      g.set(15, 5, '#ffffff');
      g.set(10, 10, '#fef9c3');
    } else {
      g.set(21, 10, '#ffffff');
      g.set(12, 19, '#fef9c3');
    }

    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 3. MINA DE PRIMOS (36x36) - Bocamina de madera, raíles, vagoneta y farol
  // ===========================================================================
  function buildMineSprite(owner, frame) {
    const g = new PixelGrid(36, 36);
    const t = TEAM_PALETTES[owner] || TEAM_PALETTES[1];
    const cartShift = frame === 1 ? 1 : (frame === 3 ? -1 : 0);
    const spark = frame % 2 === 0;

    // Montículo rocoso trasero
    g.ellipse(18, 20, 14, 10, '#475569');
    g.ellipse(17, 17, 12, 9, '#64748b');
    g.ellipse(15, 13, 8, 5, '#94a3b8');
    // Sombras de la roca
    g.rect(24, 15, 6, 11, '#334155');

    // Tejadillo del equipo sobre la entrada
    g.rect(8, 10, 20, 4, t.dk);
    g.rect(9, 8, 18, 3, t.mid);
    g.rect(11, 7, 14, 2, t.hi);

    // Estructura de madera (vigas de soporte)
    g.rect(10, 14, 3, 14, '#78350f');
    g.rect(11, 14, 1, 14, '#b45309');
    g.rect(23, 14, 3, 14, '#78350f');
    g.rect(24, 14, 1, 14, '#b45309');
    g.rect(9, 13, 18, 3, '#92400e');
    g.hline(10, 13, 16, '#d97706');

    // Boca oscura del túnel
    g.rect(13, 16, 10, 12, '#0f172a');
    g.rect(14, 17, 8, 10, '#1e293b');
    g.rect(15, 19, 6, 8, '#020617');

    // Farol colgante encendido
    g.vline(18, 16, 2, '#94a3b8');
    g.rect(17, 18, 3, 3, spark ? '#fef08a' : '#f59e0b');
    g.set(18, 19, '#ffffff');

    // Raíles saliendo de la mina
    g.rect(12, 28, 12, 4, '#57534e');
    g.hline(12, 29, 12, '#94a3b8');
    g.hline(12, 31, 12, '#94a3b8');
    for (let x = 13; x <= 23; x += 3) {
      g.vline(x, 28, 4, '#78350f');
    }

    // Vagoneta con mineral dorado saliendo/entrando
    const cx = 14 + cartShift;
    g.rect(cx, 24, 8, 4, '#475569');
    g.rect(cx + 1, 25, 6, 2, '#94a3b8');
    g.rect(cx + 1, 22, 6, 2, '#f59e0b');
    g.rect(cx + 2, 21, 4, 2, '#fde047');
    g.set(cx + 3, 21, '#ffffff');
    // Ruedas
    g.rect(cx + 1, 28, 2, 2, '#1e293b');
    g.rect(cx + 5, 28, 2, 2, '#1e293b');

    // Polea / Grúa lateral y bandera del equipo
    g.vline(29, 6, 20, '#78350f');
    g.hline(25, 7, 5, '#b45309');
    g.vline(26, 8, 3 + (frame % 2), '#cbd5e1');
    // Bandera del equipo
    g.vline(7, 4, 12, '#cbd5e1');
    g.rect(8, 4 + (frame % 2), 6, 4, t.mid);
    g.hline(8, 4 + (frame % 2), 6, t.hi);

    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 4. FÁBRICA DIVISORA ÷2 (36x36) - Cortadora hidráulica binaria (cian)
  // ===========================================================================
  function buildDiv2FactorySprite(owner, frame) {
    const g = new PixelGrid(36, 36);
    const t = TEAM_PALETTES[owner] || TEAM_PALETTES[1];
    const cut = frame % 2;

    // Chimenea con vapor
    g.rect(24, 6, 5, 10, '#475569');
    g.rect(25, 6, 2, 10, '#94a3b8');
    g.rect(23, 5, 7, 2, t.mid);
    g.rect(25, 3 - cut, 3, 2, '#e2e8f0');
    g.set(27, 2 - cut, '#ffffff');

    // Cuerpo industrial
    g.rect(6, 15, 24, 16, '#334155');
    g.rect(7, 16, 22, 14, '#475569');
    g.rect(24, 16, 5, 14, '#1e293b');

    // Tejado del equipo
    g.rect(5, 13, 26, 4, t.dk);
    g.rect(6, 11, 24, 3, t.mid);
    g.hline(7, 11, 22, t.hi);

    // Cámara binaria con cuchilla cortadora cian animada (parte el bloque en 2)
    g.rect(10, 18, 16, 10, '#0c4a6e');
    g.rect(11, 19, 14, 8, '#0284c7');
    // Dos bloques luminosos separándose
    g.rect(12 - cut, 21, 4, 5, '#7dd3fc');
    g.rect(20 + cut, 21, 4, 5, '#7dd3fc');
    g.rect(13 - cut, 22, 2, 2, '#e0f2fe');
    g.rect(21 + cut, 22, 2, 2, '#e0f2fe');
    // Cuchilla vertical central
    g.rect(17, 17 + cut * 2, 2, 7, '#f8fafc');
    g.vline(17, 18 + cut * 2, 5, '#38bdf8');
    if (cut === 1) g.set(17, 25, '#fef08a');

    // Zócalo inferior
    g.rect(5, 30, 26, 3, '#1e293b');
    g.hline(6, 30, 24, '#38bdf8');

    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 5. FÁBRICA DIVISORA ÷3 (36x36) - Refinería ternaria de 3 cilindros (esmeralda)
  // ===========================================================================
  function buildDiv3FactorySprite(owner, frame) {
    const g = new PixelGrid(36, 36);
    const t = TEAM_PALETTES[owner] || TEAM_PALETTES[1];
    const phase = frame % 3;

    // 3 tubos superiores de destilación
    [9, 16, 23].forEach((tx, idx) => {
      g.rect(tx, 6, 4, 8, '#334155');
      g.rect(tx + 1, 7, 2, 6, phase === idx ? '#6ee7b7' : '#10b981');
      g.rect(tx, 5, 4, 2, '#94a3b8');
      if (phase === idx) g.set(tx + 1, 4, '#ffffff');
    });

    // Tejado del equipo
    g.rect(5, 13, 26, 4, t.dk);
    g.rect(6, 11, 24, 3, t.mid);
    g.hline(7, 11, 22, t.hi);

    // Nave principal verde oscuro
    g.rect(6, 16, 24, 15, '#1e293b');
    g.rect(7, 17, 22, 13, '#334155');

    // Tres cámaras cristalinas paralelas (÷3)
    [9, 16, 23].forEach((cx, idx) => {
      g.rect(cx, 19, 4, 9, '#064e3b');
      const hi = phase === idx;
      g.rect(cx + 1, 20, 2, 7, hi ? '#34d399' : '#059669');
      g.set(cx + 1, 21 + ((frame + idx) % 4), hi ? '#ffffff' : '#a7f3d0');
    });

    // Base metálica con luces esmeralda
    g.rect(5, 30, 26, 3, '#1e293b');
    g.hline(6, 30, 24, '#10b981');

    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 6. FÁBRICA DIVISORA ÷5 (38x38) - Molino centrífugo de 5 radios (ámbar/oro)
  // ===========================================================================
  function buildDiv5FactorySprite(owner, frame) {
    const g = new PixelGrid(38, 38);
    const t = TEAM_PALETTES[owner] || TEAM_PALETTES[1];
    const phase = frame % 2;

    // Dos tolvas de ventilación
    [8, 25].forEach((sx) => {
      g.rect(sx, 7, 5, 7, '#475569');
      g.rect(sx + 1, 7, 2, 7, '#94a3b8');
      g.rect(sx - 1, 6, 7, 2, '#f59e0b');
    });

    // Techo de equipo
    g.rect(5, 12, 28, 4, t.dk);
    g.rect(6, 11, 26, 3, t.mid);
    g.hline(7, 11, 24, t.hi);

    // Nave industrial acorazada
    g.rect(6, 15, 26, 16, '#1e293b');
    g.rect(7, 16, 24, 14, '#334155');
    g.rect(9, 17, 20, 12, '#451a03');

    // Gran volante centrífugo dorado girando
    g.ellipse(19, 23, 6, 5, '#b45309');
    g.ellipse(19, 23, 5, 4, '#f59e0b');
    g.ellipse(19, 23, 2, 2, '#fef08a');
    g.set(19, 23, '#78350f');
    if (phase === 0) {
      g.set(19, 18, '#fef08a');
      g.set(19, 28, '#fef08a');
      g.set(13, 23, '#fef08a');
      g.set(25, 23, '#fef08a');
      g.set(23, 19, '#ffffff');
    } else {
      g.set(15, 19, '#fef08a');
      g.set(23, 27, '#fef08a');
      g.set(23, 19, '#fef08a');
      g.set(15, 27, '#fef08a');
      g.set(19, 18, '#ffffff');
    }

    // Cinta transportadora inferior dorada
    g.rect(5, 30, 28, 4, '#1e293b');
    g.hline(6, 30, 26, '#f59e0b');
    for (let rx = 7 + phase; rx < 31; rx += 4) {
      g.rect(rx, 31, 2, 2, '#fde047');
    }

    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 7. FÁBRICA DIVISORA ÷7 (38x38) - Separador prismático arcano (violeta)
  // ===========================================================================
  function buildDiv7FactorySprite(owner, frame) {
    const g = new PixelGrid(38, 38);
    const t = TEAM_PALETTES[owner] || TEAM_PALETTES[1];
    const floatY = frame === 1 || frame === 2 ? -1 : 0;
    const spark = frame % 2 === 0;

    // Base acorazada
    g.rect(5, 29, 28, 5, '#1e293b');
    g.rect(6, 28, 26, 4, '#334155');
    g.hline(7, 28, 24, '#c084fc');

    // Pilares laterales con bobinas violetas
    [6, 26].forEach((px) => {
      g.rect(px, 13, 6, 16, '#334155');
      g.rect(px + 1, 14, 4, 14, '#475569');
      g.rect(px, 12, 6, 3, t.mid);
      g.hline(px + 1, 12, 4, t.hi);
      g.hline(px + 1, 17, 4, spark ? '#e879f9' : '#a855f7');
      g.hline(px + 1, 21, 4, !spark ? '#e879f9' : '#a855f7');
      g.hline(px + 1, 25, 4, spark ? '#c084fc' : '#7e22ce');
    });

    // Cámara central de prisma
    g.rect(12, 11, 14, 18, '#1e1b4b');
    g.rect(13, 12, 12, 16, '#312e81');
    g.rect(10, 8, 18, 4, t.dk);
    g.rect(11, 7, 16, 3, t.mid);
    g.hline(12, 7, 14, t.hi);

    // Antena superior
    g.vline(19, 3, 4, '#cbd5e1');
    g.rect(18, 2, 3, 2, spark ? '#f0abfc' : '#a855f7');

    // Prisma cristalino flotante
    const cy = 18 + floatY;
    g.rect(18, cy - 3, 2, 2, '#ffffff');
    g.rect(16, cy - 1, 6, 2, '#f5d0fe');
    g.rect(15, cy + 1, 8, 3, '#e879f9');
    g.rect(16, cy + 4, 6, 2, '#a855f7');
    g.rect(18, cy + 6, 2, 1, '#7e22ce');
    g.set(17, cy, '#ffffff');

    if (spark) {
      g.set(14, 14, '#fef08a');
      g.set(23, 24, '#e879f9');
    } else {
      g.set(23, 14, '#fef08a');
      g.set(14, 24, '#e879f9');
    }

    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 8. TRANSPORTES PIXEL-ART POR CARRETERA (22x14, orientados hacia +X)
  // ===========================================================================
  function buildTransportSprite(owner, tier, frame) {
    const g = new PixelGrid(22, 14);
    const t = TEAM_PALETTES[owner] || TEAM_PALETTES[1];
    const bounce = frame % 2;

    if (tier === 1) {
      // Vagoneta minera de mineral en bruto / compuesto
      g.rect(4, 4 + bounce, 13, 6, '#78350f');
      g.rect(5, 5 + bounce, 11, 4, t.mid);
      g.hline(5, 5 + bounce, 11, t.hi);
      g.rect(6, 3 + bounce, 8, 2, '#94a3b8');
      g.rect(7, 2 + bounce, 5, 2, '#e2e8f0');
      g.rect(5, 10, 3, 2, '#1e293b');
      g.rect(13, 10, 3, 2, '#1e293b');
      g.set(6, 10, '#cbd5e1');
      g.set(14, 10, '#cbd5e1');
    } else if (tier === 2) {
      // Camión de carga de número primo refinado
      g.rect(2, 3 + bounce, 11, 7, '#334155');
      g.rect(3, 4 + bounce, 9, 5, t.mid);
      g.rect(4, 5 + bounce, 3, 3, '#fde047');
      g.rect(8, 5 + bounce, 3, 3, '#34d399');
      g.rect(13, 4 + bounce, 6, 6, t.hi);
      g.rect(15, 5 + bounce, 3, 3, '#e0f2fe');
      g.rect(19, 6 + bounce, 1, 2, '#fef08a');
      g.rect(4, 10, 3, 2, '#0f172a');
      g.rect(14, 10, 3, 2, '#0f172a');
      g.set(5, 10, '#94a3b8');
      g.set(15, 10, '#94a3b8');
    } else {
      // Convoy Real blindado de gran número primo (>= 17)
      g.rect(1, 3 + bounce, 13, 7, '#78350f');
      g.rect(2, 4 + bounce, 11, 5, '#f59e0b');
      g.hline(2, 4 + bounce, 11, '#fef08a');
      g.rect(4, 2 + bounce, 6, 3, '#e879f9');
      g.rect(5, 1 + bounce, 4, 2, '#ffffff');
      g.rect(14, 3 + bounce, 6, 7, t.mid);
      g.rect(15, 4 + bounce, 4, 3, t.hi);
      g.rect(16, 1 + bounce, 2, 2, '#cbd5e1');
      g.rect(20, 5 + bounce, 1, 3, '#fde047');
      g.rect(3, 10, 3, 2, '#0f172a');
      g.rect(9, 10, 3, 2, '#0f172a');
      g.rect(15, 10, 3, 2, '#0f172a');
    }

    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 9. ICONOS PIXEL-ART DE HERRAMIENTAS (24x24) Y EMPALME DE CARRETERA (20x20)
  // ===========================================================================
  function buildJunctionSprite(frame) {
    const g = new PixelGrid(20, 20);
    const blink = frame % 2 === 0;
    g.ellipse(10, 10, 8, 8, '#334155');
    g.ellipse(10, 10, 7, 7, '#cbd5e1');
    g.ellipse(10, 10, 5, 5, '#64748b');
    g.ellipse(10, 10, 3, 3, '#b45309');
    g.ellipse(10, 10, 2, 2, blink ? '#fef08a' : '#f59e0b');
    g.set(9, 9, '#ffffff');
    g.rect(9, 2, 2, 2, '#f59e0b');
    g.rect(9, 16, 2, 2, '#f59e0b');
    g.rect(2, 9, 2, 2, '#f59e0b');
    g.rect(16, 9, 2, 2, '#f59e0b');
    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  function buildToolIcon(tool, owner) {
    const team = owner === 2 ? 2 : 1;
    if (tool === 'mine') return buildMineSprite(team, 0);
    if (tool === 'div2') return buildDiv2FactorySprite(team, 0);
    if (tool === 'div3') return buildDiv3FactorySprite(team, 0);
    if (tool === 'div5') return buildDiv5FactorySprite(team, 0);
    if (tool === 'div7') return buildDiv7FactorySprite(team, 0);

    const g = new PixelGrid(24, 24);
    if (tool === 'road') {
      for (let i = 0; i < 18; i++) {
        const x = 3 + i;
        const y = Math.round(14 - Math.sin((i / 17) * Math.PI) * 6);
        g.rect(x, y - 2, 2, 5, '#64748b');
        g.rect(x, y - 1, 2, 3, '#cbd5e1');
        if (i % 3 === 0) g.vline(x, y - 2, 5, '#78350f');
      }
      g.rect(17, 10, 4, 4, '#fbbf24');
      g.set(19, 11, '#ffffff');
    } else if (tool === 'demolish') {
      g.rect(7, 9, 10, 11, '#dc2626');
      g.rect(8, 10, 2, 9, '#f87171');
      g.rect(11, 10, 2, 9, '#ef4444');
      g.rect(14, 10, 2, 9, '#b91c1c');
      g.hline(7, 12, 10, '#1e293b');
      g.hline(7, 17, 10, '#1e293b');
      g.line(12, 8, 16, 4, '#d97706');
      g.rect(15, 2, 3, 3, '#f59e0b');
      g.set(16, 3, '#fef08a');
      g.set(18, 2, '#ffffff');
      g.set(16, 1, '#ffffff');
    } else if (tool === 'buy') {
      g.ellipse(12, 13, 8, 8, '#b45309');
      g.ellipse(12, 12, 7, 7, '#f59e0b');
      g.ellipse(11, 11, 5, 5, '#fbbf24');
      g.rect(10, 8, 4, 8, '#fef08a');
      g.rect(9, 10, 6, 4, '#fef08a');
      g.set(10, 8, '#ffffff');
    }
    g.applyOutline('#0f172a');
    return g.toCanvas();
  }

  // ===========================================================================
  // 9. TERRENO 16-BIT PRE-RENDERIZADO (400x225 escalado 4x a 1600x900)
  // ===========================================================================
  function getTerrainCanvas(worldW, worldH, cityPos) {
    if (terrainCanvas) return terrainCanvas;
    const SCALE = 4;
    const pw = Math.floor(worldW / SCALE);
    const ph = Math.floor(worldH / SCALE);
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const cx = Math.floor(cityPos.x / SCALE);
    const cy = Math.floor(cityPos.y / SCALE);

    // 1. Pradera 16-bit en mosaico con dithering orgánico
    const tile = 10;
    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        const tx = Math.floor(x / tile);
        const ty = Math.floor(y / tile);
        const checker = (tx + ty) % 2 === 0;
        const h = hash2(x * 0.7, y * 0.7);
        let col = checker ? '#5ca155' : '#55974e';
        if (h > 0.91) col = '#68af5f';
        else if (h < 0.08) col = '#4b8a45';

        // Suave degradado de territorio (sutil tinte azulado oeste / cálido este)
        if (x < pw * 0.14 && h > 0.75) col = '#539458';
        if (x > pw * 0.86 && h > 0.75) col = '#659952';

        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // 2. Cuadrícula topográfica sutil pixelada (cada 10px = 40px mundo)
    ctx.fillStyle = 'rgba(20, 46, 24, 0.12)';
    for (let x = 0; x < pw; x += 10) {
      ctx.fillRect(x, 0, 1, ph);
    }
    for (let y = 0; y < ph; y += 10) {
      ctx.fillRect(0, y, pw, 1);
    }

    // 3. Briznas de hierba y florecillas dispersas
    const flowerCols = ['#fef08a', '#f9a8d4', '#bae6fd', '#ffffff'];
    for (let i = 0; i < 160; i++) {
      const fx = Math.floor(hash2(i, 11) * (pw - 24)) + 12;
      const fy = Math.floor(hash2(i, 29) * (ph - 24)) + 12;
      if (Math.hypot(fx - cx, fy - cy) < 32) continue;
      ctx.fillStyle = '#3f783b';
      ctx.fillRect(fx, fy, 1, 2);
      ctx.fillRect(fx + 2, fy + 1, 1, 1);
      if (i % 3 === 0) {
        ctx.fillStyle = flowerCols[i % flowerCols.length];
        ctx.fillRect(fx + 1, fy - 1, 1, 1);
      }
    }

    // 4. Gran Plaza Empedrada de la Ciudad Central
    for (let dy = -26; dy <= 26; dy++) {
      for (let dx = -26; dx <= 26; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > 25) continue;
        const px = cx + dx;
        const py = cy + dy;
        if (d > 23.2) {
          ctx.fillStyle = '#475569';
        } else if (d > 21.8) {
          ctx.fillStyle = '#f59e0b'; // Anillo dorado de la plaza
        } else {
          const stone = ((Math.floor(dx / 3) + Math.floor(dy / 3)) % 2 === 0);
          ctx.fillStyle = stone ? '#cbd5e1' : '#b6c2d1';
          if (Math.abs(dx) <= 1 || Math.abs(dy) <= 1) {
            ctx.fillStyle = '#e2e8f0'; // Avenidas cardinales
          }
        }
        ctx.fillRect(px, py, 1, 1);
      }
    }

    // 5. Pinos 16-bit decorativos en los bordes del valle (fuera del área jugable)
    function drawPine(x, y) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - 2, y + 4, 5, 2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x, y + 2, 1, 3);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(x - 3, y, 7, 2);
      ctx.fillStyle = '#166534';
      ctx.fillRect(x - 2, y - 2, 5, 2);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x - 1, y - 4, 3, 2);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x, y - 5, 1, 1);
    }

    for (let x = 8; x < pw - 8; x += 14) {
      if (hash2(x, 3) > 0.35) drawPine(x, 6 + Math.floor(hash2(x, 7) * 3));
      if (hash2(x, 9) > 0.35) drawPine(x, ph - 7 - Math.floor(hash2(x, 13) * 3));
    }
    for (let y = 16; y < ph - 16; y += 14) {
      if (hash2(5, y) > 0.35) drawPine(6 + Math.floor(hash2(2, y) * 3), y);
      if (hash2(17, y) > 0.35) drawPine(pw - 7 - Math.floor(hash2(19, y) * 3), y);
    }

    // 6. Marco de madera/piedra del mapa
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, pw - 2, ph - 2);

    terrainCanvas = cv;
    return cv;
  }

  // API pública
  const PrimoSprites = {
    getCity(frame) {
      const f = ((frame % 4) + 4) % 4;
      return cached(`city_${f}`, () => buildCitySprite(f));
    },
    getDeposit(prime, frame) {
      const f = ((frame % 2) + 2) % 2;
      return cached(`dep_${prime}_${f}`, () => buildDepositSprite(prime, f));
    },
    getBuilding(type, owner, frame) {
      const f = ((frame % 4) + 4) % 4;
      if (type === 'city') return this.getCity(f);
      return cached(`b_${type}_${owner}_${f}`, () => {
        if (type === 'mine') return buildMineSprite(owner, f);
        if (type === 'div2') return buildDiv2FactorySprite(owner, f);
        if (type === 'div3') return buildDiv3FactorySprite(owner, f);
        if (type === 'div5') return buildDiv5FactorySprite(owner, f);
        return buildDiv7FactorySprite(owner, f);
      });
    },
    getTransport(owner, value, frame, isPrimeVal) {
      const tier = isPrimeVal ? (value >= 17 ? 3 : 2) : 1;
      const f = ((frame % 2) + 2) % 2;
      return cached(`tr_${owner}_${tier}_${f}`, () => buildTransportSprite(owner, tier, f));
    },
    getJunction(frame) {
      const f = ((frame % 2) + 2) % 2;
      return cached(`junc_${f}`, () => buildJunctionSprite(f));
    },
    getToolIcon(tool, owner) {
      const team = owner === 2 ? 2 : 1;
      return cached(`tool_${tool}_${team}`, () => buildToolIcon(tool, team));
    },
    getTerrain(worldW, worldH, cityPos) {
      return getTerrainCanvas(worldW, worldH, cityPos);
    },
    getPrimeCrystalColor(value) {
      return pickDepositCrystal(value);
    }
  };

  root.PrimoSprites = PrimoSprites;
})(typeof window !== 'undefined' ? window : globalThis);
