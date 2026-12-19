/**
 * arrakis_dune/js/mando.js
 * Controlador del mando móvil privado de Arrakis: Colonos de Dune.
 * Cada alumno ve únicamente sus propios recursos y cartas de Intriga en su teléfono,
 * selecciona la construcción a realizar (y luego la coloca en la pizarra digital),
 * comercia con la Cofradía u otras Casas y descarta en secreto durante las tormentas.
 */
(function () {
  'use strict';

  const C = window.DuneConst;
  const $ = (id) => document.getElementById(id);

  const AVATARES = ['🦅', '🦂', '🌊', '🦁', '🏜️', '⚔️', '🪐', '🦊', '🦉', '🐉', '🛡️', '🎯'];
  const NAME_KEY = 'arrakis_movil_nombre';
  const AVATAR_KEY = 'arrakis_movil_avatar';
  const GENDER_KEY = 'arrakis_movil_genero';

  let mando = null;
  let avatarElegido = AVATARES[0];
  let generoElegido = 'm';
  let privacidadActiva = false;
  let lastState = null;

  // Estado local del panel de comercio / descarte / elección de Intriga en el móvil
  let showTradePanel = false;
  let tradeTab = 'bank';
  let bankGive = 'especia';
  let bankGet = 'agua';
  let p2pTargetId = null;
  let p2pOffer = C.emptyHand();
  let p2pRequest = C.emptyHand();
  let discardSel = C.emptyHand();
  let intrigaPickerCard = null; // { uid, type, title }
  let intrigaPicked = [];

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function vibrar(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 14); } catch (_) {}
  }

  function mostrarAvisoAcceso(texto, esError) {
    const el = $('join-status');
    el.textContent = texto;
    el.className = 'status-banner' + (esError ? ' error' : '');
    el.classList.remove('hidden');
  }

  function actualizarHeaderConn(estado, detalle) {
    const dot = $('conn-dot');
    const lbl = $('conn-label');
    if (!dot || !lbl) return;
    dot.className = 'dot';
    if (estado === 'conectado' || estado === 'polling') {
      lbl.textContent = estado === 'polling' ? 'HTTPS activo' : 'En línea';
    } else if (estado === 'error' || estado === 'desconectado') {
      dot.classList.add('err');
      lbl.textContent = detalle || 'Sin conexión';
    } else {
      dot.classList.add('warn');
      lbl.textContent = 'Reconectando...';
    }
  }

  function togglePrivacidad(forzar) {
    privacidadActiva = typeof forzar === 'boolean' ? forzar : !privacidadActiva;
    $('privacy-shield').classList.toggle('hidden', !privacidadActiva);
    const btn = $('btn-privacy');
    btn.classList.toggle('active', privacidadActiva);
    btn.textContent = privacidadActiva ? '👁️ Mostrar' : '🙈 Ocultar';
  }

  async function enviarAccion(payload) {
    if (!mando) return;
    vibrar(18);
    try {
      await mando.enviarAccion(payload);
    } catch (err) {
      alert('No se pudo enviar la acción a la pizarra. Comprueba la Wi-Fi.');
    }
  }

  function formatHandSummary(map) {
    const parts = [];
    C.RESOURCE_IDS.forEach((rid) => {
      const q = map && map[rid] ? map[rid] : 0;
      if (q > 0) parts.push(`${q} ${C.RESOURCES[rid].emoji} ${C.RESOURCES[rid].short}`);
    });
    return parts.join(' · ') || 'Nada';
  }

  // ==================== RENDER PRINCIPAL DE LA VISTA ====================
  function renderVista(vista) {
    if (!vista || typeof vista !== 'object') return;
    const root = $('game-view');

    if (vista.tipo !== 'dune_state') {
      root.innerHTML = `
        <div class="wait-box">
          <div class="w-ico">${esc(vista.icono || '🏜️')}</div>
          <h2>${esc(vista.titulo || 'Conectado a Arrakis')}</h2>
          <p>${esc(vista.subtitulo || 'Mira la pizarra digital. En cuanto empiece la partida verás aquí tus cartas secretas.')}</p>
        </div>
      `;
      return;
    }

    lastState = vista;

    // Actualizar cabecera con color, retrato/escudo Dune 2000 y título de Comandante de la Casa
    if (vista.house) {
      const crest = C.getHousePortrait
        ? C.getHousePortrait(vista.house.key || 'atreides', vista.house.gender)
        : `./assets/houses/${vista.house.key || 'atreides'}.jpg`;
      const genSym = vista.house.gender === 'f' ? '♀' : '♂';
      const roleTxt = vista.house.leaderTitle ? `${genSym} ${vista.house.leaderTitle} ` : '';
      $('hdr-avatar').innerHTML = `<img src="${crest}" alt="${esc(vista.house.shortName)}" class="m-crest-img" />`;
      $('hdr-avatar').style.borderColor = vista.house.color;
      $('hdr-avatar').style.background = '#120a05';
      $('hdr-name').textContent = `${roleTxt}${vista.house.shortName} · ${vista.house.playerName || ''}`;
    }

    // Limpiar selecciones obsoletas si ya no estamos en MAIN / DISCARD
    if (vista.phase !== 'MAIN' || !vista.isMyTurn) {
      showTradePanel = false;
      intrigaPickerCard = null;
      intrigaPicked = [];
    }
    if (!vista.myDiscardRequired) {
      discardSel = C.emptyHand();
    }
    if (vista.otherHouses && vista.otherHouses.length > 0) {
      if (p2pTargetId === null || !vista.otherHouses.some((h) => h.id === p2pTargetId)) {
        p2pTargetId = vista.otherHouses[0].id;
      }
    }

    renderDuneState(vista);
  }

  function renderDuneState(st) {
    const root = $('game-view');
    const blocks = [];

    // 1. FIN DE PARTIDA
    if (st.phase === 'GAME_OVER' && st.victoryInfo) {
      const v = st.victoryInfo;
      const iWon = v.winnerId === st.myPlayerId;
      blocks.push(`
        <section class="m-card highlight" style="text-align:center;">
          <div style="font-size:2.6rem;">${iWon ? '👑' : '🏜️'}</div>
          <h2 style="font-size:1.1rem;color:#fde047;margin:4px 0;">${iWon ? '¡HAS CONQUISTADO ARRAKIS!' : `Victoria de ${esc(v.winnerName)}`}</h2>
          <p style="font-size:0.84rem;color:#d6c3a5;margin-bottom:10px;">Partida terminada en ${v.turnNumber} turnos.</p>
          <div class="stepper-list">
            ${v.ranking.map((r) => `
              <div class="stepper-row">
                <span>${esc(r.emblem)} <strong>${esc(r.name)}</strong></span>
                <strong style="color:#fde047;">${r.vp} PV</strong>
              </div>
            `).join('')}
          </div>
        </section>
      `);
    }

    // 2. CABECERA DE CASA, PUNTOS Y TURNO ACTUAL
    const secretTxt = st.mySecretVP > 0 ? ` (+${st.mySecretVP} oculto)` : '';
    const turnLabel = st.phase === 'GAME_OVER'
      ? '🏁 Fin'
      : (st.isMyTurn ? '⚡ TU TURNO' : `⏳ ${esc(st.activeHouseShort)}`);

    let phaseInstruction = '';
    if (st.phase === 'SETUP_SIETCH') {
      phaseInstruction = st.isMyTurn
        ? '⛺ Mira la PIZARRA DIGITAL y toca un nodo brillante para fundar tu Sietch inicial.'
        : `Esperando a que ${esc(st.activeHouseName)} coloque su Sietch en la pizarra.`;
    } else if (st.phase === 'SETUP_ROUTE') {
      phaseInstruction = st.isMyTurn
        ? '🛤️ Toca una arista adyacente en la PIZARRA DIGITAL para abrir tu Ruta inicial.'
        : `Esperando a que ${esc(st.activeHouseName)} abra su Ruta inicial.`;
    } else if (st.phase === 'PRE_ROLL') {
      phaseInstruction = st.isMyTurn
        ? '🎲 Lanza los dados 2d6 desde aquí (o juega antes un Guerrero Fedaykin).'
        : `Esperando tirada 2d6 de ${esc(st.activeHouseName)}.`;
    } else if (st.phase === 'DISCARD') {
      phaseInstruction = st.myDiscardRequired > 0
        ? `🌪️ ¡Tormenta de Coriolis (7)! Debes descartar ${st.myDiscardRequired} cartas en secreto.`
        : '🌪️ Tormenta de Coriolis (7): esperando descartes de otras Casas con >7 cartas.';
    } else if (st.phase === 'MOVE_WORM') {
      phaseInstruction = st.isMyTurn
        ? '🪱 Toca otro hexágono en la PIZARRA DIGITAL para mover a Shai-Hulud y bloquearlo.'
        : `🪱 ${esc(st.activeHouseName)} está moviendo a Shai-Hulud en la pizarra.`;
    } else if (st.phase === 'STEAL') {
      phaseInstruction = st.isMyTurn
        ? '🗡️ Elige debajo a qué Casa rival asaltar (1 recurso al azar).'
        : `🗡️ ${esc(st.activeHouseName)} está eligiendo a qué Casa asaltar.`;
    } else if (st.phase === 'ROAD_BUILDING') {
      phaseInstruction = st.isMyTurn
        ? `🛤️ Rutas del Desierto: toca ${st.freeRoutesLeft} arista(s) en la PIZARRA DIGITAL.`
        : `🛤️ ${esc(st.activeHouseName)} coloca rutas gratis en la pizarra.`;
    } else if (st.phase === 'MAIN') {
      phaseInstruction = st.isMyTurn
        ? '🏗️ Selecciona abajo qué construir (luego toca en la pizarra dónde colocarlo), comercia o pasa turno.'
        : `⏳ Turno de ${esc(st.activeHouseName)}. Puedes revisar tus cartas privadas mientras tanto.`;
    }

    const buildNames = {
      route: '🛤️ RUTA DE CARAVANA',
      sietch: '⛺ SIETCH (+1 PV)',
      ciudadela: '🏰 CIUDADELA (+2 PV, ×2)'
    };

    const selectedBuildHtml = (st.isMyTurn && st.phase === 'MAIN' && st.selectedBuild) ? `
      <div class="selected-build-banner">
        <strong>✨ SELECCIONADO: ${buildNames[st.selectedBuild] || st.selectedBuild}</strong>
        <p>Toca ahora una casilla iluminada en la <strong>PIZARRA DIGITAL</strong> para colocarlo.</p>
        <button type="button" class="btn-secondary" data-act="cancel_build">✕ Cancelar selección</button>
      </div>
    ` : '';

    blocks.push(`
      <section class="m-card ${st.isMyTurn ? 'highlight' : ''}">
        <div class="turn-strip">
          <div class="house-tag">
            <div class="house-dot" style="border:2px solid ${esc(st.house.color)};background:#120a05;"><img src="./assets/houses/${esc(st.house.key || 'atreides')}.jpg" alt="" class="m-crest-img" /></div>
            <div>
              <div class="house-title">${esc(st.house.name)}</div>
              <div class="house-vp">${st.myTotalVP} PV${secretTxt} · Meta ${st.targetVP} PV</div>
            </div>
          </div>
          <span class="turn-badge ${st.isMyTurn ? 'my-turn' : ''}">${turnLabel}</span>
        </div>
        ${phaseInstruction ? `<div class="phase-note">${phaseInstruction}</div>` : ''}
        ${selectedBuildHtml}
        ${st.tradeNotice ? `<div class="notice-bar" style="margin-top:8px;">${esc(st.tradeNotice)}</div>` : ''}
      </section>
    `);

    // 3. DESCARTE PRIVADO POR TORMENTA (7)
    if (st.phase === 'DISCARD' && st.myDiscardRequired > 0) {
      const chosen = C.totalCards(discardSel);
      blocks.push(`
        <section class="m-card alert">
          <div class="m-head">
            <h2>🌪️ DESCARTAR EN SECRETO</h2>
            <span class="m-pill">${chosen} / ${st.myDiscardRequired}</span>
          </div>
          <div class="stepper-list">
            ${C.RESOURCE_IDS.map((rid) => {
              const r = C.RESOURCES[rid];
              const have = st.myResources[rid] || 0;
              return `
                <div class="stepper-row">
                  <span>${r.emoji} ${r.name} (tienes ${have})</span>
                  <div class="stepper-ctrl">
                    <button type="button" class="step-btn" data-disc="${rid}" data-d="-1">−</button>
                    <span class="step-val">${discardSel[rid]}</span>
                    <button type="button" class="step-btn" data-disc="${rid}" data-d="1">+</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <button type="button" class="btn-primary danger" data-act="submit_discard" ${chosen !== st.myDiscardRequired ? 'disabled' : ''}>
            🌪️ Confirmar descarte (${chosen}/${st.myDiscardRequired})
          </button>
        </section>
      `);
    }

    // 4. OFERTA DE COMERCIO ENTRANTE DE OTRA CASA
    if (st.incomingTrade) {
      const tr = st.incomingTrade;
      blocks.push(`
        <section class="m-card trade-in">
          <div class="m-head">
            <h2>🤝 OFERTA DE ${esc(tr.fromEmblem)} ${esc(tr.fromName)}</h2>
            <span class="m-pill">Pacto privado</span>
          </div>
          <p style="font-size:0.84rem;margin-bottom:6px;"><strong>Te ofrece:</strong> ${esc(formatHandSummary(tr.offer))}</p>
          <p style="font-size:0.84rem;margin-bottom:10px;"><strong>Te pide:</strong> ${esc(formatHandSummary(tr.request))}</p>
          <div class="action-row">
            <button type="button" class="btn-primary" data-trade-resp="accept" data-trade-id="${esc(tr.id)}">✅ Aceptar</button>
            <button type="button" class="btn-primary danger" data-trade-resp="reject" data-trade-id="${esc(tr.id)}">✕ Rechazar</button>
          </div>
        </section>
      `);
    }

    // 5. ACCIONES DEL TURNO (LANZAR DADOS / ROBAR / CONSTRUIR / COMERCIAR)
    if (st.isMyTurn && st.phase === 'PRE_ROLL') {
      blocks.push(`
        <section class="m-card highlight">
          <button type="button" class="btn-primary" data-act="roll_dice" style="font-size:1.02rem;padding:13px;">
            🎲 Lanzar Dados (2d6)
          </button>
        </section>
      `);
    }

    if (st.isMyTurn && st.phase === 'STEAL' && st.stealCandidates && st.stealCandidates.length > 0) {
      blocks.push(`
        <section class="m-card alert">
          <div class="m-head"><h2>🗡️ ELIGE A QUÉ CASA ASALTAR</h2></div>
          <div class="stepper-list">
            ${st.stealCandidates.map((c) => `
              <button type="button" class="btn-secondary" data-steal-id="${c.id}" style="display:flex;justify-content:space-between;align-items:center;">
                <span>${esc(c.emblem)} ${esc(c.name)}</span>
                <span style="color:#fde047;">🃏 ${c.cards} cartas</span>
              </button>
            `).join('')}
          </div>
        </section>
      `);
    }

    if (st.isMyTurn && st.phase === 'MAIN') {
      const cb = st.canBuild || {};
      blocks.push(`
        <section class="m-card">
          <div class="m-head">
            <h2>🏗️ ELEGIR CONSTRUCCIÓN</h2>
            <span class="m-pill">${st.intrigaDeckLeft} Intrigas en mazo</span>
          </div>
          <div class="build-grid">
            <button type="button" class="build-btn ${st.selectedBuild === 'route' ? 'selected' : ''}" data-select-build="route" ${cb.route ? '' : 'disabled'}>
              <span class="bb-title">🛤️ Ruta</span>
              <span class="bb-cost">💧1 🧱1</span>
            </button>
            <button type="button" class="build-btn ${st.selectedBuild === 'sietch' ? 'selected' : ''}" data-select-build="sietch" ${cb.sietch ? '' : 'disabled'}>
              <span class="bb-title">⛺ Sietch (+1)</span>
              <span class="bb-cost">💧1 🧱1 🧥1 🟠1</span>
            </button>
            <button type="button" class="build-btn ${st.selectedBuild === 'ciudadela' ? 'selected' : ''}" data-select-build="ciudadela" ${cb.ciudadela ? '' : 'disabled'}>
              <span class="bb-title">🏰 Ciudadela (+2)</span>
              <span class="bb-cost">🟠2 💎3</span>
            </button>
            <button type="button" class="build-btn" data-act="buy_intriga" ${cb.intriga ? '' : 'disabled'}>
              <span class="bb-title">📜 Comprar Intriga</span>
              <span class="bb-cost">🟠1 🧥1 💎1</span>
            </button>
          </div>
          <div class="action-row">
            <button type="button" class="btn-secondary" data-act="toggle_trade">
              ${showTradePanel ? '✕ Cerrar Comercio' : '⚖️ Comerciar'}
            </button>
            <button type="button" class="btn-primary sky" data-act="end_turn">
              ⏭️ Terminar Turno
            </button>
          </div>
        </section>
      `);

      // Panel desplegable de Comercio (Cofradía o Pacto entre Casas)
      if (showTradePanel) {
        blocks.push(renderTradeCardHtml(st));
      }

      // Selector de recursos para Hallazgo de Especia / Monopolio CHOAM
      if (intrigaPickerCard) {
        blocks.push(renderIntrigaPickerHtml());
      }
    }

    // 6. TUS CARTAS DE RECURSO (SIEMPRE VISIBLES EN TU MÓVIL, NUNCA EN PIZARRA)
    const totalRes = C.totalCards(st.myResources);
    blocks.push(`
      <section class="m-card">
        <div class="m-head">
          <h2>🔒 TUS RECURSOS PRIVADOS</h2>
          <span class="m-pill">🃏 ${totalRes} cartas</span>
        </div>
        <div class="res-grid">
          ${C.RESOURCE_IDS.map((rid) => {
            const r = C.RESOURCES[rid];
            const qty = st.myResources[rid] || 0;
            const ratio = (st.myTradeRatios && st.myTradeRatios[rid]) || 4;
            return `
              <div class="res-card ${qty === 0 ? 'empty' : ''}" style="--res-bg:${r.bg};--res-border:${r.border};--res-text:${r.text}">
                <img src="./assets/cards/${rid}.jpg" alt="${esc(r.name)}" class="rc-art" />
                <span class="rc-qty">${qty}</span>
                <span class="rc-name">${r.short}</span>
                <span class="rc-ratio">${ratio}:1</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `);

    // 7. TUS CARTAS DE INTRIGA / DESARROLLO PRIVADAS
    const hiddenCards = st.myIntrigaCards || [];
    blocks.push(`
      <section class="m-card">
        <div class="m-head">
          <h2>🔒 TUS CARTAS DE DESARROLLO</h2>
          <span class="m-pill">${hiddenCards.length} ocultas · ${st.myRevealedCount || 0} reveladas</span>
        </div>
        ${hiddenCards.length === 0
          ? '<div class="empty-note">Aún no tienes cartas de Intriga ocultas en tu mano.</div>'
          : `<div class="intriga-stack">
              ${hiddenCards.map((c) => {
                const isVp = c.type === 'vp';
                let right = '';
                if (isVp) right = '<span class="ir-tag">👑 +1 PV</span>';
                else if (c.playable) right = `<button type="button" class="ir-btn" data-play-intriga="${c.uid}">⚡ Jugar</button>`;
                else if (c.boughtThisTurn) right = '<span class="ir-tag">Próx. turno</span>';
                else right = '<span class="ir-tag">En tu turno</span>';
                return `
                  <div class="intriga-row ${c.playable ? 'playable' : ''} ${isVp ? 'vp-card' : ''}">
                    <div class="ir-copy">
                      <strong>${esc(c.icon)} ${esc(c.title)}</strong>
                      <span>${esc(c.desc)}</span>
                    </div>
                    ${right}
                  </div>
                `;
              }).join('')}
            </div>`
        }
      </section>
    `);

    root.innerHTML = blocks.join('');
  }

  function renderTradeCardHtml(st) {
    if (st.outgoingTrade) {
      return `
        <section class="m-card trade-in">
          <div class="m-head"><h2>🤝 OFERTA ENVIADA</h2><span class="m-pill">Esperando respuesta...</span></div>
          <p style="font-size:0.82rem;margin-bottom:8px;">Esperando a que <strong>${esc(st.outgoingTrade.targetName)}</strong> responda en su móvil.</p>
          <button type="button" class="btn-secondary" data-act="cancel_trade">✕ Cancelar oferta</button>
        </section>
      `;
    }

    const ratio = (st.myTradeRatios && st.myTradeRatios[bankGive]) || 4;
    const canBank = bankGive !== bankGet && (st.myResources[bankGive] || 0) >= ratio;

    let body = '';
    if (tradeTab === 'bank') {
      body = `
        <p style="font-size:0.78rem;color:#d6c3a5;margin-bottom:6px;">Entregas (según tus puertos):</p>
        <div class="pick-grid">
          ${C.RESOURCE_IDS.map((rid) => {
            const r = C.RESOURCES[rid];
            const rat = (st.myTradeRatios && st.myTradeRatios[rid]) || 4;
            const ok = (st.myResources[rid] || 0) >= rat;
            return `
              <button type="button" class="pick-btn ${bankGive === rid ? 'selected' : ''}" data-bgive="${rid}" ${ok ? '' : 'disabled'}>
                <span style="font-size:1.1rem">${r.emoji}</span>
                <span>${rat}:1</span>
              </button>
            `;
          }).join('')}
        </div>
        <p style="font-size:0.78rem;color:#d6c3a5;margin-bottom:6px;">Recibes (+1):</p>
        <div class="pick-grid">
          ${C.RESOURCE_IDS.map((rid) => {
            const r = C.RESOURCES[rid];
            return `
              <button type="button" class="pick-btn ${bankGet === rid ? 'selected' : ''}" data-bget="${rid}" ${rid === bankGive ? 'disabled' : ''}>
                <span style="font-size:1.1rem">${r.emoji}</span>
                <span>${r.short}</span>
              </button>
            `;
          }).join('')}
        </div>
        <button type="button" class="btn-primary" data-act="exec_bank_trade" ${canBank ? '' : 'disabled'}>
          🚀 Cambiar ${ratio} ${C.RESOURCES[bankGive].emoji} → 1 ${C.RESOURCES[bankGet].emoji}
        </button>
      `;
    } else {
      const others = st.otherHouses || [];
      const offerCount = C.totalCards(p2pOffer);
      const reqCount = C.totalCards(p2pRequest);
      body = `
        <div class="partner-row">
          ${others.map((h) => `
            <button type="button" class="partner-chip ${p2pTargetId === h.id ? 'selected' : ''}" data-partner="${h.id}">
              ${esc(h.emblem)} ${esc(h.shortName)}${h.isAI ? ' (IA)' : ''} (🃏${h.cardsCount})
            </button>
          `).join('')}
        </div>
        <p style="font-size:0.76rem;color:#fde047;margin-bottom:4px;">Tú ofreces:</p>
        <div class="stepper-list">
          ${C.RESOURCE_IDS.map((rid) => {
            const r = C.RESOURCES[rid];
            const have = st.myResources[rid] || 0;
            return `
              <div class="stepper-row">
                <span>${r.emoji} ${r.short} (${have})</span>
                <div class="stepper-ctrl">
                  <button type="button" class="step-btn" data-p2p="offer" data-res="${rid}" data-d="-1">−</button>
                  <span class="step-val">${p2pOffer[rid]}</span>
                  <button type="button" class="step-btn" data-p2p="offer" data-res="${rid}" data-d="1">+</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <p style="font-size:0.76rem;color:#7dd3fc;margin-bottom:4px;">Pides a cambio:</p>
        <div class="stepper-list">
          ${C.RESOURCE_IDS.map((rid) => {
            const r = C.RESOURCES[rid];
            return `
              <div class="stepper-row">
                <span>${r.emoji} ${r.short}</span>
                <div class="stepper-ctrl">
                  <button type="button" class="step-btn" data-p2p="req" data-res="${rid}" data-d="-1">−</button>
                  <span class="step-val">${p2pRequest[rid]}</span>
                  <button type="button" class="step-btn" data-p2p="req" data-res="${rid}" data-d="1">+</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <button type="button" class="btn-primary" data-act="propose_trade" ${offerCount === 0 || reqCount === 0 || p2pTargetId === null ? 'disabled' : ''}>
          🤝 Enviar Propuesta de Pacto
        </button>
      `;
    }

    return `
      <section class="m-card">
        <div class="tabs-row">
          <button type="button" class="tab-btn ${tradeTab === 'bank' ? 'active' : ''}" data-ttab="bank">🚀 Cofradía</button>
          <button type="button" class="tab-btn ${tradeTab === 'house' ? 'active' : ''}" data-ttab="house">🤝 Entre Casas</button>
        </div>
        ${body}
      </section>
    `;
  }

  function renderIntrigaPickerHtml() {
    const needed = intrigaPickerCard.type === 'hallazgo' ? 2 : 1;
    const desc = needed === 2
      ? 'Elige 2 recursos (puedes repetir) para tomarlos gratis de la reserva:'
      : 'Elige 1 recurso para acaparar todas las cartas de las demás Casas:';
    return `
      <section class="m-card highlight">
        <div class="m-head">
          <h2>${needed === 2 ? '✨ HALLAZGO DE ESPECIA' : '⚖️ MONOPOLIO CHOAM'}</h2>
          <button type="button" class="m-pill" data-act="close_ipicker" style="cursor:pointer;">✕</button>
        </div>
        <p style="font-size:0.8rem;color:#d6c3a5;margin-bottom:8px;">${desc}</p>
        <div class="pick-grid">
          ${C.RESOURCE_IDS.map((rid) => {
            const r = C.RESOURCES[rid];
            const cnt = intrigaPicked.filter((x) => x === rid).length;
            return `
              <button type="button" class="pick-btn ${cnt > 0 ? 'selected' : ''}" data-ipick="${rid}">
                <span style="font-size:1.15rem">${r.emoji}</span>
                <span>${r.short}${cnt > 0 ? ` ×${cnt}` : ''}</span>
              </button>
            `;
          }).join('')}
        </div>
        <button type="button" class="btn-primary" data-act="confirm_ipicker" ${intrigaPicked.length !== needed ? 'disabled' : ''}>
          ⚡ Aplicar Carta
        </button>
      </section>
    `;
  }

  // ==================== EVENTOS DELEGADOS EN #game-view ====================
  $('game-view').addEventListener('click', (ev) => {
    if (!lastState) return;
    const st = lastState;

    const actBtn = ev.target.closest('[data-act]');
    if (actBtn) {
      const act = actBtn.dataset.act;
      if (act === 'roll_dice') {
        enviarAccion({ act: 'roll_dice' });
      } else if (act === 'end_turn') {
        showTradePanel = false;
        enviarAccion({ act: 'end_turn' });
      } else if (act === 'buy_intriga') {
        enviarAccion({ act: 'buy_intriga' });
      } else if (act === 'cancel_build') {
        enviarAccion({ act: 'select_build', mode: null });
      } else if (act === 'toggle_trade') {
        showTradePanel = !showTradePanel;
        p2pOffer = C.emptyHand();
        p2pRequest = C.emptyHand();
        renderDuneState(st);
      } else if (act === 'exec_bank_trade') {
        enviarAccion({ act: 'bank_trade', giveRes: bankGive, getRes: bankGet });
      } else if (act === 'propose_trade') {
        enviarAccion({ act: 'propose_trade', targetId: p2pTargetId, offer: { ...p2pOffer }, request: { ...p2pRequest } });
        p2pOffer = C.emptyHand();
        p2pRequest = C.emptyHand();
      } else if (act === 'cancel_trade') {
        enviarAccion({ act: 'cancel_trade' });
      } else if (act === 'submit_discard') {
        enviarAccion({ act: 'submit_discard', discardMap: { ...discardSel } });
        discardSel = C.emptyHand();
      } else if (act === 'close_ipicker') {
        intrigaPickerCard = null;
        intrigaPicked = [];
        renderDuneState(st);
      } else if (act === 'confirm_ipicker' && intrigaPickerCard) {
        const payload = intrigaPickerCard.type === 'hallazgo'
          ? { resources: intrigaPicked.slice() }
          : { resource: intrigaPicked[0] };
        enviarAccion({ act: 'play_intriga', uid: intrigaPickerCard.uid, payload });
        intrigaPickerCard = null;
        intrigaPicked = [];
      }
      return;
    }

    const selBuild = ev.target.closest('[data-select-build]');
    if (selBuild) {
      const mode = selBuild.dataset.selectBuild;
      const next = st.selectedBuild === mode ? null : mode;
      enviarAccion({ act: 'select_build', mode: next });
      return;
    }

    const playIntrigaBtn = ev.target.closest('[data-play-intriga]');
    if (playIntrigaBtn) {
      const uid = Number(playIntrigaBtn.dataset.playIntriga);
      const card = (st.myIntrigaCards || []).find((c) => c.uid === uid);
      if (!card) return;
      if (card.type === 'fedaykin' || card.type === 'rutas') {
        enviarAccion({ act: 'play_intriga', uid });
      } else {
        intrigaPickerCard = card;
        intrigaPicked = [];
        renderDuneState(st);
      }
      return;
    }

    const stealBtn = ev.target.closest('[data-steal-id]');
    if (stealBtn) {
      enviarAccion({ act: 'steal_from', victimId: Number(stealBtn.dataset.stealId) });
      return;
    }

    const tradeResp = ev.target.closest('[data-trade-resp]');
    if (tradeResp) {
      enviarAccion({
        act: 'respond_trade',
        tradeId: tradeResp.dataset.tradeId,
        accept: tradeResp.dataset.tradeResp === 'accept'
      });
      return;
    }

    const discBtn = ev.target.closest('[data-disc]');
    if (discBtn) {
      const rid = discBtn.dataset.disc;
      const delta = Number(discBtn.dataset.d);
      const chosen = C.totalCards(discardSel);
      if (delta > 0 && chosen >= st.myDiscardRequired) return;
      const maxHave = st.myResources[rid] || 0;
      discardSel[rid] = Math.max(0, Math.min(maxHave, discardSel[rid] + delta));
      vibrar(10);
      renderDuneState(st);
      return;
    }

    const ttab = ev.target.closest('[data-ttab]');
    if (ttab) {
      tradeTab = ttab.dataset.ttab;
      renderDuneState(st);
      return;
    }

    const bgive = ev.target.closest('[data-bgive]');
    if (bgive) {
      bankGive = bgive.dataset.bgive;
      if (bankGet === bankGive) bankGet = C.RESOURCE_IDS.find((x) => x !== bankGive);
      renderDuneState(st);
      return;
    }

    const bget = ev.target.closest('[data-bget]');
    if (bget) {
      bankGet = bget.dataset.bget;
      renderDuneState(st);
      return;
    }

    const partnerBtn = ev.target.closest('[data-partner]');
    if (partnerBtn) {
      p2pTargetId = Number(partnerBtn.dataset.partner);
      renderDuneState(st);
      return;
    }

    const p2pStep = ev.target.closest('[data-p2p]');
    if (p2pStep) {
      const side = p2pStep.dataset.p2p;
      const rid = p2pStep.dataset.res;
      const delta = Number(p2pStep.dataset.d);
      if (side === 'offer') {
        const cap = st.myResources[rid] || 0;
        p2pOffer[rid] = Math.max(0, Math.min(cap, p2pOffer[rid] + delta));
      } else {
        p2pRequest[rid] = Math.max(0, Math.min(9, p2pRequest[rid] + delta));
      }
      vibrar(8);
      renderDuneState(st);
      return;
    }

    const ipick = ev.target.closest('[data-ipick]');
    if (ipick && intrigaPickerCard) {
      const rid = ipick.dataset.ipick;
      const needed = intrigaPickerCard.type === 'hallazgo' ? 2 : 1;
      if (needed === 1) intrigaPicked = [rid];
      else if (intrigaPicked.length >= 2) intrigaPicked = [rid];
      else intrigaPicked.push(rid);
      vibrar(10);
      renderDuneState(st);
    }
  });

  // ==================== CONEXIÓN A LA SALA MÓVIL ====================
  async function conectarYEntrar(codigo, nombre) {
    const btn = $('btn-join');
    btn.disabled = true;
    btn.textContent = 'Conectando...';
    mostrarAvisoAcceso('Conectando con la pizarra de Arrakis...', false);

    try {
      localStorage.setItem(NAME_KEY, nombre);
      localStorage.setItem(AVATAR_KEY, avatarElegido);
      localStorage.setItem(GENDER_KEY, generoElegido);
    } catch (_) {}

    try {
      if (mando) mando.desconectar();
      mando = await window.AulaMovil.conectarMando({ codigoSala: codigo });

      mando.onEstado((st, detail) => actualizarHeaderConn(st, detail));

      mando.onBienvenida((jugador, sala) => {
        $('join-screen').classList.add('hidden');
        $('mando-header').classList.remove('hidden');
        $('game-view').classList.remove('hidden');

        $('hdr-avatar').textContent = jugador.avatar || avatarElegido;
        $('hdr-avatar').style.borderColor = jugador.color || '#f59e0b';
        $('hdr-name').textContent = jugador.nombre;
        $('hdr-room').textContent = `SALA ${sala.codigoSala}`;
        actualizarHeaderConn('conectado');
        mando.enviarAccion({ act: 'set_gender', gender: generoElegido }).catch(() => {});
      });

      mando.onVista((vista) => renderVista(vista));

      mando.onRechazado((motivo) => {
        btn.disabled = false;
        btn.textContent = 'Entrar a Arrakis';
        mostrarAvisoAcceso(motivo, true);
      });

      mando.onExpulsado((motivo) => {
        $('mando-header').classList.add('hidden');
        $('game-view').classList.add('hidden');
        $('join-screen').classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Entrar a Arrakis';
        mostrarAvisoAcceso(motivo, true);
      });

      mando.onSalaCerrada(() => {
        renderVista({
          tipo: 'espera',
          icono: '🏁',
          titulo: 'Campaña finalizada',
          subtitulo: 'El docente ha cerrado esta sala. Escanea el siguiente QR para otra partida.'
        });
      });

      await mando.unirse({ nombre, avatar: avatarElegido });
      mostrarAvisoAcceso('Esperando confirmación de la pizarra...', false);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Entrar a Arrakis';
      mostrarAvisoAcceso(`Error: ${err.message || 'No se pudo conectar'}`, true);
    }
  }

  async function init() {
    await window.AulaMovil.listo();
    const urlInfo = window.AulaMovil.leerParametrosUrl();
    const cfg = window.AulaMovilConfig.obtenerConfig(urlInfo.overrides);

    $('transport-badge').textContent = `HTTPS 443 · ${cfg.transporteEfectivo.toUpperCase()} · Sin P2P`;
    if (urlInfo.codigoSala) $('inp-code').value = urlInfo.codigoSala;

    try {
      const savedName = localStorage.getItem(NAME_KEY);
      if (savedName) $('inp-name').value = savedName;
      const savedAv = localStorage.getItem(AVATAR_KEY);
      if (savedAv && AVATARES.includes(savedAv)) avatarElegido = savedAv;
      const savedGen = localStorage.getItem(GENDER_KEY);
      if (savedGen === 'f' || savedGen === 'm') generoElegido = savedGen;
    } catch (_) {}

    const gPicker = $('gender-picker');
    if (gPicker) {
      gPicker.querySelectorAll('[data-gender]').forEach((b) => {
        b.classList.toggle('selected', b.dataset.gender === generoElegido);
      });
      gPicker.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-gender]');
        if (!btn) return;
        generoElegido = btn.dataset.gender === 'f' ? 'f' : 'm';
        gPicker.querySelectorAll('[data-gender]').forEach((b) => b.classList.toggle('selected', b === btn));
        vibrar(10);
      });
    }

    const picker = $('avatar-picker');
    picker.innerHTML = AVATARES.map((av) => `
      <button type="button" class="avatar-opt ${av === avatarElegido ? 'selected' : ''}" data-av="${av}">${av}</button>
    `).join('');
    picker.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-av]');
      if (!btn) return;
      avatarElegido = btn.dataset.av;
      picker.querySelectorAll('.avatar-opt').forEach((b) => b.classList.toggle('selected', b === btn));
      vibrar(10);
    });

    $('btn-privacy').addEventListener('click', () => togglePrivacidad());
    $('privacy-shield').addEventListener('click', () => togglePrivacidad(false));

    $('join-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const codigo = window.AulaMovil.normalizarCodigo($('inp-code').value);
      const nombre = $('inp-name').value.trim();
      if (codigo.length < 3) {
        mostrarAvisoAcceso('Introduce el código de sala que aparece en la pizarra.', true);
        return;
      }
      if (!nombre) {
        mostrarAvisoAcceso('Escribe tu nombre o equipo.', true);
        return;
      }
      conectarYEntrar(codigo, nombre);
    });
  }

  init();
})();
