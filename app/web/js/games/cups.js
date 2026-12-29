// Bardak Oyunu — sihirbaz bir yıldızı bardaklardan birinin altına saklar, sonra bardakları karıştırır. Karıştırma bitince
// yıldızın olduğu bardağa bas! Minik: 2 bardak, yavaş ve az karıştırma. Çocuk: 3 bardak. Yetişkin: 4 bardak, hızlı ve uzun
// karıştırma, yanlış bardak puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const CY = 500, CC = ['#e83a4a', '#2a8aff', '#3ac85a', '#ffb020'];
const PRIZES = [{ n: 'yıldız', c: '#ffd02a' }, { n: 'kalp', c: '#ff5a8a' }, { n: 'elmas', c: '#5ad8ff' }];

function prize(g, p, x, y, s) {
  if (p.n === 'yıldız') { glow(g, x, y, 50 * s, '#ffe060', .5); star(g, x, y, 32 * s, rg(g, x - 6, y - 8, 2, x, y, 34 * s, ['#ffffff', '#ffe060', '#e8a010'])); }
  else if (p.n === 'kalp') { glow(g, x, y, 50 * s, '#ff8ab0', .5); g.save(); g.translate(x, y); g.scale(s * 1.8, s * 1.8); g.fillStyle = rg(g, -4, -6, 1, 0, 0, 18, ['#ffc0d8', '#ff3a6a']); g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-20, -2, -12, -20, 0, -9); g.bezierCurveTo(12, -20, 20, -2, 0, 12); g.fill(); g.restore(); }
  else { glow(g, x, y, 50 * s, '#8ae8ff', .5); g.save(); g.translate(x, y); g.scale(s * 1.6, s * 1.6); g.fillStyle = lg(g, -18, -14, 18, 18, ['#ffffff', '#5ad8ff', '#1a7ac8']); g.beginPath(); g.moveTo(-18, -6); g.lineTo(-9, -16); g.lineTo(9, -16); g.lineTo(18, -6); g.lineTo(0, 18); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-18, -6); g.lineTo(18, -6); g.moveTo(-9, -16); g.lineTo(-4, -6); g.lineTo(0, 18); g.lineTo(4, -6); g.lineTo(9, -16); g.stroke(); g.restore(); }
}
function cup(g, x, y, col, lift) {
  const y0 = y - lift;
  g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
  g.fillStyle = lg(g, x - 70, 0, x + 70, 0, [shade(col, -.35), shade(col, .25), col, shade(col, -.3)]);
  g.beginPath(); g.moveTo(x - 50, y0 - 150); g.lineTo(x + 50, y0 - 150); g.lineTo(x + 72, y0); g.lineTo(x - 72, y0); g.closePath(); g.fill(); g.restore();
  ellipse(g, x, y0, 72, 16, shade(col, -.35)); ellipse(g, x, y0 - 150, 50, 12, shade(col, .15));
  for (const k of [.3, .65]) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 50 - 22 * k, y0 - 150 + 150 * k); g.lineTo(x + 50 + 22 * k, y0 - 150 + 150 * k); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x - 36, y0 - 140); g.lineTo(x - 26, y0 - 140); g.lineTo(x - 44, y0 - 12); g.lineTo(x - 56, y0 - 12); g.fill();
}

export class Cups extends Game {
  static meta = {
    id: 'cups', title: 'Bardak Oyunu', tagline: 'Yıldız hangi bardağın altında? Gözünü ayırma!', category: 'Eğitim',
    color: '#a85aff', music: 'calm', bpm: 96,
    tutorial: [
      { text: 'Yıldıza bak', say: 'Sihirbaz yıldızı bir bardağın altına saklıyor. İyi bak!' },
      { text: 'Takip et ve bas', say: 'Bardaklar karışınca gözünü ayırma. Yıldızın olduğu bardağa bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile];
    this.n = { toddler: 2, child: 3, adult: 4 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.phase = 'wait'; this.swaps = []; this.sw = null; this.reveal = -1;
    const gap = 1000 / this.n; this.slotX = Array.from({ length: this.n }, (_, i) => 140 + gap * (i + .5));
    this.cupsA = Array.from({ length: this.n }, (_, i) => ({ i, slot: i, x: this.slotX[i], y: CY, col: CC[i], lift: 0 }));
    this.later(.4, () => this.round(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.phase === 'pick' ? this.cupsA.slice().sort((a, b) => (b === this.has) - (a === this.has)) : []; }
  endSub() { return `${this.hits} kez bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  round(first) {
    if (this.ending) return;
    this.prize = PRIZES[Math.floor(this.random() * PRIZES.length)]; this.has = this.cupsA[Math.floor(this.random() * this.n)];
    for (const c of this.cupsA) { c.lift = 0; c.wrong = 0; } this.has.lift = 120; this.phase = 'show'; this.reveal = -1;
    audio.say(`${first ? 'Bak! ' : ''}${this.prize.n[0].toLocaleUpperCase('tr-TR') + this.prize.n.slice(1)} bu bardağın altında!`, true);
    const P = this.profile, lvl = this.stage || 1;
    const ns = { toddler: 2, child: 4, adult: 6 }[P] + lvl, dur = { toddler: .9, child: .65, adult: .45 }[P] / (1 + (lvl - 1) * .15);
    this.later(2.2, () => { this.has.lift = 0; this.phase = 'cover'; audio.sfx.soft(); });
    this.later(3, () => { this.phase = 'shuffle'; this.swaps = []; for (let i = 0; i < ns; i++) { const a = Math.floor(this.random() * this.n); let b; do { b = Math.floor(this.random() * this.n); } while (b === a); this.swaps.push([a, b]); } this.swDur = dur; this.nextSwap(); });
  }
  nextSwap() {
    const s = this.swaps.shift();
    if (!s) { this.phase = 'pick'; this.askT = this.time; this.pickT = this.time; audio.say(`${this.prize.n[0].toLocaleUpperCase('tr-TR') + this.prize.n.slice(1)} nerede?`, true); return; }
    const A = this.cupsA.find(c => c.slot === s[0]), B = this.cupsA.find(c => c.slot === s[1]);
    this.sw = { A, B, t: 0, ax: A.x, bx: B.x }; audio.sfx.whoosh();
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const c of this.cupsA) { const tl = c.target || 0; }
    if (this.sw) {
      const s = this.sw; s.t = Math.min(1, s.t + dt / this.swDur); const e = s.t * s.t * (3 - 2 * s.t);
      s.A.x = s.ax + (s.bx - s.ax) * e; s.B.x = s.bx + (s.ax - s.bx) * e; s.A.y = CY + Math.sin(s.t * Math.PI) * 50; s.B.y = CY - Math.sin(s.t * Math.PI) * 50;
      if (s.t >= 1) { const sa = s.A.slot; s.A.slot = s.B.slot; s.B.slot = sa; s.A.y = s.B.y = CY; this.sw = null; this.nextSwap(); }
    }
    if (this.phase === 'pick' && !this.ending && this.time - this.askT > 9) { this.askT = this.time; audio.say('Hangi bardak? Tahmin et ve bas!', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.phase !== 'pick') return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, c = this.cupsA.find(c => Math.abs(ev.x - c.x) < 90 * tol && ev.y > c.y - 200 && ev.y < c.y + 60 * tol);
    if (!c) return true;
    if (c !== this.has) {
      c.lift = 70; c.wrong = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      this.later(.8, () => { c.lift = 0; });
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Burası boş! Başka bardağa bak.', true); }
      return true;
    }
    this.phase = 'win'; c.lift = 120; this.reveal = this.time; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); audio.sfx.coin(1.3); this.fx.confetti(c.x, c.y - 60, [this.prize.c, '#ffffff', '#a85aff'], 50);
    audio.say(['Buldun! Keskin gözlerin var!', 'Evet, işte orada!', 'Harika takip ettin!'][this.hits % 3], true);
    if (this.hits >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); audio.say('Sihirbazı her seferinde yakaladın! Bravo!', true); }); this.later(4.8, () => this.finish(true, 'KESKİN GÖZ!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Bardaklar hızlanıyor!')); }
    this.later(2.8, () => this.round(false));
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 300, 50, 640, 300, 800, ['#4a2a7a', '#2a1450', '#140a28']); g.fillRect(0, 0, W, H);
    let sd = 51; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) star(g, r() * W, r() * 300, 2 + r() * 5, `rgba(255,230,150,${.2 + r() * .4})`);
    // masa örtüsü
    g.fillStyle = lg(g, 0, 470, 0, H, ['#8a1a3a', '#5a0a20']); g.beginPath(); g.moveTo(60, 470); g.lineTo(W - 60, 470); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.strokeStyle = '#ffd02a'; g.lineWidth = 4; g.beginPath(); g.moveTo(60, 470); g.lineTo(W - 60, 470); g.stroke();
    for (let x = 80; x < W - 60; x += 40) star(g, x, 490, 5, 'rgba(255,210,60,.6)');
    // sihirbaz şapkası
    g.fillStyle = '#1a1a2a'; rrect(g, 560, 150, 160, 130, 10, '#1a1a2a'); ellipse(g, 640, 280, 120, 22, '#1a1a2a'); rrect(g, 560, 250, 160, 18, 0, '#c81a3a');
    for (const [x, y] of [[600, 190], [670, 220]]) star(g, x, y, 10, '#ffd02a');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // asa ışıltısı
    if (this.phase === 'shuffle') for (let i = 0; i < 4; i++) star(g, 640 + Math.cos(t * 3 + i * 1.6) * 90, 120 + Math.sin(t * 3 + i * 1.6) * 30, 8, `rgba(255,230,120,${.5 + .5 * Math.sin(t * 8 + i)})`);
    for (const c of this.cupsA.slice().sort((a, b) => a.y - b.y)) {
      softShadow(g, c.x, CY + 14, 80, 14, .45, 0, 0);
      if (c === this.has && (this.phase === 'show' || this.phase === 'win' || c.lift > 0)) prize(g, this.prize, c.x, CY - 32, 1);
      if (this.profile === 'toddler' && this.phase === 'pick' && c === this.has && this.time - this.pickT > 6) glow(g, c.x, CY - 70, 120, '#ffffff', .3 + .2 * Math.sin(t * 5));
      const cl = c.lift ? c.lift : 0; c.shown = (c.shown || 0) + (cl - (c.shown || 0)) * .2;
      cup(g, c.x, c.y, c.col, c.shown);
    }
    vignette(g, .25, 440);
    if (this.status === 'running' || this.status === 'countdown') { const msg = this.phase === 'shuffle' ? 'KARIŞIYOR... GÖZÜNÜ AYIRMA!' : this.phase === 'pick' ? `${this.prize.n.toLocaleUpperCase('tr-TR')} NEREDE?` : this.phase === 'show' ? 'İYİ BAK!' : `BULDUN!`; rrect(g, 400, 20, 480, 60, 30, 'rgba(255,255,255,.94)', '#a85aff', 4); text(g, `${msg}  ${this.hits}/${this.goal}`, 640, 50, 22, '#3a1a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.save(); g.translate(x, y + s * .3); g.scale(s / 420, s / 420); cup(g, -90, 0, '#e83a4a', 0); cup(g, 90, 0, '#2a8aff', 90); prize(g, PRIZES[0], 90, -32, 1); g.restore(); }
}
register(Cups);
