/**
 * Textes de l'interface en français et en anglais.
 * t('clé', { n: 3 }) remplace {n} dans le texte. Les noms de figures restent en anglais
 * (style arcade), comme les noms des motos et des environnements.
 */
const STR = {
  fr: {
    play: 'JOUER', garage: 'GARAGE', missions: 'MISSIONS', shop: 'BOUTIQUE', settings: 'PARAMÈTRES',
    level: 'NIV.', back: 'RETOUR', resume: 'REPRENDRE', restart: 'RECOMMENCER', menu: 'MENU', replay: 'REJOUER',
    paused: 'PAUSE', crash: 'CRASH', score: 'Score', distance: 'Distance', coins: 'Pièces', figures: 'Figures',
    best: 'Record', new_record: 'NOUVEAU RECORD !', start_env: 'DÉPART', tagline: 'Chaque saut est une animation',
    music: 'Musique', sfx: 'Effets sonores', quality: 'Qualité graphique', q_auto: 'Auto', q_low: 'Basse',
    q_medium: 'Moyenne', q_high: 'Haute', fx: 'Intensité des effets lumineux', sensitivity: 'Sensibilité des commandes',
    invert: 'Inverser les commandes', onebutton: 'Mode un seul bouton', language: 'Langue', vibration: 'Vibrations',
    saver: 'Économie d\'énergie', reset: 'Réinitialiser la progression',
    reset_confirm: 'Effacer toute la progression (pièces, motos, missions) ? Les réglages sont conservés.',
    controls_hint: 'Gauche : rotation arrière · Droite : rotation avant',
    controls_hint_one: 'Appui n\'importe où : rotation arrière',
    rotate_device: 'Tournez votre téléphone en paysage',
    // Garage, boutique
    select: 'CHOISIR', selected: 'ÉQUIPÉE', buy: 'ACHETER', locked_level: 'Niveau {n} requis',
    locked_missions: '{n} missions terminées', customize: 'PERSONNALISER', stat_speed: 'Vitesse',
    stat_spin: 'Rotation', stat_stability: 'Stabilité', stat_grip: 'Adhérence',
    r_common: 'Commune', r_rare: 'Rare', r_epic: 'Épique', r_legendary: 'Légendaire',
    c_classic: 'Classique', c_fast: 'Rapide', c_light: 'Légère', c_heavy: 'Lourde', c_future: 'Futuriste', c_legend: 'Légendaire',
    tab_bikes: 'Motos', tab_paint: 'Peintures', tab_wheels: 'Roues', tab_glow: 'Lumières', tab_trail: 'Traînées',
    tab_particles: 'Particules', tab_crash: 'Crash', tab_decal: 'Décors', tab_styles: 'Styles',
    equip: 'ÉQUIPER', equipped: 'ÉQUIPÉ', owned: 'POSSÉDÉ', not_enough: 'Pas assez de pièces',
    unlocked: 'DÉBLOQUÉ !', new_bike: 'NOUVELLE MOTO', drag_rotate: 'Glissez pour faire tourner',
    collection: 'Collection {a}/{b}', free: 'GRATUIT',
    // Missions et récompenses
    claim: 'RÉCUPÉRER', mission_done: 'Mission accomplie', daily: 'RÉCOMPENSE DU JOUR', day: 'Jour {n}',
    open_box: 'OUVRIR', come_back: 'Revenez demain !', streak: 'Série : {n} jour(s)', reward: 'Récompense',
    doubler: 'Pièces ×2 à la prochaine partie', doubler_active: 'Pièces ×2 actif',
    level_up: 'NIVEAU {n} !', earned: 'Pièces gagnées', collected: 'Ramassées', bonus_distance: 'Distance',
    bonus_figures: 'Figures', bonus_record: 'Record', xp_gain: '+{n} XP',
    environments: 'Environnements', undiscovered: 'À découvrir',
    m_distance_run: 'Parcourir {n} m en une partie', m_flips_total: 'Réaliser {n} flips',
    m_score_run: 'Obtenir {n} points en une partie', m_coins_total: 'Ramasser {n} pièces',
    m_perfect_total: 'Réussir {n} réceptions parfaites', m_combo_run: 'Atteindre un combo ×{n}',
    m_double_total: 'Réussir {n} double flip(s)', m_insane_total: 'Réussir {n} INSANE AIR',
    m_runs: 'Jouer {n} parties', m_gaps_total: 'Franchir {n} vides', m_zone_run: 'Atteindre la zone {n} sans crash',
    m_unlock_bike: 'Débloquer une nouvelle moto',
    env_discovered: 'Nouvel environnement : {name}',
    save_label: 'Sauvegarde', export_save: 'EXPORTER', import_save: 'IMPORTER', copied: 'Code de sauvegarde copié',
    import_prompt: 'Collez votre code de sauvegarde :', import_ok: 'Sauvegarde importée', import_bad: 'Code invalide',
    export_prompt: 'Copiez ce code pour retrouver votre progression sur un autre appareil :',
  },
  en: {
    play: 'PLAY', garage: 'GARAGE', missions: 'MISSIONS', shop: 'SHOP', settings: 'SETTINGS',
    level: 'LV', back: 'BACK', resume: 'RESUME', restart: 'RESTART', menu: 'MENU', replay: 'REPLAY',
    paused: 'PAUSED', crash: 'CRASH', score: 'Score', distance: 'Distance', coins: 'Coins', figures: 'Tricks',
    best: 'Best', new_record: 'NEW RECORD!', start_env: 'START', tagline: 'Every jump is an animation',
    music: 'Music', sfx: 'Sound effects', quality: 'Graphics quality', q_auto: 'Auto', q_low: 'Low',
    q_medium: 'Medium', q_high: 'High', fx: 'Light effects intensity', sensitivity: 'Control sensitivity',
    invert: 'Invert controls', onebutton: 'One-button mode', language: 'Language', vibration: 'Vibration',
    saver: 'Battery saver', reset: 'Reset progress',
    reset_confirm: 'Erase all progress (coins, bikes, missions)? Settings are kept.',
    controls_hint: 'Left: backward spin · Right: forward spin',
    controls_hint_one: 'Tap anywhere: backward spin',
    rotate_device: 'Rotate your phone to landscape',
    select: 'SELECT', selected: 'EQUIPPED', buy: 'BUY', locked_level: 'Level {n} required',
    locked_missions: '{n} missions completed', customize: 'CUSTOMIZE', stat_speed: 'Speed',
    stat_spin: 'Spin', stat_stability: 'Stability', stat_grip: 'Grip',
    r_common: 'Common', r_rare: 'Rare', r_epic: 'Epic', r_legendary: 'Legendary',
    c_classic: 'Classic', c_fast: 'Fast', c_light: 'Light', c_heavy: 'Heavy', c_future: 'Futuristic', c_legend: 'Legendary',
    tab_bikes: 'Bikes', tab_paint: 'Paint', tab_wheels: 'Wheels', tab_glow: 'Lights', tab_trail: 'Trails',
    tab_particles: 'Particles', tab_crash: 'Crash', tab_decal: 'Decals', tab_styles: 'Styles',
    equip: 'EQUIP', equipped: 'EQUIPPED', owned: 'OWNED', not_enough: 'Not enough coins',
    unlocked: 'UNLOCKED!', new_bike: 'NEW BIKE', drag_rotate: 'Drag to rotate',
    collection: 'Collection {a}/{b}', free: 'FREE',
    claim: 'CLAIM', mission_done: 'Mission complete', daily: 'DAILY REWARD', day: 'Day {n}',
    open_box: 'OPEN', come_back: 'Come back tomorrow!', streak: 'Streak: {n} day(s)', reward: 'Reward',
    doubler: 'Coins ×2 next run', doubler_active: 'Coins ×2 active',
    level_up: 'LEVEL {n}!', earned: 'Coins earned', collected: 'Collected', bonus_distance: 'Distance',
    bonus_figures: 'Tricks', bonus_record: 'Record', xp_gain: '+{n} XP',
    environments: 'Environments', undiscovered: 'Undiscovered',
    m_distance_run: 'Ride {n} m in one run', m_flips_total: 'Do {n} flips',
    m_score_run: 'Score {n} points in one run', m_coins_total: 'Collect {n} coins',
    m_perfect_total: 'Land {n} perfect landings', m_combo_run: 'Reach a ×{n} combo',
    m_double_total: 'Land {n} double flip(s)', m_insane_total: 'Land {n} INSANE AIR',
    m_runs: 'Play {n} runs', m_gaps_total: 'Clear {n} gaps', m_zone_run: 'Reach zone {n} without crashing',
    m_unlock_bike: 'Unlock a new bike',
    env_discovered: 'New environment: {name}',
    save_label: 'Save data', export_save: 'EXPORT', import_save: 'IMPORT', copied: 'Save code copied',
    import_prompt: 'Paste your save code:', import_ok: 'Save imported', import_bad: 'Invalid code',
    export_prompt: 'Copy this code to restore your progress on another device:',
  },
};

let lang = 'fr';

export function setLang(l) {
  lang = STR[l] ? l : 'fr';
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export function getLang() {
  return lang;
}

export function t(key, vars) {
  let s = STR[lang][key] ?? STR.fr[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return s;
}

/** Met à jour tous les éléments portant data-i18n="clé". */
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
}
