/**
 * CameraController — caméra latérale qui suit la moto.
 *  - garde la moto dans le tiers gauche de l'écran pour montrer ce qui arrive ;
 *  - anticipe la trajectoire (avance selon la vitesse) ;
 *  - recule quand la vitesse augmente ou quand la moto monte haut en l'air ;
 *  - tout est lissé de façon exponentielle (indépendant du framerate).
 */
import { damp, clamp } from './util.js';

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.viewH = 15;      // hauteur visible en mètres
    this.shake = 0;
    this.zoomPunch = 0;   // zoom bref (figures, réceptions) — utilisé à l'étape 6
    this.aspect = 16 / 9;
  }

  snap(bike) {
    this.x = bike.x + this.leadX(bike);
    this.y = bike.y + 1.5;
  }

  leadX(bike) {
    // La moto se place à ~32 % de la largeur visible.
    const viewW = this.viewH * this.aspect;
    return viewW * 0.18 + clamp(bike.vx, -5, 25) * 0.12;
  }

  update(dt, bike, ground) {
    const air = bike.airborne;
    // Hauteur au-dessus du sol connu : on dézoome pour garder piste ET moto à l'écran.
    const height = ground == null ? 0 : clamp(bike.y - ground, 0, 14);
    const targetH = 13.5 + clamp(bike.speed - 12, 0, 10) * 0.35 + height * 0.55 + (bike.boostTime > 0 ? 2.5 : 0);
    this.viewH = damp(this.viewH, targetH, air ? 1.6 : 1.1, dt);

    const tx = bike.x + this.leadX(bike);
    // Verticalement : on vise entre la moto et le sol pour anticiper les réceptions.
    const ty = (ground == null ? bike.y : bike.y * 0.6 + ground * 0.4) + 1.6 + clamp(bike.vy, -15, 15) * 0.06;
    this.x = damp(this.x, tx, 9, dt);
    this.y = damp(this.y, ty, air ? 3.2 : 4.5, dt);
    this.shake = Math.max(0, this.shake - dt * 2.5);
    this.zoomPunch = damp(this.zoomPunch, 0, 4, dt);
  }

  /** Hauteur visible effective (avec le zoom bref). */
  get height() {
    return this.viewH * (1 - this.zoomPunch * 0.12);
  }
}
