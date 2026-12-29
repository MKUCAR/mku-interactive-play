// Sayı Doğrusu — gölde 0'dan 10'a kadar sıralı nilüferler var, kurbağa birinde oturuyor. Kartta bir görev yazar:
// Minik "3'e zıpla" (sayıyı tanı). Çocuk "Kurbağa 2'de, 3 zıplarsa nereye gelir?" (ileri sayarak toplama). Yetişkin
// toplama ve çıkarma ("7 − 4"). Doğru nilüfere bas: kurbağa tek tek zıplayarak gider, her zıplayışta sayılır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const NUMW = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'];
const cap = s => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);
const PX = i => 110 + i * 106, PY = i => 470 + Math.sin(i * 1.1) * 18;
const LOC = ['sıfırda', 'birde', 'ikide', 'üçte', 'dörtte', 'beşte', 'altıda', 'yedide', 'sekizde', 'dokuzda', 'onda'];

export class Numline extends Game {
  static meta = {
    id: 'numline', title: 'Sayı Doğrusu', tagline: 'Kurbağa nilüferlerde zıplıyor: kaç adım, nereye varır?', category: 'Eğitim',
    color: '#3ab8a8', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Görevi dinle', say: 'Nilüferler sıfırdan ona kadar sıralı. Görevi dinle!' },
      { text: 'Nilüfere bas', say: 'Kurbağanın varacağı nilüfere bas, kurbağa zıplasın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.pos = 0; this.fx0 = PX(0); this.fy0 = PY(0); this.hops = []; this.task = null; this.lastAns = -1;
    this.later(.4, () => this.newTask(true));
  }
  get progress() { return this.done / this.goal; }
  get pads() { const t = this.task; if (!t || this.hops.length) return []; const all = Array.from({ length: 11 }, (_, i) => ({ x: PX(i), y: PY(i), i })); return [all[t.ans]].concat(all.filter(p => p.i !== t.ans)); }
  endSub() { return `${this.done} zıplama görevi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newTask(first) {
    if (this.ending) return;
    const P = this.profile, a = this.pos; let t;
    if (P === 'toddler') { let n; for (let k = 0; k < 8; k++) { n = 1 + Math.floor(this.random() * 10); if (n !== a && n !== this.lastAns) break; } t = { ans: n, card: String(n), say: `${cap(NUMW[n])} sayısına zıpla!` }; }
    else { const sub = P === 'adult' && a >= 3 && this.random() < .5; if (sub) { const b = 1 + Math.floor(this.random() * Math.min(5, a)); t = { ans: a - b, card: `${a} − ${b}`, say: `Kurbağa ${LOC[a]}. ${cap(NUMW[b])} geri zıplarsa nereye gelir?` }; } else { const mx = Math.min(P === 'child' ? 4 : 6, 10 - a); if (mx < 1) { t = { ans: 0, card: '0', say: 'Kurbağa yoruldu! Sıfıra, başlangıca dön.' }; } else { const b = 1 + Math.floor(this.random() * mx); t = { ans: a + b, card: `${a} + ${b}`, say: `Kurbağa ${LOC[a]}. ${cap(NUMW[b])} ileri zıplarsa nereye gelir?` }; } } }
    this.task = t; this.lastAns = t.ans; this.ask = this.time; this.born = this.time;
    audio.say(first ? `Kurbağa zıplamaya hazır! ${t.say}` : t.say, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.hops.length) { const h = this.hops[0]; h.t = Math.min(1, h.t + dt * 2.6); if (h.t >= 1) { this.hops.shift(); this.pos = h.to; audio.sfx.splash ? audio.sfx.pop(1 + h.to * .04) : audio.sfx.pop(); if (h.cnt) audio.say(cap(NUMW[h.cnt]), true); if (!this.hops.length) this.arrived(); } }
    if (this.task && !this.hops.length && !this.ending && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; audio.say(this.profile === 'toddler' ? `${cap(NUMW[this.task.ans])} nerede? Parlayan nilüfere bak!` : 'Kurbağanın olduğu yerden zıplamaları say!', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    const t = this.task; if (this.ending || !t || this.hops.length) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1; let best = -1, bd = 1e9; for (let i = 0; i <= 10; i++) { const d = Math.hypot(ev.x - PX(i), ev.y - PY(i)); if (d < bd) { bd = d; best = i; } } if (bd > 70 * tol) return true;
    if (best === t.ans) {
      this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); this.task = null; audio.sfx.good();
      const dir = Math.sign(best - this.pos); let cnt = 0; for (let p = this.pos; p !== best; p += dir) this.hops.push({ from: p, to: p + dir, t: 0, cnt: this.profile === 'toddler' ? 0 : ++cnt });
      if (!this.hops.length) this.arrived();
    } else { this.flash = { i: best, t: this.time }; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(this.profile === 'toddler' ? `Bu ${NUMW[best]}. ${cap(NUMW[t.ans])} başka!` : `${cap(NUMW[best])} değil. Kurbağanın yerinden tek tek say!`, true); } }
    return true;
  }
  arrived() {
    this.done++; this.score += 5; this.fx.burst(PX(this.pos), PY(this.pos) - 30, { n: 16, colors: ['#ffe27a', '#ffffff', '#3ab8a8'], speed: 160, life: .5, size: 5 });
    this.later(.2, () => audio.say(['Vrak! Doğru!', 'Aferin!', 'Harika saydın!'][this.done % 3], true));
    if (this.done >= this.goal) { this.ending = true; this.later(1.8, () => { audio.sfx.cheer(); this.fx.confetti(640, 300, ['#3ab8a8', '#ffe27a', '#ff8ac0'], 80); audio.say('Bütün zıplamaları buldun! Sayı ustası kurbağa!', true); }); this.later(4.6, () => this.finish(true, 'SAYI USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.4, () => this.showBanner(`ETAP ${st}`, 'Zıpla zıpla!')); }
    this.later(1.8, () => this.newTask(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 200, ['#a8e0ff', '#d8f4ff']); g.fillRect(0, 0, W, 200);
    g.fillStyle = '#5ab84a'; g.beginPath(); g.moveTo(0, 220); for (let x = 0; x <= W; x += 40) g.lineTo(x, 190 - Math.sin(x * .008) * 20); g.lineTo(W, 220); g.fill();
    g.fillStyle = lg(g, 0, 200, 0, H, ['#3aa8b8', '#1a7a98', '#0a5a78']); g.fillRect(0, 210, W, H);
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.beginPath(); const x = (i * 197) % W, y = 260 + (i * 71) % 440; g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 6, x + 40, y); g.stroke(); }
    for (let i = 0; i < 8; i++) { const x = 60 + i * 170; for (let k = 0; k < 4; k++) { g.strokeStyle = '#4a8a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + k * 10, 226); g.lineTo(x + k * 10 - 6, 120 + (k % 2) * 30); g.stroke(); } ellipse(g, x + 10, 116, 8, 22, '#8a5a2a'); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // cetvel çizgisi
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(PX(0), 560); g.lineTo(PX(10), 560); g.stroke();
    for (let i = 0; i <= 10; i++) {
      const x = PX(i), y = PY(i) + Math.sin(t * 1.5 + i) * 3, hl = this.task && i === this.task.ans && !this.hops.length && (this.profile === 'toddler' && this.time - this.born > 4 || (this.hintT && this.time - this.hintT < 3)), bad = this.flash && this.flash.i === i && this.time - this.flash.t < .4;
      if (hl) glow(g, x, y, 80, '#ffffff', .5 + .3 * Math.sin(t * 7));
      ellipse(g, x + 4, y + 6, 50, 22, 'rgba(0,40,60,.3)');
      g.fillStyle = bad ? '#e8a03a' : lg(g, x - 50, 0, x + 50, 0, ['#3a9a3a', '#6ad84a', '#3a9a3a']); g.beginPath(); g.ellipse(x, y, 50, 22, 0, .25, TAU - .05); g.lineTo(x, y); g.closePath(); g.fill();
      if (i % 3 === 1) { circle(g, x - 22, y - 6, 9, '#ff9ac8'); circle(g, x - 22, y - 6, 4, '#ffe27a'); }
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 548); g.lineTo(x, 572); g.stroke();
      text(g, String(i), x, 604, 34, '#ffffff');
    }
    // kurbağa
    let fx = PX(this.pos), fy = PY(this.pos); if (this.hops.length) { const h = this.hops[0], e = h.t; fx = PX(h.from) + (PX(h.to) - PX(h.from)) * e; fy = PY(h.from) + (PY(h.to) - PY(h.from)) * e - Math.sin(e * Math.PI) * 90; }
    drawAnimal(g, { id: 'frog', moving: this.hops.length > 0, dir: this.hops.length && this.hops[0].to < this.hops[0].from ? -1 : 1 }, fx, fy - 18, .62, t, 1);
    // görev kartı
    if (this.task) { const k = clamp((this.time - this.born) / .3, 0, 1); g.save(); g.translate(640, 300); g.scale(k, k); rrect(g, -170, -62, 340, 110, 24, 'rgba(255,255,255,.96)', '#3ab8a8', 5); text(g, this.task.card, 0, -6, this.profile === 'toddler' ? 72 : 60, '#1a5a5a', { stroke: null, shadowBlur: 0 }); g.restore(); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#3ab8a8', 3); text(g, `GÖREV: ${this.done} / ${this.goal}`, 640, 35, 20, '#1a4a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { for (let i = 0; i < 3; i++) ellipse(g, x - s * .3 + i * s * .3, y + s * .2, s * .13, s * .06, '#5ac84a'); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(x - s * .3, y + s * .12); g.quadraticCurveTo(x - s * .15, y - s * .3, x, y + s * .12); g.stroke(); g.setLineDash([]); drawAnimal(g, { id: 'frog', moving: false, dir: 1 }, x, y + s * .02, s / 400, t, 1); }
}
register(Numline);
