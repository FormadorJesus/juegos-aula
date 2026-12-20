/* ==========================================================================
   BANCO DE MISIONES ASTROMÉTRICAS (1.º DE BACHILLERATO - DOMINIO DE FUNCIONES)
   Flota Estelar — Validación matemática exacta y catálogo de naves
   ========================================================================== */

const HTML_HELPERS = {
  frac: (n, d) => `<span class="frac"><span class="num">${n}</span><span class="den">${d}</span></span>`,
  rad: (inner) => `<span class="rad"><span class="rad-sign">√</span><span class="rad-body">${inner}</span></span>`,
  rad3: (inner) => `<span class="rad"><span class="rad-index">3</span><span class="rad-sign">√</span><span class="rad-body">${inner}</span></span>`,
  fn: (body) => `<span class="fn-name">f(x)</span><span class="eq">=</span>${body}`
};

function formatNum(n) {
  if (!Number.isFinite(n)) return '∞';
  const rounded = Math.round(n * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

// Tolerancia estricta para puntos aislados excluidos del dominio (evita aceptar 2.95 como si fuera 3)
const EPS_POINT = 1e-4;

const STARFLEET_SHIPS = [
  {
    id: 'enterprise',
    name: 'USS Enterprise',
    registry: 'NCC-1701',
    shipClass: 'Clase Constitution',
    img: 'assets/ships/enterprise.png',
    nacelleOffsets: [[-0.31, 0.44], [0.31, 0.44]],
    warpColor: '#5ce1ff'
  },
  {
    id: 'voyager',
    name: 'USS Voyager',
    registry: 'NCC-74656',
    shipClass: 'Clase Intrepid',
    img: 'assets/ships/voyager.png',
    nacelleOffsets: [[-0.27, 0.42], [0.27, 0.42]],
    warpColor: '#7be8ff'
  },
  {
    id: 'defiant',
    name: 'USS Defiant',
    registry: 'NX-74205',
    shipClass: 'Clase Defiant',
    img: 'assets/ships/defiant.png',
    nacelleOffsets: [[-0.29, 0.36], [0.29, 0.36]],
    warpColor: '#66d9ff'
  }
];

const MISSION_BANK = {
  racionales: [
    {
      id: 'rat1',
      category: 'Función Racional',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('1', 'x − 3')),
      evalFn: (x) => Math.abs(x - 3) < EPS_POINT ? NaN : 1 / (x - 3),
      isOutsideDomain: (x) => Math.abs(x - 3) < EPS_POINT,
      asymptotes: [3],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = ℝ − {3}',
      hint: 'En una función racional el denominador nunca puede ser cero. Resuelve la ecuación: x − 3 = 0.',
      explainPoint: (x) => `En x = ${formatNum(x)}, el denominador vale ${formatNum(x)} − 3 = 0. Al anularse el denominador se abre una grieta subespacial segura (asíntota vertical).`
    },
    {
      id: 'rat2',
      category: 'Función Racional',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('2x + 1', 'x + 4')),
      evalFn: (x) => Math.abs(x + 4) < EPS_POINT ? NaN : (2 * x + 1) / (x + 4),
      isOutsideDomain: (x) => Math.abs(x + 4) < EPS_POINT,
      asymptotes: [-4],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = ℝ − {−4}',
      hint: 'Busca qué valor de x anula el denominador: x + 4 = 0. ¡Atención al signo negativo!',
      explainPoint: (x) => `En x = ${formatNum(x)}, el denominador se anula (${formatNum(x)} + 4 = 0). No existe la división entre cero.`
    },
    {
      id: 'rat3',
      category: 'Función Racional',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('5', 'x<sup>2</sup> − 9')),
      evalFn: (x) => Math.abs(x * x - 9) < EPS_POINT ? NaN : 5 / (x * x - 9),
      isOutsideDomain: (x) => Math.abs(x - 3) < EPS_POINT || Math.abs(x + 3) < EPS_POINT,
      asymptotes: [-3, 3],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = ℝ − {−3, 3}',
      hint: 'Iguala el denominador a cero: x² − 9 = 0. Recuerda que tiene dos soluciones reales opuestas.',
      explainPoint: (x) => `En x = ${formatNum(x)}, resulta (${formatNum(x)})² − 9 = 0. Hay dos corredores seguros: x = −3 y x = 3.`
    },
    {
      id: 'rat4',
      category: 'Función Racional',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('x + 2', 'x<sup>2</sup> − 5x + 6')),
      evalFn: (x) => {
        const d = x * x - 5 * x + 6;
        return Math.abs(d) < EPS_POINT ? NaN : (x + 2) / d;
      },
      isOutsideDomain: (x) => Math.abs(x - 2) < EPS_POINT || Math.abs(x - 3) < EPS_POINT,
      asymptotes: [2, 3],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = ℝ − {2, 3}',
      hint: 'Resuelve la ecuación de segundo grado del denominador: x² − 5x + 6 = 0 (factorizando o con la fórmula cuadrática).',
      explainPoint: (x) => `Como x² − 5x + 6 = (x − 2)(x − 3), el denominador se anula en x = 2 y en x = 3. ¡Tránsito seguro en x = ${formatNum(x)}!`
    },
    {
      id: 'rat5',
      category: 'Función Racional',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('3x', 'x<sup>2</sup> + 4x')),
      evalFn: (x) => {
        const d = x * x + 4 * x;
        return Math.abs(d) < EPS_POINT ? NaN : (3 * x) / d;
      },
      isOutsideDomain: (x) => Math.abs(x) < EPS_POINT || Math.abs(x + 4) < EPS_POINT,
      asymptotes: [-4],
      holes: [0],
      voidIntervals: [],
      closedDots: [],
      openDots: [[0, 0.75]],
      isAllReals: false,
      domainText: 'Dom(f) = ℝ − {−4, 0}',
      hint: 'Saca factor común en el denominador: x² + 4x = x(x + 4) = 0. Aunque la x aparezca arriba y abajo, x = 0 tampoco pertenece al dominio original.',
      explainPoint: (x) => Math.abs(x) < EPS_POINT
        ? 'En x = 0 aparece la indeterminación 0/0: es una discontinuidad evitable (hueco en (0, 0.75)), así que x = 0 está fuera del dominio.'
        : 'Al factorizar x(x + 4) = 0, obtenemos x = −4 (asíntota vertical) y x = 0 (discontinuidad evitable).'
    },
    {
      id: 'rat6',
      category: 'Función Racional (Decimal)',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('x − 1', '2x − 5')),
      evalFn: (x) => Math.abs(2 * x - 5) < EPS_POINT ? NaN : (x - 1) / (2 * x - 5),
      isOutsideDomain: (x) => Math.abs(x - 2.5) < EPS_POINT,
      asymptotes: [2.5],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = ℝ − {5/2} = ℝ − {2.5}',
      hint: 'Resuelve 2x − 5 = 0. ¡Cuidado! La solución es un número decimal exacto.',
      explainPoint: () => 'De 2x − 5 = 0 se obtiene x = 5/2 = 2.5. Justo en x = 2.5 se anula el denominador y se abre el corredor subespacial.'
    }
  ],

  radicales: [
    {
      id: 'rad1',
      category: 'Función Radical (Índice par)',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.rad('x − 3')),
      evalFn: (x) => (x - 3 < -1e-7) ? NaN : Math.sqrt(Math.max(0, x - 3)),
      isOutsideDomain: (x) => x < 3 - EPS_POINT,
      asymptotes: [],
      holes: [],
      voidIntervals: [[-10, 3]],
      closedDots: [[3, 0]],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = [3, +∞)',
      hint: 'Una raíz cuadrada real exige radicando ≥ 0 (x − 3 ≥ 0). Por tanto, la zona segura donde NO existe es x − 3 < 0 (¡x = 3 sí existe, √0 = 0!).',
      explainPoint: (x) => `En x = ${formatNum(x)}, el radicando vale ${formatNum(x)} − 3 = ${formatNum(x - 3)} < 0. No existe raíz cuadrada real de un negativo.`
    },
    {
      id: 'rad2',
      category: 'Función Radical (Índice par)',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.rad('4 − x')),
      evalFn: (x) => (4 - x < -1e-7) ? NaN : Math.sqrt(Math.max(0, 4 - x)),
      isOutsideDomain: (x) => x > 4 + EPS_POINT,
      asymptotes: [],
      holes: [],
      voidIntervals: [[4, 10]],
      closedDots: [[4, 0]],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (−∞, 4]',
      hint: 'La función NO existe si el radicando es negativo: 4 − x < 0. ¡Atención al despejar la x negativa!',
      explainPoint: (x) => `Para x = ${formatNum(x)}, el radicando vale 4 − (${formatNum(x)}) = ${formatNum(4 - x)} < 0. Toda la región x > 4 está libre de barrera.`
    },
    {
      id: 'rad3',
      category: 'Función Radical (Índice par)',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.rad('2x + 6')),
      evalFn: (x) => (2 * x + 6 < -1e-7) ? NaN : Math.sqrt(Math.max(0, 2 * x + 6)),
      isOutsideDomain: (x) => x < -3 - EPS_POINT,
      asymptotes: [],
      holes: [],
      voidIntervals: [[-10, -3]],
      closedDots: [[-3, 0]],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = [−3, +∞)',
      hint: 'Resuelve la inecuación de existencia 2x + 6 ≥ 0. La zona segura es la complementaria: 2x + 6 < 0.',
      explainPoint: (x) => `En x = ${formatNum(x)}, el radicando es 2(${formatNum(x)}) + 6 = ${formatNum(2 * x + 6)} < 0. Cualquier valor estrictamente menor que −3 es seguro.`
    },
    {
      id: 'rad4',
      category: 'Función Radical (2.º grado)',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.rad('x<sup>2</sup> − 4')),
      evalFn: (x) => (x * x - 4 < -1e-7) ? NaN : Math.sqrt(Math.max(0, x * x - 4)),
      isOutsideDomain: (x) => x > -2 + EPS_POINT && x < 2 - EPS_POINT,
      asymptotes: [],
      holes: [],
      voidIntervals: [[-2, 2]],
      closedDots: [[-2, 0], [2, 0]],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (−∞, −2] ∪ [2, +∞)',
      hint: 'Estudia el signo de x² − 4. Sus raíces son −2 y 2. ¿En qué intervalo resulta estrictamente negativo?',
      explainPoint: (x) => `En x = ${formatNum(x)}, el radicando vale (${formatNum(x)})² − 4 = ${formatNum(x * x - 4)} < 0. Toda la franja abierta (−2, 2) es paso seguro.`
    },
    {
      id: 'rad5',
      category: 'Función Radical (2.º grado)',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.rad('9 − x<sup>2</sup>')),
      evalFn: (x) => (9 - x * x < -1e-7) ? NaN : Math.sqrt(Math.max(0, 9 - x * x)),
      isOutsideDomain: (x) => x < -3 - EPS_POINT || x > 3 + EPS_POINT,
      asymptotes: [],
      holes: [],
      voidIntervals: [[-10, -3], [3, 10]],
      closedDots: [[-3, 0], [3, 0]],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = [−3, 3]',
      hint: 'El radicando 9 − x² solo es ≥ 0 entre −3 y 3. Por fuera de ese intervalo es negativo y la onda desaparece.',
      explainPoint: (x) => `Para x = ${formatNum(x)}, 9 − (${formatNum(x)})² = ${formatNum(9 - x * x)} < 0. Fuera de [−3, 3] no existe la función.`
    },
    {
      id: 'rad6',
      category: 'Función Radical (Decimal)',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.rad('2x − 5')),
      evalFn: (x) => (2 * x - 5 < -1e-7) ? NaN : Math.sqrt(Math.max(0, 2 * x - 5)),
      isOutsideDomain: (x) => x < 2.5 - EPS_POINT,
      asymptotes: [],
      holes: [],
      voidIntervals: [[-10, 2.5]],
      closedDots: [[2.5, 0]],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = [2.5, +∞)',
      hint: 'Exige 2x − 5 ≥ 0 → x ≥ 2.5. La barrera no existe para cualquier valor estrictamente menor que 2.5.',
      explainPoint: (x) => `En x = ${formatNum(x)}, el radicando vale 2(${formatNum(x)}) − 5 = ${formatNum(2 * x - 5)} < 0, así que la nave cruza sin resistencia.`
    }
  ],

  logaritmicas: [
    {
      id: 'log1',
      category: 'Función Logarítmica',
      formulaHTML: HTML_HELPERS.fn('ln(x − 2)'),
      evalFn: (x) => (x - 2 <= 1e-7) ? NaN : Math.log(x - 2),
      isOutsideDomain: (x) => x <= 2 + EPS_POINT,
      asymptotes: [2],
      holes: [],
      voidIntervals: [[-10, 2]],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (2, +∞)',
      hint: 'El logaritmo solo existe si su argumento es estrictamente mayor que cero (x − 2 > 0). Por tanto, NO existe si x ≤ 2 (¡x = 2 también es seguro!).',
      explainPoint: (x) => `En x = ${formatNum(x)}, el argumento vale ${formatNum(x)} − 2 = ${formatNum(x - 2)} ≤ 0. No existe logaritmo de cero ni de negativos.`
    },
    {
      id: 'log2',
      category: 'Función Logarítmica',
      formulaHTML: HTML_HELPERS.fn('log(5 − x)'),
      evalFn: (x) => (5 - x <= 1e-7) ? NaN : Math.log10(5 - x),
      isOutsideDomain: (x) => x >= 5 - EPS_POINT,
      asymptotes: [5],
      holes: [],
      voidIntervals: [[5, 10]],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (−∞, 5)',
      hint: 'Plantea 5 − x > 0 para ver dónde existe. La nave pasa a salvo en cualquier punto con 5 − x ≤ 0.',
      explainPoint: (x) => `En x = ${formatNum(x)}, el argumento es 5 − (${formatNum(x)}) = ${formatNum(5 - x)} ≤ 0, fuera del dominio del logaritmo.`
    },
    {
      id: 'log3',
      category: 'Función Logarítmica',
      formulaHTML: HTML_HELPERS.fn('ln(x + 4)'),
      evalFn: (x) => (x + 4 <= 1e-7) ? NaN : Math.log(x + 4),
      isOutsideDomain: (x) => x <= -4 + EPS_POINT,
      asymptotes: [-4],
      holes: [],
      voidIntervals: [[-10, -4]],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (−4, +∞)',
      hint: 'El logaritmo neperiano exige x + 4 > 0. Busca cualquier valor con x + 4 ≤ 0.',
      explainPoint: (x) => `Con x = ${formatNum(x)}, resulta ${formatNum(x)} + 4 = ${formatNum(x + 4)} ≤ 0. La función no existe para x ≤ −4.`
    },
    {
      id: 'log4',
      category: 'Función Logarítmica (2.º grado)',
      formulaHTML: HTML_HELPERS.fn('ln(x<sup>2</sup> − 1)'),
      evalFn: (x) => (x * x - 1 <= 1e-7) ? NaN : Math.log(x * x - 1),
      isOutsideDomain: (x) => x >= -1 - EPS_POINT && x <= 1 + EPS_POINT,
      asymptotes: [-1, 1],
      holes: [],
      voidIntervals: [[-1, 1]],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (−∞, −1) ∪ (1, +∞)',
      hint: 'Para cruzar necesitamos x² − 1 ≤ 0. Estudia el signo del argumento entre −1 y 1 (ambos incluidos).',
      explainPoint: (x) => `En x = ${formatNum(x)}, el argumento es (${formatNum(x)})² − 1 = ${formatNum(x * x - 1)} ≤ 0. Todo el intervalo cerrado [−1, 1] está libre de barrera.`
    },
    {
      id: 'log5',
      category: 'Función Logarítmica (2.º grado)',
      formulaHTML: HTML_HELPERS.fn('log(4 − x<sup>2</sup>)'),
      evalFn: (x) => (4 - x * x <= 1e-7) ? NaN : Math.log10(4 - x * x),
      isOutsideDomain: (x) => x <= -2 + EPS_POINT || x >= 2 - EPS_POINT,
      asymptotes: [-2, 2],
      holes: [],
      voidIntervals: [[-10, -2], [2, 10]],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (−2, 2)',
      hint: '4 − x² solo es estrictamente positivo entre −2 y 2. En los extremos (±2) y fuera de ellos el logaritmo no existe.',
      explainPoint: (x) => `En x = ${formatNum(x)}, 4 − (${formatNum(x)})² = ${formatNum(4 - x * x)} ≤ 0. El dominio es únicamente el intervalo abierto (−2, 2).`
    },
    {
      id: 'log6',
      category: 'Función Logarítmica (Decimal)',
      formulaHTML: HTML_HELPERS.fn('ln(2x + 3)'),
      evalFn: (x) => (2 * x + 3 <= 1e-7) ? NaN : Math.log(2 * x + 3),
      isOutsideDomain: (x) => x <= -1.5 + EPS_POINT,
      asymptotes: [-1.5],
      holes: [],
      voidIntervals: [[-10, -1.5]],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (−1.5, +∞)',
      hint: 'Exige 2x + 3 > 0 → x > −3/2 = −1.5. Cualquier valor x ≤ −1.5 está fuera del dominio.',
      explainPoint: (x) => `En x = ${formatNum(x)}, el argumento es 2(${formatNum(x)}) + 3 = ${formatNum(2 * x + 3)} ≤ 0. Paso seguro para x ≤ −1.5.`
    }
  ],

  pro: [
    {
      id: 'pro1',
      category: 'Nivel Pro · Combinada',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('1', HTML_HELPERS.rad('x − 2'))),
      evalFn: (x) => (x - 2 <= 1e-7) ? NaN : 1 / Math.sqrt(x - 2),
      isOutsideDomain: (x) => x <= 2 + EPS_POINT,
      asymptotes: [2],
      holes: [],
      voidIntervals: [[-10, 2]],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = (2, +∞)',
      hint: 'Raíz cuadrada en el denominador: el radicando no puede ser negativo NI cero. Exige x − 2 > 0; por tanto x ≤ 2 es zona segura.',
      explainPoint: (x) => `En x = ${formatNum(x)}, el radicando vale ${formatNum(x - 2)} ≤ 0. Si es negativo falla la raíz, y en x = 2 se anula el denominador.`
    },
    {
      id: 'pro2',
      category: 'Nivel Pro · Combinada',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac(HTML_HELPERS.rad('x + 3'), 'x − 1')),
      evalFn: (x) => {
        if (x + 3 < -1e-7 || Math.abs(x - 1) < EPS_POINT) return NaN;
        return Math.sqrt(Math.max(0, x + 3)) / (x - 1);
      },
      isOutsideDomain: (x) => x < -3 - EPS_POINT || Math.abs(x - 1) < EPS_POINT,
      asymptotes: [1],
      holes: [],
      voidIntervals: [[-10, -3]],
      closedDots: [[-3, 0]],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = [−3, +∞) − {1}',
      hint: 'Doble condición: el radicando del numerador exige x ≥ −3 Y el denominador exige x ≠ 1. Puedes cruzar por x < −3 o justo en x = 1.',
      explainPoint: (x) => Math.abs(x - 1) < EPS_POINT
        ? '¡Precisión quirúrgica! Aunque √(1 + 3) = 2 existe, en x = 1 el denominador se anula (1 − 1 = 0).'
        : `En x = ${formatNum(x)}, el radicando x + 3 = ${formatNum(x + 3)} < 0, por lo que la raíz cuadrada no existe.`
    },
    {
      id: 'pro3',
      category: 'Nivel Pro · ¡Posible Trampa!',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('4', 'x<sup>2</sup> + 4')),
      evalFn: (x) => 4 / (x * x + 4),
      isOutsideDomain: () => false,
      asymptotes: [],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: true,
      domainText: 'Dom(f) = ℝ',
      hint: 'Intenta resolver x² + 4 = 0 en los reales. ¿Existe algún número real cuyo cuadrado sea −4?',
      explainPoint: () => 'Como x² ≥ 0 para todo x ∈ ℝ, entonces x² + 4 ≥ 4 > 0 siempre. El denominador nunca se anula: ¡Salto Warp obligatorio!'
    },
    {
      id: 'pro4',
      category: 'Nivel Pro · ¡Posible Trampa!',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.rad('x<sup>2</sup> + 1')),
      evalFn: (x) => Math.sqrt(x * x + 1),
      isOutsideDomain: () => false,
      asymptotes: [],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: true,
      domainText: 'Dom(f) = ℝ',
      hint: 'Analiza el signo de x² + 1. ¿Puede llegar a ser negativo para algún número real x?',
      explainPoint: () => 'Para cualquier número real x, x² ≥ 0, luego x² + 1 ≥ 1 > 0 siempre. La barrera es continua en todo ℝ: ¡Salto Warp!'
    },
    {
      id: 'pro5',
      category: 'Nivel Pro · ¡Posible Trampa!',
      formulaHTML: HTML_HELPERS.fn('ln(x<sup>2</sup> + 2)'),
      evalFn: (x) => Math.log(x * x + 2),
      isOutsideDomain: () => false,
      asymptotes: [],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: true,
      domainText: 'Dom(f) = ℝ',
      hint: 'El logaritmo exige argumento estrictamente positivo. Comprueba si x² + 2 puede ser ≤ 0.',
      explainPoint: () => 'Como x² ≥ 0, se cumple x² + 2 ≥ 2 > 0 siempre. El logaritmo existe para todo x ∈ ℝ: ¡Salto Warp necesario!'
    },
    {
      id: 'pro6',
      category: 'Nivel Pro · Cuadrado perfecto',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.frac('1', 'x<sup>2</sup> − 4x + 4')),
      evalFn: (x) => {
        const d = x * x - 4 * x + 4;
        return Math.abs(d) < EPS_POINT ? NaN : 1 / d;
      },
      isOutsideDomain: (x) => Math.abs(x - 2) < EPS_POINT,
      asymptotes: [2],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: false,
      domainText: 'Dom(f) = ℝ − {2}',
      hint: 'Observa el denominador: x² − 4x + 4 es la identidad notable (x − 2)². ¿Dónde se anula?',
      explainPoint: () => 'El denominador es (x − 2)², que tiene una raíz doble en x = 2. Ese es el único punto fuera del dominio.'
    },
    {
      id: 'pro7',
      category: 'Nivel Pro · Índice impar',
      formulaHTML: HTML_HELPERS.fn(HTML_HELPERS.rad3('x − 2')),
      evalFn: (x) => Math.cbrt(x - 2),
      isOutsideDomain: () => false,
      asymptotes: [],
      holes: [],
      voidIntervals: [],
      closedDots: [],
      openDots: [],
      isAllReals: true,
      domainText: 'Dom(f) = ℝ',
      hint: '¡Ojo al índice de la raíz! Es una raíz CÚBICA (índice 3, impar). ¿Existen las raíces cúbicas de números negativos?',
      explainPoint: () => 'Las raíces de índice impar existen para todo número real (por ejemplo, ∛(−8) = −2). No hay brechas: Dom(f) = ℝ y requiere Salto Warp.'
    }
  ]
};
