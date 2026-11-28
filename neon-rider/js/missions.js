/**
 * MissionManager — 3 missions actives, tirées d'un catalogue et de plus en plus exigeantes.
 * Une mission récupérée est aussitôt remplacée par une nouvelle : les objectifs se renouvellent.
 *   portée 'run'   : à réussir en une seule partie (on garde le meilleur résultat)
 *   portée 'total' : cumulée sur toutes les parties
 */
import { BIKES } from './data.js';
import { t } from './i18n.js';

export const TEMPLATES = [
  { type: 'distance_run', scope: 'run', key: 'distance', tiers: [300, 500, 800, 1200, 1800, 2500, 3500] },
  { type: 'score_run', scope: 'run', key: 'score', tiers: [1000, 2000, 3500, 6000, 10000, 15000, 25000] },
  { type: 'combo_run', scope: 'run', key: 'maxCombo', tiers: [2, 3, 4, 5, 6, 8, 10] },
  { type: 'zone_run', scope: 'run', key: 'zone', tiers: [2, 2, 3, 4, 5, 6, 8] },
  { type: 'flips_total', scope: 'total', key: 'flips', tiers: [3, 5, 10, 15, 25, 40, 60] },
  { type: 'coins_total', scope: 'total', key: 'coins', tiers: [20, 50, 100, 150, 250, 400, 600] },
  { type: 'perfect_total', scope: 'total', key: 'perfects', tiers: [3, 5, 10, 15, 25, 40, 60] },
  { type: 'double_total', scope: 'total', key: 'doubles', tiers: [1, 2, 3, 5, 8, 12, 20] },
  { type: 'insane_total', scope: 'total', key: 'insanes', tiers: [2, 4, 6, 10, 15, 20, 30] },
  { type: 'gaps_total', scope: 'total', key: 'gaps', tiers: [5, 10, 20, 35, 50, 80, 120] },
  { type: 'runs', scope: 'total', key: 'runs', tiers: [3, 5, 8, 10, 15, 20, 25] },
  { type: 'unlock_bike', scope: 'event', key: null, tiers: [1] },
];

const ACTIVE = 3;

/** Texte d'une mission dans la langue courante. */
export function missionText(m) {
  return t(`m_${m.type}`, { n: m.target });
}

function makeMission(data, rng, exclude) {
  const owned = data.bikes.owned.length;
  const pool = TEMPLATES.filter((tp) => !exclude.includes(tp.type) && !(tp.type === 'unlock_bike' && owned >= BIKES.length));
  const tp = pool[Math.floor(rng() * pool.length)];
  const base = Math.min(6, Math.floor(data.missions.done / 3));
  const tier = Math.min(tp.tiers.length - 1, Math.max(0, base + (rng() < 0.35 ? 1 : 0) - (rng() < 0.2 ? 1 : 0)));
  return {
    id: data.missions.seq++,
    type: tp.type,
    target: tp.tiers[tier],
    progress: 0,
    reward: { coins: tp.type === 'unlock_bike' ? 200 : 60 + tier * 45, xp: 50 + tier * 30 },
    done: false,
  };
}

/** Complète la liste des missions actives (au démarrage et après chaque récupération). */
export function refill(data, rng = Math.random) {
  const list = data.missions.active;
  while (list.length < ACTIVE) list.push(makeMission(data, rng, list.map((m) => m.type)));
  return list;
}

function bump(m, value, scope) {
  if (m.done) return false;
  m.progress = scope === 'run' ? Math.max(m.progress, value) : m.progress + value;
  if (m.progress >= m.target) {
    m.progress = m.target;
    m.done = true;
    return true;
  }
  return false;
}

/** Applique le bilan d'une partie. Renvoie les missions qui viennent d'être accomplies. */
export function applyRun(data, run) {
  const completed = [];
  for (const m of data.missions.active) {
    const tp = TEMPLATES.find((x) => x.type === m.type);
    if (!tp || tp.scope === 'event') continue;
    const value = tp.key === 'runs' ? 1 : run[tp.key] || 0;
    if (bump(m, value, tp.scope)) completed.push(m);
  }
  return completed;
}

/** Une moto vient d'être débloquée (achat ou récompense). */
export function bikeUnlocked(data) {
  const completed = [];
  for (const m of data.missions.active) if (m.type === 'unlock_bike' && bump(m, 1, 'total')) completed.push(m);
  return completed;
}

/** Récupère la récompense d'une mission accomplie et la remplace. */
export function claim(data, id, rng = Math.random) {
  const list = data.missions.active;
  const i = list.findIndex((m) => m.id === id && m.done);
  if (i < 0) return null;
  const m = list[i];
  data.coins += m.reward.coins;
  data.missions.done++;
  list.splice(i, 1);
  refill(data, rng);
  return m;
}

export const hasClaimable = (data) => data.missions.active.some((m) => m.done);
