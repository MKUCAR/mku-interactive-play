// Terazi — terazinin sol kefesinde meyveler var, terazi o yana eğik. Aşağıdaki ağırlık bloklarından sağ kefeye koyarak
// teraziyi dengele. Minik: sol kefede 1–3 elma, bloklar 1–3 (blokun üstünde o kadar nokta var); doğru blok tek. Çocuk:
// sol 2–6, tek blok seç. Yetişkin: sol 4–9; iki blok seçilerek toplamı tutturulur (eklenen blok yanlışsa terazi ters eğilir,
// sağ kefeye basınca boşalır).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { fruit } from './fruits.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const PIV = { x: 640, y: 210 }, ARM = 300;
const NUM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const FR = ['apple', 'orange', 'pear', 'lemon', 'plum'];
const BCOL = ['#e8303a', '#ff9a1a', '#2ab84a', '#3a9aff', '#a050e8', '#ff5a9a', '#3ac8b8', '#c8a03a', '#6a6aff'];

function weight(g, x, y, n, s) {
  g.save(); g.translate(x, y); g.scale(s, s); const c = BCOL[(n - 1) % BCOL.length];
  ellipse(g, 0, 32, 44, 9, 'rgba(0,0,0,.25)');
  g.fillStyle = lg(g, -40, 0, 40, 0, [shade(c, -.25), shade(c, .25), c, shade(c, -.3)]); g.beginPath(); g.moveTo(-30, -26); g.lineTo(30, -26); g.lineTo(42, 30); g.lineTo(-42, 30); g.closePath(); g.fill();
  g.strokeStyle = shade(c, -.4); g.lineWidth = 5; g.beginPath(); g.arc(0, -30, 14, Math.PI, 0); g.stroke();
  text(g, String(n), 0, 6, 34, '#ffffff');
  g.restore();
}

export class Scale extends Game {
  static meta = {
    id: 'scale', title: 'Terazi', tagline: 'Meyveleri say, doğru ağırlığı koy, teraziyi dengele!', category: 'Eğitim',
    color: '#c8a03a', music: 'happy', bpm: 98,
    tutorial: [
      { text: 'Meyveleri say', say: 'Terazinin bir tarafında meyveler var. Kaç tane? Say!' },
      { text: 'Ağırlığı koy', say: 'Aşağıdan aynı sayıdaki ağırlığa bas, terazi dengelensin!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 6, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.left = 0; this.right = []; this.opts = []; this.tilt = 0; this.lock = true; this.fly = null;
    this.later(.4, () => this.newRound(true));
  }
  get rsum() { return this.right.reduce((s, n) => s + n, 0); }
  get progress() { return (this.done + (this.lock ? 0 : Math.min(this.rsum, this.left) / this.left * .5)) / this.goal; }
  get buckets() { if (this.lock || this.fly) return []; const need = this.left - this.rsum; const good = this.opts.filter(o => !o.used && (o.n === need || (this.profile === 'adult' && o.n < need && this.opts.some(p => p !== o && !p.used && p.n === need - o.n)))); return good.concat(this.opts.filter(o => !o.used && !good.includes(o))); }
  endSub() { return `${this.done} kez dengelendi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newRound(first) {
    if (this.ending) return;
    const [lo, hi] = this.profile === 'toddler' ? [1, 3] : this.profile === 'child' ? [2, 6] : [4, 9];
    this.left = lo + Math.floor(this.random() * (hi - lo + 1)); this.fk = FR[Math.floor(this.random() * FR.length)]; this.right = [];
    let vals;
    if (this.profile === 'adult') { const a = 1 + Math.floor(this.random() * (this.left - 1)), b = this.left - a; vals = [a, b]; let tr = 0; while (vals.length < 4 && tr++ < 40) { const v = 1 + Math.floor(this.random() * 8); if (!vals.includes(v) && v !== this.left) vals.push(v); } }
    else { vals = [this.left]; const mx = this.profile === 'toddler' ? 3 : 7; let tr = 0; while (vals.length < 3 && tr++ < 40) { const v = 1 + Math.floor(this.random() * mx); if (!vals.includes(v)) vals.push(v); } }
    vals.sort(() => this.random() - .5); const gap = 220; this.opts = vals.map((n, i) => ({ n, x: 640 - gap * (vals.length - 1) / 2 + i * gap, y: 600, used: false, born: this.time + i * .08 }));
    this.lock = false; this.ask = this.time;
    audio.say(first ? `Terazide ${NUM[this.left]} meyve var. Dengelemek için ${this.profile === 'adult' ? 'iki ağırlık' : 'doğru ağırlığı'} koy!` : this.profile === 'adult' ? `Bu sefer ${NUM[this.left]} meyve. İki ağırlıkla dengele!` : `Kaç meyve var? Say ve ağırlığı koy!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const diff = this.left - this.rsum, want = this.lock && this.right.length === 0 ? -.18 : clamp(-diff * .06, -.22, .22); this.tilt += (want - this.tilt) * Math.min(1, dt * 4);
    if (this.fly) { this.fly.t = Math.min(1, this.fly.t + dt * 2.2); if (this.fly.t >= 1) { const f = this.fly; this.fly = null; this.right.push(f.o.n); audio.sfx.hit(); this.check(); } }
    if (!this.ending && !this.lock && !this.fly && this.time - this.ask > 11) { this.ask = this.time; audio.say(this.rsum ? `Sağda ${NUM[this.rsum]} var, ${NUM[this.left]} olmalı.` : `Meyveleri tek tek say: ${NUM[this.left]} tane!`, true); }
  }
  pan(side) { const x = PIV.x + Math.cos(this.tilt) * ARM * side, y = PIV.y + Math.sin(this.tilt) * ARM * side; return { x, y: y + 170 }; }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.lock || this.fly) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, rp = this.pan(1);
    if (this.profile === 'adult' && this.right.length && Math.hypot(ev.x - rp.x, ev.y - rp.y) < 110) { this.right = []; for (const o of this.opts) o.used = false; audio.sfx.whoosh(); return true; }
    const o = this.opts.find(o => !o.used && Math.hypot(ev.x - o.x, ev.y - o.y) < 70 * tol); if (!o) return true;
    const need = this.left - this.rsum;
    if (this.profile !== 'adult' && o.n !== need) { o.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); this.flashW = { side: o.n > need ? 1 : -1, t: this.time }; if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(o.n > need ? `${NUM[o.n][0].toLocaleUpperCase('tr-TR') + NUM[o.n].slice(1)} çok ağır! Daha hafifi lazım.` : `${NUM[o.n][0].toLocaleUpperCase('tr-TR') + NUM[o.n].slice(1)} çok hafif! Daha ağırı lazım.`, true); } return true; }
    o.used = true; this.fly = { o, t: 0 }; audio.sfx.whoosh(); return true;
  }
  check() {
    const s = this.rsum;
    if (s === this.left) { this.lock = true; this.done++; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2); audio.sfx.win(); this.fx.confetti(PIV.x, PIV.y + 100, ['#ffe27a', '#ffffff', '#c8a03a'], 60); audio.say([`Denge! ${NUM[this.left][0].toLocaleUpperCase('tr-TR') + NUM[this.left].slice(1)} eşittir ${NUM[s]}!`, 'Terazi dümdüz oldu!', 'Tam dengede!'][this.done % 3], true);
      if (this.done >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Terazi ustası oldun!', true); }); this.later(5, () => this.finish(true, 'DENGE USTASI!')); return; }
      const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.8, () => this.showBanner(`ETAP ${st}`, 'Yeni meyveler!')); }
      this.later(3, () => this.newRound(false)); return; }
    if (s > this.left) { this.misses++; this.combo = 0; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say('Çok ağır oldu! Sağ kefeye basıp boşalt.', true); } }
    else if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(`Şimdi ${NUM[s]}. ${NUM[this.left - s][0].toLocaleUpperCase('tr-TR') + NUM[this.left - s].slice(1)} daha lazım.`, true); }
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff4dc', '#f4e4c0']); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 80) { g.fillStyle = x / 80 % 2 ? 'rgba(220,180,120,.12)' : 'rgba(255,255,255,.2)'; g.fillRect(x, 0, 80, 520); }
    g.fillStyle = lg(g, 0, 520, 0, H, ['#a8703a', '#7a4a1a']); g.fillRect(0, 520, W, H - 520); rrect(g, 0, 512, W, 16, 4, '#c8904a');
    return c;
  }
  drawPan(g, side, t) {
    const p = this.pan(side), top = { x: p.x, y: p.y - 170 };
    g.strokeStyle = '#8a7a5a'; g.lineWidth = 2; for (const dx of [-70, 0, 70]) { g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(p.x + dx, p.y); g.stroke(); }
    g.fillStyle = lg(g, p.x - 90, 0, p.x + 90, 0, ['#a88a3a', '#f4d87a', '#c8a03a']); g.beginPath(); g.ellipse(p.x, p.y, 92, 20, 0, 0, Math.PI); g.fill(); ellipse(g, p.x, p.y, 92, 12, '#e8c860');
    if (side < 0) { const n = this.left; for (let i = 0; i < n; i++) { const row = Math.floor(i / 4), col = i % 4, inRow = Math.min(4, n - row * 4); fruit(g, this.fk || 'apple', p.x - (inRow - 1) * 22 + col * 44, p.y - 18 - row * 40, .8, 0); } }
    else { let x0 = p.x - (this.right.length - 1) * 40; this.right.forEach((n, i) => weight(g, x0 + i * 80, p.y - 30, n, .62)); }
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // gövde
    softShadow(g, PIV.x, 520, 110, 16, .3, 0, 0); rrect(g, PIV.x - 90, 486, 180, 34, 10, lg(g, 0, 486, 0, 520, ['#e8c860', '#a88a3a'])); rrect(g, PIV.x - 14, PIV.y, 28, 290, 6, lg(g, PIV.x - 14, 0, PIV.x + 14, 0, ['#a88a3a', '#f4d87a', '#a88a3a']));
    const l = this.pan(-1), r = this.pan(1); g.strokeStyle = '#c8a03a'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(l.x, l.y - 170); g.lineTo(r.x, r.y - 170); g.stroke(); g.lineCap = 'butt';
    circle(g, PIV.x, PIV.y, 18, '#f4d87a', '#a88a3a', 3);
    // ibre
    g.save(); g.translate(PIV.x, PIV.y); g.rotate(this.tilt); g.fillStyle = '#e8303a'; g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.lineTo(0, -70); g.fill(); g.restore();
    const bal = Math.abs(this.tilt) < .02 && this.lock && this.right.length; if (bal) glow(g, PIV.x, PIV.y - 40, 120, '#fff2a0', .5 + .2 * Math.sin(t * 6));
    this.drawPan(g, -1, t); this.drawPan(g, 1, t);
    if (this.profile !== 'adult' || true) { rrect(g, l.x - 40, l.y + 30, 80, 44, 14, 'rgba(255,255,255,.9)', '#c8a03a', 2); text(g, this.profile === 'adult' || this.lock ? String(this.left) : '?', l.x, l.y + 52, 26, '#6a4a0a', { stroke: null, shadowBlur: 0 }); rrect(g, r.x - 40, r.y + 30, 80, 44, 14, 'rgba(255,255,255,.9)', '#c8a03a', 2); text(g, String(this.rsum), r.x, r.y + 52, 26, '#6a4a0a', { stroke: null, shadowBlur: 0 }); }
    for (const o of this.opts) { if (o.used) continue; const k = clamp((this.time - o.born) / .35, 0, 1), sh = o.shake && this.time - o.shake < .4 ? Math.sin(t * 60) * 7 : 0; if (k > 0) weight(g, o.x + sh, o.y, o.n, k); }
    if (this.fly) { const f = this.fly, e = f.t * f.t * (3 - 2 * f.t), p = this.pan(1); weight(g, f.o.x + (p.x - f.o.x) * e, f.o.y + (p.y - 30 - f.o.y) * e - Math.sin(f.t * Math.PI) * 120, f.o.n, 1 - .38 * e); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1000, 24, 240, 48, 24, 'rgba(255,255,255,.94)', '#c8a03a', 3); text(g, `DENGE: ${this.done} / ${this.goal}`, 1120, 48, 20, '#6a4a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.strokeStyle = '#c8a03a'; g.lineWidth = s * .05; g.beginPath(); g.moveTo(x - s * .35, y - s * .15); g.lineTo(x + s * .35, y - s * .05); g.stroke(); rrect(g, x - s * .03, y - s * .15, s * .06, s * .45, 3, '#c8a03a'); ellipse(g, x - s * .35, y + s * .1, s * .16, s * .05, '#e8c860'); ellipse(g, x + s * .35, y + s * .18, s * .16, s * .05, '#e8c860'); fruit(g, 'apple', x - s * .35, y + s * .03, s / 400, 0); weight(g, x + s * .35, y + s * .1, 3, s / 400); }
}
register(Scale);
