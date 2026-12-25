const Results = (() => {
  const STORAGE_KEY = 'slayQueens.progress';
  let active = null; // { mode: 'win'|'loss', level, stars, jumpers, time, onRestart, onLevelSelect, onNext }

  function pickDistinct(max, count) {
    const pool = [];
    for (let i = 1; i <= max; i++) pool.push(i);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  function computeStars(unusedBirds) {
    if (unusedBirds >= 2) return 3;
    if (unusedBirds === 1) return 2;
    return 1;
  }

  function saveProgress(level, stars) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const arr = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];
      const idx = level - 1;
      const prev = typeof arr[idx] === 'number' ? arr[idx] : 0;
      arr[idx] = Math.max(prev, stars);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
    } catch (_) {}
  }

  function createJumpers(mode) {
    const picks = mode === 'win' ? pickDistinct(7, 3) : pickDistinct(5, 3);
    const baseHeight = 70;
    const specs = [
      { id: picks[1], x: 695,  groundY: 855, scale: 3.5, layer: 'back',  delayY: -220 },
      { id: picks[2], x: 1005, groundY: 855, scale: 3.5, layer: 'back',  delayY: -290 },
      { id: picks[0], x: 850,  groundY: 878, scale: 5.0, layer: 'front', delayY: -140 }
    ];
    return specs.map(s => ({
      path: mode === 'win' ? `Birds/Bird${s.id}/Victory` : `Enemies/Enemy${s.id}/Victory`,
      x: s.x,
      y: s.delayY,
      vy: 0,
      groundY: s.groundY,
      scale: s.scale,
      layer: s.layer,
      h: baseHeight * s.scale,
      jumpsLeft: 3,
      landed: false
    }));
  }

  function open(opts) {
    const stars = opts.mode === 'win' ? computeStars(opts.unusedBirds || 0) : 0;
    if (opts.mode === 'win') saveProgress(opts.level, stars);
    active = {
      mode: opts.mode,
      level: opts.level,
      stars,
      jumpers: createJumpers(opts.mode),
      time: 0,
      onRestart: opts.onRestart,
      onLevelSelect: opts.onLevelSelect,
      onNext: opts.onNext
    };
  }

  function close() {
    active = null;
  }

  function step(dtSec) {
    if (!active) return;
    active.time += dtSec;
    for (const j of active.jumpers) {
      j.vy += 1750 * dtSec;
      j.y += j.vy * dtSec;
      if (j.y >= j.groundY) {
        j.y = j.groundY;
        if (j.jumpsLeft > 0) {
          j.vy = -290 - Math.random() * 85;
          j.jumpsLeft--;
        } else {
          j.vy = 0;
          j.landed = true;
        }
      }
    }
  }

  function toPanelCoords(worldX, worldY) {
    return {
      x: ((worldX - 450) / 800) * 800,
      y: ((worldY - 110) / 560) * 600
    };
  }

  function handleClick(worldX, worldY) {
    if (!active) return false;
    const p = toPanelCoords(worldX, worldY);
    const buttons = [
      { name: 'select', cx: 229, cy: 464, r: 65, cb: active.onLevelSelect },
      { name: 'restart', cx: 399, cy: 464, r: 65, cb: active.onRestart },
      { name: 'next', cx: 569, cy: 464, r: 65, cb: active.onNext || active.onRestart }
    ];
    for (const btn of buttons) {
      if (Math.hypot(p.x - btn.cx, p.y - btn.cy) <= btn.r) {
        Sfx('button_click');
        if (btn.cb) btn.cb();
        return true;
      }
    }
    return true;
  }

  function drawJumper(ctx, imgFn, j) {
    const sprite = imgFn(j.path);
    if (!sprite.complete || !sprite.naturalWidth) return;
    const aspect = sprite.naturalWidth / sprite.naturalHeight;
    const h = j.h;
    const w = h * aspect;
    ctx.drawImage(sprite, j.x - w / 2, j.y - h / 2, w, h);
  }

  function draw(ctx, imgFn) {
    if (!active) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 1, 4, 0.65)';
    ctx.fillRect(0, 0, 1700, 1000);

    // Back row (3.5x)
    for (const j of active.jumpers) {
      if (j.layer === 'back') drawJumper(ctx, imgFn, j);
    }

    // Front character (5x), overlapping ~1/4 of the two back characters
    for (const j of active.jumpers) {
      if (j.layer === 'front') drawJumper(ctx, imgFn, j);
    }

    const panelX = 450, panelY = 110;
    const winImg = imgFn('Interface/screen_win');
    if (winImg.complete && winImg.naturalWidth) {
      ctx.drawImage(winImg, panelX, panelY, 800, 560);
    }

    if (active.mode === 'loss') {
      // Cover the painted "YOU WIN" ribbon/title on screen_win.png
      const grad = ctx.createLinearGradient(0, panelY + 32, 0, panelY + 128);
      grad.addColorStop(0, '#2a070b');
      grad.addColorStop(1, '#5d1016');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(panelX + 205, panelY + 34, 390, 92, 18);
      ctx.fill();
      ctx.strokeStyle = '#b58a3b';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#f3d9a4';
      ctx.font = '56px "Pirata One", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('YOU LOSE', panelX + 400, panelY + 82);
    }

    const starCoords = [
      { x: 220, y: 250 },
      { x: 400, y: 220 },
      { x: 580, y: 250 }
    ];
    starCoords.forEach((sc, idx) => {
      const key = active.mode === 'win' && idx < active.stars ? 'Interface/star_full' : 'Interface/star_empty';
      const sImg = imgFn(key);
      if (sImg.complete && sImg.naturalWidth) {
        ctx.drawImage(sImg, panelX + sc.x - 58, panelY + sc.y - 58, 116, 116);
      }
    });

    ctx.restore();
  }

  return {
    open,
    close,
    step,
    draw,
    handleClick,
    get active() { return active; }
  };
})();