const CFG = {
  ground: 842,
  sling: { x: 330, y: 665 },
  maxPull: 130,
  power: 0.177,
  birdRadius: 32,
  birds: 4,
  materials: {
    wood:  { density: 0.0008, friction: 0.82, frictionStatic: 1.4, restitution: 0.02, hp: 45,  crack: 'wood_crack',   brk: 'wood_break' },
    glass: { density: 0.0007, friction: 0.55, frictionStatic: 1.1, restitution: 0.02, hp: 18,  crack: 'impact_light', brk: 'glass_break' },
    stone: { density: 0.002,  friction: 0.92, frictionStatic: 1.6, restitution: 0.01, hp: 140, crack: 'stone_crack',  brk: 'stone_break' }
  },
  shapes: {
    plank:  { w: 150, h: 28 },
    square: { w: 60,  h: 60 }
  },
  enemies: {
    1: { hp: 22, height: 64, density: 0.0012, friction: 0.78, frictionStatic: 1.2, restitution: 0.04 },
    2: { hp: 32, height: 68, density: 0.0014, friction: 0.78, frictionStatic: 1.2, restitution: 0.04 },
    3: { hp: 40, height: 70, density: 0.0015, friction: 0.78, frictionStatic: 1.2, restitution: 0.04 },
    4: { hp: 55, height: 74, density: 0.0018, friction: 0.82, frictionStatic: 1.3, restitution: 0.03 },
    5: { hp: 85, height: 82, density: 0.0022, friction: 0.88, frictionStatic: 1.4, restitution: 0.02 }
  },
  minImpact: 3.0
};