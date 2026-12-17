/**
 * primopolis/js/renderer.js
 * ============================================================================
 * RENDERIZADOR PIXEL ART 16-BIT PARA PRIMOPOLIS (FACTORIZACIÓN EN PRIMOS)
 * - Yacimientos de múltiplos de 2, 3, 5 y 7 con cristales de color por magnitud
 * - Fábricas divisoras ÷2, ÷3, ÷5 y ÷7 con feedback claro (exacta vs error ✗)
 * - Ciudad Central que solo compra números primos (avisa si llega un compuesto)
 * - Transportes diferenciados: vagoneta de compuestos vs camión/convoy de primos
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

  function drawRoadPolyline(ctx, points) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      if (i === 0) ctx.moveTo(points[i].x, points[i].y);
      else ctx.lineTo(points[i].x, points[i].y);
    }
  }

  function getDemolishHoverForRoad(state, roadId) {
    for (const drag of state.activeDrags.values()) {
      if (drag.kind === 'demolish' && drag.hoverRoadId === roadId) {
        return drag;
      }
    }
    return null;
  }

  function drawRoads(ctx, state, timeSec) {
    for (const r of state.roads) {
      const demolishDrag = getDemolishHoverForRoad(state, r.id);
      const streams = r.streams || [];
      const hasP1 = streams.some((s) => s.owner === 1);
      const hasP2 = streams.some((s) => s.owner === 2);

      let laneColor = '#94a3b8';
      if (hasP1 && hasP2) laneColor = '#f59e0b';
      else if (hasP1) laneColor = C.PLAYERS[1].track;
      else if (hasP2) laneColor = C.PLAYERS[2].track;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (demolishDrag) {
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 12);
        drawRoadPolyline(ctx, r.points);
        ctx.strokeStyle = demolishDrag.canDemolish
          ? `rgba(239, 68, 68, ${0.55 + pulse * 0.35})`
          : 'rgba(148, 163, 184, 0.7)';
        ctx.lineWidth = 24;
        ctx.stroke();
      }

      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 15;
      ctx.stroke();

      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 11;
      ctx.stroke();

      const len = r.length || N.polylineLength(r.points);
      const step = 16;
      const count = Math.max(2, Math.floor(len / step));
      for (let i = 1; i < count; i++) {
        const sample = N.samplePolyline(r.points, i / count);
        ctx.save();
        ctx.translate(sample.x, sample.y);
        ctx.rotate(sample.angle);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-2, -6, 4, 12);
        ctx.restore();
      }

      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = laneColor;
      ctx.lineWidth = 5;
      if (!r.deliversToCity && streams.length > 0) {
        ctx.setLineDash([11, 6]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      if (len > 42) {
        const mid = N.samplePolyline(r.points, 0.5);
        ctx.save();
        ctx.translate(mid.x, mid.y);
        ctx.rotate(mid.angle);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-6, -7);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = r.deliversToCity ? '#fde047' : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (demolishDrag) {
        const mid = N.samplePolyline(r.points, 0.5);
        const label = demolishDrag.canDemolish
          ? `J${demolishDrag.playerId} 🧨 SOLTAR PARA DESTRUIR`
          : '🔒 VÍA DE OTRO JUGADOR';
        ctx.font = '800 13px "Chakra Petch", sans-serif';
        const tw = ctx.measureText(label).width + 18;
        drawRoundedPill(
          ctx,
          mid.x - tw / 2,
          mid.y - 34,
          tw,
          24,
          8,
          demolishDrag.canDemolish ? 'rgba(185, 28, 28, 0.94)' : 'rgba(30, 41, 59, 0.92)',
          demolishDrag.canDemolish ? '#fca5a5' : '#94a3b8',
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

  function drawJunctions(ctx, state, timeSec) {
    const frame = Math.floor(timeSec * 3) % 2;
    const sprite = S.getJunction(frame);

    for (const j of state.junctions) {
      let highlighted = false;
      for (const drag of state.activeDrags.values()) {
        if (drag.kind === 'road' && drag.hoverTarget && drag.hoverTarget.nodeId === j.id) {
          highlighted = true;
          break;
        }
      }
      ctx.save();
      if (highlighted) {
        ctx.beginPath();
        ctx.arc(j.x, j.y, C.JUNCTION_RADIUS + 8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 197, 94, 0.4)';
        ctx.fill();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, j.x - 16, j.y - 16, 32, 32);
      ctx.restore();
    }
  }

  function drawTransports(ctx, state, timeSec) {
    const trFrame = Math.floor(timeSec * 7) % 2;

    for (const r of state.roads) {
      const streams = r.streams || [];
      if (streams.length === 0) continue;

      const len = r.length || N.polylineLength(r.points);
      if (len < 36) continue;

      const visibleStreams = streams.slice(0, 4);
      const speedPx = r.deliversToCity ? 86 : 56;
      const copiesPerStream = visibleStreams.length === 1
        ? Math.max(1, Math.min(3, Math.floor(len / 180) + 1))
        : 1;

      const totalVehicles = visibleStreams.length * copiesPerStream;
      let idx = 0;

      for (const s of visibleStreams) {
        const sprite = S.getTransport(s.owner, s.value, trFrame, s.isPrime);
        for (let c = 0; c < copiesPerStream; c++) {
          const phase = ((timeSec * speedPx) / len + idx / totalVehicles + (r.id * 0.13)) % 1;
          const u = 0.1 + phase * 0.8;
          const pos = N.samplePolyline(r.points, u);

          ctx.save();
          ctx.translate(pos.x, pos.y);
          ctx.rotate(pos.angle);
          ctx.imageSmoothingEnabled = false;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.beginPath();
          ctx.ellipse(0, 6, 15, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          if (Math.abs(pos.angle) > Math.PI / 2) {
            ctx.scale(1, -1);
          }
          ctx.drawImage(sprite, -22, -14, 44, 28);
          ctx.restore();

          if (c === 0) {
            const valText = s.isPrime ? `★${C.formatNumber(s.value)}` : C.formatNumber(s.value);
            ctx.save();
            ctx.font = '800 11px "JetBrains Mono", monospace';
            const tw = Math.max(26, ctx.measureText(valText).width + 10);
            drawRoundedPill(
              ctx,
              pos.x - tw / 2,
              pos.y - 28,
              tw,
              16,
              6,
              s.isPrime ? 'rgba(6, 78, 59, 0.94)' : 'rgba(15, 23, 42, 0.88)',
              s.isPrime ? '#fde047' : C.PLAYERS[s.owner].ring,
              1.6
            );
            ctx.fillStyle = s.isPrime ? '#fef08a' : '#e2e8f0';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(valText, pos.x, pos.y - 20);
            ctx.restore();
          }
          idx++;
        }
      }
    }
  }

  function drawDeposits(ctx, state, timeSec) {
    const depFrame = Math.floor(timeSec * 3) % 2;
    let someoneDraggingMine = false;
    for (const drag of state.activeDrags.values()) {
      if (drag.kind === 'place-mine') {
        someoneDraggingMine = true;
        break;
      }
    }

    for (const d of state.deposits) {
      if (d.mineId) continue;

      const crystal = S.getPrimeCrystalColor(d.value);
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4 + d.id);

      let hoveredByDrag = null;
      for (const drag of state.activeDrags.values()) {
        if (drag.kind === 'place-mine' && drag.hoverDepositId === d.id) {
          hoveredByDrag = drag;
          break;
        }
      }

      ctx.save();

      ctx.beginPath();
      ctx.arc(d.x, d.y + 4, C.DEPOSIT_RADIUS + (someoneDraggingMine ? 6 + pulse * 4 : 2), 0, Math.PI * 2);
      if (hoveredByDrag) {
        ctx.fillStyle = hoveredByDrag.isValid ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)';
        ctx.fill();
        ctx.strokeStyle = hoveredByDrag.isValid ? '#4ade80' : '#f87171';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.fillStyle = someoneDraggingMine ? 'rgba(253, 224, 71, 0.24)' : 'rgba(15, 23, 42, 0.16)';
        ctx.fill();
        if (someoneDraggingMine) {
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.45 + pulse * 0.45})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      const sprite = S.getDeposit(d.value, depFrame);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, d.x - 34, d.y - 36, 68, 68);

      // Etiqueta superior con el número compuesto del yacimiento
      const valStr = String(d.value);
      ctx.font = '900 15px "JetBrains Mono", monospace';
      const vw = Math.max(40, ctx.measureText(valStr).width + 14);
      drawRoundedPill(ctx, d.x - vw / 2, d.y - 44, vw, 22, 7, '#0f172a', crystal.mid, 2);
      ctx.fillStyle = crystal.hi;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(valStr, d.x, d.y - 33);

      // Coste de construir la mina debajo
      const cost = C.getMineCost(d.value);
      const costText = `⛏ ${cost}`;
      ctx.font = '800 11px "JetBrains Mono", monospace';
      const cw = Math.max(42, ctx.measureText(costText).width + 12);
      drawRoundedPill(ctx, d.x - cw / 2, d.y + 24, cw, 18, 6, 'rgba(15, 23, 42, 0.88)', '#d97706', 1.5);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(costText, d.x, d.y + 33);

      ctx.restore();
    }
  }

  function drawCity(ctx, b, state, timeSec) {
    const frame = Math.floor(timeSec * 3.5) % 4;
    const sprite = S.getCity(frame);
    let isHoveredTarget = false;
    for (const drag of state.activeDrags.values()) {
      if (drag.kind === 'road' && drag.hoverTarget && drag.hoverTarget.nodeId === b.id) {
        isHoveredTarget = true;
        break;
      }
    }

    const payoutRatio = Math.max(0, Math.min(1, state.payoutElapsed / C.PAYOUT_INTERVAL_SEC));
    const flash = Math.max(0, state.cityPayoutFlash || 0);

    ctx.save();

    if (flash > 0) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, C.CITY_RADIUS + 14 + (1 - flash) * 34, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(253, 224, 71, ${flash * 0.9})`;
      ctx.lineWidth = 6 * flash;
      ctx.stroke();
    }

    if (isHoveredTarget) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, C.CITY_RADIUS + 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.34)';
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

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

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, b.x - 62, b.y - 68, 124, 124);

    const remaining = Math.max(0, C.PAYOUT_INTERVAL_SEC - state.payoutElapsed);
    const title = state.paused
      ? '🏙️ CIUDAD (SOLO PRIMOS) · PAUSA'
      : `🏙️ CIUDAD (SOLO PRIMOS) · ${remaining.toFixed(1)}s`;
    ctx.font = '800 12px "Chakra Petch", sans-serif';
    const tw = ctx.measureText(title).width + 18;
    drawRoundedPill(ctx, b.x - tw / 2, b.y - C.CITY_RADIUS - 36, tw, 24, 9, '#0f172a', '#fbbf24', 2);
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, b.x, b.y - C.CITY_RADIUS - 24);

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
    const sorted = state.buildings.slice().sort((a, b) => a.y - b.y);

    for (const b of sorted) {
      if (b.type === 'city') {
        drawCity(ctx, b, state, timeSec);
        continue;
      }

      const pMeta = C.PLAYERS[b.owner] || C.PLAYERS[1];
      let isHoveredRoadTarget = false;
      let buyHoverDrag = null;
      for (const drag of state.activeDrags.values()) {
        if (drag.kind === 'road' && drag.hoverTarget && drag.hoverTarget.nodeId === b.id) {
          isHoveredRoadTarget = true;
        }
        if (drag.kind === 'buy' && drag.hoverBuildingId === b.id) {
          buyHoverDrag = drag;
        }
      }

      ctx.save();

      if (isHoveredRoadTarget) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, C.BUILDING_RADIUS + 11, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 197, 94, 0.36)';
        ctx.fill();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (buyHoverDrag) {
        const pulse = 0.5 + 0.5 * Math.sin(timeSec * 10);
        ctx.beginPath();
        ctx.arc(b.x, b.y, C.BUILDING_RADIUS + 10 + pulse * 4, 0, Math.PI * 2);
        ctx.fillStyle = buyHoverDrag.canAfford ? 'rgba(251, 191, 36, 0.32)' : 'rgba(239, 68, 68, 0.3)';
        ctx.fill();
        ctx.strokeStyle = buyHoverDrag.canAfford ? '#fde047' : '#f87171';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 20, 32, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 17, 30, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = pMeta.dark;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = b.deliversDirectlyToCity ? '#fde047' : (b.divisionError || b.rejectedByCity ? '#f87171' : pMeta.ring);
      ctx.stroke();

      const sprite = S.getBuilding(b.type, b.owner, frame + (b.id % 4));
      const sz = b.type === 'div5' || b.type === 'div7' ? 80 : 76;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, b.x - sz / 2, b.y - sz / 2 - 4, sz, sz);

      // Etiqueta de esquina: número de la mina o divisor de la fábrica
      let tag = '';
      if (b.type === 'mine') tag = String(b.value);
      else if (C.FACTORY_DIVISORS[b.type]) tag = `÷${C.FACTORY_DIVISORS[b.type]}`;

      ctx.font = '900 12px "JetBrains Mono", monospace';
      const tagW = Math.max(26, ctx.measureText(tag).width + 10);
      drawRoundedPill(ctx, b.x + 14, b.y - 34, tagW, 19, 6, pMeta.color, '#ffffff', 1.8);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, b.x + 14 + tagW / 2, b.y - 24);

      // Etiqueta superior de estado matemático
      let formulaLabel = b.formula;
      let pillBg = '#0f172a';
      let pillBorder = '#64748b';
      let textCol = '#e2e8f0';

      if (b.divisionError) {
        formulaLabel = `⛔ ${b.formula}`;
        pillBg = '#7f1d1d';
        pillBorder = '#f87171';
        textCol = '#fee2e2';
      } else if (b.rejectedByCity) {
        formulaLabel = `🚫 ${b.formula} (no primo)`;
        pillBg = '#7c2d12';
        pillBorder = '#fb923c';
        textCol = '#ffedd5';
      } else if (b.deliversDirectlyToCity && b.outputIsPrime) {
        formulaLabel = `🪙 ${b.formula} ★`;
        pillBg = '#064e3b';
        pillBorder = '#34d399';
        textCol = '#fef08a';
      } else if (b.outputIsPrime && b.output > 0) {
        formulaLabel = `★ ${b.formula} (primo)`;
        pillBg = '#1e3a8a';
        pillBorder = '#fde047';
        textCol = '#fef9c3';
      } else if (b.output > 0) {
        formulaLabel = `⚙ ${b.formula}`;
        pillBg = '#1e293b';
        pillBorder = '#94a3b8';
        textCol = '#f1f5f9';
      }

      ctx.font = '800 12px "JetBrains Mono", monospace';
      const fw = Math.max(54, ctx.measureText(formulaLabel).width + 14);
      drawRoundedPill(ctx, b.x - fw / 2, b.y - C.BUILDING_RADIUS - 27, fw, 20, 7, pillBg, pillBorder, 1.8);
      ctx.fillStyle = textCol;
      ctx.fillText(formulaLabel, b.x, b.y - C.BUILDING_RADIUS - 17);

      // Precio de compra hostil debajo
      const priceText = `💰 ${C.formatNumber(b.pricePaid)}`;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      const pw = Math.max(44, ctx.measureText(priceText).width + 12);
      drawRoundedPill(ctx, b.x - pw / 2, b.y + C.BUILDING_RADIUS + 2, pw, 18, 6, 'rgba(15, 23, 42, 0.9)', pMeta.ring, 1.4);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(priceText, b.x, b.y + C.BUILDING_RADIUS + 11);

      ctx.restore();
    }
  }

  function drawActiveDrags(ctx, state) {
    for (const drag of state.activeDrags.values()) {
      const pMeta = C.PLAYERS[drag.playerId] || C.PLAYERS[1];

      if (drag.kind === 'road') {
        if (!drag.points || drag.points.length < 2) continue;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        drawRoadPolyline(ctx, drag.points);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.lineWidth = 12;
        ctx.stroke();

        drawRoadPolyline(ctx, drag.points);
        ctx.strokeStyle = drag.isValid ? '#22c55e' : '#ef4444';
        ctx.lineWidth = 7;
        ctx.setLineDash([12, 8]);
        ctx.stroke();
        ctx.setLineDash([]);

        if (drag.hoverTarget && drag.hoverTarget.kind === 'road-snap') {
          const sp = drag.hoverTarget.point;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 16, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(34, 197, 94, 0.45)';
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        const lastPt = drag.points[drag.points.length - 1];
        let label = `J${drag.playerId} · 🛤️ Coste: ${drag.cost}`;
        if (!drag.isValid) {
          label = `⛔ ${drag.invalidReason || 'Bloqueado'}`;
        } else if (drag.hoverTarget && drag.hoverTarget.kind === 'road-snap') {
          label = `J${drag.playerId} · 🔀 Empalme · Coste: ${drag.cost}`;
        } else if (drag.hoverTarget && drag.hoverTarget.kind === 'city') {
          label = `J${drag.playerId} · 🏙️ Vender Primos · Coste: ${drag.cost}`;
        }

        ctx.font = '800 13px "Chakra Petch", sans-serif';
        const w = ctx.measureText(label).width + 20;
        drawRoundedPill(
          ctx,
          lastPt.x - w / 2,
          lastPt.y - 50,
          w,
          26,
          9,
          drag.isValid ? 'rgba(6, 78, 59, 0.94)' : 'rgba(153, 27, 27, 0.94)',
          drag.isValid ? pMeta.ring : '#fca5a5',
          2
        );
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lastPt.x, lastPt.y - 37);
        ctx.restore();
        continue;
      }

      const pt = drag.worldPt;
      if (!pt || pt.x < -60 || pt.x > C.WORLD_W + 60 || pt.y < -60 || pt.y > C.WORLD_H + 60) continue;

      ctx.save();
      if (drag.kind === 'place-factory' || drag.kind === 'place-mine') {
        const snapPt = drag.snapPt || pt;
        const ok = drag.isValid;
        const type = drag.kind === 'place-mine' ? 'mine' : drag.factoryType;

        ctx.beginPath();
        ctx.arc(snapPt.x, snapPt.y, C.BUILDING_RADIUS + 6, 0, Math.PI * 2);
        ctx.fillStyle = ok ? 'rgba(34, 197, 94, 0.28)' : 'rgba(239, 68, 68, 0.3)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ok ? pMeta.ring : '#f87171';
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = 0.85;
        const sprite = S.getBuilding(type, drag.playerId, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sprite, snapPt.x - 40, snapPt.y - 44, 80, 80);
        ctx.globalAlpha = 1;

        const label = ok
          ? `J${drag.playerId} · Soltar (-${drag.cost})`
          : `J${drag.playerId} · ${drag.reason || 'Posición no válida'}`;
        ctx.font = '800 13px "Chakra Petch", sans-serif';
        const tw = ctx.measureText(label).width + 18;
        drawRoundedPill(
          ctx,
          snapPt.x - tw / 2,
          snapPt.y - 68,
          tw,
          25,
          8,
          ok ? pMeta.dark : 'rgba(153, 27, 27, 0.94)',
          ok ? pMeta.ring : '#fca5a5',
          2
        );
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, snapPt.x, snapPt.y - 55);
      } else if (drag.kind === 'demolish') {
        const icon = S.getToolIcon('demolish', drag.playerId);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(icon, pt.x - 22, pt.y - 22, 44, 44);
      } else if (drag.kind === 'buy') {
        const icon = S.getToolIcon('buy', drag.playerId);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(icon, pt.x - 22, pt.y - 22, 44, 44);
        if (drag.hoverBuildingId) {
          const label = drag.canAfford
            ? `J${drag.playerId} 💰 Soltar para comprar (-${C.formatNumber(drag.newPrice)})`
            : `J${drag.playerId} ⛔ Faltan monedas (${C.formatNumber(drag.newPrice)})`;
          ctx.font = '800 13px "Chakra Petch", sans-serif';
          const tw = ctx.measureText(label).width + 18;
          drawRoundedPill(
            ctx,
            pt.x - tw / 2,
            pt.y - 46,
            tw,
            25,
            8,
            drag.canAfford ? 'rgba(146, 64, 14, 0.95)' : 'rgba(153, 27, 27, 0.95)',
            drag.canAfford ? '#fde047' : '#fca5a5',
            2
          );
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, pt.x, pt.y - 33);
        }
      }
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

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, rect.width, rect.height);

    ctx.save();
    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);

    drawTerrain(ctx);
    drawRoads(ctx, state, timeSec);
    drawJunctions(ctx, state, timeSec);
    drawTransports(ctx, state, timeSec);
    drawDeposits(ctx, state, timeSec);
    drawBuildings(ctx, state, timeSec);
    drawActiveDrags(ctx, state);
    updateAndDrawParticles(ctx, state, dt);
    updateAndDrawFloatingTexts(ctx, state, dt);

    ctx.restore();
  }

  root.PrimoRenderer = {
    renderFrame
  };
})(typeof window !== 'undefined' ? window : globalThis);
