// El Feneri (deneyim) — gece ormanı kapkaranlık. Her ayağın çevresinde bir el feneri ışık halkası açılır ve
// karanlığın altındaki renkli orman görünür; ışık çekilince karanlık yavaşça geri gelir. Ormanda saklanan hayvanlar
// var: ışık birkaç an üstünde kalınca (ya da üstüne basınca) hayvan gözlerini açar, selam verir ve küçük yıldızlar
// saçar. Ateşböcekleri ışığa doğru gelir. Kazanma/kaybetme yok; Minik 4, Çocuk 6, Yetişkin 8 hayvan bulununca biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { drawAnimal, ANIMALS } from './animals.js';
import * as audio from '../core/audio.js';

const R = 150;

export class Torch extends Game {
  static meta = {
    id: 'torch', title: 'El Feneri', tagline: 'Karanlık ormanda ışığınla gez, saklanan hayvanları bul!', category: 'Deneyim',
    color: '#ffe27a', music: 'space', bpm: 70,
    tutorial: [
      { text: 'Işığını gezdir', say: 'Orman karanlık! Nereye yürürsen ışığın oraya gider.' },
      { text: 'Hayvanları bul', say: 'Işığını hayvanların üstünde tut ya da üstüne bas, selam versinler!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 6, adult: 8 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.found = 0; this.lights = []; this.flies = [];
    const ids = ANIMALS.map(a => a.id).sort(() => this.random() - .5), spots = [[180, 520], [420, 600], [660, 470], [900, 590], [1120, 480], [300, 330], [800, 330], [1050, 300], [540, 260], [150, 300]].sort(() => this.random() - .5);
    this.hid = spots.slice(0, Math.min(10, this.goal + 2)).map(([x, y], i) => ({ x, y, id: ids[i % ids.length], lit: 0, found: false, foundT: -9 }));
    for (let i = 0; i < 14; i++) this.flies.push({ x: this.random() * W, y: 150 + this.random() * 500, vx: 0, vy: 0, ph: this.random() * TAU });
    this.mask = document.createElement('canvas'); this.mask.width = W; this.mask.height = H; this.mg = this.mask.getContext('2d');
  }
  get progress() { return this.found / this.goal; }
  get spots() { const h = this.hid.filter(h => !h.found); return h.length ? h : [{ x: 640, y: 450 }]; }
  endSub() { return `${this.found} saklanan hayvan bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  light(x, y, k) { const l = this.lights.find(l => Math.hypot(l.x - x, l.y - y) < 40); if (l) { l.x = x; l.y = y; l.a = Math.max(l.a, k); l.t = this.time; } else if (this.lights.length < 12) this.lights.push({ x, y, a: k, t: this.time }); }
  discover(h) {
    if (h.found || this.ending) return; h.found = true; h.foundT = this.time; this.found++; this.hits++; this.score += 15;
    const A = ANIMALS.find(a => a.id === h.id); audio.sfx.animal ? audio.sfx.animal(h.id) : audio.sfx.good(); audio.sfx.coin(1.2);
    this.fx.burst(h.x, h.y - 40, { n: 18, colors: ['#ffe27a', '#ffffff', '#a8f0ff'], speed: 160, life: .7, size: 4 });
    if (this.time - this.talkT > 2) { this.talkT = this.time; this.later(.5, () => audio.say(`${A ? A.name : 'Bir hayvan'} buldun! Merhaba!`, true)); }
    if (this.found >= this.goal) { this.ending = true; this.endT = this.time + 1.5; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Saklanan hayvanları buldun! Şimdi orman aydınlanıyor!', true); }); this.later(5.6, () => this.finish(true, 'IŞIK KAŞİFİ!')); }
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.feet() || []) this.light(f.x, f.y, 1);
    for (const l of this.lights) if (this.time - l.t > .15) l.a -= dt * .7; this.lights = this.lights.filter(l => l.a > 0);
    for (const h of this.hid) { if (h.found) continue; const lit = this.lights.some(l => l.a > .6 && Math.hypot(l.x - h.x, l.y - h.y) < R * .7); h.lit = lit ? h.lit + dt : Math.max(0, h.lit - dt * .5); if (h.lit > 1.2) this.discover(h); }
    for (const f of this.flies) { const l = this.lights[0]; const tx = l ? l.x + Math.cos(this.time + f.ph) * 120 : f.x + Math.cos(this.time * .3 + f.ph) * 40, ty = l ? l.y - 60 + Math.sin(this.time * 1.3 + f.ph) * 80 : f.y + Math.sin(this.time * .4 + f.ph) * 40; f.vx += ((tx - f.x) * .8 - f.vx) * dt; f.vy += ((ty - f.y) * .8 - f.vy) * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    if (!this.ending && this.lights.length === 0 && this.time - this.talkT > 10) { this.talkT = this.time; audio.say('Karanlıkta yürü, ışığın ormanı aydınlatsın!', true); }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move' || ev.kind === 'down') this.light(ev.x, ev.y, 1);
    if (ev.kind === 'down' && !this.ending) { const tol = ev.source === 'camera' ? 1.3 : 1, h = this.hid.find(h => !h.found && Math.hypot(ev.x - h.x, ev.y - (h.y - 30)) < 90 * tol); if (h) this.discover(h); else audio.sfx.soft(); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#1a3a6a', '#2a6a5a', '#3a8a3a']); g.fillRect(0, 0, W, H);
    circle(g, 1100, 90, 50, '#fff8d8'); for (let i = 0; i < 50; i++) circle(g, (i * 271) % W, (i * 67) % 180, 1.6, '#ffffff');
    let sd = 41; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 12; i++) { const x = r() * W, h = 200 + r() * 120; rrect(g, x - 12, 260 - h * .2, 24, h, 6, '#5a3a2a'); for (let k = 0; k < 3; k++) { g.fillStyle = `hsl(${120 + k * 10},45%,${22 + k * 6}%)`; g.beginPath(); g.moveTo(x - 90 + k * 14, 260 - k * 60); g.lineTo(x, 120 - k * 60 - h * .1); g.lineTo(x + 90 - k * 14, 260 - k * 60); g.fill(); } }
    for (let i = 0; i < 80; i++) { const x = r() * W, y = 300 + r() * 420; g.fillStyle = `hsl(${100 + r() * 40},50%,${30 + r() * 15}%)`; g.beginPath(); g.ellipse(x, y, 30 + r() * 30, 14 + r() * 10, 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 40; i++) { const x = r() * W, y = 320 + r() * 400; for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 6, y + Math.sin(k * 1.26) * 6, 4, ['#ff9ac0', '#ffe27a', '#a8c8ff', '#ffffff'][i % 4]); circle(g, x, y, 3, '#ffd23a'); }
    for (let i = 0; i < 12; i++) { const x = r() * W, y = 330 + r() * 380; rrect(g, x - 3, y - 18, 6, 18, 2, '#f4e8d8'); g.fillStyle = '#e8303a'; g.beginPath(); g.ellipse(x, y - 18, 14, 9, 0, Math.PI, 0); g.fill(); circle(g, x - 5, y - 22, 2, '#ffffff'); circle(g, x + 4, y - 20, 2, '#ffffff'); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const h of this.hid) { const k = h.found ? clamp((this.time - h.foundT) / .5, 0, 1) : 0, peek = !h.found && h.lit > 0 ? h.lit / 1.2 : 0; drawAnimal(g, { id: h.id, moving: false, dir: h.x > 640 ? -1 : 1 }, h.x, h.y - 20 - k * 16 + Math.sin(t * 4) * 3 * k, .85 + .1 * k, t, h.found ? 1 : 0); if (peek > 0) glow(g, h.x, h.y - 30, 70 * peek, '#ffffff', .3 * peek); if (h.found) { star(g, h.x + 40, h.y - 90 - Math.sin(t * 3) * 6, 12, '#ffe27a'); } }
    for (const f of this.flies) glow(g, f.x, f.y, 14 + Math.sin(t * 6 + f.ph) * 4, '#e8ff7a', .8);
    // karanlık maskesi
    const m = this.mg, end = this.ending ? clamp((this.time - this.endT) / 2, 0, 1) : 0;
    m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H); m.fillStyle = `rgba(4,6,18,${.94 * (1 - end)})`; m.fillRect(0, 0, W, H);
    m.globalCompositeOperation = 'destination-out';
    for (const l of this.lights) { const gr = m.createRadialGradient(l.x, l.y, 10, l.x, l.y, R); gr.addColorStop(0, `rgba(0,0,0,${l.a})`); gr.addColorStop(.7, `rgba(0,0,0,${l.a * .85})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = gr; m.beginPath(); m.arc(l.x, l.y, R, 0, TAU); m.fill(); }
    for (const h of this.hid) if (h.found) { const gr = m.createRadialGradient(h.x, h.y - 30, 5, h.x, h.y - 30, 90); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = gr; m.beginPath(); m.arc(h.x, h.y - 30, 90, 0, TAU); m.fill(); }
    m.globalCompositeOperation = 'source-over';
    g.drawImage(this.mask, 0, 0);
    for (const l of this.lights) { g.strokeStyle = `rgba(255,240,180,${.35 * l.a})`; g.lineWidth = 3; g.beginPath(); g.arc(l.x, l.y, R * .92, 0, TAU); g.stroke(); }
    for (const h of this.hid) if (!h.found) { const pk = h.lit / 1.2; if (pk > 0) { for (const d of [-1, 1]) circle(g, h.x + d * 14, h.y - 50, 4 + pk * 2, `rgba(255,255,200,${.4 + .5 * pk})`); } else if (Math.sin(t * .7 + h.x) > .92) { for (const d of [-1, 1]) circle(g, h.x + d * 12, h.y - 50, 3.5, 'rgba(255,255,180,.75)'); } }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 16, 240, 44, 22, 'rgba(20,20,40,.7)', '#ffe27a', 2); text(g, `BULUNAN: ${this.found} / ${this.goal}`, 1130, 38, 18, '#ffffff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, '#0a0e20'); glow(g, x + s * .05, y - s * .02, s * .3, '#fff2a0', .8); rrect(g, x - s * .32, y + s * .08, s * .26, s * .12, s * .03, '#5a5a6a', '#2a2a32', 2); }
}
register(Torch);
