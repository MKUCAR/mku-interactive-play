// Parçacık sistemi (havuzlu) + uçan puan yazıları + halka dalgaları.
import { TAU } from './util.js';
import { circle, star, text, glow } from './gfx.js';

export class FX {
  constructor(max = 900) { this.p = []; this.max = max; this.rings = []; this.texts = []; this.shake = 0; }
  clear() { this.p.length = 0; this.rings.length = 0; this.texts.length = 0; }
  burst(x, y, opts = {}) {
    const { n = 28, colors = ['#ffffff'], speed = 380, life = .9, size = 7, gravity = 420, kind = 'dot', spread = TAU, dir = 0, drag = 1.6 } = opts;
    for (let i = 0; i < n && this.p.length < this.max; i++) {
      const a = dir + (Math.random() - .5) * spread, s = speed * (.35 + Math.random() * .75);
      this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, age: 0, size: size * (.5 + Math.random()), color: colors[i % colors.length], gravity, kind, rot: Math.random() * TAU, vr: (Math.random() - .5) * 12, drag });
    }
  }
  confetti(x, y, colors, n = 40) { this.burst(x, y, { n, colors, speed: 520, life: 1.4, size: 9, gravity: 600, kind: 'confetti' }); }
  sparkle(x, y, color = '#fff6a8', n = 14) { this.burst(x, y, { n, colors: [color, '#ffffff'], speed: 260, life: .8, size: 9, gravity: 0, kind: 'star' }); }
  ring(x, y, color = '#ffffff', r0 = 20, r1 = 150, life = .55, width = 10) { this.rings.push({ x, y, color, r0, r1, life, age: 0, width }); }
  pop(x, y, s, color = '#ffffff', size = 46) { this.texts.push({ x, y, s, color, size, age: 0, life: 1.1 }); }
  step(dt) {
    for (const p of this.p) { p.age += dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    this.p = this.p.filter(p => p.age < p.life);
    for (const r of this.rings) r.age += dt; this.rings = this.rings.filter(r => r.age < r.life);
    for (const t of this.texts) t.age += dt; this.texts = this.texts.filter(t => t.age < t.life);
    this.shake = Math.max(0, this.shake - dt * 3);
  }
  draw(g) {
    g.save();
    for (const r of this.rings) {
      const k = r.age / r.life, rad = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 3));
      g.globalAlpha = (1 - k) * .9; circle(g, r.x, r.y, rad, null, r.color, r.width * (1 - k) + 1);
    }
    for (const p of this.p) {
      const k = p.age / p.life; g.globalAlpha = Math.min(1, (1 - k) * 1.6);
      if (p.kind === 'confetti') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * (0.4 + Math.abs(Math.sin(p.rot * 2)))); g.restore(); }
      else if (p.kind === 'star') star(g, p.x, p.y, p.size * (1 - k * .5), p.color, 4, .4, p.rot);
      else if (p.kind === 'glow') glow(g, p.x, p.y, p.size * 3, p.color, 1 - k);
      else circle(g, p.x, p.y, p.size * (1 - k * .6), p.color);
    }
    for (const t of this.texts) {
      const k = t.age / t.life, sc = k < .15 ? .6 + k / .15 * .55 : 1.15 - (k - .15) * .2;
      g.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
      text(g, t.s, t.x, t.y - k * 70, t.size * sc, t.color);
    }
    g.restore();
  }
}
