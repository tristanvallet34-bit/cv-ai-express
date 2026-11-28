/**
 * Ambiances visuelles. Le circuit traverse des zones successives ; à la frontière,
 * toutes les couleurs (ciel, soleil, ville, grille, piste) se fondent progressivement.
 * Les environnements complets (musique, décors dédiés, déblocage) arrivent à l'étape 8 :
 * on garde ici les mêmes noms pour une transition naturelle.
 */
import { clamp } from './util.js';

export const ZONE_LEN = 700;   // m par zone
const TRANS = 140;             // m de fondu entre deux zones

export const THEMES = [
  {
    name: 'NEON CITY',
    sky: [[5, 1, 15], [18, 5, 48], [42, 10, 74]], sun: [[255, 60, 200], [255, 140, 60]],
    far: [40, 10, 90], farEdge: [120, 60, 255], near: [18, 4, 44], nearEdge: [34, 232, 255],
    grid: [140, 60, 255], track: [34, 232, 255], landing: [255, 43, 214], fill: [16, 6, 40], shape: [120, 80, 255],
  },
  {
    name: 'SUNSET CIRCUIT',
    sky: [[22, 4, 34], [96, 22, 74], [214, 78, 66]], sun: [[255, 214, 90], [255, 80, 60]],
    far: [96, 26, 74], farEdge: [255, 120, 80], near: [42, 8, 42], nearEdge: [255, 170, 60],
    grid: [255, 90, 120], track: [255, 160, 70], landing: [196, 90, 255], fill: [32, 8, 30], shape: [255, 120, 90],
  },
  {
    name: 'CYBER TUNNEL',
    sky: [[0, 8, 12], [0, 30, 38], [0, 62, 64]], sun: [[60, 255, 200], [0, 120, 160]],
    far: [0, 42, 52], farEdge: [0, 255, 180], near: [0, 18, 24], nearEdge: [120, 255, 120],
    grid: [0, 255, 170], track: [90, 255, 170], landing: [255, 230, 80], fill: [0, 16, 22], shape: [0, 255, 200],
  },
  {
    name: 'DARK VOID',
    sky: [[0, 0, 0], [8, 6, 14], [20, 10, 28]], sun: [[255, 40, 80], [120, 0, 40]],
    far: [14, 10, 22], farEdge: [255, 40, 90], near: [6, 4, 10], nearEdge: [255, 255, 255],
    grid: [255, 40, 90], track: [240, 240, 255], landing: [255, 40, 90], fill: [8, 6, 14], shape: [255, 60, 110],
  },
  {
    name: 'HOLOGRAPHIC ZONE',
    sky: [[10, 6, 30], [40, 30, 92], [92, 62, 142]], sun: [[160, 255, 255], [255, 160, 255]],
    far: [50, 40, 112], farEdge: [160, 220, 255], near: [24, 16, 60], nearEdge: [255, 170, 255],
    grid: [170, 200, 255], track: [170, 240, 255], landing: [255, 150, 250], fill: [20, 14, 50], shape: [200, 220, 255],
  },
];

const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)).join(',');

/**
 * Ambiance (couleurs 'r,g,b' prêtes à l'emploi) à une distance donnée.
 * start : environnement de départ choisi dans le menu.
 */
export function themeAt(distance, start = 0) {
  const d = Math.max(0, distance);
  const zone = Math.floor(d / ZONE_LEN);
  const local = d - zone * ZONE_LEN;
  let t = clamp((local - (ZONE_LEN - TRANS)) / TRANS, 0, 1);
  t = t * t * (3 - 2 * t);
  const index = (start + zone) % THEMES.length;
  const a = THEMES[index];
  const b = THEMES[(index + 1) % THEMES.length];
  const out = { zone, index, next: (index + 1) % THEMES.length, name: a.name, blend: t, a, b };
  for (const k of Object.keys(a)) {
    if (typeof a[k] === 'string' || typeof a[k] === 'number') continue;
    out[k] = Array.isArray(a[k][0]) ? a[k].map((c, i) => mix(c, b[k][i], t)) : mix(a[k], b[k], t);
  }
  return out;
}
