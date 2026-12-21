/**
 * defensa_cartesiana/js/juego.js
 * Motor principal de Comando Cartesiano: Defensa Orbital.
 * Mecánica Missile Command en el plano cartesiano con doble teclado (X, Y),
 * proyectiles con retraso desde la Tierra (0, 0) y detonaciones de radio 1 unidad.
 */
(function (root) {
  'use strict';

  const HIGHSCORE_KEY = 'comando_cartesiano_highscore_v1';

  const DIFFICULTIES = {
    cadete: {
      label: 'Cadete',
      baseSpeed: 0.34,
      speedPerWave: 0.035,
      maxSpeed: 0.72,
      spawnInterval: 3.9,
      minSpawnInterval: 2.1,
      missileSpeed: 5.0,
      blastActiveTime: 1.80,
      maxActiveAsteroids: 4
    },
    comandante: {
      label: 'Comandante',
      baseSpeed: 0.48,
      speedPerWave: 0.048,
      maxSpeed: 0.96,
      spawnInterval: 3.15,
      minSpawnInterval: 1.55,
      missileSpeed: 4.7,
      blastActiveTime: 1.50,
      maxActiveAsteroids: 6
    },
    elite: {
      label: 'Élite',
      baseSpeed: 0.66,
      speedPerWave: 0.06,
      maxSpeed: 1.25,
      spawnInterval: 2.45,
      minSpawnInterval: 1.15,
      missileSpeed: 5.1,
      blastActiveTime: 1.25,
      maxActiveAsteroids: 8
    }
  };

  // Referencias DOM
  const el = {
    canvas: document.getElementById('radarCanvas'),
    hudWave: document.getElementById('hudWave'),
    hudScore: document.getElementById('hudScore'),
    hudHighScore: document.getElementById('hudHighScore'),
    hudAccuracy: document.getElementById('hudAccuracy'),
    hudShields: document.getElementById('hudShields'),

    displayX: document.getElementById('displayX'),
    displayY: document.getElementById('displayY'),
    slotX: document.getElementById('slotX'),
    slotY: document.getElementById('slotY'),
    btnNegX: document.getElementById('btnNegX'),
    btnNegY: document.getElementById('btnNegY'),
    rangeBadge: document.getElementById('rangeBadge'),
    consoleHint: document.getElementById('consoleHint'),

    btnFire: document.getElementById('btnFire'),
    btnFireLabel: document.getElementById('btnFireLabel'),
    btnClearAll: document.getElementById('btnClearAll'),
    missilePods: document.getElementById('missilePods'),
    lastShotVal: document.getElementById('lastShotVal'),

    chkTrajectories: document.getElementById('chkTrajectories'),
    chkQuadrants: document.getElementById('chkQuadrants'),
    chkAssist: document.getElementById('chkAssist'),

    btnPause: document.getElementById('btnPause'),
    pauseIcon: document.getElementById('pauseIcon'),
    btnRestartTop: document.getElementById('btnRestartTop'),
    btnMute: document.getElementById('btnMute'),
    muteIcon: document.getElementById('muteIcon'),
    btnFullscreen: document.getElementById('btnFullscreen'),

    startOverlay: document.getElementById('startOverlay'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    gameOverOverlay: document.getElementById('gameOverOverlay'),
    waveBanner: document.getElementById('waveBanner'),
    waveBannerEyebrow: document.getElementById('waveBannerEyebrow'),
    waveBannerTitle: document.getElementById('waveBannerTitle'),
    waveBannerSub: document.getElementById('waveBannerSub'),

    difficultyGroup: document.getElementById('difficultyGroup'),
    rangeGroup: document.getElementById('rangeGroup'),
    btnStartGame: document.getElementById('btnStartGame'),
    btnResume: document.getElementById('btnResume'),
    btnBackToMenu: document.getElementById('btnBackToMenu'),
    btnPlayAgain: document.getElementById('btnPlayAgain'),
    btnChangeConfig: document.getElementById('btnChangeConfig'),

    gameOverSub: document.getElementById('gameOverSub'),
    goScore: document.getElementById('goScore'),
    goWave: document.getElementById('goWave'),
    goDestroyed: document.getElementById('goDestroyed'),
    goAccuracy: document.getElementById('goAccuracy'),
    goNewRecord: document.getElementById('goNewRecord')
  };

  const AudioSFX = root.CartesianAudio;
  const renderer = new root.CartesianRenderer(el.canvas);

  function loadHighScore() {
    try {
      return Math.max(0, parseInt(localStorage.getItem(HIGHSCORE_KEY) || '0', 10) || 0);
    } catch (_) {
      return 0;
    }
  }

  function saveHighScore(val) {
    try {
      localStorage.setItem(HIGHSCORE_KEY, String(val));
    } catch (_) {
      // Sin almacenamiento persistente disponible
    }
  }

  // Estado central del juego
  const state = {
    status: 'menu', // 'menu' | 'playing' | 'paused' | 'gameover'
    difficulty: 'comandante',
    maxCoord: 10,
    maxMissiles: 5,

    time: 0,
    wave: 1,
    score: 0,
    highScore: loadHighScore(),
    shields: 5,
    maxShields: 5,

    shotsFired: 0,
    shotsHit: 0,
    asteroidsDestroyed: 0,
    bestCombo: 0,

    // Director de oleada
    waveQueue: [],
    spawnTimer: 0,
    waveClearTimer: 0,
    waitingNextWave: false,

    // Entidades en el plano cartesiano
    asteroids: [],
    missiles: [],
    explosions: [],
    particles: [],
    floatingTexts: [],

    // Efectos de la Tierra y cámara
    turretAngle: -Math.PI * 0.25,
    targetTurretAngle: -Math.PI * 0.25,
    muzzleFlash: 0,
    shakeTime: 0,
    shakeIntensity: 0,
    damageFlash: 0,

    // Estado de los dos teclados numéricos (X e Y)
    input: {
      x: { neg: false, digits: '' },
      y: { neg: false, digits: '' }
    },
    activeKeyboardAxis: 'x',
    previewTarget: null,

    options: {
      showTrajectories: true,
      showQuadrants: true,
      showAssist: false
    }
  };

  // ==========================================================================
  // LÓGICA DE LOS DOS TECLADOS NUMÉRICOS (X e Y)
  // ==========================================================================

  function parseAxis(axisKey) {
    const a = state.input[axisKey];
    if (a.digits === '') return null;
    const n = parseInt(a.digits, 10);
    if (Number.isNaN(n)) return null;
    if (n === 0) return 0;
    return a.neg ? -n : n;
  }

  function formatAxis(axisKey) {
    const a = state.input[axisKey];
    if (a.digits === '') {
      return a.neg ? '−_' : '—';
    }
    const n = parseInt(a.digits, 10);
    if (n === 0) return '0';
    return a.neg ? `−${n}` : String(n);
  }

  function pressDigit(axisKey, digitStr) {
    const a = state.input[axisKey];
    state.activeKeyboardAxis = axisKey;

    if (a.digits === '' || a.digits === '0') {
      a.digits = digitStr;
      if (digitStr === '0') a.neg = false;
    } else {
      const candidate = parseInt(a.digits + digitStr, 10);
      if (candidate <= state.maxCoord) {
        a.digits = String(candidate);
      } else {
        // Reemplazo rápido si el número excedería el rango del plano
        a.digits = digitStr;
        if (digitStr === '0') a.neg = false;
      }
    }

    AudioSFX.keyClick(axisKey);
    updateKeypadUI();
  }

  function toggleNegative(axisKey) {
    const a = state.input[axisKey];
    state.activeKeyboardAxis = axisKey;

    if (a.digits === '0') {
      a.digits = '';
      a.neg = true;
    } else {
      a.neg = !a.neg;
    }

    AudioSFX.keyNeg();
    updateKeypadUI();
  }

  function clearAxis(axisKey) {
    const a = state.input[axisKey];
    state.activeKeyboardAxis = axisKey;

    if (a.digits.length > 1) {
      a.digits = a.digits.slice(0, -1);
    } else if (a.digits.length === 1) {
      a.digits = '';
    } else if (a.neg) {
      a.neg = false;
    }

    AudioSFX.keyClear();
    updateKeypadUI();
  }

  function clearAllInputs(silent) {
    state.input.x = { neg: false, digits: '' };
    state.input.y = { neg: false, digits: '' };
    state.activeKeyboardAxis = 'x';
    if (!silent) AudioSFX.keyClear();
    updateKeypadUI();
  }

  function setHint(html, tone) {
    el.consoleHint.innerHTML = html;
    el.consoleHint.classList.remove('warn', 'ready');
    if (tone) el.consoleHint.classList.add(tone);
  }

  function updateKeypadUI() {
    const vx = parseAxis('x');
    const vy = parseAxis('y');

    el.displayX.textContent = formatAxis('x');
    el.displayY.textContent = formatAxis('y');
    el.displayX.classList.toggle('empty', state.input.x.digits === '' && !state.input.x.neg);
    el.displayY.classList.toggle('empty', state.input.y.digits === '' && !state.input.y.neg);

    el.btnNegX.classList.toggle('is-negative', state.input.x.neg);
    el.btnNegY.classList.toggle('is-negative', state.input.y.neg);

    el.slotX.classList.toggle('active-input', state.activeKeyboardAxis === 'x');
    el.slotY.classList.toggle('active-input', state.activeKeyboardAxis === 'y');

    el.rangeBadge.textContent = `RANGO −${state.maxCoord} A ${state.maxCoord}`;

    const bothReady = vx !== null && vy !== null;
    state.previewTarget = bothReady ? { x: vx, y: vy } : null;

    const canFireNow = bothReady && state.status === 'playing' && state.missiles.length < state.maxMissiles;
    el.btnFire.disabled = !bothReady || state.status !== 'playing';

    if (bothReady) {
      const sx = vx < 0 ? `−${Math.abs(vx)}` : String(vx);
      const sy = vy < 0 ? `−${Math.abs(vy)}` : String(vy);
      el.btnFireLabel.textContent = `DISPARAR A (${sx}, ${sy})`;
      if (vx === 0 && vy === 0) {
        setHint('La Tierra está en <strong>(0, 0)</strong>. Elige otro punto.', 'warn');
      } else if (state.missiles.length >= state.maxMissiles && state.status === 'playing') {
        setHint('Batería llena: espera a que detone un misil.', 'warn');
      } else if (canFireNow) {
        setHint(`Listo para interceptar en <strong>(${sx}, ${sy})</strong>`, 'ready');
      } else {
        setHint('Pulsa <strong>INICIAR DEFENSA ORBITAL</strong> para jugar.');
      }
    } else {
      el.btnFireLabel.textContent = 'DISPARAR MISIL';
      setHint('Introduce <strong>X</strong> e <strong>Y</strong> y pulsa <strong>DISPARAR</strong>');
    }
  }

  function updateMissilePodsUI() {
    const available = Math.max(0, state.maxMissiles - state.missiles.length);
    let html = '';
    for (let i = 0; i < state.maxMissiles; i++) {
      const inFlight = i >= available;
      html += `<span class="missile-pod ${inFlight ? 'in-flight' : ''}"></span>`;
    }
    el.missilePods.innerHTML = html;
  }

  function updateHUD() {
    el.hudWave.textContent = String(state.wave);
    el.hudScore.textContent = String(state.score);
    el.hudHighScore.textContent = String(state.highScore);

    const acc = state.shotsFired > 0
      ? Math.round((state.shotsHit / state.shotsFired) * 100)
      : 100;
    el.hudAccuracy.textContent = `${acc}%`;

    // Segmentos de escudos de la Tierra
    let shieldsHtml = '';
    const toneClass = state.shields <= 1 ? 'crit' : (state.shields <= 2 ? 'warn' : '');
    for (let i = 0; i < state.maxShields; i++) {
      const lost = i >= state.shields;
      shieldsHtml += `<span class="shield-seg ${lost ? 'lost' : toneClass}"></span>`;
    }
    el.hudShields.innerHTML = shieldsHtml;
  }

  // ==========================================================================
  // GENERACIÓN DE OLEADAS Y ASTEROIDES
  // ==========================================================================

  function createRockVertices() {
    const count = 8 + Math.floor(Math.random() * 3);
    const verts = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const scale = 0.78 + Math.random() * 0.38;
      verts.push({ angle, scale });
    }
    return verts;
  }

  function pickLatticeDirection(quadrant, maxCoord) {
    // Genera trayectorias que pasan cerca o exactamente por intersecciones enteras claras
    const m = Math.max(4, maxCoord - 1);
    if (quadrant === 'axis') {
      const dirs = [
        [1, 0], [-1, 0], [0, 1], [0, -1]
      ];
      return dirs[Math.floor(Math.random() * dirs.length)];
    }

    const sx = (quadrant === 1 || quadrant === 4) ? 1 : -1;
    const sy = (quadrant === 1 || quadrant === 2) ? 1 : -1;

    // Puntos guía enteros con buena variedad angular
    const gx = 1 + Math.floor(Math.random() * m);
    const gy = 1 + Math.floor(Math.random() * m);
    return [sx * gx, sy * gy];
  }

  function buildWaveQueue(wave) {
    const cfg = DIFFICULTIES[state.difficulty];
    const total = Math.min(26, 4 + wave * 2);
    const queue = [];

    // Asegurar equilibrio entre los 4 cuadrantes y algunos ejes (x=0 o y=0)
    const pattern = [1, 2, 3, 4];
    for (let i = 0; i < total; i++) {
      let q = pattern[i % 4];
      // En oleadas >= 2, incluir de vez en cuando trayectorias sobre los ejes para practicar el 0
      if (wave >= 2 && i > 0 && i % 5 === 4) {
        q = 'axis';
      }
      queue.push({ quadrant: q });
    }

    // Barajar suavemente (Fisher-Yates) para que no sean predecibles
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = queue[i];
      queue[i] = queue[j];
      queue[j] = tmp;
    }

    // Velocidad base escalada por oleada
    const baseSpd = Math.min(cfg.maxSpeed, cfg.baseSpeed + (wave - 1) * cfg.speedPerWave);
    return queue.map((item) => ({
      quadrant: item.quadrant,
      speed: baseSpd * (0.88 + Math.random() * 0.24)
    }));
  }

  function spawnAsteroid(spec) {
    const [dx, dy] = pickLatticeDirection(spec.quadrant, state.maxCoord);
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    // Aparece justo en el borde exterior del plano cartesiano visible
    const spawnDist = state.maxCoord + 0.9 + Math.random() * 0.55;
    const x = ux * spawnDist;
    const y = uy * spawnDist;

    // Velocidad dirigida exactamente hacia el centro (0, 0)
    const vx = -ux * spec.speed;
    const vy = -uy * spec.speed;

    state.asteroids.push({
      x,
      y,
      vx,
      vy,
      speed: spec.speed,
      radius: 0.25 + Math.random() * 0.06, // Asteroides de pequeño tamaño
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.4),
      vertices: createRockVertices()
    });
  }

  // ==========================================================================
  // DISPARO DE MISILES Y DETONACIONES DE RADIO 1 UNIDAD
  // ==========================================================================

  function fireMissile() {
    if (state.status !== 'playing') return;

    const tx = parseAxis('x');
    const ty = parseAxis('y');

    if (tx === null || ty === null) {
      AudioSFX.error();
      triggerFireButtonShake();
      setHint('Falta introducir <strong>X</strong> o <strong>Y</strong>.', 'warn');
      return;
    }

    if (tx === 0 && ty === 0) {
      AudioSFX.error();
      triggerFireButtonShake();
      setHint('¡No dispares sobre la Tierra <strong>(0, 0)</strong>!', 'warn');
      return;
    }

    if (state.missiles.length >= state.maxMissiles) {
      AudioSFX.error();
      triggerFireButtonShake();
      setHint('Batería llena: espera un instante.', 'warn');
      return;
    }

    const cfg = DIFFICULTIES[state.difficulty];
    const dist = Math.hypot(tx, ty);
    const ux = tx / dist;
    const uy = ty / dist;

    // Sale desde el borde del escudo orbital de la Tierra en (0, 0)
    const launchOffset = Math.min(0.65, dist * 0.35);
    const startX = ux * launchOffset;
    const startY = uy * launchOffset;

    // Orientar torreta orbital (recordar que en canvas Y está invertida)
    state.targetTurretAngle = Math.atan2(-ty, tx);
    state.turretAngle = state.targetTurretAngle;
    state.muzzleFlash = 1.0;

    state.missiles.push({
      startX,
      startY,
      x: startX,
      y: startY,
      tx,
      ty,
      ux,
      uy,
      speed: cfg.missileSpeed,
      delay: 0.14, // Breve retraso táctico de ignición antes de despegar
      trailTimer: 0
    });

    state.shotsFired += 1;
    const sx = tx < 0 ? `−${Math.abs(tx)}` : String(tx);
    const sy = ty < 0 ? `−${Math.abs(ty)}` : String(ty);
    el.lastShotVal.textContent = `(${sx}, ${sy})`;

    AudioSFX.launch();
    clearAllInputs(true);
    updateMissilePodsUI();
    updateHUD();
  }

  function triggerFireButtonShake() {
    el.btnFire.classList.remove('shake');
    void el.btnFire.offsetWidth;
    el.btnFire.classList.add('shake');
  }

  function createExplosion(wx, wy) {
    const cfg = DIFFICULTIES[state.difficulty];
    state.explosions.push({
      x: wx,
      y: wy,
      maxRadius: 1.0, // Exactamente 1 unidad cartesiana
      currentRadius: 0.16,
      phase: 'expanding', // 'expanding' -> 'active' -> 'fading'
      phaseTimer: 0,
      expandDuration: 0.22,
      activeDuration: cfg.blastActiveTime,
      fadeDuration: 0.36,
      alpha: 1.0,
      kills: 0,
      countedHit: false
    });

    AudioSFX.detonate();
    spawnBurstParticles(wx, wy, 18, ['#fef08a', '#fb923c', '#38bdf8'], 2.4);
  }

  function spawnBurstParticles(wx, wy, count, colors, speedScale) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 1.1) * (speedScale || 1.8);
      const life = 0.32 + Math.random() * 0.45;
      state.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 2.2 + Math.random() * 2.8,
        color: colors[i % colors.length]
      });
    }
  }

  function addFloatingText(wx, wy, text, color, size) {
    state.floatingTexts.push({
      x: wx,
      y: wy,
      vy: 0.75,
      text,
      color: color || '#fde047',
      size: size || 14,
      life: 1.15,
      maxLife: 1.15
    });
  }

  // ==========================================================================
  // FLUJO DE PARTIDA Y OLEADAS
  // ==========================================================================

  function showWaveBanner(eyebrow, title, sub, durationMs) {
    el.waveBannerEyebrow.textContent = eyebrow;
    el.waveBannerTitle.textContent = title;
    el.waveBannerSub.textContent = sub;
    el.waveBanner.classList.remove('hidden');
    clearTimeout(showWaveBanner._timer);
    showWaveBanner._timer = setTimeout(() => {
      el.waveBanner.classList.add('hidden');
    }, durationMs || 2400);
  }

  function startWave(waveNum) {
    state.wave = waveNum;
    state.waveQueue = buildWaveQueue(waveNum);
    state.spawnTimer = 0.7;
    state.waitingNextWave = false;
    updateHUD();

    const cfg = DIFFICULTIES[state.difficulty];
    showWaveBanner(
      `NIVEL ${cfg.label.toUpperCase()}`,
      `OLEADA ${waveNum}`,
      `${state.waveQueue.length} asteroides en aproximación hacia (0, 0)`,
      2300
    );
  }

  function startNewGame() {
    state.status = 'playing';
    state.wave = 1;
    state.score = 0;
    state.shields = state.maxShields;
    state.shotsFired = 0;
    state.shotsHit = 0;
    state.asteroidsDestroyed = 0;
    state.bestCombo = 0;

    state.asteroids = [];
    state.missiles = [];
    state.explosions = [];
    state.particles = [];
    state.floatingTexts = [];
    state.shakeTime = 0;
    state.damageFlash = 0;
    state.muzzleFlash = 0;

    el.lastShotVal.textContent = '—';
    el.startOverlay.classList.add('hidden');
    el.pauseOverlay.classList.add('hidden');
    el.gameOverOverlay.classList.add('hidden');
    el.pauseIcon.textContent = '⏸';

    clearAllInputs(true);
    updateMissilePodsUI();
    updateHUD();
    startWave(1);
  }

  function togglePause() {
    if (state.status === 'playing') {
      state.status = 'paused';
      el.pauseOverlay.classList.remove('hidden');
      el.pauseIcon.textContent = '▶';
      updateKeypadUI();
    } else if (state.status === 'paused') {
      state.status = 'playing';
      el.pauseOverlay.classList.add('hidden');
      el.pauseIcon.textContent = '⏸';
      updateKeypadUI();
    }
  }

  function openConfigMenu() {
    state.status = 'menu';
    el.pauseOverlay.classList.add('hidden');
    el.gameOverOverlay.classList.add('hidden');
    el.waveBanner.classList.add('hidden');
    el.startOverlay.classList.remove('hidden');
    el.pauseIcon.textContent = '⏸';
    updateKeypadUI();
  }

  function triggerGameOver() {
    state.status = 'gameover';
    AudioSFX.gameOver();
    el.waveBanner.classList.add('hidden');

    let isRecord = false;
    if (state.score > state.highScore) {
      state.highScore = state.score;
      saveHighScore(state.highScore);
      isRecord = true;
    }

    const acc = state.shotsFired > 0
      ? Math.round((state.shotsHit / state.shotsFired) * 100)
      : 0;

    el.gameOverSub.textContent = `Los asteroides superaron la defensa orbital en la oleada ${state.wave}.`;
    el.goScore.textContent = String(state.score);
    el.goWave.textContent = String(state.wave);
    el.goDestroyed.textContent = String(state.asteroidsDestroyed);
    el.goAccuracy.textContent = `${acc}%`;
    el.goNewRecord.classList.toggle('hidden', !isRecord);
    el.gameOverOverlay.classList.remove('hidden');

    updateHUD();
    updateKeypadUI();
  }

  // ==========================================================================
  // BUCLE DE SIMULACIÓN FÍSICA
  // ==========================================================================

  function updateSimulation(dt) {
    state.time += dt;

    if (state.muzzleFlash > 0) state.muzzleFlash = Math.max(0, state.muzzleFlash - dt * 4.5);
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.damageFlash > 0) state.damageFlash = Math.max(0, state.damageFlash - dt * 1.9);

    if (state.status !== 'playing') {
      updateParticlesAndTexts(dt);
      return;
    }

    const cfg = DIFFICULTIES[state.difficulty];

    // 1. Spawner de asteroides de la oleada actual
    if (!state.waitingNextWave) {
      if (state.waveQueue.length > 0) {
        state.spawnTimer -= dt;
        const maxSimult = Math.min(cfg.maxActiveAsteroids + Math.floor(state.wave / 3), 10);
        if (state.spawnTimer <= 0 && state.asteroids.length < maxSimult) {
          const nextSpec = state.waveQueue.shift();
          spawnAsteroid(nextSpec);

          // En oleadas >= 3, pequeña probabilidad de lanzar un segundo asteroide cercano (oportunidad de combo)
          if (state.wave >= 3 && state.waveQueue.length > 0 && Math.random() < 0.22 && state.asteroids.length < maxSimult) {
            spawnAsteroid(state.waveQueue.shift());
          }

          const interval = Math.max(
            cfg.minSpawnInterval,
            cfg.spawnInterval - (state.wave - 1) * 0.18
          );
          state.spawnTimer = interval * (0.82 + Math.random() * 0.36);
        }
      } else if (state.asteroids.length === 0) {
        // ¡Oleada completada!
        state.waitingNextWave = true;
        state.waveClearTimer = 2.6;
        const bonus = 150 + state.wave * 50 + state.shields * 25;
        state.score += bonus;
        if (state.score > state.highScore) {
          state.highScore = state.score;
          saveHighScore(state.highScore);
        }

        // Recuperar +1 escudo cada 2 oleadas si está dañado
        let repairNote = '';
        if (state.wave % 2 === 0 && state.shields < state.maxShields) {
          state.shields += 1;
          repairNote = ' · +1 Escudo reparado';
        }

        AudioSFX.waveClear();
        updateHUD();
        showWaveBanner(
          `¡OLEADA ${state.wave} SUPERADA!`,
          `+${bonus} PUNTOS`,
          `Escudos activos: ${state.shields}/${state.maxShields}${repairNote}`,
          2450
        );
      }
    } else {
      state.waveClearTimer -= dt;
      if (state.waveClearTimer <= 0) {
        startWave(state.wave + 1);
      }
    }

    // 2. Actualizar misiles interceptores en vuelo
    let missilesChanged = false;
    for (let i = state.missiles.length - 1; i >= 0; i--) {
      const m = state.missiles[i];
      if (m.delay > 0) {
        m.delay -= dt;
        continue;
      }

      const step = m.speed * dt;
      const remX = m.tx - m.x;
      const remY = m.ty - m.y;
      const remDist = Math.hypot(remX, remY);

      if (remDist <= step) {
        // Llegó a la coordenada exacta (tx, ty) -> detonar!
        createExplosion(m.tx, m.ty);
        state.missiles.splice(i, 1);
        missilesChanged = true;
      } else {
        m.x += m.ux * step;
        m.y += m.uy * step;

        // Chispas sutiles en la estela del misil
        m.trailTimer -= dt;
        if (m.trailTimer <= 0) {
          m.trailTimer = 0.04;
          state.particles.push({
            x: m.x,
            y: m.y,
            vx: -m.ux * 0.4 + (Math.random() - 0.5) * 0.35,
            vy: -m.uy * 0.4 + (Math.random() - 0.5) * 0.35,
            life: 0.22,
            maxLife: 0.22,
            size: 2.1,
            color: '#7dd3fc'
          });
        }
      }
    }
    if (missilesChanged) {
      updateMissilePodsUI();
      updateKeypadUI();
    }

    // 3. Actualizar explosiones (expansión -> activa en radio 1 -> desvanecimiento)
    for (let i = state.explosions.length - 1; i >= 0; i--) {
      const e = state.explosions[i];
      e.phaseTimer += dt;

      if (e.phase === 'expanding') {
        const p = Math.min(1, e.phaseTimer / e.expandDuration);
        const ease = 1 - Math.pow(1 - p, 3);
        e.currentRadius = 0.16 + (e.maxRadius - 0.16) * ease;
        e.alpha = 1.0;
        if (p >= 1) {
          e.phase = 'active';
          e.phaseTimer = 0;
          e.currentRadius = e.maxRadius; // Exactamente 1.0 unidad
        }
      } else if (e.phase === 'active') {
        e.currentRadius = e.maxRadius;
        e.alpha = 0.92 + 0.08 * Math.sin(state.time * 18);
        if (e.phaseTimer >= e.activeDuration) {
          e.phase = 'fading';
          e.phaseTimer = 0;
        }
      } else {
        const p = Math.min(1, e.phaseTimer / e.fadeDuration);
        e.currentRadius = e.maxRadius * (1 - p * 0.55);
        e.alpha = 1 - p;
        if (p >= 1) {
          state.explosions.splice(i, 1);
        }
      }
    }

    // 4. Actualizar asteroides + colisiones contra explosiones activas y contra la Tierra (0,0)
    for (let i = state.asteroids.length - 1; i >= 0; i--) {
      const a = state.asteroids[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rotation += a.rotSpeed * dt;

      // Comprobar si algún campo de explosión activo lo alcanza
      let hitExplosion = null;
      for (let j = 0; j < state.explosions.length; j++) {
        const e = state.explosions[j];
        const lethal = e.phase === 'expanding' || e.phase === 'active' || (e.phase === 'fading' && e.phaseTimer < e.fadeDuration * 0.45);
        if (!lethal) continue;
        const d = Math.hypot(a.x - e.x, a.y - e.y);
        if (d <= e.currentRadius + a.radius) {
          hitExplosion = e;
          break;
        }
      }

      if (hitExplosion) {
        hitExplosion.kills += 1;
        if (!hitExplosion.countedHit) {
          hitExplosion.countedHit = true;
          state.shotsHit += 1;
        }
        state.asteroidsDestroyed += 1;
        if (hitExplosion.kills > state.bestCombo) {
          state.bestCombo = hitExplosion.kills;
        }

        const pts = hitExplosion.kills === 1 ? 100 : (hitExplosion.kills === 2 ? 150 : 250);
        state.score += pts;
        if (state.score > state.highScore) {
          state.highScore = state.score;
          saveHighScore(state.highScore);
        }

        const popup = hitExplosion.kills === 1
          ? `+${pts}`
          : (hitExplosion.kills === 2 ? `¡DOBLE! +${pts}` : `¡COMBO ×${hitExplosion.kills}! +${pts}`);
        const color = hitExplosion.kills >= 2 ? '#34d399' : '#fde047';

        AudioSFX.asteroidHit(hitExplosion.kills);
        spawnBurstParticles(a.x, a.y, 14, ['#fdba74', '#fb923c', '#9a6b4c', '#fef08a'], 2.1);
        addFloatingText(a.x, a.y + 0.3, popup, color, hitExplosion.kills >= 2 ? 15 : 13);

        state.asteroids.splice(i, 1);
        updateHUD();
        continue;
      }

      // Comprobar impacto contra la Tierra en (0, 0)
      const distToEarth = Math.hypot(a.x, a.y);
      if (distToEarth <= 0.62) {
        state.asteroids.splice(i, 1);
        state.shields = Math.max(0, state.shields - 1);
        state.shakeTime = 0.45;
        state.shakeIntensity = 9;
        state.damageFlash = 1.0;

        AudioSFX.earthHit();
        spawnBurstParticles(a.x * 0.6, a.y * 0.6, 26, ['#f43f5e', '#fb923c', '#fef08a', '#38bdf8'], 2.9);
        addFloatingText(0, 1.05, '¡IMPACTO EN LA TIERRA!', '#fb7185', 15);
        updateHUD();

        if (state.shields <= 0) {
          triggerGameOver();
          return;
        }
      }
    }

    updateParticlesAndTexts(dt);
  }

  function updateParticlesAndTexts(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.2, dt);
      p.vy *= Math.pow(0.2, dt);
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }
  }

  // ==========================================================================
  // EVENTOS DE INTERFAZ, TECLADO FÍSICO Y PANTALLA COMPLETA
  // ==========================================================================

  function bindEvents() {
    // Botones de los dos teclados numéricos (X e Y)
    document.querySelectorAll('.key-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const axis = btn.dataset.axis;
        const digit = btn.dataset.digit;
        const action = btn.dataset.action;

        if (digit !== undefined) {
          pressDigit(axis, digit);
        } else if (action === 'neg') {
          toggleNegative(axis);
        } else if (action === 'clear') {
          clearAxis(axis);
        }
      });
    });

    // Seleccionar casilla X o Y al tocar el visor superior
    el.slotX.addEventListener('click', () => {
      state.activeKeyboardAxis = 'x';
      updateKeypadUI();
    });
    el.slotY.addEventListener('click', () => {
      state.activeKeyboardAxis = 'y';
      updateKeypadUI();
    });

    el.btnFire.addEventListener('click', fireMissile);
    el.btnClearAll.addEventListener('click', () => clearAllInputs(false));

    // Opciones de ayuda visual
    el.chkTrajectories.addEventListener('change', () => {
      state.options.showTrajectories = el.chkTrajectories.checked;
    });
    el.chkQuadrants.addEventListener('change', () => {
      state.options.showQuadrants = el.chkQuadrants.checked;
    });
    el.chkAssist.addEventListener('change', () => {
      state.options.showAssist = el.chkAssist.checked;
    });

    // Barra superior
    el.btnPause.addEventListener('click', togglePause);
    el.btnRestartTop.addEventListener('click', () => {
      if (state.status === 'menu') return;
      startNewGame();
    });
    el.btnMute.addEventListener('click', () => {
      const m = AudioSFX.toggleMute();
      el.muteIcon.textContent = m ? '🔇' : '🔊';
    });
    el.btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    // Selectores del menú inicial
    el.difficultyGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.difficultyGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.difficulty = btn.dataset.diff;
        AudioSFX.keyClick('x');
      });
    });

    el.rangeGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.rangeGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.maxCoord = parseInt(btn.dataset.range, 10) || 10;
        clearAllInputs(true);
        AudioSFX.keyClick('y');
      });
    });

    el.btnStartGame.addEventListener('click', startNewGame);
    el.btnResume.addEventListener('click', togglePause);
    el.btnBackToMenu.addEventListener('click', openConfigMenu);
    el.btnPlayAgain.addEventListener('click', startNewGame);
    el.btnChangeConfig.addEventListener('click', openConfigMenu);

    // Soporte completo de teclado físico (para portátil o pizarra con teclado)
    window.addEventListener('keydown', (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

      if (ev.key === 'p' || ev.key === 'P') {
        if (state.status === 'playing' || state.status === 'paused') {
          ev.preventDefault();
          togglePause();
        }
        return;
      }

      if (state.status !== 'playing') {
        if (ev.key === 'Enter' && state.status === 'menu') {
          ev.preventDefault();
          startNewGame();
        }
        return;
      }

      if (ev.key >= '0' && ev.key <= '9') {
        ev.preventDefault();
        pressDigit(state.activeKeyboardAxis, ev.key);
      } else if (ev.key === '-' || ev.key === 'Subtract') {
        ev.preventDefault();
        toggleNegative(state.activeKeyboardAxis);
      } else if (ev.key === 'Backspace') {
        ev.preventDefault();
        clearAxis(state.activeKeyboardAxis);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        clearAllInputs(false);
      } else if (ev.key === 'Tab' || ev.key === ',' || ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        state.activeKeyboardAxis = state.activeKeyboardAxis === 'x' ? 'y' : 'x';
        updateKeypadUI();
      } else if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        const vx = parseAxis('x');
        const vy = parseAxis('y');
        if (vx !== null && vy === null && state.activeKeyboardAxis === 'x') {
          state.activeKeyboardAxis = 'y';
          updateKeypadUI();
        } else if (vy !== null && vx === null && state.activeKeyboardAxis === 'y') {
          state.activeKeyboardAxis = 'x';
          updateKeypadUI();
        } else {
          fireMissile();
        }
      }
    });

    // Redimensionado automático del plano cartesiano
    const ro = new ResizeObserver(() => renderer.resize());
    ro.observe(el.canvas.parentElement);
    window.addEventListener('resize', () => renderer.resize());
  }

  // ==========================================================================
  // ARRANQUE Y LOOP PRINCIPAL
  // ==========================================================================

  let lastTs = 0;
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    updateSimulation(dt);
    renderer.render(state);

    requestAnimationFrame(frame);
  }

  function init() {
    renderer.resize();
    bindEvents();
    updateMissilePodsUI();
    updateHUD();
    updateKeypadUI();
    requestAnimationFrame(frame);
  }

  init();
})(typeof window !== 'undefined' ? window : globalThis);
