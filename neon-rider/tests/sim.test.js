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
  const world = new PhysicsWorld();
  const track = new Track(world, seed);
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
  check(!s.fell && !s.nan, `graine ${seed} : 90 s sans tomber ni diverger (${s.distance.toFixed(0)} m, ${s.takeoffs} décollages)`);
  check(s.maxSpeed < 40, `graine ${seed} : vitesse plausible (max ${s.maxSpeed.toFixed(1)} m/s)`);
}

if (failures) { console.error(`\n${failures} échec(s)`); process.exit(1); }
console.log('\nTous les tests passent.');
