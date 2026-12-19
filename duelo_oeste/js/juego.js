/**
 * duelo_oeste/js/juego.js
 * ============================================================================
 * CONTROLADOR PRINCIPAL DE "DUELO EN EL OESTE" (2 JUGADORES SIMULTÁNEOS)
 * ============================================================================
 */
(function (root) {
  'use strict';

  const CFG = root.WEST_CONFIG;
  const Audio = root.AudioWest;
  const Art = root.WestPixelArt;
  const Fondos = root.WestFondos;
  const { PixelParticles } = root.PixelEngine;

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findPalette(id) {
    return CFG.paletas.find((p) => p.id === id) || CFG.paletas[0];
  }

  // ===========================================================================
  // ESTADO DE CONFIGURACIÓN Y DUELO
  // ===========================================================================
  const setupState = {
    backgroundId: 'pueblo_oeste',
    players: [
      { ...CFG.pistolerosDefecto[0] },
      { ...CFG.pistolerosDefecto[1] }
    ]
  };

  let selectorEjercicios = null;
  let animRafId = null;
  let lastFrameTs = 0;

  const duel = {
    active: false,
    phase: 'idle',          // 'ready' | 'live' | 'resolved' | 'victory'
    round: 1,
    hits: [0, 0],           // impactos acertados por cada jugador (gana al llegar a 3)
    lives: [CFG.hitsToWin, CFG.hitsToWin],
    locked: [false, false], // si un jugador falla en la ronda actual, su revólver se encasquilla
    sessionWins: [0, 0],
    fastestDraw: null,
    roundStartTs: 0,
    currentExercise: null,
    timers: [],

    // Estado visual de escenario 16-bit
    backgroundId: 'pueblo_oeste',
    players: setupState.players,
    animState: ['idle', 'idle'], // 'idle' | 'shoot' | 'jam' | 'hurt' | 'defeated' | 'victory'
    muzzleFlash: 0,
    lastShooter: 0,
    bullet: null,
    callout: null,
    particles: new PixelParticles(),
    winnerIdx: 0
  };

  const uiState = {
    bgPreviewCanvases: []
  };

  function clearDuelTimers() {
    duel.timers.forEach((id) => clearTimeout(id));
    duel.timers = [];
  }

  function schedule(fn, ms) {
    const id = setTimeout(fn, ms);
    duel.timers.push(id);
    return id;
  }

  // ===========================================================================
  // RESUMEN DE EJERCICIOS DEL BANCO
  // ===========================================================================
  function syncExerciseSummary() {
    if (!selectorEjercicios) return;
    const resumen = selectorEjercicios.getResumen();
    const detallado = selectorEjercicios.getResumenDetallado();
    document.getElementById('brand-sub').textContent = `Película del Oeste · ${resumen}`;
    document.getElementById('setup-config-summary').innerHTML = `Banco activo: <strong>${escapeHtml(detallado)}</strong>`;
  }

  // ===========================================================================
  // PANTALLA 1: PREPARACIÓN Y PERSONALIZACIÓN DE LOS 2 PISTOLEROS
  // ===========================================================================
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
        Audio.playSelect();
        grid.querySelectorAll('[data-bg-id]').forEach((c) => c.classList.toggle('active', c === card));
      });
    });
  }

  function randomizeGunslinger(idx) {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    const otherPal = setupState.players[1 - idx].paletteId;
    const availPals = CFG.paletas.filter((p) => p.id !== otherPal);
    const p = setupState.players[idx];
    p.gender = Math.random() < 0.5 ? 'f' : 'm';
    p.paletteId = availPals[Math.floor(Math.random() * availPals.length)].id;
    p.skinId = pick(CFG.pieles);
    p.hatId = pick(CFG.sombreros);
    p.outfitId = pick(CFG.atuendos);
    p.weaponId = pick(CFG.armas);
    Audio.playSelect();
    renderGunslingersGrid();
  }

  function renderGunslingersGrid() {
    const grid = document.getElementById('gunslingers-grid');
    grid.innerHTML = setupState.players.map((p, idx) => {
      const gen = p.gender === 'f' ? 'f' : 'm';
      const sideLabel = idx === 0 ? '⬅️ JUGADOR 1 · IZQUIERDA (Teclas 1–4)' : 'JUGADOR 2 · DERECHA (Teclas 7–0) ➡️';
      return `
        <div class="gunslinger-card">
          <div class="gunslinger-top">
            <div class="gunslinger-preview-wrap">
              <canvas id="gs-preview-${idx}" class="pixel-canvas gunslinger-preview-canvas" width="120" height="140" aria-label="Vista previa Pistolero ${idx + 1}"></canvas>
            </div>
            <div class="gunslinger-identity">
              <div class="gs-badge-row">
                <span class="gs-side-badge">${sideLabel}</span>
                <button type="button" class="btn-rand-gs" data-rand-gs="${idx}" title="Aspecto aleatorio">🎲 Azar</button>
              </div>
              <input type="text" class="gs-name-input" maxlength="18" data-gs-name="${idx}" value="${escapeHtml(p.name)}" aria-label="Nombre Pistolero ${idx + 1}" />
              <div class="gs-slot-row">
                <span class="gs-slot-label">Género</span>
                <div class="chip-row">
                  <button type="button" class="mini-chip-btn ${gen === 'm' ? 'active' : ''}"
                    data-gs-idx="${idx}" data-gs-field="gender" data-gs-val="m">♂ Hombre</button>
                  <button type="button" class="mini-chip-btn ${gen === 'f' ? 'active' : ''}"
                    data-gs-idx="${idx}" data-gs-field="gender" data-gs-val="f">♀ Mujer</button>
                </div>
              </div>
              <div class="gs-slot-row">
                <span class="gs-slot-label">Color de poncho / chaleco</span>
                <div class="swatch-row">
                  ${CFG.paletas.map((pal) => `
                    <button type="button" class="color-dot-btn ${p.paletteId === pal.id ? 'active' : ''}"
                      style="background:${pal.main}" title="${escapeHtml(pal.nombre)}"
                      data-gs-idx="${idx}" data-gs-field="paletteId" data-gs-val="${pal.id}"></button>
                  `).join('')}
                </div>
              </div>
              <div class="gs-slot-row">
                <span class="gs-slot-label">Tono de piel</span>
                <div class="swatch-row">
                  ${CFG.pieles.map((sk) => `
                    <button type="button" class="color-dot-btn ${p.skinId === sk.id ? 'active' : ''}"
                      style="background:${sk.base}"
                      data-gs-idx="${idx}" data-gs-field="skinId" data-gs-val="${sk.id}"></button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="gs-slot-row">
            <span class="gs-slot-label">Sombrero</span>
            <div class="chip-row">
              ${CFG.sombreros.map((h) => `
                <button type="button" class="mini-chip-btn ${p.hatId === h.id ? 'active' : ''}"
                  data-gs-idx="${idx}" data-gs-field="hatId" data-gs-val="${h.id}">
                  ${h.icono} ${escapeHtml(h.nombre)}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="gs-slot-row">
            <span class="gs-slot-label">Atuendo</span>
            <div class="chip-row">
              ${CFG.atuendos.map((o) => `
                <button type="button" class="mini-chip-btn ${p.outfitId === o.id ? 'active' : ''}"
                  data-gs-idx="${idx}" data-gs-field="outfitId" data-gs-val="${o.id}">
                  ${o.icono} ${escapeHtml(o.nombre)}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="gs-slot-row">
            <span class="gs-slot-label">Arma</span>
            <div class="chip-row">
              ${CFG.armas.map((w) => `
                <button type="button" class="mini-chip-btn ${p.weaponId === w.id ? 'active' : ''}"
                  data-gs-idx="${idx}" data-gs-field="weaponId" data-gs-val="${w.id}">
                  ${w.icono} ${escapeHtml(w.nombre)}
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-gs-name]').forEach((inp) => {
      inp.addEventListener('input', () => {
        setupState.players[Number(inp.dataset.gsName)].name = inp.value;
      });
    });

    grid.querySelectorAll('[data-rand-gs]').forEach((btn) => {
      btn.addEventListener('click', () => randomizeGunslinger(Number(btn.dataset.randGs)));
    });

    grid.querySelectorAll('[data-gs-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.gsIdx);
        const field = btn.dataset.gsField;
        const val = btn.dataset.gsVal;
        setupState.players[idx][field] = val;

        if (field === 'gender') {
          const curName = (setupState.players[idx].name || '').trim();
          const defList = idx === 0 ? ['Sheriff Clara', 'Sheriff Wyatt'] : ['Forajido Jack', 'Forajida Rose'];
          if (!curName || defList.includes(curName)) {
            setupState.players[idx].name = idx === 0
              ? (val === 'f' ? 'Sheriff Clara' : 'Sheriff Wyatt')
              : (val === 'f' ? 'Forajida Rose' : 'Forajido Jack');
          }
        }

        Audio.playClick();
        renderGunslingersGrid();
      });
    });
  }

  // ===========================================================================
  // INICIO DEL DUELO Y GESTIÓN DE RONDAS
  // ===========================================================================
  function getPlayerName(idx) {
    const raw = (setupState.players[idx].name || '').trim();
    return raw || CFG.pistolerosDefecto[idx].name;
  }

  function startDuel() {
    clearDuelTimers();
    duel.active = true;
    duel.phase = 'ready';
    duel.round = 1;
    duel.hits = [0, 0];
    duel.lives = [CFG.hitsToWin, CFG.hitsToWin];
    duel.locked = [false, false];
    duel.fastestDraw = null;
    duel.backgroundId = setupState.backgroundId;
    duel.players = setupState.players;
    duel.animState = ['idle', 'idle'];
    duel.muzzleFlash = 0;
    duel.bullet = null;
    duel.callout = null;
    duel.particles.clear();

    document.body.classList.add('is-playing');
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('play-screen').classList.remove('hidden');
    document.getElementById('victory-modal').classList.add('hidden');
    document.getElementById('reset-modal').classList.add('hidden');

    syncFighterChrome();
    updateHud();
    Audio.playWesternIntro();
    prepareRound();
  }

  function backToSetup() {
    clearDuelTimers();
    duel.active = false;
    duel.phase = 'idle';
    document.body.classList.remove('is-playing');
    document.getElementById('play-screen').classList.add('hidden');
    document.getElementById('victory-modal').classList.add('hidden');
    document.getElementById('reset-modal').classList.add('hidden');
    document.getElementById('setup-screen').classList.remove('hidden');
    syncExerciseSummary();
  }

  function syncFighterChrome() {
    for (let i = 0; i < 2; i++) {
      const pNum = i + 1;
      const pal = findPalette(setupState.players[i].paletteId);
      const name = getPlayerName(i);
      document.getElementById(`hud-p${pNum}-name`).textContent = name;
      document.getElementById(`pad-p${pNum}-name`).textContent = name;
      const hDot = document.getElementById(`hud-p${pNum}-dot`);
      const pDot = document.getElementById(`pad-p${pNum}-dot`);
      hDot.style.background = pal.main;
      hDot.style.boxShadow = `0 0 8px ${pal.light}`;
      pDot.style.background = pal.main;
      pDot.style.boxShadow = `0 0 8px ${pal.light}`;
    }
  }

  function updateHud() {
    document.getElementById('hud-round-pill').textContent = `Ronda ${duel.round}`;
    document.getElementById('hud-session-pill').textContent = `🏆 ${duel.sessionWins[0]} – ${duel.sessionWins[1]}`;

    for (let i = 0; i < 2; i++) {
      const pNum = i + 1;
      document.getElementById(`hud-p${pNum}-hits`).textContent = `🎯 ${duel.hits[i]}/${CFG.hitsToWin}`;
      const heartsEl = document.getElementById(`hud-p${pNum}-hearts`);
      heartsEl.innerHTML = Array.from({ length: CFG.hitsToWin }, (_, hIdx) => {
        const alive = hIdx < duel.lives[i];
        return `<span class="heart-icon ${alive ? '' : 'lost'}">${alive ? '❤️' : '🖤'}</span>`;
      }).join('');
    }
  }

  function showStageBanner(text, isFire) {
    const el = document.getElementById('stage-banner');
    if (!text) {
      el.classList.add('hidden');
      return;
    }
    el.textContent = text;
    el.className = `stage-banner font-pixel ${isFire ? 'fire' : ''}`;
  }

  function setPadStatus(idx, mode, label) {
    const pNum = idx + 1;
    const pad = document.getElementById(`pad-p${pNum}`);
    const badge = document.getElementById(`pad-p${pNum}-status`);
    pad.classList.remove('jammed', 'winner-round');
    if (mode === 'jammed') pad.classList.add('jammed');
    if (mode === 'hit') pad.classList.add('winner-round');
    badge.className = `pad-status ${mode}`;
    badge.textContent = label;
  }

  function requestFreshExercise() {
    if (selectorEjercicios) {
      try {
        return selectorEjercicios.solicitarEjercicio();
      } catch (_) {}
    }
    return {
      temaLabel: 'Números Enteros',
      nivelLabel: '1.º ESO',
      tipoLabel: 'Operación',
      enunciado: 'Calcula: −6 + 15',
      opciones: ['9', '−9', '21', '7'],
      indiceCorrecto: 0,
      respuestaCorrecta: '9'
    };
  }

  function renderOptionPads(ex, disabledAll) {
    for (let p = 0; p < 2; p++) {
      const keys = p === 0 ? CFG.p1Keys : CFG.p2Keys;
      const container = document.getElementById(`options-p${p + 1}`);
      container.innerHTML = ex.opciones.map((opt, optIdx) => `
        <button type="button" class="duel-opt-btn" data-player="${p}" data-opt="${optIdx}" ${disabledAll ? 'disabled' : ''}>
          <span class="opt-key">${keys[optIdx]}</span>
          <span>${disabledAll ? '···' : escapeHtml(opt)}</span>
        </button>
      `).join('');

      container.querySelectorAll('.duel-opt-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          handlePlayerPick(Number(btn.dataset.player), Number(btn.dataset.opt));
        });
      });
    }
  }

  function prepareRound() {
    clearDuelTimers();
    if (!duel.active || duel.phase === 'victory') return;

    duel.phase = 'ready';
    duel.locked = [false, false];
    duel.animState = ['idle', 'idle'];
    duel.bullet = null;

    const ex = requestFreshExercise();
    duel.currentExercise = ex;

    document.getElementById('btn-next-round').classList.add('hidden');
    document.getElementById('exercise-tags').innerHTML = `
      <span class="ex-tag">${escapeHtml(ex.temaLabel || 'Matemáticas')}</span>
      <span class="ex-tag">${escapeHtml(ex.nivelLabel || '')}</span>
      <span class="ex-tag">${escapeHtml(ex.tipoLabel || '')}</span>
    `;
    document.getElementById('math-prompt').textContent = '🤠 ¡Manos cerca de la cartuchera!...';
    const fb = document.getElementById('duel-feedback');
    fb.className = 'duel-feedback';
    fb.textContent = 'Espera a la campana para desenfundar...';

    setPadStatus(0, 'ready', '⏳ EN GUARDIA');
    setPadStatus(1, 'ready', '⏳ EN GUARDIA');
    renderOptionPads(ex, true);
    showStageBanner(`🤠 RONDA ${duel.round} · ¡EN GUARDIA!`, false);

    schedule(() => {
      if (!duel.active || duel.phase !== 'ready') return;
      duel.phase = 'live';
      duel.roundStartTs = performance.now();

      document.getElementById('math-prompt').textContent = ex.enunciado;
      fb.textContent = '🔔 ¡DESENFUNDA! El primero que acierte hiere al rival';
      setPadStatus(0, 'ready', '⚡ LISTO (1–4)');
      setPadStatus(1, 'ready', '⚡ LISTO (7–0)');
      renderOptionPads(ex, false);
      showStageBanner('🔔 ¡DESENFUNDA!', true);
      Audio.playBell();

      schedule(() => {
        if (duel.phase === 'live') showStageBanner('', false);
      }, 650);
    }, 850);
  }

  // ===========================================================================
  // RESOLUCIÓN SIMULTÁNEA DE RESPUESTAS
  // ===========================================================================
  function handlePlayerPick(playerIdx, optIdx) {
    if (!duel.active || duel.phase !== 'live' || duel.locked[playerIdx] || !duel.currentExercise) return;

    const ex = duel.currentExercise;
    const isCorrect = optIdx === ex.indiceCorrecto;
    const oppIdx = 1 - playerIdx;
    const fb = document.getElementById('duel-feedback');

    if (isCorrect) {
      // ¡PRIMER ACIERTO! Dispara e hiere al rival
      duel.phase = 'resolved';
      duel.locked = [true, true];
      const elapsedSec = (performance.now() - duel.roundStartTs) / 1000;
      if (duel.fastestDraw === null || elapsedSec < duel.fastestDraw) {
        duel.fastestDraw = elapsedSec;
      }

      // Desactivar botones de ambos lados y resaltar la respuesta ganadora
      document.querySelectorAll('.duel-opt-btn').forEach((btn) => {
        btn.disabled = true;
        const p = Number(btn.dataset.player);
        const o = Number(btn.dataset.opt);
        if (p === playerIdx && o === optIdx) btn.classList.add('correct');
        else if (p === oppIdx && o === ex.indiceCorrecto) btn.classList.add('correct');
      });

      setPadStatus(playerIdx, 'hit', `💥 ¡IMPACTO! (${elapsedSec.toFixed(2)}s)`);
      setPadStatus(oppIdx, 'jammed', '💔 ¡HERIDO!');

      // Animación de disparo + proyectil rápido hacia el rival
      duel.animState[playerIdx] = 'shoot';
      duel.lastShooter = playerIdx;
      duel.muzzleFlash = 1.0;

      const cv = document.getElementById('duel-canvas');
      const cw = cv ? cv.width : 460;
      const ch = cv ? cv.height : 148;
      const groundY = Math.round(ch * 0.74);
      const spriteY = groundY - 100 + 16;
      const startX = playerIdx === 0 ? Math.round(cw * 0.16) + 46 : Math.round(cw * 0.84) - 46;
      const targetX = oppIdx === 0 ? Math.round(cw * 0.16) + 8 : Math.round(cw * 0.84) - 8;
      const bulletY = spriteY + 46;

      duel.bullet = {
        x: startX,
        y: bulletY,
        targetX,
        dir: playerIdx === 0 ? 1 : -1,
        speed: 1450,
        shooter: playerIdx,
        victim: oppIdx,
        impacted: false
      };

      // Humo de pólvora en el cañón
      duel.particles.burst(startX, bulletY, ['#f1f5f9', '#cbd5e1', '#fde047'], 12, {
        speedMin: 15,
        speedMax: 55,
        gravity: -20,
        lifeMin: 0.25,
        lifeMax: 0.55
      });

      Audio.playGunshot();

      // Registrar herida al rival
      duel.hits[playerIdx]++;
      duel.lives[oppIdx] = Math.max(0, duel.lives[oppIdx] - 1);
      updateHud();

      const shooterName = getPlayerName(playerIdx);
      const oppName = getPlayerName(oppIdx);

      duel.callout = {
        text: `⚡ ${shooterName.toUpperCase()} · ${elapsedSec.toFixed(2)}s`,
        color: '#fde047',
        life: 1.6
      };

      fb.className = 'duel-feedback hit';
      fb.textContent = `💥 ¡${shooterName} acertó primero (${elapsedSec.toFixed(2)} s) e hirió a ${oppName}!`;

      const frame = document.getElementById('stage-frame');
      frame.classList.remove('shake');
      void frame.offsetWidth;
      frame.classList.add('shake');

      // ¿Alcanzó los 3 impactos? -> ¡VICTORIA!
      if (duel.hits[playerIdx] >= CFG.hitsToWin) {
        duel.phase = 'victory';
        duel.winnerIdx = playerIdx;
        duel.sessionWins[playerIdx]++;
        updateHud();

        schedule(() => {
          duel.animState[playerIdx] = 'victory';
          duel.animState[oppIdx] = 'defeated';
          showStageBanner(`🏆 ¡${shooterName.toUpperCase()} GANA EL DUELO!`, true);
          Audio.playVictory();
          const winX = playerIdx === 0 ? Math.round(cw * 0.16) : Math.round(cw * 0.84);
          duel.particles.burst(winX, spriteY + 18, ['#fde047', '#f59e0b', '#ffffff', '#34d399'], 36, {
            speedMin: 35,
            speedMax: 130,
            gravity: 100,
            lifeMin: 0.5,
            lifeMax: 1.1,
            spreadUp: true
          });
        }, 380);

        schedule(() => {
          openVictoryModal(playerIdx);
        }, 1450);
      } else {
        document.getElementById('btn-next-round').classList.remove('hidden');
        schedule(() => {
          if (duel.active && duel.phase === 'resolved') {
            duel.round++;
            updateHud();
            prepareRound();
          }
        }, 2000);
      }
    } else {
      // FALLO: revólver encasquillado para este jugador en la ronda actual
      duel.locked[playerIdx] = true;
      duel.animState[playerIdx] = 'jam';
      Audio.playJam();

      const padBtns = document.querySelectorAll(`#options-p${playerIdx + 1} .duel-opt-btn`);
      padBtns.forEach((btn) => {
        btn.disabled = true;
        if (Number(btn.dataset.opt) === optIdx) btn.classList.add('wrong');
      });

      setPadStatus(playerIdx, 'jammed', '🔒 ENCASQUILLADO');

      const cv = document.getElementById('duel-canvas');
      const cw = cv ? cv.width : 460;
      const jamX = playerIdx === 0 ? Math.round(cw * 0.16) + 28 : Math.round(cw * 0.84) - 28;
      duel.particles.burst(jamX, 62, ['#94a3b8', '#64748b', '#cbd5e1'], 10, {
        speedMin: 10,
        speedMax: 40,
        gravity: -25,
        lifeMin: 0.25,
        lifeMax: 0.6
      });

      if (duel.locked[0] && duel.locked[1]) {
        // Ambos jugadores han fallado -> recargar sin daños
        duel.phase = 'resolved';
        Audio.playReload();
        document.querySelectorAll('.duel-opt-btn').forEach((btn) => {
          btn.disabled = true;
          if (Number(btn.dataset.opt) === ex.indiceCorrecto) btn.classList.add('correct');
        });
        fb.className = 'duel-feedback warn';
        fb.textContent = `💨 ¡Doble fallo! Respuesta correcta: ${ex.respuestaCorrecta} · Recargando...`;
        showStageBanner('💨 ¡DOBLE FALLO! RECARGANDO...', false);
        document.getElementById('btn-next-round').classList.remove('hidden');

        schedule(() => {
          if (duel.active && duel.phase === 'resolved') {
            duel.round++;
            updateHud();
            prepareRound();
          }
        }, 2100);
      } else {
        fb.className = 'duel-feedback warn';
        fb.textContent = `🔒 ¡Arma de ${getPlayerName(playerIdx)} encasquillada! Oportunidad para ${getPlayerName(oppIdx)}`;
      }
    }
  }

  function openVictoryModal(winnerIdx) {
    const winnerName = getPlayerName(winnerIdx);
    const loserName = getPlayerName(1 - winnerIdx);
    document.getElementById('victory-title').textContent = `¡${winnerName.toUpperCase()} GANA!`;
    document.getElementById('victory-subtitle').textContent = `Ha herido 3 veces a ${loserName} en el Viejo Oeste.`;
    document.getElementById('vic-score').textContent = `${duel.hits[0]} – ${duel.hits[1]}`;
    document.getElementById('vic-fastest').textContent = duel.fastestDraw !== null ? `${duel.fastestDraw.toFixed(2)} s` : '—';
    document.getElementById('vic-rounds').textContent = String(duel.round);
    document.getElementById('vic-session').textContent = `${duel.sessionWins[0]} – ${duel.sessionWins[1]}`;
    document.getElementById('victory-modal').classList.remove('hidden');
  }

  // ===========================================================================
  // SIMULACIÓN VISUAL Y BUCLE DE RENDERIZADO (60 FPS)
  // ===========================================================================
  function updateEffects(dt) {
    if (duel.muzzleFlash > 0) {
      duel.muzzleFlash = Math.max(0, duel.muzzleFlash - dt * 5.5);
    }

    if (duel.bullet) {
      const b = duel.bullet;
      b.x += b.dir * b.speed * dt;
      const reached = b.dir > 0 ? b.x >= b.targetX : b.x <= b.targetX;
      if (reached && !b.impacted) {
        b.impacted = true;
        Audio.playHit();
        if (duel.phase !== 'victory') {
          duel.animState[b.victim] = 'hurt';
        } else {
          duel.animState[b.victim] = 'hurt';
        }
        duel.particles.burst(b.targetX, b.y, ['#fde047', '#f97316', '#ffffff', '#d97706'], 24, {
          speedMin: 35,
          speedMax: 120,
          gravity: 140,
          lifeMin: 0.3,
          lifeMax: 0.75
        });
        duel.bullet = null;
      }
    }

    if (duel.callout && duel.callout.life > 0) {
      duel.callout.life = Math.max(0, duel.callout.life - dt);
    }

    duel.particles.update(dt);
  }

  function mainLoop(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    const t = ts / 1000;

    if (!document.hidden) {
      if (duel.active) {
        updateEffects(dt);
        Art.drawDuelStage(document.getElementById('duel-canvas'), duel, t);

        if (!document.getElementById('victory-modal').classList.contains('hidden')) {
          const wCv = document.getElementById('winner-canvas');
          if (wCv) Art.drawGunslingerPreview(wCv, setupState.players[duel.winnerIdx], t);
        }
      } else {
        // Vistas previas animadas en configuración
        for (let i = 0; i < 2; i++) {
          Art.drawGunslingerPreview(document.getElementById(`gs-preview-${i}`), setupState.players[i], t + i * 0.7);
        }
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
  // TECLADO (J1: 1-4 · J2: 7-0) Y BOTONES
  // ===========================================================================
  function setupKeyboard() {
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea') return;

      if (e.key === 'Escape') {
        const rm = document.getElementById('reset-modal');
        if (!rm.classList.contains('hidden')) rm.classList.add('hidden');
        return;
      }

      if (!duel.active || duel.phase !== 'live') return;

      const p1Idx = CFG.p1Keys.indexOf(e.key);
      if (p1Idx >= 0) {
        handlePlayerPick(0, p1Idx);
        return;
      }
      const p2Idx = CFG.p2Keys.indexOf(e.key);
      if (p2Idx >= 0) {
        handlePlayerPick(1, p2Idx);
      }
    });
  }

  function bindUiEvents() {
    document.getElementById('btn-sound').addEventListener('click', () => {
      const on = Audio.toggle();
      document.getElementById('sound-icon').textContent = on ? '🔊' : '🔇';
      document.getElementById('sound-text').textContent = on ? 'Sonido: ON' : 'Sonido: OFF';
    });

    document.getElementById('btn-start-game').addEventListener('click', startDuel);

    document.getElementById('btn-next-round').addEventListener('click', () => {
      if (duel.active && duel.phase === 'resolved') {
        Audio.playClick();
        duel.round++;
        updateHud();
        prepareRound();
      }
    });

    document.getElementById('btn-change-bg-live').addEventListener('click', () => {
      const list = Fondos.list();
      const idx = list.findIndex((b) => b.id === duel.backgroundId);
      const next = list[(idx + 1) % list.length];
      duel.backgroundId = next.id;
      setupState.backgroundId = next.id;
      Audio.playSelect();
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
      Audio.playClick();
      if (!duel.active) return;
      document.getElementById('reset-modal').classList.remove('hidden');
    });
    document.getElementById('btn-reset-now').addEventListener('click', startDuel);
    document.getElementById('btn-reset-setup').addEventListener('click', backToSetup);
    document.getElementById('btn-reset-cancel').addEventListener('click', () => {
      document.getElementById('reset-modal').classList.add('hidden');
    });

    document.getElementById('btn-rematch').addEventListener('click', startDuel);
    document.getElementById('btn-back-setup').addEventListener('click', backToSetup);
  }

  // ===========================================================================
  // INICIALIZACIÓN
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
          if (duel.active && duel.phase === 'live') {
            prepareRound();
          }
        }
      });

      selectorEjercicios.bindButton(document.getElementById('btn-selector-ejercicios'));
      selectorEjercicios.bindButton(document.getElementById('btn-selector-setup'));
      root.BancoUI.bindFullscreenButton('#btn-fullscreen');
    }

    renderBackgroundsGrid();
    renderGunslingersGrid();
    syncExerciseSummary();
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
