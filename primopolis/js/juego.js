/**
 * primopolis/js/juego.js
 * ============================================================================
 * CONTROLADOR MULTITÁCTIL SIMULTÁNEO DE PRIMOPOLIS (FACTORIZACIÓN EN PRIMOS)
 * - Las minas generan múltiplos de 2, 3, 5 y 7 (compuestos reducibles a primos)
 * - Las fábricas dividen por un número primo: ÷2, ÷3, ÷5 o ÷7
 * - La Ciudad Central solo compra NÚMEROS PRIMOS y paga cada 5 segundos
 * - Ambos jugadores empiezan con una Mina de 2 conectada y juegan a la vez
 *   arrastrando sus construcciones desde el lateral izquierdo (J1) y derecho (J2)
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
    cycleCount: 0,
    goal: 600,
    players: {
      1: { money: C.STARTING_MONEY, income: 0 },
      2: { money: C.STARTING_MONEY, income: 0 }
    },
    deposits: [],
    buildings: [],
    junctions: [],
    roads: [],
    particles: [],
    floatingTexts: [],
    activeDrags: new Map(),
    nextId: 1,
    payoutElapsed: 0,
    cityPayoutFlash: 0,
    paused: false,
    started: false,
    gameOver: false
  };

  const view = { scale: 1, offsetX: 0, offsetY: 0 };
  let selectedGoalOption = 600;
  let lastTime = performance.now();

  let canvas, ctx;
  const ui = {};

  function cacheDom() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    const ids = [
      'p1Money', 'p2Money', 'p1Income', 'p2Income',
      'goalBadge', 'payoutTimerText', 'payoutBarFill',
      'statusBanner', 'btnPause', 'btnSound', 'btnFullscreen',
      'btnRules', 'btnNewGame',
      'newGameModal', 'btnStartGame',
      'rulesModal', 'btnCloseRules', 'btnCloseRulesBottom',
      'victoryModal', 'victoryTitle', 'victorySubtitle',
      'btnContinueFree', 'btnPlayAgain'
    ];
    ids.forEach((id) => {
      ui[id] = document.getElementById(id);
    });
    ui.dragItems = document.querySelectorAll('.drag-item[data-player][data-tool]');
    ui.goalOptions = document.querySelectorAll('.goal-opt');
  }

  function renderDockIcons() {
    ui.dragItems.forEach((btn) => {
      const iconCv = btn.querySelector('canvas.tool-icon');
      if (!iconCv) return;
      if (iconCv.width !== 64) {
        iconCv.width = 64;
        iconCv.height = 64;
      }
      const playerId = parseInt(btn.dataset.player, 10);
      const sprite = S.getToolIcon(btn.dataset.tool, playerId);
      const ictx = iconCv.getContext('2d');
      ictx.imageSmoothingEnabled = true;
      ictx.imageSmoothingQuality = 'high';
      ictx.clearRect(0, 0, iconCv.width, iconCv.height);
      ictx.drawImage(sprite, 0, 0, iconCv.width, iconCv.height);
    });
  }

  if (S && typeof S.onReady === 'function') {
    S.onReady(() => {
      if (ui.dragItems) renderDockIcons();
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

  function isClientInsideCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    );
  }

  function pickUnique(arr, count) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, count);
  }

  // ===========================================================================
  // EFECTOS VISUALES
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
  // MAPA INICIAL: CIUDAD CENTRAL, 2 MINAS DE 2 Y 8 YACIMIENTOS MÚLTIPLOS DE 2,3,5,7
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
    state.junctions = [];
    state.roads = [];

    // 1. Ciudad Central (solo compra números primos)
    const city = {
      id: state.nextId++,
      type: 'city',
      owner: 0,
      x: C.CITY_POS.x,
      y: C.CITY_POS.y,
      pricePaid: 0,
      depositId: null,
      value: 0,
      output: 0,
      outputIsPrime: false,
      formula: 'Compra Primos',
      reachesCity: true,
      deliversDirectlyToCity: false
    };
    state.buildings.push(city);

    // 2. Minas iniciales de 2 para J1 (izquierda) y J2 (derecha) conectadas a la Ciudad
    const startMineCost = C.getMineCost(C.STARTING_VALUE);
    [1, 2].forEach((owner) => {
      const cfg = C.STARTING_MINES[owner];
      const dep = {
        id: state.nextId++,
        x: cfg.x,
        y: cfg.y,
        value: cfg.value,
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
        value: cfg.value,
        output: cfg.value,
        outputIsPrime: true,
        formula: `${cfg.value}`,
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
        cost: Math.max(C.ROAD_MIN_COST, Math.ceil(N.polylineLength(pts) * C.ROAD_COST_PER_PX)),
        builder: owner
      });
    });

    // 3. Elegir 8 yacimientos compuestos equilibrados (4 izquierda, 4 derecha: 2 fáciles, 1 medio, 1 grande)
    const easy4 = pickUnique(C.DEPOSIT_TIERS.easy, 4);
    const mid2 = pickUnique(C.DEPOSIT_TIERS.mid, 2);
    const high2 = pickUnique(C.DEPOSIT_TIERS.high, 2);

    const planned = [
      { value: easy4[0], left: true },
      { value: easy4[1], left: false },
      { value: easy4[2], left: true },
      { value: easy4[3], left: false },
      { value: mid2[0],  left: true },
      { value: mid2[1],  left: false },
      { value: high2[0], left: true },
      { value: high2[1], left: false }
    ];

    const marginX = 115;
    const marginY = 105;
    const minSpacing = 220;

    for (const item of planned) {
      for (let attempt = 0; attempt < 260; attempt++) {
        let x;
        if (attempt < 180) {
          const halfW = C.WORLD_W / 2 - marginX - 50;
          x = item.left
            ? marginX + Math.random() * halfW
            : C.WORLD_W / 2 + 50 + Math.random() * halfW;
        } else {
          x = marginX + Math.random() * (C.WORLD_W - marginX * 2);
        }
        const y = marginY + Math.random() * (C.WORLD_H - marginY * 2);

        if (Math.hypot(x - city.x, y - city.y) < C.CITY_RADIUS + 170) continue;

        let bad = false;
        for (const d of state.deposits) {
          if (Math.hypot(d.x - x, d.y - y) < minSpacing) {
            bad = true;
            break;
          }
        }
        if (bad) continue;

        for (const r of state.roads) {
          for (let s = 0; s < r.points.length - 1; s++) {
            if (N.distToSegment({ x, y }, r.points[s], r.points[s + 1]) < C.DEPOSIT_RADIUS + 70) {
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
          value: item.value,
          mineId: null
        });
        break;
      }
    }
  }

  // ===========================================================================
  // ECONOMÍA POR PERIODOS DE 5 SEGUNDOS
  // ===========================================================================
  function isModalOpen() {
    return (
      !ui.newGameModal.classList.contains('hidden') ||
      !ui.rulesModal.classList.contains('hidden') ||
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
      if (inc1 > 0) addFloatingText(city.x - 56, city.y - 42, `J1 +${C.formatNumber(inc1)}`, '#60a5fa', 24);
      if (inc2 > 0) addFloatingText(city.x + 56, city.y - 42, `J2 +${C.formatNumber(inc2)}`, '#f87171', 24);
      if (inc1 > 0 || inc2 > 0) {
        spawnParticles(city.x, city.y - 12, 16, ['#fef08a', '#fbbf24', '#f59e0b', '#ffffff'], 115, 140);
      }
    }

    if (state.goal > 0 && !state.gameOver) {
      const m1 = state.players[1].money;
      const m2 = state.players[2].money;
      if (m1 >= state.goal || m2 >= state.goal) {
        const winner = m1 >= m2 ? 1 : 2;
        state.gameOver = true;
        state.activeDrags.clear();
        updateHUD();
        A.win();
        ui.victoryTitle.textContent = `¡${C.PLAYERS[winner].name} Gana!`;
        ui.victoryTitle.style.color = C.PLAYERS[winner].ring;
        ui.victorySubtitle.textContent = `Ha acumulado ${C.formatNumber(state.players[winner].money)} monedas vendiendo números primos en la Ciudad Central (Meta: ${C.formatNumber(state.goal)}).`;
        ui.victoryModal.classList.remove('hidden');
        return;
      }
    }

    updateHUD();
  }

  function updateHUD() {
    ui.p1Money.textContent = C.formatNumber(state.players[1].money);
    ui.p2Money.textContent = C.formatNumber(state.players[2].money);
    ui.p1Income.textContent = `+${C.formatNumber(state.players[1].income)} / 5s`;
    ui.p2Income.textContent = `+${C.formatNumber(state.players[2].income)} / 5s`;
    ui.goalBadge.textContent = state.goal > 0 ? `Meta: ${C.formatNumber(state.goal)}` : 'Modo Libre (∞)';

    ui.btnPause.textContent = state.paused ? '▶ Reanudar' : '⏸ Pausa';
    ui.btnPause.classList.toggle('is-paused', state.paused);

    ui.dragItems.forEach((btn) => {
      const pid = parseInt(btn.dataset.player, 10);
      const tool = btn.dataset.tool;
      const money = state.players[pid].money;
      let minCost = 0;
      if (tool === 'mine') minCost = 15;
      else if (C.BUILDING_COSTS[tool]) minCost = C.BUILDING_COSTS[tool];
      btn.classList.toggle('cant-afford', minCost > 0 && money < minCost);
    });
  }

  function updatePayoutBar() {
    const ratio = Math.max(0, Math.min(1, state.payoutElapsed / C.PAYOUT_INTERVAL_SEC));
    const remaining = Math.max(0, C.PAYOUT_INTERVAL_SEC - state.payoutElapsed);
    ui.payoutBarFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    ui.payoutTimerText.textContent = state.paused ? '⏸ Pausa' : `🪙 ${remaining.toFixed(1)}s`;
  }

  // ===========================================================================
  // ACTUALIZACIÓN DE ARRASTRES SIMULTÁNEOS
  // ===========================================================================
  function updateDragState(drag, clientX, clientY) {
    const pt = screenToWorld(clientX, clientY);
    drag.worldPt = pt;
    if (isClientInsideCanvas(clientX, clientY)) {
      drag.everInsideCanvas = true;
    }

    const player = state.players[drag.playerId];

    if (drag.kind === 'place-mine') {
      const dep = N.getDepositAt(state, pt, 24);
      if (dep && !dep.mineId) {
        const cost = C.getMineCost(dep.value);
        drag.hoverDepositId = dep.id;
        drag.snapPt = { x: dep.x, y: dep.y };
        drag.cost = cost;
        if (player.money >= cost) {
          drag.isValid = true;
          drag.reason = '';
        } else {
          drag.isValid = false;
          drag.reason = `Faltan monedas (${cost})`;
        }
      } else {
        drag.hoverDepositId = null;
        drag.snapPt = pt;
        drag.cost = 0;
        drag.isValid = false;
        drag.reason = dep && dep.mineId ? 'Ya tiene mina' : 'Arrastra a un yacimiento';
      }
    } else if (drag.kind === 'place-factory') {
      const cost = C.BUILDING_COSTS[drag.factoryType];
      drag.cost = cost;
      drag.snapPt = pt;
      const check = N.canPlaceFactoryAt(state, pt);
      if (!check.ok) {
        drag.isValid = false;
        drag.reason = check.reason;
      } else if (player.money < cost) {
        drag.isValid = false;
        drag.reason = `Faltan monedas (${cost})`;
      } else {
        drag.isValid = true;
        drag.reason = '';
      }
    } else if (drag.kind === 'demolish') {
      const road = N.getRoadAt(state, pt, C.ROAD_HIT_DIST);
      drag.hoverRoadId = road ? road.id : null;
      drag.canDemolish = road ? N.canDemolishRoad(state, road, drag.playerId) : false;
    } else if (drag.kind === 'buy') {
      const b = N.getBuildingAt(state, pt, 12);
      if (b && b.type !== 'city' && b.owner !== drag.playerId) {
        drag.hoverBuildingId = b.id;
        drag.newPrice = b.pricePaid * 2;
        drag.canAfford = player.money >= drag.newPrice;
      } else {
        drag.hoverBuildingId = null;
        drag.newPrice = 0;
        drag.canAfford = false;
      }
    } else if (drag.kind === 'road') {
      const lastPt = drag.points[drag.points.length - 1];

      let target = null;
      const hoverB = N.getBuildingAt(state, pt, 16);
      if (hoverB && hoverB.id !== drag.fromNodeId && hoverB.type !== 'mine') {
        const allowBuilding =
          hoverB.type === 'city' ||
          drag.fromIsShared ||
          hoverB.owner === drag.playerId;
        if (allowBuilding) {
          target = { kind: hoverB.type === 'city' ? 'city' : 'building', nodeId: hoverB.id, point: { x: hoverB.x, y: hoverB.y } };
          if (drag.fromIsShared && hoverB.owner) {
            drag.playerId = hoverB.owner;
          }
        }
      }
      if (!target) {
        const hoverJ = N.getJunctionAt(state, pt, 16);
        if (hoverJ && hoverJ.id !== drag.fromNodeId) {
          target = { kind: 'junction', nodeId: hoverJ.id, point: { x: hoverJ.x, y: hoverJ.y } };
        }
      }
      if (!target) {
        const excludeRoadId = drag.fromRoadSnap ? drag.fromRoadSnap.roadId : null;
        const snap = N.getRoadSnapAt(state, pt, C.ROAD_SNAP_DIST, excludeRoadId);
        if (snap) {
          target = { kind: 'road-snap', nodeId: null, snap, point: snap.point };
        }
      }
      drag.hoverTarget = target;

      if (N.dist(lastPt, pt) >= C.ROAD_SAMPLE_DIST) {
        drag.points.push({ x: pt.x, y: pt.y });
        N.validateDrawingRoad(state, drag);
      }
    }
  }

  function finishDrag(drag, clientX, clientY) {
    if (drag.buttonEl) {
      drag.buttonEl.classList.remove('dragging');
    }

    const inside = isClientInsideCanvas(clientX, clientY);
    const p = drag.playerId;
    const player = state.players[p];

    if (drag.kind !== 'road' && !inside && !drag.everInsideCanvas) {
      A.click();
      setStatus(`👆 J${p}: mantén pulsado y arrastra la construcción desde tu panel lateral hasta el mapa.`, 'info');
      return;
    }

    if (drag.kind !== 'road' && !inside) {
      return;
    }

    updateDragState(drag, clientX, clientY);

    // 1. Soltar Mina
    if (drag.kind === 'place-mine') {
      if (!drag.isValid || !drag.hoverDepositId) {
        A.error();
        setStatus(`J${p}: ${drag.reason || 'Suelta la Mina sobre un yacimiento libre.'}`, 'error');
        return;
      }
      const dep = state.deposits.find((d) => d.id === drag.hoverDepositId);
      if (!dep || dep.mineId) return;
      const cost = C.getMineCost(dep.value);
      if (player.money < cost) {
        A.error();
        setStatus(`J${p} necesita ${cost} monedas para la Mina de ${dep.value}.`, 'error');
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
        value: dep.value,
        output: dep.value,
        outputIsPrime: C.isPrime(dep.value),
        formula: `${dep.value}`,
        reachesCity: false,
        deliversDirectlyToCity: false
      };
      dep.mineId = b.id;
      state.buildings.push(b);
      A.build();
      spawnParticles(b.x, b.y, 14, ['#fde047', '#cbd5e1', C.PLAYERS[p].ring], 90, 120);
      addFloatingText(b.x, b.y - 32, `J${p} -${cost}`, '#fbbf24', 22);
      N.recalculateNetwork(state);
      updateHUD();
      setStatus(`¡J${p} construyó Mina de ${dep.value}! Pásalo por fábricas ÷2, ÷3, ÷5 o ÷7 hasta obtener un número primo.`, 'success');
      return;
    }

    // 2. Soltar Fábrica Divisora (÷2, ÷3, ÷5, ÷7)
    if (drag.kind === 'place-factory') {
      if (!drag.isValid) {
        A.error();
        setStatus(`J${p}: ${drag.reason || 'No se puede construir ahí.'}`, 'error');
        return;
      }
      const cost = C.BUILDING_COSTS[drag.factoryType];
      if (player.money < cost) {
        A.error();
        setStatus(`J${p} no tiene ${cost} monedas para esta fábrica.`, 'error');
        return;
      }
      const pt = drag.snapPt;
      player.money -= cost;
      const b = {
        id: state.nextId++,
        type: drag.factoryType,
        owner: p,
        x: pt.x,
        y: pt.y,
        pricePaid: cost,
        depositId: null,
        value: null,
        output: 0,
        outputIsPrime: false,
        formula: '',
        reachesCity: false,
        deliversDirectlyToCity: false
      };
      state.buildings.push(b);
      A.build();
      spawnParticles(b.x, b.y, 16, ['#e2e8f0', '#38bdf8', C.PLAYERS[p].ring], 95, 110);
      addFloatingText(b.x, b.y - 32, `J${p} -${cost}`, '#fbbf24', 22);
      N.recalculateNetwork(state);
      updateHUD();
      setStatus(`¡J${p} construyó ${C.BUILDING_NAMES[b.type]}! Conecta la entrada y lleva el resultado primo a la Ciudad Central.`, 'success');
      return;
    }

    // 3. Soltar Dinamita (Destruir Vía)
    if (drag.kind === 'demolish') {
      const road = state.roads.find((r) => r.id === drag.hoverRoadId);
      if (!road) {
        A.error();
        setStatus(`J${p}: suelta 🧨 directamente sobre una carretera para destruirla.`, 'error');
        return;
      }
      if (!N.canDemolishRoad(state, road, p)) {
        A.error();
        setStatus(`J${p}: solo puedes destruir carreteras construidas por ti o conectadas a tus edificios.`, 'error');
        return;
      }
      state.roads = state.roads.filter((r) => r.id !== road.id);
      N.cleanupJunctions(state);
      A.demolish();
      const samples = Math.min(8, Math.max(3, Math.floor((road.length || 120) / 50)));
      for (let i = 1; i <= samples; i++) {
        const sp = N.samplePolyline(road.points, i / (samples + 1));
        spawnParticles(sp.x, sp.y, 7, ['#94a3b8', '#cbd5e1', '#f97316', '#78350f', '#fde047'], 95, 160);
      }
      const mid = N.samplePolyline(road.points, 0.5);
      addFloatingText(mid.x, mid.y - 12, `J${p} 💥 VÍA DESTRUIDA`, '#f87171', 20);
      N.recalculateNetwork(state);
      updateHUD();
      setStatus(`J${p} destruyó una carretera.`, 'success');
      return;
    }

    // 4. Soltar Compra Hostil (×2)
    if (drag.kind === 'buy') {
      const b = N.getBuildingById(state, drag.hoverBuildingId);
      if (!b || b.type === 'city' || b.owner === p) {
        A.error();
        setStatus(`J${p}: suelta 💰 sobre una Mina o Fábrica del rival para comprarla al doble.`, 'error');
        return;
      }
      const newPrice = b.pricePaid * 2;
      if (player.money < newPrice) {
        A.error();
        setStatus(`J${p} necesita ${C.formatNumber(newPrice)} monedas para comprar ese edificio.`, 'error');
        return;
      }
      player.money -= newPrice;
      b.owner = p;
      b.pricePaid = newPrice;
      A.buy();
      spawnParticles(b.x, b.y, 18, ['#fde047', '#f59e0b', C.PLAYERS[p].ring, '#ffffff'], 115, 120);
      addFloatingText(b.x, b.y - 36, `J${p} ¡COMPRADO! -${C.formatNumber(newPrice)}`, '#fde047', 23);
      N.recalculateNetwork(state);
      updateHUD();
      setStatus(`¡J${p} compró un edificio rival por ${C.formatNumber(newPrice)} monedas!`, 'success');
      return;
    }

    // 5. Completar Carretera Compartida
    if (drag.kind === 'road') {
      const target = drag.hoverTarget;
      if (!target) {
        setStatus('Carretera cancelada. Suelta sobre una Fábrica, la Ciudad Central u otra carretera.', 'info');
        return;
      }

      drag.points.push({ x: target.point.x, y: target.point.y });
      N.validateDrawingRoad(state, drag);
      if (!drag.isValid) {
        A.error();
        setStatus(drag.invalidReason || 'No se puede construir la carretera.', 'error');
        return;
      }

      const payer = drag.playerId;
      if (state.players[payer].money < drag.cost) {
        A.error();
        setStatus(`Saldo insuficiente de J${payer} (Coste carretera: ${drag.cost}).`, 'error');
        return;
      }

      // Cada fábrica divisora acepta 1 entrada directa
      if (target.kind === 'building') {
        const targetB = N.getBuildingById(state, target.nodeId);
        if (targetB && C.isFactoryType(targetB.type)) {
          const directIn = state.roads.filter((r) => r.toId === targetB.id);
          if (directIn.length >= 1) {
            A.error();
            setStatus('Cada fábrica divisora acepta 1 carretera de entrada. Destruye su vía actual si deseas cambiarla.', 'error');
            return;
          }
        }
      }

      const checkFromId = drag.fromNodeId || (drag.fromRoadSnap ? drag.fromRoadSnap.road.toId : null);
      const checkToId = target.nodeId || (target.snap ? target.snap.road.fromId : null);
      if (checkFromId && checkToId && N.wouldCreateCycle(state, checkFromId, checkToId)) {
        A.error();
        setStatus('Conexión rechazada: crearía un ciclo cerrado en las carreteras.', 'error');
        return;
      }

      let fromId = drag.fromNodeId;
      if (!fromId && drag.fromRoadSnap) {
        const jStart = N.splitRoadWithJunction(state, drag.fromRoadSnap);
        if (!jStart) return;
        fromId = jStart.id;
        drag.points[0] = { x: jStart.x, y: jStart.y };
      }

      let toId = target.nodeId;
      let createdJunction = false;
      if (!toId && target.snap) {
        const freshSnap = N.getRoadSnapAt(state, target.point, C.ROAD_SNAP_DIST + 10);
        if (!freshSnap) {
          A.error();
          setStatus('No se pudo crear el empalme de carretera.', 'error');
          return;
        }
        const jEnd = N.splitRoadWithJunction(state, freshSnap);
        if (!jEnd) return;
        toId = jEnd.id;
        createdJunction = true;
        drag.points[drag.points.length - 1] = { x: jEnd.x, y: jEnd.y };
      }

      if (!fromId || !toId || fromId === toId) return;

      if (state.roads.some((r) => r.fromId === fromId && r.toId === toId)) {
        A.error();
        setStatus('Ya existe una carretera entre esos dos puntos.', 'error');
        return;
      }

      if (N.wouldCreateCycle(state, fromId, toId)) {
        N.cleanupJunctions(state);
        A.error();
        setStatus('Conexión rechazada: no se permiten ciclos cerrados.', 'error');
        return;
      }

      state.players[payer].money -= drag.cost;
      state.roads.push({
        id: state.nextId++,
        fromId,
        toId,
        points: drag.points,
        cost: drag.cost,
        builder: payer
      });

      A.road();
      const mid = N.samplePolyline(drag.points, 0.5);
      addFloatingText(mid.x, mid.y - 16, `J${payer} -${drag.cost}`, '#fbbf24', 20);
      spawnParticles(mid.x, mid.y, 10, ['#cbd5e1', '#fde047', C.PLAYERS[payer].ring], 75, 90);
      N.recalculateNetwork(state);
      updateHUD();

      // Feedback pedagógico inmediato según el resultado matemático
      const fromNode = N.getBuildingById(state, fromId);
      const toNode = N.getBuildingById(state, toId);

      if (toNode && toNode.divisionError) {
        A.error();
        setStatus(`⚠ División no exacta en ${C.BUILDING_NAMES[toNode.type]} (${toNode.formula}). Prueba otro divisor primo.`, 'error');
      } else if (fromNode && fromNode.rejectedByCity) {
        setStatus(`⚠ ${fromNode.output} NO es primo: la Ciudad Central solo compra números primos. ¡Divídelo antes con ÷2, ÷3, ÷5 o ÷7!`, 'error');
      } else if (createdJunction || target.kind === 'junction') {
        setStatus(`¡Empalme de carretera compartida creado por J${payer} (-${drag.cost})!`, 'success');
      } else if (target.kind === 'city') {
        setStatus(`¡Número primo conectado a la Ciudad Central por J${payer} (-${drag.cost})! Cobrará cada 5s.`, 'success');
      } else if (toNode && toNode.outputIsPrime) {
        setStatus(`¡Genial! ${toNode.formula} es PRIMO ★. ¡Llévalo ahora a la Ciudad Central para cobrar!`, 'success');
      } else {
        setStatus(`¡Carretera construida por J${payer} (-${drag.cost})!`, 'success');
      }
    }
  }

  // ===========================================================================
  // EVENTOS MULTITÁCTILES
  // ===========================================================================
  function bindPointerEvents() {
    ui.dragItems.forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        if (state.gameOver || isModalOpen()) return;
        e.preventDefault();

        const playerId = parseInt(btn.dataset.player, 10);
        const tool = btn.dataset.tool;
        const pt = screenToWorld(e.clientX, e.clientY);

        let drag = null;
        if (tool === 'mine') {
          drag = {
            kind: 'place-mine',
            playerId,
            buttonEl: btn,
            worldPt: pt,
            snapPt: pt,
            hoverDepositId: null,
            cost: 0,
            isValid: false,
            reason: 'Arrastra a un yacimiento',
            everInsideCanvas: false
          };
        } else if (C.isFactoryType(tool)) {
          drag = {
            kind: 'place-factory',
            factoryType: tool,
            playerId,
            buttonEl: btn,
            worldPt: pt,
            snapPt: pt,
            cost: C.BUILDING_COSTS[tool],
            isValid: false,
            reason: 'Arrastra al mapa',
            everInsideCanvas: false
          };
        } else if (tool === 'demolish') {
          drag = {
            kind: 'demolish',
            playerId,
            buttonEl: btn,
            worldPt: pt,
            hoverRoadId: null,
            canDemolish: false,
            everInsideCanvas: false
          };
        } else if (tool === 'buy') {
          drag = {
            kind: 'buy',
            playerId,
            buttonEl: btn,
            worldPt: pt,
            hoverBuildingId: null,
            newPrice: 0,
            canAfford: false,
            everInsideCanvas: false
          };
        }

        if (drag) {
          btn.classList.add('dragging');
          state.activeDrags.set(e.pointerId, drag);
          A.click();
        }
      });
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (state.gameOver || isModalOpen()) return;
      e.preventDefault();
      const pt = screenToWorld(e.clientX, e.clientY);

      const fromB = N.getBuildingAt(state, pt, 12);
      if (fromB) {
        if (fromB.type === 'city') {
          A.click();
          setStatus(
            `🏙️ Ciudad Central: solo compra NÚMEROS PRIMOS cada 5s (J1 +${C.formatNumber(state.players[1].income)} | J2 +${C.formatNumber(state.players[2].income)}).`,
            'info'
          );
          return;
        }
        if (N.hasOutgoingRoad(state, fromB.id)) {
          A.error();
          setStatus(`Ese edificio de J${fromB.owner} ya tiene carretera de salida. Usa 🧨 Destruir Vía o conéctate desde un empalme.`, 'error');
          return;
        }
        state.activeDrags.set(e.pointerId, {
          kind: 'road',
          playerId: fromB.owner,
          fromNodeId: fromB.id,
          fromRoadSnap: null,
          fromIsShared: false,
          points: [{ x: fromB.x, y: fromB.y }],
          hoverTarget: null,
          cost: C.ROAD_MIN_COST,
          isValid: true,
          invalidReason: ''
        });
        A.click();
        return;
      }

      const fromJ = N.getJunctionAt(state, pt, 16);
      if (fromJ) {
        const defaultPayer = pt.x <= C.WORLD_W / 2 ? 1 : 2;
        state.activeDrags.set(e.pointerId, {
          kind: 'road',
          playerId: defaultPayer,
          fromNodeId: fromJ.id,
          fromRoadSnap: null,
          fromIsShared: true,
          points: [{ x: fromJ.x, y: fromJ.y }],
          hoverTarget: null,
          cost: C.ROAD_MIN_COST,
          isValid: true,
          invalidReason: ''
        });
        A.click();
        return;
      }

      const snap = N.getRoadSnapAt(state, pt, C.ROAD_SNAP_DIST);
      if (snap) {
        const defaultPayer = snap.road.builder || (pt.x <= C.WORLD_W / 2 ? 1 : 2);
        state.activeDrags.set(e.pointerId, {
          kind: 'road',
          playerId: defaultPayer,
          fromNodeId: null,
          fromRoadSnap: snap,
          fromIsShared: true,
          points: [{ x: snap.point.x, y: snap.point.y }],
          hoverTarget: null,
          cost: C.ROAD_MIN_COST,
          isValid: true,
          invalidReason: ''
        });
        A.click();
      }
    });

    window.addEventListener('pointermove', (e) => {
      const drag = state.activeDrags.get(e.pointerId);
      if (!drag) return;
      updateDragState(drag, e.clientX, e.clientY);
    });

    function onPointerEnd(e) {
      const drag = state.activeDrags.get(e.pointerId);
      if (!drag) return;
      state.activeDrags.delete(e.pointerId);
      finishDrag(drag, e.clientX, e.clientY);
    }

    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', (e) => {
      const drag = state.activeDrags.get(e.pointerId);
      if (!drag) return;
      if (drag.buttonEl) drag.buttonEl.classList.remove('dragging');
      state.activeDrags.delete(e.pointerId);
    });
  }

  // ===========================================================================
  // CONTROLES DE INTERFAZ Y PARTIDA
  // ===========================================================================
  function startNewGame(goal) {
    state.cycleCount = 0;
    state.goal = goal;
    state.players[1] = { money: C.STARTING_MONEY, income: 0 };
    state.players[2] = { money: C.STARTING_MONEY, income: 0 };
    state.particles = [];
    state.floatingTexts = [];
    state.activeDrags.clear();
    state.payoutElapsed = 0;
    state.cityPayoutFlash = 0;
    state.paused = false;
    state.started = true;
    state.gameOver = false;
    state.nextId = 1;

    setupInitialMap();
    N.recalculateNetwork(state);
    updateHUD();
    updatePayoutBar();

    ui.newGameModal.classList.add('hidden');
    ui.victoryModal.classList.add('hidden');
    setStatus('¡A factorizar! Extraed múltiplos de 2, 3, 5 y 7, divididlos hasta obtener PRIMOS y vendedlos en la Ciudad Central.', 'success');
  }

  function bindUIEvents() {
    ui.btnPause.addEventListener('click', () => {
      state.paused = !state.paused;
      A.click();
      updateHUD();
      updatePayoutBar();
      setStatus(state.paused ? '⏸ Pagos cada 5 segundos en pausa.' : '▶ Economía reanudada.', 'info');
    });

    ui.btnSound.addEventListener('click', () => {
      const on = A.toggle();
      ui.btnSound.textContent = on ? '🔊' : '🔇';
    });

    ui.btnRules.addEventListener('click', () => { A.click(); ui.rulesModal.classList.remove('hidden'); });
    ui.btnCloseRules.addEventListener('click', () => { A.click(); ui.rulesModal.classList.add('hidden'); });
    ui.btnCloseRulesBottom.addEventListener('click', () => { A.click(); ui.rulesModal.classList.add('hidden'); });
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
      setStatus('Modo Libre activado. ¡Seguid factorizando y expandiendo PrimoPolis!', 'info');
    });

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

    window.addEventListener('keydown', (e) => {
      if (isModalOpen()) return;
      if (e.key === ' ') {
        e.preventDefault();
        ui.btnPause.click();
      }
    });
  }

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
    renderDockIcons();
    resizeCanvas();
    bindPointerEvents();
    bindUIEvents();
    setupInitialMap();
    N.recalculateNetwork(state);
    updateHUD();
    updatePayoutBar();

    window.addEventListener('resize', resizeCanvas);
    requestAnimationFrame(loop);
  }

  window.addEventListener('DOMContentLoaded', init);
})(typeof window !== 'undefined' ? window : globalThis);
