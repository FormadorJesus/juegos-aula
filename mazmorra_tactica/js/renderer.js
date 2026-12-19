/**
 * mazmorra_tactica/js/renderer.js
 * ============================================================================
 * MOTOR DE RENDERIZADO TÁCTICO GÓTICO ESTILO DIABLO (HD PIXEL ART + ILUMINACIÓN)
 * ============================================================================
 * Características visuales:
 *  - Losas góticas agrietadas, muros 3/4 con cornisa esculpida y sombreado ambiental
 *  - Sprites PNG góticos con sombras suaves proyectadas en el suelo y respiración viva
 *  - Iluminación dinámica cálida parpadeante de braseros, antorchas y conjuro Luz
 *  - Partículas ambientales de brasas incandescentes y polvo en suspensión
 *  - Recuadro rúnico dorado iluminado del personaje activo + aro heráldico de jugador
 *  - Zona de alcance de movimiento en tono acero espectral + flecha de ruta
 *  - Línea de Visión (LdV) en vivo con velo sombrío, cobertura (+2 CA) y rayo táctico
 *  - VFX ricos con múltiples partículas (bolas de fuego, rayos, tajos, curación) y sacudida
 */
(function (root) {
  'use strict';

  const PA = root.MazmorraPixelArt;
  const Geo = root.MazmorraGeo;

  class MazmorraRenderer {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.engine = engine;

      this.tilePx = 56;
      this.offsetX = 0;
      this.offsetY = 0;
      this.hoverTile = null;

      this.mostrarLdV = true;
      this.modoApuntado = null;

      this.moveMap = null;
      this.visMap = null;
      this.vfx = [];
      this.embers = [];
      this.shakeUntil = 0;
      this.shakeAmp = 0;
      this.rafId = null;

      // Posiciones suavizadas para animar desplazamientos fluidos
      this.visualPos = new Map();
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

      const rawTile = Math.floor(Math.min(pw / cols, ph / rows));
      this.tilePx = Math.max(28, rawTile);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(pw * dpr);
      this.canvas.height = Math.round(ph * dpr);
      this.canvas.style.width = `${pw}px`;
      this.canvas.style.height = `${ph}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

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
      const now = performance.now();
      const particles = [];
      if (v.tipo === 'explosion' || v.tipo === 'aoe') {
        const count = v.tipo === 'aoe' ? 28 : 16;
        const cx = v.tipo === 'aoe' && v.cells?.length ? v.cells[Math.floor(v.cells.length / 2)].x : (v.x || 0);
        const cy = v.tipo === 'aoe' && v.cells?.length ? v.cells[Math.floor(v.cells.length / 2)].y : (v.y || 0);
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 0.6 + Math.random() * 1.9;
          particles.push({
            x: cx + 0.5, y: cy + 0.5,
            vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.5,
            sz: 2 + Math.random() * 3.5
          });
        }
        this.triggerShake(5, 240);
      } else if (v.tipo === 'slash') {
        this.triggerShake(3, 140);
      }
      this.vfx.push({
        ...v,
        particles,
        born: now,
        dur: v.dur || (v.tipo === 'floatText' ? 1200 : 520)
      });
    }

    triggerShake(amp, ms) {
      this.shakeAmp = Math.max(this.shakeAmp, amp);
      this.shakeUntil = Math.max(this.shakeUntil, performance.now() + ms);
    }

    getSmoothPos(ent) {
      const cur = this.visualPos.get(ent.id);
      if (!cur) {
        const p = { x: ent.x, y: ent.y };
        this.visualPos.set(ent.id, p);
        return p;
      }
      cur.x += (ent.x - cur.x) * 0.28;
      cur.y += (ent.y - cur.y) * 0.28;
      if (Math.abs(ent.x - cur.x) < 0.01) cur.x = ent.x;
      if (Math.abs(ent.y - cur.y) < 0.01) cur.y = ent.y;
      return cur;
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

    updateEmbers(ts, eng) {
      // Generar brasas flotantes desde braseros y antorchas revelados
      if (this.embers.length < 36 && Math.random() < 0.35) {
        const lights = eng.muebles.filter((m) =>
          (m.tipo === 'brasero' || m.tipo === 'antorcha_muro') && Geo.isTileRevealed(eng, m.x, m.y)
        );
        if (lights.length > 0) {
          const src = lights[Math.floor(Math.random() * lights.length)];
          this.embers.push({
            x: src.x + 0.3 + Math.random() * 0.4,
            y: src.y + 0.25 + Math.random() * 0.25,
            vx: (Math.random() - 0.5) * 0.008,
            vy: -(0.008 + Math.random() * 0.014),
            born: ts,
            life: 1100 + Math.random() * 1100,
            sz: 1.5 + Math.random() * 2
          });
        }
      }
      const alive = [];
      for (const em of this.embers) {
        if (ts - em.born >= em.life) continue;
        em.x += em.vx + Math.sin(ts / 300 + em.born) * 0.002;
        em.y += em.vy;
        alive.push(em);
      }
      this.embers = alive;
    }

    render(ts) {
      const eng = this.engine;
      if (!eng.screen) return;

      const ctx = this.ctx;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = this.canvas.width / dpr;
      const ch = this.canvas.height / dpr;
      const T = this.tilePx;
      let ox = this.offsetX;
      let oy = this.offsetY;

      // Sacudida de cámara sutil en impactos críticos o explosiones
      if (ts < this.shakeUntil) {
        const k = (this.shakeUntil - ts) / 240;
        ox += Math.round((Math.random() - 0.5) * 2 * this.shakeAmp * k);
        oy += Math.round((Math.random() - 0.5) * 2 * this.shakeAmp * k);
      } else {
        this.shakeAmp = 0;
      }

      const themeId = (eng.aventura && eng.aventura.tema) || 'cripta';
      const th = PA.THEMES[themeId] || PA.THEMES.cripta;
      const pulse = 0.5 + 0.5 * Math.sin(ts / 240);
      const scr = eng.screen;
      const active = eng.getEntidadActiva();

      // Fondo obsidiana de la mazmorra
      ctx.fillStyle = th.voidBg;
      ctx.fillRect(0, 0, cw, ch);

      // 1. SUELO GÓTICO Y MUROS 3/4
      ctx.imageSmoothingEnabled = true;
      for (let y = 0; y < scr.alto; y++) {
        for (let x = 0; x < scr.ancho; x++) {
          const px = ox + x * T;
          const py = oy + y * T;
          const revealed = Geo.isTileRevealed(eng, x, y);

          if (!revealed) {
            ctx.fillStyle = '#050406';
            ctx.fillRect(px, py, T, T);
            continue;
          }

          const chTile = scr.mapa[y][x];
          const door = Geo.getDoorAt(eng, x, y);
          const v4 = ((x * 13 + y * 29) & 3);

          if (chTile === '#' && !door) {
            const belowFloor = y + 1 < scr.alto && scr.mapa[y + 1][x] !== '#';
            const img = PA.getImage(belowFloor ? `tile:wall_front_${v4}` : `tile:wall_top_${v4}`);
            if (img) {
              ctx.drawImage(img, px, py, T, T);
            } else {
              ctx.fillStyle = belowFloor ? '#2f2928' : '#181416';
              ctx.fillRect(px, py, T, T);
            }
            // Reborde sutil de profundidad en la base del muro
            if (belowFloor) {
              ctx.fillStyle = 'rgba(0,0,0,0.45)';
              ctx.fillRect(px, py + T - 3, T, 3);
            }
          } else {
            // Suelo de piedra gótica
            const fImg = PA.getImage(`tile:${th.floorPrefix}_${v4}`);
            if (fImg) {
              ctx.drawImage(fImg, px, py, T, T);
            } else {
              ctx.fillStyle = '#252122';
              ctx.fillRect(px, py, T, T);
            }

            // Alfombra carmesí desgastada si tile === ','
            if (chTile === ',') {
              ctx.fillStyle = 'rgba(115, 22, 26, 0.55)';
              ctx.fillRect(px + 3, py + 3, T - 6, T - 6);
              ctx.strokeStyle = 'rgba(184, 134, 45, 0.5)';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(px + 4.5, py + 4.5, T - 9, T - 9);
            }

            // Sombra ambiental proyectada por muros norte y oeste (efecto 3D Diablo)
            if (y > 0 && scr.mapa[y - 1][x] === '#') {
              const gN = ctx.createLinearGradient(px, py, px, py + T * 0.42);
              gN.addColorStop(0, 'rgba(4, 2, 5, 0.72)');
              gN.addColorStop(1, 'rgba(4, 2, 5, 0)');
              ctx.fillStyle = gN;
              ctx.fillRect(px, py, T, T * 0.42);
            }
            if (x > 0 && scr.mapa[y][x - 1] === '#') {
              const gW = ctx.createLinearGradient(px, py, px + T * 0.28, py);
              gW.addColorStop(0, 'rgba(4, 2, 5, 0.45)');
              gW.addColorStop(1, 'rgba(4, 2, 5, 0)');
              ctx.fillStyle = gW;
              ctx.fillRect(px, py, T * 0.28, T);
            }

            // Sutil rejilla táctica oscura (casi invisible, solo para lectura de casillas)
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.26)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);

            // Puerta en umbral
            if (door) {
              this.drawDoorTile(ctx, door, px, py, T, v4);
            }
          }
        }
      }

      // 2. ZONAS MÁGICAS (TELARAÑA) Y TRAMPAS REVELADAS
      for (const z of eng.zonas) {
        for (const c of z.celdas) {
          const px = ox + c.x * T;
          const py = oy + c.y * T;
          ctx.fillStyle = 'rgba(210, 220, 232, 0.22)';
          ctx.fillRect(px + 2, py + 2, T - 4, T - 4);
          ctx.strokeStyle = 'rgba(235, 240, 248, 0.6)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px + 4, py + 4); ctx.lineTo(px + T - 4, py + T - 4);
          ctx.moveTo(px + T - 4, py + 4); ctx.lineTo(px + 4, py + T - 4);
          ctx.moveTo(px + T / 2, py + 3); ctx.lineTo(px + T / 2, py + T - 3);
          ctx.stroke();
        }
      }

      const trapAssetMap = {
        foso_oculto: 'prop:trampa_foso',
        dardos_envenenados: 'prop:trampa_dardos',
        cuchilla_pendular: 'prop:trampa_cuchilla',
        runa_explosiva: 'prop:trampa_runa'
      };
      for (const tr of eng.trampas) {
        if (!tr.revelada || tr.desactivada) continue;
        const px = ox + tr.x * T;
        const py = oy + tr.y * T;
        const img = PA.getImage(trapAssetMap[tr.tipo]);
        if (img) {
          ctx.drawImage(img, px - 2, py - 2, T + 4, T + 4);
          if (tr.tipo === 'runa_explosiva') {
            ctx.fillStyle = `rgba(255, 70, 20, ${0.12 + pulse * 0.14})`;
            ctx.fillRect(px + 2, py + 2, T - 4, T - 4);
          }
        }
      }

      // 3. CAPA TÁCTICA: LÍNEA DE VISIÓN (LdV) DEL PERSONAJE ACTIVO
      if (active && this.mostrarLdV && this.visMap) {
        for (const [k, res] of this.visMap.entries()) {
          const [x, y] = k.split(',').map(Number);
          const px = ox + x * T;
          const py = oy + y * T;
          if (!res.visible) {
            ctx.fillStyle = 'rgba(4, 3, 7, 0.62)';
            ctx.fillRect(px, py, T, T);
          } else if (res.cover) {
            ctx.fillStyle = 'rgba(217, 130, 24, 0.14)';
            ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
            ctx.strokeStyle = 'rgba(234, 165, 58, 0.42)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 1.5, py + 1.5, T - 3, T - 3);
          } else {
            ctx.fillStyle = 'rgba(255, 232, 185, 0.045)';
            ctx.fillRect(px, py, T, T);
          }
        }
      }

      // 4. CAPA TÁCTICA: ZONA DE ALCANCE DE MOVIMIENTO DEL PERSONAJE ACTIVO
      if (active && active.bando === 'heroe' && this.moveMap && !this.modoApuntado) {
        const reachSet = new Set(this.moveMap.reachable.map((c) => Geo.keyOf(c.x, c.y)));
        for (const cell of this.moveMap.reachable) {
          const px = ox + cell.x * T;
          const py = oy + cell.y * T;
          ctx.fillStyle = `rgba(96, 165, 220, ${0.13 + pulse * 0.06})`;
          ctx.fillRect(px + 1, py + 1, T - 2, T - 2);

          ctx.fillStyle = `rgba(147, 197, 253, ${0.52 + pulse * 0.22})`;
          if (!reachSet.has(Geo.keyOf(cell.x, cell.y - 1))) ctx.fillRect(px, py, T, 2);
          if (!reachSet.has(Geo.keyOf(cell.x, cell.y + 1))) ctx.fillRect(px, py + T - 2, T, 2);
          if (!reachSet.has(Geo.keyOf(cell.x - 1, cell.y))) ctx.fillRect(px, py, 2, T);
          if (!reachSet.has(Geo.keyOf(cell.x + 1, cell.y))) ctx.fillRect(px + T - 2, py, 2, T);
        }

        // Previsualización de ruta al pasar el ratón
        if (this.hoverTile && reachSet.has(Geo.keyOf(this.hoverTile.x, this.hoverTile.y))) {
          const path = this.moveMap.getPath(this.hoverTile.x, this.hoverTile.y) || [];
          ctx.save();
          ctx.strokeStyle = '#e8b954';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(ox + (active.x + 0.5) * T, oy + (active.y + 0.5) * T);
          for (const st of path) {
            ctx.lineTo(ox + (st.x + 0.5) * T, oy + (st.y + 0.5) * T);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 2;
          ctx.strokeRect(ox + this.hoverTile.x * T + 2, oy + this.hoverTile.y * T + 2, T - 4, T - 4);
          ctx.restore();
        }
      }

      // 5. PREVISUALIZACIÓN DE APUNTADO (ATAQUE / CONJURO / ÁREA)
      if (active && active.bando === 'heroe' && this.modoApuntado) {
        this.drawTargetingOverlay(ctx, active, ox, oy, T, pulse);
      }

      // 6. RECUADRO RÚNICO ILUMINADO DEL PERSONAJE ACTIVO (bajo sus pies)
      if (active) {
        const sp = this.getSmoothPos(active);
        const s = Geo.entitySize(active);
        const ax = ox + sp.x * T;
        const ay = oy + sp.y * T;
        const aw = s * T;
        const ah = s * T;
        const isHero = active.bando === 'heroe';
        const mainCol = isHero ? '#f5c236' : '#dc2626';

        // Resplandor radial en la casilla activa
        const gAct = ctx.createRadialGradient(ax + aw / 2, ay + ah * 0.6, 2, ax + aw / 2, ay + ah * 0.55, aw * 0.65);
        gAct.addColorStop(0, isHero ? `rgba(245, 194, 54, ${0.34 + pulse * 0.16})` : `rgba(220, 38, 38, ${0.36 + pulse * 0.16})`);
        gAct.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gAct;
        ctx.fillRect(ax - 6, ay - 6, aw + 12, ah + 12);

        // Marco gótico iluminado + esquinas dobles
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(ax + 1.5, ay + 1.5, aw - 3, ah - 3);

        const cl = Math.max(8, Math.floor(T * 0.24));
        ctx.fillStyle = isHero ? '#fef08a' : '#fca5a5';
        ctx.fillRect(ax, ay, cl, 3); ctx.fillRect(ax, ay, 3, cl);
        ctx.fillRect(ax + aw - cl, ay, cl, 3); ctx.fillRect(ax + aw - 3, ay, 3, cl);
        ctx.fillRect(ax, ay + ah - 3, cl, 3); ctx.fillRect(ax, ay + ah - cl, 3, cl);
        ctx.fillRect(ax + aw - cl, ay + ah - 3, cl, 3); ctx.fillRect(ax + aw - 3, ay + ah - cl, 3, cl);
      }

      // 7. ORDENAMIENTO POR PROFUNDIDAD Y (MUEBLES + ENEMIGOS + HÉROES) PARA 3/4 REALISTA
      const drawables = [];

      for (const m of eng.muebles) {
        if (!Geo.isTileRevealed(eng, m.x, m.y)) continue;
        drawables.push({ sortY: m.y + 0.4, kind: 'prop', data: m });
      }
      for (const en of eng.enemigos) {
        if (!en.vivo || !en.revelado) continue;
        const sp = this.getSmoothPos(en);
        drawables.push({ sortY: sp.y + (en.tamano || 1) - 0.1, kind: 'enemy', data: en, pos: sp });
      }
      for (const hero of eng.heroes) {
        if (hero.muerto) continue;
        const sp = this.getSmoothPos(hero);
        drawables.push({ sortY: sp.y + 0.9, kind: 'hero', data: hero, pos: sp });
      }

      drawables.sort((a, b) => a.sortY - b.sortY);

      for (const item of drawables) {
        if (item.kind === 'prop') this.drawProp(ctx, item.data, ox, oy, T, ts);
        else if (item.kind === 'enemy') this.drawEnemy(ctx, item.data, item.pos, ox, oy, T, ts, active);
        else this.drawHero(ctx, item.data, item.pos, ox, oy, T, ts);
      }

      // 8. INVOCACIONES (Arma Espiritual)
      for (const inv of eng.invocaciones) {
        const cx = ox + (inv.x + 0.5) * T;
        const cy = oy + (inv.y + 0.35) * T + Math.sin(ts / 180) * 3;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, T * 0.4);
        g.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
        g.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, T * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `bold ${Math.round(T * 0.44)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('⚔️', cx, cy + 5);
      }

      // 9. CAPA DE ILUMINACIÓN DINÁMICA DIABLO (OSCURIDAD + HALOS DE FUEGO PARPADEANTES)
      this.renderLightingAndEmbers(ctx, eng, ox, oy, T, ts, th);

      // 10. RAYO INTERACTIVO DE LÍNEA DE VISIÓN AL PASAR EL CURSOR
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

          if (hovEnt || this.modoApuntado || !los.visible || los.cover) {
            const label = !los.visible
              ? `🚫 SIN LdV (${dist} cas.)`
              : (los.cover ? `🛡️ COBERTURA +2 CA (${dist} cas.)` : `👁️ LdV DESPEJADA (${dist} cas.)`);
            const bg = !los.visible ? '#7f1d1d' : (los.cover ? '#92400e' : '#14532d');
            this.drawMiniBadge(ctx, (sx1 + sx2) / 2, (sy1 + sy2) / 2 - 12, label, bg);
          }
          ctx.restore();
        }
      }

      // 11. ETIQUETAS GÓTICAS DE SALAS REVELADAS
      ctx.save();
      ctx.font = '700 10px "Cinzel", serif';
      ctx.textAlign = 'left';
      for (const room of eng.salas) {
        if (!room.revelada) continue;
        const [x1, y1] = room.bounds;
        const rx = ox + x1 * T + 5;
        const ry = oy + y1 * T + 13;
        const tag = `${room.nombre}${room.iluminada ? '' : ' · Oscuridad'}`;
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillStyle = 'rgba(10, 7, 8, 0.78)';
        ctx.fillRect(rx - 4, ry - 9, tw, 14);
        ctx.strokeStyle = 'rgba(180, 134, 58, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx - 3.5, ry - 8.5, tw - 1, 13);
        ctx.fillStyle = room.iluminada ? '#e7d7be' : '#94a3b8';
        ctx.fillText(tag, rx + 1, ry + 1);
      }
      ctx.restore();

      // 12. EFECTOS VISUALES DE COMBATE Y MAGIA
      this.renderVfx(ctx, ts, ox, oy, T);

      // 13. VIÑETA GÓTICA SUTIL EN LOS BORDES DEL LIENZO
      const vig = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.38, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(4, 2, 4, 0.55)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cw, ch);
    }

    drawDoorTile(ctx, door, px, py, T, v4) {
      if (door.tipo === 'secreta' && !door.descubierta) {
        const wImg = PA.getImage(`tile:wall_front_${v4}`);
        if (wImg) ctx.drawImage(wImg, px, py, T, T);
        return;
      }
      if (door.abierta) {
        // Umbral abierto con jamba lateral de piedra oscura
        ctx.fillStyle = 'rgba(20, 14, 12, 0.55)';
        ctx.fillRect(px, py, Math.max(4, T * 0.12), T);
        ctx.fillRect(px + T - Math.max(4, T * 0.12), py, Math.max(4, T * 0.12), T);
        return;
      }
      const dImg = PA.getImage('prop:puerta_cerrada');
      if (dImg) {
        ctx.drawImage(dImg, px - 2, py - 4, T + 4, T + 5);
      }
      // Indicador visual de cerradura dorada o sello secreto
      if (!door.desbloqueada) {
        this.drawMiniBadge(ctx, px + T / 2, py + T * 0.72, `🔒 ${door.cd || 12}`, '#78350f');
      } else if (door.tipo === 'secreta') {
        this.drawMiniBadge(ctx, px + T / 2, py + T * 0.72, '🔎', '#1e3a5f');
      }
    }

    drawProp(ctx, m, ox, oy, T, ts) {
      const px = ox + m.x * T;
      const py = oy + m.y * T;
      const map = {
        cofre: m.abierto ? 'prop:cofre_abierto' : 'prop:cofre_cerrado',
        columna: 'prop:columna',
        mesa: 'prop:mesa',
        altar: 'prop:altar',
        brasero: 'prop:brasero',
        antorcha_muro: 'prop:antorcha_muro',
        salida: 'prop:salida'
      };
      const img = PA.getImage(map[m.tipo]);
      if (!img) return;

      // Sombra de contacto
      if (m.tipo !== 'salida') {
        ctx.fillStyle = 'rgba(4, 2, 5, 0.52)';
        ctx.beginPath();
        ctx.ellipse(px + T / 2, py + T * 0.84, T * 0.36, T * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (m.tipo === 'columna') {
        // Las columnas sobresalen ligeramente hacia arriba para efecto 3/4 arquitectónico
        ctx.drawImage(img, px - T * 0.08, py - T * 0.32, T * 1.16, T * 1.32);
      } else if (m.tipo === 'brasero' || m.tipo === 'antorcha_muro') {
        const flick = Math.sin(ts / 90 + m.x * 3) * 0.03;
        ctx.drawImage(img, px - T * 0.06, py - T * (0.16 + flick), T * 1.12, T * (1.16 + flick));
      } else {
        ctx.drawImage(img, px - T * 0.06, py - T * 0.08, T * 1.12, T * 1.12);
      }
    }

    drawHero(ctx, hero, pos, ox, oy, T, ts) {
      const px = ox + pos.x * T;
      const py = oy + pos.y * T;
      const phase = (hero.id.charCodeAt(hero.id.length - 1) || 1) * 1.3;
      const breath = hero.pg > 0 ? Math.sin(ts / 340 + phase) * 0.025 : 0;

      // Aro heráldico sutil del color del jugador bajo los pies
      ctx.save();
      ctx.strokeStyle = hero.colorHex || '#e03e3e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px + T / 2, py + T * 0.84, T * 0.33, T * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Sombra proyectada en el suelo
      ctx.fillStyle = 'rgba(4, 2, 5, 0.62)';
      ctx.beginPath();
      ctx.ellipse(px + T / 2, py + T * 0.84, T * 0.30, T * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Aura de Espíritus Guardianes
      if ((hero.estados || []).some((e) => e.id === 'espiritus_guardianes')) {
        ctx.strokeStyle = 'rgba(245, 194, 54, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(ox + (hero.x - 2) * T + 2, oy + (hero.y - 2) * T + 2, T * 5 - 4, T * 5 - 4);
      }

      const invisible = (hero.estados || []).some((e) => e.id === 'invisible');
      if (invisible) ctx.globalAlpha = 0.42;

      const img = PA.getHeroSprite ? PA.getHeroSprite(hero) : PA.getImage(`hero:${hero.claseId}`);
      if (img) {
        const sw = T * 1.24;
        const sh = T * (1.24 + breath);
        const dx = px + (T - sw) / 2;
        const dy = py + T * 0.92 - sh;
        if (hero.pg <= 0) {
          // Caído: rotado lateralmente y oscurecido
          ctx.translate(px + T / 2, py + T * 0.65);
          ctx.rotate(Math.PI / 2);
          ctx.globalAlpha = 0.72;
          ctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
        } else {
          ctx.drawImage(img, dx, dy, sw, sh);
        }
      }
      ctx.restore();

      this.drawHpBar(ctx, px + 4, py + T - 6, T - 8, hero.pg, hero.pgMax, hero.colorHex || '#dc2626');
      this.drawStatusIcons(ctx, hero, px + T - 3, py + 8);
    }

    drawEnemy(ctx, en, pos, ox, oy, T, ts, active) {
      const s = en.tamano || 1;
      const px = ox + pos.x * T;
      const py = oy + pos.y * T;
      const w = s * T;
      const h = s * T;
      const phase = (en.x * 5 + en.y * 7) * 0.7;
      const breath = Math.sin(ts / 300 + phase) * 0.028;

      // Sombra proyectada
      ctx.fillStyle = 'rgba(4, 2, 5, 0.65)';
      ctx.beginPath();
      ctx.ellipse(px + w / 2, py + h * 0.86, w * 0.34, h * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Anillo sutil carmesí enemigo
      ctx.strokeStyle = 'rgba(185, 28, 28, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(px + w / 2, py + h * 0.86, w * 0.36, h * 0.15, 0, 0, Math.PI * 2);
      ctx.stroke();

      const img = PA.getImage(`enemy:${en.spriteId}`);
      if (img) {
        const mult = s === 2 ? 1.18 : 1.24;
        const sw = w * mult;
        const sh = h * (mult + breath);
        const dx = px + (w - sw) / 2;
        const dy = py + h * 0.93 - sh;
        ctx.drawImage(img, dx, dy, sw, sh);
      }

      if (active && active.bando === 'heroe' && Geo.isFlanking(this.engine, active, en)) {
        this.drawMiniBadge(ctx, px + w / 2, py - 5, 'FLANQUEO', '#15803d');
      }

      this.drawHpBar(ctx, px + 4, py + h - 6, w - 8, en.pg, en.pgMax, '#dc2626');
      this.drawStatusIcons(ctx, en, px + w - 3, py + 8);
    }

    renderLightingAndEmbers(ctx, eng, ox, oy, T, ts, th) {
      const scr = eng.screen;

      // 1. Salas sin iluminación: oscuridad atmosférica fría/obsidiana
      for (let y = 0; y < scr.alto; y++) {
        for (let x = 0; x < scr.ancho; x++) {
          if (!Geo.isTileRevealed(eng, x, y) || scr.mapa[y][x] === '#') continue;
          if (!Geo.isTileLit(eng, x, y)) {
            ctx.fillStyle = th.ambientDark;
            ctx.fillRect(ox + x * T, oy + y * T, T, T);
          }
        }
      }

      // 2. Halos cálidos parpadeantes en modo 'lighter' (auténtico brillo de antorcha Diablo!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (const m of eng.muebles) {
        if ((m.tipo !== 'brasero' && m.tipo !== 'antorcha_muro') || !Geo.isTileRevealed(eng, m.x, m.y)) continue;
        const cx = ox + (m.x + 0.5) * T;
        const cy = oy + (m.y + 0.35) * T;
        const flick = 0.92 + 0.08 * Math.sin(ts / 85 + m.x * 7) + 0.05 * Math.cos(ts / 140 + m.y * 5);
        const rad = T * 2.75 * flick;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        g.addColorStop(0, 'rgba(255, 165, 55, 0.34)');
        g.addColorStop(0.42, 'rgba(220, 95, 22, 0.14)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Antorchas llevadas por héroes o conjuro Luz
      for (const h of eng.heroes) {
        if (h.pg <= 0) continue;
        const hasTorch = h.antorchaTurnos > 0;
        const hasSpellLight = (h.estados || []).some((e) => e.id === 'iluminado');
        if (!hasTorch && !hasSpellLight) continue;
        const sp = this.getSmoothPos(h);
        const cx = ox + (sp.x + 0.5) * T;
        const cy = oy + (sp.y + 0.45) * T;
        const rad = T * 3.1;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        g.addColorStop(0, hasSpellLight ? 'rgba(255, 240, 175, 0.32)' : 'rgba(255, 170, 60, 0.32)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Brasas incandescentes flotando
      this.updateEmbers(ts, eng);
      for (const em of this.embers) {
        const alpha = 1 - (ts - em.born) / em.life;
        ctx.fillStyle = `rgba(255, 185, 65, ${(alpha * 0.85).toFixed(2)})`;
        ctx.fillRect(ox + em.x * T, oy + em.y * T, em.sz, em.sz);
      }

      ctx.restore();
    }

    drawTargetingOverlay(ctx, active, ox, oy, T, pulse) {
      const m = this.modoApuntado;
      const alcance = m.alcance || 1;
      const scr = this.engine.screen;

      for (let y = 0; y < scr.alto; y++) {
        for (let x = 0; x < scr.ancho; x++) {
          if (!Geo.isTileRevealed(this.engine, x, y)) continue;
          if (Geo.isSolidWall(this.engine, x, y) && m.tipo !== 'puerta') continue;
          const dist = Geo.tileDist(active.x, active.y, x, y, true);
          if (dist > alcance || (dist === 0 && m.tipo !== 'conjuro')) continue;
          const los = Geo.computeTileLoS(this.engine, active.x, active.y, x, y, 'heroe');
          if (!los.visible && m.tipo !== 'puerta') continue;

          ctx.fillStyle = m.tipo === 'conjuro'
            ? `rgba(234, 140, 35, ${0.14 + pulse * 0.08})`
            : `rgba(205, 38, 38, ${0.16 + pulse * 0.08})`;
          ctx.fillRect(ox + x * T + 1, oy + y * T + 1, T - 2, T - 2);
        }
      }

      if (m.area && this.hoverTile) {
        const areaCells = Geo.computeSpellArea(this.engine, m.area, active, this.hoverTile.x, this.hoverTile.y);
        for (const c of areaCells) {
          ctx.fillStyle = 'rgba(234, 88, 12, 0.42)';
          ctx.fillRect(ox + c.x * T + 1, oy + c.y * T + 1, T - 2, T - 2);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.strokeRect(ox + c.x * T + 1.5, oy + c.y * T + 1.5, T - 3, T - 3);
        }
      }
    }

    drawHpBar(ctx, x, y, w, pg, pgMax, color) {
      const ratio = Math.max(0, Math.min(1, pg / Math.max(1, pgMax)));
      ctx.fillStyle = '#070506';
      ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = '#24191b';
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, Math.round(w * ratio), 4);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, y, Math.round(w * ratio), 1);
    }

    drawStatusIcons(ctx, ent, rightX, topY) {
      const icons = {
        bendecido: '🌟', invisible: '👻', acelerado: '💨', escudo_arcano: '🛡️',
        iluminado: '✨', dormido: '💤', paralizado: '⛓️', apresado: '🕸️',
        ralentizado: '❄️', huyendo: '😱', marcado_ventaja: '🎯'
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
      ctx.fillStyle = bgColor || '#1c1516';
      ctx.fillRect(Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), h);
      ctx.strokeStyle = 'rgba(218, 174, 86, 0.72)';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(cx - w / 2) + 0.5, Math.round(cy - h / 2) + 0.5, Math.round(w) - 1, h - 1);
      ctx.fillStyle = '#fef3c7';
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
          const y = oy + (v.y + 0.15) * T - p * 32;
          ctx.save();
          ctx.globalAlpha = 1 - p * p;
          ctx.font = '900 17px "Cinzel", serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#070405';
          ctx.strokeText(v.text, x, y);
          ctx.fillStyle = v.color || '#fde047';
          ctx.fillText(v.text, x, y);
          ctx.restore();
        } else if (v.tipo === 'projectile') {
          const cx = ox + (v.fromX + (v.toX - v.fromX) * p + 0.5) * T;
          const cy = oy + (v.fromY + (v.toY - v.fromY) * p + 0.5) * T;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.4, v.color || '#f97316');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (v.tipo === 'slash') {
          const cx = ox + (v.toX + 0.5) * T;
          const cy = oy + (v.toY + 0.5) * T;
          ctx.save();
          ctx.globalAlpha = 1 - p;
          ctx.strokeStyle = v.color || '#fef3c7';
          ctx.lineWidth = 5 * (1 - p * 0.5);
          ctx.beginPath();
          ctx.arc(cx, cy, T * 0.42, -Math.PI * 0.75 + p * 0.6, Math.PI * 0.25 + p * 0.6);
          ctx.stroke();
          ctx.restore();
        } else if (v.tipo === 'explosion' || v.tipo === 'aoe') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          if (v.tipo === 'aoe' && Array.isArray(v.cells)) {
            ctx.globalAlpha = (1 - p) * 0.55;
            ctx.fillStyle = v.color || '#f97316';
            for (const c of v.cells) {
              ctx.fillRect(ox + c.x * T + 2, oy + c.y * T + 2, T - 4, T - 4);
            }
          }
          ctx.globalAlpha = 1 - p;
          ctx.fillStyle = v.color || '#fb923c';
          for (const pt of (v.particles || [])) {
            const px = ox + (pt.x + pt.vx * p) * T;
            const py = oy + (pt.y + pt.vy * p) * T;
            ctx.fillRect(px, py, pt.sz, pt.sz);
          }
          ctx.restore();
        }
      }
      this.vfx = alive;
    }
  }

  root.MazmorraRenderer = MazmorraRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
