/**
 * mazmorra_tactica/data/aventuras/guarida_orco.js
 * ============================================================================
 * AVENTURA 2: LA FORTALEZA DEL COLMILLO (Nivel 1–2 · Tema Fortaleza)
 * ============================================================================
 */
(function (root) {
  'use strict';
  const D = root.MazmorraData;

  D.registrarAventura({
    id: 'guarida_orco',
    orden: 2,
    titulo: 'La Fortaleza del Colmillo',
    subtitulo: 'Asalto táctico · Bastión Orco',
    nivelRecomendado: 'Nv. 1–2',
    dificultad: 'Desafiante',
    tema: 'fortaleza',
    icono: '🪓',
    descripcion: 'Una partida de guerra orca controla este bastión subterráneo. Aprovecha las columnas para cubrirte, desactiva la runa explosiva y flanquea a los Orcos agresivos.',
    objetivo: {
      tipo: 'derrotar_todos',
      texto: 'Derrota a la guarnición orca y asegura la sala del trono.',
      pxBonus: 100
    },
    pantallas: [
      {
        id: 'fortaleza_p1',
        nombre: 'Nivel I · Bastión de Guerra',
        ancho: 18,
        alto: 12,
        mapa: [
          '##################',
          '#....#......#....#',
          '#....D......#....#',
          '#....#......D....#',
          '#....#......#....#',
          '###D##D######....#',
          '#......#....#....#',
          '#......#....D....#',
          '#......D....#....#',
          '#......#....#....#',
          '#......#....#....#',
          '##################'
        ],
        salas: [
          { id: 'patio',      nombre: 'Patio de Acceso',     iluminada: true,  reveladaInicial: true,  bounds: [1, 1, 4, 4] },
          { id: 'salon_armas',nombre: 'Salón de Armas',      iluminada: true,  reveladaInicial: false, bounds: [6, 1, 11, 4] },
          { id: 'barracones', nombre: 'Barracones del Sur',  iluminada: true,  reveladaInicial: false, bounds: [1, 6, 6, 10] },
          { id: 'armeria',    nombre: 'Armería Oscura',      iluminada: false, reveladaInicial: false, bounds: [8, 6, 11, 10] },
          { id: 'trono',      nombre: 'Salón del Caudillo',  iluminada: true,  reveladaInicial: false, bounds: [13, 1, 16, 10] }
        ],
        puertas: [
          { id: 'p_patio_salon', x: 5,  y: 2, tipo: 'normal',  salaA: 'patio',      salaB: 'salon_armas' },
          { id: 'p_patio_bar',   x: 3,  y: 5, tipo: 'normal',  salaA: 'patio',      salaB: 'barracones' },
          { id: 'p_salon_arm',   x: 6,  y: 5, tipo: 'normal',  salaA: 'salon_armas',salaB: 'barracones' },
          { id: 'p_bar_arm',     x: 7,  y: 8, tipo: 'cerrada', cd: 12, salaA: 'barracones', salaB: 'armeria' },
          { id: 'p_salon_trono', x: 12, y: 3, tipo: 'normal',  salaA: 'salon_armas',salaB: 'trono' },
          { id: 'p_arm_trono',   x: 12, y: 7, tipo: 'secreta', cd: 13, salaA: 'armeria',    salaB: 'trono' }
        ],
        muebles: [
          { x: 1,  y: 1,  tipo: 'brasero' },
          { x: 8,  y: 2,  tipo: 'mesa' },
          { x: 10, y: 3,  tipo: 'columna' },
          { x: 6,  y: 1,  tipo: 'antorcha_muro' },
          { x: 3,  y: 8,  tipo: 'mesa' },
          { x: 1,  y: 10, tipo: 'brasero' },
          { x: 10, y: 9,  tipo: 'cofre', salaId: 'armeria' },
          { x: 14, y: 2,  tipo: 'columna' },
          { x: 14, y: 8,  tipo: 'columna' },
          { x: 16, y: 5,  tipo: 'altar' },
          { x: 16, y: 1,  tipo: 'brasero' },
          { x: 16, y: 10, tipo: 'cofre', salaId: 'trono' },
          { x: 15, y: 10, tipo: 'salida' }
        ],
        trampas: [
          { x: 6,  y: 2, tipo: 'cuchilla_pendular', salaId: 'salon_armas' },
          { x: 9,  y: 8, tipo: 'runa_explosiva',    salaId: 'armeria' }
        ],
        spawnsHeroes: [
          { x: 2, y: 2 },
          { x: 3, y: 2 },
          { x: 2, y: 3 },
          { x: 3, y: 3 }
        ],
        enemigos: [
          { tipo: 'goblin',    x: 9,  y: 2, salaId: 'salon_armas', nombre: 'Goblin Explorador' },
          { tipo: 'orco',      x: 10, y: 1, salaId: 'salon_armas', nombre: 'Orco Centinela' },
          { tipo: 'goblin',    x: 5,  y: 9, salaId: 'barracones',  nombre: 'Goblin Ballestero' },
          { tipo: 'orco',      x: 4,  y: 7, salaId: 'barracones',  nombre: 'Orco Carnicero' },
          { tipo: 'esqueleto', x: 9,  y: 7, salaId: 'armeria',     nombre: 'Esqueleto Guardián' },
          { tipo: 'orco',      x: 15, y: 4, salaId: 'trono',       nombre: 'Caudillo Orco' },
          { tipo: 'goblin',    x: 15, y: 7, salaId: 'trono',       nombre: 'Goblin Escudero' }
        ],
        transiciones: []
      }
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);
