/**
 * AudioManager — tout le son est synthétisé en direct avec la Web Audio API
 * (aucun fichier audio) : moteur, effets courts, et musique synthwave générative
 * dont la tonalité et le tempo changent avec l'environnement.
 * Le contexte audio ne démarre qu'après un premier geste de l'utilisateur (règle des navigateurs).
 */
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Une ambiance musicale par environnement : tempo, note fondamentale, timbre de l'arpège.
const MUSIC = [
  { bpm: 112, root: 45, arp: 'sawtooth' },  // Neon City (la)
  { bpm: 124, root: 43, arp: 'square' },    // Cyber Tunnel (sol)
  { bpm: 104, root: 48, arp: 'triangle' },  // Digital Space (do)
  { bpm: 128, root: 41, arp: 'square' },    // Electric Factory (fa)
  { bpm: 108, root: 50, arp: 'triangle' },  // Crystal World (ré)
  { bpm: 96, root: 40, arp: 'sawtooth' },   // Dark Void (mi)
  { bpm: 116, root: 46, arp: 'sawtooth' },  // Sunset Circuit (si♭)
  { bpm: 120, root: 47, arp: 'triangle' },  // Holographic Zone (si)
];
// Progression i – VI – III – VII (mineur) : intervalle de la fondamentale + accord
const PROG = [[0, [0, 3, 7]], [8, [0, 4, 7]], [3, [0, 4, 7]], [10, [0, 4, 7]]];

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicVol = 0.6;
    this.sfxVol = 0.8;
    this.theme = 0;
    this.intensity = 0;     // 0 = menu (calme), 1 = partie (batterie complète)
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
  }

  /** À appeler sur un geste utilisateur : crée/relance le contexte audio. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      comp.connect(ctx.destination);
      this.music = ctx.createGain();
      this.sfx = ctx.createGain();
      this.music.connect(comp);
      this.sfx.connect(comp);
      this.setVolumes(this.musicVol, this.sfxVol);
      const len = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.buildEngine();
      this.nextTime = ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.schedule(), 25);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  setVolumes(music, sfx) {
    this.musicVol = music;
    this.sfxVol = sfx;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(music * 0.32, t, 0.05);
    this.sfx.gain.setTargetAtTime(sfx * 0.7, t, 0.05);
  }

  setTheme(i, intensity = this.intensity) {
    this.theme = ((i % MUSIC.length) + MUSIC.length) % MUSIC.length;
    this.intensity = intensity;
  }

  // ---------------------------------------------------------------- primitives

  tone({ type = 'sine', f = 440, f2 = null, dur = 0.1, vol = 0.2, at = 0, attack = 0.005, bus = this.sfx, filter = 0 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = filter;
      o.connect(lp);
      node = lp;
    }
    node.connect(g);
    g.connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  hit({ dur = 0.2, vol = 0.3, type = 'lowpass', f = 1000, f2 = null, at = 0, bus = this.sfx, q = 0.8 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(f, t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  // ---------------------------------------------------------------- moteur

  buildEngine() {
    const ctx = this.ctx;
    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 600;
    this.eng1 = ctx.createOscillator();
    this.eng2 = ctx.createOscillator();
    this.eng1.type = 'sawtooth';
    this.eng2.type = 'square';
    this.eng1.connect(this.engFilter);
    this.eng2.connect(this.engFilter);
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.sfx);
    this.eng1.start();
    this.eng2.start();
  }

  /** Son du moteur : hauteur selon la vitesse, plus ouvert quand on accélère, assourdi en l'air. */
  engine(speed, throttle, active, airborne) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 42 + speed * 3.2 + throttle * 14 + (airborne ? 18 : 0);
    this.eng1.frequency.setTargetAtTime(f, t, 0.05);
    this.eng2.frequency.setTargetAtTime(f * 0.501, t, 0.05);
    this.engFilter.frequency.setTargetAtTime(airborne ? 900 : 380 + throttle * 700, t, 0.08);
    this.engGain.gain.setTargetAtTime(active ? 0.05 + throttle * 0.03 : 0, t, 0.08);
  }

  // ---------------------------------------------------------------- effets

  click() { this.tone({ type: 'square', f: 1200, f2: 800, dur: 0.05, vol: 0.06, filter: 3000 }); }
  back() { this.tone({ type: 'square', f: 700, f2: 450, dur: 0.06, vol: 0.06, filter: 2500 }); }
  jump() {
    this.hit({ dur: 0.25, vol: 0.12, type: 'bandpass', f: 600, f2: 2400, q: 2 });
  }
  land(k) {
    const v = Math.min(0.5, 0.12 + k * 0.03);
    this.hit({ dur: 0.18, vol: v, f: 500, f2: 120 });
    this.tone({ type: 'sine', f: 110, f2: 45, dur: 0.18, vol: v });
  }
  flip(n) {
    for (let i = 0; i <= n; i++) this.tone({ type: 'triangle', f: midi(72 + i * 4), dur: 0.14, vol: 0.12, at: i * 0.06 });
  }
  perfect() {
    this.tone({ type: 'sine', f: midi(88), dur: 0.5, vol: 0.1 });
    this.tone({ type: 'sine', f: midi(95), dur: 0.5, vol: 0.07, at: 0.04 });
  }
  combo(m) { this.tone({ type: 'sawtooth', f: midi(64 + Math.min(m, 10) * 2), dur: 0.18, vol: 0.08, filter: 2500 }); }
  comboLost() { this.tone({ type: 'sawtooth', f: 300, f2: 90, dur: 0.3, vol: 0.08, filter: 1200 }); }
  coin() {
    this.tone({ type: 'square', f: midi(84), dur: 0.06, vol: 0.05, filter: 4000 });
    this.tone({ type: 'square', f: midi(91), dur: 0.12, vol: 0.05, at: 0.05, filter: 4000 });
  }
  boost() {
    this.tone({ type: 'sawtooth', f: 160, f2: 900, dur: 0.45, vol: 0.09, filter: 2000, attack: 0.05 });
  }
  crash() {
    this.hit({ dur: 1.2, vol: 0.55, f: 2400, f2: 80 });
    this.tone({ type: 'sawtooth', f: 220, f2: 30, dur: 0.9, vol: 0.18, filter: 900 });
  }
  reward() {
    [60, 64, 67, 72, 76, 79].forEach((n, i) => this.tone({ type: 'triangle', f: midi(n + 12), dur: 0.25, vol: 0.1, at: i * 0.07 }));
  }
  record() {
    [67, 72, 76, 84].forEach((n, i) => this.tone({ type: 'square', f: midi(n), dur: 0.22, vol: 0.06, at: i * 0.1, filter: 3500 }));
  }
  error() { this.tone({ type: 'square', f: 180, dur: 0.15, vol: 0.06, filter: 1200 }); }

  // ---------------------------------------------------------------- musique

  /** Programme les notes à venir (fenêtre glissante de 120 ms). */
  schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.nextTime < ctx.currentTime - 0.5) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextTime - ctx.currentTime);
      const m = MUSIC[this.theme];
      this.nextTime += 60 / m.bpm / 4;
      this.step++;
    }
  }

  playStep(step, at) {
    if (this.musicVol <= 0) return;
    const m = MUSIC[this.theme];
    const s16 = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const [off, chord] = PROG[bar];
    const root = m.root + off;
    const bus = this.music;
    const full = this.intensity > 0.5;
    const len = 60 / m.bpm / 4;
    // Basse en croches
    if (s16 % 2 === 0) this.tone({ type: 'sawtooth', f: midi(root - 12 + (s16 % 8 === 6 ? 12 : 0)), dur: len * 1.8, vol: 0.22, at, bus, filter: 420 });
    // Arpège en doubles croches
    const arpNote = root + 12 + chord[s16 % 3] + (s16 >= 8 ? 12 : 0);
    this.tone({ type: m.arp, f: midi(arpNote), dur: len * 0.9, vol: full ? 0.07 : 0.05, at, bus, filter: 2600 });
    // Nappe à chaque mesure
    if (s16 === 0) for (const n of chord) this.tone({ type: 'triangle', f: midi(root + 24 + n), dur: len * 15, vol: 0.035, at, bus, attack: 0.4 });
    if (!full) return;
    // Batterie : grosse caisse, caisse claire, charleston
    if (s16 % 4 === 0) this.tone({ type: 'sine', f: 150, f2: 40, dur: 0.22, vol: 0.5, at, bus });
    if (s16 === 4 || s16 === 12) this.hit({ dur: 0.16, vol: 0.18, type: 'bandpass', f: 1800, at, bus, q: 0.7 });
    if (s16 % 2 === 1) this.hit({ dur: 0.04, vol: 0.06, type: 'highpass', f: 7000, at, bus });
  }
}
