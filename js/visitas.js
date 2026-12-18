/**
 * js/visitas.js
 * ============================================================================
 * CONTADOR GLOBAL DE VISITAS POR JUEGO (FIREBASE REALTIME DATABASE · HTTPS 443)
 * ============================================================================
 * - Reutiliza automáticamente la URL de Firebase configurada en `sala_movil/config.js`
 *   (y cualquier override guardado en `localStorage` desde Sala Móvil).
 * - Usa peticiones HTTPS GET / PUT puras con incremento atómico en servidor
 *   (`{ ".sv": { "increment": 1 } }`), sin SDKs pesados e inmune a proxies escolares.
 * - Ruta principal en Firebase: `/salas/__visitas__/<juegoId>` (compatible de serie
 *   con las reglas de Firebase de Sala Móvil sin tener que modificar la consola).
 *   Si esa ruta devolviera 401/403, prueba automáticamente `/visitas/<juegoId>`.
 * - Mantiene caché local en `localStorage` como respaldo sin conexión.
 *
 * Uso automático dentro de cualquier juego:
 *   <script src="../js/visitas.js" data-juego="duelo_oeste" defer></script>
 *
 * Uso en el lanzador principal (`index.html`):
 *   <script src="./sala_movil/config.js"></script>
 *   <script src="./js/visitas.js"></script>
 *   const { counts } = await window.AulaVisitas.cargarTodas();
 */
(function (root) {
  'use strict';

  const DEFAULT_FIREBASE_URL = 'https://aula-juego-default-rtdb.europe-west1.firebasedatabase.app';
  const SALA_CONFIG_STORAGE_KEY = 'aula_movil_config_v2';
  const CACHE_STORAGE_KEY = 'aula_visitas_cache_v1';
  const PATH_SESSION_KEY = 'aula_visitas_fb_path_v1';
  const DEBOUNCE_SESSION_KEY = 'aula_visitas_last_hit_v1';

  const PRIMARY_PATH = 'salas/__visitas__';
  const FALLBACK_PATH = 'visitas';
  const DEBOUNCE_MS = 2500;

  const numberFormatter = (typeof Intl !== 'undefined' && Intl.NumberFormat)
    ? new Intl.NumberFormat('es-ES')
    : { format: (n) => String(n) };

  function limpiarFirebaseUrl(raw) {
    const txt = String(raw || '').trim();
    if (!txt) return '';
    const match = txt.match(/https:\/\/[a-z0-9.-]+(?:firebasedatabase\.app|firebaseio\.com)/i);
    if (match) return match[0].replace(/\/+$/, '');
    return txt.replace(/\.json$/i, '').replace(/\/+$/, '');
  }

  function obtenerFirebaseUrl() {
    try {
      if (root.AulaMovilConfig && typeof root.AulaMovilConfig.obtenerConfig === 'function') {
        const cfg = root.AulaMovilConfig.obtenerConfig();
        const url = limpiarFirebaseUrl(cfg && cfg.firebaseDatabaseUrl);
        if (url) return url;
      }
    } catch (_) {}

    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(SALA_CONFIG_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const url = limpiarFirebaseUrl(parsed && parsed.firebaseDatabaseUrl);
          if (url) return url;
        }
      }
    } catch (_) {}

    return DEFAULT_FIREBASE_URL;
  }

  function normalizarClave(juegoId) {
    return String(juegoId || '')
      .trim()
      .replace(/[.#$\[\]\/\s]+/g, '_')
      .slice(0, 64);
  }

  function sanitizarNumero(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.floor(n);
  }

  function normalizarMapa(rawObj) {
    const out = {};
    if (!rawObj || typeof rawObj !== 'object') return out;
    for (const [k, v] of Object.entries(rawObj)) {
      const clave = normalizarClave(k);
      if (!clave) continue;
      if (typeof v === 'number' || typeof v === 'string') {
        out[clave] = sanitizarNumero(v);
      } else if (v && typeof v === 'object' && 'count' in v) {
        out[clave] = sanitizarNumero(v.count);
      }
    }
    return out;
  }

  function leerCacheLocal() {
    try {
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      if (!raw) return {};
      return normalizarMapa(JSON.parse(raw));
    } catch (_) {
      return {};
    }
  }

  function guardarCacheLocal(mapa) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(normalizarMapa(mapa)));
    } catch (_) {}
  }

  function actualizarCacheJuego(clave, valor) {
    const cache = leerCacheLocal();
    cache[clave] = sanitizarNumero(valor);
    guardarCacheLocal(cache);
    return cache;
  }

  function obtenerRutaPreferida(forzarPrincipal) {
    if (forzarPrincipal) return PRIMARY_PATH;
    try {
      if (typeof sessionStorage !== 'undefined') {
        const saved = sessionStorage.getItem(PATH_SESSION_KEY);
        if (saved === PRIMARY_PATH || saved === FALLBACK_PATH) return saved;
      }
    } catch (_) {}
    return PRIMARY_PATH;
  }

  function guardarRutaActiva(ruta) {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(PATH_SESSION_KEY, ruta);
      }
    } catch (_) {}
  }

  function fueContadoRecientemente(clave) {
    try {
      if (typeof sessionStorage === 'undefined') return false;
      const raw = sessionStorage.getItem(DEBOUNCE_SESSION_KEY);
      const map = raw ? JSON.parse(raw) : {};
      const lastTs = Number(map && map[clave]) || 0;
      return (Date.now() - lastTs) < DEBOUNCE_MS;
    } catch (_) {
      return false;
    }
  }

  function marcarContadoAhora(clave) {
    try {
      if (typeof sessionStorage === 'undefined') return;
      const raw = sessionStorage.getItem(DEBOUNCE_SESSION_KEY);
      const map = (raw && typeof JSON.parse(raw) === 'object') ? JSON.parse(raw) : {};
      map[clave] = Date.now();
      sessionStorage.setItem(DEBOUNCE_SESSION_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  async function fetchJsonConTimeout(url, options, timeoutMs) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 6500) : null;
    try {
      const res = await fetch(url, {
        ...(options || {}),
        ...(controller ? { signal: controller.signal } : {})
      });
      return res;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * Lee de Firebase el recuento de visitas de todos los juegos en una sola petición.
   * Si `/visitas` devuelve 401/403, prueba automáticamente `/salas/__visitas__`.
   */
  async function cargarTodas(opts) {
    const forzar = Boolean(opts && opts.forzar);
    const dbUrl = obtenerFirebaseUrl();
    const rutaInicial = obtenerRutaPreferida(forzar);
    const rutasAProbar = rutaInicial === PRIMARY_PATH
      ? [PRIMARY_PATH, FALLBACK_PATH]
      : [FALLBACK_PATH, PRIMARY_PATH];

    let ultimoEstado = 0;

    for (const ruta of rutasAProbar) {
      try {
        const res = await fetchJsonConTimeout(
          `${dbUrl}/${ruta}.json`,
          { method: 'GET', cache: 'no-store' },
          6500
        );
        ultimoEstado = res.status;

        if (res.ok) {
          const data = await res.json();
          const counts = normalizarMapa(data);
          guardarRutaActiva(ruta);
          guardarCacheLocal(counts);
          return { counts, fuente: 'firebase', ruta };
        }

        // Solo probar ruta alternativa si el fallo es de permisos (401/403)
        if (res.status !== 401 && res.status !== 403) {
          break;
        }
      } catch (_) {
        // Error de red / sin conexión: pasar al respaldo local
        break;
      }
    }

    return {
      counts: leerCacheLocal(),
      fuente: 'local',
      ruta: null,
      httpStatus: ultimoEstado || 0
    };
  }

  /**
   * Incrementa atómicamente en +1 el contador del juego en Firebase Realtime Database.
   */
  async function registrarVisita(juegoId, opts) {
    const clave = normalizarClave(juegoId);
    if (!clave) return null;

    const ignorarDebounce = Boolean(opts && opts.forzar);
    if (!ignorarDebounce && fueContadoRecientemente(clave)) {
      const cache = leerCacheLocal();
      return { juegoId: clave, visitas: cache[clave] || 0, fuente: 'debounce' };
    }
    marcarContadoAhora(clave);

    const dbUrl = obtenerFirebaseUrl();
    const rutaInicial = obtenerRutaPreferida(false);
    const rutasAProbar = rutaInicial === PRIMARY_PATH
      ? [PRIMARY_PATH, FALLBACK_PATH]
      : [FALLBACK_PATH, PRIMARY_PATH];

    const body = JSON.stringify({ '.sv': { increment: 1 } });

    for (const ruta of rutasAProbar) {
      try {
        const res = await fetchJsonConTimeout(
          `${dbUrl}/${ruta}/${encodeURIComponent(clave)}.json`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body,
            keepalive: true
          },
          6500
        );

        if (res.ok) {
          const valor = sanitizarNumero(await res.json());
          guardarRutaActiva(ruta);
          actualizarCacheJuego(clave, valor);
          return { juegoId: clave, visitas: valor, fuente: 'firebase', ruta };
        }

        if (res.status !== 401 && res.status !== 403) {
          break;
        }
      } catch (_) {
        break;
      }
    }

    // Respaldo sin conexión: incrementar caché local
    const cache = leerCacheLocal();
    const nextLocal = (cache[clave] || 0) + 1;
    actualizarCacheJuego(clave, nextLocal);
    return { juegoId: clave, visitas: nextLocal, fuente: 'local' };
  }

  function formatearNumero(n) {
    return numberFormatter.format(sanitizarNumero(n));
  }

  function formatearTextoVisitas(n) {
    const num = sanitizarNumero(n);
    return `${formatearNumero(num)} ${num === 1 ? 'visita' : 'visitas'}`;
  }

  function detectarJuegoActual() {
    if (typeof document === 'undefined') return '';
    const current = document.currentScript;
    if (current && current.dataset && current.dataset.juego) {
      return current.dataset.juego.trim();
    }
    const tagged = document.querySelector('script[src*="visitas.js"][data-juego]');
    if (tagged && tagged.dataset && tagged.dataset.juego) {
      return tagged.dataset.juego.trim();
    }
    return '';
  }

  root.AulaVisitas = {
    PRIMARY_PATH,
    FALLBACK_PATH,
    obtenerFirebaseUrl,
    normalizarClave,
    leerCacheLocal,
    cargarTodas,
    registrarVisita,
    formatearNumero,
    formatearTextoVisitas
  };

  // Auto-registro si el script incluye el atributo `data-juego="<carpeta>"`
  const juegoAuto = detectarJuegoActual();
  if (juegoAuto && juegoAuto !== 'none' && juegoAuto !== 'false') {
    registrarVisita(juegoAuto).catch(() => {});
  }
})(typeof window !== 'undefined' ? window : globalThis);
