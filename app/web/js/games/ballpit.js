// Top Havuzu (deneyim) — zemin rengârenk toplarla dolu bir havuz olur. Basılan, yürünen yerden toplar sekerek kaçar,
// birbirine çarpar, kenarlardan döner. Büyük basışlar dalga yapar. Arada havuzun bir köşesinde parlayan sürpriz top
// belirir: ona basınca konfeti patlar ve bütün toplar bir an zıplar. Kazanma/kaybetme yok; belli sayıda sürpriz toptan
// sonra (Minik 6, Çocuk 8, Yetişkin 10) kutlamayla biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const BCOL = ['#ff4a5a', '#ffd23a', '#3a9aff', '#3ad86a', '#ff8a2a', '#b06aff', '#ff7ac0'];

export class Ballpit extends Game {
  static meta = {
    id: 'ballpit', title: 'Top Havuzu', tagline: 'Toplara dokun, sekip kaçsınlar! Parlayan sürpriz topu bul.', category: 'Deneyim',
    color: '#ff7ac0', music: 'happy', bpm: 108,
    tutorial: [
      { text: 'Toplara dokun', say: 'Top havuzuna hoş geldin! Bastığın yerden toplar sekip kaçar.' },
      { text: 'Sürpriz topu bul', say: 'Parlayan sürpriz topu görürsen bas, bütün toplar zıplasın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.found = 0; this.jump = -9;
    this.balls = []; let tr = 0; while (this.balls.length < 110 && tr++ < 4000) { const r = 26 + this.random() * 12, x = r + this.random() * (W - 2 * r), y = r + this.random() * (H - 2 * r); if (this.balls.every(b => Math.hypot(b.x - x, b.y - y) > b.r + r - 4)) this.balls.push({ x, y, r, vx: 0, vy: 0, c: BCOL[this.balls.length % BCOL.length], z: 0, vz: 0 }); }
    this.surp = null; this.later(2, () => this.newSurp());
  }
  get progress() { return this.found / this.goal; }
  get spots() { return this.surp ? [this.surp] : [{ x: 640, y: 360 }]; }
  endSub() { return `${this.found} sürpriz top bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newSurp() { if (this.ending) return; const corners = [[160, 140], [1120, 140], [160, 580], [1120, 580], [640, 120], [640, 600], [300, 360], [980, 360]]; const c = corners[Math.floor(this.random() * corners.length)]; this.surp = { x: c[0] + (this.random() - .5) * 80, y: c[1] + (this.random() - .5) * 60, born: this.time }; }
  push(x, y, power, rad) { for (const b of this.balls) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1; if (d < rad) { const k = (1 - d / rad) * power; b.vx += dx / d * k; b.vy += dy / d * k; b.vz += k * .25; } } }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.feet() || []) this.push(f.x, f.y, 900 * dt, 110);
    const bs = this.balls;
    for (const b of bs) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.pow(.25, dt); b.vy *= Math.pow(.25, dt); b.vz -= 900 * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.z === 0 && b.vz < 0) b.vz = -b.vz * .35 < 30 ? 0 : -b.vz * .35;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .7; } if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * .7; } if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * .7; } if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * .7; } }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r - 6; if (d > 0 && d < m) { const o = (m - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { a.vx += rv * nx * .9; a.vy += rv * ny * .9; b.vx -= rv * nx * .9; b.vy -= rv * ny * .9; } } }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.push(ev.x, ev.y, 260, 120); return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.push(ev.x, ev.y, 700, 170); this.hits++; this.score += 1; audio.sfx.pop(.8 + this.random() * .6);
    const s = this.surp, tol = ev.source === 'camera' ? 1.3 : 1;
    if (s && Math.hypot(ev.x - s.x, ev.y - s.y) < 75 * tol) {
      this.surp = null; this.found++; this.score += 25; this.jump = this.time; for (const b of this.balls) b.vz = 260 + this.random() * 200;
      audio.sfx.cheer(); this.fx.confetti(s.x, s.y, BCOL, 90);
      if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say(['Sürpriz! Bütün toplar zıpladı!', 'Buldun! Hoppala!', 'Vay! Toplar uçuyor!'][this.found % 3], true); }
      if (this.found >= this.goal) { this.ending = true; this.later(2.4, () => { audio.say('Top havuzunun şampiyonu sensin!', true); }); this.later(4.6, () => this.finish(true, 'TOP HAVUZU!')); return true; }
      this.later(2.5, () => this.newSurp());
    }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#3a8ad8', '#2a6ab8']); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 80) for (let y = 0; y < H; y += 80) { g.fillStyle = (x + y) / 80 % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.04)'; g.fillRect(x, y, 80, 80); }
    g.strokeStyle = '#ffd23a'; g.lineWidth = 16; g.strokeRect(8, 8, W - 16, H - 16); g.strokeStyle = '#ff5a8a'; g.lineWidth = 6; g.setLineDash([30, 30]); g.strokeRect(8, 8, W - 16, H - 16); g.setLineDash([]);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const order = this.balls.slice().sort((a, b) => a.y - b.y);
    for (const b of order) ellipse(g, b.x + 4, b.y + b.r * .55, b.r * (1 - Math.min(.4, b.z / 300)), b.r * .3, 'rgba(0,20,60,.28)');
    if (this.surp) { const s = this.surp, p = .5 + .5 * Math.sin(t * 5); glow(g, s.x, s.y, 90 + 20 * p, '#ffffff', .6); }
    for (const b of order) { const y = b.y - b.z; circle(g, b.x, y, b.r, rg(g, b.x - b.r * .35, y - b.r * .4, b.r * .1, b.x, y, b.r, [shade(b.c, .55), b.c, shade(b.c, -.35)])); ellipse(g, b.x - b.r * .35, y - b.r * .42, b.r * .32, b.r * .18, 'rgba(255,255,255,.6)', -.5); }
    if (this.surp) { const s = this.surp, k = clamp((this.time - s.born) / .5, 0, 1), sp = t * 2; circle(g, s.x, s.y, 40 * k, rg(g, s.x - 12, s.y - 14, 3, s.x, s.y, 42, ['#ffffff', '#ffe27a', '#ff9a1a'])); for (let i = 0; i < 5; i++) star(g, s.x + Math.cos(sp + i * 1.26) * 56 * k, s.y + Math.sin(sp + i * 1.26) * 56 * k, 8, '#ffffff'); star(g, s.x, s.y, 16 * k, '#ffffff'); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 490, 22, 300, 44, 22, 'rgba(255,255,255,.9)', '#ff7ac0', 3); text(g, `SÜRPRİZ: ${this.found} / ${this.goal}`, 640, 44, 19, '#6a1a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .4, y - s * .3, s * .8, s * .6, 10, '#3a8ad8', '#ffd23a', 4); for (let i = 0; i < 9; i++) { const bx = x - s * .27 + (i % 3) * s * .27, by = y - s * .15 + Math.floor(i / 3) * s * .15, r = s * .08, c = BCOL[i % BCOL.length]; circle(g, bx, by, r, rg(g, bx - r * .3, by - r * .3, 1, bx, by, r, [shade(c, .5), c])); } }
}
register(Ballpit);
