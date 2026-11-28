/* Neon Moto — son 100 % synthétisé (Web Audio) : moteur, effets, musique synthwave */
(function (NM) {
  'use strict';
  const A = NM.Audio = {
    ctx: null, master: null, sfxBus: null, musBus: null, noise: null,
    musicOn: true, sfxOn: true, playing: null, eng: null,
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = A.ctx = new AC();
    A.master = c.createGain(); A.master.gain.value = 0.8;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    A.master.connect(comp); comp.connect(c.destination);
    A.sfxBus = c.createGain(); A.sfxBus.connect(A.master);
    A.musBus = c.createGain(); A.musBus.gain.value = 0.42; A.musBus.connect(A.master);
    const len = c.sampleRate * 1.5, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.noise = buf;
    // écho pour la musique
    A.delay = c.createDelay(1); A.delay.delayTime.value = 0.33;
    const fb = c.createGain(); fb.gain.value = 0.3;
    const dl = c.createGain(); dl.gain.value = 0.25;
    A.delay.connect(fb); fb.connect(A.delay); A.delay.connect(dl); dl.connect(A.musBus);
    A.setSfx(A.sfxOn); A.setMusic(A.musicOn);
  };
  A.setSfx = function (on) {
    A.sfxOn = on;
    if (A.sfxBus) A.sfxBus.gain.setTargetAtTime(on ? 1 : 0, A.ctx.currentTime, 0.05);
  };
  A.setMusic = function (on) {
    A.musicOn = on;
    if (A.musBus) A.musBus.gain.setTargetAtTime(on ? 0.42 : 0, A.ctx.currentTime, 0.1);
  };

  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(type, f0, f1, dur, vol, when, dest) {
    const c = A.ctx, t = when || c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.005, vol, dur);
    o.connect(g); g.connect(dest || A.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, ftype, f0, f1, when, dest, q) {
    const c = A.ctx, t = when || c.currentTime;
    const s = c.createBufferSource(); s.buffer = A.noise;
    const f = c.createBiquadFilter(); f.type = ftype; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); env(g, t, 0.004, vol, dur);
    s.connect(f); f.connect(g); g.connect(dest || A.sfxBus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  A.sfx = function (name, p) {
    if (!A.ctx || !A.sfxOn) return;
    const t = A.ctx.currentTime;
    switch (name) {
      case 'land': {
        const v = NM.clamp(p || 0.5, 0.1, 1);
        noise(0.18, 0.35 * v, 'lowpass', 900, 120); tone('sine', 120, 45, 0.2, 0.5 * v); break;
      }
      case 'perfect':
        [0, 4, 7, 12].forEach((n, i) => tone('triangle', mtof(84 + n), 0, 0.22, 0.16, t + i * 0.045)); break;
      case 'flip': tone('sine', 520, 1300, 0.18, 0.18); tone('square', 1040, 2400, 0.12, 0.04); break;
      case 'gem': tone('sine', 1760, 0, 0.08, 0.15); tone('sine', 2637, 0, 0.14, 0.12, t + 0.05); break;
      case 'crash':
        noise(0.9, 0.7, 'lowpass', 3000, 80); tone('sine', 90, 30, 0.7, 0.8);
        noise(0.4, 0.25, 'highpass', 4000, 9000); break;
      case 'boost': noise(0.5, 0.35, 'bandpass', 400, 4000, 0, 0, 2); tone('sawtooth', 110, 440, 0.4, 0.08); break;
      case 'portal': tone('sine', 1200, 150, 0.5, 0.2); noise(0.4, 0.15, 'bandpass', 3000, 300, 0, 0, 4); break;
      case 'grav': tone('sine', 200, 900, 0.5, 0.18); tone('triangle', 900, 200, 0.5, 0.1); break;
      case 'click': tone('square', 900, 600, 0.04, 0.06); break;
      case 'cp': [0, 7].forEach((n, i) => tone('triangle', mtof(79 + n), 0, 0.3, 0.15, t + i * 0.08)); break;
      case 'loop': tone('sine', 300, 1200, 0.35, 0.15); break;
      case 'near': tone('square', 1500, 2200, 0.08, 0.06); break;
      case 'finish':
        [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone('triangle', mtof(72 + n), 0, 0.35, 0.14, t + i * 0.06)); break;
      case 'star': tone('triangle', mtof(84 + (p || 0) * 4), 0, 0.45, 0.2); tone('sine', mtof(96 + (p || 0) * 4), 0, 0.3, 0.06); break;
      case 'combo': tone('square', mtof(76 + Math.min(12, p || 0)), 0, 0.1, 0.05); break;
    }
  };

  /* ---------- moteur ---------- */
  A.engineStart = function () {
    if (!A.ctx || A.eng) return;
    const c = A.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square';
    o1.frequency.value = 50; o2.frequency.value = 25;
    f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 3;
    g.gain.value = 0;
    const g2 = c.createGain(); g2.gain.value = 0.5;
    o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(A.sfxBus);
    o1.start(); o2.start();
    A.eng = { o1, o2, f, g };
  };
  A.engine = function (speed, throttle, air) {
    if (!A.eng) return;
    const t = A.ctx.currentTime, e = A.eng;
    const rpm = 38 + speed * 0.075 + throttle * (air ? 60 : 22);
    e.o1.frequency.setTargetAtTime(rpm, t, 0.06);
    e.o2.frequency.setTargetAtTime(rpm * 0.5, t, 0.06);
    e.f.frequency.setTargetAtTime(350 + speed * 1.1 + throttle * 900, t, 0.08);
    e.g.gain.setTargetAtTime(0.035 + throttle * 0.05, t, 0.08);
  };
  A.engineStop = function () {
    if (!A.eng) return;
    const e = A.eng, t = A.ctx.currentTime;
    e.g.gain.setTargetAtTime(0, t, 0.05);
    e.o1.stop(t + 0.3); e.o2.stop(t + 0.3);
    A.eng = null;
  };

  /* ---------- musique ---------- */
  A.musicStart = function (cfg) {
    if (!A.ctx) return;
    if (A.playing && A.playing.cfg === cfg) return;
    A.musicStop();
    const m = { cfg, step: 0, next: A.ctx.currentTime + 0.1, timer: 0, bar: 0 };
    const spb = 60 / cfg.bpm / 4; // double-croche
    const chord = [0, 3, 7, 10];
    m.timer = setInterval(() => {
      const c = A.ctx;
      while (m.next < c.currentTime + 0.15) {
        const s = m.step % 16, bar = Math.floor(m.step / 16) % 4, t = m.next;
        const root = cfg.root + cfg.prog[bar];
        // grosse caisse / caisse claire / charleston
        if (s % 4 === 0) { tone('sine', 140, 40, 0.25, 0.5, t, A.musBus); }
        if (s === 4 || s === 12) { noise(0.16, 0.18, 'bandpass', 1800, 900, t, A.musBus, 0.8); tone('triangle', 220, 140, 0.08, 0.12, t, A.musBus); }
        if (s % 2 === 1) noise(0.04, 0.06, 'highpass', 8000, 0, t, A.musBus);
        // basse en croches
        if (s % 2 === 0) {
          const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
          o.type = 'sawtooth'; o.frequency.value = mtof(root - 12 + (s % 8 === 6 ? 12 : 0));
          f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + spb * 1.8);
          env(g, t, 0.005, 0.16, spb * 1.8);
          o.connect(f); f.connect(g); g.connect(A.musBus); o.start(t); o.stop(t + spb * 2);
        }
        // arpège
        const n = root + 12 + chord[(s * 3) % 4] + (s >= 8 ? 12 : 0);
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'square'; o.frequency.value = mtof(n);
        env(g, t, 0.003, 0.035, spb * 0.9);
        o.connect(g); g.connect(A.musBus); g.connect(A.delay); o.start(t); o.stop(t + spb);
        // nappe à chaque mesure
        if (s === 0) {
          for (const iv of [0, 7, 15]) {
            const p = c.createOscillator(), pg = c.createGain(), pf = c.createBiquadFilter();
            p.type = 'sawtooth'; p.frequency.value = mtof(root + iv); p.detune.value = (Math.random() - 0.5) * 14;
            pf.type = 'lowpass'; pf.frequency.value = 1100;
            pg.gain.setValueAtTime(0.0001, t); pg.gain.exponentialRampToValueAtTime(0.03, t + 0.4);
            pg.gain.exponentialRampToValueAtTime(0.0001, t + spb * 16);
            p.connect(pf); pf.connect(pg); pg.connect(A.musBus); p.start(t); p.stop(t + spb * 16 + 0.1);
          }
        }
        m.step++; m.next += spb;
      }
    }, 30);
    A.playing = m;
  };
  A.musicStop = function () {
    if (A.playing) { clearInterval(A.playing.timer); A.playing = null; }
  };
})(globalThis.NM = globalThis.NM || {});
