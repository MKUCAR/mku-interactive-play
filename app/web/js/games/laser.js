// Işık Yolu — soldaki fener bir ışık ışını gönderiyor. Tahtadaki aynalara basınca ayna döner ( / ↔ \ ) ve ışın başka
// yöne seker. Aynaları doğru çevirip ışını kristale ulaştır: kristal parlar, yeni bölüm başlar. Minik: 1–2 ayna. Çocuk:
// 2–3 ayna. Yetişkin: 3–4 ayna ve yolda olmayan şaşırtmaca aynalar. Mantık ve yön kavramı (sağ, sol, yukarı, aşağı).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const CW = 9, CH = 5, CS = 110, X0 = 145, Y0 = 100;
const cx = c => X0 + c * CS + CS / 2, cy = r => Y0 + r * CS + CS / 2;

export class Laser extends Game {
  static meta = {
    id: 'laser', title: 'Işık Yolu', tagline: 'Aynaları çevir, ışığı kristale ulaştır!', category: 'Dikkat',
    color: '#ff3ac8', music: 'space', bpm: 96,
    tutorial: [
      { text: 'Aynaya bas', say: 'Aynaya basınca ayna döner, ışık başka yöne seker.' },
      { text: 'Kristale ulaş', say: 'Işığı parlayan kristale ulaştır!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 6, adult: 7 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.mirrors = []; this.gem = null; this.beam = []; this.winT = -9;
    this.later(.4, () => this.newLevel(true));
  }
  get progress() { return this.done / this.goal; }
  get pads() { if (this.winT > 0) return []; const bad = this.mirrors.filter(m => m.sol && m.o !== m.sol); return bad.map(m => ({ x: cx(m.c), y: cy(m.r) })); }
  endSub() { return `${this.done} kristal parladı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  gen() {
    const P = this.profile, nm = P === 'toddler' ? 1 + Math.floor(this.random() * 2) : P === 'child' ? 2 + Math.floor(this.random() * 2) : 3 + Math.floor(this.random() * 2);
    for (let tries = 0; tries < 200; tries++) {
      const r0 = Math.floor(this.random() * CH), used = new Set(), ms = []; let c = -1, r = r0, dx = 1, dy = 0, ok = true;
      for (let i = 0; i <= nm && ok; i++) {
        const len = 1 + Math.floor(this.random() * 3); for (let s = 0; s < len; s++) { c += dx; r += dy; if (c < 0 || c >= CW || r < 0 || r >= CH || used.has(c + ',' + r)) { ok = false; break; } used.add(c + ',' + r); }
        if (!ok) break;
        if (i === nm) { this.gem = { c, r }; break; }
        const turn = this.random() < .5 ? 1 : -1, odx = dx !== 0 ? 0 : turn, ody = dx !== 0 ? turn : 0;
        const o = (odx === -dy && ody === -dx) ? '/' : '\\'; ms.push({ c, r, sol: o }); dx = odx; dy = ody;
      }
      if (ok && this.gem && ms.length === nm) { this.r0 = r0; this.mirrors = ms.map(m => ({ ...m, o: m.sol === '/' ? '\\' : '/', flipT: -9 }));
        if (P !== 'toddler') { for (const m of this.mirrors) if (this.random() < .35) m.o = m.sol; if (this.mirrors.every(m => m.o === m.sol)) this.mirrors[0].o = this.mirrors[0].sol === '/' ? '\\' : '/'; }
        const nd = P === 'adult' ? 2 : P === 'child' ? 1 : 0; for (let k = 0; k < 40 && nd > this.mirrors.filter(m => !m.sol).length; k++) { const c2 = Math.floor(this.random() * CW), r2 = Math.floor(this.random() * CH); if (!used.has(c2 + ',' + r2) && !(this.gem.c === c2 && this.gem.r === r2)) { used.add(c2 + ',' + r2); this.mirrors.push({ c: c2, r: r2, sol: null, o: this.random() < .5 ? '/' : '\\', flipT: -9 }); } }
        return true; }
    }
    this.r0 = 2; this.gem = { c: 6, r: 2 }; this.mirrors = []; return false;
  }
  newLevel(first) {
    if (this.ending) return; this.gen(); this.winT = -9; this.ask = this.time; this.born = this.time; this.trace(); for (let k = 0; k < 4 && this.lit && this.mirrors.length; k++) { const m = this.mirrors[k % this.mirrors.length]; m.o = m.o === '/' ? '\\' : '/'; this.trace(); }
    audio.say(first ? 'Işık yolu! Aynalara basıp çevir, ışığı kristale ulaştır.' : 'Yeni bölüm! Işığı kristale ulaştır.', true);
  }
  trace() {
    let c = -1, r = this.r0, dx = 1, dy = 0; const pts = [{ x: X0 - 40, y: cy(r) }]; this.lit = false;
    for (let s = 0; s < 80; s++) { c += dx; r += dy; if (c < 0 || c >= CW || r < 0 || r >= CH) { pts.push({ x: clamp(cx(c), X0 - 20, X0 + CW * CS + 20), y: clamp(cy(r), Y0 - 20, Y0 + CH * CS + 20) }); break; }
      if (this.gem.c === c && this.gem.r === r) { pts.push({ x: cx(c), y: cy(r) }); this.lit = true; break; }
      const m = this.mirrors.find(m => m.c === c && m.r === r); if (m) { pts.push({ x: cx(c), y: cy(r) }); const ndx = m.o === '/' ? -dy : dy, ndy = m.o === '/' ? -dx : dx; dx = ndx; dy = ndy; } }
    this.beam = pts;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (!this.ending && this.winT < 0 && this.mirrors.length && this.time - this.ask > 12) { this.ask = this.time; this.hintT = this.time; audio.say('Işığın gittiği yolu izle. Parlayan aynayı çevir!', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.winT > 0) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, m = this.mirrors.find(m => Math.abs(ev.x - cx(m.c)) < CS * .55 * tol && Math.abs(ev.y - cy(m.r)) < CS * .55 * tol); if (!m) return true;
    m.o = m.o === '/' ? '\\' : '/'; m.flipT = this.time; this.hits++; audio.sfx.whoosh(); const id = 'lz' + this.hits; audio.noteOn(id, [392, 523.25, 659.25, 783.99][this.hits % 4], .07, 'bell'); this.later(.4, () => audio.noteOff(id));
    this.trace(); this.ask = this.time;
    if (this.lit) {
      this.winT = this.time; this.done++; this.score += 20; audio.sfx.win(); this.fx.burst(cx(this.gem.c), cy(this.gem.r), { n: 24, colors: ['#ff3ac8', '#ffffff', '#3ad8ff'], speed: 220, life: .7, size: 5 });
      this.later(.4, () => audio.say(['Kristal parladı!', 'Işık yolunu buldun!', 'Harika düşündün!'][this.done % 3], true));
      if (this.done >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün kristaller parladı! Işık ustası!', true); }); this.later(5, () => this.finish(true, 'IŞIK USTASI!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.8, () => this.showBanner(`ETAP ${st}`, 'Daha çok ayna!')); }
      this.later(2.8, () => this.newLevel(false));
    }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 360, 50, 640, 360, 800, ['#1a1438', '#0a0820']); g.fillRect(0, 0, W, H);
    for (let r = 0; r < CH; r++) for (let c2 = 0; c2 < CW; c2++) rrect(g, X0 + c2 * CS + 4, Y0 + r * CS + 4, CS - 8, CS - 8, 14, (r + c2) % 2 ? 'rgba(120,100,220,.16)' : 'rgba(120,100,220,.1)', 'rgba(160,140,255,.25)', 1.5);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // fener
    const ey = cy(this.r0 ?? 2); rrect(g, X0 - 110, ey - 34, 80, 68, 14, lg(g, 0, ey - 34, 0, ey + 34, ['#8a8aa8', '#4a4a68']), '#2a2a40', 3); circle(g, X0 - 32, ey, 20, '#ff3ac8'); glow(g, X0 - 32, ey, 50, '#ff3ac8', .7);
    // ışın
    if (this.beam.length > 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round'; for (const [w, a] of [[26, .15], [12, .4], [4, 1]]) { g.strokeStyle = a === 1 ? '#ffffff' : `rgba(255,58,200,${a})`; g.lineWidth = w + Math.sin(t * 20) * (w > 20 ? 4 : 0); g.beginPath(); this.beam.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); } g.restore(); }
    // kristal
    if (this.gem) { const x = cx(this.gem.c), y = cy(this.gem.r), lit = this.lit; glow(g, x, y, lit ? 90 + 10 * Math.sin(t * 6) : 50, lit ? '#ffffff' : '#3ad8ff', lit ? .9 : .4); g.save(); g.translate(x, y); g.rotate(lit ? t * 2 : Math.sin(t) * .1); g.fillStyle = lg(g, -30, -40, 30, 40, ['#c8f8ff', '#3ad8ff', '#1a6ab8']); g.beginPath(); g.moveTo(0, -40); g.lineTo(30, -10); g.lineTo(18, 36); g.lineTo(-18, 36); g.lineTo(-30, -10); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(-30, -10); g.lineTo(30, -10); g.moveTo(0, -40); g.lineTo(-10, -10); g.lineTo(0, 36); g.lineTo(10, -10); g.closePath(); g.stroke(); g.restore(); }
    // aynalar
    for (const m of this.mirrors) {
      const x = cx(m.c), y = cy(m.r), k = clamp((this.time - m.flipT) / .25, 0, 1), from = m.o === '/' ? -Math.PI / 4 : Math.PI / 4, ang = m.o === '/' ? -Math.PI / 4 : Math.PI / 4, a = k < 1 ? ang + (1 - k) * Math.PI / 2 * (m.o === '/' ? 1 : -1) : ang;
      const hl = m.sol && m.o !== m.sol && (this.profile === 'toddler' || (this.hintT && this.time - this.hintT < 3)); if (hl) glow(g, x, y, 70, '#ffe27a', .5 + .3 * Math.sin(t * 7));
      circle(g, x, y, 44, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.35)', 2);
      g.save(); g.translate(x, y); g.rotate(a); rrect(g, -48, -8, 96, 16, 6, lg(g, 0, -8, 0, 8, ['#ffffff', '#a8d8ff', '#5a7aa8']), '#2a3a5a', 2); g.restore();
    }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 46, 23, 'rgba(30,20,60,.8)', '#ff3ac8', 3); text(g, `KRİSTAL: ${this.done} / ${this.goal}`, 640, 43, 20, '#ffffff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, '#1a1438'); g.strokeStyle = '#ff3ac8'; g.lineWidth = s * .05; g.beginPath(); g.moveTo(x - s * .38, y + s * .12); g.lineTo(x, y + s * .12); g.lineTo(x, y - s * .25); g.stroke(); g.save(); g.translate(x, y + s * .12); g.rotate(-Math.PI / 4); rrect(g, -s * .14, -s * .025, s * .28, s * .05, 2, '#a8d8ff'); g.restore(); circle(g, x, y - s * .28, s * .07, '#3ad8ff'); }
}
register(Laser);
