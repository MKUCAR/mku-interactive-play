// Balon Adası — rüzgârla süzülen hacimli balonlar, altın bonus, 24 hedef / 3 etap.
// Patlayan balon 0.2–0.6 sn sonra FARKLI, güvenli bir yerde doğar (ayak altında değil, çakışmasız).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn, easeOutBack, easeOutElastic } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, shadow, text, layer, noiseTexture, star, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';
import { bake, softShadow, Water, depthMap } from '../core/realism.js';

const COLORS = ['#ff4f6d', '#2fb6ff', '#5ee07a', '#ffcf3a', '#a878ff', '#ff8a3d', '#ff6fd0', '#3de0d0'];
const BOUNDS = { x0: 40, y0: 110, x1: W - 40, y1: H - 30 };

export class Bubbles extends Game {
  static meta = {
    id: 'bubbles', title: 'Balon Adası', tagline: 'Süzülen balonlara bas, patlat! Altın balonlar bonus verir.', category: 'Keşif',
    color: '#2fb6ff', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Balonun üstüne bas ve patlat!', say: 'Balonun üstüne bas ve patlat!' },
      { text: 'Patlayan balon başka bir yerde yeniden çıkar.', say: 'Patlayan balon adanın başka bir yerinde yeniden çıkar. Etrafına bak!' },
      { text: 'Altın balon üç kat puan!', say: 'Altın balonu yakalarsan üç kat puan kazanırsın.' },
    ],
  };
  setup() {
    this.goalCount = 24; this.stages = 3; this.balloons = []; this.pending = []; this.serial = 0;
    this.count = { toddler: 4, child: 5, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0;
    this.wind = { a: this.random() * TAU, s: 14 }; this.gust = 0; this.lastPos = [];
    this.spawnLog = [];
    for (let i = 0; i < this.count; i++) this.spawn(null, true);
  }
  get free() { return this.profile === 'toddler'; }
  get progress() { return this.free ? (this.hits % 8) / 8 : this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  hudExtra() { return this.free ? `🎈 ${this.hits}` : ''; }
  radius() { const base = { toddler: 86, child: 72, adult: 60 }[this.profile]; return base * (this.stage === 3 && this.profile === 'adult' ? .9 : 1); }
  spawn(prev = null, initial = false) {
    const r = this.radius() * (0.9 + this.random() * .2);
    const feet = this.feet();
    const p = findSpawn({ random: this.random, r: r * 1.05, bounds: BOUNDS, others: this.balloons.map(b => ({ x: b.x, y: b.y, r: b.r })), feet, prev, minPrev: 300, minFoot: 200, maxFoot: 650 });
    if (!p) return false;
    const gold = !initial && this.random() < (this.stage === 1 ? .12 : .18);
    const b = { id: ++this.serial, x: p.x, y: p.y, r, color: gold ? '#ffd24a' : COLORS[Math.floor(this.random() * COLORS.length)], gold, born: initial ? -1 : this.time, phase: this.random() * TAU, vx: 0, vy: 0, sway: this.random() * TAU, popped: false };
    this.balloons.push(b);
    this.spawnLog.push({ x: p.x, y: p.y, prev, feet: feet.map(f => ({ x: f.x, y: f.y })) });
    if (this.spawnLog.length > 400) this.spawnLog.shift();
    return true;
  }
  update(dt) {
    // rüzgâr yavaş döner, 2. etapta esintiler
    this.wind.a += dt * .08;
    const sp = { toddler: 10, child: 18, adult: 30 }[this.profile] * (1 + (this.stage - 1) * .35);
    this.gust = Math.max(0, this.gust - dt * .4); if (this.stage >= 2 && this.random() < dt * .08) { this.gust = 1; audio.sfx.whoosh(); }
    const wx = Math.cos(this.wind.a) * sp * (1 + this.gust * 1.5), wy = Math.sin(this.wind.a) * sp * .6 * (1 + this.gust);
    for (const b of this.balloons) {
      const age = this.time - b.born;
      const tx = wx + Math.sin(this.time * .7 + b.phase) * 14, ty = wy + Math.cos(this.time * .5 + b.phase) * 10;
      b.vx += (tx - b.vx) * Math.min(1, dt * 1.5); b.vy += (ty - b.vy) * Math.min(1, dt * 1.5);
      if (age > .3) { b.x += b.vx * dt; b.y += b.vy * dt; }
      // yumuşak sınır
      if (b.x < BOUNDS.x0 + b.r) { b.x = BOUNDS.x0 + b.r; b.vx = Math.abs(b.vx); }
      if (b.x > BOUNDS.x1 - b.r) { b.x = BOUNDS.x1 - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < BOUNDS.y0 + b.r) { b.y = BOUNDS.y0 + b.r; b.vy = Math.abs(b.vy); }
      if (b.y > BOUNDS.y1 - b.r) { b.y = BOUNDS.y1 - b.r; b.vy = -Math.abs(b.vy); }
    }
    // çakışma ayrıştırma
    for (let i = 0; i < this.balloons.length; i++) for (let j = i + 1; j < this.balloons.length; j++) {
      const a = this.balloons[i], c = this.balloons[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1, min = a.r + c.r + 14;
      if (d < min) { const push = (min - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push; }
    }
    // gecikmeli yeniden doğma
    for (const q of this.pending.filter(q => q.at <= this.time)) {
      if (this.spawn(q.prev)) this.pending.splice(this.pending.indexOf(q), 1); else q.at = this.time + .15;
    }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goalCount * .66, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    // minik: ayağını sürüyerek balona giren çocuk da patlatır (yalnız kamera, hareket olayıyla)
    if (ev.kind !== 'down' && !(ev.kind === 'move' && ev.source === 'camera' && this.profile === 'toddler')) return false;
    const tol = ev.source === 'camera' ? (this.profile === 'toddler' ? 1.5 : this.profile === 'child' ? 1.3 : 1.15) : 1.05;
    let best = null, bd = 1e9;
    for (const b of this.balloons) { const d = Math.hypot(ev.x - b.x, ev.y - b.y + 10); if (d < b.r * tol && d < bd && this.time - b.born > .25) { best = b; bd = d; } }
    if (!best) return false;
    this.popBalloon(best);
    return true;
  }
  popBalloon(b) {
    this.balloons = this.balloons.filter(x => x !== b);
    const pts = b.gold ? 30 : 10; this.score += pts + Math.min(10, this.combo * 2); this.hits++; this.combo++;
    audio.sfx.pop(b.gold ? 1.3 : 0.8 + 70 / b.r * .3); if (b.gold) audio.sfx.coin(1.2);
    this.fx.burst(b.x, b.y, { n: 22, colors: [b.color, shade(b.color, .4), '#ffffff'], speed: 520, life: .7, size: 8, gravity: 300, kind: 'confetti' });
    this.fx.ring(b.x, b.y, b.gold ? '#fff2a0' : '#ffffff', b.r * .5, b.r * 2.2, .5, 12);
    if (b.gold) this.fx.sparkle(b.x, b.y, '#ffe680', 20);
    this.fx.pop(b.x, b.y - b.r, `+${pts}`, b.gold ? '#ffe680' : '#ffffff', b.gold ? 56 : 44);
    this.pending.push({ prev: { x: b.x, y: b.y }, at: this.time + .2 + this.random() * .4 });
    this.emit('pop', { x: b.x, y: b.y, gold: b.gold });
    if (this.combo > 0 && this.combo % 5 === 0) { this.flash(['SÜPER!', 'HARİKA!', 'MUHTEŞEM!'][Math.floor(this.random() * 3)], '#ffe680'); audio.sfx.good(); }
    if (this.free) { if (this.hits % 8 === 0) { this.showBanner('YAŞASIN!', `${this.hits} balon patlattın`); this.fx.confetti(640, 200, COLORS, 60); audio.say('Yaşasın! Çok güzel!'); } return; }
    const per = this.goalCount / this.stages, st = Math.min(this.stages, 1 + Math.floor(this.hits / per));
    if (this.hits >= this.goalCount) { this.finish(true, 'ADA KURTARILDI!'); return; }
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, st === 2 ? 'Rüzgâr esiyor!' : 'Altın balonlar çoğaldı!'); audio.say(st === 2 ? 'Etap iki! Rüzgâr esiyor, balonları takip et.' : 'Son etap! Altın balonları kaçırma.'); audio.sfx.good(); }
  }
  idle(dt) { this.update?.call(this, dt * .4); }
  endSub() { return `${this.hits} balon · ${this.balloons.filter(b => b.gold).length ? '' : ''}${Math.round(this.time)} sn`; }

  // ----------------------------------------------------------------- çizim
  static bg() {
    return layer('bubbles-bg2', g => {
      // sığ tropik deniz: kumlu taban üzerinde su bir kez pişirilir (kırılma, kostik, derinlik soğurması)
      const E = (x, y) => Math.hypot((x - 640) / 660, (y - 395) / 330);
      const sea = new Water({ deep: [0, .26, .44], shallow: [.1, .64, .7], skyA: [.6, .8, .9], skyB: [.92, .97, 1], murk: 1.05, caus: .6, wind: .38, refract: 22 });
      const wc = sea.render(bake('sand', W, H, { uA: [.86, .78, .6], uB: [.62, .52, .38], uRipple: 1, uWet: .6, uRipDir: .9 }, null, 8), depthMap((x, y) => clamp((E(x, y) - .97) * 2.2, 0, 1)), 2); sea.dispose();
      if (wc) g.drawImage(wc, 0, 0, W, H); else { g.fillStyle = lg(g, 0, 0, W, H, ['#0aa4c4', '#0b7fb0', '#0a5f93']); g.fillRect(0, 0, W, H); }
      // kumsal adası (oyun alanı)
      g.save(); g.beginPath(); g.ellipse(640, 395, 660, 330, 0, 0, TAU); g.clip();
      g.drawImage(bake('sand', W, H, { uA: [.95, .86, .66], uB: [.72, .6, .44], uRipple: .75, uWet: 0, uRipDir: .5 }, null, 6), 0, 0, W, H);
      g.translate(640, 395); g.scale(1, .5); const wet = g.createRadialGradient(0, 0, 560, 0, 0, 662); wet.addColorStop(0, 'rgba(110,80,40,0)'); wet.addColorStop(.7, 'rgba(110,80,40,.18)'); wet.addColorStop(1, 'rgba(90,64,34,.45)'); g.fillStyle = wet; g.fillRect(-700, -700, 1400, 1400);
      g.restore();
      // ıslak kum + köpük halkası
      g.lineWidth = 18; g.strokeStyle = 'rgba(190,150,100,.35)'; g.beginPath(); g.ellipse(640, 395, 660, 330, 0, 0, TAU); g.stroke();
      // deniz kabukları ve taşlar
      const r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
      for (let i = 0; i < 40; i++) {
        const a = r() * TAU, rr = .78 + r() * .2, x = 640 + Math.cos(a) * 660 * rr, y = 395 + Math.sin(a) * 330 * rr;
        if (i % 3 === 0) { g.save(); g.translate(x, y); g.rotate(r() * TAU); ellipse(g, 0, 0, 10, 8, ['#fff1e6', '#ffd3c4', '#f5e0b5'][i % 3]); g.strokeStyle = 'rgba(150,100,80,.5)'; g.lineWidth = 1.4; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(0, 7); g.lineTo(k * 3, -7); g.stroke(); } g.restore(); }
        else { const w = 18 + r() * 16; softShadow(g, x + 2, y + 3, w * .5, w * .32, .3, 3, 4); g.drawImage(bake('rock', 72, 72, { uA: [.5, .48, .44], uB: [.78, .75, .68], uMoss: 0, uWet: .25, uHot: 0, uFlat: .9, uRough: .8, uDome: .4 }, null, 30 + i % 6), x - w / 2, y - w * .4, w, w * .8); }
      }
      // köşelerde palmiye yaprakları (gölge değil, gerçek yaprak; oyun alanını kapatmaz)
      const palm = (cx, cy, rot, s) => { g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(s, s); for (let k = 0; k < 7; k++) { g.save(); g.rotate(k * .55 - 1.6); const gr = lg(g, 0, 0, 0, -220, ['#1f6b34', '#3e9c45', '#7bcf5a']); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-46, -120, 0, -230); g.quadraticCurveTo(46, -120, 0, 0); g.fill(); g.strokeStyle = 'rgba(20,60,20,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-4, -120, 0, -226); g.stroke(); g.restore(); } circle(g, 0, 0, 20, '#6b4a2a'); g.restore(); };
      palm(-20, -20, 2.4, .9); palm(W + 20, -10, -2.4, .85); palm(-30, H + 20, .8, .9); palm(W + 30, H + 30, -.8, .95);
      vignette(g, .35, 320);
    });
  }
  draw(g, t) {
    g.drawImage(Bubbles.bg(), 0, 0);
    // dalga parıltısı (deniz kenarı)
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .25;
    for (let i = 0; i < 3; i++) { g.strokeStyle = '#e6fffb'; g.lineWidth = 3; g.beginPath(); g.ellipse(640, 395, 672 + i * 16 + Math.sin(t * 1.3 + i) * 6, 338 + i * 9 + Math.sin(t * 1.3 + i) * 4, 0, 0, TAU); g.stroke(); }
    g.restore();
    // rüzgâr çizgileri
    if (this.status === 'running') {
      g.save(); g.globalAlpha = .18 + this.gust * .3; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const ph = (t * .25 + i / 9) % 1, x = (i * 173 + t * 120) % (W + 200) - 100, y = 140 + (i * 97) % 520; g.globalAlpha = (.12 + this.gust * .25) * Math.sin(ph * Math.PI); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 50, y - 12, x + 110, y); g.stroke(); }
      g.restore();
    }
    const sorted = [...this.balloons].sort((a, b) => a.y - b.y);
    for (const b of sorted) this.drawBalloonShadow(g, b, t);
    for (const b of sorted) this.drawBalloon(g, b, t);
  }
  drawBalloonShadow(g, b, t) {
    const age = this.time - b.born, s = clamp(age / .45, 0, 1), lift = 34 + Math.sin(t * 2 + b.phase) * 6;
    shadow(g, b.x + 22, b.y + b.r * .55 + lift * .4, b.r * .85 * s, b.r * .36 * s, .32);
  }
  drawBalloon(g, b, t, sc = 1) {
    const age = this.time - b.born, s = easeOutElastic(clamp(age / .6, 0, 1)) * sc;
    if (s <= .01) return;
    const bob = Math.sin(t * 2 + b.phase) * 6, x = b.x, y = b.y - 20 + bob, r = b.r * s;
    g.save();
    // ip
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y + r * 1.08);
    for (let k = 1; k <= 6; k++) g.lineTo(x + Math.sin(t * 3 + b.sway + k * .9) * 7 * k / 6, y + r * 1.08 + k * 13 * s);
    g.stroke();
    if (b.gold) glow(g, x, y, r * 1.9, '#ffd24a', .45 + .2 * Math.sin(t * 5));
    // gövde (hafif oval, alt sivri)
    g.translate(x, y); g.rotate(Math.sin(t * 1.4 + b.phase) * .08);
    const body = rg(g, -r * .35, -r * .42, r * .08, 0, 0, r * 1.2, [[0, shade(b.color, .55)], [.35, b.color], [.85, shade(b.color, -.35)], [1, shade(b.color, -.55)]]);
    g.beginPath(); g.moveTo(0, r * 1.05);
    g.bezierCurveTo(-r * .55, r * .95, -r * 1.02, r * .35, -r * .98, -r * .12);
    g.bezierCurveTo(-r * .95, -r * .82, -r * .45, -r * 1.12, 0, -r * 1.12);
    g.bezierCurveTo(r * .45, -r * 1.12, r * .95, -r * .82, r * .98, -r * .12);
    g.bezierCurveTo(r * 1.02, r * .35, r * .55, r * .95, 0, r * 1.05); g.closePath();
    g.fillStyle = body; g.fill();
    // kenar ışığı
    g.save(); g.clip(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35;
    g.fillStyle = rg(g, r * .6, r * .5, r * .1, r * .6, r * .5, r * .9, ['#ffffff55', '#ffffff00']); g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4); g.restore();
    // parlama
    ellipse(g, -r * .38, -r * .5, r * .2, r * .32, 'rgba(255,255,255,.75)', -.5);
    ellipse(g, -r * .18, -r * .82, r * .07, r * .07, 'rgba(255,255,255,.85)');
    // düğüm
    g.fillStyle = shade(b.color, -.35); g.beginPath(); g.moveTo(-r * .1, r * 1.12); g.lineTo(r * .1, r * 1.12); g.lineTo(0, r * 1.0); g.closePath(); g.fill();
    if (b.gold) { star(g, 0, -r * .05, r * .34, '#fff7c2', 5, .45); }
    g.restore();
  }
  drawIcon(g, x, y, s, t) { this.drawBalloon(g, { x: x - 50, y, r: s * .42, color: '#ff4f6d', born: -9, phase: 0, sway: 0 }, t, 1); this.drawBalloon(g, { x: x + 55, y: y + 20, r: s * .38, color: '#2fb6ff', born: -9, phase: 1, sway: 1 }, t, 1); }
  drawTutorial(g, t, i, k) {
    // gösterim eli/ayak izi animasyonu
    const b = this.balloons[0]; if (!b) return;
    const fx = b.x + (1 - Math.min(1, k * 2)) * 180, fy = b.y + 60 + (1 - Math.min(1, k * 2)) * 80;
    g.save(); g.globalAlpha = .9; ellipse(g, fx, fy, 26, 44, 'rgba(255,255,255,.85)', -.3); circle(g, fx - 8, fy - 46, 8, 'rgba(255,255,255,.85)'); g.restore();
    if (k > .5 && k < .55 && !this._tutPop) { this._tutPop = true; this.fx.ring(b.x, b.y, '#fff', 20, 140); audio.sfx.pop(); }
    if (k < .5) this._tutPop = false;
  }
}
register(Bubbles);
