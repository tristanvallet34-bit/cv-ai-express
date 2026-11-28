/**
 * GameManager — orchestre la partie : boucle à pas fixe, états, liaisons entre modules.
 *
 *   ready   : écran titre, la moto attend
 *   playing : la moto roule, le joueur pilote
 *   crashed : la moto a explosé ; ralenti, puis écran de fin (un appui = rejouer)
 */
import { PHYS, BASE_BIKE, cruiseSpeed } from './config.js';
import { PhysicsWorld } from './physics.js';
import { Track } from './track.js';
import { Bike } from './bike.js';
import { Camera } from './camera.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Effects } from './effects.js';
import { Score } from './score.js';
import { MotionFX } from './motion.js';
import { themeAt } from './themes.js';

const BEST_KEY = 'neonrider.best';          // meilleure distance
const BEST_SCORE_KEY = 'neonrider.bestScore';
const REPLAY_DELAY = 0.55; // délai réel avant d'accepter « rejouer » (évite un appui accidentel)

export class Game {
  constructor(canvas) {
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas);
    this.input.onPress = () => this.press();
    this.camera = new Camera();
    this.effects = new Effects();
    this.bike = new Bike(BASE_BIKE);
    this.state = 'ready';
    this.titleHint = 'TOUCHEZ POUR ROULER';
    this.acc = 0;
    this.last = 0;
    this.timeScale = 1;
    this.slowMo = 0;
    this.crashTime = 0;
    this.best = loadNum(BEST_KEY);
    this.score = new Score(loadNum(BEST_SCORE_KEY));
    this.popups = [];   // textes animés au-dessus de la moto
    this.motion = new MotionFX();
    this.renderer.setTheme(themeAt(0));
    this.zone = 0;
    this.newRecord = false;
    this.seed = (Math.random() * 1e9) | 0;
    this.newRun();
    window.addEventListener('resize', () => this.renderer.resize());
  }

  newRun() {
    this.world = new PhysicsWorld();
    this.track = new Track(this.world, this.seed++);
    this.track.update(200, -100);
    this.bike.reset(0, this.track.surfaceY(0) + this.bike.def.wheelR - this.bike.def.wheelY + 0.05);
    this.effects.clear();
    this.score.reset();
    this.popups.length = 0;
    this.motion.restart();
    this.zone = 0;
    this.distance = 0;
    this.timeScale = 1;
    this.slowMo = 0;
    this.newRecord = false;
    this.camera.aspect = this.renderer.W / this.renderer.H;
    this.camera.snap(this.bike);
  }

  /** Tout nouvel appui : démarrer, ou rejouer après un crash. */
  press() {
    if (this.state === 'ready') {
      this.state = 'playing';
      this.motion.showBanner(themeAt(0).name, 'ZONE 1');
    } else if (this.state === 'crashed' && this.crashTime > REPLAY_DELAY) {
      this.newRun();
      this.state = 'playing';
    }
  }

  /** Commande envoyée à la moto à chaque pas de physique. */
  control() {
    const playing = this.state === 'playing';
    return { spin: playing ? this.input.spin : 0, target: playing ? cruiseSpeed(this.bike.x) : 0 };
  }

  update(dt) {
    const bike = this.bike;
    // Ralenti bref au moment du crash, puis retour progressif à la vitesse normale.
    if (this.slowMo > 0) {
      this.slowMo -= dt;
      this.timeScale = this.slowMo > 0.15 ? 0.22 : 0.22 + (1 - 0.22) * (1 - Math.max(0, this.slowMo) / 0.15);
    } else this.timeScale = 1;
    const sdt = dt * this.timeScale;

    if (this.state !== 'crashed') {
      this.acc += sdt;
      let n = 0;
      while (this.acc >= PHYS.dt && n++ < PHYS.maxSubSteps) {
        bike.step(PHYS.dt, this.world, this.control());
        this.acc -= PHYS.dt;
        if (bike.crash) break;
      }
      if (n >= PHYS.maxSubSteps) this.acc = 0;
      this.handleBikeEvents();
      if (!bike.crash && bike.y < this.track.killY(bike.x)) bike.crash = { cause: 'void' };
      if (bike.crash && this.state === 'playing') this.onCrash();
    } else {
      this.crashTime += dt;
    }

    this.effects.update(sdt, this.world);
    this.track.update(bike.x + 160, bike.x - 60);
    if (this.state === 'playing') {
      this.distance = Math.max(this.distance, bike.x);
      this.score.update(dt, this.distance);
    }
    this.updatePopups(dt);

    // Ambiance : fondu des couleurs entre zones, bannière à l'entrée d'une nouvelle zone
    const theme = themeAt(this.distance);
    this.renderer.setTheme(theme);
    if (theme.zone !== this.zone && this.state === 'playing') {
      this.zone = theme.zone;
      this.motion.showBanner(theme.name, `ZONE ${theme.zone + 1}`);
    }
    this.motion.update(sdt, bike, this.renderer.W, this.renderer.H, this.state !== 'crashed');

    this.camera.aspect = this.renderer.W / this.renderer.H;
    if (this.state !== 'crashed') this.camera.update(sdt, bike, this.groundBelow());
    else this.camera.shake = Math.max(0, this.camera.shake - dt * 2);
  }

  handleBikeEvents() {
    const bike = this.bike;
    const fx = this.effects;
    for (const e of bike.events) {
      if (e.type === 'land' && !bike.crash && this.state === 'playing') {
        const res = this.score.land(e, this.track.difficulty(bike.x));
        if (res.gained >= 250) {
          // Figure spectaculaire : léger zoom et flash aux couleurs de la zone
          this.camera.zoomPunch = Math.max(this.camera.zoomPunch, Math.min(1, res.gained / 600));
          this.motion.punch(themeAt(this.distance).track, Math.min(0.3, res.gained / 2500));
        }
        if (res.landing === 'perfect' && res.tricks.length) {
          fx.ring(bike.x, bike.y - 0.6, '#7dffb0', 3, 0.45);
          this.camera.zoomPunch = 1;
        }
      }
      if (e.type === 'land' && !bike.crash) {
        // Étincelles proportionnelles à la violence de la réception
        const n = Math.min(40, 6 + e.impact * 2.5);
        for (const wh of bike.wheels) {
          if (!wh.contact) continue;
          const [rx, ry] = bike.rot(wh.lx, wh.ly);
          const cx = bike.x + rx - wh.nx * bike.def.wheelR;
          const cy = bike.y + ry - wh.ny * bike.def.wheelR;
          fx.burst(cx, cy, n / 2, 4 + e.impact * 0.6, bike.def.color, wh.nx, wh.ny, 1.2, 0.45);
        }
        if (e.airTime > 0.7) this.camera.shake = Math.min(1, e.impact * 0.05);
      }
    }
    bike.events.length = 0;
    // Le châssis frotte sans casser : gerbe d'étincelles orange
    if (bike.bodyHit && !bike.crash && this.state === 'playing') this.score.scrape();
    if (bike.bodyHit && !bike.crash && Math.random() < 0.5) {
      fx.burst(bike.x, bike.y - 0.2, 3, 5, '#ffaa33', -1, 0.6, 0.8, 0.3);
    }
  }

  onCrash() {
    this.state = 'crashed';
    this.crashTime = 0;
    this.slowMo = 0.45;
    this.camera.shake = 1;
    this.effects.explodeBike(this.bike);
    this.motion.punch('255,140,80', 0.45);
    this.score.distancePts = Math.max(this.score.distancePts, this.distance);
    this.newRecord = this.score.finish();
    saveNum(BEST_SCORE_KEY, this.score.best);
    if (this.distance > this.best) {
      this.best = Math.floor(this.distance);
      saveNum(BEST_KEY, this.best);
    }
  }

  /** Transforme les messages du score en textes animés ancrés au-dessus de la moto. */
  updatePopups(dt) {
    const feed = this.score.feed;
    let slot = 0;
    while (feed.length) {
      const m = feed.shift();
      // Les nouveaux textes poussent les anciens vers le haut
      for (const p of this.popups) if (p.kind !== 'record') p.slot++;
      this.popups.push({ ...m, t: 0, life: m.kind === 'record' ? 2 : 1.4, slot: 0, delay: slot++ * 0.08 });
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.t += dt;
      if (p.t > p.life || p.slot > 4) this.popups.splice(i, 1);
    }
  }

  /** Hauteur de la piste sous (ou juste devant) la moto, pour la caméra. */
  groundBelow() {
    const b = this.bike;
    const y = this.track.surfaceY(b.x + b.vx * 0.3);
    return y == null ? this.track.surfaceY(b.x) : y;
  }

  render() {
    const r = this.renderer;
    r.background(this.camera);
    r.worldTransform(this.camera);
    r.track(this.track, this.camera);
    r.trail(this.motion.trail, this.bike.def.accent);
    if (this.state !== 'crashed') r.bike(this.bike, this.motion.reveal);
    this.effects.draw(r.ctx, r.ppm);
    if (this.state !== 'ready') r.hud(this);
    r.popups(this);
    r.motionOverlay(this.motion, this);
    if (this.state === 'playing') r.touchZones(this.input);
    if (this.state === 'ready') r.title(this);
    if (this.state === 'crashed') r.crashScreen(this, this.crashTime > REPLAY_DELAY);
  }

  frame(t) {
    const dt = Math.min(0.05, this.last ? (t - this.last) / 1000 : 0);
    this.last = t;
    this.renderer.time += dt;
    this.update(dt);
    this.render();
  }

  run() {
    const loop = (t) => {
      this.frame(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

// Sauvegarde minimale des records (le SaveManager complet arrive avec la progression).
function loadNum(key) {
  try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
}
function saveNum(key, v) {
  try { localStorage.setItem(key, String(v)); } catch { /* stockage indisponible */ }
}
