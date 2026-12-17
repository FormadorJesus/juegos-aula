/**
 * primopolis/js/network.js
 * ============================================================================
 * MOTOR DE RED COMPARTIDA CON FACTORIZACIÓN EN PRIMOS
 * - Carreteras compartidas conectables entre sí (empalmes sin bloqueo de cruces)
 * - Las minas producen números múltiplos de 2, 3, 5 y/o 7
 * - Las fábricas dividen exactamente por un número primo (÷2, ÷3, ÷5 o ÷7)
 * - La Ciudad Central SOLO compra y paga NÚMEROS PRIMOS (rechaza compuestos y 1)
 * ============================================================================
 */
(function (root) {
  'use strict';

  const C = root.PrimoConfig;

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function distToSegment(p, v, w) {
    const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
    if (l2 === 0) return dist(p, v);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return dist(p, { x: v.x + t * (w.x - v.x), y: v.y + t * (w.y - v.y) });
  }

  function closestPointOnSegment(p, v, w) {
    const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
    if (l2 === 0) return { x: v.x, y: v.y, t: 0, d: dist(p, v) };
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    const proj = { x: v.x + t * (w.x - v.x), y: v.y + t * (w.y - v.y) };
    return { x: proj.x, y: proj.y, t, d: dist(p, proj) };
  }

  function polylineLength(points) {
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      total += dist(points[i], points[i + 1]);
    }
    return total;
  }

  function samplePolyline(points, u) {
    if (!points || points.length === 0) return { x: 0, y: 0, angle: 0 };
    if (points.length === 1) return { x: points[0].x, y: points[0].y, angle: 0 };
    const total = polylineLength(points);
    if (total <= 1e-4) return { x: points[0].x, y: points[0].y, angle: 0 };
    let target = Math.max(0, Math.min(1, u)) * total;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const seg = dist(a, b);
      if (target <= seg || i === points.length - 2) {
        const ratio = seg > 1e-4 ? Math.max(0, Math.min(1, target / seg)) : 0;
        return {
          x: a.x + (b.x - a.x) * ratio,
          y: a.y + (b.y - a.y) * ratio,
          angle: Math.atan2(b.y - a.y, b.x - a.x)
        };
      }
      target -= seg;
    }
    const last = points[points.length - 1];
    const prev = points[points.length - 2];
    return { x: last.x, y: last.y, angle: Math.atan2(last.y - prev.y, last.x - prev.x) };
  }

  function getBuildingById(state, id) {
    return state.buildings.find((b) => b.id === id) || null;
  }

  function getJunctionById(state, id) {
    return state.junctions.find((j) => j.id === id) || null;
  }

  function getNodeById(state, id) {
    return getBuildingById(state, id) || getJunctionById(state, id);
  }

  function getCity(state) {
    return state.buildings.find((b) => b.type === 'city') || null;
  }

  function getDepositAt(state, pt, extraRadius) {
    const pad = extraRadius !== undefined ? extraRadius : 12;
    let best = null;
    let bestD = C.DEPOSIT_RADIUS + pad;
    for (const d of state.deposits) {
      const dd = dist(pt, d);
      if (dd <= bestD) {
        bestD = dd;
        best = d;
      }
    }
    return best;
  }

  function getBuildingAt(state, pt, extraRadius) {
    const pad = extraRadius !== undefined ? extraRadius : 10;
    for (const b of state.buildings) {
      if (dist(pt, b) <= C.getNodeRadius(b) + pad) return b;
    }
    return null;
  }

  function getJunctionAt(state, pt, extraRadius) {
    const pad = extraRadius !== undefined ? extraRadius : 14;
    let best = null;
    let bestD = C.JUNCTION_RADIUS + pad;
    for (const j of state.junctions) {
      const d = dist(pt, j);
      if (d <= bestD) {
        bestD = d;
        best = j;
      }
    }
    return best;
  }

  function getRoadSnapAt(state, pt, maxDist, excludeRoadId) {
    const limit = maxDist !== undefined ? maxDist : C.ROAD_SNAP_DIST;
    let best = null;
    let bestDist = limit;
    for (const r of state.roads) {
      if (excludeRoadId && r.id === excludeRoadId) continue;
      for (let i = 0; i < r.points.length - 1; i++) {
        const proj = closestPointOnSegment(pt, r.points[i], r.points[i + 1]);
        if (proj.d < bestDist) {
          const fromN = getNodeById(state, r.fromId);
          const toN = getNodeById(state, r.toId);
          if (fromN && fromN.type !== 'junction' && dist(proj, fromN) < C.getNodeRadius(fromN) + 8) continue;
          if (toN && toN.type !== 'junction' && dist(proj, toN) < C.getNodeRadius(toN) + 8) continue;
          bestDist = proj.d;
          best = {
            road: r,
            roadId: r.id,
            segIndex: i,
            point: { x: proj.x, y: proj.y }
          };
        }
      }
    }
    return best;
  }

  function getRoadAt(state, pt, maxDist) {
    const limit = maxDist !== undefined ? maxDist : C.ROAD_HIT_DIST;
    let best = null;
    let bestDist = limit;
    for (const r of state.roads) {
      for (let i = 0; i < r.points.length - 1; i++) {
        const d = distToSegment(pt, r.points[i], r.points[i + 1]);
        if (d < bestDist) {
          bestDist = d;
          best = r;
        }
      }
    }
    return best;
  }

  function splitRoadWithJunction(state, snap) {
    const road = state.roads.find((r) => r.id === snap.roadId);
    if (!road) return null;

    const nearJ = getJunctionAt(state, snap.point, 18);
    if (nearJ && (road.fromId === nearJ.id || road.toId === nearJ.id || dist(nearJ, snap.point) < 22)) {
      return nearJ;
    }

    const junc = {
      id: state.nextId++,
      type: 'junction',
      owner: 0,
      x: snap.point.x,
      y: snap.point.y
    };
    state.junctions.push(junc);

    const pts1 = road.points.slice(0, snap.segIndex + 1);
    pts1.push({ x: junc.x, y: junc.y });
    const pts2 = [{ x: junc.x, y: junc.y }, ...road.points.slice(snap.segIndex + 1)];

    const r1 = {
      id: state.nextId++,
      fromId: road.fromId,
      toId: junc.id,
      points: pts1,
      cost: Math.max(1, Math.round(road.cost * 0.5)),
      builder: road.builder
    };
    const r2 = {
      id: state.nextId++,
      fromId: junc.id,
      toId: road.toId,
      points: pts2,
      cost: Math.max(1, road.cost - r1.cost),
      builder: road.builder
    };

    const idx = state.roads.findIndex((r) => r.id === road.id);
    if (idx !== -1) {
      state.roads.splice(idx, 1, r1, r2);
    }
    return junc;
  }

  function cleanupJunctions(state) {
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = state.junctions.length - 1; i >= 0; i--) {
        const j = state.junctions[i];
        const inc = state.roads.filter((r) => r.toId === j.id);
        const out = state.roads.filter((r) => r.fromId === j.id);
        if (inc.length === 0 && out.length === 0) {
          state.junctions.splice(i, 1);
          changed = true;
        } else if (inc.length === 1 && out.length === 1) {
          const rIn = inc[0];
          const rOut = out[0];
          if (rIn.fromId !== rOut.toId) {
            const mergedPts = rIn.points.concat(rOut.points.slice(1));
            const merged = {
              id: state.nextId++,
              fromId: rIn.fromId,
              toId: rOut.toId,
              points: mergedPts,
              cost: rIn.cost + rOut.cost,
              builder: rIn.builder
            };
            state.roads = state.roads.filter((r) => r.id !== rIn.id && r.id !== rOut.id);
            state.roads.push(merged);
            state.junctions.splice(i, 1);
            changed = true;
          }
        }
      }
    }
  }

  function hasOutgoingRoad(state, buildingId) {
    return state.roads.some((r) => r.fromId === buildingId);
  }

  function canDemolishRoad(state, road, playerId) {
    if (!road) return false;
    if (road.builder === playerId) return true;
    const fromN = getNodeById(state, road.fromId);
    const toN = getNodeById(state, road.toId);
    if (fromN && fromN.owner === playerId) return true;
    if (toN && toN.owner === playerId) return true;
    return false;
  }

  function wouldCreateCycle(state, fromId, toId) {
    if (fromId === toId) return true;
    const visited = new Set();
    const queue = [toId];
    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === fromId) return true;
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const r of state.roads) {
        if (r.fromId === curr) queue.push(r.toId);
      }
    }
    return false;
  }

  function canPlaceFactoryAt(state, pt) {
    const R = C.BUILDING_RADIUS;
    if (
      pt.x < R + 32 || pt.x > C.WORLD_W - R - 32 ||
      pt.y < R + 32 || pt.y > C.WORLD_H - R - 32
    ) {
      return { ok: false, reason: 'Demasiado cerca del borde del valle.' };
    }
    for (const b of state.buildings) {
      const minD = R + C.getNodeRadius(b) + 16;
      if (dist(pt, b) < minD) {
        return {
          ok: false,
          reason: b.type === 'city'
            ? 'Demasiado cerca de la Ciudad Central.'
            : 'Demasiado cerca de otro edificio.'
        };
      }
    }
    for (const d of state.deposits) {
      if (dist(pt, d) < R + C.DEPOSIT_RADIUS + 10) {
        return { ok: false, reason: 'No puedes construir fábricas sobre un yacimiento.' };
      }
    }
    for (const r of state.roads) {
      for (let i = 0; i < r.points.length - 1; i++) {
        if (distToSegment(pt, r.points[i], r.points[i + 1]) < R + 6) {
          return { ok: false, reason: 'No puedes construir encima de una carretera.' };
        }
      }
    }
    return { ok: true };
  }

  function validateDrawingRoad(state, dr) {
    const pts = dr.points;
    const totalLen = polylineLength(pts);
    dr.cost = Math.max(C.ROAD_MIN_COST, Math.ceil(totalLen * C.ROAD_COST_PER_PX));

    if (pts.length < 2) {
      dr.isValid = true;
      dr.invalidReason = '';
      return;
    }

    const targetId = dr.hoverTarget ? dr.hoverTarget.nodeId : null;

    for (const b of state.buildings) {
      if (b.id === dr.fromNodeId || b.id === targetId) continue;
      const limit = C.getNodeRadius(b) - 2;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(b, pts[i], pts[i + 1]) < limit) {
          dr.isValid = false;
          dr.invalidReason = b.type === 'city'
            ? 'Suelta dentro de la Ciudad Central para vender primos o rodéala.'
            : 'Rodea el edificio (sí puedes cruzar carreteras).';
          return;
        }
      }
    }

    const payer = dr.playerId;
    if (payer && state.players[payer] && dr.cost > state.players[payer].money) {
      dr.isValid = false;
      dr.invalidReason = `Saldo insuficiente de J${payer} (Coste vía: ${dr.cost}).`;
      return;
    }

    dr.isValid = true;
    dr.invalidReason = '';
  }

  // ===========================================================================
  // CÁLCULO DE RED: DIVISIÓN EXACTA POR PRIMOS Y VENTA SOLO DE PRIMOS EN CIUDAD
  // ===========================================================================
  function recalculateNetwork(state) {
    const allNodes = [...state.buildings, ...state.junctions];
    const inEdges = new Map();
    const outEdges = new Map();
    const inDegree = new Map();

    for (const n of allNodes) {
      inEdges.set(n.id, []);
      outEdges.set(n.id, []);
      inDegree.set(n.id, 0);
      if (n.type !== 'junction') {
        n.reachesCity = false;
        n.deliversDirectlyToCity = false;
        n.rejectedByCity = false;
        n.divisionError = false;
        n.outputIsPrime = false;
        n.consumedSourceIds = [];
      }
    }

    for (const r of state.roads) {
      r.isActive = true;
      r.deliversToCity = false;
      r.streams = [];
      r.length = polylineLength(r.points);
      if (outEdges.has(r.fromId) && inEdges.has(r.toId)) {
        outEdges.get(r.fromId).push(r);
        inEdges.get(r.toId).push(r);
        inDegree.set(r.toId, inDegree.get(r.toId) + 1);
      }
    }

    // 1. Orden topológico
    const queue = [];
    for (const n of allNodes) {
      if (inDegree.get(n.id) === 0) queue.push(n.id);
    }
    const topo = [];
    while (queue.length > 0) {
      const id = queue.shift();
      topo.push(id);
      for (const r of outEdges.get(id) || []) {
        const nextDeg = inDegree.get(r.toId) - 1;
        inDegree.set(r.toId, nextDeg);
        if (nextDeg === 0) queue.push(r.toId);
      }
    }
    if (topo.length < allNodes.length) {
      const seen = new Set(topo);
      for (const n of allNodes) {
        if (!seen.has(n.id)) topo.push(n.id);
      }
    }

    // 2. Propagar flujos { owner, value, isPrime, sourceId } en orden topológico
    const nodeOutStreams = new Map();
    const claimedByFactory = new Set();

    for (const id of topo) {
      const node = getNodeById(state, id);
      if (!node) continue;

      const incomingMap = new Map();
      for (const r of inEdges.get(id) || []) {
        const streams = nodeOutStreams.get(r.fromId) || [];
        for (const s of streams) {
          if (!incomingMap.has(s.sourceId)) {
            incomingMap.set(s.sourceId, s);
          }
        }
      }
      const incoming = Array.from(incomingMap.values());

      if (node.type === 'junction') {
        nodeOutStreams.set(id, incoming);
      } else if (node.type === 'mine') {
        const val = node.value;
        const primeFlag = C.isPrime(val);
        node.output = val;
        node.outputIsPrime = primeFlag;
        node.formula = `${C.formatNumber(val)}`;
        nodeOutStreams.set(id, [
          { owner: node.owner, value: val, isPrime: primeFlag, sourceId: node.id }
        ]);
      } else if (C.isFactoryType(node.type)) {
        const divisor = C.FACTORY_DIVISORS[node.type];
        const ownStreams = incoming.filter(
          (s) => s.owner === node.owner && s.value > 0 && !claimedByFactory.has(s.sourceId)
        );

        let output = 0;
        let formula = `÷${divisor} (sin entrada)`;
        let used = [];
        let divErr = false;

        if (ownStreams.length >= 1) {
          // Si llegan varios flujos por una vía compartida, priorizar uno divisible por este divisor
          const chosen = ownStreams.find((s) => s.value % divisor === 0) || ownStreams[0];
          used = [chosen.sourceId];
          if (chosen.value % divisor === 0) {
            output = Math.floor(chosen.value / divisor);
            formula = `${C.formatNumber(chosen.value)}÷${divisor} = ${C.formatNumber(output)}`;
          } else {
            output = 0;
            divErr = true;
            formula = `${C.formatNumber(chosen.value)}÷${divisor} ✗`;
          }
        }

        const primeFlag = C.isPrime(output);
        node.output = output;
        node.outputIsPrime = primeFlag;
        node.formula = formula;
        node.divisionError = divErr;
        node.consumedSourceIds = used;
        used.forEach((sid) => claimedByFactory.add(sid));

        nodeOutStreams.set(
          id,
          output > 0 ? [{ owner: node.owner, value: output, isPrime: primeFlag, sourceId: node.id }] : []
        );
      } else if (node.type === 'city') {
        node.formula = 'Compra Primos';
        node.incomingStreams = incoming;
        nodeOutStreams.set(id, []);
      }
    }

    // 3. Flujos visibles en cada carretera
    for (const r of state.roads) {
      const fromStreams = nodeOutStreams.get(r.fromId) || [];
      const toNode = getNodeById(state, r.toId);
      if (toNode && C.isFactoryType(toNode.type)) {
        r.streams = fromStreams.filter((s) => s.owner === toNode.owner);
      } else {
        r.streams = fromStreams;
      }
    }

    // 4. BFS inverso desde la Ciudad Central para identificar rutas conectadas
    const city = getCity(state);
    if (city) {
      city.reachesCity = true;
      const seen = new Set([city.id]);
      const revQ = [city.id];
      while (revQ.length > 0) {
        const curr = revQ.shift();
        for (const r of inEdges.get(curr) || []) {
          if (r.streams.some((s) => s.isPrime)) {
            r.deliversToCity = true;
          }
          const fromN = getNodeById(state, r.fromId);
          if (fromN && !seen.has(fromN.id)) {
            seen.add(fromN.id);
            fromN.reachesCity = true;
            revQ.push(fromN.id);
          }
        }
      }
    }

    // 5. Calcular ingresos cada 5s: la Ciudad Central SOLO PAGA NÚMEROS PRIMOS
    state.players[1].income = 0;
    state.players[2].income = 0;
    if (city && Array.isArray(city.incomingStreams)) {
      const refinedSources = new Set();
      for (const b of state.buildings) {
        if (C.isFactoryType(b.type) && b.reachesCity && b.output > 0) {
          (b.consumedSourceIds || []).forEach((sid) => refinedSources.add(sid));
        }
      }

      for (const s of city.incomingStreams) {
        if (s.value <= 0 || refinedSources.has(s.sourceId)) continue;
        const srcB = getBuildingById(state, s.sourceId);
        if (s.isPrime) {
          if (state.players[s.owner]) {
            state.players[s.owner].income += s.value;
          }
          if (srcB) {
            srcB.deliversDirectlyToCity = true;
            srcB.rejectedByCity = false;
          }
        } else {
          // Número compuesto o 1 llegado a la Ciudad: NO se vende
          if (srcB) {
            srcB.deliversDirectlyToCity = false;
            srcB.rejectedByCity = true;
          }
        }
      }
      city.output = state.players[1].income + state.players[2].income;
    }
  }

  root.PrimoNetwork = {
    dist,
    distToSegment,
    closestPointOnSegment,
    polylineLength,
    samplePolyline,
    getBuildingById,
    getJunctionById,
    getNodeById,
    getCity,
    getDepositAt,
    getBuildingAt,
    getJunctionAt,
    getRoadSnapAt,
    getRoadAt,
    splitRoadWithJunction,
    cleanupJunctions,
    hasOutgoingRoad,
    canDemolishRoad,
    wouldCreateCycle,
    canPlaceFactoryAt,
    validateDrawingRoad,
    recalculateNetwork
  };
})(typeof window !== 'undefined' ? window : globalThis);
