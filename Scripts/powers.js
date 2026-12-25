const Powers = (() => {
  const activeProjectiles = [];
  const slimePuddles = [];
  let slimeActive = false;
  let bird7Sweep = null;
  let shakeTime = 0;
  let shakeMag = 0;
  let onBird7Complete = null;
  let onBirdConsumed = null;

  function reset() {
    activeProjectiles.length = 0;
    slimePuddles.length = 0;
    slimeActive = false;
    bird7Sweep = null;
    shakeTime = 0;
    shakeMag = 0;
  }

  function addShake(duration, mag) {
    shakeTime = Math.max(shakeTime, duration);
    shakeMag = Math.max(shakeMag, mag);
  }

  function getShake() {
    if (shakeTime <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * 2 * shakeMag,
      y: (Math.random() - 0.5) * 2 * shakeMag
    };
  }

  function canTrigger(birdBody) {
    if (!birdBody || !birdBody.bird) return false;
    return !birdBody.bird.powerUsed && !birdBody.bird.hits && !birdBody.bird.defeated && !birdBody.bird.hidden;
  }

  function spawnProjectile(origin, vx, vy, opts) {
    const body = World.addProjectile(origin.x, origin.y, vx, vy, opts.radius, opts);
    activeProjectiles.push({ body, ...opts, age: 0, life: 4.5 });
  }

  function consumeBird(birdBody) {
    if (!birdBody || !birdBody.bird) return;
    birdBody.bird.hidden = true;
    World.remove(birdBody);
    if (onBirdConsumed) onBirdConsumed(birdBody);
  }

  function startBird7Sweep(birdBody) {
    consumeBird(birdBody);
    bird7Sweep = {
      x: -180,
      y: 40,
      vx: 1450,
      vy: 560,
      angle: Math.atan2(560, 1450),
      size: 6 * 64,
      cleared: false,
      doneTimer: 0
    };
    addShake(0.95, 16);
    Sfx('camera_shake_rumble');
    Particles.spawn('screen_flash', 0, 0, { alpha: 0.55 });
  }

  function spawnSlimePuddlesAt(pos) {
    slimeActive = true;
    World.setAllBlocksSlippery();
    const baseY = Math.min(CFG.ground - 6, pos.y + 8);
    for (let i = 0; i < 6; i++) {
      slimePuddles.push({
        x: pos.x + (i - 2.5) * 58,
        y: baseY,
        rx: 52 + Math.random() * 22,
        ry: 13 + Math.random() * 6,
        life: 2.0,
        maxLife: 2.0
      });
    }
  }

  function trigger(birdBody, reason = 'tap') {
    if (!canTrigger(birdBody)) return false;
    const info = birdBody.bird;
    const type = info.type;

    info.powerUsed = true;
    info.abilityTimer = 0.75;
    info.state = 'SpecialAbility';
    Sfx('bird_ability');

    if (type === 1) return true;

    const v = Matter.Body.getVelocity(birdBody);
    const birdSpeed = Math.hypot(v.x, v.y);
    const angle = birdSpeed > 0.4 ? Math.atan2(v.y, v.x) : -0.25;
    const powerupSpeed = Math.max(18, birdSpeed * 2);

    if (type === 2) {
      const origin = {
        x: birdBody.position.x + Math.cos(angle) * 36,
        y: birdBody.position.y + Math.sin(angle) * 36
      };
      spawnProjectile(origin, Math.cos(angle) * powerupSpeed, Math.sin(angle) * powerupSpeed, {
        kind: 'blast',
        img: 'Powerups/bird2powerup',
        radius: 26,
        height: 64,
        damage: 135,
        splashRadius: 280,
        knockback: 0.085,
        density: 0.0065
      });
      Particles.emitExplosion(origin.x, origin.y, 0.7);
      return true;
    }

    if (type === 3) {
      Matter.Body.setVelocity(birdBody, { x: v.x * 2, y: v.y * 2 });
      info.damageMult = 2.6;
      info.trail = true;
      Particles.emitExplosion(birdBody.position.x, birdBody.position.y, 0.55);
      addShake(0.18, 6);
      return true;
    }

    if (type === 4) {
      info.disguisedAsEnemy = 3;
      info.damageMult = 1.35;
      Particles.spawn('magic_spark', birdBody.position.x, birdBody.position.y, { size: 110, life: 0.45 });
      return true;
    }

    if (type === 5) {
      const origin = {
        x: birdBody.position.x + Math.cos(angle) * 36,
        y: birdBody.position.y + Math.sin(angle) * 36
      };
      spawnProjectile(origin, Math.cos(angle) * powerupSpeed, Math.sin(angle) * powerupSpeed, {
        kind: 'slime',
        img: null,
        radius: 28,
        height: 56,
        damage: 24,
        splashRadius: 140,
        density: 0.0045
      });
      Particles.burst('smoke', origin.x, origin.y, 4, { minSpeed: 30, maxSpeed: 120, minSize: 35, maxSize: 65, alpha: 0.45 });
      return true;
    }

    if (type === 6) {
      const halfRadius = CFG.birdRadius * 0.5;
      const halfHeight = CFG.birdRadius;
      const origin = {
        x: birdBody.position.x + Math.cos(angle) * 44,
        y: birdBody.position.y + Math.sin(angle) * 44
      };
      for (const spread of [-0.22, 0, 0.22]) {
        const a = angle + spread;
        spawnProjectile(origin, Math.cos(a) * powerupSpeed, Math.sin(a) * powerupSpeed, {
          kind: 'powerup',
          img: 'Powerups/bird6powerup',
          radius: halfRadius,
          height: halfHeight,
          damage: 44,
          splashRadius: 75,
          density: 0.0045
        });
      }
      return true;
    }

    if (type === 7) {
      startBird7Sweep(birdBody);
      return true;
    }

    info.powerUsed = false;
    info.abilityTimer = 0;
    return false;
  }

  function onProjectileHit(projBody, otherBody, speed) {
    const p = projBody.projectile;
    if (!p || p.hit) return;
    if (otherBody && otherBody.bird) return;
    p.hit = true;
    const pos = projBody.position;

    if (p.kind === 'slime') {
      spawnSlimePuddlesAt(pos);
      Sfx('impact_light');
      Particles.burst('smoke', pos.x, pos.y, 5, { minSpeed: 40, maxSpeed: 160, minSize: 40, maxSize: 75, alpha: 0.5 });
      for (const b of World.bodies) {
        if (b.isStatic || b.bird || b.projectile) continue;
        const dist = Math.hypot(b.position.x - pos.x, b.position.y - pos.y);
        if (dist > p.splashRadius) continue;
        const falloff = 1 - dist / p.splashRadius;
        const dmg = p.damage * (0.35 + 0.65 * falloff);
        if (b.block) World.damageBlockDirect(b, dmg);
        if (b.enemy) World.damageEnemyDirect(b, dmg * 0.85);
      }
      World.remove(projBody);
      return;
    }

    if (p.kind === 'powerup') {
      Sfx('impact_light');
      Particles.emitImpact(pos.x, pos.y, 0.55, false);
      for (const b of World.bodies.slice()) {
        if (b.isStatic || b.bird || b.projectile) continue;
        const dist = Math.hypot(b.position.x - pos.x, b.position.y - pos.y);
        if (dist > p.splashRadius) continue;
        const falloff = 1 - dist / p.splashRadius;
        const dmg = p.damage * (0.45 + 0.75 * falloff);
        if (b.block) World.damageBlockDirect(b, dmg);
        if (b.enemy) World.damageEnemyDirect(b, dmg * 1.15);
      }
      World.remove(projBody);
      return;
    }

    const isBlast = p.kind === 'blast';
    Sfx('explosion');
    Particles.emitExplosion(pos.x, pos.y, isBlast ? 1.45 : 0.85);
    addShake(isBlast ? 0.45 : 0.25, isBlast ? 14 : 9);
    if (isBlast) {
      Particles.spawn('screen_flash', 0, 0, { alpha: 0.35 });
    }

    for (const b of World.bodies.slice()) {
      if (b.isStatic || b.bird || b.projectile) continue;
      const dx = b.position.x - pos.x;
      const dy = b.position.y - pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > p.splashRadius) continue;
      const falloff = 1 - dist / p.splashRadius;
      const dmg = p.damage * (0.45 + 0.85 * falloff) + Math.max(0, speed - CFG.minImpact) * 1.4;
      if (isBlast && dist > 1) {
        const push = (0.045 + 0.08 * falloff) * Math.min(b.mass, 4.5);
        Matter.Body.applyForce(b, b.position, {
          x: (dx / dist) * push,
          y: ((dy / dist) - 0.35) * push
        });
      }
      if (b.block) World.damageBlockDirect(b, dmg);
      if (b.enemy) World.damageEnemyDirect(b, dmg * (isBlast ? 1.4 : 1.2));
    }
    World.remove(projBody);
  }

  function onBirdImpact(birdBody, otherBody, speed) {
    if (!birdBody || !birdBody.bird) return;
    const mult = birdBody.bird.damageMult || 1;
    if (mult > 1 && otherBody) {
      const bonus = Math.max(0, (speed - CFG.minImpact) * (mult - 1) * 1.4);
      if (otherBody.block) World.damageBlockDirect(otherBody, bonus);
      if (otherBody.enemy) World.damageEnemyDirect(otherBody, bonus);
    }
  }

  function step(dtSec) {
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dtSec);
      if (shakeTime === 0) shakeMag = 0;
    }
    if (slimeActive) World.setAllBlocksSlippery();

    for (let i = slimePuddles.length - 1; i >= 0; i--) {
      slimePuddles[i].life -= dtSec;
      if (slimePuddles[i].life <= 0) slimePuddles.splice(i, 1);
    }

    for (let i = activeProjectiles.length - 1; i >= 0; i--) {
      const item = activeProjectiles[i];
      item.age += dtSec;
      if (!item.body || item.body.projectile.life <= 0 || item.age >= item.life) {
        activeProjectiles.splice(i, 1);
      }
    }

    if (bird7Sweep) {
      bird7Sweep.x += bird7Sweep.vx * dtSec;
      bird7Sweep.y += bird7Sweep.vy * dtSec;
      if (Math.random() < 0.85) {
        Particles.burst('embers', bird7Sweep.x - 90, bird7Sweep.y - 35, 2, {
          angle: bird7Sweep.angle + Math.PI,
          spread: 0.6,
          minSpeed: 180,
          maxSpeed: 520,
          gravity: 0,
          minSize: 22,
          maxSize: 44,
          alpha: 1
        });
        Particles.spawn('magic_spark', bird7Sweep.x, bird7Sweep.y, { size: 170, life: 0.22 });
      }
      if (!bird7Sweep.cleared && bird7Sweep.x > 820) {
        bird7Sweep.cleared = true;
        World.clearAllTargets();
        Particles.emitExplosion(1350, 620, 1.5);
        addShake(0.6, 14);
      }
      if (bird7Sweep.x > 2150) {
        bird7Sweep.doneTimer += dtSec;
        if (bird7Sweep.doneTimer >= 0.35) {
          bird7Sweep = null;
          if (onBird7Complete) onBird7Complete();
        }
      }
    }
  }

  function draw(ctx, imgFn, spriteFn) {
    if (slimePuddles.length) {
      ctx.save();
      for (const s of slimePuddles) {
        const alpha = Math.max(0, Math.min(1, s.life / s.maxLife)) * 0.88;
        ctx.fillStyle = `rgba(244, 247, 250, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const b of World.bodies) {
      const p = b.projectile;
      if (!p || p.life <= 0) continue;
      if (p.kind === 'slime') {
        const v = b.velocity || { x: 0, y: 0 };
        const speed = Math.hypot(v.x, v.y);
        const angle = speed > 0.2 ? Math.atan2(v.y, v.x) : b.angle;
        const stretch = Math.min(1.85, 1 + speed * 0.032);
        const squash = Math.max(0.62, 1 / Math.sqrt(stretch));
        const t = performance.now() * 0.012;
        const wobble = Math.sin(t) * 3.5;

        ctx.save();
        ctx.translate(b.position.x, b.position.y);
        ctx.rotate(angle);
        ctx.scale(stretch, squash);

        ctx.fillStyle = 'rgba(246, 249, 252, 0.94)';
        ctx.beginPath();
        ctx.moveTo(30, 0);
        ctx.bezierCurveTo(24, -22 + wobble, -12, -26 - wobble, -46, -4 + wobble * 0.5);
        ctx.bezierCurveTo(-56, 0, -56, 0, -46, 4 - wobble * 0.5);
        ctx.bezierCurveTo(-12, 26 + wobble, 24, 22 - wobble, 30, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
        ctx.beginPath();
        ctx.ellipse(6, -7, 13, 6.5, -0.2, 0, Math.PI * 2);
        ctx.ellipse(-18, 5, 10, 4.5, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }
      const sheet = imgFn(p.img);
      const aspect = (sheet.complete && sheet.naturalWidth && sheet.naturalHeight)
        ? (sheet.naturalWidth / sheet.naturalHeight)
        : 0.7;
      const h = p.height;
      spriteFn(p.img, b.position.x, b.position.y, h * aspect, h, b.angle);
    }

    if (bird7Sweep) {
      const charPath = 'Birds/Bird7/Flying1';
      const fallbackPath = 'Birds/Bird7/Idle';
      const charImg = imgFn(charPath);
      const activePath = (charImg.complete && charImg.naturalWidth) ? charPath : fallbackPath;
      const sheet = imgFn(activePath);
      const aspect = (sheet.complete && sheet.naturalWidth && sheet.naturalHeight)
        ? (sheet.naturalWidth / sheet.naturalHeight)
        : 1.15;
      const w = bird7Sweep.size * aspect;
      const h = bird7Sweep.size;

      ctx.save();
      ctx.translate(bird7Sweep.x, bird7Sweep.y);
      ctx.rotate(bird7Sweep.angle);

      const tailLen = Math.max(260, w * 1.45);
      const grad = ctx.createLinearGradient(w * 0.25, 0, -tailLen, 0);
      grad.addColorStop(0, 'rgba(255, 235, 160, 0.95)');
      grad.addColorStop(0.35, 'rgba(255, 90, 54, 0.75)');
      grad.addColorStop(1, 'rgba(124, 15, 20, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * 0.25, -h * 0.48);
      ctx.quadraticCurveTo(-tailLen * 0.45, -h * 0.72, -tailLen, 0);
      ctx.quadraticCurveTo(-tailLen * 0.45, h * 0.72, w * 0.25, h * 0.48);
      ctx.closePath();
      ctx.fill();

      const flash = imgFn('Particles/Smoke/explosion_flash');
      if (flash.complete && flash.naturalWidth) {
        ctx.globalAlpha = 0.55;
        ctx.drawImage(flash, -w * 0.85, -h * 0.75, w * 1.45, h * 1.5);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.shadowColor = '#ff7b36';
      ctx.shadowBlur = 28;
      if (sheet.complete && sheet.naturalWidth) {
        ctx.drawImage(sheet, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }
  }

  return {
    reset,
    trigger,
    onBirdImpact,
    onProjectileHit,
    step,
    draw,
    addShake,
    getShake,
    setOnBird7Complete: fn => { onBird7Complete = fn; },
    setOnBirdConsumed: fn => { onBirdConsumed = fn; },
    get projectiles() { return activeProjectiles; },
    get slimeActive() { return slimeActive; },
    get bird7Sweep() { return bird7Sweep; }
  };
})();