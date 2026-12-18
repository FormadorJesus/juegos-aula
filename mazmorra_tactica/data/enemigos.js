/**
 * mazmorra_tactica/data/enemigos.js
 * ============================================================================
 * BESTIARIO MODULAR DE ENEMIGOS (Pág. 3 del Manual)
 * ============================================================================
 * Cada enemigo define PG, CA, Velocidad, Ataque, Rasgo Especial, Recompensa y
 * tamaño en casillas (1 = 1x1, 2 = 2x2 como el Ogro).
 */
(function (root) {
  'use strict';
  const D = root.MazmorraData;

  D.registrarEnemigo({
    id: 'goblin',
    nombre: 'Goblin',
    spriteId: 'goblin',
    icono: '👺',
    tipo: 'humanoide',
    tamano: 1,
    pg: 7,
    ca: 13,
    velocidad: 6,
    iniciativaMod: 2,
    salvaciones: { FUE: -1, DES: 2, CON: 0, INT: 0, SAB: -1, CAR: -1 },
    ataqueBonus: 4,
    dano: '1d6+2',
    tipoDano: 'perforante',
    alcanceCuerpo: 1,
    alcanceDistancia: 6,
    armaduraMetalica: false,
    rasgoId: 'escurridizo',
    rasgoNombre: 'Escurridizo',
    rasgoDesc: 'Puede destrabarse gratis sin provocar Ataques de Oportunidad.',
    px: 50,
    po: 5
  });

  D.registrarEnemigo({
    id: 'esqueleto',
    nombre: 'Esqueleto',
    spriteId: 'esqueleto',
    icono: '💀',
    tipo: 'no_muerto',
    tamano: 1,
    pg: 13,
    ca: 13,
    velocidad: 6,
    iniciativaMod: 1,
    salvaciones: { FUE: 0, DES: 2, CON: 2, INT: -2, SAB: -1, CAR: -3 },
    ataqueBonus: 4,
    dano: '1d6+2',
    tipoDano: 'cortante',
    alcanceCuerpo: 1,
    alcanceDistancia: 0,
    armaduraMetalica: false,
    vulnerableContundente: true,
    rasgoId: 'fragil',
    rasgoNombre: 'Frágil',
    rasgoDesc: 'Recibe doble daño de mazas y martillos (armas contundentes).',
    px: 75,
    po: 10
  });

  D.registrarEnemigo({
    id: 'orco',
    nombre: 'Orco',
    spriteId: 'orco',
    icono: '👹',
    tipo: 'humanoide',
    tamano: 1,
    pg: 15,
    ca: 13,
    velocidad: 6,
    iniciativaMod: 1,
    salvaciones: { FUE: 3, DES: 1, CON: 3, INT: -2, SAB: 0, CAR: 0 },
    ataqueBonus: 5,
    dano: '1d10+3',
    tipoDano: 'cortante',
    alcanceCuerpo: 1,
    alcanceDistancia: 0,
    armaduraMetalica: true,
    bonusVelHaciaHeroe: 2,
    rasgoId: 'agresivo',
    rasgoNombre: 'Agresivo',
    rasgoDesc: '+2 casillas de movimiento si avanza hacia un héroe.',
    px: 100,
    po: 15
  });

  D.registrarEnemigo({
    id: 'ogro',
    nombre: 'Ogro',
    spriteId: 'ogro',
    icono: '🧌',
    tipo: 'gigante',
    tamano: 2, // Ocupa 2x2 casillas
    pg: 45,
    ca: 11,
    velocidad: 7,
    iniciativaMod: -1,
    salvaciones: { FUE: 4, DES: -1, CON: 3, INT: -3, SAB: -2, CAR: -2 },
    ataqueBonus: 6,
    dano: '2d8+4',
    tipoDano: 'contundente',
    alcanceCuerpo: 1,
    alcanceDistancia: 0,
    armaduraMetalica: false,
    rasgoId: 'grande',
    rasgoNombre: 'Tamaño Grande',
    rasgoDesc: 'Ocupa 2×2 casillas en el tablero y golpea con enorme fuerza.',
    px: 300,
    po: 50
  });
})(typeof window !== 'undefined' ? window : globalThis);
