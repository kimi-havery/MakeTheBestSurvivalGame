// Emberfall Isle — bootstrap and the game loop. Owns the state
// machine (title, play, paused, over, win), the clock, the night
// spawns, the particles, and turns game events into sound.
import { CONFIG } from './config.js';
import { buildWorld } from './world.js';
import { createClock, updateClock, phaseOf, isRaining, PHASE } from './time.js';
import { createInput } from './input.js';
import { createPlayer, updatePlayer, eatBerry, hurtPlayer } from './player.js';
import { createWolves, spawnNightWolves, updateWolves } from './enemies.js';
import { craftCampfire, craftTorch, craftSpear, craftBandage, feedFire, updateFires } from './crafting.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '20261130', 10);
const shot = params.get('shot');

const world = buildWorld(seed);
const clock = createClock(seed);
const player = createPlayer(world);
const wolves = createWolves();
world.wolves = wolves;
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const sound = createSound();

const state = {
  world,
  clock,
  player,
  wolves,
  particles: [],
  screen: 'title',
  message: '',
  messageTimer: 0,
  time: 0,
};

let lastPhase = clock.phase;
let nightSpawnedForDay = 0;
let prevDay = clock.day;

function showMessage(text, secs) {
  state.message = text;
  state.messageTimer = secs || 3;
}

function spawnParticles(kind, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 20 + Math.random() * 60;
    state.particles.push({
      kind,
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 20,
      life: 0.6 + Math.random() * 0.5,
      maxLife: 1.1,
      rot: Math.random() * Math.PI,
      color,
    });
  }
}

function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'gather':
        sound.play('chop');
        spawnParticles('leaf', e.x, e.y, 5, e.kind === 'pine' ? '#2c5a2e' : '#7fae4e');
        spawnParticles('spark', e.x, e.y, 3, '#ffd97a');
        break;
      case 'nodeCleared':
        sound.play('pickup');
        spawnParticles('spark', e.x, e.y, 8, '#ffd97a');
        break;
      case 'hit':
        sound.play('chop');
        spawnParticles('spark', e.x, e.y, 6, '#ffb347');
        break;
      case 'hurt':
        sound.play('hurt');
        break;
      case 'bite': {
        const wolf = e.wolf;
        hurtPlayer(player, e.dmg, []);
        sound.play('bite');
        spawnParticles('spark', player.x, player.y, 6, '#e4572e');
        break;
      }
      case 'howl':
        sound.play('howl');
        break;
      case 'wolfDown':
        sound.play('wolfDown');
        spawnParticles('spark', e.x, e.y, 10, '#ffb347');
        break;
      case 'craft':
        sound.play('craft');
        spawnParticles('spark', e.x, e.y, 8, '#ffd97a');
        break;
      case 'eat':
        sound.play('eat');
        break;
      case 'feed':
        sound.play('feed');
        break;
      case 'died':
        state.screen = 'over';
        break;
      default:
        break;
    }
  }
}

function updateParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'leaf' || p.kind === 'ember') p.vy += 12 * dt;
    if (p.kind === 'rain') p.vy = 420;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  // Rain streaks while it rains.
  if (isRaining(clock)) {
    for (let i = 0; i < 3; i++) {
      const cam = renderer.camera(state);
      state.particles.push({
        kind: 'rain',
        x: cam.x + Math.random() * CONFIG.viewW,
        y: cam.y - 10,
        vx: -20,
        vy: 420,
        life: 2,
        maxLife: 2,
      });
    }
  }
  // Embers off live fires.
  for (const f of world.fires) {
    if (f.fuel > 0 && Math.random() < dt * 6) {
      state.particles.push({
        kind: 'ember',
        x: f.x + (Math.random() - 0.5) * 16,
        y: f.y - 10,
        vx: (Math.random() - 0.5) * 8,
        vy: -24 - Math.random() * 20,
        life: 0.9,
        maxLife: 0.9,
      });
    }
  }
}

function singlePress(key, fn) {
  if (input.keys.has(key)) {
    input.keys.delete(key);
    fn();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  state.time += dt;

  if (shot) {
    // Screenshot mode: the staged scene, rendered as-is. The clock
    // does not advance, so the frame is the same every run.
    updateParticles(0.016);
    renderer.render(state, state.time);
    requestAnimationFrame(frame);
    return;
  }

  if (state.screen === 'title') {
    updateClock(clock, dt * 0.2); // a slow, living backdrop behind the title
    if (input.clicked) {
      sound.unlock();
      state.screen = 'play';
      showMessage('Day 1 — gather wood and stone before dusk', 4);
    }
    input.clicked = false;
  } else if (state.screen === 'play') {
    // Mouse position in world coordinates, for aiming.
    const cam = renderer.camera(state);
    input.mouseWorld = {
      x: cam.x + (input.mouseX || 0),
      y: cam.y + (input.mouseY || 0),
    };

    updateClock(clock, dt);
    const phase = phaseOf(clock);
    if (phase !== lastPhase) {
      if (phase === PHASE.DUSK) {
        showMessage('Dusk — get to a fire. The wolves come out at night.', 4);
        sound.play('dusk');
      } else if (phase === PHASE.NIGHT) {
        showMessage('Night — stay in the light!', 3);
      } else if (phase === PHASE.DAY) {
        showMessage(`Day ${clock.day} — the sun is up. Gather.`, 3);
        sound.play('dawn');
      }
      lastPhase = phase;
    }
    if (clock.day !== prevDay) {
      prevDay = clock.day;
      if (clock.day >= CONFIG.winDay) {
        state.screen = 'win';
        sound.play('win');
      }
    }
    if (phase === PHASE.NIGHT && nightSpawnedForDay !== clock.day) {
      nightSpawnedForDay = clock.day;
      spawnNightWolves(world, wolves, clock, mulberry32(seed + clock.day * 7919));
      if (wolves.length > 0) showMessage('You hear howling beyond the trees…', 3);
    }

    const events = [];
    updatePlayer(player, world, clock, input, dt, events);
    updateWolves(world, wolves, player, clock, dt, events);
    updateFires(world, clock, isRaining(clock), dt);
    updateParticles(dt);
    handleEvents(events);

    // Crafting and eating keys (single press each).
    singlePress('f', () => {
      if (!craftCampfire(player, world, [])) showMessage('Campfire needs 5 wood + 3 stone — and some space', 2.5);
      else sound.play('craft');
    });
    singlePress('t', () => {
      if (craftTorch(player, [])) sound.play('craft');
      else showMessage('Torch needs 2 wood + 1 fiber', 2.5);
    });
    singlePress('r', () => {
      if (craftSpear(player, [])) sound.play('craft');
      else showMessage('Spear needs 3 wood + 2 stone', 2.5);
    });
    singlePress('h', () => {
      if (craftBandage(player, [])) sound.play('craft');
      else showMessage('Bandage needs 2 fiber + 1 berry', 2.5);
    });
    singlePress('e', () => {
      if (eatBerry(player, [])) sound.play('eat');
    });
    singlePress('g', () => {
      if (feedFire(player, world, [])) sound.play('feed');
      else showMessage('Stand by a fire with 2 wood to feed it', 2.5);
    });
    singlePress('p', () => {
      state.screen = 'paused';
    });
    singlePress('m', () => {
      sound.enabled = !sound.enabled;
    });

    const nearFire = world.fires.some((f) => Math.hypot(f.x - player.x, f.y - player.y) < f.radius && f.fuel > 0);
    sound.crackle(nearFire, dt);
    state.messageTimer = Math.max(0, state.messageTimer - dt);
    if (player.dead) state.screen = 'over';
  } else if (state.screen === 'paused') {
    singlePress('p', () => {
      state.screen = 'play';
    });
    input.clicked = false;
  } else if (state.screen === 'over' || state.screen === 'win') {
    if (input.clicked) {
      location.reload();
    }
    input.clicked = false;
  }

  renderer.render(state, state.time);
  requestAnimationFrame(frame);
}

// Staged screenshot scenes render without starting the game.
if (shot) {
  state.screen = 'play';
  stageShot(state, shot);
} else {
  // A quiet title backdrop: a few fires' worth of morning light.
  state.screen = 'title';
}

requestAnimationFrame(frame);
