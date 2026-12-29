// Ne Önce Olur? — karışık resim kartları: tohum → filiz → çiçek, yumurta → civciv, söndürülmüş balon → kocaman balon,
// bütün elma → yenmiş elma, uzun mum → erimiş mum, kardan adam yapımı. Kartlara olay sırasıyla bas: her doğru kart
// yukarıdaki 1-2-3 kutusuna uçar; sıra tamamlanınca hikâye canlanır. Minik: 2 kart (önce–sonra). Çocuk: 3 kart.
// Yetişkin: 4 kart. Zaman ve sıralama kavramı.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const STORIES = [
  { id: 'plant', name: 'Tohum büyüyor', end: 'Tohum büyüdü, çiçek açtı!' },
  { id: 'egg', name: 'Yumurta çatlıyor', end: 'Civciv yumurtadan çıktı!' },
  { id: 'balloon', name: 'Balon şişiyor', end: 'Balon kocaman oldu!' },
  { id: 'apple', name: 'Elma yeniyor', end: 'Elma afiyetle yendi!' },
  { id: 'candle', name: 'Mum yanıyor', end: 'Mum yandı yandı, eridi!' },
  { id: 'snow', name: 'Kardan adam yapılıyor', end: 'Kardan adam hazır!' },
];

function scene(g, id, st, x, y, s, t) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (id === 'plant') { ellipse(g, 0, 50, 70, 16, '#8a5a32'); if (st === 0) ellipse(g, 0, 40, 12, 8, '#c8a060', .3); else { const h = [0, 30, 60, 70][st]; g.strokeStyle = '#3a9a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 44); g.lineTo(0, 44 - h); g.stroke(); ellipse(g, -14, 44 - h * .5, 14, 6, '#5ac84a', -.5); ellipse(g, 14, 44 - h * .6, 14, 6, '#5ac84a', .5); if (st === 2) ellipse(g, 0, 44 - h - 8, 10, 14, '#ff8ac0'); if (st === 3) { for (let p = 0; p < 6; p++) { const a = p * TAU / 6; ellipse(g, Math.cos(a) * 16, 44 - h - 8 + Math.sin(a) * 16, 12, 8, '#ff5a8a', a); } circle(g, 0, 44 - h - 8, 9, '#ffe27a'); } } }
  if (id === 'egg') { ellipse(g, 0, 56, 60, 10, 'rgba(0,0,0,.15)'); if (st < 3) { ellipse(g, 0, 10, 38, 48, '#fff8e8'); g.strokeStyle = '#8a7a6a'; g.lineWidth = 3; if (st >= 1) { g.beginPath(); g.moveTo(-30, 0); g.lineTo(-14, 10); g.lineTo(0, -2); g.lineTo(12, 12); g.lineTo(28, 2); g.stroke(); } if (st === 2) { circle(g, 6, -14, 12, '#ffd23a'); circle(g, 10, -16, 2.5, '#2a2a2a'); g.fillStyle = '#ff8a3a'; g.beginPath(); g.moveTo(16, -12); g.lineTo(24, -10); g.lineTo(16, -8); g.fill(); } } else { ellipse(g, -30, 44, 22, 12, '#fff8e8'); ellipse(g, 30, 46, 20, 10, '#fff8e8'); circle(g, 0, 16, 34, '#ffd23a'); circle(g, 0, -20, 22, '#ffd23a'); circle(g, 8, -24, 3.5, '#2a2a2a'); g.fillStyle = '#ff8a3a'; g.beginPath(); g.moveTo(20, -20); g.lineTo(32, -17); g.lineTo(20, -14); g.fill(); ellipse(g, -26, 14, 10, 18, '#f0c020', .4); } }
  if (id === 'balloon') { const r = [10, 24, 38, 52][st]; g.strokeStyle = '#8a8a8a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 60); g.quadraticCurveTo(8, 40, 0, 60 - 6 - (st === 0 ? 8 : r * 2 - 30)); g.stroke(); const cy = 54 - r * 1.15 - (st === 0 ? 0 : 0); ellipse(g, 0, cy, r * (st === 0 ? 1.4 : 1), r * (st === 0 ? .7 : 1.15), '#ff3a5a'); if (st > 0) ellipse(g, -r * .35, cy - r * .4, r * .2, r * .3, 'rgba(255,255,255,.6)', -.4); }
  if (id === 'apple') { if (st < 3) { circle(g, 0, 10, 44, '#e83a3a'); g.strokeStyle = '#6a4a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -30); g.lineTo(4, -46); g.stroke(); ellipse(g, 16, -40, 14, 7, '#5ac84a', -.4); ellipse(g, -16, -4, 10, 16, 'rgba(255,255,255,.3)', .3); for (let b = 0; b < st; b++) { const bx = b === 0 ? 40 : -40; circle(g, bx, 10 + b * 6, 20, '#fff2d8'); } } else { g.fillStyle = '#fff2d8'; g.beginPath(); g.moveTo(-10, -26); g.quadraticCurveTo(-26, 10, -10, 46); g.lineTo(10, 46); g.quadraticCurveTo(26, 10, 10, -26); g.closePath(); g.fill(); ellipse(g, 0, -28, 14, 6, '#e83a3a'); ellipse(g, 0, 48, 14, 6, '#e83a3a'); ellipse(g, -3, 10, 3, 6, '#3a2a1a'); ellipse(g, 4, 18, 3, 6, '#3a2a1a'); g.strokeStyle = '#6a4a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -32); g.lineTo(4, -46); g.stroke(); } }
  if (id === 'candle') { const h = [90, 62, 34, 10][st]; ellipse(g, 0, 58, 46, 10, '#c8c8d8'); if (st === 3) ellipse(g, 0, 50, 30, 8, '#fff0f0'); rrect(g, -18, 52 - h, 36, h, 6, lg(g, -18, 0, 18, 0, ['#ffd8e0', '#fff0f4', '#f0b8c8'])); if (st > 0) for (let d = 0; d < st; d++) ellipse(g, -16 + d * 14, 52 - h + 14 + d * 4, 4, 10, '#fff0f4'); g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 52 - h); g.lineTo(0, 44 - h); g.stroke(); if (st < 3) { glow(g, 0, 36 - h, 26, '#ffb03a', .6); ellipse(g, 0, 34 - h + Math.sin(t * 10) * 1.5, 7, 13, '#ffb03a'); ellipse(g, 0, 37 - h, 3.5, 7, '#fff8c8'); } }
  if (id === 'snow') { ellipse(g, 0, 58, 66, 10, 'rgba(120,150,200,.25)'); if (st >= 0) circle(g, 0, 30, st === 0 ? 20 : 30, '#ffffff', '#c8d8f0', 2); if (st >= 1) circle(g, 0, -14, 22, '#ffffff', '#c8d8f0', 2); if (st >= 2) { circle(g, 0, -46, 16, '#ffffff', '#c8d8f0', 2); circle(g, -5, -50, 2.5, '#2a2a2a'); circle(g, 6, -50, 2.5, '#2a2a2a'); g.fillStyle = '#ff8a3a'; g.beginPath(); g.moveTo(0, -46); g.lineTo(14, -43); g.lineTo(0, -41); g.fill(); } if (st >= 3) { rrect(g, -14, -80, 28, 22, 3, '#2a2a3a'); rrect(g, -20, -62, 40, 6, 2, '#2a2a3a'); g.strokeStyle = '#ff3a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(-18, -32); g.lineTo(18, -32); g.lineTo(22, -18); g.stroke(); g.strokeStyle = '#6a4a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-20, -14); g.lineTo(-44, -30); g.moveTo(20, -14); g.lineTo(44, -30); g.stroke(); } }
  g.restore();
}

export class Sequence extends Game {
  static meta = {
    id: 'sequence', title: 'Ne Önce Olur?', tagline: 'Resimleri olay sırasına koy: önce, sonra, en son!', category: 'Eğitim',
    color: '#8a6aff', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Önce hangisi?', say: 'Resimlere bak. Önce hangisi olur?' },
      { text: 'Sırayla bas', say: 'Kartlara olay sırasıyla bas: önce, sonra, en son!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 6, adult: 6 }[this.profile]; this.n = { toddler: 2, child: 3, adult: 4 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.cards = []; this.next = 0; this.order = STORIES.map((_, i) => i).sort(() => this.random() - .5); this.playT = -9;
    this.later(.4, () => this.newStory(true));
  }
  get progress() { return this.done / this.goal; }
  get pads() { if (this.playT > 0 || !this.cards.length) return []; const c = this.cards.filter(c => !c.placed); const r = c.find(c => c.rank === this.next); return r ? [r].concat(c.filter(x => x !== r)) : []; }
  endSub() { return `${this.done} hikâye sıralandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  slot(i) { const n = this.n, sw = n === 4 ? 240 : 270; return { x: 640 + (i - (n - 1) / 2) * sw, y: 230 }; }
  newStory(first) {
    if (this.ending) return; const st = STORIES[this.order[this.done % STORIES.length]], n = this.n, stages = n === 2 ? [0, 3] : n === 3 ? [0, 1 + Math.floor(this.random() * 2), 3] : [0, 1, 2, 3];
    const pos = stages.map((_, i) => i); for (let k = 0; k < 10; k++) { pos.sort(() => this.random() - .5); if (pos.some((p, i) => p !== i)) break; }
    const sw = n === 4 ? 240 : 270; this.cards = stages.map((s, i) => ({ st: s, rank: i, x: 640 + (pos[i] - (n - 1) / 2) * sw, y: 540, hx: 0, hy: 0, placed: false, bad: -9 })); this.cards.forEach(c => { c.hx = c.x; c.hy = c.y; });
    this.story = st; this.next = 0; this.playT = -9; this.ask = this.time; this.born = this.time;
    audio.say(first ? `Ne önce olur? ${st.name}. Önce hangisi?` : `${st.name}. Önce hangisi?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const c of this.cards) { const tx = c.placed ? this.slot(c.rank).x : c.hx, ty = c.placed ? this.slot(c.rank).y : c.hy; c.x += (tx - c.x) * Math.min(1, dt * 8); c.y += (ty - c.y) * Math.min(1, dt * 8); }
    if (this.cards.length && this.playT < 0 && !this.ending && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; audio.say(this.next === 0 ? 'En başta hangisi vardı? Önce olanı bul.' : this.next === this.n - 1 ? 'En son hangisi oldu?' : 'Sonra ne oldu?', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.playT > 0) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, c = this.cards.filter(c => !c.placed && Math.abs(ev.x - c.x) < 115 * tol && Math.abs(ev.y - c.y) < 120 * tol).sort((a, b) => Math.hypot(ev.x - a.x, ev.y - a.y) - Math.hypot(ev.x - b.x, ev.y - b.y))[0]; if (!c) return true;
    if (c.rank === this.next) {
      c.placed = true; this.next++; this.hits++; this.combo++; this.score += 8 + Math.min(8, this.combo); audio.sfx.good(); this.ask = this.time; audio.noteOn('sq' + this.hits, [392, 523.25, 659.25, 783.99][c.rank], .07, 'bell'); this.later(.3, () => audio.noteOff('sq' + this.hits));
      if (this.next >= this.n) { this.playT = this.time; this.done++; this.score += 10; this.later(.6, () => { audio.sfx.win(); audio.say(this.story.end, true); this.fx.burst(640, 230, { n: 24, colors: ['#8a6aff', '#ffe27a', '#ffffff'], speed: 220, life: .7, size: 5 }); });
        if (this.done >= this.goal) { this.ending = true; this.later(3, () => { audio.sfx.cheer(); audio.say('Bütün hikâyeleri sıraladın! Sıralama ustası!', true); }); this.later(6, () => this.finish(true, 'SIRALAMA USTASI!')); return true; }
        const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.4, () => this.showBanner(`ETAP ${st}`, 'Yeni hikâye!')); }
        this.later(3.4, () => this.newStory(false));
      } else if (this.time - this.talkT > 1.2) { this.talkT = this.time; audio.say(this.next === this.n - 1 ? 'En son ne oldu?' : 'Sonra?', true); }
    } else { c.bad = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(this.next === 0 ? 'Bu sonra olur. Önce olanı bul!' : 'Bu daha sonra. Şimdi hangisi?', true); } }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#efe8ff', '#d8ccff']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) star(g, (i * 211) % W, (i * 97) % H, 4 + (i % 3) * 2, 'rgba(138,106,255,.12)');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0); const n = this.n;
    if (this.story) {
      g.strokeStyle = 'rgba(138,106,255,.5)'; g.lineWidth = 6; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(this.slot(0).x, 230); g.lineTo(this.slot(n - 1).x, 230); g.stroke(); g.setLineDash([]);
      for (let i = 0; i < n; i++) { const s = this.slot(i); rrect(g, s.x - 100, s.y - 105, 200, 210, 22, 'rgba(255,255,255,.55)', '#8a6aff', 3); circle(g, s.x - 84, s.y - 92, 22, '#8a6aff'); text(g, String(i + 1), s.x - 84, s.y - 92, 24, '#ffffff', { stroke: null, shadowBlur: 0 }); }
      text(g, n === 2 ? 'ÖNCE  →  SONRA' : n === 3 ? 'ÖNCE  →  SONRA  →  EN SON' : '1  →  2  →  3  →  4', 640, 365, 26, '#5a3aa8', { stroke: null, shadowBlur: 0 });
    }
    const k = clamp((this.time - (this.born || 0)) / .35, 0, 1), alive = this.playT > 0 ? Math.sin((this.time - this.playT) * 6) * .05 : 0;
    for (const c of this.cards) { const isN = !c.placed && c.rank === this.next && this.playT < 0, hl = isN && (this.profile === 'toddler' && this.time - this.born > 5 || (this.hintT && this.time - this.hintT < 3)), sh = this.time - c.bad < .4 ? Math.sin(t * 60) * 7 : 0;
      if (hl) glow(g, c.x, c.y, 140, '#ffffff', .5 + .3 * Math.sin(t * 7)); g.save(); g.translate(c.x + sh, c.y); g.scale(k * (1 + alive), k * (1 + alive)); rrect(g, -95, -100, 190, 200, 20, '#ffffff', c.placed ? '#3ac85a' : '#8a6aff', 5); scene(g, this.story.id, c.st, 0, 10, 1.2, t); g.restore(); }
    if (this.story) for (let i = 0; i < n; i++) { const s = this.slot(i); circle(g, s.x - 84, s.y - 92, 22, '#8a6aff', '#ffffff', 3); text(g, String(i + 1), s.x - 84, s.y - 92, 24, '#ffffff', { stroke: null, shadowBlur: 0 }); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#8a6aff', 3); text(g, `HİKÂYE: ${this.done} / ${this.goal}`, 640, 35, 20, '#3a2a7a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { for (let i = 0; i < 3; i++) { rrect(g, x - s * .4 + i * s * .27, y - s * .15, s * .24, s * .3, 4, '#ffffff', '#8a6aff', 2); scene(g, 'plant', [0, 1, 3][i], x - s * .28 + i * s * .27, y + s * .02, s / 700, t); } }
}
register(Sequence);
