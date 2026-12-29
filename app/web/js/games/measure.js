// Kaç Küp Uzun? — ölçme oyunu. Sahnede bir yılan, kalem, tren ya da kurdele var; altında renkli küplerden bir cetvel.
// Nesne kaç küp uzunluğunda? Küpleri say ve aşağıdaki doğru sayıya bas. Minik: iki nesneden daha uzun olana bas
// (uzun–kısa karşılaştırma). Çocuk: 2–8 küp, küpler tek tek görünür. Yetişkin: 4–12 birim, yalnız cetvel çentikleri
// görünür ve arada "hangisi daha kısa?" soruları gelir.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUMW = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on', 'on bir', 'on iki'];
const KINDS = [{ k: 'snake', n: 'yılan' }, { k: 'pencil', n: 'kalem' }, { k: 'train', n: 'tren' }, { k: 'ribbon', n: 'kurdele' }];
const CUBEC = ['#ff5a5a', '#ffb03a', '#ffe03a', '#5ad85a', '#3ab8ff', '#8a6aff'];

function obj(g, k, x0, y, len, t) {
  if (k === 'snake') { g.lineCap = 'round'; g.strokeStyle = '#3aa83a'; g.lineWidth = 34; g.beginPath(); for (let x = x0 + 10; x <= x0 + len - 30; x += 6) { const yy = y + Math.sin((x - x0) * .04 + t * 3) * 10; x === x0 + 10 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); g.strokeStyle = '#7ad84a'; g.lineWidth = 10; g.stroke(); const hy = y + Math.sin((len - 30) * .04 + t * 3) * 10; ellipse(g, x0 + len - 26, hy, 28, 22, '#3aa83a'); circle(g, x0 + len - 18, hy - 8, 6, '#ffffff'); circle(g, x0 + len - 16, hy - 8, 3, '#1a1a1a'); g.strokeStyle = '#e8303a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + len - 2, hy + 4); g.lineTo(x0 + len + 10, hy + 2); g.stroke(); g.lineCap = 'butt'; }
  else if (k === 'pencil') { rrect(g, x0, y - 20, 30, 40, 6, '#ff9ac0'); g.fillStyle = '#c8c8d0'; g.fillRect(x0 + 26, y - 20, 16, 40); g.fillStyle = lg(g, 0, y - 20, 0, y + 20, ['#ffe27a', '#ffc21a', '#e8a00a']); g.fillRect(x0 + 42, y - 20, len - 92, 40); g.fillStyle = '#f0d0a0'; g.beginPath(); g.moveTo(x0 + len - 50, y - 20); g.lineTo(x0 + len, y); g.lineTo(x0 + len - 50, y + 20); g.fill(); g.fillStyle = '#3a3a42'; g.beginPath(); g.moveTo(x0 + len - 16, y - 6); g.lineTo(x0 + len, y); g.lineTo(x0 + len - 16, y + 6); g.fill(); }
  else if (k === 'train') { const n = Math.max(1, Math.round((len - 90) / 70)), w = (len - 90) / n; rrect(g, x0 + len - 90, y - 42, 90, 64, 10, '#e8303a'); rrect(g, x0 + len - 60, y - 70, 40, 32, 6, '#e8303a'); rrect(g, x0 + len - 30, y - 82, 16, 20, 3, '#3a3a42'); for (let i = 0; i < n; i++) { rrect(g, x0 + i * w + 4, y - 34, w - 8, 56, 8, CUBEC[(i + 3) % 6]); circle(g, x0 + i * w + w * .3, y + 26, 10, '#3a3a42'); circle(g, x0 + i * w + w * .7, y + 26, 10, '#3a3a42'); } circle(g, x0 + len - 66, y + 26, 13, '#3a3a42'); circle(g, x0 + len - 24, y + 26, 13, '#3a3a42'); }
  else { g.fillStyle = lg(g, 0, y - 16, 0, y + 16, ['#ff8ac8', '#e8408a']); g.beginPath(); g.moveTo(x0, y - 16); for (let x = x0; x <= x0 + len; x += 10) g.lineTo(x, y - 16 + Math.sin((x - x0) * .05 + t * 2) * 6); for (let x = x0 + len; x >= x0; x -= 10) g.lineTo(x, y + 16 + Math.sin((x - x0) * .05 + t * 2) * 6); g.fill(); }
}

export class Measure extends Game {
  static meta = {
    id: 'measure', title: 'Kaç Küp Uzun?', tagline: 'Küpleri say, nesnenin boyunu ölç!', category: 'Eğitim',
    color: '#5ad85a', music: 'calm', bpm: 92,
    tutorial: [
      { text: 'Küpleri say', say: 'Nesnenin altındaki küpleri say. Kaç küp uzunluğunda?' },
      { text: 'Sayıya bas', say: 'Aşağıdaki doğru sayıya bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.round = null; this.okT = -9; this.lastK = -1;
    this.later(.4, () => this.newRound(true));
  }
  get U() { return this.profile === 'adult' ? 80 : 100; }
  get progress() { return this.done / this.goal; }
  get pads() { const r = this.round; if (!r || this.okT > 0) return []; return r.opts.filter(o => o.ok).concat(r.opts.filter(o => !o.ok)); }
  endSub() { return `${this.done} ölçüm doğru`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  pickKind() { let i; for (let k = 0; k < 6; k++) { i = Math.floor(this.random() * KINDS.length); if (i !== this.lastK) break; } this.lastK = i; return KINDS[i]; }
  newRound(first) {
    if (this.ending) return;
    const P = this.profile, U = this.U;
    if (P === 'toddler' || (P === 'adult' && this.done % 3 === 2)) {
      const A = this.pickKind(), B = this.pickKind(); let a = 2 + Math.floor(this.random() * 5), b = a; for (let k = 0; k < 8 && Math.abs(b - a) < 2; k++) b = 2 + Math.floor(this.random() * 5); if (Math.abs(b - a) < 2) b = a > 4 ? a - 2 : a + 2;
      const short = P === 'adult'; const want = short ? Math.min(a, b) : Math.max(a, b);
      const L = [{ kind: A, n: a, y: 230 }, { kind: B, n: b, y: 450 }];
      this.round = { cmp: true, short, objs: L, opts: L.map(o => ({ x: 140 + o.n * U / 2, y: o.y, ok: o.n === want, o })) };
      audio.say(first ? `Ölçme oyunu! Hangisi daha ${short ? 'kısa' : 'uzun'}?` : `Hangisi daha ${short ? 'kısa' : 'uzun'}?`, true);
    } else {
      const kind = this.pickKind(), n = P === 'child' ? 2 + Math.floor(this.random() * 7) : 4 + Math.floor(this.random() * 9);
      const vals = [n]; for (let k = 0; k < 20 && vals.length < 3; k++) { const v = n + (this.random() < .5 ? -1 : 1) * (1 + Math.floor(this.random() * 2)); if (v >= 1 && v <= 12 && !vals.includes(v)) vals.push(v); }
      vals.sort((a, b) => a - b);
      this.round = { cmp: false, kind, n, opts: vals.map((v, i) => ({ v, x: 640 + (i - 1) * 300, y: 600, ok: v === n })) };
      audio.say(first ? `Ölçme oyunu! Bu ${kind.n} kaç küp uzunluğunda?` : `Bu ${kind.n} kaç küp uzunluğunda?`, true);
    }
    this.okT = -9; this.ask = this.time; this.born = this.time; this.countT = -9;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.round && this.okT < 0 && !this.ending && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; const r = this.round; if (r.cmp) audio.say(`Hangisi daha ${r.short ? 'kısa' : 'uzun'}? Parlayana bak!`, true); else { this.countT = this.time; audio.say('Birlikte sayalım!', true); for (let i = 1; i <= r.n; i++) this.later(.5 + i * .6, () => audio.say(NUMW[i], true)); } }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    const r = this.round; if (this.ending || !r || this.okT > 0) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    const o = r.cmp ? r.opts.find(o => Math.abs(ev.y - o.y) < 80 * tol && ev.x > 100 && ev.x < 160 + o.o.n * this.U) : r.opts.find(o => Math.hypot(ev.x - o.x, ev.y - o.y) < 100 * tol); if (!o) return true;
    if (o.ok) {
      this.okT = this.time; o.hitT = this.time; this.done++; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.good(); this.fx.burst(o.x, o.y, { n: 16, colors: ['#ffe27a', '#ffffff', '#5ad85a'], speed: 170, life: .55, size: 5 });
      audio.say(r.cmp ? `Evet! ${r.short ? 'Kısa' : 'Uzun'} olan bu!` : `Evet! ${NUMW[r.n][0].toLocaleUpperCase('tr-TR') + NUMW[r.n].slice(1)} küp!`, true);
      if (this.done >= this.goal) { this.ending = true; this.later(2, () => { audio.sfx.cheer(); this.fx.confetti(640, 250, CUBEC, 80); audio.say('Her şeyi ölçtün! Ölçme ustası!', true); }); this.later(4.8, () => this.finish(true, 'ÖLÇME USTASI!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.8, () => this.showBanner(`ETAP ${st}`, 'Yeni ölçümler!')); }
      this.later(2.6, () => this.newRound(false));
    } else { o.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(r.cmp ? `Bu daha ${r.short ? 'uzun' : 'kısa'}. Diğerine bak!` : `${NUMW[o.v][0].toLocaleUpperCase('tr-TR') + NUMW[o.v].slice(1)} değil. Küpleri tek tek say!`, true); } }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#f4fbe8', '#e0f0d0']); g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(90,150,90,.12)'; g.lineWidth = 1; for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    return c;
  }
  cubes(g, x0, y, n, U, t, countK) {
    if (this.profile === 'adult') { g.strokeStyle = '#3a5a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + n * U, y); g.stroke(); for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(x0 + i * U, y - 14); g.lineTo(x0 + i * U, y + 14); g.stroke(); } for (let i = 0; i < n && countK > 0; i++) if (i < countK) text(g, String(i + 1), x0 + i * U + U / 2, y + 30, 18, '#3a5a3a', { stroke: null, shadowBlur: 0 }); return; }
    for (let i = 0; i < n; i++) { const c = CUBEC[i % 6], lit = countK > i; rrect(g, x0 + i * U + 3, y - U * .4 + 3, U - 6, U * .8 - 6, 8, lg(g, 0, y - U * .4, 0, y + U * .4, [shade(c, .3), c, shade(c, -.2)]), lit ? '#ffffff' : shade(c, -.35), lit ? 5 : 2); if (lit) text(g, String(i + 1), x0 + i * U + U / 2, y, 26, '#ffffff'); }
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const r = this.round; if (!r) return; const U = this.U, k = clamp((this.time - this.born) / .4, 0, 1);
    const countK = this.countT > 0 ? Math.floor((this.time - this.countT - .5) / .6) + 1 : this.okT > 0 && !r.cmp ? r.n : 0;
    if (r.cmp) {
      for (const o of r.opts) { const sh = o.shake && this.time - o.shake < .4 ? Math.sin(t * 60) * 7 : 0, hl = o.ok && (this.okT > 0 || (this.hintT && this.time - this.hintT < 3)); if (hl) glow(g, 140 + o.o.n * U / 2, o.y, o.o.n * U / 2 + 60, '#ffe27a', .45); g.save(); g.translate(sh, 0); g.globalAlpha = k; obj(g, o.o.kind.k, 140, o.y - 30, o.o.n * U, t); this.cubes(g, 140, o.y + 50, o.o.n, U, t, 0); g.restore(); }
    } else {
      const x0 = 640 - r.n * U / 2; g.save(); g.globalAlpha = k; obj(g, r.kind.k, x0, 250, r.n * U, t); g.restore(); this.cubes(g, x0, 350, r.n, U, t, countK);
      for (const o of r.opts) { const sh = o.shake && this.time - o.shake < .4 ? Math.sin(t * 60) * 7 : 0, ok = o.ok && this.okT > 0; if (ok) glow(g, o.x, o.y, 120, '#ffe27a', .6); softShadow(g, o.x, o.y + 70, 80, 10, .25, 0, 0); circle(g, o.x + sh, o.y, 78, ok ? '#5ad85a' : '#ffffff', ok ? '#ffffff' : '#5ad85a', 6); text(g, String(o.v), o.x + sh, o.y, 64, ok ? '#ffffff' : '#2a5a2a', { stroke: null, shadowBlur: 0 }); }
    }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#5ad85a', 3); text(g, `ÖLÇÜM: ${this.done} / ${this.goal}`, 640, 35, 20, '#1a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { for (let i = 0; i < 4; i++) rrect(g, x - s * .4 + i * s * .2, y, s * .19, s * .19, 4, CUBEC[i]); g.strokeStyle = '#3aa83a'; g.lineWidth = s * .08; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * .36, y - s * .15); g.quadraticCurveTo(x, y - s * .3, x + s * .36, y - s * .15); g.stroke(); g.lineCap = 'butt'; }
}
register(Measure);
