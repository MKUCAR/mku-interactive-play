// Arı Bahçesi — toprakta kapalı tomurcuklar. Tomurcuğa bas: yapraklarını açar, çiçek olur; arılar ve kelebekler
// açan çiçeklere konar, arı her çiçekten bal toplayıp kovanına götürür. Bahçe çiçeklenince kovan bal dolar.
// Minik: her tomurcuk tek basışla açar. Çocuk: 2. etaptan sonra ses bir renk ister ("Mor çiçeği aç!").
// Yetişkin: renk isteği, solmaya başlayan çiçekler (sulamak için tekrar bas), süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const FL = [
  { id: 'red', name: 'KIRMIZI', acc: 'Kırmızı', c: '#e8302a' }, { id: 'yellow', name: 'SARI', acc: 'Sarı', c: '#ffcc1a' },
  { id: 'purple', name: 'MOR', acc: 'Mor', c: '#9a4ad8' }, { id: 'pink', name: 'PEMBE', acc: 'Pembe', c: '#ff7ab0' },
  { id: 'white', name: 'BEYAZ', acc: 'Beyaz', c: '#f4f0f8' }, { id: 'blue', name: 'MAVİ', acc: 'Mavi', c: '#4a8ae8' },
];
const HIVE = { x: 1170, y: 250 };
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki', 'On üç', 'On dört', 'On beş', 'On altı', 'On yedi', 'On sekiz', 'On dokuz', 'Yirmi', 'Yirmi bir', 'Yirmi iki'];

function flower(g, x, y, s, k, open, t, ph) {
  // k: renk, open: 0 tomurcuk .. 1 açık
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(g, 4, 8, 44 * (.4 + .6 * open), 16 * (.4 + .6 * open), .35, 4, 6);
  // yapraklar (yeşil)
  for (const a of [.9, 2.4, 4.1, 5.5]) { g.save(); g.rotate(a + Math.sin(t + ph) * .05); const d = g.createLinearGradient(0, 0, 46, 0); d.addColorStop(0, '#3a8a2a'); d.addColorStop(1, '#6ac04a'); g.fillStyle = d; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(24, -14, 48, 0); g.quadraticCurveTo(24, 14, 0, 0); g.fill(); g.restore(); }
  if (open < .05) { // kapalı tomurcuk
    const d = g.createRadialGradient(-5, -6, 2, 0, 0, 18); d.addColorStop(0, '#9ad86a'); d.addColorStop(1, '#3a7a22'); g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, 15, 17, 0, 0, TAU); g.fill();
    g.fillStyle = k.c; g.beginPath(); g.ellipse(0, -9, 7, 8, 0, 0, TAU); g.fill();
    g.restore(); return;
  }
  const n = 8, R = 16 + 26 * open;
  for (let i = 0; i < n; i++) { const a = i / n * TAU + ph + Math.sin(t * 1.5 + ph) * .03; g.save(); g.rotate(a);
    const d = g.createLinearGradient(0, 0, R, 0); d.addColorStop(0, shade(k.c, -.25)); d.addColorStop(.6, k.c); d.addColorStop(1, shade(k.c, .3)); g.fillStyle = d;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(R * .3, -R * .42 * open, R * .95, -R * .32, R, 0); g.bezierCurveTo(R * .95, R * .32, R * .3, R * .42 * open, 0, 0); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(4, 0); g.lineTo(R * .8, 0); g.stroke(); g.restore(); }
  circle(g, 0, 0, 9 * open + 3, rg(g, -3, -3, 1, 0, 0, 12, ['#fff2a0', '#f0a810', '#a86a08']));
  for (let i = 0; i < 8; i++) circle(g, Math.cos(i * 2.4) * 5 * open, Math.sin(i * 2.4) * 5 * open, 1.4, '#7a4a08');
  g.restore();
}
function bee(g, x, y, s, t, dir) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  ellipse(g, 0, 26, 14, 4, 'rgba(0,0,0,.18)');
  const fl = Math.sin(t * 60) * .5;
  g.fillStyle = 'rgba(230,245,255,.6)'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(-2, -12, 9, 14, k * (.6 + fl), 0, TAU); g.fill(); }
  g.save(); g.beginPath(); g.ellipse(0, 0, 15, 11, 0, 0, TAU); g.clip(); g.fillStyle = rg(g, -4, -4, 1, 0, 0, 16, ['#fff07a', '#ffc81a', '#c88a08']); g.fillRect(-16, -12, 32, 24); g.fillStyle = '#2a1a08'; for (const sx of [-6, 3]) g.fillRect(sx, -12, 5, 24); g.restore();
  circle(g, 14, -1, 7, '#2a1a08'); circle(g, 16, -3, 2, '#ffffff');
  g.restore();
}
function butterfly(g, x, y, s, t, c, ph) {
  const f = Math.abs(Math.sin(t * 9 + ph));
  g.save(); g.translate(x, y); g.scale(s, s);
  for (const k of [-1, 1]) { g.save(); g.scale(k * (.25 + .75 * f), 1); const d = g.createRadialGradient(10, -6, 2, 10, -4, 22); d.addColorStop(0, shade(c, .4)); d.addColorStop(1, c); g.fillStyle = d; g.beginPath(); g.ellipse(12, -8, 14, 11, -.4, 0, TAU); g.fill(); g.beginPath(); g.ellipse(9, 8, 9, 8, .4, 0, TAU); g.fill(); circle(g, 14, -9, 3, 'rgba(255,255,255,.6)'); g.restore(); }
  ellipse(g, 0, 0, 2.6, 12, '#2a1a12');
  g.restore();
}

export class Garden extends Game {
  static meta = {
    id: 'garden', title: 'Arı Bahçesi', tagline: 'Tomurcuklara bas, çiçekler açsın! Arılar bal toplasın.', category: 'Keşif',
    color: '#ffcc1a', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Tomurcuğa bas, çiçek açsın!', say: 'Bahçede kapalı tomurcuklar var. Tomurcuğa bas, çiçek açsın!' },
      { text: 'Arılar bal toplar', say: 'Çiçek açınca arılar gelir ve bal toplar. Kovanı bal dolduralım!' },
    ],
  };
  setup() {
    this.goalCount = { toddler: 10, child: 16, adult: 22 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.S = { toddler: 1.35, child: 1.1, adult: .95 }[this.profile];
    const cols = { toddler: 4, child: 5, adult: 6 }[this.profile], rows = 3;
    this.flowers = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) this.flowers.push({ x: 170 + (i + .5) * (860 / cols) + (this.random() - .5) * 50 + (j % 2) * 30, y: 280 + j * 150 + (this.random() - .5) * 30, k: FL[Math.floor(this.random() * FL.length)], open: 0, opening: false, wilt: 0, ph: this.random() * 6, t: 0 });
    this.bees = [{ x: HIVE.x, y: HIVE.y, tx: 640, ty: 400, carry: 0, wait: 0 }, { x: HIVE.x, y: HIVE.y, tx: 400, ty: 300, carry: 0, wait: 1.5 }];
    this.flies = [0, 1, 2].map(i => ({ x: 300 + i * 300, y: 300, c: ['#ff8a1a', '#4ac8f0', '#ff6ab0'][i], ph: i * 2 }));
    this.honey = 0; this.q = []; this.ending = false; this.want = null; this.talkT = -9; this.wantAt = 0;
    this.later(.4, () => audio.say(this.profile === 'toddler' ? 'Tomurcuklara bas! Çiçekler açsın!' : 'Tomurcuklara bas, bahçeyi çiçeklendir!', true));
  }
  get progress() { return this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} çiçek açtı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  get asking() { return this.profile === 'adult' || (this.profile === 'child' && this.stage >= 2); }
  pickWant() {
    const buds = this.flowers.filter(f => f.open === 0 && !f.opening); if (!buds.length) return;
    this.want = buds[Math.floor(this.random() * buds.length)].k; audio.say(`${this.want.acc} çiçeği aç!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.flowers) {
      f.t += dt; if (f.opening) { f.open = Math.min(1, f.open + dt * 1.6); if (f.open >= 1) f.opening = false; }
      // açık çiçek bir süre sonra tohuma döner, yerine yeni tomurcuk çıkar (bahçe hiç bitmesin)
      if (f.open >= 1 && f.t > (this.profile === 'adult' ? 9 : 14)) { f.wilt = Math.min(1, f.wilt + dt * .5); if (f.wilt >= 1) { f.open = 0; f.wilt = 0; f.k = FL[Math.floor(this.random() * FL.length)]; } }
    }
    if (this.asking && !this.ending && (!this.want || !this.flowers.some(f => f.open === 0 && !f.opening && f.k === this.want)) && this.time >= this.wantAt) { this.want = null; this.pickWant(); }
    const open = this.flowers.filter(f => f.open >= 1 && f.wilt < .5);
    for (const b of this.bees) {
      b.wait -= dt; const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy);
      if (d > 4) { const v = Math.min(d, 230 * dt); b.x += dx / d * v + Math.sin(this.time * 9 + b.tx) * 1.2; b.y += dy / d * v + Math.cos(this.time * 8) * 1.2; b.dir = dx > 0 ? 1 : -1; }
      else if (b.wait <= 0) {
        if (b.carry >= 2) { b.tx = HIVE.x; b.ty = HIVE.y + 30; if (Math.hypot(b.x - HIVE.x, b.y - HIVE.y - 30) < 6) { this.honey = Math.min(1, this.honey + .08); b.carry = 0; b.wait = .6; } }
        else if (open.length) { const f = open[Math.floor(Math.random() * open.length)]; if (Math.hypot(b.x - f.x, b.y - f.y + 10) < 8) { b.carry++; b.wait = 1; } else { b.tx = f.x; b.ty = f.y - 10; } }
        else { b.tx = 300 + Math.random() * 700; b.ty = 220 + Math.random() * 400; b.wait = .5; }
      }
    }
    for (const fl of this.flies) { const f = open[(Math.floor(this.time / 4) + this.flies.indexOf(fl)) % Math.max(1, open.length)]; const tx = f ? f.x + 20 : 640 + Math.sin(this.time * .3 + fl.ph) * 400, ty = f ? f.y - 30 : 360 + Math.cos(this.time * .4 + fl.ph) * 200; fl.x += (tx - fl.x) * dt * .8; fl.y += (ty - fl.y) * dt * .8 + Math.sin(this.time * 3 + fl.ph) * .8; }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1; let best = null, bd = 1e9;
    for (const f of this.flowers) { const d = Math.hypot(ev.x - f.x, ev.y - f.y); if (d < 70 * this.S * tol && d < bd) { bd = d; best = f; } }
    if (!best) return true;
    if (best.open > 0 || best.opening) { if (best.wilt > 0) { best.wilt = 0; best.t = 0; audio.sfx.drip(); this.fx.burst(best.x, best.y - 20, { n: 10, colors: ['#9ad0f0', '#ffffff'], speed: 160, life: .5, size: 4, gravity: 500 }); } return true; }
    if (this.want && best.k !== this.want) {
      best.shake = 1; audio.sfx.soft(); this.combo = 0; if (this.profile === 'adult') this.score = Math.max(0, this.score - 5);
      if (this.time - this.talkT > 1.8) { this.talkT = this.time; audio.say(`Bu ${best.k.acc.toLocaleLowerCase('tr-TR')} çiçek. ${this.want.acc} olanı bul!`, true); }
      return true;
    }
    best.opening = true; best.t = 0; this.hits++; this.combo++; const pts = 10 + Math.min(10, this.combo * 2); this.score += pts;
    audio.sfx.pop(1.4); audio.sfx.good();
    this.fx.burst(best.x, best.y, { n: 18, colors: [best.k.c, shade(best.k.c, .4), '#fff6a8'], speed: 220, life: .7, size: 5, gravity: 120 });
    this.fx.pop(best.x, best.y - 70, '+' + pts, '#ffffff', 40);
    if (this.hits >= this.goalCount) { this.ending = true; this.want = null; this.honey = 1; audio.say('Bahçe çiçek açtı, kovan bal doldu! Arılar sana teşekkür ediyor!', true); this.later(2.8, () => this.finish(true, 'BAHÇIVAN!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goalCount / 3)));
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, this.asking ? 'Arılar renk seçiyor!' : 'Bahçe renkleniyor!'); }
    let line = this.profile === 'toddler' ? `${best.k.acc} çiçek! ${NUM[this.hits]}!` : this.hits % 5 === 0 ? `${NUM[this.hits] || this.hits} çiçek açtı!` : null;
    if (this.want) { this.want = null; this.wantAt = this.time + 1.6; line = line || 'Aferin! Doğru çiçek!'; }
    if (line) audio.say(line, true);
    return true;
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('grass', W, H, { uA: [.2, .4, .12], uB: [.52, .7, .28], uSoil: [.26, .18, .1], uStripe: 0, uStripeW: 160, uDry: .15, uDensity: 1.1 }, null, 101), 0, 0, W, H);
    // çiçek tarhı: kenarları taşlı toprak yatak
    const soil = bake('soil', 512, 512, { uA: [.36, .25, .15], uClump: .7 }, null, 7);
    g.save(); rrect(g, 130, 200, 940, 490, 60, null); g.clip(); g.fillStyle = g.createPattern(soil, 'repeat'); g.fillRect(0, 0, W, H);
    const ao = g.createLinearGradient(0, 200, 0, 260); ao.addColorStop(0, 'rgba(0,0,0,.35)'); ao.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = ao; g.fillRect(0, 200, W, 60); g.restore();
    let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 64; i++) { const a = i / 64, per = 2 * (940 + 490); let d = a * per, x, y; if (d < 940) { x = 130 + d; y = 200; } else if ((d -= 940) < 490) { x = 1070; y = 200 + d; } else if ((d -= 490) < 940) { x = 1070 - d; y = 690; } else { x = 130; y = 690 - (d - 940); }
      softShadow(g, x, y + 4, 24, 12, .35, 3, 4); ellipse(g, x, y, 22 + r() * 6, 14 + r() * 4, rg(g, x - 6, y - 6, 2, x, y, 24, ['#d8d0c0', '#9a9284', '#6a645a']), r() * 3); }
    // arı kovanı direği
    softShadow(g, HIVE.x, HIVE.y + 120, 40, 14, .4, 6, 8);
    rrect(g, HIVE.x - 8, HIVE.y + 40, 16, 90, 4, lg(g, HIVE.x - 8, 0, HIVE.x + 8, 0, ['#6a4a2a', '#9a7448', '#5a3a1a']));
    g.globalAlpha = .22; g.drawImage(bake('leafshade', W, H, {}, null, 103), 0, 0, W, H); g.globalAlpha = 1;
    return c;
  }
  hive(g, t) {
    const { x, y } = HIVE;
    for (let i = 0; i < 5; i++) { const w = 60 - Math.abs(i - 2) * 9; ellipse(g, x, y - 40 + i * 18, w, 13, lg(g, x - w, 0, x + w, 0, ['#c8841a', '#ffd060', '#b8740a'])); }
    ellipse(g, x, y + 18, 13, 9, '#3a2008');
    // bal göstergesi
    rrect(g, x - 50, y + 62, 100, 14, 7, 'rgba(0,0,0,.35)'); if (this.honey > .01) rrect(g, x - 50, y + 62, 100 * this.honey, 14, 7, lg(g, x - 50, 0, x + 50, 0, ['#ffb81a', '#ffe070']));
    if (this.honey > .3) for (let i = 0; i < 3; i++) { const k = (t * .5 + i / 3) % 1; ellipse(g, x - 30 + i * 25, y + 34 + k * 20, 4, 6 * (1 - k), `rgba(255,190,30,${1 - k})`); }
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H);
    for (const f of this.flowers) {
      const sh = f.shake ? Math.sin(t * 50) * 6 * f.shake : 0; if (f.shake) f.shake = Math.max(0, f.shake - .03);
      if (this.want === f.k && f.open === 0 && this.profile !== 'adult') glow(g, f.x, f.y, 70 * this.S, '#fff6c0', .25 + .15 * Math.sin(t * 5));
      if (this.profile === 'toddler' && f.open === 0) glow(g, f.x, f.y, 60 * this.S, '#ffffff', .08 + .08 * Math.sin(t * 3 + f.ph));
      g.save(); g.globalAlpha = 1 - f.wilt * .6; flower(g, f.x + sh, f.y, this.S * (1 - f.wilt * .2), f.k, f.open * (1 - f.wilt * .5), t, f.ph); g.restore();
    }
    this.hive(g, t);
    for (const fl of this.flies) butterfly(g, fl.x, fl.y, 1.1, t, fl.c, fl.ph);
    for (const b of this.bees) bee(g, b.x, b.y + Math.sin(t * 6 + b.tx) * 4, 1.1, t, b.dir || 1);
    vignette(g, .22, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#fffbea', '#f6ecc8']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, this.want ? this.want.c : '#e8b818', 5);
    g.save(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.fillStyle = rg(g, x0 + 50, y0 + 40, 4, x0 + 62, y0 + h / 2, 42, ['#e8f8c8', '#7aaa4a']); g.fill(); g.clip();
    flower(g, x0 + 62, y0 + h / 2, .8, this.want || FL[Math.floor(t / 2) % FL.length], 1, t, 0); g.restore();
    if (this.want) { text(g, `${this.want.name} ÇİÇEK`, 702, y0 + 38, 28, '#4a3a08', { stroke: null, shadowBlur: 0 }); text(g, 'tomurcuğunu aç', 702, y0 + 76, 24, '#8a6a2a', { stroke: null, shadowBlur: 0 }); }
    else { text(g, 'ÇİÇEK AÇTIR', 702, y0 + 38, 30, '#4a3a08', { stroke: null, shadowBlur: 0 }); text(g, `${this.hits} / ${this.goalCount}`, 702, y0 + 78, 30, '#8a6a2a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { flower(g, x - s * .2, y + s * .1, s / 55, FL[2], 1, t, 0); bee(g, x + s * .55, y - s * .4, s / 40, t, -1); }
}
register(Garden);
