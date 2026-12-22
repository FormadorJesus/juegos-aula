/**
 * vapor_europa/js/mando.js
 * ============================================================================
 * CONTROLADOR DEL MANDO MÓVIL PRIVADO — VAPOR SOBRE EUROPA
 * ============================================================================
 * Cada alumno lleva en su teléfono:
 *  - Sus cartas privadas de vagón y locomotoras.
 *  - Sus billetes de destino secretos con estado en vivo (✅ / ⏳).
 *  - Un mini-mapa privado de Europa en SVG que resalta el billete seleccionado
 *    sin mostrar nada en la pizarra digital.
 *  - Controles completos del turno: robar cartas, reclamar rutas, decidir túneles,
 *    robar nuevos billetes y construir estaciones Steampunk.
 */
(function () {
  'use strict';

  const C = window.VaporConst;
  const M = window.VaporMap;
  const $ = (id) => document.getElementById(id);

  const AVATARES = ['🚂', '⚙️', '🧭', '🕰️', '👑', '⚡', '🎩', '🗺️', '🔥', '🛡️', '🦅', '🌟'];
  const NAME_KEY = 'vapor_europa_nombre';
  const AVATAR_KEY = 'vapor_europa_avatar';

  let mando = null;
  let avatarElegido = AVATARES[0];
  let privacidadActiva = false;
  let lastState = null;

  // Estado UI local del móvil
  let activeTab = 'hand'; // 'hand' | 'missions' | 'network'
  let turnSubAction = 'draw'; // 'draw' | 'claim' | 'station'
  let routeFilter = '';
  let pickedInitialTickets = new Set();
  let pickedDrawnTickets = new Set();
  let focusedTicketId = null;
  let selectedStationCity = '';
  let lastInitialKey = '';
  let lastDrawnKey = '';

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
    vibrar(16);
    try {
      await mando.enviarAccion(payload);
    } catch (_) {
      alert('No se pudo enviar la acción a la pizarra. Comprueba tu conexión.');
    }
  }

  function formatPayOption(opt) {
    const parts = [];
    if (opt.colorCards > 0 && opt.payColor !== 'loco') {
      const d = C.CARD_DEFS[opt.payColor];
      parts.push(`${opt.colorCards}× ${d.symbol} ${d.short}`);
    }
    if (opt.locosUsed > 0) {
      parts.push(`${opt.locosUsed}× 🚂 Loco`);
    }
    return parts.join(' + ') || 'Gratis';
  }

  // ==================== MINI-MAPA PRIVADO SVG DE EUROPA ====================
  function buildPrivateMiniMapSVG(st, highlightTickets) {
    const ticketsToHighlight = (highlightTickets || []).filter(Boolean);
    const myRouteSet = new Set(st.myRoutes || []);
    const borrowedSet = new Set(st.myBorrowedRoutes || []);
    const myColor = st.company ? st.company.color : '#f59e0b';
    const myLight = st.company ? st.company.light : '#fde68a';

    // Polígonos de continentes
    const landPaths = M.LANDMASSES.map((lm) => {
      const pts = lm.pts.map((p) => `${p[0]},${p[1]}`).join(' ');
      return `<polygon points="${pts}" fill="#6e5c42" stroke="#2c2114" stroke-width="4"/>`;
    }).join('');

    // Rutas (rivales tenues, propias brillantes, prestadas por estación punteadas)
    const routeLines = M.ROUTES.map((r) => {
      const a = M.CITY_BY_ID[r.from];
      const b = M.CITY_BY_ID[r.to];
      const owner = st.allRouteOwners ? st.allRouteOwners[r.id] : undefined;
      if (myRouteSet.has(r.id)) {
        return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${myColor}" stroke-width="11" stroke-linecap="round"/>` +
               `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${myLight}" stroke-width="4" stroke-linecap="round"/>`;
      }
      if (borrowedSet.has(r.id)) {
        return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#fde047" stroke-width="8" stroke-dasharray="12 8" stroke-linecap="round"/>`;
      }
      if (owner !== undefined) {
        return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="rgba(255,255,255,0.22)" stroke-width="5"/>`;
      }
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="rgba(20,14,8,0.34)" stroke-width="3"/>`;
    }).join('');

    // Arcos dorados y pines para los billetes resaltados
    const focusIds = new Set();
    const arcs = ticketsToHighlight.map((t) => {
      const a = M.CITY_BY_ID[t.from];
      const b = M.CITY_BY_ID[t.to];
      if (!a || !b) return '';
      focusIds.add(t.from);
      focusIds.add(t.to);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - 48;
      const col = t.completed ? '#4ade80' : '#fde047';
      return `<path d="M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}" fill="none" stroke="${col}" stroke-width="7" stroke-dasharray="16 10" opacity="0.92"/>`;
    }).join('');

    // Ciudades (solo etiquetamos las ciudades resaltadas para máxima legibilidad en móvil)
    const cityDots = M.CITIES.map((c) => {
      const isFocus = focusIds.has(c.id);
      const hasMyStation = (st.myStations || []).includes(c.id);
      if (isFocus) {
        return `
          <circle cx="${c.x}" cy="${c.y}" r="22" fill="rgba(253,224,71,0.35)" stroke="#fde047" stroke-width="5"/>
          <circle cx="${c.x}" cy="${c.y}" r="11" fill="#fde047" stroke="#1c1106" stroke-width="3"/>
          <rect x="${c.x - 76}" y="${c.y - 54}" width="152" height="30" rx="8" fill="#170f09" stroke="#fde047" stroke-width="2.5"/>
          <text x="${c.x}" y="${c.y - 34}" text-anchor="middle" fill="#fef08a" font-size="22" font-weight="700" font-family="Chakra Petch, sans-serif">${esc(c.name)}</text>
        `;
      }
      if (hasMyStation) {
        return `<circle cx="${c.x}" cy="${c.y}" r="12" fill="${myColor}" stroke="#fde68a" stroke-width="4"/>`;
      }
      return `<circle cx="${c.x}" cy="${c.y}" r="6" fill="#e7decb" stroke="#24160b" stroke-width="2"/>`;
    }).join('');

    return `
      <div class="minimap-wrap">
        <svg viewBox="0 0 ${M.MAP_W} ${M.MAP_H}" class="minimap-svg" aria-label="Mini-mapa privado de Europa">
          <rect x="0" y="0" width="${M.MAP_W}" height="${M.MAP_H}" fill="#172830"/>
          ${landPaths}
          ${routeLines}
          ${arcs}
          ${cityDots}
        </svg>
      </div>
    `;
  }

  // ==================== RENDER PRINCIPAL DE LA VISTA ====================
  function renderVista(vista) {
    if (!vista || typeof vista !== 'object') return;
    const root = $('game-view');

    if (vista.tipo !== 'vapor_state') {
      root.innerHTML = `
        <div class="wait-box">
          <div class="w-ico">${esc(vista.icono || '🚂')}</div>
          <h2>${esc(vista.titulo || 'En la estación de partida')}</h2>
          <p>${esc(vista.subtitulo || 'Mira la pizarra digital. En cuanto arranque la partida verás aquí tus cartas y misiones secretas.')}</p>
        </div>
      `;
      return;
    }

    lastState = vista;

    // Actualizar cabecera con compañía
    if (vista.company) {
      $('hdr-avatar').textContent = vista.company.emblem;
      $('hdr-avatar').style.borderColor = vista.company.color;
      $('hdr-name').textContent = `${vista.company.shortName} · ${vista.company.playerName}`;
    }

    // Sincronizar preselección de billetes iniciales (por defecto preseleccionar los 2 primeros)
    if (vista.phase === 'SETUP_TICKETS' && !vista.myInitialConfirmed && vista.myInitialOffer) {
      const key = vista.myInitialOffer.map((t) => t.id).join(',');
      if (key !== lastInitialKey) {
        lastInitialKey = key;
        pickedInitialTickets = new Set(vista.myInitialOffer.slice(0, 2).map((t) => t.id));
      }
    }

    // Sincronizar billetes robados durante turno
    if (vista.phase === 'KEEP_TICKETS' && vista.pendingTickets) {
      const key = vista.pendingTickets.map((t) => t.id).join(',');
      if (key !== lastDrawnKey) {
        lastDrawnKey = key;
        pickedDrawnTickets = new Set([vista.pendingTickets[0].id]);
      }
    }

    // Si es mi turno y acaba de pasar a DRAW_SECOND, asegurar sub-panel draw
    if (vista.isMyTurn && vista.phase === 'DRAW_SECOND') {
      turnSubAction = 'draw';
    }
    if (vista.freeStationCities && vista.freeStationCities.length > 0) {
      if (!selectedStationCity || !vista.freeStationCities.includes(selectedStationCity)) {
        selectedStationCity = vista.freeStationCities[0];
      }
    }
    if (!focusedTicketId && vista.myTickets && vista.myTickets.length > 0) {
      focusedTicketId = vista.myTickets[0].id;
    }

    renderVaporState(vista);
  }

  function renderVaporState(st) {
    const root = $('game-view');
    const blocks = [];

    // 1. FIN DE PARTIDA
    if (st.phase === 'GAME_OVER' && st.finalSummary) {
      const w = st.finalSummary.winner;
      const iWon = w.playerId === st.myPlayerId;
      blocks.push(`
        <section class="m-card highlight" style="text-align:center;">
          <div style="font-size:2.4rem;">${iWon ? '👑' : '🚂'}</div>
          <h2 style="font-family:'Cinzel',serif;color:#fde047;font-size:1.08rem;margin:4px 0;">
            ${iWon ? '¡VICTORIA DEL EXPRESO IMPERIAL!' : `Gana ${esc(w.playerName)} (${w.total} PV)`}
          </h2>
          <div class="rank-list" style="margin-top:10px;text-align:left;">
            ${st.finalSummary.ranking.map((r, idx) => `
              <div class="rank-item" style="--c:${r.company.color}">
                <span><strong>#${idx + 1}</strong> ${r.company.emblem} ${esc(r.playerName)}</span>
                <strong style="color:#fde047;">${r.total} PV</strong>
              </div>
            `).join('')}
          </div>
        </section>
      `);
    }

    // 2. CABECERA DE COMPAÑÍA + ESTADO DEL TURNO
    const turnBadge = st.phase === 'GAME_OVER'
      ? '🏁 Fin'
      : (st.phase === 'SETUP_TICKETS'
        ? `🎫 ${st.setupDoneCount}/${st.setupTotalCount}`
        : (st.isMyTurn ? '⚡ TU TURNO' : `⏳ ${esc(st.activeCompanyShort)}`));

    let phaseMsg = '';
    if (st.phase === 'SETUP_TICKETS') {
      phaseMsg = st.myInitialConfirmed
        ? `🔒 Billetes iniciales sellados. Esperando a las demás compañías (${st.setupDoneCount}/${st.setupTotalCount})...`
        : '🎫 Selecciona al menos 2 billetes de destino para comenzar tu red ferroviaria.';
    } else if (st.phase === 'TUNNEL_DECISION') {
      phaseMsg = st.pendingTunnel
        ? '🚇 ¡Túnel en excavación! Revisa las 3 cartas reveladas y decide abajo si pagas el sobrecoste.'
        : `🚇 ${esc(st.activePlayerName)} está excavando un túnel...`;
    } else if (st.phase === 'KEEP_TICKETS') {
      phaseMsg = st.pendingTickets
        ? '🎫 Elige en secreto al menos 1 de los nuevos billetes de destino.'
        : `🎫 ${esc(st.activePlayerName)} elige nuevos billetes secretos...`;
    } else if (st.phase === 'DRAW_SECOND') {
      phaseMsg = st.isMyTurn
        ? '🃏 Roba tu 2.ª carta de vagón (del mercado sin Locomotora o del mazo oculto).'
        : `🃏 ${esc(st.activePlayerName)} roba su segunda carta...`;
    } else if (st.phase === 'TURN_START') {
      phaseMsg = st.isMyTurn
        ? '⚡ Es tu turno: roba 2 cartas, reclama una ruta, roba billetes o construye una Estación.'
        : `⏳ Turno de ${esc(st.activePlayerName)}. Puedes consultar tus cartas y misiones en secreto.`;
    }

    blocks.push(`
      <section class="m-card ${st.isMyTurn ? 'highlight' : ''}">
        <div class="turn-strip">
          <div class="comp-id">
            <div class="comp-dot" style="border-color:${st.company.color};">${st.company.emblem}</div>
            <div>
              <div class="comp-name">${esc(st.company.name)}</div>
              <div class="comp-stats">🏆 ${st.myScore} PV · 🚃 ${st.myWagons} · 🏛️ ${st.myStationsLeft} · 🃏 ${st.myHandTotal}</div>
            </div>
          </div>
          <span class="turn-badge ${st.isMyTurn ? 'my-turn' : ''}">${turnBadge}</span>
        </div>
        ${phaseMsg ? `<div class="phase-note">${phaseMsg}</div>` : ''}
        ${st.notice ? `<div class="notice-bar">⚠️ ${esc(st.notice)}</div>` : ''}
      </section>
    `);

    // 3. SELECCIÓN INICIAL DE BILLETES (OBLIGATORIO ANTES DE LAS PESTAÑAS)
    if (st.phase === 'SETUP_TICKETS' && !st.myInitialConfirmed && st.myInitialOffer && st.myInitialOffer.length > 0) {
      const chosenObjs = st.myInitialOffer.filter((t) => pickedInitialTickets.has(t.id));
      blocks.push(`
        <section class="m-card highlight">
          <div class="m-card-title">
            <span>🎫 ELIGE TUS BILLETES INICIALES (MÍN. 2)</span>
            <span style="font-size:0.75rem;color:#8de4d7;">${pickedInitialTickets.size} sel.</span>
          </div>
          ${buildPrivateMiniMapSVG(st, chosenObjs)}
          <div class="ticket-list">
            ${st.myInitialOffer.map((t) => {
              const sel = pickedInitialTickets.has(t.id);
              const c1 = M.CITY_BY_ID[t.from].name;
              const c2 = M.CITY_BY_ID[t.to].name;
              return `
                <div class="ticket-card ${sel ? 'selected' : ''}" data-toggle-init="${esc(t.id)}">
                  <div>
                    <div class="tk-cities">${sel ? '☑️' : '⬜'} ${esc(c1)} ↔ ${esc(c2)}</div>
                    <div class="tk-sub">${t.isLong ? '⭐ RUTA LARGA EUROPEA' : 'Billete Continental'}</div>
                  </div>
                  <div class="tk-pts">${t.points} PV</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="btn-stack">
            <button type="button" class="btn-primary" id="btnConfirmInitial" ${pickedInitialTickets.size < 2 ? 'disabled' : ''}>
              🔒 Sellar ${pickedInitialTickets.size} Billetes Secretos
            </button>
          </div>
        </section>
      `);
    }

    // 4. DECISIÓN DE TÚNEL (SI ES MI TÚNEL)
    if (st.phase === 'TUNNEL_DECISION' && st.pendingTunnel) {
      const pt = st.pendingTunnel;
      const r = M.ROUTE_BY_ID[pt.routeId];
      const c1 = M.CITY_BY_ID[r.from].name;
      const c2 = M.CITY_BY_ID[r.to].name;
      blocks.push(`
        <section class="m-card alert">
          <div class="m-card-title"><span>🚇 TÚNEL: ${esc(c1)} ↔ ${esc(c2)}</span></div>
          <p style="font-size:0.8rem;color:#f7eedc;">Cartas reveladas del mazo:</p>
          <div class="tunnel-row">
            ${pt.revealed.map((cid) => {
              const d = C.CARD_DEFS[cid];
              const match = cid === 'loco' || (pt.payColor !== 'loco' && cid === pt.payColor);
              return `
                <div class="tunnel-card-pill ${match ? 'match' : ''}">
                  <div style="color:${d.light};font-size:1rem;">${d.symbol}</div>
                  <div>${esc(d.short)}</div>
                  <div style="font-size:0.65rem;color:${match ? '#fde047' : '#94a3b8'};">${match ? '+1 EXTRA' : 'Sin coste'}</div>
                </div>
              `;
            }).join('')}
          </div>
          <p style="font-size:0.82rem;color:#fde68a;font-weight:700;text-align:center;">
            Sobrecoste total: +${pt.extraRequired} carta(s)
            ${pt.canAffordExtra ? '' : ' (No tienes suficientes cartas)'}
          </p>
          <div class="btn-stack">
            ${pt.canAffordExtra ? `
              <button type="button" class="btn-primary" data-tunnel-res="1">
                ✅ Pagar (+${pt.extraRequired}) y Completar Túnel
              </button>
            ` : ''}
            <button type="button" class="btn-danger" data-tunnel-res="0">
              🚫 Abortar Túnel (conservar mis cartas)
            </button>
          </div>
        </section>
      `);
    }

    // 5. ELEGIR NUEVOS BILLETES ROBADOS (KEEP_TICKETS)
    if (st.phase === 'KEEP_TICKETS' && st.pendingTickets) {
      const chosenObjs = st.pendingTickets.filter((t) => pickedDrawnTickets.has(t.id));
      blocks.push(`
        <section class="m-card highlight">
          <div class="m-card-title">
            <span>🎫 NUEVOS BILLETES (ELIGE AL MENOS 1)</span>
            <span style="font-size:0.75rem;color:#8de4d7;">${pickedDrawnTickets.size} sel.</span>
          </div>
          ${buildPrivateMiniMapSVG(st, chosenObjs)}
          <div class="ticket-list">
            ${st.pendingTickets.map((t) => {
              const sel = pickedDrawnTickets.has(t.id);
              const c1 = M.CITY_BY_ID[t.from].name;
              const c2 = M.CITY_BY_ID[t.to].name;
              return `
                <div class="ticket-card ${sel ? 'selected' : ''}" data-toggle-drawn="${esc(t.id)}">
                  <div>
                    <div class="tk-cities">${sel ? '☑️' : '⬜'} ${esc(c1)} ↔ ${esc(c2)}</div>
                    <div class="tk-sub">Billete de Destino</div>
                  </div>
                  <div class="tk-pts">${t.points} PV</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="btn-stack">
            <button type="button" class="btn-primary" id="btnConfirmDrawn" ${pickedDrawnTickets.size < 1 ? 'disabled' : ''}>
              🔒 Guardar ${pickedDrawnTickets.size} Billete(s)
            </button>
          </div>
        </section>
      `);
    }

    // 6. CONFIRMACIÓN RÁPIDA SI EL JUGADOR TOCÓ UNA RUTA O CIUDAD EN LA PIZARRA
    if (st.isMyTurn && st.phase === 'TURN_START' && st.selectedRouteId) {
      const found = (st.claimableRoutes || []).find((r) => r.id === st.selectedRouteId);
      if (found) {
        const c1 = M.CITY_BY_ID[found.from].name;
        const c2 = M.CITY_BY_ID[found.to].name;
        blocks.push(`
          <section class="m-card highlight">
            <div class="m-card-title">
              <span>🛤️ RUTA TOCADA EN PIZARRA</span>
              <button type="button" class="privacy-btn" data-act="clear_sel" style="padding:3px 7px;font-size:0.7rem;">✕</button>
            </div>
            <p style="font-size:0.86rem;font-weight:700;margin-bottom:7px;">
              ${esc(c1)} ↔ ${esc(c2)} (${found.len} vagones · +${C.routePoints(found.len)} PV${found.tunnel ? ' · 🚇 Túnel' : ''}${found.ferries ? ` · ⛴️ ${found.ferries} Loco` : ''})
            </p>
            <div class="btn-stack">
              ${found.options.map((opt) => `
                <button type="button" class="btn-primary"
                        data-claim-route="${esc(found.id)}"
                        data-pay-color="${esc(opt.payColor)}"
                        data-pay-loco="${opt.locosUsed}">
                  🚂 Pagar con ${esc(formatPayOption(opt))}
                </button>
              `).join('')}
            </div>
          </section>
        `);
      }
    }

    if (st.isMyTurn && st.phase === 'TURN_START' && st.selectedCityId && st.stationOptions && st.stationOptions.length > 0) {
      const city = M.CITY_BY_ID[st.selectedCityId];
      if (city) {
        blocks.push(`
          <section class="m-card highlight">
            <div class="m-card-title">
              <span>🏛️ ESTACIÓN EN ${esc(city.name.toUpperCase())}</span>
              <button type="button" class="privacy-btn" data-act="clear_sel" style="padding:3px 7px;font-size:0.7rem;">✕</button>
            </div>
            <p style="font-size:0.8rem;color:#c2b093;margin-bottom:7px;">Coste de esta estación: ${st.stationCost} carta(s) del mismo color.</p>
            <div class="btn-stack">
              ${st.stationOptions.map((opt) => `
                <button type="button" class="btn-primary"
                        data-build-station="${esc(city.id)}"
                        data-pay-color="${esc(opt.payColor)}"
                        data-pay-loco="${opt.locosUsed}">
                  🏛️ Construir pagando ${esc(formatPayOption(opt))}
                </button>
              `).join('')}
            </div>
          </section>
        `);
      }
    }

    // 7. PESTAÑAS PRINCIPALES (CARTAS | MISIONES | RED)
    const completedCount = (st.myTickets || []).filter((t) => t.completed).length;
    blocks.push(`
      <nav class="m-tabs" aria-label="Secciones privadas">
        <button type="button" class="m-tab-btn ${activeTab === 'hand' ? 'active' : ''}" data-tab="hand">
          🃏 Cartas (${st.myHandTotal})
        </button>
        <button type="button" class="m-tab-btn ${activeTab === 'missions' ? 'active' : ''}" data-tab="missions">
          🎫 Misiones (${completedCount}/${(st.myTickets || []).length})
        </button>
        <button type="button" class="m-tab-btn ${activeTab === 'network' ? 'active' : ''}" data-tab="network">
          📊 Red
        </button>
      </nav>
    `);

    // --- CONTENIDO PESTAÑA 1: CARTAS Y ACCIONES DEL TURNO ---
    if (activeTab === 'hand') {
      // Panel de acciones solo si es mi turno y fase TURN_START o DRAW_SECOND
      if (st.isMyTurn && (st.phase === 'TURN_START' || st.phase === 'DRAW_SECOND')) {
        const isSecondDraw = st.phase === 'DRAW_SECOND';
        let subHtml = '';

        if (isSecondDraw || turnSubAction === 'draw') {
          subHtml = `
            <p style="font-size:0.76rem;color:#c2b093;margin-bottom:7px;">
              ${isSecondDraw
                ? 'Elige tu 2.ª carta (no puedes tomar una Locomotora visible):'
                : 'Toma 1 carta del mercado visible o roba del mazo oculto:'}
            </p>
            <div class="market-mobile-grid">
              ${(st.market || []).map((cid, idx) => {
                const d = C.CARD_DEFS[cid] || C.CARD_DEFS.gray;
                const dis = isSecondDraw && cid === 'loco';
                return `
                  <button type="button" class="m-market-btn"
                          style="--c-dark:${d.dark};--c-light:${d.light};"
                          data-draw-market="${idx}" ${dis ? 'disabled' : ''}>
                    ${C.cardArtSVG(cid)}
                    <span>${d.symbol} ${esc(d.short)}</span>
                  </button>
                `;
              }).join('')}
              <button type="button" class="m-market-btn blind-btn" data-draw-blind="1" ${st.deckCount <= 0 ? 'disabled' : ''}>
                <span style="font-size:1.3rem;">🎴</span>
                <span>Mazo (${st.deckCount})</span>
              </button>
            </div>
          `;
        } else if (turnSubAction === 'claim') {
          const list = (st.claimableRoutes || []).filter((r) => {
            if (!routeFilter.trim()) return true;
            const q = routeFilter.toLowerCase();
            return M.CITY_BY_ID[r.from].name.toLowerCase().includes(q) ||
                   M.CITY_BY_ID[r.to].name.toLowerCase().includes(q);
          });
          subHtml = `
            <div style="margin-bottom:8px;">
              <button type="button" class="btn-teal" data-board-mode="${st.boardMode === 'claim_route' ? '' : 'claim_route'}">
                ${st.boardMode === 'claim_route' ? '✨ Modo Pizarra ACTIVO (toca una ruta en el mapa)' : '🗺️ Resaltar rutas en la Pizarra Digital'}
              </button>
            </div>
            <input type="search" id="inpRouteFilter" class="route-search" placeholder="Filtrar ciudad (ej. Madrid, París...)" value="${esc(routeFilter)}" />
            <div class="route-list">
              ${list.length === 0
                ? '<p style="font-size:0.78rem;color:#c2b093;text-align:center;padding:12px;">No hay rutas reclamables con tus cartas actuales (o con ese filtro).</p>'
                : list.slice(0, 20).map((r) => {
                    const c1 = M.CITY_BY_ID[r.from].name;
                    const c2 = M.CITY_BY_ID[r.to].name;
                    const tags = `${r.len}v · +${C.routePoints(r.len)}PV${r.tunnel ? ' 🚇' : ''}${r.ferries ? ` ⛴️${r.ferries}` : ''}`;
                    return `
                      <div class="route-item">
                        <div class="ri-head">
                          <span>${esc(c1)} ↔ ${esc(c2)}</span>
                          <span style="color:#fde047;font-size:0.74rem;">${tags}</span>
                        </div>
                        <div class="ri-opts">
                          ${r.options.map((opt) => `
                            <button type="button" class="pay-opt-btn"
                                    data-claim-route="${esc(r.id)}"
                                    data-pay-color="${esc(opt.payColor)}"
                                    data-pay-loco="${opt.locosUsed}">
                              Pagar ${esc(formatPayOption(opt))}
                            </button>
                          `).join('')}
                        </div>
                      </div>
                    `;
                  }).join('')}
            </div>
          `;
        } else if (turnSubAction === 'station') {
          if (!st.stationOptions || st.stationOptions.length === 0 || st.myStationsLeft <= 0) {
            subHtml = `<p style="font-size:0.8rem;color:#c2b093;">${st.myStationsLeft <= 0 ? 'Ya has construido tus 3 Estaciones.' : `Necesitas ${st.stationCost} carta(s) del mismo color para construir una Estación.`}</p>`;
          } else {
            subHtml = `
              <div style="margin-bottom:8px;">
                <button type="button" class="btn-teal" data-board-mode="${st.boardMode === 'build_station' ? '' : 'build_station'}">
                  ${st.boardMode === 'build_station' ? '✨ Modo Estación ACTIVO (toca ciudad en la pizarra)' : '🗺️ Elegir ciudad en la Pizarra Digital'}
                </button>
              </div>
              <div class="field" style="margin-bottom:8px;">
                <label for="selStationCity">O elige ciudad desde aquí:</label>
                <select id="selStationCity" class="input" style="padding:7px 9px;font-size:0.84rem;">
                  ${(st.freeStationCities || []).map((cid) => `
                    <option value="${esc(cid)}" ${cid === selectedStationCity ? 'selected' : ''}>${esc(M.CITY_BY_ID[cid].name)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="ri-opts">
                ${st.stationOptions.map((opt) => `
                  <button type="button" class="pay-opt-btn"
                          data-build-station-sel="1"
                          data-pay-color="${esc(opt.payColor)}"
                          data-pay-loco="${opt.locosUsed}">
                    🏛️ Construir (${esc(formatPayOption(opt))})
                  </button>
                `).join('')}
              </div>
            `;
          }
        }

        blocks.push(`
          <section class="m-card highlight">
            <div class="m-card-title"><span>⚡ ACCIONES DE TU TURNO</span></div>
            ${!isSecondDraw ? `
              <div class="action-mode-bar">
                <button type="button" class="act-pill ${turnSubAction === 'draw' ? 'active' : ''}" data-sub="draw">🃏 Robar Cartas</button>
                <button type="button" class="act-pill ${turnSubAction === 'claim' ? 'active' : ''}" data-sub="claim">🛤️ Reclamar Ruta (${(st.claimableRoutes || []).length})</button>
                <button type="button" class="act-pill ${turnSubAction === 'station' ? 'active' : ''}" data-sub="station">🏛️ Estación (${st.myStationsLeft})</button>
                <button type="button" class="act-pill" data-act="draw_tickets" ${st.ticketDeckCount <= 0 ? 'disabled' : ''}>🎫 Robar Billetes (${st.ticketDeckCount})</button>
              </div>
            ` : ''}
            ${subHtml}
          </section>
        `);
      }

      // Mano privada de vagones (siempre visible en pestaña Cartas)
      blocks.push(`
        <section class="m-card">
          <div class="m-card-title">
            <span>🔒 MI MANO PRIVADA DE VAGONES</span>
            <span style="font-size:0.75rem;color:#c2b093;">${st.myHandTotal} cartas</span>
          </div>
          <div class="hand-grid">
            ${C.ALL_CARD_TYPES.map((cid) => {
              const d = C.CARD_DEFS[cid];
              const qty = (st.myHand && st.myHand[cid]) || 0;
              return `
                <div class="hand-card ${qty === 0 ? 'empty' : ''}" style="--c-dark:${d.dark};--c-light:${d.light};">
                  <span class="hc-qty">×${qty}</span>
                  ${C.cardArtSVG(cid)}
                  <span class="hc-name">${d.symbol} ${esc(d.short)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      `);
    }

    // --- CONTENIDO PESTAÑA 2: MISIONES SECRETAS + MINI-MAPA PRIVADO ---
    if (activeTab === 'missions') {
      const tickets = st.myTickets || [];
      const focusObj = tickets.find((t) => t.id === focusedTicketId) || tickets[0] || null;
      blocks.push(`
        <section class="m-card">
          <div class="m-card-title">
            <span>🗺️ MINI-MAPA PRIVADO DE EUROPA</span>
            <span style="font-size:0.7rem;color:#8de4d7;">Toca un billete</span>
          </div>
          ${buildPrivateMiniMapSVG(st, focusObj ? [focusObj] : [])}
          <div class="ticket-list">
            ${tickets.length === 0
              ? '<p style="font-size:0.8rem;color:#c2b093;text-align:center;">Aún no tienes billetes confirmados.</p>'
              : tickets.map((t) => {
                  const isFoc = focusObj && focusObj.id === t.id;
                  const c1 = M.CITY_BY_ID[t.from].name;
                  const c2 = M.CITY_BY_ID[t.to].name;
                  return `
                    <div class="ticket-card ${t.completed ? 'completed' : ''} ${isFoc ? 'focused' : ''}" data-focus-ticket="${esc(t.id)}">
                      <div>
                        <div class="tk-cities">${t.completed ? '✅' : '⏳'} ${esc(c1)} ↔ ${esc(c2)}</div>
                        <div class="tk-sub">${t.completed ? '¡Ruta conectada! (+' + t.points + ' PV)' : (t.isLong ? '⭐ Ruta Larga · En curso' : 'En curso · Pulsa para ubicar')}</div>
                      </div>
                      <div class="tk-pts">${t.points} PV</div>
                    </div>
                  `;
                }).join('')}
          </div>
        </section>
      `);
    }

    // --- CONTENIDO PESTAÑA 3: MI RED Y CLASIFICACIÓN ---
    if (activeTab === 'network') {
      const gs = st.graphStats || { vertices: 0, edges: 0, components: 0, cycles: 0, longestPathLen: 0 };
      blocks.push(`
        <section class="m-card">
          <div class="m-card-title"><span>📐 MI GRAFO FERROVIARIO</span></div>
          <div class="rank-list">
            <div class="rank-item" style="--c:#d4a14c"><span>Ciudades conectadas (Vértices V)</span><strong>${gs.vertices}</strong></div>
            <div class="rank-item" style="--c:#3ea396"><span>Rutas reclamadas (Aristas E)</span><strong>${gs.edges}</strong></div>
            <div class="rank-item" style="--c:#60a5fa"><span>Componentes conexas (C)</span><strong>${gs.components}</strong></div>
            <div class="rank-item" style="--c:#c084fc"><span>Ciclos independientes (E − V + C)</span><strong>${gs.cycles}</strong></div>
            <div class="rank-item" style="--c:#fde047"><span>🏆 Mi Camino Continuo Más Largo</span><strong style="color:#fde047;">${gs.longestPathLen} vagones</strong></div>
          </div>
        </section>

        <section class="m-card">
          <div class="m-card-title"><span>🚂 CLASIFICACIÓN PÚBLICA</span></div>
          <div class="rank-list">
            ${(st.playersSummary || []).map((p) => `
              <div class="rank-item" style="--c:${p.color}">
                <span>${p.emblem} <strong>${esc(p.name)}</strong> <small style="color:#c2b093;">(🚃${p.wagons} · 🃏${p.cardsCount} · 🎫${p.ticketsCount})</small></span>
                <strong style="color:#fde047;">${p.score} PV</strong>
              </div>
            `).join('')}
          </div>
        </section>
      `);
    }

    root.innerHTML = blocks.join('');
    bindDynamicEvents();
  }

  function bindDynamicEvents() {
    const root = $('game-view');

    // Pestañas
    root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        if (lastState) renderVaporState(lastState);
      });
    });

    // Sub-acciones de turno
    root.querySelectorAll('[data-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        turnSubAction = btn.dataset.sub;
        if (lastState) renderVaporState(lastState);
      });
    });

    // Toggle billetes iniciales
    root.querySelectorAll('[data-toggle-init]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.toggleInit;
        if (pickedInitialTickets.has(id)) pickedInitialTickets.delete(id);
        else pickedInitialTickets.add(id);
        if (lastState) renderVaporState(lastState);
      });
    });

    const btnInit = $('btnConfirmInitial');
    if (btnInit) {
      btnInit.addEventListener('click', () => {
        if (pickedInitialTickets.size < 2) return;
        enviarAccion({ cmd: 'confirm_initial_tickets', ticketIds: Array.from(pickedInitialTickets) });
      });
    }

    // Toggle billetes robados
    root.querySelectorAll('[data-toggle-drawn]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.toggleDrawn;
        if (pickedDrawnTickets.has(id)) pickedDrawnTickets.delete(id);
        else pickedDrawnTickets.add(id);
        if (lastState) renderVaporState(lastState);
      });
    });

    const btnDrawn = $('btnConfirmDrawn');
    if (btnDrawn) {
      btnDrawn.addEventListener('click', () => {
        if (pickedDrawnTickets.size < 1) return;
        enviarAccion({ cmd: 'confirm_drawn_tickets', ticketIds: Array.from(pickedDrawnTickets) });
      });
    }

    // Decisión de túnel
    root.querySelectorAll('[data-tunnel-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enviarAccion({ cmd: 'resolve_tunnel', confirm: btn.dataset.tunnelRes === '1' });
      });
    });

    // Robar carta del mercado o del mazo oculto
    root.querySelectorAll('[data-draw-market]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enviarAccion({ cmd: 'draw_market', slotIdx: Number(btn.dataset.drawMarket) });
      });
    });
    root.querySelectorAll('[data-draw-blind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enviarAccion({ cmd: 'draw_blind' });
      });
    });

    // Robar nuevos billetes
    root.querySelectorAll('[data-act="draw_tickets"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enviarAccion({ cmd: 'start_draw_tickets' });
      });
    });

    // Limpiar selección de pizarra
    root.querySelectorAll('[data-act="clear_sel"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enviarAccion({ cmd: 'clear_board_selection' });
      });
    });

    // Cambiar modo pizarra
    root.querySelectorAll('[data-board-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enviarAccion({ cmd: 'set_board_mode', mode: btn.dataset.boardMode || null });
      });
    });

    // Reclamar ruta
    root.querySelectorAll('[data-claim-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enviarAccion({
          cmd: 'claim_route',
          routeId: btn.dataset.claimRoute,
          payColor: btn.dataset.payColor,
          locosUsed: Number(btn.dataset.payLoco)
        });
      });
    });

    // Filtro de rutas
    const inpFilter = $('inpRouteFilter');
    if (inpFilter) {
      inpFilter.addEventListener('input', (ev) => {
        routeFilter = ev.target.value;
        const pos = ev.target.selectionStart;
        if (lastState) renderVaporState(lastState);
        const again = $('inpRouteFilter');
        if (again) {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch (_) {}
        }
      });
    }

    // Construir estación (desde pizarra o desde desplegable)
    const selCity = $('selStationCity');
    if (selCity) {
      selCity.addEventListener('change', (ev) => {
        selectedStationCity = ev.target.value;
      });
    }
    root.querySelectorAll('[data-build-station]').forEach((btn) => {
      btn.addEventListener('click', () => {
        enviarAccion({
          cmd: 'build_station',
          cityId: btn.dataset.buildStation,
          payColor: btn.dataset.payColor,
          locosUsed: Number(btn.dataset.payLoco)
        });
      });
    });
    root.querySelectorAll('[data-build-station-sel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!selectedStationCity) return;
        enviarAccion({
          cmd: 'build_station',
          cityId: selectedStationCity,
          payColor: btn.dataset.payColor,
          locosUsed: Number(btn.dataset.payLoco)
        });
      });
    });

    // Enfocar billete en mini-mapa privado
    root.querySelectorAll('[data-focus-ticket]').forEach((card) => {
      card.addEventListener('click', () => {
        focusedTicketId = card.dataset.focusTicket;
        if (lastState) renderVaporState(lastState);
      });
    });
  }

  // ==================== INICIALIZACIÓN Y CONEXIÓN SALA MÓVIL ====================
  function initJoinForm() {
    const params = new URLSearchParams(location.search);
    const salaParam = (params.get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const tParam = params.get('t') || '';

    if (salaParam) $('inp-code').value = salaParam;
    try {
      const savedName = localStorage.getItem(NAME_KEY);
      const savedAv = localStorage.getItem(AVATAR_KEY);
      if (savedName) $('inp-name').value = savedName;
      if (savedAv && AVATARES.includes(savedAv)) avatarElegido = savedAv;
    } catch (_) {}

    if (tParam === 'local') {
      $('transport-badge').textContent = 'Modo Offline (Simulador Local)';
    }

    const picker = $('avatar-picker');
    picker.innerHTML = AVATARES.map((av) => `
      <button type="button" class="avatar-opt ${av === avatarElegido ? 'selected' : ''}" data-av="${av}">${av}</button>
    `).join('');

    picker.querySelectorAll('[data-av]').forEach((btn) => {
      btn.addEventListener('click', () => {
        avatarElegido = btn.dataset.av;
        picker.querySelectorAll('[data-av]').forEach((b) => b.classList.toggle('selected', b === btn));
      });
    });

    $('btn-privacy').addEventListener('click', () => togglePrivacidad());
    $('privacy-shield').addEventListener('click', () => togglePrivacidad(false));

    $('join-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const codigo = $('inp-code').value.trim().toUpperCase();
      const nombre = $('inp-name').value.trim();
      if (!codigo || !nombre) return;

      try {
        localStorage.setItem(NAME_KEY, nombre);
        localStorage.setItem(AVATAR_KEY, avatarElegido);
      } catch (_) {}

      $('btn-join').disabled = true;
      mostrarAvisoAcceso('Conectando con la estación de pizarra...', false);

      try {
        const overrides = {};
        if (params.get('t')) overrides.transporte = params.get('t');
        if (params.get('db')) overrides.firebaseDatabaseUrl = params.get('db');
        if (params.get('ws')) overrides.wsUrl = params.get('ws');
        if (params.get('ntfy')) overrides.ntfyUrl = params.get('ntfy');
        if (params.get('ns')) overrides.ntfyNamespace = params.get('ns');

        mando = await window.AulaMovil.conectarMando({
          codigoSala: codigo,
          config: Object.keys(overrides).length > 0 ? overrides : null
        });

        mando.onEstado((st, det) => actualizarHeaderConn(st, det));
        mando.onVista((vista) => renderVista(vista));
        mando.onBienvenida((jugador, salaInfo) => {
          $('hdr-avatar').textContent = (jugador && jugador.avatar) || avatarElegido;
          $('hdr-name').textContent = (jugador && jugador.nombre) || nombre;
          $('hdr-room').textContent = `SALA ${(salaInfo && salaInfo.codigoSala) || codigo}`;
          $('join-screen').classList.add('hidden');
          $('mando-header').classList.remove('hidden');
          $('game-view').classList.remove('hidden');
        });
        mando.onRechazado((motivo) => {
          $('btn-join').disabled = false;
          mostrarAvisoAcceso(motivo || 'No se pudo entrar en la sala.', true);
        });
        mando.onExpulsado((motivo) => {
          alert(motivo || 'Has salido de la sala.');
          location.reload();
        });
        mando.onSalaCerrada(() => {
          mostrarAvisoAcceso('La sala se ha cerrado.', true);
        });

        await mando.unirse({ nombre, avatar: avatarElegido });
      } catch (err) {
        $('btn-join').disabled = false;
        mostrarAvisoAcceso(err && err.message ? err.message : 'No se pudo conectar a la sala.', true);
      }
    });
  }

  initJoinForm();
})();
