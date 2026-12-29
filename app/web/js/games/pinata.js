// Pinyata — ipte sallanan rengârenk yıldız pinyata! Üstüne bas, her vuruşta sallanır ve çatlar. Yeterince vurunca
// patlar, şekerler ve oyuncaklar her yere saçılır: hepsini topla. Sonra yeni bir pinyata gelir. Minik: yavaş sallanır,
// 4 vuruş. Çocuk: 6 vuruş. Yetişkin: hızlı ve geniş sallanır, 8 vuruş; şekerleri renk sırasıyla topla.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const PCOL = [['#ff3a8a', '#ffd23a', '#3ad8ff', '#7aff5a', '#c86aff'], ['#ff8a1a', '#3a7aff', '#ff3a3a', '#ffe23a', '#2ad8a8'], ['#c86aff', '#ff6ab8', '#5ad8ff', '#ffd23a', '#ff8a3a']];
const CANDY = ['#ff3a5a', '#3a9aff', '#ffd23a', '#3ad85a', '#c86aff'];
const CNAME = ['kırmızı', 'mavi', 'sarı', 'yeşil', 'mor'];

function pinata(g, x, y, s, rot, cols, crack, t) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; g.save(); g.rotate(a + Math.PI / 2); g.fillStyle = cols[i]; g.beginPath(); g.moveTo(-26, -40); g.lineTo(0, -120); g.lineTo(26, -40); g.closePath(); g.fill(); for (let k = 0; k < 4; k++) { g.strokeStyle = shade(cols[i], -.25); g.lineWidth = 2; g.beginPath(); g.moveTo(-22 + k * 4, -48 - k * 16); g.lineTo(22 - k * 4, -48 - k * 16); g.stroke(); } g.fillStyle = cols[(i + 2) % 5]; g.beginPath(); g.moveTo(-6, -116); g.quadraticCurveTo(-20, -140, -4, -150); g.quadraticCurveTo(4, -132, 6, -116); g.fill(); g.restore(); }
  circle(g, 0, 0, 54, rg(g, -16, -18, 6, 0, 0, 56, ['#ffffff', cols[0], shade(cols[0], -.25)]));
  for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 18 + k * 12, 0, TAU); g.stroke(); }
  g.strokeStyle = '#2a1a1a'; g.lineWidth = 3; for (let c = 0; c < crack; c++) { const a = c * 2.3; g.beginPath(); g.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); g.lineTo(Math.cos(a + .3) * 30, Math.sin(a + .3) * 30); g.lineTo(Math.cos(a - .2) * 50, Math.sin(a - .2) * 50); g.stroke(); }
  g.restore();
}
function candy(g, x, y, c, s, rot) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); for (const d of [-1, 1]) { g.fillStyle = shade(c, .2); g.beginPath(); g.moveTo(d * 16, 0); g.lineTo(d * 32, -12); g.lineTo(d * 32, 12); g.fill(); } ellipse(g, 0, 0, 20, 15, c); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-8, -10); g.lineTo(4, 12); g.moveTo(4, -12); g.lineTo(14, 8); g.stroke(); g.restore(); }

export class Pinata extends Game {
  static meta = {
    id: 'pinata', title: 'Pinyata', tagline: 'Sallanan pinyataya vur, patlasın; şekerleri topla!', category: 'Hareket',
    color: '#ff3a8a', music: 'dance', bpm: 118,
    tutorial: [
      { text: 'Pinyataya vur', say: 'Sallanan pinyatanın üstüne bas, vur vur!' },
      { text: 'Şekerleri topla', say: 'Pinyata patlayınca şekerler saçılır. Hepsini topla!' },
    ],
  };
  setup() {
    this.goal = { toddler: 2, child: 3, adult: 3 }[this.profile]; this.need = { toddler: 4, child: 6, adult: 8 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.candies = []; this.hitT = -9; this.phase = 'swing'; this.ang = 0; this.av = 0; this.n = 0; this.ci = 0;
    this.later(.3, () => audio.say('Pinyata geldi! Üstüne bas, vur!', true));
  }
  get rope() { return { x: 640, y: -40 }; }
  get pin() { const L = 330, a = this.ang; return { x: this.rope.x + Math.sin(a) * L, y: this.rope.y + Math.cos(a) * L }; }
  get progress() { return (this.done + (this.phase === 'swing' ? this.n / this.need * .6 : .7)) / this.goal; }
  get items() { if (this.phase === 'swing') { const p = this.pin; return [{ x: p.x + Math.sin(this.ang) * 0, y: p.y }]; } const c = this.candies.filter(c => !c.got && c.landed); const want = this.wantC(); return c.filter(c => want < 0 || c.ci === want).concat(c.filter(c => !(want < 0 || c.ci === want))); }
  wantC() { if (this.profile !== 'adult') return -1; const left = this.candies.filter(c => !c.got); if (!left.length) return -1; return Math.min(...left.map(c => c.ci)); }
  endSub() { return `${this.done} pinyata patladı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const amp = { toddler: .35, child: .5, adult: .7 }[this.profile], w = { toddler: 1.1, child: 1.5, adult: 2.1 }[this.profile];
    const target = Math.sin(this.time * w) * amp; this.av += ((target - this.ang) * 8 - this.av * 2) * dt; this.ang += this.av * dt;
    for (const c of this.candies) { if (c.landed) continue; c.vy += 900 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; if (c.y >= c.gy) { c.y = c.gy; if (c.vy > 200) { c.vy *= -.35; c.vx *= .6; } else { c.landed = true; c.vy = 0; } } c.x = clamp(c.x, 60, W - 60); }
    if (this.phase === 'collect' && !this.ending && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; const wc = this.wantC(); audio.say(wc >= 0 ? `Önce ${CNAME[wc]} şekerleri topla!` : 'Şekerleri topla!', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    if (this.phase === 'swing') { const p = this.pin; if (Math.hypot(ev.x - p.x, ev.y - p.y) < 110 * tol) {
        this.n++; this.hits++; this.score += 4; this.hitT = this.time; this.av += (ev.x < p.x ? 1 : -1) * 1.6; audio.sfx.bonk(); audio.sfx.hit(); this.fx.burst(p.x, p.y, { n: 8, colors: PCOL[this.done % 3], speed: 140, life: .4, size: 4 });
        if (this.n >= this.need) this.burst(); else if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(this.n === this.need - 1 ? 'Son bir vuruş!' : ['Vur!', 'Çatlıyor!', 'Bir daha!'][this.n % 3], true); } }
      return true; }
    if (this.phase === 'collect') {
      const c = this.candies.filter(c => !c.got && Math.hypot(ev.x - c.x, ev.y - c.y) < 60 * tol).sort((a, b) => Math.hypot(ev.x - a.x, ev.y - a.y) - Math.hypot(ev.x - b.x, ev.y - b.y))[0]; if (!c) return true;
      const wc = this.wantC(); if (wc >= 0 && c.ci !== wc) { c.shake = this.time; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(`Önce ${CNAME[wc]} şekerler!`, true); } return true; }
      c.got = true; c.gotT = this.time; this.hits++; this.combo++; this.score += 3; audio.sfx.coin(1 + (this.candies.filter(c => c.got).length % 10) * .05); this.ask = this.time;
      if (this.candies.every(c => c.got)) this.next();
    }
    return true;
  }
  burst() {
    const p = this.pin; this.phase = 'collect'; this.burstT = this.time; this.bx = p.x; this.by = p.y; audio.sfx.pop(.7); audio.sfx.cheer(); this.fx.confetti(p.x, p.y, PCOL[this.done % 3], 120); audio.say('Pinyata patladı! Şekerleri topla!', true); this.ask = this.time;
    const n = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.candies = [];
    for (let i = 0; i < n; i++) { const ci = this.profile === 'adult' ? i % 3 : i % 5; this.candies.push({ x: p.x, y: p.y, vx: (this.random() - .5) * 900, vy: -300 - this.random() * 300, gy: 420 + this.random() * 190, rot: 0, vr: (this.random() - .5) * 10, ci, c: CANDY[ci], landed: false }); }
  }
  next() {
    this.done++; this.score += 20; audio.sfx.win();
    if (this.done >= this.goal) { this.ending = true; this.later(.6, () => { audio.sfx.cheer(); audio.say('Bütün pinyatalar patladı, bütün şekerler toplandı! Parti bitti!', true); }); this.later(3.6, () => this.finish(true, 'PARTİ BİTTİ!')); return; }
    const st = Math.min(3, 1 + this.done); if (st !== this.stage) { this.stage = st; this.later(.6, () => this.showBanner(`ETAP ${st}`, 'Yeni pinyata!')); }
    this.later(1.4, () => { this.phase = 'swing'; this.n = 0; this.candies = []; this.ang = -.6; this.av = 0; audio.say('Yeni pinyata geldi! Vur!', true); });
    this.phase = 'wait';
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#ffe8f4', '#ffd8b8']); g.fillRect(0, 0, W, H);
    for (let r = 0; r < 2; r++) { g.strokeStyle = '#c8a0a0'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 40 + r * 60); g.quadraticCurveTo(640, 120 + r * 60, W, 40 + r * 60); g.stroke(); for (let i = 0; i < 16; i++) { const x = 40 + i * 80, y = 40 + r * 60 + Math.sin(i / 15 * Math.PI) * 78 * .5 + 10; g.fillStyle = PCOL[(i + r) % 3][i % 5]; g.beginPath(); g.moveTo(x - 18, y - 6); g.lineTo(x + 18, y - 6); g.lineTo(x, y + 26); g.fill(); } }
    for (let i = 0; i < 6; i++) { const x = 80 + i * 230, y = 640; g.strokeStyle = '#a88a8a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y - 90); g.stroke(); ellipse(g, x + 6, y - 120, 26, 32, CANDY[i % 5]); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (this.phase === 'swing') { const p = this.pin, sh = this.time - this.hitT < .25 ? Math.sin(t * 80) * 5 : 0; g.strokeStyle = '#8a6a4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(this.rope.x, this.rope.y); g.lineTo(p.x, p.y - 60); g.stroke(); softShadow(g, p.x, 690, 80, 14, .2, 0, 0); if (this.profile === 'toddler') glow(g, p.x, p.y, 130, '#ffffff', .3); pinata(g, p.x + sh, p.y, 1, -this.ang * .5 + Math.sin(t * 3) * .05, PCOL[this.done % 3], Math.min(6, Math.floor(this.n * 6 / this.need)), t); }
    const wc = this.wantC();
    for (const c of this.candies) { if (c.got) { const k = clamp((this.time - c.gotT) / .4, 0, 1); if (k < 1) candy(g, c.x, c.y - k * 80, c.c, 1.2 * (1 - k), c.rot); continue; } const sh = c.shake && this.time - c.shake < .4 ? Math.sin(t * 60) * 6 : 0, hl = c.landed && (wc < 0 || c.ci === wc) && (this.profile === 'toddler' || (this.hintT && this.time - this.hintT < 3)); if (hl) glow(g, c.x, c.y, 50, '#ffffff', .5); if (c.landed) softShadow(g, c.x, c.y + 16, 30, 6, .25, 0, 0); candy(g, c.x + sh, c.y, c.c, 1.2, c.rot); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 650, 400, 46, 23, 'rgba(255,255,255,.94)', '#ff3a8a', 3); text(g, this.phase === 'swing' ? `VURUŞ: ${this.n} / ${this.need}` : wc >= 0 ? `SIRADAKİ: ${CNAME[wc].toLocaleUpperCase('tr-TR')}` : `ŞEKER: ${this.candies.filter(c => c.got).length} / ${this.candies.length}`, 640, 673, 20, '#6a1a3a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { pinata(g, x, y, s / 330, .2, PCOL[0], 0, t); }
}
register(Pinata);
