/**
 * MotionFX — couche de motion design (espace écran et traînée de la moto).
 *  - lignes de vitesse qui défilent, plus nombreuses en vitesse et sur boost ;
 *  - traînée lumineuse derrière la moto ;
 *  - flash plein écran sur les grosses figures ;
 *  - bannière animée à l'entrée d'une nouvelle zone ;
 *  - transition holographique au redémarrage ;
 *  - matérialisation de la moto au départ.
 */
import { clamp } from './util.js';

export class MotionFX {
  constructor() {
    this.lines = [];
    this.trail = [];
    this.flash = 0;
    this.flashColor = '255,255,255';
    this.wipe = 0;        // 1 → 0 : barres holographiques qui libèrent l'écran
    this.reveal = 1;      // 0 → 1 : matérialisation de la moto
    this.banner = null;   // { title, sub, t }
    this.intensity = 1;   // 0 désactive les effets coûteux (paramètres, étape 7/10)
  }

  restart() {
    this.trail.length = 0;
    this.lines.length = 0;
    this.wipe = 1;
    this.reveal = 0;
    this.flash = 0;
    this.banner = null;
  }

  showBanner(title, sub) {
    this.banner = { title, sub, t: 0 };
  }

  punch(color = '255,255,255', amount = 0.35) {
    this.flash = Math.max(this.flash, amount);
    this.flashColor = color;
  }

  update(dt, bike, W, H, alive) {
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.wipe = Math.max(0, this.wipe - dt * 3.2);
    this.reveal = Math.min(1, this.reveal + dt / 0.55);
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > 2.6) this.banner = null;
    }

    // Traînée : position du feu arrière, en coordonnées monde
    if (alive) {
      const [rx, ry] = bike.rot(-0.95, 0.32);
      this.trail.push({ x: bike.x + rx, y: bike.y + ry });
      if (this.trail.length > 26) this.trail.shift();
    } else if (this.trail.length) this.trail.shift();

    // Lignes de vitesse
    const boost = bike.boostTime > 0 ? 1 : 0;
    const v = alive ? bike.speed : 0;
    const rate = this.intensity * (clamp((v - 14) / 10, 0, 1) * 40 + boost * 50);
    let n = rate * dt;
    while (n > 0 && this.lines.length < 70) {
      if (Math.random() < n) {
        this.lines.push({
          x: W + 20, y: Math.random() * H,
          len: 40 + Math.random() * 120, speed: (1400 + Math.random() * 1200) * (1 + boost * 0.5),
          a: 0.15 + Math.random() * 0.35, boost,
        });
      }
      n -= 1;
    }
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.x -= l.speed * dt;
      if (l.x + l.len < 0) this.lines.splice(i, 1);
    }
  }
}
