// SPDX-License-Identifier: MIT
// maze.js — carving the depths. A recursive-backtracker maze over cells,
// braided with a few loops so a wrong turn is a detour rather than a death
// sentence, then expanded to a tile grid the runner collides with. Also the
// breadth-first search every other system leans on: distances for placing
// keys at honest dead ends, paths for click-to-walk and for the wardens.

import { makeRng } from './random.js';

// Carve one depth. Returns the tile grid (1 = wall, 0 = floor) plus the
// cell graph facts placement needs: start, gate, dead ends, distances.
export function carveMaze(depth, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = depth;
  // walls[c] = [north, east, south, west] still standing
  const walls = new Array(cols * rows).fill(null).map(() => [true, true, true, true]);
  const seen = new Uint8Array(cols * rows);
  const stack = [0];
  seen[0] = 1;
  const DIRS = [[0, -1, 0], [1, 0, 1], [0, 1, 2], [-1, 0, 3]];
  while (stack.length) {
    const c = stack[stack.length - 1];
    const cx = c % cols, cy = (c / cols) | 0;
    const options = [];
    for (const [dx, dy, side] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!seen[ny * cols + nx]) options.push([nx, ny, side]);
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, side] = rng.pick(options);
    walls[c][side] = false;
    walls[ny * cols + nx][(side + 2) % 4] = false;
    seen[ny * cols + nx] = 1;
    stack.push(ny * cols + nx);
  }
  // Braid: knock through a share of remaining inner walls to make loops.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const c = y * cols + x;
    if (x + 1 < cols && walls[c][1] && rng.chance(depth.braid)) {
      walls[c][1] = false; walls[c + 1][3] = false;
    }
    if (y + 1 < rows && walls[c][2] && rng.chance(depth.braid)) {
      walls[c][2] = false; walls[c + cols][0] = false;
    }
  }
  // Expand cells to tiles: cell (x,y) lives at tile (2x+1, 2y+1).
  const tw = cols * 2 + 1, th = rows * 2 + 1;
  const tiles = new Uint8Array(tw * th).fill(1);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const c = y * cols + x, tx = x * 2 + 1, ty = y * 2 + 1;
    tiles[ty * tw + tx] = 0;
    if (!walls[c][1]) tiles[ty * tw + tx + 1] = 0;
    if (!walls[c][2]) tiles[(ty + 1) * tw + tx] = 0;
  }
  const start = { tx: 1, ty: 1 };
  const fromStart = tileDistances(tiles, tw, th, start.tx, start.ty);
  // The gate stands in the farthest reachable cell from the start.
  let gate = { tx: tw - 2, ty: th - 2 }, best = -1;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const tx = x * 2 + 1, ty = y * 2 + 1, d = fromStart[ty * tw + tx];
    if (d > best) { best = d; gate = { tx, ty }; }
  }
  const deadEnds = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const tx = x * 2 + 1, ty = y * 2 + 1;
    if ((tx === start.tx && ty === start.ty) || (tx === gate.tx && ty === gate.ty)) continue;
    if (openNeighbours(tiles, tw, th, tx, ty) === 1) {
      deadEnds.push({ tx, ty, dist: fromStart[ty * tw + tx] });
    }
  }
  deadEnds.sort((a, b) => b.dist - a.dist);
  return { tiles, tw, th, cols, rows, start, gate, deadEnds, fromStart, parSteps: best, rng };
}

export function openNeighbours(tiles, tw, th, tx, ty) {
  let n = 0;
  if (tx > 0 && !tiles[ty * tw + tx - 1]) n++;
  if (tx < tw - 1 && !tiles[ty * tw + tx + 1]) n++;
  if (ty > 0 && !tiles[(ty - 1) * tw + tx]) n++;
  if (ty < th - 1 && !tiles[(ty + 1) * tw + tx]) n++;
  return n;
}

// Breadth-first distances over floor tiles from one tile; -1 = unreachable.
export function tileDistances(tiles, tw, th, sx, sy) {
  const dist = new Int32Array(tw * th).fill(-1);
  const queue = [sy * tw + sx];
  dist[sy * tw + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head], cx = c % tw, cy = (c / tw) | 0, d = dist[c] + 1;
    if (cx > 0 && !tiles[c - 1] && dist[c - 1] < 0) { dist[c - 1] = d; queue.push(c - 1); }
    if (cx < tw - 1 && !tiles[c + 1] && dist[c + 1] < 0) { dist[c + 1] = d; queue.push(c + 1); }
    if (cy > 0 && !tiles[c - tw] && dist[c - tw] < 0) { dist[c - tw] = d; queue.push(c - tw); }
    if (cy < th - 1 && !tiles[c + tw] && dist[c + tw] < 0) { dist[c + tw] = d; queue.push(c + tw); }
  }
  return dist;
}

// Shortest tile path from A to B (inclusive), or null. Portals count as a
// step between their two mouths when supplied.
export function findPath(maze, sx, sy, gx, gy, portals = []) {
  const { tiles, tw, th } = maze;
  if (tiles[gy * tw + gx]) return null;
  const prev = new Int32Array(tw * th).fill(-2);
  const queue = [sy * tw + sx];
  prev[sy * tw + sx] = -1;
  const portalTo = new Map();
  for (const p of portals) {
    portalTo.set(p.ay * tw + p.ax, p.by * tw + p.bx);
    portalTo.set(p.by * tw + p.bx, p.ay * tw + p.ax);
  }
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    if (c === gy * tw + gx) break;
    const cx = c % tw, cy = (c / tw) | 0;
    const step = (n) => { if (prev[n] === -2 && !tiles[n]) { prev[n] = c; queue.push(n); } };
    if (cx > 0) step(c - 1);
    if (cx < tw - 1) step(c + 1);
    if (cy > 0) step(c - tw);
    if (cy < th - 1) step(c + tw);
    if (portalTo.has(c)) step(portalTo.get(c));
  }
  const goal = gy * tw + gx;
  if (prev[goal] === -2) return null;
  const path = [];
  for (let c = goal; c !== -1; c = prev[c]) path.push({ tx: c % tw, ty: (c / tw) | 0 });
  return path.reverse();
}

// Is a world point inside a wall tile? Used by collision and line checks.
export function isWallTile(maze, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= maze.tw || ty >= maze.th) return true;
  return maze.tiles[ty * maze.tw + tx] === 1;
}

// A spread of floor tiles at least `spread` apart, far from the start —
// where gems, torches and wardens are seeded so no two share a corner.
export function scatterTiles(maze, count, minDistFromStart, spread, avoid) {
  const { tiles, tw, th, fromStart, rng } = maze;
  const candidates = [];
  for (let ty = 1; ty < th - 1; ty += 1) for (let tx = 1; tx < tw - 1; tx += 1) {
    if (tiles[ty * tw + tx]) continue;
    if (fromStart[ty * tw + tx] < minDistFromStart) continue;
    if (avoid.some((a) => a.tx === tx && a.ty === ty)) continue;
    candidates.push({ tx, ty });
  }
  rng.shuffle(candidates);
  const chosen = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (chosen.every((o) => Math.abs(o.tx - c.tx) + Math.abs(o.ty - c.ty) >= spread)) chosen.push(c);
  }
  return chosen;
}
