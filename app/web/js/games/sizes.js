// Büyük Küçük — aynı nesnenin farklı boyları yan yana durur: üç elma, üç balık, üç ayıcık...
// Ses sorar: "Büyük elmaya bas!" ya da "Küçük balığa bas!" Doğrusuna basınca nesne zıplar.
// Minik: 2 boy (büyük / küçük). Çocuk: 3 boy, "en büyük / en küçük". Yetişkin: 4 boy, "en büyük / en küçük / ortanca", yanlış puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { drawAnimal } from './animals.js';
import { drawFish } from './fishing.js';
import { fruit } from './fruits.js';
import { block } from './shapes.js';
import * as audio from '../core/audio.js';

const OBJ = [
  { k: 'apple', n: 'elma', dat: 'elmaya', draw: (g, x, y, s, t) => fruit(g, 'apple', x, y, s * 1.6) },
  { k: 'fish', n: 'balık', dat: 'balığa', draw: (g, x, y, s, t) => drawFish(g, x, y, s * 1.3, '#ff8a1a', t, 1, 0) },
  { k: 'bear', n: 'ayıcık', dat: 'ayıcığa', draw: (g, x, y, s, t) => drawAnimal(g, { id: 'bear', moving: false }, x, y + 20 * s, s * 1.7, t) },
  { k: 'star', n: 'yıldız', dat: 'yıldıza', draw: (g, x, y, s, t) => block(g, 'star', x, y, 56 * s, '#ffcc1a') },
  { k: 'duck', n: 'ördek', dat: 'ördeğe', draw: (g, x, y, s, t) => drawAnimal(g, { id: 'duck', moving: false }, x, y + 20 * s, s * 1.7, t) },
  { k: 'heart', n: 'kalp', dat: 'kalbe', draw: (g, x, y, s, t) => block(g, 'heart', x, y, 56 * s, '#ff4a6a') },
];
const SC = { 2: [1.45, .6], 3: [1.45, 1, .55], 4: [1.5, 1.15, .82, .5] };

export class Sizes extends Game {
  static meta = {
    id: 'sizes', title: 'Büyük Küçük', tagline: 'Büyük elma hangisi, küçük balık hangisi? Doğrusuna bas!', category: 'Eğitim',
    color: '#a85aff', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Boyları karşılaştır', say: 'Aynı şeylerin büyüğü ve küçüğü var. İyi bak!' },
      { text: 'İstenene bas', say: 'Ses büyük mü istiyor, küçük mü? Doğru olanın üstüne bas!' },
    ],
  };
  setup() {
    this.n = { toddler: 2, child: 3, adult: 4 }[this.profile];
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.task = null; this.its = []; this.prev = null; this.hop = null;
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { return this.its; }
  endSub() { return `${this.hits} doğru seçim`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() {
    if (this.ending) return;
    let o; do { o = OBJ[Math.floor(this.random() * OBJ.length)]; } while (o === this.prev); this.prev = o;
    const sc = [...SC[this.n]].sort(() => this.random() - .5), gap = 1080 / this.n;
    this.its = sc.map((s, i) => ({ s, x: 100 + gap * (i + .5), y: 560 - (55 + 70 * s) * .9, r: 55 + 70 * s, born: this.time + i * .1 }));
    const kinds = this.n === 4 && this.random() < .3 ? ['mid'] : ['big', 'small'];
    const want = kinds[Math.floor(this.random() * kinds.length)];
    const sorted = [...this.its].sort((a, b) => b.s - a.s);
    const target = want === 'big' ? sorted[0] : want === 'small' ? sorted[sorted.length - 1] : sorted[1];
    const word = want === 'mid' ? 'en büyükten sonraki' : this.n === 2 ? (want === 'big' ? 'büyük' : 'küçük') : (want === 'big' ? 'en büyük' : 'en küçük');
    this.task = { o, want, target, word, askT: this.time, born: this.time };
    audio.say(`${word[0].toLocaleUpperCase('tr-TR') + word.slice(1)} ${o.dat} bas!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.task && !this.hop && !this.ending && this.time - this.task.askT > 9) { this.task.askT = this.time; const w = this.task.word; audio.say(`${w[0].toLocaleUpperCase('tr-TR') + w.slice(1)} ${this.task.o.n} hangisi?`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.task || this.hop) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, it = [...this.its].sort((a, b) => a.r - b.r).find(i => Math.hypot(ev.x - i.x, ev.y - i.y) < i.r * tol);
    if (!it) return true;
    if (it !== this.task.target) {
      it.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Bu değil. ${this.task.word[0].toLocaleUpperCase('tr-TR') + this.task.word.slice(1)} ${this.task.o.n} hangisi? Boylarına bak!`, true); }
      return true;
    }
    this.hop = { it, t: this.time }; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2);
    audio.sfx.good(); audio.sfx.jump(); this.fx.confetti(it.x, it.y - it.r, ['#a85aff', '#ffffff', '#ffe27a'], 36);
    audio.say(`Evet! ${this.task.word[0].toLocaleUpperCase('tr-TR') + this.task.word.slice(1)} ${this.task.o.n} bu!`, true);
    if (this.hits >= this.goal) { this.ending = true; this.later(2, () => { audio.sfx.cheer(); audio.say('Harika! Büyüğü küçüğü çok iyi biliyorsun!', true); }); this.later(4.6, () => this.finish(true, 'BOY USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, 'Yeni nesneler!')); }
    this.later(2.4, () => { this.hop = null; this.next(); });
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#f4e8ff', '#e8d8f8', '#d8c4f0']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { const x = (i * 197) % W, y = (i * 131) % 330; circle(g, x, y, 4 + (i % 4) * 3, 'rgba(168,90,255,.08)'); }
    // raf
    softShadow(g, 640, 600, 600, 30, .4, 0, 0);
    rrect(g, 60, 560, 1160, 34, 8, lg(g, 0, 560, 0, 594, ['#d8a868', '#a8743a'])); rrect(g, 60, 556, 1160, 10, 4, '#e8c088');
    for (const x of [120, 1160]) rrect(g, x - 14, 594, 28, 110, 6, lg(g, x - 14, 0, x + 14, 0, ['#a8743a', '#d8a868', '#8a5a28']));
    // ölçü cetveli
    rrect(g, 40, 180, 26, 380, 4, '#ffe48a'); for (let y = 190; y < 560; y += 20) { g.fillStyle = '#8a6a1a'; g.fillRect(40, y, y % 100 === 30 ? 16 : 9, 2); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const T = this.task;
    for (const it of this.its) {
      const k = clamp((this.time - it.born) / .4, 0, 1); if (k <= 0) continue;
      const sh = it.shake ? Math.sin(t * 50) * 7 * it.shake : 0; if (it.shake) it.shake = Math.max(0, it.shake - .03);
      const hop = this.hop && this.hop.it === it ? -Math.abs(Math.sin((this.time - this.hop.t) * 7)) * 60 * Math.max(0, 1 - (this.time - this.hop.t) / 2) : 0;
      if (T && it === T.target && !this.hop && this.profile === 'toddler' && this.time - T.born > 4) glow(g, it.x, it.y, it.r * 1.4, '#ffffff', .4 + .2 * Math.sin(t * 5));
      const base = 560 - (560 - it.y) * k;
      softShadow(g, it.x, 556, it.r * .8, 12, .35, 0, 0);
      T.o.draw(g, it.x + sh, base + hop, it.s * k, t);
    }
    vignette(g, .15, 460);
    if (T && (this.status === 'running' || this.status === 'countdown')) { rrect(g, 420, 10, 440, 86, 30, 'rgba(255,255,255,.95)', '#a85aff', 5); text(g, `${T.word} ${T.o.n}`.toLocaleUpperCase('tr-TR'), 640, 42, T.word.length > 10 ? 22 : 30, '#4a1a7a', { stroke: null, shadowBlur: 0 }); text(g, `${this.hits} / ${this.goal}`, 640, 76, 22, '#8a4ad8', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { fruit(g, 'apple', x - s * .22, y + s * .05, s / 70); fruit(g, 'apple', x + s * .25, y + s * .18, s / 160); }
}
register(Sizes);
