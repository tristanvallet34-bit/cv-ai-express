/**
 * Tests de simulation sans navigateur : on fait rouler la moto sur des circuits générés
 * et on vérifie que la physique reste stable et que le circuit est franchissable.
 *   node tests/sim.test.js
 */
import { PHYS, BASE_BIKE, cruiseSpeed } from '../js/config.js';
import { PhysicsWorld } from '../js/physics.js';
import { Track } from '../js/track.js';
import { Bike } from '../js/bike.js';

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
        stats.lands++;
        stats.maxAir = Math.max(stats.maxAir, e.airTime);
        stats.flipsDone += Math.floor(Math.abs(e.rotation) / (Math.PI * 2) + 0.25);
        if (e.angle > 1.2) stats.badLands++;
      }
      if (e.type === 'takeoff') stats.takeoffs++;
    }
    bike.events.length = 0;
    if (bike.bodyHit) stats.bodyHits++;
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
  const groundAngle = (track, x) => {
    const a = track.surfaceY(x - 0.8);
    const b = track.surfaceY(x + 0.8);
    return a == null || b == null ? 0 : Math.atan2(b - a, 1.6);
  };
  let totalFlips = 0;
  let totalLands = 0;
  let totalBad = 0;
  for (const seed of [3, 8, 21, 77, 500]) {
    let plan = false;
    const s = ride(seed, 120, (bike) => {
      const track = ride.track;
      if (!bike.airborne) { plan = false; return 0; }
      // Temps de vol restant : on prolonge la trajectoire balistique jusqu'à la piste.
      let timeLeft = 3;
      for (let t = 0; t < 3; t += 0.02) {
        const x = bike.x + bike.vx * t;
        const y = bike.y + bike.vy * t - 11 * t * t;
        const gy = track.surfaceY(x);
        if (gy != null && y < gy + 0.8) { timeLeft = t; break; }
      }
      const rot = bike.airRotation;
      if (rot < 0.1 && bike.airTime < 0.2 && timeLeft > 1.0) plan = true;
      // On arrête de tourner en tenant compte de la distance de freinage angulaire.
      const brake = (bike.w * bike.w) / (2 * BASE_BIKE.airSpinAccel) + 0.25;
      if (plan && rot < Math.PI * 2 - brake) return 1;
      const target = groundAngle(track, bike.x + bike.vx * Math.min(timeLeft, 0.4));
      const err = Math.atan2(Math.sin(bike.a - target), Math.cos(bike.a - target));
      return Math.max(-1, Math.min(1, -err * 2.5 - bike.w * 0.35));
    });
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

if (failures) { console.error(`\n${failures} échec(s)`); process.exit(1); }
console.log('\nTous les tests passent.');
