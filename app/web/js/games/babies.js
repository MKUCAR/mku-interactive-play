// Hayvan Yavruları — ortada kaybolmuş küçük bir yavru ağlıyor: "Kedi yavrusu annesini arıyor!"
// Çevredeki anne hayvanlardan doğrusuna bas: yavru annesine koşar, sarılırlar. Minik: 3 anne, doğru anne 4 sn sonra parlar.
// Çocuk: 4 anne. Yetişkin: 6 anne, yanlış seçim puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const BABY = { cat: 'Kedi yavrusu', dog: 'Köpek yavrusu', rabbit: 'Tavşan yavrusu', bear: 'Ayı yavrusu', frog: 'İribaş', bird: 'Kuş yavrusu', owl: 'Baykuş yavrusu', duck: 'Ördek yavrusu' };
const POS = { 3: [[230, 470], [1050, 470], [640, 640]], 4: [[210, 340], [1070, 340], [260, 620], [1020, 620]], 6: [[170, 320], [1110, 320], [180, 600], [1100, 600], [440, 650], [840, 650]] };

function heart(g, x, y, s, a) { g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s); g.fillStyle = '#ff5a8a'; g.beginPath(); g.moveTo(0, 10); g.bezierCurveTo(-16, -2, -10, -16, 0, -8); g.bezierCurveTo(10, -16, 16, -2, 0, 10); g.fill(); g.restore(); }

export class Babies extends Game {
  static meta = {
    id: 'babies', title: 'Hayvan Yavruları', tagline: 'Kaybolan yavruyu annesine kavuştur!', category: 'Eğitim',
    color: '#ff8ab0', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Yavru annesini arıyor', say: 'Küçük bir yavru kaybolmuş, annesini arıyor!' },
      { text: 'Annesinin üstüne bas', say: 'Annesi hangisi? Doğru annenin üstüne bas, kavuşsunlar!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.na = { toddler: 3, child: 4, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cur = null; this.run = null; this.prev = null; this.moms = []; this.hearts = [];
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get critters() { return this.moms; }
  endSub() { return `${this.hits} yavru annesine kavuştu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() {
    if (this.ending) return;
    let a; do { a = ANIMALS[Math.floor(this.random() * ANIMALS.length)]; } while (a.id === this.prev); this.prev = a.id;
    const others = ANIMALS.filter(x => x.id !== a.id).sort(() => this.random() - .5).slice(0, this.na - 1);
    this.moms = [a, ...others].sort(() => this.random() - .5).map((x, i) => ({ id: x.id, a: x, x: POS[this.na][i][0], y: POS[this.na][i][1], born: this.time + i * .07 }));
    this.cur = { a, born: this.time, askT: this.time }; this.run = null;
    audio.say(`${BABY[a.id]} annesini arıyor! Annesi hangisi?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.run) this.run.t = Math.min(1, this.run.t + dt * .9);
    for (const h of this.hearts) { h.t += dt; h.y -= 50 * dt; } this.hearts = this.hearts.filter(h => h.t < 1.6);
    if (this.run && this.run.t >= 1 && this.random() < dt * 8) this.hearts.push({ x: this.run.m.x + (this.random() - .5) * 80, y: this.run.m.y - 80, t: 0 });
    if (this.cur && !this.run && !this.ending && this.time - this.cur.askT > 9) { this.cur.askT = this.time; audio.say(`Anneciğim nerede? ${this.cur.a.nom} annesini bul!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.run) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, m = this.moms.find(m => Math.hypot(ev.x - m.x, ev.y - m.y) < 115 * tol);
    if (!m) return true;
    if (m.id !== this.cur.a.id) {
      m.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`O bir ${m.a.nom.toLocaleLowerCase('tr-TR')}. Yavrumuz ${this.cur.a.nom.toLocaleLowerCase('tr-TR')} yavrusu!`, true); }
      return true;
    }
    this.run = { m, t: 0 }; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.later(1.1, () => { audio.sfx.animal?.(m.id); this.fx.confetti(m.x, m.y - 80, ['#ff8ab0', '#ffffff', m.a.c], 40); audio.say(`${m.a.snd}! Anne ve yavru kavuştu!`, true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(3, () => { audio.sfx.cheer(); audio.say('Bütün yavrular annelerine kavuştu! Teşekkürler!', true); }); this.later(5.6, () => this.finish(true, 'YAVRU DOSTU!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.2, () => this.showBanner(`ETAP ${st}`, 'Yeni yavrular!')); }
    this.later(3.4, () => this.next());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 260, ['#8ad0ff', '#e8f6ff']); g.fillRect(0, 0, W, 260);
    for (const [x, y, s] of [[200, 70, 1], [700, 50, .8], [1080, 90, 1.1]]) for (const [dx, dy, r] of [[-40, 6, 28], [0, -8, 38], [40, 6, 28]]) circle(g, x + dx * s, y + dy * s, r * s, 'rgba(255,255,255,.9)');
    g.fillStyle = lg(g, 0, 160, 0, 280, ['#7ac05a', '#5aa83a']); g.beginPath(); g.moveTo(0, 260); g.bezierCurveTo(300, 150, 600, 170, 800, 220); g.bezierCurveTo(1000, 170, 1150, 160, W, 200); g.lineTo(W, 280); g.lineTo(0, 280); g.fill();
    g.drawImage(bake('grass', W, H - 240, { uA: [.26, .46, .15], uB: [.58, .76, .32], uSoil: [.3, .22, .12], uStripe: .04, uStripeW: 150, uDry: .15, uDensity: 1 }, null, 919), 0, 240, W, H - 240);
    let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) { const x = r() * W, y = 260 + r() * 460; const col = ['#ffffff', '#ffe060', '#ff9ad0', '#b89aff'][i % 4]; for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 2, col); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const m of this.moms) {
      const k = clamp((this.time - m.born) / .4, 0, 1); if (k <= 0) continue;
      const sh = m.shake ? Math.sin(t * 50) * 8 * m.shake : 0; if (m.shake) m.shake = Math.max(0, m.shake - .03);
      if (this.profile === 'toddler' && this.cur && !this.run && m.id === this.cur.a.id && this.time - this.cur.born > 4) glow(g, m.x, m.y - 20, 140, '#fff6b0', .35 + .2 * Math.sin(t * 5));
      softShadow(g, m.x, m.y + 52, 85, 18, .35, 0, 0);
      drawAnimal(g, { id: m.id, moving: false, dir: m.x < 640 ? 1 : -1 }, m.x + sh, m.y, 1.9 * k, t, this.run && this.run.m === m && this.run.t >= 1 ? 1 : 0);
      text(g, m.a.name, m.x, m.y + 92, 20, '#ffffff', { stroke: 'rgba(40,20,0,.75)', shadowBlur: 0 });
    }
    if (this.cur) {
      let x = 640, y = 400, al = 1;
      if (this.run) { const k = this.run.t, e = k * k * (3 - 2 * k); x += (this.run.m.x + (this.run.m.x < 640 ? 70 : -70) - 640) * e; y += (this.run.m.y + 30 - 400) * e - Math.abs(Math.sin(k * 14)) * 16 * (1 - k); }
      else { glow(g, 640, 400, 110, '#ffffff', .25); const cry = Math.sin(t * 8) > 0; if (cry) { g.fillStyle = 'rgba(120,190,255,.8)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(640 + d * 22, 400 - 2 + (t * 40 % 20), 3, 6, 0, 0, TAU); g.fill(); } } }
      softShadow(g, x, y + 30, 40, 10, .3, 0, 0);
      g.save(); g.globalAlpha = al; drawAnimal(g, { id: this.cur.a.id, moving: !!this.run && this.run.t < 1, dir: this.run && this.run.m.x < 640 ? -1 : 1 }, x, y, 1.0 * clamp((this.time - this.cur.born) / .4, 0, 1), t, this.run ? 1 : 0); g.restore();
      if (!this.run) { rrect(g, 540, 470, 200, 38, 19, 'rgba(255,255,255,.92)', '#ff8ab0', 3); text(g, BABY[this.cur.a.id].toLocaleUpperCase('tr-TR'), 640, 489, 17, '#7a2a4a', { stroke: null, shadowBlur: 0 }); }
    }
    for (const h of this.hearts) heart(g, h.x, h.y, 1.4, 1 - h.t / 1.6);
    vignette(g, .2, 440);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 280, 400, 56, 28, 'rgba(255,255,255,.94)', '#ff8ab0', 4); text(g, this.cur && !this.run ? 'ANNESİ HANGİSİ?' : `KAVUŞTU! ${this.hits} / ${this.goal}`, 640, 308, 24, '#7a2a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { drawAnimal(g, { id: 'duck', moving: false }, x - s * .15, y + s * .1, s / 90, t); drawAnimal(g, { id: 'duck', moving: false }, x + s * .28, y + s * .25, s / 200, t); }
}
register(Babies);
