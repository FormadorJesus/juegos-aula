/**
 * primopolis/js/renderer.js
 * ============================================================================
 * RENDERIZADOR PIXEL ART 16-BIT DE PRIMOPOLIS
 * - Terreno 16-bit cacheado con plaza central
 * - Carreteras empedradas con traviesas/raíles, resaltado de demolición y flujo
 * - Transportes pixel-art animados circulando por las vías con su carga
 * - Ciudad Central con anillo circular de cuenta atrás (5s) y pulso de pago
 * - Minas, fábricas y yacimientos en Pixel Art animado + etiquetas claras
 * - Partículas pixeladas (humo, monedas de oro, escombros al destruir vías)
 * ============================================================================
 */
(function (root) {
  'use strict';

  const C = root.PrimoConfig;
  const N = root.PrimoNetwork;
  const S = root.PrimoSprites;

  function drawRoundedPill(ctx, x, y, w, h, r, fill, stroke, lineWidth) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 2;
      ctx.stroke();
    }
  }

  function drawTerrain(ctx) {
    const terrain = S.getTerrain(C.WORLD_W, C.WORLD_H, C.CITY_POS);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(terrain, 0, 0, C.WORLD_W, C.WORLD_H);
    ctx.restore();
  }

  // Dibuja una carretera estilo camino empedrado / vía férrea 16-bit
  function drawRoadPolyline(ctx, points) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      if (i === 0) ctx.moveTo(points[i].x, points[i].y);
      else ctx.lineTo(points[i].x, points[i].y);
    }
  }

  function drawRoads(ctx, state, timeSec) {
    for (const r of state.roads) {
      const fromB = N.getBuildingById(state, r.fromId);
      const isHoveredDemolish =
        state.selectedTool === 'demolish' && state.hoveredRoadId === r.id;
      const canDemolish = isHoveredDemolish && N.canDemolishRoad(state, r, state.currentPlayer);

      const pMeta = fromB && C.PLAYERS[fromB.owner] ? C.PLAYERS[fromB.owner] : C.PLAYERS[0];

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Resalte pulsante si la herramienta Destruir Vía apunta sobre esta carretera
      if (isHoveredDemolish) {
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 12);
        drawRoadPolyline(ctx, r.points);
        ctx.strokeStyle = canDemolish
          ? `rgba(239, 68, 68, ${0.55 + pulse * 0.35})`
          : 'rgba(148, 163, 184, 0.65)';
        ctx.lineWidth = 22;
        ctx.stroke();
      }

      // 1. Borde exterior de piedra oscura (sombra del camino)
      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 15;
      ctx.stroke();

      // 2. Calzada empedrada / balasto
      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = r.isActive ? '#cbd5e1' : '#64748b';
      ctx.lineWidth = 11;
      ctx.stroke();

      // 3. Traviesas pixeladas a lo largo de la vía
      const len = r.length || N.polylineLength(r.points);
      const step = 16;
      const count = Math.max(2, Math.floor(len / step));
      for (let i = 1; i < count; i++) {
        const sample = N.samplePolyline(r.points, i / count);
        ctx.save();
        ctx.translate(sample.x, sample.y);
        ctx.rotate(sample.angle);
        ctx.fillStyle = r.isActive ? '#78350f' : '#475569';
        ctx.fillRect(-2, -6, 4, 12);
        ctx.restore();
      }

      // 4. Carril central coloreado del jugador (o punteado gris si está inactivo)
      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = r.isActive ? pMeta.track : '#94a3b8';
      ctx.lineWidth = 5;
      if (!r.isActive) {
        ctx.setLineDash([10, 10]);
      } else if (!r.deliversToCity) {
        ctx.setLineDash([12, 6]); // Vía activa pero todavía sin ruta a la Ciudad Central
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // 5. Flecha direccional pixelada en el punto medio
      if (r.isActive && len > 45) {
        const mid = N.samplePolyline(r.points, 0.5);
        ctx.save();
        ctx.translate(mid.x, mid.y);
        ctx.rotate(mid.angle);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-7, -8);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = r.deliversToCity ? '#fde047' : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-5, -5);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 6. Cartel flotante de demolición si está resaltada
      if (isHoveredDemolish) {
        const mid = N.samplePolyline(r.points, 0.5);
        const label = canDemolish ? '🧨 TOCA PARA DESTRUIR' : '🔒 VÍA DEL RIVAL';
        ctx.font = '800 13px "Chakra Petch", sans-serif';
        const tw = ctx.measureText(label).width + 18;
        drawRoundedPill(
          ctx,
          mid.x - tw / 2,
          mid.y - 34,
          tw,
          24,
          8,
          canDemolish ? 'rgba(185, 28, 28, 0.94)' : 'rgba(30, 41, 59, 0.92)',
          canDemolish ? '#fca5a5' : '#94a3b8',
          2
        );
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, mid.x, mid.y - 22);
      }

      ctx.restore();
    }
  }

  // Transportes pixel-art (vagonetas, camiones, convoyes) moviéndose por carreteras activas
  function drawTransports(ctx, state, timeSec) {
    const trFrame = Math.floor(timeSec * 7) % 2;

    for (const r of state.roads) {
      if (!r.isActive) continue;
      const fromB = N.getBuildingById(state, r.fromId);
      if (!fromB || fromB.output <= 0) continue;

      const len = r.length || N.polylineLength(r.points);
      if (len < 40) continue;

      // Velocidad y número de vehículos proporcionales a la longitud
      const speedPx = r.deliversToCity ? 88 : 52;
      const numVehicles = Math.max(1, Math.min(4, Math.floor(len / 170) + 1));
      const sprite = S.getTransport(fromB.owner, fromB.output, trFrame);

      for (let v = 0; v < numVehicles; v++) {
        const phase = ((timeSec * speedPx) / len + v / numVehicles + (r.id * 0.17)) % 1;
        // Evitar que el sprite aparezca justo encima del centro de origen/destino
        const u = 0.12 + phase * 0.76;
        const pos = N.samplePolyline(r.points, u);

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(pos.angle);
        ctx.imageSmoothingEnabled = false;

        // Sombra suave bajo el transporte
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 15, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Si va hacia la izquierda, voltear verticalmente para que el camión no vaya boca abajo
        if (Math.abs(pos.angle) > Math.PI / 2) {
          ctx.scale(1, -1);
        }
        ctx.drawImage(sprite, -22, -14, 44, 28);
        ctx.restore();

        // Pequeña etiqueta del valor transportado sobre el primer vehículo de cada vía
        if (v === 0 && r.deliversToCity) {
          const valText = C.formatNumber(fromB.output);
          ctx.save();
          ctx.font = '800 11px "JetBrains Mono", monospace';
          const tw = Math.max(24, ctx.measureText(valText).width + 10);
          drawRoundedPill(
            ctx,
            pos.x - tw / 2,
            pos.y - 28,
            tw,
            16,
            6,
            'rgba(15, 23, 42, 0.88)',
            '#fde047',
            1.5
          );
          ctx.fillStyle = '#fef08a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(valText, pos.x, pos.y - 20);
          ctx.restore();
        }
      }
    }
  }

  function drawActiveDrawingRoad(ctx, state) {
    const dr = state.drawingRoad;
    if (!dr || dr.points.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawRoadPolyline(ctx, dr.points);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 12;
    ctx.stroke();

    drawRoadPolyline(ctx, dr.points);
    ctx.strokeStyle = dr.isValid ? '#22c55e' : '#ef4444';
    ctx.lineWidth = 7;
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.restore();

    const lastPt = dr.points[dr.points.length - 1];
    const label = dr.isValid ? `🛤️ Coste: ${dr.cost}` : '⛔ CRUCE / BLOQUEO';
    ctx.save();
    ctx.font = '800 14px "Chakra Petch", sans-serif';
    const w = ctx.measureText(label).width + 20;
    drawRoundedPill(
      ctx,
      lastPt.x - w / 2,
      lastPt.y - 50,
      w,
      28,
      9,
      dr.isValid ? 'rgba(6, 78, 59, 0.94)' : 'rgba(153, 27, 27, 0.94)',
      dr.isValid ? '#6ee7b7' : '#fca5a5',
      2
    );
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lastPt.x, lastPt.y - 36);
    ctx.restore();
  }

  function drawPlacementPreview(ctx, state) {
    if (!state.pointerWorld || state.drawingRoad || state.gameOver) return;
    if (!['square', 'cube', 'multiply'].includes(state.selectedTool)) return;

    const pt = state.pointerWorld;
    if (pt.x < 0 || pt.x > C.WORLD_W || pt.y < 0 || pt.y > C.WORLD_H) return;

    const check = N.canPlaceFactoryAt(state, pt);
    const cost = C.BUILDING_COSTS[state.selectedTool];
    const afford = state.players[state.currentPlayer].money >= cost;
    const ok = check.ok && afford;

    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, C.BUILDING_RADIUS + 4, 0, Math.PI * 2);
    ctx.fillStyle = ok ? 'rgba(34, 197, 94, 0.25)' : 'rgba(239, 68, 68, 0.3)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ok ? '#4ade80' : '#f87171';
    ctx.setLineDash([6, 4]);
    ctx.stroke();

    const sprite = S.getBuilding(state.selectedTool, state.currentPlayer, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, pt.x - 38, pt.y - 38, 76, 76);
    ctx.restore();
  }

  function drawDeposits(ctx, state, timeSec) {
    const depFrame = Math.floor(timeSec * 3) % 2;

    for (const d of state.deposits) {
      if (d.mineId) continue;

      const crystal = S.getPrimeCrystalColor(d.prime);
      const isMineTool = state.selectedTool === 'mine';
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4 + d.id);

      ctx.save();

      // Halo sutil de yacimiento disponible
      ctx.beginPath();
      ctx.arc(d.x, d.y + 4, C.DEPOSIT_RADIUS + (isMineTool ? 5 + pulse * 4 : 2), 0, Math.PI * 2);
      ctx.fillStyle = isMineTool ? 'rgba(253, 224, 71, 0.22)' : 'rgba(15, 23, 42, 0.16)';
      ctx.fill();
      if (isMineTool) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.4 + pulse * 0.45})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Sprite 16-bit de roca con vetas de cristal primo
      const sprite = S.getDeposit(d.prime, depFrame);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, d.x - 34, d.y - 36, 68, 68);

      // Medallón superior con el número primo
      drawRoundedPill(ctx, d.x - 18, d.y - 44, 36, 22, 7, '#0f172a', crystal.mid, 2);
      ctx.fillStyle = crystal.hi;
      ctx.font = '900 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(d.prime), d.x, d.y - 33);

      // Coste de construir la mina debajo
      const cost = C.getMineCost(d.prime);
      const costText = `⛏ ${cost}`;
      ctx.font = '800 11px "JetBrains Mono", monospace';
      const cw = Math.max(40, ctx.measureText(costText).width + 12);
      drawRoundedPill(ctx, d.x - cw / 2, d.y + 24, cw, 18, 6, 'rgba(15, 23, 42, 0.88)', '#d97706', 1.5);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(costText, d.x, d.y + 33);

      ctx.restore();
    }
  }

  function drawCity(ctx, b, state, timeSec) {
    const frame = Math.floor(timeSec * 3.5) % 4;
    const sprite = S.getCity(frame);
    const isHoveredTarget = state.drawingRoad && state.drawingRoad.hoverTargetId === b.id;
    const payoutRatio = Math.max(0, Math.min(1, state.payoutElapsed / C.PAYOUT_INTERVAL_SEC));
    const flash = Math.max(0, state.cityPayoutFlash || 0);

    ctx.save();

    // Pulso dorado cuando ocurre un pago de 5 segundos
    if (flash > 0) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, C.CITY_RADIUS + 14 + (1 - flash) * 34, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(253, 224, 71, ${flash * 0.9})`;
      ctx.lineWidth = 6 * flash;
      ctx.stroke();
    }

    // Resalte verde cuando se arrastra una carretera hacia la Ciudad Central
    if (isHoveredTarget) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, C.CITY_RADIUS + 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.34)';
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Anillo circular de progreso de pago cada 5 segundos alrededor de la ciudad
    ctx.beginPath();
    ctx.arc(b.x, b.y, C.CITY_RADIUS + 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
      b.x,
      b.y,
      C.CITY_RADIUS + 6,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * payoutRatio
    );
    ctx.strokeStyle = state.paused ? '#94a3b8' : '#fbbf24';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Sprite 16-bit de la Ciudad Central
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, b.x - 62, b.y - 68, 124, 124);

    // Cartel superior de la Ciudad Central
    const remaining = Math.max(0, C.PAYOUT_INTERVAL_SEC - state.payoutElapsed);
    const title = state.paused
      ? '🏙️ CIUDAD CENTRAL · PAUSA'
      : `🏙️ CIUDAD CENTRAL · ${remaining.toFixed(1)}s`;
    ctx.font = '800 13px "Chakra Petch", sans-serif';
    const tw = ctx.measureText(title).width + 20;
    drawRoundedPill(ctx, b.x - tw / 2, b.y - C.CITY_RADIUS - 36, tw, 24, 9, '#0f172a', '#fbbf24', 2);
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, b.x, b.y - C.CITY_RADIUS - 24);

    // Cartel inferior: cuánto paga actualmente a J1 y J2 cada 5s
    const payLabel = `J1 +${C.formatNumber(state.players[1].income)}  |  J2 +${C.formatNumber(state.players[2].income)} / 5s`;
    ctx.font = '800 12px "JetBrains Mono", monospace';
    const pw = ctx.measureText(payLabel).width + 18;
    drawRoundedPill(ctx, b.x - pw / 2, b.y + C.CITY_RADIUS + 14, pw, 22, 8, 'rgba(15, 23, 42, 0.92)', '#f59e0b', 1.8);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(payLabel, b.x, b.y + C.CITY_RADIUS + 25);

    ctx.restore();
  }

  function drawBuildings(ctx, state, timeSec) {
    const frame = Math.floor(timeSec * 4) % 4;

    // Dibujar primero la Ciudad Central o en orden de Y para profundidad 2.5D
    const sorted = state.buildings.slice().sort((a, b) => a.y - b.y);

    for (const b of sorted) {
      if (b.type === 'city') {
        drawCity(ctx, b, state, timeSec);
        continue;
      }

      const pMeta = C.PLAYERS[b.owner] || C.PLAYERS[1];
      const isHoveredTarget = state.drawingRoad && state.drawingRoad.hoverTargetId === b.id;
      const isBuyable = state.selectedTool === 'buy' && b.owner !== state.currentPlayer;

      ctx.save();

      // Resalte si es destino de vía o comprable
      if (isHoveredTarget) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, C.BUILDING_RADIUS + 11, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 197, 94, 0.36)';
        ctx.fill();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (isBuyable) {
        const pulse = 0.5 + 0.5 * Math.sin(timeSec * 8);
        ctx.beginPath();
        ctx.arc(b.x, b.y, C.BUILDING_RADIUS + 8 + pulse * 4, 0, Math.PI * 2);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Base de plataforma del color del jugador
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 20, 32, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 17, 30, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = pMeta.dark;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = b.reachesCity ? '#fde047' : pMeta.ring;
      ctx.stroke();

      // Sprite 16-bit animado del edificio
      const sprite = S.getBuilding(b.type, b.owner, frame + (b.id % 4));
      const sz = b.type === 'cube' || b.type === 'multiply' ? 80 : 76;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, b.x - sz / 2, b.y - sz / 2 - 4, sz, sz);

      // Etiqueta central discreta de operación sobre esquina del edificio
      let tag = '';
      if (b.type === 'mine') tag = `${b.prime}`;
      else if (b.type === 'square') tag = 'x²';
      else if (b.type === 'cube') tag = 'x³';
      else if (b.type === 'multiply') tag = 'A×B';

      ctx.font = '900 12px "JetBrains Mono", monospace';
      const tagW = Math.max(24, ctx.measureText(tag).width + 10);
      drawRoundedPill(ctx, b.x + 16, b.y - 34, tagW, 19, 6, pMeta.color, '#ffffff', 1.8);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, b.x + 16 + tagW / 2, b.y - 24);

      // Cartel superior: cálculo en vivo + estado de conexión a Ciudad Central
      let formulaLabel = b.formula;
      let pillBg = '#0f172a';
      let pillBorder = '#64748b';
      let textCol = '#e2e8f0';

      if (b.deliversDirectlyToCity && b.output > 0) {
        formulaLabel = `🪙 ${b.formula}`;
        pillBg = '#064e3b';
        pillBorder = '#34d399';
        textCol = '#fef08a';
      } else if (b.reachesCity && b.output > 0) {
        formulaLabel = `⚡ ${b.formula}`;
        pillBg = '#1e3a8a';
        pillBorder = '#60a5fa';
        textCol = '#ffffff';
      } else if (b.output > 0) {
        formulaLabel = `⚠ ${b.formula}`;
        pillBg = '#451a03';
        pillBorder = '#f59e0b';
        textCol = '#fde68a';
      }

      ctx.font = '800 12px "JetBrains Mono", monospace';
      const fw = Math.max(54, ctx.measureText(formulaLabel).width + 14);
      drawRoundedPill(ctx, b.x - fw / 2, b.y - C.BUILDING_RADIUS - 27, fw, 20, 7, pillBg, pillBorder, 1.8);
      ctx.fillStyle = textCol;
      ctx.fillText(formulaLabel, b.x, b.y - C.BUILDING_RADIUS - 17);

      // Cartel inferior: precio actual (para compra hostil x2)
      const priceText = `💰 ${C.formatNumber(b.pricePaid)}`;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      const pw = Math.max(44, ctx.measureText(priceText).width + 12);
      drawRoundedPill(ctx, b.x - pw / 2, b.y + C.BUILDING_RADIUS + 2, pw, 18, 6, 'rgba(15, 23, 42, 0.9)', pMeta.ring, 1.4);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(priceText, b.x, b.y + C.BUILDING_RADIUS + 11);

      ctx.restore();
    }
  }

  function updateAndDrawParticles(ctx, state, dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity || 0) * dt;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const s = p.size || 5;
      ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
      ctx.restore();
    }
  }

  function updateAndDrawFloatingTexts(ctx, state, dt) {
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 36 * dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function renderFrame(ctx, canvas, state, view, dt, timeSec) {
    const rect = canvas.parentElement.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Fondo exterior fuera del tablero 16:9
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, rect.width, rect.height);

    ctx.save();
    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);

    drawTerrain(ctx);
    drawRoads(ctx, state, timeSec);
    drawTransports(ctx, state, timeSec);
    drawActiveDrawingRoad(ctx, state);
    drawDeposits(ctx, state, timeSec);
    drawPlacementPreview(ctx, state);
    drawBuildings(ctx, state, timeSec);
    updateAndDrawParticles(ctx, state, dt);
    updateAndDrawFloatingTexts(ctx, state, dt);

    ctx.restore();
  }

  root.PrimoRenderer = {
    renderFrame
  };
})(typeof window !== 'undefined' ? window : globalThis);
