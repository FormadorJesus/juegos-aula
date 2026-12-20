/**
 * engine/generators/potencias.js
 * Generadores de operaciones y problemas de Potencias y Raíces (1.º ESO – 2.º Bachillerato).
 * Diseñados con rigor curricular por curso y números ágiles para cálculo mental rápido.
 */
(function (root) {
  'use strict';

  const NS = (root.BancoMatematicas = root.BancoMatematicas || {});
  const U = NS.utils || (typeof require === 'function' ? require('../utils') : null);
  NS.generators = NS.generators || {};

  const op = {
    '1eso': [
      // 1. Valor de potencia sencilla (incluye signo/paréntesis y exponente 0 ó 1)
      () => {
        if (Math.random() < 0.22) {
          const base = U.pick([2, 3, 5, 7, 9, 10]);
          const isZero = Math.random() < 0.6;
          const exp = isZero ? 0 : 1;
          const ans = isZero ? 1 : base;
          return {
            enunciado: `Calcula: ${base}${U.sup(exp)}`,
            ...U.buildNumericChoices(ans, [isZero ? 0 : 1, isZero ? base : 0, base + 1, isZero ? -1 : base * base]),
            explicacion: isZero
              ? `Cualquier número distinto de cero elevado a 0 vale 1: ${base}⁰ = 1.`
              : `Cualquier número elevado a 1 es él mismo: ${base}¹ = ${base}.`,
            etiquetas: ['propiedades-potencias', 'exponente-cero']
          };
        }
        const base = U.pick([-3, -2, 2, 3, 4, 5]);
        const exp = Math.abs(base) >= 4 ? U.randInt(2, 3) : U.randInt(2, 4);
        const withParens = base < 0 ? Math.random() < 0.6 : true;
        const ans = withParens ? Math.pow(base, exp) : -Math.pow(Math.abs(base), exp);
        const expr = base < 0
          ? (withParens ? `(${U.fmtNum(base)})${U.sup(exp)}` : `−${Math.abs(base)}${U.sup(exp)}`)
          : `${base}${U.sup(exp)}`;
        return {
          enunciado: `Calcula la potencia: ${expr}`,
          ...U.buildNumericChoices(ans, [-ans, base * exp, Math.pow(Math.abs(base), exp - 1), ans + Math.abs(base)]),
          explicacion: withParens
            ? `Multiplicamos ${U.fmtNum(base)} por sí mismo ${exp} veces: ${expr} = ${U.fmtNum(ans)}.`
            : `Sin paréntesis, el exponente solo afecta al ${Math.abs(base)}: −(${Math.abs(base)}${U.sup(exp)}) = ${U.fmtNum(ans)}.`,
          etiquetas: ['calculo-potencias', 'signo-potencia']
        };
      },

      // 2. Producto y cociente de potencias con igual base
      () => {
        const base = U.pick([2, 3, 5, 7]);
        const a = U.randInt(2, 6);
        const b = U.randInt(1, 4);
        const isMul = Math.random() < 0.55;
        const aUse = isMul ? a : a + b;
        const resExp = isMul ? aUse + b : aUse - b;
        const bExpr = b === 1 ? `${base}` : `${base}${U.sup(b)}`;
        const correct = `${base}${U.sup(resExp)}`;
        return {
          enunciado: `Expresa como una sola potencia: ${base}${U.sup(aUse)} ${isMul ? '·' : ':'} ${bExpr}`,
          ...U.buildChoices(correct, [
            `${base}${U.sup(isMul ? aUse * b : Math.max(1, Math.floor(aUse / Math.max(1, b))))}`,
            `${isMul ? base * base : 1}${U.sup(resExp)}`,
            `${base}${U.sup(isMul ? Math.abs(aUse - b) : aUse + b)}`,
            `${base}${U.sup(resExp + 1)}`
          ]),
          explicacion: isMul
            ? `Igual base en producto ⇒ sumamos exponentes: ${aUse} + ${b} = ${resExp} ⇒ ${correct}.`
            : `Igual base en cociente ⇒ restamos exponentes: ${aUse} − ${b} = ${resExp} ⇒ ${correct}.`,
          etiquetas: ['propiedades-potencias', 'misma-base']
        };
      },

      // 3. Potencia de una potencia y potencias con igual exponente
      () => {
        if (Math.random() < 0.55) {
          const base = U.pick([2, 3, 5, 7]);
          const a = U.randInt(2, 4);
          const b = U.randInt(2, 4);
          const resExp = a * b;
          const correct = `${base}${U.sup(resExp)}`;
          return {
            enunciado: `Reduce a una sola potencia: (${base}${U.sup(a)})${U.sup(b)}`,
            ...U.buildChoices(correct, [
              `${base}${U.sup(a + b)}`,
              `${base * b}${U.sup(a)}`,
              `${base}${U.sup(Math.pow(a, b))}`,
              `${base}${U.sup(resExp + 1)}`,
              `${base}${U.sup(resExp + 2)}`,
              `${base}${U.sup(Math.max(1, resExp - 1))}`
            ]),
            explicacion: `En la potencia de una potencia se multiplican los exponentes: ${a} · ${b} = ${resExp} ⇒ ${correct}.`,
            etiquetas: ['propiedades-potencias', 'potencia-de-potencia']
          };
        }
        const pairs = [
          { a: 2, b: 5, op: '·', res: 10 },
          { a: 2, b: 3, op: '·', res: 6 },
          { a: 3, b: 5, op: '·', res: 15 },
          { a: 6, b: 2, op: ':', res: 3 },
          { a: 10, b: 5, op: ':', res: 2 },
          { a: 12, b: 4, op: ':', res: 3 }
        ];
        const p = U.pick(pairs);
        const e = U.randInt(2, 5);
        const correct = `${p.res}${U.sup(e)}`;
        return {
          enunciado: `Expresa como una sola potencia: ${p.a}${U.sup(e)} ${p.op} ${p.b}${U.sup(e)}`,
          ...U.buildChoices(correct, [
            `${p.res}${U.sup(e * 2)}`,
            `${p.a + p.b}${U.sup(e)}`,
            `${p.res}${U.sup(e + 1)}`,
            `${p.res}`
          ]),
          explicacion: `Con igual exponente operamos las bases y mantenemos el exponente: (${p.a} ${p.op} ${p.b})${U.sup(e)} = ${correct}.`,
          etiquetas: ['propiedades-potencias', 'mismo-exponente']
        };
      },

      // 4. Raíces cuadradas exactas y propiedad √(a · b) = √a · √b
      () => {
        if (Math.random() < 0.5) {
          const r = U.pick([4, 5, 6, 7, 8, 9, 10, 11, 12]);
          const n = r * r;
          return {
            enunciado: `Calcula la raíz cuadrada exacta: √${n}`,
            ...U.buildNumericChoices(r, [Math.round(n / 2), r + 1, r - 1, r + 2]),
            explicacion: `Como ${r}² = ${n}, se cumple √${n} = ${r}.`,
            etiquetas: ['raices-exactas']
          };
        }
        const pairs = [
          [4, 9], [4, 25], [9, 16], [9, 25], [4, 16], [16, 25], [4, 36]
        ];
        const [a, b] = U.pick(pairs);
        const ra = Math.round(Math.sqrt(a));
        const rb = Math.round(Math.sqrt(b));
        const ans = ra * rb;
        return {
          enunciado: `Calcula usando la propiedad del producto de raíces: √(${a} · ${b})`,
          ...U.buildNumericChoices(ans, [ra + rb, a + b, ans + ra, Math.max(1, ans - 2)]),
          explicacion: `Separamos la raíz del producto: √(${a} · ${b}) = √${a} · √${b} = ${ra} · ${rb} = ${ans}.`,
          etiquetas: ['propiedades-raices', 'producto-raices']
        };
      }
    ],

    '2eso': [
      // 1. Potencia de exponente negativo (entero y fracción)
      () => {
        if (Math.random() < 0.35) {
          const pairs = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5]];
          const [n, d] = U.pick(pairs);
          const isSq = Math.random() < 0.45;
          const res = isSq ? U.simplifyFraction(d * d, n * n) : U.simplifyFraction(d, n);
          const exp = isSq ? -2 : -1;
          return {
            enunciado: `Calcula: (${n}/${d})${U.sup(exp)}`,
            ...U.buildFractionChoices(res, [
              isSq ? { n: n * n, d: d * d } : { n: -n, d },
              { n: -res.n, d: res.d },
              { n: d, d: n * (isSq ? 2 : 1) }
            ]),
            explicacion: `El exponente negativo invierte la fracción: (${n}/${d})${U.sup(exp)} = (${d}/${n})${U.sup(-exp)} = ${U.fmtFrac(res)}.`,
            etiquetas: ['propiedades-potencias', 'exponente-negativo']
          };
        }
        const base = U.pick([2, 3, 4, 5]);
        const exp = base >= 4 ? U.randInt(1, 2) : U.randInt(1, 3);
        const res = U.simplifyFraction(1, Math.pow(base, exp));
        return {
          enunciado: `Calcula el valor exacto: ${base}${U.sup(-exp)}`,
          ...U.buildFractionChoices(res, [
            { n: -Math.pow(base, exp), d: 1 },
            { n: -1, d: Math.pow(base, exp) },
            { n: 1, d: base * exp }
          ]),
          explicacion: `Un exponente negativo invierte la base: ${base}${U.sup(-exp)} = 1 / ${base}${U.sup(exp)} = ${U.fmtFrac(res)}.`,
          etiquetas: ['propiedades-potencias', 'exponente-negativo']
        };
      },

      // 2. Cambio de base y propiedades combinadas
      () => {
        if (Math.random() < 0.5) {
          const pairs = [
            { b1: 4, p: 2, k1: 2 },
            { b1: 8, p: 2, k1: 3 },
            { b1: 9, p: 3, k1: 2 },
            { b1: 25, p: 5, k1: 2 }
          ];
          const cfg = U.pick(pairs);
          const e1 = U.randInt(2, 3);
          const e2 = U.randInt(2, 4);
          const resExp = cfg.k1 * e1 + e2;
          const correct = `${cfg.p}${U.sup(resExp)}`;
          return {
            enunciado: `Reduce a potencia de base ${cfg.p}: ${cfg.b1}${U.sup(e1)} · ${cfg.p}${U.sup(e2)}`,
            ...U.buildChoices(correct, [
              `${cfg.p}${U.sup(e1 + e2)}`,
              `${cfg.p}${U.sup(cfg.k1 * e1 * e2)}`,
              `${cfg.p}${U.sup(resExp - 1)}`,
              `${cfg.b1}${U.sup(e1 + e2)}`
            ]),
            explicacion: `Como ${cfg.b1} = ${cfg.p}${U.sup(cfg.k1)}, tenemos (${cfg.p}${U.sup(cfg.k1)})${U.sup(e1)} · ${cfg.p}${U.sup(e2)} = ${cfg.p}${U.sup(cfg.k1 * e1)} · ${cfg.p}${U.sup(e2)} = ${correct}.`,
            etiquetas: ['propiedades-potencias', 'cambio-de-base']
          };
        }
        const base = U.pick([2, 3, 5]);
        const a = U.randInt(2, 4);
        const b = U.randInt(2, 3);
        const c = U.randInt(1, Math.min(4, a * b - 1));
        const resExp = a * b - c;
        const correct = `${base}${U.sup(resExp)}`;
        return {
          enunciado: `Simplifica aplicando propiedades: (${base}${U.sup(a)})${U.sup(b)} : ${base}${U.sup(c)}`,
          ...U.buildChoices(correct, [
            `${base}${U.sup(a + b - c)}`,
            `${base}${U.sup(a * b + c)}`,
            `${base}${U.sup(resExp + 1)}`,
            `${base}${U.sup(resExp + 2)}`,
            `${base}${U.sup(resExp + 3)}`
          ]),
          explicacion: `Primero multiplicamos exponentes (${a}·${b} = ${a * b}) y luego restamos ${c}: ${a * b} − ${c} = ${resExp} ⇒ ${correct}.`,
          etiquetas: ['propiedades-potencias']
        };
      },

      // 3. Producto y cociente de raíces cuadradas que dan exacto
      () => {
        const cases = [
          { expr: '√2 · √8', ans: 4, exp: '√2 · √8 = √(2 · 8) = √16 = 4' },
          { expr: '√3 · √12', ans: 6, exp: '√3 · √12 = √36 = 6' },
          { expr: '√2 · √18', ans: 6, exp: '√2 · √18 = √36 = 6' },
          { expr: '√5 · √20', ans: 10, exp: '√5 · √20 = √100 = 10' },
          { expr: '√3 · √27', ans: 9, exp: '√3 · √27 = √81 = 9' },
          { expr: '√50 : √2', ans: 5, exp: '√50 : √2 = √(50 : 2) = √25 = 5' },
          { expr: '√72 : √2', ans: 6, exp: '√72 : √2 = √36 = 6' },
          { expr: '√48 : √3', ans: 4, exp: '√48 : √3 = √16 = 4' },
          { expr: '√27 : √3', ans: 3, exp: '√27 : √3 = √9 = 3' },
          { expr: '√75 : √3', ans: 5, exp: '√75 : √3 = √25 = 5' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula aplicando propiedades de raíces: ${c.expr}`,
          ...U.buildNumericChoices(c.ans, [c.ans * c.ans, c.ans + 2, Math.max(1, c.ans - 1), c.ans * 2]),
          explicacion: `Agrupamos bajo una misma raíz: ${c.exp}.`,
          etiquetas: ['propiedades-raices', 'producto-cociente-raices']
        };
      },

      // 4. Raíces cúbicas exactas y potencia de una raíz
      () => {
        const cases = [
          { expr: '∛8', ans: 2, exp: '2³ = 8 ⇒ ∛8 = 2' },
          { expr: '∛27', ans: 3, exp: '3³ = 27 ⇒ ∛27 = 3' },
          { expr: '∛64', ans: 4, exp: '4³ = 64 ⇒ ∛64 = 4' },
          { expr: '∛(−8)', ans: -2, exp: '(−2)³ = −8 ⇒ ∛(−8) = −2' },
          { expr: '∛(−27)', ans: -3, exp: '(−3)³ = −27 ⇒ ∛(−27) = −3' },
          { expr: '(√7)²', ans: 7, exp: 'La potencia al cuadrado cancela la raíz cuadrada: (√7)² = 7' },
          { expr: '(√3)⁴', ans: 9, exp: '(√3)⁴ = ((√3)²)² = 3² = 9' },
          { expr: '(√5)⁴', ans: 25, exp: '(√5)⁴ = 5² = 25' },
          { expr: '(∛6)³', ans: 6, exp: 'El cubo cancela la raíz cúbica: (∛6)³ = 6' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula mentalmente: ${c.expr}`,
          ...U.buildNumericChoices(c.ans, [-c.ans, c.ans + 2, c.ans * 2, c.ans - 1]),
          explicacion: `${c.exp}.`,
          etiquetas: ['propiedades-raices', 'raices-cubicas']
        };
      }
    ],

    '3eso': [
      // 1. Propiedades de potencias con exponentes enteros (positivos y negativos)
      () => {
        const base = U.pick([2, 3, 5]);
        const a = U.randInt(2, 6);
        const b = U.randInt(-4, -1);
        const isMul = Math.random() < 0.55;
        const resExp = isMul ? a + b : a - b;
        const correct = `${base}${U.sup(resExp)}`;
        return {
          enunciado: `Reduce a una sola potencia: ${base}${U.sup(a)} ${isMul ? '·' : ':'} ${base}${U.sup(b)}`,
          ...U.buildChoices(correct, [
            `${base}${U.sup(isMul ? a - b : a + b)}`,
            `${base}${U.sup(a * b)}`,
            `${base}${U.sup(-resExp)}`,
            `${base}${U.sup(resExp + 1)}`
          ]),
          explicacion: isMul
            ? `Sumamos exponentes: ${a} + (${U.fmtNum(b)}) = ${U.fmtNum(resExp)} ⇒ ${correct}.`
            : `Restamos exponentes: ${a} − (${U.fmtNum(b)}) = ${a} + ${Math.abs(b)} = ${U.fmtNum(resExp)} ⇒ ${correct}.`,
          etiquetas: ['propiedades-potencias', 'exponentes-enteros']
        };
      },

      // 2. Potencia de exponente fraccionario (relación potencia-raíz)
      () => {
        const cases = [
          { base: 8, num: 2, den: 3, ans: 4 },
          { base: 16, num: 3, den: 4, ans: 8 },
          { base: 27, num: 2, den: 3, ans: 9 },
          { base: 9, num: 3, den: 2, ans: 27 },
          { base: 32, num: 2, den: 5, ans: 4 },
          { base: 25, num: 3, den: 2, ans: 125 },
          { base: 16, num: 1, den: 2, ans: 4 },
          { base: 27, num: 1, den: 3, ans: 3 }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula el valor exacto: ${c.base}^(${c.num}/${c.den})`,
          ...U.buildNumericChoices(c.ans, [Math.round(c.base * c.num / c.den), c.ans * 2, Math.max(1, Math.round(c.base / c.den)), c.ans + c.den]),
          explicacion: `El denominador indica el índice de la raíz: (${c.den === 2 ? '√' : c.den + '√'}${c.base})${U.sup(c.num)} = ${Math.round(Math.pow(c.base, 1 / c.den))}${U.sup(c.num)} = ${c.ans}.`,
          etiquetas: ['exponente-fraccionario', 'propiedades-raices']
        };
      },

      // 3. Extracción de factores y suma de radicales semejantes
      () => {
        if (Math.random() < 0.5) {
          const cases = [
            { rad: '√12', ans: '2√3', dist: ['3√2', '4√3', '2√6'], exp: '√12 = √(4·3) = 2√3' },
            { rad: '√18', ans: '3√2', dist: ['2√3', '9√2', '3√6'], exp: '√18 = √(9·2) = 3√2' },
            { rad: '√20', ans: '2√5', dist: ['4√5', '5√2', '2√10'], exp: '√20 = √(4·5) = 2√5' },
            { rad: '√27', ans: '3√3', dist: ['9√3', '3√9', '2√3'], exp: '√27 = √(9·3) = 3√3' },
            { rad: '√32', ans: '4√2', dist: ['2√8', '8√2', '4√4'], exp: '√32 = √(16·2) = 4√2' },
            { rad: '√45', ans: '3√5', dist: ['5√3', '9√5', '3√15'], exp: '√45 = √(9·5) = 3√5' },
            { rad: '√50', ans: '5√2', dist: ['2√5', '25√2', '5√5'], exp: '√50 = √(25·2) = 5√2' },
            { rad: '√75', ans: '5√3', dist: ['3√5', '25√3', '5√5'], exp: '√75 = √(25·3) = 5√3' },
            { rad: '∛16', ans: '2∛2', dist: ['4∛2', '2√2', '8∛2'], exp: '∛16 = ∛(8·2) = 2∛2' }
          ];
          const c = U.pick(cases);
          return {
            enunciado: `Extrae factores y simplifica el radical: ${c.rad}`,
            ...U.buildChoices(c.ans, c.dist),
            explicacion: `Descomponemos en un cuadrado/cubo perfecto: ${c.exp}.`,
            etiquetas: ['propiedades-raices', 'extraccion-factores']
          };
        }
        const sums = [
          { expr: '√8 + √2', ans: '3√2', dist: ['√10', '2√2', '4√2'], exp: '√8 = 2√2 ⇒ 2√2 + √2 = 3√2' },
          { expr: '√12 + √3', ans: '3√3', dist: ['√15', '2√3', '4√3'], exp: '√12 = 2√3 ⇒ 2√3 + √3 = 3√3' },
          { expr: '√18 − √2', ans: '2√2', dist: ['√16', '3√2', '4'], exp: '√18 = 3√2 ⇒ 3√2 − √2 = 2√2' },
          { expr: '√27 − √3', ans: '2√3', dist: ['√24', '3√3', '4√3'], exp: '√27 = 3√3 ⇒ 3√3 − √3 = 2√3' },
          { expr: '√20 + √5', ans: '3√5', dist: ['√25', '5', '2√5'], exp: '√20 = 2√5 ⇒ 2√5 + √5 = 3√5' },
          { expr: '√50 − √8', ans: '3√2', dist: ['√42', '4√2', '2√2'], exp: '√50 = 5√2 y √8 = 2√2 ⇒ 5√2 − 2√2 = 3√2' }
        ];
        const s = U.pick(sums);
        return {
          enunciado: `Opera y simplifica: ${s.expr}`,
          ...U.buildChoices(s.ans, s.dist),
          explicacion: `Extraemos factores para obtener radicales semejantes: ${s.exp}.`,
          etiquetas: ['propiedades-raices', 'suma-radicales']
        };
      },

      // 4. Raíz de una raíz y notación científica ágil
      () => {
        if (Math.random() < 0.55) {
          const cases = [
            { expr: '√(√16)', ans: '2', dist: ['4', '8', '1'], exp: '√(√16) = ⁴√16 = 2' },
            { expr: '√(√81)', ans: '3', dist: ['9', '27', '6'], exp: '√(√81) = ⁴√81 = 3' },
            { expr: '√(∛64)', ans: '2', dist: ['4', '8', '3'], exp: '√(∛64) = ⁶√64 = 2' },
            { expr: '⁴√(3²)', ans: '√3', dist: ['3', '3√3', '⁴√3'], exp: 'Dividimos índice y exponente por 2: ⁴√(3²) = √3' },
            { expr: '⁶√(2³)', ans: '√2', dist: ['2', '∛2', '2√2'], exp: 'Dividimos índice y exponente por 3: ⁶√(2³) = √2' },
            { expr: '⁶√(5²)', ans: '∛5', dist: ['√5', '5', '5√5'], exp: 'Dividimos índice y exponente por 2: ⁶√(5²) = ∛5' }
          ];
          const c = U.pick(cases);
          return {
            enunciado: `Simplifica aplicando propiedades de radicales: ${c.expr}`,
            ...U.buildChoices(c.ans, c.dist),
            explicacion: `${c.exp}.`,
            etiquetas: ['propiedades-raices', 'raiz-de-raiz']
          };
        }
        const a = U.pick([2, 3, 4]);
        const b = U.pick([2, 3]);
        const e1 = U.randInt(3, 6);
        const e2 = U.randInt(-3, 4);
        const coef = a * b;
        let finalCoef = coef;
        let finalExp = e1 + e2;
        if (finalCoef >= 10) {
          finalCoef = Number((finalCoef / 10).toFixed(1));
          finalExp += 1;
        }
        const correct = `${U.fmtDecimal(finalCoef, 1)} · 10${U.sup(finalExp)}`;
        return {
          enunciado: `Calcula en notación científica: (${a} · 10${U.sup(e1)}) · (${b} · 10${U.sup(e2)})`,
          ...U.buildChoices(correct, [
            `${U.fmtDecimal(finalCoef, 1)} · 10${U.sup(finalExp - 1)}`,
            `${U.fmtDecimal(finalCoef, 1)} · 10${U.sup(e1 * e2)}`,
            `${U.fmtDecimal(a + b, 1)} · 10${U.sup(finalExp)}`,
            `${U.fmtDecimal(finalCoef, 1)} · 10${U.sup(finalExp + 1)}`,
            `${U.fmtDecimal(finalCoef, 1)} · 10${U.sup(finalExp + 2)}`,
            `${U.fmtDecimal(finalCoef, 1)} · 10${U.sup(finalExp - 2)}`
          ]),
          explicacion: `Mantisas: ${a}·${b} = ${coef}. Exponentes: ${e1} + ${U.fmtParen(e2)} = ${e1 + e2} ⇒ ${correct}.`,
          etiquetas: ['notacion-cientifica', 'propiedades-potencias']
        };
      }
    ],

    '4eso': [
      // 1. Propiedades de potencias con exponentes negativos y fraccionarios
      () => {
        const cases = [
          { expr: '16^(−1/2)', frac: { n: 1, d: 4 }, dist: [{ n: -4, d: 1 }, { n: -1, d: 4 }, { n: 1, d: 8 }], exp: '16^(−1/2) = 1/√16 = 1/4' },
          { expr: '25^(−1/2)', frac: { n: 1, d: 5 }, dist: [{ n: -5, d: 1 }, { n: -1, d: 5 }, { n: 1, d: 25 }], exp: '25^(−1/2) = 1/√25 = 1/5' },
          { expr: '8^(−1/3)', frac: { n: 1, d: 2 }, dist: [{ n: -2, d: 1 }, { n: 1, d: 4 }, { n: -1, d: 2 }], exp: '8^(−1/3) = 1/∛8 = 1/2' },
          { expr: '27^(−1/3)', frac: { n: 1, d: 3 }, dist: [{ n: -3, d: 1 }, { n: 1, d: 9 }, { n: -1, d: 3 }], exp: '27^(−1/3) = 1/∛27 = 1/3' },
          { expr: '8^(−2/3)', frac: { n: 1, d: 4 }, dist: [{ n: -4, d: 1 }, { n: 1, d: 2 }, { n: 4, d: 1 }], exp: '8^(−2/3) = 1/(∛8)² = 1/4' },
          { expr: '4³ · 2⁻⁵', frac: { n: 2, d: 1 }, dist: [{ n: 4, d: 1 }, { n: 1, d: 2 }, { n: 8, d: 1 }], exp: '4³ · 2⁻⁵ = 2⁶ · 2⁻⁵ = 2¹ = 2' },
          { expr: '9² · 3⁻⁵', frac: { n: 1, d: 3 }, dist: [{ n: 3, d: 1 }, { n: 1, d: 9 }, { n: -3, d: 1 }], exp: '9² · 3⁻⁵ = 3⁴ · 3⁻⁵ = 3⁻¹ = 1/3' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula el valor exacto: ${c.expr}`,
          ...U.buildFractionChoices(c.frac, c.dist),
          explicacion: `${c.exp}.`,
          etiquetas: ['propiedades-potencias', 'exponente-negativo-fraccionario']
        };
      },

      // 2. Producto/cociente de radicales y simplificación de índices
      () => {
        const cases = [
          { expr: '∛2 · ∛4', ans: '2', dist: ['∛6', '4', '2√2'], exp: '∛2 · ∛4 = ∛8 = 2' },
          { expr: '∛3 · ∛9', ans: '3', dist: ['∛12', '9', '3√3'], exp: '∛3 · ∛9 = ∛27 = 3' },
          { expr: '√2 · ⁴√4', ans: '2', dist: ['√8', '⁴√8', '2√2'], exp: '⁴√4 = ⁴√(2²) = √2 ⇒ √2 · √2 = 2' },
          { expr: '√3 · ⁴√9', ans: '3', dist: ['√27', '3√3', '9'], exp: '⁴√9 = ⁴√(3²) = √3 ⇒ √3 · √3 = 3' },
          { expr: '√(2³ · 2⁵)', ans: '16', dist: ['8', '32', '64'], exp: '√(2⁸) = 2⁴ = 16' },
          { expr: '∛(3⁴ · 3²)', ans: '9', dist: ['3', '27', '6'], exp: '∛(3⁶) = 3² = 9' },
          { expr: '⁴√(5⁸)', ans: '25', dist: ['5', '10', '125'], exp: '⁴√(5⁸) = 5^(8/4) = 5² = 25' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Simplifica aplicando propiedades de radicales: ${c.expr}`,
          ...U.buildChoices(c.ans, c.dist),
          explicacion: `${c.exp}.`,
          etiquetas: ['propiedades-raices', 'radicales-indices']
        };
      },

      // 3. Racionalización rápida (monomio y conjugado inmediato)
      () => {
        const cases = [
          { expr: '6 / √3', ans: '2√3', dist: ['6√3', '3√2', '2'], exp: '(6√3)/3 = 2√3' },
          { expr: '10 / √5', ans: '2√5', dist: ['5√2', '10√5', '2'], exp: '(10√5)/5 = 2√5' },
          { expr: '8 / √2', ans: '4√2', dist: ['2√2', '8√2', '4'], exp: '(8√2)/2 = 4√2' },
          { expr: '1 / (√3 − √2)', ans: '√3 + √2', dist: ['√3 − √2', '(√3 + √2)/5', '1'], exp: 'Multiplicando por el conjugado (√3 + √2): denominador 3 − 2 = 1 ⇒ √3 + √2' },
          { expr: '1 / (√5 − 2)', ans: '√5 + 2', dist: ['√5 − 2', '(√5 + 2)/3', '√5 + 4'], exp: 'Conjugado (√5 + 2): denominador 5 − 4 = 1 ⇒ √5 + 2' },
          { expr: '1 / (√7 + √6)', ans: '√7 − √6', dist: ['√7 + √6', '13', '(√7 − √6)/13'], exp: 'Conjugado (√7 − √6): denominador 7 − 6 = 1 ⇒ √7 − √6' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Racionaliza y simplifica: ${c.expr}`,
          ...U.buildChoices(c.ans, c.dist),
          explicacion: `${c.exp}.`,
          etiquetas: ['propiedades-raices', 'racionalizacion']
        };
      },

      // 4. Logaritmos mediante potencias y raíces
      () => {
        const cases = [
          { b: 2, val: '1/8', ans: -3, exp: '2⁻³ = 1/8' },
          { b: 2, val: '1/16', ans: -4, exp: '2⁻⁴ = 1/16' },
          { b: 3, val: '1/9', ans: -2, exp: '3⁻² = 1/9' },
          { b: 3, val: '81', ans: 4, exp: '3⁴ = 81' },
          { b: 5, val: '125', ans: 3, exp: '5³ = 125' },
          { b: 2, val: '√8', isFrac: true, frac: { n: 3, d: 2 }, exp: '√8 = 2^(3/2)' },
          { b: 3, val: '√3', isFrac: true, frac: { n: 1, d: 2 }, exp: '√3 = 3^(1/2)' },
          { b: 5, val: '∛5', isFrac: true, frac: { n: 1, d: 3 }, exp: '∛5 = 5^(1/3)' },
          { b: 2, val: '1/√2', isFrac: true, frac: { n: -1, d: 2 }, exp: '1/√2 = 2^(−1/2)' }
        ];
        const c = U.pick(cases);
        if (c.isFrac) {
          return {
            enunciado: `Calcula usando potencias y raíces: log_${c.b}(${c.val})`,
            ...U.buildFractionChoices(c.frac, [
              { n: -c.frac.n, d: c.frac.d },
              { n: c.frac.d, d: Math.abs(c.frac.n) || 1 },
              { n: c.frac.n + 1, d: c.frac.d }
            ]),
            explicacion: `Como ${c.exp}, entonces log_${c.b}(${c.val}) = ${U.fmtFrac(c.frac)}.`,
            etiquetas: ['logaritmos-potencias', 'propiedades-raices']
          };
        }
        return {
          enunciado: `Calcula aplicando la definición de potencia: log_${c.b}(${c.val})`,
          ...U.buildNumericChoices(c.ans, [-c.ans, c.ans + 1, c.ans - 1, c.b]),
          explicacion: `Como ${c.exp}, el exponente buscado es ${U.fmtNum(c.ans)}.`,
          etiquetas: ['logaritmos-potencias']
        };
      }
    ],

    '1bach': [
      // 1. Ecuaciones exponenciales rápidas por igualación de bases
      () => {
        const cases = [
          { eq: '2^(2x − 1) = 32', frac: { n: 3, d: 1 }, exp: '32 = 2⁵ ⇒ 2x − 1 = 5 ⇒ x = 3' },
          { eq: '3^(x + 1) = 81', frac: { n: 3, d: 1 }, exp: '81 = 3⁴ ⇒ x + 1 = 4 ⇒ x = 3' },
          { eq: '2^(x − 3) = 1/8', frac: { n: 0, d: 1 }, exp: '1/8 = 2⁻³ ⇒ x − 3 = −3 ⇒ x = 0' },
          { eq: '5^(x − 1) = 125', frac: { n: 4, d: 1 }, exp: '125 = 5³ ⇒ x − 1 = 3 ⇒ x = 4' },
          { eq: '4ˣ = 8', frac: { n: 3, d: 2 }, exp: '(2²)ˣ = 2³ ⇒ 2x = 3 ⇒ x = 3/2' },
          { eq: '9ˣ = 27', frac: { n: 3, d: 2 }, exp: '(3²)ˣ = 3³ ⇒ 2x = 3 ⇒ x = 3/2' },
          { eq: '8ˣ = 4', frac: { n: 2, d: 3 }, exp: '(2³)ˣ = 2² ⇒ 3x = 2 ⇒ x = 2/3' },
          { eq: '2^(x + 2) = √2', frac: { n: -3, d: 2 }, exp: '√2 = 2^(1/2) ⇒ x + 2 = 1/2 ⇒ x = −3/2' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Resuelve la ecuación exponencial: ${c.eq}`,
          ...U.buildFractionChoices(c.frac, [
            { n: -c.frac.n, d: c.frac.d },
            { n: c.frac.d, d: Math.abs(c.frac.n) || 1 },
            { n: c.frac.n + c.frac.d, d: c.frac.d }
          ]),
          explicacion: `${c.exp}.`,
          etiquetas: ['ecuacion-exponencial', 'propiedades-potencias']
        };
      },

      // 2. Radicales anidados y producto de potencias fraccionarias
      () => {
        const cases = [
          { expr: '√(x · √x)', ans: 'x^(3/4)', dist: ['x^(3/2)', 'x^(1/4)', 'x^(1/2)'], exp: '√(x¹ · x^(1/2)) = (x^(3/2))^(1/2) = x^(3/4)' },
          { expr: '∛(x · √x)', ans: 'x^(1/2)', dist: ['x^(3/2)', 'x^(2/3)', 'x^(1/6)'], exp: '(x^(3/2))^(1/3) = x^(3/6) = x^(1/2)' },
          { expr: '√(x³) · ⁴√x', ans: 'x^(7/4)', dist: ['x^(5/4)', 'x^(3/4)', 'x²'], exp: 'x^(3/2) · x^(1/4) = x^(6/4 + 1/4) = x^(7/4)' },
          { expr: 'x^(2/3) : x^(1/6)', ans: 'x^(1/2)', dist: ['x^(1/3)', 'x^(5/6)', 'x^(2/9)'], exp: 'Restamos exponentes: 2/3 − 1/6 = 4/6 − 1/6 = 3/6 = 1/2 ⇒ x^(1/2)' },
          { expr: '(√x)⁶ : x²', ans: 'x', dist: ['x²', 'x⁴', '√x'], exp: '(x^(1/2))⁶ : x² = x³ : x² = x' },
          { expr: '√(2 · √2)', ans: '2^(3/4)', dist: ['2^(3/2)', '2^(1/4)', '√2'], exp: '(2¹ · 2^(1/2))^(1/2) = (2^(3/2))^(1/2) = 2^(3/4)' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Expresa como una única potencia (para x > 0): ${c.expr}`,
          ...U.buildChoices(c.ans, c.dist),
          explicacion: `Convertimos las raíces a exponente fraccionario: ${c.exp}.`,
          etiquetas: ['propiedades-raices', 'radicales-anidados']
        };
      },

      // 3. Propiedades de logaritmos combinadas con potencias y raíces
      () => {
        const cases = [
          { expr: 'log_2(4 · √2)', frac: { n: 5, d: 2 }, exp: '4·√2 = 2² · 2^(1/2) = 2^(5/2) ⇒ resultado 5/2' },
          { expr: 'ln(e³ / √e)', frac: { n: 5, d: 2 }, exp: 'e³ / e^(1/2) = e^(5/2) ⇒ ln = 5/2' },
          { expr: 'log_3(9 · ∛3)', frac: { n: 7, d: 3 }, exp: '9·∛3 = 3² · 3^(1/3) = 3^(7/3) ⇒ resultado 7/3' },
          { expr: 'log(100 · √10)', frac: { n: 5, d: 2 }, exp: '100·√10 = 10² · 10^(1/2) = 10^(5/2) ⇒ resultado 5/2' },
          { expr: '2^(log_2 9)', frac: { n: 9, d: 1 }, exp: 'La exponencial y el logaritmo de igual base son inversos: 2^(log_2 9) = 9' },
          { expr: 'e^(2·ln 3)', frac: { n: 9, d: 1 }, exp: '2·ln 3 = ln(3²) = ln 9 ⇒ e^(ln 9) = 9' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula el valor exacto: ${c.expr}`,
          ...U.buildFractionChoices(c.frac, [
            { n: c.frac.n + 1, d: c.frac.d },
            { n: c.frac.n - 1, d: c.frac.d },
            { n: c.frac.d, d: Math.abs(c.frac.n) || 1 }
          ]),
          explicacion: `${c.exp}.`,
          etiquetas: ['propiedades-potencias', 'logaritmos-raices']
        };
      }
    ],

    '2bach': [
      // 1. Derivada rápida de raíz cuadrada / potencia fraccionaria
      () => {
        const cases = [
          { fn: '√x', x0: 4, frac: { n: 1, d: 4 }, exp: "f'(x) = 1/(2√x) ⇒ f'(4) = 1/(2·2) = 1/4" },
          { fn: '√x', x0: 9, frac: { n: 1, d: 6 }, exp: "f'(x) = 1/(2√x) ⇒ f'(9) = 1/(2·3) = 1/6" },
          { fn: '6√x', x0: 9, frac: { n: 1, d: 1 }, exp: "f'(x) = 3/√x ⇒ f'(9) = 3/3 = 1" },
          { fn: '4√x', x0: 4, frac: { n: 1, d: 1 }, exp: "f'(x) = 2/√x ⇒ f'(4) = 2/2 = 1" },
          { fn: 'x^(3/2)', x0: 4, frac: { n: 3, d: 1 }, exp: "f'(x) = (3/2)√x ⇒ f'(4) = (3/2)·2 = 3" },
          { fn: '1/x', x0: 2, frac: { n: -1, d: 4 }, exp: "f(x) = x⁻¹ ⇒ f'(x) = −1/x² ⇒ f'(2) = −1/4" }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Dada f(x) = ${c.fn}, calcula el valor de su derivada f'(${c.x0}).`,
          ...U.buildFractionChoices(c.frac, [
            { n: -c.frac.n, d: c.frac.d },
            { n: c.frac.n * 2, d: c.frac.d },
            { n: c.frac.n, d: c.frac.d * 2 }
          ]),
          explicacion: `Expresando la raíz como potencia: ${c.exp}.`,
          etiquetas: ['derivada-raiz', 'propiedades-potencias']
        };
      },

      // 2. Límite exponencial número e
      () => {
        const k = U.nonZero(-5, 5);
        const correct = `e${U.sup(k)}`;
        return {
          enunciado: `Calcula el límite (indeterminación 1^∞): lim(x → ∞) (1 + ${U.fmtNum(k)}/x)ˣ`,
          ...U.buildChoices(correct, [`e${U.sup(-k)}`, `${U.fmtNum(k)}e`, '1', `e${U.sup(k + 1)}`]),
          explicacion: `Por el límite notable lim(x→∞)(1 + k/x)ˣ = eᵏ, el resultado es ${correct}.`,
          etiquetas: ['limite-numero-e', 'potencias']
        };
      },

      // 3. Límites rápidos con raíces (infinito o 0/0 por conjugado)
      () => {
        const cases = [
          { expr: 'lim(x → ∞) √(4x² + 5) / x', frac: { n: 2, d: 1 }, exp: '√(4x²) = 2x para x → +∞ ⇒ 2x/x = 2' },
          { expr: 'lim(x → ∞) √(9x² − 1) / (3x)', frac: { n: 1, d: 1 }, exp: '√(9x²) = 3x ⇒ 3x/(3x) = 1' },
          { expr: 'lim(x → ∞) √(16x² + x) / (2x)', frac: { n: 2, d: 1 }, exp: '√(16x²) = 4x ⇒ 4x/(2x) = 2' },
          { expr: 'lim(x → 4) (√x − 2) / (x − 4)', frac: { n: 1, d: 4 }, exp: 'Factorizando x − 4 = (√x − 2)(√x + 2): queda 1/(√x + 2) → 1/4' },
          { expr: 'lim(x → 9) (√x − 3) / (x − 9)', frac: { n: 1, d: 6 }, exp: 'Queda 1/(√x + 3) → 1/6' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Calcula el límite con radicales: ${c.expr}`,
          ...U.buildFractionChoices(c.frac, [
            { n: c.frac.n * 2, d: c.frac.d },
            { n: 0, d: 1 },
            { n: c.frac.d, d: c.frac.n || 1 }
          ]),
          explicacion: `${c.exp}.`,
          etiquetas: ['limites-radicales', 'propiedades-raices']
        };
      },

      // 4. Derivada potencial rápida e integral inmediata de raíz
      () => {
        if (Math.random() < 0.5) {
          const a = U.randInt(2, 4);
          const n = U.randInt(2, 4);
          const x0 = U.pick([1, 2]);
          const ans = a * n * Math.pow(x0, n - 1);
          return {
            enunciado: `Si f(x) = ${a}x${U.sup(n)}, calcula f'(${x0}).`,
            ...U.buildNumericChoices(ans, [a * Math.pow(x0, n), a * (n - 1) * Math.pow(x0, n - 1), n * Math.pow(x0, n - 1), ans + a]),
            explicacion: `f'(x) = ${a * n}x${U.sup(n - 1)} ⇒ f'(${x0}) = ${ans}.`,
            etiquetas: ['derivada-potencial']
          };
        }
        const ints = [
          { expr: '∫₀⁴ √x dx', frac: { n: 16, d: 3 }, exp: 'Primitiva (2/3)x^(3/2): en x = 4 vale (2/3)·8 = 16/3' },
          { expr: '∫₀⁹ √x dx', frac: { n: 18, d: 1 }, exp: 'Primitiva (2/3)x^(3/2): en x = 9 vale (2/3)·27 = 18' },
          { expr: '∫₁⁴ (1 / (2√x)) dx', frac: { n: 1, d: 1 }, exp: 'Primitiva √x: √4 − √1 = 2 − 1 = 1' },
          { expr: '∫₁⁹ (1 / (2√x)) dx', frac: { n: 2, d: 1 }, exp: 'Primitiva √x: √9 − √1 = 3 − 1 = 2' }
        ];
        const it = U.pick(ints);
        return {
          enunciado: `Calcula la integral definida: ${it.expr}`,
          ...U.buildFractionChoices(it.frac, [
            { n: it.frac.n + 1, d: it.frac.d },
            { n: Math.max(1, it.frac.n - 2), d: it.frac.d },
            { n: it.frac.n * 2, d: it.frac.d }
          ]),
          explicacion: `${it.exp}.`,
          etiquetas: ['integrales-raices', 'propiedades-potencias']
        };
      }
    ]
  };

  const prob = {
    '1eso': [
      () => {
        const horas = U.randInt(3, 5);
        const inicial = U.pick([1, 2, 3]);
        const ans = inicial * Math.pow(2, horas);
        return {
          enunciado: `En un laboratorio hay ${inicial} ${inicial === 1 ? 'bacteria' : 'bacterias'} que se duplican cada hora. ¿Cuántas habrá tras ${horas} horas?`,
          ...U.buildNumericChoices(ans, [inicial * 2 * horas, Math.pow(2, horas - 1) * inicial, ans * 2, inicial + Math.pow(2, horas)], 'bacterias'),
          explicacion: `Tras ${horas} horas: ${inicial} · 2${U.sup(horas)} = ${inicial} · ${Math.pow(2, horas)} = ${ans} bacterias.`,
          etiquetas: ['crecimiento-duplicacion', 'potencias']
        };
      },
      () => {
        const lado = U.pick([5, 6, 7, 8, 9, 10, 11, 12]);
        const area = lado * lado;
        return {
          enunciado: `Un patio cuadrado tiene una superficie de ${area} m². ¿Cuántos metros mide cada lado?`,
          ...U.buildNumericChoices(lado, [Math.round(area / 4), lado + 2, lado - 1, Math.round(area / 2)], 'm'),
          explicacion: `El lado es la raíz cuadrada del área: √${area} = ${lado} m.`,
          etiquetas: ['problema-raiz-cuadrada', 'geometria']
        };
      }
    ],

    '2eso': [
      () => {
        const gb = U.pick([2, 4, 8, 16]);
        const expGb = Math.round(Math.log2(gb));
        const totalExp = expGb + 10;
        const correct = `2${U.sup(totalExp)} MB`;
        return {
          enunciado: `Sabiendo que 1 GB = 2¹⁰ MB, expresa la capacidad de una memoria de ${gb} GB en megabytes como potencia de base 2.`,
          ...U.buildChoices(correct, [
            `2${U.sup(totalExp - 1)} MB`,
            `2${U.sup(totalExp + 1)} MB`,
            `2${U.sup(totalExp + 2)} MB`,
            `2${U.sup(expGb * 10)} MB`,
            `2${U.sup(10 - expGb)} MB`
          ]),
          explicacion: `${gb} = 2${U.sup(expGb)}, luego ${gb} GB = 2${U.sup(expGb)} · 2¹⁰ = 2${U.sup(totalExp)} MB.`,
          etiquetas: ['problema-informatica', 'propiedades-potencias']
        };
      },
      () => {
        const arista = U.pick([2, 3, 4, 5]);
        const vol = arista * arista * arista;
        return {
          enunciado: `Un cubo de cristal tiene un volumen de ${vol} cm³. ¿Cuántos centímetros mide su arista?`,
          ...U.buildNumericChoices(arista, [Math.round(vol / 3), arista * arista, arista + 1, arista + 2], 'cm'),
          explicacion: `La arista es la raíz cúbica del volumen: ∛${vol} = ${arista} cm.`,
          etiquetas: ['problema-raiz-cubica', 'volumen']
        };
      }
    ],

    '3eso': [
      () => {
        const capital = U.pick([100, 200, 500, 1000]);
        const tasa = 10;
        const ans = Math.round(capital * 1.21);
        const simple = Math.round(capital * 1.2);
        return {
          enunciado: `Se invierten ${capital} € al ${tasa}% de interés compuesto anual durante 2 años. ¿Cuál será el capital final?`,
          ...U.buildNumericChoices(ans, [simple, Math.round(capital * 1.1), ans + 10, capital + 20], '€'),
          explicacion: `C = ${capital} · 1,1² = ${capital} · 1,21 = ${ans} €.`,
          etiquetas: ['interes-compuesto', 'potencias']
        };
      },
      () => {
        const cases = [
          { area: 18, ans: '3√2 m', dist: ['9 m', '2√3 m', '6√2 m'], exp: 'Lado = √18 = √(9·2) = 3√2 m' },
          { area: 32, ans: '4√2 m', dist: ['16 m', '8√2 m', '2√4 m'], exp: 'Lado = √32 = √(16·2) = 4√2 m' },
          { area: 50, ans: '5√2 m', dist: ['25 m', '2√5 m', '10√2 m'], exp: 'Lado = √50 = √(25·2) = 5√2 m' },
          { area: 27, ans: '3√3 m', dist: ['9 m', '9√3 m', '3√2 m'], exp: 'Lado = √27 = √(9·3) = 3√3 m' }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `Una parcela cuadrada tiene un área exacta de ${c.area} m². Expresa la longitud de su lado como radical simplificado.`,
          ...U.buildChoices(c.ans, c.dist),
          explicacion: `${c.exp}.`,
          etiquetas: ['problema-radicales', 'extraccion-factores']
        };
      }
    ],

    '4eso': [
      () => {
        const n0 = U.pick([80, 160, 320, 400, 640]);
        const periodo = U.pick([5, 6, 10]);
        const ciclos = U.pick([2, 3, 4]);
        const tiempo = periodo * ciclos;
        const ans = Math.round(n0 / Math.pow(2, ciclos));
        return {
          enunciado: `Una muestra de ${n0} g reduce su masa a la mitad cada ${periodo} años. ¿Cuántos gramos quedarán al cabo de ${tiempo} años?`,
          ...U.buildNumericChoices(ans, [Math.round(n0 / ciclos), ans * 2, Math.max(5, Math.round(ans / 2)), n0 - ciclos * periodo], 'g'),
          explicacion: `Pasan ${tiempo}/${periodo} = ${ciclos} periodos: ${n0} · (1/2)${U.sup(ciclos)} = ${n0} / ${Math.pow(2, ciclos)} = ${ans} g.`,
          etiquetas: ['semidesintegracion', 'potencias']
        };
      },
      () => {
        const lado = U.pick([3, 4, 5, 6, 8]);
        const correct = `${lado}√2 cm`;
        return {
          enunciado: `¿Cuál es la longitud exacta de la diagonal de un cuadrado de lado ${lado} cm?`,
          ...U.buildChoices(correct, [`${lado * 2} cm`, `${lado}√3 cm`, `√${lado * 2} cm`, `${lado * lado} cm`]),
          explicacion: `Por Pitágoras: d = √(${lado}² + ${lado}²) = √(2·${lado}²) = ${lado}√2 cm.`,
          etiquetas: ['problema-radicales', 'pitagoras']
        };
      }
    ],

    '1bach': [
      () => {
        const periodo = U.pick([2, 3, 4, 5]);
        const k = U.pick([3, 4, 5]);
        const mult = Math.pow(2, k);
        const ans = periodo * k;
        return {
          enunciado: `Un cultivo duplica su masa cada ${periodo} días según B(t) = B₀ · 2^(t/${periodo}). ¿En cuántos días multiplicará su masa por ${mult}?`,
          ...U.buildNumericChoices(ans, [periodo * mult, Math.round(mult / 2), ans + periodo, ans - periodo], 'días'),
          explicacion: `2^(t/${periodo}) = ${mult} = 2${U.sup(k)} ⇒ t/${periodo} = ${k} ⇒ t = ${ans} días.`,
          etiquetas: ['crecimiento-exponencial', 'propiedades-potencias']
        };
      },
      () => {
        const exp = U.randInt(3, 9);
        const ans = 10 * exp;
        return {
          enunciado: `La intensidad sonora de un concierto es 10${U.sup(exp)} veces la intensidad umbral I₀. Si L = 10 · log(I / I₀), ¿cuántos decibelios mide?`,
          ...U.buildNumericChoices(ans, [exp, exp * exp, ans + 10, Math.pow(10, Math.min(3, exp))], 'dB'),
          explicacion: `Aplicando log(10${U.sup(exp)}) = ${exp}: L = 10 · ${exp} = ${ans} dB.`,
          etiquetas: ['problema-logaritmos', 'potencias-de-10']
        };
      }
    ],

    '2bach': [
      () => {
        const k = U.pick([2, 3, 4]);
        const n0 = U.pick([50, 100, 200]);
        const ans = n0 * k;
        return {
          enunciado: `La población de un cultivo sigue P(t) = ${n0} · e^(${k}t). ¿Cuál es su tasa instantánea de crecimiento en t = 0?`,
          ...U.buildNumericChoices(ans, [n0, k, n0 * k * k, n0 + k], 'ind./h'),
          explicacion: `P'(t) = ${n0}·${k}·e^(${k}t). En t = 0 (e⁰ = 1): P'(0) = ${ans} ind./h.`,
          etiquetas: ['tasa-instantanea', 'derivada-exponencial']
        };
      },
      () => {
        const cases = [
          { coef: 6, h: 9, ans: 1, exp: "v'(h) = 3/√h ⇒ v'(9) = 3/3 = 1" },
          { coef: 8, h: 4, ans: 2, exp: "v'(h) = 4/√h ⇒ v'(4) = 4/2 = 2" },
          { coef: 10, h: 25, ans: 1, exp: "v'(h) = 5/√h ⇒ v'(25) = 5/5 = 1" },
          { coef: 12, h: 9, ans: 2, exp: "v'(h) = 6/√h ⇒ v'(9) = 6/3 = 2" }
        ];
        const c = U.pick(cases);
        return {
          enunciado: `La velocidad de caída de un cuerpo en función de la altura es v(h) = ${c.coef}√h. ¿Cuál es la derivada v'(${c.h})?`,
          ...U.buildNumericChoices(c.ans, [c.ans * 2, c.coef, Math.round(c.coef / 2), c.ans + 2]),
          explicacion: `Derivando √h = h^(1/2): ${c.exp}.`,
          etiquetas: ['problema-derivada-raiz', 'propiedades-raices']
        };
      }
    ]
  };

  NS.generators.potencias = { operacion: op, problema: prob };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NS.generators.potencias;
  }
})(typeof window !== 'undefined' ? window : globalThis);
