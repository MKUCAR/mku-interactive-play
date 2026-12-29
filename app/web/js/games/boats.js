// Kağıt Gemiler (deneyim) — geniş, yavaş akan bir dere. Renkli kağıt gemiler akıntıyla süzülüyor. Suya basınca ya da
// suda yürüyünce halka halka dalgalar yayılır ve dalgalar gemileri iter. Gemileri kıyıdaki küçük limana it: gemi
// yanaşınca bayrağı dalgalanır ve içinden minik bir hayvan el sallar. Kazanma/kaybetme yok; Minik 4, Çocuk 5,
// Yetişkin 6 gemi limana yanaşınca biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { drawAnimal, ANIMALS } from './animals.js';
import * as audio from '../core/audio.js';

const BANK0 = 170, BANK1 = 590, BC = ['#ff5a5a', '#ffd23a', '#5ab8ff', '#7ad84a', '#ff8ac8', '#ffffff'];

function boat(g, x, y, s, rot, c) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  ellipse(g, 0, 18, 52, 10, 'rgba(0,30,60,.25)');
  g.fillStyle = shade(c, -.15); g.beginPath(); g.moveTo(-56, -4); g.lineTo(56, -4); g.lineTo(34, 18); g.lineTo(-34, 18); g.closePath(); g.fill();
  g.fillStyle = c; g.beginPath(); g.moveTo(-56, -4); g.lineTo(0, -4); g.lineTo(-34, 18); g.closePath(); g.fill();
  g.fillStyle = shade(c, .25); g.beginPath(); g.moveTo(-22, -4); g.lineTo(0, -46); g.lineTo(22, -4); g.closePath(); g.fill(); g.strokeStyle = shade(c, -.35); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, -4); g.stroke();
  g.restore();
}

export class Boats extends Game {
  static meta = {
    id: 'boats', title: 'Kağıt Gemiler', tagline: 'Suya bas, dalgalarla kağıt gemileri limana it!', category: 'Deneyim',
    color: '#5ab8ff', music: 'calm', bpm: 74,
    tutorial: [
      { text: 'Dalga yap', say: 'Suya bas, dalgalar gemileri itsin!' },
      { text: 'Limana it', say: 'Kağıt gemileri kıyıdaki limana yanaştır!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.docked = 0; this.rings = []; this.boats = []; this.seq = 0; this.ripT = {};
    for (let i = 0; i < 4; i++) this.spawn(200 + i * 250);
    this.newHarbor();
  }
  newHarbor() { const top = this.random() < .5; this.harbor = { x: 420 + this.random() * 560, y: top ? BANK0 + 34 : BANK1 - 34, top, slots: 0 }; }
  spawn(x) { const i = this.seq++; this.boats.push({ x: x ?? -60, y: BANK0 + 90 + this.random() * (BANK1 - BANK0 - 180), vx: 0, vy: 0, rot: 0, c: BC[i % BC.length], id: ANIMALS[i % ANIMALS.length].id, docked: false }); }
  get progress() { return this.docked / this.goal; }
  get spots() { const h = this.harbor, b = this.boats.filter(b => !b.docked && b.x > 40 && b.x < W - 40).sort((a, c) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(c.x - h.x, c.y - h.y))[0]; if (!b) return [{ x: 640, y: 380 }]; const d = Math.hypot(h.x - b.x, h.y - b.y) || 1; return [{ x: clamp(b.x - (h.x - b.x) / d * 70, 20, W - 20), y: clamp(b.y - (h.y - b.y) / d * 70, BANK0 + 10, BANK1 - 10), b }]; }
  endSub() { return `${this.docked} gemi limana yanaştı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  ripple(x, y, power, key) { if (y < BANK0 - 10 || y > BANK1 + 10) return false; if (key && this.time - (this.ripT[key] || -9) < .35) return false; if (key) this.ripT[key] = this.time; this.rings.push({ x, y, t: 0, p: power }); if (this.rings.length > 30) this.rings.shift(); for (const b of this.boats) { if (b.docked) continue; const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy); if (d < 220 && d > 1) { const f = (1 - d / 220) * 340 * power; b.vx += dx / d * f; b.vy += dy / d * f; } } return true; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    (this.feet() || []).forEach((f, i) => this.ripple(f.x, f.y, .7, 'f' + i));
    for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 1.6);
    const h = this.harbor;
    for (const b of this.boats) {
      if (b.docked) { b.x += (b.dx - b.x) * Math.min(1, dt * 4); b.y += (b.dy - b.y) * Math.min(1, dt * 4); b.rot = Math.sin(this.time * 2 + b.dx) * .05; continue; }
      b.vx += (28 - b.vx) * dt * .5; b.vy *= Math.pow(.4, dt); b.vx = clamp(b.vx, -260, 300); b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(this.time + b.x * .01) * 6 * dt; b.rot = Math.sin(this.time * 1.5 + b.x * .02) * .08 + clamp(b.vy / 900, -.3, .3);
      if (b.y < BANK0 + 30) { b.y = BANK0 + 30; b.vy = Math.abs(b.vy) * .3; } if (b.y > BANK1 - 30) { b.y = BANK1 - 30; b.vy = -Math.abs(b.vy) * .3; }
      if (b.x > W + 70) { b.x = -60; b.y = BANK0 + 90 + this.random() * (BANK1 - BANK0 - 180); } if (b.x < -80) b.x = -80;
      const hd = Math.hypot(h.x - b.x, h.y - b.y); if (hd < 230 && hd > 1) { b.vx += (h.x - b.x) / hd * 60 * dt; b.vy += (h.y - b.y) / hd * 90 * dt; }
      if (!this.ending && Math.abs(b.x - h.x) < 110 && Math.abs(b.y - h.y) < 90) this.dock(b);
    }
  }
  dock(b) {
    const h = this.harbor; b.docked = true; b.dx = h.x - 50 + h.slots * 50; b.dy = h.y + (h.top ? -2 : 2); h.slots++; b.dockT = this.time; this.docked++; this.hits++; this.score += 15;
    audio.sfx.good(); audio.sfx.animal ? audio.sfx.animal(b.id) : audio.sfx.coin(); this.fx.burst(b.x, b.y - 20, { n: 16, colors: [b.c, '#ffffff', '#5ab8ff'], speed: 150, life: .6, size: 5 });
    if (this.time - this.talkT > 2) { this.talkT = this.time; this.later(.3, () => audio.say(['Gemi limana yanaştı!', 'Yolcu el sallıyor!', 'Ne güzel bir yolculuk!'][this.docked % 3], true)); }
    if (this.docked >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); audio.say('Bütün kağıt gemiler limanda! Usta kaptansın!', true); }); this.later(5.2, () => this.finish(true, 'USTA KAPTAN!')); return; }
    if (h.slots >= 2) this.later(1.6, () => { for (const o of this.boats.filter(o => o.docked)) o.gone = true; this.boats = this.boats.filter(o => !o.gone); this.newHarbor(); audio.say('Liman yer değiştirdi! Yeni limanı bul.', true); });
    this.later(.8, () => this.spawn());
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.ripple(ev.x, ev.y, .5, 'm'); return true; }
    if (ev.kind !== 'down') return true;
    if (this.ripple(ev.x, ev.y, 1)) { this.hits++; audio.sfx.drip ? audio.sfx.drip() : audio.sfx.soft(); } else audio.sfx.soft();
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#7ac85a', '#5ab84a']); g.fillRect(0, 0, W, H);
    let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 200; i++) { const x = r() * W, y = r() < .5 ? r() * (BANK0 - 20) : BANK1 + 20 + r() * (H - BANK1 - 20); g.strokeStyle = `hsl(${100 + r() * 30},50%,${30 + r() * 15}%)`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 8, y - 10 - r() * 8); g.stroke(); }
    for (let i = 0; i < 30; i++) { const x = r() * W, y = r() < .5 ? 20 + r() * (BANK0 - 60) : BANK1 + 40 + r() * (H - BANK1 - 60); for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 5, y + Math.sin(k * 1.26) * 5, 3.5, ['#ffffff', '#ffd23a', '#ff9ac0'][i % 3]); }
    g.fillStyle = '#c8b080'; g.fillRect(0, BANK0 - 14, W, 20); g.fillRect(0, BANK1 - 6, W, 20);
    g.fillStyle = lg(g, 0, BANK0, 0, BANK1, ['#3a9ad8', '#2a7ac0', '#3a9ad8']); g.fillRect(0, BANK0, W, BANK1 - BANK0);
    for (let i = 0; i < 8; i++) { const x = r() * W, y = BANK0 + 40 + r() * (BANK1 - BANK0 - 80); g.fillStyle = '#3aa83a'; g.beginPath(); g.ellipse(x, y, 30, 14, 0, .3, TAU - .1); g.lineTo(x, y); g.fill(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    g.save(); g.beginPath(); g.rect(0, BANK0, W, BANK1 - BANK0); g.clip();
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3; for (let i = 0; i < 14; i++) { const x = ((i * 137 + t * 40) % (W + 200)) - 100, y = BANK0 + 30 + (i * 61) % (BANK1 - BANK0 - 60); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 6, x + 60, y); g.stroke(); }
    for (const r of this.rings) { const k = r.t / 1.6; for (let j = 0; j < 2; j++) { const rr = 20 + (k * 1.6 - j * .25) * 150; if (rr < 10) continue; g.strokeStyle = `rgba(255,255,255,${(1 - k) * .6 * r.p})`; g.lineWidth = 3; g.beginPath(); g.ellipse(r.x, r.y, rr, rr * .6, 0, 0, TAU); g.stroke(); } }
    g.restore();
    // liman
    const h = this.harbor, py = h.top ? BANK0 - 10 : BANK1 - 10; glow(g, h.x, h.y, 120, '#ffe27a', .3 + .15 * Math.sin(t * 3)); rrect(g, h.x - 110, py - 6, 220, 28, 6, '#a8703a', '#6a4a1a', 2); for (let k = 0; k < 5; k++) rrect(g, h.x - 104 + k * 50, py - 6, 6, 28, 2, '#6a4a1a');
    for (const d of [-1, 1]) { rrect(g, h.x + d * 100 - 6, py - 40, 12, 48, 4, '#8a5a2a'); } g.save(); g.translate(h.x + 100, py - 40); g.fillStyle = '#ff3a3a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(26 + Math.sin(t * 6) * 3, 8); g.lineTo(0, 16); g.fill(); g.restore(); text(g, 'LİMAN', h.x, py + 8, 14, '#ffffff');
    for (const b of this.boats) { if (b.docked) { const k = clamp((this.time - b.dockT) / .5, 0, 1); drawAnimal(g, { id: b.id, moving: false, dir: 1 }, b.x, b.y - 26 - k * 6, .34, t, 1); } boat(g, b.x, b.y, 1, b.rot, b.c); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 664, 240, 42, 21, 'rgba(255,255,255,.88)', '#5ab8ff', 2); text(g, `LİMANDA: ${this.docked} / ${this.goal}`, 1130, 685, 17, '#1a3a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, '#3a9ad8'); boat(g, x, y + s * .06, s / 200, -.1, '#ff5a5a'); }
}
register(Boats);
