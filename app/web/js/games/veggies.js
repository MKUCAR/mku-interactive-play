// Sebze Bahçesi — tarladaki sıralarda sebzelerin yaprakları ve tepeleri görünür. Ses bir sebze ister: "Havuç çek!"
// Sebzenin üstüne bas: sebze topraktan fırlar, el arabasına uçar. Minik: her sebze sayılır. Çocuk: istenen sebze.
// Yetişkin: sebze + sayı ("Üç turp çek"), yanlış sebze puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const VG = {
  carrot: { n: 'havuç', acc: 'havuç', c: '#ff8a1a', leaf: '#3ab83a' }, radish: { n: 'turp', acc: 'turp', c: '#e8304a', leaf: '#4ac84a' },
  beet: { n: 'pancar', acc: 'pancar', c: '#8a1a5a', leaf: '#5a9a3a' }, onion: { n: 'soğan', acc: 'soğan', c: '#f4e8c8', leaf: '#6ac85a' },
  potato: { n: 'patates', acc: 'patates', c: '#c8984a', leaf: '#3a8a2a' }, corn: { n: 'mısır', acc: 'mısır', c: '#ffd02a', leaf: '#4aa83a' },
};
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört'];
const CART = { x: 1150, y: 620 };
const cap = s => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);

export function veg(g, k, x, y, s, t, buried = 0) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const V = VG[k], sw = Math.sin(t * 2 + x) * .08;
  // yapraklar
  g.save(); g.rotate(sw);
  if (k === 'corn') { for (const d of [-1, 1]) { g.fillStyle = lg(g, 0, -60, 0, 0, [shade(V.leaf, .3), V.leaf]); g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(d * 40, -40, d * 30, -80); g.quadraticCurveTo(d * 16, -40, 0, -10); g.fill(); } }
  else if (k === 'onion') { for (const a of [-.25, 0, .25]) { g.strokeStyle = V.leaf; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -18); g.quadraticCurveTo(Math.sin(a) * 30, -50, Math.sin(a) * 40, -76); g.stroke(); } }
  else for (const a of [-.6, -.25, .1, .45]) { g.save(); g.rotate(a); g.strokeStyle = shade(V.leaf, -.3); g.lineWidth = 3; g.beginPath(); g.moveTo(0, -10); g.lineTo(0, -50); g.stroke(); if (k === 'carrot') for (let i = 0; i < 4; i++) for (const d of [-1, 1]) ellipse(g, d * 7, -24 - i * 9, 7, 3, V.leaf, d * .6); else ellipse(g, 0, -48, 14, 22, lg(g, -14, -60, 14, -30, [shade(V.leaf, .3), V.leaf])); g.restore(); }
  g.restore();
  // gövde (gömülüyse yalnız tepesi)
  g.save(); if (buried) { g.beginPath(); g.rect(-60, -100, 120, 100 + 22 * (1 - buried)); g.clip(); }
  if (k === 'carrot') { g.fillStyle = lg(g, -18, 0, 18, 0, [shade(V.c, -.2), shade(V.c, .25), shade(V.c, -.25)]); g.beginPath(); g.moveTo(-18, -8); g.quadraticCurveTo(0, -16, 18, -8); g.lineTo(2, 66); g.lineTo(-2, 66); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,40,0,.35)'; g.lineWidth = 1.5; for (const yy of [10, 24, 38]) { g.beginPath(); g.moveTo(-12 + yy * .15, yy); g.lineTo(-4, yy + 2); g.stroke(); } }
  else if (k === 'radish' || k === 'beet') { circle(g, 0, 10, 24, rg(g, -8, 0, 2, 0, 10, 26, [shade(V.c, .45), V.c, shade(V.c, -.35)])); g.strokeStyle = k === 'radish' ? '#f8f0f0' : shade(V.c, -.3); g.lineWidth = 2; g.beginPath(); g.moveTo(0, 32); g.quadraticCurveTo(4, 44, 0, 54); g.stroke(); ellipse(g, -8, 0, 6, 3, 'rgba(255,255,255,.45)', -.5); }
  else if (k === 'onion') { g.fillStyle = rg(g, -8, 0, 2, 0, 12, 28, ['#ffffff', V.c, '#d8c098']); g.beginPath(); g.moveTo(0, -18); g.bezierCurveTo(30, 0, 30, 36, 0, 38); g.bezierCurveTo(-30, 36, -30, 0, 0, -18); g.fill(); g.strokeStyle = 'rgba(160,120,60,.35)'; g.lineWidth = 1.5; for (const d of [-12, 0, 12]) { g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(d * 1.6, 12, 0, 36); g.stroke(); } }
  else if (k === 'potato') { ellipse(g, 0, 10, 30, 22, rg(g, -10, 0, 2, 0, 10, 32, [shade(V.c, .35), V.c, shade(V.c, -.35)]), .2); for (const [px, py] of [[-12, 4], [10, 16], [4, 0], [-4, 20]]) circle(g, px, py, 2.5, 'rgba(90,50,10,.5)'); }
  else if (k === 'corn') { for (const d of [-1, 1]) { g.fillStyle = '#9ad86a'; g.beginPath(); g.moveTo(0, 60); g.quadraticCurveTo(d * 28, 20, d * 8, -24); g.lineTo(0, 0); g.fill(); } g.fillStyle = lg(g, -14, 0, 14, 0, ['#e8b81a', '#ffe060', '#e8b81a']); g.beginPath(); g.ellipse(0, 14, 14, 36, 0, 0, TAU); g.fill(); for (let i = 0; i < 8; i++) for (const d of [-6, 0, 6]) circle(g, d, -14 + i * 8, 3, 'rgba(255,255,255,.3)'); }
  g.restore();
  g.restore();
}

export class Veggies extends Game {
  static meta = {
    id: 'veggies', title: 'Sebze Bahçesi', tagline: 'Havuç, turp, mısır! İstenen sebzeyi topraktan çek.', category: 'Eğitim',
    color: '#ff8a1a', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Sebzenin üstüne bas', say: 'Bahçede sebzeler olgunlaştı! Sebzenin üstüne basınca topraktan çıkar.' },
      { text: 'İstenen sebzeyi çek', say: 'Sesi dinle: hangi sebzeyi istiyorsa onu çek, el arabasına koy!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 10, adult: 14 }[this.profile];
    this.kinds = Object.keys(VG).slice(0, { toddler: 3, child: 5, adult: 6 }[this.profile]);
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.flies = []; this.task = null; this.cart = [];
    // tarlada ızgara: 3 sıra
    const cols = { toddler: 4, child: 5, adult: 6 }[this.profile], rows = 3, gx = 900 / cols;
    this.plots = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) this.plots.push({ x: 120 + gx * (c + .5) + (r % 2) * 20, y: 280 + r * 150, k: null, grow: 0 });
    for (const p of this.plots) this.plant(p, true);
    this.later(.4, () => this.newTask(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { return this.plots.filter(p => p.k && p.grow >= 1); }
  endSub() { return `${this.hits} sebze toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  plant(p, now) { p.k = this.kinds[Math.floor(this.random() * this.kinds.length)]; p.grow = now ? 1 : 0; }
  newTask(first) {
    if (this.ending) return;
    if (this.profile === 'toddler') { this.task = null; if (first) audio.say('Bir sebzenin üstüne bas, çek onu!', true); return; }
    const ready = this.plots.filter(p => p.k && p.grow >= 1), k = ready[Math.floor(this.random() * ready.length)].k, have = ready.filter(p => p.k === k).length;
    const n = this.profile === 'adult' ? Math.min(have, 1 + Math.floor(this.random() * 3)) : 1;
    this.task = { k, n, got: 0, askT: this.time };
    audio.say(n > 1 ? `${NUM[n]} ${VG[k].n} çek!` : `${cap(VG[k].n)} çek!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const p of this.plots) if (p.k && p.grow < 1) p.grow = Math.min(1, p.grow + dt * .5);
    for (const f of this.flies) f.t += dt * 1.5;
    for (const f of this.flies.filter(f => f.t >= 1)) { this.cart.push(f.k); if (this.cart.length > 8) this.cart.shift(); audio.sfx.bonk(); }
    this.flies = this.flies.filter(f => f.t < 1);
    if (this.task && !this.ending && this.time - this.task.askT > 9) { this.task.askT = this.time; audio.say(`${cap(VG[this.task.k].n)} nerede? Bul onu!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, p = this.plots.find(p => p.k && p.grow >= 1 && Math.hypot(ev.x - p.x, ev.y - (p.y - 20)) < 70 * tol);
    if (!p) return true;
    if (!this.task && this.profile !== 'toddler') return true;
    if (this.task && p.k !== this.task.k) {
      p.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Bu ${VG[p.k].n}. Biz ${VG[this.task.k].n} arıyoruz!`, true); }
      return true;
    }
    this.flies.push({ k: p.k, x0: p.x, y0: p.y, t: 0 }); const k = p.k; p.k = null;
    this.later(2.5, () => this.plant(p, false));
    this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2);
    audio.sfx.dirt(); audio.sfx.pop(1.1); this.fx.burst(p.x, p.y, { n: 20, colors: ['#7a5230', '#a8784a', '#5a3a1e'], speed: 260, life: .6, size: 6, gravity: 600 });
    if (this.hits >= this.goal) { this.ending = true; this.task = null; this.later(1.2, () => { audio.sfx.cheer(); audio.say('El arabası doldu! Ne güzel bir hasat!', true); }); this.later(4.2, () => this.finish(true, 'HASAT USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.2, () => this.showBanner(`ETAP ${st}`, 'Yeni sebzeler büyüyor!')); }
    if (!this.task) { audio.say(`${cap(VG[k].n)}! ${NUM[this.hits] || 'Aferin'}!`, true); return true; }
    this.task.got++;
    if (this.task.got >= this.task.n) { audio.say(`Aferin! ${cap(VG[k].n)} toplandı!`, true); this.task = null; this.later(1.8, () => this.newTask(false)); }
    else audio.say(`${NUM[this.task.got]}! Bir tane daha.`, true);
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('grass', W, H, { uA: [.25, .45, .14], uB: [.55, .74, .3], uSoil: [.3, .22, .12], uStripe: .04, uStripeW: 150, uDry: .2, uDensity: 1 }, null, 515), 0, 0, W, H);
    g.save(); g.beginPath(); g.roundRect(70, 170, 980, 500, 30); g.clip(); g.drawImage(bake('soil', W, H, { uA: [.36, .25, .15], uClump: .7 }, null, 516), 0, 0, W, H);
    for (let r = 0; r < 3; r++) { const y = 280 + r * 150; ellipse(g, 560, y + 10, 480, 36, 'rgba(40,24,10,.35)'); g.fillStyle = 'rgba(255,240,220,.06)'; g.fillRect(70, y - 40, 980, 6); }
    g.restore();
    g.strokeStyle = '#7a5230'; g.lineWidth = 10; g.beginPath(); g.roundRect(70, 170, 980, 500, 30); g.stroke();
    // çit ve korkuluk
    for (let x = 20; x < W; x += 54) rrect(g, x, 40, 18, 90, 5, lg(g, x, 0, x + 18, 0, ['#c8a070', '#e8c898', '#b88a58']));
    rrect(g, 0, 60, W, 12, 4, '#d8b080'); rrect(g, 0, 100, W, 12, 4, '#d8b080');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const hintOn = this.task && this.profile !== 'adult' && this.time - this.task.askT > 3.5;
    for (const p of this.plots) {
      if (!p.k) { ellipse(g, p.x, p.y + 6, 30, 10, 'rgba(30,18,8,.5)'); continue; }
      const sh = p.shake ? Math.sin(t * 50) * 6 * p.shake : 0; if (p.shake) p.shake = Math.max(0, p.shake - .03);
      if (hintOn && p.k === this.task.k && p.grow >= 1) glow(g, p.x, p.y - 20, 90, '#fff6a0', .45 + .2 * Math.sin(t * 5));
      ellipse(g, p.x, p.y + 8, 40, 13, 'rgba(40,24,10,.6)');
      veg(g, p.k, p.x + sh, p.y, (.5 + .7 * p.grow) * 1.05, t, 1);
      ellipse(g, p.x, p.y + 12, 34, 9, 'rgba(90,60,30,.9)');
    }
    // el arabası
    softShadow(g, CART.x + 10, CART.y + 70, 110, 20, .45, 0, 0);
    g.strokeStyle = '#5a3a1e'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(CART.x + 40, CART.y + 20); g.lineTo(CART.x + 110, CART.y - 40); g.stroke();
    circle(g, CART.x - 60, CART.y + 50, 24, '#2a2a30'); circle(g, CART.x - 60, CART.y + 50, 10, '#c8ccd4');
    g.fillStyle = lg(g, CART.x - 100, 0, CART.x + 80, 0, ['#2a8a3a', '#4ac85a', '#1a6a2a']); g.beginPath(); g.moveTo(CART.x - 110, CART.y - 30); g.lineTo(CART.x + 80, CART.y - 30); g.lineTo(CART.x + 50, CART.y + 34); g.lineTo(CART.x - 80, CART.y + 34); g.closePath(); g.fill();
    for (let i = 0; i < this.cart.length; i++) veg(g, this.cart[i], CART.x - 90 + i * 22, CART.y - 40 - (i % 2) * 10, .45, t, 0);
    rrect(g, CART.x - 112, CART.y - 36, 194, 12, 5, '#6ad87a');
    text(g, String(this.hits), CART.x - 16, CART.y + 6, 30, '#ffffff', { stroke: '#1a4a1a', shadowBlur: 0 });
    for (const f of this.flies) { const k = f.t, x = f.x0 + (CART.x - 20 - f.x0) * k, y = f.y0 - 40 + (CART.y - 50 - f.y0 + 40) * k - Math.sin(k * Math.PI) * 140; g.save(); g.translate(x, y); g.rotate(k * 4); veg(g, f.k, 0, 0, 1.1 - .5 * k, t, 0); g.restore(); }
    vignette(g, .2, 440);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 4, w = 400, h = 92, T = this.task;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#fffaf0', '#f4ead4']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#3ab83a', 5);
    g.save(); g.beginPath(); g.arc(x0 + 56, y0 + h / 2, 36, 0, TAU); g.fillStyle = rg(g, x0 + 46, y0 + 36, 4, x0 + 56, y0 + h / 2, 40, ['#e8f8c8', '#8ab84a']); g.fill(); g.clip(); veg(g, T ? T.k : 'carrot', x0 + 56, y0 + h / 2 - 4, .5, t, 0); g.restore();
    const label = T ? (T.n > 1 ? `${T.n - T.got} ${VG[T.k].n}` : VG[T.k].n).toLocaleUpperCase('tr-TR') : this.ending ? 'HASAT TAMAM!' : 'BİR SEBZE ÇEK';
    text(g, label, 690, y0 + 36, 28, '#3a2a0a', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goal}`, 690, y0 + 70, 24, '#3a8a2a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { veg(g, 'carrot', x - s * .2, y, s / 140, t, 0); veg(g, 'radish', x + s * .2, y + s * .08, s / 160, t, 0); }
}
register(Veggies);
