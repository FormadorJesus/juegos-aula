/**
 * arrakis_dune/js/main.js
 * Controlador principal de interfaz, eventos táctiles/ratón, modales,
 * estadísticas 2d6 en vivo y bucle de turnos de IA para Arrakis: Colonos de Dune.
 */
(function (root) {
  'use strict';

  const C = root.DuneConst;
  const engine = new root.DuneEngine();
  const audio = new root.DuneAudio();

  const canvas = document.getElementById('boardCanvas');
  const renderer = new root.DuneRenderer(canvas);

  // Estado local de interfaz
  let buildMode = null; // null | 'route' | 'sietch' | 'ciudadela'
  let aiTimer = null;
  let isRollingAnim = false;
  let victoryShown = false;

  // Configuración del modal de Nueva Partida
  let setupModes = ['human', 'ai', 'ai', 'off']; // Atreides Humano, Harkonnen IA, Fremen IA, Corrino Inactivo
  let setupTargetVP = 10;

  // Estado temporal de Comercio
  let tradeTab = 'bank';
  let bankGive = 'especia';
  let bankGet = 'agua';
  let p2pPartnerId = 1;
  let p2pOffer = C.emptyHand();
  let p2pRequest = C.emptyHand();

  // Estado temporal de Descarte (7)
  let discardSelection = C.emptyHand();

  // Estado temporal de elección de Intriga (Hallazgo / Monopolio)
  let pendingIntrigaCard = null;
  let intrigaPickList = [];

  // ==================== INICIALIZACIÓN ====================
  function startNewGameFromSetup() {
    clearTimeout(aiTimer);
    aiTimer = null;
    buildMode = null;
    victoryShown = false;

    const playersCfg = [];
    setupModes.forEach((mode, idx) => {
      if (mode !== 'off') {
        playersCfg.push({ houseIdx: idx, isAI: mode === 'ai' });
      }
    });
    if (playersCfg.length < 2) {
      playersCfg.push({ houseIdx: 0, isAI: false }, { houseIdx: 1, isAI: true });
    }

    engine.initGame({ players: playersCfg, targetVP: setupTargetVP });
    hideAllModals();
    syncUI();
    scheduleAI();
  }

  function hideAllModals() {
    ['modalSetup', 'modalTrade', 'modalDiscard', 'modalSteal', 'modalIntrigaChoice', 'modalStats', 'modalGuide', 'modalVictory']
      .forEach((id) => document.getElementById(id).classList.add('hidden'));
  }

  // ==================== OBJETIVOS INTERACTIVOS DEL TABLERO ====================
  function getInteractiveTargets() {
    if (!engine.board || engine.phase === 'GAME_OVER') return { vertices: [], edges: [], hexes: [] };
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

  // ==================== SINCRONIZACIÓN COMPLETA DEL HUD Y PANEL ====================
  function syncUI() {
    if (!engine.board || engine.players.length === 0) return;

    const p = engine.currentPlayer();
    const isHumanTurn = !p.isAI;

    // 1. HUD superior
    document.getElementById('hudTurnBadge').textContent = `Turno ${engine.turnNumber}`;
    document.getElementById('hudTargetBadge').textContent = `Meta: ${engine.targetVP} PV`;

    // Marcadores de Casas
    const sb = document.getElementById('housesScoreboard');
    sb.innerHTML = engine.players.map((pl) => {
      const active = pl.id === engine.currentPlayerIndex && engine.phase !== 'GAME_OVER';
      const vpShow = (!pl.isAI && active) || engine.phase === 'GAME_OVER'
        ? engine.getTotalVP(pl.id)
        : engine.getVisibleVP(pl.id);
      const cards = C.totalCards(pl.resources);
      const trophies = [];
      if (engine.longestRoadOwner === pl.id) trophies.push('<span title="Ruta Imperial más Larga (+2 PV)">🛤️</span>');
      if (engine.largestArmyOwner === pl.id) trophies.push('<span title="Ejército Fedaykin (+2 PV)">⚔️</span>');
      return `
        <div class="house-pill ${active ? 'active' : ''}" style="--house-color:${pl.color}">
          <div class="hp-emblem">${pl.emblem}</div>
          <div class="hp-info">
            <div class="hp-name">
              ${pl.shortName}
              ${pl.isAI ? '<span class="hp-ai-tag">IA</span>' : ''}
            </div>
            <div class="hp-stats">
              <span class="hp-vp">${vpShow} PV</span>
              <span>🃏${cards}</span>
              <span>🛤️${pl.longestRoadLen}</span>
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
      const roundTxt = engine.setupStep < engine.players.length ? '1.er Sietch' : '2.º Sietch (da recursos iniciales)';
      phaseLabel = `${p.emblem} ${p.name}: Toca un nodo brillante para fundar tu ${roundTxt}`;
    } else if (engine.phase === 'SETUP_ROUTE') {
      phaseLabel = `${p.emblem} ${p.name}: Toca una arista adyacente para abrir tu Ruta inicial`;
    } else if (engine.phase === 'PRE_ROLL') {
      phaseLabel = p.isAI
        ? `${p.emblem} ${p.name} (IA) se prepara para lanzar los dados...`
        : `${p.emblem} ${p.name}: Lanza los 2 dados de Arrakis (o juega un Fedaykin)`;
    } else if (engine.phase === 'DISCARD') {
      const req = engine.pendingDiscards[0];
      const dp = req ? engine.players[req.playerId] : p;
      phaseLabel = `🌪️ ¡Tormenta de Coriolis (7)! ${dp.name} debe descartar ${req ? req.count : 0} cartas`;
    } else if (engine.phase === 'MOVE_WORM') {
      phaseLabel = p.isAI
        ? `🪱 ${p.name} (IA) dirige a Shai-Hulud...`
        : `🪱 ${p.name}: Toca otro hexágono para invocar a Shai-Hulud y bloquear su producción`;
    } else if (engine.phase === 'STEAL') {
      phaseLabel = `🗡️ ${p.name}: Elige a qué Casa rival asaltar`;
    } else if (engine.phase === 'ROAD_BUILDING') {
      phaseLabel = `🛤️ Rutas del Desierto: coloca ${engine.freeRoutesLeft} ruta(s) gratis en el tablero`;
    } else if (engine.phase === 'MAIN') {
      if (buildMode === 'route') phaseLabel = '🛤️ Toca una arista iluminada para construir una Ruta de Caravana';
      else if (buildMode === 'sietch') phaseLabel = '⛺ Toca un nodo iluminado para fundar un Sietch (+1 PV)';
      else if (buildMode === 'ciudadela') phaseLabel = '🏰 Toca uno de tus Sietches para elevarlo a Ciudadela (+2 PV, ×2)';
      else phaseLabel = p.isAI
        ? `${p.emblem} ${p.name} (IA) está planificando su estrategia...`
        : `${p.emblem} ${p.name}: Construye, comercia, juega Intrigas o termina tu turno`;
    } else if (engine.phase === 'GAME_OVER') {
      const win = engine.players[engine.winnerId];
      phaseLabel = `👑 ¡${win.name} ha conquistado Arrakis con ${engine.getTotalVP(win.id)} PV!`;
    }
    banner.textContent = phaseLabel;

    // 3. Tarjeta de Casa Activa y Dados
    const emblemEl = document.getElementById('activeEmblem');
    emblemEl.textContent = p.emblem;
    emblemEl.style.background = p.color;
    document.getElementById('activeHouseName').textContent = p.name + (p.isAI ? ' (IA)' : '');
    document.getElementById('activePhaseTag').textContent = getShortPhaseName();

    const d1El = document.getElementById('die1');
    const d2El = document.getElementById('die2');
    const sumEl = document.getElementById('diceSum');
    d1El.textContent = engine.dice[0];
    d2El.textContent = engine.dice[1];
    const sum = engine.dice[0] + engine.dice[1];
    sumEl.textContent = sum;
    sumEl.classList.toggle('hot', sum === 6 || sum === 7 || sum === 8);

    const btnRoll = document.getElementById('btnRollDice');
    const btnEnd = document.getElementById('btnEndTurn');
    const canRoll = isHumanTurn && engine.phase === 'PRE_ROLL' && !isRollingAnim;
    const canEnd = isHumanTurn && engine.phase === 'MAIN';
    btnRoll.classList.toggle('hidden', engine.phase === 'MAIN');
    btnEnd.classList.toggle('hidden', engine.phase !== 'MAIN');
    btnRoll.disabled = !canRoll;
    btnEnd.disabled = !canEnd;

    // 4. Recursos de la Casa Activa (o de la primera Casa humana si es turno de IA)
    const displayPlayer = !p.isAI ? p : (engine.players.find((pl) => !pl.isAI) || p);
    const totalHand = C.totalCards(displayPlayer.resources);
    document.getElementById('handCountBadge').textContent = `${displayPlayer.shortName}: ${totalHand} cartas`;

    const resGrid = document.getElementById('resourcesGrid');
    resGrid.innerHTML = C.RESOURCE_IDS.map((rid) => {
      const r = C.RESOURCES[rid];
      const qty = displayPlayer.resources[rid];
      const ratio = engine.getTradeRatio(displayPlayer.id, rid);
      return `
        <div class="res-tile" style="--res-bg:${r.bg}; --res-border:${r.border}; --res-text:${r.text}" title="${r.fullName} (equivale a ${r.catanRef}) · Comercio Cofradía ${ratio}:1">
          <span class="res-emoji">${r.emoji}</span>
          <span class="res-count">${qty}</span>
          <span class="res-label">${r.short}</span>
          <span class="res-ratio">${ratio}:1</span>
        </div>
      `;
    }).join('');

    // 5. Botones de Construcción y Comercio
    document.getElementById('deckCountBadge').textContent = `${engine.intrigaDeck.length} Intrigas`;

    const canMain = isHumanTurn && engine.phase === 'MAIN';
    const btnRoute = document.getElementById('btnBuildRoute');
    const btnSietch = document.getElementById('btnBuildSietch');
    const btnCit = document.getElementById('btnBuildCiudadela');
    const btnIntriga = document.getElementById('btnBuyIntriga');
    const btnTrade = document.getElementById('btnOpenTrade');

    btnRoute.disabled = !canMain || !C.canAfford(p.resources, C.COSTS.route) || engine.getValidRouteEdges(p.id, null).length === 0;
    btnSietch.disabled = !canMain || !C.canAfford(p.resources, C.COSTS.sietch) || engine.getValidSietchVertices(p.id, false).length === 0;
    btnCit.disabled = !canMain || !C.canAfford(p.resources, C.COSTS.ciudadela) || engine.getValidCiudadelaVertices(p.id).length === 0;
    btnIntriga.disabled = !canMain || engine.intrigaDeck.length === 0 || !C.canAfford(p.resources, C.COSTS.intriga);
    btnTrade.disabled = !canMain || C.totalCards(p.resources) === 0;

    btnRoute.classList.toggle('selected', buildMode === 'route');
    btnSietch.classList.toggle('selected', buildMode === 'sietch');
    btnCit.classList.toggle('selected', buildMode === 'ciudadela');

    // 6. Cartas de Intriga de la Casa visible
    const activeCards = displayPlayer.intrigaCards.filter((c) => !c.played);
    document.getElementById('intrigaHint').textContent = `${activeCards.length} en mano`;
    const listEl = document.getElementById('intrigaList');

    if (activeCards.length === 0) {
      listEl.innerHTML = '<div class="empty-note">Sin cartas de Intriga Bene Gesserit.</div>';
    } else {
      listEl.innerHTML = activeCards.map((c) => {
        const def = C.INTRIGA_TYPES[c.type];
        const playable = !p.isAI && displayPlayer.id === p.id && engine.canPlayIntrigaCard(p.id, c);
        let rightHtml = '';
        if (c.type === 'vp') {
          rightHtml = '<span class="intriga-tag">+1 PV</span>';
        } else if (playable) {
          rightHtml = `<button type="button" class="intriga-play-btn" data-card-uid="${c.uid}">Jugar</button>`;
        } else if (c.boughtTurn === engine.turnNumber) {
          rightHtml = '<span class="intriga-tag">Próx. turno</span>';
        } else {
          rightHtml = '<span class="intriga-tag">En espera</span>';
        }
        return `
          <div class="intriga-item ${playable ? 'playable' : ''}" title="${def.desc}">
            <span>${def.icon} <strong>${c.title}</strong></span>
            ${rightHtml}
          </div>
        `;
      }).join('');
    }

    // 7. Crónica de Arrakis
    const logEl = document.getElementById('eventLog');
    logEl.innerHTML = engine.logs.slice(0, 24).map((it) => `<div class="log-entry">${it.text}</div>`).join('');

    // 8. Modales automáticos según fase humana
    if (engine.phase === 'DISCARD' && engine.pendingDiscards.length > 0) {
      const req = engine.pendingDiscards[0];
      if (!engine.players[req.playerId].isAI) {
        openDiscardModal(req);
      }
    } else if (engine.phase === 'STEAL' && isHumanTurn) {
      openStealModal();
    } else if (engine.phase === 'GAME_OVER' && !victoryShown) {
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
      case 'DISCARD': return 'Tormenta: Descarte';
      case 'MOVE_WORM': return 'Mover a Shai-Hulud';
      case 'STEAL': return 'Elegir rival a asaltar';
      case 'ROAD_BUILDING': return 'Rutas del Desierto';
      case 'MAIN': return 'Construcción y Comercio';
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
        scheduleAI();
      }
    }, 45);
  }

  // ==================== BUCLE DE TURNOS DE IA ====================
  function scheduleAI() {
    clearTimeout(aiTimer);
    if (engine.phase === 'GAME_OVER') return;
    // No ejecutar IA mientras el modal de Setup está abierto
    if (!document.getElementById('modalSetup').classList.contains('hidden')) return;

    const needsAIDiscard = engine.phase === 'DISCARD' &&
      engine.pendingDiscards.length > 0 &&
      engine.players[engine.pendingDiscards[0].playerId].isAI;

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
      if (action !== 'wait_human' && action !== 'done') {
        scheduleAI();
      }
    }, 460);
  }

  // ==================== INTERACCIÓN CON EL TABLERO CANVAS ====================
  canvas.addEventListener('pointermove', (ev) => {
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
    const interactive = getInteractiveTargets();
    const hit = renderer.hitTest(ev.clientX, ev.clientY, engine.board, interactive);
    if (!hit) return;

    if (hit.kind === 'vertex') {
      if (engine.phase === 'SETUP_SIETCH') {
        const res = engine.placeSetupSietch(hit.id);
        if (res.ok) {
          audio.playBuild();
          if (engine.lastProductionEvents.length > 0) {
            renderer.triggerProductionPopups(engine.board, engine.lastProductionEvents, null);
          }
          syncUI();
          scheduleAI();
        }
      } else if (engine.phase === 'MAIN' && buildMode === 'sietch') {
        const res = engine.buildSietch(hit.id);
        if (res.ok) {
          audio.playBuild();
          buildMode = null;
          syncUI();
        }
      } else if (engine.phase === 'MAIN' && buildMode === 'ciudadela') {
        const res = engine.buildCiudadela(hit.id);
        if (res.ok) {
          audio.playBuild();
          buildMode = null;
          syncUI();
        }
      }
    } else if (hit.kind === 'edge') {
      if (engine.phase === 'SETUP_ROUTE') {
        const res = engine.placeSetupRoute(hit.id);
        if (res.ok) {
          audio.playBuild();
          syncUI();
          scheduleAI();
        }
      } else if (engine.phase === 'ROAD_BUILDING' || (engine.phase === 'MAIN' && buildMode === 'route')) {
        const res = engine.buildRoute(hit.id);
        if (res.ok) {
          audio.playBuild();
          if (engine.phase === 'MAIN') buildMode = null;
          syncUI();
        }
      }
    } else if (hit.kind === 'hex' && engine.phase === 'MOVE_WORM') {
      const res = engine.moveWorm(hit.id);
      if (res.ok) {
        audio.playWorm();
        syncUI();
        scheduleAI();
      }
    }
  });

  // ==================== BOTONES DEL PANEL DERECHO ====================
  document.getElementById('btnRollDice').addEventListener('click', triggerDiceRoll);

  document.getElementById('btnEndTurn').addEventListener('click', () => {
    buildMode = null;
    const res = engine.endTurn();
    if (res.ok) {
      audio.playClick();
      syncUI();
      scheduleAI();
    }
  });

  document.getElementById('btnCancelMode').addEventListener('click', () => {
    buildMode = null;
    audio.playClick();
    syncUI();
  });

  ['btnBuildRoute', 'btnBuildSietch', 'btnBuildCiudadela'].forEach((id) => {
    const btn = document.getElementById(id);
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      buildMode = buildMode === mode ? null : mode;
      audio.playClick();
      syncUI();
    });
  });

  document.getElementById('btnBuyIntriga').addEventListener('click', () => {
    buildMode = null;
    const res = engine.buyIntriga();
    if (res.ok) {
      audio.playIntriga();
      syncUI();
    }
  });

  // Jugar cartas de Intriga desde la lista
  document.getElementById('intrigaList').addEventListener('click', (ev) => {
    const btn = ev.target.closest('.intriga-play-btn');
    if (!btn) return;
    const uid = Number(btn.dataset.cardUid);
    const p = engine.currentPlayer();
    const card = p.intrigaCards.find((c) => c.uid === uid);
    if (!card) return;

    buildMode = null;
    if (card.type === 'fedaykin' || card.type === 'rutas') {
      const res = engine.playIntriga(uid);
      if (res.ok) {
        audio.playIntriga();
        syncUI();
      }
    } else if (card.type === 'hallazgo' || card.type === 'monopolio') {
      openIntrigaChoiceModal(card);
    }
  });

  // ==================== MODAL: ELECCIÓN DE INTRIGA ====================
  function openIntrigaChoiceModal(card) {
    pendingIntrigaCard = card;
    intrigaPickList = [];
    const title = document.getElementById('intrigaChoiceTitle');
    const desc = document.getElementById('intrigaChoiceDesc');
    if (card.type === 'hallazgo') {
      title.textContent = '✨ HALLAZGO DE ESPECIA';
      desc.textContent = 'Selecciona 2 recursos cualesquiera para tomarlos de la reserva (puedes repetir el mismo recurso).';
    } else {
      title.textContent = '⚖️ MONOPOLIO CHOAM';
      desc.textContent = 'Elige 1 recurso: todas las demás Casas te entregarán todas las cartas que posean de ese recurso.';
    }
    renderIntrigaChoiceGrid();
    document.getElementById('modalIntrigaChoice').classList.remove('hidden');
  }

  function renderIntrigaChoiceGrid() {
    const needed = pendingIntrigaCard && pendingIntrigaCard.type === 'hallazgo' ? 2 : 1;
    const grid = document.getElementById('intrigaChoiceGrid');
    grid.innerHTML = C.RESOURCE_IDS.map((rid) => {
      const r = C.RESOURCES[rid];
      const cnt = intrigaPickList.filter((x) => x === rid).length;
      return `
        <button type="button" class="res-card-btn ${cnt > 0 ? 'selected' : ''}" data-res="${rid}">
          <span style="font-size:1.35rem">${r.emoji}</span>
          <span>${r.short}</span>
          ${cnt > 0 ? `<strong style="color:#fde047">×${cnt}</strong>` : ''}
        </button>
      `;
    }).join('');
    document.getElementById('btnConfirmIntrigaChoice').disabled = intrigaPickList.length !== needed;
  }

  document.getElementById('intrigaChoiceGrid').addEventListener('click', (ev) => {
    const btn = ev.target.closest('.res-card-btn');
    if (!btn || !pendingIntrigaCard) return;
    const rid = btn.dataset.res;
    const needed = pendingIntrigaCard.type === 'hallazgo' ? 2 : 1;
    if (needed === 1) {
      intrigaPickList = [rid];
    } else {
      if (intrigaPickList.length >= 2) intrigaPickList = [rid];
      else intrigaPickList.push(rid);
    }
    audio.playClick();
    renderIntrigaChoiceGrid();
  });

  document.getElementById('btnConfirmIntrigaChoice').addEventListener('click', () => {
    if (!pendingIntrigaCard) return;
    const payload = pendingIntrigaCard.type === 'hallazgo'
      ? { resources: intrigaPickList.slice() }
      : { resource: intrigaPickList[0] };
    const res = engine.playIntriga(pendingIntrigaCard.uid, payload);
    if (res.ok) {
      audio.playIntriga();
      pendingIntrigaCard = null;
      document.getElementById('modalIntrigaChoice').classList.add('hidden');
      syncUI();
    }
  });

  document.getElementById('btnCloseIntrigaChoice').addEventListener('click', () => {
    pendingIntrigaCard = null;
    document.getElementById('modalIntrigaChoice').classList.add('hidden');
  });

  // ==================== MODAL: COMERCIO ====================
  document.getElementById('btnOpenTrade').addEventListener('click', () => {
    buildMode = null;
    tradeTab = 'bank';
    p2pOffer = C.emptyHand();
    p2pRequest = C.emptyHand();
    const others = engine.players.filter((pl) => pl.id !== engine.currentPlayerIndex);
    p2pPartnerId = others.length > 0 ? others[0].id : 0;
    document.getElementById('bankTradeFeedback').textContent = '';
    document.getElementById('p2pFeedback').textContent = '';
    renderTradeModal();
    document.getElementById('modalTrade').classList.remove('hidden');
  });

  document.getElementById('btnCloseTrade').addEventListener('click', () => {
    document.getElementById('modalTrade').classList.add('hidden');
  });

  document.getElementById('tabBankTrade').addEventListener('click', () => {
    tradeTab = 'bank';
    renderTradeModal();
  });

  document.getElementById('tabHouseTrade').addEventListener('click', () => {
    tradeTab = 'house';
    renderTradeModal();
  });

  function renderTradeModal() {
    document.getElementById('tabBankTrade').classList.toggle('active', tradeTab === 'bank');
    document.getElementById('tabHouseTrade').classList.toggle('active', tradeTab === 'house');
    document.getElementById('paneBankTrade').classList.toggle('hidden', tradeTab !== 'bank');
    document.getElementById('paneHouseTrade').classList.toggle('hidden', tradeTab !== 'house');

    const p = engine.currentPlayer();

    // Pestaña Cofradía / Puertos
    const giveList = document.getElementById('bankGiveList');
    giveList.innerHTML = C.RESOURCE_IDS.map((rid) => {
      const r = C.RESOURCES[rid];
      const ratio = engine.getTradeRatio(p.id, rid);
      const has = p.resources[rid];
      const can = has >= ratio;
      return `
        <button type="button" class="res-pick-btn ${bankGive === rid ? 'selected' : ''}" data-bank-give="${rid}" ${can ? '' : 'disabled'}>
          <span>${r.emoji} ${r.name} (${has})</span>
          <span style="color:#fde047">${ratio}:1</span>
        </button>
      `;
    }).join('');

    const getList = document.getElementById('bankGetList');
    getList.innerHTML = C.RESOURCE_IDS.map((rid) => {
      const r = C.RESOURCES[rid];
      return `
        <button type="button" class="res-pick-btn ${bankGet === rid ? 'selected' : ''}" data-bank-get="${rid}" ${rid === bankGive ? 'disabled' : ''}>
          <span>${r.emoji} ${r.name}</span>
          <span>+1</span>
        </button>
      `;
    }).join('');

    const ratioSel = engine.getTradeRatio(p.id, bankGive);
    document.getElementById('btnExecBankTrade').disabled = bankGive === bankGet || p.resources[bankGive] < ratioSel;

    // Pestaña Entre Casas
    const partnerBtns = document.getElementById('tradePartnerBtns');
    partnerBtns.innerHTML = engine.players
      .filter((pl) => pl.id !== p.id)
      .map((pl) => `
        <button type="button" class="partner-btn ${p2pPartnerId === pl.id ? 'selected' : ''}" data-partner="${pl.id}">
          ${pl.emblem} ${pl.shortName}${pl.isAI ? ' (IA)' : ''} (${C.totalCards(pl.resources)} 🃏)
        </button>
      `).join('');

    const partner = engine.players[p2pPartnerId];
    document.getElementById('p2pOfferTitle').textContent = `${p.shortName} ofrece`;
    document.getElementById('p2pReqTitle').textContent = `Pide a ${partner ? partner.shortName : ''}`;

    document.getElementById('p2pOfferRows').innerHTML = C.RESOURCE_IDS.map((rid) => {
      const r = C.RESOURCES[rid];
      return `
        <div class="stepper-row">
          <span>${r.emoji} ${r.name} (${p.resources[rid]})</span>
          <div class="stepper-ctrl">
            <button type="button" class="step-btn" data-p2p="offer" data-res="${rid}" data-delta="-1">−</button>
            <span class="step-val">${p2pOffer[rid]}</span>
            <button type="button" class="step-btn" data-p2p="offer" data-res="${rid}" data-delta="1">+</button>
          </div>
        </div>
      `;
    }).join('');

    document.getElementById('p2pReqRows').innerHTML = C.RESOURCE_IDS.map((rid) => {
      const r = C.RESOURCES[rid];
      const maxAvail = partner ? partner.resources[rid] : 0;
      const hint = partner && !partner.isAI ? ` (${maxAvail})` : '';
      return `
        <div class="stepper-row">
          <span>${r.emoji} ${r.name}${hint}</span>
          <div class="stepper-ctrl">
            <button type="button" class="step-btn" data-p2p="req" data-res="${rid}" data-delta="-1">−</button>
            <span class="step-val">${p2pRequest[rid]}</span>
            <button type="button" class="step-btn" data-p2p="req" data-res="${rid}" data-delta="1">+</button>
          </div>
        </div>
      `;
    }).join('');

    const execHouseBtn = document.getElementById('btnExecHouseTrade');
    execHouseBtn.textContent = partner && !partner.isAI
      ? `🤝 Aceptar Pacto (${partner.shortName})`
      : `🤝 Proponer a ${partner ? partner.shortName : 'IA'}`;
  }

  document.getElementById('modalTrade').addEventListener('click', (ev) => {
    const giveBtn = ev.target.closest('[data-bank-give]');
    if (giveBtn) {
      bankGive = giveBtn.dataset.bankGive;
      if (bankGet === bankGive) {
        bankGet = C.RESOURCE_IDS.find((x) => x !== bankGive);
      }
      renderTradeModal();
      return;
    }
    const getBtn = ev.target.closest('[data-bank-get]');
    if (getBtn) {
      bankGet = getBtn.dataset.bankGet;
      renderTradeModal();
      return;
    }
    const partBtn = ev.target.closest('[data-partner]');
    if (partBtn) {
      p2pPartnerId = Number(partBtn.dataset.partner);
      p2pRequest = C.emptyHand();
      document.getElementById('p2pFeedback').textContent = '';
      renderTradeModal();
      return;
    }
    const stepBtn = ev.target.closest('[data-p2p]');
    if (stepBtn) {
      const side = stepBtn.dataset.p2p;
      const rid = stepBtn.dataset.res;
      const delta = Number(stepBtn.dataset.delta);
      const p = engine.currentPlayer();
      const partner = engine.players[p2pPartnerId];
      if (side === 'offer') {
        p2pOffer[rid] = Math.max(0, Math.min(p.resources[rid], p2pOffer[rid] + delta));
      } else {
        const cap = partner && !partner.isAI ? partner.resources[rid] : 9;
        p2pRequest[rid] = Math.max(0, Math.min(cap, p2pRequest[rid] + delta));
      }
      renderTradeModal();
    }
  });

  document.getElementById('btnExecBankTrade').addEventListener('click', () => {
    const res = engine.tradeWithBank(bankGive, bankGet);
    const fb = document.getElementById('bankTradeFeedback');
    if (res.ok) {
      audio.playTrade();
      fb.textContent = '✅ Intercambio completado con la Cofradía Espacial.';
      syncUI();
      renderTradeModal();
    } else {
      fb.textContent = `⚠️ ${res.error}`;
    }
  });

  document.getElementById('btnExecHouseTrade').addEventListener('click', () => {
    const partner = engine.players[p2pPartnerId];
    const fb = document.getElementById('p2pFeedback');
    if (!partner) return;

    if (partner.isAI) {
      const verdict = root.DuneAI.evaluateHumanTrade(engine, partner.id, p2pOffer, p2pRequest);
      if (!verdict.accept) {
        fb.textContent = `❌ ${partner.shortName}: "${verdict.reason}"`;
        return;
      }
    }

    const res = engine.tradeWithPlayer(partner.id, p2pOffer, p2pRequest);
    if (res.ok) {
      audio.playTrade();
      p2pOffer = C.emptyHand();
      p2pRequest = C.emptyHand();
      fb.textContent = `✅ Pacto cerrado con ${partner.name}.`;
      syncUI();
      renderTradeModal();
    } else {
      fb.textContent = `⚠️ ${res.error}`;
    }
  });

  // ==================== MODAL: DESCARTE (7) ====================
  function openDiscardModal(req) {
    const modal = document.getElementById('modalDiscard');
    if (!modal.classList.contains('hidden')) return;
    discardSelection = C.emptyHand();
    renderDiscardModal(req);
    modal.classList.remove('hidden');
  }

  function renderDiscardModal(req) {
    const p = engine.players[req.playerId];
    document.getElementById('discardDesc').textContent =
      `${p.emblem} ${p.name} tiene ${C.totalCards(p.resources)} recursos. Selecciona exactamente ${req.count} para descartar:`;

    const chosen = C.totalCards(discardSelection);
    document.getElementById('discardProgress').textContent = `Descartados: ${chosen} / ${req.count}`;
    document.getElementById('btnConfirmDiscard').disabled = chosen !== req.count;

    document.getElementById('discardRows').innerHTML = C.RESOURCE_IDS.map((rid) => {
      const r = C.RESOURCES[rid];
      return `
        <div class="stepper-row">
          <span>${r.emoji} ${r.name} (tienes ${p.resources[rid]})</span>
          <div class="stepper-ctrl">
            <button type="button" class="step-btn" data-disc-res="${rid}" data-delta="-1">−</button>
            <span class="step-val">${discardSelection[rid]}</span>
            <button type="button" class="step-btn" data-disc-res="${rid}" data-delta="1">+</button>
          </div>
        </div>
      `;
    }).join('');
  }

  document.getElementById('discardRows').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-disc-res]');
    if (!btn || engine.pendingDiscards.length === 0) return;
    const req = engine.pendingDiscards[0];
    const p = engine.players[req.playerId];
    const rid = btn.dataset.discRes;
    const delta = Number(btn.dataset.delta);
    const chosen = C.totalCards(discardSelection);
    if (delta > 0 && chosen >= req.count) return;
    discardSelection[rid] = Math.max(0, Math.min(p.resources[rid], discardSelection[rid] + delta));
    renderDiscardModal(req);
  });

  document.getElementById('btnConfirmDiscard').addEventListener('click', () => {
    if (engine.pendingDiscards.length === 0) return;
    const req = engine.pendingDiscards[0];
    const res = engine.submitDiscard(req.playerId, discardSelection);
    if (res.ok) {
      audio.playClick();
      document.getElementById('modalDiscard').classList.add('hidden');
      syncUI();
      scheduleAI();
    }
  });

  // ==================== MODAL: ROBO DE SHAI-HULUD ====================
  function openStealModal() {
    const modal = document.getElementById('modalSteal');
    if (!modal.classList.contains('hidden')) return;
    const list = document.getElementById('stealChoices');
    list.innerHTML = engine.stealCandidates.map((vid) => {
      const v = engine.players[vid];
      return `
        <button type="button" class="choice-btn" data-steal-id="${vid}">
          <span>${v.emblem} ${v.name}</span>
          <span>${C.totalCards(v.resources)} cartas</span>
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
    }
  });

  // ==================== MODAL: SETUP NUEVA PARTIDA ====================
  function renderSetupModal() {
    const list = document.getElementById('setupHousesList');
    list.innerHTML = C.HOUSES.map((h, idx) => {
      const m = setupModes[idx];
      const label = m === 'human' ? '👤 Humano' : (m === 'ai' ? '🤖 IA' : '— Inactivo');
      return `
        <div class="setup-house-row ${m === 'off' ? 'off' : ''}">
          <div class="sh-left">
            <div class="sh-badge" style="background:${h.color}">${h.emblem}</div>
            <div class="sh-name">${h.name}</div>
          </div>
          <button type="button" class="sh-mode-btn ${m}" data-house-idx="${idx}">${label}</button>
        </div>
      `;
    }).join('');

    document.querySelectorAll('.vp-pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.vp) === setupTargetVP);
    });
  }

  document.getElementById('setupHousesList').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-house-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.houseIdx);
    const order = ['human', 'ai', 'off'];
    let next = order[(order.indexOf(setupModes[idx]) + 1) % order.length];
    // Garantizar al menos 2 Casas activas
    const activeCount = setupModes.filter((m, i) => (i === idx ? next !== 'off' : m !== 'off')).length;
    if (activeCount < 2) next = 'human';
    setupModes[idx] = next;
    audio.playClick();
    renderSetupModal();
  });

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.preset;
      if (p === 'solo2ai') setupModes = ['human', 'ai', 'ai', 'off'];
      else if (p === '2h') setupModes = ['human', 'human', 'off', 'off'];
      else if (p === '3h') setupModes = ['human', 'human', 'human', 'off'];
      else if (p === '4h') setupModes = ['human', 'human', 'human', 'human'];
      else if (p === '2h2ai') setupModes = ['human', 'human', 'ai', 'ai'];
      audio.playClick();
      renderSetupModal();
    });
  });

  document.querySelectorAll('.vp-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      setupTargetVP = Number(btn.dataset.vp);
      audio.playClick();
      renderSetupModal();
    });
  });

  document.getElementById('btnStartGame').addEventListener('click', startNewGameFromSetup);
  document.getElementById('btnNewGame').addEventListener('click', () => {
    clearTimeout(aiTimer);
    renderSetupModal();
    document.getElementById('modalSetup').classList.remove('hidden');
  });
  document.getElementById('btnCloseSetup').addEventListener('click', () => {
    document.getElementById('modalSetup').classList.add('hidden');
    scheduleAI();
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
          <span>${pl.emblem} <strong>${pl.name}</strong> · ⛺${pl.builtSietches} 🏰${pl.builtCiudadelas} ${extras.join(' ')}</span>
          <strong style="color:#fde047">${vp} PV</strong>
        </div>
      `;
    }).join('');
    document.getElementById('modalVictory').classList.remove('hidden');
  }

  document.getElementById('btnVictoryNew').addEventListener('click', () => {
    document.getElementById('modalVictory').classList.add('hidden');
    renderSetupModal();
    document.getElementById('modalSetup').classList.remove('hidden');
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

  // ==================== BUCLE DE RENDERIZADO ====================
  window.addEventListener('resize', () => renderer.resize());

  function loop(nowMs) {
    renderer.draw(engine, getInteractiveTargets(), nowMs);
    requestAnimationFrame(loop);
  }

  // Arrancar tablero de fondo y mostrar modal de configuración inicial
  engine.initGame({
    players: [
      { houseIdx: 0, isAI: false },
      { houseIdx: 1, isAI: true },
      { houseIdx: 2, isAI: true }
    ],
    targetVP: 10
  });
  renderSetupModal();
  syncUI();
  renderer.resize();
  requestAnimationFrame(loop);
})(typeof window !== 'undefined' ? window : globalThis);
