// SPDX-License-Identifier: MIT
// main.js — boot and the frame loop: fit the 1280×720 stage to the window,
// feed input into the world at a fixed step, paint maze then HUD, and
// route clicks (buttons, touch pads, click-to-walk, right-click chalk).
// ?shot=cover|play|deep|title stages a screenshot scene; ?seed=n reseeds.

import { VIEW_W, VIEW_H, PLAY_W, TILE } from './config.js';
import {
  MODE, createWorld, startRun, nextDepth, updateWorld, walkTo,
  dropChalk, fireFlare, say, objectiveText,
} from './world.js';
import { Renderer } from './render.js';
import { drawHud, layoutButtons, TOUCH_BUTTONS } from './hud.js';
import { Input } from './input.js';
import { Effects } from './effects.js';
import { LanternAudio } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;

const world = createWorld(seed);
world.fx = new Effects();
world.audio = new LanternAudio();
const renderer = new Renderer(canvas);

const shotName = params.get('shot');
if (shotName && setupShot(world, shotName)) {
  renderer.shotMode = true;
  renderer.camX = world.player.x - PLAY_W / 2;
  renderer.camY = world.player.y - VIEW_H / 2;
  renderer.updateCamera(world, 1);
  world.clock = 12.34;   // a fixed, flattering moment for flame and pulse
}

function fitStage() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW_W * scale * dpr);
  canvas.height = Math.round(VIEW_H * scale * dpr);
  canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
  canvas.style.left = `${Math.round((window.innerWidth - VIEW_W * scale) / 2)}px`;
  canvas.style.top = `${Math.round((window.innerHeight - VIEW_H * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitStage);
fitStage();

function pressButton(id) {
  world.audio.ensure();
  world.audio.click();
  if (id === 'start' || id === 'again' || id === 'restart') {
    startRun(world);
    world.audio.startDrone();
  } else if (id === 'next') {
    nextDepth(world);
  } else if (id === 'resume') {
    world.mode = MODE.PLAYING;
  }
}

const input = new Input(canvas, {
  onAny() {
    world.audio.ensure();
    if (world.mode === MODE.PLAYING) world.audio.startDrone();
  },
  onAction(action) {
    if (action === 'mute') {
      world.audio.ensure();
      say(world, world.audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    } else if (action === 'help') {
      world.showHelp = !world.showHelp;
    } else if (action === 'pause') {
      if (world.mode === MODE.PLAYING) world.mode = MODE.PAUSED;
      else if (world.mode === MODE.PAUSED) world.mode = MODE.PLAYING;
      world.showHelp = false;
    } else if (action === 'confirm') {
      const [first] = layoutButtons(world);
      if (first) pressButton(first.id);
    } else if (action === 'restart' && world.mode !== MODE.TITLE) {
      startRun(world);
    } else if (world.mode === MODE.PLAYING && !world.showHelp) {
      if (action === 'flare') fireFlare(world);
      if (action === 'chalk') dropChalk(world);
    }
  },
  onClick(px, py, button) {
    for (const btn of layoutButtons(world)) {
      if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
        pressButton(btn.id);
        return;
      }
    }
    if (world.mode !== MODE.PLAYING || px >= PLAY_W) return;
    if (input.touchMode) {
      for (const btn of TOUCH_BUTTONS) {
        if (Math.hypot(px - btn.x, py - btn.y) <= btn.r) {
          if (btn.id === 'flare') fireFlare(world);
          if (btn.id === 'chalk') dropChalk(world);
          return;
        }
      }
    }
    const spot = renderer.screenToWorld(px, py);
    const tx = Math.floor(spot.x / TILE), ty = Math.floor(spot.y / TILE);
    if (button === 2) {
      // Right-click chalks the clicked junction, if the runner stands near.
      const here = {
        tx: Math.floor(world.player.x / TILE),
        ty: Math.floor(world.player.y / TILE),
      };
      if (Math.abs(tx - here.tx) + Math.abs(ty - here.ty) <= 1) dropChalk(world);
      else say(world, 'Chalk only marks where you stand — walk there first.');
      return;
    }
    if (!walkTo(world, tx, ty)) say(world, 'No corridor leads there from here.');
  },
});

let last = performance.now();
let statusAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!renderer.shotMode) {
    // Fixed-ish steps keep collision honest at any refresh rate.
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 120);
      updateWorld(world, step, world.showHelp ? { x: 0, y: 0, dash: false } : input.axis());
      remaining -= step;
    }
    renderer.updateCamera(world, dt);
  }
  const ctx = renderer.ctx;
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
  renderer.draw(world);
  drawHud(ctx, world, input);
  if (now - statusAt > 900) {
    statusAt = now;
    status.textContent = world.mode === MODE.PLAYING
      ? `Depth ${world.depthIndex + 1}, ${objectiveText(world)}, ${Math.ceil(world.timeLeft)} seconds left, ${world.depthSteps} steps.`
      : `Lanterndeep, ${world.mode}.`;
  }
}
requestAnimationFrame(frame);
