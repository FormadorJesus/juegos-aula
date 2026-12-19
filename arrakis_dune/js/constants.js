/**
 * arrakis_dune/js/constants.js
 * Constantes de reglas, recursos, terrenos, Casas Nobles, costes, cartas de Intriga
 * y distribución teórica de probabilidad de 2 dados (2d6).
 */
(function (root) {
  'use strict';

  const RESOURCES = {
    especia: {
      id: 'especia',
      name: 'Especia',
      fullName: 'Especia Melange',
      catanRef: 'Trigo',
      emoji: '🟠',
      short: 'ESP',
      color: '#f59e0b',
      bg: '#451a03',
      border: '#fbbf24',
      text: '#fef3c7'
    },
    agua: {
      id: 'agua',
      name: 'Agua',
      fullName: 'Agua de Trampa',
      catanRef: 'Madera',
      emoji: '💧',
      short: 'AGU',
      color: '#0ea5e9',
      bg: '#082f49',
      border: '#38bdf8',
      text: '#e0f2fe'
    },
    plastiacero: {
      id: 'plastiacero',
      name: 'Plastiacero',
      fullName: 'Plastiacero',
      catanRef: 'Arcilla',
      emoji: '🧱',
      short: 'PLA',
      color: '#ea580c',
      bg: '#431407',
      border: '#fb923c',
      text: '#ffedd5'
    },
    cristal: {
      id: 'cristal',
      name: 'Cristal',
      fullName: 'Cristal Crys',
      catanRef: 'Mineral',
      emoji: '💎',
      short: 'CRI',
      color: '#94a3b8',
      bg: '#1e293b',
      border: '#cbd5e1',
      text: '#f1f5f9'
    },
    destiltraje: {
      id: 'destiltraje',
      name: 'Destiltraje',
      fullName: 'Destiltrajes Fremen',
      catanRef: 'Lana',
      emoji: '🧥',
      short: 'DES',
      color: '#84cc16',
      bg: '#1a2e05',
      border: '#a3e635',
      text: '#ecfccb'
    }
  };

  const RESOURCE_IDS = ['especia', 'agua', 'plastiacero', 'cristal', 'destiltraje'];

  const TERRAINS = {
    especia: {
      id: 'especia',
      label: 'Dunas de Especia',
      resource: 'especia',
      count: 4,
      base: '#d97706',
      light: '#fbbf24',
      dark: '#92400e',
      accent: '#fde047'
    },
    agua: {
      id: 'agua',
      label: 'Pozos de Agua',
      resource: 'agua',
      count: 4,
      base: '#0284c7',
      light: '#38bdf8',
      dark: '#075985',
      accent: '#bae6fd'
    },
    plastiacero: {
      id: 'plastiacero',
      label: 'Muro Escudo',
      resource: 'plastiacero',
      count: 3,
      base: '#b45309',
      light: '#ea580c',
      dark: '#7c2d12',
      accent: '#fdba74'
    },
    cristal: {
      id: 'cristal',
      label: 'Cordillera Crys',
      resource: 'cristal',
      count: 3,
      base: '#475569',
      light: '#94a3b8',
      dark: '#1e293b',
      accent: '#e2e8f0'
    },
    destiltraje: {
      id: 'destiltraje',
      label: 'Oasis Fremen',
      resource: 'destiltraje',
      count: 4,
      base: '#4d7c0f',
      light: '#84cc16',
      dark: '#365314',
      accent: '#d9f99d'
    },
    desierto: {
      id: 'desierto',
      label: 'Desierto Profundo',
      resource: null,
      count: 1,
      base: '#c9a66b',
      light: '#e6cb99',
      dark: '#8c6d3f',
      accent: '#fef3c7'
    }
  };

  const COMMANDER_ART_READY = false;

  const HOUSES = [
    {
      id: 0,
      key: 'atreides',
      name: 'Casa Atreides',
      shortName: 'Atreides',
      leaderTitleM: 'Duque',
      leaderTitleF: 'Duquesa',
      emblem: '🦅',
      color: '#10b981',
      dark: '#047857',
      light: '#6ee7b7',
      bgSoft: 'rgba(16, 185, 129, 0.16)'
    },
    {
      id: 1,
      key: 'harkonnen',
      name: 'Casa Harkonnen',
      shortName: 'Harkonnen',
      leaderTitleM: 'Barón',
      leaderTitleF: 'Baronesa',
      emblem: '🦂',
      color: '#ef4444',
      dark: '#991b1b',
      light: '#fca5a5',
      bgSoft: 'rgba(239, 68, 68, 0.16)'
    },
    {
      id: 2,
      key: 'fremen',
      name: 'Fremen de Sietch',
      shortName: 'Fremen',
      leaderTitleM: 'Naib',
      leaderTitleF: 'Sayyadina',
      emblem: '🌊',
      color: '#0ea5e9',
      dark: '#0369a1',
      light: '#7dd3fc',
      bgSoft: 'rgba(14, 165, 233, 0.16)'
    },
    {
      id: 3,
      key: 'corrino',
      name: 'Casa Corrino',
      shortName: 'Corrino',
      leaderTitleM: 'Emperador',
      leaderTitleF: 'Emperatriz',
      emblem: '🦁',
      color: '#f59e0b',
      dark: '#b45309',
      light: '#fde047',
      bgSoft: 'rgba(245, 158, 11, 0.16)'
    }
  ];

  function getHouseByKey(key) {
    return HOUSES.find((h) => h.key === key) || HOUSES[0];
  }

  function getLeaderTitle(houseKey, gender) {
    const h = getHouseByKey(houseKey);
    return gender === 'f' ? h.leaderTitleF : h.leaderTitleM;
  }

  function getHousePortrait(houseKey, gender) {
    const k = houseKey || 'atreides';
    if (COMMANDER_ART_READY) {
      return `./assets/commanders/${k}_${gender === 'f' ? 'f' : 'm'}.jpg`;
    }
    return `./assets/houses/${k}.jpg`;
  }

  const COSTS = {
    route: { agua: 1, plastiacero: 1 },
    sietch: { agua: 1, plastiacero: 1, destiltraje: 1, especia: 1 },
    ciudadela: { especia: 2, cristal: 3 },
    intriga: { especia: 1, destiltraje: 1, cristal: 1 }
  };

  const LIMITS = {
    routes: 15,
    sietches: 5,
    ciudadelas: 4
  };

  const NUMBER_TOKENS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

  // Puntos de probabilidad (combinaciones sobre 36 en 2d6)
  const DICE_PIPS = {
    2: 1, 3: 2, 4: 3, 5: 4, 6: 5,
    7: 6,
    8: 5, 9: 4, 10: 3, 11: 2, 12: 1
  };

  const PORT_DEFINITIONS = [
    { type: '3:1', resource: null, label: '3:1' },
    { type: '2:1', resource: 'especia', label: '2:1' },
    { type: '3:1', resource: null, label: '3:1' },
    { type: '2:1', resource: 'agua', label: '2:1' },
    { type: '2:1', resource: 'plastiacero', label: '2:1' },
    { type: '3:1', resource: null, label: '3:1' },
    { type: '2:1', resource: 'cristal', label: '2:1' },
    { type: '3:1', resource: null, label: '3:1' },
    { type: '2:1', resource: 'destiltraje', label: '2:1' }
  ];

  const INTRIGA_TYPES = {
    fedaykin: {
      id: 'fedaykin',
      name: 'Guerrero Fedaykin',
      icon: '⚔️',
      desc: 'Mueve a Shai-Hulud a otro hexágono y roba 1 recurso a una Casa vecina. Cuenta para el Ejército Fedaykin (+2 PV).',
      count: 14
    },
    vp: {
      id: 'vp',
      name: 'Legado Imperial',
      icon: '👑',
      desc: 'Otorga +1 Punto de Victoria secreto automáticamente al acercarte al trono de Arrakis.',
      count: 5,
      titles: [
        'Palacio de Arrakeen',
        'Archivo Bene Gesserit',
        'Voto del Landsraad',
        'Templo de Muad\'Dib',
        'Crucero de la Cofradía'
      ]
    },
    rutas: {
      id: 'rutas',
      name: 'Rutas del Desierto',
      icon: '🛤️',
      desc: 'Construye inmediatamente 2 Rutas de Caravana gratis en el tablero.',
      count: 2
    },
    hallazgo: {
      id: 'hallazgo',
      name: 'Hallazgo de Especia',
      icon: '✨',
      desc: 'Toma 2 recursos cualesquiera de tu elección directamente de la reserva de Arrakis.',
      count: 2
    },
    monopolio: {
      id: 'monopolio',
      name: 'Monopolio CHOAM',
      icon: '⚖️',
      desc: 'Elige 1 tipo de recurso: todas las demás Casas deben entregarte todas las cartas que tengan de ese recurso.',
      count: 2
    }
  };

  function emptyHand() {
    return { especia: 0, agua: 0, plastiacero: 0, cristal: 0, destiltraje: 0 };
  }

  function totalCards(hand) {
    let sum = 0;
    for (let i = 0; i < RESOURCE_IDS.length; i++) {
      sum += hand[RESOURCE_IDS[i]] || 0;
    }
    return sum;
  }

  function canAfford(hand, cost) {
    const keys = Object.keys(cost);
    for (let i = 0; i < keys.length; i++) {
      const r = keys[i];
      if ((hand[r] || 0) < cost[r]) return false;
    }
    return true;
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  root.DuneConst = {
    RESOURCES,
    RESOURCE_IDS,
    TERRAINS,
    HOUSES,
    COMMANDER_ART_READY,
    getLeaderTitle,
    getHousePortrait,
    COSTS,
    LIMITS,
    NUMBER_TOKENS,
    DICE_PIPS,
    PORT_DEFINITIONS,
    INTRIGA_TYPES,
    emptyHand,
    totalCards,
    canAfford,
    shuffle
  };
})(typeof window !== 'undefined' ? window : globalThis);
