// Hayvan Besleme — ortada bir yiyecek belirir: "Havucu kim yer?" Etraftaki acıkmış hayvanlardan doğrusuna bas:
// yiyecek uçar, hayvan afiyetle yer ve sesini çıkarır. Minik: 3 hayvan, 4 saniye sonra doğru hayvan parlar.
// Çocuk: 4 hayvan. Yetişkin: 6 hayvan, yanlış hayvan puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import { drawFish } from './fishing.js';
import { veg } from './veggies.js';
import * as audio from '../core/audio.js';

const FOOD = {
  carrot: { n: 'havuç', acc: 'Havucu', who: 'rabbit' }, bone: { n: 'kemik', acc: 'Kemiği', who: 'dog' }, fish: { n: 'balık', acc: 'Balığı', who: 'cat' },
  honey: { n: 'bal', acc: 'Balı', who: 'bear' }, seeds: { n: 'tohum', acc: 'Tohumları', who: 'bird' }, fly: { n: 'sinek', acc: 'Sineği', who: 'frog' },
  bread: { n: 'ekmek', acc: 'Ekmeği', who: 'duck' },
};
const POS = { 3: [[230, 430], [1050, 430], [640, 640]], 4: [[200, 330], [1080, 330], [250, 620], [1030, 620]], 6: [[170, 300], [1110, 300], [170, 560], [1110, 560], [430, 650], [850, 650]] };

export function food(g, k, x, y, s, t) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (k === 'carrot') { g.rotate(-.6); veg(g, 'carrot', 0, -20, 1, t, 0); }
  else if (k === 'fish') drawFish(g, 0, 0, .9, '#8ab8d8', t, 1, 0);
  else if (k === 'bone') { g.save(); g.rotate(-.4); const c = lg(g, 0, -14, 0, 14, ['#ffffff', '#f0e8d8', '#c8bca8']); rrect(g, -44, -10, 88, 20, 8, c); for (const d of [-1, 1]) { circle(g, d * 46, -12, 15, c); circle(g, d * 46, 12, 15, c); } g.restore(); }
  else if (k === 'honey') { rrect(g, -32, -30, 64, 66, 14, lg(g, -32, 0, 32, 0, ['#d88a0a', '#ffc040', '#c8780a'])); rrect(g, -36, -44, 72, 18, 6, '#c83a2a'); g.fillStyle = '#e8a020'; g.beginPath(); g.moveTo(-36, -28); g.quadraticCurveTo(-40, -10, -30, -6); g.quadraticCurveTo(-26, -20, -20, -28); g.fill(); rrect(g, -22, -6, 44, 26, 6, '#fff4d8'); text(g, 'BAL', 0, 7, 16, '#a85a0a', { stroke: null, shadowBlur: 0 }); ellipse(g, -18, -16, 5, 12, 'rgba(255,255,255,.4)'); }
  else if (k === 'seeds') { ellipse(g, 0, 18, 46, 16, '#8a5a2a'); ellipse(g, 0, 14, 40, 12, '#b88a4a'); for (let i = 0; i < 28; i++) { const a = i * 2.4, r = (i % 7) * 5; ellipse(g, Math.cos(a) * r, 8 + Math.sin(a) * r * .35 - (7 - i % 7) * 1.5, 4, 2.5, ['#f0d890', '#d8b060', '#5a4a3a'][i % 3], a); } }
  else if (k === 'fly') { for (const d of [-1, 1]) ellipse(g, d * 16, -14 + Math.sin(t * 40) * 4, 18, 10, 'rgba(220,240,255,.75)', d * .5); ellipse(g, 0, 0, 16, 12, '#2a2a34'); circle(g, 14, -4, 9, '#2a2a34'); circle(g, 18, -7, 4, '#c83a2a'); }
  else if (k === 'bread') { g.fillStyle = lg(g, 0, -30, 0, 30, ['#e8a850', '#c8782a']); g.beginPath(); g.ellipse(0, 0, 54, 30, 0, 0, TAU); g.fill(); g.strokeStyle = '#f8d8a0'; g.lineWidth = 4; for (const d of [-24, 0, 24]) { g.beginPath(); g.moveTo(d - 8, -18); g.lineTo(d + 8, 6); g.stroke(); } ellipse(g, -16, -16, 14, 5, 'rgba(255,255,255,.3)', -.2); }
  g.restore();
}

export class Feed extends Game {
  static meta = {
    id: 'feed', title: 'Hayvan Besleme', tagline: 'Havucu tavşana, kemiği köpeğe! Yiyeceği doğru hayvana ver.', category: 'Eğitim',
    color: '#ff9a3a', music: 'happy', bpm: 98,
    tutorial: [
      { text: 'Bu yiyeceği kim yer?', say: 'Hayvanlar acıktı! Ortadaki yiyeceği kim yer?' },
      { text: 'Doğru hayvanın üstüne bas', say: 'Doğru hayvanın üstüne bas, yiyecek ona uçsun!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.na = { toddler: 3, child: 4, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cur = null; this.fly = null; this.prev = null; this.zoo = []; this.eat = {};
    this.later(.4, () => this.next(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get critters() { return this.zoo; }
  endSub() { return `${this.hits} hayvan doydu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    let k; do { k = Object.keys(FOOD)[Math.floor(this.random() * 7)]; } while (k === this.prev && this.random() < .9);
    this.prev = k; const who = FOOD[k].who;
    const others = ANIMALS.filter(a => a.id !== who && a.id !== 'owl').sort(() => this.random() - .5).slice(0, this.na - 1).map(a => a.id);
    const ids = [who, ...others].sort(() => this.random() - .5);
    this.zoo = ids.map((id, i) => ({ id, a: ANIMALS.find(a => a.id === id), x: POS[this.na][i][0], y: POS[this.na][i][1], born: this.time + i * .07 }));
    this.cur = { k, born: this.time, askT: this.time }; this.fly = null;
    audio.say(`${FOOD[k].acc} kim yer?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) this.fly.t = Math.min(1, this.fly.t + dt * 1.6);
    if (this.cur && !this.fly && !this.ending && this.time - this.cur.askT > 9) { this.cur.askT = this.time; audio.say(`${FOOD[this.cur.k].acc} kim yer? Bir hayvana bas!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.fly) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, z = this.zoo.find(z => Math.hypot(ev.x - z.x, ev.y - z.y) < 110 * tol);
    if (!z) return true;
    const F = FOOD[this.cur.k];
    if (z.id !== F.who) {
      z.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${z.a.nom} ${F.n} yemez. Bir daha bak!`, true); }
      return true;
    }
    this.fly = { z, t: 0 }; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.later(.6, () => { this.eat[z.id] = this.time; audio.sfx.coin(1.4); this.fx.confetti(z.x, z.y - 60, [z.a.c, '#ffffff', '#ffe27a'], 30); audio.say(`${z.a.snd}! Afiyet olsun ${z.a.nom.toLocaleLowerCase('tr-TR')}!`, true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün hayvanlar doydu! Teşekkürler!', true); }); this.later(5.2, () => this.finish(true, 'HAYVAN BAKICISI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni yiyecekler!')); }
    this.later(3, () => this.next(false));
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('grass', W, H, { uA: [.26, .46, .15], uB: [.58, .76, .32], uSoil: [.3, .22, .12], uStripe: .05, uStripeW: 130, uDry: .2, uDensity: 1 }, null, 333), 0, 0, W, H);
    // ahır ve çit (üst)
    g.fillStyle = lg(g, 0, 0, 0, 130, ['#c83a2a', '#a82a1a']); g.fillRect(0, 0, W, 120);
    for (let x = 0; x < W; x += 30) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, 0, 3, 120); }
    for (const dx of [330, 950]) { rrect(g, dx - 60, 20, 120, 100, 4, '#ffffff'); g.strokeStyle = '#c83a2a'; g.lineWidth = 8; g.beginPath(); g.moveTo(dx - 56, 24); g.lineTo(dx + 56, 116); g.moveTo(dx + 56, 24); g.lineTo(dx - 56, 116); g.stroke(); }
    for (let x = 10; x < W; x += 60) rrect(g, x, 110, 16, 60, 4, lg(g, x, 0, x + 16, 0, ['#e8d8b8', '#ffffff', '#d8c8a8']));
    rrect(g, 0, 124, W, 10, 3, '#f4ecd8'); rrect(g, 0, 150, W, 10, 3, '#f4ecd8');
    // saman yığınları
    for (const [x, y] of [[60, 700], [1230, 690]]) { ellipse(g, x, y, 90, 40, rg(g, x - 20, y - 20, 4, x, y, 90, ['#ffe48a', '#e8c050', '#b89030'])); for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(160,120,30,.6)'; g.lineWidth = 1.5; g.beginPath(); const a = i * .7; g.moveTo(x + Math.cos(a) * 60, y + Math.sin(a) * 26); g.lineTo(x + Math.cos(a) * 80, y + Math.sin(a) * 34 - 6); g.stroke(); } }
    // ortada yemlik masa
    ellipse(g, 640, 400, 140, 44, 'rgba(0,0,0,.25)'); ellipse(g, 640, 390, 130, 40, lg(g, 510, 0, 770, 0, ['#8a5a2a', '#b8844a', '#7a4a1a']));
    g.strokeStyle = 'rgba(60,30,10,.4)'; g.lineWidth = 2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(640 + i * 36, 354); g.lineTo(640 + i * 36, 428); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const right = this.cur ? FOOD[this.cur.k].who : null;
    for (const z of this.zoo) {
      const k = clamp((this.time - z.born) / .4, 0, 1); if (k <= 0) continue;
      const sh = z.shake ? Math.sin(t * 50) * 8 * z.shake : 0; if (z.shake) z.shake = Math.max(0, z.shake - .03);
      if (this.profile === 'toddler' && z.id === right && !this.fly && this.time - this.cur.born > 4) glow(g, z.x, z.y - 20, 140, '#fff6b0', .35 + .2 * Math.sin(t * 5));
      softShadow(g, z.x, z.y + 50, 80, 18, .35, 0, 0);
      ellipse(g, z.x + 40, z.y + 52, 34, 12, '#5a8ac8'); ellipse(g, z.x + 40, z.y + 48, 28, 8, '#8ab8e8');
      const munch = this.eat[z.id] && this.time - this.eat[z.id] < 1.6;
      drawAnimal(g, { id: z.id, moving: munch, dir: z.x < 640 ? 1 : -1 }, z.x + sh, z.y + (munch ? -Math.abs(Math.sin(t * 14)) * 10 : 0), 1.8 * k, t, munch ? 1 : 0);
      text(g, z.a.name, z.x, z.y + 92, 20, '#ffffff', { stroke: 'rgba(40,20,0,.75)', shadowBlur: 0 });
    }
    if (this.cur) {
      let x = 640, y = 370, s = 1.4;
      if (this.fly) { const k = this.fly.t, e = k * k * (3 - 2 * k); x += (this.fly.z.x - 640) * e; y += (this.fly.z.y - 10 - 370) * e - Math.sin(k * Math.PI) * 120; s *= 1 - .6 * e; }
      else { glow(g, 640, 370, 120, '#ffffff', .3); s *= clamp((this.time - this.cur.born) / .4, 0, 1); y += Math.sin(t * 2.5) * 6; }
      if (!this.fly || this.fly.t < 1) food(g, this.cur.k, x, y, s, t);
      if (!this.fly) { rrect(g, 560, 446, 160, 38, 19, 'rgba(255,255,255,.92)', '#ff9a3a', 3); text(g, FOOD[this.cur.k].n.toLocaleUpperCase('tr-TR'), 640, 465, 22, '#7a3a0a', { stroke: null, shadowBlur: 0 }); }
    }
    vignette(g, .2, 440);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 176, w = 400, h = 74;
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 16; g.shadowOffsetY = 6; rrect(g, x0, y0, w, h, 26, lg(g, 0, y0, 0, y0 + h, ['#fffaf0', '#f4e8d0']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 22, null, '#ff9a3a', 4);
    text(g, this.cur ? `${FOOD[this.cur.k].acc.toLocaleUpperCase('tr-TR')} KİM YER?` : 'HAYVAN BESLEME', 640, y0 + 28, 24, '#5a2a0a', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goal}`, 640, y0 + 56, 22, '#c8602a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { drawAnimal(g, { id: 'rabbit', moving: false }, x - s * .15, y + s * .15, s / 110, t); food(g, 'carrot', x + s * .3, y - s * .05, s / 220, t); }
}
register(Feed);
