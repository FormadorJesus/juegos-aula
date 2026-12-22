/**
 * vapor_europa/js/renderer.js
 * ============================================================================
 * RENDERIZADOR CARTOGRÁFICO STEAMPUNK DE EUROPA (HTML5 CANVAS HIGH-DPI)
 * ============================================================================
 * Dibuja:
 *  - Fondo cartográfico pre-renderizado: océano sepia con rosa de los vientos,
 *    líneas loxodrómicas, costas europeas con sombreado de pergamino y cordilleras.
 *  - Engranajes de latón animados en las esquinas oceánicas.
 *  - 90 rutas ferroviarias (normales, dobles paralelas, túneles y ferrís).
 *  - Vagones steampunk con ventanas iluminadas y penachos de vapor animados.
 *  - 41 ciudades con medallones de latón y cúpulas de Estación Victoriana.
 */
(function (root) {
  'use strict';

  const C = root.VaporConst;
  const M = root.VaporMap;

  class VaporRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;

      this.engine = null;
      this.hoverRouteId = null;
      this.hoverCityId = null;
      this.selectedRouteId = null;
      this.interactiveMode = null; // null | 'claim_route' | 'build_station'
      this.claimableSet = new Set();
      this.highlightLongestRoutes = new Set();

      this.particles = [];
      this.staticBg = this.buildStaticMapCanvas();
      this.routeGeom = this.precomputeRouteGeometry();
      this.rafId = null;
      this.lastTime = 0;

      this.resize();
      this.startLoop();
    }

    setEngine(engine) {
      this.engine = engine;
    }

    setInteractiveState(opts) {
      const o = opts || {};
      this.interactiveMode = o.mode || null;
      this.selectedRouteId = o.selectedRouteId || null;
      this.claimableSet = new Set(o.claimableRouteIds || []);
      this.highlightLongestRoutes = new Set(o.longestRouteIds || []);
    }

    spawnSteamBurst(x, y, color, count) {
      const n = count || 18;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 18 + Math.random() * 55;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 22,
          r: 4 + Math.random() * 8,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.8,
          kind: i % 3 === 0 ? 'spark' : 'steam',
          color: color || '#fde68a'
        });
      }
    }

    spawnRouteClaimEffect(routeId, color) {
      const g = this.routeGeom[routeId];
      if (!g) return;
      g.segments.forEach((seg) => {
        this.spawnSteamBurst(seg.x, seg.y, color, 6);
      });
    }

    spawnCityStationEffect(cityId, color) {
      const c = M.CITY_BY_ID[cityId];
      if (!c) return;
      this.spawnSteamBurst(c.x, c.y, color, 22);
    }

    // ==================== PRE-CÁLCULO DE GEOMETRÍA DE RUTAS ====================
    precomputeRouteGeometry() {
      const map = {};
      M.ROUTES.forEach((r) => {
        const a = M.CITY_BY_ID[r.from];
        const b = M.CITY_BY_ID[r.to];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;

        // Desplazamiento paralelo limpio para vías dobles
        const shift = r.offset ? r.offset * 8.5 : 0;
        const sx = a.x + nx * shift;
        const sy = a.y + ny * shift;
        const ex = b.x + nx * shift;
        const ey = b.y + ny * shift;

        // Punto de control suave (ligera curva orgánica en rutas largas o paralelas)
        const curveAmount = r.offset ? r.offset * 10 : (r.ferries > 0 ? 12 : 0);
        const mx = (sx + ex) / 2 + nx * curveAmount;
        const my = (sy + ey) / 2 + ny * curveAmount;

        // Margen en los extremos para no tapar el círculo de la ciudad
        const endPad = Math.min(20, dist * 0.22);
        const tStart = endPad / dist;
        const tEnd = 1 - tStart;

        const segments = [];
        const segSpan = (tEnd - tStart) / r.len;
        const usableDist = Math.max(24, dist - endPad * 2);
        const segLenPx = Math.max(15, Math.min(34, (usableDist / r.len) * 0.8));

        for (let i = 0; i < r.len; i++) {
          const t = tStart + (i + 0.5) * segSpan;
          const pt = this.quadBezierPoint(sx, sy, mx, my, ex, ey, t);
          const tan = this.quadBezierTangent(sx, sy, mx, my, ex, ey, t);
          const ang = Math.atan2(tan.y, tan.x);
          segments.push({
            x: pt.x,
            y: pt.y,
            ang,
            lenPx: segLenPx,
            isFerrySlot: i < r.ferries
          });
        }

        map[r.id] = {
          sx, sy, mx, my, ex, ey,
          dist,
          segments,
          mid: this.quadBezierPoint(sx, sy, mx, my, ex, ey, 0.5)
        };
      });
      return map;
    }

    quadBezierPoint(x0, y0, cx, cy, x1, y1, t) {
      const mt = 1 - t;
      return {
        x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
        y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1
      };
    }

    quadBezierTangent(x0, y0, cx, cy, x1, y1, t) {
      return {
        x: 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx),
        y: 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy)
      };
    }

    // ==================== CAPA CARTOGRÁFICA ESTÁTICA PRE-RENDERIZADA ====================
    buildStaticMapCanvas() {
      const off = document.createElement('canvas');
      off.width = M.MAP_W;
      off.height = M.MAP_H;
      const g = off.getContext('2d');

      // 1. Océano cartográfico victoriano (azul-petróleo envejecido y sepia cálido)
      const seaGrad = g.createRadialGradient(
        M.MAP_W * 0.48, M.MAP_H * 0.45, 120,
        M.MAP_W * 0.5, M.MAP_H * 0.5, 980
      );
      seaGrad.addColorStop(0, '#2a424c');
      seaGrad.addColorStop(0.55, '#1d313a');
      seaGrad.addColorStop(1, '#111e24');
      g.fillStyle = seaGrad;
      g.fillRect(0, 0, M.MAP_W, M.MAP_H);

      // 2. Cuadrícula sutil de meridianos y paralelos cartográficos
      g.strokeStyle = 'rgba(218, 185, 124, 0.09)';
      g.lineWidth = 1;
      for (let x = 100; x < M.MAP_W; x += 140) {
        g.beginPath();
        g.moveTo(x, 20);
        g.lineTo(x, M.MAP_H - 20);
        g.stroke();
      }
      for (let y = 90; y < M.MAP_H; y += 120) {
        g.beginPath();
        g.moveTo(20, y);
        g.lineTo(M.MAP_W - 20, y);
        g.stroke();
      }

      // 3. Líneas loxodrómicas (rhumb lines) y Rosa de los Vientos en el Atlántico
      this.drawCompassRose(g, 130, 415, 76);
      this.drawCompassRose(g, 1465, 865, 52);

      // 4. Masas de tierra europeas con halo costero y relleno de pergamino antiguo
      M.LANDMASSES.forEach((lm) => {
        // Ondas costeras concéntricas
        g.save();
        this.tracePoly(g, lm.pts);
        g.lineJoin = 'round';
        g.strokeStyle = 'rgba(130, 188, 198, 0.14)';
        g.lineWidth = 22;
        g.stroke();
        g.strokeStyle = 'rgba(186, 214, 212, 0.18)';
        g.lineWidth = 10;
        g.stroke();

        // Relleno de pergamino cálido con degradado topográfico
        const landGrad = g.createLinearGradient(0, 80, M.MAP_W, M.MAP_H - 60);
        landGrad.addColorStop(0, '#c8b288');
        landGrad.addColorStop(0.38, '#d4be92');
        landGrad.addColorStop(0.7, '#c2aa7c');
        landGrad.addColorStop(1, '#b19668');
        g.fillStyle = landGrad;
        g.fill();

        // Borde interior sombreado + costa en tinta sepia oscura
        g.strokeStyle = 'rgba(72, 46, 22, 0.72)';
        g.lineWidth = 3.2;
        g.stroke();
        g.restore();
      });

      // 5. Grano orgánico de pergamino antiguo (sutil, sin ensuciar)
      for (let i = 0; i < 1600; i++) {
        const px = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const py = (Math.sin(i * 78.233) * 29713.2143) % 1;
        const x = Math.abs(px) * M.MAP_W;
        const y = Math.abs(py) * M.MAP_H;
        g.fillStyle = i % 2 === 0 ? 'rgba(65, 42, 18, 0.045)' : 'rgba(255, 244, 214, 0.04)';
        g.fillRect(x, y, 2 + (i % 3), 2);
      }

      // 6. Cordilleras europeas (Pirineos, Alpes, Cárpatos, Balcanes)
      M.MOUNTAINS.forEach((m) => this.drawMountainCluster(g, m.x, m.y, m.s));

      // 7. Etiquetas cartográficas de mares
      g.save();
      g.font = 'italic 600 17px Cinzel, Georgia, serif';
      g.fillStyle = 'rgba(216, 226, 220, 0.34)';
      g.textAlign = 'center';
      g.fillText('OCÉANO ATLÁNTICO', 138, 200);
      g.fillText('MAR DEL NORTE', 530, 195);
      g.fillText('MAR BÁLTICO', 972, 185);
      g.fillText('MAR MEDITERRÁNEO', 525, 868);
      g.fillText('MAR NEGRO', 1352, 702);
      g.restore();

      // 8. Marco cartográfico victoriano de latón
      g.strokeStyle = 'rgba(212, 161, 76, 0.55)';
      g.lineWidth = 4;
      g.strokeRect(10, 10, M.MAP_W - 20, M.MAP_H - 20);
      g.strokeStyle = 'rgba(247, 220, 136, 0.28)';
      g.lineWidth = 1.5;
      g.strokeRect(18, 18, M.MAP_W - 36, M.MAP_H - 36);

      // Escuadras remachadas en las 4 esquinas
      const corners = [
        [10, 10, 1, 1],
        [M.MAP_W - 10, 10, -1, 1],
        [10, M.MAP_H - 10, 1, -1],
        [M.MAP_W - 10, M.MAP_H - 10, -1, -1]
      ];
      corners.forEach(([cx, cy, sx, sy]) => {
        g.save();
        g.translate(cx, cy);
        g.scale(sx, sy);
        g.fillStyle = '#8c5e1b';
        g.strokeStyle = '#f7dc88';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(42, 0);
        g.lineTo(42, 10);
        g.lineTo(10, 10);
        g.lineTo(10, 42);
        g.lineTo(0, 42);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#fde68a';
        g.beginPath();
        g.arc(6, 6, 2.6, 0, Math.PI * 2);
        g.fill();
        g.restore();
      });

      return off;
    }

    tracePoly(ctx, pts) {
      ctx.beginPath();
      pts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      });
      ctx.closePath();
    }

    drawCompassRose(g, cx, cy, r) {
      g.save();
      g.translate(cx, cy);

      // Líneas loxodrómicas largas
      g.strokeStyle = 'rgba(218, 185, 124, 0.11)';
      g.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * 520, Math.sin(a) * 520);
        g.stroke();
      }

      // Anillos de latón
      g.strokeStyle = 'rgba(212, 161, 76, 0.45)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      g.stroke();

      // Puntas cardinales
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i - Math.PI / 2;
        const len = i % 2 === 0 ? r : r * 0.62;
        const w = i % 2 === 0 ? r * 0.14 : r * 0.09;
        g.save();
        g.rotate(a);
        g.fillStyle = i % 2 === 0 ? 'rgba(212, 161, 76, 0.58)' : 'rgba(180, 125, 55, 0.4)';
        g.beginPath();
        g.moveTo(0, -len);
        g.lineTo(w, 0);
        g.lineTo(0, 0);
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(92, 58, 22, 0.58)';
        g.beginPath();
        g.moveTo(0, -len);
        g.lineTo(-w, 0);
        g.lineTo(0, 0);
        g.closePath();
        g.fill();
        g.restore();
      }

      g.fillStyle = '#d4a14c';
      g.beginPath();
      g.arc(0, 0, 5, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    drawMountainCluster(g, x, y, s) {
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      const peaks = [[-16, 6, 15], [2, -2, 20], [18, 7, 14]];
      peaks.forEach(([px, py, h]) => {
        g.beginPath();
        g.moveTo(px - h * 0.85, py + h * 0.45);
        g.lineTo(px, py - h * 0.65);
        g.lineTo(px + h * 0.85, py + h * 0.45);
        g.closePath();
        g.fillStyle = 'rgba(104, 78, 48, 0.44)';
        g.fill();
        // Lado sombreado
        g.beginPath();
        g.moveTo(px, py - h * 0.65);
        g.lineTo(px + h * 0.85, py + h * 0.45);
        g.lineTo(px + 2, py + h * 0.45);
        g.closePath();
        g.fillStyle = 'rgba(58, 38, 18, 0.34)';
        g.fill();
        // Cumbre nevada
        g.beginPath();
        g.moveTo(px, py - h * 0.65);
        g.lineTo(px - h * 0.25, py - h * 0.28);
        g.lineTo(px + h * 0.25, py - h * 0.28);
        g.closePath();
        g.fillStyle = 'rgba(255, 249, 235, 0.55)';
        g.fill();
      });
      g.restore();
    }

    // ==================== RESIZE Y TRANSFORMACIÓN DE COORDENADAS ====================
    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));

      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;

      this.scale = Math.min(w / M.MAP_W, h / M.MAP_H);
      this.offsetX = (w - M.MAP_W * this.scale) / 2;
      this.offsetY = (h - M.MAP_H * this.scale) / 2;
    }

    screenToMap(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const cx = clientX - rect.left;
      const cy = clientY - rect.top;
      return {
        x: (cx - this.offsetX) / this.scale,
        y: (cy - this.offsetY) / this.scale
      };
    }

    hitTest(clientX, clientY) {
      const pt = this.screenToMap(clientX, clientY);
      const x = pt.x;
      const y = pt.y;

      // 1. Comprobar ciudades (prioridad si estamos en modo estación o muy cerca del centro)
      const cityRadius = this.interactiveMode === 'build_station' ? 28 : 19;
      let bestCity = null;
      let bestCityD = cityRadius;
      for (const c of M.CITIES) {
        const d = Math.hypot(x - c.x, y - c.y);
        if (d < bestCityD) {
          bestCityD = d;
          bestCity = c.id;
        }
      }
      if (bestCity && (this.interactiveMode === 'build_station' || bestCityD < 17)) {
        return { type: 'city', id: bestCity };
      }

      // 2. Comprobar segmentos de rutas
      let bestRoute = null;
      let bestRouteD = 19;
      for (const r of M.ROUTES) {
        const g = this.routeGeom[r.id];
        if (!g) continue;
        for (const seg of g.segments) {
          const d = Math.hypot(x - seg.x, y - seg.y);
          if (d < bestRouteD) {
            bestRouteD = d;
            bestRoute = r.id;
          }
        }
      }
      if (bestRoute) return { type: 'route', id: bestRoute };
      if (bestCity) return { type: 'city', id: bestCity };
      return null;
    }

    // ==================== BUCLE DE ANIMACIÓN 60 FPS ====================
    startLoop() {
      const tick = (ts) => {
        const dt = Math.min(0.05, (ts - (this.lastTime || ts)) / 1000);
        this.lastTime = ts;
        this.updateParticles(dt, ts / 1000);
        this.render(ts / 1000);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    updateParticles(dt, t) {
      // Vapor ambiental suave desde rutas reclamadas
      if (this.engine && Math.random() < dt * 7) {
        const claimedIds = Object.keys(this.engine.routeOwners);
        if (claimedIds.length > 0) {
          const rid = claimedIds[Math.floor(Math.random() * claimedIds.length)];
          const g = this.routeGeom[rid];
          if (g && g.segments.length > 0) {
            const seg = g.segments[Math.floor(Math.random() * g.segments.length)];
            this.particles.push({
              x: seg.x + (Math.random() - 0.5) * 6,
              y: seg.y - 3,
              vx: 5 + Math.random() * 8,
              vy: -14 - Math.random() * 12,
              r: 3.5 + Math.random() * 4,
              life: 0,
              maxLife: 1.2 + Math.random() * 0.7,
              kind: 'steam',
              color: '#f7eedc'
            });
          }
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'steam') {
          p.r += dt * 4.5;
        } else {
          p.vy += 40 * dt;
        }
      }
      if (this.particles.length > 140) {
        this.particles.splice(0, this.particles.length - 140);
      }
    }

    drawAnimatedGear(ctx, cx, cy, outerR, teeth, angle, alpha) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      const innerR = outerR * 0.78;
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
        const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
        const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
      }
      ctx.closePath();
      ctx.fillStyle = '#9c6c23';
      ctx.fill();
      ctx.strokeStyle = '#f7dc88';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Hueco central con radios
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#15242b';
      ctx.fill();
      ctx.stroke();

      for (let s = 0; s < 4; s++) {
        const a = (s * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -outerR * 0.45, Math.sin(a) * -outerR * 0.45);
        ctx.lineTo(Math.cos(a) * outerR * 0.45, Math.sin(a) * outerR * 0.45);
        ctx.strokeStyle = '#d4a14c';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = '#f7dc88';
      ctx.fill();
      ctx.restore();
    }

    render(t) {
      const ctx = this.ctx;
      const cw = this.canvas.width;
      const ch = this.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#10181d';
      ctx.fillRect(0, 0, cw, ch);

      ctx.setTransform(
        this.scale * this.dpr, 0,
        0, this.scale * this.dpr,
        this.offsetX * this.dpr,
        this.offsetY * this.dpr
      );

      // 1. Mapa cartográfico base
      ctx.drawImage(this.staticBg, 0, 0);

      // 2. Engranajes Steampunk girando suavemente en esquinas oceánicas
      this.drawAnimatedGear(ctx, 82, 86, 44, 12, t * 0.22, 0.34);
      this.drawAnimatedGear(ctx, 140, 118, 28, 8, -t * 0.33 + 0.3, 0.3);
      this.drawAnimatedGear(ctx, 1520, 910, 38, 10, -t * 0.18, 0.28);

      // 3. Dibujar rutas (primero libres, luego reclamadas para que resalten encima)
      const owners = this.engine ? this.engine.routeOwners : {};
      const activePlayer = this.engine ? this.engine.currentPlayer() : null;
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);

      M.ROUTES.forEach((r) => {
        if (owners[r.id] === undefined) {
          this.drawUnclaimedRoute(ctx, r, pulse, activePlayer);
        }
      });

      M.ROUTES.forEach((r) => {
        if (owners[r.id] !== undefined) {
          const pl = this.engine.getPlayer(owners[r.id]);
          this.drawClaimedRoute(ctx, r, pl, pulse);
        }
      });

      // 4. Partículas de vapor y chispas de latón
      this.particles.forEach((p) => {
        const k = 1 - p.life / p.maxLife;
        ctx.save();
        if (p.kind === 'steam') {
          ctx.globalAlpha = k * 0.42;
          ctx.fillStyle = '#faf5ea';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = k * 0.92;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // 5. Ciudades y Estaciones Steampunk
      const stations = this.engine ? this.engine.cityStations : {};
      M.CITIES.forEach((c) => {
        const stationOwnerId = stations[c.id];
        const stationOwner = stationOwnerId !== undefined && this.engine ? this.engine.getPlayer(stationOwnerId) : null;
        this.drawCity(ctx, c, stationOwner, pulse);
      });
    }

    drawUnclaimedRoute(ctx, route, pulse, activePlayer) {
      const g = this.routeGeom[route.id];
      if (!g) return;

      const isLocked = this.engine && activePlayer && this.engine.isRouteLockedByDoubleRule(route, activePlayer.id);
      const isHovered = this.hoverRouteId === route.id;
      const isSelected = this.selectedRouteId === route.id;
      const isClaimable = this.claimableSet.has(route.id);
      const colDef = C.CARD_DEFS[route.color] || C.CARD_DEFS.gray;

      ctx.save();
      if (isLocked) ctx.globalAlpha = 0.34;

      // Halo guía si está seleccionada, en hover o reclamable
      if (isSelected || (isHovered && !isLocked) || (this.interactiveMode === 'claim_route' && isClaimable)) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(g.sx, g.sy);
        ctx.quadraticCurveTo(g.mx, g.my, g.ex, g.ey);
        ctx.strokeStyle = isSelected
          ? 'rgba(253, 224, 71, 0.92)'
          : (isHovered ? 'rgba(254, 240, 138, 0.78)' : `rgba(247, 220, 136, ${0.28 + pulse * 0.32})`);
        ctx.lineWidth = isSelected ? 19 : 15;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Base de vía férrea (raíles sutiles)
      ctx.beginPath();
      ctx.moveTo(g.sx, g.sy);
      ctx.quadraticCurveTo(g.mx, g.my, g.ex, g.ey);
      ctx.strokeStyle = route.ferries > 0 ? 'rgba(125, 211, 252, 0.45)' : 'rgba(54, 34, 16, 0.55)';
      ctx.lineWidth = 3;
      if (route.ferries > 0) ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cada segmento (casilla de vagón)
      g.segments.forEach((seg) => {
        ctx.save();
        ctx.translate(seg.x, seg.y);
        ctx.rotate(seg.ang);

        const w = seg.lenPx;
        const h = 11;

        // Sombra
        ctx.fillStyle = 'rgba(18, 11, 5, 0.55)';
        this.roundRect(ctx, -w / 2 + 1, -h / 2 + 1.5, w, h, 3);
        ctx.fill();

        // Contorno de túnel (piedra almenada / remaches gruesos)
        if (route.tunnel) {
          ctx.fillStyle = '#291c12';
          this.roundRect(ctx, -w / 2 - 2.2, -h / 2 - 2.2, w + 4.4, h + 4.4, 3.5);
          ctx.fill();
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 2]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Cuerpo de la casilla del color requerido
        ctx.fillStyle = colDef.hex;
        this.roundRect(ctx, -w / 2, -h / 2, w, h, 2.8);
        ctx.fill();

        // Borde de latón o azul marino (ferrí)
        ctx.strokeStyle = seg.isFerrySlot ? '#7dd3fc' : (route.color === 'white' ? '#6b5c45' : '#f7dc88');
        ctx.lineWidth = seg.isFerrySlot ? 1.8 : 1.1;
        ctx.stroke();

        // Detalle interno: icono de locomotora en ranura de ferrí o traviesas
        if (seg.isFerrySlot) {
          ctx.fillStyle = '#0c4a6e';
          ctx.fillRect(-5, -3.5, 10, 7);
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = route.color === 'black' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-w * 0.25, -h * 0.34);
          ctx.lineTo(-w * 0.25, h * 0.34);
          ctx.moveTo(w * 0.25, -h * 0.34);
          ctx.lineTo(w * 0.25, h * 0.34);
          ctx.stroke();
        }

        ctx.restore();
      });

      ctx.restore();
    }

    drawClaimedRoute(ctx, route, ownerPlayer, pulse) {
      const g = this.routeGeom[route.id];
      if (!g || !ownerPlayer) return;
      const comp = ownerPlayer.company;
      const isLongest = this.highlightLongestRoutes.has(route.id);

      ctx.save();

      // Brillo dorado si forma parte de la Ruta Más Larga al final
      if (isLongest) {
        ctx.beginPath();
        ctx.moveTo(g.sx, g.sy);
        ctx.quadraticCurveTo(g.mx, g.my, g.ex, g.ey);
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Raíl de acero oscuro bajo los vagones
      ctx.beginPath();
      ctx.moveTo(g.sx, g.sy);
      ctx.quadraticCurveTo(g.mx, g.my, g.ex, g.ey);
      ctx.strokeStyle = '#1c120a';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Vagones Steampunk de la compañía propietaria
      g.segments.forEach((seg) => {
        ctx.save();
        ctx.translate(seg.x, seg.y);
        ctx.rotate(seg.ang);

        const w = seg.lenPx + 2;
        const h = 13;

        // Sombra proyectada
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        this.roundRect(ctx, -w / 2 + 1.5, -h / 2 + 2.2, w, h, 3.5);
        ctx.fill();

        // Carrocería del vagón en color de compañía
        ctx.fillStyle = comp.color;
        this.roundRect(ctx, -w / 2, -h / 2, w, h, 3.5);
        ctx.fill();

        // Techo metálico y ribete de latón
        ctx.strokeStyle = '#f7dc88';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Ventanas iluminadas cálidas de vagón victoriano
        const winCount = w > 24 ? 3 : 2;
        const winW = 4;
        const gap = w / (winCount + 1);
        ctx.fillStyle = '#fef3c7';
        for (let k = 1; k <= winCount; k++) {
          ctx.fillRect(-w / 2 + k * gap - winW / 2, -2.5, winW, 5);
        }

        // Enganches en los extremos
        ctx.fillStyle = '#d4a14c';
        ctx.fillRect(-w / 2 - 2, -2, 2.5, 4);
        ctx.fillRect(w / 2 - 0.5, -2, 2.5, 4);

        ctx.restore();
      });

      ctx.restore();
    }

    drawCity(ctx, city, stationOwner, pulse) {
      const isHovered = this.hoverCityId === city.id;
      const canBuildHere = this.interactiveMode === 'build_station' && !stationOwner;

      ctx.save();

      // Aura interactiva en modo construir estación
      if (canBuildHere) {
        ctx.beginPath();
        ctx.arc(city.x, city.y, 17 + pulse * 4, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? 'rgba(253, 224, 71, 0.5)' : `rgba(245, 158, 11, ${0.18 + pulse * 0.2})`;
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Medallón base de ciudad (engranaje de latón y bronce)
      ctx.beginPath();
      ctx.arc(city.x, city.y, 11.5, 0, Math.PI * 2);
      ctx.fillStyle = '#24160c';
      ctx.fill();
      ctx.strokeStyle = isHovered ? '#fef08a' : '#d4a14c';
      ctx.lineWidth = isHovered ? 3 : 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(city.x, city.y, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = '#f7eedc';
      ctx.fill();
      ctx.strokeStyle = '#8c5e1b';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Si hay Estación Steampunk construida en la ciudad
      if (stationOwner) {
        const comp = stationOwner.company;
        ctx.save();
        ctx.translate(city.x, city.y - 3);

        // Base de estación
        ctx.fillStyle = comp.dark;
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.rect(-11, -3, 22, 11);
        ctx.fill();
        ctx.stroke();

        // Cúpula victoriana
        ctx.fillStyle = comp.color;
        ctx.beginPath();
        ctx.arc(0, -3, 9.5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Aguja superior de latón
        ctx.beginPath();
        ctx.moveTo(0, -12.5);
        ctx.lineTo(0, -19);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -19, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a';
        ctx.fill();

        // Arco de entrada iluminado
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(0, 8, 3.6, Math.PI, 0);
        ctx.fill();
        ctx.restore();
      }

      // Cartela de nombre de ciudad (alta legibilidad para pizarra digital)
      const tx = city.x + (city.lx || 0);
      const ty = city.y + (city.ly || -22);
      ctx.font = '700 13.5px "Chakra Petch", sans-serif';
      const tw = ctx.measureText(city.name).width;
      const padX = 7;
      const bw = tw + padX * 2;
      const bh = 19;

      ctx.fillStyle = isHovered ? 'rgba(66, 40, 14, 0.96)' : 'rgba(26, 17, 11, 0.86)';
      this.roundRect(ctx, tx - bw / 2, ty - bh / 2, bw, bh, 5);
      ctx.fill();
      ctx.strokeStyle = stationOwner ? stationOwner.company.light : 'rgba(212, 161, 76, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#fdf6e7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(city.name, tx, ty + 0.5);

      ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }
  }

  root.VaporRenderer = VaporRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
