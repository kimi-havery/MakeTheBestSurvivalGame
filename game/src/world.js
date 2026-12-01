// Emberfall Isle — the island itself: a ring-shaped landmass with a
// sandy shore, grassy middle and a pine stand, plus the things that
// grow on it. Everything is placed from the seed, so the island is
// the same every time a seed is reused.
import { CONFIG } from './config.js';
import { mulberry32, intRange, range, pick } from './random.js';

export const TILE = {
  WATER: 0,
  SAND: 1,
  GRASS: 2,
  FOREST_FLOOR: 3,
};

export function buildWorld(seed) {
  const rand = mulberry32(seed);
  const size = CONFIG.worldTiles;
  const tiles = [];
  const center = size / 2;
  // A lumpy ring island: radius wobbles with angle so the shore is
  // a coastline, not a circle.
  const wobble = [];
  for (let a = 0; a < 16; a++) wobble.push(range(rand, -2.5, 2.5));
  const radiusAt = (angle) => {
    const i = Math.floor(((angle / (Math.PI * 2)) % 1 + 1) % 1 * 16);
    const j = (i + 1) % 16;
    const f = ((angle / (Math.PI * 2)) % 1 + 1) % 1 * 16 - i;
    return 25 + wobble[i] * (1 - f) + wobble[j] * f;
  };
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const dx = x - center + 0.5;
      const dy = y - center + 0.5;
      const d = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);
      const r = radiusAt(angle);
      if (d > r) row.push(TILE.WATER);
      else if (d > r - 2.2) row.push(TILE.SAND);
      else if (d < 7) row.push(TILE.FOREST_FLOOR);
      else row.push(TILE.GRASS);
    }
    tiles.push(row);
  }

  const nodes = [];
  const px = (tx) => tx * CONFIG.tile + CONFIG.tile / 2;
  const place = (kind, count, allowed) => {
    let tries = 0;
    while (count > 0 && tries < count * 40) {
      tries++;
      const tx = intRange(rand, 3, size - 4);
      const ty = intRange(rand, 3, size - 4);
      const t = tiles[ty][tx];
      if (!allowed.includes(t)) continue;
      if (nodes.some((n) => Math.hypot(n.x - px(tx), n.y - px(ty)) < 46)) continue;
      const def = CONFIG.nodes[kind];
      nodes.push({
        kind,
        x: px(tx) + range(rand, -8, 8),
        y: px(ty) + range(rand, -8, 8),
        hitsLeft: def.hits,
        maxHits: def.hits,
        shake: 0,
        swayPhase: rand() * Math.PI * 2,
      });
      count--;
    }
  };
  place('pine', 46, [TILE.FOREST_FLOOR, TILE.GRASS]);
  place('boulder', 26, [TILE.GRASS, TILE.SAND]);
  place('berryBush', 22, [TILE.GRASS, TILE.FOREST_FLOOR]);
  place('tallGrass', 40, [TILE.GRASS, TILE.SAND]);

  const world = {
    seed,
    size,
    tiles,
    nodes,
    fires: [],
    px: size * CONFIG.tile,
    // The player starts on the grass just south of the pine stand.
    spawn: { x: center * CONFIG.tile, y: (center + 9) * CONFIG.tile },
  };
  return world;
}

export function tileAt(world, wx, wy) {
  const tx = Math.floor(wx / CONFIG.tile);
  const ty = Math.floor(wy / CONFIG.tile);
  if (tx < 0 || ty < 0 || tx >= world.size || ty >= world.size) return TILE.WATER;
  return world.tiles[ty][tx];
}

export function isWalkable(world, wx, wy) {
  return tileAt(world, wx, wy) !== TILE.WATER;
}

// Move a circle from (oldX, oldY) toward (newX, newY), sliding along
// shores and nodes instead of sticking: try the x step, then the y step.
export function collideCircle(world, oldX, oldY, newX, newY, radius) {
  const blocked = (cx, cy) => {
    if (!isWalkable(world, cx, cy)) return true;
    // Check the circle's rim, not just its centre, near water.
    for (const [ox, oy] of [[radius, 0], [-radius, 0], [0, radius], [0, -radius]]) {
      if (!isWalkable(world, cx + ox, cy + oy)) return true;
    }
    for (const n of world.nodes) {
      if (n.kind === 'tallGrass') continue;
      const r = n.kind === 'pine' ? 11 : n.kind === 'boulder' ? 15 : 12;
      if (Math.hypot(cx - n.x, cy - n.y) < r + radius * 0.6) return true;
    }
    return false;
  };
  let x = oldX;
  let y = oldY;
  if (!blocked(newX, y)) x = newX;
  if (!blocked(x, newY)) y = newY;
  return { x, y };
}

export function nearestNode(world, x, y, maxDist, kinds) {
  let best = null;
  let bestD = maxDist;
  for (const n of world.nodes) {
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}
