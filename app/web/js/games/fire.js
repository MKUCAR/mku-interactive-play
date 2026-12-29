// İtfaiyeci — kasabada bir binanın pencerelerinde yangın çıktı! Yanan pencerenin üstüne bas: itfaiye
// hortumu su sıkar, alev küçülür ve söner. Bütün yangınlar sönünce kedi kurtarılır, herkes alkışlar.
// Minik: her alev tek basışta söner, alevler yavaş çıkar. Çocuk: 2 basış. Yetişkin: 3 basış, sönmeyen alev yandaki pencereye sıçrar, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const TRUCK = { x: 140, y: 610 }, NOZ = { x: 250, y: 520 };
const BX = 360, BY = 110, BW = 640, BH = 520, COLS = 4, ROWS = 3;

function flame(g, x, y, s, t, ph) {
  g.save(); g.translate(x, y); g.scale(s, s);
  glow(g, 0, -20, 90, '#ff8a1a', .55);
  for (const [c, k, o] of [['#ff3a0a', 1, 0], ['#ff8a1a', .78, 1], ['#ffe04a', .52, 2], ['#ffffff', .26, 3]]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(-34 * k, 20);
    for (let i = 0; i <= 6; i++) { const u = i / 6, xx = -34 * k + u * 68 * k, hh = (60 + 30 * Math.sin(t * 9 + ph + i * 1.7 + o)) * k * (1 - Math.abs(u - .5) * 1.2); g.quadraticCurveTo(xx - 6 * k, -hh * .6, xx, -hh); }
    g.lineTo(34 * k, 20); g.closePath(); g.fill();
  }
  g.restore();
}

export class Fire extends Game {
  static meta = {
    id: 'fire', title: 'İtfaiyeci', tagline: 'Yanan pencerelere su sık, yangını söndür, kediyi kurtar!', category: 'Refleks',
    color: '#ff3a2a', music: 'drive', bpm: 110,
    tutorial: [
      { text: 'Yanan pencereye bas', say: 'Yangın var! Yanan pencerenin üstüne bas, hortum su sıksın.' },
      { text: 'Bütün alevleri söndür', say: 'Bütün alevler sönünce kediyi kurtaracağız!' },
    ],
  };
  setup() {
    this.hp0 = { toddler: 1, child: 2, adult: 3 }[this.profile];
    this.goal = { toddler: 8, child: 12, adult: 18 }[this.profile];
    this.every = { toddler: 3.2, child: 2.4, adult: 1.6 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.sprays = []; this.drops = []; this.smoke = []; this.out = 0; this.saved = -1;
    this.wins = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.wins.push({ x: BX + 90 + c * (BW - 180) / (COLS - 1), y: BY + 100 + r * 135, fire: 0, wet: -9, ph: Math.random() * 6 });
    this.nextFire = 1.2;
    for (let i = 0; i < (this.profile === 'toddler' ? 2 : 3); i++) this.ignite();
    this.later(.4, () => audio.say('Yangın var! Yanan pencerelere bas!', true));
  }
  get progress() { return this.out / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { return this.wins.filter(w => w.fire > 0); }
  endSub() { return `${this.out} yangın söndürüldü`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  ignite(near) {
    const free = this.wins.filter(w => w.fire === 0 && this.time - w.wet > 2); if (!free.length) return;
    const w = near ? free.sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y))[0] : free[Math.floor(this.random() * free.length)];
    w.fire = this.hp0; w.born = this.time; audio.sfx.sizzle?.();
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const burning = this.wins.filter(w => w.fire > 0).length, left = this.goal - this.out;
    if (!this.ending && this.time > this.nextFire) { this.nextFire = this.time + this.every; if (burning < Math.min(left, this.profile === 'adult' ? 5 : 3)) this.ignite(); }
    if (this.profile === 'adult' && !this.ending) for (const w of this.wins) if (w.fire > 0 && this.time - w.born > 6) { w.born = this.time; this.ignite(w); }
    for (const s of this.sprays) s.t += dt; this.sprays = this.sprays.filter(s => s.t < .6);
    for (const d of this.drops) { d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.t += dt; } this.drops = this.drops.filter(d => d.t < 1);
    for (const w of this.wins) if (w.fire > 0 && this.random() < dt * 3) this.smoke.push({ x: w.x + (this.random() - .5) * 30, y: w.y - 60, r: 14, t: 0 });
    for (const s of this.smoke) { s.t += dt; s.y -= 50 * dt; s.r += 16 * dt; } this.smoke = this.smoke.filter(s => s.t < 2.4);
    if (!this.ending && burning && this.time - this.talkT > 9) { this.talkT = this.time; audio.say('Alevler hâlâ yanıyor! Su sık!', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.out >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, w = this.wins.find(w => Math.abs(ev.x - w.x) < 75 * tol && Math.abs(ev.y - w.y) < 65 * tol);
    const tx = w ? w.x : ev.x, ty = w ? w.y : ev.y;
    this.sprays.push({ x: tx, y: ty, t: 0 }); audio.sfx.splash();
    for (let i = 0; i < 10; i++) this.drops.push({ x: tx + (this.random() - .5) * 40, y: ty, vx: (this.random() - .5) * 200, vy: -100 - this.random() * 200, t: 0 });
    if (!w || w.fire <= 0) return true;
    w.fire--; w.wet = this.time; this.score += 5;
    if (w.fire > 0) { audio.sfx.sizzle?.(); return true; }
    this.out++; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2); audio.sfx.good();
    for (let i = 0; i < 6; i++) this.smoke.push({ x: w.x + (this.random() - .5) * 50, y: w.y - 20, r: 20, t: 0 });
    if (this.out >= this.goal) {
      this.ending = true; for (const x of this.wins) x.fire = 0;
      this.later(.8, () => { this.saved = this.time; audio.sfx.cheer(); audio.say('Bütün yangınlar söndü! Kediyi de kurtardık! Kahraman itfaiyeci!', true); this.fx.confetti(640, 200, ['#ff3a2a', '#ffe04a', '#ffffff'], 70); });
      this.later(5, () => this.finish(true, 'KAHRAMAN İTFAİYECİ!')); return true;
    }
    if (this.time - this.talkT > 1.6) { this.talkT = this.time; audio.say(['Söndü!', 'Aferin!', 'Harika!', 'Bir alev daha bitti!'][this.out % 4], true); }
    const st = Math.min(3, 1 + Math.floor(this.out / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1, () => this.showBanner(`ETAP ${st}`, 'Yangın büyüyor!')); this.every *= .85; }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#3a5a8a', '#8aa8c8', '#e8c8a8']); g.fillRect(0, 0, W, H);
    // arka binalar
    let sd = 21; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) { const x = i * 150 - 30, h = 200 + r() * 200; g.fillStyle = `rgba(${60 + r() * 40 | 0},${70 + r() * 40 | 0},${100 + r() * 40 | 0},.6)`; g.fillRect(x, 560 - h, 130, h); }
    // kaldırım ve yol
    g.drawImage(bake('asphalt', W, 140, { uA: [.3, .3, .32], uWear: .3, uCrack: .2 }, null, 61), 0, 580, W, 140);
    rrect(g, 0, 566, W, 22, 0, lg(g, 0, 566, 0, 588, ['#d8d4cc', '#a8a49c']));
    for (let x = 0; x < W; x += 120) rrect(g, x + 20, 660, 70, 8, 3, 'rgba(255,255,255,.7)');
    // bina
    softShadow(g, BX + BW / 2 + 20, BY + BH, BW * .55, 30, .5, 0, 0);
    g.fillStyle = lg(g, BX, 0, BX + BW, 0, ['#c86a4a', '#e8906a', '#c05a3a']); g.fillRect(BX, BY, BW, BH - 40);
    for (let y = BY + 8; y < BY + BH - 40; y += 22) for (let x = BX + ((y / 22) % 2) * 24; x < BX + BW; x += 48) { g.strokeStyle = 'rgba(90,30,10,.25)'; g.lineWidth = 1.5; g.strokeRect(x, y, 48, 22); }
    rrect(g, BX - 20, BY - 30, BW + 40, 40, 6, lg(g, 0, BY - 30, 0, BY + 10, ['#5a4a4a', '#3a2a2a']));
    rrect(g, BX + BW / 2 - 90, BY - 26, 180, 30, 6, '#2a6ac8'); text(g, 'KÜTÜPHANE', BX + BW / 2, BY - 11, 18, '#ffffff', { stroke: null, shadowBlur: 0 });
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const w of this.wins) {
      const burnt = w.fire > 0;
      rrect(g, w.x - 62, w.y - 56, 124, 112, 6, '#f4ecdc');
      rrect(g, w.x - 54, w.y - 48, 108, 96, 4, burnt ? rg(g, w.x, w.y, 4, w.x, w.y, 80, ['#ffe08a', '#ff7a1a', '#8a2a0a']) : lg(g, w.x - 54, w.y - 48, w.x + 54, w.y + 48, ['#cfe8ff', '#7ab8e8', '#4a88c8']));
      g.strokeStyle = '#f4ecdc'; g.lineWidth = 6; g.beginPath(); g.moveTo(w.x, w.y - 48); g.lineTo(w.x, w.y + 48); g.moveTo(w.x - 54, w.y); g.lineTo(w.x + 54, w.y); g.stroke();
      rrect(g, w.x - 70, w.y + 52, 140, 12, 4, '#8a6a5a');
      if (!burnt && this.time - w.wet < 3) ellipse(g, w.x, w.y + 60, 60, 6, 'rgba(120,180,255,.5)');
      if (!burnt) for (const dx of [-36, -12, 12, 36]) circle(g, w.x + dx, w.y + 48, 8, ['#ff6a8a', '#ffd04a', '#ff8ab0', '#ffffff'][(dx + 36) / 24]);
    }
    for (const s of this.smoke) circle(g, s.x, s.y, s.r, `rgba(80,80,90,${.35 * (1 - s.t / 2.4)})`);
    for (const w of this.wins) if (w.fire > 0) flame(g, w.x, w.y + 30, (.65 + .2 * w.fire / this.hp0) * clamp((this.time - w.born) / .5, .2, 1), t, w.ph);
    // çatıdaki kedi
    const cx = BX + BW - 60, cy = BY - 46;
    if (this.saved < 0) { g.save(); g.translate(cx, cy); circle(g, 0, 0, 20, '#f0a060'); for (const d of [-1, 1]) { g.fillStyle = '#f0a060'; g.beginPath(); g.moveTo(d * 16, -10); g.lineTo(d * 12, -28); g.lineTo(d * 4, -16); g.fill(); circle(g, d * 7, -2, 3, '#1a1a1a'); } ellipse(g, 0, 26, 18, 14, '#f0a060'); g.restore(); if (Math.sin(t * 3) > .6) text(g, 'Miyav!', cx - 10, cy - 50, 22, '#ffffff', { stroke: '#a83a0a', shadowBlur: 0 }); }
    // itfaiye aracı
    const T = TRUCK; softShadow(g, T.x + 30, T.y + 60, 170, 20, .5, 0, 0);
    rrect(g, T.x - 130, T.y - 70, 220, 110, 12, lg(g, 0, T.y - 70, 0, T.y + 40, ['#ff4a3a', '#d8201a', '#a8100a'])); rrect(g, T.x + 90, T.y - 40, 90, 80, [6, 24, 6, 6], lg(g, 0, T.y - 40, 0, T.y + 40, ['#ff4a3a', '#c81a0a']));
    rrect(g, T.x + 112, T.y - 30, 50, 30, 6, '#bfe8ff'); rrect(g, T.x - 120, T.y - 20, 200, 10, 3, '#ffffff'); rrect(g, T.x - 120, T.y + 2, 200, 6, 3, '#ffd02a');
    for (let i = 0; i < 6; i++) { rrect(g, T.x - 120 + i * 32, T.y - 92, 6, 26, 2, '#c8ccd4'); } rrect(g, T.x - 124, T.y - 96, 200, 8, 3, '#c8ccd4');
    for (const wx of [-90, 40, 140]) { circle(g, T.x + wx, T.y + 42, 24, '#1a1a20'); circle(g, T.x + wx, T.y + 42, 11, '#c8ccd4'); }
    const blink = Math.sin(t * 10) > 0; circle(g, T.x + 130, T.y - 50, 9, blink ? '#3a8aff' : '#ff3a2a'); glow(g, T.x + 130, T.y - 50, 30, blink ? '#3a8aff' : '#ff3a2a', .6);
    g.strokeStyle = '#d8c8a0'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(T.x - 40, T.y - 30); g.quadraticCurveTo(T.x + 40, T.y - 130, NOZ.x, NOZ.y); g.stroke(); rrect(g, NOZ.x - 8, NOZ.y - 14, 34, 16, 4, '#c8ccd4');
    // su
    for (const s of this.sprays) { const a = 1 - s.t / .6; g.save(); g.globalAlpha = a; g.strokeStyle = 'rgba(160,210,255,.9)'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(NOZ.x + 26, NOZ.y - 6); const mx = (NOZ.x + s.x) / 2, my = Math.min(NOZ.y, s.y) - 160; g.quadraticCurveTo(mx, my, s.x, s.y); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.stroke(); g.restore(); }
    for (const d of this.drops) circle(g, d.x, d.y, 4, `rgba(180,220,255,${1 - d.t})`);
    if (this.saved >= 0) { const k = clamp((this.time - this.saved) / 1.5, 0, 1); const x = cx + (T.x + 40 - cx) * k, y = cy + (T.y - 110 - cy) * k - Math.sin(k * Math.PI) * 80; circle(g, x, y, 20, '#f0a060'); for (const d of [-1, 1]) circle(g, x + d * 7, y - 2, 3, '#1a1a1a'); text(g, 'Teşekkürler!', x, y - 46, 24, '#ffffff', { stroke: '#a83a0a', shadowBlur: 0 }); }
    vignette(g, .25, 420);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 470, 4, 340, 60, 30, 'rgba(255,255,255,.94)', '#ff3a2a', 4); flame(g, 510, 44, .32, t, 0); text(g, `SÖNEN: ${this.out} / ${this.goal}`, 665, 35, 26, '#8a1a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .32, y - s * .3, s * .64, s * .56, 6, '#e8906a'); rrect(g, x - s * .2, y - s * .2, s * .4, s * .34, 4, '#8a2a0a'); flame(g, x, y + s * .1, s / 260, t, 0); }
}
register(Fire);
