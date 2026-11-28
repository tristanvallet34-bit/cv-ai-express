/**
 * PhysicsManager — monde de collision statique (les plateformes du circuit).
 *
 * Chaque plateforme est un polygone fermé décrit dans le sens horaire (axe Y vers le haut),
 * ce qui donne des normales extérieures (-dy, dx). Les segments sont rangés dans des
 * "seaux" de largeur fixe sur l'axe X pour que les requêtes restent en O(1)
 * même sur un circuit infini.
 */
const MARGIN = 1.4; // portée maximale d'une requête (rayon roue + suspension)

export class PhysicsWorld {
  constructor(bucket = 4) {
    this.bucket = bucket;
    this.map = new Map();
    this.hit = { d: 0, nx: 0, ny: 1, qx: 0, qy: 0, inside: false, solid: null };
  }

  /** solid = { poly:[{x,y}], skip:Set<index de segment à ignorer> } */
  addSolid(solid) {
    const pts = solid.poly;
    const n = pts.length;
    solid.segs = [];
    for (let i = 0; i < n; i++) {
      if (solid.skip && solid.skip.has(i)) continue;
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy;
      if (len2 < 1e-10) continue;
      const len = Math.sqrt(len2);
      const seg = { ax: a.x, ay: a.y, dx, dy, len2, nx: -dy / len, ny: dx / len, solid, keys: [] };
      const k0 = Math.floor((Math.min(a.x, b.x) - MARGIN) / this.bucket);
      const k1 = Math.floor((Math.max(a.x, b.x) + MARGIN) / this.bucket);
      for (let k = k0; k <= k1; k++) {
        let list = this.map.get(k);
        if (!list) this.map.set(k, (list = []));
        list.push(seg);
        seg.keys.push(k);
      }
      solid.segs.push(seg);
    }
  }

  removeSolid(solid) {
    for (const seg of solid.segs) {
      for (const k of seg.keys) {
        const list = this.map.get(k);
        if (!list) continue;
        const i = list.indexOf(seg);
        if (i >= 0) list.splice(i, 1);
        if (!list.length) this.map.delete(k);
      }
    }
    solid.segs = [];
  }

  /**
   * Point de surface le plus proche de (px,py) dans un rayon maxD.
   * Renvoie l'objet partagé this.hit (ne pas le conserver) ou null.
   * hit.d est la distance, hit.inside indique que le point est DANS la matière,
   * hit.(nx,ny) est la normale qui repousse le point vers l'extérieur.
   */
  query(px, py, maxD) {
    const list = this.map.get(Math.floor(px / this.bucket));
    if (!list) return null;
    let bd2 = maxD * maxD;
    let best = null;
    let bInterior = false;
    let bqx = 0;
    let bqy = 0;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      let t = ((px - s.ax) * s.dx + (py - s.ay) * s.dy) / s.len2;
      const interior = t > 0 && t < 1;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = s.ax + s.dx * t;
      const qy = s.ay + s.dy * t;
      const ex = px - qx;
      const ey = py - qy;
      const d2 = ex * ex + ey * ey;
      // À distance égale (coin), on préfère la projection à l'intérieur d'un segment.
      if (d2 < bd2 - 1e-9 || (best && d2 <= bd2 + 1e-9 && interior && !bInterior)) {
        bd2 = d2;
        best = s;
        bInterior = interior;
        bqx = qx;
        bqy = qy;
      }
    }
    if (!best) return null;
    const h = this.hit;
    const d = Math.sqrt(bd2);
    const side = (px - best.ax) * best.nx + (py - best.ay) * best.ny;
    h.inside = side < 0;
    h.d = d;
    h.qx = bqx;
    h.qy = bqy;
    h.solid = best.solid;
    if (d > 1e-5) {
      const sgn = h.inside ? -1 : 1;
      h.nx = ((px - bqx) / d) * sgn;
      h.ny = ((py - bqy) / d) * sgn;
    } else {
      h.nx = best.nx;
      h.ny = best.ny;
    }
    return h;
  }

  /** Distance signée (négative = dans la matière) + normale, pour un cercle de rayon r. */
  penetration(px, py, r, out) {
    const h = this.query(px, py, r + 0.35);
    if (!h) return false;
    const sd = h.inside ? -h.d : h.d;
    out.pen = r - sd;
    out.nx = h.nx;
    out.ny = h.ny;
    out.solid = h.solid;
    return out.pen > 0;
  }
}
