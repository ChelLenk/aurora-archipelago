// Synthesised audio, no assets: a radial-engine putter that follows the
// throttle, wind that follows airspeed, ring chimes, a stall horn, splash
// and touchdown thumps, and a soft aurora-night pad on the title screen.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, wind = null, windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(lp).connect(engineGain).connect(ctx.destination); engine.start();

    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(bp).connect(windGain).connect(ctx.destination); wind.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0) {
    if (muted || !ensure()) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }

  return {
    unlock() { if (!muted) ensure(); },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; if (windGain) windGain.gain.value = 0; },
    get muted() { return muted; },
    update(throttle, speedFrac, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(52 + throttle * 88, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? speedFrac * 0.07 : 0, t, 0.15);
    },
    ring(centre) { tone(centre ? 1320 : 880, 0.28, 'sine', 0.18); if (centre) setTimeout(() => tone(1760, 0.34, 'sine', 0.14), 70); },
    miss() { tone(220, 0.3, 'triangle', 0.14, -90); },
    stall() { tone(1180, 0.16, 'square', 0.05); },
    thump(heavy) { tone(heavy ? 58 : 84, 0.32, 'sine', 0.3, -30); },
    splash() { tone(340, 0.4, 'triangle', 0.12, -220); },
    click() { tone(660, 0.08, 'sine', 0.08); },
    fanfare() { [523, 659, 784, 1046].forEach((n, i) => setTimeout(() => tone(n, 0.42, 'triangle', 0.15), i * 120)); },
  };
}
