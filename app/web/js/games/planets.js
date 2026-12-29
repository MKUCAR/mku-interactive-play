// Gezegenler — uzayda gezegenler süzülür. Ses sorar: "Halkalı gezegeni bul!" ya da "Kırmızı gezegen Mars nerede?"
// Doğru gezegene basınca roket oraya uçar, bayrak diker. Minik: 3 gezegen, renk ve görünüşle sorulur, doğru gezegen 4 sn
// sonra parlar. Çocuk: 4 gezegen, ad + ipucu. Yetişkin: 6 gezegen, yalnızca ad sorulur, yanlış seçim puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const PL = [
  { k: 'sun', n: 'Güneş', acc: "Güneş'i", dat: "Güneş'e", hint: 'sarı, sıcacık Güneş', c: ['#fff6a0', '#ffc020', '#ff7a10'], r: 1.25 },
  { k: 'earth', n: 'Dünya', acc: "Dünya'yı", dat: "Dünya'ya", hint: 'mavi yeşil Dünyamız', c: ['#9ad8ff', '#2a7ae8', '#0a3a8a'], r: 1 },
  { k: 'mars', n: 'Mars', acc: "Mars'ı", dat: "Mars'a", hint: 'kırmızı gezegen Mars', c: ['#ffb08a', '#d8502a', '#7a200a'], r: .85 },
  { k: 'saturn', n: 'Satürn', acc: "Satürn'ü", dat: "Satürn'e", hint: 'halkalı gezegen Satürn', c: ['#fff0c0', '#e8c070', '#9a7030'], r: 1 },
  { k: 'jupiter', n: 'Jüpiter', acc: "Jüpiter'i", dat: "Jüpiter'e", hint: 'çizgili dev Jüpiter', c: ['#ffe8d0', '#d8a070', '#8a5a30'], r: 1.15 },
  { k: 'moon', n: 'Ay', acc: "Ay'ı", dat: "Ay'a", hint: 'gri, delikli Ay', c: ['#ffffff', '#c8c8d0', '#6a6a78'], r: .75 },
  { k: 'neptune', n: 'Neptün', acc: "Neptün'ü", dat: "Neptün'e", hint: 'buz mavisi Neptün', c: ['#c0f0ff', '#4ab8e8', '#1a5a9a'], r: .9 },
];
const POS = { 3: [[280, 420], [640, 470], [1000, 420]], 4: [[220, 400], [520, 520], [800, 380], [1070, 520]], 6: [[200, 330], [520, 300], [880, 320], [1120, 470], [380, 560], [760, 580]] };

export function planet(g, k, x, y, R, t) {
  const P = PL.find(p => p.k === k);
  if (k === 'sun') { glow(g, x, y, R * 2.2, '#ffb020', .55); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * .2; g.strokeStyle = 'rgba(255,200,60,.6)'; g.lineWidth = R * .12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 1.12, y + Math.sin(a) * R * 1.12); g.lineTo(x + Math.cos(a) * R * 1.4, y + Math.sin(a) * R * 1.4); g.stroke(); } }
  if (k === 'saturn') { g.save(); g.translate(x, y); g.rotate(-.35); g.strokeStyle = 'rgba(220,190,130,.9)'; g.lineWidth = R * .16; g.beginPath(); g.ellipse(0, 0, R * 1.75, R * .45, 0, Math.PI, TAU); g.stroke(); g.restore(); }
  else glow(g, x, y, R * 1.35, P.c[1], .25);
  circle(g, x, y, R, rg(g, x - R * .4, y - R * .4, R * .1, x, y, R, P.c));
  g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip();
  if (k === 'earth') { g.fillStyle = '#3ab85a'; for (const [dx, dy, rx, ry, a] of [[-.3, -.2, .38, .25, .5], [.35, .25, .3, .4, -.3], [-.1, .55, .25, .12, 0], [.45, -.5, .2, .12, .4]]) { g.beginPath(); g.ellipse(x + dx * R + Math.sin(t * .2) * 4, y + dy * R, rx * R, ry * R, a, 0, TAU); g.fill(); } g.fillStyle = 'rgba(255,255,255,.55)'; for (const [dx, dy] of [[-.5, .1], [.1, -.6], [.2, .5]]) { g.beginPath(); g.ellipse(x + dx * R + Math.sin(t * .3) * 8, y + dy * R, R * .3, R * .06, .2, 0, TAU); g.fill(); } }
  else if (k === 'jupiter' || k === 'saturn') { for (let i = -4; i <= 4; i++) { g.fillStyle = i % 2 ? 'rgba(140,80,30,.25)' : 'rgba(255,240,210,.25)'; g.fillRect(x - R, y + i * R * .22 - R * .08, R * 2, R * .14); } if (k === 'jupiter') ellipse(g, x + R * .35, y + R * .3, R * .2, R * .11, 'rgba(200,80,40,.8)'); }
  else if (k === 'mars' || k === 'moon') { for (const [dx, dy, rr] of [[-.3, -.2, .18], [.3, .1, .13], [-.05, .45, .12], [.4, -.45, .09], [-.5, .3, .08]]) { circle(g, x + dx * R, y + dy * R, rr * R, 'rgba(0,0,0,.18)'); circle(g, x + dx * R - rr * R * .2, y + dy * R - rr * R * .2, rr * R * .8, k === 'moon' ? 'rgba(255,255,255,.15)' : 'rgba(255,170,120,.2)'); } if (k === 'mars') ellipse(g, x, y - R * .88, R * .4, R * .14, 'rgba(255,255,255,.8)'); }
  else if (k === 'neptune') { g.fillStyle = 'rgba(255,255,255,.2)'; for (let i = -2; i <= 2; i++) g.fillRect(x - R, y + i * R * .35, R * 2, R * .08); }
  g.fillStyle = 'rgba(0,0,20,.35)'; g.beginPath(); g.arc(x + R * .45, y + R * .35, R * 1.05, 0, TAU); g.arc(x - R * 2, y - R * 2, R * 4, 0, TAU, true); g.fill('evenodd');
  g.restore();
  if (k === 'saturn') { g.save(); g.translate(x, y); g.rotate(-.35); g.strokeStyle = 'rgba(240,210,150,.95)'; g.lineWidth = R * .16; g.beginPath(); g.ellipse(0, 0, R * 1.75, R * .45, 0, 0, Math.PI); g.stroke(); g.strokeStyle = 'rgba(180,140,80,.6)'; g.lineWidth = R * .05; g.beginPath(); g.ellipse(0, 0, R * 1.5, R * .38, 0, 0, Math.PI); g.stroke(); g.restore(); }
  if (k === 'sun') { for (const d of [-1, 1]) circle(g, x + d * R * .3, y - R * .1, R * .08, '#7a3a0a'); g.strokeStyle = '#7a3a0a'; g.lineWidth = R * .06; g.beginPath(); g.arc(x, y + R * .1, R * .3, .3, Math.PI - .3); g.stroke(); }
}
function rocket(g, x, y, a, s, t, flame) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  if (flame) { glow(g, 0, 40, 30, '#ffa020', .6); g.fillStyle = '#ffd040'; g.beginPath(); g.moveTo(-10, 28); g.lineTo(0, 50 + Math.sin(t * 40) * 8); g.lineTo(10, 28); g.fill(); }
  g.fillStyle = '#e83a3a'; g.beginPath(); g.moveTo(-14, 22); g.lineTo(-26, 34); g.lineTo(-14, 6); g.fill(); g.beginPath(); g.moveTo(14, 22); g.lineTo(26, 34); g.lineTo(14, 6); g.fill();
  g.fillStyle = lg(g, -14, 0, 14, 0, ['#c8ccd8', '#ffffff', '#a8acb8']); g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(18, -20, 14, 28); g.lineTo(-14, 28); g.quadraticCurveTo(-18, -20, 0, -40); g.fill();
  g.fillStyle = '#e83a3a'; g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(10, -30, 11, -22); g.lineTo(-11, -22); g.quadraticCurveTo(-10, -30, 0, -40); g.fill();
  circle(g, 0, -4, 7, '#2a7ae8', '#5a5e6a', 3); ellipse(g, -2, -6, 2.5, 2, 'rgba(255,255,255,.8)');
  g.restore();
}

export class Planets extends Game {
  static meta = {
    id: 'planets', title: 'Gezegenler', tagline: 'Roketle uzaya çık, istenen gezegeni bul!', category: 'Eğitim',
    color: '#4a5ad8', music: 'space', bpm: 92,
    tutorial: [
      { text: 'Gezegenlere bak', say: 'Uzaydayız! Güneş, Dünya, Mars ve halkalı Satürn burada.' },
      { text: 'İstenen gezegene bas', say: 'Sesi dinle ve istenen gezegene bas. Roket oraya uçsun!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.np = { toddler: 3, child: 4, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.pls = []; this.cur = null; this.prev = null; this.fly = null; this.flags = [];
    let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    this.stars = Array.from({ length: 160 }, () => ({ x: r() * W, y: r() * H, s: .5 + r() * 2, p: r() * TAU }));
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.pls; }
  endSub() { return `${this.hits} gezegen ziyaret edildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() {
    if (this.ending) return;
    const pool = this.profile === 'toddler' ? PL.filter(p => ['sun', 'earth', 'mars', 'saturn', 'moon'].includes(p.k)) : PL;
    let p; do { p = pool[Math.floor(this.random() * pool.length)]; } while (p === this.prev); this.prev = p;
    const others = pool.filter(x => x !== p).sort(() => this.random() - .5).slice(0, this.np - 1);
    const base = this.np === 6 ? 62 : 78;
    this.pls = [p, ...others].sort(() => this.random() - .5).map((x, i) => ({ p: x, x: POS[this.np][i][0], y: POS[this.np][i][1], R: base * x.r, ph: this.random() * TAU, born: this.time + i * .08 }));
    this.cur = { p, born: this.time, askT: this.time }; this.fly = null;
    this.sayAsk();
  }
  sayAsk() { const p = this.cur.p; audio.say(this.profile === 'toddler' ? `${p.hint[0].toLocaleUpperCase('tr-TR') + p.hint.slice(1)}! Ona bas!` : this.profile === 'child' ? `${p.n} nerede? İpucu: ${p.hint}.` : `${p.n} hangisi?`, true); }
  pos(o) { return [o.x + Math.sin(this.time * .6 + o.ph) * 10, o.y + Math.cos(this.time * .5 + o.ph) * 8]; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) this.fly.t = Math.min(1, this.fly.t + dt * .8);
    if (this.cur && !this.fly && !this.ending && this.time - this.cur.askT > 9) { this.cur.askT = this.time; this.sayAsk(); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.fly) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, o = this.pls.find(o => { const [x, y] = this.pos(o); return Math.hypot(ev.x - x, ev.y - y) < Math.max(80, o.R * 1.15) * tol; });
    if (!o) return true;
    if (o.p !== this.cur.p) {
      o.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`O ${o.p.n}. Biz ${this.cur.p.acc} arıyoruz!`, true); }
      return true;
    }
    this.fly = { o, t: 0 }; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); audio.sfx.whoosh();
    this.later(1.25, () => { audio.sfx.coin(1.2); const [x, y] = this.pos(o); this.fx.burst(x, y - o.R, { n: 20, colors: ['#ffffff', '#ffe27a', '#8ad0ff'], speed: 240, life: .7, size: 5, gravity: 0 }); audio.say(o.p.k === 'sun' ? 'Güneş çok sıcak! Hemen geri dönelim!' : `${o.p.dat} vardık! Bayrağı diktik!`, true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün gezegenleri gezdin! Sen bir astronotsun!', true); }); this.later(5.2, () => this.finish(true, 'ASTRONOT!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.2, () => this.showBanner(`ETAP ${st}`, 'Daha uzaklara!')); }
    this.later(3.3, () => this.next());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 360, 50, 640, 360, 800, ['#1a1a4a', '#0a0a2a', '#04040e']); g.fillRect(0, 0, W, H);
    for (const [x, y, r, col] of [[250, 180, 300, '#6a2a9a'], [1000, 550, 350, '#1a4a9a'], [700, 120, 200, '#9a2a6a']]) { g.fillStyle = rg(g, x, y, 10, x, y, r, [col + '55', col + '00']); g.fillRect(0, 0, W, H); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const s of this.stars) { g.globalAlpha = .5 + .5 * Math.sin(t * 2 + s.p); circle(g, s.x, s.y, s.s, '#ffffff'); } g.globalAlpha = 1;
    for (const o of this.pls) {
      const k = clamp((this.time - o.born) / .45, 0, 1); if (k <= 0) continue;
      const sh = o.shake ? Math.sin(t * 50) * 8 * o.shake : 0; if (o.shake) o.shake = Math.max(0, o.shake - .03);
      const [x, y] = this.pos(o);
      if (this.profile === 'toddler' && !this.fly && this.cur && o.p === this.cur.p && this.time - this.cur.born > 4) glow(g, x, y, o.R * 1.9, '#ffffff', .35 + .2 * Math.sin(t * 5));
      planet(g, o.p.k, x + sh, y, o.R * k, t);
      if (this.profile !== 'adult' || (this.fly && this.fly.o === o)) text(g, o.p.n.toLocaleUpperCase('tr-TR'), x, y + o.R + (o.p.k === 'saturn' ? 34 : 24), 22, '#ffffff', { stroke: 'rgba(0,0,40,.8)', shadowBlur: 0 });
      if (this.fly && this.fly.o === o && this.fly.t >= 1 && o.p.k !== 'sun') { g.strokeStyle = '#e8e8f0'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - o.R); g.lineTo(x, y - o.R - 44); g.stroke(); g.fillStyle = '#ff3a4a'; g.beginPath(); g.moveTo(x, y - o.R - 44); g.lineTo(x + 30, y - o.R - 36 + Math.sin(t * 6) * 3); g.lineTo(x, y - o.R - 26); g.fill(); star(g, x + 11, y - o.R - 35, 5, '#ffffff'); }
    }
    // roket
    let rx = 640, ry = 660, ra = 0, fl = false;
    if (this.fly) { const o = this.fly.o, [tx, ty] = this.pos(o), k = this.fly.t, e = k * k * (3 - 2 * k); const ex = tx, ey = ty - o.R - 30; rx = 640 + (ex - 640) * e + Math.sin(k * Math.PI) * 120 * (ex < 640 ? -1 : 1); ry = 660 + (ey - 660) * e; ra = Math.atan2(ex - 640, -(ey - 660)) * (1 - k * .8); fl = k < 1; if (o.p.k === 'sun' && k >= 1) { ry = ey - 40; } }
    else ry = 660 + Math.sin(t * 3) * 4;
    rocket(g, rx, ry, ra, 1.2, t, fl);
    vignette(g, .3, 420);
    if (this.cur && (this.status === 'running' || this.status === 'countdown')) { rrect(g, 400, 82, 480, 66, 30, 'rgba(255,255,255,.94)', '#4a5ad8', 4); text(g, (this.profile === 'toddler' ? this.cur.p.hint : this.cur.p.n + ' nerede?').toLocaleUpperCase('tr-TR'), 640, 106, 24, '#1a1a5a', { stroke: null, shadowBlur: 0 }); text(g, `${this.hits} / ${this.goal}`, 640, 134, 18, '#4a5ad8', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { planet(g, 'saturn', x, y, s * .22, t); }
}
register(Planets);
