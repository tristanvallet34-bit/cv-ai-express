/**
 * InputManager — commandes tactiles (multi-doigts), clavier et options.
 *
 *  Zone gauche  : rotation arrière (le nez monte, sens anti-horaire) → spin = +1
 *  Zone droite  : rotation avant (le nez plonge, sens horaire)       → spin = -1
 *  Deux doigts  : les commandes s'annulent.
 *  Options      : inversion des zones, mode un seul bouton (tout l'écran = rotation arrière).
 *  Clavier      : ← / A / Q = arrière, → / D = avant.
 */
export class Input {
  constructor(el) {
    this.el = el;
    this.pointers = new Map();
    this.keys = new Set();
    this.invert = false;
    this.oneButton = false;
    this.onPress = null; // rappel sur tout nouvel appui (démarrer, rejouer…)

    el.addEventListener('pointerdown', (e) => this.down(e), { passive: false });
    el.addEventListener('pointermove', (e) => this.move(e), { passive: false });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(ev, (e) => this.pointers.delete(e.pointerId));
    }
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (this.onPress) this.onPress('key', e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.pointers.clear(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(e) {
    e.preventDefault();
    try { this.el.setPointerCapture(e.pointerId); } catch { /* ignoré */ }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.onPress) this.onPress('pointer', e);
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (p) { p.x = e.clientX; p.y = e.clientY; }
  }

  /** État brut des deux zones. */
  zones() {
    let left = false;
    let right = false;
    const half = window.innerWidth / 2;
    for (const p of this.pointers.values()) {
      if (p.x < half) left = true; else right = true;
    }
    const k = this.keys;
    if (k.has('ArrowLeft') || k.has('KeyA') || k.has('KeyQ')) left = true;
    if (k.has('ArrowRight') || k.has('KeyD')) right = true;
    return { left, right };
  }

  /** Commande de rotation : +1 arrière, -1 avant, 0 rien. */
  get spin() {
    const { left, right } = this.zones();
    if (this.oneButton) return left || right ? 1 : 0;
    let s = (left ? 1 : 0) - (right ? 1 : 0);
    if (this.invert) s = -s;
    return s;
  }
}
