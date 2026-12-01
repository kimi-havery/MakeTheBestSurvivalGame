// Emberfall Isle — crafting. Gathering fills the pack; crafting turns
// it into answers: a campfire is safety you have to feed, a torch is
// light you carry, a spear is reach, a bandage is a second chance.
// Every recipe spends one resource to save another — that is the game.
import { CONFIG } from './config.js';

export function canAfford(player, recipe) {
  return Object.entries(recipe)
    .filter(([, amt]) => typeof amt === 'number')
    .every(([res, amt]) => (player.inv[res] || 0) >= amt);
}

function spend(player, recipe) {
  for (const [res, amt] of Object.entries(recipe)) {
    if (typeof amt !== 'number') continue;
    player.inv[res] -= amt;
  }
}

export function craftCampfire(player, world, events) {
  const recipe = CONFIG.recipes.campfire;
  if (!canAfford(player, recipe)) return false;
  // One fire per clearing: don't stack them.
  if (world.fires.some((f) => Math.hypot(f.x - player.x, f.y - player.y) < 120)) return false;
  spend(player, recipe);
  world.fires.push({
    x: player.x + Math.cos(player.face) * 46,
    y: player.y + Math.sin(player.face) * 46,
    fuel: CONFIG.fire.fuelMax,
    radius: CONFIG.fire.baseRadius,
    flicker: 0,
  });
  player.crafted += 1;
  events.push({ type: 'craft', kind: 'campfire', x: player.x, y: player.y });
  return true;
}

export function craftTorch(player, events) {
  const recipe = CONFIG.recipes.torch;
  if (player.tools.includes('torch')) return false;
  if (!canAfford(player, recipe)) return false;
  spend(player, recipe);
  player.tools.push('torch');
  player.crafted += 1;
  events.push({ type: 'craft', kind: 'torch', x: player.x, y: player.y });
  return true;
}

export function craftSpear(player, events) {
  const recipe = CONFIG.recipes.spear;
  if (player.tools.includes('spear')) return false;
  if (!canAfford(player, recipe)) return false;
  spend(player, recipe);
  player.tools.push('spear');
  player.tool = player.tools.indexOf('spear');
  player.crafted += 1;
  events.push({ type: 'craft', kind: 'spear', x: player.x, y: player.y });
  return true;
}

export function craftBandage(player, events) {
  const recipe = CONFIG.recipes.bandage;
  if (!canAfford(player, recipe)) return false;
  spend(player, recipe);
  player.health = Math.min(CONFIG.player.maxHealth, player.health + 35);
  player.crafted += 1;
  events.push({ type: 'craft', kind: 'bandage', x: player.x, y: player.y });
  return true;
}

export function feedFire(player, world, events) {
  const fire = world.fires.find((f) => Math.hypot(f.x - player.x, f.y - player.y) < 130);
  if (!fire) return false;
  if ((player.inv.wood || 0) < CONFIG.fire.feedWood) return false;
  if (fire.fuel >= CONFIG.fire.fuelMax) return false;
  player.inv.wood -= CONFIG.fire.feedWood;
  fire.fuel = Math.min(CONFIG.fire.fuelMax, fire.fuel + CONFIG.fire.feedFuel);
  events.push({ type: 'feed', x: fire.x, y: fire.y });
  return true;
}

export function updateFires(world, clock, raining, dt) {
  for (const f of world.fires) {
    const burn = raining ? CONFIG.fire.rainBurnPerSec : CONFIG.fire.burnPerSec;
    f.fuel = Math.max(0, f.fuel - burn * dt);
    f.flicker += dt * 7;
    // A dying fire shrinks; a fed one burns wide.
    f.radius = CONFIG.fire.baseRadius * (0.45 + 0.55 * (f.fuel / CONFIG.fire.fuelMax));
  }
}
