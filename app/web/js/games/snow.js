// Kar Altında Kim Var? — zemini kalın bir kar örtüsü kaplar. Oyuncu yürüdükçe ayaklarının altındaki kar
// eriyip açılır, altındaki resim ortaya çıkar. Resmin çoğu açılınca saklanan hayvan canlanır, sesini çıkarır,
// adı söylenir; sonra yeniden kar yağar ve başka bir hayvan saklanır.
// Minik: geniş fırça, kaybetme yok. Çocuk: 3. etapta kar yeniden yağmaya başlar. Yetişkin: hep kar yağar, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, star, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const GX = 40, GY = 22;                    // açılma ölçümü ızgarası
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı'];

export class Snow extends Game {
  static meta = {
    id: 'snow', title: 'Kar Altında Kim Var?', tagline: 'Karın üstünde yürü, kar erisin: altında saklanan hayvanı bul!', category: 'Keşif',
    color: '#9ad8ff', music: 'calm', bpm: 92,
    tutorial: [
      { text: 'Karın üstünde yürü!', say: 'Her yeri kar kapladı. Karın üstünde yürü, ayağının altındaki kar erisin!' },
      { text: 'Altında kim saklanıyor?', say: 'Karın altında bir hayvan saklanıyor. Bakalım kim?' },
    ],
  };
  setup() {
    this.R = { toddler: 100, child: 82, adult: 70 }[this.profile];
    this.need = { toddler: .62, child: .74, adult: .8 }[this.profile];
    this.goalRounds = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.rounds = 0; this.q = []; this.ending = false; this.flakes = [];
    for (let i = 0; i < 140; i++) this.flakes.push({ x: Math.random() * W, y: Math.random() * H, z: .3 + Math.random() * .7, ph: Math.random() * TAU });
    this.order = [...ANIMALS].sort(() => this.random() - .5);
    this.newRound(true);
  }
  get progress() { return (this.rounds + Math.min(1, this.frac / this.need) * (this.phase === 'dig' ? 1 : 0)) / this.goalRounds; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.rounds} hayvan bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  get snowing() { return this.profile === 'adult' || (this.profile === 'child' && this.stage >= 3); }

  newRound(first = false) {
    this.animal = this.order[this.rounds % this.order.length];
    this.pos = { x: 420 + this.random() * 440, y: 400 + this.random() * 120 };
    this.grid = new Uint8Array(GX * GY); this.frac = 0; this.phase = first ? 'dig' : 'fall'; this.fallT = 0; this.hinted = false; this.revealT = 0;
    this.picture = null; this.makeCover(first ? 1 : 0);
    if (!first) this.later(1.6, () => { this.phase = 'dig'; audio.say(this.profile === 'toddler' ? 'Yine kar yağdı! Yürü yürü, kar erisin!' : 'Kar yağdı! Bu kez kim saklandı?', true); });
  }
  // kar örtüsü: soğuk tonlu kum dokusu + parıltılar + yumuşak tümsek gölgeleri
  static snowTex() {
    return layer('snow-tex', g => {
      // yumuşak kar: beyaz zemin + bulanıklaştırılmış kabartma (kum dokusunun taneleri silinir, yalnız rüzgâr dalgası kalır)
      g.fillStyle = '#f5f9fe'; g.fillRect(0, 0, W, H);
      g.save(); g.filter = 'blur(4px)'; g.globalCompositeOperation = 'multiply'; g.globalAlpha = .9;
      g.drawImage(bake('sand', W, H, { uA: [1, 1, 1], uB: [.84, .89, .97], uRipple: .25, uWet: .3, uRipDir: .4 }, null, 41), 0, 0, W, H); g.restore();
      let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, rx = 60 + r() * 140; const d = g.createRadialGradient(x - rx * .3, y - rx * .25, 0, x, y, rx); d.addColorStop(0, 'rgba(255,255,255,.35)'); d.addColorStop(.6, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(120,150,190,.16)'); g.fillStyle = d; g.beginPath(); g.ellipse(x, y, rx, rx * .6, 0, 0, TAU); g.fill(); }
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${.4 + r() * .6})`; const s = .6 + r() * 1.4; g.fillRect(r() * W, r() * H, s, s); }
    });
  }
  makeCover(alpha) {
    if (!this.cover) { this.cover = document.createElement('canvas'); this.cover.width = W; this.cover.height = H; }
    const c = this.cover.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
    c.globalAlpha = alpha; c.drawImage(Snow.snowTex(), 0, 0); c.globalAlpha = 1;
  }
  scene() {
    if (this.picture) return this.picture;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.drawImage(bake('grass', W, H, { uA: [.2, .42, .12], uB: [.5, .72, .28], uSoil: [.24, .18, .1], uStripe: 0, uStripeW: 160, uDry: .15, uDensity: 1.1 }, null, 52), 0, 0, W, H);
    // çiçekler ve kardan nemli koyu lekeler
    let sd = 11 + this.rounds * 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H; if (Math.hypot(x - this.pos.x, y - this.pos.y) < 170) continue; const col = ['#fbfaf4', '#ffd23a', '#d890f0', '#ff9ab0'][i % 4];
      for (let p = 0; p < 6; p++) { const a = p / 6 * TAU; ellipse(g, x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4.6, 2.4, col, a); } circle(g, x, y, 3, '#e8a010'); }
    g.globalAlpha = .22; g.drawImage(bake('leafshade', W, H, {}, null, 23), 0, 0, W, H); g.globalAlpha = 1;
    this.picture = c; return c;
  }
  clearAt(x, y, R) {
    const c = this.cover.getContext('2d'); c.globalCompositeOperation = 'destination-out';
    const d = c.createRadialGradient(x, y, R * .45, x, y, R); d.addColorStop(0, 'rgba(0,0,0,1)'); d.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = d; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
    const cw = W / GX, ch = H / GY; let n = 0;
    for (let j = Math.max(0, Math.floor((y - R) / ch)); j <= Math.min(GY - 1, Math.floor((y + R) / ch)); j++)
      for (let i = Math.max(0, Math.floor((x - R) / cw)); i <= Math.min(GX - 1, Math.floor((x + R) / cw)); i++)
        if (!this.grid[j * GX + i] && Math.hypot((i + .5) * cw - x, (j + .5) * ch - y) < R * .78) { this.grid[j * GX + i] = 1; n++; }
    if (n) { this.frac = this.grid.reduce((a, b) => a + b, 0) / (GX * GY); }
    return n;
  }
  // yağan kar: rastgele küçük alanları yeniden örter
  refill() {
    const tex = Snow.snowTex(), c = this.cover.getContext('2d');
    const x = Math.random() * W, y = Math.random() * H, R = 50 + Math.random() * 40;
    c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.clip(); c.globalAlpha = .55; c.drawImage(tex, 0, 0); c.restore();
    const cw = W / GX, ch = H / GY;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) if (this.grid[j * GX + i] && Math.hypot((i + .5) * cw - x, (j + .5) * ch - y) < R * .6) this.grid[j * GX + i] = 0;
    this.frac = this.grid.reduce((a, b) => a + b, 0) / (GX * GY);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.phase === 'fall') { this.fallT += dt; this.makeCover(Math.min(1, this.fallT / 1.4)); }
    if (this.phase === 'reveal') this.revealT += dt;
    if (this.phase === 'dig') {
      if (this.snowing && Math.random() < dt * (this.profile === 'adult' ? 2.2 : 1.2)) this.refill();
      if (!this.hinted && this.frac > this.need * .5) { this.hinted = true; audio.say(this.profile === 'toddler' ? `Bir şey görünüyor! ${this.animal.snd}!` : 'Bir şey görünüyor! Kim saklanıyor acaba?', true); }
      if (this.frac >= this.need) this.found();
    }
    if (this.duration && this.time >= this.duration) this.finish(this.rounds >= Math.ceil(this.goalRounds * .6), 'SÜRE BİTTİ!');
  }
  found() {
    this.phase = 'reveal'; this.revealT = 0; this.rounds++; this.score += 100; this.hits++;
    const a = this.animal; audio.sfx.cheer(); audio.sfx.animal(a.id);
    this.fx.confetti(this.pos.x, this.pos.y - 80, ['#ffffff', '#9ad8ff', '#ffe27a', a.c], 50);
    this.fx.pop(this.pos.x, this.pos.y - 190, a.name, '#ffffff', 56);
    const last = this.rounds >= this.goalRounds;
    audio.say(`${a.snd}! Kar altında ${a.nom.toLocaleLowerCase('tr-TR')} varmış!` + (last ? '' : ` ${NUM[this.rounds] || this.rounds} hayvan bulduk.`), true);
    if (last) { this.ending = true; this.later(3.2, () => this.finish(true, 'KAR KAŞİFİ!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.rounds / (this.goalRounds / 3)));
    if (st !== this.stage) this.later(2.6, () => { this.stage = st; this.showBanner(`ETAP ${st}`, this.snowing ? 'Dikkat, kar yağmaya başladı!' : 'Daha çok kar!'); });
    this.later(3.6, () => this.newRound());
  }
  touch(ev) {
    if (this.status !== 'running' || (ev.kind !== 'down' && ev.kind !== 'move')) return false;
    if (this.phase !== 'dig' || this.ending) return true;
    const R = this.R * (ev.source === 'camera' ? 1.1 : 1);
    if (this.clearAt(ev.x, ev.y, R) > 0) {
      this.score += 1;
      if (ev.kind === 'down') { audio.sfx.soft(); this.fx.burst(ev.x, ev.y, { n: 10, colors: ['#ffffff', '#e4f2ff', '#cfe6ff'], speed: 200, life: .7, size: 5, gravity: 220, dir: -Math.PI / 2, spread: 2.6 }); }
    }
    return true;
  }

  draw(g, t) {
    g.drawImage(this.scene(), 0, 0);
    // hayvan: açığa çıkınca sevinçle zıplar
    const a = this.animal, mood = this.phase === 'reveal' ? this.revealT * 1.6 : 0;
    drawAnimal(g, { id: a.id, moving: false, dir: 1 }, this.pos.x, this.pos.y, this.profile === 'toddler' ? 2.3 : 2, t, mood);
    if (this.phase === 'reveal') glow(g, this.pos.x, this.pos.y - 60, 260, '#fff6c0', .25 * Math.max(0, 1 - this.revealT / 2));
    // kar örtüsü + kar kenarında hafif gölge (kalınlık hissi)
    const fade = this.phase === 'reveal' ? clamp(1 - this.revealT / 1.2, 0, 1) : 1;
    if (fade > 0) {
      g.save(); g.globalAlpha = fade * .45; g.filter = 'blur(7px) brightness(0.45)'; g.drawImage(this.cover, 3, 8); g.restore();
      g.globalAlpha = fade; g.drawImage(this.cover, 0, 0); g.globalAlpha = 1;
    }
    // yağan kar taneleri
    const falling = this.phase === 'fall' || this.snowing;
    g.save(); g.fillStyle = '#ffffff';
    for (const f of this.flakes) {
      const sp = falling ? 70 : 18, x = (f.x + Math.sin(t * .8 + f.ph) * 22 * f.z + 2000) % W, y = (f.y + t * sp * f.z) % H;
      g.globalAlpha = (falling ? .85 : .35) * f.z; g.beginPath(); g.arc(x, y, 1.4 + f.z * 2.6, 0, TAU); g.fill();
    }
    g.restore();
    vignette(g, .2, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#ffffff', '#dceefc']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#7ab8e8', 5);
    const shown = this.phase === 'reveal';
    g.save(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.fillStyle = rg(g, x0 + 50, y0 + 40, 4, x0 + 62, y0 + h / 2, 42, shown ? ['#c8f0a0', '#5a9a3a'] : ['#ffffff', '#a8c8e8']); g.fill(); g.clip();
    if (shown) drawAnimal(g, { id: this.animal.id, moving: false, dir: 1 }, x0 + 62, y0 + h / 2 + 4, .3, t, 0);
    else text(g, '?', x0 + 62, y0 + h / 2 + 2, 52, '#5a8ab8', { stroke: null, shadowBlur: 0 });
    g.restore();
    text(g, shown ? this.animal.name : 'KİM SAKLANIYOR?', 702, y0 + 38, shown ? 36 : 27, '#1a3a5a', { stroke: null, shadowBlur: 0 });
    // açılma çubuğu
    const p = shown ? 1 : clamp(this.frac / this.need, 0, 1), bx = 560, by = y0 + 66, bw = 280;
    rrect(g, bx, by, bw, 18, 9, 'rgba(90,140,190,.25)'); if (p > .02) rrect(g, bx, by, bw * p, 18, 9, lg(g, bx, 0, bx + bw, 0, ['#7ad0ff', '#4a90e0']));
    for (let i = 0; i < this.goalRounds; i++) circle(g, 640 + (i - (this.goalRounds - 1) / 2) * 30, y0 + h + 20, 10, i < this.rounds ? '#ffd24a' : 'rgba(255,255,255,.55)', i < this.rounds ? '#a8780a' : 'rgba(0,40,80,.3)', 2);
  }
  drawIcon(g, x, y, s, t) {
    g.save(); g.beginPath(); g.arc(x, y, s * 1.2, 0, TAU); g.clip();
    g.fillStyle = '#5a9a3a'; g.fillRect(x - s * 1.3, y - s * 1.3, s * 2.6, s * 2.6);
    drawAnimal(g, { id: 'rabbit', moving: false, dir: 1 }, x, y + s * .2, s / 110, t, 0);
    g.fillStyle = 'rgba(240,248,255,.92)'; g.beginPath(); g.moveTo(x - s * 1.3, y - s * .1); g.quadraticCurveTo(x, y - s * .5, x + s * 1.3, y + s * .2); g.lineTo(x + s * 1.3, y - s * 1.3); g.lineTo(x - s * 1.3, y - s * 1.3); g.fill();
    g.restore();
  }
}
register(Snow);
