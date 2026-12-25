/* Slay Queens: Level Select Scene */
(() => {
  'use strict';

  const CONFIG = {
    total: 50,
    bossEvery: 10,
    spacing: 160,              // px between nodes
    padding: 140,              // px before first / after last node
    homeUrl: 'homepage.html',     // your homepage
    saveKey: 'slayQueens.progress'
  };

  const $ = id => document.getElementById(id);
  const map = $('map'), world = $('world'), scenery = $('scenery'), nodes = $('nodes');
  const isBoss = n => n % CONFIG.bossEvery === 0;

  /* ---------- Progress ---------- */
  // stars[i] belongs to level i + 1; its length = number of completed levels
  const Progress = {
    stars: [],
    load() {
      try {
        const data = JSON.parse(localStorage.getItem(CONFIG.saveKey));
        if (Array.isArray(data)) this.stars = data.slice(0, CONFIG.total);
      } catch (e) { /* no save available: start fresh */ }
    },
    save() {
      try { localStorage.setItem(CONFIG.saveKey, JSON.stringify(this.stars)); } catch (e) {}
    },
    get current() { return this.stars.length + 1; },
    state(n) {
      return n < this.current ? 'completed' : n === this.current ? 'current' : 'locked';
    }
  };

  /* ---------- Map layout ---------- */
  function position(i) {
    const h = map.clientHeight;
    return {
      x: CONFIG.padding + i * CONFIG.spacing,
      y: h * 0.6 + Math.sin(i * 0.75) * Math.min(h * 0.14, 110)
    };
  }

  function drawScenery() {
    const width = CONFIG.padding * 2 + (CONFIG.total - 1) * CONFIG.spacing;
    const h = map.clientHeight;
    world.style.width = width + 'px';
    scenery.setAttribute('width', width);
    scenery.setAttribute('height', h);

    // Smooth road through every node
    let p = position(0);
    let d = `M0 ${p.y} L${p.x} ${p.y}`;
    for (let i = 1; i < CONFIG.total; i++) {
      const q = position(i), mid = (p.x + q.x) / 2;
      d += ` C${mid} ${p.y} ${mid} ${q.y} ${q.x} ${q.y}`;
      p = q;
    }
    d += ` L${width} ${p.y}`;
    const road = (color, w, extra = '') =>
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" ${extra}/>`;

    let svg = `<rect y="${h * 0.6}" width="${width}" height="${h * 0.4}" fill="#160709" opacity=".8"/>` +
      road('#120608', 58) + road('#675b57', 46) +
      road('#2b1d1e', 46, 'stroke-dasharray="3 37"') +          // stone joints
      road('#2b1d1e', 3, 'stroke-dasharray="14 9 4 31"');       // cracks

    // Decorations alternate above and below the road, with gaps
    const types = ['tree', 'skull', 'fence', 'grave', 'rocks', 'thorns', 'bones', 'stump'];
    for (let i = 0; i < CONFIG.total - 1; i++) {
      const a = position(i), b = position(i + 1);
      const x = (a.x + b.x) / 2;
      const below = i % 2 === 0;
      const y = (a.y + b.y) / 2 + (below ? 90 + (i % 3) * 18 : -55);
      const scale = 0.8 + (i % 4) * 0.12;
      svg += `<use href="#${types[(i * 3) % types.length]}" transform="translate(${x} ${Math.min(y, h - 10)}) scale(${scale})"/>`;
    }
    scenery.innerHTML = svg;
  }

  /* ---------- Level nodes ---------- */
  const CROWN = '<svg class="crown" viewBox="0 0 40 26"><path d="M3 24 1 4l11 9 8-12 8 12 11-9-2 20z"/></svg>';
  const LOCK = '<svg class="lock" viewBox="0 0 16 18"><path d="M3 8V5a5 5 0 0 1 10 0v3h1v10H2V8zm2 0h6V5a3 3 0 0 0-6 0z"/></svg>';

  function renderNodes() {
    nodes.innerHTML = '';
    for (let n = 1; n <= CONFIG.total; n++) {
      const state = Progress.state(n);
      const { x, y } = position(n - 1);
      const btn = document.createElement('button');
      btn.className = `node ${state}${isBoss(n) ? ' boss' : ''}`;
      btn.dataset.level = n;
      btn.style.left = x + 'px';
      btn.style.top = y + 'px';
      btn.setAttribute('aria-label', `${isBoss(n) ? 'Boss level' : 'Level'} ${n}, ${state}`);
      const earned = Progress.stars[n - 1];
      btn.innerHTML = (isBoss(n) ? CROWN : '') + `<span>${n}</span>` +
        (state === 'locked' ? LOCK : '') +
        (state === 'completed' ? `<span class="stars">${'★'.repeat(earned)}${'☆'.repeat(3 - earned)}</span>` : '');
      nodes.appendChild(btn);
    }
  }

  function focusLevel(n, behavior = 'smooth') {
    map.scrollTo({ left: position(n - 1).x - map.clientWidth / 2, behavior });
  }

  /* ---------- Scrolling: native touch, plus mouse drag and wheel ---------- */
  function initScrolling() {
    let down = false, dragged = false, startX = 0, lastX = 0, velocity = 0, frame = 0;
    const stop = () => cancelAnimationFrame(frame);
    const glide = () => {
      velocity *= 0.93;
      map.scrollLeft -= velocity;
      if (Math.abs(velocity) > 0.5) frame = requestAnimationFrame(glide);
    };

    map.addEventListener('pointerdown', e => {
      stop();
      dragged = false;
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true;
      startX = lastX = e.clientX;
      velocity = 0;
    });
    window.addEventListener('pointermove', e => {
      if (!down) return;
      if (Math.abs(e.clientX - startX) > 6) { dragged = true; map.classList.add('dragging'); }
      if (!dragged) return;
      velocity = e.clientX - lastX;
      map.scrollLeft -= velocity;
      lastX = e.clientX;
    });
    const release = () => {
      if (!down) return;
      down = false;
      map.classList.remove('dragging');
      if (dragged) glide();
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    // A drag must not count as a level click
    map.addEventListener('click', e => {
      if (dragged && e.detail) e.stopPropagation();
      dragged = false;
    }, true);

    map.addEventListener('wheel', e => {
      e.preventDefault();
      stop();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      map.scrollLeft += delta * (e.deltaMode === 1 ? 32 : 1);
    }, { passive: false });

    // Slow parallax on the mountains
    map.addEventListener('scroll', () => {
      $('mountains').style.backgroundPositionX = -map.scrollLeft * 0.15 + 'px';
    }, { passive: true });
  }

  /* ---------- Public API: connect your game here ---------- */
  const LevelSelect = {
    // Replace with your loader, or listen for the "level:select" event
    loadLevel(level, boss) {
      window.location.href = `game.html?level=${level}`;
    },
    // Call when the player wins. stars: 0-3
    completeLevel(level, stars = 3) {
      if (!Number.isInteger(level) || level < 1 || level > Progress.current || level > CONFIG.total) return;
      const s = Math.max(0, Math.min(3, Math.round(stars) || 0));
      Progress.stars[level - 1] = Math.max(s, Progress.stars[level - 1] || 0);
      Progress.save();
      renderNodes();
      focusLevel(Math.min(Progress.current, CONFIG.total));
    },
    reset() {
      Progress.stars = [];
      Progress.save();
      renderNodes();
      focusLevel(1);
    }
  };
  window.LevelSelect = LevelSelect;

  /* ---------- Start ---------- */
  nodes.addEventListener('click', e => {
    const btn = e.target.closest('.node');
    if (!btn) return;
    const level = Number(btn.dataset.level);
    if (Progress.state(level) === 'locked') {
      btn.classList.remove('shake');
      void btn.offsetWidth;            // restart the animation
      btn.classList.add('shake');
      return;
    }
    document.dispatchEvent(new CustomEvent('level:select', { detail: { level, boss: isBoss(level) } }));
    LevelSelect.loadLevel(level, isBoss(level));
  });
  $('homeBtn').addEventListener('click', () => { window.location.href = CONFIG.homeUrl; });
  $('settingsBtn').addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('settings:open'));   // hook your settings panel here
  });

  function build() {
    drawScenery();
    renderNodes();
  }
  Progress.load();
  build();
  initScrolling();
  focusLevel(Math.min(Progress.current, CONFIG.total), 'auto');

  // Rebuild on resize / rotation, keeping the same spot in view
  window.addEventListener('resize', () => {
    const left = map.scrollLeft;
    build();
    map.scrollLeft = left;
  });
})();
