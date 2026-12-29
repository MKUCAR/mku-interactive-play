// Derin Deniz (deneyim) — karanlık derin deniz. Yürünen yerde ışıldayan plankton izi parlar, basılan yerden kabarcık
// sütunu yükselir. Işıldayan denizanaları ayağa doğru süzülür, fener balığı ışığını takip eder. Kapalı istiridyeler
// vardır: basınca açılır ve inci parlar. İnciler toplanınca (Minik 4, Çocuk 6, Yetişkin 8) dev balina selam vererek geçer
// ve deneyim biter. Kazanma/kaybetme yok.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const JC = ['#ff7ad8', '#7ad8ff', '#b07aff', '#7affc8'];

function jelly(g, j, t) {
  const p = Math.sin(t * 2.4 + j.ph), r = j.r * (1 + p * .08);
  glow(g, j.x, j.y, r * 2.4, j.c, .35);
  g.strokeStyle = j.c; g.globalAlpha = .7; g.lineWidth = 2;
  for (let i = 0; i < 6; i++) { const x0 = j.x - r * .7 + i * r * .28; g.beginPath(); g.moveTo(x0, j.y); for (let k = 1; k <= 6; k++) g.lineTo(x0 + Math.sin(t * 3 + k * .8 + i + j.ph) * 6, j.y + k * r * .35); g.stroke(); }
  g.globalAlpha = 1;
  g.fillStyle = rg(g, j.x - r * .3, j.y - r * .5, 2, j.x, j.y, r * 1.1, ['rgba(255,255,255,.9)', j.c + 'cc', j.c + '33']); g.beginPath(); g.ellipse(j.x, j.y, r * (1 - p * .06), r * .75, 0, Math.PI, 0); g.quadraticCurveTo(j.x, j.y + r * .3, j.x - r * (1 - p * .06), j.y); g.fill();
}
function angler(g, a, t) {
  g.save(); g.translate(a.x, a.y); g.scale(a.dir, 1);
  const lx = 64, ly = -54; g.strokeStyle = '#4a5a6a'; g.lineWidth = 3; g.beginPath(); g.moveTo(18, -26); g.quadraticCurveTo(50, -70, lx, ly); g.stroke(); glow(g, lx, ly, 46, '#eaff8a', .8); circle(g, lx, ly, 7, '#ffffc8');
  g.fillStyle = rg(g, 0, -10, 4, 0, 0, 50, ['#4a5a7a', '#2a3a5a', '#1a2238']); g.beginPath(); g.ellipse(0, 0, 46, 34, 0, 0, TAU); g.fill();
  g.fillStyle = '#1a2238'; g.beginPath(); g.moveTo(-40, 0); g.lineTo(-70, -22 + Math.sin(t * 6) * 6); g.lineTo(-70, 22 + Math.sin(t * 6) * 6); g.fill();
  g.fillStyle = '#0a0a14'; g.beginPath(); g.moveTo(46, 4); g.lineTo(20, 2); g.lineTo(44, 22); g.fill(); g.fillStyle = '#f4f4f4'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(24 + i * 6, 3); g.lineTo(27 + i * 6, 10); g.lineTo(30 + i * 6, 3); g.fill(); }
  circle(g, 22, -12, 8, '#e8f0ff'); circle(g, 24, -12, 4, '#0a0a14');
  g.restore();
}
function clam(g, c, t) {
  const o = c.open; g.save(); g.translate(c.x, c.y);
  ellipse(g, 0, 14, 50, 10, 'rgba(0,0,0,.35)');
  g.fillStyle = lg(g, 0, -10, 0, 20, ['#8a7aa8', '#5a4a7a']); g.beginPath(); g.ellipse(0, 4, 46, 18, 0, 0, Math.PI); g.fill();
  if (o > .05) { circle(g, 0, 0, 13, rg(g, -4, -4, 1, 0, 0, 13, ['#ffffff', '#f0e8ff', '#c8b8e8'])); glow(g, 0, 0, 60 * o, '#ffffff', .5 * o); }
  g.save(); g.translate(0, 4); g.rotate(-o * .9); g.fillStyle = lg(g, 0, -30, 0, 0, ['#b8a8d8', '#7a6aa8']); g.beginPath(); g.ellipse(0, 0, 46, 24, 0, Math.PI, 0); g.fill(); g.strokeStyle = 'rgba(60,40,90,.5)'; g.lineWidth = 2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(i * 13, -22 + Math.abs(i) * 2); g.stroke(); } g.restore();
  if (!c.done && o < .05) glow(g, 0, -6, 46, '#c8b8ff', .25 + .2 * Math.sin(t * 4 + c.x));
  g.restore();
}

export class Deepsea extends Game {
  static meta = {
    id: 'deepsea', title: 'Derin Deniz', tagline: 'Karanlık denizde ışık izi bırak, istiridyeleri aç, incileri topla!', category: 'Deneyim',
    color: '#1a3aa8', music: 'space', bpm: 66,
    tutorial: [
      { text: 'Işık bırak', say: 'Derin denizdeyiz! Yürüdüğün yerde deniz ışıldar, bastığın yerden kabarcıklar çıkar.' },
      { text: 'İstiridye aç', say: 'Kumdaki istiridyelere bas, açılsınlar ve incileri parlasın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 6, adult: 8 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.pearls = 0; this.plank = []; this.bub = []; this.whale = -1;
    this.jellies = Array.from({ length: 6 }, (_, i) => ({ x: 120 + this.random() * 1040, y: 100 + this.random() * 380, r: 26 + this.random() * 16, c: JC[i % JC.length], ph: this.random() * 6, vx: 0, vy: 0 }));
    this.fish = { x: 300, y: 300, dir: 1, tx: 600, ty: 300 };
    this.clams = []; this.newClam(); this.newClam();
  }
  get progress() { return this.pearls / this.goal; }
  get spots() { const c = this.clams.filter(c => !c.done); return c.length ? c : [{ x: 640, y: 360 }]; }
  endSub() { return `${this.pearls} inci toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newClam() { if (this.ending || this.clams.filter(c => !c.done).length >= 2) return; let x, tr = 0; do { x = 140 + this.random() * 1000; tr++; } while (tr < 30 && this.clams.some(c => Math.abs(c.x - x) < 180)); this.clams.push({ x, y: 600 + this.random() * 60, open: 0, done: false, born: this.time }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const feet = (this.feet() || []).concat(this.lastFoot && this.time - this.lastFoot.t < 3 ? [this.lastFoot] : []);
    for (const f of this.feet() || []) this.trail(f.x, f.y);
    for (const p of this.plank) p.t += dt; this.plank = this.plank.filter(p => p.t < 2.5);
    for (const b of this.bub) { b.y -= b.v * dt; b.x += Math.sin(this.time * 4 + b.ph) * 20 * dt; } this.bub = this.bub.filter(b => b.y > -20);
    for (const j of this.jellies) { const f = feet[0]; if (f) { const dx = f.x - j.x, dy = f.y - 80 - j.y, d = Math.hypot(dx, dy); if (d > 90) { j.vx += dx / d * 14 * dt; j.vy += dy / d * 14 * dt; } } j.vy += Math.sin(this.time * 2.4 + j.ph) * 10 * dt; j.vx *= .99; j.vy *= .99; j.x = clamp(j.x + j.vx * dt, 40, W - 40); j.y = clamp(j.y + j.vy * dt, 60, 520); }
    const fs = this.fish, tgt = feet[0] || { x: 640 + Math.sin(this.time * .3) * 400, y: 300 + Math.cos(this.time * .4) * 120 }; fs.tx = tgt.x - fs.dir * 90; fs.ty = clamp(tgt.y - 40, 80, 540); const dx = fs.tx - fs.x; fs.x += clamp(dx, -90 * dt, 90 * dt); fs.y += clamp(fs.ty - fs.y, -60 * dt, 60 * dt); if (Math.abs(dx) > 40) fs.dir = dx > 0 ? 1 : -1;
    for (const c of this.clams) if (c.openT) c.open = clamp((this.time - c.openT) / .5, 0, 1) * (c.done && this.time - c.openT > 3 ? clamp(1 - (this.time - c.openT - 3), 0, 1) : 1);
    this.clams = this.clams.filter(c => !(c.done && this.time - c.openT > 4.2));
  }
  trail(x, y) { if (this.random() < .6) this.plank.push({ x: x + (this.random() - .5) * 40, y: y + (this.random() - .5) * 40, t: 0, c: JC[Math.floor(this.random() * 4)] }); if (this.plank.length > 500) this.plank.shift(); }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { for (let i = 0; i < 3; i++) this.trail(ev.x, ev.y); this.lastFoot = { x: ev.x, y: ev.y, t: this.time }; return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.lastFoot = { x: ev.x, y: ev.y, t: this.time }; this.hits++; this.score += 2;
    for (let i = 0; i < 10; i++) this.bub.push({ x: ev.x + (this.random() - .5) * 30, y: ev.y - i * 14, v: 120 + this.random() * 120, r: 3 + this.random() * 8, ph: this.random() * 6 });
    for (let i = 0; i < 10; i++) this.trail(ev.x, ev.y);
    const tol = ev.source === 'camera' ? 1.3 : 1, c = this.clams.find(c => !c.done && Math.hypot(ev.x - c.x, ev.y - c.y) < 75 * tol);
    if (c) { c.done = true; c.openT = this.time; this.pearls++; this.score += 20; audio.sfx.coin(1.1); audio.sfx.good(); this.fx.burst(c.x, c.y - 10, { n: 20, colors: ['#ffffff', '#e8e0ff', '#b8e8ff'], speed: 160, life: .8, size: 5 });
      if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say(['İstiridye açıldı! Parlak bir inci!', 'Bir inci daha!', 'Ne güzel parlıyor!'][this.pearls % 3], true); }
      if (this.pearls >= this.goal) { this.ending = true; this.later(1, () => { this.whale = this.time; audio.sfx.rumble(2.5); audio.say('Bak! Dev balina selam vermeye geldi!', true); }); this.later(6.5, () => this.finish(true, 'DENİZ KAŞİFİ!')); }
      else this.later(1.5, () => this.newClam());
    } else audio.sfx.drip();
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#0a2a5a', '#06183a', '#020a1a']); g.fillRect(0, 0, W, H);
    let sd = 61; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(120,180,255,.05)'; g.beginPath(); const x = r() * W; g.moveTo(x - 30, 0); g.lineTo(x + 30, 0); g.lineTo(x + 160, H); g.lineTo(x + 20, H); g.fill(); }
    g.fillStyle = lg(g, 0, 560, 0, H, ['#1a2238', '#0a1020']); g.beginPath(); g.moveTo(0, 600); for (let x = 0; x <= W; x += 40) g.lineTo(x, 590 + Math.sin(x * .01) * 16 + r() * 6); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (let i = 0; i < 7; i++) { const x = r() * W, h = 60 + r() * 90; g.strokeStyle = 'rgba(40,120,90,.6)'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 640); g.quadraticCurveTo(x + 20, 640 - h / 2, x - 6, 640 - h); g.stroke(); }
    for (let i = 0; i < 120; i++) circle(g, r() * W, r() * 560, r() * 1.2 + .3, `rgba(180,220,255,${.1 + r() * .2})`);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (this.whale >= 0) { const k = (this.time - this.whale) / 5.5, x = -400 + k * 2100, y = 250 + Math.sin(k * 6) * 20; g.save(); g.globalAlpha = .9; g.translate(x, y); g.fillStyle = lg(g, 0, -80, 0, 80, ['#3a5a8a', '#2a4068', '#8aa0c0']); g.beginPath(); g.ellipse(0, 0, 260, 90, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-240, 0); g.lineTo(-360, -70 + Math.sin(t * 3) * 20); g.lineTo(-330, 0); g.lineTo(-360, 70 + Math.sin(t * 3) * 20); g.fill(); g.strokeStyle = 'rgba(220,230,255,.5)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(60 + i * 20, 40); g.lineTo(40 + i * 20, 84); g.stroke(); } circle(g, 160, -16, 9, '#0a0a14'); circle(g, 162, -18, 3, '#ffffff'); g.restore(); }
    for (const c of this.clams) clam(g, c, t);
    for (const p of this.plank) { const a = clamp(1 - p.t / 2.5, 0, 1); glow(g, p.x, p.y, 14, p.c, .5 * a); circle(g, p.x, p.y, 2, `rgba(255,255,255,${a})`); }
    for (const b of this.bub) { g.strokeStyle = 'rgba(200,230,255,.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke(); circle(g, b.x - b.r * .3, b.y - b.r * .3, b.r * .25, 'rgba(255,255,255,.7)'); }
    angler(g, this.fish, t);
    for (const j of this.jellies) jelly(g, j, t);
    vignette(g, .5, 380);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 490, 16, 300, 44, 22, 'rgba(10,20,50,.7)', '#7ad8ff', 2); text(g, `İNCİ: ${this.pearls} / ${this.goal}`, 640, 38, 19, '#e8f4ff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, rg(g, x, y, 4, x, y, s * .42, ['#1a3a7a', '#020a1a'])); jelly(g, { x: x - s * .08, y: y - s * .1, r: s * .16, c: '#ff7ad8', ph: 0 }, t); clam(g, { x: x + s * .14, y: y + s * .24, open: .7, done: true }, t); }
}
register(Deepsea);
