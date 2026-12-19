/**
 * mazmorra_tactica/js/main.js
 * ============================================================================
 * CONTROLADOR HOST (PIZARRA DIGITAL) — MAZMORRA TÁCTICA D20
 * ============================================================================
 * Integra:
 *  - Selector de aventuras + sistema de campañas guardadas (SaveManager)
 *  - Sala Móvil (`../sala_movil/sdk.js`): cada móvil elige su héroe y controla
 *    su ficha, equipo, mochila y conjuros en tiempo real
 *  - Barra superior de Orden de Acción (Iniciativa) con retratos pixel-art
 *  - Tablero interactivo pixel-art con recuadro iluminado, alcance de movimiento
 *    y Línea de Visión en vivo
 *  - Turnos automáticos de IA enemiga y Tienda del Campamento entre aventuras
 */
(function (root) {
  'use strict';

  const D = root.MazmorraData;
  const Geo = root.MazmorraGeo;
  const PA = root.MazmorraPixelArt;
  const Save = root.MazmorraSave;

  const audio = new root.MazmorraAudio();
  const canvas = document.getElementById('boardCanvas');
  let engine = null;
  let renderer = null;

  let sala = null;
  let selectedAdventureId = D.listarAventuras()[0]?.id || 'cripta_olvidada';
  let loadedSave = null; // Si el usuario eligió continuar una campaña guardada
  let simCount = 0;
  let enemyTurnTimer = null;
  let shopHeroId = null;

  // Preferencias de creación de personaje enviadas por cada móvil en el lobby
  // mobileId -> { claseId, estiloCombate, atributos, colorHex, nombre }
  const mobileCharConfigs = new Map();

  const $ = (id) => document.getElementById(id);
  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==========================================================================
  // INICIALIZACIÓN DEL MOTOR Y RENDERIZADOR
  // ==========================================================================
  engine = new root.MazmorraEngine({
    onVfx: (v) => renderer && renderer.pushVfx(v),
    onSfx: (name) => audio.play(name),
    onLog: () => renderLog(),
    onRoll: (roll) => renderLastRoll(roll)
  });

  renderer = new root.MazmorraRenderer(canvas, engine);

  // ==========================================================================
  // LOBBY: SELECTOR DE AVENTURAS Y CAMPAÑAS GUARDADAS
  // ==========================================================================
  function renderAdventureSelector() {
    const grid = $('adventureGrid');
    const aventuras = D.listarAventuras();
    const completedSet = new Set(loadedSave ? (loadedSave.aventurasCompletadas || []) : []);

    grid.innerHTML = aventuras.map((av) => {
      const isSel = av.id === selectedAdventureId;
      const done = completedSet.has(av.id);
      return `
        <article class="adv-card ${isSel ? 'selected' : ''}" data-adv-id="${esc(av.id)}">
          <div class="adv-top">
            <span class="adv-icon">${esc(av.icono)}</span>
            <div class="adv-badges">
              <span class="adv-pill gold">${esc(av.nivelRecomendado)}</span>
              <span class="adv-pill">${esc(av.dificultad)}</span>
              ${done ? '<span class="adv-pill done">✓ Completada</span>' : ''}
            </div>
          </div>
          <div class="adv-title">${esc(av.titulo)}</div>
          <div class="adv-sub">${esc(av.subtitulo)}</div>
          <p class="adv-desc">${esc(av.descripcion)}</p>
          <div class="adv-foot">
            <span>🗺️ ${av.pantallas.length} pantalla${av.pantallas.length > 1 ? 's' : ''}</span>
            <span>👹 ${av.pantallas[0].enemigos.length} enemigos · 🎯 +${av.objetivo.pxBonus} PX</span>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-adv-id]').forEach((card) => {
      card.addEventListener('click', () => {
        selectedAdventureId = card.dataset.advId;
        renderAdventureSelector();
      });
    });
  }

  function renderSavesList() {
    const saves = Save.listarPartidas();
    const panel = $('savesPanel');
    const list = $('savesList');
    panel.classList.toggle('hidden', saves.length === 0);
    if (saves.length === 0) return;

    list.innerHTML = saves.map((s) => {
      const fecha = new Date(s.guardadoEn).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
      const hTxt = (s.heroes || []).map((h) => `${h.nombre} (Nv.${h.nivel})`).join(', ');
      return `
        <div class="save-card">
          <div class="save-title">${esc(s.titulo)}</div>
          <div class="save-meta">📅 ${esc(fecha)} · Héroes: ${esc(hTxt)}</div>
          <div class="save-actions">
            <button type="button" class="hud-btn amber" data-load-save="${esc(s.id)}">▶ Continuar aquí</button>
            <button type="button" class="hud-btn" data-export-save="${esc(s.id)}">⬇️</button>
            <button type="button" class="hud-btn" data-del-save="${esc(s.id)}">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-load-save]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = Save.obtenerPartida(btn.dataset.loadSave);
        if (!s) return;
        loadedSave = s;
        const connected = sala ? sala.getJugadores() : [];
        // Reasignar móviles conectados por orden a los héroes guardados
        const heroesCfg = s.heroes.map((h, idx) => ({
          ...h,
          mobileId: connected[idx] ? connected[idx].id : null
        }));
        lanzarPartida(selectedAdventureId || s.aventuraId, heroesCfg, {
          aventurasCompletadas: s.aventurasCompletadas || [],
          flags: s.flags || {},
          saveSlotId: s.id
        });
      });
    });

    list.querySelectorAll('[data-export-save]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = Save.obtenerPartida(btn.dataset.exportSave);
        if (s) descargarJSON(s);
      });
    });

    list.querySelectorAll('[data-del-save]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Save.eliminarPartida(btn.dataset.delSave);
        renderSavesList();
      });
    });
  }

  function descargarJSON(saveObj) {
    const blob = new Blob([Save.exportarJSON(saveObj)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mazmorra_tactica_${saveObj.aventuraId || 'campana'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ==========================================================================
  // SALA MÓVIL (HOST)
  // ==========================================================================
  async function crearSala(forzarTransporte) {
    clearTimeout(enemyTurnTimer);
    if (sala) {
      await sala.cerrar(true);
      sala = null;
    }
    mobileCharConfigs.clear();

    $('simGrid').innerHTML = '';
    simCount = 0;
    updateSimBadge();
    $('simDrawer').classList.add('hidden');

    mostrarLobby();

    const opts = {
      juegoId: 'mazmorra_tactica',
      tituloJuego: 'Mazmorra Táctica d20',
      mandoUrl: './mando.html',
      minJugadores: 1,
      maxJugadores: 4
    };
    if (forzarTransporte) opts.transporte = forzarTransporte;

    sala = await root.AulaMovil.crearHost(opts);
    $('hudRoomBadge').textContent = `📱 SALA ${sala.codigoSala}`;

    sala.montarLobby('#mazmorraLobby', {
      onEmpezar: (jugadores) => empezarDesdeLobby(jugadores),
      onAbrirSimulador: (url) => abrirMovilSimulado(url)
    });

    // Cuando un móvil se conecta en el lobby, enviarle el selector de clase/ficha inicial
    sala.onJugadoresCambio((lista) => {
      if (engine.fase !== 'lobby') return;
      lista.forEach((j, idx) => {
        if (!mobileCharConfigs.has(j.id)) {
          const clases = D.listarClases();
          const defCls = clases[idx % clases.length];
          const col = D.getReglas().coloresHeroe[idx % D.getReglas().coloresHeroe.length];
          mobileCharConfigs.set(j.id, {
            nombre: j.nombre,
            claseId: defCls.id,
            genero: idx % 2 === 1 ? 'f' : 'm',
            estiloCombate: defCls.id === 'guerrero' ? 'defensa' : null,
            atributos: { ...defCls.repartoSugerido },
            colorHex: col.hex,
            colorOscuro: col.oscuro
          });
          enviarVistaLobbyAMovil(j.id);
        }
      });
    });

    sala.onAccion((jugador, accion) => manejarAccionMovil(jugador, accion));
  }

  // Configuración de género por defecto para el grupo en pizarra (alternando Hombre/Mujer)
  const PARTY_DEFAULTS = [
    { claseId: 'guerrero', genero: 'm', nombreM: 'Aldric', nombreF: 'Aldra' },
    { claseId: 'picaro',   genero: 'f', nombreM: 'Luka',   nombreF: 'Lyra' },
    { claseId: 'mago',     genero: 'm', nombreM: 'Thalen', nombreF: 'Thalia' },
    { claseId: 'clerigo',  genero: 'f', nombreM: 'Marcus', nombreF: 'Sera' }
  ];

  function renderPartyGenderBar() {
    const box = $('partyGenderBar');
    if (!box) return;
    box.innerHTML = PARTY_DEFAULTS.map((slot, idx) => {
      const clsNom = D.getNombreClase ? D.getNombreClase(slot.claseId, slot.genero) : slot.claseId;
      const heroNom = slot.genero === 'f' ? slot.nombreF : slot.nombreM;
      return `
        <div class="pg-slot">
          <canvas data-pg-portrait="${idx}" width="52" height="52"></canvas>
          <div class="pg-meta">
            <div class="pg-name">${esc(heroNom)} · <span>${esc(clsNom)}</span></div>
            <div class="pg-btns">
              <button type="button" class="pg-btn ${slot.genero === 'm' ? 'active' : ''}" data-pg-idx="${idx}" data-pg-gen="m">♂ Hombre</button>
              <button type="button" class="pg-btn ${slot.genero === 'f' ? 'active' : ''}" data-pg-idx="${idx}" data-pg-gen="f">♀ Mujer</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    box.querySelectorAll('canvas[data-pg-portrait]').forEach((cv) => {
      const slot = PARTY_DEFAULTS[Number(cv.dataset.pgPortrait)];
      if (slot) PA.drawPortrait(cv, { claseId: slot.claseId, genero: slot.genero });
    });

    box.querySelectorAll('button[data-pg-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.pgIdx);
        PARTY_DEFAULTS[i].genero = btn.dataset.pgGen === 'f' ? 'f' : 'm';
        renderPartyGenderBar();
      });
    });
  }

  function enviarVistaLobbyAMovil(playerId) {
    if (!sala) return;
    const cfg = mobileCharConfigs.get(playerId);
    const av = D.getAventura(selectedAdventureId);
    sala.enviarVistaPrivada(playerId, {
      tipo: 'mazmorra_lobby',
      aventuraTitulo: av ? av.titulo : 'Mazmorra Táctica',
      config: cfg
    }).catch(() => {});
  }

  function mostrarLobby() {
    clearTimeout(enemyTurnTimer);
    engine.fase = 'lobby';
    renderer.modoApuntado = null;
    $('gameScreen').classList.add('hidden');
    $('lobbyScreen').classList.remove('hidden');
    $('hudAdventureBadge').classList.add('hidden');
    $('hudPhaseBadge').classList.add('hidden');
    $('btnBackLobby').classList.add('hidden');
    $('btnSaveNow').classList.add('hidden');
    $('btnShop').classList.add('hidden');
    $('modalEnd').classList.add('hidden');
    $('modalShop').classList.add('hidden');
    renderAdventureSelector();
    renderPartyGenderBar();
    renderSavesList();
  }

  function empezarDesdeLobby(jugadoresConectados) {
    const fillTarget = Number($('selPartySize').value) || 0;
    const defaultClasses = ['guerrero', 'picaro', 'mago', 'clerigo'];
    const colores = D.getReglas().coloresHeroe;

    const heroesCfg = (jugadoresConectados || []).slice(0, 4).map((j, idx) => {
      const mCfg = mobileCharConfigs.get(j.id) || {};
      const slot = PARTY_DEFAULTS[idx % PARTY_DEFAULTS.length];
      const clsId = mCfg.claseId || slot.claseId;
      const gen = mCfg.genero === 'f' || mCfg.genero === 'm' ? mCfg.genero : slot.genero;
      const col = colores[idx % colores.length];
      return {
        id: `h_${idx + 1}`,
        mobileId: j.id,
        nombre: mCfg.nombre || j.nombre || (gen === 'f' ? slot.nombreF : slot.nombreM),
        claseId: clsId,
        genero: gen,
        estiloCombate: mCfg.estiloCombate || (clsId === 'guerrero' ? 'defensa' : null),
        atributos: mCfg.atributos || undefined,
        colorHex: mCfg.colorHex || col.hex,
        colorOscuro: mCfg.colorOscuro || col.oscuro
      };
    });

    // Rellenar hasta fillTarget con clases variadas y el género configurado en el lobby
    const usedClasses = new Set(heroesCfg.map((h) => h.claseId));
    while (heroesCfg.length < Math.min(4, fillTarget)) {
      const idx = heroesCfg.length;
      const nextCls = defaultClasses.find((c) => !usedClasses.has(c)) || defaultClasses[idx % 4];
      usedClasses.add(nextCls);
      const slot = PARTY_DEFAULTS.find((s) => s.claseId === nextCls) || PARTY_DEFAULTS[idx % 4];
      const gen = slot.genero;
      const col = colores[idx % colores.length];
      heroesCfg.push({
        id: `h_${idx + 1}`,
        mobileId: null,
        nombre: gen === 'f' ? slot.nombreF : slot.nombreM,
        claseId: nextCls,
        genero: gen,
        colorHex: col.hex,
        colorOscuro: col.oscuro
      });
    }

    if (heroesCfg.length === 0) {
      alert('Conecta al menos 1 móvil o elige "Completar a 4 Héroes" para empezar.');
      return;
    }

    if (sala) sala.bloquearSala(true);
    lanzarPartida(selectedAdventureId, heroesCfg, {});
  }

  function lanzarPartida(aventuraId, heroesCfg, opts) {
    engine.iniciarAventura(aventuraId, heroesCfg, opts);
    renderer.modoApuntado = null;

    $('lobbyScreen').classList.add('hidden');
    $('gameScreen').classList.remove('hidden');
    $('hudAdventureBadge').classList.remove('hidden');
    $('hudAdventureBadge').textContent = `${engine.aventura.icono} ${engine.aventura.titulo}`;
    $('hudPhaseBadge').classList.remove('hidden');
    $('btnBackLobby').classList.remove('hidden');
    $('btnSaveNow').classList.remove('hidden');
    $('btnShop').classList.remove('hidden');
    $('modalEnd').classList.add('hidden');

    renderer.resize();
    renderer.start();
    syncAll();
    programarTurnoEnemigoSiToca();
  }

  // ==========================================================================
  // SINCRONIZACIÓN DE INTERFAZ Y MÓVILES
  // ==========================================================================
  function syncAll() {
    renderer.recomputeTacticalOverlays();
    renderPhaseBadge();
    renderInitiativeBar();
    renderActivePanel();
    renderHintBanner();
    syncAllMobiles();
    checkEndModal();
  }

  function renderPhaseBadge() {
    const b = $('hudPhaseBadge');
    if (engine.fase === 'combate') {
      b.textContent = `⚔️ Combate · Ronda ${engine.ronda}`;
      b.className = 'meta-chip combat';
    } else if (engine.fase === 'exploracion') {
      b.textContent = `🧭 Exploración · Ronda ${engine.ronda}`;
      b.className = 'meta-chip emerald';
    } else if (engine.fase === 'victoria') {
      b.textContent = '🏆 Victoria';
      b.className = 'meta-chip amber';
    } else {
      b.textContent = '💀 Derrota';
      b.className = 'meta-chip combat';
    }
  }

  function renderInitiativeBar() {
    const strip = $('initiativeStrip');
    $('initModeTitle').textContent = engine.fase === 'combate' ? 'INICIATIVA' : 'EXPLORACIÓN';
    $('initRoundNum').textContent = `Ronda ${engine.ronda}`;

    const active = engine.getEntidadActiva();
    strip.innerHTML = engine.ordenAccion.map((entry) => {
      const ent = engine.getEntidadPorId(entry.id);
      if (!ent) return '';
      const isAct = active && active.id === ent.id;
      const isEnemy = ent.bando === 'enemigo';
      const downed = isEnemy ? !ent.vivo : ent.pg <= 0;
      const ratio = Math.max(0, Math.min(100, Math.round((ent.pg / Math.max(1, ent.pgMax)) * 100)));
      const barCol = isEnemy ? '#ef4444' : ent.colorHex;
      const initTxt = entry.iniciativa !== null && entry.iniciativa !== undefined ? entry.iniciativa : '🧭';

      return `
        <div class="init-card ${isEnemy ? 'enemy' : ''} ${isAct ? 'active' : ''} ${downed ? 'downed' : ''}" data-init-id="${esc(ent.id)}" title="${esc(ent.nombre)} (${ent.pg}/${ent.pgMax} PG)">
          <canvas class="init-portrait" data-port-id="${esc(ent.id)}" width="76" height="76"></canvas>
          <div class="init-info">
            <div class="init-name-row">
              <span class="init-name">${esc(ent.nombre)}</span>
              <span class="init-val">${initTxt}</span>
            </div>
            <div class="init-hp-bar"><div class="init-hp-fill" style="width:${ratio}%;background:${barCol}"></div></div>
            <div class="init-hp-txt">${ent.pg}/${ent.pgMax} PG ${isAct ? '· ★ ACTIVO' : ''}</div>
          </div>
        </div>
      `;
    }).join('');

    // Dibujar retratos pixel-art en cada tarjeta de la barra de iniciativa
    strip.querySelectorAll('canvas[data-port-id]').forEach((cv) => {
      const ent = engine.getEntidadPorId(cv.dataset.portId);
      if (ent) PA.drawPortrait(cv, ent, 0);
    });

    // En modo Exploración, tocar un héroe en la barra superior permite activar su turno al instante
    if (engine.fase === 'exploracion') {
      strip.querySelectorAll('[data-init-id]').forEach((el) => {
        el.addEventListener('click', () => {
          if (engine.seleccionarHeroeExploracion(el.dataset.initId)) {
            renderer.modoApuntado = null;
            syncAll();
          }
        });
      });
    }
  }

  function renderActivePanel() {
    const ent = engine.getEntidadActiva();
    if (!ent) return;

    PA.drawPortrait($('activePortrait'), ent, 0);
    $('activeName').textContent = ent.nombre;

    const ratio = Math.max(0, Math.min(100, Math.round((ent.pg / Math.max(1, ent.pgMax)) * 100)));
    $('activeHpFill').style.width = `${ratio}%`;
    $('activeHpFill').style.background = ent.bando === 'enemigo' ? '#ef4444' : ent.colorHex;
    $('activeHpText').textContent = `${ent.pg}/${ent.pgMax}`;

    const resBox = $('activeResources');
    const qaBox = $('boardQuickActions');
    const btnEnd = $('btnEndTurn');

    if (ent.bando === 'enemigo') {
      $('activeSub').textContent = `${ent.rasgoNombre || 'Enemigo'} · CA ${ent.ca} · Vel ${ent.velocidad}`;
      resBox.innerHTML = `<span class="res-pill">🤖 Actuando enemigo...</span>`;
      qaBox.innerHTML = '';
      btnEnd.disabled = true;
      return;
    }

    btnEnd.disabled = false;
    const cls = D.getClase(ent.claseId);
    const st = engine.getHeroStats(ent);
    const ctx = engine.getAccionesContextuales(ent.id);

    const clsNom = D.getNombreClase ? D.getNombreClase(ent.claseId, ent.genero) : cls.nombre;
    $('activeSub').textContent = `${clsNom} Nv.${ent.nivel} · CA ${st.ca} · BC +${st.bc} · ${ent.po} PO`;
    resBox.innerHTML = `
      <span class="res-pill ${ent.movRestante > 0 ? 'ok' : 'used'}">👣 Mov: ${ent.movRestante}/${st.velocidad}</span>
      <span class="res-pill ${ent.accionesRestantes > 0 ? 'ok' : 'used'}">⚔️ Acción: ${ent.accionesRestantes}</span>
      <span class="res-pill ${!ent.accionAdicionalUsada ? 'ok' : 'used'}">⚡ Adic: ${ent.accionAdicionalUsada ? 0 : 1}</span>
      ${ent.ataquesEnAccion > 0 ? `<span class="res-pill ok">⚔️ +${ent.ataquesEnAccion} Ataque</span>` : ''}
    `;

    // Botones rápidos de respaldo en pizarra (el móvil tiene la ficha completa)
    const arma = D.getEquipo(ent.armaId);
    const armaDist = ent.armaDistanciaId ? D.getEquipo(ent.armaDistanciaId) : (arma && arma.alcanceArrojadiza ? arma : null);
    const canAct = ent.accionesRestantes > 0 || ent.ataquesEnAccion > 0;
    const m = renderer.modoApuntado;

    const btns = [];
    btns.push(`<button type="button" class="qa-btn ${m?.tipo === 'ataque' ? 'active' : ''}" data-qa="ataque" ${canAct ? '' : 'disabled'}>⚔️ ${esc(arma?.nombre || 'Atacar')}</button>`);
    if (armaDist) {
      btns.push(`<button type="button" class="qa-btn ${m?.tipo === 'distancia' ? 'active' : ''}" data-qa="distancia" ${canAct ? '' : 'disabled'}>🏹 ${esc(armaDist.nombre)}</button>`);
    }
    if (ent.armaSecundariaId) {
      btns.push(`<button type="button" class="qa-btn ${m?.tipo === 'secundaria' ? 'active' : ''}" data-qa="secundaria" ${!ent.accionAdicionalUsada ? '' : 'disabled'}>🗡️ 2ª Arma (Adic.)</button>`);
    }
    if (cls.lanzador) {
      const trucoId = ent.trucos[0];
      const truco = trucoId ? D.getConjuro(trucoId) : null;
      if (truco) {
        btns.push(`<button type="button" class="qa-btn magic ${m?.spellId === truco.id ? 'active' : ''}" data-qa="spell:${truco.id}" ${ent.accionesRestantes > 0 ? '' : 'disabled'}>${truco.icono} ${esc(truco.nombre)}</button>`);
      }
      const curaId = cls.id === 'clerigo' ? 'curar_heridas' : 'proyectil_magico';
      const sp1 = D.getConjuro(curaId);
      const slots1 = (st.espaciosMax[1] || 0) - (ent.espaciosUsados[1] || 0);
      if (sp1) {
        btns.push(`<button type="button" class="qa-btn magic ${m?.spellId === sp1.id ? 'active' : ''}" data-qa="spell:${sp1.id}" ${ent.accionesRestantes > 0 && slots1 > 0 ? '' : 'disabled'}>${sp1.icono} ${esc(sp1.nombre)} (${slots1})</button>`);
      }
    }
    btns.push(`<button type="button" class="qa-btn" data-qa="correr" ${ent.accionesRestantes > 0 ? '' : 'disabled'}>🏃 Correr (+${st.velocidad})</button>`);
    btns.push(`<button type="button" class="qa-btn" data-qa="destrabarse" ${ent.accionesRestantes > 0 ? '' : 'disabled'}>💨 Destrabarse</button>`);

    // Acciones contextuales de exploración (puertas adyacentes, trampas, tesoros)
    for (const p of (ctx.puertasAdyacentes || [])) {
      if (p.desbloqueada) {
        const verb = p.abierta ? 'Cerrar' : 'Abrir';
        btns.push(`<button type="button" class="qa-btn explore" data-qa="puerta:${p.id}:${p.abierta ? 'cerrar' : 'abrir'}" ${!ent.puertaGratisUsada ? '' : 'disabled'}>🚪 ${verb} puerta</button>`);
      } else {
        if (ctx.tieneHerramientas) {
          btns.push(`<button type="button" class="qa-btn explore" data-qa="puerta:${p.id}:forzar" ${ent.accionesRestantes > 0 ? '' : 'disabled'}>🗝️ Forzar (CD ${p.cd})</button>`);
        }
        btns.push(`<button type="button" class="qa-btn explore" data-qa="puerta:${p.id}:derribar" ${ent.accionesRestantes > 0 ? '' : 'disabled'}>💥 Derribar (CD ${p.cd + 2})</button>`);
      }
    }
    for (const tr of (ctx.trampasAdyacentes || [])) {
      if (ctx.tieneHerramientas) {
        btns.push(`<button type="button" class="qa-btn explore" data-qa="desactivar:${tr.id}" ${ent.accionesRestantes > 0 ? '' : 'disabled'}>🛠️ Desactivar ${esc(tr.nombre)}</button>`);
      }
    }
    if (ctx.puedeBuscarTesoro) {
      btns.push(`<button type="button" class="qa-btn explore" data-qa="tesoro">💎 Tesoro${ctx.tieneCofreEnSala ? ' (+4)' : ''}</button>`);
    }
    if (engine.fase === 'exploracion') {
      btns.push(`<button type="button" class="qa-btn explore" data-qa="buscar_trampas" ${ent.accionesRestantes > 0 ? '' : 'disabled'}>⚠️ Buscar Trampas</button>`);
      btns.push(`<button type="button" class="qa-btn explore" data-qa="buscar_secretas" ${ent.accionesRestantes > 0 ? '' : 'disabled'}>🔎 Puerta Secreta</button>`);
    }

    qaBox.innerHTML = btns.join('');
    qaBox.querySelectorAll('[data-qa]').forEach((b) => {
      b.addEventListener('click', () => ejecutarQuickAction(ent, b.dataset.qa));
    });
  }

  function ejecutarQuickAction(hero, code) {
    if (code === 'ataque') {
      const arma = D.getEquipo(hero.armaId);
      activarApuntado({ tipo: 'ataque', alcance: arma?.alcance || 1, label: `Elige un enemigo adyacente para atacar con ${arma?.nombre}` });
    } else if (code === 'distancia') {
      const arma = hero.armaDistanciaId ? D.getEquipo(hero.armaDistanciaId) : D.getEquipo(hero.armaId);
      activarApuntado({ tipo: 'distancia', alcance: arma?.alcanceArrojadiza || arma?.alcance || 6, label: `Elige un objetivo a distancia (${arma?.nombre})` });
    } else if (code === 'secundaria') {
      activarApuntado({ tipo: 'secundaria', alcance: 1, label: 'Elige un enemigo adyacente para tu ataque con 2ª arma' });
    } else if (code.startsWith('spell:')) {
      iniciarApuntadoConjuro(hero, code.slice(6));
    } else if (code === 'correr') {
      engine.accionCorrer(hero.id, false);
      syncAll();
    } else if (code === 'destrabarse') {
      engine.accionDestrabarse(hero.id, false);
      syncAll();
    } else if (code.startsWith('puerta:')) {
      const [, doorId, acc] = code.split(':');
      engine.interactuarPuerta(hero.id, doorId, acc);
      syncAll();
      programarTurnoEnemigoSiToca();
    } else if (code.startsWith('desactivar:')) {
      engine.desactivarTrampa(hero.id, code.slice(11));
      syncAll();
    } else if (code === 'tesoro') {
      engine.buscarTesoro(hero.id);
      syncAll();
      programarTurnoEnemigoSiToca();
    } else if (code === 'buscar_trampas') {
      engine.buscarTrampas(hero.id);
      syncAll();
    } else if (code === 'buscar_secretas') {
      engine.buscarPuertasSecretas(hero.id);
      syncAll();
    }
  }

  function iniciarApuntadoConjuro(hero, spellId, invIdx) {
    const sp = D.getConjuro(spellId);
    if (!sp) return;
    // Conjuros sobre uno mismo o grupo sin necesidad de elegir casilla
    if (sp.objetivo === 'propio' || sp.objetivo === 'grupo_aliado') {
      const res = engine.lanzarConjuro(hero.id, spellId, { x: hero.x, y: hero.y, entityId: hero.id }, { desdePergamino: invIdx !== undefined });
      if (res.ok && invIdx !== undefined) engine.consumeItem(hero, invIdx);
      if (!res.ok) engine.addLog(`⚠️ ${res.motivo}`, 'info');
      renderer.modoApuntado = null;
      syncAll();
      return;
    }
    activarApuntado({
      tipo: 'conjuro',
      spellId,
      invIdx,
      alcance: sp.alcance || 1,
      area: sp.area || null,
      label: `${sp.icono} ${sp.nombre}: toca el objetivo o casilla en la pizarra (alcance ${sp.alcance || 1} cas.)`
    });
  }

  function activarApuntado(cfg) {
    renderer.modoApuntado = cfg;
    syncAll();
  }

  function renderHintBanner() {
    const banner = $('phaseBanner');
    const cancelBtn = $('btnCancelTarget');
    const active = engine.getEntidadActiva();
    if (renderer.modoApuntado) {
      banner.textContent = `🎯 ${renderer.modoApuntado.label}`;
      cancelBtn.classList.remove('hidden');
      return;
    }
    cancelBtn.classList.add('hidden');
    if (!active) return;
    if (active.bando === 'enemigo') {
      banner.textContent = `👹 Turno de ${active.nombre}...`;
    } else if (engine.fase === 'combate') {
      banner.textContent = `⚔️ Turno de ${active.nombre}: toca una casilla azul para moverte, un enemigo para atacar o usa tu móvil.`;
    } else {
      banner.textContent = `🧭 Exploración (${active.nombre}): muévete, abre puertas o selecciona otro héroe arriba.`;
    }
  }

  function renderLastRoll(roll) {
    if (!roll) return;
    $('diceTotal').textContent = String(roll.total);
    $('diceLabel').textContent = roll.label;
    $('diceDetail').textContent = roll.detail;
    $('diceBadge').textContent = roll.badge || 'D20';
  }

  function renderLog() {
    const box = $('eventLog');
    box.innerHTML = engine.log.map((l) => `
      <div class="log-entry ${esc(l.tipo)}">${esc(l.texto)}</div>
    `).join('');
  }

  // ==========================================================================
  // INTERACCIÓN EN EL CANVAS DE LA PIZARRA
  // ==========================================================================
  canvas.addEventListener('mousemove', (ev) => {
    renderer.hoverTile = renderer.pixelToTile(ev.clientX, ev.clientY);
  });
  canvas.addEventListener('mouseleave', () => {
    renderer.hoverTile = null;
  });

  canvas.addEventListener('click', (ev) => {
    const tile = renderer.pixelToTile(ev.clientX, ev.clientY);
    if (!tile) return;
    const active = engine.getEntidadActiva();
    if (!active || active.bando !== 'heroe' || active.pg <= 0) return;

    // 1. Si estamos en modo apuntado (ataque o conjuro seleccionado en móvil o pizarra)
    if (renderer.modoApuntado) {
      const m = renderer.modoApuntado;
      const entAt = Geo.getEntityAt(engine, tile.x, tile.y);
      let res = { ok: false, motivo: 'Objetivo no válido.' };

      if (m.tipo === 'ataque' || m.tipo === 'distancia' || m.tipo === 'secundaria') {
        if (entAt && entAt.bando === 'enemigo') {
          res = engine.atacarConArma(active.id, entAt.id, m.tipo === 'ataque' ? 'principal' : m.tipo);
        }
      } else if (m.tipo === 'conjuro') {
        res = engine.lanzarConjuro(active.id, m.spellId, { x: tile.x, y: tile.y, entityId: entAt?.id }, { desdePergamino: m.invIdx !== undefined });
        if (res.ok && m.invIdx !== undefined) engine.consumeItem(active, m.invIdx);
      }

      if (!res.ok) {
        engine.addLog(`⚠️ ${res.motivo}`, 'info');
      } else {
        renderer.modoApuntado = null;
      }
      syncAll();
      programarTurnoEnemigoSiToca();
      return;
    }

    // 2. Sin modo apuntado: toque inteligente en la pizarra
    // 2a. ¿Tocar una puerta adyacente?
    const door = Geo.getDoorAt(engine, tile.x, tile.y);
    if (door && door.descubierta && Geo.tileDist(active.x, active.y, door.x, door.y, false) <= 1) {
      if (door.desbloqueada) {
        const res = engine.interactuarPuerta(active.id, door.id, door.abierta ? 'cerrar' : 'abrir');
        if (!res.ok) engine.addLog(`⚠️ ${res.motivo}`, 'info');
        syncAll();
        programarTurnoEnemigoSiToca();
        return;
      } else {
        engine.addLog(`🔒 Puerta cerrada con llave (CD ${door.cd}). Usa «Forzar cerradura» o «Derribar» desde el móvil o panel.`, 'info');
        return;
      }
    }

    // 2b. ¿Tocar un enemigo visible directamente? Atacar con arma principal o a distancia
    const entAt = Geo.getEntityAt(engine, tile.x, tile.y);
    if (entAt && entAt.bando === 'enemigo') {
      const dist = Geo.entityDist(active, entAt, true);
      const modo = dist > 1 && (active.armaDistanciaId || D.getEquipo(active.armaId)?.alcanceArrojadiza) ? 'distancia' : 'principal';
      const res = engine.atacarConArma(active.id, entAt.id, modo);
      if (!res.ok) engine.addLog(`⚠️ ${res.motivo}`, 'info');
      syncAll();
      programarTurnoEnemigoSiToca();
      return;
    }

    // 2c. ¿Tocar a otro héroe en modo Exploración para cambiar el control?
    if (entAt && entAt.bando === 'heroe' && engine.fase === 'exploracion' && entAt.id !== active.id) {
      engine.seleccionarHeroeExploracion(entAt.id);
      syncAll();
      return;
    }

    // 2d. ¿Tocar una trampa revelada adyacente para saltarla?
    const trap = Geo.getTrapAt(engine, tile.x, tile.y);
    if (trap && trap.revelada && Geo.tileDist(active.x, active.y, trap.x, trap.y, false) === 1) {
      const res = engine.saltarTrampa(active.id, tile.x, tile.y);
      if (!res.ok) engine.addLog(`⚠️ ${res.motivo}`, 'info');
      syncAll();
      return;
    }

    // 2e. Moverse a la casilla iluminada
    const res = engine.moverHeroe(active.id, tile.x, tile.y);
    if (!res.ok && res.motivo) {
      // No ensuciar log al hacer clic en muros
      if (Geo.isTileRevealed(engine, tile.x, tile.y) && !Geo.isSolidWall(engine, tile.x, tile.y)) {
        engine.addLog(`⚠️ ${res.motivo}`, 'info');
      }
    }
    syncAll();
  });

  // ==========================================================================
  // TURNO AUTOMÁTICO DE ENEMIGOS
  // ==========================================================================
  function programarTurnoEnemigoSiToca() {
    clearTimeout(enemyTurnTimer);
    if (engine.fase !== 'combate') return;
    const active = engine.getEntidadActiva();
    if (!active || active.bando !== 'enemigo') return;

    enemyTurnTimer = setTimeout(() => {
      if (engine.fase !== 'combate') return;
      const cur = engine.getEntidadActiva();
      if (!cur || cur.bando !== 'enemigo') return;
      engine.ejecutarTurnoEnemigo(cur.id);
      syncAll();
      enemyTurnTimer = setTimeout(() => {
        if (engine.fase !== 'combate') return;
        engine.pasarTurno();
        syncAll();
        programarTurnoEnemigoSiToca();
      }, 650);
    }, 650);
  }

  // ==========================================================================
  // COMUNICACIÓN CON MÓVILES (SALA MÓVIL)
  // ==========================================================================
  function buildMobilePayload(hero) {
    const active = engine.getEntidadActiva();
    const isMyTurn = Boolean(active && active.id === hero.id && hero.pg > 0 && (engine.fase === 'combate' || engine.fase === 'exploracion'));
    const st = engine.getHeroStats(hero);
    const ctx = engine.getAccionesContextuales(hero.id);

    // Enemigos visibles en rango para poder atacar también directamente desde el móvil
    const enemigosVisibles = engine.enemigos
      .filter((e) => e.vivo && e.revelado)
      .map((e) => ({
        id: e.id,
        nombre: e.nombre,
        pg: e.pg,
        pgMax: e.pgMax,
        ca: e.ca,
        dist: Geo.entityDist(hero, e, true),
        los: Geo.computeEntityLoS(engine, hero, e)
      }));

    return {
      tipo: 'mazmorra_sheet',
      fase: engine.fase,
      ronda: engine.ronda,
      aventuraTitulo: engine.aventura?.titulo || '',
      isMyTurn,
      activeName: active?.nombre || '',
      targeting: isMyTurn && renderer.modoApuntado ? renderer.modoApuntado.label : null,
      hero: {
        id: hero.id,
        nombre: hero.nombre,
        claseId: hero.claseId,
        genero: hero.genero === 'f' ? 'f' : 'm',
        colorHex: hero.colorHex,
        colorOscuro: hero.colorOscuro,
        nivel: hero.nivel,
        px: hero.px,
        po: hero.po,
        pg: hero.pg,
        pgMax: hero.pgMax,
        atributos: hero.atributos,
        estiloCombate: hero.estiloCombate,
        armaId: hero.armaId,
        armaSecundariaId: hero.armaSecundariaId,
        armaDistanciaId: hero.armaDistanciaId,
        armaduraId: hero.armaduraId,
        escudoId: hero.escudoId,
        accesorioId: hero.accesorioId,
        inventario: hero.inventario,
        trucos: hero.trucos,
        espaciosUsados: hero.espaciosUsados,
        habilidadesUsadas: hero.habilidadesUsadas,
        estados: hero.estados,
        concentracion: hero.concentracion,
        antorchaTurnos: hero.antorchaTurnos,
        mejoraNivel4Pendiente: hero.mejoraNivel4Pendiente,
        movRestante: hero.movRestante,
        accionesRestantes: hero.accionesRestantes,
        ataquesEnAccion: hero.ataquesEnAccion,
        accionAdicionalUsada: hero.accionAdicionalUsada,
        puertaGratisUsada: hero.puertaGratisUsada
      },
      stats: st,
      ctx,
      enemigosVisibles,
      lastLog: engine.log.slice(0, 4).map((l) => l.texto)
    };
  }

  function syncAllMobiles() {
    if (!sala) return;
    for (const h of engine.heroes) {
      if (!h.mobileId) continue;
      sala.enviarVistaPrivada(h.mobileId, buildMobilePayload(h)).catch(() => {});
    }
  }

  function manejarAccionMovil(jugador, accion) {
    if (!accion || !accion.cmd) return;

    // 1. Configuración de personaje en el lobby
    if (accion.cmd === 'lobby_config' && engine.fase === 'lobby') {
      const prev = mobileCharConfigs.get(jugador.id) || {};
      mobileCharConfigs.set(jugador.id, { ...prev, ...accion.config });
      enviarVistaLobbyAMovil(jugador.id);
      return;
    }

    // 2. Acciones en partida
    const hero = engine.heroes.find((h) => h.mobileId === jugador.id);
    if (!hero) return;

    if (accion.cmd === 'equipar') {
      engine.equiparObjeto(hero.id, accion.invIdx);
      syncAll();
      return;
    }
    if (accion.cmd === 'mejora_nv4') {
      engine.aplicarMejoraNivel4(hero.id, accion.attr1, accion.attr2);
      syncAll();
      return;
    }

    // En exploración, si un jugador pulsa una acción desde su móvil, le cedemos el foco automáticamente
    if (engine.fase === 'exploracion' && engine.getEntidadActiva()?.id !== hero.id) {
      engine.seleccionarHeroeExploracion(hero.id);
    }

    if (engine.getEntidadActiva()?.id !== hero.id) return;

    switch (accion.cmd) {
      case 'cancel_target':
        renderer.modoApuntado = null;
        break;
      case 'start_attack':
        ejecutarQuickAction(hero, accion.modo === 'distancia' ? 'distancia' : (accion.modo === 'secundaria' ? 'secundaria' : 'ataque'));
        return;
      case 'attack_target':
        engine.atacarConArma(hero.id, accion.targetId, accion.modo || 'principal');
        renderer.modoApuntado = null;
        break;
      case 'cast_spell':
        iniciarApuntadoConjuro(hero, accion.spellId, accion.invIdx);
        return;
      case 'ability':
        engine.usarHabilidadClase(hero.id, accion.habId);
        break;
      case 'correr':
        engine.accionCorrer(hero.id, Boolean(accion.adicional));
        break;
      case 'destrabarse':
        engine.accionDestrabarse(hero.id, Boolean(accion.adicional));
        break;
      case 'use_item':
        engine.usarConsumible(hero.id, accion.invIdx, accion.targetId);
        break;
      case 'door':
        engine.interactuarPuerta(hero.id, accion.doorId, accion.accion);
        break;
      case 'disarm_trap':
        engine.desactivarTrampa(hero.id, accion.trapId);
        break;
      case 'search_traps':
        engine.buscarTrampas(hero.id);
        break;
      case 'search_secret':
        engine.buscarPuertasSecretas(hero.id);
        break;
      case 'search_treasure':
        engine.buscarTesoro(hero.id);
        break;
      case 'end_turn':
        renderer.modoApuntado = null;
        engine.pasarTurno();
        break;
    }

    syncAll();
    programarTurnoEnemigoSiToca();
  }

  // ==========================================================================
  // TIENDA Y MODAL DE FIN DE AVENTURA
  // ==========================================================================
  function openShop() {
    if (engine.heroes.length === 0) return;
    if (!shopHeroId || !engine.heroes.some((h) => h.id === shopHeroId)) {
      shopHeroId = engine.heroes[0].id;
    }
    renderShop();
    $('modalShop').classList.remove('hidden');
  }

  function renderShop() {
    const tabs = $('shopHeroTabs');
    tabs.innerHTML = engine.heroes.map((h) => `
      <button type="button" class="hud-btn ${h.id === shopHeroId ? 'amber' : ''}" data-shop-hero="${esc(h.id)}">
        ${esc(h.nombre)} · 🪙 ${h.po} PO
      </button>
    `).join('');
    tabs.querySelectorAll('[data-shop-hero]').forEach((b) => {
      b.addEventListener('click', () => { shopHeroId = b.dataset.shopHero; renderShop(); });
    });

    const curHero = engine.getEntidadPorId(shopHeroId);
    const items = D.listarEquipo().filter((it) => it.enTienda !== false && it.precio > 0);
    $('shopGrid').innerHTML = items.map((it) => {
      const canBuy = curHero && curHero.po >= it.precio;
      return `
        <div class="shop-item">
          <div class="shop-item-head">
            <span>${it.icono || '🎒'} ${esc(it.nombre)}</span>
            <span class="shop-price">${it.precio} PO</span>
          </div>
          <p class="shop-desc">${esc(it.desc)}</p>
          <button type="button" class="hud-btn amber" data-buy-id="${esc(it.id)}" ${canBuy ? '' : 'disabled'}>Comprar</button>
        </div>
      `;
    }).join('');

    $('shopGrid').querySelectorAll('[data-buy-id]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = engine.comprarEnTienda(shopHeroId, b.dataset.buyId);
        if (res.ok) { renderShop(); syncAll(); }
      });
    });
  }

  function checkEndModal() {
    if (engine.fase !== 'victoria' && engine.fase !== 'derrota') return;
    const modal = $('modalEnd');
    if (!modal.classList.contains('hidden')) return;
    const win = engine.fase === 'victoria';
    $('endIcon').textContent = win ? '🏆' : '💀';
    $('endTitle').textContent = win ? '¡AVENTURA COMPLETADA!' : 'GRUPO DERROTADO';
    $('endSubtitle').textContent = win
      ? `Habéis superado «${engine.aventura.titulo}». El progreso, nivel, oro y equipo han sido guardados automáticamente.`
      : 'Todos los héroes han caído. Podéis reintentar o volver al selector de aventuras.';

    $('endSummary').innerHTML = engine.heroes.map((h) => `
      <div class="end-hero-row">
        <strong>${esc(h.nombre)} (${D.getClase(h.claseId)?.nombre} Nv.${h.nivel})</strong>
        <span>⭐ ${h.px} PX · 🪙 ${h.po} PO · ❤️ ${h.pg}/${h.pgMax}</span>
      </div>
    `).join('');

    modal.classList.remove('hidden');
  }

  // ==========================================================================
  // MÓVILES SIMULADOS
  // ==========================================================================
  function updateSimBadge() {
    const count = $('simGrid').children.length;
    const badge = $('simCountBadge');
    badge.textContent = String(count);
    badge.classList.toggle('hidden', count === 0);
  }

  function abrirMovilSimulado(url) {
    const targetUrl = url || (sala ? sala.urlMando : '');
    if (!targetUrl) return;
    simCount++;
    $('simDrawer').classList.remove('hidden');
    const grid = $('simGrid');
    const box = document.createElement('div');
    box.className = 'sim-frame';
    box.innerHTML = `
      <div class="sim-bar">
        <span>📱 Móvil #${simCount}</span>
        <button type="button" class="hud-btn" style="padding:2px 7px;font-size:0.72rem;" data-rm-sim>Cerrar</button>
      </div>
      <iframe src="${esc(targetUrl)}" title="Móvil simulado ${simCount}"></iframe>
    `;
    box.querySelector('[data-rm-sim]').addEventListener('click', () => {
      box.remove();
      updateSimBadge();
      if (grid.children.length === 0) $('simDrawer').classList.add('hidden');
    });
    grid.appendChild(box);
    updateSimBadge();
  }

  // ==========================================================================
  // EVENTOS DE BOTONES DEL HUD Y LOBBY
  // ==========================================================================
  $('btnQuickSolo').addEventListener('click', () => {
    const connected = sala ? sala.getJugadores() : [];
    $('selPartySize').value = '4';
    empezarDesdeLobby(connected);
  });

  $('btnToggleLoS').addEventListener('click', () => {
    renderer.mostrarLdV = !renderer.mostrarLdV;
    $('btnToggleLoS').textContent = `👁️ LdV: ${renderer.mostrarLdV ? 'ON' : 'OFF'}`;
    $('btnToggleLoS').classList.toggle('active-toggle', renderer.mostrarLdV);
  });

  $('btnToggleDiag').addEventListener('click', () => {
    engine.reglasActivas.permitirDiagonales = !engine.reglasActivas.permitirDiagonales;
    $('btnToggleDiag').textContent = engine.reglasActivas.permitirDiagonales ? '📐 Diagonales' : '📐 Ortogonal';
    $('btnToggleDiag').classList.toggle('active-toggle', engine.reglasActivas.permitirDiagonales);
    syncAll();
  });

  $('btnEndTurn').addEventListener('click', () => {
    renderer.modoApuntado = null;
    engine.pasarTurno();
    syncAll();
    programarTurnoEnemigoSiToca();
  });

  $('btnCancelTarget').addEventListener('click', () => {
    renderer.modoApuntado = null;
    syncAll();
  });

  $('btnSaveNow').addEventListener('click', () => {
    const saved = engine.guardarProgreso();
    if (saved) engine.addLog('💾 Progreso de campaña guardado en este navegador.', 'sistema');
  });

  $('btnShop').addEventListener('click', openShop);
  $('btnCloseShop').addEventListener('click', () => $('modalShop').classList.add('hidden'));
  $('btnEndShop').addEventListener('click', () => { $('modalEnd').classList.add('hidden'); openShop(); });
  $('btnEndExport').addEventListener('click', () => {
    const saved = engine.guardarProgreso();
    if (saved) descargarJSON(saved);
  });
  $('btnEndLobby').addEventListener('click', () => {
    // Mantener héroes guardados para la siguiente aventura
    loadedSave = engine.guardarProgreso();
    mostrarLobby();
  });

  $('btnBackLobby').addEventListener('click', () => {
    engine.guardarProgreso();
    mostrarLobby();
  });

  $('btnGuide').addEventListener('click', () => $('modalGuide').classList.remove('hidden'));
  $('btnCloseGuide').addEventListener('click', () => $('modalGuide').classList.add('hidden'));

  $('btnSound').addEventListener('click', () => {
    audio.muted = !audio.muted;
    $('btnSound').textContent = audio.muted ? '🔇' : '🔊';
  });

  $('btnToggleSim').addEventListener('click', () => {
    const dr = $('simDrawer');
    if (dr.classList.contains('hidden')) {
      dr.classList.remove('hidden');
      if ($('simGrid').children.length === 0) abrirMovilSimulado();
    } else {
      dr.classList.add('hidden');
    }
  });
  $('btnAddSimLobby').addEventListener('click', () => abrirMovilSimulado());
  $('btnAddSimDrawer').addEventListener('click', () => abrirMovilSimulado());
  $('btnCloseSimDrawer').addEventListener('click', () => $('simDrawer').classList.add('hidden'));

  $('btnRoomHttps').addEventListener('click', () => crearSala('firebase'));
  $('btnRoomLocal').addEventListener('click', () => crearSala('local'));

  $('btnImportSave').addEventListener('click', () => $('inpImportSave').click());
  $('inpImportSave').addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      Save.importarJSON(txt);
      renderSavesList();
    } catch (err) {
      alert('Error al importar guardado: ' + err.message);
    }
    ev.target.value = '';
  });

  $('btnFullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  window.addEventListener('resize', () => {
    if (engine.screen) renderer.resize();
  });

  // Arranque inicial: si estamos en localhost/file, usamos modo 'local' para pruebas rápidas si se pide, o el transporte por defecto de Sala Móvil
  renderAdventureSelector();
  renderPartyGenderBar();
  renderSavesList();
  crearSala();
})(typeof window !== 'undefined' ? window : globalThis);
