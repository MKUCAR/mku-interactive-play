// Çoban — kuzular çayırda dağılmış! Kuzuların arkasına basarak (ya da arkalarında yürüyerek) onları ağıla doğru
// kovala: kuzular bastığın yerden uzağa kaçar. Ağılın kapısından giren kuzu "Mee!" der ve içeride kalır. Hepsi girince
// yeni sürü gelir. Minik: 3 kuzu, ağıl büyük ve kuzular ağıla kendiliğinden biraz yönelir. Çocuk: 5 kuzu. Yetişkin: 7 kuzu,
// biri yaramaz (ara sıra kaçar), süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

function lamb(g, s, t) {
  g.save(); g.translate(s.x, s.y); const dir = s.vx < -5 ? -1 : s.vx > 5 ? 1 : s.dir || 1; s.dir = dir; g.scale(dir * s.sz, s.sz);
  const run = Math.hypot(s.vx, s.vy) > 30, leg = run ? Math.sin(t * 18 + s.ph) * 6 : 0;
  ellipse(g, 0, 30, 34, 8, 'rgba(0,40,0,.25)');
  g.fillStyle = '#3a3a3a'; for (const [dx, k] of [[-18, 1], [-8, -1], [10, 1], [20, -1]]) g.fillRect(dx - 3, 8, 6, 20 + leg * k * .5);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; circle(g, Math.cos(a) * 22, Math.sin(a) * 13 - 4, 13, s.c); }
  ellipse(g, 0, -4, 28, 18, rg(g, -6, -12, 2, 0, -4, 30, ['#ffffff', s.c, shade(s.c, -.15)]));
  ellipse(g, 30, -12, 13, 11, '#4a4a4a'); ellipse(g, 26, -22, 8, 4, '#3a3a3a', -.6); circle(g, 34, -14, 3, '#ffffff'); circle(g, 35, -14, 1.6, '#1a1a1a');
  for (let i = 0; i < 4; i++) circle(g, 20 + i * 4, -22 + Math.sin(i) * 2, 5, s.c);
  if (s.naughty) { g.fillStyle = '#ff5a8a'; g.beginPath(); g.moveTo(24, -30); g.lineTo(18, -40); g.lineTo(30, -38); g.fill(); }
  g.restore();
}

export class Sheep extends Game {
  static meta = {
    id: 'sheep', title: 'Çoban', tagline: 'Kuzuların arkasına bas, onları ağıla kovala!', category: 'Hareket',
    color: '#7ac84a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Kuzular kaçar', say: 'Kuzular bastığın yerden uzağa kaçar. Onların arkasına bas!' },
      { text: 'Ağıla götür', say: 'Kuzuları sarı kapıdan ağıla sok. Hepsi girince sürü tamam!' },
    ],
  };
  setup() {
    this.goal = { toddler: 3, child: 3, adult: 4 }[this.profile]; this.duration = this.profile === 'adult' ? 180 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.herds = 0; this.flock = []; this.pen = { x: 1010, y: 360, w: this.profile === 'toddler' ? 300 : 250, h: this.profile === 'toddler' ? 340 : 280 };
    this.later(.4, () => this.newHerd(true));
  }
  get gate() { const p = this.pen; return { x: p.x - p.w / 2, y0: p.y - p.h * .3, y1: p.y + p.h * .3 }; }
  get progress() { const n = this.flock.length || 1; return (this.herds + this.flock.filter(s => s.in).length / n * .9) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { const s = this.flock.filter(s => !s.in).sort((a, b) => b.x - a.x).reverse()[0]; if (!s) return []; const gx = this.gate.x, gy = this.pen.y, a = Math.atan2(s.y - gy, s.x - gx); return [{ x: clamp(s.x + Math.cos(a) * 80, 20, W - 20), y: clamp(s.y + Math.sin(a) * 80, 20, H - 20), s }]; }
  endSub() { return `${this.herds} sürü ağılda`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newHerd(first) {
    if (this.ending) return;
    const n = { toddler: 3, child: 5, adult: 7 }[this.profile]; this.flock = [];
    for (let i = 0; i < n; i++) this.flock.push({ x: 120 + this.random() * 460, y: 120 + this.random() * 480, vx: 0, vy: 0, ph: this.random() * 6, sz: 1.25 + this.random() * .2, c: ['#fbfbf6', '#f4efe2', '#fff8f0'][i % 3], in: false, naughty: this.profile === 'adult' && i === 0, wander: this.random() * 6 });
    this.born = this.time; audio.say(first ? 'Kuzular çayırda dağılmış! Onları ağıla götürelim.' : 'Yeni kuzular geldi! Hadi ağıla!', true);
  }
  scare(x, y, power, rad) { for (const s of this.flock) { if (s.in) continue; const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy) || 1; if (d < rad) { const k = (1 - d / rad) * power; s.vx += dx / d * k; s.vy += dy / d * k; if (k > 120 && (!s.bT || this.time - s.bT > 1.5)) { s.bT = this.time; audio.sfx.animal ? audio.sfx.animal('sheep') : 0; } } } }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.feet() || []) this.scare(f.x, f.y, 500 * dt, 200);
    const p = this.pen, gt = this.gate;
    for (const s of this.flock) {
      if (s.in) { s.wander += dt; s.vx = Math.cos(s.wander * .7 + s.ph) * 20; s.vy = Math.sin(s.wander * .5 + s.ph) * 14; s.x = clamp(s.x + s.vx * dt, p.x - p.w / 2 + 40, p.x + p.w / 2 - 40); s.y = clamp(s.y + s.vy * dt, p.y - p.h / 2 + 40, p.y + p.h / 2 - 30); continue; }
      s.wander += dt; s.vx += Math.cos(s.wander * .8 + s.ph) * 20 * dt; s.vy += Math.sin(s.wander * .6 + s.ph) * 20 * dt;
      if (this.profile === 'toddler') { const a = Math.atan2(p.y - s.y, gt.x - 40 - s.x); s.vx += Math.cos(a) * 16 * dt; s.vy += Math.sin(a) * 16 * dt; }
      if (s.naughty && this.random() < .15 * dt) { s.vx -= 180; }
      // diğer kuzulardan uzak dur
      for (const o of this.flock) if (o !== s && !o.in) { const dx = s.x - o.x, dy = s.y - o.y, d = Math.hypot(dx, dy); if (d > 0 && d < 95) { s.vx += dx / d * 60 * dt; s.vy += dy / d * 60 * dt; } }
      const sp = Math.hypot(s.vx, s.vy), mx = 260; if (sp > mx) { s.vx *= mx / sp; s.vy *= mx / sp; }
      s.vx *= Math.pow(.3, dt); s.vy *= Math.pow(.3, dt);
      let nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
      // ağıl duvarları: yalnız kapıdan girilir
      const inside = nx > p.x - p.w / 2 && nx < p.x + p.w / 2 && ny > p.y - p.h / 2 && ny < p.y + p.h / 2;
      if (inside) { if (s.x <= gt.x && ny > gt.y0 && ny < gt.y1) { s.in = true; this.hits++; this.combo++; this.score += 20; audio.sfx.good(); this.fx.burst(nx, ny, { n: 16, colors: ['#ffffff', '#ffe27a', '#7ac84a'], speed: 160, life: .6, size: 5 }); if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(['Mee! İçeri girdi!', 'Bir kuzu daha ağılda!', 'Aferin çoban!'][this.hits % 3], true); } this.check(); } else { s.vx = -s.vx * .6; s.vy = -s.vy * .6; nx = s.x; ny = s.y; } }
      s.x = clamp(nx, 30, W - 30); s.y = clamp(ny, 60, H - 30);
    }
    if (this.duration && this.time >= this.duration && !this.ending) this.finish(this.herds >= 2, 'SÜRE BİTTİ!');
  }
  check() {
    if (!this.flock.every(s => s.in)) return;
    this.herds++; this.score += 30; audio.sfx.win(); this.fx.confetti(this.pen.x, this.pen.y - 100, ['#ffffff', '#7ac84a', '#ffe27a'], 50);
    this.later(.6, () => audio.say(['Bütün kuzular ağılda! Süper çoban!', 'Sürü tamam! Mee mee!'][this.herds % 2], true));
    if (this.herds >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün sürüleri topladın! En iyi çoban sensin!', true); }); this.later(5, () => this.finish(true, 'SÜPER ÇOBAN!')); return; }
    const st = Math.min(3, 1 + this.herds); if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, 'Yeni sürü!')); }
    this.later(3, () => this.newHerd(false));
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.scare(ev.x, ev.y, 90, 170); this.mark = { x: ev.x, y: ev.y, t: this.time }; return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.scare(ev.x, ev.y, 420, 230); this.mark = { x: ev.x, y: ev.y, t: this.time }; audio.sfx.hop ? audio.sfx.hop() : audio.sfx.pop();
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#9ad86a', '#7ac85a', '#6ab84a']); g.fillRect(0, 0, W, H);
    let sd = 19; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H; g.strokeStyle = `rgba(40,110,40,${.25 + r() * .3})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 8, y - 8 - r() * 8); g.stroke(); }
    for (let i = 0; i < 30; i++) { const x = r() * 760, y = r() * H; for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 6, y + Math.sin(k * 1.26) * 6, 4, ['#ffffff', '#ffd23a', '#ff9ac0'][i % 3]); circle(g, x, y, 3, '#ffb020'); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const p = this.pen, gt = this.gate, x0 = p.x - p.w / 2, y0 = p.y - p.h / 2;
    g.fillStyle = 'rgba(200,170,110,.5)'; g.fillRect(x0, y0, p.w, p.h);
    for (let i = 0; i < 40; i++) { const x = x0 + ((i * 53) % p.w), y = y0 + ((i * 37) % p.h); ellipse(g, x, y, 12, 3, 'rgba(230,200,90,.7)', i); }
    const post = (x, y) => { rrect(g, x - 7, y - 40, 14, 48, 3, lg(g, x - 7, 0, x + 7, 0, ['#8a5a2a', '#c8904a', '#7a4a1a'])); };
    const rail = (xa, ya, xb, yb) => { for (const dy of [-28, -10]) { g.strokeStyle = '#a8703a'; g.lineWidth = 8; g.beginPath(); g.moveTo(xa, ya + dy); g.lineTo(xb, yb + dy); g.stroke(); } };
    rail(x0, y0, x0 + p.w, y0); rail(x0 + p.w, y0, x0 + p.w, y0 + p.h); rail(x0, y0 + p.h, x0 + p.w, y0 + p.h); rail(x0, y0, x0, gt.y0); rail(x0, gt.y1, x0, y0 + p.h);
    for (const [x, y] of [[x0, y0], [x0 + p.w, y0], [x0, y0 + p.h], [x0 + p.w, y0 + p.h], [x0, gt.y0], [x0, gt.y1], [x0 + p.w / 2, y0], [x0 + p.w / 2, y0 + p.h], [x0 + p.w, p.y]]) post(x, y);
    const open = .5 + .5 * Math.sin(t * 3); g.strokeStyle = `rgba(255,226,90,${.5 + .4 * open})`; g.lineWidth = 6; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(x0, gt.y0); g.lineTo(x0, gt.y1); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 3; i++) { const ax = x0 - 70 - i * 34 + ((t * 40) % 34); g.fillStyle = `rgba(255,226,90,${.6 - i * .15})`; g.beginPath(); g.moveTo(ax + 20, p.y); g.lineTo(ax, p.y - 14); g.lineTo(ax, p.y + 14); g.fill(); }
    for (const s of this.flock.slice().sort((a, b) => a.y - b.y)) lamb(g, s, t);
    if (this.mark && this.time - this.mark.t < .6) { const k = (this.time - this.mark.t) / .6; g.strokeStyle = `rgba(255,255,255,${.7 * (1 - k)})`; g.lineWidth = 4; g.beginPath(); g.arc(this.mark.x, this.mark.y, 30 + k * 120, 0, TAU); g.stroke(); }
    if (this.status === 'running' || this.status === 'countdown') { const inn = this.flock.filter(s => s.in).length; rrect(g, 440, 16, 400, 50, 25, 'rgba(255,255,255,.94)', '#7ac84a', 4); text(g, `AĞILDA: ${inn} / ${this.flock.length}  ·  SÜRÜ ${Math.min(this.herds + 1, this.goal)}/${this.goal}`, 640, 41, 20, '#2a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { lamb(g, { x: x - s * .08, y: y + s * .05, vx: 0, vy: 0, sz: s / 140, c: '#fbfbf6', ph: 0 }, t); g.strokeStyle = '#a8703a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + s * .25, y - s * .3); g.lineTo(x + s * .25, y + s * .3); g.stroke(); }
}
register(Sheep);
