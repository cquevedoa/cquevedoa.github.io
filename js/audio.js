/**
 * Sintetizador ambiental procedural con Web Audio API (sin archivos externos).
 * Se activa únicamente por acción explícita del usuario desde los auriculares o el botón de audio.
 */
export function createAmbientAudio() {
  let ctx = null;
  let masterGain = null;
  let nodes = [];
  let mode = 'off'; // 'off' | 'holodeck' | 'focus'

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function clearNodes() {
    for (const n of nodes) {
      try {
        if (typeof n.stop === 'function') n.stop();
        if (typeof n.disconnect === 'function') n.disconnect();
      } catch (_) {}
    }
    nodes = [];
  }

  function startMode(nextMode) {
    if (nextMode === 'off') {
      stop();
      return;
    }

    const audio = ensureContext();
    if (!audio) return;

    clearNodes();
    mode = nextMode;

    const now = audio.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);

    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = nextMode === 'holodeck' ? 320 : 520;
    filter.Q.value = 0.9;
    filter.connect(masterGain);
    nodes.push(filter);

    // Acorde cálido sutil (C2 + G2 + D3 + E3 para holodeck; pulso suave para focus)
    const freqs =
      nextMode === 'holodeck'
        ? [65.41, 98.0, 146.83, 196.0]
        : [110.0, 164.81, 220.0, 261.63];

    freqs.forEach((f, idx) => {
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      g.gain.value = nextMode === 'holodeck' ? 0.18 / (idx + 1) : 0.14 / (idx + 1);

      // LFO muy lento para respiración orgánica del pad
      const lfo = audio.createOscillator();
      const lfoGain = audio.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = nextMode === 'holodeck' ? 0.11 + idx * 0.04 : 0.35 + idx * 0.08;
      lfoGain.gain.value = nextMode === 'holodeck' ? 0.45 : 1.1;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.detune);

      osc.connect(g);
      g.connect(filter);
      osc.start();
      lfo.start();
      nodes.push(osc, g, lfo, lfoGain);
    });

    masterGain.gain.exponentialRampToValueAtTime(0.11, now + 0.65);
  }

  function stop() {
    mode = 'off';
    if (!ctx || !masterGain) {
      clearNodes();
      return;
    }
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    setTimeout(() => {
      if (mode === 'off') clearNodes();
    }, 380);
  }

  function playClick(freq = 540) {
    if (mode === 'off' || !ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.055);
      g.gain.setValueAtTime(0.035, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch (_) {}
  }

  return {
    getMode: () => mode,
    setMode: startMode,
    toggle: () => {
      if (mode === 'off') startMode('holodeck');
      else stop();
      return mode;
    },
    playClick,
  };
}
