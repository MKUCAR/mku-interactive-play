// Kaya Tırmanışı — ayıcık bir tırmanma duvarında! Sırayla bir sağda bir solda parlayan tutamaklara bas (ya da
// bas, uzan): ayıcık o tutamağa uzanıp bir adım yükselir, duvar aşağı kayar. Zirvedeki bayrağa ulaş! Minik: 10
// tutamak, büyük ve yakın. Çocuk: 16 tutamak. Yetişkin: 22 tutamak; parlayan tutamak 4 saniyede ufalanır, geç
// kalırsan ayıcık bir adım geri kayar (oyun bitmez). Sağ-sol koordinasyonu ve uzanma hareketi.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const STEP = 130, HC = ['#ff5a5a', '#3a9aff', '#ffd23a', '#3ac85a', '#c86aff'];

export class Climb extends Game {
  static meta = {
    id: 'climb', title: 'Kaya Tırmanışı', tagline: 'Sağda solda parlayan tutamaklara bas, ayıcık zirveye tırmansın!', category: 'Spor',
    color: '#c8783a', music: 'drive', bpm: 112,
    tutorial: [
      { text: 'Tutamağa bas', say: 'Parlayan tutamağa bas. Ayıcık uzanıp yukarı tırmanır!' },
      { text: 'Zirveye çık', say: 'Bir sağ, bir sol! Zirvedeki bayrağa ulaş!' },
    ],
  };
  setup() {
    this.goal = { toddler: 10, child: 16, adult: 22 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.h = 0; this.view = 0; this.side = 1; this.reach = null; this.slipT = -9;
    this.holds = []; for (let i = 0; i <= this.goal + 3; i++) this.holds.push(this.mkHold(i));
    this.later(.3, () => audio.say('Tırmanışa hazır! Parlayan tutamağa bas.', true)); this.armT = this.time + .3;
  }
  mkHold(i) { const L = i % 2 === 0, spread = this.profile === 'toddler' ? 140 : 190; return { i, x: 640 + (L ? -1 : 1) * (spread + this.random() * 60), c: HC[i % HC.length], r: (this.profile === 'toddler' ? 46 : 38) + this.random() * 6, rot: this.random() * TAU, deco: [0, 1].map(() => ({ x: 640 + (this.random() - .5) * 900, c: HC[Math.floor(this.random() * 5)], r: 14 + this.random() * 12 })) }; }
  hy(i) { return 470 - (i - this.view) * STEP - STEP; }
  get next() { return this.holds[this.h]; }
  get progress() { return this.h / this.goal; }
  get pads() { if (this.ending || this.reach) return []; const n = this.next; return n ? [{ x: n.x, y: this.hy(n.i) }] : []; }
  endSub() { return `${this.h} tutamak tırmanıldı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.view += (this.h - this.view) * Math.min(1, dt * 4);
    if (this.profile === 'adult' && !this.ending && !this.reach && this.status === 'running' && this.h > 0 && this.time - this.armT > 4.2) this.slip();
    if (!this.ending && !this.reach && this.time - this.armT > 9 && this.time - this.talkT > 9) { this.talkT = this.time; this.hintT = this.time; audio.say(this.next && this.next.x < 640 ? 'Soldaki parlayan tutamağa bas!' : 'Sağdaki parlayan tutamağa bas!', true); }
  }
  slip() { this.h = Math.max(0, this.h - 1); this.slipT = this.time; this.armT = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); audio.say(['Ayy, kaydık! Tekrar uzan!', 'Tutamak ufalandı! Hızlı ol!'][this.misses % 2], true); }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.reach) return true;
    const n = this.next, tol = ev.source === 'camera' ? 1.3 : 1; if (!n) return true;
    if (Math.hypot(ev.x - n.x, ev.y - this.hy(n.i)) < (n.r + 50) * tol) {
      this.hits++; this.combo++; this.score += 8 + Math.min(8, this.combo); this.reach = { x: n.x, t: this.time };
      audio.sfx.hit(); audio.noteOn('cl' + this.hits, [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25][this.h % 8], .07, 'triangle'); this.later(.25, () => audio.noteOff('cl' + this.hits));
      this.later(.35, () => { this.h++; this.reach = null; this.armT = this.time; this.fx.burst(n.x, this.hy(n.i) + STEP, { n: 8, colors: [n.c, '#ffffff'], speed: 100, life: .4, size: 4 });
        if (this.h >= this.goal) { this.ending = true; this.later(.6, () => { audio.sfx.cheer(); this.fx.confetti(640, 200, ['#ff5a5a', '#ffd23a', '#3a9aff'], 90); audio.say('Zirveye ulaştın! Bayrağı diktin, harika tırmancı!', true); }); this.later(4, () => this.finish(true, 'ZİRVE!')); return; }
        const st = Math.min(3, 1 + Math.floor(this.h / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Daha yükseğe!'); }
        if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say(this.goal - this.h <= 3 ? 'Zirve çok yakın!' : ['Yukarı!', 'Süper uzandın!', 'Bir sağ, bir sol!'][this.h % 3], true); } });
    } else { const o = this.holds.find(o => o.i > this.h && Math.hypot(ev.x - o.x, ev.y - this.hy(o.i)) < o.r + 30); if (o && this.time - this.talkT > 1.5) { this.talkT = this.time; audio.sfx.soft(); audio.say('O çok yüksek! Parlayan tutamağa bas.', true); } }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#7ac8ff', '#c8e8ff']); g.fillRect(0, 0, W, H);
    for (const [x, y, s] of [[160, 120, 1], [1100, 200, 1.3], [980, 80, .8]]) { for (const [dx, r] of [[-40, 30], [0, 44], [42, 32]]) circle(g, x + dx * s, y, r * s, 'rgba(255,255,255,.85)'); }
    g.fillStyle = '#8aa8c8'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, 520); g.lineTo(140, 420); g.lineTo(260, 560); g.lineTo(0, H); g.fill(); g.beginPath(); g.moveTo(W, H); g.lineTo(W, 480); g.lineTo(1120, 380); g.lineTo(1000, 560); g.lineTo(W, H); g.fill();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const wx0 = 300, wx1 = 980, top = this.hy(this.goal + 1);
    g.fillStyle = lg(g, wx0, 0, wx1, 0, ['#8a6a4a', '#b88a5a', '#a07a4a', '#8a6a4a']); g.fillRect(wx0, Math.max(-10, top), wx1 - wx0, H + 10 - Math.max(-10, top));
    g.strokeStyle = 'rgba(60,40,20,.25)'; g.lineWidth = 2; for (let k = -1; k < 8; k++) { const y = ((k * 120 + (this.view * STEP) % 120) + 720) % 840 - 60; if (y < top) continue; g.beginPath(); g.moveTo(wx0, y); g.lineTo(wx1, y + 20); g.stroke(); }
    if (top > -60) { g.strokeStyle = '#5a4a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(640, top + 10); g.lineTo(640, top - 80); g.stroke(); g.fillStyle = '#ff3a3a'; g.beginPath(); g.moveTo(640, top - 80); g.lineTo(700 + Math.sin(t * 6) * 4, top - 64); g.lineTo(640, top - 48); g.fill(); star(g, 662, top - 64, 8, '#ffe27a'); }
    for (const o of this.holds) { const y = this.hy(o.i); if (y < -60 || y > H + 60) continue; for (const d of o.deco) { if (y > top) { g.save(); g.translate(d.x, y + 50); g.rotate(o.rot); rrect(g, -d.r, -d.r * .7, d.r * 2, d.r * 1.4, d.r * .5, shade(d.c, -.3)); g.restore(); } } }
    for (const o of this.holds) {
      const y = this.hy(o.i); if (y < -60 || y > H + 60 || o.i > this.goal) continue; const isN = o.i === this.h && !this.ending, crum = this.profile === 'adult' && isN && this.h > 0 ? clamp((this.time - this.armT) / 4.2, 0, 1) : 0;
      if (isN) glow(g, o.x, y, 90 + 10 * Math.sin(t * 6), '#ffffff', .6);
      g.save(); g.translate(o.x + (crum > .6 ? Math.sin(t * 50) * 3 * crum : 0), y); g.rotate(o.rot); g.fillStyle = rg(g, -o.r * .3, -o.r * .3, 2, 0, 0, o.r, [shade(o.c, .3), o.c, shade(o.c, -.35)]); g.beginPath(); for (let k = 0; k < 7; k++) { const a = k * TAU / 7, rr = o.r * (k % 2 ? .82 : 1); k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * .8) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * .8); } g.closePath(); g.fill(); circle(g, 0, 0, 5, '#4a3a2a'); g.restore();
      if (isN && crum > 0) { g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.arc(o.x, y, o.r + 18, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - crum)); g.stroke(); }
    }
    // ip ve ayıcık
    const sl = this.time - this.slipT < .5 ? Math.sin((this.time - this.slipT) * 20) * 10 : 0, by = 470 + sl, rch = this.reach ? clamp((this.time - this.reach.t) / .35, 0, 1) : 0, bx = 640 + (this.reach ? (this.reach.x - 640) * .25 * rch : 0);
    g.strokeStyle = '#ff5a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(bx, by - 40); g.lineTo(640, Math.max(-20, top - 20)); g.stroke();
    if (this.reach) { g.strokeStyle = '#8a5a32'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx, by - 20); g.lineTo(bx + (this.reach.x - bx) * rch, by - 20 - (STEP - 20) * rch); g.stroke(); }
    drawAnimal(g, { id: 'bear', moving: !!this.reach, dir: this.next && this.next.x < 640 ? -1 : 1 }, bx, by, 1.05, t, 1);
    // yükseklik
    rrect(g, 1180, 120, 24, 480, 12, 'rgba(255,255,255,.6)'); rrect(g, 1180, 120 + 480 * (1 - this.h / this.goal), 24, 480 * this.h / this.goal, 12, '#3ac85a'); circle(g, 1192, 120 + 480 * (1 - this.h / this.goal), 16, '#8a5a32', '#ffffff', 3);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 664, 400, 44, 22, 'rgba(255,255,255,.94)', '#c8783a', 3); text(g, `TUTAMAK: ${this.h} / ${this.goal}`, 640, 686, 20, '#5a3a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .32, y - s * .42, s * .64, s * .84, s * .08, '#b88a5a'); for (const [dx, dy, c] of [[-.15, .25, '#ff5a5a'], [.15, 0, '#3a9aff'], [-.12, -.25, '#ffd23a']]) circle(g, x + dx * s, y + dy * s, s * .08, c); drawAnimal(g, { id: 'bear', moving: false, dir: 1 }, x + s * .05, y + s * .2, s / 520, t, 1); }
}
register(Climb);
