// Çorba Kazanı — aşçı ayı çorba yapacak! Tarif kartında sebzeler sırayla çizili. Tezgâhtaki sebzelerden tarifteki
// sıradakine bas: sebze kazana uçar, "cup" diye düşer. Tarif bitince kaşığa bas, çorba karışır ve buharı tüter.
// Minik: 2 sebzelik tarif, sıradaki sebze kartta büyük gösterilir. Çocuk: 3–4 sebze. Yetişkin: 5 sebze ve tarif kartı
// kazana ilk sebze girince kapanır (sırayı akılda tutmak gerekir).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { veg } from './veggies.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const KINDS = ['carrot', 'radish', 'beet', 'onion', 'potato', 'corn'];
const NAME = { carrot: 'havuç', radish: 'turp', beet: 'pancar', onion: 'soğan', potato: 'patates', corn: 'mısır' };
const POT = { x: 640, y: 420 }, SPOON = { x: 880, y: 330, r: 64 };
const SOUPC = ['#ff9a3a', '#e8503a', '#b83a6a', '#e8c84a', '#d8a050', '#ffd23a'];

export class Soup extends Game {
  static meta = {
    id: 'soup', title: 'Çorba Kazanı', tagline: 'Tarifteki sebzeleri sırayla kazana at, karıştır!', category: 'Eğitim',
    color: '#e8503a', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Tarife bak', say: 'Aşçı ayı çorba yapıyor! Tarif kartında sebzeler sırayla çizili.' },
      { text: 'Sırayla at', say: 'Tarifteki sıradaki sebzeye bas, kazana atılsın. Sonunda kaşıkla karıştır!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 5 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.recipe = []; this.at = 0; this.shelf = []; this.fly = null; this.stirT = -9; this.inPot = []; this.phase = 'wait';
    this.later(.4, () => this.newRound(true));
  }
  get progress() { return (this.done + (this.recipe.length ? this.at / this.recipe.length * .8 : 0)) / this.goal; }
  get items() { if (this.phase === 'stir') return [SPOON]; if (this.phase !== 'add' || this.fly) return []; const k = this.recipe[this.at]; return this.shelf.filter(s => s.k === k).concat(this.shelf.filter(s => s.k !== k)); }
  endSub() { return `${this.done} kazan çorba pişti`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newRound(first) {
    if (this.ending) return;
    const n = this.profile === 'toddler' ? 2 : this.profile === 'child' ? 3 + Math.floor(this.random() * 2) : 5;
    const pool = KINDS.slice().sort(() => this.random() - .5); this.recipe = pool.slice(0, n);
    const shelfK = this.profile === 'toddler' ? pool.slice(0, 3) : pool.slice(0, Math.min(6, n + 2)); shelfK.sort(() => this.random() - .5);
    const gap = 1100 / shelfK.length; this.shelf = shelfK.map((k, i) => ({ k, x: 640 - gap * (shelfK.length - 1) / 2 + i * gap, y: 640, born: this.time + i * .06 }));
    this.at = 0; this.inPot = []; this.phase = 'add'; this.ask = this.time; this.soupC = SOUPC[KINDS.indexOf(this.recipe[0])];
    const list = this.recipe.map(k => NAME[k]).join(', '); audio.say(first ? `Çorba zamanı! Tarif: ${list}. Sırayla kazana at!` : `Yeni tarif: ${list}.`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) { this.fly.t = Math.min(1, this.fly.t + dt * 2); if (this.fly.t >= 1) { const f = this.fly; this.fly = null; this.inPot.push(f.k); audio.sfx.splash ? audio.sfx.splash() : audio.sfx.drip(); this.fx.burst(POT.x, POT.y - 70, { n: 14, colors: [this.soupC, '#ffffff'], speed: 160, life: .5, size: 5 }); this.afterAdd(); } }
    if (this.phase === 'add' && !this.ending && !this.fly && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; audio.say(`Sıradaki: ${NAME[this.recipe[this.at]]}.`, true); }
    if (this.phase === 'stir' && this.time - this.ask > 8) { this.ask = this.time; audio.say('Kaşığa bas, çorbayı karıştır!', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    if (this.phase === 'stir') { if (Math.hypot(ev.x - SPOON.x, ev.y - SPOON.y) < SPOON.r * 1.3 * tol || Math.hypot(ev.x - POT.x, ev.y - POT.y) < 150) this.stir(); return true; }
    if (this.phase !== 'add' || this.fly) return true;
    const s = this.shelf.find(s => Math.hypot(ev.x - s.x, ev.y - s.y) < 75 * tol); if (!s) return true;
    const want = this.recipe[this.at];
    if (s.k === want) { this.fly = { k: s.k, x: s.x, y: s.y, t: 0 }; this.hits++; this.combo++; this.score += 8 + Math.min(8, this.combo * 2); audio.sfx.whoosh(); this.ask = this.time; }
    else { s.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(this.recipe.includes(s.k) && this.recipe.indexOf(s.k) > this.at ? `${NAME[s.k][0].toLocaleUpperCase('tr-TR') + NAME[s.k].slice(1)} sonra gelecek. Önce ${NAME[want]}!` : `Tarifte ${NAME[s.k]} yok. Sıradaki ${NAME[want]}.`, true); } }
    return true;
  }
  afterAdd() {
    this.at++;
    if (this.at < this.recipe.length) { if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(['Cup!', 'Güzel!', 'Kazana girdi!'][this.at % 3], true); } return; }
    this.phase = 'stir'; this.ask = this.time; audio.say('Hepsi kazanda! Şimdi kaşıkla karıştır!', true);
  }
  stir() {
    this.phase = 'cook'; this.stirT = this.time; audio.sfx.sizzle ? audio.sfx.sizzle() : audio.sfx.whoosh(); this.done++; this.score += 25;
    this.later(1.6, () => { audio.sfx.win(); this.fx.confetti(POT.x, POT.y - 120, ['#ffffff', this.soupC, '#ffe27a'], 50); audio.say(['Mmm, mis gibi çorba!', 'Ayı çok mutlu oldu!', 'Afiyet olsun!'][this.done % 3], true); });
    if (this.done >= this.goal) { this.ending = true; this.later(3.6, () => { audio.sfx.cheer(); audio.say('Bütün tarifleri pişirdin! Usta aşçı sensin!', true); }); this.later(6, () => this.finish(true, 'USTA AŞÇI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.8, () => this.showBanner(`ETAP ${st}`, 'Yeni tarif!')); }
    this.later(4, () => this.newRound(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 540, ['#fff4e0', '#f8e4c4']); g.fillRect(0, 0, W, 540);
    for (let x = 0; x < W; x += 60) for (let y = 0; y < 300; y += 60) { g.fillStyle = (x + y) / 60 % 2 ? 'rgba(90,160,200,.12)' : 'rgba(255,255,255,.3)'; g.fillRect(x, y, 60, 60); }
    g.fillStyle = lg(g, 0, 540, 0, H, ['#a8703a', '#8a5a2a']); g.fillRect(0, 540, W, H - 540); rrect(g, 0, 530, W, 18, 4, '#c8904a');
    // ocak
    rrect(g, POT.x - 200, 500, 400, 40, 8, '#3a3a42'); for (let i = 0; i < 5; i++) { const x = POT.x - 120 + i * 60; g.fillStyle = 'rgba(255,120,40,.8)'; g.beginPath(); g.moveTo(x - 12, 506); g.quadraticCurveTo(x, 470, x + 12, 506); g.fill(); }
    return c;
  }
  bear(g, t) { const x = 200, y = 330, talk = this.time - this.talkT < 1.5; g.save(); g.translate(x, y); ellipse(g, 0, 90, 90, 80, '#a8703a'); ellipse(g, 0, 100, 60, 56, '#f4f0e8'); circle(g, 0, -10, 70, rg(g, -20, -30, 6, 0, -10, 70, ['#c8905a', '#a8703a', '#7a4a1a'])); circle(g, -52, -62, 22, '#a8703a'); circle(g, 52, -62, 22, '#a8703a'); circle(g, -52, -62, 11, '#e8b090'); circle(g, 52, -62, 11, '#e8b090'); ellipse(g, 0, 12, 32, 24, '#e8c8a0'); circle(g, 0, 0, 9, '#2a1a0a'); circle(g, -24, -22, 7, '#1a1a1a'); circle(g, 24, -22, 7, '#1a1a1a'); g.strokeStyle = '#2a1a0a'; g.lineWidth = 3; g.beginPath(); g.arc(0, 16, 12, .2, Math.PI - .2); g.stroke(); if (talk) ellipse(g, 0, 26, 8, 6 + Math.abs(Math.sin(t * 14)) * 4, '#7a2a2a');
    rrect(g, -56, -128, 112, 40, 10, '#ffffff', '#e0e0e0', 2); ellipse(g, 0, -140, 56, 30, '#ffffff'); circle(g, -30, -150, 22, '#ffffff'); circle(g, 30, -150, 22, '#ffffff'); g.restore(); }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    this.bear(g, t);
    // tarif kartı
    const hideCard = this.profile === 'adult' && this.at > 0 && this.phase === 'add';
    rrect(g, 960, 60, 280, 90 + this.recipe.length * 70, 16, 'rgba(255,255,255,.96)', '#e8503a', 4); text(g, 'TARİF', 1100, 88, 22, '#8a2a1a', { stroke: null, shadowBlur: 0 });
    this.recipe.forEach((k, i) => { const y = 140 + i * 70, cur = i === this.at && this.phase === 'add'; if (cur) rrect(g, 972, y - 30, 256, 60, 12, `rgba(255,226,90,${.35 + .2 * Math.sin(t * 5)})`); text(g, `${i + 1}.`, 1000, y, 24, '#8a2a1a', { stroke: null, shadowBlur: 0 }); if (i < this.at) { veg(g, k, 1080, y, .55, t, 0); g.strokeStyle = '#2ab84a'; g.lineWidth = 6; g.beginPath(); g.moveTo(1150, y); g.lineTo(1165, y + 14); g.lineTo(1195, y - 16); g.stroke(); } else if (hideCard) { text(g, '?', 1100, y, 36, '#c8a090', { stroke: null, shadowBlur: 0 }); } else { veg(g, k, 1100, y, cur && this.profile === 'toddler' ? .75 : .6, t, 0); } });
    // kazan
    softShadow(g, POT.x, 500, 190, 18, .35, 0, 0);
    const stir = this.phase === 'cook' ? clamp((this.time - this.stirT) / 1.6, 0, 1) : 0, fill = this.inPot.length / Math.max(1, this.recipe.length);
    ellipse(g, POT.x, POT.y - 80, 180, 40, '#2a2a32'); if (this.inPot.length) { ellipse(g, POT.x, POT.y - 80, 168, 34, rg(g, POT.x - 40, POT.y - 90, 10, POT.x, POT.y - 80, 170, [shade(this.soupC, .3), this.soupC, shade(this.soupC, -.25)])); this.inPot.forEach((k, i) => { const a = i * 1.7 + (this.phase === 'cook' ? (this.time - this.stirT) * 4 : 0); veg(g, k, POT.x + Math.cos(a) * 90, POT.y - 84 + Math.sin(a) * 18, .28, t, .5); }); }
    g.fillStyle = lg(g, POT.x - 190, 0, POT.x + 190, 0, ['#3a3a44', '#7a7a8a', '#4a4a54', '#2a2a32']); g.beginPath(); g.moveTo(POT.x - 186, POT.y - 80); g.quadraticCurveTo(POT.x - 186, POT.y + 80, POT.x, POT.y + 86); g.quadraticCurveTo(POT.x + 186, POT.y + 80, POT.x + 186, POT.y - 80); g.ellipse(POT.x, POT.y - 80, 186, 40, 0, 0, Math.PI); g.fill();
    for (const s of [-1, 1]) rrect(g, POT.x + s * 200 - 20, POT.y - 60, 40, 18, 8, '#2a2a32');
    if (fill > 0 || this.phase === 'cook') for (let i = 0; i < 4; i++) { const ph = (t * .6 + i * .25) % 1; g.strokeStyle = `rgba(255,255,255,${.5 * (1 - ph) * (this.phase === 'cook' ? 1 : .5)})`; g.lineWidth = 8; g.beginPath(); const x = POT.x - 90 + i * 60; g.moveTo(x, POT.y - 110 - ph * 140); g.bezierCurveTo(x + 20, POT.y - 140 - ph * 140, x - 20, POT.y - 170 - ph * 140, x, POT.y - 200 - ph * 140); g.stroke(); }
    // kaşık
    const sa = this.phase === 'cook' ? Math.sin((this.time - this.stirT) * 8) * .5 : -.5, sx = this.phase === 'cook' ? POT.x + Math.sin((this.time - this.stirT) * 4) * 80 : SPOON.x;
    if (this.phase === 'stir') glow(g, SPOON.x, SPOON.y, SPOON.r + 40, '#ffe27a', .5 + .3 * Math.sin(t * 6));
    g.save(); g.translate(sx, this.phase === 'cook' ? POT.y - 160 : SPOON.y); g.rotate(sa); rrect(g, -8, -100, 16, 170, 8, lg(g, -8, 0, 8, 0, ['#a8703a', '#e8b070', '#a8703a'])); ellipse(g, 0, 80, 26, 34, '#c8904a'); g.restore();
    // raf sebzeleri
    for (const s of this.shelf) { const k = clamp((this.time - s.born) / .35, 0, 1), sh = s.shake && this.time - s.shake < .4 ? Math.sin(t * 60) * 7 : 0, hl = this.phase === 'add' && s.k === this.recipe[this.at] && (this.profile === 'toddler' || (this.hintT && this.time - this.hintT < 3)); if (hl) glow(g, s.x, s.y, 80, '#ffffff', .5 + .3 * Math.sin(t * 7)); softShadow(g, s.x, s.y + 40, 44, 9, .3, 0, 0); veg(g, s.k, s.x + sh, s.y, .85 * k, t, 0); }
    if (this.fly) { const f = this.fly, e = f.t * f.t * (3 - 2 * f.t); veg(g, f.k, f.x + (POT.x - f.x) * e, f.y + (POT.y - 90 - f.y) * e - Math.sin(f.t * Math.PI) * 180, .85 - .45 * e, t, 0); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 48, 24, 'rgba(255,255,255,.94)', '#e8503a', 3); text(g, `ÇORBA: ${this.done} / ${this.goal}`, 640, 40, 21, '#6a1a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { ellipse(g, x, y, s * .38, s * .1, '#ff9a3a'); g.fillStyle = '#5a5a6a'; g.beginPath(); g.moveTo(x - s * .38, y); g.quadraticCurveTo(x - s * .38, y + s * .32, x, y + s * .34); g.quadraticCurveTo(x + s * .38, y + s * .32, x + s * .38, y); g.fill(); veg(g, 'carrot', x + s * .05, y - s * .12, s / 300, t, 0); }
}
register(Soup);
