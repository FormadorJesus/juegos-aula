/**
 * engine/generators/decimales.js
 * Generadores de operaciones y problemas de Números Decimales (1.º ESO – 2.º Bachillerato).
 * Diseñados con rigor curricular por curso y números ágiles para cálculo mental rápido.
 */
(function (root) {
  'use strict';

  const NS = (root.BancoMatematicas = root.BancoMatematicas || {});
  const U = NS.utils || (typeof require === 'function' ? require('../utils') : null);
  NS.generators = NS.generators || {};

  function roundTo(n, dec) {
    return Number(n.toFixed(dec));
  }

  const op = {
    '1eso': [
      // 1. Sumas y restas ágiles de números decimales
      () => {
        const isTwoDec = Math.random() < 0.45;
        const scale = isTwoDec ? 100 : 10;
        const dec = isTwoDec ? 2 : 1;
        const isSum = Math.random() < 0.55;
        let aInt, bInt;
        if (isTwoDec) {
          aInt = U.randInt(12, 95) * 5; // múltiplos de 0,05 para cálculo ágil
          bInt = U.randInt(6, 70) * 5;
        } else {
          aInt = U.randInt(12, 98);
          bInt = U.randInt(5, 85);
        }
        if (!isSum && aInt <= bInt) {
          const tmp = aInt;
          aInt = bInt + (isTwoDec ? 25 : 8);
          bInt = tmp;
        }
        const a = aInt / scale;
        const b = bInt / scale;
        const ans = (isSum ? aInt + bInt : aInt - bInt) / scale;
        const altOp = (isSum ? Math.abs(aInt - bInt) : aInt + bInt) / scale;
        const carryErr = roundTo(ans + (isTwoDec ? 0.1 : 1), dec);
        const carryErr2 = roundTo(Math.max(0.05, ans - (isTwoDec ? 0.1 : 1)), dec);
        const shiftErr = roundTo(ans + (isTwoDec ? 0.05 : 0.2), dec);
        return {
          enunciado: `Calcula: ${U.fmtDecimal(a, dec)} ${isSum ? '+' : '−'} ${U.fmtDecimal(b, dec)}`,
          ...U.buildDecimalChoices(ans, [carryErr, carryErr2, altOp, shiftErr], dec),
          explicacion: `Alineando las comas decimales: ${U.fmtDecimal(a, dec)} ${isSum ? '+' : '−'} ${U.fmtDecimal(b, dec)} = ${U.fmtDecimal(ans, dec)}.`,
          etiquetas: ['suma-resta-decimales', 'calculo-mental']
        };
      },

      // 2. Multiplicar y dividir por potencias de 10 (10, 100, 1000)
      () => {
        const isMul = Math.random() < 0.55;
        const pow = U.pick([10, 100, 1000]);
        const places = pow === 10 ? 1 : pow === 100 ? 2 : 3;
        const baseInt = U.pick([4, 6, 8, 12, 15, 24, 35, 42, 65, 75, 125, 345, 408]);
        const base = isMul
          ? roundTo(baseInt / U.pick([10, 100]), 2)
          : roundTo(baseInt / U.pick([1, 10]), 1);
        const ans = isMul ? roundTo(base * pow, 4) : roundTo(base / pow, 4);
        const wrongDir = isMul ? roundTo(base / pow, 4) : roundTo(base * pow, 4);
        const offOneUp = roundTo(ans * 10, 4);
        const offOneDown = roundTo(ans / 10, 4);
        return {
          enunciado: `Calcula: ${U.fmtDecimal(base, 2)} ${isMul ? '·' : ':'} ${pow}`,
          ...U.buildDecimalChoices(ans, [offOneUp, offOneDown, wrongDir, roundTo(ans * 100, 4)], 4),
          explicacion: isMul
            ? `Al multiplicar por ${pow}, desplazamos la coma ${places} ${places === 1 ? 'lugar' : 'lugares'} a la derecha: ${U.fmtDecimal(ans, 4)}.`
            : `Al dividir entre ${pow}, desplazamos la coma ${places} ${places === 1 ? 'lugar' : 'lugares'} a la izquierda: ${U.fmtDecimal(ans, 4)}.`,
          etiquetas: ['potencias-de-10', 'desplazar-coma']
        };
      },

      // 3. Producto y división sencilla de decimal por entero o por 0,5 / 0,25 / 0,1
      () => {
        if (Math.random() < 0.55) {
          const cases = [
            { a: 1.5, b: 4, ans: 6 },
            { a: 2.5, b: 4, ans: 10 },
            { a: 2.4, b: 3, ans: 7.2 },
            { a: 1.2, b: 5, ans: 6 },
            { a: 0.75, b: 4, ans: 3 },
            { a: 3.2, b: 2, ans: 6.4 },
            { a: 1.6, b: 5, ans: 8 },
            { a: 0.8, b: 0.5, ans: 0.4 },
            { a: 0.6, b: 0.4, ans: 0.24 },
            { a: 0.5, b: 0.3, ans: 0.15 },
            { a: 1.2, b: 0.5, ans: 0.6 },
            { a: 4.5, b: 2, ans: 9 }
          ];
          const c = U.pick(cases);
          return {
            enunciado: `Calcula el producto: ${U.fmtDecimal(c.a, 2)} · ${U.fmtDecimal(c.b, 2)}`,
            ...U.buildDecimalChoices(c.ans, [roundTo(c.ans * 10, 2), roundTo(c.ans / 10, 3), roundTo(c.a + c.b, 2), roundTo(c.ans + 1, 2)], 3),
            explicacion: `Multiplicamos sin coma y colocamos las cifras decimales totales: ${U.fmtDecimal(c.a, 2)} · ${U.fmtDecimal(c.b, 2)} = ${U.fmtDecimal(c.ans, 2)}.`,
            etiquetas: ['producto-decimales']
          };
        }
        const divs = [
          { a: 4.8, b: 2, ans: 2.4 },
          { a: 6.9, b: 3, ans: 2.3 },
          { a: 7.5, b: 5, ans: 1.5 },
          { a: 9.6, b: 4, ans: 2.4 },
          { a: 8.4, b: 4, ans: 2.1 },
          { a: 3.6, b: 6, ans: 0.6 },
          { a: 2.5, b: 5, ans: 0.5 },
          { a: 1.8, b: 3, ans: 0.6 },
          { a: 5.6, b: 7, ans: 0.8 },
          { a: 4.5, b: 9, ans: 0.5 }
        ];
        const d = U.pick(divs);
        return {
          enunciado: `Calcula el cociente exacto: ${U.fmtDecimal(d.a, 2)} : ${d.b}`,
          ...U.buildDecimalChoices(d.ans, [roundTo(d.ans * 10, 2), roundTo(d.ans / 10, 2), roundTo(d.ans + 0.2, 2), roundTo(d.ans + 1, 2)], 2),
          explicacion: `Dividiendo ${U.fmtDecimal(d.a, 2)} entre ${d.b} se obtiene ${U.fmtDecimal(d.ans, 2)}.`,
          etiquetas: ['division-decimales']
        };
      },

      // 4. Redondeo y comparación de decimales
      () => {
        if (Math.random() < 0.6) {
          const cases = [
            { num: '4,378', orden: 'décimas', ans: '4,4', dist: ['4,3', '4,38', '4,5'], exp: 'La cifra de las centésimas es 7 (≥ 5), así que subimos las décimas: 4,4.' },
            { num: '7,246', orden: 'décimas', ans: '7,2', dist: ['7,3', '7,25', '7,24'], exp: 'La cifra de las centésimas es 4 (< 5), así que mantenemos las décimas: 7,2.' },
            { num: '3,684', orden: 'centésimas', ans: '3,68', dist: ['3,69', '3,7', '3,6'], exp: 'La cifra de las milésimas es 4 (< 5), por lo que queda en 3,68.' },
            { num: '5,147', orden: 'centésimas', ans: '5,15', dist: ['5,14', '5,1', '5,2'], exp: 'La cifra de las milésimas es 7 (≥ 5), sumamos 1 a las centésimas: 5,15.' },
            { num: '2,953', orden: 'décimas', ans: '3', dist: ['2,9', '2,95', '2,10'], exp: 'La cifra de las centésimas es 5 (≥ 5), y 2,9 + 0,1 = 3.' },
            { num: '8,096', orden: 'centésimas', ans: '8,1', dist: ['8,09', '8,01', '8,2'], exp: 'La cifra de las milésimas es 6 (≥ 5), y 8,09 + 0,01 = 8,10 = 8,1.' },
            { num: '6,452', orden: 'décimas', ans: '6,5', dist: ['6,4', '6,45', '6,6'], exp: 'La cifra de las centésimas es 5 (≥ 5), por lo que redondeamos al alza: 6,5.' }
          ];
          const c = U.pick(cases);
          return {
            enunciado: `Redondea el número ${c.num} a las ${c.orden}:`,
            ...U.buildChoices(c.ans, c.dist),
            explicacion: c.exp,
            etiquetas: ['redondeo-decimales', 'aproximacion']
          };
        }
        const sets = [
          { ans: '0,4', dist: ['0,39', '0,095', '0,309'], exp: 'Comparando décimas: 0,400 > 0,390 > 0,309 > 0,095.' },
          { ans: '2,1', dist: ['2,09', '2,089', '2,05'], exp: 'Comparando décimas: 2,100 > 2,090 > 2,089 > 2,050.' },
          { ans: '0,52', dist: ['0,509', '0,518', '0,099'], exp: 'Comparando centésimas: 0,520 > 0,518 > 0,509 > 0,099.' },
          { ans: '1,3', dist: ['1,29', '1,285', '1,099'], exp: 'Comparando décimas: 1,300 > 1,290 > 1,285 > 1,099.' }
        ];
        const s = U.pick(sets);
        return {
          enunciado: '¿Cuál de los siguientes números decimales es el mayor?',
          ...U.buildChoices(s.ans, s.dist),
          explicacion: s.exp,
          etiquetas: ['ordenacion-decimales', 'valor-posicional']
        };
      }
    ],

    '2eso': [
      // 1. Operaciones combinadas con decimales (positivos y negativos)
      () => {
        const cases = [
          { expr: '4,5 − 1,2 · 3', ans: 0.9, dist: [9.9, 1.9, -0.9], exp: 'Primero el producto: 1,2 · 3 = 3,6. Luego 4,5 − 3,6 = 0,9.' },
          { expr: '2,5 + 1,5 · 4', ans: 8.5, dist: [16, 7.5, 9.5], exp: 'Primero el producto: 1,5 · 4 = 6. Luego 2,5 + 6 = 8,5.' },
          { expr: '(3,6 + 1,4) · 0,4', ans: 2, dist: [4.16, 20, 0.2], exp: 'Paréntesis: 3,6 + 1,4 = 5. Luego 5 · 0,4 = 2.' },
          { expr: '−1,5 + 2,5 · 2', ans: 3.5, dist: [2, -6.5, 6.5], exp: 'Primero 2,5 · 2 = 5. Luego −1,5 + 5 = 3,5.' },
          { expr: '6,4 : 2 − 1,7', ans: 1.5, dist: [4.9, 2.5, 1.7], exp: 'Primero 6,4 : 2 = 3,2. Luego 3,2 − 1,7 = 1,5.' },
          { expr: '1,8 · 2 − 4,1', ans: -0.5, dist: [0.5, -1.5, 7.7], exp: 'Primero 1,8 · 2 = 3,6. Luego 3,6 − 4,1 = −0,5.' },
          { expr: '(5,2 − 2,8) : 4', ans: 0.6, dist: [4.5, 6, 0.8], exp: 'Paréntesis: 5,2 − 2,8 = 2,4. Luego 2,4 : 4 = 0,6.' },
          { expr: '0,5 · (7,4 − 3,4)', ans: 2, dist: [0.3, 4, 2.2], exp: 'Paréntesis: 7,4 − 3,4 = 4. Luego 0,5 · 4 = 2.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Resuelve respetando la jerarquía: ${c.expr}`,
          ...U.buildDecimalChoices(c.ans, c.dist, 2),
          explicacion: c.exp,
          etiquetas: ['combinadas-decimales', 'jerarquia']
        };
      },

      // 2. División entre decimales (moviendo la coma)
      () => {
        const cases = [
          { a: 3.6, b: 0.4, ans: 9, exp: 'Multiplicamos ambos por 10: 36 : 4 = 9.' },
          { a: 4.5, b: 0.5, ans: 9, exp: 'Multiplicamos ambos por 10: 45 : 5 = 9.' },
          { a: 2.4, b: 0.3, ans: 8, exp: 'Multiplicamos ambos por 10: 24 : 3 = 8.' },
          { a: 0.48, b: 0.06, ans: 8, exp: 'Multiplicamos ambos por 100: 48 : 6 = 8.' },
          { a: 0.45, b: 0.15, ans: 3, exp: 'Multiplicamos ambos por 100: 45 : 15 = 3.' },
          { a: 1.2, b: 0.04, ans: 30, exp: 'Multiplicamos ambos por 100: 120 : 4 = 30.' },
          { a: 0.8, b: 0.04, ans: 20, exp: 'Multiplicamos ambos por 100: 80 : 4 = 20.' },
          { a: 1.5, b: 0.25, ans: 6, exp: 'Dividir entre 0,25 equivale a multiplicar por 4: 1,5 · 4 = 6.' },
          { a: 3.5, b: 0.5, ans: 7, exp: 'Dividir entre 0,5 equivale a multiplicar por 2: 3,5 · 2 = 7.' },
          { a: 0.64, b: 0.8, ans: 0.8, exp: 'Multiplicamos ambos por 10: 6,4 : 8 = 0,8.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula la división de decimales: ${U.fmtDecimal(c.a, 2)} : ${U.fmtDecimal(c.b, 2)}`,
          ...U.buildDecimalChoices(c.ans, [roundTo(c.ans / 10, 2), roundTo(c.ans * 10, 2), roundTo(c.ans + 1, 2), roundTo(Math.max(0.1, c.ans - 1), 2)], 2),
          explicacion: c.exp,
          etiquetas: ['division-entre-decimales']
        };
      },

      // 3. Conversión fracción ↔ decimal exacto
      () => {
        const pairs = [
          { f: { n: 3, d: 4 }, dec: 0.75, d: 2 },
          { f: { n: 5, d: 4 }, dec: 1.25, d: 2 },
          { f: { n: 3, d: 5 }, dec: 0.6, d: 1 },
          { f: { n: 7, d: 5 }, dec: 1.4, d: 1 },
          { f: { n: 3, d: 8 }, dec: 0.375, d: 3 },
          { f: { n: 5, d: 8 }, dec: 0.625, d: 3 },
          { f: { n: 7, d: 20 }, dec: 0.35, d: 2 },
          { f: { n: 9, d: 20 }, dec: 0.45, d: 2 },
          { f: { n: 3, d: 20 }, dec: 0.15, d: 2 },
          { f: { n: 7, d: 4 }, dec: 1.75, d: 2 }
        ];
        const p = U.pick(pairs);
        if (Math.random() < 0.5) {
          return {
            enunciado: `Expresa la fracción ${U.fmtFrac(p.f)} como número decimal exacto:`,
            ...U.buildDecimalChoices(p.dec, [roundTo(p.f.n / 10, 2), roundTo(p.dec + 0.1, p.d), roundTo(p.dec * 2, p.d), roundTo(Math.max(0.05, p.dec - 0.15), p.d)], p.d),
            explicacion: `Dividimos ${p.f.n} entre ${p.f.d}: ${p.f.n} : ${p.f.d} = ${U.fmtDecimal(p.dec, p.d)}.`,
            etiquetas: ['fraccion-a-decimal']
          };
        }
        return {
          enunciado: `¿Qué fracción irreducible equivale al decimal exacto ${U.fmtDecimal(p.dec, p.d)}?`,
          ...U.buildFractionChoices(p.f, [
            { n: p.f.d, d: p.f.n },
            { n: p.f.n + 1, d: p.f.d },
            { n: p.f.n, d: p.f.d + 1 }
          ]),
          explicacion: `Escribimos ${U.fmtDecimal(p.dec, p.d)} sobre potencia de 10 y simplificamos: ${U.fmtFrac(p.f)}.`,
          etiquetas: ['decimal-a-fraccion']
        };
      },

      // 4. Clasificación de decimales (exacto, periódico puro, periódico mixto)
      () => {
        const cases = [
          { frac: '7/8', ans: 'Decimal exacto', exp: '8 = 2³ solo tiene factor 2 ⇒ decimal exacto (0,875).' },
          { frac: '3/20', ans: 'Decimal exacto', exp: '20 = 2² · 5 solo tiene factores 2 y 5 ⇒ decimal exacto (0,15).' },
          { frac: '9/25', ans: 'Decimal exacto', exp: '25 = 5² solo tiene factor 5 ⇒ decimal exacto (0,36).' },
          { frac: '4/9', ans: 'Decimal periódico puro', exp: '9 = 3² no tiene factores 2 ni 5 ⇒ periódico puro (0,444…).' },
          { frac: '5/11', ans: 'Decimal periódico puro', exp: '11 es primo distinto de 2 y 5 ⇒ periódico puro (0,4545…).' },
          { frac: '2/7', ans: 'Decimal periódico puro', exp: '7 es primo distinto de 2 y 5 ⇒ periódico puro (0,285714…).' },
          { frac: '5/6', ans: 'Decimal periódico mixto', exp: '6 = 2 · 3 combina factor 2 y factor 3 ⇒ periódico mixto (0,8333…).' },
          { frac: '7/15', ans: 'Decimal periódico mixto', exp: '15 = 3 · 5 combina factor 5 y factor 3 ⇒ periódico mixto (0,4666…).' },
          { frac: '5/12', ans: 'Decimal periódico mixto', exp: '12 = 2² · 3 combina factor 2 y factor 3 ⇒ periódico mixto (0,41666…).' }
        ];
        const c = U.pick(cases);
        const allTypes = ['Decimal exacto', 'Decimal periódico puro', 'Decimal periódico mixto', 'Número irracional'];
        return {
          enunciado: `¿Qué tipo de expresión decimal genera la fracción irreducible ${c.frac}?`,
          ...U.buildChoices(c.ans, allTypes.filter((t) => t !== c.ans)),
          explicacion: c.exp,
          etiquetas: ['clasificacion-decimales']
        };
      }
    ],

    '3eso': [
      // 1. Error absoluto y error relativo en aproximaciones decimales
      () => {
        if (Math.random() < 0.55) {
          const cases = [
            { real: 3.1416, approx: 3.14, err: 0.0016, dec: 4 },
            { real: 2.48, approx: 2.5, err: 0.02, dec: 2 },
            { real: 5.73, approx: 5.7, err: 0.03, dec: 2 },
            { real: 1.618, approx: 1.62, err: 0.002, dec: 3 },
            { real: 4.085, approx: 4.1, err: 0.015, dec: 3 },
            { real: 7.36, approx: 7.4, err: 0.04, dec: 2 }
          ];
          const c = U.pick(cases);
          return {
            enunciado: `Al aproximar ${U.fmtDecimal(c.real, c.dec)} mediante ${U.fmtDecimal(c.approx, c.dec)}, ¿cuál es el error absoluto cometido?`,
            ...U.buildDecimalChoices(c.err, [roundTo(c.err * 10, c.dec), roundTo(c.err / 10, c.dec + 1), roundTo(c.err * 2, c.dec), -c.err], c.dec + 1),
            explicacion: `Eₐ = |valor real − aproximación| = |${U.fmtDecimal(c.real, c.dec)} − ${U.fmtDecimal(c.approx, c.dec)}| = ${U.fmtDecimal(c.err, c.dec)}.`,
            etiquetas: ['error-absoluto', 'aproximaciones']
          };
        }
        const relCases = [
          { real: 2, approx: 1.96, er: 0.02, exp: 'Eₐ = |2 − 1,96| = 0,04; Eᵣ = 0,04 / 2 = 0,02.' },
          { real: 5, approx: 4.9, er: 0.02, exp: 'Eₐ = |5 − 4,9| = 0,1; Eᵣ = 0,1 / 5 = 0,02.' },
          { real: 4, approx: 4.2, er: 0.05, exp: 'Eₐ = |4 − 4,2| = 0,2; Eᵣ = 0,2 / 4 = 0,05.' },
          { real: 10, approx: 9.7, er: 0.03, exp: 'Eₐ = |10 − 9,7| = 0,3; Eᵣ = 0,3 / 10 = 0,03.' },
          { real: 2.5, approx: 2.6, er: 0.04, exp: 'Eₐ = |2,5 − 2,6| = 0,1; Eᵣ = 0,1 / 2,5 = 0,04.' },
          { real: 8, approx: 7.6, er: 0.05, exp: 'Eₐ = |8 − 7,6| = 0,4; Eᵣ = 0,4 / 8 = 0,05.' }
        ];
        const c = U.pick(relCases);
        return {
          enunciado: `Si el valor exacto es ${U.fmtDecimal(c.real, 2)} y tomamos la aproximación ${U.fmtDecimal(c.approx, 2)}, ¿cuál es el error relativo en forma decimal?`,
          ...U.buildDecimalChoices(c.er, [roundTo(Math.abs(c.real - c.approx), 2), roundTo(c.er * 10, 2), roundTo(c.er / 2, 3), roundTo(c.er + 0.02, 2)], 3),
          explicacion: c.exp,
          etiquetas: ['error-relativo', 'aproximaciones']
        };
      },

      // 2. Paso entre notación científica y forma decimal
      () => {
        if (Math.random() < 0.5) {
          const cases = [
            { sci: '3,5 · 10⁻³', ans: '0,0035', dist: ['0,035', '0,00035', '3500'], exp: 'Exponente −3 ⇒ desplazamos la coma 3 lugares a la izquierda: 0,0035.' },
            { sci: '4,2 · 10⁻²', ans: '0,042', dist: ['0,42', '0,0042', '420'], exp: 'Exponente −2 ⇒ desplazamos la coma 2 lugares a la izquierda: 0,042.' },
            { sci: '7,8 · 10⁻⁴', ans: '0,00078', dist: ['0,0078', '0,000078', '78000'], exp: 'Exponente −4 ⇒ desplazamos la coma 4 lugares a la izquierda: 0,00078.' },
            { sci: '1,25 · 10⁻²', ans: '0,0125', dist: ['0,125', '0,00125', '125'], exp: 'Exponente −2 ⇒ 1,25 : 100 = 0,0125.' },
            { sci: '6 · 10⁻³', ans: '0,006', dist: ['0,06', '0,0006', '6000'], exp: 'Exponente −3 ⇒ 6 : 1000 = 0,006.' }
          ];
          const c = U.pick(cases);
          return {
            enunciado: `Expresa el número ${c.sci} en forma decimal ordinaria:`,
            ...U.buildChoices(c.ans, c.dist),
            explicacion: c.exp,
            etiquetas: ['notacion-cientifica', 'forma-decimal']
          };
        }
        const cases = [
          { dec: '0,00042', ans: '4,2 · 10⁻⁴', dist: ['4,2 · 10⁻³', '4,2 · 10⁻⁵', '42 · 10⁻⁵'], exp: 'Movemos la coma 4 lugares a la derecha hasta dejar 4,2 ⇒ 4,2 · 10⁻⁴.' },
          { dec: '0,0065', ans: '6,5 · 10⁻³', dist: ['6,5 · 10⁻²', '6,5 · 10⁻⁴', '65 · 10⁻⁴'], exp: 'Movemos la coma 3 lugares a la derecha hasta dejar 6,5 ⇒ 6,5 · 10⁻³.' },
          { dec: '0,081', ans: '8,1 · 10⁻²', dist: ['8,1 · 10⁻¹', '8,1 · 10⁻³', '81 · 10⁻³'], exp: 'Movemos la coma 2 lugares a la derecha hasta dejar 8,1 ⇒ 8,1 · 10⁻².' },
          { dec: '0,00009', ans: '9 · 10⁻⁵', dist: ['9 · 10⁻⁴', '9 · 10⁻⁶', '0,9 · 10⁻⁴'], exp: 'Movemos la coma 5 lugares a la derecha hasta dejar 9 ⇒ 9 · 10⁻⁵.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Escribe el decimal ${c.dec} en notación científica:`,
          ...U.buildChoices(c.ans, c.dist),
          explicacion: c.exp,
          etiquetas: ['notacion-cientifica', 'decimales-pequenos']
        };
      },

      // 3. Operaciones exactas con decimales periódicos (mediante fracción generatriz)
      () => {
        const cases = [
          { expr: '0,3̂ + 0,6̂', ans: 1, dist: [0.9, 0.99, 1.1], exp: '0,3̂ = 3/9 = 1/3 y 0,6̂ = 6/9 = 2/3 ⇒ 1/3 + 2/3 = 1.' },
          { expr: '0,4̂ + 0,5̂', ans: 1, dist: [0.9, 0.95, 1.2], exp: '0,4̂ = 4/9 y 0,5̂ = 5/9 ⇒ 4/9 + 5/9 = 9/9 = 1.' },
          { expr: '0,3̂ · 6', ans: 2, dist: [1.8, 1.98, 3], exp: '0,3̂ = 1/3 ⇒ (1/3) · 6 = 2.' },
          { expr: '0,6̂ · 9', ans: 6, dist: [5.4, 5.9, 3], exp: '0,6̂ = 2/3 ⇒ (2/3) · 9 = 6.' },
          { expr: '0,1̂ · 18', ans: 2, dist: [1.8, 1.9, 3.6], exp: '0,1̂ = 1/9 ⇒ (1/9) · 18 = 2.' },
          { expr: '1,6̂ − 0,6̂', ans: 1, dist: [0.9, 1.1, 1.06], exp: 'Las partes periódicas se anulan: 1,666… − 0,666… = 1.' },
          { expr: '0,2̂ · 9 + 0,5', ans: 2.5, dist: [2.3, 2.7, 1.5], exp: '0,2̂ = 2/9 ⇒ (2/9)·9 = 2. Luego 2 + 0,5 = 2,5.' },
          { expr: '0,8̂ − 0,3̂', ans: 0.5, isFrac: true, frac: { n: 5, d: 9 }, exp: '8/9 − 3/9 = 5/9.' }
        ];
        const c = U.pick(cases);
        if (c.isFrac) {
          return {
            enunciado: `Calcula en forma de fracción irreducible: ${c.expr}`,
            ...U.buildFractionChoices(c.frac, [{ n: 1, d: 2 }, { n: 5, d: 10 }, { n: 2, d: 3 }]),
            explicacion: c.exp,
            etiquetas: ['decimales-periodicos', 'fraccion-generatriz']
          };
        }
        return {
          enunciado: `Calcula el valor exacto operando con decimales periódicos: ${c.expr}`,
          ...U.buildDecimalChoices(c.ans, c.dist, 2),
          explicacion: c.exp,
          etiquetas: ['decimales-periodicos', 'fraccion-generatriz']
        };
      },

      // 4. Índices de variación decimal (porcentajes como multiplicadores)
      () => {
        const cases = [
          { txt: 'un aumento del 20% seguido de una rebaja del 10%', ans: 1.08, dist: [1.1, 0.9, 1.3], exp: 'Multiplicamos índices: 1,20 · 0,90 = 1,08 (+8%).' },
          { txt: 'un aumento del 10% seguido de otro aumento del 10%', ans: 1.21, dist: [1.2, 1.11, 1.01], exp: 'Multiplicamos índices: 1,10 · 1,10 = 1,21 (+21%).' },
          { txt: 'una rebaja del 20% seguida de otra rebaja del 20%', ans: 0.64, dist: [0.6, 0.4, 0.84], exp: 'Multiplicamos índices: 0,80 · 0,80 = 0,64 (−36%).' },
          { txt: 'un aumento del 50% seguido de una rebaja del 20%', ans: 1.2, dist: [1.3, 1.1, 0.8], exp: 'Multiplicamos índices: 1,50 · 0,80 = 1,20 (+20%).' },
          { txt: 'una rebaja del 10% seguida de un aumento del 10%', ans: 0.99, dist: [1, 0.9, 1.01], exp: 'Multiplicamos índices: 0,90 · 1,10 = 0,99 (−1%).' },
          { txt: 'un aumento del 25% seguido de una rebaja del 20%', ans: 1, dist: [1.05, 0.95, 1.45], exp: 'Multiplicamos índices: 1,25 · 0,80 = 1 (queda igual).' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `¿Qué índice de variación decimal corresponde a ${c.txt}?`,
          ...U.buildDecimalChoices(c.ans, c.dist, 2),
          explicacion: c.exp,
          etiquetas: ['indice-variacion', 'porcentajes-decimales']
        };
      }
    ],

    '4eso': [
      // 1. Potencias y raíces exactas de números decimales
      () => {
        const cases = [
          { expr: '(0,2)²', ans: 0.04, dec: 2, dist: [0.4, 0.02, 0.08], exp: '(0,2)² = 0,2 · 0,2 = 0,04.' },
          { expr: '(0,3)²', ans: 0.09, dec: 2, dist: [0.9, 0.6, 0.06], exp: '(0,3)² = 0,3 · 0,3 = 0,09.' },
          { expr: '(0,5)³', ans: 0.125, dec: 3, dist: [0.15, 1.25, 0.25], exp: '(0,5)³ = (1/2)³ = 1/8 = 0,125.' },
          { expr: '(0,2)³', ans: 0.008, dec: 3, dist: [0.08, 0.006, 0.6], exp: '(0,2)³ = 0,2 · 0,2 · 0,2 = 0,008.' },
          { expr: '√0,16', ans: 0.4, dec: 2, dist: [0.04, 0.08, 4], exp: 'Como (0,4)² = 0,16, se cumple √0,16 = 0,4.' },
          { expr: '√0,09', ans: 0.3, dec: 2, dist: [0.03, 0.45, 0.09], exp: 'Como (0,3)² = 0,09, se cumple √0,09 = 0,3.' },
          { expr: '√1,44', ans: 1.2, dec: 2, dist: [0.12, 0.72, 1.4], exp: 'Como (1,2)² = 1,44, se cumple √1,44 = 1,2.' },
          { expr: '√0,0025', ans: 0.05, dec: 3, dist: [0.5, 0.005, 0.25], exp: 'Como (0,05)² = 0,0025, se cumple √0,0025 = 0,05.' },
          { expr: '∛0,008', ans: 0.2, dec: 2, dist: [0.02, 0.4, 0.002], exp: 'Como (0,2)³ = 0,008, se cumple ∛0,008 = 0,2.' },
          { expr: '∛0,027', ans: 0.3, dec: 2, dist: [0.03, 0.09, 0.9], exp: 'Como (0,3)³ = 0,027, se cumple ∛0,027 = 0,3.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula el valor decimal exacto: ${c.expr}`,
          ...U.buildDecimalChoices(c.ans, c.dist, c.dec),
          explicacion: c.exp,
          etiquetas: ['potencias-decimales', 'raices-decimales']
        };
      },

      // 2. Cotas de error absoluto e intervalos de redondeo
      () => {
        if (Math.random() < 0.55) {
          const cases = [
            { orden: 'las décimas', ans: 0.05, dec: 3, dist: [0.5, 0.1, 0.005], exp: 'La cota de error absoluto al redondear es la mitad del orden: 0,1 / 2 = 0,05.' },
            { orden: 'las centésimas', ans: 0.005, dec: 4, dist: [0.05, 0.01, 0.0005], exp: 'La cota de error absoluto es la mitad de una centésima: 0,01 / 2 = 0,005.' },
            { orden: 'las milésimas', ans: 0.0005, dec: 4, dist: [0.005, 0.001, 0.05], exp: 'La cota de error absoluto es la mitad de una milésima: 0,001 / 2 = 0,0005.' },
            { orden: 'las unidades', ans: 0.5, dec: 2, dist: [1, 0.05, 0.1], exp: 'La cota de error absoluto al redondear a unidades es 1 / 2 = 0,5.' }
          ];
          const c = U.pick(cases);
          return {
            enunciado: `Al redondear un número real a ${c.orden}, ¿cuál es la cota máxima de error absoluto?`,
            ...U.buildDecimalChoices(c.ans, c.dist, c.dec),
            explicacion: c.exp,
            etiquetas: ['cota-error', 'redondeo']
          };
        }
        const vals = [2.4, 3.7, 5.2, 6.8, 4.5, 8.1];
        const v = U.pick(vals);
        const low = roundTo(v - 0.05, 2);
        const high = roundTo(v + 0.05, 2);
        const correct = `[${U.fmtDecimal(low, 2)}; ${U.fmtDecimal(high, 2)})`;
        return {
          enunciado: `Si el redondeo a las décimas de un número x es ${U.fmtDecimal(v, 1)}, ¿en qué intervalo se encuentra x?`,
          ...U.buildChoices(correct, [
            `[${U.fmtDecimal(roundTo(v - 0.1, 1), 1)}; ${U.fmtDecimal(roundTo(v + 0.1, 1), 1)})`,
            `[${U.fmtDecimal(v, 1)}; ${U.fmtDecimal(roundTo(v + 0.1, 1), 1)})`,
            `[${U.fmtDecimal(roundTo(v - 0.5, 1), 1)}; ${U.fmtDecimal(roundTo(v + 0.5, 1), 1)})`
          ]),
          explicacion: `El error máximo es ±0,05: ${U.fmtDecimal(v, 1)} − 0,05 = ${U.fmtDecimal(low, 2)} y ${U.fmtDecimal(v, 1)} + 0,05 = ${U.fmtDecimal(high, 2)}.`,
          etiquetas: ['intervalo-redondeo', 'cotas-error']
        };
      },

      // 3. Logaritmos decimales (base 10) de números decimales
      () => {
        const cases = [
          { expr: 'log(0,1)', ans: -1, exp: '0,1 = 10⁻¹ ⇒ log(0,1) = −1.' },
          { expr: 'log(0,01)', ans: -2, exp: '0,01 = 10⁻² ⇒ log(0,01) = −2.' },
          { expr: 'log(0,001)', ans: -3, exp: '0,001 = 10⁻³ ⇒ log(0,001) = −3.' },
          { expr: 'log(0,0001)', ans: -4, exp: '0,0001 = 10⁻⁴ ⇒ log(0,0001) = −4.' },
          { expr: 'log(√0,01)', ans: -1, exp: '√0,01 = 0,1 = 10⁻¹ ⇒ log(0,1) = −1.' },
          { expr: 'log(0,1³)', ans: -3, exp: '0,1³ = 10⁻³ ⇒ log(10⁻³) = −3.' },
          { expr: 'log(10 · 0,001)', ans: -2, exp: '10 · 0,001 = 0,01 = 10⁻² ⇒ log(0,01) = −2.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula el logaritmo decimal (base 10): ${c.expr}`,
          ...U.buildNumericChoices(c.ans, [-c.ans, c.ans - 1, c.ans + 1, 0]),
          explicacion: c.exp,
          etiquetas: ['logaritmos-decimales', 'potencias-de-10']
        };
      },

      // 4. Operación con decimales negativos y exponente negativo
      () => {
        const cases = [
          { expr: '(0,5)⁻¹', ans: 2, dec: 2, dist: [-0.5, 0.25, 0.5], exp: '0,5 = 1/2 ⇒ (1/2)⁻¹ = 2.' },
          { expr: '(0,25)⁻¹', ans: 4, dec: 2, dist: [-0.25, 2.5, 0.06], exp: '0,25 = 1/4 ⇒ (1/4)⁻¹ = 4.' },
          { expr: '(0,2)⁻¹', ans: 5, dec: 2, dist: [-0.2, 2, 0.5], exp: '0,2 = 1/5 ⇒ (1/5)⁻¹ = 5.' },
          { expr: '(0,1)⁻²', ans: 100, dec: 2, dist: [0.01, -20, 10], exp: '0,1 = 10⁻¹ ⇒ (10⁻¹)⁻² = 10² = 100.' },
          { expr: '(0,5)⁻²', ans: 4, dec: 2, dist: [-1, 0.25, 2], exp: '0,5 = 1/2 ⇒ (1/2)⁻² = 2² = 4.' },
          { expr: '(0,5)⁻³', ans: 8, dec: 2, dist: [-1.5, 0.125, 6], exp: '0,5 = 1/2 ⇒ (1/2)⁻³ = 2³ = 8.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula el valor exacto: ${c.expr}`,
          ...U.buildDecimalChoices(c.ans, c.dist, c.dec),
          explicacion: c.exp,
          etiquetas: ['exponente-negativo-decimal']
        };
      }
    ],

    '1bach': [
      // 1. Probabilidad con números decimales (unión, intersección, condicionada)
      () => {
        const cases = [
          {
            enun: 'Si A y B son sucesos independientes con P(A) = 0,4 y P(B) = 0,5, calcula P(A ∪ B).',
            ans: 0.7, dist: [0.9, 0.2, 0.8],
            exp: 'Independientes ⇒ P(A ∩ B) = 0,4 · 0,5 = 0,2. Luego P(A ∪ B) = 0,4 + 0,5 − 0,2 = 0,7.'
          },
          {
            enun: 'Si A y B son independientes con P(A) = 0,6 y P(B) = 0,5, calcula P(A ∪ B).',
            ans: 0.8, dist: [1.1, 0.3, 0.7],
            exp: 'P(A ∩ B) = 0,6 · 0,5 = 0,3 ⇒ P(A ∪ B) = 0,6 + 0,5 − 0,3 = 0,8.'
          },
          {
            enun: 'Si P(A) = 0,6, P(B) = 0,5 y P(A ∩ B) = 0,2, calcula P(A | B).',
            ans: 0.4, dist: [0.3, 0.1, 0.33],
            exp: 'P(A | B) = P(A ∩ B) / P(B) = 0,2 / 0,5 = 0,4.'
          },
          {
            enun: 'Si P(A) = 0,8 y P(A ∩ B) = 0,24, calcula la probabilidad condicionada P(B | A).',
            ans: 0.3, dist: [0.19, 0.56, 0.4],
            exp: 'P(B | A) = P(A ∩ B) / P(A) = 0,24 / 0,8 = 0,3.'
          },
          {
            enun: 'Si P(A ∪ B) = 0,85, P(A) = 0,55 y P(B) = 0,45, calcula P(A ∩ B).',
            ans: 0.15, dist: [0.25, 0.1, 0.3],
            exp: 'P(A ∩ B) = P(A) + P(B) − P(A ∪ B) = 0,55 + 0,45 − 0,85 = 0,15.'
          }
        ];
        const c = U.pick(cases);
        return {
          enunciado: c.enun,
          ...U.buildDecimalChoices(c.ans, c.dist, 2),
          explicacion: c.exp,
          etiquetas: ['probabilidad-decimal', 'sucesos']
        };
      },

      // 2. Esperanza matemática con probabilidades decimales
      () => {
        const cases = [
          { tabla: 'X = 1 (p = 0,2), X = 2 (p = 0,5), X = 4 (p = 0,3)', ans: 2.4, dist: [2.33, 2.2, 2.6], exp: 'E(X) = 1·0,2 + 2·0,5 + 4·0,3 = 0,2 + 1 + 1,2 = 2,4.' },
          { tabla: 'X = 0 (p = 0,4), X = 2 (p = 0,3), X = 5 (p = 0,3)', ans: 2.1, dist: [2.3, 1.9, 2.5], exp: 'E(X) = 0·0,4 + 2·0,3 + 5·0,3 = 0 + 0,6 + 1,5 = 2,1.' },
          { tabla: 'X = 1 (p = 0,5), X = 3 (p = 0,3), X = 5 (p = 0,2)', ans: 2.4, dist: [3, 2.2, 2.6], exp: 'E(X) = 1·0,5 + 3·0,3 + 5·0,2 = 0,5 + 0,9 + 1 = 2,4.' },
          { tabla: 'X = 2 (p = 0,4), X = 4 (p = 0,4), X = 6 (p = 0,2)', ans: 3.6, dist: [4, 3.2, 3.8], exp: 'E(X) = 2·0,4 + 4·0,4 + 6·0,2 = 0,8 + 1,6 + 1,2 = 3,6.' },
          { tabla: 'X = 0 (p = 0,2), X = 5 (p = 0,6), X = 10 (p = 0,2)', ans: 5, dist: [4.5, 5.5, 6], exp: 'E(X) = 0·0,2 + 5·0,6 + 10·0,2 = 0 + 3 + 2 = 5.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula la esperanza matemática E(X) de la variable discreta: ${c.tabla}.`,
          ...U.buildDecimalChoices(c.ans, c.dist, 2),
          explicacion: c.exp,
          etiquetas: ['esperanza-matematica', 'estadistica-decimal']
        };
      },

      // 3. Cálculo aproximado con logaritmos decimales conocidos
      () => {
        const cases = [
          { q: 'log(6)', ans: 0.78, dist: [0.18, 0.96, 1.44], exp: 'log(6) = log(2·3) = log(2) + log(3) ≈ 0,30 + 0,48 = 0,78.' },
          { q: 'log(1,5)', ans: 0.18, dist: [0.78, -0.18, 0.15], exp: 'log(1,5) = log(3/2) = log(3) − log(2) ≈ 0,48 − 0,30 = 0,18.' },
          { q: 'log(12)', ans: 1.08, dist: [0.96, 1.26, 0.78], exp: 'log(12) = log(2²·3) = 2·0,30 + 0,48 = 1,08.' },
          { q: 'log(20)', ans: 1.3, dist: [0.6, 2.3, 1.03], exp: 'log(20) = log(2·10) = log(2) + 1 ≈ 0,30 + 1 = 1,3.' },
          { q: 'log(0,2)', ans: -0.7, dist: [-0.3, -1.3, 0.7], exp: 'log(0,2) = log(2/10) = 0,30 − 1 = −0,7.' },
          { q: 'log(5)', ans: 0.7, dist: [0.5, 0.3, 0.85], exp: 'log(5) = log(10/2) = 1 − log(2) ≈ 1 − 0,30 = 0,7.' },
          { q: 'log(0,5)', ans: -0.3, dist: [0.3, -0.7, -0.5], exp: 'log(0,5) = log(1/2) = −log(2) ≈ −0,3.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Sabiendo que log(2) ≈ 0,30 y log(3) ≈ 0,48, calcula aproximadamente ${c.q}:`,
          ...U.buildDecimalChoices(c.ans, c.dist, 2),
          explicacion: c.exp,
          etiquetas: ['logaritmos-decimales', 'propiedades-logaritmos']
        };
      }
    ],

    '2bach': [
      // 1. Simetría en la distribución Normal estándar Z ~ N(0, 1)
      () => {
        const cases = [
          { given: 'P(Z ≤ 1) = 0,8413', ask: 'P(Z > 1)', ans: 0.1587, dec: 4, dist: [0.8413, 0.3413, 0.1687], exp: 'Por suceso complementario: P(Z > 1) = 1 − 0,8413 = 0,1587.' },
          { given: 'P(Z ≤ 2) = 0,9772', ask: 'P(Z ≤ −2)', ans: 0.0228, dec: 4, dist: [0.9772, 0.0456, 0.0328], exp: 'Por simetría de la normal: P(Z ≤ −2) = 1 − P(Z ≤ 2) = 1 − 0,9772 = 0,0228.' },
          { given: 'P(Z ≤ 1,96) = 0,975', ask: 'P(−1,96 ≤ Z ≤ 1,96)', ans: 0.95, dec: 3, dist: [0.975, 0.025, 0.925], exp: 'P(−a ≤ Z ≤ a) = 2·P(Z ≤ a) − 1 = 2·0,975 − 1 = 0,95.' },
          { given: 'P(Z ≤ 1,64) = 0,95', ask: 'P(−1,64 ≤ Z ≤ 1,64)', ans: 0.9, dec: 2, dist: [0.95, 0.05, 0.85], exp: 'P(−a ≤ Z ≤ a) = 2·0,95 − 1 = 0,9.' },
          { given: 'P(Z ≤ 1) = 0,84', ask: 'P(0 ≤ Z ≤ 1)', ans: 0.34, dec: 2, dist: [0.16, 0.68, 0.42], exp: 'P(0 ≤ Z ≤ 1) = P(Z ≤ 1) − P(Z ≤ 0) = 0,84 − 0,5 = 0,34.' },
          { given: 'P(Z ≤ 1,5) = 0,9332', ask: 'P(Z > 1,5)', ans: 0.0668, dec: 4, dist: [0.4332, 0.1336, 0.0768], exp: 'P(Z > 1,5) = 1 − 0,9332 = 0,0668.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `En una distribución normal estándar Z ~ N(0, 1), sabiendo que ${c.given}, calcula ${c.ask}:`,
          ...U.buildDecimalChoices(c.ans, c.dist, c.dec),
          explicacion: c.exp,
          etiquetas: ['normal-estandar', 'probabilidad-decimal']
        };
      },

      // 2. Tipificación Z = (X − μ) / σ con decimales
      () => {
        const cases = [
          { mu: 10.5, sigma: 2.5, x: 13, z: 1, dec: 2 },
          { mu: 12, sigma: 2.5, x: 14.5, z: 1, dec: 2 },
          { mu: 8.4, sigma: 0.8, x: 10, z: 2, dec: 2 },
          { mu: 15, sigma: 4, x: 13, z: -0.5, dec: 2 },
          { mu: 6.5, sigma: 2, x: 9.5, z: 1.5, dec: 2 },
          { mu: 20, sigma: 2.5, x: 16.25, z: -1.5, dec: 2 },
          { mu: 7.2, sigma: 1.2, x: 9.6, z: 2, dec: 2 },
          { mu: 5.5, sigma: 0.5, x: 4.25, z: -2.5, dec: 2 }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Dada X ~ N(${U.fmtDecimal(c.mu, 2)}, ${U.fmtDecimal(c.sigma, 2)}), ¿qué valor tipificado Z corresponde a X = ${U.fmtDecimal(c.x, 2)}?`,
          ...U.buildDecimalChoices(c.z, [-c.z, roundTo(c.z + 0.5, 2), roundTo(c.x - c.mu, 2), roundTo(c.z * 2, 2)], c.dec),
          explicacion: `Z = (X − μ) / σ = (${U.fmtDecimal(c.x, 2)} − ${U.fmtDecimal(c.mu, 2)}) / ${U.fmtDecimal(c.sigma, 2)} = ${U.fmtDecimal(roundTo(c.x - c.mu, 2), 2)} / ${U.fmtDecimal(c.sigma, 2)} = ${U.fmtDecimal(c.z, c.dec)}.`,
          etiquetas: ['tipificacion', 'distribucion-normal']
        };
      },

      // 3. Aproximación lineal (diferencial) con decimales
      () => {
        const cases = [
          { q: '√4,04 usando f(x) = √x en a = 4', ans: 2.01, dec: 2, dist: [2.02, 2.04, 2.005], exp: "f(4) = 2 y f'(4) = 1/(2√4) = 0,25 ⇒ 2 + 0,25 · 0,04 = 2,01." },
          { q: '√9,06 usando f(x) = √x en a = 9', ans: 3.01, dec: 2, dist: [3.03, 3.06, 3.02], exp: "f(9) = 3 y f'(9) = 1/(2√9) = 1/6 ⇒ 3 + (1/6) · 0,06 = 3,01." },
          { q: '(2,01)³ usando f(x) = x³ en a = 2', ans: 8.12, dec: 2, dist: [8.03, 8.06, 8.01], exp: "f(2) = 8 y f'(2) = 3·2² = 12 ⇒ 8 + 12 · 0,01 = 8,12." },
          { q: '(1,02)⁴ usando f(x) = x⁴ en a = 1', ans: 1.08, dec: 2, dist: [1.04, 1.02, 1.16], exp: "f(1) = 1 y f'(1) = 4 ⇒ 1 + 4 · 0,02 = 1,08." },
          { q: 'e^(0,05) usando f(x) = eˣ en a = 0', ans: 1.05, dec: 2, dist: [1.5, 1.005, 0.05], exp: "f(0) = 1 y f'(0) = 1 ⇒ 1 + 1 · 0,05 = 1,05." },
          { q: 'ln(1,04) usando f(x) = ln(x) en a = 1', ans: 0.04, dec: 2, dist: [1.04, 0.02, 0.4], exp: "f(1) = 0 y f'(1) = 1 ⇒ 0 + 1 · 0,04 = 0,04." }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Estima por aproximación lineal (diferencial) el valor de ${c.q}:`,
          ...U.buildDecimalChoices(c.ans, c.dist, c.dec),
          explicacion: c.exp,
          etiquetas: ['aproximacion-lineal', 'diferenciales']
        };
      }
    ]
  };

  const prob = {
    '1eso': [
      // 1. Compra con decimales y cambio en euros
      () => {
        const scenarios = [
          { item1: 'cuadernos', cada: 'cada uno', p1: 1.75, n1: 2, item2: 'un bolígrafo', p2: 1.2, pago: 10 },
          { item1: 'barras de pan', cada: 'cada una', p1: 0.85, n1: 2, item2: 'un zumo', p2: 1.3, pago: 5 },
          { item1: 'lápices', cada: 'cada uno', p1: 0.65, n1: 2, item2: 'una goma', p2: 0.7, pago: 5 },
          { item1: 'botellas de agua', cada: 'cada una', p1: 1.25, n1: 2, item2: 'un bocadillo', p2: 3.1, pago: 10 },
          { item1: 'carpetas', cada: 'cada una', p1: 2.4, n1: 2, item2: 'un subrayador', p2: 1.2, pago: 10 },
          { item1: 'refrescos', cada: 'cada uno', p1: 1.35, n1: 2, item2: 'una bolsa de pipas', p2: 0.8, pago: 5 }
        ];
        const s = U.pick(scenarios);
        const total = roundTo(s.n1 * s.p1 + s.p2, 2);
        const cambio = roundTo(s.pago - total, 2);
        return {
          enunciado: `En una tienda compras ${s.n1} ${s.item1} a ${U.fmtDecimalFixed(s.p1, 2)} € ${s.cada} y ${s.item2} de ${U.fmtDecimalFixed(s.p2, 2)} €. Si pagas con un billete de ${s.pago} €, ¿cuánto dinero te devuelven?`,
          ...U.buildDecimalChoices(cambio, [total, roundTo(cambio + 1, 2), roundTo(Math.max(0.1, cambio - 0.5), 2), roundTo(s.pago - (s.p1 + s.p2), 2)], 2, '€', true),
          explicacion: `Coste total: ${s.n1} · ${U.fmtDecimalFixed(s.p1, 2)} + ${U.fmtDecimalFixed(s.p2, 2)} = ${U.fmtDecimalFixed(total, 2)} €. Cambio: ${s.pago} − ${U.fmtDecimalFixed(total, 2)} = ${U.fmtDecimalFixed(cambio, 2)} €.`,
          etiquetas: ['problema-compras', 'decimales-euros']
        };
      },

      // 2. Reparto exacto de longitudes o capacidades con decimales
      () => {
        const cases = [
          { total: 7.5, partes: 5, ans: 1.5, obj: 'una cinta de', unit: 'm' },
          { total: 9.6, partes: 4, ans: 2.4, obj: 'una cuerda de', unit: 'm' },
          { total: 6.4, partes: 4, ans: 1.6, obj: 'un listón de madera de', unit: 'm' },
          { total: 4.5, partes: 3, ans: 1.5, obj: 'una jarra', unit: 'L' },
          { total: 8.4, partes: 6, ans: 1.4, obj: 'una bobina de cable de', unit: 'm' },
          { total: 5.6, partes: 4, ans: 1.4, obj: 'un bidón', unit: 'L' }
        ];
        const c = U.pick(cases);
        const esCap = c.unit === 'L';
        return {
          enunciado: esCap
            ? `Se reparten ${U.fmtDecimal(c.total, 2)} ${c.unit} de zumo de ${c.obj} en ${c.partes} botellas iguales. ¿Cuántos litros contiene cada botella?`
            : `Cortamos ${c.obj} ${U.fmtDecimal(c.total, 2)} ${c.unit} en ${c.partes} trozos iguales. ¿Cuánto mide cada trozo?`,
          ...U.buildDecimalChoices(c.ans, [roundTo(c.ans + 0.5, 2), roundTo(c.ans - 0.2, 2), roundTo(c.total - c.partes, 2), roundTo(c.ans * 2, 2)], 2, c.unit),
          explicacion: `Dividimos ${U.fmtDecimal(c.total, 2)} : ${c.partes} = ${U.fmtDecimal(c.ans, 2)} ${c.unit}.`,
          etiquetas: ['problema-reparto', 'division-decimales']
        };
      }
    ],

    '2eso': [
      // 1. Consumo de combustible o precio por kilogramo con decimales
      () => {
        if (Math.random() < 0.5) {
          const consumo100 = U.pick([4.5, 5.2, 5.5, 6.4, 6.5, 7.2]);
          const km = U.pick([200, 300, 400, 500]);
          const ans = roundTo((consumo100 * km) / 100, 2);
          return {
            enunciado: `Un coche consume ${U.fmtDecimal(consumo100, 1)} L de gasolina cada 100 km. ¿Cuántos litros consumirá en un trayecto de ${km} km?`,
            ...U.buildDecimalChoices(ans, [roundTo(ans + consumo100, 2), roundTo(ans - 1, 2), roundTo(consumo100 * 10, 1), roundTo(ans / 2, 2)], 2, 'L'),
            explicacion: `En ${km} km hay ${km / 100} tramos de 100 km: ${U.fmtDecimal(consumo100, 1)} · ${km / 100} = ${U.fmtDecimal(ans, 2)} L.`,
            etiquetas: ['problema-consumo', 'decimales']
          };
        }
        const cases = [
          { fruta: 'manzanas', precio: 2.4, kg: 1.5, ans: 3.6 },
          { fruta: 'naranjas', precio: 1.8, kg: 2.5, ans: 4.5 },
          { fruta: 'fresas', precio: 3.2, kg: 1.5, ans: 4.8 },
          { fruta: 'uvas', precio: 2.8, kg: 1.5, ans: 4.2 },
          { fruta: 'queso', precio: 12.4, kg: 0.5, ans: 6.2 },
          { fruta: 'almendras', precio: 14.8, kg: 0.25, ans: 3.7 }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `El kilogramo de ${c.fruta} cuesta ${U.fmtDecimalFixed(c.precio, 2)} €. Si compras ${U.fmtDecimal(c.kg, 2)} kg, ¿cuánto tendrás que pagar?`,
          ...U.buildDecimalChoices(c.ans, [roundTo(c.precio + c.kg, 2), roundTo(c.ans + 0.6, 2), roundTo(c.ans - 0.5, 2), roundTo(c.precio * 2, 2)], 2, '€', true),
          explicacion: `Multiplicamos precio por peso: ${U.fmtDecimalFixed(c.precio, 2)} · ${U.fmtDecimal(c.kg, 2)} = ${U.fmtDecimalFixed(c.ans, 2)} €.`,
          etiquetas: ['problema-peso-precio', 'producto-decimales']
        };
      },

      // 2. Variaciones de temperatura con decimales negativos
      () => {
        const cases = [
          { t0: -2.4, sube: 5.8, baja: 1.9, ans: 1.5 },
          { t0: -3.5, sube: 6.2, baja: 4.1, ans: -1.4 },
          { t0: -1.8, sube: 4.5, baja: 3.2, ans: -0.5 },
          { t0: -4.2, sube: 7.5, baja: 2.8, ans: 0.5 },
          { t0: -0.9, sube: 3.4, baja: 4.0, ans: -1.5 }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Al amanecer un termómetro marcaba ${U.fmtDecimal(c.t0, 1)} °C. Al mediodía subió ${U.fmtDecimal(c.sube, 1)} °C y por la noche bajó ${U.fmtDecimal(c.baja, 1)} °C. ¿Qué temperatura marca por la noche?`,
          ...U.buildDecimalChoices(c.ans, [-c.ans, roundTo(Math.abs(c.t0) + c.sube - c.baja, 1), roundTo(c.t0 + c.sube + c.baja, 1), roundTo(c.ans + 1, 1)], 1, '°C'),
          explicacion: `${U.fmtDecimal(c.t0, 1)} + ${U.fmtDecimal(c.sube, 1)} − ${U.fmtDecimal(c.baja, 1)} = ${U.fmtDecimal(c.ans, 1)} °C.`,
          etiquetas: ['problema-temperatura', 'decimales-negativos']
        };
      }
    ],

    '3eso': [
      // 1. Rebajas e IVA mediante factores decimales
      () => {
        const cases = [
          { precio: 80, pct: 25, factor: 0.75, ans: 60, tipo: 'descuento', desc: 'rebajado un 25%' },
          { precio: 60, pct: 15, factor: 0.85, ans: 51, tipo: 'descuento', desc: 'rebajado un 15%' },
          { precio: 50, pct: 12, factor: 0.88, ans: 44, tipo: 'descuento', desc: 'rebajado un 12%' },
          { precio: 45, pct: 20, factor: 0.8, ans: 36, tipo: 'descuento', desc: 'rebajado un 20%' },
          { precio: 120, pct: 10, factor: 1.1, ans: 132, tipo: 'iva', desc: 'con un 10% de IVA añadido' },
          { precio: 50, pct: 21, factor: 1.21, ans: 60.5, tipo: 'iva', desc: 'con un 21% de IVA añadido' },
          { precio: 40, pct: 15, factor: 1.15, ans: 46, tipo: 'iva', desc: 'con un 15% de IVA añadido' }
        ];
        const c = U.pick(cases);
        const wrong1 = c.tipo === 'descuento' ? roundTo(c.precio * (c.pct / 100), 2) : roundTo(c.precio - c.precio * (c.pct / 100), 2);
        const wrong2 = c.tipo === 'descuento' ? roundTo(c.precio - c.pct, 2) : roundTo(c.precio + c.pct, 2);
        return {
          enunciado: `Una mochila cuesta ${c.precio} € antes de aplicar el cambio. ¿Cuál será su precio final ${c.desc}?`,
          ...U.buildDecimalChoices(c.ans, [wrong1, wrong2, roundTo(c.ans + 4, 2), roundTo(Math.max(5, c.ans - 5), 2)], 2, '€'),
          explicacion: `Aplicamos el factor decimal ${U.fmtDecimal(c.factor, 2)}: ${c.precio} · ${U.fmtDecimal(c.factor, 2)} = ${U.fmtDecimal(c.ans, 2)} €.`,
          etiquetas: ['problema-porcentajes', 'factores-decimales']
        };
      },

      // 2. Error absoluto y tolerancia en medidas de laboratorio
      () => {
        const cases = [
          { real: 2.5, med: 2.46, ea: 0.04, dec: 2, unit: 'cm', objeto: 'un tornillo' },
          { real: 1.8, med: 1.85, ea: 0.05, dec: 2, unit: 'm', objeto: 'una mesa' },
          { real: 0.75, med: 0.72, ea: 0.03, dec: 2, unit: 'L', objeto: 'una botella' },
          { real: 4.2, med: 4.12, ea: 0.08, dec: 2, unit: 'kg', objeto: 'una pesa' },
          { real: 12.5, med: 12.35, ea: 0.15, dec: 2, unit: 's', objeto: 'un cronómetro' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `La medida real de ${c.objeto} es ${U.fmtDecimal(c.real, 2)} ${c.unit}, pero un instrumento marca ${U.fmtDecimal(c.med, 2)} ${c.unit}. ¿Qué error absoluto se ha cometido?`,
          ...U.buildDecimalChoices(c.ea, [roundTo(c.ea * 10, 2), roundTo(c.ea / 2, 3), roundTo(c.ea + 0.02, 2), -c.ea], 3, c.unit),
          explicacion: `Eₐ = |${U.fmtDecimal(c.real, 2)} − ${U.fmtDecimal(c.med, 2)}| = ${U.fmtDecimal(c.ea, 2)} ${c.unit}.`,
          etiquetas: ['problema-errores', 'medida']
        };
      }
    ],

    '4eso': [
      // 1. Depreciación / evolución anual con factor decimal
      () => {
        const cases = [
          { inicial: 1000, pct: 10, factor: 0.9, ans: 810 },
          { inicial: 500, pct: 20, factor: 0.8, ans: 320 },
          { inicial: 1000, pct: 20, factor: 0.8, ans: 640 },
          { inicial: 200, pct: 10, factor: 0.9, ans: 162 },
          { inicial: 400, pct: 50, factor: 0.5, ans: 100 },
          { inicial: 800, pct: 25, factor: 0.75, ans: 450 }
        ];
        const c = U.pick(cases);
        const lineal = roundTo(c.inicial * (1 - (2 * c.pct) / 100), 2);
        return {
          enunciado: `Un ordenador portátil cuesta ${c.inicial} € y pierde un ${c.pct}% de su valor cada año. ¿Cuánto valdrá al cabo de 2 años?`,
          ...U.buildDecimalChoices(c.ans, [lineal, roundTo(c.inicial * c.factor, 2), roundTo(c.ans + 20, 2), roundTo(c.ans - 20, 2)], 2, '€'),
          explicacion: `Cada año multiplicamos por ${U.fmtDecimal(c.factor, 2)}: ${c.inicial} · (${U.fmtDecimal(c.factor, 2)})² = ${c.inicial} · ${U.fmtDecimal(c.factor * c.factor, 4)} = ${U.fmtDecimal(c.ans, 2)} €.`,
          etiquetas: ['depreciacion', 'factores-decimales']
        };
      },

      // 2. Escalas en mapas y conversión decimal a kilómetros
      () => {
        const cases = [
          { escala: '1 : 50 000', cm: 3.6, km: 1.8, factorKm: 0.5 },
          { escala: '1 : 50 000', cm: 5.4, km: 2.7, factorKm: 0.5 },
          { escala: '1 : 100 000', cm: 4.5, km: 4.5, factorKm: 1 },
          { escala: '1 : 200 000', cm: 2.4, km: 4.8, factorKm: 2 },
          { escala: '1 : 25 000', cm: 6.4, km: 1.6, factorKm: 0.25 },
          { escala: '1 : 500 000', cm: 1.5, km: 7.5, factorKm: 5 }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `En un mapa a escala ${c.escala}, dos pueblos están separados por ${U.fmtDecimal(c.cm, 1)} cm. ¿Cuál es su distancia real en kilómetros?`,
          ...U.buildDecimalChoices(c.km, [roundTo(c.km * 10, 1), roundTo(c.km / 10, 2), roundTo(c.km * 2, 1), roundTo(c.cm, 1)], 2, 'km'),
          explicacion: `En escala ${c.escala}, 1 cm equivale a ${U.fmtDecimal(c.factorKm, 2)} km. Luego ${U.fmtDecimal(c.cm, 1)} · ${U.fmtDecimal(c.factorKm, 2)} = ${U.fmtDecimal(c.km, 2)} km.`,
          etiquetas: ['problema-escalas', 'decimales']
        };
      }
    ],

    '1bach': [
      // 1. Fiabilidad y sucesos independientes en forma decimal
      () => {
        const cases = [
          { p: 0.8, ask: 'encestar ambos lanzamientos', ans: 0.64, dist: [1.6, 0.8, 0.36], exp: 'Sucesos independientes: 0,8 · 0,8 = 0,64.' },
          { p: 0.9, ask: 'encestar ambos lanzamientos', ans: 0.81, dist: [1.8, 0.9, 0.19], exp: 'Sucesos independientes: 0,9 · 0,9 = 0,81.' },
          { p: 0.7, ask: 'fallar ambos lanzamientos', ans: 0.09, dist: [0.49, 0.6, 0.3], exp: 'Probabilidad de fallar 1 tiro: 1 − 0,7 = 0,3. Fallar ambos: 0,3 · 0,3 = 0,09.' },
          { p: 0.8, ask: 'encestar al menos uno de los dos tiros', ans: 0.96, dist: [0.64, 0.04, 0.8], exp: 'Complementario de fallar ambos: 1 − 0,2² = 1 − 0,04 = 0,96.' },
          { p: 0.9, ask: 'encestar al menos uno de los dos tiros', ans: 0.99, dist: [0.81, 0.01, 0.9], exp: 'Complementario de fallar ambos: 1 − 0,1² = 1 − 0,01 = 0,99.' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Una jugadora de baloncesto tiene una probabilidad de ${U.fmtDecimal(c.p, 1)} de encestar cada tiro libre de forma independiente. Si lanza 2 tiros, ¿cuál es la probabilidad de ${c.ask}?`,
          ...U.buildDecimalChoices(c.ans, c.dist, 2),
          explicacion: c.exp,
          etiquetas: ['problema-probabilidad', 'decimales']
        };
      },

      // 2. Media ponderada con pesos decimales
      () => {
        const cases = [
          { n1: 7, p1: 0.4, n2: 8.5, p2: 0.6, ans: 7.9 },
          { n1: 6, p1: 0.3, n2: 8, p2: 0.7, ans: 7.4 },
          { n1: 8, p1: 0.4, n2: 6.5, p2: 0.6, ans: 7.1 },
          { n1: 9, p1: 0.2, n2: 7, p2: 0.8, ans: 7.4 },
          { n1: 5.5, p1: 0.4, n2: 8, p2: 0.6, ans: 7 }
        ];
        const c = U.pick(cases);
        const simple = roundTo((c.n1 + c.n2) / 2, 2);
        const swapped = roundTo(c.n1 * c.p2 + c.n2 * c.p1, 2);
        return {
          enunciado: `La nota final de una asignatura se calcula con un peso de ${U.fmtDecimal(c.p1, 1)} para prácticas y ${U.fmtDecimal(c.p2, 1)} para el examen. Si obtienes ${U.fmtDecimal(c.n1, 1)} en prácticas y ${U.fmtDecimal(c.n2, 1)} en el examen, ¿cuál es tu nota final?`,
          ...U.buildDecimalChoices(c.ans, [simple, swapped, roundTo(c.ans + 0.3, 2), roundTo(c.ans - 0.3, 2)], 2),
          explicacion: `Nota = ${U.fmtDecimal(c.n1, 1)}·${U.fmtDecimal(c.p1, 1)} + ${U.fmtDecimal(c.n2, 1)}·${U.fmtDecimal(c.p2, 1)} = ${U.fmtDecimal(roundTo(c.n1 * c.p1, 2), 2)} + ${U.fmtDecimal(roundTo(c.n2 * c.p2, 2), 2)} = ${U.fmtDecimal(c.ans, 2)}.`,
          etiquetas: ['media-ponderada', 'decimales']
        };
      }
    ],

    '2bach': [
      // 1. Intervalo de confianza y error máximo admisible con decimales
      () => {
        const cases = [
          { media: 12.4, err: 0.35, low: 12.05, high: 12.75, dec: 2, unit: '' },
          { media: 0.6, err: 0.04, low: 0.56, high: 0.64, dec: 2, unit: '' },
          { media: 8.5, err: 0.25, low: 8.25, high: 8.75, dec: 2, unit: '' },
          { media: 24.8, err: 0.4, low: 24.4, high: 25.2, dec: 1, unit: '' },
          { media: 0.72, err: 0.05, low: 0.67, high: 0.77, dec: 2, unit: '' }
        ];
        const c = U.pick(cases);
        const correct = `(${U.fmtDecimal(c.low, c.dec)}; ${U.fmtDecimal(c.high, c.dec)})`;
        return {
          enunciado: `En un estudio estadístico se obtiene una estimación puntual de ${U.fmtDecimal(c.media, c.dec)} con un error máximo admisible E = ${U.fmtDecimal(c.err, c.dec)}. ¿Cuál es el intervalo de confianza?`,
          ...U.buildChoices(correct, [
            `(${U.fmtDecimal(roundTo(c.media - c.err * 2, c.dec), c.dec)}; ${U.fmtDecimal(roundTo(c.media + c.err * 2, c.dec), c.dec)})`,
            `(${U.fmtDecimal(roundTo(c.media - c.err / 2, c.dec + 1), c.dec + 1)}; ${U.fmtDecimal(roundTo(c.media + c.err / 2, c.dec + 1), c.dec + 1)})`,
            `(${U.fmtDecimal(c.media, c.dec)}; ${U.fmtDecimal(c.high, c.dec)})`
          ]),
          explicacion: `IC = (estimación − E; estimación + E) = (${U.fmtDecimal(c.media, c.dec)} − ${U.fmtDecimal(c.err, c.dec)}; ${U.fmtDecimal(c.media, c.dec)} + ${U.fmtDecimal(c.err, c.dec)}) = ${correct}.`,
          etiquetas: ['intervalo-confianza', 'inferencia-decimal']
        };
      },

      // 2. Teorema de la Probabilidad Total con decimales
      () => {
        const cases = [
          { pA: 0.6, dA: 0.05, pB: 0.4, dB: 0.1, ans: 0.07, dec: 2 },
          { pA: 0.7, dA: 0.02, pB: 0.3, dB: 0.04, ans: 0.026, dec: 3 },
          { pA: 0.5, dA: 0.04, pB: 0.5, dB: 0.08, ans: 0.06, dec: 2 },
          { pA: 0.8, dA: 0.05, pB: 0.2, dB: 0.1, ans: 0.06, dec: 2 },
          { pA: 0.4, dA: 0.05, pB: 0.6, dB: 0.05, ans: 0.05, dec: 2 }
        ];
        const c = U.pick(cases);
        const prodA = roundTo(c.pA * c.dA, 4);
        const prodB = roundTo(c.pB * c.dB, 4);
        return {
          enunciado: `En una fábrica, el turno A produce el ${Math.round(c.pA * 100)}% de las piezas (probabilidad de defecto ${U.fmtDecimal(c.dA, 2)}) y el turno B el ${Math.round(c.pB * 100)}% (probabilidad de defecto ${U.fmtDecimal(c.dB, 2)}). ¿Cuál es la probabilidad total de elegir una pieza defectuosa?`,
          ...U.buildDecimalChoices(c.ans, [roundTo(c.dA + c.dB, 2), roundTo((c.dA + c.dB) / 2, 3), prodA, roundTo(c.ans + 0.02, c.dec)], c.dec),
          explicacion: `P(D) = ${U.fmtDecimal(c.pA, 1)}·${U.fmtDecimal(c.dA, 2)} + ${U.fmtDecimal(c.pB, 1)}·${U.fmtDecimal(c.dB, 2)} = ${U.fmtDecimal(prodA, 3)} + ${U.fmtDecimal(prodB, 3)} = ${U.fmtDecimal(c.ans, c.dec)}.`,
          etiquetas: ['probabilidad-total', 'decimales']
        };
      }
    ]
  };

  NS.generators.decimales = { operacion: op, problema: prob };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NS.generators.decimales;
  }
})(typeof window !== 'undefined' ? window : globalThis);
