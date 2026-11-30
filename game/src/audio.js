// Synthesised sound effects, Web Audio only, no audio files: a thud for punches, a
// heavier thump for kicks, a tick for blocks, a whoosh for specials, a bell for rounds
// and a boom for the KO. Created lazily on the first user gesture; muted stays silent.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.25);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* sound is garnish: never break the game */ }
  }

  function noise(dur, vol, freq) {
    if (muted || !ensure() || !noiseBuf) return;
    try {
      const t0 = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch { /* sound is garnish */ }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    punch() { tone(180, 0.09, 'sine', 0.5, 70); noise(0.07, 0.35, 900); },
    kick() { tone(120, 0.14, 'sine', 0.65, 45); noise(0.11, 0.45, 500); },
    block() { tone(1200, 0.05, 'square', 0.12, 900); noise(0.04, 0.15, 3200); },
    special() { noise(0.28, 0.4, 1400); tone(320, 0.25, 'sawtooth', 0.14, 720); },
    jump() { tone(280, 0.1, 'sine', 0.12, 520); },
    bell() { tone(880, 0.5, 'sine', 0.3); tone(1320, 0.45, 'sine', 0.16); },
    ko() { tone(90, 0.5, 'sine', 0.7, 30); noise(0.4, 0.5, 300); },
    click() { tone(660, 0.06, 'sine', 0.2); },
  };
}
