/**
 * mazmorra_tactica/js/geometry.js
 * ============================================================================
 * GEOMETRÍA TÁCTICA EN TABLERO DE CASILLAS CUADRADAS
 * ============================================================================
 * - Alcance de movimiento (BFS/Dijkstra con terreno difícil, tamaño 1x1 y 2x2)
 * - Línea de Visión (LdV) esquina-a-esquina con bloqueo total y Cobertura +2 CA
 * - Iluminación de salas, antorchas y conjuro Luz (radio 4 cas.)
 * - Flanqueo, adyacencia y Ataque de Oportunidad
 * - Áreas de conjuros (Cono 3 cas., Área 3x3, Línea 8 cas., Aura 2 cas.)
 */
(function (root) {
  'use strict';

  const COVER_FURNITURE = new Set(['mesa', 'altar', 'columna']);
  const BLOCK_MOVE_FURNITURE = new Set(['mesa', 'altar', 'columna', 'brasero']);

  function keyOf(x, y) {
    return `${x},${y}`;
  }

  function inBounds(screen, x, y) {
    return x >= 0 && y >= 0 && x < screen.ancho && y < screen.alto;
  }

  function entitySize(ent) {
    return (ent && ent.tamano) ? ent.tamano : 1;
  }

  function entityCells(ent) {
    const s = entitySize(ent);
    const out = [];
    for (let dy = 0; dy < s; dy++) {
      for (let dx = 0; dx < s; dx++) {
        out.push({ x: ent.x + dx, y: ent.y + dy });
      }
    }
    return out;
  }

  function tileDist(x1, y1, x2, y2, allowDiag) {
    const dx = Math.abs(x1 - x2);
    const dy = Math.abs(y1 - y2);
    return allowDiag ? Math.max(dx, dy) : (dx + dy);
  }

  /**
   * Distancia mínima entre dos entidades (soporta entidades 2x2 como el Ogro).
   * Para alcances de ataque/conjuro usamos distancia Chebyshev (estándar D&D en casillas).
   */
  function entityDist(a, b, chebyshev) {
    const cellsA = entityCells(a);
    const cellsB = entityCells(b);
    let best = Infinity;
    for (const ca of cellsA) {
      for (const cb of cellsB) {
        const d = tileDist(ca.x, ca.y, cb.x, cb.y, chebyshev !== false);
        if (d < best) best = d;
      }
    }
    return best;
  }

  function entityToTileDist(ent, tx, ty, chebyshev) {
    let best = Infinity;
    for (const c of entityCells(ent)) {
      const d = tileDist(c.x, c.y, tx, ty, chebyshev !== false);
      if (d < best) best = d;
    }
    return best;
  }

  function isAdjacent(a, b) {
    return entityDist(a, b, true) <= 1;
  }

  function getDoorAt(state, x, y) {
    return state.puertas.find((p) => p.x === x && p.y === y) || null;
  }

  function getFurnitureAt(state, x, y) {
    return state.muebles.find((m) => m.x === x && m.y === y) || null;
  }

  function getTrapAt(state, x, y) {
    return state.trampas.find((t) => !t.desactivada && t.x === x && t.y === y) || null;
  }

  function getRoomAt(state, x, y) {
    for (const s of state.salas) {
      const [x1, y1, x2, y2] = s.bounds;
      if (x >= x1 && x <= x2 && y >= y1 && y <= y2) return s;
    }
    return null;
  }

  function isTileRevealed(state, x, y) {
    const door = getDoorAt(state, x, y);
    if (door) {
      const rA = state.salas.find((s) => s.id === door.salaA);
      const rB = state.salas.find((s) => s.id === door.salaB);
      return Boolean((rA && rA.revelada) || (rB && rB.revelada));
    }
    const ch = state.screen.mapa[y]?.[x];
    if (ch === '#') {
      // Un muro se muestra si alguna de las 8 casillas vecinas es de sala revelada
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const r = getRoomAt(state, x + dx, y + dy);
          if (r && r.revelada) return true;
        }
      }
      return false;
    }
    const r = getRoomAt(state, x, y);
    return r ? Boolean(r.revelada) : true;
  }

  function isSolidWall(state, x, y) {
    if (!inBounds(state.screen, x, y)) return true;
    const ch = state.screen.mapa[y][x];
    if (ch === '#') return true;
    const door = getDoorAt(state, x, y);
    if (door && !door.abierta) return true;
    return false;
  }

  function isPassableForEntity(state, ent, tx, ty, opts) {
    const size = entitySize(ent);
    const isHero = ent.bando === 'heroe';
    const allowPassAllies = !(opts && opts.mustBeEmpty);
    const ignoreEntityId = ent.id;

    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const cx = tx + dx;
        const cy = ty + dy;
        if (!inBounds(state.screen, cx, cy)) return false;
        const ch = state.screen.mapa[cy][cx];
        if (ch === '#') return false;

        const door = getDoorAt(state, cx, cy);
        if (door) {
          if (!door.abierta) {
            // Los enemigos pueden abrir puertas normales (no cerradas/secretas) gastando +2 mov
            if (!isHero && opts && opts.enemyCanOpenNormalDoors && door.tipo === 'normal') {
              // permitido con coste extra
            } else {
              return false;
            }
          }
        }

        const furn = getFurnitureAt(state, cx, cy);
        if (furn && BLOCK_MOVE_FURNITURE.has(furn.tipo)) return false;

        // Ocupación por otras entidades vivas
        const occ = getEntityAt(state, cx, cy);
        if (occ && occ.id !== ignoreEntityId) {
          if (opts && opts.mustBeEmpty) return false;
          if (!allowPassAllies || occ.bando !== ent.bando) return false;
        }
      }
    }
    return true;
  }

  function getEntityAt(state, x, y) {
    for (const h of state.heroes) {
      if (h.pg <= 0 && !h.estabilizado && h.muerto) continue;
      if (h.x === x && h.y === y) return h;
    }
    for (const e of state.enemigos) {
      if (!e.vivo || !e.revelado) continue;
      const s = entitySize(e);
      if (x >= e.x && x < e.x + s && y >= e.y && y < e.y + s) return e;
    }
    return null;
  }

  function isDifficultTerrain(state, x, y) {
    // Telaraña (C) u otras zonas activas
    for (const z of (state.zonas || [])) {
      if (z.tipo === 'telarana' && z.celdas.some((c) => c.x === x && c.y === y)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Calcula todas las casillas alcanzables por `ent` con Dijkstra hasta `maxSteps`.
   * Devuelve:
   *   - dist: Map("x,y" -> coste)
   *   - parent: Map("x,y" -> "px,py")
   *   - reachable: Array<{ x, y, cost }> (solo casillas donde PUEDE detenerse)
   */
  function computeMovementMap(state, ent, maxSteps, opts) {
    const allowDiag = Boolean(opts && opts.allowDiag);
    const dirs = allowDiag
      ? [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
      : [[1,0],[-1,0],[0,1],[0,-1]];

    const startKey = keyOf(ent.x, ent.y);
    const dist = new Map([[startKey, 0]]);
    const parent = new Map();
    const pq = [{ x: ent.x, y: ent.y, cost: 0 }];

    while (pq.length > 0) {
      pq.sort((a, b) => a.cost - b.cost);
      const cur = pq.shift();
      const ck = keyOf(cur.x, cur.y);
      if (cur.cost > (dist.get(ck) ?? Infinity)) continue;

      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        // Evitar cruzar esquinas de muro en diagonal
        if (dx !== 0 && dy !== 0) {
          if (isSolidWall(state, cur.x + dx, cur.y) || isSolidWall(state, cur.x, cur.y + dy)) {
            continue;
          }
        }
        if (!isPassableForEntity(state, ent, nx, ny, {
          mustBeEmpty: false,
          enemyCanOpenNormalDoors: Boolean(opts && opts.enemyCanOpenNormalDoors)
        })) continue;

        // No revelar / caminar dentro de salas no reveladas
        if (ent.bando === 'heroe' && !isTileRevealed(state, nx, ny)) continue;

        let stepCost = 1;
        if (isDifficultTerrain(state, nx, ny)) stepCost += 1;

        // Si un enemigo abre puerta normal cerrada cuesta 2 casillas extra (pág. 5)
        const door = getDoorAt(state, nx, ny);
        if (door && !door.abierta && ent.bando === 'enemigo') {
          stepCost += 2;
        }

        // Espíritus Guardianes (aura 2 cas. reduce velocidad enemiga a la mitad → coste doble)
        if (ent.bando === 'enemigo' && isInsideSpiritGuardians(state, nx, ny)) {
          stepCost += 1;
        }

        const nextCost = cur.cost + stepCost;
        if (nextCost > maxSteps) continue;

        const nk = keyOf(nx, ny);
        if (nextCost < (dist.get(nk) ?? Infinity)) {
          dist.set(nk, nextCost);
          parent.set(nk, ck);
          pq.push({ x: nx, y: ny, cost: nextCost });
        }
      }
    }

    const reachable = [];
    for (const [k, cost] of dist.entries()) {
      if (k === startKey) continue;
      const [x, y] = k.split(',').map(Number);
      // Solo se puede terminar el movimiento si la casilla destino está vacía
      if (isPassableForEntity(state, ent, x, y, {
        mustBeEmpty: true,
        enemyCanOpenNormalDoors: Boolean(opts && opts.enemyCanOpenNormalDoors)
      })) {
        reachable.push({ x, y, cost });
      }
    }

    function getPath(tx, ty) {
      const targetKey = keyOf(tx, ty);
      if (!dist.has(targetKey)) return null;
      const path = [];
      let cur = targetKey;
      while (cur && cur !== startKey) {
        const [x, y] = cur.split(',').map(Number);
        path.push({ x, y });
        cur = parent.get(cur);
      }
      path.reverse();
      return path;
    }

    return { dist, parent, reachable, getPath };
  }

  function isInsideSpiritGuardians(state, x, y) {
    return state.heroes.some((h) => {
      if (h.pg <= 0) return false;
      const st = (h.estados || []).find((e) => e.id === 'espiritus_guardianes');
      if (!st) return false;
      return tileDist(h.x, h.y, x, y, true) <= (st.radio || 2);
    });
  }

  // ==========================================================================
  // LÍNEA DE VISIÓN (LdV) ESQUINA A ESQUINA (Págs. 5–6)
  // ==========================================================================
  function segmentIntersectsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const checks = [
      [-dx, x1 - rx],
      [dx, (rx + rw) - x1],
      [-dy, y1 - ry],
      [dy, (ry + rh) - y1]
    ];
    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-9) {
        if (q < 0) return false;
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) return false;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return false;
          if (r < t1) t1 = r;
        }
      }
    }
    return t0 < t1 - 1e-6;
  }

  function evaluateRay(state, x1, y1, x2, y2, fromTile, toTile, attackerSide) {
    const minX = Math.max(0, Math.floor(Math.min(x1, x2)) - 1);
    const maxX = Math.min(state.screen.ancho - 1, Math.ceil(Math.max(x1, x2)) + 1);
    const minY = Math.max(0, Math.floor(Math.min(y1, y2)) - 1);
    const maxY = Math.min(state.screen.alto - 1, Math.ceil(Math.max(y1, y2)) + 1);

    let hasCover = false;

    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        if ((cx === fromTile.x && cy === fromTile.y) || (cx === toTile.x && cy === toTile.y)) {
          continue;
        }

        // Bloqueo total: pared sólida o puerta cerrada (con pequeña tolerancia interior para rozar esquina = cobertura)
        if (isSolidWall(state, cx, cy)) {
          if (segmentIntersectsRect(x1, y1, x2, y2, cx + 0.04, cy + 0.04, 0.92, 0.92)) {
            return { blocked: true, cover: false };
          }
          if (segmentIntersectsRect(x1, y1, x2, y2, cx - 0.01, cy - 0.01, 1.02, 1.02)) {
            hasCover = true;
          }
          continue;
        }

        // Cobertura por mueble (mesa, altar, columna)
        const furn = getFurnitureAt(state, cx, cy);
        if (furn && COVER_FURNITURE.has(furn.tipo)) {
          if (segmentIntersectsRect(x1, y1, x2, y2, cx + 0.14, cy + 0.14, 0.72, 0.72)) {
            hasCover = true;
          }
        }

        // Cobertura por casilla ocupada por un enemigo (los aliados NO bloquean ni dan cobertura, pág. 6)
        const occ = getEntityAt(state, cx, cy);
        if (occ && occ.bando !== attackerSide) {
          if (segmentIntersectsRect(x1, y1, x2, y2, cx + 0.18, cy + 0.18, 0.64, 0.64)) {
            hasCover = true;
          }
        }
      }
    }

    return { blocked: false, cover: hasCover };
  }

  /**
   * Comprueba Línea de Visión entre la casilla (fx,fy) y (tx,ty).
   * Traza desde las 4 esquinas (más el centro) de origen a las 4 esquinas (más el centro) de destino.
   */
  function computeTileLoS(state, fx, fy, tx, ty, attackerSide) {
    if (fx === tx && fy === ty) {
      return { visible: true, cover: false, ray: [fx + 0.5, fy + 0.5, tx + 0.5, ty + 0.5] };
    }
    const eps = 0.08;
    const fromPts = [
      [fx + 0.5, fy + 0.5],
      [fx + eps, fy + eps],
      [fx + 1 - eps, fy + eps],
      [fx + eps, fy + 1 - eps],
      [fx + 1 - eps, fy + 1 - eps]
    ];
    const toPts = [
      [tx + 0.5, ty + 0.5],
      [tx + eps, ty + eps],
      [tx + 1 - eps, ty + eps],
      [tx + eps, ty + 1 - eps],
      [tx + 1 - eps, ty + 1 - eps]
    ];

    // Comprobar rayo centro-centro primero (siempre más natural visualmente)
    const centerRes = evaluateRay(state, fx + 0.5, fy + 0.5, tx + 0.5, ty + 0.5, { x: fx, y: fy }, { x: tx, y: ty }, attackerSide || 'heroe');
    if (!centerRes.blocked && !centerRes.cover) {
      return { visible: true, cover: false, ray: [fx + 0.5, fy + 0.5, tx + 0.5, ty + 0.5] };
    }

    let bestCoverRay = !centerRes.blocked ? [fx + 0.5, fy + 0.5, tx + 0.5, ty + 0.5] : null;

    for (const [x1, y1] of fromPts) {
      for (const [x2, y2] of toPts) {
        const res = evaluateRay(state, x1, y1, x2, y2, { x: fx, y: fy }, { x: tx, y: ty }, attackerSide || 'heroe');
        if (!res.blocked) {
          if (!res.cover) {
            return { visible: true, cover: false, ray: [x1, y1, x2, y2] };
          }
          if (!bestCoverRay) {
            bestCoverRay = [x1, y1, x2, y2];
          }
        }
      }
    }

    if (bestCoverRay) {
      return { visible: true, cover: true, ray: bestCoverRay };
    }
    return { visible: false, cover: false, ray: [fx + 0.5, fy + 0.5, tx + 0.5, ty + 0.5] };
  }

  function computeEntityLoS(state, attacker, target) {
    let bestCover = null;
    for (const ca of entityCells(attacker)) {
      for (const ct of entityCells(target)) {
        const res = computeTileLoS(state, ca.x, ca.y, ct.x, ct.y, attacker.bando);
        if (res.visible && !res.cover) return res;
        if (res.visible && !bestCover) bestCover = res;
      }
    }
    if (bestCover) return bestCover;
    return {
      visible: false,
      cover: false,
      ray: [attacker.x + entitySize(attacker) / 2, attacker.y + entitySize(attacker) / 2,
            target.x + entitySize(target) / 2, target.y + entitySize(target) / 2]
    };
  }

  /**
   * Mapa completo de visibilidad desde el personaje activo para visualizar su
   * Línea de Visión sobre todo el tablero revelado.
   */
  function computeVisibilityMap(state, ent) {
    const map = new Map();
    if (!ent) return map;
    for (let y = 0; y < state.screen.alto; y++) {
      for (let x = 0; x < state.screen.ancho; x++) {
        if (!isTileRevealed(state, x, y)) continue;
        if (state.screen.mapa[y][x] === '#') continue;
        const door = getDoorAt(state, x, y);
        if (door && !door.abierta) continue;
        const res = computeTileLoS(state, ent.x, ent.y, x, y, ent.bando);
        map.set(keyOf(x, y), res);
      }
    }
    return map;
  }

  // ==========================================================================
  // ILUMINACIÓN Y OSCURIDAD (Pág. 6)
  // ==========================================================================
  function isTileLit(state, x, y) {
    const room = getRoomAt(state, x, y);
    if (room && room.iluminada) return true;

    const radio = (root.MazmorraData.getReglas().radioAntorcha) || 4;
    // Fuentes de luz fijas (braseros y antorchas de muro)
    for (const m of state.muebles) {
      if (m.tipo === 'brasero' || m.tipo === 'antorcha_muro') {
        if (tileDist(m.x, m.y, x, y, true) <= radio) return true;
      }
    }
    // Héroes con antorcha encendida o conjuro Luz
    for (const h of state.heroes) {
      if (h.pg <= 0) continue;
      const hasLight = (h.antorchaTurnos > 0) || (h.estados || []).some((e) => e.id === 'iluminado');
      if (hasLight && tileDist(h.x, h.y, x, y, true) <= radio) return true;
    }
    return false;
  }

  // ==========================================================================
  // FLANQUEO (Pág. 4)
  // ==========================================================================
  function isFlanking(state, attacker, target) {
    if (!root.MazmorraData.getReglas().flanqueoActivo) return false;
    if (attacker.bando !== 'heroe') return false;
    if (!isAdjacent(attacker, target)) return false;

    const ts = entitySize(target);
    const tcx = target.x + ts / 2;
    const tcy = target.y + ts / 2;
    const ax = attacker.x + 0.5 - tcx;
    const ay = attacker.y + 0.5 - tcy;
    const aLen = Math.hypot(ax, ay) || 1;

    for (const ally of state.heroes) {
      if (ally.id === attacker.id || ally.pg <= 0) continue;
      if (!isAdjacent(ally, target)) continue;
      const bx = ally.x + 0.5 - tcx;
      const by = ally.y + 0.5 - tcy;
      const bLen = Math.hypot(bx, by) || 1;
      const dot = (ax * bx + ay * by) / (aLen * bLen);
      if (dot <= -0.5) return true;
    }
    return false;
  }

  function hasAdjacentAllyToTarget(state, attacker, target) {
    return state.heroes.some((ally) =>
      ally.id !== attacker.id && ally.pg > 0 && isAdjacent(ally, target)
    );
  }

  // ==========================================================================
  // ÁREAS DE CONJUROS EN CASILLAS (Pág. 6)
  // ==========================================================================
  function computeSpellArea(state, areaType, caster, tx, ty) {
    const cells = [];
    const seen = new Set();
    function pushCell(x, y) {
      if (!inBounds(state.screen, x, y)) return;
      if (isSolidWall(state, x, y)) return;
      const k = keyOf(x, y);
      if (!seen.has(k)) {
        seen.add(k);
        cells.push({ x, y });
      }
    }

    if (areaType === '3x3') {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          pushCell(tx + dx, ty + dy);
        }
      }
      return cells;
    }

    if (areaType === 'aura_2') {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx === 0 && dy === 0) continue;
          if (Math.max(Math.abs(dx), Math.abs(dy)) <= 2) {
            pushCell(caster.x + dx, caster.y + dy);
          }
        }
      }
      return cells;
    }

    if (areaType === 'cono_3') {
      // Cono de 3 cas.: 1 casilla frente al lanzador, 2 en la siguiente fila, 3 en la última (pág. 6)
      const dx = tx - caster.x;
      const dy = ty - caster.y;
      let fx = 0, fy = 0;
      if (Math.abs(dx) >= Math.abs(dy)) fx = dx >= 0 ? 1 : -1;
      else fy = dy >= 0 ? 1 : -1;

      const px = -fy;
      const py = fx;
      // Fila 1 (1 casilla)
      pushCell(caster.x + fx, caster.y + fy);
      // Fila 2 (2 casillas)
      pushCell(caster.x + fx * 2, caster.y + fy * 2);
      pushCell(caster.x + fx * 2 + px, caster.y + fy * 2 + py);
      // Fila 3 (3 casillas)
      pushCell(caster.x + fx * 3 - px, caster.y + fy * 3 - py);
      pushCell(caster.x + fx * 3, caster.y + fy * 3);
      pushCell(caster.x + fx * 3 + px, caster.y + fy * 3 + py);
      return cells;
    }

    if (areaType === 'linea_8') {
      const dx = tx - caster.x;
      const dy = ty - caster.y;
      let sx = 0, sy = 0;
      if (Math.abs(dx) >= Math.abs(dy)) sx = dx >= 0 ? 1 : -1;
      else sy = dy >= 0 ? 1 : -1;
      for (let step = 1; step <= 8; step++) {
        const nx = caster.x + sx * step;
        const ny = caster.y + sy * step;
        if (!inBounds(state.screen, nx, ny) || isSolidWall(state, nx, ny)) break;
        pushCell(nx, ny);
      }
      return cells;
    }

    pushCell(tx, ty);
    return cells;
  }

  root.MazmorraGeo = {
    keyOf,
    inBounds,
    entitySize,
    entityCells,
    tileDist,
    entityDist,
    entityToTileDist,
    isAdjacent,
    getDoorAt,
    getFurnitureAt,
    getTrapAt,
    getRoomAt,
    isTileRevealed,
    isSolidWall,
    isPassableForEntity,
    getEntityAt,
    isDifficultTerrain,
    computeMovementMap,
    computeTileLoS,
    computeEntityLoS,
    computeVisibilityMap,
    isTileLit,
    isFlanking,
    hasAdjacentAllyToTarget,
    computeSpellArea
  };
})(typeof window !== 'undefined' ? window : globalThis);
