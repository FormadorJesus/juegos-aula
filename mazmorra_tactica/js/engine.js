/**
 * mazmorra_tactica/js/engine.js
 * ============================================================================
 * MOTOR DE REGLAS TÁCTICAS DE MAZMORRA (Manual de Reglas págs. 1–9)
 * ============================================================================
 */
(function (root) {
  'use strict';

  const D = root.MazmorraData;
  const Dice = root.MazmorraDice;
  const Geo = root.MazmorraGeo;

  class MazmorraEngine {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.resetEmpty();
    }

    resetEmpty() {
      this.aventura = null;
      this.pantallaIdx = 0;
      this.screen = null;
      this.salas = [];
      this.puertas = [];
      this.muebles = [];
      this.trampas = [];
      this.zonas = [];        // Ej. Telaraña (C)
      this.invocaciones = []; // Ej. Arma Espiritual
      this.heroes = [];
      this.enemigos = [];
      this.fase = 'lobby';    // 'lobby' | 'exploracion' | 'combate' | 'victoria' | 'derrota'
      this.ronda = 1;
      this.ordenAccion = [];  // [{ id, bando, iniciativa, actuoEnCombate }]
      this.turnoIdx = 0;
      this.alertaRuidoPendiente = false;
      this.log = [];
      this.lastRoll = null;
      this.flags = {};
      this.aventurasCompletadas = [];
      this.saveSlotId = null;
      this.reglasActivas = {
        permitirDiagonales: Boolean(D.getReglas().permitirDiagonales)
      };
    }

    emitVfx(vfx) {
      if (this.cb.onVfx) this.cb.onVfx(vfx);
    }

    emitSfx(name) {
      if (this.cb.onSfx) this.cb.onSfx(name);
    }

    addLog(texto, tipo) {
      const entry = {
        id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        texto,
        tipo: tipo || 'info',
        ronda: this.ronda
      };
      this.log.unshift(entry);
      if (this.log.length > 80) this.log.length = 80;
      if (this.cb.onLog) this.cb.onLog(entry);
      return entry;
    }

    recordRoll(label, detail, total, badge) {
      this.lastRoll = { label, detail, total, badge: badge || '', ts: Date.now() };
      if (this.cb.onRoll) this.cb.onRoll(this.lastRoll);
    }

    // ========================================================================
    // CREACIÓN DE HÉROES Y ESTADÍSTICAS DERIVADAS
    // ========================================================================
    getBC(nivel) {
      const tabla = D.getReglas().niveles;
      const row = tabla.find((r) => r.nivel === nivel) || tabla[0];
      return row ? row.bc : 2;
    }

    getEspaciosMax(claseId, nivel) {
      const cls = D.getClase(claseId);
      if (!cls || !cls.lanzador) return { 1: 0, 2: 0, 3: 0 };
      const tab = D.getReglas().espaciosConjuroPorNivel[nivel] || { 1: 2, 2: 0, 3: 0 };
      return { 1: tab[1] || 0, 2: tab[2] || 0, 3: tab[3] || 0 };
    }

    crearHeroe(cfg, idx) {
      const cls = D.getClase(cfg.claseId || 'guerrero') || D.listarClases()[0];
      const colores = D.getReglas().coloresHeroe;
      const colObj = colores.find((c) => c.hex === cfg.colorHex) || colores[idx % colores.length];
      const attrs = { ...cls.repartoSugerido, ...(cfg.atributos || {}) };
      const nivel = Math.max(1, Math.min(5, Number(cfg.nivel) || 1));

      // Calcular PG máximos según nivel (pág. 1 y 9)
      let pgMax = Math.max(1, cls.pgNivel1Base + (attrs.CON || 0));
      for (let lv = 2; lv <= nivel; lv++) {
        pgMax += Math.max(1, cls.pgSubirBase + (attrs.CON || 0));
      }

      const inv = cfg.inventario
        ? cfg.inventario.map((it) => ({ ...it }))
        : (cls.inventarioInicial || []).map((it) => ({ ...it }));

      const trucos = cfg.trucos
        ? cfg.trucos.slice()
        : (cls.trucosIniciales ? cls.trucosIniciales.slice() : []);

      if (nivel >= 4 && cls.trucoNivel4 && !trucos.includes(cls.trucoNivel4)) {
        trucos.push(cls.trucoNivel4);
      }

      return {
        id: cfg.id || `h_${idx + 1}`,
        bando: 'heroe',
        tamano: 1,
        mobileId: cfg.mobileId || null,
        nombre: cfg.nombre || `${cls.nombre} ${idx + 1}`,
        claseId: cls.id,
        genero: cfg.genero === 'f' ? 'f' : 'm',
        colorHex: cfg.colorHex || colObj.hex,
        colorOscuro: cfg.colorOscuro || colObj.oscuro,
        nivel,
        px: Number(cfg.px) || 0,
        po: Number(cfg.po) || 0,
        pgMax: cfg.pgMax || pgMax,
        pg: cfg.pg !== undefined ? Math.min(cfg.pg, cfg.pgMax || pgMax) : pgMax,
        estabilizado: false,
        muerto: false,
        atributos: attrs,
        estiloCombate: cfg.estiloCombate || (cls.id === 'guerrero' ? 'defensa' : null),
        armaId: cfg.armaId || cls.armaInicial,
        armaSecundariaId: cfg.armaSecundariaId !== undefined ? cfg.armaSecundariaId : (cls.armaSecundariaInicial || null),
        armaDistanciaId: cfg.armaDistanciaId !== undefined ? cfg.armaDistanciaId : (cls.armaDistanciaInicial || null),
        armaduraId: cfg.armaduraId || cls.armaduraInicial,
        escudoId: cfg.escudoId !== undefined ? cfg.escudoId : (cls.escudoInicial || null),
        accesorioId: cfg.accesorioId || null,
        inventario: inv,
        trucos,
        espaciosUsados: { 1: 0, 2: 0, 3: 0, ...(cfg.espaciosUsados || {}) },
        habilidadesUsadas: { ...(cfg.habilidadesUsadas || {}) },
        mejoraNivel4Pendiente: Boolean(cfg.mejoraNivel4Pendiente),
        estados: [],
        concentracion: null,
        antorchaTurnos: 0,
        x: 1,
        y: 1,
        // Recursos del turno actual
        movRestante: 6,
        accionesRestantes: 1,
        ataquesEnAccion: 0,
        accionAdicionalUsada: false,
        reaccionUsada: false,
        puertaGratisUsada: false,
        furtivoUsadoTurno: false,
        destrabado: false,
        corriendo: false,
        iniciativa: 0,
        actuoEnCombate: false
      };
    }

    getHeroStats(h) {
      const cls = D.getClase(h.claseId);
      const armor = D.getEquipo(h.armaduraId) || D.getEquipo('sin_armadura');
      const shield = h.escudoId ? D.getEquipo(h.escudoId) : null;
      const ring = h.accesorioId ? D.getEquipo(h.accesorioId) : null;
      const des = h.atributos.DES || 0;
      const bc = this.getBC(h.nivel);

      let ca = armor.caBase || 10;
      if (armor.usaDes) {
        ca += Math.min(des, armor.maxDes !== undefined ? armor.maxDes : 99);
      }
      if (shield) ca += (shield.bonusCA || 2);
      if (ring && ring.bonusCA) ca += ring.bonusCA;
      if (cls.id === 'guerrero' && h.estiloCombate === 'defensa' && armor.tipoArmadura !== 'ninguna') {
        ca += 1;
      }
      for (const st of (h.estados || [])) {
        if (st.bonusCA) ca += st.bonusCA;
      }

      let velocidad = D.getReglas().velocidadBase || 6;
      if (armor.penalizacionVel) velocidad -= armor.penalizacionVel;
      for (const st of (h.estados || [])) {
        if (st.deltaVel) velocidad += st.deltaVel;
        if (st.id === 'acelerado') velocidad *= 2;
        if (st.id === 'apresado' || st.id === 'paralizado') velocidad = 0;
      }
      velocidad = Math.max(0, velocidad);

      const modMagico = cls.lanzador ? (h.atributos[cls.atributoMagico] || 0) : 0;
      const cdConjuro = cls.lanzador ? (8 + modMagico + bc) : 0;
      const ataqueMagico = cls.lanzador ? (modMagico + bc) : 0;
      const espaciosMax = this.getEspaciosMax(h.claseId, h.nivel);

      return {
        bc,
        ca,
        velocidad,
        modMagico,
        cdConjuro,
        ataqueMagico,
        espaciosMax,
        bonusSalvacion: (ring && ring.bonusSalvacion) ? ring.bonusSalvacion : 0,
        critMin: (cls.id === 'guerrero' && h.nivel >= 3) ? 19 : 20,
        dadoFurtivo: cls.id === 'picaro' ? (h.nivel >= 5 ? '3d6' : (h.nivel >= 3 ? '2d6' : '1d6')) : null
      };
    }

    getEstado(ent, id) {
      return (ent.estados || []).find((e) => e.id === id) || null;
    }

    addEstado(ent, st) {
      ent.estados = (ent.estados || []).filter((e) => e.id !== st.id);
      ent.estados.push({ ...st });
    }

    removeEstado(ent, id) {
      ent.estados = (ent.estados || []).filter((e) => e.id !== id);
    }

    hasItem(h, itemId) {
      return (h.inventario || []).some((it) => it.id === itemId && (it.cantidad === undefined || it.cantidad > 0));
    }

    addItemToHero(h, itemId, cantidad, extra) {
      const qty = cantidad || 1;
      const existing = h.inventario.find((it) => it.id === itemId && !it.conjuroId && !extra);
      if (existing) {
        existing.cantidad = (existing.cantidad || 1) + qty;
      } else {
        h.inventario.push({ id: itemId, cantidad: qty, ...(extra || {}) });
      }
    }

    consumeItem(h, invIdx) {
      const it = h.inventario[invIdx];
      if (!it) return false;
      if (it.usos !== undefined) {
        it.usos -= 1;
        if (it.usos <= 0) {
          it.cantidad = (it.cantidad || 1) - 1;
          if (it.cantidad <= 0) h.inventario.splice(invIdx, 1);
          else {
            const def = D.getEquipo(it.id);
            it.usos = (def && def.usosMax) || 1;
          }
        }
      } else {
        it.cantidad = (it.cantidad || 1) - 1;
        if (it.cantidad <= 0) h.inventario.splice(invIdx, 1);
      }
      return true;
    }

    // ========================================================================
    // INICIO DE AVENTURA / CARGA DE PANTALLA
    // ========================================================================
    iniciarAventura(aventuraId, heroesCfg, opts) {
      const av = D.getAventura(aventuraId) || D.listarAventuras()[0];
      if (!av) throw new Error('Aventura no encontrada');

      this.aventura = av;
      this.pantallaIdx = (opts && opts.pantallaIdx) || 0;
      this.flags = { ...((opts && opts.flags) || {}) };
      this.aventurasCompletadas = ((opts && opts.aventurasCompletadas) || []).slice();
      this.saveSlotId = (opts && opts.saveSlotId) || `campana_${av.id}`;
      this.log = [];
      this.ronda = 1;
      this.alertaRuidoPendiente = false;

      // Crear o restaurar héroes
      this.heroes = heroesCfg.map((cfg, i) => this.crearHeroe(cfg, i));

      // Si es inicio de nueva misión (no carga en mitad de pantalla), restaurar habilidades 1/misión y espacios
      if (!(opts && opts.mantenerDesgaste)) {
        this.descansoCompleto();
      }

      this.cargarPantalla(this.pantallaIdx);
      this.addLog(`🏰 Comienza «${av.titulo}» — ${this.screen.nombre}`, 'sistema');
      this.addLog(`🎯 Objetivo: ${av.objetivo.texto}`, 'objetivo');
      this.guardarProgreso();
    }

    descansoCompleto() {
      for (const h of this.heroes) {
        h.pg = h.pgMax;
        h.estabilizado = false;
        h.muerto = false;
        h.espaciosUsados = { 1: 0, 2: 0, 3: 0 };
        h.habilidadesUsadas = {};
        h.estados = [];
        h.concentracion = null;
        h.antorchaTurnos = 0;
      }
    }

    cargarPantalla(idx) {
      const scr = this.aventura.pantallas[idx];
      if (!scr) throw new Error('Pantalla no encontrada');
      this.pantallaIdx = idx;
      this.screen = scr;
      this.zonas = [];
      this.invocaciones = [];

      this.salas = scr.salas.map((s) => ({
        ...s,
        revelada: Boolean(s.reveladaInicial),
        tesoroBuscado: false
      }));

      this.puertas = scr.puertas.map((p) => ({
        ...p,
        abierta: false,
        desbloqueada: p.tipo === 'normal',
        descubierta: p.tipo !== 'secreta'
      }));

      this.muebles = scr.muebles.map((m, i) => ({
        ...m,
        id: `m_${i}`,
        abierto: false
      }));

      this.trampas = scr.trampas.map((t, i) => ({
        ...t,
        id: `tr_${i}`,
        revelada: false,
        desactivada: false,
        activada: false
      }));

      this.enemigos = scr.enemigos.map((e, i) => {
        const def = D.getEnemigo(e.tipo);
        const room = this.salas.find((s) => s.id === e.salaId);
        return {
          id: `e_${i + 1}`,
          bando: 'enemigo',
          tipoId: def.id,
          nombre: e.nombre || `${def.nombre} ${i + 1}`,
          spriteId: def.spriteId,
          icono: def.icono,
          tipoCriatura: def.tipo,
          tamano: def.tamano || 1,
          x: e.x,
          y: e.y,
          salaId: e.salaId,
          pg: def.pg,
          pgMax: def.pg,
          ca: def.ca,
          velocidad: def.velocidad,
          iniciativaMod: def.iniciativaMod || 0,
          salvaciones: { ...def.salvaciones },
          ataqueBonus: def.ataqueBonus,
          dano: def.dano,
          tipoDano: def.tipoDano,
          alcanceCuerpo: def.alcanceCuerpo || 1,
          alcanceDistancia: def.alcanceDistancia || 0,
          armaduraMetalica: Boolean(def.armaduraMetalica),
          vulnerableContundente: Boolean(def.vulnerableContundente),
          bonusVelHaciaHeroe: def.bonusVelHaciaHeroe || 0,
          rasgoId: def.rasgoId,
          rasgoNombre: def.rasgoNombre,
          px: def.px,
          po: def.po,
          vivo: true,
          revelado: Boolean(room && room.revelada),
          estados: [],
          iniciativa: 0,
          actuoEnCombate: false
        };
      });

      // Posicionar héroes en spawns
      this.heroes.forEach((h, i) => {
        const sp = scr.spawnsHeroes[i] || scr.spawnsHeroes[0] || { x: 2, y: 2 };
        h.x = sp.x;
        h.y = sp.y;
        this.resetTurnoHeroe(h);
      });

      // Comprobar si hay enemigos visibles al inicio
      const visibles = this.enemigos.filter((e) => e.vivo && e.revelado);
      if (visibles.length > 0) {
        this.iniciarCombate();
      } else {
        this.entrarModoExploracion();
      }
    }

    // ========================================================================
    // EXPLORACIÓN VS COMBATE E INICIATIVA (Pág. 4)
    // ========================================================================
    entrarModoExploracion() {
      this.fase = 'exploracion';
      this.ordenAccion = this.heroes
        .filter((h) => !h.muerto)
        .map((h) => ({ id: h.id, bando: 'heroe', iniciativa: null }));
      this.turnoIdx = 0;
      const activo = this.getEntidadActiva();
      if (activo && activo.bando === 'heroe') this.resetTurnoHeroe(activo);
    }

    iniciarCombate() {
      const yaEnCombate = this.fase === 'combate';
      const revealedEnemies = this.enemigos.filter((e) => e.vivo && e.revelado);
      if (revealedEnemies.length === 0) {
        this.entrarModoExploracion();
        return;
      }

      if (!yaEnCombate) {
        this.fase = 'combate';
        this.ronda = 1;
        this.emitSfx('combat_start');

        // Tirar iniciativa para cada héroe: 1d20 + DES
        const entries = [];
        const resumen = [];
        for (const h of this.heroes) {
          if (h.muerto) continue;
          const r = Dice.rollD20();
          const mod = h.atributos.DES || 0;
          h.iniciativa = r.chosen + mod;
          h.actuoEnCombate = false;
          entries.push({ id: h.id, bando: 'heroe', iniciativa: h.iniciativa, des: mod });
          resumen.push(`${h.nombre}: ${h.iniciativa}`);
        }

        // El bando enemigo tira UNA sola vez (pág. 4) + alerta de ruido si se derribó puerta (+2)
        const bestEnemyMod = Math.max(...revealedEnemies.map((e) => e.iniciativaMod || 0));
        const rEn = Dice.rollD20();
        const bonusAlerta = this.alertaRuidoPendiente ? (D.getReglas().puertas.derribarAlertaIniciativa || 2) : 0;
        const enemyInit = rEn.chosen + bestEnemyMod + bonusAlerta;
        this.alertaRuidoPendiente = false;

        for (const e of revealedEnemies) {
          e.iniciativa = enemyInit;
          e.actuoEnCombate = false;
          entries.push({ id: e.id, bando: 'enemigo', iniciativa: enemyInit, des: e.iniciativaMod || 0 });
        }

        entries.sort((a, b) => {
          if (b.iniciativa !== a.iniciativa) return b.iniciativa - a.iniciativa;
          if (a.bando !== b.bando) return a.bando === 'heroe' ? -1 : 1;
          return (b.des || 0) - (a.des || 0);
        });

        this.ordenAccion = entries;
        this.turnoIdx = 0;

        this.recordRoll(
          'Iniciativa de Combate',
          `Enemigos: ${rEn.chosen}${Dice.formatMod(bestEnemyMod)}${bonusAlerta ? `+${bonusAlerta}(alerta)` : ''} = ${enemyInit}`,
          enemyInit,
          '⚔️ COMBATE'
        );
        this.addLog(`⚔️ ¡COMBATE! Iniciativa — ${resumen.join(', ')} · Enemigos: ${enemyInit}${bonusAlerta ? ' (+2 alerta)' : ''}.`, 'combate');

        const active = this.getEntidadActiva();
        if (active && active.bando === 'heroe') this.resetTurnoHeroe(active);
      } else {
        // Nuevos enemigos revelados durante combate existente: se unen con la iniciativa del bando enemigo
        const existingEnemyEntry = this.ordenAccion.find((o) => o.bando === 'enemigo');
        const enemyInit = existingEnemyEntry ? existingEnemyEntry.iniciativa : (Dice.rollDie(20) + 1);
        for (const e of revealedEnemies) {
          if (!this.ordenAccion.some((o) => o.id === e.id)) {
            e.iniciativa = enemyInit;
            e.actuoEnCombate = false;
            this.ordenAccion.push({ id: e.id, bando: 'enemigo', iniciativa: enemyInit, des: e.iniciativaMod || 0 });
          }
        }
        // Mantener al activo actual intacto re-ordenando solo las nuevas entradas en su sitio
        const activeId = this.ordenAccion[this.turnoIdx]?.id;
        this.ordenAccion.sort((a, b) => {
          if (b.iniciativa !== a.iniciativa) return b.iniciativa - a.iniciativa;
          if (a.bando !== b.bando) return a.bando === 'heroe' ? -1 : 1;
          return (b.des || 0) - (a.des || 0);
        });
        if (activeId) {
          const newIdx = this.ordenAccion.findIndex((o) => o.id === activeId);
          if (newIdx >= 0) this.turnoIdx = newIdx;
        }
      }
    }

    getEntidadPorId(id) {
      return this.heroes.find((h) => h.id === id) || this.enemigos.find((e) => e.id === id) || null;
    }

    getEntidadActiva() {
      const entry = this.ordenAccion[this.turnoIdx];
      return entry ? this.getEntidadPorId(entry.id) : null;
    }

    resetTurnoHeroe(h) {
      const st = this.getHeroStats(h);
      h.movRestante = st.velocidad;
      h.accionesRestantes = 1;
      h.ataquesEnAccion = 0;
      h.accionAdicionalUsada = false;
      h.reaccionUsada = false;
      h.puertaGratisUsada = false;
      h.furtivoUsadoTurno = false;
      h.destrabado = false;
      h.corriendo = false;
      // Reducir duración de estados temporales del héroe y antorcha
      if (h.antorchaTurnos > 0) {
        h.antorchaTurnos -= 1;
        if (h.antorchaTurnos === 0) this.addLog(`🕯️ La antorcha de ${h.nombre} se apaga.`, 'info');
      }
      this.tickEstados(h);
      // Reducir zonas lanzadas por este héroe
      this.zonas = this.zonas.filter((z) => {
        if (z.lanzadorId === h.id) z.turnos -= 1;
        return z.turnos > 0;
      });
      // Reducir invocaciones (Arma Espiritual)
      this.invocaciones = this.invocaciones.filter((inv) => {
        if (inv.lanzadorId === h.id) {
          inv.turnos -= 1;
          inv.atacoEsteTurno = false;
        }
        return inv.turnos > 0;
      });
    }

    tickEstados(ent) {
      if (!ent.estados) return;
      ent.estados = ent.estados.filter((st) => {
        if (st.turnos >= 90) return true; // permanente en misión (ej. Luz)
        st.turnos -= 1;
        return st.turnos > 0;
      });
    }

    seleccionarHeroeExploracion(heroId) {
      if (this.fase !== 'exploracion') return false;
      const idx = this.ordenAccion.findIndex((o) => o.id === heroId);
      if (idx < 0) return false;
      this.turnoIdx = idx;
      const h = this.getEntidadPorId(heroId);
      if (h && h.movRestante === 0 && h.accionesRestantes === 0) {
        this.resetTurnoHeroe(h);
      }
      return true;
    }

    pasarTurno() {
      if (this.fase === 'victoria' || this.fase === 'derrota') return;

      const cur = this.getEntidadActiva();
      if (cur) cur.actuoEnCombate = true;

      if (this.fase === 'exploracion') {
        // Siguiente héroe en exploración y recargar sus recursos
        if (this.ordenAccion.length === 0) return;
        this.turnoIdx = (this.turnoIdx + 1) % this.ordenAccion.length;
        if (this.turnoIdx === 0) this.ronda += 1;
        const next = this.getEntidadActiva();
        if (next && next.bando === 'heroe') this.resetTurnoHeroe(next);
        this.emitSfx('turn');
        return;
      }

      // Combate: limpiar muertos del orden
      this.limpiarOrdenCombate();
      if (this.comprobarFinCombateOVictoria()) return;

      let safety = 0;
      do {
        this.turnoIdx = (this.turnoIdx + 1) % this.ordenAccion.length;
        if (this.turnoIdx === 0) this.ronda += 1;
        const ent = this.getEntidadActiva();
        safety++;
        if (ent && ((ent.bando === 'heroe' && ent.pg > 0) || (ent.bando === 'enemigo' && ent.vivo))) {
          if (ent.bando === 'heroe') {
            this.resetTurnoHeroe(ent);
            this.emitSfx('turn');
          } else {
            this.tickEstados(ent);
          }
          break;
        }
      } while (safety <= this.ordenAccion.length + 1);
    }

    limpiarOrdenCombate() {
      const activeId = this.ordenAccion[this.turnoIdx]?.id;
      this.ordenAccion = this.ordenAccion.filter((o) => {
        const ent = this.getEntidadPorId(o.id);
        if (!ent) return false;
        if (ent.bando === 'enemigo') return ent.vivo;
        return !ent.muerto;
      });
      if (activeId) {
        const idx = this.ordenAccion.findIndex((o) => o.id === activeId);
        this.turnoIdx = idx >= 0 ? idx : Math.min(this.turnoIdx, Math.max(0, this.ordenAccion.length - 1));
      } else {
        this.turnoIdx = 0;
      }
    }

    // ========================================================================
    // MOVIMIENTO, ATAQUES DE OPORTUNIDAD Y TRAMPAS
    // ========================================================================
    getAlcanceMovimientoHeroe(heroId) {
      const h = this.getEntidadPorId(heroId);
      if (!h || h.bando !== 'heroe' || h.pg <= 0) return null;
      return Geo.computeMovementMap(this, h, h.movRestante, {
        allowDiag: this.reglasActivas.permitirDiagonales
      });
    }

    moverHeroe(heroId, tx, ty) {
      const h = this.getEntidadPorId(heroId);
      if (!h || h.bando !== 'heroe' || h.pg <= 0) return { ok: false, motivo: 'Héroe no válido.' };
      if (this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es el turno de este héroe.' };
      if (h.movRestante <= 0) return { ok: false, motivo: 'No te queda movimiento este turno.' };

      const map = this.getAlcanceMovimientoHeroe(heroId);
      const dest = map.reachable.find((c) => c.x === tx && c.y === ty);
      if (!dest) return { ok: false, motivo: 'Casilla fuera de alcance o bloqueada.' };

      const path = map.getPath(tx, ty);
      if (!path || path.length === 0) return { ok: false, motivo: 'Sin camino.' };

      let movido = 0;
      for (const step of path) {
        // 1. Comprobar Ataque de Oportunidad al salir de casilla adyacente a enemigo (pág. 4)
        if (D.getReglas().ataqueOportunidadActivo && !h.destrabado && this.fase === 'combate') {
          const amenazadores = this.enemigos.filter((e) =>
            e.vivo && e.revelado &&
            !this.getEstado(e, 'dormido') && !this.getEstado(e, 'paralizado') &&
            !this.getEstado(e, 'sin_ado') && !this.getEstado(e, 'huyendo') &&
            Geo.isAdjacent(h, e) &&
            Geo.entityToTileDist(e, step.x, step.y, true) > 1
          );
          for (const en of amenazadores) {
            this.addLog(`⚡ ¡Ataque de Oportunidad de ${en.nombre} contra ${h.nombre}!`, 'peligro');
            this.resolverAtaqueEnemigo(en, h, true);
            if (h.pg <= 0) break;
          }
          if (h.pg <= 0) break;
        }

        // Coste del paso
        const stepCost = Geo.isDifficultTerrain(this, step.x, step.y) ? 2 : 1;
        h.x = step.x;
        h.y = step.y;
        h.movRestante = Math.max(0, h.movRestante - stepCost);
        movido++;

        // 2. Comprobar Telaraña (Salvación DES o Apresado)
        if (Geo.isDifficultTerrain(this, h.x, h.y)) {
          const z = this.zonas.find((zo) => zo.tipo === 'telarana' && zo.celdas.some((c) => c.x === h.x && c.y === h.y));
          if (z && z.lanzadorId !== h.id) {
            const salv = this.tiradaSalvacionHeroe(h, 'DES', z.cd || 13);
            if (!salv.exito) {
              this.addEstado(h, { id: 'apresado', turnos: 1 });
              h.movRestante = 0;
              this.addLog(`🕸️ ${h.nombre} queda Apresado en la telaraña (DES ${salv.total} vs CD ${z.cd || 13}).`, 'peligro');
              break;
            }
          }
        }

        // 3. Comprobar Trampa en esta casilla (oculta o revelada si se pisa sin saltar)
        const trap = Geo.getTrapAt(this, h.x, h.y);
        if (trap) {
          this.activarTrampa(trap, h);
          if (h.pg <= 0 || trap.tipo === 'foso_oculto') break;
        }
      }

      if (movido > 0) this.emitSfx('step');
      this.comprobarFinCombateOVictoria();
      return { ok: true, pasos: movido };
    }

    saltarTrampa(heroId, tx, ty) {
      const h = this.getEntidadPorId(heroId);
      if (!h || this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      if (h.movRestante < 2) return { ok: false, motivo: 'Saltar una trampa cuesta 2 casillas de movimiento.' };
      const dx = Math.sign(tx - h.x);
      const dy = Math.sign(ty - h.y);
      const landX = tx + dx;
      const landY = ty + dy;
      if (!Geo.isPassableForEntity(this, h, landX, landY, { mustBeEmpty: true })) {
        return { ok: false, motivo: 'La casilla tras la trampa está bloqueada.' };
      }
      const mod = Math.max(h.atributos.FUE || 0, h.atributos.DES || 0);
      const r = Dice.rollD20();
      const total = r.chosen + mod;
      const cd = D.getReglas().trampasReglas.cdSaltar || 10;
      h.movRestante = Math.max(0, h.movRestante - 2);
      this.recordRoll(`${h.nombre}: Saltar trampa`, `d20(${r.chosen})${Dice.formatMod(mod)} vs CD ${cd}`, total, total >= cd ? '✅ ÉXITO' : '💥 FALLO');
      if (total >= cd) {
        h.x = landX;
        h.y = landY;
        this.emitSfx('step');
        this.addLog(`🤸 ${h.nombre} salta la trampa con éxito (${total} vs CD ${cd}).`, 'exito');
        return { ok: true };
      } else {
        h.x = tx;
        h.y = ty;
        const trap = Geo.getTrapAt(this, tx, ty);
        if (trap) this.activarTrampa(trap, h);
        return { ok: true, fallo: true };
      }
    }

    activarTrampa(trap, heroe) {
      const def = D.getTrampa(trap.tipo);
      trap.revelada = true;
      trap.activada = true;
      this.emitSfx('trap');
      this.emitVfx({ tipo: 'explosion', x: trap.x, y: trap.y, color: '#ef4444' });

      if (trap.tipo === 'foso_oculto') {
        const s = this.tiradaSalvacionHeroe(heroe, 'DES', def.cdEfecto);
        if (!s.exito) {
          const dmg = Dice.rollExpr(def.dano);
          this.aplicarDanoHeroe(heroe, dmg.total, 'Foso oculto');
          heroe.movRestante = 0;
          this.addLog(`🕳️ ¡Foso oculto! ${heroe.nombre} falla DES (${s.total} vs CD ${def.cdEfecto}) y sufre ${dmg.total} daño.`, 'peligro');
        } else {
          this.addLog(`🕳️ ¡Foso oculto revelado! ${heroe.nombre} lo esquiva (DES ${s.total} vs CD ${def.cdEfecto}).`, 'exito');
        }
      } else if (trap.tipo === 'dardos_envenenados') {
        const st = this.getHeroStats(heroe);
        const atk = Dice.rollD20();
        const total = atk.chosen + def.ataqueBonus;
        if (total >= st.ca) {
          const d1 = Dice.rollExpr(def.dano).total;
          let d2 = Dice.rollExpr(def.danoExtra).total;
          const sCon = this.tiradaSalvacionHeroe(heroe, 'CON', def.cdExtra);
          if (sCon.exito) d2 = Math.floor(d2 / 2);
          this.aplicarDanoHeroe(heroe, d1 + d2, 'Dardos envenenados');
          this.addLog(`🎯 ¡Dardos envenenados! Impactan (${total} vs CA ${st.ca}): ${d1} perf. + ${d2} veneno.`, 'peligro');
        } else {
          this.addLog(`🎯 ¡Dardos envenenados! Fallan contra ${heroe.nombre} (${total} vs CA ${st.ca}).`, 'exito');
        }
      } else if (trap.tipo === 'cuchilla_pendular') {
        const s = this.tiradaSalvacionHeroe(heroe, 'DES', def.cdEfecto);
        let dmg = Dice.rollExpr(def.dano).total;
        if (s.exito) dmg = Math.floor(dmg / 2);
        this.aplicarDanoHeroe(heroe, dmg, 'Cuchilla pendular');
        this.addLog(`⚔️ ¡Cuchilla pendular! ${heroe.nombre} sufre ${dmg} daño cortante (DES ${s.total} vs CD ${def.cdEfecto}).`, 'peligro');
      } else if (trap.tipo === 'runa_explosiva') {
        const cells = Geo.computeSpellArea(this, '3x3', heroe, trap.x, trap.y);
        const dmgBase = Dice.rollExpr(def.dano).total;
        trap.desactivada = true; // Explota una vez
        this.emitVfx({ tipo: 'aoe', cells, color: '#f97316' });
        for (const h of this.heroes) {
          if (h.pg > 0 && cells.some((c) => c.x === h.x && c.y === h.y)) {
            const s = this.tiradaSalvacionHeroe(h, 'DES', def.cdEfecto);
            const dmg = s.exito ? Math.floor(dmgBase / 2) : dmgBase;
            this.aplicarDanoHeroe(h, dmg, 'Runa explosiva');
          }
        }
        this.addLog(`💥 ¡Runa explosiva (3×3)! Detona por ${dmgBase} daño de fuego (DES CD ${def.cdEfecto} mitad).`, 'peligro');
      }
    }

    // ========================================================================
    // ACCIONES BÁSICAS: CORRER, DESTRABARSE, ATACAR
    // ========================================================================
    accionCorrer(heroId, comoAdicional) {
      const h = this.getEntidadPorId(heroId);
      if (!h || this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      if (comoAdicional) {
        if (h.claseId !== 'picaro' || h.nivel < 2) return { ok: false, motivo: 'Requiere Pícaro Nv. 2 (Acción Astuta).' };
        if (h.accionAdicionalUsada) return { ok: false, motivo: 'Ya usaste tu Acción Adicional.' };
        h.accionAdicionalUsada = true;
      } else {
        if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Ya usaste tu Acción.' };
        h.accionesRestantes -= 1;
      }
      const st = this.getHeroStats(h);
      h.movRestante += st.velocidad;
      h.corriendo = true;
      this.emitSfx('buff');
      this.addLog(`🏃 ${h.nombre} usa Correr (+${st.velocidad} casillas de movimiento).`, 'info');
      return { ok: true };
    }

    accionDestrabarse(heroId, comoAdicional) {
      const h = this.getEntidadPorId(heroId);
      if (!h || this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      if (comoAdicional) {
        if (h.claseId !== 'picaro' || h.nivel < 2) return { ok: false, motivo: 'Requiere Pícaro Nv. 2 (Acción Astuta).' };
        if (h.accionAdicionalUsada) return { ok: false, motivo: 'Ya usaste tu Acción Adicional.' };
        h.accionAdicionalUsada = true;
      } else {
        if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Ya usaste tu Acción.' };
        h.accionesRestantes -= 1;
      }
      h.destrabado = true;
      this.emitSfx('buff');
      this.addLog(`💨 ${h.nombre} se Destraba (no provocará Ataques de Oportunidad este turno).`, 'info');
      return { ok: true };
    }

    /**
     * Resuelve un ataque con arma de un héroe contra un enemigo.
     * `modo`: 'principal' | 'secundaria' (Acc. Adicional 2 armas) | 'distancia'
     */
    atacarConArma(heroId, targetId, modo) {
      const h = this.getEntidadPorId(heroId);
      const target = this.getEntidadPorId(targetId);
      if (!h || !target || target.bando !== 'enemigo' || !target.vivo || !target.revelado) {
        return { ok: false, motivo: 'Objetivo no válido.' };
      }
      if (this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };

      const mode = modo || 'principal';
      let arma = null;
      if (mode === 'secundaria') {
        arma = h.armaSecundariaId ? D.getEquipo(h.armaSecundariaId) : null;
        if (!arma) return { ok: false, motivo: 'No llevas segunda arma ligera.' };
        if (h.accionAdicionalUsada) return { ok: false, motivo: 'Ya usaste tu Acción Adicional.' };
      } else if (mode === 'distancia') {
        arma = h.armaDistanciaId ? D.getEquipo(h.armaDistanciaId) : D.getEquipo(h.armaId);
        if (!arma || (!arma.aDistancia && !arma.alcanceArrojadiza)) {
          return { ok: false, motivo: 'No llevas un arma a distancia o arrojadiza.' };
        }
      } else {
        arma = D.getEquipo(h.armaId);
      }
      if (!arma) return { ok: false, motivo: 'Sin arma equipada.' };

      const isRanged = mode === 'distancia' || Boolean(arma.aDistancia);
      const alcanceMax = isRanged ? (arma.alcanceArrojadiza || arma.alcance || 6) : (arma.alcance || 1);
      const dist = Geo.entityDist(h, target, true);
      if (dist > alcanceMax) return { ok: false, motivo: `Objetivo fuera de alcance (${dist}/${alcanceMax} cas.).` };

      const los = Geo.computeEntityLoS(this, h, target);
      if (!los.visible) return { ok: false, motivo: 'Sin Línea de Visión al objetivo.' };

      // Consumo de acción / ataque extra
      if (mode === 'secundaria') {
        h.accionAdicionalUsada = true;
      } else if (h.ataquesEnAccion > 0) {
        h.ataquesEnAccion -= 1;
      } else {
        if (h.accionesRestantes <= 0) return { ok: false, motivo: 'No te quedan Acciones este turno.' };
        h.accionesRestantes -= 1;
        // Guerrero Nv. 5: Ataque Extra (2 ataques por Acción Atacar) + Acelerar (+1 ataque)
        let extra = (h.claseId === 'guerrero' && h.nivel >= 5) ? 1 : 0;
        if (this.getEstado(h, 'acelerado')) extra += 1;
        h.ataquesEnAccion = extra;
      }

      const st = this.getHeroStats(h);
      // Elegir mejor atributo permitido por el arma (FUE o DES)
      const attrElegido = arma.atributos.reduce((best, cur) =>
        (h.atributos[cur] || 0) > (h.atributos[best] || 0) ? cur : best, arma.atributos[0]
      );
      const modAttr = h.atributos[attrElegido] || 0;
      const bonusMagico = arma.bonusAtaque || 0;

      // Ventaja / Desventaja
      const razonesVentaja = [];
      const razonesDesventaja = [];
      if (!isRanged && Geo.isFlanking(this, h, target)) razonesVentaja.push('Flanqueo');
      if (this.getEstado(h, 'invisible')) {
        razonesVentaja.push('Invisibilidad');
        this.removeEstado(h, 'invisible');
      }
      if (this.getEstado(target, 'apresado')) razonesVentaja.push('Apresado');
      if (this.getEstado(target, 'paralizado')) razonesVentaja.push('Paralizado');
      if (this.getEstado(target, 'dormido')) razonesVentaja.push('Dormido');
      if (this.getEstado(target, 'marcado_ventaja')) {
        razonesVentaja.push('Saeta Guía');
        this.removeEstado(target, 'marcado_ventaja');
      }
      if (h.claseId === 'picaro' && h.nivel >= 3 && !target.actuoEnCombate) {
        razonesVentaja.push('Emboscada');
      }
      // Oscuridad → Desventaja (pág. 6)
      if (!Geo.isTileLit(this, target.x, target.y)) {
        razonesDesventaja.push('Oscuridad');
      }

      const roll = Dice.rollD20({
        advantage: razonesVentaja.length > 0,
        disadvantage: razonesDesventaja.length > 0,
        critMin: st.critMin
      });

      const bendicion = this.getEstado(h, 'bendecido') ? Dice.rollDie(4) : 0;
      const totalAtk = roll.chosen + modAttr + st.bc + bonusMagico + bendicion;

      // CA objetivo + Cobertura (+2 CA en ataques a distancia si los.cover, pág. 6)
      const bonusCob = (isRanged && los.cover) ? (D.getReglas().coberturaBonusCA || 2) : 0;
      const caObjetivo = target.ca + bonusCob;

      // VFX de ataque
      this.emitVfx({
        tipo: isRanged ? 'projectile' : 'slash',
        fromX: h.x, fromY: h.y,
        toX: target.x + (target.tamano - 1) * 0.5,
        toY: target.y + (target.tamano - 1) * 0.5,
        color: isRanged ? '#fde047' : '#f8fafc'
      });

      const paralizadoCrit = !isRanged && Boolean(this.getEstado(target, 'paralizado'));
      const isCrit = roll.isCrit || (paralizadoCrit && !roll.isFumble);
      const impacta = !roll.isFumble && (isCrit || totalAtk >= caObjetivo);

      const modTxt = `d20(${roll.chosen}${roll.d2 ? `/${roll.d2}` : ''})${Dice.formatMod(modAttr)}+BC(${st.bc})${bendicion ? `+Bend(${bendicion})` : ''}`;
      this.recordRoll(
        `${h.nombre} ataca con ${arma.nombre}`,
        `${modTxt} = ${totalAtk} vs CA ${caObjetivo}${bonusCob ? ' (+2 Cob.)' : ''}`,
        totalAtk,
        isCrit ? '💥 CRÍTICO' : (roll.isFumble ? '💨 PIFIA' : (impacta ? '⚔️ IMPACTO' : '🛡️ FALLO'))
      );

      if (!impacta) {
        this.emitSfx('miss');
        this.emitVfx({ tipo: 'floatText', x: target.x, y: target.y, text: roll.isFumble ? 'PIFIA' : 'FALLO', color: '#94a3b8' });
        this.addLog(`🛡️ ${h.nombre} falla contra ${target.nombre} (${totalAtk} vs CA ${caObjetivo}${bonusCob ? ' por Cobertura' : ''}).`, 'info');
        return { ok: true, impacta: false };
      }

      // Calcular daño
      let exprDano = arma.dano;
      if (arma.danoDosManos && !h.escudoId && !h.armaSecundariaId) exprDano = arma.danoDosManos;
      const dmgRoll = Dice.rollExpr(exprDano, { doubleDice: isCrit });
      let dmg = dmgRoll.total + (mode === 'secundaria' ? 0 : modAttr) + (arma.bonusDano || 0);

      // Guerrero Estilo Duelista (+2 daño con arma a una mano sin dos manos)
      if (h.claseId === 'guerrero' && h.estiloCombate === 'duelista' && !arma.aDistancia && !arma.propiedades.includes('dos_manos')) {
        dmg += 2;
      }

      // Pícaro: Ataque Furtivo (1 vez/turno si Ventaja o aliado adyacente)
      let furtivoDmg = 0;
      if (h.claseId === 'picaro' && !h.furtivoUsadoTurno && st.dadoFurtivo) {
        const tieneVentaja = roll.mode === 'ventaja';
        const aliadoCerca = Geo.hasAdjacentAllyToTarget(this, h, target);
        if ((tieneVentaja || aliadoCerca) && roll.mode !== 'desventaja') {
          h.furtivoUsadoTurno = true;
          furtivoDmg = Dice.rollExpr(st.dadoFurtivo, { doubleDice: isCrit }).total;
          dmg += furtivoDmg;
        }
      }

      // Esqueleto Frágil: doble daño de mazas y martillos (arma contundente)
      let fragilAplicado = false;
      if (target.vulnerableContundente && arma.tipoDano === 'contundente') {
        dmg *= 2;
        fragilAplicado = true;
      }

      dmg = Math.max(1, dmg);
      this.emitSfx(isCrit ? 'crit' : 'hit');
      this.aplicarDanoEnemigo(target, dmg, h, { crit: isCrit, extraTag: fragilAplicado ? '×2 FRÁGIL' : (furtivoDmg ? `+${furtivoDmg} FURTIVO` : '') });

      this.addLog(
        `${isCrit ? '💥 ¡CRÍTICO! ' : '⚔️ '}${h.nombre} impacta a ${target.nombre} con ${arma.nombre} por ${dmg} daño${furtivoDmg ? ` (incl. +${furtivoDmg} Furtivo)` : ''}${fragilAplicado ? ' (¡×2 Frágil!)' : ''}${razonesVentaja.length ? ` [${razonesVentaja.join(', ')}]` : ''}.`,
        isCrit ? 'critico' : 'exito'
      );

      this.comprobarFinCombateOVictoria();
      return { ok: true, impacta: true, dano: dmg, crit: isCrit };
    }

    // ========================================================================
    // MAGIA Y CONJUROS (Págs. 6–8)
    // ========================================================================
    lanzarConjuro(heroId, spellId, targetInfo, opts) {
      const h = this.getEntidadPorId(heroId);
      const sp = D.getConjuro(spellId);
      if (!h || !sp) return { ok: false, motivo: 'Conjuro no encontrado.' };
      if (this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };

      const desdePergamino = Boolean(opts && opts.desdePergamino);
      const st = this.getHeroStats(h);

      if (sp.soloFueraCombate && this.fase === 'combate') {
        return { ok: false, motivo: `${sp.nombre} solo puede usarse fuera de combate.` };
      }

      // Comprobar acción / acción adicional
      if (sp.tipoAccion === 'adicional') {
        if (h.accionAdicionalUsada) return { ok: false, motivo: 'Ya usaste tu Acción Adicional.' };
      } else if (sp.tipoAccion === 'accion') {
        if (h.accionesRestantes <= 0) return { ok: false, motivo: 'No te quedan Acciones este turno.' };
      }

      // Comprobar espacio de conjuro si nivel >= 1 y no es pergamino
      if (sp.nivel > 0 && !desdePergamino) {
        const maxSlots = st.espaciosMax[sp.nivel] || 0;
        const used = h.espaciosUsados[sp.nivel] || 0;
        if (used >= maxSlots) return { ok: false, motivo: `No te quedan espacios de conjuro de Nivel ${sp.nivel}.` };
      }

      const tx = targetInfo?.x ?? h.x;
      const ty = targetInfo?.y ?? h.y;
      const targetEnt = targetInfo?.entityId ? this.getEntidadPorId(targetInfo.entityId) : Geo.getEntityAt(this, tx, ty);

      // Comprobar alcance
      const dist = targetEnt ? Geo.entityDist(h, targetEnt, true) : Geo.tileDist(h.x, h.y, tx, ty, true);
      if (sp.alcance > 0 && dist > sp.alcance) {
        return { ok: false, motivo: `Fuera de alcance (${dist}/${sp.alcance} cas.).` };
      }

      // Comprobar LdV para conjuros con objetivo remoto (excepto self/aura)
      if (sp.alcance > 0 && sp.objetivo !== 'propio' && sp.objetivo !== 'grupo_aliado') {
        const los = targetEnt
          ? Geo.computeEntityLoS(this, h, targetEnt)
          : Geo.computeTileLoS(this, h.x, h.y, tx, ty, 'heroe');
        if (!los.visible) return { ok: false, motivo: 'Sin Línea de Visión al objetivo.' };
      }

      // Gastar acción y espacio
      if (sp.tipoAccion === 'adicional') h.accionAdicionalUsada = true;
      else if (sp.tipoAccion === 'accion') h.accionesRestantes -= 1;

      if (sp.nivel > 0 && !desdePergamino) {
        h.espaciosUsados[sp.nivel] = (h.espaciosUsados[sp.nivel] || 0) + 1;
      }

      // Concentración: si ya mantenía otro conjuro (C), termina el anterior
      if (sp.concentracion) {
        this.romperConcentracion(h, true);
        h.concentracion = sp.id;
      }

      this.emitSfx('spell');
      const danoExpr = (sp.nivel === 0 && h.nivel >= 5 && sp.escalaNv5) ? sp.escalaNv5 : sp.dano;

      // Resolver según tipo de conjuro
      if (sp.resolucion === 'ataque_magico' || sp.resolucion === 'ataque_magico_multiple') {
        if (!targetEnt || targetEnt.bando !== 'enemigo' || !targetEnt.vivo) {
          return { ok: false, motivo: 'Debes elegir un enemigo válido.' };
        }
        const numAtaques = sp.ataques || 1;
        const los = Geo.computeEntityLoS(this, h, targetEnt);
        const bonusCob = (sp.alcance > 1 && los.cover && !sp.ignoraCobertura) ? 2 : 0;
        const caObj = targetEnt.ca + bonusCob;
        let totalDano = 0;
        let impactos = 0;

        for (let i = 0; i < numAtaques; i++) {
          if (!targetEnt.vivo) break;
          const adv = Boolean(sp.ventajaContraMetal && targetEnt.armaduraMetalica) || Boolean(this.getEstado(targetEnt, 'apresado'));
          const dis = !Geo.isTileLit(this, targetEnt.x, targetEnt.y);
          const r = Dice.rollD20({ advantage: adv, disadvantage: dis });
          const bend = this.getEstado(h, 'bendecido') ? Dice.rollDie(4) : 0;
          const tot = r.chosen + st.ataqueMagico + bend;
          this.emitVfx({ tipo: 'projectile', fromX: h.x, fromY: h.y, toX: targetEnt.x, toY: targetEnt.y, color: '#38bdf8' });
          if (!r.isFumble && (r.isCrit || tot >= caObj)) {
            impactos++;
            const d = Dice.rollExpr(danoExpr, { doubleDice: r.isCrit }).total;
            totalDano += d;
            this.aplicarDanoEnemigo(targetEnt, d, h, { crit: r.isCrit });
            if (sp.efectoEstado && targetEnt.vivo) {
              this.addEstado(targetEnt, sp.efectoEstado);
            }
          }
          this.recordRoll(`${h.nombre}: ${sp.nombre}`, `d20(${r.chosen})+${st.ataqueMagico} = ${tot} vs CA ${caObj}`, tot, (r.isCrit || tot >= caObj) ? '✨ IMPACTO' : '💨 FALLO');
        }
        this.addLog(`✨ ${h.nombre} lanza ${sp.nombre} sobre ${targetEnt.nombre}: ${impactos}/${numAtaques} impacto(s), ${totalDano} daño.`, impactos > 0 ? 'magia' : 'info');
      } else if (sp.resolucion === 'impacto_auto') {
        if (!targetEnt || targetEnt.bando !== 'enemigo' || !targetEnt.vivo) {
          return { ok: false, motivo: 'Elige un enemigo objetivo.' };
        }
        let total = 0;
        for (let i = 0; i < (sp.proyectiles || 3); i++) {
          total += Dice.rollExpr(sp.danoPorProyectil).total;
        }
        this.emitVfx({ tipo: 'projectile', fromX: h.x, fromY: h.y, toX: targetEnt.x, toY: targetEnt.y, color: '#a855f7' });
        this.aplicarDanoEnemigo(targetEnt, total, h, {});
        this.recordRoll(`${h.nombre}: ${sp.nombre}`, `${sp.proyectiles}×(${sp.danoPorProyectil})`, total, '💫 AUTO');
        this.addLog(`💫 ${h.nombre} lanza Proyectil Mágico sobre ${targetEnt.nombre}: ${total} daño de fuerza automático.`, 'magia');
      } else if (sp.resolucion === 'salvacion') {
        const cells = sp.area
          ? Geo.computeSpellArea(this, sp.area, h, tx, ty)
          : [{ x: targetEnt ? targetEnt.x : tx, y: targetEnt ? targetEnt.y : ty }];
        this.emitVfx({ tipo: 'aoe', cells, color: sp.tipoDano === 'radiante' ? '#fde047' : (sp.tipoDano === 'rayo' ? '#38bdf8' : '#f97316') });

        const dmgBase = Dice.rollExpr(danoExpr).total;
        const afectados = [];
        const moldear = h.claseId === 'mago' && h.nivel >= 2;
        let protegidos = moldear ? 2 : 0;

        for (const e of this.enemigos) {
          if (!e.vivo || !e.revelado) continue;
          const hit = Geo.entityCells(e).some((c) => cells.some((a) => a.x === c.x && a.y === c.y));
          if (!hit) continue;
          const r = Dice.rollD20();
          const mod = (e.salvaciones && e.salvaciones[sp.salvacion]) || 0;
          const tot = r.chosen + mod;
          const salva = tot >= st.cdConjuro;
          const dmg = salva ? (sp.mitadSiSalva ? Math.floor(dmgBase / 2) : 0) : dmgBase;
          if (dmg > 0) this.aplicarDanoEnemigo(e, dmg, h, {});
          afectados.push(`${e.nombre} (${dmg})`);
        }

        // Fuego amigo en áreas si no tiene Moldear Conjuros (pág. 3)
        if (sp.area) {
          for (const ally of this.heroes) {
            if (ally.id === h.id || ally.pg <= 0) continue;
            if (!cells.some((a) => a.x === ally.x && a.y === ally.y)) continue;
            if (protegidos > 0) {
              protegidos--;
              this.addLog(`✨ Moldear Conjuros protege a ${ally.nombre} del área de ${sp.nombre}.`, 'magia');
              continue;
            }
            const s = this.tiradaSalvacionHeroe(ally, sp.salvacion, st.cdConjuro);
            const dmg = s.exito ? (sp.mitadSiSalva ? Math.floor(dmgBase / 2) : 0) : dmgBase;
            if (dmg > 0) this.aplicarDanoHeroe(ally, dmg, sp.nombre);
          }
        }

        this.recordRoll(`${h.nombre}: ${sp.nombre}`, `Daño base ${danoExpr} = ${dmgBase} (CD ${st.cdConjuro})`, dmgBase, '💥 ÁREA');
        this.addLog(`🔥 ${h.nombre} lanza ${sp.nombre} (CD ${st.cdConjuro}): ${afectados.join(', ') || 'sin objetivos alcanzados'}.`, 'magia');
      } else if (sp.resolucion === 'dormir') {
        const cells = Geo.computeSpellArea(this, '3x3', h, tx, ty);
        this.emitVfx({ tipo: 'aoe', cells, color: '#818cf8' });
        let pool = Dice.rollExpr(sp.dadosPG).total;
        const cands = this.enemigos
          .filter((e) => e.vivo && e.revelado && Geo.entityCells(e).some((c) => cells.some((a) => a.x === c.x && a.y === c.y)))
          .sort((a, b) => a.pg - b.pg);
        const dormidos = [];
        for (const e of cands) {
          if (e.pg <= pool) {
            pool -= e.pg;
            this.addEstado(e, { id: 'dormido', turnos: sp.turnosDormido || 2 });
            dormidos.push(e.nombre);
          }
        }
        this.recordRoll(`${h.nombre}: Dormir`, `5d8 PG afectados`, pool, '💤 DORMIR');
        this.addLog(`💤 ${h.nombre} lanza Dormir: ${dormidos.length ? dormidos.join(', ') + ' caen dormidos 2 turnos.' : 'ningún enemigo tenía suficientes pocos PG.'}`, 'magia');
      } else if (sp.resolucion === 'teletransporte') {
        if (!Geo.isPassableForEntity(this, h, tx, ty, { mustBeEmpty: true })) {
          return { ok: false, motivo: 'La casilla de destino debe estar libre.' };
        }
        h.x = tx;
        h.y = ty;
        this.emitVfx({ tipo: 'explosion', x: tx, y: ty, color: '#38bdf8' });
        this.addLog(`🌫️ ${h.nombre} usa Paso Brumoso y se teletransporta sin provocar AdO.`, 'magia');
      } else if (sp.resolucion === 'zona') {
        const cells = Geo.computeSpellArea(this, sp.area, h, tx, ty);
        this.zonas.push({
          id: `z_${Date.now().toString(36)}`,
          tipo: sp.zonaTipo,
          lanzadorId: h.id,
          cd: st.cdConjuro,
          turnos: sp.duracion || 3,
          celdas: cells
        });
        this.emitVfx({ tipo: 'aoe', cells, color: '#e2e8f0' });
        for (const e of this.enemigos) {
          if (e.vivo && e.revelado && Geo.entityCells(e).some((c) => cells.some((a) => a.x === c.x && a.y === c.y))) {
            const r = Dice.rollD20();
            const tot = r.chosen + ((e.salvaciones && e.salvaciones.DES) || 0);
            if (tot < st.cdConjuro) {
              this.addEstado(e, { id: 'apresado', turnos: 2 });
              this.addLog(`🕸️ ${e.nombre} queda Apresado en Telaraña (${tot} vs CD ${st.cdConjuro}).`, 'magia');
            }
          }
        }
        this.addLog(`🕸️ ${h.nombre} invoca Telaraña (3×3, 3 turnos, Concentración).`, 'magia');
      } else if (sp.resolucion === 'curacion' || sp.resolucion === 'curacion_grupo') {
        const objetivos = sp.resolucion === 'curacion_grupo'
          ? this.heroes.filter((al) => !al.muerto && Geo.tileDist(h.x, h.y, al.x, al.y, true) <= (sp.alcance || 6))
          : [targetEnt && targetEnt.bando === 'heroe' ? targetEnt : h];

        const bonusVida = (h.claseId === 'clerigo') ? (2 + sp.nivel) : 0; // Discípulo de la Vida (pág. 3)
        const base = Dice.rollExpr(sp.curacion).total + (sp.sumaAtributoMagico ? st.modMagico : 0) + bonusVida;
        for (const al of objetivos) {
          if (al.muerto) continue;
          const antes = al.pg;
          al.pg = Math.min(al.pgMax, al.pg + Math.max(1, base));
          if (antes <= 0 && al.pg > 0) al.estabilizado = false;
          this.emitVfx({ tipo: 'floatText', x: al.x, y: al.y, text: `+${al.pg - antes} PG`, color: '#4ade80' });
        }
        this.recordRoll(`${h.nombre}: ${sp.nombre}`, `${sp.curacion}+${st.modMagico}${bonusVida ? `+${bonusVida}(Vida)` : ''}`, base, '💚 CURA');
        this.addLog(`💚 ${h.nombre} lanza ${sp.nombre}: restaura ${base} PG a ${objetivos.map((o) => o.nombre).join(', ')}.`, 'exito');
      } else if (sp.resolucion === 'estabilizar') {
        const al = targetEnt && targetEnt.bando === 'heroe' ? targetEnt : null;
        if (!al || al.pg > 0) return { ok: false, motivo: 'Elige un aliado adyacente caído a 0 PG.' };
        al.estabilizado = true;
        al.pg = 1;
        this.addLog(`🕊️ ${h.nombre} estabiliza a ${al.nombre} con Piedad con los Moribundos.`, 'exito');
      } else if (sp.resolucion === 'revivir') {
        const al = targetEnt && targetEnt.bando === 'heroe' ? targetEnt : null;
        if (!al || al.pg > 0) return { ok: false, motivo: 'Elige un aliado caído.' };
        al.muerto = false;
        al.estabilizado = false;
        al.pg = 1;
        this.addLog(`🌅 ${h.nombre} devuelve a la vida a ${al.nombre} con 1 PG.`, 'exito');
      } else if (sp.resolucion === 'buff' || sp.resolucion === 'utilidad') {
        const al = targetEnt && targetEnt.bando === 'heroe' ? targetEnt : h;
        this.addEstado(al, sp.efectoEstado);
        this.emitVfx({ tipo: 'explosion', x: al.x, y: al.y, color: '#fde047' });
        this.addLog(`✨ ${h.nombre} aplica ${sp.nombre} sobre ${al.nombre}.`, 'magia');
      } else if (sp.resolucion === 'buff_grupo') {
        const aliados = this.heroes.filter((al) => al.pg > 0 && Geo.tileDist(h.x, h.y, al.x, al.y, true) <= (sp.alcance || 6)).slice(0, sp.maxObjetivos || 3);
        for (const al of aliados) {
          this.addEstado(al, sp.efectoEstado);
          this.emitVfx({ tipo: 'explosion', x: al.x, y: al.y, color: '#fde047' });
        }
        this.addLog(`🌟 ${h.nombre} lanza Bendición sobre ${aliados.map((a) => a.nombre).join(', ')} (+1d4 ataques/salvaciones).`, 'magia');
      } else if (sp.resolucion === 'limpiar_estado') {
        const al = targetEnt && targetEnt.bando === 'heroe' ? targetEnt : h;
        const negativos = new Set(['envenenado', 'paralizado', 'cegado', 'asustado', 'apresado', 'ralentizado']);
        al.estados = (al.estados || []).filter((e) => !negativos.has(e.id));
        this.addLog(`🌿 ${h.nombre} purifica los estados negativos de ${al.nombre}.`, 'exito');
      } else if (sp.resolucion === 'salvacion_estado') {
        if (!targetEnt || targetEnt.bando !== 'enemigo' || !targetEnt.vivo) return { ok: false, motivo: 'Elige un enemigo.' };
        const r = Dice.rollD20();
        const tot = r.chosen + ((targetEnt.salvaciones && targetEnt.salvaciones[sp.salvacion]) || 0);
        if (tot < st.cdConjuro) {
          this.addEstado(targetEnt, sp.efectoEstado);
          this.addLog(`⛓️ ${targetEnt.nombre} queda Paralizado por ${sp.nombre} (${tot} vs CD ${st.cdConjuro}).`, 'magia');
        } else {
          this.addLog(`🛡️ ${targetEnt.nombre} resiste ${sp.nombre} (${tot} vs CD ${st.cdConjuro}).`, 'info');
        }
      } else if (sp.resolucion === 'arma_espiritual') {
        if (!targetEnt || targetEnt.bando !== 'enemigo' || !targetEnt.vivo) return { ok: false, motivo: 'Elige un enemigo.' };
        this.invocaciones = this.invocaciones.filter((iv) => iv.lanzadorId !== h.id);
        this.invocaciones.push({
          id: `inv_${Date.now().toString(36)}`,
          lanzadorId: h.id,
          x: targetEnt.x,
          y: targetEnt.y,
          turnos: sp.duracion || 3,
          atacoEsteTurno: true
        });
        const r = Dice.rollD20();
        const tot = r.chosen + st.ataqueMagico;
        if (tot >= targetEnt.ca) {
          const d = Dice.rollExpr(sp.dano).total + st.modMagico;
          this.aplicarDanoEnemigo(targetEnt, d, h, {});
          this.addLog(`⚔️ Arma Espiritual golpea a ${targetEnt.nombre} por ${d} daño de fuerza (${tot} vs CA ${targetEnt.ca}).`, 'magia');
        } else {
          this.addLog(`⚔️ Arma Espiritual aparece junto a ${targetEnt.nombre} pero falla (${tot} vs CA ${targetEnt.ca}).`, 'info');
        }
      } else if (sp.resolucion === 'aura') {
        this.addEstado(h, sp.efectoEstado);
        this.emitVfx({ tipo: 'aoe', cells: Geo.computeSpellArea(this, 'aura_2', h, h.x, h.y), color: '#fde047' });
        this.addLog(`👼 ${h.nombre} invoca Espíritus Guardianes (Aura 2 cas., 3 turnos).`, 'magia');
      } else if (sp.resolucion === 'taumaturgia') {
        const door = Geo.getDoorAt(this, tx, ty);
        if (door && door.tipo === 'normal') {
          door.abierta = !door.abierta;
          if (door.abierta) this.revelarTrasPuerta(door);
          this.addLog(`🔔 Taumaturgia ${door.abierta ? 'abre' : 'cierra'} la puerta a distancia.`, 'magia');
        } else {
          this.addLog(`🔔 ${h.nombre} genera un estruendo con Taumaturgia para distraer a los enemigos.`, 'magia');
        }
      } else if (sp.resolucion === 'disipar') {
        this.zonas = this.zonas.filter((z) => !z.celdas.some((c) => c.x === tx && c.y === ty));
        if (targetEnt) {
          targetEnt.estados = [];
        }
        this.addLog(`🔮 ${h.nombre} disipa los efectos mágicos en (${tx},${ty}).`, 'magia');
      }

      this.comprobarFinCombateOVictoria();
      return { ok: true };
    }

    romperConcentracion(h, silencioso) {
      if (!h.concentracion) return;
      const prev = h.concentracion;
      h.concentracion = null;
      this.zonas = this.zonas.filter((z) => z.lanzadorId !== h.id);
      if (prev === 'espiritus_guardianes') this.removeEstado(h, 'espiritus_guardianes');
      if (!silencioso) {
        this.addLog(`💔 ${h.nombre} pierde la Concentración en ${D.getConjuro(prev)?.nombre || prev}.`, 'peligro');
      }
    }

    // ========================================================================
    // HABILIDADES DE CLASE Y CONSUMIBLES
    // ========================================================================
    usarHabilidadClase(heroId, habId) {
      const h = this.getEntidadPorId(heroId);
      if (!h || this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };

      if (habId === 'tomar_aliento') {
        if (h.claseId !== 'guerrero') return { ok: false, motivo: 'Solo Guerrero.' };
        if (h.habilidadesUsadas.tomar_aliento) return { ok: false, motivo: 'Ya usado en esta misión.' };
        if (h.accionAdicionalUsada) return { ok: false, motivo: 'Ya usaste tu Acción Adicional.' };
        h.accionAdicionalUsada = true;
        h.habilidadesUsadas.tomar_aliento = true;
        const cura = Dice.rollDie(10) + h.nivel;
        const antes = h.pg;
        h.pg = Math.min(h.pgMax, h.pg + cura);
        this.emitSfx('heal');
        this.emitVfx({ tipo: 'floatText', x: h.x, y: h.y, text: `+${h.pg - antes} PG`, color: '#4ade80' });
        this.addLog(`💪 ${h.nombre} usa Tomar Aliento y recupera ${h.pg - antes} PG (1d10+${h.nivel}).`, 'exito');
        return { ok: true };
      }

      if (habId === 'oleada_accion') {
        if (h.claseId !== 'guerrero' || h.nivel < 2) return { ok: false, motivo: 'Requiere Guerrero Nv. 2.' };
        if (h.habilidadesUsadas.oleada_accion) return { ok: false, motivo: 'Ya usado en esta misión.' };
        h.habilidadesUsadas.oleada_accion = true;
        h.accionesRestantes += 1;
        this.emitSfx('buff');
        this.addLog(`⚡ ${h.nombre} activa Oleada de Acción (+1 Acción completa gratis este turno).`, 'exito');
        return { ok: true };
      }

      if (habId === 'recuperacion_arcana') {
        if (h.claseId !== 'mago') return { ok: false, motivo: 'Solo Mago.' };
        if (this.fase === 'combate') return { ok: false, motivo: 'Solo puede usarse fuera de combate.' };
        if (h.habilidadesUsadas.recuperacion_arcana) return { ok: false, motivo: 'Ya usado en esta misión.' };
        if ((h.espaciosUsados[1] || 0) <= 0) return { ok: false, motivo: 'Ya tienes todos los espacios Nv. 1 llenos.' };
        h.habilidadesUsadas.recuperacion_arcana = true;
        h.espaciosUsados[1] = Math.max(0, h.espaciosUsados[1] - 1);
        this.emitSfx('spell');
        this.addLog(`🔮 ${h.nombre} usa Recuperación Arcana y recupera 1 espacio de Nivel 1.`, 'magia');
        return { ok: true };
      }

      if (habId === 'expulsar_no_muertos') {
        if (h.claseId !== 'clerigo' || h.nivel < 2) return { ok: false, motivo: 'Requiere Clérigo Nv. 2.' };
        if (h.habilidadesUsadas.expulsar_no_muertos) return { ok: false, motivo: 'Ya usado en esta misión.' };
        if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Requiere 1 Acción.' };
        h.accionesRestantes -= 1;
        h.habilidadesUsadas.expulsar_no_muertos = true;
        const st = this.getHeroStats(h);
        const destruir = h.nivel >= 5;
        let afectados = 0;
        for (const e of this.enemigos) {
          if (!e.vivo || !e.revelado || e.tipoCriatura !== 'no_muerto') continue;
          if (Geo.entityDist(h, e, true) > 6) continue;
          const r = Dice.rollD20();
          const tot = r.chosen + ((e.salvaciones && e.salvaciones.SAB) || 0);
          if (tot < st.cdConjuro) {
            afectados++;
            if (destruir) {
              this.aplicarDanoEnemigo(e, e.pg, h, { extraTag: 'DESTRUIDO' });
            } else {
              this.addEstado(e, { id: 'huyendo', turnos: 2 });
            }
          }
        }
        this.emitSfx('spell');
        this.addLog(`☀️ ${h.nombre} canaliza ${destruir ? 'Destruir' : 'Expulsar'} No Muertos (CD ${st.cdConjuro}): ${afectados} no muerto(s) afectados.`, 'magia');
        this.comprobarFinCombateOVictoria();
        return { ok: true };
      }

      return { ok: false, motivo: 'Habilidad no reconocida.' };
    }

    usarConsumible(heroId, invIdx, targetId) {
      const h = this.getEntidadPorId(heroId);
      if (!h || this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      const it = h.inventario[invIdx];
      if (!it) return { ok: false, motivo: 'Objeto no encontrado.' };

      // Pergamino mágico
      if (it.id === 'pergamino_magico' && it.conjuroId) {
        const res = this.lanzarConjuro(heroId, it.conjuroId, { entityId: targetId, x: h.x, y: h.y }, { desdePergamino: true });
        if (res.ok) this.consumeItem(h, invIdx);
        return res;
      }

      const def = D.getEquipo(it.id);
      if (!def) return { ok: false, motivo: 'Objeto desconocido.' };

      if (def.id === 'pocion_curacion') {
        if (h.accionAdicionalUsada) return { ok: false, motivo: 'Poción de curación requiere Acción Adicional.' };
        h.accionAdicionalUsada = true;
        this.consumeItem(h, invIdx);
        const cura = Dice.rollExpr(def.curacion).total;
        const antes = h.pg;
        h.pg = Math.min(h.pgMax, h.pg + cura);
        this.emitSfx('heal');
        this.emitVfx({ tipo: 'floatText', x: h.x, y: h.y, text: `+${h.pg - antes} PG`, color: '#4ade80' });
        this.addLog(`🧪 ${h.nombre} bebe una Poción de curación (+${h.pg - antes} PG).`, 'exito');
        return { ok: true };
      }

      if (def.id === 'antorcha') {
        this.consumeItem(h, invIdx);
        h.antorchaTurnos = def.duracionTurnos || 10;
        this.emitSfx('buff');
        this.addLog(`🔥 ${h.nombre} enciende una Antorcha (ilumina 4 casillas durante ${h.antorchaTurnos} turnos).`, 'info');
        return { ok: true };
      }

      if (def.id === 'kit_sanador') {
        if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Requiere 1 Acción.' };
        const caido = this.heroes.find((al) => (targetId ? al.id === targetId : al.pg <= 0 && !al.muerto && Geo.isAdjacent(h, al)));
        if (!caido || caido.pg > 0) return { ok: false, motivo: 'Necesitas estar adyacente a un aliado caído a 0 PG.' };
        h.accionesRestantes -= 1;
        this.consumeItem(h, invIdx);
        caido.estabilizado = true;
        caido.pg = 1;
        this.emitSfx('heal');
        this.addLog(`🩹 ${h.nombre} estabiliza a ${caido.nombre} con el Kit de sanador.`, 'exito');
        return { ok: true };
      }

      return { ok: false, motivo: 'Este objeto no es consumible.' };
    }

    equiparObjeto(heroId, invIdx) {
      const h = this.getEntidadPorId(heroId);
      if (!h) return { ok: false };
      const it = h.inventario[invIdx];
      if (!it) return { ok: false };
      const def = D.getEquipo(it.id);
      if (!def) return { ok: false };

      if (def.categoria === 'arma') {
        if (def.aDistancia) {
          const prev = h.armaDistanciaId;
          h.armaDistanciaId = def.id;
          this.consumeItem(h, invIdx);
          if (prev) this.addItemToHero(h, prev, 1);
        } else {
          const prev = h.armaId;
          h.armaId = def.id;
          if (def.propiedades.includes('dos_manos') && h.escudoId) {
            this.addItemToHero(h, h.escudoId, 1);
            h.escudoId = null;
          }
          this.consumeItem(h, invIdx);
          if (prev) this.addItemToHero(h, prev, 1);
        }
      } else if (def.categoria === 'armadura') {
        const prev = h.armaduraId;
        h.armaduraId = def.id;
        this.consumeItem(h, invIdx);
        if (prev && prev !== 'sin_armadura') this.addItemToHero(h, prev, 1);
      } else if (def.categoria === 'escudo') {
        const prev = h.escudoId;
        h.escudoId = def.id;
        this.consumeItem(h, invIdx);
        if (prev) this.addItemToHero(h, prev, 1);
      } else if (def.categoria === 'accesorio') {
        const prev = h.accesorioId;
        h.accesorioId = def.id;
        this.consumeItem(h, invIdx);
        if (prev) this.addItemToHero(h, prev, 1);
      }
      this.addLog(`🎒 ${h.nombre} equipa ${def.nombre}.`, 'info');
      return { ok: true };
    }

    // ========================================================================
    // EXPLORACIÓN: PUERTAS, TRAMPAS Y BÚSQUEDA DE TESOROS (Págs. 4–6)
    // ========================================================================
    interactuarPuerta(heroId, doorId, accion) {
      const h = this.getEntidadPorId(heroId);
      const door = this.puertas.find((p) => p.id === doorId);
      if (!h || !door) return { ok: false, motivo: 'Puerta no encontrada.' };
      if (this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      if (Geo.tileDist(h.x, h.y, door.x, door.y, false) > 1) {
        return { ok: false, motivo: 'Debes estar en una casilla ortogonal adyacente a la puerta.' };
      }

      const st = this.getHeroStats(h);
      const rPuertas = D.getReglas().puertas;

      if (accion === 'abrir' || accion === 'cerrar') {
        if (!door.desbloqueada) return { ok: false, motivo: 'La puerta está cerrada con llave. Usa Forzar cerradura o Derribar.' };
        if (h.puertaGratisUsada) return { ok: false, motivo: 'Ya usaste tu interacción gratuita con puertas este turno.' };
        h.puertaGratisUsada = true;
        door.abierta = (accion === 'abrir');
        this.emitSfx('door');
        if (door.abierta) {
          this.addLog(`🚪 ${h.nombre} abre la puerta.`, 'info');
          this.revelarTrasPuerta(door);
        } else {
          this.addLog(`🚪 ${h.nombre} cierra la puerta bloqueando la línea de visión.`, 'info');
        }
        return { ok: true };
      }

      if (accion === 'forzar') {
        if (door.desbloqueada) return { ok: false, motivo: 'Esta puerta ya está desbloqueada.' };
        if (!this.hasItem(h, 'herramientas_ladron')) return { ok: false, motivo: 'Necesitas Herramientas de ladrón.' };
        if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Requiere 1 Acción.' };
        h.accionesRestantes -= 1;

        const bc = h.claseId === 'picaro' ? st.bc * 2 : st.bc; // Pericia (pág. 2)
        const guia = this.consumirGuia(h);
        const r = Dice.rollD20();
        const mod = (h.atributos.DES || 0) + bc + guia;
        const tot = r.chosen + mod;
        const cd = door.cd || rPuertas.cdForzarEstandar;
        this.recordRoll(`${h.nombre}: Forzar cerradura`, `d20(${r.chosen})+${mod} vs CD ${cd}`, tot, tot >= cd ? '🗝️ ABIERTA' : '🔒 FALLO');
        if (tot >= cd) {
          door.desbloqueada = true;
          door.abierta = true;
          this.emitSfx('door');
          this.addLog(`🗝️ ${h.nombre} fuerza la cerradura con éxito (${tot} vs CD ${cd}) y abre la puerta.`, 'exito');
          this.revelarTrasPuerta(door);
          return { ok: true, exito: true };
        } else {
          this.emitSfx('miss');
          this.addLog(`🔒 ${h.nombre} no logra forzar la cerradura (${tot} vs CD ${cd}).`, 'info');
          return { ok: true, exito: false };
        }
      }

      if (accion === 'derribar') {
        if (door.desbloqueada) return { ok: false, motivo: 'Esta puerta ya está desbloqueada.' };
        if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Requiere 1 Acción.' };
        h.accionesRestantes -= 1;

        const cd = (door.cd || rPuertas.cdForzarEstandar) + rPuertas.derribarBonusCD;
        const guia = this.consumirGuia(h);
        const r = Dice.rollD20();
        const mod = (h.atributos.FUE || 0) + guia;
        const tot = r.chosen + mod;
        // Tanto si falla como si derriba, el ruido alerta a los enemigos (+2 Iniciativa, pág. 5)
        this.alertaRuidoPendiente = true;
        this.recordRoll(`${h.nombre}: Derribar puerta`, `d20(${r.chosen})${Dice.formatMod(mod)} vs CD ${cd}`, tot, tot >= cd ? '💥 DERRIBADA' : '⚠️ RUIDO');
        if (tot >= cd) {
          door.desbloqueada = true;
          door.abierta = true;
          this.emitSfx('crit');
          this.addLog(`💥 ${h.nombre} derriba la puerta a golpes (${tot} vs CD ${cd}). ¡El estruendo alerta a los enemigos (+2 Iniciativa)!`, 'peligro');
          this.revelarTrasPuerta(door);
          return { ok: true, exito: true };
        } else {
          this.emitSfx('hit');
          this.addLog(`⚠️ ${h.nombre} golpea la puerta sin abrirla (${tot} vs CD ${cd}). ¡El ruido alerta a los enemigos del interior!`, 'peligro');
          return { ok: true, exito: false };
        }
      }

      return { ok: false, motivo: 'Acción de puerta no válida.' };
    }

    revelarTrasPuerta(door) {
      let nuevosEnemigos = false;
      [door.salaA, door.salaB].forEach((sid) => {
        const room = this.salas.find((s) => s.id === sid);
        if (room && !room.revelada) {
          room.revelada = true;
          this.addLog(`🗺️ Se revela «${room.nombre}»${room.iluminada ? '' : ' (¡A oscuras! Sin luz sufres Desventaja)'}.`, 'sistema');
          for (const e of this.enemigos) {
            if (e.salaId === room.id && e.vivo && !e.revelado) {
              e.revelado = true;
              nuevosEnemigos = true;
            }
          }
        }
      });
      if (nuevosEnemigos) {
        this.iniciarCombate();
      }
    }

    consumirGuia(h) {
      if (this.getEstado(h, 'guia')) {
        this.removeEstado(h, 'guia');
        return Dice.rollDie(4);
      }
      return 0;
    }

    buscarPuertasSecretas(heroId) {
      const h = this.getEntidadPorId(heroId);
      if (!h || this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Requiere 1 Acción.' };
      h.accionesRestantes -= 1;

      const room = Geo.getRoomAt(this, h.x, h.y);
      const cd = D.getReglas().puertas.cdPuertaSecreta || 13;
      const dis = !Geo.isTileLit(this, h.x, h.y);
      const r = Dice.rollD20({ disadvantage: dis });
      const guia = this.consumirGuia(h);
      const tot = r.chosen + (h.atributos.SAB || 0) + guia;
      const secretas = this.puertas.filter((p) => p.tipo === 'secreta' && !p.descubierta && room && (p.salaA === room.id || p.salaB === room.id));

      this.recordRoll(`${h.nombre}: Buscar puerta secreta`, `d20(${r.chosen})${Dice.formatMod(h.atributos.SAB || 0)} vs CD ${cd}`, tot, (secretas.length && tot >= cd) ? '🔎 HALLADA' : '—');
      if (secretas.length > 0 && tot >= cd) {
        secretas.forEach((p) => {
          p.descubierta = true;
          p.desbloqueada = true;
        });
        this.emitSfx('treasure');
        this.addLog(`🔎 ¡${h.nombre} descubre una Puerta Secreta en ${room.nombre} (${tot} vs CD ${cd})!`, 'exito');
      } else {
        this.addLog(`🔎 ${h.nombre} registra los muros (${tot} vs CD ${cd}) pero no encuentra pasadizos ocultos.`, 'info');
      }
      return { ok: true };
    }

    buscarTrampas(heroId) {
      const h = this.getEntidadPorId(heroId);
      if (!h || this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Requiere 1 Acción.' };
      h.accionesRestantes -= 1;

      const room = Geo.getRoomAt(this, h.x, h.y);
      const mod = Math.max(h.atributos.SAB || 0, h.atributos.INT || 0);
      const dis = !Geo.isTileLit(this, h.x, h.y);
      const r = Dice.rollD20({ disadvantage: dis });
      const guia = this.consumirGuia(h);
      const tot = r.chosen + mod + guia;

      const halladas = [];
      for (const tr of this.trampas) {
        if (tr.desactivada || tr.revelada) continue;
        const inRoom = room && tr.salaId === room.id;
        const nearCorridor = Geo.tileDist(h.x, h.y, tr.x, tr.y, true) <= 6 && Geo.computeTileLoS(this, h.x, h.y, tr.x, tr.y, 'heroe').visible;
        if (!inRoom && !nearCorridor) continue;
        const def = D.getTrampa(tr.tipo);
        if (tot >= def.cd) {
          tr.revelada = true;
          halladas.push(def.nombre);
        }
      }
      this.recordRoll(`${h.nombre}: Buscar trampas`, `d20(${r.chosen})${Dice.formatMod(mod)} = ${tot}`, tot, halladas.length ? '⚠️ DETECTADA' : '✅ LIMPIO');
      if (halladas.length > 0) {
        this.emitSfx('trap');
        this.addLog(`⚠️ ¡${h.nombre} detecta trampa(s): ${halladas.join(', ')} (tirada ${tot})!`, 'peligro');
      } else {
        this.addLog(`🔎 ${h.nombre} busca trampas (tirada ${tot}) y no detecta ningún mecanismo oculto.`, 'info');
      }
      return { ok: true };
    }

    desactivarTrampa(heroId, trapId) {
      const h = this.getEntidadPorId(heroId);
      const tr = this.trampas.find((t) => t.id === trapId && t.revelada && !t.desactivada);
      if (!h || !tr) return { ok: false, motivo: 'Trampa no disponible.' };
      if (this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      if (!this.hasItem(h, 'herramientas_ladron')) return { ok: false, motivo: 'Requiere Herramientas de ladrón.' };
      if (Geo.tileDist(h.x, h.y, tr.x, tr.y, true) > 1) return { ok: false, motivo: 'Debes estar en una casilla adyacente.' };
      if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Requiere 1 Acción.' };
      h.accionesRestantes -= 1;

      const def = D.getTrampa(tr.tipo);
      const st = this.getHeroStats(h);
      const bc = h.claseId === 'picaro' ? st.bc * 2 : st.bc; // Pericia
      const guia = this.consumirGuia(h);
      const r = Dice.rollD20();
      const tot = r.chosen + (h.atributos.DES || 0) + bc + guia;
      this.recordRoll(`${h.nombre}: Desactivar ${def.nombre}`, `d20(${r.chosen})+${(h.atributos.DES || 0) + bc} vs CD ${def.cd}`, tot, tot >= def.cd ? '🛠️ DESACTIVADA' : '💥 FALLO');

      if (tot >= def.cd) {
        tr.desactivada = true;
        this.emitSfx('treasure');
        this.repartirPX(D.getReglas().trampasReglas.pxDesactivar || 25, `desactivar ${def.nombre}`);
        this.addLog(`🛠️ ${h.nombre} desactiva ${def.nombre} (${tot} vs CD ${def.cd}) y el grupo gana +25 PX.`, 'exito');
      } else if (def.cd - tot >= 5) {
        this.addLog(`💥 ${h.nombre} falla gravemente al desactivar ${def.nombre} (${tot} vs CD ${def.cd}) ¡y la activa!`, 'peligro');
        this.activarTrampa(tr, h);
      } else {
        this.emitSfx('miss');
        this.addLog(`⚠️ ${h.nombre} no logra desactivar ${def.nombre} (${tot} vs CD ${def.cd}), pero evita activarla.`, 'info');
      }
      return { ok: true };
    }

    buscarTesoro(heroId) {
      const h = this.getEntidadPorId(heroId);
      if (!h || this.getEntidadActiva()?.id !== heroId) return { ok: false, motivo: 'No es tu turno.' };
      if (this.fase === 'combate') return { ok: false, motivo: 'No puedes buscar tesoros mientras haya enemigos activos.' };
      if (h.accionesRestantes <= 0) return { ok: false, motivo: 'Requiere 1 Acción.' };

      const room = Geo.getRoomAt(this, h.x, h.y);
      if (!room) return { ok: false, motivo: 'No estás en una sala.' };
      if (room.tesoroBuscado) return { ok: false, motivo: 'Ya se buscó tesoro en esta sala (máx. 1 vez por sala).' };

      h.accionesRestantes -= 1;
      room.tesoroBuscado = true;

      const cofre = this.muebles.find((m) => m.tipo === 'cofre' && !m.abierto && (m.salaId === room.id || Geo.getRoomAt(this, m.x, m.y)?.id === room.id));
      let bonus = 0;
      if (cofre) {
        cofre.abierto = true;
        bonus = D.getReglas().bonusCofreTesoro || 4;
      }

      const r = Dice.rollDie(20);
      const tot = r + bonus;
      const tabla = D.getReglas().tablaTesoros;
      const res = tabla.find((row) => tot >= row.min && tot <= row.max) || tabla[tabla.length - 1];
      this.recordRoll(`${h.nombre}: Buscar Tesoro`, `1d20(${r})${bonus ? `+${bonus}(Cofre)` : ''} = ${tot}`, tot, '💎 BOTÍN');

      if (res.tipo === 'monstruo_errante') {
        const tipo = Math.random() < 0.5 ? 'goblin' : 'esqueleto';
        const def = D.getEnemigo(tipo);
        const puerta = this.puertas.find((p) => p.salaA === room.id || p.salaB === room.id) || { x: h.x, y: h.y };
        const spawn = this.buscarCasillaLibreCercana(puerta.x, puerta.y) || { x: h.x, y: h.y };
        const err = {
          id: `e_err_${Date.now().toString(36)}`,
          bando: 'enemigo',
          tipoId: def.id,
          nombre: `${def.nombre} Errante`,
          spriteId: def.spriteId,
          icono: def.icono,
          tipoCriatura: def.tipo,
          tamano: 1,
          x: spawn.x,
          y: spawn.y,
          salaId: room.id,
          pg: def.pg,
          pgMax: def.pg,
          ca: def.ca,
          velocidad: def.velocidad,
          iniciativaMod: def.iniciativaMod,
          salvaciones: { ...def.salvaciones },
          ataqueBonus: def.ataqueBonus,
          dano: def.dano,
          tipoDano: def.tipoDano,
          alcanceCuerpo: def.alcanceCuerpo,
          alcanceDistancia: def.alcanceDistancia,
          vulnerableContundente: def.vulnerableContundente,
          rasgoId: def.rasgoId,
          rasgoNombre: def.rasgoNombre,
          px: def.px,
          po: def.po,
          vivo: true,
          revelado: true,
          estados: [],
          iniciativa: 0,
          actuoEnCombate: false
        };
        this.enemigos.push(err);
        this.addLog(`👹 ¡Monstruo errante! (${tot}): Aparece un ${err.nombre} y ataca de inmediato.`, 'peligro');
        this.iniciarCombate();
      } else if (res.tipo === 'trampa_tesoro') {
        const s = this.tiradaSalvacionHeroe(h, 'CON', 12);
        if (!s.exito) {
          const dmg = Dice.rollDie(6);
          this.aplicarDanoHeroe(h, dmg, 'Aguja envenenada');
          this.addLog(`💉 ¡Trampa de tesoro! (${tot}): Aguja envenenada inflige ${dmg} daño (CON ${s.total} vs CD 12).`, 'peligro');
        } else {
          this.addLog(`💉 ¡Trampa de tesoro! (${tot}): ${h.nombre} resiste el veneno (CON ${s.total} vs CD 12).`, 'exito');
        }
      } else if (res.tipo === 'nada') {
        this.addLog(`🕸️ Búsqueda en ${room.nombre} (${tot}): ${res.desc}`, 'info');
      } else if (res.tipo === 'monedas') {
        const po = Dice.rollExpr('2d6').total * 5;
        h.po += po;
        this.emitSfx('treasure');
        this.addLog(`🪙 ¡Bolsa de monedas! (${tot}): ${h.nombre} encuentra ${po} PO.`, 'exito');
      } else if (res.tipo === 'suministros') {
        this.addItemToHero(h, 'antorcha', 1);
        this.addItemToHero(h, 'pocion_curacion', 1);
        this.emitSfx('treasure');
        this.addLog(`🎒 ¡Suministros! (${tot}): ${h.nombre} obtiene 1 Antorcha y 1 Poción de curación.`, 'exito');
      } else if (res.tipo === 'gema') {
        h.po += 50;
        this.emitSfx('treasure');
        this.addLog(`💎 ¡Gema valiosa! (${tot}): +50 PO para ${h.nombre}.`, 'exito');
      } else if (res.tipo === 'pergamino') {
        const candidatos = D.listarConjuros().filter((c) => c.nivel === 1 || c.nivel === 2);
        const sp = candidatos[Math.floor(Math.random() * candidatos.length)];
        this.addItemToHero(h, 'pergamino_magico', 1, { conjuroId: sp.id, nombreCustom: `Pergamino: ${sp.nombre}` });
        this.emitSfx('treasure');
        this.addLog(`📜 ¡Pergamino mágico! (${tot}): ${h.nombre} encuentra un Pergamino de «${sp.nombre}».`, 'magia');
      } else if (res.tipo === 'objeto_magico') {
        const magicos = ['espada_larga_mas1', 'escudo_mas1', 'anillo_proteccion'];
        const pick = magicos[Math.floor(Math.random() * magicos.length)];
        const itemDef = D.getEquipo(pick);
        this.addItemToHero(h, pick, 1);
        this.emitSfx('levelup');
        this.addLog(`✨ ¡OBJETO MÁGICO! (${tot}): ${h.nombre} encuentra «${itemDef.nombre}» (${itemDef.desc}).`, 'critico');
      }

      return { ok: true, resultado: res };
    }

    buscarCasillaLibreCercana(cx, cy) {
      const fake = { id: '__tmp', bando: 'enemigo', tamano: 1 };
      for (let rad = 1; rad <= 3; rad++) {
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            const x = cx + dx, y = cy + dy;
            if (Geo.isPassableForEntity(this, fake, x, y, { mustBeEmpty: true })) {
              return { x, y };
            }
          }
        }
      }
      return null;
    }

    // ========================================================================
    // DAÑO, SALVACIONES, REACCIONES, PX Y SUBIDA DE NIVEL
    // ========================================================================
    tiradaSalvacionHeroe(h, attr, cd) {
      const st = this.getHeroStats(h);
      const r = Dice.rollD20();
      const bend = this.getEstado(h, 'bendecido') ? Dice.rollDie(4) : 0;
      const mod = (h.atributos[attr] || 0) + st.bonusSalvacion + bend;
      const total = r.chosen + mod;
      return { total, exito: total >= cd, roll: r };
    }

    aplicarDanoEnemigo(en, dmg, fuenteHeroe, opts) {
      if (!en.vivo) return;
      en.pg = Math.max(0, en.pg - dmg);
      // Despertar si estaba dormido
      if (this.getEstado(en, 'dormido')) this.removeEstado(en, 'dormido');

      const tag = opts && opts.extraTag ? ` ${opts.extraTag}` : '';
      this.emitVfx({
        tipo: 'floatText',
        x: en.x + (en.tamano - 1) * 0.5,
        y: en.y,
        text: `-${dmg}${opts && opts.crit ? '!' : ''}${tag}`,
        color: opts && opts.crit ? '#fde047' : '#fb7185'
      });

      if (en.pg <= 0) {
        en.vivo = false;
        this.emitSfx('enemy_die');
        this.emitVfx({ tipo: 'explosion', x: en.x, y: en.y, color: '#ef4444' });
        this.addLog(`☠️ ¡${en.nombre} ha sido derrotado! (+${en.px} PX, +${en.po} PO)`, 'exito');
        this.repartirPX(en.px, en.nombre);
        if (fuenteHeroe) fuenteHeroe.po += en.po;
        this.limpiarOrdenCombate();
      }
    }

    aplicarDanoHeroe(h, dmg, fuenteNombre) {
      let finalDmg = dmg;
      // Pícaro Nv. 5: Esquiva Asombrosa (Reacción: mitad de daño)
      if (h.claseId === 'picaro' && h.nivel >= 5 && !h.reaccionUsada && finalDmg > 1) {
        h.reaccionUsada = true;
        finalDmg = Math.floor(finalDmg / 2);
        this.addLog(`🌀 ${h.nombre} usa Esquiva Asombrosa (Reacción) y reduce el daño a ${finalDmg}.`, 'exito');
      }

      h.pg = Math.max(0, h.pg - finalDmg);
      this.emitVfx({ tipo: 'floatText', x: h.x, y: h.y, text: `-${finalDmg}`, color: '#ef4444' });

      // Comprobación de Concentración (CON CD 10, pág. 6)
      if (h.concentracion && h.pg > 0) {
        const s = this.tiradaSalvacionHeroe(h, 'CON', D.getReglas().cdConcentracion || 10);
        if (!s.exito) {
          this.romperConcentracion(h, false);
        }
      }

      if (h.pg <= 0) {
        this.romperConcentracion(h, true);
        this.addLog(`🩸 ¡${h.nombre} cae a 0 PG por ${fuenteNombre}! Un aliado puede estabilizarlo o curarlo.`, 'peligro');
      }
    }

    repartirPX(pxTotal) {
      const vivos = this.heroes.filter((h) => !h.muerto);
      if (vivos.length === 0) return;
      const cada = Math.max(1, Math.round(pxTotal / vivos.length));
      for (const h of vivos) {
        h.px += cada;
        this.comprobarSubidaNivel(h);
      }
    }

    comprobarSubidaNivel(h) {
      const tabla = D.getReglas().niveles;
      while (h.nivel < 5) {
        const next = tabla.find((n) => n.nivel === h.nivel + 1);
        if (!next || h.px < next.px) break;
        h.nivel += 1;
        const cls = D.getClase(h.claseId);
        const gananciaPG = Math.max(1, cls.pgSubirBase + (h.atributos.CON || 0));
        h.pgMax += gananciaPG;
        h.pg = Math.min(h.pgMax, h.pg + gananciaPG);
        if (h.nivel === 4) {
          h.mejoraNivel4Pendiente = true;
          if (cls.trucoNivel4 && !h.trucos.includes(cls.trucoNivel4)) {
            h.trucos.push(cls.trucoNivel4);
          }
        }
        this.emitSfx('levelup');
        this.addLog(`⭐ ¡${h.nombre} sube a NIVEL ${h.nivel}! (+${gananciaPG} PG máx., BC +${this.getBC(h.nivel)})`, 'critico');
      }
    }

    aplicarMejoraNivel4(heroId, attr1, attr2) {
      const h = this.getEntidadPorId(heroId);
      if (!h || !h.mejoraNivel4Pendiente) return { ok: false };
      const maxMod = D.getReglas().maxModificador || 5;
      if (h.atributos[attr1] !== undefined) h.atributos[attr1] = Math.min(maxMod, h.atributos[attr1] + 1);
      if (h.atributos[attr2] !== undefined) h.atributos[attr2] = Math.min(maxMod, h.atributos[attr2] + 1);
      h.mejoraNivel4Pendiente = false;
      this.addLog(`📈 ${h.nombre} mejora +1 ${attr1} y +1 ${attr2}.`, 'exito');
      return { ok: true };
    }

    // ========================================================================
    // IA TÁCTICA DE ENEMIGOS (Goblin, Esqueleto, Orco, Ogro 2×2)
    // ========================================================================
    ejecutarTurnoEnemigo(enemyId) {
      const en = this.getEntidadPorId(enemyId);
      if (!en || en.bando !== 'enemigo' || !en.vivo) return;

      // Comprobar daño de Espíritus Guardianes al empezar turno en aura (pág. 8)
      for (const h of this.heroes) {
        if (h.pg <= 0) continue;
        const eg = this.getEstado(h, 'espiritus_guardianes');
        if (eg && Geo.entityDist(h, en, true) <= (eg.radio || 2)) {
          const st = this.getHeroStats(h);
          const r = Dice.rollD20();
          const tot = r.chosen + ((en.salvaciones && en.salvaciones.SAB) || 0);
          let d = Dice.rollExpr(eg.dano || '3d8').total;
          if (tot >= st.cdConjuro) d = Math.floor(d / 2);
          this.aplicarDanoEnemigo(en, d, h, { extraTag: 'ESPÍRITUS' });
          this.addLog(`👼 Espíritus Guardianes dañan a ${en.nombre} por ${d} daño radiante.`, 'magia');
          if (!en.vivo) return;
        }
      }

      // Dormido o Paralizado: no actúa (Paralizado repite salvación SAB al final)
      if (this.getEstado(en, 'dormido')) {
        this.addLog(`💤 ${en.nombre} sigue dormido este turno.`, 'info');
        return;
      }
      if (this.getEstado(en, 'paralizado')) {
        this.addLog(`⛓️ ${en.nombre} está Paralizado y pierde su turno.`, 'info');
        const r = Dice.rollD20();
        if (r.chosen + ((en.salvaciones && en.salvaciones.SAB) || 0) >= 13) {
          this.removeEstado(en, 'paralizado');
          this.addLog(`⛓️ ${en.nombre} se libera de la parálisis al final de su turno.`, 'info');
        }
        return;
      }

      // Elegir héroe objetivo visible (no invisible y con PG > 0)
      const objetivos = this.heroes.filter((h) => h.pg > 0 && !this.getEstado(h, 'invisible'));
      if (objetivos.length === 0) return;

      objetivos.sort((a, b) => Geo.entityDist(en, a, true) - Geo.entityDist(en, b, true));
      const target = objetivos[0];

      // Si está huyendo por Expulsar No Muertos: se aleja del héroe más cercano
      if (this.getEstado(en, 'huyendo')) {
        const map = Geo.computeMovementMap(this, en, en.velocidad, { allowDiag: this.reglasActivas.permitirDiagonales });
        let bestCell = null;
        let bestD = Geo.entityDist(en, target, true);
        for (const c of map.reachable) {
          const d = Geo.tileDist(c.x, c.y, target.x, target.y, true);
          if (d > bestD) { bestD = d; bestCell = c; }
        }
        if (bestCell) {
          en.x = bestCell.x;
          en.y = bestCell.y;
          this.addLog(`💨 ${en.nombre} huye despavorido por Expulsar No Muertos.`, 'magia');
        }
        return;
      }

      const distInicial = Geo.entityDist(en, target, true);

      // Si ya puede atacar a distancia (Goblin con arco 6 cas. y LdV)
      if (en.alcanceDistancia > 0 && distInicial <= en.alcanceDistancia && distInicial > 1 && Geo.computeEntityLoS(this, en, target).visible) {
        this.resolverAtaqueEnemigo(en, target, false, true);
        return;
      }

      // Movimiento hacia el objetivo si no está en cuerpo a cuerpo
      if (distInicial > 1 && !this.getEstado(en, 'apresado')) {
        // Orco Agresivo: +2 casillas si se mueve hacia un héroe (pág. 3)
        let vel = en.velocidad + (en.bonusVelHaciaHeroe || 0);
        if (this.getEstado(en, 'ralentizado')) vel = Math.max(1, vel - 2);
        const map = Geo.computeMovementMap(this, en, vel, {
          allowDiag: this.reglasActivas.permitirDiagonales,
          enemyCanOpenNormalDoors: true
        });
        let best = null;
        let bestD = distInicial;
        for (const c of map.reachable) {
          const fake = { x: c.x, y: c.y, tamano: en.tamano };
          const d = Geo.entityDist(fake, target, true);
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        if (best) {
          const path = map.getPath(best.x, best.y) || [];
          for (const step of path) {
            const door = Geo.getDoorAt(this, step.x, step.y);
            if (door && !door.abierta && door.tipo === 'normal') {
              door.abierta = true;
              this.emitSfx('door');
              this.addLog(`🚪 ${en.nombre} abre la puerta de golpe.`, 'peligro');
            }
          }
          en.x = best.x;
          en.y = best.y;
          this.emitSfx('step');
        }
      }

      // Atacar tras moverse
      const distDespues = Geo.entityDist(en, target, true);
      if (distDespues <= (en.alcanceCuerpo || 1)) {
        this.resolverAtaqueEnemigo(en, target, false, false);
        // Goblin Escurridizo: tras golpear, si quiere puede destrabarse gratis 1 casilla? Lo dejamos ágil si está herido
        if (en.rasgoId === 'escurridizo' && en.pg <= Math.floor(en.pgMax / 2) && !this.getEstado(en, 'apresado')) {
          const map = Geo.computeMovementMap(this, en, 2, { allowDiag: this.reglasActivas.permitirDiagonales });
          const retreat = map.reachable.find((c) => Geo.tileDist(c.x, c.y, target.x, target.y, true) >= 2);
          if (retreat) {
            en.x = retreat.x;
            en.y = retreat.y;
            this.addLog(`👺 ${en.nombre} usa Escurridizo y se destraba gratis.`, 'info');
          }
        }
      } else if (en.alcanceDistancia > 0 && distDespues <= en.alcanceDistancia && Geo.computeEntityLoS(this, en, target).visible) {
        this.resolverAtaqueEnemigo(en, target, false, true);
      } else {
        this.addLog(`👣 ${en.nombre} avanza acechando a ${target.nombre}.`, 'info');
      }
    }

    resolverAtaqueEnemigo(en, hero, esOportunidad, esDistancia) {
      const st = this.getHeroStats(hero);
      const los = Geo.computeEntityLoS(this, en, hero);
      const cob = (esDistancia && los.cover) ? 2 : 0;
      let caObj = st.ca + cob;

      const r = Dice.rollD20();
      const tot = r.chosen + en.ataqueBonus;

      this.emitVfx({
        tipo: esDistancia ? 'projectile' : 'slash',
        fromX: en.x + (en.tamano - 1) * 0.5,
        fromY: en.y + (en.tamano - 1) * 0.5,
        toX: hero.x,
        toY: hero.y,
        color: '#f87171'
      });

      // Reacción automática de Mago: conjuro Escudo (+5 CA hasta próximo turno) si puede anular el golpe!
      if (!r.isFumble && !r.isCrit && tot >= caObj && tot < caObj + 5) {
        if (hero.claseId === 'mago' && !hero.reaccionUsada && (hero.espaciosUsados[1] || 0) < (st.espaciosMax[1] || 0)) {
          hero.reaccionUsada = true;
          hero.espaciosUsados[1] = (hero.espaciosUsados[1] || 0) + 1;
          this.addEstado(hero, { id: 'escudo_arcano', turnos: 1, bonusCA: 5 });
          caObj += 5;
          this.emitSfx('spell');
          this.addLog(`🛡️ ¡${hero.nombre} reacciona con Escudo (+5 CA) y anula el ataque de ${en.nombre}!`, 'magia');
        }
      }

      const impacta = !r.isFumble && (r.isCrit || tot >= caObj);
      this.recordRoll(
        `${en.nombre}${esOportunidad ? ' (AdO)' : ''} → ${hero.nombre}`,
        `d20(${r.chosen})+${en.ataqueBonus} = ${tot} vs CA ${caObj}`,
        tot,
        r.isCrit ? '💥 CRÍTICO' : (impacta ? '🩸 IMPACTO' : '🛡️ BLOQUEADO')
      );

      if (!impacta) {
        this.emitSfx('miss');
        this.emitVfx({ tipo: 'floatText', x: hero.x, y: hero.y, text: 'ESQUIVA', color: '#94a3b8' });
        this.addLog(`🛡️ ${en.nombre} falla su ataque contra ${hero.nombre} (${tot} vs CA ${caObj}).`, 'info');
        return;
      }

      const dmg = Dice.rollExpr(en.dano, { doubleDice: r.isCrit }).total;
      this.emitSfx(r.isCrit ? 'crit' : 'hit');
      this.aplicarDanoHeroe(hero, dmg, en.nombre);
      this.addLog(`🩸 ${en.nombre} golpea a ${hero.nombre} por ${dmg} daño (${tot} vs CA ${caObj}).`, 'peligro');
    }

    // ========================================================================
    // FIN DE COMBATE, VICTORIA, TIENDA Y GUARDADO MULTIPANTALLA
    // ========================================================================
    comprobarFinCombateOVictoria() {
      const heroesEnPie = this.heroes.filter((h) => h.pg > 0);
      if (heroesEnPie.length === 0) {
        this.fase = 'derrota';
        this.addLog('💀 Todos los héroes han caído... ¡Podéis reintentar la aventura!', 'peligro');
        return true;
      }

      const enemigosVivos = this.enemigos.filter((e) => e.vivo);
      if (enemigosVivos.length === 0) {
        // ¿Hay siguiente pantalla en esta aventura multipantalla?
        if (this.pantallaIdx + 1 < this.aventura.pantallas.length) {
          this.addLog(`🚪 ¡Zona despejada! Avanzando a la siguiente pantalla de la aventura...`, 'critico');
          this.guardarProgreso();
          this.cargarPantalla(this.pantallaIdx + 1);
          return true;
        }
        this.fase = 'victoria';
        const pxBonus = this.aventura.objetivo.pxBonus || D.getReglas().pxObjetivoMision || 100;
        this.repartirPX(pxBonus, 'Objetivo de misión');
        if (!this.aventurasCompletadas.includes(this.aventura.id)) {
          this.aventurasCompletadas.push(this.aventura.id);
        }
        this.emitSfx('levelup');
        this.addLog(`🏆 ¡VICTORIA EN «${this.aventura.titulo}»! +${pxBonus} PX repartidos. Progreso guardado.`, 'critico');
        this.guardarProgreso();
        return true;
      }

      const enemigosRevelados = enemigosVivos.filter((e) => e.revelado);
      if (this.fase === 'combate' && enemigosRevelados.length === 0) {
        this.addLog(`✅ Combate finalizado. Volvéis al modo Exploración.`, 'exito');
        this.entrarModoExploracion();
        this.guardarProgreso();
        return false;
      }
      return false;
    }

    comprarEnTienda(heroId, itemId) {
      const h = this.getEntidadPorId(heroId);
      const item = D.getEquipo(itemId);
      if (!h || !item || item.enTienda === false) return { ok: false, motivo: 'Objeto no disponible.' };
      if (h.po < item.precio) return { ok: false, motivo: `Necesitas ${item.precio} PO (tienes ${h.po} PO).` };
      h.po -= item.precio;
      const extra = item.usosMax > 1 ? { usos: item.usosMax } : null;
      this.addItemToHero(h, item.id, 1, extra);
      this.emitSfx('treasure');
      this.addLog(`🛒 ${h.nombre} compra ${item.nombre} por ${item.precio} PO.`, 'exito');
      this.guardarProgreso();
      return { ok: true };
    }

    guardarProgreso() {
      if (!root.MazmorraSave || !this.aventura) return null;
      return root.MazmorraSave.guardarCampana(this.saveSlotId, {
        titulo: `${this.aventura.titulo} (${this.heroes.map((h) => h.nombre).join(', ')})`,
        aventuraId: this.aventura.id,
        pantallaIdx: this.pantallaIdx,
        aventurasCompletadas: this.aventurasCompletadas,
        flags: this.flags,
        heroes: this.heroes
      });
    }

    // ========================================================================
    // RESUMEN DE ACCIONES DISPONIBLES PARA UN HÉROE (usado por Pizarra y Móvil)
    // ========================================================================
    getAccionesContextuales(heroId) {
      const h = this.getEntidadPorId(heroId);
      if (!h) return {};
      const room = Geo.getRoomAt(this, h.x, h.y);
      const puertasAdyacentes = this.puertas
        .filter((p) => p.descubierta && Geo.tileDist(h.x, h.y, p.x, p.y, false) <= 1)
        .map((p) => ({
          id: p.id, x: p.x, y: p.y, tipo: p.tipo, abierta: p.abierta, desbloqueada: p.desbloqueada, cd: p.cd || 12
        }));
      const trampasAdyacentes = this.trampas
        .filter((t) => t.revelada && !t.desactivada && Geo.tileDist(h.x, h.y, t.x, t.y, true) <= 1)
        .map((t) => ({ id: t.id, x: t.x, y: t.y, tipo: t.tipo, nombre: D.getTrampa(t.tipo)?.nombre || t.tipo, cd: D.getTrampa(t.tipo)?.cd || 12 }));

      const puedeBuscarTesoro = this.fase === 'exploracion' && room && !room.tesoroBuscado && h.accionesRestantes > 0;
      const tieneCofreEnSala = Boolean(room && this.muebles.some((m) => m.tipo === 'cofre' && !m.abierto && (m.salaId === room.id || Geo.getRoomAt(this, m.x, m.y)?.id === room.id)));

      return {
        salaActual: room ? { id: room.id, nombre: room.nombre, iluminada: room.iluminada, tesoroBuscado: room.tesoroBuscado } : null,
        iluminadoAqui: Geo.isTileLit(this, h.x, h.y),
        puertasAdyacentes,
        trampasAdyacentes,
        puedeBuscarTesoro,
        tieneCofreEnSala,
        tieneHerramientas: this.hasItem(h, 'herramientas_ladron')
      };
    }
  }

  root.MazmorraEngine = MazmorraEngine;
})(typeof window !== 'undefined' ? window : globalThis);
