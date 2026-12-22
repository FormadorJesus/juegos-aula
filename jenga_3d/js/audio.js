/**
 * jenga_3d/js/audio.js
 * ============================================================================
 * SINTETIZADOR WEB AUDIO DE EFECTOS DE MADERA PARA TORRE JENGA 3D
 * ============================================================================
 * Genera efectos realistas sin archivos externos:
 *  - Toque de ficha de madera (woodTap)
 *  - Deslizamiento limpio al extraer ficha (woodSlide)
 *  - Sacudida + crujido de madera cuando se descolocan fichas superiores (woodJolt)
 *  - Impactos múltiples de bloques cayendo sobre la mesa (woodImpact / towerCollapse)
 *  - Acorde de acierto, pitido de cuenta atrás y fanfarria final
 */
(function (root) {
  'use strict';

  let ctx = null;
  let enabled = true;
  let lastImpactAt = 0;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function makeNoiseBuffer(audioCtx, durationSec) {
    const sampleRate = audioCtx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * durationSec));
    const buf = audioCtx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /**
   * Golpe seco resonante de bloque de madera (woodblock).
   */
  function playWoodKnock(freq, volume, delaySec) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delaySec || 0);

    const osc = ac.createOscillator();
    const osc2 = ac.createOscillator();
    const gain = ac.createGain();
    const filter = ac.createBiquadFilter();

    osc.type = 'triangle';
    osc2.type = 'sine';
    const baseFreq = freq || (320 + Math.random() * 140);
    osc.frequency.setValueAtTime(baseFreq * 1.12, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + 0.065);
    osc2.frequency.setValueAtTime(baseFreq * 2.38, now);
    osc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, now + 0.04);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(baseFreq * 1.4, now);
    filter.Q.setValueAtTime(2.6, now);

    const v = Math.min(0.45, volume || 0.22);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(v, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.095);
    osc2.stop(now + 0.095);
  }

  const JengaAudio = {
    isEnabled() {
      return enabled;
    },

    setEnabled(flag) {
      enabled = Boolean(flag);
      return enabled;
    },

    toggle() {
      enabled = !enabled;
      if (enabled) this.woodTap();
      return enabled;
    },

    /** Toque al seleccionar una ficha */
    woodTap() {
      playWoodKnock(480 + Math.random() * 60, 0.20, 0);
    },

    /** Ficha bloqueada (corona o último pilar) */
    blocked() {
      playWoodKnock(190, 0.16, 0);
      playWoodKnock(165, 0.14, 0.07);
    },

    /** Acierto: deslizamiento suave de madera + campanilla cálida */
    woodSlideSuccess() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;

      // Fricción suave de madera deslizándose
      const noise = ac.createBufferSource();
      noise.buffer = makeNoiseBuffer(ac, 0.36);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750, now);
      bp.frequency.linearRampToValueAtTime(1250, now + 0.28);
      bp.Q.setValueAtTime(1.8, now);

      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.085, now + 0.06);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.35);

      noise.connect(bp);
      bp.connect(ng);
      ng.connect(ac.destination);
      noise.start(now);
      noise.stop(now + 0.36);

      // Notas agradables de acierto
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        const t = now + 0.04 + idx * 0.065;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.28);
      });
    },

    /** Fallo: sacudida seca + crujido de fichas superiores desplazándose */
    woodJoltFail() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;

      // Golpes secos escalonados (fichas chocando al desplazarse)
      playWoodKnock(240, 0.24, 0.0);
      playWoodKnock(310, 0.18, 0.055);
      playWoodKnock(205, 0.20, 0.115);
      playWoodKnock(275, 0.15, 0.175);

      // Crujido grave de tensión
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now + 0.02);
      osc.frequency.exponentialRampToValueAtTime(78, now + 0.34);

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);

      g.gain.setValueAtTime(0.0001, now + 0.02);
      g.gain.linearRampToValueAtTime(0.12, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);

      osc.connect(lp);
      lp.connect(g);
      g.connect(ac.destination);
      osc.start(now + 0.02);
      osc.stop(now + 0.38);
    },

    /** Cascada inicial del derrumbe de la torre */
    towerCollapse() {
      const ac = ensureContext();
      if (!ac) return;
      for (let i = 0; i < 12; i++) {
        const delay = i * 0.055 + Math.random() * 0.03;
        const freq = 180 + Math.random() * 340;
        const vol = 0.14 + Math.random() * 0.14;
        playWoodKnock(freq, vol, delay);
      }
    },

    /** Impacto individual al rebotar fichas sobre la mesa durante la caída */
    woodImpact(intensity) {
      const nowMs = performance.now();
      if (nowMs - lastImpactAt < 42) return;
      lastImpactAt = nowMs;
      const freq = 220 + Math.random() * 320;
      const vol = 0.08 + (intensity || 0.5) * 0.16;
      playWoodKnock(freq, vol, 0);
    },

    /** Tic suave para los últimos 5 segundos del temporizador */
    tick() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(860, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.07, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  };

  root.JengaAudio = JengaAudio;
})(typeof window !== 'undefined' ? window : globalThis);
