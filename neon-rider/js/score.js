/**
 * ScoreManager — score, figures, réceptions et combos.
 *
 * Score = distance (1 pt / m) + figures. Les figures sont évaluées à chaque réception réussie :
 *  - flips (rotation complète, tolérance ~30°) : 1 = 100, 2 = 300, 3 = 600… (n(n+1)/2 × 100)
 *  - rotation inversée (≥ 180° dans un sens puis dans l'autre) : 150
 *  - temps de vol : BIG AIR (≥ 0,8 s), INSANE AIR (≥ 1,15 s)
 *  - vide franchi : GAP
 *  - réception : PERFECT (< 8°), CLEAN (< 17°) ; au-delà de ~34° la réception est « sale »
 * Les points de figures sont multipliés par le combo et par un bonus de difficulté.
 * Le combo monte à chaque figure, se perd sur une réception sale, un frottement du châssis
 * ou après COMBO_WINDOW secondes sans nouvelle figure.
 */
const TAU = Math.PI * 2;
export const FLIP_TOL = 0.5;          // rad : une rotation de 330° compte comme un flip
export const PERFECT_ANGLE = 0.14;    // ~8°
export const CLEAN_ANGLE = 0.3;       // ~17°
export const SLOPPY_ANGLE = 0.6;      // ~34°
export const COMBO_WINDOW = 6;        // s sans figure avant la fin du combo
export const MAX_MULT = 10;

const COLORS = { flip: '#22e8ff', front: '#ff2bd6', air: '#ffd166', land: '#7dffb0', combo: '#ffaa33', bad: '#ff5470', record: '#ffffff' };
const PREFIX = ['', '', 'DOUBLE ', 'TRIPLE ', 'QUADRUPLE '];

/** Analyse pure d'une réception : quelles figures, combien de points (avant multiplicateurs). */
export function evaluateLanding(e) {
  const tricks = [];
  const net = e.rotation;
  const flips = Math.floor((Math.abs(net) + FLIP_TOL) / TAU);
  if (flips > 0) {
    const name = net > 0 ? 'BACKFLIP' : 'FRONTFLIP';
    const prefix = flips < PREFIX.length ? PREFIX[flips] : `${flips}× `;
    tricks.push({ id: 'flip', name: prefix + name, pts: ((flips * (flips + 1)) / 2) * 100, color: net > 0 ? COLORS.flip : COLORS.front, flips });
  }
  const max = e.max ?? Math.max(0, net);
  const min = e.min ?? Math.min(0, net);
  const reverse = net >= 0 ? Math.max(max - net, -min) : Math.max(net - min, max);
  if (reverse >= Math.PI) tricks.push({ id: 'reverse', name: 'ROTATION INVERSÉE', pts: 150, color: COLORS.front });
  if (e.airTime >= 1.15) tricks.push({ id: 'air', name: 'INSANE AIR', pts: 150, color: COLORS.air });
  else if (e.airTime >= 0.8) tricks.push({ id: 'air', name: 'BIG AIR', pts: 60, color: COLORS.air });
  if (e.from && e.to && e.from !== e.to && e.to.kind === 'landing') tricks.push({ id: 'gap', name: 'GAP', pts: 50, color: COLORS.air });

  let landing = 'normal';
  if (e.angle < PERFECT_ANGLE) landing = 'perfect';
  else if (e.angle < CLEAN_ANGLE) landing = 'clean';
  else if (e.angle > SLOPPY_ANGLE) landing = 'sloppy';
  // La qualité de réception ne rapporte que si le saut en valait la peine.
  const worth = tricks.length > 0 || e.airTime >= 0.6;
  if (worth && landing === 'perfect') tricks.push({ id: 'land', name: flips ? 'PERFECT FLIP' : 'PERFECT LANDING', pts: flips ? 150 : 80, color: COLORS.land });
  else if (worth && landing === 'clean') tricks.push({ id: 'land', name: 'CLEAN LANDING', pts: 40, color: COLORS.land });
  const figure = tricks.some((t) => t.id === 'flip' || t.id === 'reverse') || (landing === 'perfect' && e.airTime >= 0.6);
  return { tricks, landing, flips, figure };
}

export class Score {
  constructor(best = 0) {
    this.best = best;
    this.reset();
  }

  reset() {
    this.distancePts = 0;
    this.trickPts = 0;
    this.display = 0;      // valeur affichée, qui rattrape le score réel (animation)
    this.combo = 0;        // nombre de figures enchaînées
    this.comboTime = 0;    // temps restant avant la fin du combo
    this.feed = [];        // textes animés à afficher (consommés par le rendu)
    this.pulse = 0;        // 0..1 : éclat visuel du score quand il augmente fortement
    this.recordShown = false;
    this.stats = { figures: 0, flips: 0, perfects: 0, gaps: 0, doubles: 0, insanes: 0, maxCombo: 1, bestTrick: null, bestTrickPts: 0, airTime: 0 };
  }

  get total() {
    return Math.floor(this.distancePts + this.trickPts);
  }

  get multiplier() {
    return Math.min(MAX_MULT, 1 + this.combo);
  }

  /** Appelé chaque image. distance en m, difficulté 0..1. */
  update(dt, distance) {
    this.distancePts = Math.max(this.distancePts, distance);
    if (this.combo > 0) {
      this.comboTime -= dt;
      if (this.comboTime <= 0) this.endCombo(false);
    }
    // Les chiffres montent progressivement : rapide pour les gros écarts, jamais instantané.
    const gap = this.total - this.display;
    if (gap > 0) this.display = Math.min(this.total, this.display + Math.max(gap * 6 * dt, 40 * dt));
    this.pulse = Math.max(0, this.pulse - dt * 2.2);
    if (!this.recordShown && this.best > 0 && this.total > this.best) {
      this.recordShown = true;
      this.push('NOUVEAU RECORD !', COLORS.record, 1.5, 'record');
    }
  }

  push(text, color, size = 1, kind = 'trick') {
    this.feed.push({ text, color, size, kind });
  }

  /** Une réception réussie (sans crash). Renvoie le détail pour les effets visuels. */
  land(e, difficulty = 0) {
    const r = evaluateLanding(e);
    if (r.landing === 'sloppy') {
      if (this.combo > 0) this.endCombo(true);
      if (r.tricks.length === 0) return r;
    }
    if (!r.tricks.length) return r;
    const mult = this.multiplier;
    const diff = 1 + difficulty * 0.5;
    let sum = 0;
    for (const t of r.tricks) sum += t.pts;
    const gained = Math.round(sum * mult * diff);
    this.trickPts += gained;
    this.stats.airTime = Math.max(this.stats.airTime, e.airTime);
    for (const t of r.tricks) {
      this.push(`${t.name}  +${Math.round(t.pts * mult * diff)}`, t.color, t.id === 'flip' ? 1.25 : 1);
      if (t.id === 'flip') this.stats.flips += t.flips;
      if (t.id === 'flip' && t.flips >= 2) this.stats.doubles++;
      if (t.name === 'INSANE AIR') this.stats.insanes++;
      if (t.id === 'gap') this.stats.gaps++;
      if (t.id === 'land' && r.landing === 'perfect') this.stats.perfects++;
    }
    if (gained > this.stats.bestTrickPts) {
      this.stats.bestTrickPts = gained;
      this.stats.bestTrick = r.tricks[0].name;
    }
    this.pulse = Math.min(1, gained / 400);
    if (r.figure && r.landing !== 'sloppy') {
      this.stats.figures++;
      this.combo++;
      this.comboTime = COMBO_WINDOW;
      if (this.multiplier > 1) this.push(`COMBO ×${this.multiplier}`, COLORS.combo, 1.1, 'combo');
      this.stats.maxCombo = Math.max(this.stats.maxCombo, this.multiplier);
    } else if (this.combo > 0) {
      this.comboTime = Math.max(this.comboTime, 2); // un petit saut prolonge un peu le combo
    }
    r.gained = gained;
    return r;
  }

  /** Le combo s'arrête : perdu (échec) ou simplement expiré. */
  endCombo(lost) {
    if (lost && this.combo > 0) this.push('COMBO PERDU', COLORS.bad, 0.9, 'bad');
    this.combo = 0;
    this.comboTime = 0;
  }

  /** Frottement du châssis : le combo est perdu. */
  scrape() {
    if (this.combo > 0) this.endCombo(true);
  }

  /** Fin de partie : enregistre le meilleur score. Renvoie true si c'est un nouveau record. */
  finish() {
    this.display = this.total;
    if (this.total > this.best) {
      const isNew = this.best > 0;
      this.best = this.total;
      return isNew;
    }
    return false;
  }
}
