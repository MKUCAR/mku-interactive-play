// Balık Tutma — berrak bir gölde renkli balıklar yüzer. Ses bir renk ister: "Sarı balığı tut!"
// İstenen balığın üstüne bas: ağ iner, balık kovaya uçar. Minik: her balık sayılır, balıklar iri ve yavaş.
// Çocuk: istenen renk. Yetişkin: renk ve sayı ("İki mavi balık"), balıklar ayaktan kaçar, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const COLS = [
  { k: 'red', n: 'kırmızı', c: '#ff4a3a' }, { k: 'yellow', n: 'sarı', c: '#ffd02a' }, { k: 'blue', n: 'mavi', c: '#3a8aff' },
  { k: 'green', n: 'yeşil', c: '#3ac85a' }, { k: 'orange', n: 'turuncu', c: '#ff8a1a' }, { k: 'purple', n: 'mor', c: '#a85aff' },
];
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];
const BUCKET = { x: 1150, y: 640 };

export function drawFish(g, x, y, s, col, t, dir = 1, ph = 0) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  const w = Math.sin(t * 8 + ph) * .25;
  softShadow(g, 6, 34, 46, 10, .25, 0, 0);
  // kuyruk
  g.save(); g.translate(-38, 0); g.rotate(w); g.fillStyle = lg(g, 0, -24, 0, 24, [shade(col, .2), shade(col, -.35)]); g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(-18, -30, -26, -24); g.quadraticCurveTo(-16, 0, -26, 24); g.quadraticCurveTo(-18, 30, 4, 0); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; for (const a of [-14, 0, 14]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(-20, a); g.stroke(); } g.restore();
  // sırt yüzgeci
  g.fillStyle = shade(col, -.2); g.beginPath(); g.moveTo(-18, -18); g.quadraticCurveTo(0, -40 - w * 10, 16, -20); g.fill();
  // gövde
  g.fillStyle = rg(g, 6, -10, 3, 0, 0, 46, [shade(col, .55), col, shade(col, -.35)]); g.beginPath(); g.ellipse(0, 0, 44, 26, 0, 0, TAU); g.fill();
  ellipse(g, 4, 10, 30, 11, 'rgba(255,255,255,.28)');
  g.save(); g.beginPath(); g.ellipse(0, 0, 44, 26, 0, 0, TAU); g.clip(); g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1.2; for (let i = 0; i < 5; i++) for (let j = -2; j <= 2; j++) { g.beginPath(); g.arc(-20 + i * 10, j * 10, 6, -.9, .9); g.stroke(); } g.restore();
  g.fillStyle = shade(col, -.15); g.beginPath(); g.moveTo(4, 6); g.quadraticCurveTo(-6, 22 + w * 8, -14, 12); g.fill();
  circle(g, 24, -6, 7.5, '#ffffff'); circle(g, 26, -6, 4.5, '#14141a'); circle(g, 27.5, -8, 1.6, '#ffffff');
  g.strokeStyle = shade(col, -.5); g.lineWidth = 2; g.beginPath(); g.arc(38, 5, 5, 1.8, 3.4); g.stroke();
  ellipse(g, 10, -14, 14, 4, 'rgba(255,255,255,.45)', -.15);
  g.restore();
}

export class Fishing extends Game {
  static meta = {
    id: 'fishing', title: 'Balık Tutma', tagline: 'İstenen renkteki balığa bas, ağla yakala, kovaya at!', category: 'Eğitim',
    color: '#3a8aff', music: 'calm', bpm: 92,
    tutorial: [
      { text: 'Balığın üstüne bas', say: 'Gölde renkli balıklar yüzüyor. Balığın üstüne basınca ağ onu yakalar!' },
      { text: 'İstenen rengi dinle', say: 'Sesi dinle: hangi renk balığı istiyorsa onu tut.' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.S = { toddler: 1.45, child: 1.2, adult: 1 }[this.profile];
    this.V = { toddler: 40, child: 65, adult: 95 }[this.profile];
    this.q = []; this.ending = false; this.talkT = -9; this.fish = []; this.nets = []; this.task = null; this.caught = [];
    this.ripples = []; this.bubbles = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() * 4, v: 20 + Math.random() * 30 }));
    const n = { toddler: 5, child: 7, adult: 9 }[this.profile];
    for (let i = 0; i < n; i++) this.spawn(COLS[i % COLS.length]);
    this.later(.4, () => this.newTask(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} balık tutuldu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  spawn(col) {
    const p = findSpawn({ random: this.random, r: 55 * this.S, bounds: { x0: 60, y0: 150, x1: W - 60, y1: H - 50 }, others: this.fish, feet: this.feet(), minPrev: 0, minFoot: 160, avoidZones: [{ x0: 1040, y0: 540, x1: W, y1: H }] }) || { x: 300 + this.random() * 600, y: 250 + this.random() * 300 };
    const a = this.random() * TAU;
    this.fish.push({ x: p.x, y: p.y, r: 50 * this.S, col, vx: Math.cos(a) * this.V, vy: Math.sin(a) * this.V * .5, ph: this.random() * 6, born: this.time, turn: 0 });
  }
  newTask(first) {
    if (this.ending) return;
    if (this.profile === 'toddler') { this.task = null; if (first) audio.say('Bir balığın üstüne bas!', true); return; }
    const have = [...new Set(this.fish.map(f => f.col.k))], k = have[Math.floor(this.random() * have.length)], col = COLS.find(c => c.k === k);
    const cnt = this.fish.filter(f => f.col.k === k).length;
    const n = this.profile === 'adult' ? Math.min(cnt, 1 + Math.floor(this.random() * 3)) : 1;
    this.task = { col, n, got: 0, askT: this.time };
    audio.say(n > 1 ? `${NUM[n]} ${col.n} balık tut!` : `${col.n[0].toLocaleUpperCase('tr-TR') + col.n.slice(1)} balığı tut!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.fish) {
      if (f.caught) continue;
      f.turn -= dt; if (f.turn <= 0) { f.turn = 2 + this.random() * 3; const a = Math.atan2(f.vy, f.vx) + (this.random() - .5) * 1.4, v = this.V * (.7 + this.random() * .5); f.vx = Math.cos(a) * v; f.vy = Math.sin(a) * v * .5; }
      if (this.profile === 'adult') for (const p of this.feet()) { const d = Math.hypot(f.x - p.x, f.y - p.y); if (d < 170 && d > 1) { f.vx += (f.x - p.x) / d * 200 * dt; f.vy += (f.y - p.y) / d * 120 * dt; } }
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < 70 && f.vx < 0 || f.x > W - 70 && f.vx > 0) f.vx *= -1;
      if (f.y < 160 && f.vy < 0 || f.y > H - 60 && f.vy > 0) f.vy *= -1;
      if (f.x > 1030 && f.y > 530) { f.vx = -Math.abs(f.vx); f.vy = -Math.abs(f.vy); }
    }
    for (const n of this.nets) n.t += dt * 1.6;
    for (const n of this.nets.filter(n => n.t >= 1)) { this.caught.push(n.f.col); if (this.caught.length > 14) this.caught.shift(); audio.sfx.splash(); }
    this.nets = this.nets.filter(n => n.t < 1);
    for (const r of this.ripples) r.t += dt; this.ripples = this.ripples.filter(r => r.t < 1.2);
    for (const b of this.bubbles) { b.y -= b.v * dt; if (b.y < 100) { b.y = H + 10; b.x = Math.random() * W; } }
    if (this.task && this.time - this.task.askT > 9 && !this.ending) { this.task.askT = this.time; const c = this.task.col; audio.say(`${c.n[0].toLocaleUpperCase('tr-TR') + c.n.slice(1)} balık nerede? Bul onu!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    this.ripples.push({ x: ev.x, y: ev.y, t: 0 });
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, f = this.fish.find(f => !f.caught && Math.hypot(ev.x - f.x, ev.y - f.y) < f.r * 1.2 * tol);
    if (!f) return true;
    if (!this.task && this.profile !== 'toddler') return true;
    if (this.task && f.col.k !== this.task.col.k) {
      this.combo = 0; audio.sfx.soft(); f.vx = (f.x - ev.x) * 4; f.vy = (f.y - ev.y) * 2; if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Bu ${f.col.n}. Biz ${this.task.col.n} balık arıyoruz!`, true); }
      return true;
    }
    f.caught = true; this.fish.splice(this.fish.indexOf(f), 1); this.nets.push({ f, x0: f.x, y0: f.y, t: 0 });
    this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2);
    audio.sfx.splash(); audio.sfx.good(); this.fx.burst(f.x, f.y, { n: 18, colors: ['#ffffff', '#bfe8ff', f.col.c], speed: 260, life: .7, size: 5, gravity: 400 });
    this.later(.9, () => this.spawn(COLS[Math.floor(this.random() * COLS.length)]));
    if (this.hits >= this.goal) { this.ending = true; this.task = null; this.later(1, () => { audio.sfx.cheer(); audio.say(`Kova doldu! ${this.hits} balık tuttun! Usta balıkçı!`, true); }); this.later(4, () => this.finish(true, 'USTA BALIKÇI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.4, () => this.showBanner(`ETAP ${st}`, 'Balıklar hızlanıyor!')); this.V *= 1.1; }
    if (!this.task) { audio.say(this.hits < NUM.length ? `${NUM[this.hits]}!` : 'Aferin!', true); return true; }
    this.task.got++;
    if (this.task.got >= this.task.n) { audio.say('Aferin! Yakaladın!', true); this.task = null; this.later(1.8, () => this.newTask(false)); }
    else audio.say(`${NUM[this.task.got]}! Bir tane daha.`, true);
    return true;
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#2ab8d8', '#1a8ab8', '#0e5a8a']); g.fillRect(0, 0, W, H);
    let sd = 31; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // göl tabanı: çakıllar ve kum lekeleri
    for (let i = 0; i < 260; i++) { const x = r() * W, y = 120 + r() * 600, rr = 4 + r() * 14; ellipse(g, x, y, rr, rr * .7, `rgba(${180 + r() * 60 | 0},${170 + r() * 50 | 0},${120 + r() * 50 | 0},${.1 + r() * .15})`, r() * 3); }
    // su yosunları kenarlarda
    for (let i = 0; i < 40; i++) { const x = r() < .5 ? r() * 120 : W - r() * 120, y = 160 + r() * 560, h = 40 + r() * 80; g.strokeStyle = `rgba(40,${120 + r() * 60 | 0},60,.6)`; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 14, y - h * .3, x - 14, y - h * .6, x + 6, y - h); g.stroke(); }
    // kıyı: üst kenarda çimen ve kum
    g.fillStyle = lg(g, 0, 0, 0, 110, ['#5aa83a', '#4a9a2a']); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 80); for (let x = W; x >= 0; x -= 40) g.lineTo(x, 80 + Math.sin(x * .02) * 14); g.closePath(); g.fill();
    g.fillStyle = 'rgba(230,210,160,.9)'; g.beginPath(); for (let x = 0; x <= W; x += 40) g.lineTo(x, 84 + Math.sin(x * .02) * 14); for (let x = W; x >= 0; x -= 40) g.lineTo(x, 104 + Math.sin(x * .02 + 1) * 10); g.fill();
    for (let i = 0; i < 120; i++) { const x = r() * W; g.strokeStyle = r() < .5 ? '#3a8a22' : '#6ac04a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 80); g.lineTo(x + (r() - .5) * 10, 60 - r() * 20); g.stroke(); }
    // nilüferler
    for (const [x, y, s] of [[180, 230, 1], [1080, 200, 1.2], [90, 600, .9], [700, 150, .8]]) { softShadow(g, x + 6, y + 8, 46 * s, 30 * s, .3, 0, 0); g.fillStyle = rg(g, x - 10, y - 10, 2, x, y, 46 * s, ['#7ad85a', '#3a9a2a']); g.beginPath(); g.moveTo(x, y); g.arc(x, y, 46 * s, .3, TAU - .1); g.closePath(); g.fill(); g.strokeStyle = 'rgba(30,80,20,.4)'; g.lineWidth = 1.5; for (let k = 0; k < 7; k++) { const a = .3 + k * .85; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 40 * s, y + Math.sin(a) * 40 * s); g.stroke(); } }
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; ellipse(g, 180 + Math.cos(a) * 12, 222 + Math.sin(a) * 6, 10, 5, '#ffb0d8', a); } circle(g, 180, 222, 6, '#ffe060');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // ışık desenleri (caustics)
    g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(200,250,255,.10)'; g.lineWidth = 3;
    for (let i = 0; i < 18; i++) { g.beginPath(); for (let x = 0; x <= W; x += 40) { const y = 130 + i * 34 + Math.sin(x * .012 + t * 1.2 + i) * 14 + Math.sin(x * .03 - t * .8 + i * 2) * 6; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.restore();
    for (const b of this.bubbles) { circle(g, b.x, b.y, b.r, 'rgba(255,255,255,.15)'); circle(g, b.x - b.r * .3, b.y - b.r * .3, b.r * .35, 'rgba(255,255,255,.5)'); }
    for (const f of this.fish) {
      const k = clamp((this.time - f.born) / .5, 0, 1);
      if (this.profile !== 'adult' && this.task && f.col.k === this.task.col.k && this.time - this.task.askT > 4) glow(g, f.x, f.y, 90 * this.S, '#ffffff', .25 + .15 * Math.sin(t * 5));
      g.save(); g.globalAlpha = k; drawFish(g, f.x, f.y, this.S * .9 * k, f.col.c, t, f.vx >= 0 ? 1 : -1, f.ph); g.restore();
    }
    for (const r of this.ripples) { g.save(); g.globalAlpha = 1 - r.t / 1.2; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.ellipse(r.x, r.y, 20 + r.t * 70, 10 + r.t * 35, 0, 0, TAU); g.stroke(); g.restore(); }
    // kova
    softShadow(g, BUCKET.x + 10, BUCKET.y + 66, 80, 18, .45, 0, 0);
    g.fillStyle = lg(g, BUCKET.x - 70, 0, BUCKET.x + 70, 0, ['#2a6ac8', '#5aa0ff', '#2a5ab0']); g.beginPath(); g.moveTo(BUCKET.x - 70, BUCKET.y - 40); g.lineTo(BUCKET.x + 70, BUCKET.y - 40); g.lineTo(BUCKET.x + 54, BUCKET.y + 64); g.lineTo(BUCKET.x - 54, BUCKET.y + 64); g.closePath(); g.fill();
    ellipse(g, BUCKET.x, BUCKET.y - 40, 70, 16, '#1a4a8a'); ellipse(g, BUCKET.x, BUCKET.y - 38, 62, 12, rg(g, BUCKET.x, BUCKET.y - 38, 2, BUCKET.x, BUCKET.y - 38, 62, ['#6ac8f0', '#2a7ab0']));
    for (let i = 0; i < Math.min(5, this.caught.length); i++) { const col = this.caught[this.caught.length - 1 - i]; g.save(); g.translate(BUCKET.x - 34 + i * 17, BUCKET.y - 48 - (i % 2) * 6); g.rotate(-1.2 + i * .5); drawFish(g, 0, 0, .32, col.c, t, 1, i); g.restore(); }
    g.strokeStyle = '#8a92a0'; g.lineWidth = 4; g.beginPath(); g.arc(BUCKET.x, BUCKET.y - 40, 76, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    text(g, String(this.hits), BUCKET.x, BUCKET.y + 16, 40, '#ffffff', { stroke: '#1a3a6a', shadowBlur: 0 });
    // ağlar
    for (const n of this.nets) {
      const k = n.t, x = n.x0 + (BUCKET.x - n.x0) * Math.max(0, (k - .35) / .65), y = n.y0 + (BUCKET.y - 50 - n.y0) * Math.max(0, (k - .35) / .65) - Math.sin(Math.max(0, (k - .35) / .65) * Math.PI) * 120;
      if (k > .2) drawFish(g, x, y + 6, this.S * .7, n.f.col.c, t, 1, 0);
      g.save(); g.translate(x, y); const drop = k < .35 ? k / .35 : 1;
      g.strokeStyle = '#8a5a2a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -60 * drop - 10); g.lineTo(0, -240); g.stroke();
      g.strokeStyle = '#d8d8d8'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, -10, 56, 22, 0, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 12, -10); g.quadraticCurveTo(i * 6, 30, 0, 44); g.stroke(); } for (let j = 0; j < 3; j++) { g.beginPath(); g.ellipse(0, 4 + j * 12, 44 - j * 14, 14 - j * 4, 0, 0, Math.PI); g.stroke(); }
      g.restore();
    }
    vignette(g, .25, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 10, w = 400, h = 92, T = this.task;
    g.save(); g.shadowColor = 'rgba(0,30,60,.45)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#ffffff', '#e4f4ff']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, T ? T.col.c : '#3a8aff', 5);
    g.save(); g.beginPath(); g.arc(x0 + 56, y0 + h / 2, 36, 0, TAU); g.fillStyle = rg(g, x0 + 46, y0 + 36, 4, x0 + 56, y0 + h / 2, 40, ['#bff0ff', '#2a98c8']); g.fill(); g.restore();
    drawFish(g, x0 + 56, y0 + h / 2, .58, T ? T.col.c : '#ff8a1a', t, 1, 0);
    const label = T ? (T.n > 1 ? `${T.n - T.got} ${T.col.n.toLocaleUpperCase('tr-TR')} BALIK` : `${T.col.n.toLocaleUpperCase('tr-TR')} BALIK`) : this.ending ? 'KOVA DOLDU!' : 'BİR BALIK TUT';
    text(g, label, 690, y0 + 36, label.length > 14 ? 24 : 28, T ? shade(T.col.c, -.45) : '#1a3a6a', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goal}`, 690, y0 + 70, 26, '#2a6aa8', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { drawFish(g, x - s * .12, y - s * .1, s / 120, '#ff8a1a', t, 1, 0); drawFish(g, x + s * .2, y + s * .25, s / 200, '#3a8aff', t, -1, 2); }
}
register(Fishing);
