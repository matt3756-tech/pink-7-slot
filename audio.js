/* Synthesized sound effects (WebAudio) — no audio files needed. */
window.SlotAudio = (function () {
  let ctx = null, master = null, noiseBuf = null, muted = false, volume = 0.7, loop = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : volume; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(o) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
    const vol = (o.vol == null ? 0.3 : o.vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + o.dur + 0.05);
  }

  function noise(o) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = o.ftype || 'bandpass';
    f.frequency.setValueAtTime(o.f, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol == null ? 0.3 : o.vol, t0 + (o.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random()); src.stop(t0 + o.dur + 0.05);
  }

  const N = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568, C7: 2093 };
  function arp(notes, step, type, vol, dur) {
    notes.forEach((f, i) => tone({ f, dur: dur || 0.22, type: type || 'triangle', vol: vol || 0.22, delay: i * step }));
  }

  const api = {
    unlock: ensure,
    setVolume(v) { volume = v; if (master) master.gain.value = muted ? 0 : v; },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : volume; },
    isMuted() { return muted; },

    click()  { tone({ f: 900, f2: 500, dur: 0.06, type: 'square', vol: 0.12 }); },
    betUp()  { tone({ f: 520, f2: 700, dur: 0.08, type: 'triangle', vol: 0.2 }); },
    betDown(){ tone({ f: 700, f2: 480, dur: 0.08, type: 'triangle', vol: 0.2 }); },
    error()  { tone({ f: 180, dur: 0.18, type: 'sawtooth', vol: 0.18 }); tone({ f: 140, dur: 0.22, type: 'sawtooth', vol: 0.18, delay: 0.1 }); },
    open()   { tone({ f: 440, f2: 880, dur: 0.12, type: 'sine', vol: 0.18 }); },

    reelStart() {
      noise({ f: 300, f2: 3200, dur: 0.45, q: 0.8, vol: 0.28, attack: 0.04 });
      tone({ f: 120, f2: 320, dur: 0.35, type: 'sawtooth', vol: 0.1 });
    },
    spinLoopStart() {
      if (!ensure() || loop) return;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1.2;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 18; lg.gain.value = 0.05;
      const g = ctx.createGain(); g.gain.value = 0.06;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(); lfo.start();
      loop = { src, lfo, g };
    },
    spinLoopStop() {
      if (!loop) return;
      const l = loop; loop = null;
      l.g.gain.cancelScheduledValues(ctx.currentTime);
      l.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12);
      setTimeout(() => { try { l.src.stop(); l.lfo.stop(); } catch (e) {} }, 200);
    },
    reelStop(i) {
      tone({ f: 150 - (i || 0) * 4, f2: 60, dur: 0.14, type: 'sine', vol: 0.5 });
      noise({ f: 1800, dur: 0.05, q: 1.5, vol: 0.18 });
    },

    countTick() { tone({ f: 1500 + Math.random() * 300, dur: 0.025, type: 'square', vol: 0.05 }); },
    winSmall()  { arp([N.C5, N.E5, N.G5], 0.07, 'triangle', 0.22, 0.2); },
    winMed()    { arp([N.C5, N.E5, N.G5, N.C6], 0.07, 'triangle', 0.24, 0.22); noise({ f: 6000, dur: 0.25, ftype: 'highpass', vol: 0.06, delay: 0.2 }); },
    winBig() {
      arp([N.C5, N.E5, N.G5, N.C6, N.E6, N.G6, N.C7], 0.075, 'square', 0.12, 0.3);
      arp([N.C5, N.E5, N.G5, N.C6, N.E6, N.G6, N.C7], 0.075, 'triangle', 0.22, 0.35);
      for (let i = 0; i < 10; i++) tone({ f: 2200 + Math.random() * 1600, dur: 0.07, type: 'sine', vol: 0.09, delay: 0.5 + i * 0.07 });
    },
    lineWin() { tone({ f: N.G5, dur: 0.1, type: 'triangle', vol: 0.12 }); tone({ f: N.C6, dur: 0.14, type: 'triangle', vol: 0.12, delay: 0.06 }); },

    bonusTrigger() {
      arp([N.C5, N.G5, N.C6, N.E6, N.G6, N.C7, N.G6, N.C7], 0.1, 'square', 0.1, 0.32);
      arp([N.C5, N.G5, N.C6, N.E6, N.G6, N.C7, N.G6, N.C7], 0.1, 'triangle', 0.22, 0.38);
      noise({ f: 400, f2: 7000, dur: 0.9, vol: 0.18, attack: 0.4 });
    },
    bonusLand(n) {   // n = how many BONUS symbols have landed so far; pitch climbs with each
      const steps = [0, 2, 4, 7, 9, 12], f = 660 * Math.pow(2, steps[Math.min(Math.max(n, 1), 6) - 1] / 12);
      tone({ f, dur: 0.38, type: 'triangle', vol: 0.3 });
      tone({ f: f * 2, dur: 0.3, type: 'sine', vol: 0.13, delay: 0.03 });
      tone({ f: f * 3, dur: 0.2, type: 'sine', vol: 0.06, delay: 0.06 });
      noise({ f: 7000, dur: 0.18, ftype: 'highpass', vol: 0.06 });
    },
    bonusEnd() { arp([N.G6, N.E6, N.C6, N.G5, N.C6], 0.1, 'triangle', 0.22, 0.3); },
    freeSpin() { tone({ f: 660, f2: 990, dur: 0.1, type: 'triangle', vol: 0.15 }); },

    cashout() {
      for (let i = 0; i < 14; i++) tone({ f: 2400 + (i % 3) * 400, dur: 0.06, type: 'triangle', vol: 0.14, delay: i * 0.05 });
      tone({ f: 1318, dur: 0.5, type: 'sine', vol: 0.2, delay: 0.75 }); tone({ f: 1760, dur: 0.6, type: 'sine', vol: 0.2, delay: 0.78 });
    },
    rebuy() { arp([N.G5, N.C6, N.E6], 0.08, 'triangle', 0.22, 0.2); }
  };
  return api;
})();
