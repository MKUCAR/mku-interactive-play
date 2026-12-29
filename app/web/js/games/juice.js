// Meyve Suyu — meyve suyu dükkânında sipariş var: "2 elma, 1 portakal"! Tezgâhtaki meyvelerden istenen sayıda olanlarını
// sıkacağa at, sonra ÇALIŞTIR düğmesine bas: bardak renkli meyve suyuyla dolar! Minik: tek çeşit, 1–2 tane. Çocuk: iki
// çeşit, 1–3 tane. Yetişkin: üç çeşit, fazla meyve atılırsa puan düşer, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { fruit } from './fruits.js';
import * as audio from '../core/audio.js';

const FR = { apple: { n: 'elma', j: '#f4d060' }, orange: { n: 'portakal', j: '#ff9a1a' }, cherry: { n: 'kiraz', j: '#d8203a' }, lemon: { n: 'limon', j: '#fff07a' }, pear: { n: 'armut', j: '#d8e87a' }, plum: { n: 'erik', j: '#8a2a8a' } };
const KINDS = Object.keys(FR);
const NUM = ['sıfır', 'bir', 'iki', 'üç', 'dört'];
const BL = { x: 640, y: 330 }, GO = { x: 1110, y: 300, r: 78 };

function blender(g, x, y, fill, col, spin, t) {
  // gövde
  rrect(g, x - 90, y + 110, 180, 90, 22, lg(g, x - 90, 0, x + 90, 0, ['#5a6a7a', '#a8b8c8', '#4a5a6a'])); circle(g, x, y + 156, 20, spin ? '#7aff8a' : '#2a3a4a', '#ffffff', 3);
  // hazne
  g.save(); g.beginPath(); g.moveTo(x - 80, y - 150); g.lineTo(x + 80, y - 150); g.lineTo(x + 60, y + 110); g.lineTo(x - 60, y + 110); g.closePath(); g.clip();
  g.fillStyle = 'rgba(220,240,255,.35)'; g.fillRect(x - 90, y - 160, 180, 280);
  if (fill > 0) { const top = y + 110 - 250 * fill; g.fillStyle = lg(g, 0, top, 0, y + 110, [shade(col, .25), col]); g.beginPath(); g.moveTo(x - 90, top + (spin ? Math.sin(t * 20) * 6 : 0)); for (let i = 0; i <= 10; i++) g.lineTo(x - 90 + i * 18, top + (spin ? Math.sin(t * 20 + i) * 6 : 0)); g.lineTo(x + 90, y + 120); g.lineTo(x - 90, y + 120); g.fill(); }
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 80, y - 150); g.lineTo(x - 60, y + 110); g.lineTo(x + 60, y + 110); g.lineTo(x + 80, y - 150); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 8; g.beginPath(); g.moveTo(x - 56, y - 130); g.lineTo(x - 42, y + 80); g.stroke();
  rrect(g, x - 88, y - 170, 176, 24, 10, '#3a4a5a'); rrect(g, x - 20, y - 188, 40, 22, 8, '#3a4a5a');
  g.save(); g.translate(x, y + 96); g.rotate(spin ? t * 40 : 0); g.fillStyle = '#c8d0d8'; for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.beginPath(); g.ellipse(18, 0, 18, 5, 0, 0, TAU); g.fill(); } g.restore();
}
function glass(g, x, y, col, k, t) {
  g.save(); g.beginPath(); g.moveTo(x - 46, y - 110); g.lineTo(x + 46, y - 110); g.lineTo(x + 36, y); g.lineTo(x - 36, y); g.closePath(); g.clip();
  g.fillStyle = 'rgba(220,240,255,.35)'; g.fillRect(x - 50, y - 120, 100, 130);
  if (k > 0) { g.fillStyle = lg(g, 0, y - 100 * k, 0, y, [shade(col, .3), col]); g.fillRect(x - 50, y - 100 * k, 100, 100 * k); }
  g.restore(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 46, y - 110); g.lineTo(x - 36, y); g.lineTo(x + 36, y); g.lineTo(x + 46, y - 110); g.stroke();
  if (k >= 1) { g.strokeStyle = '#ff5a8a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 10, y - 90); g.lineTo(x + 30, y - 150); g.stroke(); circle(g, x - 30, y - 108, 16, '#ffe24a', '#e8a010', 2); }
}

export class Juice extends Game {
  static meta = {
    id: 'juice', title: 'Meyve Suyu', tagline: 'Siparişteki meyveleri say, sıkacağa at, meyve suyu yap!', category: 'Eğitim',
    color: '#ff9a1a', music: 'happy', bpm: 108,
    tutorial: [
      { text: 'Siparişe bak', say: 'Meyve suyu siparişi geldi! Kaç tane, hangi meyve? Karta bak.' },
      { text: 'Meyveleri at, çalıştır', say: 'İstenen meyvelere basıp sıkacağa at. Sonra yeşil düğmeye bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 6, adult: 7 }[this.profile];
    this.duration = this.profile === 'adult' ? 160 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.order = []; this.inB = {}; this.fly = []; this.items = []; this.spin = -1; this.made = 0; this.col = '#ff9a1a';
    this.later(.4, () => this.newOrder(true));
  }
  get progress() { return this.made / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  left(k) { const o = this.order.find(o => o.k === k); return o ? o.n - (this.inB[k] || 0) : -1; }
  get complete() { return this.order.length && this.order.every(o => (this.inB[o.k] || 0) === o.n); }
  get spots() { if (this.spin >= 0 || !this.order.length) return []; if (this.complete && !this.fly.length) return [GO]; return this.items.filter(i => this.left(i.k) > 0).concat(this.items.filter(i => !(this.left(i.k) > 0))); }
  endSub() { return `${this.made} bardak meyve suyu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newOrder(first) {
    if (this.ending) return;
    const nk = { toddler: 1, child: 2, adult: 3 }[this.profile], mx = { toddler: 2, child: 3, adult: 3 }[this.profile];
    const ks = KINDS.slice().sort(() => this.random() - .5); this.order = ks.slice(0, nk).map(k => ({ k, n: 1 + Math.floor(this.random() * mx) }));
    this.inB = {}; this.fly = []; this.spin = -1; this.born = this.time; this.ask = this.time; this.wrong = 0;
    // tezgâh: istenenlerden fazlası + başka meyveler
    const pile = []; for (const o of this.order) for (let i = 0; i < o.n + 1; i++) pile.push(o.k); const extra = ks.slice(nk, nk + (this.profile === 'toddler' ? 1 : 2)); for (const k of extra) for (let i = 0; i < 2; i++) pile.push(k);
    const n = pile.length, cols = Math.ceil(n / 2), gap = 1100 / cols; pile.sort(() => this.random() - .5);
    this.items = pile.map((k, i) => ({ k, x: 90 + gap * ((i % cols) + .5), y: 560 + Math.floor(i / cols) * 92, rot: (this.random() - .5) * .6, id: i }));
    this.col = this.mixCol();
    audio.say(`${first ? 'Sipariş geldi! ' : ''}${this.orderText()} lütfen!`, true);
  }
  orderText() { return this.order.map(o => `${NUM[o.n]} ${FR[o.k].n}`).join(', ').replace(/^./, c => c.toLocaleUpperCase('tr-TR')); }
  mixCol() { const cs = this.order.map(o => FR[o.k].j); if (cs.length === 1) return cs[0]; let r = 0, gg = 0, b = 0; for (const c of cs) { r += parseInt(c.slice(1, 3), 16); gg += parseInt(c.slice(3, 5), 16); b += parseInt(c.slice(5, 7), 16); } const h = v => Math.round(v / cs.length).toString(16).padStart(2, '0'); return `#${h(r)}${h(gg)}${h(b)}`; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.fly) { f.t = Math.min(1, f.t + dt * 2.4); if (f.t >= 1 && !f.done) { f.done = true; this.inB[f.k] = (this.inB[f.k] || 0) + 1; audio.sfx.drip(); } }
    this.fly = this.fly.filter(f => !f.done);
    if (this.order.length && this.spin < 0 && !this.ending && this.time - this.ask > 10) { this.ask = this.time; audio.say(this.complete ? 'Hepsi tamam! Yeşil düğmeye bas.' : `Sipariş: ${this.orderText()}.`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.made >= 3, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.spin >= 0 || !this.order.length || this.time - this.born < .5) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1;
    if (Math.hypot(ev.x - GO.x, ev.y - GO.y) < GO.r * tol) {
      if (!this.complete || this.fly.length) { audio.sfx.soft(); this.combo = 0; if (this.time - this.talkT > 2) { this.talkT = this.time; const m = this.order.find(o => this.left(o.k) > 0); audio.say(m ? `Daha ${NUM[this.left(m.k)]} ${FR[m.k].n} lazım!` : 'Bir saniye, meyveler düşüyor!', true); } return true; }
      this.spin = this.time; audio.sfx.rumble ? audio.sfx.rumble() : audio.sfx.whoosh(); audio.say('Vırrrr! Karışıyor!', true); this.later(2, () => this.serve()); return true;
    }
    const it = this.items.find(i => Math.hypot(ev.x - i.x, ev.y - i.y) < 52 * tol);
    if (!it) return true;
    const L = this.left(it.k) - this.fly.filter(f => f.k === it.k).length;
    if (L <= 0) {
      it.shake = this.time; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(L === 0 ? `Yeterince ${FR[it.k].n} var!` : `${FR[it.k].n[0].toLocaleUpperCase('tr-TR') + FR[it.k].n.slice(1)} siparişte yok.`, true); }
      return true;
    }
    this.items.splice(this.items.indexOf(it), 1); this.fly.push({ k: it.k, x: it.x, y: it.y, t: 0, rot: it.rot }); this.hits++; this.combo++; this.score += 6 + Math.min(6, this.combo); audio.sfx.whoosh();
    const after = L - 1; if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(after > 0 ? `${NUM[(this.inB[it.k] || 0) + this.fly.filter(f => f.k === it.k).length][0].toLocaleUpperCase('tr-TR') + NUM[(this.inB[it.k] || 0) + this.fly.filter(f => f.k === it.k).length].slice(1)}!` : `${FR[it.k].n[0].toLocaleUpperCase('tr-TR') + FR[it.k].n.slice(1)} tamam!`, true); }
    if (this.order.every(o => this.left(o.k) - this.fly.filter(f => f.k === o.k).length === 0)) this.later(.6, () => { if (this.spin < 0) { this.talkT = this.time; audio.say('Hepsi tamam! Şimdi yeşil düğmeye bas!', true); } });
    return true;
  }
  serve() {
    this.made++; this.score += 30; audio.sfx.win(); this.fx.confetti(BL.x + 260, 420, [this.col, '#ffffff', '#ffe27a'], 50);
    audio.say(['Afiyet olsun! Çok lezzetli!', 'Mmm, taze meyve suyu!', 'Harika bir meyve suyu!'][this.made % 3], true);
    if (this.made >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün siparişleri hazırladın! Meyve suyu ustası!', true); }); this.later(5, () => this.finish(true, 'MEYVE SUYU USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.made / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.8, () => this.showBanner(`ETAP ${st}`, 'Yeni siparişler!')); }
    this.later(2.8, () => this.newOrder(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff2d8', '#ffe0b0']); g.fillRect(0, 0, W, H);
    for (let y = 0; y < 500; y += 50) for (let x = (y / 50 % 2) * 50; x < W; x += 100) { g.fillStyle = 'rgba(255,170,60,.12)'; g.fillRect(x, y, 50, 50); }
    g.fillStyle = lg(g, 0, 500, 0, H, ['#c88a4a', '#9a6a3a']); g.fillRect(0, 500, W, H - 500); g.fillStyle = '#e8b878'; g.fillRect(0, 500, W, 14);
    for (const [x, c] of [[120, '#ff9a1a'], [220, '#d8203a'], [1160, '#fff07a']]) { rrect(g, x - 30, 380, 60, 110, 14, 'rgba(255,255,255,.4)', 'rgba(255,255,255,.8)', 3); rrect(g, x - 26, 420, 52, 66, 10, c); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // sipariş kartı
    if (this.order.length) { const h = 70 + this.order.length * 64; rrect(g, 40, 90, 290, h, 20, 'rgba(255,255,255,.96)', '#ff9a1a', 5); text(g, 'SİPARİŞ', 185, 116, 20, '#8a4a0a', { stroke: null, shadowBlur: 0 });
      this.order.forEach((o, i) => { const y = 170 + i * 64, have = this.inB[o.k] || 0; for (let j = 0; j < o.n; j++) { const fx = 80 + j * 54; fruit(g, o.k, fx, y, .75, 0); if (j < have) { circle(g, fx, y, 24, 'rgba(255,255,255,.6)'); text(g, '✓', fx, y, 26, '#2a9a3a', { stroke: null, shadowBlur: 0 }); } } text(g, `${o.n} ${FR[o.k].n.toLocaleUpperCase('tr-TR')}`, 270, y, 18, '#5a3a0a', { stroke: null, shadowBlur: 0 }); }); }
    const tot = this.order.reduce((s, o) => s + o.n, 0) || 1, inn = Object.values(this.inB).reduce((s, v) => s + v, 0), spin = this.spin >= 0 && this.time - this.spin < 2;
    softShadow(g, BL.x, BL.y + 200, 110, 14, .35, 0, 0);
    // haznede meyve parçaları
    if (!spin && this.spin < 0) { let j = 0; for (const o of this.order) for (let i = 0; i < (this.inB[o.k] || 0); i++, j++) fruit(g, o.k, BL.x - 36 + (j % 3) * 36, BL.y + 80 - Math.floor(j / 3) * 34, .8, j); }
    blender(g, BL.x, BL.y, this.spin >= 0 ? .8 : inn / tot * .25, this.col, spin, t);
    for (const f of this.fly) { const e = f.t * f.t * (3 - 2 * f.t); fruit(g, f.k, f.x + (BL.x - f.x) * e, f.y + (BL.y - 150 - f.y) * e - Math.sin(f.t * Math.PI) * 160, 1.2 - .4 * e, f.rot + f.t * 6); }
    // bardak
    const gk = this.spin >= 0 ? clamp((this.time - this.spin - 1.2) / .8, 0, 1) : 0; glass(g, BL.x + 260, 470, this.col, gk, t);
    if (gk > 0 && gk < 1) { g.strokeStyle = this.col; g.lineWidth = 8; g.beginPath(); g.moveTo(BL.x + 60, BL.y + 120); g.quadraticCurveTo(BL.x + 200, BL.y + 80, BL.x + 260, 380); g.stroke(); }
    // çalıştır düğmesi
    const ready = this.complete && !this.fly.length && this.spin < 0;
    if (ready) glow(g, GO.x, GO.y, GO.r * 1.7, '#7aff8a', .5 + .25 * Math.sin(t * 6));
    circle(g, GO.x, GO.y + 7, GO.r, '#1a5a2a'); circle(g, GO.x, GO.y, GO.r, rg(g, GO.x - 20, GO.y - 24, 4, GO.x, GO.y, GO.r, ready ? ['#c8ffc8', '#3ac85a', '#1a8a3a'] : ['#d8d8d8', '#9aa0a0', '#6a7070']));
    text(g, 'ÇALIŞTIR', GO.x, GO.y, 21, '#ffffff', { stroke: 'rgba(0,50,10,.6)', shadowBlur: 0 });
    for (const it of this.items) { const sh = it.shake && this.time - it.shake < .4 ? Math.sin(t * 60) * 6 : 0, hl = this.profile === 'toddler' && this.left(it.k) - this.fly.filter(f => f.k === it.k).length > 0 && this.time - this.ask > 5; if (hl) glow(g, it.x, it.y, 70, '#ffffff', .5); softShadow(g, it.x, it.y + 34, 34, 7, .3, 0, 0); fruit(g, it.k, it.x + sh, it.y, 1.25, it.rot); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 470, 20, 340, 52, 26, 'rgba(255,255,255,.94)', '#ff9a1a', 4); text(g, `BARDAK: ${this.made} / ${this.goal}`, 640, 46, 21, '#6a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { glass(g, x + s * .05, y + s * .34, '#ff9a1a', 1, t); fruit(g, 'orange', x - s * .24, y + s * .22, s / 300, 0); fruit(g, 'apple', x + s * .3, y + s * .26, s / 330, .2); }
}
register(Juice);
