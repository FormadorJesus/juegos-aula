/**
 * mazmorra_tactica/data/registry.js
 * ============================================================================
 * REGISTRO MODULAR CENTRAL (window.MazmorraData)
 * ============================================================================
 * Permite registrar, consultar y sobrescribir de forma desacoplada:
 *   - reglas     (constantes del sistema d20, XP, tesoros, trampas, opciones)
 *   - equipo     (armas, armaduras, escudos, consumibles, objetos mágicos)
 *   - conjuros   (trucos y niveles 1–3 para cualquier clase lanzadora)
 *   - clases     (clases jugables con progresión Nv 1–5 y rasgos)
 *   - enemigos   (bestiario con tamaño 1x1 o 2x2 y rasgos especiales)
 *   - aventuras  (aventuras de 1 o múltiples pantallas con transiciones)
 *
 * Para añadir o modificar contenido en el futuro basta con añadir un nuevo
 * script que invoque `MazmorraData.registrarClase(...)`, `registrarConjuro(...)`,
 * `registrarEnemigo(...)`, `registrarAventura(...)` o `modificarReglas(...)`.
 */
(function (root) {
  'use strict';

  const store = {
    reglas: {},
    equipo: {},       // id -> item
    conjuros: {},     // id -> spell
    clases: {},       // id -> classDef
    enemigos: {},     // id -> enemyDef
    trampas: {},      // id -> trapDef
    aventuras: {}     // id -> adventureDef
  };

  function deepMerge(target, source) {
    if (!source || typeof source !== 'object') return target;
    const out = Array.isArray(target) ? target.slice() : { ...target };
    for (const key of Object.keys(source)) {
      const val = source[key];
      if (val && typeof val === 'object' && !Array.isArray(val) && out[key] && typeof out[key] === 'object' && !Array.isArray(out[key])) {
        out[key] = deepMerge(out[key], val);
      } else {
        out[key] = Array.isArray(val) ? val.slice() : val;
      }
    }
    return out;
  }

  const api = {
    version: '1.0.0',

    // --- REGLAS ---
    modificarReglas(parcial) {
      store.reglas = deepMerge(store.reglas, parcial);
      return store.reglas;
    },
    getReglas() {
      return store.reglas;
    },

    // --- EQUIPO ---
    registrarEquipo(item) {
      if (!item || !item.id) throw new Error('Equipo sin id');
      store.equipo[item.id] = { ...(store.equipo[item.id] || {}), ...item };
      return store.equipo[item.id];
    },
    registrarEquipos(lista) {
      (lista || []).forEach((it) => api.registrarEquipo(it));
    },
    getEquipo(id) {
      return store.equipo[id] || null;
    },
    listarEquipo(categoria) {
      const all = Object.values(store.equipo);
      return categoria ? all.filter((e) => e.categoria === categoria) : all;
    },

    // --- CONJUROS ---
    registrarConjuro(spell) {
      if (!spell || !spell.id) throw new Error('Conjuro sin id');
      store.conjuros[spell.id] = { ...(store.conjuros[spell.id] || {}), ...spell };
      return store.conjuros[spell.id];
    },
    registrarConjuros(lista) {
      (lista || []).forEach((sp) => api.registrarConjuro(sp));
    },
    getConjuro(id) {
      return store.conjuros[id] || null;
    },
    listarConjuros(filtro) {
      let list = Object.values(store.conjuros);
      if (filtro) {
        if (filtro.clase) {
          list = list.filter((s) => Array.isArray(s.clases) && s.clases.includes(filtro.clase));
        }
        if (filtro.nivel !== undefined) {
          list = list.filter((s) => s.nivel === filtro.nivel);
        }
        if (filtro.maxNivel !== undefined) {
          list = list.filter((s) => s.nivel <= filtro.maxNivel);
        }
      }
      return list.sort((a, b) => a.nivel - b.nivel || a.nombre.localeCompare(b.nombre, 'es'));
    },

    // --- CLASES ---
    registrarClase(claseDef) {
      if (!claseDef || !claseDef.id) throw new Error('Clase sin id');
      store.clases[claseDef.id] = deepMerge(store.clases[claseDef.id] || {}, claseDef);
      return store.clases[claseDef.id];
    },
    getClase(id) {
      return store.clases[id] || null;
    },
    listarClases() {
      return Object.values(store.clases);
    },

    // --- ENEMIGOS ---
    registrarEnemigo(enemigoDef) {
      if (!enemigoDef || !enemigoDef.id) throw new Error('Enemigo sin id');
      store.enemigos[enemigoDef.id] = deepMerge(store.enemigos[enemigoDef.id] || {}, enemigoDef);
      return store.enemigos[enemigoDef.id];
    },
    getEnemigo(id) {
      return store.enemigos[id] || null;
    },
    listarEnemigos() {
      return Object.values(store.enemigos);
    },

    // --- TRAMPAS ---
    registrarTrampa(trampaDef) {
      if (!trampaDef || !trampaDef.id) throw new Error('Trampa sin id');
      store.trampas[trampaDef.id] = deepMerge(store.trampas[trampaDef.id] || {}, trampaDef);
      return store.trampas[trampaDef.id];
    },
    getTrampa(id) {
      return store.trampas[id] || null;
    },
    listarTrampas() {
      return Object.values(store.trampas);
    },

    // --- AVENTURAS ---
    registrarAventura(avDef) {
      if (!avDef || !avDef.id) throw new Error('Aventura sin id');
      store.aventuras[avDef.id] = avDef;
      return store.aventuras[avDef.id];
    },
    getAventura(id) {
      return store.aventuras[id] || null;
    },
    listarAventuras() {
      return Object.values(store.aventuras).sort((a, b) => (a.orden || 99) - (b.orden || 99));
    },

    // Acceso de depuración / inspección
    _store: store
  };

  root.MazmorraData = api;
})(typeof window !== 'undefined' ? window : globalThis);
