/**
 * poker_aula/js/audio.js
 * Efectos de sonido sintetizados por Web Audio API (sin archivos externos).
 */
(function (root) {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, delay) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  root.PokerAudio = {
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    repartir() {
      tone(520, 0.06, 'sine', 0.08, 0);
      tone(660, 0.06, 'sine', 0.08, 0.06);
      tone(780, 0.08, 'sine', 0.07, 0.12);
    },
    ficha() {
      tone(1250, 0.05, 'triangle', 0.11, 0);
      tone(1680, 0.07, 'sine', 0.09, 0.045);
    },
    pasar() {
      tone(340, 0.07, 'sine', 0.09, 0);
      tone(280, 0.06, 'sine', 0.07, 0.06);
    },
    retirar() {
      tone(300, 0.09, 'sawtooth', 0.05, 0);
      tone(200, 0.14, 'sawtooth', 0.05, 0.08);
    },
    allIn() {
      tone(440, 0.08, 'triangle', 0.12, 0);
      tone(554, 0.08, 'triangle', 0.12, 0.08);
      tone(659, 0.12, 'triangle', 0.13, 0.16);
      tone(880, 0.22, 'triangle', 0.14, 0.24);
    },
    victoria() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, i) => tone(n, 0.18, 'triangle', 0.12, i * 0.09));
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
