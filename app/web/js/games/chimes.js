// Rüzgâr Çanları (deneyim) — gün batımında bir ağaç dalından sıra sıra metal çan boruları sarkıyor. Altından yürüyen
// her ayak, üstündeki çanı sallar ve çan kendi notasıyla (pentatonik, hiç detone olmaz) çalar; çanlar sallandıkça
// ışık halkaları ve yapraklar saçılır. Arada dalda altın bir zil belirir: ona basınca rüzgâr eser, bütün çanlar
// sırayla küçük bir ezgi çalar ve gökyüzüne bir kuş sürüsü kalkar. Kazanma/kaybetme yok; Minik 4, Çocuk 5,
// Yetişkin 6 ezgiden sonra biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
const TUNES = [[0, 2, 4, 5, 4, 2, 0], [4, 5, 6, 7, 6, 4], [2, 4, 2, 0, 2, 4, 6, 8], [8, 6, 4, 2, 0], [0, 4, 2, 6, 4, 8]];
const COLS = ['#ffb4a8', '#ffcf9a', '#ffe8a0', '#c8f0a8', '#a8e8e0', '#a8c8ff', '#c8b0ff', '#f0b0e8', '#ffb0c8'];

export class Chimes extends Game {
  static meta = {
    id: 'chimes', title: 'Rüzgâr Çanları', tagline: 'Çanların altında yürü, her biri kendi notasını çalsın!', category: 'Deneyim',
    color: '#ffb46a', music: 'calm', bpm: 70,
    tutorial: [
      { text: 'Çanların altı', say: 'Çanların altında yürü, her çan kendi şarkısını çalsın.' },
      { text: 'Altın zil', say: 'Altın zil belirince ona bas, rüzgâr essin!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.tunes = 0; this.leaves = []; this.rings = []; this.birds = []; this.wind = 0;
    this.tubes = NOTES.map((f, i) => ({ x: 140 + i * 125, len: 260 - i * 18, f, c: COLS[i], a: 0, v: 0, lastHit: -9 }));
    this.bell = null; this.later(2.5, () => this.newBell());
  }
  get progress() { return this.tunes / this.goal; }
  get spots() { return this.bell ? [this.bell] : [{ x: this.tubes[4].x, y: 560 }]; }
  endSub() { return `${this.tunes} ezgi çalındı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newBell() { if (this.ending) return; const i = Math.floor(this.random() * (this.tubes.length - 1)); this.bell = { x: (this.tubes[i].x + this.tubes[i + 1].x) / 2, y: 120, born: this.time }; }
  ring(tb, power) {
    if (this.time - tb.lastHit < .35) return; tb.lastHit = this.time; tb.v += (this.random() < .5 ? -1 : 1) * (1.5 + power); const id = 'ch' + tb.f + Math.floor(this.time * 10);
    audio.noteOn(id, tb.f, .1 * Math.min(1.4, .7 + power * .4), 'bell'); this.later(1.6, () => audio.noteOff(id));
    this.rings.push({ x: tb.x, y: 90 + tb.len, t: 0, c: tb.c });
    if (this.leaves.length < 60) for (let i = 0; i < 2; i++) this.leaves.push({ x: tb.x + (this.random() - .5) * 60, y: 70, vx: (this.random() - .5) * 60, vy: 30 + this.random() * 40, r: this.random() * TAU, c: ['#ff8a3a', '#ffb43a', '#e85a3a'][i % 3] });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.wind = Math.max(0, this.wind - dt * .4);
    for (const tb of this.tubes) { tb.v += (-tb.a * 9 - tb.v * 1.4 + Math.sin(this.time * 1.3 + tb.x) * this.wind * 4) * dt; tb.a += tb.v * dt; tb.a = clamp(tb.a, -.6, .6); }
    for (const f of this.feet() || []) { const tb = this.tubes.find(tb => Math.abs(f.x - tb.x) < 55); if (tb && f.y > 300) this.ring(tb, .5); }
    for (const l of this.leaves) { l.x += (l.vx + Math.sin(this.time * 2 + l.r) * 30 + this.wind * 120) * dt; l.y += l.vy * dt; l.r += dt * 2; } this.leaves = this.leaves.filter(l => l.y < H + 20 && l.x < W + 40);
    for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 1.4);
    for (const b of this.birds) { b.x += b.vx * dt; b.y += b.vy * dt; } this.birds = this.birds.filter(b => b.x < W + 60 && b.y > -60);
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind !== 'down') return true;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, b = this.bell;
    if (b && Math.hypot(ev.x - b.x, ev.y - b.y) < 80 * tol) { this.tune(); return true; }
    const tb = this.tubes.slice().sort((a, c) => Math.abs(ev.x - a.x) - Math.abs(ev.x - c.x))[0]; if (Math.abs(ev.x - tb.x) < 62) { this.ring(tb, 1); this.hits++; this.score += 2; }
    return true;
  }
  tune() {
    this.bell = null; this.tunes++; this.score += 20; this.wind = 1.2; audio.sfx.good();
    const tn = TUNES[(this.tunes - 1) % TUNES.length]; tn.forEach((n, i) => this.later(.3 + i * .32, () => { const tb = this.tubes[n]; tb.lastHit = -9; this.ring(tb, 1.2); }));
    for (let i = 0; i < 7; i++) this.birds.push({ x: -40 - i * 50, y: 420 + (i % 3) * 30, vx: 220 + i * 8, vy: -70 - (i % 2) * 20, ph: i });
    if (this.time - this.talkT > 2.5) { this.talkT = this.time; this.later(.1, () => audio.say(['Rüzgâr esti!', 'Ne güzel bir ezgi!', 'Kuşlar da dinliyor!'][this.tunes % 3], true)); }
    if (this.tunes >= this.goal) { this.ending = true; this.later(3.4, () => { audio.sfx.cheer(); audio.say('Rüzgârla birlikte harika bir konser verdin!', true); }); this.later(6.4, () => this.finish(true, 'KONSER!')); }
    else this.later(3.6, () => this.newBell());
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#4a3a7a', '#c86a8a', '#ffb46a', '#ffd89a']); g.fillRect(0, 0, W, H);
    glow(g, 1000, 520, 260, '#fff0c0', .5); circle(g, 1000, 520, 70, '#fff2d0');
    g.fillStyle = '#3a2a4a'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 40) g.lineTo(x, 600 - Math.sin(x * .006) * 40 - Math.sin(x * .017) * 15); g.lineTo(W, H); g.fill();
    g.fillStyle = '#2a1a3a'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 40) g.lineTo(x, 650 - Math.sin(x * .009 + 2) * 25); g.lineTo(W, H); g.fill();
    // dal
    g.strokeStyle = '#3a2418'; g.lineCap = 'round'; g.lineWidth = 34; g.beginPath(); g.moveTo(-20, 60); g.bezierCurveTo(400, 40, 800, 90, W + 20, 50); g.stroke(); g.lineWidth = 14; g.beginPath(); g.moveTo(300, 52); g.quadraticCurveTo(340, 10, 420, 0); g.stroke(); g.beginPath(); g.moveTo(900, 70); g.quadraticCurveTo(960, 30, 1040, 20); g.stroke();
    for (let i = 0; i < 40; i++) { const x = (i * 97) % W, y = 40 + (i * 53) % 40; g.fillStyle = ['#e85a3a', '#ff8a3a', '#c8402a'][i % 3]; g.beginPath(); g.ellipse(x, y, 18, 9, i, 0, TAU); g.fill(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const b of this.birds) { const w = Math.sin(t * 12 + b.ph) * 10; g.strokeStyle = '#2a1a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(b.x - 14, b.y - w); g.quadraticCurveTo(b.x - 6, b.y - 4, b.x, b.y); g.quadraticCurveTo(b.x + 6, b.y - 4, b.x + 14, b.y - w); g.stroke(); }
    for (const r of this.rings) { const k = r.t / 1.4; g.strokeStyle = r.c + Math.round((1 - k) * 200).toString(16).padStart(2, '0'); g.lineWidth = 4; g.beginPath(); g.ellipse(r.x, r.y, 30 + k * 160, 10 + k * 50, 0, 0, TAU); g.stroke(); }
    for (const tb of this.tubes) {
      const top = 70; g.save(); g.translate(tb.x, top); g.rotate(tb.a);
      g.strokeStyle = 'rgba(40,30,30,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.stroke();
      const lit = clamp(1 - (this.time - tb.lastHit) / .8, 0, 1); if (lit > 0) glow(g, 0, 30 + tb.len / 2, 60 + tb.len * .3, tb.c, .6 * lit);
      rrect(g, -15, 30, 30, tb.len, 13, lg(g, -15, 0, 15, 0, [shade(tb.c, -.3), '#ffffff', tb.c, shade(tb.c, -.35)]), shade(tb.c, -.45), 2);
      g.restore();
      const sx = tb.x + Math.sin(tb.a) * (30 + tb.len), sy = top + Math.cos(tb.a) * (30 + tb.len); g.strokeStyle = 'rgba(40,30,30,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy + 40); g.stroke(); circle(g, sx, sy + 46, 9, '#8a5a3a');
    }
    for (const l of this.leaves) { g.save(); g.translate(l.x, l.y); g.rotate(l.r); ellipse(g, 0, 0, 10, 5, l.c); g.restore(); }
    if (this.bell) { const b = this.bell, k = clamp((this.time - b.born) / .5, 0, 1), sw = Math.sin(t * 3) * .2; glow(g, b.x, b.y + 20, 90 * k, '#ffe27a', .7); g.save(); g.translate(b.x, b.y - 30); g.rotate(sw); g.scale(k, k); g.strokeStyle = '#3a2418'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 10); g.stroke(); g.fillStyle = lg(g, -40, 0, 40, 0, ['#c8901a', '#fff0a0', '#ffd23a', '#a8700a']); g.beginPath(); g.moveTo(-14, 10); g.quadraticCurveTo(-18, 50, -42, 70); g.lineTo(42, 70); g.quadraticCurveTo(18, 50, 14, 10); g.closePath(); g.fill(); circle(g, 0, 76, 10, '#c8901a'); g.restore(); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 664, 240, 42, 21, 'rgba(40,20,50,.65)', '#ffb46a', 2); text(g, `EZGİ: ${this.tunes} / ${this.goal}`, 1130, 685, 18, '#ffffff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.strokeStyle = '#3a2418'; g.lineWidth = s * .04; g.beginPath(); g.moveTo(x - s * .4, y - s * .35); g.lineTo(x + s * .4, y - s * .35); g.stroke(); for (let i = 0; i < 4; i++) rrect(g, x - s * .3 + i * s * .2 - s * .04, y - s * .3, s * .08, s * (.5 - i * .07), s * .04, COLS[i * 2]); }
}
register(Chimes);
