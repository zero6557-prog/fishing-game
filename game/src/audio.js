// audio.js — every sound is synthesized with WebAudio: no files, no
// network. Cast whoosh, splash, nibble plips, the bite alarm, reel
// clicks that quicken with tension, line creak, catch jingles, and a
// quiet bed of water, birds by day and crickets at dusk.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let ambientTimer = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);
    startWaterBed();
    return true;
  }

  function tone(freq, dur, { type = 'sine', gain = 0.2, slide = 0, delay = 0 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, { gain = 0.2, freq = 900, q = 0.8, delay = 0, slide = 0 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    if (slide) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + slide), t0 + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  function startWaterBed() {
    // Looping filtered noise, breathing slowly: the lake against the dock.
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      data[i] = last * 2.4;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(master);
    src.start();
    lfo.start();
  }

  function bird() {
    const base = 2200 + Math.random() * 900;
    tone(base, 0.09, { type: 'sine', gain: 0.05, slide: 500 });
    tone(base * 1.18, 0.08, { type: 'sine', gain: 0.045, slide: -350, delay: 0.13 });
    if (Math.random() < 0.5) tone(base * 0.94, 0.07, { type: 'sine', gain: 0.04, slide: 420, delay: 0.26 });
  }

  function cricket() {
    for (let i = 0; i < 4; i++) {
      tone(4300, 0.035, { type: 'sine', gain: 0.018, delay: i * 0.07 });
    }
  }

  return {
    unlock: ensure,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.85;
    },
    get muted() { return muted; },

    // Ambient life, called each frame with the lake clock.
    ambience(dt, hours) {
      if (!ctx || muted) return;
      ambientTimer -= dt;
      if (ambientTimer > 0) return;
      ambientTimer = 2.5 + Math.random() * 5;
      if (hours < 18.2) bird(); else cricket();
    },

    play(event, g) {
      if (!ctx || muted) return;
      switch (event.type) {
        case 'cast': noise(0.35, { gain: 0.12, freq: 1400, slide: -900 }); break;
        case 'splash': noise(0.28, { gain: 0.22, freq: 750, slide: -420 }); tone(320, 0.12, { gain: 0.06, slide: -160 }); break;
        case 'twitch': noise(0.1, { gain: 0.07, freq: 1100 }); break;
        case 'nibble': tone(660, 0.07, { gain: 0.07, slide: -220 }); break;
        case 'bite':
          tone(1180, 0.12, { type: 'triangle', gain: 0.22 });
          tone(1560, 0.16, { type: 'triangle', gain: 0.22, delay: 0.09 });
          noise(0.2, { gain: 0.16, freq: 900, slide: -300 });
          break;
        case 'hooked': noise(0.3, { gain: 0.2, freq: 600, slide: 500 }); tone(240, 0.18, { type: 'triangle', gain: 0.14, slide: 180 }); break;
        case 'scared': noise(0.18, { gain: 0.1, freq: 800, slide: -300 }); break;
        case 'missed': tone(420, 0.16, { gain: 0.08, slide: -180 }); break;
        case 'stolen': tone(520, 0.1, { gain: 0.07, slide: -200 }); break;
        case 'jumpSplash': noise(0.32, { gain: 0.24, freq: 680, slide: -380 }); break;
        case 'snap': tone(1900, 0.09, { type: 'sawtooth', gain: 0.12, slide: -1400 }); noise(0.15, { gain: 0.14, freq: 2400 }); break;
        case 'escaped': tone(500, 0.22, { gain: 0.09, slide: -260 }); break;
        case 'landed': {
          const rarity = event.catch ? [523, 659, 784, 1047, 1319] : [523];
          const notes = rarity.slice(0, 3 + Math.min(2, event.catch?.value > 100 ? 2 : event.catch?.value > 40 ? 1 : 0));
          notes.forEach((n, i) => tone(n, 0.34, { type: 'triangle', gain: 0.16, delay: i * 0.11 }));
          noise(0.3, { gain: 0.14, freq: 700, slide: -300 });
          break;
        }
        case 'dayend': [392, 330, 262].forEach((n, i) => tone(n, 0.5, { type: 'triangle', gain: 0.12, delay: i * 0.22 })); break;
        default: break;
      }
      void g;
    },

    // Reel clicks while cranking; rate and pitch follow the tension.
    reelClick(tension) {
      if (!ctx || muted) return;
      tone(1500 + tension * 900, 0.03, { type: 'square', gain: 0.028 });
    },
    creak(tension) {
      if (!ctx || muted) return;
      tone(180 + tension * 260, 0.16, { type: 'sawtooth', gain: 0.02 + tension * 0.03, slide: 60 });
    },
    uiClick() { tone(840, 0.06, { type: 'triangle', gain: 0.08 }); },
    coin() {
      tone(1320, 0.09, { type: 'triangle', gain: 0.12 });
      tone(1760, 0.16, { type: 'triangle', gain: 0.12, delay: 0.07 });
    },
  };
}
