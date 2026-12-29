// Çiçek Sulama — bahçedeki çiçekler susamış, boyunları bükük. Solgun çiçeğin üstüne bas: kova su döker,
// çiçek dikleşir ve rengârenk açar. Bütün çiçekler açınca kelebekler gelir. Minik: tek basış.
// Çocuk: 2 basış. Yetişkin: 2 basış ve açan çiçekler zamanla yeniden susar, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const PET = ['#ff5a8a', '#ffd02a', '#a85aff', '#ff8a2a', '#5ab8ff', '#ff4a4a'];

function flower(g, x, y, s, t, k, col, ph) {
  // k: 0 solgun → 1 açmış
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(g, 4, 6, 40, 10, .35, 0, 0);
  const bend = (1 - k) * 1.1, sw = Math.sin(t * 1.6 + ph) * .05 * k;
  const stem = k > .5 ? '#3aa83a' : `rgb(${120 + (1 - k) * 60 | 0},${140 - (1 - k) * 20 | 0},60)`;
  g.strokeStyle = stem; g.lineWidth = 7; g.lineCap = 'round';
  const hx = Math.sin(bend + sw) * 70, hy = -Math.cos(bend + sw) * 110;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(hx * .2, hy * .6, hx, hy); g.stroke();
  for (const d of [-1, 1]) { g.fillStyle = stem; g.beginPath(); g.ellipse(d * 14 + hx * .15, -40, 18, 7, d * (.6 + bend * .5), 0, TAU); g.fill(); }
  g.save(); g.translate(hx, hy); g.rotate(bend * 1.2 + sw);
  const pc = k > .5 ? col : shade(col, -.45 * (1 - k) - .1), r = 16 + 14 * k;
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.fillStyle = rg(g, Math.cos(a) * r * .4, Math.sin(a) * r * .4, 1, Math.cos(a) * r, Math.sin(a) * r, r, [shade(pc, .35), pc]); g.beginPath(); g.ellipse(Math.cos(a) * r * .75, Math.sin(a) * r * .75, r * .55, r * .3 * (.5 + .5 * k), a, 0, TAU); g.fill(); }
  circle(g, 0, 0, r * .42, rg(g, -3, -3, 1, 0, 0, r * .42, ['#fff4a0', '#e8a020']));
  if (k > .9) { circle(g, -4, -3, 2, '#3a2a0a'); circle(g, 4, -3, 2, '#3a2a0a'); g.strokeStyle = '#3a2a0a'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 1, 4, .3, Math.PI - .3); g.stroke(); }
  g.restore();
  g.restore();
}

export class Watering extends Game {
  static meta = {
    id: 'watering', title: 'Çiçek Sulama', tagline: 'Susamış çiçekleri sula, bahçe rengârenk açsın!', category: 'Refleks',
    color: '#5ab8ff', music: 'calm', bpm: 92,
    tutorial: [
      { text: 'Solgun çiçeğe bas', say: 'Çiçekler susamış! Boynu bükük çiçeğin üstüne bas, sulayalım.' },
      { text: 'Bütün bahçe açsın', say: 'Bütün çiçekler açınca kelebekler gelecek!' },
    ],
  };
  setup() {
    this.hp0 = this.profile === 'toddler' ? 1 : 2;
    this.goal = { toddler: 8, child: 14, adult: 20 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.pours = []; this.drops = []; this.flies = [];
    const n = { toddler: 6, child: 8, adult: 10 }[this.profile], cols = n / 2;
    this.fl = []; for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols; this.fl.push({ x: 180 + (c + .5) * 920 / cols + (r ? 40 : -40), y: 380 + r * 230, need: this.hp0, k: 0, col: PET[i % PET.length], ph: i, bloomT: -9 }); }
    this.dryT = this.time + 6;
    this.later(.4, () => audio.say('Çiçekler susamış! Boynu bükük çiçeklere bas!', true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get flowers() { return this.fl.filter(f => f.need > 0); }
  endSub() { return `${this.hits} çiçek açtı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.fl) { const tgt = f.need === 0 ? 1 : (this.hp0 - f.need) / this.hp0 * .5; f.k += (tgt - f.k) * Math.min(1, dt * 3); }
    for (const p of this.pours) p.t += dt; this.pours = this.pours.filter(p => p.t < 1);
    for (const d of this.drops) { d.vy += 800 * dt; d.y += d.vy * dt; d.x += d.vx * dt; d.t += dt; } this.drops = this.drops.filter(d => d.t < .8);
    for (const b of this.flies) { b.a += dt * b.v; b.x = b.cx + Math.cos(b.a) * 120; b.y = b.cy + Math.sin(b.a * 1.3) * 60; }
    if (this.profile === 'adult' && !this.ending && this.time > this.dryT) { this.dryT = this.time + 5; const open = this.fl.filter(f => f.need === 0 && this.time - f.bloomT > 4); if (open.length) { const f = open[Math.floor(this.random() * open.length)]; f.need = this.hp0; audio.sfx.soft(); } }
    if (!this.ending && this.time - this.talkT > 10 && this.fl.some(f => f.need > 0)) { this.talkT = this.time; audio.say('Susamış çiçekler var! Onları sula!', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, f = this.fl.find(f => Math.hypot(ev.x - f.x, ev.y - (f.y - 60)) < 85 * tol);
    if (!f) return true;
    this.pours.push({ x: f.x, y: f.y - 150, t: 0 }); audio.sfx.splash();
    for (let i = 0; i < 14; i++) this.drops.push({ x: f.x - 30 + this.random() * 40, y: f.y - 140, vx: (this.random() - .3) * 60, vy: 50 + this.random() * 100, t: 0 });
    if (f.need <= 0) { if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say('Bu çiçek zaten açtı. Susamış olanı bul!', true); } return true; }
    f.need--; this.score += 5;
    if (f.need > 0) { audio.sfx.drip?.(); return true; }
    f.bloomT = this.time; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.fx.burst(f.x, f.y - 110, { n: 18, colors: [f.col, '#ffffff', '#fff4a0'], speed: 220, life: .7, size: 6, gravity: 100 });
    if (this.hits >= this.goal) { this.ending = true; this.later(1, () => { audio.sfx.cheer(); audio.say('Bahçe çiçek açtı! Kelebekler geldi!', true); for (let i = 0; i < 6; i++) this.flies.push({ cx: 200 + i * 180, cy: 250, a: i, v: 1 + this.random(), x: 0, y: 0, c: PET[i] }); }); this.later(5, () => this.finish(true, 'BAHÇIVAN!')); return true; }
    if (this.fl.every(x => x.need === 0)) {
      this.flies.push({ cx: 640, cy: 230, a: 0, v: 1.3, x: 0, y: 0, c: PET[this.hits % 6] }); if (this.flies.length > 5) this.flies.shift();
      audio.say('Bütün çiçekler açtı! Bir kelebek geldi!', true); this.talkT = this.time;
      this.later(2.5, () => { for (const x of this.fl) x.need = this.hp0; audio.say('Güneş çiçekleri yine susattı! Sula!', true); this.stage = Math.min(3, (this.stage || 1) + 1); this.showBanner(`ETAP ${this.stage}`, 'Yine susadılar!'); });
    } else if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(['Açtı!', 'Ne güzel!', 'Aferin!'][this.hits % 3], true); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 200, ['#6ac0ff', '#cfeaff']); g.fillRect(0, 0, W, 200);
    glow(g, 1140, 70, 160, '#fff6c0', .8); circle(g, 1140, 70, 44, rg(g, 1130, 60, 4, 1140, 70, 44, ['#ffffff', '#ffe060', '#ffb81a']));
    g.drawImage(bake('grass', W, H - 170, { uA: [.25, .45, .14], uB: [.55, .74, .3], uSoil: [.3, .22, .12], uStripe: .05, uStripeW: 140, uDry: .25, uDensity: 1 }, null, 818), 0, 170, W, H - 170);
    for (let x = 0; x < W; x += 54) rrect(g, x + 10, 120, 16, 80, 5, lg(g, x + 10, 0, x + 26, 0, ['#f4ecd8', '#ffffff', '#e0d8c4']));
    rrect(g, 0, 140, W, 10, 3, '#f4ecd8'); rrect(g, 0, 176, W, 10, 3, '#f4ecd8');
    for (const yy of [380, 610]) { ellipse(g, 640, yy + 4, 560, 36, 'rgba(70,45,20,.85)'); ellipse(g, 640, yy, 540, 28, rg(g, 640, yy - 6, 20, 640, yy, 540, ['#8a5a30', '#5a3a1a'])); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const f of this.fl) {
      if (f.need > 0 && this.profile === 'toddler') glow(g, f.x, f.y - 70, 90, '#bfe8ff', .25 + .15 * Math.sin(t * 4 + f.ph));
      flower(g, f.x, f.y, 1.15, t, f.k, f.col, f.ph);
      if (f.need > 0 && f.k < .6) { circle(g, f.x + 46, f.y - 120, 16, 'rgba(255,255,255,.9)'); g.fillStyle = '#5ab8ff'; g.beginPath(); g.moveTo(f.x + 46, f.y - 132); g.quadraticCurveTo(f.x + 56, f.y - 116, f.x + 46, f.y - 112); g.quadraticCurveTo(f.x + 36, f.y - 116, f.x + 46, f.y - 132); g.fill(); }
    }
    for (const p of this.pours) {
      const a = p.t < .7 ? 1 : 1 - (p.t - .7) / .3, tilt = Math.min(1, p.t * 4) * .9;
      g.save(); g.globalAlpha = a; g.translate(p.x - 50, p.y - 20); g.rotate(tilt);
      rrect(g, -36, -30, 72, 60, 10, lg(g, -36, 0, 36, 0, ['#2a8ad8', '#5ab8ff', '#1a6ab8'])); g.fillStyle = '#2a8ad8'; g.beginPath(); g.moveTo(30, -10); g.lineTo(80, -40); g.lineTo(84, -32); g.lineTo(36, 6); g.fill(); g.strokeStyle = '#1a5aa8'; g.lineWidth = 5; g.beginPath(); g.arc(-30, 0, 22, Math.PI * .5, Math.PI * 1.5); g.stroke();
      g.restore();
    }
    for (const d of this.drops) { g.fillStyle = `rgba(120,200,255,${1 - d.t / .8})`; g.beginPath(); g.ellipse(d.x, d.y, 3, 6, 0, 0, TAU); g.fill(); }
    for (const b of this.flies) { const f = Math.abs(Math.sin(t * 12 + b.a)); g.save(); g.translate(b.x, b.y); for (const d of [-1, 1]) { g.save(); g.scale(d * (.3 + .7 * f), 1); ellipse(g, 14, -8, 16, 12, b.c); ellipse(g, 10, 10, 10, 8, shade(b.c, -.2)); g.restore(); } ellipse(g, 0, 0, 3, 12, '#2a2a2a'); g.restore(); }
    vignette(g, .2, 440);
    if (this.status === 'running' || this.status === 'countdown') { const n = this.fl.filter(f => f.need > 0).length; rrect(g, 470, 8, 340, 56, 28, 'rgba(255,255,255,.94)', '#5ab8ff', 4); text(g, n ? `SUSAMIŞ: ${n}` : 'HEPSİ AÇTI!', 640, 30, 24, '#1a4a7a', { stroke: null, shadowBlur: 0 }); text(g, `${this.hits} / ${this.goal}`, 640, 52, 18, '#3a8a2a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { flower(g, x - s * .15, y + s * .35, s / 200, t, 1, '#ff5a8a', 0); flower(g, x + s * .22, y + s * .35, s / 220, t, .1, '#ffd02a', 1); }
}
register(Watering);
