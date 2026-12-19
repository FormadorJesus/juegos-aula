/**
 * mazmorra_tactica/js/mando.js
 * ============================================================================
 * CONTROLADOR DEL MANDO MÓVIL — FICHA DE PERSONAJE, EQUIPO Y CONJUROS
 * ============================================================================
 */
(function () {
  'use strict';

  const D = window.MazmorraData;
  const PA = window.MazmorraPixelArt;
  const $ = (id) => document.getElementById(id);

  const NAME_KEY = 'mazmorra_movil_nombre';
  let mando = null;
  let privacidad = false;
  let activeTab = 'acciones'; // 'ficha' | 'acciones' | 'conjuros' | 'equipo'
  let lastView = null;

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function modStr(n) {
    const v = Number(n) || 0;
    return v >= 0 ? `+${v}` : String(v);
  }

  function vibrar(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 14); } catch (_) {}
  }

  async function sendCmd(payload) {
    if (!mando) return;
    vibrar(16);
    try {
      await mando.enviarAccion(payload);
    } catch (_) {
      alert('No se pudo enviar la acción a la pizarra.');
    }
  }

  function updateConn(estado, detalle) {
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

  function renderVista(vista) {
    if (!vista || typeof vista !== 'object') return;
    lastView = vista;
    const root = $('game-view');

    if (vista.tipo === 'mazmorra_lobby') {
      renderLobbyCreator(root, vista);
      return;
    }

    if (vista.tipo === 'mazmorra_sheet') {
      renderCharacterSheet(root, vista);
      return;
    }

    root.innerHTML = `
      <section class="m-card" style="text-align:center;padding:24px 16px;">
        <div style="font-size:2.4rem;margin-bottom:8px;">${esc(vista.icono || '⚔️')}</div>
        <h2 style="font-size:1rem;color:#fef08a;margin-bottom:6px;">${esc(vista.titulo || 'Conectado a Mazmorra Táctica')}</h2>
        <p style="font-size:0.84rem;color:#94a3b8;">${esc(vista.subtitulo || 'Esperando a que comience la aventura en la pizarra...')}</p>
      </section>
    `;
  }

  // ==========================================================================
  // VISTA 1: CREADOR DE PERSONAJE EN EL LOBBY
  // ==========================================================================
  function renderLobbyCreator(root, vista) {
    const cfg = vista.config || {};
    const clases = D.listarClases();
    const curCls = D.getClase(cfg.claseId) || clases[0];
    const curGen = cfg.genero === 'f' ? 'f' : 'm';
    const curClsNom = D.getNombreClase ? D.getNombreClase(curCls.id, curGen) : curCls.nombre;
    const colores = D.getReglas().coloresHeroe;

    $('hdr-name').textContent = `${cfg.nombre || 'Héroe'} · ${curClsNom}`;
    PA.drawPortrait($('hdr-portrait'), { claseId: curCls.id, genero: curGen, colorHex: cfg.colorHex, colorOscuro: cfg.colorOscuro }, 0);

    root.innerHTML = `
      <section class="m-card my-turn">
        <div class="sec-title">
          <span>🏰 ${esc(vista.aventuraTitulo || 'Aventura')}</span>
          <span style="color:#86efac;">LISTO EN LOBBY</span>
        </div>
        <p style="font-size:0.8rem;color:#94a3b8;">Elige género, clase y color antes de que el docente inicie la aventura en la pizarra.</p>
      </section>

      <section class="m-card">
        <div class="sec-title"><span>👤 GÉNERO DEL PERSONAJE</span></div>
        <div class="btn-grid-2">
          <button type="button" class="btn-secondary ${curGen === 'm' ? 'gold' : ''}" data-pick-gender="m">♂ Hombre</button>
          <button type="button" class="btn-secondary ${curGen === 'f' ? 'gold' : ''}" data-pick-gender="f">♀ Mujer</button>
        </div>
      </section>

      <section class="m-card">
        <div class="sec-title"><span>⚔️ ELIGE TU CLASE</span></div>
        <div class="class-grid">
          ${clases.map((c) => {
            const cNom = D.getNombreClase ? D.getNombreClase(c.id, curGen) : c.nombre;
            return `
            <div class="class-card ${c.id === curCls.id ? 'selected' : ''}" data-pick-class="${esc(c.id)}">
              <canvas data-cls-preview="${esc(c.id)}" width="104" height="104"></canvas>
              <div class="cn">${esc(cNom)}</div>
              <div class="cr">${esc(c.rol)}</div>
            </div>
          `;
          }).join('')}
        </div>
      </section>

      <section class="m-card">
        <div class="sec-title"><span>🎨 COLOR DE EQUIPO</span></div>
        <div class="color-dots">
          ${colores.map((c) => `
            <button type="button" class="color-dot ${c.hex === cfg.colorHex ? 'selected' : ''}"
              style="background:${c.hex}" title="${esc(c.nombre)}" data-pick-color="${esc(c.hex)}" data-pick-dark="${esc(c.oscuro)}"></button>
          `).join('')}
        </div>

        ${curCls.id === 'guerrero' ? `
          <div class="sec-title" style="margin-top:12px;"><span>🛡️ ESTILO DE COMBATE (NV. 1)</span></div>
          <div class="btn-grid-2">
            ${curCls.estilosCombate.map((e) => `
              <button type="button" class="btn-secondary ${cfg.estiloCombate === e.id ? 'gold' : ''}" data-pick-style="${esc(e.id)}">
                ${esc(e.nombre)}<br><small style="font-weight:500;color:#94a3b8;">${esc(e.desc)}</small>
              </button>
            `).join('')}
          </div>
        ` : ''}

        <div class="sec-title" style="margin-top:12px;"><span>📊 ATRIBUTOS INICIALES (${esc(curClsNom)})</span></div>
        <div class="attrs-grid">
          ${D.getReglas().atributos.map((a) => `
            <div class="attr-box">
              <div class="attr-id">${a.id}</div>
              <div class="attr-mod">${modStr((cfg.atributos || curCls.repartoSugerido)[a.id])}</div>
            </div>
          `).join('')}
        </div>
      </section>
    `;

    root.querySelectorAll('canvas[data-cls-preview]').forEach((cv) => {
      PA.drawPortrait(cv, { claseId: cv.dataset.clsPreview, genero: curGen, colorHex: cfg.colorHex, colorOscuro: cfg.colorOscuro }, 0);
    });

    root.querySelectorAll('[data-pick-gender]').forEach((el) => {
      el.addEventListener('click', () => {
        sendCmd({ cmd: 'lobby_config', config: { genero: el.dataset.pickGender === 'f' ? 'f' : 'm' } });
      });
    });

    root.querySelectorAll('[data-pick-class]').forEach((el) => {
      el.addEventListener('click', () => {
        const nextCls = D.getClase(el.dataset.pickClass);
        sendCmd({
          cmd: 'lobby_config',
          config: {
            claseId: nextCls.id,
            atributos: { ...nextCls.repartoSugerido },
            estiloCombate: nextCls.id === 'guerrero' ? 'defensa' : null
          }
        });
      });
    });

    root.querySelectorAll('[data-pick-color]').forEach((el) => {
      el.addEventListener('click', () => {
        sendCmd({
          cmd: 'lobby_config',
          config: { colorHex: el.dataset.pickColor, colorOscuro: el.dataset.pickDark }
        });
      });
    });

    root.querySelectorAll('[data-pick-style]').forEach((el) => {
      el.addEventListener('click', () => {
        sendCmd({ cmd: 'lobby_config', config: { estiloCombate: el.dataset.pickStyle } });
      });
    });
  }

  // ==========================================================================
  // VISTA 2: FICHA COMPLETA EN PARTIDA (4 PESTAÑAS)
  // ==========================================================================
  function renderCharacterSheet(root, st) {
    const h = st.hero;
    const stats = st.stats;
    const cls = D.getClase(h.claseId);
    const clsNom = D.getNombreClase ? D.getNombreClase(h.claseId, h.genero) : cls.nombre;

    $('hdr-name').textContent = `${h.nombre} · ${clsNom} Nv.${h.nivel}`;
    PA.drawPortrait($('hdr-portrait'), h, 0);

    const turnTxt = st.fase === 'victoria'
      ? '🏆 VICTORIA'
      : (st.isMyTurn ? '⚡ TU TURNO' : `⏳ ${esc(st.activeName)}`);

    const headerCard = `
      <section class="m-card ${st.isMyTurn ? 'my-turn' : ''}">
        <div class="turn-strip">
          <div>
            <div style="font-size:0.74rem;color:#94a3b8;">${esc(st.aventuraTitulo)} · Ronda ${st.ronda}</div>
            <div style="font-weight:700;font-size:0.96rem;color:#fffbeb;">❤️ ${h.pg}/${h.pgMax} PG · 🛡️ CA ${stats.ca} · 🪙 ${h.po} PO</div>
          </div>
          <span class="turn-badge ${st.isMyTurn ? 'active' : ''}">${turnTxt}</span>
        </div>

        <div class="res-row">
          <span class="res-chip ${h.movRestante > 0 ? 'ok' : 'used'}">👣 Mov: ${h.movRestante}/${stats.velocidad}</span>
          <span class="res-chip ${h.accionesRestantes > 0 ? 'ok' : 'used'}">⚔️ Acción: ${h.accionesRestantes}</span>
          <span class="res-chip ${!h.accionAdicionalUsada ? 'ok' : 'used'}">⚡ Adic: ${h.accionAdicionalUsada ? 0 : 1}</span>
          ${h.concentracion ? `<span class="res-chip ok">🔮 (C) ${esc(D.getConjuro(h.concentracion)?.nombre || '')}</span>` : ''}
          ${h.antorchaTurnos > 0 ? `<span class="res-chip ok">🔥 Antorcha (${h.antorchaTurnos}t)</span>` : ''}
        </div>

        ${st.targeting ? `
          <div class="target-banner">
            <strong>🎯 TOCA EN LA PIZARRA DIGITAL</strong>
            <span>${esc(st.targeting)}</span>
            <button type="button" class="btn-secondary red" data-cmd="cancel_target">✕ Cancelar apuntado</button>
          </div>
        ` : ''}
      </section>
    `;

    const tabsHtml = `
      <nav class="sheet-tabs">
        <button type="button" class="tab-btn ${activeTab === 'acciones' ? 'active' : ''}" data-tab="acciones">⚔️ Acciones</button>
        <button type="button" class="tab-btn ${activeTab === 'ficha' ? 'active' : ''}" data-tab="ficha">📜 Ficha</button>
        <button type="button" class="tab-btn ${activeTab === 'conjuros' ? 'active' : ''}" data-tab="conjuros">✨ Magia</button>
        <button type="button" class="tab-btn ${activeTab === 'equipo' ? 'active' : ''}" data-tab="equipo">🎒 Equipo</button>
      </nav>
    `;

    let bodyHtml = '';
    if (activeTab === 'acciones') bodyHtml = renderTabAcciones(st);
    else if (activeTab === 'ficha') bodyHtml = renderTabFicha(st);
    else if (activeTab === 'conjuros') bodyHtml = renderTabConjuros(st);
    else bodyHtml = renderTabEquipo(st);

    root.innerHTML = headerCard + tabsHtml + bodyHtml;

    // Retrato grande si estamos en la pestaña Ficha
    const bigCv = root.querySelector('#sheetPortrait');
    if (bigCv) PA.drawPortrait(bigCv, h, 0);

    // Eventos de pestañas
    root.querySelectorAll('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.tab;
        renderCharacterSheet(root, st);
      });
    });

    // Eventos de comandos
    bindActionButtons(root, st);
  }

  function renderTabAcciones(st) {
    const h = st.hero;
    const stats = st.stats;
    const ctx = st.ctx || {};
    const canAct = st.isMyTurn && (h.accionesRestantes > 0 || h.ataquesEnAccion > 0);
    const canMain = st.isMyTurn && h.accionesRestantes > 0;
    const canBonus = st.isMyTurn && !h.accionAdicionalUsada;
    const arma = D.getEquipo(h.armaId);
    const armaDist = h.armaDistanciaId ? D.getEquipo(h.armaDistanciaId) : (arma?.alcanceArrojadiza ? arma : null);

    const enemyBtns = (st.enemigosVisibles || []).map((e) => {
      const enRangoMele = e.dist <= (arma?.alcance || 1);
      const enRangoDist = armaDist && e.dist <= (armaDist.alcanceArrojadiza || armaDist.alcance || 6);
      const losTag = !e.los.visible ? '🚫 Sin LdV' : (e.los.cover ? '🛡️ +2 Cob' : '👁️ LdV');
      return `
        <div class="item-row">
          <div class="item-head">
            <span class="item-name">👹 ${esc(e.nombre)} (${e.pg}/${e.pgMax} PG · CA ${e.ca})</span>
            <span class="item-tag">${e.dist} cas. · ${losTag}</span>
          </div>
          <div class="btn-grid-2">
            <button type="button" class="btn-secondary gold" data-atk-id="${esc(e.id)}" data-atk-modo="principal" ${canAct && enRangoMele && e.los.visible ? '' : 'disabled'}>
              ⚔️ ${esc(arma?.nombre || 'Atacar')}
            </button>
            ${armaDist ? `
              <button type="button" class="btn-secondary cyan" data-atk-id="${esc(e.id)}" data-atk-modo="distancia" ${canAct && enRangoDist && e.los.visible ? '' : 'disabled'}>
                🏹 ${esc(armaDist.nombre)}
              </button>
            ` : (h.armaSecundariaId ? `
              <button type="button" class="btn-secondary gold" data-atk-id="${esc(e.id)}" data-atk-modo="secundaria" ${canBonus && enRangoMele && e.los.visible ? '' : 'disabled'}>
                🗡️ 2ª Arma (Adic.)
              </button>
            ` : '<span></span>')}
          </div>
        </div>
      `;
    }).join('');

    const doorBtns = (ctx.puertasAdyacentes || []).map((p) => {
      if (p.desbloqueada) {
        return `<button type="button" class="btn-secondary gold" data-door="${esc(p.id)}" data-door-act="${p.abierta ? 'cerrar' : 'abrir'}" ${st.isMyTurn && !h.puertaGratisUsada ? '' : 'disabled'}>🚪 ${p.abierta ? 'Cerrar' : 'Abrir'} puerta (Gratis)</button>`;
      }
      return `
        ${ctx.tieneHerramientas ? `<button type="button" class="btn-secondary gold" data-door="${esc(p.id)}" data-door-act="forzar" ${canMain ? '' : 'disabled'}>🗝️ Forzar cerradura (CD ${p.cd})</button>` : ''}
        <button type="button" class="btn-secondary red" data-door="${esc(p.id)}" data-door-act="derribar" ${canMain ? '' : 'disabled'}>💥 Derribar (CD ${p.cd + 2}, +2 alerta)</button>
      `;
    }).join('');

    const trapBtns = (ctx.trampasAdyacentes || []).map((tr) => `
      <button type="button" class="btn-secondary gold" data-disarm="${esc(tr.id)}" ${canMain && ctx.tieneHerramientas ? '' : 'disabled'}>
        🛠️ Desactivar ${esc(tr.nombre)} (CD ${tr.cd})
      </button>
    `).join('');

    return `
      <section class="m-card">
        <div class="sec-title"><span>⚔️ COMBATE Y MOVIMIENTO</span></div>
        <p style="font-size:0.76rem;color:#94a3b8;margin-bottom:8px;">Toca las casillas iluminadas en la pizarra para moverte (${h.movRestante} cas. restantes).</p>
        <div class="btn-grid-2">
          <button type="button" class="btn-secondary gold" data-cmd="start_attack" data-modo="principal" ${canAct ? '' : 'disabled'}>⚔️ Atacar (Pizarra)</button>
          ${armaDist ? `<button type="button" class="btn-secondary cyan" data-cmd="start_attack" data-modo="distancia" ${canAct ? '' : 'disabled'}>🏹 A distancia</button>` : ''}
          ${h.armaSecundariaId ? `<button type="button" class="btn-secondary gold" data-cmd="start_attack" data-modo="secundaria" ${canBonus ? '' : 'disabled'}>🗡️ 2ª Arma (Adic.)</button>` : ''}
          <button type="button" class="btn-secondary" data-cmd="correr" ${canMain ? '' : 'disabled'}>🏃 Correr (+${stats.velocidad})</button>
          <button type="button" class="btn-secondary" data-cmd="destrabarse" ${canMain ? '' : 'disabled'}>💨 Destrabarse</button>
          ${h.claseId === 'picaro' && h.nivel >= 2 ? `
            <button type="button" class="btn-secondary green" data-cmd="correr_adic" ${canBonus ? '' : 'disabled'}>⚡ Correr Astuto (Adic.)</button>
            <button type="button" class="btn-secondary green" data-cmd="destrabar_adic" ${canBonus ? '' : 'disabled'}>⚡ Destrabar Astuto (Adic.)</button>
          ` : ''}
        </div>
      </section>

      ${enemyBtns ? `
        <section class="m-card">
          <div class="sec-title"><span>👹 ENEMIGOS EN TABLERO</span></div>
          <div class="item-list">${enemyBtns}</div>
        </section>
      ` : ''}

      <section class="m-card">
        <div class="sec-title">
          <span>🧭 EXPLORACIÓN</span>
          <span>${ctx.salaActual ? esc(ctx.salaActual.nombre) : ''} ${ctx.iluminadoAqui ? '💡' : '🌑 Oscuro'}</span>
        </div>
        <div class="item-list">
          ${doorBtns}
          ${trapBtns}
          <div class="btn-grid-2">
            <button type="button" class="btn-secondary" data-cmd="search_traps" ${canMain ? '' : 'disabled'}>⚠️ Buscar Trampas</button>
            <button type="button" class="btn-secondary" data-cmd="search_secret" ${canMain ? '' : 'disabled'}>🔎 Puerta Secreta</button>
          </div>
          ${ctx.puedeBuscarTesoro ? `
            <button type="button" class="btn-secondary gold" data-cmd="search_treasure" ${canMain ? '' : 'disabled'}>
              💎 Buscar Tesoro en sala ${ctx.tieneCofreEnSala ? '(+4 Cofre)' : ''}
            </button>
          ` : ''}
        </div>
      </section>

      <button type="button" class="btn-primary" data-cmd="end_turn" ${st.isMyTurn ? '' : 'disabled'}>⏭️ Terminar Mi Turno</button>
    `;
  }

  function renderTabFicha(st) {
    const h = st.hero;
    const stats = st.stats;
    const cls = D.getClase(h.claseId);
    const nextLv = D.getReglas().niveles.find((n) => n.nivel === h.nivel + 1);
    const pxTxt = nextLv ? `${h.px} / ${nextLv.px} PX` : `${h.px} PX (MÁX)`;

    const habsHtml = cls.habilidades.map((hb) => {
      const unlocked = h.nivel >= hb.nivel;
      const used = Boolean(h.habilidadesUsadas && h.habilidadesUsadas[hb.id]);
      let actionBtn = '';
      if (unlocked && ['tomar_aliento', 'oleada_accion', 'recuperacion_arcana', 'expulsar_no_muertos'].includes(hb.id)) {
        const disabled = !st.isMyTurn || used ||
          (hb.id === 'tomar_aliento' && h.accionAdicionalUsada) ||
          (hb.id === 'expulsar_no_muertos' && h.accionesRestantes <= 0) ||
          (hb.id === 'recuperacion_arcana' && st.fase === 'combate');
        actionBtn = `<button type="button" class="btn-secondary green" data-ability="${esc(hb.id)}" ${disabled ? 'disabled' : ''}>${used ? '✓ Usada (1/misión)' : `Usar ${esc(hb.nombre)}`}</button>`;
      }
      return `
        <div class="item-row ${unlocked ? '' : 'locked'}">
          <div class="item-head">
            <span class="item-name">${unlocked ? '★' : '🔒'} ${esc(hb.nombre)}</span>
            <span class="item-tag">Nv. ${hb.nivel}</span>
          </div>
          <p class="item-desc">${esc(hb.desc)}</p>
          ${actionBtn}
        </div>
      `;
    }).join('');

    const mejoraNv4Html = h.mejoraNivel4Pendiente ? `
      <section class="m-card my-turn">
        <div class="sec-title"><span>⭐ MEJORA DE ATRIBUTO (NV. 4)</span></div>
        <p class="item-desc" style="margin-bottom:8px;">Elige dos atributos para sumar +1 a cada uno:</p>
        <div class="btn-grid-2">
          <select id="selAttr1" class="input">${D.getReglas().atributos.map((a) => `<option value="${a.id}">${a.id} (${modStr(h.atributos[a.id])})</option>`).join('')}</select>
          <select id="selAttr2" class="input">${D.getReglas().atributos.map((a, i) => `<option value="${a.id}" ${i === 1 ? 'selected' : ''}>${a.id} (${modStr(h.atributos[a.id])})</option>`).join('')}</select>
        </div>
        <button type="button" class="btn-primary" style="margin-top:8px;" data-cmd="apply_lv4">Aplicar +1 / +1</button>
      </section>
    ` : '';

    return `
      ${mejoraNv4Html}
      <section class="m-card">
        <div class="hero-top-row">
          <canvas id="sheetPortrait" class="big-portrait" width="128" height="128"></canvas>
          <div>
            <div style="font-size:1.05rem;font-weight:700;color:#fffbeb;">${esc(h.nombre)}</div>
            <div style="font-size:0.82rem;color:#f5c236;font-weight:700;">${esc(cls.nombre)} · Nivel ${h.nivel}</div>
            <div style="font-size:0.76rem;color:#94a3b8;">⭐ ${pxTxt} · 🪙 ${h.po} PO</div>
          </div>
        </div>

        <div class="vitals-grid">
          <div class="vital-box"><div class="vital-label">PG</div><div class="vital-val">${h.pg}/${h.pgMax}</div></div>
          <div class="vital-box"><div class="vital-label">CA</div><div class="vital-val">${stats.ca}</div></div>
          <div class="vital-box"><div class="vital-label">Vel.</div><div class="vital-val">${stats.velocidad}</div></div>
          <div class="vital-box"><div class="vital-label">BC</div><div class="vital-val">+${stats.bc}</div></div>
        </div>

        <div class="attrs-grid">
          ${D.getReglas().atributos.map((a) => `
            <div class="attr-box" title="${esc(a.desc)}">
              <div class="attr-id">${a.id}</div>
              <div class="attr-mod">${modStr(h.atributos[a.id])}</div>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="m-card">
        <div class="sec-title"><span>🛡️ RASGOS DE ${esc(cls.nombre)}</span></div>
        <div class="item-list">${habsHtml}</div>
      </section>
    `;
  }

  function renderTabConjuros(st) {
    const h = st.hero;
    const stats = st.stats;
    const cls = D.getClase(h.claseId);

    // Pergaminos en inventario (cualquier clase puede usarlos!)
    const scrolls = (h.inventario || [])
      .map((it, idx) => ({ ...it, invIdx: idx }))
      .filter((it) => it.id === 'pergamino_magico' && it.conjuroId);

    if (!cls.lanzador && scrolls.length === 0) {
      return `
        <section class="m-card" style="text-align:center;padding:22px 14px;">
          <div style="font-size:2rem;margin-bottom:6px;">⚔️</div>
          <div style="font-weight:700;color:#fffbeb;">${esc(cls.nombre)} no lanza conjuros</div>
          <p class="item-desc" style="margin-top:4px;">Si encuentras un Pergamino Mágico buscando tesoros, podrás lanzarlo desde aquí sin gastar espacios.</p>
        </section>
      `;
    }

    const maxSpellLv = h.nivel >= 5 ? 3 : (h.nivel >= 3 ? 2 : 1);
    const slotsHtml = cls.lanzador ? `
      <div class="slots-row">
        ${[1, 2, 3].filter((lv) => (stats.espaciosMax[lv] || 0) > 0).map((lv) => {
          const max = stats.espaciosMax[lv] || 0;
          const used = h.espaciosUsados[lv] || 0;
          const gems = Array.from({ length: max }, (_, i) => `<i class="gem ${i < (max - used) ? '' : 'used'}"></i>`).join('');
          return `<div class="slot-group">Nv.${lv}: ${gems}</div>`;
        }).join('')}
        <div class="slot-group">CD ${stats.cdConjuro} · Atq +${stats.ataqueMagico}</div>
      </div>
    ` : '';

    const classSpells = cls.lanzador
      ? D.listarConjuros({ clase: cls.id, maxNivel: maxSpellLv }).filter((sp) => sp.nivel > 0 || h.trucos.includes(sp.id))
      : [];

    const spellsHtml = classSpells.map((sp) => {
      const availSlots = sp.nivel === 0 ? 99 : ((stats.espaciosMax[sp.nivel] || 0) - (h.espaciosUsados[sp.nivel] || 0));
      const isReaction = sp.tipoAccion === 'reaccion';
      const canCast = st.isMyTurn && !isReaction && availSlots > 0 &&
        (sp.tipoAccion === 'adicional' ? !h.accionAdicionalUsada : h.accionesRestantes > 0) &&
        !(sp.soloFueraCombate && st.fase === 'combate');
      const lvTag = sp.nivel === 0 ? 'Truco' : `Nv. ${sp.nivel}`;
      const actTag = sp.tipoAccion === 'adicional' ? 'Acc. Adic.' : (isReaction ? 'Reacción auto' : 'Acción');

      return `
        <div class="item-row">
          <div class="item-head">
            <span class="item-name">${sp.icono} ${esc(sp.nombre)} ${sp.concentracion ? '(C)' : ''}</span>
            <span class="item-tag">${lvTag} · ${actTag}</span>
          </div>
          <p class="item-desc">${esc(sp.desc)}</p>
          ${isReaction
            ? '<span style="font-size:0.72rem;color:#86efac;">✓ Se activa automáticamente al ser atacado</span>'
            : `<button type="button" class="btn-secondary cyan" data-spell="${esc(sp.id)}" ${canCast ? '' : 'disabled'}>✨ Lanzar ${esc(sp.nombre)}</button>`
          }
        </div>
      `;
    }).join('');

    const scrollsHtml = scrolls.length ? `
      <section class="m-card">
        <div class="sec-title"><span>📜 PERGAMINOS MÁGICOS</span></div>
        <div class="item-list">
          ${scrolls.map((sc) => {
            const sp = D.getConjuro(sc.conjuroId);
            return `
              <div class="item-row">
                <div class="item-head">
                  <span class="item-name">📜 ${esc(sp?.nombre || sc.conjuroId)}</span>
                  <span class="item-tag">1 uso · Sin maná</span>
                </div>
                <p class="item-desc">${esc(sp?.desc || '')}</p>
                <button type="button" class="btn-secondary gold" data-scroll-spell="${esc(sc.conjuroId)}" data-scroll-idx="${sc.invIdx}" ${st.isMyTurn && h.accionesRestantes > 0 ? '' : 'disabled'}>✨ Leer Pergamino</button>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    ` : '';

    return `
      ${scrollsHtml}
      ${cls.lanzador ? `
        <section class="m-card">
          <div class="sec-title"><span>✨ GRIMORIO DE ${esc(cls.nombre)}</span></div>
          ${slotsHtml}
          <div class="item-list">${spellsHtml}</div>
        </section>
      ` : ''}
    `;
  }

  function renderTabEquipo(st) {
    const h = st.hero;
    const eqSlots = [
      { label: 'Arma Principal', id: h.armaId },
      { label: '2ª Arma', id: h.armaSecundariaId },
      { label: 'A Distancia', id: h.armaDistanciaId },
      { label: 'Armadura', id: h.armaduraId },
      { label: 'Escudo', id: h.escudoId },
      { label: 'Accesorio', id: h.accesorioId }
    ].filter((s) => s.id);

    const equippedHtml = eqSlots.map((s) => {
      const it = D.getEquipo(s.id);
      if (!it) return '';
      return `
        <div class="item-row">
          <div class="item-head">
            <span class="item-name">${it.icono || '⚔️'} ${esc(it.nombre)}</span>
            <span class="item-tag">${esc(s.label)}</span>
          </div>
          <p class="item-desc">${esc(it.desc)}</p>
        </div>
      `;
    }).join('');

    const bagHtml = (h.inventario || []).map((it, idx) => {
      const def = D.getEquipo(it.id);
      const name = it.nombreCustom || def?.nombre || it.id;
      const qtyTxt = it.usos !== undefined ? `${it.usos} usos` : `×${it.cantidad || 1}`;
      let btn = '';
      if (it.id === 'pocion_curacion') {
        btn = `<button type="button" class="btn-secondary green" data-use-item="${idx}" ${st.isMyTurn && !h.accionAdicionalUsada ? '' : 'disabled'}>🧪 Beber (Acc. Adic.)</button>`;
      } else if (it.id === 'antorcha') {
        btn = `<button type="button" class="btn-secondary gold" data-use-item="${idx}" ${st.isMyTurn ? '' : 'disabled'}>🔥 Encender Antorcha</button>`;
      } else if (it.id === 'kit_sanador') {
        btn = `<button type="button" class="btn-secondary green" data-use-item="${idx}" ${st.isMyTurn && h.accionesRestantes > 0 ? '' : 'disabled'}>🩹 Estabilizar Aliado</button>`;
      } else if (def && ['arma', 'armadura', 'escudo', 'accesorio'].includes(def.categoria)) {
        btn = `<button type="button" class="btn-secondary cyan" data-equip-item="${idx}">🔄 Equipar</button>`;
      }
      return `
        <div class="item-row">
          <div class="item-head">
            <span class="item-name">${def?.icono || '🎒'} ${esc(name)}</span>
            <span class="item-tag">${esc(qtyTxt)}</span>
          </div>
          ${def ? `<p class="item-desc">${esc(def.desc)}</p>` : ''}
          ${btn}
        </div>
      `;
    }).join('') || '<p class="item-desc">Mochila vacía.</p>';

    return `
      <section class="m-card">
        <div class="sec-title"><span>🛡️ EQUIPADO</span><span>🪙 ${h.po} PO</span></div>
        <div class="item-list">${equippedHtml}</div>
      </section>
      <section class="m-card">
        <div class="sec-title"><span>🎒 MOCHILA Y CONSUMIBLES</span></div>
        <div class="item-list">${bagHtml}</div>
      </section>
    `;
  }

  function bindActionButtons(root, st) {
    root.querySelectorAll('[data-cmd]').forEach((b) => {
      b.addEventListener('click', () => {
        const c = b.dataset.cmd;
        if (c === 'start_attack') sendCmd({ cmd: 'start_attack', modo: b.dataset.modo });
        else if (c === 'correr_adic') sendCmd({ cmd: 'correr', adicional: true });
        else if (c === 'destrabar_adic') sendCmd({ cmd: 'destrabarse', adicional: true });
        else if (c === 'apply_lv4') {
          const a1 = root.querySelector('#selAttr1')?.value;
          const a2 = root.querySelector('#selAttr2')?.value;
          sendCmd({ cmd: 'mejora_nv4', attr1: a1, attr2: a2 });
        } else {
          sendCmd({ cmd: c });
        }
      });
    });

    root.querySelectorAll('[data-atk-id]').forEach((b) => {
      b.addEventListener('click', () => sendCmd({ cmd: 'attack_target', targetId: b.dataset.atkId, modo: b.dataset.atkModo }));
    });
    root.querySelectorAll('[data-spell]').forEach((b) => {
      b.addEventListener('click', () => sendCmd({ cmd: 'cast_spell', spellId: b.dataset.spell }));
    });
    root.querySelectorAll('[data-scroll-spell]').forEach((b) => {
      b.addEventListener('click', () => sendCmd({ cmd: 'cast_spell', spellId: b.dataset.scrollSpell, invIdx: Number(b.dataset.scrollIdx) }));
    });
    root.querySelectorAll('[data-ability]').forEach((b) => {
      b.addEventListener('click', () => sendCmd({ cmd: 'ability', habId: b.dataset.ability }));
    });
    root.querySelectorAll('[data-use-item]').forEach((b) => {
      b.addEventListener('click', () => sendCmd({ cmd: 'use_item', invIdx: Number(b.dataset.useItem) }));
    });
    root.querySelectorAll('[data-equip-item]').forEach((b) => {
      b.addEventListener('click', () => sendCmd({ cmd: 'equipar', invIdx: Number(b.dataset.equipItem) }));
    });
    root.querySelectorAll('[data-door]').forEach((b) => {
      b.addEventListener('click', () => sendCmd({ cmd: 'door', doorId: b.dataset.door, accion: b.dataset.doorAct }));
    });
    root.querySelectorAll('[data-disarm]').forEach((b) => {
      b.addEventListener('click', () => sendCmd({ cmd: 'disarm_trap', trapId: b.dataset.disarm }));
    });
  }

  // ==========================================================================
  // CONEXIÓN CON SALA MÓVIL
  // ==========================================================================
  function init() {
    const urlInfo = window.AulaMovil.leerParametrosUrl();
    if (urlInfo.codigoSala) $('inp-code').value = urlInfo.codigoSala;
    const savedName = localStorage.getItem(NAME_KEY);
    if (savedName) $('inp-name').value = savedName;

    const cfg = window.AulaMovilConfig.obtenerConfig(urlInfo.overrides);
    $('transport-badge').textContent = `${cfg.transporteEfectivo.toUpperCase()} · Sin P2P`;

    $('btn-privacy').addEventListener('click', () => {
      privacidad = !privacidad;
      $('privacy-shield').classList.toggle('hidden', !privacidad);
    });
    $('privacy-shield').addEventListener('click', () => {
      privacidad = false;
      $('privacy-shield').classList.add('hidden');
    });

    $('join-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const code = $('inp-code').value.trim().toUpperCase();
      const name = $('inp-name').value.trim();
      if (!code || !name) return;

      try { localStorage.setItem(NAME_KEY, name); } catch (_) {}
      const stBanner = $('join-status');
      stBanner.textContent = 'Conectando a la sala...';
      stBanner.className = 'status-banner';
      stBanner.classList.remove('hidden');
      $('btn-join').disabled = true;

      try {
        mando = await window.AulaMovil.conectarMando({ codigoSala: code });
        mando.onEstado(updateConn);
        mando.onVista(renderVista);
        mando.onBienvenida((jugador, salaInfo) => {
          $('join-screen').classList.add('hidden');
          $('mando-header').classList.remove('hidden');
          $('game-view').classList.remove('hidden');
          $('hdr-room').textContent = `SALA ${salaInfo.codigoSala}`;
          $('hdr-name').textContent = jugador.nombre;
        });
        mando.onRechazado((motivo) => {
          stBanner.textContent = motivo;
          stBanner.className = 'status-banner error';
          $('btn-join').disabled = false;
        });
        mando.onSalaCerrada(() => {
          alert('La sala se ha cerrado en la pizarra.');
          location.reload();
        });
        await mando.unirse({ nombre: name, avatar: '⚔️' });
      } catch (err) {
        stBanner.textContent = err.message || 'Error de conexión';
        stBanner.className = 'status-banner error';
        $('btn-join').disabled = false;
      }
    });
  }

  init();
})();
