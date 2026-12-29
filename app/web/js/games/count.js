// Kaç Tane? — piknik örtüsünde birkaç meyve durur. Ses sorar: "Kaç elma var?" Saymak için meyvelere tek tek
// basılabilir (her basışta sayı söylenir). Sonra alttaki doğru sayı kartına bas. Minik: 1–3, sayı kartları 3.
// Çocuk: 1–5. Yetişkin: 3–9 ve iki tür meyve karışık ("Kaç armut var?"), yanlış kart puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import { fruit } from './fruits.js';
import * as audio from '../core/audio.js';

const KINDS = [{ k: 'apple', n: 'elma' }, { k: 'pear', n: 'armut' }, { k: 'orange', n: 'portakal' }, { k: 'plum', n: 'erik' }, { k: 'cherry', n: 'kiraz' }];
const NUM = ['Sıfır', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz'];
const CC = ['#ff5a5a', '#ff9a2a', '#ffd02a', '#5ac85a', '#2aa8ff', '#a85aff', '#ff5aa8', '#3ac8c8', '#c87a3a'];

export class Count extends Game {
  static meta = {
    id: 'count', title: 'Kaç Tane?', tagline: 'Meyveleri say, doğru sayı kartına bas!', category: 'Eğitim',
    color: '#5ac85a', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Meyveleri say', say: 'Örtünün üstündeki meyveleri say. İstersen her birine basarak say!' },
      { text: 'Doğru sayıya bas', say: 'Kaç tane olduğunu bulunca alttaki doğru sayı kartına bas.' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 8, adult: 10 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.fr = []; this.cards = []; this.task = null; this.prevN = 0; this.ok = -1;
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.cards; }
  endSub() { return `${this.hits} doğru sayı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() {
    if (this.ending) return;
    const [lo, hi] = { toddler: [1, 3], child: [1, 5], adult: [3, 9] }[this.profile];
    let n; do { n = lo + Math.floor(this.random() * (hi - lo + 1)); } while (n === this.prevN); this.prevN = n;
    const K = KINDS[Math.floor(this.random() * KINDS.length)], other = this.profile === 'adult' ? KINDS.filter(x => x !== K)[Math.floor(this.random() * 4)] : null;
    const extra = other ? 1 + Math.floor(this.random() * 3) : 0, tot = n + extra;
    const spots = []; for (let i = 0; i < tot; i++) { let p, tries = 0; do { p = { x: 300 + this.random() * 680, y: 210 + this.random() * 250 }; tries++; } while (tries < 60 && spots.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 105)); spots.push(p); }
    this.fr = spots.map((p, i) => ({ ...p, k: i < n ? K.k : other.k, rot: (this.random() - .5) * .6, born: this.time + i * .08, counted: 0 }));
    this.counter = 0;
    const nc = this.profile === 'toddler' ? 3 : this.profile === 'child' ? 5 : 5;
    let opts = [n], tries = 0; while (opts.length < nc) { tries++; const v = tries < 40 ? Math.max(1, Math.min(9, n + Math.floor(this.random() * 7) - 3)) : 1 + Math.floor(this.random() * 9); if (!opts.includes(v)) opts.push(v); }
    opts.sort((a, b) => a - b); const gap = 1000 / nc;
    this.cards = opts.map((v, i) => ({ v, x: 140 + gap * (i + .5), y: 620, r: 70 }));
    this.task = { K, n, askT: this.time, born: this.time }; this.ok = -1;
    audio.say(`Kaç ${K.n} var? Say bakalım!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.task && this.ok < 0 && !this.ending && this.time - this.task.askT > 10) { this.task.askT = this.time; audio.say(`Kaç ${this.task.K.n} var? Doğru sayıya bas.`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.task || this.ok >= 0) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1;
    const c = this.cards.find(c => Math.hypot(ev.x - c.x, ev.y - c.y) < c.r * tol);
    if (c) {
      if (c.v !== this.task.n) {
        c.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
        if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${NUM[c.v]} değil. Meyvelere basarak birlikte sayalım!`, true); }
        return true;
      }
      this.ok = this.time; c.win = true; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
      audio.sfx.good(); this.fx.confetti(c.x, c.y - 60, ['#5ac85a', '#ffffff', '#ffe27a'], 40);
      audio.say(`Evet! ${NUM[this.task.n]} ${this.task.K.n} var!`, true);
      if (this.hits >= this.goal) { this.ending = true; this.later(2, () => { audio.sfx.cheer(); audio.say('Harika saydın! Sayı ustasısın!', true); }); this.later(4.6, () => this.finish(true, 'SAYI USTASI!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, 'Daha çok meyve!')); }
      this.later(2.6, () => this.next());
      return true;
    }
    const f = this.fr.find(f => Math.hypot(ev.x - f.x, ev.y - f.y) < 55 * tol && f.k === this.task.K.k && !f.counted);
    if (f) { this.counter++; f.counted = this.counter; audio.sfx.pop(1 + this.counter * .05); audio.say(`${NUM[this.counter]}!`, true); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('grass', W, H, { uA: [.25, .45, .14], uB: [.55, .74, .3], uSoil: [.3, .22, .12], uStripe: .05, uStripeW: 140, uDry: .2, uDensity: 1 }, null, 444), 0, 0, W, H);
    softShadow(g, 650, 350, 420, 190, .4, 0, 0);
    g.save(); g.translate(640, 335); g.rotate(-.02);
    rrect(g, -400, -175, 800, 350, 18, '#ffffff');
    g.save(); g.beginPath(); g.roundRect(-400, -175, 800, 350, 18); g.clip(); for (let i = -10; i < 10; i++) { g.fillStyle = 'rgba(230,60,60,.55)'; g.fillRect(i * 50, -175, 25, 350); g.fillRect(-400, -175 + (i + 10) * 50, 800, 25); } g.restore();
    g.restore();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const T = this.task;
    for (const f of this.fr) {
      const k = clamp((this.time - f.born) / .35, 0, 1); if (k <= 0) continue;
      softShadow(g, f.x + 4, f.y + 28, 30, 9, .35, 0, 0);
      if (f.counted) glow(g, f.x, f.y, 60, '#fff6a0', .45);
      fruit(g, f.k, f.x, f.y, 1.25 * k, f.rot);
      if (f.counted) { circle(g, f.x + 28, f.y - 30, 17, '#2a8a3a', '#ffffff', 3); text(g, String(f.counted), f.x + 28, f.y - 29, 20, '#ffffff', { stroke: null, shadowBlur: 0 }); }
    }
    for (const c of this.cards) {
      const sh = c.shake ? Math.sin(t * 50) * 7 * c.shake : 0; if (c.shake) c.shake = Math.max(0, c.shake - .03);
      const col = CC[c.v - 1];
      if (T && c.v === T.n && this.profile === 'toddler' && this.ok < 0 && this.time - T.born > 6) glow(g, c.x, c.y, 100, '#ffffff', .4 + .2 * Math.sin(t * 5));
      g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 6; rrect(g, c.x - 62 + sh, c.y - 62, 124, 124, 28, c.win ? '#ffffff' : lg(g, 0, c.y - 62, 0, c.y + 62, [shade(col, .35), col, shade(col, -.25)])); g.restore();
      rrect(g, c.x - 62 + sh, c.y - 62, 124, 124, 28, null, c.win ? col : 'rgba(255,255,255,.7)', 5);
      text(g, String(c.v), c.x + sh, c.y + 2, 72, c.win ? col : '#ffffff', { stroke: c.win ? null : shade(col, -.5), sw: 6, shadowBlur: 0 });
    }
    vignette(g, .2, 440);
    if (T && (this.status === 'running' || this.status === 'countdown')) { rrect(g, 440, 8, 400, 76, 30, 'rgba(255,255,255,.95)', '#5ac85a', 5); fruit(g, T.K.k, 500, 46, .8); text(g, `KAÇ ${T.K.n.toLocaleUpperCase('tr-TR')} VAR?`, 680, 36, 26, '#1a4a1a', { stroke: null, shadowBlur: 0 }); text(g, `${this.hits} / ${this.goal}`, 680, 66, 20, '#3a8a2a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { fruit(g, 'apple', x - s * .2, y - s * .1, s / 110); fruit(g, 'apple', x + s * .2, y - s * .1, s / 110); rrect(g, x - s * .15, y + s * .12, s * .3, s * .3, 10, '#2aa8ff'); text(g, '2', x, y + s * .27, s * .22, '#ffffff', { stroke: null, shadowBlur: 0 }); }
}
register(Count);
