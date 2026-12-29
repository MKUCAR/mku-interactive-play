// Sayı Treni — istasyonda bir lokomotif bekler. Çimenlere dağılmış numaralı vagonlara sırayla bas (1, 2, 3...):
// vagon raya kayıp trene takılır. Tren tamamlanınca düdük çalar, tren yola çıkar, yeni tren gelir.
// Minik: 3 vagon, sıradaki parlar. Çocuk: 5 vagon. Yetişkin: 7 vagon ve aradaki sayılar karışık konumda, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On'];
const WC = ['#ff4a3a', '#ff9a1a', '#ffd02a', '#3ac85a', '#2aa8ff', '#7a5aff', '#ff5aa8'];
const RAIL = 200, LOCO_X = 1110, CAR_W = 128;

function wheel(g, x, y, r, rot) {
  circle(g, x, y, r, '#2a2a30'); circle(g, x, y, r * .72, lg(g, x - r, y - r, x + r, y + r, ['#c8ccd4', '#6a707c']));
  g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = '#3a3e48'; g.lineWidth = 2.5; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(-r * .65, 0); g.lineTo(r * .65, 0); g.stroke(); } g.restore();
  circle(g, x, y, r * .2, '#d8302a');
}
function wagon(g, x, y, s, col, n, rot, cargo) {
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(g, 0, 40, 64, 10, .4, 0, 0);
  rrect(g, -58, -6, 116, 14, 4, '#3a3e48');
  rrect(g, -54, -58, 108, 54, 10, lg(g, 0, -58, 0, -4, [shade(col, .3), col, shade(col, -.3)]));
  rrect(g, -54, -58, 108, 54, 10, null, shade(col, -.45), 3);
  g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-48, -52, 96, 6);
  if (cargo === 1) for (let i = 0; i < 5; i++) circle(g, -36 + i * 18, -62, 11, rg(g, -40 + i * 18, -66, 2, -36 + i * 18, -62, 11, ['#ff8a7a', '#d8201a']));
  else if (cargo === 2) for (let i = 0; i < 3; i++) rrect(g, -44 + i * 30, -80, 26, 24, 3, lg(g, 0, -80, 0, -56, ['#e8b870', '#a8743a']), '#7a5020', 1.5);
  else if (cargo === 3) for (let i = 0; i < 6; i++) ellipse(g, -40 + i * 16, -62, 10, 6, ['#ffe060', '#ff9a1a', '#7ad84a'][i % 3]);
  circle(g, 0, -31, 19, 'rgba(255,255,255,.95)'); text(g, String(n), 0, -30, 28, shade(col, -.5), { stroke: null, shadowBlur: 0 });
  wheel(g, -32, 14, 15, rot); wheel(g, 32, 14, 15, rot);
  g.restore();
}
function loco(g, x, y, s, t, rot, puff) {
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(g, 0, 44, 110, 14, .45, 0, 0);
  rrect(g, -100, -6, 200, 16, 5, '#2a2e38');
  // kazan
  rrect(g, -90, -70, 120, 66, [33, 10, 10, 33], lg(g, 0, -70, 0, -4, ['#3a8aff', '#1a5ad8', '#0e3a9a']));
  for (const xx of [-60, -24, 10]) rrect(g, xx, -72, 8, 70, 3, '#ffd02a');
  rrect(g, -100, -40, 16, 36, 6, '#2a2e38'); circle(g, -94, -50, 10, rg(g, -97, -53, 1, -94, -50, 10, ['#fff6c0', '#ffd02a']));
  // baca
  g.fillStyle = lg(g, -76, 0, -46, 0, ['#2a2e38', '#5a5e68', '#2a2e38']); g.beginPath(); g.moveTo(-74, -70); g.lineTo(-48, -70); g.lineTo(-42, -120); g.lineTo(-80, -120); g.fill(); rrect(g, -84, -128, 46, 10, 4, '#d8302a');
  // kabin
  rrect(g, 30, -118, 72, 114, 8, lg(g, 30, 0, 102, 0, ['#d8302a', '#ff5a4a', '#b8201a'])); rrect(g, 22, -128, 88, 16, 6, '#2a2e38');
  rrect(g, 44, -100, 44, 38, 6, rg(g, 56, -90, 2, 66, -81, 30, ['#e8f8ff', '#7ac8f0'])); rrect(g, 44, -100, 44, 38, 6, null, '#ffd02a', 3);
  ellipse(g, 54, -92, 8, 4, 'rgba(255,255,255,.7)', -.4);
  wheel(g, -66, 16, 18, rot); wheel(g, -24, 16, 18, rot); wheel(g, 62, 10, 26, rot);
  g.strokeStyle = '#c8ccd4'; g.lineWidth = 5; g.beginPath(); g.moveTo(-66 + Math.cos(rot) * 10, 16 + Math.sin(rot) * 10); g.lineTo(62 + Math.cos(rot) * 14, 10 + Math.sin(rot) * 14); g.stroke();
  g.restore();
  for (let i = 0; i < 4; i++) { const k = (puff + i / 4) % 1; circle(g, x + (-61 - k * 50) * s, y + (-130 - k * 110) * s, (14 + k * 30) * s, `rgba(255,255,255,${.75 * (1 - k)})`); }
}

export class Train extends Game {
  static meta = {
    id: 'train', title: 'Sayı Treni', tagline: 'Vagonlara sırayla bas: bir, iki, üç... Treni tamamla, düdüğü çal!', category: 'Eğitim',
    color: '#2aa8ff', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Bir numaralı vagona bas', say: 'Trenimizin vagonları dağılmış! Önce bir numaralı vagona bas.' },
      { text: 'Sonra iki, üç, dört...', say: 'Sonra iki, sonra üç. Sırayla say, vagonlar trene takılsın!' },
    ],
  };
  setup() {
    this.N = { toddler: 3, child: 5, adult: 7 }[this.profile];
    this.goalT = { toddler: 3, child: 3, adult: 4 }[this.profile];
    this.duration = this.profile === 'adult' ? 140 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.trains = 0; this.rot = 0; this.puff = 0; this.off = 0; this.leave = -1;
    this.newTrain(true);
  }
  get progress() { return (this.trains + this.next / this.N * .9) / this.goalT; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get cards() { return this.cars.filter(c => !c.on); }
  endSub() { return `${this.trains} tren yola çıktı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newTrain(first) {
    this.next = 0; this.cars = []; this.leave = -1; this.off = first ? 0 : -900;
    const cargo = this.trains % 4;
    for (let i = 0; i < this.N; i++) {
      const p = findSpawn({ random: this.random, r: 85, bounds: { x0: 60, y0: 330, x1: W - 60, y1: H - 40 }, others: this.cars, feet: this.feet(), minPrev: 0, minFoot: 120 }) || { x: 140 + i * 160, y: 450 + (i % 2) * 150 };
      this.cars.push({ n: i + 1, x: p.x, y: p.y, r: 85, col: WC[(i + this.trains * 2) % WC.length], cargo: (i + cargo) % 4, on: false, t: 0, born: this.time + i * .1 });
    }
    if (first) this.later(.4, () => audio.say('Vagonlar dağılmış! Bir numaralı vagona bas!', true));
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.puff = (this.puff + dt * (this.leave >= 0 ? 1.6 : .5)) % 1;
    if (this.off < 0) { this.off = Math.min(0, this.off + dt * 600); this.rot -= dt * 6; if (this.off === 0) audio.say(this.trains ? `Yeni tren geldi! ${this.N} vagonu sırayla bul. Önce bir!` : 'Bir numaralı vagona bas!', true); }
    for (const c of this.cars) if (c.on) c.t = Math.min(1, c.t + dt * 1.6);
    if (this.leave >= 0) { this.leave += dt; const v = Math.min(900, this.leave * 400); this.off += v * dt; this.rot += v * dt / 20; }
    if (!this.ending && this.leave < 0 && this.off === 0 && this.time - this.talkT > 9 && this.next < this.N) { this.talkT = this.time; audio.say(`${NUM[this.next + 1]} numaralı vagon nerede?`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.trains >= 2, 'SÜRE BİTTİ!');
  }
  carPos(i) { return { x: LOCO_X - 150 - i * CAR_W + this.off, y: RAIL }; }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.leave >= 0 || this.off !== 0 || this.next >= this.N) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, c = this.cars.find(c => !c.on && Math.hypot(ev.x - c.x, ev.y - (c.y - 25)) < 80 * tol);
    if (!c) return true;
    if (c.n !== this.next + 1) {
      c.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Bu ${NUM[c.n].toLocaleLowerCase('tr-TR')}. Sırada ${NUM[this.next + 1].toLocaleLowerCase('tr-TR')} var!`, true); }
      return true;
    }
    c.on = true; c.x0 = c.x; c.y0 = c.y; this.next++; this.hits++; this.combo++; this.score += 10; this.talkT = this.time;
    audio.sfx.coin(1 + this.next * .08); this.fx.burst(c.x, c.y - 30, { n: 14, colors: [c.col, '#ffffff'], speed: 220, life: .6, size: 5, gravity: 300 });
    if (this.next >= this.N) { audio.say(`${NUM[this.next]}! Tren tamam! Düdüüük!`, true); this.later(1, () => this.depart()); return true; }
    audio.say(`${NUM[this.next]}! Sırada ${NUM[this.next + 1].toLocaleLowerCase('tr-TR')}.`, true);
    if (this.profile === 'adult' && this.next % 2 === 0) { const rest = this.cars.filter(q => !q.on); const pts = rest.map(q => ({ x: q.x, y: q.y })).sort(() => this.random() - .5); rest.forEach((q, i) => { q.x = pts[i].x; q.y = pts[i].y; q.born = this.time; }); }
    return true;
  }
  depart() {
    this.leave = 0; this.trains++; this.score += 50; audio.sfx.whoosh(); audio.sfx.cheer();
    this.fx.confetti(640, 160, WC, 50);
    if (this.trains >= this.goalT) { this.ending = true; this.later(1.5, () => audio.say('Bütün trenler yola çıktı! Harika saydın!', true)); this.later(4.5, () => this.finish(true, 'MAKİNİST!')); return; }
    this.stage = Math.min(3, this.trains + 1);
    this.later(3.6, () => { this.showBanner(`ETAP ${this.stage}`, 'Yeni tren geliyor!'); this.newTrain(false); });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('grass', W, H, { uA: [.25, .45, .14], uB: [.55, .74, .3], uSoil: [.3, .22, .12], uStripe: .05, uStripeW: 140, uDry: .15, uDensity: 1 }, null, 909), 0, 0, W, H);
    // istasyon peronu ve çakıl yatak
    g.fillStyle = lg(g, 0, 120, 0, 290, ['#b8aa94', '#9a8c76']); g.fillRect(0, 150, W, 110);
    let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${70 + r() * 80 | 0},${66 + r() * 70 | 0},${60 + r() * 60 | 0},.5)`; g.beginPath(); g.arc(r() * W, 152 + r() * 106, 1 + r() * 2.4, 0, TAU); g.fill(); }
    for (let x = 0; x < W; x += 34) rrect(g, x, 196, 22, 50, 3, lg(g, x, 0, x + 22, 0, ['#5a3a1e', '#8a5e34', '#4a2e16']));
    for (const yy of [206, 232]) { rrect(g, 0, yy, W, 7, 2, lg(g, 0, yy, 0, yy + 7, ['#e8ecf2', '#7a808c', '#4a4e58'])); }
    // peron (üst)
    rrect(g, 0, 60, W, 92, 0, lg(g, 0, 60, 0, 152, ['#d8c8a8', '#b8a888'])); g.fillStyle = '#ffd02a'; g.fillRect(0, 140, W, 8);
    for (let x = 0; x < W; x += 80) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 60, 2, 80); }
    // istasyon tabelası ve lambalar
    for (const lx of [140, 960]) { rrect(g, lx - 4, 0, 8, 120, 3, '#3a3e48'); circle(g, lx, 20, 14, rg(g, lx - 4, 16, 1, lx, 20, 14, ['#ffffff', '#fff0a0'])); }
    rrect(g, 320, 70, 200, 44, 10, '#1a4a8a', '#ffffff', 3); text(g, 'MKU İSTASYONU', 420, 92, 20, '#ffffff', { stroke: null, shadowBlur: 0 });
    // çiçekler
    for (let i = 0; i < 120; i++) { const x = r() * W, y = 300 + r() * 420; const col = ['#ffffff', '#ffe060', '#ff9ad0'][i % 3]; for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 2, col); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const rot = this.rot;
    // trene takılı vagonlar
    for (const c of this.cars) {
      if (!c.on) continue; const p = this.carPos(c.n - 1), k = c.t, e = k * k * (3 - 2 * k);
      const x = c.x0 + (p.x - c.x0) * e, y = c.y0 + (p.y - c.y0) * e - Math.sin(k * Math.PI) * 80;
      if (k >= 1) { g.fillStyle = '#3a3e48'; g.fillRect(x + 56, y - 2, 20, 6); }
      wagon(g, x, y, k >= 1 ? 1 : .9 + .1 * k, c.col, c.n, rot, c.cargo);
    }
    loco(g, LOCO_X + this.off, RAIL - 6, 1, t, rot, this.puff);
    // çimendeki vagonlar
    const hint = this.profile !== 'adult' ? this.next + 1 : -1;
    for (const c of this.cars) {
      if (c.on) continue; const k = clamp((this.time - c.born) / .35, 0, 1); if (k <= 0 || this.off < 0) continue;
      const sh = c.shake ? Math.sin(t * 50) * 7 * c.shake : 0; if (c.shake) c.shake = Math.max(0, c.shake - .03);
      if (c.n === hint && (this.profile === 'toddler' || this.time - this.talkT > 4)) glow(g, c.x, c.y - 25, 110, '#fff6a0', .45 + .2 * Math.sin(t * 5));
      wagon(g, c.x + sh, c.y, 1.1 * k, c.col, c.n, 0, c.cargo);
    }
    vignette(g, .2, 440);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 450, y0 = 2, w = 380, h = 60, done = this.next >= this.N;
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 16; g.shadowOffsetY = 6; rrect(g, x0, y0, w, h, 26, lg(g, 0, y0, 0, y0 + h, ['#ffffff', '#eef4fc']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 22, null, '#2aa8ff', 4);
    text(g, done ? 'TREN TAMAM!' : `SIRADA: ${this.next + 1}`, x0 + 120, y0 + h / 2, 26, '#1a3a6a', { stroke: null, shadowBlur: 0 });
    for (let i = 0; i < this.N; i++) circle(g, x0 + 236 + i * 20, y0 + h / 2, 7, i < this.next ? WC[(i + this.trains * 2) % WC.length] : 'rgba(0,0,0,.1)');
  }
  drawIcon(g, x, y, s, t) { loco(g, x + s * .15, y + s * .1, s / 300, t, t * 2, t % 1); wagon(g, x - s * .42, y + s * .12, s / 300, '#ff4a3a', 1, t * 2, 1); }
}
register(Train);
