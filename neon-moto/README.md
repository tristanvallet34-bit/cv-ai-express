# Neon Moto 🏍️

Jeu de moto à une seule touche, en néon et motion design. Tout tourne dans le navigateur, sur **PC et mobile**.
100 % HTML5 Canvas + JavaScript, **sans aucune dépendance** : les images, la physique, les sons et la musique sont générés par le code.

## Lancer le jeu
Servez le dossier avec n'importe quel serveur statique, puis ouvrez `index.html` :
```bash
cd neon-moto && python3 -m http.server 8000
# puis http://localhost:8000 (ou l'IP de l'ordi depuis le téléphone, même Wi-Fi)
```
Sur téléphone : menu du navigateur → « Ajouter à l'écran d'accueil » pour l'avoir comme une appli plein écran.
Fonctionne aussi tel quel sur GitHub Pages ou Vercel (site statique).

## Commandes
| | PC | Mobile |
|---|---|---|
| Accélérer (au sol) | Maintenir **Espace** (ou ↑, W, clic) | Maintenir l'écran |
| Salto arrière (en l'air) | Maintenir | Maintenir |
| Pause | Échap / P | Bouton ⏸ |
| Recommencer | R | Menu pause |

## Contenu
- **3 mondes × 8 niveaux** : *Neon City* (ville néon, grille synthwave), *Sunset Drive* (soleil couchant, montagnes), *Void* (portails et gravité inversée)
- **Mode Infini** : piste générée à l'infini, difficulté croissante, le décor change de monde tous les 400 m
- **6 motos** à débloquer avec les étoiles : Volt, Dune, Bolt, Phantom, Pulse, Nova (vitesse, accélération et rotation différentes)
- **Figures** : salto (simple, double, triple…), atterrissage parfait, wheelie, stoppie, looping, « frôlé » (passer au ras des pics)
- **Combos** : chaque figure réussie augmente le multiplicateur (jusqu'à ×10) ; une réception ratée le remet à ×1
- **3 étoiles par niveau** : arriver au bout, atteindre le score cible, ramasser toutes les gemmes
- Checkpoints, tremplins, loopings, pics, turbos, portails, zones d'inversion de gravité

## Motion design
Tracé néon à plusieurs couches de halo, traînée lumineuse, ralentis au sommet des sauts et sur les atterrissages parfaits,
caméra qui dézoome avec la vitesse et se retourne en gravité inversée, moto qui se brise en éclats de néon et pilote
désarticulé au crash, textes qui jaillissent, lignes de vitesse, décors en parallaxe (étoiles, ville, montagnes, formes
géométriques), démo jouée automatiquement derrière l'écran titre.

## Organisation du code
| Fichier | Rôle |
|---|---|
| `js/util.js` | Outils mathématiques, couleurs, sauvegarde locale |
| `js/track.js` | Piste (collisions à sens unique, loopings), constructeur de niveaux, générateur infini |
| `js/physics.js` | Moto (corps rigide à 2 roues), pilote désarticulé, pilote automatique |
| `js/levels.js` | Mondes, motos, les 24 niveaux (format texte compact, documenté dans `track.js`) |
| `js/audio.js` | Moteur, effets et musique synthwave en Web Audio |
| `js/render.js` | Tout le rendu Canvas 2D |
| `js/game.js` | Score, figures, combos, caméra, effets, états de partie |
| `js/ui.js`, `js/main.js` | Menus, garage, HUD, entrées, boucle principale |

## Outils de vérification
```bash
node tools/check-levels.js   # vérifie que les 24 niveaux sont terminables avec chacune des 6 motos
node tools/trace.js 1 5 0    # trace le pilote automatique sur le niveau 1-5 avec la moto n°0
```
