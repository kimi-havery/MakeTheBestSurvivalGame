// Emberfall Isle — the player: Ash, a lantern-keeper washed up on the
// isle. Moves, gathers, fights and eats; hunger and health are the
// two clocks that kill you if the wolves do not.
import { CONFIG } from './config.js';
import { collideCircle, nearestNode, tileAt, TILE } from './world.js';
import { axis } from './input.js';

export function createPlayer(world) {
  return {
    x: world.spawn.x,
    y: world.spawn.y,
    vx: 0,
    vy: 0,
    face: 0, // aim angle, radians
    moving: false,
    health: CONFIG.player.maxHealth,
    hunger: CONFIG.player.maxHunger,
    inv: { wood: 0, stone: 0, berry: 2, fiber: 0 },
    tools: ['hatchet'],
    tool: 0, // index into tools
    attackTimer: 0,
    swing: 0, // swing animation 0..1
    hurtTimer: 0,
    dead: false,
    gathered: 0,
    crafted: 0,
    steps: 0,
  };
}

export function toolName(player) {
  return CONFIG.tools[player.tools[player.tool]].name;
}

export function playerLightRadius(player, world) {
  let r = 95; // the lantern Ash always carries
  if (player.tools[player.tool] === 'torch') r = Math.max(r, CONFIG.tools.torch.lightRadius);
  if (player.tools.includes('torch')) r = Math.max(r, 120);
  return r;
}

// The light the wolves fear: the brightest fire near the player, or
// the player's own lantern when no fire is close.
export function litRadiusAt(world, player, x, y) {
  let r = playerLightRadius(player, world);
  for (const f of world.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < f.radius) return Math.max(r, f.radius - d + 40);
  }
  return r;
}

export function updatePlayer(player, world, clock, input, dt, events) {
  if (player.dead) return;
  const p = CONFIG.player;

  // Movement.
  const a = axis(input);
  player.moving = a.x !== 0 || a.y !== 0;
  const nx = player.x + a.x * p.speed * dt;
  const ny = player.y + a.y * p.speed * dt;
  const moved = collideCircle(world, player.x, player.y, nx, ny, p.radius);
  player.x = moved.x;
  player.y = moved.y;
  if (player.moving) player.steps += dt * 6;

  // Aim follows the mouse (screen space -> world space is the
  // renderer's job; the main loop stores mouse world coords here).
  if (input.mouseWorld) {
    player.face = Math.atan2(input.mouseWorld.y - player.y, input.mouseWorld.x - player.x);
  }

  // Tool switching: number keys or the wheel.
  const toolKeys = ['1', '2', '3', '4'];
  toolKeys.forEach((k, i) => {
    if (input.keys.has(k) && i < player.tools.length) player.tool = i;
  });
  if (input.wheelDelta !== 0) {
    player.tool = (player.tool + (input.wheelDelta > 0 ? 1 : -1) + player.tools.length) % player.tools.length;
    input.wheelDelta = 0;
  }

  // Attack / gather on click (or held mouse, at the attack cadence).
  player.attackTimer -= dt;
  player.swing = Math.max(0, player.swing - dt * 3.2);
  if ((input.clicked || input.mouseDown) && player.attackTimer <= 0) {
    player.attackTimer = p.attackCooldown;
    player.swing = 1;
    swingTool(player, world, events);
    input.clicked = false;
  } else {
    input.clicked = false;
  }

  // Hunger drains; faster at night. Starving eats health.
  const drain = clock.phase === 'night' ? p.nightHungerDrainPerSec : p.hungerDrainPerSec;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.health -= p.starveDps * dt;
    events.push({ type: 'starving' });
  }
  // Standing in firelight slowly mends you.
  const nearFire = world.fires.some((f) => Math.hypot(f.x - player.x, f.y - player.y) < f.radius * 0.8 && f.fuel > 0);
  if (nearFire && player.health < p.maxHealth) {
    player.health = Math.min(p.maxHealth, player.health + p.fireRegenPerSec * dt);
  }
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
    events.push({ type: 'died' });
  }
}

function swingTool(player, world, events) {
  const tool = player.tools[player.tool];
  const p = CONFIG.player;
  const tx = player.x + Math.cos(player.face) * p.attackRange;
  const ty = player.y + Math.sin(player.face) * p.attackRange;

  // Wolves first: a swing that can reach a wolf hits the wolf.
  if (world.wolves) {
    for (const w of world.wolves) {
      const d = Math.hypot(w.x - player.x, w.y - player.y);
      if (d > p.attackRange + 14) continue;
      const ang = Math.atan2(w.y - player.y, w.x - player.x);
      let diff = Math.abs(ang - player.face);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < p.attackArc) {
        const dmg = tool === 'spear' ? CONFIG.tools.spear.damage : tool === 'hatchet' ? CONFIG.tools.hatchet.damage : 0;
        if (dmg > 0) {
          w.hp -= dmg;
          w.flash = 0.18;
          w.x += Math.cos(ang) * 26;
          w.y += Math.sin(ang) * 26;
          events.push({ type: 'hit', x: w.x, y: w.y, dmg });
          return;
        }
      }
    }
  }

  // Otherwise, gather the node in front of you.
  const kinds = tool === 'hatchet' ? ['pine', 'boulder', 'berryBush', 'tallGrass'] : ['berryBush', 'tallGrass'];
  const node = nearestNode(world, tx, ty, p.gatherRange, kinds);
  if (node) {
    node.hitsLeft -= 1;
    node.shake = 0.25;
    const def = CONFIG.nodes[node.kind];
    for (const [res, amt] of Object.entries(def.yield)) {
      player.inv[res] = (player.inv[res] || 0) + amt;
    }
    player.gathered += 1;
    events.push({ type: 'gather', x: node.x, y: node.y, kind: node.kind });
    if (node.hitsLeft <= 0) {
      world.nodes.splice(world.nodes.indexOf(node), 1);
      events.push({ type: 'nodeCleared', x: node.x, y: node.y, kind: node.kind });
    }
    return;
  }
  events.push({ type: 'swing', x: tx, y: ty });
}

export function eatBerry(player, events) {
  if (player.inv.berry > 0 && player.hunger < CONFIG.player.maxHunger) {
    player.inv.berry -= 1;
    player.hunger = Math.min(CONFIG.player.maxHunger, player.hunger + 28);
    events.push({ type: 'eat', x: player.x, y: player.y });
    return true;
  }
  return false;
}

export function hurtPlayer(player, dmg, events) {
  if (player.dead || player.hurtTimer > 0) return;
  player.health -= dmg;
  player.hurtTimer = 0.6;
  events.push({ type: 'hurt', x: player.x, y: player.y, dmg });
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
    events.push({ type: 'died' });
  }
}
