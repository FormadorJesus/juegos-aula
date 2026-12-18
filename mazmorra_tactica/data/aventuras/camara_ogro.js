/**
 * mazmorra_tactica/data/aventuras/camara_ogro.js
 * ============================================================================
 * AVENTURA 3: LA CÁMARA DEL OGRO SEÑOR (Nivel 2–3 · Incluye Ogro 2×2)
 * ============================================================================
 */
(function (root) {
  'use strict';
  const D = root.MazmorraData;

  D.registrarAventura({
    id: 'camara_ogro',
    orden: 3,
    titulo: 'La Cámara del Ogro Señor',
    subtitulo: 'Encuentro jefe · Enemigo Grande 2×2',
    nivelRecomendado: 'Nv. 2–3',
    dificultad: 'Heroica',
    tema: 'caverna',
    icono: '🧌',
    descripcion: 'Un temible Ogro de tamaño 2×2 custodia el corazón de la mazmorra junto a sus secuaces. Coordina flanqueo, hechizos de control y curaciones desde los móviles.',
    objetivo: {
      tipo: 'derrotar_todos',
      texto: 'Abate al Ogro Señor y limpia su cámara subterránea.',
      pxBonus: 100
    },
    pantallas: [
      {
        id: 'ogro_p1',
        nombre: 'Nivel I · Gran Caverna del Ogro',
        ancho: 18,
        alto: 12,
        mapa: [
          '##################',
          '#....#......#....#',
          '#....D......#....#',
          '#....#......#....#',
          '#....#......D....#',
          '##D###..#####....#',
          '#....#..#........#',
          '#....#..D........#',
          '#....D..#........#',
          '#....#..#........#',
          '#....#..#........#',
          '##################'
        ],
        salas: [
          { id: 'campamento', nombre: 'Puesto Avanzado',      iluminada: true,  reveladaInicial: true,  bounds: [1, 6, 4, 10] },
          { id: 'despensa',   nombre: 'Despensa Cerrada',     iluminada: false, reveladaInicial: false, bounds: [1, 1, 4, 4] },
          { id: 'galeria_n',  nombre: 'Corredor de Guardias', iluminada: true,  reveladaInicial: false, bounds: [6, 1, 11, 4] },
          { id: 'pasillo_c',  nombre: 'Pasillo Estrecho',     iluminada: true,  reveladaInicial: false, bounds: [6, 5, 7, 10] },
          { id: 'gran_sala',  nombre: 'Gran Cámara del Ogro', iluminada: true,  reveladaInicial: false, bounds: [9, 6, 16, 10] },
          { id: 'alcoba_ne',  nombre: 'Alcoba del Tesoro',    iluminada: true,  reveladaInicial: false, bounds: [13, 1, 16, 5] }
        ],
        puertas: [
          { id: 'p_camp_desp', x: 2,  y: 5, tipo: 'reforzada', cd: 15, salaA: 'campamento', salaB: 'despensa' },
          { id: 'p_camp_pas',  x: 5,  y: 8, tipo: 'normal',            salaA: 'campamento', salaB: 'pasillo_c' },
          { id: 'p_desp_gal',  x: 5,  y: 2, tipo: 'normal',            salaA: 'despensa',   salaB: 'galeria_n' },
          { id: 'p_pas_gran',  x: 8,  y: 7, tipo: 'normal',            salaA: 'pasillo_c',  salaB: 'gran_sala' },
          { id: 'p_gal_alc',   x: 12, y: 4, tipo: 'normal',            salaA: 'galeria_n',  salaB: 'alcoba_ne' }
        ],
        muebles: [
          { x: 1,  y: 10, tipo: 'brasero' },
          { x: 4,  y: 6,  tipo: 'antorcha_muro' },
          { x: 2,  y: 1,  tipo: 'cofre', salaId: 'despensa' },
          { x: 8,  y: 2,  tipo: 'columna' },
          { x: 10, y: 1,  tipo: 'brasero' },
          { x: 11, y: 7,  tipo: 'columna' },
          { x: 11, y: 9,  tipo: 'columna' },
          { x: 16, y: 6,  tipo: 'brasero' },
          { x: 16, y: 10, tipo: 'brasero' },
          { x: 15, y: 1,  tipo: 'cofre', salaId: 'alcoba_ne' },
          { x: 14, y: 2,  tipo: 'altar' },
          { x: 16, y: 8,  tipo: 'salida' }
        ],
        trampas: [
          { x: 6, y: 6, tipo: 'foso_oculto',       salaId: 'pasillo_c' },
          { x: 9, y: 3, tipo: 'dardos_envenenados', salaId: 'galeria_n' }
        ],
        spawnsHeroes: [
          { x: 2, y: 8 },
          { x: 3, y: 8 },
          { x: 2, y: 9 },
          { x: 3, y: 9 }
        ],
        enemigos: [
          { tipo: 'goblin', x: 9,  y: 2, salaId: 'galeria_n', nombre: 'Goblin Centinela' },
          { tipo: 'orco',   x: 10, y: 3, salaId: 'galeria_n', nombre: 'Orco Guardia' },
          { tipo: 'ogro',   x: 13, y: 7, salaId: 'gran_sala', nombre: 'Gromm el Ogro Señor' },
          { tipo: 'goblin', x: 14, y: 3, salaId: 'alcoba_ne', nombre: 'Goblin Tesorero' }
        ],
        transiciones: []
      }
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);
