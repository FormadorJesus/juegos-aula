/**
 * invasion_alien/js/juego.js
 * ============================================================================
 * CONTROLADOR PRINCIPAL DE "INVASIÓN ALIEN: TORRES DE ENERGÍA"
 * ============================================================================
 */
(function (root) {
  'use strict';

  const CFG = root.ALIEN_CONFIG;
  const Audio16 = root.Audio16Bit;
  const Art = root.AlienPixelArt;
  const Fondos = root.AlienFondos;
  const { PixelParticles } = root.PixelEngine;

  const RECORDS_STORAGE_KEY = 'invasion_alien_records_v1';
  const MAX_RECORDS_PER_LEVEL = 10;
  const LETTER_KEYS = ['A', 'B', 'C', 'D'];
  const FIRE_KEYS = ['Q', 'W', 'E', 'R'];

  // ===========================================================================
  // UTILIDADES
  // ===========================================================================
  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(sec) {
    const safe = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(safe / 60);
    const rem = safe - mins * 60;
    const secs = Math.floor(rem);
    const tenths = Math.floor((rem - secs) * 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }

  function getTowerDamage(tower) {
    const up = tower.upgrades || {};
    const base = 2 + (up.power || 0) - (up.cryo > 0 ? 1 : 0);
    return Math.max(1, base);
  }

  root.AlienGameHelpers = { getTowerDamage };

  // ===========================================================================
  // ESTADO DE CONFIGURACIÓN Y PARTIDA
  // ===========================================================================
  const setupState = {
    participantCount: 1,
    difficultyId: 'estandar',
    backgroundId: 'base_lunar',
    paletteId: 'cobalto',
    towerModelId: 'centinela',
    defenders: [
      { name: CFG.nombresDefecto[0], emblem: '⭐' },
      { name: CFG.nombresDefecto[1], emblem: '⚡' },
      { name: CFG.nombresDefecto[2], emblem: '🛡️' },
      { name: CFG.nombresDefecto[3], emblem: '🚀' }
    ]
  };

  let selectorEjercicios = null;
  let animRafId = null;
  let lastFrameTs = 0;

  const game = {
    active: false,
    paused: false,
    manualPaused: false,
    gameOver: false,
    elapsed: 0,
    wave: 1,
    nextSpawnTimer: 1.2,
    bossSpawnedWave: 0,
    dangerBeepCooldown: 0,
    energy: 0,
    maxEnergy: CFG.maxEnergy,
    points: 0,
    totalPointsEarned: 0,
    kills: 0,
    answeredTotal: 0,
    answeredCorrect: 0,
    streak: 0,
    bestStreak: 0,
    activeDefenderIdx: 0,
    questionLocked: false,
    currentExercise: null,
    questionTimerId: null,
    bannerTimer: 0,
    hoverLane: -1,

    // Animación de turbina
    turbineRpm: 0.24,
    turbineAngle: 0,
    energyPulse: 0,
    stallFlash: 0,
    turbineParticles: new PixelParticles(),

    // Entidades del campo de batalla
    backgroundId: 'base_lunar',
    palette: CFG.paletas[0],
    towerModel: 'centinela',
    towers: [],
    aliens: [],
    projectiles: [],
    chainArcs: [],
    popups: [],
    scheduledShots: [],
    particles: new PixelParticles(),
    nextAlienId: 1
  };

  // Estado de modales auxiliares
  const uiState = {
    upgradeLane: 0,
    upgradeOpen: false,
    recordsOpen: false,
    recordsLevel: '1eso',
    confirmClearUntil: 0,
    bgPreviewCanvases: []
  };

  // ===========================================================================
  // RÉCORDS EN LOCALSTORAGE (POR CURSO/NIVEL)
  // ===========================================================================
  function getActiveNivelId() {
    if (selectorEjercicios) {
      return selectorEjercicios.getConfig().nivel || '1eso';
    }
    return '1eso';
  }

  function getNivelLabel(nivelId) {
    const api = root.BancoMatematicas;
    return (api && api.NIVELES[nivelId]) ? api.NIVELES[nivelId].label : nivelId;
  }

  function loadAllRecords() {
    try {
      const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (_) {}
    return {};
  }

  function saveAllRecords(store) {
    try {
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  function getRecordsForLevel(nivelId) {
    const store = loadAllRecords();
    const list = Array.isArray(store[nivelId]) ? store[nivelId] : [];
    return list.slice().sort((a, b) => (b.time - a.time) || (b.kills - a.kills));
  }

  function saveRunRecord(entry) {
    const nivelId = getActiveNivelId();
    const store = loadAllRecords();
    const prevList = Array.isArray(store[nivelId]) ? store[nivelId] : [];
    const prevBest = prevList.length ? prevList[0].time : 0;

    const merged = [...prevList, entry]
      .sort((a, b) => (b.time - a.time) || (b.kills - a.kills))
      .slice(0, MAX_RECORDS_PER_LEVEL);

    store[nivelId] = merged;
    saveAllRecords(store);

    const isNewRecord = entry.time > prevBest + 0.05;
    return { isNewRecord, rank: merged.findIndex((r) => r.id === entry.id) + 1, list: merged };
  }

  function getTeamDisplayName() {
    const active = setupState.defenders.slice(0, setupState.participantCount);
    const names = active.map((d, i) => (d.name || '').trim() || CFG.nombresDefecto[i]);
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} y ${names[1]}`;
    return `${names[0]} +${names.length - 1}`;
  }

  // ===========================================================================
  // ACTUALIZACIÓN DE CABECERA Y RESUMEN DE EJERCICIOS
  // ===========================================================================
  function syncExerciseSummary() {
    if (!selectorEjercicios) return;
    const resumen = selectorEjercicios.getResumen();
    const detallado = selectorEjercicios.getResumenDetallado();
    const nivelId = getActiveNivelId();
    const nivelLabel = getNivelLabel(nivelId);

    document.getElementById('brand-sub').textContent = `Colonia LV-426 · Defensa Táctica · ${resumen}`;
    document.getElementById('setup-config-summary').innerHTML = `Banco activo: <strong>${escapeHtml(detallado)}</strong>`;

    const top = getRecordsForLevel(nivelId)[0];
    const setupRecEl = document.getElementById('setup-best-record');
    if (top) {
      setupRecEl.textContent = `🏆 Récord (${nivelLabel}): ${formatTime(top.time)} · ${top.name}`;
    } else {
      setupRecEl.textContent = `🏆 Récord (${nivelLabel}): Sin récord aún`;
    }

    const hudBest = document.getElementById('hud-best');
    if (hudBest) {
      hudBest.textContent = top ? formatTime(top.time) : '--:--';
    }
  }

  // ===========================================================================
  // PANTALLA 1: RENDER DE CONFIGURACIÓN Y PERSONALIZACIÓN
  // ===========================================================================
  function renderSetupControls() {
    // 1. Selector 1 a 4 defensores
    const countRow = document.getElementById('participant-count-row');
    countRow.innerHTML = [1, 2, 3, 4].map((n) => `
      <button type="button" class="seg-btn ${setupState.participantCount === n ? 'active' : ''}" data-pcount="${n}">
        ${n === 1 ? '1 Defensor' : `${n} Defensores (Relevo)`}
      </button>
    `).join('');
    countRow.querySelectorAll('[data-pcount]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setupState.participantCount = Number(btn.dataset.pcount);
        Audio16.playSelect();
        renderSetupControls();
      });
    });

    // 2. Velocidad base
    const diffRow = document.getElementById('difficulty-row');
    diffRow.innerHTML = CFG.dificultades.map((d) => `
      <button type="button" class="seg-btn ${setupState.difficultyId === d.id ? 'active' : ''}" data-diff="${d.id}">
        ${escapeHtml(d.label)}
      </button>
    `).join('');
    const activeDiff = CFG.dificultades.find((d) => d.id === setupState.difficultyId) || CFG.dificultades[1];
    document.getElementById('difficulty-desc').textContent = activeDiff.desc;

    diffRow.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setupState.difficultyId = btn.dataset.diff;
        Audio16.playSelect();
        renderSetupControls();
      });
    });

    // 3. Paletas de color
    const palRow = document.getElementById('palette-row');
    palRow.innerHTML = CFG.paletas.map((p) => `
      <button type="button" class="swatch-btn ${setupState.paletteId === p.id ? 'active' : ''}" data-pal="${p.id}">
        <span class="swatch-dot" style="background:${p.main}"></span>
        <span>${escapeHtml(p.nombre)}</span>
      </button>
    `).join('');
    palRow.querySelectorAll('[data-pal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setupState.paletteId = btn.dataset.pal;
        Audio16.playSelect();
        renderSetupControls();
      });
    });

    // 4. Modelos de torreta
    const modelRow = document.getElementById('model-row');
    modelRow.innerHTML = CFG.modelosTorre.map((m) => `
      <button type="button" class="seg-btn ${setupState.towerModelId === m.id ? 'active' : ''}" data-model="${m.id}">
        ${m.icono} ${escapeHtml(m.nombre)}
      </button>
    `).join('');
    const activeModel = CFG.modelosTorre.find((m) => m.id === setupState.towerModelId) || CFG.modelosTorre[0];
    document.getElementById('preview-model-name').textContent = activeModel.nombre.toUpperCase();
    document.getElementById('preview-model-desc').textContent = activeModel.desc;

    modelRow.querySelectorAll('[data-model]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setupState.towerModelId = btn.dataset.model;
        Audio16.playSelect();
        renderSetupControls();
      });
    });

    // 5. Tarjetas de nombres/emblemas de los defensores activos
    const defList = document.getElementById('defenders-list');
    defList.innerHTML = setupState.defenders.slice(0, setupState.participantCount).map((def, idx) => `
      <div class="defender-edit-card">
        <div class="defender-edit-head">
          <span>${setupState.participantCount === 1 ? 'Comandante de Base' : `Defensor ${idx + 1}`}</span>
          <span>${def.emblem}</span>
        </div>
        <input type="text" class="defender-name-input" maxlength="20" data-def-name="${idx}" value="${escapeHtml(def.name)}" aria-label="Nombre del defensor ${idx + 1}" />
        <div class="emblem-picker">
          ${CFG.emblemas.map((em) => `
            <button type="button" class="emblem-btn ${def.emblem === em.icono ? 'active' : ''}" data-def-emblem="${idx}" data-em="${em.icono}" title="${escapeHtml(em.nombre)}">
              ${em.icono}
            </button>
          `).join('')}
        </div>
      </div>
    `).join('');

    defList.querySelectorAll('[data-def-name]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = Number(inp.dataset.defName);
        setupState.defenders[idx].name = inp.value;
      });
    });
    defList.querySelectorAll('[data-def-emblem]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.defEmblem);
        setupState.defenders[idx].emblem = btn.dataset.em;
        Audio16.playClick();
        renderSetupControls();
      });
    });
  }

  function renderBackgroundsGrid() {
    const grid = document.getElementById('backgrounds-grid');
    const bgs = Fondos.list();
    grid.innerHTML = bgs.map((bg) => `
      <button type="button" class="bg-card ${setupState.backgroundId === bg.id ? 'active' : ''}" data-bg-id="${bg.id}">
        <canvas class="bg-preview-canvas" data-bg-preview="${bg.id}" width="320" height="180"></canvas>
        <div class="bg-card-meta">
          <div class="bg-card-title">${bg.icono} ${escapeHtml(bg.nombre)}</div>
          <div class="bg-card-sub">${escapeHtml(bg.subtitulo)}</div>
        </div>
      </button>
    `).join('');

    uiState.bgPreviewCanvases = Array.from(grid.querySelectorAll('[data-bg-preview]'));
    grid.querySelectorAll('[data-bg-id]').forEach((card) => {
      card.addEventListener('click', () => {
        setupState.backgroundId = card.dataset.bgId;
        Audio16.playSelect();
        grid.querySelectorAll('[data-bg-id]').forEach((c) => c.classList.toggle('active', c === card));
      });
    });
  }

  // ===========================================================================
  // INICIO Y REINICIO DE PARTIDA
  // ===========================================================================
  function createInitialTowers() {
    const towers = [];
    for (let i = 0; i < CFG.laneCount; i++) {
      towers.push({
        lane: i,
        recoil: 0,
        muzzleFlash: 0,
        upgrades: {
          power: 0,
          cryo: 0,
          poison: 0,
          linkLeft: 0,
          linkRight: 0,
          pierce: 0
        }
      });
    }
    return towers;
  }

  function startGame() {
    clearTimeout(game.questionTimerId);
    const pal = CFG.paletas.find((p) => p.id === setupState.paletteId) || CFG.paletas[0];

    game.active = true;
    game.paused = false;
    game.manualPaused = false;
    game.gameOver = false;
    game.elapsed = 0;
    game.wave = 1;
    game.nextSpawnTimer = 1.2;
    game.bossSpawnedWave = 0;
    game.dangerBeepCooldown = 0;
    game.energy = 0;
    game.points = 0;
    game.totalPointsEarned = 0;
    game.kills = 0;
    game.answeredTotal = 0;
    game.answeredCorrect = 0;
    game.streak = 0;
    game.bestStreak = 0;
    game.activeDefenderIdx = 0;
    game.questionLocked = false;
    game.bannerTimer = 0;
    game.hoverLane = -1;

    game.turbineRpm = 0.24;
    game.turbineAngle = 0;
    game.energyPulse = 0;
    game.stallFlash = 0;
    game.turbineParticles.clear();

    game.backgroundId = setupState.backgroundId;
    game.palette = pal;
    game.towerModel = setupState.towerModelId;
    game.towers = createInitialTowers();
    game.aliens = [];
    game.projectiles = [];
    game.chainArcs = [];
    game.popups = [];
    game.scheduledShots = [];
    game.particles.clear();
    game.nextAlienId = 1;

    // Mostrar pantalla de juego
    document.body.classList.add('is-playing');
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('play-screen').classList.remove('hidden');
    document.getElementById('gameover-modal').classList.add('hidden');
    document.getElementById('reset-modal').classList.add('hidden');
    document.getElementById('upgrade-modal').classList.add('hidden');
    document.getElementById('pause-overlay').classList.add('hidden');
    uiState.upgradeOpen = false;

    syncExerciseSummary();
    updateDefenderHeader();
    renderTowersDeck();
    updateHud();
    loadNextExercise();
    showFieldBanner('🛸 ¡OLEADA 1 · DEFIENDE LA BASE!', false);
    Audio16.playStart();
  }

  function backToSetup() {
    clearTimeout(game.questionTimerId);
    game.active = false;
    game.paused = false;
    game.gameOver = false;
    uiState.upgradeOpen = false;
    document.body.classList.remove('is-playing');
    document.getElementById('play-screen').classList.add('hidden');
    document.getElementById('gameover-modal').classList.add('hidden');
    document.getElementById('reset-modal').classList.add('hidden');
    document.getElementById('upgrade-modal').classList.add('hidden');
    document.getElementById('setup-screen').classList.remove('hidden');
    syncExerciseSummary();
  }

  // ===========================================================================
  // PAUSA INTELIGENTE
  // ===========================================================================
  function setPaused(val, isManual) {
    if (!game.active || game.gameOver) return;
    game.paused = Boolean(val);
    if (isManual) game.manualPaused = game.paused;
    document.getElementById('pause-icon').textContent = game.paused ? '▶' : '⏸️';
    document.getElementById('pause-text').textContent = game.paused ? 'Seguir' : 'Pausa';
    const overlay = document.getElementById('pause-overlay');
    overlay.classList.toggle('hidden', !game.paused || uiState.upgradeOpen || uiState.recordsOpen);
  }

  function toggleManualPause() {
    if (!game.active || game.gameOver || uiState.upgradeOpen) return;
    Audio16.playClick();
    setPaused(!game.paused, true);
  }

  // ===========================================================================
  // MOTOR DE PREGUNTAS Y TURBINA GENERADORA (LADO IZQUIERDO)
  // ===========================================================================
  function updateDefenderHeader() {
    const idx = game.activeDefenderIdx % setupState.participantCount;
    const def = setupState.defenders[idx] || { name: CFG.nombresDefecto[0], emblem: '⭐' };
    const name = (def.name || '').trim() || CFG.nombresDefecto[idx];
    document.getElementById('active-defender-name').textContent = setupState.participantCount > 1
      ? `Turno: ${name}`
      : name;
    document.getElementById('active-defender-emblem').textContent = def.emblem || '⭐';
    const dot = document.getElementById('active-defender-dot');
    dot.style.background = game.palette.glow;
    dot.style.boxShadow = `0 0 8px ${game.palette.glow}`;
  }

  function loadNextExercise() {
    if (!selectorEjercicios) return;
    let ex;
    try {
      ex = selectorEjercicios.solicitarEjercicio();
    } catch (_) {
      ex = {
        temaLabel: 'Números Enteros',
        nivelLabel: '1.º ESO',
        tipoLabel: 'Operación',
        enunciado: 'Calcula: 8 + 7',
        opciones: ['13', '15', '16', '14'],
        indiceCorrecto: 1,
        respuestaCorrecta: '15'
      };
    }

    game.currentExercise = ex;
    game.questionLocked = false;

    const tagsEl = document.getElementById('exercise-tags');
    tagsEl.innerHTML = `
      <span class="ex-tag">${escapeHtml(ex.temaLabel || 'Matemáticas')}</span>
      <span class="ex-tag">${escapeHtml(ex.nivelLabel || '')}</span>
      <span class="ex-tag">${escapeHtml(ex.tipoLabel || '')}</span>
    `;
    document.getElementById('math-prompt').textContent = ex.enunciado;

    const grid = document.getElementById('options-grid');
    grid.innerHTML = ex.opciones.map((opt, idx) => `
      <button type="button" class="opt-btn" data-opt-idx="${idx}">
        <span class="opt-key">${LETTER_KEYS[idx]}</span>
        <span>${escapeHtml(opt)}</span>
      </button>
    `).join('');

    grid.querySelectorAll('[data-opt-idx]').forEach((btn) => {
      btn.addEventListener('click', () => handleAnswer(Number(btn.dataset.optIdx)));
    });
  }

  function handleAnswer(selectedIndex) {
    if (!game.active || game.gameOver || game.paused || game.questionLocked || !game.currentExercise) return;

    game.questionLocked = true;
    game.answeredTotal++;

    const ex = game.currentExercise;
    const isCorrect = selectedIndex === ex.indiceCorrecto;
    const buttons = document.querySelectorAll('#options-grid .opt-btn');
    buttons.forEach((b, idx) => {
      b.disabled = true;
      if (idx === ex.indiceCorrecto) b.classList.add('correct');
      else if (idx === selectedIndex && !isCorrect) b.classList.add('wrong');
    });

    const fb = document.getElementById('feedback-banner');
    const turbineCard = document.getElementById('turbine-card');

    if (isCorrect) {
      game.answeredCorrect++;
      game.streak++;
      if (game.streak > game.bestStreak) game.bestStreak = game.streak;

      // Activar turbina generadora + sumar 1 energía
      game.turbineRpm = 1.0;
      game.energyPulse = 1.0;
      game.stallFlash = 0;
      const gainedEnergy = game.energy < game.maxEnergy;
      if (gainedEnergy) game.energy++;

      // Chispas en el rotor de la turbina
      game.turbineParticles.burst(42, 37, ['#fde047', '#ffffff', game.palette.glow], 22, {
        speedMin: 25,
        speedMax: 95,
        gravity: 30,
        lifeMin: 0.35,
        lifeMax: 0.75
      });

      // Bonus pequeño por racha de 3 aciertos seguidos
      let streakMsg = '';
      if (game.streak > 0 && game.streak % 3 === 0) {
        addPoints(5);
        streakMsg = ' · 🔥 Racha x' + game.streak + ' (+5 pts)';
      }

      turbineCard.classList.remove('stalled');
      turbineCard.classList.add('energized');
      fb.className = 'feedback-banner ok';
      fb.textContent = gainedEnergy
        ? `⚡ ¡TURBINA ACTIVADA! +1 Disparo listo${streakMsg}`
        : `⚡ ¡Batería al máximo (${game.maxEnergy})! ¡Dispara una torre!${streakMsg}`;

      Audio16.playTurbineCharge();
    } else {
      game.streak = 0;
      game.stallFlash = 1.0;
      game.turbineRpm = Math.max(0.14, game.turbineRpm * 0.4);
      turbineCard.classList.remove('energized');
      turbineCard.classList.add('stalled');
      setTimeout(() => turbineCard.classList.remove('stalled'), 600);

      fb.className = 'feedback-banner err';
      fb.textContent = `❌ Fallo en turbina · Respuesta correcta: ${ex.respuestaCorrecta}`;
      Audio16.playWrong();
    }

    // Cambiar de defensor en modo relevo cooperativo
    if (setupState.participantCount > 1) {
      game.activeDefenderIdx = (game.activeDefenderIdx + 1) % setupState.participantCount;
      updateDefenderHeader();
    }

    updateHud();
    renderTowersDeck();

    // Cargar siguiente pregunta automáticamente
    clearTimeout(game.questionTimerId);
    game.questionTimerId = setTimeout(() => {
      if (game.active && !game.gameOver) {
        loadNextExercise();
      }
    }, isCorrect ? 650 : 1350);
  }

  // ===========================================================================
  // DISPARO DE TORRES, ENLACES EN CADENA Y EFECTOS (LADO DERECHO)
  // ===========================================================================
  function computeChainLanes(startLane) {
    const order = [];
    const visited = new Set([startLane]);
    const queue = [{ lane: startLane, hop: 0, fromLane: null }];

    while (queue.length > 0) {
      const curr = queue.shift();
      order.push(curr);
      const tw = game.towers[curr.lane];
      if (!tw) continue;

      if (tw.upgrades.linkLeft > 0 && curr.lane > 0 && !visited.has(curr.lane - 1)) {
        visited.add(curr.lane - 1);
        queue.push({ lane: curr.lane - 1, hop: curr.hop + 1, fromLane: curr.lane });
      }
      if (tw.upgrades.linkRight > 0 && curr.lane < CFG.laneCount - 1 && !visited.has(curr.lane + 1)) {
        visited.add(curr.lane + 1);
        queue.push({ lane: curr.lane + 1, hop: curr.hop + 1, fromLane: curr.lane });
      }
    }
    return order;
  }

  function requestFireTower(laneIndex) {
    if (!game.active || game.gameOver || game.paused) return;

    if (game.energy <= 0) {
      Audio16.playNoEnergy();
      const frame = document.getElementById('battlefield-frame');
      frame.classList.remove('shake');
      void frame.offsetWidth;
      frame.classList.add('shake');
      showFieldBanner('⚡ SIN ENERGÍA: ¡RESPONDE PARA ACTIVAR LA TURBINA!', true, 1.5);
      return;
    }

    const chain = computeChainLanes(laneIndex);
    const anyTarget = chain.some((step) => game.aliens.some((a) => a.lane === step.lane));
    if (!anyTarget) {
      Audio16.playNoEnergy();
      showFieldBanner('🎯 CARRIL VACÍO · APUNTA A UN CARRIL CON INVASORES', false, 1.3);
      return;
    }

    // Consumir 1 carga de energía
    game.energy = Math.max(0, game.energy - 1);
    updateHud();
    renderTowersDeck();

    // Ejecutar disparo principal + disparos enlazados en cascada
    chain.forEach((step) => {
      if (step.hop === 0) {
        executeTowerShot(step.lane, false);
      } else {
        game.scheduledShots.push({
          lane: step.lane,
          fromLane: step.fromLane,
          delay: step.hop * 0.085
        });
      }
    });
  }

  function executeTowerShot(laneIndex, isChain) {
    const tower = game.towers[laneIndex];
    if (!tower) return;

    const up = tower.upgrades;
    const dmg = getTowerDamage(tower);
    tower.recoil = 1.0;
    tower.muzzleFlash = 1.0;

    // Color y sonido según mejora elemental
    let shotColor = game.palette.glow;
    let soundKind = 'plasma';
    if (up.pierce > 0) {
      shotColor = '#fde047';
      soundKind = 'pierce';
    } else if (up.cryo > 0) {
      shotColor = '#38bdf8';
      soundKind = 'cryo';
    } else if (up.poison > 0) {
      shotColor = '#a3e635';
      soundKind = 'poison';
    }

    Audio16.playFire(soundKind);

    const bfCanvas = document.getElementById('battlefield-canvas');
    const canvasW = bfCanvas ? bfCanvas.width : 680;
    const canvasH = bfCanvas ? bfCanvas.height : 480;
    const hScale = canvasH / 240;
    const startY = Math.round(canvasH - 42 * hScale);
    const laneW = canvasW / CFG.laneCount;
    const cx = Math.round((laneIndex + 0.5) * laneW);

    // Chispas de boca de cañón
    game.particles.burst(cx, startY, [shotColor, '#ffffff'], 8, {
      speedMin: 18 * hScale,
      speedMax: 55 * hScale,
      gravity: 0,
      lifeMin: 0.16,
      lifeMax: 0.32,
      spreadUp: true
    });

    if (up.pierce > 0) {
      // Rayo láser perforante instantáneo (golpea 2 aliens en Lv1, todos en Lv2)
      const laneAliens = game.aliens
        .filter((a) => a.lane === laneIndex)
        .sort((a, b) => b.progress - a.progress);

      const maxHits = up.pierce >= 2 ? laneAliens.length : Math.min(2, laneAliens.length);
      const targets = laneAliens.slice(0, maxHits);
      let topY = Math.round(16 * hScale);

      if (targets.length > 0 && up.pierce === 1) {
        const lastTarget = targets[targets.length - 1];
        topY = Math.max(Math.round(16 * hScale), (lastTarget._screenY || 40 * hScale) - 12 * hScale);
      }

      game.projectiles.push({
        lane: laneIndex,
        isBeam: true,
        startY,
        endY: topY,
        color: shotColor,
        life: 0.24,
        maxLife: 0.24
      });

      targets.forEach((al) => {
        applyHitToAlien(al, dmg, up.cryo, up.poison);
      });
    } else {
      // Proyectil rápido ascendente que impacta en el alienígena más cercano del carril
      game.projectiles.push({
        lane: laneIndex,
        isBeam: false,
        y: startY,
        speed: Math.round(360 * hScale),
        damage: dmg,
        cryo: up.cryo,
        poison: up.poison,
        color: shotColor,
        isChain
      });
    }
  }

  function applyHitToAlien(alien, damage, cryoLv, poisonLv) {
    if (!alien || alien.dead) return;
    let remaining = damage;
    alien.hitFlash = 0.14;

    // Primero absorbe el escudo energético (armor) si tiene
    if (alien.armor > 0) {
      const absorbed = Math.min(alien.armor, remaining);
      alien.armor -= absorbed;
      remaining -= absorbed;
      if (absorbed > 0) {
        game.particles.burst(alien._screenX || 140, alien._screenY || 100, ['#22d3ee', '#ffffff'], 10, {
          speedMin: 20,
          speedMax: 70,
          gravity: 30,
          lifeMin: 0.2,
          lifeMax: 0.45
        });
      }
    }

    if (remaining > 0) {
      alien.hp -= remaining;
    }

    const px = alien._screenX || Math.round((alien.lane + 0.5) * 85);
    const py = (alien._screenY || 100) - 10;
    addPopup(px, py, `-${damage}`, cryoLv > 0 ? '#7dd3fc' : (poisonLv > 0 ? '#bef264' : '#fde047'));

    // Efecto Congelación ❄️
    if (cryoLv > 0) {
      alien.frozenTimer = Math.max(alien.frozenTimer, cryoLv >= 2 ? 10.0 : 7.0);
      alien.slowFactor = cryoLv >= 2 ? 0.25 : 0.35;
      Audio16.playFreezeHit();
      game.particles.burst(px, py + 8, ['#38bdf8', '#e0f2fe', '#ffffff'], 12, {
        speedMin: 15,
        speedMax: 55,
        gravity: 25,
        lifeMin: 0.3,
        lifeMax: 0.65
      });
      if (cryoLv >= 2) {
        // Escarcha en área al siguiente alien cercano en el mismo carril
        const near = game.aliens.find((o) => o !== alien && !o.dead && o.lane === alien.lane && Math.abs(o.progress - alien.progress) < 0.25);
        if (near) {
          near.frozenTimer = Math.max(near.frozenTimer, 4.5);
          near.slowFactor = 0.35;
        }
      }
    } else {
      Audio16.playHit();
    }

    // Efecto Veneno ☠️
    if (poisonLv > 0) {
      alien.poisonTimer = Math.max(alien.poisonTimer, poisonLv >= 2 ? 10.0 : 8.0);
      alien.poisonDps = Math.max(alien.poisonDps || 0, poisonLv >= 2 ? 1.15 : 0.65);
      game.particles.burst(px, py + 8, ['#a3e635', '#4ade80', '#ecfccb'], 10, {
        speedMin: 15,
        speedMax: 50,
        gravity: -15,
        lifeMin: 0.3,
        lifeMax: 0.65
      });
      if (poisonLv >= 2) {
        const near = game.aliens.find((o) => o !== alien && !o.dead && o.lane === alien.lane && Math.abs(o.progress - alien.progress) < 0.25);
        if (near) {
          near.poisonTimer = Math.max(near.poisonTimer, 6.0);
          near.poisonDps = Math.max(near.poisonDps || 0, 0.75);
        }
      }
    }

    if (alien.hp <= 0) {
      killAlien(alien);
    }
  }

  function killAlien(alien) {
    if (alien.dead) return;
    alien.dead = true;
    game.kills++;

    const diff = CFG.dificultades.find((d) => d.id === setupState.difficultyId) || CFG.dificultades[1];
    const pts = Math.round(alien.points * diff.pointsMult);
    addPoints(pts);

    const def = CFG.aliens[alien.type] || CFG.aliens.scout;
    const px = alien._screenX || Math.round((alien.lane + 0.5) * 85);
    const py = alien._screenY || 120;

    game.particles.burst(px, py, [def.colors.main, def.colors.light, '#fde047', '#ffffff'], alien.isBoss ? 36 : 20, {
      speedMin: 25,
      speedMax: alien.isBoss ? 120 : 85,
      gravity: 65,
      lifeMin: 0.35,
      lifeMax: 0.9,
      sizeMin: 2,
      sizeMax: alien.isBoss ? 4 : 3
    });

    addPopup(px, py - 4, `+${pts} pts`, '#fde047', alien.isBoss);
    Audio16.playExplode(alien.isBoss);
    updateHud();
    renderTowersDeck();
  }

  function addPoints(amount) {
    game.points += amount;
    game.totalPointsEarned += amount;
    const pill = document.getElementById('hud-points-pill');
    if (pill) {
      pill.classList.remove('pulse-gain');
      void pill.offsetWidth;
      pill.classList.add('pulse-gain');
    }
  }

  function addPopup(x, y, text, color, big) {
    game.popups.push({
      x,
      y,
      text,
      color,
      big: Boolean(big),
      life: big ? 1.25 : 0.85,
      maxLife: big ? 1.25 : 0.85
    });
  }

  function showFieldBanner(text, isDanger, duration) {
    const el = document.getElementById('field-banner');
    el.textContent = text;
    el.className = `field-banner ${isDanger ? 'danger' : ''}`;
    game.bannerTimer = duration || 2.6;
  }

  // ===========================================================================
  // APARICIÓN DE ALIENÍGENAS Y DIFICULTAD CRECIENTE
  // ===========================================================================
  function pickAlienTypeForWave(wave) {
    const candidates = Object.values(CFG.aliens).filter((a) => !a.isBoss && a.minWave <= wave);
    let totalW = 0;
    const weighted = candidates.map((a) => {
      // Conforme sube la oleada, aumenta la proporción de enemigos más duros
      let w = a.weight;
      if (a.id === 'scout' && wave >= 4) w = Math.max(14, w - (wave - 3) * 4);
      if (a.id !== 'scout' && wave >= a.minWave + 2) w += (wave - a.minWave) * 3;
      totalW += w;
      return { def: a, w };
    });

    let roll = Math.random() * totalW;
    for (let i = 0; i < weighted.length; i++) {
      roll -= weighted[i].w;
      if (roll <= 0) return weighted[i].def;
    }
    return CFG.aliens.scout;
  }

  function spawnAlien(forcedType, forbiddenLane) {
    const def = forcedType ? CFG.aliens[forcedType] : pickAlienTypeForWave(game.wave);
    const lanes = [0, 1, 2, 3].filter((l) => l !== forbiddenLane);

    // Preferir carriles con menos congestión en lo más alto para distribución legible
    const freeTop = lanes.filter((l) => !game.aliens.some((a) => a.lane === l && a.progress < 0.12));
    const pool = freeTop.length ? freeTop : lanes;
    const lane = pool[Math.floor(Math.random() * pool.length)];

    const diff = CFG.dificultades.find((d) => d.id === setupState.difficultyId) || CFG.dificultades[1];
    const waveSpeedScale = 1 + Math.min(1.15, (game.wave - 1) * 0.075);
    const hpBonus = def.isBoss
      ? Math.max(0, Math.floor((game.wave - 4) / 3) * 4)
      : (def.id === 'scout' ? Math.floor((game.wave - 1) / 5) : Math.floor((game.wave - 1) / 3));

    const maxHp = def.hp + hpBonus;
    const maxArmor = def.armor ? def.armor + Math.floor((game.wave - 1) / 4) : 0;

    game.aliens.push({
      id: game.nextAlienId++,
      type: def.id,
      lane,
      progress: 0,
      hp: maxHp,
      maxHp,
      armor: maxArmor,
      maxArmor,
      speed: def.speed * waveSpeedScale * diff.speedMult,
      pulseSpeed: Boolean(def.pulseSpeed),
      isBoss: Boolean(def.isBoss),
      points: def.points,
      frozenTimer: 0,
      slowFactor: 1,
      poisonTimer: 0,
      poisonDps: 0,
      poisonTickAcc: 0,
      hitFlash: 0,
      dead: false,
      _screenX: Math.round((lane + 0.5) * 85),
      _screenY: 26
    });

    if (def.isBoss) {
      Audio16.playBossAlert();
      showFieldBanner(`🚨 ¡NAVE NODRIZA EN CARRIL ${lane + 1}!`, true, 3.2);
    }

    return lane;
  }

  // ===========================================================================
  // BUCLE DE SIMULACIÓN EN TIEMPO REAL
  // ===========================================================================
  function updateSimulation(dt) {
    // Actualizar turbina siempre suavemente
    game.turbineAngle += dt * (2.5 + game.turbineRpm * 16);
    if (game.turbineRpm > 0.24) {
      game.turbineRpm = Math.max(0.24, game.turbineRpm - dt * 0.55);
    }
    if (game.energyPulse > 0) game.energyPulse = Math.max(0, game.energyPulse - dt * 1.6);
    if (game.stallFlash > 0) game.stallFlash = Math.max(0, game.stallFlash - dt * 1.8);
    game.turbineParticles.update(dt);

    if (!game.active || game.paused || game.gameOver) return;

    // Reloj de supervivencia y oleadas
    game.elapsed += dt;
    const newWave = 1 + Math.floor(game.elapsed / 25);
    if (newWave > game.wave) {
      game.wave = newWave;
      Audio16.playWave();
      showFieldBanner(`⚠️ OLEADA ${game.wave} · ¡DIFICULTAD EN AUMENTO!`, false, 2.5);

      // Jefe Nave Nodriza en oleadas 4, 7, 10, 13...
      if (game.wave >= 4 && (game.wave - 4) % 3 === 0 && game.bossSpawnedWave !== game.wave) {
        game.bossSpawnedWave = game.wave;
        spawnAlien('boss', -1);
      }
    }

    // Banner timer
    if (game.bannerTimer > 0) {
      game.bannerTimer -= dt;
      if (game.bannerTimer <= 0) {
        document.getElementById('field-banner').classList.add('hidden');
      }
    }

    // Generación creciente de invasores
    game.nextSpawnTimer -= dt;
    if (game.nextSpawnTimer <= 0) {
      const firstLane = spawnAlien(null, -1);

      // Desde oleada 5+, probabilidad creciente de aparición doble en otro carril
      if (game.wave >= 5 && Math.random() < Math.min(0.42, (game.wave - 4) * 0.08)) {
        spawnAlien(null, firstLane);
      }

      const diff = CFG.dificultades.find((d) => d.id === setupState.difficultyId) || CFG.dificultades[1];
      const baseInterval = Math.max(2.05, 6.2 - game.elapsed * 0.022) * diff.spawnMult;
      const jitter = 0.85 + Math.random() * 0.3;
      game.nextSpawnTimer = baseInterval * jitter;
    }

    // Disparos en cadena programados
    for (let i = game.scheduledShots.length - 1; i >= 0; i--) {
      const s = game.scheduledShots[i];
      s.delay -= dt;
      if (s.delay <= 0) {
        game.chainArcs.push({ fromLane: s.fromLane, toLane: s.lane, life: 0.28 });
        Audio16.playChainArc();
        executeTowerShot(s.lane, true);
        game.scheduledShots.splice(i, 1);
      }
    }

    // Arcos de enlace
    for (let i = game.chainArcs.length - 1; i >= 0; i--) {
      game.chainArcs[i].life -= dt;
      if (game.chainArcs[i].life <= 0) game.chainArcs.splice(i, 1);
    }

    // Retroceso y destello de torres
    for (let i = 0; i < game.towers.length; i++) {
      const tw = game.towers[i];
      if (tw.recoil > 0) tw.recoil = Math.max(0, tw.recoil - dt * 6);
      if (tw.muzzleFlash > 0) tw.muzzleFlash = Math.max(0, tw.muzzleFlash - dt * 7);
    }

    // Proyectiles
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
      const pr = game.projectiles[i];
      if (pr.isBeam) {
        pr.life -= dt;
        if (pr.life <= 0) game.projectiles.splice(i, 1);
        continue;
      }

      pr.y -= pr.speed * dt;

      // Comprobar colisión con el alienígena más bajo en este carril
      const candidates = game.aliens
        .filter((a) => !a.dead && a.lane === pr.lane)
        .sort((a, b) => b.progress - a.progress);

      let hit = false;
      for (let c = 0; c < candidates.length; c++) {
        const al = candidates[c];
        const ay = al._screenY || (26 + al.progress * 160);
        if (pr.y <= ay + 24 && pr.y >= ay - 30) {
          applyHitToAlien(al, pr.damage, pr.cryo, pr.poison);
          hit = true;
          break;
        }
      }

      if (hit || pr.y < 10) {
        game.projectiles.splice(i, 1);
      }
    }

    // Movimiento, efectos de estado y peligro de alienígenas
    let anyDanger = false;
    for (let i = game.aliens.length - 1; i >= 0; i--) {
      const al = game.aliens[i];
      if (al.dead) {
        game.aliens.splice(i, 1);
        continue;
      }

      if (al.hitFlash > 0) al.hitFlash = Math.max(0, al.hitFlash - dt);

      // Congelación
      let speedMult = 1;
      if (al.frozenTimer > 0) {
        al.frozenTimer = Math.max(0, al.frozenTimer - dt);
        speedMult = al.slowFactor || 0.35;
      }

      // Mantis avanza con pequeños impulsos
      if (al.pulseSpeed) {
        speedMult *= 0.72 + 0.56 * Math.abs(Math.sin(game.elapsed * 3.2 + al.id));
      }

      // Veneno (daño continuo)
      if (al.poisonTimer > 0) {
        al.poisonTimer = Math.max(0, al.poisonTimer - dt);
        const dmgSlice = (al.poisonDps || 0.65) * dt;
        al.hp -= dmgSlice;
        al.poisonTickAcc += dmgSlice;
        if (al.poisonTickAcc >= 0.65) {
          al.poisonTickAcc = 0;
          addPopup(al._screenX || 170, (al._screenY || 100) - 12, '☠️', '#a3e635');
        }
        if (al.hp <= 0) {
          killAlien(al);
          game.aliens.splice(i, 1);
          continue;
        }
      }

      al.progress += al.speed * speedMult * dt;

      if (al.progress > 0.76) anyDanger = true;

      // ¿Llegó a las torres? -> FIN DE PARTIDA
      if (al.progress >= 1.0) {
        triggerGameOver(al);
        return;
      }
    }

    // Pitido sutil de proximidad
    if (anyDanger) {
      game.dangerBeepCooldown -= dt;
      if (game.dangerBeepCooldown <= 0) {
        Audio16.playDangerBeep();
        game.dangerBeepCooldown = 1.45;
      }
    } else {
      game.dangerBeepCooldown = 0;
    }

    // Partículas y textos flotantes
    game.particles.update(dt);
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pop = game.popups[i];
      pop.y -= 18 * dt;
      pop.life -= dt;
      if (pop.life <= 0) game.popups.splice(i, 1);
    }

    // Actualizar cronómetro en el HUD
    document.getElementById('hud-timer').textContent = formatTime(game.elapsed);
  }

  // ===========================================================================
  // FIN DE PARTIDA Y GUARDADO DE RÉCORD
  // ===========================================================================
  function triggerGameOver(breachingAlien) {
    game.gameOver = true;
    game.paused = false;
    clearTimeout(game.questionTimerId);

    const laneNum = breachingAlien.lane + 1;
    const bfCanvas = document.getElementById('battlefield-canvas');
    const laneW = (bfCanvas ? bfCanvas.width : 340) / CFG.laneCount;
    const boomY = (bfCanvas ? bfCanvas.height : 240) - 34;
    const cx = Math.round((breachingAlien.lane + 0.5) * laneW);
    game.particles.burst(cx, boomY, ['#ef4444', '#f59e0b', '#fde047', '#ffffff'], 42, {
      speedMin: 30,
      speedMax: 130,
      gravity: 80,
      lifeMin: 0.4,
      lifeMax: 1.0,
      sizeMin: 2,
      sizeMax: 4
    });

    const acc = game.answeredTotal > 0 ? Math.round((game.answeredCorrect / game.answeredTotal) * 100) : 0;
    const diff = CFG.dificultades.find((d) => d.id === setupState.difficultyId) || CFG.dificultades[1];

    const recordEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: getTeamDisplayName(),
      time: Number(game.elapsed.toFixed(1)),
      wave: game.wave,
      kills: game.kills,
      score: game.totalPointsEarned,
      accuracy: acc,
      difficulty: diff.label,
      color: game.palette.main,
      date: new Date().toLocaleDateString('es-ES')
    };

    const recResult = saveRunRecord(recordEntry);
    syncExerciseSummary();

    if (recResult.isNewRecord) {
      Audio16.playNewRecord();
    } else {
      Audio16.playGameOver();
    }

    // Rellenar modal de Game Over
    document.getElementById('gameover-icon').textContent = recResult.isNewRecord ? '🏆' : '💥';
    document.getElementById('gameover-subtitle').textContent = `Un invasor alcanzó la Torre ${laneNum} en la Oleada ${game.wave}.`;
    document.getElementById('new-record-banner').classList.toggle('hidden', !recResult.isNewRecord);
    document.getElementById('go-final-time').textContent = formatTime(game.elapsed);
    document.getElementById('go-wave').textContent = game.wave;
    document.getElementById('go-kills').textContent = game.kills;
    document.getElementById('go-acc').textContent = `${acc}%`;
    document.getElementById('go-score').textContent = game.totalPointsEarned;

    // Mini Top 5 del curso
    const nivelLabel = getNivelLabel(getActiveNivelId());
    const top5 = recResult.list.slice(0, 5);
    const medals = ['🥇', '🥈', '🥉', '4.', '5.'];
    document.getElementById('go-mini-records').innerHTML = `
      <div style="font-size:0.78rem;font-weight:800;color:#fde68a;margin-bottom:6px;">🏆 TOP RÉCORDS · ${escapeHtml(nivelLabel)}</div>
      <table class="records-table">
        <thead>
          <tr><th>#</th><th>Defensor</th><th>Tiempo</th><th>Oleada</th><th>Bajas</th></tr>
        </thead>
        <tbody>
          ${top5.map((r, i) => `
            <tr style="${r.id === recordEntry.id ? 'background:rgba(245,158,11,0.16);font-weight:800;' : ''}">
              <td>${medals[i] || (i + 1) + '.'}</td>
              <td>${escapeHtml(r.name)}</td>
              <td class="font-mono" style="color:#7dd3fc;">${formatTime(r.time)}</td>
              <td class="font-mono">${r.wave}</td>
              <td class="font-mono">${r.kills}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    document.getElementById('gameover-modal').classList.remove('hidden');
  }

  // ===========================================================================
  // ACTUALIZACIÓN DEL HUD Y CUBIERTA DE LAS 4 TORRES
  // ===========================================================================
  function updateHud() {
    document.getElementById('hud-timer').textContent = formatTime(game.elapsed);
    document.getElementById('hud-wave').textContent = game.wave;
    document.getElementById('hud-kills').textContent = game.kills;
    document.getElementById('hud-points').textContent = game.points;
    document.getElementById('hud-energy').textContent = game.energy;

    const streakPill = document.getElementById('streak-pill');
    if (game.streak >= 2) {
      streakPill.classList.remove('hidden');
      streakPill.textContent = `🔥 Racha x${game.streak}`;
    } else {
      streakPill.classList.add('hidden');
    }

    const turbineCard = document.getElementById('turbine-card');
    turbineCard.classList.toggle('energized', game.energy > 0);

    const statusLine = document.getElementById('turbine-status-line');
    if (game.energy > 0) {
      statusLine.textContent = `⚡ ¡${game.energy} ${game.energy === 1 ? 'disparo cargado' : 'disparos cargados'}! Pulsa una torre o carril a la derecha`;
      statusLine.style.color = '#fde047';
    } else {
      statusLine.textContent = '⚙️ Responde correctamente para activar la turbina y cargar disparo';
      statusLine.style.color = '#93c5fd';
    }

    const fieldFrame = document.getElementById('battlefield-frame');
    fieldFrame.classList.toggle('can-fire', game.energy > 0 && !game.paused && !game.gameOver);
    document.getElementById('ready-fire-hint').classList.toggle('hidden', game.energy <= 0 || game.paused || game.gameOver);
  }

  function towerHasAffordableUpgrade(tower) {
    const up = tower.upgrades;
    const keys = Object.keys(CFG.mejoras);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k === 'linkLeft' && tower.lane === 0) continue;
      if (k === 'linkRight' && tower.lane === CFG.laneCount - 1) continue;
      const def = CFG.mejoras[k];
      const lv = up[k] || 0;
      if (lv < def.maxLevel && game.points >= def.costs[lv]) return true;
    }
    return false;
  }

  function renderTowersDeck() {
    const deck = document.getElementById('towers-deck');
    if (!deck || !game.towers.length) return;

    deck.innerHTML = game.towers.map((tw, idx) => {
      const up = tw.upgrades;
      const dmg = getTowerDamage(tw);
      const badges = [];
      if (up.cryo > 0) badges.push(`❄️${up.cryo}`);
      if (up.poison > 0) badges.push(`☠️${up.poison}`);
      if (up.linkLeft > 0) badges.push('⬅️');
      if (up.linkRight > 0) badges.push('➡️');
      if (up.pierce > 0) badges.push(`⚡${up.pierce}`);

      const canAfford = towerHasAffordableUpgrade(tw);
      const armed = game.energy > 0;

      return `
        <div class="tower-ctrl-card ${armed ? 'ready' : ''}">
          <div class="tower-ctrl-head">
            <span>🗼 T${idx + 1}</span>
            <span class="tower-dmg-tag font-mono">💥${dmg}</span>
          </div>
          <div class="tower-badges-row">
            ${badges.length ? badges.map((b) => `<span class="tw-mini-badge">${b}</span>`).join('') : '<span class="tw-mini-badge" style="opacity:0.55">Base</span>'}
          </div>
          <button type="button" class="btn-fire-tower ${armed ? 'armed' : ''}" data-fire-lane="${idx}" title="Disparar Torre ${idx + 1} (Tecla ${FIRE_KEYS[idx]})">
            ⚡ Disparar (${FIRE_KEYS[idx]})
          </button>
          <button type="button" class="btn-upgrade-tower ${canAfford ? 'can-afford' : ''}" data-upgrade-lane="${idx}">
            🔧 Mejorar
          </button>
        </div>
      `;
    }).join('');

    deck.querySelectorAll('[data-fire-lane]').forEach((btn) => {
      btn.addEventListener('click', () => requestFireTower(Number(btn.dataset.fireLane)));
    });
    deck.querySelectorAll('[data-upgrade-lane]').forEach((btn) => {
      btn.addEventListener('click', () => openUpgradeModal(Number(btn.dataset.upgradeLane)));
    });
  }

  // ===========================================================================
  // MODAL: TALLER DE MEJORAS DE TORRES
  // ===========================================================================
  function openUpgradeModal(laneIdx) {
    if (!game.active || game.gameOver) return;
    uiState.upgradeLane = laneIdx;
    uiState.upgradeOpen = true;
    setPaused(true, false);
    Audio16.playClick();
    renderUpgradeModal();
    document.getElementById('upgrade-modal').classList.remove('hidden');
  }

  function closeUpgradeModal() {
    uiState.upgradeOpen = false;
    document.getElementById('upgrade-modal').classList.add('hidden');
    if (game.active && !game.gameOver && !game.manualPaused) {
      setPaused(false, false);
    } else if (game.paused) {
      document.getElementById('pause-overlay').classList.remove('hidden');
    }
    Audio16.playClick();
  }

  function buyUpgrade(laneIdx, upgradeKey) {
    const tower = game.towers[laneIdx];
    const def = CFG.mejoras[upgradeKey];
    if (!tower || !def) return;
    if (upgradeKey === 'linkLeft' && laneIdx === 0) return;
    if (upgradeKey === 'linkRight' && laneIdx === CFG.laneCount - 1) return;

    const lv = tower.upgrades[upgradeKey] || 0;
    if (lv >= def.maxLevel) return;
    const cost = def.costs[lv];
    if (game.points < cost) {
      Audio16.playNoEnergy();
      return;
    }

    game.points -= cost;
    tower.upgrades[upgradeKey] = lv + 1;
    Audio16.playUpgrade();
    updateHud();
    renderTowersDeck();
    renderUpgradeModal();
  }

  function renderUpgradeModal() {
    const laneIdx = uiState.upgradeLane;
    const tower = game.towers[laneIdx];
    if (!tower) return;

    document.getElementById('upgrade-points-val').textContent = game.points;

    // Pestañas T1-T4
    const tabsEl = document.getElementById('upgrade-tower-tabs');
    tabsEl.innerHTML = game.towers.map((t, i) => `
      <button type="button" class="up-tab-btn ${i === laneIdx ? 'active' : ''}" data-up-tab="${i}">
        🗼 Torre ${i + 1} (💥${getTowerDamage(t)})
      </button>
    `).join('');
    tabsEl.querySelectorAll('[data-up-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.upgradeLane = Number(btn.dataset.upTab);
        Audio16.playClick();
        renderUpgradeModal();
      });
    });

    // Estadísticas de la torre seleccionada
    const up = tower.upgrades;
    const dmg = getTowerDamage(tower);
    document.getElementById('upgrade-tower-stats').innerHTML = `
      <div><strong>Torre ${laneIdx + 1}</strong></div>
      <div>💥 Daño: <strong>${dmg}</strong>${up.cryo > 0 ? ' <span style="color:#7dd3fc">(−1 por Hielo)</span>' : ''}</div>
      <div>❄️ Hielo: <strong>${up.cryo > 0 ? `Nv.${up.cryo}` : 'No'}</strong></div>
      <div>☠️ Veneno: <strong>${up.poison > 0 ? `Nv.${up.poison}` : 'No'}</strong></div>
      <div>⚡ Perforante: <strong>${up.pierce > 0 ? (up.pierce >= 2 ? 'Carril total' : '2 aliens') : 'No'}</strong></div>
      <div>🔗 Enlaces: <strong>${[up.linkLeft ? '⬅️ Izq' : '', up.linkRight ? 'Der ➡️' : ''].filter(Boolean).join(' · ') || 'Ninguno'}</strong></div>
    `;

    // Tarjetas de las 6 mejoras
    const grid = document.getElementById('upgrade-cards-grid');
    const order = ['power', 'cryo', 'poison', 'linkLeft', 'linkRight', 'pierce'];
    grid.innerHTML = order.map((key) => {
      const def = CFG.mejoras[key];
      const lv = up[key] || 0;
      const isEdgeDisabled = (key === 'linkLeft' && laneIdx === 0) || (key === 'linkRight' && laneIdx === CFG.laneCount - 1);
      const isMax = lv >= def.maxLevel;
      const cost = isMax ? null : def.costs[lv];
      const affordable = !isEdgeDisabled && !isMax && game.points >= cost;

      const pips = Array.from({ length: def.maxLevel }, (_, i) => `<span class="up-pip ${i < lv ? 'filled' : ''}"></span>`).join('');

      let btnText;
      if (isEdgeDisabled) btnText = key === 'linkLeft' ? 'No hay torre a la izquierda' : 'No hay torre a la derecha';
      else if (isMax) btnText = '✓ Mejora al máximo';
      else btnText = `🪙 Comprar (${cost} pts)`;

      return `
        <div class="upgrade-item ${isMax ? 'maxed' : ''} ${isEdgeDisabled ? 'disabled-edge' : ''}">
          <div>
            <div class="up-item-head">
              <span class="up-item-name">${def.icono} ${escapeHtml(def.nombre)}</span>
              <div class="up-pips">${pips}</div>
            </div>
            <p class="up-item-desc" style="margin-top:5px;">${escapeHtml(def.resumen(Math.min(lv, def.maxLevel - 1)))}</p>
          </div>
          <button type="button" class="up-buy-btn ${affordable ? 'affordable' : ''}" data-buy-key="${key}" ${!affordable ? 'disabled' : ''}>
            ${btnText}
          </button>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-buy-key]').forEach((btn) => {
      btn.addEventListener('click', () => buyUpgrade(laneIdx, btn.dataset.buyKey));
    });
  }

  // ===========================================================================
  // MODAL: TABLA DE RÉCORDS DE SUPERVIVENCIA
  // ===========================================================================
  function openRecordsModal(nivelOverride) {
    uiState.recordsOpen = true;
    uiState.recordsLevel = nivelOverride || getActiveNivelId();
    uiState.confirmClearUntil = 0;
    if (game.active && !game.gameOver) setPaused(true, false);
    Audio16.playClick();
    renderRecordsModal();
    document.getElementById('records-modal').classList.remove('hidden');
  }

  function closeRecordsModal() {
    uiState.recordsOpen = false;
    uiState.confirmClearUntil = 0;
    document.getElementById('records-modal').classList.add('hidden');
    if (game.active && !game.gameOver && !game.manualPaused && !uiState.upgradeOpen) {
      setPaused(false, false);
    }
  }

  function renderRecordsModal() {
    const levels = ['1eso', '2eso', '3eso', '4eso', '1bach', '2bach'];
    const tabsEl = document.getElementById('records-level-tabs');
    tabsEl.innerHTML = levels.map((lvl) => {
      const cnt = getRecordsForLevel(lvl).length;
      return `
        <button type="button" class="rec-tab ${uiState.recordsLevel === lvl ? 'active' : ''}" data-rec-lvl="${lvl}">
          ${escapeHtml(getNivelLabel(lvl))} (${cnt})
        </button>
      `;
    }).join('');

    tabsEl.querySelectorAll('[data-rec-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.recordsLevel = btn.dataset.recLvl;
        uiState.confirmClearUntil = 0;
        Audio16.playClick();
        renderRecordsModal();
      });
    });

    const list = getRecordsForLevel(uiState.recordsLevel);
    const bodyEl = document.getElementById('records-body');
    const clearBtn = document.getElementById('btn-records-clear');
    clearBtn.disabled = list.length === 0;
    clearBtn.textContent = '🗑️ Borrar récords de este curso';

    if (!list.length) {
      bodyEl.innerHTML = `<div class="records-empty">Todavía no hay récords guardados para <strong>${escapeHtml(getNivelLabel(uiState.recordsLevel))}</strong>.<br/>¡Inicia una partida y defiende las torres!</div>`;
      return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    bodyEl.innerHTML = `
      <table class="records-table">
        <thead>
          <tr>
            <th>Pos</th>
            <th>Defensor / Equipo</th>
            <th>Tiempo</th>
            <th>Oleada</th>
            <th>Bajas</th>
            <th>Precisión</th>
            <th>Ritmo</th>
            <th>Fecha</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((r, i) => `
            <tr>
              <td>${medals[i] || `${i + 1}.`}</td>
              <td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${escapeHtml(r.color || '#38bdf8')};margin-right:6px;"></span><strong>${escapeHtml(r.name)}</strong></td>
              <td class="font-mono" style="color:#7dd3fc;font-weight:800;">${formatTime(r.time)}</td>
              <td class="font-mono">${r.wave}</td>
              <td class="font-mono">${r.kills}</td>
              <td class="font-mono">${r.accuracy}%</td>
              <td>${escapeHtml(r.difficulty || 'Estándar')}</td>
              <td style="color:#94a3b8;font-size:0.78rem;">${escapeHtml(r.date || '')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function handleClearRecords() {
    const clearBtn = document.getElementById('btn-records-clear');
    const now = Date.now();
    if (now > uiState.confirmClearUntil) {
      uiState.confirmClearUntil = now + 4000;
      clearBtn.textContent = '⚠️ Pulsa otra vez para confirmar borrado';
      return;
    }
    const store = loadAllRecords();
    delete store[uiState.recordsLevel];
    saveAllRecords(store);
    uiState.confirmClearUntil = 0;
    renderRecordsModal();
    syncExerciseSummary();
  }

  // ===========================================================================
  // BUCLE DE RENDERIZADO PRINCIPAL (60 FPS)
  // ===========================================================================
  function mainLoop(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    const t = ts / 1000;

    if (!document.hidden) {
      if (game.active) {
        updateSimulation(dt);
        Art.drawTurbineCanvas(document.getElementById('turbine-canvas'), game, t);
        Art.drawBattlefield(document.getElementById('battlefield-canvas'), game, t);

        if (uiState.upgradeOpen) {
          const upCanvas = document.getElementById('upgrade-tower-canvas');
          const tw = game.towers[uiState.upgradeLane];
          if (upCanvas && tw) {
            Art.drawTowerPreview(upCanvas, game.palette, game.towerModel, tw.upgrades, t);
          }
        }
      } else {
        // Animaciones en pantalla de configuración
        const pal = CFG.paletas.find((p) => p.id === setupState.paletteId) || CFG.paletas[0];
        Art.drawTowerPreview(document.getElementById('setup-tower-preview'), pal, setupState.towerModelId, {}, t);

        for (let i = 0; i < uiState.bgPreviewCanvases.length; i++) {
          const cv = uiState.bgPreviewCanvases[i];
          const bg = Fondos.get(cv.dataset.bgPreview);
          if (bg) {
            const ctx = cv.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            bg.draw(ctx, cv.width, cv.height, t + i * 0.4);
          }
        }
      }
    }

    animRafId = requestAnimationFrame(mainLoop);
  }

  // ===========================================================================
  // EVENTOS DE INTERACCIÓN (CANVAS TÁCTIL, TECLADO, BOTONES)
  // ===========================================================================
  function setupCanvasInteraction() {
    const canvas = document.getElementById('battlefield-canvas');

    function getLaneFromClientX(clientX) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return -1;
      const ratio = (clientX - rect.left) / rect.width;
      return Math.max(0, Math.min(CFG.laneCount - 1, Math.floor(ratio * CFG.laneCount)));
    }

    canvas.addEventListener('mousemove', (e) => {
      game.hoverLane = getLaneFromClientX(e.clientX);
    });
    canvas.addEventListener('mouseleave', () => {
      game.hoverLane = -1;
    });
    canvas.addEventListener('click', (e) => {
      const lane = getLaneFromClientX(e.clientX);
      if (lane >= 0) requestFireTower(lane);
    });
  }

  function setupKeyboard() {
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea') return;

      if (e.key === 'Escape') {
        if (uiState.upgradeOpen) { closeUpgradeModal(); return; }
        if (uiState.recordsOpen) { closeRecordsModal(); return; }
        const resetModal = document.getElementById('reset-modal');
        if (!resetModal.classList.contains('hidden')) {
          resetModal.classList.add('hidden');
          return;
        }
        return;
      }

      if (!game.active || game.gameOver || uiState.upgradeOpen || uiState.recordsOpen) return;

      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'p') {
        e.preventDefault();
        toggleManualPause();
        return;
      }

      if (game.paused) return;

      if (k === '1' || k === '2' || k === '3' || k === '4') {
        handleAnswer(Number(k) - 1);
      } else if (k === 'q') {
        requestFireTower(0);
      } else if (k === 'w') {
        requestFireTower(1);
      } else if (k === 'e') {
        requestFireTower(2);
      } else if (k === 'r') {
        requestFireTower(3);
      }
    });
  }

  function bindUiEvents() {
    // Sonido
    document.getElementById('btn-sound').addEventListener('click', () => {
      const on = Audio16.toggle();
      document.getElementById('sound-icon').textContent = on ? '🔊' : '🔇';
      document.getElementById('sound-text').textContent = on ? 'Sonido: ON' : 'Sonido: OFF';
    });

    // Récords
    document.getElementById('btn-records').addEventListener('click', () => openRecordsModal());
    document.getElementById('btn-records-close').addEventListener('click', closeRecordsModal);
    document.getElementById('btn-records-done').addEventListener('click', closeRecordsModal);
    document.getElementById('btn-records-clear').addEventListener('click', handleClearRecords);
    document.getElementById('records-modal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeRecordsModal();
    });

    // Reiniciar
    document.getElementById('btn-restart').addEventListener('click', () => {
      Audio16.playClick();
      if (!game.active) {
        renderSetupControls();
        return;
      }
      setPaused(true, false);
      document.getElementById('reset-modal').classList.remove('hidden');
    });
    document.getElementById('btn-reset-now').addEventListener('click', startGame);
    document.getElementById('btn-reset-setup').addEventListener('click', backToSetup);
    document.getElementById('btn-reset-cancel').addEventListener('click', () => {
      document.getElementById('reset-modal').classList.add('hidden');
      if (game.active && !game.gameOver && !game.manualPaused) setPaused(false, false);
    });

    // Inicio de partida
    document.getElementById('btn-start-game').addEventListener('click', startGame);

    // Pausa y fondo en vivo
    document.getElementById('btn-pause').addEventListener('click', toggleManualPause);
    document.getElementById('btn-resume-overlay').addEventListener('click', toggleManualPause);
    document.getElementById('btn-change-bg-live').addEventListener('click', () => {
      const list = Fondos.list();
      const idx = list.findIndex((b) => b.id === game.backgroundId);
      const next = list[(idx + 1) % list.length];
      game.backgroundId = next.id;
      setupState.backgroundId = next.id;
      Audio16.playSelect();
      showFieldBanner(`${next.icono} ESCENARIO: ${next.nombre.toUpperCase()}`, false, 1.8);
    });

    // Taller de mejoras
    document.getElementById('btn-close-upgrade').addEventListener('click', closeUpgradeModal);
    document.getElementById('upgrade-modal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeUpgradeModal();
    });

    // Game Over
    document.getElementById('btn-play-again').addEventListener('click', startGame);
    document.getElementById('btn-go-records').addEventListener('click', () => {
      document.getElementById('gameover-modal').classList.add('hidden');
      openRecordsModal(getActiveNivelId());
    });
    document.getElementById('btn-back-setup').addEventListener('click', backToSetup);
  }

  // ===========================================================================
  // INICIALIZACIÓN GENERAL
  // ===========================================================================
  function init() {
    if (root.BancoUI) {
      selectorEjercicios = root.BancoUI.crearSelector({
        gameId: CFG.id,
        defaultTemas: CFG.ejerciciosDefault.temas,
        defaultNivel: CFG.ejerciciosDefault.nivel,
        defaultTipo: CFG.ejerciciosDefault.tipo,
        onChange() {
          syncExerciseSummary();
          if (game.active && !game.gameOver) {
            loadNextExercise();
          }
        }
      });

      const topSelBtn = document.getElementById('btn-selector-ejercicios');
      const setupSelBtn = document.getElementById('btn-selector-setup');
      selectorEjercicios.bindButton(topSelBtn);
      selectorEjercicios.bindButton(setupSelBtn);

      // Pausar automáticamente al abrir el selector de ejercicios en mitad de la partida
      topSelBtn.addEventListener('click', () => {
        if (game.active && !game.gameOver) setPaused(true, false);
      });

      root.BancoUI.bindFullscreenButton('#btn-fullscreen');
    }

    renderSetupControls();
    renderBackgroundsGrid();
    syncExerciseSummary();
    setupCanvasInteraction();
    setupKeyboard();
    bindUiEvents();

    if (!animRafId) {
      animRafId = requestAnimationFrame(mainLoop);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
