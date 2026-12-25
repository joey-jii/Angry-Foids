(() => {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const params = new URLSearchParams(location.search);
  const level = Math.min(50, Math.max(1, parseInt(params.get('level'), 10) || 1));
  const images = {};
  const img = path => images[path] || (images[path] = Object.assign(new Image(), { src: `../${path}.png` }));
  const S = CFG.sling, G = 0.001 * (1000 / 60) ** 2;
  const BIRD7_KEY = 'slayQueens.bird7Level';
  const PULL_FLIP_BIRDS = new Set([1, 2, 5]);
  const hasExplicitBirds = Boolean((params.get('birds') || '').trim());
  let queue, pull, activeBirds, flight, view, levelInfo, outcome, settleTimer, queueReactTimer;
  let initialBirdCount, birdsUsed, bird7ClutchRolled;

  function getRareBird7Level() {
    try {
      const saved = sessionStorage.getItem(BIRD7_KEY);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        return Number.isNaN(parsed) ? -1 : parsed;
      }
      const chosen = Math.random() < 0.45 ? (1 + Math.floor(Math.random() * 50)) : -1;
      sessionStorage.setItem(BIRD7_KEY, String(chosen));
      return chosen;
    } catch (_) {
      return -1;
    }
  }

  function pickQueue() {
    const override = (params.get('birds') || '')
      .split(',')
      .map(s => parseInt(s.trim(), 10))
      .filter(n => n >= 1 && n <= 7);
    if (override.length) return override;

    const count = 4 + Math.floor(Math.random() * 2);
    const featuredBird7 = getRareBird7Level() === level;
    const allowBird7 = featuredBird7 || Math.random() < 0.12;
    const pool = allowBird7 ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picked = pool.slice(0, count);
    if (featuredBird7 && !picked.includes(7)) {
      picked[picked.length - 1] = 7;
    }
    return picked;
  }

  function maybeSpawnClutchBird7() {
    if (outcome || hasExplicitBirds || bird7ClutchRolled) return;
    if (birdsUsed < 2) return;
    if (birdsUsed / Math.max(1, initialBirdCount) < 0.6) return;
    bird7ClutchRolled = true;
    if (queue.includes(7)) return;
    // Lucky-level roll: ~22% chance when 60%+ of birds (at least 2) are spent
    if (Math.random() < 0.22) {
      queue.unshift(7);
      queueReactTimer = 1.2;
      Sfx('bird_ability');
      label('Lucky clutch! Bird 7 joined the slingshot.');
    }
  }

  function reset() {
    levelInfo = LevelLoader.load(level);
    Results.close();
    Powers.reset();
    World.reset(levelInfo);
    SurpriseBgm.startAttempt();
    activeBirds = [];
    queueReactTimer = 0;
    birdsUsed = 0;
    bird7ClutchRolled = false;
    World.setOnImpact((a, b, speed) => {
      if (a.bird) Powers.onBirdImpact(a, b, speed);
      if (b.bird) Powers.onBirdImpact(b, a, speed);
    });
    Powers.setOnBirdConsumed(body => {
      activeBirds = activeBirds.filter(entry => entry.body !== body);
      label();
    });
    Powers.setOnBird7Complete(() => {
      label();
    });
    queue = pickQueue();
    initialBirdCount = queue.length;
    pull = null;
    flight = 0;
    outcome = null;
    settleTimer = 0;
    label();
  }

  function aliveEnemies() {
    return World.enemies.filter(e => !e.enemy.defeated).length;
  }

  function label(text) {
    const alive = aliveEnemies();
    const left = queue.length;
    const bossTag = levelInfo && levelInfo.isBoss ? ' [BOSS CITADEL]' : '';
    status.textContent = text || `Level ${level}${bossTag}. Enemies: ${alive} | Birds left: ${left}`;
  }

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const s = Math.min(w / 1700, h / 900);
    view = { dpr, w, h, s, x: (w - 1700 * s) / 2, y: h - 1000 * s };
  }

  const toWorld = e => ({ x: (e.clientX - view.x) / view.s, y: (e.clientY - view.y) / view.s });
  const velocity = () => ({ x: (S.x - pull.x) * CFG.power, y: (S.y - pull.y) * CFG.power });

  function newestActiveBird() {
    for (let i = activeBirds.length - 1; i >= 0; i--) {
      const entry = activeBirds[i];
      const info = entry.body && entry.body.bird;
      if (info && !info.hidden && !info.defeated && !info.powerUsed && !info.hits) return entry;
    }
    return null;
  }

  canvas.addEventListener('pointerdown', e => {
    const p = toWorld(e);
    if (Results.active) {
      Results.handleClick(p.x, p.y);
      return;
    }
    if (outcome) return;
    const nearSling = !pull && queue.length && !Powers.bird7Sweep && Math.hypot(p.x - S.x, p.y - S.y) <= 110;
    if (nearSling) {
      canvas.setPointerCapture(e.pointerId);
      pull = { x: S.x, y: S.y, id: e.pointerId };
      Sfx('slingshot_stretch');
      return;
    }
    const latest = newestActiveBird();
    if (latest && latest.flight > 120) {
      Powers.trigger(latest.body, 'tap');
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!pull || e.pointerId !== pull.id) return;
    const p = toWorld(e), dx = p.x - S.x, dy = p.y - S.y;
    const k = Math.min(1, CFG.maxPull / (Math.hypot(dx, dy) || 1));
    pull.x = S.x + dx * k; pull.y = S.y + dy * k;
  });
  canvas.addEventListener('pointerup', e => {
    if (Results.active) return;
    if (pull && e.pointerId === pull.id) {
      if (Math.hypot(pull.x - S.x, pull.y - S.y) > 20 && queue.length) {
        const v = velocity();
        const nextType = queue.shift();
        birdsUsed += 1;
        const body = World.addBird(pull.x, pull.y, v.x, v.y, nextType);
        activeBirds.push({ body, flight: 0 });
        flight = 0;
        queueReactTimer = 0.8;
        Sfx('bird_launch');
        label();
        maybeSpawnClutchBird7();
      }
      pull = null;
    }
  });
  canvas.addEventListener('pointercancel', () => { pull = null; });
  document.getElementById('restart').onclick = reset;

  function sprite(path, x, y, w, h, angle = 0, flipX = false) {
    const i = img(path);
    if (!i.complete || !i.naturalWidth) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(flipX ? -1 : 1, 1);
    ctx.drawImage(i, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function blockDrawSize(k) {
    const isUprightPlank = k.shape === 'plank' && k.h > k.w;
    const isFlatPlank = k.shape === 'plank' && k.w >= k.h;
    if (k.shape === 'square') {
      return { w: k.w * 1.18, h: k.h * 1.18 };
    }
    if (isUprightPlank) {
      return { w: k.w * 1.24, h: k.h * 1.14 };
    }
    if (isFlatPlank) {
      return { w: k.w * 1.12, h: k.h * 1.28 };
    }
    return { w: k.w * 1.14, h: k.h * 1.14 };
  }

  function drawSpriteWithFallback(primary, fallback, x, y, w, h, angle = 0, flipX = false) {
    const pImg = img(primary);
    const path = (pImg.complete && pImg.naturalWidth) ? primary : fallback;
    sprite(path, x, y, w, h, angle, flipX);
  }

  function drawBirdSprite(type, state, x, y, angle = 0, w = 68, h = 58, flipX = false) {
    ctx.save();
    ctx.shadowColor = '#ff3b3b';
    ctx.shadowBlur = 16;
    drawSpriteWithFallback(`Birds/Bird${type}/${state}`, `Birds/Bird${type}/Idle`, x, y, w, h, angle, flipX);
    ctx.restore();
  }

  function activeBirdState(b, time) {
    const info = b.bird;
    if (!info) return 'Flying1';
    if (info.victory) return 'Victory';
    if (info.defeated) return 'Defeat';
    if (info.abilityTimer > 0) return 'SpecialAbility';
    if (info.hits) return info.state;
    if (info.launchTimer > 0) return 'Launch';
    return Math.floor(time * 10) % 2 === 0 ? 'Flying1' : 'Flying2';
  }

  function drawEnemy(b) {
    const e = b.enemy;
    if (!e || e.defeated) return;
    const state = e.hurtTimer > 0 ? 'Hurt' : 'Idle';
    const h = e.height;
    const primary = `Enemies/Enemy${e.type}/${state}`;
    const fallback = `Enemies/Enemy${e.type}/Idle`;
    const activePath = (img(primary).complete && img(primary).naturalWidth) ? primary : fallback;
    const i = img(activePath);
    const aspect = (i.complete && i.naturalWidth && i.naturalHeight) ? (i.naturalWidth / i.naturalHeight) : 1;
    sprite(activePath, b.position.x, b.position.y, h * aspect, h, b.angle);
  }

  const slingPart = name => sprite(`Environment/slingshot_${name}`, S.x, CFG.ground - 102, 200, 200);
  function band(x) {
    if (!pull) return;
    ctx.strokeStyle = '#5c241a'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(x, S.y); ctx.lineTo(pull.x, pull.y); ctx.stroke();
  }

  function draw(t) {
    const { dpr, w, h, s, x, y } = view;
    const shake = Powers.getShake();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#040104'; ctx.fillRect(0, 0, w, h);
    ctx.translate(x + shake.x * s, y + shake.y * s); ctx.scale(s, s);
    Scenery.draw(ctx, t);
    slingPart('base'); slingPart('back'); band(S.x + 28);
    if (pull) {
      const v = velocity(); ctx.fillStyle = '#ffd9a0';
      for (let n = 4; n <= 36; n += 4) {
        ctx.beginPath(); ctx.arc(pull.x + v.x * n, pull.y + v.y * n + 0.5 * G * n * (n + .5), 5, 0, 7); ctx.fill();
      }
    }
    const nextBird = queue[0];
    if (pull && nextBird) {
      drawBirdSprite(nextBird, 'Angry', pull.x, pull.y, 0, 68, 58, PULL_FLIP_BIRDS.has(nextBird));
    } else if (nextBird && !outcome && !Powers.bird7Sweep) {
      const idleState = queueReactTimer > 0 ? 'Angry' : 'Idle';
      drawBirdSprite(nextBird, idleState, S.x, S.y, 0, 68, 58);
    }
    band(S.x - 28); slingPart('front');
    const queuedRest = queue.slice(1);
    for (let i = 0; i < queuedRest.length; i++) {
      const qState = queueReactTimer > 0 && i === 0 ? 'Angry' : 'Idle';
      drawBirdSprite(queuedRest[i], qState, 230 - i * 66, CFG.ground - 28, 0, 56, 48);
    }
    for (const b of World.bodies) {
      const k = b.block;
      if (k) {
        const { w: dw, h: dh } = blockDrawSize(k);
        const dy = b.position.y;
        sprite(`Environment/${k.img}`, b.position.x, dy, dw, dh, b.angle);
        if (k.hp < k.m.hp) {
          ctx.save(); ctx.translate(b.position.x, dy); ctx.rotate(b.angle);
          ctx.fillStyle = `rgba(40,0,0,${.6 * (1 - k.hp / k.m.hp)})`; ctx.fillRect(-dw / 2, -dh / 2, dw, dh); ctx.restore();
        }
      } else if (b.bird && !b.bird.hidden) {
        if (b.bird.disguisedAsEnemy) {
          const eImg = img(`Enemies/Enemy${b.bird.disguisedAsEnemy}/Idle`);
          const aspect = (eImg.complete && eImg.naturalWidth && eImg.naturalHeight) ? (eImg.naturalWidth / eImg.naturalHeight) : 1;
          drawSpriteWithFallback(`Enemies/Enemy${b.bird.disguisedAsEnemy}/Idle`, `Birds/Bird${b.bird.type}/Idle`, b.position.x, b.position.y, 70 * aspect, 70, b.angle);
        } else {
          drawBirdSprite(b.bird.type, activeBirdState(b, t), b.position.x, b.position.y, b.angle);
        }
      } else if (b.enemy) {
        drawEnemy(b);
      }
    }
    Powers.draw(ctx, img, sprite);
    for (const d of World.debris) { ctx.globalAlpha = d.life; ctx.fillStyle = d.color; ctx.fillRect(d.x, d.y, 9, 7); }
    ctx.globalAlpha = 1;
    Particles.draw(ctx, 1700, 1000);
    Results.draw(ctx, img);
  }

  function checkOutcome(dtSec) {
    if (outcome) return;
    const alive = aliveEnemies();
    if (alive === 0 && !Powers.bird7Sweep) {
      settleTimer += dtSec;
      if (settleTimer >= 0.7) {
        outcome = 'win';
        for (const entry of activeBirds) {
          if (entry.body && entry.body.bird && !entry.body.bird.hidden) {
            entry.body.bird.victory = true;
            entry.body.bird.state = 'Victory';
          }
        }
        SurpriseBgm.stop();
        Sfx('victory');
        label(`Level ${level} cleared! Birds unused: ${queue.length}`);
        Results.open({
          mode: 'win',
          level,
          unusedBirds: queue.length,
          onRestart: reset,
          onLevelSelect: () => { location.href = 'level-select.html'; },
          onNext: () => {
            location.href = level >= 50 ? 'level-select.html' : `game.html?level=${level + 1}`;
          }
        });
      }
      return;
    }
    if (activeBirds.length === 0 && !pull && queue.length === 0 && !Powers.bird7Sweep && World.isSettled()) {
      settleTimer += dtSec;
      if (settleTimer >= 0.8) {
        outcome = 'loss';
        SurpriseBgm.stop();
        Sfx('failure');
        label(`Defeat! ${alive} enemy(ies) remaining. Press restart.`);
        Results.open({
          mode: 'loss',
          level,
          onRestart: reset,
          onLevelSelect: () => { location.href = 'level-select.html'; }
        });
      }
      return;
    }
    settleTimer = 0;
  }

  const STEP = 1000 / 120;
  let last = performance.now(), acc = 0, time = 0;
  function loop(now) {
    const dt = Math.max(0, Math.min(now - last, 50)); last = now; acc += dt; time += dt / 1000;
    while (acc >= STEP) {
      World.step(STEP);
      Powers.step(STEP / 1000);
      Results.step(STEP / 1000);
      SurpriseBgm.step(STEP / 1000);
      if (queueReactTimer > 0) queueReactTimer = Math.max(0, queueReactTimer - STEP / 1000);
      acc -= STEP;
      for (let i = activeBirds.length - 1; i >= 0; i--) {
        const entry = activeBirds[i];
        const b = entry.body;
        const info = b && b.bird;
        if (!info || info.hidden) {
          activeBirds.splice(i, 1);
          continue;
        }
        entry.flight += STEP;
        flight = entry.flight;
        const p = b.position;
        const outOfBounds = p.x > 2200 || p.x < -300 || p.y > 1200;
        const timedOut = !info.hits && (entry.flight > 7000 || (entry.flight > 1500 && b.speed < 0.5));
        if ((outOfBounds || timedOut) && !info.defeated && !info.victory) {
          World.startBirdDefeat(b);
        }
        if (info.defeated && info.defeatTimer <= 0) {
          World.remove(b);
          activeBirds.splice(i, 1);
          label();
        }
      }
      checkOutcome(STEP / 1000);
    }
    Scenery.update(dt / 1000, time, view.w, view.h);
    draw(time);
    requestAnimationFrame(loop);
  }
  addEventListener('resize', resize);
  resize(); reset(); requestAnimationFrame(loop);
})();