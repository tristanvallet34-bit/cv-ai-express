/* Neon Moto — physique : moto (corps rigide à 2 roues) + pilote désarticulé */
(function (NM) {
  'use strict';
  const P = NM.PHYS = {
    G: 1500, WR: 15, AX: 28, AY: 14, I: 950,
    ACC: 1250, VMAX: 900, ROLL: 90, SPIN_ACC: 30, SPIN_MAX: 8.2, WHEELIE: 4.2, E: 0.04,
    STEP: 1 / 240,
  };
  // capteurs de chute (coordonnées "moto" : x vers l'avant, y vers le bas) : tête, épaules
  const SENSORS = [[7, -50, 9], [-4, -33, 8]];
  NM.SENSORS = SENSORS;
  const tmp = { x: 0, y: 0 };

  class Bike {
    constructor(track, stats) {
      this.track = track;
      this.stats = stats || { speed: 1, accel: 1, spin: 1 };
      this.c = { nx: 0, ny: 0, pen: 0, seg: null };
      this.rn = { x: 0, y: -1 }; this.fn = { x: 0, y: -1 };
      this.reset(0, -31, 0, 0, 0, 1);
    }
    reset(x, y, a, vx, vy, gdir) {
      this.x = x; this.y = y; this.a = a; this.vx = vx; this.vy = vy; this.av = 0;
      this.gdir = gdir || 1; this.gmul = 1;
      this.rear = false; this.front = false; this.rearSeg = null; this.frontSeg = null;
      this.spinR = 0; this.spinF = 0; this.suspR = 0; this.suspF = 0;
      this.boost = 0; this.hold = false; this.impact = 0; this.airT = 0;
      this.loops = []; this.events = [];
    }
    get grounded() { return this.rear || this.front; }
    get speed() { return Math.hypot(this.vx, this.vy); }
    toWorld(bx, by, out) {
      const c = Math.cos(this.a), s = Math.sin(this.a);
      by *= this.gdir;
      out.x = this.x + bx * c - by * s;
      out.y = this.y + bx * s + by * c;
      return out;
    }
    forwardTangent(n) {
      let tx = -n.y, ty = n.x;
      if (tx * Math.cos(this.a) + ty * Math.sin(this.a) < 0) { tx = -tx; ty = -ty; }
      return [tx, ty];
    }

    /* un pas de simulation ; renvoie 'crash' si le pilote touche */
    step(h, hold) {
      const st = this.stats;
      this.hold = hold;
      this.vy += P.G * this.gdir * this.gmul * h;
      const grounded = this.rear || this.front;
      if (grounded) {
        this.airT = 0;
        const n = this.rear ? this.rn : this.fn;
        const [tx, ty] = this.forwardTangent(n);
        const vt = this.vx * tx + this.vy * ty;
        const vmax = P.VMAX * st.speed + (this.boost > 0 ? 260 : 0);
        if (hold && this.rear) {
          if (vt < vmax) {
            const acc = P.ACC * st.accel * (vt < 150 ? 1.5 : 1);
            this.vx += tx * acc * h; this.vy += ty * acc * h;
          }
          this.av -= (P.WHEELIE + 58 * Math.max(0, 1 - vt / 420)) * this.gdir * h;
        } else if (!hold) {
          const d = Math.min(Math.abs(vt), P.ROLL * h) * Math.sign(vt);
          this.vx -= tx * d; this.vy -= ty * d;
        }
        if (this.boost > 0 && vt < vmax) { this.vx += tx * 2600 * h; this.vy += ty * 2600 * h; }
        if (vt > vmax + 40) { // freine doucement au-delà de la vitesse max (après un boost)
          const d = (vt - vmax) * 1.5 * h;
          this.vx -= tx * d; this.vy -= ty * d;
        }
        // loopings : aimant vers la piste + élan garanti
        let inLoop = false;
        for (let k = 0; k < 2; k++) {
          const seg = k ? this.frontSeg : this.rearSeg, nn = k ? this.fn : this.rn;
          if (seg && seg.loopId >= 0 && (k ? this.front : this.rear)) {
            inLoop = true;
            this.vx -= nn.x * P.G * 0.85 * h; this.vy -= nn.y * P.G * 0.85 * h;
          }
        }
        if (inLoop && vt < 650) { this.vx += tx * 1800 * h; this.vy += ty * 1800 * h; }
      } else {
        this.airT += h;
        if (hold) {
          const ramp = Math.min(1, this.airT / 0.2); // les petits sauts ne déclenchent pas de salto
          this.av -= P.SPIN_ACC * st.spin * ramp * ramp * this.gdir * h;
          const m = P.SPIN_MAX * st.spin;
          if (this.av * this.gdir < -m) this.av = -m * this.gdir;
        } else {
          this.av *= Math.exp(-2.2 * h);
        }
      }
      this.vx *= 1 - 0.03 * h; this.vy *= 1 - 0.03 * h;
      this.x += this.vx * h; this.y += this.vy * h; this.a += this.av * h;
      if (this.boost > 0) this.boost -= h;

      const was = this.rear || this.front;
      const wasLoop = (this.rearSeg && this.rearSeg.loopId >= 0) || (this.frontSeg && this.frontSeg.loopId >= 0);
      this.rear = this.wheel(-P.AX, 0);
      this.front = this.wheel(P.AX, 1);
      if (was && !wasLoop && !this.rear && !this.front) this.av *= 0.45; // décollage stabilisé
      if (this.rear || this.front) this.av *= Math.exp(-1.2 * h);

      // rotation visuelle des roues
      const fx = Math.cos(this.a), fy = Math.sin(this.a);
      const vf = (this.vx * fx + this.vy * fy) / P.WR;
      this.spinR += (this.rear || this.hold ? vf + (this.hold && !this.rear ? 25 : 0) : vf * 0.98) * h;
      this.spinF += vf * h;
      this.suspR *= Math.exp(-7 * h); this.suspF *= Math.exp(-7 * h);

      for (let i = 0; i < SENSORS.length; i++) {
        const s = SENSORS[i];
        this.toWorld(s[0], s[1], tmp);
        if (this.track.contact(tmp.x, tmp.y, s[2], this.loops, this.c)) return 'crash';
      }
      return null;
    }

    wheel(bx, idx) {
      this.toWorld(bx, P.AY, tmp);
      const c = this.track.contact(tmp.x, tmp.y, P.WR, this.loops, this.c);
      if (!c) { if (idx) this.frontSeg = null; else this.rearSeg = null; return false; }
      const nx = c.nx, ny = c.ny, seg = c.seg;
      if (seg.loopId >= 0) {
        const s = this.loops[seg.loopId] | 0;
        if (s === 0 && seg.th > 0.7 * Math.PI) this.loops[seg.loopId] = 1;
        else if (s === 1 && seg.th > 1.3 * Math.PI) { this.loops[seg.loopId] = 2; this.events.push({ type: 'loop' }); }
      }
      const corr = c.pen * 0.55;
      this.x += nx * corr; this.y += ny * corr;
      const rx = tmp.x - nx * P.WR - this.x, ry = tmp.y - ny * P.WR - this.y;
      const vpx = this.vx - this.av * ry, vpy = this.vy + this.av * rx;
      const vn = vpx * nx + vpy * ny;
      if (vn < 0) {
        const rn = rx * ny - ry * nx;
        const k = 1 + (rn * rn) / P.I;
        const j = (-(1 + P.E) * vn) / k;
        this.vx += j * nx; this.vy += j * ny; this.av += (rn * j) / P.I;
        if (-vn > this.impact) this.impact = -vn;
        const sv = Math.min(1, -vn / 700);
        if (idx) this.suspF = Math.max(this.suspF, sv); else this.suspR = Math.max(this.suspR, sv);
      }
      if (idx) { this.fn.x = nx; this.fn.y = ny; this.frontSeg = seg; }
      else { this.rn.x = nx; this.rn.y = ny; this.rearSeg = seg; }
      return true;
    }
  }

  /* ---------------- Pilote désarticulé (Verlet) ---------------- */
  // ordre : 0 tête, 1 cou, 2 bassin, 3 genou, 4 pied, 5 coude, 6 main
  NM.RIDER_POSE = [[8, -50], [0, -38], [-12, -20], [6, -12], [2, 3], [10, -28], [20, -27]];
  const STICKS = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6]];

  class Ragdoll {
    constructor(track, bike, pose) {
      this.track = track; this.gdir = bike.gdir; this.loops = bike.loops.slice();
      this.c = { nx: 0, ny: 0, pen: 0, seg: null };
      const h = P.STEP;
      this.p = pose.map((q) => {
        bike.toWorld(q[0], q[1], tmp);
        const rx = tmp.x - bike.x, ry = tmp.y - bike.y;
        const vx = bike.vx - bike.av * ry, vy = bike.vy + bike.av * rx;
        return { x: tmp.x, y: tmp.y, px: tmp.x - vx * h, py: tmp.y - vy * h };
      });
      this.s = STICKS.map(([a, b]) => [a, b, Math.hypot(this.p[a].x - this.p[b].x, this.p[a].y - this.p[b].y)]);
      this.rest = 0;
    }
    step(h) {
      const g = P.G * this.gdir * h * h;
      for (const q of this.p) {
        const vx = (q.x - q.px) * 0.998, vy = (q.y - q.py) * 0.998;
        q.px = q.x; q.py = q.y;
        q.x += vx; q.y += vy + g;
      }
      for (let it = 0; it < 3; it++) {
        for (const [a, b, L] of this.s) {
          const A = this.p[a], B = this.p[b];
          const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6;
          const k = ((d - L) / d) * 0.5;
          A.x += dx * k; A.y += dy * k; B.x -= dx * k; B.y -= dy * k;
        }
        for (let i = 0; i < this.p.length; i++) {
          const q = this.p[i];
          const c = this.track.contact(q.x, q.y, i === 0 ? 7 : 5, this.loops, this.c);
          if (c) {
            q.x += c.nx * c.pen; q.y += c.ny * c.pen;
            let vx = q.x - q.px, vy = q.y - q.py;
            const vn = vx * c.nx + vy * c.ny;
            const tx = vx - vn * c.nx, ty = vy - vn * c.ny;
            const bounce = vn < 0 ? -vn * 0.25 : vn;
            vx = tx * 0.86 + c.nx * bounce; vy = ty * 0.86 + c.ny * bounce;
            q.px = q.x - vx; q.py = q.y - vy;
          }
        }
      }
    }
  }

  /* Pilote automatique : accélère au sol, aligne la moto sur la pente en l'air */
  NM.botInput = function (b, track, flips) {
    if (b.grounded) {
      if (b.rear && !b.front) {
        const s = track.surface(b.x, b.y, b.gdir);
        if (s && NM.angNorm(b.a - s.angle) * b.gdir < -0.45) return false; // évite de cabrer
      }
      return true;
    }
    if (flips && b.botFlip) return true;
    const s = track.surface(b.x + b.vx * 0.3, b.y, b.gdir);
    const target = s ? s.angle : Math.atan2(b.vy, Math.abs(b.vx) + 1) * 0.4;
    const err = NM.angNorm(b.a - target) * b.gdir;
    return err > 0.06 + b.av * b.gdir * -0.08;
  };

  NM.Bike = Bike;
  NM.Ragdoll = Ragdoll;
})(globalThis.NM = globalThis.NM || {});
