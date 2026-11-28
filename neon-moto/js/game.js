/* Neon Moto — logique de partie : figures, score, caméra, effets, états */
(function (NM) {
  'use strict';
  const TAU = NM.TAU;
  const FLIP_NAMES = ['', 'SALTO', 'DOUBLE SALTO', 'TRIPLE SALTO', 'QUADRUPLE SALTO', 'SALTO ×5', 'SALTO ×6', 'SALTO ×7'];
  const tmp = { x: 0, y: 0 };

  class Game {
    constructor() {
      this.parts = []; this.popups = []; this.trail = [];
      this.cam = { x: 0, y: 0, zoom: 1, flip: 1, rot: 0, sx: 0, sy: 0 };
      this.visual = { flip: 1, lean: 0, tuck: 0 };
      this.time = 0; this.ts = 1; this.slowT = 0; this.slowTarget = 1; this.acc = 0;
      this.flash = 0; this.shake = 0; this.speedFx = 0;
      this.hold = false; this.state = 'idle'; this.mode = null;
      this.listeners = {};
      this.world = NM.WORLDS[0]; this.bikeDef = NM.BIKES[0];
      this.track = new NM.Track();
      this.shakeOn = true;
    }
    on(ev, fn) { this.listeners[ev] = fn; }
    emit(ev, d) { if (this.listeners[ev]) this.listeners[ev](d); }

    /* ---------- lancement ---------- */
    start(mode, opts) {
      opts = opts || {};
      this.mode = mode; this.opts = opts;
      this.bikeDef = NM.BIKES[opts.bike | 0] || NM.BIKES[0];
      if (mode === 'level') {
        this.wi = opts.w; this.li = opts.l;
        this.world = NM.WORLDS[opts.w];
        this.def = NM.LEVELS[opts.w][opts.l];
        this.track = NM.buildLevel(this.def);
        const st = this.track.stats;
        this.target = Math.round(((st.jumps * 450 + st.loops * 500 + st.spikes * 60 + 500) * [1, 1.2, 1.4][opts.w]) / 50) * 50;
        this.gemsTotal = st.gems;
        this.gen = null;
      } else {
        this.world = NM.WORLDS[mode === 'demo' ? (opts.world | 0) : 0];
        this.gen = new NM.InfiniteGen((Math.random() * 1e9) | 0, { demo: mode === 'demo' });
        this.track = this.gen.track;
        this.gen.extend(4000);
        this.gemsTotal = 0;
      }
      this.cp = null;
      this.attempts = 1;
      this.bestDist = 0;
      this.resetRun();
      this.state = mode === 'demo' ? 'play' : 'ready';
      this.cam.x = this.bike.x + 200; this.cam.y = this.bike.y - 60; this.cam.zoom = 1.1;
      this.parts.length = 0; this.popups.length = 0;
      if (mode === 'infinite') this.worldTimer = 0;
    }

    resetRun() {
      const cp = this.cp;
      const x = cp ? cp.x + 10 : 0, y = cp ? cp.y : 0, d = cp ? cp.dir : 1;
      this.bike = new NM.Bike(this.track, this.bikeDef.stats);
      this.bike.reset(x, y - 31 * d, 0, 0, 0, d);
      for (let i = 0; i < this.track.loops.length; i++) if (this.track.loops[i].x < x) this.bike.loops[i] = 2;
      this.score = cp ? cp.score : 0;
      if (!cp) {
        for (const o of this.track.objects) { if (o.type === 'gem') o.taken = false; if (o.type === 'cp') o.done = false; }
        this.gems = 0;
      }
      this.mult = 1; this.air = null; this.pending = null; this.wheelieT = 0; this.stoppieT = 0; this.wheelieAcc = 0;
      this.crashed = false; this.ragdoll = null; this.crashT = 0; this.finished = false;
      this.trail.length = 0;
      this.visual.flip = d; this.cam.flip = d;
      this.objIdx = 0;
      this.dist = 0;
      this.botFlip = false;
    }

    respawn() { // depuis le dernier checkpoint
      this.attempts++;
      this.resetRun();
      this.state = 'play';
      this.cam.x = this.bike.x + 150; this.cam.y = this.bike.y - 60;
      this.ring(this.bike.x, this.bike.y, this.bikeDef.color, 10, 140);
      this.emit('respawn');
    }
    restart() { this.cp = null; this.start(this.mode, this.opts); }

    /* ---------- boucle ---------- */
    update(dt) {
      dt = Math.min(dt, 1 / 20);
      this.time += dt;
      if (this.slowT > 0) { this.slowT -= dt; this.ts = NM.damp(this.ts, this.slowTarget, 16, dt); }
      else this.ts = NM.damp(this.ts, 1, 5, dt);
      const sdt = dt * this.ts;
      if (this.state === 'play' || this.state === 'crashed' || this.state === 'finish' || this.state === 'over') {
        this.acc += sdt;
        const h = NM.PHYS.STEP;
        let n = 0;
        while (this.acc >= h && n < 12) { this.acc -= h; this.physStep(h); n++; }
        if (n >= 12) this.acc = 0;
      }
      if (this.gen) this.gen.extend(this.bike.x + 4000);
      if (this.mode === 'infinite' && !this.crashed) { // le décor change de monde tous les 20 000 px
        const wi = Math.floor(Math.max(0, this.bike.x) / 20000) % 3;
        if (NM.WORLDS[wi] !== this.world) {
          this.world = NM.WORLDS[wi];
          this.flash = 0.6; this.flashCol = this.world.c1;
          this.popup(this.world.name.toUpperCase(), 'NOUVEAU MONDE', this.world.c1, true, null, null, 2, 44);
          this.emit('world', this.world);
        }
      }
      if (this.pending) {
        this.pending.t -= sdt;
        if (this.pending.t <= 0) this.award();
      }
      if (this.state === 'crashed' || this.state === 'over') {
        this.crashT += dt;
        if (this.crashT > 1.0 && !this.crashEmitted) {
          this.crashEmitted = true;
          if (this.mode === 'demo') { this.cp = null; this.start('demo', this.opts); }
          else this.emit(this.mode === 'infinite' ? 'gameover' : 'crashed', this.results());
        }
      }
      if (this.state === 'finish') {
        this.finT += dt;
        if (this.finT > 1.6 && !this.finEmitted) { this.finEmitted = true; this.emit('finish', this.results()); }
      }
      this.fx(dt, sdt);
      this.camera(dt);
      if (this.mode !== 'demo' && NM.Audio.eng) {
        const b = this.bike;
        NM.Audio.engine(this.crashed ? 0 : b.speed, this.crashed ? 0 : (this.state === 'play' && this.hold ? 1 : 0), !b.grounded);
      }
    }

    input() {
      if (this.mode === 'demo') return NM.botInput(this.bike, this.track) || (this.botFlip && this.air && this.air.rot > -(TAU - 1.0));
      if (this.state === 'finish') return NM.botInput(this.bike, this.track);
      return this.state === 'play' && this.hold;
    }

    physStep(h) {
      if (this.ragdoll) this.ragdoll.step(h);
      if (this.crashed) return;
      const b = this.bike, prevX = b.x, wasG = b.grounded;
      const res = b.step(h, this.input());
      if (res === 'crash') { this.crash(false); return; }
      if (b.y > this.track.maxY + 1400 || b.y < this.track.minY - 1400) { this.crash(true); return; }
      while (b.events.length) {
        const e = b.events.pop();
        if (e.type === 'loop' && this.state === 'play') {
          const pts = 400 * this.mult;
          this.score += pts;
          this.popup('LOOPING', '+' + NM.fmt(pts), '#7dfcff', false);
          NM.Audio.sfx('loop');
        }
      }
      this.checkObjects(prevX);
      this.tricks(h, wasG);
      if (this.mode !== 'level') this.dist = Math.max(this.dist, b.x / 50);
    }

    /* ---------- figures ---------- */
    tricks(h, wasG) {
      const b = this.bike, g = b.grounded;
      if (!g) {
        if (wasG || !this.air) {
          this.air = { t: 0, rot: 0, flips: 0, apex: false, vy0: b.vy * b.gdir };
          if (this.mode === 'demo') this.botFlip = this.air.vy0 < -380 && Math.random() < 0.55;
        }
        const a = this.air;
        a.t += h;
        a.rot += b.av * h * b.gdir;
        const f = Math.floor((-a.rot + 0.7) / TAU);
        if (f > a.flips) {
          a.flips = f;
          NM.Audio.sfx('flip');
          this.popup(f === 1 ? 'SALTO !' : 'SALTO ×' + f, null, this.bikeDef.color, false, b.x, b.y - 80 * b.gdir);
        }
        if (!a.apex && a.t > 0.3 && b.vy * b.gdir > 0) {
          a.apex = true;
          if (a.vy0 < -420) this.slow(0.45, 0.32);
        }
      } else if (this.air) {
        if (!wasG) this.land();
      }
      // wheelie / stoppie
      if (g && b.rear && !b.front) {
        this.wheelieT += h;
        if (this.wheelieT > 0.3 && this.state === 'play') { const p = 260 * h * this.mult; this.score += p; this.wheelieAcc += p; }
      } else {
        if (this.wheelieT > 0.8 && this.wheelieAcc > 0) this.popup('WHEELIE', '+' + NM.fmt(this.wheelieAcc), '#ffd23f', false);
        if (g || this.wheelieT > 0.05) { this.wheelieT = 0; this.wheelieAcc = 0; }
      }
      if (g && b.front && !b.rear) {
        this.stoppieT += h;
        if (this.stoppieT > 0.3 && this.state === 'play') this.score += 300 * h * this.mult;
        if (Math.abs(this.stoppieT - 0.6) < h / 2) this.popup('STOPPIE', null, '#ffd23f', false);
      } else this.stoppieT = 0;
    }

    land() {
      const a = this.air, b = this.bike;
      this.air = null;
      if (a.t < 0.28) return;
      const n = b.rear ? b.rn : b.fn;
      const s = Math.sin(b.a), c = Math.cos(b.a);
      const ux = b.gdir * s, uy = -b.gdir * c;
      const dot = ux * n.x + uy * n.y;
      const perfect = dot > Math.cos(0.27);
      const imp = NM.clamp(b.impact / 1100, 0.15, 1);
      b.impact = 0;
      NM.Audio.sfx('land', imp);
      if (imp > 0.55) this.shakeIt(imp * 9);
      this.landDust(b, n, imp);
      if (this.state !== 'play') return;
      if (a.flips > 0 || perfect) {
        const pts = a.flips * 600 + (perfect ? 300 : 0) + Math.round(a.t * 150);
        this.pending = { t: 0.14, pts, flips: a.flips, perfect };
      } else if (a.t > 0.55 && this.mult > 1) {
        this.popup('COMBO PERDU', null, 'rgba(255,255,255,0.7)', false, null, null, 0.9, 22);
        this.mult = 1;
      }
    }

    award() {
      const p = this.pending, b = this.bike;
      this.pending = null;
      if (this.crashed) return;
      const pts = p.pts * this.mult;
      this.score += pts;
      const title = p.flips > 0 ? (FLIP_NAMES[p.flips] || 'SALTO ×' + p.flips) + (p.perfect ? ' PARFAIT' : '') : 'PARFAIT';
      const col = p.flips > 1 ? '#ff4fd8' : p.perfect ? '#3dff8b' : this.bikeDef.color;
      this.popup(title, '+' + NM.fmt(pts) + (this.mult > 1 ? '   ×' + this.mult : ''), col, true);
      this.mult = Math.min(10, this.mult + 1);
      NM.Audio.sfx(p.perfect ? 'perfect' : 'combo', this.mult);
      if (p.perfect) {
        this.flash = Math.max(this.flash, 0.22); this.flashCol = col;
        this.ring(b.x, b.y + 20 * b.gdir, col, 10, 180);
        this.slow(0.35, 0.16);
      }
      if (p.flips > 1) this.shakeIt(6);
    }

    /* ---------- objets de la piste ---------- */
    checkObjects(prevX) {
      const b = this.bike, objs = this.track.objects;
      while (this.objIdx < objs.length && objs[this.objIdx].x < b.x - 700) this.objIdx++;
      for (let i = this.objIdx; i < objs.length; i++) {
        const o = objs[i];
        if (o.x > b.x + 150) break;
        const crossed = prevX <= o.x && b.x > o.x;
        switch (o.type) {
          case 'gem':
            if (!o.taken && Math.abs(o.x - b.x) < 50 && Math.abs(o.y - b.y) < 50 && Math.hypot(o.x - b.x, o.y - b.y) < 42) {
              o.taken = true; this.gems++;
              if (this.state === 'play') this.score += 50 * this.mult;
              NM.Audio.sfx('gem');
              this.burst(o.x, o.y, '#7dfcff', 12, 260);
              this.ring(o.x, o.y, '#7dfcff', 6, 40);
              this.emit('gem');
            }
            break;
          case 'spike': {
            const sx = o.x, sy = o.y - 12 * o.dir;
            if (this.hitsBike(sx, sy, 11)) { this.crash(false); return; }
            if (crossed && !b.grounded && Math.hypot(b.x - sx, b.y - sy) < 95 && this.state === 'play') {
              this.score += 250 * this.mult;
              this.popup('FRÔLÉ !', '+' + NM.fmt(250 * this.mult), '#ff2850', false, b.x, b.y - 70 * b.gdir);
              NM.Audio.sfx('near');
            }
            break;
          }
          case 'boost':
            if (b.grounded && b.x > o.x && b.x < o.x1) {
              if (b.boost <= 0.3) {
                NM.Audio.sfx('boost');
                this.flash = Math.max(this.flash, 0.12); this.flashCol = this.world.accent;
                this.burst(b.x - 30, b.y + 20 * b.gdir, this.world.accent, 16, 400, -1);
              }
              b.boost = 1.0;
            }
            break;
          case 'portal':
            if (Math.hypot(b.x - o.x, b.y - o.y) < 50) {
              const dx = o.to.x - o.x, dy = o.to.y - o.y;
              this.burst(b.x, b.y, '#b45bff', 24, 360);
              b.x += dx; b.y += dy;
              this.cam.x += dx; this.cam.y += dy;
              this.trail.length = 0;
              this.burst(b.x, b.y, '#3dffb0', 24, 360);
              this.ring(b.x, b.y, '#3dffb0', 10, 160);
              this.flash = 0.35; this.flashCol = '#b45bff';
              NM.Audio.sfx('portal');
              return;
            }
            break;
          case 'cp':
            if (crossed && !o.done && this.mode === 'level') {
              o.done = true;
              this.cp = { x: o.x, y: o.y, dir: o.dir, score: this.score };
              this.popup('CHECKPOINT', null, '#3dff8b', false, null, null, 1.2, 26);
              NM.Audio.sfx('cp');
              this.ring(o.x, o.y - 60 * o.dir, '#3dff8b', 10, 120);
            }
            break;
          case 'grav':
            if (crossed && b.gdir !== o.g) {
              b.gdir = o.g;
              NM.Audio.sfx('grav');
              this.flash = 0.3; this.flashCol = this.world.accent;
              this.popup('GRAVITÉ INVERSÉE', null, this.world.accent, true, null, null, 1.3, 34);
              this.shakeIt(5);
              this.slow(0.5, 0.3);
            }
            break;
          case 'hint':
            if (crossed && this.state === 'play') this.popup(o.text, null, '#ffffff', true, null, null, 2.8, 26);
            break;
          case 'finish':
            if (crossed && this.state === 'play' && this.mode === 'level') this.finish();
            break;
        }
      }
    }

    hitsBike(x, y, r) {
      const b = this.bike;
      const pts = [[-28, 14, 15], [28, 14, 15], [0, -2, 14], ...NM.SENSORS];
      for (const p of pts) {
        b.toWorld(p[0], p[1], tmp);
        const d = r + p[2];
        if ((tmp.x - x) * (tmp.x - x) + (tmp.y - y) * (tmp.y - y) < d * d) return true;
      }
      return false;
    }

    /* ---------- fin de course ---------- */
    crash(fell) {
      if (this.crashed) return;
      const b = this.bike;
      this.crashed = true; this.pending = null; this.crashT = 0; this.crashEmitted = false;
      if (this.state === 'play') this.state = this.mode === 'infinite' ? 'over' : 'crashed';
      if (!fell) {
        this.ragdoll = new NM.Ragdoll(this.track, b, this.renderPose());
        const m = NM.MODELS[this.bikeDef.model];
        for (const l of m.lines) {
          for (let i = 0; i + 3 < l.length; i += 2) {
            const mx = (l[i] + l[i + 2]) / 2, my = (l[i + 1] + l[i + 3]) / 2;
            b.toWorld(mx, my, tmp);
            const len = Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 2;
            if (len < 2) continue;
            this.parts.push({ k: 'shard', x: tmp.x, y: tmp.y, vx: b.vx * 0.5 + (Math.random() - 0.5) * 500, vy: b.vy * 0.5 - Math.random() * 500 * b.gdir, g: 1300 * b.gdir, r: b.a + Math.atan2(l[i + 3] - l[i + 1], l[i + 2] - l[i]), vr: (Math.random() - 0.5) * 18, s: len, c: this.bikeDef.color, t: 0, life: 1.6 + Math.random() });
          }
        }
        for (let k = 0; k < 2; k++) {
          b.toWorld(k ? 28 : -28, 14, tmp);
          this.parts.push({ k: 'ring', x: tmp.x, y: tmp.y, vx: b.vx * 0.6 + (Math.random() - 0.5) * 300, vy: -300 * b.gdir, g: 1300 * b.gdir, s: 13, grow: 0, c: this.bikeDef.color, t: 0, life: 1.6 });
        }
      }
      this.burst(b.x, b.y, '#ff2850', 40, 700);
      this.burst(b.x, b.y, this.bikeDef.color, 30, 500);
      this.ring(b.x, b.y, '#ff2850', 10, 220);
      this.flash = 0.55; this.flashCol = '#ff2850';
      this.shakeIt(20);
      this.slow(0.25, 0.9);
      NM.Audio.sfx('crash');
      if (this.mode !== 'demo') this.emit('crash');
    }

    finish() {
      this.state = 'finish'; this.finT = 0; this.finEmitted = false; this.finished = true;
      NM.Audio.sfx('finish');
      this.flash = 0.5; this.flashCol = this.world.accent;
      this.slow(0.35, 0.8);
      this.popup('ARRIVÉE !', null, this.world.accent, true, null, null, 1.8, 64);
      const f = this.track.objects.find((o) => o.type === 'finish');
      const cols = [this.world.c1, this.world.c2, this.world.accent, '#ffffff'];
      for (let i = 0; i < 90; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = 300 + Math.random() * 900;
        this.parts.push({ k: Math.random() < 0.5 ? 'spark' : 'dot', x: f.x + (Math.random() - 0.5) * 140, y: f.y - 230 * f.dir, vx: Math.cos(a) * v, vy: Math.sin(a) * v * f.dir, g: 900 * f.dir, s: 3 + Math.random() * 4, c: cols[i % 4], t: 0, life: 1.5 + Math.random() });
      }
    }

    results() {
      const r = {
        score: Math.round(this.score), gems: this.gems, gemsTotal: this.gemsTotal, target: this.target,
        dist: Math.round(this.dist), attempts: this.attempts,
      };
      r.stars = [this.finished, this.finished && r.score >= this.target, this.finished && this.gems >= this.gemsTotal];
      return r;
    }

    renderPose() {
      const v = this.visual;
      return NM.Renderer.prototype.pose.call(null, v);
    }

    /* ---------- effets ---------- */
    popup(text, sub, c, big, wx, wy, life, size) {
      if (this.mode === 'demo') return;
      const lane = wx != null ? 'world' : big ? (size && size <= 30 ? 'hint' : 'big') : 'small';
      if (lane !== 'world') {
        for (const p of this.popups) if (p.lane === lane && p.t < p.life * 0.8) p.t = p.life * 0.8; // l'ancien s'efface
      }
      this.popups.push({ text, sub, c, big, wx, wy, t: 0, life: life || (big ? 1.4 : 1.1), size, lane });
    }
    slow(scale, dur) { if (this.slowT > 0 && this.slowTarget < scale) return; this.slowTarget = scale; this.slowT = dur; }
    shakeIt(a) { if (this.shakeOn) this.shake = Math.max(this.shake, a); }
    burst(x, y, c, n, v, dirX) {
      for (let i = 0; i < n; i++) {
        let a = Math.random() * TAU;
        if (dirX) a = Math.PI + (Math.random() - 0.5) * 1.2;
        const sp = v * (0.3 + Math.random() * 0.7);
        this.parts.push({ k: Math.random() < 0.7 ? 'spark' : 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 600 * this.bike.gdir, s: 2 + Math.random() * 3, c, t: 0, life: 0.4 + Math.random() * 0.6 });
      }
    }
    ring(x, y, c, s, grow) { this.parts.push({ k: 'ring', x, y, vx: 0, vy: 0, g: 0, s, grow, c, t: 0, life: 0.6 }); }
    landDust(b, n, imp) {
      for (let k = 0; k < 2; k++) {
        if (k ? !b.front : !b.rear) continue;
        b.toWorld(k ? 28 : -28, 29, tmp);
        const cnt = 4 + Math.round(imp * 14);
        for (let i = 0; i < cnt; i++) {
          const dir = Math.random() < 0.5 ? -1 : 1, sp = 100 + Math.random() * 500 * imp;
          this.parts.push({ k: 'spark', x: tmp.x, y: tmp.y, vx: -n.y * dir * sp + n.x * 80, vy: n.x * dir * sp + n.y * 80 * Math.random(), g: 900 * b.gdir, s: 1.5 + Math.random() * 2, c: this.world.c1, t: 0, life: 0.3 + Math.random() * 0.4 });
        }
      }
    }

    fx(dt, sdt) {
      const b = this.bike;
      // particules
      const P = this.parts;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.t += sdt;
        if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
        p.vy += (p.g || 0) * sdt; p.x += p.vx * sdt; p.y += p.vy * sdt;
        if (p.vr) p.r += p.vr * sdt;
      }
      if (P.length > 700) P.splice(0, P.length - 700);
      for (let i = this.popups.length - 1; i >= 0; i--) { const p = this.popups[i]; p.t += dt; if (p.t >= p.life) this.popups.splice(i, 1); }
      this.flash *= Math.exp(-5 * dt);
      this.shake *= Math.exp(-7 * dt);
      // traînée + étincelles d'ambiance
      if (!this.crashed) {
        b.toWorld(-33, -8, tmp);
        this.trail.push({ x: tmp.x, y: tmp.y });
        if (this.trail.length > 28) this.trail.shift();
        if (b.grounded && b.speed > 450 && Math.random() < 0.5) {
          b.toWorld(-28, 29, tmp);
          this.parts.push({ k: 'spark', x: tmp.x, y: tmp.y, vx: -b.vx * 0.3 + (Math.random() - 0.5) * 60, vy: -Math.random() * 160 * b.gdir, g: 800 * b.gdir, s: 1.5, c: this.world.c1, t: 0, life: 0.35, back: true });
        }
        if (b.boost > 0 && Math.random() < 0.9) {
          b.toWorld(-34, 4, tmp);
          this.parts.push({ k: 'spark', x: tmp.x, y: tmp.y, vx: -b.vx * 0.6 + (Math.random() - 0.5) * 100, vy: (Math.random() - 0.5) * 100, g: 0, s: 3, c: this.world.accent, t: 0, life: 0.4, back: true });
        }
        const v = this.visual, gr = b.grounded, hd = this.input();
        v.lean = NM.damp(v.lean, gr && hd ? 1 : 0, 8, dt);
        v.tuck = NM.damp(v.tuck, !gr && hd ? 1 : 0, 8, dt);
        v.flip = NM.damp(v.flip, b.gdir, 9, sdt / Math.max(0.2, this.ts));
      } else if (this.trail.length) this.trail.shift();
      this.speedFx = NM.damp(this.speedFx, this.crashed ? 0 : NM.clamp((b.speed - 780) / 500, 0, 1) + (b.boost > 0 ? 0.5 : 0), 4, dt);
    }

    camera(dt) {
      const r = NM.renderer, cam = this.cam, b = this.bike;
      let fx = b.x, fy = b.y, vx = b.vx, vy = b.vy;
      if (this.crashed && this.ragdoll) { fx = this.ragdoll.p[2].x; fy = this.ragdoll.p[2].y; vx *= 0.3; vy *= 0.3; }
      const s = r.base * cam.zoom;
      const air = this.air ? this.air.t : 0;
      const portrait = r.W < r.H;
      const zt = NM.clamp((portrait ? 0.92 : 1.08) - b.speed / 3200 - Math.min(0.22, air * 0.12), 0.62, 1.1) * (this.crashed ? 1.12 : 1);
      cam.zoom = NM.damp(cam.zoom, zt, 1.8, dt);
      const lead = NM.clamp(vx * 0.2, -160, 240) + (r.W / 2 / s) * (portrait ? 0.05 : 0.18);
      cam.x = NM.damp(cam.x, fx + lead, 5, dt);
      cam.y = NM.damp(cam.y, fy - 50 * b.gdir + NM.clamp(vy * 0.08, -120, 160), 4, dt);
      cam.flip = NM.damp(cam.flip, b.gdir, 5, dt);
      const rt = this.crashed ? 0 : NM.clamp(-b.av * 0.007 * b.gdir, -0.05, 0.05) * (b.grounded ? 0 : 1);
      cam.rot = NM.damp(cam.rot, rt, 4, dt);
      const sh = this.shake;
      cam.sx = (Math.random() - 0.5) * sh; cam.sy = (Math.random() - 0.5) * sh;
    }
  }

  NM.Game = Game;
})(globalThis.NM = globalThis.NM || {});
