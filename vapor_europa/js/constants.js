/**
 * vapor_europa/js/constants.js
 * ============================================================================
 * CONSTANTES, COLORES DE VAGONES, COMPAÑÍAS FERROVIARIAS STEAMPUNK Y HELPERS
 * ============================================================================
 */
(function (root) {
  'use strict';

  const WAGON_COLORS = [
    'pink', 'white', 'blue', 'yellow', 'orange', 'black', 'red', 'green'
  ];

  const ALL_CARD_TYPES = [...WAGON_COLORS, 'loco'];

  const CARD_DEFS = {
    pink: {
      id: 'pink',
      name: 'Salón Imperial',
      short: 'Rosa',
      hex: '#d9468f',
      light: '#f9a8d4',
      dark: '#831843',
      text: '#fff5f9',
      symbol: '✦',
      wagonLabel: 'Vagón Salón'
    },
    white: {
      id: 'white',
      name: 'Vapor Ártico',
      short: 'Blanco',
      hex: '#e7e2d4',
      light: '#ffffff',
      dark: '#8f8773',
      text: '#1f1912',
      symbol: '❖',
      wagonLabel: 'Vagón Blanco'
    },
    blue: {
      id: 'blue',
      name: 'Acero Cobalto',
      short: 'Azul',
      hex: '#2563eb',
      light: '#93c5fd',
      dark: '#1e3a8a',
      text: '#eff6ff',
      symbol: '◆',
      wagonLabel: 'Vagón Azul'
    },
    yellow: {
      id: 'yellow',
      name: 'Latón Dorado',
      short: 'Amarillo',
      hex: '#eab308',
      light: '#fef08a',
      dark: '#854d0e',
      text: '#1c1406',
      symbol: '☀',
      wagonLabel: 'Vagón Latón'
    },
    orange: {
      id: 'orange',
      name: 'Cobre Fundido',
      short: 'Naranja',
      hex: '#ea580c',
      light: '#fdba74',
      dark: '#7c2d12',
      text: '#fff7ed',
      symbol: '▲',
      wagonLabel: 'Vagón Cobre'
    },
    black: {
      id: 'black',
      name: 'Hulla y Carbón',
      short: 'Negro',
      hex: '#2c2926',
      light: '#78716c',
      dark: '#0f0d0b',
      text: '#f5f0e6',
      symbol: '■',
      wagonLabel: 'Vagón Carbón'
    },
    red: {
      id: 'red',
      name: 'Caldera Rubí',
      short: 'Rojo',
      hex: '#c92a2a',
      light: '#fca5a5',
      dark: '#691212',
      text: '#fff5f5',
      symbol: '●',
      wagonLabel: 'Vagón Rubí'
    },
    green: {
      id: 'green',
      name: 'Cardenillo',
      short: 'Verde',
      hex: '#1b8a5a',
      light: '#86efac',
      dark: '#0e4a30',
      text: '#ecfdf5',
      symbol: '✚',
      wagonLabel: 'Vagón Esmeralda'
    },
    loco: {
      id: 'loco',
      name: 'Locomotora Éter',
      short: 'Comodín',
      hex: '#d4a14c',
      light: '#fde68a',
      dark: '#78350f',
      text: '#1b1106',
      symbol: '🚂',
      wagonLabel: 'Locomotora'
    },
    gray: {
      id: 'gray',
      name: 'Cualquier Color',
      short: 'Gris',
      hex: '#8a8275',
      light: '#c9c1b2',
      dark: '#4a443b',
      text: '#faf6ee',
      symbol: '⚙',
      wagonLabel: 'Ruta Libre'
    }
  };

  // Puntos por longitud de ruta (reglas oficiales de Viajeros al Tren: Europa)
  const ROUTE_POINTS = {
    1: 1,
    2: 2,
    3: 4,
    4: 7,
    5: 10,
    6: 15,
    8: 21
  };

  // Compañías ferroviarias Steampunk (hasta 5 jugadores)
  const COMPANIES = [
    {
      key: 'albion',
      name: 'Expreso de Albión',
      shortName: 'Albión',
      color: '#dc2626',
      light: '#fca5a5',
      dark: '#7f1d1d',
      emblem: '⚙️',
      motto: 'Presión, Acero y Niebla'
    },
    {
      key: 'lumiere',
      name: 'Compañía Lumière',
      shortName: 'Lumière',
      color: '#2563eb',
      light: '#93c5fd',
      dark: '#1e3a8a',
      emblem: '🧭',
      motto: 'Vapor hacia las Estrellas'
    },
    {
      key: 'kronos',
      name: 'Ferrocarriles Kronos',
      shortName: 'Kronos',
      color: '#16a34a',
      light: '#86efac',
      dark: '#14532d',
      emblem: '🕰️',
      motto: 'Precisión de Engranaje'
    },
    {
      key: 'aurelia',
      name: 'Línea Imperial Aurelia',
      shortName: 'Aurelia',
      color: '#eab308',
      light: '#fef08a',
      dark: '#713f12',
      emblem: '👑',
      motto: 'Oro, Latón y Vía Libre'
    },
    {
      key: 'valkiria',
      name: 'Consorcio Valquiria',
      shortName: 'Valquiria',
      color: '#a855f7',
      light: '#d8b4fe',
      dark: '#581c87',
      emblem: '⚡',
      motto: 'Dominio del Éter Norteño'
    }
  ];

  // Costes de las 3 estaciones (1.ª = 1 carta, 2.ª = 2 iguales, 3.ª = 3 iguales)
  const STATION_COSTS = [1, 2, 3];
  const MAX_STATIONS = 3;
  const UNUSED_STATION_POINTS = 4;
  const LONGEST_PATH_BONUS = 10;

  function emptyHand() {
    const h = {};
    ALL_CARD_TYPES.forEach((c) => { h[c] = 0; });
    return h;
  }

  function totalCards(hand) {
    if (!hand) return 0;
    return ALL_CARD_TYPES.reduce((acc, c) => acc + (hand[c] || 0), 0);
  }

  function routePoints(len) {
    return ROUTE_POINTS[len] || len;
  }

  /**
   * Genera una ilustración SVG victoriana compacta para una carta de vagón o locomotora
   */
  function cardArtSVG(colorId) {
    const d = CARD_DEFS[colorId] || CARD_DEFS.gray;
    if (colorId === 'loco') {
      return `
        <svg viewBox="0 0 96 54" class="wagon-svg" aria-hidden="true">
          <defs>
            <linearGradient id="locoGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ec4899"/>
              <stop offset="28%" stop-color="#f59e0b"/>
              <stop offset="56%" stop-color="#10b981"/>
              <stop offset="82%" stop-color="#3b82f6"/>
              <stop offset="100%" stop-color="#a855f7"/>
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="92" height="50" rx="6" fill="url(#locoGrad)" opacity="0.24"/>
          <!-- Humo de vapor -->
          <circle cx="24" cy="11" r="4.5" fill="#fef3c7" opacity="0.78"/>
          <circle cx="33" cy="9" r="3.5" fill="#fde68a" opacity="0.58"/>
          <circle cx="41" cy="11" r="2.6" fill="#fef3c7" opacity="0.42"/>
          <!-- Caldera steampunk de latón -->
          <rect x="18" y="18" width="44" height="20" rx="5" fill="#b45309" stroke="#fde68a" stroke-width="1.8"/>
          <rect x="22" y="21" width="36" height="5" rx="2" fill="#f59e0b" opacity="0.8"/>
          <!-- Chimenea -->
          <path d="M23 18 L21 11 L29 11 L27 18 Z" fill="#451a03" stroke="#fde68a" stroke-width="1.4"/>
          <!-- Cabina -->
          <rect x="58" y="12" width="22" height="26" rx="3" fill="#78350f" stroke="#fde68a" stroke-width="1.8"/>
          <rect x="63" y="16" width="12" height="9" rx="1.5" fill="#fef08a"/>
          <!-- Paragolpes frontal -->
          <polygon points="10,38 18,26 18,38" fill="#d97706" stroke="#fef08a" stroke-width="1.3"/>
          <!-- Ruedas de engranaje -->
          <circle cx="27" cy="40" r="6.5" fill="#291608" stroke="#fde68a" stroke-width="2"/>
          <circle cx="27" cy="40" r="2.2" fill="#f59e0b"/>
          <circle cx="46" cy="40" r="6.5" fill="#291608" stroke="#fde68a" stroke-width="2"/>
          <circle cx="46" cy="40" r="2.2" fill="#f59e0b"/>
          <circle cx="68" cy="40" r="6.5" fill="#291608" stroke="#fde68a" stroke-width="2"/>
          <circle cx="68" cy="40" r="2.2" fill="#f59e0b"/>
          <line x1="27" y1="40" x2="68" y2="40" stroke="#fde68a" stroke-width="1.8"/>
        </svg>
      `;
    }

    return `
      <svg viewBox="0 0 96 54" class="wagon-svg" aria-hidden="true">
        <rect x="10" y="14" width="76" height="24" rx="5" fill="${d.hex}" stroke="${d.light}" stroke-width="2"/>
        <rect x="14" y="10" width="68" height="5" rx="2.5" fill="${d.dark}" stroke="${d.light}" stroke-width="1.2"/>
        <!-- Ventanas victorianas con arcos de latón -->
        <rect x="18" y="19" width="12" height="10" rx="3" fill="#fef3c7" stroke="#d4a14c" stroke-width="1.3"/>
        <rect x="35" y="19" width="12" height="10" rx="3" fill="#fef3c7" stroke="#d4a14c" stroke-width="1.3"/>
        <rect x="52" y="19" width="12" height="10" rx="3" fill="#fef3c7" stroke="#d4a14c" stroke-width="1.3"/>
        <rect x="69" y="19" width="10" height="10" rx="3" fill="#fef3c7" stroke="#d4a14c" stroke-width="1.3"/>
        <!-- Franja de latón -->
        <line x1="12" y1="33" x2="84" y2="33" stroke="#f7dc88" stroke-width="1.6" opacity="0.85"/>
        <!-- Ruedas -->
        <circle cx="24" cy="41" r="5.5" fill="#1c120b" stroke="#d4a14c" stroke-width="1.8"/>
        <circle cx="24" cy="41" r="2" fill="#f7dc88"/>
        <circle cx="72" cy="41" r="5.5" fill="#1c120b" stroke="#d4a14c" stroke-width="1.8"/>
        <circle cx="72" cy="41" r="2" fill="#f7dc88"/>
        <rect x="6" y="34" width="84" height="3" rx="1.5" fill="#78501c"/>
      </svg>
    `;
  }

  root.VaporConst = {
    WAGON_COLORS,
    ALL_CARD_TYPES,
    CARD_DEFS,
    ROUTE_POINTS,
    COMPANIES,
    STATION_COSTS,
    MAX_STATIONS,
    UNUSED_STATION_POINTS,
    LONGEST_PATH_BONUS,
    emptyHand,
    totalCards,
    routePoints,
    cardArtSVG
  };
})(typeof window !== 'undefined' ? window : globalThis);
