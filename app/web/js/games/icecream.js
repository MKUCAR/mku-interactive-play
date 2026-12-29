// Dondurmacı — müşteri bir külah ister; sipariş kartında top dondurmalar alttan üste sırayla görünür (çilek, limon, çikolata...).
// Kaplardan sırayla doğru tada bas: top külaha konur. Külah tamamlanınca müşteriye uzatılır. Minik: 1–2 top, kart hep görünür.
// Çocuk: 2–3 top. Yetişkin: 3–4 top, kart 3 sn görünüp kapanır (hafıza), yanlış tat puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const FL = [
  { k: 'straw', n: 'çilek', c: '#ff8ab0', d: '#e8507a' }, { k: 'lemon', n: 'limon', c: '#fff07a', d: '#e8c83a' }, { k: 'choc', n: 'çikolata', c: '#8a5a3a', d: '#5a3018' },
  { k: 'mint', n: 'nane', c: '#9af0c8', d: '#4ac890' }, { k: 'blue', n: 'yaban mersini', c: '#8a9aff', d: '#5a5ae0' }, { k: 'van', n: 'vanilya', c: '#fff8e8', d: '#e8d8b0' },
];
const TUBS = FL.map((f, i) => ({ f, x: 160 + i * 192, y: 620 }));
const CONE = { x: 640, y: 470 };

export function scoop(g, f, x, y, r, t) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.2)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  g.fillStyle = rg(g, x - r * .35, y - r * .4, r * .1, x, y, r, ['#ffffff', f.c, f.d]); g.beginPath(); g.arc(x, y, r, Math.PI, 0);
  for (let i = 0; i <= 8; i++) { const a = i / 8; g.lineTo(x + r - a * r * 2, y + r * .28 + (i % 2 ? r * .16 : 0)); } g.closePath(); g.fill(); g.restore();
  if (f.k === 'straw') for (let i = 0; i < 6; i++) ellipse(g, x - r * .5 + (i % 3) * r * .5, y - r * .4 + Math.floor(i / 3) * r * .4, 3, 2, '#c8204a');
  if (f.k === 'choc') for (let i = 0; i < 5; i++) rrect(g, x - r * .5 + i * r * .25, y - r * .5 + (i % 2) * r * .3, 6, 3, 1, '#3a1a08');
  if (f.k === 'mint') for (let i = 0; i < 6; i++) circle(g, x - r * .5 + (i % 3) * r * .5, y - r * .45 + Math.floor(i / 3) * r * .45, 2.5, '#2a5a3a');
  ellipse(g, x - r * .35, y - r * .5, r * .28, r * .14, 'rgba(255,255,255,.6)', -.4);
}
function cone(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = lg(g, -40, 0, 40, 0, ['#c8883a', '#f0c070', '#b8782a']); g.beginPath(); g.moveTo(-44, 0); g.lineTo(44, 0); g.lineTo(0, 150); g.closePath(); g.fill();
  g.save(); g.beginPath(); g.moveTo(-44, 0); g.lineTo(44, 0); g.lineTo(0, 150); g.closePath(); g.clip(); g.strokeStyle = 'rgba(140,80,20,.55)'; g.lineWidth = 3; for (let i = -6; i < 8; i++) { g.beginPath(); g.moveTo(-60 + i * 18, 0); g.lineTo(-60 + i * 18 + 120, 150); g.stroke(); g.beginPath(); g.moveTo(60 - i * 18, 0); g.lineTo(60 - i * 18 - 120, 150); g.stroke(); } g.restore();
  rrect(g, -48, -8, 96, 16, 8, '#e0a858');
  g.restore();
}

export class IceCream extends Game {
  static meta = {
    id: 'icecream', title: 'Dondurmacı', tagline: 'Siparişteki tatları sırayla külaha koy!', category: 'Eğitim',
    color: '#ff8ab0', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Siparişe bak', say: 'Müşteri dondurma istiyor! Sipariş kartında hangi tatlar var, bak.' },
      { text: 'Tatlara sırayla bas', say: 'En alttaki toptan başla. Doğru tadın kabına bas, top külaha konsun!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 6, adult: 8 }[this.profile];
    this.duration = this.profile === 'adult' ? 140 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.served = 0; this.fly = null; this.give = -1;
    this.tubs = TUBS.map(t => ({ ...t })); this.on = []; this.later(.4, () => this.newOrder(true));
  }
  get progress() { return (this.served + (this.order ? this.on.length / this.order.length * .9 : 0)) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get bowls() { const f = this.order && this.give < 0 && !this.fly ? this.order[this.on.length] : null; return f ? [this.tubs.find(t => t.f === f)] : this.tubs; }
  endSub() { return `${this.served} dondurma verildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newOrder(first) {
    if (this.ending) return;
    const [lo, hi] = { toddler: [1, 2], child: [2, 3], adult: [3, 4] }[this.profile], n = lo + Math.floor(this.random() * (hi - lo + 1));
    this.order = Array.from({ length: n }, () => FL[Math.floor(this.random() * FL.length)]); this.on = []; this.give = -1; this.born = this.time; this.askT = this.time;
    this.cust = ANIMALS[Math.floor(this.random() * ANIMALS.length)];
    audio.say(`${first ? 'Merhaba! ' : ''}${this.order.map(f => f.n).join(', ')} istiyorum!`.replace(/, ([^,]*) istiyorum/, ' ve $1 istiyorum'), true);
  }
  hidden() { return this.profile === 'adult' && this.time - this.born > 3.5 && this.give < 0; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) { this.fly.t = Math.min(1, this.fly.t + dt * 2.2); if (this.fly.t >= 1) { this.on.push(this.fly.f); this.fly = null; audio.sfx.soft(); this.afterScoop(); } }
    if (this.order && this.give < 0 && !this.ending && this.time - this.askT > 10) { this.askT = this.time; const f = this.order[this.on.length]; if (f) audio.say(this.profile === 'adult' ? 'Sırayı hatırla! Sıradaki tat hangisiydi?' : `Sıradaki tat: ${f.n}.`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.served >= 4, 'SÜRE BİTTİ!');
  }
  afterScoop() {
    if (this.on.length < this.order.length) return;
    this.give = this.time; this.served++; this.score += 30; audio.sfx.win(); this.fx.confetti(CONE.x, 200, ['#ff8ab0', '#fff07a', '#9af0c8', '#ffffff'], 60);
    audio.say([`Buyurun! ${this.cust.snd}! Teşekkürler!`, 'Tam istediğim gibi! Çok teşekkürler!', 'Mmm, enfes! Sağ ol!'][this.served % 3], true); audio.sfx.animal?.(this.cust.id);
    if (this.served >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün müşteriler mutlu! Sen bir dondurma ustasısın!', true); }); this.later(5.2, () => this.finish(true, 'DONDURMA USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.served / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.4, () => this.showBanner(`ETAP ${st}`, 'Daha büyük siparişler!')); }
    this.later(3.2, () => this.newOrder(false));
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.give >= 0 || this.fly || !this.order) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, tb = this.tubs.find(t => Math.abs(ev.x - t.x) < 92 * tol && Math.abs(ev.y - t.y) < 85 * tol);
    if (!tb) return true;
    const want = this.order[this.on.length];
    if (tb.f !== want) {
      tb.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.profile === 'adult' ? `${tb.f.n[0].toLocaleUpperCase('tr-TR') + tb.f.n.slice(1)} değil! Sırayı düşün.` : `O ${tb.f.n}. Şimdi ${want.n} lazım!`, true); }
      return true;
    }
    this.fly = { f: tb.f, x0: tb.x, y0: tb.y - 30, t: 0 }; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2); audio.sfx.pop(1 + this.on.length * .1);
    if (this.on.length + 1 < this.order.length && this.time - this.talkT > .4) { this.talkT = this.time; audio.say(['Güzel!', 'Bir top daha!', 'Doğru tat!'][this.hits % 3], true); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#bfe8ff', '#e8f8ff']); g.fillRect(0, 0, W, H);
    // tente
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff6a9a'; g.beginPath(); g.moveTo(i * 80, 0); g.lineTo(i * 80 + 80, 0); g.lineTo(i * 80 + 80, 70); g.quadraticCurveTo(i * 80 + 40, 110, i * 80, 70); g.fill(); }
    // tezgah
    g.fillStyle = lg(g, 0, 520, 0, H, ['#ffd0e0', '#f0a0c0']); g.fillRect(0, 530, W, H - 530); rrect(g, 0, 520, W, 22, 0, '#e8789a');
    for (let x = 0; x < W; x += 40) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, 542, 20, H - 542); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (this.cust) { const k = this.give >= 0 ? 1 : 0; softShadow(g, 1060, 470, 90, 16, .3, 0, 0); drawAnimal(g, { id: this.cust.id, moving: false, dir: -1 }, 1060, 400, 2.1, t, k); }
    // külah
    let cx = CONE.x, cy = CONE.y; if (this.give >= 0) { const k = clamp((this.time - this.give) / 1, 0, 1); cx += (960 - CONE.x) * k; cy -= 60 * k; }
    cone(g, cx, cy, 1);
    this.on.forEach((f, i) => scoop(g, f, cx, cy - 18 - i * 58, 52, t));
    if (this.fly) { const k = this.fly.t, e = k * k * (3 - 2 * k), tx = CONE.x, ty = CONE.y - 18 - this.on.length * 58; scoop(g, this.fly.f, this.fly.x0 + (tx - this.fly.x0) * e, this.fly.y0 + (ty - this.fly.y0) * e - Math.sin(k * Math.PI) * 120, 52, t); }
    // sipariş kartı
    if (this.order) {
      const hid = this.hidden(); rrect(g, 40, 130, 220, 80 + this.order.length * 62, 18, 'rgba(255,255,255,.96)', '#ff6a9a', 4); text(g, 'SİPARİŞ', 150, 156, 20, '#a8305a', { stroke: null, shadowBlur: 0 });
      this.order.forEach((f, i) => { const y = 130 + 60 + (this.order.length - 1 - i) * 62 + 20; if (hid && i >= this.on.length) { circle(g, 110, y, 24, '#e8e0f0'); text(g, '?', 110, y + 2, 28, '#8a7aa8', { stroke: null, shadowBlur: 0 }); } else scoop(g, f, 110, y, 24, t); text(g, hid && i >= this.on.length ? '???' : f.n.toLocaleUpperCase('tr-TR'), 200, y, 15, i < this.on.length ? '#2a8a3a' : '#5a2a3a', { stroke: null, shadowBlur: 0 }); if (i < this.on.length) text(g, '✓', 245, y, 20, '#2a8a3a', { stroke: null, shadowBlur: 0 }); });
    }
    const want = this.order && this.give < 0 ? this.order[this.on.length] : null;
    for (const tb of this.tubs) {
      const sh = tb.shake ? Math.sin(t * 50) * 7 * tb.shake : 0; if (tb.shake) tb.shake = Math.max(0, tb.shake - .03);
      if (want && tb.f === want && this.profile === 'toddler' && this.time - this.born > 5) glow(g, tb.x, tb.y, 100, '#ffffff', .45 + .2 * Math.sin(t * 5));
      rrect(g, tb.x - 80 + sh, tb.y - 40, 160, 90, 14, lg(g, tb.x - 80, 0, tb.x + 80, 0, ['#a8b0c0', '#e8ecf4', '#98a0b0']));
      ellipse(g, tb.x + sh, tb.y - 40, 76, 22, rg(g, tb.x - 20, tb.y - 46, 4, tb.x, tb.y - 40, 76, [shade(tb.f.c, .3), tb.f.c, tb.f.d]));
      for (let i = 0; i < 3; i++) ellipse(g, tb.x + sh - 34 + i * 34, tb.y - 44 - (i % 2) * 6, 22, 10, shade(tb.f.c, .2));
      rrect(g, tb.x - 62, tb.y + 4, 124, 30, 8, '#ffffff'); text(g, tb.f.n.toLocaleUpperCase('tr-TR'), tb.x, tb.y + 19, tb.f.n.length > 9 ? 13 : 17, tb.f.d, { stroke: null, shadowBlur: 0 });
    }
    vignette(g, .1, 480);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1000, 120, 250, 54, 27, 'rgba(255,255,255,.94)', '#ff6a9a', 4); text(g, `MÜŞTERİ: ${this.served} / ${this.goal}`, 1125, 147, 20, '#7a1a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { cone(g, x, y, s / 300); scoop(g, FL[0], x, y - s * .06, s * .16, t); scoop(g, FL[3], x, y - s * .24, s * .16, t); }
}
register(IceCream);
