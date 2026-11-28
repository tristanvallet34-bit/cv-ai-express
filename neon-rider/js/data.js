/**
 * Catalogue : motos, formes de châssis, objets de personnalisation et styles.
 * Chaque moto modifie les réglages physiques de base (config.js) via `mods`.
 */
import { BASE_BIKE } from './config.js';

/** Silhouettes de châssis (repère local, roues à x = ±0,85, y = -0,34). */
export const SHAPES = {
  classic: [[-0.95, 0.32], [-0.35, 0.42], [0.05, 0.58], [0.6, 0.62], [0.92, 0.38], [0.45, 0.1], [-0.15, -0.02], [-0.6, 0.12]],
  sport: [[-1.02, 0.3], [-0.4, 0.36], [0.1, 0.5], [0.72, 0.56], [1.06, 0.3], [0.5, 0.06], [-0.2, -0.04], [-0.65, 0.1]],
  light: [[-0.9, 0.3], [-0.3, 0.38], [0.2, 0.5], [0.62, 0.6], [0.8, 0.42], [0.3, 0.16], [-0.2, 0.04], [-0.55, 0.14]],
  heavy: [[-1.02, 0.44], [-0.4, 0.56], [0.1, 0.7], [0.66, 0.72], [1.02, 0.42], [0.6, 0.02], [-0.2, -0.1], [-0.72, 0.06]],
  future: [[-1.06, 0.46], [-0.5, 0.4], [0.0, 0.62], [0.76, 0.66], [1.1, 0.34], [0.55, 0.0], [-0.1, -0.05], [-0.7, 0.18]],
  legend: [[-1.12, 0.56], [-0.6, 0.42], [-0.1, 0.68], [0.72, 0.72], [1.14, 0.36], [0.6, 0.02], [-0.15, -0.06], [-0.8, 0.14]],
};

export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];

export const BIKES = [
  {
    id: 'pulse', name: 'PULSE', cat: 'classic', rarity: 'common', price: 0, level: 1,
    color: '#22e8ff', accent: '#ff2bd6', shape: 'classic', spokes: 3, fx: null,
    desc: { fr: 'La moto des débuts : équilibrée, prévisible, parfaite pour apprendre les flips.', en: 'The starter bike: balanced, predictable, perfect to learn flips.' },
    mods: {},
  },
  {
    id: 'volt', name: 'VOLT', cat: 'fast', rarity: 'rare', price: 900, level: 2,
    color: '#ffe14d', accent: '#22e8ff', shape: 'sport', spokes: 5, fx: null,
    desc: { fr: 'Accélération foudroyante et vitesse de pointe accrue. Les sauts sont plus longs.', en: 'Explosive acceleration and higher top speed. Jumps go further.' },
    mods: { speedMul: 1.08, driveAccel: 32, grip: 1.8 },
  },
  {
    id: 'wisp', name: 'WISP', cat: 'light', rarity: 'rare', price: 1300, level: 3,
    color: '#9dff6a', accent: '#ffffff', shape: 'light', spokes: 2, fx: null,
    desc: { fr: 'Ultra-légère : elle tourne vite en l\'air. Idéale pour les doubles flips.', en: 'Ultra-light: spins fast in the air. Ideal for double flips.' },
    mods: { airSpinMax: 10.8, airSpinAccel: 44, inertia: 0.5, maxLandAngle: 1.14 },
  },
  {
    id: 'titan', name: 'TITAN', cat: 'heavy', rarity: 'epic', price: 1900, level: 5,
    color: '#ff7a3d', accent: '#ffd166', shape: 'heavy', spokes: 6, fx: null,
    desc: { fr: 'Lourde et stable : beaucoup d\'inertie, mais elle pardonne les réceptions hasardeuses.', en: 'Heavy and stable: lots of inertia, but forgiving on rough landings.' },
    mods: { airSpinMax: 7.8, airSpinAccel: 27, inertia: 0.78, maxLandAngle: 1.34, suspC: 36, grip: 1.95, crashImpact: 8.5 },
  },
  {
    id: 'nova', name: 'NOVA', cat: 'future', rarity: 'epic', price: 2800, level: 7,
    color: '#b46bff', accent: '#22e8ff', shape: 'future', spokes: 4, fx: 'pulse',
    desc: { fr: 'Prototype futuriste aux circuits d\'énergie pulsants. Rapide et vive.', en: 'Futuristic prototype with pulsing energy circuits. Fast and agile.' },
    mods: { speedMul: 1.04, airSpinMax: 9.8, airSpinAccel: 38 },
  },
  {
    id: 'phantom', name: 'PHANTOM', cat: 'future', rarity: 'epic', price: 3600, level: 9,
    color: '#e8f0ff', accent: '#7d5cff', shape: 'future', spokes: 3, fx: 'holo',
    desc: { fr: 'Une moto holographique, à moitié dans ce monde. Agile et indulgente.', en: 'A holographic bike, half in this world. Agile and forgiving.' },
    mods: { airSpinMax: 9.8, airSpinAccel: 38, maxLandAngle: 1.26 },
  },
  {
    id: 'solar', name: 'SOLAR FLARE', cat: 'legend', rarity: 'legendary', price: 6500, level: 12,
    color: '#ffb020', accent: '#ff3d6e', shape: 'legend', spokes: 8, fx: 'aura',
    desc: { fr: 'Légendaire. Enveloppée d\'une aura solaire, elle excelle partout.', en: 'Legendary. Wrapped in a solar aura, it excels everywhere.' },
    mods: { speedMul: 1.08, driveAccel: 30, airSpinMax: 10.4, airSpinAccel: 42, maxLandAngle: 1.28 },
  },
  {
    id: 'glitch', name: 'GLITCH', cat: 'legend', rarity: 'legendary', price: 0, level: 1, missions: 20,
    color: '#00ffa3', accent: '#ff00e6', shape: 'legend', spokes: 5, fx: 'glitch',
    desc: { fr: 'Une erreur du système devenue légende. Débloquée par 20 missions terminées.', en: 'A system error turned legend. Unlocked by completing 20 missions.' },
    mods: { speedMul: 1.06, airSpinMax: 10.6, airSpinAccel: 44, inertia: 0.52, maxLandAngle: 1.24 },
  },
];

export const bikeById = (id) => BIKES.find((b) => b.id === id) || BIKES[0];

/** Définition physique complète d'une moto (base + modificateurs). */
export function bikeDef(id) {
  const b = bikeById(id);
  return { ...BASE_BIKE, ...b.mods, id: b.id, name: b.name, color: b.color, accent: b.accent, speedMul: b.mods.speedMul || 1 };
}

/** Caractéristiques normalisées 0..1 pour l'affichage du garage. */
export function bikeStats(id) {
  const d = bikeDef(id);
  const n = (v, a, b) => Math.max(0.05, Math.min(1, (v - a) / (b - a)));
  return {
    speed: n(d.speedMul * 0.7 + (d.driveAccel / 26) * 0.3, 0.9, 1.12),
    spin: n(d.airSpinMax, 7, 11),
    stability: n(d.maxLandAngle, 1.05, 1.36),
    grip: n(d.grip, 1.5, 2),
  };
}

// ---------------------------------------------------------------- personnalisation

export const SLOTS = ['paint', 'wheels', 'glow', 'trail', 'particles', 'crash', 'decal'];

export const ITEMS = {
  paint: [
    { id: 'default', name: { fr: 'Origine', en: 'Stock' }, price: 0 },
    { id: 'magenta', name: 'MAGENTA', color: '#ff2bd6', accent: '#22e8ff', price: 200 },
    { id: 'lime', name: 'LIME', color: '#9dff3a', accent: '#ff2bd6', price: 200 },
    { id: 'white', name: 'PURE', color: '#f4f6ff', accent: '#8a95c0', price: 250 },
    { id: 'gold', name: 'GOLD', color: '#ffd166', accent: '#ff5470', price: 300 },
    { id: 'ice', name: 'ICE', color: '#bff6ff', accent: '#7d5cff', price: 300 },
    { id: 'crimson', name: 'CRIMSON', color: '#ff3b5c', accent: '#ffd166', price: 300 },
    { id: 'ultraviolet', name: 'ULTRAVIOLET', color: '#a46bff', accent: '#22e8ff', price: 400 },
    { id: 'toxic', name: 'TOXIC', color: '#00ffa3', accent: '#ffe14d', price: 450 },
    { id: 'sunset', name: 'SUNSET', color: '#ff8a3d', accent: '#c04dff', price: 450 },
  ],
  wheels: [
    { id: 'default', name: { fr: 'Assorties', en: 'Matching' }, price: 0 },
    { id: 'white', name: 'WHITE', color: '#ffffff', price: 100 },
    { id: 'cyan', name: 'CYAN', color: '#22e8ff', price: 100 },
    { id: 'magenta', name: 'MAGENTA', color: '#ff2bd6', price: 150 },
    { id: 'lime', name: 'LIME', color: '#9dff3a', price: 150 },
    { id: 'red', name: 'RED', color: '#ff3b5c', price: 150 },
    { id: 'gold', name: 'GOLD', color: '#ffd166', price: 200 },
  ],
  glow: [
    { id: 'soft', name: { fr: 'Doux', en: 'Soft' }, price: 0 },
    { id: 'minimal', name: { fr: 'Minimal', en: 'Minimal' }, price: 100 },
    { id: 'strong', name: { fr: 'Intense', en: 'Intense' }, price: 250 },
    { id: 'pulse', name: { fr: 'Pulsation', en: 'Pulse' }, price: 400 },
    { id: 'strobe', name: { fr: 'Stroboscope', en: 'Strobe' }, price: 500 },
  ],
  trail: [
    { id: 'ribbon', name: { fr: 'Ruban', en: 'Ribbon' }, price: 0 },
    { id: 'none', name: { fr: 'Aucune', en: 'None' }, price: 0 },
    { id: 'dots', name: { fr: 'Points', en: 'Dots' }, price: 200 },
    { id: 'comet', name: { fr: 'Comète', en: 'Comet' }, price: 350 },
    { id: 'lightning', name: { fr: 'Éclair', en: 'Lightning' }, price: 400 },
    { id: 'rainbow', name: { fr: 'Arc-en-ciel', en: 'Rainbow' }, price: 600 },
  ],
  particles: [
    { id: 'match', name: { fr: 'Assorties', en: 'Matching' }, price: 0 },
    { id: 'white', name: 'WHITE', color: '#ffffff', price: 100 },
    { id: 'gold', name: 'GOLD', color: '#ffd166', price: 150 },
    { id: 'ember', name: 'EMBER', color: '#ff7a3d', price: 250 },
    { id: 'rainbow', name: { fr: 'Arc-en-ciel', en: 'Rainbow' }, color: 'rainbow', price: 400 },
  ],
  crash: [
    { id: 'shatter', name: { fr: 'Éclats', en: 'Shatter' }, price: 0 },
    { id: 'pixel', name: { fr: 'Pixels', en: 'Pixels' }, price: 300 },
    { id: 'glitch', name: 'GLITCH', price: 450 },
    { id: 'supernova', name: 'SUPERNOVA', price: 500 },
  ],
  decal: [
    { id: 'none', name: { fr: 'Aucun', en: 'None' }, price: 0 },
    { id: 'stripes', name: { fr: 'Bandes', en: 'Stripes' }, price: 150 },
    { id: 'flames', name: { fr: 'Flammes', en: 'Flames' }, price: 300 },
    { id: 'stars', name: { fr: 'Étoiles', en: 'Stars' }, price: 300 },
    { id: 'circuit', name: { fr: 'Circuit', en: 'Circuit' }, price: 350 },
  ],
};

/** Styles visuels : ensembles cohérents, moins chers que les objets achetés séparément. */
export const STYLES = [
  { id: 'cyberpunk', name: 'CYBERPUNK', set: { paint: 'magenta', wheels: 'lime', glow: 'strong', trail: 'lightning', particles: 'rainbow', decal: 'circuit' } },
  { id: 'minimal', name: { fr: 'MINIMALISTE', en: 'MINIMALIST' }, set: { paint: 'white', wheels: 'white', glow: 'minimal', trail: 'none', particles: 'white', decal: 'none' } },
  { id: 'futurist', name: { fr: 'FUTURISTE', en: 'FUTURISTIC' }, set: { paint: 'ice', wheels: 'cyan', glow: 'pulse', trail: 'comet', decal: 'stripes' } },
  { id: 'electric', name: { fr: 'ÉLECTRIQUE', en: 'ELECTRIC' }, set: { paint: 'gold', wheels: 'white', glow: 'strobe', trail: 'lightning', particles: 'gold', crash: 'supernova' } },
  { id: 'holo', name: { fr: 'HOLOGRAPHIQUE', en: 'HOLOGRAPHIC' }, set: { paint: 'ultraviolet', wheels: 'cyan', glow: 'pulse', trail: 'rainbow', particles: 'rainbow', crash: 'glitch', decal: 'stars' } },
];

export const itemKey = (slot, id) => `${slot}:${id}`;
export const findItem = (slot, id) => ITEMS[slot].find((i) => i.id === id) || ITEMS[slot][0];
export const localName = (n, lang) => (typeof n === 'string' ? n : n[lang] || n.fr);

/** Prix d'un style : 70 % de la somme des objets encore manquants. */
export function stylePrice(style, owned) {
  let sum = 0;
  for (const [slot, id] of Object.entries(style.set)) {
    const it = findItem(slot, id);
    if (it.price > 0 && !owned.includes(itemKey(slot, id))) sum += it.price;
  }
  return Math.round((sum * 0.7) / 10) * 10;
}

/** Apparence finale d'une moto : couleurs du modèle + personnalisation équipée. */
export function resolveLook(bikeId, equipped = {}) {
  const b = bikeById(bikeId);
  const paint = findItem('paint', equipped.paint);
  const color = paint.color || b.color;
  const accent = paint.accent || b.accent;
  const wheels = findItem('wheels', equipped.wheels);
  const particles = findItem('particles', equipped.particles);
  return {
    color, accent,
    wheel: wheels.color || color,
    glow: findItem('glow', equipped.glow).id,
    trail: findItem('trail', equipped.trail).id,
    trailColor: accent,
    spark: particles.color || color,
    crash: findItem('crash', equipped.crash).id,
    decal: findItem('decal', equipped.decal).id,
    fx: b.fx,
    shape: SHAPES[b.shape],
    spokes: b.spokes,
  };
}
