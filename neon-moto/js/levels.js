/* Neon Moto — mondes, motos et niveaux */
(function (NM) {
  'use strict';

  NM.WORLDS = [
    {
      name: 'Neon City', sub: 'Les rues électriques',
      c1: '#00f0ff', c2: '#ff2bd6', accent: '#ff2bd6', ground: '#070214',
      sky: ['#04010c', '#0d0426', '#1b0640'], grid: '#ff2bd6', sun: null, mountains: '#3d1a8a',
      music: { bpm: 112, root: 45, prog: [0, 8, 3, 10] },
    },
    {
      name: 'Sunset Drive', sub: 'La route du crépuscule',
      c1: '#ff9a1f', c2: '#c04bff', accent: '#ffd23f', ground: '#120310',
      sky: ['#0b0218', '#3a0b3d', '#8a2440'], grid: '#ff5fa2', sun: ['#ffd23f', '#ff3d7f'], mountains: '#5a1650',
      music: { bpm: 118, root: 43, prog: [0, 5, 8, 7] },
    },
    {
      name: 'Void', sub: 'Là où la gravité hésite',
      c1: '#ffffff', c2: '#ff1f4b', accent: '#ff1f4b', ground: '#000000',
      sky: ['#000000', '#050507', '#0d0d12'], grid: null, sun: null, mountains: null,
      music: { bpm: 124, root: 40, prog: [0, 1, 8, 7] },
    },
  ];

  NM.BIKES = [
    { name: 'Volt', type: 'Sportive', color: '#00f0ff', stats: { speed: 1, accel: 1, spin: 1 }, need: 0, model: 'sport' },
    { name: 'Dune', type: 'Cross', color: '#ff8a1f', stats: { speed: 0.97, accel: 1.06, spin: 1.12 }, need: 6, model: 'cross' },
    { name: 'Bolt', type: 'Café racer', color: '#ffe53f', stats: { speed: 1.05, accel: 1.04, spin: 0.96 }, need: 14, model: 'cafe' },
    { name: 'Phantom', type: 'Chopper', color: '#b45bff', stats: { speed: 1.09, accel: 0.95, spin: 0.9 }, need: 24, model: 'chopper' },
    { name: 'Pulse', type: 'Trial', color: '#3dff8b', stats: { speed: 0.95, accel: 1.1, spin: 1.22 }, need: 40, model: 'trial' },
    { name: 'Nova', type: 'Hyperbike', color: '#ff4fd8', stats: { speed: 1.1, accel: 1.1, spin: 1.12 }, need: 60, model: 'hyper' },
  ];

  const L = (name, track, hints) => ({ name, track, hints: hints || [] });

  NM.LEVELS = [
    [ // ---------- Neon City ----------
      L('Premier contact',
        'T0 F500 H500,45 F300 g3 H500,65 F300 T1 J160,55,200,40,,,3 F500 W3,280,35 F300 C T2 J170,60,240,45,,,3 F400 g3 H600,85 F300 J170,65,240,40 F500 E',
        ['MAINTENEZ pour accélérer', 'En l’air : MAINTENEZ pour un salto arrière', 'Retombez à plat : atterrissage PARFAIT']),
      L('Boulevard',
        'F400 W4,260,40 F400 J160,60,240,40,,,3 F300 S500,-120 F200 g3 H500,70 S500,120 F300 C J170,65,280,50,,,3 F300 W3,240,45 F200 g3 V500,60 F400 J170,70,300,60 F500 E'),
      L('Les rampes',
        'F400 J160,60,240,40,,,3 F300 J170,70,280,50 F300 J170,70,300,60,,,3 F400 C g4 H700,100 F400 J180,75,320,60,,,3 F300 W3,260,45 F400 J180,75,320,70 F300 J160,60,260,40,,,3 F500 E'),
      L('Turbo',
        'T0 F300 B300 J170,70,380,70,300,60,4 F400 W3,260,40 F200 B260 g3 H600,110 F300 C F200 J170,65,260,40 F300 B300 J180,80,420,90,320,60,5 F400 g3 V600,80 F200 B280 J180,80,400,80,300,60,4 F500 E',
        ['Les flèches donnent un coup de TURBO']),
      L('Looping',
        'T0 F500 O110 F400 g3 H500,60 F300 J170,65,260,50,,,3 F400 C O110 F300 W3,260,40 F400 J170,70,300,60 F400 O115 F300 J170,70,280,50,,,3 F500 E',
        ['Gardez de la vitesse pour le LOOPING']),
      L('Montagnes',
        'F300 S700,-260 F400 J170,60,240,-40,220,0,3 F300 S700,280 F200 g3 H600,120 C F300 S600,-220 W3,260,40 F400 J170,70,300,80,,,3 S700,200 F200 B260 J180,80,400,90,300,60,4 F500 E'),
      L('Grand saut',
        'F300 B300 J180,85,440,100,320,60,5 F400 C J170,70,300,60 F200 B300 J180,85,460,110,320,60,5 F600 O110 F400 C B300 J190,90,480,120,340,60,6 F600 E'),
      L('Neon finale',
        'F300 W4,240,45 F400 J170,70,280,50,,,3 F300 O110 F300 B260 J180,80,400,90,300,60,4 F300 C g3 H600,110 F400 J170,70,300,60 F300 O115 F200 J170,70,280,50,,,3 C F300 S600,-200 F400 J170,60,240,0,220,40,3 S600,200 B300 J190,90,460,110,320,60,5 F600 E'),
    ],
    [ // ---------- Sunset Drive ----------
      L('Pics au couchant',
        'T0 F500 K2 F300 g3 H500,70 F200 K3 F300 J170,65,260,50,,,3 C F300 K3 F300 W3,260,40 F200 K4 F300 J170,70,300,60,,,3 F500 E',
        ['Sautez par-dessus les PICS']),
      L('Double boucle',
        'F400 O110 F150 O115 F400 J170,70,280,50,,,3 F300 C K3 F300 O110 F150 O120 F300 g3 H500,80 F400 J180,75,320,60,,,3 F500 E'),
      L('Falaises',
        'F300 J170,70,300,140,320,80,3 F300 S600,-240 F400 J180,80,340,160,320,80,4 F300 C K3 F200 S600,-200 F400 J180,80,360,180,340,80,4 F300 W3,260,45 F400 J170,70,300,120,300,60,3 F500 E'),
      L('Ruée dorée',
        'F300 B300 K3 F200 B300 J180,85,460,100,320,60,5 F300 O115 F300 C B260 g3 H800,95 F400 J170,70,300,60 F200 B300 J190,90,500,120,340,60,6 F300 K4 F500 E'),
      L('Vagues de chaleur',
        'F300 W5,250,42 F400 J170,70,300,60,,,3 W4,260,45 F200 C K3 F200 W5,250,42 F400 J180,75,320,60,,,3 F200 O115 F300 W4,260,45 F400 J180,80,340,70,,,4 F500 E'),
      L('Route en lacets',
        'F300 S700,-280 F400 J170,60,240,-60,220,0,3 S500,-120 F200 K3 F200 S800,380 F200 C O115 F300 S600,-260 F400 J170,70,280,0,220,40,3 F200 S700,260 B300 J190,90,460,110,320,60,5 F500 E'),
      L('Ciel de feu',
        'F300 B300 J190,90,500,120,340,60,6 F300 K3 F200 J180,80,340,80,,,3 C F200 O110 F150 O120 F300 B300 J190,95,520,130,340,60,6 F300 g3 H700,130 K3 F300 E'),
      L('Crépuscule',
        'F300 W4,250,50 K3 F200 O115 F300 J180,80,340,80,,,4 C F300 S600,-220 K2 F200 S600,220 B300 J190,90,480,120,340,60,5 F300 C O110 F150 O115 F300 K4 F200 J180,80,360,90,,,4 F600 E'),
    ],
    [ // ---------- Void ----------
      L('Portails',
        'T0 F500 P1100,-60 F300 g3 H500,70 F400 J170,65,260,50,,,3 F300 C P1200,80 F300 K3 F300 P1000,-120 F300 J180,75,320,60,,,3 F500 E',
        ['Les PORTAILS vous téléportent plus loin']),
      L('Envers',
        'T0 F600 U280 T1 F300 g3 H500,60 F300 U280 F500 J170,65,260,50,,,3 F300 C U280 F200 W3,260,40 F200 U280 F600 E',
        ['Inversion de GRAVITÉ !', 'Le plafond devient le sol']),
      L('Miroir',
        'F400 U280 F200 J170,65,260,50,,,3 F300 U280 F300 C K3 F300 U300 F200 K3 F300 U300 F300 O110 F500 E'),
      L('Saut quantique',
        'F400 P1000,-80 B300 J180,85,440,100,320,60,5 F300 C U280 F300 P1100,0 F300 U280 F300 J180,80,340,80,,,4 F300 P1000,100 F500 E'),
      L('Chute libre',
        'F300 J170,70,320,160,320,80,3 F300 C U300 F300 J170,70,300,120,300,60,3 F300 U300 F300 C S600,-240 F400 J180,80,360,200,340,80,4 F500 E'),
      L('Labyrinthe',
        'F400 P900,-60 U280 F300 P900,0 F200 U280 F300 C O110 P1000,-80 K3 F300 U300 F200 K2 F200 U300 F500 E'),
      L('Néant',
        'F300 B300 J190,90,480,110,340,60,5 F300 U300 F200 B260 J180,80,400,90,320,60,4 F300 U300 F300 C O110 F150 O115 P1000,-60 K4 F300 E'),
      L('Singularité',
        'F300 O110 F200 U280 F300 J170,70,300,60,,,3 U280 F300 C P1100,-80 K3 F300 B300 J190,90,480,110,340,60,5 F300 C U300 F300 K3 F300 U300 F200 O115 F150 O120 F300 E'),
    ],
  ];

  NM.levelKey = (w, l) => w + '-' + l;
})(globalThis.NM = globalThis.NM || {});
