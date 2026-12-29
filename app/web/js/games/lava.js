// Lav Zemini — "yer lav!" oyunu. Zemin akan, çatlakları parlayan lavdır (gerçek zamanlı gölgelendirici);
// üstünde bazalt kayalar durur. Kayalardaki kristalleri topla. Lav kabarınca (3-2-1) bir kayaya çık!
// O anda ayağı lavda olan bir can kaybeder. Kabarmadan sonra bazı kayalar batar, yenileri yükselir.
// Minik: kabarma yok; yalnız kristal toplama ve fokurdayan lav.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn } from '../core/util.js';
import { circle, glow, lg, rg, text, rrect, star, shade, vignette } from '../core/gfx.js';
import { bake, softShadow, renderLava } from '../core/realism.js';
import * as audio from '../core/audio.js';

const GEMS = [{ c: '#5ad8ff', d: '#1a6aa8', n: 'mavi' }, { c: '#ff5a7a', d: '#a81a3a', n: 'kırmızı' }, { c: '#7aff8a', d: '#1a8a3a', n: 'yeşil' }, { c: '#ffd84a', d: '#a8780a', n: 'sarı' }];
const BOUNDS = { x0: 70, y0: 190, x1: W - 70, y1: H - 40 };

export class Lava extends Game {
  static meta = {
    id: 'lava', title: 'Lav Zemini', tagline: 'Yer lav! Kayadan kayaya zıpla, kristalleri topla; lav kabarınca bir kayaya çık!', category: 'Zıplama',
    color: '#ff7a2a', music: 'drive', bpm: 112,
    tutorial: [
      { text: 'Kayalardaki kristalleri topla!', say: 'Yer lav! Kayalara basarak kristalleri topla.' },
      { text: 'Lav kabarınca bir kayaya çık!', say: 'Lav kabarırken üç, iki, bir diye sayacağım. O zaman bir kayanın üstünde dur!' },
    ],
  };
  get calm() { return this.profile === 'toddler'; }
  setup() {
    this.goalCount = { toddler: 15, child: 20, adult: 30 }[this.profile]; this.gems = 0; this.ending = false; this.progressVisible = false;
    this.lives = this.P.lives; this.duration = this.profile === 'adult' ? 120 : 0;
    this.R = { toddler: 92, child: 76, adult: 64 }[this.profile];
    this.rocks = []; for (let i = 0; i < ({ toddler: 7, child: 8, adult: 7 })[this.profile]; i++) this.addRock(true);
    this.phase = 'calm'; this.phaseAt = this.calm ? Infinity : 9; this.heat = 0; this.q = []; this.bubbles = []; this.embers = []; this.burnT = -9;
    for (let i = 0; i < 2; i++) this.addGem();
    this.later(.8, () => audio.say(this.calm ? 'Kayalara bas, parlayan kristalleri topla!' : 'Kristalleri topla! Lav kabarınca bir kayaya çık.', true));
  }
  get progress() { return this.gems / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  hudExtra() { return this.calm ? `💎 ${this.gems}` : '❤'.repeat(Math.max(0, this.lives)) + `  💎 ${this.gems}`; }
  endSub() { return `${this.gems} kristal toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  addRock(initial = false) {
    const r = this.R * (.9 + this.random() * .2);
    const p = findSpawn({ random: this.random, r: r * 1.05, bounds: BOUNDS, others: this.rocks.filter(k => !k.sink).map(k => ({ x: k.x, y: k.y, r: k.r })), feet: initial ? [] : this.feet(), minFoot: 0, minPrev: 0, gap: 40 });
    if (!p) return null;
    const k = { x: p.x, y: p.y, r, seed: 1 + Math.floor(this.random() * 12), born: initial ? -9 : this.time, sink: 0, rot: this.random() * TAU, gem: null, bob: 0 };
    this.rocks.push(k); return k;
  }
  addGem() {
    const free = this.rocks.filter(k => !k.gem && !k.sink && this.time - k.born > .5);
    if (!free.length) return;
    const k = free[Math.floor(this.random() * free.length)]; k.gem = { type: Math.floor(this.random() * GEMS.length), at: this.time };
  }
  rockAt(x, y, tol = 1) { let best = null, bd = 1e9; for (const k of this.rocks) { if (k.sink > .3) continue; const d = Math.hypot(x - k.x, y - k.y); if (d < k.r * tol && d < bd) { best = k; bd = d; } } return best; }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;   // hedefe ulaşıldı: bitiş ekranı gelene kadar yeni puan/söz yok
    const k = this.rockAt(ev.x, ev.y, ev.source === 'camera' ? 1.2 : 1);
    if (k) {
      k.bob = 1; audio.sfx.hop(3);
      if (k.gem) {
        const G = GEMS[k.gem.type]; k.gem = null; this.gems++; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2);
        audio.sfx.coin(1 + this.combo * .03); this.fx.sparkle(k.x, k.y - 20, G.c, 22); this.fx.ring(k.x, k.y, G.c, 20, 120, .5, 8); this.fx.pop(k.x, k.y - k.r - 20, '+10', G.c, 40);
        if (this.gems >= this.goalCount) { this.ending = true; audio.say('Bütün kristalleri topladın!', true); this.later(2, () => this.finish(true, 'KRİSTAL AVCISI!')); return true; }
        const st = Math.min(3, 1 + Math.floor(this.gems / (this.goalCount / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, this.calm ? 'Daha çok kristal!' : 'Lav daha sık kabarıyor!'); }
        this.later(.4 + this.random() * .8, () => this.addGem());
        if (this.calm && this.gems % 5 === 0) audio.say('Yaşasın! Çok kristal topladın!', true);
      }
      return true;
    }
    // lava basma: minikte zararsız kıvılcım; diğerlerinde kabarma dışında yalnız uyarı
    this.fx.burst(ev.x, ev.y, { n: 12, colors: ['#ffb04a', '#ff6a1a', '#ffe08a'], speed: 220, life: .6, size: 5, gravity: -60 });
    audio.sfx.sizzle();
    return true;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    // kabarma döngüsü: sakin -> uyarı (3 sn) -> kabarma (1.4 sn) -> yeni kayalar
    if (!this.calm) {
      if (this.phase === 'calm' && this.time >= this.phaseAt) { this.phase = 'warn'; this.phaseAt = this.time + 3; audio.sfx.rumble(3); audio.say('Lav kabarıyor! Bir kayaya çık! Üç, iki, bir!', true); }
      else if (this.phase === 'warn' && this.time >= this.phaseAt) { this.phase = 'surge'; this.phaseAt = this.time + 1.4; this.checkFeet(); audio.sfx.rumble(1.2); }
      else if (this.phase === 'surge' && this.time >= this.phaseAt) { this.phase = 'calm'; this.phaseAt = this.time + (this.profile === 'adult' ? 6 : 9) - (this.stage - 1) * 1.2; this.reshuffle(); }
    }
    const target = this.phase === 'warn' ? .35 + .35 * ((this.time * 2) % 1) : this.phase === 'surge' ? 1 : 0;
    this.heat += (target - this.heat) * Math.min(1, dt * 4);
    for (const k of this.rocks) { k.bob = Math.max(0, k.bob - dt * 3); if (k.sinkAt && this.time > k.sinkAt) k.sink = Math.min(1, k.sink + dt * 1.2); }
    this.rocks = this.rocks.filter(k => k.sink < 1);
    if (this.rocks.filter(k => !k.sink).length < 5) this.addRock();
    if (!this.rocks.some(k => k.gem)) this.addGem();
    this.fxStep(dt);
    if (this.duration && this.time >= this.duration) this.finish(this.gems >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  checkFeet() {
    // kabarma anında yere basan ayaklar kayada mı?
    const feet = this.feet().filter(f => f.grounded !== false);
    const burnt = feet.filter(f => !this.rockAt(f.x, f.y, 1.25));
    if (burnt.length && this.time - this.burnT > 2) {
      this.burnT = this.time; this.lives--; this.combo = 0; audio.sfx.hit(); this.flash('AYY, SICAK!', '#ffb3a8');
      for (const f of burnt) this.fx.burst(f.x, f.y, { n: 30, colors: ['#ffb04a', '#ff6a1a', '#ffe08a'], speed: 360, life: .8, size: 7, gravity: -100 });
      if (this.lives <= 0) { audio.say('Ayy! Lav değdi.', true); this.later(.6, () => this.finish(false, 'LAV KAZANDI!')); }
      else audio.say('Ayy, sıcak! Bir dahakine kayaya çık.', true);
    } else if (feet.length) { this.score += 15; audio.sfx.good(); this.fx.pop(640, 360, 'GÜVENDESİN! +15', '#ffe680', 46); audio.say('Güvendesin!', true); }
  }
  reshuffle() {
    // ayak altında olmayan 1-2 kaya batar, yenileri yükselir
    const feet = this.feet(), cand = this.rocks.filter(k => !k.sink && !k.sinkAt && !k.gem && !feet.some(f => Math.hypot(f.x - k.x, f.y - k.y) < k.r * 1.3));
    const n = Math.min(cand.length, 1 + (this.stage >= 2 ? 1 : 0));
    for (let i = 0; i < n; i++) { const k = cand.splice(Math.floor(this.random() * cand.length), 1)[0]; k.sinkAt = this.time; }
    for (let i = 0; i < n; i++) this.later(.6 + i * .3, () => this.addRock());
  }
  fxStep(dt) {
    if (Math.random() < dt * (3 + this.heat * 8)) { const x = 40 + Math.random() * (W - 80), y = 160 + Math.random() * (H - 180); if (!this.rockAt(x, y, 1.15)) this.bubbles.push({ x, y, r: 6 + Math.random() * 14, age: 0, life: .9 + Math.random() * .8 }); }
    for (const b of this.bubbles) b.age += dt; this.bubbles = this.bubbles.filter(b => b.age < b.life);
    if (Math.random() < dt * (6 + this.heat * 20)) this.embers.push({ x: Math.random() * W, y: H + 10, vx: (Math.random() - .5) * 20, vy: -40 - Math.random() * 60, age: 0, life: 3 + Math.random() * 3 });
    for (const e of this.embers) { e.age += dt; e.x += e.vx * dt + Math.sin(e.age * 3 + e.x) * .4; e.y += e.vy * dt; } this.embers = this.embers.filter(e => e.age < e.life);
  }
  idle(dt) { this.heat *= .95; this.fxStep(dt); }

  // ---------------------------------------------------------------- çizim
  draw(g, t) {
    const lc = renderLava(t * (1 + this.heat * .6), this.heat);
    if (lc) g.drawImage(lc, 0, 0, W, H); else { g.fillStyle = lg(g, 0, 0, W, H, ['#3a0a02', '#a82a06', '#3a0a02']); g.fillRect(0, 0, W, H); }
    // patlayan baloncuklar
    for (const b of this.bubbles) { const k = b.age / b.life; if (k < .8) { circle(g, b.x, b.y, b.r * (.4 + k * .7), rg(g, b.x - b.r * .3, b.y - b.r * .3, 1, b.x, b.y, b.r, ['#ffe7a0', '#ff8a2a', '#a82a06'])); } else { g.save(); g.globalAlpha = (1 - k) * 5; circle(g, b.x, b.y, b.r * (1 + (k - .8) * 6), null, '#ffd27a', 3); g.restore(); } }
    // kabarma parlaması
    if (this.heat > .02) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = this.heat * .35; g.fillStyle = '#ff6a1a'; g.fillRect(0, 0, W, H); g.restore(); }
    for (const k of this.rocks) this.drawRock(g, k, t);
    // kıvılcımlar
    g.save(); g.globalCompositeOperation = 'lighter'; for (const e of this.embers) { const k = e.age / e.life; glow(g, e.x, e.y, 6, '#ffb04a', (1 - k) * .8); } g.restore();
    vignette(g, .35, 340);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawRock(g, k, t) {
    const born = clamp((this.time - k.born) / .6, 0, 1), s = born * (1 - k.sink * .6), r = k.r * (.5 + .5 * s), sink = k.bob * 4;
    if (s <= 0) return;
    glow(g, k.x, k.y, r * 1.4, '#ff7a1a', .22 + this.heat * .4);
    softShadow(g, k.x, k.y + 6, r * .95, r * .8, .45 * s, 7, 10);
    const tex = bake('rock', 180, 180, { uA: [.17, .15, .14], uB: [.47, .43, .4], uMoss: 0, uWet: 0, uHot: .5, uFlat: 1, uRough: 1.3, uRelief: 1.6, uPits: 1, uDome: .5 }, null, 100 + k.seed);
    g.save(); g.globalAlpha = Math.min(1, s * 1.3); g.translate(k.x, k.y + sink); g.drawImage(tex, -r * 1.08, -r * 1.02, r * 2.16, r * 2.04); g.restore();
    if (k.sink > 0) { g.save(); g.globalAlpha = k.sink; g.globalCompositeOperation = 'lighter'; glow(g, k.x, k.y, r, '#ff8a2a', .9); g.restore(); }
    if (k.gem && born >= 1) this.drawGem(g, k.x, k.y - 8 + sink + Math.sin(t * 3 + k.seed) * 4, r * .34, GEMS[k.gem.type], t, clamp((this.time - k.gem.at) / .4, 0, 1));
    if (this.phase === 'warn' && !k.sink) { g.save(); g.strokeStyle = `rgba(255,255,255,${.4 + .4 * Math.sin(t * 12)})`; g.lineWidth = 5; g.setLineDash([14, 10]); g.beginPath(); g.ellipse(k.x, k.y, r * 1.05, r * .98, 0, 0, TAU); g.stroke(); g.restore(); }
  }
  drawGem(g, x, y, s, G, t, k) {
    s *= .4 + .6 * k; glow(g, x, y, s * 2.6, G.c, .55 + .2 * Math.sin(t * 4));
    const pts = [[0, -1.2], [.85, -.35], [.6, .9], [-.6, .9], [-.85, -.35]];
    g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.5) * .15);
    g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px * s, py * s) : g.moveTo(px * s, py * s)); g.closePath();
    g.fillStyle = lg(g, -s, -s, s, s, [shade(G.c, .5), G.c, G.d]); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(0, -1.2 * s); g.lineTo(.85 * s, -.35 * s); g.lineTo(0, -.1 * s); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(0, -.1 * s); g.lineTo(.6 * s, .9 * s); g.lineTo(-.6 * s, .9 * s); g.closePath(); g.fill();
    g.restore(); star(g, x + s * .5, y - s * .7, s * .3 * (.6 + .4 * Math.sin(t * 6)), '#ffffff', 4, .35);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104, warn = this.phase === 'warn' || this.phase === 'surge';
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, warn ? lg(g, 0, y0, 0, y0 + h, ['#fff0e0', '#ffc8a0']) : lg(g, 0, y0, 0, y0 + h, ['#fffaf0', '#f2e2d0']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, warn ? '#ff3a1a' : '#ff7a2a', 5);
    if (warn) { const n = Math.max(1, Math.ceil(this.phaseAt - this.time)); text(g, this.phase === 'surge' ? 'KAYADA KAL!' : `KAYAYA ÇIK! ${n}`, 640, y0 + h / 2, 46, '#8a1a0a', { stroke: null, shadowBlur: 0 }); }
    else { this.drawGem(g, x0 + 66, y0 + h / 2, 26, GEMS[Math.floor(t / 2) % GEMS.length], t, 1); text(g, 'KRİSTAL TOPLA', 680, y0 + 40, 36, '#5a2a0a', { stroke: null, shadowBlur: 0 }); text(g, `${this.gems} / ${this.goalCount}`, 680, y0 + 80, 30, '#8a4a1a', { stroke: null, shadowBlur: 0, weight: 700 }); }
  }
  drawIcon(g, x, y, s, t) {
    const lc = renderLava(t, 0); g.save(); g.beginPath(); g.ellipse(x, y, s * 1.35, s * .8, 0, 0, TAU); g.clip(); if (lc) g.drawImage(lc, x - s * 1.4, y - s * .9, s * 2.8, s * 1.8 * 1.0); else { g.fillStyle = '#c83a0a'; g.fill(); }
    for (const [dx, dy] of [[-.6, .1], [.5, -.1]]) circle(g, x + dx * s, y + dy * s, s * .3, rg(g, x + dx * s - 6, y + dy * s - 6, 2, x + dx * s, y + dy * s, s * .3, ['#6a5a52', '#2a2220']));
    g.restore(); this.drawGem(g, x + s * .5, y - s * .2, s * .14, GEMS[0], t, 1);
  }
}
register(Lava);
