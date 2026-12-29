// Kule Yap — vinç bloğu sağa sola taşır. Blok kulenin tam üstüne geldiğinde BIRAK düğmesine bas: blok düşer. Taşan
// kısım kesilip düşer, kalan kısım yeni katın genişliği olur. Kule bulutlara ulaşınca kat tamam. Minik: blok yavaş,
// taşma kesilmez (blok kendiliğinden ortalanır biraz), 6 kat. Çocuk: 8 kat. Yetişkin: 10 kat ve hız artar.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const CX = 560, BASEY = 650, BH = 52, BTN = { x: 1120, y: 560, r: 86 };
const COLS = ['#e8303a', '#ff9a1a', '#ffd23a', '#2ab84a', '#3a9aff', '#a050e8', '#ff5a9a', '#3ad8c8'];

function block(g, x, y, w, h, col, k) {
  rrect(g, x - w / 2, y - h, w, h, 6, lg(g, 0, y - h, 0, y, [shade(col, .35), col, shade(col, -.25)]), shade(col, -.4), 2);
  for (let i = 0; i < Math.floor(w / 60); i++) rrect(g, x - w / 2 + 14 + i * 60, y - h + 12, 30, 20, 4, 'rgba(255,255,230,.75)');
  rrect(g, x - w / 2 + 4, y - h + 3, w - 8, 6, 3, 'rgba(255,255,255,.35)');
}

export class Tower extends Game {
  static meta = {
    id: 'tower', title: 'Kule Yap', tagline: 'Blok kulenin üstüne gelince BIRAK! Kuleyi bulutlara çıkar.', category: 'Hareket',
    color: '#ff9a1a', music: 'happy', bpm: 108,
    tutorial: [
      { text: 'Bloğu izle', say: 'Vinç bloğu sağa sola taşıyor. Blok kulenin tam üstüne gelince...' },
      { text: 'BIRAK!', say: 'Kırmızı BIRAK düğmesine bas! Blok düzgün oturursa kule yükselir.' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.stack = [{ x: CX, w: 300, col: '#8a8a9a' }]; this.drop = null; this.chips = []; this.cam = 0; this.perfects = 0;
    this.cur = null; this.later(.5, () => this.next());
  }
  get floors() { return this.stack.length - 1; }
  get progress() { return this.floors / this.goal; }
  get spots() { if (!this.cur || this.drop) return []; const top = this.stack.at(-1); return Math.abs(this.cur.x - top.x) < 60 ? [BTN] : []; }
  endSub() { return `${this.floors} katlı kule, ${this.perfects} kusursuz`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() { if (this.ending) return; const top = this.stack.at(-1), sp = { toddler: 150, child: 210, adult: 250 }[this.profile] + (this.profile === 'adult' ? this.floors * 15 : this.floors * 5); this.cur = { x: 200, w: top.w, col: COLS[this.floors % COLS.length], dir: 1, sp }; }
  topY(i) { return BASEY - i * BH + this.cam; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.cur && !this.drop) { const c = this.cur; c.x += c.dir * c.sp * dt; if (c.x > 920) { c.x = 920; c.dir = -1; } if (c.x < 200) { c.x = 200; c.dir = 1; } }
    if (this.drop) { const d = this.drop; d.vy += 1600 * dt; d.y += d.vy * dt; const ty = this.topY(this.stack.length - 1) - BH; if (d.y >= ty) { this.land(d); } }
    for (const c of this.chips) { c.vy += 1400 * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.rot += c.vr * dt; } this.chips = this.chips.filter(c => c.y < H + 200);
    const want = Math.max(0, (this.stack.length - 5) * BH); this.cam += (want - this.cam) * Math.min(1, dt * 3);
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.drop) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    if (Math.hypot(ev.x - BTN.x, ev.y - BTN.y) < BTN.r * tol || ev.x > 980) { this.drop = { ...this.cur, y: 150 + BH, vy: 0 }; this.cur = null; this.press = this.time; audio.sfx.whoosh(); }
    return true;
  }
  land(d) {
    const top = this.stack.at(-1); let off = d.x - top.x; this.drop = null;
    if (this.profile === 'toddler') off = off * .5;
    if (Math.abs(off) < 10) { off = 0; this.perfects++; }
    const w = d.w - Math.abs(off);
    if (w < 24) { this.chips.push({ x: d.x, y: this.topY(this.stack.length - 1) - BH, w: d.w, col: d.col, vx: Math.sign(off) * 120, vy: -100, rot: 0, vr: Math.sign(off) * 3 }); audio.sfx.bonk(); this.misses++; this.combo = 0; audio.say('Ah, düştü! Bir daha dene.', true); this.later(1.2, () => this.next()); return; }
    const nx = top.x + off / 2;
    if (off !== 0 && this.profile !== 'toddler') { const cw = Math.abs(off), cx = off > 0 ? nx + w / 2 + cw / 2 : nx - w / 2 - cw / 2; this.chips.push({ x: cx, y: this.topY(this.stack.length - 1) - BH, w: cw, col: d.col, vx: Math.sign(off) * 80, vy: -60, rot: 0, vr: Math.sign(off) * 2 }); }
    this.stack.push({ x: this.profile === 'toddler' ? top.x + off : nx, w: this.profile === 'toddler' ? d.w : w, col: d.col, at: this.time });
    this.hits++; this.combo++; this.score += off === 0 ? 25 : 12; audio.sfx.hit(); if (off === 0) { audio.sfx.coin(1.2 + this.perfects * .04); this.fx.burst(nx, this.topY(this.stack.length - 1), { n: 16, colors: ['#ffffff', '#ffe27a'], speed: 180, life: .6, size: 5 }); }
    if (this.time - this.talkT > 1.4) { this.talkT = this.time; audio.say(off === 0 ? ['Kusursuz!', 'Tam üstüne!', 'Mükemmel!'][this.perfects % 3] : [`${this.floors}. kat!`, 'Kule yükseliyor!', 'Güzel!'][this.hits % 3], true); }
    if (this.floors >= this.goal) { this.ending = true; this.later(1, () => { audio.sfx.cheer(); this.fx.confetti(nx, 200, COLS, 90); audio.say('Kule bulutlara ulaştı! Usta mimar sensin!', true); }); this.later(4.4, () => this.finish(true, 'GÖKDELEN!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.floors / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Daha yükseğe!', 1.4); }
    this.later(.5, () => this.next());
  }
  draw(g, t) {
    const sky = clamp(this.cam / 500, 0, 1);
    g.fillStyle = lg(g, 0, 0, 0, H, [sky > .5 ? '#3a6ad8' : '#5ab0f0', '#a8dcff', '#e8f6ff']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { const y = ((i * 170 + this.cam * .6) % 1100) - 200, x = (i * 397) % 1100 + 60; for (const [dx, dy, r] of [[0, 0, 40], [40, 8, 32], [-36, 10, 28], [10, -18, 30]]) circle(g, x + dx, y + dy, r, 'rgba(255,255,255,.85)'); }
    // zemin
    const gy = BASEY + this.cam; if (gy < H + 40) { g.fillStyle = lg(g, 0, gy, 0, gy + 80, ['#6ac84a', '#4aa83a']); g.fillRect(0, gy, W, H - gy + 10); for (let i = 0; i < 8; i++) { const hx = 60 + i * 150 + (i > 2 ? 250 : 0); if (hx > 1000) continue; rrect(g, hx, gy - 60 - (i % 3) * 20, 70, 60 + (i % 3) * 20, 4, i % 2 ? '#d8c8b0' : '#c8b8a0'); } }
    this.stack.forEach((b, i) => { const y = this.topY(i); if (y - BH > H) return; const sq = b.at && this.time - b.at < .25 ? 1 - Math.sin((this.time - b.at) / .25 * Math.PI) * .08 : 1; g.save(); g.translate(b.x, y); g.scale(1 / sq, sq); block(g, 0, 0, b.w, BH, b.col); g.restore(); });
    for (const c of this.chips) { g.save(); g.translate(c.x, c.y); g.rotate(c.rot); block(g, 0, BH / 2, c.w, BH, c.col); g.restore(); }
    // vinç
    g.strokeStyle = '#ffb020'; g.lineWidth = 10; g.beginPath(); g.moveTo(0, 90); g.lineTo(1000, 90); g.stroke(); g.lineWidth = 3; for (let x = 0; x < 1000; x += 30) { g.beginPath(); g.moveTo(x, 84); g.lineTo(x + 15, 96); g.stroke(); }
    const hx = this.cur ? this.cur.x : this.drop ? this.drop.x : CX; rrect(g, hx - 26, 78, 52, 24, 4, '#5a5a6a'); g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(hx, 100); g.lineTo(hx, this.cur ? 150 : 120); g.stroke();
    if (this.cur) { const c = this.cur; block(g, c.x, 150 + BH, c.w, BH, c.col); const top = this.stack.at(-1); if (this.profile !== 'adult') { g.save(); g.setLineDash([8, 8]); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(top.x - top.w / 2, 150 + BH + 6); g.lineTo(top.x - top.w / 2, this.topY(this.stack.length - 1) - BH); g.moveTo(top.x + top.w / 2, 150 + BH + 6); g.lineTo(top.x + top.w / 2, this.topY(this.stack.length - 1) - BH); g.stroke(); g.restore(); } }
    if (this.drop) block(g, this.drop.x, this.drop.y, this.drop.w, BH, this.drop.col);
    // düğme
    const on = !!this.cur, pr = this.press && this.time - this.press < .2 ? 8 : 0, good = on && Math.abs(this.cur.x - this.stack.at(-1).x) < 20;
    if (good) glow(g, BTN.x, BTN.y, BTN.r + 50, '#ffe27a', .6);
    softShadow(g, BTN.x, BTN.y + BTN.r, BTN.r, 14, .35, 0, 0); circle(g, BTN.x, BTN.y + 10, BTN.r, '#8a1a1a'); circle(g, BTN.x, BTN.y + pr, BTN.r, rg(g, BTN.x - 22, BTN.y - 26 + pr, 6, BTN.x, BTN.y + pr, BTN.r, on ? ['#ff9a7a', '#e8303a', '#a81a1a'] : ['#c8c8c8', '#9a9a9a', '#6a6a6a'])); text(g, 'BIRAK', BTN.x, BTN.y + pr, 30, '#ffffff');
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 20, 230, 48, 24, 'rgba(255,255,255,.94)', '#ff9a1a', 3); text(g, `KAT: ${this.floors} / ${this.goal}`, 1125, 44, 21, '#6a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { const k = s / 300; for (let i = 0; i < 4; i++) block(g, x + (i % 2 ? 4 : -4) * k * 10, y + s * .32 - i * s * .17, s * (.6 - i * .06), s * .17, COLS[i * 2], 0); }
}
register(Tower);
