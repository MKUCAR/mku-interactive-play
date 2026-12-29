// Noktaları Birleştir — zeminde numaralı noktalar var. 1'den başlayarak sırayla noktalara bas: her basışta çizgi
// uzar. Son nokta birleşince gizli resim (yıldız, balık, ev, kalp, roket, tekne) renklenir ve canlanır. Minik: 5–6 nokta,
// sıradaki nokta parlar. Çocuk: 7–10 nokta. Yetişkin: ikişer ikişer sayma (2, 4, 6…) ya da geriye sayma.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const PICS = [
  { n: 'yıldız', c: '#ffd23a', pts: [[0, -1], [.24, -.32], [.95, -.31], [.38, .12], [.59, .81], [0, .4], [-.59, .81], [-.38, .12], [-.95, -.31], [-.24, -.32]] },
  { n: 'balık', c: '#3a9aff', pts: [[-.9, 0], [-.4, -.5], [.2, -.55], [.6, -.2], [1, -.6], [1, .6], [.6, .2], [.2, .55], [-.4, .5]] },
  { n: 'ev', c: '#ff7a5a', pts: [[-.7, .9], [-.7, -.1], [-.9, -.1], [0, -.9], [.9, -.1], [.7, -.1], [.7, .9]] },
  { n: 'kalp', c: '#ff4a7a', pts: [[0, .9], [-.6, .3], [-.92, -.2], [-.75, -.7], [-.35, -.8], [0, -.45], [.35, -.8], [.75, -.7], [.92, -.2], [.6, .3]] },
  { n: 'roket', c: '#e8e8f4', pts: [[0, -1], [.32, -.5], [.32, .4], [.6, .85], [.2, .7], [-.2, .7], [-.6, .85], [-.32, .4], [-.32, -.5]] },
  { n: 'tekne', c: '#c8743a', pts: [[-.95, .2], [-.1, .2], [-.1, -.9], [.75, .2], [.6, .75], [-.6, .75]] },
];
const NUMW = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on', 'on bir', 'on iki', 'on üç', 'on dört', 'on beş', 'on altı', 'on yedi', 'on sekiz', 'on dokuz', 'yirmi'];
const CEN = { x: 640, y: 390 }, SC = 270;

export class Dots extends Game {
  static meta = {
    id: 'dots', title: 'Noktaları Birleştir', tagline: 'Sayıları sırayla birleştir, gizli resmi bul!', category: 'Eğitim',
    color: '#5a7aff', music: 'happy', bpm: 98,
    tutorial: [
      { text: 'Birden başla', say: 'Numaralı noktalara sırayla bas: bir, iki, üç...' },
      { text: 'Resmi bul', say: 'Bütün noktalar birleşince gizli resim ortaya çıkacak!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.dots = []; this.next = 0; this.revealT = -9; this.order = PICS.map((_, i) => i).sort(() => this.random() - .5);
    this.later(.4, () => this.newRound(true));
  }
  get progress() { return (this.done + (this.dots.length ? this.next / this.dots.length * .9 : 0)) / this.goal; }
  get pads() { if (this.revealT > 0 || !this.dots.length) return []; return [this.dots[this.next]].concat(this.dots.filter((d, i) => i !== this.next)); }
  endSub() { return `${this.done} gizli resim bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newRound(first) {
    if (this.ending) return;
    const pic = PICS[this.order[this.done % PICS.length]]; this.pic = pic;
    let pts = pic.pts; if (this.profile === 'toddler' && pts.length > 6) pts = pts.filter((_, i) => i % 2 === 0);
    const mode = this.profile === 'adult' ? (this.done % 2 ? 'back' : 'two') : 'one'; this.mode = mode;
    const n = pts.length, labels = pts.map((_, i) => mode === 'two' ? (i + 1) * 2 : mode === 'back' ? n - i + 4 : i + 1);
    this.dots = pts.map(([px, py], i) => ({ x: CEN.x + px * SC, y: CEN.y + py * SC * .95, label: labels[i], i }));
    this.next = 0; this.revealT = -9; this.ask = this.time; this.lineT = this.time;
    const intro = mode === 'two' ? `İkişer ikişer say: iki, dört, altı...` : mode === 'back' ? 'Bu sefer geriye say! En büyük sayıdan başla.' : 'Birden başla, sırayla birleştir.';
    audio.say(first ? `Gizli bir resim var! ${intro}` : `Yeni resim! ${intro}`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (!this.ending && this.revealT < 0 && this.dots.length && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; audio.say(`Şimdi ${NUMW[this.dots[this.next].label]}. Parlayan noktayı bul!`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.revealT > 0 || !this.dots.length) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, nx = this.dots[this.next], d = nx && Math.hypot(ev.x - nx.x, ev.y - nx.y) < 52 * tol ? nx : this.dots.filter(d => Math.hypot(ev.x - d.x, ev.y - d.y) < 52 * tol).sort((a, b) => Math.hypot(ev.x - a.x, ev.y - a.y) - Math.hypot(ev.x - b.x, ev.y - b.y))[0]; if (!d) return true;
    if (d.i === this.next) {
      this.next++; this.hits++; this.combo++; this.score += 6 + Math.min(6, this.combo); this.lineT = this.time; this.ask = this.time; audio.sfx.pop(1 + this.next * .06); audio.say(`${NUMW[d.label][0].toLocaleUpperCase('tr-TR') + NUMW[d.label].slice(1)}!`, true);
      if (this.next >= this.dots.length) this.reveal();
    } else if (d.i < this.next) { audio.sfx.soft(); }
    else { d.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(`Bu ${NUMW[d.label]}. Şimdi ${NUMW[this.dots[this.next].label]} sırada.`, true); } }
    return true;
  }
  reveal() {
    this.revealT = this.time; this.done++; this.score += 25; audio.sfx.win(); this.fx.confetti(CEN.x, CEN.y - 100, ['#ffffff', this.pic.c, '#ffe27a'], 70);
    this.later(.6, () => audio.say(`Bir ${this.pic.n}! ${['Harika!', 'Aferin!', 'Süper!'][this.done % 3]}`, true));
    if (this.done >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün gizli resimleri buldun! Sayı ustası!', true); }); this.later(5.2, () => this.finish(true, 'SAYI USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.4, () => this.showBanner(`ETAP ${st}`, 'Yeni resim!')); }
    this.later(3.6, () => this.newRound(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#eef2ff', '#dde4ff']); g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(90,120,220,.12)'; g.lineWidth = 1; for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const D = this.dots; if (!D.length) return;
    const rk = this.revealT > 0 ? clamp((this.time - this.revealT) / .8, 0, 1) : 0;
    if (rk > 0) { const p = this.pic, bob = Math.sin(t * 3) * 8 * rk; g.save(); g.translate(0, p.n === 'roket' ? -rk * rk * 0 - bob : bob); g.globalAlpha = rk; g.fillStyle = rg(g, CEN.x - 60, CEN.y - 80, 10, CEN.x, CEN.y, SC * 1.1, ['#ffffff', p.c, shade(p.c, -.3)]); g.beginPath(); D.forEach((d, i) => i ? g.lineTo(d.x, d.y) : g.moveTo(d.x, d.y)); g.closePath(); g.fill();
      if (p.n === 'balık') { circle(g, CEN.x - .55 * SC, CEN.y - .12 * SC, 12, '#ffffff'); circle(g, CEN.x - .55 * SC, CEN.y - .12 * SC, 6, '#1a1a1a'); } if (p.n === 'ev') { rrect(g, CEN.x - 50, CEN.y + .35 * SC, 100, .55 * SC, 6, '#8a5a2a'); rrect(g, CEN.x + .3 * SC, CEN.y + .05 * SC, 60, 60, 6, '#8ad0ff'); } if (p.n === 'roket') { circle(g, CEN.x, CEN.y - .2 * SC, 30, '#8ad0ff', '#5a5a7a', 6); for (let i = 0; i < 3; i++) glow(g, CEN.x + (i - 1) * 30, CEN.y + .85 * SC, 40, '#ff9a3a', .6 * rk); }
      if (p.n === 'kalp' || p.n === 'yıldız') { circle(g, CEN.x - 40, CEN.y - 10, 9, '#3a2a2a'); circle(g, CEN.x + 40, CEN.y - 10, 9, '#3a2a2a'); g.strokeStyle = '#3a2a2a'; g.lineWidth = 5; g.beginPath(); g.arc(CEN.x, CEN.y + 20, 28, .2, Math.PI - .2); g.stroke(); }
      g.restore(); }
    // çizgiler
    g.strokeStyle = '#3a4aa8'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < this.next; i++) { const d = D[i]; i ? g.lineTo(d.x, d.y) : g.moveTo(d.x, d.y); } if (this.next >= D.length) g.lineTo(D[0].x, D[0].y); g.stroke();
    if (this.next > 0 && this.next < D.length && this.profile === 'toddler') { const a = D[this.next - 1], b = D[this.next]; g.save(); g.setLineDash([10, 12]); g.strokeStyle = 'rgba(58,74,168,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.restore(); }
    g.lineCap = 'butt';
    D.forEach((d, i) => { const done = i < this.next, nx = i === this.next && rk === 0, sh = d.shake && this.time - d.shake < .4 ? Math.sin(t * 60) * 6 : 0;
      if (nx && (this.profile !== 'adult' || (this.hintT && this.time - this.hintT < 3))) glow(g, d.x, d.y, 60, '#ffe27a', .5 + .3 * Math.sin(t * 7));
      circle(g, d.x + sh, d.y, 26, done ? '#3a4aa8' : '#ffffff', done ? '#2a3a8a' : '#3a4aa8', 4); text(g, String(d.label), d.x + sh, d.y, d.label >= 10 ? 20 : 24, done ? '#ffffff' : '#2a3a8a', { stroke: null, shadowBlur: 0 }); });
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 48, 24, 'rgba(255,255,255,.94)', '#5a7aff', 3); text(g, `RESİM: ${this.done} / ${this.goal}`, 640, 40, 21, '#1a2a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { const p = PICS[0].pts; g.strokeStyle = '#3a4aa8'; g.lineWidth = 3; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(x + a * s * .35, y + b * s * .35) : g.moveTo(x + a * s * .35, y + b * s * .35)); g.closePath(); g.stroke(); p.forEach(([a, b], i) => { if (i % 2 === 0) { circle(g, x + a * s * .35, y + b * s * .35, s * .05, '#ffffff', '#3a4aa8', 2); } }); }
}
register(Dots);
