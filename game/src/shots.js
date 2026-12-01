// Emberfall Isle — staged scenes for the screenshots. A screenshot is
// a real render of the game's own code: the scene builder only sets
// up a state (time of day, inventory, wolves, fires) and the renderer
// draws it. No scene ever edits a screenshot afterwards.
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';
import { PHASE } from './time.js';

// Place the player mid-swing at a pine, with a berry bush and a
// boulder in frame: the cover shows gathering, the HUD and daylight.
function stageStart(state) {
  const { world, player, clock } = state;
  clock.time = 0.18 * CONFIG.dayLength;
  clock.day = 1;
  clock.phase = PHASE.DAY;
  clock.weather = 'clear';
  clock.rainTimer = 0;
  player.inv = { wood: 6, stone: 4, berry: 3, fiber: 2 };
  const pine = world.nodes.find((n) => n.kind === 'pine');
  if (pine) {
    player.x = pine.x + 52;
    player.y = pine.y + 30;
    player.face = Math.atan2(pine.y - player.y, pine.x - player.x);
    player.swing = 0.7;
    pine.shake = 0.2;
  }
  // A couple of fresh leaves in the air where the hatchet landed.
  state.particles.push(
    { kind: 'leaf', x: player.x + 30, y: player.y - 20, vx: 20, vy: 30, life: 1, maxLife: 1, rot: 0.4, color: '#7fae4e' },
    { kind: 'leaf', x: player.x + 44, y: player.y - 8, vx: -14, vy: 40, life: 1, maxLife: 1, rot: 1.1, color: '#9ccb6a' },
  );
}

// Night: the campfire is lit, three gloamwolves pace at the rim of
// its light, and the player holds the torch inside the glow.
function stagePlay(state) {
  const { world, player, clock, wolves } = state;
  clock.time = 0.78 * CONFIG.dayLength;
  clock.day = 2;
  clock.phase = PHASE.NIGHT;
  clock.weather = 'clear';
  clock.rainTimer = 0;
  player.inv = { wood: 9, stone: 5, berry: 4, fiber: 3 };
  if (!player.tools.includes('torch')) player.tools.push('torch');
  if (!player.tools.includes('spear')) player.tools.push('spear');
  player.tool = player.tools.indexOf('torch');
  player.health = 82;
  player.hunger = 64;
  world.fires.push({
    x: player.x + 10,
    y: player.y - 70,
    fuel: 72,
    radius: CONFIG.fire.baseRadius * 0.9,
    flicker: 1.2,
  });
  const rand = mulberry32(7);
  const fire = world.fires[0];
  const angles = [0.4, 2.4, 4.4];
  angles.forEach((a, i) => {
    const d = fire.radius + 34 + i * 8;
    wolves.push({
      x: fire.x + Math.cos(a) * d,
      y: fire.y + Math.sin(a) * d * 0.7,
      hp: 3,
      maxHp: 3,
      biteTimer: 0,
      flash: 0,
      howl: 5,
      phase: rand() * Math.PI * 2,
      state: 'pace',
    });
  });
  player.face = Math.atan2(wolves[0].y - player.y, wolves[0].x - player.x);
  // Embers rising off the fire.
  for (let i = 0; i < 8; i++) {
    state.particles.push({
      kind: 'ember',
      x: fire.x + (rand() - 0.5) * 24,
      y: fire.y - rand() * 30,
      vx: (rand() - 0.5) * 10,
      vy: -20 - rand() * 20,
      life: 0.8,
      maxLife: 0.8,
    });
  }
}

// Dawn of day 6: the win screen over a morning island, the fire still
// warm, the pack full, the spear in hand.
function stageEnd(state) {
  const { world, player, clock } = state;
  clock.time = 0.02 * CONFIG.dayLength;
  clock.day = 6;
  clock.phase = PHASE.DAY;
  clock.weather = 'clear';
  clock.rainTimer = 0;
  player.inv = { wood: 14, stone: 9, berry: 6, fiber: 5 };
  if (!player.tools.includes('spear')) player.tools.push('spear');
  player.tool = player.tools.indexOf('spear');
  player.health = 100;
  player.hunger = 88;
  player.gathered = 57;
  player.crafted = 6;
  world.fires.push({
    x: player.x + 60,
    y: player.y - 40,
    fuel: 40,
    radius: CONFIG.fire.baseRadius * 0.7,
    flicker: 0.6,
  });
  state.screen = 'win';
}

export function stageShot(state, name) {
  if (name === 'start') stageStart(state);
  else if (name === 'play') stagePlay(state);
  else if (name === 'end') stageEnd(state);
}
