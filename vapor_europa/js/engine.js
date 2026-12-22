/**
 * vapor_europa/js/engine.js
 * ============================================================================
 * MOTOR DE REGLAS COMPLETO DE VAPOR SOBRE EUROPA (VIAJEROS AL TREN: EUROPA)
 * ============================================================================
 * Implementa:
 *  - Mazo de 110 cartas (12×8 colores + 14 locomotoras) y mercado de 5 cartas
 *    con renovación automática si hay ≥3 locomotoras boca arriba.
 *  - Rutas normales, rutas dobles (regla 2–3 vs 4–5 jugadores), ferrís (1–2
 *    locomotoras obligatorias) y túneles con revelado real de 3 cartas.
 *  - 3 Estaciones Steampunk por jugador con asignación óptima automática al
 *    final de la partida para maximizar billetes completados.
 *  - Billetes de Destino (Largas + Normales), detección en vivo por BFS,
 *    cálculo exacto de la Ruta Continua Más Larga (+10 PV) e IA táctica.
 */
(function (root) {
  'use strict';

  const C = root.VaporConst;
  const M = root.VaporMap;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  class VaporEngine {
    constructor() {
      this.resetEmpty();
    }

    resetEmpty() {
      this.players = [];
      this.wagonDeck = [];
      this.wagonDiscard = [];
      this.market = []; // array de hasta 5 strings (colores / 'loco')
      this.ticketDeck = [];
      this.routeOwners = {}; // routeId -> playerId
      this.cityStations = {}; // cityId -> playerId
      this.phase = 'IDLE'; // IDLE | SETUP_TICKETS | TURN_START | DRAW_SECOND | TUNNEL_DECISION | KEEP_TICKETS | GAME_OVER
      this.currentTurnIdx = 0;
      this.turnNumber = 1;
      this.startingWagons = 35;
      this.finalRoundTriggeredBy = null;
      this.finalTurnsRemaining = null;
      this.pendingTunnel = null;
      this.pendingTickets = null;
      this.lastMarketFlush = 0;
      this.lastEvent = null;
      this.log = [];
      this.finalSummary = null;
    }

    addLog(text, kind) {
      this.log.unshift({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        turn: this.turnNumber,
        text,
        kind: kind || 'info'
      });
      if (this.log.length > 60) this.log.length = 60;
    }

    initGame(opts) {
      this.resetEmpty();
      const cfg = opts || {};
      const playersCfg = cfg.players || [];
      this.startingWagons = Number(cfg.startingWagons) || 35;

      // 1. Construir mazo de 110 cartas de vagón
      const deck = [];
      C.WAGON_COLORS.forEach((col) => {
        for (let i = 0; i < 12; i++) deck.push(col);
      });
      for (let i = 0; i < 14; i++) deck.push('loco');
      this.wagonDeck = shuffle(deck);
      this.wagonDiscard = [];

      // 2. Barajar billetes largos y normales
      const longPool = shuffle(M.LONG_TICKETS.map((t) => ({ ...t })));
      const regPool = shuffle(M.REGULAR_TICKETS.map((t) => ({ ...t })));
      this.ticketDeck = regPool;

      // 3. Crear jugadores y repartir 4 cartas de vagón + 4 billetes iniciales (1 largo + 3 normales)
      this.players = playersCfg.map((p, idx) => {
        const comp = C.COMPANIES[p.companyIdx !== undefined ? p.companyIdx : idx % C.COMPANIES.length];
        const hand = C.emptyHand();
        for (let k = 0; k < 4; k++) {
          const card = this.drawFromDeckInternal();
          if (card) hand[card]++;
        }

        const initialOffer = [];
        if (longPool.length > 0) initialOffer.push(longPool.pop());
        for (let k = 0; k < 3; k++) {
          if (this.ticketDeck.length > 0) initialOffer.push(this.ticketDeck.pop());
        }

        return {
          id: idx,
          mobileId: p.mobileId || null,
          isAI: Boolean(p.isAI),
          playerName: p.playerName || comp.name,
          avatar: p.avatar || comp.emblem,
          company: comp,
          hand,
          tickets: [],
          initialOffer,
          initialConfirmed: false,
          wagons: this.startingWagons,
          stationsLeft: C.MAX_STATIONS,
          score: 0
        };
      });

      // 4. Desplegar 5 cartas en el mercado boca arriba
      this.market = [];
      for (let i = 0; i < 5; i++) {
        const card = this.drawFromDeckInternal();
        if (card) this.market.push(card);
      }
      this.checkMarketFlush(true);

      this.phase = 'SETUP_TICKETS';
      this.currentTurnIdx = 0;
      this.turnNumber = 1;

      // La IA confirma sus billetes iniciales de inmediato
      this.players.forEach((pl) => {
        if (pl.isAI) {
          const keepIds = this.aiPickInitialTickets(pl);
          this.confirmInitialTickets(pl.id, keepIds);
        }
      });

      this.addLog(
        `🚂 ¡Inauguración ferroviaria! ${this.players.length} compañías listas (${this.startingWagons} vagones). Cada jugador elige al menos 2 billetes de destino en secreto.`,
        'highlight'
      );

      this.checkSetupComplete();
    }

    currentPlayer() {
      return this.players[this.currentTurnIdx] || null;
    }

    getPlayer(pid) {
      return this.players[pid] || null;
    }

    // ==================== MAZO Y MERCADO DE CARTAS ====================
    reshuffleDiscardIfNeeded() {
      if (this.wagonDeck.length > 0) return;
      if (this.wagonDiscard.length === 0) return;
      this.wagonDeck = shuffle(this.wagonDiscard);
      this.wagonDiscard = [];
      this.addLog('♻️ Se ha rebarajado el montón de descartes de vagones.', 'info');
    }

    drawFromDeckInternal() {
      this.reshuffleDiscardIfNeeded();
      if (this.wagonDeck.length === 0) return null;
      return this.wagonDeck.pop();
    }

    refillMarketSlot(slotIdx) {
      const card = this.drawFromDeckInternal();
      if (card) {
        this.market[slotIdx] = card;
      } else {
        this.market.splice(slotIdx, 1);
      }
      this.checkMarketFlush(false);
    }

    checkMarketFlush(silent) {
      let guard = 0;
      while (guard < 5) {
        const locos = this.market.filter((c) => c === 'loco').length;
        if (locos < 3) break;

        // Comprobar si hay suficientes cartas no-locomotora para evitar bucle infinito
        const totalPool = this.wagonDeck.length + this.wagonDiscard.length + this.market.length;
        const nonLocos =
          this.wagonDeck.filter((c) => c !== 'loco').length +
          this.wagonDiscard.filter((c) => c !== 'loco').length;
        if (totalPool < 5 || nonLocos < 3) break;

        this.market.forEach((c) => this.wagonDiscard.push(c));
        this.market = [];
        for (let i = 0; i < 5; i++) {
          const card = this.drawFromDeckInternal();
          if (card) this.market.push(card);
        }
        this.lastMarketFlush = Date.now();
        if (!silent) {
          this.addLog('⚡ ¡3 locomotoras en el mercado! Se renuevan las 5 cartas visibles.', 'highlight');
        }
        guard++;
      }
    }

    // ==================== FASE INICIAL: BILLETES SECRETOS ====================
    confirmInitialTickets(playerId, keptIds) {
      if (this.phase !== 'SETUP_TICKETS') return { ok: false, error: 'No estamos en selección inicial.' };
      const pl = this.getPlayer(playerId);
      if (!pl || pl.initialConfirmed) return { ok: false, error: 'Ya has confirmado tus billetes.' };

      const idSet = new Set(keptIds || []);
      const kept = pl.initialOffer.filter((t) => idSet.has(t.id));
      if (kept.length < 2) {
        return { ok: false, error: 'Debes quedarte al menos 2 billetes de destino.' };
      }

      const returned = pl.initialOffer.filter((t) => !idSet.has(t.id));
      // Los billetes normales devueltos vuelven al fondo; la ruta larga descartada sale de la partida
      returned.forEach((t) => {
        if (!t.isLong) this.ticketDeck.unshift(t);
      });

      pl.tickets = kept;
      pl.initialOffer = [];
      pl.initialConfirmed = true;

      this.addLog(`🎫 ${pl.playerName} (${pl.company.shortName}) ha sellado ${kept.length} billetes secretos.`, 'info');
      this.checkSetupComplete();
      return { ok: true };
    }

    checkSetupComplete() {
      if (this.phase !== 'SETUP_TICKETS') return;
      if (this.players.length > 0 && this.players.every((p) => p.initialConfirmed)) {
        this.phase = 'TURN_START';
        this.currentTurnIdx = 0;
        this.turnNumber = 1;
        const first = this.currentPlayer();
        this.addLog(`🔔 ¡Comienza la partida! Turno de ${first.playerName} (${first.company.shortName}).`, 'highlight');
      }
    }

    // ==================== ACCIÓN 1: ROBAR CARTAS DE VAGÓN ====================
    canDrawMarketSlot(playerId, slotIdx) {
      const active = this.currentPlayer();
      if (!active || active.id !== playerId) return false;
      if (this.phase !== 'TURN_START' && this.phase !== 'DRAW_SECOND') return false;
      const card = this.market[slotIdx];
      if (!card) return false;
      if (this.phase === 'DRAW_SECOND' && card === 'loco') return false;
      return true;
    }

    drawMarketCard(playerId, slotIdx) {
      if (!this.canDrawMarketSlot(playerId, slotIdx)) {
        return { ok: false, error: 'No puedes robar esa carta ahora.' };
      }
      const pl = this.getPlayer(playerId);
      const card = this.market[slotIdx];
      pl.hand[card] = (pl.hand[card] || 0) + 1;
      const cName = C.CARD_DEFS[card].short;

      this.refillMarketSlot(slotIdx);

      if (card === 'loco') {
        this.addLog(`🚂 ${pl.playerName} toma una Locomotora visible (consume el turno).`, 'card');
        this.lastEvent = { type: 'draw_loco', playerId };
        this.endTurn();
        return { ok: true, card, turnEnded: true };
      }

      if (this.phase === 'TURN_START') {
        // Comprobar si aún queda alguna carta robable para el segundo robo
        const canStillDraw =
          this.wagonDeck.length + this.wagonDiscard.length > 0 ||
          this.market.some((c) => c !== 'loco');

        this.addLog(`🃏 ${pl.playerName} toma un vagón ${cName} del mercado (1/2).`, 'card');
        this.lastEvent = { type: 'draw_card', playerId, card };
        if (canStillDraw) {
          this.phase = 'DRAW_SECOND';
          return { ok: true, card, turnEnded: false };
        }
        this.endTurn();
        return { ok: true, card, turnEnded: true };
      }

      this.addLog(`🃏 ${pl.playerName} toma un vagón ${cName} del mercado (2/2).`, 'card');
      this.lastEvent = { type: 'draw_card', playerId, card };
      this.endTurn();
      return { ok: true, card, turnEnded: true };
    }

    drawBlindCard(playerId) {
      const active = this.currentPlayer();
      if (!active || active.id !== playerId) return { ok: false, error: 'No es tu turno.' };
      if (this.phase !== 'TURN_START' && this.phase !== 'DRAW_SECOND') {
        return { ok: false, error: 'No puedes robar cartas en esta fase.' };
      }
      const card = this.drawFromDeckInternal();
      if (!card) return { ok: false, error: 'No quedan cartas en el mazo.' };

      const pl = this.getPlayer(playerId);
      pl.hand[card] = (pl.hand[card] || 0) + 1;

      if (this.phase === 'TURN_START') {
        const canStillDraw =
          this.wagonDeck.length + this.wagonDiscard.length > 0 ||
          this.market.some((c) => c !== 'loco');
        this.addLog(`🎴 ${pl.playerName} roba una carta oculta del mazo (1/2).`, 'card');
        this.lastEvent = { type: 'draw_blind', playerId };
        if (canStillDraw) {
          this.phase = 'DRAW_SECOND';
          return { ok: true, card, turnEnded: false };
        }
        this.endTurn();
        return { ok: true, card, turnEnded: true };
      }

      this.addLog(`🎴 ${pl.playerName} roba su segunda carta oculta del mazo (2/2).`, 'card');
      this.lastEvent = { type: 'draw_blind', playerId };
      this.endTurn();
      return { ok: true, card, turnEnded: true };
    }

    // ==================== ACCIÓN 2: RECLAMAR RUTA (Y TÚNELES) ====================
    isRouteLockedByDoubleRule(route, playerId) {
      if (!route.group) return false;
      const siblings = M.ROUTES.filter((r) => r.group === route.group && r.id !== route.id);
      for (const sib of siblings) {
        const owner = this.routeOwners[sib.id];
        if (owner !== undefined) {
          // Con 2 o 3 jugadores, solo se puede usar UNA de las dos vías paralelas
          if (this.players.length <= 3) return true;
          // Con 4 o 5 jugadores, un mismo jugador no puede reclamar ambas vías paralelas
          if (owner === playerId) return true;
        }
      }
      return false;
    }

    /**
     * Devuelve todas las opciones válidas de pago para una ruta desde la mano de `playerId`.
     * Cada opción: { payColor, colorCards, locosUsed, label }
     */
    getPaymentOptionsForRoute(playerId, routeId) {
      const pl = this.getPlayer(playerId);
      const route = M.ROUTE_BY_ID[routeId];
      if (!pl || !route) return [];
      if (this.routeOwners[routeId] !== undefined) return [];
      if (pl.wagons < route.len) return [];
      if (this.isRouteLockedByDoubleRule(route, playerId)) return [];

      const hand = pl.hand;
      const locosHave = hand.loco || 0;
      const minLocos = route.ferries || 0;
      if (locosHave < minLocos) return [];

      const candidateColors = route.color === 'gray' ? C.WAGON_COLORS : [route.color];
      const options = [];
      const seenKey = new Set();

      candidateColors.forEach((col) => {
        const colHave = hand[col] || 0;
        const maxColorNeeded = route.len - minLocos;
        // Preferimos gastar el máximo de cartas de color y el mínimo de locomotoras (y también ofrecemos si tiene más locomotoras)
        const minColorNeeded = Math.max(0, route.len - locosHave);
        const bestColorUse = Math.min(colHave, maxColorNeeded);

        if (bestColorUse >= minColorNeeded && bestColorUse + locosHave >= route.len) {
          const locosUsed = route.len - bestColorUse;
          const payColor = bestColorUse > 0 ? col : 'loco';
          const key = `${payColor}:${bestColorUse}:${locosUsed}`;
          if (!seenKey.has(key)) {
            seenKey.add(key);
            options.push({
              payColor,
              colorCards: bestColorUse,
              locosUsed
            });
          }
        }
      });

      // Ordenar: menos locomotoras gastadas primero
      options.sort((a, b) => a.locosUsed - b.locosUsed || b.colorCards - a.colorCards);
      return options;
    }

    getClaimableRouteIds(playerId) {
      if (this.phase !== 'TURN_START') return [];
      const active = this.currentPlayer();
      if (!active || active.id !== playerId) return [];
      const res = [];
      for (const r of M.ROUTES) {
        if (this.getPaymentOptionsForRoute(playerId, r.id).length > 0) {
          res.push(r.id);
        }
      }
      return res;
    }

    attemptClaimRoute(playerId, routeId, payColor, locosUsed) {
      const active = this.currentPlayer();
      if (!active || active.id !== playerId) return { ok: false, error: 'No es tu turno.' };
      if (this.phase !== 'TURN_START') return { ok: false, error: 'No puedes reclamar rutas ahora.' };

      const route = M.ROUTE_BY_ID[routeId];
      const pl = this.getPlayer(playerId);
      if (!route || !pl) return { ok: false, error: 'Ruta no válida.' };
      if (this.routeOwners[routeId] !== undefined) return { ok: false, error: 'Esta ruta ya pertenece a otra compañía.' };
      if (pl.wagons < route.len) return { ok: false, error: 'No tienes suficientes vagones.' };
      if (this.isRouteLockedByDoubleRule(route, playerId)) {
        return { ok: false, error: 'Vía doble bloqueada por las reglas de la partida.' };
      }

      const locos = Math.max(0, Number(locosUsed) || 0);
      const colorCards = route.len - locos;
      if (locos < (route.ferries || 0)) {
        return { ok: false, error: `Este ferrí exige al menos ${route.ferries} locomotora(s).` };
      }
      if (colorCards < 0) return { ok: false, error: 'Número de locomotoras inválido.' };
      if (colorCards > 0) {
        if (route.color !== 'gray' && payColor !== route.color) {
          return { ok: false, error: 'Debes pagar con el color de la ruta.' };
        }
        if ((pl.hand[payColor] || 0) < colorCards) {
          return { ok: false, error: 'No tienes suficientes cartas de ese color.' };
        }
      }
      if ((pl.hand.loco || 0) < locos) {
        return { ok: false, error: 'No tienes suficientes locomotoras.' };
      }

      // ¿Es un TÚNEL? Revelar 3 cartas del mazo
      if (route.tunnel) {
        const revealed = [];
        for (let i = 0; i < 3; i++) {
          const c = this.drawFromDeckInternal();
          if (c) revealed.push(c);
        }

        // Regla oficial: cada carta revelada que coincida con el color pagado O sea locomotora añade +1 coste
        // (si se pagó solo con locomotoras, solo coinciden las locomotoras reveladas)
        const targetColor = colorCards > 0 ? payColor : 'loco';
        let extraRequired = 0;
        revealed.forEach((c) => {
          if (c === 'loco' || (targetColor !== 'loco' && c === targetColor)) {
            extraRequired++;
          }
        });

        const remColor = colorCards > 0 ? (pl.hand[payColor] || 0) - colorCards : 0;
        const remLocos = (pl.hand.loco || 0) - locos;
        const canAffordExtra = (targetColor === 'loco' ? remLocos : remColor + remLocos) >= extraRequired;

        this.pendingTunnel = {
          playerId,
          routeId,
          payColor: targetColor,
          baseColorUsed: colorCards,
          baseLocosUsed: locos,
          revealed,
          extraRequired,
          canAffordExtra
        };
        this.phase = 'TUNNEL_DECISION';

        const cFrom = M.CITY_BY_ID[route.from].name;
        const cTo = M.CITY_BY_ID[route.to].name;
        this.addLog(
          `🚇 ${pl.playerName} perfora el túnel ${cFrom} ↔ ${cTo}: se revelan 3 cartas (${revealed.map((c) => C.CARD_DEFS[c].short).join(', ')}) → sobrecoste +${extraRequired}.`,
          'tunnel'
        );
        this.lastEvent = { type: 'tunnel_reveal', playerId, routeId, revealed, extraRequired };
        return { ok: true, tunnel: this.pendingTunnel };
      }

      // Ruta normal o ferrí: completar inmediatamente
      this.finalizeRouteClaim(pl, route, payColor, colorCards, locos);
      return { ok: true, claimed: true };
    }

    resolveTunnelDecision(playerId, confirmPay) {
      if (this.phase !== 'TUNNEL_DECISION' || !this.pendingTunnel) {
        return { ok: false, error: 'No hay ningún túnel pendiente.' };
      }
      const pt = this.pendingTunnel;
      if (pt.playerId !== playerId) return { ok: false, error: 'No es tu túnel.' };

      const pl = this.getPlayer(playerId);
      const route = M.ROUTE_BY_ID[pt.routeId];
      const cFrom = M.CITY_BY_ID[route.from].name;
      const cTo = M.CITY_BY_ID[route.to].name;

      // Las 3 cartas reveladas siempre van al descarte
      pt.revealed.forEach((c) => this.wagonDiscard.push(c));

      if (!confirmPay || !pt.canAffordExtra) {
        this.pendingTunnel = null;
        this.addLog(`🚫 ${pl.playerName} aborta el túnel ${cFrom} ↔ ${cTo} y conserva sus cartas.`, 'tunnel');
        this.lastEvent = { type: 'tunnel_abort', playerId, routeId: route.id };
        this.endTurn();
        return { ok: true, aborted: true };
      }

      // Calcular pago total (base + extra usando primero color y luego locomotoras)
      let totalColor = pt.baseColorUsed;
      let totalLocos = pt.baseLocosUsed;
      let extraLeft = pt.extraRequired;

      if (pt.payColor !== 'loco' && extraLeft > 0) {
        const availColor = (pl.hand[pt.payColor] || 0) - totalColor;
        const useColor = Math.min(availColor, extraLeft);
        totalColor += useColor;
        extraLeft -= useColor;
      }
      if (extraLeft > 0) {
        totalLocos += extraLeft;
      }

      this.pendingTunnel = null;
      this.finalizeRouteClaim(pl, route, pt.payColor, totalColor, totalLocos);
      return { ok: true, claimed: true };
    }

    finalizeRouteClaim(pl, route, payColor, colorCards, locosUsed) {
      if (colorCards > 0 && payColor && payColor !== 'loco') {
        pl.hand[payColor] -= colorCards;
        for (let i = 0; i < colorCards; i++) this.wagonDiscard.push(payColor);
      }
      if (locosUsed > 0) {
        pl.hand.loco -= locosUsed;
        for (let i = 0; i < locosUsed; i++) this.wagonDiscard.push('loco');
      }

      this.routeOwners[route.id] = pl.id;
      pl.wagons -= route.len;
      const pts = C.routePoints(route.len);
      pl.score += pts;

      const cFrom = M.CITY_BY_ID[route.from].name;
      const cTo = M.CITY_BY_ID[route.to].name;
      const tag = route.tunnel ? '🚇 Túnel' : (route.ferries > 0 ? '⛴️ Ferrí' : '🛤️ Ruta');
      this.addLog(`${tag} ${cFrom} ↔ ${cTo} reclamada por ${pl.playerName} (+${pts} PV).`, 'claim');
      this.lastEvent = { type: 'route_claimed', playerId: pl.id, routeId: route.id, pts };

      this.endTurn();
    }

    // ==================== ACCIÓN 3: ROBAR BILLETES DE DESTINO ====================
    startDrawTickets(playerId) {
      const active = this.currentPlayer();
      if (!active || active.id !== playerId) return { ok: false, error: 'No es tu turno.' };
      if (this.phase !== 'TURN_START') return { ok: false, error: 'No puedes robar billetes ahora.' };
      if (this.ticketDeck.length === 0) return { ok: false, error: 'No quedan billetes en el mazo.' };

      const choices = [];
      for (let i = 0; i < 3 && this.ticketDeck.length > 0; i++) {
        choices.push(this.ticketDeck.pop());
      }
      this.pendingTickets = { playerId, choices };
      this.phase = 'KEEP_TICKETS';
      this.addLog(`🎫 ${active.playerName} examina ${choices.length} nuevos billetes de destino en secreto...`, 'info');
      return { ok: true, choices };
    }

    confirmDrawnTickets(playerId, keptIds) {
      if (this.phase !== 'KEEP_TICKETS' || !this.pendingTickets) {
        return { ok: false, error: 'No hay billetes pendientes.' };
      }
      if (this.pendingTickets.playerId !== playerId) return { ok: false, error: 'No es tu turno.' };

      const idSet = new Set(keptIds || []);
      const kept = this.pendingTickets.choices.filter((t) => idSet.has(t.id));
      if (kept.length < 1) {
        return { ok: false, error: 'Debes quedarte al menos 1 billete de destino.' };
      }
      const returned = this.pendingTickets.choices.filter((t) => !idSet.has(t.id));
      returned.forEach((t) => this.ticketDeck.unshift(t));

      const pl = this.getPlayer(playerId);
      kept.forEach((t) => pl.tickets.push(t));
      this.pendingTickets = null;

      this.addLog(`🎫 ${pl.playerName} añade ${kept.length} nuevo(s) billete(s) a su cartera secreta.`, 'info');
      this.lastEvent = { type: 'tickets_kept', playerId, count: kept.length };
      this.endTurn();
      return { ok: true };
    }

    // ==================== ACCIÓN 4: CONSTRUIR ESTACIÓN STEAMPUNK ====================
    getStationCost(playerId) {
      const pl = this.getPlayer(playerId);
      if (!pl || pl.stationsLeft <= 0) return null;
      const built = C.MAX_STATIONS - pl.stationsLeft;
      return C.STATION_COSTS[built] || 3;
    }

    getStationPaymentOptions(playerId) {
      const pl = this.getPlayer(playerId);
      const cost = this.getStationCost(playerId);
      if (!pl || cost === null) return [];

      const locosHave = pl.hand.loco || 0;
      const options = [];
      const seen = new Set();

      C.WAGON_COLORS.forEach((col) => {
        const have = pl.hand[col] || 0;
        if (have + locosHave >= cost) {
          const colorCards = Math.min(have, cost);
          const locosUsed = cost - colorCards;
          const payColor = colorCards > 0 ? col : 'loco';
          const key = `${payColor}:${colorCards}:${locosUsed}`;
          if (!seen.has(key)) {
            seen.add(key);
            options.push({ payColor, colorCards, locosUsed, cost });
          }
        }
      });

      options.sort((a, b) => a.locosUsed - b.locosUsed || b.colorCards - a.colorCards);
      return options;
    }

    buildStation(playerId, cityId, payColor, locosUsed) {
      const active = this.currentPlayer();
      if (!active || active.id !== playerId) return { ok: false, error: 'No es tu turno.' };
      if (this.phase !== 'TURN_START') return { ok: false, error: 'No puedes construir una estación ahora.' };

      const pl = this.getPlayer(playerId);
      const city = M.CITY_BY_ID[cityId];
      if (!pl || !city) return { ok: false, error: 'Ciudad no válida.' };
      if (pl.stationsLeft <= 0) return { ok: false, error: 'Ya has usado tus 3 estaciones.' };
      if (this.cityStations[cityId] !== undefined) return { ok: false, error: 'Esa ciudad ya tiene una estación.' };

      const cost = this.getStationCost(playerId);
      const locos = Math.max(0, Number(locosUsed) || 0);
      const colorCards = cost - locos;
      if (colorCards < 0 || (pl.hand.loco || 0) < locos) {
        return { ok: false, error: 'Pago inválido de locomotoras.' };
      }
      if (colorCards > 0 && (pl.hand[payColor] || 0) < colorCards) {
        return { ok: false, error: 'No tienes suficientes cartas de ese color.' };
      }

      if (colorCards > 0) {
        pl.hand[payColor] -= colorCards;
        for (let i = 0; i < colorCards; i++) this.wagonDiscard.push(payColor);
      }
      if (locos > 0) {
        pl.hand.loco -= locos;
        for (let i = 0; i < locos; i++) this.wagonDiscard.push('loco');
      }

      this.cityStations[cityId] = pl.id;
      pl.stationsLeft--;

      this.addLog(`🏛️ ${pl.playerName} inaugura una Estación Steampunk en ${city.name}.`, 'station');
      this.lastEvent = { type: 'station_built', playerId: pl.id, cityId };
      this.endTurn();
      return { ok: true };
    }

    // ==================== FIN DE TURNO Y RONDA FINAL ====================
    endTurn() {
      const active = this.currentPlayer();

      // Comprobar detonante de Ronda Final (≤ 2 vagones restantes)
      if (this.finalRoundTriggeredBy === null && active && active.wagons <= 2) {
        this.finalRoundTriggeredBy = active.id;
        this.finalTurnsRemaining = this.players.length; // todos (incluido quien la activó) tienen 1 último turno
        this.addLog(
          `🚨 ¡ÚLTIMA RONDA! ${active.playerName} solo tiene ${active.wagons} vagón(es). Cada compañía juega un último turno.`,
          'highlight'
        );
      } else if (this.finalTurnsRemaining !== null) {
        this.finalTurnsRemaining--;
        if (this.finalTurnsRemaining <= 0) {
          this.finishGame();
          return;
        }
      }

      this.currentTurnIdx = (this.currentTurnIdx + 1) % this.players.length;
      if (this.currentTurnIdx === 0) this.turnNumber++;
      this.phase = 'TURN_START';
    }

    // ==================== CONECTIVIDAD DE GRAFOS Y PUNTUACIÓN FINAL ====================
    getOwnedRoutes(playerId) {
      return M.ROUTES.filter((r) => this.routeOwners[r.id] === playerId);
    }

    buildAdjacency(routeList) {
      const adj = new Map();
      routeList.forEach((r) => {
        if (!adj.has(r.from)) adj.set(r.from, []);
        if (!adj.has(r.to)) adj.set(r.to, []);
        adj.get(r.from).push({ to: r.to, route: r });
        adj.get(r.to).push({ to: r.from, route: r });
      });
      return adj;
    }

    isConnectedWithAdj(adj, start, goal) {
      if (start === goal) return true;
      if (!adj.has(start) || !adj.has(goal)) return false;
      const visited = new Set([start]);
      const queue = [start];
      while (queue.length > 0) {
        const u = queue.shift();
        const neighbors = adj.get(u) || [];
        for (const edge of neighbors) {
          if (edge.to === goal) return true;
          if (!visited.has(edge.to)) {
            visited.add(edge.to);
            queue.push(edge.to);
          }
        }
      }
      return false;
    }

    /**
     * Evalúa los billetes de un jugador eligiendo de forma ÓPTIMA la mejor ruta rival
     * adyacente para cada una de sus Estaciones construidas.
     */
    evaluateTicketsOptimal(playerId) {
      const pl = this.getPlayer(playerId);
      if (!pl) return { ticketResults: [], borrowedRoutes: [], netTicketPoints: 0 };

      const owned = this.getOwnedRoutes(playerId);
      const stationCities = Object.keys(this.cityStations).filter((cid) => this.cityStations[cid] === playerId);

      // Candidatas a préstamo para cada estación (rutas de OTROS jugadores que tocan esa ciudad)
      const stationChoices = stationCities.map((cid) => {
        const rivalEdges = M.ROUTES.filter(
          (r) =>
            this.routeOwners[r.id] !== undefined &&
            this.routeOwners[r.id] !== playerId &&
            (r.from === cid || r.to === cid)
        );
        return rivalEdges.length > 0 ? rivalEdges : [null];
      });

      let bestScore = -Infinity;
      let bestBorrowed = [];
      let bestResults = [];

      const evaluateCombo = (borrowed) => {
        const combined = owned.concat(borrowed.filter(Boolean));
        const adj = this.buildAdjacency(combined);
        let net = 0;
        const results = pl.tickets.map((t) => {
          const done = this.isConnectedWithAdj(adj, t.from, t.to);
          net += done ? t.points : -t.points;
          return { ...t, completed: done };
        });
        if (net > bestScore) {
          bestScore = net;
          bestBorrowed = borrowed.filter(Boolean);
          bestResults = results;
        }
      };

      const recurse = (idx, chosen) => {
        if (idx >= stationChoices.length) {
          evaluateCombo(chosen);
          return;
        }
        const opts = stationChoices[idx];
        for (const r of opts) {
          chosen.push(r);
          recurse(idx + 1, chosen);
          chosen.pop();
        }
      };

      recurse(0, []);

      return {
        ticketResults: bestResults,
        borrowedRoutes: bestBorrowed.map((r) => r.id),
        netTicketPoints: bestScore === -Infinity ? 0 : bestScore
      };
    }

    /**
     * Calcula la longitud exacta de la Ruta Continua Más Larga (sin repetir aristas)
     * solo con las rutas propias del jugador (regla oficial: las estaciones no cuentan).
     */
    computeLongestPath(playerId) {
      const owned = this.getOwnedRoutes(playerId);
      if (owned.length === 0) return { length: 0, routeIds: [] };

      const adj = this.buildAdjacency(owned);
      let bestLen = 0;
      let bestPath = [];
      const usedEdges = new Set();

      const dfs = (city, curLen, curPath) => {
        if (curLen > bestLen) {
          bestLen = curLen;
          bestPath = curPath.slice();
        }
        const edges = adj.get(city) || [];
        for (const e of edges) {
          if (usedEdges.has(e.route.id)) continue;
          usedEdges.add(e.route.id);
          curPath.push(e.route.id);
          dfs(e.to, curLen + e.route.len, curPath);
          curPath.pop();
          usedEdges.delete(e.route.id);
        }
      };

      for (const city of adj.keys()) {
        dfs(city, 0, []);
      }
      return { length: bestLen, routeIds: bestPath };
    }

    /**
     * Métricas matemáticas de Teoría de Grafos por jugador (para el panel docente)
     */
    getGraphStatsForPlayer(playerId) {
      const owned = this.getOwnedRoutes(playerId);
      const adj = this.buildAdjacency(owned);
      const vertices = adj.size;
      const edges = owned.length;
      const totalLength = owned.reduce((s, r) => s + r.len, 0);

      // Componentes conexas
      const visited = new Set();
      let components = 0;
      for (const v of adj.keys()) {
        if (visited.has(v)) continue;
        components++;
        const q = [v];
        visited.add(v);
        while (q.length > 0) {
          const cur = q.shift();
          for (const e of adj.get(cur) || []) {
            if (!visited.has(e.to)) {
              visited.add(e.to);
              q.push(e.to);
            }
          }
        }
      }

      // Ciclos independientes (número ciclomático = E - V + C)
      const cycles = Math.max(0, edges - vertices + components);
      const longest = this.computeLongestPath(playerId);
      return {
        vertices,
        edges,
        totalLength,
        components,
        cycles,
        longestPathLen: longest.length
      };
    }

    finishGame() {
      this.phase = 'GAME_OVER';
      this.pendingTunnel = null;
      this.pendingTickets = null;

      // 1. Calcular ruta más larga de todos los jugadores
      const longestByPlayer = this.players.map((pl) => ({
        id: pl.id,
        ...this.computeLongestPath(pl.id)
      }));
      const maxLongest = Math.max(0, ...longestByPlayer.map((x) => x.length));

      // 2. Desglose completo de puntuación por jugador
      const breakdown = this.players.map((pl) => {
        const routeScore = pl.score;
        const evalT = this.evaluateTicketsOptimal(pl.id);
        const stationScore = pl.stationsLeft * C.UNUSED_STATION_POINTS;
        const lp = longestByPlayer.find((x) => x.id === pl.id);
        const hasLongest = maxLongest > 0 && lp.length === maxLongest;
        const longestBonus = hasLongest ? C.LONGEST_PATH_BONUS : 0;
        const total = routeScore + evalT.netTicketPoints + stationScore + longestBonus;

        return {
          playerId: pl.id,
          playerName: pl.playerName,
          company: pl.company,
          routeScore,
          ticketResults: evalT.ticketResults,
          ticketsCompletedCount: evalT.ticketResults.filter((t) => t.completed).length,
          netTicketPoints: evalT.netTicketPoints,
          stationsLeft: pl.stationsLeft,
          stationScore,
          longestPathLen: lp.length,
          longestPathRoutes: lp.routeIds,
          hasLongest,
          longestBonus,
          total
        };
      });

      // Desempate oficial: total PV -> más billetes completados -> más estaciones sin usar
      breakdown.sort((a, b) =>
        b.total - a.total ||
        b.ticketsCompletedCount - a.ticketsCompletedCount ||
        b.stationsLeft - a.stationsLeft
      );

      this.finalSummary = {
        winner: breakdown[0],
        ranking: breakdown,
        maxLongest,
        turnNumber: this.turnNumber
      };

      this.addLog(
        `👑 ¡Fin del viaje! Gana ${breakdown[0].playerName} (${breakdown[0].company.shortName}) con ${breakdown[0].total} PV.`,
        'highlight'
      );
    }

    // ==================== IA TÁCTICA (DIJKSTRA + HEURÍSTICA) ====================
    aiPickInitialTickets(pl) {
      // Quedarse la ruta larga + las 2 mejores compatibles (o 2 mejores en general)
      const sorted = pl.initialOffer.slice().sort((a, b) => a.points - b.points);
      // Conservar 2 o 3 billetes (siempre mínimo 2)
      const keep = [sorted[0].id, sorted[1].id];
      if (sorted[2] && sorted[2].points <= 10) keep.push(sorted[2].id);
      return keep;
    }

    /**
     * Encuentra el conjunto de rutas no reclamadas en el camino más corto para los billetes pendientes de la IA
     */
    aiFindDesiredRoutes(pl) {
      const desired = new Set();
      const evalT = this.evaluateTicketsOptimal(pl.id);
      const pending = evalT.ticketResults.filter((t) => !t.completed);
      if (pending.length === 0) return desired;

      // Construir grafo ponderado: rutas propias peso 0, rutas libres peso len, rutas rivales intransitables
      const adj = new Map();
      M.CITIES.forEach((c) => adj.set(c.id, []));
      M.ROUTES.forEach((r) => {
        const owner = this.routeOwners[r.id];
        let w = Infinity;
        if (owner === pl.id) w = 0;
        else if (owner === undefined && !this.isRouteLockedByDoubleRule(r, pl.id)) {
          w = r.len + (r.tunnel ? 0.6 : 0) + (r.ferries * 0.8);
        }
        if (w < Infinity) {
          adj.get(r.from).push({ to: r.to, w, route: r });
          adj.get(r.to).push({ to: r.from, w, route: r });
        }
      });

      pending.forEach((ticket) => {
        const dist = {};
        const prev = {};
        const prevRoute = {};
        const unvisited = new Set(M.CITIES.map((c) => c.id));
        M.CITIES.forEach((c) => { dist[c.id] = Infinity; });
        dist[ticket.from] = 0;

        while (unvisited.size > 0) {
          let u = null;
          let bestD = Infinity;
          unvisited.forEach((cid) => {
            if (dist[cid] < bestD) { bestD = dist[cid]; u = cid; }
          });
          if (!u || bestD === Infinity || u === ticket.to) break;
          unvisited.delete(u);

          for (const e of adj.get(u) || []) {
            if (!unvisited.has(e.to)) continue;
            const alt = bestD + e.w;
            if (alt < dist[e.to]) {
              dist[e.to] = alt;
              prev[e.to] = u;
              prevRoute[e.to] = e.route;
            }
          }
        }

        if (dist[ticket.to] < Infinity) {
          let cur = ticket.to;
          while (cur && cur !== ticket.from) {
            const r = prevRoute[cur];
            if (r && this.routeOwners[r.id] === undefined) desired.add(r.id);
            cur = prev[cur];
          }
        }
      });

      return desired;
    }

    runAIStep() {
      if (this.phase === 'GAME_OVER' || this.phase === 'IDLE') return false;

      if (this.phase === 'SETUP_TICKETS') {
        let changed = false;
        this.players.forEach((pl) => {
          if (pl.isAI && !pl.initialConfirmed) {
            this.confirmInitialTickets(pl.id, this.aiPickInitialTickets(pl));
            changed = true;
          }
        });
        return changed;
      }

      const pl = this.currentPlayer();
      if (!pl || !pl.isAI) return false;

      // Resolver decisión de túnel
      if (this.phase === 'TUNNEL_DECISION' && this.pendingTunnel) {
        const pay = this.pendingTunnel.canAffordExtra && this.pendingTunnel.extraRequired <= 2;
        this.resolveTunnelDecision(pl.id, pay);
        return true;
      }

      // Resolver selección de billetes robados
      if (this.phase === 'KEEP_TICKETS' && this.pendingTickets) {
        const sorted = this.pendingTickets.choices.slice().sort((a, b) => a.points - b.points);
        this.confirmDrawnTickets(pl.id, [sorted[0].id]);
        return true;
      }

      // Segundo robo de carta
      if (this.phase === 'DRAW_SECOND') {
        const desiredRoutes = this.aiFindDesiredRoutes(pl);
        const wantedColors = new Set();
        desiredRoutes.forEach((rid) => {
          const r = M.ROUTE_BY_ID[rid];
          if (r && r.color !== 'gray') wantedColors.add(r.color);
        });
        // Buscar color deseado en mercado (que no sea loco)
        for (let i = 0; i < this.market.length; i++) {
          if (this.market[i] !== 'loco' && wantedColors.has(this.market[i])) {
            this.drawMarketCard(pl.id, i);
            return true;
          }
        }
        // Si no, robar ciega si hay mazo o cualquiera no-loco del mercado
        if (this.wagonDeck.length + this.wagonDiscard.length > 0) {
          this.drawBlindCard(pl.id);
          return true;
        }
        for (let i = 0; i < this.market.length; i++) {
          if (this.market[i] !== 'loco') {
            this.drawMarketCard(pl.id, i);
            return true;
          }
        }
        this.endTurn();
        return true;
      }

      // Inicio de turno (TURN_START)
      const desiredRoutes = this.aiFindDesiredRoutes(pl);
      const claimable = this.getClaimableRouteIds(pl.id);

      // 1. Si podemos reclamar una ruta deseada para nuestros billetes, ¡hazlo!
      const priorityClaim = claimable
        .filter((rid) => desiredRoutes.has(rid))
        .sort((a, b) => M.ROUTE_BY_ID[b].len - M.ROUTE_BY_ID[a].len);

      if (priorityClaim.length > 0) {
        const rid = priorityClaim[0];
        const opt = this.getPaymentOptionsForRoute(pl.id, rid)[0];
        this.attemptClaimRoute(pl.id, rid, opt.payColor, opt.locosUsed);
        return true;
      }

      // 2. Si tenemos muchas cartas (>=9) o ya completamos todos los billetes, reclamar la ruta más larga disponible
      const totalHand = C.totalCards(pl.hand);
      if (claimable.length > 0 && (totalHand >= 9 || (desiredRoutes.size === 0 && pl.wagons <= 14) || Math.random() < 0.25)) {
        const longestClaim = claimable.sort((a, b) => M.ROUTE_BY_ID[b].len - M.ROUTE_BY_ID[a].len)[0];
        const opt = this.getPaymentOptionsForRoute(pl.id, longestClaim)[0];
        this.attemptClaimRoute(pl.id, longestClaim, opt.payColor, opt.locosUsed);
        return true;
      }

      // 3. Si completó todos sus billetes y aún tiene bastantes vagones (>14), robar nuevos billetes
      if (desiredRoutes.size === 0 && pl.wagons > 14 && this.ticketDeck.length >= 3 && Math.random() < 0.55) {
        this.startDrawTickets(pl.id);
        return true;
      }

      // 4. Robar cartas: si hay color deseado en mercado, o locomotora si necesita ferrís
      const wantedColors = new Set();
      let needsFerry = false;
      desiredRoutes.forEach((rid) => {
        const r = M.ROUTE_BY_ID[rid];
        if (!r) return;
        if (r.color !== 'gray') wantedColors.add(r.color);
        if (r.ferries > 0) needsFerry = true;
      });

      if (needsFerry && (pl.hand.loco || 0) < 2) {
        const locoIdx = this.market.indexOf('loco');
        if (locoIdx !== -1) {
          this.drawMarketCard(pl.id, locoIdx);
          return true;
        }
      }

      for (let i = 0; i < this.market.length; i++) {
        if (this.market[i] !== 'loco' && wantedColors.has(this.market[i])) {
          this.drawMarketCard(pl.id, i);
          return true;
        }
      }

      // Si no, robar carta oculta del mazo (o cualquiera del mercado)
      if (this.wagonDeck.length + this.wagonDiscard.length > 0 && Math.random() < 0.6) {
        this.drawBlindCard(pl.id);
        return true;
      }
      if (this.market.length > 0) {
        const idx = Math.floor(Math.random() * this.market.length);
        this.drawMarketCard(pl.id, idx);
        return true;
      }

      // Último recurso: reclamar cualquier ruta disponible o pasar turno
      if (claimable.length > 0) {
        const opt = this.getPaymentOptionsForRoute(pl.id, claimable[0])[0];
        this.attemptClaimRoute(pl.id, claimable[0], opt.payColor, opt.locosUsed);
        return true;
      }
      this.endTurn();
      return true;
    }
  }

  root.VaporEngine = VaporEngine;
})(typeof window !== 'undefined' ? window : globalThis);
