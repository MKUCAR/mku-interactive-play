// Gemi Kaptanı — küçük gemi denizde ilerliyor! Önünden kayalar ve parlayan deniz yıldızları geliyor. Alttaki üç
// şamandıradan birine bas: gemi o yola geçer. Yıldızları topla, kayalara çarpma! Minik: yavaş, az kaya, kaya gelince
// güvenli şamandıra parlar. Çocuk: orta hız. Yetişkin: hızlı, çok kaya, üç can.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const LANES = [400, 640, 880], SY = 520, BUOY_Y = 655;

function boat(g, x, y, s, t, tilt) {
  g.save(); g.translate(x, y + Math.sin(t * 3) * 3); g.rotate(tilt + Math.sin(t * 2) * .03); g.scale(s, s);
  ellipse(g, 0, 40, 70, 12, 'rgba(255,255,255,.5)');
  g.fillStyle = lg(g, 0, 0, 0, 40, ['#e83a3a', '#a81a1a']); g.beginPath(); g.moveTo(-70, 0); g.lineTo(70, 0); g.lineTo(50, 38); g.lineTo(-50, 38); g.closePath(); g.fill();
  rrect(g, -70, -6, 140, 10, 4, '#ffffff');
  rrect(g, -34, -46, 58, 42, 8, lg(g, -34, 0, 24, 0, ['#f4f4f8', '#ffffff', '#d8d8e0'])); for (const dx of [-24, -6, 10]) circle(g, dx, -26, 6, '#5ab8ff', '#2a4a6a', 2);
  rrect(g, -10, -74, 16, 30, 4, '#2a4a6a'); rrect(g, -12, -80, 20, 8, 3, '#e83a3a');
  for (let i = 0; i < 3; i++) { const k = ((t * .8 + i * .33) % 1); circle(g, -2 + k * 20, -86 - k * 40, 6 + k * 10, `rgba(220,220,230,${.6 * (1 - k)})`); }
  g.restore();
}
function rock(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  ellipse(g, 0, 18, 64, 14, 'rgba(255,255,255,.55)');
  g.fillStyle = lg(g, -40, -50, 40, 20, ['#a8a8b0', '#6a6a78', '#3a3a48']); g.beginPath(); g.moveTo(-54, 18); g.lineTo(-40, -24); g.lineTo(-10, -48); g.lineTo(22, -38); g.lineTo(50, -6); g.lineTo(56, 18); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(-40, -24); g.lineTo(-10, -48); g.lineTo(-4, -20); g.closePath(); g.fill();
  g.restore();
}
function seastar(g, x, y, s, t) { glow(g, x, y, 46 * s, '#ffe27a', .5); star(g, x, y, 28 * s, rg(g, x - 6, y - 8, 2, x, y, 30 * s, ['#fff6c0', '#ffb020', '#e87a10']), 5, .5, Math.sin(t * 2) * .2 - Math.PI / 2); }

export class Ship extends Game {
  static meta = {
    id: 'ship', title: 'Gemi Kaptanı', tagline: 'Şamandıraya bas, gemiyi yönlendir: yıldızları topla, kayalardan kaç!', category: 'Hareket',
    color: '#2a8ad8', music: 'happy', bpm: 112,
    tutorial: [
      { text: 'Şamandıraya bas', say: 'Kaptan sensin! Alttaki şamandıraya bas, gemi o yola geçsin.' },
      { text: 'Yıldız topla', say: 'Parlayan deniz yıldızlarını topla, gri kayalardan kaç!' },
    ],
  };
  setup() {
    this.goal = { toddler: 12, child: 18, adult: 25 }[this.profile]; this.lives = this.profile === 'adult' ? 3 : 99;
    this.progressVisible = false; this.q = []; this.ending = false; this.talkT = -9; this.lane = 1; this.sx = LANES[1]; this.objs = []; this.spawnT = 1.5; this.hitT = -9; this.scroll = 0;
    this.later(.4, () => audio.say('Kaptan hazır! Yıldızları toplayalım.', true));
  }
  get progress() { return this.hits / this.goal; }
  get speed() { const lvl = this.stage || 1; return { toddler: 130, child: 180, adult: 240 }[this.profile] * (1 + (lvl - 1) * .12); }
  get pads() {
    const near = this.objs.filter(o => !o.done && o.y < SY && o.y > SY - 380).sort((a, b) => b.y - a.y)[0];
    const order = [0, 1, 2].map(l => ({ l, sc: near ? (near.lane === l ? (near.kind === 'star' ? 2 : -2) : 0) : (l === this.lane ? 1 : 0) })).sort((a, b) => b.sc - a.sc);
    return order.map(o => ({ x: LANES[o.l], y: BUOY_Y, l: o.l }));
  }
  endSub() { return `${this.hits} yıldız toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  spawn() {
    const rockP = { toddler: .3, child: .45, adult: .55 }[this.profile], l = Math.floor(this.random() * 3);
    if (this.random() < rockP) { this.objs.push({ kind: 'rock', lane: l, y: -60, s: .9 + this.random() * .3 }); if (this.profile !== 'toddler' && this.random() < .3) this.objs.push({ kind: 'rock', lane: (l + 1 + Math.floor(this.random() * 2)) % 3, y: -60, s: .9 }); }
    else this.objs.push({ kind: 'star', lane: l, y: -60 });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.status !== 'running' || this.ending) return;
    this.scroll += this.speed * dt; this.sx += (LANES[this.lane] - this.sx) * Math.min(1, dt * 7);
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawn(); this.spawnT = { toddler: 2.2, child: 1.6, adult: 1.15 }[this.profile] / (1 + ((this.stage || 1) - 1) * .1); }
    for (const o of this.objs) {
      o.y += this.speed * dt;
      if (!o.done && Math.abs(o.y - SY) < 40 && Math.abs(LANES[o.lane] - this.sx) < 70) {
        o.done = true;
        if (o.kind === 'star') { this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo); audio.sfx.coin(1 + Math.min(.5, this.combo * .04)); this.fx.burst(this.sx, SY - 30, { n: 16, colors: ['#ffe27a', '#ffffff', '#ffb020'], speed: 200, life: .6, size: 6 }); if (this.combo % 4 === 0 && this.time - this.talkT > 3) { this.talkT = this.time; audio.say(['Süper kaptan!', 'Yıldızlar senin!', 'Harika yönetiyorsun!'][this.combo % 3], true); }
          if (this.hits >= this.goal) { this.ending = true; audio.sfx.cheer(); audio.say('Bütün yıldızları topladın! Usta kaptan!', true); this.later(3, () => this.finish(true, 'USTA KAPTAN!')); }
          const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage && !this.ending) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Gemi hızlanıyor!'); } }
        else { this.hitT = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); this.fx.burst(this.sx, SY - 10, { n: 20, colors: ['#ffffff', '#bfe8ff'], speed: 220, life: .6, size: 6 }); if (this.profile === 'adult') { this.lives--; if (this.lives <= 0) { this.ending = true; audio.say('Gemi kayalara çarptı. Bir dahaki sefere!', true); this.later(2.6, () => this.finish(this.hits >= this.goal * .5, 'OYUN BİTTİ')); } }
          if (!this.ending && this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Pat! Kayaya dikkat!', true); } }
      }
    }
    this.objs = this.objs.filter(o => o.y < H + 80 && !(o.done && o.kind === 'star'));
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1; let best = -1, bd = 1e9; LANES.forEach((x, l) => { const d = Math.hypot(ev.x - x, ev.y - BUOY_Y); if (d < bd) { bd = d; best = l; } });
    if (bd > 100 * tol) return true;
    if (best !== this.lane) { this.lane = best; audio.sfx.whoosh(); } else audio.sfx.pop(1.2);
    this.tap = { l: best, t: this.time };
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#1a6ab8', '#2a9ae0', '#4ac0f0']); g.fillRect(0, 0, W, H);
    for (const [x0, d] of [[0, 1], [W, -1]]) { g.fillStyle = lg(g, x0, 0, x0 + d * 240, 0, ['#e8d098', '#d8b878', 'rgba(216,184,120,0)']); g.beginPath(); g.moveTo(x0, 0); for (let y = 0; y <= H; y += 40) g.lineTo(x0 + d * (170 + Math.sin(y * .02) * 30), y); g.lineTo(x0, H); g.fill(); }
    for (const [x, y] of [[90, 120], [1190, 300], [70, 520], [1210, 640]]) { g.fillStyle = '#3a8a3a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 1.26) * 26, y - 40 + Math.sin(i * 1.26) * 10, 34, 10, i * 1.26, 0, TAU); g.fill(); } rrect(g, x - 5, y - 40, 10, 50, 4, '#8a6a3a'); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // akan dalgalar
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; for (let i = 0; i < 18; i++) { const x = 260 + (i * 137) % 760, y = ((i * 97 + this.scroll) % (H + 40)) - 20; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 15, y - 6, x + 30, y); g.stroke(); }
    for (const x of LANES) { g.strokeStyle = 'rgba(255,255,255,.1)'; g.setLineDash([20, 30]); g.lineDashOffset = -this.scroll; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 120, 0); g.lineTo(x - 120, H); g.stroke(); } g.setLineDash([]);
    for (const o of this.objs) { if (o.done && o.kind === 'star') continue; o.kind === 'rock' ? rock(g, LANES[o.lane], o.y, o.s) : seastar(g, LANES[o.lane], o.y, 1, t); }
    // köpük izi ve gemi
    for (let i = 1; i < 6; i++) circle(g, this.sx + Math.sin(t * 4 + i) * 6, SY + 40 + i * 16, 10 - i, `rgba(255,255,255,${.5 - i * .08})`);
    const hit = this.time - this.hitT < .5; boat(g, this.sx + (hit ? Math.sin(t * 60) * 6 : 0), SY, 1, t, (LANES[this.lane] - this.sx) * .002);
    // şamandıralar
    const pads = this.pads, safe = pads[0];
    LANES.forEach((x, l) => {
      const sel = l === this.lane, tap = this.tap && this.tap.l === l && this.time - this.tap.t < .3, hint = this.profile === 'toddler' && safe && safe.l === l && l !== this.lane && this.objs.some(o => !o.done && o.kind === 'rock' && o.lane === this.lane && o.y > SY - 300 && o.y < SY);
      if (hint) glow(g, x, BUOY_Y, 110, '#ffffff', .5 + .25 * Math.sin(t * 8));
      ellipse(g, x, BUOY_Y + 28, 56, 12, 'rgba(0,30,60,.3)');
      g.save(); g.translate(x, BUOY_Y + Math.sin(t * 3 + l) * 4 + (tap ? 6 : 0));
      g.fillStyle = lg(g, -46, 0, 46, 0, ['#c81a1a', '#ff5a4a', '#c81a1a']); g.beginPath(); g.moveTo(-46, 20); g.quadraticCurveTo(0, 40, 46, 20); g.lineTo(30, -40); g.lineTo(-30, -40); g.closePath(); g.fill();
      rrect(g, -38, -12, 76, 16, 4, '#ffffff'); circle(g, 0, -52, 14, sel ? '#ffe27a' : '#fff6d8', '#8a6a1a', 2); if (sel) glow(g, 0, -52, 36, '#ffe27a', .7);
      g.restore();
    });
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 52, 26, 'rgba(255,255,255,.94)', '#2a8ad8', 4); text(g, `YILDIZ: ${this.hits} / ${this.goal}${this.profile === 'adult' ? `  ·  CAN ${'♥'.repeat(Math.max(0, this.lives))}` : ''}`, 640, 46, 21, '#0a3a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { boat(g, x, y + s * .08, s / 200, t, 0); seastar(g, x + s * .3, y - s * .25, s / 300, t); }
}
register(Ship);
