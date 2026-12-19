/**
 * arrakis_dune/js/renderer.js
 * ============================================================================
 * RENDERIZADOR CINEMATOGRÁFICO ESTILO DUNE 2000 (CANVAS HTML5 HD)
 * ============================================================================
 * Dibuja el tablero hexagonal de Arrakis usando assets pre-renderizados estilo
 * Westwood Studios Dune 2000:
 *  - Mar de arena infinito texturizado + viñeta solar y tormentas de especia
 *  - 6 biomas cinematográficos de Arrakis con biselado 3D y reflejos animados
 *  - 9 Espaciopuertos de la Cofradía con balizas ámbar y mini-iconos de recurso
 *  - Rutas blindadas, Sietches y Ciudadelas de Arrakeen con peanas de Casa
 *  - Shai-Hulud colosal emergiendo con halo incandescente y arena en remolino
 *  - Ornitóptero patrullando el cielo con sombra proyectada sobre las dunas
 */
(function (root) {
  'use strict';

  const C = root.DuneConst;

  // Cargador global de assets cinematográficos de Dune 2000
  const ASSETS = {};
  const ASSET_MANIFEST = {
    'biome:especia':      './assets/biomes/especia.jpg',
    'biome:agua':         './assets/biomes/agua.jpg',
    'biome:plastiacero':  './assets/biomes/plastiacero.jpg',
    'biome:cristal':      './assets/biomes/cristal.jpg',
    'biome:destiltraje':  './assets/biomes/destiltraje.jpg',
    'biome:desierto':     './assets/biomes/desierto.jpg',
    'biome:sea_sand':     './assets/biomes/sea_sand.jpg',
    'biome:starport':     './assets/biomes/starport.jpg',
    'sprite:shai_hulud':  './assets/sprites/shai_hulud.png',
    'sprite:sietch':      './assets/sprites/sietch.png',
    'sprite:ciudadela':   './assets/sprites/ciudadela.png',
    'sprite:ornitoptero': './assets/sprites/ornitoptero.png',
    'house:atreides':     './assets/houses/atreides.jpg',
    'house:harkonnen':    './assets/houses/harkonnen.jpg',
    'house:fremen':       './assets/houses/fremen.jpg',
    'house:corrino':      './assets/houses/corrino.jpg',
    'card:especia':       './assets/cards/especia.jpg',
    'card:agua':          './assets/cards/agua.jpg',
    'card:plastiacero':   './assets/cards/plastiacero.jpg',
    'card:cristal':       './assets/cards/cristal.jpg',
    'card:destiltraje':   './assets/cards/destiltraje.jpg',
    'card:intriga':       './assets/cards/intriga.jpg'
  };

  Object.entries(ASSET_MANIFEST).forEach(([key, src]) => {
    const img = new Image();
    img.src = src;
    ASSETS[key] = img;
  });

  function getImg(key) {
    const img = ASSETS[key];
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  class DuneRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = 800;
      this.height = 680;
      this.scale = 1;
      this.offsetX = 400;
      this.offsetY = 340;
      this.hoverTarget = null;
      this.floatingTexts = [];
      this.highlightNumber = null;
      this.highlightUntil = 0;
      this.seaPattern = null;

      this.dustParticles = [];
      for (let i = 0; i < 56; i++) {
        this.dustParticles.push({
          x: Math.random(),
          y: Math.random(),
          speed: 0.015 + Math.random() * 0.03,
          size: Math.random() < 0.3 ? 3 : 2,
          bright: Math.random() < 0.45
        });
      }
      this.resize();
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      this.width = Math.max(320, Math.floor(rect.width));
      this.height = Math.max(320, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;

      const boardSpanX = 1060;
      const boardSpanY = 1045;
      this.scale = Math.min(this.width / boardSpanX, this.height / boardSpanY);
      this.offsetX = this.width / 2;
      this.offsetY = this.height / 2;
    }

    worldToScreen(wx, wy) {
      return {
        x: this.offsetX + wx * this.scale,
        y: this.offsetY + wy * this.scale
      };
    }

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.offsetX) / this.scale,
        y: (sy - this.offsetY) / this.scale
      };
    }

    triggerProductionPopups(board, events, rolledNumber) {
      const now = performance.now();
      this.highlightNumber = rolledNumber || null;
      this.highlightUntil = now + 2000;
      if (!events || events.length === 0) return;

      const countByVertex = new Map();
      events.forEach((ev, idx) => {
        const v = board.vertices[ev.vertexId];
        const res = C.RESOURCES[ev.resource];
        if (!v || !res) return;
        const slot = countByVertex.get(ev.vertexId) || 0;
        countByVertex.set(ev.vertexId, slot + 1);
        const dx = (slot === 0 ? 0 : (slot % 2 === 1 ? -28 : 28));
        const dy = -26 - slot * 22;
        this.floatingTexts.push({
          x: v.x + dx,
          y: v.y + dy,
          text: `+${ev.amount} ${res.short}`,
          color: res.border,
          born: now + idx * 80,
          dur: 1650
        });
      });
    }

    hitTest(clientX, clientY, board, interactive) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const w = this.screenToWorld(sx, sy);

      if (interactive && interactive.vertices && interactive.vertices.length > 0) {
        let bestId = null;
        let bestD = 36;
        interactive.vertices.forEach((vid) => {
          const v = board.vertices[vid];
          const d = Math.hypot(w.x - v.x, w.y - v.y);
          if (d < bestD) { bestD = d; bestId = vid; }
        });
        if (bestId !== null) return { kind: 'vertex', id: bestId };
      }

      if (interactive && interactive.edges && interactive.edges.length > 0) {
        let bestId = null;
        let bestD = 32;
        interactive.edges.forEach((eid) => {
          const e = board.edges[eid];
          const d = Math.hypot(w.x - e.mx, w.y - e.my);
          if (d < bestD) { bestD = d; bestId = eid; }
        });
        if (bestId !== null) return { kind: 'edge', id: bestId };
      }

      if (interactive && interactive.hexes && interactive.hexes.length > 0) {
        let bestId = null;
        let bestD = 88;
        interactive.hexes.forEach((hid) => {
          const h = board.hexes[hid];
          const d = Math.hypot(w.x - h.x, w.y - h.y);
          if (d < bestD) { bestD = d; bestId = hid; }
        });
        if (bestId !== null) return { kind: 'hex', id: bestId };
      }

      return null;
    }

    draw(engine, interactive, nowMs) {
      const ctx = this.ctx;
      const t = (nowMs || performance.now()) / 1000;
      const board = engine.board;
      if (!board) return;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.imageSmoothingEnabled = true;

      // 1. Mar de Arena Profundo cinematográfico de Arrakis
      this._drawDesertSeaBackground(ctx, t);

      ctx.save();
      ctx.translate(this.offsetX, this.offsetY);
      ctx.scale(this.scale, this.scale);

      // 2. Sombra monumental bajo la meseta de Arrakis
      this._drawIslandHalo(ctx, board);

      // 3. Espaciopuertos de la Cofradía
      board.ports.forEach((port) => this._drawPort(ctx, board, port, t));

      // 4. Los 19 Hexágonos cinematográficos de Dune 2000
      const pulseActive = nowMs < this.highlightUntil;
      board.hexes.forEach((hex) => {
        const isHit = pulseActive && hex.number === this.highlightNumber && hex.id !== board.wormHexId;
        const isWormTarget = interactive && interactive.hexes && interactive.hexes.includes(hex.id);
        this._drawHex(ctx, hex, t, isHit, isWormTarget);
      });

      // 5. Rutas comerciales blindadas
      this._drawEdges(ctx, engine, interactive, t);

      // 6. Sietches y Ciudadelas (ordenados por Y para profundidad 3/4)
      this._drawVertices(ctx, engine, interactive, t);

      // 7. Shai-Hulud colosal sobre su hexágono actual
      const wormHex = board.hexes[board.wormHexId];
      if (wormHex) {
        this._drawSandworm(ctx, wormHex.x, wormHex.y, t);
      }

      // 8. Ornitóptero patrullando el cielo con sombra proyectada sobre las dunas
      this._drawAmbientOrnithopter(ctx, t);

      // 9. Popups flotantes de recolección
      this._drawFloatingTexts(ctx, nowMs);

      ctx.restore();

      // 10. Partículas de especia arrastradas por el viento + viñeta solar
      this._drawSpiceDust(ctx, t);
      this._drawSunVignette(ctx);

      ctx.restore();
    }

    _drawDesertSeaBackground(ctx, t) {
      const w = this.width;
      const h = this.height;
      const sandImg = getImg('biome:sea_sand');
      if (sandImg) {
        if (!this.seaPattern) {
          this.seaPattern = ctx.createPattern(sandImg, 'repeat');
        }
        if (this.seaPattern) {
          ctx.save();
          ctx.fillStyle = this.seaPattern;
          ctx.fillRect(0, 0, w, h);
          // Oscurecer ligeramente el mar exterior para dar máximo protagonismo a los 19 hexágonos
          ctx.fillStyle = 'rgba(18, 9, 4, 0.62)';
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
      } else {
        const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        grad.addColorStop(0, '#3a2210');
        grad.addColorStop(0.55, '#201208');
        grad.addColorStop(1, '#0d0704');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Brisa de polvo solar cruzando el desierto profundo
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 178, 86, 0.06)';
      ctx.lineWidth = 3;
      for (let row = 0; row < 10; row++) {
        const baseY = (row + 0.5) * (h / 10);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 36) {
          const wy = baseY + Math.sin(x * 0.01 + row * 1.4 + t * 0.35) * 6;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSunVignette(ctx) {
      const w = this.width;
      const h = this.height;
      // Calidez solar de Canopus arriba a la izquierda
      const sun = ctx.createRadialGradient(w * 0.14, h * 0.1, 10, w * 0.14, h * 0.1, Math.max(w, h) * 0.65);
      sun.addColorStop(0, 'rgba(255, 188, 86, 0.10)');
      sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);

      // Viñeta cinematográfica en los bordes
      const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.74);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(9, 4, 2, 0.64)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    _drawIslandHalo(ctx, board) {
      ctx.save();
      // Base de piedra arenisca oscura elevada 3D bajo toda la isla
      ctx.fillStyle = 'rgba(8, 3, 1, 0.68)';
      board.hexes.forEach((h) => {
        this._hexPath(ctx, h.x + 8, h.y + 15, board.unit + 6);
        ctx.fill();
      });
      // Ribete exterior metálico bronce
      ctx.fillStyle = '#3b2413';
      board.hexes.forEach((h) => {
        this._hexPath(ctx, h.x, h.y + 4, board.unit + 4);
        ctx.fill();
      });
      ctx.restore();
    }

    _hexPath(ctx, cx, cy, r) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    _drawHex(ctx, hex, t, isHit, isWormTarget) {
      const r = 98.5;
      const ter = C.TERRAINS[hex.terrain];

      ctx.save();
      this._hexPath(ctx, hex.x, hex.y, r);
      ctx.fillStyle = ter.dark;
      ctx.fill();
      ctx.clip();

      // Textura cinematográfica Dune 2000 del bioma
      const bImg = getImg(`biome:${hex.terrain}`);
      if (bImg) {
        // Espejado sutil por hex.id para evitar repetición visual
        ctx.save();
        ctx.translate(hex.x, hex.y);
        if (hex.id % 2 === 1) ctx.scale(-1, 1);
        ctx.drawImage(bImg, -104, -104, 208, 208);
        ctx.restore();
      } else {
        ctx.fillStyle = ter.base;
        ctx.fillRect(hex.x - 102, hex.y - 102, 204, 204);
      }

      // Brillos animados de especia Melange o reflejos en el agua
      if (hex.terrain === 'especia') {
        for (let i = 0; i < 10; i++) {
          const ang = hex.id * 1.9 + i * 2.2;
          const px = hex.x + Math.cos(ang) * (26 + (i % 4) * 14);
          const py = hex.y + Math.sin(ang) * (22 + (i % 3) * 18);
          const tw = 0.25 + 0.65 * Math.abs(Math.sin(t * 3.2 + i + hex.id));
          ctx.fillStyle = `rgba(255, 226, 130, ${tw})`;
          ctx.fillRect(px, py, 3.5, 3.5);
        }
      } else if (hex.terrain === 'agua') {
        const gl = 0.14 + 0.12 * Math.sin(t * 2.6 + hex.id);
        const g = ctx.createRadialGradient(hex.x, hex.y + 8, 4, hex.x, hex.y + 8, 56);
        g.addColorStop(0, `rgba(56, 189, 248, ${gl})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(hex.x - 100, hex.y - 100, 200, 200);
      }

      // Sombreado interior sutil de biselado para relieve del hexágono
      const bevel = ctx.createLinearGradient(hex.x - 85, hex.y - 85, hex.x + 85, hex.y + 85);
      bevel.addColorStop(0, 'rgba(255, 224, 166, 0.12)');
      bevel.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
      bevel.addColorStop(1, 'rgba(10, 4, 2, 0.34)');
      ctx.fillStyle = bevel;
      ctx.fillRect(hex.x - 102, hex.y - 102, 204, 204);

      // Resplandor dorado si acaba de producir con el 2d6
      if (isHit) {
        const alpha = 0.22 + 0.18 * Math.sin(t * 14);
        ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
        ctx.fillRect(hex.x - 105, hex.y - 105, 210, 210);
      }

      // Objetivo interactivo de Shai-Hulud
      if (isWormTarget) {
        const isHovered = this.hoverTarget && this.hoverTarget.kind === 'hex' && this.hoverTarget.id === hex.id;
        const alpha = isHovered ? 0.40 : 0.14 + 0.10 * Math.sin(t * 6);
        ctx.fillStyle = `rgba(234, 88, 12, ${alpha})`;
        ctx.fillRect(hex.x - 105, hex.y - 105, 210, 210);
      }

      ctx.restore();

      // Marco biselado bronce oscuro
      this._hexPath(ctx, hex.x, hex.y, r);
      ctx.strokeStyle = isHit ? '#fde047' : '#24140a';
      ctx.lineWidth = isHit ? 5 : 4;
      ctx.stroke();

      this._hexPath(ctx, hex.x, hex.y, r - 2.5);
      ctx.strokeStyle = isHit ? 'rgba(254, 240, 138, 0.85)' : 'rgba(214, 162, 82, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Placa táctica superior del bioma
      ctx.save();
      ctx.font = '700 10.5px "Cinzel", serif';
      ctx.textAlign = 'center';
      const lbl = ter.label.toUpperCase();
      const lw = Math.max(82, ctx.measureText(lbl).width + 14);
      ctx.fillStyle = 'rgba(14, 8, 4, 0.82)';
      ctx.fillRect(hex.x - lw / 2, hex.y - 67, lw, 16);
      ctx.strokeStyle = 'rgba(212, 162, 76, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(hex.x - lw / 2 + 0.5, hex.y - 66.5, lw - 1, 15);
      ctx.fillStyle = ter.accent;
      ctx.fillText(lbl, hex.x, hex.y - 55.5);
      ctx.restore();

      if (hex.number !== null) {
        this._drawNumberToken(ctx, hex, isHit);
      }
    }

    _drawNumberToken(ctx, hex, isHit) {
      const cx = hex.x;
      const cy = hex.y + 8;
      const isHot = hex.number === 6 || hex.number === 8;

      ctx.save();
      // Sombra proyectada
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.fill();

      // Aro exterior de latón bruñido
      const rim = ctx.createLinearGradient(cx - 26, cy - 26, cx + 26, cy + 26);
      rim.addColorStop(0, isHit ? '#fef08a' : '#d6a44e');
      rim.addColorStop(1, '#573311');
      ctx.beginPath();
      ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.fillStyle = rim;
      ctx.fill();

      // Disco interior de pergamino oscuro / marfil envejecido
      const disc = ctx.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, 24);
      disc.addColorStop(0, isHit ? '#fff9db' : '#f7e5c3');
      disc.addColorStop(1, isHit ? '#fde047' : '#d2b27c');
      ctx.beginPath();
      ctx.arc(cx, cy, 23, 0, Math.PI * 2);
      ctx.fillStyle = disc;
      ctx.fill();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = isHot ? '#991b1b' : '#573311';
      ctx.stroke();

      // Número 2d6
      ctx.font = '900 22px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isHot ? '#b91c1c' : '#1f130a';
      ctx.fillText(String(hex.number), cx, cy - 3);

      // Pips de probabilidad (1 a 5)
      const pips = hex.pips;
      const spacing = 6.2;
      const startX = cx - ((pips - 1) * spacing) / 2;
      ctx.fillStyle = isHot ? '#b91c1c' : '#5c3412';
      for (let i = 0; i < pips; i++) {
        ctx.beginPath();
        ctx.arc(startX + i * spacing, cy + 12.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawPort(ctx, board, port, t) {
      const v1 = board.vertices[port.v1];
      const v2 = board.vertices[port.v2];

      ctx.save();
      // Pasarelas blindadas de la Cofradía Espacial
      ctx.strokeStyle = '#1c1008';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(port.x, port.y); ctx.lineTo(v1.x, v1.y);
      ctx.moveTo(port.x, port.y); ctx.lineTo(v2.x, v2.y);
      ctx.stroke();

      ctx.strokeStyle = '#b4782e';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Plataforma circular del Espaciopuerto
      const py = port.y + Math.sin(t * 2 + port.id) * 1.4;
      ctx.beginPath();
      ctx.arc(port.x, py + 4, 28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(port.x, py, 26, 0, Math.PI * 2);
      ctx.clip();
      const padImg = getImg(port.resource ? `card:${port.resource}` : 'biome:starport');
      if (padImg) {
        ctx.drawImage(padImg, port.x - 28, py - 28, 56, 56);
        ctx.fillStyle = 'rgba(12, 7, 4, 0.45)';
        ctx.fillRect(port.x - 28, py - 28, 56, 56);
      } else {
        ctx.fillStyle = '#1c120c';
        ctx.fillRect(port.x - 28, py - 28, 56, 56);
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(port.x, py, 26, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = port.resource ? C.RESOURCES[port.resource].border : '#d4a24c';
      ctx.stroke();

      // Ratio 2:1 / 3:1 legible
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 13px "Chakra Petch", sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#0c0603';
      ctx.strokeText(port.label, port.x, py - 5);
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(port.label, port.x, py - 5);

      const sub = port.resource ? C.RESOURCES[port.resource].short : 'COFR.';
      ctx.font = '700 9px "Chakra Petch", sans-serif';
      ctx.strokeText(sub, port.x, py + 9);
      ctx.fillStyle = port.resource ? C.RESOURCES[port.resource].border : '#fde047';
      ctx.fillText(sub, port.x, py + 9);
      ctx.restore();
    }

    _drawEdges(ctx, engine, interactive, t) {
      const board = engine.board;
      const validEdges = (interactive && interactive.edges) || [];

      validEdges.forEach((eid) => {
        const e = board.edges[eid];
        const v1 = board.vertices[e.v1];
        const v2 = board.vertices[e.v2];
        const isHovered = this.hoverTarget && this.hoverTarget.kind === 'edge' && this.hoverTarget.id === eid;
        const pulse = 0.45 + 0.35 * Math.sin(t * 6.5);

        ctx.save();
        ctx.strokeStyle = isHovered ? '#fde047' : `rgba(253, 224, 71, ${pulse})`;
        ctx.lineWidth = isHovered ? 13 : 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(v1.x, v1.y); ctx.lineTo(v2.x, v2.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(e.mx, e.my, isHovered ? 12 : 9, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? '#fde047' : 'rgba(245, 158, 11, 0.9)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#1c1008';
        ctx.stroke();
        ctx.restore();
      });

      board.edges.forEach((e) => {
        if (e.owner === null) return;
        const p = engine.players[e.owner];
        const v1 = board.vertices[e.v1];
        const v2 = board.vertices[e.v2];

        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(8, 4, 2, 0.85)';
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.moveTo(v1.x, v1.y); ctx.lineTo(v2.x, v2.y);
        ctx.stroke();

        ctx.strokeStyle = p.dark;
        ctx.lineWidth = 11;
        ctx.stroke();

        ctx.strokeStyle = p.color;
        ctx.lineWidth = 7;
        ctx.stroke();

        ctx.strokeStyle = p.light;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      });
    }

    _drawVertices(ctx, engine, interactive, t) {
      const board = engine.board;
      const validVerts = (interactive && interactive.vertices) || [];

      // Ordenar edificios por coordenada Y para correcta superposición 3/4
      const built = board.vertices.filter((v) => v.building).sort((a, b) => a.y - b.y);
      built.forEach((v) => {
        const p = engine.players[v.building.owner];
        if (v.building.type === 'ciudadela') {
          this._drawCiudadela(ctx, v.x, v.y, p);
        } else {
          this._drawSietch(ctx, v.x, v.y, p);
        }
      });

      validVerts.forEach((vid) => {
        const v = board.vertices[vid];
        const isHovered = this.hoverTarget && this.hoverTarget.kind === 'vertex' && this.hoverTarget.id === vid;
        const r = (isHovered ? 20 : 16) + Math.sin(t * 7) * 2.2;

        ctx.save();
        ctx.beginPath();
        ctx.arc(v.x, v.y, r + 4, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? 'rgba(253, 224, 71, 0.38)' : 'rgba(245, 158, 11, 0.24)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(v.x, v.y, isHovered ? 15 : 11.5, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? '#fde047' : '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1c1008';
        ctx.stroke();

        ctx.fillStyle = '#1c1008';
        ctx.fillRect(v.x - 5, v.y - 1.5, 10, 3);
        ctx.fillRect(v.x - 1.5, v.y - 5, 3, 10);
        ctx.restore();
      });
    }

    _drawSietch(ctx, x, y, player) {
      ctx.save();
      // Peana táctica con el color de la Casa para lectura inmediata
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 25, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(x, y + 5, 23, 12, 0, 0, Math.PI * 2);
      ctx.fillStyle = player.dark;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = player.color;
      ctx.stroke();

      const img = getImg('sprite:sietch');
      if (img) {
        ctx.drawImage(img, x - 26, y - 34, 52, 52);
      }

      // Estandarte de color de la Casa ondeando sobre el Sietch
      ctx.fillStyle = '#18100a';
      ctx.fillRect(x + 14, y - 34, 2.5, 24);
      ctx.fillStyle = player.color;
      ctx.beginPath();
      ctx.moveTo(x + 16, y - 34);
      ctx.lineTo(x + 30, y - 29);
      ctx.lineTo(x + 16, y - 23);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = player.light;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    _drawCiudadela(ctx, x, y, player) {
      ctx.save();
      // Peana monumental doble de Ciudadela (×2 producción)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.beginPath();
      ctx.ellipse(x, y + 11, 33, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(x, y + 7, 30, 16, 0, 0, Math.PI * 2);
      ctx.fillStyle = player.dark;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = player.color;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(x, y + 7, 25, 13, 0, 0, Math.PI * 2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();

      const img = getImg('sprite:ciudadela');
      if (img) {
        ctx.drawImage(img, x - 35, y - 50, 70, 70);
      }

      // Escudo heráldico brillante con el color de la Casa y ×2
      ctx.fillStyle = '#140c07';
      ctx.fillRect(x - 14, y + 11, 28, 13);
      ctx.strokeStyle = player.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 14, y + 11, 28, 13);
      ctx.font = '800 9.5px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText('×2', x, y + 20.5);
      ctx.restore();
    }

    _drawSandworm(ctx, x, y, t) {
      const bob = Math.sin(t * 3.2) * 3.2;
      const tremor = Math.sin(t * 17) * 0.9;
      const wy = y + 4 + bob;

      ctx.save();
      // Halo de arena agitada y energía naranja alrededor de Shai-Hulud
      const g = ctx.createRadialGradient(x, y + 8, 8, x, y + 8, 66);
      g.addColorStop(0, 'rgba(249, 115, 22, 0.42)');
      g.addColorStop(0.55, 'rgba(180, 83, 9, 0.22)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y + 8, 66, 0, Math.PI * 2);
      ctx.fill();

      const img = getImg('sprite:shai_hulud');
      if (img) {
        ctx.drawImage(img, x - 58 + tremor, wy - 64, 116, 116);
      }

      // Placa cinematográfica SHAI-HULUD
      ctx.font = '800 10px "Cinzel", serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(16, 6, 3, 0.88)';
      ctx.fillRect(x - 42, y + 42, 84, 16);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x - 42, y + 42, 84, 16);
      ctx.fillStyle = '#fde047';
      ctx.fillText('SHAI-HULUD', x, y + 53.5);
      ctx.restore();
    }

    _drawAmbientOrnithopter(ctx, t) {
      const img = getImg('sprite:ornitoptero');
      if (!img) return;
      // Recorrido lento diagonal cada 24 segundos cruzando el cielo de Arrakis
      const cycle = (t % 24) / 24;
      if (cycle > 0.72) return;
      const p = cycle / 0.72;
      const x = -560 + p * 1120;
      const y = -280 + Math.sin(p * Math.PI * 1.4) * 140 + p * 220;

      ctx.save();
      // Sombra proyectada abajo en las dunas
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#090402';
      ctx.beginPath();
      ctx.ellipse(x + 28, y + 48, 22, 10, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Ornitóptero con ligero balanceo de alas
      ctx.globalAlpha = 0.92;
      ctx.translate(x, y);
      ctx.rotate(0.25 + Math.sin(t * 2) * 0.04);
      const wingBuzz = 1 + Math.sin(t * 42) * 0.03;
      ctx.scale(wingBuzz, 1);
      ctx.drawImage(img, -34, -34, 68, 68);
      ctx.restore();
    }

    _drawFloatingTexts(ctx, nowMs) {
      this.floatingTexts = this.floatingTexts.filter((ft) => nowMs < ft.born + ft.dur);
      this.floatingTexts.forEach((ft) => {
        if (nowMs < ft.born) return;
        const p = (nowMs - ft.born) / ft.dur;
        const alpha = 1 - Math.pow(p, 1.8);
        const y = ft.y - p * 48;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = '800 18px "Cinzel", serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0f0804';
        ctx.strokeText(ft.text, ft.x, y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, y);
        ctx.restore();
      });
    }

    _drawSpiceDust(ctx, t) {
      ctx.save();
      this.dustParticles.forEach((pt, idx) => {
        const x = ((pt.x + t * pt.speed) % 1) * this.width;
        const y = (pt.y * this.height + Math.sin(t * 1.3 + idx) * 9 + this.height) % this.height;
        ctx.fillStyle = pt.bright ? 'rgba(253, 224, 71, 0.38)' : 'rgba(249, 115, 22, 0.28)';
        ctx.fillRect(Math.round(x), Math.round(y), pt.size, pt.size);
      });
      ctx.restore();
    }
  }

  root.DuneAssets = ASSETS;
  root.DuneRenderer = DuneRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
