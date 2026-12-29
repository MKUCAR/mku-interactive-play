// Sahilde Hazine — dalgalar gelip gider. Dalga çekilince ıslak kumda deniz kabukları, deniz yıldızları ve taşlar belirir.
// Bir sonraki dalga gelmeden üstlerine basıp kovaya topla. Minik: hepsi toplanır, dalgalar yavaş. Çocuk: ses ne isterse
// ("Deniz yıldızlarını topla!") o toplanır. Yetişkin: hızlı dalgalar, yanlış nesne puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const KIND = [
  { k: 'star', n: 'deniz yıldızı', pl: 'deniz yıldızlarını', lab: 'DENİZ YILDIZLARI' },
  { k: 'shell', n: 'deniz kabuğu', pl: 'deniz kabuklarını', lab: 'DENİZ KABUKLARI' },
  { k: 'snail', n: 'salyangoz kabuğu', pl: 'salyangoz kabuklarını', lab: 'SALYANGOZ KABUKLARI' },
  { k: 'pebble', n: 'renkli taş', pl: 'renkli taşları', lab: 'RENKLİ TAŞLAR' },
];
const SHORE = 300;

export function treasure(g, k, x, y, s, rot, col) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  if (k === 'star') { g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 6; g.shadowOffsetY = 3; g.fillStyle = rg(g, -6, -6, 2, 0, 0, 34, [shade(col, .4), col, shade(col, -.3)]); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 13 : 34; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; for (let j = 1; j < 4; j++) circle(g, Math.cos(a) * j * 7, Math.sin(a) * j * 7, 2.2, 'rgba(255,255,255,.55)'); } }
  else if (k === 'shell') { g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 6; g.shadowOffsetY = 3; g.fillStyle = lg(g, 0, -30, 0, 24, [shade(col, .5), col, shade(col, -.2)]); g.beginPath(); g.moveTo(-8, 22); g.bezierCurveTo(-40, 4, -34, -30, 0, -30); g.bezierCurveTo(34, -30, 40, 4, 8, 22); g.closePath(); g.fill(); g.restore(); g.strokeStyle = shade(col, -.3); g.lineWidth = 2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(0, 20); g.lineTo(i * 9, -26 + Math.abs(i) * 3); g.stroke(); } rrect(g, -10, 18, 20, 9, 3, shade(col, -.15)); }
  else if (k === 'snail') { g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 6; g.shadowOffsetY = 3; circle(g, 0, 0, 26, rg(g, -8, -8, 2, 0, 0, 26, [shade(col, .5), col, shade(col, -.3)])); g.restore(); g.strokeStyle = shade(col, -.45); g.lineWidth = 3.5; g.beginPath(); for (let a = 0; a < 12; a += .2) { const r = 24 - a * 1.9; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
  else { g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 6; g.shadowOffsetY = 3; ellipse(g, 0, 0, 26, 18, rg(g, -8, -6, 2, 0, 0, 26, [shade(col, .5), col, shade(col, -.3)])); g.restore(); ellipse(g, -8, -6, 8, 4, 'rgba(255,255,255,.5)', -.3); }
  g.restore();
}

export class Shells extends Game {
  static meta = {
    id: 'shells', title: 'Sahilde Hazine', tagline: 'Dalga çekilince kumdaki hazineleri topla!', category: 'Hareket',
    color: '#2ab8d8', music: 'calm', bpm: 96,
    tutorial: [
      { text: 'Dalga çekilince bak', say: 'Dalga çekilince kumda deniz kabukları ve deniz yıldızları çıkacak!' },
      { text: 'Dalga gelmeden topla', say: 'Yeni dalga gelmeden üstlerine bas, kovana topla!' },
    ],
  };
  setup() {
    this.goal = { toddler: 15, child: 18, adult: 26 }[this.profile];
    this.per = { toddler: 9, child: 7.5, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.list = []; this.cycle = -1; this.want = null; this.bag = [];
    this.t0 = this.time - this.per * .46; this.cycle = 0; this.spawn(true);
    this.later(.4, () => audio.say(this.want ? `${this.want.pl[0].toLocaleUpperCase('tr-TR') + this.want.pl.slice(1)} topla! Dalga gelmeden!` : 'Hazineleri topla! Dalga gelmeden!', true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { const w = this.want; return this.list.filter(o => !o.got && o.vis > .5).sort((a, b) => (w && b.k === w.k) - (w && a.k === w.k)); }
  endSub() { return `${this.hits} hazine toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  // dalganın kıyıdan ne kadar içeri girdiği (y), 0..1 faz
  wave() { const ph = ((this.time - this.t0) / this.per) % 1; const inn = ph < .18 ? ph / .18 : ph < .3 ? 1 : ph < .45 ? 1 - (ph - .3) / .15 : 0; return { ph, y: SHORE + inn * 380 }; }
  spawn(quiet) {
    if (this.ending) return;
    this.list = this.list.filter(o => o.got);
    const n = this.profile === 'toddler' ? 4 : this.profile === 'child' ? 6 : 7;
    if (this.profile !== 'toddler') { let w; do { w = KIND[Math.floor(this.random() * KIND.length)]; } while (this.want && w === this.want && this.random() < .7); this.want = w; }
    const cols = ['#ff8a5a', '#ffb0c8', '#ffd060', '#c8a0ff', '#ffffff', '#7ad0c8'];
    const spots = [];
    for (let i = 0; i < n; i++) { let p, tr = 0; do { p = { x: 120 + this.random() * 1000, y: 360 + this.random() * 270 }; tr++; } while (tr < 50 && spots.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 130)); spots.push(p); }
    const ks = spots.map((_, i) => this.want && i < Math.ceil(n / 2) ? this.want : KIND[Math.floor(this.random() * KIND.length)]);
    this.list.push(...spots.map((p, i) => ({ ...p, k: ks[i].k, kind: ks[i], col: cols[Math.floor(this.random() * cols.length)], rot: this.random() * TAU, vis: 0, got: false })));
    if (quiet) { for (const o of this.list) o.vis = 1; return; }
    if (this.want) audio.say(`Dalga çekildi! ${this.want.pl[0].toLocaleUpperCase('tr-TR') + this.want.pl.slice(1)} topla!`, true);
    else audio.say(this.cycle === 0 ? 'Dalga çekildi! Hazineleri topla!' : ['Yeni hazineler!', 'Çabuk topla!', 'Dalga gelmeden!'][this.cycle % 3], true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.status !== 'running') return;
    const w = this.wave(), cyc = Math.floor((this.time - this.t0) / this.per);
    if (cyc !== this.cycle && w.ph >= .45) { this.cycle = cyc; this.spawn(); }
    if (w.ph > .9 && w.ph < .92 && this.time - this.talkT > 3 && this.list.some(o => !o.got)) { this.talkT = this.time; audio.sfx.splash(); }
    for (const o of this.list) { if (o.got) { o.gt += dt * 1.8; continue; } if (w.ph >= .45) o.vis = Math.min(1, o.vis + dt * 3); else if (w.y > o.y - 20) o.vis = Math.max(0, o.vis - dt * 4); }
    this.list = this.list.filter(o => o.got ? o.gt < 1 : !(o.vis <= 0 && w.ph < .45 && w.y > o.y));
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, o = this.list.find(o => !o.got && o.vis > .5 && Math.hypot(ev.x - o.x, ev.y - o.y) < 60 * tol);
    if (!o) return true;
    if (this.want && o.k !== this.want.k) {
      o.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 3); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`O bir ${o.kind.n}. Biz ${this.want.pl} topluyoruz!`, true); }
      return true;
    }
    o.got = true; o.gt = 0; o.fx = o.x; o.fy = o.y; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo);
    this.bag.push({ k: o.k, col: o.col, rot: o.rot }); if (this.bag.length > 12) this.bag.shift();
    audio.sfx.coin(1 + (this.combo % 5) * .08); this.fx.burst(o.x, o.y, { n: 12, colors: [o.col, '#ffffff'], speed: 180, life: .5, size: 4, gravity: 200 });
    if (this.hits >= this.goal) { this.ending = true; this.later(.8, () => { audio.sfx.cheer(); audio.say('Kovan hazinelerle doldu! Harika!', true); }); this.later(3.4, () => this.finish(true, 'HAZİNE AVCISI!')); return true; }
    if (this.time - this.talkT > 3 && this.combo % 4 === 0) { this.talkT = this.time; audio.say(['Süper!', 'Çok hızlısın!', 'Kovan doluyor!'][this.combo % 3], true); }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Dalgalar hızlanıyor!'); this.per *= .92; }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, SHORE, ['#0a5a8a', '#1a8ab8', '#3ab8d8']); g.fillRect(0, 0, W, SHORE + 10);
    g.fillStyle = lg(g, 0, SHORE, 0, H, ['#d8c08a', '#f0dca8', '#f8e8c0']); g.fillRect(0, SHORE, W, H - SHORE);
    let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3000; i++) { g.fillStyle = r() < .5 ? 'rgba(160,120,60,.18)' : 'rgba(255,255,255,.25)'; g.fillRect(r() * W, SHORE + r() * (H - SHORE), 1.5, 1.5); }
    g.fillStyle = 'rgba(140,110,60,.18)'; g.fillRect(0, SHORE, W, 60);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(r() * W, r() * SHORE, 30 + r() * 60, 2); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const w = this.wave();
    // ıslak kum izi
    g.fillStyle = 'rgba(150,120,70,.22)'; g.fillRect(0, SHORE, W, Math.max(0, w.y - SHORE) + 30);
    for (const o of this.list) {
      if (o.got) continue;
      const sh = o.shake ? Math.sin(t * 50) * 6 * o.shake : 0; if (o.shake) o.shake = Math.max(0, o.shake - .03);
      if (o.vis <= 0) continue;
      g.save(); g.globalAlpha = o.vis;
      if (this.want && o.k === this.want.k && this.profile === 'child') glow(g, o.x, o.y, 60, '#ffffff', .25 + .15 * Math.sin(t * 5));
      treasure(g, o.k, o.x + sh, o.y, 1.15, o.rot + Math.sin(t + o.x) * .05, o.col); g.restore();
    }
    // dalga
    const wy = w.y;
    g.fillStyle = lg(g, 0, SHORE, 0, wy + 20, ['rgba(40,170,210,.95)', 'rgba(90,200,230,.85)', 'rgba(200,240,255,.6)']);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, wy); for (let x = 0; x <= W; x += 20) g.lineTo(x, wy + Math.sin(x * .02 + t * 3) * 10 + Math.sin(x * .007 - t) * 14); g.lineTo(W, 0); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 7; g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, wy + Math.sin(x * .02 + t * 3) * 10 + Math.sin(x * .007 - t) * 14); g.stroke();
    for (let x = 0; x < W; x += 34) circle(g, x + Math.sin(t * 2 + x) * 6, wy + 8 + Math.sin(x * .02 + t * 3) * 10 + Math.sin(x * .007 - t) * 14, 5 + Math.sin(x) * 2, 'rgba(255,255,255,.7)');
    // toplanan uçuşanlar ve kova
    const BX = 1160, BY = 640;
    for (const o of this.list) if (o.got) { const k = clamp(o.gt, 0, 1), x = o.fx + (BX - o.fx) * k, y = o.fy + (BY - 40 - o.fy) * k - Math.sin(k * Math.PI) * 120; treasure(g, o.k, x, y, 1.1 - .5 * k, o.rot, o.col); }
    softShadow(g, BX, BY + 50, 70, 14, .4, 0, 0);
    g.fillStyle = lg(g, BX - 60, 0, BX + 60, 0, ['#d83a3a', '#ff6a5a', '#c82a2a']); g.beginPath(); g.moveTo(BX - 62, BY - 40); g.lineTo(BX + 62, BY - 40); g.lineTo(BX + 48, BY + 50); g.lineTo(BX - 48, BY + 50); g.closePath(); g.fill();
    ellipse(g, BX, BY - 40, 62, 14, '#8a1a1a'); this.bag.slice(-6).forEach((b, i) => treasure(g, b.k, BX - 38 + (i % 3) * 38, BY - 46 - Math.floor(i / 3) * 12, .55, b.rot, b.col));
    g.strokeStyle = '#ffd02a'; g.lineWidth = 5; g.beginPath(); g.arc(BX, BY - 40, 62, Math.PI, TAU); g.stroke();
    text(g, String(this.hits), BX, BY + 10, 34, '#ffffff', { stroke: '#7a1a1a', sw: 5, shadowBlur: 0 });
    vignette(g, .15, 460);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 8, 400, 66, 30, 'rgba(255,255,255,.94)', '#2ab8d8', 4); text(g, this.want ? this.want.lab : 'HAZİNELERİ TOPLA', 640, 32, 22, '#0a4a6a', { stroke: null, shadowBlur: 0 }); text(g, `${this.hits} / ${this.goal}`, 640, 58, 18, '#2a8ab8', { stroke: null, shadowBlur: 0 }); if (this.want) treasure(g, this.want.k, 480, 41, .6, 0, '#ff8a5a'); }
  }
  drawIcon(g, x, y, s, t) { treasure(g, 'star', x - s * .14, y, s / 120, .2, '#ff8a5a'); treasure(g, 'shell', x + s * .2, y + s * .1, s / 150, -.3, '#ffb0c8'); }
}
register(Shells);
