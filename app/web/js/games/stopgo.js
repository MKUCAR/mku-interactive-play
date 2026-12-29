// Dur – Kalk — üstte büyük bir trafik ışığı. Yeşilde yere yıldızlar düşer: üstlerine bas, topla! Sarı yanınca hazırlan,
// kırmızıda heykel gibi DUR: kırmızıda basılan her yıldız kaçar. Minik: uzun yeşil, kırmızıda basmak yalnız uyarı.
// Çocuk: değişken süreler. Yetişkin: kısa ve sürpriz geçişler, kırmızıda basmak puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const LX = 640, LY = 20;
const SC = ['#ffd02a', '#ff8ab0', '#5ac8ff', '#8ad85a', '#c88aff'];

export class StopGo extends Game {
  static meta = {
    id: 'stopgo', title: 'Dur – Kalk', tagline: 'Yeşilde yıldız topla, kırmızıda heykel ol!', category: 'Hareket',
    color: '#2ac84a', music: 'happy', bpm: 112,
    tutorial: [
      { text: 'Yeşil: topla!', say: 'Işık yeşil olunca yere düşen yıldızların üstüne bas, topla!' },
      { text: 'Kırmızı: dur!', say: 'Işık kırmızı olunca heykel gibi dur! Kırmızıda basarsan yıldız kaçar.' },
    ],
  };
  setup() {
    this.goal = { toddler: 20, child: 28, adult: 40 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.st = []; this.light = 'red'; this.lt = this.time; this.ldur = 2.2; this.spawnT = 0; this.freezeOk = 0;
    this.later(.4, () => audio.say('Hazır mısın? Yeşil yanınca başla!', true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { return this.light === 'red' ? [] : this.st.filter(s => !s.got && s.k >= 1); }
  endSub() { return `${this.hits} yıldız toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  setLight(l) {
    this.light = l; this.lt = this.time; const P = this.profile, rr = this.random();
    if (l === 'green') { this.ldur = P === 'toddler' ? 7 + rr * 3 : P === 'child' ? 4 + rr * 4 : 2.5 + rr * 3.5; audio.sfx.good(); audio.say(['Yeşil! Topla!', 'Yeşil yandı! Hadi!', 'Kalk! Yıldızları topla!'][Math.floor(rr * 3)], true); }
    else if (l === 'yellow') { this.ldur = P === 'adult' ? .8 : 1.4; audio.sfx.tick(); if (P !== 'adult') audio.say('Sarı! Hazırlan!', true); }
    else { this.ldur = P === 'toddler' ? 3 : 2.2 + rr * 2.2; this.redHit = false; audio.sfx.bonk(); audio.say(['Kırmızı! Dur!', 'Dur! Heykel ol!', 'Kırmızı! Kıpırdama!'][Math.floor(rr * 3)], true); }
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.status !== 'running' || this.ending) return;
    if (this.time - this.lt > this.ldur) {
      if (this.light === 'green') this.setLight(this.profile === 'adult' && this.random() < .3 ? 'red' : 'yellow');
      else if (this.light === 'yellow') this.setLight('red');
      else { if (!this.redHit && this.st.length) { this.freezeOk++; this.score += 5; if (this.time - this.talkT > 3) { this.talkT = this.time; } } this.setLight('green'); }
    }
    if (this.light === 'green' && this.time > this.spawnT) {
      this.spawnT = this.time + { toddler: .8, child: .6, adult: .45 }[this.profile];
      const live = this.st.filter(s => !s.got && !s.run).length;
      if (live < { toddler: 5, child: 6, adult: 7 }[this.profile]) { let p, tr = 0; do { p = { x: 120 + this.random() * 1040, y: 330 + this.random() * 330 }; tr++; } while (tr < 40 && this.st.some(s => !s.got && Math.hypot(s.x - p.x, s.y - p.y) < 120)); this.st.push({ ...p, k: 0, c: SC[Math.floor(this.random() * SC.length)], got: false, run: false, rot: this.random() }); }
    }
    for (const s of this.st) { if (!s.got && !s.run) s.k = Math.min(1, s.k + dt * 3); if (s.got || s.run) s.gt = (s.gt || 0) + dt * 1.8; if (s.run) { s.x += s.vx * dt; s.y += s.vy * dt; } }
    this.st = this.st.filter(s => !(s.got || s.run) || s.gt < 1);
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, s = this.st.find(s => !s.got && !s.run && s.k > .6 && Math.hypot(ev.x - s.x, ev.y - s.y) < 70 * tol);
    if (this.light === 'red') {
      if (!s && !this.st.length) return true;
      this.redHit = true; this.combo = 0;
      if (s) { s.run = true; s.gt = 0; const a = this.random() * TAU; s.vx = Math.cos(a) * 400; s.vy = Math.sin(a) * 300; }
      if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.sfx.bonk(); audio.say(['Kırmızıda dur! Heykel ol!', 'Kımıldama, ışık kırmızı!'][this.misses % 2], true); }
      return true;
    }
    if (!s) return true;
    s.got = true; s.gt = 0; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo);
    audio.sfx.coin(1 + (this.combo % 6) * .07); this.fx.burst(s.x, s.y, { n: 14, colors: [s.c, '#ffffff'], speed: 220, life: .5, size: 5, gravity: 150 });
    if (this.hits >= this.goal) { this.ending = true; this.later(.6, () => { audio.sfx.cheer(); audio.say('Harika! Hem hızlısın hem de iyi duruyorsun!', true); }); this.later(3.2, () => this.finish(true, 'DUR-KALK USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Işıklar hızlanıyor!'); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('asphalt', W, H, { uA: [.36, .36, .38], uWear: .2, uCrack: .1 }, null, 88), 0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 12; i++) g.fillRect(40 + i * 104, 270, 60, 14);
    for (let i = 0; i < 9; i++) rrect(g, 60 + i * 135, H - 70, 90, 50, 6, 'rgba(255,255,255,.8)');
    rrect(g, LX - 8, 250, 16, 30, 4, '#3a3e48');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const red = this.light === 'red', col = red ? '#ff3a3a' : this.light === 'yellow' ? '#ffc020' : '#2ae84a';
    g.fillStyle = col; g.globalAlpha = .08 + .04 * Math.sin(t * 4); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    for (const s of this.st) {
      const a = s.got || s.run ? 1 - s.gt : 1, sc = s.got ? 1 + s.gt * .8 : s.k;
      if (a <= 0 || sc <= 0) continue;
      g.save(); g.globalAlpha = a; if (!s.got) softShadow(g, s.x, s.y + 40, 40, 10, .35, 0, 0);
      glow(g, s.x, s.y, 70 * sc, s.c, red ? .15 : .45);
      g.translate(s.x, s.y - Math.abs(Math.sin(t * 4 + s.rot * 9)) * (red ? 0 : 8)); g.rotate(Math.sin(t * 2 + s.rot * 6) * .15);
      star(g, 0, 0, 46 * sc, rg(g, -10, -12, 3, 0, 0, 48 * sc, ['#ffffff', s.c, shade(s.c, -.3)]));
      if (!s.got && !s.run) { for (const d of [-1, 1]) { circle(g, d * 10 * sc, -4 * sc, 4.5 * sc, '#2a1a0a'); circle(g, d * 10 * sc - 1.5, -5.5 * sc, 1.5 * sc, '#ffffff'); } g.strokeStyle = '#2a1a0a'; g.lineWidth = 2.5; g.beginPath(); if (red) g.arc(0, 10 * sc, 6 * sc, Math.PI + .4, -.4); else g.arc(0, 4 * sc, 8 * sc, .3, Math.PI - .3); g.stroke(); }
      g.restore();
    }
    // trafik ışığı
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18; g.shadowOffsetY = 6; rrect(g, LX - 190, LY, 380, 230, 40, lg(g, 0, LY, 0, LY + 230, ['#3a3e48', '#1a1e28'])); g.restore();
    rrect(g, LX - 180, LY + 10, 360, 210, 34, null, '#5a5e68', 4);
    [['red', '#ff3a3a', -112], ['yellow', '#ffc020', 0], ['green', '#2ae84a', 112]].forEach(([l, c, dx]) => {
      const on = this.light === l, x = LX + dx, y = LY + 115;
      rrect(g, x - 52, y - 70, 104, 30, 10, '#0a0e18');
      if (on) glow(g, x, y, 110, c, .6 + .15 * Math.sin(t * 8));
      circle(g, x, y, 46, on ? rg(g, x - 14, y - 14, 4, x, y, 46, ['#ffffff', c, shade(c, -.3)]) : rg(g, x - 14, y - 14, 4, x, y, 46, [shade(c, -.5), shade(c, -.75)]), '#0a0e18', 5);
      if (on) ellipse(g, x - 14, y - 18, 14, 8, 'rgba(255,255,255,.6)', -.5);
    });
    text(g, red ? 'DUR!' : this.light === 'yellow' ? 'HAZIRLAN' : 'TOPLA!', LX, 300, 34, col, { stroke: '#1a1e28', sw: 7, shadowBlur: 0 });
    vignette(g, .2, 440);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 1010, 30, 240, 56, 28, 'rgba(255,255,255,.94)', '#2ac84a', 4); text(g, `YILDIZ: ${this.hits} / ${this.goal}`, 1130, 58, 20, '#1a5a2a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .14, y - s * .36, s * .28, s * .72, 12, '#2a2e38'); [['#ff3a3a', -.22], ['#ffc020', 0], ['#2ae84a', .22]].forEach(([c, d]) => circle(g, x, y + d * s, s * .09, c)); }
}
register(StopGo);
