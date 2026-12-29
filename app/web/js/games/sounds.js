// Hayvan Sesleri — ses bir hayvan sesi taklit eder: "Hav hav! Bu kimin sesi?" Sahnedeki hayvanlardan
// sesin sahibine bas: hayvan zıplar, adını söyler. Minik: 3 hayvan, 4 saniye sonra doğrusu parlar.
// Çocuk: 4 hayvan. Yetişkin: 6 hayvan, yanlış seçim puan düşürür, süre var. Hoparlöre basınca ses tekrarlanır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const POS = { 3: [[260, 500], [640, 560], [1020, 500]], 4: [[200, 470], [500, 590], [780, 590], [1080, 470]], 6: [[170, 400], [420, 560], [640, 420], [860, 560], [1110, 400], [640, 640]] };

function speaker(g, x, y, s, t, on) {
  g.save(); g.translate(x, y); g.scale(s, s);
  rrect(g, -30, -22, 24, 44, 6, lg(g, -30, 0, -6, 0, ['#4a4e58', '#8a92a0']));
  g.fillStyle = lg(g, -6, 0, 30, 0, ['#8a92a0', '#c8ccd4']); g.beginPath(); g.moveTo(-6, -22); g.lineTo(30, -46); g.lineTo(30, 46); g.lineTo(-6, 22); g.closePath(); g.fill();
  if (on) { g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round'; for (let i = 1; i <= 3; i++) { g.globalAlpha = .4 + .6 * Math.max(0, Math.sin(t * 8 - i)); g.beginPath(); g.arc(30, 0, 16 + i * 16, -.7, .7); g.stroke(); } g.globalAlpha = 1; }
  g.restore();
}

export class Sounds extends Game {
  static meta = {
    id: 'sounds', title: 'Hayvan Sesleri', tagline: 'Hav hav, miyav, vak vak! Sesin sahibini bul.', category: 'Eğitim',
    color: '#5ac85a', music: '', bpm: 96,
    tutorial: [
      { text: 'Sesi dinle', say: 'Dikkatle dinle. Bir hayvan sesi duyacaksın!' },
      { text: 'Sesin sahibine bas', say: 'Bu ses hangi hayvanın? Onun üstüne bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.na = { toddler: 3, child: 4, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cur = null; this.prev = null; this.zoo = []; this.jump = {}; this.notes = [];
    this.later(.5, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get critters() { return this.zoo; }
  endSub() { return `${this.hits} ses bilindi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() {
    if (this.ending) return;
    let a; do { a = ANIMALS[Math.floor(this.random() * ANIMALS.length)]; } while (a.id === this.prev);
    this.prev = a.id;
    const others = ANIMALS.filter(x => x.id !== a.id).sort(() => this.random() - .5).slice(0, this.na - 1);
    const list = [a, ...others].sort(() => this.random() - .5);
    this.zoo = list.map((x, i) => ({ id: x.id, a: x, x: POS[this.na][i][0], y: POS[this.na][i][1], born: this.time + i * .07 }));
    this.cur = { a, askT: this.time, born: this.time, got: false };
    this.play();
  }
  play() { this.cur.askT = this.time; this.cur.ring = this.time; audio.sfx.animal?.(this.cur.a.id); audio.say(`${this.cur.a.snd}! Bu kimin sesi?`, true); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const n of this.notes) { n.t += dt; n.y -= 60 * dt; } this.notes = this.notes.filter(n => n.t < 1.6);
    if (this.cur && !this.cur.got && this.time - this.cur.ring < 1.6 && this.random() < dt * 6) this.notes.push({ x: 640 + (this.random() - .5) * 120, y: 240, t: 0, c: ['#ff5a8a', '#5ab8ff', '#ffd02a'][Math.floor(this.random() * 3)] });
    if (this.cur && !this.cur.got && !this.ending && this.time - this.cur.askT > 9) this.play();
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.cur.got) return true;
    if (Math.hypot(ev.x - 640, ev.y - 240) < 80) { this.play(); return true; }
    const tol = ev.source === 'camera' ? 1.25 : 1, z = this.zoo.find(z => Math.hypot(ev.x - z.x, ev.y - z.y) < 110 * tol);
    if (!z) return true;
    if (z.id !== this.cur.a.id) {
      z.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${z.a.nom} ${z.a.snd.toLocaleLowerCase('tr-TR')} der. Bir daha dinle: ${this.cur.a.snd.toLocaleLowerCase('tr-TR')}!`, true); }
      return true;
    }
    this.cur.got = true; this.jump[z.id] = this.time; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.fx.confetti(z.x, z.y - 80, [z.a.c, '#ffffff', '#ffe27a'], 36);
    audio.say(`Evet! ${z.a.nom}! ${z.a.snd}!`, true);
    if (this.hits >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); audio.say('Bütün sesleri bildin! Kulakların çok iyi!', true); }); this.later(5, () => this.finish(true, 'SÜPER KULAK!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.8, () => this.showBanner(`ETAP ${st}`, 'Yeni sesler!')); }
    this.later(2.8, () => this.next());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#2a1a4a', '#5a2a6a', '#8a3a6a']); g.fillRect(0, 0, W, H);
    // tiyatro perdesi
    for (const d of [-1, 1]) { const x0 = d < 0 ? 0 : W - 170; g.fillStyle = lg(g, x0, 0, x0 + 170, 0, d < 0 ? ['#8a0a1a', '#d82a3a', '#8a0a1a'] : ['#8a0a1a', '#d82a3a', '#8a0a1a']); g.fillRect(x0, 0, 170, H); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x0 + 10 + i * 28, 0, 8, H); } }
    g.fillStyle = lg(g, 0, 0, 0, 90, ['#d82a3a', '#8a0a1a']); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 60); for (let x = W; x >= 0; x -= 80) g.quadraticCurveTo(x - 40, 110, x - 80, 60); g.fill();
    for (let x = 40; x < W; x += 80) circle(g, x, 64, 8, '#ffd04a');
    // sahne zemini
    g.fillStyle = lg(g, 0, 330, 0, H, ['#a8743a', '#6a4420']); g.fillRect(150, 330, W - 300, H - 330);
    for (let y = 340; y < H; y += 26) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(150, y, W - 300, 2); }
    // spot ışıkları
    g.globalCompositeOperation = 'lighter';
    for (const x of [380, 640, 900]) { const d = g.createRadialGradient(x, 560, 10, x, 560, 220); d.addColorStop(0, 'rgba(255,240,200,.25)'); d.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = d; g.beginPath(); g.ellipse(x, 560, 220, 80, 0, 0, TAU); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const ring = this.cur && !this.cur.got && this.time - this.cur.ring < 1.6;
    glow(g, 640, 240, 110, '#ffffff', ring ? .4 : .15); circle(g, 640, 240, 70, 'rgba(255,255,255,.12)', '#ffffff88', 3); speaker(g, 630, 240, 1.1, t, ring);
    for (const n of this.notes) { g.save(); g.globalAlpha = 1 - n.t / 1.6; circle(g, n.x, n.y, 9, n.c); g.strokeStyle = n.c; g.lineWidth = 3; g.beginPath(); g.moveTo(n.x + 8, n.y); g.lineTo(n.x + 8, n.y - 28); g.lineTo(n.x + 20, n.y - 22); g.stroke(); g.restore(); }
    for (const z of this.zoo) {
      const k = clamp((this.time - z.born) / .4, 0, 1); if (k <= 0) continue;
      const sh = z.shake ? Math.sin(t * 50) * 8 * z.shake : 0; if (z.shake) z.shake = Math.max(0, z.shake - .03);
      if (this.profile === 'toddler' && this.cur && !this.cur.got && z.id === this.cur.a.id && this.time - this.cur.born > 4) glow(g, z.x, z.y - 20, 140, '#fff6b0', .35 + .2 * Math.sin(t * 5));
      const j = this.jump[z.id], jy = j && this.time - j < 1.2 ? -Math.abs(Math.sin((this.time - j) * 8)) * 40 : 0;
      softShadow(g, z.x, z.y + 50, 80, 18, .4, 0, 0);
      drawAnimal(g, { id: z.id, moving: jy !== 0, dir: z.x < 640 ? 1 : -1 }, z.x + sh, z.y + jy, 1.8 * k, t, jy ? 1 : 0);
      if (this.cur?.got || this.profile !== 'toddler') text(g, z.a.name, z.x, z.y + 92, 20, '#ffffff', { stroke: 'rgba(40,10,30,.8)', shadowBlur: 0 });
    }
    vignette(g, .3, 420);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 470, 96, 340, 50, 25, 'rgba(255,255,255,.94)', '#5ac85a', 4); text(g, this.cur && !this.cur.got ? 'BU KİMİN SESİ?' : `BİLDİN! ${this.hits} / ${this.goal}`, 640, 121, 24, '#2a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { speaker(g, x - s * .25, y - s * .1, s / 160, t, true); drawAnimal(g, { id: 'dog', moving: false }, x + s * .2, y + s * .2, s / 120, t); }
}
register(Sounds);
