/**
 * arrakis_dune/js/audio.js
 * Sintetizador Web Audio 16-bit temático del desierto de Arrakis (sin archivos externos).
 */
(function (root) {
  'use strict';

  class DuneAudio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    _ensure() {
      if (!this.enabled) return null;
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

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    _tone(freq, dur, type, vol, delay) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol || 0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    playDice() {
      const notes = [280, 340, 420, 310, 520];
      notes.forEach((f, i) => {
        this._tone(f, 0.055, 'square', 0.06, i * 0.045);
      });
    }

    playBuild() {
      this._tone(180, 0.09, 'triangle', 0.14, 0);
      this._tone(270, 0.11, 'square', 0.08, 0.06);
      this._tone(360, 0.15, 'triangle', 0.11, 0.13);
    }

    playHarvest() {
      // Escala frigia del desierto (D - Eb - F# - A)
      this._tone(293.66, 0.10, 'triangle', 0.09, 0);
      this._tone(311.13, 0.10, 'triangle', 0.09, 0.07);
      this._tone(369.99, 0.14, 'triangle', 0.11, 0.14);
      this._tone(440.00, 0.22, 'sine', 0.10, 0.21);
    }

    playWorm() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.55);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    }

    playTrade() {
      this._tone(440, 0.09, 'sine', 0.09, 0);
      this._tone(554.37, 0.14, 'sine', 0.10, 0.08);
    }

    playIntriga() {
      this._tone(329.63, 0.11, 'triangle', 0.10, 0);
      this._tone(466.16, 0.12, 'triangle', 0.10, 0.09);
      this._tone(659.25, 0.20, 'sine', 0.11, 0.18);
    }

    playVictory() {
      const chord = [293.66, 369.99, 440, 587.33, 739.99, 880];
      chord.forEach((f, i) => {
        this._tone(f, 0.35, i % 2 === 0 ? 'triangle' : 'square', 0.08, i * 0.09);
      });
    }

    playClick() {
      this._tone(520, 0.04, 'triangle', 0.05, 0);
    }
  }

  root.DuneAudio = DuneAudio;
})(typeof window !== 'undefined' ? window : globalThis);
