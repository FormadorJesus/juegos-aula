/**
 * duelo_oeste/js/audio.js
 * Sintetizador retro 16-bit del Viejo Oeste (Web Audio API, sin archivos externos).
 */
(function (root) {
  'use strict';

  let ctx = null;
  let enabled = true;
  let noiseBuf = null;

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

  function getNoiseBuffer(ac) {
    if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
    const len = Math.floor(ac.sampleRate * 0.35);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuf = buf;
    return buf;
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

  function noiseBurst(duration, volume, delay, filterFreq) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delay || 0);
    const src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 1200, now);
    filter.Q.setValueAtTime(0.8, now);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  const AudioWest = {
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
    // Motivo de duelo del Oeste al iniciar partida
    playWesternIntro() {
      const notes = [
        [440, 0.0, 0.14],
        [587.33, 0.14, 0.14],
        [523.25, 0.28, 0.14],
        [440, 0.42, 0.28]
      ];
      notes.forEach(([f, d, dur]) => tone(f, dur, 'triangle', 0.075, d));
    },
    // Campana metálica de "¡DESENFUNDA!"
    playBell() {
      tone(880, 0.28, 'triangle', 0.08, 0, 860);
      tone(1320, 0.22, 'sine', 0.055, 0, 1290);
      tone(1760, 0.16, 'sine', 0.035, 0);
    },
    // Disparo de revólver + silbido de bala
    playGunshot() {
      noiseBurst(0.18, 0.22, 0, 950);
      tone(190, 0.12, 'sawtooth', 0.11, 0, 48);
      tone(1450, 0.11, 'sine', 0.045, 0.03, 520);
    },
    // Impacto al rival
    playHit() {
      noiseBurst(0.12, 0.14, 0, 600);
      tone(220, 0.15, 'square', 0.08, 0, 82);
      tone(130, 0.2, 'sawtooth', 0.07, 0.04, 65);
    },
    // Arma encasquillada al fallar
    playJam() {
      tone(340, 0.04, 'square', 0.065, 0, 220);
      tone(210, 0.07, 'square', 0.065, 0.06, 140);
    },
    // Doble fallo / recarga
    playReload() {
      tone(300, 0.05, 'triangle', 0.05, 0);
      tone(420, 0.05, 'triangle', 0.05, 0.07);
      tone(540, 0.08, 'triangle', 0.05, 0.14);
    },
    // Fanfarria triunfal del ganador del duelo
    playVictory() {
      const melody = [
        [392.0, 0.0, 0.11],
        [523.25, 0.11, 0.11],
        [659.25, 0.22, 0.11],
        [783.99, 0.34, 0.20],
        [659.25, 0.56, 0.11],
        [783.99, 0.68, 0.14],
        [1046.5, 0.84, 0.36]
      ];
      melody.forEach(([f, d, dur]) => {
        tone(f, dur, 'square', 0.06, d);
        tone(f / 2, dur, 'triangle', 0.05, d);
      });
    }
  };

  root.AudioWest = AudioWest;
})(typeof window !== 'undefined' ? window : globalThis);
