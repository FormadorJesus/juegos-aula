/**
 * sala_movil/config.js
 * ============================================================================
 * CONFIGURACIÓN GLOBAL DEL SISTEMA PANTALLA + MÓVILES (SIN P2P)
 * ============================================================================
 * Cualquier juego del repositorio que cargue `../sala_movil/sdk.js` heredará
 * automáticamente esta configuración.
 *
 * Transportes disponibles (todos 100 % sin P2P, compatibles con Wi-Fi de aula):
 *   - 'firebase' : Firebase Realtime Database por HTTPS (puerto 443).
 *                  ⭐ Recomendado para uso diario con toda la clase (20–40 móviles).
 *                  Solo necesitas pegar tu `firebaseDatabaseUrl` abajo.
 *   - 'ntfy'     : Relay HTTPS estándar (puerto 443) sin registro (ntfy.sh o propio).
 *                  ⚡ Listo para usar al instante sin crear cuentas ni servidores.
 *   - 'ws'       : Servidor WebSocket propio (`wss://` o `ws://`, p. ej. `server/relay-server.mjs`).
 *   - 'local'    : Simulador offline en el mismo navegador (`BroadcastChannel` + `localStorage`).
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'aula_movil_config_v1';

  const DEFAULTS = {
    // Transporte activo por defecto:
    // Si rellenas `firebaseDatabaseUrl`, el sistema usará 'firebase' automáticamente
    // salvo que fuerces otro transporte explícitamente.
    transporte: 'auto', // 'auto' | 'firebase' | 'ntfy' | 'ws' | 'local'

    // 1) FIREBASE REALTIME DATABASE (HTTPS puerto 443 — Recomendado para el aula)
    // Ejemplo: 'https://mi-proyecto-default-rtdb.europe-west1.firebasedatabase.app'
    firebaseDatabaseUrl: '',
    // 'http' = solo peticiones HTTPS GET/POST puras (atraviesa cualquier proxy escolar)
    // 'sse'  = streaming EventSource con respaldo HTTP automático
    firebaseModo: 'http',

    // 2) RELAY HTTPS SIN REGISTRO (puerto 443 — Cero configuración)
    // Funciona sobre POST + SSE/HTTP estándar (sin WebRTC ni P2P).
    ntfyUrl: 'https://ntfy.sh',
    ntfyNamespace: 'juegos-aula-fj',

    // 3) RELAY WEBSOCKET PROPIO OPCIONAL (`sala_movil/server/relay-server.mjs`)
    // Ejemplo: 'wss://mi-relay.run.app' o 'ws://192.168.1.50:8787'
    wsUrl: '',

    // Tiempo de caducidad de salas inactivas (en segundos)
    ttlSalaSegundos: 7200
  };

  function limpiarUrl(url) {
    return String(url || '').trim().replace(/\/+$/, '');
  }

  function limpiarFirebaseUrl(raw) {
    const txt = String(raw || '').trim();
    if (!txt) return '';
    // Si el usuario pega todo el firebaseConfig JSON/JS, extraer databaseURL automáticamente
    const match = txt.match(/https:\/\/[a-z0-9.-]+(?:firebasedatabase\.app|firebaseio\.com)/i);
    if (match) return match[0].replace(/\/+$/, '');
    return txt.replace(/\.json$/i, '').replace(/\/+$/, '');
  }

  function leerOverrides() {
    try {
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function obtenerConfig(customOverrides) {
    const saved = leerOverrides();
    const merged = {
      ...DEFAULTS,
      ...saved,
      ...(customOverrides && typeof customOverrides === 'object' ? customOverrides : {})
    };

    merged.firebaseDatabaseUrl = limpiarFirebaseUrl(merged.firebaseDatabaseUrl);
    merged.firebaseModo = merged.firebaseModo === 'sse' ? 'sse' : 'http';
    merged.ntfyUrl = limpiarUrl(merged.ntfyUrl) || DEFAULTS.ntfyUrl;
    merged.wsUrl = limpiarUrl(merged.wsUrl);
    merged.ntfyNamespace = String(merged.ntfyNamespace || DEFAULTS.ntfyNamespace)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 32) || DEFAULTS.ntfyNamespace;

    let transporteResuelto = merged.transporte;
    if (!transporteResuelto || transporteResuelto === 'auto') {
      if (merged.firebaseDatabaseUrl) {
        transporteResuelto = 'firebase';
      } else if (merged.wsUrl) {
        transporteResuelto = 'ws';
      } else {
        transporteResuelto = 'ntfy';
      }
    }
    merged.transporteEfectivo = transporteResuelto;
    return merged;
  }

  function guardarOverrides(partial) {
    const current = leerOverrides();
    const next = { ...current, ...(partial || {}) };
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }
    } catch (_) {
      // Ignorar si el navegador bloquea storage
    }
    return obtenerConfig();
  }

  function restablecerOverrides() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_) {
      // noop
    }
    return obtenerConfig();
  }

  function generarCodigoConfigJs(cfg) {
    const c = obtenerConfig(cfg);
    const t = c.transporte || 'auto';
    return [
      '// Pega estos valores en sala_movil/config.js (en el objeto DEFAULTS)',
      'const DEFAULTS = {',
      `  transporte: ${JSON.stringify(t)},`,
      `  firebaseDatabaseUrl: ${JSON.stringify(c.firebaseDatabaseUrl)},`,
      `  firebaseModo: ${JSON.stringify(c.firebaseModo || 'http')},`,
      `  ntfyUrl: ${JSON.stringify(c.ntfyUrl)},`,
      `  ntfyNamespace: ${JSON.stringify(c.ntfyNamespace)},`,
      `  wsUrl: ${JSON.stringify(c.wsUrl)},`,
      `  ttlSalaSegundos: ${Number(c.ttlSalaSegundos) || 7200}`,
      '};'
    ].join('\n');
  }

  root.AulaMovilConfig = {
    STORAGE_KEY,
    DEFAULTS,
    obtenerConfig,
    guardarOverrides,
    restablecerOverrides,
    generarCodigoConfigJs
  };
})(typeof window !== 'undefined' ? window : globalThis);
