/**
 * heromath_mazmorra/portada.js
 * Portada ilustrada animada estilo Ni no Kuni / Studio Ghibli para HeroMath (240x150):
 * Santuario soleado con el Mago y el Guerrero enfrentados al Goblin y custodiando el Gran Cofre Real,
 * bañados en rayos de sol dorados y luciérnagas mágicas.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    bg: 'heromath_mazmorra/assets/bg/duel_arena.jpg',
    mago: 'heromath_mazmorra/assets/heroes/mago.png',
    guerrero: 'heromath_mazmorra/assets/heroes/guerrero.png',
    goblin: 'heromath_mazmorra/assets/enemies/goblin.png',
    chest: 'heromath_mazmorra/assets/props/grand_chest.png'
  };

  Object.entries(SOURCES).forEach(([k, src]) => {
    const im = new Image();
    im.src = src;
    imgs[k] = im;
  });

  function ready(k) {
    const im = imgs[k];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  function drawStar(ctx, x, y, r, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : r * 0.35;
      const a = (i * Math.PI) / 4;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  root.PortadasPixel.register('heromath_mazmorra', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Fondo Santuario soleado estilo Ni no Kuni
    const bg = ready('bg');
    if (bg) {
      const sc = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * sc;
      const dh = bg.naturalHeight * sc;
      ctx.drawImage(bg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6cb4e8');
      g.addColorStop(0.55, '#e8d8b0');
      g.addColorStop(1, '#a98a5e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Rayos cálidos de sol Ghibli desde lo alto
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rayAlpha = 0.14 + 0.05 * Math.sin(t * 1.4);
    const rg = ctx.createLinearGradient(w * 0.35, 0, w * 0.58, h * 0.85);
    rg.addColorStop(0, `rgba(255, 246, 194, ${rayAlpha * 1.8})`);
    rg.addColorStop(1, 'rgba(255, 232, 150, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(w * 0.28, 0);
    ctx.lineTo(w * 0.58, 0);
    ctx.lineTo(w * 0.78, h);
    ctx.lineTo(w * 0.36, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. Gran Cofre Real resplandeciente al fondo centro
    const chest = ready('chest');
    const chPulse = 0.85 + 0.15 * Math.sin(t * 3.2);
    ctx.save();
    const cg = ctx.createRadialGradient(w * 0.5, h * 0.67, 4, w * 0.5, h * 0.67, 36 * chPulse);
    cg.addColorStop(0, 'rgba(255, 245, 180, 0.65)');
    cg.addColorStop(1, 'rgba(255, 200, 70, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.67, 36 * chPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (chest) {
      const chY = h * 0.50 + Math.sin(t * 2.5) * 1.2;
      ctx.drawImage(chest, w * 0.5 - 23, chY, 46, 46);
    }

    // Sombras de apoyo cálidas
    ctx.fillStyle = 'rgba(54, 34, 18, 0.38)';
    ctx.beginPath();
    ctx.ellipse(42, h * 0.88, 22, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(82, h * 0.90, 22, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(w - 48, h * 0.88, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Héroes Ni no Kuni (Mago y Guerrero a la izquierda)
    const bob1 = Math.sin(t * 2.8) * 1.6;
    const bob2 = Math.sin(t * 2.8 + 1.4) * 1.6;
    const mago = ready('mago');
    if (mago) {
      ctx.drawImage(mago, 6, h * 0.36 + bob1, 74, 74);
    }
    const guerrero = ready('guerrero');
    if (guerrero) {
      ctx.drawImage(guerrero, 44, h * 0.37 + bob2, 76, 76);
    }

    // 5. Enemigo Goblin Saqueador a la derecha
    const goblin = ready('goblin');
    if (goblin) {
      const bobE = Math.sin(t * 3.3 + 0.7) * 1.8;
      ctx.drawImage(goblin, w - 88, h * 0.37 + bobE, 76, 76);
    }

    // 6. Luciérnagas doradas y destellos de cuento flotando
    for (let i = 0; i < 8; i++) {
      const p = ((t * 0.25 + i * 0.17) % 1 + 1) % 1;
      const fx = 18 + ((i * 33 + Math.sin(t * 1.3 + i * 2) * 14) % (w - 36));
      const fy = h * 0.85 - p * h * 0.72;
      const a = Math.sin(p * Math.PI) * 0.9;
      drawStar(ctx, fx, fy, i % 2 === 0 ? 4.2 : 2.8, a);
    }

    // 7. Marco dorado sutil estilo libro ilustrado (Vademécum del Mago)
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.34, w * 0.5, h * 0.5, w * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(54, 34, 16, 0.32)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(245, 210, 120, 0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
