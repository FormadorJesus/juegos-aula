/**
 * duelo_oeste/js/fondos.js
 * ============================================================================
 * 5 ESCENARIOS ANIMADOS 16-BIT PIXEL ART DEL VIEJO OESTE
 * ============================================================================
 */
(function (root) {
  'use strict';

  const registry = [];

  function register(bg) {
    registry.push(bg);
  }

  function list() {
    return registry.slice();
  }

  function get(id) {
    return registry.find((b) => b.id === id) || registry[0];
  }

  function drawTumbleweed(B, w, groundY, t, speed, phase) {
    const x = Math.floor(((t * speed + phase) % (w + 40)) - 20);
    const bounce = Math.abs(Math.sin(t * 5.2 + phase)) * 5;
    const y = Math.round(groundY + 5 - bounce);
    B.circle(x, y, 4, '#92400e');
    B.px(x - 2, y - 2, '#d97706');
    B.px(x + 2, y + 1, '#78350f');
    B.px(x, y, '#451a03');
    B.px(x + (Math.floor(t * 10) % 3) - 1, y - 1, '#f59e0b');
  }

  function drawCactus(B, x, baseY, h, colMain, colLight, colDark) {
    B.rect(x - 2, baseY - h, 5, h, colMain);
    B.vline(x - 1, baseY - h + 1, h - 1, colLight);
    B.vline(x + 2, baseY - h + 1, h - 1, colDark);
    // Brazo izquierdo
    const armY = baseY - Math.round(h * 0.62);
    B.rect(x - 7, armY, 5, 3, colMain);
    B.rect(x - 7, armY - 6, 3, 7, colMain);
    B.vline(x - 6, armY - 5, 5, colLight);
    // Brazo derecho
    const armY2 = baseY - Math.round(h * 0.45);
    B.rect(x + 3, armY2, 5, 3, colMain);
    B.rect(x + 5, armY2 - 7, 3, 8, colMain);
    B.vline(x + 6, armY2 - 6, 6, colLight);
  }

  // 1. CALLE MAYOR AL ATARDECER (Saloon, Oficina del Sheriff, torre de agua y ocaso)
  register({
    id: 'pueblo_oeste',
    nombre: 'Calle Mayor al Atardecer',
    icono: '🌅',
    subtitulo: 'Saloon, oficina del Sheriff y polvo dorado',
    groundYRatio: 0.74,
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      const groundY = Math.round(h * 0.74);

      B.ditherSky('west_sunset', groundY, ['#2e1065', '#7c2d12', '#c2410c', '#f59e0b', '#fde68a']);

      // Sol poniente enorme sobre el horizonte
      const sunX = Math.round(w * 0.5);
      const sunY = groundY - 12;
      B.circle(sunX, sunY, 22, '#fef08a', 0.25);
      B.circle(sunX, sunY, 16, '#fde047');
      B.circle(sunX, sunY, 12, '#fffbeb');

      // Nubes desplazándose
      const c1 = Math.floor(((t * 4) % (w + 40)) - 25);
      const c2 = Math.floor(((t * 2.5 + w * 0.55) % (w + 40)) - 25);
      B.cloud(c1, 14, '#fef08a', '#fb923c', '#9a3412');
      B.cloud(c2, 24, '#fde68a', '#f97316', '#7c2d12');

      // Mesetas lejanas
      for (let x = 0; x < w; x++) {
        const mh = Math.round(10 + Math.max(0, Math.sin(x * 0.03)) * 12 + (Math.floor(x / 32) % 2) * 5);
        B.vline(x, groundY - mh, mh, '#7c2d12');
      }

      // Edificio SALOON (izquierda)
      const sx = Math.round(w * 0.06);
      const sw = 68;
      const sh = 46;
      B.rect(sx, groundY - sh, sw, sh, '#5c2d16');
      B.rect(sx - 2, groundY - sh - 6, sw + 4, 8, '#78350f');
      B.hline(sx - 2, groundY - sh - 6, sw + 4, '#d97706');
      // Letrero SALOON
      B.rect(sx + 10, groundY - sh - 4, 48, 5, '#fef3c7');
      B.hline(sx + 14, groundY - sh - 2, 40, '#78350f');
      // Ventanas cálidas iluminadas
      B.rect(sx + 8, groundY - 34, 12, 12, '#fde047');
      B.rect(sx + 48, groundY - 34, 12, 12, '#fde047');
      B.vline(sx + 14, groundY - 34, 12, '#78350f');
      B.vline(sx + 54, groundY - 34, 12, '#78350f');
      // Puertas batientes del Saloon
      B.rect(sx + 26, groundY - 22, 16, 22, '#291208');
      B.rect(sx + 27, groundY - 16, 6, 12, '#92400e');
      B.rect(sx + 35, groundY - 16, 6, 12, '#92400e');
      // Porche
      B.hline(sx - 3, groundY - 22, sw + 6, '#92400e');

      // Oficina del SHERIFF (derecha)
      const rx = Math.round(w * 0.77);
      const rw = 66;
      const rh = 42;
      B.rect(rx, groundY - rh, rw, rh, '#6b3416');
      B.rect(rx - 2, groundY - rh - 5, rw + 4, 7, '#451a03');
      B.rect(rx + 12, groundY - rh - 3, 42, 4, '#fde68a');
      // Ventana con barrotes y luz
      B.rect(rx + 9, groundY - 28, 13, 12, '#fbbf24');
      B.vline(rx + 13, groundY - 28, 12, '#1e293b');
      B.vline(rx + 18, groundY - 28, 12, '#1e293b');
      B.rect(rx + 36, groundY - 22, 14, 22, '#3b180a');
      B.circle(rx + 43, groundY - 33, 3, '#fde047'); // estrella sheriff

      // Torre de agua al fondo centro-izquierda
      const tx = Math.round(w * 0.30);
      B.line(tx, groundY, tx + 4, groundY - 28, '#451a03');
      B.line(tx + 18, groundY, tx + 14, groundY - 28, '#451a03');
      B.rect(tx + 2, groundY - 40, 14, 13, '#78350f');
      B.rect(tx, groundY - 43, 18, 3, '#451a03');

      // Suelo polvoriento de la calle mayor
      B.rect(0, groundY, w, h - groundY, '#9a5b2c');
      B.hline(0, groundY, w, '#d97706');
      B.hline(0, groundY + 1, w, '#fbbf24', 0.45);
      for (let i = 0; i < 45; i++) {
        const px = Math.round(B.hash(i * 19) * w);
        const py = Math.round(groundY + 4 + B.hash(i * 31) * (h - groundY - 6));
        B.rect(px, py, 2 + (i % 3), 1, i % 2 === 0 ? '#78350f' : '#c2783e');
      }

      // Planta rodadora cruzando la calle
      drawTumbleweed(B, w, groundY, t, 22, 40);
    }
  });

  // 2. CAÑÓN ROJO AL MEDIODÍA (Monument Valley, cactus y buitre planeando)
  register({
    id: 'canon_rojo',
    nombre: 'Cañón Rojo',
    icono: '🌵',
    subtitulo: 'Mesetas ardientes, cactus saguaro y cielo azul',
    groundYRatio: 0.74,
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      const groundY = Math.round(h * 0.74);

      B.ditherSky('canyon_sky', groundY, ['#0369a1', '#0ea5e9', '#7dd3fc', '#fef08a']);

      // Sol radiante
      B.circle(Math.round(w * 0.82), 20, 11, '#fef08a', 0.35);
      B.circle(Math.round(w * 0.82), 20, 8, '#fffbeb');

      // Mesetas icónicas de roca roja
      const mesas = [
        { x: 0.08, w: 54, h: 42, col: '#9a3412', hi: '#ea580c' },
        { x: 0.36, w: 72, h: 52, col: '#7c2d12', hi: '#c2410c' },
        { x: 0.68, w: 62, h: 46, col: '#9a3412', hi: '#ea580c' }
      ];
      mesas.forEach((m) => {
        const mx = Math.round(w * m.x);
        B.rect(mx, groundY - m.h, m.w, m.h, m.col);
        B.rect(mx + 6, groundY - m.h - 6, m.w - 12, 6, m.col);
        B.hline(mx + 6, groundY - m.h - 6, m.w - 12, m.hi);
        B.vline(mx + 2, groundY - m.h + 2, m.h - 4, m.hi, 0.45);
      });

      // Buitre planeando en el cielo
      const vx = Math.floor(((t * 14 + 30) % (w + 30)) - 15);
      const vy = Math.round(24 + Math.sin(t * 2.4) * 5);
      const flap = Math.sin(t * 6) > 0 ? -1 : 1;
      B.line(vx - 5, vy + flap, vx, vy, '#1e293b');
      B.line(vx, vy, vx + 5, vy + flap, '#1e293b');

      // Cactus saguaros
      drawCactus(B, Math.round(w * 0.14), groundY + 2, 26, '#15803d', '#22c55e', '#14532d');
      drawCactus(B, Math.round(w * 0.87), groundY + 3, 28, '#15803d', '#22c55e', '#14532d');
      drawCactus(B, Math.round(w * 0.52), groundY, 16, '#166534', '#22c55e', '#14532d');

      // Arena rojiza del cañón
      B.rect(0, groundY, w, h - groundY, '#b45309');
      B.hline(0, groundY, w, '#f59e0b');
      for (let i = 0; i < 40; i++) {
        const px = Math.round(B.hash(i * 23) * w);
        const py = Math.round(groundY + 5 + B.hash(i * 41) * (h - groundY - 7));
        B.rect(px, py, 3, 1, i % 2 === 0 ? '#78350f' : '#d97706');
      }

      drawTumbleweed(B, w, groundY, t, 28, 120);
    }
  });

  // 3. VÍAS DEL EXPRESO (Puente ferroviario y locomotora de vapor en movimiento)
  register({
    id: 'via_tren',
    nombre: 'Vías del Expreso',
    icono: '🚂',
    subtitulo: 'Locomotora de vapor cruzando el viaducto',
    groundYRatio: 0.74,
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      const groundY = Math.round(h * 0.74);

      B.ditherSky('train_sky', groundY, ['#1e3a8a', '#3b82f6', '#fb923c', '#fde68a']);

      // Cordillera al fondo
      for (let x = 0; x < w; x++) {
        const mh = Math.round(14 + Math.abs(Math.sin(x * 0.025 + 1)) * 18);
        B.vline(x, groundY - mh, mh, '#5b2c1d');
      }

      // Viaducto de madera del tren
      const bridgeY = groundY - 26;
      B.rect(0, bridgeY, w, 4, '#451a03');
      B.hline(0, bridgeY, w, '#92400e');
      for (let x = 8; x < w; x += 22) {
        B.rect(x, bridgeY + 4, 3, 22, '#3b180a');
        B.line(x + 3, bridgeY + 4, x + 21, bridgeY + 24, '#5c2d16');
      }

      // Locomotora de vapor + 2 vagones cruzando el viaducto
      const tx = Math.floor(((t * 26) % (w + 130)) - 95);
      // Humo de la chimenea
      for (let k = 0; k < 4; k++) {
        const sx = tx + 24 - k * 9 - Math.round(Math.sin(t * 5 + k) * 2);
        const sy = bridgeY - 15 - k * 4;
        B.circle(sx, sy, 3 + k, '#f1f5f9', Math.max(0.18, 0.75 - k * 0.16));
      }
      // Máquina
      B.rect(tx + 12, bridgeY - 10, 18, 9, '#1e293b');
      B.rect(tx + 24, bridgeY - 14, 4, 5, '#0f172a'); // chimenea
      B.rect(tx + 6, bridgeY - 13, 8, 12, '#7f1d1d'); // cabina
      B.rect(tx + 8, bridgeY - 11, 4, 4, '#fde047');  // ventana
      B.rect(tx + 30, bridgeY - 4, 4, 3, '#dc2626');  // quitavacas
      // Vagones
      B.rect(tx - 24, bridgeY - 11, 26, 10, '#78350f');
      B.rect(tx - 54, bridgeY - 11, 26, 10, '#92400e');
      for (let v = 0; v < 3; v++) {
        B.rect(tx - 20 + v * 7, bridgeY - 8, 4, 4, '#fde68a');
        B.rect(tx - 50 + v * 7, bridgeY - 8, 4, 4, '#fde68a');
      }

      // Suelo con traviesas cerca del borde
      B.rect(0, groundY, w, h - groundY, '#854d27');
      B.hline(0, groundY, w, '#d97706');
      B.hline(0, h - 7, w, '#94a3b8', 0.65);
      for (let x = 4; x < w; x += 12) {
        B.rect(x, h - 8, 4, 4, '#451a03');
      }
    }
  });

  // 4. PUEBLO FANTASMA A MEDIANOCHE (Luna llena, faroles y luciérnagas)
  register({
    id: 'noche_luna',
    nombre: 'Pueblo Fantasma',
    icono: '🌙',
    subtitulo: 'Duelo bajo la luna llena y faroles oscilantes',
    groundYRatio: 0.74,
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      const groundY = Math.round(h * 0.74);

      B.ditherSky('west_night', groundY, ['#020617', '#0f172a', '#1e1b4b', '#312e81']);

      // Estrellas
      for (let i = 0; i < 45; i++) {
        const sx = Math.round(B.hash(i * 17) * w);
        const sy = Math.round(B.hash(i * 29) * (groundY - 12));
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 2.2 + i));
        B.star(sx, sy, i % 6 === 0 ? '#bae6fd' : '#f8fafc', i % 13 === 0 && tw > 0.75, tw);
      }

      // Luna llena plateada
      const mx = Math.round(w * 0.5);
      const my = 26;
      B.circle(mx, my, 18, '#bae6fd', 0.16);
      B.circle(mx, my, 13, '#e2e8f0');
      B.circle(mx - 3, my - 2, 3, '#cbd5e1');
      B.circle(mx + 4, my + 3, 2, '#94a3b8');

      // Siluetas de casas abandonadas y postes con farol
      B.rect(Math.round(w * 0.05), groundY - 40, 56, 40, '#0f172a');
      B.rect(Math.round(w * 0.80), groundY - 44, 62, 44, '#0f172a');

      // Faroles cálidos brillando
      const lanterns = [Math.round(w * 0.22), Math.round(w * 0.76)];
      lanterns.forEach((lx, i) => {
        B.vline(lx, groundY - 30, 30, '#1e293b');
        B.hline(lx, groundY - 30, 6, '#1e293b');
        const sway = Math.round(Math.sin(t * 2.6 + i) * 1);
        const fx = lx + 5 + sway;
        const fy = groundY - 26;
        B.circle(fx, fy, 9, '#f59e0b', 0.22 + 0.08 * Math.sin(t * 7 + i));
        B.rect(fx - 1, fy - 2, 3, 4, '#fde047');
      });

      // Suelo nocturno azulado-tierra
      B.rect(0, groundY, w, h - groundY, '#1e293b');
      B.hline(0, groundY, w, '#475569');
      for (let i = 0; i < 24; i++) {
        const fx = Math.round(((B.hash(i * 37) * w + Math.sin(t + i) * 6) % w + w) % w);
        const fy = Math.round(groundY - 6 - B.hash(i * 51) * 24);
        B.px(fx, fy, '#fde047', 0.35 + 0.65 * Math.abs(Math.sin(t * 3 + i * 2)));
      }
    }
  });

  // 5. MINA DE ORO (Entrada de túnel, vigas de madera y vetas brillantes)
  register({
    id: 'mina_oro',
    nombre: 'Mina de Oro',
    icono: '⛏️',
    subtitulo: 'Vigas de madera, faroles y vetas de oro',
    groundYRatio: 0.74,
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      const groundY = Math.round(h * 0.74);

      B.ditherSky('mine_sky', groundY, ['#1c1917', '#44403c', '#78350f', '#b45309']);

      // Ladera rocosa de la mina
      for (let x = 0; x < w; x++) {
        const rh = Math.round(28 + Math.sin(x * 0.03) * 14 + Math.cos(x * 0.09) * 5);
        B.vline(x, groundY - rh, rh, '#44403c');
      }

      // Entrada central del túnel de la mina
      const cx = Math.round(w * 0.5);
      B.rect(cx - 26, groundY - 36, 52, 36, '#0c0a09');
      // Marco de vigas de madera
      B.rect(cx - 30, groundY - 40, 60, 6, '#78350f');
      B.rect(cx - 30, groundY - 34, 6, 34, '#78350f');
      B.rect(cx + 24, groundY - 34, 6, 34, '#78350f');
      // Farol en la entrada
      B.circle(cx, groundY - 32, 10, '#f59e0b', 0.25 + 0.1 * Math.sin(t * 6));
      B.rect(cx - 1, groundY - 34, 3, 4, '#fef08a');

      // Vetas de oro destellando en la roca
      for (let i = 0; i < 14; i++) {
        const gx = Math.round(B.hash(i * 29) * w);
        const gy = Math.round(groundY - 8 - B.hash(i * 43) * 20);
        if (Math.abs(gx - cx) < 32) continue;
        const glow = Math.sin(t * 4 + i * 2) > 0.35;
        B.rect(gx, gy, 2, 2, glow ? '#fde047' : '#d97706');
      }

      // Suelo rocoso con arena dorada
      B.rect(0, groundY, w, h - groundY, '#57534e');
      B.hline(0, groundY, w, '#a8a29e');
      for (let i = 0; i < 36; i++) {
        const px = Math.round(B.hash(i * 19) * w);
        const py = Math.round(groundY + 5 + B.hash(i * 31) * (h - groundY - 7));
        B.rect(px, py, 2, 1, i % 5 === 0 ? '#fde047' : '#292524');
      }
    }
  });

  root.WestFondos = {
    register,
    list,
    get
  };
})(typeof window !== 'undefined' ? window : globalThis);
