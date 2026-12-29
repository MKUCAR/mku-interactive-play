// Kaleci — bu sefer kaleci sensin! Kale zeminin alt kenarında, sen kalenin önündesin. Sahadan toplar kaleye doğru
// yuvarlanır; topun geldiği yere kayarak (kamera ile sağa sola adım atarak; dokunmada basılan yere) eldivenlerinle
// kurtar. Topun gideceği yer önceden sarı bir izle gösterilir. Minik: yavaş, tek tek toplar, iz geniş. Çocuk: daha
// hızlı. Yetişkin: falso yapan toplar ve arada iki top birden.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const GY = 610, GX0 = 190, GX1 = 1090;

function ball(g, x, y, r, rot) {
  g.save(); g.translate(x, y); g.rotate(rot); circle(g, 0, 0, r, rg(g, -r * .3, -r * .35, 2, 0, 0, r, ['#ffffff', '#f0f0f0', '#b8b8c0']));
  g.fillStyle = '#2a2a32'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; g.lineTo(Math.cos(a) * r * .36, Math.sin(a) * r * .36); } g.fill();
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * TAU / 5; g.beginPath(); for (let i = 0; i < 5; i++) { const b = a + Math.PI + i * TAU / 5; g.lineTo(Math.cos(a) * r * .86 + Math.cos(b) * r * .2, Math.sin(a) * r * .86 + Math.sin(b) * r * .2); } g.fill(); }
  g.restore();
}

export class Keeper extends Game {
  static meta = {
    id: 'keeper', title: 'Kaleci', tagline: 'Kaleci sensin! Topun geldiği yere kay, kurtar!', category: 'Spor',
    color: '#3ab84a', music: 'drive', bpm: 124,
    tutorial: [
      { text: 'Kaleyi koru', say: 'Kaleci sensin! Toplar kaleye geliyor.' },
      { text: 'Kay ve kurtar', say: 'Sarı izin bittiği yere kay, eldivenlerinle topu tut!' },
    ],
  };
  setup() {
    this.goal = { toddler: 8, child: 12, adult: 15 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.saves = 0; this.goals = 0; this.balls = []; this.kx = 640; this.tx = 640; this.diveT = -9; this.netT = -9; this.lastIn = 0;
    this.waitK = true; this.later(1, () => { this.waitK = false; this.kick(); });
  }
  get progress() { return this.saves / this.goal; }
  get spots() { const b = this.balls.filter(b => !b.done).sort((a, c) => c.y - a.y)[0]; return b ? [{ x: b.tx, y: GY }] : []; }
  endSub() { return `${this.saves} kurtarış, ${this.goals} gol`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  kick() {
    if (this.ending) return;
    const P = this.profile, two = P === 'adult' && this.saves >= 4 && this.random() < .3;
    for (let i = 0; i < (two ? 2 : 1); i++) {
      const x0 = 300 + this.random() * 680, tx = GX0 + 70 + this.random() * (GX1 - GX0 - 140), T = ({ toddler: 3.2, child: 2.3, adult: 1.8 }[P]) - Math.min(.5, this.saves * .02) + i * .5, curve = P === 'adult' ? (this.random() - .5) * 260 : 0;
      this.balls.push({ x0, y0: 90, tx, T, t: 0, curve, x: x0, y: 90, rot: 0, done: false, born: this.time + i * .5 });
    }
    audio.sfx.hit();
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.status !== 'running') return;
    const ft = this.feet() || []; if (ft.length) { this.tx = ft.reduce((s, f) => s + f.x, 0) / ft.length; this.lastIn = this.time; }
    const d = clamp(this.tx, GX0 + 40, GX1 - 40) - this.kx; this.kx += Math.sign(d) * Math.min(Math.abs(d), 1400 * dt);
    for (const b of this.balls) {
      if (b.done || this.time < b.born) continue; b.t += dt / b.T; const k = clamp(b.t, 0, 1);
      b.x = b.x0 + (b.tx - b.x0) * k + Math.sin(k * Math.PI) * b.curve; b.y = b.y0 + (GY - b.y0) * k; b.rot += dt * 8; b.r = 16 + k * 18;
      if (k >= 1) { b.done = true; b.doneT = this.time;
        if (Math.abs(b.x - this.kx) < ({ toddler: 120, child: 100, adult: 90 }[this.profile])) { b.saved = true; this.saves++; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); this.diveT = this.time; this.diveDir = Math.sign(b.x - this.kx) || 1; audio.sfx.good(); this.fx.burst(b.x, GY - 30, { n: 16, colors: ['#ffffff', '#ffe27a', '#3ab84a'], speed: 200, life: .5, size: 5 });
          if (this.time - this.talkT > 1.2) { this.talkT = this.time; audio.say(this.combo >= 4 ? `${this.combo} kurtarış üst üste! Duvar gibisin!` : ['Kurtardın!', 'Süper kaleci!', 'Harika uçuş!'][this.saves % 3], true); }
          const st = Math.min(3, 1 + Math.floor(this.saves / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Şutlar hızlanıyor!', 1.2); } }
        else { this.goals++; this.combo = 0; this.misses++; this.netT = this.time; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(['Gol oldu! Sarı ize kay!', 'Ah, kaçtı! Bir dahakine!'][this.goals % 2], true); } }
      }
    }
    this.balls = this.balls.filter(b => !b.done || this.time - b.doneT < 1);
    if (!this.ending && this.balls.every(b => b.done)) { if (this.saves >= this.goal) this.end(); else if (!this.waitK) { this.waitK = true; this.later(.9, () => { this.waitK = false; this.kick(); }); } }
  }
  touch(ev) { if (this.status !== 'running') return false; if (ev.kind === 'down' || ev.kind === 'move') { this.tx = ev.x; this.lastIn = this.time; } return true; }
  end() { this.ending = true; this.later(.4, () => { audio.sfx.cheer(); this.fx.confetti(640, 300, ['#3ab84a', '#ffffff', '#ffe27a'], 90); audio.say('Maç bitti! Kaleyi harika korudun!', true); }); this.later(3.6, () => this.finish(true, 'SÜPER KALECİ!')); }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#4ab84a' : '#5ac85a'; g.fillRect(0, i * 80, W, 80); }
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; g.strokeRect(GX0 - 80, GY - 200, GX1 - GX0 + 160, 200); g.strokeRect(GX0 + 120, GY - 90, GX1 - GX0 - 240, 90); circle(g, 640, GY - 140, 6, '#ffffff'); g.beginPath(); g.arc(640, GY - 200, 90, Math.PI + .5, TAU - .5); g.stroke();
    g.beginPath(); g.arc(640, -40, 130, .2, Math.PI - .2); g.stroke();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // kale (arkası)
    const shake = this.time - this.netT < .5 ? Math.sin((this.time - this.netT) * 40) * 5 : 0;
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(GX0, GY + 10, GX1 - GX0, 100);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; for (let x = GX0; x <= GX1; x += 30) { g.beginPath(); g.moveTo(x, GY + 10); g.lineTo(x + shake, GY + 110); g.stroke(); } for (let y = GY + 10; y <= GY + 110; y += 25) { g.beginPath(); g.moveTo(GX0, y); g.lineTo(GX1, y + shake * .3); g.stroke(); }
    rrect(g, GX0 - 12, GY, 24, 110, 6, '#ffffff'); rrect(g, GX1 - 12, GY, 24, 110, 6, '#ffffff'); rrect(g, GX0 - 12, GY - 4, GX1 - GX0 + 24, 18, 8, '#ffffff');
    // iz
    for (const b of this.balls) if (!b.done && this.time >= b.born) { const hl = this.profile === 'toddler' ? 1 : .7; g.strokeStyle = `rgba(255,226,90,${.5 * hl})`; g.lineWidth = this.profile === 'toddler' ? 18 : 10; g.setLineDash([16, 14]); g.beginPath(); for (let k = clamp(b.t, 0, 1); k <= 1.001; k += .05) { const x = b.x0 + (b.tx - b.x0) * k + Math.sin(k * Math.PI) * b.curve, y = b.y0 + (GY - b.y0) * k; k === clamp(b.t, 0, 1) ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); g.setLineDash([]); ellipse(g, b.tx, GY, 60, 18, 'rgba(255,226,90,.45)'); }
    for (const b of this.balls) if (this.time >= b.born && !(b.done && b.saved)) { softShadow(g, b.x + 6, b.y + b.r * .8, b.r, b.r * .3, .3, 0, 0); ball(g, b.x, b.y, b.r || 16, b.rot); }
    // kaleci eldivenleri
    const dv = clamp(1 - (this.time - this.diveT) / .4, 0, 1), kx = this.kx + (this.diveDir || 0) * dv * 30;
    softShadow(g, kx, GY + 30, 110, 14, .3, 0, 0);
    rrect(g, kx - 100, GY - 18, 200, 20, 10, 'rgba(255,255,255,.35)');
    for (const s of [-1, 1]) { g.save(); g.translate(kx + s * 70, GY - 26 - dv * 20); g.rotate(s * (.2 + dv * .4)); rrect(g, -28, -34, 56, 64, 20, lg(g, 0, -34, 0, 30, ['#ff9a3a', '#ff6a1a']), '#a84a0a', 3); rrect(g, -22, 18, 44, 22, 6, '#2a2a32'); for (let f = 0; f < 3; f++) rrect(g, -20 + f * 14, -52, 12, 26, 6, '#ff8a2a', '#a84a0a', 2); g.restore(); }
    for (const b of this.balls) if (b.done && b.saved) { const k = (this.time - b.doneT); ball(g, b.x + (this.diveDir || 1) * k * 200, GY - 40 - k * 260 + k * k * 300, 30, b.rot + k * 10); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#3ab84a', 3); text(g, `KURTARIŞ: ${this.saves} / ${this.goal}`, 640, 35, 20, '#1a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { ball(g, x - s * .1, y - s * .1, s * .18, .3); rrect(g, x + s * .02, y, s * .3, s * .3, s * .1, '#ff7a1a', '#a84a0a', 2); }
}
register(Keeper);
