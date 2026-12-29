// Patpat Naylon (deneyim) — zemin kocaman, parlak bir balonlu naylon! Basılan her kabarcık "pat" diye patlar,
// içinden bir renk damlası çıkar ve naylonun altındaki gizli resim (gökkuşağı, deniz, gece) renk renk belirir.
// Ayakla yürüyünce yol boyunca kabarcıklar patlar. Kazanma/kaybetme yok; resmin Minik %45, Çocuk %60, Yetişkin
// %75'i açılınca biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const R = 34, DX = R * 2.1, DY = R * 1.82;
const PICS = ['rainbow', 'sea', 'night'];

export class Bubblewrap extends Game {
  static meta = {
    id: 'bubblewrap', title: 'Patpat Naylon', tagline: 'Kabarcıklara bas, pat pat patlat; gizli resmi aç!', category: 'Deneyim',
    color: '#5ad8ff', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Kabarcığa bas', say: 'Kabarcıklara bas, pat pat patlasın!' },
      { text: 'Resmi aç', say: 'Patlayan kabarcıkların altından gizli bir resim çıkıyor!' },
    ],
  };
  setup() {
    this.need = { toddler: .45, child: .6, adult: .75 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.popped = 0; this.pic = PICS[Math.floor(this.random() * PICS.length)]; this.drops = [];
    this.cells = []; for (let r = 0; r * DY < H + R; r++) for (let c = 0; c * DX < W + R; c++) this.cells.push({ x: c * DX + (r % 2 ? DX / 2 : 0) + 10, y: r * DY + 30, p: 0, t: -9 });
    this.total = this.cells.length; this.marks = [.25, .5, .75].map(f => f * this.need);
  }
  get progress() { return this.popped / this.total / this.need; }
  get spots() { const c = this.cells.filter(c => !c.p); if (!c.length) return []; const m = c.reduce((a, b) => (Math.abs(b.x - 640) + Math.abs(b.y - 380) < Math.abs(a.x - 640) + Math.abs(a.y - 380) ? b : a)); return [m]; }
  endSub() { return `${this.popped} kabarcık patladı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  pop(x, y, rad) {
    let n = 0; for (const c of this.cells) if (!c.p && Math.hypot(c.x - x, c.y - y) < rad) { c.p = 1; c.t = this.time; n++; this.popped++; if (this.drops.length < 60) this.drops.push({ x: c.x, y: c.y, t: this.time, c: this.colorAt(c.x, c.y) }); }
    if (n) { audio.sfx.pop(.8 + this.random() * .6); if (n > 2) this.later(.05, () => audio.sfx.pop(1.2)); this.hits++; this.score += n; this.check(); }
    return n;
  }
  check() {
    const f = this.popped / this.total; while (this.marks.length && f >= this.marks[0]) { this.marks.shift(); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(['Resim görünmeye başladı!', 'Pat pat pat! Ne eğlenceli!', 'Az kaldı, resim neredeyse tamam!'][2 - this.marks.length], true); } }
    if (!this.ending && f >= this.need) { this.ending = true; for (const c of this.cells) if (!c.p) { c.p = 1; c.t = this.time + this.random() * 1.2; } this.later(1.6, () => { audio.sfx.cheer(); audio.say({ rainbow: 'Altından kocaman bir gökkuşağı çıktı!', sea: 'Altından masmavi bir deniz çıktı!', night: 'Altından yıldızlı bir gece çıktı!' }[this.pic], true); }); this.later(5, () => this.finish(true, 'PAT PAT USTASI!')); }
  }
  colorAt(x, y) { if (this.pic === 'rainbow') { const d = Math.hypot(x - 640, y - 760); return ['#ff3a3a', '#ff8a1a', '#ffd23a', '#3ac85a', '#3a9aff', '#8a5aff'][clamp(Math.floor((d - 260) / 70), 0, 5)]; } if (this.pic === 'sea') return y < 300 ? '#ffd23a' : '#3ab8e8'; return y < 500 ? '#ffe27a' : '#5a3aa8'; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    (this.feet() || []).forEach(f => this.pop(f.x, f.y, 60));
    this.drops = this.drops.filter(d => this.time - d.t < .6);
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.pop(ev.x, ev.y, 38); return true; }
    if (ev.kind !== 'down') return true;
    if (!this.pop(ev.x, ev.y, ev.source === 'camera' ? 70 : 52)) audio.sfx.soft();
    return true;
  }
  sprite() {
    if (this._spr) return this._spr; const c = document.createElement('canvas'); c.width = c.height = R * 2 + 8; const g = c.getContext('2d'), x = R + 4, y = R + 4; this._spr = c;
    g.fillStyle = 'rgba(215,240,255,.93)'; g.beginPath(); g.arc(x, y, R + 2, 0, TAU); g.fill();
    circle(g, x, y, R, rg(g, x - R * .35, y - R * .4, 2, x, y, R, ['#ffffff', '#e8f6ff', '#b8d8f0']));
    ellipse(g, x - R * .35, y - R * .4, R * .28, R * .16, 'rgba(255,255,255,.95)', -.6); return c;
  }
  picture() {
    if (this._pic) return this._pic; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._pic = c;
    if (this.pic === 'rainbow') { g.fillStyle = lg(g, 0, 0, 0, H, ['#8ad8ff', '#d8f4ff']); g.fillRect(0, 0, W, H); ['#ff3a3a', '#ff8a1a', '#ffd23a', '#3ac85a', '#3a9aff', '#8a5aff'].forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 70; g.beginPath(); g.arc(640, 760, 295 + i * 70, Math.PI, TAU); g.stroke(); }); for (const [x, y] of [[200, 600], [1080, 610]]) for (const [dx, r] of [[-50, 50], [0, 70], [55, 52]]) circle(g, x + dx, y, r, '#ffffff'); circle(g, 1120, 110, 60, '#ffe27a'); }
    if (this.pic === 'sea') { g.fillStyle = lg(g, 0, 0, 0, 300, ['#ffb86a', '#ffe8a8']); g.fillRect(0, 0, W, 300); circle(g, 640, 290, 90, '#ffd23a'); g.fillStyle = lg(g, 0, 290, 0, H, ['#3ab8e8', '#1a5aa8']); g.fillRect(0, 290, W, H); for (let i = 0; i < 10; i++) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 4; g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, 340 + i * 40 + Math.sin(x * .02 + i) * 8); g.stroke(); } for (const [x, y, c] of [[300, 520, '#ff8a3a'], [900, 600, '#ffd23a'], [620, 450, '#ff5a8a']]) { ellipse(g, x, y, 40, 22, c); g.fillStyle = c; g.beginPath(); g.moveTo(x - 34, y); g.lineTo(x - 64, y - 20); g.lineTo(x - 64, y + 20); g.fill(); circle(g, x + 20, y - 6, 5, '#ffffff'); circle(g, x + 21, y - 6, 2.5, '#1a1a1a'); } }
    if (this.pic === 'night') { g.fillStyle = lg(g, 0, 0, 0, H, ['#0a0a3a', '#3a2a7a']); g.fillRect(0, 0, W, H); let sd = 4; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 60; i++) star(g, r() * W, r() * 480, 5 + r() * 9, '#ffe27a'); circle(g, 1000, 150, 80, '#fff8d8'); circle(g, 1040, 130, 74, '#0a0a3a'); g.fillStyle = '#1a1a3a'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 40) g.lineTo(x, 560 - Math.abs(Math.sin(x * .005)) * 100); g.lineTo(W, H); g.fill(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.picture(), 0, 0);
    for (const c of this.cells) {
      const age = this.time - c.t;
      if (c.p && age >= 0) { if (age < .3) { const k = age / .3; g.strokeStyle = `rgba(255,255,255,${1 - k})`; g.lineWidth = 3; g.beginPath(); g.arc(c.x, c.y, R * (1 + k * .6), 0, TAU); g.stroke(); } g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(c.x - R * .5, c.y - R * .2); g.lineTo(c.x + R * .1, c.y + R * .1); g.lineTo(c.x + R * .5, c.y - R * .3); g.stroke(); continue; }
      g.drawImage(this.sprite(), c.x - R - 4, c.y - R - 4);
    }
    for (const d of this.drops) { const k = (this.time - d.t) / .6; circle(g, d.x, d.y - k * 30, 10 * (1 - k), d.c); }
    if (this.profile === 'toddler' && !this.ending) { const s = this.spots[0]; if (s) glow(g, s.x, s.y, 60, '#ffe27a', .35 + .2 * Math.sin(t * 5)); }
    if (this.status === 'running' || this.status === 'countdown') { const f = clamp(this.popped / this.total / this.need, 0, 1); rrect(g, 440, 668, 400, 36, 18, 'rgba(255,255,255,.9)', '#5ad8ff', 2); rrect(g, 446, 674, 388 * f, 24, 12, lg(g, 446, 0, 834, 0, ['#5ad8ff', '#ff8ac0'])); text(g, 'RESİM', 640, 686, 16, '#1a3a5a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const bx = x - s * .27 + c * s * .27 + (r % 2 ? s * .06 : 0), by = y - s * .25 + r * s * .25; if ((r + c) % 3 === 1) circle(g, bx, by, s * .1, '#ff8ac0'); else { circle(g, bx, by, s * .11, '#e8f6ff'); circle(g, bx - s * .03, by - s * .03, s * .03, '#ffffff'); } } }
}
register(Bubblewrap);
