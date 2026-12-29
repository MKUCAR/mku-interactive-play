// Kelebek Kanatları — kelebeğin sol kanadı renkli, sağ kanadı boyasız. Sağ kanatta parlayan beneğin karşısındaki
// sol benek hangi renkse o boya kovasına bas: benek boyanır (ayna simetrisi). Kanatlar tamamlanınca kelebek uçar.
// Minik: 2 benek, 3 boya. Çocuk: 3 benek, 4 boya. Yetişkin: 4–5 benek, 6 boya, yanlış boya puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const PAINT = [{ n: 'kırmızı', c: '#ff3a4a' }, { n: 'mavi', c: '#2a8aff' }, { n: 'sarı', c: '#ffd02a' }, { n: 'yeşil', c: '#3ac85a' }, { n: 'mor', c: '#a85aff' }, { n: 'turuncu', c: '#ff8a1a' }];
const SPOT = [[95, -70, 34], [165, -30, 26], [120, 55, 30], [70, 10, 20], [185, -95, 18]];
const BX = 640, BY = 330;
const POTX = n => Array.from({ length: n }, (_, i) => 640 + (i - (n - 1) / 2) * Math.min(190, 1080 / n));

function wingPath(g, d) {
  g.beginPath(); g.moveTo(0, -10);
  g.bezierCurveTo(d * 60, -170, d * 250, -190, d * 235, -70); g.bezierCurveTo(d * 228, -20, d * 150, 0, d * 20, 5);
  g.bezierCurveTo(d * 160, 20, d * 210, 80, d * 170, 135); g.bezierCurveTo(d * 120, 175, d * 40, 120, 0, 20); g.closePath();
}

export class Butterfly extends Game {
  static meta = {
    id: 'butterfly', title: 'Kelebek Kanatları', tagline: 'Kanatları aynı renge boya, kelebek uçsun!', category: 'Eğitim',
    color: '#a85aff', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Sol kanada bak', say: 'Kelebeğin bir kanadı renkli, diğeri boyasız!' },
      { text: 'Aynı boyaya bas', say: 'Parlayan beneğin karşısı hangi renk? O boya kovasına bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile];
    this.npt = { toddler: 3, child: 4, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 140 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.flyT = -1;
    const xs = POTX(this.npt); this.pots = PAINT.slice(0, this.npt).map((p, i) => ({ ...p, x: xs[i], y: 640 }));
    this.newFly(true);
  }
  get progress() { return (this.done + (this.si || 0) / this.spots.length * .9) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get buckets() { return this.pots; }
  endSub() { return `${this.done} kelebek uçtu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newFly(first) {
    const ns = { toddler: 2, child: 3, adult: 4 + Math.floor(this.random() * 2) }[this.profile];
    const pal = this.pots.map(p => p);
    this.spots = SPOT.slice(0, ns).map(([x, y, r]) => ({ x, y, r, p: pal[Math.floor(this.random() * pal.length)], painted: false }));
    this.si = 0; this.flyT = -1; this.base = ['#ffe8a0', '#c8f0ff', '#ffd8ec'][Math.floor(this.random() * 3)]; this.born = this.time;
    this.later(first ? .4 : .2, () => this.ask());
  }
  ask() { if (this.flyT >= 0 || this.si >= this.spots.length) return; this.askT = this.time; const s = this.spots[this.si]; audio.say(this.profile === 'toddler' ? `Parlayan yeri ${s.p.n} boya!` : this.si === 0 ? 'Parlayan beneğin karşısı hangi renk? O boyaya bas!' : 'Sıradaki benek! Karşısı hangi renk?', true); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.flyT < 0 && !this.ending && this.askT !== undefined && this.time - this.askT > 10) this.ask();
    if (this.duration && this.time >= this.duration) this.finish(this.done >= 3, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.flyT >= 0 || this.si >= this.spots.length) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, p = this.pots.find(p => Math.hypot(ev.x - p.x, ev.y - p.y) < 80 * tol);
    if (!p) return true;
    const s = this.spots[this.si];
    if (p !== s.p) {
      p.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.profile === 'toddler' ? `Bu ${p.n}. ${s.p.n[0].toLocaleUpperCase('tr-TR') + s.p.n.slice(1)} boyayı bul!` : `Bu ${p.n}. Karşı kanattaki beneğe iyi bak!`, true); }
      return true;
    }
    s.painted = this.time; this.si++; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2);
    audio.sfx.splash(); this.fx.burst(BX + s.x, BY + s.y, { n: 18, colors: [p.c, '#ffffff'], speed: 200, life: .6, size: 5, gravity: 120 });
    if (this.si < this.spots.length) { this.talkT = this.time; audio.say(['Aynısı oldu!', 'Tam eşi!', 'Güzel boyadın!'][this.si % 3], true); this.later(1.2, () => this.ask()); return true; }
    this.later(.9, () => this.complete());
    return true;
  }
  complete() {
    this.flyT = this.time; this.done++; this.score += 40; audio.sfx.win(); this.fx.confetti(BX, BY - 100, this.spots.map(s => s.p.c).concat('#ffffff'), 60);
    audio.say(['İki kanat da aynı oldu! Kelebek uçuyor!', 'Ne güzel bir kelebek! Uç uç kelebek!', 'Simetri tamam! Güle güle kelebek!'][this.done % 3], true);
    if (this.done >= this.goal) { this.ending = true; this.later(3, () => { audio.sfx.cheer(); audio.say('Bütün kelebekleri boyadın! Bahçe rengârenk oldu!', true); }); this.later(5.4, () => this.finish(true, 'KELEBEK RESSAMI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(3, () => this.showBanner(`ETAP ${st}`, 'Daha çok benek!')); }
    this.later(3.6, () => this.newFly(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#bfe8ff', '#e8f8ff', '#c8f0b0']); g.fillRect(0, 0, W, H);
    let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.fillStyle = lg(g, 0, 520, 0, H, ['#7ac85a', '#4a9a3a']); g.fillRect(0, 540, W, H - 540);
    for (let i = 0; i < 70; i++) { const x = r() * W, y = 545 + r() * 170, col = ['#ff6a8a', '#ffd02a', '#ffffff', '#b88aff'][i % 4]; g.strokeStyle = '#3a8a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 18); g.stroke(); for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 5, y - 20 + Math.sin(k * 1.26) * 5, 4, col); circle(g, x, y - 20, 3, '#ffb020'); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    let ox = 0, oy = 0, flap = 1, sc = clamp((this.time - this.born) / .5, 0, 1);
    if (this.flyT >= 0) { const k = clamp((this.time - this.flyT) / 3.4, 0, 1); ox = Math.sin(k * 9) * 80 + k * 500; oy = -k * 520; flap = .45 + .55 * Math.abs(Math.cos(t * 14)); sc *= 1 - k * .5; }
    else flap = .9 + .1 * Math.sin(t * 2.5);
    g.save(); g.translate(BX + ox, BY + oy); g.scale(sc, sc);
    if (this.flyT < 0) softShadow(g, 0, 190, 200, 22, .25, 0, 0);
    for (const d of [-1, 1]) {
      g.save(); g.scale(flap, 1);
      g.save(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 16; wingPath(g, d); g.fillStyle = rg(g, d * 120, -40, 10, d * 120, -10, 240, ['#ffffff', this.base, shade(this.base, -.2)]); g.fill(); g.restore();
      wingPath(g, d); g.strokeStyle = '#3a2a4a'; g.lineWidth = 7; g.stroke();
      g.save(); wingPath(g, d); g.clip(); g.strokeStyle = 'rgba(60,40,80,.25)'; g.lineWidth = 3; for (const a of [-1.1, -.6, -.1, .5, 1]) { g.beginPath(); g.moveTo(0, 5); g.lineTo(d * Math.cos(a) * 260, Math.sin(a) * 200); g.stroke(); } g.restore();
      for (let i = 0; i < this.spots.length; i++) {
        const s = this.spots[i], x = d * s.x, y = s.y;
        const show = d === -1 || s.painted;
        if (show) { const k = d === 1 ? clamp((this.time - s.painted) / .3, 0, 1) : 1; circle(g, x, y, s.r * k, rg(g, x - s.r * .3, y - s.r * .3, 2, x, y, s.r, [shade(s.p.c, .4), s.p.c, shade(s.p.c, -.25)]), '#3a2a4a', 4); circle(g, x - s.r * .3, y - s.r * .3, s.r * .2 * k, 'rgba(255,255,255,.6)'); }
        else { g.setLineDash([8, 6]); circle(g, x, y, s.r, 'rgba(255,255,255,.5)', '#7a6a8a', 3); g.setLineDash([]); if (i === this.si && this.flyT < 0) { glow(g, x, y, s.r * 2.2, '#ffffff', .5 + .3 * Math.sin(t * 6)); circle(g, x, y, s.r + 8 + Math.sin(t * 6) * 3, null, '#ffffff', 4); if (this.profile !== 'adult') circle(g, -x, y, s.r + 8 + Math.sin(t * 6) * 3, null, 'rgba(255,255,255,.9)', 4); } }
      }
      g.restore();
    }
    // gövde
    ellipse(g, 0, 30, 16, 105, lg(g, -16, 0, 16, 0, ['#2a1a3a', '#6a4a7a', '#2a1a3a'])); for (let i = 0; i < 6; i++) ellipse(g, 0, -20 + i * 22, 14, 3, 'rgba(255,255,255,.15)');
    circle(g, 0, -88, 22, rg(g, -6, -94, 2, 0, -88, 22, ['#8a6a9a', '#3a2a4a'])); for (const d of [-1, 1]) { circle(g, d * 9, -92, 6, '#ffffff'); circle(g, d * 9, -91, 3, '#1a0a2a'); g.strokeStyle = '#3a2a4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(d * 8, -106); g.quadraticCurveTo(d * 20, -150, d * 40, -160); g.stroke(); circle(g, d * 40, -160, 6, '#3a2a4a'); }
    g.strokeStyle = '#3a2a4a'; g.lineWidth = 3; g.beginPath(); g.arc(0, -82, 8, .3, Math.PI - .3); g.stroke();
    g.restore();
    for (const p of this.pots) {
      const sh = p.shake ? Math.sin(t * 50) * 7 * p.shake : 0; if (p.shake) p.shake = Math.max(0, p.shake - .03);
      const S = this.spots[this.si];
      if (this.profile === 'toddler' && S && this.flyT < 0 && p === S.p && this.time - this.askT > 4) glow(g, p.x, p.y, 100, '#ffffff', .45 + .2 * Math.sin(t * 5));
      softShadow(g, p.x, p.y + 48, 60, 12, .35, 0, 0);
      g.fillStyle = lg(g, p.x - 50, 0, p.x + 50, 0, ['#8a8e98', '#e8ecf4', '#9a9ea8']); g.beginPath(); g.moveTo(p.x - 50 + sh, p.y - 30); g.lineTo(p.x + 50 + sh, p.y - 30); g.lineTo(p.x + 42 + sh, p.y + 46); g.lineTo(p.x - 42 + sh, p.y + 46); g.closePath(); g.fill();
      ellipse(g, p.x + sh, p.y - 30, 50, 14, rg(g, p.x - 15, p.y - 34, 2, p.x, p.y - 30, 50, [shade(p.c, .4), p.c, shade(p.c, -.2)])); g.fillStyle = p.c; g.beginPath(); g.moveTo(p.x + 20 + sh, p.y - 26); g.quadraticCurveTo(p.x + 30 + sh, p.y, p.x + 24 + sh, p.y + 10); g.quadraticCurveTo(p.x + 16 + sh, p.y, p.x + 14 + sh, p.y - 26); g.fill();
      text(g, p.n.toLocaleUpperCase('tr-TR'), p.x, p.y + 68, 18, shade(p.c, -.45), { stroke: 'rgba(255,255,255,.9)', shadowBlur: 0 });
    }
    vignette(g, .12, 480);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 20, 250, 56, 28, 'rgba(255,255,255,.94)', '#a85aff', 4); text(g, `KELEBEK: ${this.done} / ${this.goal}`, 1135, 48, 20, '#4a1a7a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s / 560, s / 560); for (const d of [-1, 1]) { wingPath(g, d); g.fillStyle = '#c8a0ff'; g.fill(); circle(g, d * 95, -70, 34, d < 0 ? '#ff3a4a' : '#ff3a4a'); } ellipse(g, 0, 30, 16, 105, '#3a2a4a'); g.restore(); }
}
register(Butterfly);
