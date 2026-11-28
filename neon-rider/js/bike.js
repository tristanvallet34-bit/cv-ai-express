/**
 * BikeController — la moto est un corps rigide 2D (position, vitesse, angle, vitesse angulaire)
 * porté par deux roues à suspension ressort-amortisseur.
 *
 *  - Les roues appuient sur le sol avec une force normale (ressort) : c'est la suspension.
 *  - La roue arrière est motrice : un régulateur pousse vers la vitesse de croisière,
 *    dans la limite de l'adhérence (grip × force normale).
 *  - En l'air, le joueur pilote une vitesse de rotation cible atteinte progressivement ;
 *    au relâchement la rotation est conservée en partie (inertie).
 *  - Au sol, la commande produit un léger cabrage / plongée.
 */
import { PHYS } from './config.js';
import { clamp } from './util.js';

const tmp = { pen: 0, nx: 0, ny: 1, solid: null };

export class Bike {
  constructor(def) {
    this.def = def;
    this.reset(0, 1);
  }

  reset(x, y) {
    const d = this.def;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.a = 0;
    this.w = 0;
    this.wheels = [
      { lx: -d.wheelBase / 2, ly: d.wheelY, drive: true, contact: false, comp: 0, spin: 0, nx: 0, ny: 1, solid: null },
      { lx: d.wheelBase / 2, ly: d.wheelY, drive: false, contact: false, comp: 0, spin: 0, nx: 0, ny: 1, solid: null },
    ];
    this.grounded = false;
    this.airTime = 0;
    this.groundTime = 0;
    this.airRotation = 0;   // rotation cumulée depuis le décollage (rad, + = sens anti-horaire)
    this.airMax = 0;        // extrêmes de la rotation cumulée pendant le vol (rotations inversées)
    this.airMin = 0;
    this.groundSolid = null; // dernière plateforme touchée (détection des vides franchis)
    this.speed = 0;
    this.throttle = 0;      // 0..1 pour l'effet visuel / sonore
    this.bodyHit = null;    // partie du châssis qui a touché le sol pendant ce pas
    this.events = [];       // événements consommés par le GameManager (takeoff, land, bodyhit)
    this.lastLand = null;
    this.boostTime = 0;     // > 0 : la bande d'accélération agit encore
    this.boostMul = 1;
    this.bodyImpact = 0;    // vitesse d'impact du châssis contre le sol pendant ce pas
    this.crash = null;      // { cause } une fois la moto détruite
  }

  get airborne() {
    return this.airTime > 0.08;
  }

  /** Repère local -> monde (sans translation). */
  rot(lx, ly) {
    const c = Math.cos(this.a);
    const s = Math.sin(this.a);
    return [lx * c - ly * s, lx * s + ly * c];
  }

  /**
   * Un pas de simulation.
   * ctrl.spin : -1..1 (+1 = rotation arrière / cabrage, -1 = rotation avant)
   * ctrl.target : vitesse de croisière visée
   */
  step(dt, world, ctrl) {
    const d = this.def;
    const m = d.mass;
    const I = d.inertia;
    const c = Math.cos(this.a);
    const s = Math.sin(this.a);
    let fx = 0;
    let fy = -PHYS.gravity * m;
    let tq = 0;
    let anyContact = false;
    let driveUse = 0;
    // Bande d'accélération : la vitesse visée est multipliée tant que l'effet dure.
    this.boostTime = Math.max(0, this.boostTime - dt);
    const target = ctrl.target * (this.boostTime > 0 ? this.boostMul : 1);

    // ---- Roues : suspension + traction
    for (const wh of this.wheels) {
      const rx = wh.lx * c - wh.ly * s;
      const ry = wh.lx * s + wh.ly * c;
      wh.contact = false;
      if (world.penetration(this.x + rx, this.y + ry, d.wheelR, tmp)) {
        wh.contact = true;
        anyContact = true;
        const nx = tmp.nx;
        const ny = tmp.ny;
        wh.nx = nx;
        wh.ny = ny;
        wh.solid = tmp.solid;
        if (tmp.solid.boost) {
          this.boostTime = 0.9;
          this.boostMul = tmp.solid.boost;
        }
        const vpx = this.vx - this.w * ry;
        const vpy = this.vy + this.w * rx;
        const vn = vpx * nx + vpy * ny;
        const pen = Math.min(tmp.pen, d.suspMax);
        wh.comp = pen;
        let Fn = d.suspK * pen - d.suspC * vn;
        if (Fn < 0) Fn = 0;
        // Tangente orientée vers l'avant de la piste
        const tx = ny;
        const ty = -nx;
        const vt = vpx * tx + vpy * ty;
        let Ft;
        if (wh.drive) {
          Ft = clamp(d.driveGain * (target - vt), -d.brake, d.driveAccel) * m;
          driveUse = Math.max(driveUse, Ft / (d.driveAccel * m));
        } else {
          Ft = -0.05 * vt * m; // résistance au roulement de la roue avant
        }
        const maxF = d.grip * Fn;
        Ft = clamp(Ft, -maxF, maxF);
        const Fx = nx * Fn + tx * Ft;
        const Fy = ny * Fn + ty * Ft;
        fx += Fx;
        fy += Fy;
        // Couple : la normale agit au moyeu ; la traction agit avec un bras de levier réduit
        // (réglage arcade) pour éviter que la moto ne se cabre toute seule sur les bosses.
        tq += rx * (ny * Fn) - ry * (nx * Fn);
        tq += (rx * (ty * Ft) - ry * (tx * Ft)) * d.tractionLever;
        wh.spin += (vt / d.wheelR) * dt;
      } else {
        wh.comp *= Math.exp(-18 * dt); // la suspension se détend en l'air
        wh.spin += (this.speed / d.wheelR) * dt * 0.98;
      }
    }

    // ---- Contrôle de rotation
    const spin = ctrl.spin || 0;
    const sens = ctrl.sens || 1; // sensibilité réglable dans les paramètres
    if (!anyContact) {
      const target = spin * d.airSpinMax * sens;
      if (spin !== 0) {
        const step = d.airSpinAccel * sens * dt;
        this.w += clamp(target - this.w, -step, step);
      } else {
        this.w *= Math.exp(-d.airSpinDrag * dt);
      }
    } else {
      tq += spin * d.groundLean;
    }

    // ---- Intégration (Euler semi-implicite)
    this.vx += (fx / m) * dt;
    this.vy += (fy / m) * dt;
    this.w += (tq / I) * dt;
    this.vx *= 1 - 0.01 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.a += this.w * dt;

    // ---- Butées : la roue ne s'enfonce jamais au-delà du débattement
    for (const wh of this.wheels) this.resolvePoint(world, wh.lx, wh.ly, d.wheelR, d.suspMax, 0);

    // ---- Châssis / pilote : contact rigide (et signal de choc pour la détection de crash)
    this.bodyHit = null;
    this.bodyImpact = 0;
    for (const b of d.body) {
      const pen = this.resolvePoint(world, b.x, b.y, b.r, 0, 0.6);
      if (pen > 0) {
        if (!this.bodyHit || b.part === 'head') this.bodyHit = b.part;
        this.bodyImpact = Math.max(this.bodyImpact, -this.lastVn);
      }
    }

    // ---- États sol / air
    this.speed = Math.hypot(this.vx, this.vy);
    this.throttle = clamp(driveUse, 0, 1);
    if (anyContact) {
      let landSolid = null;
      for (const wh of this.wheels) if (wh.contact) landSolid = landSolid || wh.solid;
      if (this.airborne) {
        this.lastLand = {
          airTime: this.airTime, rotation: this.airRotation, max: this.airMax, min: this.airMin,
          angle: this.landingAngle(), impact: -Math.min(0, this.vy),
          from: this.groundSolid, to: landSolid,
        };
        this.events.push({ type: 'land', ...this.lastLand });
        if (this.lastLand.angle > d.maxLandAngle) this.crash = { cause: 'landing' };
      }
      this.airTime = 0;
      this.groundTime += dt;
      this.airRotation = 0;
      this.airMax = 0;
      this.airMin = 0;
      this.groundSolid = landSolid;
    } else {
      const was = this.airborne;
      this.airTime += dt;
      this.groundTime = 0;
      this.airRotation += this.w * dt;
      if (this.airRotation > this.airMax) this.airMax = this.airRotation;
      if (this.airRotation < this.airMin) this.airMin = this.airRotation;
      if (!was && this.airborne) this.events.push({ type: 'takeoff' });
    }
    this.grounded = anyContact;

    // ---- Détection de crash
    if (!this.crash) {
      if (this.bodyHit === 'head') this.crash = { cause: 'head' };
      else if (this.bodyImpact > d.crashImpact) this.crash = { cause: 'impact' };
    }
  }

  /**
   * Angle (rad) entre "le haut" de la moto et la normale du sol sous les roues.
   * 0 = parfaitement à plat sur la pente.
   */
  landingAngle() {
    let nx = 0;
    let ny = 0;
    for (const wh of this.wheels) if (wh.contact) { nx += wh.nx; ny += wh.ny; }
    const ux = -Math.sin(this.a);
    const uy = Math.cos(this.a);
    const len = Math.hypot(nx, ny) || 1;
    return Math.acos(clamp((ux * nx + uy * ny) / len, -1, 1));
  }

  /**
   * Repousse un point local (cercle de rayon r) hors de la matière au-delà de `allow`,
   * et annule la vitesse d'enfoncement par une impulsion (avec frottement mu).
   * Renvoie la pénétration brute.
   */
  resolvePoint(world, lx, ly, r, allow, mu) {
    const [rx, ry] = this.rot(lx, ly);
    if (!world.penetration(this.x + rx, this.y + ry, r, tmp)) return 0;
    const pen = tmp.pen;
    const nx = tmp.nx;
    const ny = tmp.ny;
    if (pen > allow) {
      const push = pen - allow;
      this.x += nx * push;
      this.y += ny * push;
    }
    const m = this.def.mass;
    const I = this.def.inertia;
    const vpx = this.vx - this.w * ry;
    const vpy = this.vy + this.w * rx;
    const vn = vpx * nx + vpy * ny;
    this.lastVn = vn;
    if (pen > allow && vn < 0) {
      const rn = rx * ny - ry * nx;
      const jn = -vn / (1 / m + (rn * rn) / I);
      this.applyImpulse(rx, ry, nx * jn, ny * jn);
      if (mu > 0) {
        const tx = ny;
        const ty = -nx;
        const vt = (this.vx - this.w * ry) * tx + (this.vy + this.w * rx) * ty;
        const rt = rx * ty - ry * tx;
        let jt = -vt / (1 / m + (rt * rt) / I);
        jt = clamp(jt, -mu * jn, mu * jn);
        this.applyImpulse(rx, ry, tx * jt, ty * jt);
      }
    }
    return pen;
  }

  applyImpulse(rx, ry, jx, jy) {
    const m = this.def.mass;
    const I = this.def.inertia;
    this.vx += jx / m;
    this.vy += jy / m;
    this.w += (rx * jy - ry * jx) / I;
  }
}
