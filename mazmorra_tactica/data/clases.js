/**
 * mazmorra_tactica/data/clases.js
 * ============================================================================
 * LAS 4 CLASES INICIALES (NIVEL 1 A 5) — Págs. 2–3
 * ============================================================================
 * Para añadir una clase nueva (ej. Explorador, Paladín, Bárbaro), registra
 * otro objeto con `MazmorraData.registrarClase({ id, ... })`.
 */
(function (root) {
  'use strict';
  const D = root.MazmorraData;

  D.registrarClase({
    id: 'guerrero',
    nombre: 'Guerrero',
    nombreF: 'Guerrera',
    rol: 'Vanguardia y control',
    icono: '⚔️',
    spriteId: 'guerrero',
    colorDefecto: '#e03e3e',
    dadoGolpe: 10,
    pgNivel1Base: 10,
    pgSubirBase: 6,
    atributosClave: ['FUE', 'CON'],
    repartoSugerido: { FUE: 3, CON: 2, DES: 1, SAB: 1, CAR: 0, INT: -1 },
    competencias: ['armas_marciales', 'armaduras_todas', 'escudos'],
    lanzador: false,
    armaInicial: 'espada_larga',
    armaSecundariaInicial: null,
    armaduraInicial: 'cota_mallas',
    escudoInicial: 'escudo',
    inventarioInicial: [
      { id: 'pocion_curacion', cantidad: 1 }
    ],
    estilosCombate: [
      { id: 'defensa', nombre: 'Defensa', desc: '+1 a la CA mientras llevas armadura.' },
      { id: 'duelista', nombre: 'Duelista', desc: '+2 al daño con arma a una mano.' }
    ],
    habilidades: [
      { nivel: 1, id: 'estilo_combate', nombre: 'Estilo de Combate', tipo: 'pasiva', desc: 'Defensa (+1 CA con armadura) o Duelista (+2 daño a una mano).' },
      { nivel: 1, id: 'tomar_aliento', nombre: 'Tomar Aliento', tipo: 'adicional', usosPorMision: 1, desc: 'Acción Adicional (1 vez/misión): Recuperas 1d10 + Nivel PG.' },
      { nivel: 2, id: 'oleada_accion', nombre: 'Oleada de Acción', tipo: 'gratis', usosPorMision: 1, desc: 'Gratis (1 vez/misión): Ganas 1 Acción adicional completa en este turno.' },
      { nivel: 3, id: 'critico_mejorado', nombre: 'Crítico Mejorado', tipo: 'pasiva', desc: 'Tus ataques con armas hacen golpe crítico con 19 o 20 natural.' },
      { nivel: 4, id: 'mejora_atributo', nombre: 'Mejora de Atributo', tipo: 'pasiva', desc: 'Suma +1 a dos atributos a elegir.' },
      { nivel: 5, id: 'ataque_extra', nombre: 'Ataque Extra', tipo: 'pasiva', desc: 'Cuando usas la acción Atacar, realizas dos ataques en lugar de uno.' }
    ]
  });

  D.registrarClase({
    id: 'picaro',
    nombre: 'Pícaro',
    nombreF: 'Pícara',
    rol: 'Daño preciso y exploración',
    icono: '🗡️',
    spriteId: 'picaro',
    colorDefecto: '#22c55e',
    dadoGolpe: 8,
    pgNivel1Base: 8,
    pgSubirBase: 5,
    atributosClave: ['DES', 'INT'],
    repartoSugerido: { DES: 3, INT: 2, CON: 1, SAB: 1, CAR: 0, FUE: -1 },
    competencias: ['armas_ligeras', 'arco_corto', 'armadura_ligera', 'herramientas_ladron'],
    lanzador: false,
    armaInicial: 'espada_corta',
    armaSecundariaInicial: 'espada_corta',
    armaDistanciaInicial: 'arco_corto',
    armaduraInicial: 'armadura_cuero',
    escudoInicial: null,
    inventarioInicial: [
      { id: 'arco_corto', cantidad: 1 },
      { id: 'herramientas_ladron', cantidad: 1 }
    ],
    habilidades: [
      { nivel: 1, id: 'ataque_furtivo', nombre: 'Ataque Furtivo', tipo: 'pasiva', desc: '1 vez/turno: +1d6 daño (Nv.3: +2d6, Nv.5: +3d6) con Ventaja o aliado adyacente.' },
      { nivel: 1, id: 'pericia', nombre: 'Pericia', tipo: 'pasiva', desc: 'Doblas tu Bono de Competencia (BC × 2) al forzar cerraduras y desactivar trampas.' },
      { nivel: 2, id: 'accion_astuta', nombre: 'Acción Astuta', tipo: 'adicional', desc: 'Puedes usar Correr o Destrabarse como Acción Adicional en tu turno.' },
      { nivel: 3, id: 'emboscada', nombre: 'Emboscada', tipo: 'pasiva', desc: 'Ataque Furtivo sube a +2d6. Ventaja contra enemigos que aún no hayan actuado.' },
      { nivel: 4, id: 'mejora_atributo', nombre: 'Mejora de Atributo', tipo: 'pasiva', desc: 'Suma +1 a dos atributos a elegir.' },
      { nivel: 5, id: 'esquiva_asombrosa', nombre: 'Esquiva Asombrosa', tipo: 'reaccion', desc: 'Ataque Furtivo +3d6. Reacción: reduces el daño de un impacto enemigo a la mitad.' }
    ]
  });

  D.registrarClase({
    id: 'mago',
    nombre: 'Mago',
    nombreF: 'Maga',
    rol: 'Daño en área y control',
    icono: '🔮',
    spriteId: 'mago',
    colorDefecto: '#2b95f6',
    dadoGolpe: 6,
    pgNivel1Base: 6,
    pgSubirBase: 4,
    atributosClave: ['INT', 'DES'],
    repartoSugerido: { INT: 3, DES: 2, CON: 1, SAB: 1, CAR: 0, FUE: -1 },
    competencias: ['dagas', 'bastones'],
    lanzador: true,
    atributoMagico: 'INT',
    trucosIniciales: ['descarga_fuego', 'rayo_escarcha'],
    trucoNivel4: 'luz',
    armaInicial: 'daga',
    armaSecundariaInicial: null,
    armaduraInicial: 'sin_armadura',
    escudoInicial: null,
    inventarioInicial: [
      { id: 'baston_arcano', cantidad: 1 },
      { id: 'libro_conjuros', cantidad: 1 },
      { id: 'antorcha', cantidad: 1 }
    ],
    habilidades: [
      { nivel: 1, id: 'recuperacion_arcana', nombre: 'Recuperación Arcana', tipo: 'fuera_combate', usosPorMision: 1, desc: 'Fuera de combate (1 vez/misión): Recuperas 1 espacio de conjuro de Nivel 1.' },
      { nivel: 2, id: 'moldear_conjuros', nombre: 'Moldear Conjuros', tipo: 'pasiva', desc: 'Al lanzar un conjuro de área, hasta 2 casillas con aliados son inmunes al daño.' },
      { nivel: 3, id: 'conjuros_nv2', nombre: 'Conjuros Nivel 2', tipo: 'pasiva', desc: 'Desbloquea conjuros de Nivel 2 (2 espacios).' },
      { nivel: 4, id: 'mejora_atributo', nombre: 'Mejora de Atributo', tipo: 'pasiva', desc: 'Suma +1 a dos atributos a elegir y aprendes 1 Truco adicional.' },
      { nivel: 5, id: 'conjuros_nv3', nombre: 'Conjuros Nivel 3', tipo: 'pasiva', desc: 'Desbloquea Nivel 3 y tus Trucos de daño suman +1 dado.' }
    ]
  });

  D.registrarClase({
    id: 'clerigo',
    nombre: 'Clérigo',
    nombreF: 'Clériga',
    rol: 'Curación, soporte y anti-no muertos',
    icono: '☀️',
    spriteId: 'clerigo',
    colorDefecto: '#f59e0b',
    dadoGolpe: 8,
    pgNivel1Base: 8,
    pgSubirBase: 5,
    atributosClave: ['SAB', 'CON'],
    repartoSugerido: { SAB: 3, CON: 2, FUE: 1, DES: 1, CAR: 0, INT: -1 },
    competencias: ['armas_sencillas', 'armadura_media', 'escudos'],
    lanzador: true,
    atributoMagico: 'SAB',
    trucosIniciales: ['llama_sagrada', 'piedad_moribundos'],
    trucoNivel4: 'guia',
    armaInicial: 'maza',
    armaSecundariaInicial: null,
    armaduraInicial: 'cota_mallas',
    escudoInicial: 'escudo',
    inventarioInicial: [
      { id: 'kit_sanador', cantidad: 1, usos: 3 }
    ],
    habilidades: [
      { nivel: 1, id: 'discipulo_vida', nombre: 'Discípulo de la Vida', tipo: 'pasiva', desc: 'Tus conjuros de curación restauran +2 + nivel del conjuro PG adicionales.' },
      { nivel: 2, id: 'expulsar_no_muertos', nombre: 'Expulsar No Muertos', tipo: 'accion', usosPorMision: 1, desc: 'Acción (1 vez/misión): No muertos a 6 cas. hacen Salv. SAB vs CD o huyen 2 turnos.' },
      { nivel: 3, id: 'conjuros_nv2', nombre: 'Conjuros Nivel 2', tipo: 'pasiva', desc: 'Desbloquea conjuros de Nivel 2 (2 espacios).' },
      { nivel: 4, id: 'mejora_atributo', nombre: 'Mejora de Atributo', tipo: 'pasiva', desc: 'Suma +1 a dos atributos a elegir.' },
      { nivel: 5, id: 'destruir_no_muertos', nombre: 'Destruir No Muertos', tipo: 'pasiva', desc: 'Desbloquea Nivel 3; Esqueletos/Zombis que fallen Expulsar son destruidos al instante.' }
    ]
  });

  D.getNombreClase = function (claseId, genero) {
    const cls = D.getClase(claseId);
    if (!cls) return claseId || 'Héroe';
    return genero === 'f' && cls.nombreF ? cls.nombreF : cls.nombre;
  };
})(typeof window !== 'undefined' ? window : globalThis);
