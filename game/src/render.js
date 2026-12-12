// SPDX-License-Identifier: MIT
// render.js — painting the depths: bevelled stone walls with moss in the
// cracks, chequered flagstones, the golden gate with its chains, brass
// keys and gems bobbing in the dark, portals folding light, hooded
// wardens, the lantern-bearer herself, and the darkness the lantern
// pushes back — flickering, flaring, never quite winning.

import {
  VIEW_W, VIEW_H, PLAY_W, TILE, LANTERN_RADIUS, TORCH_RADIUS, FLARE_RADIUS, GOLD,
} from './config.js';
import { tileHash, clamp, lerp } from './random.js';
import { MODE } from './world.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dark = document.createElement('canvas');
    this.dark.width = PLAY_W; this.dark.height = VIEW_H;
    this.camX = 0; this.camY = 0;
    this.shotMode = false;
  }

  screenToWorld(px, py) {
    return { x: px + this.camX, y: py + this.camY };
  }

  updateCamera(world, dt) {
    const mazeW = world.maze.tw * TILE, mazeH = world.maze.th * TILE;
    let tx, ty;
    if (world.mode === MODE.TITLE) {
      const t = world.clock * 0.05;
      tx = mazeW / 2 + Math.cos(t) * mazeW * 0.22 - PLAY_W / 2;
      ty = mazeH / 2 + Math.sin(t * 0.8) * mazeH * 0.2 - VIEW_H / 2;
    } else {
      tx = world.player.x - PLAY_W / 2;
      ty = world.player.y - VIEW_H / 2;
    }
    tx = mazeW <= PLAY_W ? (mazeW - PLAY_W) / 2 : clamp(tx, 0, mazeW - PLAY_W);
    ty = mazeH <= VIEW_H ? (mazeH - VIEW_H) / 2 : clamp(ty, 0, mazeH - VIEW_H);
    const k = this.shotMode ? 1 : 1 - Math.pow(0.0015, dt);
    this.camX = lerp(this.camX, tx, k);
    this.camY = lerp(this.camY, ty, k);
    if (world.fx && world.fx.shake > 0) {
      this.camX += (Math.random() - 0.5) * world.fx.shake;
      this.camY += (Math.random() - 0.5) * world.fx.shake;
    }
  }

  draw(world) {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, PLAY_W, VIEW_H);
    ctx.clip();
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, PLAY_W, VIEW_H);
    this.drawTiles(world);
    this.drawChalk(world);
    this.drawPortals(world);
    this.drawGate(world);
    this.drawTorches(world);
    this.drawPickups(world);
    this.drawPathDots(world);
    for (const warden of world.wardens) this.drawWarden(world, warden);
    if (world.mode !== MODE.TITLE) this.drawRunner(world);
    world.fx?.draw(ctx, this.camX, this.camY);
    this.drawDarkness(world);
    this.drawGlows(world);
    if (world.mode !== MODE.TITLE && world.mode === MODE.PLAYING) this.drawCompass(world);
    ctx.restore();
  }

  visibleRange(world) {
    return {
      x0: Math.max(0, Math.floor(this.camX / TILE) - 1),
      y0: Math.max(0, Math.floor(this.camY / TILE) - 1),
      x1: Math.min(world.maze.tw - 1, Math.ceil((this.camX + PLAY_W) / TILE) + 1),
      y1: Math.min(world.maze.th - 1, Math.ceil((this.camY + VIEW_H) / TILE) + 1),
    };
  }

  drawTiles(world) {
    const { ctx } = this;
    const { maze, depth } = world;
    const r = this.visibleRange(world);
    for (let ty = r.y0; ty <= r.y1; ty++) {
      for (let tx = r.x0; tx <= r.x1; tx++) {
        const x = tx * TILE - this.camX, y = ty * TILE - this.camY;
        if (maze.tiles[ty * maze.tw + tx]) this.drawWall(world, tx, ty, x, y);
        else {
          ctx.fillStyle = (tx + ty) % 2 ? depth.floor : depth.floorAlt;
          ctx.fillRect(x, y, TILE, TILE);
          const h = tileHash(tx, ty, 3);
          if (h > 0.72) {  // a cracked flagstone
            ctx.strokeStyle = 'rgba(0,0,0,0.35)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(x + 8 + h * 14, y + 6);
            ctx.lineTo(x + TILE * 0.5, y + TILE * 0.52);
            ctx.lineTo(x + TILE - 9, y + TILE - 8 - h * 8);
            ctx.stroke();
          }
          if (h < 0.16) {  // pebbles
            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            ctx.beginPath();
            ctx.arc(x + 10 + h * 160, y + 12 + h * 90, 2.2, 0, Math.PI * 2);
            ctx.arc(x + 26 - h * 40, y + 30, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          // Start stone: a carved ring where every depth begins.
          if (tx === maze.start.tx && ty === maze.start.ty) {
            ctx.strokeStyle = 'rgba(255,217,122,0.5)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(x + TILE / 2, y + TILE / 2, 15, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    }
  }

  drawWall(world, tx, ty, x, y) {
    const { ctx } = this;
    const { maze, depth } = world;
    ctx.fillStyle = depth.wall;
    ctx.fillRect(x, y, TILE, TILE);
    // The lit top face, inset so corridors read at a glance.
    const inset = 5;
    ctx.fillStyle = depth.wallTop;
    ctx.beginPath();
    ctx.roundRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.roundRect(x + inset, y + inset, TILE - inset * 2, 9, 5);
    ctx.fill();
    // Brick seams, offset per tile by hash.
    const h = tileHash(tx, ty, 7);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + inset + 3, y + TILE * (0.38 + h * 0.2));
    ctx.lineTo(x + TILE - inset - 3, y + TILE * (0.38 + h * 0.2));
    ctx.moveTo(x + TILE * (0.3 + h * 0.4), y + inset + 3);
    ctx.lineTo(x + TILE * (0.3 + h * 0.4), y + TILE * 0.4);
    ctx.stroke();
    if (h > 0.62) {  // moss creeping over the stone
      ctx.fillStyle = 'rgba(96,190,120,0.5)';
      for (let i = 0; i < 4; i++) {
        const mx = x + 9 + tileHash(tx, ty, 20 + i) * (TILE - 18);
        const my = y + 9 + tileHash(tx, ty, 40 + i) * (TILE - 18);
        ctx.beginPath();
        ctx.arc(mx, my, 3.4 + tileHash(tx, ty, 60 + i) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Shadow lip where a wall meets a corridor below it.
    if (ty + 1 < maze.th && !maze.tiles[(ty + 1) * maze.tw + tx]) {
      const grad = ctx.createLinearGradient(0, y + TILE, 0, y + TILE + 16);
      grad.addColorStop(0, 'rgba(0,0,0,0.45)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y + TILE, TILE, 16);
    }
  }

  drawChalk(world) {
    const { ctx } = this;
    for (const mark of world.chalkMarks) {
      const x = mark.x - this.camX, y = mark.y - this.camY;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(mark.angle || 0);
      ctx.strokeStyle = 'rgba(245,248,255,0.92)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();           // a chalk arrow: "I went this way"
      ctx.moveTo(-13, 0); ctx.lineTo(11, 0);
      ctx.moveTo(2, -8); ctx.lineTo(13, 0); ctx.lineTo(2, 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawPortals(world) {
    const { ctx } = this;
    for (const portal of world.portals) {
      for (const mouth of [portal.a, portal.b]) {
        const x = mouth.x - this.camX, y = mouth.y - this.camY;
        const spin = world.clock * 2.4;
        ctx.save();
        ctx.translate(x, y);
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = portal.hue;
          ctx.globalAlpha = 0.85 - i * 0.24;
          ctx.lineWidth = 3.4 - i * 0.7;
          ctx.beginPath();
          ctx.arc(0, 0, 17 - i * 4.5, spin + i * 2.1, spin + i * 2.1 + 4.2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = portal.hue;
        ctx.beginPath();
        ctx.arc(0, 0, 3.6 + Math.sin(world.clock * 5) * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawGate(world) {
    const { ctx } = this;
    const gate = world.gate;
    const x = gate.x - this.camX, y = gate.y - this.camY;
    const unlocked = world.keysHeld >= world.depth.keys;
    const pulse = 0.5 + Math.sin(world.clock * 3.2) * 0.5;
    // Light spilling from the doorway.
    const spill = ctx.createRadialGradient(x, y, 4, x, y, 96 + pulse * 22);
    spill.addColorStop(0, unlocked ? 'rgba(255,210,74,0.5)' : 'rgba(255,178,92,0.26)');
    spill.addColorStop(1, 'rgba(255,210,74,0)');
    ctx.fillStyle = spill;
    ctx.fillRect(x - 130, y - 130, 260, 260);
    // Stone arch.
    ctx.fillStyle = '#3a4157';
    ctx.beginPath(); ctx.roundRect(x - 30, y - 36, 60, 72, 10); ctx.fill();
    ctx.fillStyle = '#525c78';
    ctx.beginPath(); ctx.roundRect(x - 30, y - 36, 60, 14, 8); ctx.fill();
    // The golden door itself.
    const door = ctx.createLinearGradient(x, y - 30, x, y + 34);
    door.addColorStop(0, unlocked ? '#ffe98a' : '#c99a34');
    door.addColorStop(1, unlocked ? '#ffb52e' : '#8a6420');
    ctx.fillStyle = door;
    ctx.beginPath(); ctx.roundRect(x - 21, y - 28, 42, 62, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,8,0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y - 28); ctx.lineTo(x, y + 34);
    ctx.moveTo(x - 21, y - 4); ctx.lineTo(x + 21, y - 4);
    ctx.stroke();
    // Sun disc handle.
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(x, y + 2, 7.5 + pulse * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y + 2, 7.5 + pulse * 1.6, 0, Math.PI * 2); ctx.stroke();
    if (!unlocked) {
      // Chains and a padlock until every brass key is held.
      ctx.strokeStyle = '#22293c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 24, y - 18); ctx.lineTo(x + 24, y + 16);
      ctx.moveTo(x + 24, y - 18); ctx.lineTo(x - 24, y + 16);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200,214,240,0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 24, y - 20); ctx.lineTo(x + 24, y + 14);
      ctx.moveTo(x + 24, y - 20); ctx.lineTo(x - 24, y + 14);
      ctx.stroke();
      ctx.fillStyle = '#2b3350';
      ctx.beginPath(); ctx.roundRect(x - 9, y - 2, 18, 16, 4); ctx.fill();
      ctx.strokeStyle = '#c8d6f0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y - 2, 6.5, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.arc(x, y + 6, 3, 0, Math.PI * 2); ctx.fill();
    }
    // EXIT sign so the way out is never in doubt.
    ctx.fillStyle = '#1d2742';
    ctx.beginPath(); ctx.roundRect(x - 30, y - 62, 60, 22, 6); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x - 30, y - 62, 60, 22, 6); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(unlocked ? 'EXIT ↑' : '🔒 EXIT', x, y - 50);
  }

  drawTorches(world) {
    const { ctx } = this;
    for (const torch of world.torches) {
      const x = torch.x - this.camX, y = torch.y - this.camY;
      const flick = Math.sin(world.clock * 11 + torch.phase) * 1.6;
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(x - 2.4, y - 2, 4.8, 17);
      ctx.fillStyle = '#6e4f2a';
      ctx.beginPath(); ctx.roundRect(x - 5, y - 8, 10, 8, 3); ctx.fill();
      const flame = ctx.createRadialGradient(x, y - 14 + flick * 0.4, 1, x, y - 14, 17);
      flame.addColorStop(0, '#fff6cf');
      flame.addColorStop(0.45, '#ffb35c');
      flame.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.ellipse(x + flick * 0.5, y - 15, 7.5, 12 + flick, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPickups(world) {
    const { ctx } = this;
    for (const gem of world.gems) {
      if (gem.taken) continue;
      const x = gem.x - this.camX;
      const y = gem.y - this.camY + Math.sin(world.clock * 3 + gem.tx) * 3;
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 26);
      glow.addColorStop(0, 'rgba(122,224,255,0.55)');
      glow.addColorStop(1, 'rgba(122,224,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 28, y - 28, 56, 56);
      ctx.fillStyle = '#54c8f0';
      ctx.beginPath();
      ctx.moveTo(x, y - 12); ctx.lineTo(x + 8.5, y - 2); ctx.lineTo(x, y + 13); ctx.lineTo(x - 8.5, y - 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d9f6ff';
      ctx.beginPath();
      ctx.moveTo(x, y - 12); ctx.lineTo(x + 8.5, y - 2); ctx.lineTo(x - 8.5, y - 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(10,60,90,0.7)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 12); ctx.lineTo(x + 8.5, y - 2); ctx.lineTo(x, y + 13); ctx.lineTo(x - 8.5, y - 2);
      ctx.closePath(); ctx.stroke();
    }
    for (const key of world.keys) {
      if (key.taken) continue;
      const x = key.x - this.camX;
      const y = key.y - this.camY + Math.sin(world.clock * 2.6 + key.ty) * 3.4;
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 40);
      glow.addColorStop(0, 'rgba(255,210,74,0.6)');
      glow.addColorStop(1, 'rgba(255,210,74,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 42, y - 42, 84, 84);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(world.clock * 1.8) * 0.28 - 0.5);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-9, 0, 7.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2, 0); ctx.lineTo(17, 0);
      ctx.moveTo(11, 0); ctx.lineTo(11, 8);
      ctx.moveTo(17, 0); ctx.lineTo(17, 10);
      ctx.stroke();
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(-9, 0, 7.5, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,240,190,0.95)';
      ctx.font = '800 13px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KEY', x, y - 26);
    }
  }

  drawPathDots(world) {
    const path = world.player.path;
    if (!path || world.mode !== MODE.PLAYING) return;
    const { ctx } = this;
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    path.forEach((step, i) => {
      if (i % 2) return;
      ctx.beginPath();
      ctx.arc(step.x - this.camX, step.y - this.camY, 3.4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawWarden(world, warden) {
    const { ctx } = this;
    const x = warden.x - this.camX;
    const y = warden.y - this.camY + Math.sin(warden.phase) * 2.4;
    const chasing = warden.state === 'chase' && warden.stun <= 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(warden.face, 1);
    // Tattered robe.
    ctx.fillStyle = warden.stun > 0 ? '#3d4468' : '#232a4a';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(17, -20, 15, 4);
    ctx.lineTo(19, 22); ctx.lineTo(10, 16); ctx.lineTo(5, 24);
    ctx.lineTo(-3, 16); ctx.lineTo(-10, 23); ctx.lineTo(-16, 14);
    ctx.quadraticCurveTo(-17, -14, 0, -24);
    ctx.fill();
    ctx.fillStyle = 'rgba(140,160,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(14, -19, 13, 2);
    ctx.quadraticCurveTo(4, -6, -2, -20);
    ctx.closePath(); ctx.fill();
    // Hood and pale mask.
    ctx.fillStyle = '#171e38';
    ctx.beginPath(); ctx.arc(1, -17, 13.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8e4d8';
    ctx.beginPath(); ctx.ellipse(4, -15, 8, 10.5, 0, 0, Math.PI * 2); ctx.fill();
    // Eyes: violet at patrol, ember-red on the hunt, spirals when stunned.
    if (warden.stun > 0) {
      ctx.strokeStyle = '#5a6488'; ctx.lineWidth = 2;
      for (const ex of [0.5, 8]) {
        ctx.beginPath();
        ctx.arc(ex, -17, 2.6, world.clock * 6, world.clock * 6 + 4.6);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd97a';
      ctx.font = '800 13px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦ ✦', 2, -36);
    } else {
      ctx.fillStyle = chasing ? '#ff5340' : '#b48cff';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = chasing ? 13 : 8;
      ctx.beginPath();
      ctx.arc(0.5, -17, 2.5, 0, Math.PI * 2);
      ctx.arc(8, -17, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#8a8474'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (chasing) { ctx.arc(4, -8, 3.4, 0.15 * Math.PI, 0.85 * Math.PI); }
      else { ctx.moveTo(1, -8.5); ctx.lineTo(7.5, -8.5); }
      ctx.stroke();
    }
    // Clawed sleeves reaching for the light.
    ctx.strokeStyle = '#232a4a';
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    const reach = chasing ? 9 : 3;
    ctx.beginPath();
    ctx.moveTo(10, -4); ctx.lineTo(22 + reach, 3 + Math.sin(warden.phase * 1.4) * 3);
    ctx.moveTo(8, 4); ctx.lineTo(19 + reach, 12 + Math.cos(warden.phase * 1.4) * 3);
    ctx.stroke();
    ctx.restore();
  }

  drawRunner(world) {
    const { ctx } = this;
    const p = world.player;
    const x = p.x - this.camX, y = p.y - this.camY;
    const blink = p.invuln > 0 && Math.floor(world.clock * 12) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.translate(x, y);
    ctx.scale(p.face, 1);
    const bob = Math.abs(Math.sin(p.walkPhase)) * 2.6;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, 17, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Boots mid-stride.
    ctx.fillStyle = '#4a3520';
    const stride = Math.sin(p.walkPhase) * 7;
    ctx.beginPath(); ctx.roundRect(-8 + stride, 12 - bob * 0.4, 9, 6, 3); ctx.fill();
    ctx.beginPath(); ctx.roundRect(1 - stride, 12 - bob * 0.4, 9, 6, 3); ctx.fill();
    // Teal cloak with a gold clasp.
    ctx.fillStyle = '#1f7a72';
    ctx.beginPath();
    ctx.moveTo(0, -20 - bob);
    ctx.quadraticCurveTo(15, -16 - bob, 13, 8);
    ctx.lineTo(16, 16); ctx.lineTo(6, 12); ctx.lineTo(0, 17);
    ctx.lineTo(-7, 12); ctx.lineTo(-15, 16);
    ctx.quadraticCurveTo(-15, -12 - bob, 0, -20 - bob);
    ctx.fill();
    ctx.fillStyle = '#2a9a8e';
    ctx.beginPath();
    ctx.moveTo(0, -20 - bob);
    ctx.quadraticCurveTo(12, -16 - bob, 11, 4);
    ctx.quadraticCurveTo(3, -4 - bob, -3, -17 - bob);
    ctx.closePath(); ctx.fill();
    // Scarf streaming behind.
    ctx.strokeStyle = '#e2543e';
    ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -13 - bob);
    ctx.quadraticCurveTo(-16, -10 - bob + Math.sin(world.clock * 6) * 2.4,
      -24 - Math.abs(p.vx) * 0.03, -4 - bob + Math.cos(world.clock * 5) * 3);
    ctx.stroke();
    // Hood, face, determined eyes.
    ctx.fillStyle = '#17635c';
    ctx.beginPath(); ctx.arc(1, -19 - bob, 12.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c894';
    ctx.beginPath(); ctx.ellipse(4.5, -17.5 - bob, 7.6, 8.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#26304a';
    ctx.beginPath();
    ctx.arc(3, -18.5 - bob, 1.7, 0, Math.PI * 2);
    ctx.arc(9, -18.5 - bob, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a86a3c'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(6, -13.4 - bob, 3, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(2, -8 - bob, 3.2, 0, Math.PI * 2); ctx.fill();
    // The lantern, swinging from her hand — the whole game in one prop.
    const swing = Math.sin(p.walkPhase * 0.9) * 0.32;
    const lx = 19 + Math.sin(swing) * 8, ly = 2 - bob + Math.cos(swing) * 5;
    ctx.strokeStyle = '#f2c894'; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(9, -4 - bob); ctx.lineTo(lx - 2, ly - 9); ctx.stroke();
    ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(lx, ly - 8, 5, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#3a2c14';
    ctx.beginPath(); ctx.roundRect(lx - 7.5, ly - 8, 15, 19, 4); ctx.fill();
    const glass = ctx.createRadialGradient(lx, ly + 1, 1, lx, ly + 1, 10);
    glass.addColorStop(0, '#fff8d8');
    glass.addColorStop(0.55, '#ffd24a');
    glass.addColorStop(1, '#ff9a2e');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.roundRect(lx - 5, ly - 5.5, 10, 14, 3); ctx.fill();
    ctx.restore();
  }

  // Darkness with lantern-shaped holes. Unexplored stone is swallowed;
  // torches, the gate and a flare each hold their own pool of light.
  drawDarkness(world) {
    const dctx = this.dark.getContext('2d');
    const flare = world.flareLeft > 0 ? Math.min(1, world.flareLeft / 0.9) : 0;
    const titleDim = world.mode === MODE.TITLE ? 0.52 : 0.88;
    const alpha = titleDim - flare * 0.42;
    dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, PLAY_W, VIEW_H);
    dctx.fillStyle = `rgba(${world.depth.fog},${alpha})`;
    dctx.fillRect(0, 0, PLAY_W, VIEW_H);
    dctx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, radius, strength = 1) => {
      const g = dctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.62, `rgba(0,0,0,${strength * 0.82})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    };
    const flicker = 1 + Math.sin(world.clock * 9.3) * 0.022 + Math.sin(world.clock * 23.7) * 0.014;
    if (world.mode !== MODE.TITLE) {
      punch(world.player.x - this.camX, world.player.y - this.camY,
        (LANTERN_RADIUS + flare * (FLARE_RADIUS - LANTERN_RADIUS)) * flicker);
    } else {
      punch(PLAY_W / 2, VIEW_H / 2, 520, 0.9);
    }
    for (const torch of world.torches) {
      punch(torch.x - this.camX, torch.y - this.camY - 12, TORCH_RADIUS * flicker, 0.92);
    }
    punch(world.gate.x - this.camX, world.gate.y - this.camY, 150, 0.95);
    for (const key of world.keys) {
      if (!key.taken) punch(key.x - this.camX, key.y - this.camY, 84, 0.8);
    }
    for (const portal of world.portals) {
      punch(portal.a.x - this.camX, portal.a.y - this.camY, 76, 0.75);
      punch(portal.b.x - this.camX, portal.b.y - this.camY, 76, 0.75);
    }
    this.ctx.drawImage(this.dark, 0, 0);
    // Warm tint inside the lantern's reach.
    if (world.mode !== MODE.TITLE) {
      const px = world.player.x - this.camX, py = world.player.y - this.camY;
      const warm = this.ctx.createRadialGradient(px, py, 10, px, py, LANTERN_RADIUS * flicker);
      warm.addColorStop(0, 'rgba(255,190,90,0.16)');
      warm.addColorStop(1, 'rgba(255,190,90,0)');
      this.ctx.fillStyle = warm;
      this.ctx.fillRect(0, 0, PLAY_W, VIEW_H);
    }
    if (world.fx && world.fx.flash > 0) {
      this.ctx.fillStyle = `rgba(255,240,200,${world.fx.flash * 0.5})`;
      this.ctx.fillRect(0, 0, PLAY_W, VIEW_H);
    }
    if (world.fx && world.fx.hurtFlash > 0) {
      const edge = this.ctx.createRadialGradient(PLAY_W / 2, VIEW_H / 2, VIEW_H * 0.32, PLAY_W / 2, VIEW_H / 2, VIEW_H * 0.78);
      edge.addColorStop(0, 'rgba(220,40,40,0)');
      edge.addColorStop(1, `rgba(220,40,40,${world.fx.hurtFlash * 0.5})`);
      this.ctx.fillStyle = edge;
      this.ctx.fillRect(0, 0, PLAY_W, VIEW_H);
    }
  }

  // Eyes and sparks that shine through the dark, drawn after it.
  drawGlows(world) {
    const { ctx } = this;
    for (const warden of world.wardens) {
      if (warden.stun > 0) continue;
      const x = warden.x - this.camX, y = warden.y - this.camY - 17;
      ctx.fillStyle = warden.state === 'chase' ? '#ff5340' : '#b48cff';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 11;
      ctx.beginPath();
      ctx.arc(x + (warden.face > 0 ? 0.5 : -8), y, 2.4, 0, Math.PI * 2);
      ctx.arc(x + (warden.face > 0 ? 8 : -0.5), y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // A small gold arrow orbiting the runner, pointing at the current
  // objective — nearest unheld key, else the gate. The way is marked,
  // the route is still yours to find.
  drawCompass(world) {
    const { ctx } = this;
    const target = world.keys.find((k) => !k.taken) || world.gate;
    const p = world.player;
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    const x = p.x - this.camX + Math.cos(angle) * 44;
    const y = p.y - this.camY + Math.sin(angle) * 44 + Math.sin(world.clock * 4) * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = world.keysHeld >= world.depth.keys ? GOLD : '#ffe9a8';
    ctx.shadowColor = 'rgba(255,210,74,0.9)';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
