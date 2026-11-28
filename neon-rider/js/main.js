/** Point d'entrée : crée le jeu, lance la boucle et active le mode hors ligne. */
import { Game } from './game.js';

const game = new Game(document.getElementById('game'));
window.neonRider = game; // accès console pour le débogage
game.run();

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || local) && !/[?&]nosw/.test(location.search)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
