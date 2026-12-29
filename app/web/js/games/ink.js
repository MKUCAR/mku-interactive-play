// Sulu Boya (deneyim) — zemin kocaman bir sulu boya kâğıdı olur. Basılan yere boya damlar ve kâğıtta yavaşça yayılır,
// renkler birbirine karışır; yürünen yerde ince fırça izi kalır. Kâğıtta silik çizilmiş gizli şekiller vardır: üstüne boya
// damlatılan şekil renklenir ve parlar. Kazanma/kaybetme yok; bütün gizli şekiller boyanınca (Minik 4, Çocuk 5,
// Yetişkin 6) resim tamamlanır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, shape, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const INK = ['#e8304a', '#ff9a1a', '#ffd23a', '#3ab84a', '#2a8aff', '#8a4ae8', '#ff5aa8'];
const NAMES = ['daire', 'üçgen', 'kare', 'yıldız', 'elmas', 'kalp'];

export class Ink extends Game {
  static meta = {
    id: 'ink', title: 'Sulu Boya', tagline: 'Bas, boya damlasın ve yayılsın! Gizli şekilleri boyayarak bul.', category: 'Deneyim',
    color: '#ff5aa8', music: 'calm', bpm: 76,
    tutorial: [
      { text: 'Boya damlat', say: 'Zemin kocaman bir resim kâğıdı! Bastığın yere boya damlar ve yayılır.' },
      { text: 'Gizli şekiller', say: 'Kâğıtta silik gizli şekiller var. Üstlerine boya damlat, renklensinler!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.paper = null; this.blobs = []; this.ci = 0; this.lastM = null; this.done = 0;
    const ks = [0, 1, 2, 3, 4, 5].sort(() => this.random() - .5).slice(0, this.goal); this.hidden = [];
    for (const k of ks) { let x, y, tr = 0; do { x = 160 + this.random() * 960; y = 130 + this.random() * 480; tr++; } while (tr < 60 && this.hidden.some(h => Math.hypot(h.x - x, h.y - y) < 230)); this.hidden.push({ k, x, y, r: 72, col: INK[(k + 2) % INK.length], at: 0 }); }
  }
  get progress() { return this.done / this.goal; }
  get spots() { const h = this.hidden.filter(h => !h.at); return h.length ? h : [{ x: 640, y: 360 }]; }
  endSub() { return `${this.done} gizli şekil boyandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  layer() { if (this.paper) return this.paper; const c = document.createElement('canvas'); c.width = W; c.height = H; this.paper = c; return c; }
  drop(x, y, col, big) { this.blobs.push({ x, y, col, r: 0, max: big ? 90 + this.random() * 50 : 18 + this.random() * 10, t: 0, life: big ? 2.4 : .8, seed: this.random() * 6 }); if (this.blobs.length > 60) this.blobs.shift(); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const g = this.layer().getContext('2d');
    for (const b of this.blobs) { if (b.t >= b.life) continue; b.t += dt; const k = clamp(b.t / b.life, 0, 1), r = b.max * (1 - Math.pow(1 - k, 2.5)); g.globalAlpha = .07; for (let i = 0; i < 6; i++) { const a = b.seed + i * 1.05 + k, rr = r * (.75 + .25 * Math.sin(b.seed * 3 + i * 2.1)); g.fillStyle = rg(g, b.x + Math.cos(a) * r * .25, b.y + Math.sin(a) * r * .25, 1, b.x + Math.cos(a) * r * .25, b.y + Math.sin(a) * r * .25, rr, [b.col, b.col + '00']); g.beginPath(); g.arc(b.x + Math.cos(a) * r * .25, b.y + Math.sin(a) * r * .25, rr, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    this.blobs = this.blobs.filter(b => b.t < b.life);
    (this.feet() || []).forEach((f, i) => this.stroke(f.x, f.y, 'f' + i, INK[(i * 2 + 4) % INK.length]));
  }
  stroke(x, y, key, col) {
    const L = (this.lastM ||= {})[key]; this.lastM[key] = { x, y, t: this.time }; if (!L || this.time - L.t > .5 || Math.hypot(x - L.x, y - L.y) > 160) return;
    const g = this.layer().getContext('2d'); g.globalAlpha = .35; g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = 10; g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(x, y); g.stroke(); g.globalAlpha = .15; g.lineWidth = 22; g.stroke(); g.globalAlpha = 1;
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.stroke(ev.x, ev.y, 'm', INK[this.ci % INK.length]); return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.lastM = this.lastM || {}; this.lastM.m = { x: ev.x, y: ev.y, t: this.time };
    const tol = ev.source === 'camera' ? 1.3 : 1, h = this.hidden.find(h => !h.at && Math.hypot(ev.x - h.x, ev.y - h.y) < h.r * 1.1 * tol);
    const col = h ? h.col : INK[this.ci++ % INK.length]; this.drop(h ? h.x : ev.x, h ? h.y : ev.y, col, true); for (let i = 0; i < 5; i++) this.drop(ev.x + (this.random() - .5) * 140, ev.y + (this.random() - .5) * 140, col, false);
    this.hits++; this.score += 2; audio.sfx.drip(); audio.noteOn('ink' + this.hits, [261.63, 329.63, 392, 440, 523.25, 659.25][this.hits % 6], .1, 'bell'); const id = 'ink' + this.hits; this.later(.8, () => audio.noteOff(id));
    if (h) { h.at = this.time; this.done++; this.score += 20; audio.sfx.good(); this.fx.burst(h.x, h.y, { n: 20, colors: ['#ffffff', h.col], speed: 180, life: .7, size: 5 });
      if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say([`Gizli bir ${NAMES[h.k]} buldun!`, `Bak, bir ${NAMES[h.k]} çıktı!`, `${NAMES[h.k][0].toLocaleUpperCase('tr-TR') + NAMES[h.k].slice(1)} rengârenk oldu!`][this.done % 3], true); }
      if (this.done >= this.goal) { this.ending = true; this.later(1.4, () => { audio.sfx.cheer(); audio.say('Bütün gizli şekilleri buldun! Ne güzel bir resim oldu!', true); }); this.later(5, () => this.finish(true, 'RESSAM!')); } }
    else if (this.time - this.talkT > 9) { this.talkT = this.time; audio.say('Renkler karışıyor! Silik şekilleri de bulabilir misin?', true); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, W, H);
    let sd = 131; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 3500; i++) circle(g, r() * W, r() * H, .5 + r() * .9, `rgba(160,150,130,${.05 + r() * .08})`);
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(180,170,150,.08)'; g.lineWidth = 1; g.beginPath(); const y = r() * H; g.moveTo(0, y); g.bezierCurveTo(400, y + 20, 800, y - 20, W, y + 10); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const h of this.hidden) { if (h.at) continue; g.save(); g.setLineDash([10, 10]); g.globalAlpha = .28 + .08 * Math.sin(t * 2 + h.x); shape(g, h.k, h.x, h.y, h.r, null, '#8a8070'); g.restore(); }
    g.drawImage(this.layer(), 0, 0);
    for (const h of this.hidden) { if (!h.at) continue; const k = clamp((this.time - h.at) / .8, 0, 1); g.save(); g.globalAlpha = .9 * k; shape(g, h.k, h.x, h.y, h.r * (0.9 + .1 * k), rg(g, h.x - 20, h.y - 24, 4, h.x, h.y, h.r * 1.1, ['#ffffff', h.col, shade(h.col, -.25)]), shade(h.col, -.35)); g.restore(); if (this.time - h.at < 2) glow(g, h.x, h.y, h.r * 1.6, h.col, .4 * (1 - (this.time - h.at) / 2)); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 490, 16, 300, 44, 22, 'rgba(255,255,255,.92)', '#ff5aa8', 3); text(g, `ŞEKİL: ${this.done} / ${this.goal}`, 640, 38, 19, '#5a1a3a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, '#fbf8f0'); for (let i = 0; i < 4; i++) { const c = INK[i * 2 % INK.length]; g.fillStyle = rg(g, x + Math.cos(i * 1.6) * s * .15, y + Math.sin(i * 1.6) * s * .15, 1, x + Math.cos(i * 1.6) * s * .15, y + Math.sin(i * 1.6) * s * .15, s * .2, [c + 'cc', c + '00']); g.beginPath(); g.arc(x + Math.cos(i * 1.6) * s * .15, y + Math.sin(i * 1.6) * s * .15, s * .2, 0, TAU); g.fill(); } }
}
register(Ink);
