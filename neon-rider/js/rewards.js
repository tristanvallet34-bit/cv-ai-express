/**
 * RewardManager — récompense quotidienne sur un cycle de 7 jours.
 * Revenir le lendemain prolonge la série ; manquer un jour la fait repartir au jour 1.
 * Le 7e jour offre un objet de personnalisation (différent chaque semaine), sinon des pièces.
 */
import { itemKey } from './data.js';

export const DAILY = [
  { coins: 50 },
  { coins: 80 },
  { coins: 120 },
  { coins: 60, doubler: 1 },
  { coins: 180 },
  { coins: 250 },
  { coins: 400, special: true },
];

/** Objets offerts au 7e jour, semaine après semaine. */
export const WEEKLY_ITEMS = [['paint', 'toxic'], ['trail', 'rainbow'], ['crash', 'supernova'], ['glow', 'pulse'], ['decal', 'circuit']];

export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayKey(date) {
  const y = new Date(date);
  y.setDate(y.getDate() - 1);
  return dayKey(y);
}

/** { canClaim, day (1..7 : prochain jour à récupérer ou jour déjà récupéré aujourd'hui), streak } */
export function dailyState(data, now = new Date()) {
  const dl = data.daily;
  const today = dayKey(now);
  if (dl.last === today) return { canClaim: false, day: ((dl.streak - 1) % 7) + 1, streak: dl.streak };
  const continues = dl.last === yesterdayKey(now);
  const streak = continues ? dl.streak : 0;
  return { canClaim: true, day: (streak % 7) + 1, streak };
}

/** Récupère la récompense du jour. Renvoie { day, coins, doubler, item } ou null. */
export function claimDaily(data, now = new Date()) {
  const st = dailyState(data, now);
  if (!st.canClaim) return null;
  const r = DAILY[st.day - 1];
  const out = { day: st.day, coins: r.coins, doubler: r.doubler || 0, item: null };
  if (r.special) {
    const week = data.daily.weeks || 0;
    data.daily.weeks = week + 1;
    for (let i = 0; i < WEEKLY_ITEMS.length; i++) {
      const [slot, id] = WEEKLY_ITEMS[(week + i) % WEEKLY_ITEMS.length];
      if (!data.items.owned.includes(itemKey(slot, id))) {
        data.items.owned.push(itemKey(slot, id));
        out.item = { slot, id };
        out.coins = 100;
        break;
      }
    }
  }
  data.coins += out.coins;
  data.boosts.doubler += out.doubler;
  data.daily.last = dayKey(now);
  data.daily.streak = st.streak + 1;
  return out;
}
