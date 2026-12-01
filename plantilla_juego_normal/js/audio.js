/**
 * plantilla_juego_normal/js/audio.js
 * Sintetizador de efectos retro 16-bit (Web Audio API, sin archivos externos).
 */
(function (root) {
  'use strict';

  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type, volume, delay, endFreq) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    const v = volume || 0.08;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(v, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const Audio16Bit = {
    isEnabled() {
      return enabled;
    },
    setEnabled(val) {
      enabled = Boolean(val);
    },
    toggle() {
      enabled = !enabled;
      if (enabled) this.playClick();
      return enabled;
    },
    playClick() {
      tone(520, 0.055, 'square', 0.055, 0, 680);
    },
    playSelect() {
      tone(440, 0.06, 'triangle', 0.07, 0);
      tone(660, 0.08, 'triangle', 0.07, 0.05);
    },
    playRandomize() {
      tone(380, 0.05, 'square', 0.05, 0);
      tone(510, 0.05, 'square', 0.05, 0.045);
      tone(720, 0.07, 'square', 0.05, 0.09);
    },
    playStart() {
      const notes = [330, 440, 554.37, 659.25];
      notes.forEach((n, i) => tone(n, 0.11, 'square', 0.065, i * 0.075));
    },
    playCorrect() {
      tone(523.25, 0.09, 'square', 0.07, 0);
      tone(659.25, 0.09, 'square', 0.07, 0.08);
      tone(783.99, 0.12, 'square', 0.075, 0.16);
      tone(1046.5, 0.22, 'triangle', 0.085, 0.24);
    },
    playWrong() {
      tone(240, 0.14, 'sawtooth', 0.07, 0, 175);
      tone(165, 0.22, 'sawtooth', 0.07, 0.12, 115);
    },
    playTick() {
      tone(880, 0.035, 'square', 0.035, 0);
    },
    playVictory() {
      const melody = [
        [523.25, 0.0, 0.12],
        [659.25, 0.12, 0.12],
        [783.99, 0.24, 0.12],
        [1046.5, 0.38, 0.16],
        [783.99, 0.56, 0.11],
        [1046.5, 0.68, 0.36]
      ];
      melody.forEach(([f, d, dur]) => {
        tone(f, dur, 'square', 0.065, d);
        tone(f / 2, dur, 'triangle', 0.05, d);
      });
    }
  };

  root.Audio16Bit = Audio16Bit;
})(typeof window !== 'undefined' ? window : globalThis);
