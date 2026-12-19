/**
 * arrakis_dune/js/engine.js
 * Motor completo de reglas de Arrakis: Colonos de Dune (estilo Colonizadores de Catán).
 * Incluye despliegue inicial en serpiente, tirada 2d6 con estadísticas, producción,
 * Shai-Hulud (7 y Fedaykin), descartes, robo, comercio Cofradía/puertos/Casas,
 * cartas de Intriga, Ruta Imperial más Larga (+2 PV), Ejército Fedaykin (+2 PV) y victoria.
 */
(function (root) {
  'use strict';

  const C = root.DuneConst;
  const B = root.DuneBoard;

  class DuneEngine {
    constructor() {
      this.board = null;
      this.players = [];
      this.targetVP = 10;
      this.turnNumber = 1;
      this.currentPlayerIndex = 0;
      this.phase = 'SETUP_SIETCH';
      this.setupOrder = [];
      this.setupStep = 0;
      this.lastPlacedSietchVertexId = null;
      this.intrigaDeck = [];
      this.dice = [3, 4];
      this.hasRolled = false;
      this.playedIntrigaThisTurn = false;
      this.longestRoadOwner = null;
      this.longestRoadLength = 4; // Mínimo 5 para reclamar
      this.largestArmyOwner = null;
      this.largestArmySize = 2;   // Mínimo 3 para reclamar
      this.freeRoutesLeft = 0;
      this.pendingDiscards = [];  // [{ playerId, count }]
      this.stealCandidates = [];  // [playerId, ...]
      this.winnerId = null;
      this.rollHistory = [];      // [sum, ...]
      this.rollCounts = {};
      for (let s = 2; s <= 12; s++) this.rollCounts[s] = 0;
      this.logs = [];
      this.lastProductionEvents = []; // Para animaciones flotantes en el tablero
    }

    initGame(config) {
      const playersCfg = (config && config.players) || [
        { houseIdx: 0, isAI: false },
        { houseIdx: 1, isAI: false },
        { houseIdx: 2, isAI: true }
      ];
      this.targetVP = (config && config.targetVP) || 10;
      this.board = B.generateBoard();

      this.players = playersCfg.map((pc, idx) => {
        const house = C.HOUSES[pc.houseIdx !== undefined ? pc.houseIdx : idx];
        const customName = pc.playerName ? `${house.shortName} · ${pc.playerName}` : (pc.name || house.name);
        const gender = pc.gender === 'f' ? 'f' : 'm';
        const leaderTitle = C.getLeaderTitle ? C.getLeaderTitle(house.key, gender) : '';
        return {
          id: idx,
          mobileId: pc.mobileId || null,
          playerName: pc.playerName || '',
          name: customName,
          shortName: pc.playerName ? pc.playerName : house.shortName,
          houseName: house.name,
          houseShort: house.shortName,
          houseKey: house.key,
          gender,
          leaderTitle,
          emblem: house.emblem,
          avatar: pc.avatar || house.emblem,
          color: house.color,
          dark: house.dark,
          light: house.light,
          bgSoft: house.bgSoft,
          isAI: Boolean(pc.isAI),
          resources: C.emptyHand(),
          intrigaCards: [], // { uid, type, title, boughtTurn, played }
          fedaykinPlayed: 0,
          builtRoutes: 0,
          builtSietches: 0,
          builtCiudadelas: 0,
          longestRoadLen: 0
        };
      });

      // Orden de despliegue inicial en serpiente: 0, 1, ..., N-1, N-1, ..., 1, 0
      this.setupOrder = [];
      for (let i = 0; i < this.players.length; i++) this.setupOrder.push(i);
      for (let i = this.players.length - 1; i >= 0; i--) this.setupOrder.push(i);
      this.setupStep = 0;
      this.currentPlayerIndex = this.setupOrder[0];
      this.phase = 'SETUP_SIETCH';
      this.lastPlacedSietchVertexId = null;

      // Mazo de 25 cartas de Intriga Bene Gesserit
      this.intrigaDeck = this._buildIntrigaDeck();

      this.turnNumber = 1;
      this.dice = [3, 4];
      this.hasRolled = false;
      this.playedIntrigaThisTurn = false;
      this.longestRoadOwner = null;
      this.longestRoadLength = 4;
      this.largestArmyOwner = null;
      this.largestArmySize = 2;
      this.freeRoutesLeft = 0;
      this.pendingDiscards = [];
      this.stealCandidates = [];
      this.winnerId = null;
      this.rollHistory = [];
      for (let s = 2; s <= 12; s++) this.rollCounts[s] = 0;
      this.logs = [];
      this.lastProductionEvents = [];

      this._log(`🏜️ Nueva campaña por Arrakis (meta: ${this.targetVP} PV). Fase de despliegue inicial.`);
      this._log(`⛺ ${this.currentPlayer().name} coloca su primer Sietch.`);
    }

    _buildIntrigaDeck() {
      const deck = [];
      let uid = 1;
      Object.keys(C.INTRIGA_TYPES).forEach((k) => {
        const def = C.INTRIGA_TYPES[k];
        for (let i = 0; i < def.count; i++) {
          deck.push({
            uid: uid++,
            type: def.id,
            title: def.titles ? def.titles[i % def.titles.length] : def.name,
            boughtTurn: -1,
            played: false
          });
        }
      });
      return C.shuffle(deck);
    }

    _log(msg) {
      this.logs.unshift({ turn: this.turnNumber, text: msg });
      if (this.logs.length > 60) this.logs.pop();
    }

    currentPlayer() {
      return this.players[this.currentPlayerIndex];
    }

    // ==================== PUNTOS DE VICTORIA ====================
    getVisibleVP(playerId) {
      const p = this.players[playerId];
      let vp = p.builtSietches * 1 + p.builtCiudadelas * 2;
      if (this.longestRoadOwner === playerId) vp += 2;
      if (this.largestArmyOwner === playerId) vp += 2;
      return vp;
    }

    getSecretVP(playerId) {
      const p = this.players[playerId];
      return p.intrigaCards.filter((c) => c.type === 'vp').length;
    }

    getTotalVP(playerId) {
      return this.getVisibleVP(playerId) + this.getSecretVP(playerId);
    }

    getHiddenIntrigaCount(playerId) {
      const p = this.players[playerId];
      if (!p) return 0;
      if (this.phase === 'GAME_OVER') return 0;
      return p.intrigaCards.filter((c) => !c.played).length;
    }

    getRevealedIntrigaCards(playerId) {
      const p = this.players[playerId];
      if (!p) return [];
      return p.intrigaCards.filter((c) => c.played || (this.phase === 'GAME_OVER' && c.type === 'vp'));
    }

    getPendingDiscardFor(playerId) {
      if (this.phase !== 'DISCARD') return null;
      return this.pendingDiscards.find((d) => d.playerId === playerId) || null;
    }

    checkVictory() {
      for (let i = 0; i < this.players.length; i++) {
        if (this.getTotalVP(i) >= this.targetVP) {
          this.winnerId = i;
          this.phase = 'GAME_OVER';
          this._log(`👑 ¡${this.players[i].name} conquista Arrakis con ${this.getTotalVP(i)} PV!`);
          return true;
        }
      }
      return false;
    }

    // ==================== VALIDACIONES DE TABLERO ====================
    isVertexFreeAndDistanced(vertexId) {
      const v = this.board.vertices[vertexId];
      if (!v || v.building) return false;
      for (let i = 0; i < v.neighborVertexIds.length; i++) {
        if (this.board.vertices[v.neighborVertexIds[i]].building) return false;
      }
      return true;
    }

    getValidSietchVertices(playerId, isSetup) {
      const p = this.players[playerId];
      if (!isSetup && p.builtSietches >= C.LIMITS.sietches) return [];
      const valid = [];
      for (let i = 0; i < this.board.vertices.length; i++) {
        if (!this.isVertexFreeAndDistanced(i)) continue;
        if (isSetup) {
          valid.push(i);
        } else {
          const v = this.board.vertices[i];
          const hasOwnRoute = v.edgeIds.some((eid) => this.board.edges[eid].owner === playerId);
          if (hasOwnRoute) valid.push(i);
        }
      }
      return valid;
    }

    getValidCiudadelaVertices(playerId) {
      const p = this.players[playerId];
      if (p.builtCiudadelas >= C.LIMITS.ciudadelas) return [];
      const valid = [];
      for (let i = 0; i < this.board.vertices.length; i++) {
        const b = this.board.vertices[i].building;
        if (b && b.owner === playerId && b.type === 'sietch') {
          valid.push(i);
        }
      }
      return valid;
    }

    getValidRouteEdges(playerId, mustTouchVertexId) {
      const p = this.players[playerId];
      if (p.builtRoutes >= C.LIMITS.routes) return [];
      const valid = [];

      for (let i = 0; i < this.board.edges.length; i++) {
        const e = this.board.edges[i];
        if (e.owner !== null) continue;

        if (mustTouchVertexId !== null && mustTouchVertexId !== undefined) {
          if (e.v1 === mustTouchVertexId || e.v2 === mustTouchVertexId) {
            valid.push(e.id);
          }
          continue;
        }

        // Debe conectar con edificio propio o ruta propia (no bloqueada por edificio enemigo)
        const endpoints = [e.v1, e.v2];
        let connected = false;
        for (let k = 0; k < 2; k++) {
          const v = this.board.vertices[endpoints[k]];
          if (v.building) {
            if (v.building.owner === playerId) connected = true;
          } else {
            if (v.edgeIds.some((eid) => this.board.edges[eid].owner === playerId)) {
              connected = true;
            }
          }
        }
        if (connected) valid.push(e.id);
      }
      return valid;
    }

    getValidWormHexes() {
      return this.board.hexes
        .filter((h) => h.id !== this.board.wormHexId)
        .map((h) => h.id);
    }

    // ==================== PUERTOS Y RATIOS DE COMERCIO ====================
    getTradeRatio(playerId, resourceId) {
      let best = 4;
      for (let i = 0; i < this.board.vertices.length; i++) {
        const v = this.board.vertices[i];
        if (!v.building || v.building.owner !== playerId || !v.port) continue;
        if (v.port.type === '3:1' && best > 3) best = 3;
        if (v.port.type === '2:1' && v.port.resource === resourceId) best = 2;
      }
      return best;
    }

    // ==================== ACCIONES DE DESPLIEGUE INICIAL ====================
    placeSetupSietch(vertexId) {
      if (this.phase !== 'SETUP_SIETCH') return { ok: false, error: 'Fase incorrecta' };
      const pid = this.currentPlayerIndex;
      const valid = this.getValidSietchVertices(pid, true);
      if (!valid.includes(vertexId)) return { ok: false, error: 'Vértice inválido' };

      const v = this.board.vertices[vertexId];
      v.building = { owner: pid, type: 'sietch' };
      this.players[pid].builtSietches++;
      this.lastPlacedSietchVertexId = vertexId;
      this.lastProductionEvents = [];

      // En la segunda vuelta del despliegue (setupStep >= numPlayers), otorga recursos iniciales
      if (this.setupStep >= this.players.length) {
        const gained = [];
        v.hexIds.forEach((hid) => {
          const hex = this.board.hexes[hid];
          if (hex.resource) {
            this.players[pid].resources[hex.resource]++;
            gained.push(C.RESOURCES[hex.resource].emoji);
            this.lastProductionEvents.push({
              hexId: hid,
              vertexId,
              playerId: pid,
              resource: hex.resource,
              amount: 1
            });
          }
        });
        this._log(`⛺ ${this.players[pid].name} funda su 2.º Sietch y recibe ${gained.length} recurso${gained.length === 1 ? '' : 's'} inicial${gained.length === 1 ? '' : 'es'}.`);
      } else {
        this._log(`⛺ ${this.players[pid].name} funda su 1.er Sietch.`);
      }

      this.phase = 'SETUP_ROUTE';
      return { ok: true };
    }

    placeSetupRoute(edgeId) {
      if (this.phase !== 'SETUP_ROUTE') return { ok: false, error: 'Fase incorrecta' };
      const pid = this.currentPlayerIndex;
      const valid = this.getValidRouteEdges(pid, this.lastPlacedSietchVertexId);
      if (!valid.includes(edgeId)) return { ok: false, error: 'Arista inválida' };

      this.board.edges[edgeId].owner = pid;
      this.players[pid].builtRoutes++;
      this._updateLongestRoad();

      this.setupStep++;
      this.lastPlacedSietchVertexId = null;

      if (this.setupStep < this.setupOrder.length) {
        this.currentPlayerIndex = this.setupOrder[this.setupStep];
        this.phase = 'SETUP_SIETCH';
      } else {
        // Fin del despliegue inicial: empieza el turno 1 del Jugador 0
        this.currentPlayerIndex = 0;
        this.turnNumber = 1;
        this.hasRolled = false;
        this.playedIntrigaThisTurn = false;
        this.phase = 'PRE_ROLL';
        this._log(`🎲 ¡Despliegue completado! Turno de ${this.currentPlayer().name}.`);
      }
      return { ok: true };
    }

    // ==================== TIRADA 2D6 Y PRODUCCIÓN ====================
    rollDice() {
      if (this.phase !== 'PRE_ROLL') return { ok: false, error: 'No puedes lanzar ahora' };
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const sum = d1 + d2;
      this.dice = [d1, d2];
      this.hasRolled = true;
      this.rollHistory.push(sum);
      this.rollCounts[sum] = (this.rollCounts[sum] || 0) + 1;
      this.lastProductionEvents = [];

      this._log(`🎲 ${this.currentPlayer().name} lanza [${d1} + ${d2} = ${sum}].`);

      if (sum === 7) {
        // Comprobar descartes de jugadores con más de 7 cartas
        this.pendingDiscards = [];
        for (let i = 0; i < this.players.length; i++) {
          const idx = (this.currentPlayerIndex + i) % this.players.length;
          const total = C.totalCards(this.players[idx].resources);
          if (total > 7) {
            this.pendingDiscards.push({ playerId: idx, count: Math.floor(total / 2) });
          }
        }
        if (this.pendingDiscards.length > 0) {
          this.phase = 'DISCARD';
          this._log(`🌪️ ¡Tormenta de Coriolis (7)! Las Casas con >7 cartas deben descartar la mitad.`);
        } else {
          this.phase = 'MOVE_WORM';
          this._log(`🪱 ¡Shai-Hulud despierta! ${this.currentPlayer().name} mueve al gusano.`);
        }
        return { ok: true, sum, d1, d2 };
      }

      // Reparto de recursos por hexágonos con ese número (salvo donde esté Shai-Hulud)
      let producedAny = false;
      this.board.hexes.forEach((hex) => {
        if (hex.number !== sum || !hex.resource) return;
        if (hex.id === this.board.wormHexId) {
          this._log(`🪱 Shai-Hulud bloquea ${C.TERRAINS[hex.terrain].label} (${sum}).`);
          return;
        }
        hex.vertexIds.forEach((vid) => {
          const b = this.board.vertices[vid].building;
          if (!b) return;
          const amt = b.type === 'ciudadela' ? 2 : 1;
          this.players[b.owner].resources[hex.resource] += amt;
          producedAny = true;
          this.lastProductionEvents.push({
            hexId: hex.id,
            vertexId: vid,
            playerId: b.owner,
            resource: hex.resource,
            amount: amt
          });
        });
      });

      if (!producedAny) {
        this._log(`🏜️ El viento sopla seco: nadie recolecta con el ${sum}.`);
      }

      this.phase = 'MAIN';
      return { ok: true, sum, d1, d2 };
    }

    submitDiscard(playerId, discardMap) {
      if (this.phase !== 'DISCARD' || this.pendingDiscards.length === 0) {
        return { ok: false, error: 'No hay descarte pendiente' };
      }
      const reqIdx = this.pendingDiscards.findIndex((d) => d.playerId === playerId);
      if (reqIdx === -1) return { ok: false, error: 'Esta Casa no tiene descarte pendiente' };
      const req = this.pendingDiscards[reqIdx];

      const p = this.players[playerId];
      let total = 0;
      for (let i = 0; i < C.RESOURCE_IDS.length; i++) {
        const r = C.RESOURCE_IDS[i];
        const qty = Math.max(0, Math.floor(discardMap[r] || 0));
        if (qty > p.resources[r]) return { ok: false, error: 'No tienes tantos recursos' };
        total += qty;
      }
      if (total !== req.count) return { ok: false, error: `Debes descartar exactamente ${req.count} cartas.` };

      C.RESOURCE_IDS.forEach((r) => {
        p.resources[r] -= Math.max(0, Math.floor(discardMap[r] || 0));
      });
      this._log(`🌪️ ${p.name} pierde ${req.count} recursos en la tormenta.`);

      this.pendingDiscards.splice(reqIdx, 1);
      if (this.pendingDiscards.length === 0) {
        this.phase = 'MOVE_WORM';
      }
      return { ok: true };
    }

    moveWorm(hexId) {
      if (this.phase !== 'MOVE_WORM') return { ok: false, error: 'No toca mover a Shai-Hulud' };
      if (hexId === this.board.wormHexId) return { ok: false, error: 'Elige un hexágono diferente' };
      const hex = this.board.hexes[hexId];
      if (!hex) return { ok: false, error: 'Hexágono inválido' };

      this.board.wormHexId = hexId;
      const pid = this.currentPlayerIndex;
      const victims = new Set();
      hex.vertexIds.forEach((vid) => {
        const b = this.board.vertices[vid].building;
        if (b && b.owner !== pid && C.totalCards(this.players[b.owner].resources) > 0) {
          victims.add(b.owner);
        }
      });

      this.stealCandidates = Array.from(victims);
      this._log(`🪱 ${this.currentPlayer().name} invoca a Shai-Hulud en ${C.TERRAINS[hex.terrain].label}${hex.number ? ` (${hex.number})` : ''}.`);

      if (this.stealCandidates.length === 1) {
        return this.stealFrom(this.stealCandidates[0]);
      } else if (this.stealCandidates.length > 1) {
        this.phase = 'STEAL';
        return { ok: true, needsStealChoice: true };
      } else {
        this.phase = this.hasRolled ? 'MAIN' : 'PRE_ROLL';
        return { ok: true };
      }
    }

    stealFrom(victimId) {
      const pid = this.currentPlayerIndex;
      if (!this.stealCandidates.includes(victimId)) return { ok: false, error: 'Objetivo inválido' };
      const victim = this.players[victimId];
      const pool = [];
      C.RESOURCE_IDS.forEach((r) => {
        for (let i = 0; i < victim.resources[r]; i++) pool.push(r);
      });
      if (pool.length > 0) {
        const stolen = pool[Math.floor(Math.random() * pool.length)];
        victim.resources[stolen]--;
        this.players[pid].resources[stolen]++;
        this._log(`🗡️ ${this.players[pid].name} asalta a ${victim.name} y roba 1 recurso.`);
      }
      this.stealCandidates = [];
      this.phase = this.hasRolled ? 'MAIN' : 'PRE_ROLL';
      return { ok: true };
    }

    // ==================== CONSTRUCCIONES ====================
    _payCost(playerId, cost) {
      const hand = this.players[playerId].resources;
      Object.keys(cost).forEach((r) => { hand[r] -= cost[r]; });
    }

    buildRoute(edgeId) {
      const pid = this.currentPlayerIndex;
      const isFree = this.phase === 'ROAD_BUILDING' && this.freeRoutesLeft > 0;
      if (this.phase !== 'MAIN' && !isFree) return { ok: false, error: 'No puedes construir rutas ahora' };
      const p = this.players[pid];
      if (!isFree && !C.canAfford(p.resources, C.COSTS.route)) return { ok: false, error: 'Faltan recursos (1 Agua, 1 Plastiacero)' };
      const valid = this.getValidRouteEdges(pid, null);
      if (!valid.includes(edgeId)) return { ok: false, error: 'Ruta no conectada u ocupada' };

      if (!isFree) this._payCost(pid, C.COSTS.route);
      this.board.edges[edgeId].owner = pid;
      p.builtRoutes++;
      this._log(`🛤️ ${p.name} abre una Ruta de Caravana.`);
      this._updateLongestRoad();

      if (isFree) {
        this.freeRoutesLeft--;
        if (this.freeRoutesLeft <= 0 || this.getValidRouteEdges(pid, null).length === 0) {
          this.freeRoutesLeft = 0;
          this.phase = this.hasRolled ? 'MAIN' : 'PRE_ROLL';
        }
      }

      this.checkVictory();
      return { ok: true };
    }

    buildSietch(vertexId) {
      if (this.phase !== 'MAIN') return { ok: false, error: 'Solo en tu fase principal' };
      const pid = this.currentPlayerIndex;
      const p = this.players[pid];
      if (!C.canAfford(p.resources, C.COSTS.sietch)) return { ok: false, error: 'Faltan recursos para un Sietch' };
      const valid = this.getValidSietchVertices(pid, false);
      if (!valid.includes(vertexId)) return { ok: false, error: 'Ubicación inválida' };

      this._payCost(pid, C.COSTS.sietch);
      this.board.vertices[vertexId].building = { owner: pid, type: 'sietch' };
      p.builtSietches++;
      this._log(`⛺ ${p.name} construye un nuevo Sietch (+1 PV).`);
      this._updateLongestRoad(); // Puede cortar una ruta rival
      this.checkVictory();
      return { ok: true };
    }

    buildCiudadela(vertexId) {
      if (this.phase !== 'MAIN') return { ok: false, error: 'Solo en tu fase principal' };
      const pid = this.currentPlayerIndex;
      const p = this.players[pid];
      if (!C.canAfford(p.resources, C.COSTS.ciudadela)) return { ok: false, error: 'Faltan recursos (2 Especia, 3 Cristal)' };
      const valid = this.getValidCiudadelaVertices(pid);
      if (!valid.includes(vertexId)) return { ok: false, error: 'Selecciona un Sietch propio' };

      this._payCost(pid, C.COSTS.ciudadela);
      this.board.vertices[vertexId].building.type = 'ciudadela';
      p.builtSietches--;
      p.builtCiudadelas++;
      this._log(`🏰 ${p.name} fortifica una Ciudadela (+1 PV adicional, producción ×2).`);
      this.checkVictory();
      return { ok: true };
    }

    // ==================== CARTAS DE INTRIGA BENE GESSERIT ====================
    buyIntriga() {
      if (this.phase !== 'MAIN') return { ok: false, error: 'Solo en fase principal' };
      if (this.intrigaDeck.length === 0) return { ok: false, error: 'No quedan cartas de Intriga' };
      const pid = this.currentPlayerIndex;
      const p = this.players[pid];
      if (!C.canAfford(p.resources, C.COSTS.intriga)) return { ok: false, error: 'Faltan recursos (1 Especia, 1 Destiltraje, 1 Cristal)' };

      this._payCost(pid, C.COSTS.intriga);
      const card = this.intrigaDeck.pop();
      card.boughtTurn = this.turnNumber;
      p.intrigaCards.push(card);
      this._log(`📜 ${p.name} obtiene una carta de Intriga oculta.`);
      this.checkVictory();
      return { ok: true, card };
    }

    canPlayIntrigaCard(playerId, card) {
      if (playerId !== this.currentPlayerIndex) return false;
      if (card.played || card.type === 'vp') return false;
      if (this.playedIntrigaThisTurn) return false;
      if (card.boughtTurn === this.turnNumber) return false;
      if (this.phase === 'PRE_ROLL') return card.type === 'fedaykin';
      return this.phase === 'MAIN';
    }

    playIntriga(cardUid, payload) {
      const pid = this.currentPlayerIndex;
      const p = this.players[pid];
      const card = p.intrigaCards.find((c) => c.uid === cardUid);
      if (!card || !this.canPlayIntrigaCard(pid, card)) {
        return { ok: false, error: 'No puedes jugar esta carta ahora' };
      }

      card.played = true;
      this.playedIntrigaThisTurn = true;

      if (card.type === 'fedaykin') {
        p.fedaykinPlayed++;
        this._log(`⚔️ ${p.name} despliega un Guerrero Fedaykin (${p.fedaykinPlayed} en total).`);
        this._updateLargestArmy();
        if (this.checkVictory()) return { ok: true };
        this.phase = 'MOVE_WORM';
        return { ok: true, action: 'MOVE_WORM' };
      }

      if (card.type === 'rutas') {
        const canPlace = this.getValidRouteEdges(pid, null).length;
        const maxBuildable = Math.min(2, C.LIMITS.routes - p.builtRoutes, canPlace);
        if (maxBuildable > 0) {
          this.freeRoutesLeft = maxBuildable;
          this.phase = 'ROAD_BUILDING';
          this._log(`🛤️ ${p.name} juega Rutas del Desierto (${maxBuildable} rutas gratis).`);
        } else {
          this._log(`🛤️ ${p.name} juega Rutas del Desierto sin aristas disponibles.`);
        }
        return { ok: true, action: 'ROAD_BUILDING' };
      }

      if (card.type === 'hallazgo') {
        const resList = (payload && payload.resources) || [];
        if (resList.length !== 2) return { ok: false, error: 'Elige 2 recursos' };
        resList.forEach((r) => { p.resources[r]++; });
        this._log(`✨ ${p.name} juega Hallazgo de Especia y toma ${C.RESOURCES[resList[0]].emoji} + ${C.RESOURCES[resList[1]].emoji}.`);
        return { ok: true };
      }

      if (card.type === 'monopolio') {
        const r = payload && payload.resource;
        if (!C.RESOURCES[r]) return { ok: false, error: 'Elige un recurso' };
        let totalStolen = 0;
        this.players.forEach((other) => {
          if (other.id === pid) return;
          const amt = other.resources[r];
          if (amt > 0) {
            other.resources[r] = 0;
            p.resources[r] += amt;
            totalStolen += amt;
          }
        });
        this._log(`⚖️ ${p.name} declara Monopolio CHOAM sobre ${C.RESOURCES[r].name} y acapara ${totalStolen} unidades.`);
        return { ok: true, totalStolen };
      }

      return { ok: false, error: 'Carta desconocida' };
    }

    // ==================== COMERCIO ====================
    tradeWithBank(giveRes, getRes) {
      if (this.phase !== 'MAIN') return { ok: false, error: 'Solo en fase principal' };
      if (giveRes === getRes) return { ok: false, error: 'Elige recursos distintos' };
      const pid = this.currentPlayerIndex;
      const p = this.players[pid];
      const ratio = this.getTradeRatio(pid, giveRes);
      if (p.resources[giveRes] < ratio) {
        return { ok: false, error: `Necesitas ${ratio} de ${C.RESOURCES[giveRes].name}` };
      }
      p.resources[giveRes] -= ratio;
      p.resources[getRes] += 1;
      this._log(`🚀 ${p.name} comercia con la Cofradía: ${ratio} ${C.RESOURCES[giveRes].emoji} → 1 ${C.RESOURCES[getRes].emoji}.`);
      return { ok: true };
    }

    tradeWithPlayer(targetId, offerMap, requestMap) {
      if (this.phase !== 'MAIN') return { ok: false, error: 'Solo en fase principal' };
      const pid = this.currentPlayerIndex;
      if (targetId === pid) return { ok: false, error: 'No puedes comerciar contigo mismo' };
      const p1 = this.players[pid];
      const p2 = this.players[targetId];

      let offerTotal = 0;
      let reqTotal = 0;
      for (let i = 0; i < C.RESOURCE_IDS.length; i++) {
        const r = C.RESOURCE_IDS[i];
        const o = Math.max(0, Math.floor(offerMap[r] || 0));
        const q = Math.max(0, Math.floor(requestMap[r] || 0));
        if (o > p1.resources[r]) return { ok: false, error: `${p1.name} no tiene suficiente ${C.RESOURCES[r].name}` };
        if (q > p2.resources[r]) return { ok: false, error: `${p2.name} no tiene suficiente ${C.RESOURCES[r].name}` };
        offerTotal += o;
        reqTotal += q;
      }
      if (offerTotal === 0 || reqTotal === 0) return { ok: false, error: 'Ambos lados deben intercambiar al menos 1 recurso' };

      C.RESOURCE_IDS.forEach((r) => {
        const o = Math.max(0, Math.floor(offerMap[r] || 0));
        const q = Math.max(0, Math.floor(requestMap[r] || 0));
        p1.resources[r] = p1.resources[r] - o + q;
        p2.resources[r] = p2.resources[r] + o - q;
      });

      this._log(`🤝 Pacto comercial entre ${p1.shortName} y ${p2.shortName}.`);
      return { ok: true };
    }

    // ==================== TROFEOS ESPECIALES ====================
    _updateLongestRoad() {
      let maxLen = 0;
      const lengths = [];
      for (let i = 0; i < this.players.length; i++) {
        const len = B.computeLongestRoad(this.board, i);
        this.players[i].longestRoadLen = len;
        lengths.push(len);
        if (len > maxLen) maxLen = len;
      }

      // Si el actual titular bajó de 5 o fue superado
      if (this.longestRoadOwner !== null) {
        const ownerLen = lengths[this.longestRoadOwner];
        if (ownerLen < 5) {
          this.longestRoadOwner = null;
          this.longestRoadLength = 4;
        } else {
          this.longestRoadLength = ownerLen;
        }
      }

      if (maxLen >= 5) {
        const leaders = lengths.map((l, idx) => ({ l, idx })).filter((x) => x.l === maxLen);
        if (this.longestRoadOwner === null) {
          if (leaders.length === 1) {
            this.longestRoadOwner = leaders[0].idx;
            this.longestRoadLength = maxLen;
            this._log(`🛤️ ¡${this.players[this.longestRoadOwner].name} obtiene la Ruta Imperial más Larga (+2 PV)!`);
          }
        } else if (maxLen > this.longestRoadLength && leaders.length === 1) {
          this.longestRoadOwner = leaders[0].idx;
          this.longestRoadLength = maxLen;
          this._log(`🛤️ ¡${this.players[this.longestRoadOwner].name} arrebata la Ruta Imperial más Larga (${maxLen}, +2 PV)!`);
        }
      }
    }

    _updateLargestArmy() {
      const pid = this.currentPlayerIndex;
      const count = this.players[pid].fedaykinPlayed;
      if (count >= 3 && count > this.largestArmySize && this.largestArmyOwner !== pid) {
        this.largestArmyOwner = pid;
        this.largestArmySize = count;
        this._log(`⚔️ ¡${this.players[pid].name} lidera el Ejército Fedaykin más Grande (+2 PV)!`);
      } else if (this.largestArmyOwner === pid) {
        this.largestArmySize = count;
      }
    }

    // ==================== FIN DE TURNO ====================
    endTurn() {
      if (this.phase !== 'MAIN') return { ok: false, error: 'Termina tus acciones antes de pasar turno' };
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
      if (this.currentPlayerIndex === 0) this.turnNumber++;
      this.hasRolled = false;
      this.playedIntrigaThisTurn = false;
      this.phase = 'PRE_ROLL';
      this.lastProductionEvents = [];
      return { ok: true };
    }
  }

  root.DuneEngine = DuneEngine;
})(typeof window !== 'undefined' ? window : globalThis);
