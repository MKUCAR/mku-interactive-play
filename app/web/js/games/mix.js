// Renk Karıştırma — ressamın tuvalindeki resim boyanmayı bekliyor. İstenen rengi elde etmek için iki boya kovasına bas:
// kırmızı + sarı = turuncu, mavi + sarı = yeşil, kırmızı + mavi = mor... Minik: karıştırma yok, söylenen renkteki kovaya bas.
// Çocuk: üç ana renk, turuncu/yeşil/mor. Yetişkin: beyaz da var (pembe, açık mavi, gri yok), süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const P = { red: { c: '#e8303a', n: 'kırmızı' }, yellow: { c: '#ffd21a', n: 'sarı' }, blue: { c: '#2a6aff', n: 'mavi' }, white: { c: '#f8f8f8', n: 'beyaz' } };
const MIX = [
  { a: 'red', b: 'yellow', c: '#ff8a1a', n: 'turuncu', pic: 'orange' },
  { a: 'blue', b: 'yellow', c: '#3ab83a', n: 'yeşil', pic: 'leaf' },
  { a: 'red', b: 'blue', c: '#8a3ac8', n: 'mor', pic: 'grape' },
  { a: 'red', b: 'white', c: '#ff9ac0', n: 'pembe', pic: 'pig', hard: 1 },
  { a: 'blue', b: 'white', c: '#8ac8ff', n: 'açık mavi', pic: 'cloud', hard: 1 },
];
const SIMPLE = [{ k: 'red', pic: 'apple' }, { k: 'yellow', pic: 'sun' }, { k: 'blue', pic: 'drop' }];
const BOWL = { x: 640, y: 330 };

function pic(g, k, x, y, s, col, t) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 5; g.strokeStyle = '#3a3a4a'; g.lineJoin = 'round';
  const F = col || '#ffffff';
  if (k === 'orange') { g.fillStyle = F; g.beginPath(); g.arc(0, 6, 54, 0, TAU); g.fill(); g.stroke(); g.fillStyle = col ? '#3a9a3a' : '#ffffff'; g.beginPath(); g.ellipse(14, -52, 20, 9, -.4, 0, TAU); g.fill(); g.stroke(); }
  else if (k === 'leaf') { g.fillStyle = F; g.beginPath(); g.moveTo(0, 60); g.quadraticCurveTo(-64, 0, 0, -64); g.quadraticCurveTo(64, 0, 0, 60); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, 60); g.lineTo(0, -50); g.stroke(); }
  else if (k === 'grape') { g.fillStyle = F; for (const [dx, dy] of [[-30, -30], [0, -30], [30, -30], [-15, -2], [15, -2], [0, 26]]) { g.beginPath(); g.arc(dx, dy, 18, 0, TAU); g.fill(); g.stroke(); } g.beginPath(); g.moveTo(0, -48); g.lineTo(6, -66); g.stroke(); }
  else if (k === 'pig') { g.fillStyle = F; g.beginPath(); g.arc(0, 0, 54, 0, TAU); g.fill(); g.stroke(); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 30, -40); g.lineTo(d * 44, -66); g.lineTo(d * 50, -32); g.fill(); g.stroke(); } g.beginPath(); g.ellipse(0, 14, 20, 14, 0, 0, TAU); g.stroke(); circle(g, -7, 14, 4, '#3a3a4a'); circle(g, 7, 14, 4, '#3a3a4a'); circle(g, -18, -12, 5, '#3a3a4a'); circle(g, 18, -12, 5, '#3a3a4a'); }
  else if (k === 'cloud') { g.fillStyle = F; g.beginPath(); g.arc(-30, 10, 30, Math.PI * .5, Math.PI * 1.5); g.arc(0, -16, 36, Math.PI, 0); g.arc(34, 8, 30, Math.PI * 1.5, Math.PI * .5); g.closePath(); g.fill(); g.stroke(); }
  else if (k === 'apple') { g.fillStyle = F; g.beginPath(); g.moveTo(0, -36); g.bezierCurveTo(50, -64, 72, 10, 30, 54); g.quadraticCurveTo(0, 66, -30, 54); g.bezierCurveTo(-72, 10, -50, -64, 0, -36); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, -36); g.lineTo(6, -62); g.stroke(); }
  else if (k === 'sun') { g.fillStyle = F; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 46, Math.sin(a) * 46); g.lineTo(Math.cos(a + .2) * 66, Math.sin(a + .2) * 66); g.lineTo(Math.cos(a - .2) * 66, Math.sin(a - .2) * 66); g.closePath(); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.fill(); g.stroke(); }
  else if (k === 'drop') { g.fillStyle = F; g.beginPath(); g.moveTo(0, -64); g.quadraticCurveTo(50, 10, 40, 30); g.arc(0, 26, 42, .1, Math.PI - .1); g.quadraticCurveTo(-50, 10, 0, -64); g.fill(); g.stroke(); }
  g.restore();
}
function pot(g, x, y, col, s, t, sel) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (sel) glow(g, 0, -10, 110, col, .7);
  g.fillStyle = lg(g, -56, 0, 56, 0, ['#8a949e', '#d8e0e8', '#9aa4ae', '#6a747e']); g.beginPath(); g.moveTo(-56, -40); g.lineTo(56, -40); g.lineTo(46, 50); g.quadraticCurveTo(0, 62, -46, 50); g.closePath(); g.fill();
  ellipse(g, 0, -40, 56, 16, '#5a646e'); ellipse(g, 0, -38, 50, 12, rg(g, -14, -42, 2, 0, -38, 52, [shade(col, .4), col, shade(col, -.25)]));
  g.fillStyle = col; g.beginPath(); g.moveTo(-40, -36); g.quadraticCurveTo(-44, 0, -36, 10); g.quadraticCurveTo(-28, 0, -26, -36); g.fill();
  rrect(g, -36, -6, 72, 30, 8, col === '#f8f8f8' ? '#e0e4e8' : shade(col, -.05)); g.strokeStyle = '#4a545e'; g.lineWidth = 4; g.beginPath(); g.arc(0, -40, 62, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  g.restore();
}

export class Mix extends Game {
  static meta = {
    id: 'mix', title: 'Renk Karıştırma', tagline: 'İki boyayı karıştır, yeni renk yap! Resmi boya.', category: 'Eğitim',
    color: '#ff8a1a', music: 'calm', bpm: 96,
    tutorial: [
      { text: 'Hangi renk?', say: 'Resmi boyamak için bir renk lazım. Tuvale bak!' },
      { text: 'İki kovaya bas', say: 'İki boya kovasına bas, kâsede karışsın. Kırmızı ile sarı turuncu yapar!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile];
    this.duration = this.profile === 'adult' ? 140 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.sel = []; this.cur = null; this.last = null; this.done = -1; this.drops = []; this.bowl = null;
    const keys = this.profile === 'adult' ? ['red', 'yellow', 'blue', 'white'] : ['red', 'yellow', 'blue'], gap = 1040 / keys.length;
    this.pots = keys.map((k, i) => ({ k, x: 120 + gap * (i + .5), y: 610 }));
    this.later(.4, () => this.next(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get need() { if (!this.cur) return []; return this.cur.k ? [this.cur.k] : [this.cur.a, this.cur.b].filter(k => !this.sel.includes(k)); }
  get buckets() { if (!this.cur || this.done >= 0) return []; const nd = this.need; return this.pots.slice().sort((a, b) => nd.includes(b.k) - nd.includes(a.k)); }
  endSub() { return `${this.hits} resim boyandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    this.sel = []; this.done = -1; this.bowl = null; this.born = this.time; this.ask = this.time;
    if (this.profile === 'toddler') { const pool = SIMPLE.filter(s => s !== this.last); this.cur = pool[Math.floor(this.random() * pool.length)]; this.cur.c = P[this.cur.k].c; this.cur.n = P[this.cur.k].n; }
    else { const pool = MIX.filter(m => m !== this.last && (this.profile === 'adult' || !m.hard)); this.cur = pool[Math.floor(this.random() * pool.length)]; }
    this.last = this.cur;
    audio.say(this.cur.k ? `${first ? 'Hadi boyayalım! ' : ''}${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} boyaya bas!` : `${first ? 'Hadi boyayalım! ' : ''}${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} renk lazım. Hangi iki boyayı karıştıralım?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const d of this.drops) d.t += dt * 2.2; this.drops = this.drops.filter(d => d.t < 1);
    if (this.cur && this.done < 0 && !this.ending && this.time - this.ask > 10) { this.ask = this.time; audio.say(this.cur.k ? `${this.cur.n} boya nerede?` : this.sel.length ? `${P[this.sel[0]].n[0].toLocaleUpperCase('tr-TR') + P[this.sel[0]].n.slice(1)} ile hangisi ${this.cur.n} yapar?` : `${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} için iki boya seç!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.done >= 0 || this.time - this.born < .5) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, p = this.pots.find(p => Math.abs(ev.x - p.x) < 90 * tol && Math.abs(ev.y - p.y) < 100 * tol);
    if (!p || this.sel.includes(p.k)) return true;
    if (!this.need.includes(p.k)) {
      p.shake = this.time; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.cur.k ? `O ${P[p.k].n}. ${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} boyayı bul!` : `${P[p.k].n[0].toLocaleUpperCase('tr-TR') + P[p.k].n.slice(1)} ile ${this.cur.n} olmaz. Başka boya dene!`, true); }
      return true;
    }
    this.sel.push(p.k); this.drops.push({ x: p.x, y: p.y - 50, c: P[p.k].c, t: 0 }); audio.sfx.drip(); this.score += 5;
    if (this.cur.k || this.sel.length === 2) {
      this.done = this.time; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2);
      this.later(.5, () => { audio.sfx.good(); this.bowl = this.cur.c; });
      this.later(1.1, () => { audio.sfx.splash(); this.fx.confetti(640, 170, [this.cur.c, '#ffffff'], 40); audio.say(this.cur.k ? ['Çok güzel boyadın!', 'Harika renk!'][this.hits % 2] : `${P[this.cur.a].n[0].toLocaleUpperCase('tr-TR') + P[this.cur.a].n.slice(1)} ile ${P[this.cur.b].n} ${this.cur.n} yaptı!`, true); });
      if (this.hits >= this.goal) { this.ending = true; this.later(3.2, () => { audio.sfx.cheer(); audio.say('Bütün resimleri boyadın! Sen bir ressamsın!', true); }); this.later(5.8, () => this.finish(true, 'KÜÇÜK RESSAM!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.4, () => this.showBanner(`ETAP ${st}`, 'Yeni renkler!')); }
      this.later(3.2, () => this.next(false));
    } else { this.bowl = P[p.k].c; if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(`${P[p.k].n[0].toLocaleUpperCase('tr-TR') + P[p.k].n.slice(1)}! Şimdi ikinci boyayı seç.`, true); } }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff6ea', '#f4e4cc']); g.fillRect(0, 0, W, H);
    let sd = 17; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) { g.globalAlpha = .12; circle(g, r() * W, r() * H, 10 + r() * 30, ['#e8303a', '#ffd21a', '#2a6aff', '#3ab83a', '#8a3ac8'][i % 5]); } g.globalAlpha = 1;
    g.fillStyle = lg(g, 0, 520, 0, H, ['#c89a6a', '#9a6a3a']); g.fillRect(0, 530, W, 190); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 530, W, 8);
    // şövale
    g.strokeStyle = '#8a5a2a'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(950, 520); g.lineTo(1030, 70); g.lineTo(1110, 520); g.moveTo(1030, 70); g.lineTo(1030, 520); g.stroke();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // tuval
    softShadow(g, 1030, 380, 150, 16, .3, 0, 0); rrect(g, 900, 100, 260, 260, 6, '#ffffff', '#c8a070', 8);
    if (this.cur) { const painted = this.done >= 0 && this.time - this.done > 1; const kk = painted ? clamp((this.time - this.done - 1) / .5, 0, 1) : 0; pic(g, this.cur.pic, 1030, 230, 1.4, null, t); if (kk > 0) { g.save(); g.beginPath(); g.rect(900, 360 - 260 * kk, 260, 260 * kk); g.clip(); pic(g, this.cur.pic, 1030, 230, 1.4, this.cur.c, t); g.restore(); }
      // hedef renk kartı
      rrect(g, 60, 90, 300, 150, 20, 'rgba(255,255,255,.95)', this.cur.c, 5); text(g, 'LAZIM OLAN RENK', 210, 116, 18, '#6a4a2a', { stroke: null, shadowBlur: 0 }); circle(g, 120, 180, 40, this.cur.c, '#3a3a4a', 3); text(g, this.cur.n.toLocaleUpperCase('tr-TR'), 250, 182, 26, shade(this.cur.c, -.35), { stroke: null, shadowBlur: 0 });
      if (!this.cur.k && this.profile === 'child' && this.time - this.born > 6 && this.done < 0) { for (const [i, k] of [this.cur.a, this.cur.b].entries()) circle(g, 90 + i * 40, 262, 14, P[k].c, '#3a3a4a', 2); text(g, '+', 110, 262, 20, '#3a3a4a', { stroke: null, shadowBlur: 0 }); }
    }
    // karıştırma kâsesi
    softShadow(g, BOWL.x, BOWL.y + 70, 140, 16, .35, 0, 0);
    g.fillStyle = lg(g, BOWL.x - 140, 0, BOWL.x + 140, 0, ['#d8dce4', '#ffffff', '#c8ccd4']); g.beginPath(); g.ellipse(BOWL.x, BOWL.y, 140, 34, 0, 0, Math.PI); g.lineTo(BOWL.x - 140, BOWL.y); g.bezierCurveTo(BOWL.x - 140, BOWL.y + 100, BOWL.x + 140, BOWL.y + 100, BOWL.x + 140, BOWL.y); g.fill();
    ellipse(g, BOWL.x, BOWL.y, 140, 34, '#b8bcc4'); if (this.bowl) { ellipse(g, BOWL.x, BOWL.y + 2, 126, 28, this.bowl); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 4; g.beginPath(); g.arc(BOWL.x, BOWL.y + 2, 60, t * 4, t * 4 + 2); g.stroke(); }
    for (const d of this.drops) { const x = d.x + (BOWL.x - d.x) * d.t, y = d.y + (BOWL.y - d.y) * d.t - Math.sin(d.t * Math.PI) * 140; circle(g, x, y, 18, d.c, '#3a3a4a', 2); }
    for (const p of this.pots) {
      const sh = p.shake && this.time - p.shake < .4 ? Math.sin(t * 60) * 6 : 0, hint = this.profile === 'toddler' && this.cur && this.need.includes(p.k) && this.time - this.born > 5;
      softShadow(g, p.x, p.y + 56, 64, 10, .35, 0, 0); pot(g, p.x + sh, p.y, P[p.k].c, 1, t, this.sel.includes(p.k) || hint);
      rrect(g, p.x - 70, p.y + 62, 140, 32, 16, 'rgba(255,255,255,.92)'); text(g, P[p.k].n.toLocaleUpperCase('tr-TR'), p.x, p.y + 78, 18, P[p.k].c === '#f8f8f8' ? '#6a6a7a' : shade(P[p.k].c, -.3), { stroke: null, shadowBlur: 0 });
    }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 470, 20, 340, 52, 26, 'rgba(255,255,255,.94)', '#ff8a1a', 4); text(g, `RESİM ${Math.min(this.hits + 1, this.goal)} / ${this.goal}`, 640, 46, 21, '#6a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { pot(g, x - s * .2, y + s * .12, '#e8303a', s / 360, t); pot(g, x + s * .2, y + s * .12, '#ffd21a', s / 360, t); circle(g, x, y - s * .22, s * .14, '#ff8a1a', '#ffffff', 3); }
}
register(Mix);
