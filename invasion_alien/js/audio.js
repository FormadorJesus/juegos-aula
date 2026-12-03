/**
 * invasion_alien/js/audio.js
 * Sintetizador retro 16-bit (Web Audio API) para turbina, disparos, mejoras y alertas.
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
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    const v = volume || 0.07;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(v, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  const Audio16Bit = {
    isEnabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      if (enabled) this.playClick();
      return enabled;
    },
    playClick() {
      tone(520, 0.05, 'square', 0.05, 0, 680);
    },
    playSelect() {
      tone(440, 0.06, 'triangle', 0.065, 0);
      tone(660, 0.08, 'triangle', 0.065, 0.05);
    },
    playStart() {
      const notes = [330, 440, 554.37, 659.25, 880];
      notes.forEach((n, i) => tone(n, 0.1, 'square', 0.06, i * 0.065));
    },
    // Turbina acelerando con carga de energía
    playTurbineCharge() {
      tone(180, 0.18, 'sawtooth', 0.055, 0, 540);
      tone(523.25, 0.08, 'square', 0.06, 0.06);
      tone(659.25, 0.09, 'square', 0.065, 0.13);
      tone(1046.5, 0.18, 'triangle', 0.075, 0.21);
    },
    playWrong() {
      tone(220, 0.14, 'sawtooth', 0.065, 0, 145);
      tone(150, 0.2, 'sawtooth', 0.065, 0.12, 95);
    },
    playNoEnergy() {
      tone(190, 0.07, 'square', 0.05, 0, 140);
      tone(150, 0.08, 'square', 0.05, 0.08, 120);
    },
    playFire(kind) {
      if (kind === 'cryo') {
        tone(980, 0.14, 'triangle', 0.065, 0, 390);
        tone(1420, 0.09, 'sine', 0.045, 0.02, 720);
      } else if (kind === 'poison') {
        tone(420, 0.11, 'sawtooth', 0.06, 0, 210);
        tone(610, 0.08, 'triangle', 0.05, 0.04, 340);
      } else if (kind === 'pierce') {
        tone(1280, 0.16, 'square', 0.065, 0, 260);
        tone(640, 0.14, 'sawtooth', 0.045, 0.02, 180);
      } else {
        tone(760, 0.11, 'square', 0.065, 0, 210);
      }
    },
    playChainArc() {
      tone(880, 0.06, 'sawtooth', 0.045, 0, 1480);
      tone(1180, 0.07, 'square', 0.04, 0.04, 620);
    },
    playHit() {
      tone(280, 0.06, 'square', 0.055, 0, 110);
    },
    playFreezeHit() {
      tone(1120, 0.09, 'triangle', 0.05, 0, 1680);
      tone(1520, 0.08, 'sine', 0.04, 0.05, 920);
    },
    playExplode(isBoss) {
      if (isBoss) {
        tone(180, 0.36, 'sawtooth', 0.09, 0, 42);
        tone(120, 0.42, 'square', 0.08, 0.08, 35);
        tone(523.25, 0.14, 'triangle', 0.07, 0.25, 1046.5);
      } else {
        tone(220, 0.15, 'sawtooth', 0.075, 0, 58);
        tone(140, 0.18, 'square', 0.06, 0.04, 48);
      }
    },
    playUpgrade() {
      tone(440, 0.07, 'square', 0.06, 0);
      tone(587.33, 0.07, 'square', 0.06, 0.065);
      tone(880, 0.14, 'triangle', 0.075, 0.13);
    },
    playWave() {
      tone(392, 0.11, 'square', 0.055, 0);
      tone(523.25, 0.14, 'square', 0.06, 0.12);
    },
    playBossAlert() {
      for (let i = 0; i < 3; i++) {
        tone(290, 0.12, 'sawtooth', 0.07, i * 0.18, 210);
      }
    },
    playDangerBeep() {
      tone(660, 0.06, 'square', 0.035, 0, 580);
    },
    playGameOver() {
      const notes = [
        [392, 0.0, 0.18],
        [349.23, 0.18, 0.18],
        [311.13, 0.36, 0.2],
        [261.63, 0.58, 0.42]
      ];
      notes.forEach(([f, d, dur]) => {
        tone(f, dur, 'sawtooth', 0.065, d, f * 0.92);
      });
    },
    playNewRecord() {
      const melody = [
        [523.25, 0.0, 0.11],
        [659.25, 0.11, 0.11],
        [783.99, 0.22, 0.11],
        [1046.5, 0.34, 0.18],
        [783.99, 0.54, 0.11],
        [1046.5, 0.66, 0.34]
      ];
      melody.forEach(([f, d, dur]) => {
        tone(f, dur, 'square', 0.065, d);
        tone(f / 2, dur, 'triangle', 0.05, d);
      });
    }
  };

  root.Audio16Bit = Audio16Bit;
})(typeof window !== 'undefined' ? window : globalThis);
