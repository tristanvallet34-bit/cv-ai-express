/**
 * Renderer — dessin Canvas 2D du décor, du circuit et de la moto, style néon.
 * Le monde est dessiné avec une matrice qui inverse l'axe Y (physique Y vers le haut).
 * Le halo néon est obtenu par superposition de traits en mode additif ('lighter'),
 * beaucoup moins coûteux sur mobile que shadowBlur.
 */
import { clamp, TAU } from './util.js';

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
    this.skyline = buildSkyline();
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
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

  background(cam) {
    const { ctx, W, H } = this;
    this.screenTransform();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#05010f');
    g.addColorStop(0.55, '#120530');
    g.addColorStop(1, '#2a0a4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Soleil néon rayé, très lointain (parallaxe quasi nulle)
    const sunX = W * 0.72;
    const sunY = H * 0.62;
    const sunR = H * 0.22;
    const sg = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sg.addColorStop(0, 'rgba(255,60,200,0.55)');
    sg.addColorStop(1, 'rgba(255,140,60,0.15)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0d0326';
    for (let i = 0; i < 6; i++) {
      const y = sunY + sunR * (0.1 + i * 0.16);
      ctx.fillRect(sunX - sunR, y, sunR * 2, 2 + i * 1.6);
    }

    // Silhouette de ville (parallaxe lente)
    this.drawSkyline(cam, 0.08, H * 0.78, H * 0.36, 'rgba(40,10,90,0.9)', 'rgba(120,60,255,0.35)');
    this.drawSkyline(cam, 0.18, H * 0.9, H * 0.3, 'rgba(18,4,44,0.95)', 'rgba(34,232,255,0.35)');

    // Grille de perspective au sol
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(140,60,255,0.18)';
    ctx.lineWidth = 1;
    const horizon = H * 0.86;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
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
  }

  drawSkyline(cam, par, base, maxH, fill, edge) {
    const { ctx, W } = this;
    const sk = this.skyline;
    const span = sk.width;
    const scroll = (cam.x * par * 22) % span;
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    for (let rep = -1; rep < Math.ceil(W / span) + 1; rep++) {
      const ox = rep * span - scroll;
      for (const b of sk.blocks) {
        const x = ox + b.x;
        if (x > W || x + b.w < 0) continue;
        const h = b.h * maxH;
        ctx.fillRect(x, base - h, b.w, h + 400);
        ctx.strokeRect(x + 0.5, base - h + 0.5, b.w - 1, h);
      }
    }
  }

  // ------------------------------------------------------------------ circuit

  track(track, cam) {
    const { ctx } = this;
    const viewW = cam.height * (this.W / this.H);
    const x0 = cam.x - viewW / 2 - 2;
    const x1 = cam.x + viewW / 2 + 2;
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 2.4);

    for (const s of track.solids) {
      if (s.maxX < x0 || s.minX > x1) continue;
      if (!s.path) buildPaths(s);
      ctx.fillStyle = 'rgba(16,6,40,0.92)';
      ctx.fill(s.path);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const px = 1 / this.ppm;
    for (const s of track.solids) {
      if (s.maxX < x0 || s.minX > x1) continue;
      const hue = s.boost ? '255,150,40' : s.kind === 'landing' ? '255,43,214' : '34,232,255';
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
      if (s.boost) this.boostChevrons(s);
    }
    ctx.restore();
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

  bike(bike) {
    const { ctx } = this;
    const d = bike.def;
    const px = 1 / this.ppm;
    ctx.save();
    ctx.translate(bike.x, bike.y);
    ctx.rotate(bike.a);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Position visuelle des roues : la compression de suspension les rapproche du châssis.
    const wr = bike.wheels[0];
    const wf = bike.wheels[1];
    const rY = wr.ly + wr.comp * 0.9;
    const fY = wf.ly + wf.comp * 0.9;

    // Bras oscillant et fourche
    ctx.strokeStyle = '#7d8bb0';
    ctx.lineWidth = 0.07;
    line(ctx, -0.1, 0.05, wr.lx, rY);
    ctx.strokeStyle = '#b9c6e6';
    ctx.lineWidth = 0.08;
    line(ctx, 0.55, 0.52, wf.lx, fY);

    this.wheel(wr.lx, rY, d.wheelR, wr.spin, d.color, px);
    this.wheel(wf.lx, fY, d.wheelR, wf.spin, d.color, px);

    // Châssis (forme géométrique originale)
    ctx.beginPath();
    ctx.moveTo(-0.95, 0.32);
    ctx.lineTo(-0.35, 0.42);
    ctx.lineTo(0.05, 0.58);
    ctx.lineTo(0.6, 0.62);
    ctx.lineTo(0.92, 0.38);
    ctx.lineTo(0.45, 0.1);
    ctx.lineTo(-0.15, -0.02);
    ctx.lineTo(-0.6, 0.12);
    ctx.closePath();
    ctx.fillStyle = '#0b0820';
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexA(d.color, 0.25);
    ctx.lineWidth = 8 * px;
    ctx.stroke();
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 2.2 * px;
    ctx.stroke();
    // Ligne d'accent + moteur lumineux
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 2 * px;
    line(ctx, -0.55, 0.26, 0.5, 0.36);
    ctx.fillStyle = hexA(d.accent, 0.5 + bike.throttle * 0.5);
    ctx.beginPath();
    ctx.arc(-0.05, 0.2, 0.09 + bike.throttle * 0.03, 0, TAU);
    ctx.fill();
    // Phare
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(0.86, 0.42, 0.05, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Pilote stylisé
    ctx.strokeStyle = '#e8ecff';
    ctx.lineWidth = 0.11;
    line(ctx, -0.32, 0.5, -0.02, 0.86);   // buste
    line(ctx, -0.02, 0.84, 0.5, 0.62);     // bras
    ctx.lineWidth = 0.12;
    line(ctx, -0.32, 0.5, 0.05, 0.3);      // cuisse
    line(ctx, 0.05, 0.3, -0.08, 0.06);     // tibia
    ctx.fillStyle = '#0b0820';
    ctx.beginPath();
    ctx.arc(-0.1, 1.0, 0.2, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 2.2 * px;
    ctx.stroke();
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 3 * px;
    ctx.beginPath();
    ctx.arc(-0.1, 1.0, 0.13, -0.5, 0.55); // visière
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  wheel(x, y, r, spin, color, px) {
    const { ctx } = this;
    ctx.fillStyle = '#07051a';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexA(color, 0.22);
    ctx.lineWidth = 9 * px;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4 * px;
    ctx.stroke();
    // Rayons : tournent avec la roue (signe négatif : roulement vers la droite = sens horaire)
    ctx.strokeStyle = hexA(color, 0.7);
    ctx.lineWidth = 1.6 * px;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = -spin + (i * TAU) / 3;
      ctx.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2);
      ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.12, 0, TAU);
    ctx.fill();
    ctx.restore();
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

    // Record (haut droite)
    if (sc.best > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = sc.total > sc.best ? '#22e8ff' : 'rgba(255,43,214,0.85)';
      ctx.fillText('RECORD', W - 16, 14);
      ctx.font = `700 ${Math.round(small * 1.3)}px ${FONT}`;
      ctx.fillText(formatNum(Math.max(sc.best, sc.total > sc.best ? sc.total : 0)), W - 16, 14 + small * 1.3);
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

  /** Écran de crash provisoire (l'écran de fin complet arrive avec les menus, étape 7). */
  crashScreen(game, canReplay) {
    const { ctx, W, H } = this;
    this.screenTransform();
    const t = clamp(game.crashTime / 0.35, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    ctx.fillStyle = `rgba(5,1,15,${0.55 * ease})`;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = Math.round(clamp(W * 0.07, 30, 72));
    ctx.save();
    ctx.translate(W / 2, H * 0.27);
    ctx.scale(1.6 - 0.6 * ease, 1.6 - 0.6 * ease);
    ctx.globalAlpha = ease;
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,60,60,0.7)';
    ctx.fillText('CRASH', 3, 2);
    ctx.fillStyle = 'rgba(255,170,60,0.95)';
    ctx.fillText('CRASH', 0, 0);
    ctx.restore();
    const t2 = clamp((game.crashTime - 0.2) / 0.3, 0, 1);
    const sc = game.score;
    ctx.globalAlpha = t2;
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(size * 0.6)}px ${FONT}`;
    ctx.fillText(formatNum(Math.floor(sc.total * easeOutCubic(t2))), W / 2, H * 0.48);
    ctx.font = `500 ${Math.round(size * 0.2)}px ${FONT}`;
    ctx.fillStyle = 'rgba(200,210,255,0.85)';
    const st = sc.stats;
    ctx.fillText(`${Math.floor(game.distance)} m   ·   ${st.flips} flip${st.flips > 1 ? 's' : ''}   ·   ${st.perfects} parfaite${st.perfects > 1 ? 's' : ''}   ·   combo max ×${st.maxCombo}`, W / 2, H * 0.59);
    ctx.font = `700 ${Math.round(size * 0.22)}px ${FONT}`;
    ctx.fillStyle = game.newRecord ? '#22e8ff' : 'rgba(255,43,214,0.85)';
    ctx.fillText(game.newRecord ? '★ NOUVEAU RECORD ★' : `RECORD ${formatNum(sc.best)}`, W / 2, H * 0.67);
    if (canReplay) {
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(this.time * 5);
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 ${Math.round(size * 0.24)}px ${FONT}`;
      ctx.fillText('TOUCHEZ POUR REJOUER', W / 2, H * 0.8);
    }
    ctx.globalAlpha = 1;
  }

  title(game) {
    const { ctx, W, H } = this;
    this.screenTransform();
    ctx.fillStyle = 'rgba(5,1,15,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = Math.round(clamp(W * 0.08, 34, 86));
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,43,214,0.55)';
    ctx.fillText('NEON RIDER', W / 2 + 3, H * 0.38 + 2);
    ctx.fillStyle = 'rgba(34,232,255,0.9)';
    ctx.fillText('NEON RIDER', W / 2 - 2, H * 0.38);
    ctx.restore();
    const a = 0.55 + 0.45 * Math.sin(this.time * 4);
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.font = `600 ${Math.round(size * 0.26)}px ${FONT}`;
    ctx.fillText(game.titleHint, W / 2, H * 0.8);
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

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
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
}

function buildSkyline() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blocks = [];
  let x = 0;
  while (x < 1600) {
    const w = 30 + rnd() * 70;
    blocks.push({ x, w, h: 0.25 + rnd() * 0.75 });
    x += w + rnd() * 18;
  }
  return { width: x, blocks };
}
