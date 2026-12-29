// Uçurtma Şenliği — tepede rüzgâr esiyor, gökyüzünde uçurtmalar dans ediyor. Sorulan uçurtmaya bas: uçurtma yükselip
// gökyüzünde yıldız gibi parlar! Minik: renk sorulur (2–3 uçurtma). Çocuk: renk sorulur (4 uçurtma). Yetişkin: renk ve
// şekil birlikte sorulur (kırmızı üçgen, mavi baklava...), aynı renkte farklı şekiller vardır, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const KC = [{ c: '#e8303a', n: 'kırmızı' }, { c: '#2a7aff', n: 'mavi' }, { c: '#ffc21a', n: 'sarı' }, { c: '#2ab85a', n: 'yeşil' }, { c: '#a85aff', n: 'mor' }, { c: '#ff7a1a', n: 'turuncu' }];
const KS = [{ k: 'diamond', n: 'baklava' }, { k: 'tri', n: 'üçgen' }, { k: 'box', n: 'kare' }];
const HAND = { x: 640, y: 690 };

function kite(g, k, x, y, s, col, t, ph) {
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.6 + ph) * .12); g.scale(s, s);
  // kuyruk
  g.strokeStyle = '#5a5a6a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 60); for (let i = 1; i <= 6; i++) g.lineTo(Math.sin(t * 4 + ph + i) * 14, 60 + i * 22); g.stroke();
  for (let i = 1; i <= 5; i++) { const bx = Math.sin(t * 4 + ph + i) * 14, by = 60 + i * 22; g.fillStyle = i % 2 ? col : '#ffffff'; g.beginPath(); g.moveTo(bx - 9, by - 5); g.lineTo(bx + 9, by + 5); g.lineTo(bx + 9, by - 5); g.lineTo(bx - 9, by + 5); g.fill(); }
  const pts = k === 'diamond' ? [[0, -70], [48, -6], [0, 60], [-48, -6]] : k === 'tri' ? [[0, -66], [58, 50], [-58, 50]] : [[-46, -50], [46, -50], [46, 50], [-46, 50]];
  g.fillStyle = lg(g, -50, -60, 50, 60, [shade(col, .35), col, shade(col, -.3)]); g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.lineTo(0, 0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(60,40,20,.7)'; g.lineWidth = 3; g.beginPath(); if (k === 'box') { g.moveTo(-46, -50); g.lineTo(46, 50); g.moveTo(46, -50); g.lineTo(-46, 50); } else { g.moveTo(pts[0][0], pts[0][1]); g.lineTo(0, k === 'tri' ? 50 : 60); g.moveTo(-40, -6); g.lineTo(40, -6); } g.stroke();
  g.strokeStyle = shade(col, -.45); g.lineWidth = 3; g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.stroke();
  circle(g, -14, -12, 6, '#ffffff'); circle(g, 14, -12, 6, '#ffffff'); circle(g, -13, -11, 3, '#1a1a1a'); circle(g, 15, -11, 3, '#1a1a1a'); g.beginPath(); g.arc(0, 4, 10, .2, Math.PI - .2); g.stroke();
  g.restore();
}

export class Kites extends Game {
  static meta = {
    id: 'kites', title: 'Uçurtma Şenliği', tagline: 'Sorulan uçurtmaya bas, gökyüzüne yükselsin!', category: 'Eğitim',
    color: '#2a7aff', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Uçurtmalara bak', say: 'Rüzgâr esiyor, uçurtmalar dans ediyor!' },
      { text: 'Sorulana bas', say: 'Sorduğum uçurtmaya bas, gökyüzüne yükselsin!' },
    ],
  };
  setup() {
    this.goal = { toddler: 8, child: 12, adult: 14 }[this.profile]; this.n = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.kites = []; this.cur = null; this.soar = []; this.stars = [];
    this.later(.4, () => this.next(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { return this.cur ? this.kites.slice().sort((a, b) => (b === this.cur) - (a === this.cur)).map(k => ({ x: k.x + this.sway(k), y: k.y, k })) : []; }
  sway(k) { return Math.sin(this.time * .8 + k.ph) * 40; }
  endSub() { return `${this.hits} uçurtma yükseldi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    const cols = KC.slice().sort(() => this.random() - .5), gap = 1000 / this.n, adult = this.profile === 'adult';
    this.kites = Array.from({ length: this.n }, (_, i) => { const c = adult && i === this.n - 1 ? cols[0] : cols[i]; const sh = adult ? KS[i % 3] : KS[Math.floor(this.random() * 3)]; return { c: c.c, n: c.n, k: sh.k, x: 140 + gap * (i + .5), y: 180 + this.random() * 170, ph: this.random() * 6, s: .9 + this.random() * .2 }; });
    if (adult) { const last = this.kites[this.n - 1]; if (last.k === this.kites[0].k) last.k = KS.find(s => s.k !== this.kites[0].k).k; }
    this.cur = this.kites[Math.floor(this.random() * this.n)]; this.born = this.time; this.ask = this.time;
    audio.say(`${first ? 'Rüzgâr esiyor! ' : ''}${adult ? `${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} ${this.kn(this.cur)} uçurtmaya bas!` : `${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} uçurtmaya bas!`}`, true);
  }
  kn(k) { return k.k === 'diamond' ? 'baklava' : k.k === 'tri' ? 'üçgen' : 'kare'; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const s of this.soar) { s.t += dt; s.y -= dt * (200 + s.t * 300); }
    for (const s of this.soar) if (s.y < -150 && !s.done) { s.done = true; this.stars.push({ x: s.x, y: 40 + this.random() * 60, c: s.c, born: this.time }); }
    this.soar = this.soar.filter(s => !s.done);
    if (this.cur && !this.ending && this.time - this.ask > 9) { this.ask = this.time; audio.say(this.profile === 'adult' ? `${this.cur.n} ${this.kn(this.cur)} uçurtma hangisi?` : `${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} uçurtma nerede?`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.time - this.born < .4) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, k = this.kites.find(k => Math.hypot(ev.x - k.x - this.sway(k), ev.y - k.y - 10) < 80 * k.s * tol);
    if (!k) return true;
    if (k !== this.cur) {
      k.shake = this.time; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.profile === 'adult' ? `O ${k.n} ${this.kn(k)}. Ben ${this.cur.n} ${this.kn(this.cur)} istedim!` : `O ${k.n}. ${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} uçurtmayı bul!`, true); }
      return true;
    }
    this.kites.splice(this.kites.indexOf(k), 1); this.soar.push({ ...k, x: k.x + this.sway(k), t: 0 }); this.cur = null;
    this.hits++; this.combo++; this.score += 12 + Math.min(10, this.combo * 2); audio.sfx.whoosh(); audio.sfx.good(); this.fx.burst(k.x, k.y, { n: 18, colors: ['#ffffff', k.c, '#ffe27a'], speed: 200, life: .7, size: 6 });
    audio.say(['Yükseliyor! Vuuu!', 'Çok yükseğe uçtu!', 'Gökyüzünde yıldız oldu!'][this.hits % 3], true);
    if (this.hits >= this.goal) { this.ending = true; this.later(2, () => { audio.sfx.cheer(); audio.say('Bütün uçurtmaları uçurdun! Gökyüzü yıldız dolu!', true); }); this.later(4.6, () => this.finish(true, 'UÇURTMA USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.2, () => this.showBanner(`ETAP ${st}`, 'Rüzgâr güçleniyor!')); }
    this.later(1.6, () => this.next(false));
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#4aa8f0', '#9ad8ff', '#d8f2ff']); g.fillRect(0, 0, W, H);
    for (const [x, y, s] of [[180, 120, 1], [620, 70, .7], [1050, 140, 1.1], [400, 260, .6]]) { g.fillStyle = 'rgba(255,255,255,.85)'; for (const [dx, dy, r] of [[-44, 0, 30], [0, -18, 42], [48, 0, 32]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); g.fill(); } }
    g.fillStyle = lg(g, 0, 500, 0, H, ['#7ad05a', '#4aa83a']); g.beginPath(); g.moveTo(0, 600); g.quadraticCurveTo(320, 500, 640, 560); g.quadraticCurveTo(960, 620, W, 520); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.fillStyle = 'rgba(30,90,30,.25)'; g.beginPath(); g.moveTo(0, 660); g.quadraticCurveTo(640, 600, W, 660); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (let i = 0; i < 30; i++) { const x = (i * 97) % W, y = 600 + (i * 37) % 110; circle(g, x, y, 4, ['#ffffff', '#ffd02a', '#ff7ab0'][i % 3]); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const s of this.stars) { const a = clamp((this.time - s.born) / .5, 0, 1); glow(g, s.x, s.y, 30, s.c, .5 * a); star(g, s.x, s.y, 12 * a, s.c); }
    if (this.stars.length > 14) this.stars.shift();
    // ipler
    for (const k of this.kites) { const kx = k.x + this.sway(k); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(kx, k.y + 60 * k.s); g.quadraticCurveTo((kx + HAND.x) / 2, (k.y + HAND.y) / 2 + 80, HAND.x + (kx - HAND.x) * .05, HAND.y - 30); g.stroke(); }
    for (const k of this.kites) { const sh = k.shake && this.time - k.shake < .4 ? Math.sin(t * 60) * 6 : 0, kx = k.x + this.sway(k) + sh; if (this.profile === 'toddler' && k === this.cur && this.time - this.born > 4) glow(g, kx, k.y, 110, '#ffffff', .5 + .2 * Math.sin(t * 6)); kite(g, k.k, kx, k.y, k.s, k.c, t, k.ph); }
    for (const s of this.soar) kite(g, s.k, s.x + Math.sin(s.t * 6) * 20, s.y, s.s * (1 - Math.min(.5, s.t * .3)), s.c, t, s.ph);
    // makara tutan el
    circle(g, HAND.x, HAND.y, 34, rg(g, HAND.x - 10, HAND.y - 10, 3, HAND.x, HAND.y, 36, ['#ffe0c0', '#f0b890', '#c88a60'])); rrect(g, HAND.x - 30, HAND.y - 52, 60, 30, 12, '#c84a2a'); circle(g, HAND.x, HAND.y - 37, 8, '#ffd02a');
    if (this.cur) { rrect(g, 470, 20, 340, 56, 28, 'rgba(255,255,255,.95)', this.cur.c, 5); g.save(); g.beginPath(); g.rect(480, 24, 60, 48); g.clip(); kite(g, this.cur.k, 510, 44, .3, this.cur.c, t, 0); g.restore(); text(g, this.profile === 'adult' ? `${this.cur.n} ${this.kn(this.cur)}`.toLocaleUpperCase('tr-TR') : this.cur.n.toLocaleUpperCase('tr-TR'), 670, 48, 22, shade(this.cur.c, -.35), { stroke: null, shadowBlur: 0 }); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 96, 240, 48, 24, 'rgba(255,255,255,.9)', '#2a7aff', 3); text(g, `UÇAN: ${this.hits} / ${this.goal}`, 1130, 120, 20, '#1a3a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { kite(g, 'diamond', x - s * .14, y - s * .1, s / 330, '#e8303a', t, 0); kite(g, 'tri', x + s * .18, y - s * .02, s / 400, '#2a7aff', t, 2); }
}
register(Kites);
