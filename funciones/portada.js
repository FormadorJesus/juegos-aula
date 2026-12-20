/**
 * funciones/portada.js
 * Portada HD animada estilo Star Trek para Misión Dominio: Flota Estelar (240x150).
 * USS Enterprise alineándose y cruzando una brecha subespacial (asíntota vertical)
 * sobre el sector estelar con telemetría LCARS.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const imgs = {};
  const SOURCES = {
    bg: 'funciones/assets/bg/starfleet_sector.jpg',
    ship: 'funciones/assets/ships/enterprise.png'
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

  root.PortadasPixel.register('funciones', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Fondo espacial HD del sector de la Flota Estelar
    const bg = ready('bg');
    if (bg) {
      const sc = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * sc;
      const dh = bg.naturalHeight * sc;
      ctx.drawImage(bg, (w - dw) * 0.5, (h - dh) * 0.45, dw, dh);
      ctx.fillStyle = 'rgba(4, 8, 18, 0.34)';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#040814';
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Ejes astrométricos cartesianos
    const axisY = Math.round(h * 0.56);
    const axisX = Math.round(w * 0.42);
    ctx.strokeStyle = 'rgba(102, 204, 255, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(10, axisY);
    ctx.lineTo(w - 10, axisY);
    ctx.moveTo(axisX, 10);
    ctx.lineTo(axisX, h - 10);
    ctx.stroke();

    for (let x = 22; x < w - 16; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, axisY - 2.5);
      ctx.lineTo(x, axisY + 2.5);
      ctx.stroke();
    }

    // 3. Brecha subespacial segura (asíntota vertical en x = breachX)
    const breachX = Math.round(w * 0.62);
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
    ctx.fillStyle = `rgba(34, 229, 138, ${0.12 + pulse * 0.1})`;
    ctx.fillRect(breachX - 9, 8, 18, h - 16);

    ctx.strokeStyle = '#22e58a';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(breachX, 8);
    ctx.lineTo(breachX, h - 8);
    ctx.stroke();
    ctx.setLineDash([]);

    // Punto hueco en el eje X
    ctx.fillStyle = '#050a14';
    ctx.strokeStyle = '#22e58a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(breachX, axisY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4. Barrera de plasma f(x) (función racional con asíntota en breachX)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const drawCurve = (color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      let down = false;
      for (let x = 10; x <= w - 10; x += 2) {
        const dist = x - breachX;
        if (Math.abs(dist) < 8) {
          down = false;
          continue;
        }
        const val = (250 / dist) + Math.sin(x * 0.08 - t * 3.2) * 2.5;
        const py = axisY - val;
        if (py < 4 || py > h - 4) {
          down = false;
          continue;
        }
        if (!down) {
          ctx.moveTo(x, py);
          down = true;
        } else {
          ctx.lineTo(x, py);
        }
      }
      ctx.stroke();
    };
    drawCurve('rgba(255, 70, 110, 0.45)', 5.5);
    drawCurve('#ff466e', 2.2);
    drawCurve('#ffd8b8', 0.9);
    ctx.restore();

    // 5. USS Enterprise HD navegando hacia la brecha y cruzándola
    const cycle = (t * 0.42) % 1;
    let shipX, shipY, boosting = false;
    if (cycle < 0.52) {
      const p = cycle / 0.52;
      const ease = p * p * (3 - 2 * p);
      shipX = 36 + ease * (breachX - 36);
      shipY = h * 0.78 + Math.sin(t * 5) * 2;
    } else {
      const p = (cycle - 0.52) / 0.48;
      shipX = breachX;
      shipY = h * 0.78 - p * (h * 0.72);
      boosting = true;
    }

    const ship = ready('ship');
    const shipSize = 40;
    ctx.save();
    ctx.translate(shipX, shipY);

    // Estelas warp de las góndolas
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const jetLen = boosting ? 22 : 9;
    [-12, 12].forEach((ox) => {
      const jg = ctx.createLinearGradient(ox, 14, ox, 14 + jetLen);
      jg.addColorStop(0, '#ffffff');
      jg.addColorStop(0.35, boosting ? '#22e58a' : '#66ccff');
      jg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.ellipse(ox, 14 + jetLen * 0.45, boosting ? 3.2 : 2, jetLen * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Escudo deflector esmeralda al cruzar la brecha
    if (boosting) {
      ctx.strokeStyle = 'rgba(34, 229, 138, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 21, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (ship) {
      ctx.drawImage(ship, -shipSize / 2, -shipSize / 2, shipSize, shipSize);
    } else {
      ctx.fillStyle = '#e2edf8';
      ctx.beginPath();
      ctx.arc(0, -4, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 6. Codo decorativo LCARS sutil en la esquina superior izquierda
    ctx.fillStyle = '#ffaa33';
    ctx.fillRect(6, 6, 4, 22);
    ctx.fillRect(6, 6, 28, 4);
    ctx.fillStyle = '#66ccff';
    ctx.fillRect(38, 6, 16, 4);

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
