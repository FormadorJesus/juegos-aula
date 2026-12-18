/**
 * sala_movil/js/qr.js
 * ============================================================================
 * GENERADOR DE CÓDIGOS QR 100 % LOCAL EN JAVASCRIPT PURO (ISO/IEC 18004)
 * ============================================================================
 * No depende de ninguna API externa ni CDN (ideal para Wi-Fi de centros
 * educativos donde suelen bloquearse servicios de terceros).
 * Soporta modo Byte UTF-8, niveles de corrección L y M, versiones 1 a 12
 * (hasta 367 bytes en nivel L / 287 bytes en nivel M).
 */
(function (root) {
  'use strict';

  // Tablas GF(256) con polinomio primitivo 0x11d (285)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function polyMul(p, q) {
    const out = new Uint8Array(p.length + q.length - 1);
    for (let i = 0; i < p.length; i++) {
      for (let j = 0; j < q.length; j++) {
        out[i + j] ^= gfMul(p[i], q[j]);
      }
    }
    return out;
  }

  function rsGeneratorPoly(degree) {
    let poly = new Uint8Array([1]);
    for (let i = 0; i < degree; i++) {
      poly = polyMul(poly, new Uint8Array([1, GF_EXP[i]]));
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const msg = new Uint8Array(data.length + ecCount);
    msg.set(data);
    for (let i = 0; i < data.length; i++) {
      const factor = msg[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j++) {
          msg[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return msg.slice(data.length);
  }

  // [totalCodewords, ecPerBlock, [[numBlocks, dataCodewordsPerBlock], ...]]
  // Nivel M (format bits = 0) y Nivel L (format bits = 1) para versiones 1..12
  const RS_BLOCKS = {
    L: [
      null,
      [26, 7, [[1, 19]]],
      [44, 10, [[1, 34]]],
      [70, 15, [[1, 55]]],
      [100, 20, [[1, 80]]],
      [134, 26, [[1, 108]]],
      [172, 18, [[2, 68]]],
      [196, 20, [[2, 78]]],
      [242, 24, [[2, 97]]],
      [292, 30, [[2, 116]]],
      [346, 18, [[2, 68], [2, 69]]],
      [404, 20, [[4, 81]]],
      [466, 24, [[2, 92], [2, 93]]]
    ],
    M: [
      null,
      [26, 10, [[1, 16]]],
      [44, 16, [[1, 28]]],
      [70, 26, [[1, 44]]],
      [100, 18, [[2, 32]]],
      [134, 24, [[2, 43]]],
      [172, 16, [[4, 27]]],
      [196, 18, [[4, 31]]],
      [242, 22, [[2, 38], [2, 39]]],
      [292, 22, [[3, 36], [2, 37]]],
      [346, 26, [[4, 43], [1, 44]]],
      [404, 30, [[1, 50], [4, 51]]],
      [466, 22, [[6, 36], [2, 37]]]
    ]
  };

  // Posiciones de patrones de alineamiento por versión (1..12)
  const ALIGN_POS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58]
  ];

  // Información de versión BCH (18 bits) para versiones 7..12
  const VERSION_INFO = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3,
    11: 0x0bbf6,
    12: 0x0c762
  };

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const encoded = unescape(encodeURIComponent(str));
    const arr = [];
    for (let i = 0; i < encoded.length; i++) arr.push(encoded.charCodeAt(i));
    return arr;
  }

  function bchFormatBits(ecLevelBits, maskPattern) {
    const data = (ecLevelBits << 3) | maskPattern;
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((rem >>> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function elegirVersion(byteLen, ecLevel) {
    const table = RS_BLOCKS[ecLevel];
    for (let v = 1; v < table.length; v++) {
      const groups = table[v][2];
      let dataCap = 0;
      for (const [count, dc] of groups) dataCap += count * dc;
      const charCountBits = v < 10 ? 8 : 16;
      const totalBitsNeeded = 4 + charCountBits + byteLen * 8;
      if (Math.ceil(totalBitsNeeded / 8) <= dataCap) {
        return { version: v, dataCap };
      }
    }
    throw new Error('Texto demasiado largo para el generador QR (máx. ~360 bytes).');
  }

  function construirCodewords(bytes, version, dataCap, ecLevel) {
    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    }

    // Modo Byte (0100)
    pushBits(0b0100, 4);
    pushBits(bytes.length, version < 10 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    // Terminador (hasta 4 ceros)
    const maxBits = dataCap * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);

    // Relleno a múltiplo de 8
    while (bits.length % 8 !== 0) bits.push(0);

    // Bytes de datos
    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let val = 0;
      for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
      dataBytes.push(val);
    }

    // Pad codewords alternos 0xEC / 0x11
    let padIdx = 0;
    while (dataBytes.length < dataCap) {
      dataBytes.push(padIdx % 2 === 0 ? 0xec : 0x11);
      padIdx++;
    }

    // Dividir en bloques y calcular Reed-Solomon
    const [, ecPerBlock, groups] = RS_BLOCKS[ecLevel][version];
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const [numBlocks, dc] of groups) {
      for (let b = 0; b < numBlocks; b++) {
        const slice = Uint8Array.from(dataBytes.slice(offset, offset + dc));
        offset += dc;
        dataBlocks.push(slice);
        ecBlocks.push(rsEncode(slice, ecPerBlock));
      }
    }

    // Intercalar bloques de datos y luego bloques ECC
    const result = [];
    const maxDc = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDc; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) result.push(blk[i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const blk of ecBlocks) {
        if (i < blk.length) result.push(blk[i]);
      }
    }
    return result;
  }

  function crearMatrizBase(version) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, dark) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    }

    // Patrones de búsqueda (finders) + separadores
    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inOuter && (onBorder || inCenter));
        }
      }
    }
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Patrones de temporización (timing)
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Patrones de alineamiento
    const centers = ALIGN_POS[version];
    for (const r0 of centers) {
      for (const c0 of centers) {
        const overlapsFinder =
          (r0 <= 8 && c0 <= 8) ||
          (r0 <= 8 && c0 >= size - 9) ||
          (r0 >= size - 9 && c0 <= 8);
        if (overlapsFinder) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(r0 + dr, c0 + dc, dist !== 1);
          }
        }
      }
    }

    // Módulo oscuro fijo
    setFunc(size - 8, 8, true);

    // Reservar zonas de información de formato
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }

    // Información de versión (si v >= 7)
    if (version >= 7 && VERSION_INFO[version] !== undefined) {
      const vbits = VERSION_INFO[version];
      for (let i = 0; i < 18; i++) {
        const dark = ((vbits >>> i) & 1) === 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setFunc(r, c, dark);
        setFunc(c, r, dark);
      }
    }

    return { size, modules, isFunc };
  }

  function colocarDatos(size, modules, isFunc, codewords) {
    const bits = [];
    for (const cw of codewords) {
      for (let i = 7; i >= 0; i--) bits.push((cw >>> i) & 1);
    }
    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[row][c]) {
            modules[row][c] = bitIdx < bits.length ? bits[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }
  }

  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function escribirFormato(size, modules, ecLevel, mask) {
    // Nivel L = 01 (1), Nivel M = 00 (0)
    const ecBits = ecLevel === 'L' ? 0b01 : 0b00;
    const fmt = bchFormatBits(ecBits, mask);

    // Alrededor del finder superior izquierdo
    const coordsA = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >>> (14 - i)) & 1;
      const [r, c] = coordsA[i];
      modules[r][c] = bit;
    }

    // Resto de copias en inferior izquierda y superior derecha
    for (let i = 0; i < 7; i++) {
      const bit = (fmt >>> (14 - i)) & 1;
      modules[size - 1 - i][8] = bit;
    }
    for (let i = 7; i < 15; i++) {
      const bit = (fmt >>> (14 - i)) & 1;
      modules[8][size - 15 + i] = bit;
    }
  }

  function evaluarPenalizacion(size, m) {
    let penalty = 0;
    // Regla 1: rachas de 5+ módulos iguales
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (m[r][c] === m[r][c - 1]) {
          run++;
        } else {
          if (run >= 5) penalty += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) penalty += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (m[r][c] === m[r - 1][c]) {
          run++;
        } else {
          if (run >= 5) penalty += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) penalty += 3 + (run - 5);
    }
    // Regla 2: bloques 2x2
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }
    // Regla 4: balance de oscuros
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) dark += m[r][c];
    }
    const pct = (dark * 100) / (size * size);
    penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return penalty;
  }

  function generarMatriz(texto, opciones) {
    const ecLevel = (opciones && opciones.ecLevel === 'L') ? 'L' : 'M';
    const bytes = utf8Bytes(String(texto || ''));
    let chosen;
    try {
      chosen = elegirVersion(bytes.length, ecLevel);
    } catch (_) {
      chosen = elegirVersion(bytes.length, 'L');
      return generarMatriz(texto, { ecLevel: 'L' });
    }

    const { version, dataCap } = chosen;
    const codewords = construirCodewords(bytes, version, dataCap, ecLevel);
    const { size, modules, isFunc } = crearMatrizBase(version);
    colocarDatos(size, modules, isFunc, codewords);

    let bestMask = 0;
    let bestScore = Infinity;
    let bestModules = null;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = modules.map((row) => Int8Array.from(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskBit(mask, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      escribirFormato(size, candidate, ecLevel, mask);
      const score = evaluarPenalizacion(size, candidate);
      if (score < bestScore) {
        bestScore = score;
        bestMask = mask;
        bestModules = candidate;
      }
    }

    return { size, version, mask: bestMask, ecLevel, modules: bestModules };
  }

  function generarSVG(texto, opciones) {
    const opts = opciones || {};
    const qr = generarMatriz(texto, opts);
    const margin = opts.margin !== undefined ? opts.margin : 3;
    const dark = opts.dark || '#0f172a';
    const light = opts.light || '#ffffff';
    const pxSize = opts.size || 220;
    const total = qr.size + margin * 2;

    const rects = [];
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          rects.push(`M${c + margin},${r + margin}h1v1h-1z`);
        }
      }
    }

    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" ` +
      `width="${pxSize}" height="${pxSize}" shape-rendering="crispEdges" role="img" aria-label="Código QR de la sala">` +
      `<rect width="${total}" height="${total}" fill="${light}"/>` +
      `<path d="${rects.join('')}" fill="${dark}"/>` +
      `</svg>`
    );
  }

  root.AulaMovilQR = {
    generarMatriz,
    generarSVG
  };
})(typeof window !== 'undefined' ? window : globalThis);
