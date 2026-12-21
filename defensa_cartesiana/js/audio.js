/**
 * defensa_cartesiana/js/audio.js
 * Sintetizador táctico Web Audio API para Comando Cartesiano: Defensa Orbital.
 * Funciona 100% sin archivos externos y tolera navegadores sin audio desbloqueado.
 */
(function (root) {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch (_) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type, volume, freqEnd, delay) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.12, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, volume, filterFreq, delay) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delay || 0);
    const bufferSize = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq || 900, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + duration);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume || 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  const Sound = {
    isMuted() {
      return muted;
    },
    setMuted(v) {
      muted = Boolean(v);
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (!muted) this.keyClick('x');
      return muted;
    },

    keyClick(axis) {
      // Timbre diferenciado para teclado X (agudo cian) e Y (cálido ámbar)
      const base = axis === 'x' ? 660 : 520;
      tone(base, 0.055, 'triangle', 0.075, base * 1.12);
    },

    keyNeg() {
      tone(420, 0.075, 'sawtooth', 0.06, 310);
    },

    keyClear() {
      tone(300, 0.07, 'triangle', 0.065, 190);
    },

    error() {
      tone(190, 0.14, 'sawtooth', 0.09, 130);
    },

    launch() {
      // Silbido ascendente de lanzadera orbital
      tone(220, 0.24, 'sawtooth', 0.085, 920);
      tone(440, 0.18, 'triangle', 0.06, 1180, 0.03);
      noiseBurst(0.18, 0.11, 2200);
    },

    detonate() {
      // Explosión plasma de radio 1 unidad
      noiseBurst(0.42, 0.24, 1150);
      tone(140, 0.36, 'sine', 0.16, 36);
      tone(320, 0.22, 'triangle', 0.08, 95, 0.02);
    },

    asteroidHit(combo) {
      const n = Math.min(5, Math.max(1, combo || 1));
      const base = 520 + (n - 1) * 140;
      tone(base, 0.14, 'triangle', 0.12, base * 1.35);
      if (n >= 2) {
        tone(base * 1.25, 0.2, 'sine', 0.11, base * 1.65, 0.07);
      }
    },

    earthHit() {
      noiseBurst(0.55, 0.3, 620);
      tone(150, 0.45, 'sawtooth', 0.15, 48);
      tone(240, 0.18, 'square', 0.08, 120, 0.12);
    },

    waveClear() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        tone(f, 0.22, 'triangle', 0.11, f * 1.02, idx * 0.085);
      });
    },

    gameOver() {
      const notes = [392, 349.23, 311.13, 220];
      notes.forEach((f, idx) => {
        tone(f, 0.32, 'sawtooth', 0.09, f * 0.94, idx * 0.14);
      });
    }
  };

  root.CartesianAudio = Sound;
})(typeof window !== 'undefined' ? window : globalThis);
