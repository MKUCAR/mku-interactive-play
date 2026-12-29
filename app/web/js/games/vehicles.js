// Taşıtlar Nereye? — ortada bir taşıt belirir: araba, gemi, uçak, helikopter, tren, denizaltı, balon...
// Gökyüzü, deniz ya da yol: taşıtın gittiği yere bas, taşıt oraya gidip yolculuğa başlar. Minik: 3 bölge, belirgin taşıtlar,
// doğru bölge 5 sn sonra parlar. Çocuk: daha çok taşıt ("Denizaltı nerede gider?"). Yetişkin: hızlı tur, yanlış seçim puan düşürür.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { car } from './traffic.js';
import * as audio from '../core/audio.js';

const ZONES = { sky: { n: 'gökyüzü', y0: 0, y1: 250, cy: 150 }, sea: { n: 'deniz', y0: 250, y1: 470, cy: 380 }, road: { n: 'yol', y0: 470, y1: 720, cy: 590 } };
const VH = [
  { k: 'plane', n: 'Uçak', z: 'sky', easy: 1 }, { k: 'heli', n: 'Helikopter', z: 'sky', easy: 0 }, { k: 'balloon', n: 'Sıcak hava balonu', z: 'sky', easy: 0 },
  { k: 'ship', n: 'Gemi', z: 'sea', easy: 1 }, { k: 'sail', n: 'Yelkenli', z: 'sea', easy: 0 }, { k: 'sub', n: 'Denizaltı', z: 'sea', easy: 0 },
  { k: 'car', n: 'Araba', z: 'road', easy: 1 }, { k: 'bus', n: 'Otobüs', z: 'road', easy: 1 }, { k: 'bike', n: 'Bisiklet', z: 'road', easy: 0 },
];

export function vehicle(g, k, x, y, s, t, dir = 1) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  if (k === 'plane') { ellipse(g, 0, 0, 70, 16, lg(g, 0, -16, 0, 16, ['#ffffff', '#d8dce8', '#a8b0c0'])); g.fillStyle = '#e83a3a'; g.beginPath(); g.moveTo(-10, 0); g.lineTo(-30, 46); g.lineTo(-6, 46); g.lineTo(20, 0); g.fill(); g.beginPath(); g.moveTo(-10, 0); g.lineTo(-24, -34); g.lineTo(-6, -34); g.lineTo(12, 0); g.fill(); g.beginPath(); g.moveTo(-56, -4); g.lineTo(-74, -34); g.lineTo(-62, -34); g.lineTo(-44, -6); g.fill(); for (let i = 0; i < 5; i++) circle(g, 30 - i * 14, -4, 3.5, '#3a8ae8'); ellipse(g, 58, -2, 10, 8, '#3a8ae8'); }
  else if (k === 'heli') { ellipse(g, 0, 0, 42, 28, rg(g, -8, -10, 3, 0, 0, 44, ['#ffe080', '#ffb020', '#c87a10'])); ellipse(g, 18, -4, 18, 14, '#8ad0ff'); rrect(g, -80, -6, 50, 10, 4, '#ffb020'); g.fillStyle = '#5a5e6a'; g.fillRect(-4, -36, 8, 10); const r = Math.sin(t * 30) * 80; g.fillRect(-r, -40, r * 2 || 2, 5); g.fillRect(-30, 34, 70, 5); g.fillRect(-20, 24, 4, 12); g.fillRect(20, 24, 4, 12); circle(g, -80, 0, 14, null, 'rgba(90,94,106,.6)', 3); }
  else if (k === 'balloon') { circle(g, 0, -30, 52, rg(g, -16, -48, 4, 0, -30, 54, ['#ffb0b0', '#ff3a4a', '#a81a2a'])); for (const d of [-26, 0, 26]) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 5; g.beginPath(); g.ellipse(d * .7, -30, Math.abs(d) * .6 + 6, 52, 0, 0, TAU); g.stroke(); } g.strokeStyle = '#6a4a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-26, 12); g.lineTo(-14, 38); g.moveTo(26, 12); g.lineTo(14, 38); g.stroke(); rrect(g, -16, 36, 32, 22, 4, '#a8743a'); }
  else if (k === 'ship') { g.fillStyle = '#e83a3a'; g.beginPath(); g.moveTo(-80, 0); g.lineTo(80, 0); g.lineTo(62, 28); g.lineTo(-66, 28); g.closePath(); g.fill(); rrect(g, -50, -30, 90, 30, 4, '#ffffff'); for (let i = 0; i < 5; i++) circle(g, -38 + i * 18, -15, 4, '#3a8ae8'); rrect(g, 10, -60, 20, 30, 3, '#2a2e38'); rrect(g, 10, -60, 20, 8, 2, '#e83a3a'); }
  else if (k === 'sail') { g.fillStyle = '#8a5a2a'; g.beginPath(); g.moveTo(-60, 0); g.lineTo(60, 0); g.lineTo(44, 22); g.lineTo(-46, 22); g.closePath(); g.fill(); g.fillStyle = '#5a3a1a'; g.fillRect(-3, -90, 6, 90); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(4, -86); g.quadraticCurveTo(50, -40, 50, -6); g.lineTo(4, -6); g.fill(); g.fillStyle = '#ffd02a'; g.beginPath(); g.moveTo(-4, -70); g.quadraticCurveTo(-36, -36, -40, -6); g.lineTo(-4, -6); g.fill(); }
  else if (k === 'sub') { ellipse(g, 0, 0, 76, 26, lg(g, 0, -26, 0, 26, ['#ffe060', '#ffc020', '#c88a10'])); rrect(g, -14, -46, 34, 24, 8, '#ffc020'); g.fillStyle = '#5a5e6a'; g.fillRect(4, -64, 5, 20); g.fillRect(4, -64, 16, 5); for (let i = 0; i < 3; i++) circle(g, -30 + i * 26, 0, 8, '#8ad0ff', '#c88a10', 3); g.fillStyle = '#c88a10'; g.beginPath(); g.moveTo(-74, 0); g.lineTo(-96, -18); g.lineTo(-96, 18); g.fill(); }
  else if (k === 'car') { car(g, 0, 0, 1, '#2a8aff', t, 0); }
  else if (k === 'bus') { rrect(g, -80, -46, 160, 70, 12, lg(g, 0, -46, 0, 24, ['#ffe060', '#ffc020'])); for (let i = 0; i < 5; i++) rrect(g, -70 + i * 28, -38, 22, 24, 4, '#8ad0ff'); rrect(g, -80, 2, 160, 6, 0, '#e8502a'); for (const d of [-48, 48]) { circle(g, d, 26, 15, '#2a2e38'); circle(g, d, 26, 6, '#a8acb8'); } }
  else if (k === 'bike') { g.strokeStyle = '#2a2e38'; g.lineWidth = 5; for (const d of [-36, 36]) { circle(g, d, 14, 24, null, '#2a2e38', 5); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 4; g.lineWidth = 1.5; g.beginPath(); g.moveTo(d, 14); g.lineTo(d + Math.cos(a) * 22, 14 + Math.sin(a) * 22); g.stroke(); } } g.strokeStyle = '#e83a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(-36, 14); g.lineTo(-6, -20); g.lineTo(28, -20); g.lineTo(36, 14); g.moveTo(-6, -20); g.lineTo(0, 14); g.lineTo(-36, 14); g.moveTo(28, -20); g.lineTo(24, -34); g.stroke(); rrect(g, -18, -30, 24, 6, 3, '#2a2e38'); }
  g.restore();
}

export class Vehicles extends Game {
  static meta = {
    id: 'vehicles', title: 'Taşıtlar Nereye?', tagline: 'Uçak gökyüzünde, gemi denizde! Taşıtı yerine gönder.', category: 'Eğitim',
    color: '#2a8aff', music: 'drive', bpm: 100,
    tutorial: [
      { text: 'Taşıta bak', say: 'Ortada bir taşıt var. Bu taşıt nerede gider?' },
      { text: 'Doğru yere bas', say: 'Gökyüzü, deniz ya da yol: taşıtın gittiği yere bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 9, adult: 14 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cur = null; this.go = null; this.prev = null; this.away = [];
    this.zones = Object.entries(ZONES).map(([k, z]) => ({ k, ...z, x: 960, y: z.cy }));
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.cur && !this.go ? [this.zones.find(z => z.k === this.cur.v.z)] : this.zones; }
  endSub() { return `${this.hits} taşıt yola çıktı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() {
    if (this.ending) return;
    const pool = this.profile === 'toddler' ? VH.filter(v => v.easy) : VH;
    let v; do { v = pool[Math.floor(this.random() * pool.length)]; } while (v === this.prev); this.prev = v;
    this.cur = { v, born: this.time, askT: this.time }; this.go = null;
    audio.say(`${v.n} nerede gider?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.go) this.go.t = Math.min(1, this.go.t + dt * 1.2);
    for (const a of this.away) a.x += a.vx * dt; this.away = this.away.filter(a => a.x > -200 && a.x < W + 200);
    if (this.cur && !this.go && !this.ending && this.time - this.cur.askT > 9) { this.cur.askT = this.time; audio.say(`${this.cur.v.n} uçar mı, yüzer mi, yolda mı gider?`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.go) return true;
    if (Math.hypot(ev.x - 640, ev.y - 360) < 70) return true;
    const z = this.zones.find(z => ev.y >= z.y0 && ev.y < z.y1);
    if (!z) return true;
    if (z.k !== this.cur.v.z) {
      z.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${this.cur.v.n} ${z.n === 'gökyüzü' ? 'gökyüzünde' : z.n === 'deniz' ? 'denizde' : 'yolda'} gitmez. Bir daha düşün!`, true); }
      return true;
    }
    this.go = { z, t: 0, ex: ev.x }; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); audio.sfx.whoosh();
    const v = this.cur.v; this.later(.9, () => { this.away.push({ k: v.k, x: 640, y: z.cy + (v.k === 'sub' ? 40 : v.k === 'balloon' ? 0 : 10), vx: (this.random() < .5 ? -1 : 1) * 220 }); audio.say(`${v.n} ${z.k === 'sky' ? 'gökyüzünde uçar' : z.k === 'sea' ? (v.k === 'sub' ? 'denizin altında yüzer' : 'denizde yüzer') : 'yolda gider'}! Aferin!`, true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün taşıtlar yola çıktı! İyi yolculuklar!', true); }); this.later(5, () => this.finish(true, 'YOLCULUK USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.8, () => this.showBanner(`ETAP ${st}`, 'Yeni taşıtlar!')); }
    this.later(2.6, () => this.next());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 250, ['#5ab8ff', '#bfe8ff']); g.fillRect(0, 0, W, 250);
    for (const [x, y, s] of [[160, 70, 1], [520, 50, .8], [1050, 90, 1.1]]) for (const [dx, dy, r] of [[-40, 6, 26], [0, -8, 36], [40, 6, 26]]) circle(g, x + dx * s, y + dy * s, r * s, 'rgba(255,255,255,.9)');
    g.fillStyle = lg(g, 0, 250, 0, 470, ['#2ab0e0', '#0a6aa8', '#084a80']); g.fillRect(0, 250, W, 220);
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; const x = (i * 97) % W, y = 270 + (i * 53) % 180; g.beginPath(); g.arc(x, y, 14, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    g.fillStyle = '#e8d098'; g.fillRect(0, 462, W, 24);
    g.fillStyle = lg(g, 0, 486, 0, H, ['#5a5e68', '#3a3e48']); g.fillRect(0, 486, W, H - 486);
    for (let x = 0; x < W; x += 90) rrect(g, x + 10, 596, 50, 8, 3, '#ffd02a');
    g.fillStyle = '#6ac84a'; g.fillRect(0, 690, W, 30);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const z of this.zones) {
      const sh = z.shake ? Math.sin(t * 50) * 6 * z.shake : 0; if (z.shake) z.shake = Math.max(0, z.shake - .03);
      if (z.shake) { g.fillStyle = `rgba(255,60,60,${.25 * z.shake})`; g.fillRect(0, z.y0, W, z.y1 - z.y0); }
      if (this.profile === 'toddler' && this.cur && !this.go && z.k === this.cur.v.z && this.time - this.cur.born > 5) { g.fillStyle = `rgba(255,255,255,${.15 + .1 * Math.sin(t * 5)})`; g.fillRect(0, z.y0, W, z.y1 - z.y0); }
      rrect(g, 30 + sh, z.cy - 22, 170, 44, 22, 'rgba(255,255,255,.88)'); text(g, z.n.toLocaleUpperCase('tr-TR'), 115 + sh, z.cy, 22, z.k === 'sky' ? '#1a5a9a' : z.k === 'sea' ? '#0a3a6a' : '#2a2e38', { stroke: null, shadowBlur: 0 });
    }
    for (const a of this.away) { if (a.k === 'sub') { g.save(); g.globalAlpha = .7; } vehicle(g, a.k, a.x, a.y + Math.sin(t * 3 + a.x * .01) * 4, .9, t, a.vx > 0 ? 1 : -1); if (a.k === 'sub') g.restore(); }
    if (this.cur) {
      let x = 640, y = 360, s = clamp((this.time - this.cur.born) / .4, 0, 1) * 1.2;
      if (this.go) { const k = this.go.t, e = k * k * (3 - 2 * k); y = 360 + (this.go.z.cy - 360) * e; s = 1.2 - .3 * e; if (k >= .75) s = 0; }
      if (s > 0) { if (!this.go) { circle(g, 640, 360, 105, 'rgba(255,255,255,.9)', '#2a8aff', 5); glow(g, 640, 360, 140, '#ffffff', .3); } vehicle(g, this.cur.v.k, x, y, s * (this.go ? 1 : .9), t, 1); }
      if (!this.go) text(g, this.cur.v.n.toLocaleUpperCase('tr-TR'), 640, 482, 24, '#ffffff', { stroke: 'rgba(0,30,60,.85)', shadowBlur: 0 });
    }
    vignette(g, .15, 460);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 16, 250, 54, 27, 'rgba(255,255,255,.94)', '#2a8aff', 4); text(g, `TAŞIT: ${this.hits} / ${this.goal}`, 1135, 43, 20, '#1a3a7a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { vehicle(g, 'plane', x, y - s * .15, s / 260, t); vehicle(g, 'ship', x, y + s * .2, s / 300, t); }
}
register(Vehicles);
