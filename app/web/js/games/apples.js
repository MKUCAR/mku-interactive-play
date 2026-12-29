// Elma Hasadı — bahçede elma ağacı! Ağacın gövdesine bas: ağaç sallanır, elmalar düşer. Yere düşen elmalara basıp sepete
// topla. Sepetin üstünde kaç elma istendiği yazar; tam o kadar toplayınca sepet çiftlik arabasına gider. Minik: 3 elma,
// çürük yok. Çocuk: 3–6 elma, arada çürük elma düşer (onu toplama). Yetişkin: kırmızı ve yeşil sepet, elmayı rengine göre
// doğru sepete koy; süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const TREE = { x: 470, y: 600 }, TRUNK = { x: 470, y: 470, r: 90 }, GROUND = 640;
const NUM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi'];

function apple(g, x, y, s, kind, rot) {
  const c = kind === 'green' ? '#7ac83a' : kind === 'bad' ? '#8a6a3a' : '#e8303a';
  g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
  g.fillStyle = rg(g, -10, -12, 2, 0, 0, 30, [shade(c, .5), c, shade(c, -.35)]); g.beginPath(); g.moveTo(0, -18); g.bezierCurveTo(24, -32, 36, 4, 16, 26); g.quadraticCurveTo(0, 32, -16, 26); g.bezierCurveTo(-36, 4, -24, -32, 0, -18); g.fill();
  if (kind === 'bad') { circle(g, -6, 4, 7, '#5a3a1a'); circle(g, 9, -4, 5, '#5a3a1a'); }
  g.strokeStyle = '#5a3a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -18); g.lineTo(3, -30); g.stroke(); g.fillStyle = '#4aa83a'; g.beginPath(); g.ellipse(10, -28, 9, 4, -.4, 0, TAU); g.fill();
  ellipse(g, -9, -8, 6, 3.5, 'rgba(255,255,255,.5)', -.6);
  g.restore();
}
function basket(g, x, y, s, col, n, need) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = '#8a5a2a'; g.lineWidth = 8; g.beginPath(); g.arc(0, -40, 66, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  for (let i = 0; i < Math.min(n, 8); i++) apple(g, -40 + (i % 4) * 27, -46 - Math.floor(i / 4) * 18, .8, col === '#7ac83a' ? 'green' : 'red', i);
  g.fillStyle = lg(g, -80, 0, 80, 0, ['#a8703a', '#d8a060', '#a8703a']); g.beginPath(); g.moveTo(-80, -50); g.lineTo(80, -50); g.lineTo(64, 30); g.lineTo(-64, 30); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(90,50,20,.45)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-78 + i * 4, -30 + i * 16); g.lineTo(78 - i * 4, -30 + i * 16); g.stroke(); }
  if (col) rrect(g, -80, -56, 160, 12, 6, col);
  if (need) { rrect(g, -46, -10, 92, 40, 12, 'rgba(255,255,255,.95)', '#8a5a2a', 3); text(g, `${n} / ${need}`, 0, 10, 24, '#5a3a0a', { stroke: null, shadowBlur: 0 }); }
  g.restore();
}

export class Apples extends Game {
  static meta = {
    id: 'apples', title: 'Elma Hasadı', tagline: 'Ağacı salla, düşen elmaları say ve sepete topla!', category: 'Eğitim',
    color: '#e8303a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Ağacı salla', say: 'Ağacın gövdesine bas, ağaç sallansın, elmalar düşsün!' },
      { text: 'Say ve topla', say: 'Yerdeki elmalara basıp sepete topla. Sepette kaç tane lazım, say!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 5 }[this.profile]; this.duration = this.profile === 'adult' ? 170 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.filled = 0; this.onTree = []; this.ground = []; this.fly = []; this.shake = -9; this.cart = -1;
    this.baskets = this.profile === 'adult' ? [{ x: 950, y: 640, col: '#e8303a', kind: 'red', n: 0, need: 0 }, { x: 1150, y: 640, col: '#7ac83a', kind: 'green', n: 0, need: 0 }] : [{ x: 1030, y: 640, col: null, kind: 'any', n: 0, need: 0 }];
    this.later(.4, () => this.newRound(true));
  }
  get progress() { const b = this.baskets, f = b.reduce((s, x) => s + Math.min(x.n, x.need), 0) / (b.reduce((s, x) => s + x.need, 0) || 1); return (this.filled + f * .9) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { if (this.cart >= 0) return []; const good = this.ground.filter(a => a.landed && a.kind !== 'bad' && this.basketFor(a) && this.basketFor(a).n + this.fly.filter(f => f.b === this.basketFor(a)).length < this.basketFor(a).need); return good.length ? good : [TRUNK]; }
  endSub() { return `${this.filled} sepet doldu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  basketFor(a) { return this.baskets.find(b => b.kind === 'any' || b.kind === a.kind); }
  newRound(first) {
    if (this.ending) return;
    for (const b of this.baskets) { b.n = 0; b.need = this.profile === 'toddler' ? 3 : this.profile === 'child' ? 3 + Math.floor(this.random() * 4) : 2 + Math.floor(this.random() * 3); }
    this.cart = -1; this.ground = []; this.onTree = [];
    const kinds = []; for (const b of this.baskets) for (let i = 0; i < b.need + 2; i++) kinds.push(b.kind === 'any' ? 'red' : b.kind); if (this.profile !== 'toddler') for (let i = 0; i < 2; i++) kinds.push('bad');
    kinds.sort(() => this.random() - .5); kinds.forEach((k, i) => { const a = this.random() * TAU, r = Math.sqrt(this.random()) * 170; this.onTree.push({ kind: k, x: TREE.x + Math.cos(a) * r * 1.2, y: 250 + Math.sin(a) * r * .75, rot: this.random() }); });
    this.ask = this.time; const t = this.profile === 'adult' ? `Kırmızı sepete ${NUM[this.baskets[0].need]}, yeşil sepete ${NUM[this.baskets[1].need]} elma!` : `Sepete ${NUM[this.baskets[0].need]} elma lazım!`;
    audio.say(first ? `Elma toplama zamanı! Ağacı salla. ${t}` : t, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const a of this.ground) if (!a.landed) { a.vy += 900 * dt; a.y = Math.min(a.gy, a.y + a.vy * dt); a.x = clamp(a.x + a.vx * dt, 120, 860); if (a.y >= a.gy) { a.landed = true; a.vy = 0; a.vx = 0; audio.sfx.hit(); } }
    for (const f of this.fly) { f.t = Math.min(1, f.t + dt * 2.4); if (f.t >= 1 && !f.done) { f.done = true; f.b.n++; audio.sfx.coin(1 + f.b.n * .05); this.afterPut(f.b); } } this.fly = this.fly.filter(f => !f.done);
    if (this.cart < 0 && !this.ending && this.time - this.ask > 11) { this.ask = this.time; audio.say(this.ground.some(a => a.kind !== 'bad') ? 'Yerdeki elmalara bas, sepete koy!' : 'Ağacın gövdesine bas, salla!', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.filled >= 2, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.cart >= 0) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    const ok = a => a.kind !== 'bad' && this.basketFor(a) && this.basketFor(a).n + this.fly.filter(f => f.b === this.basketFor(a)).length < this.basketFor(a).need;
    const a = this.ground.filter(a => a.landed && Math.hypot(ev.x - a.x, ev.y - a.y) < 55 * tol).sort((p, q) => (ok(q) - ok(p)) || (Math.hypot(ev.x - p.x, ev.y - p.y) - Math.hypot(ev.x - q.x, ev.y - q.y)))[0];
    if (a) {
      if (a.kind === 'bad') { a.shakeT = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Iyy, bu elma çürük! Onu toplamayalım.', true); } return true; }
      const b = this.basketFor(a), pending = this.fly.filter(f => f.b === b).length;
      if (b.n + pending >= b.need) { a.shakeT = this.time; audio.sfx.soft(); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.profile === 'adult' ? `${b.kind === 'red' ? 'Kırmızı' : 'Yeşil'} sepet doldu!` : 'Sepet doldu! Fazlasına gerek yok.', true); } if (this.profile === 'adult') this.misses++; return true; }
      this.ground.splice(this.ground.indexOf(a), 1); this.fly.push({ a, b, x: a.x, y: a.y, t: 0 }); this.hits++; this.combo++; this.score += 8 + Math.min(8, this.combo); audio.sfx.whoosh();
      return true;
    }
    if (Math.hypot(ev.x - TRUNK.x, ev.y - TRUNK.y) < TRUNK.r * tol || (ev.y < 470 && Math.hypot(ev.x - TREE.x, ev.y - 260) < 230)) {
      if (!this.onTree.length) { if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Ağaçta elma kalmadı!', true); } return true; }
      this.shake = this.time; audio.sfx.rumble ? audio.sfx.rumble() : audio.sfx.whoosh();
      const n = Math.min(this.onTree.length, 2 + Math.floor(this.random() * 3)); for (let i = 0; i < n; i++) { const k = Math.floor(this.random() * this.onTree.length), o = this.onTree.splice(k, 1)[0]; this.later(.1 + i * .12, () => this.ground.push({ kind: o.kind, x: o.x, y: o.y, vx: (this.random() - .5) * 420, vy: -60, rot: o.rot, gy: GROUND - 10 - this.random() * 60, landed: false })); }
      return true;
    }
    return true;
  }
  afterPut(b) {
    if (b.n < b.need) { if (this.time - this.talkT > .8) { this.talkT = this.time; audio.say(`${NUM[b.n][0].toLocaleUpperCase('tr-TR') + NUM[b.n].slice(1)}!`, true); } return; }
    if (!this.baskets.every(x => x.n >= x.need)) { this.talkT = this.time; audio.say(this.profile === 'adult' ? 'Bu sepet tamam! Diğerini de doldur.' : 'Tamam!', true); return; }
    this.cart = this.time; this.filled++; this.score += 30; audio.sfx.win(); this.fx.confetti(this.baskets[0].x, 520, ['#e8303a', '#7ac83a', '#ffe27a'], 50);
    audio.say(['Sepet doldu! Çiftliğe gidiyor!', 'Tam istediği kadar! Aferin!', 'Harika saydın!'][this.filled % 3], true);
    if (this.filled >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün elmaları topladın! Hasat bitti!', true); }); this.later(5, () => this.finish(true, 'HASAT USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.filled / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni sepet!')); }
    this.later(3, () => this.newRound(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 520, ['#7ac8ff', '#d8f2ff']); g.fillRect(0, 0, W, 520);
    g.fillStyle = '#8ac86a'; g.beginPath(); g.moveTo(0, 520); for (let x = 0; x <= W; x += 60) g.lineTo(x, 470 + Math.sin(x * .008) * 26); g.lineTo(W, 560); g.lineTo(0, 560); g.fill();
    // ahır
    rrect(g, 1040, 330, 200, 170, 4, lg(g, 1040, 0, 1240, 0, ['#b8302a', '#d84a3a', '#a8281a'])); g.fillStyle = '#7a1a1a'; g.beginPath(); g.moveTo(1020, 334); g.lineTo(1140, 250); g.lineTo(1260, 334); g.fill(); rrect(g, 1100, 400, 80, 100, 4, '#f4ead8'); g.strokeStyle = '#b8302a'; g.lineWidth = 5; g.beginPath(); g.moveTo(1100, 400); g.lineTo(1180, 500); g.moveTo(1180, 400); g.lineTo(1100, 500); g.stroke();
    g.fillStyle = lg(g, 0, 540, 0, H, ['#7ac85a', '#5aa84a']); g.fillRect(0, 540, W, H - 540);
    let sd = 29; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) { const x = r() * W, y = 550 + r() * 170; g.strokeStyle = `rgba(40,110,40,${.3 + r() * .3})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 8, y - 8 - r() * 6); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const sh = this.time - this.shake < .6 ? Math.sin((this.time - this.shake) * 40) * 10 * (1 - (this.time - this.shake) / .6) : 0;
    softShadow(g, TREE.x, GROUND + 10, 240, 26, .3, 0, 0);
    g.fillStyle = lg(g, TREE.x - 40, 0, TREE.x + 40, 0, ['#6a4a2a', '#9a6a3a', '#5a3a1a']); g.beginPath(); g.moveTo(TREE.x - 44, GROUND + 6); g.quadraticCurveTo(TREE.x - 30, 420, TREE.x - 20 + sh * .3, 330); g.lineTo(TREE.x + 20 + sh * .3, 330); g.quadraticCurveTo(TREE.x + 30, 420, TREE.x + 44, GROUND + 6); g.fill();
    const canopy = [[0, -60, 150], [-140, 10, 110], [140, 10, 110], [-80, 90, 110], [80, 90, 110], [0, 40, 130]];
    for (const [dx, dy, r] of canopy) circle(g, TREE.x + dx + sh, 250 + dy, r, rg(g, TREE.x + dx + sh - r * .3, 250 + dy - r * .4, 6, TREE.x + dx + sh, 250 + dy, r, ['#8ae86a', '#4ab83a', '#2a8a2a']));
    for (const o of this.onTree) apple(g, o.x + sh, o.y, 1, o.kind, o.rot);
    if (this.profile !== 'adult' && this.onTree.length && !this.ground.some(a => a.kind !== 'bad') && this.time - this.ask > 4) glow(g, TRUNK.x, TRUNK.y, 110, '#ffffff', .35 + .2 * Math.sin(t * 6));
    for (const a of this.ground) { const s2 = a.shakeT && this.time - a.shakeT < .4 ? Math.sin(t * 60) * 5 : 0; softShadow(g, a.x, a.gy + 26, 24, 6, .3, 0, 0); apple(g, a.x + s2, a.y, 1.15, a.kind, a.rot); }
    for (const b of this.baskets) { let bx = b.x; if (this.cart >= 0) bx += clamp((this.time - this.cart - .8) / 1.2, 0, 1) * 500; softShadow(g, bx, b.y + 30, 80, 12, .35, 0, 0); basket(g, bx, b.y, 1, b.col, b.n, b.need); }
    for (const f of this.fly) { const e = f.t * f.t * (3 - 2 * f.t); apple(g, f.x + (f.b.x - f.x) * e, f.y + (f.b.y - 60 - f.y) * e - Math.sin(f.t * Math.PI) * 140, 1.1, f.a.kind, f.t * 6); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 50, 25, 'rgba(255,255,255,.94)', '#e8303a', 4); text(g, `SEPET: ${this.filled} / ${this.goal}`, 640, 41, 21, '#6a1a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { basket(g, x, y + s * .3, s / 260, null, 3, 0); apple(g, x + s * .2, y - s * .2, s / 140, 'red', .2); }
}
register(Apples);
