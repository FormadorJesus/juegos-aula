/**
 * arrakis_dune/js/main.js
 * ============================================================================
 * CONTROLADOR DE PIZARRA DIGITAL (HOST) PARA ARRAKIS: COLONOS DE DUNE
 * ============================================================================
 * Integrado con `../sala_movil/sdk.js` (sin P2P, HTTPS 443 / Local).
 * - Cada jugador ve sus recursos y cartas de Intriga en privado en su móvil.
 * - La construcción se selecciona en el móvil y se coloca tocando la pizarra.
 * - En la pizarra nunca se muestran las cartas ocultas, solo su cantidad y
 *   las cartas de desarrollo ya reveladas.
 */
(function (root) {
  'use strict';

  const C = root.DuneConst;
  const engine = new root.DuneEngine();
  const audio = new root.DuneAudio();

  const canvas = document.getElementById('boardCanvas');
  const renderer = new root.DuneRenderer(canvas);

  // Estado de Sala Móvil y partida
  let sala = null;
  let gameStarted = false;
  let buildMode = null; // null | 'route' | 'sietch' | 'ciudadela'
  let aiTimer = null;
  let isRollingAnim = false;
  let victoryShown = false;
  let simCount = 0;

  // Oferta comercial activa entre jugadores humanos
  // { id, fromId, targetId, offer, request }
  let pendingTrade = null;
  let tradeSeq = 0;
  // Avisos breves por jugador móvil (se limpian en el siguiente cambio de turno)
  let noticeByPlayer = new Map();

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findEnginePlayerByMobileId(mobileId) {
    return engine.players.find((pl) => pl.mobileId && pl.mobileId === mobileId) || null;
  }

  function clearNotice(pid) {
    noticeByPlayer.delete(pid);
  }

  function setNotice(pid, text) {
    noticeByPlayer.set(pid, text);
  }

  // ==================== GESTIÓN DE SALA MÓVIL ====================
  async function crearSala(forzarTransporte) {
    clearTimeout(aiTimer);
    aiTimer = null;
    gameStarted = false;
    buildMode = null;
    pendingTrade = null;
    victoryShown = false;
    noticeByPlayer.clear();

    if (sala) {
      await sala.cerrar(true);
      sala = null;
    }

    // Limpiar móviles simulados de la sala anterior
    document.getElementById('simGrid').innerHTML = '';
    simCount = 0;
    updateSimBadge();
    document.getElementById('simDrawer').classList.add('hidden');

    document.getElementById('gameScreen').classList.add('hidden');
    document.getElementById('lobbyScreen').classList.remove('hidden');
    document.getElementById('housesScoreboard').innerHTML = '';
    document.getElementById('hudTurnBadge').classList.add('hidden');
    document.getElementById('btnBackLobby').classList.add('hidden');

    const fillTarget = Number(document.getElementById('selFillAI').value) || 0;
    const minHumanos = fillTarget >= 2 ? 1 : 2;

    const opts = {
      juegoId: 'arrakis_dune',
      tituloJuego: 'Arrakis: Colonos de Dune',
      mandoUrl: './mando.html',
      minJugadores: minHumanos,
      maxJugadores: 4
    };
    if (forzarTransporte) opts.transporte = forzarTransporte;

    sala = await root.AulaMovil.crearHost(opts);
    document.getElementById('hudRoomBadge').textContent = `📱 SALA ${sala.codigoSala}`;
    document.getElementById('hudTargetBadge').textContent = `Meta: ${document.getElementById('selTargetVP').value} PV`;

    sala.montarLobby('#duneLobby', {
      onEmpezar: (jugadores) => empezarPartidaDesdeLobby(jugadores),
      onAbrirSimulador: (url) => abrirMovilSimulado(url)
    });

    sala.onAccion((jugador, accion) => manejarAccionMovil(jugador, accion));
  }

  // Género de los comandantes de cada Casa (alternando Hombre/Mujer por defecto)
  const houseGenders = ['m', 'f', 'm', 'f'];
  const mobileGenders = new Map();

  function renderCommandersGrid() {
    const grid = document.getElementById('duneCommandersGrid');
    if (!grid) return;
    grid.innerHTML = C.HOUSES.map((h, idx) => {
      const gen = houseGenders[idx] === 'f' ? 'f' : 'm';
      const title = C.getLeaderTitle ? C.getLeaderTitle(h.key, gen) : '';
      const imgUrl = C.getHousePortrait ? C.getHousePortrait(h.key, gen) : `./assets/houses/${h.key}.jpg`;
      return `
        <div class="dc-card" style="--house-color:${h.color}">
          <div class="dc-portrait-wrap">
            <img src="${imgUrl}" alt="${esc(h.shortName)}" class="dc-portrait" />
            <span class="dc-gen-badge ${gen}">${gen === 'f' ? '♀' : '♂'}</span>
          </div>
          <div class="dc-meta">
            <div class="dc-house">${esc(h.shortName)}</div>
            <div class="dc-role">${esc(title)}</div>
            <div class="dc-btns">
              <button type="button" class="dc-btn ${gen === 'm' ? 'active' : ''}" data-dc-idx="${idx}" data-dc-gen="m">♂ Hombre</button>
              <button type="button" class="dc-btn ${gen === 'f' ? 'active' : ''}" data-dc-idx="${idx}" data-dc-gen="f">♀ Mujer</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('button[data-dc-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.dcIdx);
        houseGenders[i] = btn.dataset.dcGen === 'f' ? 'f' : 'm';
        renderCommandersGrid();
      });
    });
  }

  function empezarPartidaDesdeLobby(jugadoresConectados) {
    const targetVP = Number(document.getElementById('selTargetVP').value) || 10;
    const fillTarget = Number(document.getElementById('selFillAI').value) || 0;

    const humanos = jugadoresConectados.slice(0, 4);
    const playersCfg = humanos.map((j, idx) => ({
      houseIdx: idx,
      isAI: false,
      mobileId: j.id,
      playerName: j.nombre,
      avatar: j.avatar,
      gender: mobileGenders.get(j.id) || houseGenders[idx] || 'm'
    }));

    if (fillTarget > playersCfg.length) {
      while (playersCfg.length < Math.min(4, fillTarget)) {
        const idx = playersCfg.length;
        playersCfg.push({
          houseIdx: idx,
          isAI: true,
          gender: houseGenders[idx] || 'm'
        });
      }
    }

    if (playersCfg.length < 2) {
      alert('Se necesitan al menos 2 Casas (conecta otro móvil o activa el relleno con Casas IA).');
      return;
    }

    if (sala) sala.bloquearSala(true);

    buildMode = null;
    pendingTrade = null;
    victoryShown = false;
    noticeByPlayer.clear();
    gameStarted = true;

    engine.initGame({ players: playersCfg, targetVP });

    document.getElementById('lobbyScreen').classList.add('hidden');
    document.getElementById('gameScreen').classList.remove('hidden');
    document.getElementById('hudTurnBadge').classList.remove('hidden');
    document.getElementById('btnBackLobby').classList.remove('hidden');
    document.getElementById('modalVictory').classList.add('hidden');

    renderer.resize();
    syncUI();
    syncAllMobiles();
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
    const isMyTurn = active && active.id === pl.id && engine.phase !== 'GAME_OVER';
    const pid = pl.id;

    const myTradeRatios = {};
    C.RESOURCE_IDS.forEach((rid) => {
      myTradeRatios[rid] = engine.getTradeRatio(pid, rid);
    });

    const unplayedIntriga = pl.intrigaCards
      .filter((c) => !c.played)
      .map((c) => {
        const def = C.INTRIGA_TYPES[c.type];
        return {
          uid: c.uid,
          type: c.type,
          title: c.title,
          icon: def ? def.icon : '📜',
          desc: def ? def.desc : '',
          playable: engine.canPlayIntrigaCard(pid, c),
          boughtThisTurn: c.boughtTurn === engine.turnNumber
        };
      });

    const canMain = isMyTurn && engine.phase === 'MAIN';
    const canBuild = {
      route: canMain && C.canAfford(pl.resources, C.COSTS.route) && engine.getValidRouteEdges(pid, null).length > 0,
      sietch: canMain && C.canAfford(pl.resources, C.COSTS.sietch) && engine.getValidSietchVertices(pid, false).length > 0,
      ciudadela: canMain && C.canAfford(pl.resources, C.COSTS.ciudadela) && engine.getValidCiudadelaVertices(pid).length > 0,
      intriga: canMain && engine.intrigaDeck.length > 0 && C.canAfford(pl.resources, C.COSTS.intriga)
    };

    const discReq = engine.getPendingDiscardFor(pid);

    const stealCandidates = (isMyTurn && engine.phase === 'STEAL')
      ? engine.stealCandidates.map((vid) => {
        const v = engine.players[vid];
        return { id: v.id, name: v.name, emblem: v.emblem, cards: C.totalCards(v.resources) };
      })
      : [];

    const otherHouses = engine.players
      .filter((o) => o.id !== pid)
      .map((o) => ({
        id: o.id,
        name: o.name,
        shortName: o.shortName,
        emblem: o.emblem,
        color: o.color,
        isAI: o.isAI,
        cardsCount: C.totalCards(o.resources)
      }));

    let incomingTrade = null;
    let outgoingTrade = null;
    if (pendingTrade) {
      const fromP = engine.players[pendingTrade.fromId];
      const targP = engine.players[pendingTrade.targetId];
      if (pendingTrade.targetId === pid && fromP) {
        incomingTrade = {
          id: pendingTrade.id,
          fromId: fromP.id,
          fromName: fromP.name,
          fromEmblem: fromP.emblem,
          offer: { ...pendingTrade.offer },
          request: { ...pendingTrade.request }
        };
      }
      if (pendingTrade.fromId === pid && targP) {
        outgoingTrade = {
          id: pendingTrade.id,
          targetId: targP.id,
          targetName: targP.name
        };
      }
    }

    let victoryInfo = null;
    if (engine.phase === 'GAME_OVER' && engine.winnerId !== null) {
      const win = engine.players[engine.winnerId];
      const ranking = engine.players
        .slice()
        .sort((a, b) => engine.getTotalVP(b.id) - engine.getTotalVP(a.id))
        .map((x) => ({
          id: x.id,
          name: x.name,
          emblem: x.emblem,
          vp: engine.getTotalVP(x.id)
        }));
      victoryInfo = {
        winnerId: win.id,
        winnerName: win.name,
        turnNumber: engine.turnNumber,
        ranking
      };
    }

    return {
      tipo: 'dune_state',
      myPlayerId: pid,
      house: {
        key: pl.houseKey || 'atreides',
        name: pl.houseName || pl.name,
        shortName: pl.houseShort || pl.shortName,
        playerName: pl.playerName || pl.shortName,
        gender: pl.gender || 'm',
        leaderTitle: pl.leaderTitle || '',
        emblem: pl.emblem,
        color: pl.color
      },
      isMyTurn,
      phase: engine.phase,
      turnNumber: engine.turnNumber,
      targetVP: engine.targetVP,
      dice: engine.dice.slice(),
      freeRoutesLeft: engine.freeRoutesLeft,
      activeHouseName: active ? active.name : '',
      activeHouseShort: active ? active.shortName : '',
      myVisibleVP: engine.getVisibleVP(pid),
      mySecretVP: engine.getSecretVP(pid),
      myTotalVP: engine.getTotalVP(pid),
      myResources: { ...pl.resources },
      myTradeRatios,
      myIntrigaCards: unplayedIntriga,
      myRevealedCount: engine.getRevealedIntrigaCards(pid).length,
      selectedBuild: isMyTurn ? buildMode : null,
      canBuild,
      intrigaDeckLeft: engine.intrigaDeck.length,
      myDiscardRequired: discReq ? discReq.count : 0,
      stealCandidates,
      otherHouses,
      incomingTrade,
      outgoingTrade,
      tradeNotice: noticeByPlayer.get(pid) || '',
      victoryInfo
    };
  }

  function syncAllMobiles() {
    if (!sala || !gameStarted) return;
    engine.players.forEach((pl) => {
      if (pl.isAI || !pl.mobileId) return;
      const vista = buildPrivateStateForPlayer(pl);
      sala.enviarVistaPrivada(pl.mobileId, vista).catch(() => {});
    });
  }

  // ==================== ACCIONES RECIBIDAS DESDE LOS MÓVILES ====================
  function manejarAccionMovil(jugador, accion) {
    if (!accion) return;
    if (accion.act === 'set_gender' && jugador && jugador.id) {
      const g = accion.gender === 'f' ? 'f' : 'm';
      mobileGenders.set(jugador.id, g);
      return;
    }
    if (!gameStarted || !engine.board) return;
    const pl = findEnginePlayerByMobileId(jugador.id);
    if (!pl) return;
    const pid = pl.id;
    const act = accion.act;

    // 1. Descarte simultáneo por Tormenta de Coriolis (puede hacerlo cualquier Casa afectada)
    if (act === 'submit_discard') {
      const res = engine.submitDiscard(pid, accion.discardMap || {});
      if (res.ok) {
        audio.playClick();
        clearNotice(pid);
        syncUI();
        syncAllMobiles();
        scheduleAI();
      } else {
        setNotice(pid, `⚠️ ${res.error}`);
        syncAllMobiles();
      }
      return;
    }

    // 2. Respuesta a una oferta comercial de otra Casa
    if (act === 'respond_trade') {
      if (!pendingTrade || pendingTrade.id !== accion.tradeId || pendingTrade.targetId !== pid) return;
      const fromP = engine.players[pendingTrade.fromId];
      if (accion.accept) {
        const res = engine.tradeWithPlayer(pid, pendingTrade.offer, pendingTrade.request);
        if (res.ok) {
          audio.playTrade();
          setNotice(fromP.id, `✅ ${pl.shortName} aceptó el pacto comercial.`);
          setNotice(pid, `✅ Pacto cerrado con ${fromP.shortName}.`);
        } else {
          setNotice(fromP.id, `⚠️ Pacto fallido: ${res.error}`);
          setNotice(pid, `⚠️ ${res.error}`);
        }
      } else {
        setNotice(fromP.id, `❌ ${pl.shortName} rechazó tu oferta.`);
        setNotice(pid, 'Oferta rechazada.');
      }
      pendingTrade = null;
      syncUI();
      syncAllMobiles();
      return;
    }

    // El resto de acciones requieren que sea el turno de esta Casa
    if (engine.currentPlayerIndex !== pid) return;
    clearNotice(pid);

    if (act === 'roll_dice') {
      triggerDiceRoll();
      return;
    }

    if (act === 'select_build') {
      if (engine.phase !== 'MAIN') return;
      const mode = accion.mode || null;
      if (mode === null) {
        buildMode = null;
      } else if (mode === 'route' && C.canAfford(pl.resources, C.COSTS.route) && engine.getValidRouteEdges(pid, null).length > 0) {
        buildMode = 'route';
      } else if (mode === 'sietch' && C.canAfford(pl.resources, C.COSTS.sietch) && engine.getValidSietchVertices(pid, false).length > 0) {
        buildMode = 'sietch';
      } else if (mode === 'ciudadela' && C.canAfford(pl.resources, C.COSTS.ciudadela) && engine.getValidCiudadelaVertices(pid).length > 0) {
        buildMode = 'ciudadela';
      } else {
        setNotice(pid, '⚠️ No tienes recursos o emplazamientos válidos para esa construcción.');
      }
      audio.playClick();
      syncUI();
      syncAllMobiles();
      return;
    }

    if (act === 'buy_intriga') {
      buildMode = null;
      const res = engine.buyIntriga();
      if (res.ok) {
        audio.playIntriga();
        const def = C.INTRIGA_TYPES[res.card.type];
        setNotice(pid, `📜 Recibiste en secreto: ${def ? def.icon : ''} ${res.card.title}`);
        syncUI();
        syncAllMobiles();
      } else {
        setNotice(pid, `⚠️ ${res.error}`);
        syncAllMobiles();
      }
      return;
    }

    if (act === 'play_intriga') {
      buildMode = null;
      const res = engine.playIntriga(Number(accion.uid), accion.payload || {});
      if (res.ok) {
        audio.playIntriga();
        syncUI();
        syncAllMobiles();
      } else {
        setNotice(pid, `⚠️ ${res.error}`);
        syncAllMobiles();
      }
      return;
    }

    if (act === 'bank_trade') {
      const res = engine.tradeWithBank(accion.giveRes, accion.getRes);
      if (res.ok) {
        audio.playTrade();
        setNotice(pid, '✅ Intercambio con la Cofradía completado.');
        syncUI();
        syncAllMobiles();
      } else {
        setNotice(pid, `⚠️ ${res.error}`);
        syncAllMobiles();
      }
      return;
    }

    if (act === 'propose_trade') {
      if (engine.phase !== 'MAIN') return;
      const target = engine.players[Number(accion.targetId)];
      if (!target || target.id === pid) return;

      if (target.isAI) {
        const verdict = root.DuneAI.evaluateHumanTrade(engine, target.id, accion.offer || {}, accion.request || {});
        if (!verdict.accept) {
          setNotice(pid, `❌ ${target.shortName}: "${verdict.reason}"`);
          syncAllMobiles();
          return;
        }
        const res = engine.tradeWithPlayer(target.id, accion.offer || {}, accion.request || {});
        if (res.ok) {
          audio.playTrade();
          setNotice(pid, `✅ ${target.shortName} aceptó el pacto.`);
        } else {
          setNotice(pid, `⚠️ ${res.error}`);
        }
        syncUI();
        syncAllMobiles();
      } else {
        tradeSeq++;
        pendingTrade = {
          id: `tr_${tradeSeq}`,
          fromId: pid,
          targetId: target.id,
          offer: accion.offer || C.emptyHand(),
          request: accion.request || C.emptyHand()
        };
        audio.playClick();
        syncUI();
        syncAllMobiles();
      }
      return;
    }

    if (act === 'cancel_trade') {
      pendingTrade = null;
      syncUI();
      syncAllMobiles();
      return;
    }

    if (act === 'steal_from') {
      const res = engine.stealFrom(Number(accion.victimId));
      if (res.ok) {
        audio.playTrade();
        document.getElementById('modalSteal').classList.add('hidden');
        syncUI();
        syncAllMobiles();
      }
      return;
    }

    if (act === 'end_turn') {
      buildMode = null;
      pendingTrade = null;
      noticeByPlayer.clear();
      const res = engine.endTurn();
      if (res.ok) {
        audio.playClick();
        syncUI();
        syncAllMobiles();
        scheduleAI();
      }
    }
  }

  // ==================== OBJETIVOS INTERACTIVOS DEL TABLERO ====================
  function getInteractiveTargets() {
    if (!gameStarted || !engine.board || engine.phase === 'GAME_OVER') {
      return { vertices: [], edges: [], hexes: [] };
    }
    const p = engine.currentPlayer();
    if (!p || p.isAI) return { vertices: [], edges: [], hexes: [] };
    const pid = p.id;

    if (engine.phase === 'SETUP_SIETCH') {
      return { vertices: engine.getValidSietchVertices(pid, true), edges: [], hexes: [] };
    }
    if (engine.phase === 'SETUP_ROUTE') {
      return { vertices: [], edges: engine.getValidRouteEdges(pid, engine.lastPlacedSietchVertexId), hexes: [] };
    }
    if (engine.phase === 'MOVE_WORM') {
      return { vertices: [], edges: [], hexes: engine.getValidWormHexes() };
    }
    if (engine.phase === 'ROAD_BUILDING') {
      return { vertices: [], edges: engine.getValidRouteEdges(pid, null), hexes: [] };
    }
    if (engine.phase === 'MAIN' && buildMode) {
      if (buildMode === 'route') return { vertices: [], edges: engine.getValidRouteEdges(pid, null), hexes: [] };
      if (buildMode === 'sietch') return { vertices: engine.getValidSietchVertices(pid, false), edges: [], hexes: [] };
      if (buildMode === 'ciudadela') return { vertices: engine.getValidCiudadelaVertices(pid), edges: [], hexes: [] };
    }
    return { vertices: [], edges: [], hexes: [] };
  }

  // ==================== SINCRONIZACIÓN DE LA PIZARRA (100 % PRIVADA) ====================
  function summarizeRevealedCards(pl) {
    const rev = engine.getRevealedIntrigaCards(pl.id);
    if (rev.length === 0) return '<span class="rev-none">Sin cartas reveladas</span>';
    const counts = {};
    rev.forEach((c) => {
      counts[c.type] = (counts[c.type] || 0) + 1;
    });
    const labels = {
      fedaykin: '⚔️ Fedaykin',
      rutas: '🛤️ Rutas',
      hallazgo: '✨ Hallazgo',
      monopolio: '⚖️ Monopolio',
      vp: '👑 Legado +1'
    };
    return Object.keys(counts).map((t) => {
      const q = counts[t];
      return `<span class="rev-chip">${labels[t] || t}${q > 1 ? ` ×${q}` : ''}</span>`;
    }).join('');
  }

  function syncUI() {
    if (!gameStarted || !engine.board || engine.players.length === 0) return;

    const p = engine.currentPlayer();
    const isHumanTurn = !p.isAI;

    // 1. HUD superior
    document.getElementById('hudTurnBadge').textContent = `Turno ${engine.turnNumber}`;
    document.getElementById('hudTargetBadge').textContent = `Meta: ${engine.targetVP} PV`;

    // Marcadores de Casas: SOLO PV visibles (total al terminar), Nº de recursos y Nº de desarrollo ocultas
    const sb = document.getElementById('housesScoreboard');
    sb.innerHTML = engine.players.map((pl) => {
      const active = pl.id === engine.currentPlayerIndex && engine.phase !== 'GAME_OVER';
      const vpShow = engine.phase === 'GAME_OVER' ? engine.getTotalVP(pl.id) : engine.getVisibleVP(pl.id);
      const resCount = C.totalCards(pl.resources);
      const devHidden = engine.getHiddenIntrigaCount(pl.id);
      const trophies = [];
      if (engine.longestRoadOwner === pl.id) trophies.push('<span title="Ruta Imperial más Larga (+2 PV)">🛤️</span>');
      if (engine.largestArmyOwner === pl.id) trophies.push('<span title="Ejército Fedaykin (+2 PV)">⚔️</span>');
      const crestUrl = C.getHousePortrait
        ? C.getHousePortrait(pl.houseKey || 'atreides', pl.gender)
        : `./assets/houses/${pl.houseKey || 'atreides'}.jpg`;
      const genSym = pl.gender === 'f' ? '♀' : '♂';
      return `
        <div class="house-pill ${active ? 'active' : ''}" style="--house-color:${pl.color}">
          <div class="hp-emblem"><img src="${crestUrl}" alt="${esc(pl.shortName)}" class="house-crest-img" /></div>
          <div class="hp-info">
            <div class="hp-name">
              ${esc(pl.shortName)}
              ${pl.leaderTitle ? `<span class="hp-role-tag">${genSym} ${esc(pl.leaderTitle)}</span>` : ''}
              ${pl.isAI ? '<span class="hp-ai-tag">IA</span>' : ''}
            </div>
            <div class="hp-stats">
              <span class="hp-vp">${vpShow} PV</span>
              <span title="Cartas de recurso (ocultas en su móvil)">🃏${resCount}</span>
              <span title="Cartas de desarrollo ocultas en su móvil">📜${devHidden}</span>
              <span class="hp-trophies">${trophies.join('')}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // 2. Banner de fase sobre el tablero
    const banner = document.getElementById('phaseBanner');
    const cancelBtn = document.getElementById('btnCancelMode');
    cancelBtn.classList.toggle('hidden', !buildMode);

    let phaseLabel = '';
    if (engine.phase === 'SETUP_SIETCH') {
      const roundTxt = engine.setupStep < engine.players.length ? '1.er Sietch' : '2.º Sietch';
      phaseLabel = `${p.emblem} ${p.name}: Toca un nodo brillante en la pizarra para fundar tu ${roundTxt}`;
    } else if (engine.phase === 'SETUP_ROUTE') {
      phaseLabel = `${p.emblem} ${p.name}: Toca una arista adyacente en la pizarra para abrir tu Ruta inicial`;
    } else if (engine.phase === 'PRE_ROLL') {
      phaseLabel = p.isAI
        ? `${p.emblem} ${p.name} (IA) se prepara para lanzar los dados...`
        : `${p.emblem} ${p.name}: Lanza los 2 dados (desde tu móvil o la pizarra)`;
    } else if (engine.phase === 'DISCARD') {
      const names = engine.pendingDiscards.map((d) => `${engine.players[d.playerId].shortName} (${d.count})`).join(', ');
      phaseLabel = `🌪️ ¡Tormenta de Coriolis (7)! Descartando en privado desde el móvil: ${names}`;
    } else if (engine.phase === 'MOVE_WORM') {
      phaseLabel = p.isAI
        ? `🪱 ${p.name} (IA) dirige a Shai-Hulud...`
        : `🪱 ${p.name}: Toca otro hexágono en la pizarra para invocar a Shai-Hulud`;
    } else if (engine.phase === 'STEAL') {
      phaseLabel = `🗡️ ${p.name}: Elige en tu móvil o en la pizarra a qué Casa rival asaltar`;
    } else if (engine.phase === 'ROAD_BUILDING') {
      phaseLabel = `🛤️ Rutas del Desierto: ${p.shortName} coloca ${engine.freeRoutesLeft} ruta(s) gratis en la pizarra`;
    } else if (engine.phase === 'MAIN') {
      if (buildMode === 'route') phaseLabel = `🏗️ ${p.shortName} eligió RUTA en su móvil — toca una arista iluminada en la pizarra`;
      else if (buildMode === 'sietch') phaseLabel = `🏗️ ${p.shortName} eligió SIETCH en su móvil — toca un nodo iluminado en la pizarra`;
      else if (buildMode === 'ciudadela') phaseLabel = `🏗️ ${p.shortName} eligió CIUDADELA en su móvil — toca uno de sus Sietches en la pizarra`;
      else phaseLabel = p.isAI
        ? `${p.emblem} ${p.name} (IA) está ejecutando su turno...`
        : `📱 Turno de ${p.name}: elige construcción, Intriga o comercio en su móvil`;
    } else if (engine.phase === 'GAME_OVER') {
      const win = engine.players[engine.winnerId];
      phaseLabel = `👑 ¡${win.name} conquista Arrakis con ${engine.getTotalVP(win.id)} PV!`;
    }
    banner.textContent = phaseLabel;

    // 3. Tarjeta de Casa Activa, Callout Móvil y Dados 2d6
    const emblemEl = document.getElementById('activeEmblem');
    const activePortrait = C.getHousePortrait
      ? C.getHousePortrait(p.houseKey || 'atreides', p.gender)
      : `./assets/houses/${p.houseKey || 'atreides'}.jpg`;
    const activeSym = p.gender === 'f' ? '♀' : '♂';
    emblemEl.innerHTML = `<img src="${activePortrait}" alt="${esc(p.shortName)}" class="house-crest-img" />`;
    emblemEl.style.background = '#140c07';
    emblemEl.style.borderColor = p.color;
    document.getElementById('activeHouseName').textContent = p.name + (p.isAI ? ' (IA)' : '');
    document.getElementById('activePhaseTag').textContent = `${p.leaderTitle ? `${activeSym} ${p.leaderTitle} · ` : ''}${getShortPhaseName()}`;

    const d1El = document.getElementById('die1');
    const d2El = document.getElementById('die2');
    const sumEl = document.getElementById('diceSum');
    d1El.textContent = engine.dice[0];
    d2El.textContent = engine.dice[1];
    const sum = engine.dice[0] + engine.dice[1];
    sumEl.textContent = sum;
    sumEl.classList.toggle('hot', sum === 6 || sum === 7 || sum === 8);

    const callout = document.getElementById('mobileActionCallout');
    callout.className = 'mobile-callout';
    if (engine.phase === 'DISCARD') {
      callout.classList.add('storm');
      callout.textContent = '🌪️ Descarte privado activo en los móviles con >7 cartas.';
    } else if (buildMode) {
      callout.classList.add('build-ready');
      const bLabel = buildMode === 'route' ? '🛤️ Ruta' : (buildMode === 'sietch' ? '⛺ Sietch' : '🏰 Ciudadela');
      callout.textContent = `✨ Seleccionado en el móvil: ${bLabel}. Toca en la pizarra dónde colocarlo.`;
    } else if (pendingTrade) {
      const f = engine.players[pendingTrade.fromId];
      const t = engine.players[pendingTrade.targetId];
      callout.textContent = `🤝 ${f.shortName} envió un pacto privado al móvil de ${t.shortName}...`;
    } else if (p.isAI) {
      callout.textContent = `🤖 Turno automático de ${p.name}...`;
    } else if (engine.phase === 'MAIN') {
      callout.textContent = `📱 ${p.shortName} consulta sus cartas y selecciona construcciones desde su móvil.`;
    } else if (engine.phase === 'SETUP_SIETCH' || engine.phase === 'SETUP_ROUTE') {
      callout.textContent = `👆 Toca directamente en el tablero de la pizarra para desplegar.`;
    } else if (engine.phase === 'MOVE_WORM') {
      callout.textContent = `🪱 Toca en la pizarra el nuevo hexágono de Shai-Hulud.`;
    } else {
      callout.textContent = `📱 ${p.shortName} puede lanzar los dados desde su móvil o desde la pizarra.`;
    }

    const btnRoll = document.getElementById('btnRollDice');
    const btnEnd = document.getElementById('btnEndTurn');
    const canRoll = isHumanTurn && engine.phase === 'PRE_ROLL' && !isRollingAnim;
    const canEnd = isHumanTurn && engine.phase === 'MAIN';
    btnRoll.classList.toggle('hidden', engine.phase === 'MAIN');
    btnEnd.classList.toggle('hidden', engine.phase !== 'MAIN');
    btnRoll.disabled = !canRoll;
    btnEnd.disabled = !canEnd;

    // 4. Recuento Público de Cartas por Casa (CERO CARTAS OCULTAS REVELADAS)
    document.getElementById('deckCountBadge').textContent = `${engine.intrigaDeck.length} en mazo`;
    const pubList = document.getElementById('publicHandsList');
    pubList.innerHTML = engine.players.map((pl) => {
      const active = pl.id === engine.currentPlayerIndex && engine.phase !== 'GAME_OVER';
      const resCount = C.totalCards(pl.resources);
      const devHidden = engine.getHiddenIntrigaCount(pl.id);
      return `
        <div class="pub-house-row ${active ? 'active' : ''}" style="--hcol:${pl.color}">
          <div class="pub-house-top">
            <div class="pub-house-name"><img src="./assets/houses/${pl.houseKey || 'atreides'}.jpg" alt="" class="pub-crest-mini" /> ${esc(pl.name)}</div>
            <div class="pub-counts">
              <span class="cnt-chip" title="Total de cartas de recurso">🃏 ${resCount}</span>
              <span class="cnt-chip dev" title="Cartas de desarrollo ocultas">📜 ${devHidden} oculta${devHidden === 1 ? '' : 's'}</span>
            </div>
          </div>
          <div class="pub-revealed-row">
            ${summarizeRevealedCards(pl)}
          </div>
        </div>
      `;
    }).join('');

    // 5. Crónica de Arrakis
    const logEl = document.getElementById('eventLog');
    logEl.innerHTML = engine.logs.slice(0, 24).map((it) => `<div class="log-entry">${esc(it.text)}</div>`).join('');

    // 6. Modales de respaldo (robo de Shai-Hulud y victoria)
    if (engine.phase === 'STEAL' && isHumanTurn) {
      openStealModal();
    } else {
      document.getElementById('modalSteal').classList.add('hidden');
    }

    if (engine.phase === 'GAME_OVER' && !victoryShown) {
      victoryShown = true;
      audio.playVictory();
      openVictoryModal();
    }
  }

  function getShortPhaseName() {
    switch (engine.phase) {
      case 'SETUP_SIETCH': return 'Fundar Sietch inicial';
      case 'SETUP_ROUTE': return 'Abrir Ruta inicial';
      case 'PRE_ROLL': return 'Esperando tirada 2d6';
      case 'DISCARD': return 'Tormenta: Descarte en móvil';
      case 'MOVE_WORM': return 'Mover a Shai-Hulud';
      case 'STEAL': return 'Elegir rival a asaltar';
      case 'ROAD_BUILDING': return 'Rutas del Desierto';
      case 'MAIN': return 'Construcción (Móvil → Pizarra)';
      case 'GAME_OVER': return 'Fin de la Campaña';
      default: return '';
    }
  }

  // ==================== TIRADA ANIMADA DE DADOS ====================
  function triggerDiceRoll() {
    if (engine.phase !== 'PRE_ROLL' || isRollingAnim) return;
    isRollingAnim = true;
    audio.playDice();

    const d1El = document.getElementById('die1');
    const d2El = document.getElementById('die2');
    d1El.classList.add('rolling');
    d2El.classList.add('rolling');

    let ticks = 0;
    const iv = setInterval(() => {
      d1El.textContent = 1 + Math.floor(Math.random() * 6);
      d2El.textContent = 1 + Math.floor(Math.random() * 6);
      ticks++;
      if (ticks >= 7) {
        clearInterval(iv);
        d1El.classList.remove('rolling');
        d2El.classList.remove('rolling');
        isRollingAnim = false;

        const res = engine.rollDice();
        if (res.ok) {
          if (res.sum === 7) {
            audio.playWorm();
          } else if (engine.lastProductionEvents.length > 0) {
            audio.playHarvest();
            renderer.triggerProductionPopups(engine.board, engine.lastProductionEvents, res.sum);
          } else {
            renderer.triggerProductionPopups(engine.board, [], res.sum);
          }
        }
        syncUI();
        syncAllMobiles();
        scheduleAI();
      }
    }, 45);
  }

  // ==================== BUCLE DE TURNOS DE IA ====================
  function scheduleAI() {
    clearTimeout(aiTimer);
    if (!gameStarted || engine.phase === 'GAME_OVER') return;

    const needsAIDiscard = engine.phase === 'DISCARD' &&
      engine.pendingDiscards.some((d) => engine.players[d.playerId] && engine.players[d.playerId].isAI);

    const p = engine.currentPlayer();
    if (!needsAIDiscard && (!p || !p.isAI)) return;

    aiTimer = setTimeout(() => {
      const action = root.DuneAI.stepAI(engine);
      if (action === 'build') {
        audio.playBuild();
        if (engine.lastProductionEvents.length > 0) {
          renderer.triggerProductionPopups(engine.board, engine.lastProductionEvents, null);
        }
      } else if (action === 'roll') {
        audio.playDice();
        const sum = engine.dice[0] + engine.dice[1];
        renderer.triggerProductionPopups(engine.board, engine.lastProductionEvents, sum);
        if (engine.lastProductionEvents.length > 0) audio.playHarvest();
      } else if (action === 'worm_roll' || action === 'worm') {
        audio.playWorm();
      } else if (action === 'trade') {
        audio.playTrade();
      } else if (action === 'intriga') {
        audio.playIntriga();
      }
      syncUI();
      syncAllMobiles();
      if (action !== 'wait_human' && action !== 'done') {
        scheduleAI();
      }
    }, 520);
  }

  // ==================== COLOCACIÓN TÁCTIL EN LA PIZARRA DIGITAL ====================
  canvas.addEventListener('pointermove', (ev) => {
    if (!gameStarted) return;
    const interactive = getInteractiveTargets();
    const hit = renderer.hitTest(ev.clientX, ev.clientY, engine.board, interactive);
    renderer.hoverTarget = hit;
    canvas.classList.toggle('pointer', Boolean(hit));
  });

  canvas.addEventListener('pointerleave', () => {
    renderer.hoverTarget = null;
    canvas.classList.remove('pointer');
  });

  canvas.addEventListener('pointerdown', (ev) => {
    if (!gameStarted) return;
    const interactive = getInteractiveTargets();
    const hit = renderer.hitTest(ev.clientX, ev.clientY, engine.board, interactive);
    if (!hit) return;

    const pid = engine.currentPlayerIndex;
    let changed = false;

    if (hit.kind === 'vertex') {
      if (engine.phase === 'SETUP_SIETCH') {
        const res = engine.placeSetupSietch(hit.id);
        if (res.ok) {
          audio.playBuild();
          if (engine.lastProductionEvents.length > 0) {
            renderer.triggerProductionPopups(engine.board, engine.lastProductionEvents, null);
          }
          changed = true;
        }
      } else if (engine.phase === 'MAIN' && buildMode === 'sietch') {
        const res = engine.buildSietch(hit.id);
        if (res.ok) {
          audio.playBuild();
          buildMode = null;
          setNotice(pid, '⛺ ¡Sietch construido en la pizarra (+1 PV)!');
          changed = true;
        }
      } else if (engine.phase === 'MAIN' && buildMode === 'ciudadela') {
        const res = engine.buildCiudadela(hit.id);
        if (res.ok) {
          audio.playBuild();
          buildMode = null;
          setNotice(pid, '🏰 ¡Ciudadela fortificada en la pizarra (+2 PV, ×2)!');
          changed = true;
        }
      }
    } else if (hit.kind === 'edge') {
      if (engine.phase === 'SETUP_ROUTE') {
        const res = engine.placeSetupRoute(hit.id);
        if (res.ok) {
          audio.playBuild();
          changed = true;
        }
      } else if (engine.phase === 'ROAD_BUILDING' || (engine.phase === 'MAIN' && buildMode === 'route')) {
        const res = engine.buildRoute(hit.id);
        if (res.ok) {
          audio.playBuild();
          if (engine.phase === 'MAIN') {
            buildMode = null;
            setNotice(pid, '🛤️ ¡Ruta de Caravana colocada en la pizarra!');
          }
          changed = true;
        }
      }
    } else if (hit.kind === 'hex' && engine.phase === 'MOVE_WORM') {
      const res = engine.moveWorm(hit.id);
      if (res.ok) {
        audio.playWorm();
        changed = true;
      }
    }

    if (changed) {
      syncUI();
      syncAllMobiles();
      scheduleAI();
    }
  });

  // ==================== CONTROLES DE LA PIZARRA ====================
  document.getElementById('btnRollDice').addEventListener('click', triggerDiceRoll);

  document.getElementById('btnEndTurn').addEventListener('click', () => {
    buildMode = null;
    pendingTrade = null;
    noticeByPlayer.clear();
    const res = engine.endTurn();
    if (res.ok) {
      audio.playClick();
      syncUI();
      syncAllMobiles();
      scheduleAI();
    }
  });

  document.getElementById('btnCancelMode').addEventListener('click', () => {
    buildMode = null;
    audio.playClick();
    syncUI();
    syncAllMobiles();
  });

  // Modal de robo (respaldo en pizarra, también disponible en móvil)
  function openStealModal() {
    const modal = document.getElementById('modalSteal');
    const list = document.getElementById('stealChoices');
    list.innerHTML = engine.stealCandidates.map((vid) => {
      const v = engine.players[vid];
      return `
        <button type="button" class="choice-btn" data-steal-id="${vid}">
          <span>${v.emblem} ${esc(v.name)}</span>
          <span>🃏 ${C.totalCards(v.resources)} cartas</span>
        </button>
      `;
    }).join('');
    modal.classList.remove('hidden');
  }

  document.getElementById('stealChoices').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-steal-id]');
    if (!btn) return;
    const res = engine.stealFrom(Number(btn.dataset.stealId));
    if (res.ok) {
      audio.playTrade();
      document.getElementById('modalSteal').classList.add('hidden');
      syncUI();
      syncAllMobiles();
    }
  });

  // ==================== BOTONES DE LOBBY Y SIMULADOR ====================
  document.getElementById('btnRoomHttps').addEventListener('click', () => crearSala());
  document.getElementById('btnRoomLocal').addEventListener('click', () => crearSala('local'));
  document.getElementById('btnAddSimLobby').addEventListener('click', () => abrirMovilSimulado());
  document.getElementById('btnAddSimDrawer').addEventListener('click', () => abrirMovilSimulado());
  document.getElementById('btnCloseSimDrawer').addEventListener('click', () => {
    document.getElementById('simDrawer').classList.add('hidden');
  });

  document.getElementById('btnToggleSim').addEventListener('click', () => {
    const drawer = document.getElementById('simDrawer');
    const grid = document.getElementById('simGrid');
    if (drawer.classList.contains('hidden')) {
      drawer.classList.remove('hidden');
      if (grid.children.length === 0) abrirMovilSimulado();
    } else {
      drawer.classList.add('hidden');
    }
  });

  document.getElementById('selFillAI').addEventListener('change', () => {
    if (!gameStarted && sala) {
      const t = sala.transporte === 'local' ? 'local' : undefined;
      crearSala(t);
    }
  });

  document.getElementById('selTargetVP').addEventListener('change', () => {
    document.getElementById('hudTargetBadge').textContent = `Meta: ${document.getElementById('selTargetVP').value} PV`;
  });

  document.getElementById('btnBackLobby').addEventListener('click', () => {
    const t = sala && sala.transporte === 'local' ? 'local' : undefined;
    crearSala(t);
  });

  // ==================== MODAL: ESTADÍSTICAS 2D6 ====================
  function openStatsModal() {
    const total = engine.rollHistory.length;
    document.getElementById('statTotalRolls').textContent = total;
    document.getElementById('statSevens').textContent = engine.rollCounts[7] || 0;
    if (total > 0) {
      const sumAll = engine.rollHistory.reduce((a, b) => a + b, 0);
      document.getElementById('statMeanRoll').textContent = (sumAll / total).toFixed(2);
    } else {
      document.getElementById('statMeanRoll').textContent = '—';
    }

    const maxPct = Math.max(
      18,
      ...Object.keys(engine.rollCounts).map((k) => total > 0 ? (engine.rollCounts[k] / total) * 100 : 0)
    );

    const chart = document.getElementById('probChart');
    let html = '';
    for (let s = 2; s <= 12; s++) {
      const cnt = engine.rollCounts[s] || 0;
      const obsPct = total > 0 ? (cnt / total) * 100 : 0;
      const theoPct = (C.DICE_PIPS[s] / 36) * 100;
      const obsH = Math.round((obsPct / maxPct) * 100);
      const theoH = Math.round((theoPct / maxPct) * 100);
      const hot = s === 6 || s === 7 || s === 8;
      html += `
        <div class="prob-col" title="Suma ${s}: ${cnt} veces (${obsPct.toFixed(1)}%) · Teórica ${C.DICE_PIPS[s]}/36 (${theoPct.toFixed(1)}%)">
          <div class="prob-bars">
            <div class="bar-obs" style="height:${obsH}%"></div>
            <div class="bar-theo" style="height:${theoH}%"></div>
          </div>
          <span class="prob-num ${hot ? 'hot' : ''}">${s}</span>
          <span class="prob-cnt">${cnt}</span>
        </div>
      `;
    }
    chart.innerHTML = html;
    document.getElementById('modalStats').classList.remove('hidden');
  }

  document.getElementById('btnStats').addEventListener('click', openStatsModal);
  document.getElementById('btnCloseStats').addEventListener('click', () => {
    document.getElementById('modalStats').classList.add('hidden');
  });

  // ==================== MODAL: GUÍA Y VICTORIA ====================
  document.getElementById('btnGuide').addEventListener('click', () => {
    document.getElementById('modalGuide').classList.remove('hidden');
  });
  document.getElementById('btnCloseGuide').addEventListener('click', () => {
    document.getElementById('modalGuide').classList.add('hidden');
  });

  function openVictoryModal() {
    const winner = engine.players[engine.winnerId];
    document.getElementById('victorySubtitle').textContent =
      `${winner.emblem} ${winner.name} domina la Especia y el trono de Arrakis con ${engine.getTotalVP(winner.id)} PV en ${engine.turnNumber} turnos.`;

    const sorted = engine.players.slice().sort((a, b) => engine.getTotalVP(b.id) - engine.getTotalVP(a.id));
    document.getElementById('victoryBreakdown').innerHTML = sorted.map((pl) => {
      const vp = engine.getTotalVP(pl.id);
      const extras = [];
      if (engine.longestRoadOwner === pl.id) extras.push('🛤️ Ruta +2');
      if (engine.largestArmyOwner === pl.id) extras.push('⚔️ Fedaykin +2');
      const sec = engine.getSecretVP(pl.id);
      if (sec > 0) extras.push(`👑 Legado +${sec}`);
      return `
        <div class="vb-row ${pl.id === winner.id ? 'winner' : ''}">
          <span>${pl.emblem} <strong>${esc(pl.name)}</strong> · ⛺${pl.builtSietches} 🏰${pl.builtCiudadelas} ${extras.join(' ')}</span>
          <strong style="color:#fde047">${vp} PV</strong>
        </div>
      `;
    }).join('');
    document.getElementById('modalVictory').classList.remove('hidden');
  }

  document.getElementById('btnVictoryLobby').addEventListener('click', () => {
    document.getElementById('modalVictory').classList.add('hidden');
    const t = sala && sala.transporte === 'local' ? 'local' : undefined;
    crearSala(t);
  });
  document.getElementById('btnVictoryStats').addEventListener('click', openStatsModal);

  // ==================== SONIDO Y PANTALLA COMPLETA ====================
  document.getElementById('btnSound').addEventListener('click', (ev) => {
    const on = audio.toggle();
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

  // ==================== BUCLE DE RENDERIZADO E INICIO ====================
  window.addEventListener('resize', () => {
    if (gameStarted) renderer.resize();
  });

  function loop(nowMs) {
    if (gameStarted && engine.board) {
      renderer.draw(engine, getInteractiveTargets(), nowMs);
    }
    requestAnimationFrame(loop);
  }

  async function init() {
    renderCommandersGrid();
    await root.AulaMovil.listo();
    requestAnimationFrame(loop);
    await crearSala();
  }

  init();
})(typeof window !== 'undefined' ? window : globalThis);
