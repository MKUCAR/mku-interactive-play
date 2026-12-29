// Yapboz — bir resim parçalara bölünmüş, bir parçası eksik (boşluk yanıp söner). Alttaki parçalardan boşluğa uyanı bul
// ve üstüne bas: parça uçup yerine oturur. Resim tamamlanınca canlanır. Minik: 2×2, 2 seçenek. Çocuk: 3×2, 3 seçenek.
// Yetişkin: 3×3, 2 eksik parça sırayla, 4 seçenek, yanlış seçim puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import { fruit } from './fruits.js';
import * as audio from '../core/audio.js';

const B = { x: 340, y: 84, w: 600, h: 400 };
const SCENES = ['farm', 'sea', 'night', 'garden'];

function paint(c, scene, seed, t) {
  const g = c.getContext('2d'), w = c.width, h = c.height; let sd = seed; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  if (scene === 'night') {
    g.fillStyle = lg(g, 0, 0, 0, h, ['#0a0a3a', '#2a2a6a']); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) circle(g, r() * w, r() * h * .6, 1 + r() * 2, '#ffffff');
    circle(g, 470, 90, 50, rg(g, 455, 75, 5, 470, 90, 50, ['#ffffff', '#fff0b0'])); circle(g, 490, 80, 44, '#0f0f44');
    g.fillStyle = '#1a3a2a'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(200, 260, 420, 330); g.quadraticCurveTo(520, 300, w, 320); g.lineTo(w, h); g.fill();
    drawAnimal(g, { id: 'owl', moving: false }, 170, 290, 2.6, 0, 1);
    for (let i = 0; i < 6; i++) { const x = 300 + r() * 280, y = 200 + r() * 150; glow(g, x, y, 18, '#ffff80', .8); circle(g, x, y, 4, '#ffffa0'); }
  } else if (scene === 'sea') {
    g.fillStyle = lg(g, 0, 0, 0, h, ['#2ab8e8', '#0a5aa8', '#08305a']); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(60 + i * 100, 0); g.lineTo(100 + i * 100, 0); g.lineTo(40 + i * 110, h); g.lineTo(i * 110, h); g.fill(); }
    g.fillStyle = '#e8d098'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(300, 330, w, 360); g.lineTo(w, h); g.fill();
    for (const [x, y, c, s] of [[180, 160, '#ff8a2a', 1.4], [420, 230, '#ffd02a', 1], [320, 110, '#ff5a8a', .9]]) { g.save(); g.translate(x, y); g.scale(s, s); ellipse(g, 0, 0, 46, 28, rg(g, -10, -8, 2, 0, 0, 46, [shade(c, .4), c])); g.fillStyle = c; g.beginPath(); g.moveTo(-40, 0); g.lineTo(-70, -22); g.lineTo(-70, 22); g.fill(); circle(g, 22, -6, 7, '#ffffff'); circle(g, 24, -6, 3.5, '#1a1a1a'); g.restore(); }
    for (let i = 0; i < 4; i++) { g.strokeStyle = '#2a9a4a'; g.lineWidth = 8; g.beginPath(); g.moveTo(480 + i * 26, h); for (let y = h; y > 240; y -= 20) g.lineTo(480 + i * 26 + Math.sin(y * .05 + i) * 12, y); g.stroke(); }
    for (let i = 0; i < 14; i++) circle(g, 100 + r() * 400, r() * 300, 3 + r() * 6, null, 'rgba(255,255,255,.6)', 2);
  } else if (scene === 'garden') {
    g.fillStyle = lg(g, 0, 0, 0, h, ['#8ad0ff', '#d8f0ff']); g.fillRect(0, 0, w, h);
    circle(g, 520, 70, 46, rg(g, 510, 60, 5, 520, 70, 46, ['#fff6a0', '#ffc020']));
    g.fillStyle = lg(g, 0, 250, 0, h, ['#6ac84a', '#3a8a2a']); g.fillRect(0, 250, w, h - 250);
    for (let i = 0; i < 9; i++) { const x = 40 + i * 66, y = 300 + (i % 2) * 40, c = ['#ff5a8a', '#ffd02a', '#a85aff', '#ff8a2a'][i % 4]; g.strokeStyle = '#2a7a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, h); g.lineTo(x, y); g.stroke(); for (let k = 0; k < 6; k++) circle(g, x + Math.cos(k * 1.05) * 15, y + Math.sin(k * 1.05) * 15, 11, c); circle(g, x, y, 9, '#ffe060'); }
    drawAnimal(g, { id: 'rabbit', moving: false }, 300, 260, 2.4, 0, 1);
    for (const [x, y] of [[120, 120], [400, 160]]) { g.fillStyle = '#ff8ab0'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * 14, y, 16, 11, d * .4, 0, TAU); g.fill(); } ellipse(g, x, y, 4, 12, '#3a2a4a'); }
  } else {
    g.fillStyle = lg(g, 0, 0, 0, h, ['#7ac8ff', '#e0f4ff']); g.fillRect(0, 0, w, h);
    for (const [x, y] of [[120, 70], [420, 50]]) for (const [dx, dy, rr] of [[-30, 5, 22], [0, -6, 30], [30, 5, 22]]) circle(g, x + dx, y + dy, rr, '#ffffff');
    g.fillStyle = lg(g, 0, 230, 0, h, ['#8ad85a', '#4a9a3a']); g.fillRect(0, 230, w, h - 230);
    g.fillStyle = '#c83a2a'; g.fillRect(380, 150, 170, 130); g.fillStyle = '#8a1a1a'; g.beginPath(); g.moveTo(360, 150); g.lineTo(465, 80); g.lineTo(570, 150); g.fill(); rrect(g, 435, 200, 60, 80, 4, '#ffffff'); g.strokeStyle = '#c83a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(435, 200); g.lineTo(495, 280); g.moveTo(495, 200); g.lineTo(435, 280); g.stroke();
    g.strokeStyle = '#a87a4a'; g.lineWidth = 6; for (let x = 0; x < 360; x += 40) { g.beginPath(); g.moveTo(x, 300); g.lineTo(x, 250); g.stroke(); } g.beginPath(); g.moveTo(0, 265); g.lineTo(360, 265); g.moveTo(0, 285); g.lineTo(360, 285); g.stroke();
    drawAnimal(g, { id: 'duck', moving: false }, 160, 330, 1.8, 0, 1); drawAnimal(g, { id: 'dog', moving: false }, 300, 340, 1.8, 0, 1);
    fruit(g, 'apple', 540, 340, 1.2, 0); fruit(g, 'apple', 575, 355, 1.1, .4);
  }
}

export class Jigsaw extends Game {
  static meta = {
    id: 'jigsaw', title: 'Yapboz', tagline: 'Eksik parçayı bul, resmi tamamla!', category: 'Eğitim',
    color: '#2aa8a8', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Boşluğa bak', say: 'Resimde bir parça eksik! Boşluğa iyi bak.' },
      { text: 'Doğru parçaya bas', say: 'Aşağıdaki parçalardan boşluğa uyanı bul ve üstüne bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 6, adult: 8 }[this.profile];
    [this.cols, this.rows, this.nopt, this.miss] = { toddler: [2, 2, 2, 1], child: [3, 2, 3, 1], adult: [3, 3, 4, 2] }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.opts = []; this.fly = null; this.prevS = null;
    this.img = document.createElement('canvas'); this.img.width = B.w; this.img.height = B.h;
    this.later(.4, () => this.newPic(true));
  }
  get progress() { return this.done / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.opts.slice().sort((a, b) => b.ok - a.ok); }
  endSub() { return `${this.done} resim tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newPic(first) {
    if (this.ending) return;
    let s; do { s = SCENES[Math.floor(this.random() * SCENES.length)]; } while (s === this.prevS); this.prevS = s;
    this.img.getContext('2d').clearRect(0, 0, B.w, B.h); paint(this.img, s, 1 + Math.floor(this.random() * 999), 0);
    const all = Array.from({ length: this.cols * this.rows }, (_, i) => i).sort(() => this.random() - .5);
    this.holes = all.slice(0, this.miss); this.filled = []; this.hi = 0; this.born = this.time; this.complete = -1;
    this.makeOpts();
    audio.say(first ? 'Resimde bir parça eksik! Hangisi oraya uyar?' : this.miss > 1 ? 'Yeni resim! İki parça eksik.' : 'Yeni resim! Eksik parçayı bul!', true);
  }
  makeOpts() {
    const want = this.holes[this.hi], pool = Array.from({ length: this.cols * this.rows }, (_, i) => i).filter(i => i !== want).sort(() => this.random() - .5).slice(0, this.nopt - 1);
    const pw = B.w / this.cols, ph = B.h / this.rows, sc = Math.min(1, 250 / pw, 150 / ph) * (this.profile === 'adult' ? .9 : 1), gap = 1100 / this.nopt;
    this.opts = [want, ...pool].sort(() => this.random() - .5).map((i, k) => ({ i, ok: i === want, x: 90 + gap * (k + .5), y: 600, w: pw * sc, h: ph * sc, born: this.time + k * .07 }));
    this.askT = this.time;
  }
  cell(i) { const pw = B.w / this.cols, ph = B.h / this.rows; return { sx: (i % this.cols) * pw, sy: Math.floor(i / this.cols) * ph, pw, ph }; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) { this.fly.t = Math.min(1, this.fly.t + dt * 1.6); if (this.fly.t >= 1) { this.filled.push(this.fly.o.i); audio.sfx.pop(1.2); this.fly = null; this.afterFill(); } }
    if (this.opts.length && !this.fly && this.complete < 0 && !this.ending && this.time - this.askT > 10) { this.askT = this.time; audio.say('Boşluğun etrafındaki renklere bak. Hangi parça devam ettiriyor?', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.done >= 4, 'SÜRE BİTTİ!');
  }
  afterFill() {
    this.hi++;
    if (this.hi < this.holes.length) { this.makeOpts(); audio.say('Bir parça daha eksik!', true); return; }
    this.complete = this.time; this.done++; this.score += 40; this.opts = []; audio.sfx.win(); this.fx.confetti(B.x + B.w / 2, B.y + 60, ['#2aa8a8', '#ffe27a', '#ffffff', '#ff8ab0'], 70);
    audio.say(['Resim tamamlandı! Harika!', 'Yapbozu bitirdin! Ne güzel bir resim!', 'Tam oturdu! Aferin!'][this.done % 3], true);
    if (this.done >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün yapbozları tamamladın! Yapboz ustasısın!', true); }); this.later(5.2, () => this.finish(true, 'YAPBOZ USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.4, () => this.showBanner(`ETAP ${st}`, 'Yeni resimler!')); }
    this.later(3.4, () => this.newPic(false));
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.fly || this.complete >= 0 || !this.opts.length) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, o = this.opts.find(o => Math.abs(ev.x - o.x) < Math.max(80, o.w / 2 + 10) * tol && Math.abs(ev.y - o.y) < Math.max(80, o.h / 2 + 10) * tol);
    if (!o) return true;
    if (!o.ok) {
      o.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Bu parça oraya uymuyor. Kenarlarına bak!', true); }
      return true;
    }
    this.fly = { o, t: 0 }; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2); audio.sfx.good(); audio.sfx.whoosh();
    if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(['Doğru parça!', 'Tam yeri!', 'Evet, bu!'][this.hits % 3], true); }
    this.opts = this.opts.filter(x => x === o);
    return true;
  }
  piece(g, i, x, y, w, h, k = 1) { const c = this.cell(i); g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = '#ffffff'; g.fillRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8); g.restore(); g.drawImage(this.img, c.sx, c.sy, c.pw, c.ph, x - w / 2, y - h / 2, w, h); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(x - w / 2, y - h / 2, w, h); }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#c8e8e8', '#a8d8d8']); g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 48) for (let x = (y / 48 % 2) * 48; x < W; x += 96) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, 48, 48); }
    g.fillStyle = lg(g, 0, 520, 0, H, ['#8a5a32', '#6a4020']); g.fillRect(0, 520, W, H - 520);
    softShadow(g, B.x + B.w / 2, B.y + B.h + 14, B.w / 2 + 20, 20, .35, 0, 0);
    rrect(g, B.x - 18, B.y - 18, B.w + 36, B.h + 36, 14, lg(g, 0, B.y, 0, B.y + B.h, ['#c8945a', '#8a5a2a']));
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (this.img && this.holes) {
      g.drawImage(this.img, B.x, B.y);
      const pw = B.w / this.cols, ph = B.h / this.rows;
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; for (let cx = 1; cx < this.cols; cx++) { g.beginPath(); g.moveTo(B.x + cx * pw, B.y); g.lineTo(B.x + cx * pw, B.y + B.h); g.stroke(); } for (let cy = 1; cy < this.rows; cy++) { g.beginPath(); g.moveTo(B.x, B.y + cy * ph); g.lineTo(B.x + B.w, B.y + cy * ph); g.stroke(); }
      this.holes.forEach((hI, n) => { if (this.filled.includes(hI)) return; const c = this.cell(hI); g.fillStyle = '#3a4a5a'; g.fillRect(B.x + c.sx, B.y + c.sy, c.pw, c.ph); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(B.x + c.sx, B.y + c.sy, c.pw, 10); if (n === this.hi) { g.strokeStyle = `rgba(255,240,120,${.6 + .4 * Math.sin(t * 6)})`; g.lineWidth = 6; g.strokeRect(B.x + c.sx + 3, B.y + c.sy + 3, c.pw - 6, c.ph - 6); text(g, '?', B.x + c.sx + c.pw / 2, B.y + c.sy + c.ph / 2, 60, 'rgba(255,255,255,.7)', { stroke: null, shadowBlur: 0 }); } });
      if (this.complete >= 0) { const k = clamp((this.time - this.complete) / .5, 0, 1); glow(g, B.x + B.w / 2, B.y + B.h / 2, 380, '#ffffff', .35 * (1 - k)); for (let i = 0; i < 6; i++) star(g, B.x + 60 + i * 96, B.y + 30 + Math.sin(t * 4 + i) * 10, 12, `rgba(255,230,90,${k})`); }
    }
    for (const o of this.opts) {
      if (this.fly && this.fly.o === o) continue;
      const k = clamp((this.time - o.born) / .35, 0, 1); if (k <= 0) continue;
      const sh = o.shake ? Math.sin(t * 50) * 7 * o.shake : 0; if (o.shake) o.shake = Math.max(0, o.shake - .03);
      if (o.ok && this.profile === 'toddler' && this.time - this.askT > 5) glow(g, o.x, o.y, 120, '#ffffff', .4 + .2 * Math.sin(t * 5));
      this.piece(g, o.i, o.x + sh, o.y + Math.sin(t * 2 + o.x) * 3, o.w * k, o.h * k);
    }
    if (this.fly) { const o = this.fly.o, c = this.cell(o.i), k = this.fly.t, e = k * k * (3 - 2 * k), tx = B.x + c.sx + c.pw / 2, ty = B.y + c.sy + c.ph / 2; this.piece(g, o.i, o.x + (tx - o.x) * e, o.y + (ty - o.y) * e - Math.sin(k * Math.PI) * 80, o.w + (c.pw - o.w) * e, o.h + (c.ph - o.h) * e); }
    vignette(g, .12, 480);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1000, 20, 260, 56, 28, 'rgba(255,255,255,.94)', '#2aa8a8', 4); text(g, `YAPBOZ: ${this.done} / ${this.goal}`, 1130, 48, 20, '#1a4a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { const q = s * .22; [['#ff5a5a', -1, -1], ['#ffd02a', 1, -1], ['#2a8aff', -1, 1]].forEach(([c, dx, dy]) => rrect(g, x + dx * q - q + (dx > 0 ? 0 : q) - (dx > 0 ? 0 : 0), y + (dy < 0 ? -q : 0), q, q, 4, c)); rrect(g, x + s * .02, y + s * .04, q, q, 4, '#3ac85a', '#ffffff', 3); }
}
register(Jigsaw);
