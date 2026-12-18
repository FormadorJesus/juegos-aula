/**
 * mazmorra_tactica/data/reglas.js
 * ============================================================================
 * REGLAS Y CONSTANTES DEL SISTEMA TÁCTICO D20 (Manual de Reglas págs. 1, 4–6, 9)
 * ============================================================================
 * Módulo editable: cambia cualquier valor o añade reglas caseras llamando a
 * `MazmorraData.modificarReglas(...)`.
 */
(function (root) {
  'use strict';
  const D = root.MazmorraData;

  D.modificarReglas({
    atributos: [
      { id: 'FUE', nombre: 'Fuerza', desc: 'Ataques cuerpo a cuerpo, derribar puertas y cargar peso.' },
      { id: 'DES', nombre: 'Destreza', desc: 'Ataques a distancia, iniciativa, sigilo, esquivar trampas y CA ligera.' },
      { id: 'CON', nombre: 'Constitución', desc: 'Puntos de Golpe (PG) y resistencia a venenos / concentración.' },
      { id: 'INT', nombre: 'Inteligencia', desc: 'Magia arcana, investigar y desactivar trampas.' },
      { id: 'SAB', nombre: 'Sabiduría', desc: 'Magia divina, percibir enemigos ocultos o puertas secretas.' },
      { id: 'CAR', nombre: 'Carisma', desc: 'Negociar precios, intimidar o liderar.' }
    ],

    // Reparto inicial sugerido de modificadores (pág. 1)
    repartoInicial: [3, 2, 1, 1, 0, -1],
    minModificador: -1,
    maxModificador: 5,
    velocidadBase: 6,
    radioAntorcha: 4,
    radioVisionOscuridad: 6,

    // Reglas tácticas configurables
    permitirDiagonales: false, // Movimiento ortogonal por defecto (pág. 4, activable en partida)
    flanqueoActivo: true,
    ataqueOportunidadActivo: true,
    coberturaBonusCA: 2,
    criticoNaturalDefecto: 20,
    pifiaNatural: 1,
    cdConcentracion: 10,

    // Puertas y exploración (pág. 5)
    puertas: {
      cdForzarEstandar: 12,
      cdForzarReforzada: 15,
      derribarBonusCD: 2,
      derribarAlertaIniciativa: 2,
      cdPuertaSecreta: 13,
      costeEnemigoAbrirPuerta: 2
    },

    // Trampas (pág. 5)
    trampasReglas: {
      pxDesactivar: 25,
      margenFalloCritico: 5,
      cdSaltar: 10,
      costeSaltar: 2,
      alcanceBuscarPasillo: 6
    },

    // Progresión Nivel 1 a 5 (pág. 9)
    niveles: [
      { nivel: 1, px: 0,    bc: 2, mejora: 'Ficha inicial + 2 espacios Nv. 1 (lanzadores)' },
      { nivel: 2, px: 300,  bc: 2, mejora: '+PG, nuevo rasgo de clase, +1 espacio Nv. 1' },
      { nivel: 3, px: 900,  bc: 3, mejora: '+PG, conjuros Nv. 2 (2 espacios) o mejora marcial' },
      { nivel: 4, px: 2000, bc: 3, mejora: '+PG, +1 a dos atributos a elegir' },
      { nivel: 5, px: 4000, bc: 4, mejora: '+PG, Ataque Extra (marciales) o conjuros Nv. 3 (lanzadores)' }
    ],
    pxObjetivoMision: 100,

    // Espacios de conjuro por nivel de lanzador (Mago y Clérigo, págs. 3)
    espaciosConjuroPorNivel: {
      1: { 1: 2, 2: 0, 3: 0 },
      2: { 1: 3, 2: 0, 3: 0 },
      3: { 1: 3, 2: 2, 3: 0 },
      4: { 1: 3, 2: 2, 3: 0 },
      5: { 1: 3, 2: 2, 3: 2 }
    },

    // Tabla de Botín y Búsqueda de Tesoros 1d20 (+4 si hay cofre) (pág. 6)
    bonusCofreTesoro: 4,
    tablaTesoros: [
      { min: 1,  max: 2,  tipo: 'monstruo_errante', titulo: '¡Monstruo errante!', desc: 'Aparece un Goblin o Esqueleto en la puerta más cercana y ataca de inmediato.' },
      { min: 3,  max: 4,  tipo: 'trampa_tesoro',    titulo: '¡Trampa de tesoro!', desc: 'Una aguja envenenada te pincha: 1d6 de daño (Salvación CON CD 12 para evitarlo).' },
      { min: 5,  max: 7,  tipo: 'nada',             titulo: 'Nada útil', desc: 'Solo polvo, huesos viejos y restos oxidados.' },
      { min: 8,  max: 11, tipo: 'monedas',          titulo: 'Bolsa de monedas', desc: 'Encuentras 2d6 × 5 PO.' },
      { min: 12, max: 14, tipo: 'suministros',      titulo: 'Suministros', desc: 'Encuentras 1 Antorcha y 1 Poción de curación (2d4+2 PG).' },
      { min: 15, max: 17, tipo: 'gema',             titulo: 'Gema valiosa', desc: 'Una piedra preciosa valorada en 50 PO.' },
      { min: 18, max: 19, tipo: 'pergamino',        titulo: 'Pergamino mágico', desc: 'Contiene un conjuro aleatorio de Nivel 1 o 2 (cualquiera puede usarlo sin gastar espacios).' },
      { min: 20, max: 99, tipo: 'objeto_magico',    titulo: '¡Objeto Mágico!', desc: 'Un arma o escudo +1, o un Anillo de Protección (+1 a CA y salvaciones).' }
    ],

    // Colores disponibles para distinguir héroes en tablero y móvil
    coloresHeroe: [
      { id: 'carmesi',  nombre: 'Carmesí',   hex: '#e03e3e', oscuro: '#7f1d1d' },
      { id: 'zafiro',   nombre: 'Zafiro',    hex: '#2b95f6', oscuro: '#164e8c' },
      { id: 'esmeralda',nombre: 'Esmeralda', hex: '#22c55e', oscuro: '#14532d' },
      { id: 'ambar',    nombre: 'Ámbar',     hex: '#f59e0b', oscuro: '#78350f' },
      { id: 'turquesa', nombre: 'Turquesa',  hex: '#14b8a6', oscuro: '#115e59' },
      { id: 'plata',    nombre: 'Plata',     hex: '#cbd5e1', oscuro: '#475569' }
    ]
  });

  // 4 Trampas estándar del manual (pág. 5)
  D.registrarTrampa({
    id: 'foso_oculto',
    nombre: 'Foso oculto',
    cd: 12,
    salvacion: 'DES',
    cdEfecto: 12,
    dano: '1d6',
    tipoDano: 'contundente',
    terminaMovimiento: true,
    costeSalir: 3,
    desc: 'Salvación DES (CD 12) o caes: 1d6 de daño y termina tu movimiento. Salir cuesta 3 casillas.'
  });

  D.registrarTrampa({
    id: 'dardos_envenenados',
    nombre: 'Dardos envenenados',
    cd: 13,
    ataqueBonus: 5,
    dano: '1d4',
    tipoDano: 'perforante',
    danoExtra: '1d6',
    tipoDanoExtra: 'veneno',
    salvacionExtra: 'CON',
    cdExtra: 12,
    mitadExtraSiSalva: true,
    desc: 'Ataque +5 vs CA. Impacto: 1d4 perforante + 1d6 veneno (Salvación CON CD 12 mitad).'
  });

  D.registrarTrampa({
    id: 'cuchilla_pendular',
    nombre: 'Cuchilla pendular',
    cd: 14,
    salvacion: 'DES',
    cdEfecto: 14,
    dano: '2d6',
    tipoDano: 'cortante',
    mitadSiSalva: true,
    desc: 'Salvación DES (CD 14) o 2d6 de daño cortante (mitad si salva).'
  });

  D.registrarTrampa({
    id: 'runa_explosiva',
    nombre: 'Runa explosiva',
    cd: 15,
    salvacion: 'DES',
    cdEfecto: 14,
    dano: '2d8',
    tipoDano: 'fuego',
    mitadSiSalva: true,
    area: '3x3',
    desc: 'Explota en un área de 3×3 casillas. Salvación DES (CD 14) o 2d8 de daño de fuego (mitad si salva).'
  });
})(typeof window !== 'undefined' ? window : globalThis);
