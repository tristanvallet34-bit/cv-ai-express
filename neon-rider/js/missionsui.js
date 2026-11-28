/**
 * Écran Missions : missions actives (progression, récompense), récompense du jour
 * avec boîte lumineuse animée, et collection des environnements découverts.
 */
import { h, $, formatNum } from './ui.js';
import { t } from './i18n.js';
import { missionText, claim, refill, bikeUnlocked } from './missions.js';
import { dailyState, claimDaily, DAILY, WEEKLY_ITEMS } from './rewards.js';
import { THEMES } from './themes.js';
import { findItem, localName } from './data.js';
import { newlyEarnedBikes, buyBike } from './progression.js';
import { getLang } from './i18n.js';

export function setupMissions(game) {
  const ui = game.ui;
  const data = () => game.save.data;

  function render() {
    const d = data();
    refill(d);
    const root = $('#missions');
    root.textContent = '';
    const list = h('div');
    for (const m of d.missions.active) {
      const pct = Math.round((m.progress / m.target) * 100);
      list.append(h(`div.mission.stagger${m.done ? '.done' : ''}`, {},
        h('div', {}, h('div.mtitle', {}, missionText(m))),
        h('div.mreward', {}, `⬢ ${m.reward.coins}`, h('span', { style: { color: 'var(--muted)' } }, `+${m.reward.xp} XP`)),
        h('div.mbar', {},
          h('span', {}, h('i', { style: { width: `${pct}%` } })),
          `${formatNum(m.progress)} / ${formatNum(m.target)}`,
          m.done ? h('button.btn.gold.small', { onclick: (e) => claimMission(m.id, e) }, t('claim')) : null),
      ));
    }
    const ds = dailyState(d);
    const days = h('div.days', {}, DAILY.map((r, i) => {
      const n = i + 1;
      const got = ds.canClaim ? n < ds.day : n <= ds.day;
      const today = ds.canClaim && n === ds.day;
      return h(`div${got ? '.got' : ''}${today ? '.today' : ''}`, {}, t('day', { n }), h('b', {}, r.special ? '★' : `⬢${r.coins}`));
    }));
    const lang = getLang();
    const envs = h('div.env-chips', {}, THEMES.map((th, i) => {
      const found = d.envs.discovered.includes(i);
      return h(`span${found ? '' : '.no'}`, { style: found ? { color: `rgb(${th.track.join(',')})` } : null }, found ? th.name : `? ${t('undiscovered')}`);
    }));
    const week = WEEKLY_ITEMS[(d.daily.weeks || 0) % WEEKLY_ITEMS.length];
    root.append(
      h('header.panel-head', {},
        h('button.back-btn', { 'data-back': '' }, '‹ ', t('back')),
        h('h2', {}, t('missions')),
        h('div.coins', {}, h('span.coin-ico'), h('b', {}, formatNum(d.coins)))),
      h('div.missions-cols', {},
        list,
        h('div', {},
          h('div.daily.stagger', {},
            h('h3', {}, t('daily')),
            days,
            h('div', { style: { fontSize: '13px', color: 'var(--muted)', marginBottom: '8px' } },
              t('streak', { n: ds.canClaim ? ds.streak : ds.streak }), '  ·  ★ ', localName(findItem(week[0], week[1]).name, lang)),
            ds.canClaim ? h('button.btn.gold', { onclick: openBox }, t('open_box')) : h('div', { style: { fontWeight: 700 } }, t('come_back')),
            d.boosts.doubler > 0 ? h('div', { style: { marginTop: '8px', color: 'var(--gold)', fontSize: '13px' } }, `×2 · ${t('doubler_active')}`) : null,
          ),
          h('div.envs.stagger', {}, h('h3', {}, `${t('environments')} ${d.envs.discovered.length}/${THEMES.length}`), envs),
        ),
      ),
    );
    let i = 0;
    for (const c of root.querySelectorAll('.stagger')) c.style.setProperty('--i', i++);
  }

  function claimMission(id, e) {
    const d = data();
    const m = claim(d, id);
    if (!m) return;
    game.audio.reward();
    ui.burst(e.clientX, e.clientY, ['#ffd166', '#7dffb0', '#22e8ff']);
    // Missions terminées → motos offertes (GLITCH)
    const earned = newlyEarnedBikes(d);
    for (const b of earned) buyBike(d, b.id);
    for (const done of bikeUnlocked(d)) ui.toast(`✔ ${t('mission_done')} : ${missionText(done)}`, '#7dffb0');
    game.save.save();
    game.onProfileChanged();
    ui.bumpCoins();
    if (earned.length) ui.revealBike(earned[0].id, () => ui.show('missions'));
    else render();
  }

  /** Boîte lumineuse : elle tremble, s'ouvre au toucher et libère la récompense. */
  function openBox() {
    const d = data();
    const box = $('#reveal');
    box.textContent = '';
    const chest = h('div.box');
    const result = h('div', { style: { minHeight: '90px' } });
    box.append(h('div.rays'), h('div.kicker', {}, t('daily')), chest, result);
    ui.show('reveal');
    let opened = false;
    chest.addEventListener('click', open);
    setTimeout(open, 1400);
    function open() {
      if (opened) return;
      opened = true;
      const r = claimDaily(d);
      game.save.save();
      game.onProfileChanged();
      chest.classList.add('open');
      game.audio.reward();
      game.vibrate([15, 30, 15]);
      const rect = chest.getBoundingClientRect();
      ui.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, ['#ffd166', '#ff2bd6', '#22e8ff', '#ffffff'], 70);
      const lines = [h('div.gain', {}, `+${r.coins} ⬢`)];
      if (r.doubler) lines.push(h('div', { style: { color: 'var(--gold)', fontWeight: 700 } }, t('doubler')));
      if (r.item) lines.push(h('div', { style: { color: 'var(--cyan)', fontWeight: 700, fontFamily: 'var(--title)', letterSpacing: '2px' } }, `${t('unlocked')} ${localName(findItem(r.item.slot, r.item.id).name, getLang())}`));
      lines.push(h('button.btn.primary', { style: { marginTop: '10px' }, onclick: () => ui.show('missions') }, 'OK'));
      setTimeout(() => result.append(...lines), 250);
      ui.bumpCoins();
    }
  }

  ui.register('missions', render);
  game.hasPendingRewards = () => dailyState(data()).canClaim || data().missions.active.some((m) => m.done);
}
