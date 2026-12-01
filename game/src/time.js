// Emberfall Isle — the clock. One cycle is a day: daylight for
// gathering, a short orange dusk as warning, then a night when the
// gloamwolves come out. Weather is decided per day: some days it
// rains, and rain makes a campfire burn twice as fast.
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';

export const PHASE = { DAY: 'day', DUSK: 'dusk', NIGHT: 'night' };

export function createClock(seed) {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  return {
    time: 0.12 * CONFIG.dayLength, // start mid-morning of day 1
    day: 1,
    weather: 'clear',
    rainTimer: 0,
    weatherRand: rand,
    phase: PHASE.DAY,
  };
}

export function phaseOf(clock) {
  const t = clock.time / CONFIG.dayLength;
  if (t < CONFIG.dayFraction) return PHASE.DAY;
  if (t < CONFIG.dayFraction + CONFIG.duskFraction) return PHASE.DUSK;
  return PHASE.NIGHT;
}

// 0 at noon, 1 at midnight: how dark the world is right now.
export function darkness(clock) {
  const t = clock.time / CONFIG.dayLength;
  const dayEnd = CONFIG.dayFraction;
  const duskEnd = CONFIG.dayFraction + CONFIG.duskFraction;
  if (t < dayEnd - 0.08) return 0;
  if (t < dayEnd) return (t - (dayEnd - 0.08)) / 0.08 * 0.25;
  if (t < duskEnd) return 0.25 + ((t - dayEnd) / CONFIG.duskFraction) * 0.55;
  return 0.8;
}

export function updateClock(clock, dt) {
  clock.time += dt;
  if (clock.time >= CONFIG.dayLength) {
    clock.time -= CONFIG.dayLength;
    clock.day += 1;
    // A new day rolls new weather.
    if (clock.weatherRand() < CONFIG.weather.rainChancePerDay) {
      clock.weather = 'rain';
      clock.rainTimer = CONFIG.weather.rainLengthSec;
    } else {
      clock.weather = 'clear';
      clock.rainTimer = 0;
    }
  }
  if (clock.rainTimer > 0) clock.rainTimer -= dt;
  clock.phase = phaseOf(clock);
  return clock;
}

export function isRaining(clock) {
  return clock.weather === 'rain' && clock.rainTimer > 0;
}

// A clock-face position 0..1 for the HUD dial: 0 is dawn, 0.5 dusk.
export function dialPosition(clock) {
  return clock.time / CONFIG.dayLength;
}
