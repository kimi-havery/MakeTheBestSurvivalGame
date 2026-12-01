// Emberfall Isle — everything the eye sees. One canvas, one camera,
// and a lighting pass: daylight is clear, dusk is amber, night is a
// dark veil with holes punched out around every fire and lantern.
import { CONFIG } from './config.js';
import { TILE, tileAt } from './world.js';
import { darkness, isRaining, dialPosition, PHASE } from './time.js';
import { hash2 } from './random.js';

const PALETTE = {
  waterDeep: '#16324a',
  water: '#1f4d6b',
  waterLine: '#2f6b8f',
  sand: '#d9c184',
  sandDark: '#c4a866',
  grass: '#4d7a3a',
  grassDark: '#3e6330',
  forest: '#33552a',
  forestDark: '#28431f',
  pine: '#1e4d2a',
  pineDark: '#14361d',
  trunk: '#6b4a2b',
  rock: '#8a8d94',
  rockDark: '#6e7178',
  berry: '#c23b5e',
  leaf: '#7fae4e',
  player: '#e8b34a',
  playerDark: '#8a5a20',
  cloak: '#3d5a80',
  wolf: '#2b2b33',
  wolfEye: '#ffb347',
  fireCore: '#ffd97a',
  fireMid: '#ff9a3d',
  fireEdge: '#e4572e',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = CONFIG.viewW;
  lightCanvas.height = CONFIG.viewH;
  const lightCtx = lightCanvas.getContext('2d');

  function camera(state) {
    const { player } = state;
    const w = state.world.px;
    const x = Math.max(0, Math.min(w - CONFIG.viewW, player.x - CONFIG.viewW / 2));
    const y = Math.max(0, Math.min(w - CONFIG.viewH, player.y - CONFIG.viewH / 2));
    return { x, y };
  }

  function drawTiles(state, cam, t) {
    const { world } = state;
    const x0 = Math.max(0, Math.floor(cam.x / CONFIG.tile));
    const y0 = Math.max(0, Math.floor(cam.y / CONFIG.tile));
    const x1 = Math.min(world.size - 1, Math.ceil((cam.x + CONFIG.viewW) / CONFIG.tile));
    const y1 = Math.min(world.size - 1, Math.ceil((cam.y + CONFIG.viewH) / CONFIG.tile));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const tile = world.tiles[ty][tx];
        const px = tx * CONFIG.tile - cam.x;
        const py = ty * CONFIG.tile - cam.y;
        if (tile === TILE.WATER) {
          ctx.fillStyle = PALETTE.waterDeep;
          ctx.fillRect(px, py, CONFIG.tile, CONFIG.tile);
          const wave = Math.sin((tx * 1.7 + ty * 2.3 + t * 1.4) * 1.2) * 0.5 + 0.5;
          ctx.fillStyle = `rgba(47, 107, 143, ${0.25 + wave * 0.35})`;
          ctx.fillRect(px + 3, py + 6 + wave * 8, CONFIG.tile - 6, 3);
          ctx.fillRect(px + 8, py + 20 - wave * 6, CONFIG.tile - 16, 2);
        } else if (tile === TILE.SAND) {
          ctx.fillStyle = hash2(tx, ty, world.seed) > 0.5 ? PALETTE.sand : PALETTE.sandDark;
          ctx.fillRect(px, py, CONFIG.tile, CONFIG.tile);
          if (hash2(tx, ty, world.seed + 5) > 0.75) {
            ctx.fillStyle = 'rgba(120, 95, 50, 0.5)';
            ctx.fillRect(px + 8, py + 12, 4, 2);
            ctx.fillRect(px + 20, py + 22, 3, 2);
          }
        } else if (tile === TILE.GRASS) {
          ctx.fillStyle = hash2(tx, ty, world.seed) > 0.5 ? PALETTE.grass : PALETTE.grassDark;
          ctx.fillRect(px, py, CONFIG.tile, CONFIG.tile);
          drawTuft(px, py, tx, ty, world.seed, t);
        } else {
          ctx.fillStyle = hash2(tx, ty, world.seed) > 0.5 ? PALETTE.forest : PALETTE.forestDark;
          ctx.fillRect(px, py, CONFIG.tile, CONFIG.tile);
          drawTuft(px, py, tx, ty, world.seed + 9, t);
        }
      }
    }
    // Shore foam: a pale line where water meets sand.
    ctx.strokeStyle = 'rgba(220, 240, 250, 0.35)';
    ctx.lineWidth = 2;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (world.tiles[ty][tx] !== TILE.WATER) continue;
        const px = tx * CONFIG.tile - cam.x;
        const py = ty * CONFIG.tile - cam.y;
        if (tileAt(world, tx * CONFIG.tile + CONFIG.tile + 1, ty * CONFIG.tile + 16) !== TILE.WATER) {
          ctx.beginPath();
          ctx.moveTo(px + CONFIG.tile - 1, py);
          ctx.lineTo(px + CONFIG.tile - 1, py + CONFIG.tile);
          ctx.stroke();
        }
        if (tileAt(world, tx * CONFIG.tile + 16, ty * CONFIG.tile + CONFIG.tile + 1) !== TILE.WATER) {
          ctx.beginPath();
          ctx.moveTo(px, py + CONFIG.tile - 1);
          ctx.lineTo(px + CONFIG.tile, py + CONFIG.tile - 1);
          ctx.stroke();
        }
      }
    }
  }

  function drawTuft(px, py, tx, ty, seed, t) {
    const h = hash2(tx, ty, seed);
    if (h < 0.45) return;
    const sway = Math.sin(t * 1.6 + tx * 0.9 + ty * 1.3) * 2;
    ctx.strokeStyle = 'rgba(140, 190, 90, 0.7)';
    ctx.lineWidth = 1.5;
    const bx = px + 6 + h * 18;
    const by = py + 10 + (hash2(tx, ty, seed + 2) * 14);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + sway, by - 7);
    ctx.moveTo(bx + 4, by);
    ctx.lineTo(bx + 4 + sway, by - 8);
    ctx.stroke();
  }

  function drawNode(state, cam, node, t) {
    const px = node.x - cam.x;
    const py = node.y - cam.y;
    const shake = node.shake > 0 ? Math.sin(t * 40) * node.shake * 14 : 0;
    if (node.kind === 'pine') {
      const sway = Math.sin(t * 0.9 + node.swayPhase) * 3;
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(px - 3 + shake, py + 6, 6, 14);
      ctx.fillStyle = PALETTE.pine;
      triangle(px + shake + sway, py - 26, 22, 26);
      ctx.fillStyle = PALETTE.pineDark;
      triangle(px + shake + sway, py - 12, 28, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      triangle(px + shake + sway - 6, py - 26, 10, 26);
      // Hit pips: a pine shows how many chops it has left.
      for (let i = 0; i < node.hitsLeft; i++) {
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath();
        ctx.arc(px - 8 + i * 8, py + 24, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (node.kind === 'boulder') {
      ctx.fillStyle = PALETTE.rockDark;
      ellipse(px + shake, py + 8, 20, 11);
      ctx.fillStyle = PALETTE.rock;
      ellipse(px + shake, py + 4, 18, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ellipse(px + shake - 5, py, 8, 5);
      for (let i = 0; i < node.hitsLeft; i++) {
        ctx.fillStyle = '#ffd97a';
        ctx.fillRect(px - 12 + i * 7, py + 18, 4, 4);
      }
    } else if (node.kind === 'berryBush') {
      ctx.fillStyle = '#2c4d22';
      ellipse(px + shake, py + 6, 20, 12);
      ctx.fillStyle = PALETTE.leaf;
      ellipse(px + shake, py + 2, 17, 10);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + node.swayPhase;
        ctx.fillStyle = PALETTE.berry;
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * 11 + shake, py + Math.sin(a) * 6, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Tall grass: a tuft you scythe for fiber.
      ctx.strokeStyle = '#8fbf5f';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(px + i * 5 + shake, py + 10);
        ctx.quadraticCurveTo(px + i * 5 + shake + Math.sin(t * 2 + i) * 3, py - 4, px + i * 6 + shake, py - 12);
        ctx.stroke();
      }
    }
  }

  function triangle(cx, topY, w, h) {
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx - w / 2, topY + h);
    ctx.lineTo(cx + w / 2, topY + h);
    ctx.closePath();
    ctx.fill();
  }

  function ellipse(cx, cy, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFire(state, cam, fire, t) {
    const px = fire.x - cam.x;
    const py = fire.y - cam.y;
    const flick = Math.sin(fire.flicker) * 0.5 + 0.5;
    const alive = fire.fuel > 0;
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * 20, py + Math.sin(a) * 13, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crossed logs.
    ctx.strokeStyle = PALETTE.trunk;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px - 12, py + 4);
    ctx.lineTo(px + 12, py - 4);
    ctx.moveTo(px - 12, py - 4);
    ctx.lineTo(px + 12, py + 4);
    ctx.stroke();
    if (alive) {
      const h = 26 + flick * 10;
      ctx.fillStyle = PALETTE.fireEdge;
      triangle(px, py - h - 4, 26, h);
      ctx.fillStyle = PALETTE.fireMid;
      triangle(px, py - h * 0.72 - 2, 18, h * 0.72);
      ctx.fillStyle = PALETTE.fireCore;
      triangle(px, py - h * 0.42, 10, h * 0.42);
      // Warm halo on the ground.
      const glow = ctx.createRadialGradient(px, py, 4, px, py, fire.radius * 0.55);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.20)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(px - fire.radius * 0.55, py - fire.radius * 0.55, fire.radius * 1.1, fire.radius * 1.1);
    } else {
      ctx.fillStyle = '#3a3a3a';
      ellipse(px, py, 12, 5);
      ctx.fillStyle = 'rgba(200,200,200,0.5)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('cold — feed it (G)', px, py - 24);
    }
    // Fuel bar.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(px - 22, py + 24, 44, 6);
    ctx.fillStyle = fire.fuel > 25 ? '#ff9a3d' : '#e4572e';
    ctx.fillRect(px - 21, py + 25, 42 * (fire.fuel / 100), 4);
  }

  function drawWolf(state, cam, wolf, t) {
    const px = wolf.x - cam.x;
    const py = wolf.y - cam.y;
    const bob = Math.sin(t * 6 + wolf.phase) * 2;
    const flash = wolf.flash > 0;
    ctx.fillStyle = flash ? '#e8e8e8' : PALETTE.wolf;
    // Body, head, ears, tail — a low, long shape you can tell apart
    // from the player at a glance, even in the dark.
    ellipse(px, py + bob, 20, 10);
    ellipse(px + 18, py - 4 + bob, 9, 7);
    triangle(px + 14, py - 12 + bob, 7, 7);
    triangle(px + 21, py - 12 + bob, 7, 7);
    ctx.strokeStyle = flash ? '#e8e8e8' : PALETTE.wolf;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px - 18, py + bob);
    ctx.quadraticCurveTo(px - 30, py - 6 + bob, px - 26, py - 14 + bob);
    ctx.stroke();
    // Legs, mid-stride.
    ctx.lineWidth = 3;
    const stride = Math.sin(t * 9 + wolf.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(px - 10, py + 6 + bob); ctx.lineTo(px - 12 + stride, py + 14);
    ctx.moveTo(px + 10, py + 6 + bob); ctx.lineTo(px + 12 - stride, py + 14);
    ctx.stroke();
    // Eyes: two embers. They are the first thing you see at night.
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(px + 20, py - 6 + bob, 2.2, 0, Math.PI * 2);
    ctx.arc(px + 24, py - 5 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Health pips above a hurt wolf.
    if (wolf.hp < wolf.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(px - 14, py - 26, 28, 4);
      ctx.fillStyle = '#e4572e';
      ctx.fillRect(px - 13, py - 25, 26 * (wolf.hp / wolf.maxHp), 2);
    }
  }

  function drawPlayer(state, cam, t) {
    const { player } = state;
    const px = player.x - cam.x;
    const py = player.y - cam.y;
    const bob = player.moving ? Math.sin(player.steps * 2.2) * 2 : Math.sin(t * 2) * 1;
    const hurt = player.hurtTimer > 0 && Math.floor(t * 12) % 2 === 0;
    ctx.save();
    ctx.translate(px, py + bob);
    if (hurt) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ellipse(0, 12 - bob, 13, 5);
    // Cloak.
    ctx.fillStyle = PALETTE.cloak;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(-11, 10);
    ctx.lineTo(11, 10);
    ctx.closePath();
    ctx.fill();
    // Head + hood.
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath();
    ctx.arc(0, -14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloak;
    ctx.beginPath();
    ctx.arc(0, -15, 8, Math.PI, 0);
    ctx.fill();
    // Lantern, swinging at the hip.
    const swing = Math.sin(t * 2.4) * 0.12;
    ctx.strokeStyle = '#7a5a28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-14, 4 + swing * 10);
    ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(-14, 7 + swing * 10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5a28';
    ctx.stroke();
    // The tool in hand, raised on a swing.
    const tool = player.tools[player.tool];
    const arm = player.swing > 0 ? -player.swing * 1.1 : -0.3;
    ctx.save();
    ctx.translate(10, 0);
    ctx.rotate(player.face - Math.PI / 2 + arm);
    ctx.strokeStyle = tool === 'spear' ? '#c9c9c9' : '#8a6a3b';
    ctx.lineWidth = tool === 'spear' ? 3 : 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, tool === 'spear' ? -30 : -20);
    ctx.stroke();
    if (tool === 'hatchet') {
      ctx.fillStyle = '#b9c0c8';
      ctx.fillRect(-2, -26, 12, 7);
    } else if (tool === 'torch') {
      ctx.fillStyle = '#ff9a3d';
      ctx.beginPath();
      ctx.arc(0, -24, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'spear') {
      ctx.fillStyle = '#d7dde3';
      triangle(0, -38, 8, 10);
    }
    ctx.restore();
    ctx.restore();
    // Aim tick: a faint line showing where the swing will land.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(player.face) * 20, py + Math.sin(player.face) * 20);
    ctx.lineTo(px + Math.cos(player.face) * 40, py + Math.sin(player.face) * 40);
    ctx.stroke();
  }

  function drawParticles(state, cam) {
    for (const p of state.particles) {
      const px = p.x - cam.x;
      const py = p.y - cam.y;
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      if (p.kind === 'leaf') {
        ctx.fillStyle = p.color || '#7fae4e';
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-3, -1.5, 6, 3);
        ctx.restore();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color || '#ffd97a';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ember') {
        ctx.fillStyle = '#ff9a3d';
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'rain') {
        ctx.strokeStyle = 'rgba(170, 200, 230, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 3, py + 12);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawLighting(state, cam, t) {
    const dark = darkness(state.clock);
    if (dark <= 0.01 && state.clock.phase !== PHASE.NIGHT) return;
    lightCtx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    // The veil: dark blue-black, stronger at night.
    const alpha = state.clock.phase === PHASE.NIGHT ? 0.82 : dark;
    lightCtx.fillStyle = `rgba(8, 12, 30, ${alpha})`;
    lightCtx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    // Punch holes of light: destination-out erases the veil.
    lightCtx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const { player } = state;
    holes.push({ x: player.x - cam.x, y: player.y - cam.y, r: 150 });
    for (const f of state.world.fires) {
      if (f.fuel > 0) holes.push({ x: f.x - cam.x, y: f.y - cam.y, r: f.radius });
    }
    for (const h of holes) {
      const g = lightCtx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Dusk amber wash, on top of everything, faint.
    if (state.clock.phase === PHASE.DUSK) {
      ctx.fillStyle = 'rgba(255, 140, 60, 0.10)';
      ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    }
  }

  function drawHUD(state) {
    const { player, clock } = state;
    // Top bar.
    ctx.fillStyle = 'rgba(8, 18, 10, 0.62)';
    roundRect(12, 12, 460, 64, 10);
    ctx.fill();
    // Health hearts as a bar with a heart.
    ctx.fillStyle = '#e4572e';
    ctx.font = '20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('♥', 26, 40);
    bar(52, 26, 150, 14, player.health / CONFIG.player.maxHealth, '#e4572e', '#3a1512');
    ctx.fillStyle = '#ffd97a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${Math.ceil(player.health)}`, 208, 39);
    // Hunger.
    ctx.fillStyle = '#ffb347';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('🍗', 26, 64);
    bar(52, 52, 150, 14, player.hunger / CONFIG.player.maxHunger, '#ffb347', '#3a2a12');
    ctx.fillStyle = '#ffd97a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${Math.ceil(player.hunger)}`, 208, 65);
    // Day + clock dial.
    ctx.fillStyle = '#d8e6cf';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`Day ${clock.day}`, 250, 40);
    const cx = 430;
    const cy = 44;
    ctx.strokeStyle = '#d8e6cf';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.stroke();
    const ang = dialPosition(clock) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#ffd97a';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12);
    ctx.stroke();
    ctx.fillStyle = clock.phase === 'night' ? '#9db8ff' : '#ffd97a';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * 15, cy + Math.sin(ang) * 15, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8e6cf';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(clock.phase === 'night' ? 'Night — stay in the light' : clock.phase === 'dusk' ? 'Dusk — get to a fire' : isRaining(clock) ? 'Rain — fires burn faster' : 'Daylight — gather', 250, 65);

    // Inventory bar, bottom centre.
    const slots = [
      { key: 'wood', label: '🪵 Wood', n: player.inv.wood || 0 },
      { key: 'stone', label: '🪨 Stone', n: player.inv.stone || 0 },
      { key: 'berry', label: '🫐 Berry', n: player.inv.berry || 0 },
      { key: 'fiber', label: '🌿 Fiber', n: player.inv.fiber || 0 },
    ];
    const bw = 118;
    const bx = (CONFIG.viewW - slots.length * bw - 3 * 8) / 2;
    const by = CONFIG.viewH - 58;
    slots.forEach((s, i) => {
      ctx.fillStyle = 'rgba(8, 18, 10, 0.62)';
      roundRect(bx + i * (bw + 8), by, bw, 40, 8);
      ctx.fill();
      ctx.fillStyle = '#d8e6cf';
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(s.label, bx + i * (bw + 8) + 10, by + 17);
      ctx.fillStyle = '#ffd97a';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(s.n), bx + i * (bw + 8) + bw - 10, by + 17);
      ctx.textAlign = 'left';
    });
    // Tool slots, bottom left.
    player.tools.forEach((tool, i) => {
      const tx = 12 + i * 76;
      const ty = CONFIG.viewH - 58;
      ctx.fillStyle = i === player.tool ? 'rgba(255, 217, 122, 0.9)' : 'rgba(8, 18, 10, 0.62)';
      roundRect(tx, ty, 68, 40, 8);
      ctx.fill();
      ctx.fillStyle = i === player.tool ? '#1a2a1a' : '#d8e6cf';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${i + 1} ${CONFIG.tools[tool].name}`, tx + 34, ty + 25);
      ctx.textAlign = 'left';
    });
    // Recipes, bottom right.
    ctx.fillStyle = 'rgba(8, 18, 10, 0.55)';
    roundRect(CONFIG.viewW - 268, CONFIG.viewH - 58, 256, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#d8e6cf';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('F Campfire 5🪵3🪨   T Torch 2🪵1🌿', CONFIG.viewW - 258, CONFIG.viewH - 42);
    ctx.fillText('R Spear 3🪵2🪨   H Bandage 2🌿1🫐', CONFIG.viewW - 258, CONFIG.viewH - 26);
  }

  function bar(x, y, w, h, frac, color, bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function banner(text, sub, color) {
    ctx.fillStyle = 'rgba(8, 18, 10, 0.72)';
    ctx.fillRect(0, CONFIG.viewH / 2 - 84, CONFIG.viewW, 168);
    ctx.fillStyle = color || '#ffd97a';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, CONFIG.viewW / 2, CONFIG.viewH / 2 - 8);
    ctx.fillStyle = '#d8e6cf';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(sub, CONFIG.viewW / 2, CONFIG.viewH / 2 + 34);
    ctx.textAlign = 'left';
  }

  function render(state, t) {
    const cam = camera(state);
    ctx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    drawTiles(state, cam, t);
    // Draw order: fires and nodes under the actors, wolves and player
    // sorted by y so nearer things overlap farther ones.
    const drawables = [];
    for (const n of state.world.nodes) drawables.push({ y: n.y, draw: () => drawNode(state, cam, n, t) });
    for (const f of state.world.fires) drawables.push({ y: f.y, draw: () => drawFire(state, cam, f, t) });
    for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(state, cam, w, t) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state, cam, t) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawParticles(state, cam);
    drawLighting(state, cam, t);

    if (state.screen === 'play' || state.screen === 'paused') {
      drawHUD(state);
      // Transient centre messages.
      if (state.message && state.messageTimer > 0) {
        ctx.fillStyle = 'rgba(8, 18, 10, 0.7)';
        const w = ctx.measureText(state.message).width + 36;
        roundRect((CONFIG.viewW - w) / 2, 92, w, 34, 8);
        ctx.fill();
        ctx.fillStyle = '#ffd97a';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(state.message, CONFIG.viewW / 2, 115);
        ctx.textAlign = 'left';
      }
      if (state.screen === 'paused') banner('PAUSED', 'Press P to keep playing', '#d8e6cf');
    } else if (state.screen === 'title') {
      drawHUD(state);
      ctx.fillStyle = 'rgba(8, 18, 10, 0.45)';
      ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
      ctx.fillStyle = '#ffd97a';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EMBERFALL ISLE', CONFIG.viewW / 2, 240);
      ctx.fillStyle = '#d8e6cf';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText('A castaway. An island. Five nights between you and the dawn.', CONFIG.viewW / 2, 286);
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText('Gather by day. Build a fire before dusk. Do not step out of the light at night.', CONFIG.viewW / 2, 322);
      ctx.fillStyle = '#ffd97a';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('Click to begin — WASD to move, mouse to gather and fight', CONFIG.viewW / 2, 400);
      ctx.fillStyle = '#9db8a0';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('Survive to the dawn of Day 6. The gloamwolves hunt every night.', CONFIG.viewW / 2, 446);
      ctx.textAlign = 'left';
    } else if (state.screen === 'over') {
      banner('THE ISLE KEEPS YOU', `You survived ${state.clock.day - 1} day${state.clock.day - 1 === 1 ? '' : 's'} · ${state.player.gathered} gathered · ${state.player.crafted} crafted — click to try again`, '#e4572e');
    } else if (state.screen === 'win') {
      banner('YOU SURVIVED EMBERFALL', `Dawn of Day 6 · ${state.player.gathered} gathered · ${state.player.crafted} crafted — click to play again`, '#ffd97a');
    }
  }

  return { render, camera };
}
