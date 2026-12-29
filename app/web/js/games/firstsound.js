// İlk Ses — tahtada kocaman bir harf var (K, T, A, B, Ö, E, P, L, H, S, M). Zeminde resim kartları: hayvanlar, meyveler,
// sebzeler. O harfle (o sesle) başlayan resme bas: kart döner, kelime yazılır ve ilk harfi parlar ("Ke… kedi!").
// Minik: harf yerine kelime söylenir ("Kedi hangisi?") — resim–kelime eşleme, 3 kart. Çocuk: harf ve sesi, 3 kart.
// Yetişkin: yalnız harf, 4 kart. Okumaya hazırlık için.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette, FONT } from '../core/gfx.js';
import { drawAnimal } from './animals.js';
import { fruit } from './fruits.js';
import { veg } from './veggies.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const SND = { K: 'ke', T: 'te', A: 'a', B: 'be', Ö: 'ö', E: 'e', P: 'pe', L: 'le', H: 'he', S: 'se', M: 'me' };
const WORDS = [
  ['KEDİ', 'a', 'cat'], ['KÖPEK', 'a', 'dog'], ['TAVŞAN', 'a', 'rabbit'], ['AYI', 'a', 'bear'], ['KURBAĞA', 'a', 'frog'], ['KUŞ', 'a', 'bird'], ['BAYKUŞ', 'a', 'owl'], ['ÖRDEK', 'a', 'duck'],
  ['ELMA', 'f', 'apple'], ['ARMUT', 'f', 'pear'], ['PORTAKAL', 'f', 'orange'], ['ERİK', 'f', 'plum'], ['KİRAZ', 'f', 'cherry'], ['LİMON', 'f', 'lemon'],
  ['HAVUÇ', 'v', 'carrot'], ['TURP', 'v', 'radish'], ['PANCAR', 'v', 'beet'], ['SOĞAN', 'v', 'onion'], ['PATATES', 'v', 'potato'], ['MISIR', 'v', 'corn'],
].map(([w, t, id]) => ({ w, t, id, l: w[0] }));
const low = s => s.toLocaleLowerCase('tr-TR');
const capw = s => s[0] + low(s.slice(1));

function pic(g, it, x, y, s, t) { if (it.t === 'a') drawAnimal(g, { id: it.id, moving: false, dir: 1 }, x, y + 20 * s, 1.05 * s, t, 1); else if (it.t === 'f') fruit(g, it.id, x, y, 2.4 * s, 0); else veg(g, it.id, x, y + 30 * s, 1.45 * s, t, 0); }

export class Firstsound extends Game {
  static meta = {
    id: 'firstsound', title: 'İlk Ses', tagline: 'Tahtadaki harfle başlayan resmi bul!', category: 'Eğitim',
    color: '#ff7a3a', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Harfe bak', say: 'Tahtada bir harf var. Sesini dinle!' },
      { text: 'Resmi bul', say: 'O sesle başlayan resme bas. Ke harfi, kedi gibi!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.cards = []; this.used = []; this.target = null; this.pickT = -9;
    this.later(.4, () => this.newRound(true));
  }
  get progress() { return this.done / this.goal; }
  get pads() { if (this.pickT > 0 || !this.target) return []; return this.cards.filter(c => c.it === this.target).concat(this.cards.filter(c => c.it !== this.target)); }
  endSub() { return `${this.done} kelime bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newRound(first) {
    if (this.ending) return;
    let tg; for (let k = 0; k < 10; k++) { tg = WORDS[Math.floor(this.random() * WORDS.length)]; if (!this.used.includes(tg.w)) break; } this.used.push(tg.w); if (this.used.length > 12) this.used.shift(); this.target = tg;
    const n = this.profile === 'adult' ? 4 : 3, opts = [tg], letters = new Set([tg.l]);
    for (let k = 0; k < 40 && opts.length < n; k++) { const c = WORDS[Math.floor(this.random() * WORDS.length)]; if (!letters.has(c.l) && (this.profile !== 'toddler' || c.t === tg.t || k > 20)) { opts.push(c); letters.add(c.l); } }
    opts.sort(() => this.random() - .5);
    const gap = n === 4 ? 290 : 360; this.cards = opts.map((it, i) => ({ it, x: 640 - gap * (opts.length - 1) / 2 + i * gap, y: 520, born: this.time + i * .08, shake: -9 }));
    this.pickT = -9; this.ask = this.time;
    const L = tg.l, q = this.profile === 'toddler' ? `${capw(tg.w)} hangisi?` : this.profile === 'child' ? `${SND[L][0].toLocaleUpperCase('tr-TR') + SND[L].slice(1)} harfi. ${SND[L]}, ${SND[L]}... ${SND[L][0].toLocaleUpperCase('tr-TR') + SND[L].slice(1)} sesiyle başlayan resmi bul!` : `${SND[L][0].toLocaleUpperCase('tr-TR') + SND[L].slice(1)} harfiyle başlayan hangisi?`;
    audio.say(first ? `Harf oyunu başlıyor! ${q}` : q, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.target && this.pickT < 0 && !this.ending && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; const L = this.target.l; audio.say(this.profile === 'toddler' ? `${capw(this.target.w)} nerede? Parlayan karta bak!` : `${SND[L][0].toLocaleUpperCase('tr-TR') + SND[L].slice(1)}... Bu sesle başlayan bir ${this.target.t === 'a' ? 'hayvan' : this.target.t === 'f' ? 'meyve' : 'sebze'}!`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.pickT > 0 || !this.target) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, c = this.cards.find(c => Math.abs(ev.x - c.x) < 125 * tol && Math.abs(ev.y - c.y) < 150 * tol); if (!c) return true;
    if (c.it === this.target) {
      this.pickT = this.time; c.ok = true; this.done++; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.good(); this.fx.burst(c.x, c.y - 60, { n: 18, colors: ['#ffe27a', '#ffffff', '#ff7a3a'], speed: 170, life: .6, size: 5 });
      const L = this.target.l; audio.say(this.profile === 'toddler' ? `Evet, ${low(this.target.w)}!` : `Evet! ${SND[L][0].toLocaleUpperCase('tr-TR') + SND[L].slice(1)}... ${low(this.target.w)}!`, true);
      if (this.done >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); this.fx.confetti(640, 200, ['#ff7a3a', '#ffe27a', '#3a9aff'], 80); audio.say('Bütün sesleri buldun! Harf ustası!', true); }); this.later(5, () => this.finish(true, 'HARF USTASI!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni harfler!')); }
      this.later(2.8, () => this.newRound(false));
    } else { c.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(this.profile === 'toddler' ? `Bu ${low(c.it.w)}. ${capw(this.target.w)} başka!` : `Bu ${low(c.it.w)}, ${SND[c.it.l]} ile başlıyor. Biz ${SND[this.target.l]} arıyoruz!`, true); } }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff2dc', '#ffe0c0']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) text(g, 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'[i], 40 + (i * 173) % 1200, 30 + (i * 97) % 660, 34, `hsla(${i * 37},60%,60%,.18)`, { stroke: null, shadowBlur: 0 });
    rrect(g, 430, 40, 420, 230, 22, '#8a5a2a'); rrect(g, 446, 56, 388, 198, 12, lg(g, 0, 56, 0, 254, ['#2a5a3a', '#1a4a2a']));
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const tg = this.target;
    if (tg) {
      if (this.profile === 'toddler') { pic(g, tg, 640, 150, .55, t); text(g, capw(tg.w), 640, 236, 28, 'rgba(255,255,255,.9)', { stroke: null, shadowBlur: 0 }); }
      else { const p = 1 + .05 * Math.sin(t * 3); g.save(); g.translate(640, 152); g.scale(p, p); text(g, tg.l, 0, 0, 130, '#ffffff', { stroke: null, shadowBlur: 0 }); text(g, low(tg.l), 110, 30, 54, 'rgba(255,255,255,.55)', { stroke: null, shadowBlur: 0 }); g.restore(); }
    }
    for (const c of this.cards) {
      const k = clamp((this.time - c.born) / .35, 0, 1), sh = this.time - c.shake < .4 ? Math.sin(t * 60) * 8 : 0, ok = c.ok && this.pickT > 0, pop = ok ? 1 + .08 * Math.sin(clamp((this.time - this.pickT) / .4, 0, 1) * Math.PI) : 1;
      const hl = tg && c.it === tg && this.pickT < 0 && this.hintT && this.time - this.hintT < 3; if (hl || ok) glow(g, c.x, c.y, 170, ok ? '#ffe27a' : '#ffffff', .55);
      g.save(); g.translate(c.x + sh, c.y); g.scale(k * pop, k * pop);
      softShadow(g, 0, 150, 110, 12, .25, 0, 0);
      rrect(g, -118, -140, 236, 280, 22, ok ? '#fffbe8' : '#ffffff', ok ? '#ffc21a' : '#e8c8a8', ok ? 6 : 3);
      pic(g, c.it, 0, -30, 1, t);
      if (ok || this.profile !== 'toddler' && this.pickT > 0) { const w = c.it.w; g.font = `800 34px ${FONT}`; const tw = g.measureText(w).width, fw = g.measureText(w[0]).width; text(g, w[0], -tw / 2 + fw / 2, 100, 34, ok ? '#ff5a1a' : '#8a6a4a', { stroke: null, shadowBlur: 0 }); text(g, w.slice(1), fw / 2, 100, 34, '#5a3a1a', { stroke: null, shadowBlur: 0 }); }
      g.restore();
    }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 16, 240, 44, 22, 'rgba(255,255,255,.94)', '#ff7a3a', 2); text(g, `KELİME: ${this.done} / ${this.goal}`, 1130, 38, 18, '#5a2a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .36, y - s * .3, s * .72, s * .56, s * .06, '#2a5a3a', '#8a5a2a', 3); text(g, 'K', x - s * .1, y - s * .02, s * .34, '#ffffff', { stroke: null, shadowBlur: 0 }); text(g, 'k', x + s * .15, y + s * .06, s * .2, 'rgba(255,255,255,.6)', { stroke: null, shadowBlur: 0 }); }
}
register(Firstsound);
