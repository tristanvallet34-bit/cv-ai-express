/**
 * GameManager — orchestre la partie : boucle à pas fixe, états, liaisons entre modules.
 *
 *   ready   : écran titre, la moto attend
 *   playing : la moto roule, le joueur pilote
 */
import { PHYS, BASE_BIKE, cruiseSpeed } from './config.js';
import { PhysicsWorld } from './physics.js';
import { Track } from './track.js';
import { Bike } from './bike.js';
import { Camera } from './camera.js';
import { Renderer } from './render.js';
import { Input } from './input.js';

export class Game {
  constructor(canvas) {
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas);
    this.input.onPress = () => this.start();
    this.camera = new Camera();
    this.bike = new Bike(BASE_BIKE);
    this.state = 'ready';
    this.titleHint = 'TOUCHEZ POUR ROULER';
    this.acc = 0;
    this.last = 0;
    this.seed = (Math.random() * 1e9) | 0;
    this.newRun();
    window.addEventListener('resize', () => this.renderer.resize());
  }

  newRun() {
    this.world = new PhysicsWorld();
    this.track = new Track(this.world, this.seed++);
    this.track.update(200, -100);
    this.bike.reset(0, this.track.surfaceY(0) + this.bike.def.wheelR - this.bike.def.wheelY + 0.05);
    this.distance = 0;
    this.camera.aspect = this.renderer.W / this.renderer.H;
    this.camera.snap(this.bike);
  }

  start() {
    if (this.state === 'ready') this.state = 'playing';
  }

  /** Commande envoyée à la moto à chaque pas de physique. */
  control() {
    const playing = this.state === 'playing';
    return { spin: playing ? this.input.spin : 0, target: playing ? cruiseSpeed(this.bike.x) : 0 };
  }

  update(dt) {
    const bike = this.bike;
    this.acc += dt;
    let n = 0;
    while (this.acc >= PHYS.dt && n++ < PHYS.maxSubSteps) {
      bike.step(PHYS.dt, this.world, this.control());
      this.acc -= PHYS.dt;
    }
    if (n >= PHYS.maxSubSteps) this.acc = 0;
    bike.events.length = 0;

    this.track.update(bike.x + 160, bike.x - 60);
    this.distance = Math.max(this.distance, bike.x);
    if (bike.y < this.track.killY(bike.x)) this.newRun();

    this.camera.aspect = this.renderer.W / this.renderer.H;
    this.camera.update(dt, bike, this.groundBelow());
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
    r.bike(this.bike);
    r.hud(this);
    if (this.state === 'playing') r.touchZones(this.input);
    if (this.state === 'ready') r.title(this);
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
