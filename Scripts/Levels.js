window.LEVELS = window.LEVELS || {};

const LevelLoader = (() => {
  const g = CFG.ground;
  const PILLAR_W = 28;
  const PLANK_H = 28;
  const SQUARE_SIZE = 60;

  function seededRng(seed) {
    let s = (seed * 2654435761) >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function resolveBlock(spec) {
    const material = CFG.materials[spec.material] ? spec.material : 'wood';
    const shape = CFG.shapes[spec.shape] ? spec.shape : 'plank';
    const base = CFG.shapes[shape];
    let w = spec.w || spec.size || base.w;
    let h = spec.h || base.h;
    const upright = Boolean(spec.upright);
    if (upright && !spec.w && !spec.h && shape === 'plank') {
      w = base.h;
      h = base.w;
    }
    const angle = typeof spec.angle === 'number' ? spec.angle : 0;
    return { material, shape, x: spec.x, y: spec.y, w, h, angle };
  }

  function addSquareOn(blocks, cx, supportY, material) {
    blocks.push({
      material,
      shape: 'square',
      x: cx,
      y: supportY - SQUARE_SIZE / 2,
      w: SQUARE_SIZE,
      h: SQUARE_SIZE
    });
    return supportY - SQUARE_SIZE;
  }

  function addPlankOn(blocks, cx, supportY, w, material) {
    blocks.push({
      material,
      shape: 'plank',
      x: cx,
      y: supportY - PLANK_H / 2,
      w,
      h: PLANK_H
    });
    return supportY - PLANK_H;
  }

  function addBay(blocks, cx, supportY, span, pillarMat, roofMat, pillarH = 150) {
    const half = span / 2;
    const pillarY = supportY - pillarH / 2;
    blocks.push({
      material: pillarMat,
      shape: 'plank',
      x: cx - half,
      y: pillarY,
      w: PILLAR_W,
      h: pillarH
    });
    blocks.push({
      material: pillarMat,
      shape: 'plank',
      x: cx + half,
      y: pillarY,
      w: PILLAR_W,
      h: pillarH
    });
    const roofW = span + PILLAR_W * 2;
    return addPlankOn(blocks, cx, supportY - pillarH, roofW, roofMat);
  }

  function enemyYOn(supportY, type) {
    const cfg = CFG.enemies[type] || CFG.enemies[1];
    return supportY - cfg.height * 0.42;
  }

  function buildBossLevel(levelNum) {
    const tier = levelNum / 10;
    const blocks = [];
    const enemies = [];

    const leftWingTop = addBay(blocks, 995, g, 114, tier >= 2 ? 'stone' : 'wood', 'stone', 155);
    const rightWingTop = addBay(blocks, 1545, g, 114, tier >= 2 ? 'stone' : 'wood', 'stone', 155);

    const cLeftTop = addBay(blocks, 1185, g, 116, 'stone', 'stone', 160);
    const cRightTop = addBay(blocks, 1355, g, 116, 'stone', 'stone', 160);
    const baseTop = Math.min(cLeftTop, cRightTop);
    const bridgeTop = addPlankOn(blocks, 1270, baseTop, 308, 'stone');

    const midLeftTop = addBay(blocks, 1195, bridgeTop, 108, tier >= 2 ? 'stone' : 'wood', 'stone', 135);
    const midRightTop = addBay(blocks, 1345, bridgeTop, 108, tier >= 2 ? 'stone' : 'wood', 'stone', 135);
    const midTop = Math.min(midLeftTop, midRightTop);
    const midRoofTop = addPlankOn(blocks, 1270, midTop, 286, 'wood');

    const lWatchTop = addBay(blocks, 995, leftWingTop, 86, 'stone', 'wood', 112);
    const rWatchTop = addBay(blocks, 1545, rightWingTop, 86, 'stone', 'wood', 112);

    const spireTop = addBay(blocks, 1270, midRoofTop, 116, 'stone', 'stone', 124);
    enemies.push({ type: 5, x: 1270, y: enemyYOn(spireTop, 5) });

    const b1 = addSquareOn(blocks, 880, g, 'stone');
    const b2 = addSquareOn(blocks, 880, b1, 'stone');
    if (tier >= 3) {
      addSquareOn(blocks, 880, b2, 'stone');
    }

    const guardType = Math.min(4, 2 + Math.floor(tier * 0.6));
    enemies.push({ type: guardType, x: 995, y: enemyYOn(g, guardType) });
    enemies.push({ type: guardType, x: 1545, y: enemyYOn(g, guardType) });
    enemies.push({ type: Math.min(5, guardType + 1), x: 1185, y: enemyYOn(g, Math.min(5, guardType + 1)) });
    enemies.push({ type: Math.min(5, guardType + 1), x: 1355, y: enemyYOn(g, Math.min(5, guardType + 1)) });
    enemies.push({ type: 4, x: 1270, y: enemyYOn(bridgeTop, 4) });
    enemies.push({ type: 3, x: 995, y: enemyYOn(lWatchTop, 3) });
    enemies.push({ type: 3, x: 1545, y: enemyYOn(rWatchTop, 3) });
    if (tier >= 3) {
      enemies.push({ type: 5, x: 1195, y: enemyYOn(midRoofTop, 5) });
      enemies.push({ type: 5, x: 1345, y: enemyYOn(midRoofTop, 5) });
    }

    return { blocks, enemies };
  }

  function generateProceduralLevel(levelNum) {
    if (levelNum % 10 === 0) return buildBossLevel(levelNum);

    const rng = seededRng(levelNum * 97 + 13);
    const difficulty = (levelNum - 1) / 49;
    const archetype = levelNum % 6;
    const blocks = [];
    const enemies = [];

    const pickMat = (biasStone = 0) => {
      const r = rng() + difficulty * 0.5 + biasStone;
      if (r > 0.88) return 'stone';
      if (r > 0.44) return 'wood';
      return 'glass';
    };

    const enemyTier = () => {
      const minType = levelNum >= 25 ? 2 : 1;
      const maxType = Math.min(5, 2 + Math.floor(difficulty * 3.2));
      return minType + Math.floor(rng() * (maxType - minType + 1));
    };

    if (archetype === 1) {
      const t1 = addBay(blocks, 1085, g, 112, pickMat(0.15), 'stone', 150);
      const mid = addBay(blocks, 1270, g, 112, 'stone', 'stone', 150);
      const t2 = addBay(blocks, 1455, g, 112, pickMat(0.15), 'stone', 150);
      const t1Top = addBay(blocks, 1085, t1, 96, 'stone', 'wood', 122);
      const t2Top = addBay(blocks, 1455, t2, 96, 'stone', 'wood', 122);
      const crown = addBay(blocks, 1270, mid, 110, 'stone', 'stone', 122);
      addSquareOn(blocks, 1270, crown, 'wood');

      for (const cx of [1085, 1270, 1455]) {
        const t = enemyTier();
        enemies.push({ type: t, x: cx, y: enemyYOn(g, t) });
      }
      enemies.push({ type: 3, x: 1085, y: enemyYOn(t1Top, 3) });
      enemies.push({ type: 3, x: 1455, y: enemyYOn(t2Top, 3) });
      enemies.push({ type: 4, x: 1270, y: enemyYOn(crown, 4) });
    } else if (archetype === 2) {
      const b1 = addBay(blocks, 1055, g, 108, 'stone', 'stone', 145);
      const b2 = addBay(blocks, 1200, g, 108, 'stone', 'stone', 145);
      const b3 = addBay(blocks, 1345, g, 108, 'stone', 'stone', 145);
      const b4 = addBay(blocks, 1490, g, 108, 'stone', 'stone', 145);
      const m1 = addBay(blocks, 1128, Math.min(b1, b2), 104, 'stone', 'wood', 122);
      const m2 = addBay(blocks, 1418, Math.min(b3, b4), 104, 'stone', 'wood', 122);
      const apex = addBay(blocks, 1272, Math.min(m1, m2), 112, 'stone', 'stone', 118);

      for (const cx of [1055, 1200, 1345, 1490]) {
        const t = enemyTier();
        enemies.push({ type: t, x: cx, y: enemyYOn(g, t) });
      }
      enemies.push({ type: 3, x: 1128, y: enemyYOn(m1, 3) });
      enemies.push({ type: 4, x: 1418, y: enemyYOn(m2, 4) });
      enemies.push({ type: levelNum >= 30 ? 5 : 4, x: 1272, y: enemyYOn(apex, 4) });
    } else if (archetype === 3) {
      const s1 = addSquareOn(blocks, 965, g, 'stone');
      const s2 = addSquareOn(blocks, 965, s1, 'stone');
      addSquareOn(blocks, 965, s2, 'stone');
      const bay1 = addBay(blocks, 1125, g, 114, 'stone', 'stone', 150);
      const bay2 = addBay(blocks, 1285, g, 114, 'stone', 'stone', 150);
      const bay3 = addBay(blocks, 1445, g, 114, 'stone', 'stone', 150);
      const joinedTop = addPlankOn(blocks, 1285, Math.min(bay1, bay2, bay3), 432, 'stone');
      const top1 = addBay(blocks, 1195, joinedTop, 106, 'stone', 'wood', 124);
      const top2 = addBay(blocks, 1375, joinedTop, 106, 'stone', 'wood', 124);
      const cap = addPlankOn(blocks, 1285, Math.min(top1, top2), 264, 'stone');
      addSquareOn(blocks, 1285, cap, 'glass');

      for (const cx of [1125, 1285, 1445]) {
        const t = enemyTier();
        enemies.push({ type: t, x: cx, y: enemyYOn(g, t) });
      }
      enemies.push({ type: 4, x: 1195, y: enemyYOn(joinedTop, 4) });
      enemies.push({ type: 4, x: 1375, y: enemyYOn(joinedTop, 4) });
      enemies.push({ type: 3, x: 1285, y: enemyYOn(cap, 3) });
    } else if (archetype === 4) {
      let curY = g;
      const floors = levelNum > 22 ? 4 : 3;
      for (let f = 0; f < floors; f++) {
        const span = 124 - f * 8;
        const mat = f < 2 ? 'stone' : pickMat(0.15);
        const nextY = addBay(blocks, 1285, curY, span, mat, f % 2 === 0 ? 'stone' : 'wood', 126);
        const t = enemyTier();
        enemies.push({ type: t, x: 1285, y: enemyYOn(curY, t) });
        curY = nextY;
      }
      addSquareOn(blocks, 1285, curY, 'stone');
      const leftTop = addBay(blocks, 1045, g, 100, 'stone', 'wood', 135);
      const rightTop = addBay(blocks, 1525, g, 100, 'stone', 'wood', 135);
      enemies.push({ type: 2, x: 1045, y: enemyYOn(g, 2) });
      enemies.push({ type: 2, x: 1525, y: enemyYOn(g, 2) });
      enemies.push({ type: 3, x: 1045, y: enemyYOn(leftTop, 3) });
      enemies.push({ type: 3, x: 1525, y: enemyYOn(rightTop, 3) });
    } else if (archetype === 5) {
      const xs = [995, 1180, 1365, 1550];
      xs.forEach((cx, idx) => {
        const topY = addBay(blocks, cx, g, 104, idx % 2 === 1 ? 'stone' : 'wood', 'stone', 142);
        const upperY = addBay(blocks, cx, topY, 84, 'stone', 'wood', 106);
        addSquareOn(blocks, cx, upperY, 'glass');
        const t = enemyTier();
        enemies.push({ type: t, x: cx, y: enemyYOn(g, t) });
        enemies.push({ type: Math.min(4, 2 + (idx % 2)), x: cx, y: enemyYOn(topY, 2) });
      });
    } else {
      const left = addBay(blocks, 1080, g, 112, 'stone', 'stone', 150);
      const center = addBay(blocks, 1270, g, 112, 'stone', 'stone', 150);
      const right = addBay(blocks, 1460, g, 112, 'stone', 'stone', 150);
      const bridge = addPlankOn(blocks, 1270, Math.min(left, center, right), 464, 'stone');
      const upperL = addBay(blocks, 1175, bridge, 104, 'stone', 'wood', 124);
      const upperR = addBay(blocks, 1365, bridge, 104, 'stone', 'wood', 124);
      const spire = addBay(blocks, 1270, Math.min(upperL, upperR), 112, 'stone', 'stone', 114);
      addSquareOn(blocks, 1080, left, 'wood');
      addSquareOn(blocks, 1460, right, 'wood');

      for (const cx of [1080, 1270, 1460]) {
        const t = enemyTier();
        enemies.push({ type: t, x: cx, y: enemyYOn(g, t) });
      }
      enemies.push({ type: 4, x: 1175, y: enemyYOn(bridge, 4) });
      enemies.push({ type: 4, x: 1365, y: enemyYOn(bridge, 4) });
      enemies.push({ type: levelNum >= 35 ? 5 : 4, x: 1270, y: enemyYOn(spire, 4) });
    }

    return { blocks, enemies };
  }

  function load(levelNum) {
    const n = Math.min(50, Math.max(1, parseInt(levelNum, 10) || 1));
    const registered = window.LEVELS && window.LEVELS[n];
    const raw = (registered && Array.isArray(registered.blocks) && Array.isArray(registered.enemies))
      ? registered
      : generateProceduralLevel(n);

    return {
      levelNum: n,
      isBoss: n % 10 === 0,
      missing: false,
      data: {
        blocks: raw.blocks.map(resolveBlock),
        enemies: raw.enemies.map(e => ({
          type: Math.min(5, Math.max(1, parseInt(e.type, 10) || 1)),
          x: e.x,
          y: e.y
        }))
      }
    };
  }

  return { load, resolveBlock, fallbackLevel: () => generateProceduralLevel(1) };
})();