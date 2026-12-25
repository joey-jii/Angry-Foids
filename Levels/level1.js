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

const World = (() => {
  const { Engine, Bodies, Body, Composite, Events } = Matter;
  const IMPACT_STATES = ['Impact1', 'Impact2', 'Impact3', 'Damaged'];
  const IMPACT_FRAME = 0.3;
  const BIRD_CATEGORY = 0x0002, SHOT_CATEGORY = 0x0004;
  let engine, age, debris, enemies, missingLevel, impactCallback;

  function block(spec) {
    const m = CFG.materials[spec.material] || CFG.materials.wood;
    const b = Bodies.rectangle(spec.x, spec.y, spec.w, spec.h, {
      density: m.density,
      friction: Math.max(m.friction, 0.9),
      frictionStatic: Math.max(m.frictionStatic, 1.8),
      restitution: 0,
      frictionAir: 0.02,
      slop: 0.01
    });
    if (spec.angle) Body.setAngle(b, spec.angle);
    b.block = {
      m,
      material: spec.material,
      img: `${spec.material}_${spec.shape}`,
      w: spec.w,
      h: spec.h,
      hp: m.hp
    };
    Composite.add(engine.world, b);
  }

  function addEnemy(spec) {
    const type = Math.min(5, Math.max(1, parseInt(spec.type, 10) || 1));
    const cfg = CFG.enemies[type];
    const radius = cfg.height * 0.42;
    const b = Bodies.circle(spec.x, spec.y, radius, {
      density: cfg.density,
      friction: Math.max(cfg.friction, 0.85),
      frictionStatic: Math.max(cfg.frictionStatic, 1.5),
      restitution: 0,
      frictionAir: 0.02,
      slop: 0.01
    });
    b.enemy = {
      type,
      hp: cfg.hp,
      maxHp: cfg.hp,
      height: cfg.height,
      hurtTimer: 0,
      defeated: false
    };
    enemies.push(b);
    Composite.add(engine.world, b);
  }

  function damageBlockDirect(b, amount) {
    const k = b.block;
    if (!k || k.hp <= 0 || amount <= 0) return;
    k.hp -= amount;
    if (k.hp > 0) return Sfx(k.m.crack);
    Sfx(k.m.brk);
    Particles.emitMaterialBreak(k.material, b.position.x, b.position.y);
    for (const other of enemies) {
      if (!other.enemy || other.enemy.defeated) continue;
      const dist = Math.hypot(other.position.x - b.position.x, other.position.y - b.position.y);
      if (dist < 110) {
        damageEnemyDirect(other, (k.m.hp * 0.3) * (1 - dist / 110));
      }
    }
    Composite.remove(engine.world, b);
    for (let i = 0; i < 6; i++) {
      debris.push({
        x: b.position.x,
        y: b.position.y,
        vx: (Math.random() - 0.5) * 420,
        vy: -Math.random() * 360,
        life: 1,
        color: k.img.startsWith('wood') ? '#c98a45' : k.img.startsWith('glass') ? '#bfe4e4' : '#9ba0a8'
      });
    }
  }

  function damageEnemyDirect(b, amount) {
    const e = b.enemy;
    if (!e || e.defeated || amount <= 0) return;
    e.hp -= amount;
    e.hurtTimer = 0.55;
    if (e.hp > 0) return Sfx('impact_light');
    e.defeated = true;
    Sfx('nihs_reaction');
    Particles.emitEnemyDefeated(b.position.x, b.position.y);
    for (const other of enemies) {
      if (other === b || !other.enemy || other.enemy.defeated) continue;
      if (Math.hypot(other.position.x - b.position.x, other.position.y - b.position.y) < 320) {
        other.enemy.hurtTimer = Math.max(other.enemy.hurtTimer, 0.35);
      }
    }
    Composite.remove(engine.world, b);
    for (let i = 0; i < 8; i++) {
      debris.push({
        x: b.position.x,
        y: b.position.y,
        vx: (Math.random() - 0.5) * 340,
        vy: -Math.random() * 300,
        life: 1,
        color: '#9e1b24'
      });
    }
  }

  function advanceBirdCycle(birdBody) {
    const info = birdBody && birdBody.bird;
    if (!info || info.hidden || info.victory || info.defeated || info.hits) return;
    info.hits = 1;
    info.impactClock = 0;
    info.abilityTimer = 0;
    info.launchTimer = 0;
    info.state = IMPACT_STATES[0];
  }

  function startBirdDefeat(birdBody) {
    const info = birdBody && birdBody.bird;
    if (!info || info.hidden || info.victory || info.defeated) return;
    info.defeated = true;
    info.state = 'Defeat';
    info.defeatTimer = 2.0;
  }

  function onHit({ pairs }) {
    for (const { bodyA: a, bodyB: b } of pairs) {
      const involvesBirdOrShot = Boolean(a.bird || b.bird || a.projectile || b.projectile);
      // Let towers settle cleanly before non-bird collisions deal damage
      if (!involvesBirdOrShot && age < 3.5) continue;
      if (involvesBirdOrShot && age < 0.4) continue;

      const va = Body.getVelocity(a), vb = Body.getVelocity(b);
      const speed = Math.hypot(va.x - vb.x, va.y - vb.y);
      const threshold = involvesBirdOrShot ? 1.5 : Math.max(CFG.minImpact, 3.6);
      if (speed <= threshold) continue;

      const mass = a.isStatic ? b.mass : b.isStatic ? a.mass : (a.mass * b.mass) / (a.mass + b.mass);
      const effMass = involvesBirdOrShot ? Math.max(mass, 1.4) : Math.min(mass, 2.4);
      const mult = involvesBirdOrShot ? 1.55 : 0.7;
      const amount = effMass * (speed - threshold) * mult;

      const hitX = (a.position.x + b.position.x) * 0.5;
      const hitY = (a.position.y + b.position.y) * 0.5;
      const onGround = a.isStatic || b.isStatic;
      if (speed > 4.5) {
        Particles.emitImpact(hitX, hitY, speed / 7, onGround);
      }

      if (a.block) damageBlockDirect(a, amount);
      if (b.block) damageBlockDirect(b, amount);
      if (a.enemy) damageEnemyDirect(a, amount * (involvesBirdOrShot ? 2.4 : 1.25));
      if (b.enemy) damageEnemyDirect(b, amount * (involvesBirdOrShot ? 2.4 : 1.25));
      if (a.bird) advanceBirdCycle(a);
      if (b.bird) advanceBirdCycle(b);
      if (a.projectile && a.projectile.life > 0) {
        Powers.onProjectileHit(a, b, speed);
      }
      if (b.projectile && b.projectile.life > 0) {
        Powers.onProjectileHit(b, a, speed);
      }
      if (impactCallback) impactCallback(a, b, speed, amount);
    }
  }

  function reset(levelInfo) {
    engine = Engine.create({ positionIterations: 20, velocityIterations: 14 });
    age = 0;
    debris = [];
    enemies = [];
    Particles.clear();
    missingLevel = Boolean(levelInfo && levelInfo.missing);
    Events.on(engine, 'collisionStart', onHit);

    const g = CFG.ground;
    Composite.add(engine.world, Bodies.rectangle(1400, g + 100, 4000, 200, { isStatic: true, friction: 0.98, frictionStatic: 2.2 }));

    const data = (levelInfo && levelInfo.data) || LevelLoader.fallbackLevel();
    for (const spec of data.blocks) block(LevelLoader.resolveBlock(spec));
    for (const spec of data.enemies) addEnemy(spec);
  }

  function addBird(x, y, vx, vy, birdType = 1) {
    const b = Bodies.circle(x, y, CFG.birdRadius, {
      density: 0.0035,
      friction: 0.6,
      restitution: 0.3,
      frictionAir: 0,
      collisionFilter: { category: BIRD_CATEGORY }
    });
    b.bird = {
      type: birdType,
      state: 'Launch',
      launchTimer: 0.35,
      impactClock: 0,
      defeatTimer: 0,
      defeated: false,
      victory: false,
      hits: 0,
      abilityTimer: 0,
      powerUsed: false,
      damageMult: 1,
      disguisedAsEnemy: 0,
      hidden: false
    };
    Body.setVelocity(b, { x: vx, y: vy });
    Composite.add(engine.world, b);
    return b;
  }

  function addProjectile(x, y, vx, vy, radius, opts = {}) {
    const b = Bodies.circle(x, y, radius, {
      density: opts.density ?? 0.004,
      friction: 0.4,
      restitution: 0.25,
      frictionAir: 0,
      collisionFilter: { category: SHOT_CATEGORY, mask: ~(SHOT_CATEGORY | BIRD_CATEGORY) }
    });
    b.projectile = {
      kind: opts.kind || 'powerup',
      img: opts.img || null,
      height: opts.height ?? radius * 2.2,
      damage: opts.damage ?? 42,
      splashRadius: opts.splashRadius ?? 110,
      life: opts.life ?? 4.5,
      hit: false
    };
    Body.setVelocity(b, { x: vx, y: vy });
    Composite.add(engine.world, b);
    return b;
  }

  function setAllBlocksSlippery() {
    for (const b of Composite.allBodies(engine.world)) {
      if (b.block) {
        b.friction = 0.01;
        b.frictionStatic = 0.01;
      }
    }
  }

  function clearAllTargets() {
    for (const b of Composite.allBodies(engine.world).slice()) {
      if (b.block) damageBlockDirect(b, 999999);
      else if (b.enemy) damageEnemyDirect(b, 999999);
    }
  }

  function step(dt) {
    const sec = dt / 1000;
    age += sec;
    Engine.update(engine, dt);
    Particles.step(sec);
    for (const body of Composite.allBodies(engine.world)) {
      if (body.bird && !body.bird.hidden) {
        const info = body.bird;
        if (info.launchTimer > 0) info.launchTimer = Math.max(0, info.launchTimer - sec);
        if (info.abilityTimer > 0) info.abilityTimer = Math.max(0, info.abilityTimer - sec);
        if (info.hits && !info.defeated && !info.victory) {
          info.impactClock += sec;
          const frame = Math.floor(info.impactClock / IMPACT_FRAME);
          if (frame < IMPACT_STATES.length) info.state = IMPACT_STATES[frame];
          else startBirdDefeat(body);
        }
        if (info.defeated) {
          info.defeatTimer -= sec;
          if (info.defeatTimer <= 0) {
            Composite.remove(engine.world, body);
          }
        }
      }
      if (body.projectile) {
        body.projectile.life -= sec;
        if (body.projectile.life <= 0 || body.position.x > 2400 || body.position.y > 1200) {
          Composite.remove(engine.world, body);
        }
      }
    }
    for (const eBody of enemies) {
      if (eBody.enemy && !eBody.enemy.defeated && eBody.enemy.hurtTimer > 0) {
        eBody.enemy.hurtTimer = Math.max(0, eBody.enemy.hurtTimer - sec);
      }
    }
    for (const d of debris) {
      d.vy += 900 * sec;
      d.x += d.vx * sec;
      d.y += d.vy * sec;
      d.life -= sec * 1.1;
    }
    debris = debris.filter(d => d.life > 0);
  }

  function isSettled() {
    for (const b of Composite.allBodies(engine.world)) {
      if (b.isStatic || b.projectile) continue;
      if (b.bird && b.bird.defeated) continue;
      if (b.speed > 0.65 || Math.abs(b.angularSpeed) > 0.04) return false;
    }
    return true;
  }

  return {
    reset,
    step,
    addBird,
    addProjectile,
    startBirdDefeat,
    remove: b => Composite.remove(engine.world, b),
    damageBlockDirect,
    damageEnemyDirect,
    setAllBlocksSlippery,
    clearAllTargets,
    isSettled,
    setOnImpact: fn => { impactCallback = fn; },
    get bodies() { return Composite.allBodies(engine.world); },
    get debris() { return debris; },
    get enemies() { return enemies; },
    get missingLevel() { return missingLevel; }
  };
})();