/**
 * primopolis/js/network.js
 * ============================================================================
 * MOTOR GEOMÉTRICO Y DE RED DE PRODUCCIÓN HACIA LA CIUDAD CENTRAL
 * - Detección estricta de cruces de carreteras
 * - Validación de colocación de fábricas y vías (compatible con Ciudad Central)
 * - Cálculo de flujo matemático (primos, x², x³, A×B) y pagos en la Ciudad Central
 * - Consultas de destrucción de carreteras y muestreo de posición para transportes
 * ============================================================================
 */
(function (root) {
  'use strict';

  const C = root.PrimoConfig;

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function orientation(p, q, r) {
    const val = (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
    if (Math.abs(val) < 1e-6) return 0;
    return val > 0 ? 1 : 2;
  }

  function onSegment(p, q, r) {
    return (
      q.x <= Math.max(p.x, r.x) + 1e-6 &&
      q.x >= Math.min(p.x, r.x) - 1e-6 &&
      q.y <= Math.max(p.y, r.y) + 1e-6 &&
      q.y >= Math.min(p.y, r.y) - 1e-6
    );
  }

  function segmentsIntersect(p1, q1, p2, q2) {
    const o1 = orientation(p1, q1, p2);
    const o2 = orientation(p1, q1, q2);
    const o3 = orientation(p2, q2, p1);
    const o4 = orientation(p2, q2, q1);

    if (o1 !== o2 && o3 !== o4) return true;
    if (o1 === 0 && onSegment(p1, p2, q1)) return true;
    if (o2 === 0 && onSegment(p1, q2, q1)) return true;
    if (o3 === 0 && onSegment(p2, p1, q2)) return true;
    if (o4 === 0 && onSegment(p2, q1, q2)) return true;
    return false;
  }

  function distToSegment(p, v, w) {
    const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
    if (l2 === 0) return dist(p, v);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return dist(p, { x: v.x + t * (w.x - v.x), y: v.y + t * (w.y - v.y) });
  }

  function segmentInsideNode(a, b, node, margin) {
    const r = C.getNodeRadius(node) + (margin || 4);
    return dist(a, node) < r && dist(b, node) < r;
  }

  function polylineLength(points) {
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      total += dist(points[i], points[i + 1]);
    }
    return total;
  }

  // Devuelve posición {x, y, angle} en la fracción u ∈ [0, 1] de una polilínea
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

  function getCity(state) {
    return state.buildings.find((b) => b.type === 'city') || null;
  }

  function getDepositAt(state, pt, extraRadius) {
    const pad = extraRadius || 10;
    return state.deposits.find((d) => dist(pt, d) <= C.DEPOSIT_RADIUS + pad) || null;
  }

  function getBuildingAt(state, pt, extraRadius) {
    const pad = extraRadius || 10;
    return state.buildings.find((b) => dist(pt, b) <= C.getNodeRadius(b) + pad) || null;
  }

  function isRoadActive(state, road) {
    const fromB = getBuildingById(state, road.fromId);
    const toB = getBuildingById(state, road.toId);
    if (!fromB || !toB) return false;
    if (fromB.type === 'city') return false;
    if (toB.type === 'city') return fromB.owner === 1 || fromB.owner === 2;
    return fromB.owner === toB.owner;
  }

  function hasActiveOutgoingRoad(state, buildingId) {
    return state.roads.some((r) => r.fromId === buildingId && isRoadActive(state, r));
  }

  function canDemolishRoad(state, road, playerId) {
    const fromB = getBuildingById(state, road.fromId);
    const toB = getBuildingById(state, road.toId);
    if (!fromB || !toB) return true;
    const active = isRoadActive(state, road);
    if (active) {
      return fromB.owner === playerId;
    }
    // Vía inactiva (gris tras compra hostil): puede demolerla el dueño de cualquiera de los extremos
    return fromB.owner === playerId || toB.owner === playerId;
  }

  function getRoadAt(state, pt, maxDist) {
    const limit = maxDist || C.ROAD_HIT_DIST;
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
      const minD = R + C.getNodeRadius(b) + 18;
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
      if (dist(pt, d) < R + C.DEPOSIT_RADIUS + 12) {
        return { ok: false, reason: 'No puedes construir fábricas sobre un yacimiento primo.' };
      }
    }
    for (const r of state.roads) {
      for (let i = 0; i < r.points.length - 1; i++) {
        if (distToSegment(pt, r.points[i], r.points[i + 1]) < R + 10) {
          return { ok: false, reason: 'No puedes construir sobre una carretera existente.' };
        }
      }
    }
    return { ok: true };
  }

  function validateDrawingRoad(state, dr) {
    const pts = dr.points;
    const fromB = getBuildingById(state, dr.fromId);
    const targetB = dr.hoverTargetId ? getBuildingById(state, dr.hoverTargetId) : null;

    const totalLen = polylineLength(pts);
    dr.cost = Math.max(C.ROAD_MIN_COST, Math.ceil(totalLen * C.ROAD_COST_PER_PX));

    if (pts.length < 2) {
      dr.isValid = true;
      dr.invalidReason = '';
      return;
    }

    // 1. Auto-intersección
    for (let i = 0; i < pts.length - 1; i++) {
      const a1 = pts[i];
      const a2 = pts[i + 1];
      for (let j = i + 2; j < pts.length - 1; j++) {
        const b1 = pts[j];
        const b2 = pts[j + 1];
        if (segmentsIntersect(a1, a2, b1, b2)) {
          dr.isValid = false;
          dr.invalidReason = '¡Cruce detectado! La carretera no puede cruzarse consigo misma.';
          return;
        }
      }
    }

    // 2. Intersección con carreteras existentes (permitiendo converger dentro del origen/destino común)
    for (let i = 0; i < pts.length - 1; i++) {
      const a1 = pts[i];
      const a2 = pts[i + 1];
      const inFrom = fromB && segmentInsideNode(a1, a2, fromB, 6);
      const inTarget = targetB && segmentInsideNode(a1, a2, targetB, 8);

      for (const r of state.roads) {
        for (let j = 0; j < r.points.length - 1; j++) {
          const b1 = r.points[j];
          const b2 = r.points[j + 1];
          const shareFrom =
            fromB &&
            (r.fromId === fromB.id || r.toId === fromB.id) &&
            inFrom &&
            segmentInsideNode(b1, b2, fromB, 6);
          const shareTarget =
            targetB &&
            (r.fromId === targetB.id || r.toId === targetB.id) &&
            inTarget &&
            segmentInsideNode(b1, b2, targetB, 8);
          if (shareFrom || shareTarget) continue;

          if (segmentsIntersect(a1, a2, b1, b2)) {
            dr.isValid = false;
            dr.invalidReason = '¡Cruce detectado! Las carreteras NO pueden cruzarse.';
            return;
          }
        }
      }
    }

    // 3. No atravesar otros edificios ni la Ciudad Central si no es destino
    for (const b of state.buildings) {
      if (b.id === dr.fromId || b.id === dr.hoverTargetId) continue;
      const limit = C.getNodeRadius(b) + 4;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(b, pts[i], pts[i + 1]) < limit) {
          dr.isValid = false;
          dr.invalidReason = b.type === 'city'
            ? 'Suelta dentro de la Ciudad Central para entregar recursos o rodéala.'
            : 'La carretera no puede atravesar otros edificios.';
          return;
        }
      }
    }

    // 4. Saldo suficiente
    if (dr.cost > state.players[state.currentPlayer].money) {
      dr.isValid = false;
      dr.invalidReason = `Saldo insuficiente (Coste vía: ${dr.cost}).`;
      return;
    }

    dr.isValid = true;
    dr.invalidReason = '';
  }

  function recalculateNetwork(state) {
    const activeIn = new Map();
    const activeOut = new Map();
    for (const b of state.buildings) {
      activeIn.set(b.id, []);
      activeOut.set(b.id, []);
      b.reachesCity = false;
      b.deliversDirectlyToCity = false;
    }

    for (const r of state.roads) {
      r.isActive = isRoadActive(state, r);
      r.deliversToCity = false;
      r.length = polylineLength(r.points);
      if (r.isActive) {
        activeOut.get(r.fromId).push(r.toId);
        activeIn.get(r.toId).push(r.fromId);
      }
    }

    // Evaluación recursiva del valor producido en cada nodo
    const memo = new Map();
    const visiting = new Set();

    function evaluate(bId) {
      if (memo.has(bId)) return memo.get(bId);
      if (visiting.has(bId)) return 0;
      visiting.add(bId);

      const b = getBuildingById(state, bId);
      if (!b) return 0;

      const inputs = activeIn.get(bId).map((inId) => evaluate(inId));
      let output = 0;
      let formula = '';

      if (b.type === 'city') {
        output = inputs.reduce((acc, v) => acc + v, 0);
        formula = `Tesorería`;
      } else if (b.type === 'mine') {
        output = b.prime;
        formula = `${b.prime}`;
      } else if (b.type === 'square') {
        if (inputs.length >= 1 && inputs[0] > 0) {
          output = Math.min(1e12, inputs[0] * inputs[0]);
          formula = `${C.formatNumber(inputs[0])}² = ${C.formatNumber(output)}`;
        } else {
          output = 0;
          formula = 'x² (sin entrada)';
        }
      } else if (b.type === 'cube') {
        if (inputs.length >= 1 && inputs[0] > 0) {
          output = Math.min(1e12, inputs[0] * inputs[0] * inputs[0]);
          formula = `${C.formatNumber(inputs[0])}³ = ${C.formatNumber(output)}`;
        } else {
          output = 0;
          formula = 'x³ (sin entrada)';
        }
      } else if (b.type === 'multiply') {
        const valid = inputs.filter((v) => v > 0);
        if (valid.length >= 2) {
          output = valid.reduce((acc, v) => Math.min(1e12, acc * v), 1);
          const expr = valid.slice(0, 3).map((v) => C.formatNumber(v)).join('×') + (valid.length > 3 ? '…' : '');
          formula = `${expr} = ${C.formatNumber(output)}`;
        } else if (valid.length === 1) {
          output = valid[0];
          formula = `${C.formatNumber(valid[0])}×? = ${C.formatNumber(output)}`;
        } else {
          output = 0;
          formula = 'A×B (sin entrada)';
        }
      }

      b.output = output;
      b.formula = formula;
      visiting.delete(bId);
      memo.set(bId, output);
      return output;
    }

    for (const b of state.buildings) {
      evaluate(b.id);
    }

    // BFS inverso desde la Ciudad Central para saber qué cadenas realmente llegan y cobran
    const city = getCity(state);
    if (city) {
      city.reachesCity = true;
      const q = [city.id];
      const seen = new Set([city.id]);
      while (q.length > 0) {
        const curr = q.shift();
        for (const inId of activeIn.get(curr) || []) {
          if (!seen.has(inId)) {
            seen.add(inId);
            const nb = getBuildingById(state, inId);
            if (nb) nb.reachesCity = true;
            q.push(inId);
          }
        }
      }
    }

    // Marcar carreteras que forman parte de una cadena conectada a la Ciudad Central
    for (const r of state.roads) {
      if (!r.isActive) continue;
      const toB = getBuildingById(state, r.toId);
      const fromB = getBuildingById(state, r.fromId);
      if (toB && toB.reachesCity && fromB && fromB.output > 0) {
        r.deliversToCity = true;
      }
    }

    // Calcular ingresos cada 5s por jugador: SOLO lo que entra a la Ciudad Central
    state.players[1].income = 0;
    state.players[2].income = 0;
    if (city) {
      for (const r of state.roads) {
        if (r.isActive && r.toId === city.id) {
          const fromB = getBuildingById(state, r.fromId);
          if (fromB && (fromB.owner === 1 || fromB.owner === 2) && fromB.output > 0) {
            fromB.deliversDirectlyToCity = true;
            state.players[fromB.owner].income += fromB.output;
          }
        }
      }
    }
  }

  root.PrimoNetwork = {
    dist,
    distToSegment,
    segmentsIntersect,
    polylineLength,
    samplePolyline,
    getBuildingById,
    getCity,
    getDepositAt,
    getBuildingAt,
    isRoadActive,
    hasActiveOutgoingRoad,
    canDemolishRoad,
    getRoadAt,
    wouldCreateCycle,
    canPlaceFactoryAt,
    validateDrawingRoad,
    recalculateNetwork
  };
})(typeof window !== 'undefined' ? window : globalThis);
