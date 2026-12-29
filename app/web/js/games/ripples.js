// Sihirli Göl (deneyim) — zemine yansıyan sakin bir göl. Basılan, yürünen her yerde halkalar yayılır, nilüferler sallanır,
// küçük balıklar kaçışır; bir yerde durunca balıklar ayağın etrafına toplanır. Arada suyun üstünde parlayan bir nilüfer
// çiçeği belirir: ona basınca çiçek açar ve ateşböcekleri havalanır. Kazanma/kaybetme yoktur; göl yeterince
// "uyandığında" (Minik 30, Çocuk 45, Yetişkin 60 dokunuş) güzel bir kapanışla biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const FC = ['#ff8a3a', '#ffffff', '#ffd23a', '#ff5a5a'];

function fish(g, f, t) {
  g.save(); g.translate(f.x, f.y); g.rotate(f.a); const w = Math.sin(t * 10 + f.ph) * .3;
  g.fillStyle = 'rgba(0,30,50,.25)'; g.beginPath(); g.ellipse(4, 8, 26, 10, 0, 0, TAU); g.fill();
  g.fillStyle = f.c; g.beginPath(); g.moveTo(-22, 0); g.lineTo(-38, -10 + w * 10); g.lineTo(-38, 10 + w * 10); g.closePath(); g.fill();
  g.fillStyle = rg(g, 4, -3, 1, 0, 0, 26, ['#ffffff', f.c, shade(f.c, -.3)]); g.beginPath(); g.ellipse(0, 0, 26, 10, 0, 0, TAU); g.fill();
  if (f.c === '#ffffff') { circle(g, -2, -2, 5, '#ff6a2a'); circle(g, 10, 2, 4, '#ff6a2a'); }
  circle(g, 16, -4, 2, '#1a1a1a');
  g.restore();
}
function lily(g, x, y, r, rot, open, t) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = 'rgba(0,30,40,.25)'; g.beginPath(); g.arc(4, 6, r, .3, TAU - .1); g.lineTo(4, 6); g.fill();
  g.fillStyle = rg(g, -r * .3, -r * .3, 2, 0, 0, r, ['#8ad86a', '#4aa84a', '#2a7a3a']); g.beginPath(); g.arc(0, 0, r, .3, TAU - .1); g.lineTo(0, 0); g.fill();
  g.strokeStyle = 'rgba(30,90,30,.5)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = .5 + i * 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * .9, Math.sin(a) * r * .9); g.stroke(); }
  if (open > 0) { g.rotate(-rot); for (let l = 0; l < 2; l++) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + l * .4, k = open * (l ? .7 : 1); g.fillStyle = l ? '#fff0f6' : '#ff9ac0'; g.beginPath(); g.ellipse(Math.cos(a) * 16 * k, Math.sin(a) * 16 * k, 18 * k, 8 * k, a, 0, TAU); g.fill(); } circle(g, 0, 0, 8 * open, '#ffd23a'); }
  g.restore();
}

export class Ripples extends Game {
  static meta = {
    id: 'ripples', title: 'Sihirli Göl', tagline: 'Basınca su halkalanır, balıklar etrafına toplanır. Parlayan nilüfere bas!', category: 'Deneyim',
    color: '#2aa8c8', music: 'calm', bpm: 72,
    tutorial: [
      { text: 'Suya bas', say: 'Burası sihirli bir göl! Nereye basarsan su halkalanır.' },
      { text: 'Dur ve bekle', say: 'Bir yerde durursan balıklar yanına gelir. Parlayan nilüfere bas, çiçek açsın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 30, child: 45, adult: 60 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.rings = []; this.flies = []; this.talkT = -9; this.blooms = 0;
    this.fish = Array.from({ length: 14 }, (_, i) => ({ x: 100 + this.random() * 1080, y: 80 + this.random() * 560, a: this.random() * TAU, v: 40, c: FC[i % FC.length], ph: this.random() * 6, scare: 0 }));
    this.lilies = Array.from({ length: 9 }, () => ({ x: 80 + this.random() * 1120, y: 70 + this.random() * 580, r: 34 + this.random() * 26, rot: this.random() * TAU, wob: 0, open: 0 }));
    this.magic = null; this.later(2, () => this.newMagic());
  }
  get progress() { return this.hits / this.goal; }
  get spots() { return this.magic ? [this.magic] : [{ x: 640, y: 380 }]; }
  endSub() { return `${this.blooms} nilüfer açtı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newMagic() { if (this.ending) return; const p = this.lilies.filter(p => p.open < .5).sort(() => this.random() - .5)[0]; if (!p) { for (const q of this.lilies) q.open = 0; return this.newMagic(); } this.magic = { x: p.x, y: p.y, p, born: this.time }; }
  ring(x, y, big) { this.rings.push({ x, y, t: 0, big }); if (this.rings.length > 40) this.rings.shift(); for (const f of this.fish) { const d = Math.hypot(f.x - x, f.y - y); if (d < 220) { f.scare = 1; f.a = Math.atan2(f.y - y, f.x - x); } } for (const p of this.lilies) if (Math.hypot(p.x - x, p.y - y) < 200) p.wob = 1; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 2.4);
    const feet = (this.feet() || []).concat(this.hold && this.time - this.hold.t < 4 ? [this.hold] : []);
    for (const f of this.fish) {
      let tx = null; if (!f.scare && feet.length) { const near = feet.slice().sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0]; if (Math.hypot(near.x - f.x, near.y - f.y) < 420) tx = near; }
      if (tx) { const da = Math.atan2(tx.y - f.y, tx.x - f.x) + Math.sin(this.time + f.ph) * .8, d = Math.hypot(tx.x - f.x, tx.y - f.y); let diff = ((da - f.a + Math.PI * 3) % TAU) - Math.PI; f.a += diff * dt * 2.5; f.v = d > 90 ? 70 : 25; }
      else { f.a += Math.sin(this.time * .5 + f.ph) * dt * .6; f.v = 40; }
      if (f.scare > 0) { f.v = 220; f.scare = Math.max(0, f.scare - dt * 1.2); }
      f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt;
      if (f.x < 40 || f.x > W - 40) { f.a = Math.PI - f.a; f.x = clamp(f.x, 40, W - 40); } if (f.y < 40 || f.y > H - 40) { f.a = -f.a; f.y = clamp(f.y, 40, H - 40); }
    }
    for (const p of this.lilies) p.wob = Math.max(0, p.wob - dt * .8);
    for (const fl of this.flies) { fl.t += dt; fl.x += Math.cos(fl.a) * 30 * dt; fl.y -= 26 * dt; fl.a += Math.sin(this.time * 2 + fl.ph) * dt; } this.flies = this.flies.filter(f => f.t < 6);
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { if (!this.lastMove || this.time - this.lastMove > .18) { this.lastMove = this.time; this.ring(ev.x, ev.y, false); } this.hold = { x: ev.x, y: ev.y, t: this.time }; return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.ring(ev.x, ev.y, true); this.hold = { x: ev.x, y: ev.y, t: this.time }; audio.sfx.drip(); this.hits++; this.score += 2;
    const m = this.magic, tol = ev.source === 'camera' ? 1.3 : 1;
    if (m && Math.hypot(ev.x - m.x, ev.y - m.y) < 80 * tol) {
      this.magic = null; m.p.openT = this.time; this.blooms++; this.score += 20; audio.sfx.good(); audio.sfx.coin(.8);
      for (let i = 0; i < 12; i++) this.flies.push({ x: m.x + (this.random() - .5) * 60, y: m.y + (this.random() - .5) * 60, a: this.random() * TAU, ph: this.random() * 6, t: 0 });
      if (this.time - this.talkT > 4) { this.talkT = this.time; audio.say(['Nilüfer açtı! Ateşböcekleri uçuyor!', 'Ne güzel bir çiçek!', 'Göl ışıl ışıl oldu!'][this.blooms % 3], true); }
      this.later(2.5, () => this.newMagic());
    }
    if (this.hits >= this.goal && !this.ending) { this.ending = true; this.later(1, () => { audio.sfx.cheer(); audio.say('Göl çok mutlu oldu! Teşekkürler!', true); }); this.later(3.6, () => this.finish(true, 'SİHİRLİ GÖL!')); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 360, 50, 640, 360, 820, ['#3ab8c8', '#1a7a9a', '#0a3a5a']); g.fillRect(0, 0, W, H);
    let sd = 23; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) { ellipse(g, r() * W, r() * H, 20 + r() * 50, 8 + r() * 14, `rgba(20,60,40,${.08 + r() * .1})`, r() * 3); }
    for (let i = 0; i < 70; i++) circle(g, r() * W, r() * H, 2 + r() * 5, `rgba(180,160,120,${.12 + r() * .12})`);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // ışık dalgalanması
    g.save(); g.globalAlpha = .08; for (let i = 0; i < 6; i++) { g.strokeStyle = '#ffffff'; g.lineWidth = 30; g.beginPath(); for (let x = 0; x <= W; x += 40) g.lineTo(x, 120 * i + Math.sin(x * .01 + t * .8 + i) * 30); g.stroke(); } g.restore();
    for (const f of this.fish) fish(g, f, t);
    for (const r of this.rings) { for (let k = 0; k < (r.big ? 3 : 1); k++) { const rr = (r.t - k * .25) * (r.big ? 140 : 90); if (rr <= 0) continue; g.strokeStyle = `rgba(255,255,255,${.55 * (1 - r.t / 2.4)})`; g.lineWidth = r.big ? 4 : 2; g.beginPath(); g.ellipse(r.x, r.y, rr, rr * .8, 0, 0, TAU); g.stroke(); } }
    for (const p of this.lilies) { const op = p.openT ? clamp((this.time - p.openT) / 1, 0, 1) : 0; lily(g, p.x + Math.sin(t * 8) * p.wob * 4, p.y, p.r, p.rot + Math.sin(t * 5) * p.wob * .1, op, t); }
    if (this.magic) { const m = this.magic, k = .5 + .5 * Math.sin(t * 4); glow(g, m.x, m.y, 90 + 20 * k, '#fff2a0', .6); for (let i = 0; i < 6; i++) { const a = t * 1.5 + i * 1.05; circle(g, m.x + Math.cos(a) * 60, m.y + Math.sin(a) * 50, 3, '#fffbe0'); } lily(g, m.x, m.y, 18, 0, .45 + .1 * k, t); }
    for (const fl of this.flies) { const a = clamp(1 - fl.t / 6, 0, 1) * (.6 + .4 * Math.sin(t * 10 + fl.ph)); glow(g, fl.x, fl.y, 20, '#eaff7a', a); circle(g, fl.x, fl.y, 3, `rgba(255,255,200,${a})`); }
    vignette(g, .35, 420);
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, rg(g, x, y, 4, x, y, s * .42, ['#5ad8e8', '#1a7a9a'])); for (let k = 1; k <= 3; k++) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, s * .1 * k, s * .08 * k, 0, 0, TAU); g.stroke(); } fish(g, { x: x + s * .2, y: y - s * .18, a: 2.6, c: '#ff8a3a', ph: 0 }, t); lily(g, x - s * .22, y + s * .2, s * .1, 1, .6, t); }
}
register(Ripples);
