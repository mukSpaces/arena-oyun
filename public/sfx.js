'use strict';
// Sentezlenmiş ses efektleri (dosya yok, WebAudio). Kullanıcı etkileşiminden sonra açılır.
const SFX = (() => {
  let ctx = null, on = true;
  try { on = localStorage.getItem('arena-snd') !== '0'; } catch {}
  function C() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; }
  function tone(f, d, o = {}) {
    const c = on && C(); if (!c) return; const t = c.currentTime + (o.at || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.18, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(c.destination); osc.start(t); osc.stop(t + d + 0.02);
  }
  function noise(d, v, at = 0, f = 1800) {
    const c = on && C(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = 'bandpass'; fl.frequency.value = f; g.gain.value = v;
    s.buffer = b; s.connect(fl).connect(g).connect(c.destination); s.start(t);
  }
  return {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('arena-snd', on ? '1' : '0'); } catch {} if (on) this.click(); return on; },
    unlock() { C(); },
    click() { tone(700, .05, { type: 'triangle', v: .1 }); },
    dice() { for (let i = 0; i < 7; i++) noise(.05, .35, i * .075, 1200 + Math.random() * 1800); tone(180, .08, { at: .55, type: 'square', v: .08 }); },
    coin() { tone(988, .09, { type: 'square', v: .09 }); tone(1319, .22, { at: .08, type: 'square', v: .09 }); },
    coinDown() { tone(520, .12, { type: 'triangle', v: .14, to: 330 }); tone(330, .2, { at: .1, type: 'triangle', v: .12, to: 220 }); },
    build() { for (let i = 0; i < 3; i++) { noise(.07, .5, i * .16, 900); tone(130, .09, { at: i * .16, type: 'square', v: .1 }); } },
    buy() { [523, 659, 784].forEach((f, i) => tone(f, .16, { at: i * .08, type: 'triangle', v: .14 })); },
    out() { tone(320, .8, { type: 'sawtooth', v: .12, to: 55 }); },
    gong() { [110, 221, 332].forEach((f, i) => tone(f, 1.6, { v: .16 / (i + 1) })); },
    tick() { tone(1100, .04, { type: 'square', v: .06 }); },
    turn() { tone(660, .12, { type: 'triangle', v: .14 }); tone(880, .18, { at: .11, type: 'triangle', v: .14 }); },
    win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .2, { at: i * .12, type: 'triangle', v: .15 })); },
  };
})();
