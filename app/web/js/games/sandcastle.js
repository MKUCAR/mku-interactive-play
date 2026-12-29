// Kumdan Kale — sahilde kumdan kale yapıyoruz! Kovalarla kat kat kule dik: en büyük kova en alta, sonra daha küçüğü...
// Sıradaki (kalan en büyük) kovaya bas, kum kalıbı kuleye oturur. Kule bitince tepesine bayrak dikilir.
// Minik: 2 kat. Çocuk: 3 kat. Yetişkin: 4 kat ve iki kule, karışık renkli kovalar, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const BC = ['#ff5a5a', '#2a9aff', '#ffc21a', '#3ac86a', '#ff7ac0'];
const SZ = [1, .8, .62, .48];
const GROUND = 470;

function bucket(g, x, y, s, col, hl) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (hl) glow(g, 0, 0, 110, '#ffffff', .5);
  g.fillStyle = lg(g, -60, 0, 60, 0, [shade(col, -.25), shade(col, .3), col, shade(col, -.3)]); g.beginPath(); g.moveTo(-60, -50); g.lineTo(60, -50); g.lineTo(46, 50); g.lineTo(-46, 50); g.closePath(); g.fill();
  ellipse(g, 0, -50, 60, 14, shade(col, -.35)); ellipse(g, 0, -50, 52, 10, lg(g, 0, -60, 0, -40, ['#f0d498', '#d8b070']));
  rrect(g, -60, -40, 120, 10, 4, shade(col, .15)); g.strokeStyle = '#5a5a6a'; g.lineWidth = 4; g.beginPath(); g.arc(0, -50, 64, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(-44, -34); g.lineTo(-34, -34); g.lineTo(-30, 40); g.lineTo(-38, 40); g.fill();
  g.restore();
}
function sandBlock(g, x, y, s, t) {
  // kova kalıbından çıkmış kum kat: tabanı y'de
  const wb = 92 * s, wt = 120 * s, h = 100 * s;
  g.fillStyle = lg(g, x - wt / 2, 0, x + wt / 2, 0, ['#c89a58', '#f0d498', '#e0bc78', '#b88a48']); g.beginPath(); g.moveTo(x - wb / 2, y - h); g.lineTo(x + wb / 2, y - h); g.lineTo(x + wt / 2, y); g.lineTo(x - wt / 2, y); g.closePath(); g.fill();
  // mazgallar
  const n = 4, cw = wb / (n * 2 - 1); g.fillStyle = '#e8c888'; for (let i = 0; i < n; i++) g.fillRect(x - wb / 2 + i * cw * 2, y - h - 16 * s, cw, 16 * s);
  g.fillStyle = 'rgba(120,80,30,.25)'; for (let i = 0; i < 6; i++) circle(g, x - wb / 3 + (i * 37 % 60) * s, y - h * .3 - (i * 23 % 50) * s, 2.5, 'rgba(120,80,30,.3)');
  g.strokeStyle = 'rgba(120,80,30,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - wt / 2 + 6, y - h * .4); g.lineTo(x + wt / 2 - 6, y - h * .4); g.stroke();
  rrect(g, x - 10 * s, y - 34 * s, 20 * s, 30 * s, 10 * s, 'rgba(90,60,20,.45)');
}
function flag(g, x, y, col, t) { g.strokeStyle = '#6a4a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 70); g.stroke(); g.fillStyle = col; g.beginPath(); g.moveTo(x, y - 70); g.quadraticCurveTo(x + 24, y - 64 + Math.sin(t * 6) * 4, x + 44, y - 58); g.quadraticCurveTo(x + 24, y - 50 + Math.sin(t * 6 + 1) * 4, x, y - 44); g.fill(); }

export class Sandcastle extends Game {
  static meta = {
    id: 'sandcastle', title: 'Kumdan Kale', tagline: 'Büyükten küçüğe kova kova kule dik, kaleyi tamamla!', category: 'Eğitim',
    color: '#e0bc78', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Büyükten başla', say: 'Kumdan kale yapıyoruz! En büyük kova en alta gelir.' },
      { text: 'Sıradaki kovaya bas', say: 'Kalan en büyük kovaya bas, kum kuleye otursun. Sonra bayrağı dikeriz!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 5 }[this.profile];
    this.levels = { toddler: 2, child: 3, adult: 4 }[this.profile]; this.towers = this.profile === 'adult' ? 2 : 1;
    this.duration = this.profile === 'adult' ? 160 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.built = 0; this.items = []; this.stack = []; this.fly = null; this.flags = -1;
    this.later(.4, () => this.newCastle(true));
  }
  get progress() { return (this.built + this.stackN() / (this.levels * this.towers) * .9) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  stackN() { return this.stack.reduce((s, a) => s + a.length, 0); }
  get tw() { return this.stack.findIndex(a => a.length < this.levels); }
  get needSize() { const i = this.tw; return i < 0 ? -1 : this.stack[i].length; }
  endSub() { return `${this.built} kale yapıldı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newCastle(first) {
    if (this.ending) return;
    this.stack = Array.from({ length: this.towers }, () => []); this.fly = null; this.flags = -1; this.born = this.time; this.ask = this.time;
    this.tx = this.towers === 1 ? [640] : [520, 760];
    const list = []; for (let k = 0; k < this.towers; k++) for (let i = 0; i < this.levels; i++) list.push(i);
    const spots = [[150, 560], [330, 640], [950, 640], [1130, 560], [150, 680], [1130, 680], [560, 660], [740, 660]].sort(() => this.random() - .5);
    this.items = list.map((i, j) => ({ sz: i, c: BC[Math.floor(this.random() * BC.length)], x: spots[j][0], y: spots[j][1] }));
    this.sortItems();
    audio.say(first ? 'Kumdan kale yapalım! En büyük kovaya bas.' : ['Yeni bir kale! Yine en büyükten başla.', 'Dalga eski kaleyi götürdü! Yenisini yapalım.'][this.built % 2], true);
  }
  sortItems() { const n = this.needSize; this.items.sort((a, b) => (b.sz === n) - (a.sz === n)); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) { this.fly.t = Math.min(1, this.fly.t + dt * 2.2); if (this.fly.t >= 1) { const f = this.fly; this.fly = null; this.stack[f.tw].push(f.sz); audio.sfx.dirt ? audio.sfx.dirt() : audio.sfx.hit(); this.fx.burst(this.tx[f.tw], this.levelY(f.tw, f.sz) - 20, { n: 16, colors: ['#f0d498', '#e0bc78', '#c89a58'], speed: 160, life: .6, size: 5, gravity: 300 }); this.afterPlace(); } }
    if (this.needSize >= 0 && !this.fly && !this.ending && this.time - this.ask > 9) { this.ask = this.time; audio.say('Kalan en büyük kova hangisi?', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.built >= 3, 'SÜRE BİTTİ!');
  }
  levelY(tw, sz) { let y = GROUND; for (let i = 0; i < sz; i++) y -= 100 * SZ[i] + 4; return y; }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.fly || this.needSize < 0 || this.time - this.born < .5) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, it = this.items.slice().sort((a, b) => Math.hypot(ev.x - a.x, ev.y - a.y) - Math.hypot(ev.x - b.x, ev.y - b.y))[0];
    if (!it || Math.hypot(ev.x - it.x, ev.y - it.y) > 90 * tol) return true;
    if (it.sz !== this.needSize) {
      it.shake = this.time; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(it.sz > this.needSize ? 'Bu kova küçük! Önce daha büyüğünü koy.' : 'Bu kova çok büyük, üstte duramaz!', true); }
      return true;
    }
    this.items.splice(this.items.indexOf(it), 1); this.fly = { sz: it.sz, c: it.c, x: it.x, y: it.y, tw: this.tw, t: 0 };
    this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.whoosh();
    return true;
  }
  afterPlace() {
    if (this.needSize >= 0) { this.sortItems(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(['Pof! Şimdi daha küçüğü!', 'Çok güzel oturdu!', 'Kule yükseliyor!'][this.hits % 3], true); } this.ask = this.time; return; }
    this.flags = this.time; this.built++; this.score += 35; audio.sfx.win(); this.fx.confetti(640, 200, ['#ff5a5a', '#ffd21a', '#2a9aff', '#ffffff'], 60);
    audio.say(['Kale tamam! Bayrak dalgalanıyor!', 'Harika bir kumdan kale!', 'Kalenin kralı sensin!'][this.built % 3], true);
    if (this.built >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün kaleleri yaptın! Sahilin en iyi kale ustası!', true); }); this.later(5, () => this.finish(true, 'KALE USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.built / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni kale!')); }
    this.later(2.2, () => { this.wave = this.time; audio.sfx.splash(); }); this.later(3.4, () => this.newCastle(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 220, ['#5ab8ff', '#c8ecff']); g.fillRect(0, 0, W, 220);
    circle(g, 1120, 80, 44, '#fff2a0'); glow(g, 1120, 80, 120, '#fff6c0', .6);
    g.fillStyle = lg(g, 0, 200, 0, 300, ['#2a9ad8', '#5ac8e8']); g.fillRect(0, 200, W, 100);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; for (let i = 0; i < 20; i++) { const x = (i * 97) % W, y = 215 + (i * 31) % 70; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 18, y - 5, x + 36, y); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(0, 300); for (let x = 0; x <= W; x += 40) g.lineTo(x, 296 + Math.sin(x * .05) * 6); g.lineTo(W, 312); g.lineTo(0, 312); g.fill();
    g.fillStyle = lg(g, 0, 300, 0, H, ['#f4dca0', '#e8c888', '#d8b070']); g.fillRect(0, 308, W, H - 308);
    let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) circle(g, r() * W, 310 + r() * 410, 1 + r() * 1.5, `rgba(${150 + r() * 60},${110 + r() * 40},60,.35)`);
    for (const [x, y] of [[90, 400], [1200, 430], [420, 700]]) { g.fillStyle = '#ffb0a0'; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 5; i++) g.arc(x, y, 14, Math.PI + i * .3, Math.PI + i * .3 + .2); g.fill(); ellipse(g, x, y, 16, 10, '#ffc8b8'); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (let k = 0; k < this.towers && k < this.stack.length; k++) {
      const x = this.tx[k]; softShadow(g, x + 10, GROUND + 6, 80, 12, .3, 0, 0);
      for (let i = 0; i < this.stack[k].length; i++) sandBlock(g, x, this.levelY(k, i), SZ[i], t);
      const n = this.stack[k].length; if (!this.fly && this.tw === k && n < this.levels) { g.save(); g.globalAlpha = .25 + .1 * Math.sin(t * 5); g.setLineDash([8, 8]); g.strokeStyle = '#ffffff'; g.lineWidth = 3; const yb = this.levelY(k, n), s = SZ[n]; g.strokeRect(x - 60 * s, yb - 100 * s, 120 * s, 100 * s); g.restore(); }
      if (this.flags >= 0) flag(g, x, this.levelY(k, this.levels) - 14, ['#ff3a4a', '#2a8aff'][k], t);
    }
    if (this.fly) { const f = this.fly, e = f.t * f.t * (3 - 2 * f.t), tx = this.tx[f.tw], ty = this.levelY(f.tw, f.sz) - 100 * SZ[f.sz] - 30; const x = f.x + (tx - f.x) * e, y = f.y + (ty - f.y) * e - Math.sin(f.t * Math.PI) * 120; g.save(); g.translate(x, y); g.rotate(e * Math.PI); bucket(g, 0, 0, SZ[f.sz], f.c, false); g.restore(); }
    if (this.wave && this.time - this.wave < 1.2) { const k = (this.time - this.wave) / 1.2; g.fillStyle = `rgba(120,200,240,${.6 * Math.sin(k * Math.PI)})`; g.fillRect(0, 300, W, 260 * Math.sin(k * Math.PI)); }
    for (const it of this.items) { const sh = it.shake && this.time - it.shake < .4 ? Math.sin(t * 60) * 6 : 0, hl = it.sz === this.needSize && !this.fly && (this.profile === 'toddler' ? this.time - this.ask > 4 : this.profile === 'child' && this.time - this.ask > 7); softShadow(g, it.x, it.y + 50 * SZ[it.sz], 60 * SZ[it.sz], 9, .3, 0, 0); bucket(g, it.x + sh, it.y, SZ[it.sz], it.c, hl); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 52, 26, 'rgba(255,255,255,.94)', '#e0bc78', 4); text(g, this.flags >= 0 ? `KALE TAMAM! ${this.built} / ${this.goal}` : `KAT ${this.stackN()} / ${this.levels * this.towers}  ·  KALE ${this.built + 1}/${this.goal}`, 640, 46, 21, '#6a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { const k = s / 300; sandBlock(g, x, y + s * .3, k, t); sandBlock(g, x, y + s * .3 - 104 * k, k * .7, t); flag(g, x, y + s * .3 - 104 * k - 70 * k - 14 * k, '#ff3a4a', t); }
}
register(Sandcastle);
