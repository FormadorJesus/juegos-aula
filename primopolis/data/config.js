/**
 * primopolis/data/config.js
 * ============================================================================
 * CONFIGURACIÓN DE PRIMOPOLIS: FACTORIZACIÓN EN NÚMEROS PRIMOS
 * - Las minas generan múltiplos de 2, 3, 5 y 7 (compuestos reducibles a primos)
 * - Las fábricas dividen exactamente por un número primo: ÷2, ÷3, ÷5 o ÷7
 * - La Ciudad Central SOLO compra y paga NÚMEROS PRIMOS cada 5 segundos
 * - Ambos jugadores empiezan con una Mina de 2 (primo) conectada a la Ciudad
 * ============================================================================
 */
(function (root) {
  'use strict';

  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n === 2 || n === 3) return true;
    if (n % 2 === 0 || n % 3 === 0) return false;
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0 || n % (i + 2) === 0) return false;
    }
    return true;
  }

  function maxPrimeFactor(n) {
    let val = Math.floor(Math.abs(n));
    if (val < 2) return 1;
    let maxP = 1;
    for (let d = 2; d * d <= val; d++) {
      while (val % d === 0) {
        maxP = d;
        val = Math.floor(val / d);
      }
    }
    if (val > 1) maxP = val;
    return maxP;
  }

  const PrimoConfig = {
    // Dimensiones del mundo virtual (16:9 pizarra digital)
    WORLD_W: 1600,
    WORLD_H: 900,

    // Radios de colisión y dibujado
    CITY_RADIUS: 56,
    BUILDING_RADIUS: 35,
    DEPOSIT_RADIUS: 30,
    JUNCTION_RADIUS: 14,

    // Polilínea de carreteras, empalmes y destrucción
    ROAD_SAMPLE_DIST: 14,
    ROAD_HIT_DIST: 24,
    ROAD_SNAP_DIST: 26,
    ROAD_COST_PER_PX: 1 / 40,
    ROAD_MIN_COST: 2,

    // Economía por periodos de 5 segundos
    PAYOUT_INTERVAL_SEC: 5.0,
    STARTING_MONEY: 40,
    STARTING_VALUE: 2, // 2 es múltiplo de 2 y ya es primo (paga +2 / 5s desde el inicio)

    // Fábricas divisoras por número primo (÷2, ÷3, ÷5, ÷7)
    FACTORY_TYPES: ['div2', 'div3', 'div5', 'div7'],
    FACTORY_DIVISORS: {
      div2: 2,
      div3: 3,
      div5: 5,
      div7: 7
    },

    BUILDING_COSTS: {
      div2: 16,
      div3: 18,
      div5: 20,
      div7: 22
    },

    DEMOLISH_ROAD_COST: 0,

    // Metas de victoria ajustadas a ingresos por venta de números primos cada 5s
    GOALS: [
      { value: 250,  label: '250',   tag: 'Rápida' },
      { value: 600,  label: '600',   tag: 'Estándar', default: true },
      { value: 1500, label: '1.500', tag: 'Épica' },
      { value: 0,    label: '∞',     tag: 'Libre' }
    ],

    // Grupos de yacimientos compuestos (todos múltiplos de 2, 3, 5 y/o 7 reducibles a primos)
    // En cada partida se eligen 8 yacimientos equilibrados (4 por lado: 2 fáciles, 1 medio, 1 grande)
    DEPOSIT_TIERS: {
      easy: [14, 15, 21, 22, 26, 33, 34, 35, 39, 55, 65, 77, 91],
      mid:  [30, 42, 66, 70, 78, 102, 110, 114, 133, 154],
      high: [161, 174, 186, 210, 230, 273, 290, 310, 399]
    },

    // Posición de la Ciudad Central y las 2 minas iniciales de 2
    CITY_POS: { x: 800, y: 450 },
    STARTING_MINES: {
      1: { x: 520, y: 450, value: 2 },
      2: { x: 1080, y: 450, value: 2 }
    },

    PLAYERS: {
      0: {
        name: 'Ciudad Central',
        short: 'CIUDAD',
        color: '#f59e0b',
        dark: '#92400e',
        light: '#fef3c7',
        ring: '#fde047'
      },
      1: {
        name: 'Jugador 1',
        short: 'J1',
        color: '#2563eb',
        dark: '#1e3a8a',
        light: '#dbeafe',
        ring: '#60a5fa',
        track: '#3b82f6'
      },
      2: {
        name: 'Jugador 2',
        short: 'J2',
        color: '#dc2626',
        dark: '#7f1d1d',
        light: '#fee2e2',
        ring: '#f87171',
        track: '#ef4444'
      }
    },

    BUILDING_NAMES: {
      city: 'Ciudad Central PrimoPolis',
      mine: 'Mina de Compuestos',
      div2: 'Fábrica Divisora (÷2)',
      div3: 'Fábrica Divisora (÷3)',
      div5: 'Fábrica Divisora (÷5)',
      div7: 'Fábrica Divisora (÷7)',
      junction: 'Empalme de Carreteras'
    },

    isPrime,
    maxPrimeFactor,

    isFactoryType(type) {
      return type === 'div2' || type === 'div3' || type === 'div5' || type === 'div7';
    },

    // Coste de mina equilibrado según el mayor factor primo extraíble (entre 12 y 41 monedas)
    getMineCost(value) {
      if (value === 2) return 12;
      return 10 + maxPrimeFactor(value);
    },

    getNodeRadius(node) {
      if (!node) return this.BUILDING_RADIUS;
      if (node.type === 'city') return this.CITY_RADIUS;
      if (node.type === 'junction') return this.JUNCTION_RADIUS;
      return this.BUILDING_RADIUS;
    },

    formatNumber(n) {
      if (!Number.isFinite(n)) return '∞';
      return Math.floor(n).toLocaleString('es-ES');
    }
  };

  root.PrimoConfig = PrimoConfig;
})(typeof window !== 'undefined' ? window : globalThis);
