/**
 * vapor_europa/portada.js
 * ============================================================================
 * PORTADA ANIMADA STEAMPUNK VICTORIANO PARA VAPOR SOBRE EUROPA (240×150)
 * ============================================================================
 * Expreso a vapor de latón y cobre cruzando un viaducto alpino europeo al
 * atardecer con penachos de vapor, engranajes de latón y arcos de ruta.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  function drawGear(ctx, cx, cy, r, teeth, ang) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
      const ri = r * 0.76;
      if (i === 0) ctx.moveTo(Math.cos(a0) * ri, Math.sin(a0) * ri);
      else ctx.lineTo(Math.cos(a0) * ri, Math.sin(a0) * ri);
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
      ctx.lineTo(Math.cos(a3) * ri, Math.sin(a3) * ri);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(212, 161, 76, 0.28)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 220, 136, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#1b1109';
    ctx.fill();
    ctx.restore();
  }

  root.PortadasPixel.register('vapor_europa', function (ctx, w, h, t) {
    // 1. Cielo crepuscular cobrizo y ámbar
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#131b24');
    sky.addColorStop(0.45, '#3b2416');
    sky.addColorStop(0.78, '#8a4b20');
    sky.addColorStop(1, '#26170e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sol poniente ámbar
    const sun = ctx.createRadialGradient(185, 42, 4, 185, 42, 62);
    sun.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    sun.addColorStop(0.4, 'rgba(245, 158, 11, 0.38)');
    sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Engranajes Steampunk sutiles en el cielo
    drawGear(ctx, 26, 28, 22, 10, t * 0.45);
    drawGear(ctx, 54, 46, 13, 8, -t * 0.72 + 0.3);

    // 2. Silueta de los Alpes europeos (dos capas)
    ctx.fillStyle = '#2d1e17';
    ctx.beginPath();
    ctx.moveTo(0, 102);
    ctx.lineTo(35, 58);
    ctx.lineTo(72, 82);
    ctx.lineTo(118, 44);
    ctx.lineTo(164, 78);
    ctx.lineTo(205, 52);
    ctx.lineTo(w, 86);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Cumbres iluminadas en oro
    ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
    ctx.beginPath();
    ctx.moveTo(118, 44);
    ctx.lineTo(132, 64);
    ctx.lineTo(114, 60);
    ctx.closePath();
    ctx.fill();

    // 3. Viaducto ferroviario de piedra con arcos victorianos
    const railY = 98;
    ctx.fillStyle = '#3c2a1d';
    ctx.fillRect(0, railY, w, 52);
    ctx.fillStyle = '#d4a14c';
    ctx.fillRect(0, railY - 2, w, 3);

    // Arcos recortados del viaducto
    for (let x = 14; x < w; x += 44) {
      ctx.fillStyle = '#19100a';
      ctx.beginPath();
      ctx.arc(x + 14, railY + 26, 14, Math.PI, 0);
      ctx.lineTo(x + 28, h);
      ctx.lineTo(x, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 161, 76, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 4. Expreso a Vapor Steampunk cruzando el viaducto
    const cycle = w + 170;
    const tx = ((t * 36) % cycle) - 60;

    // Penachos de vapor blancos saliendo de la chimenea
    for (let i = 0; i < 9; i++) {
      const age = ((t * 2.2 + i * 0.28) % 2.4) / 2.4;
      const sx = tx - 8 - age * 46;
      const sy = railY - 25 - age * 28 + Math.sin(t * 4 + i) * 2;
      const sr = 3 + age * 9;
      ctx.fillStyle = `rgba(254, 249, 235, ${(1 - age) * 0.62})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vagones de colores europeos detrás de la locomotora
    const wagons = ['#dc2626', '#2563eb', '#16a34a'];
    wagons.forEach((col, idx) => {
      const wx = tx - 46 - idx * 34;
      ctx.fillStyle = col;
      ctx.fillRect(wx, railY - 17, 29, 13);
      ctx.strokeStyle = '#f7dc88';
      ctx.lineWidth = 1;
      ctx.strokeRect(wx, railY - 17, 29, 13);
      // Ventanas encendidas
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(wx + 4, railY - 14, 5, 5);
      ctx.fillRect(wx + 12, railY - 14, 5, 5);
      ctx.fillRect(wx + 20, railY - 14, 5, 5);
      // Ruedas
      ctx.fillStyle = '#1b1109';
      ctx.beginPath();
      ctx.arc(wx + 7, railY - 3, 3, 0, Math.PI * 2);
      ctx.arc(wx + 22, railY - 3, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Locomotora Steampunk de latón y cobre
    // Cabina
    ctx.fillStyle = '#78350f';
    ctx.fillRect(tx - 14, railY - 22, 14, 18);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(tx - 11, railY - 18, 8, 6);
    // Caldera
    ctx.fillStyle = '#b45309';
    ctx.fillRect(tx, railY - 17, 24, 13);
    ctx.fillStyle = '#f7dc88';
    ctx.fillRect(tx + 2, railY - 14, 20, 2);
    // Chimenea
    ctx.fillStyle = '#29170b';
    ctx.fillRect(tx + 14, railY - 25, 5, 8);
    ctx.fillStyle = '#d4a14c';
    ctx.fillRect(tx + 13, railY - 26, 7, 2);
    // Faro frontal y haz de luz
    const beam = ctx.createLinearGradient(tx + 25, railY - 12, tx + 68, railY - 6);
    beam.addColorStop(0, 'rgba(254, 240, 138, 0.6)');
    beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(tx + 24, railY - 13);
    ctx.lineTo(tx + 68, railY - 24);
    ctx.lineTo(tx + 68, railY);
    ctx.closePath();
    ctx.fill();

    // Ruedas motrices de latón
    [tx - 7, tx + 5, tx + 17].forEach((rx) => {
      ctx.fillStyle = '#1c1108';
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx, railY - 3, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // 5. Viñeta cálida de latón
    const vig = ctx.createRadialGradient(w / 2, h / 2, 46, w / 2, h / 2, 150);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(12, 7, 4, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
})(typeof window !== 'undefined' ? window : globalThis);
