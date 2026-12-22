/**
 * vapor_europa/js/main.js
 * ============================================================================
 * CONTROLADOR DE PIZARRA DIGITAL (HOST) — VAPOR SOBRE EUROPA
 * ============================================================================
 * Integrado con `../sala_movil/sdk.js` (sin P2P, HTTPS 443 / Local).
 * - Cada compañía lleva sus cartas de vagón y billetes de destino en privado
 *   en su teléfono móvil, junto con un mini-mapa privado de Europa.
 * - Tocar una ruta o ciudad en la pizarra preselecciona el destino y envía la
 *   confirmación de pago en secreto al móvil del jugador activo.
 */
(function (root) {
  'use strict';

  const C = root.VaporConst;
  const M = root.VaporMap;
  const engine = new root.VaporEngine();
  const audio = new root.VaporAudio();

  const canvas = document.getElementById('mapCanvas');
  const renderer = new root.VaporRenderer(canvas);
  renderer.setEngine(engine);

  let sala = null;
  let gameStarted = false;
  let aiTimer = null;
  let victoryShown = false;
  let simCount = 0;

  // Modo interactivo de pizarra solicitado desde el móvil o tocando el tablero
  let boardMode = null; // null | 'claim_route' | 'build_station'
  let selectedRouteId = null;
  let selectedCityId = null;
  let noticeByPlayer = new Map();

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findEnginePlayerByMobileId(mobileId) {
    return engine.players.find((p) => p.mobileId && p.mobileId === mobileId) || null;
  }

  function setNotice(pid, msg) {
    if (msg) noticeByPlayer.set(pid, msg);
    else noticeByPlayer.delete(pid);
  }

  // ==================== GESTIÓN DE SALA MÓVIL ====================
  async function crearSala(forzarTransporte) {
    clearTimeout(aiTimer);
    aiTimer = null;
    gameStarted = false;
    boardMode = null;
    selectedRouteId = null;
    selectedCityId = null;
    victoryShown = false;
    noticeByPlayer.clear();

    if (sala) {
      await sala.cerrar(true);
      sala = null;
    }

    document.getElementById('simGrid').innerHTML = '';
    simCount = 0;
    updateSimBadge();
    document.getElementById('simDrawer').classList.add('hidden');

    document.getElementById('gameScreen').classList.add('hidden');
    document.getElementById('lobbyScreen').classList.remove('hidden');
    document.getElementById('companiesScoreboard').innerHTML = '';
    document.getElementById('hudTurnBadge').classList.add('hidden');
    document.getElementById('hudFinalBadge').classList.add('hidden');
    document.getElementById('btnBackLobby').classList.add('hidden');

    const fillTarget = Number(document.getElementById('selFillAI').value) || 0;
    const minHumanos = fillTarget >= 2 ? 1 : 2;

    const opts = {
      juegoId: 'vapor_europa',
      tituloJuego: 'Vapor sobre Europa',
      mandoUrl: './mando.html',
      minJugadores: minHumanos,
      maxJugadores: 5
    };
    if (forzarTransporte) opts.transporte = forzarTransporte;

    sala = await root.AulaMovil.crearHost(opts);
    document.getElementById('hudRoomBadge').textContent = `📱 SALA ${sala.codigoSala}`;

    sala.montarLobby('#vaporLobby', {
      onEmpezar: (jugadores) => empezarPartidaDesdeLobby(jugadores),
      onAbrirSimulador: (url) => abrirMovilSimulado(url)
    });

    sala.onAccion((jugador, accion) => manejarAccionMovil(jugador, accion));
  }

  function empezarPartidaDesdeLobby(jugadoresConectados) {
    const startingWagons = Number(document.getElementById('selWagons').value) || 35;
    const fillTarget = Number(document.getElementById('selFillAI').value) || 0;

    const humanos = jugadoresConectados.slice(0, 5);
    const playersCfg = humanos.map((j, idx) => ({
      companyIdx: idx,
      isAI: false,
      mobileId: j.id,
      playerName: j.nombre,
      avatar: j.avatar
    }));

    if (fillTarget > playersCfg.length) {
      while (playersCfg.length < Math.min(5, fillTarget)) {
        const idx = playersCfg.length;
        playersCfg.push({
          companyIdx: idx,
          isAI: true
        });
      }
    }

    if (playersCfg.length < 2) {
      alert('Se necesitan al menos 2 compañías (conecta otro móvil o activa el relleno con IA).');
      return;
    }

    if (sala) sala.bloquearSala(true);

    boardMode = null;
    selectedRouteId = null;
    selectedCityId = null;
    victoryShown = false;
    noticeByPlayer.clear();
    gameStarted = true;

    engine.initGame({ players: playersCfg, startingWagons });
    audio.playSteamWhistle();

    document.getElementById('lobbyScreen').classList.add('hidden');
    document.getElementById('gameScreen').classList.remove('hidden');
    document.getElementById('hudTurnBadge').classList.remove('hidden');
    document.getElementById('btnBackLobby').classList.remove('hidden');
    document.getElementById('modalVictory').classList.add('hidden');

    renderer.resize();
    syncAll();
    scheduleAI();
  }

  // ==================== SIMULADOR DE MÓVILES EN PANTALLA ====================
  function updateSimBadge() {
    const grid = document.getElementById('simGrid');
    const count = grid.children.length;
    const badge = document.getElementById('simCountBadge');
    badge.textContent = String(count);
    badge.classList.toggle('hidden', count === 0);
  }

  function abrirMovilSimulado(url) {
    const targetUrl = url || (sala ? sala.urlMando : '');
    if (!targetUrl) return;
    simCount++;
    const drawer = document.getElementById('simDrawer');
    drawer.classList.remove('hidden');
    const grid = document.getElementById('simGrid');
    const box = document.createElement('div');
    box.className = 'sim-frame';
    box.innerHTML = `
      <div class="sim-bar">
        <span>📱 Móvil simulado #${simCount}</span>
        <button type="button" class="hud-btn" style="padding:2px 8px;font-size:0.72rem;" data-rm-sim>Cerrar</button>
      </div>
      <iframe src="${esc(targetUrl)}" title="Móvil simulado ${simCount}"></iframe>
    `;
    box.querySelector('[data-rm-sim]').addEventListener('click', () => {
      box.remove();
      updateSimBadge();
      if (grid.children.length === 0) drawer.classList.add('hidden');
    });
    grid.appendChild(box);
    updateSimBadge();
  }

  // ==================== SINCRONIZACIÓN PRIVADA CON CADA MÓVIL ====================
  function buildPrivateStateForPlayer(pl) {
    const active = engine.currentPlayer();
    const isMyTurn = engine.phase !== 'IDLE' &&
      engine.phase !== 'GAME_OVER' &&
      engine.phase !== 'SETUP_TICKETS' &&
      active && active.id === pl.id;

    // Evaluar estado en vivo de los billetes secretos del jugador (incluyendo estaciones)
    const evalTickets = engine.evaluateTicketsOptimal(pl.id);
    const myRoutes = engine.getOwnedRoutes(pl.id).map((r) => r.id);
    const myStations = Object.keys(engine.cityStations).filter((cid) => engine.cityStations[cid] === pl.id);
    const graphStats = engine.getGraphStatsForPlayer(pl.id);

    // Rutas reclamables en este turno (solo si es su turno y TURN_START)
    let claimableRoutes = [];
    if (isMyTurn && engine.phase === 'TURN_START') {
      claimableRoutes = engine.getClaimableRouteIds(pl.id).map((rid) => {
        const r = M.ROUTE_BY_ID[rid];
        return {
          id: r.id,
          from: r.from,
          to: r.to,
          len: r.len,
          color: r.color,
          tunnel: r.tunnel,
          ferries: r.ferries,
          options: engine.getPaymentOptionsForRoute(pl.id, rid)
        };
      });
    }

    // Estaciones construibles
    const stationCost = engine.getStationCost(pl.id);
    const stationOptions = isMyTurn && engine.phase === 'TURN_START'
      ? engine.getStationPaymentOptions(pl.id)
      : [];
    const freeStationCities = isMyTurn && engine.phase === 'TURN_START' && stationOptions.length > 0
      ? M.CITIES.filter((c) => engine.cityStations[c.id] === undefined).map((c) => c.id)
      : [];

    // Resumen público de rutas reclamadas (para el mini-mapa del móvil)
    const allRouteOwners = { ...engine.routeOwners };
    const allStations = { ...engine.cityStations };

    return {
      tipo: 'vapor_state',
      phase: engine.phase,
      turnNumber: engine.turnNumber,
      finalRound: engine.finalRoundTriggeredBy !== null,
      myPlayerId: pl.id,
      isMyTurn,
      activePlayerName: active ? active.playerName : '',
      activeCompanyShort: active ? active.company.shortName : '',
      company: {
        ...pl.company,
        playerName: pl.playerName
      },
      myScore: pl.score,
      myWagons: pl.wagons,
      myStationsLeft: pl.stationsLeft,
      myHand: { ...pl.hand },
      myHandTotal: C.totalCards(pl.hand),
      myTickets: evalTickets.ticketResults,
      myBorrowedRoutes: evalTickets.borrowedRoutes,
      myInitialOffer: pl.initialConfirmed ? [] : pl.initialOffer,
      myInitialConfirmed: pl.initialConfirmed,
      setupDoneCount: engine.players.filter((p) => p.initialConfirmed).length,
      setupTotalCount: engine.players.length,
      pendingTickets: (engine.phase === 'KEEP_TICKETS' && engine.pendingTickets && engine.pendingTickets.playerId === pl.id)
        ? engine.pendingTickets.choices
        : null,
      pendingTunnel: (engine.phase === 'TUNNEL_DECISION' && engine.pendingTunnel && engine.pendingTunnel.playerId === pl.id)
        ? { ...engine.pendingTunnel }
        : null,
      market: engine.market.slice(),
      deckCount: engine.wagonDeck.length + engine.wagonDiscard.length,
      ticketDeckCount: engine.ticketDeck.length,
      claimableRoutes,
      stationCost,
      stationOptions,
      freeStationCities,
      boardMode: isMyTurn ? boardMode : null,
      selectedRouteId: isMyTurn ? selectedRouteId : null,
      selectedCityId: isMyTurn ? selectedCityId : null,
      myRoutes,
      myStations,
      allRouteOwners,
      allStations,
      playersSummary: engine.players.map((p) => ({
        id: p.id,
        name: p.playerName,
        shortName: p.company.shortName,
        color: p.company.color,
        emblem: p.company.emblem,
        score: p.score,
        wagons: p.wagons,
        stationsLeft: p.stationsLeft,
        cardsCount: C.totalCards(p.hand),
        ticketsCount: p.tickets.length
      })),
      graphStats,
      notice: noticeByPlayer.get(pl.id) || '',
      finalSummary: engine.phase === 'GAME_OVER' ? engine.finalSummary : null
    };
  }

  function syncAllMobiles() {
    if (!sala || !gameStarted) return;
    engine.players.forEach((pl) => {
      if (!pl.mobileId) return;
      const state = buildPrivateStateForPlayer(pl);
      sala.enviarVistaPrivada(pl.mobileId, state).catch(() => {});
    });
  }

  // ==================== ACCIONES RECIBIDAS DESDE LOS MÓVILES ====================
  function manejarAccionMovil(jugadorSala, accion) {
    if (!gameStarted || !accion || typeof accion !== 'object') return;
    const pl = findEnginePlayerByMobileId(jugadorSala.id);
    if (!pl) return;

    setNotice(pl.id, '');
    let res = { ok: false };

    switch (accion.cmd) {
      case 'confirm_initial_tickets':
        res = engine.confirmInitialTickets(pl.id, accion.ticketIds);
        if (res.ok) audio.playCardDraw();
        break;

      case 'draw_market':
        res = engine.drawMarketCard(pl.id, Number(accion.slotIdx));
        if (res.ok) {
          boardMode = null;
          selectedRouteId = null;
          selectedCityId = null;
          if (res.card === 'loco') audio.playSteamWhistle();
          else audio.playCardDraw();
        }
        break;

      case 'draw_blind':
        res = engine.drawBlindCard(pl.id);
        if (res.ok) {
          boardMode = null;
          selectedRouteId = null;
          selectedCityId = null;
          audio.playCardDraw();
        }
        break;

      case 'set_board_mode':
        if (engine.currentPlayer() && engine.currentPlayer().id === pl.id && engine.phase === 'TURN_START') {
          boardMode = accion.mode || null;
          selectedRouteId = null;
          selectedCityId = null;
          res = { ok: true };
        }
        break;

      case 'clear_board_selection':
        if (engine.currentPlayer() && engine.currentPlayer().id === pl.id) {
          selectedRouteId = null;
          selectedCityId = null;
          res = { ok: true };
        }
        break;

      case 'claim_route':
        res = engine.attemptClaimRoute(pl.id, accion.routeId, accion.payColor, Number(accion.locosUsed));
        if (res.ok) {
          boardMode = null;
          selectedRouteId = null;
          if (res.tunnel) {
            audio.playTunnelRumble();
          } else if (res.claimed) {
            audio.playRouteClaim();
            renderer.spawnRouteClaimEffect(accion.routeId, pl.company.light);
          }
        }
        break;

      case 'resolve_tunnel': {
        const tunnelRouteId = engine.pendingTunnel ? engine.pendingTunnel.routeId : null;
        res = engine.resolveTunnelDecision(pl.id, Boolean(accion.confirm));
        if (res.ok) {
          if (res.claimed && tunnelRouteId) {
            audio.playRouteClaim();
            renderer.spawnRouteClaimEffect(tunnelRouteId, pl.company.light);
          } else {
            audio.playCardDraw();
          }
        }
        break;
      }

      case 'start_draw_tickets':
        res = engine.startDrawTickets(pl.id);
        if (res.ok) {
          boardMode = null;
          selectedRouteId = null;
          selectedCityId = null;
          audio.playCardDraw();
        }
        break;

      case 'confirm_drawn_tickets':
        res = engine.confirmDrawnTickets(pl.id, accion.ticketIds);
        if (res.ok) audio.playCardDraw();
        break;

      case 'build_station':
        res = engine.buildStation(pl.id, accion.cityId, accion.payColor, Number(accion.locosUsed));
        if (res.ok) {
          boardMode = null;
          selectedCityId = null;
          audio.playStationBell();
          renderer.spawnCityStationEffect(accion.cityId, pl.company.light);
        }
        break;

      default:
        return;
    }

    if (!res.ok && res.error) {
      setNotice(pl.id, res.error);
    }

    syncAll();
    scheduleAI();
  }

  // ==================== INTERACCIÓN TÁCTIL EN LA PIZARRA ====================
  function onBoardClick(ev) {
    if (!gameStarted || engine.phase !== 'TURN_START') return;
    const active = engine.currentPlayer();
    if (!active || active.isAI) return;

    const hit = renderer.hitTest(ev.clientX, ev.clientY);
    if (!hit) {
      selectedRouteId = null;
      selectedCityId = null;
      syncAll();
      return;
    }

    if (hit.type === 'city' && boardMode === 'build_station') {
      if (engine.cityStations[hit.id] !== undefined) {
        setNotice(active.id, 'Esa ciudad ya tiene una Estación.');
      } else if (engine.getStationPaymentOptions(active.id).length === 0) {
        setNotice(active.id, 'No tienes suficientes cartas iguales para construir una Estación.');
      } else {
        selectedCityId = hit.id;
        selectedRouteId = null;
        audio.playCardDraw();
      }
      syncAll();
      return;
    }

    if (hit.type === 'route') {
      const opts = engine.getPaymentOptionsForRoute(active.id, hit.id);
      if (opts.length === 0) {
        const r = M.ROUTE_BY_ID[hit.id];
        const c1 = M.CITY_BY_ID[r.from].name;
        const c2 = M.CITY_BY_ID[r.to].name;
        setNotice(active.id, `Aún no puedes reclamar ${c1} ↔ ${c2} (comprueba color, locomotoras o vagones).`);
        syncAll();
        return;
      }
      selectedRouteId = hit.id;
      selectedCityId = null;
      boardMode = 'claim_route';
      audio.playCardDraw();
      syncAll();
    }
  }

  function onBoardMove(ev) {
    if (!gameStarted) return;
    const hit = renderer.hitTest(ev.clientX, ev.clientY);
    renderer.hoverRouteId = hit && hit.type === 'route' ? hit.id : null;
    renderer.hoverCityId = hit && hit.type === 'city' ? hit.id : null;

    const tip = document.getElementById('mapTooltip');
    if (!hit) {
      tip.classList.add('hidden');
      return;
    }

    const wrapRect = canvas.parentElement.getBoundingClientRect();
    const x = Math.min(wrapRect.width - 230, Math.max(10, ev.clientX - wrapRect.left + 14));
    const y = Math.min(wrapRect.height - 70, Math.max(10, ev.clientY - wrapRect.top + 14));
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;

    if (hit.type === 'route') {
      const r = M.ROUTE_BY_ID[hit.id];
      const c1 = M.CITY_BY_ID[r.from].name;
      const c2 = M.CITY_BY_ID[r.to].name;
      const ownerId = engine.routeOwners[r.id];
      const col = C.CARD_DEFS[r.color] || C.CARD_DEFS.gray;
      const badges = [];
      if (r.tunnel) badges.push('🚇 Túnel');
      if (r.ferries > 0) badges.push(`⛴️ ${r.ferries} Loco`);
      const ownerTxt = ownerId !== undefined
        ? `<div style="color:${engine.getPlayer(ownerId).company.light};margin-top:2px;">Propiedad de ${esc(engine.getPlayer(ownerId).playerName)}</div>`
        : `<div style="color:#c2b093;margin-top:2px;">${r.len} × ${col.short} · +${C.routePoints(r.len)} PV ${badges.join(' · ')}</div>`;
      tip.innerHTML = `<strong>${esc(c1)} ↔ ${esc(c2)}</strong>${ownerTxt}`;
      tip.classList.remove('hidden');
    } else if (hit.type === 'city') {
      const city = M.CITY_BY_ID[hit.id];
      const stOwner = engine.cityStations[city.id];
      const stTxt = stOwner !== undefined
        ? `🏛️ Estación de ${esc(engine.getPlayer(stOwner).playerName)}`
        : 'Ciudad europea (sin estación)';
      tip.innerHTML = `<strong>${esc(city.name)}</strong><div style="color:#c2b093;margin-top:2px;">${stTxt}</div>`;
      tip.classList.remove('hidden');
    }
  }

  // ==================== TURNOS AUTOMÁTICOS DE LA IA ====================
  function scheduleAI() {
    clearTimeout(aiTimer);
    aiTimer = null;
    if (!gameStarted || engine.phase === 'GAME_OVER' || engine.phase === 'IDLE') return;
    if (engine.phase === 'SETUP_TICKETS') return;

    const active = engine.currentPlayer();
    if (!active || !active.isAI) return;

    aiTimer = setTimeout(() => {
      const prevOwners = { ...engine.routeOwners };
      const prevStations = { ...engine.cityStations };
      const prevPhase = engine.phase;

      const acted = engine.runAIStep();
      if (acted) {
        // Disparar efectos visuales y sonoros para la acción de la IA
        for (const rid of Object.keys(engine.routeOwners)) {
          if (prevOwners[rid] === undefined) {
            audio.playRouteClaim();
            renderer.spawnRouteClaimEffect(rid, active.company.light);
          }
        }
        for (const cid of Object.keys(engine.cityStations)) {
          if (prevStations[cid] === undefined) {
            audio.playStationBell();
            renderer.spawnCityStationEffect(cid, active.company.light);
          }
        }
        if (engine.phase === 'TUNNEL_DECISION' && prevPhase !== 'TUNNEL_DECISION') {
          audio.playTunnelRumble();
        } else if (engine.lastEvent && engine.lastEvent.type === 'draw_loco') {
          audio.playSteamWhistle();
        } else if (engine.lastEvent && (engine.lastEvent.type === 'draw_card' || engine.lastEvent.type === 'draw_blind')) {
          audio.playCardDraw();
        }
      }

      syncAll();
      scheduleAI();
    }, 950);
  }

  // ==================== ACTUALIZACIÓN VISUAL DE LA PIZARRA ====================
  function syncAll() {
    syncRendererState();
    syncHUDAndPanel();
    syncMarketBar();
    syncAllMobiles();

    if (engine.phase === 'GAME_OVER' && !victoryShown) {
      victoryShown = true;
      audio.playVictory();
      renderVictoryModal();
      document.getElementById('modalVictory').classList.remove('hidden');
    }
  }

  function syncRendererState() {
    const active = engine.currentPlayer();
    let claimable = [];
    if (engine.phase === 'TURN_START' && active && !active.isAI) {
      claimable = engine.getClaimableRouteIds(active.id);
    }

    let longestRoutes = [];
    if (engine.phase === 'GAME_OVER' && engine.finalSummary) {
      engine.finalSummary.ranking.forEach((r) => {
        if (r.hasLongest) longestRoutes = longestRoutes.concat(r.longestPathRoutes || []);
      });
    }

    renderer.setInteractiveState({
      mode: boardMode,
      selectedRouteId,
      claimableRouteIds: claimable,
      longestRouteIds: longestRoutes
    });
  }

  function syncHUDAndPanel() {
    document.getElementById('hudTurnBadge').textContent = `Turno ${engine.turnNumber}`;
    document.getElementById('hudFinalBadge').classList.toggle('hidden', engine.finalRoundTriggeredBy === null || engine.phase === 'GAME_OVER');

    const active = engine.currentPlayer();

    // 1. Marcador superior de compañías (solo cantidades públicas)
    const sb = document.getElementById('companiesScoreboard');
    sb.innerHTML = engine.players.map((pl) => {
      const isAct = active && active.id === pl.id && engine.phase !== 'SETUP_TICKETS' && engine.phase !== 'GAME_OVER';
      const cardsN = C.totalCards(pl.hand);
      const tickN = pl.tickets.length;
      const aiBadge = pl.isAI ? ' 🤖' : '';
      return `
        <div class="score-pill ${isAct ? 'active' : ''}" style="--comp-color:${pl.company.color}">
          <span class="sp-ico">${pl.company.emblem}</span>
          <div class="sp-info">
            <span class="sp-name">${esc(pl.playerName)}${aiBadge}</span>
            <span class="sp-meta">🚃${pl.wagons} 🏛️${pl.stationsLeft} 🃏${cardsN} 🎫${tickN}</span>
          </div>
          <span class="sp-vp">${pl.score}</span>
        </div>
      `;
    }).join('');

    // 2. Banner de fase superior del tablero
    const banner = document.getElementById('phaseBanner');
    const btnCancel = document.getElementById('btnCancelBoardMode');
    btnCancel.classList.toggle('hidden', !boardMode && !selectedRouteId && !selectedCityId);

    if (engine.phase === 'SETUP_TICKETS') {
      const done = engine.players.filter((p) => p.initialConfirmed).length;
      banner.textContent = `🎫 Selección inicial secreta en los móviles (${done}/${engine.players.length} compañías listas)...`;
    } else if (engine.phase === 'GAME_OVER') {
      const w = engine.finalSummary ? engine.finalSummary.winner : null;
      banner.textContent = w
        ? `👑 ¡Partida finalizada! Victoria de ${w.playerName} (${w.company.shortName}) con ${w.total} PV.`
        : '🏁 Partida finalizada.';
    } else if (active) {
      if (engine.phase === 'DRAW_SECOND') {
        banner.textContent = `🃏 ${active.playerName}: roba tu 2.ª carta de vagón (sin Locomotora visible).`;
      } else if (engine.phase === 'TUNNEL_DECISION') {
        banner.textContent = `🚇 ¡TÚNEL EN EXCAVACIÓN! ${active.playerName} decide en su móvil si paga el sobrecoste.`;
      } else if (engine.phase === 'KEEP_TICKETS') {
        banner.textContent = `🎫 ${active.playerName} elige en secreto sus nuevos billetes de destino en el móvil.`;
      } else if (boardMode === 'build_station') {
        banner.textContent = `🏛️ ${active.playerName}: toca una CIUDAD libre en el mapa para fundar tu Estación Steampunk.`;
      } else if (selectedRouteId) {
        const r = M.ROUTE_BY_ID[selectedRouteId];
        banner.textContent = `🛤️ Ruta seleccionada: ${M.CITY_BY_ID[r.from].name} ↔ ${M.CITY_BY_ID[r.to].name} — Confirma el pago en tu móvil.`;
      } else {
        banner.textContent = `⚡ Turno de ${active.playerName} (${active.company.shortName}) — Roba cartas, reclama ruta, roba billetes o construye estación.`;
      }
    }

    // 3. Tarjeta de Compañía Activa
    if (active) {
      const med = document.getElementById('activeEmblem');
      med.textContent = active.company.emblem;
      med.style.borderColor = active.company.color;
      document.getElementById('activeCompanyName').textContent = `${active.playerName} · ${active.company.shortName}`;

      const phaseNames = {
        SETUP_TICKETS: 'Eligiendo billetes iniciales',
        TURN_START: 'Eligiendo acción del turno',
        DRAW_SECOND: 'Segundo robo de vagón',
        TUNNEL_DECISION: 'Resolviendo túnel alpino',
        KEEP_TICKETS: 'Sellando billetes nuevos',
        GAME_OVER: 'Viaje completado'
      };
      document.getElementById('activePhaseTag').textContent = phaseNames[engine.phase] || engine.phase;
      document.getElementById('actWagons').textContent = String(active.wagons);
      document.getElementById('actStations').textContent = String(active.stationsLeft);
      document.getElementById('actCards').textContent = String(C.totalCards(active.hand));

      const promptBox = document.getElementById('mobilePromptBox');
      if (engine.phase === 'SETUP_TICKETS') {
        promptBox.textContent = '📱 Cada jugador está revisando en secreto sus 4 billetes iniciales en su móvil.';
      } else if (active.isAI) {
        promptBox.textContent = `🤖 La IA de ${active.company.shortName} calcula su ruta óptima sobre Europa...`;
      } else if (selectedRouteId) {
        const r = M.ROUTE_BY_ID[selectedRouteId];
        promptBox.textContent = `📱 Mira tu móvil para confirmar el pago de ${M.CITY_BY_ID[r.from].name} ↔ ${M.CITY_BY_ID[r.to].name}.`;
      } else if (selectedCityId) {
        const c = M.CITY_BY_ID[selectedCityId];
        promptBox.textContent = `📱 Mira tu móvil para confirmar la Estación en ${c.name}.`;
      } else {
        promptBox.textContent = `📱 ${active.playerName}: juega desde tu móvil o toca el mercado / mapa en la pizarra.`;
      }
    }

    // 4. Tarjeta de Túnel (revelado público de las 3 cartas)
    const tunnelCard = document.getElementById('tunnelCard');
    if (engine.phase === 'TUNNEL_DECISION' && engine.pendingTunnel) {
      const pt = engine.pendingTunnel;
      const r = M.ROUTE_BY_ID[pt.routeId];
      const targetColor = pt.payColor;
      tunnelCard.classList.remove('hidden');
      document.getElementById('tunnelBody').innerHTML = `
        <div style="font-size:0.8rem;color:#fde68a;font-weight:700;">
          ${esc(M.CITY_BY_ID[r.from].name)} ↔ ${esc(M.CITY_BY_ID[r.to].name)}
        </div>
        <div class="tunnel-revealed-row">
          ${pt.revealed.map((c) => {
            const def = C.CARD_DEFS[c];
            const matched = c === 'loco' || (targetColor !== 'loco' && c === targetColor);
            return `
              <div class="tunnel-mini-card ${matched ? 'matched' : ''}" style="border-color:${matched ? '#fde047' : def.light};">
                <div style="font-size:0.95rem;color:${def.light};">${def.symbol}</div>
                <div>${esc(def.short)}</div>
              </div>
            `;
          }).join('')}
        </div>
        <div style="font-size:0.78rem;color:#f7eedc;">
          Sobrecoste exigido: <strong style="color:#fde047;">+${pt.extraRequired} carta(s)</strong>.
          Esperando decisión en el móvil...
        </div>
      `;
    } else {
      tunnelCard.classList.add('hidden');
    }

    // 5. Telégrafo / Log de eventos
    const logEl = document.getElementById('eventLog');
    logEl.innerHTML = engine.log.map((item) => `
      <div class="log-entry ${esc(item.kind)}">
        <span style="opacity:0.6;font-family:'JetBrains Mono',monospace;">[T${item.turn}]</span> ${esc(item.text)}
      </div>
    `).join('');
  }

  function syncMarketBar() {
    document.getElementById('deckCountVal').textContent = String(engine.wagonDeck.length);
    document.getElementById('discardCountVal').textContent = String(engine.wagonDiscard.length);
    document.getElementById('ticketDeckVal').textContent = String(engine.ticketDeck.length);

    const active = engine.currentPlayer();
    const humanCanDraw = gameStarted &&
      active &&
      !active.isAI &&
      (engine.phase === 'TURN_START' || engine.phase === 'DRAW_SECOND');

    const btnBlind = document.getElementById('btnDeckBlind');
    btnBlind.disabled = !humanCanDraw || (engine.wagonDeck.length + engine.wagonDiscard.length === 0);

    const row = document.getElementById('marketCardsRow');
    row.innerHTML = engine.market.map((cardId, idx) => {
      const def = C.CARD_DEFS[cardId] || C.CARD_DEFS.gray;
      const disabled = !humanCanDraw || (engine.phase === 'DRAW_SECOND' && cardId === 'loco');
      return `
        <button type="button"
                class="market-card-btn ${cardId === 'loco' ? 'is-loco' : ''}"
                style="--card-dark:${def.dark};--card-light:${def.light};"
                data-market-slot="${idx}"
                ${disabled ? 'disabled' : ''}
                title="Robar ${esc(def.name)}">
          ${C.cardArtSVG(cardId)}
          <span class="market-card-label">${def.symbol} ${esc(def.short)}</span>
        </button>
      `;
    }).join('');

    row.querySelectorAll('button[data-market-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!active || active.isAI) return;
        const slot = Number(btn.dataset.marketSlot);
        const res = engine.drawMarketCard(active.id, slot);
        if (res.ok) {
          boardMode = null;
          selectedRouteId = null;
          selectedCityId = null;
          if (res.card === 'loco') audio.playSteamWhistle();
          else audio.playCardDraw();
          syncAll();
          scheduleAI();
        }
      });
    });
  }

  // ==================== MODAL DE TEORÍA DE GRAFOS ====================
  function renderGraphStatsModal() {
    const wrap = document.getElementById('graphsTableWrap');
    if (!gameStarted || engine.players.length === 0) {
      wrap.innerHTML = '<p style="color:#c2b093;">Inicia una partida para analizar la red ferroviaria de cada compañía.</p>';
      return;
    }

    const rows = engine.players.map((pl) => {
      const gs = engine.getGraphStatsForPlayer(pl.id);
      return `
        <tr>
          <td><strong style="color:${pl.company.light};">${pl.company.emblem} ${esc(pl.playerName)}</strong></td>
          <td class="num">${gs.vertices}</td>
          <td class="num">${gs.edges}</td>
          <td class="num">${gs.totalLength}</td>
          <td class="num">${gs.components}</td>
          <td class="num">${gs.cycles}</td>
          <td class="num" style="color:#fde047;">${gs.longestPathLen}</td>
        </tr>
      `;
    }).join('');

    wrap.innerHTML = `
      <table class="graphs-table">
        <thead>
          <tr>
            <th>Compañía</th>
            <th>Vértices (V)</th>
            <th>Aristas (E)</th>
            <th>Vagones tendidos</th>
            <th>Comp. Conexas (C)</th>
            <th>Ciclos (E−V+C)</th>
            <th>Camino Más Largo</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  // ==================== MODAL DE CEREMONIA FINAL ====================
  function renderVictoryModal() {
    const sum = engine.finalSummary;
    if (!sum) return;

    document.getElementById('victorySub').textContent =
      `Partida completada en ${sum.turnNumber} turnos · Expreso Europeo más largo: ${sum.maxLongest} vagones`;

    const html = `
      <div class="victory-podium">
        ${sum.ranking.map((r, idx) => `
          <div class="victory-row ${idx === 0 ? 'winner' : ''}" style="--comp-color:${r.company.color}">
            <div class="vr-top">
              <div class="vr-name">${idx === 0 ? '👑 ' : `#${idx + 1} `}${r.company.emblem} ${esc(r.playerName)} (${esc(r.company.shortName)})</div>
              <div class="vr-total">${r.total} PV</div>
            </div>
            <div class="vr-breakdown">
              <span>🛤️ Rutas: <strong>+${r.routeScore}</strong></span>
              <span>🎫 Billetes: <strong>${r.netTicketPoints >= 0 ? '+' : ''}${r.netTicketPoints}</strong></span>
              <span>🏛️ Estaciones libres (${r.stationsLeft}): <strong>+${r.stationScore}</strong></span>
              <span>🏆 Ruta más larga (${r.longestPathLen}): <strong>${r.hasLongest ? '+10 PV ⭐' : '0'}</strong></span>
            </div>
            <div class="vr-tickets">
              ${r.ticketResults.map((t) => `
                <span class="vr-ticket-chip ${t.completed ? 'ok' : 'fail'}">
                  ${t.completed ? '✅' : '❌'} ${esc(M.CITY_BY_ID[t.from].name)} ↔ ${esc(M.CITY_BY_ID[t.to].name)} (${t.completed ? '+' : '-'}${t.points})
                </span>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
    document.getElementById('victoryContent').innerHTML = html;
  }

  // ==================== EVENTOS UI GLOBALES ====================
  function bindEvents() {
    window.addEventListener('resize', () => renderer.resize());
    canvas.addEventListener('click', onBoardClick);
    canvas.addEventListener('mousemove', onBoardMove);
    canvas.addEventListener('mouseleave', () => {
      renderer.hoverRouteId = null;
      renderer.hoverCityId = null;
      document.getElementById('mapTooltip').classList.add('hidden');
    });

    document.getElementById('btnDeckBlind').addEventListener('click', () => {
      const active = engine.currentPlayer();
      if (!active || active.isAI) return;
      const res = engine.drawBlindCard(active.id);
      if (res.ok) {
        boardMode = null;
        selectedRouteId = null;
        selectedCityId = null;
        audio.playCardDraw();
        syncAll();
        scheduleAI();
      }
    });

    document.getElementById('btnCancelBoardMode').addEventListener('click', () => {
      boardMode = null;
      selectedRouteId = null;
      selectedCityId = null;
      syncAll();
    });

    document.getElementById('btnRoomHttps').addEventListener('click', () => crearSala(null));
    document.getElementById('btnRoomLocal').addEventListener('click', () => crearSala('local'));
    document.getElementById('btnAddSimLobby').addEventListener('click', () => abrirMovilSimulado());
    document.getElementById('btnAddSimDrawer').addEventListener('click', () => abrirMovilSimulado());
    document.getElementById('btnCloseSimDrawer').addEventListener('click', () => {
      document.getElementById('simDrawer').classList.add('hidden');
    });

    document.getElementById('btnToggleSim').addEventListener('click', () => {
      const drawer = document.getElementById('simDrawer');
      if (document.getElementById('simGrid').children.length === 0) {
        abrirMovilSimulado();
      } else {
        drawer.classList.toggle('hidden');
      }
    });

    document.getElementById('btnGraphStats').addEventListener('click', () => {
      renderGraphStatsModal();
      document.getElementById('modalGraphs').classList.remove('hidden');
    });
    document.getElementById('btnCloseGraphs').addEventListener('click', () => {
      document.getElementById('modalGraphs').classList.add('hidden');
    });

    document.getElementById('btnGuide').addEventListener('click', () => {
      document.getElementById('modalGuide').classList.remove('hidden');
    });
    document.getElementById('btnCloseGuide').addEventListener('click', () => {
      document.getElementById('modalGuide').classList.add('hidden');
    });

    document.getElementById('btnCloseVictory').addEventListener('click', () => {
      document.getElementById('modalVictory').classList.add('hidden');
    });
    document.getElementById('btnInspectMap').addEventListener('click', () => {
      document.getElementById('modalVictory').classList.add('hidden');
    });
    document.getElementById('btnPlayAgain').addEventListener('click', () => {
      document.getElementById('modalVictory').classList.add('hidden');
      crearSala(sala ? sala.transporte : null);
    });

    document.getElementById('btnBackLobby').addEventListener('click', () => {
      if (confirm('¿Volver al lobby y crear una nueva sala?')) {
        crearSala(sala ? sala.transporte : null);
      }
    });

    document.getElementById('btnSound').addEventListener('click', (ev) => {
      const on = audio.toggleMute();
      ev.currentTarget.textContent = on ? '🔊' : '🔇';
    });

    document.getElementById('btnFullscreen').addEventListener('click', () => {
      const el = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const fn = el.requestFullscreen || el.webkitRequestFullscreen;
        if (fn) Promise.resolve(fn.call(el)).catch(() => {});
      } else {
        const fn = document.exitFullscreen || document.webkitExitFullscreen;
        if (fn) Promise.resolve(fn.call(document)).catch(() => {});
      }
    });

    document.getElementById('selFillAI').addEventListener('change', () => {
      if (!gameStarted) crearSala(sala ? sala.transporte : null);
    });
  }

  bindEvents();
  crearSala();
})(typeof window !== 'undefined' ? window : globalThis);
