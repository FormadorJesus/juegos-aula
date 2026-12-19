/**
 * duelo_oeste/data/config.js
 * ============================================================================
 * CONFIGURACIÓN CENTRAL DE "DUELO EN EL OESTE" (2 JUGADORES SIMULTÁNEOS)
 * ============================================================================
 */
(function (root) {
  'use strict';

  const WEST_CONFIG = {
    id: 'duelo_oeste',
    titulo: 'Duelo en el Oeste',
    icono: '🤠',
    hitsToWin: 3,

    // Teclas de acceso rápido para escritorio (además de pantalla táctil)
    p1Keys: ['1', '2', '3', '4'],
    p2Keys: ['7', '8', '9', '0'],

    // Paletas de poncho / chaleco para los 2 pistoleros
    paletas: [
      { id: 'carmesi', nombre: 'Rojo Cañón', main: '#dc2626', light: '#f87171', dark: '#7f1d1d', trim: '#fde047' },
      { id: 'cobalto', nombre: 'Azul Sheriff', main: '#0284c7', light: '#38bdf8', dark: '#0c4a6e', trim: '#facc15' },
      { id: 'esmeralda', nombre: 'Verde Cactus', main: '#059669', light: '#34d399', dark: '#064e3b', trim: '#fde68a' },
      { id: 'ambar', nombre: 'Oro Viejo', main: '#d97706', light: '#fbbf24', dark: '#78350f', trim: '#fef3c7' },
      { id: 'amatista', nombre: 'Púrpura Ocaso', main: '#9333ea', light: '#c084fc', dark: '#581c87', trim: '#fde047' },
      { id: 'obsidiana', nombre: 'Negro Forajido', main: '#334155', light: '#64748b', dark: '#0f172a', trim: '#f59e0b' }
    ],

    // Tonos de piel
    pieles: [
      { id: 'claro', base: '#fcd5b5', shadow: '#d99e77' },
      { id: 'dorado', base: '#e5a97c', shadow: '#b7774b' },
      { id: 'bronce', base: '#b97a4b', shadow: '#84502b' },
      { id: 'oscuro', base: '#7c4d31', shadow: '#512f1c' }
    ],

    // Sombreros del Oeste
    sombreros: [
      { id: 'vaquero', nombre: 'Vaquero', icono: '🤠' },
      { id: 'sheriff', nombre: 'Sheriff', icono: '⭐' },
      { id: 'forajido', nombre: 'Forajido', icono: '🎩' },
      { id: 'bandana', nombre: 'Bandana', icono: '🪶' }
    ],

    // Atuendos / Clases
    atuendos: [
      { id: 'poncho', nombre: 'Poncho', icono: '🏜️' },
      { id: 'chaleco', nombre: 'Sheriff', icono: '🛡️' },
      { id: 'gabardina', nombre: 'Cazador', icono: '🧥' },
      { id: 'bandido', nombre: 'Bandido', icono: '🧣' }
    ],

    // Armas pixel-art
    armas: [
      { id: 'revolver', nombre: 'Colt .45', icono: '🔫', col: '#94a3b8', accent: '#cbd5e1' },
      { id: 'oro', nombre: 'Revólver Oro', icono: '✨', col: '#d97706', accent: '#fde047' },
      { id: 'plata', nombre: 'Plata Níquel', icono: '⚡', col: '#cbd5e1', accent: '#ffffff' },
      { id: 'carabina', nombre: 'Carabina', icono: '🎯', col: '#78350f', accent: '#94a3b8' }
    ],

    pistolerosDefecto: [
      {
        name: 'Sheriff Clara',
        gender: 'f',
        paletteId: 'cobalto',
        skinId: 'claro',
        hatId: 'sheriff',
        outfitId: 'chaleco',
        weaponId: 'plata'
      },
      {
        name: 'Forajido Jack',
        gender: 'm',
        paletteId: 'carmesi',
        skinId: 'dorado',
        hatId: 'vaquero',
        outfitId: 'poncho',
        weaponId: 'oro'
      }
    ],

    ejerciciosDefault: {
      temas: ['enteros'],
      nivel: '1eso',
      tipo: 'mixto'
    }
  };

  root.WEST_CONFIG = WEST_CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
