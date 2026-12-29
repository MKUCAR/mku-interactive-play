// Bovling — top, pistin başında sağa sola gidip geliyor. Top labutların tam önüne geldiğinde ATIŞ düğmesine bas:
// top yuvarlanır ve labutları devirir! Ne kadar ortadan atarsan o kadar çok labut düşer. Minik: top yavaş, 3 labut, her
// atış birkaç labut düşürür. Çocuk: 6 labut. Yetişkin: 10 labut, hızlı top, hedef puan.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const LX0 = 400, LX1 = 880, PY = 200, BY = 600, BTN = { x: 1110, y: 560, r: 90 };
const BCOL = ['#e8303a', '#2a6aff', '#a83ad8', '#20b878', '#ff8a1a'];

function pin(g, x, y, s, rot) {
  g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
  g.fillStyle = lg(g, -16, 0, 16, 0, ['#d8d8e0', '#ffffff', '#c8c8d0']); g.beginPath(); g.moveTo(0, -60); g.bezierCurveTo(14, -60, 12, -36, 8, -30); g.bezierCurveTo(22, -14, 20, 14, 12, 20); g.lineTo(-12, 20); g.bezierCurveTo(-20, 14, -22, -14, -8, -30); g.bezierCurveTo(-12, -36, -14, -60, 0, -60); g.fill();
  rrect(g, -9, -36, 18, 5, 2, '#e83a3a'); rrect(g, -10, -29, 20, 5, 2, '#e83a3a');
  g.restore();
}
function ball(g, x, y, r, col, rot) {
  circle(g, x, y, r, rg(g, x - r * .35, y - r * .4, r * .1, x, y, r, [shade(col, .5), col, shade(col, -.45)]));
  g.save(); g.translate(x, y); g.rotate(rot); for (const [dx, dy] of [[-8, -10], [8, -10], [0, 6]]) circle(g, dx * r / 40, dy * r / 40, r * .12, 'rgba(0,0,0,.55)'); g.restore();
  ellipse(g, x - r * .35, y - r * .45, r * .3, r * .15, 'rgba(255,255,255,.5)', -.5);
}

export class Bowling extends Game {
  static meta = {
    id: 'bowling', title: 'Bovling', tagline: 'Top ortaya gelince at, bütün labutları devir!', category: 'Hareket',
    color: '#2a6aff', music: 'happy', bpm: 112,
    tutorial: [
      { text: 'Topu izle', say: 'Top sağa sola gidip geliyor. Ortaya gelmesini bekle!' },
      { text: 'At!', say: 'Top ortaya gelince büyük ATIŞ düğmesine bas, labutları devir!' },
    ],
  };
  setup() {
    this.goal = { toddler: 15, child: 30, adult: 60 }[this.profile]; this.np = { toddler: 3, child: 6, adult: 10 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.down = 0; this.roll = null; this.frame = 0; this.bx = 640; this.ph = 0; this.pins = []; this.ready = false;
    this.col = BCOL[0]; this.later(.4, () => this.rack(true));
  }
  get progress() { return this.down / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { return !this.roll && this.ready && Math.abs(this.bx - 640) < 30 ? [BTN] : []; }
  endSub() { return `${this.down} labut devrildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  rack(first) {
    if (this.ending) return;
    const rows = this.np === 3 ? [2, 1] : this.np === 6 ? [3, 2, 1] : [4, 3, 2, 1], pins = [];
    rows.forEach((n, r) => { for (let i = 0; i < n; i++) pins.push({ x: 640 + (i - (n - 1) / 2) * 62, y: PY + 40 - r * 0 + (rows.length - 1 - r) * -0 + r * 46, up: true, vx: 0, vy: 0, rot: 0, vr: 0 }); });
    pins.sort((a, b) => a.y - b.y); this.pins = pins; this.roll = null; this.ready = true; this.frame++; this.col = BCOL[this.frame % BCOL.length]; this.shotT = this.time;
    audio.say(first ? 'Top ortaya gelince ATIŞ düğmesine bas!' : 'Labutlar dizildi! Hazır ol!', true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (!this.roll) { const lvl = this.stage || 1, sp = { toddler: 1.1, child: 1.7, adult: 2.4 }[this.profile] * (1 + (lvl - 1) * .12); this.ph += dt * sp; this.bx = 640 + Math.sin(this.ph) * 210; }
    else {
      const r = this.roll; r.y -= dt * 620; r.rot += dt * 10; r.x += r.drift * dt;
      for (const p of this.pins) if (p.up && Math.hypot(p.x - r.x, p.y - r.y) < 52) { this.knock(p, (p.x - r.x) * 6 + (this.random() - .5) * 80, -260 - this.random() * 120); }
      if (r.y < PY - 120 && !r.done) { r.done = true; this.later(.9, () => this.score_()); }
    }
    for (const p of this.pins) if (!p.up) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; p.rot += p.vr * dt; p.vr *= .95;
      if (p.vx || p.vy) for (const o of this.pins) if (o.up && Math.hypot(o.x - p.x, o.y - p.y) < 44 && Math.hypot(p.vx, p.vy) > 90) this.knock(o, p.vx * .7 + (o.x - p.x) * 3, p.vy * .7); }
    if (this.duration && this.time >= this.duration) this.finish(this.down >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  knock(p, vx, vy) { p.up = false; p.vx = vx; p.vy = vy; p.vr = (this.random() - .5) * 14 + Math.sign(vx) * 6; audio.sfx.hit(); }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.roll || !this.ready || this.time - this.shotT < .6) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1; if (Math.hypot(ev.x - BTN.x, ev.y - BTN.y) > BTN.r * tol) return true;
    let x = this.bx; if (this.profile === 'toddler') x = 640 + (x - 640) * .35; // Minik'te top ortaya doğru kayar
    this.roll = { x, y: BY, rot: 0, drift: (640 - x) * (this.profile === 'toddler' ? .5 : .15) }; this.ready = false; audio.sfx.rumble ? audio.sfx.rumble() : audio.sfx.whoosh();
    return true;
  }
  score_() {
    const n = this.pins.filter(p => !p.up).length; this.down += n; this.hits += n ? 1 : 0; this.score += n * 10 + (n === this.np ? 50 : 0);
    if (n === this.np) { this.combo++; audio.sfx.cheer(); this.fx.confetti(640, PY, ['#ffd02a', '#ffffff', this.col], 70); this.showBanner('STRIKE!', 'Hepsi devrildi!'); audio.say(['Hepsi devrildi! Süper atış!', 'Strike! Harikasın!'][this.frame % 2], true); }
    else if (n > 0) { this.combo = 0; audio.sfx.good(); audio.say(n === 1 ? 'Bir labut devrildi!' : `${n} labut devrildi!`, true); }
    else { this.combo = 0; this.misses++; audio.sfx.soft(); audio.say('Kaçtı! Top ortaya gelince at.', true); }
    if (this.down >= this.goal) { this.ending = true; this.later(1.8, () => { audio.sfx.cheer(); audio.say('Bovling şampiyonu sensin!', true); }); this.later(4.4, () => this.finish(true, 'BOVLİNG ŞAMPİYONU!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.down / (this.goal / 3))); if (st !== this.stage) { this.stage = st; }
    this.later(1.6, () => this.rack(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#2a1a4a', '#1a1030']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${[255, 120, 255][i % 3]},${[80, 200, 200][i % 3]},255,.12)`; g.beginPath(); g.arc(80 + i * 160, 60, 40, 0, TAU); g.fill(); }
    // pist (perspektifli)
    g.fillStyle = lg(g, LX0, 0, LX1, 0, ['#b88a4a', '#e8c088', '#d8a868', '#e8c088', '#b88a4a']); g.beginPath(); g.moveTo(LX0 + 60, 90); g.lineTo(LX1 - 60, 90); g.lineTo(LX1 + 40, H); g.lineTo(LX0 - 40, H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,80,30,.25)'; g.lineWidth = 2; for (let i = 1; i < 12; i++) { const k = i / 12; g.beginPath(); g.moveTo(LX0 + 60 + (LX1 - LX0 - 120) * k, 90); g.lineTo(LX0 - 40 + (LX1 - LX0 + 80) * k, H); g.stroke(); }
    for (const [x0, x1] of [[LX0 + 60, LX0 - 40], [LX1 - 60, LX1 + 40]]) { g.strokeStyle = '#3a2a4a'; g.lineWidth = 30; g.beginPath(); g.moveTo(x0 + (x0 < 640 ? -16 : 16), 90); g.lineTo(x1 + (x1 < 640 ? -16 : 16), H); g.stroke(); }
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(90,50,20,.5)'; const x = 640 + (i - 2) * 40; g.beginPath(); g.moveTo(x, 430); g.lineTo(x - 10, 450); g.lineTo(x + 10, 450); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(600, 90); g.lineTo(680, 90); g.lineTo(720, H); g.lineTo(560, H); g.fill();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const pins = (this.pins || []).slice().sort((a, b) => a.y - b.y);
    for (const p of pins) { softShadow(g, p.x, p.y + 20, 18, 6, .3, 0, 0); pin(g, p.x, p.y, 1, p.up ? 0 : p.rot); }
    if (this.roll) { const r = this.roll, s = .6 + .4 * clamp((r.y - PY) / (BY - PY), 0, 1); softShadow(g, r.x, r.y + 30 * s, 34 * s, 8, .35, 0, 0); ball(g, r.x, r.y, 38 * s, this.col, r.rot); }
    else if (this.ready) {
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.setLineDash([10, 10]); g.beginPath(); g.moveTo(this.bx, BY - 50); g.lineTo(this.bx + (640 - this.bx) * .2, PY + 60); g.stroke(); g.setLineDash([]);
      const good = Math.abs(this.bx - 640) < 40; if (good) glow(g, this.bx, BY, 90, '#7aff8a', .5);
      softShadow(g, this.bx, BY + 30, 34, 8, .35, 0, 0); ball(g, this.bx, BY, 38, this.col, 0);
      rrect(g, 540, BY + 50, 200, 12, 6, 'rgba(255,255,255,.2)'); rrect(g, 610, BY + 50, 60, 12, 6, 'rgba(120,255,140,.6)');
    }
    // atış düğmesi
    const on = !this.roll && this.ready, pulse = on ? .5 + .5 * Math.sin(t * 6) : 0;
    if (on) glow(g, BTN.x, BTN.y, BTN.r * 1.6, '#ff6a3a', .4 + .3 * pulse);
    circle(g, BTN.x, BTN.y + 8, BTN.r, '#6a1a0a'); circle(g, BTN.x, BTN.y, BTN.r, rg(g, BTN.x - 24, BTN.y - 28, 4, BTN.x, BTN.y, BTN.r, on ? ['#ffd0a0', '#ff6a3a', '#c83a1a'] : ['#c8c0c0', '#8a8080', '#5a5050']));
    text(g, 'ATIŞ!', BTN.x, BTN.y, 32, '#ffffff', { stroke: 'rgba(80,20,0,.6)', shadowBlur: 0 });
    rrect(g, 60, 120, 230, 130, 20, 'rgba(255,255,255,.1)', 'rgba(255,255,255,.3)', 2); text(g, 'DEVRİLEN', 175, 150, 20, '#ffd8ff', { stroke: null, shadowBlur: 0 }); text(g, `${this.down}`, 175, 205, 52, '#ffffff', { stroke: null, shadowBlur: 0 });
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 52, 26, 'rgba(255,255,255,.94)', '#2a6aff', 4); text(g, `LABUT: ${this.down} / ${this.goal}  ·  ATIŞ ${this.frame}`, 640, 46, 21, '#1a1a5a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { for (const [dx, dy] of [[-.14, -.1], [0, -.14], [.14, -.1]]) pin(g, x + dx * s, y + dy * s, s / 260); ball(g, x - s * .05, y + s * .25, s * .16, '#2a6aff', 0); }
}
register(Bowling);
