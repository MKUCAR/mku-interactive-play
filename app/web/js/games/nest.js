// Kuş Yuvası — ağaç dallarında yuvalar var, her yuvada yavru kuşlar. Bir yavru ağzını açıp "cik cik" diye bağırınca
// üstüne bas: anne kuş uçup ona solucan getirir. Doyan yavru mutlu olur. Minik: 3 yuva, ağzı açık yavru uzun bekler.
// Çocuk: 5 yuva. Yetişkin: 6 yuva, aynı anda iki yavru acıkabilir, kapalı ağza basmak puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NESTS = { 3: [[300, 330], [640, 470], [980, 330]], 5: [[200, 300], [460, 470], [700, 260], [930, 470], [1110, 300]], 6: [[180, 280], [420, 460], [640, 240], [860, 460], [1100, 280], [640, 600]] };
const CH = ['#ffd86a', '#ffc04a', '#ffe08a', '#f8c860'];
const MOM = { x: 640, y: 110 };

function chick(g, x, y, s, col, open, t, happy) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const bob = open ? Math.sin(t * 18) * 3 : 0;
  ellipse(g, 0, 8, 24, 20, rg(g, -6, 0, 2, 0, 8, 26, [shade(col, .3), col, shade(col, -.2)]));
  for (let i = 0; i < 3; i++) ellipse(g, -6 + i * 6, -12 + bob - (i === 1 ? 4 : 0), 3, 7, col, (i - 1) * .4);
  circle(g, 0, -6 + bob, 18, rg(g, -5, -12 + bob, 2, 0, -6 + bob, 20, [shade(col, .35), col, shade(col, -.15)]));
  for (const d of [-1, 1]) { if (happy) { g.strokeStyle = '#3a2410'; g.lineWidth = 2.5; g.beginPath(); g.arc(d * 7, -9 + bob, 4, Math.PI + .3, -.3); g.stroke(); } else { circle(g, d * 7, -9 + bob, 3.5, '#2a1a0a'); circle(g, d * 7 - 1, -10 + bob, 1.2, '#ffffff'); } }
  if (open) { g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(-9, -2 + bob); g.lineTo(0, -14 + bob); g.lineTo(9, -2 + bob); g.closePath(); g.fill(); g.fillStyle = '#c82a2a'; g.beginPath(); g.moveTo(-6, -2 + bob); g.lineTo(0, 12 + bob); g.lineTo(6, -2 + bob); g.closePath(); g.fill(); g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(-9, -2 + bob); g.lineTo(0, 14 + bob); g.lineTo(9, -2 + bob); g.lineTo(6, -2 + bob); g.lineTo(0, 9 + bob); g.lineTo(-6, -2 + bob); g.closePath(); g.fill(); }
  else { g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(-6, -2); g.lineTo(0, 5); g.lineTo(6, -2); g.lineTo(0, -6); g.closePath(); g.fill(); }
  g.restore();
}
function nestDraw(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  ellipse(g, 0, 18, 78, 30, rg(g, 0, 10, 5, 0, 18, 80, ['#6a4a2a', '#4a2e14']));
  g.strokeStyle = '#8a6438'; g.lineWidth = 3; for (let i = 0; i < 26; i++) { const a = i * .7; g.beginPath(); g.arc(Math.cos(a) * 8, 16 + Math.sin(a) * 4, 60 + (i % 4) * 5, Math.PI * .05 + (i % 3) * .1, Math.PI * .95 - (i % 2) * .1); g.stroke(); }
  g.strokeStyle = '#b88a50'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(-74 + i * 11, 10 + (i % 3) * 6); g.quadraticCurveTo(-68 + i * 11, 30, -60 + i * 11, 22 + (i % 2) * 8); g.stroke(); }
  g.restore();
}
function bird(g, x, y, s, t, dir, worm) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  const f = Math.sin(t * 16);
  ellipse(g, 0, 0, 34, 22, rg(g, -8, -8, 2, 0, 0, 36, ['#ff9a7a', '#e85a3a', '#a83a1a']));
  g.fillStyle = '#c84a2a'; g.beginPath(); g.moveTo(-6, -4); g.quadraticCurveTo(-20, -40 * f - 10, 10, -30 * f - 6); g.closePath(); g.fill();
  g.fillStyle = '#8a3a1a'; g.beginPath(); g.moveTo(-30, -2); g.lineTo(-56, -12); g.lineTo(-54, 8); g.closePath(); g.fill();
  circle(g, 28, -12, 16, rg(g, 24, -18, 2, 28, -12, 18, ['#ff9a7a', '#e85a3a']));
  circle(g, 33, -15, 4, '#1a0a0a'); circle(g, 32, -16, 1.4, '#ffffff');
  g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(42, -14); g.lineTo(56, -9); g.lineTo(42, -6); g.closePath(); g.fill();
  if (worm) { g.strokeStyle = '#ff8aa0'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(54, -9); g.quadraticCurveTo(60, 4 + Math.sin(t * 10) * 4, 52, 12); g.quadraticCurveTo(46, 18, 54, 24); g.stroke(); }
  g.restore();
}

export class Nest extends Game {
  static meta = {
    id: 'nest', title: 'Kuş Yuvası', tagline: 'Ağzını açan yavru kuşa bas, anne kuş solucan getirsin!', category: 'Hareket',
    color: '#e85a3a', music: 'calm', bpm: 100,
    tutorial: [
      { text: 'Yavrular acıktı', say: 'Yuvalarda yavru kuşlar var. Acıkan yavru ağzını açıp cik cik der!' },
      { text: 'Ağzı açık yavruya bas', say: 'Ağzı açık yavruya bas, anne kuş ona solucan getirsin!' },
    ],
  };
  setup() {
    this.goal = { toddler: 10, child: 14, adult: 20 }[this.profile];
    const n = { toddler: 3, child: 5, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.feeds = []; this.nextT = this.time + 1.4;
    this.nests = NESTS[n].map(([x, y], i) => ({ x, y, i, open: -1, happy: -9, chicks: 2 + (i % 2), col: CH[i % 4] }));
    this.later(.4, () => audio.say('Yavrular acıkınca ağzını açacak. Hazır ol!', true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { return this.nests.filter(n => n.open >= 0); }
  endSub() { return `${this.hits} yavru doydu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  hungry() {
    if (this.ending) return;
    const max = this.profile === 'adult' ? 2 : 1;
    if (this.nests.filter(n => n.open >= 0).length >= max) return;
    const free = this.nests.filter(n => n.open < 0 && !this.feeds.some(f => f.n === n) && this.time - n.happy > 1.2);
    if (!free.length) return;
    const n = free[Math.floor(this.random() * free.length)]; n.open = this.time; audio.sfx.animal?.('bird');
    if (this.time - this.talkT > 4) { this.talkT = this.time; audio.say(['Cik cik! Bu yavru acıktı!', 'Cik cik cik!', 'Bir yavru ağzını açtı!'][this.hits % 3], true); }
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.status !== 'running') return;
    if (this.time >= this.nextT) { this.hungry(); this.nextT = this.time + { toddler: 2.2, child: 1.7, adult: 1.1 }[this.profile] + this.random(); }
    const wait = { toddler: 99, child: 7, adult: 4.5 }[this.profile];
    for (const n of this.nests) if (n.open >= 0 && this.time - n.open > wait) { n.open = -1; this.combo = 0; if (this.profile === 'adult') this.misses++; }
    for (const f of this.feeds) f.t = Math.min(1, f.t + dt * 1.3);
    for (const f of this.feeds.filter(f => f.t >= 1)) { f.n.happy = this.time; audio.sfx.good(); this.fx.burst(f.n.x, f.n.y - 30, { n: 14, colors: ['#ff8aa0', '#ffffff', '#ffe27a'], speed: 180, life: .5, size: 4, gravity: 150 }); }
    this.feeds = this.feeds.filter(f => f.t < 1);
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, n = this.nests.find(n => Math.hypot(ev.x - n.x, ev.y - (n.y - 20)) < 95 * tol);
    if (!n) return true;
    if (n.open < 0) {
      if (this.feeds.some(f => f.n === n)) return true;
      n.shake = 1; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 3); this.combo = 0; }
      if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say('Bu yavru tok. Ağzı açık olanı bul!', true); }
      return true;
    }
    n.open = -1; this.feeds.push({ n, t: 0 }); this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2);
    audio.sfx.whoosh();
    if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say(['Anne kuş geliyor!', 'Afiyet olsun yavrucuk!', 'Solucan geldi!', 'Yavru doydu!'][this.hits % 4], true); }
    if (this.hits >= this.goal) { this.ending = true; this.later(1.6, () => { audio.sfx.cheer(); audio.say('Bütün yavrular doydu! Anne kuş sana teşekkür ediyor!', true); }); this.later(4.2, () => this.finish(true, 'KUŞ DOSTU!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Yavrular daha da acıktı!'); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#9ad8ff', '#d8f0ff', '#b8e0a0']); g.fillRect(0, 0, W, H);
    let sd = 21; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) circle(g, r() * W, H - 40 + r() * 80, 120 + r() * 80, `rgba(${60 + r() * 40},${130 + r() * 40},${50 + r() * 30},.6)`);
    // gövde
    g.fillStyle = lg(g, 560, 0, 720, 0, ['#5a3a1a', '#8a6038', '#4a2e14']); g.beginPath(); g.moveTo(580, H); g.bezierCurveTo(600, 500, 590, 300, 610, 140); g.lineTo(670, 140); g.bezierCurveTo(690, 300, 680, 500, 700, H); g.fill();
    g.strokeStyle = '#6a4826'; g.lineCap = 'round';
    for (const [x0, y0, x1, y1, w] of [[640, 330, 180, 280, 26], [640, 330, 1100, 280, 26], [640, 500, 420, 460, 22], [640, 500, 860, 460, 22], [640, 260, 640, 240, 20], [640, 620, 640, 600, 20], [640, 300, 200, 300, 24], [640, 300, 1110, 300, 24], [640, 480, 460, 470, 22], [640, 480, 930, 470, 22], [640, 280, 700, 260, 18], [640, 340, 300, 330, 24], [640, 340, 980, 330, 24]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, y0 - 30, x1, y1 + 14); g.stroke(); }
    for (let i = 0; i < 70; i++) { const x = r() * W, y = 120 + r() * 420; g.save(); g.translate(x, y); g.rotate(r() * TAU); ellipse(g, 0, 0, 18, 8, `rgba(${50 + r() * 40},${140 + r() * 50},${40 + r() * 30},.85)`); g.restore(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const n of this.nests) {
      const sh = n.shake ? Math.sin(t * 50) * 6 * n.shake : 0; if (n.shake) n.shake = Math.max(0, n.shake - .03);
      if (n.open >= 0) glow(g, n.x, n.y - 20, 110, '#fff6a0', .35 + .2 * Math.sin(t * 8));
      softShadow(g, n.x, n.y + 40, 70, 12, .3, 0, 0);
      for (let c = 0; c < n.chicks; c++) { const cx = n.x + sh + (c - (n.chicks - 1) / 2) * 38, open = n.open >= 0 && c === 0; chick(g, cx, n.y - 8 - (open ? 14 : 0), open ? 1.35 : 1.15, n.col, open, t + c, this.time - n.happy < 1.6); }
      nestDraw(g, n.x + sh, n.y + 6, 1);
      if (n.open >= 0) { text(g, 'CİK CİK!', n.x + 70, n.y - 70 - Math.sin(t * 10) * 3, 18, '#c84a1a', { stroke: 'rgba(255,255,255,.9)', shadowBlur: 0 }); if (this.profile === 'adult') { const k = 1 - (this.time - n.open) / 4.5; g.strokeStyle = '#ff5a3a'; g.lineWidth = 5; g.beginPath(); g.arc(n.x, n.y - 20, 80, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, k)); g.stroke(); } }
    }
    if (this.feeds.length) for (const f of this.feeds) { const k = f.t, e = k < .5 ? k * 2 : 1, x = MOM.x + (f.n.x - MOM.x) * e, y = MOM.y + (f.n.y - 80 - MOM.y) * e - Math.sin(e * Math.PI) * 60; bird(g, x, y, 1.3, t, f.n.x >= MOM.x ? 1 : -1, k < .55); }
    else bird(g, MOM.x + Math.sin(t * .8) * 40, MOM.y + Math.sin(t * 1.6) * 10, 1.2, t, Math.cos(t * .8) > 0 ? 1 : -1, true);
    vignette(g, .15, 460);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 20, 250, 56, 28, 'rgba(255,255,255,.94)', '#e85a3a', 4); text(g, `DOYAN: ${this.hits} / ${this.goal}`, 1135, 48, 20, '#7a2a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { nestDraw(g, x, y + s * .12, s / 200); chick(g, x - s * .1, y, s / 90, '#ffd86a', true, t); chick(g, x + s * .14, y + s * .02, s / 110, '#ffc04a', false, t); }
}
register(Nest);
