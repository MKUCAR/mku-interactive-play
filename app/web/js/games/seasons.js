// Mevsimler — ortada bir şey belirir: kardan adam, çiçek, dondurma, sarı yaprak... Hangi mevsime ait? Alttaki mevsim
// ağaçlarından doğrusuna bas! Minik: 2 mevsim, doğrusu parlar. Çocuk: 4 mevsim. Yetişkin: 4 mevsim, daha ince ipuçları
// (kiraz, kestane, kızak...), yanlış puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const SE = {
  winter: { n: 'kış', N: 'KIŞ', sky: ['#a8c8e8', '#e8f0f8'], ground: '#f4f8ff', leaf: null, c: '#5a9ad8' },
  spring: { n: 'ilkbahar', N: 'İLKBAHAR', sky: ['#8ad0ff', '#d8f4ff'], ground: '#8ad86a', leaf: '#ffb0d0', c: '#ff7ab0' },
  summer: { n: 'yaz', N: 'YAZ', sky: ['#3aa8ff', '#b8e8ff'], ground: '#5ac84a', leaf: '#2a9a3a', c: '#ffb020' },
  autumn: { n: 'sonbahar', N: 'SONBAHAR', sky: ['#c8b898', '#f0e4c8'], ground: '#b8a060', leaf: '#e8801a', c: '#c86a1a' },
};
const KEYS = ['winter', 'spring', 'summer', 'autumn'];
const THINGS = [
  { k: 'snowman', s: 'winter', n: 'Kardan adam' }, { k: 'mitten', s: 'winter', n: 'Eldiven' }, { k: 'sled', s: 'winter', n: 'Kızak', hard: 1 },
  { k: 'flower', s: 'spring', n: 'Lale' }, { k: 'chick', s: 'spring', n: 'Civciv' }, { k: 'blossom', s: 'spring', n: 'Kiraz çiçeği', hard: 1 },
  { k: 'icecream', s: 'summer', n: 'Dondurma' }, { k: 'ball', s: 'summer', n: 'Deniz topu' }, { k: 'watermelon', s: 'summer', n: 'Karpuz', hard: 1 },
  { k: 'leaf', s: 'autumn', n: 'Sarı yaprak' }, { k: 'mushroom', s: 'autumn', n: 'Mantar' }, { k: 'chestnut', s: 'autumn', n: 'Kestane', hard: 1 },
];
const CENTER = { x: 640, y: 205 };

function tree(g, key, x, y, s, t) {
  const S = SE[key]; g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = lg(g, -12, 0, 12, 0, ['#6a4a2a', '#8a6a4a', '#5a3a1a']); g.beginPath(); g.moveTo(-12, 0); g.lineTo(-8, -90); g.lineTo(8, -90); g.lineTo(12, 0); g.fill();
  g.strokeStyle = '#6a4a2a'; g.lineWidth = 6; g.lineCap = 'round'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -70); g.lineTo(d * 40, -120); g.stroke(); }
  if (key === 'winter') { for (const [dx, dy] of [[-40, -122], [40, -122], [0, -96]]) ellipse(g, dx, dy, 22, 8, '#ffffff'); for (let i = 0; i < 8; i++) circle(g, -60 + ((i * 37 + t * 20) % 120), -150 + ((i * 53 + t * 30) % 160), 3, 'rgba(255,255,255,.9)'); }
  else { let sd = key.length * 77; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) { const a = r() * TAU, rr = r() * 50; circle(g, Math.cos(a) * rr, -130 + Math.sin(a) * rr * .7, 34, shade(key === 'spring' ? '#7ad06a' : S.leaf, (r() - .5) * .3)); }
    if (key === 'spring') for (let i = 0; i < 14; i++) circle(g, -55 + r() * 110, -170 + r() * 80, 6, '#ffc0d8');
    if (key === 'summer') for (let i = 0; i < 5; i++) circle(g, -45 + r() * 90, -160 + r() * 70, 8, '#e83a3a');
    if (key === 'autumn') for (let i = 0; i < 4; i++) { const ly = (t * 40 + i * 50) % 120; ellipse(g, -40 + i * 26 + Math.sin(t * 2 + i) * 10, -80 + ly, 7, 4, ['#e8a01a', '#c84a1a', '#f0c02a', '#a86a1a'][i], t + i); } }
  g.restore();
}
function thing(g, k, x, y, s, t) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (k === 'snowman') { for (const [yy, r] of [[50, 50], [-20, 38], [-78, 28]]) circle(g, 0, yy, r, rg(g, -r * .3, yy - r * .3, 2, 0, yy, r, ['#ffffff', '#e8f0f8', '#b8c8d8'])); circle(g, -9, -84, 4, '#1a1a1a'); circle(g, 9, -84, 4, '#1a1a1a'); g.fillStyle = '#ff8a1a'; g.beginPath(); g.moveTo(0, -78); g.lineTo(24, -74); g.lineTo(0, -70); g.fill(); rrect(g, -38, -54, 76, 12, 6, '#e83a3a'); rrect(g, -26, -130, 52, 30, 4, '#2a2a2a'); rrect(g, -36, -104, 72, 8, 3, '#2a2a2a'); for (const yy of [-24, -6, 34]) circle(g, 0, yy, 4, '#2a2a2a'); }
  else if (k === 'mitten') { g.fillStyle = lg(g, -40, -60, 40, 60, ['#ff6a6a', '#c81a2a']); g.beginPath(); g.moveTo(-34, 60); g.lineTo(-38, -10); g.quadraticCurveTo(-36, -64, 4, -64); g.quadraticCurveTo(40, -64, 40, -10); g.lineTo(36, 60); g.fill(); g.beginPath(); g.ellipse(-46, -4, 14, 26, -.5, 0, TAU); g.fill(); rrect(g, -40, 50, 80, 26, 8, '#ffffff'); for (let i = 0; i < 3; i++) star(g, -16 + i * 16, -10, 7, '#ffffff', 6, .4); }
  else if (k === 'sled') { g.strokeStyle = '#8a8a9a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-80, 30); g.lineTo(70, 30); g.quadraticCurveTo(96, 30, 92, 6); g.stroke(); for (const d of [-50, 0, 50]) { g.beginPath(); g.moveTo(d, 30); g.lineTo(d, 6); g.stroke(); } rrect(g, -80, -16, 160, 24, 8, lg(g, 0, -16, 0, 8, ['#e83a3a', '#a81a1a'])); g.strokeStyle = '#e8c88a'; g.lineWidth = 3; g.beginPath(); g.moveTo(80, -4); g.quadraticCurveTo(110, -40, 100, -70); g.stroke(); }
  else if (k === 'flower') { g.strokeStyle = '#3a9a3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 80); g.lineTo(0, -10); g.stroke(); g.fillStyle = '#4ab84a'; g.beginPath(); g.ellipse(-20, 40, 12, 34, -.5, 0, TAU); g.fill(); g.fillStyle = lg(g, 0, -70, 0, 0, ['#ff8ab0', '#e83a6a']); g.beginPath(); g.moveTo(-30, -50); g.lineTo(-16, -70); g.lineTo(0, -50); g.lineTo(16, -70); g.lineTo(30, -50); g.quadraticCurveTo(30, -4, 0, -4); g.quadraticCurveTo(-30, -4, -30, -50); g.fill(); }
  else if (k === 'chick') { circle(g, 0, 20, 46, rg(g, -14, 6, 4, 0, 20, 48, ['#fff6a0', '#ffd82a', '#e8b010'])); circle(g, 0, -38, 32, rg(g, -10, -48, 3, 0, -38, 34, ['#fff6a0', '#ffd82a'])); circle(g, -10, -42, 5, '#1a1a1a'); circle(g, 10, -42, 5, '#1a1a1a'); g.fillStyle = '#ff8a1a'; g.beginPath(); g.moveTo(-8, -30); g.lineTo(8, -30); g.lineTo(0, -18); g.fill(); g.fillStyle = '#f0c010'; g.beginPath(); g.ellipse(36, 16, 14, 24, .5, 0, TAU); g.fill(); }
  else if (k === 'blossom') { g.strokeStyle = '#6a4a2a'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(-80, 50); g.quadraticCurveTo(0, 10, 80, -40); g.stroke(); for (const [cx, cy] of [[-40, 22], [10, 0], [52, -22], [-10, 36]]) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; circle(g, cx + Math.cos(a) * 12, cy - 16 + Math.sin(a) * 12, 10, '#ffd0e0'); } circle(g, cx, cy - 16, 6, '#ff6a9a'); } }
  else if (k === 'icecream') { g.fillStyle = lg(g, -30, 0, 30, 0, ['#d89a50', '#f0c070', '#c88a40']); g.beginPath(); g.moveTo(-34, -10); g.lineTo(34, -10); g.lineTo(0, 80); g.fill(); for (const [yy, c] of [[-28, '#ffb0c8'], [-66, '#fff4d8']]) circle(g, 0, yy, 34, rg(g, -10, yy - 12, 2, 0, yy, 36, ['#ffffff', c, shade(c, -.2)])); circle(g, 0, -104, 10, '#e83a3a'); }
  else if (k === 'ball') { circle(g, 0, 0, 64, '#ffffff'); for (let i = 0; i < 6; i++) { g.fillStyle = ['#e83a3a', '#ffd02a', '#2a8aff', '#3ac85a', '#ff8a1a', '#a85aff'][i]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 64, i / 6 * TAU, (i + .5) / 6 * TAU); g.fill(); } circle(g, 0, 0, 14, '#ffffff'); circle(g, -22, -26, 12, 'rgba(255,255,255,.6)'); }
  else if (k === 'watermelon') { g.fillStyle = '#2a8a3a'; g.beginPath(); g.arc(0, -20, 80, 0, Math.PI); g.fill(); g.fillStyle = '#e8f8d8'; g.beginPath(); g.arc(0, -20, 70, 0, Math.PI); g.fill(); g.fillStyle = '#ff4a5a'; g.beginPath(); g.arc(0, -20, 62, 0, Math.PI); g.fill(); for (let i = 0; i < 7; i++) { const a = .3 + i * .4; ellipse(g, Math.cos(a) * 38, -20 + Math.sin(a) * 34, 3, 6, '#1a1a1a', a); } }
  else if (k === 'leaf') { g.save(); g.rotate(Math.sin(t * 2) * .2); g.fillStyle = lg(g, -50, -50, 50, 50, ['#ffd02a', '#e8901a']); g.beginPath(); for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, r = i % 2 ? 34 : 64; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.strokeStyle = '#a86a10'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 70); g.lineTo(0, -50); g.stroke(); g.restore(); }
  else if (k === 'mushroom') { rrect(g, -18, -10, 36, 70, 14, lg(g, -18, 0, 18, 0, ['#f0e4d0', '#fff8ec', '#d8c8b0'])); g.fillStyle = rg(g, -14, -50, 4, 0, -30, 70, ['#ff8a6a', '#d82a1a', '#a81a0a']); g.beginPath(); g.ellipse(0, -14, 66, 50, 0, Math.PI, TAU); g.fill(); for (const [dx, dy, r] of [[-30, -32, 9], [10, -46, 11], [36, -24, 7], [-6, -24, 6]]) circle(g, dx, dy, r, '#ffffff'); }
  else if (k === 'chestnut') { for (const d of [-1, 1]) { g.fillStyle = rg(g, d * 30 - 8, -10, 3, d * 30, 0, 40, ['#c87a4a', '#8a4a20', '#5a2a10']); g.beginPath(); g.moveTo(d * 30, -40); g.quadraticCurveTo(d * 30 + 40, -10, d * 30 + 30, 26); g.quadraticCurveTo(d * 30, 40, d * 30 - 30, 26); g.quadraticCurveTo(d * 30 - 40, -10, d * 30, -40); g.fill(); ellipse(g, d * 30, 22, 26, 10, '#d8b890'); } }
  g.restore();
}

export class Seasons extends Game {
  static meta = {
    id: 'seasons', title: 'Mevsimler', tagline: 'Kardan adam kışın, dondurma yazın! Doğru mevsime bas.', category: 'Eğitim',
    color: '#ff9a3a', music: 'calm', bpm: 98,
    tutorial: [
      { text: 'Ortadakine bak', say: 'Ortada bir şey çıkacak. Kardan adam mı, dondurma mı, sarı yaprak mı?' },
      { text: 'Mevsimine bas', say: 'Hangi mevsimde görürüz? Aşağıdaki doğru ağaca bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 8, child: 12, adult: 14 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cur = null; this.last = null; this.fly = -1; this.pads_ = [];
    this.later(.4, () => this.next(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.cur && this.fly < 0 ? this.pads_.slice().sort((a, b) => (b.key === this.cur.s) - (a.key === this.cur.s)) : []; }
  endSub() { return `${this.hits} doğru mevsim`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    const pool = THINGS.filter(o => o !== this.last && (this.profile === 'adult' || !o.hard));
    this.cur = pool[Math.floor(this.random() * pool.length)]; this.last = this.cur; this.fly = -1; this.born = this.time; this.ask = this.time;
    let keys = KEYS.slice();
    if (this.profile === 'toddler') { const other = KEYS.filter(k => k !== this.cur.s); keys = [this.cur.s, other[Math.floor(this.random() * other.length)]].sort((a, b) => KEYS.indexOf(a) - KEYS.indexOf(b)); }
    const n = keys.length, gap = 1180 / n; this.pads_ = keys.map((key, i) => ({ key, x: 50 + gap * (i + .5), y: 560, w: gap - 24 }));
    audio.say(`${first ? 'Bak! ' : ''}${this.cur.n}! Hangi mevsimde?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.cur && this.fly < 0 && !this.ending && this.time - this.ask > 9) { this.ask = this.time; audio.say(`${this.cur.n} hangi mevsimde olur?`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.fly >= 0 || this.time - this.born < .4) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, p = this.pads_.find(p => Math.abs(ev.x - p.x) < p.w / 2 * tol && ev.y > 380 && ev.y < 720);
    if (!p) return true;
    if (p.key !== this.cur.s) {
      p.shake = this.time; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${SE[p.key].n[0].toLocaleUpperCase('tr-TR') + SE[p.key].n.slice(1)} değil. Bir daha düşün!`, true); }
      return true;
    }
    this.fly = this.time; this.target = p; this.hits++; this.combo++; this.score += 12 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.fx.burst(p.x, 470, { n: 24, colors: ['#ffffff', SE[p.key].c, '#ffe27a'], speed: 220, life: .8, size: 6 });
    audio.say(`Evet! ${this.cur.n} ${SE[p.key].n === 'kış' ? 'kışın' : SE[p.key].n === 'yaz' ? 'yazın' : SE[p.key].n + 'da'}!`, true);
    if (this.hits >= this.goal) { this.ending = true; this.later(1.8, () => { audio.sfx.cheer(); audio.say('Dört mevsimi çok iyi biliyorsun! Bravo!', true); }); this.later(4.4, () => this.finish(true, 'MEVSİM BİLGİNİ!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.4, () => this.showBanner(`ETAP ${st}`, 'Yeni eşyalar!')); }
    this.later(1.6, () => this.next(false));
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff4e0', '#ffe8c8']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) { const S = SE[KEYS[i]]; g.fillStyle = S.c; g.globalAlpha = .08; g.beginPath(); g.arc(i % 2 ? W : 0, i < 2 ? 0 : H, 300, 0, TAU); g.fill(); } g.globalAlpha = 1;
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const p of this.pads_) {
      const S = SE[p.key], sh = p.shake && this.time - p.shake < .4 ? Math.sin(t * 60) * 6 : 0, x0 = p.x - p.w / 2 + sh, hl = this.profile === 'toddler' && this.cur && p.key === this.cur.s && this.time - this.born > 4;
      if (hl || (this.fly >= 0 && this.target === p)) glow(g, p.x, 540, p.w * .7, '#ffffff', .5 + .2 * Math.sin(t * 6));
      g.save(); g.beginPath(); g.roundRect(x0, 390, p.w, 310, 24); g.clip();
      g.fillStyle = lg(g, 0, 390, 0, 640, S.sky); g.fillRect(x0, 390, p.w, 310); if (p.key === 'summer') { circle(g, x0 + p.w - 50, 430, 26, '#ffe24a'); glow(g, x0 + p.w - 50, 430, 60, '#fff0a0', .5); }
      g.fillStyle = S.ground; g.beginPath(); g.ellipse(p.x + sh, 700, p.w * .8, 90, 0, Math.PI, TAU); g.fill();
      tree(g, p.key, p.x + sh, 640, Math.min(1, p.w / 260), t); g.restore();
      g.lineWidth = 6; g.strokeStyle = S.c; g.beginPath(); g.roundRect(x0, 390, p.w, 310, 24); g.stroke();
      rrect(g, p.x - 90 + sh, 404, 180, 40, 20, 'rgba(255,255,255,.92)'); text(g, S.N, p.x + sh, 424, 20, shade(S.c, -.3), { stroke: null, shadowBlur: 0 });
    }
    if (this.cur) {
      let x = CENTER.x, y = CENTER.y, s = 1;
      if (this.fly >= 0 && this.target) { const k = clamp((this.time - this.fly) / .6, 0, 1), e = k * k * (3 - 2 * k); x += (this.target.x - x) * e; y += (560 - y) * e - Math.sin(k * Math.PI) * 80; s = 1 - .5 * e; }
      else { y += Math.sin(t * 2) * 6; s = clamp((this.time - this.born) / .3, 0, 1); }
      if (this.fly < 0) { glow(g, x, y, 170, '#ffffff', .6); circle(g, x, y, 118, 'rgba(255,255,255,.75)', '#ffb060', 5); }
      softShadow(g, x, y + 110 * s, 80 * s, 12 * s, .2, 0, 0);
      thing(g, this.cur.k, x, y, s * .85, t);
      if (this.fly < 0) { rrect(g, x + 110, y - 20, 240, 40, 20, 'rgba(255,255,255,.94)', '#ffb060', 3); text(g, this.cur.n.toLocaleUpperCase('tr-TR'), x + 230, y, 20, '#6a3a0a', { stroke: null, shadowBlur: 0 }); }
    }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 30, 96, 230, 50, 25, 'rgba(255,255,255,.94)', '#ff9a3a', 4); text(g, `DOĞRU: ${this.hits} / ${this.goal}`, 145, 121, 20, '#6a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { const ks = ['winter', 'spring', 'summer', 'autumn']; for (let i = 0; i < 4; i++) { const xx = x + (i % 2 ? .2 : -.2) * s, yy = y + (i < 2 ? -.2 : .2) * s; rrect(g, xx - s * .19, yy - s * .19, s * .38, s * .38, 10, lg(g, 0, yy - s * .19, 0, yy + s * .19, SE[ks[i]].sky)); tree(g, ks[i], xx, yy + s * .17, s / 700, t); } }
}
register(Seasons);
