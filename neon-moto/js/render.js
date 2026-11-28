/* Neon Moto — rendu Canvas 2D : néon, parallaxe, motos, particules, effets */
(function (NM) {
  'use strict';
  const TAU = NM.TAU;

  /* Silhouettes des motos (x vers l'avant, y vers le bas ; roues en (±28, 14)) */
  const MODELS = {
    sport: {
      lines: [[-30, -6, -14, -8, -4, -14, 8, -16, 16, -12, 24, -20, 31, -10, 22, 2, 10, 8, -6, 8, -14, 0, -30, -6],
        [-28, 14, -6, 8], [22, -14, 28, 14], [15, -22, 22, -20], [-8, 10, -27, 3]],
      circles: [],
    },
    cross: {
      lines: [[-35, -15, -12, -9, 4, -14, 14, -16, 20, -24], [-6, 0, 8, 0, 10, 10, -4, 12, -6, 0],
        [-28, 14, -4, 6], [20, -22, 28, 14], [20, -6, 35, -4], [12, -26, 22, -24], [-10, 8, -24, -10]],
      circles: [],
    },
    cafe: {
      lines: [[-30, -8, -12, -8, -10, -14, 6, -16, 14, -10, 16, 0, 4, 10, -8, 8, -30, -8],
        [-28, 14, -6, 8], [18, -14, 28, 14], [12, -18, 22, -16], [-6, 12, -28, 8]],
      circles: [[22, -10, 5]],
    },
    chopper: {
      lines: [[-32, -4, -18, -2, -8, -12, 6, -14, 10, -6, 2, 8, -10, 8, -32, -4],
        [-28, 14, -10, 8], [8, -22, 28, 14], [8, -22, 5, -38, 13, -38], [-32, -4, -34, -26], [-6, 10, -34, 8]],
      circles: [[14, -18, 4]],
    },
    trial: {
      lines: [[-28, 14, -4, 4, 16, -14, 22, -20], [-4, 4, -16, -12, 16, -14], [18, -16, 28, 14], [14, -24, 24, -22],
        [-4, 4, 4, 6, 6, 12, -6, 12, -4, 4]],
      circles: [],
    },
    hyper: {
      lines: [[-35, -12, -16, -8, -4, -16, 10, -18, 24, -16, 35, -6, 26, 4, 10, 8, -6, 8, -16, 0, -35, -12],
        [-28, 14, -6, 8], [24, -14, 28, 14], [30, -4, 38, 0], [-10, 9, -30, 0], [14, -22, 22, -18]],
      circles: [],
    },
  };
  NM.MODELS = MODELS;

  class Renderer {
    constructor(canvas) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.quality = 'auto';
      this.t = 0;
      const r = NM.rng(7);
      this.stars = Array.from({ length: 140 }, () => ({ x: r(), y: r() * 0.75, s: 0.5 + r() * 1.6, p: r() * TAU }));
      this.shapes = Array.from({ length: 16 }, () => ({ x: r(), y: 0.1 + r() * 0.7, s: 20 + r() * 70, k: (r() * 3) | 0, rot: r() * TAU, sp: (r() - 0.5) * 0.6, par: 0.15 + r() * 0.35 }));
      this.mtn = [0, 1].map((i) => { const ph = [r() * TAU, r() * TAU, r() * TAU]; return (x) => Math.sin(x * 0.0021 + ph[0]) * 0.5 + Math.sin(x * 0.0053 + ph[1]) * 0.3 + Math.abs(Math.sin(x * 0.011 + ph[2])) * 0.25; });
      this.city = [];
      let x = 0;
      while (x < 4000) {
        const w = 60 + r() * 120, h = 80 + r() * 260;
        this.city.push({ x, w, h, win: r(), ant: r() < 0.25 });
        x += w + 8 + r() * 30;
      }
      this.cityLen = x;
      this.resize();
    }

    resize() {
      const W = window.innerWidth, H = window.innerHeight;
      const mobile = Math.min(W, H) < 600;
      const cap = this.quality === 'low' ? 1 : this.quality === 'high' ? 2 : mobile ? 1.6 : 2;
      this.dpr = Math.min(window.devicePixelRatio || 1, cap);
      this.W = W; this.H = H;
      this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr);
      this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
      this.base = Math.min(W / 1050, H / 600);
      if (W < H) this.base = Math.min(W / 560, H / 860);
      this.skyKey = null;
      const c = this.ctx;
      this.vig = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
      this.vig.addColorStop(0, 'rgba(0,0,0,0)'); this.vig.addColorStop(1, 'rgba(0,0,0,0.6)');
      const sc = document.createElement('canvas'); sc.width = 1; sc.height = 3;
      const sx = sc.getContext('2d'); sx.fillStyle = 'rgba(0,0,0,0.18)'; sx.fillRect(0, 0, 1, 1);
      this.scan = c.createPattern(sc, 'repeat');
    }

    skyFor(w) {
      const key = w.name + this.W + 'x' + this.H;
      if (this.skyKey === key) return;
      this.skyKey = key;
      const c = this.ctx, H = this.H, W = this.W;
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, w.sky[0]); g.addColorStop(0.55, w.sky[1]); g.addColorStop(1, w.sky[2]);
      this.skyGrad = g;
      this.sunCv = null;
      if (w.sun) {
        const R = Math.round(H * 0.3), cv = document.createElement('canvas');
        cv.width = cv.height = R * 2 + 4;
        const x = cv.getContext('2d');
        const sg = x.createLinearGradient(0, 0, 0, R * 2);
        sg.addColorStop(0, w.sun[0]); sg.addColorStop(1, w.sun[1]);
        x.fillStyle = sg; x.beginPath(); x.arc(R + 2, R + 2, R, 0, TAU); x.fill();
        x.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 9; i++) {
          const y = R * 1.0 + i * (R * 0.11), hh = 2 + i * 1.6;
          x.fillRect(0, y, R * 2 + 4, hh);
        }
        this.sunCv = cv;
      }
    }

    /* ================== image complète ================== */
    draw(g) {
      const c = this.ctx, W = this.W, H = this.H, w = g.world;
      this.t = g.time;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.globalCompositeOperation = 'source-over';
      this.skyFor(w);
      this.background(g);

      const cam = g.cam, s = this.base * cam.zoom;
      const flip = Math.abs(cam.flip) < 0.04 ? 0.04 * Math.sign(cam.flip || 1) : cam.flip;
      c.save();
      c.translate(W / 2 + cam.sx, H / 2 + cam.sy);
      c.rotate(cam.rot);
      c.scale(s, s * flip);
      c.translate(-cam.x, -cam.y);
      const hw = (W / 2) / s + 120, hh = (H / 2) / (s * Math.max(0.25, Math.abs(flip))) + 120;
      const view = { x0: cam.x - hw, x1: cam.x + hw, y0: cam.y - hh, y1: cam.y + hh };
      this.view = view;

      this.track(g.track, w, view, g);
      this.objects(g, view);
      this.trail(g);
      this.particles(g.parts, true);
      if (g.ragdoll) this.ragdoll(g.ragdoll, g.bikeDef);
      if (g.bike && !g.crashed) this.bike(g.bike, g.bikeDef, g.visual);
      this.particles(g.parts, false);
      c.restore();

      this.screenFx(g);
    }

    /* ================== décor ================== */
    background(g) {
      const c = this.ctx, W = this.W, H = this.H, w = g.world, cam = g.cam, s = this.base * cam.zoom;
      c.fillStyle = this.skyGrad; c.fillRect(0, 0, W, H);
      const camX = cam.x * s, camY = (cam.y - (g.track.startY || 0)) * s;
      const ac = w.accent;
      // étoiles
      for (const st of this.stars) {
        const span = W * 1.2;
        let x = (st.x * span - camX * 0.02) % span; if (x < 0) x += span;
        const a = 0.35 + 0.35 * Math.sin(this.t * 2 + st.p);
        c.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        c.fillRect(x - W * 0.1, st.y * H - camY * 0.02, st.s, st.s);
      }
      if (this.sunCv) {
        const sw = this.sunCv.width;
        c.globalCompositeOperation = 'lighter';
        const gl = c.createRadialGradient(W * 0.66, H * 0.5, sw * 0.2, W * 0.66, H * 0.5, sw * 1.1);
        gl.addColorStop(0, NM.rgba(w.sun[1], 0.35)); gl.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gl; c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'source-over';
        c.drawImage(this.sunCv, W * 0.66 - sw / 2, H * 0.5 - sw / 2 - camY * 0.015);
      }
      if (w.name === 'Void') this.voidLayer(g);
      const horizon = H * 0.66 - camY * 0.04;
      if (w.mountains) {
        for (let L = 0; L < 2; L++) {
          const par = L ? 0.16 : 0.07, f = this.mtn[L];
          const base = horizon + (L ? 10 : -4), amp = H * (L ? 0.16 : 0.24);
          c.beginPath(); c.moveTo(0, H);
          for (let x = -20; x <= W + 24; x += 24) c.lineTo(x, base - f(x + camX * par) * amp);
          c.lineTo(W + 24, H); c.closePath();
          c.fillStyle = NM.rgba(NM.mix(w.sky[1], w.mountains, L ? 0.35 : 0.2), 1); c.fill();
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = NM.rgba(L ? ac : w.c1, L ? 0.35 : 0.18); c.lineWidth = L ? 1.6 : 1.2;
          c.beginPath();
          for (let x = -20; x <= W + 24; x += 24) { const y = base - f(x + camX * par) * amp; x < 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
          c.stroke();
          c.globalCompositeOperation = 'source-over';
        }
      }
      if (w.name === 'Neon City') this.cityLayer(g, horizon, camX);
      if (w.grid) {
        c.fillStyle = NM.rgba(w.sky[0], 0.85); c.fillRect(0, horizon, W, H - horizon);
        c.globalCompositeOperation = 'lighter';
        const gc = w.grid, sp = 80, off = (camX * 0.5) % sp, vp = W / 2;
        c.lineWidth = 1;
        for (let i = -14; i <= 14; i++) {
          const dx = i * sp - off;
          c.strokeStyle = NM.rgba(gc, 0.22);
          c.beginPath(); c.moveTo(vp + dx * 0.12, horizon); c.lineTo(vp + dx * 2.4, H); c.stroke();
        }
        for (let k = 1; k < 9; k++) {
          const y = horizon + (H - horizon) * Math.pow(k / 8, 2.1);
          c.strokeStyle = NM.rgba(gc, 0.1 + k * 0.025);
          c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
        }
        const hg = c.createLinearGradient(0, horizon - 30, 0, horizon + 6);
        hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(1, NM.rgba(gc, 0.35));
        c.fillStyle = hg; c.fillRect(0, horizon - 30, W, 36);
        c.globalCompositeOperation = 'source-over';
      }
      // formes géométriques flottantes
      c.globalCompositeOperation = 'lighter';
      c.lineWidth = 1.5;
      for (const sh of this.shapes) {
        const span = W + 300;
        let x = (sh.x * span - camX * sh.par) % span; if (x < 0) x += span; x -= 150;
        const y = sh.y * H - camY * sh.par * 0.3;
        const rot = sh.rot + this.t * sh.sp, r = sh.s * (this.base * 1.1);
        c.strokeStyle = NM.rgba(sh.k === 1 ? ac : w.c1, 0.12 + sh.par * 0.25);
        c.beginPath();
        if (sh.k === 0) c.arc(x, y, r * 0.6, 0, TAU);
        else {
          const n = sh.k === 1 ? 3 : 4;
          for (let i = 0; i <= n; i++) { const a = rot + (i / n) * TAU; i ? c.lineTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6) : c.moveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6); }
        }
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    }

    cityLayer(g, horizon, camX) {
      const c = this.ctx, W = this.W, w = g.world, k = this.base * 1.1, par = 0.12;
      const len = this.cityLen * k;
      let off = (camX * par) % len; if (off < 0) off += len;
      c.fillStyle = '#0a0320';
      const strokes = [];
      for (let rep = 0; rep < 3; rep++) {
        for (const b of this.city) {
          const x = b.x * k - off + rep * len - len * 0.0;
          if (x > W || x + b.w * k < 0) continue;
          const h = b.h * k, y = horizon - h + 4;
          c.fillRect(x, y, b.w * k, h);
          strokes.push([x, y, b.w * k, h, b]);
        }
      }
      c.globalCompositeOperation = 'lighter';
      for (const [x, y, ww, h, b] of strokes) {
        c.strokeStyle = NM.rgba(b.win > 0.5 ? w.c1 : w.c2, 0.28); c.lineWidth = 1;
        c.strokeRect(x + 0.5, y + 0.5, ww, h);
        c.fillStyle = NM.rgba(b.win > 0.5 ? w.c1 : '#ffe7a0', 0.22);
        const cols = Math.max(1, (ww / (14 * k)) | 0), rows = Math.max(1, (h / (18 * k)) | 0);
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          if (((i * 7 + j * 13 + ((b.win * 100) | 0)) % 5) < 2) c.fillRect(x + 5 * k + i * 14 * k, y + 8 * k + j * 18 * k, 5 * k, 6 * k);
        }
        if (b.ant) {
          c.strokeStyle = NM.rgba(w.c2, 0.4); c.beginPath(); c.moveTo(x + ww / 2, y); c.lineTo(x + ww / 2, y - 30 * k); c.stroke();
          if (Math.sin(this.t * 3 + b.x) > 0) { c.fillStyle = '#ff3355'; c.fillRect(x + ww / 2 - 2, y - 32 * k, 4, 4); }
        }
      }
      c.globalCompositeOperation = 'source-over';
    }

    voidLayer(g) {
      const c = this.ctx, W = this.W, H = this.H, w = g.world;
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const r = (H * (0.25 + i * 0.16) + ((this.t * 30) % (H * 0.16)));
        c.strokeStyle = NM.rgba(i % 2 ? w.c2 : w.c1, 0.05 + 0.02 * (5 - i));
        c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(W * 0.5, H * 0.5, r * 1.4, r * 0.5, Math.sin(this.t * 0.2) * 0.2, 0, TAU); c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    }

    /* ================== piste ================== */
    chunkPaths(ch, w) {
      if (ch.p && ch.w === w) return;
      const P = ch.poly.pts, dir = ch.poly.flip ? -1 : 1, D = 2600;
      const line = new Path2D(), inner = new Path2D(), fill = new Path2D(), edge = new Path2D();
      line.moveTo(P[ch.i0].x, P[ch.i0].y);
      for (let i = ch.i0 + 1; i <= ch.i1; i++) line.lineTo(P[i].x, P[i].y);
      let run = null, innerOn = false;
      const flush = (a, b) => {
        if (b - a < 1) return;
        fill.moveTo(P[a].x, P[a].y);
        for (let i = a + 1; i <= b; i++) fill.lineTo(P[i].x, P[i].y);
        fill.lineTo(P[b].x, P[b].y + D * dir); fill.lineTo(P[a].x, P[a].y + D * dir); fill.closePath();
      };
      for (let i = ch.i0; i <= ch.i1; i++) {
        const p = P[i];
        if (!p.nf) {
          if (run === null) run = i;
          const ix = p.x - p.nx * 14, iy = p.y - p.ny * 14;
          innerOn ? inner.lineTo(ix, iy) : inner.moveTo(ix, iy); innerOn = true;
        } else {
          if (run !== null) flush(run, i - 1 + (P[i - 1] && !P[i - 1].nf ? 0 : 0));
          run = null; innerOn = false;
        }
      }
      if (run !== null) flush(run, ch.i1);
      if (ch.first) { const p = P[ch.i0]; edge.moveTo(p.x, p.y); edge.lineTo(p.x, p.y + 260 * dir); }
      if (ch.last) { const p = P[ch.i1]; edge.moveTo(p.x, p.y); edge.lineTo(p.x, p.y + 260 * dir); }
      ch.p = line; ch.inner = inner; ch.fill = fill; ch.edge = edge; ch.w = w;
      const k = 0.5 + 0.5 * Math.sin(ch.x0 / 2600);
      ch.col = NM.mix(w.c1, w.c2, k);
      ch.core = NM.rgba(NM.mix(ch.col, [255, 255, 255], 0.55), 1);
    }

    track(t, w, v, g) {
      const c = this.ctx;
      const vis = [];
      for (const ch of t.chunks) {
        if (ch.x1 < v.x0 || ch.x0 > v.x1) continue;
        if (ch.y1 < v.y0 - 2600 && !ch.poly.flip) continue;
        vis.push(ch);
        this.chunkPaths(ch, w);
      }
      c.fillStyle = w.ground;
      for (const ch of vis) c.fill(ch.fill);
      for (const p of t.patches) if (p.x1 > v.x0 && p.x0 < v.x1) c.fillRect(p.x0, p.y, p.x1 - p.x0, 2600);
      c.globalCompositeOperation = 'lighter';
      c.lineJoin = 'round'; c.lineCap = 'round';
      for (const ch of vis) {
        c.strokeStyle = NM.rgba(ch.col, 0.22); c.lineWidth = 1.5; c.stroke(ch.inner);
        c.strokeStyle = NM.rgba(ch.col, 0.3); c.lineWidth = 2; c.stroke(ch.edge);
      }
      const passes = this.quality === 'low' ? [[10, 0.16], [3, 1]] : [[22, 0.07], [10, 0.18], [4.5, 0.55], [2.2, 1]];
      for (const [lw, a] of passes) {
        c.lineWidth = lw;
        for (const ch of vis) {
          c.strokeStyle = a === 1 ? ch.core : NM.rgba(ch.col, a);
          c.stroke(ch.p);
        }
      }
      c.globalCompositeOperation = 'source-over';
    }

    glow(path, col, widths, core) {
      const c = this.ctx;
      c.globalCompositeOperation = 'lighter';
      const ws = widths || [9, 4];
      for (let i = 0; i < ws.length; i++) {
        c.lineWidth = ws[i]; c.strokeStyle = NM.rgba(col, i === 0 ? 0.16 : 0.4);
        c.stroke(path);
      }
      c.lineWidth = 1.8; c.strokeStyle = core || NM.rgba(NM.mix(col, [255, 255, 255], 0.6), 1);
      c.stroke(path);
      c.globalCompositeOperation = 'source-over';
    }

    /* ================== objets ================== */
    objects(g, v) {
      const c = this.ctx, t = this.t, w = g.world;
      for (const o of g.track.objects) {
        if (o.x < v.x0 - 300) continue;
        if (o.x > v.x1 + 300) break;
        switch (o.type) {
          case 'gem': {
            if (o.taken) break;
            const k = Math.cos(t * 3 + o.x * 0.01), bob = Math.sin(t * 2.5 + o.x) * 4;
            const p = new Path2D();
            p.moveTo(o.x, o.y - 13 + bob); p.lineTo(o.x + 9 * k, o.y + bob); p.lineTo(o.x, o.y + 13 + bob); p.lineTo(o.x - 9 * k, o.y + bob); p.closePath();
            c.fillStyle = NM.rgba('#7dfcff', 0.25); c.fill(p);
            this.glow(p, '#7dfcff', [10, 4]);
            break;
          }
          case 'spike': {
            const p = new Path2D(), d = o.dir;
            p.moveTo(o.x - 13, o.y); p.lineTo(o.x, o.y - 28 * d); p.lineTo(o.x + 13, o.y);
            c.fillStyle = 'rgba(255,30,70,0.25)'; c.fill(p);
            this.glow(p, '#ff2850', [12, 5]);
            break;
          }
          case 'boost': {
            const d = o.dir;
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = NM.rgba(w.accent, 0.12); c.fillRect(o.x, o.y - 26 * d, o.x1 - o.x, 22 * d);
            const n = Math.floor((o.x1 - o.x) / 38);
            for (let i = 0; i < n; i++) {
              const a = 0.25 + 0.75 * Math.max(0, Math.sin(i * 0.9 - t * 12));
              const x = o.x + 14 + i * 38, y = o.y - 12 * d;
              c.strokeStyle = NM.rgba(w.accent, a); c.lineWidth = 4;
              c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 12, y); c.lineTo(x, y + 9); c.stroke();
            }
            c.globalCompositeOperation = 'source-over';
            break;
          }
          case 'portal': case 'portalOut': {
            const col = o.type === 'portal' ? '#b45bff' : '#3dffb0';
            for (let i = 0; i < 3; i++) {
              const p = new Path2D();
              p.ellipse(o.x, o.y, 22 + i * 7, 46 + i * 9, 0, t * (2 + i) * (i % 2 ? -1 : 1), t * (2 + i) * (i % 2 ? -1 : 1) + TAU * 0.75);
              this.glow(p, col, [8, 3]);
            }
            const gr = c.createRadialGradient(o.x, o.y, 2, o.x, o.y, 50);
            gr.addColorStop(0, NM.rgba(col, 0.55)); gr.addColorStop(1, 'rgba(0,0,0,0)');
            c.globalCompositeOperation = 'lighter'; c.fillStyle = gr;
            c.beginPath(); c.ellipse(o.x, o.y, 30, 56, 0, 0, TAU); c.fill();
            c.globalCompositeOperation = 'source-over';
            break;
          }
          case 'cp': {
            const d = o.dir, col = o.done ? '#3dff8b' : '#ffffff';
            const gr = c.createLinearGradient(0, o.y, 0, o.y - 240 * d);
            gr.addColorStop(0, NM.rgba(col, 0.35)); gr.addColorStop(1, 'rgba(0,0,0,0)');
            c.globalCompositeOperation = 'lighter'; c.fillStyle = gr;
            c.fillRect(o.x - 6, Math.min(o.y, o.y - 240 * d), 12, 240);
            c.globalCompositeOperation = 'source-over';
            const p = new Path2D();
            p.moveTo(o.x, o.y); p.lineTo(o.x, o.y - 120 * d); p.lineTo(o.x + 34, o.y - 108 * d + Math.sin(t * 6) * 3); p.lineTo(o.x, o.y - 96 * d);
            this.glow(p, col, [8, 3]);
            break;
          }
          case 'finish': {
            const d = o.dir, H = 230;
            c.globalCompositeOperation = 'lighter';
            const gr = c.createLinearGradient(0, o.y, 0, o.y - 600 * d);
            gr.addColorStop(0, NM.rgba(w.accent, 0.3)); gr.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = gr; c.fillRect(o.x - 70, Math.min(o.y, o.y - 600 * d), 140, 600);
            c.globalCompositeOperation = 'source-over';
            const p = new Path2D();
            p.moveTo(o.x - 70, o.y); p.lineTo(o.x - 70, o.y - H * d); p.lineTo(o.x + 70, o.y - H * d); p.lineTo(o.x + 70, o.y);
            this.glow(p, w.accent, [14, 6]);
            for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) {
              if ((i + j) % 2) continue;
              c.fillStyle = 'rgba(255,255,255,0.85)';
              c.fillRect(o.x - 70 + i * 10, o.y - (H - j * 10) * d, 10, 10 * d);
            }
            break;
          }
          case 'grav': {
            const h = o.h, y0 = o.y - (h / 2) * 1, col = w.accent;
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = NM.rgba(col, 0.08 + 0.04 * Math.sin(t * 8));
            c.fillRect(o.x - 40, Math.min(o.y - h / 2, o.y + h / 2), 80, h);
            const dy = o.g;
            for (let i = 0; i < 4; i++) {
              const ph = ((t * 1.2 + i / 4) % 1);
              const y = o.y - (h / 2) * dy + ph * h * dy * 1;
              c.strokeStyle = NM.rgba(col, Math.sin(ph * Math.PI) * 0.9); c.lineWidth = 4;
              c.beginPath(); c.moveTo(o.x - 18, y - 10 * dy); c.lineTo(o.x, y); c.lineTo(o.x + 18, y - 10 * dy); c.stroke();
            }
            c.globalCompositeOperation = 'source-over';
            void y0;
            break;
          }
        }
      }
    }

    /* ================== moto & pilote ================== */
    bikeFrame(model) {
      const m = MODELS[model];
      if (m.path) return m.path;
      const p = new Path2D();
      for (const l of m.lines) { p.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) p.lineTo(l[i], l[i + 1]); }
      for (const ci of m.circles) { p.moveTo(ci[0] + ci[2], ci[1]); p.arc(ci[0], ci[1], ci[2], 0, TAU); }
      m.path = p;
      const fill = new Path2D(); const l = m.lines[0];
      fill.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) fill.lineTo(l[i], l[i + 1]); fill.closePath();
      m.fill = fill;
      return p;
    }

    bike(b, def, vis) {
      const c = this.ctx, col = def.color;
      c.save();
      c.translate(b.x, b.y); c.rotate(b.a); c.scale(1, vis.flip);
      // halo sous la moto
      c.globalCompositeOperation = 'lighter';
      const gr = c.createRadialGradient(0, 0, 4, 0, 0, 70);
      gr.addColorStop(0, NM.rgba(col, 0.22)); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(-70, -70, 140, 140);
      c.globalCompositeOperation = 'source-over';
      // roues
      for (let k = 0; k < 2; k++) {
        const wx = k ? 28 : -28, wy = 14 - (k ? b.suspF : b.suspR) * 5, sp = k ? b.spinF : b.spinR;
        const p = new Path2D();
        p.arc(wx, wy, 14, 0, TAU);
        c.fillStyle = 'rgba(5,0,15,0.9)'; c.fill(p);
        p.moveTo(wx + 9, wy); p.arc(wx, wy, 9, 0, TAU);
        for (let i = 0; i < 3; i++) { const a = sp + (i * TAU) / 3; p.moveTo(wx + Math.cos(a) * 3, wy + Math.sin(a) * 3); p.lineTo(wx + Math.cos(a) * 9, wy + Math.sin(a) * 9); }
        this.glow(p, col, [8, 3.5]);
      }
      const frame = this.bikeFrame(def.model);
      c.fillStyle = NM.rgba(NM.mix(col, [0, 0, 0], 0.75), 0.9); c.fill(MODELS[def.model].fill);
      this.glow(frame, col, [9, 4]);
      // feu arrière
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = '#ff2050'; c.fillRect(-33, -10, 5, 4);
      c.globalCompositeOperation = 'source-over';
      this.rider(this.pose(vis), '#ffffff', col);
      c.restore();
    }

    pose(vis) {
      const P = NM.RIDER_POSE, l = vis.lean, k = vis.tuck;
      return P.map((q, i) => {
        let x = q[0], y = q[1];
        if (i === 0 || i === 1) { x += l * 6 - k * 2; y += l * 4 + k * 6; }
        if (i === 5) { x += l * 3; y += l * 2 + k * 3; }
        if (i === 2) { y += k * 2; }
        if (i === 3) { y -= k * 5; x += k * 2; }
        return [x, y];
      });
    }

    rider(p, col, accent, crashed) {
      const c = this.ctx;
      const path = new Path2D();
      path.moveTo(p[1][0], p[1][1]); path.lineTo(p[2][0], p[2][1]); path.lineTo(p[3][0], p[3][1]); path.lineTo(p[4][0], p[4][1]);
      path.moveTo(p[1][0], p[1][1]); path.lineTo(p[5][0], p[5][1]); path.lineTo(p[6][0], p[6][1]);
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = 'rgba(8,2,20,1)'; c.lineWidth = 8; c.stroke(path);
      this.glow(path, accent, [7, 3], 'rgba(255,255,255,0.95)');
      const h = new Path2D();
      h.arc(p[0][0], p[0][1], 8.5, 0, TAU);
      c.fillStyle = 'rgba(8,2,20,1)'; c.fill(h);
      this.glow(h, accent, [8, 3]);
      const vz = new Path2D();
      vz.moveTo(p[0][0] + 2, p[0][1] - 4); vz.lineTo(p[0][0] + 8, p[0][1] - 1); vz.lineTo(p[0][0] + 7, p[0][1] + 3);
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = crashed ? '#ff3355' : NM.rgba(accent, 1); c.lineWidth = 2.5; c.stroke(vz);
      c.globalCompositeOperation = 'source-over';
    }

    ragdoll(rd, def) {
      const p = rd.p.map((q) => [q.x, q.y]);
      this.rider(p, '#fff', def.color, true);
    }

    trail(g) {
      const tr = g.trail, c = this.ctx, n = tr.length;
      if (n < 2) return;
      const col = g.bikeDef.color;
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      for (let i = 1; i < n; i++) {
        const a = tr[i - 1], b = tr[i];
        if (b.cut) continue;
        const f = i / n;
        c.strokeStyle = NM.rgba(i > n - 3 ? '#ff2050' : col, f * 0.6);
        c.lineWidth = 1 + f * 9;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    }

    particles(list, back) {
      const c = this.ctx;
      c.globalCompositeOperation = 'lighter';
      for (const p of list) {
        if (!!p.back !== back) continue;
        const f = 1 - p.t / p.life;
        if (f <= 0) continue;
        switch (p.k) {
          case 'spark':
            c.strokeStyle = NM.rgba(p.c, f); c.lineWidth = p.s * f + 0.5;
            c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); c.stroke();
            break;
          case 'dot':
            c.fillStyle = NM.rgba(p.c, f); c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
            break;
          case 'ring':
            c.strokeStyle = NM.rgba(p.c, f * 0.9); c.lineWidth = 2 + 6 * f;
            c.beginPath(); c.arc(p.x, p.y, p.s + (1 - f) * p.grow, 0, TAU); c.stroke();
            break;
          case 'shard':
            c.save(); c.translate(p.x, p.y); c.rotate(p.r);
            c.strokeStyle = NM.rgba(p.c, f * 0.35); c.lineWidth = 7;
            c.beginPath(); c.moveTo(-p.s, 0); c.lineTo(p.s, 0); c.stroke();
            c.strokeStyle = NM.rgba('#ffffff', f); c.lineWidth = 2;
            c.beginPath(); c.moveTo(-p.s, 0); c.lineTo(p.s, 0); c.stroke();
            c.restore();
            break;
        }
      }
      c.globalCompositeOperation = 'source-over';
    }

    /* ================== effets écran ================== */
    screenFx(g) {
      const c = this.ctx, W = this.W, H = this.H;
      if (g.speedFx > 0.02) {
        c.globalCompositeOperation = 'lighter';
        const n = Math.floor(18 * g.speedFx), r = Math.random;
        for (let i = 0; i < n; i++) {
          const y = r() * H, x = r() * W, l = 60 + r() * 220 * g.speedFx;
          c.strokeStyle = 'rgba(255,255,255,' + (0.05 + 0.12 * g.speedFx * r()).toFixed(3) + ')';
          c.lineWidth = 1 + r() * 1.5;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x - l, y); c.stroke();
        }
        c.globalCompositeOperation = 'source-over';
      }
      c.fillStyle = this.vig; c.fillRect(0, 0, W, H);
      if (this.quality !== 'low') { c.fillStyle = this.scan; c.fillRect(0, 0, W, H); }
      if (g.flash > 0.01) {
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = NM.rgba(g.flashCol || '#ffffff', Math.min(0.8, g.flash));
        c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'source-over';
      }
      this.popups(g);
    }

    popups(g) {
      const c = this.ctx, W = this.W, H = this.H, k = Math.min(1.2, Math.max(0.6, Math.min(W, H) / 600));
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const p of g.popups) {
        const u = p.t / p.life;
        if (u >= 1) continue;
        const inT = Math.min(1, p.t / 0.25);
        const sc = (p.big ? 1 : 0.8) * NM.easeOutBack(inT) * (u > 0.8 ? 1 + (u - 0.8) * 1.5 : 1);
        const a = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
        let x = W / 2, y = (p.lane === 'hint' ? Math.max(H * 0.25, 125) : H * (p.lane === 'big' ? 0.36 : 0.5)) - (u > 0.8 ? (u - 0.8) * 120 : 0);
        if (p.wx != null) {
          const s = this.base * g.cam.zoom;
          x = W / 2 + (p.wx - g.cam.x) * s; y = H / 2 + (p.wy - g.cam.y) * s * g.cam.flip - u * 40;
        }
        c.save(); c.translate(x, y); c.scale(sc, sc); c.globalAlpha = a;
        const size = (p.size || (p.big ? 54 : 30)) * k;
        c.font = '900 ' + size + 'px Orbitron, "Arial Black", sans-serif';
        c.lineJoin = 'round';
        c.shadowColor = p.c || '#fff'; c.shadowBlur = 22 * k;
        c.fillStyle = p.c || '#fff';
        c.fillText(p.text, 0, 0);
        c.shadowBlur = 0;
        c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillText(p.text, 0, 0);
        if (p.sub) {
          c.font = '700 ' + size * 0.42 + 'px Rajdhani, Arial, sans-serif';
          c.fillStyle = p.c || '#fff'; c.fillText(p.sub, 0, size * 0.75);
        }
        c.restore();
      }
      c.globalAlpha = 1;
    }
  }

  NM.Renderer = Renderer;
})(globalThis.NM = globalThis.NM || {});
