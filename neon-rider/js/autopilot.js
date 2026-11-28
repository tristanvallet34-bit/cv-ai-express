/**
 * Pilote automatique : fait rouler la moto en arrière-plan des menus (mode démo)
 * et sert aux tests pour prouver que les sauts sont franchissables et les figures réalisables.
 *  - au décollage, il prolonge la trajectoire balistique jusqu'à la piste pour estimer le temps de vol ;
 *  - si le temps suffit, il lance un backflip et freine la rotation à temps ;
 *  - sinon (et en fin de figure), il aligne la moto sur la pente de réception.
 */
import { PHYS } from './config.js';

export function makeAutopilot({ flips = true } = {}) {
  let plan = false;
  return function spin(bike, track) {
    if (!bike.airborne) { plan = false; return 0; }
    const d = bike.def;
    const g = PHYS.gravity;
    let timeLeft = 3;
    for (let t = 0; t < 3; t += 0.02) {
      const gy = track.surfaceY(bike.x + bike.vx * t);
      if (gy != null && bike.y + bike.vy * t - 0.5 * g * t * t < gy + 0.8) { timeLeft = t; break; }
    }
    const rot = bike.airRotation;
    const need = Math.max(1.0, (Math.PI * 2) / d.airSpinMax + d.airSpinMax / (2 * d.airSpinAccel) + 0.12);
    if (flips && rot < 0.1 && bike.airTime < 0.2 && timeLeft > need) plan = true;
    const brake = (bike.w * bike.w) / (2 * d.airSpinAccel) + 0.25;
    if (plan && rot < Math.PI * 2 - brake) return 1;
    const look = 0.4 * bike.vx;
    const a = track.surfaceY(bike.x + look - 0.8);
    const b = track.surfaceY(bike.x + look + 0.8);
    const target = a == null || b == null ? 0 : Math.atan2(b - a, 1.6);
    const err = Math.atan2(Math.sin(bike.a - target), Math.cos(bike.a - target));
    return Math.max(-1, Math.min(1, -err * 2.5 - bike.w * 0.35));
  };
}
