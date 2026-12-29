// Işık Hafızası — dört renkli ışık sırayla yanar ve her biri kendi notasını çalar. Işıklar sönünce aynı sırayla bas!
// Her turda dizi bir uzar. Minik: 3 ışık, dizi 1'den başlar ve yavaş büyür, hata olursa dizi tekrar gösterilir.
// Çocuk: 4 ışık. Yetişkin: 4 ışık, hızlı gösterim, 3 hata hakkı.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const LAMPS = [
  { c: '#ff4a5a', n: 'kırmızı', f: 1.0 }, { c: '#3a9aff', n: 'mavi', f: 1.26 },
  { c: '#3ad86a', n: 'yeşil', f: 1.5 }, { c: '#ffd02a', n: 'sarı', f: 1.68 },
];

export class Lights extends Game {
  static meta = {
    id: 'lights', title: 'Işık Hafızası', tagline: 'Işıkların sırasını aklında tut, aynı sırayla bas!', category: 'Eğitim',
    color: '#5a6aff', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'İzle ve dinle', say: 'Işıklar sırayla yanacak. İyi izle ve dinle!' },
      { text: 'Aynı sırayla bas', say: 'Sıra sende! Aynı ışıklara aynı sırayla bas. Her turda bir ışık eklenir.' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 6, adult: 8 }[this.profile];
    this.n = this.profile === 'toddler' ? 3 : 4;
    this.lives = this.profile === 'adult' ? 3 : 99; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.seq = []; this.inp = 0; this.phase = 'wait'; this.lit = new Array(4).fill(-9); this.best = 0;
    const R = this.n === 3 ? 150 : 135, cx = 640, cy = 400;
    this.lamps = Array.from({ length: this.n }, (_, i) => { const a = this.n === 3 ? -Math.PI / 2 + i * TAU / 3 : -Math.PI * 3 / 4 + i * TAU / 4; return { i, ...LAMPS[i], x: cx + Math.cos(a) * 230, y: cy + Math.sin(a) * 190, r: R }; });
    if (this.n === 4) { const xs = [440, 840], ys = [280, 540]; this.lamps.forEach((l, i) => { l.x = xs[i % 2]; l.y = ys[i >> 1]; l.r = 118; }); }
    else { const pos = [[640, 250], [440, 540], [840, 540]]; this.lamps.forEach((l, i) => { l.x = pos[i][0]; l.y = pos[i][1]; l.r = 125; }); }
    this.later(.4, () => { audio.say('Işıkları izle!', true); this.grow(); });
  }
  get progress() { return this.best / this.goal; }
  get pads() { return this.phase === 'input' ? [this.lamps[this.seq[this.inp]], ...this.lamps.filter(l => l.i !== this.seq[this.inp])] : []; }
  endSub() { return `En uzun dizi: ${this.best}`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  grow() { if (this.ending) return; let k; do { k = Math.floor(this.random() * this.n); } while (this.seq.length && k === this.seq[this.seq.length - 1] && this.random() < .6); this.seq.push(k); this.play(); }
  play() {
    this.phase = 'show'; this.inp = 0;
    const lvl = this.stage || 1, gap = { toddler: .95, child: .75, adult: .55 }[this.profile] / (1 + (lvl - 1) * .1);
    this.seq.forEach((k, j) => this.later(.9 + j * gap, () => this.flash(k)));
    this.later(.9 + this.seq.length * gap + .2, () => { this.phase = 'input'; this.ask = this.time; this.turnT = this.time; if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(this.seq.length === 1 ? 'Sıra sende! Yanan ışığa bas.' : 'Sıra sende!', true); } });
  }
  flash(k) { this.lit[k] = this.time; audio.sfx.pop(LAMPS[k].f); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.phase === 'input' && !this.ending && this.time - this.ask > 10) { this.ask = this.time; audio.say('Hangi ışık yanmıştı? Hadi bas!', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.phase !== 'input') return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, l = this.lamps.find(l => Math.hypot(ev.x - l.x, ev.y - l.y) < l.r * tol);
    if (!l) return true;
    this.flash(l.i);
    if (l.i !== this.seq[this.inp]) {
      this.phase = 'wait'; this.combo = 0; this.misses++; audio.sfx.bonk(); this.wrong = this.time;
      if (this.profile === 'adult') { this.lives--; if (this.lives <= 0) { this.ending = true; audio.say(`Hata hakkın bitti. En uzun dizin ${this.best}!`, true); this.later(2.6, () => this.finish(this.best >= 4, 'OYUN BİTTİ')); return true; } }
      audio.say(['Olmadı! Bir daha izleyelim.', 'Az kaldı! Tekrar gösteriyorum.'][this.misses % 2], true); this.later(1.4, () => this.play());
      return true;
    }
    this.inp++; this.hits++; this.score += 5 + this.seq.length;
    if (this.inp < this.seq.length) return true;
    this.phase = 'wait'; this.combo++; this.best = Math.max(this.best, this.seq.length); this.score += 10 * this.seq.length;
    audio.sfx.good(); this.fx.confetti(640, 400, LAMPS.slice(0, this.n).map(l => l.c), 30);
    if (this.best >= this.goal) { this.ending = true; this.later(1, () => { audio.sfx.cheer(); audio.say(`${this.goal} ışıklık diziyi hatırladın! Süper hafıza!`, true); }); this.later(3.8, () => this.finish(true, 'SÜPER HAFIZA!')); return true; }
    audio.say(['Harika! Bir ışık daha ekliyorum.', 'Doğru sıra! Şimdi daha uzun.', 'Süper hafıza! Devam!'][this.combo % 3], true);
    const st = Math.min(3, 1 + Math.floor(this.best / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.2, () => this.showBanner(`ETAP ${st}`, 'Işıklar hızlanıyor!')); }
    this.later(1.8, () => this.grow());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 400, 40, 640, 400, 800, ['#2a2a5a', '#14143a', '#08081a']); g.fillRect(0, 0, W, H);
    let sd = 91; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) circle(g, r() * W, r() * H, r() * 1.8 + .3, `rgba(200,210,255,${.2 + r() * .5})`);
    circle(g, 640, 410, 330, 'rgba(255,255,255,.03)'); circle(g, 640, 410, 300, '#1a1a3a', 'rgba(150,160,255,.25)', 4);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const l of this.lamps) {
      const k = clamp(1 - (this.time - this.lit[l.i]) / .45, 0, 1), on = k > 0;
      if (on) glow(g, l.x, l.y, l.r * 2, l.c, .8 * k);
      circle(g, l.x, l.y + 8, l.r, 'rgba(0,0,0,.45)');
      circle(g, l.x, l.y, l.r, rg(g, l.x - l.r * .3, l.y - l.r * .35, 4, l.x, l.y, l.r, on ? ['#ffffff', shade(l.c, .4), l.c] : [shade(l.c, -.25), shade(l.c, -.5), shade(l.c, -.7)]));
      circle(g, l.x, l.y, l.r, null, on ? '#ffffff' : shade(l.c, -.2), 5);
      ellipse(g, l.x - l.r * .3, l.y - l.r * .42, l.r * .35, l.r * .16, `rgba(255,255,255,${on ? .7 : .18})`, -.4);
      if (this.profile === 'toddler' && this.phase === 'input' && l.i === this.seq[this.inp] && this.time - this.turnT > 5) circle(g, l.x, l.y, l.r + 12 + 4 * Math.sin(t * 6), null, 'rgba(255,255,255,.6)', 4);
    }
    // ilerleme noktaları
    const n = this.seq.length; for (let j = 0; j < n; j++) { const x = 640 - (n - 1) * 18 + j * 36; circle(g, x, 680, 11, j < this.inp && this.phase === 'input' ? LAMPS[this.seq[j]].c : 'rgba(255,255,255,.25)', 'rgba(255,255,255,.5)', 2); }
    if (this.wrong && this.time - this.wrong < .5) { g.fillStyle = `rgba(255,40,60,${.25 * (1 - (this.time - this.wrong) / .5)})`; g.fillRect(0, 0, W, H); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 420, 20, 440, 56, 28, 'rgba(255,255,255,.94)', '#5a6aff', 4); text(g, `${this.phase === 'show' ? 'İZLE...' : this.phase === 'input' ? 'SIRA SENDE!' : 'HAZIRLAN'}  ·  DİZİ ${n}${this.profile === 'adult' ? '  ·  ♥'.repeat(1) + this.lives : ''}`, 640, 48, 21, '#1a1a5a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { LAMPS.forEach((l, i) => { const xx = x + (i % 2 ? .19 : -.19) * s, yy = y + (i < 2 ? -.19 : .19) * s, on = Math.floor(t * 2) % 4 === i; if (on) glow(g, xx, yy, s * .3, l.c, .7); circle(g, xx, yy, s * .16, on ? shade(l.c, .3) : shade(l.c, -.4), '#ffffff', 2); }); }
}
register(Lights);
