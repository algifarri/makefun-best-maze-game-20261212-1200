// SPDX-License-Identifier: MIT
// hud.js — everything around the maze: the clock and step counter that
// judge the run, the parchment map inking itself in tile by tile, the
// objective, hearts, keys, flares and chalk in the sidebar, and the
// title, pause, depth-clear, game-over and victory cards.

import {
  VIEW_W, VIEW_H, PLAY_W, SIDE_X, DEPTHS, GOLD, INK, DIM, PANEL, PANEL_LINE,
  formatClock, formatElapsed,
} from './config.js';
import { MODE, objectiveText, exploredPercent } from './world.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

// Buttons the mouse can press, by mode. main.js hit-tests clicks against
// this same list, so what is drawn is exactly what is clickable.
export function layoutButtons(world) {
  const cx = PLAY_W / 2;
  if (world.mode === MODE.TITLE) {
    return [{ id: 'start', x: cx - 150, y: 512, w: 300, h: 62, label: '▶  LIGHT THE LANTERN' }];
  }
  if (world.mode === MODE.DEPTH_CLEAR) {
    return [{ id: 'next', x: cx - 150, y: 548, w: 300, h: 58, label: '▼  DOWN TO THE NEXT DEPTH' }];
  }
  if (world.mode === MODE.GAME_OVER || world.mode === MODE.VICTORY) {
    return [{ id: 'again', x: cx - 150, y: 548, w: 300, h: 58, label: '↻  RUN IT AGAIN' }];
  }
  if (world.mode === MODE.PAUSED) {
    return [
      { id: 'resume', x: cx - 140, y: 400, w: 280, h: 54, label: '▶  KEEP RUNNING' },
      { id: 'restart', x: cx - 140, y: 468, w: 280, h: 54, label: '↻  RESTART THE RUN' },
    ];
  }
  return [];
}

export const TOUCH_BUTTONS = [
  { id: 'flare', x: PLAY_W - 74, y: VIEW_H - 74, r: 44, label: 'FLARE' },
  { id: 'chalk', x: PLAY_W - 176, y: VIEW_H - 58, r: 36, label: 'CHALK' },
];

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, weight = 800, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, world, input) {
  drawSidebar(ctx, world);
  if (world.mode !== MODE.TITLE) drawTopChips(ctx, world);
  if (world.mode === MODE.PLAYING && world.clock < world.messageUntil) drawToast(ctx, world);
  if (input && input.touchMode && world.mode === MODE.PLAYING) drawTouch(ctx, world, input);
  drawScreen(ctx, world, input);
}

function drawTopChips(ctx, world) {
  const low = world.timeLeft <= 15 && world.mode === MODE.PLAYING;
  const pulse = low ? 0.65 + Math.sin(world.clock * 8) * 0.35 : 1;
  const chips = [
    { label: '⏳ TIME LEFT', value: formatClock(world.timeLeft), color: low ? `rgba(255,96,80,${pulse})` : INK, w: 168 },
    { label: '👣 STEPS', value: String(world.depthSteps), color: INK, w: 128 },
    { label: '⭐ SCORE', value: world.score.toLocaleString('en-US'), color: GOLD, w: 156 },
    { label: `DEPTH ${world.depthIndex + 1} / ${DEPTHS.length}`, value: world.depth.name, color: world.depth.accent, w: 238 },
  ];
  let x = 16;
  for (const chip of chips) {
    panel(ctx, x, 14, chip.w, 58, 12);
    text(ctx, chip.label, x + 14, 32, 12.5, DIM, 800);
    text(ctx, chip.value, x + 14, 56, chip.w > 200 ? 19 : 24, chip.color, 800);
    x += chip.w + 10;
  }
  // Stamina: the dash meter, thin under the chips.
  panel(ctx, 16, 80, 168, 14, 7);
  ctx.fillStyle = world.player.stamina > 0.25 ? '#54d8a8' : '#ffb35c';
  ctx.beginPath();
  ctx.roundRect(19, 83, 162 * world.player.stamina, 8, 4);
  ctx.fill();
  text(ctx, 'DASH', 196, 88, 11.5, DIM, 800);
}

function drawToast(ctx, world) {
  ctx.font = `700 19px ${FONT}`;
  const w = Math.min(PLAY_W - 60, ctx.measureText(world.message).width + 44);
  const x = (PLAY_W - w) / 2, y = 106;
  panel(ctx, x, y, w, 42, 21);
  text(ctx, world.message, PLAY_W / 2, y + 22, 19, '#ffe9a8', 700, 'center');
}

// The sidebar: objective, the filling map, pockets, and the legend.
function drawSidebar(ctx, world) {
  const x = SIDE_X;
  const grad = ctx.createLinearGradient(x, 0, VIEW_W, 0);
  grad.addColorStop(0, '#0d1526');
  grad.addColorStop(1, '#0a101e');
  ctx.fillStyle = grad;
  ctx.fillRect(x, 0, VIEW_W - x, VIEW_H);
  ctx.fillStyle = 'rgba(255,210,74,0.55)';
  ctx.fillRect(x, 0, 3, VIEW_H);

  text(ctx, '🏮 LANTERNDEEP', x + 22, 36, 25, GOLD, 800);
  text(ctx, `Depth ${world.depthIndex + 1} — ${world.depth.name}`, x + 22, 64, 16.5, DIM, 700);

  // Objective banner.
  panel(ctx, x + 18, 82, 348, 52, 12);
  const need = world.depth.keys - world.keysHeld;
  text(ctx, need > 0 ? '🗝' : '🏁', x + 44, 109, 24, GOLD, 800, 'center');
  text(ctx, objectiveText(world), x + 68, 109, 20.5, need > 0 ? INK : GOLD, 800);

  drawMinimap(ctx, world, x + 18, 148, 348, 292);
  drawPockets(ctx, world, x + 18, 462);
  drawLegend(ctx, world, x + 18, 592);
}

// Parchment that inks in as you walk: explored corridors appear, the rest
// stays blank. The gate is always marked in gold; keys, gems, chalk and
// wardens show once your lantern has actually seen their tile.
export function drawMinimap(ctx, world, x, y, w, h) {
  const { maze } = world;
  panel(ctx, x, y, w, h, 14);
  text(ctx, '🗺  MAP — FILLS AS YOU EXPLORE', x + 16, y + 22, 14.5, DIM, 800);
  text(ctx, exploredPercent(world) + '%', x + w - 16, y + 22, 17, GOLD, 800, 'right');
  const mapX = x + 14, mapY = y + 40, mapW = w - 28, mapH = h - 56;
  ctx.fillStyle = '#131a2c';
  ctx.beginPath(); ctx.roundRect(mapX, mapY, mapW, mapH, 8); ctx.fill();
  const scale = Math.min(mapW / maze.tw, mapH / maze.th);
  const ox = mapX + (mapW - maze.tw * scale) / 2;
  const oy = mapY + (mapH - maze.th * scale) / 2;
  for (let ty = 0; ty < maze.th; ty++) {
    for (let tx = 0; tx < maze.tw; tx++) {
      const i = ty * maze.tw + tx;
      if (!world.explored[i]) continue;
      ctx.fillStyle = maze.tiles[i] ? '#46557c' : '#e8dcc0';
      ctx.fillRect(ox + tx * scale, oy + ty * scale, Math.ceil(scale), Math.ceil(scale));
    }
  }
  const dot = (tx, ty, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * scale, oy + (ty + 0.5) * scale, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const gem of world.gems) {
    if (!gem.taken && world.explored[gem.ty * maze.tw + gem.tx]) dot(gem.tx, gem.ty, '#54c8f0', 2.6);
  }
  for (const mark of world.chalkMarks) dot(mark.tx, mark.ty, '#ffffff', 3);
  for (const portal of world.portals) {
    if (world.explored[portal.ay * maze.tw + portal.ax]) dot(portal.ax, portal.ay, portal.hue, 3.6);
    if (world.explored[portal.by * maze.tw + portal.bx]) dot(portal.bx, portal.by, portal.hue, 3.6);
  }
  for (const key of world.keys) {
    if (!key.taken && world.explored[key.ty * maze.tw + key.tx]) {
      dot(key.tx, key.ty, GOLD, 4.6);
      ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ox + (key.tx + 0.5) * scale, oy + (key.ty + 0.5) * scale, 4.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const warden of world.wardens) {
    const tx = Math.floor(warden.x / 46), ty = Math.floor(warden.y / 46);
    if (world.explored[ty * maze.tw + tx]) dot(tx, ty, warden.state === 'chase' ? '#ff5340' : '#b48cff', 3.8);
  }
  // The gate: always marked, pulsing gold, labelled.
  const gx = ox + (maze.gate.tx + 0.5) * scale, gy = oy + (maze.gate.ty + 0.5) * scale;
  const pulse = 5.4 + Math.sin(world.clock * 4) * 1.5;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = GOLD;
  ctx.shadowColor = GOLD; ctx.shadowBlur = 10;
  ctx.fillRect(-pulse / 1.4, -pulse / 1.4, pulse * 1.42, pulse * 1.42);
  ctx.restore();
  text(ctx, 'EXIT', gx, gy - 13, 11.5, GOLD, 800, 'center');
  // You, blinking teal.
  const px = ox + (world.player.x / 46) * scale, py = oy + (world.player.y / 46) * scale;
  ctx.fillStyle = '#2ee6c8';
  ctx.strokeStyle = '#06352e'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(px, py, 4.6 + Math.sin(world.clock * 5) * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function drawPockets(ctx, world, x, y) {
  panel(ctx, x, y, 348, 118, 14);
  // Hearts.
  text(ctx, 'HEARTS', x + 16, y + 24, 13, DIM, 800);
  for (let i = 0; i < Math.max(3, world.hearts); i++) {
    text(ctx, i < world.hearts ? '❤️' : '🖤', x + 96 + i * 30, y + 25, 21, INK, 800, 'center');
  }
  // Keys held against keys needed.
  text(ctx, 'KEYS', x + 196, y + 24, 13, DIM, 800);
  for (let i = 0; i < world.depth.keys; i++) {
    ctx.globalAlpha = i < world.keysHeld ? 1 : 0.28;
    text(ctx, '🗝', x + 252 + i * 32, y + 25, 22, GOLD, 800, 'center');
    ctx.globalAlpha = 1;
  }
  const rows = [
    ['✨ Flares  [Space]', String(world.flares), 'stuns wardens'],
    ['✏️ Chalk  [C]', String(world.chalk), 'marks junctions'],
    ['💎 Gems', `${world.depthGems} / ${world.gems.length}`, 'each +4s clock'],
  ];
  rows.forEach(([label, value, note], i) => {
    const ry = y + 56 + i * 24;
    text(ctx, label, x + 16, ry, 16, INK, 700);
    text(ctx, value, x + 168, ry, 17, GOLD, 800, 'center');
    text(ctx, note, x + 196, ry, 13.5, DIM, 600);
  });
}

function drawLegend(ctx, world, x, y) {
  text(ctx, 'WASD / arrows run · Shift dash', x + 4, y + 6, 14.5, DIM, 600);
  text(ctx, 'Click a corridor to walk · Space flare', x + 4, y + 28, 14.5, DIM, 600);
  text(ctx, 'C chalk · P pause · M mute · H help', x + 4, y + 50, 14.5, DIM, 600);
  text(ctx, 'Wrong turns cost time. Gems buy seconds.', x + 4, y + 72, 14.5, '#c8b98a', 700);
  // Depth progress dots.
  for (let i = 0; i < DEPTHS.length; i++) {
    const dx = x + 14 + i * 28, dy = y + 100;
    ctx.fillStyle = i < world.depthIndex ? GOLD : i === world.depthIndex ? '#2ee6c8' : '#2c3a5c';
    ctx.beginPath(); ctx.arc(dx, dy, i === world.depthIndex ? 8 : 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), dx, dy + 1, 11, '#0a101e', 800, 'center');
  }
  text(ctx, 'to the Heart', x + 292, y + 101, 13, DIM, 600, 'center');
}

function drawTouch(ctx, world, input) {
  if (input.stick) {
    ctx.strokeStyle = 'rgba(238,243,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(input.stick.ox, input.stick.oy, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(238,243,255,0.75)';
    ctx.beginPath();
    ctx.arc(input.stick.ox + Math.max(-44, Math.min(44, input.stick.dx)),
      input.stick.oy + Math.max(-44, Math.min(44, input.stick.dy)), 22, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const btn of TOUCH_BUTTONS) {
    ctx.fillStyle = 'rgba(13,21,38,0.82)';
    ctx.beginPath(); ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PANEL_LINE; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2); ctx.stroke();
    text(ctx, btn.label, btn.x, btn.y, 14, GOLD, 800, 'center');
  }
}

function drawButtons(ctx, world, input) {
  for (const btn of layoutButtons(world)) {
    const hover = input && input.mouse.x >= btn.x && input.mouse.x <= btn.x + btn.w &&
      input.mouse.y >= btn.y && input.mouse.y <= btn.y + btn.h;
    const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    grad.addColorStop(0, hover ? '#ffe98a' : '#ffd24a');
    grad.addColorStop(1, hover ? '#ffb52e' : '#e89a1e');
    ctx.fillStyle = grad;
    ctx.shadowColor = 'rgba(255,180,46,0.55)';
    ctx.shadowBlur = hover ? 26 : 14;
    ctx.beginPath(); ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 16); ctx.fill();
    ctx.shadowBlur = 0;
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 21, '#3a2703', 800, 'center');
  }
}

function dimPlay(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(4,7,14,${alpha})`;
  ctx.fillRect(0, 0, PLAY_W, VIEW_H);
}

function drawScreen(ctx, world, input) {
  if (world.showHelp && world.mode === MODE.PLAYING) return drawHelp(ctx, world);
  switch (world.mode) {
    case MODE.TITLE: return drawTitle(ctx, world, input);
    case MODE.PAUSED: return drawPaused(ctx, world, input);
    case MODE.DEPTH_CLEAR: return drawDepthClear(ctx, world, input);
    case MODE.GAME_OVER: return drawEnd(ctx, world, input, false);
    case MODE.VICTORY: return drawEnd(ctx, world, input, true);
    default: return undefined;
  }
}

function drawTitle(ctx, world, input) {
  dimPlay(ctx, 0.42);
  const cx = PLAY_W / 2;
  // Lantern halo behind the title.
  const halo = ctx.createRadialGradient(cx, 208, 10, cx, 208, 340);
  halo.addColorStop(0, 'rgba(255,200,90,0.34)');
  halo.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, PLAY_W, 560);
  text(ctx, '🏮', cx, 118, 64, GOLD, 800, 'center');
  ctx.font = `800 84px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(5,8,16,0.9)';
  ctx.strokeText('LANTERNDEEP', cx, 208);
  const grad = ctx.createLinearGradient(0, 168, 0, 252);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.55, '#ffd24a');
  grad.addColorStop(1, '#e8862e');
  ctx.fillStyle = grad;
  ctx.fillText('LANTERNDEEP', cx, 208);
  text(ctx, 'a maze of eight depths under the hill', cx, 268, 24, INK, 700, 'center');
  text(ctx, 'Carry the lantern down. Find the brass keys at the dead ends,', cx, 316, 19.5, '#d7e2f8', 600, 'center');
  text(ctx, 'ink the map as you go, dodge the wardens, and reach the golden', cx, 344, 19.5, '#d7e2f8', 600, 'center');
  text(ctx, 'gate before the light — and the clock — run out.', cx, 372, 19.5, '#d7e2f8', 600, 'center');

  const cards = [
    ['🗝', 'KEYS', 'hidden at dead ends'],
    ['🗺', 'MAP', 'fills as you explore'],
    ['⏳', 'CLOCK', 'wrong turns cost time'],
    ['👁', 'WARDENS', 'flare them, or run'],
  ];
  cards.forEach(([icon, label, note], i) => {
    const x = cx - 336 + i * 172;
    panel(ctx, x, 404, 158, 86, 14);
    text(ctx, icon, x + 79, 430, 30, GOLD, 800, 'center');
    text(ctx, label, x + 79, 458, 16.5, INK, 800, 'center');
    text(ctx, note, x + 79, 478, 13, DIM, 600, 'center');
  });
  drawButtons(ctx, world, input);
  text(ctx, 'WASD / arrows run · Shift dash · Space flare · C chalk · click to walk · P pause',
    cx, 612, 16.5, DIM, 600, 'center');
  text(ctx, 'Every depth is seeded: the same maze, the same par, for every runner.',
    cx, 642, 15, '#7e90b8', 600, 'center');
}

function drawPaused(ctx, world, input) {
  dimPlay(ctx, 0.62);
  const cx = PLAY_W / 2;
  panel(ctx, cx - 250, 210, 500, 360, 20);
  text(ctx, '⏸  PAUSED', cx, 272, 44, INK, 800, 'center');
  text(ctx, 'The lantern waits. The wardens wait less patiently.', cx, 322, 17.5, DIM, 600, 'center');
  text(ctx, `Depth ${world.depthIndex + 1} · ${formatClock(world.timeLeft)} left · ${world.depthSteps} steps · score ${world.score.toLocaleString('en-US')}`,
    cx, 356, 17, GOLD, 700, 'center');
  drawButtons(ctx, world, input);
}

function statRows(ctx, rows, cx, y) {
  rows.forEach(([label, value], i) => {
    const ry = y + i * 34;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(140,170,230,0.08)';
      ctx.beginPath(); ctx.roundRect(cx - 230, ry - 15, 460, 30, 8); ctx.fill();
    }
    text(ctx, label, cx - 210, ry, 18, DIM, 700);
    text(ctx, value, cx + 210, ry, 19, INK, 800, 'right');
  });
}

function drawDepthClear(ctx, world, input) {
  dimPlay(ctx, 0.5);
  const cx = PLAY_W / 2;
  const c = world.lastClear;
  panel(ctx, cx - 280, 92, 560, 438, 22);
  text(ctx, '🏁  GATE OPEN!', cx, 142, 46, GOLD, 800, 'center');
  text(ctx, `Depth ${c.depth} — ${c.name} — cleared`, cx, 186, 20, INK, 700, 'center');
  statRows(ctx, [
    ['⏳ Time on this depth', formatElapsed(c.time)],
    ['👣 Steps (par ' + c.par + ')', String(c.steps)],
    ['🗺 Map inked', c.explored + '%'],
    ['💎 Gems gathered', String(c.gems)],
    ['Depth bonus', '+' + c.base],
    ['Time & route bonus', '+' + (c.timeBonus + c.stepBonus + c.mapBonus)],
    ['⭐ Score', world.score.toLocaleString('en-US')],
  ], cx, 232);
  drawButtons(ctx, world, input);
}

function drawEnd(ctx, world, input, won) {
  dimPlay(ctx, 0.58);
  const cx = PLAY_W / 2;
  panel(ctx, cx - 280, 92, 560, 438, 22);
  text(ctx, won ? '🌅  DAWN, AT LAST' : '🕯  THE LIGHT WENT OUT', cx, 144, won ? 46 : 40,
    won ? GOLD : '#ff9d7a', 800, 'center');
  text(ctx, won
    ? 'Eight depths down and back up into morning. The hill keeps its gold.'
    : world.message || 'The dark keeps this one.',
  cx, 192, 17.5, INK, 600, 'center');
  statRows(ctx, [
    ['Depths cleared', won ? '8 / 8' : `${world.depthIndex} / 8`],
    ['⏳ Total time', formatElapsed(world.totalTime)],
    ['👣 Total steps', String(world.totalSteps)],
    ['💎 Gems gathered', String(world.gemsTotal)],
    ['❤️ Hearts left', String(Math.max(0, world.hearts))],
    ['⭐ Final score', world.score.toLocaleString('en-US')],
  ], cx, 246);
  drawButtons(ctx, world, input);
}

function drawHelp(ctx, world) {
  dimPlay(ctx, 0.66);
  const cx = PLAY_W / 2;
  panel(ctx, cx - 300, 110, 600, 500, 22);
  text(ctx, 'HOW TO RUN THE DEPTHS', cx, 156, 30, GOLD, 800, 'center');
  const lines = [
    ['Run', 'WASD / arrow keys, or click a corridor to walk there'],
    ['Dash', 'Shift — drains the green meter, outruns a warden'],
    ['Flare', 'Space — a burst of light: map inks in, wardens freeze'],
    ['Chalk', 'C or right-click — arrow-mark a junction you tried'],
    ['Keys', 'brass, at dead ends; the gate stays chained without them'],
    ['Gems', '+40 score and +4 seconds of lantern clock'],
    ['Portals', 'paired rings fold the maze — step in, step out'],
    ['Wardens', 'they smell the lantern a few turns away. Break away,'],
    ['', 'dash past, or flare them. A touch costs a heart.'],
    ['The map', 'only what your lantern has seen. The EXIT is always'],
    ['', 'marked in gold; the gold arrow points at your objective.'],
  ];
  lines.forEach(([label, note], i) => {
    const y = 204 + i * 34;
    text(ctx, label, cx - 262, y, 18, GOLD, 800);
    text(ctx, note, cx - 150, y, 17.5, INK, 600);
  });
  text(ctx, 'Press H to close', cx, 578, 16, DIM, 700, 'center');
}
