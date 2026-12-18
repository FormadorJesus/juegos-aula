/**
 * mazmorra_tactica/js/audio.js
 * ============================================================================
 * SINTETIZADOR RETRO 16-BIT (WEB AUDIO API) SIN ARCHIVOS EXTERNOS
 * ============================================================================
 */
(function (root) {
  'use strict';

  class MazmorraAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, dur, type, vol, delay, endFreq) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      gain.gain.setValueAtTime(vol || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }

    play(name) {
      if (this.muted) return;
      switch (name) {
        case 'step':
          this.tone(140, 0.05, 'triangle', 0.07, 0, 90);
          break;
        case 'hit':
          this.tone(240, 0.09, 'sawtooth', 0.11, 0, 80);
          this.tone(120, 0.12, 'square', 0.08, 0.03, 50);
          break;
        case 'crit':
          this.tone(520, 0.08, 'square', 0.12, 0, 780);
          this.tone(780, 0.14, 'sawtooth', 0.12, 0.06, 220);
          this.tone(1040, 0.18, 'triangle', 0.1, 0.12, 880);
          break;
        case 'miss':
          this.tone(280, 0.09, 'sine', 0.06, 0, 140);
          break;
        case 'spell':
          this.tone(440, 0.12, 'sine', 0.09, 0, 880);
          this.tone(660, 0.16, 'triangle', 0.08, 0.06, 1320);
          break;
        case 'heal':
          this.tone(523, 0.1, 'triangle', 0.08, 0);
          this.tone(659, 0.1, 'triangle', 0.08, 0.08);
          this.tone(784, 0.18, 'triangle', 0.09, 0.16);
          break;
        case 'door':
          this.tone(160, 0.14, 'sawtooth', 0.08, 0, 110);
          this.tone(110, 0.16, 'triangle', 0.07, 0.09, 75);
          break;
        case 'trap':
          this.tone(620, 0.07, 'sawtooth', 0.12, 0, 180);
          this.tone(200, 0.18, 'square', 0.1, 0.06, 70);
          break;
        case 'treasure':
          this.tone(587, 0.08, 'square', 0.08, 0);
          this.tone(784, 0.08, 'square', 0.08, 0.07);
          this.tone(1046, 0.2, 'triangle', 0.1, 0.14);
          break;
        case 'combat_start':
          this.tone(220, 0.12, 'sawtooth', 0.1, 0);
          this.tone(262, 0.12, 'sawtooth', 0.1, 0.11);
          this.tone(330, 0.24, 'sawtooth', 0.11, 0.22);
          break;
        case 'enemy_die':
          this.tone(310, 0.1, 'square', 0.09, 0, 160);
          this.tone(160, 0.18, 'sawtooth', 0.08, 0.08, 65);
          break;
        case 'buff':
          this.tone(392, 0.09, 'triangle', 0.08, 0);
          this.tone(523, 0.14, 'triangle', 0.08, 0.07);
          break;
        case 'turn':
          this.tone(440, 0.06, 'triangle', 0.06, 0, 520);
          break;
        case 'levelup':
          [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.14, 'square', 0.08, i * 0.09));
          break;
      }
    }
  }

  root.MazmorraAudio = MazmorraAudio;
})(typeof window !== 'undefined' ? window : globalThis);
