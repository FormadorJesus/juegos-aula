/**
 * invasion_alien/data/config.js
 * ============================================================================
 * CONFIGURACIÓN CENTRAL DE "INVASIÓN ALIEN: TORRES DE ENERGÍA"
 * ============================================================================
 */
(function (root) {
  'use strict';

  const ALIEN_CONFIG = {
    id: 'invasion_alien',
    titulo: 'Invasión Alien: Torres de Energía',
    tituloCorto: 'INVASIÓN ALIEN',
    icono: '🛸',
    maxEnergy: 8,
    laneCount: 4,

    // Modos de velocidad base (siempre con dificultad creciente por oleadas)
    dificultades: [
      {
        id: 'cadete',
        label: '🟢 Cadete',
        desc: 'Descenso más pausado (ideal para problemas largos)',
        speedMult: 0.76,
        spawnMult: 1.24,
        pointsMult: 1.0
      },
      {
        id: 'estandar',
        label: '🟡 Estándar',
        desc: 'Ritmo equilibrado de aula con oleadas crecientes',
        speedMult: 1.0,
        spawnMult: 1.0,
        pointsMult: 1.0
      },
      {
        id: 'comandante',
        label: '🔴 Comandante',
        desc: 'Invasión intensa para expertos del cálculo',
        speedMult: 1.28,
        spawnMult: 0.82,
        pointsMult: 1.2
      }
    ],

    // Paletas de color para el equipo / base / torres
    paletas: [
      { id: 'cobalto', nombre: 'Plasma Azul', main: '#0ea5e9', light: '#7dd3fc', dark: '#0369a1', glow: '#38bdf8' },
      { id: 'esmeralda', nombre: 'Reactor Verde', main: '#10b981', light: '#6ee7b7', dark: '#047857', glow: '#34d399' },
      { id: 'ambar', nombre: 'Solar Dorado', main: '#f59e0b', light: '#fde047', dark: '#b45309', glow: '#fbbf24' },
      { id: 'carmesi', nombre: 'Furia Carmesí', main: '#f43f5e', light: '#fda4af', dark: '#be123c', glow: '#fb7185' },
      { id: 'amatista', nombre: 'Nébula Violeta', main: '#a855f7', light: '#d8b4fe', dark: '#6b21a8', glow: '#c084fc' },
      { id: 'titanio', nombre: 'Acero Blanco', main: '#94a3b8', light: '#f1f5f9', dark: '#475569', glow: '#cbd5e1' }
    ],

    // Modelos visuales pixel-art de las torres defensivas
    modelosTorre: [
      { id: 'centinela', nombre: 'Centinela', icono: '🗼', desc: 'Cañón de pulso equilibrado' },
      { id: 'valkiria', nombre: 'Valkiria', icono: '🚀', desc: 'Doble lanzador aerodinámico' },
      { id: 'tesla', nombre: 'Tesla', icono: '⚡', desc: 'Bobina de arco electromagnético' },
      { id: 'titan', nombre: 'Titán', icono: '🛡️', desc: 'Fortaleza blindada pesada' }
    ],

    // Emblemas de comandante / base
    emblemas: [
      { id: 'estrella', nombre: 'Estrella', icono: '⭐' },
      { id: 'rayo', nombre: 'Rayo', icono: '⚡' },
      { id: 'escudo', nombre: 'Escudo', icono: '🛡️' },
      { id: 'cohete', nombre: 'Cohete', icono: '🚀' }
    ],

    nombresDefecto: ['Comandante Nova', 'Capitana Vega', 'Piloto Orión', 'Ingeniera Lyra'],

    ejerciciosDefault: {
      temas: ['enteros'],
      nivel: '1eso',
      tipo: 'mixto'
    },

    // =========================================================================
    // TIPOS DE ALIENÍGENAS INVASORES (CON RESISTENCIAS Y VELOCIDADES DIVERSAS)
    // =========================================================================
    aliens: {
      scout: {
        id: 'scout',
        nombre: 'Explorador',
        hp: 2,
        speed: 0.029,       // fracción del carril por segundo (~34s en estándar)
        points: 15,
        minWave: 1,
        weight: 45,
        colors: { main: '#22c55e', light: '#86efac', dark: '#14532d', eye: '#fde047', accent: '#4ade80' }
      },
      raider: {
        id: 'raider',
        nombre: 'Dron Veloz',
        hp: 2,
        speed: 0.043,       // rápido (~23s)
        points: 22,
        minWave: 2,
        weight: 26,
        colors: { main: '#f97316', light: '#fdba74', dark: '#9a3412', eye: '#fef08a', accent: '#ef4444' }
      },
      tank: {
        id: 'tank',
        nombre: 'Acorazado',
        hp: 5,
        speed: 0.020,       // lento y muy resistente (~50s)
        points: 38,
        minWave: 2,
        weight: 22,
        colors: { main: '#9333ea', light: '#d8b4fe', dark: '#581c87', eye: '#38bdf8', accent: '#c084fc' }
      },
      shielded: {
        id: 'shielded',
        nombre: 'Escudado',
        hp: 4,
        armor: 2,           // escudo energético adicional visible en cyan
        speed: 0.025,
        points: 45,
        minWave: 3,
        weight: 18,
        colors: { main: '#0284c7', light: '#7dd3fc', dark: '#0c4a6e', eye: '#f43f5e', accent: '#22d3ee' }
      },
      stalker: {
        id: 'stalker',
        nombre: 'Mantis',
        hp: 4,
        speed: 0.032,       // acelera a pulsos
        pulseSpeed: true,
        points: 48,
        minWave: 4,
        weight: 16,
        colors: { main: '#ec4899', light: '#f9a8d4', dark: '#831843', eye: '#a3e635', accent: '#f472b6' }
      },
      boss: {
        id: 'boss',
        nombre: 'Nave Nodriza',
        hp: 11,
        armor: 3,
        speed: 0.0155,      // avance lento pero colosal
        points: 110,
        minWave: 4,
        isBoss: true,
        weight: 0,          // aparece en oleadas de jefe
        colors: { main: '#dc2626', light: '#fca5a5', dark: '#7f1d1d', eye: '#fde047', accent: '#f59e0b' }
      }
    },

    // =========================================================================
    // ÁRBOL DE MEJORAS POR TORRE (GASTANDO PUNTOS DE ALIENÍGENAS DERRIBADOS)
    // =========================================================================
    mejoras: {
      power: {
        id: 'power',
        nombre: 'Potencia de Fuego',
        icono: '💥',
        color: '#f59e0b',
        maxLevel: 4,
        costs: [25, 50, 85, 130],
        resumen(lv) {
          return `Aumenta +1 el daño de disparo (Nivel ${lv + 1} → +${lv + 1} daño extra).`;
        }
      },
      cryo: {
        id: 'cryo',
        nombre: 'Rayo Congelante',
        icono: '❄️',
        color: '#38bdf8',
        maxLevel: 2,
        costs: [35, 75],
        resumen(lv) {
          return lv === 0
            ? 'Reduce −1 el daño (mín. 1), pero congela al alien (−65% velocidad durante 7 s).'
            : 'Escarcha intensa: −75% velocidad durante 10 s y congela también al alien más cercano del carril.';
        }
      },
      poison: {
        id: 'poison',
        nombre: 'Munición Venenosa',
        icono: '☠️',
        color: '#a3e635',
        maxLevel: 2,
        costs: [40, 80],
        resumen(lv) {
          return lv === 0
            ? 'Envenena al alienígena: recibe daño continuo (0.65 HP/s durante 8 s).'
            : 'Veneno corrosivo: 1.15 HP/s durante 10 s y salpica veneno a aliens cercanos del carril.';
        }
      },
      linkLeft: {
        id: 'linkLeft',
        nombre: 'Enlace Izquierdo',
        icono: '⬅️',
        color: '#c084fc',
        maxLevel: 1,
        costs: [60],
        resumen() {
          return 'Al disparar esta torre, dispara también automáticamente la torre de su izquierda sin gastar energía extra.';
        }
      },
      linkRight: {
        id: 'linkRight',
        nombre: 'Enlace Derecho',
        icono: '➡️',
        color: '#c084fc',
        maxLevel: 1,
        costs: [60],
        resumen() {
          return 'Al disparar esta torre, dispara también automáticamente la torre de su derecha sin gastar energía extra.';
        }
      },
      pierce: {
        id: 'pierce',
        nombre: 'Láser Perforante',
        icono: '⚡',
        color: '#fde047',
        maxLevel: 2,
        costs: [55, 95],
        resumen(lv) {
          return lv === 0
            ? 'El disparo atraviesa al primer invasor y golpea también al siguiente en el mismo carril.'
            : 'Haz completo: atraviesa a TODOS los alienígenas alineados en este carril.';
        }
      }
    }
  };

  root.ALIEN_CONFIG = ALIEN_CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
