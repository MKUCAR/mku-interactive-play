// Hece Davulu — ekranda bir resim ve kelimesi var (KE-Dİ, EL-MA, PA-TA-TES...). Ses kelimeyi hece hece söyler.
// Kaç hece duydun? Doğru sayıda noktası olan davula bas: davul her hecede bir kez çalar, heceler sırayla parlar.
// Minik: 1 ya da 2 hece, ipucu parıltısı. Çocuk: 1–3 hece. Yetişkin: iki resimden hecesi daha çok olanı seç.
// Okuma öncesi fonolojik farkındalık (hece sayma).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { drawAnimal } from './animals.js';
import { fruit } from './fruits.js';
import { veg } from './veggies.js';
import * as audio from '../core/audio.js';

const WORDS = [
  { k: 'a', id: 'cat', h: ['KE', 'Dİ'] }, { k: 'a', id: 'dog', h: ['KÖ', 'PEK'] }, { k: 'a', id: 'rabbit', h: ['TAV', 'ŞAN'] },
  { k: 'a', id: 'bear', h: ['A', 'YI'] }, { k: 'a', id: 'frog', h: ['KUR', 'BA', 'ĞA'] }, { k: 'a', id: 'bird', h: ['KUŞ'] },
  { k: 'a', id: 'owl', h: ['BAY', 'KUŞ'] }, { k: 'a', id: 'duck', h: ['ÖR', 'DEK'] },
  { k: 'f', id: 'apple', h: ['EL', 'MA'] }, { k: 'f', id: 'pear', h: ['AR', 'MUT'] }, { k: 'f', id: 'orange', h: ['POR', 'TA', 'KAL'] },
  { k: 'f', id: 'cherry', h: ['Kİ', 'RAZ'] }, { k: 'f', id: 'lemon', h: ['Lİ', 'MON'] },
  { k: 'v', id: 'carrot', h: ['HA', 'VUÇ'] }, { k: 'v', id: 'radish', h: ['TURP'] }, { k: 'v', id: 'potato', h: ['PA', 'TA', 'TES'] },
  { k: 'v', id: 'onion', h: ['SO', 'ĞAN'] }, { k: 'v', id: 'corn', h: ['MI', 'SIR'] }, { k: 'v', id: 'beet', h: ['PAN', 'CAR'] },
];
const lower = s => s.toLocaleLowerCase('tr-TR'), cap = s => s[0] + lower(s.slice(1));
const DRUMC = ['#ff5a5a', '#3a9aff', '#ffb03a'];

function pic(g, w, x, y, s, t) {
  if (w.k === 'a') drawAnimal(g, { id: w.id, moving: false, dir: 1 }, x, y + 40 * s, 1.7 * s, t, 1);
  else if (w.k === 'f') fruit(g, w.id, x, y, 2.6 * s, 0);
  else veg(g, w.id, x, y + 10 * s, 1.6 * s, t, 0);
}
function drum(g, x, y, r, c, n, hit) {
  const sq = hit ? .9 : 1; g.save(); g.translate(x, y); g.scale(1, sq);
  ellipse(g, 0, r * .55, r * 1.02, r * .32, 'rgba(0,0,0,.25)');
  g.fillStyle = lg(g, -r, 0, r, 0, [shade(c, -.3), c, shade(c, -.3)]); g.fillRect(-r, -r * .1, r * 2, r * .62); ellipse(g, 0, r * .52, r, r * .3, shade(c, -.35));
  g.strokeStyle = '#ffe27a'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { const a = -r + i * r * .4; g.beginPath(); g.moveTo(a, -r * .08); g.lineTo(a + r * .2, r * .5); g.lineTo(a + r * .4, -r * .08); g.stroke(); }
  ellipse(g, 0, -r * .1, r, r * .32, '#f8f0e0'); g.strokeStyle = shade(c, -.4); g.lineWidth = 4; g.beginPath(); g.ellipse(0, -r * .1, r, r * .32, 0, 0, TAU); g.stroke();
  for (let i = 0; i < n; i++) circle(g, (i - (n - 1) / 2) * r * .42, -r * .1, r * .13, '#2a2a3a');
  g.restore();
}

export class Syllable extends Game {
  static meta = {
    id: 'syllable', title: 'Hece Davulu', tagline: 'Kelimeyi dinle, heceleri say, doğru davula bas!', category: 'Eğitim',
    color: '#ff8a3a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Heceleri dinle', say: 'Kelimeyi hece hece dinle. Kaç hece var?' },
      { text: 'Davula bas', say: 'Hece sayısı kadar noktası olan davula bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 8 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.task = null; this.lastW = []; this.play = null;
    this.later(.4, () => this.newTask(true));
  }
  get progress() { return this.done / this.goal; }
  get pads() { const t = this.task; if (!t || this.play) return []; const o = t.opts.map((o, i) => ({ x: o.x, y: o.y, i })); return [o[t.ans]].concat(o.filter(p => p.i !== t.ans)); }
  endSub() { return `${this.done} kelime hecelendi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  pick(f) { const pool = WORDS.filter(w => f(w) && !this.lastW.includes(w.id)); const w = pool[Math.floor(this.random() * pool.length)] || WORDS[0]; this.lastW.push(w.id); if (this.lastW.length > 6) this.lastW.shift(); return w; }
  sayWord(w) { audio.say(w.h.map(cap).join(', ') + '.', true); }
  newTask(first) {
    if (this.ending) return; const P = this.profile; let t;
    if (P === 'adult') {
      let a, b; for (let k = 0; k < 20; k++) { a = this.pick(() => true); b = this.pick(w => w.h.length !== a.h.length); if (b && b.h.length !== a.h.length) break; }
      const more = a.h.length > b.h.length ? 0 : 1; t = { mode: 'cmp', ws: [a, b], ans: more, opts: [{ x: 400, y: 420 }, { x: 880, y: 420 }] };
      audio.say(`${a.h.map(cap).join('-')} ve ${b.h.map(cap).join('-')}. Hangisinin hecesi daha çok?`, true);
    } else {
      const w = this.pick(x => P === 'toddler' ? x.h.length <= 2 : true), n = P === 'toddler' ? 2 : 3;
      t = { mode: 'cnt', w, ans: w.h.length - 1, n, opts: Array.from({ length: n }, (_, i) => ({ x: 640 + (i - (n - 1) / 2) * 300, y: 560 })) };
      audio.say(first ? `Hece davulu! Dinle: ${w.h.map(cap).join(', ')}. Kaç hece?` : `Dinle: ${w.h.map(cap).join(', ')}. Kaç hece?`, true);
    }
    this.task = t; this.ask = this.time; this.born = this.time;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.task && !this.play && !this.ending && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; const t = this.task; if (t.mode === 'cnt') { audio.say(`Ellerini çırparak say: ${t.w.h.map(cap).join(', ')}.`, true); } else audio.say('İki kelimeyi de el çırparak hecele!', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    const t = this.task; if (this.ending || !t || this.play) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, R = t.mode === 'cnt' ? 120 : 190; let best = -1, bd = 1e9; t.opts.forEach((o, i) => { const d = Math.hypot(ev.x - o.x, ev.y - o.y); if (d < bd) { bd = d; best = i; } }); if (bd > R * tol) return true;
    if (best === t.ans) {
      this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.good();
      const w = t.mode === 'cnt' ? t.w : t.ws[t.ans]; this.play = { w, i: -1, t0: this.time, o: t.opts[best] };
      w.h.forEach((s, i) => this.later(.35 + i * .6, () => { this.play.i = i; audio.sfx.kick(); audio.noteOn('hd' + i, [261.63, 329.63, 392][i % 3], .08, 'triangle'); this.later(.2, () => audio.noteOff('hd' + i)); this.fx.burst(this.play.o.x, this.play.o.y - 40, { n: 8, colors: ['#ffe27a', '#ffffff', DRUMC[i % 3]], speed: 120, life: .4, size: 4 }); }));
      this.later(.4 + w.h.length * .6, () => { this.done++; audio.say(t.mode === 'cnt' ? `${cap(w.h.join(''))}: ${['bir', 'iki', 'üç'][w.h.length - 1]} hece. Aferin!` : `Doğru! ${cap(w.h.join(''))} daha uzun.`, true);
        if (this.done >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); this.fx.confetti(640, 300, ['#ff8a3a', '#ffe27a', '#3a9aff'], 80); audio.say('Bütün kelimeleri heceledin! Hece ustası!', true); }); this.later(5, () => this.finish(true, 'HECE USTASI!')); return; }
        const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, 'Yeni kelimeler!')); }
        this.later(2.4, () => { this.play = null; this.newTask(false); }); });
    } else { this.flash = { i: best, t: this.time }; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; const w = t.mode === 'cnt' ? t.w : null; audio.say(w ? `Bir daha dinle: ${w.h.map(cap).join(', ')}.` : 'El çırparak say, hangisi uzun?', true); } }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff2d8', '#ffd8a8']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? 'rgba(255,138,58,.08)' : 'rgba(255,200,80,.08)'; g.beginPath(); g.moveTo(640, -100); g.arc(640, -100, 1400, i * Math.PI / 14, (i + 1) * Math.PI / 14); g.fill(); }
    g.fillStyle = lg(g, 0, 470, 0, H, ['#c88a4a', '#9a6a3a']); g.fillRect(0, 480, W, H - 480); for (let x = 0; x < W; x += 90) { g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 480); g.lineTo(x - 40, H); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0); const T = this.task, k = clamp((this.time - (this.born || 0)) / .35, 0, 1), pl = this.play;
    if (T && T.mode === 'cnt') {
      const w = T.w; g.save(); g.translate(640, 210); g.scale(k, k); circle(g, 0, 0, 120, 'rgba(255,255,255,.9)', '#ff8a3a', 5); pic(g, w, 0, -6, 1, t); g.restore();
      const bw = 130, x0 = 640 - (w.h.length - 1) * bw / 2; w.h.forEach((s, i) => { const on = pl && pl.i >= i, x = x0 + i * bw; rrect(g, x - 58, 350, 116, 64, 16, on ? DRUMC[i % 3] : 'rgba(255,255,255,.9)', '#c86a2a', 3); text(g, s, x, 382, 34, on ? '#ffffff' : '#6a3a1a', { stroke: null, shadowBlur: 0 }); });
      T.opts.forEach((o, i) => { const hl = !pl && i === T.ans && (this.profile === 'toddler' && this.time - this.born > 5 || (this.hintT && this.time - this.hintT < 3)), bad = this.flash && this.flash.i === i && this.time - this.flash.t < .4; if (hl) glow(g, o.x, o.y, 120, '#ffffff', .5 + .3 * Math.sin(t * 7)); drum(g, o.x + (bad ? Math.sin(t * 60) * 6 : 0), o.y, 95, DRUMC[i], i + 1, pl && pl.o === o && pl.i >= 0 && this.time - pl.t0 - .35 - pl.i * .6 < .15); });
    }
    if (T && T.mode === 'cmp') {
      T.ws.forEach((w, i) => { const o = T.opts[i], hl = !pl && i === T.ans && this.hintT && this.time - this.hintT < 3, bad = this.flash && this.flash.i === i && this.time - this.flash.t < .4, win = pl && pl.o === o;
        if (hl || win) glow(g, o.x, o.y - 120, 170, '#ffe27a', .5); g.save(); g.translate(o.x + (bad ? Math.sin(t * 60) * 6 : 0), o.y - 150); g.scale(k, k); circle(g, 0, 0, 120, 'rgba(255,255,255,.92)', win ? '#3ac85a' : '#ff8a3a', 5); pic(g, w, 0, -6, 1, t); g.restore();
        const bw = 104, x0 = o.x - (w.h.length - 1) * bw / 2; w.h.forEach((s, j) => { const on = win && pl.i >= j; rrect(g, x0 + j * bw - 48, o.y + 10, 96, 56, 14, on ? DRUMC[j % 3] : 'rgba(255,255,255,.9)', '#c86a2a', 3); text(g, s, x0 + j * bw, o.y + 38, 28, on ? '#ffffff' : '#6a3a1a', { stroke: null, shadowBlur: 0 }); }); });
      text(g, 'Hangisi daha uzun?', 640, 640, 32, '#6a3a1a', { stroke: null, shadowBlur: 0 });
    }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#ff8a3a', 3); text(g, `KELİME: ${this.done} / ${this.goal}`, 640, 35, 20, '#6a3a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { drum(g, x, y + s * .08, s * .3, '#ff5a5a', 2, false); text(g, 'KE-Dİ', x, y - s * .25, s * .16, '#ffffff'); }
}
register(Syllable);
