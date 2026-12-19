/**
 * Gladiadores/js/epic-renderer.js
 * ============================================================================
 * RENDERIZADOR CINEMATOGRÁFICO ROMA ÉPICA ARENOSA (32-BIT PIXEL ART HD)
 * ============================================================================
 * Compone en tiempo real las 48 combinaciones modulares de cada gladiador
 * (4 Armaduras × 4 Cascos × 3 Armas × 2 Equipos Carmesí/Cobalto) con
 * animaciones fluidas de guardia, embestida con estela de acero, impacto,
 * victoria con laurel dorado y braseros/estandartes animados del Coliseo.
 */
(function (root) {
    'use strict';

    const ASSETS = {};
    const MANIFEST = {};

    ['bare', 'hamata', 'bronze', 'segmentata'].forEach((a) => {
        MANIFEST[`armor:${a}:m:1`] = `./assets/armors/${a}_p1.png`;
        MANIFEST[`armor:${a}:m:2`] = `./assets/armors/${a}_p2.png`;
        MANIFEST[`armor:${a}:f:1`] = `./assets/armors/${a}_f_p1.png`;
        MANIFEST[`armor:${a}:f:2`] = `./assets/armors/${a}_f_p2.png`;
    });
    ['murmillo', 'thraex', 'centurion'].forEach((h) => {
        MANIFEST[`helmet:${h}:1`] = `./assets/helmets/${h}_p1.png`;
        MANIFEST[`helmet:${h}:2`] = `./assets/helmets/${h}_p2.png`;
    });
    ['sword', 'mace', 'spear'].forEach((w) => {
        MANIFEST[`weapon:${w}:1`] = `./assets/weapons/${w}_p1.png`;
        MANIFEST[`weapon:${w}:2`] = `./assets/weapons/${w}_p2.png`;
    });
    MANIFEST['prop:brazier']   = './assets/props/brazier.png';
    MANIFEST['prop:banner:1']  = './assets/props/banner_p1.png';
    MANIFEST['prop:banner:2']  = './assets/props/banner_p2.png';
    MANIFEST['prop:laurel']    = './assets/props/laurel_emblem.png';

    Object.entries(MANIFEST).forEach(([key, src]) => {
        const img = new Image();
        img.src = src;
        ASSETS[key] = img;
    });

    function getImg(key) {
        const im = ASSETS[key];
        return (im && im.complete && im.naturalWidth > 0) ? im : null;
    }

    // Calibración exacta de anclaje sobre lienzo base 256×256 (mirando hacia la derecha)
    const HELMET_POS = {
        murmillo:  { sz: 78, x: 86, y: 6 },
        thraex:    { sz: 82, x: 87, y: 3 },
        centurion: { sz: 84, x: 82, y: 2 }
    };

    const WEAPON_POS = {
        sword: { sz: 112, baseDeg: 22,  pivotX: 0.22, pivotY: 0.78 },
        mace:  { sz: 108, baseDeg: 24,  pivotX: 0.22, pivotY: 0.78 },
        spear: { sz: 152, baseDeg: 34,  pivotX: 0.34, pivotY: 0.64 }
    };

    function renderEpicGladiator(canvas, config, playerNum, animState, animFrame, timeMs) {
        if (!canvas || !config) return;
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        const t = (timeMs || performance.now()) / 1000;
        const pKey = playerNum === 2 ? 2 : 1;

        ctx.clearRect(0, 0, W, H);
        ctx.save();
        ctx.imageSmoothingEnabled = true;

        // Escalado relativo a 256×256
        const sx = W / 256;
        const sy = H / 256;
        ctx.scale(sx, sy);

        // Sombra elíptica cálida en la arena del Coliseo
        ctx.fillStyle = 'rgba(28, 14, 4, 0.52)';
        ctx.beginPath();
        ctx.ellipse(128, 240, animState === 'defeat' ? 78 : 66, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        // Transformaciones dinámicas según estado de animación
        const phase = playerNum === 1 ? 0 : 1.7;
        const breathY = Math.sin(t * 3.8 + phase) * 2.2;
        let offsetX = 0;
        let offsetY = breathY;
        let bodyTilt = 0;
        let weaponExtraDeg = 0;
        let weaponShiftX = 0;
        let weaponShiftY = 0;

        if (animState === 'attack') {
            const p = [0.2, 0.85, 1.0, 0.35][animFrame % 4];
            offsetX = 16 * p;
            offsetY = -4 * p;
            bodyTilt = 0.08 * p;
            weaponExtraDeg = (config.weapon === 'spear' ? 12 : 48) * p;
            weaponShiftX = 22 * p;
            weaponShiftY = -12 * p;
        } else if (animState === 'hit') {
            const recoil = [1, 0.7, 0.4, 0.1][animFrame % 4];
            offsetX = -16 * recoil;
            bodyTilt = -0.14 * recoil;
            weaponExtraDeg = -18 * recoil;
        } else if (animState === 'miss') {
            const st = [0.6, 1.0, 0.5, 0.1][animFrame % 4];
            offsetX = 10 * st;
            bodyTilt = 0.11 * st;
        } else if (animState === 'victory') {
            const hop = Math.abs(Math.sin(t * 6)) * -10;
            offsetY = hop;
            weaponExtraDeg = -32;
            weaponShiftY = -18;
        } else if (animState === 'defeat') {
            offsetY = 64;
            bodyTilt = -1.25;
        }

        // Voltear horizontalmente para el Gladiador 2 (derecha mirando izquierda)
        if (playerNum === 2) {
            ctx.translate(256, 0);
            ctx.scale(-1, 1);
        }

        // Halo dorado de victoria detrás del campeón
        if (animState === 'victory') {
            const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
            g.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
            g.addColorStop(0.55, 'rgba(234, 179, 8, 0.18)');
            g.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(128, 128, 118, 0, Math.PI * 2);
            ctx.fill();
        }

        // Transformación principal del cuerpo anclada en los pies
        ctx.save();
        ctx.translate(128 + offsetX, 236 + offsetY);
        ctx.rotate(bodyTilt);
        ctx.translate(-128, -236);

        // 1. Cuerpo y Armadura + Escudo Scutum (Hombre o Mujer / Gladiatrix)
        const gKey = config.gender === 'f' ? 'f' : 'm';
        const bodyImg = getImg(`armor:${config.armor || 'bronze'}:${gKey}:${pKey}`) ||
            getImg(`armor:${config.armor || 'bronze'}:m:${pKey}`);
        if (bodyImg) {
            ctx.drawImage(bodyImg, 0, 0, 256, 256);
        }

        // 2. Arma en el puño derecho (x=70, y=139 en 256×256)
        const wId = config.weapon || 'sword';
        const wCfg = WEAPON_POS[wId] || WEAPON_POS.sword;
        const wImg = getImg(`weapon:${wId}:${pKey}`);
        if (wImg) {
            ctx.save();
            ctx.translate(70 + weaponShiftX, 139 + weaponShiftY);
            const idleSway = Math.sin(t * 3.8 + phase) * 2.5;
            ctx.rotate(((wCfg.baseDeg + weaponExtraDeg + idleSway) * Math.PI) / 180);
            ctx.drawImage(
                wImg,
                -wCfg.sz * wCfg.pivotX,
                -wCfg.sz * wCfg.pivotY,
                wCfg.sz,
                wCfg.sz
            );
            ctx.restore();
        }

        // 3. Casco Romano (si helmet !== 'none')
        const hId = config.helmet || 'none';
        if (hId !== 'none' && HELMET_POS[hId]) {
            const hCfg = HELMET_POS[hId];
            const hImg = getImg(`helmet:${hId}:${pKey}`);
            if (hImg) {
                const hy = hCfg.y + (gKey === 'f' ? 4 : 0);
                ctx.drawImage(hImg, hCfg.x, hy, hCfg.sz, hCfg.sz);
            }
        }

        // 4. Estela luminosa de tajo al atacar
        if (animState === 'attack' && (animFrame === 1 || animFrame === 2)) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(146, 118, 84, -0.95, 0.55);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(152, 118, 86, -0.85, 0.45);
            ctx.stroke();
            ctx.restore();
        }

        // 5. Destello cálido carmesí en el cuerpo al recibir impacto
        if (animState === 'hit' && animFrame % 2 === 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
            ctx.fillRect(0, 0, 256, 256);
            ctx.restore();
        }

        ctx.restore();
        ctx.restore();
    }

    function renderEpicBrazier(canvas, frame, offset, timeMs) {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        const t = (timeMs || performance.now()) / 1000 + (offset || 0);
        ctx.clearRect(0, 0, W, H);

        // Halo parpadeante de fuego romano
        const flick = 0.88 + 0.12 * Math.sin(t * 11) + 0.06 * Math.cos(t * 17);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(W * 0.5, H * 0.34, 4, W * 0.5, H * 0.34, W * 0.58 * flick);
        g.addColorStop(0, 'rgba(255, 198, 92, 0.55)');
        g.addColorStop(0.5, 'rgba(234, 88, 12, 0.22)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.34, W * 0.58 * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const img = getImg('prop:brazier');
        if (img) {
            const stretch = 1 + Math.sin(t * 13) * 0.025;
            ctx.save();
            ctx.translate(W / 2, H);
            ctx.scale(1, stretch);
            ctx.drawImage(img, -W * 0.46, -H * 0.94, W * 0.92, H * 0.94);
            ctx.restore();
        }

        // Chispas ascendentes
        ctx.fillStyle = '#fde047';
        for (let i = 0; i < 4; i++) {
            const p = ((t * 0.9 + i * 0.27) % 1);
            const sx = W * 0.5 + Math.sin(t * 6 + i * 2) * (W * 0.14);
            const sy = H * 0.36 - p * (H * 0.32);
            ctx.globalAlpha = 1 - p;
            ctx.fillRect(sx, sy, 3, 3);
        }
        ctx.globalAlpha = 1;
    }

    function renderEpicBanner(canvas, playerNum, frame, timeMs) {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        const t = (timeMs || performance.now()) / 1000;
        ctx.clearRect(0, 0, W, H);

        const img = getImg(`prop:banner:${playerNum === 2 ? 2 : 1}`);
        if (!img) return;
        const sway = Math.sin(t * 2.6 + playerNum * 1.5) * 0.035;
        ctx.save();
        ctx.translate(W / 2, 6);
        ctx.rotate(sway);
        ctx.drawImage(img, -W * 0.46, 0, W * 0.92, H * 0.94);
        ctx.restore();
    }

    function renderEpicClash(canvasOrFrame, frameArg) {
        let canvas = null;
        let frame = 0;
        if (typeof canvasOrFrame === 'number') {
            canvas = document.getElementById('clash-canvas');
            frame = canvasOrFrame;
        } else {
            canvas = canvasOrFrame || document.getElementById('clash-canvas');
            frame = typeof frameArg === 'number' ? frameArg : 0;
        }
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        const cx = W / 2;
        const cy = H / 2;
        const p = (Math.abs(frame | 0) % 4) / 3;
        ctx.clearRect(0, 0, W, H);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rad = W * (0.28 + p * 0.22);
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, 'rgba(254, 240, 138, 0.9)');
        g.addColorStop(0.7, 'rgba(249, 115, 22, 0.5)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();

        // Rayos de choque de acero
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 3;
        for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + p * 0.6;
            const r1 = W * 0.08;
            const r2 = W * (0.26 + (i % 2) * 0.16 + p * 0.08);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
            ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
            ctx.stroke();
        }
        ctx.restore();
    }

    root.GladiatorEpic = {
        ASSETS,
        getImg,
        renderEpicGladiator,
        renderEpicBrazier,
        renderEpicBanner,
        renderEpicClash
    };
})(typeof window !== 'undefined' ? window : globalThis);
