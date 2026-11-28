/**
 * Réglages de gameplay centralisés. Toutes les unités sont en mètres, secondes, radians.
 * Le monde physique a l'axe Y vers le HAUT (le rendu inverse l'axe).
 */
export const PHYS = {
  dt: 1 / 240,        // pas fixe de la simulation (4 sous-pas par image à 60 fps)
  gravity: 22,        // gravité "arcade", un peu plus forte que la réalité
  maxSubSteps: 24,
};

/** Vitesse de croisière visée selon la distance parcourue : la difficulté monte doucement. */
export function cruiseSpeed(distance) {
  const t = Math.min(1, Math.max(0, distance / 3000));
  return 13 + 5 * t;
}

/** Définition de la moto de base. Les futures motos (étape 8) surchargeront ces valeurs. */
export const BASE_BIKE = {
  id: 'pulse',
  name: 'PULSE',
  mass: 1,
  inertia: 0.6,
  wheelBase: 1.7,     // distance entre les axes
  wheelY: -0.34,      // hauteur des axes par rapport au centre de gravité
  wheelR: 0.42,
  suspK: 900,         // raideur de suspension
  suspC: 30,          // amortissement de suspension
  suspMax: 0.26,      // débattement max avant butée
  grip: 1.7,          // adhérence (coefficient de frottement)
  driveAccel: 26,     // accélération max du moteur
  driveGain: 5,       // réactivité du régulateur de vitesse
  brake: 14,
  tractionLever: 0.25, // part du couple de traction transmise au châssis (cabrage)
  airSpinMax: 9,      // vitesse de rotation max en l'air (rad/s)
  airSpinAccel: 34,   // montée progressive de la rotation
  airSpinDrag: 1.2,   // conservation de la rotation quand on relâche
  groundLean: 7,      // couple de cabrage au sol
  maxLandAngle: 1.2,  // au-delà (~69°) la réception est ratée
  crashImpact: 7,     // vitesse d'impact (m/s) du châssis qui détruit la moto
  // Points du châssis/pilote qui ne doivent pas toucher le sol (repère local).
  body: [
    { x: -0.1, y: 1.0, r: 0.22, part: 'head' },
    { x: -0.8, y: 0.28, r: 0.14, part: 'tail' },
    { x: 0.72, y: 0.36, r: 0.14, part: 'nose' },
    { x: 0.0, y: 0.18, r: 0.2, part: 'tank' },
  ],
  color: '#22e8ff',
  accent: '#ff2bd6',
};
