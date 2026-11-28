/* Neon Moto — utilitaires communs */
(function (NM) {
  'use strict';
  NM.TAU = Math.PI * 2;
  NM.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  NM.lerp = (a, b, t) => a + (b - a) * t;
  NM.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  NM.angNorm = (a) => {
    a = (a + Math.PI) % NM.TAU;
    if (a < 0) a += NM.TAU;
    return a - Math.PI;
  };
  NM.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  NM.hex = function (h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.replace(/./g, (c) => c + c);
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  NM.rgba = function (c, a) {
    const r = typeof c === 'string' ? NM.hex(c) : c;
    return 'rgba(' + (r[0] | 0) + ',' + (r[1] | 0) + ',' + (r[2] | 0) + ',' + a + ')';
  };
  NM.mix = function (a, b, t) {
    const x = typeof a === 'string' ? NM.hex(a) : a;
    const y = typeof b === 'string' ? NM.hex(b) : b;
    return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
  };
  NM.easeOutBack = (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  NM.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  NM.fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  /* Sauvegarde locale (tout est protégé : navigation privée, stockage bloqué…) */
  const KEY = 'neonmoto.v1';
  NM.store = {
    data: null,
    defaults() {
      return {
        levels: {},           // "w-l": { stars:[b,b,b], best, gems }
        bike: 0,
        infiniteBest: 0,
        infiniteDist: 0,
        settings: { music: true, sfx: true, quality: 'auto', shake: true },
      };
    },
    load() {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
      const def = this.defaults();
      this.data = Object.assign(def, d || {});
      this.data.settings = Object.assign(def.settings, (d && d.settings) || {});
      return this.data;
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignoré */ }
    },
    reset() { this.data = this.defaults(); this.save(); },
  };
})(globalThis.NM = globalThis.NM || {});
