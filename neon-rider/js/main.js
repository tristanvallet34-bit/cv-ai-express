/** Point d'entrée : crée le jeu et branche les interactions de base. */
import { Game } from './game.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.neonRider = game; // accès console pour le débogage

const start = (e) => {
  e.preventDefault();
  game.start();
};
canvas.addEventListener('pointerdown', start);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') game.start();
});
game.run();
