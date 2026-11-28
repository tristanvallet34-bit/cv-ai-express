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

const BEST_KEY = 'neonrider.best';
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
    this.best = loadBest();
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
    this.distance = 0;
    this.timeScale = 1;
    this.slowMo = 0;
    this.newRecord = false;
    this.camera.aspect = this.renderer.W / this.renderer.H;
    this.camera.snap(this.bike);
  }

  /** Tout nouvel appui : démarrer, ou rejouer après un crash. */
  press() {
    if (this.state === 'ready') this.state = 'playing';
    else if (this.state === 'crashed' && this.crashTime > REPLAY_DELAY) {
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
    if (this.state === 'playing') this.distance = Math.max(this.distance, bike.x);

    this.camera.aspect = this.renderer.W / this.renderer.H;
    if (this.state !== 'crashed') this.camera.update(sdt, bike, this.groundBelow());
    else this.camera.shake = Math.max(0, this.camera.shake - dt * 2);
  }

  handleBikeEvents() {
    const bike = this.bike;
    const fx = this.effects;
    for (const e of bike.events) {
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
    if (this.distance > this.best) {
      this.newRecord = this.best > 0;
      this.best = Math.floor(this.distance);
      saveBest(this.best);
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
    if (this.state !== 'crashed') r.bike(this.bike);
    this.effects.draw(r.ctx, r.ppm);
    r.hud(this);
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

// Sauvegarde minimale du record (le SaveManager complet arrive avec la progression).
function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* stockage indisponible */ }
}
