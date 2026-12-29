// Hangisi Farklı? — sahnede aynı nesneler dizilir, biri farklıdır. Farklı olanın üstüne bas!
// Minik: 3 nesne, farklı olan bambaşka bir şey (elmaların arasında kedi). Çocuk: 4 nesne, farklı olan aynı gruptan
// (elmaların arasında armut) ya da başka renk. Yetişkin: 5 nesne, ince farklar (ters bakan hayvan, büyük/küçük), süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import { fruit } from './fruits.js';
import * as audio from '../core/audio.js';

const FR = ['apple', 'pear', 'orange', 'lemon', 'plum', 'cherry'];
const FRN = { apple: 'elma', pear: 'armut', orange: 'portakal', lemon: 'limon', plum: 'erik', cherry: 'kiraz' };

function drawObj(g, o, x, y, s, t, mood) {
  if (o.t === 'fruit') fruit(g, o.k, x, y, 1.7 * s * (o.big || 1), 0);
  else { g.save(); g.translate(x, y); g.scale(o.dir || 1, 1); drawAnimal(g, { id: o.k, moving: false, dir: 1 }, 0, 20, 1.5 * s * (o.big || 1), t, mood); g.restore(); }
}

export class OddOne extends Game {
  static meta = {
    id: 'oddone', title: 'Hangisi Farklı?', tagline: 'Hepsi aynı, biri farklı! Farklı olanı bul!', category: 'Eğitim',
    color: '#ff7a3a', music: 'happy', bpm: 98,
    tutorial: [
      { text: 'Hepsine bak', say: 'Sahnede birbirine benzeyen şeyler var. Ama biri farklı!' },
      { text: 'Farklı olana bas', say: 'Farklı olanı bul ve üstüne bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.n = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.objs = []; this.ok = -1; this.askT = 0;
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.objs.slice().sort((a, b) => b.odd - a.odd); }
  endSub() { return `${this.hits} fark bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  pick(a) { return a[Math.floor(this.random() * a.length)]; }
  next() {
    if (this.ending) return;
    const P = this.profile, useFruit = this.random() < .5;
    let base, odd, why;
    if (useFruit) {
      base = { t: 'fruit', k: this.pick(FR) };
      if (P === 'toddler') { const a = this.pick(ANIMALS); odd = { t: 'animal', k: a.id }; why = `${a.nom} meyve değil!`; }
      else if (P === 'child' || this.random() < .5) { const k = this.pick(FR.filter(f => f !== base.k)); odd = { t: 'fruit', k }; why = `O bir ${FRN[k]}, diğerleri ${FRN[base.k]}!`; }
      else { odd = { ...base, big: .62 }; why = 'O daha küçük!'; }
    } else {
      const a = this.pick(ANIMALS); base = { t: 'animal', k: a.id };
      if (P === 'toddler') { const k = this.pick(FR); odd = { t: 'fruit', k }; why = `O bir ${FRN[k]}, hayvan değil!`; }
      else if (P === 'child' || this.random() < .4) { const b = this.pick(ANIMALS.filter(x => x !== a)); odd = { t: 'animal', k: b.id }; why = `O bir ${b.nom.toLocaleLowerCase('tr-TR')}!`; }
      else if (this.random() < .5) { odd = { ...base, dir: -1 }; why = 'O öbür tarafa bakıyor!'; }
      else { odd = { ...base, big: 1.35 }; why = 'O daha büyük!'; }
    }
    const oi = Math.floor(this.random() * this.n), gap = 1080 / this.n;
    this.objs = Array.from({ length: this.n }, (_, i) => ({ ...(i === oi ? odd : base), odd: i === oi, x: 100 + gap * (i + .5), y: 420 + (i % 2 ? 40 : -10), born: this.time + i * .08 }));
    this.why = why; this.ok = -1; this.askT = this.time; this.born = this.time;
    audio.say(['Hangisi farklı?', 'Biri farklı! Bul bakalım!', 'Dikkatli bak! Hangisi farklı?'][this.hits % 3], true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.objs.length && this.ok < 0 && !this.ending && this.time - this.askT > 9) { this.askT = this.time; audio.say('Hepsine tek tek bak. Biri diğerlerine benzemiyor!', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.ok >= 0 || !this.objs.length) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, gap = 1080 / this.n, o = this.objs.find(o => Math.abs(ev.x - o.x) < gap / 2 * tol && Math.abs(ev.y - o.y) < 150 * tol);
    if (!o) return true;
    if (!o.odd) {
      o.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Bu diğerleriyle aynı. Farklı olanı bul!', true); }
      return true;
    }
    this.ok = this.time; o.win = true; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.fx.confetti(o.x, o.y - 80, ['#ff7a3a', '#ffffff', '#ffe27a'], 44);
    audio.say(`Buldun! ${this.why}`, true);
    if (this.hits >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Kartal gözlü! Bütün farkları buldun!', true); }); this.later(5, () => this.finish(true, 'KARTAL GÖZ!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Farklar inceliyor!')); }
    this.later(3, () => this.next());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#3a1a4a', '#6a2a5a', '#2a1030']); g.fillRect(0, 0, W, H);
    // perdeler
    for (const d of [-1, 1]) { const x0 = d < 0 ? 0 : W - 150; g.fillStyle = lg(g, x0, 0, x0 + 150, 0, d < 0 ? ['#a81a2a', '#e8303a', '#a81a2a'] : ['#a81a2a', '#e8303a', '#a81a2a']); g.fillRect(x0, 0, 150, H); for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x0 + 15 + i * 30, 0, 8, H); } }
    g.fillStyle = lg(g, 0, 0, 0, 80, ['#c8202a', '#8a101a']); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 60); for (let x = W; x >= 0; x -= 80) g.quadraticCurveTo(x - 40, 100, x - 80, 60); g.fill();
    // sahne zemini
    g.fillStyle = lg(g, 0, 520, 0, H, ['#a8743a', '#6a4220']); g.fillRect(0, 520, W, H - 520);
    for (let i = 0; i < 16; i++) { g.strokeStyle = 'rgba(40,20,0,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(640 + (i - 8) * 30, 520); g.lineTo(640 + (i - 8) * 120, H); g.stroke(); }
    // spot ışıkları
    for (const x of [320, 640, 960]) { g.fillStyle = rg(g, x, 560, 10, x, 560, 260, ['rgba(255,250,210,.35)', 'rgba(255,250,210,0)']); g.beginPath(); g.ellipse(x, 560, 260, 70, 0, 0, TAU); g.fill(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const x of [320, 640, 960]) { g.fillStyle = 'rgba(255,250,210,.06)'; g.beginPath(); g.moveTo(x - 30, 0); g.lineTo(x + 30, 0); g.lineTo(x + 240, 560); g.lineTo(x - 240, 560); g.fill(); }
    for (const o of this.objs) {
      const k = clamp((this.time - o.born) / .4, 0, 1); if (k <= 0) continue;
      const sh = o.shake ? Math.sin(t * 50) * 8 * o.shake : 0; if (o.shake) o.shake = Math.max(0, o.shake - .03);
      if (o.odd && this.profile === 'toddler' && this.ok < 0 && this.time - this.born > 5) glow(g, o.x, o.y, 120, '#ffffff', .35 + .2 * Math.sin(t * 5));
      if (o.win) { glow(g, o.x, o.y, 140, '#ffe27a', .55); circle(g, o.x, o.y, 120 + Math.sin(t * 6) * 4, null, '#ffe27a', 6); }
      softShadow(g, o.x, o.y + 95, 70, 14, .45, 0, 0);
      drawObj(g, o, o.x + sh, o.y + Math.sin(t * 2 + o.x) * 4, k, t, o.win ? 1 : 0);
    }
    vignette(g, .25, 420);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 100, 400, 60, 30, 'rgba(255,255,255,.94)', '#ff7a3a', 4); text(g, `HANGİSİ FARKLI?  ${this.hits} / ${this.goal}`, 640, 130, 24, '#6a2a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { fruit(g, 'apple', x - s * .26, y, s / 130, 0); fruit(g, 'apple', x, y, s / 130, 0); fruit(g, 'pear', x + s * .26, y, s / 130, 0); }
}
register(OddOne);
