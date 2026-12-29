// Oda Toplama — odanın her yerine oyuncaklar, kitaplar ve çoraplar dağılmış. Eşyaya bas: kendi yerine uçar
// (oyuncak sandığa, kitap rafa, çorap sepete). Minik: her şey toplanır. Çocuk: ses bir grup ister ("Kitapları rafa koy!").
// Yetişkin: önce eşyaya, sonra doğru yere bas (iki adım), yanlış yer puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { sock } from './socks.js';
import * as audio from '../core/audio.js';

const HOME = {
  toy: { n: 'oyuncakları', home: 'sandığa', x: 1120, y: 560, lab: 'OYUNCAK SANDIĞI' },
  book: { n: 'kitapları', home: 'rafa', x: 1110, y: 210, lab: 'KİTAP RAFI' },
  sock: { n: 'çorapları', home: 'sepete', x: 140, y: 560, lab: 'ÇAMAŞIR SEPETİ' },
};
const COLS = ['#ff5a5a', '#2a8aff', '#ffd02a', '#3ac85a', '#a85aff', '#ff8a1a'];

function thing(g, o, x, y, s, t) {
  g.save(); g.translate(x, y); g.rotate(o.rot); g.scale(s, s);
  if (o.cat === 'book') { rrect(g, -30, -40, 60, 80, 5, lg(g, -30, 0, 30, 0, [shade(o.c, -.3), o.c, shade(o.c, .2)])); rrect(g, 22, -38, 8, 76, 2, '#f8f4e8'); rrect(g, -20, -26, 36, 12, 3, 'rgba(255,255,255,.7)'); }
  else if (o.cat === 'sock') { sock(g, -10, -10, .6, o.c, ['stripe', 'dot', 'star'][o.v % 3], 0); }
  else if (o.v % 3 === 0) { circle(g, 0, 0, 30, rg(g, -10, -10, 3, 0, 0, 30, ['#ffffff', o.c, shade(o.c, -.35)])); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 30, -1, 1); g.stroke(); g.beginPath(); g.arc(0, 0, 30, 2.1, 4.1); g.stroke(); }
  else if (o.v % 3 === 1) { rrect(g, -28, -28, 56, 56, 8, lg(g, -28, -28, 28, 28, [shade(o.c, .3), o.c, shade(o.c, -.3)])); text(g, 'ABC'[o.v % 3], 0, 2, 32, '#ffffff', { stroke: shade(o.c, -.5), sw: 3, shadowBlur: 0 }); }
  else { const c = '#c8884a'; circle(g, 0, 6, 26, c); circle(g, 0, -24, 20, c); for (const d of [-1, 1]) { circle(g, d * 16, -38, 9, c); circle(g, d * 16, -38, 5, '#ffb0b0'); circle(g, d * 7, -26, 3, '#2a1a0a'); } circle(g, 0, -18, 5, '#3a2a1a'); circle(g, 0, 10, 14, '#e8b080'); }
  g.restore();
}

export class Tidy extends Game {
  static meta = {
    id: 'tidy', title: 'Oda Toplama', tagline: 'Oyuncak sandığa, kitap rafa, çorap sepete! Odayı topla.', category: 'Eğitim',
    color: '#ffa03a', music: 'happy', bpm: 106,
    tutorial: [
      { text: 'Oda çok dağınık!', say: 'Oda çok dağınık! Oyuncaklar, kitaplar, çoraplar her yerde.' },
      { text: 'Eşyaya bas', say: 'Bir eşyaya bas, kendi yerine uçsun. Oyuncak sandığa, kitap rafa, çorap sepete!' },
    ],
  };
  setup() {
    this.goal = { toddler: 3, child: 3, adult: 3 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.rooms = 0; this.list = []; this.flies = []; this.sel = null; this.want = null; this.stored = { toy: 0, book: 0, sock: 0 };
    this.homes = Object.entries(HOME).map(([k, h]) => ({ k, ...h }));
    this.later(.4, () => this.mess(true));
  }
  get progress() { const tot = this.total || 1; return (this.rooms + (tot - this.list.length) / tot * .9) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { const good = this.list.filter(o => !this.want || o.cat === this.want); return this.sel ? [this.homes.find(h => h.k === this.sel.cat)] : good.concat(this.list.filter(o => !good.includes(o))); }
  endSub() { return `${this.rooms} oda toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  mess(first) {
    if (this.ending) return;
    const n = { toddler: 6, child: 9, adult: 12 }[this.profile], cats = ['toy', 'book', 'sock'], spots = [];
    for (let i = 0; i < n; i++) { let p, tr = 0; do { p = { x: 290 + this.random() * 690, y: 330 + this.random() * 330 }; tr++; } while (tr < 60 && spots.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 100)); spots.push(p); }
    this.list = spots.map((p, i) => ({ ...p, cat: cats[i % 3], c: COLS[Math.floor(this.random() * COLS.length)], v: Math.floor(this.random() * 9), rot: (this.random() - .5) * 1.2, born: this.time + i * .05 }));
    this.total = n; this.stored = { toy: 0, book: 0, sock: 0 }; this.sel = null;
    if (this.profile === 'child') this.nextWant(first); else audio.say(first ? (this.profile === 'adult' ? 'Önce bir eşyaya, sonra onun yerine bas!' : 'Oda çok dağınık! Eşyalara basıp topla!') : 'Yeni oda, yine dağınık! Hadi toplayalım!', true);
  }
  nextWant(first) { const left = [...new Set(this.list.map(o => o.cat))]; if (!left.length) return; this.want = left[Math.floor(this.random() * left.length)]; const h = HOME[this.want]; audio.say(`${first ? 'Oda çok dağınık! ' : ''}${h.n[0].toLocaleUpperCase('tr-TR') + h.n.slice(1)} ${h.home} koy!`, true); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.flies) f.t = Math.min(1, f.t + dt * 1.8);
    for (const f of this.flies.filter(f => f.t >= 1)) { this.stored[f.o.cat]++; audio.sfx.soft(); }
    this.flies = this.flies.filter(f => f.t < 1);
    if (this.duration && this.time >= this.duration) this.finish(this.rooms >= 2, 'SÜRE BİTTİ!');
  }
  send(o) {
    this.list = this.list.filter(x => x !== o); this.flies.push({ o, x0: o.x, y0: o.y, t: 0, h: HOME[o.cat] });
    this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo); audio.sfx.pop(1 + (this.combo % 5) * .08);
    if (!this.list.length) { this.later(1, () => this.clean()); return; }
    if (this.want && !this.list.some(x => x.cat === this.want)) { audio.sfx.good(); this.later(.6, () => this.nextWant(false)); }
    else if (this.time - this.talkT > 3 && this.combo % 3 === 0) { this.talkT = this.time; audio.say(['Yerine koydun!', 'Süper toplayıcı!', 'Oda düzeliyor!'][this.combo % 3], true); }
  }
  clean() {
    this.rooms++; this.score += 40; this.want = null; audio.sfx.win(); this.fx.confetti(640, 300, ['#ffa03a', '#ffffff', '#3ac85a', '#2a8aff'], 80);
    audio.say(['Oda tertemiz oldu! Aferin!', 'Her şey yerinde! Harika!', 'Ne düzenli bir oda!'][this.rooms % 3], true);
    if (this.rooms >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün odaları topladın! Düzen ustasısın!', true); }); this.later(5.2, () => this.finish(true, 'DÜZEN USTASI!')); return; }
    this.stage = Math.min(3, this.rooms + 1); this.later(2.4, () => this.showBanner(`ETAP ${this.stage}`, 'Yeni dağınık oda!')); this.later(3.4, () => this.mess(false));
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.list.length) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1;
    if (this.profile === 'adult' && this.sel) {
      const h = this.homes.find(h => Math.hypot(ev.x - h.x, ev.y - h.y) < 140 * tol);
      if (h) { if (h.k === this.sel.cat) { const o = this.sel; this.sel = null; this.send(o); } else { h.shake = 1; this.combo = 0; this.misses++; this.score = Math.max(0, this.score - 5); audio.sfx.bonk(); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Orası ${h.lab.toLocaleLowerCase('tr-TR')}. Bu eşyanın yeri başka!`, true); } } return true; }
    }
    const o = this.list.find(o => Math.hypot(ev.x - o.x, ev.y - o.y) < 60 * tol);
    if (!o) return true;
    if (this.want && o.cat !== this.want) { o.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.time - this.talkT > 2) { this.talkT = this.time; const h = HOME[this.want]; audio.say(`Şimdi ${h.n} topluyoruz!`, true); } return true; }
    if (this.profile === 'adult') { this.sel = o; audio.sfx.tick(); return true; }
    this.send(o); return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 300, ['#c8e8f8', '#b0d8f0']); g.fillRect(0, 0, W, 300);
    for (let x = 0; x < W; x += 50) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, 0, 22, 300); }
    rrect(g, 480, 40, 320, 200, 10, '#ffffff'); g.fillStyle = lg(g, 0, 50, 0, 230, ['#8ad0ff', '#d8f4ff']); g.fillRect(492, 52, 296, 176); g.fillStyle = '#ffffff'; g.fillRect(636, 52, 8, 176); g.fillRect(492, 136, 296, 8);
    g.fillStyle = lg(g, 0, 300, 0, H, ['#d8a870', '#b88850']); g.fillRect(0, 300, W, H - 300);
    for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(90,50,20,.2)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 310 + i * 30); g.lineTo(W, 310 + i * 30); g.stroke(); }
    ellipse(g, 640, 510, 340, 140, 'rgba(255,138,176,.3)'); ellipse(g, 640, 510, 300, 115, 'rgba(255,255,255,.18)');
    // raf
    rrect(g, 1000, 80, 230, 240, 8, '#8a5a2a'); for (const y of [150, 230, 310]) rrect(g, 1000, y, 230, 12, 2, '#6a4020');
    // sandık
    rrect(g, 1020, 500, 200, 130, 12, lg(g, 1020, 0, 1220, 0, ['#c86a2a', '#e8904a', '#b85a1a'])); rrect(g, 1010, 480, 220, 30, 10, '#a84a1a'); for (const x of [1050, 1190]) rrect(g, x - 6, 500, 12, 130, 2, '#8a3a10'); circle(g, 1120, 540, 12, '#ffd02a');
    // sepet
    g.fillStyle = lg(g, 40, 0, 240, 0, ['#b8904a', '#e8c070', '#a8803a']); g.beginPath(); g.moveTo(50, 490); g.lineTo(230, 490); g.lineTo(210, 640); g.lineTo(70, 640); g.fill(); g.strokeStyle = 'rgba(90,60,20,.5)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(52 + i * 3, 505 + i * 24); g.lineTo(228 - i * 3, 505 + i * 24); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (let i = 0; i < Math.min(9, this.stored.book); i++) thing(g, { cat: 'book', c: COLS[i % 6], rot: 0, v: i }, 1030 + (i % 3) * 22 + Math.floor(i / 3) * 70, 115 + 0, .55, t);
    for (let i = 0; i < Math.min(6, this.stored.toy); i++) thing(g, { cat: 'toy', c: COLS[(i + 2) % 6], rot: i * .4, v: i }, 1060 + (i % 3) * 50, 480 - Math.floor(i / 3) * 18, .6, t);
    for (let i = 0; i < Math.min(6, this.stored.sock); i++) thing(g, { cat: 'sock', c: COLS[(i + 4) % 6], rot: i * .5 - 1, v: i }, 90 + (i % 3) * 50, 480 - Math.floor(i / 3) * 14, .8, t);
    for (const h of this.homes) {
      const sh = h.shake ? Math.sin(t * 50) * 6 * h.shake : 0; if (h.shake) h.shake = Math.max(0, h.shake - .03);
      const hint = (this.sel && this.sel.cat === h.k && false) || (this.want === h.k);
      if (hint || (this.sel && this.profile === 'adult')) glow(g, h.x, h.y, 120, '#ffffff', hint ? .35 : .18);
      rrect(g, h.x - 90 + sh, h.y + (h.k === 'book' ? 125 : 82), 180, 28, 14, 'rgba(255,255,255,.92)'); text(g, h.lab, h.x + sh, h.y + (h.k === 'book' ? 139 : 96), 14, '#6a3a1a', { stroke: null, shadowBlur: 0 });
    }
    for (const o of this.list) {
      const k = clamp((this.time - o.born) / .35, 0, 1); if (k <= 0) continue;
      const sh = o.shake ? Math.sin(t * 50) * 7 * o.shake : 0; if (o.shake) o.shake = Math.max(0, o.shake - .03);
      softShadow(g, o.x, o.y + 36, 40, 9, .3, 0, 0);
      if (this.want === o.cat) glow(g, o.x, o.y, 60, '#ffffff', .3 + .15 * Math.sin(t * 5));
      if (this.sel === o) { glow(g, o.x, o.y, 75, '#ffe27a', .6); circle(g, o.x, o.y, 58, null, '#ffd02a', 4); }
      thing(g, o, o.x + sh, o.y, k * (this.sel === o ? 1.15 : 1), t);
    }
    for (const f of this.flies) { const k = f.t, e = k * k * (3 - 2 * k), x = f.x0 + (f.h.x - f.x0) * e, y = f.y0 + (f.h.y - f.y0) * e - Math.sin(k * Math.PI) * 140; thing(g, f.o, x, y, 1 - .4 * e, t); }
    vignette(g, .12, 480);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 470, 250, 340, 50, 25, 'rgba(255,255,255,.94)', '#ffa03a', 4); text(g, `ODA ${Math.min(this.rooms + 1, this.goal)} / ${this.goal} · KALAN ${this.list.length}`, 640, 275, 19, '#6a3a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { thing(g, { cat: 'toy', c: '#ff5a5a', rot: 0, v: 0 }, x - s * .18, y, s / 140, t); thing(g, { cat: 'book', c: '#2a8aff', rot: .2, v: 0 }, x + s * .16, y - s * .04, s / 160, t); }
}
register(Tidy);
