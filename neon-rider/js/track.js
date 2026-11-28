/**
 * TrackManager — génère le circuit à la volée, morceau par morceau, devant la moto.
 *
 * Chaque morceau ("piece") possède un point d'entrée (le curseur courant), un point de sortie,
 * une longueur, une difficulté et un type. Un morceau produit une plateforme : un ruban
 * épais dont la face supérieure est la piste. Les morceaux consécutifs sont soudés
 * (les côtés internes ne collisionnent pas) ; un morceau peut aussi se terminer par un vide.
 *
 * Les distances des vides sont calculées à partir de la vitesse de croisière et de la gravité,
 * pour que tout soit franchissable avec la physique normale du jeu.
 */
import { PHYS, cruiseSpeed } from './config.js';
import { mulberry32, clamp, DEG } from './util.js';

const STEP = 0.5;        // espacement des points de la surface (m)
const THICK = 1.1;       // épaisseur visuelle/physique des plateformes
export const BOOST = 1.45; // multiplicateur de vitesse des bandes d'accélération

export class Track {
  constructor(world, seed = 1, opts = {}) {
    this.world = world;
    this.speedMul = opts.speedMul || 1; // les motos rapides ont des sauts calculés plus longs
    this.rng = mulberry32(seed);
    this.solids = [];
    this.coins = [];         // Neon Coins : { x, y, taken }
    this.x = -25;
    this.y = 0;
    this.joinNext = false;   // le prochain morceau est-il soudé au précédent ?
    this.pieces = 0;
    this.lastKind = '';
    this.flat(55, 'start');
  }

  /** Difficulté 0..1 en fonction de la position sur le circuit. */
  difficulty(x = this.x) {
    return clamp(x / 2500, 0, 1);
  }

  speedAt(x) {
    return cruiseSpeed(Math.max(0, x)) * this.speedMul;
  }

  // ------------------------------------------------------------------ construction

  /** Ajoute une plateforme dont `top` est la surface (gauche -> droite). */
  addSolid(top, kind, joinRight) {
    const joinLeft = this.joinNext;
    const bottom = [];
    for (let i = top.length - 1; i >= 0; i--) bottom.push({ x: top[i].x, y: top[i].y - THICK });
    const poly = top.concat(bottom);
    const skip = new Set();
    if (joinRight) skip.add(top.length - 1);  // côté droit (dernier point du haut -> premier du bas)
    if (joinLeft) skip.add(poly.length - 1);  // côté gauche (dernier du bas -> premier du haut)
    let minY = Infinity;
    for (const p of top) minY = Math.min(minY, p.y);
    const solid = {
      poly, top, kind, skip, joinLeft, joinRight,
      minX: top[0].x, maxX: top[top.length - 1].x, minY: minY - THICK,
      id: this.pieces++,
    };
    this.world.addSolid(solid);
    this.solids.push(solid);
    const end = top[top.length - 1];
    this.x = end.x;
    this.y = end.y;
    this.joinNext = joinRight;
    this.lastKind = kind;
    return solid;
  }

  /** Échantillonne une surface y = y0 + f(u), u ∈ [0,1], sur une longueur L. */
  shape(L, f) {
    const n = Math.max(2, Math.ceil(L / STEP));
    const top = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      top.push({ x: this.x + u * L, y: this.y + f(u) });
    }
    return top;
  }

  // ------------------------------------------------------------------ pièces

  addCoin(x, y) {
    if (x < 25) return; // pas de pièces dans la zone de départ
    this.coins.push({ x, y, taken: false });
  }

  /** Ligne de pièces posées 1 m au-dessus d'une surface. */
  coinLine(top, from, to, step = 1.6) {
    for (const p of top) {
      if (p.x < from || p.x > to) continue;
      if (Math.abs(((p.x - from) % step)) < 0.26) this.addCoin(p.x, p.y + 1.1);
    }
  }

  // ------------------------------------------------------------------ morceaux

  flat(L, kind = 'flat', gapAfter = false) {
    const solid = this.addSolid(this.shape(L, () => 0), kind, !gapAfter);
    if (kind === 'flat' && L > 9 && this.rng() < 0.55) this.coinLine(solid.top, solid.minX + 2, Math.min(solid.maxX - 1, solid.minX + 2 + 1.6 * 6));
    return solid;
  }

  /** Pente adoucie (raccord en S, tangente nulle aux deux bouts). */
  slope(L, dy) {
    return this.addSolid(this.shape(L, (u) => (dy * (1 - Math.cos(Math.PI * u))) / 2), dy > 0 ? 'climb' : 'descent', true);
  }

  /** Bosse en cosinus : à vitesse élevée elle fait décoller la moto. */
  hill(L, h) {
    const solid = this.addSolid(this.shape(L, (u) => (h * (1 - Math.cos(2 * Math.PI * u))) / 2), 'hill', true);
    // Petit arc de pièces au-dessus de la crête
    const mid = solid.minX + L / 2;
    const top = solid.top[Math.floor(solid.top.length / 2)].y;
    for (let i = -2; i <= 2; i++) this.addCoin(mid + i * 1.5, top + 1.6 - Math.abs(i) * 0.25);
    return solid;
  }

  rollers(n, L, h) {
    for (let i = 0; i < n; i++) this.addCoin(this.x + L * (i + 0.5), this.y + h + 1.2);
    return this.addSolid(
      this.shape(L * n, (u) => (h * (1 - Math.cos(2 * Math.PI * u * n))) / 2),
      'rollers', true,
    );
  }

  /** Table : montée, plateau, descente. Saut sans risque de tomber dans le vide. */
  tabletop(h, top) {
    const up = h * 2.6;
    const L = up * 2 + top;
    return this.addSolid(this.shape(L, (u) => {
      const x = u * L;
      if (x < up) return (h * (1 - Math.cos((Math.PI * x) / up))) / 2;
      if (x < up + top) return h;
      return (h * (1 + Math.cos((Math.PI * (x - up - top)) / up))) / 2;
    }), 'tabletop', true);
  }

  /**
   * Marche descendante au-dessus d'un vide : la plateforme suivante est plus basse,
   * d'au moins la hauteur de chute nécessaire pour franchir le vide à la vitesse actuelle.
   */
  dropGap(gap, extraDrop) {
    this.flat(4, 'edge', true);
    const v = this.speedAt(this.x);
    const t = gap / v;
    const fall = 0.5 * PHYS.gravity * t * t;
    this.x += gap;
    this.y -= fall + 0.7 + extraDrop;
    this.joinNext = false;
    return this.flat(10 + this.rng() * 6, 'landing');
  }

  /**
   * Tremplin + vide + pente de réception.
   * Les grands sauts sont précédés d'une bande d'accélération (boost) qui élève la vitesse.
   * La trajectoire balistique au décollage est calculée avec la vitesse attendue :
   * la réception commence avant le point de chute nominal et se prolonge bien après,
   * si bien qu'un saut est toujours franchissable sans action particulière.
   * size ∈ [0,1] : 0 = petit saut technique, 1 = grand saut aérien (temps de vol > 1,3 s).
   */
  kicker(size) {
    const r = this.rng;
    const g = PHYS.gravity;
    const L = 5 + size * 5;
    const ang = (18 + size * 17) * DEG;
    const k = Math.tan(ang) / (2 * L);
    const boosted = size > 0.45;
    if (boosted) this.flat(14, 'boost').boost = BOOST;
    else this.flat(4, 'runup');
    this.addSolid(this.shape(L, (u) => k * (u * L) * (u * L)), 'kicker', false);
    const lx = this.x;
    const ly = this.y;
    // 0.86 : perte de vitesse dans la montée du tremplin
    const v = this.speedAt(lx) * (boosted ? BOOST : 1) * 0.86;
    const vx = v * Math.cos(ang);
    const vy = v * Math.sin(ang);
    // Arc de pièces le long de la trajectoire : récompense le vol (et le risque d'une figure)
    {
      const tl = (vy + Math.sqrt(vy * vy + 2 * g * (0.8 + size * 9))) / g;
      const count = 5 + Math.round(size * 4);
      for (let i = 1; i <= count; i++) {
        const tt = (i / (count + 1)) * tl * 0.8;
        this.addCoin(lx + vx * tt, ly + vy * tt - 0.5 * g * tt * tt + 0.9);
      }
    }
    const D = 0.8 + size * 9 + r() * 2 * size; // dénivelé entre le bord et la réception
    const tLand = (vy + Math.sqrt(vy * vy + 2 * g * D)) / g;
    const R = vx * tLand;
    const xs = lx + Math.max(3.5, R * 0.55);
    const ts = (xs - lx) / vx;
    const yTraj = ly + vy * ts - 0.5 * g * ts * ts;
    const ye = ly - D;
    let ys = Math.min(yTraj - 1.3, ly + 0.4);
    ys = Math.max(ys, ye + 0.6);
    const xe = Math.max(lx + R * 1.12, xs + 4);
    const run = xe - xs;
    const m = (ye - ys) / run;      // pente de réception (descendante)
    const E = 9;                    // raccord progressif vers le plat
    this.x = xs;
    this.y = ys;
    this.joinNext = false;
    const solid = this.addSolid(this.shape(run + E, (u) => {
      const x = u * (run + E);
      if (x <= run) return m * x;
      const e = x - run;
      return m * run + m * e - (m * e * e) / (2 * E);
    }), 'landing', true);
    solid.jump = { lx, ly, size, boosted, airTime: tLand };
    // Zone de dégagement : le temps de retrouver la vitesse de croisière.
    if (boosted) this.flat(10 + size * 10, 'runout');
    return solid;
  }

  // ------------------------------------------------------------------ génération

  /** Catalogue des morceaux : poids selon la difficulté et fonction de construction. */
  catalogue(d) {
    const r = this.rng;
    return [
      { kind: 'flat', w: 1.2 - d * 0.6, build: () => this.flat(8 + r() * 14) },
      { kind: 'hill', w: 1.2, build: () => this.hill(14 + r() * 10, 1.2 + r() * (1.5 + d * 2)) },
      { kind: 'rollers', w: 0.5 + d * 0.8, build: () => this.rollers(2 + Math.floor(r() * 3), 8 + r() * 3, 0.45 + r() * (0.4 + d * 0.4)) },
      { kind: 'descent', w: 1.0, build: () => this.slope(16 + r() * 16, -(3 + r() * (4 + d * 6))) },
      { kind: 'climb', w: 0.7, build: () => this.slope(16 + r() * 14, 2 + r() * 3) },
      { kind: 'tabletop', w: 0.8 + d * 0.4, build: () => this.tabletop(1.6 + r() * (1 + d * 1.5), 8 + r() * 8) },
      { kind: 'kicker', w: 1.2 + d * 0.8, build: () => this.kicker(clamp(0.2 + d * 0.5 + r() * 0.6, 0, 1)) },
      { kind: 'dropGap', w: 0.3 + d * 1.0, build: () => this.dropGap(3 + r() * (2 + d * 4), r() * d * 2) },
    ];
  }

  nextPiece() {
    const d = this.difficulty();
    const list = this.catalogue(d).filter((p) => p.kind !== this.lastKind || p.kind === 'flat');
    let total = 0;
    for (const p of list) total += Math.max(0, p.w);
    let pick = this.rng() * total;
    for (const p of list) {
      pick -= Math.max(0, p.w);
      if (pick <= 0) { p.build(); break; }
    }
    // Courte zone de respiration entre deux éléments, plus courte quand la difficulté monte.
    if (this.joinNext && this.rng() < 0.7 - d * 0.4) this.flat(4 + this.rng() * 8 * (1 - d));
  }

  /** Génère jusqu'à `ahead` et supprime ce qui est derrière `behind`. */
  update(ahead, behind) {
    let guard = 0;
    while (this.x < ahead && guard++ < 50) this.nextPiece();
    while (this.solids.length && this.solids[0].maxX < behind) {
      this.world.removeSolid(this.solids.shift());
    }
    while (this.coins.length && this.coins[0].x < behind) this.coins.shift();
  }

  /** Hauteur sous laquelle on considère que la moto est tombée dans le vide. */
  killY(x) {
    let y = Infinity;
    for (const s of this.solids) {
      if (s.maxX < x - 30 || s.minX > x + 30) continue;
      y = Math.min(y, s.minY);
    }
    return (y === Infinity ? this.y : y) - 12;
  }

  /** Point de surface (x croissant) le plus proche — utile pour le spawn et les tests. */
  surfaceY(x) {
    for (const s of this.solids) {
      if (x < s.minX || x > s.maxX) continue;
      const t = s.top;
      for (let i = 1; i < t.length; i++) {
        if (t[i].x >= x) {
          const u = (x - t[i - 1].x) / (t[i].x - t[i - 1].x || 1);
          return t[i - 1].y + (t[i].y - t[i - 1].y) * u;
        }
      }
    }
    return null;
  }
}

