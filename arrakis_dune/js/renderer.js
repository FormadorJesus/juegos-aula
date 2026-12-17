/**
 * arrakis_dune/js/renderer.js
 * Renderizador 16-bit en Canvas HTML5 para Arrakis: Colonos de Dune.
 * Dibuja los 19 hexágonos con biomas pixelados temáticos de Dune, 9 puertos de la Cofradía,
 * fichas de probabilidad 2d6 con pips, Shai-Hulud animado, Rutas, Sietches, Ciudadelas,
 * objetivos táctiles pulsantes y partículas flotantes de recolección.
 */
(function (root) {
  'use strict';

  const C = root.DuneConst;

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
      this.hoverTarget = null; // { kind: 'vertex'|'edge'|'hex', id }
      this.floatingTexts = []; // { x, y, text, color, born, dur }
      this.highlightNumber = null;
      this.highlightUntil = 0;
      this.dustParticles = [];
      for (let i = 0; i < 42; i++) {
        this.dustParticles.push({
          x: Math.random(),
          y: Math.random(),
          speed: 0.012 + Math.random() * 0.025,
          size: Math.random() < 0.35 ? 3 : 2,
          bright: Math.random() < 0.4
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

      // Margen amplio para que los 19 hexágonos y los 9 puertos exteriores respiren sin recortes
      const boardSpanX = 1040;
      const boardSpanY = 990;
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
      this.highlightUntil = now + 1800;
      if (!events || events.length === 0) return;

      const countByVertex = new Map();
      events.forEach((ev, idx) => {
        const v = board.vertices[ev.vertexId];
        const res = C.RESOURCES[ev.resource];
        if (!v || !res) return;
        const slot = countByVertex.get(ev.vertexId) || 0;
        countByVertex.set(ev.vertexId, slot + 1);
        const dx = (slot === 0 ? 0 : (slot % 2 === 1 ? -28 : 28));
        const dy = -20 - slot * 20;
        this.floatingTexts.push({
          x: v.x + dx,
          y: v.y + dy,
          text: `+${ev.amount} ${res.emoji}`,
          color: res.border,
          born: now + idx * 80,
          dur: 1500
        });
      });
    }

    /**
     * Comprueba qué elemento interactivo (vértice, arista o hexágono) está bajo (clientX, clientY).
     */
    hitTest(clientX, clientY, board, interactive) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const w = this.screenToWorld(sx, sy);

      // 1. Vértices interactivos (Sietch o Ciudadela)
      if (interactive && interactive.vertices && interactive.vertices.length > 0) {
        let bestId = null;
        let bestD = 34; // Radio generoso táctil
        interactive.vertices.forEach((vid) => {
          const v = board.vertices[vid];
          const d = Math.hypot(w.x - v.x, w.y - v.y);
          if (d < bestD) {
            bestD = d;
            bestId = vid;
          }
        });
        if (bestId !== null) return { kind: 'vertex', id: bestId };
      }

      // 2. Aristas interactivas (Rutas)
      if (interactive && interactive.edges && interactive.edges.length > 0) {
        let bestId = null;
        let bestD = 30;
        interactive.edges.forEach((eid) => {
          const e = board.edges[eid];
          const d = Math.hypot(w.x - e.mx, w.y - e.my);
          if (d < bestD) {
            bestD = d;
            bestId = eid;
          }
        });
        if (bestId !== null) return { kind: 'edge', id: bestId };
      }

      // 3. Hexágonos interactivos (Shai-Hulud)
      if (interactive && interactive.hexes && interactive.hexes.length > 0) {
        let bestId = null;
        let bestD = 88;
        interactive.hexes.forEach((hid) => {
          const h = board.hexes[hid];
          const d = Math.hypot(w.x - h.x, w.y - h.y);
          if (d < bestD) {
            bestD = d;
            bestId = hid;
          }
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

      // 1. Fondo: Mar de Arena Profundo de Arrakis
      this._drawDesertSeaBackground(ctx, t);

      // Transformación al espacio del tablero
      ctx.save();
      ctx.translate(this.offsetX, this.offsetY);
      ctx.scale(this.scale, this.scale);

      // 2. Borde exterior oscuro bajo la isla (sombra dramática)
      this._drawIslandHalo(ctx, board);

      // 3. Puertos de la Cofradía (muelles + medallones 2:1 / 3:1)
      board.ports.forEach((port) => this._drawPort(ctx, board, port, t));

      // 4. Los 19 Hexágonos de terreno con pixel-art procedural
      const pulseActive = nowMs < this.highlightUntil;
      board.hexes.forEach((hex) => {
        const isHit = pulseActive && hex.number === this.highlightNumber && hex.id !== board.wormHexId;
        const isWormTarget = interactive && interactive.hexes && interactive.hexes.includes(hex.id);
        this._drawHex(ctx, hex, t, isHit, isWormTarget);
      });

      // 5. Aristas (Rutas construidas y objetivos válidos)
      this._drawEdges(ctx, engine, interactive, t);

      // 6. Vértices (Sietches, Ciudadelas y emplazamientos válidos)
      this._drawVertices(ctx, engine, interactive, t);

      // 7. Shai-Hulud sobre su hexágono actual
      const wormHex = board.hexes[board.wormHexId];
      if (wormHex) {
        this._drawSandworm(ctx, wormHex.x, wormHex.y, t);
      }

      // 8. Textos flotantes de producción (+1 🟠, +2 💧)
      this._drawFloatingTexts(ctx, nowMs);

      ctx.restore();

      // 9. Partículas de especia arrastradas por el viento sobre el lienzo
      this._drawSpiceDust(ctx, t);

      ctx.restore();
    }

    _drawDesertSeaBackground(ctx, t) {
      const w = this.width;
      const h = this.height;
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      grad.addColorStop(0, '#3a2210');
      grad.addColorStop(0.55, '#24140a');
      grad.addColorStop(1, '#120a05');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Ondas de arena horizontales suaves en el mar del desierto
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.08)';
      ctx.lineWidth = 2;
      for (let row = 0; row < 12; row++) {
        const baseY = (row + 0.5) * (h / 12);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 28) {
          const wy = baseY + Math.sin(x * 0.014 + row * 1.1 + t * 0.4) * 5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    }

    _drawIslandHalo(ctx, board) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      board.hexes.forEach((h) => {
        this._hexPath(ctx, h.x + 6, h.y + 12, board.unit + 4);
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
      ctx.fillStyle = ter.base;
      ctx.fill();
      ctx.clip();

      // Ilustración 16-bit específica de cada bioma de Dune
      this._drawBiomeArt(ctx, hex, ter, t);

      // Resplandor dorado si acaba de producir
      if (isHit) {
        const alpha = 0.22 + 0.16 * Math.sin(t * 14);
        ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
        ctx.fillRect(hex.x - 105, hex.y - 105, 210, 210);
      }

      // Resplandor rojo-naranja si toca mover a Shai-Hulud aquí
      if (isWormTarget) {
        const isHovered = this.hoverTarget && this.hoverTarget.kind === 'hex' && this.hoverTarget.id === hex.id;
        const alpha = isHovered ? 0.36 : 0.12 + 0.08 * Math.sin(t * 6);
        ctx.fillStyle = `rgba(249, 115, 22, ${alpha})`;
        ctx.fillRect(hex.x - 105, hex.y - 105, 210, 210);
      }

      ctx.restore();

      // Marco de borde del hexágono
      this._hexPath(ctx, hex.x, hex.y, r);
      ctx.strokeStyle = isHit ? '#fde047' : '#2d1608';
      ctx.lineWidth = isHit ? 5 : 4;
      ctx.stroke();

      // Etiqueta sutil del bioma arriba del hexágono
      ctx.save();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 10, 5, 0.72)';
      ctx.fillRect(hex.x - 42, hex.y - 68, 84, 16);
      ctx.fillStyle = ter.accent;
      ctx.fillText(ter.label.toUpperCase(), hex.x, hex.y - 56);
      ctx.restore();

      // Ficha numérica con pips de probabilidad 2d6
      if (hex.number !== null) {
        this._drawNumberToken(ctx, hex, isHit);
      }
    }

    _drawBiomeArt(ctx, hex, ter, t) {
      const cx = hex.x;
      const cy = hex.y;

      // Degradado base del terreno
      const g = ctx.createLinearGradient(cx, cy - 95, cx, cy + 95);
      g.addColorStop(0, ter.light);
      g.addColorStop(0.55, ter.base);
      g.addColorStop(1, ter.dark);
      ctx.fillStyle = g;
      ctx.fillRect(cx - 100, cy - 100, 200, 200);

      if (hex.terrain === 'especia') {
        // Dunas onduladas doradas + brillos animados de Melange
        ctx.fillStyle = '#b45309';
        for (let row = -3; row <= 3; row++) {
          const y = cy + row * 24;
          ctx.fillRect(cx - 88, y, 176, 6);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(cx - 84, y - 4, 168, 4);
          ctx.fillStyle = '#b45309';
        }
        // Chispas brillantes de especia Melange
        for (let i = 0; i < 14; i++) {
          const ang = hex.id * 1.7 + i * 2.1;
          const px = cx + Math.cos(ang) * (28 + (i % 4) * 14);
          const py = cy + Math.sin(ang) * (24 + (i % 3) * 18);
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 3.5 + i + hex.id));
          ctx.fillStyle = `rgba(254, 240, 138, ${tw})`;
          ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
        }
      } else if (hex.terrain === 'agua') {
        // Pozo turquesa y torres trampa de viento
        ctx.fillStyle = '#0369a1';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 32, 54, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 30, 42, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        // Reflejos de agua animados
        const shift = Math.sin(t * 2.5 + hex.id) * 6;
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(cx - 22 + shift, cy + 26, 18, 3);
        ctx.fillRect(cx + 4 - shift, cy + 34, 14, 3);
        // Dos trampas de viento pixeladas
        [-46, 38].forEach((ox) => {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(cx + ox, cy - 30, 12, 34);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(cx + ox + 2, cy - 28, 8, 30);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(cx + ox + 3, cy - 24, 6, 5);
          ctx.fillRect(cx + ox + 3, cy - 14, 6, 5);
        });
      } else if (hex.terrain === 'plastiacero') {
        // Mesetas escalonadas del Muro Escudo (canteras de basalto/arcilla roja)
        const steps = [
          { x: -64, y: -38, w: 48, h: 28 },
          { x: 18,  y: -32, w: 46, h: 26 },
          { x: -58, y: 24,  w: 118, h: 32 }
        ];
        steps.forEach((s) => {
          ctx.fillStyle = '#7c2d12';
          ctx.fillRect(cx + s.x, cy + s.y, s.w, s.h);
          ctx.fillStyle = '#c2410c';
          ctx.fillRect(cx + s.x + 3, cy + s.y + 3, s.w - 6, s.h - 10);
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(cx + s.x + 3, cy + s.y + 3, s.w - 6, 4);
        });
      } else if (hex.terrain === 'cristal') {
        // Picos rocosos y vetas de cristal brillante
        const peaks = [
          { x: -42, y: 12, w: 44, h: 52 },
          { x: 24,  y: 16, w: 48, h: 56 },
          { x: -10, y: 42, w: 54, h: 42 }
        ];
        peaks.forEach((pk) => {
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.moveTo(cx + pk.x - pk.w / 2, cy + pk.y);
          ctx.lineTo(cx + pk.x, cy + pk.y - pk.h);
          ctx.lineTo(cx + pk.x + pk.w / 2, cy + pk.y);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#64748b';
          ctx.beginPath();
          ctx.moveTo(cx + pk.x - pk.w / 2 + 4, cy + pk.y);
          ctx.lineTo(cx + pk.x, cy + pk.y - pk.h + 4);
          ctx.lineTo(cx + pk.x + 3, cy + pk.y);
          ctx.closePath();
          ctx.fill();
          // Veta cristalina
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(cx + pk.x - 4, cy + pk.y - pk.h * 0.55, 5, 10);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(cx + pk.x + 2, cy + pk.y - pk.h * 0.4, 4, 8);
        });
      } else if (hex.terrain === 'destiltraje') {
        // Oasis Fremen: matorrales del desierto y abrigos de roca
        ctx.fillStyle = '#365314';
        for (let i = 0; i < 8; i++) {
          const px = cx - 58 + (i % 4) * 36 + (i > 3 ? 10 : 0);
          const py = cy + (i < 4 ? -28 : 34) + (i % 2) * 8;
          ctx.fillRect(px, py, 16, 10);
          ctx.fillStyle = '#84cc16';
          ctx.fillRect(px + 2, py - 4, 12, 8);
          ctx.fillStyle = '#bef264';
          ctx.fillRect(px + 4, py - 5, 6, 3);
          ctx.fillStyle = '#365314';
        }
      } else {
        // Desierto profundo
        ctx.fillStyle = '#a8844c';
        for (let row = -3; row <= 3; row++) {
          ctx.fillRect(cx - 80, cy + row * 22, 160, 4);
        }
      }
    }

    _drawNumberToken(ctx, hex, isHit) {
      const cx = hex.x;
      const cy = hex.y + 4;
      const isHot = hex.number === 6 || hex.number === 8;

      ctx.save();
      // Sombra
      ctx.beginPath();
      ctx.arc(cx, cy + 3, 27, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fill();

      // Medallón de marfil y bronce
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fillStyle = isHit ? '#fef08a' : '#fef3c7';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = isHot ? '#dc2626' : '#92400e';
      ctx.stroke();

      // Número 2d6
      ctx.font = '900 22px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isHot ? '#dc2626' : '#1c1917';
      ctx.fillText(String(hex.number), cx, cy - 4);

      // Pips de probabilidad (1 a 5 puntos sobre 36)
      const pips = hex.pips;
      const spacing = 6.5;
      const startX = cx - ((pips - 1) * spacing) / 2;
      ctx.fillStyle = isHot ? '#dc2626' : '#78350f';
      for (let i = 0; i < pips; i++) {
        ctx.beginPath();
        ctx.arc(startX + i * spacing, cy + 13, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawPort(ctx, board, port, t) {
      const v1 = board.vertices[port.v1];
      const v2 = board.vertices[port.v2];

      ctx.save();
      // Pasarelas de embarque de la Cofradía hacia los 2 vértices costeros
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(port.x, port.y);
      ctx.lineTo(v1.x, v1.y);
      ctx.moveTo(port.x, port.y);
      ctx.lineTo(v2.x, v2.y);
      ctx.stroke();

      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Plataforma circular del puerto
      const bob = Math.sin(t * 2.2 + port.id) * 1.5;
      const py = port.y + bob;
      ctx.beginPath();
      ctx.arc(port.x, py, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#1c140e';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = port.resource ? C.RESOURCES[port.resource].border : '#f59e0b';
      ctx.stroke();

      // Texto de ratio e icono
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(port.label, port.x, py - 6);

      ctx.font = '13px sans-serif';
      const icon = port.resource ? C.RESOURCES[port.resource].emoji : '🚀';
      ctx.fillText(icon, port.x, py + 9);
      ctx.restore();
    }

    _drawEdges(ctx, engine, interactive, t) {
      const board = engine.board;
      const validEdges = (interactive && interactive.edges) || [];

      // Primero objetivos válidos de Ruta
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
        ctx.moveTo(v1.x, v1.y);
        ctx.lineTo(v2.x, v2.y);
        ctx.stroke();

        // Punto central táctil
        ctx.beginPath();
        ctx.arc(e.mx, e.my, isHovered ? 12 : 9, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? '#fde047' : 'rgba(251, 191, 36, 0.85)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#1c140e';
        ctx.stroke();
        ctx.restore();
      });

      // Rutas ya construidas
      board.edges.forEach((e) => {
        if (e.owner === null) return;
        const p = engine.players[e.owner];
        const v1 = board.vertices[e.v1];
        const v2 = board.vertices[e.v2];

        ctx.save();
        ctx.lineCap = 'round';
        // Borde oscuro
        ctx.strokeStyle = '#0f0a06';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(v1.x, v1.y);
        ctx.lineTo(v2.x, v2.y);
        ctx.stroke();

        // Color de la Casa
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(v1.x, v1.y);
        ctx.lineTo(v2.x, v2.y);
        ctx.stroke();

        // Línea central brillante
        ctx.strokeStyle = p.light;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(v1.x, v1.y);
        ctx.lineTo(v2.x, v2.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      });
    }

    _drawVertices(ctx, engine, interactive, t) {
      const board = engine.board;
      const validVerts = (interactive && interactive.vertices) || [];

      // 1. Edificios existentes (Sietches y Ciudadelas)
      board.vertices.forEach((v) => {
        if (!v.building) return;
        const p = engine.players[v.building.owner];
        if (v.building.type === 'ciudadela') {
          this._drawCiudadela(ctx, v.x, v.y, p);
        } else {
          this._drawSietch(ctx, v.x, v.y, p);
        }
      });

      // 2. Indicadores pulsantes de vértices válidos (para Sietch o mejora a Ciudadela)
      validVerts.forEach((vid) => {
        const v = board.vertices[vid];
        const isHovered = this.hoverTarget && this.hoverTarget.kind === 'vertex' && this.hoverTarget.id === vid;
        const r = (isHovered ? 19 : 15) + Math.sin(t * 7) * 2.2;

        ctx.save();
        ctx.beginPath();
        ctx.arc(v.x, v.y, r + 4, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? 'rgba(253, 224, 71, 0.35)' : 'rgba(251, 191, 36, 0.22)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(v.x, v.y, isHovered ? 14 : 11, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? '#fde047' : '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1c140e';
        ctx.stroke();

        // Icono + en el centro
        ctx.fillStyle = '#1c140e';
        ctx.fillRect(v.x - 5, v.y - 1.5, 10, 3);
        ctx.fillRect(v.x - 1.5, v.y - 5, 3, 10);
        ctx.restore();
      });
    }

    _drawSietch(ctx, x, y, player) {
      ctx.save();
      // Sombra
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.ellipse(x, y + 12, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Base de cúpula pixelada (Sietch del desierto)
      ctx.fillStyle = '#0f0a06';
      ctx.fillRect(x - 15, y - 6, 30, 19);
      ctx.fillRect(x - 11, y - 13, 22, 8);

      ctx.fillStyle = player.dark;
      ctx.fillRect(x - 13, y - 4, 26, 15);
      ctx.fillStyle = player.color;
      ctx.fillRect(x - 9, y - 11, 18, 9);
      ctx.fillStyle = player.light;
      ctx.fillRect(x - 6, y - 10, 12, 3);

      // Puerta iluminada del Sietch
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x - 3, y + 2, 6, 8);
      ctx.restore();
    }

    _drawCiudadela(ctx, x, y, player) {
      ctx.save();
      // Sombra amplia
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.beginPath();
      ctx.ellipse(x, y + 15, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fortaleza de 3 torres estilo Arrakeen
      ctx.fillStyle = '#0f0a06';
      ctx.fillRect(x - 20, y - 8, 40, 23);
      ctx.fillRect(x - 18, y - 16, 12, 10);
      ctx.fillRect(x + 6, y - 16, 12, 10);
      ctx.fillRect(x - 7, y - 24, 14, 18);

      // Muros principales
      ctx.fillStyle = player.dark;
      ctx.fillRect(x - 18, y - 6, 36, 19);
      ctx.fillStyle = player.color;
      ctx.fillRect(x - 16, y - 14, 8, 12);
      ctx.fillRect(x + 8, y - 14, 8, 12);
      ctx.fillRect(x - 5, y - 22, 10, 20);

      // Corona dorada de Ciudadela (×2 producción)
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x - 6, y - 24, 12, 4);
      ctx.fillRect(x - 2, y - 28, 4, 4);

      // Ventanas luminosas
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x - 14, y - 10, 4, 4);
      ctx.fillRect(x + 10, y - 10, 4, 4);
      ctx.fillRect(x - 3, y + 2, 6, 10);
      ctx.restore();
    }

    _drawSandworm(ctx, x, y, t) {
      const bob = Math.sin(t * 3.4) * 3.5;
      const wy = y + 6 + bob;

      ctx.save();
      // Remolino de arena alrededor de Shai-Hulud
      ctx.beginPath();
      ctx.ellipse(x, y + 18, 42 + Math.sin(t * 4) * 3, 18, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(217, 119, 6, 0.42)';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Segmentos anillados del gusano de arena
      const segs = [
        { ox: 18, oy: 12, rx: 14, ry: 9, col: '#5c2d10' },
        { ox: 10, oy: 6,  rx: 17, ry: 12, col: '#78350f' },
        { ox: 0,  oy: -4, rx: 22, ry: 17, col: '#92400e' },
        { ox: -4, oy: -8, rx: 19, ry: 15, col: '#b45309' }
      ];
      segs.forEach((s) => {
        ctx.beginPath();
        ctx.ellipse(x + s.ox, wy + s.oy, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = s.col;
        ctx.fill();
        ctx.strokeStyle = '#290d07';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      });

      // Boca abisal de Shai-Hulud con dientes cristalinos
      ctx.beginPath();
      ctx.arc(x - 6, wy - 10, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#1c0704';
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(x - 6, wy - 10, 5 + Math.sin(t * 7) * 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Dientes blancos alrededor de la boca
      ctx.fillStyle = '#fef3c7';
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + t * 0.4;
        const dx = x - 6 + Math.cos(a) * 9.5;
        const dy = wy - 10 + Math.sin(a) * 9.5;
        ctx.fillRect(dx - 1.5, dy - 1.5, 3, 3);
      }

      // Etiqueta
      ctx.font = '800 10px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1c0704';
      ctx.fillRect(x - 36, wy + 22, 72, 15);
      ctx.fillStyle = '#fde047';
      ctx.fillText('SHAI-HULUD', x, wy + 33);
      ctx.restore();
    }

    _drawFloatingTexts(ctx, nowMs) {
      this.floatingTexts = this.floatingTexts.filter((ft) => nowMs < ft.born + ft.dur);
      this.floatingTexts.forEach((ft) => {
        if (nowMs < ft.born) return;
        const p = (nowMs - ft.born) / ft.dur;
        const alpha = 1 - Math.pow(p, 1.8);
        const y = ft.y - p * 46;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = '800 19px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0f0a06';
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
        const y = (pt.y * this.height + Math.sin(t * 1.4 + idx) * 8 + this.height) % this.height;
        ctx.fillStyle = pt.bright ? 'rgba(253, 224, 71, 0.35)' : 'rgba(249, 115, 22, 0.25)';
        ctx.fillRect(Math.round(x), Math.round(y), pt.size, pt.size);
      });
      ctx.restore();
    }
  }

  root.DuneRenderer = DuneRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
