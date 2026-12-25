const Particles = (() => {
  const MAX_PARTICLES = 260;
  const META = {
    dust:             { folder: 'Dust',   file: 'dust.png',             frameWidth: 256, frameHeight: 256, frames: 8, columns: 4, type: 'animation', fps: 16, blend: 'normal' },
    smoke:            { folder: 'Smoke',  file: 'smoke.png',            frameWidth: 256, frameHeight: 256, frames: 8, columns: 4, type: 'animation', fps: 12, blend: 'normal' },
    blood_mist:       { folder: 'Blood',  file: 'blood_mist.png',       frameWidth: 256, frameHeight: 256, frames: 8, columns: 4, type: 'animation', fps: 20, blend: 'normal' },
    small_debris:     { folder: 'Debris', file: 'small_debris.png',     frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    stone_debris:     { folder: 'Debris', file: 'stone_debris.png',     frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    rock_fragments:   { folder: 'Debris', file: 'rock_fragments.png',   frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    wood_splinters:   { folder: 'Debris', file: 'wood_splinters.png',   frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    wood_chips:       { folder: 'Debris', file: 'wood_chips.png',       frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    glass_shards:     { folder: 'Debris', file: 'glass_shards.png',     frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    flying_dirt:      { folder: 'Dust',   file: 'flying_dirt.png',      frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    falling_leaves:   { folder: 'Magic',  file: 'falling_leaves.png',   frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    fog_wisps:        { folder: 'Smoke',  file: 'fog_wisps.png',        frameWidth: 512, frameHeight: 256, frames: 4, columns: 2, type: 'variants',  fps: 0,  blend: 'normal' },
    embers:           { folder: 'Magic',  file: 'embers.png',           frameWidth: 64,  frameHeight: 64,  frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'additive' },
    ash:              { folder: 'Magic',  file: 'ash.png',              frameWidth: 64,  frameHeight: 64,  frames: 8, columns: 4, type: 'variants',  fps: 0,  blend: 'normal' },
    magic_spark:      { folder: 'Magic',  file: 'magic_spark.png',      frameWidth: 128, frameHeight: 128, frames: 8, columns: 4, type: 'animation', fps: 18, blend: 'additive' },
    explosion_flash:  { folder: 'Smoke',  file: 'explosion_flash.png',  frameWidth: 256, frameHeight: 256, frames: 6, columns: 3, type: 'animation', fps: 24, blend: 'additive' },
    hit_sparks:       { folder: 'Magic',  file: 'hit_sparks.png',       frameWidth: 128, frameHeight: 128, frames: 6, columns: 3, type: 'animation', fps: 30, blend: 'additive' },
    impact_ring:      { folder: 'Magic',  file: 'impact_ring.png',      frameWidth: 256, frameHeight: 256, frames: 6, columns: 3, type: 'animation', fps: 24, blend: 'additive' },
    ground_crack:     { folder: 'Magic',  file: 'ground_crack.png',     frameWidth: 512, frameHeight: 128, frames: 6, columns: 2, type: 'animation', fps: 30, blend: 'normal' },
    screen_flash:     { folder: 'Magic',  file: 'screen_flash.png',     frameWidth: 960, frameHeight: 540, frames: 1, columns: 1, type: 'overlay',   fps: 0,  blend: 'normal' }
  };

  const sheets = {};
  const list = [];
  let flashAlpha = 0;

  function getSheet(name) {
    const m = META[name];
    if (!m) return null;
    if (!sheets[name]) {
      const img = new Image();
      img.src = `../Particles/${m.folder}/${m.file}`;
      sheets[name] = img;
    }
    return sheets[name];
  }

  function clear() {
    list.length = 0;
    flashAlpha = 0;
  }

  function spawn(name, x, y, opts = {}) {
    const m = META[name];
    if (!m) return;
    if (name === 'screen_flash') {
      flashAlpha = Math.max(flashAlpha, opts.alpha ?? 0.65);
      return;
    }
    if (list.length >= MAX_PARTICLES) list.shift();
    const isAnim = m.type === 'animation';
    const life = opts.life ?? (isAnim ? m.frames / Math.max(1, m.fps) : 0.75);
    list.push({
      name,
      x,
      y,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      gravity: opts.gravity ?? (isAnim ? 0 : 520),
      drag: opts.drag ?? 0.985,
      size: opts.size ?? (isAnim ? 110 : 34),
      angle: opts.angle ?? (Math.random() * Math.PI * 2),
      spin: opts.spin ?? ((Math.random() - 0.5) * 6),
      frame: isAnim ? 0 : Math.floor(Math.random() * m.frames),
      age: 0,
      life,
      alpha: opts.alpha ?? 1
    });
  }

  function burst(name, x, y, count, opts = {}) {
    const spread = opts.spread ?? Math.PI * 2;
    const baseAngle = opts.angle ?? -Math.PI / 2;
    for (let i = 0; i < count; i++) {
      const speed = (opts.minSpeed ?? 70) + Math.random() * ((opts.maxSpeed ?? 260) - (opts.minSpeed ?? 70));
      const a = baseAngle + (Math.random() - 0.5) * spread;
      spawn(name, x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        gravity: opts.gravity,
        size: (opts.minSize ?? 24) + Math.random() * ((opts.maxSize ?? 48) - (opts.minSize ?? 24)),
        life: (opts.minLife ?? 0.45) + Math.random() * ((opts.maxLife ?? 0.85) - (opts.minLife ?? 0.45)),
        alpha: opts.alpha ?? 0.95
      });
    }
  }

  function emitImpact(x, y, intensity = 1, onGround = false) {
    const k = Math.min(2.2, Math.max(0.5, intensity));
    spawn('dust', x, y, { vx: 0, vy: -20, gravity: 0, size: 90 * k, spin: 0, life: 0.45, alpha: 0.7 });
    spawn('hit_sparks', x, y, { vx: 0, vy: 0, gravity: 0, size: 85 * k, spin: 0, life: 0.22, alpha: 0.95 });
    spawn('impact_ring', x, y, { vx: 0, vy: 0, gravity: 0, size: 120 * k, spin: 0, life: 0.28, alpha: 0.8 });
    if (onGround) {
      burst('flying_dirt', x, CFG.ground - 6, Math.min(8, Math.round(4 * k)), { spread: Math.PI * 0.8, angle: -Math.PI / 2, minSpeed: 90, maxSpeed: 290, minSize: 22, maxSize: 44 });
      spawn('ground_crack', x, CFG.ground - 12, { vx: 0, vy: 0, gravity: 0, size: 180 * k, spin: 0, angle: 0, life: 0.9, alpha: 0.85 });
    }
  }

  function emitMaterialBreak(material, x, y) {
    if (material === 'wood') {
      burst('wood_splinters', x, y, 7, { minSpeed: 120, maxSpeed: 380, minSize: 28, maxSize: 54 });
      burst('wood_chips', x, y, 6, { minSpeed: 80, maxSpeed: 260, minSize: 18, maxSize: 34 });
    } else if (material === 'stone') {
      burst('stone_debris', x, y, 7, { minSpeed: 110, maxSpeed: 340, minSize: 26, maxSize: 52 });
      burst('rock_fragments', x, y, 5, { minSpeed: 90, maxSpeed: 280, minSize: 22, maxSize: 42 });
    } else {
      burst('glass_shards', x, y, 9, { minSpeed: 130, maxSpeed: 420, minSize: 24, maxSize: 48 });
    }
    spawn('smoke', x, y, { vx: 0, vy: -35, gravity: -20, size: 115, spin: 0, life: 0.65, alpha: 0.65 });
  }

  function emitEnemyDefeated(x, y) {
    spawn('blood_mist', x, y, { vx: 0, vy: -15, gravity: 0, size: 145, spin: 0, life: 0.45, alpha: 0.9 });
    burst('smoke', x, y, 3, { minSpeed: 30, maxSpeed: 120, gravity: -40, minSize: 55, maxSize: 95, alpha: 0.55 });
  }

  function emitExplosion(x, y, scale = 1) {
    spawn('explosion_flash', x, y, { vx: 0, vy: 0, gravity: 0, size: 240 * scale, spin: 0, life: 0.32, alpha: 1 });
    spawn('impact_ring', x, y, { vx: 0, vy: 0, gravity: 0, size: 260 * scale, spin: 0, life: 0.35, alpha: 0.9 });
    spawn('screen_flash', 0, 0, { alpha: 0.45 * Math.min(1.4, scale) });
    burst('smoke', x, y, 8, { minSpeed: 60, maxSpeed: 250, gravity: -50, minSize: 60, maxSize: 120, alpha: 0.75 });
    burst('magic_spark', x, y, 10, { minSpeed: 120, maxSpeed: 420, gravity: 120, minSize: 24, maxSize: 46, alpha: 1 });
  }

  function step(dtSec) {
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dtSec * 1.9);
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      const m = META[p.name];
      p.age += dtSec;
      if (p.age >= p.life) {
        list.splice(i, 1);
        continue;
      }
      p.vx *= Math.pow(p.drag, dtSec * 60);
      p.vy = p.vy * Math.pow(p.drag, dtSec * 60) + p.gravity * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.angle += p.spin * dtSec;
      if (m && m.type === 'animation') {
        p.frame = Math.min(m.frames - 1, Math.floor(p.age * m.fps));
      }
    }
  }

  function draw(ctx, worldW = 1700, worldH = 1000) {
    for (const p of list) {
      const m = META[p.name];
      const sheet = getSheet(p.name);
      if (!m || !sheet || !sheet.complete || !sheet.naturalWidth) continue;

      const t = 1 - p.age / p.life;
      const col = p.frame % m.columns;
      const row = Math.floor(p.frame / m.columns);
      const sx = col * m.frameWidth;
      const sy = row * m.frameHeight;
      const aspect = m.frameWidth / m.frameHeight;
      const h = p.size;
      const w = h * aspect;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * t));
      if (m.blend === 'additive') ctx.globalCompositeOperation = 'lighter';
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.drawImage(sheet, sx, sy, m.frameWidth, m.frameHeight, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    if (flashAlpha > 0) {
      const sheet = getSheet('screen_flash');
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      if (sheet && sheet.complete && sheet.naturalWidth) {
        ctx.drawImage(sheet, 0, 0, worldW, worldH);
      } else {
        ctx.fillStyle = '#fff3d6';
        ctx.fillRect(0, 0, worldW, worldH);
      }
      ctx.restore();
    }
  }

  return {
    clear,
    spawn,
    burst,
    emitImpact,
    emitMaterialBreak,
    emitEnemyDefeated,
    emitExplosion,
    step,
    draw,
    get count() { return list.length; }
  };
})();