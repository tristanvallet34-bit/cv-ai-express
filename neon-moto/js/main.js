/* Neon Moto — démarrage, entrées, boucle principale */
(function (NM) {
  'use strict';
  NM.store.load();
  const cv = document.getElementById('cv');
  const renderer = NM.renderer = new NM.Renderer(cv);
  const game = NM.game = new NM.Game();
  NM.paused = false;

  if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) document.body.classList.add('touch');

  NM.UI.init();
  NM.UI.loadSettings();
  NM.UI.toTitle();

  /* ---------- entrées : une seule touche ---------- */
  function press() {
    NM.Audio.init();
    if (NM.paused || game.mode === 'demo') return;
    game.hold = true;
    if (game.state === 'ready') game.state = 'play';
    else if (game.state === 'crashed' && game.crashEmitted) game.respawn();
  }
  function release() { game.hold = false; }
  const inGame = () => !NM.paused && game.mode !== 'demo' && !NM.UI.cur;

  cv.addEventListener('pointerdown', (e) => { if (inGame()) { e.preventDefault(); press(); } });
  document.getElementById('hud').addEventListener('pointerdown', (e) => { if (inGame()) { e.preventDefault(); press(); } });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => { release(); if (game.mode !== 'demo' && !NM.UI.cur) NM.UI.pause(); });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  const HOLD_KEYS = ['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'Enter', 'ArrowRight'];
  window.addEventListener('keydown', (e) => {
    if (HOLD_KEYS.includes(e.code)) {
      if (inGame()) { e.preventDefault(); if (!e.repeat) press(); }
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (NM.paused) NM.UI.resume(); else if (inGame()) NM.UI.pause();
    }
    if (e.code === 'KeyR' && inGame()) NM.UI.act('restart');
  });
  window.addEventListener('keyup', (e) => { if (HOLD_KEYS.includes(e.code)) release(); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (game.mode !== 'demo' && !NM.UI.cur) NM.UI.pause();
      if (NM.Audio.ctx) NM.Audio.ctx.suspend();
    } else if (NM.Audio.ctx) NM.Audio.ctx.resume();
  });

  let rz = 0;
  window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => renderer.resize()); });

  /* ---------- boucle ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!NM.paused) game.update(dt);
    renderer.draw(game);
    NM.UI.hud(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(globalThis.NM = globalThis.NM || {});
