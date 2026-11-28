/**
 * SaveManager — sauvegarde automatique de toute la progression (localStorage, JSON versionné).
 * Si le stockage est indisponible (navigation privée, tests), une mémoire volatile prend le relais.
 * Les données manquantes sont complétées par les valeurs par défaut : les anciennes sauvegardes
 * restent compatibles quand de nouveaux champs apparaissent.
 */
const KEY = 'neonrider.save.v1';

export function defaultSettings() {
  const lang = typeof navigator !== 'undefined' && navigator.language && !navigator.language.startsWith('fr') ? 'en' : 'fr';
  return {
    music: 0.6, sfx: 0.8, quality: 'auto', fx: 1, sensitivity: 1,
    invert: false, oneButton: false, lang, vibration: true, saver: false,
  };
}

export function defaultProfile() {
  return {
    v: 1,
    coins: 0,
    xp: 0,
    level: 1,
    best: { score: 0, distance: 0 },
    stats: { runs: 0, distance: 0, flips: 0, coins: 0, figures: 0 },
    bikes: { owned: ['pulse'], selected: 'pulse' },
    items: { owned: [], equipped: {} },
    envs: { discovered: [0], start: 0 },
    missions: { active: [], done: 0, seq: 1 },
    daily: { last: null, streak: 0, weeks: 0 },
    boosts: { doubler: 0 },
    settings: defaultSettings(),
  };
}

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

function safeStorage() {
  try {
    const s = globalThis.localStorage;
    s.setItem('__nr', '1');
    s.removeItem('__nr');
    return s;
  } catch {
    return memoryStorage();
  }
}

/** Complète récursivement `obj` avec les clés manquantes de `def`. */
function fill(obj, def) {
  if (obj == null || typeof obj !== 'object' || Array.isArray(obj)) return structuredClone(def);
  for (const k of Object.keys(def)) {
    const d = def[k];
    if (!(k in obj)) obj[k] = structuredClone(d);
    else if (d && typeof d === 'object' && !Array.isArray(d)) obj[k] = fill(obj[k], d);
  }
  return obj;
}

export class SaveManager {
  constructor(storage = safeStorage()) {
    this.storage = storage;
    this.data = this.load();
    this.listeners = [];
  }

  load() {
    let raw = null;
    try { raw = JSON.parse(this.storage.getItem(KEY)); } catch { raw = null; }
    const data = fill(raw, defaultProfile());
    if (!raw) {
      // Migration des records enregistrés avant l'existence de la sauvegarde complète
      const oldBest = Number(this.storage.getItem('neonrider.best')) || 0;
      const oldScore = Number(this.storage.getItem('neonrider.bestScore')) || 0;
      data.best.distance = Math.max(data.best.distance, oldBest);
      data.best.score = Math.max(data.best.score, oldScore);
    }
    return data;
  }

  /** Enregistre immédiatement et prévient les abonnés (interface). */
  save() {
    try { this.storage.setItem(KEY, JSON.stringify(this.data)); } catch { /* quota ou stockage bloqué */ }
    for (const fn of this.listeners) fn(this.data);
  }

  onChange(fn) {
    this.listeners.push(fn);
  }

  /** Code de sauvegarde portable (copier sur un autre appareil). */
  exportCode() {
    const json = JSON.stringify(this.data);
    return 'NR1.' + btoa(unescape(encodeURIComponent(json)));
  }

  importCode(code) {
    try {
      const raw = String(code || '').trim();
      if (!raw.startsWith('NR1.')) return false;
      const obj = JSON.parse(decodeURIComponent(escape(atob(raw.slice(4)))));
      if (!obj || typeof obj !== 'object' || obj.v !== 1 || typeof obj.coins !== 'number') return false;
      this.data = fill(obj, defaultProfile());
      this.save();
      return true;
    } catch {
      return false;
    }
  }

  reset() {
    const settings = this.data.settings;
    this.data = defaultProfile();
    this.data.settings = settings; // on garde les réglages de l'appareil
    this.save();
  }
}
