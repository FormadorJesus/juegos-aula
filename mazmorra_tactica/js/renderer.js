/**
 * mazmorra_tactica/js/renderer.js
 * ============================================================================
 * RENDERIZADOR TÁCTICO PIXEL-ART EN CANVAS (18×12 CASILLAS HD CRISP)
 * ============================================================================
 * Dibuja en 60 FPS (sprites animados a ~6 FPS):
 *  - Losas, muros 2.5D, niebla de exploración, puertas, muebles y trampas
 *  - Iluminación dinámica (salas iluminadas vs oscuridad + halos de antorchas)
 *  - Recuadro iluminado animado del personaje activo
 *  - Zona iluminada hasta donde puede moverse el personaje activo + ruta hover
 *  - Línea de Visión (LdV) en vivo: campo visible, zonas con Cobertura (+2 CA),
 *    zonas bloqueadas y rayo táctico esquina-a-esquina con etiqueta flotante
 *  - Previsualización de áreas de conjuros (Cono 3, Área 3×3, Línea 8, Aura 2)
 *  - Efectos visuales (proyectiles, tajos, explosiones, números de daño)
 */
(function (root) {
  'use strict';

  const PA = root.MazmorraPixelArt;
  const Geo = root.MazmorraGeo;
  const D = root.MazmorraData;

  class MazmorraRenderer {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.engine = engine;

      this.tilePx = 48;
      this.offsetX = 0;
      this.offsetY = 0;
      this.hoverTile = null;

      // Modos visuales y de puntería
      this.mostrarLdV = true;
      this.modoApuntado = null; // null | { tipo: 'ataque'|'distancia'|'secundaria'|'conjuro'|'puerta'|'trampa'|'saltar', spellId?, alcance?, area? }

      // Cachés por turno
      this.moveMap = null;
      this.visMap = null;
      this.vfx = [];
      this.lastFrameTime = 0;
      this.animFrame = 0;
      this.rafId = null;

      // Scratch canvases 32×32 y 64×64 para dibujar sprites nítidos sin re-alocar
      this.spr32 = PA.makeCanvas(32, 32);
      this.spr64 = PA.makeCanvas(64, 64);
    }

    start() {
      if (this.rafId) return;
      const loop = (ts) => {
        this.render(ts);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent || !this.engine.screen) return;
      const pw = Math.max(320, parent.clientWidth);
      const ph = Math.max(240, parent.clientHeight);
      const cols = this.engine.screen.ancho;
      const rows = this.engine.screen.alto;

      // Escala entera preferida o ajuste exacto al contenedor
      const rawTile = Math.floor(Math.min(pw / cols, ph / rows));
      this.tilePx = Math.max(24, rawTile);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(pw * dpr);
      this.canvas.height = Math.round(ph * dpr);
      this.canvas.style.width = `${pw}px`;
      this.canvas.style.height = `${ph}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = false;

      this.offsetX = Math.floor((pw - cols * this.tilePx) / 2);
      this.offsetY = Math.floor((ph - rows * this.tilePx) / 2);
    }

    recomputeTacticalOverlays() {
      const active = this.engine.getEntidadActiva();
      if (!active || !this.engine.screen) {
        this.moveMap = null;
        this.visMap = null;
        return;
      }
      if (active.bando === 'heroe' && active.pg > 0) {
        this.moveMap = this.engine.getAlcanceMovimientoHeroe(active.id);
        this.visMap = Geo.computeVisibilityMap(this.engine, active);
      } else {
        this.moveMap = null;
        this.visMap = Geo.computeVisibilityMap(this.engine, active);
      }
    }

    pushVfx(v) {
      this.vfx.push({ ...v, born: performance.now(), dur: v.dur || (v.tipo === 'floatText' ? 1100 : 480) });
    }

    pixelToTile(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left - this.offsetX;
      const y = clientY - rect.top - this.offsetY;
      const tx = Math.floor(x / this.tilePx);
      const ty = Math.floor(y / this.tilePx);
      if (!this.engine.screen || !Geo.inBounds(this.engine.screen, tx, ty)) return null;
      return { x: tx, y: ty };
    }

    render(ts) {
      const eng = this.engine;
      if (!eng.screen) return;

      const ctx = this.ctx;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = this.canvas.width / dpr;
      const ch = this.canvas.height / dpr;
      const T = this.tilePx;
      const ox = this.offsetX;
      const oy = this.offsetY;
      const themeId = (eng.aventura && eng.aventura.tema) || 'cripta';
      const th = PA.THEMES[themeId] || PA.THEMES.cripta;

      this.animFrame = Math.floor(ts / 160) % 4;
      const pulse = 0.5 + 0.5 * Math.sin(ts / 220);

      // Fondo exterior
      ctx.fillStyle = th.voidBg;
      ctx.fillRect(0, 0, cw, ch);

      const scr = eng.screen;
      const active = eng.getEntidadActiva();

      // 1. SUELO Y MUROS 2.5D
      for (let y = 0; y < scr.alto; y++) {
        for (let x = 0; x < scr.ancho; x++) {
          const px = ox + x * T;
          const py = oy + y * T;
          const revealed = Geo.isTileRevealed(eng, x, y);

          if (!revealed) {
            ctx.fillStyle = '#07070d';
            ctx.fillRect(px, py, T, T);
            continue;
          }

          const chTile = scr.mapa[y][x];
          const door = Geo.getDoorAt(eng, x, y);
          const variant = (x * 7 + y * 13) % 6;

          if (door) {
            this.spr32.ctx.clearRect(0, 0, 32, 32);
            PA.drawDoor(this.spr32.ctx, door, themeId);
            ctx.drawImage(this.spr32.cv, px, py, T, T);
          } else if (chTile === '#') {
            const belowFloor = y + 1 < scr.alto && scr.mapa[y + 1][x] !== '#';
            const wTile = PA.getWallTile(themeId, belowFloor, variant % 3);
            ctx.drawImage(wTile, px, py, T, T);
          } else {
            const fTile = PA.getFloorTile(themeId, variant, chTile === ',');
            ctx.drawImage(fTile, px, py, T, T);
            // Sombra proyectada desde muro norte
            if (y > 0 && scr.mapa[y - 1][x] === '#') {
              ctx.fillStyle = 'rgba(0,0,0,0.34)';
              ctx.fillRect(px, py, T, Math.max(4, Math.floor(T * 0.16)));
            }
          }
        }
      }

      // 2. ZONAS MÁGICAS (Telaraña) Y TRAMPAS REVELADAS
      for (const z of eng.zonas) {
        for (const c of z.celdas) {
          const px = ox + c.x * T;
          const py = oy + c.y * T;
          ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
          ctx.fillRect(px + 2, py + 2, T - 4, T - 4);
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + 3, py + 3); ctx.lineTo(px + T - 3, py + T - 3);
          ctx.moveTo(px + T - 3, py + 3); ctx.lineTo(px + 3, py + T - 3);
          ctx.stroke();
        }
      }

      for (const tr of eng.trampas) {
        if (!tr.revelada || tr.desactivada) continue;
        this.spr32.ctx.clearRect(0, 0, 32, 32);
        PA.drawTrap(this.spr32.ctx, tr, this.animFrame);
        ctx.drawImage(this.spr32.cv, ox + tr.x * T, oy + tr.y * T, T, T);
      }

      // 3. CAPA TÁCTICA: LÍNEA DE VISIÓN (LdV) DEL PERSONAJE ACTIVO
      if (active && this.mostrarLdV && this.visMap) {
        for (const [k, res] of this.visMap.entries()) {
          const [x, y] = k.split(',').map(Number);
          const px = ox + x * T;
          const py = oy + y * T;
          if (!res.visible) {
            // Casilla revelada pero FUERA de la línea de visión del activo
            ctx.fillStyle = 'rgba(5, 7, 16, 0.56)';
            ctx.fillRect(px, py, T, T);
          } else if (res.cover) {
            // Casilla visible pero con Cobertura (+2 CA)
            ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
            ctx.fillRect(px, py, T, T);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 1.5, py + 1.5, T - 3, T - 3);
          } else {
            // Casilla en Línea de Visión despejada (suave claridad táctica)
            ctx.fillStyle = 'rgba(254, 249, 195, 0.055)';
            ctx.fillRect(px, py, T, T);
          }
        }
      }

      // 4. CAPA TÁCTICA: ZONA DE MOVIMIENTO ALCANZABLE DEL PERSONAJE ACTIVO
      if (active && active.bando === 'heroe' && this.moveMap && !this.modoApuntado) {
        const reachSet = new Set(this.moveMap.reachable.map((c) => Geo.keyOf(c.x, c.y)));
        for (const cell of this.moveMap.reachable) {
          const px = ox + cell.x * T;
          const py = oy + cell.y * T;
          ctx.fillStyle = `rgba(34, 211, 238, ${0.14 + pulse * 0.07})`;
          ctx.fillRect(px + 1, py + 1, T - 2, T - 2);

          // Dibujar perímetro nítido solo en bordes exteriores de la zona de movimiento
          ctx.fillStyle = `rgba(56, 189, 248, ${0.58 + pulse * 0.25})`;
          if (!reachSet.has(Geo.keyOf(cell.x, cell.y - 1))) ctx.fillRect(px, py, T, 2);
          if (!reachSet.has(Geo.keyOf(cell.x, cell.y + 1))) ctx.fillRect(px, py + T - 2, T, 2);
          if (!reachSet.has(Geo.keyOf(cell.x - 1, cell.y))) ctx.fillRect(px, py, 2, T);
          if (!reachSet.has(Geo.keyOf(cell.x + 1, cell.y))) ctx.fillRect(px + T - 2, py, 2, T);
        }

        // Previsualización de ruta al pasar el ratón por una casilla alcanzable
        if (this.hoverTile && reachSet.has(Geo.keyOf(this.hoverTile.x, this.hoverTile.y))) {
          const path = this.moveMap.getPath(this.hoverTile.x, this.hoverTile.y) || [];
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(ox + (active.x + 0.5) * T, oy + (active.y + 0.5) * T);
          for (const st of path) {
            ctx.lineTo(ox + (st.x + 0.5) * T, oy + (st.y + 0.5) * T);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          // Destino resaltado
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(ox + this.hoverTile.x * T + 2, oy + this.hoverTile.y * T + 2, T - 4, T - 4);
        }
      }

      // 5. PREVISUALIZACIÓN DE APUNTADO (ATAQUE / CONJURO / ÁREA)
      if (active && active.bando === 'heroe' && this.modoApuntado) {
        this.drawTargetingOverlay(ctx, active, ox, oy, T, pulse);
      }

      // 6. MOBILIARIO Y PROPS
      for (const m of eng.muebles) {
        if (!Geo.isTileRevealed(eng, m.x, m.y)) continue;
        this.spr32.ctx.clearRect(0, 0, 32, 32);
        PA.drawFurniture(this.spr32.ctx, m, this.animFrame);
        ctx.drawImage(this.spr32.cv, ox + m.x * T, oy + m.y * T, T, T);

        // Halo cálido animado de braseros y antorchas
        if (m.tipo === 'brasero' || m.tipo === 'antorcha_muro') {
          const cx = ox + (m.x + 0.5) * T;
          const cy = oy + (m.y + 0.45) * T;
          const rad = T * (1.7 + 0.15 * Math.sin(ts / 140 + m.x));
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
          g.addColorStop(0, 'rgba(255, 190, 60, 0.28)');
          g.addColorStop(1, 'rgba(255, 120, 20, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 7. OSCURIDAD EN SALAS SIN LUZ (Pág. 6)
      for (let y = 0; y < scr.alto; y++) {
        for (let x = 0; x < scr.ancho; x++) {
          if (!Geo.isTileRevealed(eng, x, y)) continue;
          if (scr.mapa[y][x] === '#') continue;
          if (!Geo.isTileLit(eng, x, y)) {
            ctx.fillStyle = 'rgba(7, 9, 22, 0.52)';
            ctx.fillRect(ox + x * T, oy + y * T, T, T);
          }
        }
      }

      // 8. RECUADRO ILUMINADO DEL PERSONAJE ACTIVO (Requisito clave!)
      if (active) {
        const s = Geo.entitySize(active);
        const ax = ox + active.x * T;
        const ay = oy + active.y * T;
        const aw = s * T;
        const ah = s * T;
        const glowColor = active.bando === 'heroe' ? '#fde047' : '#fb7185';
        const fillGlow = active.bando === 'heroe'
          ? `rgba(253, 224, 71, ${0.18 + pulse * 0.14})`
          : `rgba(251, 113, 133, ${0.18 + pulse * 0.14})`;

        // Relleno luminoso bajo el personaje activo
        ctx.fillStyle = fillGlow;
        ctx.fillRect(ax + 1, ay + 1, aw - 2, ah - 2);

        // Marco exterior iluminado con esquinas pixel-art
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(ax + 1.5, ay + 1.5, aw - 3, ah - 3);

        // Esquinas tácticas brillantes
        const cl = Math.max(7, Math.floor(T * 0.24));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ax, ay, cl, 3); ctx.fillRect(ax, ay, 3, cl);
        ctx.fillRect(ax + aw - cl, ay, cl, 3); ctx.fillRect(ax + aw - 3, ay, 3, cl);
        ctx.fillRect(ax, ay + ah - 3, cl, 3); ctx.fillRect(ax, ay + ah - cl, 3, cl);
        ctx.fillRect(ax + aw - cl, ay + ah - 3, cl, 3); ctx.fillRect(ax + aw - 3, ay + ah - cl, 3, cl);
      }

      // 9. INVOCACIONES (Arma Espiritual)
      for (const inv of eng.invocaciones) {
        const cx = ox + (inv.x + 0.5) * T;
        const cy = oy + (inv.y + 0.35) * T + Math.sin(ts / 180) * 3;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.beginPath();
        ctx.arc(cx, cy, T * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `bold ${Math.round(T * 0.42)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('⚔️', cx, cy + 5);
      }

      // 10. ENEMIGOS REVELADOS
      for (const en of eng.enemigos) {
        if (!en.vivo || !en.revelado) continue;
        const s = en.tamano || 1;
        const px = ox + en.x * T;
        const py = oy + en.y * T;
        const w = s * T;
        const h = s * T;

        if (s === 2) {
          this.spr64.ctx.clearRect(0, 0, 64, 64);
          PA.drawEnemySprite(this.spr64.ctx, en.spriteId, this.animFrame, 64);
          ctx.drawImage(this.spr64.cv, px, py, w, h);
        } else {
          this.spr32.ctx.clearRect(0, 0, 32, 32);
          PA.drawEnemySprite(this.spr32.ctx, en.spriteId, this.animFrame, 32);
          ctx.drawImage(this.spr32.cv, px, py, w, h);
        }

        // Indicador de Flanqueo si el héroe activo lo flanquea
        if (active && active.bando === 'heroe' && Geo.isFlanking(eng, active, en)) {
          this.drawMiniBadge(ctx, px + w / 2, py - 4, 'FLANQ', '#22c55e');
        }

        this.drawHpBar(ctx, px + 3, py + h - 7, w - 6, en.pg, en.pgMax, '#ef4444');
        this.drawStatusIcons(ctx, en, px + w - 4, py + 8);
      }

      // 11. HÉROES
      for (const hero of eng.heroes) {
        if (hero.muerto) continue;
        const px = ox + hero.x * T;
        const py = oy + hero.y * T;

        // Aura de luz si lleva antorcha o conjuro Luz
        if (hero.pg > 0 && (hero.antorchaTurnos > 0 || (hero.estados || []).some((e) => e.id === 'iluminado'))) {
          const g = ctx.createRadialGradient(px + T / 2, py + T / 2, 4, px + T / 2, py + T / 2, T * 2.2);
          g.addColorStop(0, 'rgba(254, 240, 138, 0.25)');
          g.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px + T / 2, py + T / 2, T * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Aura de Espíritus Guardianes
        if ((hero.estados || []).some((e) => e.id === 'espiritus_guardianes')) {
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
          ctx.lineWidth = 2;
          ctx.strokeRect(ox + (hero.x - 2) * T + 2, oy + (hero.y - 2) * T + 2, T * 5 - 4, T * 5 - 4);
        }

        // Transparencia si Invisible
        const invisible = (hero.estados || []).some((e) => e.id === 'invisible');
        ctx.save();
        if (invisible) ctx.globalAlpha = 0.45;
        this.spr32.ctx.clearRect(0, 0, 32, 32);
        PA.drawHeroSprite(this.spr32.ctx, hero.claseId, hero.colorHex, hero.colorOscuro, this.animFrame, hero.pg <= 0);
        ctx.drawImage(this.spr32.cv, px, py, T, T);
        ctx.restore();

        this.drawHpBar(ctx, px + 3, py + T - 7, T - 6, hero.pg, hero.pgMax, hero.colorHex);
        this.drawStatusIcons(ctx, hero, px + T - 4, py + 8);
      }

      // 12. RAYO DE LÍNEA DE VISIÓN INTERACTIVO AL PASAR POR CUALQUIER CASILLA/ENEMIGO
      if (active && this.mostrarLdV && this.hoverTile && Geo.isTileRevealed(eng, this.hoverTile.x, this.hoverTile.y)) {
        if (this.hoverTile.x !== active.x || this.hoverTile.y !== active.y) {
          const hovEnt = Geo.getEntityAt(eng, this.hoverTile.x, this.hoverTile.y);
          const los = hovEnt && hovEnt.id !== active.id
            ? Geo.computeEntityLoS(eng, active, hovEnt)
            : Geo.computeTileLoS(eng, active.x, active.y, this.hoverTile.x, this.hoverTile.y, active.bando);

          const [rx1, ry1, rx2, ry2] = los.ray;
          const sx1 = ox + rx1 * T, sy1 = oy + ry1 * T;
          const sx2 = ox + rx2 * T, sy2 = oy + ry2 * T;
          const dist = Geo.tileDist(active.x, active.y, this.hoverTile.x, this.hoverTile.y, true);

          ctx.save();
          ctx.lineWidth = 2.5;
          ctx.setLineDash(los.visible ? [7, 4] : [4, 4]);
          ctx.strokeStyle = !los.visible ? '#ef4444' : (los.cover ? '#f59e0b' : '#4ade80');
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Etiqueta de LdV solo si apunta a enemigo, está en modo apuntado, o está bloqueada/cobertura
          if (hovEnt || this.modoApuntado || !los.visible || los.cover) {
            const label = !los.visible
              ? `🚫 SIN LdV (${dist} cas.)`
              : (los.cover ? `🛡️ COBERTURA +2 CA (${dist} cas.)` : `👁️ LdV DESPEJADA (${dist} cas.)`);
            const bg = !los.visible ? '#991b1b' : (los.cover ? '#b45309' : '#166534');
            this.drawMiniBadge(ctx, (sx1 + sx2) / 2, (sy1 + sy2) / 2 - 12, label, bg);
          }
          ctx.restore();
        }
      }

      // 13. ETIQUETAS DISCRETAS DE SALAS REVELADAS
      ctx.save();
      ctx.font = '700 10px "Chakra Petch", sans-serif';
      ctx.textAlign = 'left';
      for (const room of eng.salas) {
        if (!room.revelada) continue;
        const [x1, y1] = room.bounds;
        const rx = ox + x1 * T + 5;
        const ry = oy + y1 * T + 12;
        const tag = `${room.nombre}${room.iluminada ? '' : ' 🌑'}`;
        const tw = ctx.measureText(tag).width + 8;
        ctx.fillStyle = 'rgba(9, 11, 20, 0.72)';
        ctx.fillRect(rx - 3, ry - 9, tw, 13);
        ctx.fillStyle = room.iluminada ? '#cbd5e1' : '#93c5fd';
        ctx.fillText(tag, rx + 1, ry + 1);
      }
      ctx.restore();

      // 14. EFECTOS VISUALES (VFX)
      this.renderVfx(ctx, ts, ox, oy, T);
    }

    drawTargetingOverlay(ctx, active, ox, oy, T, pulse) {
      const m = this.modoApuntado;
      const alcance = m.alcance || 1;
      const scr = this.engine.screen;

      // Iluminar casillas dentro de alcance
      for (let y = 0; y < scr.alto; y++) {
        for (let x = 0; x < scr.ancho; x++) {
          if (!Geo.isTileRevealed(this.engine, x, y)) continue;
          if (Geo.isSolidWall(this.engine, x, y) && m.tipo !== 'puerta') continue;
          const dist = Geo.tileDist(active.x, active.y, x, y, true);
          if (dist > alcance || (dist === 0 && m.tipo !== 'conjuro')) continue;
          const los = Geo.computeTileLoS(this.engine, active.x, active.y, x, y, 'heroe');
          if (!los.visible && m.tipo !== 'puerta') continue;

          ctx.fillStyle = m.tipo === 'conjuro'
            ? `rgba(168, 85, 247, ${0.14 + pulse * 0.08})`
            : `rgba(239, 68, 68, ${0.14 + pulse * 0.08})`;
          ctx.fillRect(ox + x * T + 1, oy + y * T + 1, T - 2, T - 2);
        }
      }

      // Si el conjuro tiene área (Cono 3, 3×3, Línea 8, Aura 2), resaltar el área en el hover
      if (m.area && this.hoverTile) {
        const areaCells = Geo.computeSpellArea(this.engine, m.area, active, this.hoverTile.x, this.hoverTile.y);
        for (const c of areaCells) {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.38)';
          ctx.fillRect(ox + c.x * T + 1, oy + c.y * T + 1, T - 2, T - 2);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.strokeRect(ox + c.x * T + 1.5, oy + c.y * T + 1.5, T - 3, T - 3);
        }
      }
    }

    drawHpBar(ctx, x, y, w, pg, pgMax, color) {
      const ratio = Math.max(0, Math.min(1, pg / Math.max(1, pgMax)));
      ctx.fillStyle = '#090910';
      ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, Math.round(w * ratio), 4);
    }

    drawStatusIcons(ctx, ent, rightX, topY) {
      const icons = {
        bendecido: '🌟',
        invisible: '👻',
        acelerado: '💨',
        escudo_arcano: '🛡️',
        iluminado: '✨',
        dormido: '💤',
        paralizado: '⛓️',
        apresado: '🕸️',
        ralentizado: '❄️',
        huyendo: '😱',
        marcado_ventaja: '🎯'
      };
      const list = (ent.estados || []).map((e) => icons[e.id]).filter(Boolean);
      if (list.length === 0) return;
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(list.slice(0, 3).join(''), rightX, topY + 6);
    }

    drawMiniBadge(ctx, cx, cy, text, bgColor) {
      ctx.save();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(text).width + 12;
      const h = 18;
      ctx.fillStyle = bgColor || '#1e293b';
      ctx.fillRect(Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), h);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(cx - w / 2) + 0.5, Math.round(cy - h / 2) + 0.5, Math.round(w) - 1, h - 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, Math.round(cx), Math.round(cy + 4));
      ctx.restore();
    }

    renderVfx(ctx, ts, ox, oy, T) {
      const alive = [];
      for (const v of this.vfx) {
        const p = (ts - v.born) / v.dur;
        if (p >= 1) continue;
        alive.push(v);

        if (v.tipo === 'floatText') {
          const x = ox + (v.x + 0.5) * T;
          const y = oy + (v.y + 0.2) * T - p * 28;
          ctx.save();
          ctx.globalAlpha = 1 - p * p;
          ctx.font = '800 15px "Press Start 2P", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#090910';
          ctx.fillText(v.text, x + 2, y + 2);
          ctx.fillStyle = v.color || '#fde047';
          ctx.fillText(v.text, x, y);
          ctx.restore();
        } else if (v.tipo === 'projectile') {
          const cx = ox + (v.fromX + (v.toX - v.fromX) * p + 0.5) * T;
          const cy = oy + (v.fromY + (v.toY - v.fromY) * p + 0.5) * T;
          ctx.fillStyle = v.color || '#fde047';
          ctx.fillRect(Math.round(cx - 4), Math.round(cy - 4), 8, 8);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(cx - 2), Math.round(cy - 2), 4, 4);
        } else if (v.tipo === 'slash') {
          const cx = ox + (v.toX + 0.5) * T;
          const cy = oy + (v.toY + 0.5) * T;
          ctx.save();
          ctx.globalAlpha = 1 - p;
          ctx.strokeStyle = v.color || '#ffffff';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(cx - T * 0.35, cy - T * 0.35);
          ctx.lineTo(cx + T * 0.35, cy + T * 0.35);
          ctx.stroke();
          ctx.restore();
        } else if (v.tipo === 'explosion') {
          const cx = ox + (v.x + 0.5) * T;
          const cy = oy + (v.y + 0.5) * T;
          ctx.save();
          ctx.globalAlpha = 1 - p;
          ctx.fillStyle = v.color || '#f97316';
          const r = T * (0.2 + p * 0.6);
          ctx.fillRect(Math.round(cx - r), Math.round(cy - r), Math.round(r * 2), Math.round(r * 2));
          ctx.restore();
        } else if (v.tipo === 'aoe' && Array.isArray(v.cells)) {
          ctx.save();
          ctx.globalAlpha = (1 - p) * 0.65;
          ctx.fillStyle = v.color || '#f97316';
          for (const c of v.cells) {
            ctx.fillRect(ox + c.x * T + 2, oy + c.y * T + 2, T - 4, T - 4);
          }
          ctx.restore();
        }
      }
      this.vfx = alive;
    }
  }

  root.MazmorraRenderer = MazmorraRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
