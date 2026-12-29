// Boncuk Örüntüsü — ipe boncuklar dizilmiş: kırmızı, mavi, kırmızı, mavi, ... Sıradaki boncuk ne olmalı?
// Alttaki boncuk kâselerinden doğrusuna bas: boncuk ipe kayar. Kolye dolunca boyna takılır. Minik: AB örüntüsü, 2 kâse,
// doğru kâse 5 sn sonra parlar. Çocuk: AB, AAB, ABC. Yetişkin: ABB, AABB, ABC ve şekil + renk, 4 kâse, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const BD = [
  { n: 'kırmızı', c: '#ff3a4a', s: 'round' }, { n: 'mavi', c: '#2a8aff', s: 'round' }, { n: 'sarı', c: '#ffd02a', s: 'round' },
  { n: 'yeşil', c: '#3ac85a', s: 'round' }, { n: 'mor', c: '#a85aff', s: 'round' }, { n: 'turuncu', c: '#ff8a1a', s: 'round' },
];
const SHAPES = ['round', 'square', 'star'];
const PATS = { toddler: ['AB'], child: ['AB', 'AAB', 'ABC', 'ABB'], adult: ['ABB', 'AABB', 'ABC', 'ABAC', 'AABC'] };
const ROPE = y => 300 + Math.sin(y) * 0;

export function bead(g, b, x, y, r, t) {
  const fill = rg(g, x - r * .35, y - r * .4, r * .1, x, y, r, [shade(b.c, .5), b.c, shade(b.c, -.3)]);
  g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  if (b.s === 'square') rrect(g, x - r, y - r, r * 2, r * 2, r * .35, fill);
  else if (b.s === 'star') star(g, x, y, r * 1.25, fill);
  else circle(g, x, y, r, fill);
  g.restore();
  circle(g, x, y, r * .22, 'rgba(60,40,30,.55)');
  ellipse(g, x - r * .35, y - r * .4, r * .3, r * .16, 'rgba(255,255,255,.7)', -.6);
}

export class Pattern extends Game {
  static meta = {
    id: 'pattern', title: 'Boncuk Örüntüsü', tagline: 'Kırmızı, mavi, kırmızı... Sıradaki boncuk hangisi?', category: 'Eğitim',
    color: '#ff5a8a', music: 'calm', bpm: 92,
    tutorial: [
      { text: 'Boncuklara bak', say: 'İpteki boncuklar bir sırayla dizilmiş. Sırayı birlikte söyleyelim!' },
      { text: 'Sıradakine bas', say: 'Sıradaki boncuk hangisi? Doğru boncuk kâsesine bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.bowls = []; this.slide = null; this.necklaces = 0; this.ok = -1;
    this.later(.4, () => this.next(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.bowls.slice().sort((a, b) => (b.b === this.want) - (a.b === this.want)); }
  endSub() { return `${this.hits} örüntü tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    const P = this.profile, pat = PATS[P][Math.floor(this.random() * PATS[P].length)];
    const letters = [...new Set(pat)], pal = BD.slice().sort(() => this.random() - .5);
    const map = {}; letters.forEach((L, i) => { map[L] = { ...pal[i], s: P === 'adult' && this.random() < .5 ? SHAPES[Math.floor(this.random() * 3)] : 'round' }; });
    const len = Math.max(pat.length * 2, P === 'toddler' ? 4 : 6) + (P === 'adult' ? pat.length : 0);
    this.seq = Array.from({ length: len }, (_, i) => map[pat[i % pat.length]]);
    this.want = map[pat[len % pat.length]];
    const nb = { toddler: 2, child: 3, adult: 4 }[P], opts = [this.want, ...Object.values(map).filter(b => b !== this.want)];
    while (opts.length < nb) { const b = pal.find(x => !opts.some(o => o.c === x.c)); opts.push({ ...b, s: P === 'adult' ? SHAPES[Math.floor(this.random() * 3)] : 'round' }); }
    if (P === 'adult' && this.want.s !== 'round' && opts.length > 2) opts[opts.length - 1] = { ...this.want, s: this.want.s === 'star' ? 'square' : 'star' };
    const sh = opts.slice(0, nb).sort(() => this.random() - .5), gap = 1000 / nb;
    this.bowls = sh.map((b, i) => ({ b, x: 140 + gap * (i + .5), y: 600 }));
    this.ok = -1; this.born = this.time; this.askT = this.time; this.slide = null;
    const say = this.seq.slice(0, Math.min(this.seq.length, 6)).map(b => b.n).join(', ');
    audio.say(first ? `Boncuklara bak: ${say}... Sıradaki hangisi?` : `${say[0].toLocaleUpperCase('tr-TR') + say.slice(1)}... Sıradaki ne?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.slide) this.slide.t = Math.min(1, this.slide.t + dt * 1.5);
    if (this.bowls.length && this.ok < 0 && !this.ending && this.time - this.askT > 10) { this.askT = this.time; audio.say('Baştan birlikte söyleyelim, sonra sıradakini bul!', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.ok >= 0 || !this.bowls.length) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, w = this.bowls.find(w => Math.hypot(ev.x - w.x, ev.y - w.y) < 95 * tol);
    if (!w) return true;
    if (w.b !== this.want) {
      w.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.profile === 'adult' && w.b.c === this.want.c ? 'Rengi doğru ama şekline bak!' : `${w.b.n[0].toLocaleUpperCase('tr-TR') + w.b.n.slice(1)} değil. Sıraya tekrar bak!`, true); }
      return true;
    }
    this.ok = this.time; this.slide = { w, t: 0 }; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); audio.sfx.pop(1.3);
    this.later(.7, () => { this.seq.push(this.want); this.fx.burst(this.beadX(this.seq.length - 1), 300, { n: 16, colors: [this.want.c, '#ffffff'], speed: 200, life: .5, size: 5, gravity: 120 }); audio.say(['Evet! Örüntü devam ediyor!', 'Doğru boncuk!', 'Tam sırası!'][this.hits % 3], true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); audio.say('Kolye tamamlandı! Ne güzel bir kolye yaptın!', true); }); this.later(4.8, () => this.finish(true, 'ÖRÜNTÜ USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni örüntüler!')); }
    this.later(2.8, () => this.next(false));
    return true;
  }
  beadX(i) { const n = this.seq.length + (this.ok < 0 ? 1 : 0), sp = Math.min(96, 1000 / Math.max(n, 1)); return 640 - (n - 1) * sp / 2 + i * sp; }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff0f4', '#ffe0ea']); g.fillRect(0, 0, W, H);
    let sd = 31; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 50; i++) star(g, r() * W, r() * 460, 3 + r() * 6, `rgba(255,${150 + r() * 80},${180 + r() * 60},.35)`);
    g.fillStyle = lg(g, 0, 470, 0, H, ['#c88a5a', '#a86a3a']); g.fillRect(0, 470, W, H - 470);
    for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(80,40,10,.2)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 490 + i * 30); g.bezierCurveTo(400, 485 + i * 30, 800, 495 + i * 30, W, 488 + i * 30); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (this.seq) {
      const n = this.seq.length + (this.ok < 0 ? 1 : 0), x0 = this.beadX(0) - 70, x1 = this.beadX(n - 1) + 70;
      g.strokeStyle = '#8a5a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 - 40, 250); g.quadraticCurveTo(x0, 300, x0 + 20, 300); g.lineTo(x1 - 20, 300); g.quadraticCurveTo(x1, 300, x1 + 40, 250); g.stroke();
      const sp = Math.min(96, 1000 / Math.max(n, 1)), r = Math.min(36, sp * .42);
      this.seq.forEach((b, i) => bead(g, b, this.beadX(i), 300, r, t));
      if (this.ok < 0) { const x = this.beadX(this.seq.length); g.setLineDash([7, 6]); circle(g, x, 300, r + 4, 'rgba(255,255,255,.6)', '#ff5a8a', 4); g.setLineDash([]); text(g, '?', x, 302, 40, '#ff5a8a', { stroke: null, shadowBlur: 0 }); glow(g, x, 300, 70, '#ffffff', .3 + .2 * Math.sin(t * 5)); }
      if (this.slide && this.slide.t < 1) { const w = this.slide.w, k = this.slide.t, e = k * k * (3 - 2 * k), tx = this.beadX(this.seq.length); bead(g, w.b, w.x + (tx - w.x) * e, w.y - 30 + (300 - (w.y - 30)) * e - Math.sin(k * Math.PI) * 120, r, t); }
    }
    for (const w of this.bowls) {
      const sh = w.shake ? Math.sin(t * 50) * 7 * w.shake : 0; if (w.shake) w.shake = Math.max(0, w.shake - .03);
      if (this.profile === 'toddler' && this.ok < 0 && w.b === this.want && this.time - this.born > 5) glow(g, w.x, w.y, 110, '#ffffff', .45 + .2 * Math.sin(t * 5));
      softShadow(g, w.x, w.y + 48, 85, 14, .35, 0, 0);
      ellipse(g, w.x + sh, w.y + 12, 88, 46, lg(g, w.x - 88, 0, w.x + 88, 0, ['#e8c8a8', '#fff4e8', '#d8b898'])); ellipse(g, w.x + sh, w.y - 12, 80, 22, '#c8a080');
      for (let i = 0; i < 5; i++) bead(g, w.b, w.x + sh - 44 + i * 22, w.y - 16 - (i % 2) * 8, 13, t);
      bead(g, w.b, w.x + sh, w.y + 18, 20, t);
    }
    vignette(g, .12, 480);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 30, 400, 60, 30, 'rgba(255,255,255,.94)', '#ff5a8a', 4); text(g, `SIRADAKİ HANGİSİ?  ${this.hits} / ${this.goal}`, 640, 60, 22, '#7a1a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { ['#ff3a4a', '#2a8aff', '#ff3a4a', '#2a8aff'].forEach((c, i) => bead(g, { c, s: 'round' }, x - s * .3 + i * s * .2, y, s * .09, t)); }
}
register(Pattern);
