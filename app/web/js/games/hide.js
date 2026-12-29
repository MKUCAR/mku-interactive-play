// Saklambaç — hayvanlar bahçede saklambaç oynuyor! Önce hepsi görünür, sonra çalıların arkasına saklanırlar. Sorulan
// hayvanın saklandığı çalıya bas, hayvan zıplayıp çıksın! Minik: 2 hayvan, saklananın kulağı/kuyruğu biraz görünür.
// Çocuk: 3 hayvan, 4 çalı. Yetişkin: 4 hayvan, 5 çalı, ipucu yok, yanlış çalı puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const BY = 520;
function bush(g, x, y, s, t, shake, seed) {
  g.save(); g.translate(x + shake, y); g.scale(s, s);
  let sd = seed; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, rr = 70 + r() * 20; circle(g, Math.cos(a) * rr * .9, -20 + Math.sin(a) * rr * .7, 46 + r() * 10, shade('#3a9a3a', (r() - .5) * .35)); }
  circle(g, 0, -50, 70, rg(g, -20, -80, 6, 0, -50, 76, ['#7ad85a', '#4aa84a', '#2a7a2a']));
  for (let i = 0; i < 6; i++) circle(g, -60 + r() * 120, -90 + r() * 70, 6, ['#ff7ab0', '#ffd02a', '#ffffff'][i % 3]);
  ellipse(g, 0, 4, 100, 16, 'rgba(30,70,20,.5)');
  g.restore();
}

export class Hide extends Game {
  static meta = {
    id: 'hide', title: 'Saklambaç', tagline: 'Hayvanlar çalılara saklandı! Kim nerede?', category: 'Eğitim',
    color: '#4aa84a', music: 'calm', bpm: 96,
    tutorial: [
      { text: 'İyi bak', say: 'Hayvanlar saklambaç oynuyor! Önce kim nerede, iyi bak.' },
      { text: 'Çalıya bas', say: 'Hepsi saklanınca sorulan hayvanın çalısına bas, zıplayıp çıksın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile];
    this.na = { toddler: 2, child: 3, adult: 4 }[this.profile]; this.nb = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.phase = 'wait'; this.found = []; this.cur = null;
    const gap = 1120 / this.nb; this.bushes = Array.from({ length: this.nb }, (_, i) => ({ i, x: 80 + gap * (i + .5), y: BY + (i % 2) * 40, s: .95 + (i % 3) * .07, seed: 11 + i * 37, who: null, out: -1 }));
    this.later(.4, () => this.round(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.phase === 'ask' ? this.bushes.slice().sort((a, b) => (b.who === this.cur) - (a.who === this.cur)).map(b => ({ x: b.x, y: b.y - 60, b })) : []; }
  endSub() { return `${this.hits} hayvan bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  round(first) {
    if (this.ending) return;
    const pool = ANIMALS.slice().sort(() => this.random() - .5).slice(0, this.na), bs = this.bushes.slice().sort(() => this.random() - .5);
    for (const b of this.bushes) { b.who = null; b.out = -1; } pool.forEach((a, i) => { bs[i].who = a; });
    this.phase = 'show'; this.found = []; this.showT = this.time;
    audio.say(first ? 'Hayvanlara iyi bak! Birazdan saklanacaklar.' : 'Yeni oyun! Kim nerede, iyi bak!', true);
    const look = { toddler: 3.2, child: 3, adult: 2.4 }[this.profile] / (1 + ((this.stage || 1) - 1) * .1);
    this.later(look, () => { this.phase = 'hiding'; this.hideT = this.time; audio.sfx.whoosh(); audio.say('Bir, iki, üç! Saklandılar!', true); });
    this.later(look + 1.2, () => this.ask());
  }
  ask() {
    if (this.ending) return;
    const left = this.bushes.filter(b => b.who && !this.found.includes(b.who));
    if (!left.length) { this.later(.6, () => this.round(false)); return; }
    this.cur = left[Math.floor(this.random() * left.length)].who; this.phase = 'ask'; this.askT = this.time; this.ask0 = this.time;
    audio.say(`${this.cur.nom} nerede saklandı?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.phase === 'ask' && !this.ending && this.time - this.askT > 9) { this.askT = this.time; audio.say(`${this.cur.snd}! ${this.cur.nom} hangi çalının arkasında?`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.phase !== 'ask') return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, b = this.bushes.find(b => Math.abs(ev.x - b.x) < 100 * b.s * tol && ev.y > b.y - 170 && ev.y < b.y + 40 * tol);
    if (!b || b.out >= 0) return true;
    if (b.who !== this.cur) {
      b.shake = this.time; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (b.who) { b.peek = this.time; } // başka hayvan kısa süre görünür
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(b.who ? `O ${b.who.nom.toLocaleLowerCase('tr-TR')}! ${this.cur.nom} başka yerde.` : 'Burada kimse yok! Başka çalıya bak.', true); }
      return true;
    }
    b.out = this.time; this.found.push(this.cur); this.phase = 'found'; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2);
    audio.sfx.good(); audio.sfx.animal ? audio.sfx.animal(this.cur.id) : 0; this.fx.confetti(b.x, b.y - 120, [this.cur.c, '#ffffff', '#ffe27a'], 40);
    audio.say(`Buldun! ${this.cur.snd}!`, true);
    if (this.hits >= this.goal) { this.ending = true; this.later(2, () => { audio.sfx.cheer(); audio.say('Herkesi buldun! Saklambaç şampiyonusun!', true); }); this.later(4.6, () => this.finish(true, 'EBE SENSİN!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, 'Daha hızlı saklanıyorlar!')); }
    this.later(2, () => this.ask());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 380, ['#7ac8ff', '#e0f6ff']); g.fillRect(0, 0, W, 380);
    circle(g, 120, 90, 46, '#fff2a0'); glow(g, 120, 90, 120, '#fff6c0', .5);
    g.fillStyle = '#8ad06a'; g.beginPath(); g.moveTo(0, 360); for (let x = 0; x <= W; x += 60) g.lineTo(x, 330 + Math.sin(x * .007) * 26); g.lineTo(W, 400); g.lineTo(0, 400); g.fill();
    // çit
    for (let x = 20; x < W; x += 56) { rrect(g, x, 300, 30, 110, 6, '#f4ead8'); g.fillStyle = '#f4ead8'; g.beginPath(); g.moveTo(x, 302); g.lineTo(x + 15, 284); g.lineTo(x + 30, 302); g.fill(); }
    g.fillStyle = '#e8dcc4'; g.fillRect(0, 330, W, 14); g.fillRect(0, 376, W, 14);
    g.fillStyle = lg(g, 0, 400, 0, H, ['#7ac85a', '#5aa84a']); g.fillRect(0, 400, W, H - 400);
    let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) { const x = r() * W, y = 410 + r() * 300; g.strokeStyle = `rgba(40,110,40,${.3 + r() * .3})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 8, y - 8 - r() * 8); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const b of this.bushes) {
      const sh = b.shake && this.time - b.shake < .4 ? Math.sin(t * 60) * 6 : 0;
      let vis = 0; // hayvanın görünürlüğü (yükseklik)
      if (b.who) {
        if (this.phase === 'show') vis = 1; else if (this.phase === 'hiding') vis = 1 - clamp((this.time - this.hideT) / .8, 0, 1);
        if (b.out >= 0) vis = clamp((this.time - b.out) / .3, 0, 1); if (b.peek && this.time - b.peek < 1) vis = Math.max(vis, .5 * Math.sin((this.time - b.peek) * Math.PI));
        const hint = this.profile === 'toddler' && this.phase === 'ask' && b.who === this.cur && this.time - this.ask0 > 1.5;
        const hop = b.out >= 0 ? Math.abs(Math.sin((this.time - b.out) * 6)) * 20 : 0;
        if (vis > 0 || hint) { const yy = b.y - 70 - 110 * vis - hop + (hint && vis === 0 ? 40 + Math.sin(t * 4) * 6 : 0); drawAnimal(g, { id: b.who.id, moving: false, dir: b.x < 640 ? 1 : -1 }, b.x, yy, 1.5, t, b.out >= 0 ? (this.time - b.out) % 1 : 0); }
      }
      softShadow(g, b.x, b.y + 4, 110 * b.s, 14, .3, 0, 0);
      bush(g, b.x, b.y, b.s, t, sh + (this.phase === 'hiding' && b.who ? Math.sin(t * 40) * 3 : 0), b.seed);
    }
    if (this.phase === 'ask' && this.cur) { rrect(g, 470, 90, 340, 120, 24, 'rgba(255,255,255,.95)', '#4aa84a', 4); g.save(); g.beginPath(); g.rect(480, 96, 140, 110); g.clip(); drawAnimal(g, { id: this.cur.id, moving: false, dir: 1 }, 550, 180, .9, t, 0); g.restore(); text(g, `${this.cur.name}`, 715, 135, 26, '#2a5a2a', { stroke: null, shadowBlur: 0 }); text(g, 'NEREDE?', 715, 172, 24, '#2a5a2a', { stroke: null, shadowBlur: 0 }); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 52, 26, 'rgba(255,255,255,.94)', '#4aa84a', 4); text(g, this.phase === 'show' ? 'İYİ BAK!' : this.phase === 'hiding' ? 'SAKLANIYORLAR...' : `BULUNAN: ${this.hits} / ${this.goal}`, 640, 46, 21, '#1a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { drawAnimal(g, { id: 'cat', moving: false, dir: 1 }, x, y - s * .02, s / 120, t); bush(g, x, y + s * .35, s / 300, t, 0, 11); }
}
register(Hide);
