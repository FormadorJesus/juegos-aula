/**
 * primopolis/data/config.js
 * ============================================================================
 * CONFIGURACIÓN, ECONOMÍA EQUILIBRADA (CICLOS DE 5s) Y CONSTANTES DEL MUNDO
 * ============================================================================
 */
(function (root) {
  'use strict';

  const PrimoConfig = {
    // Dimensiones del mundo virtual (16:9 pizarra digital)
    WORLD_W: 1600,
    WORLD_H: 900,

    // Radios de colisión y dibujado
    CITY_RADIUS: 56,
    BUILDING_RADIUS: 35,
    DEPOSIT_RADIUS: 29,

    // Polilínea de carreteras y destrucción
    ROAD_SAMPLE_DIST: 14,
    ROAD_HIT_DIST: 22,
    ROAD_COST_PER_PX: 1 / 35, // ~6-10 monedas por vía corta/media
    ROAD_MIN_COST: 2,

    // Economía por periodos de 5 segundos
    PAYOUT_INTERVAL_SEC: 5.0,
    STARTING_MONEY: 40,
    STARTING_PRIME: 2,

    // Precios ajustados para viabilidad con ingresos cada 5 segundos
    MINE_BASE_COST: 8,
    MINE_PRIME_MULT: 2, // Coste mina = 8 + p * 2 (p=2 -> 12, p=3 -> 14, p=5 -> 18, p=7 -> 22, p=11 -> 30, p=13 -> 34)

    BUILDING_COSTS: {
      square: 24,   // x²
      multiply: 35, // A×B
      cube: 75      // x³
    },

    DEMOLISH_ROAD_COST: 0, // Gratis para poder redirigir cadenas sin bloqueos

    // Metas de victoria ajustadas a la economía de 5 segundos
    GOALS: [
      { value: 500,   label: '500',    tag: 'Rápida' },
      { value: 2000,  label: '2.000',  tag: 'Estándar', default: true },
      { value: 10000, label: '10.000', tag: 'Épica' },
      { value: 0,     label: '∞',      tag: 'Libre' }
    ],

    // Reserva de yacimientos primos adicionales (además de las 2 minas iniciales de 2)
    EXTRA_PRIME_POOL: [
      2, 2, 2,
      3, 3, 3, 3,
      5, 5, 5,
      7, 7, 7,
      11, 11,
      13
    ],

    // Posición de la Ciudad Central y las minas iniciales simétricas
    CITY_POS: { x: 800, y: 450 },
    STARTING_MINES: {
      1: { x: 530, y: 450, prime: 2 },
      2: { x: 1070, y: 450, prime: 2 }
    },

    // Datos visuales de jugadores y Ciudad Central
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
      mine: 'Mina de Primos',
      square: 'Fábrica Cuadrado (x²)',
      cube: 'Fábrica Cubo (x³)',
      multiply: 'Fábrica Multiplicadora (A×B)'
    },

    TOOL_HINTS: {
      mine: '⛏️ Toca un yacimiento primo libre para construir una Mina (Coste: 8 + primo × 2).',
      square: '🟦 Toca terreno libre para construir una Fábrica Cuadrado x² (Coste: 24).',
      cube: '🟪 Toca terreno libre para construir una Fábrica Cubo x³ (Coste: 75).',
      multiply: '🟩 Toca terreno libre para construir una Fábrica Multiplicadora A×B (Coste: 35).',
      road: '🛤️ Arrastra desde tu Mina/Fábrica hasta otra Fábrica tuya o hasta la Ciudad Central SIN cruzar vías.',
      demolish: '🧨 Toca cualquiera de tus carreteras (o vías grises inactivas de tus edificios) para destruirla gratis.',
      buy: '💰 Toca cualquier Mina o Fábrica del rival para comprarla al DOBLE de su precio actual.'
    },

    getMineCost(prime) {
      return this.MINE_BASE_COST + prime * this.MINE_PRIME_MULT;
    },

    getNodeRadius(node) {
      return node && node.type === 'city' ? this.CITY_RADIUS : this.BUILDING_RADIUS;
    },

    formatNumber(n) {
      if (!Number.isFinite(n)) return '∞';
      if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
      if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
      return Math.floor(n).toLocaleString('es-ES');
    }
  };

  root.PrimoConfig = PrimoConfig;
})(typeof window !== 'undefined' ? window : globalThis);
