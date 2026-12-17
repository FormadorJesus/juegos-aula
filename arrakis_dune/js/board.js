/**
 * arrakis_dune/js/board.js
 * Generador topológico del tablero hexagonal estándar de 19 hexágonos (radio 2),
 * 54 vértices únicos, 72 aristas, 9 puertos costeros de la Cofradía,
 * colocación de fichas sin 6/8 adyacentes y cálculo exacto de Ruta más Larga.
 */
(function (root) {
  'use strict';

  const C = root.DuneConst;
  const SQRT3 = Math.sqrt(3);
  const HEX_UNIT = 100; // Coordenadas lógicas normalizadas (radio hex = 100)

  function axialToPixel(q, r) {
    return {
      x: HEX_UNIT * SQRT3 * (q + r / 2),
      y: HEX_UNIT * 1.5 * r
    };
  }

  function hexDistance(a, b) {
    const dq = a.q - b.q;
    const dr = a.r - b.r;
    return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
  }

  function generateBoard() {
    // 1. Generar los 19 hexágonos en coordenadas axiales (radio 2)
    const coords = [];
    for (let r = -2; r <= 2; r++) {
      for (let q = -2; q <= 2; q++) {
        if (Math.abs(q + r) <= 2) {
          coords.push({ q, r });
        }
      }
    }

    // 2. Barajar terrenos (4 especia, 4 agua, 3 plastiacero, 3 cristal, 4 destiltraje, 1 desierto)
    const terrainPool = [];
    Object.keys(C.TERRAINS).forEach((tKey) => {
      const t = C.TERRAINS[tKey];
      for (let i = 0; i < t.count; i++) terrainPool.push(tKey);
    });
    const shuffledTerrains = C.shuffle(terrainPool);

    const hexes = coords.map((c, idx) => {
      const pos = axialToPixel(c.q, c.r);
      const terrain = shuffledTerrains[idx];
      return {
        id: idx,
        q: c.q,
        r: c.r,
        x: pos.x,
        y: pos.y,
        terrain,
        resource: C.TERRAINS[terrain].resource,
        number: null,
        pips: 0,
        vertexIds: [],
        edgeIds: [],
        neighborHexIds: []
      };
    });

    // Adyacencia entre hexágonos
    for (let i = 0; i < hexes.length; i++) {
      for (let j = i + 1; j < hexes.length; j++) {
        if (hexDistance(hexes[i], hexes[j]) === 1) {
          hexes[i].neighborHexIds.push(j);
          hexes[j].neighborHexIds.push(i);
        }
      }
    }

    // 3. Asignar fichas numéricas garantizando que ningún 6 ni 8 sean adyacentes
    const nonDesertHexes = hexes.filter((h) => h.terrain !== 'desierto');
    let placedNumbers = null;
    for (let attempt = 0; attempt < 250; attempt++) {
      const tokens = C.shuffle(C.NUMBER_TOKENS);
      const numByHex = new Map();
      nonDesertHexes.forEach((h, i) => numByHex.set(h.id, tokens[i]));

      let valid = true;
      for (let i = 0; i < nonDesertHexes.length && valid; i++) {
        const h = nonDesertHexes[i];
        const n = numByHex.get(h.id);
        if (n === 6 || n === 8) {
          for (let k = 0; k < h.neighborHexIds.length; k++) {
            const nbNum = numByHex.get(h.neighborHexIds[k]);
            if (nbNum === 6 || nbNum === 8) {
              valid = false;
              break;
            }
          }
        }
      }
      if (valid) {
        placedNumbers = numByHex;
        break;
      }
    }
    if (!placedNumbers) {
      // Respaldo garantizado
      const tokens = C.NUMBER_TOKENS.slice();
      placedNumbers = new Map();
      nonDesertHexes.forEach((h, i) => placedNumbers.set(h.id, tokens[i]));
    }
    nonDesertHexes.forEach((h) => {
      const num = placedNumbers.get(h.id);
      h.number = num;
      h.pips = C.DICE_PIPS[num] || 0;
    });

    // 4. Construir grafo de 54 vértices y 72 aristas deduplicados
    const vertices = [];
    const vertexMap = new Map();
    const edges = [];
    const edgeMap = new Map();

    function getOrCreateVertex(x, y) {
      const kx = Math.round(x * 2);
      const ky = Math.round(y * 2);
      const key = `${kx},${ky}`;
      if (vertexMap.has(key)) return vertexMap.get(key);
      const v = {
        id: vertices.length,
        x,
        y,
        hexIds: [],
        neighborVertexIds: [],
        edgeIds: [],
        building: null, // { owner: playerId, type: 'sietch' | 'ciudadela' }
        port: null
      };
      vertices.push(v);
      vertexMap.set(key, v);
      return v;
    }

    function getOrCreateEdge(vA, vB, hexId) {
      const lo = Math.min(vA.id, vB.id);
      const hi = Math.max(vA.id, vB.id);
      const key = `${lo}_${hi}`;
      let e = edgeMap.get(key);
      if (!e) {
        e = {
          id: edges.length,
          v1: lo,
          v2: hi,
          mx: (vertices[lo].x + vertices[hi].x) / 2,
          my: (vertices[lo].y + vertices[hi].y) / 2,
          hexIds: [],
          owner: null // playerId de la Ruta de Caravana
        };
        edges.push(e);
        edgeMap.set(key, e);

        vertices[lo].edgeIds.push(e.id);
        vertices[hi].edgeIds.push(e.id);
        if (!vertices[lo].neighborVertexIds.includes(hi)) vertices[lo].neighborVertexIds.push(hi);
        if (!vertices[hi].neighborVertexIds.includes(lo)) vertices[hi].neighborVertexIds.push(lo);
      }
      if (!e.hexIds.includes(hexId)) e.hexIds.push(hexId);
      return e;
    }

    hexes.forEach((h) => {
      const hVerts = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        const vx = h.x + Math.cos(angle) * HEX_UNIT;
        const vy = h.y + Math.sin(angle) * HEX_UNIT;
        const v = getOrCreateVertex(vx, vy);
        if (!v.hexIds.includes(h.id)) v.hexIds.push(h.id);
        hVerts.push(v);
        h.vertexIds.push(v.id);
      }
      for (let i = 0; i < 6; i++) {
        const vA = hVerts[i];
        const vB = hVerts[(i + 1) % 6];
        const e = getOrCreateEdge(vA, vB, h.id);
        h.edgeIds.push(e.id);
      }
    });

    // 5. Colocar 9 Puertos de la Cofradía repartidos en las 30 aristas costeras
    const coastalEdges = edges
      .filter((e) => e.hexIds.length === 1)
      .sort((a, b) => Math.atan2(a.my, a.mx) - Math.atan2(b.my, b.mx));

    const portIndices = [0, 3, 6, 10, 13, 16, 20, 23, 26];
    const portDefs = C.shuffle(C.PORT_DEFINITIONS);
    const ports = [];

    portIndices.forEach((cIdx, pIdx) => {
      const e = coastalEdges[cIdx % coastalEdges.length];
      const def = portDefs[pIdx];
      const hostHex = hexes[e.hexIds[0]];
      // Vector normal saliente desde el centro del hexágono costero hacia el mar de arena
      let nx = e.mx - hostHex.x;
      let ny = e.my - hostHex.y;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;

      const port = {
        id: pIdx,
        edgeId: e.id,
        v1: e.v1,
        v2: e.v2,
        type: def.type,
        resource: def.resource,
        label: def.label,
        x: e.mx + nx * 62,
        y: e.my + ny * 62,
        nx,
        ny
      };
      ports.push(port);
      vertices[e.v1].port = port;
      vertices[e.v2].port = port;
    });

    // 6. Posición inicial de Shai-Hulud en el Desierto Profundo
    const desertHex = hexes.find((h) => h.terrain === 'desierto') || hexes[0];

    return {
      hexes,
      vertices,
      edges,
      ports,
      wormHexId: desertHex.id,
      unit: HEX_UNIT
    };
  }

  /**
   * Calcula la longitud exacta de la ruta continua más larga de un jugador (DFS sobre aristas).
   * Los edificios de Casas rivales en un vértice intermedio cortan la continuidad de la ruta.
   */
  function computeLongestRoad(board, playerId) {
    const playerEdges = board.edges.filter((e) => e.owner === playerId);
    if (playerEdges.length === 0) return 0;

    // Adyacencia solo con las aristas del jugador
    const adj = new Map();
    playerEdges.forEach((e) => {
      if (!adj.has(e.v1)) adj.set(e.v1, []);
      if (!adj.has(e.v2)) adj.set(e.v2, []);
      adj.get(e.v1).push({ edgeId: e.id, to: e.v2 });
      adj.get(e.v2).push({ edgeId: e.id, to: e.v1 });
    });

    let best = 0;
    const usedEdges = new Set();

    function dfs(vertexId, length) {
      if (length > best) best = length;
      const neighbors = adj.get(vertexId);
      if (!neighbors) return;

      // Si este vértice intermedio (length > 0) tiene un edificio enemigo, no se puede atravesar
      const vObj = board.vertices[vertexId];
      if (length > 0 && vObj.building && vObj.building.owner !== playerId) {
        return;
      }

      for (let i = 0; i < neighbors.length; i++) {
        const step = neighbors[i];
        if (usedEdges.has(step.edgeId)) continue;
        usedEdges.add(step.edgeId);
        dfs(step.to, length + 1);
        usedEdges.delete(step.edgeId);
      }
    }

    adj.forEach((_, startVertexId) => {
      dfs(startVertexId, 0);
    });

    return best;
  }

  root.DuneBoard = {
    generateBoard,
    computeLongestRoad,
    HEX_UNIT
  };
})(typeof window !== 'undefined' ? window : globalThis);
