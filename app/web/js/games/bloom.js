// Çiçek Halısı (deneyim) — çıplak toprak zemin. Basılan ve yürünen yerde çimen biter, çiçekler açar; ne kadar çok yere
// basılırsa bahçe o kadar yeşerir. Bahçenin dörtte biri, yarısı, dörtte üçü dolunca sırasıyla kelebekler, arılar ve uğur
// böcekleri gelir. Kazanma/kaybetme yok; bahçe yeterince dolunca (Minik %45, Çocuk %60, Yetişkin %75) biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const CW = 16, CH = 9, CS = W / CW; // 80 px hücre
const PET = ['#ff7ab0', '#ffd23a', '#ffffff', '#b07aff', '#ff8a3a', '#5ab8ff'];

function flower(g, x, y, s, c, t, ph) {
  g.save(); g.translate(x, y); g.scale(s, s); g.rotate(Math.sin(t * 1.5 + ph) * .08);
  g.strokeStyle = '#3a8a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 22); g.lineTo(0, 0); g.stroke();
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.fillStyle = c; g.beginPath(); g.ellipse(Math.cos(a) * 9, Math.sin(a) * 9, 9, 5.5, a, 0, TAU); g.fill(); }
  circle(g, 0, 0, 5, c === '#ffd23a' ? '#ff8a1a' : '#ffd23a');
  g.restore();
}
function bfly(g, b, t) { const f = .5 + .5 * Math.abs(Math.sin(t * 10 + b.ph)); g.save(); g.translate(b.x, b.y); g.rotate(Math.sin(b.a) * .3); for (const d of [-1, 1]) { g.save(); g.scale(d * f, 1); g.fillStyle = b.c; g.beginPath(); g.ellipse(10, -6, 12, 10, -.4, 0, TAU); g.fill(); g.beginPath(); g.ellipse(8, 8, 8, 7, .4, 0, TAU); g.fill(); g.restore(); } rrect(g, -2, -10, 4, 22, 2, '#2a2a2a'); g.restore(); }
function bee(g, b, t) { g.save(); g.translate(b.x, b.y); ellipse(g, 0, 0, 12, 9, '#ffd02a'); g.fillStyle = '#2a2a2a'; g.fillRect(-3, -9, 4, 18); g.fillRect(5, -8, 3, 16); const f = Math.sin(t * 40) * .4; ellipse(g, -2, -10, 7, 4 + f * 3, 'rgba(230,245,255,.8)', -.4); ellipse(g, 4, -10, 7, 4 - f * 3, 'rgba(230,245,255,.8)', .4); g.restore(); }
function ladybug(g, b, t) { g.save(); g.translate(b.x, b.y); g.rotate(b.a); circle(g, 8, 0, 5, '#2a2a2a'); g.fillStyle = '#e8303a'; g.beginPath(); g.ellipse(0, 0, 10, 8, 0, 0, TAU); g.fill(); g.strokeStyle = '#2a2a2a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke(); for (const [dx, dy] of [[-4, -4], [-4, 4], [3, -3], [3, 3]]) circle(g, dx, dy, 1.8, '#2a2a2a'); g.restore(); }

export class Bloom extends Game {
  static meta = {
    id: 'bloom', title: 'Çiçek Halısı', tagline: 'Bastığın yerde çiçek açar. Bütün bahçeyi yeşert!', category: 'Deneyim',
    color: '#5ac84a', music: 'calm', bpm: 80,
    tutorial: [
      { text: 'Bas, çiçek açsın', say: 'Toprak çok susuz! Bastığın ve yürüdüğün yerde çimen biter, çiçek açar.' },
      { text: 'Bahçeyi doldur', say: 'Her yeri yeşert! Bahçe dolunca kelebekler ve arılar gelecek.' },
    ],
  };
  setup() {
    this.goalPct = { toddler: .45, child: .6, adult: .75 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cells = new Float32Array(CW * CH); this.fl = []; this.critters = []; this.level = 0; this._gr = null;
  }
  get cover() { let s = 0; for (const v of this.cells) s += v >= 1 ? 1 : 0; return s / this.cells.length; }
  get progress() { return this.cover / this.goalPct; }
  get spots() { // en yakın boş hücre (test ve ipucu için)
    let best = -1; for (let i = 0; i < this.cells.length; i++) if (this.cells[i] < 1) { best = i; break; }
    return best < 0 ? [] : [{ x: (best % CW + .5) * CS, y: (Math.floor(best / CW) + .5) * CS }];
  }
  endSub() { return `Bahçenin %${Math.round(this.cover * 100)}'i çiçek açtı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  grow(x, y, amt, rad) {
    const cx = Math.floor(x / CS), cy = Math.floor(y / CS);
    for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) { const X = cx + i, Y = cy + j; if (X < 0 || Y < 0 || X >= CW || Y >= CH) continue; const d = Math.hypot(i, j); if (d > rad + .3) continue; const k = Y * CW + X, was = this.cells[k]; this.cells[k] = Math.min(1.5, was + amt * (1 - d / (rad + 1))); if (was < 1 && this.cells[k] >= 1) { for (let n = 0; n < 3; n++) this.fl.push({ x: X * CS + 10 + this.random() * (CS - 20), y: Y * CS + 10 + this.random() * (CS - 20), c: PET[Math.floor(this.random() * PET.length)], born: this.time, ph: this.random() * 6, s: .8 + this.random() * .5 }); } }
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.feet() || []) this.grow(f.x, f.y, dt * 1.2, 1);
    const cv = this.cover, lv = cv >= this.goalPct * .75 ? 3 : cv >= this.goalPct * .5 ? 2 : cv >= this.goalPct * .25 ? 1 : 0;
    if (lv > this.level) { this.level = lv; const kind = ['', 'bfly', 'bee', 'lady'][lv]; for (let i = 0; i < (lv === 3 ? 6 : 5); i++) this.critters.push({ kind, x: this.random() * W, y: -30 - this.random() * 100, a: this.random() * TAU, ph: this.random() * 6, c: PET[i % PET.length], tx: 0, ty: 0, re: 0 }); audio.sfx.good(); this.talkT = this.time; audio.say(['', 'Kelebekler geldi!', 'Vızzz! Arılar çiçekleri sevdi!', 'Uğur böcekleri de geldi! Bahçe çok güzel!'][lv], true); }
    for (const c of this.critters) {
      c.re -= dt; if (c.re <= 0) { const f = this.fl.length ? this.fl[Math.floor(this.random() * this.fl.length)] : { x: 640, y: 360 }; c.tx = f.x; c.ty = f.y; c.re = 2 + this.random() * 3; }
      const sp = c.kind === 'lady' ? 30 : c.kind === 'bee' ? 140 : 90, d = Math.hypot(c.tx - c.x, c.ty - c.y), da = Math.atan2(c.ty - c.y, c.tx - c.x);
      if (c.kind === 'lady') { c.a += (((da - c.a + Math.PI * 3) % TAU) - Math.PI) * dt * 2; if (c.y < 0) c.y = this.random() * H; } else c.a = da;
      if (d > 8) { c.x += Math.cos(c.kind === 'lady' ? c.a : da) * sp * dt; c.y += Math.sin(c.kind === 'lady' ? c.a : da) * sp * dt + (c.kind === 'bfly' ? Math.sin(this.time * 6 + c.ph) * 30 * dt : 0); }
    }
    if (this.fl.length > 700) this.fl.splice(0, this.fl.length - 700);
    if (!this.ending && this.cover >= this.goalPct) { this.ending = true; audio.sfx.cheer(); audio.say('Bahçe rengârenk çiçek açtı! Harika!', true); this.later(3.4, () => this.finish(true, 'ÇİÇEK BAHÇESİ!')); }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.grow(ev.x, ev.y, .35, 1); return true; }
    if (ev.kind !== 'down') return false;
    if (this.ending) return true;
    this.grow(ev.x, ev.y, 1.1, 1); this.hits++; this.score += 2; audio.sfx.pop(.9 + this.random() * .5); this.fx.burst(ev.x, ev.y, { n: 10, colors: PET, speed: 140, life: .6, size: 4 });
    if (this.time - this.talkT > 12) { this.talkT = this.time; audio.say(['Çiçekler açıyor!', 'Boş yerlere de bas!', 'Bahçe yeşeriyor!'][this.hits % 3], true); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, W, H, ['#9a7a52', '#8a6a42', '#7a5a38']); g.fillRect(0, 0, W, H);
    let sd = 13; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) circle(g, r() * W, r() * H, .8 + r() * 2.2, `rgba(${60 + r() * 60},${40 + r() * 40},20,${.25 + r() * .3})`);
    for (let i = 0; i < 40; i++) ellipse(g, r() * W, r() * H, 6 + r() * 10, 4 + r() * 6, `rgba(160,150,140,${.4 + r() * .3})`, r() * 3);
    return c;
  }
  grassLayer() {
    if (!this._gr) { this._gr = document.createElement('canvas'); this._gr.width = W; this._gr.height = H; this._grDrawn = new Uint8Array(CW * CH); }
    const g = this._gr.getContext('2d');
    for (let k = 0; k < this.cells.length; k++) { const v = this.cells[k], lvl = v >= 1 ? 3 : v >= .6 ? 2 : v >= .25 ? 1 : 0; if (lvl <= this._grDrawn[k]) continue; this._grDrawn[k] = lvl; const X = (k % CW) * CS, Y = Math.floor(k / CW) * CS;
      let sd = k * 31 + lvl; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      g.fillStyle = `rgba(${[0, 120, 90, 70][lvl]},${[0, 170, 180, 190][lvl]},${[0, 70, 60, 70][lvl]},${[0, .35, .55, .9][lvl]})`; g.beginPath(); g.ellipse(X + CS / 2, Y + CS / 2, CS * .75, CS * .7, r() * 3, 0, TAU); g.fill();
      for (let i = 0; i < lvl * 14; i++) { const x = X + r() * CS, y = Y + r() * CS; g.strokeStyle = `rgba(${40 + r() * 40},${120 + r() * 80},${40 + r() * 30},.9)`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - .5) * 6, y - 6, x + (r() - .5) * 10, y - 10 - r() * 8); g.stroke(); } }
    return this._gr;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0); g.drawImage(this.grassLayer(), 0, 0);
    for (const f of this.fl) { const k = clamp((this.time - f.born) / .6, 0, 1); if (k > 0) flower(g, f.x, f.y, f.s * (k < 1 ? k * 1.15 : 1), f.c, t, f.ph); }
    for (const c of this.critters) c.kind === 'bfly' ? bfly(g, c, t) : c.kind === 'bee' ? bee(g, c, t) : ladybug(g, c, t);
    if (this.status === 'running' || this.status === 'countdown') { const p = clamp(this.cover / this.goalPct, 0, 1); rrect(g, 440, 20, 400, 30, 15, 'rgba(255,255,255,.6)'); rrect(g, 444, 24, 392 * p, 22, 11, lg(g, 444, 0, 836, 0, ['#8ae86a', '#3ab83a'])); text(g, `BAHÇE %${Math.round(p * 100)}`, 640, 36, 16, '#1a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, rg(g, x, y, 4, x, y, s * .42, ['#7ad85a', '#8a6a42'])); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; flower(g, x + Math.cos(a) * s * .22, y + Math.sin(a) * s * .2, s / 160, PET[i], t, i); } flower(g, x, y, s / 120, '#ff7ab0', t, 0); }
}
register(Bloom);
