/**
 * arrakis_dune/js/ai.js
 * Inteligencia Artificial táctica para Casas de Dune controladas por la máquina.
 * Evalúa probabilidad 2d6 (pips), diversidad de recursos, puertos, amenazas de Shai-Hulud,
 * comercio inteligente con la Cofradía y evaluación de pactos comerciales con humanos.
 */
(function (root) {
  'use strict';

  const C = root.DuneConst;

  function scoreVertex(engine, playerId, vertexId) {
    const board = engine.board;
    const v = board.vertices[vertexId];
    let score = 0;
    const ownedRes = new Set();

    // Recursos ya cubiertos por asentamientos previos del jugador
    board.vertices.forEach((ov) => {
      if (ov.building && ov.building.owner === playerId) {
        ov.hexIds.forEach((hid) => {
          const r = board.hexes[hid].resource;
          if (r) ownedRes.add(r);
        });
      }
    });

    const localRes = new Set();
    v.hexIds.forEach((hid) => {
      const h = board.hexes[hid];
      if (!h.resource) return;
      score += h.pips * 3.0;
      if (!ownedRes.has(h.resource)) score += 3.5;
      if (!localRes.has(h.resource)) {
        localRes.add(h.resource);
        score += 1.5;
      }
      // Bonus ligero a Especia, Agua y Plastiacero al inicio
      if (h.resource === 'agua' || h.resource === 'plastiacero') score += 0.8;
      if (h.resource === 'especia') score += 1.0;
    });

    if (v.port) {
      score += v.port.type === '3:1' ? 2.4 : 2.8;
    }
    return score + Math.random() * 0.4;
  }

  function pickSetupSietch(engine, playerId) {
    const valid = engine.getValidSietchVertices(playerId, true);
    let best = valid[0];
    let bestScore = -Infinity;
    valid.forEach((vid) => {
      const s = scoreVertex(engine, playerId, vid);
      if (s > bestScore) {
        bestScore = s;
        best = vid;
      }
    });
    return best;
  }

  function pickSetupRoute(engine, playerId) {
    const valid = engine.getValidRouteEdges(playerId, engine.lastPlacedSietchVertexId);
    // Elegir la arista que apunta al vértice vecino con mayor potencial futuro
    let best = valid[0];
    let bestScore = -Infinity;
    valid.forEach((eid) => {
      const e = engine.board.edges[eid];
      const otherV = e.v1 === engine.lastPlacedSietchVertexId ? e.v2 : e.v1;
      const vObj = engine.board.vertices[otherV];
      let s = 0;
      vObj.neighborVertexIds.forEach((nvid) => {
        if (engine.isVertexFreeAndDistanced(nvid)) {
          s = Math.max(s, scoreVertex(engine, playerId, nvid));
        }
      });
      if (vObj.port) s += 2;
      if (s > bestScore) {
        bestScore = s;
        best = eid;
      }
    });
    return best;
  }

  function pickDiscard(engine, playerId, count) {
    const hand = Object.assign({}, engine.players[playerId].resources);
    const discard = C.emptyHand();
    for (let i = 0; i < count; i++) {
      // Descartar del recurso más abundante
      let maxR = C.RESOURCE_IDS[0];
      let maxVal = -1;
      C.RESOURCE_IDS.forEach((r) => {
        if (hand[r] > maxVal) {
          maxVal = hand[r];
          maxR = r;
        }
      });
      if (hand[maxR] > 0) {
        hand[maxR]--;
        discard[maxR]++;
      }
    }
    return discard;
  }

  function pickWormHex(engine, playerId) {
    const valid = engine.getValidWormHexes();
    // Identificar al líder rival
    let leaderId = -1;
    let leaderVP = -1;
    engine.players.forEach((p) => {
      if (p.id === playerId) return;
      const vp = engine.getVisibleVP(p.id);
      if (vp > leaderVP) {
        leaderVP = vp;
        leaderId = p.id;
      }
    });

    let bestHex = valid[0];
    let bestScore = -Infinity;

    valid.forEach((hid) => {
      const h = engine.board.hexes[hid];
      let s = 0;
      let hurtsSelf = false;
      h.vertexIds.forEach((vid) => {
        const b = engine.board.vertices[vid].building;
        if (!b) return;
        const mult = b.type === 'ciudadela' ? 2 : 1;
        if (b.owner === playerId) {
          hurtsSelf = true;
          s -= 20 * mult;
        } else {
          const vpBonus = b.owner === leaderId ? 1.8 : 1.0;
          s += (h.pips + 2) * mult * vpBonus;
          if (C.totalCards(engine.players[b.owner].resources) > 0) s += 4;
        }
      });
      if (!hurtsSelf && h.resource) s += h.pips * 0.5;
      s += Math.random() * 0.3;
      if (s > bestScore) {
        bestScore = s;
        bestHex = hid;
      }
    });
    return bestHex;
  }

  function pickStealVictim(engine) {
    const candidates = engine.stealCandidates;
    let best = candidates[0];
    let bestScore = -Infinity;
    candidates.forEach((vid) => {
      const s = engine.getVisibleVP(vid) * 3 + C.totalCards(engine.players[vid].resources);
      if (s > bestScore) {
        bestScore = s;
        best = vid;
      }
    });
    return best;
  }

  function trySmartBankTrade(engine, playerId, targetCost) {
    const p = engine.players[playerId];
    // Comprobar si nos falta exactamente 1 recurso para targetCost y podemos cambiar excedente
    const missing = [];
    Object.keys(targetCost).forEach((r) => {
      const diff = targetCost[r] - p.resources[r];
      for (let i = 0; i < diff; i++) missing.push(r);
    });
    if (missing.length !== 1) return false;

    const needRes = missing[0];
    for (let i = 0; i < C.RESOURCE_IDS.length; i++) {
      const r = C.RESOURCE_IDS[i];
      if (r === needRes) continue;
      const keep = targetCost[r] || 0;
      const ratio = engine.getTradeRatio(playerId, r);
      if (p.resources[r] - keep >= ratio) {
        return engine.tradeWithBank(r, needRes).ok;
      }
    }
    return false;
  }

  /**
   * Evalúa si una Casa IA acepta una oferta comercial de un jugador humano.
   */
  function evaluateHumanTrade(engine, aiPlayerId, offerFromHuman, requestFromAI) {
    const ai = engine.players[aiPlayerId];
    let giveCount = 0;
    let getCount = 0;
    for (let i = 0; i < C.RESOURCE_IDS.length; i++) {
      const r = C.RESOURCE_IDS[i];
      const req = Math.max(0, Math.floor(requestFromAI[r] || 0));
      const off = Math.max(0, Math.floor(offerFromHuman[r] || 0));
      if (req > ai.resources[r]) return { accept: false, reason: 'No tengo esos recursos.' };
      giveCount += req;
      getCount += off;
    }
    if (giveCount === 0 || getCount === 0) return { accept: false, reason: 'Oferta vacía.' };

    // La IA valora especialmente los recursos de los que tiene 0 o 1
    let gainValue = 0;
    let lossValue = 0;
    C.RESOURCE_IDS.forEach((r) => {
      const off = Math.max(0, Math.floor(offerFromHuman[r] || 0));
      const req = Math.max(0, Math.floor(requestFromAI[r] || 0));
      const scarcity = ai.resources[r] === 0 ? 1.45 : (ai.resources[r] === 1 ? 1.15 : 0.85);
      gainValue += off * scarcity;
      lossValue += req * (ai.resources[r] <= 1 ? 1.35 : 0.95);
    });

    if (gainValue >= lossValue * 1.05 || getCount > giveCount) {
      return { accept: true, reason: 'Pacto aceptado por el Consejo de la Casa.' };
    }
    return { accept: false, reason: 'La Casa rechaza el intercambio: exige una oferta más justa.' };
  }

  /**
   * Ejecuta un paso atómico del turno de una Casa IA (pensado para llamarse con temporizador suave).
   * Devuelve el tipo de evento realizado para disparar SFX y redibujar.
   */
  function stepAI(engine) {
    if (engine.phase === 'GAME_OVER') return 'done';

    // Si hay descarte pendiente de alguna IA (en paralelo a los humanos)
    if (engine.phase === 'DISCARD') {
      const req = engine.pendingDiscards.find((d) => engine.players[d.playerId] && engine.players[d.playerId].isAI);
      if (req) {
        const dMap = pickDiscard(engine, req.playerId, req.count);
        engine.submitDiscard(req.playerId, dMap);
        return 'discard';
      }
      return 'wait_human';
    }

    const p = engine.currentPlayer();
    if (!p.isAI) return 'wait_human';
    const pid = p.id;

    if (engine.phase === 'SETUP_SIETCH') {
      const vid = pickSetupSietch(engine, pid);
      engine.placeSetupSietch(vid);
      return 'build';
    }

    if (engine.phase === 'SETUP_ROUTE') {
      const eid = pickSetupRoute(engine, pid);
      engine.placeSetupRoute(eid);
      return 'build';
    }

    if (engine.phase === 'PRE_ROLL') {
      // Si Shai-Hulud está bloqueando un hexágono propio y tiene Fedaykin listo, jugarlo antes de lanzar
      const wormHex = engine.board.hexes[engine.board.wormHexId];
      const blockedSelf = wormHex.vertexIds.some((vid) => {
        const b = engine.board.vertices[vid].building;
        return b && b.owner === pid;
      });
      if (blockedSelf) {
        const fed = p.intrigaCards.find((c) => c.type === 'fedaykin' && engine.canPlayIntrigaCard(pid, c));
        if (fed) {
          engine.playIntriga(fed.uid);
          return 'intriga';
        }
      }
      const res = engine.rollDice();
      return res.sum === 7 ? 'worm_roll' : 'roll';
    }

    if (engine.phase === 'MOVE_WORM') {
      const hid = pickWormHex(engine, pid);
      engine.moveWorm(hid);
      return 'worm';
    }

    if (engine.phase === 'STEAL') {
      const vic = pickStealVictim(engine);
      engine.stealFrom(vic);
      return 'trade';
    }

    if (engine.phase === 'ROAD_BUILDING') {
      const validEdges = engine.getValidRouteEdges(pid, null);
      if (validEdges.length > 0) {
        const bestEdge = pickBestExpansionEdge(engine, pid, validEdges);
        engine.buildRoute(bestEdge);
        return 'build';
      }
      engine.freeRoutesLeft = 0;
      engine.phase = 'MAIN';
      return 'pass';
    }

    if (engine.phase === 'MAIN') {
      // 1. Jugar carta de Intriga útil (Monopolio, Hallazgo, Rutas, Fedaykin)
      const playable = p.intrigaCards.find((c) => engine.canPlayIntrigaCard(pid, c));
      if (playable) {
        if (playable.type === 'rutas' && engine.getValidRouteEdges(pid, null).length >= 2) {
          engine.playIntriga(playable.uid);
          return 'intriga';
        }
        if (playable.type === 'hallazgo') {
          const needs = pickTopNeededResources(engine, pid, 2);
          engine.playIntriga(playable.uid, { resources: needs });
          return 'intriga';
        }
        if (playable.type === 'monopolio') {
          let bestR = 'especia';
          let bestSum = -1;
          C.RESOURCE_IDS.forEach((r) => {
            let s = 0;
            engine.players.forEach((op) => { if (op.id !== pid) s += op.resources[r]; });
            if (s > bestSum) { bestSum = s; bestR = r; }
          });
          if (bestSum >= 2) {
            engine.playIntriga(playable.uid, { resource: bestR });
            return 'intriga';
          }
        }
        if (playable.type === 'fedaykin') {
          engine.playIntriga(playable.uid);
          return 'intriga';
        }
      }

      // 2. Prioridad 1: Mejorar Sietch a Ciudadela
      const validCit = engine.getValidCiudadelaVertices(pid);
      if (validCit.length > 0) {
        if (C.canAfford(p.resources, C.COSTS.ciudadela)) {
          let bestV = validCit[0];
          let bestS = -Infinity;
          validCit.forEach((vid) => {
            const s = scoreVertex(engine, pid, vid);
            if (s > bestS) { bestS = s; bestV = vid; }
          });
          engine.buildCiudadela(bestV);
          return 'build';
        }
        if (trySmartBankTrade(engine, pid, C.COSTS.ciudadela)) return 'trade';
      }

      // 3. Prioridad 2: Construir nuevo Sietch
      const validSietch = engine.getValidSietchVertices(pid, false);
      if (validSietch.length > 0) {
        if (C.canAfford(p.resources, C.COSTS.sietch)) {
          let bestV = validSietch[0];
          let bestS = -Infinity;
          validSietch.forEach((vid) => {
            const s = scoreVertex(engine, pid, vid);
            if (s > bestS) { bestS = s; bestV = vid; }
          });
          engine.buildSietch(bestV);
          return 'build';
        }
        if (trySmartBankTrade(engine, pid, C.COSTS.sietch)) return 'trade';
      }

      // 4. Prioridad 3: Expandir Ruta de Caravana (hacia nuevos emplazamientos o Ruta Imperial)
      const validEdges = engine.getValidRouteEdges(pid, null);
      if (validEdges.length > 0 && (validSietch.length === 0 || p.longestRoadLen >= 3)) {
        if (C.canAfford(p.resources, C.COSTS.route)) {
          const bestEdge = pickBestExpansionEdge(engine, pid, validEdges);
          engine.buildRoute(bestEdge);
          return 'build';
        }
        if (validSietch.length === 0 && trySmartBankTrade(engine, pid, C.COSTS.route)) return 'trade';
      }

      // 5. Prioridad 4: Comprar Carta de Intriga Bene Gesserit
      if (engine.intrigaDeck.length > 0 && C.canAfford(p.resources, C.COSTS.intriga)) {
        engine.buyIntriga();
        return 'intriga';
      }

      // 6. Evitar exceso de >7 cartas cambiando excedentes por el recurso más escaso
      if (C.totalCards(p.resources) >= 8) {
        for (let i = 0; i < C.RESOURCE_IDS.length; i++) {
          const r = C.RESOURCE_IDS[i];
          const ratio = engine.getTradeRatio(pid, r);
          if (p.resources[r] >= ratio) {
            const need = pickTopNeededResources(engine, pid, 1)[0];
            if (need !== r && engine.tradeWithBank(r, need).ok) return 'trade';
          }
        }
      }

      engine.endTurn();
      return 'end_turn';
    }

    return 'done';
  }

  function pickBestExpansionEdge(engine, pid, validEdges) {
    let best = validEdges[0];
    let bestScore = -Infinity;
    validEdges.forEach((eid) => {
      const e = engine.board.edges[eid];
      let s = 0;
      [e.v1, e.v2].forEach((vid) => {
        if (engine.isVertexFreeAndDistanced(vid)) {
          s = Math.max(s, scoreVertex(engine, pid, vid) + 6);
        } else {
          const v = engine.board.vertices[vid];
          v.neighborVertexIds.forEach((nvid) => {
            if (engine.isVertexFreeAndDistanced(nvid)) {
              s = Math.max(s, scoreVertex(engine, pid, nvid) * 0.6);
            }
          });
        }
      });
      s += Math.random() * 0.3;
      if (s > bestScore) {
        bestScore = s;
        best = eid;
      }
    });
    return best;
  }

  function pickTopNeededResources(engine, pid, count) {
    const p = engine.players[pid];
    const sorted = C.RESOURCE_IDS.slice().sort((a, b) => p.resources[a] - p.resources[b]);
    const res = [];
    for (let i = 0; i < count; i++) res.push(sorted[i % sorted.length]);
    return res;
  }

  root.DuneAI = {
    stepAI,
    evaluateHumanTrade
  };
})(typeof window !== 'undefined' ? window : globalThis);
