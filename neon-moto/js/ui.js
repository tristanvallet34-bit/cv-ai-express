/* Neon Moto — interface : menus, garage, HUD, résultats, sauvegarde */
(function (NM) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const UI = NM.UI = { cur: null, garageIdx: 0, w: 0, lastScore: -1 };
  const BACK = { scrWorlds: 'scrTitle', scrLevels: 'scrWorlds', scrGarage: 'scrTitle', scrSettings: 'scrTitle' };

  UI.show = function (id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    UI.cur = id;
    if (id === 'scrGarage') UI.garageLoop();
  };
  const D = () => NM.store.data;
  UI.lv = (w, l) => D().levels[NM.levelKey(w, l)] || { stars: [false, false, false], best: 0, gems: 0 };
  UI.done = (w, l) => !!UI.lv(w, l).stars[0];
  UI.worldOpen = (w) => w === 0 || UI.done(w - 1, 7);
  UI.levelOpen = (w, l) => UI.worldOpen(w) && (l === 0 || UI.done(w, l - 1));
  UI.totalStars = function () {
    let n = 0;
    for (const k in D().levels) n += D().levels[k].stars.filter(Boolean).length;
    return n;
  };
  UI.worldStars = function (w) { let n = 0; for (let l = 0; l < 8; l++) n += UI.lv(w, l).stars.filter(Boolean).length; return n; };
  UI.toast = function (msg) {
    const t = $('toast'); t.textContent = msg; t.hidden = false;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(UI.toastT); UI.toastT = setTimeout(() => { t.hidden = true; }, 2600);
  };
  function setTheme(w) {
    const r = document.documentElement.style;
    r.setProperty('--c1', w.c1); r.setProperty('--c2', w.c2); r.setProperty('--acc', w.accent);
  }

  /* ---------- écrans ---------- */
  UI.renderWorlds = function () {
    $('starTotal').textContent = UI.totalStars();
    const box = $('worldList'); box.innerHTML = '';
    NM.WORLDS.forEach((w, i) => {
      const open = UI.worldOpen(i);
      const b = document.createElement('button');
      b.className = 'world-card' + (open ? '' : ' locked');
      b.style.setProperty('--wc', w.c1);
      b.style.setProperty('--wglow', NM.rgba(w.c1, 0.35));
      b.style.setProperty('--wbg', `linear-gradient(160deg, ${w.sky[2]}, ${w.sky[0]} 60%), radial-gradient(circle at 80% 20%, ${NM.rgba(w.c2, 0.5)}, transparent 60%)`);
      b.innerHTML = `<div class="wnum">MONDE ${i + 1}</div><h3>${w.name}</h3><p>${w.sub}</p>
        <div class="wstars"><span class="star">★</span> ${UI.worldStars(i)}/24</div>
        ${open ? '' : `<div class="lock">🔒 Terminez le monde ${i}</div>`}`;
      b.onclick = () => { NM.Audio.sfx('click'); UI.openWorld(i); };
      box.appendChild(b);
    });
  };
  UI.openWorld = function (w) {
    UI.w = w; setTheme(NM.WORLDS[w]);
    $('lvTitle').textContent = NM.WORLDS[w].name.toUpperCase();
    const g = $('levelGrid'); g.innerHTML = '';
    NM.LEVELS[w].forEach((def, l) => {
      const d = UI.lv(w, l), open = UI.levelOpen(w, l);
      const b = document.createElement('button');
      b.className = 'lv' + (open ? '' : ' locked');
      b.style.animationDelay = l * 0.04 + 's';
      b.innerHTML = `<b>${w + 1}-${l + 1}</b><span>${open ? def.name : '🔒'}</span><div class="st">${d.stars.map((s) => `<i class="${s ? 'on' : ''}">★</i>`).join('')}</div>`;
      b.onclick = () => { NM.Audio.sfx('click'); UI.startLevel(w, l); };
      g.appendChild(b);
    });
    UI.show('scrLevels');
  };

  UI.renderGarage = function () {
    const i = UI.garageIdx, b = NM.BIKES[i], total = UI.totalStars();
    const open = total >= b.need;
    $('starTotal2').textContent = total;
    $('bikeName').textContent = b.name.toUpperCase();
    $('bikeName').style.textShadow = `0 0 16px ${b.color}`;
    $('bikeType').textContent = b.type;
    const st = b.stats;
    document.querySelector('.stats').style.setProperty('--bc', b.color);
    $('stSpeed').style.width = ((st.speed - 0.85) / 0.3) * 100 + '%';
    $('stAccel').style.width = ((st.accel - 0.85) / 0.3) * 100 + '%';
    $('stSpin').style.width = ((st.spin - 0.8) / 0.45) * 100 + '%';
    const btn = $('bikeSelect');
    if (!open) { btn.textContent = `🔒 ${b.need} ★ requises`; btn.disabled = true; }
    else if (D().bike === i) { btn.textContent = 'ÉQUIPÉE ✓'; btn.disabled = true; }
    else { btn.textContent = 'CHOISIR'; btn.disabled = false; }
    UI.prevLocked = !open;
  };
  UI.garageLoop = function () {
    const cv = $('bikePrev'), ctx = cv.getContext('2d'), r = NM.renderer;
    const fake = { x: 0, y: 0, a: 0, spinR: 0, spinF: 0, suspR: 0, suspF: 0 };
    const vis = { flip: 1, lean: 0, tuck: 0 };
    let t0 = performance.now();
    const frame = (now) => {
      if (UI.cur !== 'scrGarage') return;
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      const def = NM.BIKES[UI.garageIdx];
      fake.spinR += dt * 9; fake.spinF += dt * 9;
      fake.a = Math.sin(now / 900) * 0.05;
      vis.lean = 0.5 + 0.5 * Math.sin(now / 700);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      const g = ctx.createRadialGradient(260, 200, 10, 260, 200, 260);
      g.addColorStop(0, NM.rgba(def.color, 0.18)); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.globalCompositeOperation = 'lighter';
      for (const [lw, a] of [[14, 0.08], [5, 0.3], [2, 1]]) {
        ctx.strokeStyle = NM.rgba(def.color, a); ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(30, 272); ctx.lineTo(490, 272); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      const old = r.ctx; r.ctx = ctx; r.t = now / 1000;
      ctx.setTransform(2.9, 0, 0, 2.9, 260, 272 - 29 * 2.9);
      r.bike(fake, def, vis);
      r.ctx = old;
      cv.style.filter = UI.prevLocked ? 'grayscale(1) brightness(0.45)' : 'none';
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  UI.loadSettings = function () {
    const s = D().settings;
    $('setMusic').checked = s.music; $('setSfx').checked = s.sfx; $('setShake').checked = s.shake;
    document.querySelectorAll('#setQuality button').forEach((b) => b.classList.toggle('on', b.dataset.q === s.quality));
    NM.Audio.musicOn = s.music; NM.Audio.sfxOn = s.sfx;
    if (NM.Audio.ctx) { NM.Audio.setMusic(s.music); NM.Audio.setSfx(s.sfx); }
    NM.game.shakeOn = s.shake;
    if (NM.renderer.quality !== s.quality) { NM.renderer.quality = s.quality; NM.renderer.resize(); }
  };

  /* ---------- parties ---------- */
  UI.hudReset = function (mode) {
    $('hud').hidden = false;
    $('readyMsg').hidden = false; $('retryMsg').hidden = true;
    $('hudGems').hidden = mode !== 'level';
    $('hudDist').hidden = mode !== 'infinite';
    $('hudProg').hidden = mode !== 'level';
    UI.lastScore = -1; UI.lastGems = -1; UI.lastMult = -1;
  };
  UI.startLevel = function (w, l) {
    NM.Audio.init();
    setTheme(NM.WORLDS[w]);
    UI.show(null);
    NM.game.start('level', { w, l, bike: D().bike });
    UI.hudReset('level');
    $('hudLevel').textContent = `${w + 1}-${l + 1} · ${NM.LEVELS[w][l].name.toUpperCase()}`;
    NM.Audio.musicStart(NM.WORLDS[w].music);
    NM.Audio.engineStart();
    UI.playing = { w, l };
  };
  UI.startInfinite = function () {
    NM.Audio.init();
    setTheme(NM.WORLDS[0]);
    UI.show(null);
    NM.game.start('infinite', { bike: D().bike });
    UI.hudReset('infinite');
    $('hudLevel').textContent = 'MODE INFINI';
    NM.Audio.musicStart(NM.WORLDS[0].music);
    NM.Audio.engineStart();
    UI.playing = null;
  };
  UI.toTitle = function () {
    NM.paused = false;
    $('hud').hidden = true;
    NM.Audio.engineStop();
    UI.demoWorld = ((UI.demoWorld | 0) + 1) % 3;
    NM.game.start('demo', { world: UI.demoWorld, bike: D().bike });
    setTheme(NM.WORLDS[UI.demoWorld]);
    if (NM.Audio.ctx) NM.Audio.musicStart(NM.WORLDS[UI.demoWorld].music);
    const b = D().infiniteBest;
    $('infBest').textContent = b ? 'Record : ' + NM.fmt(b) : '';
    UI.show('scrTitle');
  };

  UI.onFinish = function (res) {
    NM.Audio.engineStop();
    const { w, l } = UI.playing;
    const key = NM.levelKey(w, l), before = UI.totalStars();
    const old = UI.lv(w, l);
    const rec = res.score > old.best;
    D().levels[key] = {
      stars: old.stars.map((s, i) => s || res.stars[i]),
      best: Math.max(old.best, res.score),
      gems: Math.max(old.gems || 0, res.gems),
    };
    NM.store.save();
    $('resLevel').textContent = `${w + 1}-${l + 1} · ${NM.LEVELS[w][l].name.toUpperCase()}`;
    $('resTarget').textContent = 'Score ' + NM.fmt(res.target);
    $('resGemsLbl').textContent = `Gemmes ${res.gems}/${res.gemsTotal}`;
    const best = $('resBest');
    best.textContent = rec && old.best > 0 ? 'NOUVEAU RECORD !' : 'Record : ' + NM.fmt(Math.max(old.best, res.score));
    best.classList.toggle('record', rec && old.best > 0);
    const stars = document.querySelectorAll('#scrResults .rs .star');
    stars.forEach((s) => { s.className = 'star'; });
    const hasNext = l < 7 || w < 2;
    $('btnNext').hidden = !hasNext;
    $('hud').hidden = true;
    UI.show('scrResults');
    // décompte du score puis étoiles une à une
    const el = $('resScore'), t0 = performance.now();
    const count = (now) => {
      const u = Math.min(1, (now - t0) / 900);
      el.textContent = NM.fmt(res.score * NM.easeOutCubic(u));
      if (u < 1 && UI.cur === 'scrResults') requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    res.stars.forEach((on, i) => setTimeout(() => {
      stars[i].classList.add(on ? 'on' : 'off');
      if (on) NM.Audio.sfx('star', i);
    }, 700 + i * 380));
    const after = UI.totalStars();
    const unlocked = NM.BIKES.find((b) => b.need > before && b.need <= after);
    if (unlocked) setTimeout(() => UI.toast(`Nouvelle moto débloquée : ${unlocked.name} !`), 2000);
    if (l === 7 && w < 2 && res.stars[0] && !old.stars[0]) setTimeout(() => UI.toast(`Monde débloqué : ${NM.WORLDS[w + 1].name} !`), unlocked ? 4700 : 2000);
  };
  UI.onGameOver = function (res) {
    NM.Audio.engineStop();
    const rec = res.score > D().infiniteBest;
    D().infiniteBest = Math.max(D().infiniteBest, res.score);
    D().infiniteDist = Math.max(D().infiniteDist, res.dist);
    NM.store.save();
    $('overScore').textContent = NM.fmt(res.score);
    $('overDist').textContent = NM.fmt(res.dist) + ' m parcourus';
    const b = $('overBest');
    b.textContent = rec ? 'NOUVEAU RECORD !' : 'Record : ' + NM.fmt(D().infiniteBest);
    b.classList.toggle('record', rec);
    $('hud').hidden = true;
    UI.show('scrOver');
  };

  UI.hud = function (g) {
    if (g.mode === 'demo' || $('hud').hidden) return;
    const sc = Math.round(g.score);
    if (sc !== UI.lastScore) {
      const el = $('hudScore');
      if (sc - UI.lastScore > 200 && UI.lastScore >= 0) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 160); }
      el.textContent = NM.fmt(sc); UI.lastScore = sc;
    }
    if (g.mult !== UI.lastMult) {
      const m = $('hudMult'); m.textContent = '×' + g.mult; m.classList.toggle('on', g.mult > 1); UI.lastMult = g.mult;
    }
    if (g.mode === 'level') {
      if (g.gems !== UI.lastGems) {
        const c = $('hudGems'); c.querySelector('b').textContent = g.gems + '/' + g.gemsTotal;
        if (UI.lastGems >= 0) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
        UI.lastGems = g.gems;
      }
      const f = NM.clamp(g.bike.x / g.track.finishX, 0, 1);
      $('hudProg').querySelector('i').style.width = f * 100 + '%';
      $('hudProg').querySelector('b').style.left = f * 100 + '%';
    } else {
      $('hudDist').querySelector('b').textContent = NM.fmt(g.dist);
    }
    $('readyMsg').hidden = g.state !== 'ready';
  };

  /* ---------- actions ---------- */
  UI.act = function (a) {
    const g = NM.game;
    switch (a) {
      case 'play': UI.renderWorlds(); UI.show('scrWorlds'); break;
      case 'infinite': UI.startInfinite(); break;
      case 'garage': UI.garageIdx = D().bike; UI.renderGarage(); UI.show('scrGarage'); break;
      case 'settings': UI.loadSettings(); UI.show('scrSettings'); break;
      case 'back':
        if (UI.cur === 'scrLevels') UI.renderWorlds();
        if (BACK[UI.cur] === 'scrTitle') UI.toTitle(); else UI.show(BACK[UI.cur]);
        break;
      case 'prevBike': UI.garageIdx = (UI.garageIdx + NM.BIKES.length - 1) % NM.BIKES.length; UI.renderGarage(); break;
      case 'nextBike': UI.garageIdx = (UI.garageIdx + 1) % NM.BIKES.length; UI.renderGarage(); break;
      case 'selectBike': D().bike = UI.garageIdx; NM.store.save(); UI.renderGarage(); g.bikeDef = NM.BIKES[UI.garageIdx]; break;
      case 'resume': UI.resume(); break;
      case 'restart':
        NM.paused = false;
        if (UI.playing) UI.startLevel(UI.playing.w, UI.playing.l); else UI.startInfinite();
        break;
      case 'next': {
        let { w, l } = UI.playing; l++;
        if (l > 7) { w++; l = 0; }
        if (w > 2) { UI.toTitle(); break; }
        if (UI.levelOpen(w, l)) UI.startLevel(w, l); else { UI.openWorld(UI.playing.w); }
        break;
      }
      case 'quit':
        NM.paused = false;
        if (UI.playing) { UI.toTitle(); UI.renderWorlds(); UI.openWorld(UI.playing.w); UI.playing = null; }
        else UI.toTitle();
        break;
      case 'resetProgress':
        if (confirm('Effacer toute la progression (étoiles, records, motos) ?')) { NM.store.reset(); UI.loadSettings(); UI.toast('Progression effacée'); }
        break;
    }
  };
  UI.pause = function () {
    const g = NM.game;
    if (g.mode === 'demo' || UI.cur === 'scrResults' || UI.cur === 'scrOver' || NM.paused) return;
    NM.paused = true; g.hold = false;
    NM.Audio.engine(0, 0, false);
    UI.show('scrPause');
  };
  UI.resume = function () {
    NM.paused = false;
    UI.show(null);
  };

  UI.init = function () {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      NM.Audio.init();
      NM.Audio.sfx('click');
      UI.act(b.dataset.act);
    });
    $('pauseBtn').addEventListener('pointerdown', (e) => { e.stopPropagation(); UI.pause(); });
    const s = () => D().settings;
    $('setMusic').onchange = (e) => { s().music = e.target.checked; NM.store.save(); UI.loadSettings(); };
    $('setSfx').onchange = (e) => { s().sfx = e.target.checked; NM.store.save(); UI.loadSettings(); };
    $('setShake').onchange = (e) => { s().shake = e.target.checked; NM.store.save(); UI.loadSettings(); };
    document.querySelectorAll('#setQuality button').forEach((b) => b.addEventListener('click', () => { s().quality = b.dataset.q; NM.store.save(); UI.loadSettings(); }));
    const g = NM.game;
    g.on('finish', UI.onFinish);
    g.on('gameover', UI.onGameOver);
    g.on('crashed', () => { $('retryMsg').hidden = false; });
    g.on('respawn', () => { $('retryMsg').hidden = true; });
    g.on('world', (w) => { setTheme(w); NM.Audio.musicStart(w.music); });
  };
})(globalThis.NM = globalThis.NM || {});
