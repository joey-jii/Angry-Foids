/*
  Slay Queens Level 1 Guide
  - World coordinates: design width 1700, ground surface is at y = 842 (CFG.ground).
  - Slingshot sits at (330, 665). Place structures on the right side (roughly x: 1000 to 1560).
*/
window.LEVELS = window.LEVELS || {};
window.LEVELS[1] = {
  blocks: [
    // Front stone shield wall (grounded at 842)
    { material: 'stone', shape: 'square', x: 985, y: 812 },
    { material: 'stone', shape: 'square', x: 985, y: 752 },

    // Ground floor pillars (842 -> 692)
    { material: 'stone', shape: 'plank', x: 1085, y: 767, upright: true },
    { material: 'wood',  shape: 'plank', x: 1205, y: 767, upright: true },
    { material: 'stone', shape: 'plank', x: 1325, y: 767, upright: true },
    { material: 'wood',  shape: 'plank', x: 1445, y: 767, upright: true },
    { material: 'stone', shape: 'plank', x: 1565, y: 767, upright: true },

    // First roof spans (692 -> 664)
    { material: 'wood',  shape: 'plank', x: 1145, y: 678 },
    { material: 'stone', shape: 'plank', x: 1265, y: 678 },
    { material: 'wood',  shape: 'plank', x: 1385, y: 678 },
    { material: 'stone', shape: 'plank', x: 1505, y: 678 },

    // Second floor supports (664 -> 514)
    { material: 'stone', shape: 'plank', x: 1175, y: 589, upright: true },
    { material: 'wood',  shape: 'plank', x: 1325, y: 589, upright: true },
    { material: 'stone', shape: 'plank', x: 1475, y: 589, upright: true },

    // Second roof spans (514 -> 486)
    { material: 'stone', shape: 'plank', x: 1250, y: 500 },
    { material: 'wood',  shape: 'plank', x: 1400, y: 500 },

    // Top watchtower seated flush on 486 (486 -> 336)
    { material: 'glass', shape: 'plank',  x: 1265, y: 411, upright: true },
    { material: 'glass', shape: 'plank',  x: 1385, y: 411, upright: true },
    { material: 'stone', shape: 'plank',  x: 1325, y: 322 },
    { material: 'glass', shape: 'square', x: 1325, y: 278 }
  ],
  enemies: [
    { type: 1, x: 1145, y: 815 },
    { type: 2, x: 1265, y: 813 },
    { type: 2, x: 1385, y: 813 },
    { type: 3, x: 1505, y: 812 },
    { type: 3, x: 1250, y: 635 },
    { type: 4, x: 1400, y: 633 },
    { type: 3, x: 1325, y: 378 }
  ]
};

