// Şarkıcı Kuşlar — tel üstünde renkli kuşlar oturuyor, her biri kendi notasını söylüyor. Bir kuş şarkı söyler (gagası
// açılır, nota uçar); hangi kuş söyledi? Ona bas! Minik: 3 kuş, söyleyen kuş biraz zıplar. Çocuk: 4 kuş, yalnızca ses ve
// nota. Yetişkin: 5 kuş, kuşlar sırayla iki üç nota söyler, aynı sırayla basılır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const BC = ['#ff5a5a', '#ffb020', '#3ac86a', '#3a9aff', '#a86aff'];
const BN = ['kırmızı', 'turuncu', 'yeşil', 'mavi', 'mor'];
const FREQ = [523.25, 587.33, 659.25, 783.99, 880];
const WY = 330;

function bird(g, x, y, s, col, t, sing, hop, look) {
  g.save(); g.translate(x, y - hop); g.scale(s, s);
  g.fillStyle = shade(col, -.35); g.beginPath(); g.moveTo(-30, 10); g.lineTo(-62, 30); g.lineTo(-56, 6); g.closePath(); g.fill();
  ellipse(g, 0, 0, 42, 38, rg(g, -10, -14, 4, 0, 0, 44, [shade(col, .4), col, shade(col, -.25)]));
  ellipse(g, 6, 10, 26, 22, shade(col, .55));
  g.fillStyle = shade(col, -.2); g.beginPath(); g.ellipse(-14, 4, 24, 14, -.5 + (sing ? Math.sin(t * 20) * .3 : 0), 0, TAU); g.fill();
  circle(g, 16 + look, -12, 9, '#ffffff'); circle(g, 18 + look, -12, 5, '#1a1a1a'); circle(g, 19 + look, -14, 1.6, '#ffffff');
  const o = sing ? 8 + Math.sin(t * 24) * 3 : 0; g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(34, -6); g.lineTo(54, -2 - o * .3); g.lineTo(36, 2); g.fill(); g.beginPath(); g.moveTo(34, 4); g.lineTo(50, 6 + o); g.lineTo(34, 8); g.fill();
  g.strokeStyle = '#e8901a'; g.lineWidth = 3; for (const d of [-8, 8]) { g.beginPath(); g.moveTo(d, 34); g.lineTo(d, 44); g.moveTo(d - 6, 46); g.lineTo(d + 6, 46); g.stroke(); }
  g.restore();
}
function note(g, x, y, s, col) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, 11, 8, -.4, 0, TAU); g.fill(); g.fillRect(8, -34, 4, 34); g.beginPath(); g.moveTo(12, -34); g.quadraticCurveTo(26, -26, 22, -12); g.quadraticCurveTo(20, -22, 12, -24); g.fill(); g.restore(); }

export class Birds extends Game {
  static meta = {
    id: 'birds', title: 'Şarkıcı Kuşlar', tagline: 'Hangi kuş şarkı söyledi? Dinle ve bas!', category: 'Eğitim',
    color: '#3a9aff', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Dinle', say: 'Teldeki kuşlar şarkı söylüyor. Her birinin sesi farklı. İyi dinle!' },
      { text: 'Söyleyene bas', say: 'Hangi kuş şarkı söyledi? Ona bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 8, child: 10, adult: 8 }[this.profile]; this.n = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 160 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.seq = []; this.inp = 0; this.phase = 'wait'; this.notes = [];
    const gap = 1000 / this.n; this.birds = Array.from({ length: this.n }, (_, i) => ({ i, x: 140 + gap * (i + .5), c: BC[i], f: FREQ[i], sing: -9, hop: -9 }));
    this.later(.6, () => { audio.say('Kuşlar şarkı söyleyecek! İyi dinle.', true); this.later(2.2, () => this.round()); });
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { if (this.phase !== 'input') return []; const want = this.seq[this.inp]; return this.birds.slice().sort((a, b) => (b.i === want) - (a.i === want)).map(b => ({ x: b.x, y: WY - 40, b })); }
  endSub() { return `${this.hits} şarkı bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  sing(b, d = .45) { b.sing = this.time; if (this.profile === 'toddler') b.hop = this.time; audio.noteOn('bird' + b.i, b.f, .22, 'bell'); this.later(d, () => audio.noteOff('bird' + b.i)); for (let k = 0; k < 2; k++) this.notes.push({ x: b.x + 30, y: WY - 60, vx: 30 + k * 30, c: b.c, born: this.time + k * .12 }); }
  round() {
    if (this.ending) return;
    const len = this.profile === 'adult' ? Math.min(4, 2 + Math.floor(this.hits / 3)) : 1; this.seq = [];
    for (let i = 0; i < len; i++) { let k, tr = 0; do { k = Math.floor(this.random() * this.n); tr++; } while (tr < 20 && (k === this.seq[this.seq.length - 1] || (len === 1 && k === this.lastK))); this.seq.push(k); }
    this.lastK = this.seq[0]; this.phase = 'play'; this.inp = 0;
    this.seq.forEach((k, j) => this.later(.3 + j * .8, () => this.sing(this.birds[k])));
    this.later(.3 + this.seq.length * .8 + .2, () => { this.phase = 'input'; this.ask = this.time; this.askT = this.time; if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(len > 1 ? 'Aynı sırayla bas!' : 'Hangi kuş söyledi?', true); } });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const n of this.notes) if (this.time > n.born) { n.x += n.vx * dt; n.y -= 60 * dt; } this.notes = this.notes.filter(n => this.time - n.born < 1.6);
    if (this.phase === 'input' && !this.ending && this.time - this.askT > 8) { this.askT = this.time; audio.say('Bir daha dinleyelim!', true); this.phase = 'play'; this.seq.forEach((k, j) => this.later(.6 + j * .8, () => this.sing(this.birds[k]))); this.later(.6 + this.seq.length * .8 + .2, () => { this.phase = 'input'; this.askT = this.time; }); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.phase !== 'input') return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, b = this.birds.find(b => Math.abs(ev.x - b.x) < 80 * tol && ev.y > WY - 150 && ev.y < WY + 70 * tol);
    if (!b) return true;
    this.sing(b, .3);
    if (b.i !== this.seq[this.inp]) {
      b.shake = this.time; this.combo = 0; this.misses++; audio.sfx.soft(); if (this.profile === 'adult') this.score = Math.max(0, this.score - 5);
      this.phase = 'wait'; if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(`O ${BN[b.i]} kuş. Bir daha dinle!`, true); }
      this.later(1.4, () => { this.phase = 'play'; this.inp = 0; this.seq.forEach((k, j) => this.later(.3 + j * .8, () => this.sing(this.birds[k]))); this.later(.3 + this.seq.length * .8 + .2, () => { this.phase = 'input'; this.askT = this.time; }); });
      return true;
    }
    this.inp++; if (this.inp < this.seq.length) { this.askT = this.time; return true; }
    this.phase = 'wait'; this.hits++; this.combo++; this.score += 12 * this.seq.length + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.fx.confetti(b.x, WY - 80, [b.c, '#ffffff', '#ffe27a'], 30);
    audio.say(this.seq.length > 1 ? 'Şarkıyı aynen söyledin!' : `Evet! ${BN[b.i][0].toLocaleUpperCase('tr-TR') + BN[b.i].slice(1)} kuş söyledi!`, true);
    if (this.hits >= this.goal) { this.ending = true; this.later(1.6, () => { this.birds.forEach((bb, j) => this.later(j * .25, () => this.sing(bb, .3))); }); this.later(3.2, () => { audio.sfx.cheer(); audio.say('Kuşlarla birlikte şarkı söyledin! Harika kulakların var!', true); }); this.later(5.8, () => this.finish(true, 'MÜZİK KULAĞI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.2, () => this.showBanner(`ETAP ${st}`, this.profile === 'adult' ? 'Şarkı uzuyor!' : 'Dinle!')); }
    this.later(2, () => this.round());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#ffb88a', '#ffd8b0', '#bfe4ff']); g.fillRect(0, 0, W, H);
    circle(g, 1050, 150, 70, '#fff2c0'); glow(g, 1050, 150, 200, '#ffe8b0', .6);
    g.fillStyle = '#7a9ac8'; g.beginPath(); g.moveTo(0, 520); for (let x = 0; x <= W; x += 80) g.lineTo(x, 470 + Math.sin(x * .006) * 40); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.fillStyle = '#5a8a5a'; g.beginPath(); g.moveTo(0, 600); for (let x = 0; x <= W; x += 60) g.lineTo(x, 570 + Math.sin(x * .01 + 2) * 24); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (const x of [60, 1220]) { rrect(g, x - 12, WY - 60, 24, H - WY + 60, 4, lg(g, x - 12, 0, x + 12, 0, ['#6a4a2a', '#9a7a4a', '#5a3a1a'])); rrect(g, x - 50, WY - 50, 100, 14, 4, '#6a4a2a'); }
    g.strokeStyle = '#2a2a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(60, WY + 2); g.quadraticCurveTo(640, WY + 30, 1220, WY + 2); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(60, WY - 40); g.quadraticCurveTo(640, WY - 14, 1220, WY - 40); g.stroke();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const b of this.birds) {
      const sh = b.shake && this.time - b.shake < .4 ? Math.sin(t * 60) * 6 : 0, sing = this.time - b.sing < .45, hop = this.time - b.hop < .4 ? Math.sin((this.time - b.hop) / .4 * Math.PI) * 18 : 0;
      const sag = Math.sin(((b.x - 60) / 1160) * Math.PI) * 15;
      bird(g, b.x + sh, WY - 44 + sag, 1, b.c, t, sing, hop, Math.sin(t * .7 + b.i) * 2);
      if (sing) glow(g, b.x, WY - 50 + sag, 90, b.c, .35);
    }
    for (const n of this.notes) if (this.time > n.born) { g.save(); g.globalAlpha = clamp(1 - (this.time - n.born) / 1.6, 0, 1); note(g, n.x, n.y, 1, shade(n.c, -.2)); g.restore(); }
    if (this.status === 'running' || this.status === 'countdown') { const msg = this.phase === 'play' ? 'DİNLE...' : this.phase === 'input' ? (this.seq.length > 1 ? `SIRAYLA BAS: ${this.inp + 1}/${this.seq.length}` : 'HANGİ KUŞ SÖYLEDİ?') : 'AFERİN!'; rrect(g, 420, 20, 440, 56, 28, 'rgba(255,255,255,.94)', '#3a9aff', 4); text(g, `${msg}  ·  ${this.hits}/${this.goal}`, 640, 48, 21, '#1a3a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.strokeStyle = '#2a2a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - s * .45, y + s * .18); g.lineTo(x + s * .45, y + s * .18); g.stroke(); bird(g, x - s * .18, y - s * .02, s / 260, '#ff5a5a', t, false, 0, 0); bird(g, x + s * .2, y - s * .02, s / 260, '#3a9aff', t, true, 0, 0); note(g, x + s * .38, y - s * .3, s / 200, '#3a9aff'); }
}
register(Birds);
