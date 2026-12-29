// Aç Tırtıl — tırtıl çok acıkmış! Yaprakların üstünde sayılar var; tırtıl yaprakları sırayla yer: 1, 2, 3...
// Sıradaki sayının yaprağına bas, tırtıl oraya sürünüp yaprağı yer ve bir boğum uzar. Bütün yapraklar bitince tırtıl
// kozaya girer ve kelebek olur! Minik: 1–3, sıradaki yaprak parlar. Çocuk: 1–5. Yetişkin: 1–7 ya da geriye sayma.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const WC = ['#ff5a8a', '#ffb020', '#3aa8ff', '#a86aff', '#ff7a3a'];

function bigLeaf(g, x, y, s, rot, bite) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.fillStyle = lg(g, -60, -40, 60, 40, ['#9ae86a', '#4ab83a', '#2a8a2a']); g.beginPath(); g.moveTo(-70, 0); g.quadraticCurveTo(0, -64, 70, 0); g.quadraticCurveTo(0, 64, -70, 0); g.fill();
  if (bite) { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 3; i++) circle(g, 50 - i * 10, -20 + i * 18, 18, '#000'); g.globalCompositeOperation = 'source-over'; }
  g.strokeStyle = '#2a7a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-76, 0); g.lineTo(60, 0); for (const xx of [-30, 0, 30]) { g.moveTo(xx, 0); g.lineTo(xx + 18, -24); g.moveTo(xx, 0); g.lineTo(xx + 18, 24); } g.stroke();
  g.restore();
}
function bug(g, pts, t, col, happy) {
  // pts: baştan kuyruğa boğum merkezleri
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i], r = i === 0 ? 30 : 24 - Math.min(8, i * .6); circle(g, p.x, p.y + 3, r, 'rgba(0,0,0,.18)'); circle(g, p.x, p.y, r, rg(g, p.x - r * .3, p.y - r * .4, 2, p.x, p.y, r, [shade(col, .45), col, shade(col, -.3)])); if (i > 0) { circle(g, p.x - 6, p.y + r - 2, 4, '#5a3a2a'); circle(g, p.x + 6, p.y + r - 2, 4, '#5a3a2a'); circle(g, p.x, p.y - r * .4, 3, 'rgba(255,255,255,.6)'); } }
  const h = pts[0], d = pts[1] ? Math.atan2(h.y - pts[1].y, h.x - pts[1].x) : 0;
  g.save(); g.translate(h.x, h.y); g.rotate(d);
  for (const s of [-1, 1]) { g.strokeStyle = '#3a2a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(8, s * 16); g.quadraticCurveTo(22, s * 34, 16 + Math.sin(t * 6) * 3, s * 44); g.stroke(); circle(g, 16 + Math.sin(t * 6) * 3, s * 44, 5, '#ffd02a'); }
  for (const s of [-1, 1]) { circle(g, 12, s * 11, 8, '#ffffff'); circle(g, 15, s * 11, 4.5, '#1a1a1a'); }
  g.strokeStyle = '#3a1a1a'; g.lineWidth = 3; g.beginPath(); if (happy) g.arc(14, 0, 10, -1, 1); else g.arc(30, 0, 10, Math.PI - .8, Math.PI + .8); g.stroke();
  g.restore();
}
function butterfly(g, x, y, s, t, col) {
  g.save(); g.translate(x, y); g.scale(s, s); const f = .55 + .45 * Math.abs(Math.sin(t * 9));
  for (const d of [-1, 1]) { g.save(); g.scale(d * f, 1); g.fillStyle = rg(g, 30, -20, 4, 30, -10, 60, ['#ffffff', col, shade(col, -.4)]); g.beginPath(); g.ellipse(36, -22, 40, 34, -.4, 0, TAU); g.fill(); g.fillStyle = rg(g, 26, 26, 2, 26, 26, 34, ['#ffffff', shade(col, .2), shade(col, -.3)]); g.beginPath(); g.ellipse(26, 26, 26, 22, .4, 0, TAU); g.fill(); circle(g, 40, -24, 9, 'rgba(255,255,255,.6)'); g.restore(); }
  rrect(g, -6, -36, 12, 76, 6, '#3a2a2a'); circle(g, 0, -42, 10, '#3a2a2a');
  g.restore();
}

export class Caterpillar extends Game {
  static meta = {
    id: 'caterpillar', title: 'Aç Tırtıl', tagline: 'Yaprakları sayı sırasıyla ye, tırtıl kelebek olsun!', category: 'Eğitim',
    color: '#4ab83a', music: 'calm', bpm: 98,
    tutorial: [
      { text: 'Sayıları bul', say: 'Tırtıl çok acıkmış! Yaprakların üstünde sayılar var.' },
      { text: 'Sırayla bas', say: 'Önce bir, sonra iki, sonra üç! Sıradaki sayının yaprağına bas.' },
    ],
  };
  setup() {
    this.goal = { toddler: 3, child: 4, adult: 4 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.leaves = []; this.trail = [{ x: 140, y: 600 }]; this.move = null; this.meta_ = -1; this.len = 4; this.want = 1; this.head = { x: 140, y: 600 }; this.col = WC[0];
    this.later(.4, () => this.newField(true));
  }
  get progress() { const tot = this.leaves.length || 1; return (this.done + this.leaves.filter(l => l.eaten).length / tot * .9) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get next() { return this.leaves.find(l => !l.eaten && l.v === this.want); }
  get items() { if (this.move || this.meta_ >= 0) return []; const n = this.next; return this.leaves.filter(l => !l.eaten).sort((a, b) => (b === n) - (a === n)); }
  endSub() { return `${this.done} kelebek uçtu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newField(first) {
    if (this.ending) return;
    const n = { toddler: 3, child: 5, adult: 7 }[this.profile]; this.back = this.profile === 'adult' && this.done % 2 === 1;
    this.col = WC[this.done % WC.length]; this.meta_ = -1; this.move = null; this.born = this.time; this.ask = this.time;
    const pts = []; let tr = 0; while (pts.length < n && tr++ < 400) { const p = { x: 330 + this.random() * 860, y: 170 + this.random() * 470 }; if (pts.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 175) && Math.hypot(p.x - 140, p.y - 600) > 200) pts.push(p); }
    while (pts.length < n) pts.push({ x: 360 + pts.length * 120, y: 200 + (pts.length % 3) * 150 });
    this.leaves = pts.map((p, i) => ({ ...p, v: i + 1, rot: (this.random() - .5) * 1.2, eaten: false }));
    this.want = this.back ? n : 1; this.len = 4; this.head = { x: 140, y: 600 }; this.trail = Array.from({ length: 40 }, (_, i) => ({ x: 140 - i * 6, y: 600 }));
    audio.say(first ? 'Tırtıl acıktı! Önce bir numaralı yaprağa bas.' : this.back ? `Bu sefer geriye sayalım! ${NUM[n][0].toLocaleUpperCase('tr-TR') + NUM[n].slice(1)} numaradan başla.` : 'Yeni tırtıl geldi! Bir numaradan başla.', true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.move) {
      const m = this.move, sp = 520 * dt, dx = m.to.x - this.head.x, dy = m.to.y - this.head.y, d = Math.hypot(dx, dy);
      if (d <= sp) { this.head = { x: m.to.x, y: m.to.y }; this.move = null; this.eat(m.leaf); } else { this.head = { x: this.head.x + dx / d * sp, y: this.head.y + dy / d * sp + Math.sin(this.time * 14) * 1.5 }; }
      this.trail.unshift({ ...this.head }); this.trail.length = Math.min(this.trail.length, 200);
    }
    if (this.next && !this.move && this.meta_ < 0 && !this.ending && this.time - this.ask > 9) { this.ask = this.time; audio.say(`${NUM[this.want][0].toLocaleUpperCase('tr-TR') + NUM[this.want].slice(1)} numaralı yaprak nerede?`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.done >= 2, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.move || this.meta_ >= 0 || !this.next || this.time - this.born < .5) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, l = this.leaves.filter(l => !l.eaten).find(l => Math.hypot(ev.x - l.x, ev.y - l.y) < 80 * tol);
    if (!l) return true;
    if (l !== this.next) {
      l.shake = this.time; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`O ${NUM[l.v]}. Şimdi sıra ${NUM[this.want]}!`, true); }
      return true;
    }
    this.move = { to: { x: l.x, y: l.y }, leaf: l }; audio.sfx.hop ? audio.sfx.hop() : audio.sfx.pop();
    return true;
  }
  eat(l) {
    l.eaten = true; this.len += 2; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.dirt(); this.fx.burst(l.x, l.y, { n: 14, colors: ['#9ae86a', '#4ab83a'], speed: 150, life: .5, size: 5 });
    if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(`Hıam! ${NUM[l.v][0].toLocaleUpperCase('tr-TR') + NUM[l.v].slice(1)}!`, true); }
    this.want += this.back ? -1 : 1;
    if (!this.next) { this.later(.8, () => this.cocoon()); return; }
    this.ask = this.time;
  }
  cocoon() {
    this.meta_ = this.time; this.done++; this.score += 30; audio.sfx.whoosh(); audio.say('Doydu! Kozaya giriyor...', true);
    this.later(2.2, () => { audio.sfx.win(); this.fx.confetti(this.head.x, this.head.y - 60, [this.col, '#ffffff', '#ffe27a'], 50); audio.say(['Kelebek oldu! Ne kadar güzel!', 'Bak, uçuyor! Güle güle kelebek!'][this.done % 2], true); });
    if (this.done >= this.goal) { this.ending = true; this.later(4.6, () => { audio.sfx.cheer(); audio.say('Bütün tırtılları doyurdun! Sayıları çok iyi biliyorsun!', true); }); this.later(7, () => this.finish(true, 'KELEBEK BAHÇESİ!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(4.4, () => this.showBanner(`ETAP ${st}`, 'Yeni tırtıl!')); }
    this.later(5.4, () => this.newField(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#c8f0a0', '#8ad06a', '#6ab84a']); g.fillRect(0, 0, W, H);
    let sd = 41; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 220; i++) { const x = r() * W, y = r() * H; g.strokeStyle = `rgba(40,110,40,${.2 + r() * .3})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 10, y - 10 - r() * 10); g.stroke(); }
    for (let i = 0; i < 18; i++) { const x = r() * W, y = r() * H; for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 7, y + Math.sin(k * 1.26) * 7, 5, 'rgba(255,255,255,.7)'); circle(g, x, y, 4, '#ffd02a'); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const l of this.leaves) {
      if (l.eaten) { g.strokeStyle = '#2a7a2a'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(l.x - Math.cos(l.rot) * 40, l.y - Math.sin(l.rot) * 40); g.lineTo(l.x - Math.cos(l.rot) * 14, l.y - Math.sin(l.rot) * 14); g.stroke(); continue; }
      const sh = l.shake && this.time - l.shake < .4 ? Math.sin(t * 60) * 6 : 0, hl = l === this.next && (this.profile === 'toddler' ? this.time - this.ask > 3 : this.profile === 'child' && this.time - this.ask > 7);
      if (hl) glow(g, l.x, l.y, 120, '#ffffff', .5 + .2 * Math.sin(t * 6));
      softShadow(g, l.x + 8, l.y + 14, 80, 20, .25, 0, 0); bigLeaf(g, l.x + sh, l.y, 1, l.rot, false);
      circle(g, l.x + sh, l.y, 30, 'rgba(255,255,255,.95)', '#2a7a2a', 3); text(g, String(l.v), l.x + sh, l.y + 1, 32, '#1a4a1a', { stroke: null, shadowBlur: 0 });
    }
    if (this.meta_ >= 0) {
      const k = this.time - this.meta_, hx = this.head.x, hy = this.head.y;
      if (k < 2.2) { const s = clamp(k / .6, 0, 1); bug(g, this.segs(), t, this.col, true); g.save(); g.globalAlpha = s; g.fillStyle = rg(g, hx - 10, hy - 20, 4, hx, hy, 60, ['#f0e0b0', '#c8a870', '#8a6a3a']); g.beginPath(); g.ellipse(hx, hy, 34, 60, Math.sin(t * 3) * .1, 0, TAU); g.fill(); g.strokeStyle = 'rgba(90,60,20,.4)'; g.lineWidth = 2; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(hx - 30, hy + i * 20); g.quadraticCurveTo(hx, hy + i * 20 + 8, hx + 30, hy + i * 20); g.stroke(); } g.restore(); }
      else { const f = k - 2.2; butterfly(g, hx + f * 120 + Math.sin(f * 3) * 40, hy - f * 140 + Math.sin(f * 5) * 20, 1 + Math.min(.3, f * .2), t, this.col); }
    } else bug(g, this.segs(), t, this.col, !!this.move);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 52, 26, 'rgba(255,255,255,.94)', '#4ab83a', 4); text(g, this.next ? `SIRADAKİ: ${this.want}  ·  TIRTIL ${this.done + 1}/${this.goal}` : `KELEBEK: ${this.done} / ${this.goal}`, 640, 46, 21, '#1a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  segs() {
    const out = [], tr = this.trail, gap = 34; let acc = 0, j = 0;
    out.push({ ...tr[0] });
    for (let i = 1; i < tr.length && out.length < this.len; i++) { acc += Math.hypot(tr[i].x - tr[i - 1].x, tr[i].y - tr[i - 1].y); if (acc >= gap * out.length) out.push({ x: tr[i].x, y: tr[i].y }); j = i; }
    while (out.length < this.len) { const l = out[out.length - 1]; out.push({ x: l.x - gap, y: l.y }); }
    return out.map((p, i) => ({ x: p.x, y: p.y + Math.sin(this.time * 8 - i * .8) * (this.move ? 3 : 1) }));
  }
  drawIcon(g, x, y, s, t) { bigLeaf(g, x + s * .12, y + s * .05, s / 300, -.3, false); const pts = Array.from({ length: 5 }, (_, i) => ({ x: x - s * .02 - i * s * .09, y: y - s * .1 + Math.sin(i) * s * .03 })); g.save(); g.translate(x, y); g.scale(s / 360, s / 360); g.translate(-x, -y); bug(g, pts.map(p => ({ x: x + (p.x - x) * 360 / s, y: y + (p.y - y) * 360 / s })), t, '#ff5a8a', true); g.restore(); }
}
register(Caterpillar);
