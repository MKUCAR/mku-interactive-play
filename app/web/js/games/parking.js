// Otopark — girişte renkli bir araba bekler. Arabanın rengindeki park yerine bas: araba kendi yerine park eder.
// Minik: 3 park yeri, doğru yer 4 saniye sonra parlar. Çocuk: 5 park yeri. Yetişkin: 6 yer, numaralı yerler ve
// "Kırmızı araba 4 numaraya" gibi komutlar, yanlış yer puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import { car } from './traffic.js';
import * as audio from '../core/audio.js';

const CL = [{ n: 'kırmızı', c: '#e8302a' }, { n: 'mavi', c: '#2a7ae8' }, { n: 'sarı', c: '#f0c020' }, { n: 'yeşil', c: '#2aa84a' }, { n: 'mor', c: '#8a4ad8' }, { n: 'turuncu', c: '#ff8a1a' }];
const NUM = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı'];
const GATE = { x: 120, y: 620 };
const cap = s => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);

export class Parking extends Game {
  static meta = {
    id: 'parking', title: 'Otopark', tagline: 'Arabayı kendi rengindeki park yerine bas, park etsin!', category: 'Eğitim',
    color: '#2a7ae8', music: 'drive', bpm: 100,
    tutorial: [
      { text: 'Arabanın rengine bak', say: 'Girişte bir araba bekliyor. Rengine bak!' },
      { text: 'Aynı renkli yere bas', say: 'Aynı renkteki park yerinin üstüne bas, araba oraya park etsin!' },
    ],
  };
  setup() {
    this.ns = { toddler: 3, child: 5, adult: 6 }[this.profile];
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cur = null; this.drive = null; this.parked = [];
    const gap = 1000 / this.ns;
    this.slots = Array.from({ length: this.ns }, (_, i) => ({ i, num: i + 1, x: 230 + gap * (i + .5), y: 250, col: CL[i] }));
    this.shuffle();
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.slots; }
  endSub() { return `${this.hits} araba park etti`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  shuffle() { const cols = CL.slice(0, this.ns).sort(() => this.random() - .5); this.slots.forEach((s, i) => { s.col = cols[i]; s.car = null; }); }
  next() {
    if (this.ending) return;
    const free = this.slots.filter(s => !s.car); if (!free.length) { this.shuffle(); return this.next(); }
    const target = free[Math.floor(this.random() * free.length)];
    this.cur = { col: target.col, target, born: this.time, askT: this.time, kind: this.random() < .3 ? 1 : 0 }; this.drive = null;
    if (this.profile === 'adult') { const s2 = this.slots.find(s => s !== target && !s.car && s.col !== target.col); this.cur.byNum = true; audio.say(`${cap(target.col.n)} araba ${NUM[target.num]} numaraya park etsin!`, true); }
    else audio.say(`${cap(target.col.n)} araba geldi! Nereye park etsin?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.drive) this.drive.t = Math.min(1, this.drive.t + dt * .7);
    if (this.cur && !this.drive && !this.ending && this.time - this.cur.askT > 9) { this.cur.askT = this.time; audio.say(`${cap(this.cur.col.n)} park yerini bul!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.drive) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, gap = 1000 / this.ns, s = this.slots.find(s => Math.abs(ev.x - s.x) < gap / 2 * tol && Math.abs(ev.y - s.y) < 130 * tol);
    if (!s) return true;
    const right = this.profile === 'adult' ? s === this.cur.target : s.col === this.cur.col && !s.car;
    if (!right) {
      s.shake = 1; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(s.car ? 'Orası dolu!' : this.profile === 'adult' ? `Orası ${NUM[s.num]} numara. ${cap(NUM[this.cur.target.num])} numarayı bul!` : `Orası ${s.col.n}. Araba ${this.cur.col.n}!`, true); }
      return true;
    }
    this.drive = { s, t: 0 }; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); audio.sfx.whoosh();
    this.later(1.5, () => { s.car = { col: this.cur.col, kind: this.cur.kind }; audio.sfx.coin(1.2); this.fx.burst(s.x, s.y, { n: 16, colors: [s.col.c, '#ffffff'], speed: 220, life: .6, size: 5, gravity: 200 }); audio.say(['Park etti! Aferin!', 'Tam yerine!', 'Süper şoför!'][this.hits % 3], true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün arabalar park etti! Otopark görevlisi sensin!', true); }); this.later(5.2, () => this.finish(true, 'OTOPARK USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.2, () => this.showBanner(`ETAP ${st}`, 'Yeni arabalar geliyor!')); }
    this.later(2.8, () => { if (this.slots.every(x => x.car)) { this.shuffle(); audio.say('Otopark doldu, arabalar yola çıktı!', true); } this.next(); });
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('asphalt', W, H, { uA: [.32, .32, .34], uWear: .25, uCrack: .15 }, null, 71), 0, 0, W, H);
    // kaldırım ve ağaçlar
    rrect(g, 0, 0, W, 90, 0, lg(g, 0, 0, 0, 90, ['#c8c4bc', '#a8a49c'])); for (let x = 0; x < W; x += 60) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 2, 90); }
    for (const x of [80, 400, 880, 1200]) { softShadow(g, x + 10, 70, 50, 20, .4, 0, 0); circle(g, x, 50, 44, rg(g, x - 12, 38, 4, x, 50, 46, ['#8ad85a', '#3a8a2a', '#1a5a1a'])); }
    // şerit ve yön okları
    for (let x = 240; x < W; x += 80) rrect(g, x, 470, 44, 8, 3, 'rgba(255,255,255,.7)');
    g.fillStyle = 'rgba(255,255,255,.6)'; for (const x of [400, 800]) { g.beginPath(); g.moveTo(x, 560); g.lineTo(x + 50, 580); g.lineTo(x, 600); g.closePath(); g.fill(); g.fillRect(x - 50, 574, 50, 12); }
    // giriş bariyeri
    rrect(g, 30, 520, 30, 190, 6, '#4a4e58'); rrect(g, 34, 530, 22, 30, 4, '#ffd02a');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const gap = 1000 / this.ns;
    for (const s of this.slots) {
      const sh = s.shake ? Math.sin(t * 50) * 6 * s.shake : 0; if (s.shake) s.shake = Math.max(0, s.shake - .03);
      const hint = this.cur && !this.drive && (this.profile === 'adult' ? false : s.col === this.cur.col && !s.car) && this.time - this.cur.born > 4;
      if (hint) glow(g, s.x, s.y, 120, '#ffffff', .35 + .2 * Math.sin(t * 5));
      g.save(); g.globalAlpha = .35; rrect(g, s.x - gap / 2 + 8 + sh, 120, gap - 16, 260, 8, s.col.c); g.restore();
      g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.moveTo(s.x - gap / 2, 110); g.lineTo(s.x - gap / 2, 390); g.moveTo(s.x + gap / 2, 110); g.lineTo(s.x + gap / 2, 390); g.stroke();
      rrect(g, s.x - 40 + sh, 330, 80, 44, 10, s.col.c, '#ffffff', 3);
      text(g, this.profile === 'adult' ? String(s.num) : 'P', s.x + sh, 353, 30, '#ffffff', { stroke: shade(s.col.c, -.5), shadowBlur: 0 });
      if (s.car) { g.save(); g.translate(s.x, 220); g.rotate(-Math.PI / 2); car(g, 0, 0, 1, s.car.col.c, t, s.car.kind); g.restore(); }
    }
    if (this.cur) {
      let x = GATE.x + 40, y = GATE.y, rot = 0;
      if (this.drive) {
        const k = this.drive.t, s = this.drive.s;
        if (k < .55) { const u = k / .55; x = GATE.x + 40 + (s.x - GATE.x - 40) * u; y = GATE.y - 90 * Math.sin(u * Math.PI / 2); }
        else { const u = (k - .55) / .45; x = s.x; y = GATE.y - 90 - (GATE.y - 90 - 220) * u; rot = -Math.PI / 2 * Math.min(1, u * 3); }
        if (k >= 1) x = -999;
      } else { x = GATE.x + 40 + (1 - clamp((this.time - this.cur.born) / .8, 0, 1)) * -200; }
      if (x > -900) { g.save(); g.translate(x, y); g.rotate(rot); car(g, 0, 0, 1, this.cur.col.c, t, this.cur.kind); g.restore(); }
      if (!this.drive) { rrect(g, 200, 640, 240, 50, 25, 'rgba(255,255,255,.95)', this.cur.col.c, 4); text(g, this.profile === 'adult' ? `${this.cur.col.n} → ${this.cur.target.num}`.toLocaleUpperCase('tr-TR') : `${this.cur.col.n} araba`.toLocaleUpperCase('tr-TR'), 320, 665, 22, shade(this.cur.col.c, -.4), { stroke: null, shadowBlur: 0 }); }
    }
    vignette(g, .2, 440);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1000, 610, 240, 60, 30, 'rgba(255,255,255,.94)', '#2a7ae8', 4); text(g, `PARK: ${this.hits} / ${this.goal}`, 1120, 640, 22, '#1a3a7a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .3, y - s * .3, s * .6, s * .6, 10, '#2a7ae8'); text(g, 'P', x, y - s * .05, s * .3, '#ffffff', { stroke: null, shadowBlur: 0 }); car(g, x, y + s * .3, 1, '#e8302a', t, 0); }
}
register(Parking);
