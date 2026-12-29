// Koşu Yarışı — iki şeritli bir koşu pisti. Her şeridin altında yanan bir basamak var: basamağa bas, koşucun bir adım
// atar ve basamak başka yere geçer. Bitiş çizgisine ilk varan kazanır. Minik: kurbağayla yarış (yavaş, nazik).
// Çocuk: tavşanla yarış. Yetişkin: iki oyuncu — sol yarı mavi koşucu, sağ yarı kırmızı koşucu (iki kişi, kamera ile).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { drawAnimal } from './animals.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const TRACK = { x0: 150, x1: 1130 }, LANE = [250, 390];
const SLOTS = [[[160, 560], [330, 620], [500, 560]], [[780, 560], [950, 620], [1120, 560]]];

function runner(g, x, y, col, t, run, s) {
  g.save(); g.translate(x, y); g.scale(s, s); const ph = run ? t * 14 : 0, sw = Math.sin(ph) * .7;
  g.strokeStyle = shade(col, -.4); g.lineWidth = 9; g.lineCap = 'round';
  for (const d of [1, -1]) { g.beginPath(); g.moveTo(0, -10); g.lineTo(Math.sin(sw * d) * 22, 22); g.stroke(); }
  rrect(g, -16, -58, 32, 50, 12, col); text(g, '1', 0, -34, 18, '#ffffff', { stroke: null, shadowBlur: 0 });
  g.strokeStyle = '#f0c8a0'; for (const d of [1, -1]) { g.beginPath(); g.moveTo(0, -50); g.lineTo(-Math.sin(sw * d) * 22, -26); g.stroke(); }
  circle(g, 0, -76, 18, '#f0c8a0'); g.fillStyle = '#4a2a1a'; g.beginPath(); g.arc(0, -80, 18, Math.PI, 0); g.fill(); circle(g, 6, -76, 3, '#1a1a1a');
  g.restore();
}

export class Race extends Game {
  static meta = {
    id: 'race', title: 'Koşu Yarışı', tagline: 'Yanan basamaklara bas, koşucun bitişe ilk varsın!', category: 'Hareket',
    color: '#3a9aff', music: 'drive', bpm: 132,
    tutorial: [
      { text: 'Basamağa bas', say: 'Yanan basamağa bas, koşucun bir adım atsın!' },
      { text: 'Bitişe koş', say: 'Basamak her seferinde yer değiştirir. Hızlı ol, bitişe ilk sen var!' },
    ],
  };
  setup() {
    this.goal = { toddler: 10, child: 15, adult: 20 }[this.profile]; this.two = this.profile === 'adult'; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9;
    this.cpuT = { toddler: 75, child: 42, adult: 0 }[this.profile];
    this.p = [{ pos: 0, x: 0, col: '#3a7aff', name: 'Mavi', slot: 1, stepT: -9 }, { pos: 0, x: 0, col: '#e8303a', name: this.two ? 'Kırmızı' : this.profile === 'toddler' ? 'Kurbağa' : 'Tavşan', slot: 1, stepT: -9, cpu: !this.two }];
    this.started = false; this.later(.3, () => { this.started = true; this.t0 = this.time; audio.sfx.whoosh(); audio.say(this.two ? 'Hazır, başla! Mavi sol tarafta, kırmızı sağ tarafta.' : `Hazır, başla! ${this.profile === 'toddler' ? 'Kurbağayla' : 'Tavşanla'} yarışıyorsun!`, true); });
  }
  get progress() { return this.p[0].pos / this.goal; }
  get pads() { if (!this.started || this.ending) return []; const out = [this.pad(0)]; if (this.two) out.push(this.pad(1)); return out; }
  pad(i) { const s = SLOTS[i][this.p[i].slot]; return { x: s[0], y: s[1], i }; }
  endSub() { return this.two ? `${this.winner} kazandı` : `${this.p[0].pos} adım`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const r of this.p) r.x = (r.x ?? 0) + (r.pos - (r.x ?? 0)) * Math.min(1, dt * 8);
    const c = this.p[1];
    if (c.cpu && this.started && !this.ending) { const want = Math.floor((this.time - this.t0) / this.cpuT * this.goal); if (want > c.pos) { c.pos = want; c.stepT = this.time; if (c.pos >= this.goal) this.win(1); } }
    if (this.started && !this.ending && this.time - (this.p[0].stepT > 0 ? this.p[0].stepT : this.t0) > 8 && this.time - this.talkT > 8) { this.talkT = this.time; audio.say('Yanan basamağa bas, koş!', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.started) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    for (let i = 0; i < (this.two ? 2 : 1); i++) {
      const pd = this.pad(i); if (Math.hypot(ev.x - pd.x, ev.y - pd.y) < 80 * tol) {
        const r = this.p[i]; r.pos++; r.stepT = this.time; let ns = r.slot; for (let k = 0; k < 6 && ns === r.slot; k++) ns = Math.floor(this.random() * 3); r.slot = ns;
        if (i === 0) { this.hits++; this.score += 4; } audio.sfx.pop(1 + r.pos * .03);
        if (r.pos === Math.floor(this.goal / 2) && this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.two ? `${r.name} yarıyı geçti!` : 'Yarıyı geçtin, devam!', true); }
        if (r.pos >= this.goal) this.win(i);
        return true;
      }
    }
    return true;
  }
  win(i) {
    this.ending = true; const r = this.p[i]; this.winner = r.name; this.fx.confetti(TRACK.x1, LANE[i], [r.col, '#ffffff', '#ffd23a'], 90); audio.sfx.cheer();
    const youWon = this.two || i === 0; if (youWon) this.score += 40;
    this.later(.4, () => audio.say(this.two ? `${r.name} koşucu kazandı! İkiniz de harika koştunuz!` : i === 0 ? 'Birinci sensin! Şampiyon!' : `${r.name} önce vardı. Çok iyi koştun, bir dahakine sen kazanırsın!`, true));
    this.later(4, () => this.finish(youWon, this.two ? `${r.name.toLocaleUpperCase('tr-TR')} KAZANDI!` : i === 0 ? 'BİRİNCİ!' : 'İKİNCİ!'));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 160, ['#7ac8ff', '#c8e8ff']); g.fillRect(0, 0, W, 160);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 44; i++) circle(g, i * 30 + (r % 2) * 15, 110 + r * 22, 10, `hsl(${(i * 53 + r * 70) % 360},55%,${50 + r * 5}%)`);
    g.fillStyle = '#5ab84a'; g.fillRect(0, 160, W, H - 160);
    rrect(g, 60, 170, 1160, 300, 20, '#c8503a'); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; for (const y of [175, 320, 465]) { g.beginPath(); g.moveTo(60, y); g.lineTo(1220, y); g.stroke(); }
    for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) { g.fillStyle = (i + k) % 2 ? '#ffffff' : '#1a1a1a'; g.fillRect(TRACK.x1 + 20 + k * 14, 175 + i * 24.2, 14, 24.2); }
    for (let x = TRACK.x0; x < TRACK.x1; x += 98) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, 175, 3, 290); }
    rrect(g, 40, 500, 580, 200, 24, 'rgba(58,122,255,.18)', 'rgba(58,122,255,.6)', 3); rrect(g, 660, 500, 580, 200, 24, 'rgba(232,48,58,.14)', 'rgba(232,48,58,.5)', 3);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    this.p.forEach((r, i) => {
      const x = TRACK.x0 + (TRACK.x1 - TRACK.x0) * clamp(r.x / this.goal, 0, 1), y = LANE[i] + 40, run = this.time - r.stepT < .4;
      softShadow(g, x, y + 4, 34, 8, .3, 0, 0);
      if (r.cpu) drawAnimal(g, { id: this.profile === 'toddler' ? 'frog' : 'rabbit', moving: run, dir: 1 }, x, y - 20, .7, t, 1);
      else runner(g, x, y, r.col, t, run, 1.25);
    });
    // basamaklar
    for (let i = 0; i < 2; i++) {
      const active = i === 0 || this.two;
      SLOTS[i].forEach(([x, y], k) => { const on = active && this.started && !this.ending && this.p[i].slot === k, col = this.p[i].col; if (on) glow(g, x, y, 100, col, .55 + .3 * Math.sin(t * 8)); ellipse(g, x, y + 8, 74, 30, 'rgba(0,0,0,.25)'); ellipse(g, x, y, 74, 30, on ? lg(g, 0, y - 30, 0, y + 30, ['#ffffff', col]) : active ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.1)'); g.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.stroke(); if (on) text(g, 'BAS', x, y, 20, '#ffffff'); });
    }
    if (!this.two) { text(g, this.profile === 'toddler' ? 'KURBAĞA KENDİ KOŞUYOR' : 'TAVŞAN KENDİ KOŞUYOR', 950, 600, 20, 'rgba(255,255,255,.85)'); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#3a9aff', 3); text(g, this.two ? `MAVİ ${this.p[0].pos}  ·  KIRMIZI ${this.p[1].pos}  /  ${this.goal}` : `ADIM: ${this.p[0].pos} / ${this.goal}`, 640, 35, 20, '#1a2a5a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { runner(g, x, y + s * .3, '#3a7aff', t, true, s / 180); }
}
register(Race);
