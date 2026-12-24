// Sound made on the spot with Web Audio: wind, surf, birdsong by day, crickets by night, footsteps,
// chimes for shards and lanterns. Starts on the first key or click, as browsers ask.

export function createAudio() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let nightGain = null;
  let dayGain = null;

  function noiseBuffer(seconds = 2) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i += 1) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
    return buf;
  }

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    // wind
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer(3);
    wind.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    windGain = ctx.createGain();
    windGain.gain.value = 0.25;
    wind.connect(lp).connect(windGain).connect(master);
    wind.start();
    dayGain = ctx.createGain();
    dayGain.gain.value = 1;
    dayGain.connect(master);
    nightGain = ctx.createGain();
    nightGain.gain.value = 0;
    nightGain.connect(master);
    scheduleBirds();
    scheduleCrickets();
  }

  function tone(freq, t, dur, gain, type = 'sine', dest = master) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function scheduleBirds() {
    if (!ctx) return;
    const t = ctx.currentTime + 0.5 + Math.random() * 2.5;
    const base = 2200 + Math.random() * 1600;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i += 1) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      const s = t + i * 0.12;
      o.frequency.setValueAtTime(base, s);
      o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.3), s + 0.06);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.05, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.1);
      o.connect(g).connect(dayGain);
      o.start(s);
      o.stop(s + 0.12);
    }
    setTimeout(scheduleBirds, 1500 + Math.random() * 3000);
  }

  function scheduleCrickets() {
    if (!ctx) return;
    const t = ctx.currentTime + 0.1;
    for (let i = 0; i < 3; i += 1) tone(4400 + Math.random() * 300, t + i * 0.06, 0.035, 0.025, 'triangle', nightGain);
    setTimeout(scheduleCrickets, 400 + Math.random() * 300);
  }

  return {
    start,
    setNight(n) {
      if (!ctx) return;
      dayGain.gain.setTargetAtTime(1 - n, ctx.currentTime, 1);
      nightGain.gain.setTargetAtTime(n, ctx.currentTime, 1);
    },
    step(water) {
      if (!ctx) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.2);
      const f = ctx.createBiquadFilter();
      f.type = water ? 'bandpass' : 'lowpass';
      f.frequency.value = water ? 1400 : 300;
      const g = ctx.createGain();
      const t = ctx.currentTime;
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(f).connect(g).connect(master);
      src.start(t);
    },
    chime(kind) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const notes = kind === 'lantern' ? [523, 659, 784, 1047] : kind === 'win' ? [392, 494, 587, 784, 988] : [1319, 1760];
      notes.forEach((f, i) => tone(f, t + i * 0.09, 0.7, 0.12, 'sine'));
    },
  };
}
