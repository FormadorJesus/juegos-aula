/**
 * sala_movil/js/transports.js
 * ============================================================================
 * CAPA DE TRANSPORTE SIN P2P (100 % HTTPS / WSS / LOCAL)
 * ============================================================================
 * Todos los transportes exponen la misma interfaz:
 *   - conectar() -> Promise<void>
 *   - enviar(destino, payload) -> Promise<void>   // destino: 'host' | 'all' | playerId
 *   - cerrar() -> void
 *   - destruirSala() -> Promise<void>             // opcional (solo host)
 *   - getEstado() -> string                       // 'conectando' | 'conectado' | 'polling' | 'reconectando' | 'desconectado' | 'error'
 *
 * Privacidad de cartas/acciones:
 *   - Cada móvil escucha únicamente su canal privado (`p-<id>`) y el canal de sala (`all`).
 *   - Las cartas privadas de un jugador NUNCA se envían al canal de otros jugadores.
 *   - Las acciones secretas de un móvil se envían únicamente al canal privado del `host`.
 */
(function (root) {
  'use strict';

  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function sanitizeSegment(str) {
    return String(str || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);
  }

  function createEnvelope(from, to, payload) {
    return {
      v: 1,
      id: uid(),
      ts: Date.now(),
      from,
      to,
      payload
    };
  }

  // ==========================================================================
  // 1. LOCAL TRANSPORT (BroadcastChannel + localStorage fallback — Offline)
  // ==========================================================================
  function createLocalTransport(opts) {
    const channelName = `aula_movil_room_${sanitizeSegment(opts.codigoSala)}`;
    const storagePrefix = `${channelName}_msg_`;
    const seen = new Set();
    let bc = null;
    let estado = 'desconectado';
    let closed = false;

    function setEstado(st, detail) {
      estado = st;
      if (opts.onEstado) opts.onEstado(st, detail);
    }

    function aceptarSobre(env) {
      if (!env || !env.id || seen.has(env.id)) return;
      seen.add(env.id);
      if (seen.size > 600) {
        const first = seen.values().next().value;
        seen.delete(first);
      }
      if (env.from === opts.participanteId) return;
      const esParaMi =
        (opts.rol === 'host' && env.to === 'host') ||
        (opts.rol === 'player' && (env.to === opts.participanteId || env.to === 'all'));
      if (esParaMi && opts.onMensaje) {
        opts.onMensaje(env.payload, env);
      }
    }

    function onStorage(ev) {
      if (closed || !ev.key || !ev.key.startsWith(storagePrefix) || !ev.newValue) return;
      try {
        aceptarSobre(JSON.parse(ev.newValue));
      } catch (_) {}
    }

    return {
      tipo: 'local',
      getEstado: () => estado,
      async conectar() {
        closed = false;
        setEstado('conectando');
        if (typeof BroadcastChannel !== 'undefined') {
          bc = new BroadcastChannel(channelName);
          bc.onmessage = (ev) => aceptarSobre(ev.data);
        }
        if (typeof window !== 'undefined') {
          window.addEventListener('storage', onStorage);
        }
        setEstado('conectado', 'Simulador local (mismo navegador)');
      },
      async enviar(destino, payload) {
        if (closed) return;
        const env = createEnvelope(opts.participanteId, destino, payload);
        seen.add(env.id);
        if (bc) {
          bc.postMessage(env);
        }
        try {
          if (typeof localStorage !== 'undefined') {
            const key = storagePrefix + env.id;
            localStorage.setItem(key, JSON.stringify(env));
            setTimeout(() => {
              try { localStorage.removeItem(key); } catch (_) {}
            }, 1500);
          }
        } catch (_) {}
      },
      async destruirSala() {},
      cerrar() {
        closed = true;
        if (bc) {
          try { bc.close(); } catch (_) {}
          bc = null;
        }
        if (typeof window !== 'undefined') {
          window.removeEventListener('storage', onStorage);
        }
        setEstado('desconectado');
      }
    };
  }

  // ==========================================================================
  // 2. NTFY TRANSPORT (HTTPS puro puerto 443 — POST + SSE con fallback Polling)
  // ==========================================================================
  function createNtfyTransport(opts) {
    const baseUrl = (opts.config.ntfyUrl || 'https://ntfy.sh').replace(/\/+$/, '');
    const ns = sanitizeSegment(opts.config.ntfyNamespace || 'juegos-aula-fj');
    const room = sanitizeSegment(opts.codigoSala).toUpperCase();
    const myId = sanitizeSegment(opts.participanteId);

    const topicHost = `${ns}-${room}-h`;
    const topicAll = `${ns}-${room}-a`;
    const topicPlayer = (pid) => `${ns}-${room}-p-${sanitizeSegment(pid)}`;

    const listenTopics = opts.rol === 'host'
      ? [topicHost]
      : [topicAll, topicPlayer(myId)];

    const seen = new Set();
    let es = null;
    let pollTimer = null;
    let lastNtfyId = null;
    let estado = 'desconectado';
    let closed = false;
    let sseErrors = 0;
    const minAcceptedTs = Date.now() - 8000;

    function setEstado(st, detail) {
      estado = st;
      if (opts.onEstado) opts.onEstado(st, detail);
    }

    function procesarMensajeNtfy(dataObj) {
      if (!dataObj || dataObj.event !== 'message' || !dataObj.message) return;
      if (dataObj.id) lastNtfyId = dataObj.id;
      let env;
      try {
        env = JSON.parse(dataObj.message);
      } catch (_) {
        return;
      }
      if (!env || !env.id || seen.has(env.id)) return;
      if (env.ts && env.ts < minAcceptedTs) return;
      seen.add(env.id);
      if (seen.size > 800) {
        const first = seen.values().next().value;
        seen.delete(first);
      }
      if (env.from === opts.participanteId) return;
      if (opts.onMensaje) {
        opts.onMensaje(env.payload, env);
      }
    }

    function iniciarPollingFallback() {
      if (closed || pollTimer) return;
      if (es) {
        try { es.close(); } catch (_) {}
        es = null;
      }
      setEstado('polling', 'Relay HTTPS 443 (modo consulta periódica)');
      const topicsPath = listenTopics.join(',');

      async function tick() {
        if (closed) return;
        try {
          const sinceParam = lastNtfyId ? encodeURIComponent(lastNtfyId) : '15s';
          const url = `${baseUrl}/${topicsPath}/json?poll=1&since=${sinceParam}`;
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            const text = await res.text();
            const lines = text.split('\n');
            for (const line of lines) {
              if (!line.trim()) continue;
              try {
                procesarMensajeNtfy(JSON.parse(line));
              } catch (_) {}
            }
          }
        } catch (_) {
          // Seguir intentando silenciosamente
        }
        if (!closed) {
          pollTimer = setTimeout(tick, 1100);
        }
      }
      tick();
    }

    return {
      tipo: 'ntfy',
      getEstado: () => estado,
      async conectar() {
        closed = false;
        sseErrors = 0;
        setEstado('conectando', `Conectando por HTTPS 443 (${baseUrl})...`);

        if (typeof EventSource === 'undefined') {
          iniciarPollingFallback();
          return;
        }

        const topicsPath = listenTopics.join(',');
        const sseUrl = `${baseUrl}/${topicsPath}/sse?since=5s`;

        await new Promise((resolve) => {
          let resolved = false;
          const finish = () => {
            if (!resolved) {
              resolved = true;
              resolve();
            }
          };

          const timeout = setTimeout(() => {
            if (estado !== 'conectado') {
              iniciarPollingFallback();
            }
            finish();
          }, 5500);

          try {
            es = new EventSource(sseUrl);
          } catch (_) {
            clearTimeout(timeout);
            iniciarPollingFallback();
            finish();
            return;
          }

          es.onopen = () => {
            sseErrors = 0;
            clearTimeout(timeout);
            setEstado('conectado', 'Relay HTTPS 443 (tiempo real)');
            finish();
          };

          es.onmessage = (ev) => {
            try {
              procesarMensajeNtfy(JSON.parse(ev.data));
            } catch (_) {}
          };

          es.onerror = () => {
            if (closed) return;
            sseErrors++;
            if (sseErrors >= 2) {
              clearTimeout(timeout);
              iniciarPollingFallback();
              finish();
            } else {
              setEstado('reconectando', 'Reestableciendo canal HTTPS...');
            }
          };
        });
      },
      async enviar(destino, payload) {
        if (closed) return;
        const env = createEnvelope(opts.participanteId, destino, payload);
        seen.add(env.id);

        let targetTopic;
        if (destino === 'host') {
          targetTopic = topicHost;
        } else if (destino === 'all') {
          targetTopic = topicAll;
        } else {
          targetTopic = topicPlayer(destino);
        }

        // text/plain evita preflight CORS OPTIONS en redes restrictivas
        const res = await fetch(`${baseUrl}/${targetTopic}`, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(env)
        });
        if (!res.ok) {
          throw new Error(`Error HTTPS relay (${res.status})`);
        }
      },
      async destruirSala() {},
      cerrar() {
        closed = true;
        if (es) {
          try { es.close(); } catch (_) {}
          es = null;
        }
        if (pollTimer) {
          clearTimeout(pollTimer);
          pollTimer = null;
        }
        setEstado('desconectado');
      }
    };
  }

  // ==========================================================================
  // 3. FIREBASE REALTIME DATABASE TRANSPORT (HTTPS 443 puro — Independiente de la red)
  // ==========================================================================
  function createFirebaseTransport(opts) {
    const dbUrl = (opts.config.firebaseDatabaseUrl || '').replace(/\/+$/, '');
    if (!dbUrl) {
      throw new Error('Falta firebaseDatabaseUrl en sala_movil/config.js');
    }
    if (!/^https:\/\/[a-z0-9.-]+(?:firebasedatabase\.app|firebaseio\.com)$/i.test(dbUrl)) {
      throw new Error('La URL de Firebase debe ser https://...firebasedatabase.app o https://...firebaseio.com');
    }

    const room = sanitizeSegment(opts.codigoSala).toUpperCase();
    const myId = sanitizeSegment(opts.participanteId);
    const roomBase = `${dbUrl}/salas/${room}`;
    const usarSSE = opts.config.firebaseModo === 'sse';

    const channels = opts.rol === 'host'
      ? ['host']
      : ['all', `p_${myId}`];

    const seen = new Set();
    const sources = [];
    let pollTimer = null;
    let estado = 'desconectado';
    let closed = false;
    let erroresSeguidos = 0;

    function setEstado(st, detail) {
      estado = st;
      if (opts.onEstado) opts.onEstado(st, detail);
    }

    function entregarSobre(env) {
      if (!env || !env.id || seen.has(env.id)) return;
      seen.add(env.id);
      if (seen.size > 1500) {
        const first = seen.values().next().value;
        seen.delete(first);
      }
      if (env.from === opts.participanteId) return;
      if (opts.onMensaje) {
        opts.onMensaje(env.payload, env);
      }
    }

    function procesarNodoFirebase(data) {
      if (!data || typeof data !== 'object') return;
      if (data.v === 1 && data.id && data.payload) {
        entregarSobre(data);
        return;
      }
      const entries = Object.values(data)
        .filter((item) => item && typeof item === 'object' && item.v === 1 && item.id)
        .sort((a, b) => (a.ts || 0) - (b.ts || 0));
      for (const env of entries) {
        entregarSobre(env);
      }
    }

    function cerrarFuentes() {
      while (sources.length > 0) {
        const src = sources.pop();
        try { src.close(); } catch (_) {}
      }
    }

    function iniciarPollingHttpPuro() {
      if (closed || pollTimer) return;
      cerrarFuentes();
      setEstado('conectado', 'Firebase HTTPS 443 (GET/POST puro)');

      async function tick() {
        if (closed) return;
        let huboExito = false;
        await Promise.all(channels.map(async (ch) => {
          try {
            const res = await fetch(`${roomBase}/inbox/${ch}.json`, { cache: 'no-store' });
            if (res.ok) {
              huboExito = true;
              const data = await res.json();
              procesarNodoFirebase(data);
            } else if (res.status === 401 || res.status === 403) {
              setEstado('error', 'Permiso denegado en reglas de Firebase (/salas)');
            }
          } catch (_) {}
        }));

        if (huboExito) {
          if (erroresSeguidos > 0) {
            erroresSeguidos = 0;
            setEstado('conectado', 'Firebase HTTPS 443 (GET/POST puro)');
          }
        } else {
          erroresSeguidos++;
          if (erroresSeguidos >= 4 && estado !== 'error') {
            setEstado('reconectando', 'Reintentando conexión HTTPS con Firebase...');
          }
        }

        if (!closed) {
          pollTimer = setTimeout(tick, 650);
        }
      }
      tick();
    }

    return {
      tipo: 'firebase',
      getEstado: () => estado,
      async conectar() {
        closed = false;
        erroresSeguidos = 0;
        setEstado('conectando', 'Conectando a Firebase RTDB (HTTPS 443)...');

        if (opts.rol === 'host') {
          // Reinicia limpia la sala para evitar mensajes antiguos y desfases de reloj
          const initRes = await fetch(`${roomBase}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              meta: {
                createdAt: Date.now(),
                hostId: myId
              }
            })
          });
          if (initRes.status === 401 || initRes.status === 403) {
            setEstado('error', 'Permiso denegado en Firebase Rules (/salas)');
            throw new Error('Firebase bloqueó la escritura (revisa las reglas de /salas en Realtime Database).');
          }
          if (!initRes.ok) {
            setEstado('error', `Firebase devolvió HTTP ${initRes.status}`);
            throw new Error(`Firebase devolvió HTTP ${initRes.status}. Comprueba tu databaseURL.`);
          }
        } else {
          const probe = await fetch(`${roomBase}/meta.json`, { cache: 'no-store' });
          if (probe.status === 401 || probe.status === 403) {
            setEstado('error', 'Permiso denegado en Firebase Rules (/salas)');
            throw new Error('Firebase bloqueó la lectura (revisa las reglas de /salas en Realtime Database).');
          }
          if (!probe.ok) {
            setEstado('error', `Firebase devolvió HTTP ${probe.status}`);
            throw new Error(`No se pudo leer la sala en Firebase (HTTP ${probe.status}).`);
          }
        }

        // Modo por defecto: HTTPS GET/POST puro (inmune a proxies escolares que cortan SSE/WS)
        if (!usarSSE || typeof EventSource === 'undefined') {
          iniciarPollingHttpPuro();
          return;
        }

        let abiertos = 0;
        let fallos = 0;

        await new Promise((resolve) => {
          let resolved = false;
          const finish = () => {
            if (!resolved) {
              resolved = true;
              resolve();
            }
          };

          const timeout = setTimeout(() => {
            if (abiertos === 0) iniciarPollingHttpPuro();
            finish();
          }, 4500);

          for (const ch of channels) {
            const url = `${roomBase}/inbox/${ch}.json`;
            const es = new EventSource(url);
            sources.push(es);

            es.onopen = () => {
              abiertos++;
              if (abiertos >= channels.length) {
                clearTimeout(timeout);
                setEstado('conectado', 'Firebase RTDB HTTPS 443 (tiempo real)');
                finish();
              }
            };

            const handleFirebaseEvent = (ev) => {
              try {
                const parsed = JSON.parse(ev.data);
                if (parsed && parsed.data) {
                  procesarNodoFirebase(parsed.data);
                }
              } catch (_) {}
            };

            es.addEventListener('put', handleFirebaseEvent);
            es.addEventListener('patch', handleFirebaseEvent);

            es.onerror = () => {
              if (closed) return;
              fallos++;
              if (fallos >= 2) {
                clearTimeout(timeout);
                iniciarPollingHttpPuro();
                finish();
              } else {
                setEstado('reconectando', 'Reconectando con Firebase...');
              }
            };
          }
        });
      },
      async enviar(destino, payload) {
        if (closed) return;
        const env = createEnvelope(opts.participanteId, destino, payload);
        seen.add(env.id);

        const channel =
          destino === 'host'
            ? 'host'
            : destino === 'all'
              ? 'all'
              : `p_${sanitizeSegment(destino)}`;

        const res = await fetch(`${roomBase}/inbox/${channel}.json`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(env)
        });
        if (!res.ok) {
          throw new Error(`Error enviando a Firebase (HTTP ${res.status})`);
        }
      },
      async destruirSala() {
        if (opts.rol !== 'host') return;
        try {
          await fetch(`${roomBase}.json`, { method: 'DELETE' });
        } catch (_) {}
      },
      cerrar() {
        closed = true;
        cerrarFuentes();
        if (pollTimer) {
          clearTimeout(pollTimer);
          pollTimer = null;
        }
        setEstado('desconectado');
      }
    };
  }

  // ==========================================================================
  // 4. WEBSOCKET RELAY TRANSPORT (`wss://` o `ws://` servidor propio)
  // ==========================================================================
  function createWebSocketTransport(opts) {
    const wsUrl = opts.config.wsUrl;
    if (!wsUrl) {
      throw new Error('Falta wsUrl en sala_movil/config.js');
    }
    const room = sanitizeSegment(opts.codigoSala).toUpperCase();
    const myId = sanitizeSegment(opts.participanteId);
    let ws = null;
    let estado = 'desconectado';
    let closed = false;
    let reconnectTimer = null;
    const queue = [];

    function setEstado(st, detail) {
      estado = st;
      if (opts.onEstado) opts.onEstado(st, detail);
    }

    function openSocket() {
      return new Promise((resolve, reject) => {
        let settled = false;
        setEstado('conectando', `Conectando a ${wsUrl}...`);
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          ws.send(JSON.stringify({
            type: 'register',
            room,
            role: opts.rol,
            id: myId
          }));
          setEstado('conectado', 'Relay WebSocket conectado');
          while (queue.length > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(queue.shift());
          }
          if (!settled) {
            settled = true;
            resolve();
          }
        };

        ws.onmessage = (ev) => {
          try {
            const data = JSON.parse(ev.data);
            if (data && data.type === 'msg' && data.env && opts.onMensaje) {
              opts.onMensaje(data.env.payload, data.env);
            }
          } catch (_) {}
        };

        ws.onerror = () => {
          if (!settled) {
            settled = true;
            setEstado('error', 'No se pudo conectar al servidor WebSocket');
            reject(new Error(`No se pudo conectar a ${wsUrl}`));
          }
        };

        ws.onclose = () => {
          if (closed) {
            setEstado('desconectado');
            return;
          }
          setEstado('reconectando', 'Conexión cerrada, reintentando...');
          reconnectTimer = setTimeout(() => {
            if (!closed) openSocket().catch(() => {});
          }, 2000);
        };
      });
    }

    return {
      tipo: 'ws',
      getEstado: () => estado,
      async conectar() {
        closed = false;
        await openSocket();
      },
      async enviar(destino, payload) {
        if (closed) return;
        const env = createEnvelope(opts.participanteId, destino, payload);
        const packet = JSON.stringify({
          type: 'relay',
          room,
          to: destino,
          env
        });
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(packet);
        } else {
          queue.push(packet);
        }
      },
      async destruirSala() {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'close_room', room }));
        }
      },
      cerrar() {
        closed = true;
        if (reconnectTimer) clearTimeout(reconnectTimer);
        if (ws) {
          try { ws.close(); } catch (_) {}
          ws = null;
        }
        setEstado('desconectado');
      }
    };
  }

  // ==========================================================================
  // FÁBRICA DE TRANSPORTES
  // ==========================================================================
  function crear(opts) {
    const tipo = (opts.tipo || (opts.config && opts.config.transporteEfectivo) || 'ntfy').toLowerCase();
    switch (tipo) {
      case 'local':
        return createLocalTransport(opts);
      case 'firebase':
        return createFirebaseTransport(opts);
      case 'ws':
      case 'websocket':
        return createWebSocketTransport(opts);
      case 'ntfy':
      default:
        return createNtfyTransport(opts);
    }
  }

  // Prueba rápida de conectividad HTTPS para el panel de diagnóstico docente
  async function probarConexion(config) {
    const cfg = config || (root.AulaMovilConfig ? root.AulaMovilConfig.obtenerConfig() : {});
    const tipo = cfg.transporteEfectivo || cfg.transporte || 'ntfy';
    const inicio = performance.now ? performance.now() : Date.now();

    if (tipo === 'local') {
      return {
        ok: true,
        tipo: 'local',
        ms: 1,
        mensaje: 'Modo simulador local listo (mismo navegador, sin internet).'
      };
    }

    if (tipo === 'firebase') {
      if (!cfg.firebaseDatabaseUrl) {
        return { ok: false, tipo: 'firebase', mensaje: 'Introduce tu URL de Firebase Realtime Database.' };
      }
      const testPath = `${cfg.firebaseDatabaseUrl}/salas/_diag_${Date.now()}.json`;
      try {
        const w = await fetch(testPath, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ping: true, ts: Date.now() })
        });
        if (!w.ok) {
          return {
            ok: false,
            tipo: 'firebase',
            mensaje: `Firebase respondió HTTP ${w.status}. Revisa las reglas de seguridad de /salas.`
          };
        }
        await fetch(testPath, { method: 'DELETE' }).catch(() => {});
        const ms = Math.round((performance.now ? performance.now() : Date.now()) - inicio);
        return {
          ok: true,
          tipo: 'firebase',
          ms,
          mensaje: `Firebase RTDB operativo por HTTPS 443 (${ms} ms).`
        };
      } catch (err) {
        return {
          ok: false,
          tipo: 'firebase',
          mensaje: `Error de red conectando a Firebase: ${err.message}`
        };
      }
    }

    if (tipo === 'ntfy') {
      const base = (cfg.ntfyUrl || 'https://ntfy.sh').replace(/\/+$/, '');
      const topic = `${sanitizeSegment(cfg.ntfyNamespace || 'juegos-aula-fj')}-diag-${Math.random().toString(36).slice(2, 7)}`;
      try {
        const res = await fetch(`${base}/${topic}`, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify({ ping: true, ts: Date.now() })
        });
        const ms = Math.round((performance.now ? performance.now() : Date.now()) - inicio);
        if (!res.ok) {
          return { ok: false, tipo: 'ntfy', mensaje: `Relay HTTPS respondió HTTP ${res.status}.` };
        }
        return {
          ok: true,
          tipo: 'ntfy',
          ms,
          mensaje: `Relay HTTPS (${base}) operativo en puerto 443 (${ms} ms).`
        };
      } catch (err) {
        return {
          ok: false,
          tipo: 'ntfy',
          mensaje: `No se pudo alcanzar ${base} desde esta Wi-Fi: ${err.message}`
        };
      }
    }

    if (tipo === 'ws') {
      if (!cfg.wsUrl) {
        return { ok: false, tipo: 'ws', mensaje: 'Introduce la URL wss:// o ws:// de tu servidor relay.' };
      }
      return await new Promise((resolve) => {
        let done = false;
        const finish = (r) => { if (!done) { done = true; resolve(r); } };
        const timer = setTimeout(() => finish({ ok: false, tipo: 'ws', mensaje: 'Tiempo de espera agotado conectando al WebSocket.' }), 4500);
        try {
          const sock = new WebSocket(cfg.wsUrl);
          sock.onopen = () => {
            clearTimeout(timer);
            const ms = Math.round((performance.now ? performance.now() : Date.now()) - inicio);
            sock.close();
            finish({ ok: true, tipo: 'ws', ms, mensaje: `WebSocket relay conectado (${ms} ms).` });
          };
          sock.onerror = () => {
            clearTimeout(timer);
            finish({ ok: false, tipo: 'ws', mensaje: `No se pudo abrir WebSocket en ${cfg.wsUrl}.` });
          };
        } catch (err) {
          clearTimeout(timer);
          finish({ ok: false, tipo: 'ws', mensaje: err.message });
        }
      });
    }

    return { ok: false, tipo, mensaje: `Transporte desconocido: ${tipo}` };
  }

  root.AulaMovilTransports = {
    crear,
    probarConexion,
    uid
  };
})(typeof window !== 'undefined' ? window : globalThis);
