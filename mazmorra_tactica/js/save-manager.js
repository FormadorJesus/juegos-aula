/**
 * mazmorra_tactica/js/save-manager.js
 * ============================================================================
 * SISTEMA DE GUARDADO DE CAMPAÑA Y PROGRESO ENTRE PANTALLAS / AVENTURAS
 * ============================================================================
 * Guarda automáticamente (y permite exportar/importar JSON) el estado del grupo:
 *   - Fichas de héroes (clase, nivel, PX, PG, PO, atributos, equipo, inventario,
 *     conjuros conocidos, espacios de conjuro, habilidades usadas)
 *   - Progreso de aventura (aventuraId, pantallaIdx, banderas de campaña `flags`,
 *     aventurasCompletadas, instantánea opcional de la pantalla actual)
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'mazmorra_tactica_saves_v1';
  const MAX_SLOTS = 6;

  function readAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeAll(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_SLOTS)));
      return true;
    } catch (_) {
      return false;
    }
  }

  function serializarHeroe(h) {
    return {
      id: h.id,
      mobileId: h.mobileId || null,
      nombre: h.nombre,
      claseId: h.claseId,
      genero: h.genero === 'f' ? 'f' : 'm',
      colorHex: h.colorHex,
      colorOscuro: h.colorOscuro,
      nivel: h.nivel,
      px: h.px,
      po: h.po,
      pg: h.pg,
      pgMax: h.pgMax,
      atributos: { ...h.atributos },
      estiloCombate: h.estiloCombate || null,
      armaId: h.armaId,
      armaSecundariaId: h.armaSecundariaId || null,
      armaDistanciaId: h.armaDistanciaId || null,
      armaduraId: h.armaduraId,
      escudoId: h.escudoId || null,
      accesorioId: h.accesorioId || null,
      inventario: (h.inventario || []).map((it) => ({ ...it })),
      trucos: (h.trucos || []).slice(),
      espaciosUsados: { ...(h.espaciosUsados || { 1: 0, 2: 0, 3: 0 }) },
      habilidadesUsadas: { ...(h.habilidadesUsadas || {}) },
      mejoraNivel4Pendiente: Boolean(h.mejoraNivel4Pendiente)
    };
  }

  const SaveManager = {
    listarPartidas() {
      return readAll().sort((a, b) => (b.guardadoEn || 0) - (a.guardadoEn || 0));
    },

    guardarCampana(slotId, payload) {
      const saves = readAll();
      const id = slotId || `save_${Date.now().toString(36)}`;
      const entry = {
        id,
        version: 1,
        guardadoEn: Date.now(),
        titulo: payload.titulo || 'Campaña en curso',
        aventuraId: payload.aventuraId,
        pantallaIdx: payload.pantallaIdx || 0,
        aventurasCompletadas: (payload.aventurasCompletadas || []).slice(),
        flags: { ...(payload.flags || {}) },
        heroes: (payload.heroes || []).map(serializarHeroe),
        estadoPantalla: payload.estadoPantalla || null
      };
      const idx = saves.findIndex((s) => s.id === id);
      if (idx >= 0) saves[idx] = entry;
      else saves.unshift(entry);
      writeAll(saves);
      return entry;
    },

    obtenerPartida(id) {
      return readAll().find((s) => s.id === id) || null;
    },

    eliminarPartida(id) {
      const next = readAll().filter((s) => s.id !== id);
      writeAll(next);
    },

    exportarJSON(entry) {
      return JSON.stringify(entry, null, 2);
    },

    importarJSON(rawText) {
      const parsed = JSON.parse(rawText);
      if (!parsed || !Array.isArray(parsed.heroes) || !parsed.aventuraId) {
        throw new Error('Archivo de guardado no válido.');
      }
      return SaveManager.guardarCampana(parsed.id || null, parsed);
    },

    serializarHeroe
  };

  root.MazmorraSave = SaveManager;
})(typeof window !== 'undefined' ? window : globalThis);
