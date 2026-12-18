/**
 * mazmorra_tactica/data/equipo.js
 * ============================================================================
 * CATÁLOGO DE ARMAS, ARMADURAS, ESCUDOS, CONSUMIBLES Y OBJETOS MÁGICOS (Pág. 9)
 * ============================================================================
 */
(function (root) {
  'use strict';
  const D = root.MazmorraData;

  D.registrarEquipos([
    // ==================== ARMAS ====================
    {
      id: 'daga',
      nombre: 'Daga',
      categoria: 'arma',
      icono: '🗡️',
      dano: '1d4',
      tipoDano: 'perforante',
      atributos: ['FUE', 'DES'],
      alcance: 1,
      alcanceArrojadiza: 4,
      propiedades: ['ligera', 'arrojadiza'],
      precio: 5,
      desc: 'Ligera, Arrojadiza (4 cas.), usa FUE o DES.'
    },
    {
      id: 'espada_corta',
      nombre: 'Espada corta',
      categoria: 'arma',
      icono: '⚔️',
      dano: '1d6',
      tipoDano: 'perforante',
      atributos: ['FUE', 'DES'],
      alcance: 1,
      propiedades: ['ligera'],
      precio: 15,
      desc: 'Ligera, usa FUE o DES. Permite combatir con dos armas.'
    },
    {
      id: 'maza',
      nombre: 'Maza',
      categoria: 'arma',
      icono: '🔨',
      dano: '1d6',
      tipoDano: 'contundente',
      atributos: ['FUE'],
      alcance: 1,
      propiedades: ['una_mano', 'contundente'],
      precio: 15,
      desc: 'Arma contundente a una mano. Inflige doble daño a Esqueletos.'
    },
    {
      id: 'espada_larga',
      nombre: 'Espada larga',
      categoria: 'arma',
      icono: '🗡️',
      dano: '1d8',
      danoDosManos: '1d10',
      tipoDano: 'cortante',
      atributos: ['FUE'],
      alcance: 1,
      propiedades: ['versatil', 'una_mano'],
      precio: 25,
      desc: 'Versátil: 1d8 a una mano (con escudo) o 1d10 a dos manos.'
    },
    {
      id: 'hacha_dos_manos',
      nombre: 'Hacha a dos manos',
      categoria: 'arma',
      icono: '🪓',
      dano: '1d12',
      tipoDano: 'cortante',
      atributos: ['FUE'],
      alcance: 1,
      propiedades: ['pesada', 'dos_manos'],
      precio: 40,
      desc: 'Pesada, a dos manos (no permite llevar escudo).'
    },
    {
      id: 'arco_corto',
      nombre: 'Arco corto',
      categoria: 'arma',
      icono: '🏹',
      dano: '1d6',
      tipoDano: 'perforante',
      atributos: ['DES'],
      alcance: 10,
      aDistancia: true,
      propiedades: ['a_distancia', 'dos_manos'],
      precio: 25,
      desc: 'A distancia (10 cas.), usa DES.'
    },
    {
      id: 'ballesta_ligera',
      nombre: 'Ballesta ligera',
      categoria: 'arma',
      icono: '🏹',
      dano: '1d8',
      tipoDano: 'perforante',
      atributos: ['DES'],
      alcance: 12,
      aDistancia: true,
      propiedades: ['a_distancia', 'dos_manos'],
      precio: 35,
      desc: 'A distancia (12 cas.), usa DES.'
    },
    {
      id: 'baston_arcano',
      nombre: 'Bastón arcano',
      categoria: 'arma',
      icono: '🪄',
      dano: '1d6',
      tipoDano: 'contundente',
      atributos: ['FUE'],
      alcance: 1,
      propiedades: ['foco_magico', 'una_mano'],
      precio: 20,
      desc: 'Foco mágico para lanzar conjuros arcanos.'
    },

    // ==================== ARMADURAS Y ESCUDOS ====================
    {
      id: 'sin_armadura',
      nombre: 'Túnica ligera',
      categoria: 'armadura',
      icono: '👘',
      caBase: 10,
      usaDes: true,
      maxDes: 99,
      tipoArmadura: 'ninguna',
      penalizacionVel: 0,
      precio: 0,
      enTienda: false,
      desc: 'CA 10 + DES. Sin penalizaciones.'
    },
    {
      id: 'armadura_cuero',
      nombre: 'Armadura de cuero',
      categoria: 'armadura',
      icono: '🧥',
      caBase: 11,
      usaDes: true,
      maxDes: 99,
      tipoArmadura: 'ligera',
      penalizacionVel: 0,
      precio: 15,
      desc: 'Armadura ligera: CA 11 + DES.'
    },
    {
      id: 'cota_mallas',
      nombre: 'Cota de mallas',
      categoria: 'armadura',
      icono: '🛡️',
      caBase: 14,
      usaDes: true,
      maxDes: 2,
      tipoArmadura: 'media',
      metalica: true,
      penalizacionVel: 0,
      precio: 50,
      desc: 'Armadura media: CA 14 + DES (máx. +2).'
    },
    {
      id: 'armadura_placas',
      nombre: 'Armadura de placas',
      categoria: 'armadura',
      icono: '⚔️',
      caBase: 17,
      usaDes: false,
      maxDes: 0,
      tipoArmadura: 'pesada',
      metalica: true,
      penalizacionVel: 1,
      desventajaSigilo: true,
      precio: 150,
      desc: 'Armadura pesada: CA 17 fija (Vel. −1 casilla, Desventaja en Sigilo).'
    },
    {
      id: 'escudo',
      nombre: 'Escudo',
      categoria: 'escudo',
      icono: '🛡️',
      bonusCA: 2,
      precio: 15,
      desc: '+2 a la CA. Ocupa una mano.'
    },

    // ==================== CONSUMIBLES Y UTILIDAD ====================
    {
      id: 'pocion_curacion',
      nombre: 'Poción de curación',
      categoria: 'consumible',
      icono: '🧪',
      tipoAccion: 'adicional',
      curacion: '2d4+2',
      usosMax: 1,
      precio: 25,
      desc: 'Recupera 2d4 + 2 PG (Acción Adicional).'
    },
    {
      id: 'herramientas_ladron',
      nombre: 'Herramientas de ladrón',
      categoria: 'utilidad',
      icono: '🗝️',
      precio: 20,
      desc: 'Permiten forzar cerraduras y desactivar trampas.'
    },
    {
      id: 'antorcha',
      nombre: 'Antorcha',
      categoria: 'consumible',
      icono: '🔥',
      tipoAccion: 'gratis',
      duracionTurnos: 10,
      radioLuz: 4,
      usosMax: 1,
      precio: 2,
      desc: 'Ilumina 4 casillas alrededor durante 10 turnos (anula Oscuridad).'
    },
    {
      id: 'kit_sanador',
      nombre: 'Kit de sanador',
      categoria: 'consumible',
      icono: '🩹',
      tipoAccion: 'accion',
      usosMax: 3,
      precio: 15,
      desc: 'Estabiliza a un aliado adyacente caído a 0 PG (3 usos).'
    },
    {
      id: 'libro_conjuros',
      nombre: 'Libro de conjuros',
      categoria: 'utilidad',
      icono: '📖',
      precio: 0,
      enTienda: false,
      desc: 'Grimorio arcano personal del Mago.'
    },

    // ==================== OBJETOS MÁGICOS (Botín 20+) ====================
    {
      id: 'espada_larga_mas1',
      nombre: 'Espada larga +1',
      categoria: 'arma',
      icono: '✨',
      dano: '1d8',
      danoDosManos: '1d10',
      tipoDano: 'cortante',
      atributos: ['FUE'],
      alcance: 1,
      bonusAtaque: 1,
      bonusDano: 1,
      magico: true,
      propiedades: ['versatil', 'una_mano', 'magica'],
      precio: 180,
      enTienda: false,
      desc: 'Arma mágica: +1 a ataque y daño (1d8+1).'
    },
    {
      id: 'escudo_mas1',
      nombre: 'Escudo +1',
      categoria: 'escudo',
      icono: '✨',
      bonusCA: 3,
      magico: true,
      precio: 180,
      enTienda: false,
      desc: 'Escudo mágico: +3 a la CA total (+1 extra sobre escudo normal).'
    },
    {
      id: 'anillo_proteccion',
      nombre: 'Anillo de Protección',
      categoria: 'accesorio',
      icono: '💍',
      bonusCA: 1,
      bonusSalvacion: 1,
      magico: true,
      precio: 220,
      enTienda: false,
      desc: 'Objeto mágico: +1 a la CA y +1 a todas las tiradas de salvación.'
    }
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
