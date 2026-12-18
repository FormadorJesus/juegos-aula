/**
 * poker_aula/js/poker-engine.js
 * ============================================================================
 * MOTOR COMPLETO DE POKER TEXAS HOLD'EM (2–4 JUGADORES)
 * ============================================================================
 * - Baraja estándar de 52 cartas (Fisher-Yates)
 * - Evaluador exacto de 7 cartas (todas las combinaciones C(7,5)=21)
 * - Escalera baja (A-2-3-4-5), empates, botes secundarios (side pots) y All-In
 * - Regla oficial Heads-Up (2 jugadores) y mesa 3-4 jugadores
 * - IA táctica opcional para rellenar asientos vacíos en pruebas o clase
 */
(function (root) {
  'use strict';

  const PALOS = ['♠', '♥', '♦', '♣'];
  const RANGOS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

  const NOMBRE_RANGO = {
    2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
    11: 'J', 12: 'Q', 13: 'K', 14: 'A'
  };

  const NOMBRE_RANGO_LARGO = {
    2: 'Doses', 3: 'Treses', 4: 'Cuatros', 5: 'Cincos', 6: 'Seises',
    7: 'Sietes', 8: 'Ochos', 9: 'Nueves', 10: 'Dieces',
    11: 'Jotas', 12: 'Reinas', 13: 'Reyes', 14: 'Ases'
  };

  const CATEGORIAS = [
    'Carta Alta',
    'Pareja',
    'Doble Pareja',
    'Trío',
    'Escalera',
    'Color',
    'Full',
    'Póker',
    'Escalera de Color',
    'Escalera Real'
  ];

  // Referencia didáctica de probabilidades en Texas Hold'em (5 cartas)
  const GUIA_PROBABILIDADES = [
    { cat: 9, nombre: 'Escalera Real', ejemplo: 'A♠ K♠ Q♠ J♠ 10♠', prob: '0,00015 % (1 en 649 740)' },
    { cat: 8, nombre: 'Escalera de Color', ejemplo: '9♥ 8♥ 7♥ 6♥ 5♥', prob: '0,00139 % (1 en 72 193)' },
    { cat: 7, nombre: 'Póker', ejemplo: 'Q♠ Q♥ Q♦ Q♣ 7♠', prob: '0,024 % (1 en 4 165)' },
    { cat: 6, nombre: 'Full', ejemplo: 'K♠ K♥ K♦ 8♣ 8♠', prob: '0,144 % (1 en 694)' },
    { cat: 5, nombre: 'Color', ejemplo: 'A♦ J♦ 9♦ 6♦ 2♦', prob: '0,197 % (1 en 509)' },
    { cat: 4, nombre: 'Escalera', ejemplo: '10♠ 9♦ 8♣ 7♥ 6♠', prob: '0,392 % (1 en 255)' },
    { cat: 3, nombre: 'Trío', ejemplo: '7♠ 7♥ 7♦ K♣ 4♠', prob: '2,11 % (1 en 47)' },
    { cat: 2, nombre: 'Doble Pareja', ejemplo: 'J♠ J♦ 5♥ 5♣ A♠', prob: '4,75 % (1 en 21)' },
    { cat: 1, nombre: 'Pareja', ejemplo: '10♥ 10♣ A♠ 8♦ 3♣', prob: '42,26 % (1 en 2,4)' },
    { cat: 0, nombre: 'Carta Alta', ejemplo: 'A♠ Q♦ 9♣ 6♥ 2♠', prob: '50,12 % (1 en 2)' }
  ];

  function crearBaraja() {
    const mazo = [];
    for (const palo of PALOS) {
      const rojo = palo === '♥' || palo === '♦';
      for (const rank of RANGOS) {
        const valor = NOMBRE_RANGO[rank];
        mazo.push({
          id: `${valor}${palo}`,
          rank,
          valor,
          palo,
          rojo
        });
      }
    }
    for (let i = mazo.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [mazo[i], mazo[j]] = [mazo[j], mazo[i]];
    }
    return mazo;
  }

  function compararArrays(a, b) {
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const va = a[i] || 0;
      const vb = b[i] || 0;
      if (va !== vb) return va - vb;
    }
    return 0;
  }

  function compararManos(mA, mB) {
    if (!mA && !mB) return 0;
    if (!mA) return -1;
    if (!mB) return 1;
    if (mA.categoria !== mB.categoria) return mA.categoria - mB.categoria;
    return compararArrays(mA.tiebreakers, mB.tiebreakers);
  }

  function evaluar5(cartas5) {
    const sorted = cartas5.slice().sort((a, b) => b.rank - a.rank);
    const ranks = sorted.map((c) => c.rank);
    const esColor = sorted.every((c) => c.palo === sorted[0].palo);

    // Comprobar escalera (incluyendo rueda A-2-3-4-5)
    const unicos = Array.from(new Set(ranks));
    let esEscalera = false;
    let altaEscalera = 0;
    if (unicos.length === 5) {
      if (unicos[0] - unicos[4] === 4) {
        esEscalera = true;
        altaEscalera = unicos[0];
      } else if (
        unicos[0] === 14 && unicos[1] === 5 && unicos[2] === 4 &&
        unicos[3] === 3 && unicos[4] === 2
      ) {
        esEscalera = true;
        altaEscalera = 5;
      }
    }

    // Conteo por rango
    const conteo = new Map();
    for (const r of ranks) conteo.set(r, (conteo.get(r) || 0) + 1);
    const grupos = Array.from(conteo.entries())
      .map(([rank, count]) => ({ rank, count }))
      .sort((a, b) => (b.count - a.count) || (b.rank - a.rank));

    let categoria = 0;
    let tiebreakers = [];
    let descripcion = '';

    if (esColor && esEscalera) {
      if (altaEscalera === 14) {
        categoria = 9;
        tiebreakers = [14];
        descripcion = `Escalera Real de ${sorted[0].palo}`;
      } else {
        categoria = 8;
        tiebreakers = [altaEscalera];
        descripcion = `Escalera de Color al ${NOMBRE_RANGO[altaEscalera]}`;
      }
    } else if (grupos[0].count === 4) {
      categoria = 7;
      tiebreakers = [grupos[0].rank, grupos[1].rank];
      descripcion = `Póker de ${NOMBRE_RANGO_LARGO[grupos[0].rank]}`;
    } else if (grupos[0].count === 3 && grupos[1].count === 2) {
      categoria = 6;
      tiebreakers = [grupos[0].rank, grupos[1].rank];
      descripcion = `Full de ${NOMBRE_RANGO_LARGO[grupos[0].rank]} y ${NOMBRE_RANGO_LARGO[grupos[1].rank]}`;
    } else if (esColor) {
      categoria = 5;
      tiebreakers = ranks;
      descripcion = `Color de ${sorted[0].palo} (${NOMBRE_RANGO[ranks[0]]} alta)`;
    } else if (esEscalera) {
      categoria = 4;
      tiebreakers = [altaEscalera];
      descripcion = `Escalera al ${NOMBRE_RANGO[altaEscalera]}`;
    } else if (grupos[0].count === 3) {
      categoria = 3;
      tiebreakers = [grupos[0].rank, grupos[1].rank, grupos[2].rank];
      descripcion = `Trío de ${NOMBRE_RANGO_LARGO[grupos[0].rank]}`;
    } else if (grupos[0].count === 2 && grupos[1].count === 2) {
      categoria = 2;
      tiebreakers = [grupos[0].rank, grupos[1].rank, grupos[2].rank];
      descripcion = `Doble Pareja de ${NOMBRE_RANGO_LARGO[grupos[0].rank]} y ${NOMBRE_RANGO_LARGO[grupos[1].rank]}`;
    } else if (grupos[0].count === 2) {
      categoria = 1;
      tiebreakers = [grupos[0].rank, grupos[1].rank, grupos[2].rank, grupos[3].rank];
      descripcion = `Pareja de ${NOMBRE_RANGO_LARGO[grupos[0].rank]}`;
    } else {
      categoria = 0;
      tiebreakers = ranks;
      descripcion = `Carta Alta ${NOMBRE_RANGO[ranks[0]]}`;
    }

    return {
      categoria,
      nombre: CATEGORIAS[categoria],
      descripcion,
      tiebreakers,
      mejores5: sorted
    };
  }

  function evaluarMano(cartas) {
    if (!Array.isArray(cartas) || cartas.length === 0) return null;
    if (cartas.length < 5) {
      // Evaluación rápida pre-flop (2 cartas) para pista en el móvil
      const sorted = cartas.slice().sort((a, b) => b.rank - a.rank);
      if (sorted.length >= 2 && sorted[0].rank === sorted[1].rank) {
        return {
          categoria: 1,
          nombre: 'Pareja',
          descripcion: `Pareja de ${NOMBRE_RANGO_LARGO[sorted[0].rank]}`,
          tiebreakers: [sorted[0].rank],
          mejores5: sorted
        };
      }
      const mismoPalo = sorted.length === 2 && sorted[0].palo === sorted[1].palo;
      return {
        categoria: 0,
        nombre: 'Carta Alta',
        descripcion: `Carta Alta ${NOMBRE_RANGO[sorted[0].rank]}${mismoPalo ? ' (mismo palo)' : ''}`,
        tiebreakers: sorted.map((c) => c.rank),
        mejores5: sorted
      };
    }

    if (cartas.length === 5) return evaluar5(cartas);

    // Evaluar todas las combinaciones de 5 cartas entre n (6 o 7)
    let mejor = null;
    const n = cartas.length;
    for (let a = 0; a < n - 4; a++) {
      for (let b = a + 1; b < n - 3; b++) {
        for (let c = b + 1; c < n - 2; c++) {
          for (let d = c + 1; d < n - 1; d++) {
            for (let e = d + 1; e < n; e++) {
              const cand = evaluar5([cartas[a], cartas[b], cartas[c], cartas[d], cartas[e]]);
              if (!mejor || compararManos(cand, mejor) > 0) {
                mejor = cand;
              }
            }
          }
        }
      }
    }
    return mejor;
  }

  // ==========================================================================
  // MESA Y MÁQUINA DE ESTADOS TEXAS HOLD'EM
  // ==========================================================================
  function crearMesa(jugadoresIniciales, config) {
    const cfg = {
      fichasIniciales: Number(config && config.fichasIniciales) || 1000,
      smallBlind: Number(config && config.smallBlind) || 10,
      bigBlind: Number(config && config.bigBlind) || 20
    };

    const asientos = jugadoresIniciales.slice(0, 4).map((j, idx) => ({
      seatIndex: idx,
      id: j.id,
      nombre: j.nombre,
      avatar: j.avatar || '🃏',
      color: j.color || '#38bdf8',
      esIA: Boolean(j.esIA),
      fichas: cfg.fichasIniciales,
      cartas: [],
      apuestaRonda: 0,
      aportacionMano: 0,
      retirado: false,
      allIn: false,
      eliminado: false,
      actuoEnFase: false,
      ultimaAccion: ''
    }));

    const estado = {
      cfg,
      asientos,
      manoNumero: 0,
      dealerIndex: -1,
      sbIndex: -1,
      bbIndex: -1,
      turnoIndex: -1,
      fase: 'ESPERA', // 'ESPERA' | 'PREFLOP' | 'FLOP' | 'TURN' | 'RIVER' | 'SHOWDOWN' | 'FIN_PARTIDA'
      mazo: [],
      comunitarias: [],
      bote: 0,
      apuestaActual: 0,
      subidaMinima: cfg.bigBlind,
      resultadoMano: null,
      historial: []
    };

    function log(texto) {
      estado.historial.unshift({ mano: estado.manoNumero, texto, ts: Date.now() });
      if (estado.historial.length > 40) estado.historial.pop();
    }

    function siguienteConCondicion(desdeIdx, predicado) {
      const n = estado.asientos.length;
      for (let step = 1; step <= n; step++) {
        const idx = (desdeIdx + step) % n;
        if (predicado(estado.asientos[idx], idx)) return idx;
      }
      return -1;
    }

    function jugadoresConFichas() {
      return estado.asientos.filter((s) => s.fichas > 0);
    }

    function activosEnMano() {
      return estado.asientos.filter((s) => !s.eliminado && !s.retirado);
    }

    function puedenApostar() {
      return estado.asientos.filter((s) => !s.eliminado && !s.retirado && !s.allIn && s.fichas > 0);
    }

    function aportarFichas(seat, cantidad) {
      const real = Math.max(0, Math.min(seat.fichas, Math.floor(cantidad)));
      seat.fichas -= real;
      seat.apuestaRonda += real;
      seat.aportacionMano += real;
      estado.bote += real;
      if (seat.fichas === 0) {
        seat.allIn = true;
      }
      return real;
    }

    function iniciarMano() {
      const vivos = jugadoresConFichas();
      if (vivos.length < 2) {
        estado.fase = 'FIN_PARTIDA';
        estado.turnoIndex = -1;
        return { ok: false, motivo: 'Se necesitan al menos 2 jugadores con fichas.' };
      }

      estado.manoNumero++;
      estado.mazo = crearBaraja();
      estado.comunitarias = [];
      estado.bote = 0;
      estado.apuestaActual = 0;
      estado.subidaMinima = cfg.bigBlind;
      estado.resultadoMano = null;

      for (const s of estado.asientos) {
        s.eliminado = s.fichas <= 0;
        s.cartas = [];
        s.apuestaRonda = 0;
        s.aportacionMano = 0;
        s.retirado = s.eliminado;
        s.allIn = false;
        s.actuoEnFase = false;
        s.ultimaAccion = s.eliminado ? 'Sin fichas' : '';
      }

      // Rotar botón Dealer
      const startFrom = estado.dealerIndex < 0 ? estado.asientos.length - 1 : estado.dealerIndex;
      estado.dealerIndex = siguienteConCondicion(startFrom, (s) => !s.eliminado);

      const esHeadsUp = vivos.length === 2;
      if (esHeadsUp) {
        estado.sbIndex = estado.dealerIndex;
        estado.bbIndex = siguienteConCondicion(estado.dealerIndex, (s) => !s.eliminado);
      } else {
        estado.sbIndex = siguienteConCondicion(estado.dealerIndex, (s) => !s.eliminado);
        estado.bbIndex = siguienteConCondicion(estado.sbIndex, (s) => !s.eliminado);
      }

      // Repartir 2 cartas privadas a cada jugador activo
      for (let r = 0; r < 2; r++) {
        for (const s of estado.asientos) {
          if (!s.eliminado) s.cartas.push(estado.mazo.pop());
        }
      }

      // Cobrar ciegas
      const sbSeat = estado.asientos[estado.sbIndex];
      const bbSeat = estado.asientos[estado.bbIndex];
      const sbPagado = aportarFichas(sbSeat, cfg.smallBlind);
      const bbPagado = aportarFichas(bbSeat, cfg.bigBlind);
      sbSeat.ultimaAccion = `Ciega P. (${sbPagado})`;
      bbSeat.ultimaAccion = `Ciega G. (${bbPagado})`;
      estado.apuestaActual = Math.max(sbSeat.apuestaRonda, bbSeat.apuestaRonda);
      estado.fase = 'PREFLOP';

      log(`Mano #${estado.manoNumero} iniciada · Ciegas ${cfg.smallBlind}/${cfg.bigBlind}.`);

      // Primer turno pre-flop: a la izquierda de la ciega grande (en Heads-Up es el Dealer/SB)
      const primero = siguienteConCondicion(estado.bbIndex, (s) => !s.eliminado && !s.retirado && !s.allIn);
      if (primero === -1 || puedenApostar().length <= 1) {
        completarHastaShowdown();
      } else {
        estado.turnoIndex = primero;
      }

      return { ok: true };
    }

    function obtenerOpcionesTurno(seatId) {
      if (estado.turnoIndex < 0) return null;
      const seat = estado.asientos[estado.turnoIndex];
      if (!seat || seat.id !== seatId) return null;

      const porIgualar = Math.max(0, estado.apuestaActual - seat.apuestaRonda);
      const opciones = [];

      // Retirarse siempre disponible si hay apuesta por igualar (o como opción de seguridad)
      if (porIgualar > 0) {
        opciones.push({
          id: 'fold',
          tipo: 'fold',
          titulo: 'Retirarse',
          subtitulo: 'Pierdes lo apostado',
          icono: '❌',
          color: '#f43f5e'
        });
      }

      if (porIgualar === 0) {
        opciones.push({
          id: 'check',
          tipo: 'check',
          titulo: 'Pasar',
          subtitulo: 'Sin apostar más',
          icono: '✋',
          color: '#38bdf8'
        });
      } else if (seat.fichas > porIgualar) {
        opciones.push({
          id: 'call',
          tipo: 'call',
          titulo: `Igualar ${porIgualar}`,
          subtitulo: `Apuesta total: ${estado.apuestaActual}`,
          icono: '✅',
          color: '#10b981',
          cantidad: porIgualar
        });
      }

      // Subidas rápidas si quedan fichas por encima de igualar
      const maxTotal = seat.apuestaRonda + seat.fichas;
      const minSubidaTotal = estado.apuestaActual + Math.max(cfg.bigBlind, estado.subidaMinima);

      if (maxTotal > minSubidaTotal) {
        const paso1 = minSubidaTotal;
        opciones.push({
          id: `raise_${paso1}`,
          tipo: 'raise',
          titulo: estado.apuestaActual === 0 ? `Apostar ${paso1}` : `Subir a ${paso1}`,
          subtitulo: `+${paso1 - seat.apuestaRonda} fichas`,
          icono: '⬆️',
          color: '#f59e0b',
          objetivo: paso1
        });

        const sugerida2 = Math.min(
          maxTotal,
          Math.max(paso1 + cfg.bigBlind * 2, Math.round((estado.apuestaActual + estado.bote * 0.5) / 10) * 10)
        );
        if (sugerida2 > paso1 && sugerida2 < maxTotal) {
          opciones.push({
            id: `raise_${sugerida2}`,
            tipo: 'raise',
            titulo: estado.apuestaActual === 0 ? `Apostar ${sugerida2}` : `Subir a ${sugerida2}`,
            subtitulo: `+${sugerida2 - seat.apuestaRonda} fichas`,
            icono: '🚀',
            color: '#a855f7',
            objetivo: sugerida2
          });
        }
      }

      if (seat.fichas > 0) {
        opciones.push({
          id: 'allin',
          tipo: 'allin',
          titulo: `ALL-IN (${seat.fichas})`,
          subtitulo: `Total a ${maxTotal}`,
          icono: '🔥',
          color: '#ef4444',
          objetivo: maxTotal
        });
      }

      return {
        seat,
        porIgualar,
        opciones
      };
    }

    function rondaApuestasTerminada() {
      const vivos = activosEnMano();
      if (vivos.length <= 1) return true;
      const apostadores = puedenApostar();
      if (apostadores.length === 0) return true;
      return apostadores.every((s) => s.actuoEnFase && s.apuestaRonda === estado.apuestaActual);
    }

    function resolverSinShowdown() {
      const ganador = activosEnMano()[0];
      const ganado = estado.bote;
      ganador.fichas += ganado;
      estado.bote = 0;
      estado.fase = 'SHOWDOWN';
      estado.turnoIndex = -1;
      estado.resultadoMano = {
        porAbandono: true,
        ganadores: [{
          seatId: ganador.id,
          nombre: ganador.nombre,
          avatar: ganador.avatar,
          ganado,
          manoNombre: 'El resto se retiró'
        }],
        evaluaciones: {}
      };
      log(`🏆 ${ganador.nombre} gana ${ganado} fichas (todos se retiraron).`);
      verificarFinPartida();
    }

    function resolverShowdown() {
      const evaluaciones = {};
      for (const s of estado.asientos) {
        if (!s.eliminado && !s.retirado) {
          evaluaciones[s.id] = evaluarMano(s.cartas.concat(estado.comunitarias));
        }
      }

      // Construir botes secundarios (side pots) según aportación exacta de cada asiento
      const niveles = Array.from(
        new Set(estado.asientos.filter((s) => s.aportacionMano > 0).map((s) => s.aportacionMano))
      ).sort((a, b) => a - b);

      const ganancias = new Map();
      let nivelAnterior = 0;

      for (const nivel of niveles) {
        const delta = nivel - nivelAnterior;
        if (delta <= 0) continue;
        let subBote = 0;
        const elegibles = [];
        for (const s of estado.asientos) {
          if (s.aportacionMano >= nivel) {
            subBote += delta;
            if (!s.retirado && !s.eliminado) elegibles.push(s);
          } else if (s.aportacionMano > nivelAnterior) {
            subBote += (s.aportacionMano - nivelAnterior);
          }
        }
        nivelAnterior = nivel;

        if (subBote <= 0 || elegibles.length === 0) continue;

        let mejorMano = null;
        let mejoresSeats = [];
        for (const s of elegibles) {
          const ev = evaluaciones[s.id];
          const cmp = mejorMano ? compararManos(ev, mejorMano) : 1;
          if (cmp > 0) {
            mejorMano = ev;
            mejoresSeats = [s];
          } else if (cmp === 0) {
            mejoresSeats.push(s);
          }
        }

        const base = Math.floor(subBote / mejoresSeats.length);
        let resto = subBote - base * mejoresSeats.length;
        // Ordenar empatados en sentido horario desde la izquierda del Dealer para la ficha sobrante
        const ordenados = mejoresSeats.slice().sort((a, b) => {
          const n = estado.asientos.length;
          const da = (a.seatIndex - estado.dealerIndex - 1 + n) % n;
          const db = (b.seatIndex - estado.dealerIndex - 1 + n) % n;
          return da - db;
        });

        for (const g of ordenados) {
          const extra = resto > 0 ? 1 : 0;
          if (resto > 0) resto--;
          const totalParaG = base + extra;
          g.fichas += totalParaG;
          ganancias.set(g.id, (ganancias.get(g.id) || 0) + totalParaG);
        }
      }

      const ganadores = Array.from(ganancias.entries()).map(([seatId, ganado]) => {
        const s = estado.asientos.find((x) => x.id === seatId);
        const ev = evaluaciones[seatId];
        return {
          seatId,
          nombre: s.nombre,
          avatar: s.avatar,
          ganado,
          manoNombre: ev ? ev.descripcion : ''
        };
      });

      estado.bote = 0;
      estado.fase = 'SHOWDOWN';
      estado.turnoIndex = -1;
      estado.resultadoMano = {
        porAbandono: false,
        ganadores,
        evaluaciones
      };

      const resumen = ganadores.map((g) => `${g.nombre} (+${g.ganado} · ${g.manoNombre})`).join(' | ');
      log(`🏆 Showdown: ${resumen}`);
      verificarFinPartida();
    }

    function verificarFinPartida() {
      const conFichas = jugadoresConFichas();
      if (conFichas.length <= 1) {
        estado.ganadorPartida = conFichas[0] || null;
      } else {
        estado.ganadorPartida = null;
      }
    }

    function completarHastaShowdown() {
      while (estado.comunitarias.length < 5 && estado.mazo.length > 0) {
        estado.comunitarias.push(estado.mazo.pop());
      }
      resolverShowdown();
    }

    function avanzarFase() {
      for (const s of estado.asientos) {
        s.apuestaRonda = 0;
        s.actuoEnFase = false;
        if (!s.retirado && !s.eliminado && !s.allIn) s.ultimaAccion = '';
      }
      estado.apuestaActual = 0;
      estado.subidaMinima = cfg.bigBlind;

      if (estado.fase === 'PREFLOP') {
        estado.fase = 'FLOP';
        estado.comunitarias.push(estado.mazo.pop(), estado.mazo.pop(), estado.mazo.pop());
        log(`Flop: ${estado.comunitarias.map((c) => c.id).join(' ')}`);
      } else if (estado.fase === 'FLOP') {
        estado.fase = 'TURN';
        estado.comunitarias.push(estado.mazo.pop());
        log(`Turn: ${estado.comunitarias[3].id}`);
      } else if (estado.fase === 'TURN') {
        estado.fase = 'RIVER';
        estado.comunitarias.push(estado.mazo.pop());
        log(`River: ${estado.comunitarias[4].id}`);
      } else if (estado.fase === 'RIVER') {
        resolverShowdown();
        return;
      }

      if (puedenApostar().length <= 1) {
        completarHastaShowdown();
        return;
      }

      const primero = siguienteConCondicion(estado.dealerIndex, (s) => !s.eliminado && !s.retirado && !s.allIn);
      if (primero === -1) {
        completarHastaShowdown();
      } else {
        estado.turnoIndex = primero;
      }
    }

    function aplicarAccion(seatId, accionId) {
      const info = obtenerOpcionesTurno(seatId);
      if (!info) return { ok: false, motivo: 'No es tu turno.' };
      const { seat, porIgualar, opciones } = info;

      let elegida = opciones.find((o) => o.id === accionId || o.tipo === accionId);
      if (!elegida) {
        // Fallback seguro si llega un valor genérico
        elegida = opciones.find((o) => o.tipo === 'check') || opciones.find((o) => o.tipo === 'fold') || opciones[0];
      }

      if (elegida.tipo === 'fold') {
        seat.retirado = true;
        seat.actuoEnFase = true;
        seat.ultimaAccion = 'Retirado';
        log(`${seat.nombre} se retira.`);
      } else if (elegida.tipo === 'check') {
        seat.actuoEnFase = true;
        seat.ultimaAccion = 'Pasó';
        log(`${seat.nombre} pasa.`);
      } else if (elegida.tipo === 'call') {
        const pagado = aportarFichas(seat, porIgualar);
        seat.actuoEnFase = true;
        seat.ultimaAccion = seat.allIn ? `ALL-IN (${seat.apuestaRonda})` : `Igualó ${pagado}`;
        log(`${seat.nombre} iguala ${pagado}.`);
      } else if (elegida.tipo === 'raise' || elegida.tipo === 'allin') {
        const prevBet = estado.apuestaActual;
        const necesario = elegida.tipo === 'allin'
          ? seat.fichas
          : Math.max(porIgualar, elegida.objetivo - seat.apuestaRonda);
        const pagado = aportarFichas(seat, necesario);
        seat.actuoEnFase = true;

        if (seat.apuestaRonda > prevBet) {
          const incremento = seat.apuestaRonda - prevBet;
          if (incremento >= estado.subidaMinima) {
            estado.subidaMinima = incremento;
          }
          estado.apuestaActual = seat.apuestaRonda;
          // Quienes ya actuaron deben volver a decidir ante la subida
          for (const otro of estado.asientos) {
            if (otro.id !== seat.id && !otro.retirado && !otro.allIn && !otro.eliminado) {
              otro.actuoEnFase = false;
            }
          }
        }
        seat.ultimaAccion = seat.allIn
          ? `ALL-IN (${seat.apuestaRonda})`
          : (prevBet === 0 ? `Apostó ${seat.apuestaRonda}` : `Subió a ${seat.apuestaRonda}`);
        log(`${seat.nombre}: ${seat.ultimaAccion} (+${pagado}).`);
      }

      // Comprobar si queda un único jugador sin retirarse
      if (activosEnMano().length <= 1) {
        resolverSinShowdown();
        return { ok: true, evento: 'showdown' };
      }

      if (rondaApuestasTerminada()) {
        avanzarFase();
        return { ok: true, evento: estado.fase };
      }

      const sig = siguienteConCondicion(estado.turnoIndex, (s) => !s.eliminado && !s.retirado && !s.allIn);
      if (sig === -1) {
        avanzarFase();
      } else {
        estado.turnoIndex = sig;
      }
      return { ok: true, evento: 'turno' };
    }

    function recargarEliminados(cantidad) {
      const recarga = Number(cantidad) || cfg.fichasIniciales;
      for (const s of estado.asientos) {
        if (s.fichas <= 0) {
          s.fichas = recarga;
          s.eliminado = false;
          s.ultimaAccion = `Recarga +${recarga}`;
        }
      }
      estado.ganadorPartida = null;
      log(`Recarga de fichas (+${recarga}) para jugadores eliminados.`);
    }

    function decidirIA(seatId) {
      const info = obtenerOpcionesTurno(seatId);
      if (!info) return null;
      const { seat, porIgualar, opciones } = info;
      const ev = evaluarMano(seat.cartas.concat(estado.comunitarias));
      const cat = ev ? ev.categoria : 0;

      // Fuerza heurística 0..1
      let fuerza = 0.25;
      if (estado.comunitarias.length === 0) {
        const r1 = seat.cartas[0].rank;
        const r2 = seat.cartas[1].rank;
        const par = r1 === r2;
        const suited = seat.cartas[0].palo === seat.cartas[1].palo;
        fuerza = par
          ? 0.58 + (r1 / 14) * 0.35
          : ((r1 + r2) / 28) * 0.55 + (suited ? 0.08 : 0) + (Math.abs(r1 - r2) <= 2 ? 0.05 : 0);
      } else {
        fuerza = Math.min(0.98, 0.22 + cat * 0.16 + ((ev.tiebreakers[0] || 7) / 14) * 0.1);
      }
      fuerza += (Math.random() - 0.5) * 0.16;

      const checkOpt = opciones.find((o) => o.tipo === 'check');
      const callOpt = opciones.find((o) => o.tipo === 'call');
      const foldOpt = opciones.find((o) => o.tipo === 'fold');
      const raiseOpt = opciones.find((o) => o.tipo === 'raise');
      const allinOpt = opciones.find((o) => o.tipo === 'allin');

      if (fuerza > 0.78 && raiseOpt && Math.random() < 0.7) return raiseOpt.id;
      if (fuerza > 0.9 && allinOpt && seat.fichas <= estado.bote) return allinOpt.id;
      if (checkOpt) {
        if (fuerza > 0.65 && raiseOpt && Math.random() < 0.45) return raiseOpt.id;
        return checkOpt.id;
      }
      const costeRelativo = porIgualar / Math.max(1, seat.fichas + porIgualar);
      if (fuerza < 0.36 && costeRelativo > 0.15 && foldOpt) return foldOpt.id;
      if (fuerza < 0.5 && costeRelativo > 0.45 && foldOpt) return foldOpt.id;
      if (callOpt) return callOpt.id;
      if (fuerza > 0.55 && allinOpt) return allinOpt.id;
      return foldOpt ? foldOpt.id : opciones[0].id;
    }

    return {
      estado,
      iniciarMano,
      obtenerOpcionesTurno,
      aplicarAccion,
      decidirIA,
      recargarEliminados
    };
  }

  root.PokerEngine = {
    PALOS,
    RANGOS,
    CATEGORIAS,
    GUIA_PROBABILIDADES,
    crearBaraja,
    evaluarMano,
    compararManos,
    crearMesa
  };
})(typeof window !== 'undefined' ? window : globalThis);
