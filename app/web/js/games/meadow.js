// Rüzgârlı Çayır (deneyim) — zemin baştan sona uzun, sallanan çimenlerle kaplı bir çayır. Çimenler yürüyenin
// ayağından uzağa doğru eğilir, arkasında yol izi kalır ve yavaşça doğrulur. Çayırda beyaz karahindibalar var: birine
// basınca tohumları paraşüt gibi havalanıp rüzgârla uçar; uçan tohumlar yere düştüğü yerde yeni bir karahindiba
// açar. Arada uğur böcekleri ve kelebekler dolaşır. Kazanma/kaybetme yok; Minik 6, Çocuk 8, Yetişkin 10 karahindiba
// üflenince biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const GW = 56, GH = 26;

export class Meadow extends Game {
  static meta = {
    id: 'meadow', title: 'Rüzgârlı Çayır', tagline: 'Çimenlerin arasında yürü, karahindibaları üfle!', category: 'Deneyim',
    color: '#7ac84a', music: 'calm', bpm: 76,
    tutorial: [
      { text: 'Çayırda yürü', say: 'Uzun çimenlerin arasında yürü, çimenler senden kaçsın.' },
      { text: 'Karahindiba', say: 'Beyaz karahindibalara bas, tohumları rüzgârla uçsun!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.blown = 0; this.seeds = []; this.bugs = [];
    this.blades = []; let sd = 77; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = (i + .5 + (r() - .5) * .8) * W / GW, y = 130 + (j + r()) * (H - 120) / GH; this.blades.push({ x, y, h: 26 + r() * 24 + j * 1.1, c: `hsl(${95 + r() * 30},${50 + r() * 20}%,${30 + r() * 18 + j * .6}%)`, bend: 0, ph: r() * TAU }); }
    this.blades.sort((a, b) => a.y - b.y);
    this.dands = []; for (let i = 0; i < 6; i++) this.addDand(160 + i * 190 + (this.random() - .5) * 80, 300 + this.random() * 340, true);
    for (let i = 0; i < 3; i++) this.bugs.push({ k: i ? 'lady' : 'fly', x: this.random() * W, y: 250 + this.random() * 400, a: this.random() * TAU, ph: this.random() * TAU });
  }
  addDand(x, y, ready) { if (this.dands.length >= 12) return; this.dands.push({ x: clamp(x, 80, 1200), y: clamp(y, 240, 680), born: ready ? -9 : this.time, ready: ready ? 1 : 0, blowT: -9 }); }
  get progress() { return this.blown / this.goal; }
  get spots() { const d = this.dands.filter(d => d.ready >= 1 && d.blowT < 0); return d.length ? d : [{ x: 640, y: 450 }]; }
  endSub() { return `${this.blown} karahindiba üflendi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  push(x, y, r, f) { for (const b of this.blades) { const dx = b.x - x, dy = b.y - y; if (Math.abs(dx) < r && Math.abs(dy) < r * .6) { const d = Math.hypot(dx, dy / .6); if (d < r) { const want = Math.sign(dx || 1) * (1 - d / r) * 1.2 * f; if (Math.abs(want) > Math.abs(b.bend)) b.bend = want; } } } }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const b of this.blades) b.bend *= Math.pow(.25, dt);
    for (const f of this.feet() || []) this.push(f.x, f.y, 110, 1);
    for (const d of this.dands) { if (d.ready < 1 && d.blowT < 0) d.ready = clamp((this.time - d.born) / 3, 0, 1); }
    this.dands = this.dands.filter(d => d.blowT < 0 || this.time - d.blowT < 1.5);
    for (const s of this.seeds) { s.t += dt; s.vx += (40 + Math.sin(this.time + s.ph) * 30 - s.vx) * dt; s.vy = s.t < 1 ? s.vy + 60 * dt : 18 + Math.sin(s.t * 3 + s.ph) * 10; s.x += s.vx * dt; s.y += s.vy * dt; s.rot = Math.sin(s.t * 2 + s.ph) * .4;
      if (s.t > s.life) { s.done = true; if (s.plant && !this.ending) this.addDand(s.x, s.y + 40, false); } }
    this.seeds = this.seeds.filter(s => !s.done && s.x < W + 40);
    for (const b of this.bugs) { b.a += Math.sin(this.time * .7 + b.ph) * dt * 1.4; const sp = b.k === 'fly' ? 90 : 26; b.x += Math.cos(b.a) * sp * dt; b.y += Math.sin(b.a) * sp * dt * .6; if (b.x < 40 || b.x > W - 40) b.a = Math.PI - b.a; if (b.y < 230 || b.y > 690) b.a = -b.a; b.x = clamp(b.x, 40, W - 40); b.y = clamp(b.y, 230, 690); }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.push(ev.x, ev.y, 100, 1); return true; }
    if (ev.kind !== 'down') return true;
    this.push(ev.x, ev.y, 140, 1.3); audio.sfx.soft();
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, d = this.dands.filter(d => d.ready >= 1 && d.blowT < 0 && Math.min(Math.hypot(ev.x - d.x, ev.y - (d.y - 100)), Math.hypot(ev.x - d.x, ev.y - d.y)) < 80 * tol)[0];
    if (d) {
      d.blowT = this.time; this.blown++; this.hits++; this.score += 10; audio.sfx.whoosh(); const id = 'md' + this.blown; audio.noteOn(id, [523.25, 659.25, 783.99, 1046.5][this.blown % 4], .08, 'sine'); this.later(.8, () => audio.noteOff(id));
      for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + (this.random() - .5) * 2.4; this.seeds.push({ x: d.x + Math.cos(a) * 38, y: d.y - 104 + Math.sin(a) * 36, vx: Math.cos(a) * 90 + 40, vy: Math.sin(a) * 90 - 40, t: 0, life: 3 + this.random() * 3, ph: this.random() * TAU, rot: 0, plant: i < 1 }); }
      if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say(['Uç uç tohumlar!', 'Rüzgâr tohumları taşıyor!', 'Düştükleri yerde yeni çiçek açacak!'][this.blown % 3], true); }
      if (this.blown >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Çayırın her yeri tohumlarla doldu! Ne güzel bir rüzgâr!', true); }); this.later(5.4, () => this.finish(true, 'RÜZGÂR GİBİ!')); }
    }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 200, ['#8ac8ff', '#d8f0ff']); g.fillRect(0, 0, W, 200);
    for (const [x, y, s] of [[200, 60, 1], [700, 40, .8], [1050, 80, 1.1]]) for (let j = 0; j < 4; j++) circle(g, x + (j - 1.5) * 34 * s, y - (j % 2) * 16 * s, 30 * s, 'rgba(255,255,255,.9)');
    g.fillStyle = '#9ad06a'; g.beginPath(); g.moveTo(0, 200); for (let x = 0; x <= W; x += 40) g.lineTo(x, 150 - Math.sin(x * .005) * 30); g.lineTo(W, 200); g.fill();
    g.fillStyle = lg(g, 0, 150, 0, H, ['#7ab84a', '#4a8a2a']); g.fillRect(0, 175, W, H);
    return c;
  }
  dand(g, d, t) {
    const k = d.blowT > 0 ? 1 : d.ready, sw = Math.sin(t * 1.6 + d.x) * .06; g.save(); g.translate(d.x, d.y); g.rotate(sw);
    g.strokeStyle = '#5a9a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(6, -55 * k, 0, -100 * k); g.stroke();
    if (d.blowT > 0) circle(g, 0, -100, 8, '#a8b87a');
    else if (k < 1) { circle(g, 0, -100 * k, 6 + 10 * k, '#ffd23a'); }
    else { glow(g, 0, -100, 62, '#ffffff', .25 + .15 * Math.sin(t * 3 + d.x)); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -100); g.lineTo(Math.cos(a) * 38, -100 + Math.sin(a) * 38); g.stroke(); circle(g, Math.cos(a) * 39, -100 + Math.sin(a) * 39, 3, '#ffffff'); } circle(g, 0, -100, 6, '#c8b87a'); }
    g.restore();
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const ds = this.dands.slice().sort((a, b) => a.y - b.y); 
    g.lineCap = 'round';
    for (const b of this.blades) {
      const sw = Math.sin(t * 1.3 + b.x * .01 + b.ph * .3) * .14 + b.bend, tx = b.x + Math.sin(sw) * b.h, ty = b.y - Math.cos(sw) * b.h;
      g.strokeStyle = b.c; g.lineWidth = 5; g.beginPath(); g.moveTo(b.x, b.y); g.quadraticCurveTo(b.x + Math.sin(sw) * b.h * .3, b.y - b.h * .6, tx, ty); g.stroke();
    }
    for (const d of ds) this.dand(g, d, t);
    for (const b of this.bugs) { if (b.k === 'lady') { g.save(); g.translate(b.x, b.y); g.rotate(b.a + Math.PI / 2); ellipse(g, 0, 0, 12, 14, '#e8303a'); circle(g, 0, -12, 7, '#1a1a1a'); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 14); g.stroke(); for (const [x, y] of [[-6, -2], [6, -2], [-5, 7], [5, 7]]) circle(g, x, y, 2.6, '#1a1a1a'); g.restore(); } else { const w = Math.abs(Math.sin(t * 14 + b.ph)); g.save(); g.translate(b.x, b.y - 40); for (const d of [-1, 1]) { g.save(); g.scale(d * (.3 + .7 * w), 1); ellipse(g, 12, -6, 14, 11, '#ff9ac8'); ellipse(g, 9, 8, 9, 7, '#ffc8e0'); g.restore(); } ellipse(g, 0, 0, 3, 11, '#4a2a4a'); g.restore(); } }
    for (const s of this.seeds) { g.save(); g.translate(s.x, s.y); g.rotate(s.rot); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 14); g.stroke(); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * .35; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); g.stroke(); } circle(g, 0, 15, 2, '#8a7a4a'); g.restore(); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 16, 240, 44, 22, 'rgba(255,255,255,.85)', '#7ac84a', 2); text(g, `ÜFLENEN: ${this.blown} / ${this.goal}`, 1130, 38, 18, '#2a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { this.dand.call({}, g, { x, y: y + s * .35, ready: 1, blowT: -9 }, t); }
}
register(Meadow);
