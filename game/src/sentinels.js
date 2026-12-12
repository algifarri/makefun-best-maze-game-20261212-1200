// SPDX-License-Identifier: MIT
// sentinels.js — the wardens: hooded things that drift the corridors on
// patrol, catch your lantern-smell within a few turns of corridor and
// hunt along the shortest path, and lose you again if you break away.
// A flare stuns them; a touch costs a heart and stuns them too, so one
// mistake is never a death spiral.

import { TILE, WARDEN_SPEED, WARDEN_CHASE, WARDEN_SIGHT } from './config.js';
import { findPath, scatterTiles, tileDistances } from './maze.js';
import { dist2 } from './random.js';

export function spawnWardens(maze, count, avoid) {
  return scatterTiles(maze, count, 18, 9, avoid).map((spot, i) => ({
    x: (spot.tx + 0.5) * TILE,
    y: (spot.ty + 0.5) * TILE,
    homeTx: spot.tx, homeTy: spot.ty,
    path: null, repathAt: 0, stun: 0, state: 'patrol',
    phase: i * 1.7, face: 1, hissedAt: -9,
  }));
}

function tileOf(x, y) {
  return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) };
}

// Walk a warden along its tile path at `speed`, centre to centre.
function followPath(warden, dt, speed) {
  if (!warden.path || !warden.path.length) return true;
  const target = warden.path[0];
  const tx = (target.tx + 0.5) * TILE, ty = (target.ty + 0.5) * TILE;
  const dx = tx - warden.x, dy = ty - warden.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) { warden.path.shift(); return warden.path.length === 0; }
  const step = Math.min(len, speed * dt);
  warden.x += (dx / len) * step;
  warden.y += (dy / len) * step;
  if (Math.abs(dx) > 2) warden.face = dx > 0 ? 1 : -1;
  return false;
}

export function updateWardens(world, dt, onCatch) {
  const { maze, player } = world;
  const playerTile = tileOf(player.x, player.y);
  // One distance field from the player serves every warden's nose.
  const smell = tileDistances(maze.tiles, maze.tw, maze.th, playerTile.tx, playerTile.ty);

  for (const warden of world.wardens) {
    warden.phase += dt * (warden.state === 'chase' ? 7 : 3.4);
    if (warden.stun > 0) {
      warden.stun -= dt;
      if (Math.random() < dt * 9) world.fx?.smoke(warden.x, warden.y - 8);
      continue;
    }
    const here = tileOf(warden.x, warden.y);
    const corridorDist = smell[here.ty * maze.tw + here.tx];
    const canSmell = corridorDist >= 0 && corridorDist <= WARDEN_SIGHT;

    if (canSmell && warden.state !== 'chase') {
      warden.state = 'chase';
      warden.repathAt = 0;
      if (world.clock - warden.hissedAt > 4) {
        warden.hissedAt = world.clock;
        world.audio?.hiss();
        world.fx?.say(warden.x, warden.y - 34, '!', '#ff9d7a', 26);
      }
    } else if (!canSmell && warden.state === 'chase' && corridorDist > WARDEN_SIGHT + 3) {
      warden.state = 'patrol';
      warden.path = null;
    }

    if (warden.state === 'chase') {
      if (world.clock >= warden.repathAt) {
        warden.repathAt = world.clock + 0.45;
        const path = findPath(maze, here.tx, here.ty, playerTile.tx, playerTile.ty);
        warden.path = path ? path.slice(1) : null;
      }
      // In the last stretch it leaves the tile centres and lunges.
      if (dist2(warden.x, warden.y, player.x, player.y) < 92 * 92) {
        const dx = player.x - warden.x, dy = player.y - warden.y;
        const len = Math.hypot(dx, dy) || 1;
        warden.x += (dx / len) * WARDEN_CHASE * dt;
        warden.y += (dy / len) * WARDEN_CHASE * dt;
        if (Math.abs(dx) > 2) warden.face = dx > 0 ? 1 : -1;
      } else {
        followPath(warden, dt, WARDEN_CHASE);
      }
    } else {
      // Patrol: pick a floor tile a few turns away and drift to it.
      if (!warden.path || !warden.path.length) {
        const spots = scatterTiles(maze, 6, 0, 2, []);
        const near = spots
          .filter((s) => Math.abs(s.tx - here.tx) + Math.abs(s.ty - here.ty) <= 16)
          .sort((a, b) => dist2(a.tx, a.ty, here.tx, here.ty) - dist2(b.tx, b.ty, here.tx, here.ty));
        const goal = near[near.length - 1] || spots[0];
        if (goal) {
          const path = findPath(maze, here.tx, here.ty, goal.tx, goal.ty);
          warden.path = path ? path.slice(1) : null;
        }
      }
      followPath(warden, dt, WARDEN_SPEED);
    }

    if (Math.random() < dt * 5) world.fx?.smoke(warden.x, warden.y + 6);
    if (dist2(warden.x, warden.y, player.x, player.y) < 30 * 30) onCatch(warden);
  }
}
