# NEON RIDER ⚡🏍️

Jeu mobile arcade de moto en 2D, style néon et motion design.
100 % web (HTML5 + Canvas 2D, modules ES), sans dépendance ni fichier image ou son externe.
Jouable sur téléphone (tactile, paysage) et au clavier.

## Lancer le jeu
```bash
cd neon-rider && python3 -m http.server 8000
# puis http://localhost:8000 (ou l'IP de l'ordinateur depuis le téléphone, même Wi-Fi)
```
Sur téléphone : menu du navigateur → « Ajouter à l'écran d'accueil » pour l'avoir en plein écran.

## Installer sur téléphone
- **Web / PWA** : héberger le dossier en HTTPS (GitHub Pages, Netlify…), ouvrir la page puis « Ajouter à l'écran d'accueil ». Le jeu fonctionne ensuite hors ligne.
- **Android / iOS (applications natives)** avec [Capacitor](https://capacitorjs.com) — `capacitor.config.json` est fourni :
  ```bash
  npm i -D @capacitor/cli @capacitor/core @capacitor/android @capacitor/ios
  npx cap add android && npx cap add ios
  npx cap sync
  npx cap open android   # Android Studio → générer l'APK / AAB
  npx cap open ios       # Xcode (sur Mac) → archiver pour l'App Store
  ```

## Performances
- La qualité **Auto** mesure l'intervalle entre images et le coût de calcul : sous ~48 i/s elle baisse d'un cran (Haute → Moyenne → Basse), et remonte après 8 s de marge.
- Basse : définition 1×, sans halos ni décor animé ; Moyenne : 1,5× ; Haute : 2×.
- Mode économie d'énergie : 30 i/s et qualité basse.
- Les silhouettes de décor sont mises en cache hors écran ; particules et effets sont recyclés (pools).

## Sauvegarde
Automatique (stockage local). Pour changer d'appareil : Paramètres → Sauvegarde → **Exporter** (code copié), puis **Importer** sur l'autre appareil.
Une synchronisation cloud demanderait un serveur de comptes : non incluse.

## Commandes
| Action | Tactile | Clavier |
|---|---|---|
| Rotation arrière (nez vers le haut) | moitié gauche de l'écran | ← / A / Q |
| Rotation avant (nez vers le bas) | moitié droite de l'écran | → / D |
| Démarrer / rejouer | toucher l'écran | n'importe quelle touche |

La moto avance toute seule. En l'air, on pilote la rotation ; au sol, la commande fait cabrer ou plonger.
Options déjà prêtes dans `Input` (branchées au menu Paramètres à l'étape 7) : inversion des zones, mode un seul bouton.

## Feuille de route
- [x] **1. Moto et physique** : corps rigide sur deux roues à suspension, roue motrice régulée, adhérence, inertie
- [x] **2. Circuit jouable** : génération procédurale par morceaux (plats, pentes, bosses, rouleaux, tables, vides)
- [x] **3. Sauts et rotations** : tremplins calculés sur la trajectoire balistique, bandes d'accélération, rotation progressive
- [x] **4. Collisions et crashs** : casque au sol, réception trop inclinée, impact violent, chute dans le vide ; explosion en fragments, ralenti, rejouer immédiat
- [x] **5. Score et figures** : flips (simple → quadruple), rotation inversée, BIG/INSANE AIR, GAP, réceptions PERFECT/CLEAN, combo multiplicateur (×10 max), score animé, record
- [x] **6. Motion design** : 5 ambiances qui se fondent au fil des zones (Neon City, Sunset Circuit, Cyber Tunnel, Dark Void, Holographic Zone) avec bannière animée, soleil qui respire, formes géométriques flottantes, piliers suspendus, impulsions lumineuses sur la piste, traînée de la moto, lignes de vitesse, lueur de boost, flash et zoom sur les grosses figures, matérialisation holographique de la moto, transition en bandes au redémarrage
- [x] **7. Menus** : menu principal animé (la moto roule seule en fond), paramètres complets, pause, écran de fin (REJOUER / MENU), sauvegarde automatique, audio synthétisé (moteur, effets, musique générative), FR/EN
- [x] **8. Motos et progression** : 8 motos (classique, rapide, légère, lourde, futuristes, légendaires) aux réglages et effets propres, Neon Coins sur la piste (aimantées), niveaux et XP, garage avec plateau tournant, boutique et personnalisation (7 emplacements + 5 styles), 8 environnements à découvrir
- [x] **9. Missions et récompenses** : 3 missions actives renouvelées (12 types, difficulté croissante), récompenses en pièces et XP, récompense du jour sur 7 jours avec série, doubleur et objet offert, collection d'environnements
- [x] **10. Optimisation mobile** : qualité automatique selon les performances mesurées, définition et effets adaptés, cache des décors, plafonds de particules, mode économie (30 i/s), pause automatique (arrière-plan, portrait), plein écran + verrouillage paysage, jeu hors ligne (service worker), icônes d'installation, export/import de la sauvegarde

## Architecture
| Fichier | Module | Rôle |
|---|---|---|
| `js/config.js` | — | Réglages de gameplay (gravité, moto, vitesse de croisière) |
| `js/physics.js` | PhysicsManager | Monde de collision des plateformes, requêtes par seaux en O(1) |
| `js/bike.js` | BikeController | Corps rigide, suspension, traction, rotation, détection de réception et de crash |
| `js/track.js` | TrackManager | Génération du circuit à la volée, difficulté progressive, vides franchissables |
| `js/camera.js` | CameraController | Suivi latéral lissé, anticipation, dézoom en vitesse et en vol |
| `js/input.js` | InputManager | Zones tactiles multi-doigts, clavier, inversion, mode un bouton |
| `js/score.js` | ScoreManager | Détection des figures, points, combo, record |
| `js/themes.js` | — | Palettes des ambiances et fondu entre zones |
| `js/motion.js` | MotionFX | Lignes de vitesse, traînée, flash, bannières, transitions, apparition |
| `js/data.js` | — | Catalogue : motos, silhouettes, personnalisation, styles |
| `js/progression.js` | CurrencyManager | Niveaux/XP, gains de fin de partie, achats et déblocages |
| `js/shop.js` | GarageManager | Garage (plateau tournant), boutique, révélation des motos |
| `js/bikeart.js` | — | Dessin de la moto (jeu, garage, boutique) |
| `js/scenery.js` | — | Décors des 8 environnements, particules d'ambiance |
| `js/missions.js` | MissionManager | Missions : catalogue, progression, récupération |
| `js/rewards.js` | RewardManager | Récompense du jour (cycle de 7 jours, série) |
| `js/missionsui.js` | — | Écran Missions, boîte de récompense animée |
| `js/effects.js` | EffectManager | Étincelles, fragments de crash, ondes de choc (pools) |
| `js/render.js` | Renderer / UI | Décor néon en parallaxe, piste lumineuse, moto, HUD, écrans |
| `js/ui.js` | UIManager | Écrans HTML/CSS, transitions, paramètres, fin de partie, notifications |
| `js/save.js` | SaveManager | Sauvegarde JSON versionnée, valeurs par défaut, migration |
| `js/audio.js` | AudioManager | Son 100 % synthétisé (Web Audio) : moteur, effets, musique par environnement |
| `js/i18n.js` | — | Textes FR / EN |
| `js/autopilot.js` | — | Pilote automatique (démo du menu, tests) |
| `js/game.js` | GameManager | Boucle à pas fixe (240 Hz), états de jeu, record |

Physique : unités en mètres et secondes, axe Y vers le haut, pas fixe de 1/240 s.

## Score
| Figure | Points |
|---|---|
| Flip (arrière ou avant), tolérance ~30° | 100 · double 300 · triple 600 · quadruple 1000 |
| Rotation inversée (≥ 180° dans chaque sens) | 150 |
| BIG AIR (≥ 0,8 s) / INSANE AIR (≥ 1,15 s) | 60 / 150 |
| GAP (vide franchi) | 50 |
| PERFECT FLIP / PERFECT LANDING (< 8°) | 150 / 80 |
| CLEAN LANDING (< 17°) | 40 |
| Distance | 1 pt / m |

Les points de figures sont multipliés par le combo (+1 par figure, max ×10) et par un bonus de difficulté (jusqu'à +50 %).
Le combo se perd sur une réception de travers (> 34°), un frottement du châssis ou après 6 s sans figure.

## Tests
```bash
cd neon-rider && npm test
```
Simulations sans navigateur : stabilité sur du plat, parcours de plusieurs circuits générés,
rotation progressive, pilote automatique qui enchaîne des flips sans crash (preuve que les sauts
sont franchissables et les figures réalisables), et détection des crashs.
