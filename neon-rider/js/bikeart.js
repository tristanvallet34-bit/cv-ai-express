/**
 * Dessin d'une moto (repère local, axe Y vers le haut), partagé par le jeu, le garage et la boutique.
 *   look : apparence (data.resolveLook) — couleurs, forme, lumières, décors, effet spécial
 *   st   : état animé — roues { x, y, spin }, accélération, temps
 *   px   : taille d'un pixel écran dans le repère local (pour des traits nets à toute échelle)
 */
import { TAU } from './util.js';
import { SHAPES } from './data.js';

export const DEFAULT_LOOK = {
  color: '#22e8ff', accent: '#ff2bd6', wheel: '#22e8ff', glow: 'soft', trail: 'ribbon', trailColor: '#ff2bd6',
  spark: '#22e8ff', crash: 'shatter', decal: 'none', fx: null, shape: SHAPES.classic, spokes: 3,
};

export function hexA(hex, a) {
  if (!hex || hex[0] !== '#') return `rgba(255,255,255,${a})`;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function line(ctx, x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

/** Intensité du halo selon le style de lumières équipé. */
function glowOf(look, time) {
  switch (look.glow) {
    case 'minimal': return { w: 0, a: 0 };
    case 'strong': return { w: 14, a: 0.42 };
    case 'pulse': return { w: 11, a: 0.18 + 0.28 * (0.5 + 0.5 * Math.sin(time * 6)) };
    case 'strobe': return { w: 12, a: Math.sin(time * 28) > 0 ? 0.55 : 0.08 };
    default: return { w: 8, a: 0.25 };
  }
}

function chassisPath(ctx, shape) {
  ctx.beginPath();
  shape.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

export function drawWheel(ctx, x, y, r, spin, color, spokes, px, glow) {
  ctx.fillStyle = '#07051a';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (glow.w > 0) {
    ctx.strokeStyle = hexA(color, glow.a * 0.9);
    ctx.lineWidth = (glow.w + 1) * px;
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4 * px;
  ctx.stroke();
  // Rayons : tournent avec la roue (roulement vers la droite = sens horaire)
  ctx.strokeStyle = hexA(color, 0.7);
  ctx.lineWidth = 1.6 * px;
  ctx.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = -spin + (i * TAU) / spokes;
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

/** Motifs décoratifs posés sur le châssis (dessinés à l'intérieur de sa forme). */
function drawDecal(ctx, look, px, time) {
  const d = look.decal;
  if (!d || d === 'none') return;
  ctx.save();
  chassisPath(ctx, look.shape);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  if (d === 'stripes') {
    ctx.strokeStyle = hexA(look.accent, 0.8);
    ctx.lineWidth = 3 * px;
    line(ctx, -0.9, 0.36, 0.9, 0.5);
    line(ctx, -0.9, 0.28, 0.9, 0.42);
  } else if (d === 'flames') {
    ctx.fillStyle = 'rgba(255,120,40,0.7)';
    ctx.beginPath();
    ctx.moveTo(0.95, 0.4);
    for (let i = 0; i < 5; i++) {
      const x = 0.7 - i * 0.28;
      ctx.lineTo(x, 0.5 + (i % 2 ? 0.08 : 0.16) + Math.sin(time * 10 + i) * 0.02);
      ctx.lineTo(x - 0.12, 0.34);
    }
    ctx.lineTo(0.95, 0.3);
    ctx.fill();
  } else if (d === 'stars') {
    ctx.fillStyle = '#ffffff';
    const pts = [[-0.6, 0.3], [-0.2, 0.45], [0.25, 0.38], [0.55, 0.52], [0.05, 0.18]];
    pts.forEach(([x, y], i) => {
      const s = 0.025 + 0.015 * (0.5 + 0.5 * Math.sin(time * 4 + i * 2));
      ctx.fillRect(x - s, y - s, s * 2, s * 2);
    });
  } else if (d === 'circuit') {
    ctx.strokeStyle = hexA(look.accent, 0.75);
    ctx.lineWidth = 1.6 * px;
    ctx.beginPath();
    ctx.moveTo(-0.7, 0.22); ctx.lineTo(-0.4, 0.22); ctx.lineTo(-0.3, 0.32); ctx.lineTo(0.2, 0.32); ctx.lineTo(0.3, 0.44); ctx.lineTo(0.6, 0.44);
    ctx.moveTo(-0.3, 0.12); ctx.lineTo(0.1, 0.12); ctx.lineTo(0.2, 0.22);
    ctx.stroke();
    ctx.fillStyle = look.accent;
    for (const [x, y] of [[-0.7, 0.22], [0.6, 0.44], [0.2, 0.22]]) ctx.fillRect(x - 0.025, y - 0.025, 0.05, 0.05);
  }
  ctx.restore();
}

/**
 * Dessine la moto complète. st = { rear: {x, y, spin}, front: {x, y, spin}, throttle, time, wheelR }
 */
export function drawBikeModel(ctx, look, st, px) {
  const L = look || DEFAULT_LOOK;
  const time = st.time || 0;
  const glow = glowOf(L, time);
  const shape = L.shape || SHAPES.classic;
  const r = st.wheelR || 0.42;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Effets spéciaux derrière la moto
  if (L.fx === 'aura') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0.35, 0.1, 0, 0.35, 1.6);
    g.addColorStop(0, hexA(L.color, 0.35 + 0.1 * Math.sin(time * 4)));
    g.addColorStop(1, hexA(L.accent, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0.35, 1.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = hexA(L.color, 0.45);
    ctx.lineWidth = 1.5 * px;
    for (let i = 0; i < 6; i++) {
      const a = time * 1.5 + (i * TAU) / 6;
      line(ctx, Math.cos(a) * 1.1, 0.35 + Math.sin(a) * 1.1, Math.cos(a) * 1.45, 0.35 + Math.sin(a) * 1.45);
    }
    ctx.restore();
  }
  let jitter = 0;
  if (L.fx === 'holo') {
    ctx.globalAlpha = 0.78 + 0.12 * Math.sin(time * 9);
    jitter = Math.sin(time * 37) > 0.93 ? 0.05 : 0;
    ctx.translate(jitter, 0);
  }
  if (L.fx === 'glitch' && Math.sin(time * 5.3) > 0.82) {
    // Copies décalées rouge/cyan, par à-coups
    for (const [dx, col] of [[-0.06, '#ff00e6'], [0.06, '#00ffe1']]) {
      ctx.save();
      ctx.translate(dx, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = hexA(col, 0.6);
      ctx.lineWidth = 2 * px;
      chassisPath(ctx, shape);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Bras oscillant et fourche
  ctx.strokeStyle = '#7d8bb0';
  ctx.lineWidth = 0.07;
  line(ctx, -0.1, 0.05, st.rear.x, st.rear.y);
  ctx.strokeStyle = '#b9c6e6';
  ctx.lineWidth = 0.08;
  line(ctx, 0.55, 0.52, st.front.x, st.front.y);

  drawWheel(ctx, st.rear.x, st.rear.y, r, st.rear.spin, L.wheel || L.color, L.spokes || 3, px, glow);
  drawWheel(ctx, st.front.x, st.front.y, r, st.front.spin, L.wheel || L.color, L.spokes || 3, px, glow);

  // Châssis
  chassisPath(ctx, shape);
  ctx.fillStyle = '#0b0820';
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (glow.w > 0) {
    ctx.strokeStyle = hexA(L.color, glow.a);
    ctx.lineWidth = glow.w * px;
    ctx.stroke();
  }
  ctx.strokeStyle = L.color;
  ctx.lineWidth = 2.2 * px;
  ctx.stroke();
  if (L.fx === 'pulse') {
    // Impulsions d'énergie qui parcourent le contour
    ctx.setLineDash([0.25, 0.6]);
    ctx.lineDashOffset = -time * 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * px;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  drawDecal(ctx, L, px, time);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Ligne d'accent + moteur lumineux + phare
  ctx.strokeStyle = L.accent;
  ctx.lineWidth = 2 * px;
  line(ctx, shape[7][0] + 0.05, shape[7][1] + 0.14, shape[3][0] - 0.1, shape[3][1] - 0.26);
  ctx.fillStyle = hexA(L.accent, 0.5 + (st.throttle || 0) * 0.5);
  ctx.beginPath();
  ctx.arc(-0.05, 0.2, 0.09 + (st.throttle || 0) * 0.03, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(shape[4][0] - 0.06, shape[4][1] + 0.04, 0.05, 0, TAU);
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
  ctx.strokeStyle = L.color;
  ctx.lineWidth = 2.2 * px;
  ctx.stroke();
  ctx.strokeStyle = L.accent;
  ctx.lineWidth = 3 * px;
  ctx.beginPath();
  ctx.arc(-0.1, 1.0, 0.13, -0.5, 0.55); // visière
  ctx.stroke();
  ctx.restore();

  if (L.fx === 'holo') {
    // Lignes de balayage holographiques
    ctx.save();
    chassisPath(ctx, shape);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexA(L.accent, 0.35);
    ctx.lineWidth = 1 * px;
    const off = (time * 0.6) % 0.12;
    for (let y = -0.2 + off; y < 0.9; y += 0.12) line(ctx, -1.2, y, 1.2, y);
    ctx.restore();
  }
  ctx.restore();
}

/** Aperçu statique d'une moto dans un canvas (cartes du garage et de la boutique). */
export function drawBikePreview(canvas, look, opts = {}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || canvas.width;
  const hgt = canvas.clientHeight || canvas.height;
  if (canvas.width !== Math.round(w * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(w / 3.4, hgt / 2.35) * (opts.zoom || 1);
  const turn = opts.turn || 0;           // rotation « plateau tournant » (pseudo 3D)
  const c = Math.cos(turn);
  const sx = Math.sign(c || 1) * Math.max(0.14, Math.abs(c));
  ctx.setTransform(dpr * scale * sx, 0, 0, -dpr * scale, (w / 2) * dpr, (hgt * 0.64) * dpr);
  const px = 1 / scale;
  const time = opts.time || 0;
  const spin = opts.spin || 0;
  // Ombre au sol
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = hexA(look.color, 0.18);
  ctx.beginPath();
  ctx.ellipse(0, -0.8, 1.5, 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Face cachée légèrement décalée : donne de l'épaisseur quand la moto tourne
  if (opts.depth) {
    ctx.save();
    ctx.translate(Math.sin(turn) * 0.18 / Math.max(0.2, Math.abs(sx)), 0.02);
    ctx.globalAlpha = 0.35;
    drawBikeModel(ctx, look, { rear: { x: -0.85, y: -0.34, spin }, front: { x: 0.85, y: -0.34, spin }, throttle: 0.4, time }, px);
    ctx.restore();
  }
  drawBikeModel(ctx, look, { rear: { x: -0.85, y: -0.34, spin }, front: { x: 0.85, y: -0.34, spin }, throttle: 0.5 + 0.5 * Math.sin(time * 3), time }, px);
}
