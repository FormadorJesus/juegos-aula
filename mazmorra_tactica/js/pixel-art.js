/**
 * mazmorra_tactica/js/pixel-art.js
 * ============================================================================
 * MOTOR PIXEL ART 16-BIT DE ALTO DETALLE (32×32 y 64×64)
 * ============================================================================
 * - 3 paletas temáticas de mazmorra: cripta, fortaleza, caverna
 * - Tileset 32×32 cacheado: losas con grietas/musgo/sombreado 2.5D, muros con
 *   sillares detallados, puertas (normal, cerrada, reforzada, secreta, abierta),
 *   mobiliario (cofre, mesa, altar, columna, brasero, antorcha, escalera) y
 *   las 4 trampas reveladas.
 * - Sprites 32×32 animados de 4 clases (Guerrero, Pícaro, Mago, Clérigo) con
 *   teñido dinámico por color de jugador.
 * - Sprites animados de enemigos: Goblin (32×32), Esqueleto (32×32),
 *   Orco (32×32) y Ogro Jefe (64×64 para casilla 2×2!).
 */
(function (root) {
  'use strict';

  const TILE = 32;

  // Paletas por tema de aventura
  const THEMES = {
    cripta: {
      voidBg: '#090910',
      wallTop: '#191c2b',
      wallTopHl: '#252a40',
      wallFace1: '#353c54',
      wallFace2: '#2a3044',
      wallFaceDark: '#1b1f2e',
      wallMortar: '#121520',
      wallRim: '#5a6585',
      floorA: '#2d3345',
      floorB: '#262c3c',
      floorHl: '#3d455c',
      floorCrack: '#1a1e2b',
      moss: '#2f5d42',
      mossHl: '#48885c',
      carpet: '#5c2330',
      carpetTrim: '#b8862d'
    },
    fortaleza: {
      voidBg: '#0c0a09',
      wallTop: '#241e1c',
      wallTopHl: '#362d29',
      wallFace1: '#4d413b',
      wallFace2: '#3d332e',
      wallFaceDark: '#26201d',
      wallMortar: '#171311',
      wallRim: '#75645b',
      floorA: '#3d3632',
      floorB: '#332d29',
      floorHl: '#524943',
      floorCrack: '#211c1a',
      moss: '#4c5733',
      mossHl: '#6b7a46',
      carpet: '#6e211b',
      carpetTrim: '#d49a2a'
    },
    caverna: {
      voidBg: '#08070d',
      wallTop: '#1c1824',
      wallTopHl: '#2c2538',
      wallFace1: '#41374f',
      wallFace2: '#332b3e',
      wallFaceDark: '#201b29',
      wallMortar: '#120f18',
      wallRim: '#65567a',
      floorA: '#352f3d',
      floorB: '#2c2633',
      floorHl: '#484052',
      floorCrack: '#1d1824',
      moss: '#2e5c52',
      mossHl: '#438576',
      carpet: '#4f2848',
      carpetTrim: '#c78c2e'
    }
  };

  // Paleta común de sprites RPG 16-bit
  const BASE = {
    'O': '#110c1a', // Contorno profundo
    'B': '#20182e', // Sombra oscura
    // Acero
    'S': '#f1f5f9',
    's': '#cbd5e1',
    't': '#8b9bb4',
    'T': '#4e5b73',
    // Oro / latón
    'G': '#fff4a3',
    'g': '#f5c236',
    'h': '#c27f12',
    'H': '#734208',
    // Piel humana
    'K': '#ffe0bd',
    'k': '#eeb482',
    'j': '#bf7c52',
    // Madera / cuero
    'W': '#c27b3c',
    'w': '#8a4f21',
    'm': '#542c11',
    'M': '#361a08',
    // Hueso / blanco
    'F': '#ffffff',
    'f': '#e2e8f0',
    'v': '#9aa8bd',
    'V': '#64748b',
    // Magia cian / azul
    'Q': '#e0faff',
    'q': '#4fd8ff',
    'u': '#1c8ae6',
    // Fuego / rojo
    'R': '#ff6b6b',
    'r': '#dc2626',
    'n': '#851616',
    'N': '#ff922b',
    'X': '#ffd43b',
    // Verde Goblin / Orco
    'E': '#9fe05a',
    'e': '#5aa832',
    'z': '#357020',
    'Z': '#1e4213',
    // Piel Ogro (gris-ocre)
    'U': '#c4b39b',
    'a': '#9c8b73',
    'i': '#70624f',
    'I': '#473d31'
  };

  function hexToRgb(hex) {
    const clean = String(hex || '#3498db').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return '#' + [cl(r), cl(g), cl(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  function mixHex(aHex, bHex, t) {
    const a = hexToRgb(aHex), b = hexToRgb(bHex);
    return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
  }

  function buildTeamPalette(colorHex, colorOscuro) {
    const main = colorHex || '#2b95f6';
    const dark = colorOscuro || mixHex(main, '#110c1a', 0.42);
    return {
      ...BASE,
      'C': mixHex(main, '#ffffff', 0.38),
      'c': main,
      'd': dark,
      'D': mixHex(dark, '#0d0914', 0.45)
    };
  }

  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { cv, ctx };
  }

  function px(ctx, x, y, col) {
    if (!col) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  function rect(ctx, x, y, w, h, col) {
    if (!col || w <= 0 || h <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function drawShadow(ctx, cx, y, rx) {
    ctx.fillStyle = 'rgba(8, 6, 14, 0.52)';
    ctx.fillRect(cx - rx, y, rx * 2, 2);
    ctx.fillRect(cx - rx + 2, y - 1, (rx - 2) * 2, 4);
  }

  // ==========================================================================
  // CACHÉ DE TILES 32×32 (SUELO, MUROS 2.5D)
  // ==========================================================================
  const tileCache = new Map();

  function getFloorTile(themeId, variant, isCarpet) {
    const key = `fl_${themeId}_${variant}_${isCarpet ? 1 : 0}`;
    if (tileCache.has(key)) return tileCache.get(key);
    const th = THEMES[themeId] || THEMES.cripta;
    const { cv, ctx } = makeCanvas(TILE, TILE);

    // Base losas 16×16 con biselado y textura pixel-art
    rect(ctx, 0, 0, TILE, TILE, th.floorCrack);
    const sub = [
      [1, 1, 14, 14],
      [17, 1, 14, 14],
      [1, 17, 14, 14],
      [17, 17, 14, 14]
    ];
    sub.forEach(([sx, sy, sw, sh], idx) => {
      const seed = variant * 17 + idx * 7;
      const base = (idx + variant) % 2 === 0 ? th.floorA : th.floorB;
      rect(ctx, sx, sy, sw, sh, base);
      // Borde iluminado superior-izquierdo (bisel 16-bit)
      rect(ctx, sx, sy, sw, 1, th.floorHl);
      rect(ctx, sx, sy, 1, sh, th.floorHl);
      // Sombra inferior-derecha
      rect(ctx, sx, sy + sh - 1, sw, 1, th.floorCrack);
      rect(ctx, sx + sw - 1, sy, 1, sh, th.floorCrack);
      // Punteado de textura de piedra
      for (let k = 0; k < 6; k++) {
        const rx = sx + 2 + Math.floor(hash(seed + k * 3) * (sw - 4));
        const ry = sy + 2 + Math.floor(hash(seed + k * 5 + 1) * (sh - 4));
        px(ctx, rx, ry, k % 2 === 0 ? th.floorHl : th.floorCrack);
      }
    });

    // Variantes detalladas: grietas, musgo, guijarros
    if (variant === 1 || variant === 4) {
      // Grieta en diagonal
      px(ctx, 8, 5, th.floorCrack); px(ctx, 9, 6, th.floorCrack);
      px(ctx, 10, 7, th.floorCrack); px(ctx, 10, 8, th.floorCrack);
      px(ctx, 11, 9, th.floorCrack); px(ctx, 9, 5, th.floorHl);
    }
    if (variant === 2 || variant === 5) {
      // Musgo húmedo en juntas
      rect(ctx, 14, 14, 4, 3, th.moss);
      px(ctx, 15, 14, th.mossHl);
      px(ctx, 17, 15, th.mossHl);
      rect(ctx, 2, 28, 3, 2, th.moss);
      px(ctx, 3, 28, th.mossHl);
    }
    if (variant === 3) {
      // Pequeños guijarros tallados
      rect(ctx, 22, 10, 2, 2, th.floorHl);
      px(ctx, 23, 11, th.floorCrack);
      rect(ctx, 6, 23, 2, 1, th.floorHl);
    }

    // Alfombra ceremonial si tile === ','
    if (isCarpet) {
      rect(ctx, 3, 3, 26, 26, th.carpetTrim);
      rect(ctx, 5, 5, 22, 22, th.carpet);
      for (let i = 7; i < 25; i += 4) {
        px(ctx, i, 7, th.carpetTrim);
        px(ctx, i, 24, th.carpetTrim);
      }
    }

    tileCache.set(key, cv);
    return cv;
  }

  function getWallTile(themeId, hasFloorBelow, variant) {
    const key = `wl_${themeId}_${hasFloorBelow ? 1 : 0}_${variant}`;
    if (tileCache.has(key)) return tileCache.get(key);
    const th = THEMES[themeId] || THEMES.cripta;
    const { cv, ctx } = makeCanvas(TILE, TILE);

    if (!hasFloorBelow) {
      // Parte superior del muro sólido (roca tallada con relieve sutil)
      rect(ctx, 0, 0, TILE, TILE, th.wallTop);
      rect(ctx, 0, 0, TILE, 1, th.wallMortar);
      rect(ctx, 0, 0, 1, TILE, th.wallMortar);
      // Bloques de coronación
      for (let y = 2; y < TILE; y += 8) {
        rect(ctx, 1, y, TILE - 2, 1, th.wallTopHl);
        for (let x = ((y / 8) % 2) * 8; x < TILE; x += 16) {
          rect(ctx, x, y, 1, 7, th.wallMortar);
        }
      }
      if (variant % 2 === 0) {
        px(ctx, 10, 12, th.wallMortar); px(ctx, 11, 13, th.wallMortar);
        px(ctx, 22, 24, th.wallTopHl);
      }
    } else {
      // Muro 2.5D con cara frontal de sillares (arriba cap 11px, frente ladrillos 21px)
      rect(ctx, 0, 0, TILE, 11, th.wallTop);
      rect(ctx, 0, 10, TILE, 2, th.wallRim); // Cornisa iluminada
      rect(ctx, 0, 12, TILE, 20, th.wallMortar);

      // 3 hileras de sillares de piedra con luces y sombras
      const rows = [
        { y: 13, h: 6, off: 0 },
        { y: 20, h: 6, off: 7 },
        { y: 27, h: 4, off: 3 }
      ];
      rows.forEach((r, rIdx) => {
        for (let bx = -r.off; bx < TILE; bx += 14) {
          const x0 = Math.max(0, bx);
          const x1 = Math.min(TILE, bx + 13);
          const bw = x1 - x0;
          if (bw <= 1) continue;
          const col = (rIdx + Math.floor((bx + 14) / 14) + variant) % 2 === 0 ? th.wallFace1 : th.wallFace2;
          rect(ctx, x0, r.y, bw, r.h, col);
          rect(ctx, x0, r.y, bw, 1, th.wallRim);
          rect(ctx, x0, r.y + r.h - 1, bw, 1, th.wallFaceDark);
        }
      });
      // Un toque de musgo en la base de algunos muros
      if (variant === 1) {
        rect(ctx, 4, 28, 5, 3, th.moss);
        px(ctx, 5, 28, th.mossHl);
      }
    }

    tileCache.set(key, cv);
    return cv;
  }

  // ==========================================================================
  // PUERTAS, MOBILIARIO Y TRAMPAS 32×32
  // ==========================================================================
  function drawDoor(ctx, door, themeId) {
    const th = THEMES[themeId] || THEMES.cripta;
    if (door.tipo === 'secreta' && !door.descubierta) {
      ctx.drawImage(getWallTile(themeId, true, 0), 0, 0);
      return;
    }

    // Suelo bajo el umbral
    ctx.drawImage(getFloorTile(themeId, 0, false), 0, 0);

    // Jambas de piedra tallada
    rect(ctx, 0, 0, 5, TILE, th.wallFace1);
    rect(ctx, 27, 0, 5, TILE, th.wallFace1);
    rect(ctx, 4, 0, 1, TILE, th.wallRim);
    rect(ctx, 27, 0, 1, TILE, th.wallMortar);
    rect(ctx, 0, 0, TILE, 5, th.wallTop);
    rect(ctx, 0, 4, TILE, 2, th.wallRim);

    if (door.abierta) {
      // Puerta abierta batida hacia un lado
      rect(ctx, 5, 6, 4, 20, BASE.w);
      rect(ctx, 6, 6, 2, 20, BASE.W);
      rect(ctx, 5, 9, 4, 2, BASE.T);
      rect(ctx, 5, 21, 4, 2, BASE.T);
      return;
    }

    // Hoja cerrada de madera/hierro/piedra secreta
    const isSecret = door.tipo === 'secreta';
    const isRef = door.tipo === 'reforzada';
    const isLocked = !door.desbloqueada;

    const mainCol = isSecret ? th.wallFace1 : (isRef ? '#454e63' : BASE.w);
    const hlCol = isSecret ? th.wallRim : (isRef ? '#7382a1' : BASE.W);
    const dkCol = isSecret ? th.wallFaceDark : (isRef ? '#242936' : BASE.m);

    rect(ctx, 5, 6, 22, 24, BASE.O);
    rect(ctx, 6, 7, 20, 22, mainCol);
    // Tablones verticales
    for (let x = 10; x <= 22; x += 4) {
      rect(ctx, x, 7, 1, 22, dkCol);
      rect(ctx, x + 1, 7, 1, 22, hlCol);
    }
    // Bandas de hierro con remaches
    rect(ctx, 6, 11, 20, 3, BASE.T);
    rect(ctx, 6, 11, 20, 1, BASE.t);
    rect(ctx, 6, 22, 20, 3, BASE.T);
    rect(ctx, 6, 22, 20, 1, BASE.t);
    [8, 13, 18, 23].forEach((rx) => {
      px(ctx, rx, 12, BASE.S);
      px(ctx, rx, 23, BASE.S);
    });

    // Cerradura dorada o runa secreta
    if (isLocked) {
      rect(ctx, 13, 15, 6, 6, BASE.O);
      rect(ctx, 14, 16, 4, 4, BASE.g);
      px(ctx, 15, 16, BASE.G);
      rect(ctx, 15, 17, 2, 2, BASE.O);
    } else if (isSecret) {
      rect(ctx, 13, 15, 6, 6, BASE.u);
      rect(ctx, 14, 16, 4, 4, BASE.q);
      px(ctx, 15, 17, BASE.Q);
    } else {
      // Aldaba / tirador
      rect(ctx, 20, 16, 3, 4, BASE.g);
      px(ctx, 21, 16, BASE.G);
    }
  }

  function drawFurniture(ctx, m, frame) {
    if (m.tipo === 'cofre') {
      drawShadow(ctx, 16, 26, 11);
      rect(ctx, 5, 10, 22, 16, BASE.O);
      if (m.abierto) {
        // Cofre abierto lleno de oro y gemas
        rect(ctx, 6, 7, 20, 6, BASE.O);
        rect(ctx, 7, 8, 18, 4, BASE.m);
        rect(ctx, 6, 13, 20, 12, BASE.w);
        rect(ctx, 7, 13, 18, 5, BASE.g);
        rect(ctx, 9, 12, 14, 4, BASE.G);
        px(ctx, 11, 14, BASE.R); px(ctx, 18, 13, BASE.q); px(ctx, 15, 15, BASE.E);
        rect(ctx, 6, 18, 20, 2, BASE.g);
        rect(ctx, 6, 20, 20, 5, BASE.m);
      } else {
        // Cofre cerrado con herrajes dorados
        rect(ctx, 6, 11, 20, 6, BASE.W);
        rect(ctx, 6, 17, 20, 8, BASE.w);
        rect(ctx, 6, 16, 20, 2, BASE.O);
        // Bandas doradas
        rect(ctx, 8, 11, 2, 14, BASE.g);
        rect(ctx, 22, 11, 2, 14, BASE.g);
        px(ctx, 8, 12, BASE.G); px(ctx, 22, 12, BASE.G);
        // Cierre central
        rect(ctx, 14, 14, 4, 5, BASE.g);
        px(ctx, 15, 14, BASE.G);
        px(ctx, 15, 16, BASE.O);
      }
      return;
    }

    if (m.tipo === 'columna') {
      drawShadow(ctx, 17, 27, 10);
      // Base
      rect(ctx, 6, 22, 20, 6, BASE.O);
      rect(ctx, 7, 23, 18, 4, '#6b758d');
      rect(ctx, 7, 23, 18, 1, '#9aa5be');
      // Fuste acanalado
      rect(ctx, 9, 7, 14, 16, BASE.O);
      rect(ctx, 10, 8, 12, 15, '#7e89a3');
      rect(ctx, 11, 8, 2, 15, '#b1bbd1');
      rect(ctx, 15, 8, 2, 15, '#5b647a');
      rect(ctx, 19, 8, 2, 15, '#4c5469');
      // Capitel
      rect(ctx, 6, 3, 20, 6, BASE.O);
      rect(ctx, 7, 4, 18, 4, '#9aa5be');
      rect(ctx, 7, 4, 18, 1, '#dce3f0');
      return;
    }

    if (m.tipo === 'mesa') {
      drawShadow(ctx, 16, 27, 13);
      // Patas
      rect(ctx, 5, 20, 3, 7, BASE.m);
      rect(ctx, 24, 20, 3, 7, BASE.m);
      // Tablero de roble
      rect(ctx, 3, 8, 26, 14, BASE.O);
      rect(ctx, 4, 9, 24, 11, BASE.w);
      rect(ctx, 4, 9, 24, 2, BASE.W);
      rect(ctx, 4, 13, 24, 1, BASE.m);
      rect(ctx, 4, 17, 24, 1, BASE.m);
      // Pergamino y vela encendida encima
      rect(ctx, 8, 11, 9, 7, '#f5ebd1');
      rect(ctx, 9, 13, 6, 1, '#8c7a5b');
      rect(ctx, 9, 15, 5, 1, '#8c7a5b');
      // Vela
      rect(ctx, 21, 11, 3, 5, BASE.F);
      const fl = frame % 2;
      px(ctx, 22, 9 - fl, BASE.X);
      px(ctx, 22, 10, BASE.N);
      return;
    }

    if (m.tipo === 'altar') {
      drawShadow(ctx, 16, 27, 13);
      rect(ctx, 3, 9, 26, 18, BASE.O);
      rect(ctx, 4, 10, 24, 6, '#8b95ab');
      rect(ctx, 4, 10, 24, 2, '#c5cee0');
      rect(ctx, 5, 16, 22, 10, '#5a6378');
      // Paño carmesí + runas brillantes
      rect(ctx, 11, 10, 10, 15, '#8f1d2c');
      rect(ctx, 12, 10, 8, 14, '#bd283c');
      rect(ctx, 12, 22, 8, 2, BASE.g);
      // Cáliz dorado
      rect(ctx, 14, 6, 4, 3, BASE.g);
      px(ctx, 15, 6, BASE.G);
      rect(ctx, 15, 9, 2, 3, BASE.h);
      rect(ctx, 14, 11, 4, 1, BASE.g);
      // Chispas rúnicas
      const pulse = frame % 4 < 2 ? BASE.q : BASE.Q;
      px(ctx, 8, 19, pulse); px(ctx, 23, 19, pulse);
      return;
    }

    if (m.tipo === 'brasero' || m.tipo === 'antorcha_muro') {
      drawShadow(ctx, 16, 26, 8);
      // Cuenco de hierro
      rect(ctx, 9, 16, 14, 9, BASE.O);
      rect(ctx, 10, 17, 12, 6, BASE.T);
      rect(ctx, 10, 17, 12, 2, BASE.t);
      rect(ctx, 12, 23, 8, 3, BASE.B);
      // Brasas y llama animada 4 frames
      rect(ctx, 11, 15, 10, 3, BASE.r);
      const sway = [0, 1, 0, -1][frame % 4];
      const tall = (frame % 2 === 0) ? 1 : 0;
      rect(ctx, 12, 11 - tall, 8, 5 + tall, BASE.N);
      rect(ctx, 13 + sway, 8 - tall, 6, 6, BASE.X);
      rect(ctx, 14 + sway, 6 - tall, 4, 4, BASE.G);
      px(ctx, 15 - sway, 4 - (frame % 3), BASE.X);
      return;
    }

    if (m.tipo === 'salida') {
      // Escalera descendente / salida iluminada con farol
      rect(ctx, 3, 3, 26, 26, BASE.O);
      const steps = ['#7e89a3', '#67718a', '#515a70', '#3d4457', '#292e3d', '#181b26'];
      steps.forEach((col, i) => {
        rect(ctx, 5, 5 + i * 4, 22, 4, col);
        rect(ctx, 5, 5 + i * 4, 22, 1, i < 3 ? '#aeb8cf' : '#535c73');
      });
      // Arco dorado indicador de salida
      const glow = frame % 2 === 0 ? BASE.G : BASE.g;
      rect(ctx, 4, 4, 2, 24, glow);
      rect(ctx, 26, 4, 2, 24, glow);
      rect(ctx, 4, 4, 24, 2, glow);
    }
  }

  function drawTrap(ctx, trap, frame) {
    if (!trap.revelada || trap.desactivada) return;
    if (trap.tipo === 'foso_oculto') {
      rect(ctx, 4, 4, 24, 24, BASE.O);
      rect(ctx, 6, 6, 20, 20, '#09070f');
      // Pinchos de acero en el fondo
      [8, 14, 20].forEach((sx) => {
        rect(ctx, sx, 15, 3, 8, BASE.T);
        rect(ctx, sx + 1, 12, 1, 6, BASE.S);
      });
      rect(ctx, 5, 5, 22, 1, '#78716c');
    } else if (trap.tipo === 'dardos_envenenados') {
      rect(ctx, 7, 7, 18, 18, BASE.O);
      rect(ctx, 8, 8, 16, 16, '#4b5563');
      // Agujeros con veneno verde brillante
      [[11,11],[19,11],[11,19],[19,19],[15,15]].forEach(([x, y]) => {
        rect(ctx, x, y, 2, 2, BASE.O);
        px(ctx, x, y, BASE.E);
      });
    } else if (trap.tipo === 'cuchilla_pendular') {
      const off = [-3, 0, 3, 0][frame % 4];
      rect(ctx, 4, 15, 24, 2, BASE.O);
      // Cuchilla curva brillante
      rect(ctx, 10 + off, 9, 12, 14, BASE.O);
      rect(ctx, 11 + off, 10, 10, 12, BASE.s);
      rect(ctx, 11 + off, 10, 10, 3, BASE.S);
      rect(ctx, 13 + off, 16, 6, 4, BASE.r);
    } else if (trap.tipo === 'runa_explosiva') {
      const c1 = frame % 2 === 0 ? BASE.N : BASE.r;
      const c2 = frame % 2 === 0 ? BASE.G : BASE.X;
      rect(ctx, 6, 6, 20, 20, BASE.O);
      rect(ctx, 7, 7, 18, 18, '#2b1014');
      // Glifo arcano
      rect(ctx, 9, 9, 14, 2, c1);
      rect(ctx, 9, 21, 14, 2, c1);
      rect(ctx, 9, 9, 2, 14, c1);
      rect(ctx, 21, 9, 2, 14, c1);
      rect(ctx, 13, 13, 6, 6, c2);
      px(ctx, 15, 15, BASE.F);
    }
  }

  // ==========================================================================
  // SPRITES DE HÉROES 32×32 (4 CLASES CON ANIMACIÓN Y COLOR DE JUGADOR)
  // ==========================================================================
  function drawHeroSprite(ctx, claseId, colorHex, colorOscuro, frame, downed) {
    const pal = buildTeamPalette(colorHex, colorOscuro);
    if (downed) {
      // Héroe caído (0 PG) con aura roja parpadeante
      drawShadow(ctx, 16, 25, 11);
      rect(ctx, 6, 17, 20, 9, pal.O);
      rect(ctx, 7, 18, 18, 7, pal.d);
      rect(ctx, 8, 19, 6, 5, pal.k);
      rect(ctx, 15, 19, 8, 5, pal.c);
      if (frame % 2 === 0) {
        rect(ctx, 14, 9, 4, 1, BASE.R);
        rect(ctx, 15, 8, 2, 3, BASE.R);
      }
      return;
    }

    const bob = (frame === 1 || frame === 3) ? 1 : 0;
    const sw = (frame % 2 === 0) ? 0 : 1;
    drawShadow(ctx, 16, 28, 9);

    if (claseId === 'guerrero') {
      // Penacho ondeante
      rect(ctx, 13 + sw, 2 + bob, 6, 3, pal.O);
      rect(ctx, 14 + sw, 3 + bob, 4, 2, pal.C);
      rect(ctx, 16 + sw, 4 + bob, 3, 2, pal.c);
      // Yelmo de caballero
      rect(ctx, 10, 5 + bob, 12, 9, pal.O);
      rect(ctx, 11, 6 + bob, 10, 7, pal.s);
      rect(ctx, 11, 6 + bob, 10, 2, pal.S);
      rect(ctx, 12, 9 + bob, 8, 2, pal.O); // Visera
      px(ctx, 14, 10 + bob, pal.k); px(ctx, 17, 10 + bob, pal.k);
      // Hombreras y coraza
      rect(ctx, 7, 13 + bob, 18, 10, pal.O);
      rect(ctx, 8, 14 + bob, 4, 5, pal.s);
      rect(ctx, 20, 14 + bob, 4, 5, pal.t);
      rect(ctx, 12, 14 + bob, 8, 8, pal.c);
      rect(ctx, 13, 14 + bob, 6, 2, pal.C);
      rect(ctx, 12, 19 + bob, 8, 2, pal.g); // Cinturón dorado
      // Escudo heráldico izquierdo
      rect(ctx, 4, 14 + bob, 8, 10, pal.O);
      rect(ctx, 5, 15 + bob, 6, 8, pal.c);
      rect(ctx, 5, 15 + bob, 6, 1, pal.g);
      rect(ctx, 7, 17 + bob, 2, 4, pal.G);
      // Espada larga derecha (con brillo animado)
      rect(ctx, 25, 5 + bob - sw, 3, 14, pal.O);
      rect(ctx, 26, 6 + bob - sw, 1, 12, pal.S);
      if (frame % 2 === 0) px(ctx, 26, 8 + bob, pal.F);
      rect(ctx, 23, 18 + bob - sw, 7, 2, pal.g);
      rect(ctx, 25, 20 + bob - sw, 3, 3, pal.w);
      // Piernas y botas blindadas
      rect(ctx, 10, 23, 5, 6, pal.O);
      rect(ctx, 17, 23, 5, 6, pal.O);
      rect(ctx, 11, 23, 3, 5, pal.t);
      rect(ctx, 18, 23, 3, 5, pal.T);
      rect(ctx, 11, 26, 3, 2, pal.w);
      rect(ctx, 18, 26, 3, 2, pal.w);
      return;
    }

    if (claseId === 'picaro') {
      // Capucha con punta y bufanda ondeante
      rect(ctx, 9, 4 + bob, 14, 10, pal.O);
      rect(ctx, 10, 5 + bob, 12, 8, pal.c);
      rect(ctx, 11, 5 + bob, 10, 2, pal.C);
      rect(ctx, 12, 8 + bob, 8, 5, pal.B);
      rect(ctx, 13, 9 + bob, 6, 3, pal.k);
      px(ctx, 14, 10 + bob, pal.O); px(ctx, 17, 10 + bob, pal.O);
      // Bufanda trasera
      rect(ctx, 6 - sw, 12 + bob, 5, 4, pal.d);
      // Armadura de cuero y capa
      rect(ctx, 9, 14 + bob, 14, 9, pal.O);
      rect(ctx, 10, 15 + bob, 12, 7, pal.w);
      rect(ctx, 10, 15 + bob, 12, 2, pal.W);
      rect(ctx, 12, 16 + bob, 8, 5, pal.d); // Chaleco de color equipo
      rect(ctx, 10, 19 + bob, 12, 2, pal.m); // Cinturón con hebilla
      rect(ctx, 15, 19 + bob, 2, 2, pal.g);
      // Dos espadas cortas / dagas
      rect(ctx, 4, 13 + bob + sw, 3, 10, pal.O);
      rect(ctx, 5, 14 + bob + sw, 1, 7, pal.S);
      rect(ctx, 3, 20 + bob + sw, 5, 1, pal.g);
      rect(ctx, 25, 13 + bob - sw, 3, 10, pal.O);
      rect(ctx, 26, 14 + bob - sw, 1, 7, pal.S);
      rect(ctx, 24, 20 + bob - sw, 5, 1, pal.g);
      // Piernas ágiles
      rect(ctx, 10, 23, 5, 6, pal.O);
      rect(ctx, 17, 23, 5, 6, pal.O);
      rect(ctx, 11, 23, 3, 5, pal.B);
      rect(ctx, 18, 23, 3, 5, pal.B);
      rect(ctx, 11, 26, 3, 2, pal.m);
      rect(ctx, 18, 26, 3, 2, pal.m);
      return;
    }

    if (claseId === 'mago') {
      // Sombrero puntiagudo arcano
      rect(ctx, 13 + sw, 1 + bob, 5, 3, pal.O);
      rect(ctx, 14 + sw, 2 + bob, 3, 2, pal.c);
      rect(ctx, 11, 3 + bob, 9, 4, pal.O);
      rect(ctx, 12, 4 + bob, 7, 3, pal.c);
      rect(ctx, 7, 7 + bob, 18, 3, pal.O);
      rect(ctx, 8, 8 + bob, 16, 1, pal.d);
      rect(ctx, 11, 7 + bob, 10, 1, pal.g); // Banda dorada
      // Rostro y barba / expresión sabia
      rect(ctx, 11, 10 + bob, 10, 5, pal.O);
      rect(ctx, 12, 10 + bob, 8, 4, pal.k);
      px(ctx, 14, 11 + bob, pal.u); px(ctx, 17, 11 + bob, pal.u);
      // Túnica larga con runas doradas
      rect(ctx, 9, 15 + bob, 14, 13, pal.O);
      rect(ctx, 10, 16 + bob, 12, 11, pal.c);
      rect(ctx, 11, 16 + bob, 10, 2, pal.C);
      rect(ctx, 14, 16 + bob, 4, 11, pal.d);
      rect(ctx, 15, 17 + bob, 2, 9, pal.g);
      // Bastón arcano con orbe animado pulsante
      rect(ctx, 25, 9 + bob, 3, 19, pal.O);
      rect(ctx, 26, 10 + bob, 1, 17, pal.W);
      const orbCol = frame % 2 === 0 ? pal.q : pal.Q;
      rect(ctx, 23, 4 + bob, 7, 6, pal.O);
      rect(ctx, 24, 5 + bob, 5, 4, pal.u);
      rect(ctx, 25, 6 + bob, 3, 2, orbCol);
      px(ctx, 26, 5 + bob, pal.F);
      // Chispa mágica flotante
      px(ctx, 22, 3 + sw, pal.Q);
      return;
    }

    // CLÉRIGO
    // Yelmo/diadema sagrada dorada
    rect(ctx, 10, 4 + bob, 12, 9, pal.O);
    rect(ctx, 11, 5 + bob, 10, 7, pal.g);
    rect(ctx, 11, 5 + bob, 10, 2, pal.G);
    rect(ctx, 12, 8 + bob, 8, 4, pal.k);
    px(ctx, 14, 9 + bob, pal.O); px(ctx, 17, 9 + bob, pal.O);
    // Tabardo sagrado + cota de mallas
    rect(ctx, 8, 13 + bob, 16, 12, pal.O);
    rect(ctx, 9, 14 + bob, 14, 10, pal.F);
    rect(ctx, 10, 14 + bob, 12, 9, pal.c);
    // Símbolo solar dorado en el pecho
    rect(ctx, 15, 15 + bob, 2, 6, pal.G);
    rect(ctx, 13, 17 + bob, 6, 2, pal.G);
    // Escudo sagrado izquierdo
    rect(ctx, 4, 14 + bob, 7, 10, pal.O);
    rect(ctx, 5, 15 + bob, 5, 8, pal.s);
    rect(ctx, 6, 16 + bob, 3, 6, pal.g);
    px(ctx, 7, 18 + bob, pal.F);
    // Maza dorada derecha
    rect(ctx, 24, 7 + bob - sw, 5, 6, pal.O);
    rect(ctx, 25, 8 + bob - sw, 3, 4, pal.g);
    px(ctx, 26, 8 + bob - sw, pal.G);
    rect(ctx, 25, 13 + bob - sw, 3, 10, pal.O);
    rect(ctx, 26, 14 + bob - sw, 1, 8, pal.w);
    // Botas
    rect(ctx, 10, 25, 5, 4, pal.O);
    rect(ctx, 17, 25, 5, 4, pal.O);
    rect(ctx, 11, 25, 3, 3, pal.t);
    rect(ctx, 18, 25, 3, 3, pal.t);
  }

  // ==========================================================================
  // SPRITES DE ENEMIGOS (Goblin, Esqueleto, Orco 32×32 y Ogro 64×64!)
  // ==========================================================================
  function drawEnemySprite(ctx, spriteId, frame, sizePx) {
    const bob = (frame === 1 || frame === 3) ? 1 : 0;
    const sw = (frame % 2 === 0) ? 0 : 1;

    if (spriteId === 'goblin') {
      drawShadow(ctx, 16, 28, 8);
      // Orejas puntiagudas largas
      rect(ctx, 5, 10 + bob, 6, 3, BASE.O);
      rect(ctx, 6, 11 + bob, 4, 1, BASE.e);
      rect(ctx, 21, 10 + bob, 6, 3, BASE.O);
      rect(ctx, 22, 11 + bob, 4, 1, BASE.e);
      // Cabeza goblin
      rect(ctx, 10, 8 + bob, 12, 9, BASE.O);
      rect(ctx, 11, 9 + bob, 10, 7, BASE.e);
      rect(ctx, 11, 9 + bob, 10, 2, BASE.E);
      // Ojos amarillos brillantes y boca con colmillos
      rect(ctx, 12, 12 + bob, 3, 2, BASE.X);
      rect(ctx, 17, 12 + bob, 3, 2, BASE.X);
      px(ctx, 13, 12 + bob, BASE.r); px(ctx, 18, 12 + bob, BASE.r);
      rect(ctx, 14, 15 + bob, 4, 1, BASE.F);
      // Chaleco de cuero raído
      rect(ctx, 10, 17 + bob, 12, 7, BASE.O);
      rect(ctx, 11, 18 + bob, 10, 5, BASE.w);
      rect(ctx, 12, 18 + bob, 8, 2, BASE.W);
      // Daga curva derecha + arco a la espalda
      rect(ctx, 23, 13 + bob - sw, 3, 9, BASE.O);
      rect(ctx, 24, 14 + bob - sw, 1, 6, BASE.s);
      rect(ctx, 6, 14 + bob, 3, 9, BASE.m); // Arco al hombro
      // Piernas cortas
      rect(ctx, 11, 24, 4, 5, BASE.O);
      rect(ctx, 17, 24, 4, 5, BASE.O);
      rect(ctx, 12, 24, 2, 4, BASE.z);
      rect(ctx, 18, 24, 2, 4, BASE.z);
      return;
    }

    if (spriteId === 'esqueleto') {
      drawShadow(ctx, 16, 28, 8);
      // Cráneo detallado
      rect(ctx, 10, 4 + bob, 12, 10, BASE.O);
      rect(ctx, 11, 5 + bob, 10, 7, BASE.f);
      rect(ctx, 12, 5 + bob, 8, 2, BASE.F);
      // Cuencas oscuras con brillo fantasmal
      rect(ctx, 12, 8 + bob, 3, 3, BASE.O);
      rect(ctx, 17, 8 + bob, 3, 3, BASE.O);
      px(ctx, 13, 9 + bob, frame % 2 === 0 ? BASE.q : BASE.R);
      px(ctx, 18, 9 + bob, frame % 2 === 0 ? BASE.q : BASE.R);
      // Dientes
      rect(ctx, 13, 12 + bob, 6, 2, BASE.v);
      px(ctx, 14, 12 + bob, BASE.O); px(ctx, 16, 12 + bob, BASE.O); px(ctx, 18, 12 + bob, BASE.O);
      // Caja torácica (costillas)
      rect(ctx, 10, 14 + bob, 12, 9, BASE.O);
      rect(ctx, 15, 14 + bob, 2, 9, BASE.f);
      [15, 18, 21].forEach((ry) => {
        rect(ctx, 11, ry + bob, 10, 2, BASE.f);
        rect(ctx, 12, ry + 1 + bob, 8, 1, BASE.v);
      });
      // Escudo roto izquierdo
      rect(ctx, 4, 14 + bob, 7, 9, BASE.O);
      rect(ctx, 5, 15 + bob, 5, 7, BASE.m);
      rect(ctx, 6, 16 + bob, 3, 5, BASE.w);
      px(ctx, 7, 18 + bob, BASE.T);
      // Espada oxidada derecha
      rect(ctx, 24, 6 + bob - sw, 3, 14, BASE.O);
      rect(ctx, 25, 7 + bob - sw, 1, 11, BASE.v);
      px(ctx, 25, 11 + bob - sw, BASE.W);
      rect(ctx, 23, 18 + bob - sw, 5, 2, BASE.T);
      // Piernas óseas
      rect(ctx, 11, 23, 4, 6, BASE.O);
      rect(ctx, 17, 23, 4, 6, BASE.O);
      rect(ctx, 12, 23, 2, 5, BASE.f);
      rect(ctx, 18, 23, 2, 5, BASE.f);
      return;
    }

    if (spriteId === 'orco') {
      drawShadow(ctx, 16, 28, 10);
      // Cabeza brutal con colmillos
      rect(ctx, 9, 4 + bob, 14, 10, BASE.O);
      rect(ctx, 10, 5 + bob, 12, 8, BASE.z);
      rect(ctx, 10, 5 + bob, 12, 2, BASE.e);
      // Ojos rojos furiosos
      rect(ctx, 12, 8 + bob, 2, 2, BASE.R);
      rect(ctx, 18, 8 + bob, 2, 2, BASE.R);
      // Mandíbula y colmillos blancos hacia arriba
      rect(ctx, 11, 11 + bob, 10, 2, BASE.Z);
      rect(ctx, 12, 10 + bob, 2, 3, BASE.F);
      rect(ctx, 18, 10 + bob, 2, 3, BASE.F);
      // Torso ancho + hombreras metálicas con pinchos
      rect(ctx, 5, 13 + bob, 22, 11, BASE.O);
      rect(ctx, 6, 14 + bob, 5, 6, BASE.T);
      rect(ctx, 7, 13 + bob, 2, 2, BASE.S); // Pincho
      rect(ctx, 21, 14 + bob, 5, 6, BASE.T);
      rect(ctx, 23, 13 + bob, 2, 2, BASE.S); // Pincho
      rect(ctx, 11, 14 + bob, 10, 9, BASE.m);
      rect(ctx, 12, 15 + bob, 8, 7, BASE.w);
      rect(ctx, 11, 20 + bob, 10, 2, BASE.r); // Fajín de guerra
      // Gran hacha de batalla derecha
      rect(ctx, 26, 5 + bob - sw, 3, 20, BASE.O);
      rect(ctx, 27, 6 + bob - sw, 1, 18, BASE.w);
      rect(ctx, 23, 5 + bob - sw, 8, 8, BASE.O);
      rect(ctx, 24, 6 + bob - sw, 6, 6, BASE.s);
      rect(ctx, 24, 6 + bob - sw, 2, 6, BASE.S);
      // Piernas pesadas
      rect(ctx, 9, 24, 6, 5, BASE.O);
      rect(ctx, 17, 24, 6, 5, BASE.O);
      rect(ctx, 10, 24, 4, 4, BASE.z);
      rect(ctx, 18, 24, 4, 4, BASE.z);
      return;
    }

    if (spriteId === 'ogro') {
      // OGRO GIGANTE 64×64 (ocupa 2×2 casillas — el jefe más imponente!)
      const b2 = bob * 2;
      const s2 = sw * 2;
      if (sizePx === 32) {
        // Miniatura para retrato 32×32
        ctx.save();
        ctx.scale(0.5, 0.5);
        drawEnemySprite(ctx, 'ogro', frame, 64);
        ctx.restore();
        return;
      }
      drawShadow(ctx, 32, 58, 22);
      // Cabeza masiva con cicatriz y cuerno roto
      rect(ctx, 20, 6 + b2, 24, 18, BASE.O);
      rect(ctx, 22, 8 + b2, 20, 14, BASE.a);
      rect(ctx, 22, 8 + b2, 20, 4, BASE.U);
      // Cejas hundidas y ojos ardientes
      rect(ctx, 24, 13 + b2, 16, 2, BASE.I);
      rect(ctx, 25, 15 + b2, 4, 3, BASE.r);
      rect(ctx, 35, 15 + b2, 4, 3, BASE.r);
      px(ctx, 26, 16 + b2, BASE.X); px(ctx, 36, 16 + b2, BASE.X);
      // Boca con grandes colmillos
      rect(ctx, 25, 19 + b2, 14, 4, BASE.O);
      rect(ctx, 26, 18 + b2, 3, 4, BASE.F);
      rect(ctx, 35, 18 + b2, 3, 4, BASE.F);
      // Torso gigantesco y panza
      rect(ctx, 10, 22 + b2, 44, 24, BASE.O);
      rect(ctx, 12, 24 + b2, 40, 20, BASE.a);
      rect(ctx, 14, 24 + b2, 36, 6, BASE.U);
      rect(ctx, 16, 36 + b2, 32, 8, BASE.i);
      // Correa cruzada con calavera y hombrera de hueso
      rect(ctx, 12, 24 + b2, 12, 10, BASE.f);
      rect(ctx, 14, 26 + b2, 8, 6, BASE.v);
      for (let k = 0; k < 18; k += 2) {
        rect(ctx, 16 + k, 24 + b2 + Math.floor(k * 0.9), 5, 4, BASE.m);
      }
      // Taparrabos de piel y cinturón
      rect(ctx, 14, 42 + b2, 36, 8, BASE.O);
      rect(ctx, 16, 43 + b2, 32, 6, BASE.w);
      rect(ctx, 28, 43 + b2, 8, 5, BASE.g);
      // Brazo izquierdo musculoso
      rect(ctx, 4, 26 + b2, 10, 20, BASE.O);
      rect(ctx, 6, 28 + b2, 6, 16, BASE.a);
      // Enorme garrote con clavos de hierro en la mano derecha
      rect(ctx, 50, 8 + b2 - s2, 10, 36, BASE.O);
      rect(ctx, 52, 10 + b2 - s2, 6, 22, BASE.w);
      rect(ctx, 52, 10 + b2 - s2, 2, 20, BASE.W);
      rect(ctx, 53, 32 + b2 - s2, 4, 10, BASE.m);
      // Clavos metálicos del garrote
      [[49,13],[60,15],[49,21],[60,23]].forEach(([cx, cy]) => {
        rect(ctx, cx, cy + b2 - s2, 3, 2, BASE.S);
      });
      // Piernas como troncos
      rect(ctx, 16, 48, 12, 12, BASE.O);
      rect(ctx, 36, 48, 12, 12, BASE.O);
      rect(ctx, 18, 49, 8, 10, BASE.i);
      rect(ctx, 38, 49, 8, 10, BASE.i);
      rect(ctx, 17, 55, 10, 4, BASE.m);
      rect(ctx, 37, 55, 10, 4, BASE.m);
    }
  }

  /**
   * Pinta un retrato pixel-art nítido en cualquier `<canvas>` de HUD o móvil.
   */
  function drawPortrait(canvas, entity, frame) {
    if (!canvas || !entity) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const { cv, ctx: sctx } = makeCanvas(32, 32);
    if (entity.bando === 'heroe' || entity.claseId) {
      drawHeroSprite(sctx, entity.claseId, entity.colorHex, entity.colorOscuro, frame || 0, entity.pg !== undefined && entity.pg <= 0);
    } else {
      drawEnemySprite(sctx, entity.spriteId || entity.tipoId || 'goblin', frame || 0, 32);
    }
    ctx.drawImage(cv, 0, 0, canvas.width, canvas.height);
  }

  root.MazmorraPixelArt = {
    TILE,
    THEMES,
    BASE,
    getFloorTile,
    getWallTile,
    drawDoor,
    drawFurniture,
    drawTrap,
    drawHeroSprite,
    drawEnemySprite,
    drawPortrait,
    makeCanvas
  };
})(typeof window !== 'undefined' ? window : globalThis);
