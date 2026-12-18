/**
 * poker_aula/js/juego.js
 * ============================================================================
 * CONTROLADOR DE PIZARRA (HOST) PARA PÓKER TEXAS HOLD'EM (4 JUGADORES)
 * ============================================================================
 * Usa el sistema compartido `../sala_movil/sdk.js` (sin P2P, HTTPS puerto 443)
 * para repartir las 2 cartas secretas a cada móvil y recibir sus apuestas.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const BOTS_AULA = [
    { nombre: 'Gauss IA', avatar: '🤖', color: '#a855f7' },
    { nombre: 'Noether IA', avatar: '🧠', color: '#14b8a6' },
    { nombre: 'Euler IA', avatar: '🦉', color: '#f97316' }
  ];

  const FASE_LABEL = {
    ESPERA: 'ESPERA',
    PREFLOP: 'PRE-FLOP',
    FLOP: 'FLOP (3 cartas)',
    TURN: 'TURN (4.ª carta)',
    RIVER: 'RIVER (5.ª carta)',
    SHOWDOWN: 'SHOWDOWN',
    FIN_PARTIDA: 'FIN DE PARTIDA'
  };

  let sala = null;
  let mesa = null;
  let turnoSeq = 0;
  let turnoRondaIdActual = '';
  let iaTimer = null;
  let simCount = 0;

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function limpiarTimerIA() {
    if (iaTimer) {
      clearTimeout(iaTimer);
      iaTimer = null;
    }
  }

  function renderCartaHtml(carta, opciones) {
    const opts = opciones || {};
    const cls = ['pcard'];
    if (opts.community) cls.push('community');
    if (opts.empty) {
      cls.push('slot-empty');
      return `<div class="${cls.join(' ')}"></div>`;
    }
    if (opts.oculta) {
      cls.push('back');
      return `<div class="${cls.join(' ')}" aria-label="Carta oculta"></div>`;
    }
    if (carta.rojo) cls.push('red');
    if (opts.destacar) cls.push('highlight-win');
    return `
      <div class="${cls.join(' ')}">
        <div class="c-val">${esc(carta.valor)}<br>${esc(carta.palo)}</div>
        <div class="c-mid">${esc(carta.palo)}</div>
        <div class="c-val" style="align-self:flex-end;transform:rotate(180deg);">${esc(carta.valor)}<br>${esc(carta.palo)}</div>
      </div>
    `;
  }

  function sonidoDeAccion(accionId) {
    if (!window.PokerAudio) return;
    if (accionId === 'fold') window.PokerAudio.retirar();
    else if (accionId === 'check') window.PokerAudio.pasar();
    else if (accionId === 'allin') window.PokerAudio.allIn();
    else window.PokerAudio.ficha();
  }

  function obtenerIdsCartasGanadoras() {
    const set = new Set();
    if (!mesa || !mesa.estado.resultadoMano || mesa.estado.resultadoMano.porAbandono) return set;
    const res = mesa.estado.resultadoMano;
    for (const g of res.ganadores) {
      const ev = res.evaluaciones[g.seatId];
      if (ev && Array.isArray(ev.mejores5)) {
        ev.mejores5.forEach((c) => set.add(c.id));
      }
    }
    return set;
  }

  function renderAsientoHtml(seat, est, winCardIds) {
    const esTurno = est.fase !== 'SHOWDOWN' && est.turnoIndex === seat.seatIndex;
    const ganadorInfo = est.resultadoMano
      ? est.resultadoMano.ganadores.find((g) => g.seatId === seat.id)
      : null;
    const mostrarCartas =
      est.fase === 'SHOWDOWN' &&
      !seat.retirado &&
      !seat.eliminado &&
      est.resultadoMano &&
      !est.resultadoMano.porAbandono;

    const clases = ['seat'];
    if (esTurno) clases.push('active-turn');
    if (ganadorInfo) clases.push('winner');
    if (seat.retirado) clases.push('folded');
    if (seat.eliminado) clases.push('eliminated');

    const badges = [];
    if (seat.esIA) badges.push('<span class="pill ia">IA</span>');
    if (est.dealerIndex === seat.seatIndex) badges.push('<span class="pill dealer">D</span>');
    if (est.sbIndex === seat.seatIndex) badges.push('<span class="pill sb">SB</span>');
    if (est.bbIndex === seat.seatIndex) badges.push('<span class="pill bb">BB</span>');

    let estadoTexto = seat.ultimaAccion || 'Esperando...';
    let estadoClase = 'action-tag';
    if (ganadorInfo) {
      estadoTexto = `🏆 +${ganadorInfo.ganado} 💰 · ${ganadorInfo.manoNombre}`;
      estadoClase += ' win-tag';
    } else if (mostrarCartas && est.resultadoMano.evaluaciones[seat.id]) {
      estadoTexto = est.resultadoMano.evaluaciones[seat.id].descripcion;
    } else if (esTurno) {
      estadoTexto = seat.esIA ? '🤖 Pensando jugada...' : '📱 Eligiendo en su móvil...';
      estadoClase += ' thinking';
    }

    let cartasHtml = '';
    if (seat.eliminado) {
      cartasHtml = '<div style="font-size:0.8rem;color:#94a3b8;">Eliminado</div>';
    } else if (seat.cartas.length === 2) {
      cartasHtml = seat.cartas.map((c) =>
        renderCartaHtml(c, {
          oculta: !mostrarCartas,
          destacar: Boolean(ganadorInfo && winCardIds.has(c.id))
        })
      ).join('');
    }

    return `
      <div class="${clases.join(' ')}" style="border-left-color:${esc(seat.color)}">
        <div class="seat-left">
          <div class="seat-title-row">
            <span class="seat-avatar">${esc(seat.avatar)}</span>
            <span class="seat-name">${esc(seat.nombre)}</span>
            ${badges.join('')}
          </div>
          <div class="seat-chips-row">
            <span class="chip-count">💰 ${seat.fichas}</span>
            ${seat.apuestaRonda > 0 ? `<span class="bet-pill">Apuesta: ${seat.apuestaRonda}</span>` : ''}
            ${seat.allIn && !seat.eliminado ? '<span class="bet-pill" style="border-color:#ef4444;color:#fca5a5;">ALL-IN</span>' : ''}
          </div>
          <div class="${estadoClase}">${esc(estadoTexto)}</div>
        </div>
        <div class="hole-cards">${cartasHtml}</div>
      </div>
    `;
  }

  function renderMesa() {
    if (!mesa) return;
    const est = mesa.estado;
    const winCardIds = obtenerIdsCartasGanadoras();

    const topSeats = est.asientos.slice(0, 2);
    const botSeats = est.asientos.slice(2, 4);

    $('seats-top').innerHTML = topSeats.map((s) => renderAsientoHtml(s, est, winCardIds)).join('');
    $('seats-bottom').innerHTML = botSeats.map((s) => renderAsientoHtml(s, est, winCardIds)).join('');
    $('seats-bottom').classList.toggle('hidden', botSeats.length === 0);

    $('phase-badge').textContent = `MANO #${est.manoNumero} · ${FASE_LABEL[est.fase] || est.fase}`;
    $('pot-badge').textContent = `BOTE: ${est.bote} 💰`;

    // 5 slots comunitarios
    const commHtml = [];
    for (let i = 0; i < 5; i++) {
      const c = est.comunitarias[i];
      if (c) {
        commHtml.push(renderCartaHtml(c, { community: true, destacar: winCardIds.has(c.id) }));
      } else {
        commHtml.push(renderCartaHtml(null, { community: true, empty: true }));
      }
    }
    $('community-row').innerHTML = commHtml.join('');

    // Banner central + botones del docente
    const activeSeat = est.turnoIndex >= 0 ? est.asientos[est.turnoIndex] : null;
    const hayEliminados = est.asientos.some((s) => s.fichas <= 0);

    if (est.fase === 'SHOWDOWN' && est.resultadoMano) {
      const resumen = est.resultadoMano.ganadores
        .map((g) => `${g.avatar} ${g.nombre} gana ${g.ganado} 💰 (${g.manoNombre})`)
        .join(' · ');
      $('turn-banner').textContent = est.ganadorPartida
        ? `👑 ¡${est.ganadorPartida.nombre} conquista la mesa! (${resumen})`
        : `🏆 ${resumen}`;
    } else if (activeSeat) {
      const porIgualar = Math.max(0, est.apuestaActual - activeSeat.apuestaRonda);
      $('turn-banner').textContent = activeSeat.esIA
        ? `🤖 Turno de ${activeSeat.nombre}...`
        : `📱 Turno de ${activeSeat.nombre} — elige en su móvil (${porIgualar > 0 ? `igualar ${porIgualar}` : 'puede pasar o apostar'})`;
    } else {
      $('turn-banner').textContent = 'Mesa lista para repartir.';
    }

    $('btn-next-hand').classList.toggle('hidden', est.fase !== 'SHOWDOWN' || Boolean(est.ganadorPartida));
    $('btn-rebuy').classList.toggle('hidden', est.fase !== 'SHOWDOWN' || !hayEliminados);
    $('btn-force-skip').classList.toggle('hidden', !(activeSeat && !activeSeat.esIA));

    const ult = est.historial[0];
    $('history-mini').textContent = ult ? `Último evento: ${ult.texto}` : '';
  }

  function construirManoPrivada(seat, est) {
    if (!seat.cartas || seat.cartas.length === 0) return null;
    const ev = window.PokerEngine.evaluarMano(seat.cartas.concat(est.comunitarias));
    return {
      etiqueta: `🔒 Tus 2 cartas secretas · Mano #${est.manoNumero}`,
      fichas: `${seat.fichas} fichas`,
      cartas: seat.cartas.map((c) => ({ valor: c.valor, palo: c.palo, rojo: c.rojo })),
      pie: ev ? `Tu jugada actual: ${ev.descripcion}` : ''
    };
  }

  async function sincronizarMoviles() {
    if (!sala || !mesa) return;
    const est = mesa.estado;
    turnoSeq++;
    turnoRondaIdActual = `m${est.manoNumero}_t${turnoSeq}`;

    const activeSeat = est.turnoIndex >= 0 ? est.asientos[est.turnoIndex] : null;
    const tareas = [];

    for (const seat of est.asientos) {
      if (seat.esIA) continue;
      const manoPrivada = construirManoPrivada(seat, est);

      // 1. SHOWDOWN
      if (est.fase === 'SHOWDOWN' && est.resultadoMano) {
        const g = est.resultadoMano.ganadores.find((x) => x.seatId === seat.id);
        const ev = est.resultadoMano.evaluaciones[seat.id];
        tareas.push(
          sala.enviarResultadoPersonal(seat.id, {
            exito: Boolean(g),
            icono: g ? '🏆' : (seat.retirado ? '🏳️' : '🃏'),
            titulo: g ? '¡Ganaste esta mano!' : (seat.retirado ? 'Te retiraste' : 'Mano finalizada'),
            puntos: g ? `+${g.ganado} fichas` : `Saldo: ${seat.fichas} fichas`,
            mensaje: g
              ? `${g.manoNombre}. ¡Prepárate para la siguiente mano!`
              : (ev ? `Tu jugada fue: ${ev.descripcion}. Mira la pizarra.` : 'Mira la pizarra para la siguiente mano.'),
            manoPrivada
          }).catch(() => {})
        );
        continue;
      }

      // 2. ELIMINADO
      if (seat.eliminado) {
        tareas.push(
          sala.enviarVistaPrivada(seat.id, {
            tipo: 'espera',
            icono: '💸',
            titulo: 'Te quedaste sin fichas',
            subtitulo: 'El docente puede hacerte una recarga al terminar esta mano.'
          }).catch(() => {})
        );
        continue;
      }

      // 3. RETIRADO
      if (seat.retirado) {
        tareas.push(
          sala.enviarVistaPrivada(seat.id, {
            tipo: 'espera',
            icono: '🏳️',
            titulo: 'Te has retirado de esta mano',
            subtitulo: `Bote en juego: ${est.bote} 💰 · Espera al siguiente reparto.`,
            manoPrivada
          }).catch(() => {})
        );
        continue;
      }

      // 4. ALL-IN
      if (seat.allIn) {
        tareas.push(
          sala.enviarVistaPrivada(seat.id, {
            tipo: 'espera',
            icono: '🔥',
            titulo: '¡Estás ALL-IN!',
            subtitulo: `Bote actual: ${est.bote} 💰 · Crucemos los dedos en el Showdown.`,
            manoPrivada
          }).catch(() => {})
        );
        continue;
      }

      // 5. ES SU TURNO
      if (activeSeat && activeSeat.id === seat.id) {
        const info = mesa.obtenerOpcionesTurno(seat.id);
        tareas.push(
          sala.enviarVistaPrivada(seat.id, {
            tipo: 'botones',
            rondaId: turnoRondaIdActual,
            titulo: '¡ES TU TURNO!',
            subtitulo: `Bote: ${est.bote} 💰 · ${info.porIgualar > 0 ? `Faltan ${info.porIgualar} para igualar` : 'Puedes pasar sin apostar'}`,
            items: info.opciones,
            confirmar: false,
            manoPrivada
          }).catch(() => {})
        );
        continue;
      }

      // 6. ESPERANDO TURNO DE OTRO JUGADOR
      tareas.push(
        sala.enviarVistaPrivada(seat.id, {
          tipo: 'espera',
          icono: activeSeat ? activeSeat.avatar : '👀',
          titulo: activeSeat ? `Turno de ${activeSeat.nombre}` : 'Observa la mesa',
          subtitulo: `Bote: ${est.bote} 💰 · Apuesta actual: ${est.apuestaActual}`,
          manoPrivada
        }).catch(() => {})
      );
    }

    await Promise.all(tareas);
  }

  function programarTurnoIASiToca() {
    limpiarTimerIA();
    if (!mesa) return;
    const est = mesa.estado;
    if (est.fase === 'SHOWDOWN' || est.turnoIndex < 0) return;
    const seat = est.asientos[est.turnoIndex];
    if (!seat || !seat.esIA) return;

    iaTimer = setTimeout(() => {
      iaTimer = null;
      if (!mesa) return;
      const decision = mesa.decidirIA(seat.id);
      if (decision) {
        procesarAccionMesa(seat.id, decision);
      }
    }, 1050);
  }

  async function procesarAccionMesa(seatId, accionId) {
    if (!mesa) return;
    const faseAntes = mesa.estado.fase;
    const res = mesa.aplicarAccion(seatId, accionId);
    if (!res.ok) return;

    sonidoDeAccion(accionId);
    if (mesa.estado.fase === 'SHOWDOWN' && window.PokerAudio) {
      setTimeout(() => window.PokerAudio.victoria(), 180);
    } else if (mesa.estado.fase !== faseAntes && window.PokerAudio) {
      setTimeout(() => window.PokerAudio.repartir(), 160);
    }

    renderMesa();
    await sincronizarMoviles();
    programarTurnoIASiToca();
  }

  async function repartirSiguienteMano() {
    if (!mesa) return;
    limpiarTimerIA();
    const res = mesa.iniciarMano();
    if (!res.ok) {
      renderMesa();
      return;
    }
    if (window.PokerAudio) window.PokerAudio.repartir();
    renderMesa();
    await sincronizarMoviles();
    programarTurnoIASiToca();
  }

  function empezarPartida(jugadoresHumanos) {
    const rellenarIA = $('chk-fill-ia').checked;
    const humanos = jugadoresHumanos.slice(0, 4).map((j) => ({
      id: j.id,
      nombre: j.nombre,
      avatar: j.avatar,
      color: j.color,
      esIA: false
    }));

    const listaFinal = humanos.slice();
    if (rellenarIA) {
      let botIdx = 0;
      while (listaFinal.length < 4 && botIdx < BOTS_AULA.length) {
        const b = BOTS_AULA[botIdx++];
        listaFinal.push({
          id: `ia_${botIdx}`,
          nombre: b.nombre,
          avatar: b.avatar,
          color: b.color,
          esIA: true
        });
      }
    }

    if (listaFinal.length < 2) {
      alert('Se necesitan al menos 2 jugadores (conecta otro móvil o activa "Rellenar huecos con IA").');
      return;
    }

    const fichasIniciales = Number($('sel-chips').value) || 1000;
    const [sb, bb] = String($('sel-blinds').value || '10/20').split('/').map(Number);

    sala.bloquearSala(true);
    mesa = window.PokerEngine.crearMesa(listaFinal, {
      fichasIniciales,
      smallBlind: sb || 10,
      bigBlind: bb || 20
    });

    $('lobby-screen').classList.add('hidden');
    $('table-screen').classList.remove('hidden');
    repartirSiguienteMano();
  }

  function añadirMovilSimulado(url) {
    if (!url) return;
    simCount++;
    $('sim-section').classList.remove('hidden');
    const grid = $('sim-grid');
    const box = document.createElement('div');
    box.className = 'sim-frame';
    box.innerHTML = `
      <div class="sim-bar">
        <span>📱 Móvil simulado #${simCount}</span>
        <button type="button" class="btn danger" style="padding:3px 9px;font-size:0.75rem;" data-rm-sim>Cerrar</button>
      </div>
      <iframe src="${esc(url)}" title="Móvil simulado ${simCount}"></iframe>
    `;
    box.querySelector('[data-rm-sim]').addEventListener('click', () => {
      box.remove();
      if (grid.children.length === 0) $('sim-section').classList.add('hidden');
    });
    grid.appendChild(box);
  }

  async function crearSala(forzarTransporte) {
    limpiarTimerIA();
    mesa = null;
    if (sala) {
      await sala.cerrar(true);
      sala = null;
    }
    $('sim-grid').innerHTML = '';
    $('sim-section').classList.add('hidden');
    simCount = 0;

    $('table-screen').classList.add('hidden');
    $('lobby-screen').classList.remove('hidden');

    const minHumanos = $('chk-fill-ia').checked ? 1 : 2;
    const opts = {
      juegoId: 'poker_aula',
      tituloJuego: 'Póker Texas Hold\'em · Aula',
      minJugadores: minHumanos,
      maxJugadores: 4
    };
    if (forzarTransporte) opts.transporte = forzarTransporte;

    sala = await window.AulaMovil.crearHost(opts);
    sala.montarLobby('#poker-lobby', {
      onEmpezar: (jugadores) => empezarPartida(jugadores),
      onAbrirSimulador: (url) => añadirMovilSimulado(url)
    });

    sala.onAccion((jugador, accion) => {
      if (!mesa || !accion) return;
      const est = mesa.estado;
      if (est.fase === 'SHOWDOWN' || est.turnoIndex < 0) return;
      const activeSeat = est.asientos[est.turnoIndex];
      if (!activeSeat || activeSeat.id !== jugador.id) return;
      if (accion.rondaId && accion.rondaId !== turnoRondaIdActual) return;
      procesarAccionMesa(jugador.id, accion.valor);
    });
  }

  function poblarGuiaManos() {
    const tbody = $('guide-tbody');
    tbody.innerHTML = window.PokerEngine.GUIA_PROBABILIDADES.map((g) => `
      <tr>
        <td><strong>${esc(g.nombre)}</strong></td>
        <td style="font-family:monospace;font-size:0.95rem;">${esc(g.ejemplo)}</td>
        <td style="color:#fde047;font-weight:700;">${esc(g.prob)}</td>
      </tr>
    `).join('');
  }

  function setupFullscreen() {
    const btn = $('btn-fullscreen');
    const sync = () => {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      btn.textContent = isFs ? '🗗 Salir pantalla' : '⛶ Pantalla completa';
    };
    btn.addEventListener('click', () => {
      const el = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const fn = el.requestFullscreen || el.webkitRequestFullscreen;
        if (fn) Promise.resolve(fn.call(el)).catch(() => {});
      } else {
        const fn = document.exitFullscreen || document.webkitExitFullscreen;
        if (fn) Promise.resolve(fn.call(document)).catch(() => {});
      }
    });
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    sync();
  }

  async function init() {
    await window.AulaMovil.listo();
    poblarGuiaManos();
    setupFullscreen();

    $('btn-sound').addEventListener('click', () => {
      const muted = window.PokerAudio.toggleMute();
      $('btn-sound').textContent = muted ? '🔇 Sonido: OFF' : '🔊 Sonido: ON';
    });

    $('btn-guide').addEventListener('click', () => $('guide-modal').classList.remove('hidden'));
    $('btn-close-guide').addEventListener('click', () => $('guide-modal').classList.add('hidden'));
    $('guide-modal').addEventListener('click', (e) => {
      if (e.target === $('guide-modal')) $('guide-modal').classList.add('hidden');
    });

    $('btn-room-https').addEventListener('click', () => crearSala());
    $('btn-room-local').addEventListener('click', () => crearSala('local'));
    $('btn-add-sim').addEventListener('click', () => {
      if (sala) añadirMovilSimulado(sala.urlMando);
    });
    $('btn-add-sim-table').addEventListener('click', () => {
      if (sala) añadirMovilSimulado(sala.urlMando);
    });

    $('chk-fill-ia').addEventListener('change', () => {
      if (!mesa && sala) {
        const actualTransp = sala.transporte === 'local' ? 'local' : undefined;
        crearSala(actualTransp);
      }
    });

    $('btn-next-hand').addEventListener('click', () => repartirSiguienteMano());
    $('btn-rebuy').addEventListener('click', () => {
      if (!mesa) return;
      mesa.recargarEliminados();
      repartirSiguienteMano();
    });

    $('btn-force-skip').addEventListener('click', () => {
      if (!mesa) return;
      const est = mesa.estado;
      if (est.turnoIndex < 0) return;
      const seat = est.asientos[est.turnoIndex];
      const info = mesa.obtenerOpcionesTurno(seat.id);
      if (!info) return;
      const safe = info.opciones.find((o) => o.tipo === 'check') || info.opciones.find((o) => o.tipo === 'fold');
      if (safe) procesarAccionMesa(seat.id, safe.id);
    });

    $('btn-back-lobby').addEventListener('click', () => {
      const t = sala && sala.transporte === 'local' ? 'local' : undefined;
      crearSala(t);
    });

    await crearSala();
  }

  init();
})();
