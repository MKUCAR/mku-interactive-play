// Havai Fişek — gece şehrin üstüne renkli fişekler yükselir. Fişek tepeye varmadan üstüne bas: gökyüzünde kocaman
// bir ışık çiçeği açar! Minik: yavaş fişekler, hepsi patlatılır. Çocuk: ses bir renk ister ("Mavi fişekleri patlat!").
// Yetişkin: hızlı fişekler, istenen renk + başka renge basmak puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const COL = [{ n: 'kırmızı', c: '#ff3a4a' }, { n: 'mavi', c: '#3a9aff' }, { n: 'sarı', c: '#ffd02a' }, { n: 'yeşil', c: '#3ae86a' }, { n: 'mor', c: '#c85aff' }];

export class Fireworks extends Game {
  static meta = {
    id: 'fireworks', title: 'Havai Fişek', tagline: 'Yükselen fişeklere bas, gökyüzünü ışıkla doldur!', category: 'Hareket',
    color: '#c85aff', music: 'space', bpm: 108,
    tutorial: [
      { text: 'Fişekler yükseliyor', say: 'Gece oldu! Renkli fişekler gökyüzüne yükseliyor.' },
      { text: 'Fişeğe bas', say: 'Fişek tepeye varmadan üstüne bas, kocaman bir ışık çiçeği açsın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 15, child: 20, adult: 30 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.rk = []; this.bursts = []; this.spawnT = this.time + 1; this.want = null; this.wantN = 0;
    let sd = 13; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    this.stars = Array.from({ length: 120 }, () => ({ x: r() * W, y: r() * 420, s: .5 + r() * 1.6, p: r() * TAU }));
    this.later(.4, () => { if (this.profile !== 'toddler') this.pickWant(true); else audio.say('Fişekler geliyor! Hazır ol!', true); });
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { return this.rk.filter(r => !r.pop && r.y < 640).sort((a, b) => (this.want && b.col === this.want) - (this.want && a.col === this.want)); }
  endSub() { return `${this.hits} fişek patladı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  pickWant(first) { let w; do { w = COL[Math.floor(this.random() * COL.length)]; } while (w === this.want); this.want = w; this.wantN = 0; audio.say(`${first ? '' : 'Şimdi '}${w.n} fişekleri patlat!`, true); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.status !== 'running') return;
    const P = this.profile;
    if (this.time > this.spawnT && !this.ending) {
      this.spawnT = this.time + { toddler: 1.3, child: .9, adult: .6 }[P] * (1 - ((this.stage || 1) - 1) * .1);
      const col = this.want && this.random() < .45 ? this.want : COL[Math.floor(this.random() * COL.length)];
      const x = 140 + this.random() * 1000;
      this.rk.push({ x, y: 740, vx: (this.random() - .5) * 40, vy: -{ toddler: 170, child: 220, adult: 290 }[P] - this.random() * 40, col, top: 120 + this.random() * 120, trail: [] });
    }
    for (const r of this.rk) {
      if (r.pop) continue;
      r.x += r.vx * dt; r.y += r.vy * dt; r.trail.push({ x: r.x, y: r.y }); if (r.trail.length > 14) r.trail.shift();
      if (r.y < r.top) { r.pop = 'fizzle'; this.bursts.push({ x: r.x, y: r.y, c: r.col.c, t: 0, small: true }); }
    }
    this.rk = this.rk.filter(r => !r.pop);
    for (const b of this.bursts) b.t += dt; this.bursts = this.bursts.filter(b => b.t < 2);
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, r = this.rk.find(r => !r.pop && Math.hypot(ev.x - r.x, ev.y - r.y) < 70 * tol);
    if (!r) return true;
    if (this.want && r.col !== this.want) {
      r.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 3); }
      if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say(`O ${r.col.n}. Biz ${this.want.n} fişekleri patlatıyoruz!`, true); }
      return true;
    }
    r.pop = 'hit'; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo);
    this.bursts.push({ x: r.x, y: r.y, c: r.col.c, t: 0, small: false, ring: this.random() < .5 }); audio.sfx.pop(.7 + this.random() * .3); this.later(.12, () => audio.sfx.rumble?.());
    if (this.want && ++this.wantN >= 5) this.later(.8, () => !this.ending && this.pickWant(false));
    if (this.hits >= this.goal) { this.ending = true; for (let i = 0; i < 6; i++) this.later(.3 + i * .25, () => this.bursts.push({ x: 200 + this.random() * 880, y: 120 + this.random() * 200, c: COL[i % 5].c, t: 0 })); this.later(1, () => { audio.sfx.cheer(); audio.say('Muhteşem bir gösteri! Gökyüzü ışıl ışıl!', true); }); this.later(3.8, () => this.finish(true, 'IŞIK USTASI!')); return true; }
    if (this.time - this.talkT > 4 && this.combo % 5 === 0) { this.talkT = this.time; audio.say(['Vay canına!', 'Ne güzel renkler!', 'Bum! Harika!'][this.combo % 3], true); }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Daha çok fişek!'); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#05051a', '#14143a', '#2a1a4a']); g.fillRect(0, 0, W, H);
    let sd = 17; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // şehir silueti
    for (let layer = 0; layer < 2; layer++) {
      let x = 0; while (x < W) { const w = 40 + r() * 80, h = (layer ? 120 : 60) + r() * (layer ? 140 : 100); g.fillStyle = layer ? '#0a0a1e' : '#16163a'; g.fillRect(x, H - h, w, h); if (layer) for (let wy = H - h + 12; wy < H - 10; wy += 18) for (let wx = x + 8; wx < x + w - 8; wx += 14) if (r() < .35) { g.fillStyle = `rgba(255,${200 + r() * 50},${100 + r() * 60},.8)`; g.fillRect(wx, wy, 6, 8); } x += w + (layer ? 4 : 0); }
    }
    g.fillStyle = 'rgba(80,60,160,.15)'; g.fillRect(0, H - 40, W, 40);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const s of this.stars) { g.globalAlpha = .4 + .4 * Math.sin(t * 2 + s.p); circle(g, s.x, s.y, s.s, '#ffffff'); } g.globalAlpha = 1;
    // patlamalar
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const b of this.bursts) {
      const k = b.t / 2, R = (b.small ? 50 : 170) * (1 - Math.pow(1 - Math.min(1, b.t / .9), 3)), a = Math.max(0, 1 - k * 1.1);
      if (b.t < .25 && !b.small) glow(g, b.x, b.y, 220, b.c, (1 - b.t / .25) * .6);
      const n = b.small ? 10 : 36;
      for (let i = 0; i < n; i++) { const an = i / n * TAU + (b.ring ? 0 : i * .3), rr = R * (b.ring ? 1 : .6 + .4 * ((i * 7) % 5) / 5), x = b.x + Math.cos(an) * rr, y = b.y + Math.sin(an) * rr + b.t * b.t * 40; g.strokeStyle = b.c; g.globalAlpha = a * .6; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x + Math.cos(an) * rr * .7, b.y + Math.sin(an) * rr * .7 + b.t * b.t * 30); g.lineTo(x, y); g.stroke(); g.globalAlpha = a; circle(g, x, y, b.small ? 2 : 3.5, i % 3 ? b.c : '#ffffff'); }
    }
    g.restore(); g.globalAlpha = 1;
    // fişekler
    for (const r of this.rk) {
      const sh = r.shake ? Math.sin(t * 50) * 6 * r.shake : 0; if (r.shake) r.shake = Math.max(0, r.shake - .03);
      for (let i = 0; i < r.trail.length; i++) { const p = r.trail[i]; circle(g, p.x + Math.sin(t * 40 + i) * 1.5, p.y + 10, 1.5 + i * .25, `rgba(255,${180 + i * 5},80,${i / r.trail.length * .7})`); }
      const want = this.want && r.col === this.want;
      if (want && this.profile === 'child') glow(g, r.x, r.y, 60, r.col.c, .35);
      glow(g, r.x + sh, r.y, 40, r.col.c, .5);
      g.save(); g.translate(r.x + sh, r.y); g.rotate(Math.atan2(r.vx, -r.vy));
      rrect(g, -9, -26, 18, 40, 5, lg(g, -9, 0, 9, 0, [shade(r.col.c, -.3), shade(r.col.c, .4), shade(r.col.c, -.3)])); g.fillStyle = '#ffffff'; g.fillRect(-9, -8, 18, 5);
      g.fillStyle = shade(r.col.c, -.2); g.beginPath(); g.moveTo(-9, -26); g.lineTo(0, -42); g.lineTo(9, -26); g.fill();
      g.strokeStyle = '#c8a060'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, 40); g.stroke();
      g.restore();
    }
    vignette(g, .3, 420);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 60, 30, 'rgba(255,255,255,.92)', this.want ? this.want.c : '#c85aff', 5); if (this.want) { circle(g, 486, 46, 16, this.want.c); text(g, `${this.want.n.toLocaleUpperCase('tr-TR')} FİŞEKLER  ${this.hits}/${this.goal}`, 660, 46, 22, '#2a1a4a', { stroke: null, shadowBlur: 0 }); } else text(g, `FİŞEK: ${this.hits} / ${this.goal}`, 640, 46, 24, '#2a1a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .4, '#14143a'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.strokeStyle = ['#ff3a4a', '#ffd02a', '#3a9aff'][i % 3]; g.lineWidth = 3; g.beginPath(); g.moveTo(x + Math.cos(a) * s * .08, y + Math.sin(a) * s * .08); g.lineTo(x + Math.cos(a) * s * .3, y + Math.sin(a) * s * .3); g.stroke(); } }
}
register(Fireworks);
