// Emberfall Isle — the gloamwolves. They sleep in the dark beyond the
// shore by day and hunt at night. A wolf will not step into lit
// ground: it paces the rim of the firelight, waiting for the fire to
// die or for you to step out of it.
import { CONFIG } from './config.js';
import { collideCircle, isWalkable } from './world.js';
import { playerLightRadius } from './player.js';

export function createWolves() {
  return [];
}

export function spawnNightWolves(world, wolves, clock, rand) {
  const count = CONFIG.wolf.spawnPerNight + Math.floor(clock.day / 2);
  for (let i = 0; i < count; i++) {
    // Spawn just off the island edge, on land, away from the player.
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 40; tries++) {
      const angle = rand() * Math.PI * 2;
      const tx = Math.floor(world.size / 2 + Math.cos(angle) * 24);
      const ty = Math.floor(world.size / 2 + Math.sin(angle) * 24);
      x = tx * CONFIG.tile + CONFIG.tile / 2;
      y = ty * CONFIG.tile + CONFIG.tile / 2;
      if (isWalkable(world, x, y)) break;
    }
    wolves.push({
      x, y,
      hp: CONFIG.wolf.hp,
      maxHp: CONFIG.wolf.hp,
      biteTimer: 0,
      flash: 0,
      howl: 0.4 + rand() * 0.4,
      phase: rand() * Math.PI * 2,
      state: 'stalk',
    });
  }
}

export function updateWolves(world, wolves, player, clock, dt, events) {
  const w = CONFIG.wolf;
  const speed = clock.phase === 'night' ? w.nightSpeed : w.speed;
  const margin = w.fearMargin;

  // A point is "in the light" when it lies inside a burning fire's
  // circle (grown by the fear margin) or inside the player's lantern
  // circle. Wolves never willingly enter the light: that is the
  // whole game. A fire that burns out opens its ground again.
  const inLight = (x, y) => {
    for (const f of world.fires) {
      if (f.fuel <= 0) continue;
      if (Math.hypot(x - f.x, y - f.y) < f.radius + margin) return true;
    }
    if (Math.hypot(x - player.x, y - player.y) < playerLightRadius(player, world) + margin) return true;
    return false;
  };
  const playerByFire = world.fires.some(
    (f) => f.fuel > 0 && Math.hypot(player.x - f.x, player.y - f.y) < f.radius,
  );

  for (const wolf of wolves) {
    wolf.biteTimer -= dt;
    wolf.flash = Math.max(0, wolf.flash - dt);
    wolf.howl -= dt;
    if (wolf.hp <= 0) continue;

    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;

    if (player.dead || dist > w.senseRadius) {
      wolf.state = 'wander';
    } else if (inLight(wolf.x + ux * speed * dt, wolf.y + uy * speed * dt)) {
      // The next step would cross into the light: pace the rim.
      wolf.state = 'pace';
    } else {
      wolf.state = 'stalk';
    }

    let mx = 0;
    let my = 0;
    if (wolf.state === 'stalk') {
      mx = ux * speed;
      my = uy * speed;
    } else if (wolf.state === 'pace') {
      // Circle the rim tangentially; never drift inward.
      const tangent = Math.atan2(dy, dx) + Math.PI / 2;
      mx = Math.cos(tangent) * speed * 0.6;
      my = Math.sin(tangent) * speed * 0.6;
      // If the tangential step itself enters the light, try the
      // other way round; if both do, hold still.
      const nx = wolf.x + mx * dt;
      const ny = wolf.y + my * dt;
      if (inLight(nx, ny)) {
        mx = -mx;
        my = -my;
        if (inLight(wolf.x + mx * dt, wolf.y + my * dt)) {
          mx = 0;
          my = 0;
        }
      }
    } else {
      // Wander: drift, sniffing.
      wolf.phase += dt * 0.7;
      mx = Math.cos(wolf.phase) * speed * 0.3;
      my = Math.sin(wolf.phase * 1.3) * speed * 0.3;
    }

    const moved = collideCircle(world, wolf.x, wolf.y, wolf.x + mx * dt, wolf.y + my * dt, w.radius);
    wolf.x = moved.x;
    wolf.y = moved.y;

    // Bite when close — but never a player standing by a lit fire.
    // (A wolf at the lantern's rim may still nip a player who
    // stands at the very edge of their own light.)
    if (!player.dead && !playerByFire && dist < w.radius + CONFIG.player.radius + 6 && wolf.biteTimer <= 0) {
      wolf.biteTimer = w.biteCooldown;
      events.push({ type: 'bite', wolf, dmg: w.biteDamage });
    }
    if (wolf.howl <= 0) {
      events.push({ type: 'howl', x: wolf.x, y: wolf.y });
      wolf.howl = 6 + Math.random() * 8;
    }
  }
  // Remove the dead, with a little burst the renderer reads.
  for (let i = wolves.length - 1; i >= 0; i--) {
    if (wolves[i].hp <= 0) {
      events.push({ type: 'wolfDown', x: wolves[i].x, y: wolves[i].y });
      wolves.splice(i, 1);
    }
  }
}
