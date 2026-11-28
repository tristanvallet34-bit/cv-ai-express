/**
 * GameManager — orchestre le jeu : boucle à pas fixe, états, liaisons entre modules.
 *
 *   menu    : menus affichés ; en arrière-plan la moto roule seule (pilote automatique)
 *   playing : la moto roule, le joueur pilote
 *   paused  : partie figée, menu de pause
 *   crashed : la moto a explosé ; ralenti, puis écran de fin
 *   over    : écran de fin de partie (REJOUER / MENU)
 */
import { PHYS, cruiseSpeed } from './config.js';
import { PhysicsWorld } from './physics.js';
import { Track } from './track.js';
import { Bike } from './bike.js';
import { Camera } from './camera.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Effects } from './effects.js';
import { Score } from './score.js';
import { MotionFX } from './motion.js';
import { themeAt, THEMES } from './themes.js';
import { SaveManager } from './save.js';
import { AudioManager } from './audio.js';
import { UI } from './ui.js';
import { setLang } from './i18n.js';
import { makeAutopilot } from './autopilot.js';
import { bikeDef, resolveLook } from './data.js';
import { runRewards, levelProgress, newlyEarnedBikes } from './progression.js';
import { t } from './i18n.js';
import { setupShop } from './shop.js';
import { setupMissions } from './missionsui.js';
import { applyRun, refill, missionText } from './missions.js';
import { dailyState } from './rewards.js';

const OVER_DELAY = 0.75; // s entre le crash et l'écran de fin (le temps de voir l'explosion)

export class Game {
  constructor(canvas) {
    this.save = new SaveManager();
    setLang(this.save.data.settings.lang);
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas);
    this.camera = new Camera();
    this.effects = new Effects();
    this.motion = new MotionFX();
    this.audio = new AudioManager();
    this.loadBike();
    this.bike = new Bike(this.bikeDef);
    this.flying = [];     // pièces attirées vers la moto
    this.score = new Score(this.save.data.best.score);
    this.pilot = makeAutopilot();
    this.popups = [];
    this.state = 'menu';
    this.acc = 0;
    this.last = 0;
    this.timeScale = 1;
    this.slowMo = 0;
    this.crashTime = 0;
    this.zone = 0;
    this.seed = (Math.random() * 1e9) | 0;
    this.ui = new UI(this);
    setupShop(this);
    setupMissions(this);
    refill(this.save.data);
    this.save.save();
    this.applySettings();
    this.newRun(true);
    this.ui.show('menu');
    if (dailyState(this.save.data).canClaim) setTimeout(() => this.ui.toast(`★ ${t('daily')}`, '#ffd166'), 900);

    window.addEventListener('resize', () => {
      this.renderer.resize();
      // Téléphone passé en portrait pendant la partie : pause automatique
      if (this.state === 'playing' && innerHeight > innerWidth && matchMedia('(pointer: coarse)').matches) this.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.state === 'playing') this.pause();
        this.audio.suspend();
      } else if (this.audio.ctx) this.audio.unlock();
    });
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  // ---------------------------------------------------------------- réglages

  applySettings() {
    const s = this.save.data.settings;
    setLang(s.lang);
    this.audio.setVolumes(s.music, s.sfx);
    this.input.invert = s.invert;
    this.input.oneButton = s.oneButton;
    this.effects.intensity = 0.3 + 0.7 * s.fx;
    this.motion.intensity = s.fx;
    this.qualityMode = s.saver ? 'low' : s.quality;
    if (this.autoLevel == null) this.autoLevel = 2;
    this.applyQuality();
    this.fpsCap = s.saver ? 30 : 0;
    if (this.ui) this.ui.applyLang();
  }

  /** Niveau effectif : fixé par le joueur, ou choisi automatiquement selon les performances. */
  applyQuality() {
    const names = ['low', 'medium', 'high'];
    const level = this.qualityMode === 'auto' ? this.autoLevel : names.indexOf(this.qualityMode);
    this.qualityLevel = level;
    this.renderer.setQuality(names[level], this.save.data.settings.fx);
    this.effects.maxParts = [180, 320, 500][level];
    this.renderer.ambient.count = [0, 30, 46][level];
  }

  /**
   * Qualité automatique : on mesure l'intervalle entre images et le coût de calcul.
   * Trop lent (< ~48 i/s) → on baisse d'un cran ; large marge pendant 8 s → on remonte.
   */
  monitor(interval, cost) {
    const p = this.perf || (this.perf = { t: 0, n: 0, iv: 0, cost: 0, good: 0 });
    p.n++;
    p.iv += interval;
    p.cost += cost;
    p.t += interval;
    if (p.t < 2000) return;
    const iv = p.iv / p.n;
    const c = p.cost / p.n;
    this.fps = Math.round(1000 / iv);
    p.t = p.n = p.iv = p.cost = 0;
    if (this.qualityMode !== 'auto' || this.fpsCap) return;
    if (iv > 21 && this.autoLevel > 0) {
      this.autoLevel--;
      p.good = 0;
      this.applyQuality();
    } else if (c < 6 && iv < 18 && this.autoLevel < 2) {
      p.good += 2;
      if (p.good >= 8) { this.autoLevel++; p.good = 0; this.applyQuality(); }
    } else p.good = 0;
  }

  vibrate(ms) {
    if (this.save.data.settings.vibration && navigator.vibrate) navigator.vibrate(ms);
  }

  requestFullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    if (!matchMedia('(pointer: coarse)').matches) return; // seulement sur mobile
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    }).catch(() => {});
  }

  // ---------------------------------------------------------------- moto et progression

  /** Moto sélectionnée + personnalisation équipée → réglages physiques et apparence. */
  loadBike() {
    const d = this.save.data;
    this.bikeDef = bikeDef(d.bikes.selected);
    this.look = resolveLook(d.bikes.selected, d.items.equipped);
  }

  levelProgress() {
    return levelProgress(this.save.data);
  }

  // ---------------------------------------------------------------- environnements de départ

  startEnv() {
    return this.save.data.envs.start || 0;
  }

  startEnvName() {
    return THEMES[this.startEnv() % THEMES.length].name;
  }

  hasEnvChoice() {
    return this.save.data.envs.discovered.length > 1;
  }

  cycleStartEnv(dir) {
    const list = [...this.save.data.envs.discovered].sort((a, b) => a - b);
    const i = list.indexOf(this.startEnv());
    this.save.data.envs.start = list[(i + dir + list.length) % list.length];
    this.save.save();
    this.ui.refreshMenu();
    this.newRun(true);
  }

  // ---------------------------------------------------------------- cycle de vie d'une partie

  newRun(attract = false) {
    this.attract = attract;
    this.world = new PhysicsWorld();
    this.track = new Track(this.world, this.seed++, { speedMul: this.bikeDef.speedMul || 1 });
    this.track.update(200, -100);
    this.bike = new Bike(this.bikeDef);
    this.bike.reset(0, this.track.surfaceY(0) + this.bikeDef.wheelR - this.bikeDef.wheelY + 0.05);
    this.effects.clear();
    this.score.reset();
    this.score.best = this.save.data.best.score;
    this.popups.length = 0;
    this.flying.length = 0;
    this.renderer.ambient.parts.length = 0;
    this.runCoins = attract ? null : 0;
    this.motion.restart();
    this.zone = 0;
    this.distance = 0;
    this.timeScale = 1;
    this.slowMo = 0;
    this.crashTime = 0;
    this.camera.aspect = this.renderer.W / this.renderer.H;
    this.camera.snap(this.bike);
    this.applyTheme(true);
  }

  play() {
    this.newRun(false);
    this.state = 'playing';
    this.motion.showBanner(this.theme.name, `ZONE ${this.zone + 1}`);
    this.audio.setTheme(this.theme.index, 1);
  }

  replay() {
    this.ui.show('none');
    this.play();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.engine(0, 0, false, false);
    this.ui.show('pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.last = 0;
    this.ui.show('none');
  }

  toMenu() {
    this.state = 'menu';
    this.newRun(true);
    this.audio.setTheme(this.theme.index, 0);
    this.ui.show('menu');
  }

  resetProgress() {
    this.save.reset();
    this.score.best = 0;
    this.onProfileChanged();
  }

  /** La progression a changé (achat, sélection, réinitialisation) : on recharge la moto. */
  onProfileChanged() {
    const before = this.bikeDef.id;
    this.loadBike();
    if (this.state === 'menu' && before !== this.bikeDef.id) this.newRun(true);
    if (this.ui.current === 'menu') this.ui.refreshMenu();
  }

  // ---------------------------------------------------------------- simulation

  /** Commande envoyée à la moto à chaque pas de physique. */
  control() {
    const s = this.save.data.settings;
    const target = cruiseSpeed(this.bike.x) * (this.bikeDef.speedMul || 1);
    if (this.attract) return { spin: this.pilot(this.bike, this.track), target, sens: 1 };
    const playing = this.state === 'playing';
    return { spin: playing ? this.input.spin : 0, target: playing ? target : 0, sens: s.sensitivity };
  }

  update(dt) {
    const bike = this.bike;
    if (this.state === 'paused') return;
    // Ralenti bref au moment du crash, puis retour progressif à la vitesse normale.
    if (this.slowMo > 0) {
      this.slowMo -= dt;
      this.timeScale = this.slowMo > 0.15 ? 0.22 : 0.22 + (1 - 0.22) * (1 - Math.max(0, this.slowMo) / 0.15);
    } else this.timeScale = 1;
    const sdt = dt * this.timeScale;
    const live = this.state === 'playing' || (this.state === 'menu' && !bike.crash);

    if (live) {
      this.acc += sdt;
      let n = 0;
      while (this.acc >= PHYS.dt && n++ < PHYS.maxSubSteps) {
        bike.step(PHYS.dt, this.world, this.control());
        this.acc -= PHYS.dt;
        if (bike.crash) break;
      }
      if (n >= PHYS.maxSubSteps) this.acc = 0;
      this.handleBikeEvents();
      if (!bike.crash && bike.y < this.track.killY(bike.x)) bike.crash = { cause: 'void' };
      if (bike.crash) this.onCrash();
    } else {
      this.crashTime += dt;
      if (this.state === 'crashed' && this.crashTime > OVER_DELAY) this.finishRun();
      if (this.state === 'menu' && this.crashTime > 1.4) this.newRun(true);
    }

    this.effects.update(sdt, this.world);
    this.track.update(bike.x + 160, bike.x - 60);
    if (this.state === 'playing' || this.state === 'menu') {
      this.distance = Math.max(this.distance, bike.x);
      if (this.state === 'playing') this.score.update(dt, this.distance);
    }
    this.updatePopups(dt);
    this.updateCoins(sdt);
    this.applyTheme(false);
    this.renderer.updateAmbient(sdt, bike.crash ? 0 : bike.speed, this.save.data.settings.fx);
    this.motion.update(sdt, bike, this.renderer.W, this.renderer.H, !bike.crash);
    this.audio.engine(bike.speed, bike.throttle, !bike.crash && (this.state === 'playing' || this.state === 'menu'), bike.airborne);

    this.camera.aspect = this.renderer.W / this.renderer.H;
    if (!bike.crash) this.camera.update(sdt, bike, this.groundBelow());
    else this.camera.shake = Math.max(0, this.camera.shake - dt * 2);
  }

  /** Ambiance : fondu des couleurs entre zones, bannière et musique à l'entrée d'une zone. */
  applyTheme(force) {
    const theme = themeAt(this.distance, this.startEnv());
    this.theme = theme;
    this.renderer.setTheme(theme);
    if (theme.zone !== this.zone || force) {
      const changed = theme.zone !== this.zone;
      this.zone = theme.zone;
      if (changed && this.state === 'playing') {
        this.motion.showBanner(theme.name, `ZONE ${theme.zone + 1}`);
        this.onZoneEntered(theme);
      }
      this.audio.setTheme(theme.index, this.state === 'playing' ? 1 : 0);
    }
  }

  /** Nouvelle zone atteinte : l'environnement est découvert (sélectionnable au départ). */
  onZoneEntered(theme) {
    const env = this.save.data.envs;
    if (!env.discovered.includes(theme.index)) {
      env.discovered.push(theme.index);
      this.save.save();
      this.ui.toast(t('env_discovered', { name: theme.name }), `rgb(${theme.track})`);
    }
  }

  /** Pièces : attirées vers la moto quand elle passe à proximité, puis encaissées. */
  updateCoins(dt) {
    const b = this.bike;
    if (!b.crash && this.state !== 'over') {
      const cx = b.x;
      const cy = b.y + 0.4;
      for (const c of this.track.coins) {
        if (c.taken) continue;
        if (c.x > cx + 3) break;
        if (c.x < cx - 3) continue;
        const dx = c.x - cx;
        const dy = c.y - cy;
        if (dx * dx + dy * dy < 2.2 * 2.2) {
          c.taken = true;
          this.flying.push({ x: c.x, y: c.y, t: 0 });
        }
      }
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt;
      const k = Math.min(1, f.t / 0.16);
      f.x += (b.x - f.x) * k;
      f.y += (b.y + 0.4 - f.y) * k;
      if (f.t >= 0.16) {
        this.flying.splice(i, 1);
        if (this.runCoins != null && !b.crash) {
          this.runCoins++;
          this.audio.coin();
          this.effects.burst(b.x, b.y + 0.4, 5, 4, '#ffd166', 0, 1, Math.PI, 0.35);
        }
      }
    }
  }

  handleBikeEvents() {
    const bike = this.bike;
    const fx = this.effects;
    const playing = this.state === 'playing';
    const look = this.look || {};
    for (const e of bike.events) {
      if (e.type === 'takeoff' && playing) this.audio.jump();
      if (e.type !== 'land' || bike.crash) continue;
      if (playing) {
        const res = this.score.land(e, this.track.difficulty(bike.x));
        if (res.flips) this.audio.flip(res.flips);
        if (res.landing === 'perfect' && res.tricks.length) {
          this.audio.perfect();
          this.vibrate(15);
          fx.ring(bike.x, bike.y - 0.6, '#7dffb0', 3, 0.45);
          this.camera.zoomPunch = 1;
        }
        if (res.gained >= 250) {
          // Figure spectaculaire : léger zoom et flash aux couleurs de la zone
          this.camera.zoomPunch = Math.max(this.camera.zoomPunch, Math.min(1, res.gained / 600));
          this.motion.punch(this.theme.track, Math.min(0.3, res.gained / 2500));
        }
      }
      this.audio.land(e.impact);
      // Étincelles proportionnelles à la violence de la réception
      const n = Math.min(40, 6 + e.impact * 2.5);
      for (const wh of bike.wheels) {
        if (!wh.contact) continue;
        const [rx, ry] = bike.rot(wh.lx, wh.ly);
        const cx = bike.x + rx - wh.nx * bike.def.wheelR;
        const cy = bike.y + ry - wh.ny * bike.def.wheelR;
        fx.burst(cx, cy, n / 2, 4 + e.impact * 0.6, look.spark || bike.def.color, wh.nx, wh.ny, 1.2, 0.45);
      }
      if (e.airTime > 0.7) this.camera.shake = Math.min(1, e.impact * 0.05);
    }
    bike.events.length = 0;
    if (bike.boostTime > 0.85 && !this.wasBoost && playing) this.audio.boost();
    this.wasBoost = bike.boostTime > 0.85;
    // Le châssis frotte sans casser : gerbe d'étincelles orange, combo perdu
    if (bike.bodyHit && !bike.crash && playing) this.score.scrape();
    if (bike.bodyHit && !bike.crash && Math.random() < 0.5) {
      fx.burst(bike.x, bike.y - 0.2, 3, 5, '#ffaa33', -1, 0.6, 0.8, 0.3);
    }
  }

  onCrash() {
    this.crashTime = 0;
    this.effects.explodeBike(this.bike, this.look);
    if (this.state === 'menu') return; // mode démo : on repart discrètement
    this.state = 'crashed';
    this.slowMo = 0.45;
    this.camera.shake = 1;
    this.motion.punch('255,140,80', 0.45);
    this.audio.crash();
    this.vibrate([40, 30, 80]);
  }

  /** Fin de partie : records et sauvegarde, puis écran de fin. */
  finishRun() {
    this.state = 'over';
    const sc = this.score;
    sc.distancePts = Math.max(sc.distancePts, this.distance);
    const newRecord = sc.finish();
    const d = this.save.data;
    d.best.score = Math.max(d.best.score, sc.total);
    d.best.distance = Math.max(d.best.distance, Math.floor(this.distance));
    d.stats.runs++;
    d.stats.distance += Math.floor(this.distance);
    d.stats.flips += sc.stats.flips;
    d.stats.figures += sc.stats.figures;
    const res = {
      score: sc.total, distance: this.distance, best: d.best.score, newRecord,
      stats: sc.stats, coins: 0, missions: [], levelUps: [],
    };
    this.onRunFinished(res);
    this.save.save();
    this.ui.showGameOver(res);
  }

  /** Récompenses de fin de partie : pièces, XP, niveaux ; puis missions (étape 9). */
  onRunFinished(res) {
    const d = this.save.data;
    const r = runRewards(d, {
      coins: this.runCoins || 0, distance: this.distance, figures: res.stats.figures,
      score: res.score, newRecord: res.newRecord,
    });
    res.coins = r.coins;
    res.coinsDetail = r.detail;
    res.xp = r.xp;
    res.levelUps = r.levelUps;
    this.onRunRewards(res);
    this.pendingBikes = newlyEarnedBikes(d);
  }

  /** Bilan de la partie appliqué aux missions ; celles qui sont accomplies s'affichent en fin de partie. */
  onRunRewards(res) {
    const st = res.stats;
    const done = applyRun(this.save.data, {
      distance: Math.floor(this.distance), score: res.score, maxCombo: st.maxCombo, zone: this.zone + 1,
      flips: st.flips, coins: this.runCoins || 0, perfects: st.perfects, doubles: st.doubles,
      insanes: st.insanes, gaps: st.gaps,
    });
    res.missions = done.map(missionText);
  }

  /** Transforme les messages du score en textes animés ancrés au-dessus de la moto (+ sons). */
  updatePopups(dt) {
    const feed = this.score.feed;
    let slot = 0;
    while (feed.length) {
      const m = feed.shift();
      if (m.kind === 'combo') this.audio.combo(this.score.multiplier);
      if (m.kind === 'bad') this.audio.comboLost();
      if (m.kind === 'record') { this.audio.record(); this.motion.punch('255,255,255', 0.25); }
      for (const p of this.popups) if (p.kind !== 'record') p.slot++;
      this.popups.push({ ...m, t: 0, life: m.kind === 'record' ? 2 : 1.4, slot: 0, delay: slot++ * 0.08 });
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.t += dt;
      if (p.t > p.life || p.slot > 4) this.popups.splice(i, 1);
    }
  }

  /** Hauteur de la piste sous (ou juste devant) la moto, pour la caméra. */
  groundBelow() {
    const b = this.bike;
    const y = this.track.surfaceY(b.x + b.vx * 0.3);
    return y == null ? this.track.surfaceY(b.x) : y;
  }

  // ---------------------------------------------------------------- rendu et boucle

  render() {
    const r = this.renderer;
    const inRun = this.state === 'playing' || this.state === 'paused' || this.state === 'crashed';
    r.background(this.camera);
    r.worldTransform(this.camera);
    r.track(this.track, this.camera);
    r.coins(this.track, this.flying, this.camera);
    r.trail(this.motion.trail, this.look);
    if (!this.bike.crash) r.bike(this.bike, this.motion.reveal, this.look);
    this.effects.draw(r.ctx, r.ppm);
    if (inRun) {
      r.hud(this);
      r.popups(this);
    }
    r.motionOverlay(this.motion, this);
    if (this.state === 'playing') r.touchZones(this.input);
  }

  frame(t) {
    if (this.fpsCap && this.last && t - this.last < 1000 / this.fpsCap - 2) return;
    const interval = this.last ? t - this.last : 16.7;
    const dt = Math.min(0.05, interval / 1000);
    this.last = t;
    const t0 = performance.now();
    this.renderer.time += dt;
    this.update(dt);
    this.render();
    if (interval < 200) this.monitor(interval, performance.now() - t0);
  }

  run() {
    const loop = (t) => {
      this.frame(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
