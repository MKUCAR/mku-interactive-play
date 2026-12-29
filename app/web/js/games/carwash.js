// Araba Yıkama — çamurlu bir araba yıkamaya geldi. Önce çamur lekelerine basıp köpükle ov, sonra durulama
// düğmesine bas: su köpüğü akıtır, araba pırıl pırıl olur! Minik: az leke, büyük lekeler. Çocuk: daha çok leke.
// Yetişkin: küçük ve çok leke, bazıları iki kez ovulur, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { car } from './traffic.js';
import * as audio from '../core/audio.js';

const CAR = { x: 640, y: 400, s: 3.2 };
const COLS = ['#e83a3a', '#2a8aff', '#ffd02a', '#3ac85a', '#a85aff', '#ff8a1a'];
const RINSE = { x: 1130, y: 600, r: 80 };

export class CarWash extends Game {
  static meta = {
    id: 'carwash', title: 'Araba Yıkama', tagline: 'Çamur lekelerini köpükle ov, durula, araba parlasın!', category: 'Hareket',
    color: '#2ab8e8', music: 'happy', bpm: 108,
    tutorial: [
      { text: 'Çamura bas', say: 'Araba çamur içinde! Kahverengi lekelere basıp köpükle ov.' },
      { text: 'Durula', say: 'Bütün lekeler köpüklenince mavi durulama düğmesine bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 140 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.washed = 0; this.mud = []; this.rinse = -1; this.drive = -1; this.drops = [];
    this.later(.4, () => this.newCar(true));
  }
  get progress() { const tot = this.mud.length || 1; return (this.washed + this.mud.filter(m => m.hp <= 0).length / tot * .8) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { if (this.rinse >= 0 || this.drive >= 0) return []; const left = this.mud.filter(m => m.hp > 0); return left.length ? left : this.mud.length ? [RINSE] : []; }
  endSub() { return `${this.washed} araba yıkandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newCar(first) {
    if (this.ending) return;
    this.col = COLS[Math.floor(this.random() * COLS.length)]; this.kind = this.random() < .4 ? 1 : 0; this.rinse = -1; this.drive = -1; this.arrive = this.time;
    const n = { toddler: 4, child: 7, adult: 10 }[this.profile], L = (this.kind ? 150 : 120) * CAR.s, Wd = (this.kind ? 66 : 58) * CAR.s;
    this.mud = []; for (let i = 0; i < n; i++) { let p, tr = 0; do { p = { x: CAR.x + (this.random() - .5) * L * .85, y: CAR.y + (this.random() - .5) * Wd * .8 }; tr++; } while (tr < 50 && this.mud.some(m => Math.hypot(m.x - p.x, m.y - p.y) < 95)); this.mud.push({ ...p, r: { toddler: 46, child: 38, adult: 30 }[this.profile] * (.85 + this.random() * .3), hp: this.profile === 'adult' && this.random() < .35 ? 2 : 1, seed: this.random() * 9, foam: 0 }); }
    audio.say(first ? 'Çamurlu bir araba geldi! Lekelere bas, köpükle ov!' : ['Yeni araba geldi, çok çamurlu!', 'Bu araba da kirlenmiş! Hadi yıkayalım!'][this.washed % 2], true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const m of this.mud) if (m.hp <= 0) m.foam = Math.min(1, m.foam + dt * 4);
    if (this.rinse >= 0 && this.time - this.rinse < 1.6) for (let i = 0; i < 6; i++) this.drops.push({ x: CAR.x - 500 + this.random() * 1000, y: 120, vy: 600 + this.random() * 300, t: 0 });
    for (const d of this.drops) { d.y += d.vy * dt; d.t += dt; } this.drops = this.drops.filter(d => d.y < 700);
    if (this.duration && this.time >= this.duration) this.finish(this.washed >= 3, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.rinse >= 0 || this.drive >= 0 || !this.mud.length || this.time - this.arrive < .8) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, left = this.mud.filter(m => m.hp > 0);
    if (Math.hypot(ev.x - RINSE.x, ev.y - RINSE.y) < RINSE.r * tol) {
      if (left.length) { this.combo = 0; audio.sfx.soft(); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Önce kalan ${left.length} lekeyi köpükle!`, true); } return true; }
      this.rinse = this.time; audio.sfx.splash(); audio.say('Durulama! Şırıl şırıl su!', true); this.later(1.8, () => this.done()); return true;
    }
    const m = left.find(m => Math.hypot(ev.x - m.x, ev.y - m.y) < (m.r + 30) * tol);
    if (!m) return true;
    m.hp--; this.hits++; this.combo++; this.score += 8 + Math.min(8, this.combo);
    audio.sfx.splash(); this.fx.burst(m.x, m.y, { n: 14, colors: ['#ffffff', '#d8f4ff', '#bfe8ff'], speed: 160, life: .6, size: 6, gravity: -40 });
    if (m.hp > 0) { m.r *= .7; return true; }
    if (!this.mud.some(x => x.hp > 0)) { audio.sfx.good(); this.talkT = this.time; audio.say('Bütün lekeler köpüklendi! Şimdi mavi düğmeye bas, durula!', true); }
    else if (this.time - this.talkT > 3 && this.combo % 3 === 0) { this.talkT = this.time; audio.say(['Ovala ovala!', 'Köpük köpük!', 'Çok güzel temizliyorsun!'][this.combo % 3], true); }
    return true;
  }
  done() {
    this.washed++; this.score += 30; this.drive = this.time; audio.sfx.win(); this.fx.confetti(CAR.x, CAR.y - 120, ['#ffffff', '#bfe8ff', '#ffe27a'], 50);
    audio.say(['Pırıl pırıl oldu! Güle güle!', 'Tertemiz! Bip bip, teşekkürler!', 'Işıl ışıl parlıyor!'][this.washed % 3], true);
    if (this.washed >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün arabaları yıkadın! Oto yıkama ustası sensin!', true); }); this.later(5, () => this.finish(true, 'YIKAMA USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.washed / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Daha çamurlu arabalar!')); }
    this.later(2.8, () => { this.mud = []; this.newCar(false); });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#d8e4ec', '#b8c8d4']); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 64) for (let y = 0; y < H; y += 64) { g.strokeStyle = 'rgba(80,100,120,.18)'; g.lineWidth = 2; g.strokeRect(x, y, 64, 64); }
    g.fillStyle = 'rgba(60,80,100,.18)'; g.fillRect(0, 380, W, 50);
    // fırça direkleri
    for (const x of [90, 1190]) { rrect(g, x - 18, 60, 36, 560, 8, lg(g, x - 18, 0, x + 18, 0, ['#5a6a7a', '#a8b8c8', '#4a5a6a'])); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2a8aff' : '#ff5a8a'; g.beginPath(); g.ellipse(x, 140 + i * 52, 54, 22, 0, 0, TAU); g.fill(); } }
    rrect(g, 0, 0, W, 54, 0, '#3a4a5a'); for (let x = 30; x < W; x += 120) { circle(g, x, 40, 10, '#8ad0ff'); }
    text(g, 'OTO YIKAMA', 640, 27, 24, '#ffffff', { stroke: null, shadowBlur: 0 });
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    let cx = CAR.x; if (this.arrive >= 0) cx -= (1 - clamp((this.time - this.arrive) / .8, 0, 1)) * 900; if (this.drive >= 0) cx += clamp((this.time - this.drive - .6) / 1, 0, 1) * 1100;
    if (this.mud.length || this.drive >= 0) {
      const shine = this.drive >= 0;
      g.save(); g.translate(cx, CAR.y); g.scale(CAR.s, CAR.s); car(g, 0, 0, 1, this.col, t, this.kind); g.restore();
      if (shine) for (let i = 0; i < 6; i++) star(g, cx - 180 + i * 72, CAR.y - 60 + Math.sin(t * 4 + i) * 40, 10 + 4 * Math.sin(t * 8 + i), 'rgba(255,255,255,.9)');
      for (const m of this.mud) {
        const x = m.x + (cx - CAR.x), rinseK = this.rinse >= 0 ? clamp((this.time - this.rinse) / 1.4, 0, 1) : 0;
        if (m.hp > 0) { let sd = Math.floor(m.seed * 1000) + 1; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; g.fillStyle = 'rgba(110,70,30,.88)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(x + (r() - .5) * m.r, m.y + (r() - .5) * m.r, m.r * (.4 + r() * .4), m.r * (.3 + r() * .3), r() * 3, 0, TAU); g.fill(); } for (let i = 0; i < 4; i++) circle(g, x + (r() - .5) * m.r * 1.6, m.y + (r() - .5) * m.r * 1.6, 4 + r() * 5, 'rgba(90,55,20,.8)'); if (this.profile === 'toddler' && this.time - this.arrive > 5) glow(g, x, m.y, m.r * 1.6, '#ffffff', .2 + .1 * Math.sin(t * 5)); }
        else if (rinseK < 1) { g.save(); g.globalAlpha = 1 - rinseK; for (let i = 0; i < 9; i++) { const a = i * .7 + m.seed, rr = m.r * .7 * m.foam; circle(g, x + Math.cos(a) * rr, m.y + Math.sin(a) * rr * .7 + rinseK * 60, (10 + (i % 3) * 5) * m.foam, rg(g, x + Math.cos(a) * rr - 4, m.y + Math.sin(a) * rr * .7 - 4, 1, x + Math.cos(a) * rr, m.y + Math.sin(a) * rr * .7, 18, ['#ffffff', '#e8f4ff', '#b8d8f0'])); } g.restore(); }
      }
    }
    g.strokeStyle = 'rgba(150,210,255,.7)'; g.lineWidth = 3; for (const d of this.drops) { g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x, d.y + 18); g.stroke(); }
    // durulama düğmesi
    const ready = this.mud.length && !this.mud.some(m => m.hp > 0) && this.rinse < 0;
    if (ready) glow(g, RINSE.x, RINSE.y, 140, '#5ac8ff', .5 + .25 * Math.sin(t * 6));
    circle(g, RINSE.x, RINSE.y + 8, RINSE.r, '#1a4a7a'); circle(g, RINSE.x, RINSE.y, RINSE.r, rg(g, RINSE.x - 20, RINSE.y - 24, 4, RINSE.x, RINSE.y, RINSE.r, ready ? ['#c8f0ff', '#3aa8ff', '#1a6ac8'] : ['#c8d4e0', '#8a9aaa', '#5a6a7a']));
    for (const dx of [-22, 0, 22]) { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(RINSE.x + dx, RINSE.y - 28); g.quadraticCurveTo(RINSE.x + dx + 12, RINSE.y - 4, RINSE.x + dx, RINSE.y + 4); g.quadraticCurveTo(RINSE.x + dx - 12, RINSE.y - 4, RINSE.x + dx, RINSE.y - 28); g.fill(); }
    text(g, 'DURULA', RINSE.x, RINSE.y + 34, 18, '#ffffff', { stroke: 'rgba(0,30,60,.7)', shadowBlur: 0 });
    vignette(g, .12, 480);
    if (this.status === 'running' || this.status === 'countdown') { const left = this.mud.filter(m => m.hp > 0).length; rrect(g, 440, 70, 400, 56, 28, 'rgba(255,255,255,.94)', '#2ab8e8', 4); text(g, this.drive >= 0 ? `PIRIL PIRIL! ${this.washed} / ${this.goal}` : left ? `LEKE: ${left}  ·  ARABA ${this.washed + 1}/${this.goal}` : 'ŞİMDİ DURULA!', 640, 98, 21, '#0a4a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s / 160, s / 160); car(g, 0, 0, 1, '#2a8aff', t, 0); g.restore(); for (let i = 0; i < 5; i++) circle(g, x - s * .2 + i * s * .1, y - s * .12 + (i % 2) * s * .06, s * .06, '#ffffff'); }
}
register(CarWash);
