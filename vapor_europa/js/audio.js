/**
 * vapor_europa/js/audio.js
 * ============================================================================
 * SINTETIZADOR DE AUDIO STEAMPUNK (WEB AUDIO API — CERO ARCHIVOS EXTERNOS)
 * ============================================================================
 * Silbato de vapor, traqueteo ferroviario, campana de estación, clics de
 * engranajes de latón, estruendo de túnel y fanfarria imperial de victoria.
 */
(function (root) {
  'use strict';

  class VaporAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return !this.muted;
    }

    playCardDraw() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.08);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    playSteamWhistle() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Dos notas armónicas de silbato de locomotora a vapor
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now);

        osc.frequency.setValueAtTime(freq * 0.96, now);
        osc.frequency.linearRampToValueAtTime(freq, now + 0.06);
        osc.frequency.setValueAtTime(freq, now + 0.28);
        osc.frequency.linearRampToValueAtTime(freq * 0.94, now + 0.42);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.055, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.46);
      });
    }

    playRouteClaim() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Traqueteo + vapor
      const notes = [261.6, 329.6, 392.0, 523.2];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.17);
      });
      this.playSteamHiss(0.22);
    }

    playSteamHiss(duration) {
      const ctx = this.ensure();
      if (!ctx) return;
      const dur = duration || 0.25;
      const bufferSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.06, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      noise.connect(filter).connect(g).connect(ctx.destination);
      noise.start();
    }

    playStationBell() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      [880, 1320].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(i === 0 ? 0.1 : 0.04, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.56);
      });
    }

    playTunnelRumble() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.linearRampToValueAtTime(64, now + 0.35);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    }

    playVictory() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const melody = [392, 523.25, 659.25, 783.99, 1046.5];
      melody.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.1;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.46);
      });
      setTimeout(() => this.playSteamWhistle(), 260);
    }
  }

  root.VaporAudio = VaporAudio;
})(typeof window !== 'undefined' ? window : globalThis);
