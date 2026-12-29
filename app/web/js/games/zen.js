// Kum Bahçesi (deneyim) — sakin bir kum bahçesi. Yürünen yerde tırmık izi gibi paralel çizgiler çizilir; basılan yere
// yuvarlak bir taş konur ve etrafında halka halka kum desenleri oluşur. Arada parlayan bir nilüfer taşı yeri belirir; oraya
// taş koyunca kiraz çiçeği yaprakları süzülür ve fener yanar. Kazanma/kaybetme yok; belli sayıda fener yanınca
// (Minik 3, Çocuk 4, Yetişkin 5) bahçe ışıl ışıl olur ve biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const STONE = ['#7a7a82', '#8a8478', '#6a6e74', '#9a948a'];
const LANT = [{ x: 90, y: 120 }, { x: 1190, y: 120 }, { x: 90, y: 600 }, { x: 1190, y: 600 }, { x: 640, y: 70 }];

export class Zen extends Game {
  static meta = {
    id: 'zen', title: 'Kum Bahçesi', tagline: 'Kumda yürü, çizgiler çiz; taş koy, halkalar oluşsun. Fenerleri yak!', category: 'Deneyim',
    color: '#c8b48a', music: 'calm', bpm: 64,
    tutorial: [
      { text: 'Kumda yürü', say: 'Burası sakin bir kum bahçesi. Yürüdüğün yerde kumda çizgiler oluşur.' },
      { text: 'Taş koy', say: 'Bastığın yere taş konur. Parlayan yere taş koyarsan bir fener yanar.' },
    ],
  };
  setup() {
    this.goal = { toddler: 3, child: 4, adult: 5 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.lit = 0; this.stones = []; this.petals = []; this.glowSpot = null; this.sand = null; this.last = null;
    this.later(2, () => this.newSpot());
  }
  get progress() { return this.lit / this.goal; }
  get spots() { return this.glowSpot ? [this.glowSpot] : [{ x: 400 + (this.stones.length * 211) % 500, y: 220 + (this.stones.length * 137) % 300 }]; }
  endSub() { return `${this.lit} fener yandı, ${this.stones.length} taş`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newSpot() { if (this.ending) return; let x, y, tr = 0; do { x = 260 + this.random() * 760; y = 170 + this.random() * 400; tr++; } while (tr < 40 && this.stones.some(s => Math.hypot(s.x - x, s.y - y) < 150)); this.glowSpot = { x, y, born: this.time }; }
  layer() {
    if (this.sand) return this.sand;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this.sand = c;
    g.fillStyle = lg(g, 0, 0, W, H, ['#e8dcc0', '#ddd0b0', '#e4d8bc']); g.fillRect(0, 0, W, H);
    let sd = 97; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 3000; i++) circle(g, r() * W, r() * H, .6 + r(), `rgba(${150 + r() * 60},${130 + r() * 50},${90 + r() * 40},${.2 + r() * .25})`);
    g.lineWidth = 3; for (let y = 30; y < H; y += 22) { g.strokeStyle = 'rgba(150,130,90,.28)'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.strokeStyle = 'rgba(255,250,235,.4)'; g.beginPath(); g.moveTo(0, y + 3); g.lineTo(W, y + 3); g.stroke(); }
    return c;
  }
  rake(x0, y0, x1, y1) {
    const g = this.layer().getContext('2d'), a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
    g.lineCap = 'round'; g.fillStyle = '#e4d8bc'; g.strokeStyle = '#e4d8bc'; g.lineWidth = 64; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    for (let k = -2; k <= 2; k++) { const ox = nx * k * 12, oy = ny * k * 12; g.lineWidth = 3.5; g.strokeStyle = 'rgba(140,120,80,.45)'; g.beginPath(); g.moveTo(x0 + ox, y0 + oy); g.lineTo(x1 + ox, y1 + oy); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,250,235,.55)'; g.beginPath(); g.moveTo(x0 + ox + nx * 3, y0 + oy + ny * 3); g.lineTo(x1 + ox + nx * 3, y1 + oy + ny * 3); g.stroke(); }
    g.lineCap = 'butt';
  }
  rings(x, y, big) { const g = this.layer().getContext('2d'); for (let k = 1; k <= (big ? 5 : 3); k++) { const r = 34 + k * 16; g.lineWidth = 3; g.strokeStyle = 'rgba(140,120,80,.4)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,250,235,.5)'; g.beginPath(); g.arc(x, y, r + 3, 0, TAU); g.stroke(); } }
  walk(x, y, key) { const l = this.last?.[key]; (this.last ||= {})[key] = { x, y, t: this.time }; if (l && this.time - l.t < .6 && Math.hypot(x - l.x, y - l.y) > 6 && Math.hypot(x - l.x, y - l.y) < 200) this.rake(l.x, l.y, x, y); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    (this.feet() || []).forEach((f, i) => this.walk(f.x, f.y, 'f' + i));
    for (const p of this.petals) { p.t += dt; p.x += (40 + Math.sin(p.t * 2 + p.ph) * 30) * dt; p.y += 50 * dt; p.rot += dt * 2; } this.petals = this.petals.filter(p => p.y < H + 20 && p.x < W + 20);
    if (this.ending && this.random() < dt * 20) this.petals.push({ x: this.random() * W - 100, y: -10, t: 0, ph: this.random() * 6, rot: this.random() * 6 });
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.walk(ev.x, ev.y, 'm'); return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.last = this.last || {}; this.last.m = { x: ev.x, y: ev.y, t: this.time };
    const tol = ev.source === 'camera' ? 1.3 : 1, gs = this.glowSpot, special = gs && Math.hypot(ev.x - gs.x, ev.y - gs.y) < 80 * tol;
    const x = special ? gs.x : ev.x, y = special ? gs.y : ev.y;
    if (!special && this.stones.some(s => Math.hypot(s.x - x, s.y - y) < 60)) { audio.sfx.soft(); return true; }
    this.rings(x, y, special); this.stones.push({ x, y, r: special ? 40 : 24 + this.random() * 12, c: STONE[this.stones.length % STONE.length], rot: this.random() * 3, born: this.time, moss: special }); if (this.stones.length > 40) this.stones.shift();
    this.hits++; this.score += 3; audio.noteOn('zen' + this.hits, [392, 440, 523.25, 587.33, 659.25][this.hits % 5], .14, 'bell'); const id = 'zen' + this.hits; this.later(.9, () => audio.noteOff(id));
    if (special) {
      this.glowSpot = null; this.lit++; this.score += 20; audio.sfx.good(); for (let i = 0; i < 24; i++) this.petals.push({ x: x + (this.random() - .5) * 300, y: y - 200 - this.random() * 100, t: 0, ph: this.random() * 6, rot: this.random() * 6 });
      if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say(['Bir fener yandı!', 'Kiraz çiçekleri uçuşuyor!', 'Bahçe ışıldıyor!'][this.lit % 3], true); }
      if (this.lit >= this.goal) { this.ending = true; this.later(1.2, () => { audio.sfx.cheer(); audio.say('Bütün fenerler yandı. Ne huzurlu bir bahçe!', true); }); this.later(5, () => this.finish(true, 'HUZURLU BAHÇE!')); }
      else this.later(2.5, () => this.newSpot());
    }
    return true;
  }
  lantern(g, x, y, on, t) {
    ellipse(g, x, y + 46, 34, 8, 'rgba(60,50,30,.3)'); rrect(g, x - 8, y + 10, 16, 36, 3, '#6a6a72'); rrect(g, x - 26, y - 34, 52, 46, 6, '#7a7a82', '#5a5a62', 3);
    rrect(g, x - 16, y - 26, 32, 30, 4, on ? `rgba(255,${200 + 30 * Math.sin(t * 7 + x)},120,.95)` : '#3a3a42'); if (on) glow(g, x, y - 12, 90, '#ffc860', .55 + .1 * Math.sin(t * 7 + x));
    g.fillStyle = '#5a5a62'; g.beginPath(); g.moveTo(x - 40, y - 34); g.lineTo(x, y - 58); g.lineTo(x + 40, y - 34); g.fill(); circle(g, x, y - 62, 6, '#6a6a72');
  }
  draw(g, t) {
    g.drawImage(this.layer(), 0, 0);
    if (this.glowSpot) { const s = this.glowSpot, k = clamp((this.time - s.born) / .6, 0, 1), p = .5 + .5 * Math.sin(t * 3); glow(g, s.x, s.y, 90 * k, '#fff2c0', .45 + .25 * p); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * .4; g.fillStyle = `rgba(255,170,200,${.7 * k})`; g.beginPath(); g.ellipse(s.x + Math.cos(a) * 26, s.y + Math.sin(a) * 26, 16, 7, a, 0, TAU); g.fill(); } circle(g, s.x, s.y, 9 * k, '#ffe27a'); }
    for (const s of this.stones) { const k = clamp((this.time - s.born) / .3, 0, 1); ellipse(g, s.x + 6, s.y + s.r * .5, s.r * 1.1, s.r * .45, 'rgba(80,60,30,.3)'); g.save(); g.translate(s.x, s.y); g.rotate(s.rot); g.fillStyle = rg(g, -s.r * .3, -s.r * .4, 2, 0, 0, s.r * 1.2, [shade(s.c, .45), s.c, shade(s.c, -.3)]); g.beginPath(); g.ellipse(0, 0, s.r * 1.15 * k, s.r * .85 * k, 0, 0, TAU); g.fill(); if (s.moss) { g.fillStyle = 'rgba(90,150,70,.8)'; g.beginPath(); g.ellipse(-s.r * .2, -s.r * .45, s.r * .7, s.r * .3, -.2, 0, TAU); g.fill(); } g.restore(); }
    for (let i = 0; i < this.goal; i++) { const L = LANT[i]; this.lantern(g, L.x, L.y, i < this.lit, t); }
    for (const p of this.petals) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = 'rgba(255,180,205,.9)'; g.beginPath(); g.ellipse(0, 0, 8, 4.5, 0, 0, TAU); g.fill(); g.restore(); }
    vignette(g, .25, 460);
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, '#e4d8bc'); g.save(); g.beginPath(); g.arc(x, y, s * .42, 0, TAU); g.clip(); for (let k = 1; k <= 3; k++) { g.strokeStyle = 'rgba(140,120,80,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x + s * .05, y + s * .05, s * .12 + k * s * .07, 0, TAU); g.stroke(); } g.restore(); ellipse(g, x + s * .05, y + s * .05, s * .12, s * .09, '#7a7a82'); }
}
register(Zen);
