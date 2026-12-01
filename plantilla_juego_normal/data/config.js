/**
 * plantilla_juego_normal/data/config.js
 * ============================================================================
 * ARCHIVO CENTRAL DE CONFIGURACIÓN DEL JUEGO NORMAL 16-BIT
 * ============================================================================
 * Para crear un nuevo Juego Normal rápidamente, modifica principalmente este
 * archivo y los sprites en js/pixel-art.js (y opcionalmente añade fondos en
 * js/fondos.js o reglas propias en js/juego.js).
 */
(function (root) {
  'use strict';

  const TEAM_PALETTES = [
    {
      id: 'carmesi',
      nombre: 'Carmesí',
      main: '#dc2626',
      light: '#f87171',
      dark: '#991b1b',
      accent: '#fde047',
      glow: 'rgba(239, 68, 68, 0.35)'
    },
    {
      id: 'zafiro',
      nombre: 'Zafiro',
      main: '#2563eb',
      light: '#60a5fa',
      dark: '#1e3a8a',
      accent: '#38bdf8',
      glow: 'rgba(37, 99, 235, 0.35)'
    },
    {
      id: 'esmeralda',
      nombre: 'Esmeralda',
      main: '#059669',
      light: '#34d399',
      dark: '#065f46',
      accent: '#bef264',
      glow: 'rgba(16, 185, 129, 0.35)'
    },
    {
      id: 'ambar',
      nombre: 'Ámbar',
      main: '#d97706',
      light: '#fbbf24',
      dark: '#92400e',
      accent: '#fef08a',
      glow: 'rgba(245, 158, 11, 0.35)'
    },
    {
      id: 'turquesa',
      nombre: 'Turquesa',
      main: '#0891b2',
      light: '#22d3ee',
      dark: '#164e63',
      accent: '#a5f3fc',
      glow: 'rgba(6, 182, 212, 0.35)'
    },
    {
      id: 'coral',
      nombre: 'Coral',
      main: '#e11d48',
      light: '#fb7185',
      dark: '#881337',
      accent: '#fed7aa',
      glow: 'rgba(225, 29, 72, 0.35)'
    }
  ];

  const SKIN_TONES = [
    { id: 'clara',  nombre: 'Clara',  base: '#f6d1b1', light: '#ffe8d1', shadow: '#d19b74' },
    { id: 'media',  nombre: 'Media',  base: '#e0a97c', light: '#f4c59b', shadow: '#b3784d' },
    { id: 'dorada', nombre: 'Dorada', base: '#c68652', light: '#dfa16d', shadow: '#945a2f' },
    { id: 'oscura', nombre: 'Oscura', base: '#8c5838', light: '#aa724e', shadow: '#5e351e' }
  ];

  /**
   * Configuración principal del juego.
   * Todos los selectores de la pantalla de preparación se generan automáticamente
   * a partir de esta estructura.
   */
  const GAME_CONFIG = {
    gameId: 'plantilla_juego_normal',
    titulo: 'AVENTURA PIXEL-ART 16-BIT',
    subtitulo: 'Plantilla Base · Juego Normal Multitema',
    icono: '🧩',
    descripcionHero:
      'Elige de 1 a 4 participantes, personaliza su aspecto pixel-art 16-bit, selecciona un escenario animado y configura los ejercicios del Banco.',

    // Selector de número de participantes (1 a 4)
    participantes: {
      min: 1,
      max: 4,
      default: 2,
      etiquetaSingular: 'Jugador',
      etiquetaPlural: 'Jugadores'
    },

    // Opciones de duración de partida (rondas por participante)
    rondas: {
      opciones: [3, 5, 8],
      default: 5
    },

    // Opciones de temporizador por pregunta (0 = sin límite)
    temporizador: {
      opciones: [
        { valor: 15, etiqueta: '⚡ 15 s' },
        { valor: 25, etiqueta: '⏱️ 25 s' },
        { valor: 0,  etiqueta: '♾️ Sin límite' }
      ],
      default: 25
    },

    // Configuración inicial del Banco de Ejercicios
    ejerciciosDefault: {
      temas: ['enteros'],
      nivel: '1eso',
      tipo: 'mixto'
    },

    // Puntuación base de la plantilla
    puntuacion: {
      aciertoBase: 100,
      bonusRacha: 25,
      bonusRapidezMax: 50,
      penalizacionFallo: 0
    },

    // Fondo inicial (debe existir en PixelFondos)
    fondoDefault: 'bosque',

    // Nombres por defecto y generador aleatorio
    nombresDefecto: ['Valeria', 'Mateo', 'Nora', 'Leo'],
    nombresAleatorios: [
      'Rayo', 'Chispa', 'Estela', 'Fénix', 'Cometa', 'Brisa',
      'Titán', 'Aura', 'Vega', 'Orión', 'Lince', 'Draco',
      'Nova', 'Kira', 'Atlas', 'Siroco'
    ],

    // Paletas y tonos de piel disponibles
    paletas: TEAM_PALETTES,
    pieles: SKIN_TONES,

    /**
     * Ranuras de personalización de cada participante (100% dirigidas por datos).
     * Si creas un juego nuevo (ej. piratas, chefs, robots), cambia estas ranuras
     * y dibújalas en js/pixel-art.js: toda la interfaz se adapta sola.
     */
    slotsPersonalizacion: [
      {
        prop: 'arquetipo',
        label: 'Clase / Traje',
        opciones: [
          { val: 'explorador', label: '🧭 Explorador' },
          { val: 'caballero',  label: '🛡️ Caballero' },
          { val: 'mago',       label: '✨ Mago' },
          { val: 'ingeniero',  label: '⚙️ Ingeniero' }
        ]
      },
      {
        prop: 'tocado',
        label: 'Casco / Tocado',
        opciones: [
          { val: 'ninguno',     label: 'Cabello' },
          { val: 'casco_alado', label: '🪽 Casco Alado' },
          { val: 'corona',      label: '👑 Corona' },
          { val: 'visor',       label: '🥽 Visor Tech' }
        ]
      },
      {
        prop: 'accesorio',
        label: 'Objeto / Equipo',
        opciones: [
          { val: 'espada', label: '⚔️ Espada' },
          { val: 'baculo', label: '🔮 Báculo' },
          { val: 'escudo', label: '🛡️ Escudo' },
          { val: 'llave',  label: '🔧 Llave Estelar' }
        ]
      }
    ],

    // Aspectos iniciales distintos para cada participante (1 a 4)
    presetsIniciales: [
      { paleta: 'carmesi',   piel: 'clara',  arquetipo: 'caballero',  tocado: 'casco_alado', accesorio: 'espada' },
      { paleta: 'zafiro',    piel: 'media',  arquetipo: 'mago',       tocado: 'corona',      accesorio: 'baculo' },
      { paleta: 'esmeralda', piel: 'dorada', arquetipo: 'explorador', tocado: 'ninguno',     accesorio: 'escudo' },
      { paleta: 'ambar',     piel: 'oscura', arquetipo: 'ingeniero',  tocado: 'visor',       accesorio: 'llave'  }
    ]
  };

  function getPalette(id) {
    return TEAM_PALETTES.find((p) => p.id === id) || TEAM_PALETTES[0];
  }

  function getSkin(id) {
    return SKIN_TONES.find((s) => s.id === id) || SKIN_TONES[0];
  }

  root.NormalGameConfig = {
    GAME_CONFIG,
    TEAM_PALETTES,
    SKIN_TONES,
    getPalette,
    getSkin
  };
})(typeof window !== 'undefined' ? window : globalThis);
