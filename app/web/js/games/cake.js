// Kek Süsleme — ortada kocaman bir doğum günü pastası. Kenardaki kâselerden süs seç: mum, çilek, şeker, kiraz.
// Ses ister: "Pastaya üç mum koy!" İstenen kâseye o kadar bas. Pasta tamamlanınca mumlar yanar, "İyi ki doğdun!"
// Minik: her basış bir süs ekler (sayı yok). Çocuk: 1–3 tane. Yetişkin: 2–5 tane, yanlış kâse puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const DEC = {
  candle: { n: 'mum', c: '#5ab8ff' }, berry: { n: 'çilek', c: '#ff3a4a' }, candy: { n: 'şeker', c: '#ffd02a' }, cherry: { n: 'kiraz', c: '#c81a3a' },
};
const BOWLS = [{ k: 'candle', x: 150, y: 300 }, { k: 'berry', x: 150, y: 560 }, { k: 'candy', x: 1130, y: 300 }, { k: 'cherry', x: 1130, y: 560 }];
const NUM = ['', 'bir', 'iki', 'üç', 'dört', 'beş'];
const CK = { x: 640, y: 470 };

function deco(g, k, x, y, s, t, lit) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (k === 'candle') { rrect(g, -6, -40, 12, 42, 4, lg(g, -6, 0, 6, 0, ['#3a98e8', '#9ad8ff', '#3a98e8'])); for (let i = 0; i < 4; i++) { g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-6, -34 + i * 10); g.lineTo(6, -38 + i * 10); g.stroke(); } g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -40); g.lineTo(0, -46); g.stroke(); if (lit) { glow(g, 0, -56, 26, '#ffd060', .7); g.fillStyle = '#ffb020'; g.beginPath(); g.ellipse(0, -55 + Math.sin(t * 20) * .8, 5, 10, 0, 0, TAU); g.fill(); ellipse(g, 0, -52, 2.5, 5, '#ffffff'); } }
  else if (k === 'berry') { g.fillStyle = rg(g, -4, -6, 1, 0, 0, 16, ['#ff8a8a', '#ff3a4a', '#b8101a']); g.beginPath(); g.moveTo(0, 16); g.bezierCurveTo(-18, 4, -16, -14, 0, -12); g.bezierCurveTo(16, -14, 18, 4, 0, 16); g.fill(); for (let i = 0; i < 7; i++) circle(g, Math.cos(i * 2.1) * 7, Math.sin(i * 2.1) * 6, 1.3, '#ffe060'); for (const a of [-.8, 0, .8]) ellipse(g, Math.sin(a) * 8, -13, 6, 3, '#3aa83a', a); }
  else if (k === 'candy') { star(g, 0, 0, 14, rg(g, -4, -4, 1, 0, 0, 14, ['#ffffff', '#ffe060', '#ffb020'])); }
  else if (k === 'cherry') { g.strokeStyle = '#3a7a2a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -6); g.quadraticCurveTo(4, -20, 10, -26); g.stroke(); circle(g, 0, 2, 11, rg(g, -4, -2, 1, 0, 2, 12, ['#ff6a7a', '#c81a3a', '#7a0a1a'])); ellipse(g, -4, -2, 3, 2, 'rgba(255,255,255,.7)'); }
  g.restore();
}

export class Cake extends Game {
  static meta = {
    id: 'cake', title: 'Pasta Süsleme', tagline: 'Pastaya mum, çilek ve şeker koy; sayıları say, iyi ki doğdun!', category: 'Eğitim',
    color: '#ff8ab0', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Sesi dinle', say: 'Doğum günü pastası süslüyoruz! Ses ne istiyor, dinle.' },
      { text: 'Kâseye istenen kadar bas', say: 'İstenen kâseye istenen kadar bas. Mesela üç mum için üç kere!' },
    ],
  };
  setup() {
    this.goalC = { toddler: 2, child: 3, adult: 3 }[this.profile];
    this.duration = this.profile === 'adult' ? 130 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cakes = 0; this.flies = [];
    this.bowls = BOWLS.map(b => ({ ...b }));
    this.newCake(true);
  }
  get progress() { return (this.cakes + this.ti / this.tasks.length * .9) / this.goalC; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.bowls; }
  endSub() { return `${this.cakes} pasta süslendi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newCake(first) {
    this.on = []; this.ti = 0; this.lit = -1;
    const ks = Object.keys(DEC).sort(() => this.random() - .5).slice(0, 3);
    if (!ks.includes('candle')) ks[2] = 'candle'; ks.sort((a, b) => (a === 'candle') - (b === 'candle'));
    const [lo, hi] = { toddler: [1, 1], child: [1, 3], adult: [2, 5] }[this.profile];
    this.tasks = ks.map(k => ({ k, n: this.profile === 'toddler' ? 2 : lo + Math.floor(this.random() * (hi - lo + 1)), got: 0 }));
    this.later(first ? .4 : .1, () => this.ask());
  }
  ask() { const T = this.tasks[this.ti]; this.askT = this.time; if (!T || this.lit >= 0) return; audio.say(this.profile === 'toddler' ? `Şimdi ${DEC[T.k].n} koyalım! ${DEC[T.k].n[0].toLocaleUpperCase('tr-TR') + DEC[T.k].n.slice(1)} kâsesine bas.` : `Pastaya ${NUM[T.n]} ${DEC[T.k].n} koy!`, true); }
  spotFor(k, i) { const a = { candle: -2.6, berry: -1.2, candy: 0, cherry: 1.3 }[k] + i * .5; return { x: CK.x + Math.cos(a) * 150 * (k === 'candle' ? .6 : .85), y: CK.y - 128 + Math.sin(a) * 30 * (k === 'candle' ? .6 : .85) }; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.flies) f.t += dt * 2.2;
    for (const f of this.flies.filter(f => f.t >= 1)) { this.on.push({ k: f.k, x: f.tx, y: f.ty }); audio.sfx.soft(); }
    this.flies = this.flies.filter(f => f.t < 1);
    if (this.lit < 0 && !this.ending && this.time - this.askT > 10) this.ask();
    if (this.duration && this.time >= this.duration) this.finish(this.cakes >= 2, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.lit >= 0 || this.ti >= this.tasks.length) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, b = this.bowls.find(b => Math.hypot(ev.x - b.x, ev.y - b.y) < 95 * tol);
    if (!b) return true;
    const T = this.tasks[this.ti];
    if (b.k !== T.k) {
      b.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`O ${DEC[b.k].n}. Şimdi ${DEC[T.k].n} koyuyoruz!`, true); }
      return true;
    }
    const sp = this.spotFor(T.k, T.got); this.flies.push({ k: T.k, x0: b.x, y0: b.y, tx: sp.x, ty: sp.y, t: 0 });
    T.got++; this.hits++; this.combo++; this.score += 10; this.talkT = this.time; audio.sfx.pop(1 + T.got * .1);
    if (T.got < T.n) { audio.say(this.profile === 'toddler' ? 'Bir tane daha!' : `${NUM[T.got][0].toLocaleUpperCase('tr-TR') + NUM[T.got].slice(1)}!`, true); return true; }
    this.ti++; audio.sfx.good();
    if (this.ti < this.tasks.length) { audio.say(this.profile === 'toddler' ? 'Aferin!' : `${NUM[T.n][0].toLocaleUpperCase('tr-TR') + NUM[T.n].slice(1)} ${DEC[T.k].n}! Aferin!`, true); this.later(1.4, () => this.ask()); return true; }
    this.later(.8, () => this.complete());
    return true;
  }
  complete() {
    this.lit = this.time; this.cakes++; this.score += 50; audio.sfx.cheer(); audio.sfx.win();
    this.fx.confetti(CK.x, CK.y - 200, ['#ff8ab0', '#ffd02a', '#5ab8ff', '#ffffff'], 80);
    audio.say('Mumlar yandı! İyi ki doğdun! Hadi üfle!', true);
    if (this.cakes >= this.goalC) { this.ending = true; this.later(4, () => this.finish(true, 'PASTA ŞEFİ!')); return; }
    this.stage = Math.min(3, this.cakes + 1);
    this.later(4.4, () => { this.showBanner(`ETAP ${this.stage}`, 'Yeni pasta geldi!'); this.newCake(false); });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#ffe8f0', '#ffd0e0']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) { const x = 60 + i * 90; g.fillStyle = ['#ff8ab0', '#5ab8ff', '#ffd02a', '#8ad85a'][i % 4]; g.beginPath(); g.moveTo(x - 30, 10); g.lineTo(x + 30, 10); g.lineTo(x, 60); g.fill(); }
    g.strokeStyle = '#c86a8a'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, 10 + Math.sin(x * .02) * 2); g.stroke();
    // masa örtüsü
    g.fillStyle = lg(g, 0, 470, 0, H, ['#ffffff', '#f0e4ec']); g.fillRect(0, 470, W, H - 470); for (let x = 0; x < W; x += 40) { g.fillStyle = 'rgba(255,138,176,.25)'; g.fillRect(x, 470, 20, H - 470); }
    // tabak
    softShadow(g, CK.x, CK.y + 120, 260, 30, .4, 0, 0); ellipse(g, CK.x, CK.y + 110, 250, 44, lg(g, 0, CK.y + 70, 0, CK.y + 150, ['#ffffff', '#d8dce4']));
    // pasta katları
    for (const [w, h, y, col] of [[200, 110, CK.y + 50, '#f8d8a8'], [150, 90, CK.y - 50, '#fff0d8']]) {
      g.fillStyle = lg(g, CK.x - w, 0, CK.x + w, 0, [shade(col, -.15), col, shade(col, .1), shade(col, -.15)]); g.fillRect(CK.x - w, y - h / 2, w * 2, h); ellipse(g, CK.x, y + h / 2, w, w * .2, shade(col, -.15));
      g.fillStyle = '#ff8ab0'; g.beginPath(); g.ellipse(CK.x, y - h / 2, w, w * .2, 0, 0, TAU); g.fill();
      for (let i = 0; i < 12; i++) { const xx = CK.x - w + (i + .5) * w * 2 / 12; g.beginPath(); g.ellipse(xx, y - h / 2 + w * .12, 10, 18, 0, 0, Math.PI); g.fill(); }
      for (let i = 0; i < 16; i++) { const xx = CK.x - w + 10 + i * (w * 2 - 20) / 15; circle(g, xx, y + h / 2 - 8, 5, '#ffffff'); }
    }
    ellipse(g, CK.x, CK.y - 128, 150, 30, rg(g, CK.x - 30, CK.y - 140, 4, CK.x, CK.y - 128, 150, ['#ffc0d8', '#ff8ab0']));
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const T = this.ti < this.tasks.length ? this.tasks[this.ti] : null;
    for (const d of this.on) deco(g, d.k, d.x, d.y, 1.3, t, this.lit >= 0);
    for (const b of this.bowls) {
      const sh = b.shake ? Math.sin(t * 50) * 7 * b.shake : 0; if (b.shake) b.shake = Math.max(0, b.shake - .03);
      if (T && b.k === T.k && this.lit < 0 && this.profile !== 'adult') glow(g, b.x, b.y, 110, '#ffffff', .45 + .2 * Math.sin(t * 5));
      softShadow(g, b.x, b.y + 50, 90, 16, .35, 0, 0);
      ellipse(g, b.x + sh, b.y + 10, 90, 50, lg(g, b.x - 90, 0, b.x + 90, 0, ['#c8d8f0', '#ffffff', '#a8b8d0'])); ellipse(g, b.x + sh, b.y - 18, 84, 22, '#e8eef8');
      for (let i = 0; i < 6; i++) deco(g, b.k, b.x + sh - 50 + i * 20, b.y - 18 - (i % 2) * 8, 1, t, false);
      text(g, DEC[b.k].n.toLocaleUpperCase('tr-TR'), b.x, b.y + 82, 22, '#7a2a4a', { stroke: 'rgba(255,255,255,.9)', shadowBlur: 0 });
    }
    for (const f of this.flies) { const k = f.t, x = f.x0 + (f.tx - f.x0) * k, y = f.y0 + (f.ty - f.y0) * k - Math.sin(k * Math.PI) * 120; deco(g, f.k, x, y, 1.3, t, false); }
    if (this.lit >= 0) { const k = clamp((this.time - this.lit) / .6, 0, 1); g.save(); g.globalAlpha = k; text(g, 'İYİ Kİ DOĞDUN!', 640, 150, 64, '#ffffff', { stroke: '#e8508a', sw: 10, shadowBlur: 20 }); g.restore(); }
    vignette(g, .15, 460);
    if (T && this.lit < 0 && (this.status === 'running' || this.status === 'countdown')) { rrect(g, 440, 70, 400, 70, 30, 'rgba(255,255,255,.95)', '#ff8ab0', 5); deco(g, T.k, 494, 118, 1.2, t, false); text(g, this.profile === 'toddler' ? DEC[T.k].n.toLocaleUpperCase('tr-TR') : `${T.n - T.got} ${DEC[T.k].n}`.toLocaleUpperCase('tr-TR'), 670, 105, 30, '#7a2a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .3, y - s * .05, s * .6, s * .32, 8, '#f8d8a8'); ellipse(g, x, y - s * .05, s * .3, s * .06, '#ff8ab0'); for (const d of [-1, 0, 1]) deco(g, 'candle', x + d * s * .15, y - s * .06, s / 160, t, true); }
}
register(Cake);
