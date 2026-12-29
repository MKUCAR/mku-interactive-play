// Disko Zemini (deneyim) — zemin ışıklı dans pistine dönüşür. Basılan ve üstünde durulan karo yanar; her basış
// etrafına renk dalgası yayar. Müziğin vuruşunda bir "yıldız karo" parlar: ona basınca bütün pist ışık gösterisi yapar.
// Spot ışıkları pisti tarar. Kazanma/kaybetme yok; belli sayıda yıldız karodan (Minik 6, Çocuk 8, Yetişkin 10) sonra
// büyük bir finalle biter. İki kişi aynı anda dans edebilir.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const CX = 8, CY = 5, X0 = 80, Y0 = 70, TS = 140, TG = 8;
const HUES = [330, 280, 200, 160, 50, 20], HX = { 330: '#ff3ac8', 280: '#a03aff', 200: '#3ab8ff', 160: '#3affb0', 50: '#ffe03a', 20: '#ff7a2a' };

export class Disco extends Game {
  static meta = {
    id: 'disco', title: 'Disko Zemini', tagline: 'Dans et, bastığın karo yansın! Yıldızlı karoyu yakala.', category: 'Deneyim',
    color: '#c83aff', music: 'dance', bpm: 118,
    tutorial: [
      { text: 'Dans et', say: 'Pist senin! Bastığın karo ışıl ışıl yanar.' },
      { text: 'Yıldız karo', say: 'Yıldızlı karo parlayınca üstüne bas, bütün pist ışık gösterisi yapsın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.got = 0; this.lit = new Float32Array(CX * CY); this.hue = new Float32Array(CX * CY); this.waves = []; this.show = -9; this.beat = 0; this.lastBeat = 0;
    this.starT = null; this.later(2, () => this.newStar());
  }
  get progress() { return this.got / this.goal; }
  cell(i) { return { x: X0 + (i % CX) * (TS + TG) + TS / 2, y: Y0 + Math.floor(i / CX) * (TS - 32 + TG) + (TS - 32) / 2, i }; }
  idx(x, y) { const cx = Math.floor((x - X0) / (TS + TG)), cy = Math.floor((y - Y0) / (TS - 32 + TG)); return cx >= 0 && cy >= 0 && cx < CX && cy < CY ? cy * CX + cx : -1; }
  get items() { return this.starT ? [this.cell(this.starT.i)] : [this.cell(19)]; }
  endSub() { return `${this.got} yıldız karo yakalandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newStar() { if (this.ending) return; let i, tr = 0; do { i = Math.floor(this.random() * CX * CY); tr++; } while (tr < 20 && this.starT && i === this.starT.i); this.starT = { i, born: this.time }; }
  light(i, hue, amt) { if (i < 0) return; this.lit[i] = Math.max(this.lit[i], amt); this.hue[i] = hue; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (let i = 0; i < this.lit.length; i++) this.lit[i] = Math.max(0, this.lit[i] - dt * 1.1);
    const spb = 60 / 118; this.beat = (this.time % spb) / spb; const bn = Math.floor(this.time / spb);
    if (bn !== this.lastBeat) { this.lastBeat = bn; if (this.time - this.show < 3) { for (let i = 0; i < this.lit.length; i++) if ((i + bn) % 3 === 0) this.light(i, HUES[(bn + i) % HUES.length], 1); } }
    (this.feet() || []).forEach((f, k) => this.light(this.idx(f.x, f.y), HUES[(k * 3 + Math.floor(this.time)) % HUES.length], 1));
    for (const w of this.waves) { w.r += dt * 600; const c0 = this.cell(w.i); for (let i = 0; i < this.lit.length; i++) { const c = this.cell(i), d = Math.hypot(c.x - c0.x, c.y - c0.y); if (Math.abs(d - w.r) < 70) this.light(i, w.hue, .7 * (1 - w.r / 900)); } } this.waves = this.waves.filter(w => w.r < 900);
    if (this.starT && this.time - this.starT.born > 6) this.newStar();
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    const i = this.idx(ev.x, ev.y);
    if (ev.kind === 'move') { this.light(i, HUES[Math.floor(this.time * 2) % HUES.length], 1); return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    const hue = HUES[this.hits % HUES.length]; this.hits++; this.score += 2; if (i >= 0) { this.light(i, hue, 1); this.waves.push({ i, r: 0, hue }); }
    audio.sfx.pop(.7 + (this.hits % 6) * .1);
    const tol = ev.source === 'camera' ? 1.3 : 1, sc = this.starT && this.cell(this.starT.i);
    if (sc && Math.hypot(ev.x - sc.x, ev.y - sc.y) < TS * .55 * tol) {
      this.starT = null; this.got++; this.score += 20; this.show = this.time; audio.sfx.cheer(); this.fx.confetti(sc.x, sc.y, ['#ff3ac8', '#3ad8ff', '#ffe23a', '#7aff5a'], 70);
      if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say(['Işık gösterisi!', 'Süper dans!', 'Yıldızı yakaladın!', 'Pist parlıyor!'][this.got % 4], true); }
      if (this.got >= this.goal) { this.ending = true; this.later(1.5, () => { this.show = this.time; audio.say('Muhteşem dans! Disko kraliçesi ve kralı sizsiniz!', true); }); this.later(5, () => this.finish(true, 'DİSKO YILDIZI!')); return true; }
      this.later(1.6, () => this.newStar());
    }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = '#08040e'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < CX * CY; i++) { const p = this.cell(i); rrect(g, p.x - TS / 2, p.y - (TS - 32) / 2, TS, TS - 32, 10, lg(g, 0, p.y - 60, 0, p.y + 60, ['#24182e', '#140c1c']), '#3a2a4a', 2); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const show = this.time - this.show < 3;
    for (let i = 0; i < this.lit.length; i++) {
      const p = this.cell(i), l = this.lit[i] + (this.status === 'running' ? .08 * (1 - this.beat) * ((i + this.lastBeat) % 4 === 0) : 0); if (l <= .01) continue;
      const h = this.hue[i] || HUES[i % HUES.length], x = p.x - TS / 2, y = p.y - (TS - 32) / 2;
      g.save(); g.globalAlpha = clamp(l, 0, 1); rrect(g, x, y, TS, TS - 32, 10, lg(g, 0, y, 0, y + TS, [`hsl(${h},100%,80%)`, `hsl(${h},100%,55%)`, `hsl(${h},90%,35%)`])); g.globalAlpha = clamp(l, 0, 1) * .5; glow(g, p.x, p.y, TS * .8, HX[h] || '#ffffff', .6); g.restore();
    }
    if (this.starT) { const p = this.cell(this.starT.i), k = clamp((this.time - this.starT.born) / .3, 0, 1), pul = .5 + .5 * Math.sin(t * 8); rrect(g, p.x - TS / 2, p.y - (TS - 32) / 2, TS, TS - 32, 10, `rgba(255,240,140,${.35 + .35 * pul})`, '#ffffff', 4); glow(g, p.x, p.y, 110, '#fff2a0', .6 * k); star(g, p.x, p.y, 44 * k * (1 + .1 * pul), rg(g, p.x - 8, p.y - 10, 2, p.x, p.y, 44, ['#ffffff', '#ffe27a', '#ffb020']), 5, .5, t); }
    // spot ışıkları
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) { const a = Math.sin(t * .7 + k * 2.1), x = 640 + a * 500, y = 360 + Math.cos(t * .9 + k) * 220, h = HUES[(k * 2 + (show ? Math.floor(t * 4) : 0)) % HUES.length]; g.fillStyle = rg(g, x, y, 10, x, y, show ? 260 : 170, [`hsla(${h},100%,70%,.35)`, `hsla(${h},100%,60%,0)`]); g.beginPath(); g.arc(x, y, show ? 260 : 170, 0, TAU); g.fill(); }
    g.restore();
    // disko topu
    const bx = 640, by = 0; g.strokeStyle = '#888'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, 0); g.lineTo(bx, 18); g.stroke(); circle(g, bx, by + 44, 30, rg(g, bx - 10, by + 34, 2, bx, by + 44, 30, ['#ffffff', '#b8b8c8', '#5a5a6a'])); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t; circle(g, bx + Math.cos(a) * 20, by + 44 + Math.sin(a * 2) * 14, 3, `hsla(${HUES[i % 6]},100%,80%,.9)`); }
    if (show) { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t * .8; g.strokeStyle = `hsla(${HUES[i % 6]},100%,70%,.25)`; g.lineWidth = 6; g.beginPath(); g.moveTo(bx, by + 44); g.lineTo(bx + Math.cos(a) * 900, by + 44 + Math.abs(Math.sin(a)) * 900); g.stroke(); } }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 950, 8, 300, 40, 20, 'rgba(0,0,0,.6)', '#c83aff', 2); text(g, `★ ${this.got} / ${this.goal}`, 1100, 28, 19, '#ffffff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { for (let i = 0; i < 9; i++) { const cx = x - s * .27 + (i % 3) * s * .27, cy = y - s * .2 + Math.floor(i / 3) * s * .22, h = HUES[(i + Math.floor(t * 2)) % 6]; rrect(g, cx - s * .12, cy - s * .09, s * .24, s * .18, 4, `hsl(${h},100%,${i % 2 ? 60 : 35}%)`); } star(g, x, y + s * .02, s * .1, '#ffe27a'); }
}
register(Disco);
