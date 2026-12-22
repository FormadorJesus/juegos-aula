/**
 * jenga_3d/js/juego.js
 * ============================================================================
 * CONTROLADOR PRINCIPAL DE TORRE JENGA 3D
 * ============================================================================
 * Conecta:
 *  - Motor 3D interactivo (Jenga3DEngine)
 *  - Sintetizador de madera (JengaAudio)
 *  - Banco de Ejercicios Matemáticos (BancoUI / BancoMatematicas)
 *  - Gestión de turnos (1 a 4 jugadores/equipos), temporizador opcional,
 *    desplazamiento de fichas superiores en fallo y resolución de perdedor
 *    ("el último en fallar será quien pierda").
 */
(function (root) {
  'use strict';

  const TEAM_COLORS = [
    { hex: '#e07a5f', name: 'Terracota' },
    { hex: '#38bdf8', name: 'Azul Cobalto' },
    { hex: '#4ade80', name: 'Verde Bosque' },
    { hex: '#fbbf24', name: 'Ámbar Dorado' }
  ];

  const DEFAULT_NAMES = ['Equipo 1', 'Equipo 2', 'Equipo 3', 'Equipo 4'];
  const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

  const state = {
    screen: 'setup',         // 'setup' | 'play'
    playerCount: 2,
    playerNames: DEFAULT_NAMES.slice(),
    layers: 15,              // 12 | 15 | 18
    sensitivity: 'normal',   // 'normal' | 'tensa'
    timerSeconds: 0,         // 0 (sin límite) | 20 | 30 | 45

    // Estado en partida
    players: [],
    activePlayerIdx: 0,
    turnNumber: 1,
    phase: 'pick',           // 'pick' | 'question' | 'animating' | 'collapsed'
    selectedBlock: null,
    selectedBlockInfo: null,
    currentExercise: null,
    lastFailedPlayerId: null,
    lastFailedName: '',
    totalExtracted: 0,

    // Temporizador
    timeLeft: 0,
    timerId: null,
    lastTickSec: null
  };

  let engine = null;
  let selectorEjercicios = null;
  let bannerTimeout = null;
  let nextTurnTimeout = null;

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ==========================================================================
   * INICIALIZACIÓN DE BANCO DE EJERCICIOS Y BARRA SUPERIOR
   * ========================================================================== */
  function initTopControls() {
    if (root.BancoUI && typeof root.BancoUI.crearSelector === 'function') {
      selectorEjercicios = root.BancoUI.crearSelector({
        gameId: 'jenga_3d',
        defaultTemas: ['enteros'],
        defaultNivel: '1eso',
        defaultTipo: 'operacion',
        mostrarModalidad: true,
        notaModalidad: 'Recomendado: Operaciones ágiles para sacar fichas a buen ritmo.',
        onChange: () => updateBankSummary()
      });
      selectorEjercicios.bindButton($('btn-selector-top'));
      selectorEjercicios.bindButton($('btn-selector-setup'));
      updateBankSummary();
    }

    if (root.BancoUI && typeof root.BancoUI.bindFullscreenButton === 'function') {
      root.BancoUI.bindFullscreenButton($('btn-fullscreen'), {
        enterText: '⛶ Pantalla completa',
        exitText: '🗗 Salir pantalla'
      });
    }

    $('btn-sound').addEventListener('click', () => {
      const on = root.JengaAudio.toggle();
      $('sound-icon').textContent = on ? '🔊' : '🔇';
      $('sound-text').textContent = on ? 'Sonido' : 'Silencio';
    });

    $('btn-restart-top').addEventListener('click', () => {
      if (state.screen === 'setup') return;
      $('reset-modal').classList.remove('hidden');
    });

    $('btn-reset-now').addEventListener('click', () => {
      $('reset-modal').classList.add('hidden');
      startNewMatch();
    });
    $('btn-reset-setup').addEventListener('click', () => {
      $('reset-modal').classList.add('hidden');
      goToSetup();
    });
    $('btn-reset-cancel').addEventListener('click', () => {
      $('reset-modal').classList.add('hidden');
    });
  }

  function updateBankSummary() {
    if (!selectorEjercicios) return;
    const resumen = selectorEjercicios.getResumenDetallado
      ? selectorEjercicios.getResumenDetallado()
      : selectorEjercicios.getResumen();
    $('brand-sub').textContent = resumen;
    $('setup-bank-summary').innerHTML = `Banco activo: <strong>${escapeHtml(resumen)}</strong>`;
  }

  /* ==========================================================================
   * PANTALLA DE CONFIGURACIÓN
   * ========================================================================== */
  function buildSegmented(containerId, options, currentVal, onSelect) {
    const el = $(containerId);
    el.innerHTML = options.map((opt) => `
      <button type="button" class="seg-btn ${opt.val === currentVal ? 'active' : ''}" data-val="${escapeHtml(opt.val)}">
        ${escapeHtml(opt.label)}
      </button>
    `).join('');

    el.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.val;
        const matched = options.find((o) => String(o.val) === raw);
        if (!matched) return;
        onSelect(matched.val);
        el.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
  }

  function renderPlayerNameInputs() {
    const grid = $('player-names-grid');
    let html = '';
    for (let i = 0; i < state.playerCount; i++) {
      const col = TEAM_COLORS[i % TEAM_COLORS.length].hex;
      const val = state.playerNames[i] || DEFAULT_NAMES[i];
      html += `
        <label class="player-input-card">
          <span class="player-swatch" style="background:${col}"></span>
          <input type="text" maxlength="20" data-player-idx="${i}" value="${escapeHtml(val)}" placeholder="Nombre jugador ${i + 1}" aria-label="Nombre jugador ${i + 1}" />
        </label>
      `;
    }
    grid.innerHTML = html;
    grid.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = Number(inp.dataset.playerIdx);
        state.playerNames[idx] = inp.value;
      });
    });
  }

  function initSetupControls() {
    buildSegmented('player-count-row', [
      { val: 1, label: '1 (Solo)' },
      { val: 2, label: '2' },
      { val: 3, label: '3' },
      { val: 4, label: '4' }
    ], state.playerCount, (val) => {
      state.playerCount = val;
      renderPlayerNameInputs();
    });

    buildSegmented('height-row', [
      { val: 12, label: '12 pisos' },
      { val: 15, label: '15 pisos' },
      { val: 18, label: '18 pisos' }
    ], state.layers, (val) => {
      state.layers = val;
    });

    buildSegmented('sensitivity-row', [
      { val: 'normal', label: 'Normal' },
      { val: 'tensa', label: 'Tensa' }
    ], state.sensitivity, (val) => {
      state.sensitivity = val;
    });

    buildSegmented('timer-row', [
      { val: 0, label: 'Sin límite' },
      { val: 20, label: '20 s' },
      { val: 30, label: '30 s' },
      { val: 45, label: '45 s' }
    ], state.timerSeconds, (val) => {
      state.timerSeconds = val;
    });

    renderPlayerNameInputs();

    $('btn-start-game').addEventListener('click', () => {
      root.JengaAudio.woodTap();
      startNewMatch();
    });
  }

  /* ==========================================================================
   * MOTOR 3D Y CONTROLES DE CÁMARA
   * ========================================================================== */
  function ensureEngine() {
    if (engine) return engine;
    const canvas = $('jenga-canvas');
    engine = new root.Jenga3DEngine(canvas, {
      layers: state.layers,
      sensitivity: state.sensitivity,
      onHoverChange: handleBlockHover,
      onBlockClick: handleBlockClick,
      onStabilityChange: updateStabilityHud,
      onWoodImpact: (intensity) => root.JengaAudio.woodImpact(intensity),
      onCollapseComplete: handleCollapseComplete
    });

    $('btn-rot-left').addEventListener('click', () => engine.rotateBy(-Math.PI * 0.5));
    $('btn-rot-right').addEventListener('click', () => engine.rotateBy(Math.PI * 0.5));
    $('btn-view-front').addEventListener('click', () => engine.setViewPreset('front'));
    $('btn-view-top').addEventListener('click', () => engine.setViewPreset('top'));
    $('btn-zoom-in').addEventListener('click', () => engine.zoomBy(-2.0));
    $('btn-zoom-out').addEventListener('click', () => engine.zoomBy(2.0));

    const autoBtn = $('btn-autorotate');
    autoBtn.addEventListener('click', () => {
      const next = !engine.camera.autoRotate;
      engine.setAutoRotate(next);
      autoBtn.classList.toggle('active', next);
    });

    return engine;
  }

  function handleBlockHover(block, info) {
    const tt = $('block-tooltip');
    if (!block || !info || state.phase !== 'pick') {
      tt.classList.add('hidden');
      return;
    }
    const levelLabel = `Nivel ${block.layer + 1} · ${info.slotName || 'Ficha'}`;
    $('tooltip-level').textContent = levelLabel;

    const riskEl = $('tooltip-risk');
    if (!info.removable) {
      riskEl.textContent = `🔒 ${info.reason}`;
      riskEl.className = 'tt-risk locked';
    } else {
      riskEl.textContent = `${info.riskLabel} · ${info.layersAbove} pisos encima`;
      riskEl.className = `tt-risk ${info.risk}`;
    }
    tt.classList.remove('hidden');
  }

  function handleBlockClick(block, info) {
    if (state.phase !== 'pick' || !block || !info) return;

    if (!info.removable) {
      root.JengaAudio.blocked();
      showStageBanner(`🔒 ${info.reason}`, 'warn', 1700);
      return;
    }

    root.JengaAudio.woodTap();
    state.selectedBlock = block;
    state.selectedBlockInfo = info;
    state.phase = 'question';

    engine.selectBlock(block.id);
    engine.setInteractive(false);
    $('block-tooltip').classList.add('hidden');

    openOperationForSelectedBlock();
  }

  /* ==========================================================================
   * FLUJO DE PARTIDA Y OPERACIONES MATEMÁTICAS
   * ========================================================================== */
  function goToSetup() {
    clearTimers();
    state.screen = 'setup';
    $('result-modal').classList.add('hidden');
    $('btn-show-results-again').classList.add('hidden');
    $('play-screen').classList.add('hidden');
    $('setup-screen').classList.remove('hidden');
  }

  function startNewMatch() {
    clearTimers();

    // Construir lista de jugadores
    state.players = [];
    for (let i = 0; i < state.playerCount; i++) {
      const cleanName = (state.playerNames[i] || '').trim() || DEFAULT_NAMES[i];
      state.players.push({
        id: i + 1,
        name: cleanName,
        color: TEAM_COLORS[i % TEAM_COLORS.length].hex,
        cleanPulls: 0,
        fails: 0
      });
    }

    state.screen = 'play';
    state.activePlayerIdx = 0;
    state.turnNumber = 1;
    state.phase = 'pick';
    state.selectedBlock = null;
    state.selectedBlockInfo = null;
    state.currentExercise = null;
    state.lastFailedPlayerId = null;
    state.lastFailedName = '';
    state.totalExtracted = 0;

    $('setup-screen').classList.add('hidden');
    $('result-modal').classList.add('hidden');
    $('btn-show-results-again').classList.add('hidden');
    $('play-screen').classList.remove('hidden');

    const eng = ensureEngine();
    eng.resize();
    eng.resetTower(state.layers, state.sensitivity);
    eng.setInteractive(true);
    $('btn-autorotate').classList.remove('active');

    renderTurnHud();
    renderScoreboard();
    showIdlePanel();
    updateStabilityHud(eng.getStabilitySnapshot());
    showStageBanner('Gira la torre en 3D y toca una ficha', 'warn', 2100);
  }

  function getActivePlayer() {
    return state.players[state.activePlayerIdx] || state.players[0];
  }

  function renderTurnHud() {
    const p = getActivePlayer();
    if (!p) return;
    $('turn-card').style.borderLeftColor = p.color;
    $('turn-dot').style.background = p.color;
    $('turn-player-name').textContent = p.name;
    $('turn-counter').textContent = `Turno ${state.turnNumber}`;
  }

  function renderScoreboard() {
    const strip = $('scoreboard-strip');
    strip.innerHTML = state.players.map((p, idx) => {
      const isActive = idx === state.activePlayerIdx && state.phase !== 'collapsed';
      return `
        <div class="score-pill ${isActive ? 'active' : ''}">
          <div class="score-pill-top">
            <span class="mini-dot" style="background:${p.color}"></span>
            <span class="p-label">${escapeHtml(p.name)}</span>
          </div>
          <div class="score-pill-nums">
            <span class="num-ok" title="Fichas sacadas limpias">✓ ${p.cleanPulls}</span>
            <span class="num-fail" title="Fallos">✕ ${p.fails}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function updateStabilityHud(snap) {
    if (!snap) return;
    const pct = snap.stability;
    const fill = $('stab-bar-fill');
    fill.style.width = `${pct}%`;
    fill.classList.remove('warn', 'danger');
    if (snap.instability >= 75 || snap.status === 'derrumbada') {
      fill.classList.add('danger');
    } else if (snap.instability >= 45) {
      fill.classList.add('warn');
    }

    const badge = $('stab-status-badge');
    const labels = {
      estable: 'Estable',
      inestable: 'Inestable',
      critica: '¡Crítica!',
      derrumbada: '¡Caída!'
    };
    badge.textContent = labels[snap.status] || 'Estable';
    badge.className = `stab-badge ${snap.status}`;

    $('stab-percent').textContent = `${pct}%`;
    $('stab-blocks-meta').textContent = `${snap.remaining} fichas`;
    $('stat-extracted').textContent = String(snap.extracted);
    $('stat-instability').textContent = `${snap.instability}%`;
  }

  function showIdlePanel() {
    $('question-state').classList.add('hidden');
    $('idle-state').classList.remove('hidden');

    const callout = $('last-fail-callout');
    if (state.lastFailedName) {
      callout.textContent = `⚠️ Último fallo: ${state.lastFailedName}`;
      callout.classList.remove('hidden');
    } else {
      callout.classList.add('hidden');
    }
  }

  function showStageBanner(text, kind, durationMs) {
    const el = $('stage-banner');
    el.textContent = text;
    el.className = `stage-banner ${kind || 'warn'}`;
    el.classList.remove('hidden');
    if (bannerTimeout) clearTimeout(bannerTimeout);
    if (durationMs) {
      bannerTimeout = setTimeout(() => {
        el.classList.add('hidden');
      }, durationMs);
    }
  }

  function requestExercise() {
    if (selectorEjercicios && typeof selectorEjercicios.solicitarEjercicio === 'function') {
      return selectorEjercicios.solicitarEjercicio();
    }
    if (root.BancoMatematicas && typeof root.BancoMatematicas.solicitarEjercicio === 'function') {
      return root.BancoMatematicas.solicitarEjercicio({ tema: 'enteros', nivel: '1eso', tipo: 'operacion' });
    }
    // Respaldo mínimo si el banco no estuviese cargado
    const a = 2 + Math.floor(Math.random() * 11);
    const b = 2 + Math.floor(Math.random() * 9);
    const res = a * b;
    const opts = [String(res), String(res + a), String(res - b), String(res + 2)];
    return {
      temaLabel: 'Cálculo',
      nivelLabel: 'Aula',
      tipo: 'operacion',
      enunciado: `${a} × ${b} = ?`,
      opciones: opts,
      respuestaCorrecta: String(res),
      indiceCorrecto: 0,
      explicacion: `${a} × ${b} = ${res}.`
    };
  }

  function openOperationForSelectedBlock() {
    const ex = requestExercise();
    state.currentExercise = ex;

    const b = state.selectedBlock;
    const info = state.selectedBlockInfo;

    $('idle-state').classList.add('hidden');
    $('question-state').classList.remove('hidden');
    $('q-feedback').classList.add('hidden');

    $('q-block-badge').textContent = `Nivel ${b.layer + 1} · ${info.slotName} (${info.layersAbove} encima)`;
    $('q-topic-badge').textContent = `${ex.temaLabel || 'Matemáticas'} · ${ex.nivelLabel || ''}`;

    const enunEl = $('q-enunciado');
    enunEl.textContent = ex.enunciado;
    const isLong = String(ex.enunciado || '').length > 42 || ex.tipo === 'problema';
    enunEl.classList.toggle('is-problem', isLong);

    const optsWrap = $('q-options');
    const longOpt = (ex.opciones || []).some((o) => String(o).length > 16);
    optsWrap.classList.toggle('single-col', longOpt);

    optsWrap.innerHTML = (ex.opciones || []).map((opt, idx) => `
      <button type="button" class="opt-btn" data-opt-idx="${idx}">
        <span class="opt-letter">${OPTION_LETTERS[idx] || (idx + 1)}</span>
        <span class="opt-text">${escapeHtml(opt)}</span>
      </button>
    `).join('');

    optsWrap.querySelectorAll('.opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosenIdx = Number(btn.dataset.optIdx);
        submitAnswer(chosenIdx);
      });
    });

    startQuestionTimer();
  }

  function startQuestionTimer() {
    stopQuestionTimer();
    const wrap = $('q-timer-wrap');
    if (!state.timerSeconds || state.timerSeconds <= 0) {
      wrap.classList.add('hidden');
      return;
    }

    state.timeLeft = state.timerSeconds;
    state.lastTickSec = state.timerSeconds;
    wrap.classList.remove('hidden');
    updateTimerUi();

    const startTs = performance.now();
    const totalMs = state.timerSeconds * 1000;

    state.timerId = setInterval(() => {
      const elapsed = performance.now() - startTs;
      const rem = Math.max(0, (totalMs - elapsed) / 1000);
      state.timeLeft = rem;
      updateTimerUi();

      const ceilSec = Math.ceil(rem);
      if (ceilSec <= 5 && ceilSec > 0 && ceilSec !== state.lastTickSec) {
        state.lastTickSec = ceilSec;
        root.JengaAudio.tick();
      }

      if (rem <= 0) {
        stopQuestionTimer();
        submitAnswer(-1); // Tiempo agotado = fallo
      }
    }, 100);
  }

  function updateTimerUi() {
    const pct = state.timerSeconds > 0 ? Math.max(0, (state.timeLeft / state.timerSeconds) * 100) : 100;
    const fill = $('q-timer-fill');
    fill.style.width = `${pct}%`;
    fill.classList.toggle('urgent', state.timeLeft <= 6);
    $('q-timer-text').textContent = `${Math.ceil(state.timeLeft)}s`;
  }

  function stopQuestionTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function clearTimers() {
    stopQuestionTimer();
    if (bannerTimeout) { clearTimeout(bannerTimeout); bannerTimeout = null; }
    if (nextTurnTimeout) { clearTimeout(nextTurnTimeout); nextTurnTimeout = null; }
  }

  function submitAnswer(chosenIdx) {
    if (state.phase !== 'question' || !state.currentExercise || !state.selectedBlock) return;
    stopQuestionTimer();
    state.phase = 'animating';

    const ex = state.currentExercise;
    const isCorrect = chosenIdx === ex.indiceCorrecto;
    const player = getActivePlayer();
    const blockId = state.selectedBlock.id;

    // Marcar botones visualmente
    const buttons = $('q-options').querySelectorAll('.opt-btn');
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === ex.indiceCorrecto) btn.classList.add('correct');
      else if (idx === chosenIdx && !isCorrect) btn.classList.add('wrong');
    });

    const fb = $('q-feedback');
    if (isCorrect) {
      player.cleanPulls++;
      state.totalExtracted++;
      fb.className = 'q-feedback ok';
      fb.innerHTML = `<strong>✓ ¡Correcto!</strong> La ficha sale limpia sin mover la torre.`;
      fb.classList.remove('hidden');

      root.JengaAudio.woodSlideSuccess();
      showStageBanner(`✓ ${player.name}: ¡Ficha extraída limpia!`, 'ok', 1800);
      renderScoreboard();

      engine.extractBlockClean(blockId, () => {
        nextTurnTimeout = setTimeout(() => {
          advanceTurn();
        }, 620);
      });
    } else {
      player.fails++;
      state.lastFailedPlayerId = player.id;
      state.lastFailedName = player.name;

      const reasonPrefix = chosenIdx === -1 ? '⏱️ ¡Tiempo agotado!' : '✕ ¡Operación incorrecta!';
      const explText = ex.explicacion ? ` ${escapeHtml(ex.explicacion)}` : ` Respuesta correcta: ${escapeHtml(ex.respuestaCorrecta)}.`;
      fb.className = 'q-feedback fail';
      fb.innerHTML = `<strong>${reasonPrefix}</strong> Se descolocan las fichas por encima.${explText}`;
      fb.classList.remove('hidden');

      renderScoreboard();

      const res = engine.applyFailureDisplacement(blockId);
      if (res.collapsed) {
        state.phase = 'collapsed';
        root.JengaAudio.towerCollapse();
        showStageBanner(`💥 ¡${player.name} ha derribado la torre!`, 'fail', 4000);
      } else {
        root.JengaAudio.woodJoltFail();
        showStageBanner(
          `⚠️ ¡Fallo! ${res.displacedCount} fichas superiores descolocadas (${res.instability}% desequilibrio)`,
          'fail',
          2200
        );
        nextTurnTimeout = setTimeout(() => {
          advanceTurn();
        }, 1650);
      }
    }
  }

  function advanceTurn() {
    if (state.phase === 'collapsed' || state.screen !== 'play') return;
    state.selectedBlock = null;
    state.selectedBlockInfo = null;
    state.currentExercise = null;
    state.activePlayerIdx = (state.activePlayerIdx + 1) % state.players.length;
    state.turnNumber++;
    state.phase = 'pick';

    renderTurnHud();
    renderScoreboard();
    showIdlePanel();
    engine.setInteractive(true);
  }

  /* ==========================================================================
   * DERRUMBE Y RESULTADO FINAL ("EL ÚLTIMO EN FALLAR PIERDE")
   * ========================================================================== */
  function handleCollapseComplete() {
    if (state.screen !== 'play') return;

    const loser = state.players.find((p) => p.id === state.lastFailedPlayerId) || getActivePlayer();
    const survivors = state.players
      .filter((p) => p.id !== loser.id)
      .sort((a, b) => (b.cleanPulls - a.cleanPulls) || (a.fails - b.fails));

    $('result-subtitle').textContent =
      `La torre se desequilibró tras ${state.totalExtracted} ${state.totalExtracted === 1 ? 'ficha extraída limpia' : 'fichas extraídas limpias'}.`;

    const loserBox = $('result-loser-box');
    loserBox.innerHTML = `
      <span class="rc-tag">PERDEDOR · ÚLTIMO EN FALLAR</span>
      <span class="rc-name" style="color:${loser.color}">${escapeHtml(loser.name)}</span>
      <span class="rc-detail">Su último fallo descolocó las fichas superiores y provocó el derrumbe.</span>
    `;

    const winnerBox = $('result-winner-box');
    if (survivors.length > 0) {
      const winnerNames = survivors.map((s) => s.name).join(' · ');
      const top = survivors[0];
      winnerBox.innerHTML = `
        <span class="rc-tag">${survivors.length === 1 ? 'GANADOR DE LA PARTIDA' : 'SUPERVIVIENTES (GANAN)'}</span>
        <span class="rc-name">${escapeHtml(winnerNames)}</span>
        <span class="rc-detail">Mejor pulso: ${escapeHtml(top.name)} con ${top.cleanPulls} ${top.cleanPulls === 1 ? 'extracción limpia' : 'extracciones limpias'}.</span>
      `;
      winnerBox.classList.remove('hidden');
    } else {
      winnerBox.classList.add('hidden');
    }

    const ordered = [...survivors, loser];
    $('result-tbody').innerHTML = ordered.map((p) => {
      const isLoser = p.id === loser.id;
      return `
        <tr>
          <td>
            <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${p.color};margin-right:7px;"></span>
            <strong>${escapeHtml(p.name)}</strong>
          </td>
          <td class="num-ok">${p.cleanPulls}</td>
          <td class="num-fail">${p.fails}</td>
          <td>${isLoser ? '💥 Pierde' : '🏆 A salvo'}</td>
        </tr>
      `;
    }).join('');

    $('result-modal').classList.remove('hidden');
  }

  function initResultModal() {
    $('btn-rematch').addEventListener('click', () => {
      root.JengaAudio.woodTap();
      startNewMatch();
    });

    $('btn-inspect-rubble').addEventListener('click', () => {
      $('result-modal').classList.add('hidden');
      $('btn-show-results-again').classList.remove('hidden');
    });

    $('btn-show-results-again').addEventListener('click', () => {
      $('btn-show-results-again').classList.add('hidden');
      $('result-modal').classList.remove('hidden');
    });

    $('btn-back-setup').addEventListener('click', () => {
      goToSetup();
    });
  }

  /* ==========================================================================
   * ATAJOS DE TECLADO (1-4 / A-D PARA RESPONDER, FLECHAS PARA GIRAR)
   * ========================================================================== */
  function initKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (state.screen !== 'play') return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

      if (state.phase === 'question') {
        const k = e.key.toLowerCase();
        const map = { '1': 0, '2': 1, '3': 2, '4': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3 };
        if (Object.prototype.hasOwnProperty.call(map, k)) {
          e.preventDefault();
          submitAnswer(map[k]);
        }
      } else if (state.phase === 'pick' && engine) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          engine.rotateBy(-Math.PI * 0.25);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          engine.rotateBy(Math.PI * 0.25);
        }
      }
    });
  }

  /* ==========================================================================
   * ARRANQUE
   * ========================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    initTopControls();
    initSetupControls();
    initResultModal();
    initKeyboard();
  });
})(typeof window !== 'undefined' ? window : globalThis);
