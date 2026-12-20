/**
 * primopolis/js/renderer.js
 * ============================================================================
 * RENDERIZADOR HD STEAMPUNK VICTORIANO PARA PRIMOPOLIS (FACTORIZACIÓN EN PRIMOS)
 * - Mapa cartográfico victoriano de latón y pergamino con engranajes giratorios
 * - Vías férreas remachadas con traviesas de roble, raíles de bronce y conducto de vapor
 * - Nubes de vapor animadas saliendo de minas, fábricas divisoras y locomotoras
 * - Ciudadela Central con relojería animada y manómetro circular de pago cada 5 s
 * - Placas matemáticas remachadas en latón y caoba de alto contraste para pizarra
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

  function drawSpinningGear(ctx, cx, cy, rOuter, rInner, teeth, angle, fill, stroke) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const pts = [
        [a0, rInner],
        [a0 + step * 0.22, rInner],
        [a0 + step * 0.34, rOuter],
        [a0 + step * 0.66, rOuter],
        [a0 + step * 0.78, rInner]
      ];
      pts.forEach(([a, r], idx) => {
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0 && idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, rInner * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawSteamPuffs(ctx, ox, oy, timeSec, seed, scale) {
    const s = scale || 1;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const p = ((timeSec * 0.55 + seed * 0.27 + i * 0.33) % 1 + 1) % 1;
      const px = ox + Math.sin(p * 5 + seed) * 9 * s + p * 12 * s;
      const py = oy - p * 38 * s;
      const rad = (5 + p * 12) * s;
      const alpha = Math.sin(p * Math.PI) * 0.52;
      ctx.fillStyle = `rgba(255, 250, 238, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTerrain(ctx) {
    const terrain = S.getTerrain(C.WORLD_W, C.WORLD_H, C.CITY_POS);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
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

      let laneColor = '#8f7d65';
      if (hasP1 && hasP2) laneColor = '#f5be41';
      else if (hasP1) laneColor = '#3b82f6';
      else if (hasP2) laneColor = '#dc4437';

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (demolishDrag) {
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 12);
        drawRoadPolyline(ctx, r.points);
        ctx.strokeStyle = demolishDrag.canDemolish
          ? `rgba(220, 38, 38, ${0.55 + pulse * 0.35})`
          : 'rgba(148, 163, 184, 0.7)';
        ctx.lineWidth = 26;
        ctx.stroke();
      }

      // Balasto oscuro de vía férrea victoriana
      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = '#332215';
      ctx.lineWidth = 17;
      ctx.stroke();

      // Raíles metálicos de bronce/acero
      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = '#c4a678';
      ctx.lineWidth = 12;
      ctx.stroke();

      // Traviesas de roble remachadas
      const len = r.length || N.polylineLength(r.points);
      const step = 15;
      const count = Math.max(2, Math.floor(len / step));
      for (let i = 1; i < count; i++) {
        const sample = N.samplePolyline(r.points, i / count);
        ctx.save();
        ctx.translate(sample.x, sample.y);
        ctx.rotate(sample.angle);
        ctx.fillStyle = '#5c3416';
        ctx.fillRect(-2.2, -7.5, 4.4, 15);
        ctx.fillStyle = '#e8be66';
        ctx.fillRect(-1, -5.5, 2, 2);
        ctx.fillRect(-1, 3.5, 2, 2);
        ctx.restore();
      }

      // Conducto central de vapor/éter en el color del jugador
      drawRoadPolyline(ctx, r.points);
      ctx.strokeStyle = laneColor;
      ctx.lineWidth = 5;
      if (!r.deliversToCity && streams.length > 0) {
        ctx.setLineDash([11, 6]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Flecha direccional de latón
      if (len > 42) {
        const mid = N.samplePolyline(r.points, 0.5);
        ctx.save();
        ctx.translate(mid.x, mid.y);
        ctx.rotate(mid.angle);
        ctx.fillStyle = '#291a0e';
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-6, -8);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = r.deliversToCity ? '#ffe078' : '#f7ead0';
        ctx.beginPath();
        ctx.moveTo(7.5, 0);
        ctx.lineTo(-4, -5);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (demolishDrag) {
        const mid = N.samplePolyline(r.points, 0.5);
        const label = demolishDrag.canDemolish
          ? `J${demolishDrag.playerId} 🧨 SOLTAR PARA DEMOLER`
          : '🔒 VÍA DE OTRO GREMIO';
        ctx.font = '800 13px "Chakra Petch", sans-serif';
        const tw = ctx.measureText(label).width + 18;
        drawRoundedPill(
          ctx,
          mid.x - tw / 2,
          mid.y - 34,
          tw,
          24,
          8,
          demolishDrag.canDemolish ? 'rgba(153, 27, 27, 0.95)' : 'rgba(42, 29, 20, 0.94)',
          demolishDrag.canDemolish ? '#fca5a5' : '#c89646',
          2
        );
        ctx.fillStyle = '#fff9ec';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, mid.x, mid.y - 22);
      }

      ctx.restore();
    }
  }

  function drawJunctions(ctx, state, timeSec) {
    const sprite = S.getJunction(0);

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
        ctx.arc(j.x, j.y, C.JUNCTION_RADIUS + 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(45, 168, 108, 0.36)';
        ctx.fill();
        ctx.strokeStyle = '#52e09b';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.translate(j.x, j.y);
      ctx.rotate(timeSec * 0.55 + j.id);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprite, -18, -18, 36, 36);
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

          // Pequeña nube de vapor tras locomotoras de números primos
          if (s.isPrime) {
            const backX = pos.x - Math.cos(pos.angle) * 14;
            const backY = pos.y - Math.sin(pos.angle) * 14 - 8;
            const puffA = 0.32 + 0.15 * Math.sin(timeSec * 8 + idx);
            ctx.save();
            ctx.fillStyle = `rgba(255, 250, 238, ${puffA.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(backX, backY, 6, 0, Math.PI * 2);
            ctx.arc(backX - Math.cos(pos.angle) * 9, backY - 4, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          ctx.save();
          ctx.translate(pos.x, pos.y);
          ctx.rotate(pos.angle);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          ctx.fillStyle = 'rgba(40, 24, 12, 0.36)';
          ctx.beginPath();
          ctx.ellipse(0, 7, 18, 6, 0, 0, Math.PI * 2);
          ctx.fill();

          const bounce = Math.sin(timeSec * 16 + idx * 2) * 1.1;
          if (Math.abs(pos.angle) > Math.PI / 2) {
            ctx.scale(1, -1);
          }
          ctx.drawImage(sprite, -25, -17 + bounce, 50, 32);
          ctx.restore();

          if (c === 0) {
            const valText = s.isPrime ? `★${C.formatNumber(s.value)}` : C.formatNumber(s.value);
            ctx.save();
            ctx.font = '800 11px "JetBrains Mono", monospace';
            const tw = Math.max(28, ctx.measureText(valText).width + 10);
            drawRoundedPill(
              ctx,
              pos.x - tw / 2,
              pos.y - 30,
              tw,
              17,
              6,
              s.isPrime ? 'rgba(18, 68, 56, 0.95)' : 'rgba(34, 23, 15, 0.92)',
              s.isPrime ? '#f5d26b' : '#c89646',
              1.6
            );
            ctx.fillStyle = s.isPrime ? '#fff6c4' : '#f7ead0';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(valText, pos.x, pos.y - 21.5);
            ctx.restore();
          }
          idx++;
        }
      }
    }
  }

  function drawDeposits(ctx, state, timeSec) {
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
      ctx.arc(d.x, d.y + 4, C.DEPOSIT_RADIUS + (someoneDraggingMine ? 7 + pulse * 4 : 3), 0, Math.PI * 2);
      if (hoveredByDrag) {
        ctx.fillStyle = hoveredByDrag.isValid ? 'rgba(45, 168, 108, 0.34)' : 'rgba(220, 38, 38, 0.34)';
        ctx.fill();
        ctx.strokeStyle = hoveredByDrag.isValid ? '#52e09b' : '#f87171';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.fillStyle = someoneDraggingMine ? 'rgba(245, 198, 72, 0.28)' : 'rgba(48, 31, 16, 0.18)';
        ctx.fill();
        if (someoneDraggingMine) {
          ctx.strokeStyle = `rgba(245, 200, 82, ${0.5 + pulse * 0.45})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }

      const sprite = S.getDeposit(d.value, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const bob = Math.sin(timeSec * 2.5 + d.id) * 1.5;
      ctx.drawImage(sprite, d.x - 36, d.y - 38 + bob, 72, 72);

      // Placa superior de latón con el número compuesto
      const valStr = String(d.value);
      ctx.font = '900 15px "JetBrains Mono", monospace';
      const vw = Math.max(42, ctx.measureText(valStr).width + 16);
      drawRoundedPill(ctx, d.x - vw / 2, d.y - 46, vw, 23, 7, '#261a11', crystal.mid, 2.2);
      ctx.fillStyle = crystal.hi;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(valStr, d.x, d.y - 34.5);

      // Coste de construir la mina debajo
      const cost = C.getMineCost(d.value);
      const costText = `⛏ ${cost}`;
      ctx.font = '800 11px "JetBrains Mono", monospace';
      const cw = Math.max(44, ctx.measureText(costText).width + 12);
      drawRoundedPill(ctx, d.x - cw / 2, d.y + 25, cw, 19, 6, 'rgba(34, 22, 13, 0.92)', '#d49a3a', 1.6);
      ctx.fillStyle = '#fde6a6';
      ctx.fillText(costText, d.x, d.y + 34.5);

      ctx.restore();
    }
  }

  function drawCity(ctx, b, state, timeSec) {
    const sprite = S.getCity(0);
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

    // Engranajes de bronce girando bajo la Ciudadela Central
    const spinSpeed = state.paused ? 0 : (0.4 + payoutRatio * 0.5);
    drawSpinningGear(ctx, b.x - 58, b.y + 10, 26, 20, 10, timeSec * spinSpeed, 'rgba(186, 130, 44, 0.85)', '#3a2412');
    drawSpinningGear(ctx, b.x + 58, b.y + 10, 26, 20, 10, -timeSec * spinSpeed, 'rgba(186, 130, 44, 0.85)', '#3a2412');
    drawSpinningGear(ctx, b.x, b.y - 46, 22, 17, 9, timeSec * spinSpeed * 1.2, 'rgba(205, 148, 56, 0.85)', '#3a2412');

    if (flash > 0) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, C.CITY_RADIUS + 16 + (1 - flash) * 38, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(253, 224, 110, ${flash * 0.92})`;
      ctx.lineWidth = 7 * flash;
      ctx.stroke();
    }

    if (isHoveredTarget) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, C.CITY_RADIUS + 16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(45, 168, 108, 0.34)';
      ctx.fill();
      ctx.strokeStyle = '#52e09b';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Manómetro circular de latón alrededor de la Ciudadela (ciclo de 5s)
    ctx.beginPath();
    ctx.arc(b.x, b.y, C.CITY_RADIUS + 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(42, 26, 14, 0.78)';
    ctx.lineWidth = 9;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
      b.x,
      b.y,
      C.CITY_RADIUS + 8,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * payoutRatio
    );
    ctx.strokeStyle = state.paused ? '#9c8b78' : '#f5c344';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Vapor suave desde la cúpula de la ciudadela
    if (!state.paused) {
      drawSteamPuffs(ctx, b.x - 36, b.y - 44, timeSec, 1.2, 0.72);
      drawSteamPuffs(ctx, b.x + 36, b.y - 44, timeSec, 3.8, 0.72);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sprite, b.x - 68, b.y - 72, 136, 136);

    const remaining = Math.max(0, C.PAYOUT_INTERVAL_SEC - state.payoutElapsed);
    const title = state.paused
      ? '⚙ CIUDADELA (SOLO PRIMOS) · PAUSA'
      : `⚙ CIUDADELA (SOLO PRIMOS) · ${remaining.toFixed(1)}s`;
    ctx.font = '800 12px "Chakra Petch", sans-serif';
    const tw = ctx.measureText(title).width + 20;
    drawRoundedPill(ctx, b.x - tw / 2, b.y - C.CITY_RADIUS - 39, tw, 25, 9, '#24170e', '#e5b246', 2.2);
    ctx.fillStyle = '#fff2c2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, b.x, b.y - C.CITY_RADIUS - 26.5);

    const payLabel = `J1 +${C.formatNumber(state.players[1].income)}  |  J2 +${C.formatNumber(state.players[2].income)} / 5s`;
    ctx.font = '800 12px "JetBrains Mono", monospace';
    const pw = ctx.measureText(payLabel).width + 20;
    drawRoundedPill(ctx, b.x - pw / 2, b.y + C.CITY_RADIUS + 15, pw, 23, 8, 'rgba(34, 22, 13, 0.94)', '#d99e38', 1.8);
    ctx.fillStyle = '#fde6a6';
    ctx.fillText(payLabel, b.x, b.y + C.CITY_RADIUS + 26.5);

    ctx.restore();
  }

  function drawBuildings(ctx, state, timeSec) {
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
        ctx.arc(b.x, b.y, C.BUILDING_RADIUS + 12, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(45, 168, 108, 0.36)';
        ctx.fill();
        ctx.strokeStyle = '#52e09b';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (buyHoverDrag) {
        const pulse = 0.5 + 0.5 * Math.sin(timeSec * 10);
        ctx.beginPath();
        ctx.arc(b.x, b.y, C.BUILDING_RADIUS + 10 + pulse * 4, 0, Math.PI * 2);
        ctx.fillStyle = buyHoverDrag.canAfford ? 'rgba(245, 195, 68, 0.34)' : 'rgba(220, 38, 38, 0.3)';
        ctx.fill();
        ctx.strokeStyle = buyHoverDrag.canAfford ? '#fde078' : '#f87171';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Base remachada de latón + sombra cálida
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 22, 34, 14, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(38, 22, 10, 0.45)';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 18, 32, 12, 0, 0, Math.PI * 2);
      ctx.fillStyle = pMeta.dark;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = b.deliversDirectlyToCity ? '#f5d26b' : (b.divisionError || b.rejectedByCity ? '#f87171' : '#c89646');
      ctx.stroke();

      // Vapor activo saliendo de chimeneas si produce salida
      if (!state.paused && (b.type === 'mine' || b.output > 0)) {
        const chimneyOffX = b.type === 'mine' ? 18 : (b.type === 'div5' ? 18 : -16);
        drawSteamPuffs(ctx, b.x + chimneyOffX, b.y - 34, timeSec, b.id * 1.7, 0.72);
      }

      const sprite = S.getBuilding(b.type, b.owner, 0);
      const sz = b.type === 'div5' || b.type === 'div7' ? 84 : 80;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprite, b.x - sz / 2, b.y - sz / 2 - 4, sz, sz);

      // Placa lateral de bronce: valor de mina o divisor de fábrica
      let tag = '';
      if (b.type === 'mine') tag = String(b.value);
      else if (C.FACTORY_DIVISORS[b.type]) tag = `÷${C.FACTORY_DIVISORS[b.type]}`;

      ctx.font = '900 12px "JetBrains Mono", monospace';
      const tagW = Math.max(28, ctx.measureText(tag).width + 10);
      drawRoundedPill(ctx, b.x + 14, b.y - 35, tagW, 20, 6, pMeta.color, '#f7dc88', 1.8);
      ctx.fillStyle = '#fffdf7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, b.x + 14 + tagW / 2, b.y - 25);

      // Placa superior de estado matemático
      let formulaLabel = b.formula;
      let pillBg = '#241810';
      let pillBorder = '#b88a44';
      let textCol = '#f7ead0';

      if (b.divisionError) {
        formulaLabel = `⛔ ${b.formula}`;
        pillBg = '#781d1d';
        pillBorder = '#fca5a5';
        textCol = '#fee2e2';
      } else if (b.rejectedByCity) {
        formulaLabel = `🚫 ${b.formula} (no primo)`;
        pillBg = '#7c2d12';
        pillBorder = '#fdba74';
        textCol = '#ffedd5';
      } else if (b.deliversDirectlyToCity && b.outputIsPrime) {
        formulaLabel = `🪙 ${b.formula} ★`;
        pillBg = '#144d3e';
        pillBorder = '#52e09b';
        textCol = '#fff6c4';
      } else if (b.outputIsPrime && b.output > 0) {
        formulaLabel = `★ ${b.formula} (primo)`;
        pillBg = '#1d3b6b';
        pillBorder = '#f5d26b';
        textCol = '#fff8d6';
      } else if (b.output > 0) {
        formulaLabel = `⚙ ${b.formula}`;
        pillBg = '#2b1e14';
        pillBorder = '#d4a14c';
        textCol = '#fff4de';
      }

      ctx.font = '800 12px "JetBrains Mono", monospace';
      const fw = Math.max(56, ctx.measureText(formulaLabel).width + 16);
      drawRoundedPill(ctx, b.x - fw / 2, b.y - C.BUILDING_RADIUS - 29, fw, 21, 7, pillBg, pillBorder, 1.8);
      ctx.fillStyle = textCol;
      ctx.fillText(formulaLabel, b.x, b.y - C.BUILDING_RADIUS - 18.5);

      // Precio de compra hostil debajo
      const priceText = `💰 ${C.formatNumber(b.pricePaid)}`;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      const pw = Math.max(46, ctx.measureText(priceText).width + 12);
      drawRoundedPill(ctx, b.x - pw / 2, b.y + C.BUILDING_RADIUS + 3, pw, 19, 6, 'rgba(34, 22, 13, 0.92)', '#c89646', 1.5);
      ctx.fillStyle = '#fde6a6';
      ctx.fillText(priceText, b.x, b.y + C.BUILDING_RADIUS + 12.5);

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
        ctx.strokeStyle = 'rgba(36, 22, 12, 0.7)';
        ctx.lineWidth = 13;
        ctx.stroke();

        drawRoadPolyline(ctx, drag.points);
        ctx.strokeStyle = drag.isValid ? '#4ade80' : '#ef4444';
        ctx.lineWidth = 7;
        ctx.setLineDash([12, 8]);
        ctx.stroke();
        ctx.setLineDash([]);

        if (drag.hoverTarget && drag.hoverTarget.kind === 'road-snap') {
          const sp = drag.hoverTarget.point;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 16, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(45, 168, 108, 0.45)';
          ctx.fill();
          ctx.strokeStyle = '#fde078';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        const lastPt = drag.points[drag.points.length - 1];
        let label = `J${drag.playerId} · 🛤️ Coste: ${drag.cost}`;
        if (!drag.isValid) {
          label = `⛔ ${drag.invalidReason || 'Bloqueado'}`;
        } else if (drag.hoverTarget && drag.hoverTarget.kind === 'road-snap') {
          label = `J${drag.playerId} · ⚙ Empalme · Coste: ${drag.cost}`;
        } else if (drag.hoverTarget && drag.hoverTarget.kind === 'city') {
          label = `J${drag.playerId} · 🏛️ Vender Primos · Coste: ${drag.cost}`;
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
          drag.isValid ? 'rgba(18, 68, 56, 0.95)' : 'rgba(153, 27, 27, 0.95)',
          drag.isValid ? '#f5d26b' : '#fca5a5',
          2
        );
        ctx.fillStyle = '#fff9ec';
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
        ctx.arc(snapPt.x, snapPt.y, C.BUILDING_RADIUS + 7, 0, Math.PI * 2);
        ctx.fillStyle = ok ? 'rgba(45, 168, 108, 0.28)' : 'rgba(220, 38, 38, 0.3)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ok ? '#f5d26b' : '#f87171';
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = 0.88;
        const sprite = S.getBuilding(type, drag.playerId, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(sprite, snapPt.x - 42, snapPt.y - 46, 84, 84);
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
          ok ? '#f5d26b' : '#fca5a5',
          2
        );
        ctx.fillStyle = '#fff9ec';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, snapPt.x, snapPt.y - 55);
      } else if (drag.kind === 'demolish') {
        const icon = S.getToolIcon('demolish', drag.playerId);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(icon, pt.x - 24, pt.y - 24, 48, 48);
      } else if (drag.kind === 'buy') {
        const icon = S.getToolIcon('buy', drag.playerId);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(icon, pt.x - 24, pt.y - 24, 48, 48);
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
            drag.canAfford ? '#fde078' : '#fca5a5',
            2
          );
          ctx.fillStyle = '#fff9ec';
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
      const r = (p.size || 5) * 0.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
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
      ctx.strokeStyle = 'rgba(34, 21, 11, 0.94)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function renderFrame(ctx, canvas, state, view, dt, timeSec) {
    const rect = canvas.parentElement.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    ctx.fillStyle = '#1b130d';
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
