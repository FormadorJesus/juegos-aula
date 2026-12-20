/**
 * Espacial/data/naves.js
 * Definiciones de armamento, chasis Veritech Robotech/Macross, sistemas de alas/barrera
 * y paletas de escuadrón HD para Galaxia Matemática.
 */
(function (root) {
  'use strict';

  const WEAPONS = {
    laser: {
      id: 'laser',
      label: 'Cañón GU-11 / Láser',
      shortLabel: 'GU-11 Láser',
      icon: '⚡',
      damage: 20,
      time: 12,
      color: '#38bdf8',
      glow: '#e0f2fe',
      desc: 'Daño: 20 • 12s'
    },
    plasma: {
      id: 'plasma',
      label: 'Cañón Reflex',
      shortLabel: 'Reflex',
      icon: '🟣',
      damage: 25,
      time: 10,
      color: '#c084fc',
      glow: '#f5d0fe',
      desc: 'Daño: 25 • 10s'
    },
    missile: {
      id: 'missile',
      label: 'Micro-Misiles',
      shortLabel: 'Misiles',
      icon: '🚀',
      damage: 30,
      time: 8,
      color: '#fb923c',
      glow: '#fef08a',
      desc: 'Daño: 30 • 8s'
    }
  };

  const HULLS = {
    interceptor: {
      id: 'interceptor',
      label: 'VF-1S Valkiria',
      fullLabel: 'VF-1S Valkiria',
      thrusters: 2,
      desc: 'Caza variable Veritech de geometría barrida'
    },
    cruiser: {
      id: 'cruiser',
      label: 'VF-1 Super Strike',
      fullLabel: 'VF-1 Super Strike',
      thrusters: 3,
      desc: 'Valkiria espacial con propulsores FAST-Pack'
    },
    stealth: {
      id: 'stealth',
      label: 'VF-19 Shadow',
      fullLabel: 'VF-19 Shadow',
      thrusters: 2,
      desc: 'Caza furtivo de canards y perfil angular'
    },
    dreadnought: {
      id: 'dreadnought',
      label: 'Crucero SDF-1',
      fullLabel: 'Crucero SDF-1',
      thrusters: 4,
      desc: 'Fortaleza espacial con doble cañón de proa'
    }
  };

  const SHIELDS = {
    light: {
      id: 'light',
      label: 'Alas Barridas VF',
      shortLabel: 'Alas VF',
      desc: 'Geometría variable de alta velocidad'
    },
    titanium: {
      id: 'titanium',
      label: 'Blindaje FAST-Pack',
      shortLabel: 'FAST-Pack',
      desc: 'Placas espaciales reforzadas de titanio'
    },
    plasma: {
      id: 'plasma',
      label: 'Barrera Pinpoint',
      shortLabel: 'Pinpoint',
      desc: 'Escudo deflector hexagonal Macross'
    },
    quantum: {
      id: 'quantum',
      label: 'Alerones Fold',
      shortLabel: 'Space-Fold',
      desc: 'Aletas de salto hiperespacial Fold'
    }
  };

  const PALETTES = {
    metal: {
      outline: '#070b14',
      deep: '#111827',
      dark: '#1e293b',
      midDark: '#334155',
      mid: '#64748b',
      light: '#94a3b8',
      bright: '#cbd5e1',
      shine: '#f8fafc'
    },
    obsidian: {
      outline: '#04060d',
      deep: '#0b1120',
      dark: '#131c31',
      midDark: '#1e293b',
      mid: '#334155',
      light: '#475569',
      bright: '#64748b',
      shine: '#94a3b8'
    },
    teams: {
      1: {
        name: 'Escuadrón Skull (UN Spacy)',
        outline: '#041a2b',
        deep: '#0c4a6e',
        dark: '#0369a1',
        main: '#0284c7',
        light: '#38bdf8',
        bright: '#67e8f9',
        glow: '#e0f2fe',
        cockpitDeep: '#78350f',
        cockpitMid: '#f59e0b',
        cockpitBright: '#fde047',
        cockpitShine: '#ffffff',
        thrusterCore: '#ffffff',
        thrusterMid: '#7dd3fc',
        thrusterOuter: '#2563eb',
        shieldLine: '#38bdf8',
        shieldBright: '#a5f3fc',
        beaconA: '#22d3ee',
        beaconB: '#4ade80'
      },
      2: {
        name: 'Escuadrón Bermellón',
        outline: '#2b0512',
        deep: '#881337',
        dark: '#be123c',
        main: '#e11d48',
        light: '#fb7185',
        bright: '#fda4af',
        glow: '#ffe4e6',
        cockpitDeep: '#0c4a6e',
        cockpitMid: '#0ea5e9',
        cockpitBright: '#bae6fd',
        cockpitShine: '#ffffff',
        thrusterCore: '#ffffff',
        thrusterMid: '#fda4af',
        thrusterOuter: '#e11d48',
        shieldLine: '#fb7185',
        shieldBright: '#fbcfe8',
        beaconA: '#fb7185',
        beaconB: '#facc15'
      }
    }
  };

  const DEFAULT_SHIPS = {
    1: {
      name: 'VF-1S Valkiria',
      hull: 'interceptor',
      shield: 'titanium',
      weapon: 'laser'
    },
    2: {
      name: 'VF-19 Bermellón',
      hull: 'stealth',
      shield: 'plasma',
      weapon: 'missile'
    }
  };

  root.EspacialData = {
    WEAPONS,
    HULLS,
    SHIELDS,
    PALETTES,
    DEFAULT_SHIPS
  };
})(typeof window !== 'undefined' ? window : globalThis);
