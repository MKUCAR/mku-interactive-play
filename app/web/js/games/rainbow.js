// Gökkuşağı — yağmurdan sonra gri bir gökyüzü. Yere saçılmış boya kovalarından sıradaki rengin kovasına bas:
// gökkuşağına o renk şeridi eklenir. Yedi renk tamamlanınca güneş açar, kuşlar uçar, çiçekler açılır.
// Minik: sıradaki kova parlar. Çocuk: ses rengi söyler. Yetişkin: kovalar her basışta yer değiştirir, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const BANDS = [
  { n: 'kırmızı', c: '#ff3a3a' }, { n: 'turuncu', c: '#ff8a1a' }, { n: 'sarı', c: '#ffe02a' }, { n: 'yeşil', c: '#3ac84a' },
  { n: 'mavi', c: '#2aa8ff' }, { n: 'lacivert', c: '#3a4ad8' }, { n: 'mor', c: '#9a3ad8' },
];
const CX = 640, CY = 470, R0 = 330, BW = 26;
const SLOTS = [[110, 330], [250, 610], [440, 650], [640, 690], [840, 650], [1030, 610], [1170, 330], [130, 520], [1150, 520]];
const cap = s => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);

function bucket(g, x, y, s, col, t) {
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(g, 6, 44, 52, 12, .4, 0, 0);
  g.fillStyle = lg(g, -44, 0, 44, 0, ['#8a92a0', '#e8ecf2', '#a8b0bc', '#6a7280']); g.beginPath(); g.moveTo(-44, -30); g.lineTo(44, -30); g.lineTo(36, 44); g.lineTo(-36, 44); g.closePath(); g.fill();
  rrect(g, -42, -4, 84, 22, 3, col); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-38, -2, 76, 5);
  ellipse(g, 0, -30, 44, 11, '#6a7280'); ellipse(g, 0, -29, 39, 8.5, rg(g, -10, -32, 1, 0, -29, 40, [shade(col, .4), col, shade(col, -.3)]));
  ellipse(g, -12, -31, 10, 3, 'rgba(255,255,255,.55)');
  g.fillStyle = col; g.beginPath(); g.moveTo(30, -26); g.quadraticCurveTo(46, -10, 40, 10); g.quadraticCurveTo(36, 18, 34, 6); g.quadraticCurveTo(34, -10, 26, -24); g.fill(); circle(g, 38, 14, 4, col);
  g.strokeStyle = '#5a626e'; g.lineWidth = 3; g.beginPath(); g.arc(0, -30, 46, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  g.restore();
}

export class Rainbow extends Game {
  static meta = {
    id: 'rainbow', title: 'Gökkuşağı', tagline: 'Boya kovalarına sırayla bas, gökyüzüne gökkuşağı çiz!', category: 'Eğitim',
    color: '#ffe02a', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Sıradaki rengin kovasına bas', say: 'Yağmur dindi! Gökkuşağını birlikte boyayalım. Sıradaki rengin kovasına bas.' },
      { text: 'Kırmızı, turuncu, sarı, yeşil, mavi, lacivert, mor', say: 'Gökkuşağının renkleri: kırmızı, turuncu, sarı, yeşil, mavi, lacivert, mor.' },
    ],
  };
  setup() {
    this.goalR = { toddler: 1, child: 2, adult: 3 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.rains = 0; this.paint = []; this.sun = 0;
    this.drops = Array.from({ length: 110 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 500 + Math.random() * 300 }));
    this.birds = [];
    this.newRainbow(true);
  }
  get progress() { return (this.rains + this.bi / BANDS.length * .95) / this.goalR; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.pots; }
  endSub() { return `${this.rains} gökkuşağı çizildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  layout() {
    const idx = [...SLOTS.keys()].sort(() => this.random() - .5).slice(0, 7);
    this.pots = BANDS.map((b, i) => ({ i, b, x: SLOTS[idx[i]][0], y: SLOTS[idx[i]][1], born: this.time + i * .06 }));
  }
  newRainbow(first) {
    this.bi = 0; this.fill = BANDS.map(() => 0); this.sun = 0; this.done = false; this.layout();
    if (first) this.later(.4, () => audio.say('Yağmur dindi! Gökkuşağı yapalım. İlk renk kırmızı!', true));
    else audio.say('Bir gökkuşağı daha! İlk renk kırmızı!', true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (let i = 0; i < BANDS.length; i++) if (i < this.bi) this.fill[i] = Math.min(1, this.fill[i] + dt * 1.4);
    for (const d of this.drops) { d.y += d.v * dt; d.x -= d.v * .15 * dt; if (d.y > H) { d.y = -20; d.x = Math.random() * (W + 200); } }
    for (const p of this.paint) p.t += dt * 1.5; this.paint = this.paint.filter(p => p.t < 1);
    if (this.done) this.sun = Math.min(1, this.sun + dt * .6);
    for (const b of this.birds) { b.x += b.v * dt; b.y += Math.sin(this.time * 2 + b.ph) * 20 * dt; } this.birds = this.birds.filter(b => b.x < W + 80);
    if (!this.done && !this.ending && this.time - this.talkT > 10) { this.talkT = this.time; audio.say(`Sırada ${BANDS[this.bi].n} var. ${cap(BANDS[this.bi].n)} kovayı bul!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.rains >= 2, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.done || this.bi >= BANDS.length) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, p = this.pots.find(p => !p.used && Math.hypot(ev.x - p.x, ev.y - p.y) < 75 * tol);
    if (!p) return true;
    if (p.i !== this.bi) {
      p.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Bu ${p.b.n}. Sırada ${BANDS[this.bi].n} var!`, true); }
      return true;
    }
    p.used = true; this.paint.push({ x0: p.x, y0: p.y - 30, c: p.b.c, t: 0, band: this.bi });
    this.bi++; this.hits++; this.combo++; this.score += 10; this.talkT = this.time;
    const nid = 'rb' + this.bi; audio.noteOn(nid, [262, 294, 330, 349, 392, 440, 494][this.bi - 1], .3, 'bell'); this.later(.5, () => audio.noteOff(nid));
    this.fx.burst(p.x, p.y - 30, { n: 18, colors: [p.b.c, '#ffffff'], speed: 240, life: .6, size: 6, gravity: 300 });
    if (this.bi >= BANDS.length) { this.later(.8, () => this.complete()); return true; }
    audio.say(`${cap(p.b.n)}! Sırada ${BANDS[this.bi].n}.`, true);
    if (this.profile === 'adult') { const rest = this.pots.filter(q => !q.used), idx = [...SLOTS.keys()].filter(k => !this.pots.some(q => q.used && q.x === SLOTS[k][0] && q.y === SLOTS[k][1])).sort(() => this.random() - .5); rest.forEach((q, i) => { q.x = SLOTS[idx[i]][0]; q.y = SLOTS[idx[i]][1]; q.born = this.time; }); }
    return true;
  }
  complete() {
    this.done = true; this.rains++; this.score += 60; audio.sfx.cheer(); audio.sfx.win();
    this.fx.confetti(CX, CY - R0, BANDS.map(b => b.c), 70);
    for (let i = 0; i < 5; i++) this.birds.push({ x: -40 - i * 60, y: 160 + this.random() * 140, v: 160 + this.random() * 60, ph: i });
    audio.say(['Muhteşem bir gökkuşağı! Güneş de açtı!', 'Yedi renk tamam! Ne güzel!', 'Gökyüzü rengarenk oldu!'][this.rains % 3], true);
    if (this.rains >= this.goalR) { this.ending = true; this.later(4.2, () => this.finish(true, 'GÖKKUŞAĞI USTASI!')); return; }
    this.stage = Math.min(3, this.rains + 1);
    this.later(5, () => { this.showBanner(`ETAP ${this.stage}`, 'Yine yağmur yağdı!'); this.newRainbow(false); });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('grass', W, H, { uA: [.22, .42, .14], uB: [.5, .7, .28], uSoil: [.28, .22, .12], uStripe: .05, uStripeW: 160, uDry: .1, uDensity: 1 }, null, 77), 0, 0, W, H);
    // tepe ve gökyüzü alanı üstte yer alır; ıslak çimen parlaması
    g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 400; i++) { g.fillRect(Math.random() * W, 360 + Math.random() * 360, 2, 1); }
    return c;
  }
  draw(g, t) {
    const sk = this.sun;
    // gökyüzü: gri → mavi
    const top = sk ? `rgb(${Math.round(120 - 60 * sk)},${Math.round(130 + 50 * sk)},${Math.round(150 + 95 * sk)})` : '#78828e';
    g.fillStyle = lg(g, 0, 0, 0, 400, [top, sk ? `rgb(${Math.round(170 + 30 * sk)},${Math.round(180 + 50 * sk)},${Math.round(190 + 60 * sk)})` : '#aab2bc']); g.fillRect(0, 0, W, 420);
    if (sk > 0) { glow(g, 1120, 90, 220 * sk, '#fff6c0', .7 * sk); circle(g, 1120, 90, 56 * sk, rg(g, 1110, 80, 4, 1120, 90, 56, ['#ffffff', '#fff0a0', '#ffc83a'])); }
    // tepeler
    g.fillStyle = lg(g, 0, 300, 0, 420, ['#6aa84a', '#4a8a32']); g.beginPath(); g.moveTo(0, 420); g.bezierCurveTo(200, 300, 420, 300, 640, 380); g.bezierCurveTo(860, 300, 1100, 290, W, 360); g.lineTo(W, 420); g.fill();
    g.save(); g.beginPath(); g.rect(0, 400, W, H); g.clip(); g.drawImage(this.bg(), 0, 0); g.restore();
    g.fillStyle = 'rgba(40,80,30,.25)'; g.fillRect(0, 400, W, 6);
    // gökkuşağı
    g.save(); g.lineCap = 'butt';
    for (let i = 0; i < BANDS.length; i++) { const f = this.fill[i]; if (f <= 0) continue; const r = R0 - i * BW; g.strokeStyle = BANDS[i].c; g.globalAlpha = .88; g.lineWidth = BW + 1; g.beginPath(); g.arc(CX, CY, r, Math.PI, Math.PI + Math.PI * f); g.stroke(); }
    g.globalAlpha = .25; g.strokeStyle = '#ffffff'; g.lineWidth = 6; if (this.fill[0] > 0) { g.beginPath(); g.arc(CX, CY, R0 + 10, Math.PI, Math.PI + Math.PI * this.fill[0]); g.stroke(); }
    g.restore();
    if (!this.done) { g.save(); g.setLineDash([10, 12]); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(CX, CY, R0 - (this.bi) * BW, Math.PI, TAU); g.stroke(); g.restore(); }
    // bulutlar (rengin uçlarında)
    for (const [x, y, s] of [[CX - R0 + 80, CY - 10, 1.2], [CX + R0 - 80, CY - 10, 1.2], [260, 110, .9], [760, 70, .8]]) { const cc = sk > .5 ? ['#ffffff', '#e8eef6'] : ['#c8ccd4', '#8a929e']; for (const [dx, dy, rr] of [[-50, 10, 40], [0, -10, 54], [50, 8, 42], [20, 24, 40], [-20, 26, 38]]) circle(g, x + dx * s, y + dy * s, rr * s, rg(g, x + dx * s - 10, y + dy * s - 14, 4, x + dx * s, y + dy * s, rr * s, cc)); }
    // yağmur (güneş çıkınca kesilir)
    if (sk < 1) { g.strokeStyle = `rgba(220,230,255,${.35 * (1 - sk)})`; g.lineWidth = 2; g.beginPath(); for (const d of this.drops) { g.moveTo(d.x, d.y); g.lineTo(d.x - 4, d.y + 18); } g.stroke(); }
    for (const b of this.birds) { g.strokeStyle = '#2a2a3a'; g.lineWidth = 3; const f = Math.sin(this.time * 12 + b.ph) * 8; g.beginPath(); g.moveTo(b.x - 14, b.y - f); g.quadraticCurveTo(b.x - 6, b.y - 6, b.x, b.y); g.quadraticCurveTo(b.x + 6, b.y - 6, b.x + 14, b.y - f); g.stroke(); }
    // boya akışı
    for (const p of this.paint) { const k = p.t, r = R0 - p.band * BW, tx = CX - r, ty = CY, x = p.x0 + (tx - p.x0) * k, y = p.y0 + (ty - p.y0) * k - Math.sin(k * Math.PI) * 140; for (let i = 0; i < 6; i++) circle(g, x - (tx - p.x0) * .03 * i, y + i * 6, 14 - i * 2, p.c); }
    // kovalar
    const hint = this.profile !== 'adult' && !this.done ? this.bi : -1;
    for (const p of this.pots) {
      if (p.used) continue; const k = clamp((this.time - p.born) / .35, 0, 1); if (k <= 0) continue;
      const sh = p.shake ? Math.sin(t * 50) * 7 * p.shake : 0; if (p.shake) p.shake = Math.max(0, p.shake - .03);
      if (p.i === hint && (this.profile === 'toddler' || this.time - this.talkT > 4)) glow(g, p.x, p.y, 100, '#ffffff', .4 + .2 * Math.sin(t * 5));
      bucket(g, p.x + sh, p.y, k * 1.15, p.b.c, t);
      text(g, p.b.n.toLocaleUpperCase('tr-TR'), p.x, p.y + 70, 18, '#ffffff', { stroke: 'rgba(0,0,0,.6)', shadowBlur: 0 });
    }
    vignette(g, .2, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 10, w = 400, h = 84, b = this.done ? null : BANDS[this.bi];
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 6; rrect(g, x0, y0, w, h, 28, lg(g, 0, y0, 0, y0 + h, ['#ffffff', '#f2f2f8']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 24, null, b ? b.c : '#ffe02a', 5);
    text(g, b ? `SIRADA: ${b.n.toLocaleUpperCase('tr-TR')}` : 'GÖKKUŞAĞI!', 640, y0 + 32, 28, b ? shade(b.c, -.45) : '#5a4a10', { stroke: null, shadowBlur: 0 });
    for (let i = 0; i < BANDS.length; i++) { const x = 640 - 3 * 34 + i * 34; circle(g, x, y0 + 62, 12, i < this.bi ? BANDS[i].c : 'rgba(0,0,0,.08)'); if (i === this.bi && !this.done) { g.strokeStyle = BANDS[i].c; g.lineWidth = 3; g.beginPath(); g.arc(x, y0 + 62, 14 + Math.sin(t * 6) * 2, 0, TAU); g.stroke(); } }
  }
  drawIcon(g, x, y, s, t) { g.save(); g.lineCap = 'butt'; for (let i = 0; i < 7; i++) { g.strokeStyle = BANDS[i].c; g.lineWidth = s * .07; g.beginPath(); g.arc(x, y + s * .25, s * .5 - i * s * .065, Math.PI, TAU); g.stroke(); } g.restore(); bucket(g, x + s * .32, y + s * .28, s / 300, '#ff3a3a', t); }
}
register(Rainbow);
