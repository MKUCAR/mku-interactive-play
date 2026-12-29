// Sihirli Ayna — ortada sihirli bir ayna var. Soldaki resmin aynadaki yansıması sağda, ama yansımanın bazı kareleri
// eksik! Sağ taraftaki eksik karelere basarak yansımayı tamamla. Tamamlanınca resim canlanır. Minik: 3×3, 2 eksik kare.
// Çocuk: 4×4, 3–4 eksik. Yetişkin: 5×5, 5–6 eksik ve iki renk; yanlış kare hata sayılır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const PAL = [['#ff5a8a', '#ffd23a'], ['#3a9aff', '#7affc8'], ['#a050e8', '#ff9a3a'], ['#2ab84a', '#ffe27a'], ['#e8303a', '#3a3aaa']];
const GY = 190, GH = 460;

export class Mirror extends Game {
  static meta = {
    id: 'mirror', title: 'Sihirli Ayna', tagline: 'Aynadaki yansımanın eksik karelerini bul ve doldur!', category: 'Eğitim',
    color: '#7ad8ff', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Aynaya bak', say: 'Sihirli ayna soldaki resmi sağa yansıtıyor. Ama bazı kareler eksik!' },
      { text: 'Eksikleri doldur', say: 'Sağ tarafta boş kalan doğru karelere bas, yansıma tamamlansın.' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile]; this.progressVisible = false;
    this.n = { toddler: 3, child: 4, adult: 5 }[this.profile]; this.cs = Math.min(150, Math.floor(GH / this.n)); this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.grid = []; this.miss = []; this.lock = true; this.alive = -9; this.flash = [];
    this.later(.4, () => this.newRound(true));
  }
  get progress() { const tot = this.missN || 1; return (this.done + (tot - this.miss.length) / tot * .9) / this.goal; }
  cellXY(side, r, c) { const n = this.n, cs = this.cs, gw = n * cs, x0 = side < 0 ? 610 - gw : 670; return { x: x0 + c * cs + cs / 2, y: GY + (GH - n * cs) / 2 + r * cs + cs / 2 }; }
  get pads() { if (this.lock) return []; const out = this.miss.map(m => ({ ...this.cellXY(1, m.r, m.c), m })); for (let r = 0; r < this.n; r++) for (let c = 0; c < this.n; c++) if (!this.miss.some(m => m.r === r && m.c === c)) out.push({ ...this.cellXY(1, r, c) }); return out; }
  endSub() { return `${this.done} yansıma tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  val(side, r, c) { return side < 0 ? this.grid[r][c] : this.grid[r][this.n - 1 - c]; }
  newRound(first) {
    if (this.ending) return;
    const n = this.n, two = this.profile === 'adult'; this.pal = PAL[(this.done + Math.floor(this.random() * 5)) % PAL.length];
    let tr = 0; do { this.grid = Array.from({ length: n }, () => Array.from({ length: n }, () => this.random() < .5 ? (two && this.random() < .4 ? 2 : 1) : 0)); tr++; } while (tr < 40 && this.grid.flat().filter(v => v).length < n + 1);
    const filled = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (this.val(1, r, c)) filled.push({ r, c });
    filled.sort(() => this.random() - .5); const k = this.profile === 'toddler' ? 2 : this.profile === 'child' ? 3 + Math.floor(this.random() * 2) : 5 + Math.floor(this.random() * 2);
    this.miss = filled.slice(0, Math.min(k, filled.length)); this.missN = this.miss.length; this.lock = false; this.ask = this.time; this.flash = [];
    audio.say(first ? `Sihirli aynada ${this.missN} kare eksik. Sağ tarafta onları bul!` : `Yeni resim! ${this.missN} kare eksik.`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (!this.ending && !this.lock && this.time - this.ask > 11) { this.ask = this.time; const m = this.miss[0]; if (m) { this.flash.push({ side: -1, r: m.r, c: this.n - 1 - m.c, t: this.time }); audio.say('Sol taraftaki parlayan kareye bak. Aynada nereye düşer?', true); } }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.lock) return true;
    const n = this.n, cs = this.cs, p0 = this.cellXY(1, 0, 0), c = Math.floor((ev.x - (p0.x - cs / 2)) / cs), r = Math.floor((ev.y - (p0.y - cs / 2)) / cs);
    if (c < 0 || r < 0 || c >= n || r >= n) { const a = this.cellXY(-1, 0, 0); if (ev.x < 640 && ev.x > a.x - cs / 2 && this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Sol taraf tamam. Sağ taraftaki boşluklara bas!', true); } return true; }
    const m = this.miss.find(m => m.r === r && m.c === c);
    if (m) { this.miss.splice(this.miss.indexOf(m), 1); m.t = this.time; this.flash.push({ side: 1, r, c, t: this.time, ok: true }); this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.pop(1 + (this.missN - this.miss.length) * .1); const q = this.cellXY(1, r, c); this.fx.burst(q.x, q.y, { n: 12, colors: ['#ffffff', this.pal[0], this.pal[1]], speed: 160, life: .6, size: 5 });
      if (!this.miss.length) this.roundDone(); else if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(['Doğru!', 'Evet, yansıması orada!', 'Aferin!'][this.hits % 3], true); } }
    else if (this.val(1, r, c)) { audio.sfx.soft(); }
    else { this.flash.push({ side: 1, r, c, t: this.time, bad: true }); this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Burası aynada boş. Soldaki resme bak!', true); } }
    return true;
  }
  roundDone() {
    this.lock = true; this.done++; this.alive = this.time; this.score += 25; audio.sfx.win(); this.fx.confetti(640, 300, ['#ffffff', this.pal[0], this.pal[1]], 60);
    audio.say(['Yansıma tamam! Resim canlandı!', 'Ayna ayna, ne güzel resim!', 'Harika, tıpatıp aynı!'][this.done % 3], true);
    if (this.done >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Sihirli aynanın ustası oldun!', true); }); this.later(5, () => this.finish(true, 'AYNA USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni resim!')); }
    this.later(3, () => this.newRound(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 360, 60, 640, 360, 820, ['#3a2a6a', '#24184a', '#120a28']); g.fillRect(0, 0, W, H);
    let sd = 83; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 120; i++) circle(g, r() * W, r() * H, r() * 1.4 + .3, `rgba(255,255,255,${.1 + r() * .3})`);
    return c;
  }
  cell(g, x, y, cs, v, a) { if (!v) { rrect(g, x - cs / 2 + 4, y - cs / 2 + 4, cs - 8, cs - 8, 10, 'rgba(255,255,255,.07)', 'rgba(255,255,255,.18)', 2); return; } const col = this.pal[v - 1]; g.save(); g.globalAlpha = a; rrect(g, x - cs / 2 + 4, y - cs / 2 + 4, cs - 8, cs - 8, 12, lg(g, 0, y - cs / 2, 0, y + cs / 2, [shade(col, .35), col, shade(col, -.25)])); ellipse(g, x - cs * .18, y - cs * .22, cs * .18, cs * .07, 'rgba(255,255,255,.45)', -.3); g.restore(); }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (!this.grid.length) return;
    const n = this.n, cs = this.cs, gw = n * cs, gy = GY + (GH - n * cs) / 2, al = this.time - this.alive < 2.5 ? 1 - (this.time - this.alive) / 2.5 : 0;
    // çerçeveler
    rrect(g, 610 - gw - 16, gy - 16, gw + 32, gw + 32, 18, 'rgba(255,255,255,.06)', '#c8b8ff', 3); rrect(g, 670 - 16, gy - 16, gw + 32, gw + 32, 18, 'rgba(160,220,255,.1)', '#7ad8ff', 3);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const L = this.cellXY(-1, r, c); this.cell(g, L.x, L.y, cs, this.grid[r][c], 1);
      const R = this.cellXY(1, r, c), m = this.miss.some(m => m.r === r && m.c === c); this.cell(g, R.x, R.y, cs, m ? 0 : this.val(1, r, c), m ? 1 : .88);
    }
    for (const f of this.flash) { const k = (this.time - f.t) / .8; if (k > 1 && !(f.side < 0 && this.time - f.t < 3)) continue; const p = this.cellXY(f.side, f.r, f.c); if (f.side < 0 && this.time - f.t < 3) { g.strokeStyle = `rgba(255,226,90,${.6 + .4 * Math.sin(t * 8)})`; g.lineWidth = 6; g.strokeRect(p.x - cs / 2 + 2, p.y - cs / 2 + 2, cs - 4, cs - 4); } else if (k < 1) { g.strokeStyle = f.bad ? `rgba(255,80,80,${1 - k})` : `rgba(255,255,255,${1 - k})`; g.lineWidth = 6; g.strokeRect(p.x - cs / 2 + 2, p.y - cs / 2 + 2, cs - 4, cs - 4); } }
    if (al > 0) { glow(g, 640, gy + gw / 2, gw * 1.2, this.pal[0], al * .5); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t * 2; star(g, 640 + Math.cos(a) * gw * .8, gy + gw / 2 + Math.sin(a) * gw * .5, 12, `rgba(255,255,255,${al})`); } }
    // ayna
    g.fillStyle = lg(g, 628, 0, 652, 0, ['rgba(200,240,255,.2)', 'rgba(255,255,255,.95)', 'rgba(200,240,255,.2)']); g.fillRect(630, gy - 40, 20, gw + 80); for (let i = 0; i < 5; i++) { const y = gy - 30 + ((t * 80 + i * 90) % (gw + 60)); circle(g, 640, y, 3, 'rgba(255,255,255,.9)'); }
    rrect(g, 600, gy - 70, 80, 36, 18, '#c8a8ff'); text(g, 'AYNA', 640, gy - 52, 16, '#2a1a5a', { stroke: null, shadowBlur: 0 });
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 48, 24, 'rgba(255,255,255,.94)', '#7ad8ff', 3); text(g, `RESİM ${Math.min(this.done + 1, this.goal)}/${this.goal}  ·  EKSİK ${this.miss.length}`, 640, 44, 20, '#1a1a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { const c = s * .13; for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), cc = i % 3, on = [1, 0, 1, 1, 1, 0, 0, 1, 1][i]; rrect(g, x - s * .44 + cc * c, y - s * .2 + r * c, c - 3, c - 3, 3, on ? '#ff5a8a' : 'rgba(255,255,255,.2)'); rrect(g, x + s * .05 + (2 - cc) * c, y - s * .2 + r * c, c - 3, c - 3, 3, on && i !== 3 ? '#ff5a8a' : 'rgba(255,255,255,.2)'); } g.fillStyle = '#ffffff'; g.fillRect(x - 2, y - s * .26, 4, s * .5); }
}
register(Mirror);
