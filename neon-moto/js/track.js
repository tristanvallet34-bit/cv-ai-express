/* Neon Moto — piste : géométrie, collisions, constructeur de niveaux, générateur infini */
(function (NM) {
  'use strict';
  const CELL = 128;
  const CHUNK = 32;

  class Track {
    constructor() {
      this.polys = [];
      this.segs = [];
      this.grid = new Map();
      this.chunks = [];
      this.objects = [];   // gemmes, pics, boosts, portails, checkpoints, gravité, arrivée, textes
      this.patches = [];   // remplissages sous les loopings
      this.loops = [];     // { x }
      this.minY = 0; this.maxY = 0;
      this.endX = 0;
    }

    /* Ajoute à la grille les segments/chunks pas encore traités d'une polyligne (incrémental) */
    sync(poly, final) {
      if (!poly.reg) { poly.reg = true; poly.segDone = 0; poly.chunkDone = 0; this.polys.push(poly); }
      const P = poly.pts, sgn = poly.flip ? -1 : 1;
      for (let i = poly.segDone; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
        if (len < 0.01) continue;
        const tx = dx / len, ty = dy / len;
        const s = {
          ax: a.x, ay: a.y, bx: b.x, by: b.y, tx, ty, nx: ty * sgn, ny: -tx * sgn, len,
          loopId: a.loopId != null && b.loopId != null && a.loopId === b.loopId ? a.loopId : -1,
          th: b.th || 0, poly, minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y),
        };
        this.segs.push(s);
        const c0 = Math.floor(Math.min(a.x, b.x) / CELL), c1 = Math.floor(Math.max(a.x, b.x) / CELL);
        for (let c = c0; c <= c1; c++) {
          let l = this.grid.get(c);
          if (!l) { l = []; this.grid.set(c, l); }
          l.push(s);
        }
        if (a.y < this.minY) this.minY = a.y;
        if (a.y > this.maxY) this.maxY = a.y;
        if (b.x > this.endX) this.endX = b.x;
      }
      // normales lissées par point (pour la ligne intérieure décalée)
      for (let i = Math.max(0, poly.segDone - 1); i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        P[i].nx = (dy / l) * sgn; P[i].ny = (-dx / l) * sgn;
      }
      poly.segDone = Math.max(0, P.length - 1);
      while (P.length - 1 - poly.chunkDone >= CHUNK || (final && P.length - 1 > poly.chunkDone)) {
        const i0 = poly.chunkDone, i1 = Math.min(P.length - 1, i0 + CHUNK);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let i = i0; i <= i1; i++) {
          const p = P[i];
          if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
          if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
        }
        this.chunks.push({ poly, i0, i1, x0, x1, y0, y1, first: i0 === 0, last: final && i1 === P.length - 1 });
        poly.chunkDone = i1;
      }
      if (final) poly.closed = true;
    }

    /* Contact cercle / piste à sens unique. loops = états des loopings pour ce corps.
       Renvoie out (rempli) ou null. */
    contact(cx, cy, r, loops, out) {
      const c0 = Math.floor((cx - r) / CELL), c1 = Math.floor((cx + r) / CELL);
      let bestPen = 0, best = null;
      for (let c = c0; c <= c1; c++) {
        const list = this.grid.get(c);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          if (cy + r < s.minY || cy - r > s.maxY) continue;
          if (s.loopId >= 0) {
            const st = (loops && loops[s.loopId]) | 0;
            if (st === 0 && s.th > Math.PI) continue;
            if (st === 2 && s.th < Math.PI) continue;
          }
          const px = cx - s.ax, py = cy - s.ay;
          const t = px * s.tx + py * s.ty;
          let nx, ny, pen;
          if (t < 0 || t > s.len) {
            const ex = t < 0 ? s.ax : s.bx, ey = t < 0 ? s.ay : s.by;
            const dx = cx - ex, dy = cy - ey, d2 = dx * dx + dy * dy;
            if (d2 >= r * r) continue;
            if (dx * s.nx + dy * s.ny <= 0) continue;
            const d = Math.sqrt(d2) || 1e-6;
            nx = dx / d; ny = dy / d; pen = r - d;
          } else {
            const sd = px * s.nx + py * s.ny;
            if (sd >= r || sd < -r * 0.75) continue;
            nx = s.nx; ny = s.ny; pen = r - sd;
          }
          if (pen > bestPen) {
            bestPen = pen; best = s;
            out.nx = nx; out.ny = ny; out.pen = pen;
          }
        }
      }
      if (!best) return null;
      out.seg = best;
      return out;
    }

    /* Surface "sous" un point selon la gravité : { y, angle } (ignore les loopings) */
    surface(x, y, gdir) {
      const list = this.grid.get(Math.floor(x / CELL));
      if (!list) return null;
      let best = null, bestD = Infinity;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.loopId >= 0) continue;
        const xa = Math.min(s.ax, s.bx), xb = Math.max(s.ax, s.bx);
        if (x < xa || x > xb || xb - xa < 0.01) continue;
        if (s.ny * gdir > -0.2) continue; // doit faire face à la gravité
        const u = (x - s.ax) / (s.bx - s.ax);
        const sy = s.ay + (s.by - s.ay) * u;
        const d = (sy - y) * gdir;
        if (d < -40) continue;
        if (d < bestD) { bestD = d; best = { y: sy, angle: Math.atan2(s.ty, s.tx), dist: d }; }
      }
      return best;
    }
  }

  /* ---------------- Constructeur ---------------- */
  class Builder {
    constructor(track, x, y) {
      this.t = track; this.x = x || 0; this.y = y || 0; this.dir = 1; this.step = 10;
      this.stats = { jumps: 0, loops: 0, gems: 0, spikes: 0 };
      this.poly = null; this.pendingGems = 0;
      this.begin();
    }
    begin() { this.poly = { pts: [], flip: this.dir < 0 }; this.pt(this.x, this.y); }
    pt(x, y, loopId, th) {
      const p = { x, y };
      if (loopId != null) { p.loopId = loopId; p.th = th; p.nf = true; }
      this.poly.pts.push(p);
    }
    end() { if (this.poly) { if (this.poly.pts.length > 1) this.t.sync(this.poly, true); this.poly = null; } }
    sync() { if (this.poly && this.poly.pts.length > 1) this.t.sync(this.poly, false); }
    obj(o) { this.t.objects.push(o); return o; }

    path(L, fy) {
      const n = Math.max(1, Math.ceil(L / this.step)), x0 = this.x, y0 = this.y;
      const g = this.pendingGems; this.pendingGems = 0;
      let gi = 0;
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        this.pt(x0 + L * u, y0 + fy(u) * this.dir);
      }
      for (gi = 0; gi < g; gi++) {
        const u = 0.2 + 0.6 * (g === 1 ? 0.5 : gi / (g - 1));
        this.gem(x0 + L * u, y0 + fy(u) * this.dir - 55 * this.dir);
      }
      this.x = x0 + L; this.y = y0 + fy(1) * this.dir;
    }
    gem(x, y) { this.stats.gems++; return this.obj({ type: 'gem', x, y, taken: false }); }
    flat(L) { this.path(L, () => 0); }
    slope(L, dy) { this.path(L, (u) => (dy * (1 - Math.cos(Math.PI * u))) / 2); }
    hill(L, h) { this.path(L, (u) => (-h * (1 - Math.cos(NM.TAU * u))) / 2); }
    waves(n, L, h) { for (let i = 0; i < n; i++) this.hill(L, h); }
    ramp(L, h) { // courbe puis ligne droite : décollage stable
      const k = 0.55, m = 1 / (1 - k / 2);
      this.path(L, (u) => -h * m * (u < k ? (u * u) / (2 * k) : k / 2 + (u - k)));
    }
    land(L, dy) { this.path(L, (u) => dy * (2 * u - u * u)); }
    gap(L, dy) {
      this.end(); this.x += L; this.y += dy * this.dir; this.begin();
    }
    jump(rL, rH, gL, gDy, landL, landDy, gems) {
      this.ramp(rL, rH);
      const lx = this.x, ly = this.y;
      this.stats.jumps++;
      this.gap(gL, gDy);
      if (gems) {
        for (let i = 0; i < gems; i++) {
          const f = (i + 1) / (gems + 1);
          const peak = Math.max(70, gL * 0.32);
          this.gem(lx + gL * f, ly + gDy * this.dir * f - peak * Math.sin(Math.PI * f) * this.dir - 10 * this.dir);
        }
      }
      this.land(landL || Math.max(180, gL * 0.7), landDy == null ? 50 : landDy);
    }
    kicker(n) { // petit tremplin au-dessus d'une rangée de pics
      this.ramp(130, 42);
      this.stats.jumps++;
      this.gap(0, 42);
      this.flat(50);
      for (let i = 0; i < n; i++) { this.spikeHere(); this.flat(42); }
      this.flat(260);
    }
    spikeHere() { this.stats.spikes++; return this.obj({ type: 'spike', x: this.x, y: this.y, dir: this.dir }); }
    loop(r) {
      const cx = this.x, cy = this.y, sh = 70, id = this.t.loops.length;
      const n = Math.ceil((NM.TAU * r) / this.step);
      this.t.loops.push({ x: cx, r });
      for (let i = 1; i <= n; i++) {
        const th = (NM.TAU * i) / n;
        const x = cx + r * Math.sin(th) + (sh * th) / NM.TAU;
        const y = cy - (r - r * Math.cos(th)) * this.dir;
        if (i < n) this.pt(x, y, id, th); else this.pt(x, y);
      }
      this.t.patches.push({ x0: cx - 2, x1: cx + sh + 2, y: cy });
      this.x = cx + sh; this.y = cy; this.stats.loops++;
    }
    boost(L) {
      this.obj({ type: 'boost', x: this.x, x1: this.x + L, y: this.y, dir: this.dir });
      this.flat(L);
    }
    checkpoint() { this.obj({ type: 'cp', x: this.x, y: this.y, dir: this.dir }); }
    hint(text) { this.obj({ type: 'hint', x: this.x, y: this.y, text }); }
    finish() { this.obj({ type: 'finish', x: this.x, y: this.y, dir: this.dir }); this.t.finishX = this.x; }
    portal(dx, dy) {
      this.flat(140);
      const a = this.obj({ type: 'portal', x: this.x, y: this.y - 38 * this.dir, dir: this.dir });
      this.flat(160);
      this.end();
      this.x = a.x + dx - 120; this.y = a.y + 38 * this.dir + dy * this.dir;
      this.begin();
      const b = this.obj({ type: 'portalOut', x: this.x + 120, y: this.y - 38 * this.dir, dir: this.dir });
      a.to = b;
      this.flat(320);
    }
    gravFlip(h) { // tremplin + inversion de gravité, nouvelle piste à h au-dessus (côté "ciel")
      this.ramp(170, 70);
      this.stats.jumps++;
      const lx = this.x, ly = this.y, nd = -this.dir;
      this.obj({ type: 'grav', x: lx + 30, y: ly - (h / 2) * this.dir, g: nd, h });
      this.end();
      this.dir = nd;
      this.x = lx - 60; this.y = ly + h * nd; // nd = -ancien dir : vers l'ancien ciel
      this.begin();
      this.flat(700);
    }
    gems(n) { this.pendingGems = n; }
  }

  /* ---------------- Analyse d'une définition de niveau ----------------
     Jetons séparés par des espaces :
     F300 plat · S300,-80 pente (négatif = monte) · H400,60 bosse · V400,60 creux · W3,260,40 vagues
     R160,60 rampe · J160,60,240,40[,landL,landDy,gemmes] saut · K3 tremplin + 3 pics · O110 looping
     B300 boost · C checkpoint · P900,-100 portail · U260 / D260 inversion de gravité
     g3 gemmes sur la pièce suivante · T0 texte d'aide n°0 · E arrivée */
  NM.buildLevel = function (def) {
    const t = new Track();
    const b = new Builder(t, -400, 0);
    b.flat(700);
    const toks = def.track.trim().split(/\s+/);
    t.marks = [];
    for (const tok of toks) {
      t.marks.push({ tok, x: b.x | 0, y: b.y | 0 });
      const op = tok[0];
      const a = tok.length > 1 ? tok.slice(1).split(',').map(Number) : [];
      switch (op) {
        case 'F': b.flat(a[0]); break;
        case 'S': b.slope(a[0], a[1]); break;
        case 'H': b.hill(a[0], a[1]); break;
        case 'V': b.hill(a[0], -a[1]); break;
        case 'W': b.waves(a[0], a[1], a[2]); break;
        case 'R': b.ramp(a[0], a[1]); break;
        case 'J': b.jump(a[0], a[1], a[2], a[3], a[4], a[5], a[6]); break;
        case 'K': b.kicker(a[0] || 2); break;
        case 'O': b.loop(a[0] || 110); break;
        case 'B': b.boost(a[0] || 300); break;
        case 'C': b.checkpoint(); break;
        case 'P': b.portal(a[0], a[1]); break;
        case 'U': b.gravFlip(a[0] || 260); break;
        case 'D': b.gravFlip(a[0] || 260); break;
        case 'g': b.gems(a[0] || 3); break;
        case 'T': b.hint(def.hints[a[0] | 0]); break;
        case 'E': b.finish(); break;
        default: console.warn('Jeton inconnu', tok);
      }
    }
    if (t.finishX == null) { b.flat(200); b.finish(); }
    b.flat(1600);
    b.end();
    t.objects.sort((p, q) => p.x - q.x);
    t.stats = b.stats;
    t.startX = 0; t.startY = 0;
    return t;
  };

  /* ---------------- Générateur infini ---------------- */
  class InfiniteGen {
    constructor(seed, opts) {
      this.rng = NM.rng(seed);
      this.track = new Track();
      this.b = new Builder(this.track, -400, 0);
      this.b.flat(900);
      this.opts = opts || {};
      this.count = 0;
      this.track.startX = 0; this.track.startY = 0;
      this.track.stats = this.b.stats;
      this.track.infinite = true;
    }
    extend(untilX) {
      const b = this.b, r = this.rng;
      while (b.x < untilX) {
        const d = this.opts.demo ? 0.35 : NM.clamp(b.x / 70000, 0, 1);
        const pull = NM.clamp(-b.y / 400, -1, 1); // revient vers y≈0
        const k = r();
        if (r() < 0.35) b.gems(3);
        if (k < 0.16) b.flat(200 + r() * 300);
        else if (k < 0.32) b.hill(300 + r() * 300, 30 + r() * (40 + 50 * d));
        else if (k < 0.42) b.waves(2 + ((r() * 3) | 0), 220 + r() * 80, 25 + r() * 35);
        else if (k < 0.52) b.slope(400 + r() * 300, (r() * 2 - 1 + pull) * 160);
        else if (k < 0.78) {
          const gL = 160 + r() * (120 + 140 * d);
          b.flat(300);
          b.jump(150, 50 + r() * 25, gL, 30 + r() * 60, null, 50, r() < 0.5 ? 3 : 0);
        } else if (k < 0.86) { b.flat(400); b.loop(105 + r() * 15); b.flat(250); }
        else if (k < 0.92 && d > 0.15 && !this.opts.demo) { b.flat(300); b.kicker(2 + ((r() * 2) | 0)); }
        else { b.boost(260); b.flat(150); b.jump(170, 70, 280 + r() * 120 * d, 60, 260, 60, 4); }
        this.count++;
      }
      b.sync();
      this.track.objects.sort((p, q) => p.x - q.x);
    }
  }

  NM.Track = Track;
  NM.Builder = Builder;
  NM.InfiniteGen = InfiniteGen;
})(globalThis.NM = globalThis.NM || {});
