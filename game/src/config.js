// SPDX-License-Identifier: MIT
// config.js — every tuning number for Lanterndeep in one place: the stage,
// the eight depths (size, keys, wardens, clock, palette), the runner, the
// lantern, and the tools that change a route (dash, flare, chalk).

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const PLAY_W = 896;          // the maze viewport; the rest is the sidebar
export const SIDE_X = PLAY_W;       // sidebar starts here
export const TILE = 46;             // one maze tile in world pixels

export const PLAYER_RADIUS = 13;
export const PLAYER_SPEED = 196;    // px/s, a brisk walk
export const DASH_SPEED = 330;
export const DASH_DRAIN = 0.85;     // stamina per second while dashing
export const DASH_REGEN = 0.32;
export const WARDEN_SPEED = 118;    // patrol drift
export const WARDEN_CHASE = 158;    // slower than a dash, faster than dawdling
export const WARDEN_SIGHT = 7;      // tiles of corridor it can smell you through

export const LANTERN_RADIUS = 265;  // px of clear light around the runner
export const TORCH_RADIUS = 120;
export const FLARE_RADIUS = 430;
export const FLARE_TIME = 2.6;      // seconds a flare holds the dark back
export const EXPLORE_RADIUS = 3.4;  // tiles that ink themselves onto the map

export const START_HEARTS = 3;
export const START_FLARES = 2;
export const START_CHALK = 14;
export const GEM_SCORE = 40;
export const GEM_SECONDS = 4;       // a gem feeds the lantern clock
export const KEY_SCORE = 150;
export const DEPTH_SCORE = 400;

// The eight depths under the hill. Each is harder for a reason: the maze
// grows, another key hides deeper, wardens wake, portals fold the route,
// and the clock tightens against the par step count.
export const DEPTHS = [
  { name: 'The Moss Steps',   cols: 13, rows: 9,  keys: 1, wardens: 0, gems: 8,  torches: 5, portals: 0, seconds: 150, braid: 0.10,
    wall: '#2e5d50', wallTop: '#4c8a72', floor: '#16241f', floorAlt: '#1a2b24', accent: '#ffd97a', fog: '4,16,12' },
  { name: 'Cinder Gallery',   cols: 15, rows: 10, keys: 1, wardens: 1, gems: 10, torches: 5, portals: 0, seconds: 165, braid: 0.12,
    wall: '#6b4034', wallTop: '#9a5f47', floor: '#241612', floorAlt: '#2b1a15', accent: '#ffb35c', fog: '18,8,5' },
  { name: 'The Drowned Vault', cols: 17, rows: 11, keys: 2, wardens: 1, gems: 12, torches: 6, portals: 1, seconds: 190, braid: 0.12,
    wall: '#2c4d73', wallTop: '#47749f', floor: '#101c2b', floorAlt: '#142336', accent: '#8fe3ff', fog: '4,10,20' },
  { name: 'Amber Hollow',     cols: 19, rows: 12, keys: 2, wardens: 2, gems: 13, torches: 6, portals: 1, seconds: 205, braid: 0.14,
    wall: '#6e5526', wallTop: '#9c7c3a', floor: '#241b0e', floorAlt: '#2b2112', accent: '#ffe08a', fog: '18,12,3' },
  { name: 'The Violet Deep',  cols: 21, rows: 13, keys: 2, wardens: 3, gems: 15, torches: 7, portals: 1, seconds: 225, braid: 0.14,
    wall: '#4a3573', wallTop: '#6c519c', floor: '#181129', floorAlt: '#1e1533', accent: '#d9a7ff', fog: '10,5,22' },
  { name: 'Frostbite Run',    cols: 23, rows: 14, keys: 3, wardens: 3, gems: 16, torches: 7, portals: 2, seconds: 245, braid: 0.16,
    wall: '#3d6474', wallTop: '#5f8fa3', floor: '#12222a', floorAlt: '#162a34', accent: '#bdf3ff', fog: '5,14,20' },
  { name: 'The Ember Choir',  cols: 25, rows: 15, keys: 3, wardens: 4, gems: 18, torches: 8, portals: 2, seconds: 265, braid: 0.16,
    wall: '#74323c', wallTop: '#a04a52', floor: '#260f14', floorAlt: '#2e131a', accent: '#ff9d7a', fog: '20,5,8' },
  { name: 'Heart of the Hill', cols: 27, rows: 16, keys: 3, wardens: 5, gems: 20, torches: 9, portals: 2, seconds: 290, braid: 0.18,
    wall: '#54486e', wallTop: '#7d6ea3', floor: '#16121f', floorAlt: '#1c1729', accent: '#ffd97a', fog: '8,6,16' },
];

export const GOLD = '#ffd24a';
export const INK = '#eef3ff';
export const DIM = '#9fb2d8';
export const PANEL = 'rgba(10,15,28,0.88)';
export const PANEL_LINE = 'rgba(140,170,230,0.35)';

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function formatElapsed(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
