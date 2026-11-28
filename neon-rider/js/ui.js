/**
 * UIManager — menus en HTML/CSS par-dessus le canvas.
 * Navigation entre écrans avec transitions (sortie / entrée en cascade), retours sonores
 * et lumineux sur chaque bouton, notifications, écran de fin de partie animé.
 * Les écrans Garage, Boutique et Missions s'enregistrent via `register()`.
 */
import { t, applyI18n } from './i18n.js';

export const $ = (sel, root = document) => root.querySelector(sel);

/** Petit créateur d'éléments : h('div.card.on', { onclick }, enfants...) */
export function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}

export const ICONS = {
  garage: '<svg viewBox="0 0 24 24"><circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l-1-3H7"/></svg>',
  missions: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  shop: '<svg viewBox="0 0 24 24"><path d="M4 8h16l-1.5 12h-13zM8 8V6a4 4 0 018 0v2"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
};

export function coinTag(n) {
  return h('span.price', {}, h('span.coin-ico'), String(n));
}

export function formatNum(n) {
  return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export class UI {
  constructor(game) {
    this.game = game;
    this.current = null;
    this.back = null;          // écran où revenir depuis les paramètres
    this.renderers = {};       // fonctions de rendu des écrans dynamiques
    for (const el of document.querySelectorAll('[data-ico]')) el.innerHTML = ICONS[el.dataset.ico];
    this.bind();
    this.applyLang();
  }

  /** Enregistre la fonction qui construit un écran dynamique à chaque ouverture. */
  register(name, fn) {
    this.renderers[name] = fn;
  }

  bind() {
    const g = this.game;
    // Retour sonore + éclat lumineux sur tous les boutons
    document.getElementById('ui').addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      g.audio.unlock();
      b.classList.remove('flash-tap');
      void b.offsetWidth;
      b.classList.add('flash-tap');
      if (b.hasAttribute('data-back')) g.audio.back(); else g.audio.click();
    });
    $('#btn-play').addEventListener('click', () => this.leaveMenuAndPlay());
    for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => this.show(b.dataset.go));
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-back]')) {
        const target = this.back || 'menu';
        this.back = null;
        this.show(target);
      }
    });
    $('#btn-pause').addEventListener('click', () => g.pause());
    $('#btn-resume').addEventListener('click', () => g.resume());
    $('#btn-restart').addEventListener('click', () => g.replay());
    $('#btn-pause-menu').addEventListener('click', () => g.toMenu());
    $('#btn-pause-settings').addEventListener('click', () => { this.back = 'pause'; this.show('settings'); });
    $('#env-prev').addEventListener('click', () => g.cycleStartEnv(-1));
    $('#env-next').addEventListener('click', () => g.cycleStartEnv(1));
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (g.state === 'playing') g.pause();
        else if (g.state === 'paused' && this.current === 'pause') g.resume();
        else if (this.current && !['menu', 'over', 'pause', 'reveal'].includes(this.current)) {
          const target = this.back || 'menu';
          this.back = null;
          this.show(target);
        }
      }
      if ((e.code === 'Enter' || e.code === 'Space') && g.state === 'over' && this.current === 'over') g.replay();
    });
  }

  applyLang() {
    applyI18n();
    const s = this.game.save.data.settings;
    $('#controls-hint').textContent = s.oneButton ? t('controls_hint_one') : t('controls_hint');
  }

  /** Affiche un écran (ou 'none' pour la partie) avec transition de sortie de l'écran courant. */
  show(name) {
    const prev = this.current;
    if (prev === name) return;
    if (name === 'menu' || name === 'none' || name === 'over') this.back = null;
    if (prev) {
      const el = $(`#scr-${prev}`);
      if (el) {
        el.classList.remove('active');
        el.classList.add('leaving');
        setTimeout(() => el.classList.remove('leaving'), 220);
      }
    }
    this.current = name === 'none' ? null : name;
    $('#play-ui').hidden = name !== 'none';
    document.body.classList.toggle('in-game', name === 'none' || name === 'pause');
    if (name === 'none') return;
    if (this.renderers[name]) this.renderers[name]();
    if (name === 'menu') this.refreshMenu();
    if (name === 'settings') this.buildSettings();
    const el = $(`#scr-${name}`);
    el.classList.add('active');
    let i = 0;
    for (const c of el.querySelectorAll('.stagger')) c.style.setProperty('--i', i++);
  }

  /** Les éléments du menu s'écartent, puis la partie démarre. */
  leaveMenuAndPlay() {
    const g = this.game;
    g.audio.unlock();
    g.requestFullscreen();
    this.show('none');
    g.play();
    const hint = $('#controls-hint');
    hint.classList.add('show');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => hint.classList.remove('show'), 3200);
  }

  // ---------------------------------------------------------------- menu principal

  refreshMenu() {
    const d = this.game.save.data;
    $('#m-coins').textContent = formatNum(d.coins);
    $('#m-level').textContent = d.level;
    const prog = this.game.levelProgress ? this.game.levelProgress() : 0;
    $('#m-xp').style.width = `${Math.round(prog * 100)}%`;
    $('#env-name').textContent = this.game.startEnvName();
    $('#env-pick').hidden = !this.game.hasEnvChoice();
    const badge = this.game.hasPendingRewards ? this.game.hasPendingRewards() : false;
    $('#badge-missions').hidden = !badge;
    const menu = $('#scr-menu');
    ['.topbar', '.logo', '.env-pick', '.menu-nav'].forEach((sel, i) => {
      const el = $(sel, menu);
      el.classList.add('stagger');
      el.style.setProperty('--i', i);
    });
  }

  bumpCoins() {
    for (const el of document.querySelectorAll('.coins')) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
  }

  // ---------------------------------------------------------------- paramètres

  buildSettings() {
    const g = this.game;
    const s = g.save.data.settings;
    const body = $('#settings-body');
    body.textContent = '';
    const set = (k, v) => { s[k] = v; g.save.save(); g.applySettings(); };
    const row = (label, control) => h('div.set-row.stagger', {}, h('span', {}, t(label)), control);
    const slider = (k, min, max, step) => h('input', {
      type: 'range', min, max, step, value: s[k], 'aria-label': t(k),
      oninput: (e) => set(k, Number(e.target.value)),
    });
    const toggle = (k) => {
      const b = h(`button.toggle${s[k] ? '.on' : ''}`, { 'aria-label': t(k), role: 'switch', 'aria-checked': String(!!s[k]) });
      b.addEventListener('click', () => {
        set(k, !s[k]);
        b.classList.toggle('on', s[k]);
        b.setAttribute('aria-checked', String(s[k]));
        if (k === 'vibration' && s[k]) g.vibrate(30);
      });
      return b;
    };
    const seg = (k, options) => {
      const wrap = h('div.seg');
      for (const [val, label] of options) {
        const b = h(`button${s[k] === val ? '.on' : ''}`, { onclick: () => {
          set(k, val);
          for (const x of wrap.children) x.classList.toggle('on', x === b);
          if (k === 'lang') { this.applyLang(); this.buildSettings(); }
        } }, label);
        wrap.append(b);
      }
      return wrap;
    };
    body.append(
      row('music', slider('music', 0, 1, 0.05)),
      row('sfx', slider('sfx', 0, 1, 0.05)),
      row('quality', seg('quality', [['auto', t('q_auto')], ['low', t('q_low')], ['medium', t('q_medium')], ['high', t('q_high')]])),
      row('fx', slider('fx', 0, 1, 0.1)),
      row('sensitivity', slider('sensitivity', 0.6, 1.4, 0.05)),
      row('invert', toggle('invert')),
      row('onebutton', toggle('oneButton')),
      row('language', seg('lang', [['fr', 'FRANÇAIS'], ['en', 'ENGLISH']])),
      row('vibration', toggle('vibration')),
      row('saver', toggle('saver')),
      row('save_label', h('div', { style: { display: 'flex', gap: '6px' } },
        h('button.btn.small', { onclick: () => {
          const code = g.save.exportCode();
          const done = () => this.toast(t('copied'), '#7dffb0');
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => window.prompt(t('export_prompt'), code));
          else window.prompt(t('export_prompt'), code);
        } }, t('export_save')),
        h('button.btn.small', { onclick: () => {
          const code = window.prompt(t('import_prompt'));
          if (!code) return;
          if (g.save.importCode(code)) { g.applySettings(); g.onProfileChanged(); this.toast(t('import_ok'), '#7dffb0'); this.buildSettings(); }
          else { g.audio.error(); this.toast(t('import_bad'), '#ff5470'); }
        } }, t('import_save')))),
      h('div.set-row.stagger', {}, h('button.btn.danger.small', { onclick: () => {
        if (window.confirm(t('reset_confirm'))) { g.resetProgress(); this.toast(t('reset')); }
      } }, t('reset'))),
    );
    let i = 0;
    for (const c of body.children) c.style.setProperty('--i', i++);
  }

  // ---------------------------------------------------------------- fin de partie

  /** res : { score, distance, best, newRecord, stats, coins, xp, missions[], levelUps[] } */
  showGameOver(res) {
    const box = $('#over');
    box.textContent = '';
    const scoreEl = h('div.big-score', {}, '0');
    const coinsEl = h('b', {}, '0');
    const st = res.stats;
    const figures = st.figures;
    box.append(
      h('h2.crash-title', {}, t('crash')),
      scoreEl,
      h(`div.record${res.newRecord ? '.new' : ''}`, {}, res.newRecord ? `★ ${t('new_record')} ★` : `${t('best')} ${formatNum(res.best)}`),
      h('div.stat-grid', {},
        h('div.stat.stagger', {}, h('small', {}, t('distance')), h('b', {}, `${Math.floor(res.distance)} m`)),
        h('div.stat.coins-stat.stagger', {}, h('small', {}, t('coins')), coinsEl),
        h('div.stat.stagger', {}, h('small', {}, t('figures')), h('b', {}, String(figures))),
        h('div.stat.stagger', {}, h('small', {}, t('best')), h('b', {}, formatNum(res.best))),
      ),
    );
    if (res.coinsDetail) {
      const d = res.coinsDetail;
      const parts = [[t('collected'), d.collected], [t('bonus_distance'), d.distance], [t('bonus_figures'), d.figures], [t('bonus_record'), d.record]]
        .filter(([, v]) => v > 0).map(([k, v]) => `${k} +${v}`);
      if (d.doubled) parts.push('×2');
      box.append(h('div.xp-line', {}, parts.join('  ·  ')));
    }
    if (res.xp) box.append(h('div.xp-line', {}, t('xp_gain', { n: res.xp })));
    const list = h('ul.over-list');
    for (const lv of res.levelUps || []) list.append(h('li.lvl-up.stagger', {}, `${t('level_up', { n: lv.level })}  +${lv.coins}`));
    for (const m of res.missions || []) list.append(h('li.stagger', {}, `✔ ${t('mission_done')} : ${m}`));
    if (list.children.length) box.append(list);
    box.append(h('div.modal-actions', {},
      h('button.btn.primary', { onclick: () => this.game.replay() }, t('replay')),
      h('button.btn.ghost', { onclick: () => this.game.toMenu() }, t('menu')),
    ));
    this.show('over');
    // Le score et les pièces défilent jusqu'à leur valeur finale
    countUp(scoreEl, res.score, 700);
    countUp(coinsEl, res.coins, 900, () => res.coins > 0 && this.game.audio.coin());
    let i = 0;
    for (const c of box.querySelectorAll('.stagger')) c.style.setProperty('--i', 3 + i++);
    if (res.newRecord) this.game.audio.record();
  }

  // ---------------------------------------------------------------- notifications

  toast(text, color) {
    const el = h('div.toast', { style: color ? { borderColor: color, color } : null }, text);
    $('#toasts').append(el);
    setTimeout(() => el.remove(), 2800);
  }

  /** Gerbe de confettis lumineux autour d'un point de l'écran (récompenses). */
  burst(x, y, colors = ['#22e8ff', '#ff2bd6', '#ffd166', '#7dffb0'], n = 36) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 80 + Math.random() * 160;
      const el = h('i.burst', { style: {
        left: `${x}px`, top: `${y}px`, background: colors[i % colors.length],
        boxShadow: `0 0 8px ${colors[i % colors.length]}`,
      } });
      el.style.setProperty('--dx', `${Math.cos(a) * r}px`);
      el.style.setProperty('--dy', `${Math.sin(a) * r}px`);
      document.body.append(el);
      setTimeout(() => el.remove(), 950);
    }
  }
}

function countUp(el, target, ms, onDone) {
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = formatNum(target * e);
    if (k < 1) requestAnimationFrame(step);
    else if (onDone) onDone();
  };
  requestAnimationFrame(step);
}
