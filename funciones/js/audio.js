/* ==========================================================================
   SINTETIZADOR DE AUDIO ESTILO STAR TREK (LCARS / PUENTE DE MANDO)
   Web Audio API — Sin archivos externos
   ========================================================================== */

const SoundFX = (() => {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.12, freqEnd = null, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    // Clásico "chirp" táctil de consola LCARS
    click() {
      tone(1046, 0.045, 'sine', 0.08, 1318, 0);
      tone(1568, 0.04, 'triangle', 0.05, null, 0.035);
    },
    // Tic sutil al mover deslizador o retícula astrométrica
    navTick() {
      tone(880, 0.028, 'sine', 0.045, 988, 0);
    },
    // Impulso de motores sub-luz de la Flota Estelar
    launch() {
      tone(110, 0.42, 'triangle', 0.14, 240, 0);
      tone(220, 0.40, 'sine', 0.09, 540, 0.02);
      tone(660, 0.12, 'sine', 0.06, 990, 0);
    },
    // Señal acústica de éxito en puente de mando
    success() {
      tone(587.33, 0.12, 'sine', 0.12, null, 0);
      tone(783.99, 0.12, 'sine', 0.13, null, 0.09);
      tone(1046.5, 0.15, 'triangle', 0.13, null, 0.18);
      tone(1174.66, 0.34, 'sine', 0.14, null, 0.28);
    },
    // Alerta Roja + impacto contra escudos deflectores
    impact() {
      tone(150, 0.34, 'sawtooth', 0.18, 44, 0);
      tone(92, 0.38, 'triangle', 0.16, 32, 0.02);
      // Breve doble pulso de Alerta Roja
      tone(520, 0.14, 'sawtooth', 0.07, 680, 0.04);
      tone(520, 0.16, 'sawtooth', 0.07, 680, 0.22);
    },
    // Salto Warp (carga de núcleo + aceleración hiperespacial)
    warp() {
      tone(95, 0.35, 'sine', 0.14, 180, 0);
      tone(190, 0.55, 'triangle', 0.12, 1480, 0.12);
      tone(380, 0.50, 'sine', 0.11, 2200, 0.22);
      tone(1174, 0.32, 'sine', 0.12, 1760, 0.50);
    },
    // Barrido de escáner astrométrico / tricorder
    reveal() {
      tone(620, 0.12, 'sine', 0.08, 1240, 0);
      tone(930, 0.14, 'sine', 0.07, 740, 0.11);
      tone(1240, 0.16, 'triangle', 0.06, 1560, 0.22);
    }
  };
})();
