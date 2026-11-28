/**
 * EffectManager — particules, fragments et ondes de choc (coordonnées monde).
 * Les objets sont recyclés dans des pools pour éviter les allocations pendant le jeu.
 */
import { TAU, clamp } from './util.js';
import { PHYS } from './config.js';

const tmp = { pen: 0, nx: 0, ny: 1 };

export class Effects {
  constructor() {
    this.parts = [];
    this.frags = [];
    this.rings = [];
    this.pool = [];
    this.maxParts = 500;
    this.intensity = 1; // réglable (étape 10 : qualité / économie d'énergie)
  }

  clear() {
    this.pool.push(...this.parts);
    this.parts.length = 0;
    this.frags.length = 0;
    this.rings.length = 0;
  }

  spark(x, y, vx, vy, life, size, color, drag = 1.5, grav = 0.4) {
    if (this.parts.length >= this.maxParts * this.intensity) return;
    const p = this.pool.pop() || {};
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.max = life; p.size = size;
    p.color = color === 'rainbow' ? `hsl(${(Math.random() * 360) | 0},100%,62%)` : color;
    p.square = false;
    p.drag = drag; p.grav = grav;
    this.parts.push(p);
  }

  /** Gerbe d'étincelles dans un cône autour de la direction (dx,dy). */
  burst(x, y, n, speed, color, dx = 0, dy = 1, spread = Math.PI, life = 0.6) {
    const base = Math.atan2(dy, dx);
    const count = Math.round(n * this.intensity);
    for (let i = 0; i < count; i++) {
      const a = base + (Math.random() - 0.5) * spread * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.spark(x, y, Math.cos(a) * v, Math.sin(a) * v, life * (0.5 + Math.random() * 0.5), 0.05 + Math.random() * 0.07, color);
    }
  }

  ring(x, y, color, maxR = 4, life = 0.5) {
    this.rings.push({ x, y, color, maxR, life, max: life });
  }

  /**
   * Désassemble la moto : chaque pièce devient un fragment indépendant qui hérite
   * de la vitesse de la moto, part dans une direction aléatoire et rebondit sur la piste.
   */
  explodeBike(bike, look) {
    const d = look || bike.def;
    const style = (look && look.crash) || 'shatter';
    const c = Math.cos(bike.a);
    const s = Math.sin(bike.a);
    const toWorld = (lx, ly) => [bike.x + lx * c - ly * s, bike.y + lx * s + ly * c];
    const pieces = [
      ...chassisSegments(d.shape).map((seg) => ({ type: 'line', seg, color: d.color })),
      { type: 'line', seg: [-0.55, 0.26, 0.5, 0.36], color: d.accent },
      { type: 'line', seg: [-0.32, 0.5, -0.02, 0.86], color: '#e8ecff' },
      { type: 'line', seg: [-0.02, 0.84, 0.5, 0.62], color: '#e8ecff' },
      { type: 'line', seg: [-0.32, 0.5, 0.05, 0.3], color: '#e8ecff' },
      { type: 'circle', cx: -0.1, cy: 1.0, r: 0.2, color: d.color },
      ...bike.wheels.map((w) => ({ type: 'circle', cx: w.lx, cy: w.ly, r: d.wheelR, color: d.color, wheel: true })),
    ];
    for (const p of pieces) {
      let cx;
      let cy;
      let shape;
      if (p.type === 'line') {
        const [x0, y0, x1, y1] = p.seg;
        cx = (x0 + x1) / 2; cy = (y0 + y1) / 2;
        shape = { type: 'line', hx: (x1 - x0) / 2, hy: (y1 - y0) / 2 };
      } else {
        cx = p.cx; cy = p.cy;
        shape = { type: 'circle', r: p.r };
      }
      const [wx, wy] = toWorld(cx, cy);
      const out = Math.atan2(wy - bike.y, wx - bike.x) + (Math.random() - 0.5) * 1.2;
      const kick = 4 + Math.random() * 6;
      this.frags.push({
        x: wx, y: wy,
        vx: bike.vx * 0.55 + Math.cos(out) * kick,
        vy: Math.max(bike.vy * 0.4, 0) + Math.abs(Math.sin(out)) * kick + 3,
        a: bike.a, w: (Math.random() - 0.5) * 18,
        shape, color: p.color,
        r: shape.type === 'circle' ? shape.r : Math.hypot(shape.hx, shape.hy) * 0.5,
        life: 1.6 + Math.random() * 0.8, max: 2.4, glitch: style === 'glitch',
      });
    }
    const cx = bike.x;
    const cy = bike.y + 0.3;
    if (style === 'pixel') {
      // La moto se désagrège en pixels carrés
      for (let i = 0; i < 90 * this.intensity; i++) {
        const a = Math.random() * TAU;
        const v = 3 + Math.random() * 10;
        this.spark(cx + (Math.random() - 0.5) * 2, cy + (Math.random() - 0.3), Math.cos(a) * v + bike.vx * 0.3, Math.sin(a) * v + 3, 0.6 + Math.random() * 0.8, 0.1 + Math.random() * 0.12, i % 3 ? d.color : d.accent, 1, 0.8);
        this.parts[this.parts.length - 1].square = true;
      }
      this.frags.length = Math.min(this.frags.length, 4);
    } else {
      this.burst(cx, cy, 70, 14, d.color, 0, 1, Math.PI, 0.9);
      this.burst(cx, cy, 40, 10, d.accent, 0, 1, Math.PI, 0.8);
    }
    this.burst(cx, cy, 25, 18, '#ffffff', 0, 1, Math.PI, 0.5);
    this.ring(cx, cy, d.color, 6, 0.55);
    this.ring(cx, cy, d.accent, 3.5, 0.4);
    if (style === 'supernova') {
      this.ring(cx, cy, '#ffffff', 11, 0.9);
      this.ring(cx, cy, d.accent, 8, 0.7);
      this.burst(cx, cy, 80, 26, '#ffd166', 0, 1, Math.PI, 1.1);
    }
  }

  update(dt, world) {
    const g = PHYS.gravity;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.pool.push(p);
        this.parts[i] = this.parts[this.parts.length - 1];
        this.parts.pop();
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k - g * p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.frags.length - 1; i >= 0; i--) {
      const f = this.frags[i];
      f.life -= dt;
      if (f.life <= 0) { this.frags.splice(i, 1); continue; }
      f.vy -= g * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.a += f.w * dt;
      // Rebond sur la piste avec perte d'énergie
      if (world && world.penetration(f.x, f.y, f.r, tmp)) {
        f.x += tmp.nx * tmp.pen;
        f.y += tmp.ny * tmp.pen;
        const vn = f.vx * tmp.nx + f.vy * tmp.ny;
        if (vn < 0) {
          f.vx -= 1.45 * vn * tmp.nx;
          f.vy -= 1.45 * vn * tmp.ny;
          f.vx *= 0.8;
          f.w *= 0.7;
        }
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
  }

  /** Dessin dans le repère monde (la matrice de caméra est déjà appliquée). */
  draw(ctx, ppm) {
    const px = 1 / ppm;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const r of this.rings) {
      const t = 1 - r.life / r.max;
      const ease = 1 - (1 - t) * (1 - t);
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = (10 * (1 - t) + 1) * px;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 0.2 + ease * r.maxR, 0, TAU);
      ctx.stroke();
    }
    for (const p of this.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      if (p.square) {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        continue;
      }
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
      ctx.stroke();
    }
    for (const f of this.frags) {
      const a = clamp(f.life / 0.8, 0, 1);
      ctx.globalAlpha = a;
      ctx.strokeStyle = f.glitch && Math.random() < 0.3 ? (Math.random() < 0.5 ? '#ff00e6' : '#00ffe1') : f.color;
      ctx.lineWidth = 2.6 * px;
      ctx.beginPath();
      if (f.shape.type === 'line') {
        const c = Math.cos(f.a);
        const s = Math.sin(f.a);
        const hx = f.shape.hx * c - f.shape.hy * s;
        const hy = f.shape.hx * s + f.shape.hy * c;
        ctx.moveTo(f.x - hx, f.y - hy);
        ctx.lineTo(f.x + hx, f.y + hy);
      } else {
        ctx.arc(f.x, f.y, f.shape.r, f.a, f.a + TAU * 0.8);
      }
      ctx.stroke();
      ctx.globalAlpha = a * 0.25;
      ctx.lineWidth = 9 * px;
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Contour du châssis (mêmes sommets que le rendu) découpé en segments. */
function chassisSegments(shape) {
  const pts = shape || [[-0.95, 0.32], [-0.35, 0.42], [0.05, 0.58], [0.6, 0.62], [0.92, 0.38], [0.45, 0.1], [-0.15, -0.02], [-0.6, 0.12]];
  const segs = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    segs.push([a[0], a[1], b[0], b[1]]);
  }
  return segs;
}
