/**
 * Ambiances visuelles. Le circuit traverse des zones successives ; à la frontière,
 * toutes les couleurs (ciel, soleil, ville, grille, piste) se fondent progressivement.
 * Les environnements complets (musique, décors dédiés, déblocage) arrivent à l'étape 8 :
 * on garde ici les mêmes noms pour une transition naturelle.
 */
import { clamp } from './util.js';

export const ZONE_LEN = 700;   // m par zone
const TRANS = 140;             // m de fondu entre deux zones

/**
 * deco    : décor de fond propre à l'environnement (dessiné par le Renderer)
 * ambient : particules d'ambiance qui flottent à l'écran
 */
export const THEMES = [
  {
    name: 'NEON CITY', deco: 'city', ambient: 'rain',
    sky: [[5, 1, 15], [18, 5, 48], [42, 10, 74]], sun: [[255, 60, 200], [255, 140, 60]],
    far: [40, 10, 90], farEdge: [120, 60, 255], near: [18, 4, 44], nearEdge: [34, 232, 255],
    grid: [140, 60, 255], track: [34, 232, 255], landing: [255, 43, 214], fill: [16, 6, 40], shape: [120, 80, 255],
  },
  {
    name: 'CYBER TUNNEL', deco: 'tunnel', ambient: 'bits',
    sky: [[0, 8, 12], [0, 26, 34], [0, 52, 56]], sun: [[60, 255, 200], [0, 120, 160]],
    far: [0, 42, 52], farEdge: [0, 255, 180], near: [0, 18, 24], nearEdge: [120, 255, 120],
    grid: [0, 255, 170], track: [90, 255, 170], landing: [255, 230, 80], fill: [0, 16, 22], shape: [0, 255, 200],
  },
  {
    name: 'DIGITAL SPACE', deco: 'space', ambient: 'stars',
    sky: [[2, 2, 12], [8, 10, 40], [24, 18, 70]], sun: [[120, 160, 255], [40, 60, 160]],
    far: [20, 24, 70], farEdge: [120, 160, 255], near: [10, 10, 34], nearEdge: [170, 140, 255],
    grid: [100, 120, 255], track: [140, 180, 255], landing: [255, 120, 220], fill: [8, 8, 30], shape: [150, 170, 255],
  },
  {
    name: 'ELECTRIC FACTORY', deco: 'factory', ambient: 'sparks',
    sky: [[10, 6, 4], [34, 18, 12], [70, 34, 18]], sun: [[255, 190, 60], [255, 90, 30]],
    far: [48, 26, 18], farEdge: [255, 150, 60], near: [24, 12, 8], nearEdge: [255, 210, 80],
    grid: [255, 140, 50], track: [255, 200, 70], landing: [80, 220, 255], fill: [22, 12, 8], shape: [255, 170, 70],
  },
  {
    name: 'CRYSTAL WORLD', deco: 'crystal', ambient: 'shards',
    sky: [[4, 10, 24], [14, 34, 70], [40, 80, 120]], sun: [[200, 255, 255], [120, 200, 255]],
    far: [20, 50, 90], farEdge: [170, 240, 255], near: [10, 26, 50], nearEdge: [210, 170, 255],
    grid: [140, 220, 255], track: [180, 245, 255], landing: [230, 150, 255], fill: [8, 20, 40], shape: [190, 240, 255],
  },
  {
    name: 'DARK VOID', deco: 'void', ambient: 'dust',
    sky: [[0, 0, 0], [6, 4, 10], [16, 8, 22]], sun: [[255, 40, 80], [120, 0, 40]],
    far: [14, 10, 22], farEdge: [255, 40, 90], near: [6, 4, 10], nearEdge: [255, 255, 255],
    grid: [255, 40, 90], track: [240, 240, 255], landing: [255, 40, 90], fill: [8, 6, 14], shape: [255, 60, 110],
  },
  {
    name: 'SUNSET CIRCUIT', deco: 'sunset', ambient: 'embers',
    sky: [[22, 4, 34], [96, 22, 74], [214, 78, 66]], sun: [[255, 214, 90], [255, 80, 60]],
    far: [96, 26, 74], farEdge: [255, 120, 80], near: [42, 8, 42], nearEdge: [255, 170, 60],
    grid: [255, 90, 120], track: [255, 160, 70], landing: [196, 90, 255], fill: [32, 8, 30], shape: [255, 120, 90],
  },
  {
    name: 'HOLOGRAPHIC ZONE', deco: 'holo', ambient: 'bits',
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
    if (typeof a[k] === 'string') continue;
    out[k] = Array.isArray(a[k][0]) ? a[k].map((c, i) => mix(c, b[k][i], t)) : mix(a[k], b[k], t);
  }
  return out;
}
