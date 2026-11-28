/**
 * Tests de simulation sans navigateur : on fait rouler la moto sur des circuits générés
 * et on vérifie que la physique reste stable et que le circuit est franchissable.
 *   node tests/sim.test.js
 */
import { PHYS, BASE_BIKE, cruiseSpeed } from '../js/config.js';
import { PhysicsWorld } from '../js/physics.js';
import { Track } from '../js/track.js';
import { Bike } from '../js/bike.js';
import { Score, evaluateLanding } from '../js/score.js';
import { makeAutopilot } from '../js/autopilot.js';
import { BIKES, bikeDef, resolveLook, STYLES, stylePrice } from '../js/data.js';
import { SaveManager, defaultProfile } from '../js/save.js';
import * as P from '../js/progression.js';
import * as M from '../js/missions.js';
import * as R from '../js/rewards.js';

let failures = 0;
const check = (cond, msg) => {
  if (!cond) { failures++; console.error('  ✗ ' + msg); } else console.log('  ✓ ' + msg);
};

/** Fait rouler une moto `seconds` secondes ; policy(bike,t) renvoie la commande de rotation. */
function ride(seed, seconds, policy = () => 0) {
  let trackRef = null;
  const world = new PhysicsWorld();
  const track = new Track(world, seed);
  trackRef = track;
  ride.track = track;
  const bike = new Bike(BASE_BIKE);
  bike.reset(0, 0.9);
  const stats = { minClear: Infinity, maxSpeed: 0, fell: false, bodyHits: 0, lands: 0, takeoffs: 0, maxAir: 0, flipsDone: 0, badLands: 0, t: 0 };
  const steps = Math.round(seconds / PHYS.dt);
  for (let i = 0; i < steps; i++) {
    const t = i * PHYS.dt;
    track.update(bike.x + 160, bike.x - 60);
    bike.step(PHYS.dt, world, { spin: policy(bike, t), target: cruiseSpeed(bike.x) });
    for (const e of bike.events) {
      if (e.type === 'land') {
        if (ride.onLand && !bike.crash) ride.onLand(e);
        stats.lands++;
        stats.maxAir = Math.max(stats.maxAir, e.airTime);
        stats.flipsDone += Math.floor(Math.abs(e.rotation) / (Math.PI * 2) + 0.25);
        if (e.angle > 1.2) stats.badLands++;
      }
      if (e.type === 'takeoff') stats.takeoffs++;
    }
    bike.events.length = 0;
    if (bike.bodyHit) { stats.bodyHits++; if (ride.onScrape && !bike.crash) ride.onScrape(); }
    stats.maxSpeed = Math.max(stats.maxSpeed, bike.speed);
    if (!Number.isFinite(bike.x + bike.y + bike.a)) { stats.fell = true; stats.nan = true; break; }
    if (bike.y < track.killY(bike.x)) { stats.fell = true; break; }
    if (bike.crash) { stats.crashed = bike.crash.cause; stats.crashX = bike.x; break; }
    if (i % 1200 === 0) {
      if (stats.lastX != null && bike.x - stats.lastX < 5) { stats.fell = true; stats.stuck = true; break; }
      stats.lastX = bike.x;
    }
    stats.t = t;
  }
  stats.distance = bike.x;
  stats.bike = bike;
  return stats;
}

console.log('Étape 1-2 — physique et circuit');
{
  // Sur du plat : la moto se stabilise sur ses roues à la vitesse de croisière.
  const world = new PhysicsWorld();
  world.addSolid({ poly: [{ x: -50, y: 0 }, { x: 5000, y: 0 }, { x: 5000, y: -1 }, { x: -50, y: -1 }] });
  const bike = new Bike(BASE_BIKE);
  bike.reset(0, 1.5);
  for (let i = 0; i < 240 * 6; i++) bike.step(PHYS.dt, world, { spin: 0, target: 13 });
  check(bike.grounded, 'la moto repose sur ses roues');
  check(Math.abs(bike.a) < 0.05, `elle reste à plat (angle ${bike.a.toFixed(3)} rad)`);
  check(Math.abs(bike.vx - 13) < 0.5, `elle atteint la vitesse de croisière (${bike.vx.toFixed(2)} m/s)`);
  const rideH = bike.y - (BASE_BIKE.wheelR - BASE_BIKE.wheelY);
  check(rideH < 0 && rideH > -BASE_BIKE.suspMax, `la suspension est en appui sans talonner (${rideH.toFixed(3)} m)`);
}
for (const seed of [1, 7, 42, 1234, 99]) {
  const s = ride(seed, 90);
  const ok = !s.nan && !s.stuck && (!s.fell || s.crashed) && (s.crashed || s.distance > 1000);
  check(ok, `graine ${seed} : sans commande, la moto roule sans bloquer ni diverger (${s.distance.toFixed(0)} m${s.crashed ? ', crash : ' + s.crashed : ''})`);
  check(!s.crashed || s.crashX > 250, `graine ${seed} : pas de crash inévitable dans la zone de démarrage`);
  check(s.maxSpeed < 40, `graine ${seed} : vitesse plausible (max ${s.maxSpeed.toFixed(1)} m/s)`);
}

console.log('Étape 3 — sauts et rotations');
{
  // Rotation progressive : la vitesse angulaire monte puis se conserve partiellement.
  const world = new PhysicsWorld();
  const bike = new Bike(BASE_BIKE);
  bike.reset(0, 50);
  bike.step(PHYS.dt, world, { spin: 1, target: 0 });
  const w1 = bike.w;
  for (let i = 0; i < 60; i++) bike.step(PHYS.dt, world, { spin: 1, target: 0 });
  check(w1 > 0 && w1 < 0.5, `la rotation ne démarre pas instantanément (${w1.toFixed(2)} rad/s après 1 pas)`);
  check(bike.w > 5, `elle accélère progressivement (${bike.w.toFixed(2)} rad/s après 0,25 s)`);
  const wHeld = bike.w;
  for (let i = 0; i < 120; i++) bike.step(PHYS.dt, world, { spin: 0, target: 0 });
  check(bike.w > wHeld * 0.4 && bike.w < wHeld, `au relâchement, une partie de l'élan est conservée (${bike.w.toFixed(2)} rad/s)`);
}
{
  // Pilote automatique : backflip si le saut est assez haut, puis remise à plat pour la réception.
  let totalFlips = 0;
  let totalLands = 0;
  let totalBad = 0;
  for (const seed of [3, 8, 21, 77, 500]) {
    const pilot = makeAutopilot();
    const s = ride(seed, 120, (bike) => pilot(bike, ride.track));
    totalFlips += s.flipsDone;
    totalLands += s.lands;
    totalBad += s.badLands;
    check(!s.fell && !s.crashed, `graine ${seed} : pilote auto, aucun crash ni saut infranchissable (${s.distance.toFixed(0)} m, vol max ${s.maxAir.toFixed(2)} s)`);
  }
  check(totalFlips >= 5, `des flips complets sont réalisables (${totalFlips} réussis)`);
  check(totalBad <= totalLands * 0.1, `les réceptions sont propres (${totalBad} mauvaises sur ${totalLands})`);
}

console.log('Étape 4 — collisions et crashs');
{
  const flatWorld = () => {
    const w = new PhysicsWorld();
    w.addSolid({ poly: [{ x: -50, y: 0 }, { x: 500, y: 0 }, { x: 500, y: -1 }, { x: -50, y: -1 }] });
    return w;
  };
  const drop = (angle, height, spin = 0) => {
    const world = flatWorld();
    const bike = new Bike(BASE_BIKE);
    bike.reset(0, height);
    bike.a = angle;
    bike.vx = 8;
    for (let i = 0; i < 240 * 3 && !bike.crash; i++) bike.step(PHYS.dt, world, { spin, target: 10 });
    return bike;
  };
  check(drop(Math.PI, 4).crash?.cause === 'head', 'à l\'envers : le casque touche, crash');
  check(drop(0.15, 3).crash === null, 'réception presque à plat : pas de crash');
  check(drop(-0.5, 3).crash === null, 'réception nez légèrement en bas (~30°) : pas de crash');
  const steep = drop(-1.45, 3);
  check(steep.crash !== null, `réception trop inclinée (~83°) : crash (${steep.crash?.cause})`);
  const s = ride(5, 60, (bike) => (bike.airborne ? 1 : 0)); // tourne sans jamais s'arrêter
  check(!!s.crashed, `rotation non maîtrisée : la moto finit par crasher (${s.crashed})`);
  check(!s.stuck, 'la moto ne reste jamais coincée sans crash');
}

console.log('Étape 5 — score et figures');
{
  const TAU = Math.PI * 2;
  const L = (o) => ({ rotation: 0, airTime: 0.5, angle: 0.05, ...o });
  const names = (e) => evaluateLanding(e).tricks.map((t) => t.name);
  check(names(L({ rotation: TAU - 0.3, airTime: 1 })).includes('BACKFLIP'), 'un tour de 343° vers l\'arrière = BACKFLIP');
  check(names(L({ rotation: -2 * TAU })).includes('DOUBLE FRONTFLIP'), 'deux tours vers l\'avant = DOUBLE FRONTFLIP');
  check(names(L({ rotation: 3 * TAU })).includes('TRIPLE BACKFLIP'), 'trois tours = TRIPLE BACKFLIP');
  check(!names(L({ rotation: 4.5 })).some((n) => n.includes('FLIP')), 'un demi-tour ne compte pas comme flip');
  check(names(L({ rotation: 0.2, max: 3.6, min: 0 })).includes('ROTATION INVERSÉE'), 'aller-retour de plus de 180° = ROTATION INVERSÉE');
  check(names(L({ airTime: 1.3 })).includes('INSANE AIR'), 'vol de 1,3 s = INSANE AIR');
  check(names(L({ rotation: TAU, angle: 0.05 })).includes('PERFECT FLIP'), 'flip réceptionné à plat = PERFECT FLIP');
  check(names(L({ airTime: 0.7, angle: 0.2 })).includes('CLEAN LANDING'), 'réception à ~11° = CLEAN LANDING');
  check(names(L({ airTime: 0.2, angle: 0.05 })).length === 0, 'une petite bosse ne donne pas de figure');
  const from = { kind: 'kicker' };
  const to = { kind: 'landing' };
  check(names(L({ from, to })).includes('GAP'), 'vide franchi = GAP');

  const sc = new Score(0);
  sc.land(L({ rotation: TAU, airTime: 1 }));
  const first = sc.trickPts;
  sc.land(L({ rotation: TAU, airTime: 1 }));
  check(sc.multiplier === 3 && sc.trickPts - first === first * 2, `le combo multiplie les points (×${sc.multiplier}, ${first} puis ${sc.trickPts - first})`);
  sc.land(L({ angle: 0.8, airTime: 0.9 }));
  check(sc.multiplier === 1 && sc.feed.some((f) => f.text === 'COMBO PERDU'), 'réception sale : combo perdu');
  sc.land(L({ rotation: TAU, airTime: 1 }));
  sc.update(7, 0);
  check(sc.multiplier === 1, 'le combo expire après 6 s sans figure');
  sc.update(0.016, 120);
  check(sc.distancePts === 120 && sc.total === Math.floor(120 + sc.trickPts), 'la distance compte dans le score (1 pt/m)');
  check(sc.display < sc.total, 'le score affiché monte progressivement');
  const rec = new Score(100);
  rec.update(0.016, 150);
  check(rec.feed.some((f) => f.kind === 'record'), 'record battu en cours de partie : annonce animée');
  check(rec.finish() === true && rec.best === 150, 'fin de partie : nouveau record enregistré');

  // Partie complète du pilote automatique : le score doit refléter ses figures.
  const game = new Score(0);
  ride.onLand = (e) => game.land(e, 0);
  ride.onScrape = () => game.scrape();
  const pilot = makeAutopilot();
  const s = ride(21, 90, (bike) => pilot(bike, ride.track));
  ride.onLand = ride.onScrape = null;
  game.update(0, s.distance);
  check(!s.crashed && game.stats.flips >= 5, `pilote auto : ${game.stats.flips} flips, ${game.stats.perfects} réceptions parfaites, combo max ×${game.stats.maxCombo}, score ${game.total}`);
  check(game.stats.maxCombo >= 3, 'des combos s\'enchaînent dans une vraie partie');
}

console.log('Étape 8 — motos et progression');
{
  // Chaque moto reste pilotable : le pilote automatique enchaîne sauts et flips sans crash.
  for (const b of BIKES) {
    const def = bikeDef(b.id);
    let ok = true;
    let flips = 0;
    let coins = 0;
    for (const seed of [21, 77]) {
      const world = new PhysicsWorld();
      const track = new Track(world, seed, { speedMul: def.speedMul });
      const bike = new Bike(def);
      const pilot = makeAutopilot();
      bike.reset(0, 0.9);
      for (let i = 0; i < 240 * 60; i++) {
        track.update(bike.x + 160, bike.x - 60);
        bike.step(PHYS.dt, world, { spin: pilot(bike, track), target: cruiseSpeed(bike.x) * def.speedMul });
        for (const e of bike.events) if (e.type === 'land') flips += Math.floor((Math.abs(e.rotation) + 0.5) / (Math.PI * 2));
        bike.events.length = 0;
        if (i % 4 === 0) {
          for (const c of track.coins) {
            if (!c.taken && Math.hypot(c.x - bike.x, c.y - bike.y - 0.4) < 2.2) { c.taken = true; coins++; }
          }
        }
        if (bike.crash || bike.y < track.killY(bike.x)) { ok = false; break; }
      }
    }
    check(ok && flips >= 4, `${b.name.padEnd(11)} : 2 parties sans crash, ${flips} flips, ${coins} pièces ramassées`);
  }

  const d = defaultProfile();
  check(d.bikes.owned.length === 1 && d.coins === 0, 'nouveau profil : une moto, zéro pièce');
  check(!P.buyBike(d, 'volt'), 'impossible d\'acheter sans pièces ni niveau');
  d.coins = 5000;
  check(!P.buyBike(d, 'nova') && P.bikeAvailability(d, 'nova').reason === 'level', 'les motos avancées demandent un niveau');
  d.level = 2;
  check(P.buyBike(d, 'volt') && d.coins === 4100 && d.bikes.selected === 'volt', 'achat de VOLT : 900 pièces débitées, moto sélectionnée');
  check(P.bikeAvailability(d, 'glitch').reason === 'missions', 'GLITCH se débloque par les missions');
  d.missions.done = 20;
  check(P.newlyEarnedBikes(d).some((b) => b.id === 'glitch'), '20 missions terminées : GLITCH est offerte');
  const ups = P.addXp(d, P.xpForLevel(2) + P.xpForLevel(3) + 10);
  check(d.level === 4 && ups.length === 2 && d.xp === 10, `l'XP fait monter de niveau (niv. ${d.level}, bonus ${ups.map((u) => u.coins).join('+')} pièces)`);
  const before = d.coins;
  check(P.buyItem(d, 'paint', 'gold') === 'bought' && d.coins === before - 300 && d.items.equipped.paint === 'gold', 'achat d\'une peinture : débitée et équipée');
  check(P.buyItem(d, 'paint', 'default') === 'equipped', 'les objets gratuits s\'équipent sans achat');
  const st = STYLES[0];
  const price = stylePrice(st, d.items.owned);
  check(price > 0 && P.buyStyle(d, st.id) === 'bought' && P.styleEquipped(d, st.id), `style ${st.name} : ${price} pièces, tous les objets équipés`);
  check(stylePrice(st, d.items.owned) === 0, 'un style possédé ne coûte plus rien');
  const look = resolveLook('volt', d.items.equipped);
  check(look.color === '#ff2bd6' && look.trail === 'lightning', 'l\'apparence combine la moto et la personnalisation');
  const run = { coins: 30, distance: 820, figures: 4, score: 3000, newRecord: true };
  d.boosts.doubler = 1;
  const c0 = d.coins;
  const r = P.runRewards(d, run);
  check(r.coins === (30 + 16 + 8 + 25) * 2 && d.coins - c0 >= r.coins && d.boosts.doubler === 0, `gains de fin de partie : ${r.coins} pièces (doubleur consommé), ${r.xp} XP`);

  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  storage.setItem('neonrider.best', '640');
  const sm = new SaveManager(storage);
  check(sm.data.best.distance === 640, 'migration des anciens records');
  sm.data.coins = 77;
  sm.data.settings.music = 0.2;
  sm.save();
  const sm2 = new SaveManager(storage);
  check(sm2.data.coins === 77 && sm2.data.settings.music === 0.2, 'la sauvegarde est rechargée à l\'identique');
  sm2.reset();
  check(sm2.data.coins === 0 && sm2.data.settings.music === 0.2, 'réinitialisation : progression effacée, réglages conservés');
}

console.log('Étape 9 — missions et récompenses');
{
  let seed = 1;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const d = defaultProfile();
  M.refill(d, rng);
  const types = d.missions.active.map((m) => m.type);
  check(types.length === 3 && new Set(types).size === 3, `3 missions actives, toutes différentes (${types.join(', ')})`);
  d.missions.active = [
    { id: 90, type: 'distance_run', target: 500, progress: 0, reward: { coins: 60, xp: 50 }, done: false },
    { id: 91, type: 'flips_total', target: 5, progress: 0, reward: { coins: 60, xp: 50 }, done: false },
    { id: 92, type: 'runs', target: 2, progress: 0, reward: { coins: 60, xp: 50 }, done: false },
  ];
  M.applyRun(d, { distance: 320, flips: 3 });
  M.applyRun(d, { distance: 410, flips: 1 });
  const [dist, flips, runs] = d.missions.active;
  check(dist.progress === 410 && !dist.done, 'mission « en une partie » : on garde le meilleur résultat (410/500)');
  check(flips.progress === 4, 'mission cumulée : les flips s\'additionnent (4/5)');
  check(runs.done, 'mission « jouer 2 parties » accomplie');
  const done = M.applyRun(d, { distance: 650, flips: 2 });
  check(done.length === 2 && dist.done && flips.done, 'les missions accomplies sont signalées en fin de partie');
  const c0 = d.coins;
  const m = M.claim(d, 90, rng);
  check(m && d.coins === c0 + 60 && d.missions.done === 1 && d.missions.active.length === 3, 'récupérer une mission : pièces versées, mission remplacée');
  check(M.claim(d, 999) === null, 'impossible de récupérer une mission inconnue');
  d.missions.done = 15;
  d.missions.active = [];
  M.refill(d, rng);
  const tiers = d.missions.active.map((x) => x.reward.coins);
  check(tiers.every((c) => c >= 60 + 3 * 45 || c === 200), `les missions deviennent plus exigeantes avec la progression (récompenses ${tiers.join(', ')})`);
  d.missions.active = [{ id: 1, type: 'unlock_bike', target: 1, progress: 0, reward: { coins: 200, xp: 50 }, done: false }];
  check(M.bikeUnlocked(d).length === 1, 'mission « débloquer une moto » validée au déblocage');
  check(M.missionText({ type: 'distance_run', target: 800 }).includes('800'), 'texte de mission : « ' + M.missionText({ type: 'distance_run', target: 800 }) + ' »');

  const p = defaultProfile();
  const day = (n) => new Date(2026, 10, n, 12);
  check(R.dailyState(p, day(1)).canClaim, 'récompense du jour disponible au premier lancement');
  const r1 = R.claimDaily(p, day(1));
  check(r1.day === 1 && p.coins === 50 && !R.dailyState(p, day(1)).canClaim, 'jour 1 : 50 pièces, une seule fois par jour');
  R.claimDaily(p, day(2));
  R.claimDaily(p, day(3));
  const r4 = R.claimDaily(p, day(4));
  check(r4.day === 4 && p.boosts.doubler === 1, 'jour 4 : pièces + doubleur pour la prochaine partie');
  R.claimDaily(p, day(5));
  R.claimDaily(p, day(6));
  const r7 = R.claimDaily(p, day(7));
  check(r7.day === 7 && r7.item && p.items.owned.includes(`${r7.item.slot}:${r7.item.id}`), `jour 7 : objet offert (${r7.item && r7.item.id})`);
  check(R.claimDaily(p, day(8)).day === 1, 'après le jour 7, le cycle recommence');
  check(R.dailyState(p, day(11)).day === 1 && R.dailyState(p, day(11)).streak === 0, 'un jour manqué : la série repart à zéro');
}

if (failures) { console.error(`\n${failures} échec(s)`); process.exit(1); }
console.log('\nTous les tests passent.');
