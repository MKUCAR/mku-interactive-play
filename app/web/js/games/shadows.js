// Gölge Eşleştir — duvarda bir gölge belirir (lamba arkadan vuruyor). Alttaki hayvanlardan hangisinin gölgesi?
// Doğru hayvana bas: hayvan gölgenin önüne yürür, gölge renklenir. Minik: 3 hayvan, doğru hayvan 5 sn sonra parlar.
// Çocuk: 4 hayvan. Yetişkin: 5 hayvan, gölge biraz dönük/ölçekli, yanlış seçim puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const SH = { x: 640, y: 300 };

export class Shadows extends Game {
  static meta = {
    id: 'shadows', title: 'Gölge Eşleştir', tagline: 'Duvardaki gölge kimin? Doğru hayvanı bul!', category: 'Eğitim',
    color: '#5a4a8a', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Gölgeye bak', say: 'Duvarda kocaman bir gölge var. Bu gölge kimin?' },
      { text: 'Doğru hayvana bas', say: 'Aşağıdaki hayvanlardan gölgenin sahibine bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.na = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cards = []; this.cur = null; this.prev = null; this.ok = -1;
    this.sc = document.createElement('canvas'); this.sc.width = 520; this.sc.height = 380;
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get critters() { return this.cards; }
  endSub() { return `${this.hits} gölge bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() {
    if (this.ending) return;
    let a; do { a = ANIMALS[Math.floor(this.random() * ANIMALS.length)]; } while (a === this.prev); this.prev = a;
    const others = ANIMALS.filter(x => x !== a).sort(() => this.random() - .5).slice(0, this.na - 1);
    const gap = 1080 / this.na;
    this.cards = [a, ...others].sort(() => this.random() - .5).map((x, i) => ({ id: x.id, a: x, x: 100 + gap * (i + .5), y: 600, born: this.time + i * .07 }));
    this.cur = { a, born: this.time, askT: this.time, rot: this.profile === 'adult' ? (this.random() - .5) * .5 : 0, flip: this.profile === 'adult' && this.random() < .5 ? -1 : 1 }; this.ok = -1;
    audio.say(['Bu gölge kimin?', 'Duvarda yeni bir gölge! Kimin acaba?', 'Gölgeye iyi bak. Bu kim?'][this.hits % 3], true);
  }
  shadowImg(t) {
    const c = this.sc, g = c.getContext('2d'), a = this.cur.a;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    g.translate(260, 210); g.rotate(this.cur.rot); g.scale(this.cur.flip, 1);
    drawAnimal(g, { id: a.id, moving: false, dir: 1 }, 0, 0, 3.4, t * .3, 0);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1a1428'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over';
    return c;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.cur && this.ok < 0 && !this.ending && this.time - this.cur.askT > 9) { this.cur.askT = this.time; audio.say('Kulaklarına, kuyruğuna bak. Bu gölge kimin?', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.ok >= 0) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, gap = 1080 / this.na, c = this.cards.find(c => Math.abs(ev.x - c.x) < gap / 2 * tol && Math.abs(ev.y - (c.y - 20)) < 100 * tol);
    if (!c) return true;
    if (c.a !== this.cur.a) {
      c.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${c.a.nom} değil. Gölgenin şekline bak!`, true); }
      return true;
    }
    this.ok = this.time; c.win = true; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.later(.9, () => { audio.sfx.animal?.(c.id); this.fx.confetti(SH.x, SH.y, ['#ffe27a', '#ffffff', c.a.c], 50); audio.say(`Evet! Bu ${c.a.nom.toLocaleLowerCase('tr-TR')} gölgesi! ${c.a.snd}!`, true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(3, () => { audio.sfx.cheer(); audio.say('Bütün gölgeleri buldun! Gölge dedektifisin!', true); }); this.later(5.6, () => this.finish(true, 'GÖLGE DEDEKTİFİ!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.2, () => this.showBanner(`ETAP ${st}`, 'Gölgeler zorlaşıyor!')); }
    this.later(3.3, () => this.next());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 470, ['#e8dcc8', '#d8c8b0']); g.fillRect(0, 0, W, 470);
    g.fillStyle = rg(g, SH.x, SH.y, 20, SH.x, SH.y, 520, ['rgba(255,250,220,.9)', 'rgba(255,240,200,.3)', 'rgba(80,60,40,.25)']); g.fillRect(0, 0, W, 470);
    for (let y = 0; y < 470; y += 4) { g.fillStyle = `rgba(120,90,60,${.02 + (y % 12 === 0 ? .03 : 0)})`; g.fillRect(0, y, W, 2); }
    g.fillStyle = lg(g, 0, 470, 0, H, ['#8a5a32', '#6a4020']); g.fillRect(0, 470, W, H - 470);
    for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(40,20,10,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 480 + i * 20); g.lineTo(W, 478 + i * 20); g.stroke(); }
    rrect(g, 0, 462, W, 14, 0, '#5a3a1a');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (this.cur) {
      const k = clamp((this.time - this.cur.born) / .6, 0, 1), rev = this.ok >= 0 ? clamp((this.time - this.ok) / .8, 0, 1) : 0;
      g.save(); g.globalAlpha = .85 * k * (1 - rev * .6); g.filter = 'blur(2px)'; g.drawImage(this.shadowImg(t), SH.x - 260, SH.y - 210); g.filter = 'none'; g.restore();
      if (rev > 0) { g.save(); g.globalAlpha = rev; g.translate(SH.x, SH.y); g.rotate(this.cur.rot); g.scale(this.cur.flip, 1); drawAnimal(g, { id: this.cur.a.id, moving: false, dir: 1 }, 0, 0, 3.4, t, 1); g.restore(); }
      rrect(g, SH.x - 220, 20, 440, 50, 25, 'rgba(255,255,255,.9)', '#5a4a8a', 4); text(g, rev > 0 ? `${this.cur.a.name}!  ${this.hits} / ${this.goal}` : `BU GÖLGE KİMİN?  ${this.hits} / ${this.goal}`, SH.x, 46, 22, '#2a1a4a', { stroke: null, shadowBlur: 0 });
    }
    // lamba ışığı süzmesi
    g.fillStyle = 'rgba(255,240,180,.06)'; g.beginPath(); g.moveTo(560, 720); g.lineTo(80, 0); g.lineTo(1200, 0); g.lineTo(720, 720); g.fill();
    for (const c of this.cards) {
      const k = clamp((this.time - c.born) / .4, 0, 1); if (k <= 0) continue;
      const sh = c.shake ? Math.sin(t * 50) * 7 * c.shake : 0; if (c.shake) c.shake = Math.max(0, c.shake - .03);
      if (this.profile === 'toddler' && this.ok < 0 && this.cur && c.a === this.cur.a && this.time - this.cur.born > 5) glow(g, c.x, c.y - 20, 110, '#fff6b0', .4 + .2 * Math.sin(t * 5));
      if (c.win) glow(g, c.x, c.y - 20, 120, '#ffe27a', .5);
      softShadow(g, c.x, c.y + 48, 70, 14, .4, 0, 0);
      drawAnimal(g, { id: c.id, moving: false, dir: 1 }, c.x + sh, c.y, 1.55 * k, t, c.win ? 1 : 0);
      text(g, c.a.name, c.x, c.y + 80, 20, '#ffffff', { stroke: 'rgba(40,20,0,.8)', shadowBlur: 0 });
    }
    vignette(g, .25, 420);
  }
  drawIcon(g, x, y, s, t) { g.save(); g.globalAlpha = .85; ellipse(g, x + s * .08, y + s * .02, s * .3, s * .22, '#2a2238'); circle(g, x - s * .1, y - s * .18, s * .12, '#2a2238'); g.restore(); drawAnimal(g, { id: 'cat', moving: false }, x - s * .12, y + s * .12, s / 160, t); }
}
register(Shadows);
