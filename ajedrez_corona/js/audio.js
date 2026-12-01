/**
 * ajedrez_corona/js/audio.js
 * ============================================================================
 * SINTETIZADOR RETRO-MEDIEVAL 16-BIT (Web Audio API, sin archivos externos)
 * ============================================================================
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
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    const v = volume || 0.08;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(v, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function noiseBurst(duration, volume, delay, highpassFreq) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delay || 0);
    const sampleCount = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, sampleCount, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassFreq || 900, now);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume || 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  const ChessAudio = {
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
      tone(520, 0.045, 'triangle', 0.055, 0, 640);
    },
    playPickup() {
      tone(320, 0.055, 'triangle', 0.07, 0, 480);
      tone(540, 0.04, 'sine', 0.04, 0.02, 620);
    },
    playMove(pieceType) {
      if (pieceType === 'n') {
        tone(220, 0.05, 'triangle', 0.08, 0, 150);
        tone(280, 0.05, 'triangle', 0.08, 0.06, 175);
        tone(190, 0.09, 'triangle', 0.095, 0.13, 110);
      } else if (pieceType === 'r') {
        tone(145, 0.12, 'sawtooth', 0.055, 0, 95);
        tone(120, 0.11, 'triangle', 0.09, 0.05, 80);
      } else {
        tone(240, 0.065, 'triangle', 0.09, 0, 130);
        tone(420, 0.04, 'sine', 0.035, 0.015, 290);
      }
    },
    playCapture() {
      noiseBurst(0.11, 0.09, 0, 1400);
      tone(980, 0.08, 'sawtooth', 0.055, 0, 420);
      tone(660, 0.11, 'square', 0.05, 0.025, 220);
      tone(170, 0.13, 'triangle', 0.10, 0.04, 75);
    },
    playCastle() {
      tone(220, 0.08, 'triangle', 0.08, 0, 150);
      tone(330, 0.08, 'triangle', 0.08, 0.09, 260);
      tone(440, 0.14, 'square', 0.055, 0.17, 520);
    },
    playPromotion() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((f, i) => {
        tone(f, 0.14, 'square', 0.06, i * 0.075);
        tone(f / 2, 0.14, 'triangle', 0.05, i * 0.075);
      });
    },
    playCheck() {
      tone(587.33, 0.13, 'sawtooth', 0.065, 0);
      tone(587.33, 0.13, 'triangle', 0.06, 0);
      tone(783.99, 0.24, 'sawtooth', 0.07, 0.13);
      tone(392.0, 0.24, 'triangle', 0.06, 0.13);
    },
    playInvalid() {
      tone(200, 0.09, 'sawtooth', 0.05, 0, 140);
    },
    playUndo() {
      tone(420, 0.06, 'triangle', 0.06, 0, 300);
      tone(300, 0.08, 'triangle', 0.06, 0.05, 220);
    },
    playVictory() {
      const fanfare = [
        [392.0, 0.0, 0.13],
        [523.25, 0.13, 0.13],
        [659.25, 0.26, 0.13],
        [783.99, 0.40, 0.22],
        [659.25, 0.64, 0.12],
        [783.99, 0.77, 0.45]
      ];
      fanfare.forEach(([f, d, dur]) => {
        tone(f, dur, 'square', 0.06, d);
        tone(f / 2, dur, 'triangle', 0.055, d);
      });
    },
    playDraw() {
      tone(440, 0.15, 'triangle', 0.07, 0);
      tone(392, 0.15, 'triangle', 0.07, 0.15);
      tone(349.23, 0.28, 'triangle', 0.07, 0.30);
    }
  };

  root.ChessAudio = ChessAudio;
})(typeof window !== 'undefined' ? window : globalThis);
