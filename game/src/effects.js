// SPDX-License-Identifier: MIT
// effects.js — particles and floating words: lantern dust, gem sparkle,
// the gate bursting open, chalk puffs, warden smoke, and the little
// "+4s" / "KEY!" announcements that make a pickup land.

export class Effects {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.flash = 0;      // white-gold flare flash, 0..1
    this.hurtFlash = 0;  // red edge pulse when a warden lands a hit
  }

  burst(x, y, color, count = 18, speed = 130, life = 0.7, size = 3) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
        life: life * (0.55 + Math.random() * 0.8), age: 0,
        color, size: size * (0.6 + Math.random() * 0.9), gravity: 150,
      });
    }
  }

  dust(x, y, count = 2) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 22, vy: -8 - Math.random() * 20,
        life: 0.8 + Math.random() * 0.7, age: 0,
        color: 'rgba(255,214,140,0.55)', size: 1.6 + Math.random() * 1.8, gravity: -14,
      });
    }
  }

  smoke(x, y, color = 'rgba(170,150,255,0.5)') {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 18, y: y + (Math.random() - 0.5) * 18,
      vx: (Math.random() - 0.5) * 16, vy: -16 - Math.random() * 18,
      life: 0.9 + Math.random() * 0.6, age: 0, color,
      size: 5 + Math.random() * 6, gravity: -22,
    });
  }

  ring(x, y, color) {
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2;
      this.particles.push({
        x, y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240,
        life: 0.55, age: 0, color, size: 3.4, gravity: 0,
      });
    }
  }

  say(x, y, text, color = '#ffd97a', size = 21) {
    this.floaters.push({ x, y, text, color, size, age: 0, life: 1.5 });
  }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= (1 - 1.7 * dt);
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const f of this.floaters) { f.age += dt; f.y -= 34 * dt; }
    this.floaters = this.floaters.filter((f) => f.age < f.life);
    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.8);
  }

  draw(ctx, camX, camY) {
    for (const p of this.particles) {
      const t = 1 - p.age / p.life;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - camX, p.y - camY, p.size * (0.5 + t * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const t = 1 - f.age / f.life;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = `800 ${f.size}px "Trebuchet MS", Verdana, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(5,8,16,0.85)';
      const x = f.x - camX, y = f.y - camY;
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
    }
    ctx.globalAlpha = 1;
  }
}
