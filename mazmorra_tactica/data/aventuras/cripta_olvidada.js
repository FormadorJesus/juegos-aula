/**
 * mazmorra_tactica/data/aventuras/cripta_olvidada.js
 * ============================================================================
 * AVENTURA 1: LA CRIPTA DE LOS HUESOS (Nivel 1 · 1 Pantalla, preparada para
 * futuras pantallas adicionales en el array `pantallas[]`)
 * ============================================================================
 * Mapa 18x12:
 *   '#' = Muro sólido
 *   '.' = Suelo de piedra normal
 *   ',' = Suelo enlosado / alfombra de sala
 *   'D' = Puerta (definida en `puertas[]`)
 */
(function (root) {
  'use strict';
  const D = root.MazmorraData;

  D.registrarAventura({
    id: 'cripta_olvidada',
    orden: 1,
    titulo: 'La Cripta de los Huesos',
    subtitulo: 'Misión de iniciación · Cripta antigua',
    nivelRecomendado: 'Nv. 1',
    dificultad: 'Normal',
    tema: 'cripta',
    icono: '💀',
    descripcion: 'Una cripta olvidada llena de Goblins saqueadores y Esqueletos guardianes. Incluye salas iluminadas, una cámara a oscuras, puerta cerrada con llave, puerta secreta, trampas y cofre.',
    objetivo: {
      tipo: 'derrotar_todos',
      texto: 'Purga la cripta derrotando a todos los enemigos (o alcanza la escalera tras despejarla).',
      pxBonus: 100
    },
    pantallas: [
      {
        id: 'cripta_p1',
        nombre: 'Nivel I · Vestíbulo y Osario',
        ancho: 18,
        alto: 12,
        mapa: [
          '##################',
          '#....#......#....#',
          '#....D..,...D....#',
          '#....#......#....#',
          '#....#......#....#',
          '##D###..##D##....#',
          '#....#..#...#....#',
          '#....#..#...D....#',
          '#....D..#...#....#',
          '#....#..#...#....#',
          '#....#..#...#....#',
          '##################'
        ],
        salas: [
          { id: 'vestibulo',  nombre: 'Vestíbulo de Entrada', iluminada: true,  reveladaInicial: true,  bounds: [1, 6, 4, 10] },
          { id: 'camara_norte', nombre: 'Capilla de Guardia', iluminada: true,  reveladaInicial: false, bounds: [1, 1, 4, 4] },
          { id: 'galeria',    nombre: 'Galería de Columnas',  iluminada: true,  reveladaInicial: false, bounds: [6, 1, 11, 4] },
          { id: 'pasillo_sur',nombre: 'Pasillo del Foso',     iluminada: true,  reveladaInicial: false, bounds: [6, 5, 7, 10] },
          { id: 'relicario',  nombre: 'Relicario Oscuro',     iluminada: false, reveladaInicial: false, bounds: [9, 6, 11, 10] },
          { id: 'osario',     nombre: 'Osario Real',          iluminada: true,  reveladaInicial: false, bounds: [13, 1, 16, 10] }
        ],
        puertas: [
          { id: 'p_vest_norte', x: 2,  y: 5, tipo: 'normal',  salaA: 'vestibulo',    salaB: 'camara_norte' },
          { id: 'p_vest_este',  x: 5,  y: 8, tipo: 'normal',  salaA: 'vestibulo',    salaB: 'pasillo_sur' },
          { id: 'p_cap_gal',    x: 5,  y: 2, tipo: 'normal',  salaA: 'camara_norte', salaB: 'galeria' },
          { id: 'p_gal_rel',    x: 10, y: 5, tipo: 'cerrada', cd: 12, salaA: 'galeria', salaB: 'relicario' },
          { id: 'p_gal_osa',    x: 12, y: 2, tipo: 'normal',  salaA: 'galeria',      salaB: 'osario' },
          { id: 'p_rel_osa',    x: 12, y: 7, tipo: 'secreta', cd: 13, salaA: 'relicario', salaB: 'osario' }
        ],
        muebles: [
          { x: 1,  y: 6,  tipo: 'antorcha_muro' },
          { x: 4,  y: 6,  tipo: 'antorcha_muro' },
          { x: 2,  y: 1,  tipo: 'mesa' },
          { x: 7,  y: 2,  tipo: 'columna' },
          { x: 10, y: 2,  tipo: 'columna' },
          { x: 8,  y: 1,  tipo: 'brasero' },
          { x: 10, y: 9,  tipo: 'cofre', salaId: 'relicario' },
          { x: 9,  y: 10, tipo: 'altar' },
          { x: 14, y: 3,  tipo: 'columna' },
          { x: 14, y: 7,  tipo: 'columna' },
          { x: 16, y: 1,  tipo: 'brasero' },
          { x: 16, y: 10, tipo: 'brasero' },
          { x: 16, y: 5,  tipo: 'salida' }
        ],
        trampas: [
          { x: 6,  y: 7, tipo: 'foso_oculto',       salaId: 'pasillo_sur' },
          { x: 9,  y: 7, tipo: 'dardos_envenenados', salaId: 'relicario' }
        ],
        spawnsHeroes: [
          { x: 2, y: 9 },
          { x: 3, y: 9 },
          { x: 2, y: 8 },
          { x: 3, y: 8 }
        ],
        enemigos: [
          { tipo: 'goblin',    x: 3,  y: 2, salaId: 'camara_norte', nombre: 'Goblin Vigía' },
          { tipo: 'goblin',    x: 9,  y: 3, salaId: 'galeria',      nombre: 'Goblin Arquero' },
          { tipo: 'esqueleto', x: 8,  y: 3, salaId: 'galeria',      nombre: 'Esqueleto Guardia' },
          { tipo: 'esqueleto', x: 10, y: 8, salaId: 'relicario',    nombre: 'Esqueleto del Relicario' },
          { tipo: 'esqueleto', x: 15, y: 4, salaId: 'osario',       nombre: 'Esqueleto Capitán' },
          { tipo: 'goblin',    x: 15, y: 8, salaId: 'osario',       nombre: 'Goblin Saqueador' }
        ],
        // Preparado para futuras campañas multipantalla
        transiciones: []
      }
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);
