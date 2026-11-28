/**
 * GarageManager + boutique : collection de motos, présentation en grand sur un plateau tournant,
 * achats avec les Neon Coins, personnalisation et styles, animation de révélation.
 */
import { h, $, formatNum, coinTag } from './ui.js';
import { t, getLang } from './i18n.js';
import { BIKES, bikeById, bikeStats, resolveLook, ITEMS, SLOTS, STYLES, findItem, localName, stylePrice } from './data.js';
import { bikeAvailability, buyBike, buyItem, buyStyle, ownsItem, styleEquipped } from './progression.js';
import { drawBikePreview } from './bikeart.js';
import { bikeUnlocked, missionText } from './missions.js';

export function setupShop(game) {
  const ui = game.ui;
  const data = () => game.save.data;
  let garageBike = null;
  let shopTab = 'bikes';
  let anim = 0;

  const coinsBox = () => h('div.coins', {}, h('span.coin-ico'), h('b', {}, formatNum(data().coins)));
  const head = (title, extra) => h('header.panel-head', {},
    h('button.back-btn', { 'data-back': '' }, '‹ ', t('back')),
    h('h2', {}, title), extra || null, coinsBox());

  const commit = (sound = 'reward') => {
    game.save.save();
    game.onProfileChanged();
    ui.bumpCoins();
    if (sound) game.audio[sound]();
  };

  // ---------------------------------------------------------------- garage

  function lockText(b, av) {
    if (av.reason === 'level') return t('locked_level', { n: b.level });
    if (av.reason === 'missions') return `${t('locked_missions', { n: b.missions })} (${data().missions.done}/${b.missions})`;
    return null;
  }

  function renderGarage() {
    const d = data();
    const id = garageBike || d.bikes.selected;
    garageBike = id;
    const b = bikeById(id);
    const av = bikeAvailability(d, id);
    const root = $('#garage');
    root.textContent = '';
    const canvas = h('canvas');
    const showcase = h('div.showcase', {}, canvas, h('div.hint', {}, t('drag_rotate')));
    const st = bikeStats(id);
    const lang = getLang();
    const owned = d.bikes.owned.includes(id);
    let action;
    if (owned && d.bikes.selected === id) action = h('button.btn', { disabled: true }, t('selected'));
    else if (owned) action = h('button.btn.primary', { onclick: () => { d.bikes.selected = id; commit('click'); renderGarage(); } }, t('select'));
    else if (av.reason === 'level' || av.reason === 'missions') action = h('button.btn', { disabled: true }, '🔒 ', lockText(b, av));
    else if (av.free) action = h('button.btn.gold', { onclick: () => purchaseBike(id) }, t('unlocked'));
    else action = h('button.btn.gold', { onclick: () => purchaseBike(id) }, `${t('buy')}  ⬢ ${formatNum(b.price)}`);

    const stat = (k, v) => h('div.statbar', {}, t(k), h('span', {}, h('i', { style: { width: `${Math.round(v * 100)}%` } })));
    root.append(
      head(t('garage'), h('span.tag', { style: { fontSize: '13px', color: 'var(--muted)' } }, t('collection', { a: d.bikes.owned.length, b: BIKES.length }))),
      h('div.garage-main', {},
        showcase,
        h('div.bike-info', {},
          h('h3.stagger', { style: { color: b.color, textShadow: `0 0 14px ${b.color}` } }, b.name),
          h(`div.sub.stagger.rarity-${b.rarity}`, {}, `${t('r_' + b.rarity)} · ${t('c_' + b.cat)}`),
          h('div.modal-actions', { style: { justifyContent: 'flex-start', margin: '2px 0' } },
            action,
            owned ? h('button.btn', { onclick: () => { shopTab = 'paint'; ui.back = 'garage'; ui.show('shop'); } }, t('customize')) : null),
          stat('stat_speed', st.speed), stat('stat_spin', st.spin), stat('stat_stability', st.stability), stat('stat_grip', st.grip),
          h('p.stagger', {}, b.desc[lang] || b.desc.fr),
        ),
      ),
      h('div.bike-strip', {}, BIKES.map((x) => bikeCard(x, x.id === id, () => { garageBike = x.id; game.audio.click(); renderGarage(); }))),
    );
    for (const c of root.querySelectorAll('.bike-strip canvas')) drawBikePreview(c, resolveLook(c.dataset.id, d.items.equipped), { zoom: 0.95 });
    startShowcase(canvas, showcase, id);
  }

  function bikeCard(b, on, onclick) {
    const d = data();
    const av = bikeAvailability(d, b.id);
    const owned = d.bikes.owned.includes(b.id);
    const locked = av.reason === 'level' || av.reason === 'missions';
    return h(`button.card${on ? '.on' : ''}${!owned ? '.locked' : ''}`, { onclick },
      locked ? h('span.lock-ico', {}, '🔒') : null,
      h('canvas', { 'data-id': b.id }),
      h(`span.name.rarity-${b.rarity}`, {}, b.name),
      owned ? h('span.tag', {}, d.bikes.selected === b.id ? `✔ ${t('selected')}` : t('owned'))
        : locked ? h('span.tag', {}, lockText(b, av)) : b.price ? coinTag(formatNum(b.price)) : h('span.tag', {}, t('free')));
  }

  /** Plateau tournant : rotation automatique, que l'on peut entraîner au doigt. */
  function startShowcase(canvas, box, id) {
    cancelAnimationFrame(anim);
    let turn = 0.5;
    let vel = 0.6;
    let drag = null;
    let last = performance.now();
    const t0 = last;
    box.addEventListener('pointerdown', (e) => { drag = e.clientX; box.setPointerCapture(e.pointerId); });
    box.addEventListener('pointermove', (e) => {
      if (drag == null) return;
      const dx = e.clientX - drag;
      drag = e.clientX;
      turn += dx * 0.012;
      vel = dx * 0.6;
    });
    const end = () => { drag = null; };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    const look = resolveLook(id, data().items.equipped);
    // Animation de présentation : la moto arrive en tournant et en zoomant
    const frame = (now) => {
      if (ui.current !== 'garage' || !canvas.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const age = (now - t0) / 1000;
      if (drag == null) {
        vel += (0.6 - vel) * Math.min(1, dt * 1.5);
        turn += vel * dt;
      }
      const intro = Math.min(1, age / 0.6);
      const zoom = 0.6 + 0.45 * (1 - Math.pow(1 - intro, 3));
      drawBikePreview(canvas, look, { turn: turn + (1 - intro) * 3, zoom, time: age, spin: age * 6, depth: true });
      anim = requestAnimationFrame(frame);
    };
    anim = requestAnimationFrame(frame);
  }

  function purchaseBike(id) {
    const d = data();
    const av = bikeAvailability(d, id);
    if (av.reason === 'coins') { game.audio.error(); ui.toast(t('not_enough'), '#ff5470'); return; }
    if (!buyBike(d, id)) return;
    for (const m of bikeUnlocked(d)) ui.toast(`✔ ${t('mission_done')} : ${missionText(m)}`, '#7dffb0');
    commit(null);
    revealBike(id, () => ui.show('garage'));
  }

  /** Animation de révélation d'une moto débloquée. */
  function revealBike(id, done) {
    const b = bikeById(id);
    const box = $('#reveal');
    box.textContent = '';
    const canvas = h('canvas');
    box.append(
      h('div.rays'),
      h('div.kicker', {}, t('new_bike')),
      canvas,
      h('div.rname', { style: { color: b.color, textShadow: `0 0 24px ${b.color}` } }, b.name),
      h(`div.sub.rarity-${b.rarity}`, { style: { fontFamily: 'var(--title)', letterSpacing: '3px' } }, t('r_' + b.rarity)),
      h('button.btn.primary', { onclick: () => { cancelAnimationFrame(anim); done(); } }, 'OK'),
    );
    ui.show('reveal');
    game.audio.reward();
    game.vibrate([20, 40, 20]);
    setTimeout(() => ui.burst(window.innerWidth / 2, window.innerHeight * 0.45, [b.color, b.accent, '#ffffff', '#ffd166'], 60), 250);
    const look = resolveLook(id, data().items.equipped);
    const t0 = performance.now();
    cancelAnimationFrame(anim);
    const frame = (now) => {
      if (ui.current !== 'reveal') return;
      const age = (now - t0) / 1000;
      const k = Math.min(1, age / 0.9);
      const e = 1 - Math.pow(1 - k, 3);
      drawBikePreview(canvas, look, { turn: (1 - e) * 6.28 * 2 + Math.sin(age) * 0.3, zoom: 0.3 + 0.75 * e, time: age, spin: age * 8, depth: true });
      anim = requestAnimationFrame(frame);
    };
    anim = requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- boutique

  const TABS = ['bikes', 'paint', 'wheels', 'glow', 'trail', 'particles', 'crash', 'decal', 'styles'];
  const PREVIEW_SLOTS = ['paint', 'wheels', 'glow', 'decal'];

  function renderShop() {
    const d = data();
    const root = $('#shop');
    root.textContent = '';
    const tabs = h('div.tabs', {}, TABS.map((k) => h(`button.tab${k === shopTab ? '.on' : ''}`, {
      onclick: () => { shopTab = k; renderShop(); },
    }, t('tab_' + k))));
    const grid = h('div.grid');
    root.append(head(t('shop')), tabs, grid);
    const lang = getLang();
    const previews = [];

    if (shopTab === 'bikes') {
      for (const b of BIKES) {
        grid.append(bikeCard(b, d.bikes.selected === b.id, () => { garageBike = b.id; ui.back = 'shop'; ui.show('garage'); }));
      }
      for (const c of grid.querySelectorAll('canvas')) previews.push([c, resolveLook(c.dataset.id, d.items.equipped)]);
    } else if (shopTab === 'styles') {
      for (const st of STYLES) {
        const price = stylePrice(st, d.items.owned);
        const on = styleEquipped(d, st.id);
        const c = h('canvas');
        previews.push([c, resolveLook(d.bikes.selected, { ...d.items.equipped, ...st.set })]);
        grid.append(h(`button.card${on ? '.on' : ''}`, { onclick: () => {
          const r = buyStyle(d, st.id);
          if (r === 'coins') { game.audio.error(); ui.toast(t('not_enough'), '#ff5470'); return; }
          commit(r === 'bought' ? 'reward' : 'click');
          renderShop();
        } }, c, h('span.name', {}, localName(st.name, lang)),
        on ? h('span.tag', {}, `✔ ${t('equipped')}`) : price > 0 ? coinTag(formatNum(price)) : h('span.tag', {}, t('equip'))));
      }
    } else {
      const slot = shopTab;
      for (const it of ITEMS[slot]) {
        const owned = ownsItem(d, slot, it.id);
        const on = (d.items.equipped[slot] || ITEMS[slot][0].id) === it.id;
        let visual;
        if (PREVIEW_SLOTS.includes(slot)) {
          visual = h('canvas');
          previews.push([visual, resolveLook(d.bikes.selected, { ...d.items.equipped, [slot]: it.id })]);
        } else visual = swatch(slot, it);
        grid.append(h(`button.card${on ? '.on' : ''}`, { onclick: () => {
          const r = buyItem(d, slot, it.id);
          if (r === 'coins') { game.audio.error(); ui.toast(t('not_enough'), '#ff5470'); return; }
          commit(r === 'bought' ? 'reward' : 'click');
          renderShop();
        } }, visual, h('span.name', {}, localName(it.name, lang)),
        on ? h('span.tag', {}, `✔ ${t('equipped')}`) : owned ? h('span.tag', {}, t('equip')) : coinTag(formatNum(it.price))));
      }
    }
    let i = 0;
    for (const c of grid.children) { c.classList.add('stagger'); c.style.setProperty('--i', Math.min(i++, 12)); }
    requestAnimationFrame(() => { for (const [c, look] of previews) drawBikePreview(c, look, { zoom: 0.95 }); });
  }

  /** Vignette des objets sans aperçu de moto (traînées, particules, crash). */
  function swatch(slot, it) {
    const look = resolveLook(data().bikes.selected, data().items.equipped);
    const col = it.color && it.color !== 'rainbow' ? it.color : look.accent;
    let bg = `linear-gradient(90deg, transparent, ${col})`;
    if (it.id === 'rainbow') bg = 'linear-gradient(90deg, #ff2bd6, #ffd166, #7dffb0, #22e8ff, #8a5cff)';
    if (slot === 'trail' && it.id === 'none') bg = 'rgba(255,255,255,0.04)';
    if (slot === 'trail' && it.id === 'dots') bg = `radial-gradient(circle, ${col} 25%, transparent 30%) 0 50% / 16px 16px repeat-x`;
    if (slot === 'trail' && it.id === 'lightning') bg = `repeating-linear-gradient(60deg, transparent 0 8px, ${col} 8px 10px)`;
    if (slot === 'crash') {
      const map = { shatter: `conic-gradient(from 0deg, ${look.color}, transparent, ${look.accent}, transparent, ${look.color})`, pixel: `repeating-conic-gradient(${look.color} 0 25%, transparent 0 50%) 0 0 / 12px 12px`, glitch: 'linear-gradient(90deg, #ff00e6 0 33%, #ffffff 33% 66%, #00ffe1 66%)', supernova: 'radial-gradient(circle, #ffffff, #ffd166 30%, transparent 70%)' };
      bg = map[it.id];
    }
    if (slot === 'particles' && it.id === 'match') bg = `radial-gradient(circle, ${look.color} 15%, transparent 60%)`;
    return h('div.swatch', { style: { background: bg } });
  }

  ui.register('garage', renderGarage);
  ui.register('shop', renderShop);
  ui.revealBike = revealBike;
  game.openGarage = (id) => { garageBike = id; ui.show('garage'); };
  game.resetShopView = () => { garageBike = null; shopTab = 'bikes'; };
}
