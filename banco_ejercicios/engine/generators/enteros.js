/**
 * engine/generators/enteros.js
 * Generadores de operaciones y problemas de Números Enteros (1º ESO – 2º Bachillerato).
 */
(function (root) {
  'use strict';

  const NS = (root.BancoMatematicas = root.BancoMatematicas || {});
  const U = NS.utils || (typeof require === 'function' ? require('../utils') : null);
  NS.generators = NS.generators || {};

  const op = {
    '1eso': [
      () => {
        const a = U.nonZero(-15, 15);
        const b = U.nonZero(-15, 15);
        const isSum = Math.random() < 0.5;
        const ans = isSum ? a + b : a - b;
        return {
          enunciado: `Calcula: ${U.fmtNum(a)} ${isSum ? '+' : '−'} ${U.fmtParen(b)}`,
          ...U.buildNumericChoices(ans, [-ans, isSum ? a - b : a + b, ans + 2, ans - 2]),
          explicacion: isSum
            ? `Sumamos ${U.fmtNum(a)} y ${U.fmtNum(b)}, obteniendo ${U.fmtNum(ans)}.`
            : `Restar ${U.fmtNum(b)} equivale a sumar su opuesto (${U.fmtNum(-b)}): ${U.fmtNum(a)} + ${U.fmtParen(-b)} = ${U.fmtNum(ans)}.`,
          etiquetas: ['suma-resta-enteros', 'regla-signos']
        };
      },
      () => {
        const a = U.nonZero(-9, 9);
        const b = U.nonZero(-9, 9);
        const a2 = (a > 0 && b > 0) ? -a : a;
        const ans = a2 * b;
        return {
          enunciado: `Calcula el producto: ${U.fmtParen(a2)} · ${U.fmtParen(b)}`,
          ...U.buildNumericChoices(ans, [-ans, a2 + b, ans + Math.abs(b), ans - Math.abs(a2)]),
          explicacion: `Aplicando la regla de signos y multiplicando valores absolutos: ${U.fmtParen(a2)} · ${U.fmtParen(b)} = ${U.fmtNum(ans)}.`,
          etiquetas: ['producto-enteros', 'regla-signos']
        };
      },
      () => {
        const a = U.nonZero(-10, 10);
        const b = U.nonZero(-6, 6);
        const c = U.nonZero(-5, 5);
        const ans = a + b * c;
        return {
          enunciado: `Resuelve respetando la jerarquía: ${U.fmtNum(a)} + ${U.fmtParen(b)} · ${U.fmtParen(c)}`,
          ...U.buildNumericChoices(ans, [(a + b) * c, a - b * c, -ans, ans + 3]),
          explicacion: `Primero el producto: ${U.fmtParen(b)} · ${U.fmtParen(c)} = ${U.fmtNum(b * c)}. Luego ${U.fmtNum(a)} + ${U.fmtParen(b * c)} = ${U.fmtNum(ans)}.`,
          etiquetas: ['jerarquia-operaciones']
        };
      }
    ],

    '2eso': [
      () => {
        const a = U.nonZero(-8, 8);
        const b = U.nonZero(-7, 7);
        const c = U.nonZero(-6, 6);
        const d = U.nonZero(-5, 5);
        const ans = a - b * (c + d);
        return {
          enunciado: `Calcula: ${U.fmtNum(a)} − ${U.fmtParen(b)} · [${U.fmtNum(c)} ${U.fmtSignedTerm(d)}]`,
          ...U.buildNumericChoices(ans, [(a - b) * (c + d), a + b * (c + d), a - b * c + d, -ans]),
          explicacion: `Dentro del corchete: ${U.fmtNum(c)} ${U.fmtSignedTerm(d)} = ${U.fmtNum(c + d)}. Multiplicamos: ${U.fmtParen(b)} · ${U.fmtParen(c + d)} = ${U.fmtNum(b * (c + d))}. Finalmente: ${U.fmtNum(a)} − ${U.fmtParen(b * (c + d))} = ${U.fmtNum(ans)}.`,
          etiquetas: ['operaciones-combinadas', 'corchetes']
        };
      },
      () => {
        const a = U.nonZero(-14, 14);
        const b = U.nonZero(-14, 14);
        const c = U.nonZero(-12, 12);
        const ans = Math.abs(a - b) - Math.abs(c);
        return {
          enunciado: `Calcula el resultado con valor absoluto: |${U.fmtNum(a)} − ${U.fmtParen(b)}| − |${U.fmtNum(c)}|`,
          ...U.buildNumericChoices(ans, [Math.abs(a - b) + Math.abs(c), (a - b) - c, Math.abs(a) - Math.abs(b) - Math.abs(c), -ans]),
          explicacion: `|${U.fmtNum(a - b)}| = ${Math.abs(a - b)} y |${U.fmtNum(c)}| = ${Math.abs(c)}. Por tanto, ${Math.abs(a - b)} − ${Math.abs(c)} = ${U.fmtNum(ans)}.`,
          etiquetas: ['valor-absoluto']
        };
      },
      () => {
        const g = U.pick([2, 3, 4, 5, 6]);
        const p = U.pick([2, 3]);
        const q = U.pick([3, 4, 5].filter(x => U.gcd(x, p) === 1));
        const a = g * p;
        const b = g * q;
        const askMcm = Math.random() < 0.5;
        const ans = askMcm ? U.lcm(a, b) : U.gcd(a, b);
        return {
          enunciado: askMcm
            ? `¿Cuál es el mínimo común múltiplo, m.c.m.(${a}, ${b})?`
            : `¿Cuál es el máximo común divisor, M.C.D.(${a}, ${b})?`,
          ...U.buildNumericChoices(ans, [askMcm ? a * b : g * 2, askMcm ? U.gcd(a, b) : Math.max(1, Math.floor(g / 2)), ans + g, Math.abs(a - b)]),
          explicacion: askMcm
            ? `Como M.C.D.(${a}, ${b}) = ${U.gcd(a, b)}, se cumple m.c.m.(${a}, ${b}) = (${a} · ${b}) / ${U.gcd(a, b)} = ${ans}.`
            : `El mayor entero que divide exactamente a ${a} y a ${b} es ${ans}.`,
          etiquetas: ['divisibilidad', askMcm ? 'mcm' : 'mcd']
        };
      }
    ],

    '3eso': [
      () => {
        const a = U.pick([-4, -3, -2, 2, 3, 4]);
        const b = U.pick([-3, -2, 2, 3]);
        const c = U.nonZero(-6, 6);
        const ans = a * a - b * b * b + c;
        return {
          enunciado: `Evalúa la expresión entera: ${U.fmtParen(a)}² − ${U.fmtParen(b)}³ ${U.fmtSignedTerm(c)}`,
          ...U.buildNumericChoices(ans, [-a * a - b * b * b + c, a * a + b * b * b + c, 2 * a - 3 * b + c, ans + 4]),
          explicacion: `${U.fmtParen(a)}² = ${a * a} y ${U.fmtParen(b)}³ = ${U.fmtNum(b * b * b)}. Así: ${a * a} − ${U.fmtParen(b * b * b)} ${U.fmtSignedTerm(c)} = ${U.fmtNum(ans)}.`,
          etiquetas: ['jerarquia-potencias-enteras']
        };
      },
      () => {
        const cases = [
          { n: 12, p1: 2, e1: 2, p2: 3, e2: 1 },
          { n: 18, p1: 2, e1: 1, p2: 3, e2: 2 },
          { n: 20, p1: 2, e1: 2, p2: 5, e2: 1 },
          { n: 24, p1: 2, e1: 3, p2: 3, e2: 1 },
          { n: 28, p1: 2, e1: 2, p2: 7, e2: 1 },
          { n: 36, p1: 2, e1: 2, p2: 3, e2: 2 },
          { n: 40, p1: 2, e1: 3, p2: 5, e2: 1 },
          { n: 45, p1: 3, e1: 2, p2: 5, e2: 1 },
          { n: 48, p1: 2, e1: 4, p2: 3, e2: 1 },
          { n: 50, p1: 2, e1: 1, p2: 5, e2: 2 }
        ];
        const c = U.pick(cases);
        const ans = (c.e1 + 1) * (c.e2 + 1);
        return {
          enunciado: `¿Cuántos divisores positivos tiene el número ${c.n}?`,
          ...U.buildNumericChoices(ans, [c.e1 * c.e2, c.e1 + c.e2 + 1, ans + 2, Math.max(2, ans - 2)]),
          explicacion: `Factorizamos: ${c.n} = ${c.p1}${U.sup(c.e1)} · ${c.p2}${U.sup(c.e2)}. Divisores positivos: (${c.e1} + 1)(${c.e2} + 1) = ${ans}.`,
          etiquetas: ['factorizacion', 'numero-divisores']
        };
      }
    ],

    '4eso': [
      () => {
        const a1 = U.nonZero(-3, 6);
        const d = U.pick([2, 3, 4, 5]);
        const n = U.pick([4, 5, 6, 8]);
        const an = a1 + (n - 1) * d;
        const ans = Math.round(((a1 + an) * n) / 2);
        return {
          enunciado: `Calcula la suma de los ${n} primeros términos de la progresión aritmética con a₁ = ${U.fmtNum(a1)} y diferencia d = ${U.fmtNum(d)}.`,
          ...U.buildNumericChoices(ans, [an, Math.round(((a1 + a1 + n * d) * n) / 2), ans - an, ans + d * n]),
          explicacion: `Término ${n}-ésimo: a${n} = ${U.fmtNum(a1)} + ${n - 1}·${d} = ${U.fmtNum(an)}. Suma S = (${U.fmtNum(a1)} + ${U.fmtNum(an)}) · ${n} / 2 = ${U.fmtNum(ans)}.`,
          etiquetas: ['progresion-aritmetica', 'suma-enteros']
        };
      },
      () => {
        const m = U.pick([4, 5, 6, 7, 9]);
        const q = U.randInt(3, 8);
        const r = U.randInt(1, m - 1);
        const n = m * q + r;
        const a = U.randInt(2, 4);
        const ans = (a * r) % m;
        return {
          enunciado: `¿Cuál es el resto de dividir ${a} · ${n} entre ${m}?`,
          ...U.buildNumericChoices(ans, [r, (r + a) % m, (ans + 1) % m, (ans + m - 1) % m]),
          explicacion: `Como ${n} = ${m} · ${q} + ${r}, el resto de ${n} módulo ${m} es ${r}. Luego ${a} · ${r} = ${a * r}, cuyo resto entre ${m} es ${ans}.`,
          etiquetas: ['aritmetica-modular', 'restos']
        };
      }
    ],

    '1bach': [
      () => {
        const pairs = [[5, 2], [6, 2], [7, 2], [8, 2], [5, 3], [6, 3]];
        const [n, k] = U.pick(pairs);
        const ans = U.comb(n, k);
        return {
          enunciado: `Calcula el número combinatorio C(${n}, ${k}) = ${n}! / (${k}! · ${n - k}!)`,
          ...U.buildNumericChoices(ans, [ans * k, Math.round(ans / 2), U.comb(n, k - 1), n * k]),
          explicacion: `C(${n}, ${k}) = ${n}! / (${k}! · ${n - k}!) = ${ans}.`,
          etiquetas: ['combinatoria', 'numeros-combinatorios']
        };
      },
      () => {
        const a = U.randInt(2, 4);
        const b = U.nonZero(-3, 4);
        const n = U.pick([4, 5, 6]);
        const ans = a * ((n * (n + 1)) / 2) + b * n;
        return {
          enunciado: `Calcula el valor del sumatorio: ∑(k = 1 hasta ${n}) de (${a}k ${U.fmtSignedTerm(b)})`,
          ...U.buildNumericChoices(ans, [a * ((n * (n + 1)) / 2) + b, a * n + b * n, ans - (a * n + b), ans + b]),
          explicacion: `Usamos ∑k = ${n}(${n}+1)/2 = ${(n * (n + 1)) / 2}. Entonces ${a}·${(n * (n + 1)) / 2} ${b >= 0 ? '+ ' + b * n : '− ' + Math.abs(b * n)} = ${U.fmtNum(ans)}.`,
          etiquetas: ['sumatorios', 'series-finitas']
        };
      }
    ],

    '2bach': [
      () => {
        const a = U.nonZero(-5, 5);
        const b = U.nonZero(-5, 5);
        const c = U.nonZero(-5, 5);
        const d = U.nonZero(-5, 5);
        const ans = a * d - b * c;
        return {
          enunciado: `Calcula el determinante de A = [[${U.fmtNum(a)}, ${U.fmtNum(b)}], [${U.fmtNum(c)}, ${U.fmtNum(d)}]]`,
          ...U.buildNumericChoices(ans, [a * d + b * c, b * c - a * d, a * c - b * d, a + d]),
          explicacion: `det(A) = (${U.fmtNum(a)})·(${U.fmtNum(d)}) − (${U.fmtNum(b)})·(${U.fmtNum(c)}) = ${U.fmtNum(a * d)} − ${U.fmtParen(b * c)} = ${U.fmtNum(ans)}.`,
          etiquetas: ['determinantes', 'matrices-enteras']
        };
      },
      () => {
        const a = U.nonZero(-3, 3);
        const b = U.nonZero(-3, 3);
        const c = U.nonZero(-3, 3);
        const d = U.nonZero(-4, 4);
        const e = U.nonZero(-4, 4);
        const f = U.nonZero(-3, 3);
        const ans = a * (d * e - c * f);
        return {
          enunciado: `Calcula el determinante 3×3 de M = [[${U.fmtNum(a)}, 0, 0], [${U.fmtNum(b)}, ${U.fmtNum(d)}, ${U.fmtNum(c)}], [2, ${U.fmtNum(f)}, ${U.fmtNum(e)}]]`,
          ...U.buildNumericChoices(ans, [a * (d * e + c * f), -ans, d * e - c * f, a * d * e]),
          explicacion: `Desarrollando por la primera fila: det(M) = ${U.fmtNum(a)} · (${U.fmtNum(d)}·${U.fmtNum(e)} − ${U.fmtNum(c)}·${U.fmtNum(f)}) = ${U.fmtNum(a)} · ${U.fmtNum(d * e - c * f)} = ${U.fmtNum(ans)}.`,
          etiquetas: ['determinantes-3x3', 'algebra-lineal']
        };
      }
    ]
  };

  const prob = {
    '1eso': [
      () => {
        const inicio = -U.randInt(1, 5);
        const sube = U.randInt(5, 10);
        const baja = U.randInt(3, 8);
        const ans = inicio + sube - baja;
        return {
          enunciado: `Un ascensor parte de la planta ${U.fmtNum(inicio)} (sótano), sube ${sube} pisos y después baja ${baja} pisos. ¿En qué planta se detiene?`,
          ...U.buildNumericChoices(ans, [inicio + sube + baja, Math.abs(inicio) + sube - baja, ans + 1, ans - 1]),
          explicacion: `Operación con enteros: ${U.fmtNum(inicio)} + ${sube} − ${baja} = ${U.fmtNum(ans)}.`,
          etiquetas: ['problema-ascensor', 'enteros']
        };
      },
      () => {
        const t0 = -U.randInt(2, 10);
        const sube = U.randInt(6, 15);
        const baja = U.randInt(3, 9);
        const ans = t0 + sube - baja;
        return {
          enunciado: `A las 7:00 el termómetro marcaba ${U.fmtNum(t0)} °C. Al mediodía subió ${sube} °C y al anochecer bajó ${baja} °C. ¿Qué temperatura marcaba al anochecer?`,
          ...U.buildNumericChoices(ans, [Math.abs(t0) + sube - baja, t0 + sube + baja, -ans, ans + 2], '°C'),
          explicacion: `${U.fmtNum(t0)} + ${sube} − ${baja} = ${U.fmtNum(ans)} °C.`,
          etiquetas: ['problema-temperatura', 'enteros']
        };
      }
    ],

    '2eso': [
      () => {
        const pairs = [[6, 8], [6, 9], [6, 10], [8, 12], [10, 15], [12, 18], [4, 6], [9, 12]];
        const [t1, t2] = U.pick(pairs);
        const ans = U.lcm(t1, t2);
        return {
          enunciado: `Dos líneas de autobús coinciden a las 8:00. La línea A pasa cada ${t1} min y la B cada ${t2} min. ¿Dentro de cuántos minutos volverán a coincidir?`,
          ...U.buildNumericChoices(ans, [t1 + t2, U.gcd(t1, t2), t1 * t2, ans * 2], 'min'),
          explicacion: `Coinciden cada m.c.m.(${t1}, ${t2}) = ${ans} minutos.`,
          etiquetas: ['problema-mcm', 'divisibilidad']
        };
      },
      () => {
        const g = U.pick([4, 6, 8, 9, 10, 12]);
        const p = U.pick([2, 3]);
        const q = U.pick([3, 4, 5].filter(x => U.gcd(x, p) === 1));
        const a = g * p;
        const b = g * q;
        return {
          enunciado: `Un profesor reparte ${a} bolígrafos azules y ${b} rojos en estuches iguales con el mayor número posible del mismo color, sin que sobre ninguno. ¿Cuántos caben en cada estuche?`,
          ...U.buildNumericChoices(g, [p + q, Math.max(1, Math.floor(g / 2)), g * 2, g + 2], 'bolígrafos'),
          explicacion: `El tamaño máximo de cada estuche es M.C.D.(${a}, ${b}) = ${g} bolígrafos.`,
          etiquetas: ['problema-mcd', 'reparto-exacto']
        };
      }
    ],

    '3eso': [
      () => {
        const saldo = U.pick([100, 120, 150, 180, 200, 250]);
        const cuota = U.pick([20, 30, 40, 50]);
        const meses = U.randInt(3, 5);
        const ingreso = U.pick([50, 60, 80, 100, 120]);
        const ans = saldo - cuota * meses + ingreso;
        return {
          enunciado: `Una cuenta tiene un saldo inicial de ${saldo} €. Durante ${meses} meses se cobra una cuota de ${cuota} €/mes y luego se recibe un abono de ${ingreso} €. ¿Cuál es el saldo final?`,
          ...U.buildNumericChoices(ans, [saldo + cuota * meses - ingreso, saldo - cuota * meses - ingreso, ans + cuota, -ans], '€'),
          explicacion: `Saldo = ${saldo} − ${meses}·${cuota} + ${ingreso} = ${saldo} − ${meses * cuota} + ${ingreso} = ${U.fmtNum(ans)} €.`,
          etiquetas: ['problema-finanzas', 'enteros']
        };
      },
      () => {
        const g = U.pick([4, 5, 6, 8, 10]);
        const a = g * 3;
        const b = g * 4;
        const c = g * 5;
        const totalLotes = 3 + 4 + 5;
        return {
          enunciado: `Hay ${a} kg de arroz, ${b} kg de lentejas y ${c} kg de garbanzos. Se envasan en sacos iguales del mayor peso posible sin mezclar. ¿Cuántos sacos se obtienen en total?`,
          ...U.buildNumericChoices(totalLotes, [g, totalLotes + 2, totalLotes - 3, a + b + c], 'sacos'),
          explicacion: `Peso de cada saco = M.C.D.(${a}, ${b}, ${c}) = ${g} kg. Sacos: 3 + 4 + 5 = ${totalLotes} sacos.`,
          etiquetas: ['problema-mcd-triple']
        };
      }
    ],

    '4eso': [
      () => {
        const dias = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
        const hoyIdx = U.randInt(0, 6);
        const salto = U.pick([16, 18, 23, 25, 30, 32, 37, 40, 45, 50]);
        const ansIdx = (hoyIdx + salto) % 7;
        const distractores = [
          dias[(ansIdx + 1) % 7],
          dias[(ansIdx + 6) % 7],
          dias[(ansIdx + 2) % 7]
        ];
        return {
          enunciado: `Si hoy es ${dias[hoyIdx]}, ¿qué día de la semana será dentro de exactamente ${salto} días?`,
          ...U.buildChoices(dias[ansIdx], distractores),
          explicacion: `Dividimos ${salto} entre 7: resto = ${salto % 7}. Avanzando ${salto % 7} días desde ${dias[hoyIdx]} llegamos a ${dias[ansIdx]}.`,
          etiquetas: ['problema-calendario', 'modulo-7']
        };
      },
      () => {
        const fila1 = U.pick([10, 12, 15, 20]);
        const inc = U.pick([2, 4, 5]);
        const filas = U.pick([4, 5, 6]);
        const ultima = fila1 + (filas - 1) * inc;
        const ans = Math.round(((fila1 + ultima) * filas) / 2);
        return {
          enunciado: `Un auditorio tiene ${filas} filas de butacas. La primera fila tiene ${fila1} butacas y cada fila añade ${inc} más que la anterior. ¿Cuál es el aforo total?`,
          ...U.buildNumericChoices(ans, [ultima, fila1 * filas, ans - ultima, ans + filas * inc], 'butacas'),
          explicacion: `Última fila = ${fila1} + ${filas - 1}·${inc} = ${ultima}. Total = (${fila1} + ${ultima})·${filas}/2 = ${ans} butacas.`,
          etiquetas: ['problema-progresion-aritmetica']
        };
      }
    ],

    '1bach': [
      () => {
        const pairs = [[5, 2], [6, 2], [7, 2], [8, 2], [5, 3], [6, 3]];
        const [n, k] = U.pick(pairs);
        const ans = U.comb(n, k);
        return {
          enunciado: `De ${n} estudiantes voluntarios se elige una comisión de ${k} representantes sin distinción de cargos. ¿Cuántas comisiones distintas se pueden formar?`,
          ...U.buildNumericChoices(ans, [ans * U.factorial(k), n * k, U.comb(n - 1, k), ans + n], 'comisiones'),
          explicacion: `Sin orden son combinaciones: C(${n}, ${k}) = ${ans} comisiones.`,
          etiquetas: ['problema-combinatoria']
        };
      },
      () => {
        const equipos = U.randInt(5, 9);
        const ans = (equipos * (equipos - 1)) / 2;
        return {
          enunciado: `En un torneo participan ${equipos} equipos y todos juegan una única vez contra los demás. ¿Cuántos partidos se disputan en total?`,
          ...U.buildNumericChoices(ans, [equipos * (equipos - 1), equipos * equipos, ans + equipos, ans - 2], 'partidos'),
          explicacion: `C(${equipos}, 2) = ${equipos}·${equipos - 1}/2 = ${ans} partidos.`,
          etiquetas: ['problema-torneo', 'combinatoria']
        };
      }
    ],

    '2bach': [
      () => {
        const u1 = U.randInt(2, 5);
        const u2 = U.randInt(-3, 4);
        const v1 = U.randInt(-3, 4);
        const v2 = U.randInt(2, 5);
        const det = u1 * v2 - u2 * v1;
        const v2Safe = det === 0 ? v2 + 1 : v2;
        const realAns = Math.abs(u1 * v2Safe - u2 * v1);
        return {
          enunciado: `Un paralelogramo viene determinado por los vectores u = (${U.fmtNum(u1)}, ${U.fmtNum(u2)}) y v = (${U.fmtNum(v1)}, ${U.fmtNum(v2Safe)}). ¿Cuál es su área?`,
          ...U.buildNumericChoices(realAns, [Math.abs(u1 * v1 + u2 * v2Safe), Math.abs(u1 * v2Safe + u2 * v1), realAns * 2, Math.max(1, realAns - 2)], 'u²'),
          explicacion: `Área = |det(u, v)| = |${U.fmtNum(u1)}·${U.fmtNum(v2Safe)} − ${U.fmtNum(u2)}·${U.fmtNum(v1)}| = ${realAns} u².`,
          etiquetas: ['problema-determinante-area', 'vectores']
        };
      },
      () => {
        const pA = U.pick([2, 3, 4, 5, 6]);
        const pB = U.pick([2, 3, 4, 5]);
        const pC = U.pick([2, 3, 5, 10]);
        const cA = U.randInt(2, 5);
        const cB = U.randInt(2, 5);
        const cC = U.randInt(1, 4);
        const ans = pA * cA + pB * cB + pC * cC;
        return {
          enunciado: `Un pedido consta del vector de cantidades Q = (${cA}, ${cB}, ${cC}) con precios P = (${pA} €, ${pB} €, ${pC} €). Calcula el coste total Q · Pᵀ.`,
          ...U.buildNumericChoices(ans, [ans + pA, Math.max(1, ans - pC), (cA + cB + cC) * (pA + pB + pC), pA * cC + pB * cB + pC * cA], '€'),
          explicacion: `Q · Pᵀ = ${cA}·${pA} + ${cB}·${pB} + ${cC}·${pC} = ${cA * pA} + ${cB * pB} + ${cC * pC} = ${ans} €.`,
          etiquetas: ['problema-matrices', 'producto-escalar']
        };
      }
    ]
  };

  NS.generators.enteros = { operacion: op, problema: prob };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NS.generators.enteros;
  }
})(typeof window !== 'undefined' ? window : globalThis);
