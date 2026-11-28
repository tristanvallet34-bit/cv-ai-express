/** Point d'entrée : crée le jeu et lance la boucle. */
import { Game } from './game.js';

const game = new Game(document.getElementById('game'));
window.neonRider = game; // accès console pour le débogage
game.run();
