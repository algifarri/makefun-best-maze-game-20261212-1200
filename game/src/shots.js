// SPDX-License-Identifier: MIT
// shots.js — staged scenes for the entry screenshots, built by actually
// playing the real rules: the runner is walked along true shortest paths
// so the map inks in exactly as it would mid-run, keys and gems are
// collected for real, and a warden is left mid-hunt. Nothing is faked
// that the game itself could not produce.

import { MODE, startDepth, startRun, inkExplored, tileCenter, say } from './world.js';
import { findPath } from './maze.js';

// Walk the runner tile by tile along a path, inking the map as she goes.
function walkAlong(world, path) {
  for (const step of path) {
    const c = tileCenter(step.tx, step.ty);
    world.player.x = c.x;
    world.player.y = c.y;
    inkExplored(world);
  }
}

function pathTo(world, tx, ty) {
  const from = { tx: Math.floor(world.player.x / 46), ty: Math.floor(world.player.y / 46) };
  return findPath(world.maze, from.tx, from.ty, tx, ty, world.portals) || [];
}

function dropChalkTrail(world, path, every = 7) {
  path.forEach((step, i) => {
    if (i % every !== 3) return;
    const next = path[Math.min(path.length - 1, i + 1)];
    world.chalkMarks.push({
      tx: step.tx, ty: step.ty, ...tileCenter(step.tx, step.ty),
      angle: Math.atan2(next.ty - step.ty, next.tx - step.tx),
    });
  });
  world.chalk = Math.max(0, world.chalk - world.chalkMarks.length);
}

function takeNearbyGems(world, count) {
  let taken = 0;
  for (const gem of world.gems) {
    if (taken >= count) break;
    if (world.explored[gem.ty * world.maze.tw + gem.tx]) {
      gem.taken = true; taken++;
    }
  }
  world.depthGems = taken;
  world.gemsTotal += taken;
}

function stageWarden(world, path, back, state = 'chase') {
  if (!world.wardens.length || path.length < back + 2) return;
  const spot = path[path.length - 1 - back];
  const warden = world.wardens[0];
  const c = tileCenter(spot.tx, spot.ty);
  warden.x = c.x; warden.y = c.y;
  warden.state = state;
  warden.stun = 0;
  warden.face = 1;
}

// The cover: Depth 3, one key in hand, flare burning, the chained golden
// gate in frame, a warden closing in, the map more than half inked.
function shotCover(world) {
  startRun(world);
  world.depthIndex = 2;
  startDepth(world, 2);
  const keyPath = pathTo(world, world.keys[0].tx, world.keys[0].ty);
  walkAlong(world, keyPath);
  world.keys[0].taken = true;
  world.keysHeld = 1;
  dropChalkTrail(world, keyPath, 8);
  const gatePath = pathTo(world, world.gate.tx, world.gate.ty);
  const approach = gatePath.slice(0, Math.max(2, gatePath.length - 5));
  walkAlong(world, approach);
  // End the approach a few tiles above the gate so the chained door, the
  // second key and the runner all share the frame.
  let perch = null;
  for (let dy = 4; dy >= 3 && !perch; dy--) {
    for (let dx = 0; dx <= 3 && !perch; dx++) {
      for (const sx of [world.gate.tx + dx, world.gate.tx - dx]) {
        const sy = world.gate.ty - dy;
        if (sx > 0 && sy > 0 && !world.maze.tiles[sy * world.maze.tw + sx]) {
          perch = { tx: sx, ty: sy };
          break;
        }
      }
    }
  }
  if (perch) walkAlong(world, pathTo(world, perch.tx, perch.ty));
  takeNearbyGems(world, 5);
  stageWarden(world, gatePath, 9);
  if (world.wardens.length && perch) {
    const spot = { tx: perch.tx - 2, ty: perch.ty - 1 };
    if (!world.maze.tiles[spot.ty * world.maze.tw + spot.tx]) {
      const c = tileCenter(spot.tx, spot.ty);
      world.wardens[0].x = c.x; world.wardens[0].y = c.y;
      world.wardens[0].state = 'chase';
    }
  }
  world.flareLeft = 2.2;
  world.fx.flash = 0.25;
  world.timeLeft = 84;
  world.depthTime = 106;
  world.depthSteps = 148;
  world.score = 1240;
  world.hearts = 3;
  world.mode = MODE.PLAYING;
  say(world, 'One key down — the gate is chained, one more to find!', 30);
}

// Early Depth 1: the first corridors inked, objective clear, clock kind.
function shotPlay(world) {
  startRun(world);
  const keyPath = pathTo(world, world.keys[0].tx, world.keys[0].ty);
  const part = keyPath.slice(0, Math.floor(keyPath.length * 0.45));
  walkAlong(world, part);
  dropChalkTrail(world, part, 9);
  takeNearbyGems(world, 2);
  world.timeLeft = 121;
  world.depthTime = 29;
  world.depthSteps = 47;
  world.score = 160;
  world.mode = MODE.PLAYING;
  say(world, 'Find the brass key. The gate is marked in gold.', 30);
}

// The Violet Deep: three wardens, portals, chalk everywhere, clock tight.
function shotDeep(world) {
  startRun(world);
  world.depthIndex = 4;
  startDepth(world, 4);
  const keyPath = pathTo(world, world.keys[0].tx, world.keys[0].ty);
  walkAlong(world, keyPath);
  world.keys[0].taken = true;
  world.keysHeld = 1;
  dropChalkTrail(world, keyPath, 6);
  const gatePath = pathTo(world, world.gate.tx, world.gate.ty);
  const approach = gatePath.slice(0, Math.floor(gatePath.length * 0.45));
  walkAlong(world, approach);
  // Perch above the chained gate, wardens closing from the corridor.
  let perch = null;
  for (let dy = 4; dy >= 3 && !perch; dy--) {
    for (let dx = 0; dx <= 3 && !perch; dx++) {
      for (const sx of [world.gate.tx + dx, world.gate.tx - dx]) {
        const sy = world.gate.ty - dy;
        if (sx > 0 && sy > 0 && !world.maze.tiles[sy * world.maze.tw + sx]) {
          perch = { tx: sx, ty: sy };
          break;
        }
      }
    }
  }
  if (perch) walkAlong(world, pathTo(world, perch.tx, perch.ty));
  takeNearbyGems(world, 7);
  stageWarden(world, approach, 6);
  if (world.wardens.length && perch) {
    const spot = { tx: perch.tx - 3, ty: perch.ty };
    if (!world.maze.tiles[spot.ty * world.maze.tw + spot.tx]) {
      const c = tileCenter(spot.tx, spot.ty);
      world.wardens[0].x = c.x; world.wardens[0].y = c.y;
      world.wardens[0].state = 'chase';
    }
  }
  world.chalk = 5;
  if (world.wardens[1] && approach.length > 14) {
    const spot = approach[approach.length - 13];
    const c = tileCenter(spot.tx, spot.ty);
    world.wardens[1].x = c.x; world.wardens[1].y = c.y;
    world.wardens[1].state = 'patrol';
  }
  world.timeLeft = 63;
  world.depthTime = 162;
  world.depthSteps = 214;
  world.score = 2875;
  world.hearts = 2;
  world.flares = 1;
  world.mode = MODE.PLAYING;
  say(world, 'A warden has your scent — dash, or burn a flare!', 30);
}

export function setupShot(world, name) {
  if (name === 'cover') shotCover(world);
  else if (name === 'play') shotPlay(world);
  else if (name === 'deep') shotDeep(world);
  else if (name === 'title') {
    startDepth(world, 0);
    world.mode = MODE.TITLE;
  } else {
    return false;
  }
  return true;
}
