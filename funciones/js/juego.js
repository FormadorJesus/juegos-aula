/* ==========================================================================
   CONTROLADOR PRINCIPAL DEL PUENTE LCARS (ESTADO, CONTROLES, FLUJO SIN FALLOS)
   ========================================================================== */

(() => {
  const state = {
    mode: 'mix',
    shipId: 'enterprise',
    queue: [],
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    cleared: 0,
    shields: 3,
    inputStr: '',
    selectedX: 0,
    hasSelection: false,
    replaceOnNextDigit: false,
    phase: 'IDLE', // IDLE | AIMING | FLYING | CROSSING | RECOIL | WARP | RESULT
    revealed: false,
    waveSolved: false,
    probes: [], // Sondas fallidas [{ x, valText }] mostradas sin revelar toda la gráfica
    // Variables de animación en Canvas
    shipX: 0,
    shipYNorm: 0.875,
    shipBank: 0,
    targetX: 0,
    warpProgress: 0,
    warpBounced: false,
    shakeTime: 0,
    scanAlpha: 0,
    shieldSurge: 0,
    impactFlash: 0,
    explosion: null,
    particles: [],
    stars: [],
    time: 0
  };

  let dom = {};

  function collectDOM() {
    dom = {
      missionSelect: document.getElementById('missionSelect'),
      shipSelect: document.getElementById('shipSelect'),
      statLevel: document.getElementById('statLevel'),
      statScore: document.getElementById('statScore'),
      statStreak: document.getElementById('statStreak'),
      shieldsDisplay: document.getElementById('shieldsDisplay'),
      btnRecharge: document.getElementById('btnRecharge'),
      btnPencil: document.getElementById('btnPencil'),
      btnMute: document.getElementById('btnMute'),
      btnFullscreen: document.getElementById('btn-fullscreen'),
      categoryBadge: document.getElementById('categoryBadge'),
      mathFormula: document.getElementById('mathFormula'),
      canvasFrame: document.getElementById('canvasFrame'),
      spaceCanvas: document.getElementById('spaceCanvas'),
      coordValue: document.getElementById('coordValue'),
      xSlider: document.getElementById('xSlider'),
      btnLaunch: document.getElementById('btnLaunch'),
      btnNextConsole: document.getElementById('btnNextConsole'),
      btnFloatingNext: document.getElementById('btnFloatingNext'),
      btnWarp: document.getElementById('btnWarp'),
      btnHint: document.getElementById('btnHint'),
      btnReveal: document.getElementById('btnReveal'),
      hintBox: document.getElementById('hintBox'),
      feedbackOverlay: document.getElementById('feedbackOverlay'),
      feedbackTitle: document.getElementById('feedbackTitle'),
      feedbackBody: document.getElementById('feedbackBody'),
      domainBox: document.getElementById('domainBox'),
      btnCloseFeedback: document.getElementById('btnCloseFeedback'),
      btnRechargeInline: document.getElementById('btnRechargeInline'),
      btnRetryWave: document.getElementById('btnRetryWave'),
      btnNextWave: document.getElementById('btnNextWave'),
      summaryModal: document.getElementById('summaryModal'),
      sumScore: document.getElementById('sumScore'),
      sumCleared: document.getElementById('sumCleared'),
      sumBestStreak: document.getElementById('sumBestStreak'),
      btnReplayMission: document.getElementById('btnReplayMission'),
      btnNextCategory: document.getElementById('btnNextCategory')
    };
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildQueue(mode) {
    if (mode === 'mix') {
      const r = shuffle(MISSION_BANK.racionales).slice(0, 3);
      const rad = shuffle(MISSION_BANK.radicales).slice(0, 2);
      const log = shuffle(MISSION_BANK.logaritmicas).slice(0, 2);
      const pro = shuffle(MISSION_BANK.pro).slice(0, 3);
      return shuffle([...r, ...rad, ...log, ...pro]);
    }
    return [...MISSION_BANK[mode]];
  }

  function currentWave() {
    return state.queue[state.index];
  }

  function isInteractivePhase() {
    return state.phase === 'IDLE' || (state.phase === 'RESULT' && !state.waveSolved);
  }

  function resetToAimingIfFailedResult() {
    if (state.phase === 'RESULT' && !state.waveSolved) {
      state.phase = 'IDLE';
      state.shipYNorm = SpaceRenderer.getLaunchYNorm();
      state.explosion = null;
      hideFeedback();
    }
  }

  function syncActionButtons() {
    const canAdvance = state.waveSolved || state.revealed;
    const overlayVisible = dom.feedbackOverlay.classList.contains('show');

    if (state.waveSolved) {
      dom.btnLaunch.style.display = 'none';
      dom.btnNextConsole.style.display = 'inline-flex';
      dom.btnWarp.disabled = true;
      dom.btnWarp.style.opacity = '0.45';
    } else {
      dom.btnLaunch.style.display = 'inline-flex';
      dom.btnNextConsole.style.display = 'none';
      dom.btnWarp.disabled = false;
      dom.btnWarp.style.opacity = '1';
    }

    // Botón flotante si el usuario cerró el panel de resultado tras resolver o revelar
    dom.btnFloatingNext.style.display = (canAdvance && !overlayVisible) ? 'inline-flex' : 'none';
  }

  function startMission(mode) {
    state.mode = mode;
    state.queue = buildQueue(mode);
    state.index = 0;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.cleared = 0;
    state.shields = 3;
    dom.summaryModal.classList.remove('show');
    loadWave();
    updateHUD();
  }

  function loadWave() {
    const wave = currentWave();
    if (!wave) {
      showSummary();
      return;
    }
    state.phase = 'IDLE';
    state.revealed = false;
    state.waveSolved = false;
    state.probes = [];
    state.shipYNorm = SpaceRenderer.getLaunchYNorm();
    state.shipBank = 0;
    state.warpProgress = 0;
    state.warpBounced = false;
    state.scanAlpha = 0;
    state.shieldSurge = 0;
    state.impactFlash = 0;
    state.explosion = null;
    state.particles = [];
    state.inputStr = '';
    state.hasSelection = false;
    state.replaceOnNextDigit = false;
    state.selectedX = 0;
    state.shipX = 0;

    dom.categoryBadge.textContent = wave.category;
    dom.mathFormula.innerHTML = wave.formulaHTML;
    dom.xSlider.value = '0';
    dom.hintBox.classList.remove('show');
    dom.hintBox.textContent = '';
    hideFeedback();
    renderCoordDisplay();
    updateHUD();
    syncActionButtons();
  }

  function nextWave() {
    SoundFX.click();
    state.index++;
    loadWave();
  }

  function updateHUD() {
    dom.statLevel.textContent = `${Math.min(state.index + 1, state.queue.length)}/${state.queue.length}`;
    dom.statScore.textContent = state.score;
    dom.statStreak.textContent = `${state.streak}🔥`;
    const icons = dom.shieldsDisplay.querySelectorAll('.shield-icon');
    icons.forEach((el, i) => {
      el.classList.toggle('lost', i >= state.shields);
    });
  }

  function renderCoordDisplay() {
    if (!state.hasSelection && state.inputStr === '') {
      dom.coordValue.textContent = 'Elige valor';
      dom.coordValue.classList.add('placeholder');
    } else {
      dom.coordValue.textContent = state.inputStr !== '' ? state.inputStr : formatNum(state.selectedX);
      dom.coordValue.classList.remove('placeholder');
    }
  }

  function setCoordinateFromNumber(val, source = 'slider') {
    if (!isInteractivePhase()) return;
    resetToAimingIfFailedResult();
    if (dom.feedbackOverlay.classList.contains('show')) hideFeedback();

    const clamped = Math.max(-8, Math.min(8, Math.round(val * 100) / 100));
    state.selectedX = clamped;
    state.inputStr = formatNum(clamped);
    state.hasSelection = true;
    state.replaceOnNextDigit = (source === 'slider' || source === 'canvas');
    dom.xSlider.value = String(clamped);
    renderCoordDisplay();
  }

  function handleNumpadKey(key) {
    if (!isInteractivePhase()) return;
    resetToAimingIfFailedResult();
    if (dom.feedbackOverlay.classList.contains('show')) hideFeedback();
    SoundFX.click();

    if (key === 'clear') {
      state.inputStr = '';
      state.hasSelection = false;
      state.replaceOnNextDigit = false;
      state.selectedX = 0;
      dom.xSlider.value = '0';
      renderCoordDisplay();
      return;
    }

    if (key === 'back') {
      state.replaceOnNextDigit = false;
      state.inputStr = state.inputStr.slice(0, -1);
      if (state.inputStr === '' || state.inputStr === '-') {
        state.hasSelection = false;
      } else {
        const parsed = parseFloat(state.inputStr);
        if (!Number.isNaN(parsed)) {
          state.selectedX = parsed;
          state.hasSelection = true;
          dom.xSlider.value = String(Math.max(-8, Math.min(8, parsed)));
        }
      }
      renderCoordDisplay();
      return;
    }

    if (key === 'sign') {
      state.replaceOnNextDigit = false;
      if (state.inputStr === '') {
        state.inputStr = '-';
        state.hasSelection = false;
      } else if (state.inputStr === '-') {
        state.inputStr = '';
        state.hasSelection = false;
      } else if (state.inputStr.startsWith('-')) {
        state.inputStr = state.inputStr.slice(1);
      } else {
        state.inputStr = '-' + state.inputStr;
      }
      const parsed = parseFloat(state.inputStr);
      if (!Number.isNaN(parsed)) {
        state.selectedX = parsed;
        state.hasSelection = true;
        dom.xSlider.value = String(Math.max(-8, Math.min(8, parsed)));
      }
      renderCoordDisplay();
      return;
    }

    if (key === '-') {
      // Si viene de deslizador/canvas o está vacío, iniciar número negativo; si ya escribía, alternar signo
      if (state.replaceOnNextDigit || state.inputStr === '') {
        state.inputStr = '-';
        state.hasSelection = false;
        state.replaceOnNextDigit = false;
      } else if (state.inputStr === '-') {
        state.inputStr = '';
        state.hasSelection = false;
      } else if (state.inputStr.startsWith('-')) {
        state.inputStr = state.inputStr.slice(1);
      } else {
        state.inputStr = '-' + state.inputStr;
      }
      const parsed = parseFloat(state.inputStr);
      if (!Number.isNaN(parsed)) {
        state.selectedX = parsed;
        state.hasSelection = true;
        dom.xSlider.value = String(Math.max(-8, Math.min(8, parsed)));
      }
      renderCoordDisplay();
      return;
    }

    if (key === '.') {
      if (state.replaceOnNextDigit) {
        state.inputStr = '0.';
        state.replaceOnNextDigit = false;
        state.hasSelection = true;
        state.selectedX = 0;
        renderCoordDisplay();
        return;
      }
      if (!state.inputStr.includes('.')) {
        state.inputStr = (state.inputStr === '' || state.inputStr === '-') ? state.inputStr + '0.' : state.inputStr + '.';
        renderCoordDisplay();
      }
      return;
    }

    // Dígito 0-9
    if (state.replaceOnNextDigit) {
      state.inputStr = '';
      state.replaceOnNextDigit = false;
    }
    if (state.inputStr.length >= 6) return;
    state.inputStr += key;
    const parsed = parseFloat(state.inputStr);
    if (!Number.isNaN(parsed)) {
      state.selectedX = parsed;
      state.hasSelection = true;
      dom.xSlider.value = String(Math.max(-8, Math.min(8, parsed)));
    }
    renderCoordDisplay();
  }

  /* ========================================================================
     PROPULSIÓN IMPULSO, SALTO WARP Y EVALUACIÓN MATEMÁTICA
     ======================================================================== */
  function launchShip() {
    if (state.waveSolved) {
      nextWave();
      return;
    }
    if (!isInteractivePhase()) return;
    resetToAimingIfFailedResult();

    const parsed = parseFloat(state.inputStr);
    if (!state.hasSelection || Number.isNaN(parsed)) {
      showFeedback(
        'info',
        '⚠️ Fija una coordenada x en el timón',
        'Introduce un valor de <strong>x</strong> en el teclado LCARS, mueve el deslizador o toca el visor astrométrico antes de dar impulso.',
        null,
        { showNext: false, showRetry: false }
      );
      return;
    }

    if (parsed < -8 || parsed > 8) {
      showFeedback(
        'info',
        '📡 Coordenada fuera de sensores [−8, 8]',
        'El cuadrante visible cubre <strong>[−8, 8]</strong>. Introduce un valor de x dentro de ese intervalo.',
        null,
        { showNext: false, showRetry: false }
      );
      return;
    }

    hideFeedback();
    state.selectedX = parsed;
    state.targetX = parsed;
    state.phase = 'AIMING';
    SoundFX.launch();
  }

  function triggerWarp() {
    if (!isInteractivePhase()) return;
    resetToAimingIfFailedResult();
    hideFeedback();

    const wave = currentWave();
    if (!wave) return;
    state.phase = 'WARP';
    state.warpProgress = 0;
    state.warpBounced = false;

    if (wave.isAllReals) {
      SoundFX.warp();
      state.shieldSurge = 1.4;
      SpaceRenderer.spawnParticles(
        SpaceRenderer.worldToScreenX(state.shipX),
        SpaceRenderer.getBarrierY(),
        ['#ffffff', '#9ef6ff', '#ffca66', '#66ccff'],
        36
      );
    } else {
      // Inicia impulso de prueba hacia la barrera; el rebote ocurre al llegar a ella
      SoundFX.launch();
    }
  }

  function evaluateArrival(isSuccess) {
    const wave = currentWave();
    if (!wave) return;
    const x = state.targetX;

    if (isSuccess) {
      state.revealed = true;
      state.waveSolved = true;
      state.phase = 'RESULT';
      state.cleared++;
      state.streak++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      state.score += 100 + (state.streak - 1) * 20;
      updateHUD();

      showFeedback(
        'success',
        `✅ ¡TRÁNSITO SEGURO EN x = ${formatNum(x)}!`,
        wave.explainPoint(x),
        wave.domainText,
        { showNext: true, showRetry: false }
      );
    } else {
      // IMPACTO: NO revelar la gráfica completa ni el dominio para no estropear el reintento
      state.streak = 0;
      state.shields = Math.max(0, state.shields - 1);
      state.shakeTime = 0.44;
      SoundFX.impact();
      const sx = SpaceRenderer.worldToScreenX(x);
      const sy = SpaceRenderer.getBarrierY();
      SpaceRenderer.triggerExplosion(sx, sy);
      updateHUD();

      const fxVal = wave.evalFn(x);
      const valText = Number.isFinite(fxVal)
        ? (Math.abs(fxVal) >= 100 ? fxVal.toFixed(0) : Number(fxVal.toFixed(2)).toString())
        : 'muy elevada';

      // Registrar sonda táctica de este punto fallido (evitando duplicados exactos)
      if (!state.probes.some((p) => Math.abs(p.x - x) < 1e-3)) {
        state.probes.push({ x, valText });
      }

      const extra = wave.isAllReals
        ? ' <strong>Consejo de sensores:</strong> comprueba si esta función existe para todo ℝ y requiere <strong>Salto Warp</strong>.'
        : ' Busca otro valor de <strong>x</strong> donde la expresión deje de tener sentido en ℝ.';

      showFeedback(
        'error',
        '🚨 ALERTA ROJA · IMPACTO EN ESCUDOS',
        `En <strong>x = ${formatNum(x)}</strong> la barrera <strong>SÍ existe</strong> con valor <strong>f(${formatNum(x)}) = ${valText}</strong>.${extra}`,
        null,
        { showNext: false, showRetry: true, showRecharge: state.shields === 0 }
      );
    }
    syncActionButtons();
  }

  function evaluateWarpResult(isSuccess) {
    const wave = currentWave();
    if (!wave) return;
    state.phase = 'RESULT';

    if (isSuccess) {
      state.revealed = true;
      state.waveSolved = true;
      state.cleared++;
      state.streak++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      state.score += 150 + (state.streak - 1) * 20;
      updateHUD();

      showFeedback(
        'success',
        '⚡ ¡SALTO WARP EJECUTADO CON ÉXITO!',
        wave.explainPoint(0),
        wave.domainText,
        { showNext: true, showRetry: false }
      );
    } else {
      // NO revelar la gráfica ni el dominio en un Salto Warp erróneo
      state.streak = 0;
      state.shields = Math.max(0, state.shields - 1);
      updateHUD();

      showFeedback(
        'error',
        '⚠️ SALTO WARP ABORTADO · HAY BRECHAS REALES',
        'Los sensores confirman que esta función <strong>NO tiene dominio todo ℝ</strong>: existen puntos donde f(x) no existe. Analiza la fórmula y cruza con impulso normal.',
        null,
        { showNext: false, showRetry: true, showRecharge: state.shields === 0 }
      );
    }
    syncActionButtons();
  }

  function showFeedback(type, title, bodyHTML, domainText, opts = {}) {
    dom.feedbackOverlay.className = `feedback-overlay show ${type}`;
    dom.feedbackTitle.textContent = title;
    dom.feedbackBody.innerHTML = bodyHTML;
    if (domainText) {
      dom.domainBox.style.display = 'inline-flex';
      dom.domainBox.textContent = `📐 ${domainText}`;
    } else {
      dom.domainBox.style.display = 'none';
    }
    dom.btnNextWave.style.display = opts.showNext ? 'inline-flex' : 'none';
    dom.btnRetryWave.style.display = opts.showRetry ? 'inline-flex' : 'none';
    dom.btnRechargeInline.style.display = opts.showRecharge ? 'inline-flex' : 'none';
    syncActionButtons();
  }

  function hideFeedback() {
    dom.feedbackOverlay.classList.remove('show');
    syncActionButtons();
  }

  function showSummary() {
    dom.sumScore.textContent = state.score;
    dom.sumCleared.textContent = `${state.cleared}/${state.queue.length}`;
    dom.sumBestStreak.textContent = `${state.bestStreak}🔥`;
    dom.summaryModal.classList.add('show');
  }

  function rechargeShields() {
    state.shields = 3;
    state.shieldSurge = 0.9;
    SoundFX.success();
    updateHUD();
    if (dom.btnRechargeInline) {
      dom.btnRechargeInline.style.display = 'none';
    }
  }

  /* ========================================================================
     PANTALLA COMPLETA
     ======================================================================== */
  function isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function updateFullscreenButton() {
    if (!dom.btnFullscreen) return;
    const active = isFullscreenActive();
    dom.btnFullscreen.textContent = active ? '🗗 Salir' : '⛶ Pantalla';
    dom.btnFullscreen.classList.toggle('is-active', active);
    dom.btnFullscreen.setAttribute(
      'title',
      active ? 'Salir de pantalla completa' : 'Ver a pantalla completa'
    );
  }

  function toggleFullscreen() {
    SoundFX.click();
    if (!isFullscreenActive()) {
      const root = document.documentElement;
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) Promise.resolve(req.call(root)).catch(() => {});
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => {});
    }
  }

  function onFullscreenChange() {
    updateFullscreenButton();
    setTimeout(() => {
      SpaceRenderer.resize();
      WhiteboardTool.resize();
    }, 80);
  }

  /* ========================================================================
     EVENTOS DE INTERFAZ Y TECLADO FÍSICO
     ======================================================================== */
  function bindEvents() {
    dom.missionSelect.addEventListener('change', (e) => {
      SoundFX.click();
      startMission(e.target.value);
    });

    if (dom.shipSelect) {
      dom.shipSelect.addEventListener('change', (e) => {
        state.shipId = e.target.value;
        state.shieldSurge = 0.65;
        SoundFX.click();
      });
    }

    dom.xSlider.addEventListener('input', (e) => {
      setCoordinateFromNumber(parseFloat(e.target.value), 'slider');
      SoundFX.navTick();
    });

    document.querySelectorAll('.num-key').forEach((btn) => {
      btn.addEventListener('click', () => handleNumpadKey(btn.dataset.key));
    });

    dom.btnLaunch.addEventListener('click', launchShip);
    dom.btnNextConsole.addEventListener('click', nextWave);
    dom.btnFloatingNext.addEventListener('click', nextWave);
    dom.btnWarp.addEventListener('click', triggerWarp);

    dom.btnHint.addEventListener('click', () => {
      const wave = currentWave();
      if (!wave) return;
      SoundFX.click();
      dom.hintBox.innerHTML = `<strong>💡 Bitácora científica:</strong> ${wave.hint}`;
      dom.hintBox.classList.toggle('show');
    });

    dom.btnReveal.addEventListener('click', () => {
      const wave = currentWave();
      if (!wave) return;
      SoundFX.reveal();
      state.revealed = true;
      state.scanAlpha = 1;
      state.phase = 'RESULT';
      showFeedback(
        'info',
        '📊 ESCÁNER ASTROMÉTRICO COMPLETADO (MODO PROFESOR)',
        wave.isAllReals
          ? wave.explainPoint(0)
          : 'En rojo se muestra la barrera activa donde <strong>f(x)</strong> existe y en verde esmeralda las brechas fuera del dominio.',
        wave.domainText,
        { showNext: true, showRetry: !state.waveSolved }
      );
    });

    dom.btnNextWave.addEventListener('click', nextWave);

    dom.btnRetryWave.addEventListener('click', () => {
      SoundFX.click();
      state.phase = 'IDLE';
      state.shipYNorm = SpaceRenderer.getLaunchYNorm();
      state.explosion = null;
      hideFeedback();
    });

    dom.btnCloseFeedback.addEventListener('click', () => {
      SoundFX.click();
      hideFeedback();
      if (!state.waveSolved) {
        state.phase = 'IDLE';
        state.shipYNorm = SpaceRenderer.getLaunchYNorm();
        state.explosion = null;
      }
    });

    dom.btnRecharge.addEventListener('click', rechargeShields);
    dom.btnRechargeInline.addEventListener('click', rechargeShields);

    dom.btnMute.addEventListener('click', () => {
      const isMuted = SoundFX.toggleMute();
      dom.btnMute.textContent = isMuted ? '🔇' : '🔊';
    });

    if (dom.btnFullscreen) {
      dom.btnFullscreen.addEventListener('click', toggleFullscreen);
      document.addEventListener('fullscreenchange', onFullscreenChange);
      document.addEventListener('webkitfullscreenchange', onFullscreenChange);
      updateFullscreenButton();
    }

    dom.btnReplayMission.addEventListener('click', () => {
      SoundFX.click();
      startMission(state.mode);
    });

    dom.btnNextCategory.addEventListener('click', () => {
      SoundFX.click();
      dom.missionSelect.value = 'mix';
      startMission('mix');
    });

    // Teclado físico (incluyendo flechas izquierda/derecha)
    window.addEventListener('keydown', (e) => {
      if (WhiteboardTool.isActive()) return;
      if (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT')) {
        if (e.target.id === 'xSlider' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
      }
      if (e.key >= '0' && e.key <= '9') {
        handleNumpadKey(e.key);
      } else if (e.key === '.' || e.key === ',') {
        handleNumpadKey('.');
      } else if (e.key === '-') {
        handleNumpadKey('-');
      } else if (e.key === 'Backspace') {
        handleNumpadKey('back');
      } else if (e.key === 'Escape') {
        handleNumpadKey('clear');
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (!isInteractivePhase()) return;
        e.preventDefault();
        const step = e.shiftKey ? 0.1 : 0.5;
        const base = state.hasSelection ? state.selectedX : 0;
        const nextVal = base + (e.key === 'ArrowRight' ? step : -step);
        setCoordinateFromNumber(nextVal, 'slider');
        SoundFX.navTick();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (state.waveSolved) {
          nextWave();
        } else if (state.phase === 'IDLE') {
          launchShip();
        } else if (state.phase === 'RESULT' && !state.waveSolved) {
          resetToAimingIfFailedResult();
        }
      }
    });

    window.addEventListener('resize', () => {
      SpaceRenderer.resize();
      WhiteboardTool.resize();
    });

    if (typeof ResizeObserver !== 'undefined' && dom.canvasFrame) {
      const ro = new ResizeObserver(() => SpaceRenderer.resize());
      ro.observe(dom.canvasFrame);
    }
  }

  function bootstrap() {
    collectDOM();
    SpaceRenderer.init({
      canvas: dom.spaceCanvas,
      frameEl: dom.canvasFrame,
      getState: () => state,
      getCurrentWave: currentWave,
      onEvaluateArrival: evaluateArrival,
      onEvaluateWarpResult: evaluateWarpResult,
      onPickX: setCoordinateFromNumber
    });
    WhiteboardTool.init(dom.btnPencil);
    bindEvents();
    startMission('mix');
    SpaceRenderer.startLoop();
  }

  window.addEventListener('load', bootstrap);
})();
