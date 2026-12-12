// SPDX-License-Identifier: MIT
// world.js — the run itself: which depth you are in, where the keys, gems,
// torches, portals and wardens stand, the lantern clock, steps counted,
// score kept, hearts, chalk and flares spent, and the map inking itself
// in as you walk. Rendering and input live elsewhere; this file only
// decides what is true.

import {
  DEPTHS, TILE, PLAYER_RADIUS, PLAYER_SPEED, DASH_SPEED, DASH_DRAIN, DASH_REGEN,
  START_HEARTS, START_FLARES, START_CHALK, GEM_SCORE, GEM_SECONDS, KEY_SCORE,
  DEPTH_SCORE, EXPLORE_RADIUS, FLARE_TIME,
} from './config.js';
import { carveMaze, findPath, isWallTile, scatterTiles } from './maze.js';
import { spawnWardens, updateWardens } from './sentinels.js';
import { Effects } from './effects.js';
import { clamp, dist2 } from './random.js';

export const MODE = {
  TITLE: 'title', PLAYING: 'playing', PAUSED: 'paused',
  DEPTH_CLEAR: 'depthClear', GAME_OVER: 'gameOver', VICTORY: 'victory',
};

export function tileCenter(tx, ty) {
  return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}
export function worldToTile(x, y) {
  return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) };
}

export function createWorld(seed = 20261212) {
  const world = {
    seed,
    mode: MODE.TITLE,
    showHelp: false,
    depthIndex: 0,
    score: 0,
    hearts: START_HEARTS,
    flares: START_FLARES,
    chalk: START_CHALK,
    totalSteps: 0,
    totalTime: 0,
    gemsTotal: 0,
    message: '',
    messageUntil: 0,
    clock: 0,            // seconds since boot, drives animation
    lastClear: null,     // breakdown shown on the depth-clear card
    fx: new Effects(),   // particles; main may swap in its own
    audio: null,         // attached by main: LanternAudio
  };
  startDepth(world, 0);
  return world;
}

export function startRun(world) {
  world.depthIndex = 0;
  world.score = 0;
  world.hearts = START_HEARTS;
  world.flares = START_FLARES;
  world.chalk = START_CHALK;
  world.totalSteps = 0;
  world.totalTime = 0;
  world.gemsTotal = 0;
  startDepth(world, 0);
  world.mode = MODE.PLAYING;
  say(world, 'Find the brass key. The gate is marked in gold.');
}

// Lay out one depth: carve its maze, hide its keys at far dead ends,
// scatter gems and torches, fold in portals, wake its wardens.
export function startDepth(world, depthIndex) {
  const depth = DEPTHS[depthIndex];
  const maze = carveMaze(depth, world.seed + depthIndex * 7919);
  world.depth = depth;
  world.maze = maze;
  const avoid = [maze.start, maze.gate];

  // Keys: the farthest dead ends first, kept apart so each is its own trip.
  world.keys = [];
  for (const end of maze.deadEnds) {
    if (world.keys.length >= depth.keys) break;
    if (world.keys.some((k) => Math.abs(k.tx - end.tx) + Math.abs(k.ty - end.ty) < 9)) continue;
    world.keys.push({ tx: end.tx, ty: end.ty, taken: false, ...tileCenter(end.tx, end.ty) });
    avoid.push(end);
  }
  while (world.keys.length < depth.keys) {  // a shallow maze may run short of dead ends
    const [spot] = scatterTiles(maze, 1, 14, 6, avoid);
    if (!spot) break;
    world.keys.push({ tx: spot.tx, ty: spot.ty, taken: false, ...tileCenter(spot.tx, spot.ty) });
    avoid.push(spot);
  }
  world.keysHeld = 0;

  world.gems = scatterTiles(maze, depth.gems, 6, 4, avoid)
    .map((s) => ({ tx: s.tx, ty: s.ty, taken: false, ...tileCenter(s.tx, s.ty) }));
  world.torches = scatterTiles(maze, depth.torches, 8, 7, avoid)
    .map((s) => ({ tx: s.tx, ty: s.ty, ...tileCenter(s.tx, s.ty), phase: Math.random() * 6 }));

  world.portals = [];
  for (let i = 0; i < depth.portals; i++) {
    const [a] = scatterTiles(maze, 1, 10, 8, avoid);
    if (!a) break;
    avoid.push(a);
    const far = scatterTiles(maze, 24, 16, 3, avoid)
      .sort((p, q) => dist2(p.tx, p.ty, a.tx, a.ty) - dist2(q.tx, q.ty, a.tx, a.ty))
      .pop();
    if (!far) break;
    avoid.push(far);
    world.portals.push({
      ax: a.tx, ay: a.ty, bx: far.tx, by: far.ty,
      a: tileCenter(a.tx, a.ty), b: tileCenter(far.tx, far.ty),
      hue: ['#7ae0ff', '#ff9de2'][i % 2],
    });
  }

  world.wardens = spawnWardens(maze, depth.wardens, avoid);
  world.gate = { ...maze.gate, ...tileCenter(maze.gate.tx, maze.gate.ty), open: false };
  const start = tileCenter(maze.start.tx, maze.start.ty);
  world.player = {
    x: start.x, y: start.y, vx: 0, vy: 0, face: 1, walkPhase: 0,
    stamina: 1, invuln: 0, tileX: maze.start.tx, tileY: maze.start.ty,
    path: null, portalCooldown: 0, stepSoundAt: 0,
  };
  world.explored = new Uint8Array(maze.tw * maze.th);
  world.exploredCount = 0;
  world.floorCount = maze.tiles.reduce((n, t) => n + (t ? 0 : 1), 0);
  world.chalkMarks = [];
  world.timeLeft = depth.seconds;
  world.depthTime = 0;
  world.depthSteps = 0;
  world.depthGems = 0;
  world.flareLeft = 0;
  world.gateWarnedAt = -9;
  world.tickSecond = -1;
  inkExplored(world);
}

export function say(world, text, seconds = 4.5) {
  world.message = text;
  world.messageUntil = world.clock + seconds;
}

export function objectiveText(world) {
  const need = world.depth.keys - world.keysHeld;
  if (need > 0) return need === 1 ? 'Find the brass key' : `Find ${need} brass keys`;
  return 'Reach the golden gate!';
}

export function exploredPercent(world) {
  return Math.round((world.exploredCount / Math.max(1, world.floorCount)) * 100);
}

// Ink every tile the lantern can reach onto the map. This is the map that
// fills as you go: unexplored corridors stay blank parchment.
export function inkExplored(world) {
  const { maze, explored, player } = world;
  const r = world.flareLeft > 0 ? EXPLORE_RADIUS + 2.6 : EXPLORE_RADIUS;
  const { tx, ty } = worldToTile(player.x, player.y);
  const span = Math.ceil(r);
  for (let y = ty - span; y <= ty + span; y++) {
    for (let x = tx - span; x <= tx + span; x++) {
      if (x < 0 || y < 0 || x >= maze.tw || y >= maze.th) continue;
      if (Math.hypot(x - tx, y - ty) > r) continue;
      const i = y * maze.tw + x;
      if (!explored[i]) { explored[i] = 1; if (!maze.tiles[i]) world.exploredCount++; }
    }
  }
}

// Slide a circle through the tile grid, axis by axis, so corners feel
// forgiving instead of sticky.
export function moveCircle(maze, body, dx, dy, radius) {
  body.x += dx;
  resolveAxis(maze, body, radius, 'x', dx);
  body.y += dy;
  resolveAxis(maze, body, radius, 'y', dy);
}
function resolveAxis(maze, body, radius, axis, delta) {
  if (delta === 0) return;
  const minTx = Math.floor((body.x - radius) / TILE), maxTx = Math.floor((body.x + radius) / TILE);
  const minTy = Math.floor((body.y - radius) / TILE), maxTy = Math.floor((body.y + radius) / TILE);
  for (let ty = minTy; ty <= maxTy; ty++) for (let tx = minTx; tx <= maxTx; tx++) {
    if (!isWallTile(maze, tx, ty)) continue;
    const nearX = clamp(body.x, tx * TILE, (tx + 1) * TILE);
    const nearY = clamp(body.y, ty * TILE, (ty + 1) * TILE);
    if (dist2(body.x, body.y, nearX, nearY) >= radius * radius) continue;
    if (axis === 'x') body.x = delta > 0 ? tx * TILE - radius - 0.01 : (tx + 1) * TILE + radius + 0.01;
    else body.y = delta > 0 ? ty * TILE - radius - 0.01 : (ty + 1) * TILE + radius + 0.01;
  }
}

// Click-to-walk: pathfind over tiles (portals included) and follow it.
export function walkTo(world, tx, ty) {
  const { player, maze } = world;
  const from = worldToTile(player.x, player.y);
  const path = findPath(maze, from.tx, from.ty, tx, ty, world.portals);
  if (!path || path.length < 2) return false;
  player.path = path.slice(1).map((s) => tileCenter(s.tx, s.ty));
  return true;
}

export function dropChalk(world) {
  if (world.chalk <= 0) { say(world, 'Out of chalk — trust the map.'); return; }
  const { tx, ty } = worldToTile(world.player.x, world.player.y);
  if (world.chalkMarks.some((m) => m.tx === tx && m.ty === ty)) return;
  world.chalk--;
  world.chalkMarks.push({ tx, ty, ...tileCenter(tx, ty), angle: Math.atan2(world.player.vy, world.player.vx) });
  world.fx?.burst(world.player.x, world.player.y + 10, 'rgba(240,246,255,0.9)', 8, 60, 0.5, 2.2);
  world.audio?.chalk();
}

export function fireFlare(world) {
  if (world.flares <= 0) { say(world, 'No flares left. The dark keeps its secrets.'); return; }
  world.flares--;
  world.flareLeft = FLARE_TIME;
  world.fx.flash = 0.85;
  world.fx.ring(world.player.x, world.player.y, '#ffe9a8');
  world.audio?.flare();
  for (const w of world.wardens) {
    if (dist2(w.x, w.y, world.player.x, world.player.y) < 430 * 430) {
      w.stun = Math.max(w.stun, 3.2);
      world.fx.say(w.x, w.y - 30, 'STUNNED', '#bdf3ff', 17);
    }
  }
  inkExplored(world);
  say(world, 'Flare! The whole depth holds its breath.');
}

function loseHeart(world, reason) {
  world.hearts--;
  world.fx.hurtFlash = 1;
  world.fx.shake = 9;
  world.audio?.hurt();
  if (world.hearts <= 0) {
    world.mode = MODE.GAME_OVER;
    world.audio?.gameOver();
    say(world, reason, 9);
  } else {
    say(world, reason + `  (${world.hearts} ${world.hearts === 1 ? 'heart' : 'hearts'} left)`);
  }
}

function clearDepth(world) {
  const timeBonus = Math.round(world.timeLeft) * 5;
  const stepBonus = Math.max(0, world.maze.parSteps * 2 - world.depthSteps) * 2;
  const mapBonus = exploredPercent(world) >= 80 ? 250 : exploredPercent(world) >= 55 ? 120 : 0;
  world.lastClear = {
    depth: world.depthIndex + 1, name: world.depth.name,
    time: world.depthTime, steps: world.depthSteps, par: world.maze.parSteps,
    gems: world.depthGems, explored: exploredPercent(world),
    timeBonus, stepBonus, mapBonus, base: DEPTH_SCORE,
    total: DEPTH_SCORE + timeBonus + stepBonus + mapBonus,
  };
  world.score += world.lastClear.total;
  world.fx.ring(world.gate.x, world.gate.y, '#ffd24a');
  world.fx.burst(world.gate.x, world.gate.y, '#ffd24a', 60, 260, 1.1, 3.6);
  if (world.depthIndex >= DEPTHS.length - 1) {
    world.mode = MODE.VICTORY;
    world.audio?.victory();
  } else {
    world.mode = MODE.DEPTH_CLEAR;
    world.audio?.depthClear();
  }
}

export function nextDepth(world) {
  world.depthIndex++;
  world.flares += 1;
  world.chalk += 6;
  if (world.depthIndex % 3 === 2) world.hearts = Math.min(5, world.hearts + 1);
  startDepth(world, world.depthIndex);
  world.mode = MODE.PLAYING;
  say(world, `Depth ${world.depthIndex + 1} — ${world.depth.name}. ${objectiveText(world)}.`);
}

// One fixed step of play. `input` is {x, y, dash} from keyboard, mouse or
// touch; everything else (pickups, clock, wardens) resolves here.
export function updateWorld(world, dt, input) {
  world.clock += dt;
  world.fx?.update(dt);
  if (world.mode !== MODE.PLAYING) return;
  const p = world.player;
  world.depthTime += dt;
  world.totalTime += dt;
  world.timeLeft -= dt;
  world.flareLeft = Math.max(0, world.flareLeft - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.portalCooldown = Math.max(0, p.portalCooldown - dt);

  const wholeSecond = Math.ceil(world.timeLeft);
  if (world.timeLeft <= 10.5 && wholeSecond !== world.tickSecond && world.timeLeft > 0) {
    world.tickSecond = wholeSecond;
    world.audio?.tick();
  }
  if (world.timeLeft <= 0) {
    world.timeLeft = 45;
    loseHeart(world, 'The lantern guttered out — it relights, poorer.');
    if (world.mode !== MODE.PLAYING) return;
  }

  // Movement: keys win; otherwise follow a clicked path.
  let mx = input.x, my = input.y;
  const manual = Math.hypot(mx, my) > 0.01;
  if (manual) p.path = null;
  else if (p.path && p.path.length) {
    const target = p.path[0];
    const dx = target.x - p.x, dy = target.y - p.y;
    if (Math.hypot(dx, dy) < 7) p.path.shift();
    else { mx = dx; my = dy; }
    if (!p.path.length) p.path = null;
  }
  const moving = Math.hypot(mx, my) > 0.01;
  const dashing = moving && input.dash && p.stamina > 0.02;
  if (dashing) p.stamina = Math.max(0, p.stamina - DASH_DRAIN * dt);
  else p.stamina = Math.min(1, p.stamina + DASH_REGEN * dt);
  if (moving) {
    const len = Math.hypot(mx, my);
    const speed = dashing ? DASH_SPEED : PLAYER_SPEED;
    p.vx = (mx / len) * speed;
    p.vy = (my / len) * speed;
    if (Math.abs(mx) > 0.05) p.face = mx > 0 ? 1 : -1;
    const beforeX = p.x, beforeY = p.y;
    moveCircle(world.maze, p, p.vx * dt, p.vy * dt, PLAYER_RADIUS);
    const travelled = Math.hypot(p.x - beforeX, p.y - beforeY);
    p.walkPhase += travelled * 0.055;
    if (travelled < speed * dt * 0.25 && world.clock - (p.bumpAt || -9) > 0.4) {
      p.bumpAt = world.clock;
      world.audio?.bump();
      p.path = null;   // a clicked route that jams is abandoned, not fought
    }
    if (world.clock >= p.stepSoundAt && travelled > 0.4) {
      p.stepSoundAt = world.clock + (dashing ? 0.21 : 0.31);
      world.audio?.step(dashing);
      world.fx?.dust(p.x, p.y + 12, dashing ? 3 : 1);
    }
  } else { p.vx = 0; p.vy = 0; }

  // Steps are counted in tiles crossed — the run is timed AND counted.
  const tile = worldToTile(p.x, p.y);
  if (tile.tx !== p.tileX || tile.ty !== p.tileY) {
    p.tileX = tile.tx; p.tileY = tile.ty;
    world.depthSteps++;
    world.totalSteps++;
    inkExplored(world);
  }

  // Pickups.
  for (const gem of world.gems) {
    if (!gem.taken && dist2(p.x, p.y, gem.x, gem.y) < 26 * 26) {
      gem.taken = true;
      world.depthGems++; world.gemsTotal++;
      world.score += GEM_SCORE;
      world.timeLeft += GEM_SECONDS;
      world.fx.burst(gem.x, gem.y, '#7ae0ff', 16, 120, 0.6, 2.8);
      world.fx.say(gem.x, gem.y - 22, `+${GEM_SECONDS}s`, '#8fe3ff', 19);
      world.audio?.gem();
    }
  }
  for (const key of world.keys) {
    if (!key.taken && dist2(p.x, p.y, key.x, key.y) < 30 * 30) {
      key.taken = true;
      world.keysHeld++;
      world.score += KEY_SCORE;
      world.fx.burst(key.x, key.y, '#ffd24a', 30, 170, 0.9, 3.2);
      world.fx.say(key.x, key.y - 30, 'BRASS KEY!', '#ffd24a', 24);
      world.audio?.key();
      const need = world.depth.keys - world.keysHeld;
      say(world, need > 0 ? `Key taken. ${need} more hidden in the dark.` : 'Every key is yours — the golden gate will open!');
      if (need === 0) world.fx.ring(world.gate.x, world.gate.y, 'rgba(255,210,74,0.8)');
    }
  }

  // Portals fold the maze: step in one mouth, out the other.
  if (p.portalCooldown <= 0) {
    for (const portal of world.portals) {
      const nearA = dist2(p.x, p.y, portal.a.x, portal.a.y) < 24 * 24;
      const nearB = dist2(p.x, p.y, portal.b.x, portal.b.y) < 24 * 24;
      // A clicked route that merely passes a mouth on its way somewhere
      // else is not hijacked: the fold only takes you when your route
      // actually goes through it (or you walk in by hand).
      const destMouth = nearA ? portal.b : portal.a;
      const routeUsesPortal = !p.path || p.path.slice(0, 3)
        .some((s) => dist2(s.x, s.y, destMouth.x, destMouth.y) < 4);
      if ((nearA || nearB) && !routeUsesPortal) p.portalCooldown = 1.4;
      if ((nearA || nearB) && routeUsesPortal) {
        const dest = nearA ? portal.b : portal.a;
        world.fx.burst(p.x, p.y, portal.hue, 24, 150, 0.7, 3);
        p.x = dest.x; p.y = dest.y; p.portalCooldown = 1.2;
        // A clicked route survives the fold: drop the far-side waypoint
        // the pathfinder priced as one step, keep walking from there.
        if (p.path) {
          while (p.path.length && dist2(p.x, p.y, p.path[0].x, p.path[0].y) > 74 * 74) p.path.shift();
          if (!p.path.length) p.path = null;
        }
        world.fx.burst(p.x, p.y, portal.hue, 24, 150, 0.7, 3);
        world.fx.say(p.x, p.y - 30, 'WHOOSH', portal.hue, 18);
        world.audio?.portal();
        inkExplored(world);
        break;
      }
    }
  }

  // The golden gate.
  if (dist2(p.x, p.y, world.gate.x, world.gate.y) < 34 * 34) {
    if (world.keysHeld >= world.depth.keys) {
      if (!world.gate.open) { world.gate.open = true; world.audio?.gateOpen(); }
      clearDepth(world);
      return;
    }
    if (world.clock - world.gateWarnedAt > 2.4) {
      world.gateWarnedAt = world.clock;
      world.audio?.gateLocked();
      const need = world.depth.keys - world.keysHeld;
      world.fx.say(world.gate.x, world.gate.y - 40, `LOCKED — ${need} KEY${need > 1 ? 'S' : ''} TO GO`, '#ffb35c', 20);
      say(world, 'The gate is chained. Brass keys first.');
    }
  }

  updateWardens(world, dt, (warden) => {
    if (p.invuln > 0) return;
    p.invuln = 2.2;
    warden.stun = 2.6;
    const dx = p.x - warden.x, dy = p.y - warden.y;
    const len = Math.hypot(dx, dy) || 1;
    moveCircle(world.maze, p, (dx / len) * 54, (dy / len) * 54, PLAYER_RADIUS);
    world.fx.burst(p.x, p.y, '#ff7a7a', 26, 190, 0.8, 3.2);
    loseHeart(world, 'A warden raked your lantern arm!');
  });
}
