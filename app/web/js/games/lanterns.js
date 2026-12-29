// Fener Şenliği (deneyim) — gece, sakin bir gölün kıyısı. Zemine basınca yerde sönük duran kağıt fenerler yanar ve
// yavaşça gökyüzüne yükselir; göl yüzeyinde yansımaları titrer. Yükselen fenerler gökte takımyıldız gibi birbirine
// ışık iplikleriyle bağlanır. Kazanma/kaybetme yok; Minik 8, Çocuk 12, Yetişkin 16 fener uçunca biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const SHORE = 520, LC = ['#ff8a3a', '#ffb03a', '#ff5a6a', '#ffd23a', '#ff7ab8'];
const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];

function lantern(g, x, y, s, c, lit, t) {
  if (lit > 0) glow(g, x, y, 70 * s, c, .55 * lit);
  g.save(); g.translate(x, y); g.scale(s, s);
  const body = lit > 0 ? lg(g, 0, -34, 0, 34, ['#fff2c8', c, shade(c, -.25)]) : lg(g, 0, -34, 0, 34, [shade(c, -.35), shade(c, -.55)]);
  g.fillStyle = body; g.beginPath(); g.moveTo(-20, -34); g.lineTo(20, -34); g.quadraticCurveTo(30, 0, 22, 30); g.lineTo(-22, 30); g.quadraticCurveTo(-30, 0, -20, -34); g.closePath(); g.fill();
  g.strokeStyle = `rgba(80,30,10,${lit > 0 ? .35 : .6})`; g.lineWidth = 1.5; for (const k of [-10, 0, 10]) { g.beginPath(); g.moveTo(k * .9, -34); g.quadraticCurveTo(k * 1.4, 0, k * 1.05, 30); g.stroke(); }
  rrect(g, -22, 28, 44, 6, 2, '#5a3a1a');
  if (lit > 0) { circle(g, 0, 24, 5 + Math.sin(t * 13 + x) * 1.2, `rgba(255,255,220,${lit})`); }
  g.restore();
}

export class Lanterns extends Game {
  static meta = {
    id: 'lanterns', title: 'Fener Şenliği', tagline: 'Fenerlere bas, yansın ve gökyüzüne yükselsin!', category: 'Deneyim',
    color: '#ffb03a', music: 'calm', bpm: 70,
    tutorial: [
      { text: 'Fenere bas', say: 'Kıyıdaki fenerlere bas. Fener yanar ve gökyüzüne uçar!' },
      { text: 'Gökyüzünü süsle', say: 'Fenerler gökte birbirine bağlanıp yıldız resmi yapar.' },
    ],
  };
  setup() {
    this.goal = { toddler: 8, child: 12, adult: 16 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.flown = 0; this.sky = []; this.ground = [];
    for (let i = 0; i < 6; i++) this.addGround(i);
  }
  addGround(i) { let x, y; for (let k = 0; k < 30; k++) { x = 120 + this.random() * 1040; y = SHORE + 50 + this.random() * 130; if (!this.ground.some(o => Math.hypot(o.x - x, o.y - y) < 150)) break; } this.ground.push({ x, y, c: LC[(this.seq = (this.seq || 0) + 1) % LC.length], born: this.time }); }
  get progress() { return this.flown / this.goal; }
  get spots() { return this.ground.map(o => ({ x: o.x, y: o.y })); }
  endSub() { return `${this.flown} fener gökyüzüne uçtu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  light(o) {
    this.ground.splice(this.ground.indexOf(o), 1); const n = this.flown++; this.hits++; this.score += 5;
    const tx = 120 + this.random() * 1040, ty = 70 + this.random() * 260;
    this.sky.push({ x: o.x, y: o.y, x0: o.x, y0: o.y, tx, ty, c: o.c, t0: this.time, ph: this.random() * TAU });
    audio.noteOn('ln' + n, SCALE[n % SCALE.length], .07, 'bell'); this.later(.9, () => audio.noteOff('ln' + n)); this.fx.burst(o.x, o.y - 10, { n: 10, colors: ['#fff2c8', o.c], speed: 90, life: .5, size: 3 });
    if (this.time - this.talkT > 4 && this.flown % 3 === 0) { this.talkT = this.time; this.later(.3, () => audio.say(['Fener uçuyor!', 'Gökyüzü ışıl ışıl!', 'Ne güzel bir fener!'][(this.flown / 3) % 3 | 0], true)); }
    if (this.flown >= this.goal) { this.ending = true; this.later(3.5, () => { audio.sfx.cheer(); audio.say('Bütün fenerler gökyüzünde! Ne güzel bir şenlik!', true); }); this.later(7, () => this.finish(true, 'FENER ŞENLİĞİ!')); return; }
    this.later(1.2, () => { if (!this.ending) this.addGround(); });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.feet() || []) for (const o of this.ground.slice()) if (Math.hypot(f.x - o.x, f.y - o.y) < 70 && this.time - o.born > .5) this.light(o);
    for (const s of this.sky) { const k = clamp((this.time - s.t0) / 6, 0, 1), e = 1 - Math.pow(1 - k, 2); s.x = s.x0 + (s.tx - s.x0) * e + Math.sin(this.time * .8 + s.ph) * 10; s.y = s.y0 + (s.ty - s.y0) * e + Math.cos(this.time * .6 + s.ph) * 6; s.k = k; }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    const tol = ev.source === 'camera' ? 1.3 : 1, o = this.ground.filter(o => Math.hypot(ev.x - o.x, ev.y - o.y) < 80 * tol).sort((a, b) => Math.hypot(ev.x - a.x, ev.y - a.y) - Math.hypot(ev.x - b.x, ev.y - b.y))[0];
    if (o && !this.ending) this.light(o); else audio.sfx.soft();
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 420, ['#0a0a2a', '#1a1a4a', '#3a2a5a']); g.fillRect(0, 0, W, 420);
    let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 160; i++) circle(g, r() * W, r() * 380, .5 + r() * 1.3, `rgba(255,255,255,${.3 + r() * .6})`);
    circle(g, 1080, 90, 36, '#fff8e0'); glow(g, 1080, 90, 90, '#fff8e0', .3);
    g.fillStyle = '#141432'; g.beginPath(); g.moveTo(0, 420); for (let x = 0; x <= W; x += 20) g.lineTo(x, 380 - Math.abs(Math.sin(x * .004)) * 60 - Math.sin(x * .02) * 8); g.lineTo(W, 420); g.fill();
    g.fillStyle = lg(g, 0, 400, 0, SHORE, ['#1a1a48', '#2a2a5a']); g.fillRect(0, 400, W, SHORE - 400);
    g.fillStyle = lg(g, 0, SHORE, 0, H, ['#2a2438', '#1a1828']); g.fillRect(0, SHORE, W, H - SHORE);
    for (let i = 0; i < 120; i++) circle(g, r() * W, SHORE + 10 + r() * (H - SHORE), 1 + r() * 2, 'rgba(120,110,140,.3)');
    for (let i = 0; i < 10; i++) { const x = r() * W; for (let k = 0; k < 4; k++) { g.strokeStyle = '#2a3a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + k * 6, SHORE + 6); g.lineTo(x + k * 6 + (k - 1.5) * 5, SHORE - 30 - k * 6); g.stroke(); } }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // ışık iplikleri
    const done = this.sky.filter(s => s.k >= 1); g.strokeStyle = 'rgba(255,220,150,.28)'; g.lineWidth = 1.5; for (let i = 1; i < done.length; i++) { g.beginPath(); g.moveTo(done[i - 1].x, done[i - 1].y); g.lineTo(done[i].x, done[i].y); g.stroke(); }
    // göl yansıması
    g.save(); g.beginPath(); g.rect(0, 400, W, SHORE - 400); g.clip(); g.globalAlpha = .45;
    for (const s of this.sky) { const ry = 400 + (400 - s.y) * .3; if (ry < SHORE) { glow(g, s.x + Math.sin(t * 3 + s.ph) * 4, ry, 30, s.c, .5); ellipse(g, s.x + Math.sin(t * 3 + s.ph) * 4, ry, 8, 3, '#fff2c8'); } }
    g.globalAlpha = 1; g.strokeStyle = 'rgba(180,180,255,.1)'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { const y = 410 + i * 9, x = ((i * 173 + t * 20) % (W + 200)) - 100; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 80, y); g.stroke(); }
    g.restore();
    for (const s of this.sky) lantern(g, s.x, s.y, 1 - .45 * (s.k || 0), s.c, 1, t);
    for (const o of this.ground) { const k = clamp((this.time - o.born) / .5, 0, 1); if (this.profile === 'toddler') glow(g, o.x, o.y, 70, '#ffffff', .15 + .1 * Math.sin(t * 4)); ellipse(g, o.x, o.y + 34, 26, 7, 'rgba(0,0,0,.35)'); lantern(g, o.x, o.y + (1 - k) * 20, 1.1 * k, o.c, 0, t); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 664, 240, 42, 21, 'rgba(20,20,50,.8)', '#ffb03a', 2); text(g, `FENER: ${this.flown} / ${this.goal}`, 1130, 685, 17, '#ffe8b0', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, '#1a1a4a'); lantern(g, x - s * .12, y + s * .08, s / 260, '#ff8a3a', 1, t); lantern(g, x + s * .16, y - s * .14, s / 380, '#ffd23a', 1, t); }
}
register(Lanterns);
