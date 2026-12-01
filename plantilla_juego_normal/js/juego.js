/**
 * plantilla_juego_normal/js/juego.js
 * ============================================================================
 * CONTROLADOR BASE DE JUEGOS NORMALES 16-BIT
 * ============================================================================
 * Gestiona de forma lista para usar:
 *  - Selector del Banco de Ejercicios (temas, curso, modalidad)
 *  - Botón de pantalla completa y control de sonido 16-bit
 *  - Selector de número de participantes (1 a 4) y personalización completa
 *  - Selector de fondos animados en pixel art 16-bit
 *  - Bucle de animación a 60 FPS (vistas previas + escenario en vivo + podio)
 *  - Mecánica de partida por turnos con retos de 4 opciones, temporizador y podio
 *
 * Para personalizar las reglas de un nuevo juego, busca los comentarios "HOOK:"
 * en este archivo.
 */
(function (root) {
  'use strict';

  const CFG = root.NormalGameConfig.GAME_CONFIG;
  const getPalette = root.NormalGameConfig.getPalette;
  const AudioFX = root.Audio16Bit;
  const PE = root.PixelEngine;
  const Fondos = root.PixelFondos;
  const Art = root.PixelArt;

  /* ==========================================================================
   * ESTADO GLOBAL DE LA APLICACIÓN
   * ========================================================================== */
  const allProfiles = [];
  for (let i = 0; i < CFG.participantes.max; i++) {
    const preset = CFG.presetsIniciales[i % CFG.presetsIniciales.length];
    const profile = {
      id: i + 1,
      nombre: CFG.nombresDefecto[i] || `${CFG.participantes.etiquetaSingular} ${i + 1}`,
      paleta: preset.paleta,
      piel: preset.piel
    };
    CFG.slotsPersonalizacion.forEach((slot) => {
      profile[slot.prop] = preset[slot.prop] || slot.opciones[0].val;
    });
    allProfiles.push(profile);
  }

  const state = {
    screen: 'setup', // 'setup' | 'play'
    participantCount: CFG.participantes.default,
    totalRounds: CFG.rondas.default,
    turnSeconds: CFG.temporizador.default,
    fondoId: CFG.fondoDefault,

    // Estado de partida activa
    participants: [],
    currentRound: 1,
    activeIndex: 0,
    phase: 'ready', // 'ready' | 'question' | 'feedback' | 'victory'
    currentExercise: null,
    timeLeft: 0,
    timerId: null,
    lastTickSecond: null,

    // Animación
    time: 0,
    particles: new PE.PixelParticles(),
    floats: []
  };

  let selectorEjercicios = null;
  let lastFrameTs = 0;

  /* ==========================================================================
   * UTILIDADES
   * ========================================================================== */
  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function spawnFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color: color || '#fde047', vy: -22, life: 1.35 });
  }

  function getParticipantStageCoords(index) {
    const canvas = $('stage-canvas');
    const w = canvas ? canvas.width : 360;
    const h = canvas ? canvas.height : 180;
    const bg = Fondos.get(state.fondoId);
    const groundY = Math.round(h * ((bg && bg.groundYRatio) || 0.78));
    const spacing = w / (state.participants.length + 1);
    return {
      x: Math.round(spacing * (index + 1)),
      y: groundY - 22
    };
  }

  /* ==========================================================================
   * CONEXIÓN CON BANCO DE EJERCICIOS + PANTALLA COMPLETA + CABECERA
   * ========================================================================== */
  function initTopControls() {
    // Rellenar marca desde config.js
    $('brand-emblem').textContent = CFG.icono;
    $('brand-title').textContent = CFG.titulo;
    $('hero-title').textContent = CFG.titulo;
    $('hero-desc').textContent = CFG.descripcionHero;

    // 1. Selector de ejercicios y curso
    if (root.BancoUI && typeof root.BancoUI.crearSelector === 'function') {
      selectorEjercicios = root.BancoUI.crearSelector({
        gameId: CFG.gameId,
        defaultTemas: CFG.ejerciciosDefault.temas,
        defaultNivel: CFG.ejerciciosDefault.nivel,
        defaultTipo: CFG.ejerciciosDefault.tipo,
        mostrarModalidad: true,
        onChange: () => {
          AudioFX.playSelect();
          updateExerciseSummary();
        }
      });
      selectorEjercicios.bindButton($('btn-selector-ejercicios'));
      selectorEjercicios.bindButton($('btn-selector-setup'));
      updateExerciseSummary();
    }

    // 2. Pantalla completa (obligatoria en todos los Juegos Normales)
    if (root.BancoUI && typeof root.BancoUI.bindFullscreenButton === 'function') {
      root.BancoUI.bindFullscreenButton('#btn-fullscreen', {
        enterText: '⛶ Pantalla completa',
        exitText: '🗗 Salir pantalla'
      });
    }

    // 3. Sonido 16-bit
    $('btn-sound').addEventListener('click', () => {
      const on = AudioFX.toggle();
      $('sound-icon').textContent = on ? '🔊' : '🔇';
      $('sound-text').textContent = on ? 'Sonido: ON' : 'Silencio';
    });

    // 4. Botón Reiniciar
    $('btn-restart').addEventListener('click', () => {
      AudioFX.playClick();
      if (state.screen === 'setup') {
        resetProfilesToDefaults();
        return;
      }
      $('reset-modal').classList.remove('hidden');
    });

    $('btn-reset-now').addEventListener('click', () => {
      $('reset-modal').classList.add('hidden');
      startGame();
    });
    $('btn-reset-setup').addEventListener('click', () => {
      $('reset-modal').classList.add('hidden');
      goToSetup();
    });
    $('btn-reset-cancel').addEventListener('click', () => {
      AudioFX.playClick();
      $('reset-modal').classList.add('hidden');
    });
  }

  function updateExerciseSummary() {
    if (!selectorEjercicios) return;
    const resumen = selectorEjercicios.getResumen();
    const detallado = selectorEjercicios.getResumenDetallado();
    $('brand-sub').textContent = `${CFG.subtitulo} · ${resumen}`;
    $('setup-config-summary').innerHTML = `Banco activo: <strong>${escapeHtml(detallado)}</strong>`;
    $('status-topic-pill').textContent = `📚 ${resumen}`;
  }

  /* ==========================================================================
   * PANTALLA 1: SELECTORES DE CONFIGURACIÓN, FONDOS Y PARTICIPANTES
   * ========================================================================== */
  function renderQuickSelectors() {
    // Selector de número de participantes
    const countRow = $('participant-count-row');
    countRow.innerHTML = '';
    for (let n = CFG.participantes.min; n <= CFG.participantes.max; n++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `seg-btn${n === state.participantCount ? ' active' : ''}`;
      btn.textContent = n === 1
        ? `1 ${CFG.participantes.etiquetaSingular}`
        : `${n} ${CFG.participantes.etiquetaPlural}`;
      btn.addEventListener('click', () => {
        AudioFX.playSelect();
        state.participantCount = n;
        renderQuickSelectors();
        renderParticipantsSetup();
      });
      countRow.appendChild(btn);
    }

    // Selector de rondas
    const roundsRow = $('rounds-row');
    roundsRow.innerHTML = '';
    CFG.rondas.opciones.forEach((r) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `seg-btn${r === state.totalRounds ? ' active' : ''}`;
      btn.textContent = `${r} rondas`;
      btn.addEventListener('click', () => {
        AudioFX.playSelect();
        state.totalRounds = r;
        renderQuickSelectors();
      });
      roundsRow.appendChild(btn);
    });

    // Selector de temporizador
    const timerRow = $('timer-row');
    timerRow.innerHTML = '';
    CFG.temporizador.opciones.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `seg-btn${opt.valor === state.turnSeconds ? ' active' : ''}`;
      btn.textContent = opt.etiqueta;
      btn.addEventListener('click', () => {
        AudioFX.playSelect();
        state.turnSeconds = opt.valor;
        renderQuickSelectors();
      });
      timerRow.appendChild(btn);
    });
  }

  function renderBackgroundSelector() {
    const grid = $('backgrounds-grid');
    const fondos = Fondos.list();
    grid.innerHTML = fondos.map((bg) => `
      <button type="button" class="bg-card${bg.id === state.fondoId ? ' active' : ''}" data-bg-id="${bg.id}">
        <div class="bg-thumb-wrap">
          <canvas class="pixel-canvas bg-thumb-canvas" data-bg-thumb="${bg.id}" width="144" height="72"></canvas>
          <span class="bg-active-tag">ACTIVO</span>
        </div>
        <div class="bg-card-meta">
          <div class="bg-card-name">${bg.icono} ${escapeHtml(bg.nombre)}</div>
          <div class="bg-card-sub">${escapeHtml(bg.subtitulo)}</div>
        </div>
      </button>
    `).join('');

    grid.querySelectorAll('.bg-card').forEach((card) => {
      card.addEventListener('click', () => {
        AudioFX.playSelect();
        state.fondoId = card.dataset.bgId;
        grid.querySelectorAll('.bg-card').forEach((c) => {
          c.classList.toggle('active', c.dataset.bgId === state.fondoId);
        });
      });
    });
  }

  function renderParticipantsSetup() {
    const grid = $('participants-grid');
    const activeProfiles = allProfiles.slice(0, state.participantCount);

    grid.innerHTML = activeProfiles.map((p, idx) => {
      const pal = getPalette(p.paleta);
      const palSwatches = CFG.paletas.map((pl) => `
        <button type="button" class="swatch-btn${p.paleta === pl.id ? ' active' : ''}"
          style="background:${pl.main}" title="Color ${escapeHtml(pl.nombre)}"
          data-idx="${idx}" data-prop="paleta" data-val="${pl.id}"></button>
      `).join('');

      const skinSwatches = CFG.pieles.map((sk) => `
        <button type="button" class="swatch-btn${p.piel === sk.id ? ' active' : ''}"
          style="background:${sk.base}" title="Tono ${escapeHtml(sk.nombre)}"
          data-idx="${idx}" data-prop="piel" data-val="${sk.id}"></button>
      `).join('');

      const slotsHtml = CFG.slotsPersonalizacion.map((slot) => `
        <div class="slot-group">
          <span class="slot-label">${escapeHtml(slot.label)}</span>
          <div class="slot-opts">
            ${slot.opciones.map((opt) => `
              <button type="button" class="slot-btn${p[slot.prop] === opt.val ? ' active' : ''}"
                data-idx="${idx}" data-prop="${slot.prop}" data-val="${opt.val}">
                ${escapeHtml(opt.label)}
              </button>
            `).join('')}
          </div>
        </div>
      `).join('');

      return `
        <article class="participant-card" style="border-color:${pal.main}66" data-p-card="${idx}">
          <div class="p-card-top">
            <div class="p-preview-box" style="border-color:${pal.light}">
              <canvas class="pixel-canvas" data-p-preview="${idx}" width="64" height="70"></canvas>
              <span class="p-badge-num" style="background:${pal.dark}">J${idx + 1}</span>
            </div>
            <div class="p-identity">
              <div class="p-name-row">
                <input type="text" class="p-name-input" maxlength="16" value="${escapeHtml(p.nombre)}"
                  data-name-idx="${idx}" aria-label="Nombre del participante ${idx + 1}" />
                <button type="button" class="btn-random-p" data-rand-idx="${idx}" title="Aleatorizar nombre y aspecto">🎲</button>
              </div>
              <div class="swatch-row">
                <span class="swatch-label">Color</span>
                ${palSwatches}
              </div>
              <div class="swatch-row">
                <span class="swatch-label">Piel</span>
                ${skinSwatches}
              </div>
            </div>
          </div>
          ${slotsHtml}
        </article>
      `;
    }).join('');

    // Eventos de nombre
    grid.querySelectorAll('.p-name-input').forEach((input) => {
      input.addEventListener('input', () => {
        const idx = Number(input.dataset.nameIdx);
        allProfiles[idx].nombre = input.value.trim() || `${CFG.participantes.etiquetaSingular} ${idx + 1}`;
      });
    });

    // Botón aleatorio por participante
    grid.querySelectorAll('.btn-random-p').forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioFX.playRandomize();
        const idx = Number(btn.dataset.randIdx);
        const p = allProfiles[idx];
        const pool = CFG.nombresAleatorios;
        p.nombre = pool[Math.floor(Math.random() * pool.length)];
        p.paleta = CFG.paletas[Math.floor(Math.random() * CFG.paletas.length)].id;
        p.piel = CFG.pieles[Math.floor(Math.random() * CFG.pieles.length)].id;
        CFG.slotsPersonalizacion.forEach((slot) => {
          const pick = slot.opciones[Math.floor(Math.random() * slot.opciones.length)];
          p[slot.prop] = pick.val;
        });
        renderParticipantsSetup();
      });
    });

    // Opciones de color, piel y slots de personalización
    grid.querySelectorAll('[data-prop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioFX.playClick();
        const idx = Number(btn.dataset.idx);
        const prop = btn.dataset.prop;
        allProfiles[idx][prop] = btn.dataset.val;
        renderParticipantsSetup();
      });
    });
  }

  function resetProfilesToDefaults() {
    AudioFX.playRandomize();
    for (let i = 0; i < CFG.participantes.max; i++) {
      const preset = CFG.presetsIniciales[i % CFG.presetsIniciales.length];
      allProfiles[i].nombre = CFG.nombresDefecto[i] || `${CFG.participantes.etiquetaSingular} ${i + 1}`;
      allProfiles[i].paleta = preset.paleta;
      allProfiles[i].piel = preset.piel;
      CFG.slotsPersonalizacion.forEach((slot) => {
        allProfiles[i][slot.prop] = preset[slot.prop] || slot.opciones[0].val;
      });
    }
    state.fondoId = CFG.fondoDefault;
    renderBackgroundSelector();
    renderParticipantsSetup();
  }

  /* ==========================================================================
   * PANTALLA 2: LÓGICA DE PARTIDA (FÁCIL DE ADAPTAR MEDIANTE HOOKS)
   * ========================================================================== */
  function startGame() {
    clearTurnTimer();
    AudioFX.playStart();

    state.participants = allProfiles.slice(0, state.participantCount).map((prof) => ({
      ...prof,
      score: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      bestStreak: 0,
      animState: 'idle',
      animUntil: 0
    }));

    state.currentRound = 1;
    state.activeIndex = 0;
    state.phase = 'ready';
    state.particles.clear();
    state.floats = [];
    state.screen = 'play';

    $('setup-screen').classList.add('hidden');
    $('victory-modal').classList.add('hidden');
    $('play-screen').classList.remove('hidden');

    updatePlayHeader();
    renderScoreboard();
    prepareTurnGate();
  }

  function goToSetup() {
    clearTurnTimer();
    state.screen = 'setup';
    $('play-screen').classList.add('hidden');
    $('victory-modal').classList.add('hidden');
    $('setup-screen').classList.remove('hidden');
    renderBackgroundSelector();
    renderParticipantsSetup();
  }

  function updatePlayHeader() {
    const bg = Fondos.get(state.fondoId);
    $('status-round-pill').textContent = `Ronda ${state.currentRound} / ${state.totalRounds}`;
    $('status-bg-pill').textContent = `${bg.icono} ${bg.nombre}`;
    updateExerciseSummary();
  }

  function renderScoreboard() {
    const list = $('scoreboard-list');
    list.innerHTML = state.participants.map((p, idx) => {
      const pal = getPalette(p.paleta);
      const active = idx === state.activeIndex;
      return `
        <div class="score-tile${active ? ' active' : ''}" style="border-color:${active ? pal.light : ''}">
          <div class="score-tile-head">
            <span class="score-dot" style="background:${pal.main}"></span>
            <span class="score-name">${escapeHtml(p.nombre)}</span>
            <span class="score-pts font-mono">${p.score}</span>
          </div>
          <div class="score-meta">
            <span>✅ ${p.correct} · ❌ ${p.wrong}</span>
            <span>🔥 ${p.streak}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function prepareTurnGate() {
    clearTurnTimer();
    state.phase = 'ready';
    const p = state.participants[state.activeIndex];
    const pal = getPalette(p.paleta);

    $('active-turn-dot').style.background = pal.main;
    $('active-turn-kicker').textContent = `RONDA ${state.currentRound} DE ${state.totalRounds}`;
    $('active-turn-name').textContent = p.nombre;
    $('turn-timer-pill').textContent = state.turnSeconds > 0 ? `${state.turnSeconds.toFixed(1)}s` : '♾️';
    $('turn-timer-pill').classList.remove('urgent');

    $('ready-title').textContent = `¡TURNO DE ${p.nombre.toUpperCase()}!`;
    $('ready-gate').classList.remove('hidden');
    $('exercise-view').classList.add('hidden');

    updatePlayHeader();
    renderScoreboard();
  }

  function revealChallenge() {
    if (state.phase !== 'ready') return;
    AudioFX.playClick();

    // Solicitar ejercicio al Banco de Ejercicios con la configuración activa
    const ej = selectorEjercicios
      ? selectorEjercicios.solicitarEjercicio()
      : root.BancoMatematicas.solicitarEjercicio({ temas: ['enteros'], nivel: '1eso', tipo: 'mixto' });

    state.currentExercise = ej;
    state.phase = 'question';

    $('ready-gate').classList.add('hidden');
    $('exercise-view').classList.remove('hidden');
    $('feedback-banner').classList.add('hidden');
    $('next-turn-bar').classList.add('hidden');

    $('exercise-tags').innerHTML = `
      <span class="ex-tag">${escapeHtml(ej.temaLabel || ej.tema)}</span>
      <span class="ex-tag">${escapeHtml(ej.nivelLabel || ej.nivel)}</span>
      <span class="ex-tag">${escapeHtml(ej.tipoLabel || ej.tipo)}</span>
    `;
    $('math-prompt').textContent = ej.enunciado;

    const letters = ['A', 'B', 'C', 'D'];
    const grid = $('options-grid');
    grid.innerHTML = ej.opciones.map((opt, idx) => `
      <button type="button" class="option-btn" data-opt-idx="${idx}">
        <span class="option-letter">${letters[idx]}</span>
        <span>${escapeHtml(opt)}</span>
      </button>
    `).join('');

    grid.querySelectorAll('.option-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleAnswer(Number(btn.dataset.optIdx)));
    });

    startTurnTimer();
  }

  function startTurnTimer() {
    clearTurnTimer();
    const track = $('timer-track');
    const fill = $('timer-fill');
    const pill = $('turn-timer-pill');

    if (state.turnSeconds <= 0) {
      track.classList.add('hidden');
      pill.textContent = '♾️';
      pill.classList.remove('urgent');
      return;
    }

    track.classList.remove('hidden');
    state.timeLeft = state.turnSeconds;
    state.lastTickSecond = Math.ceil(state.timeLeft);
    fill.style.width = '100%';
    fill.classList.remove('low');
    pill.classList.remove('urgent');

    const startedAt = performance.now();
    state.timerId = setInterval(() => {
      const elapsed = (performance.now() - startedAt) / 1000;
      state.timeLeft = Math.max(0, state.turnSeconds - elapsed);
      const pct = (state.timeLeft / state.turnSeconds) * 100;
      fill.style.width = `${pct}%`;
      pill.textContent = `${state.timeLeft.toFixed(1)}s`;

      const urgent = state.timeLeft <= 5;
      fill.classList.toggle('low', urgent);
      pill.classList.toggle('urgent', urgent);

      const ceilSec = Math.ceil(state.timeLeft);
      if (urgent && ceilSec > 0 && ceilSec !== state.lastTickSecond) {
        state.lastTickSecond = ceilSec;
        AudioFX.playTick();
      }

      if (state.timeLeft <= 0) {
        clearTurnTimer();
        handleAnswer(-1); // Tiempo agotado
      }
    }, 60);
  }

  function clearTurnTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  /**
   * HOOK: Personaliza aquí el premio/efecto cuando el participante acierta o falla.
   */
  function handleAnswer(selectedIndex) {
    if (state.phase !== 'question') return;
    clearTurnTimer();
    state.phase = 'feedback';

    const ej = state.currentExercise;
    const p = state.participants[state.activeIndex];
    const isCorrect = selectedIndex === ej.indiceCorrecto;
    const coords = getParticipantStageCoords(state.activeIndex);
    const pal = getPalette(p.paleta);

    // Marcar botones
    const buttons = $('options-grid').querySelectorAll('.option-btn');
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === ej.indiceCorrecto) btn.classList.add('correct');
      else if (idx === selectedIndex) btn.classList.add('wrong');
    });

    const banner = $('feedback-banner');
    banner.classList.remove('hidden', 'ok', 'fail');

    if (isCorrect) {
      // HOOK: Acción de acierto
      AudioFX.playCorrect();
      p.correct += 1;
      p.streak += 1;
      if (p.streak > p.bestStreak) p.bestStreak = p.streak;

      const speedBonus = state.turnSeconds > 0
        ? Math.round((state.timeLeft / state.turnSeconds) * CFG.puntuacion.bonusRapidezMax)
        : 0;
      const streakBonus = (p.streak - 1) * CFG.puntuacion.bonusRacha;
      const gained = CFG.puntuacion.aciertoBase + speedBonus + streakBonus;
      p.score += gained;

      p.animState = 'action';
      p.animUntil = state.time + 1.3;
      state.particles.burst(coords.x, coords.y, [pal.light, pal.accent, '#fde047', '#34d399', '#ffffff'], 24);
      spawnFloat(coords.x, coords.y - 12, `+${gained} PTS`, '#fde047');
      if (p.streak >= 2) {
        spawnFloat(coords.x, coords.y - 24, `🔥 RACHA x${p.streak}`, '#34d399');
      }

      banner.classList.add('ok');
      banner.innerHTML = `<strong>✅ ¡Correcto! (+${gained} puntos)</strong>${ej.explicacion ? `<br>${escapeHtml(ej.explicacion)}` : ''}`;
    } else {
      // HOOK: Acción de fallo o tiempo agotado
      AudioFX.playWrong();
      p.wrong += 1;
      p.streak = 0;
      p.score = Math.max(0, p.score - CFG.puntuacion.penalizacionFallo);

      p.animState = 'hurt';
      p.animUntil = state.time + 1.0;
      state.particles.burst(coords.x, coords.y, ['#fb7185', '#f97316', '#94a3b8'], 12, { speedMax: 55 });
      spawnFloat(coords.x, coords.y - 12, selectedIndex === -1 ? '⏱️ TIEMPO' : '✖ FALLO', '#fb7185');

      const title = selectedIndex === -1 ? '⏱️ ¡Se agotó el tiempo!' : '❌ Respuesta incorrecta.';
      banner.classList.add('fail');
      banner.innerHTML = `<strong>${title}</strong> La respuesta correcta era <strong>${escapeHtml(ej.respuestaCorrecta)}</strong>.${ej.explicacion ? `<br>${escapeHtml(ej.explicacion)}` : ''}`;
    }

    renderScoreboard();
    $('next-turn-bar').classList.remove('hidden');

    const isLastTurn = state.currentRound >= state.totalRounds && state.activeIndex >= state.participants.length - 1;
    $('btn-next-turn').textContent = isLastTurn ? '🏆 Ver podio final' : '▶ Siguiente turno';
  }

  function advanceTurn() {
    if (state.phase !== 'feedback') return;
    AudioFX.playClick();

    if (state.activeIndex < state.participants.length - 1) {
      state.activeIndex += 1;
      prepareTurnGate();
    } else if (state.currentRound < state.totalRounds) {
      state.currentRound += 1;
      state.activeIndex = 0;
      prepareTurnGate();
    } else {
      showVictory();
    }
  }

  function showVictory() {
    clearTurnTimer();
    state.phase = 'victory';
    AudioFX.playVictory();

    const ranked = state.participants.slice().sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.correct - a.correct;
    });

    // Celebración de todos en el escenario
    state.participants.forEach((p, idx) => {
      p.animState = 'victory';
      p.animUntil = state.time + 999;
      const c = getParticipantStageCoords(idx);
      state.particles.burst(c.x, c.y - 10, ['#fde047', '#38bdf8', '#34d399', '#fb7185'], 20);
    });

    const winner = ranked[0];
    $('victory-title').textContent = `¡VICTORIA PARA ${winner.nombre.toUpperCase()}!`;
    $('victory-subtitle').textContent = `${state.totalRounds} rondas completadas · ${Fondos.get(state.fondoId).nombre}`;
    $('winner-name').textContent = winner.nombre;
    $('winner-score').textContent = `${winner.score} puntos · ${winner.correct} aciertos`;

    const medals = ['🥇', '🥈', '🥉', '4.º'];
    $('podium-tbody').innerHTML = ranked.map((p, idx) => `
      <tr>
        <td><strong>${medals[idx] || `${idx + 1}.º`}</strong></td>
        <td><strong>${escapeHtml(p.nombre)}</strong></td>
        <td class="font-mono" style="color:#fde047; font-weight:800">${p.score}</td>
        <td>${p.correct} / ${p.correct + p.wrong}</td>
        <td>🔥 ${p.bestStreak}</td>
      </tr>
    `).join('');

    $('victory-modal').classList.remove('hidden');
  }

  /* ==========================================================================
   * BUCLE DE ANIMACIÓN PIXEL ART 16-BIT (60 FPS)
   * ========================================================================== */
  function animationLoop(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(0.05, (ts - lastFrameTs) / 1000);
    lastFrameTs = ts;
    state.time += dt;

    if (state.screen === 'setup') {
      // Animar miniaturas de fondos
      document.querySelectorAll('[data-bg-thumb]').forEach((canvas) => {
        const ctx = canvas.getContext('2d');
        Fondos.draw(ctx, canvas.dataset.bgThumb, canvas.width, canvas.height, state.time);
      });
      // Animar vistas previas de participantes sobre el fondo seleccionado
      document.querySelectorAll('[data-p-preview]').forEach((canvas) => {
        const idx = Number(canvas.dataset.pPreview);
        const prof = allProfiles[idx];
        if (prof) Art.renderPreview(canvas, prof, state.fondoId, state.time + idx * 0.4);
      });
    } else {
      // Actualizar partículas y textos flotantes
      state.particles.update(dt);
      for (let i = state.floats.length - 1; i >= 0; i--) {
        const f = state.floats[i];
        f.y += f.vy * dt;
        f.life -= dt;
        if (f.life <= 0) state.floats.splice(i, 1);
      }
      Art.renderStage($('stage-canvas'), state);

      // Si el podio está abierto, animar al campeón en 16-bit
      if (state.phase === 'victory') {
        const ranked = state.participants.slice().sort((a, b) => b.score - a.score);
        if (ranked[0]) {
          const wCanvas = $('winner-canvas');
          const ctx = wCanvas.getContext('2d');
          Fondos.draw(ctx, state.fondoId, wCanvas.width, wCanvas.height, state.time);
          const grid = Art.buildCharacterGrid(ranked[0], { state: 'victory', t: state.time });
          grid.render(ctx, Math.round((wCanvas.width - Art.SPRITE_W) / 2), wCanvas.height - Art.SPRITE_H - 4, 1);
        }
      }
    }

    root.requestAnimationFrame(animationLoop);
  }

  /* ==========================================================================
   * INICIALIZACIÓN Y ATAJOS DE TECLADO (IDEAL PARA AULA / PIZARRA)
   * ========================================================================== */
  function initEvents() {
    $('btn-start-game').addEventListener('click', startGame);
    $('btn-reveal-challenge').addEventListener('click', revealChallenge);
    $('btn-next-turn').addEventListener('click', advanceTurn);
    $('btn-rematch').addEventListener('click', startGame);
    $('btn-back-setup').addEventListener('click', goToSetup);

    // Cambiar de fondo animado en vivo durante la partida
    $('btn-change-bg-live').addEventListener('click', () => {
      AudioFX.playSelect();
      const all = Fondos.list();
      const idx = all.findIndex((b) => b.id === state.fondoId);
      state.fondoId = all[(idx + 1) % all.length].id;
      updatePlayHeader();
    });

    // Atajos de teclado (1-4 para respuestas, Espacio/Enter para avanzar)
    document.addEventListener('keydown', (e) => {
      if (state.screen !== 'play') return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;

      if (state.phase === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        revealChallenge();
      } else if (state.phase === 'question' && ['1', '2', '3', '4'].includes(e.key)) {
        handleAnswer(Number(e.key) - 1);
      } else if (state.phase === 'feedback' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advanceTurn();
      }
    });
  }

  function init() {
    initTopControls();
    renderQuickSelectors();
    renderBackgroundSelector();
    renderParticipantsSetup();
    initEvents();
    root.requestAnimationFrame(animationLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
