// Kardan Adam — karlı bahçede parça yığınları: kar topları, kömür, havuç, dallar, atkı ve şapka.
// Sıradaki parçanın yığınına bas: parça uçup kardan adama takılır. Bitince kardan adam el sallar, kar yağar.
// Minik: yalnız sıradaki yığın parlar, her basış bir parça ekler. Çocuk: ses sıradaki parçayı söyler.
// Yetişkin: sipariş kartındaki atkı ve şapka rengini seç, yanlış yığın puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const STEPS = [
  { k: 'body', say: 'Önce büyük kar topu!', short: 'BÜYÜK TOP' }, { k: 'mid', say: 'Şimdi orta kar topu!', short: 'ORTA TOP' }, { k: 'head', say: 'Şimdi küçük kar topu, kafası!', short: 'KAFA' },
  { k: 'eyes', say: 'Kömürden gözler!', short: 'GÖZLER' }, { k: 'nose', say: 'Havuç burun!', short: 'HAVUÇ' }, { k: 'arms', say: 'Dal kollar!', short: 'KOLLAR' },
  { k: 'scarf', say: 'Atkısını tak!', short: 'ATKI' }, { k: 'hat', say: 'Ve şapkası!', short: 'ŞAPKA' },
];
const SC = [{ n: 'kırmızı', c: '#d8302a' }, { n: 'mavi', c: '#2a6ad8' }, { n: 'yeşil', c: '#2a9a4a' }];
const HC = [{ n: 'siyah', c: '#22222a' }, { n: 'mor', c: '#7a3aa8' }];
const SM = { x: 640, y: 560 };

function snowball(g, x, y, r) {
  softShadow(g, x + r * .2, y + r * .85, r * .95, r * .3, .4, 0, 0);
  circle(g, x, y, r, rg(g, x - r * .35, y - r * .4, r * .05, x, y, r, ['#ffffff', '#eef4fb', '#b8c8dc']));
  for (let i = 0; i < 8; i++) circle(g, x + Math.cos(i * 2.3) * r * .6, y + Math.sin(i * 2.3) * r * .55, r * .08, 'rgba(160,180,210,.25)');
}
function part(g, k, x, y, s, t, col) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (k === 'body') snowball(g, 0, 0, 80); else if (k === 'mid') snowball(g, 0, 0, 60); else if (k === 'head') snowball(g, 0, 0, 44);
  else if (k === 'eyes') { for (const dx of [-14, 14]) circle(g, dx, 0, 8, rg(g, dx - 2, -2, 1, dx, 0, 8, ['#5a5a60', '#0a0a0c'])); }
  else if (k === 'nose') { g.fillStyle = lg(g, 0, -8, 0, 8, ['#ffa040', '#e8701a', '#b8500a']); g.beginPath(); g.moveTo(-6, -8); g.lineTo(46, 2); g.lineTo(-6, 8); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,50,0,.4)'; g.lineWidth = 1.5; for (const xx of [8, 20, 32]) { g.beginPath(); g.moveTo(xx, -5 + xx * .1); g.lineTo(xx, 5 - xx * .1); g.stroke(); } }
  else if (k === 'arms') { g.strokeStyle = '#5a3a1e'; g.lineWidth = 7; g.lineCap = 'round'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 20, 0); g.lineTo(d * 90, -40); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(d * 70, -28); g.lineTo(d * 84, -58); g.stroke(); g.beginPath(); g.moveTo(d * 82, -36); g.lineTo(d * 104, -36); g.stroke(); g.lineWidth = 7; } }
  else if (k === 'scarf') { g.fillStyle = lg(g, -50, 0, 50, 0, [shade(col, -.3), col, shade(col, -.2)]); rrect(g, -50, -12, 100, 24, 12, g.fillStyle); rrect(g, 18, 4, 22, 60, 8, shade(col, -.1)); g.fillStyle = 'rgba(255,255,255,.5)'; for (const xx of [-30, -6, 18]) g.fillRect(xx, -12, 6, 24); for (let i = 0; i < 4; i++) g.fillRect(20 + i * 5, 62, 3, 10); }
  else if (k === 'hat') { ellipse(g, 0, 0, 52, 12, shade(col, -.2)); rrect(g, -32, -64, 64, 66, 6, lg(g, -32, 0, 32, 0, [shade(col, -.3), shade(col, .25), shade(col, -.3)])); rrect(g, -32, -16, 64, 12, 2, '#d83a2a'); ellipse(g, 0, -64, 32, 8, shade(col, .1)); }
  g.restore();
}

export class Snowman extends Game {
  static meta = {
    id: 'snowman', title: 'Kardan Adam', tagline: 'Parçaları sırayla topla, kocaman bir kardan adam yap!', category: 'Eğitim',
    color: '#8ac8f0', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Parlayan yığına bas', say: 'Kardan adam yapıyoruz! Sıradaki parçanın yığınına bas.' },
      { text: 'Parça kardan adama uçar', say: 'Önce kar topları, sonra gözler, havuç burun, kollar, atkı ve şapka!' },
    ],
  };
  setup() {
    this.goalMen = { toddler: 2, child: 3, adult: 3 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.men = 0; this.q = []; this.ending = false; this.talkT = -9; this.fly = []; this.flakes = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 1 + Math.random() * 3, v: 30 + Math.random() * 50, ph: Math.random() * 6 }));
    // yığınlar: sol ve sağ kenarda
    const piles = ['body', 'mid', 'head', 'eyes', 'nose', 'arms', 'scarf', 'hat'];
    const pos = [[150, 260], [150, 450], [150, 630], [380, 150], [900, 150], [1130, 260], [1130, 450], [1130, 630]];
    this.piles = piles.map((k, i) => ({ k, x: pos[i][0], y: pos[i][1] }));
    if (this.profile === 'adult') { this.piles = this.piles.filter(p => p.k !== 'scarf' && p.k !== 'hat'); this.piles.push({ k: 'scarf', alt: 0, x: 1130, y: 340 }, { k: 'scarf', alt: 1, x: 1130, y: 500 }, { k: 'scarf', alt: 2, x: 980, y: 450 }, { k: 'hat', alt: 0, x: 1130, y: 660 }, { k: 'hat', alt: 1, x: 960, y: 640 }); this.piles = this.piles.filter(p => !(p.k === 'arms')); this.piles.push({ k: 'arms', x: 980, y: 260 }); }
    this.newMan(true);
  }
  get progress() { return (this.men + this.si / STEPS.length * .9) / this.goalMen; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.piles; }
  endSub() { return `${this.men} kardan adam yapıldı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newMan(first) {
    this.si = 0; this.done = new Set(); this.wave = -1;
    this.scarf = Math.floor(this.random() * SC.length); this.hat = Math.floor(this.random() * HC.length);
    if (this.profile !== 'adult') { this.scarf = this.men % SC.length; this.hat = 0; }
    const sayIt = () => audio.say(this.profile === 'adult' ? `Sipariş: ${SC[this.scarf].n} atkı, ${HC[this.hat].n} şapka. ${STEPS[0].say}` : (first ? 'Kardan adam yapalım! ' : 'Yeni kardan adam! ') + STEPS[0].say, true);
    if (first) this.later(.4, sayIt); else sayIt();
  }
  want() { return STEPS[this.si]; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.flakes) { f.y += f.v * dt * (this.wave >= 0 ? 2 : 1); f.x += Math.sin(this.time + f.ph) * 15 * dt; if (f.y > H + 10) { f.y = -10; f.x = Math.random() * W; } }
    for (const f of this.fly) f.t += dt * 2;
    for (const f of this.fly.filter(f => f.t >= 1)) { this.done.add(f.k); audio.sfx.soft(); }
    this.fly = this.fly.filter(f => f.t < 1);
    if (this.wave >= 0) this.wave += dt;
    if (this.duration && this.time >= this.duration) this.finish(this.men >= 2, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.wave >= 0 || this.si >= STEPS.length) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, p = this.piles.find(p => Math.hypot(ev.x - p.x, ev.y - p.y) < 85 * tol);
    if (!p) return true;
    const w = this.want();
    const ok = p.k === w.k && (p.alt === undefined || (w.k === 'scarf' ? p.alt === this.scarf : w.k === 'hat' ? p.alt === this.hat : true));
    if (!ok) {
      p.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(p.k === w.k ? `Renk farklı! ${w.k === 'scarf' ? SC[this.scarf].n + ' atkı' : HC[this.hat].n + ' şapka'} istiyoruz.` : `Sırada ${w.short.toLocaleLowerCase('tr-TR')} var. ${w.say}`, true); }
      return true;
    }
    this.fly.push({ k: w.k, x0: p.x, y0: p.y, t: 0 }); this.si++; this.hits++; this.combo++; this.score += 10;
    audio.sfx.pop(1.2); this.fx.burst(p.x, p.y, { n: 14, colors: ['#ffffff', '#e0f0ff'], speed: 220, life: .6, size: 6, gravity: 300 });
    if (this.si >= STEPS.length) { this.later(.6, () => this.complete()); return true; }
    audio.say(STEPS[this.si].say, true);
    return true;
  }
  complete() {
    this.wave = 0; this.men++; this.score += 50; audio.sfx.cheer();
    this.fx.confetti(SM.x, SM.y - 260, ['#ffffff', '#bfe4ff', SC[this.scarf].c], 60);
    audio.say(['Merhaba! Ben kardan adam! Bana sarılır mısın?', 'Harika bir kardan adam! El sallıyor!', 'Ne yakışıklı bir kardan adam!'][this.men % 3], true);
    if (this.men >= this.goalMen) { this.ending = true; this.later(3.6, () => this.finish(true, 'KAR USTASI!')); return; }
    this.stage = Math.min(3, this.men + 1);
    this.later(4.2, () => { this.showBanner(`ETAP ${this.stage}`, 'Bir kardan adam daha!'); this.newMan(false); });
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#eef4fb', '#dfe9f4', '#f4f8fc']); g.fillRect(0, 0, W, H);
    let sd = 12; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // kar tümsekleri ve mavi gölgeler
    for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, rr = 60 + r() * 140; const d = g.createRadialGradient(x - rr * .3, y - rr * .3, 4, x, y, rr); d.addColorStop(0, 'rgba(255,255,255,.7)'); d.addColorStop(.7, 'rgba(220,232,246,.2)'); d.addColorStop(1, 'rgba(170,190,220,0)'); g.fillStyle = d; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r() < .5 ? '150,170,200' : '255,255,255'},${r() * .35})`; g.fillRect(r() * W, r() * H, 2, 2); }
    // çit ve çam ağaçları üstte
    for (let x = 0; x < W; x += 60) { rrect(g, x + 22, 20, 16, 70, 4, lg(g, x + 22, 0, x + 38, 0, ['#7a5230', '#a8784a', '#6a4424'])); ellipse(g, x + 30, 22, 12, 6, '#ffffff'); }
    rrect(g, 0, 40, W, 10, 3, '#8a6038'); rrect(g, 0, 70, W, 10, 3, '#8a6038'); g.fillStyle = '#ffffff'; g.fillRect(0, 38, W, 4); g.fillRect(0, 68, W, 4);
    for (const [x, y, s] of [[60, 120, 1], [1230, 110, 1.1], [40, 700, .9], [1240, 700, .9]]) { softShadow(g, x + 30, y + 40, 90 * s, 40 * s, .35, 0, 0); for (let k = 0; k < 4; k++) { const rr = (80 - k * 16) * s; g.fillStyle = lg(g, x - rr, 0, x + rr, 0, ['#1a4a2a', '#2a6a3a', '#174024']); g.beginPath(); g.moveTo(x - rr, y + 30 - k * 30 * s); g.lineTo(x, y - 40 * s - k * 30 * s); g.lineTo(x + rr, y + 30 - k * 30 * s); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.moveTo(x - rr * .7, y + 20 - k * 30 * s); g.quadraticCurveTo(x, y + 4 - k * 30 * s, x + rr * .7, y + 20 - k * 30 * s); g.lineTo(x + rr * .5, y + 26 - k * 30 * s); g.quadraticCurveTo(x, y + 14 - k * 30 * s, x - rr * .5, y + 26 - k * 30 * s); g.fill(); } }
    // kardan adamın yeri: ezilmiş kar halkası
    ellipse(g, SM.x, SM.y + 60, 140, 34, 'rgba(160,180,210,.35)');
    return c;
  }
  drawMan(g, t) {
    const d = this.done, wv = this.wave >= 0 ? Math.sin(this.wave * 6) * .3 : 0, x = SM.x, y = SM.y;
    if (d.has('body')) part(g, 'body', x, y, 1, t);
    if (d.has('mid')) part(g, 'mid', x, y - 118, 1, t);
    if (d.has('arms')) { g.save(); g.translate(x, y - 130); g.rotate(wv); g.translate(-x, -(y - 130)); part(g, 'arms', x, y - 130, 1, t); g.restore(); }
    if (d.has('mid')) for (let i = 0; i < 3; i++) circle(g, x, y - 140 + i * 22, 5, '#1a1a1e');
    if (d.has('head')) part(g, 'head', x, y - 208, 1, t);
    if (d.has('eyes')) part(g, 'eyes', x, y - 218, 1, t);
    if (d.has('nose')) part(g, 'nose', x + 2, y - 204, 1, t);
    if (d.has('eyes') && d.has('nose')) { for (let i = 0; i < 5; i++) { const a = .5 + i * .5; circle(g, x + Math.cos(a) * 22 - 0, y - 206 + Math.sin(a) * 14 + 4, 2.6, '#1a1a1e'); } }
    if (d.has('scarf')) part(g, 'scarf', x, y - 168, 1, t, SC[this.scarf].c);
    if (d.has('hat')) part(g, 'hat', x, y - 246, 1, t, HC[this.hat].c);
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const w = this.wave < 0 ? this.want() : null;
    for (const p of this.piles) {
      const sh = p.shake ? Math.sin(t * 50) * 7 * p.shake : 0; if (p.shake) p.shake = Math.max(0, p.shake - .03);
      const hint = w && p.k === w.k && (p.alt === undefined) && this.profile !== 'adult';
      if (hint) glow(g, p.x, p.y, 110, '#fff6a0', .45 + .2 * Math.sin(t * 5));
      softShadow(g, p.x + 6, p.y + 30, 70, 20, .3, 0, 0); ellipse(g, p.x, p.y + 22, 70, 22, rg(g, p.x - 20, p.y + 16, 4, p.x, p.y + 22, 70, ['#ffffff', '#dce8f4']));
      const col = p.k === 'scarf' ? SC[p.alt ?? this.scarf].c : p.k === 'hat' ? HC[p.alt ?? this.hat].c : null;
      const sc = { body: .55, mid: .65, head: .8, eyes: 1.3, nose: 1, arms: .6, scarf: .8, hat: .8 }[p.k];
      if (p.k === 'eyes') { for (let i = 0; i < 5; i++) circle(g, p.x + sh - 24 + i * 12, p.y + 4 + (i % 2) * 8, 8, rg(g, p.x - 26 + i * 12, p.y + 2, 1, p.x - 24 + i * 12, p.y + 4, 8, ['#5a5a60', '#0a0a0c'])); }
      else part(g, p.k, p.x + sh, p.y + (p.k === 'hat' ? 20 : 0), sc, t, col);
      text(g, STEPS.find(s => s.k === p.k).short, p.x, p.y + 62, 18, '#2a4a6a', { stroke: 'rgba(255,255,255,.9)', shadowBlur: 0 });
    }
    this.drawMan(g, t);
    for (const f of this.fly) { const k = f.t, tx = SM.x, ty = SM.y - { body: 0, mid: 118, head: 208, eyes: 218, nose: 204, arms: 130, scarf: 168, hat: 246 }[f.k], x = f.x0 + (tx - f.x0) * k, y = f.y0 + (ty - f.y0) * k - Math.sin(k * Math.PI) * 120;
      part(g, f.k, x, y, .6 + .4 * k, t, f.k === 'scarf' ? SC[this.scarf].c : f.k === 'hat' ? HC[this.hat].c : null); }
    for (const f of this.flakes) circle(g, f.x, f.y, f.s, 'rgba(255,255,255,.9)');
    vignette(g, .15, 460);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 96, w = 400, h = 80, wn = this.wave < 0 ? this.want() : null;
    g.save(); g.shadowColor = 'rgba(40,60,90,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 6; rrect(g, x0, y0, w, h, 28, lg(g, 0, y0, 0, y0 + h, ['#ffffff', '#e8f2fc']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 24, null, '#8ac8f0', 4);
    text(g, wn ? `SIRADA: ${wn.short}` : 'KARDAN ADAM!', 640, y0 + 30, 26, '#1a3a5a', { stroke: null, shadowBlur: 0 });
    for (let i = 0; i < STEPS.length; i++) circle(g, 640 - 3.5 * 30 + i * 30, y0 + 60, 9, i < this.si ? '#5ab8f0' : 'rgba(30,60,90,.15)');
    if (this.profile === 'adult') { rrect(g, 40, 120, 170, 120, 16, 'rgba(255,255,255,.92)', '#8ac8f0', 3); text(g, 'SİPARİŞ', 125, 140, 18, '#1a3a5a', { stroke: null, shadowBlur: 0 }); part(g, 'scarf', 90, 190, .5, t, SC[this.scarf].c); part(g, 'hat', 160, 205, .45, t, HC[this.hat].c); }
  }
  drawIcon(g, x, y, s, t) { const k = s / 160; snowball(g, x, y + 40 * k, 50 * k); snowball(g, x, y - 30 * k, 34 * k); part(g, 'hat', x, y - 62 * k, .5 * k, t, '#22222a'); part(g, 'nose', x, y - 30 * k, .5 * k, t); }
}
register(Snowman);
