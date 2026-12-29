// Çorap Eşleştir — çamaşır ipinde tek bir çorap asılı. Yerdeki çoraplardan onun eşini bul ve üstüne bas:
// eş çorap uçup ipe asılır, ikisi birlikte sallanır. Minik: renkler farklı, 3 çorap. Çocuk: aynı renkte farklı desenler, 5 çorap.
// Yetişkin: 7 çorap, renk ve desen benzer, yanlış seçim puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const COLS = ['#ff5a5a', '#2a8aff', '#ffd02a', '#3ac85a', '#a85aff', '#ff8a1a'];
const PATS = ['stripe', 'dot', 'star', 'plain', 'heart'];

export function sock(g, x, y, s, col, pat, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  const path = () => { g.beginPath(); g.moveTo(-22, -60); g.lineTo(22, -60); g.lineTo(22, 20); g.quadraticCurveTo(22, 46, 48, 46); g.quadraticCurveTo(66, 48, 64, 64); g.quadraticCurveTo(62, 80, 36, 78); g.lineTo(-6, 76); g.quadraticCurveTo(-24, 74, -22, 50); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 10; g.shadowOffsetY = 4; path(); g.fillStyle = lg(g, -22, 0, 64, 0, [shade(col, -.15), shade(col, .2), col]); g.fill(); g.restore();
  g.save(); path(); g.clip();
  if (pat === 'stripe') for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(-30, -50 + i * 20, 110, 8); }
  else if (pat === 'dot') for (let i = 0; i < 14; i++) circle(g, -12 + (i % 3) * 14 + (Math.floor(i / 3) % 2) * 7, -44 + Math.floor(i / 3) * 22, 4.5, 'rgba(255,255,255,.9)');
  else if (pat === 'star') for (let i = 0; i < 4; i++) star(g, (i % 2) * 14 - 6, -40 + i * 26, 8, '#ffffff');
  else if (pat === 'heart') for (let i = 0; i < 4; i++) { const hx = (i % 2) * 16 - 8, hy = -40 + i * 26; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(hx, hy + 7); g.bezierCurveTo(hx - 10, hy, hx - 6, hy - 9, hx, hy - 4); g.bezierCurveTo(hx + 6, hy - 9, hx + 10, hy, hx, hy + 7); g.fill(); }
  ellipse(g, 46, 66, 18, 14, 'rgba(255,255,255,.35)'); ellipse(g, -8, 66, 14, 12, 'rgba(255,255,255,.35)');
  g.restore();
  rrect(g, -24, -66, 48, 16, 4, shade(col, -.25)); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-20 + i * 8, -64, 3, 12); }
  g.restore();
}
function peg(g, x, y) { rrect(g, x - 6, y - 16, 12, 30, 3, lg(g, x - 6, 0, x + 6, 0, ['#c8a070', '#f0d0a0', '#b8905a'])); g.strokeStyle = '#8a6a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x, y + 10); g.stroke(); }

export class Socks extends Game {
  static meta = {
    id: 'socks', title: 'Çorap Eşleştir', tagline: 'İpteki çorabın eşini yerde bul, üstüne bas!', category: 'Eğitim',
    color: '#2a8aff', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'İpteki çoraba bak', say: 'Çamaşır ipinde bir çorap asılı. Rengine ve desenine iyi bak!' },
      { text: 'Eşine bas', say: 'Yerdeki çoraplardan onun eşini bul, üstüne bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.n = { toddler: 3, child: 5, adult: 7 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.pairs = []; this.fly = null; this.floor = []; this.cur = null;
    this.later(.4, () => this.next(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { return this.floor; }
  endSub() { return `${this.hits} çift eşleşti`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    const col = COLS[Math.floor(this.random() * COLS.length)], pat = PATS[Math.floor(this.random() * PATS.length)];
    this.cur = { col, pat, born: this.time, askT: this.time };
    const seen = new Set([col + pat]), out = [{ col, pat, ok: true }];
    while (out.length < this.n) {
      const c = this.profile === 'toddler' ? COLS[Math.floor(this.random() * COLS.length)] : this.random() < .6 ? col : COLS[Math.floor(this.random() * COLS.length)];
      const p = this.profile === 'toddler' ? pat : PATS[Math.floor(this.random() * PATS.length)];
      if (this.profile === 'toddler' && c === col) continue;
      if (seen.has(c + p)) continue; seen.add(c + p); out.push({ col: c, pat: p, ok: false });
    }
    out.sort(() => this.random() - .5);
    const gap = 1100 / this.n;
    this.floor = out.map((o, i) => ({ ...o, x: 90 + gap * (i + .5), y: 520 + (i % 2) * 90, rot: (this.random() - .5) * .5, born: this.time + i * .06 }));
    audio.say(first ? 'Bu çorabın eşi nerede? Bul onu!' : 'Yeni bir çorap! Eşini bul!', true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) this.fly.t = Math.min(1, this.fly.t + dt * 1.4);
    if (this.cur && !this.fly && !this.ending && this.time - this.cur.askT > 9) { this.cur.askT = this.time; audio.say('Rengine ve desenine bak. Aynısı hangisi?', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.fly) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, gap = 1100 / this.n, s = this.floor.find(s => Math.abs(ev.x - s.x) < Math.min(80, gap / 2) * tol && Math.abs(ev.y - (s.y + 10)) < 85 * tol);
    if (!s) return true;
    if (!s.ok) {
      s.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(s.col !== this.cur.col ? 'Rengi farklı! Bir daha bak.' : 'Rengi aynı ama deseni farklı!', true); }
      return true;
    }
    this.fly = { s, t: 0 }; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); audio.sfx.whoosh();
    this.later(.8, () => { this.pairs.push({ col: this.cur.col, pat: this.cur.pat }); if (this.pairs.length > 5) this.pairs.shift(); audio.sfx.pop(1.2); this.fx.confetti(640, 200, [this.cur.col, '#ffffff', '#ffe27a'], 36); audio.say(['Eşini buldun!', 'Tam eşi!', 'Harika, bir çift oldu!'][this.hits % 3], true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); audio.say('Bütün çoraplar eşini buldu! Çamaşır tamam!', true); }); this.later(5, () => this.finish(true, 'ÇORAP USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.8, () => this.showBanner(`ETAP ${st}`, 'Daha çok çorap!')); }
    this.later(2.6, () => { this.fly = null; this.next(false); });
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 380, ['#8ad0ff', '#e0f4ff']); g.fillRect(0, 0, W, 380);
    for (const [x, y] of [[180, 80], [900, 60]]) for (const [dx, dy, r] of [[-40, 6, 28], [0, -8, 38], [40, 6, 28]]) circle(g, x + dx, y + dy, r, 'rgba(255,255,255,.9)');
    g.fillStyle = lg(g, 0, 380, 0, H, ['#c8a878', '#a8865a']); g.fillRect(0, 380, W, H - 380);
    for (let y = 380; y < H; y += 30) for (let x = ((y / 30) % 2) * 60; x < W; x += 120) { g.strokeStyle = 'rgba(80,50,20,.25)'; g.lineWidth = 2; g.strokeRect(x, y, 120, 30); }
    // direkler ve ip
    for (const x of [60, 1220]) { rrect(g, x - 10, 100, 20, 300, 5, lg(g, x - 10, 0, x + 10, 0, ['#6a4a2a', '#9a7448', '#5a3a1a'])); }
    g.strokeStyle = '#f4ecdc'; g.lineWidth = 4; g.beginPath(); g.moveTo(60, 130); g.quadraticCurveTo(640, 180, 1220, 130); g.stroke();
    // çamaşır sepeti
    softShadow(g, 1140, 700, 110, 20, .4, 0, 0);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const ropeY = x => 130 + 50 * (1 - Math.pow((x - 640) / 580, 2));
    // ipteki eşleşmiş çiftler
    for (let i = 0; i < this.pairs.length; i++) { const p = this.pairs[i], x = 140 + i * 90, sw = Math.sin(t * 2 + i) * .08; sock(g, x, ropeY(x) + 62, .7, p.col, p.pat, sw); sock(g, x + 30, ropeY(x + 30) + 62, .7, p.col, p.pat, sw + .05); peg(g, x + 15, ropeY(x + 15)); }
    if (this.cur) {
      const sw = Math.sin(t * 2.4) * .08;
      glow(g, 680, 260, 120, '#ffffff', .3);
      sock(g, 680, ropeY(680) + 72, 1.1, this.cur.col, this.cur.pat, sw); peg(g, 680, ropeY(680));
      if (this.fly) { const k = this.fly.t, s = this.fly.s, e = k * k * (3 - 2 * k); sock(g, s.x + (730 - s.x) * e, s.y + (ropeY(730) + 72 - s.y) * e - Math.sin(k * Math.PI) * 120, 1 + .1 * e, s.col, s.pat, s.rot * (1 - e) + sw); if (k >= 1) peg(g, 730, ropeY(730)); }
    }
    for (const s of this.floor) {
      if (this.fly && this.fly.s === s) continue;
      const k = clamp((this.time - s.born) / .35, 0, 1); if (k <= 0) continue;
      const sh = s.shake ? Math.sin(t * 50) * 7 * s.shake : 0; if (s.shake) s.shake = Math.max(0, s.shake - .03);
      if (s.ok && !this.fly && this.profile === 'toddler' && this.time - this.cur.born > 4) glow(g, s.x, s.y + 10, 90, '#ffffff', .4 + .2 * Math.sin(t * 5));
      sock(g, s.x + sh - 12, s.y - 10, .95 * k, s.col, s.pat, s.rot);
    }
    vignette(g, .18, 460);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 900, 230, 330, 56, 28, 'rgba(255,255,255,.94)', '#2a8aff', 4); text(g, `ÇİFT: ${this.hits} / ${this.goal}`, 1065, 258, 24, '#1a3a7a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { sock(g, x - s * .12, y - s * .05, s / 190, '#ff5a5a', 'stripe', -.2); sock(g, x + s * .16, y + s * .02, s / 190, '#ff5a5a', 'stripe', .2); }
}
register(Socks);
