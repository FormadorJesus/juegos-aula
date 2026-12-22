/**
 * jenga_3d/portada.js
 * Portada animada HD (240x150) para Torre Jenga 3D.
 * Renderiza una torre Jenga 3D giratoria sobre peana de nogal, con una ficha
 * dorada deslizándose limpia hacia afuera y una etiqueta de operación matemática.
 */
(function (root) {
  'use strict';
  if (!root.PortadasPixel) return;

  const WOOD_TONES = [
    [232, 192, 138],
    [214, 165, 108],
    [198, 146, 90]
  ];

  root.PortadasPixel.register('jenga_3d', function (ctx, w, h, t) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // 1. Fondo cálido de estudio artesanal
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.38, 10, w * 0.5, h * 0.52, w * 0.72);
    bg.addColorStop(0, '#3e2d21');
    bg.addColorStop(0.55, '#241912');
    bg.addColorStop(1, '#120c08');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Halo cálido superior
    const glow = ctx.createRadialGradient(w * 0.5, 14, 4, w * 0.5, 18, w * 0.45);
    glow.addColorStop(0, 'rgba(255, 222, 160, 0.22)');
    glow.addColorStop(1, 'rgba(255, 222, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Cámara 3D giratoria suave
    const yaw = t * 0.55;
    const pitch = 0.36;
    const dist = 12.2;
    const targetY = 3.2;

    const camPos = [
      Math.sin(yaw) * Math.cos(pitch) * dist,
      targetY + Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist
    ];

    const fLen = Math.hypot(-camPos[0], targetY - camPos[1], -camPos[2]) || 1;
    const fwd = [-camPos[0] / fLen, (targetY - camPos[1]) / fLen, -camPos[2] / fLen];
    const rRaw = [fwd[2], 0, -fwd[0]];
    const rLen = Math.hypot(rRaw[0], rRaw[2]) || 1;
    const right = [rRaw[0] / rLen, 0, rRaw[2] / rLen];
    const up = [
      right[1] * fwd[2] - right[2] * fwd[1],
      right[2] * fwd[0] - right[0] * fwd[2],
      right[0] * fwd[1] - right[1] * fwd[0]
    ];

    const cx = w * 0.52;
    const cy = h * 0.58;
    const scale = 152;

    function proj(x, y, z) {
      const dx = x - camPos[0], dy = y - camPos[1], dz = z - camPos[2];
      const vx = dx * right[0] + dy * right[1] + dz * right[2];
      const vy = dx * up[0] + dy * up[1] + dz * up[2];
      const vz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      if (vz <= 0.4) return null;
      return { x: cx + (vx / vz) * scale, y: cy - (vy / vz) * scale, z: vz };
    }

    // 2. Peana circular de madera
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const p = proj(Math.cos(a) * 3.8, 0, Math.sin(a) * 3.8);
      if (!p) continue;
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = '#56361f';
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 207, 146, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 3. Bloques de la mini torre (10 niveles)
    const blockH = 0.62;
    const blockL = 2.9;
    const blockW = 0.94;
    const cycle = (t * 0.42) % 1;
    const slideAmt = cycle < 0.5 ? (cycle / 0.5) * 1.9 : ((1 - cycle) / 0.5) * 1.9;
    const lean = Math.sin(t * 1.6) * 0.05;

    const layers = 10;
    const layerOrder = [];
    for (let l = 0; l < layers; l++) layerOrder.push(l);
    layerOrder.sort((a, b) => Math.abs((b + 0.5) * blockH - camPos[1]) - Math.abs((a + 0.5) * blockH - camPos[1]));

    const facesDef = [
      { idx: [4, 5, 6, 7], n: [0, 0, 1], s: 0.85 },
      { idx: [1, 0, 3, 2], n: [0, 0, -1], s: 0.72 },
      { idx: [5, 1, 2, 6], n: [1, 0, 0], s: 0.92 },
      { idx: [0, 4, 7, 3], n: [-1, 0, 0], s: 0.66 },
      { idx: [3, 7, 6, 2], n: [0, 1, 0], s: 1.08 }
    ];

    for (let li = 0; li < layerOrder.length; li++) {
      const l = layerOrder[li];
      const axisX = l % 2 === 0;
      const items = [];
      for (let s = -1; s <= 1; s++) {
        // Huecos realistas en algunos niveles
        if ((l === 2 && s === 1) || (l === 5 && s === -1) || (l === 7 && s === 0)) continue;
        const isSliding = l === 4 && s === 0;
        const pull = isSliding ? slideAmt : 0;
        const shiftUpper = l > 4 ? lean * (l - 4) * 0.42 : 0;
        const bx = (axisX ? pull : s * 0.99) + shiftUpper;
        const by = (l + 0.5) * blockH;
        const bz = (axisX ? s * 0.99 : pull) + shiftUpper * 0.6;
        const d = Math.hypot(bx - camPos[0], by - camPos[1], bz - camPos[2]);
        items.push({ l, s, axisX, bx, by, bz, d, isSliding });
      }
      items.sort((a, b) => b.d - a.d);

      for (let bi = 0; bi < items.length; bi++) {
        const it = items[bi];
        const hx = (it.axisX ? blockL : blockW) * 0.5;
        const hy = blockH * 0.5;
        const hz = (it.axisX ? blockW : blockL) * 0.5;
        const uv = [
          [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
          [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
        ];
        const pv = uv.map((v) => proj(it.bx + v[0] * hx, it.by + v[1] * hy, it.bz + v[2] * hz));
        if (pv.some((p) => !p)) continue;

        const tone = WOOD_TONES[(it.l + it.s + 3) % WOOD_TONES.length];
        for (let fi = 0; fi < facesDef.length; fi++) {
          const f = facesDef[fi];
          const toCam = [camPos[0] - it.bx, camPos[1] - it.by, camPos[2] - it.bz];
          if (f.n[0] * toCam[0] + f.n[1] * toCam[1] + f.n[2] * toCam[2] <= 0) continue;
          const pts = f.idx.map((k) => pv[k]);

          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
          ctx.lineTo(pts[2].x, pts[2].y);
          ctx.lineTo(pts[3].x, pts[3].y);
          ctx.closePath();

          if (it.isSliding) {
            ctx.fillStyle = `rgb(${Math.min(255, Math.round(252 * f.s))}, ${Math.min(255, Math.round(212 * f.s))}, ${Math.round(108 * f.s)})`;
          } else {
            ctx.fillStyle = `rgb(${Math.min(255, Math.round(tone[0] * f.s))}, ${Math.min(255, Math.round(tone[1] * f.s))}, ${Math.min(255, Math.round(tone[2] * f.s))})`;
          }
          ctx.fill();
          ctx.strokeStyle = it.isSliding ? '#fde047' : 'rgba(42, 22, 10, 0.55)';
          ctx.lineWidth = it.isSliding ? 1.1 : 0.65;
          ctx.stroke();
        }
      }
    }

    // 4. Mini ficha matemática flotante a la izquierda
    ctx.fillStyle = 'rgba(20, 14, 10, 0.84)';
    ctx.strokeStyle = 'rgba(247, 207, 146, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, 44, 62, 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('−3 × (−4) = ?', 41, 57);

    // Mini icono 360° arriba a la derecha
    ctx.fillStyle = 'rgba(20, 14, 10, 0.72)';
    ctx.beginPath();
    ctx.roundRect(w - 44, 10, 34, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#f7cf92';
    ctx.font = 'bold 8px sans-serif';
    ctx.fillText('360°', w - 27, 18.5);

    ctx.restore();
  });
})(typeof window !== 'undefined' ? window : globalThis);
