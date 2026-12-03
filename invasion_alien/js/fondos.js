/**
 * invasion_alien/js/fondos.js
 * ============================================================================
 * 5 ESCENARIOS ANIMADOS 16-BIT PIXEL ART PARA EL CAMPO DE DEFENSA (4 CARRILES)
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

  // 1. BASE LUNAR (Cráteres, Tierra azul en el horizonte, estrellas y radar)
  register({
    id: 'base_lunar',
    nombre: 'Base Lunar',
    icono: '🌑',
    subtitulo: 'Mar de la Tranquilidad bajo el brillo de la Tierra',
    accentColor: '#38bdf8',
    laneTint: 'rgba(56, 189, 248, 0.08)',
    deckColor: '#1e293b',
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      B.ditherSky('lunar_sky', h, ['#030712', '#081226', '#101d36', '#182438', '#222b3d']);

      // Estrellas titilantes
      for (let i = 0; i < 42; i++) {
        const sx = Math.round(B.hash(i * 17 + 3) * w);
        const sy = Math.round(B.hash(i * 29 + 7) * (h * 0.72));
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.8 + i * 1.3));
        B.star(sx, sy, i % 5 === 0 ? '#bae6fd' : '#f8fafc', i % 11 === 0 && tw > 0.75, tw);
      }

      // Planeta Tierra en la parte superior derecha
      const ex = Math.round(w * 0.76);
      const ey = Math.round(h * 0.18);
      const er = Math.max(11, Math.round(Math.min(w, h) * 0.085));
      B.circle(ex, ey, er + 2, '#38bdf8', 0.22);
      B.circle(ex, ey, er, '#0284c7');
      B.circle(ex - 2, ey - 2, Math.round(er * 0.78), '#0ea5e9');
      // Continentes verdes pixelados
      B.ellipse(ex - Math.round(er * 0.25), ey - 1, Math.round(er * 0.35), Math.round(er * 0.22), '#22c55e');
      B.ellipse(ex + Math.round(er * 0.28), ey + Math.round(er * 0.25), Math.round(er * 0.28), Math.round(er * 0.18), '#16a34a');
      // Nubes desplazándose suavemente
      const cxOff = Math.round(((t * 1.5) % (er * 1.4)) - er * 0.7);
      B.hline(ex - 4 + (cxOff % 5), ey - Math.round(er * 0.4), Math.round(er * 0.7), '#e0f2fe', 0.75);
      B.hline(ex - 6 - (cxOff % 4), ey + Math.round(er * 0.15), Math.round(er * 0.55), '#ffffff', 0.65);

      // Superficie lunar con cráteres
      const groundY = Math.round(h * 0.52);
      B.rect(0, groundY, w, h - groundY, '#1f2937');
      for (let x = 0; x < w; x++) {
        const ridge = Math.round(4 + Math.sin(x * 0.055) * 4 + Math.cos(x * 0.12) * 2);
        B.vline(x, groundY - ridge, ridge, '#334155');
        B.px(x, groundY - ridge, '#64748b');
      }
      // Cráteres distribuidos
      for (let i = 0; i < 8; i++) {
        const cx = Math.round(B.hash(i * 41 + 11) * (w - 20) + 10);
        const cy = Math.round(groundY + 12 + B.hash(i * 53 + 5) * (h - groundY - 40));
        const rx = 6 + (i % 4) * 3;
        const ry = Math.max(3, Math.round(rx * 0.42));
        B.ellipse(cx, cy, rx, ry, '#111827');
        B.ellipse(cx, cy + 1, rx - 1, Math.max(1, ry - 1), '#273449');
        B.hline(cx - rx + 2, cy - ry, Math.max(2, rx * 2 - 4), '#475569', 0.55);
      }

      // Barrido de radar sutil desde la base
      const sweepY = Math.round(((h - 24) - (t * 28) % Math.max(40, h - 24)));
      B.hline(0, sweepY, w, '#38bdf8', 0.14);
    }
  });

  // 2. COLONIA MARCIANA (Cañones rojos, tormenta de polvo, Fobos y Deimos)
  register({
    id: 'colonia_marte',
    nombre: 'Colonia Marciana',
    icono: '🔴',
    subtitulo: 'Cañones rojizos y brisa de polvo marciano',
    accentColor: '#f97316',
    laneTint: 'rgba(249, 115, 22, 0.08)',
    deckColor: '#2c1810',
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      B.ditherSky('mars_sky', h, ['#1a0b0e', '#381316', '#5c1f1a', '#7c2d12', '#451a03']);

      // Estrellas tenues en lo alto
      for (let i = 0; i < 22; i++) {
        const sx = Math.round(B.hash(i * 23) * w);
        const sy = Math.round(B.hash(i * 31) * (h * 0.34));
        const tw = 0.3 + 0.6 * Math.abs(Math.sin(t * 2 + i));
        B.px(sx, sy, '#fed7aa', tw);
      }

      // Dos lunas marcianas (Fobos y Deimos)
      B.circle(Math.round(w * 0.24), Math.round(h * 0.15), 7, '#a8a29e');
      B.circle(Math.round(w * 0.24) - 2, Math.round(h * 0.15) - 2, 4, '#d6d3d1');
      B.circle(Math.round(w * 0.24) + 2, Math.round(h * 0.15) + 1, 2, '#57534e');
      B.circle(Math.round(w * 0.82), Math.round(h * 0.22), 4, '#d6d3d1');

      // Mesetas y cañones en capas
      const mesaY = Math.round(h * 0.44);
      for (let x = 0; x < w; x++) {
        const step = Math.floor(x / 18);
        const mh = 8 + Math.round(B.hash(step * 13) * 14);
        B.vline(x, mesaY - mh, mh + 6, '#7c2d12');
        B.px(x, mesaY - mh, '#ea580c');
      }

      B.rect(0, mesaY + 4, w, h - mesaY, '#431407');
      // Estratos de roca marciana
      for (let row = 0; row < 5; row++) {
        const ry = mesaY + 14 + row * Math.round((h - mesaY) / 5);
        B.hline(0, ry, w, row % 2 === 0 ? '#5c1d0c' : '#2e0f06', 0.7);
      }

      // Partículas de polvo arrastradas por el viento marciano
      for (let i = 0; i < 28; i++) {
        const px = Math.floor(((B.hash(i * 47) * w + t * (16 + (i % 5) * 5)) % w + w) % w);
        const py = Math.round(B.hash(i * 61) * h);
        B.rect(px, py, 2 + (i % 3), 1, i % 2 === 0 ? '#fdba74' : '#f97316', 0.32);
      }
    }
  });

  // 3. ÓRBITA ESTELAR (Espacio profundo, nebulosa violeta-cian, estrellas en movimiento)
  register({
    id: 'orbita_estelar',
    nombre: 'Órbita Estelar',
    icono: '🌌',
    subtitulo: 'Estación espacial en pleno sector de nebulosa',
    accentColor: '#a855f7',
    laneTint: 'rgba(168, 85, 247, 0.08)',
    deckColor: '#13162b',
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      B.ditherSky('orbit_sky', h, ['#020617', '#0b102c', '#1b1140', '#111b3b', '#05091a']);

      // Nebulosa pixelada suave
      B.ellipse(Math.round(w * 0.3), Math.round(h * 0.34), Math.round(w * 0.34), Math.round(h * 0.18), '#7e22ce', 0.14);
      B.ellipse(Math.round(w * 0.72), Math.round(h * 0.62), Math.round(w * 0.32), Math.round(h * 0.16), '#0284c7', 0.14);

      // Planeta anillado lejano
      const px = Math.round(w * 0.22);
      const py = Math.round(h * 0.24);
      for (let dx = -22; dx <= 22; dx++) {
        if (Math.abs(dx) > 9) B.px(px + dx, py - Math.round(dx * 0.22), '#c084fc', 0.55);
      }
      B.circle(px, py, 10, '#4c1d95');
      B.circle(px - 2, py - 2, 7, '#7c3aed');
      for (let dx = -20; dx <= 20; dx++) {
        B.px(px + dx, py + Math.round(dx * 0.22) + 2, '#38bdf8', 0.75);
      }

      // Estrellas bajando lentamente (sensación de desplazamiento orbital)
      for (let i = 0; i < 55; i++) {
        const spd = i % 3 === 0 ? 14 : (i % 2 === 0 ? 7 : 3);
        const sx = Math.round(B.hash(i * 19 + 1) * w);
        const sy = Math.floor(((B.hash(i * 37 + 5) * h + t * spd) % h + h) % h);
        const col = i % 7 === 0 ? '#fde047' : (i % 4 === 0 ? '#7dd3fc' : '#f8fafc');
        B.star(sx, sy, col, i % 13 === 0, 0.55 + 0.45 * Math.abs(Math.sin(t * 2.5 + i)));
      }

      // Retícula holográfica orbital muy sutil
      const gridOff = Math.floor((t * 10) % 24);
      for (let y = gridOff; y < h; y += 24) {
        B.hline(0, y, w, '#38bdf8', 0.08);
      }
    }
  });

  // 4. ESTACIÓN GLACIAL (Aurora boreal animada, nieve cayendo y crestas de hielo)
  register({
    id: 'estacion_glacial',
    nombre: 'Estación Glacial',
    icono: '❄️',
    subtitulo: 'Aurora polar y tormenta de cristales de hielo',
    accentColor: '#22d3ee',
    laneTint: 'rgba(34, 211, 238, 0.08)',
    deckColor: '#0e2433',
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      B.ditherSky('glacial_sky', h, ['#041322', '#08253d', '#0f3c56', '#164e63', '#0c2738']);

      // Cortinas de aurora boreal animadas
      for (let x = 0; x < w; x += 2) {
        const wave = Math.sin(x * 0.045 + t * 1.4) * 14 + Math.cos(x * 0.09 - t * 0.9) * 7;
        const ay = Math.round(h * 0.16 + wave);
        const ah = 18 + Math.round(Math.sin(x * 0.06 + t * 2.1) * 7);
        B.rect(x, ay, 2, ah, '#2dd4bf', 0.22);
        B.rect(x, ay + 4, 2, Math.max(4, Math.round(ah * 0.45)), '#a5f3fc', 0.25);
      }

      // Montañas heladas en el horizonte medio
      const iceY = Math.round(h * 0.56);
      for (let x = 0; x < w; x++) {
        const peak = Math.round(10 + Math.abs(Math.sin(x * 0.038 + 0.6)) * 18 + Math.sin(x * 0.11) * 4);
        B.vline(x, iceY - peak, peak, '#155e75');
        if (peak > 16) {
          B.vline(x, iceY - peak, Math.min(7, peak - 13), '#cffafe');
        }
      }
      B.rect(0, iceY, w, h - iceY, '#0e3447');
      // Grietas de hielo brillante
      for (let i = 0; i < 6; i++) {
        const gx = Math.round(B.hash(i * 29) * (w - 30) + 15);
        const gy = Math.round(iceY + 12 + B.hash(i * 43) * (h - iceY - 30));
        B.line(gx, gy, gx + 14, gy + 5, '#67e8f9', 0.35);
      }

      // Copos de nieve descendiendo
      for (let i = 0; i < 36; i++) {
        const sx = Math.floor(((B.hash(i * 17) * w + Math.sin(t * 1.2 + i) * 10) % w + w) % w);
        const sy = Math.floor(((B.hash(i * 31) * h + t * (12 + (i % 4) * 4)) % h + h) % h);
        B.px(sx, sy, '#e0f2fe', 0.72);
      }
    }
  });

  // 5. FORTALEZA VOLCÁNICA (Roca obsidiana, grietas de magma, brasas ascendentes)
  register({
    id: 'fortaleza_volcan',
    nombre: 'Fortaleza Volcánica',
    icono: '🌋',
    subtitulo: 'Ríos de lava y cenizas incandescentes',
    accentColor: '#f43f5e',
    laneTint: 'rgba(244, 63, 94, 0.08)',
    deckColor: '#231015',
    draw(ctx, w, h, t) {
      const B = root.PixelEngine.createBrush(ctx, w, h);
      B.ditherSky('volcan_sky', h, ['#12060a', '#290c12', '#4c1418', '#6b1c15', '#2a0c0e']);

      // Resplandor pulsante de caldera
      const pulse = 0.14 + 0.07 * Math.sin(t * 2.8);
      B.ellipse(Math.round(w * 0.5), Math.round(h * 0.52), Math.round(w * 0.55), Math.round(h * 0.2), '#ef4444', pulse);

      // Crestas de basalto
      const rockY = Math.round(h * 0.50);
      for (let x = 0; x < w; x++) {
        const mh = Math.round(8 + Math.abs(Math.sin(x * 0.045)) * 16 + Math.cos(x * 0.14) * 3);
        B.vline(x, rockY - mh, mh, '#1f1218');
        if (mh > 20) B.px(x, rockY - mh, '#f97316', 0.8);
      }
      B.rect(0, rockY, w, h - rockY, '#1a0c11');

      // Grietas de lava brillando
      const lavaGlow = 0.55 + 0.45 * Math.sin(t * 3.5);
      for (let i = 0; i < 4; i++) {
        const lx = Math.round((w / 4) * i + 12 + Math.sin(i * 3) * 8);
        const ly = rockY + 10 + (i % 2) * 26;
        B.line(lx, ly, lx + 18, ly + 12, '#dc2626', 0.85);
        B.line(lx + 1, ly, lx + 17, ly + 11, '#facc15', lavaGlow * 0.7);
      }

      // Brasas flotando hacia arriba
      for (let i = 0; i < 30; i++) {
        const ex = Math.floor(((B.hash(i * 19) * w + Math.sin(t * 2 + i) * 8) % w + w) % w);
        const ey = Math.floor(((B.hash(i * 37) * h - t * (16 + (i % 5) * 4)) % h + h) % h);
        B.rect(ex, ey, i % 4 === 0 ? 2 : 1, 1, i % 3 === 0 ? '#fde047' : '#f97316', 0.8);
      }
    }
  });

  root.AlienFondos = {
    register,
    list,
    get
  };
})(typeof window !== 'undefined' ? window : globalThis);
