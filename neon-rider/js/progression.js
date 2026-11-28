/**
 * Progression : niveaux et XP, gains de pièces en fin de partie, achats et déblocages.
 * Fonctions pures qui modifient l'objet de sauvegarde `data` (testables sans navigateur).
 */
import { BIKES, bikeById, findItem, itemKey, STYLES, stylePrice } from './data.js';

export const xpForLevel = (level) => 300 + (level - 1) * 200;

/** Progression 0..1 vers le niveau suivant. */
export function levelProgress(data) {
  return Math.min(1, data.xp / xpForLevel(data.level));
}

/** Ajoute de l'XP ; renvoie la liste des niveaux gagnés (avec leur bonus de pièces). */
export function addXp(data, xp) {
  const ups = [];
  data.xp += xp;
  while (data.xp >= xpForLevel(data.level)) {
    data.xp -= xpForLevel(data.level);
    data.level++;
    const coins = 50 + data.level * 25;
    data.coins += coins;
    ups.push({ level: data.level, coins });
  }
  return ups;
}

/**
 * Pièces gagnées en fin de partie :
 * pièces ramassées + 1 par tranche de 50 m + 2 par figure + 25 si record, ×2 avec le bonus doubleur.
 */
export function runRewards(data, run) {
  const detail = {
    collected: run.coins,
    distance: Math.floor(run.distance / 50),
    figures: run.figures * 2,
    record: run.newRecord ? 25 : 0,
    doubled: false,
  };
  let coins = detail.collected + detail.distance + detail.figures + detail.record;
  if (data.boosts.doubler > 0) {
    data.boosts.doubler--;
    coins *= 2;
    detail.doubled = true;
  }
  data.coins += coins;
  data.stats.coins += run.coins;
  const xp = Math.floor(run.score / 10) + run.figures * 5;
  const levelUps = addXp(data, xp);
  return { coins, detail, xp, levelUps };
}

/** Une moto peut-elle être obtenue ? reason : 'owned' | 'level' | 'missions' | 'coins' | null */
export function bikeAvailability(data, id) {
  const b = bikeById(id);
  if (data.bikes.owned.includes(id)) return { ok: true, reason: 'owned' };
  if (b.missions) return data.missions.done >= b.missions ? { ok: true, reason: null, free: true } : { ok: false, reason: 'missions' };
  if (data.level < b.level) return { ok: false, reason: 'level' };
  if (data.coins < b.price) return { ok: false, reason: 'coins' };
  return { ok: true, reason: null };
}

export function buyBike(data, id) {
  const av = bikeAvailability(data, id);
  if (!av.ok || av.reason === 'owned') return false;
  const b = bikeById(id);
  if (!av.free) data.coins -= b.price;
  data.bikes.owned.push(id);
  data.bikes.selected = id;
  return true;
}

/** Motos devenues gratuites (conditions de missions remplies) et pas encore possédées. */
export function newlyEarnedBikes(data) {
  return BIKES.filter((b) => b.missions && !data.bikes.owned.includes(b.id) && data.missions.done >= b.missions);
}

export const ownsItem = (data, slot, id) => findItem(slot, id).price === 0 || data.items.owned.includes(itemKey(slot, id));

/** Achète (si besoin) et équipe un objet. Renvoie 'equipped' | 'bought' | 'coins'. */
export function buyItem(data, slot, id) {
  if (ownsItem(data, slot, id)) {
    data.items.equipped[slot] = id;
    return 'equipped';
  }
  const it = findItem(slot, id);
  if (data.coins < it.price) return 'coins';
  data.coins -= it.price;
  data.items.owned.push(itemKey(slot, id));
  data.items.equipped[slot] = id;
  return 'bought';
}

export function buyStyle(data, styleId) {
  const st = STYLES.find((s) => s.id === styleId);
  const price = stylePrice(st, data.items.owned);
  if (data.coins < price) return 'coins';
  data.coins -= price;
  for (const [slot, id] of Object.entries(st.set)) {
    const key = itemKey(slot, id);
    if (findItem(slot, id).price > 0 && !data.items.owned.includes(key)) data.items.owned.push(key);
    data.items.equipped[slot] = id;
  }
  return price > 0 ? 'bought' : 'equipped';
}

export function styleEquipped(data, styleId) {
  const st = STYLES.find((s) => s.id === styleId);
  return Object.entries(st.set).every(([slot, id]) => (data.items.equipped[slot] || findItem(slot).id) === id);
}
