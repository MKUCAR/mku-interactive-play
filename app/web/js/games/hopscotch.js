// Seksek — gerçekçi asfalt avlu, tebeşirle çizilmiş seksek. Taş bir kareye atılır; taşlı kareye basmadan
// 1'den 10'a (GÖK) sek sek zıpla. Her doğru karede sayı yüksek sesle sayılır. Ağaç gölgeleri asfaltta kıpırdar.
// Minik: taş yok; sırayla parlayan kareye bas, sayıyı duy (1–6).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, easeOutBack } from '../core/util.js';
import { circle, glow, lg, rg, text, layer, rrect, star, vignette } from '../core/gfx.js';
import { bake, softShadow, chalkPath, chalkText } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On'];
const FULL = [
  { n: 1, x: 150, y: 345, w: 125, h: 150 }, { n: 2, x: 275, y: 345, w: 125, h: 150 }, { n: 3, x: 400, y: 345, w: 125, h: 150 },
  { n: 4, x: 525, y: 270, w: 125, h: 150 }, { n: 5, x: 525, y: 420, w: 125, h: 150 }, { n: 6, x: 650, y: 345, w: 125, h: 150 },
  { n: 7, x: 775, y: 270, w: 125, h: 150 }, { n: 8, x: 775, y: 420, w: 125, h: 150 }, { n: 9, x: 900, y: 345, w: 125, h: 150 },
  { n: 10, x: 1025, y: 270, w: 150, h: 300, arc: true },
];
const GROUPS = [[1], [2], [3], [4, 5], [6], [7, 8], [9], [10]];
const SMALL = Array.from({ length: 6 }, (_, i) => ({ n: i + 1, x: 150 + i * 165, y: 330, w: 165, h: 185 }));
const START = { x: 70, y: 420 };
const cen = c => c.arc ? { x: c.x + 62, y: c.y + c.h / 2 } : { x: c.x + c.w / 2, y: c.y + c.h / 2 };

export class Hopscotch extends Game {
  static meta = {
    id: 'hopscotch', title: 'Seksek', tagline: 'Tebeşir sekseği! Taşlı kareye basmadan 1’den GÖK’e sek sek zıpla.', category: 'Zıplama',
    color: '#ffb84a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Taş bir kareye düşer.', say: 'Önce taşı atıyorum. Taş bir kareye düşecek.' },
      { text: 'Taşlı kareye basmadan sırayla zıpla!', say: 'Taşlı kareye basmadan, birden başlayıp sırayla zıpla. Ben sayacağım!' },
    ],
  };
  get small() { return this.profile === 'toddler'; }
  get cells() { return this.small ? SMALL : FULL; }
  setup() {
    this.progressVisible = false; this.q = []; this.ending = false;
    this.rounds = 0; this.goalRounds = { toddler: 3, child: 6, adult: 9 }[this.profile];
    this.lives = this.P.lives; this.maxLives = this.lives; this.duration = this.profile === 'adult' ? 26 : 0;
    this.done = new Set(); this.flashC = new Map(); this.talkT = -9;
    if (this.small) { this.next = 1; this.phase = 'hop'; this.later(1, () => audio.say('Parlayan kareye bas! Bir!', true)); }
    else { this.stone = { n: 0, x: START.x, y: START.y, fly: null }; this.gi = 0; this.phase = 'wait'; this.later(.9, () => this.throwStone(1)); }
  }
  get progress() { return this.rounds / this.goalRounds; }
  get timeLeft() { return this.profile === 'adult' && this.phase === 'hop' && this.roundEnd ? Math.max(0, this.roundEnd - this.time) : null; }
  hudExtra() { return this.small ? '' : '❤'.repeat(Math.max(0, this.lives)); }
  endSub() { return `${this.rounds} tur tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  cellAt(x, y, tol = 0) {
    let best = null, bd = 1e9;
    for (const c of this.cells) {
      let inside;
      if (c.arc) { const d = Math.hypot(x - c.x, y - (c.y + c.h / 2)); inside = x >= c.x - tol && d <= c.h / 2 + tol; }
      else inside = x >= c.x - tol && x <= c.x + c.w + tol && y >= c.y - tol && y <= c.y + c.h + tol;
      if (inside) { const m = cen(c), d = Math.hypot(x - m.x, y - m.y); if (d < bd) { best = c; bd = d; } }
    }
    return best;
  }
  throwStone(k) {
    const c = this.cells.find(c => c.n === k), m = cen(c);
    this.stone = { n: k, x: START.x, y: START.y, fly: { t: 0, x0: START.x, y0: START.y, x1: m.x + (this.random() - .5) * 30, y1: m.y + (this.random() - .5) * 40 } };
    this.phase = 'throw'; audio.sfx.whoosh();
  }
  landStone() {
    const f = this.stone.fly; this.stone.x = f.x1; this.stone.y = f.y1; this.stone.fly = null;
    audio.sfx.bonk(); this.fx.burst(f.x1, f.y1 + 8, { n: 14, colors: ['#e8e4da', '#cfc8b8'], speed: 160, life: .6, size: 5, gravity: 120 });
    this.phase = 'hop'; this.gi = 0; this.done.clear(); this.faults = 0; this.skipEmpty();
    if (this.profile === 'adult') this.roundEnd = this.time + 26;
    audio.say(`Taş ${NUM[this.stone.n].toLocaleLowerCase('tr-TR')} numarada. Ona basma! ${this.startWord()} başla.`, true);
  }
  need() { const g = GROUPS[this.gi]; return g ? g.filter(n => n !== this.stone.n) : null; }
  startWord() { return this.stone?.n === 1 ? 'İkiden' : 'Birden'; }
  skipEmpty() { while (this.need() && this.need().length === 0) this.gi++; }   // taşın olduğu tekli kare atlanır
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;   // hedefe ulaşıldı: bitiş ekranı gelene kadar yeni puan/söz yok
    const c = this.cellAt(ev.x, ev.y, ev.source === 'camera' ? 26 : 8); if (!c) return false;
    this.chalkPuff(ev.x, ev.y);
    if (this.small) return this.toddlerHop(c);
    if (this.phase !== 'hop') return true;
    if (c.n === this.stone.n) return this.fault('Ups! Taşlı kareye bastın.'), true;
    this.skipEmpty();
    const need = this.need(); if (!need) return true;
    const gIdx = GROUPS.findIndex(g => g.includes(c.n));
    if (need.includes(c.n)) {
      for (const n of GROUPS[this.gi]) this.done.add(n);
      this.flashC.set(c.n, this.time); this.combo++; this.hits++; this.score += 5 + Math.min(10, this.combo);
      audio.sfx.hop(c.n); const said = GROUPS[this.gi].filter(n => n !== this.stone.n).map(n => NUM[n]).join(' ') + '!';
      this.fx.pop(cen(c).x, cen(c).y - 60, String(c.n), '#fff6d0', 46);
      this.gi++; this.skipEmpty();
      if (!this.need()) this.roundDone(said); else audio.say(said, true);
    } else if (gIdx > this.gi && this.time - this.talkT > 1.8) { this.talkT = this.time; this.combo = 0; const nx = this.need(); audio.say(`Atlama! Sırada ${NUM[nx[0]].toLocaleLowerCase('tr-TR')} var.`, true); }
    return true;
  }
  toddlerHop(c) {
    this.flashC.set(c.n, this.time); audio.sfx.hop(c.n);
    if (c.n === this.next) {
      this.hits++; this.score += 10; this.fx.sparkle(cen(c).x, cen(c).y, '#ffe680', 18); this.fx.pop(cen(c).x, cen(c).y - 70, String(c.n), '#ffe680', 64);
      audio.say(NUM[c.n] + '!', true); this.next++;
      if (this.next > 6) { this.rounds++; this.next = 1; audio.sfx.cheer(); this.fx.confetti(640, 260, ['#ffd24a', '#ff7aa8', '#7ad8ff', '#9aff8a'], 70); this.later(.9, () => audio.say(this.rounds >= this.goalRounds ? 'Yaşasın! Çok güzel saydın!' : 'Yaşasın! Altıya kadar saydın! Yine birden başla.', true)); if (this.rounds >= this.goalRounds) { this.ending = true; this.later(3.2, () => this.finish(true, 'SAYI USTASI!')); } }
    } else if (this.time - this.talkT > 1.6) { this.talkT = this.time; audio.say(`Bu ${NUM[c.n].toLocaleLowerCase('tr-TR')}. Parlayan kareye bas!`, true); }
    return true;
  }
  fault(msg) {
    this.combo = 0; this.faults++; this.lives--; audio.sfx.soft(); this.flash(msg, '#ffb3a8');
    if (this.lives <= 0) { audio.say(msg, true); this.later(.6, () => this.finish(false, 'TAŞ SENİ YAKALADI!')); return; }
    audio.say(msg + ` Yeniden ${this.startWord().toLocaleLowerCase('tr-TR')} başla.`, true); this.gi = 0; this.done.clear(); this.skipEmpty(); if (this.profile === 'adult') this.roundEnd = this.time + 26;
  }
  roundDone(said = '') {
    this.rounds++; this.score += 30; this.phase = 'wait'; audio.sfx.cheer();
    this.fx.confetti(1080, 300, ['#ffd24a', '#ff7aa8', '#7ad8ff', '#9aff8a'], 60);
    if (this.rounds >= this.goalRounds) { this.ending = true; audio.say(said + ' Gök! Bütün turları bitirdin!', true); this.later(2.6, () => this.finish(true, 'SEKSEK ŞAMPİYONU!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.rounds / (this.goalRounds / 3))); if (st !== this.stage) this.stage = st;
    audio.say(said + ' Gök! Harika! Sıradaki tur.', true);
    this.later(2.6, () => this.throwStone(Math.min(9, this.rounds + 1)));
  }
  chalkPuff(x, y) { this.fx.burst(x, y, { n: 10, colors: ['rgba(240,236,226,.9)', '#d8d2c4'], speed: 120, life: .5, size: 6, gravity: 40, drag: 3 }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.stone?.fly) { const f = this.stone.fly; f.t += dt / .9; if (f.t >= 1) this.landStone(); else { this.stone.x = f.x0 + (f.x1 - f.x0) * f.t; this.stone.y = f.y0 + (f.y1 - f.y0) * f.t; } }
    if (this.profile === 'adult' && this.phase === 'hop' && this.roundEnd && this.time > this.roundEnd) { this.roundEnd = 0; this.fault('Süre doldu!'); }
  }

  // ---------------------------------------------------------------- çizim
  bg() {
    return layer('hop-' + (this.small ? 's' : 'f'), g => {
      g.drawImage(bake('asphalt', W, H, { uA: [.58, .58, .59], uWear: .7, uCrack: .55 }, null, 3), 0, 0, W, H);
      // yağmur suyu izi ve rögar
      g.save(); g.globalAlpha = .18; const pd = g.createRadialGradient(1160, 640, 10, 1160, 640, 120); pd.addColorStop(0, '#000'); pd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = pd; g.beginPath(); g.ellipse(1160, 640, 140, 60, -.2, 0, TAU); g.fill(); g.restore();
      // kareler (tebeşir)
      let seed = 1;
      for (const c of this.cells) {
        if (c.arc) { const pts = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + i / 24 * Math.PI; pts.push([c.x + Math.cos(a) * c.h / 2, c.y + c.h / 2 + Math.sin(a) * c.h / 2]); } chalkPath(g, [[c.x, c.y], ...pts, [c.x, c.y + c.h]], '#f6f3ec', 8, seed++); }
        else chalkPath(g, [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h]], '#f6f3ec', 8, seed++, true);
        const m = cen(c); chalkText(g, c.n === 10 && !this.small ? 'GÖK' : String(c.n), m.x, m.y, c.n === 10 ? 52 : 70, ['#f6f3ec', '#ffd36a', '#9ad8ff', '#ff9ac4'][c.n % 4], seed++);
      }
      // başlangıç: "BAŞLA" ve ok
      chalkText(g, 'BAŞLA', START.x, START.y - 70, 26, '#ffe08a', 9);
      chalkPath(g, [[START.x - 30, START.y], [START.x + 50, START.y]], '#ffe08a', 7, 41); chalkPath(g, [[START.x + 32, START.y - 16], [START.x + 52, START.y], [START.x + 32, START.y + 16]], '#ffe08a', 7, 42);
      // tebeşir karalamaları: güneş ve çiçek
      const sx = 1150, sy = 140; chalkPath(g, Array.from({ length: 19 }, (_, i) => [sx + Math.cos(i / 18 * TAU) * 34, sy + Math.sin(i / 18 * TAU) * 34]), '#ffd36a', 6, 51);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; chalkPath(g, [[sx + Math.cos(a) * 46, sy + Math.sin(a) * 46], [sx + Math.cos(a) * 66, sy + Math.sin(a) * 66]], '#ffd36a', 5, 60 + i); }
      const fx = 140, fy = 640; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; chalkPath(g, Array.from({ length: 9 }, (_, k) => [fx + Math.cos(a) * 22 + Math.cos(k / 8 * TAU) * 14, fy + Math.sin(a) * 22 + Math.sin(k / 8 * TAU) * 14]), '#ff9ac4', 4, 70 + i); }
      chalkPath(g, [[fx, fy + 30], [fx + 6, fy + 80]], '#9aff8a', 5, 80);
      // dökülmüş yapraklar
      const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(23);
      for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * H, a = rnd() * TAU, s = 8 + rnd() * 8; if (x > 120 && x < 1190 && y > 250 && y < 590) continue; softShadow(g, x, y, s, s * .6, .25, 3, 4); g.save(); g.translate(x, y); g.rotate(a); const d = g.createLinearGradient(-s, 0, s, 0); const c = ['#c8742a', '#e0a83a', '#a04a20', '#d8c040'][i % 4]; d.addColorStop(0, c); d.addColorStop(1, '#6a3a12'); g.fillStyle = d; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .7, s, 0); g.quadraticCurveTo(0, s * .7, -s, 0); g.fill(); g.strokeStyle = 'rgba(60,30,10,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore(); }
    });
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H);
    // ağaç gölgeleri: rüzgârla yavaşça kıpırdar
    g.save(); g.globalAlpha = .24; const ls = bake('leafshade', W + 80, H + 80, {}, null, 5); g.drawImage(ls, -40 + Math.sin(t * .35) * 18, -40 + Math.cos(t * .27) * 12, W + 80, H + 80); g.restore();
    // kareler: sıradaki parlar, tamamlananlar tebeşirle taranır
    const need = this.small ? [this.next] : (this.phase === 'hop' ? this.need() || [] : []);
    for (const c of this.cells) {
      const m = cen(c), fl = this.flashC.get(c.n), age = fl === undefined ? 9 : this.time - fl;
      g.save(); this.cellPath(g, c); g.clip();
      if (!this.small && this.done.has(c.n) && c.n !== this.stone?.n) { g.globalAlpha = .18; g.fillStyle = '#f6f3ec'; for (let k = -300; k < 300; k += 14) { g.fillRect(m.x + k, c.y - 10, 5, c.h + 20); } g.globalAlpha = 1; }
      if (need.includes(c.n) && this.status === 'running') { const p = .5 + .5 * Math.sin(t * 6); g.fillStyle = `rgba(255,214,90,${.16 + .16 * p})`; g.fill(); glow(g, m.x, m.y, 90, '#ffd65a', .35 + .25 * p); }
      if (age < .6) { g.fillStyle = `rgba(255,255,255,${(.6 - age) * .6})`; g.fill(); }
      g.restore();
      if (need.includes(c.n) && this.status === 'running') { g.save(); g.strokeStyle = `rgba(255,220,110,${.55 + .35 * Math.sin(t * 6)})`; g.lineWidth = 6; g.setLineDash([18, 12]); g.lineDashOffset = -t * 50; this.cellPath(g, c); g.stroke(); g.restore(); }
    }
    if (this.stone && this.stone.n) this.drawStone(g, t);
    if (!this.small && this.status === 'running' && this.phase === 'hop') { const nx = this.need(); if (nx) text(g, `SIRADA: ${nx.join(' – ')}`, 640, 640, 34, '#fff6d0'); }
    vignette(g, .3, 360);
  }
  cellPath(g, c) { g.beginPath(); if (c.arc) { g.moveTo(c.x, c.y); g.arc(c.x, c.y + c.h / 2, c.h / 2, -Math.PI / 2, Math.PI / 2); g.closePath(); } else g.rect(c.x, c.y, c.w, c.h); }
  drawStone(g, t) {
    const s = this.stone, f = s.fly, hgt = f ? Math.sin(f.t * Math.PI) * 140 : 0, sz = 46 + hgt * .08;
    softShadow(g, s.x + hgt * .25, s.y + 8 + hgt * .35, 20 - hgt * .04, 12 - hgt * .03, .45, 4, 5);
    const r = bake('rock', 120, 120, { uA: [.4, .36, .32], uB: [.7, .64, .56], uMoss: 0, uWet: 0, uHot: 0, uFlat: .45, uRough: .8, uDome: .4 }, null, 77);
    g.save(); g.translate(s.x, s.y - hgt); g.rotate(f ? f.t * 9 : .4); g.drawImage(r, -sz / 2, -sz * .4, sz, sz * .8); g.restore();
  }
  drawIcon(g, x, y, s, t) {
    g.save(); rrect(g, x - s * 1.4, y - s * .7, s * 2.8, s * 1.4, 18, '#6e6e70');
    for (let i = 0; i < 4; i++) { const cx = x - s * 1.2 + i * s * .62; g.strokeStyle = '#f4f1ea'; g.lineWidth = 4; g.strokeRect(cx, y - s * .4, s * .6, s * .8); text(g, String(i + 1), cx + s * .3, y, s * .38, '#f4f1ea', { stroke: null }); }
    circle(g, x + s * .55, y + s * .1, s * .13, '#9a948a'); g.restore();
  }
}
register(Hopscotch);
