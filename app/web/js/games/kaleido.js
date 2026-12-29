// Kaleydoskop (deneyim) — zemin dev bir kaleydoskop olur. Yürünen her çizgi ortadaki noktanın etrafında altı kez
// aynalanır ve parlak, simetrik desenler oluşur; basılan yerde altı kopya halinde çiçek motifi patlar. Desen yavaşça
// döner ve solar. Arada parlayan bir mücevher belirir: ona basınca ortadaki mandala bir halka büyür ve renk paleti değişir.
// Kazanma/kaybetme yok; mandala tamamlanınca (Minik 4, Çocuk 5, Yetişkin 6 halka) biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const C = { x: 640, y: 360 }, N = 6;
const PALS = [['#ff3ac8', '#3ad8ff', '#ffe23a'], ['#7aff5a', '#ff7a3a', '#a05aff'], ['#3affc8', '#ff5a7a', '#5a7aff'], ['#ffb03a', '#3a9aff', '#ff3a9a']];

export class Kaleido extends Game {
  static meta = {
    id: 'kaleido', title: 'Kaleydoskop', tagline: 'Yürü, çizdiğin her şey altı kez aynalansın! Mücevherleri topla.', category: 'Deneyim',
    color: '#ff3ac8', music: 'space', bpm: 72,
    tutorial: [
      { text: 'Desen çiz', say: 'Zemin sihirli bir kaleydoskop! Yürüdüğün her yer altı kez aynalanır.' },
      { text: 'Mücevher', say: 'Parlayan mücevhere bas, ortadaki çiçek büyüsün!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.rings = 0; this.pal = 0; this.segs = []; this.blooms = []; this.rot = 0; this.last = {};
    this.gem = null; this.later(2.5, () => this.newGem());
  }
  get progress() { return this.rings / this.goal; }
  get spots() { return this.gem ? [this.gem] : [{ x: 400, y: 260 }]; }
  endSub() { return `${this.rings} halkalı mandala`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newGem() { if (this.ending) return; const a = this.random() * TAU, r = 180 + this.random() * 140; this.gem = { x: C.x + Math.cos(a) * r * 1.5, y: C.y + Math.sin(a) * r * .9, born: this.time }; }
  line(x0, y0, x1, y1, key) { const col = PALS[this.pal][this.segs.length % 3]; this.segs.push({ a: [x0 - C.x, y0 - C.y], b: [x1 - C.x, y1 - C.y], t: this.time, col }); if (this.segs.length > 160) this.segs.shift(); }
  walk(x, y, key) { const l = this.last[key]; this.last[key] = { x, y, t: this.time }; if (l && this.time - l.t < .5 && Math.hypot(x - l.x, y - l.y) > 8 && Math.hypot(x - l.x, y - l.y) < 180) this.line(l.x, l.y, x, y, key); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.rot += dt * (this.ending ? .8 : .12);
    (this.feet() || []).forEach((f, i) => this.walk(f.x, f.y, 'f' + i));
    this.segs = this.segs.filter(s => this.time - s.t < 9); for (const b of this.blooms) b.t += dt; this.blooms = this.blooms.filter(b => b.t < 2.5);
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.walk(ev.x, ev.y, 'm'); return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.last.m = { x: ev.x, y: ev.y, t: this.time }; this.blooms.push({ x: ev.x - C.x, y: ev.y - C.y, t: 0, col: PALS[this.pal][this.hits % 3] }); this.hits++; this.score += 2;
    audio.noteOn('ka' + this.hits, [523.25, 587.33, 659.25, 783.99, 880, 1046.5][this.hits % 6], .1, 'bell'); const id = 'ka' + this.hits; this.later(1, () => audio.noteOff(id));
    const gm = this.gem, tol = ev.source === 'camera' ? 1.3 : 1;
    if (gm && Math.hypot(ev.x - gm.x, ev.y - gm.y) < 80 * tol) {
      this.gem = null; this.rings++; this.score += 20; this.pal = (this.pal + 1) % PALS.length; audio.sfx.good(); audio.sfx.coin(1.2 + this.rings * .05); this.fx.burst(gm.x, gm.y, { n: 24, colors: [...PALS[this.pal], '#ffffff'], speed: 220, life: .8, size: 5 });
      if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say(['Mandala büyüdü!', 'Renkler değişti!', 'Ne güzel bir desen!'][this.rings % 3], true); }
      if (this.rings >= this.goal) { this.ending = true; this.later(1.4, () => { audio.sfx.cheer(); audio.say('Kocaman, rengârenk bir mandala yaptın!', true); }); this.later(5.2, () => this.finish(true, 'MANDALA!')); }
      else this.later(2.5, () => this.newGem());
    }
    return true;
  }
  sym(g, fn) { for (let k = 0; k < N; k++) for (const m of [1, -1]) { g.save(); g.translate(C.x, C.y); g.rotate(this.rot + k * TAU / N); g.scale(1, m); fn(); g.restore(); } }
  draw(g, t) {
    g.fillStyle = rg(g, C.x, C.y, 20, C.x, C.y, 760, ['#1a0a2a', '#0a0418', '#020008']); g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter';
    // mandala
    for (let r = 0; r < this.rings; r++) { const R = 40 + r * 34, col = PALS[(r + 1) % PALS.length][r % 3], k = r === this.rings - 1 ? clamp((this.time - (this.ringT || 0)) / .6, 0, 1) : 1; for (let i = 0; i < 12 + r * 4; i++) { const a = -this.rot * (r % 2 ? 1 : -1) + i / (12 + r * 4) * TAU; g.fillStyle = col + '88'; g.beginPath(); g.ellipse(C.x + Math.cos(a) * R, C.y + Math.sin(a) * R, 14, 6, a, 0, TAU); g.fill(); } }
    glow(g, C.x, C.y, 40 + this.rings * 30, PALS[this.pal][0], .35);
    // çizgiler
    for (const s of this.segs) { const a = clamp(1 - (this.time - s.t) / 9, 0, 1); this.sym(g, () => { g.strokeStyle = s.col + Math.round(a * 200).toString(16).padStart(2, '0'); g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(s.a[0], s.a[1]); g.lineTo(s.b[0], s.b[1]); g.stroke(); g.strokeStyle = '#ffffff' + Math.round(a * 120).toString(16).padStart(2, '0'); g.lineWidth = 2; g.stroke(); }); }
    for (const b of this.blooms) { const k = b.t / 2.5, r = 20 + k * 70, a = 1 - k; this.sym(g, () => { for (let i = 0; i < 6; i++) { const ang = i / 6 * TAU + k * 2; g.fillStyle = b.col + Math.round(a * 150).toString(16).padStart(2, '0'); g.beginPath(); g.ellipse(b.x + Math.cos(ang) * r * .5, b.y + Math.sin(ang) * r * .5, r * .5, r * .18, ang, 0, TAU); g.fill(); } }); }
    g.restore();
    if (this.gem) { const gm = this.gem, k = clamp((this.time - gm.born) / .5, 0, 1), p = .5 + .5 * Math.sin(t * 4); glow(g, gm.x, gm.y, (70 + 20 * p) * k, PALS[(this.pal + 1) % PALS.length][0], .7); g.save(); g.translate(gm.x, gm.y); g.rotate(t); g.scale(k, k); g.fillStyle = rg(g, -8, -8, 2, 0, 0, 34, ['#ffffff', PALS[(this.pal + 1) % PALS.length][1], PALS[(this.pal + 1) % PALS.length][2]]); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.lineTo(Math.cos(a) * 32, Math.sin(a) * 32); } g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.stroke(); g.restore(); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 16, 240, 44, 22, 'rgba(20,10,40,.7)', PALS[this.pal][0], 2); text(g, `HALKA: ${this.rings} / ${this.goal}`, 1130, 38, 19, '#ffffff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, '#1a0a2a'); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.strokeStyle = PALS[0][k % 3]; g.lineWidth = s * .03; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + .4) * s * .3, y + Math.sin(a + .4) * s * .3, x + Math.cos(a) * s * .36, y + Math.sin(a) * s * .36); g.stroke(); } circle(g, x, y, s * .06, '#ffffff'); }
}
register(Kaleido);
