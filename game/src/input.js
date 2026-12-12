// SPDX-License-Identifier: MIT
// input.js — hands on the lantern: WASD/arrows to run, Shift to dash,
// Space for a flare, C for chalk, click a corridor to walk there,
// right-click to chalk it, and a thumb-stick plus buttons on touch.

import { VIEW_W, VIEW_H, PLAY_W } from './config.js';

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;      // {onAction(name), onClickTile(px,py,button), onAny()}
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.stick = null;       // active touch joystick {id, ox, oy, dx, dy}
    this.touchMode = false;
    this.bind();
  }

  toView(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  bind() {
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(key);
      this.hooks.onAny();
      const actions = {
        ' ': 'flare', c: 'chalk', p: 'pause', escape: 'pause', m: 'mute',
        r: 'restart', h: 'help', enter: 'confirm',
      };
      if (actions[key]) this.hooks.onAction(actions[key]);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    this.canvas.addEventListener('pointermove', (e) => {
      const p = this.toView(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (this.stick && e.pointerId === this.stick.id) {
        this.stick.dx = p.x - this.stick.ox;
        this.stick.dy = p.y - this.stick.oy;
      }
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.hooks.onAny();
      const p = this.toView(e);
      this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.down = true;
      if (e.pointerType === 'touch') {
        this.touchMode = true;
        if (p.x < PLAY_W * 0.55 && p.y > VIEW_H * 0.35 && !this.stick) {
          this.stick = { id: e.pointerId, ox: p.x, oy: p.y, dx: 0, dy: 0 };
          return;
        }
      }
      this.hooks.onClick(p.x, p.y, e.button);
    });
    const release = (e) => {
      this.mouse.down = false;
      if (this.stick && e.pointerId === this.stick.id) this.stick = null;
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // The movement wish for this step: keys first, then the thumb-stick.
  axis() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x === 0 && y === 0 && this.stick) {
      const len = Math.hypot(this.stick.dx, this.stick.dy);
      if (len > 14) { x = this.stick.dx / len; y = this.stick.dy / len; }
    }
    return {
      x, y,
      dash: this.keys.has('shift') || (this.stick ? Math.hypot(this.stick.dx, this.stick.dy) > 86 : false),
    };
  }
}
