// Zar Yolu — kıvrılan renkli bir oyun yolu. Büyük zara bas, zar yuvarlanır. Zarda kaç nokta çıktıysa o kadar kareye
// tek tek basarak tavşanı ilerlet (her basışta sesli sayılır). Merdivenli karede tavşan ileri tırmanır, yıldızlı karede
// yıldız kazanır. Bitişe varınca havuç ziyafeti! Minik: zar 1–3, yol 12 kare. Çocuk: zar 1–6, yol 20 kare. Yetişkin:
// iki oyuncu (tavşan ve kedi) sırayla oynar, yol 24 kare; aile ya da iki çocuk için.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const NUM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı'];
const SQC = ['#ff7a8a', '#ffc85a', '#7ad87a', '#6ac0ff', '#c88aff'];
const DICE = { x: 1150, y: 600, r: 70 };
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };

function die(g, x, y, n, s, rot) { g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s); rrect(g, -46, -40, 92, 92, 18, 'rgba(0,0,0,.25)'); rrect(g, -46, -46, 92, 92, 18, lg(g, 0, -46, 0, 46, ['#ffffff', '#f0ece4']), '#c8c0b0', 3); for (const [px, py] of PIPS[n] || []) circle(g, px * 24, py * 24, 9, '#e8303a'); g.restore(); }

export class Dice extends Game {
  static meta = {
    id: 'dice', title: 'Zar Yolu', tagline: 'Zarı at, noktaları say, o kadar kare ilerle! Bitişe ilk kim varacak?', category: 'Eğitim',
    color: '#ff7a8a', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Zarı at', say: 'Büyük zara bas, zar yuvarlansın.' },
      { text: 'Say ve ilerle', say: 'Zarda kaç nokta varsa o kadar kareye tek tek bas. Parlayan kare sıradaki kare!' },
    ],
  };
  setup() {
    this.len = { toddler: 12, child: 20, adult: 24 }[this.profile]; this.max = this.profile === 'toddler' ? 3 : 6; this.two = this.profile === 'adult';
    this.progressVisible = false; this.q = []; this.ending = false; this.talkT = -9; this.stars = 0;
    this.sq = []; const cols = 8, cw = 128, ch = 118, x0 = 120, y0 = 140; for (let i = 0; i < this.len; i++) { const r = Math.floor(i / cols), c = r % 2 ? cols - 1 - i % cols : i % cols; this.sq.push({ x: x0 + c * cw, y: y0 + r * ch * 1.15, c: SQC[i % SQC.length], kind: '' }); }
    const ladders = this.profile === 'toddler' ? [4] : this.profile === 'child' ? [3, 11] : [3, 10, 16]; for (const i of ladders) if (i + 3 < this.len - 1) { this.sq[i].kind = 'ladder'; this.sq[i].to = i + 3; }
    for (const i of this.profile === 'toddler' ? [2, 8] : [6, 13, 18]) if (i < this.len - 1 && !this.sq[i].kind) this.sq[i].kind = 'star';
    this.players = [{ id: 'rabbit', pos: 0, x: this.sq[0].x, y: this.sq[0].y, name: 'Tavşan' }].concat(this.two ? [{ id: 'cat', pos: 0, x: this.sq[0].x, y: this.sq[0].y, name: 'Kedi' }] : []);
    this.turn = 0; this.phase = 'wait'; this.roll = 0; this.left = 0; this.rollT = -9; this.shown = 1;
    this.later(.5, () => { this.phase = 'roll'; this.ask = this.time; audio.say(this.two ? 'Tavşan başlıyor! Zara bas.' : 'Zara bas, oyuna başlayalım!', true); });
  }
  get pl_() { return this.players[this.turn]; }
  get progress() { return Math.max(...this.players.map(p => p.pos)) / (this.len - 1); }
  get items() { if (this.phase === 'roll') return [DICE]; if (this.phase === 'hop') { const s = this.sq[this.pl_.pos + 1]; return s ? [s] : []; } return []; }
  endSub() { return this.two ? `${this.winner} kazandı` : `${this.stars} yıldız toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const p of this.players) { const s = this.sq[p.pos]; p.x += (s.x - p.x) * Math.min(1, dt * 10); p.y += (s.y - p.y) * Math.min(1, dt * 10); }
    if (this.phase === 'rolling' && Math.floor(this.time * 14) !== this.lastF) { this.lastF = Math.floor(this.time * 14); this.shown = 1 + Math.floor(this.random() * this.max); }
    if (!this.ending && (this.phase === 'roll' || this.phase === 'hop') && this.time - this.ask > 10) { this.ask = this.time; audio.say(this.phase === 'roll' ? `${this.pl_.name}, zara bas!` : `Parlayan kareye bas. ${NUM[this.left][0].toLocaleUpperCase('tr-TR') + NUM[this.left].slice(1)} adım kaldı.`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    if (this.phase === 'roll' && Math.hypot(ev.x - DICE.x, ev.y - DICE.y) < DICE.r * 1.2 * tol) {
      this.phase = 'rolling'; this.rollT = this.time; audio.sfx.whoosh(); for (let i = 0; i < 6; i++) this.later(i * .12, () => audio.sfx.tick ? audio.sfx.tick() : audio.sfx.pop(1.5));
      this.later(1, () => { this.roll = 1 + Math.floor(this.random() * this.max); this.shown = this.roll; this.left = Math.min(this.roll, this.len - 1 - this.pl_.pos); this.phase = 'hop'; this.ask = this.time; this.count = 0; audio.sfx.hit(); audio.say(`${NUM[this.roll][0].toLocaleUpperCase('tr-TR') + NUM[this.roll].slice(1)}! ${this.left === this.roll ? `${NUM[this.roll]} kare ilerle.` : 'Bitişe kadar ilerle!'}`, true); });
      return true;
    }
    if (this.phase === 'hop') {
      const nx = this.sq[this.pl_.pos + 1]; if (!nx) return true;
      if (Math.hypot(ev.x - nx.x, ev.y - nx.y) < 70 * tol) { this.pl_.pos++; this.count++; this.left--; this.hits++; this.score += 3; audio.sfx.hop ? audio.sfx.hop() : audio.sfx.pop(1 + this.count * .1); audio.say(`${NUM[this.count][0].toLocaleUpperCase('tr-TR') + NUM[this.count].slice(1)}!`, true); if (this.left <= 0) this.landed(); }
      else if (this.sq.some(s => Math.hypot(ev.x - s.x, ev.y - s.y) < 60)) { this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Sırayla, parlayan kareye bas.', true); } }
      return true;
    }
    return true;
  }
  landed() {
    this.phase = 'wait'; const p = this.pl_, s = this.sq[p.pos];
    let delay = .8;
    if (p.pos >= this.len - 1) { this.ending = true; this.winner = p.name; this.score += 40; this.later(.5, () => { audio.sfx.cheer(); this.fx.confetti(s.x, s.y, SQC, 90); audio.say(this.two ? `${p.name} bitişe vardı ve kazandı! Havuç ziyafeti!` : 'Bitişe vardın! Havuç ziyafeti!', true); }); this.later(4.6, () => this.finish(true, this.two ? `${p.name.toLocaleUpperCase('tr-TR')} KAZANDI!` : 'BİTİŞ!')); return; }
    if (s.kind === 'ladder') { delay = 1.8; this.later(.6, () => { p.pos = s.to; audio.sfx.jump(); audio.say('Merdiven! Yukarı tırman!', true); }); }
    else if (s.kind === 'star' && !s.taken) { s.taken = true; this.stars++; this.score += 15; audio.sfx.coin(1.3); this.fx.burst(s.x, s.y, { n: 16, colors: ['#ffe27a', '#ffffff'], speed: 160, life: .6, size: 5 }); this.later(.4, () => audio.say('Yıldız kazandın!', true)); delay = 1.4; }
    this.later(delay, () => { if (this.ending) return; if (this.two) this.turn = 1 - this.turn; this.phase = 'roll'; this.ask = this.time; audio.say(this.two ? `Sıra ${this.pl_.name === 'Kedi' ? 'kedide' : 'tavşanda'}! Zara bas.` : 'Tekrar zara bas!', true); });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#bfe8a8', '#9ad88a']); g.fillRect(0, 0, W, H);
    let sd = 163; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * H; for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 5, y + Math.sin(k * 1.26) * 5, 3.5, ['#ffffff', '#ffd23a', '#ff9ac0'][i % 3]); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    g.strokeStyle = 'rgba(160,110,60,.5)'; g.lineWidth = 34; g.lineJoin = 'round'; g.beginPath(); this.sq.forEach((s, i) => i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y)); g.stroke();
    this.sq.forEach((s, i) => {
      const nxt = this.phase === 'hop' && i === this.pl_.pos + 1; if (nxt) glow(g, s.x, s.y, 80, '#ffffff', .5 + .3 * Math.sin(t * 7));
      rrect(g, s.x - 50, s.y - 44, 100, 88, 16, lg(g, 0, s.y - 44, 0, s.y + 44, [shade(s.c, .3), s.c, shade(s.c, -.15)]), nxt ? '#ffffff' : shade(s.c, -.3), nxt ? 5 : 2);
      text(g, i === 0 ? 'BAŞLA' : i === this.len - 1 ? 'BİTİŞ' : String(i), s.x, s.y + (s.kind ? 24 : 0), i === 0 || i === this.len - 1 ? 18 : 22, '#ffffff');
      if (s.kind === 'ladder') { g.strokeStyle = '#8a5a2a'; g.lineWidth = 4; for (const dx of [-12, 12]) { g.beginPath(); g.moveTo(s.x + dx, s.y + 8); g.lineTo(s.x + dx, s.y - 34); g.stroke(); } for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(s.x - 12, s.y - k * 11); g.lineTo(s.x + 12, s.y - k * 11); g.stroke(); } }
      if (s.kind === 'star' && !s.taken) star(g, s.x, s.y - 12, 18, '#ffe27a');
      if (i === this.len - 1) { for (let k = 0; k < 3; k++) { g.fillStyle = '#ff8a1a'; g.beginPath(); g.moveTo(s.x - 26 + k * 22, s.y - 40); g.lineTo(s.x - 32 + k * 22, s.y - 12); g.lineTo(s.x - 20 + k * 22, s.y - 12); g.fill(); g.fillStyle = '#3ab84a'; g.fillRect(s.x - 30 + k * 22, s.y - 46, 8, 8); } }
    });
    this.players.forEach((p, i) => { const off = this.two ? (i ? 18 : -18) : 0, hop = this.phase === 'hop' && i === this.turn ? Math.abs(Math.sin(t * 6)) * 6 : 0; drawAnimal(g, { id: p.id, moving: false, dir: 1 }, p.x + off, p.y - 18 - hop, .62, t, i === this.turn ? 1 : 0); });
    // zar
    const rolling = this.phase === 'rolling', can = this.phase === 'roll'; if (can) glow(g, DICE.x, DICE.y, DICE.r + 50, '#ffe27a', .5 + .3 * Math.sin(t * 6));
    die(g, DICE.x + (rolling ? Math.sin(t * 40) * 8 : 0), DICE.y - (rolling ? Math.abs(Math.sin(t * 20)) * 30 : 0), this.shown, 1.3, rolling ? t * 9 : 0);
    if (can) text(g, 'ZARA BAS', DICE.x, DICE.y - 100, 22, '#ffffff');
    if (this.phase === 'hop') { rrect(g, DICE.x - 80, DICE.y - 140, 160, 46, 23, 'rgba(255,255,255,.94)', '#ff7a8a', 3); text(g, `KALAN: ${this.left}`, DICE.x, DICE.y - 117, 20, '#6a1a2a', { stroke: null, shadowBlur: 0 }); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 48, 24, 'rgba(255,255,255,.94)', '#ff7a8a', 3); text(g, this.two ? `SIRA: ${this.pl_.name.toLocaleUpperCase('tr-TR')}` : `★ ${this.stars}  ·  KARE ${this.pl_.pos}/${this.len - 1}`, 640, 40, 20, '#6a1a2a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { die(g, x, y, 5, s / 160, .2); }
}
register(Dice);
