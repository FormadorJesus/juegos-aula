/**
 * primopolis/js/juego.js
 * ============================================================================
 * CONTROLADOR PRINCIPAL DE PRIMOPOLIS: IMPERIO DE NÚMEROS
 * - Ciudad Central en el centro que recibe recursos y paga cada 5 segundos
 * - Ambos jugadores empiezan con una Mina de 2 ya conectada a la Ciudad Central
 * - Construcción de minas, fábricas (x², x³, A×B), vías sin cruces,
 *   destrucción de carreteras y compra hostil (×2)
 * - Control táctil/puntero optimizado para pizarra digital y pantalla completa
 * ============================================================================
 */
(function (root) {
  'use strict';

  const C = root.PrimoConfig;
  const N = root.PrimoNetwork;
  const A = root.PrimoAudio;
  const S = root.PrimoSprites;
  const R = root.PrimoRenderer;

  const state = {
    currentPlayer: 1,
    cycleCount: 0,
    goal: 2000,
    selectedTool: 'mine',
    players: {
      1: { money: C.STARTING_MONEY, income: 0 },
      2: { money: C.STARTING_MONEY, income: 0 }
    },
    deposits: [],
    buildings: [],
    roads: [],
    particles: [],
    floatingTexts: [],
    nextId: 1,
    drawingRoad: null,
    hoveredRoadId: null,
    pointerWorld: null,
    pendingBuyBuildingId: null,
    payoutElapsed: 0,
    cityPayoutFlash: 0,
    paused: false,
    started: false,
    gameOver: false
  };

  const view = { scale: 1, offsetX: 0, offsetY: 0 };
  let selectedGoalOption = 2000;
  let lastTime = performance.now();

  let canvas, ctx;
  const ui = {};

  function cacheDom() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    const ids = [
      'p1Card', 'p2Card', 'p1Money', 'p2Money', 'p1Income', 'p2Income',
      'p1ActiveBadge', 'p2ActiveBadge',
      'goalBadge', 'payoutTimerText', 'payoutBarFill',
      'statusBanner', 'btnSwitchPlayer', 'btnPause', 'btnSound', 'btnFullscreen',
      'btnRules', 'btnNewGame',
      'buyModal', 'buyModalDesc', 'buyOldPrice', 'buyNewPrice',
      'buyModalWarning', 'btnCancelBuy', 'btnConfirmBuy',
      'newGameModal', 'btnStartGame',
      'rulesModal', 'btnCloseRules', 'btnCloseRulesBottom',
      'victoryModal', 'victoryTitle', 'victorySubtitle',
      'btnContinueFree', 'btnPlayAgain'
    ];
    ids.forEach((id) => {
      ui[id] = document.getElementById(id);
    });
    ui.toolButtons = document.querySelectorAll('.tool-btn[data-tool]');
    ui.goalOptions = document.querySelectorAll('.goal-opt');
  }

  function renderToolIcons() {
    ui.toolButtons.forEach((btn) => {
      const iconCv = btn.querySelector('canvas.tool-icon');
      if (!iconCv) return;
      const sprite = S.getToolIcon(btn.dataset.tool);
      const ictx = iconCv.getContext('2d');
      ictx.imageSmoothingEnabled = false;
      ictx.clearRect(0, 0, iconCv.width, iconCv.height);
      ictx.drawImage(sprite, 0, 0, iconCv.width, iconCv.height);
    });
  }

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scaleX = rect.width / C.WORLD_W;
    const scaleY = rect.height / C.WORLD_H;
    view.scale = Math.min(scaleX, scaleY);
    view.offsetX = (rect.width - C.WORLD_W * view.scale) / 2;
    view.offsetY = (rect.height - C.WORLD_H * view.scale) / 2;
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.offsetX) / view.scale,
      y: (clientY - rect.top - view.offsetY) / view.scale
    };
  }

  // ===========================================================================
  // EFECTOS VISUALES (PARTÍCULAS Y TEXTO FLOTANTE)
  // ===========================================================================
  function addFloatingText(x, y, text, color, size) {
    state.floatingTexts.push({
      x,
      y,
      text,
      color: color || '#10b981',
      size: size || 22,
      life: 1.5,
      maxLife: 1.5
    });
  }

  function spawnParticles(x, y, count, colors, speed, gravity) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * (speed || 90);
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        gravity: gravity !== undefined ? gravity : 120,
        color: colors[i % colors.length],
        size: 4 + Math.floor(Math.random() * 4),
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9
      });
    }
  }

  function setStatus(msg, type) {
    ui.statusBanner.textContent = msg;
    ui.statusBanner.className = 'status-banner ' + (type || 'info');
  }

  // ===========================================================================
  // GENERACIÓN DEL MAPA CON CIUDAD CENTRAL Y 2 MINAS DE 2 CONECTADAS
  // ===========================================================================
  function makeStraightRoadPoints(from, to) {
    const pts = [];
    const total = N.dist(from, to);
    const steps = Math.max(4, Math.ceil(total / C.ROAD_SAMPLE_DIST));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t
      });
    }
    return pts;
  }

  function setupInitialMap() {
    state.deposits = [];
    state.buildings = [];
    state.roads = [];

    // 1. Ciudad Central en el corazón del mapa
    const city = {
      id: state.nextId++,
      type: 'city',
      owner: 0,
      x: C.CITY_POS.x,
      y: C.CITY_POS.y,
      pricePaid: 0,
      depositId: null,
      prime: null,
      output: 0,
      formula: 'Tesorería',
      reachesCity: true,
      deliversDirectlyToCity: false
    };
    state.buildings.push(city);

    // 2. Minas iniciales de 2 para Jugador 1 (izquierda) y Jugador 2 (derecha) conectadas a la Ciudad Central
    const startMineCost = C.getMineCost(C.STARTING_PRIME);
    [1, 2].forEach((owner) => {
      const cfg = C.STARTING_MINES[owner];
      const dep = {
        id: state.nextId++,
        x: cfg.x,
        y: cfg.y,
        prime: cfg.prime,
        mineId: null
      };
      const mine = {
        id: state.nextId++,
        type: 'mine',
        owner,
        x: cfg.x,
        y: cfg.y,
        pricePaid: startMineCost,
        depositId: dep.id,
        prime: cfg.prime,
        output: cfg.prime,
        formula: `${cfg.prime}`,
        reachesCity: true,
        deliversDirectlyToCity: true
      };
      dep.mineId = mine.id;
      state.deposits.push(dep);
      state.buildings.push(mine);

      const pts = makeStraightRoadPoints(mine, city);
      state.roads.push({
        id: state.nextId++,
        fromId: mine.id,
        toId: city.id,
        points: pts,
        cost: Math.max(C.ROAD_MIN_COST, Math.ceil(N.polylineLength(pts) * C.ROAD_COST_PER_PX))
      });
    });

    // 3. Generar el resto de yacimientos primos distribuidos equitativamente
    const pool = C.EXTRA_PRIME_POOL.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const marginX = 95;
    const marginY = 95;
    const minSpacing = 148;

    for (let idx = 0; idx < pool.length; idx++) {
      const prime = pool[idx];
      // Alternar hemisferio izquierdo/derecho para equilibrio competitivo
      const preferLeft = idx % 2 === 0;

      for (let attempt = 0; attempt < 260; attempt++) {
        let x;
        if (attempt < 150) {
          const halfW = C.WORLD_W / 2 - marginX - 30;
          x = preferLeft
            ? marginX + Math.random() * halfW
            : C.WORLD_W / 2 + 30 + Math.random() * halfW;
        } else {
          x = marginX + Math.random() * (C.WORLD_W - marginX * 2);
        }
        const y = marginY + Math.random() * (C.WORLD_H - marginY * 2);

        // Lejos de la Ciudad Central
        if (Math.hypot(x - city.x, y - city.y) < C.CITY_RADIUS + 115) continue;

        // Lejos de otros yacimientos
        let bad = false;
        for (const d of state.deposits) {
          if (Math.hypot(d.x - x, d.y - y) < minSpacing) {
            bad = true;
            break;
          }
        }
        if (bad) continue;

        // Lejos de las 2 carreteras iniciales
        for (const r of state.roads) {
          for (let s = 0; s < r.points.length - 1; s++) {
            if (N.distToSegment({ x, y }, r.points[s], r.points[s + 1]) < C.DEPOSIT_RADIUS + 46) {
              bad = true;
              break;
            }
          }
          if (bad) break;
        }
        if (bad) continue;

        state.deposits.push({
          id: state.nextId++,
          x,
          y,
          prime,
          mineId: null
        });
        break;
      }
    }
  }

  // ===========================================================================
  // ECONOMÍA POR PERIODOS DE 5 SEGUNDOS (PAGA LA CIUDAD CENTRAL)
  // ===========================================================================
  function isModalOpen() {
    return (
      !ui.newGameModal.classList.contains('hidden') ||
      !ui.rulesModal.classList.contains('hidden') ||
      !ui.buyModal.classList.contains('hidden') ||
      !ui.victoryModal.classList.contains('hidden')
    );
  }

  function triggerCityPayout() {
    N.recalculateNetwork(state);
    state.cycleCount++;
    state.cityPayoutFlash = 1.0;

    const city = N.getCity(state);
    const inc1 = state.players[1].income;
    const inc2 = state.players[2].income;

    state.players[1].money += inc1;
    state.players[2].money += inc2;

    if (inc1 > 0 || inc2 > 0) {
      A.payout();
    }

    if (city) {
      if (inc1 > 0) {
        addFloatingText(city.x - 56, city.y - 42, `J1 +${C.formatNumber(inc1)}`, '#60a5fa', 24);
      }
      if (inc2 > 0) {
        addFloatingText(city.x + 56, city.y - 42, `J2 +${C.formatNumber(inc2)}`, '#f87171', 24);
      }
      if (inc1 > 0 || inc2 > 0) {
        spawnParticles(city.x, city.y - 12, 16, ['#fef08a', '#fbbf24', '#f59e0b', '#ffffff'], 115, 140);
      }
    }

    // Comprobar victoria (en caso de empate en el mismo ciclo, gana quien tenga mayor dinero)
    if (state.goal > 0 && !state.gameOver) {
      const m1 = state.players[1].money;
      const m2 = state.players[2].money;
      if (m1 >= state.goal || m2 >= state.goal) {
        const winner = m1 >= m2 ? 1 : 2;
        state.gameOver = true;
        updateHUD();
        A.win();
        ui.victoryTitle.textContent = `¡${C.PLAYERS[winner].name} Gana!`;
        ui.victoryTitle.style.color = C.PLAYERS[winner].ring;
        ui.victorySubtitle.textContent = `Ha acumulado ${C.formatNumber(state.players[winner].money)} monedas en la Ciudad Central (Meta: ${C.formatNumber(state.goal)}).`;
        ui.victoryModal.classList.remove('hidden');
        return;
      }
    }

    updateHUD();
  }

  // ===========================================================================
  // HUD, HERRAMIENTAS Y CONTROL DE JUGADOR ACTIVO
  // ===========================================================================
  function updateHUD() {
    ui.p1Money.textContent = C.formatNumber(state.players[1].money);
    ui.p2Money.textContent = C.formatNumber(state.players[2].money);
    ui.p1Income.textContent = `+${C.formatNumber(state.players[1].income)} / 5s`;
    ui.p2Income.textContent = `+${C.formatNumber(state.players[2].income)} / 5s`;

    ui.p1Card.classList.toggle('active-p1', state.currentPlayer === 1);
    ui.p2Card.classList.toggle('active-p2', state.currentPlayer === 2);
    ui.p1ActiveBadge.classList.toggle('hidden', state.currentPlayer !== 1);
    ui.p2ActiveBadge.classList.toggle('hidden', state.currentPlayer !== 2);

    ui.goalBadge.textContent = state.goal > 0 ? `Meta: ${C.formatNumber(state.goal)}` : 'Modo Libre (∞)';

    const nextPlayer = state.currentPlayer === 1 ? 2 : 1;
    ui.btnSwitchPlayer.textContent = `🔄 Turno a J${nextPlayer}`;
    ui.btnSwitchPlayer.className = 'btn-switch-player ' + (nextPlayer === 1 ? 'to-p1' : 'to-p2');

    ui.btnPause.textContent = state.paused ? '▶ Reanudar' : '⏸ Pausa';
    ui.btnPause.classList.toggle('is-paused', state.paused);
  }

  function updatePayoutBar() {
    const ratio = Math.max(0, Math.min(1, state.payoutElapsed / C.PAYOUT_INTERVAL_SEC));
    const remaining = Math.max(0, C.PAYOUT_INTERVAL_SEC - state.payoutElapsed);
    ui.payoutBarFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    ui.payoutTimerText.textContent = state.paused
      ? '⏸ Pausado'
      : `🪙 Pago Ciudad: ${remaining.toFixed(1)}s`;
  }

  function setActivePlayer(playerId) {
    if (state.gameOver || state.currentPlayer === playerId) return;
    state.currentPlayer = playerId;
    state.drawingRoad = null;
    A.switchPlayer();
    updateHUD();
    setStatus(`Ahora actúa ${C.PLAYERS[playerId].name}. ${C.TOOL_HINTS[state.selectedTool] || ''}`, 'info');
  }

  function selectTool(tool) {
    state.selectedTool = tool;
    state.drawingRoad = null;
    state.hoveredRoadId = null;
    A.click();
    ui.toolButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    canvas.style.cursor = tool === 'demolish' ? 'pointer' : (tool === 'road' ? 'crosshair' : 'default');
    setStatus(C.TOOL_HINTS[tool] || '', 'info');
  }

  // ===========================================================================
  // ACCIONES EN EL TABLERO
  // ===========================================================================
  function handleBoardClick(pt) {
    if (state.gameOver) return;
    const p = state.currentPlayer;
    const player = state.players[p];

    // 1. Herramienta: Destruir Carretera
    if (state.selectedTool === 'demolish') {
      const road = N.getRoadAt(state, pt, C.ROAD_HIT_DIST);
      if (!road) {
        A.error();
        setStatus('Toca directamente sobre una de tus carreteras para destruirla.', 'error');
        return;
      }
      if (!N.canDemolishRoad(state, road, p)) {
        A.error();
        setStatus('No puedes destruir carreteras activas del rival. Solo las tuyas o vías grises inactivas.', 'error');
        return;
      }
      // Eliminar carretera y generar partículas de escombros a lo largo de la traza
      const idx = state.roads.findIndex((r) => r.id === road.id);
      if (idx !== -1) {
        state.roads.splice(idx, 1);
      }
      state.hoveredRoadId = null;
      A.demolish();
      const samples = Math.min(8, Math.max(3, Math.floor((road.length || 120) / 50)));
      for (let i = 1; i <= samples; i++) {
        const sp = N.samplePolyline(road.points, i / (samples + 1));
        spawnParticles(sp.x, sp.y, 7, ['#94a3b8', '#cbd5e1', '#f97316', '#78350f', '#fde047'], 95, 160);
      }
      const mid = N.samplePolyline(road.points, 0.5);
      addFloatingText(mid.x, mid.y - 12, '💥 VÍA DESTRUIDA', '#f87171', 20);
      N.recalculateNetwork(state);
      updateHUD();
      setStatus('Carretera destruida. Ahora puedes redirigir tus edificios por una nueva ruta.', 'success');
      return;
    }

    // 2. Comprobar clic sobre un edificio existente
    const clickedBuilding = N.getBuildingAt(state, pt, 6);
    if (clickedBuilding) {
      if (clickedBuilding.type === 'city') {
        A.click();
        setStatus(
          `🏙️ Ciudad Central: paga cada 5s a las cadenas conectadas (J1: +${C.formatNumber(state.players[1].income)} | J2: +${C.formatNumber(state.players[2].income)}).`,
          'info'
        );
        return;
      }
      if (clickedBuilding.owner !== p && (state.selectedTool === 'buy' || state.selectedTool !== 'road')) {
        openBuyModal(clickedBuilding);
        return;
      }
    }

    // 3. Herramienta: Construir Mina
    if (state.selectedTool === 'mine') {
      const dep = N.getDepositAt(state, pt, 12);
      if (!dep) {
        A.error();
        setStatus('Toca sobre un yacimiento de número primo libre para construir una Mina.', 'error');
        return;
      }
      if (dep.mineId) {
        A.error();
        setStatus('Este yacimiento ya tiene una Mina construida.', 'error');
        return;
      }
      const cost = C.getMineCost(dep.prime);
      if (player.money < cost) {
        A.error();
        setStatus(`Necesitas ${cost} monedas para construir una Mina de ${dep.prime}.`, 'error');
        return;
      }
      player.money -= cost;
      const b = {
        id: state.nextId++,
        type: 'mine',
        owner: p,
        x: dep.x,
        y: dep.y,
        pricePaid: cost,
        depositId: dep.id,
        prime: dep.prime,
        output: dep.prime,
        formula: `${dep.prime}`,
        reachesCity: false,
        deliversDirectlyToCity: false
      };
      dep.mineId = b.id;
      state.buildings.push(b);
      A.build();
      spawnParticles(b.x, b.y, 12, ['#fde047', '#cbd5e1', C.PLAYERS[p].ring], 85, 120);
      addFloatingText(b.x, b.y - 32, `-${cost}`, '#fbbf24', 22);
      N.recalculateNetwork(state);
      updateHUD();
      setStatus(`¡Mina de ${dep.prime} construida por ${cost}! Conéctala hacia la Ciudad Central para cobrar.`, 'success');
      return;
    }

    // 4. Herramientas: Fábricas (x², x³, A×B)
    if (['square', 'cube', 'multiply'].includes(state.selectedTool)) {
      const cost = C.BUILDING_COSTS[state.selectedTool];
      if (player.money < cost) {
        A.error();
        setStatus(`Saldo insuficiente. Esta fábrica cuesta ${cost} monedas.`, 'error');
        return;
      }
      const check = N.canPlaceFactoryAt(state, pt);
      if (!check.ok) {
        A.error();
        setStatus(check.reason, 'error');
        return;
      }
      player.money -= cost;
      const b = {
        id: state.nextId++,
        type: state.selectedTool,
        owner: p,
        x: pt.x,
        y: pt.y,
        pricePaid: cost,
        depositId: null,
        prime: null,
        output: 0,
        formula: '',
        reachesCity: false,
        deliversDirectlyToCity: false
      };
      state.buildings.push(b);
      A.build();
      spawnParticles(b.x, b.y, 14, ['#e2e8f0', '#38bdf8', C.PLAYERS[p].ring], 95, 110);
      addFloatingText(b.x, b.y - 32, `-${cost}`, '#fbbf24', 22);
      N.recalculateNetwork(state);
      updateHUD();
      setStatus(`¡${C.BUILDING_NAMES[b.type]} construida! Conéctala con vías hasta la Ciudad Central.`, 'success');
      return;
    }

    // 5. Herramienta: Compra Hostil sin objetivo válido
    if (state.selectedTool === 'buy') {
      if (!clickedBuilding) {
        setStatus('Toca una Mina o Fábrica del rival para comprarla al doble de su precio.', 'info');
      } else if (clickedBuilding.owner === p) {
        A.error();
        setStatus('Ese edificio ya te pertenece.', 'error');
      }
    }
  }

  // --- Compra Hostil ---
  function openBuyModal(building) {
    const p = state.currentPlayer;
    const newPrice = building.pricePaid * 2;
    const canAfford = state.players[p].money >= newPrice;
    const name = building.type === 'mine'
      ? `Mina de ${building.prime}`
      : C.BUILDING_NAMES[building.type];

    state.pendingBuyBuildingId = building.id;
    ui.buyModalDesc.textContent = `¿Comprar ${name} de ${C.PLAYERS[building.owner].name}?`;
    ui.buyOldPrice.textContent = C.formatNumber(building.pricePaid);
    ui.buyNewPrice.textContent = C.formatNumber(newPrice);
    ui.buyModalWarning.classList.toggle('hidden', canAfford);
    ui.btnConfirmBuy.disabled = !canAfford;
    ui.buyModal.classList.remove('hidden');
    A.click();
  }

  function confirmBuyBuilding() {
    const b = N.getBuildingById(state, state.pendingBuyBuildingId);
    if (!b || b.type === 'city') return;
    const p = state.currentPlayer;
    const newPrice = b.pricePaid * 2;
    if (state.players[p].money < newPrice) return;

    state.players[p].money -= newPrice;
    b.owner = p;
    b.pricePaid = newPrice;

    ui.buyModal.classList.add('hidden');
    state.pendingBuyBuildingId = null;

    A.buy();
    spawnParticles(b.x, b.y, 18, ['#fde047', '#f59e0b', C.PLAYERS[p].ring, '#ffffff'], 110, 120);
    addFloatingText(b.x, b.y - 36, `¡COMPRADO! -${C.formatNumber(newPrice)}`, '#fde047', 24);
    N.recalculateNetwork(state);
    updateHUD();
    setStatus(`¡Compra hostil completada! Nuevo precio del edificio: ${C.formatNumber(newPrice)}.`, 'success');
  }

  // ===========================================================================
  // EVENTOS DE PUNTERO (TÁCTIL / RATÓN)
  // ===========================================================================
  function bindCanvasEvents() {
    canvas.addEventListener('pointerdown', (e) => {
      if (state.gameOver) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = screenToWorld(e.clientX, e.clientY);
      state.pointerWorld = pt;

      if (state.selectedTool === 'road') {
        const fromB = N.getBuildingAt(state, pt, 12);
        if (!fromB) {
          A.error();
          setStatus('Para dibujar una carretera, empieza tocando una Mina o Fábrica tuya.', 'error');
          return;
        }
        if (fromB.type === 'city') {
          A.error();
          setStatus('La Ciudad Central solo recibe recursos; inicia la vía desde tu Mina o Fábrica.', 'error');
          return;
        }
        if (fromB.owner !== state.currentPlayer) {
          A.error();
          setStatus('Solo puedes iniciar carreteras desde tus propios edificios.', 'error');
          return;
        }
        if (N.hasActiveOutgoingRoad(state, fromB.id)) {
          A.error();
          setStatus('Este edificio ya tiene una carretera de salida activa. Usa 🧨 Destruir Vía para redirigirlo.', 'error');
          return;
        }
        state.drawingRoad = {
          fromId: fromB.id,
          points: [{ x: fromB.x, y: fromB.y }],
          isValid: true,
          invalidReason: '',
          cost: C.ROAD_MIN_COST,
          hoverTargetId: null
        };
        A.click();
      } else {
        handleBoardClick(pt);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const pt = screenToWorld(e.clientX, e.clientY);
      state.pointerWorld = pt;

      if (state.selectedTool === 'demolish') {
        const hoverRoad = N.getRoadAt(state, pt, C.ROAD_HIT_DIST);
        state.hoveredRoadId = hoverRoad ? hoverRoad.id : null;
        return;
      }

      if (!state.drawingRoad) return;
      const dr = state.drawingRoad;
      const lastPt = dr.points[dr.points.length - 1];

      const hoverB = N.getBuildingAt(state, pt, 14);
      if (
        hoverB &&
        hoverB.id !== dr.fromId &&
        (hoverB.type === 'city' || (hoverB.owner === state.currentPlayer && hoverB.type !== 'mine'))
      ) {
        dr.hoverTargetId = hoverB.id;
      } else {
        dr.hoverTargetId = null;
      }

      if (N.dist(lastPt, pt) >= C.ROAD_SAMPLE_DIST) {
        dr.points.push({ x: pt.x, y: pt.y });
        N.validateDrawingRoad(state, dr);
        if (!dr.isValid) {
          setStatus(dr.invalidReason, 'error');
        } else {
          setStatus(`Dibujando carretera... Coste: ${dr.cost}. Suelta sobre una Fábrica tuya o la Ciudad Central.`, 'info');
        }
      }
    });

    function finishDrawingRoad(e) {
      if (!state.drawingRoad) return;
      const dr = state.drawingRoad;
      state.drawingRoad = null;

      const pt = screenToWorld(e.clientX, e.clientY);
      const targetB = N.getBuildingAt(state, pt, 18);

      if (!targetB || targetB.id === dr.fromId) {
        setStatus('Carretera cancelada. Suelta sobre una Fábrica tuya o la Ciudad Central.', 'info');
        return;
      }
      if (targetB.type !== 'city' && targetB.owner !== state.currentPlayer) {
        A.error();
        setStatus('Solo puedes conectar vías hacia tus propias fábricas o la Ciudad Central.', 'error');
        return;
      }
      if (targetB.type === 'mine') {
        A.error();
        setStatus('Las Minas no pueden recibir entradas, solo enviar producción.', 'error');
        return;
      }
      if (state.roads.some((r) => r.fromId === dr.fromId && r.toId === targetB.id)) {
        A.error();
        setStatus('Ya existe una carretera conectando estos dos edificios.', 'error');
        return;
      }

      // Límite de 1 entrada activa para x² y x³
      if (targetB.type === 'square' || targetB.type === 'cube') {
        const existingIn = state.roads.filter((r) => r.toId === targetB.id && N.isRoadActive(state, r));
        if (existingIn.length >= 1) {
          A.error();
          setStatus('Las fábricas x² y x³ solo aceptan 1 entrada. Destruye su vía actual si deseas cambiarla.', 'error');
          return;
        }
      }

      if (N.wouldCreateCycle(state, dr.fromId, targetB.id)) {
        A.error();
        setStatus('¡Conexión rechazada! No se permiten ciclos entre fábricas.', 'error');
        return;
      }

      dr.hoverTargetId = targetB.id;
      dr.points.push({ x: targetB.x, y: targetB.y });
      N.validateDrawingRoad(state, dr);

      if (!dr.isValid) {
        A.error();
        setStatus(dr.invalidReason || 'No se puede construir la carretera aquí.', 'error');
        return;
      }

      state.players[state.currentPlayer].money -= dr.cost;
      state.roads.push({
        id: state.nextId++,
        fromId: dr.fromId,
        toId: targetB.id,
        points: dr.points,
        cost: dr.cost
      });

      A.road();
      const mid = N.samplePolyline(dr.points, 0.5);
      addFloatingText(mid.x, mid.y - 16, `-${dr.cost}`, '#fbbf24', 20);
      spawnParticles(mid.x, mid.y, 10, ['#cbd5e1', '#fde047', C.PLAYERS[state.currentPlayer].ring], 70, 90);
      N.recalculateNetwork(state);
      updateHUD();

      if (targetB.type === 'city') {
        setStatus(`¡Ruta conectada a la Ciudad Central por ${dr.cost}! Cobrarás cada 5 segundos.`, 'success');
      } else {
        setStatus(`¡Carretera construida por ${dr.cost}! Conecta la salida final a la Ciudad Central para cobrar.`, 'success');
      }
    }

    canvas.addEventListener('pointerup', finishDrawingRoad);
    canvas.addEventListener('pointercancel', () => { state.drawingRoad = null; });
    canvas.addEventListener('pointerleave', () => {
      state.pointerWorld = null;
      state.hoveredRoadId = null;
    });
  }

  // ===========================================================================
  // EVENTOS DE INTERFAZ Y PANTALLA COMPLETA
  // ===========================================================================
  function startNewGame(goal) {
    state.currentPlayer = 1;
    state.cycleCount = 0;
    state.goal = goal;
    state.players[1] = { money: C.STARTING_MONEY, income: 0 };
    state.players[2] = { money: C.STARTING_MONEY, income: 0 };
    state.particles = [];
    state.floatingTexts = [];
    state.drawingRoad = null;
    state.hoveredRoadId = null;
    state.pendingBuyBuildingId = null;
    state.payoutElapsed = 0;
    state.cityPayoutFlash = 0;
    state.paused = false;
    state.started = true;
    state.gameOver = false;
    state.nextId = 1;

    setupInitialMap();
    N.recalculateNetwork(state);
    selectTool('mine');
    updateHUD();
    updatePayoutBar();

    ui.newGameModal.classList.add('hidden');
    ui.victoryModal.classList.add('hidden');
    setStatus('¡Partida iniciada! Ambos empezáis con una Mina de 2 conectada a la Ciudad Central (+2 cada 5s).', 'success');
  }

  function bindUIEvents() {
    ui.toolButtons.forEach((btn) => {
      btn.addEventListener('click', () => selectTool(btn.dataset.tool));
    });

    ui.p1Card.addEventListener('click', () => setActivePlayer(1));
    ui.p2Card.addEventListener('click', () => setActivePlayer(2));
    ui.btnSwitchPlayer.addEventListener('click', () => {
      setActivePlayer(state.currentPlayer === 1 ? 2 : 1);
    });

    ui.btnPause.addEventListener('click', () => {
      state.paused = !state.paused;
      A.click();
      updateHUD();
      updatePayoutBar();
      setStatus(state.paused ? '⏸ Economía de 5 segundos en pausa.' : '▶ Economía reanudada.', 'info');
    });

    ui.btnSound.addEventListener('click', () => {
      const on = A.toggle();
      ui.btnSound.textContent = on ? '🔊' : '🔇';
    });

    ui.btnRules.addEventListener('click', () => { A.click(); ui.rulesModal.classList.remove('hidden'); });
    ui.btnCloseRules.addEventListener('click', () => { A.click(); ui.rulesModal.classList.add('hidden'); });
    ui.btnCloseRulesBottom.addEventListener('click', () => { A.click(); ui.rulesModal.classList.add('hidden'); });

    ui.btnCancelBuy.addEventListener('click', () => { A.click(); ui.buyModal.classList.add('hidden'); });
    ui.btnConfirmBuy.addEventListener('click', confirmBuyBuilding);

    ui.btnNewGame.addEventListener('click', () => { A.click(); ui.newGameModal.classList.remove('hidden'); });

    ui.goalOptions.forEach((btn) => {
      btn.addEventListener('click', () => {
        A.click();
        selectedGoalOption = parseInt(btn.dataset.goal, 10);
        ui.goalOptions.forEach((b) => b.classList.toggle('selected', b === btn));
      });
    });

    ui.btnStartGame.addEventListener('click', () => {
      A.build();
      startNewGame(selectedGoalOption);
    });

    ui.btnPlayAgain.addEventListener('click', () => {
      A.click();
      ui.victoryModal.classList.add('hidden');
      ui.newGameModal.classList.remove('hidden');
    });

    ui.btnContinueFree.addEventListener('click', () => {
      A.click();
      state.goal = 0;
      state.gameOver = false;
      ui.victoryModal.classList.add('hidden');
      updateHUD();
      setStatus('Modo Libre activado. ¡Seguid expandiendo PrimoPolis!', 'info');
    });

    // Pantalla completa
    function syncFullscreen() {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      ui.btnFullscreen.textContent = isFs ? '🗗 Salir' : '⛶ Pantalla';
    }
    ui.btnFullscreen.addEventListener('click', () => {
      const el = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const fn = el.requestFullscreen || el.webkitRequestFullscreen;
        if (fn) Promise.resolve(fn.call(el)).catch(() => {});
      } else {
        const fn = document.exitFullscreen || document.webkitExitFullscreen;
        if (fn) Promise.resolve(fn.call(document)).catch(() => {});
      }
    });
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    syncFullscreen();

    // Atajos de teclado útiles en pizarra / ordenador
    window.addEventListener('keydown', (e) => {
      if (isModalOpen()) return;
      if (e.key === '1') selectTool('mine');
      else if (e.key === '2') selectTool('square');
      else if (e.key === '3') selectTool('cube');
      else if (e.key === '4') selectTool('multiply');
      else if (e.key === '5') selectTool('road');
      else if (e.key === '6' || e.key === 'Delete' || e.key === 'Backspace') selectTool('demolish');
      else if (e.key === '7') selectTool('buy');
      else if (e.key === 'Tab') {
        e.preventDefault();
        setActivePlayer(state.currentPlayer === 1 ? 2 : 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        ui.btnPause.click();
      }
    });
  }

  // ===========================================================================
  // BUCLE PRINCIPAL (60 FPS + TEMPORIZADOR DE 5 SEGUNDOS)
  // ===========================================================================
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (state.cityPayoutFlash > 0) {
      state.cityPayoutFlash = Math.max(0, state.cityPayoutFlash - dt * 1.4);
    }

    if (state.started && !state.paused && !state.gameOver && !isModalOpen()) {
      state.payoutElapsed += dt;
      if (state.payoutElapsed >= C.PAYOUT_INTERVAL_SEC) {
        state.payoutElapsed -= C.PAYOUT_INTERVAL_SEC;
        triggerCityPayout();
      }
      updatePayoutBar();
    }

    R.renderFrame(ctx, canvas, state, view, dt, now / 1000);
    requestAnimationFrame(loop);
  }

  function init() {
    cacheDom();
    renderToolIcons();
    resizeCanvas();
    bindCanvasEvents();
    bindUIEvents();
    setupInitialMap();
    N.recalculateNetwork(state);
    selectTool('mine');
    updateHUD();
    updatePayoutBar();

    window.addEventListener('resize', resizeCanvas);
    requestAnimationFrame(loop);
  }

  window.addEventListener('DOMContentLoaded', init);
})(typeof window !== 'undefined' ? window : globalThis);
