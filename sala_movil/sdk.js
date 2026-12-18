/**
 * sala_movil/sdk.js
 * ============================================================================
 * SDK REUTILIZABLE PANTALLA (HOST) + MÓVILES (MANDOS SECRETOS) — SIN P2P
 * ============================================================================
 * Incluye en cualquier juego de `juegos-aula`:
 *   <script src="../sala_movil/sdk.js"></script>
 *
 * Ejemplo mínimo en la pizarra (Host):
 *   const sala = await AulaMovil.crearHost({
 *     juegoId: 'mi_juego',
 *     tituloJuego: 'Mi Juego de Cartas',
 *     minJugadores: 2,
 *     maxJugadores: 8
 *   });
 *   sala.montarLobby('#contenedor-lobby', {
 *     onEmpezar: (jugadores) => jugarRonda(jugadores)
 *   });
 *   const res = await sala.pedirAccionOculta({
 *     rondaId: 'r1',
 *     tiempoSegundos: 30,
 *     vistaPorJugador: (j) => ({
 *       tipo: 'cartas',
 *       titulo: 'Elige tu carta secreta',
 *       items: [...]
 *     })
 *   });
 */
(function (root) {
  'use strict';

  const PALETA_JUGADORES = [
    '#38bdf8', '#f59e0b', '#10b981', '#f43f5e',
    '#a855f7', '#ec4899', '#14b8a6', '#eab308',
    '#6366f1', '#fb923c', '#22c55e', '#06b6d4'
  ];

  const AVATARES_DEFECTO = [
    '🦊', '🦉', '🐉', '🦁', '🐼', '🐙',
    '🦄', '🐸', '🐯', '🦅', '🐺', '🐝',
    '🚀', '⚡', '🛡️', '🎯', '🌟', '🔮'
  ];

  const ALFABETO_SALA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  function detectarRutaBase() {
    if (typeof document === 'undefined') return './';
    const current = document.currentScript;
    if (current && current.src) {
      return current.src.replace(/sdk\.js(\?.*)?$/i, '');
    }
    const scripts = document.getElementsByTagName('script');
    for (let i = scripts.length - 1; i >= 0; i--) {
      if (scripts[i].src && /sdk\.js(\?.*)?$/i.test(scripts[i].src)) {
        return scripts[i].src.replace(/sdk\.js(\?.*)?$/i, '');
      }
    }
    return '../sala_movil/';
  }

  const BASE_URL = detectarRutaBase();
  let depsPromise = null;

  function cargarScript(url) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`No se pudo cargar ${url}`));
      document.head.appendChild(s);
    });
  }

  function listo() {
    if (root.AulaMovilConfig && root.AulaMovilQR && root.AulaMovilTransports) {
      return Promise.resolve();
    }
    if (!depsPromise) {
      const base = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
      const cola = [];
      if (!root.AulaMovilConfig) cola.push(`${base}config.js`);
      if (!root.AulaMovilQR) cola.push(`${base}js/qr.js`);
      if (!root.AulaMovilTransports) cola.push(`${base}js/transports.js`);
      depsPromise = cola.reduce((p, src) => p.then(() => cargarScript(src)), Promise.resolve());
    }
    return depsPromise;
  }

  function generarCodigoSala(longitud) {
    const len = longitud || 4;
    let out = '';
    for (let i = 0; i < len; i++) {
      out += ALFABETO_SALA[Math.floor(Math.random() * ALFABETO_SALA.length)];
    }
    return out;
  }

  function normalizarCodigo(cod) {
    return String(cod || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolverUrlMando(codigoSala, cfg, opciones) {
    const base = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
    const url = new URL(
      (opciones && opciones.mandoUrl) || `${base}mando.html`,
      typeof location !== 'undefined' ? location.href : 'http://localhost/'
    );
    url.searchParams.set('sala', codigoSala);
    const tipo = cfg.transporteEfectivo;

    // Solo añadimos parámetros de transporte si no coinciden con defaults o si es local/custom,
    // así el móvil se conecta sin configuración extra aunque el profe configure desde localStorage.
    const defaults = root.AulaMovilConfig.DEFAULTS;
    if (tipo === 'local') {
      url.searchParams.set('t', 'local');
    } else if (tipo === 'firebase') {
      url.searchParams.set('t', 'firebase');
      if (cfg.firebaseDatabaseUrl && cfg.firebaseDatabaseUrl !== defaults.firebaseDatabaseUrl) {
        url.searchParams.set('db', cfg.firebaseDatabaseUrl);
      }
    } else if (tipo === 'ws') {
      url.searchParams.set('t', 'ws');
      if (cfg.wsUrl && cfg.wsUrl !== defaults.wsUrl) {
        url.searchParams.set('ws', cfg.wsUrl);
      }
    } else if (tipo === 'ntfy') {
      url.searchParams.set('t', 'ntfy');
      if (cfg.ntfyUrl && cfg.ntfyUrl !== defaults.ntfyUrl) {
        url.searchParams.set('ntfy', cfg.ntfyUrl);
      }
      if (cfg.ntfyNamespace && cfg.ntfyNamespace !== defaults.ntfyNamespace) {
        url.searchParams.set('ns', cfg.ntfyNamespace);
      }
    }
    return url.toString();
  }

  // ==========================================================================
  // 1. HOST (PIZARRA / PANTALLA PRINCIPAL)
  // ==========================================================================
  async function crearHost(opciones) {
    await listo();
    const opts = opciones || {};
    const cfg = root.AulaMovilConfig.obtenerConfig(opts.config || (opts.transporte ? { transporte: opts.transporte } : null));
    const codigoSala = normalizarCodigo(opts.codigoSala) || generarCodigoSala(4);
    const juegoId = String(opts.juegoId || 'juego_aula');
    const tituloJuego = String(opts.tituloJuego || 'Juego de Aula');
    const minJugadores = Math.max(1, Number(opts.minJugadores) || 2);
    const maxJugadores = Math.max(minJugadores, Number(opts.maxJugadores) || 30);

    const jugadoresMap = new Map();
    const ultimasVistas = new Map();
    const listeners = {
      jugadores: new Set(),
      accion: new Set(),
      estado: new Set(),
      custom: new Set()
    };

    let bloqueada = false;
    let rondaActiva = null;
    let lobbyMount = null;
    let estadoConexion = 'desconectado';
    let detalleEstado = '';
    let pingInterval = null;
    let cerrado = false;

    const urlMando = resolverUrlMando(codigoSala, cfg, opts);

    function listaJugadores() {
      return Array.from(jugadoresMap.values()).map((j) => ({ ...j }));
    }

    function emitirJugadores() {
      const lista = listaJugadores();
      listeners.jugadores.forEach((fn) => {
        try { fn(lista); } catch (e) { console.error(e); }
      });
      if (lobbyMount) lobbyMount.actualizar();
    }

    function obtenerResumenSala() {
      return {
        codigoSala,
        juegoId,
        tituloJuego,
        bloqueada,
        maxJugadores,
        totalJugadores: jugadoresMap.size
      };
    }

    const transport = root.AulaMovilTransports.crear({
      tipo: cfg.transporteEfectivo,
      codigoSala,
      rol: 'host',
      participanteId: 'host',
      config: cfg,
      onEstado(st, detail) {
        estadoConexion = st;
        detalleEstado = detail || '';
        listeners.estado.forEach((fn) => {
          try { fn(st, detalleEstado); } catch (e) { console.error(e); }
        });
        if (lobbyMount) lobbyMount.actualizar();
      },
      onMensaje(msg) {
        if (!msg || typeof msg !== 'object') return;
        manejarMensajeEntrante(msg);
      }
    });

    function asignarEstiloJugador(idx, avatarPreferido) {
      const color = PALETA_JUGADORES[idx % PALETA_JUGADORES.length];
      const avatar = avatarPreferido || AVATARES_DEFECTO[idx % AVATARES_DEFECTO.length];
      return { color, avatar };
    }

    async function manejarMensajeEntrante(msg) {
      if (cerrado) return;

      if (msg.type === 'join') {
        const pid = String(msg.playerId || '').trim();
        if (!pid) return;
        const existente = jugadoresMap.get(pid);

        if (existente) {
          existente.conectado = true;
          existente.ultimaVez = Date.now();
          if (msg.nombre && String(msg.nombre).trim()) {
            existente.nombre = String(msg.nombre).trim().slice(0, 22);
          }
          if (msg.avatar) existente.avatar = String(msg.avatar).slice(0, 4);

          await transport.enviar(pid, {
            type: 'welcome',
            reconectado: true,
            jugador: { ...existente },
            sala: obtenerResumenSala()
          });

          // Reenviar última vista privada al reconectar para que no pierda sus cartas
          if (ultimasVistas.has(pid)) {
            await transport.enviar(pid, {
              type: 'view',
              vista: ultimasVistas.get(pid)
            });
          }
          emitirJugadores();
          return;
        }

        if (bloqueada) {
          await transport.enviar(pid, {
            type: 'rejected',
            motivo: 'La sala ya está cerrada porque la partida ha comenzado.'
          });
          return;
        }

        if (jugadoresMap.size >= maxJugadores) {
          await transport.enviar(pid, {
            type: 'rejected',
            motivo: `La sala está llena (máximo ${maxJugadores} jugadores).`
          });
          return;
        }

        const nombreLimpio = String(msg.nombre || `Jugador ${jugadoresMap.size + 1}`)
          .trim()
          .slice(0, 22) || `Jugador ${jugadoresMap.size + 1}`;
        const estilo = asignarEstiloJugador(jugadoresMap.size, msg.avatar);
        const jugador = {
          id: pid,
          nombre: nombreLimpio,
          avatar: estilo.avatar,
          color: estilo.color,
          conectado: true,
          unidoEn: Date.now(),
          ultimaVez: Date.now()
        };
        jugadoresMap.set(pid, jugador);

        await transport.enviar(pid, {
          type: 'welcome',
          reconectado: false,
          jugador: { ...jugador },
          sala: obtenerResumenSala()
        });

        const vistaInicial = {
          tipo: 'espera',
          titulo: `¡Dentro de ${tituloJuego}!`,
          subtitulo: 'Mira la pantalla principal. En cuanto el docente inicie la ronda aparecerán tus opciones aquí.',
          icono: jugador.avatar
        };
        ultimasVistas.set(pid, vistaInicial);
        await transport.enviar(pid, { type: 'view', vista: vistaInicial });
        emitirJugadores();
        return;
      }

      if (msg.type === 'ping') {
        const j = jugadoresMap.get(msg.playerId);
        if (j) {
          j.ultimaVez = Date.now();
          if (!j.conectado) {
            j.conectado = true;
            emitirJugadores();
          }
        }
        return;
      }

      if (msg.type === 'leave') {
        const j = jugadoresMap.get(msg.playerId);
        if (j) {
          j.conectado = false;
          j.ultimaVez = Date.now();
          emitirJugadores();
        }
        return;
      }

      if (msg.type === 'action') {
        const jugador = jugadoresMap.get(msg.playerId);
        if (!jugador) return;
        jugador.conectado = true;
        jugador.ultimaVez = Date.now();

        const accion = {
          ...(msg.accion || {}),
          jugadorId: jugador.id,
          recibidoEn: Date.now()
        };

        // Resolver ronda oculta activa si corresponde
        if (rondaActiva && (!accion.rondaId || accion.rondaId === rondaActiva.rondaId)) {
          rondaActiva.registrar(jugador, accion);
        }

        listeners.accion.forEach((fn) => {
          try { fn({ ...jugador }, accion); } catch (e) { console.error(e); }
        });
        return;
      }

      if (msg.type === 'custom') {
        const jugador = jugadoresMap.get(msg.playerId) || null;
        listeners.custom.forEach((fn) => {
          try { fn(jugador ? { ...jugador } : null, msg.evento, msg.datos); } catch (e) { console.error(e); }
        });
      }
    }

    await transport.conectar();

    // Control de presencia cada 12s
    pingInterval = setInterval(() => {
      if (cerrado) return;
      const now = Date.now();
      let cambio = false;
      for (const j of jugadoresMap.values()) {
        if (j.conectado && now - j.ultimaVez > 35000) {
          j.conectado = false;
          cambio = true;
        }
      }
      if (cambio) emitirJugadores();
    }, 12000);

    const api = {
      codigoSala,
      juegoId,
      tituloJuego,
      urlMando,
      config: cfg,
      transporte: cfg.transporteEfectivo,

      getEstado() {
        return { estado: estadoConexion, detalle: detalleEstado };
      },

      getJugadores: listaJugadores,

      getJugador(playerId) {
        const j = jugadoresMap.get(playerId);
        return j ? { ...j } : null;
      },

      bloquearSala(valor) {
        bloqueada = Boolean(valor);
        if (lobbyMount) lobbyMount.actualizar();
      },

      async expulsarJugador(playerId, motivo) {
        if (!jugadoresMap.has(playerId)) return;
        jugadoresMap.delete(playerId);
        ultimasVistas.delete(playerId);
        try {
          await transport.enviar(playerId, {
            type: 'kicked',
            motivo: motivo || 'El docente te ha retirado de la sala.'
          });
        } catch (_) {}
        emitirJugadores();
      },

      async enviarVistaPrivada(playerId, vista) {
        if (!jugadoresMap.has(playerId)) return;
        const payload = {
          ...vista,
          enviadoEn: Date.now()
        };
        ultimasVistas.set(playerId, payload);
        await transport.enviar(playerId, {
          type: 'view',
          vista: payload
        });
      },

      async enviarVistaATodos(vistaOConstructor) {
        const lista = listaJugadores();
        const tareas = lista.map((j, idx) => {
          const vista = typeof vistaOConstructor === 'function'
            ? vistaOConstructor(j, idx)
            : vistaOConstructor;
          if (!vista) return Promise.resolve();
          return api.enviarVistaPrivada(j.id, vista);
        });
        await Promise.all(tareas);
      },

      async enviarEsperaATodos(titulo, subtitulo) {
        await api.enviarVistaATodos({
          tipo: 'espera',
          titulo: titulo || 'Mira la pizarra',
          subtitulo: subtitulo || 'Esperando a la siguiente fase de la partida...'
        });
      },

      async enviarResultadoPersonal(playerId, resultado) {
        await api.enviarVistaPrivada(playerId, {
          tipo: 'resultado',
          ...resultado
        });
      },

      async enviarCustom(destino, evento, datos) {
        await transport.enviar(destino, {
          type: 'custom',
          evento,
          datos
        });
      },

      /**
       * Helper de alto nivel para rondas simultáneas secretas.
       * Reparte una vista privada a cada jugador y espera a que todos envíen
       * su selección oculta (o se agote el tiempo / el docente cierre la ronda).
       */
      pedirAccionOculta(cfgRonda) {
        if (rondaActiva) {
          rondaActiva.cerrar(false);
        }

        const rondaId = String((cfgRonda && cfgRonda.rondaId) || `ronda_${Date.now()}`);
        const tiempoSegundos = Number(cfgRonda && cfgRonda.tiempoSegundos) || 0;
        const permitirCambio = Boolean(cfgRonda && cfgRonda.permitirCambio);
        const autoEspera = cfgRonda && cfgRonda.autoEspera !== undefined ? cfgRonda.autoEspera : !permitirCambio;
        const filtro = cfgRonda && typeof cfgRonda.filtroJugadores === 'function'
          ? cfgRonda.filtroJugadores
          : (j) => j.conectado;

        const participantes = listaJugadores().filter(filtro);
        const idsObjetivo = new Set(participantes.map((j) => j.id));
        const respuestas = new Map();
        let timer = null;
        let resolverFn = null;

        const promesa = new Promise((resolve) => {
          resolverFn = resolve;
        });

        function cerrar(expirado) {
          if (!rondaActiva || rondaActiva.rondaId !== rondaId) return;
          if (timer) {
            clearTimeout(timer);
            timer = null;
          }
          const resultado = {
            rondaId,
            expirado: Boolean(expirado),
            completadoATiempo: !expirado && respuestas.size >= idsObjetivo.size,
            totalEsperados: idsObjetivo.size,
            respuestasPorId: Object.fromEntries(respuestas.entries()),
            lista: participantes.map((j) => ({
              jugador: j,
              accion: respuestas.get(j.id) || null
            }))
          };
          rondaActiva = null;
          resolverFn(resultado);
        }

        rondaActiva = {
          rondaId,
          cerrar,
          registrar(jugador, accion) {
            if (!idsObjetivo.has(jugador.id)) return;
            if (!permitirCambio && respuestas.has(jugador.id)) return;
            respuestas.set(jugador.id, accion);

            if (autoEspera) {
              api.enviarVistaPrivada(jugador.id, {
                tipo: 'espera',
                bloqueado: true,
                titulo: '¡Jugada guardada en secreto! 🔒',
                subtitulo: 'Nadie puede ver lo que has elegido. Espera a que terminen tus compañeros.',
                icono: '🔒'
              }).catch(() => {});
            }

            if (cfgRonda && typeof cfgRonda.onProgreso === 'function') {
              try {
                cfgRonda.onProgreso({
                  rondaId,
                  listos: respuestas.size,
                  total: idsObjetivo.size,
                  jugador,
                  jugadoresListos: Array.from(respuestas.keys())
                });
              } catch (e) { console.error(e); }
            }

            if (!permitirCambio && respuestas.size >= idsObjetivo.size && idsObjetivo.size > 0) {
              cerrar(false);
            }
          }
        };

        // Enviar vistas secretas a cada participante (y espera al resto)
        const vistasPromises = listaJugadores().map((j, idx) => {
          if (!idsObjetivo.has(j.id)) {
            return api.enviarVistaPrivada(j.id, {
              tipo: 'espera',
              titulo: 'Observa la pizarra',
              subtitulo: 'En esta fase actúan otros jugadores.'
            });
          }
          const baseVista = typeof cfgRonda.vistaPorJugador === 'function'
            ? cfgRonda.vistaPorJugador(j, idx)
            : cfgRonda.vista;
          if (!baseVista) return Promise.resolve();
          return api.enviarVistaPrivada(j.id, {
            ...baseVista,
            rondaId,
            tiempoSegundos: tiempoSegundos || baseVista.tiempoSegundos || 0
          });
        });
        Promise.all(vistasPromises).catch(() => {});

        if (tiempoSegundos > 0) {
          timer = setTimeout(() => cerrar(true), tiempoSegundos * 1000);
        }

        if (idsObjetivo.size === 0) {
          setTimeout(() => cerrar(false), 50);
        }

        return promesa;
      },

      forzarCierreRonda() {
        if (rondaActiva) rondaActiva.cerrar(false);
      },

      onJugadoresCambio(cb) {
        listeners.jugadores.add(cb);
        return () => listeners.jugadores.delete(cb);
      },

      onAccion(cb) {
        listeners.accion.add(cb);
        return () => listeners.accion.delete(cb);
      },

      onEstado(cb) {
        listeners.estado.add(cb);
        return () => listeners.estado.delete(cb);
      },

      onMensajeCustom(cb) {
        listeners.custom.add(cb);
        return () => listeners.custom.delete(cb);
      },

      generarQrSVG(tamano) {
        return root.AulaMovilQR.generarSVG(urlMando, { size: tamano || 220, margin: 3 });
      },

      /**
       * Renderiza un Lobby plug-and-play (QR + Código + Lista de jugadores + Controles)
       * dentro de cualquier contenedor del juego.
       */
      montarLobby(selectorOEl, lobbyOpts) {
        const container = typeof selectorOEl === 'string'
          ? document.querySelector(selectorOEl)
          : selectorOEl;
        if (!container) return null;
        const lOpts = lobbyOpts || {};

        if (!document.getElementById('aula-movil-lobby-styles')) {
          const st = document.createElement('style');
          st.id = 'aula-movil-lobby-styles';
          st.textContent = `
            .am-lobby {
              background: linear-gradient(145deg, #132138, #0d1626);
              border: 1.5px solid rgba(148,163,184,0.3);
              border-radius: 20px;
              padding: 20px;
              color: #f1f5f9;
              font-family: 'Chakra Petch', 'Segoe UI', system-ui, sans-serif;
              display: grid;
              grid-template-columns: minmax(220px, 270px) 1fr;
              gap: 20px;
              align-items: start;
            }
            @media (max-width: 760px) {
              .am-lobby { grid-template-columns: 1fr; }
            }
            .am-qr-box {
              background: #0b1220;
              border: 1px solid rgba(56,189,248,0.35);
              border-radius: 16px;
              padding: 16px;
              text-align: center;
            }
            .am-qr-svg {
              background: #fff;
              padding: 10px;
              border-radius: 12px;
              display: inline-block;
              cursor: zoom-in;
              box-shadow: 0 8px 24px rgba(0,0,0,0.35);
            }
            .am-qr-svg svg { display: block; max-width: 100%; height: auto; }
            .am-code {
              margin-top: 12px;
              font-size: 2rem;
              font-weight: 800;
              letter-spacing: 0.28em;
              color: #fde047;
              background: rgba(245,158,11,0.12);
              border: 1px dashed rgba(245,158,11,0.55);
              border-radius: 10px;
              padding: 6px 10px;
              padding-left: calc(10px + 0.28em);
            }
            .am-net-pill {
              display: inline-flex;
              align-items: center;
              gap: 6px;
              margin-top: 10px;
              font-size: 0.78rem;
              padding: 4px 10px;
              border-radius: 999px;
              background: rgba(16,185,129,0.15);
              border: 1px solid rgba(16,185,129,0.45);
              color: #6ee7b7;
              font-weight: 700;
            }
            .am-net-pill.warn { background: rgba(245,158,11,0.15); border-color: rgba(245,158,11,0.5); color: #fcd34d; }
            .am-net-pill.err { background: rgba(244,63,94,0.15); border-color: rgba(244,63,94,0.5); color: #fda4af; }
            .am-players-head {
              display: flex;
              justify-content: space-between;
              align-items: center;
              gap: 10px;
              flex-wrap: wrap;
              margin-bottom: 12px;
            }
            .am-players-title { font-size: 1.15rem; font-weight: 700; color: #e2e8f0; }
            .am-players-grid {
              display: grid;
              grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
              gap: 10px;
              min-height: 92px;
            }
            .am-player-chip {
              background: #162238;
              border: 1.5px solid rgba(148,163,184,0.28);
              border-left-width: 5px;
              border-radius: 12px;
              padding: 10px 12px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 8px;
            }
            .am-player-chip.offline { opacity: 0.55; }
            .am-player-info { display: flex; align-items: center; gap: 8px; min-width: 0; }
            .am-player-name { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .am-kick-btn {
              background: transparent;
              border: 0;
              color: #94a3b8;
              cursor: pointer;
              font-size: 0.9rem;
              padding: 2px 6px;
              border-radius: 6px;
            }
            .am-kick-btn:hover { background: rgba(244,63,94,0.2); color: #fda4af; }
            .am-empty {
              grid-column: 1 / -1;
              padding: 22px;
              text-align: center;
              border: 1.5px dashed rgba(148,163,184,0.3);
              border-radius: 12px;
              color: #94a3b8;
            }
            .am-actions {
              margin-top: 16px;
              display: flex;
              gap: 10px;
              flex-wrap: wrap;
              align-items: center;
            }
            .am-btn {
              border: 1.5px solid rgba(148,163,184,0.35);
              background: #1e293b;
              color: #f8fafc;
              border-radius: 10px;
              padding: 10px 16px;
              font-family: inherit;
              font-size: 0.92rem;
              font-weight: 700;
              cursor: pointer;
              transition: transform .12s, background .12s;
            }
            .am-btn:hover:not(:disabled) { transform: translateY(-1px); background: #293850; }
            .am-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            .am-btn.primary {
              background: linear-gradient(135deg, #10b981, #059669);
              border-color: #34d399;
              color: #022c22;
            }
            .am-btn.primary:hover:not(:disabled) { background: linear-gradient(135deg, #34d399, #10b981); }
            .am-url-copy {
              margin-top: 8px;
              font-size: 0.74rem;
              color: #94a3b8;
              word-break: break-all;
            }
            .am-modal-qr {
              position: fixed;
              inset: 0;
              background: rgba(2,6,23,0.9);
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              z-index: 9999;
              gap: 16px;
              padding: 24px;
            }
            .am-modal-qr .am-qr-big { background: #fff; padding: 18px; border-radius: 18px; }
          `;
          document.head.appendChild(st);
        }

        const qrSvg = api.generarQrSVG(200);
        container.innerHTML = `
          <div class="am-lobby">
            <div class="am-qr-box">
              <div class="am-qr-svg" data-am-zoom title="Pulsa para ampliar el QR">${qrSvg}</div>
              <div class="am-code">${escapeHtml(codigoSala)}</div>
              <div class="am-net-pill" data-am-status>Conectando...</div>
              <div class="am-url-copy">Escanea el QR con el móvil o copia el enlace</div>
              <div style="margin-top:8px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;">
                <button type="button" class="am-btn" style="padding:6px 10px;font-size:0.8rem;" data-am-copy>📋 Copiar enlace</button>
                <button type="button" class="am-btn" style="padding:6px 10px;font-size:0.8rem;" data-am-sim>📱 Abrir móvil</button>
              </div>
            </div>
            <div>
              <div class="am-players-head">
                <div class="am-players-title">👥 Jugadores en sala (<span data-am-count>0</span> / ${maxJugadores})</div>
                <button type="button" class="am-btn" style="padding:6px 12px;font-size:0.82rem;" data-am-lock>🔓 Sala abierta</button>
              </div>
              <div class="am-players-grid" data-am-list></div>
              <div class="am-actions">
                ${lOpts.onEmpezar ? `<button type="button" class="am-btn primary" data-am-start disabled>▶ Empezar partida (mín. ${minJugadores})</button>` : ''}
                ${lOpts.botonExtraHtml || ''}
              </div>
            </div>
          </div>
        `;

        const statusEl = container.querySelector('[data-am-status]');
        const countEl = container.querySelector('[data-am-count]');
        const listEl = container.querySelector('[data-am-list]');
        const startBtn = container.querySelector('[data-am-start]');
        const lockBtn = container.querySelector('[data-am-lock]');
        const copyBtn = container.querySelector('[data-am-copy]');
        const simBtn = container.querySelector('[data-am-sim]');
        const zoomEl = container.querySelector('[data-am-zoom]');

        zoomEl.addEventListener('click', () => {
          const modal = document.createElement('div');
          modal.className = 'am-modal-qr';
          modal.innerHTML = `
            <div style="color:#fde047;font-size:2.4rem;font-weight:800;letter-spacing:0.3em;">${escapeHtml(codigoSala)}</div>
            <div class="am-qr-big">${api.generarQrSVG(360)}</div>
            <div style="color:#cbd5e1;font-size:1rem;">Pulsa en cualquier lugar para cerrar</div>
          `;
          modal.addEventListener('click', () => modal.remove());
          document.body.appendChild(modal);
        });

        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(urlMando);
            copyBtn.textContent = '✓ ¡Copiado!';
            setTimeout(() => { copyBtn.textContent = '📋 Copiar enlace'; }, 1600);
          } catch (_) {
            prompt('Copia este enlace para los móviles:', urlMando);
          }
        });

        simBtn.addEventListener('click', () => {
          if (typeof lOpts.onAbrirSimulador === 'function') {
            lOpts.onAbrirSimulador(urlMando);
          } else {
            window.open(urlMando, '_blank', 'noopener,width=410,height=760');
          }
        });

        lockBtn.addEventListener('click', () => {
          api.bloquearSala(!bloqueada);
        });

        if (startBtn && lOpts.onEmpezar) {
          startBtn.addEventListener('click', () => {
            lOpts.onEmpezar(listaJugadores());
          });
        }

        function actualizar() {
          const activos = listaJugadores();
          const conectados = activos.filter((j) => j.conectado);
          countEl.textContent = String(activos.length);

          statusEl.className = 'am-net-pill';
          if (estadoConexion === 'conectado' || estadoConexion === 'polling') {
            statusEl.textContent = `● ${cfg.transporteEfectivo.toUpperCase()} · Sin P2P`;
          } else if (estadoConexion === 'error') {
            statusEl.classList.add('err');
            statusEl.textContent = `✕ ${detalleEstado || 'Error de conexión'}`;
          } else {
            statusEl.classList.add('warn');
            statusEl.textContent = `◐ ${detalleEstado || estadoConexion}`;
          }

          lockBtn.textContent = bloqueada ? '🔒 Sala cerrada' : '🔓 Sala abierta';

          if (activos.length === 0) {
            listEl.innerHTML = `<div class="am-empty">Esperando a que los alumnos escaneen el código QR con sus móviles...</div>`;
          } else {
            listEl.innerHTML = activos.map((j) => `
              <div class="am-player-chip ${j.conectado ? '' : 'offline'}" style="border-left-color:${escapeHtml(j.color)}">
                <div class="am-player-info">
                  <span style="font-size:1.3rem;">${escapeHtml(j.avatar)}</span>
                  <span class="am-player-name" title="${escapeHtml(j.nombre)}">${escapeHtml(j.nombre)}</span>
                </div>
                <button type="button" class="am-kick-btn" data-kick="${escapeHtml(j.id)}" title="Expulsar">✕</button>
              </div>
            `).join('');

            listEl.querySelectorAll('[data-kick]').forEach((btn) => {
              btn.addEventListener('click', () => api.expulsarJugador(btn.dataset.kick));
            });
          }

          if (startBtn) {
            const ok = conectados.length >= minJugadores;
            startBtn.disabled = !ok;
            startBtn.textContent = ok
              ? `▶ Empezar partida (${conectados.length} listos)`
              : `▶ Empezar partida (faltan ${minJugadores - conectados.length})`;
          }
        }

        lobbyMount = { actualizar, destruir: () => { lobbyMount = null; } };
        actualizar();
        return lobbyMount;
      },

      async cerrar(destruirEnServidor) {
        if (cerrado) return;
        cerrado = true;
        if (pingInterval) clearInterval(pingInterval);
        if (rondaActiva) rondaActiva.cerrar(true);
        try {
          await transport.enviar('all', { type: 'room_closed' });
        } catch (_) {}
        if (destruirEnServidor) {
          await transport.destruirSala();
        }
        transport.cerrar();
      }
    };

    return api;
  }

  // ==========================================================================
  // 2. MANDO / CONTROLADOR (MÓVIL DEL ALUMNO)
  // ==========================================================================
  function leerParametrosUrl() {
    const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
    const overrides = {};
    const t = params.get('t');
    const db = params.get('db');
    const ntfy = params.get('ntfy');
    const ns = params.get('ns');
    const ws = params.get('ws');

    if (t) overrides.transporte = t;
    if (db) overrides.firebaseDatabaseUrl = db;
    if (ntfy) overrides.ntfyUrl = ntfy;
    if (ns) overrides.ntfyNamespace = ns;
    if (ws) overrides.wsUrl = ws;

    return {
      codigoSala: normalizarCodigo(params.get('sala') || ''),
      overrides
    };
  }

  async function conectarMando(opciones) {
    await listo();
    const opts = opciones || {};
    const urlInfo = leerParametrosUrl();
    const codigoSala = normalizarCodigo(opts.codigoSala || urlInfo.codigoSala);
    if (!codigoSala) {
      throw new Error('Falta el código de sala.');
    }

    const cfg = root.AulaMovilConfig.obtenerConfig({
      ...urlInfo.overrides,
      ...(opts.config || {})
    });

    // Identificador persistente por pestaña+sala para reconexión tras refresco
    const sessionKey = `aula_movil_pid_${codigoSala}`;
    let playerId = opts.playerId;
    if (!playerId) {
      try {
        playerId = sessionStorage.getItem(sessionKey);
      } catch (_) {}
    }
    if (!playerId) {
      playerId = 'p_' + Math.random().toString(36).slice(2, 10);
      try {
        sessionStorage.setItem(sessionKey, playerId);
      } catch (_) {}
    }

    const listeners = {
      vista: new Set(),
      bienvenida: new Set(),
      rechazado: new Set(),
      expulsado: new Set(),
      cerrada: new Set(),
      estado: new Set(),
      custom: new Set()
    };

    let jugadorActual = null;
    let salaActual = null;
    let heartbeat = null;
    let joinRetry = null;
    let unido = false;
    let cerrado = false;
    let ultimoJoin = null;

    const transport = root.AulaMovilTransports.crear({
      tipo: cfg.transporteEfectivo,
      codigoSala,
      rol: 'player',
      participanteId: playerId,
      config: cfg,
      onEstado(st, detail) {
        listeners.estado.forEach((fn) => {
          try { fn(st, detail); } catch (e) { console.error(e); }
        });
      },
      onMensaje(msg) {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'welcome') {
          unido = true;
          if (joinRetry) {
            clearInterval(joinRetry);
            joinRetry = null;
          }
          jugadorActual = msg.jugador;
          salaActual = msg.sala;
          listeners.bienvenida.forEach((fn) => {
            try { fn(msg.jugador, msg.sala, msg.reconectado); } catch (e) { console.error(e); }
          });
          return;
        }
        if (msg.type === 'view') {
          listeners.vista.forEach((fn) => {
            try { fn(msg.vista); } catch (e) { console.error(e); }
          });
          return;
        }
        if (msg.type === 'rejected') {
          if (joinRetry) {
            clearInterval(joinRetry);
            joinRetry = null;
          }
          listeners.rechazado.forEach((fn) => {
            try { fn(msg.motivo || 'No se pudo entrar en la sala.'); } catch (e) { console.error(e); }
          });
          return;
        }
        if (msg.type === 'kicked') {
          unido = false;
          listeners.expulsado.forEach((fn) => {
            try { fn(msg.motivo || 'Has salido de la sala.'); } catch (e) { console.error(e); }
          });
          return;
        }
        if (msg.type === 'room_closed') {
          unido = false;
          listeners.cerrada.forEach((fn) => {
            try { fn(); } catch (e) { console.error(e); }
          });
          return;
        }
        if (msg.type === 'custom') {
          listeners.custom.forEach((fn) => {
            try { fn(msg.evento, msg.datos); } catch (e) { console.error(e); }
          });
        }
      }
    });

    await transport.conectar();

    heartbeat = setInterval(() => {
      if (cerrado || !unido) return;
      transport.enviar('host', { type: 'ping', playerId }).catch(() => {});
    }, 15000);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('beforeunload', () => {
        if (unido && !cerrado) {
          transport.enviar('host', { type: 'leave', playerId }).catch(() => {});
        }
      });
    }

    return {
      codigoSala,
      playerId,
      transporte: cfg.transporteEfectivo,
      getJugador: () => jugadorActual,
      getSala: () => salaActual,

      async unirse(datos) {
        ultimoJoin = {
          type: 'join',
          playerId,
          nombre: String((datos && datos.nombre) || '').trim().slice(0, 22),
          avatar: (datos && datos.avatar) || ''
        };
        await transport.enviar('host', ultimoJoin);

        // Reintento suave cada 2.5s (máx. 4 veces) si el host tardó en contestar
        let intentos = 0;
        if (joinRetry) clearInterval(joinRetry);
        joinRetry = setInterval(() => {
          if (unido || cerrado || intentos >= 4) {
            clearInterval(joinRetry);
            joinRetry = null;
            return;
          }
          intentos++;
          transport.enviar('host', ultimoJoin).catch(() => {});
        }, 2500);
      },

      async enviarAccion(accion) {
        await transport.enviar('host', {
          type: 'action',
          playerId,
          accion
        });
      },

      async enviarCustom(evento, datos) {
        await transport.enviar('host', {
          type: 'custom',
          playerId,
          evento,
          datos
        });
      },

      onVista(cb) { listeners.vista.add(cb); return () => listeners.vista.delete(cb); },
      onBienvenida(cb) { listeners.bienvenida.add(cb); return () => listeners.bienvenida.delete(cb); },
      onRechazado(cb) { listeners.rechazado.add(cb); return () => listeners.rechazado.delete(cb); },
      onExpulsado(cb) { listeners.expulsado.add(cb); return () => listeners.expulsado.delete(cb); },
      onSalaCerrada(cb) { listeners.cerrada.add(cb); return () => listeners.cerrada.delete(cb); },
      onEstado(cb) { listeners.estado.add(cb); return () => listeners.estado.delete(cb); },
      onMensajeCustom(cb) { listeners.custom.add(cb); return () => listeners.custom.delete(cb); },

      desconectar() {
        cerrado = true;
        if (heartbeat) clearInterval(heartbeat);
        if (joinRetry) clearInterval(joinRetry);
        if (unido) {
          transport.enviar('host', { type: 'leave', playerId }).catch(() => {});
        }
        transport.cerrar();
      }
    };
  }

  root.AulaMovil = {
    version: '1.0.0',
    BASE_URL,
    PALETA_JUGADORES,
    AVATARES_DEFECTO,
    listo,
    crearHost,
    conectarMando,
    leerParametrosUrl,
    generarCodigoSala,
    normalizarCodigo
  };
})(typeof window !== 'undefined' ? window : globalThis);
