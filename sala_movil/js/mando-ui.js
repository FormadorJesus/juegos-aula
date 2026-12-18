/**
 * sala_movil/js/mando-ui.js
 * Controlador universal de interfaz móvil para cualquier juego de `juegos-aula`.
 */
(function () {
  'use strict';

  const AVATARES = ['🦊', '🦉', '🐉', '🦁', '🐼', '🐙', '🦄', '🐸', '🚀', '⚡', '🛡️', '🎯'];
  const QUIZ_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b'];
  const QUIZ_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const NAME_STORAGE_KEY = 'aula_movil_ultimo_nombre';
  const AVATAR_STORAGE_KEY = 'aula_movil_ultimo_avatar';

  const $ = (id) => document.getElementById(id);

  let mando = null;
  let avatarElegido = AVATARES[0];
  let timerInterval = null;
  let privacidadActiva = false;
  let seleccionActual = [];
  let enviando = false;

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function vibrar(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms || 16);
    } catch (_) {}
  }

  function mostrarAvisoAcceso(texto, esError) {
    const el = $('join-status');
    el.textContent = texto;
    el.className = 'status-banner' + (esError ? ' error' : '');
    el.classList.remove('hidden');
  }

  function actualizarEstadoHeader(estado, detalle) {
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

  function iniciarTemporizador(segundos) {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    const wrap = $('timer-wrap');
    const fill = $('timer-fill');
    if (!segundos || segundos <= 0) {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    const inicio = Date.now();
    const totalMs = segundos * 1000;
    fill.style.width = '100%';

    timerInterval = setInterval(() => {
      const pct = Math.max(0, 100 - ((Date.now() - inicio) / totalMs) * 100);
      fill.style.width = pct.toFixed(1) + '%';
      if (pct <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }, 150);
  }

  async function enviarRespuesta(payload) {
    if (!mando || enviando) return;
    enviando = true;
    vibrar(22);
    try {
      await mando.enviarAccion(payload);
    } catch (err) {
      alert('No se pudo enviar tu jugada. Comprueba la Wi-Fi e inténtalo de nuevo.');
    } finally {
      enviando = false;
    }
  }

  function renderManoPrivadaHtml(mano) {
    if (!mano || !Array.isArray(mano.cartas) || mano.cartas.length === 0) return '';
    return `
      <div class="private-hand-box">
        <div class="private-hand-label">
          <span>${esc(mano.etiqueta || '🔒 Tus cartas secretas')}</span>
          ${mano.fichas !== undefined ? `<span>💰 ${esc(mano.fichas)}</span>` : ''}
        </div>
        <div class="playing-cards-row">
          ${mano.cartas.map((c) => {
            const esRoja = c.rojo !== undefined ? Boolean(c.rojo) : (c.palo === '♥' || c.palo === '♦');
            return `
              <div class="playing-card ${esRoja ? 'red' : ''}">
                <div class="pc-corner"><span>${esc(c.valor)}</span><span>${esc(c.palo)}</span></div>
                <div class="pc-center">${esc(c.palo)}</div>
                <div class="pc-corner bottom"><span>${esc(c.valor)}</span><span>${esc(c.palo)}</span></div>
              </div>
            `;
          }).join('')}
        </div>
        ${mano.pie ? `<div class="private-hand-foot">${esc(mano.pie)}</div>` : ''}
      </div>
    `;
  }

  function renderVista(vista) {
    if (!vista || typeof vista !== 'object') return;
    seleccionActual = [];
    enviando = false;
    iniciarTemporizador(vista.tiempoSegundos || 0);

    const outer = $('game-view');
    const handHtml = renderManoPrivadaHtml(vista.manoPrivada);
    outer.innerHTML = `${handHtml}<div id="game-view-body" style="display:flex;flex-direction:column;flex:1;"></div>`;
    const root = $('game-view-body');
    const tipo = vista.tipo || 'espera';

    // 1. ESPERA
    if (tipo === 'espera') {
      root.innerHTML = `
        <div class="wait-panel">
          <div class="wait-icon">${esc(vista.icono || (vista.bloqueado ? '🔒' : '👀'))}</div>
          <h2>${esc(vista.titulo || 'Mira la pizarra')}</h2>
          <p>${esc(vista.subtitulo || 'Esperando a la siguiente ronda...')}</p>
        </div>
      `;
      return;
    }

    // 2. RESULTADO PERSONAL
    if (tipo === 'resultado') {
      const clase = vista.exito === true ? 'win' : (vista.exito === false ? 'lose' : '');
      const statsHtml = Array.isArray(vista.estadisticas) && vista.estadisticas.length > 0
        ? `<div class="result-stats">${vista.estadisticas.map((s) => `<div class="stat-chip"><strong>${esc(s.valor)}</strong> ${esc(s.etiqueta)}</div>`).join('')}</div>`
        : '';
      root.innerHTML = `
        <div class="result-card ${clase}">
          <div style="font-size:3.2rem;margin-bottom:8px;">${esc(vista.icono || (vista.exito ? '🏆' : '✨'))}</div>
          <h2>${esc(vista.titulo || 'Resultado de la ronda')}</h2>
          ${vista.puntos ? `<div class="result-delta">${esc(vista.puntos)}</div>` : ''}
          ${vista.mensaje ? `<p style="margin-top:12px;color:#cbd5e1;">${esc(vista.mensaje)}</p>` : ''}
          ${statsHtml}
        </div>
      `;
      return;
    }

    // 3. CARTAS SECRETAS
    if (tipo === 'cartas') {
      const items = Array.isArray(vista.items) ? vista.items : [];
      const minSel = Math.max(1, Number(vista.minSeleccion) || 1);
      const maxSel = Math.max(minSel, Number(vista.maxSeleccion) || 1);
      const confirmar = vista.confirmar !== false;

      root.innerHTML = `
        <div class="view-head">
          <h2>${esc(vista.titulo || 'Tu mano secreta')}</h2>
          <p>${esc(vista.subtitulo || (maxSel > 1 ? `Elige entre ${minSel} y ${maxSel} cartas` : 'Toca una carta para seleccionarla en secreto'))}</p>
        </div>
        <div class="cards-grid" id="cards-grid">
          ${items.map((c) => `
            <button type="button" class="secret-card" data-card-id="${esc(c.id)}"
              style="border-top-color:${esc(c.color || '#38bdf8')}" ${c.deshabilitada ? 'disabled' : ''}>
              <div class="card-top">
                <span class="card-icon">${esc(c.icono || '🃏')}</span>
                ${c.badge !== undefined && c.badge !== '' ? `<span class="card-badge">${esc(c.badge)}</span>` : ''}
              </div>
              <div class="card-title">${esc(c.titulo || c.id)}</div>
              ${c.detalle ? `<div class="card-detail">${esc(c.detalle)}</div>` : ''}
              <span class="card-check">✓</span>
            </button>
          `).join('')}
        </div>
        ${confirmar ? `
          <div class="confirm-bar">
            <div class="selection-hint" id="sel-hint">Selecciona ${minSel === maxSel ? minSel : `${minSel}–${maxSel}`} para confirmar</div>
            <button type="button" class="btn-primary" id="btn-confirm" disabled>
              ${esc(vista.textoConfirmar || '🔒 Confirmar jugada secreta')}
            </button>
          </div>
        ` : ''}
      `;

      const confirmBtn = $('btn-confirm');
      const hintEl = $('sel-hint');

      root.querySelectorAll('.secret-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.cardId;
          vibrar(12);
          const idx = seleccionActual.indexOf(id);
          if (idx !== -1) {
            seleccionActual.splice(idx, 1);
          } else {
            if (maxSel === 1) {
              seleccionActual = [id];
            } else if (seleccionActual.length < maxSel) {
              seleccionActual.push(id);
            } else {
              seleccionActual.shift();
              seleccionActual.push(id);
            }
          }

          root.querySelectorAll('.secret-card').forEach((b) => {
            b.classList.toggle('selected', seleccionActual.includes(b.dataset.cardId));
          });

          if (!confirmar && seleccionActual.length >= minSel) {
            enviarRespuesta({
              tipo: 'cartas',
              rondaId: vista.rondaId,
              seleccion: [...seleccionActual],
              valor: maxSel === 1 ? seleccionActual[0] : [...seleccionActual]
            });
            return;
          }

          if (confirmBtn) {
            const ok = seleccionActual.length >= minSel && seleccionActual.length <= maxSel;
            confirmBtn.disabled = !ok;
            if (hintEl) {
              hintEl.textContent = ok
                ? `Listo (${seleccionActual.length} seleccionada${seleccionActual.length > 1 ? 's' : ''}) — Pulsa para enviar en secreto`
                : `Te falta elegir (${seleccionActual.length}/${minSel})`;
            }
          }
        });
      });

      if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
          if (seleccionActual.length < minSel) return;
          confirmBtn.disabled = true;
          confirmBtn.textContent = 'Enviando...';
          enviarRespuesta({
            tipo: 'cartas',
            rondaId: vista.rondaId,
            seleccion: [...seleccionActual],
            valor: maxSel === 1 ? seleccionActual[0] : [...seleccionActual]
          });
        });
      }
      return;
    }

    // 4. BOTONES DE ACCIÓN
    if (tipo === 'botones') {
      const items = Array.isArray(vista.items) ? vista.items : [];
      const confirmar = Boolean(vista.confirmar);
      const singleCol = vista.columnas === 1;

      root.innerHTML = `
        <div class="view-head">
          <h2>${esc(vista.titulo || 'Elige tu acción')}</h2>
          ${vista.subtitulo ? `<p>${esc(vista.subtitulo)}</p>` : ''}
        </div>
        <div class="action-grid ${singleCol ? 'single-col' : ''}">
          ${items.map((b) => `
            <button type="button" class="pad-btn" data-btn-id="${esc(b.id)}"
              style="border-color:${esc(b.color || 'rgba(148,163,184,0.45)')};background:${esc(b.fondo || '#16243d')}"
              ${b.deshabilitado ? 'disabled' : ''}>
              ${b.icono ? `<span class="pad-icon">${esc(b.icono)}</span>` : ''}
              <span class="pad-title">${esc(b.titulo || b.id)}</span>
              ${b.subtitulo ? `<span class="pad-sub">${esc(b.subtitulo)}</span>` : ''}
            </button>
          `).join('')}
        </div>
        ${confirmar ? `
          <div class="confirm-bar">
            <button type="button" class="btn-primary" id="btn-confirm" disabled>🔒 Confirmar acción</button>
          </div>
        ` : ''}
      `;

      const confirmBtn = $('btn-confirm');
      root.querySelectorAll('.pad-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.btnId;
          vibrar(14);
          seleccionActual = [id];
          root.querySelectorAll('.pad-btn').forEach((b) => b.classList.toggle('selected', b === btn));
          if (!confirmar) {
            enviarRespuesta({ tipo: 'botones', rondaId: vista.rondaId, valor: id, seleccion: [id] });
          } else if (confirmBtn) {
            confirmBtn.disabled = false;
          }
        });
      });

      if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
          if (!seleccionActual.length) return;
          confirmBtn.disabled = true;
          enviarRespuesta({ tipo: 'botones', rondaId: vista.rondaId, valor: seleccionActual[0], seleccion: [...seleccionActual] });
        });
      }
      return;
    }

    // 5. QUIZ / BANCO DE EJERCICIOS (4 OPCIONES)
    if (tipo === 'quiz') {
      const opciones = Array.isArray(vista.opciones) ? vista.opciones : [];
      root.innerHTML = `
        <div class="view-head">
          <h2>${esc(vista.titulo || 'Responde en secreto')}</h2>
          ${vista.subtitulo ? `<p>${esc(vista.subtitulo)}</p>` : ''}
        </div>
        ${vista.enunciado ? `<div class="quiz-prompt">${esc(vista.enunciado)}</div>` : ''}
        <div class="action-grid single-col">
          ${opciones.map((txt, idx) => `
            <button type="button" class="pad-btn quiz-opt" data-idx="${idx}"
              style="background:${QUIZ_COLORS[idx % QUIZ_COLORS.length]}22;border-color:${QUIZ_COLORS[idx % QUIZ_COLORS.length]}">
              <span class="quiz-letter" style="background:${QUIZ_COLORS[idx % QUIZ_COLORS.length]};color:#080f1d;">
                ${QUIZ_LETTERS[idx] || idx + 1}
              </span>
              <span class="pad-title" style="font-size:1rem;">${esc(txt)}</span>
            </button>
          `).join('')}
        </div>
      `;

      root.querySelectorAll('.quiz-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          root.querySelectorAll('.quiz-opt').forEach((b) => { b.disabled = true; });
          btn.classList.add('selected');
          enviarRespuesta({
            tipo: 'quiz',
            rondaId: vista.rondaId,
            indice: idx,
            valor: opciones[idx]
          });
        });
      });
      return;
    }

    // 6. NÚMERO / APUESTA / SUBASTA SECRETA
    if (tipo === 'numero') {
      const min = vista.min !== undefined ? Number(vista.min) : 0;
      const max = vista.max !== undefined ? Number(vista.max) : 100;
      const paso = vista.paso !== undefined ? Number(vista.paso) : 1;
      let val = vista.inicial !== undefined ? Number(vista.inicial) : min;

      root.innerHTML = `
        <div class="view-head">
          <h2>${esc(vista.titulo || 'Elige un número en secreto')}</h2>
          ${vista.subtitulo ? `<p>${esc(vista.subtitulo)}</p>` : ''}
        </div>
        <div class="num-box">
          <div class="num-stepper">
            <button type="button" class="step-btn" id="num-minus">−</button>
            <input type="number" class="num-display" id="num-input" value="${val}" min="${min}" max="${max}" step="${paso}" />
            <button type="button" class="step-btn" id="num-plus">+</button>
          </div>
          ${vista.slider !== false && Number.isFinite(min) && Number.isFinite(max) && max > min
            ? `<input type="range" class="range-slider" id="num-slider" min="${min}" max="${max}" step="${paso}" value="${val}" />`
            : ''}
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:#94a3b8;">
            <span>Mín: ${min}</span>
            <span>${esc(vista.unidad || '')}</span>
            <span>Máx: ${max}</span>
          </div>
        </div>
        <div class="confirm-bar">
          <button type="button" class="btn-primary" id="btn-confirm">${esc(vista.textoConfirmar || '🔒 Enviar cifra secreta')}</button>
        </div>
      `;

      const inp = $('num-input');
      const slider = $('num-slider');

      function sync(v) {
        val = Math.min(max, Math.max(min, Number(v) || 0));
        inp.value = String(val);
        if (slider) slider.value = String(val);
      }

      $('num-minus').addEventListener('click', () => { vibrar(10); sync(val - paso); });
      $('num-plus').addEventListener('click', () => { vibrar(10); sync(val + paso); });
      inp.addEventListener('input', () => sync(inp.value));
      if (slider) slider.addEventListener('input', () => sync(slider.value));

      $('btn-confirm').addEventListener('click', () => {
        $('btn-confirm').disabled = true;
        enviarRespuesta({ tipo: 'numero', rondaId: vista.rondaId, valor: val });
      });
      return;
    }

    // 7. TEXTO SECRETO
    if (tipo === 'texto') {
      root.innerHTML = `
        <div class="view-head">
          <h2>${esc(vista.titulo || 'Escribe tu respuesta secreta')}</h2>
          ${vista.subtitulo ? `<p>${esc(vista.subtitulo)}</p>` : ''}
        </div>
        <div class="num-box">
          <input type="text" class="input" id="txt-secret"
            maxlength="${Number(vista.maxLength) || 80}"
            placeholder="${esc(vista.placeholder || 'Escribe aquí...')}" autocomplete="off" />
        </div>
        <div class="confirm-bar">
          <button type="button" class="btn-primary" id="btn-confirm" disabled>${esc(vista.textoConfirmar || '🔒 Enviar respuesta')}</button>
        </div>
      `;
      const inp = $('txt-secret');
      const btn = $('btn-confirm');
      inp.addEventListener('input', () => {
        btn.disabled = inp.value.trim().length === 0;
      });
      btn.addEventListener('click', () => {
        const texto = inp.value.trim();
        if (!texto) return;
        btn.disabled = true;
        enviarRespuesta({ tipo: 'texto', rondaId: vista.rondaId, valor: texto });
      });
    }
  }

  async function conectarYEntrar(codigo, nombre) {
    const btn = $('btn-join');
    btn.disabled = true;
    btn.textContent = 'Conectando por HTTPS...';
    mostrarAvisoAcceso('Conectando con la pizarra sin P2P...', false);

    try {
      localStorage.setItem(NAME_STORAGE_KEY, nombre);
      localStorage.setItem(AVATAR_STORAGE_KEY, avatarElegido);
    } catch (_) {}

    try {
      if (mando) mando.desconectar();
      mando = await window.AulaMovil.conectarMando({ codigoSala: codigo });

      mando.onEstado((st, detail) => actualizarEstadoHeader(st, detail));

      mando.onBienvenida((jugador, sala) => {
        $('join-screen').classList.add('hidden');
        $('mando-header').classList.remove('hidden');
        $('game-view').classList.remove('hidden');

        $('hdr-avatar').textContent = jugador.avatar || avatarElegido;
        $('hdr-avatar').style.borderColor = jugador.color || '#38bdf8';
        $('hdr-name').textContent = jugador.nombre;
        $('hdr-room').textContent = `${sala.tituloJuego} · ${sala.codigoSala}`;
        actualizarEstadoHeader('conectado');
      });

      mando.onVista((vista) => renderVista(vista));

      mando.onRechazado((motivo) => {
        btn.disabled = false;
        btn.textContent = 'Entrar a la sala';
        mostrarAvisoAcceso(motivo, true);
      });

      mando.onExpulsado((motivo) => {
        $('mando-header').classList.add('hidden');
        $('game-view').classList.add('hidden');
        $('join-screen').classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Entrar a la sala';
        mostrarAvisoAcceso(motivo, true);
      });

      mando.onSalaCerrada(() => {
        renderVista({
          tipo: 'espera',
          icono: '🏁',
          titulo: 'Partida finalizada',
          subtitulo: 'El docente ha cerrado esta sala. Puedes escanear el próximo QR cuando quieras.'
        });
      });

      await mando.unirse({ nombre, avatar: avatarElegido });
      mostrarAvisoAcceso('Esperando confirmación de la pizarra...', false);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Entrar a la sala';
      mostrarAvisoAcceso(`Error: ${err.message || 'No se pudo conectar'}`, true);
    }
  }

  async function init() {
    await window.AulaMovil.listo();
    const urlInfo = window.AulaMovil.leerParametrosUrl();
    const cfg = window.AulaMovilConfig.obtenerConfig(urlInfo.overrides);

    $('transport-badge').textContent = `HTTPS 443 · ${cfg.transporteEfectivo.toUpperCase()} · Sin P2P`;

    if (urlInfo.codigoSala) {
      $('inp-code').value = urlInfo.codigoSala;
    }

    try {
      const savedName = localStorage.getItem(NAME_STORAGE_KEY);
      if (savedName) $('inp-name').value = savedName;
      const savedAvatar = localStorage.getItem(AVATAR_STORAGE_KEY);
      if (savedAvatar && AVATARES.includes(savedAvatar)) avatarElegido = savedAvatar;
    } catch (_) {}

    const picker = $('avatar-picker');
    picker.innerHTML = AVATARES.map((av) => `
      <button type="button" class="avatar-opt ${av === avatarElegido ? 'selected' : ''}" data-av="${av}">${av}</button>
    `).join('');
    picker.querySelectorAll('.avatar-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        avatarElegido = btn.dataset.av;
        picker.querySelectorAll('.avatar-opt').forEach((b) => b.classList.toggle('selected', b === btn));
        vibrar(10);
      });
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
        mostrarAvisoAcceso('Escribe tu nombre o nombre de equipo.', true);
        return;
      }
      conectarYEntrar(codigo, nombre);
    });
  }

  init();
})();
