// Mozaik (deneyim) — zemin, beyaz altıgen karolardan oluşan dev bir mozaik. Basılan ve yürünen yerdeki karolar
// dönerek renklenir; renklendikçe altındaki gizli resim (güneşli deniz, çiçek, balık, gökkuşağı) ortaya çıkar. Resmin
// neredeyse tamamı açılınca resim canlanır (güneş parlar, balık yüzer) ve yeni bir mozaik başlar. Kazanma/kaybetme
// yok; Minik 2, Çocuk 3, Yetişkin 3 resim tamamlanınca biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const S = 30, HW = S * Math.sqrt(3), VS = S * 1.5;
const PICS = [
  { n: 'güneşli deniz', f: (x, y) => { const d = Math.hypot(x - 900, y - 190); if (d < 90) return '#ffd23a'; if (d < 120) return '#ffb03a'; if (y > 420 + Math.sin(x * .02) * 14) return y > 560 ? '#1a6ab8' : '#2a8ad8'; if (y > 380 && x > 150 && x < 420 && y < 420) return '#ffffff'; return y < 200 ? '#7ac8ff' : '#a8dcff'; } },
  { n: 'çiçek', f: (x, y) => { const dx = x - 640, dy = y - 260, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (d < 55) return '#ffc21a'; if (d < 150 + 30 * Math.cos(a * 6)) return Math.cos(a * 6) > 0 ? '#ff5a9a' : '#ff8ac0'; if (Math.abs(x - 640 - Math.sin(y * .02) * 8) < 16 && y > 300) return '#3a9a3a'; if (y > 430 && Math.abs(x - 560) < 90 && Math.abs(y - 480) < 30 - Math.abs(x - 560) * .3) return '#5ac85a'; if (y > 620) return '#7ab84a'; return '#c8ecff'; } },
  { n: 'balık', f: (x, y) => { const dx = (x - 600) / 260, dy = (y - 360) / 150; if (dx * dx + dy * dy < 1) { if (Math.hypot(x - 770, y - 320) < 22) return '#1a1a2a'; if (Math.abs(x - 520) < 22 || Math.abs(x - 640) < 22) return '#ffffff'; return '#ff7a1a'; } if (x > 840 && x < 1000 && Math.abs(y - 360) < (x - 840) * .9) return '#ff5a1a'; if (Math.hypot(x - 300, y - 160) < 26 || Math.hypot(x - 360, y - 110) < 18) return '#d8f4ff'; if (y > 640) return '#e8d08a'; return y < 360 ? '#2a9ad8' : '#1a7ab8'; } },
  { n: 'gökkuşağı', f: (x, y) => { const d = Math.hypot(x - 640, y - 720), C = ['#e8303a', '#ff8a1a', '#ffd23a', '#3ab84a', '#2a7aff', '#7a3aff']; if (y < 700 && d > 330 && d < 630) return C[Math.floor((630 - d) / 50)]; if (Math.hypot(x - 200, y - 640) < 90 || Math.hypot(x - 1080, y - 640) < 90) return '#ffffff'; return '#a8dcff'; } },
];

export class Mosaic extends Game {
  static meta = {
    id: 'mosaic', title: 'Mozaik', tagline: 'Karolara bas, renklensinler; gizli resim ortaya çıksın!', category: 'Deneyim',
    color: '#3a9ad8', music: 'calm', bpm: 80,
    tutorial: [
      { text: 'Karolara bas', say: 'Zemin beyaz karolarla dolu. Bastığın karolar renklenecek!' },
      { text: 'Resmi bul', say: 'Her yeri gez, gizli resim ortaya çıksın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 2, child: 3, adult: 3 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.liveT = -9; this.pi = Math.floor(this.random() * PICS.length);
    this.tiles = []; for (let r = 0; r * VS < H + S; r++) for (let c = 0; c * HW < W + HW; c++) { const x = c * HW + (r % 2 ? HW / 2 : 0), y = r * VS; this.tiles.push({ x, y, on: 0, t: -9 }); }
    this.paint();
  }
  paint() { const P = PICS[this.pi % PICS.length]; for (const t of this.tiles) { t.c = P.f(t.x, t.y); t.on = 0; t.t = -9; } this.count = 0; this.half = false; }
  get progress() { return (this.done + this.count / this.tiles.length) / this.goal; }
  get spots() { if (this.liveT > 0) return []; const t = this.tiles.find(t => !t.on && t.x > 30 && t.x < W - 30 && t.y > 30 && t.y < H - 30) || this.tiles.find(t => !t.on); return t ? [t] : []; }
  endSub() { return `${this.done} mozaik resmi tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  reveal(x, y, r) {
    if (this.liveT > 0) return 0; let n = 0;
    for (const t of this.tiles) if (!t.on && Math.abs(t.x - x) < r && Math.abs(t.y - y) < r && Math.hypot(t.x - x, t.y - y) < r) { t.on = 1; t.t = this.time + Math.hypot(t.x - x, t.y - y) / 600; n++; }
    if (n) { this.count += n; this.score += Math.ceil(n / 4); const f = this.count / this.tiles.length; if (!this.half && f > .5) { this.half = true; if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say('Yarısı açıldı! Ne olduğunu tahmin et!', true); } } if (f > .9) this.complete(); }
    return n;
  }
  complete() {
    this.liveT = this.time; for (const t of this.tiles) if (!t.on) { t.on = 1; t.t = this.time + (Math.hypot(t.x - 640, t.y - 360) / 1400); } this.count = this.tiles.length;
    this.done++; this.score += 30; audio.sfx.win(); const P = PICS[this.pi % PICS.length]; this.later(.6, () => audio.say(`Bir ${P.n}! Ne güzel bir mozaik!`, true)); this.fx.confetti(640, 300, ['#ffffff', '#ffd23a', '#3a9ad8'], 70);
    if (this.done >= this.goal) { this.ending = true; this.later(3, () => { audio.sfx.cheer(); audio.say('Bütün mozaikleri tamamladın! Usta bir sanatçısın!', true); }); this.later(6, () => this.finish(true, 'MOZAİK USTASI!')); return; }
    this.later(4.5, () => { this.pi++; this.liveT = -9; this.paint(); audio.say('Yeni bir gizli resim! Karolara bas.', true); });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    let n = 0; for (const f of this.feet() || []) n += this.reveal(f.x, f.y, 70);
    if (n && this.time - (this.clickT || 0) > .12) { this.clickT = this.time; audio.sfx.tick ? audio.sfx.tick() : audio.sfx.pop(1.8); }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { if (this.reveal(ev.x, ev.y, 60) && this.time - (this.clickT || 0) > .12) { this.clickT = this.time; audio.sfx.pop(1.8); } return true; }
    if (ev.kind !== 'down' || this.ending) return true;
    const n = this.reveal(ev.x, ev.y, 140); if (n) { this.hits++; audio.sfx.pop(1.2 + Math.min(.6, n / 40)); } else audio.sfx.soft();
    return true;
  }
  hex(g, x, y, r) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * TAU / 6; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
  draw(g, t) {
    g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, W, H);
    const live = this.liveT > 0 ? clamp((this.time - this.liveT - .5) / 1, 0, 1) : 0, P = PICS[this.pi % PICS.length];
    for (const tl of this.tiles) {
      const k = tl.on ? clamp((this.time - tl.t) / .3, 0, 1) : 0, sx = Math.abs(Math.cos(k * Math.PI));
      let wob = 0; if (live) { if (P.n === 'balık') wob = Math.sin(t * 3 + tl.x * .02) * 2 * live; }
      g.save(); g.translate(tl.x, tl.y + wob); g.scale(sx < .05 ? .05 : sx, 1);
      this.hex(g, 0, 0, S - 1.5); g.fillStyle = k < .5 ? '#f6f4ee' : tl.c; g.fill(); if (k >= .5) { g.fillStyle = 'rgba(255,255,255,.18)'; this.hex(g, -3, -4, S * .55); g.fill(); }
      g.restore();
    }
    if (live) { if (P.n === 'güneşli deniz') glow(g, 900, 190, 200 + 30 * Math.sin(t * 2), '#fff2a0', .5 * live); if (P.n === 'çiçek') glow(g, 640, 260, 220, '#ffffff', .25 * live); if (P.n === 'gökkuşağı') glow(g, 640, 500, 380, '#ffffff', .2 * live); for (let i = 0; i < 6; i++) circle(g, 200 + i * 180, 680 - ((t * 60 + i * 80) % 700), 8, 'rgba(255,255,255,.6)'); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 16, 240, 44, 22, 'rgba(40,40,60,.7)', '#3a9ad8', 2); text(g, `RESİM: ${this.done} / ${this.goal}`, 1130, 38, 18, '#ffffff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { const C = ['#e8303a', '#ffd23a', '#3ab84a', '#2a7aff', '#f6f4ee', '#ff8ac0', '#7a3aff']; let i = 0; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [.5, .87], [-.5, .87], [.5, -.87], [-.5, -.87]]) { this.hex.call(null, g, x + dx * s * .24, y + dy * s * .24, s * .13); g.fillStyle = C[i++]; g.fill(); } }
}
register(Mosaic);
