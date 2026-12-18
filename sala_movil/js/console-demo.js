/**
 * sala_movil/js/console-demo.js
 * Panel docente de configuración sin P2P + laboratorio interactivo de cartas y acciones secretas.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const MAZO_DEMO = [
    { id: 'c_primo7', titulo: 'Rayo Primo', detalle: 'Poder 7 · Rompe escudos', icono: '⚡', color: '#f59e0b', badge: '7 pts', poder: 7 },
    { id: 'c_escudo', titulo: 'Escudo Pi', detalle: 'Poder 5 · Bloquea ataque', icono: '🛡️', color: '#38bdf8', badge: '5 pts', poder: 5 },
    { id: 'c_doble', titulo: 'Factor x2', detalle: 'Poder 6 · Multiplica bonus', icono: '✨', color: '#a855f7', badge: '6 pts', poder: 6 },
    { id: 'c_trampa', titulo: 'Cero Absoluto', detalle: 'Poder 4 · Anula al líder', icono: '❄️', color: '#14b8a6', badge: '4 pts', poder: 4 },
    { id: 'c_dragon', titulo: 'Dragón Áureo', detalle: 'Poder 9 · Carta épica', icono: '🐉', color: '#f43f5e', badge: '9 pts', poder: 9 },
    { id: 'c_estrella', titulo: 'Cometa 3', detalle: 'Poder 3 · Rápida', icono: '☄️', color: '#10b981', badge: '3 pts', poder: 3 },
    { id: 'c_corona', titulo: 'Teorema Real', detalle: 'Poder 8 · Alta potencia', icono: '👑', color: '#eab308', badge: '8 pts', poder: 8 },
    { id: 'c_espejo', titulo: 'Simetría', detalle: 'Poder 5 · Copia táctica', icono: '🪞', color: '#6366f1', badge: '5 pts', poder: 5 }
  ];

  const PREGUNTAS_DEMO = [
    {
      enunciado: 'Si 3x − 7 = 14, ¿cuál es el valor de x?',
      opciones: ['x = 5', 'x = 7', 'x = 9', 'x = 21'],
      correcta: 1
    },
    {
      enunciado: '¿Cuál de estos números es PRIMO?',
      opciones: ['51', '57', '59', '63'],
      correcta: 2
    },
    {
      enunciado: '¿Cuánto vale 2³ + 3²?',
      opciones: ['15', '17', '18', '25'],
      correcta: 1
    }
  ];

  let sala = null;
  let puntuaciones = new Map();
  let estadoMesa = new Map(); // playerId -> { estado: 'idle'|'pensando'|'listo'|'revelado', texto, icono, detalle }
  let manosRonda = new Map(); // playerId -> array de cartas repartidas en esta ronda
  let rondaEnCurso = false;
  let contadorRonda = 0;
  let simCount = 0;

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function barajar(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function setRoundBanner(texto, puedeRevelar) {
    $('round-banner-text').textContent = texto;
    $('btn-force-reveal').classList.toggle('hidden', !puedeRevelar);
  }

  function actualizarBotonesDemo() {
    const total = sala ? sala.getJugadores().length : 0;
    const disabled = !sala || total === 0 || rondaEnCurso;
    $('btn-demo-cards').disabled = disabled;
    $('btn-demo-quiz').disabled = disabled;
    $('btn-demo-bid').disabled = disabled;
    $('btn-demo-rps').disabled = disabled;
    $('btn-demo-wait').disabled = !sala || total === 0;
  }

  function renderMesa() {
    const grid = $('demo-table-grid');
    if (!sala) {
      grid.innerHTML = '';
      return;
    }
    const jugadores = sala.getJugadores();
    if (jugadores.length === 0) {
      grid.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:24px;border:1.5px dashed rgba(148,163,184,0.3);border-radius:14px;">
          Conecta al menos 1 móvil (escaneando el QR o pulsando <strong>📱 Añadir móvil simulado</strong>) para probar las cartas secretas.
        </div>
      `;
      actualizarBotonesDemo();
      return;
    }

    grid.innerHTML = jugadores.map((j) => {
      const pts = puntuaciones.get(j.id) || 0;
      const st = estadoMesa.get(j.id) || { estado: 'idle', icono: '👀', texto: 'En espera', detalle: 'Listo para recibir cartas' };
      let slotClass = 'seat-slot';
      if (st.estado === 'listo') slotClass += ' ready-hidden';
      if (st.estado === 'revelado') slotClass += ' revealed';

      return `
        <div class="seat-card" style="border-top-color:${esc(j.color)}">
          <div class="seat-head">
            <div class="seat-name">
              <span style="font-size:1.3rem;">${esc(j.avatar)}</span>
              <span>${esc(j.nombre)}</span>
            </div>
            <span class="seat-score">${pts} pts</span>
          </div>
          <div class="${slotClass}">
            <div style="font-size:2.1rem;line-height:1;">${esc(st.icono)}</div>
            <div style="font-weight:800;font-size:0.98rem;">${esc(st.texto)}</div>
            ${st.detalle ? `<div style="font-size:0.8rem;color:#cbd5e1;">${esc(st.detalle)}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');

    actualizarBotonesDemo();
  }

  function añadirMovilSimulado(urlMando) {
    if (!urlMando) return;
    simCount++;
    const wrap = $('sim-phones-wrap');
    wrap.classList.remove('hidden');
    const grid = $('sim-phones-grid');
    const frameId = `sim-phone-${simCount}`;
    const card = document.createElement('div');
    card.className = 'phone-frame';
    card.id = frameId;
    card.innerHTML = `
      <div class="phone-bar">
        <span>📱 Móvil simulado #${simCount}</span>
        <button type="button" class="btn danger" style="padding:3px 9px;font-size:0.76rem;" data-close-sim>Cerrar</button>
      </div>
      <iframe src="${esc(urlMando)}" title="Móvil simulado ${simCount}"></iframe>
    `;
    card.querySelector('[data-close-sim]').addEventListener('click', () => {
      card.remove();
      if (grid.children.length === 0) wrap.classList.add('hidden');
    });
    grid.appendChild(card);
  }

  async function iniciarSalaDemo(forzarTransporte) {
    if (sala) {
      await sala.cerrar(true);
      sala = null;
    }
    puntuaciones.clear();
    estadoMesa.clear();
    rondaEnCurso = false;
    $('sim-phones-grid').innerHTML = '';
    $('sim-phones-wrap').classList.add('hidden');
    simCount = 0;

    setRoundBanner('Creando sala de pruebas...', false);
    const opts = {
      juegoId: 'laboratorio_aula_movil',
      tituloJuego: 'Laboratorio de Cartas Secretas',
      minJugadores: 1,
      maxJugadores: 30
    };
    if (forzarTransporte) {
      opts.transporte = forzarTransporte;
    }

    try {
      sala = await window.AulaMovil.crearHost(opts);
    } catch (err) {
      setRoundBanner(`Error al abrir sala: ${err.message}`, false);
      return;
    }

    sala.montarLobby('#lobby-container', {
      onAbrirSimulador: (url) => añadirMovilSimulado(url)
    });

    sala.onJugadoresCambio(() => {
      renderMesa();
    });

    setRoundBanner(
      `Sala ${sala.codigoSala} activa (${sala.transporte.toUpperCase()} · sin P2P). Conecta móviles y lanza una ronda de prueba.`,
      false
    );
    renderMesa();
  }

  // === DEMO 1: CARTAS SECRETAS (MANO DISTINTA POR JUGADOR) ===
  async function lanzarRondaCartas() {
    if (!sala || rondaEnCurso) return;
    rondaEnCurso = true;
    contadorRonda++;
    manosRonda.clear();
    const jugadores = sala.getJugadores();
    jugadores.forEach((j) => {
      const mano = barajar(MAZO_DEMO).slice(0, 4);
      manosRonda.set(j.id, mano);
      estadoMesa.set(j.id, { estado: 'pensando', icono: '🤔', texto: 'Mirando sus cartas...', detalle: 'En secreto en su móvil' });
    });
    renderMesa();
    setRoundBanner(`Ronda #${contadorRonda}: cada móvil tiene 4 cartas distintas en secreto. Esperando jugadas (0/${jugadores.length})...`, true);

    const resultado = await sala.pedirAccionOculta({
      rondaId: `cartas_${contadorRonda}`,
      tiempoSegundos: 45,
      vistaPorJugador: (j) => ({
        tipo: 'cartas',
        titulo: `Tu mano secreta (Ronda #${contadorRonda})`,
        subtitulo: 'Nadie más ve tus cartas. Elige 1 para lanzar a la mesa.',
        items: manosRonda.get(j.id) || [],
        maxSeleccion: 1,
        confirmar: true
      }),
      onProgreso: ({ listos, total, jugador }) => {
        estadoMesa.set(jugador.id, {
          estado: 'listo',
          icono: '🂠',
          texto: 'Carta boca abajo ✓',
          detalle: 'Oculta hasta revelar'
        });
        renderMesa();
        setRoundBanner(`Ronda #${contadorRonda}: ${listos}/${total} jugadores con carta bloqueada en secreto 🔒`, true);
      }
    });

    // Revelar todas a la vez y premiar la de mayor poder
    let maxPoder = -1;
    const jugadas = resultado.lista.map(({ jugador, accion }) => {
      const mano = manosRonda.get(jugador.id) || [];
      const carta = accion ? mano.find((c) => c.id === accion.valor) : null;
      if (carta && carta.poder > maxPoder) maxPoder = carta.poder;
      return { jugador, carta };
    });

    for (const { jugador, carta } of jugadas) {
      if (!carta) {
        estadoMesa.set(jugador.id, { estado: 'revelado', icono: '⏱️', texto: 'Sin carta', detalle: 'Se acabó el tiempo' });
        await sala.enviarResultadoPersonal(jugador.id, {
          exito: false,
          icono: '⏱️',
          titulo: 'Tiempo agotado',
          mensaje: 'No enviaste carta en esta ronda.'
        });
      } else {
        const gana = carta.poder === maxPoder && maxPoder > 0;
        const delta = gana ? carta.poder + 5 : carta.poder;
        puntuaciones.set(jugador.id, (puntuaciones.get(jugador.id) || 0) + delta);
        estadoMesa.set(jugador.id, {
          estado: 'revelado',
          icono: carta.icono,
          texto: `${carta.titulo} (${carta.poder})`,
          detalle: gana ? `🏆 ¡Ganador! +${delta} pts` : `+${delta} pts`
        });
        await sala.enviarResultadoPersonal(jugador.id, {
          exito: gana,
          icono: gana ? '🏆' : carta.icono,
          titulo: gana ? `¡Ganaste con ${carta.titulo}!` : `Jugaste ${carta.titulo}`,
          puntos: `+${delta} puntos`,
          mensaje: gana ? 'Tu carta fue la más potente de la mesa.' : 'Mira la pizarra para ver las cartas de tus compañeros.'
        });
      }
    }

    rondaEnCurso = false;
    renderMesa();
    setRoundBanner(`¡Cartas reveladas! Todas las manos se destaparon simultáneamente.`, false);
  }

  // === DEMO 2: QUIZ SECRETO ===
  async function lanzarRondaQuiz() {
    if (!sala || rondaEnCurso) return;
    rondaEnCurso = true;
    contadorRonda++;
    const pregunta = PREGUNTAS_DEMO[(contadorRonda - 1) % PREGUNTAS_DEMO.length];
    const jugadores = sala.getJugadores();
    jugadores.forEach((j) => {
      estadoMesa.set(j.id, { estado: 'pensando', icono: '🧮', texto: 'Calculando...', detalle: 'Respuesta privada' });
    });
    renderMesa();
    setRoundBanner(`Quiz secreto: "${pregunta.enunciado}" — Esperando respuestas (0/${jugadores.length})...`, true);

    const resultado = await sala.pedirAccionOculta({
      rondaId: `quiz_${contadorRonda}`,
      tiempoSegundos: 30,
      vistaPorJugador: () => ({
        tipo: 'quiz',
        titulo: 'Reto matemático secreto',
        subtitulo: 'Tu respuesta queda oculta hasta el final',
        enunciado: pregunta.enunciado,
        opciones: pregunta.opciones
      }),
      onProgreso: ({ listos, total, jugador }) => {
        estadoMesa.set(jugador.id, { estado: 'listo', icono: '🔒', texto: 'Respondido ✓', detalle: 'Oculto hasta revelar' });
        renderMesa();
        setRoundBanner(`Quiz: ${listos}/${total} alumnos han respondido en secreto 🔒`, true);
      }
    });

    for (const { jugador, accion } of resultado.lista) {
      const acierto = accion && accion.indice === pregunta.correcta;
      if (acierto) puntuaciones.set(jugador.id, (puntuaciones.get(jugador.id) || 0) + 10);
      estadoMesa.set(jugador.id, {
        estado: 'revelado',
        icono: acierto ? '✅' : '❌',
        texto: accion ? accion.valor : 'Sin respuesta',
        detalle: acierto ? '+10 pts · ¡Correcto!' : `Correcta: ${pregunta.opciones[pregunta.correcta]}`
      });
      await sala.enviarResultadoPersonal(jugador.id, {
        exito: Boolean(acierto),
        icono: acierto ? '✅' : '❌',
        titulo: acierto ? '¡Respuesta correcta!' : 'No era esa opción',
        puntos: acierto ? '+10 puntos' : '0 puntos',
        mensaje: `La solución correcta era: ${pregunta.opciones[pregunta.correcta]}`
      });
    }

    rondaEnCurso = false;
    renderMesa();
    setRoundBanner(`Solución revelada: ${pregunta.opciones[pregunta.correcta]}.`, false);
  }

  // === DEMO 3: SUBASTA SECRETA (NÚMERO) ===
  async function lanzarRondaSubasta() {
    if (!sala || rondaEnCurso) return;
    rondaEnCurso = true;
    contadorRonda++;
    const jugadores = sala.getJugadores();
    jugadores.forEach((j) => {
      estadoMesa.set(j.id, { estado: 'pensando', icono: '💰', texto: 'Decidiendo puja...', detalle: '0 a 100 monedas' });
    });
    renderMesa();
    setRoundBanner(`Subasta secreta (0–100 monedas): gana la puja más alta. Esperando (0/${jugadores.length})...`, true);

    const resultado = await sala.pedirAccionOculta({
      rondaId: `bid_${contadorRonda}`,
      tiempoSegundos: 30,
      vistaPorJugador: () => ({
        tipo: 'numero',
        titulo: 'Puja secreta 💰',
        subtitulo: '¿Cuántas monedas apuestas por el cofre?',
        min: 0,
        max: 100,
        paso: 5,
        inicial: 25,
        unidad: 'monedas'
      }),
      onProgreso: ({ listos, total, jugador }) => {
        estadoMesa.set(jugador.id, { estado: 'listo', icono: '✉️', texto: 'Sobre sellado ✓', detalle: 'Puja oculta' });
        renderMesa();
        setRoundBanner(`Subasta: ${listos}/${total} sobres cerrados 🔒`, true);
      }
    });

    let maxPuja = -1;
    resultado.lista.forEach(({ accion }) => {
      if (accion && Number(accion.valor) > maxPuja) maxPuja = Number(accion.valor);
    });

    for (const { jugador, accion } of resultado.lista) {
      const puja = accion ? Number(accion.valor) : null;
      const gana = puja !== null && puja === maxPuja && maxPuja >= 0;
      if (gana) puntuaciones.set(jugador.id, (puntuaciones.get(jugador.id) || 0) + 15);
      estadoMesa.set(jugador.id, {
        estado: 'revelado',
        icono: gana ? '🏆' : '🪙',
        texto: puja !== null ? `${puja} monedas` : 'Sin puja',
        detalle: gana ? '¡Gana el cofre! +15 pts' : 'Puja revelada'
      });
      await sala.enviarResultadoPersonal(jugador.id, {
        exito: gana,
        icono: gana ? '🏆' : '🪙',
        titulo: gana ? `¡Ganaste la subasta con ${puja}!` : `Apostaste ${puja ?? 0} monedas`,
        puntos: gana ? '+15 puntos' : '',
        mensaje: `La puja ganadora fue de ${maxPuja} monedas.`
      });
    }

    rondaEnCurso = false;
    renderMesa();
    setRoundBanner(`¡Sobres abiertos! Puja máxima: ${maxPuja} monedas.`, false);
  }

  // === DEMO 4: ACCIÓN SIMULTÁNEA ===
  async function lanzarRondaAccion() {
    if (!sala || rondaEnCurso) return;
    rondaEnCurso = true;
    contadorRonda++;
    const opciones = [
      { id: 'atacar', titulo: 'Atacar', subtitulo: 'Gana a Cargar', icono: '⚔️', color: '#f43f5e' },
      { id: 'defender', titulo: 'Defender', subtitulo: 'Bloquea Atacar', icono: '🛡️', color: '#38bdf8' },
      { id: 'cargar', titulo: 'Cargar Energía', subtitulo: 'Supera a Defender', icono: '🔋', color: '#10b981' },
      { id: 'finta', titulo: 'Finta', subtitulo: 'Movimiento sorpresa', icono: '🎭', color: '#f59e0b' }
    ];
    const jugadores = sala.getJugadores();
    jugadores.forEach((j) => {
      estadoMesa.set(j.id, { estado: 'pensando', icono: '⚡', texto: 'Eligiendo táctica...', detalle: 'Decisión secreta' });
    });
    renderMesa();
    setRoundBanner(`Acción táctica simultánea: elige en secreto (0/${jugadores.length})...`, true);

    const resultado = await sala.pedirAccionOculta({
      rondaId: `act_${contadorRonda}`,
      tiempoSegundos: 25,
      vistaPorJugador: () => ({
        tipo: 'botones',
        titulo: 'Tu acción táctica secreta',
        subtitulo: 'Todos revelan a la vez en la pizarra',
        items: opciones,
        confirmar: true
      }),
      onProgreso: ({ listos, total, jugador }) => {
        estadoMesa.set(jugador.id, { estado: 'listo', icono: '🔒', texto: 'Táctica fijada ✓', detalle: 'Esperando al resto' });
        renderMesa();
        setRoundBanner(`Acciones tácticas: ${listos}/${total} listos 🔒`, true);
      }
    });

    for (const { jugador, accion } of resultado.lista) {
      const opt = accion ? opciones.find((o) => o.id === accion.valor) : null;
      estadoMesa.set(jugador.id, {
        estado: 'revelado',
        icono: opt ? opt.icono : '⏱️',
        texto: opt ? opt.titulo : 'Sin acción',
        detalle: opt ? opt.subtitulo : 'No respondió'
      });
      await sala.enviarResultadoPersonal(jugador.id, {
        exito: Boolean(opt),
        icono: opt ? opt.icono : '⏱️',
        titulo: opt ? `Elegiste: ${opt.titulo}` : 'Sin acción',
        mensaje: 'Todas las tácticas ya son visibles en la pizarra.'
      });
    }

    rondaEnCurso = false;
    renderMesa();
    setRoundBanner('¡Todas las tácticas reveladas simultáneamente!', false);
  }

  // === PANEL DE CONFIGURACIÓN SIN P2P ===
  function cargarFormularioConfig() {
    const cfg = window.AulaMovilConfig.obtenerConfig();
    $('cfg-transporte').value = cfg.transporte || 'auto';
    $('cfg-firebase').value = cfg.firebaseDatabaseUrl || '';
    $('cfg-ntfy-url').value = cfg.ntfyUrl || 'https://ntfy.sh';
    $('cfg-ntfy-ns').value = cfg.ntfyNamespace || 'juegos-aula-fj';
    $('cfg-ws-url').value = cfg.wsUrl || '';
    actualizarExportConfig();
  }

  function leerFormularioConfig() {
    return {
      transporte: $('cfg-transporte').value,
      firebaseDatabaseUrl: $('cfg-firebase').value.trim(),
      ntfyUrl: $('cfg-ntfy-url').value.trim() || 'https://ntfy.sh',
      ntfyNamespace: $('cfg-ntfy-ns').value.trim() || 'juegos-aula-fj',
      wsUrl: $('cfg-ws-url').value.trim()
    };
  }

  function actualizarExportConfig() {
    const raw = leerFormularioConfig();
    $('cfg-export-code').textContent = window.AulaMovilConfig.generarCodigoConfigJs(raw);
  }

  async function init() {
    await window.AulaMovil.listo();

    // Pestañas
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('hidden', p.id !== `tab-${tab}`));
      });
    });

    // Botones del laboratorio
    $('btn-new-room').addEventListener('click', () => iniciarSalaDemo());
    $('btn-local-room').addEventListener('click', () => iniciarSalaDemo('local'));
    $('btn-add-sim').addEventListener('click', () => {
      if (sala) añadirMovilSimulado(sala.urlMando);
    });
    $('btn-demo-cards').addEventListener('click', lanzarRondaCartas);
    $('btn-demo-quiz').addEventListener('click', lanzarRondaQuiz);
    $('btn-demo-bid').addEventListener('click', lanzarRondaSubasta);
    $('btn-demo-rps').addEventListener('click', lanzarRondaAccion);
    $('btn-demo-wait').addEventListener('click', () => {
      if (sala) sala.enviarEsperaATodos('Mira la pizarra', 'Atentos a las explicaciones del profesor.');
    });
    $('btn-force-reveal').addEventListener('click', () => {
      if (sala) sala.forzarCierreRonda();
    });

    // Formulario de configuración
    cargarFormularioConfig();
    ['cfg-transporte', 'cfg-firebase', 'cfg-ntfy-url', 'cfg-ntfy-ns', 'cfg-ws-url'].forEach((id) => {
      $(id).addEventListener('input', actualizarExportConfig);
      $(id).addEventListener('change', actualizarExportConfig);
    });

    $('btn-save-cfg').addEventListener('click', async () => {
      const saved = window.AulaMovilConfig.guardarOverrides(leerFormularioConfig());
      const box = $('diag-result');
      box.className = 'diag-box ok';
      box.textContent = `✓ Configuración guardada en este navegador. Transporte activo: ${saved.transporteEfectivo.toUpperCase()}. Reiniciando sala de pruebas...`;
      box.classList.remove('hidden');
      await iniciarSalaDemo();
    });

    $('btn-reset-cfg').addEventListener('click', async () => {
      window.AulaMovilConfig.restablecerOverrides();
      cargarFormularioConfig();
      const box = $('diag-result');
      box.className = 'diag-box';
      box.textContent = 'Configuración restablecida a los valores de sala_movil/config.js.';
      box.classList.remove('hidden');
      await iniciarSalaDemo();
    });

    $('btn-test-conn').addEventListener('click', async () => {
      const box = $('diag-result');
      box.className = 'diag-box';
      box.textContent = 'Probando conexión HTTPS sin P2P desde esta Wi-Fi...';
      box.classList.remove('hidden');
      const cfg = window.AulaMovilConfig.obtenerConfig(leerFormularioConfig());
      const res = await window.AulaMovilTransports.probarConexion(cfg);
      box.className = 'diag-box ' + (res.ok ? 'ok' : 'err');
      box.textContent = (res.ok ? '✓ ' : '✕ ') + res.mensaje;
    });

    $('btn-copy-cfg').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText($('cfg-export-code').textContent);
        $('btn-copy-cfg').textContent = '✓ ¡Copiado!';
        setTimeout(() => { $('btn-copy-cfg').textContent = '📋 Copiar bloque config.js'; }, 1600);
      } catch (_) {}
    });

    // Arrancar sala automáticamente
    await iniciarSalaDemo();
  }

  init();
})();
