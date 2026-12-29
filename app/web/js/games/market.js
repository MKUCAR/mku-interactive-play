// Manav Alışverişi — rafta meyve ve sebzeler. Alışveriş listesinde ne yazıyorsa (resimli ve sayılı) rafta onun üstüne bas:
// ürün sepete uçar. Liste bitince kasada "bip" ile ödenir. Minik: tek ürün, sırayla. Çocuk: 2 ürün, 1–3 tane.
// Yetişkin: 3 ürün, 2–4 tane, listede olmayan ya da fazla ürün puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { fruit } from './fruits.js';
import { veg } from './veggies.js';
import * as audio from '../core/audio.js';

const PR = [
  { k: 'apple', n: 'elma', f: 1 }, { k: 'pear', n: 'armut', f: 1 }, { k: 'orange', n: 'portakal', f: 1 }, { k: 'lemon', n: 'limon', f: 1 },
  { k: 'cherry', n: 'kiraz', f: 1 }, { k: 'carrot', n: 'havuç', f: 0 }, { k: 'potato', n: 'patates', f: 0 }, { k: 'onion', n: 'soğan', f: 0 }, { k: 'corn', n: 'mısır', f: 0 },
];
const NUM = ['', 'bir', 'iki', 'üç', 'dört'];
const BASKET = { x: 1130, y: 600 };
const cap = s => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);
function item(g, p, x, y, s, t, rot = 0) { if (p.f) fruit(g, p.k, x, y, s, rot); else veg(g, p.k, x, y + 8 * s, s * .9, t); }

export class Market extends Game {
  static meta = {
    id: 'market', title: 'Manav Alışverişi', tagline: 'Listeye bak, raftan doğru meyve ve sebzeleri sepete at!', category: 'Eğitim',
    color: '#3aa84a', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Listeye bak', say: 'Alışveriş listemizde ne var? Resimlere ve sayılara bak!' },
      { text: 'Raftaki ürüne bas', say: 'Raftaki ürünün üstüne bas, sepete atılsın. Liste bitince kasaya!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 5, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.flies = []; this.inBag = []; this.pay = -1;
    const order = PR.slice().sort(() => this.random() - .5);
    this.slots = order.map((p, i) => ({ p, x: 150 + (i % 3) * 290, y: 200 + Math.floor(i / 3) * 190 }));
    this.newList(true);
  }
  get progress() { return (this.done + (this.list ? this.list.reduce((a, o) => a + o.got, 0) / this.list.reduce((a, o) => a + o.n, 0) * .9 : 0)) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get bowls() { const o = this.list && this.pay < 0 ? this.list.find(o => o.got < o.n) : null; return o ? [this.slots.find(s => s.p === o.p)] : this.slots; }
  endSub() { return `${this.done} liste tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newList(first) {
    const m = { toddler: 1, child: 2, adult: 3 }[this.profile], [lo, hi] = { toddler: [1, 2], child: [1, 3], adult: [2, 4] }[this.profile];
    this.list = PR.slice().sort(() => this.random() - .5).slice(0, m).map(p => ({ p, n: lo + Math.floor(this.random() * (hi - lo + 1)), got: 0 }));
    this.inBag = []; this.pay = -1; this.born = this.time;
    this.later(first ? .4 : .2, () => this.ask());
  }
  ask() { if (this.pay >= 0) return; this.askT = this.time; const L = this.list; audio.say(`Listede ${L.map(o => `${NUM[o.n]} ${o.p.n}`).join(L.length > 2 ? ', ' : ' ve ').replace(/, ([^,]*)$/, ' ve $1')} var. Raftan al!`, true); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.flies) f.t = Math.min(1, f.t + dt * 2);
    for (const f of this.flies.filter(f => f.t >= 1)) { this.inBag.push(f.p); audio.sfx.soft(); }
    this.flies = this.flies.filter(f => f.t < 1);
    if (this.pay < 0 && !this.ending && this.time - this.askT > 11) this.ask();
    if (this.duration && this.time >= this.duration) this.finish(this.done >= 3, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.pay >= 0) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, s = this.slots.find(s => Math.abs(ev.x - s.x) < 135 * tol && Math.abs(ev.y - s.y) < 85 * tol);
    if (!s) return true;
    const o = this.list.find(o => o.p === s.p);
    if (!o || o.got >= o.n) {
      s.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(o ? `Yeterince ${s.p.n} aldık!` : `Listede ${s.p.n} yok. Listeye bak!`, true); }
      return true;
    }
    o.got++; this.hits++; this.combo++; this.score += 10; audio.sfx.pop(1 + o.got * .08);
    this.flies.push({ p: s.p, x0: s.x, y0: s.y, t: 0, rot: this.random() * TAU });
    if (o.got < o.n) { if (this.time - this.talkT > .3) { this.talkT = this.time; audio.say(`${cap(NUM[o.got])}!`, true); } return true; }
    if (this.list.every(o => o.got >= o.n)) { this.later(.8, () => this.checkout()); return true; }
    audio.sfx.good(); this.talkT = this.time; const nx = this.list.find(o => o.got < o.n); audio.say(`${cap(o.p.n)} tamam! Şimdi ${NUM[nx.n]} ${nx.p.n}.`, true);
    return true;
  }
  checkout() {
    this.pay = this.time; this.done++; this.score += 40; audio.sfx.tick(); this.later(.25, () => audio.sfx.tick()); this.later(.6, () => { audio.sfx.coin(1.3); audio.sfx.win(); });
    this.fx.confetti(BASKET.x, BASKET.y - 120, ['#3aa84a', '#ffd02a', '#ffffff'], 50);
    audio.say(['Bip bip! Alışveriş tamam!', 'Kasada ödendi! Teşekkürler!', 'Listedeki her şey sepette!'][this.done % 3], true);
    if (this.done >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün listeler bitti! Harika bir alışveriş yaptın!', true); }); this.later(5.2, () => this.finish(true, 'ALIŞVERİŞ USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.4, () => this.showBanner(`ETAP ${st}`, 'Yeni liste!')); }
    this.later(3.2, () => this.newList(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff4e0', '#f8e4c4']); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 60) { g.fillStyle = x % 120 ? 'rgba(58,168,74,.12)' : 'rgba(255,255,255,.3)'; g.fillRect(x, 0, 60, 60); }
    g.fillStyle = '#3aa84a'; g.beginPath(); for (let x = 0; x <= W; x += 60) { g.lineTo(x, 60); g.quadraticCurveTo(x + 30, 90, x + 60, 60); } g.lineTo(W, 0); g.lineTo(0, 0); g.fill();
    // raflar
    for (let r = 0; r < 3; r++) { const y = 200 + r * 190 + 60; rrect(g, 0, y, 900, 22, 4, lg(g, 0, y, 0, y + 22, ['#c8945a', '#8a5a2a'])); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, y + 22, 900, 10); }
    for (const x of [10, 880]) rrect(g, x, 100, 14, 600, 4, '#6a4420');
    // kasa
    rrect(g, 940, 380, 320, 340, 16, lg(g, 940, 0, 1260, 0, ['#5a6a7a', '#8a9aaa', '#4a5a6a']));
    rrect(g, 960, 300, 120, 80, 10, '#2a3a4a'); rrect(g, 972, 312, 96, 40, 6, '#0a2a1a');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    text(g, this.pay >= 0 ? 'ÖDENDİ ✓' : `${this.inBag.length}`, 1020, 332, 20, '#3aff7a', { stroke: null, shadowBlur: 6 });
    const nx = this.list && this.pay < 0 ? this.list.find(o => o.got < o.n) : null;
    for (const s of this.slots) {
      const sh = s.shake ? Math.sin(t * 50) * 7 * s.shake : 0; if (s.shake) s.shake = Math.max(0, s.shake - .03);
      if (nx && nx.p === s.p && (this.profile === 'child' || (this.profile === 'toddler' && this.time - this.born > 4))) glow(g, s.x, s.y + 10, 110, '#fff6a0', .45 + .2 * Math.sin(t * 5));
      for (const [dx, dy] of [[-60, 18], [0, 18], [60, 18], [-30, -20], [30, -20]]) item(g, s.p, s.x + dx + sh, s.y + dy, 1.05, t, dx * .01);
      rrect(g, s.x - 60, s.y + 72, 120, 30, 8, '#ffffff', '#3aa84a', 2); text(g, s.p.n.toLocaleUpperCase('tr-TR'), s.x, s.y + 87, 17, '#1a5a2a', { stroke: null, shadowBlur: 0 });
    }
    // sepet
    softShadow(g, BASKET.x, BASKET.y + 70, 110, 16, .4, 0, 0);
    this.inBag.slice(-9).forEach((p, i) => item(g, p, BASKET.x - 60 + (i % 4) * 40, BASKET.y - 20 - Math.floor(i / 4) * 22, .85, t, i));
    g.fillStyle = lg(g, BASKET.x - 100, 0, BASKET.x + 100, 0, ['#b8803a', '#e8b060', '#a8702a']); g.beginPath(); g.moveTo(BASKET.x - 100, BASKET.y - 10); g.lineTo(BASKET.x + 100, BASKET.y - 10); g.lineTo(BASKET.x + 80, BASKET.y + 70); g.lineTo(BASKET.x - 80, BASKET.y + 70); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90,50,10,.5)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(BASKET.x - 98 + i * 4, BASKET.y + 8 + i * 18); g.lineTo(BASKET.x + 98 - i * 4, BASKET.y + 8 + i * 18); g.stroke(); }
    g.strokeStyle = '#8a5a20'; g.lineWidth = 8; g.beginPath(); g.arc(BASKET.x, BASKET.y - 10, 90, Math.PI, TAU); g.stroke();
    for (const f of this.flies) { const k = f.t, x = f.x0 + (BASKET.x - f.x0) * k, y = f.y0 + (BASKET.y - 30 - f.y0) * k - Math.sin(k * Math.PI) * 140; item(g, f.p, x, y, 1.1, t, f.rot + k * 5); }
    // liste
    if (this.list && (this.status === 'running' || this.status === 'countdown')) {
      g.save(); g.translate(970, 70); g.rotate(.02);
      rrect(g, 0, 0, 280, 70 + this.list.length * 58, 10, '#fffdf4', '#c8b890', 2); for (let i = 0; i < this.list.length + 1; i++) { g.strokeStyle = 'rgba(80,120,200,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(10, 56 + i * 58); g.lineTo(270, 56 + i * 58); g.stroke(); }
      text(g, `LİSTE ${this.done + 1} / ${this.goal}`, 140, 30, 20, '#a8301a', { stroke: null, shadowBlur: 0 });
      this.list.forEach((o, i) => { const y = 88 + i * 58; item(g, o.p, 44, y + (o.p.f ? 0 : -8), o.p.f ? .8 : .5, t); text(g, `${o.n} ${o.p.n.toLocaleUpperCase('tr-TR')}`, 160, y - 2, 22, o.got >= o.n ? '#2a8a3a' : '#3a2a1a', { stroke: null, shadowBlur: 0 }); if (o.got >= o.n) { g.strokeStyle = '#2a8a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(80, y); g.lineTo(250, y - 4); g.stroke(); } else text(g, `${o.got}/${o.n}`, 250, y + 18, 14, '#8a7a5a', { stroke: null, shadowBlur: 0 }); });
      g.restore();
    }
    vignette(g, .12, 480);
  }
  drawIcon(g, x, y, s, t) { g.fillStyle = '#e8b060'; g.beginPath(); g.moveTo(x - s * .32, y); g.lineTo(x + s * .32, y); g.lineTo(x + s * .25, y + s * .28); g.lineTo(x - s * .25, y + s * .28); g.fill(); fruit(g, 'apple', x - s * .12, y - s * .06, s / 120); veg(g, 'carrot', x + s * .12, y - s * .02, s / 150, t); }
}
register(Market);
