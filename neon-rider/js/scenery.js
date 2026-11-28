/**
 * Décors de fond et particules d'ambiance propres à chaque environnement.
 * Tout est dessiné en coordonnées écran, avec une parallaxe dépendant de la caméra.
 * Pendant une transition de zone, l'ancien et le nouveau décor se fondent (alpha).
 */
import { TAU } from './util.js';

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function buildSkyline(seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const blocks = [];
  let x = 0;
  while (x < 1600) {
    const w = 30 + rnd() * 70;
    blocks.push({ x, w, h: 0.25 + rnd() * 0.75, r: rnd() });
    x += w + rnd() * 18;
  }
  return { width: x, blocks };
}

const SKY = buildSkyline(7);

const cache = new Map();
let cacheable = false; // vrai hors des fondus de zone (couleurs stables)

/**
 * Silhouette d'immeubles (ou d'usines) qui défile.
 * Optimisation mobile : hors transition, la bande est dessinée une seule fois dans un canvas
 * hors écran puis recopiée (2 drawImage au lieu de ~150 rectangles par image).
 */
function skyline(ctx, W, cam, par, base, maxH, fill, edge, style) {
  const span = SKY.width;
  const scroll = (cam.x * par * 22) % span;
  if (cacheable && typeof document !== 'undefined') {
    const k = ctx.getTransform().a || 1;
    const top = Math.floor(base - maxH * 1.4);
    const key = `${fill}|${edge}|${style}|${Math.round(maxH)}|${Math.round(base - top)}|${k}`;
    let img = cache.get(key);
    if (!img) {
      if (cache.size > 16) cache.clear();
      img = document.createElement('canvas');
      img.width = Math.ceil(span * k);
      img.height = Math.ceil((base - top + 2) * k);
      const c = img.getContext('2d');
      c.setTransform(k, 0, 0, k, 0, -top * k);
      drawBlocks(c, 0, base, maxH, fill, edge, style, span, span);
      cache.set(key, img);
    }
    ctx.fillStyle = fill;
    ctx.fillRect(0, base, W, Math.max(0, ctx.canvas.height / k - base));
    for (let rep = -1; rep < Math.ceil(W / span) + 1; rep++) {
      const ox = rep * span - scroll;
      if (ox > W || ox + span < 0) continue;
      ctx.drawImage(img, ox, top, span, img.height / k);
    }
    return;
  }
  for (let rep = -1; rep < Math.ceil(W / span) + 1; rep++) drawBlocks(ctx, rep * span - scroll, base, maxH, fill, edge, style, W, span);
}

function drawBlocks(ctx, ox, base, maxH, fill, edge, style, W) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  for (const b of SKY.blocks) {
    const x = ox + b.x;
    if (x > W || x + b.w < 0) continue;
    const h = b.h * maxH;
    ctx.fillRect(x, base - h, b.w, h + 400);
    ctx.strokeRect(x + 0.5, base - h + 0.5, b.w - 1, h);
    if (style === 'factory' && b.r > 0.55) {
      const cx = x + b.w * 0.7;
      ctx.fillRect(cx, base - h - maxH * 0.35, 8, maxH * 0.35);
      ctx.strokeRect(cx + 0.5, base - h - maxH * 0.35 + 0.5, 7, maxH * 0.35);
    }
  }
}

function sun(ctx, W, H, th, time, scale = 1, y = 0.62) {
  const sunX = W * 0.72;
  const sunY = H * y;
  const sunR = H * (0.22 + 0.006 * Math.sin(time * 1.3)) * scale;
  const sg = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sg.addColorStop(0, `rgba(${th.sun[0]},0.6)`);
  sg.addColorStop(1, `rgba(${th.sun[1]},0.15)`);
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, TAU);
  ctx.fill();
  ctx.fillStyle = `rgb(${th.sky[1]})`;
  const scroll = (time * 0.08) % 0.16;
  for (let i = 0; i < 7; i++) {
    const k = 0.02 + i * 0.16 + scroll;
    const yy = sunY + sunR * k;
    if (yy > sunY + sunR) continue;
    ctx.fillRect(sunX - sunR, yy, sunR * 2, 1 + k * 10);
  }
}

/** Dessine le décor `kind` avec l'opacité `alpha`. */
export function drawDeco(ctx, kind, alpha, W, H, cam, th, time) {
  if (alpha <= 0.01) return;
  cacheable = !(th.blend > 0);
  ctx.save();
  ctx.globalAlpha = alpha;
  switch (kind) {
    case 'city':
      sun(ctx, W, H, th, time);
      skyline(ctx, W, cam, 0.08, H * 0.78, H * 0.36, `rgba(${th.far},0.9)`, `rgba(${th.farEdge},0.35)`);
      skyline(ctx, W, cam, 0.18, H * 0.9, H * 0.3, `rgba(${th.near},0.95)`, `rgba(${th.nearEdge},0.35)`);
      break;
    case 'factory': {
      sun(ctx, W, H, th, time, 1.15, 0.58);
      skyline(ctx, W, cam, 0.08, H * 0.8, H * 0.32, `rgba(${th.far},0.92)`, `rgba(${th.farEdge},0.3)`, 'factory');
      // Engrenages qui tournent au second plan
      ctx.strokeStyle = `rgba(${th.farEdge},0.4)`;
      ctx.lineWidth = 2;
      const off = (cam.x * 0.25 * 22) % 260;
      for (let i = -1; i < W / 260 + 1; i++) {
        const gx = i * 260 - off + 90;
        const gy = H * 0.62 + (i % 2) * 30;
        gear(ctx, gx, gy, 34 + (i % 3) * 8, time * (i % 2 ? 0.8 : -0.8));
      }
      skyline(ctx, W, cam, 0.18, H * 0.92, H * 0.24, `rgba(${th.near},0.96)`, `rgba(${th.nearEdge},0.35)`, 'factory');
      break;
    }
    case 'tunnel': {
      // Cadres en perspective qui viennent vers le joueur
      const vx = W * 0.62;
      const vy = H * 0.48;
      const phase = (cam.x * 0.06) % 1;
      ctx.lineWidth = 1.5;
      for (let k = 9; k >= 0; k--) {
        const z = k + 1 - phase;
        const s = 1 / (z * 0.32);
        const w = W * 0.55 * s;
        const hh = H * 0.45 * s;
        ctx.strokeStyle = `rgba(${th.farEdge},${Math.min(0.55, 0.9 / z)})`;
        ctx.beginPath();
        const c = 0.25;
        ctx.moveTo(vx - w * (1 - c), vy - hh);
        ctx.lineTo(vx + w * (1 - c), vy - hh);
        ctx.lineTo(vx + w, vy - hh * (1 - 2 * c));
        ctx.lineTo(vx + w, vy + hh * (1 - 2 * c));
        ctx.lineTo(vx + w * (1 - c), vy + hh);
        ctx.lineTo(vx - w * (1 - c), vy + hh);
        ctx.lineTo(vx - w, vy + hh * (1 - 2 * c));
        ctx.lineTo(vx - w, vy - hh * (1 - 2 * c));
        ctx.closePath();
        ctx.stroke();
      }
      skyline(ctx, W, cam, 0.18, H * 0.95, H * 0.2, `rgba(${th.near},0.95)`, `rgba(${th.nearEdge},0.35)`);
      break;
    }
    case 'space': {
      // Planète annelée + plateformes lointaines en suspension
      const px = W * 0.76 - ((cam.x * 0.3) % (W * 2)) * 0.02;
      const py = H * 0.3;
      const pr = H * 0.15;
      const g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
      g.addColorStop(0, `rgba(${th.sun[0]},0.8)`);
      g.addColorStop(1, `rgba(${th.sun[1]},0.25)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(${th.farEdge},0.6)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.8, pr * 0.35, -0.25, 0, TAU);
      ctx.stroke();
      const off = (cam.x * 0.1 * 22) % 300;
      ctx.fillStyle = `rgba(${th.far},0.9)`;
      ctx.strokeStyle = `rgba(${th.farEdge},0.45)`;
      for (let i = -1; i < W / 300 + 2; i++) {
        const x = i * 300 - off + hash(i) * 80;
        const y = H * (0.5 + 0.25 * hash(i + 3)) + Math.sin(time * 0.7 + i) * 6;
        ctx.fillRect(x, y, 90 + hash(i + 5) * 60, 8);
        ctx.strokeRect(x + 0.5, y + 0.5, 90 + hash(i + 5) * 60, 8);
      }
      break;
    }
    case 'crystal': {
      sun(ctx, W, H, th, time, 0.7, 0.4);
      crystals(ctx, W, H, cam, 0.08, H * 0.82, H * 0.45, `rgba(${th.far},0.9)`, `rgba(${th.farEdge},0.5)`, 1);
      crystals(ctx, W, H, cam, 0.2, H * 0.95, H * 0.35, `rgba(${th.near},0.95)`, `rgba(${th.nearEdge},0.55)`, 2);
      break;
    }
    case 'void': {
      // Presque rien : un horizon et quelques colonnes de lumière qui respirent
      ctx.strokeStyle = `rgba(${th.farEdge},0.35)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.7);
      ctx.lineTo(W, H * 0.7);
      ctx.stroke();
      const off = (cam.x * 0.12 * 22) % 220;
      for (let i = -1; i < W / 220 + 1; i++) {
        const x = i * 220 - off + 60;
        const a = 0.08 + 0.08 * Math.sin(time * 1.2 + i * 1.7);
        const g = ctx.createLinearGradient(0, 0, 0, H * 0.7);
        g.addColorStop(0, `rgba(${th.farEdge},0)`);
        g.addColorStop(1, `rgba(${th.farEdge},${a})`);
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 3, H * 0.7);
      }
      break;
    }
    case 'sunset': {
      sun(ctx, W, H, th, time, 1.35, 0.68);
      mountains(ctx, W, H, cam, 0.06, H * 0.8, H * 0.3, `rgba(${th.far},0.92)`, `rgba(${th.farEdge},0.7)`, 11);
      mountains(ctx, W, H, cam, 0.16, H * 0.93, H * 0.22, `rgba(${th.near},0.96)`, `rgba(${th.nearEdge},0.6)`, 23);
      break;
    }
    case 'holo': {
      // Globe holographique en fil de fer
      const gx = W * 0.7;
      const gy = H * 0.38;
      const gr = H * 0.2;
      ctx.strokeStyle = `rgba(${th.farEdge},0.4)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = time * 0.4 + (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.ellipse(gx, gy, Math.abs(Math.cos(a)) * gr, gr, 0, 0, TAU);
        ctx.stroke();
      }
      for (let i = 1; i < 4; i++) {
        const yy = gy - gr + (i * gr * 2) / 4;
        const rr = Math.sqrt(Math.max(0, gr * gr - (yy - gy) * (yy - gy)));
        ctx.beginPath();
        ctx.ellipse(gx, yy, rr, rr * 0.18, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = alpha * 0.7;
      skyline(ctx, W, cam, 0.16, H * 0.92, H * 0.3, `rgba(${th.near},0.5)`, `rgba(${th.nearEdge},0.5)`);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function gear(ctx, x, y, r, a) {
  ctx.beginPath();
  const teeth = 10;
  for (let i = 0; i <= teeth * 2; i++) {
    const ang = a + (i * Math.PI) / teeth;
    const rr = i % 2 ? r : r * 0.8;
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, TAU);
  ctx.stroke();
}

function crystals(ctx, W, H, cam, par, base, maxH, fill, edge, seed) {
  const cell = 70;
  const scroll = cam.x * par * 22;
  const first = Math.floor(scroll / cell) - 1;
  ctx.fillStyle = fill;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.2;
  for (let c = first; c < first + W / cell + 3; c++) {
    const x = c * cell - scroll;
    const h = maxH * (0.3 + 0.7 * hash(c * 3 + seed));
    const w = cell * (0.5 + 0.6 * hash(c + seed * 7));
    const lean = (hash(c + 11 * seed) - 0.5) * w * 0.6;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, base);
    ctx.lineTo(x + lean, base - h);
    ctx.lineTo(x + w / 2, base);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + lean, base - h);
    ctx.lineTo(x + lean * 0.3, base);
    ctx.stroke();
  }
}

function mountains(ctx, W, H, cam, par, base, maxH, fill, edge, seed) {
  const cell = 90;
  const scroll = cam.x * par * 22;
  const first = Math.floor(scroll / cell) - 1;
  ctx.beginPath();
  ctx.moveTo(-10, H);
  for (let c = first; c < first + W / cell + 3; c++) {
    const x = c * cell - scroll;
    ctx.lineTo(x, base - maxH * (0.2 + 0.8 * hash(c * 7 + seed)));
  }
  ctx.lineTo(W + 10, H);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// ---------------------------------------------------------------- ambiance

/**
 * Particules d'ambiance (pluie, données, étoiles, étincelles, éclats, poussière, braises).
 * À chaque réapparition, une particule prend le type de l'environnement courant ou suivant
 * selon l'avancée du fondu : le changement d'ambiance est progressif.
 */
export class Ambient {
  constructor() {
    this.parts = [];
    this.count = 46;
  }

  spawn(p, kind, W, H, anywhere) {
    p.kind = kind;
    p.x = Math.random() * W;
    p.y = anywhere ? Math.random() * H : -10;
    p.s = Math.random();
    p.a = Math.random() * TAU;
    p.life = 0;
    if (kind === 'sparks' || kind === 'embers') p.y = anywhere ? Math.random() * H : H + 10;
    if (kind === 'stars' || kind === 'dust') p.y = Math.random() * H;
  }

  update(dt, theme, W, H, speed, intensity) {
    const n = Math.round(this.count * intensity);
    while (this.parts.length < n) {
      const p = {};
      this.spawn(p, this.pick(theme), W, H, true);
      this.parts.push(p);
    }
    this.parts.length = Math.min(this.parts.length, n);
    const drift = speed * 6;
    for (const p of this.parts) {
      p.life += dt;
      switch (p.kind) {
        case 'rain': p.x -= (drift + 120) * dt; p.y += (500 + p.s * 300) * dt; break;
        case 'bits': p.x -= drift * 0.4 * dt; p.y += (30 + p.s * 40) * dt; break;
        case 'stars': p.x -= drift * 0.05 * dt; break;
        case 'sparks': p.x -= (drift * 0.6 + 20) * dt; p.y -= (90 + p.s * 120) * dt; break;
        case 'shards': p.x -= drift * 0.3 * dt; p.y += (25 + p.s * 30) * dt; p.a += dt * (p.s - 0.5) * 4; break;
        case 'dust': p.x -= drift * 0.15 * dt; p.y += Math.sin(p.life + p.s * 10) * 8 * dt; break;
        case 'embers': p.x -= drift * 0.3 * dt; p.y -= (25 + p.s * 30) * dt; p.x += Math.sin(p.life * 2 + p.s * 9) * 15 * dt; break;
        default: break;
      }
      const foreign = theme && theme.a && p.kind !== theme.a.ambient && p.kind !== theme.b.ambient;
      if (foreign && Math.random() < dt * 1.5) { this.spawn(p, this.pick(theme), W, H, true); continue; }
      if (p.y > H + 20 || p.y < -30 || p.x < -30 || p.x > W + 30) {
        this.spawn(p, this.pick(theme), W, H, false);
        if (p.x < 0 || p.kind === 'stars' || p.kind === 'dust') p.x = W + Math.random() * 20;
        if (p.kind === 'rain' || p.kind === 'bits' || p.kind === 'shards') p.x = Math.random() * (W + 200);
      }
    }
  }

  pick(theme) {
    if (!theme || !theme.a) return 'dust';
    return Math.random() < theme.blend ? theme.b.ambient : theme.a.ambient;
  }

  draw(ctx, theme, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const col = theme.track;
    for (const p of this.parts) {
      switch (p.kind) {
        case 'rain':
          ctx.strokeStyle = `rgba(${col},${0.12 + p.s * 0.15})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 6, p.y - 22);
          ctx.stroke();
          break;
        case 'bits':
          ctx.fillStyle = `rgba(${col},${(0.15 + 0.35 * p.s) * (Math.sin(time * 6 + p.s * 20) > -0.3 ? 1 : 0.2)})`;
          ctx.fillRect(p.x, p.y, 3 + p.s * 3, 3 + p.s * 3);
          break;
        case 'stars':
          ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.6 * (0.5 + 0.5 * Math.sin(time * 2 + p.s * 30))})`;
          ctx.fillRect(p.x, p.y, 1.5 + p.s * 1.5, 1.5 + p.s * 1.5);
          break;
        case 'sparks':
          ctx.fillStyle = `rgba(255,${170 + Math.round(p.s * 60)},70,${0.4 + 0.5 * p.s})`;
          ctx.fillRect(p.x, p.y, 2, 4);
          break;
        case 'shards':
          ctx.strokeStyle = `rgba(${col},${0.25 + 0.3 * p.s})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 0; i <= 3; i++) {
            const a = p.a + (i * TAU) / 3;
            const r = 4 + p.s * 5;
            if (i) ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
            else ctx.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
          }
          ctx.stroke();
          break;
        case 'dust':
          ctx.fillStyle = `rgba(${col},${0.08 + 0.15 * p.s})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1 + p.s * 2, 0, TAU);
          ctx.fill();
          break;
        case 'embers':
          ctx.fillStyle = `rgba(255,${120 + Math.round(p.s * 80)},60,${0.3 + 0.4 * (0.5 + 0.5 * Math.sin(time * 5 + p.s * 9))})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.5 + p.s * 1.5, 0, TAU);
          ctx.fill();
          break;
        default: break;
      }
    }
    ctx.restore();
  }
}
