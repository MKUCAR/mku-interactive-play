// Kurbağa ile Sinek — gölün ortasında nilüferin üstünde aç bir kurbağa. Etrafta sinekler, arılar ve uğur böcekleri uçuşur.
// Sineğe bas: kurbağa dilini uzatıp yakalar! Minik: yavaş sinekler, her şey yakalanır. Çocuk: arılara basma (arı sokar!).
// Yetişkin: hızlı sinekler, ses bir renk ister ("Mavi sinekleri yakala!"), yanlış böcek puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { ANIMALS, drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const FROG = { x: 640, y: 560 };
const FC = [{ n: 'mavi', c: '#3a8aff' }, { n: 'yeşil', c: '#3ac85a' }, { n: 'mor', c: '#a85aff' }];

function bug(g, b, t) {
  g.save(); g.translate(b.x, b.y); g.scale(b.vx < 0 ? -1 : 1, 1);
  const f = Math.sin(t * 50 + b.ph) * .5 + .5;
  if (b.k === 'bee') { ellipse(g, 0, 0, 22, 15, '#ffd02a'); g.fillStyle = '#2a1a0a'; for (const d of [-7, 3]) g.fillRect(d, -14, 5, 28); g.fillStyle = '#2a1a0a'; g.beginPath(); g.moveTo(-22, 0); g.lineTo(-30, -3); g.lineTo(-30, 3); g.fill(); circle(g, 16, -3, 3, '#ffffff'); circle(g, 17, -3, 1.6, '#1a1a1a'); }
  else if (b.k === 'lady') { circle(g, 0, 0, 16, '#e8202a'); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-2, -16); g.lineTo(-2, 16); g.stroke(); for (const [dx, dy] of [[-8, -6], [6, -7], [-9, 6], [7, 6]]) circle(g, dx, dy, 3.5, '#1a1a1a'); circle(g, 14, 0, 7, '#1a1a1a'); }
  else { ellipse(g, 0, 0, 16, 10, rg(g, -4, -4, 1, 0, 0, 16, [shade(b.c, .3), b.c, shade(b.c, -.4)])); circle(g, 12, -2, 6, '#2a1a1a'); circle(g, 14, -4, 3, '#ff3a3a'); }
  g.fillStyle = 'rgba(220,240,255,.7)'; g.strokeStyle = 'rgba(120,140,170,.6)'; g.lineWidth = 1;
  for (const d of [-1, 1]) { g.save(); g.rotate(d * (.4 + f * .5)); g.beginPath(); g.ellipse(-2, -14 * 1, 13, 7, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); }
  g.restore();
}

export class Flies extends Game {
  static meta = {
    id: 'flies', title: 'Kurbağa ile Sinek', tagline: 'Sineklere bas, kurbağa diliyle yakalasın! Arılara dikkat!', category: 'Hareket',
    color: '#3ac85a', music: 'happy', bpm: 110,
    tutorial: [
      { text: 'Kurbağa acıktı', say: 'Nilüferdeki kurbağa çok acıktı! Etrafta sinekler uçuyor.' },
      { text: 'Sineğe bas', say: 'Sineğin üstüne bas, kurbağa diliyle yakalasın! Arılara dokunma, sokar!' },
    ],
  };
  setup() {
    this.goal = { toddler: 15, child: 20, adult: 28 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.bugs = []; this.tongue = null; this.spawnT = this.time + .6; this.want = null; this.wn = 0; this.belly = 0;
    this.later(.4, () => { if (this.profile === 'adult') this.pickWant(); else audio.say('Kurbağa acıktı! Sinekleri yakala!', true); });
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { return this.bugs.filter(b => !b.caught && this.good(b)).concat(this.bugs.filter(b => !b.caught && !this.good(b))); }
  good(b) { return b.k === 'fly' && (!this.want || b.col === this.want) || (this.profile === 'toddler' && b.k !== 'bee'); }
  endSub() { return `${this.hits} sinek yakalandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  pickWant() { let w; do { w = FC[Math.floor(this.random() * FC.length)]; } while (w === this.want); this.want = w; this.wn = 0; audio.say(`${w.n[0].toLocaleUpperCase('tr-TR') + w.n.slice(1)} sinekleri yakala!`, true); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.status !== 'running') return;
    const P = this.profile;
    if (this.time > this.spawnT && !this.ending && this.bugs.length < { toddler: 5, child: 7, adult: 8 }[P]) {
      this.spawnT = this.time + { toddler: 1.1, child: .8, adult: .6 }[P];
      const r = this.random(), k = P === 'toddler' ? (r < .85 ? 'fly' : 'lady') : r < .62 ? 'fly' : r < .85 ? 'bee' : 'lady';
      const side = this.random() < .5 ? -1 : 1, sp = { toddler: 90, child: 140, adult: 200 }[P] * (.8 + this.random() * .4);
      this.bugs.push({ k, x: side < 0 ? -40 : W + 40, y: 120 + this.random() * 300, vx: -side * sp, vy: 0, ph: this.random() * 9, col: k === 'fly' ? FC[Math.floor(this.random() * FC.length)] : null, c: '#3a3a5a' });
      const nb = this.bugs[this.bugs.length - 1]; if (nb.col) nb.c = nb.col.c;
    }
    for (const b of this.bugs) { if (b.caught) continue; b.x += b.vx * dt; b.y += Math.sin(this.time * 3 + b.ph) * 60 * dt; }
    this.bugs = this.bugs.filter(b => !b.caught && b.x > -80 && b.x < W + 80 || (b.caught && this.tongue && this.tongue.b === b));
    if (this.tongue) { this.tongue.t += dt * 3.2; if (this.tongue.t >= 1) { this.bugs = this.bugs.filter(b => b !== this.tongue.b); this.tongue = null; this.belly = this.time; audio.sfx.jump?.(); } }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.tongue) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, b = this.bugs.find(b => !b.caught && Math.hypot(ev.x - b.x, ev.y - b.y) < 60 * tol);
    if (!b) return true;
    if (!this.good(b)) {
      b.vx *= 1.6; this.combo = 0; audio.sfx.bonk(); if (this.profile !== 'toddler') { this.misses++; this.score = Math.max(0, this.score - (this.profile === 'adult' ? 5 : 0)); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(b.k === 'bee' ? 'Vızzz! Arı sokar, ona dokunma!' : b.k === 'lady' ? 'Uğur böceği bizim dostumuz, onu yemeyelim!' : `O ${b.col.n} sinek. ${this.want.n[0].toLocaleUpperCase('tr-TR') + this.want.n.slice(1)} olanları yakala!`, true); }
      return true;
    }
    b.caught = true; this.tongue = { b, t: 0 }; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo); audio.sfx.whoosh();
    if (this.want && ++this.wn >= 5) this.later(.8, () => !this.ending && this.pickWant());
    if (this.hits >= this.goal) { this.ending = true; this.later(.8, () => { audio.sfx.cheer(); audio.say('Kurbağanın karnı doydu! Vırak vırak, teşekkürler!', true); }); this.later(3.4, () => this.finish(true, 'SİNEK AVCISI!')); return true; }
    if (this.time - this.talkT > 4 && this.combo % 4 === 0) { this.talkT = this.time; audio.say(['Hap! Yakaladı!', 'Vırak! Çok lezzetli!', 'Süper av!'][this.combo % 3], true); }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Sinekler hızlanıyor!'); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 330, ['#8ad0ff', '#d8f0ff']); g.fillRect(0, 0, W, 330); g.fillStyle = '#3a8a3a'; g.fillRect(0, 300, W, 24);
    let sd = 41; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 18; i++) circle(g, r() * W, 290 + r() * 30, 50 + r() * 50, `rgba(${50 + r() * 30},${130 + r() * 40},${50 + r() * 20},1)`);
    g.fillStyle = lg(g, 0, 320, 0, H, ['#3a8ab0', '#1a5a80', '#0a3a5a']); g.fillRect(0, 320, W, H - 320);
    for (let i = 0; i < 50; i++) { g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; const x = r() * W, y = 340 + r() * 370; g.beginPath(); g.ellipse(x, y, 20 + r() * 30, 4, 0, 0, TAU); g.stroke(); }
    for (let i = 0; i < 7; i++) { const x = 80 + r() * 1120, y = 380 + r() * 300; if (Math.hypot(x - FROG.x, y - FROG.y) < 200) continue; g.fillStyle = '#3a9a3a'; g.beginPath(); g.ellipse(x, y, 50, 22, 0, .3, TAU); g.lineTo(x, y); g.fill(); }
    for (let i = 0; i < 14; i++) { const x = r() < .5 ? r() * 200 : W - r() * 200; g.strokeStyle = '#4a7a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 330); g.lineTo(x + (r() - .5) * 20, 200 + r() * 60); g.stroke(); rrect(g, x - 6, 200 + r() * 40, 12, 40, 6, '#6a4020'); }
    // nilüfer
    g.fillStyle = '#4ab84a'; g.beginPath(); g.ellipse(FROG.x, FROG.y + 50, 150, 46, 0, .25, TAU - .05); g.lineTo(FROG.x, FROG.y + 50); g.fill();
    g.strokeStyle = 'rgba(30,90,30,.5)'; g.lineWidth = 2; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.moveTo(FROG.x, FROG.y + 50); g.lineTo(FROG.x + Math.cos(a) * 140, FROG.y + 50 + Math.sin(a) * 42); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const chew = this.time - this.belly < .6;
    const frog = ANIMALS.find(a => a.id === 'frog');
    drawAnimal(g, { id: 'frog', moving: false, dir: 1 }, FROG.x, FROG.y, 2.6, t, chew ? 1 : 0);
    if (this.tongue) {
      const b = this.tongue.b, k = this.tongue.t, ext = k < .5 ? k * 2 : 2 - k * 2, mx = FROG.x + 40, my = FROG.y - 36;
      const ex = mx + (b.x - mx) * ext, ey = my + (b.y - my) * ext; if (k >= .5) { b.x = ex; b.y = ey; }
      g.strokeStyle = '#ff5a7a'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx, my); g.lineTo(ex, ey); g.stroke(); circle(g, ex, ey, 11, '#ff3a6a');
    }
    for (const b of this.bugs) { if (this.want && b.k === 'fly' && b.col === this.want) glow(g, b.x, b.y, 40, b.c, .35); bug(g, b, t); }
    vignette(g, .18, 440);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 58, 29, 'rgba(255,255,255,.94)', this.want ? this.want.c : '#3ac85a', 5); text(g, this.want ? `${this.want.n.toLocaleUpperCase('tr-TR')} SİNEKLER  ${this.hits}/${this.goal}` : `SİNEK: ${this.hits} / ${this.goal}`, 640, 45, 22, '#1a4a2a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { drawAnimal(g, { id: 'frog', moving: false }, x - s * .08, y + s * .12, s / 110, t); bug(g, { k: 'fly', x: x + s * .25, y: y - s * .22, vx: 1, ph: 0, c: '#3a8aff' }, t); }
}
register(Flies);
