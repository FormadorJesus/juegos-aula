/**
 * primopolis/js/audio.js
 * ============================================================================
 * MOTOR DE AUDIO SINTÉTICO 16-BIT (Web Audio API, sin archivos externos)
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

  function noiseBurst(duration, volume, delay, filterFreq) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delay || 0);
    const count = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, count, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < count; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / count);
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq || 600, now);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  const PrimoAudio = {
    isEnabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      if (enabled) this.click();
      return enabled;
    },
    click() {
      tone(540, 0.05, 'triangle', 0.06, 0, 660);
    },
    switchPlayer() {
      tone(420, 0.06, 'triangle', 0.07, 0, 560);
      tone(640, 0.07, 'triangle', 0.06, 0.05, 760);
    },
    build() {
      tone(290, 0.09, 'square', 0.065, 0, 440);
      tone(520, 0.11, 'triangle', 0.08, 0.07, 680);
      noiseBurst(0.06, 0.04, 0.02, 900);
    },
    road() {
      tone(380, 0.08, 'triangle', 0.07, 0, 540);
      tone(560, 0.12, 'triangle', 0.07, 0.06, 720);
    },
    demolish() {
      noiseBurst(0.22, 0.11, 0, 420);
      tone(190, 0.16, 'sawtooth', 0.075, 0, 72);
      tone(120, 0.18, 'triangle', 0.08, 0.05, 58);
    },
    error() {
      tone(190, 0.12, 'sawtooth', 0.07, 0, 130);
      tone(145, 0.14, 'sawtooth', 0.06, 0.08, 105);
    },
    buy() {
      tone(440, 0.08, 'square', 0.065, 0);
      tone(587, 0.09, 'square', 0.065, 0.08);
      tone(880, 0.16, 'triangle', 0.09, 0.16, 940);
    },
    payout() {
      tone(587, 0.07, 'triangle', 0.065, 0);
      tone(880, 0.11, 'sine', 0.075, 0.06, 988);
    },
    win() {
      [523, 659, 784, 1046, 1318].forEach((f, idx) => {
        tone(f, 0.22, 'triangle', 0.1, idx * 0.11);
      });
    }
  };

  root.PrimoAudio = PrimoAudio;
})(typeof window !== 'undefined' ? window : globalThis);
