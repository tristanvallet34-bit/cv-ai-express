/**
 * Renderer — dessin Canvas 2D du décor, du circuit et de la moto, style néon.
 * Le monde est dessiné avec une matrice qui inverse l'axe Y (physique Y vers le haut).
 * Le halo néon est obtenu par superposition de traits en mode additif ('lighter'),
 * beaucoup moins coûteux sur mobile que shadowBlur.
 */
import { clamp, TAU } from './util.js';
import { drawBikeModel, hexA } from './bikeart.js';
import { drawDeco, Ambient } from './scenery.js';

const FONT = '"Orbitron", "Segoe UI", system-ui, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.W = 0;
    this.H = 0;
    this.ppm = 40;
    this.time = 0;
    this.quality = 1;  // 0 = économie, 1 = normal (réglable à l'étape 10)
    this.ambient = new Ambient();
    this.resize();
  }

  /**
   * Qualité graphique : 'low' (pas de halos ni de décor animé, définition 1×),
   * 'medium' (définition 1,5×), 'high' (2×). 'auto' démarre en haute et s'ajuste (étape 10).
   */
  setQuality(q, fx = 1) {
    this.qualityMode = q;
    const level = q === 'low' ? 0 : q === 'medium' ? 1 : 2;
    this.quality = level > 0 && fx > 0.05 ? 1 : 0;
    this.dprCap = [1, 1.5, 2][level];
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap || 2);
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
  }

  /** Matrice monde -> écran pour la caméra courante. */
  worldTransform(cam) {
    const k = this.dpr;
    const ppm = this.H / cam.height;
    this.ppm = ppm;
    let sx = 0;
    let sy = 0;
    if (cam.shake > 0) {
      sx = (Math.random() - 0.5) * cam.shake * 0.6;
      sy = (Math.random() - 0.5) * cam.shake * 0.6;
    }
    this.ctx.setTransform(ppm * k, 0, 0, -ppm * k, (this.W / 2 - (cam.x + sx) * ppm) * k, (this.H / 2 + (cam.y + sy) * ppm) * k);
  }

  screenTransform() {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  // ------------------------------------------------------------------ décor

  /** Ambiance courante (couleurs 'r,g,b'), fournie par le GameManager chaque image. */
  setTheme(theme) {
    this.theme = theme;
  }

  background(cam) {
    const { ctx, W, H } = this;
    const th = this.theme;
    this.screenTransform();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgb(${th.sky[0]})`);
    g.addColorStop(0.55, `rgb(${th.sky[1]})`);
    g.addColorStop(1, `rgb(${th.sky[2]})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Décor propre à l'environnement ; pendant une transition, l'ancien et le nouveau se fondent
    const da = th.a ? th.a.deco : 'city';
    const db = th.b ? th.b.deco : da;
    if (da === db || th.blend <= 0) drawDeco(ctx, da, 1, W, H, cam, th, this.time);
    else {
      drawDeco(ctx, da, 1 - th.blend, W, H, cam, th, this.time);
      drawDeco(ctx, db, th.blend, W, H, cam, th, this.time);
    }
    if (this.quality > 0) this.floatingShapes(cam);

    // Grille de perspective au sol, qui défile avec la course
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${th.grid},0.2)`;
    ctx.lineWidth = 1;
    const horizon = H * 0.86;
    const rows = (cam.x * 0.15) % 1;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const t = (i + 1 - rows) / 8;
      const y = horizon + (H - horizon) * t * t;
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    const off = (cam.x * 0.4 * 10) % 60;
    for (let x = -W; x < W * 2; x += 60) {
      const bx = x - off;
      ctx.moveTo(W / 2 + (bx - W / 2) * 0.25, horizon);
      ctx.lineTo(bx, H);
    }
    ctx.stroke();
    ctx.restore();
    if (this.quality > 0) this.ambient.draw(ctx, th, this.time);
  }

  updateAmbient(dt, speed, fx) {
    this.ambient.update(dt, this.theme, this.W, this.H, speed, this.quality > 0 ? fx : 0);
  }

  /** Formes géométriques en contour qui flottent et tournent entre les deux plans de ville. */
  floatingShapes(cam) {
    const { ctx, W, H } = this;
    const par = 0.3 * 22;
    const cell = 170;
    const scroll = cam.x * par;
    const first = Math.floor(scroll / cell) - 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 1.5;
    for (let c = first; c < first + W / cell + 3; c++) {
      const h = hash(c);
      if (h < 0.35) continue;
      const x = c * cell - scroll + hash(c + 7) * cell;
      const y = H * (0.12 + 0.5 * hash(c + 3)) + Math.sin(this.time * 0.6 + c) * 10;
      const r = 10 + 22 * hash(c + 11);
      const sides = 3 + Math.floor(hash(c + 5) * 4);
      const rot = this.time * (hash(c + 9) - 0.5) * 1.2 + c;
      ctx.strokeStyle = `rgba(${this.theme.shape},${0.12 + 0.18 * hash(c + 13)})`;
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = rot + (i * TAU) / sides;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ circuit

  track(track, cam) {
    const { ctx } = this;
    const th = this.theme;
    const viewW = cam.height * (this.W / this.H);
    const x0 = cam.x - viewW / 2 - 2;
    const x1 = cam.x + viewW / 2 + 2;
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 2.4);
    const px = 1 / this.ppm;
    const visible = [];
    for (const s of track.solids) {
      if (s.maxX < x0 || s.minX > x1) continue;
      if (!s.path) buildPaths(s);
      visible.push(s);
    }

    // Piliers qui plongent dans le vide sous les plateformes suspendues
    if (this.quality > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 2 * px;
      for (const s of visible) {
        for (const p of s.pillars) {
          for (let k = 0; k < 3; k++) {
            ctx.strokeStyle = `rgba(${th.track},${0.12 / (k + 1)})`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y - k * 6);
            ctx.lineTo(p.x, p.y - (k + 1) * 6);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    for (const s of visible) {
      ctx.fillStyle = `rgba(${th.fill},0.93)`;
      ctx.fill(s.path);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const s of visible) {
      const hue = s.boost ? '255,150,40' : s.kind === 'landing' ? th.landing : th.track;
      if (this.quality > 0) {
        ctx.strokeStyle = `rgba(${hue},${0.07 * pulse})`;
        ctx.lineWidth = 16 * px;
        ctx.stroke(s.topPath);
        ctx.strokeStyle = `rgba(${hue},${0.18 * pulse})`;
        ctx.lineWidth = 7 * px;
        ctx.stroke(s.topPath);
      }
      ctx.strokeStyle = `rgba(${hue},0.95)`;
      ctx.lineWidth = 2.6 * px;
      ctx.stroke(s.topPath);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1 * px;
      ctx.stroke(s.topPath);
      ctx.strokeStyle = `rgba(${hue},0.28)`;
      ctx.lineWidth = 1.5 * px;
      ctx.stroke(s.edgePath);
      if (this.quality > 0) this.lightRunner(s, hue, px);
      if (s.boost) this.boostChevrons(s);
    }
    ctx.restore();
  }

  /** Impulsion lumineuse qui parcourt la surface de la plateforme. */
  lightRunner(s, hue, px) {
    const { ctx } = this;
    const total = s.cum[s.cum.length - 1];
    const period = total + 14;
    const head = (this.time * 24 + s.id * 13.7) % period;
    if (head > total + 4) return;
    const tail = head - 4;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < s.top.length; i++) {
      const d = s.cum[i];
      if (d < tail || d > head) continue;
      if (!started) {
        const [x, y] = pointAt(s, Math.max(0, tail));
        ctx.moveTo(x, y);
        started = true;
      }
      ctx.lineTo(s.top[i].x, s.top[i].y);
    }
    if (!started) return;
    const [hx, hy] = pointAt(s, Math.min(total, head));
    ctx.lineTo(hx, hy);
    ctx.strokeStyle = `rgba(${hue},0.5)`;
    ctx.lineWidth = 9 * px;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5 * px;
    ctx.stroke();
  }

  /** Chevrons animés qui défilent sur une bande d'accélération. */
  boostChevrons(s) {
    const { ctx } = this;
    const y = s.top[0].y;
    const phase = (this.time * 3) % 1;
    ctx.lineWidth = 3 / this.ppm;
    for (let x = s.minX + 1 + phase * 1.6; x < s.maxX - 0.6; x += 1.6) {
      const a = 0.35 + 0.65 * ((x - s.minX) / (s.maxX - s.minX));
      ctx.strokeStyle = `rgba(255,170,60,${a})`;
      ctx.beginPath();
      ctx.moveTo(x - 0.35, y - 0.25);
      ctx.lineTo(x, y - 0.55);
      ctx.lineTo(x - 0.35, y - 0.85);
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------------ moto

  /** reveal ∈ [0,1] : matérialisation holographique de bas en haut (animation de démarrage). */
  bike(bike, reveal = 1, look) {
    const { ctx } = this;
    const L = look || { ...bike.def };
    const px = 1 / this.ppm;
    ctx.save();
    ctx.translate(bike.x, bike.y);
    ctx.rotate(bike.a);
    const ease = 1 - Math.pow(1 - reveal, 2);
    const cut = -0.85 + ease * 2.2;
    if (reveal < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-1.6, -0.9, 3.2, cut + 0.9);
      ctx.clip();
    }
    // Position visuelle des roues : la compression de suspension les rapproche du châssis.
    const [wr, wf] = bike.wheels;
    drawBikeModel(ctx, L, {
      rear: { x: wr.lx, y: wr.ly + wr.comp * 0.9, spin: wr.spin },
      front: { x: wf.lx, y: wf.ly + wf.comp * 0.9, spin: wf.spin },
      throttle: bike.throttle, time: this.time, wheelR: bike.def.wheelR,
    }, px);
    if (reveal < 1) {
      ctx.restore();
      // Ligne de balayage au bord de la matérialisation
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = hexA(L.color, 0.9 * (1 - reveal * 0.5));
      ctx.lineWidth = 3 * px;
      line(ctx, -1.4, cut, 1.4, cut);
      ctx.strokeStyle = hexA(L.color, 0.25);
      ctx.lineWidth = 14 * px;
      line(ctx, -1.4, cut, 1.4, cut);
    }
    ctx.restore();
  }

  /** Neon Coins : hexagones dorés qui tournent ; ceux qui sont attirés filent vers la moto. */
  coins(track, flying, cam) {
    const { ctx } = this;
    const viewW = cam.height * (this.W / this.H);
    const x0 = cam.x - viewW / 2 - 1;
    const x1 = cam.x + viewW / 2 + 1;
    const px = 1 / this.ppm;
    ctx.save();
    ctx.lineJoin = 'round';
    const draw = (x, y, phase, scale) => {
      const sx = Math.abs(Math.cos(this.time * 3 + phase)) * 0.9 + 0.1;
      const r = 0.32 * scale;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,190,60,0.18)';
      ctx.beginPath();
      ctx.arc(x, y, r * 2, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 2 + (i * TAU) / 6;
        const qx = x + Math.cos(a) * r * sx;
        const qy = y + Math.sin(a) * r;
        if (i) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.strokeStyle = '#fff6c9';
      ctx.lineWidth = 1.5 * px;
      ctx.stroke();
    };
    for (const c of track.coins) {
      if (c.taken || c.x < x0 || c.x > x1) continue;
      draw(c.x, c.y + Math.sin(this.time * 2.5 + c.x) * 0.08, c.x, 1);
    }
    for (const f of flying) draw(f.x, f.y, f.x, 1 - f.t * 2);
    ctx.restore();
  }

  /** Traînée lumineuse du feu arrière (repère monde), selon le style équipé. */
  trail(points, look) {
    const { ctx } = this;
    const n = points.length;
    const style = (look && look.trail) || 'ribbon';
    if (n < 2 || style === 'none') return;
    const color = (look && look.trailColor) || '#ff2bd6';
    const px = 1 / this.ppm;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const a = points[i - 1];
      const b = points[i];
      const c = style === 'rainbow' ? `hsla(${(i * 14 + this.time * 200) % 360},100%,62%,${t * 0.7})` : hexA(color, t * 0.55);
      if (style === 'dots') {
        if (i % 2) continue;
        ctx.fillStyle = hexA(color, t * 0.8);
        ctx.beginPath();
        ctx.arc(b.x, b.y, (1 + t * 3.5) * px, 0, TAU);
        ctx.fill();
        continue;
      }
      ctx.strokeStyle = c;
      if (style === 'lightning') {
        const j = (Math.random() - 0.5) * 0.25 * t;
        ctx.lineWidth = (1 + t * 2.5) * px;
        line(ctx, a.x, a.y + j, b.x, b.y - j);
        continue;
      }
      ctx.lineWidth = (style === 'comet' ? 2 + t * 13 : 1 + t * 7) * px;
      line(ctx, a.x, a.y, b.x, b.y);
      if (style === 'comet' && t > 0.6) {
        ctx.strokeStyle = `rgba(255,255,255,${(t - 0.6) * 1.5})`;
        ctx.lineWidth = 2 * px;
        line(ctx, a.x, a.y, b.x, b.y);
      }
    }
    ctx.restore();
  }

  /** Effets plein écran : lignes de vitesse, boost, flash, bannière de zone, transition. */
  motionOverlay(mo, game) {
    const { ctx, W, H } = this;
    this.screenTransform();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const l of mo.lines) {
      ctx.strokeStyle = l.boost ? `rgba(255,170,60,${l.a})` : `rgba(${this.theme.track},${l.a * 0.7})`;
      ctx.lineWidth = l.boost ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x + l.len, l.y);
      ctx.stroke();
    }
    // Lueur sur les bords pendant le boost
    const boost = game.bike.boostTime > 0 && game.state === 'playing';
    if (boost) {
      const g = ctx.createLinearGradient(0, 0, W * 0.18, 0);
      g.addColorStop(0, 'rgba(255,140,40,0.28)');
      g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W * 0.18, H);
      const g2 = ctx.createLinearGradient(W, 0, W * 0.82, 0);
      g2.addColorStop(0, 'rgba(255,140,40,0.28)');
      g2.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(W * 0.82, 0, W * 0.18, H);
    }
    if (mo.flash > 0) {
      ctx.fillStyle = `rgba(${mo.flashColor},${mo.flash})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();

    // Bannière de zone : glisse depuis la gauche, se tient, s'efface vers la droite
    if (mo.banner) {
      const t = mo.banner.t;
      const inT = clamp(t / 0.35, 0, 1);
      const outT = clamp((t - 2.1) / 0.5, 0, 1);
      const x = W / 2 + (1 - easeOutCubic(inT)) * -W * 0.6 + easeOutCubic(outT) * W * 0.6;
      const y = H * 0.32;
      const size = Math.round(clamp(W * 0.04, 20, 40));
      ctx.save();
      ctx.globalAlpha = inT * (1 - outT);
      ctx.fillStyle = 'rgba(5,1,15,0.55)';
      ctx.fillRect(0, y - size * 0.95, W, size * 2.1);
      ctx.fillStyle = `rgb(${this.theme.track})`;
      ctx.fillRect(0, y - size * 0.95, W * inT, 2);
      ctx.fillRect(W * (1 - inT), y + size * 1.15, W * inT, 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${Math.round(size * 0.38)}px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillText(mo.banner.sub, x, y - size * 0.35);
      ctx.font = `900 ${size}px ${FONT}`;
      ctx.fillStyle = `rgb(${this.theme.track})`;
      ctx.fillText(mo.banner.title, x, y + size * 0.4);
      ctx.restore();
    }

    // Transition holographique : des bandes horizontales se retirent en quinconce
    if (mo.wipe > 0) {
      const bands = 12;
      const bh = H / bands;
      ctx.fillStyle = `rgb(${this.theme.sky[0]})`;
      for (let i = 0; i < bands; i++) {
        const k = clamp(mo.wipe * 1.6 - (i % 2) * 0.3 - (i / bands) * 0.3, 0, 1);
        const w = W * k;
        const x = i % 2 ? W - w : 0;
        ctx.fillRect(x, i * bh, w, bh + 1);
        if (k > 0 && k < 1) {
          ctx.fillStyle = `rgba(${this.theme.track},0.9)`;
          ctx.fillRect(i % 2 ? x - 2 : x + w, i * bh, 2, bh);
          ctx.fillStyle = `rgb(${this.theme.sky[0]})`;
        }
      }
    }
  }



  // ------------------------------------------------------------------ interface

  hud(game) {
    const { ctx, W } = this;
    const sc = game.score;
    this.screenTransform();
    ctx.textBaseline = 'top';
    const big = Math.round(clamp(W * 0.034, 20, 34));
    const small = Math.round(clamp(W * 0.015, 11, 15));

    // Score (haut gauche) : chiffres qui montent progressivement + éclat sur gros gain
    ctx.save();
    ctx.translate(16, 12);
    const k = 1 + sc.pulse * 0.25;
    ctx.scale(k, k);
    ctx.textAlign = 'left';
    ctx.font = `900 ${big}px ${FONT}`;
    if (sc.pulse > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(34,232,255,${sc.pulse * 0.6})`;
      ctx.fillText(formatNum(sc.display), 2, 1);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(formatNum(sc.display), 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.font = `500 ${small}px ${FONT}`;
    ctx.fillStyle = 'rgba(160,200,255,0.8)';
    ctx.fillText(`${Math.floor(game.distance)} m  ·  ${Math.round(game.bike.speed * 3.6)} km/h`, 16, 16 + big * 1.15);
    if (game.runCoins != null) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 ${Math.round(small * 1.15)}px ${FONT}`;
      ctx.fillText(`⬢ ${game.runCoins}`, 16, 20 + big * 1.15 + small * 1.3);
    }

    // Record (haut droite)
    if (sc.best > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = sc.total > sc.best ? '#22e8ff' : 'rgba(255,43,214,0.85)';
      ctx.fillText('RECORD', W - 66, 14);
      ctx.font = `700 ${Math.round(small * 1.3)}px ${FONT}`;
      ctx.fillText(formatNum(Math.max(sc.best, sc.total > sc.best ? sc.total : 0)), W - 66, 14 + small * 1.3);
    }

    // Multiplicateur de combo (haut centre) avec jauge du temps restant
    ctx.textAlign = 'center';
    if (sc.multiplier > 1) {
      const m = sc.multiplier;
      ctx.font = `900 ${Math.round(big * 1.1)}px ${FONT}`;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,120,40,0.55)';
      ctx.fillText(`×${m}`, W / 2 + 2, 11);
      ctx.restore();
      ctx.fillStyle = '#ffaa33';
      ctx.fillText(`×${m}`, W / 2, 10);
      const bw = 70;
      const f = clamp(sc.comboTime / 6, 0, 1);
      ctx.fillStyle = 'rgba(255,170,51,0.2)';
      ctx.fillRect(W / 2 - bw / 2, 14 + big * 1.15, bw, 3);
      ctx.fillStyle = f < 0.3 ? '#ff5470' : '#ffaa33';
      ctx.fillRect(W / 2 - bw / 2, 14 + big * 1.15, bw * f, 3);
    }

    // Rotation en cours pendant le vol
    const b = game.bike;
    if (game.state === 'playing' && b.airborne && Math.abs(b.airRotation) > 0.5) {
      const deg = Math.round(Math.abs(b.airRotation) * 180 / Math.PI / 10) * 10;
      const flips = Math.floor((Math.abs(b.airRotation) + 0.5) / TAU);
      ctx.font = `700 ${Math.round(clamp(W * 0.022, 14, 22))}px ${FONT}`;
      ctx.fillStyle = b.airRotation > 0 ? '#22e8ff' : '#ff2bd6';
      ctx.fillText(`${b.airRotation > 0 ? '↺' : '↻'} ${deg}°${flips ? `  ×${flips}` : ''}`, W / 2, 22 + big * 1.4);
    }
  }

  /**
   * Textes animés des figures : apparition avec rebond d'échelle au-dessus de la moto,
   * empilement quand plusieurs figures arrivent ensemble, puis montée et fondu.
   */
  popups(game) {
    const { ctx, W, H } = this;
    const cam = game.camera;
    const ppm = H / cam.height;
    const bx = W / 2 + (game.bike.x - cam.x) * ppm;
    const by = H / 2 - (game.bike.y - cam.y) * ppm;
    this.screenTransform();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const base = Math.round(clamp(W * 0.024, 15, 24));
    for (const p of game.popups) {
      if (p.delay > 0) continue;
      const t = p.t;
      const inT = clamp(t / 0.18, 0, 1);
      const pop = inT < 1 ? 0.4 + 0.75 * easeOutBack(inT) : 1;
      const out = clamp((t - (p.life - 0.35)) / 0.35, 0, 1);
      let x;
      let y;
      let size = base * p.size;
      if (p.kind === 'record') {
        x = W / 2;
        y = H * 0.32 - out * 30;
        size = base * 1.6;
      } else {
        x = clamp(bx, W * 0.2, W * 0.8);
        y = clamp(by - 70 - p.slot * size * 1.25, 60, H - 40) - out * 26 - t * 8;
      }
      ctx.save();
      ctx.globalAlpha = 1 - out;
      ctx.translate(x, y);
      ctx.scale(pop, pop);
      ctx.font = `900 ${Math.round(size)}px ${FONT}`;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.color;
      ctx.globalAlpha = (1 - out) * 0.45;
      ctx.fillText(p.text, 2, 2);
      ctx.globalAlpha = 1 - out;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }

  /** Repères discrets des deux zones tactiles, qui s'allument à l'appui. */
  touchZones(input) {
    const { ctx, W, H } = this;
    this.screenTransform();
    const { left, right } = input.zones();
    const r = clamp(H * 0.075, 22, 40);
    const y = H - r - 18;
    const draw = (x, on, dir) => {
      ctx.globalAlpha = on ? 0.95 : 0.28;
      ctx.strokeStyle = on ? '#ffffff' : '#22e8ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
      // Flèche circulaire : sens de rotation commandé
      ctx.beginPath();
      const a0 = dir > 0 ? 0.6 : Math.PI - 0.6;
      const a1 = dir > 0 ? 0.6 + 4.4 : Math.PI - 0.6 - 4.4;
      ctx.arc(x, y, r * 0.5, -a0, -a1, dir > 0);
      ctx.stroke();
      const ex = x + Math.cos(-a1) * r * 0.5;
      const ey = y + Math.sin(-a1) * r * 0.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.5, 0, TAU);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    };
    const spinL = input.oneButton ? 1 : input.invert ? -1 : 1;
    draw(18 + r, left, spinL);
    if (!input.oneButton) draw(W - 18 - r, right, -spinL);
    ctx.globalAlpha = 1;
  }

}

// ---------------------------------------------------------------------- helpers

function formatNum(n) {
  return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
}

function easeOutBack(t) {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function line(ctx, x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}


function buildPaths(s) {
  const p = new Path2D();
  s.poly.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)));
  p.closePath();
  s.path = p;
  const t = new Path2D();
  s.top.forEach((q, i) => (i ? t.lineTo(q.x, q.y) : t.moveTo(q.x, q.y)));
  s.topPath = t;
  // Bas et côtés libres (pas les soudures entre morceaux)
  const e = new Path2D();
  const n = s.top.length;
  const b = s.poly.slice(n);
  if (!s.joinRight) e.moveTo(s.top[n - 1].x, s.top[n - 1].y);
  else e.moveTo(b[0].x, b[0].y);
  b.forEach((q) => e.lineTo(q.x, q.y));
  if (!s.joinLeft) e.lineTo(s.top[0].x, s.top[0].y);
  s.edgePath = e;
  s.cum = [0];
  for (let i = 1; i < n; i++) {
    s.cum.push(s.cum[i - 1] + Math.hypot(s.top[i].x - s.top[i - 1].x, s.top[i].y - s.top[i - 1].y));
  }
  s.pillars = [];
  for (let i = 0; i < n; i++) {
    const q = b[n - 1 - i];
    if (q && Math.abs(q.x - Math.round(q.x / 7) * 7) < 0.26) s.pillars.push({ x: q.x, y: q.y });
  }
}

/** Point situé à la distance d le long de la surface d'une plateforme. */
function pointAt(s, d) {
  const c = s.cum;
  let i = 1;
  while (i < c.length - 1 && c[i] < d) i++;
  const u = clamp((d - c[i - 1]) / (c[i] - c[i - 1] || 1), 0, 1);
  return [s.top[i - 1].x + (s.top[i].x - s.top[i - 1].x) * u, s.top[i - 1].y + (s.top[i].y - s.top[i - 1].y) * u];
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

