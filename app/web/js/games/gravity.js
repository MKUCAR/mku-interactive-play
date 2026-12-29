// Uzay Girdabı (deneyim) — zemin uzay olur, ortada parlak bir güneş. Binlerce yıldız tozu süzülür; ayağın olduğu yer
// küçük bir kara delik gibi tozu kendine çeker ve tozlar ayağın etrafında dönerek girdap yapar. Basılan yerde yeni bir
// gezegen doğar ve güneşin etrafında yörüngeye oturur. Kazanma/kaybetme yok; güneş sistemi kurulunca (Minik 4, Çocuk 6,
// Yetişkin 8 gezegen) kuyruklu yıldız gösterisiyle biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const SUN = { x: 640, y: 360 };
const PC = ['#3a9aff', '#ff6a3a', '#3ad88a', '#ffd23a', '#c86aff', '#ff5a9a', '#5ae8ff', '#e8a05a'];

export class Gravity extends Game {
  static meta = {
    id: 'gravity', title: 'Uzay Girdabı', tagline: 'Ayağın yıldız tozunu çeker! Bas, gezegen doğsun ve yörüngeye girsin.', category: 'Deneyim',
    color: '#7a5aff', music: 'space', bpm: 70,
    tutorial: [
      { text: 'Tozu çek', say: 'Uzaydayız! Durduğun yer yıldız tozlarını kendine çeker, girdap olur.' },
      { text: 'Gezegen yap', say: 'Bastığın yerde yeni bir gezegen doğar ve güneşin etrafında dönmeye başlar!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 6, adult: 8 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.planets = []; this.comets = []; this.wells = [];
    this.dust = Array.from({ length: 700 }, () => this.spawnDust());
  }
  spawnDust() { const a = this.random() * TAU, r = 120 + this.random() * 640; return { x: SUN.x + Math.cos(a) * r, y: SUN.y + Math.sin(a) * r * .75, vx: -Math.sin(a) * 30, vy: Math.cos(a) * 30 * .75, c: ['#ffffff', '#b8c8ff', '#ffd8f0', '#c8fff0'][Math.floor(this.random() * 4)], r: .8 + this.random() * 1.6 }; }
  get progress() { return this.planets.length / this.goal; }
  get spots() { const n = this.planets.length, a = n * 2.1; return [{ x: SUN.x + Math.cos(a) * (180 + n * 40), y: SUN.y + Math.sin(a) * (130 + n * 25) }]; }
  endSub() { return `${this.planets.length} gezegenli güneş sistemi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const wells = (this.feet() || []).map(f => ({ x: f.x, y: f.y })).concat(this.wellM && this.time - this.wellM.t < 2 ? [this.wellM] : []);
    for (const d of this.dust) {
      let ax = (SUN.x - d.x) * .02, ay = (SUN.y - d.y) * .02;
      for (const w of wells) { const dx = w.x - d.x, dy = w.y - d.y, r2 = dx * dx + dy * dy + 400, r = Math.sqrt(r2); if (r < 320) { const f = 90000 / r2; ax += dx / r * f + (-dy / r) * f * 1.4; ay += dy / r * f + (dx / r) * f * 1.4; } }
      d.vx += ax * dt; d.vy += ay * dt; const sp = Math.hypot(d.vx, d.vy); if (sp > 320) { d.vx *= 320 / sp; d.vy *= 320 / sp; } d.vx *= Math.pow(.85, dt); d.vy *= Math.pow(.85, dt);
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (Math.hypot(d.x - SUN.x, d.y - SUN.y) < 40 || d.x < -50 || d.x > W + 50 || d.y < -50 || d.y > H + 50) Object.assign(d, this.spawnDust());
      // yörünge hızı koru
      const rx = d.x - SUN.x, ry = d.y - SUN.y, rr = Math.hypot(rx, ry) || 1; d.vx += -ry / rr * 8 * dt; d.vy += rx / rr * 8 * dt;
    }
    for (const p of this.planets) { p.a += p.w * dt; const tx = SUN.x + Math.cos(p.a) * p.R, ty = SUN.y + Math.sin(p.a) * p.R * .72, k = clamp((this.time - p.born) / 1.4, 0, 1); p.x = p.x0 + (tx - p.x0) * k * k * (3 - 2 * k); p.y = p.y0 + (ty - p.y0) * k * k * (3 - 2 * k); if (k >= 1) { p.x0 = tx; p.y0 = ty; } }
    for (const c of this.comets) c.t += dt; this.comets = this.comets.filter(c => c.t < 2.2);
    if (this.ending && this.random() < dt * 3) this.comets.push({ x: -100, y: this.random() * 400, vx: 700 + this.random() * 300, vy: 120 + this.random() * 120, t: 0, c: PC[Math.floor(this.random() * PC.length)] });
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.wellM = { x: ev.x, y: ev.y, t: this.time }; return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.wellM = { x: ev.x, y: ev.y, t: this.time }; this.hits++; this.score += 3;
    if (Math.hypot(ev.x - SUN.x, ev.y - SUN.y) < 90) { audio.sfx.rumble(.6); this.fx.burst(SUN.x, SUN.y, { n: 30, colors: ['#ffe27a', '#ff9a3a', '#ffffff'], speed: 260, life: .8, size: 5 }); if (this.time - this.talkT > 4) { this.talkT = this.time; audio.say('Güneş çok sıcak! Gezegeni biraz uzağa koy.', true); } return true; }
    const R = clamp(Math.hypot(ev.x - SUN.x, (ev.y - SUN.y) / .72), 130, 560), n = this.planets.length;
    this.planets.push({ x0: ev.x, y0: ev.y, x: ev.x, y: ev.y, R, a: Math.atan2((ev.y - SUN.y) / .72, ev.x - SUN.x), w: 22 / Math.pow(R, .9) * (this.random() < .5 ? 1 : 1), c: PC[n % PC.length], r: 14 + this.random() * 14, ring: this.random() < .3, born: this.time });
    audio.noteOn('gp' + n, [196, 246.94, 293.66, 392, 493.88, 587.33, 783.99, 987.77][n % 8], .16, 'bell'); this.later(1.4, () => audio.noteOff('gp' + n)); audio.sfx.good(); this.fx.burst(ev.x, ev.y, { n: 18, colors: ['#ffffff', PC[n % PC.length]], speed: 160, life: .6, size: 4 });
    if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say(['Yeni bir gezegen doğdu!', 'Gezegen yörüngeye girdi!', 'Bak, güneşin etrafında dönüyor!'][n % 3], true); }
    if (this.planets.length >= this.goal) { this.ending = true; this.later(1.4, () => { audio.sfx.cheer(); audio.say('Kocaman bir güneş sistemi kurdun! Kuyruklu yıldızlar kutluyor!', true); }); this.later(5.6, () => this.finish(true, 'UZAY MİMARI!')); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 360, 40, 640, 360, 820, ['#1a1440', '#0a0828', '#02020a']); g.fillRect(0, 0, W, H);
    let sd = 151; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(${120 + r() * 120},${60 + r() * 80},200,.06)`; g.beginPath(); g.ellipse(r() * W, r() * H, 260, 120, r() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 260; i++) circle(g, r() * W, r() * H, r() * 1.2 + .2, `rgba(230,235,255,${.15 + r() * .4})`);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const p of this.planets) { g.strokeStyle = 'rgba(200,210,255,.12)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(SUN.x, SUN.y, p.R, p.R * .72, 0, 0, TAU); g.stroke(); }
    for (const d of this.dust) circle(g, d.x, d.y, d.r, d.c);
    const p = .5 + .5 * Math.sin(t * 2); glow(g, SUN.x, SUN.y, 150 + 10 * p, '#ffb040', .55); circle(g, SUN.x, SUN.y, 46, rg(g, SUN.x - 12, SUN.y - 14, 4, SUN.x, SUN.y, 48, ['#ffffff', '#ffe27a', '#ff9a1a']));
    for (const c of this.comets) { const x = c.x + c.vx * c.t, y = c.y + c.vy * c.t; g.strokeStyle = c.c + 'aa'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - c.vx * .18, y - c.vy * .18); g.stroke(); g.lineCap = 'butt'; glow(g, x, y, 26, c.c, .8); circle(g, x, y, 5, '#ffffff'); }
    for (const pl of this.planets.slice().sort((a, b) => a.y - b.y)) { const k = clamp((this.time - pl.born) / .4, 0, 1), r = pl.r * k; glow(g, pl.x, pl.y, r * 2.2, pl.c, .35); if (pl.ring) { g.strokeStyle = 'rgba(255,240,200,.6)'; g.lineWidth = 3; g.beginPath(); g.ellipse(pl.x, pl.y, r * 1.8, r * .5, -.3, Math.PI, TAU); g.stroke(); } circle(g, pl.x, pl.y, r, rg(g, pl.x - r * .4 + (pl.x < SUN.x ? r * .3 : -r * .3) * 0, pl.y - r * .4, 1, pl.x, pl.y, r, [shade(pl.c, .5), pl.c, shade(pl.c, -.5)])); if (pl.ring) { g.strokeStyle = 'rgba(255,240,200,.75)'; g.lineWidth = 3; g.beginPath(); g.ellipse(pl.x, pl.y, r * 1.8, r * .5, -.3, 0, Math.PI); g.stroke(); } }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 490, 16, 300, 44, 22, 'rgba(10,10,40,.7)', '#7a5aff', 2); text(g, `GEZEGEN: ${this.planets.length} / ${this.goal}`, 640, 38, 19, '#e8e8ff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, rg(g, x, y, 4, x, y, s * .42, ['#2a2060', '#02020a'])); circle(g, x, y, s * .1, '#ffd23a'); g.strokeStyle = 'rgba(200,210,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, s * .3, s * .2, 0, 0, TAU); g.stroke(); circle(g, x + s * .3, y, s * .05, '#3a9aff'); circle(g, x - s * .18, y - s * .16, s * .04, '#ff6a3a'); }
}
register(Gravity);
