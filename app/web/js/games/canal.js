// Su Kanalları (deneyim) — kumlu bir bahçe. Üstteki kayadan bir pınar fışkırıyor. Kumda yürüdükçe ayaklar kanal kazar;
// su kazılan kanallardan akarak ilerler. Kurumuş çiçeklerin yanına su ulaşınca çiçek açar, kelebek gelir. Kanalların
// suyu ışıldar, kumda ayak izleri kalır. Kazanma/kaybetme yok; Minik 3, Çocuk 4, Yetişkin 5 çiçek açınca biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const C = 40, NX = W / C, NY = H / C, SRC = { i: 16, j: 2 };
const PET = ['#ff5a8a', '#ffb03a', '#c86aff', '#ff5a5a', '#5ac8ff', '#ffd23a'];

export class Canal extends Game {
  static meta = {
    id: 'canal', title: 'Su Kanalları', tagline: 'Kumda yürü, kanal kaz; suyu kurumuş çiçeklere ulaştır!', category: 'Deneyim',
    color: '#3ab8e8', music: 'calm', bpm: 78,
    tutorial: [
      { text: 'Kanal kaz', say: 'Kumda yürüdüğün yer kanal olur. Su kanaldan akar!' },
      { text: 'Çiçekleri sula', say: 'Suyu kurumuş çiçeklere ulaştır, çiçekler açsın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 3, child: 4, adult: 5 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.bloomed = 0; this.flowT = 0; this.flies = [];
    this.dug = new Uint8Array(NX * NY); this.wet = new Float32Array(NX * NY);
    for (let j = 0; j <= 4; j++) this.dug[j * NX + SRC.i] = 1;
    const spots = [[4, 8], [27, 7], [8, 14], [22, 14], [15, 11], [30, 15], [3, 16]].sort(() => this.random() - .5);
    this.flowers = spots.slice(0, this.goal + 1).map(([i, j], k) => ({ i, j, x: i * C + C / 2, y: j * C + C / 2, c: PET[k % PET.length], open: 0, t: -9 }));
  }
  get progress() { return this.bloomed / this.goal; }
  get spots() {
    const f = this.flowers.filter(f => !f.open).sort((a, b) => Math.hypot(a.i - SRC.i, a.j - SRC.j) - Math.hypot(b.i - SRC.i, b.j - SRC.j))[0]; if (!f) return [];
    let best = null, bd = 1e9; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (this.wet[j * NX + i] > .5) { const d = Math.abs(i - f.i) + Math.abs(j - f.j); if (d < bd) { bd = d; best = { i, j }; } }
    if (!best) return [{ x: SRC.i * C + C / 2, y: 4 * C + C / 2 }];
    const di = Math.sign(f.i - best.i), dj = Math.sign(f.j - best.j), ni = best.i + (Math.abs(f.i - best.i) >= Math.abs(f.j - best.j) ? di : 0), nj = best.j + (Math.abs(f.i - best.i) >= Math.abs(f.j - best.j) ? 0 : dj);
    return [{ x: ni * C + C / 2, y: nj * C + C / 2 }];
  }
  endSub() { return `${this.bloomed} çiçek sulandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  dig(x, y, r) { let n = 0; const i0 = Math.floor((x - r) / C), i1 = Math.floor((x + r) / C), j0 = Math.floor((y - r) / C), j1 = Math.floor((y + r) / C); for (let j = Math.max(0, j0); j <= Math.min(NY - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) { const k = j * NX + i; if (!this.dug[k] && Math.hypot(i * C + C / 2 - x, j * C + C / 2 - y) < r && !this.flowers.some(f => f.i === i && f.j === j)) { this.dug[k] = 1; n++; } } return n; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    let n = 0; for (const f of this.feet() || []) n += this.dig(f.x, f.y, 34); if (n && this.time - (this.digT || 0) > .2) { this.digT = this.time; audio.sfx.dirt ? audio.sfx.dirt() : audio.sfx.soft(); }
    this.wet[SRC.j * NX + SRC.i] = 1;
    this.flowT += dt; if (this.flowT > .06) { this.flowT = 0; const nw = this.wet.slice(); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (!this.dug[k] || this.wet[k] >= 1) continue; let m = 0; if (i > 0) m = Math.max(m, this.wet[k - 1]); if (i < NX - 1) m = Math.max(m, this.wet[k + 1]); if (j > 0) m = Math.max(m, this.wet[k - NX]); if (j < NY - 1) m = Math.max(m, this.wet[k + NX]); if (m > .5) nw[k] = Math.min(1, this.wet[k] + .5); } this.wet = nw; }
    for (const f of this.flowers) { if (f.open) { f.open = Math.min(1, f.open + dt * 1.2); continue; } let w = false; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = f.i + di, j = f.j + dj; if (i >= 0 && i < NX && j >= 0 && j < NY && this.wet[j * NX + i] >= 1) w = true; } if (w && !this.ending) this.bloom(f); }
    for (const b of this.flies) { b.t += dt; b.x = b.f.x + Math.cos(b.t * 1.3 + b.ph) * 60; b.y = b.f.y - 50 + Math.sin(b.t * 2 + b.ph) * 30; }
  }
  bloom(f) {
    f.open = .01; f.t = this.time; this.bloomed++; this.hits++; this.score += 20; audio.sfx.good(); audio.sfx.splash ? audio.sfx.splash() : audio.sfx.drip(); this.fx.burst(f.x, f.y - 20, { n: 18, colors: [f.c, '#ffffff', '#7ad84a'], speed: 150, life: .6, size: 5 });
    this.flies.push({ f, t: 0, ph: this.random() * TAU, c: PET[(this.bloomed + 2) % PET.length] });
    if (this.time - this.talkT > 2) { this.talkT = this.time; this.later(.3, () => audio.say(['Çiçek su içti ve açtı!', 'Bir kelebek geldi!', 'Su ulaştı, ne güzel!'][this.bloomed % 3], true)); }
    if (this.bloomed >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bahçenin bütün çiçekleri açtı! Harika bir bahçıvansın!', true); }); this.later(5.4, () => this.finish(true, 'SU USTASI!')); }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.dig(ev.x, ev.y, 30); return true; }
    if (ev.kind !== 'down') return true;
    const n = this.dig(ev.x, ev.y, 44); if (n) { this.hits++; audio.sfx.dirt ? audio.sfx.dirt() : audio.sfx.soft(); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#f0d8a0', '#e0c080']); g.fillRect(0, 0, W, H);
    let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1400; i++) circle(g, r() * W, r() * H, .8 + r() * 1.6, `rgba(${140 + r() * 60},${100 + r() * 40},${50 + r() * 30},.35)`);
    for (let i = 0; i < 14; i++) { const x = r() * W, y = 220 + r() * 480; ellipse(g, x, y, 10 + r() * 10, 7 + r() * 6, '#b8a080'); }
    // kaya ve pınar
    const sx = SRC.i * C + C / 2; ellipse(g, sx, 36, 120, 60, '#8a8a92'); ellipse(g, sx - 50, 30, 60, 40, '#a8a8b0'); ellipse(g, sx + 60, 40, 50, 32, '#7a7a82');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (!this.dug[k]) continue; const x = i * C, y = j * C; g.fillStyle = '#b8945a'; g.fillRect(x - 2, y - 2, C + 4, C + 4); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (!this.dug[k]) continue; const x = i * C, y = j * C; g.fillStyle = '#9a7a46'; g.fillRect(x + 3, y + 3, C - 6, C - 6); const w = this.wet[k]; if (w > 0) { g.fillStyle = `rgba(58,${150 + 40 * Math.sin(t * 3 + i * .7 + j * .5)},232,${.35 + .55 * w})`; g.fillRect(x + 1, y + 1, C - 2, C - 2); if (w >= 1 && (i + j + Math.floor(t * 4)) % 5 === 0) circle(g, x + C / 2 + Math.sin(t * 5 + i) * 8, y + C / 2, 3, 'rgba(255,255,255,.7)'); } }
    const sx = SRC.i * C + C / 2; for (let i = 0; i < 6; i++) { const ph = (t * 1.6 + i / 6) % 1; circle(g, sx + Math.sin(i * 2.1) * 18 * ph, 80 + ph * 40, 6 * (1 - ph), 'rgba(160,220,255,.8)'); } glow(g, sx, 90, 40, '#a8e8ff', .5);
    for (const f of this.flowers) {
      const k = f.open, x = f.x, y = f.y; if (!k && this.profile === 'toddler') glow(g, x, y, 50, '#ffffff', .25 + .15 * Math.sin(t * 4));
      g.strokeStyle = k ? '#3a9a3a' : '#8a7a4a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y + 18); g.quadraticCurveTo(x + (1 - k) * 18, y - 4, x + (1 - k) * 22, y - 20 + (1 - k) * 12); g.stroke();
      if (k) { const s = .4 + .6 * k; for (let p = 0; p < 6; p++) { const a = p * TAU / 6 + t * .3; ellipse(g, x + Math.cos(a) * 16 * s, y - 24 + Math.sin(a) * 16 * s, 12 * s, 8 * s, f.c, a); } circle(g, x, y - 24, 8 * s, '#ffe27a'); ellipse(g, x - 14, y + 6, 12, 5, '#5ac85a', -.4); }
      else { ellipse(g, x + 22, y - 8, 9, 6, '#a89060', .6); ellipse(g, x - 8, y + 8, 10, 4, '#a89060', -.5); }
    }
    for (const b of this.flies) { const w = Math.abs(Math.sin(t * 14 + b.ph)); g.save(); g.translate(b.x, b.y); for (const d of [-1, 1]) { g.save(); g.scale(d * (.3 + .7 * w), 1); ellipse(g, 11, -5, 13, 10, b.c); ellipse(g, 8, 7, 8, 6, shade(b.c, .3)); g.restore(); } ellipse(g, 0, 0, 3, 10, '#3a2a3a'); g.restore(); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 16, 240, 44, 22, 'rgba(255,255,255,.88)', '#3ab8e8', 2); text(g, `ÇİÇEK: ${this.bloomed} / ${this.goal}`, 1130, 38, 18, '#1a4a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .4, y - s * .06, s * .8, s * .14, 4, '#3ab8e8'); rrect(g, x - s * .06, y - s * .38, s * .12, s * .38, 4, '#3ab8e8'); circle(g, x + s * .3, y - s * .2, s * .1, '#ff5a8a'); circle(g, x + s * .3, y - s * .2, s * .04, '#ffe27a'); }
}
register(Canal);
