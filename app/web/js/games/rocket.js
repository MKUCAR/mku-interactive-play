// Roket Yolculuğu — fırlatma rampasında bir roket. Uzayda süzülen yakıt kapsüllerine bas: kapsül rokete uçar,
// depo dolar. Depo dolunca geri sayım: "Üç, iki, bir, kalkış!" Roket bir gezegene uçar, gezegeni tanıtır.
// Minik: 5 kapsül, kapsüller yavaş. Çocuk: 8 kapsül, göktaşına basma. Yetişkin: 10 kapsül, hızlı ve kaçan kapsüller, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const PLANETS = [
  { name: 'Ay', say: 'Ay\'a vardık! Ay\'da hiç hava yok, her yer krater dolu!', c: '#c8c8cc', c2: '#7a7a80', ring: false },
  { name: 'Mars', say: 'Mars\'a vardık! Mars kırmızı gezegendir!', c: '#e0703a', c2: '#8a2a14', ring: false },
  { name: 'Satürn', say: 'Satürn\'e vardık! Bak, kocaman halkaları var!', c: '#e8d08a', c2: '#a8844a', ring: true },
  { name: 'Jüpiter', say: 'Jüpiter\'e vardık! En büyük gezegen o!', c: '#e8b07a', c2: '#a0603a', ring: false, bands: true },
  { name: 'Neptün', say: 'Neptün\'e vardık! Masmavi ve buz gibi soğuk!', c: '#5a9aff', c2: '#1a3a9a', ring: false },
];
const PAD = { x: 640, y: 600 };
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On'];

function rocket(g, x, y, s, t, flame) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (flame > 0) { const fl = 1 + Math.sin(t * 40) * .15; glow(g, 0, 120, 120 * flame, '#ffb040', .6); g.fillStyle = lg(g, 0, 90, 0, 90 + 140 * flame * fl, ['#ffffff', '#ffe060', '#ff7a1a', 'rgba(255,60,0,0)']); g.beginPath(); g.moveTo(-26, 90); g.quadraticCurveTo(0, 90 + 200 * flame * fl, 26, 90); g.fill(); }
  // kanatlar
  for (const d of [-1, 1]) { g.fillStyle = lg(g, d * 30, 0, d * 70, 0, ['#c82a2a', '#ff5a4a']); g.beginPath(); g.moveTo(d * 30, 20); g.lineTo(d * 68, 80); g.lineTo(d * 66, 100); g.lineTo(d * 30, 80); g.fill(); }
  // gövde
  g.fillStyle = lg(g, -36, 0, 36, 0, ['#9aa2b0', '#ffffff', '#e8ecf2', '#8a92a0']); g.beginPath(); g.moveTo(0, -120); g.bezierCurveTo(44, -70, 40, 40, 32, 90); g.lineTo(-32, 90); g.bezierCurveTo(-40, 40, -44, -70, 0, -120); g.fill();
  g.fillStyle = lg(g, -30, 0, 30, 0, ['#a81a1a', '#ff4a3a', '#a81a1a']); g.beginPath(); g.moveTo(0, -120); g.bezierCurveTo(22, -96, 28, -78, 30, -66); g.lineTo(-30, -66); g.bezierCurveTo(-28, -78, -22, -96, 0, -120); g.fill();
  circle(g, 0, -20, 22, lg(g, -22, -42, 22, 2, ['#c8ccd4', '#6a707c'])); circle(g, 0, -20, 16, rg(g, -5, -26, 2, 0, -20, 16, ['#cff4ff', '#3a8ac8', '#0a2a5a']));
  ellipse(g, -5, -26, 6, 4, 'rgba(255,255,255,.7)', -.5);
  rrect(g, -30, 60, 60, 10, 3, '#ff4a3a');
  rrect(g, -1, 90, 2, 2, 1, '#000'); g.fillStyle = '#4a4e58'; g.beginPath(); g.moveTo(-24, 90); g.lineTo(24, 90); g.lineTo(18, 104); g.lineTo(-18, 104); g.fill();
  g.restore();
}
function capsule(g, x, y, s, t, ph) {
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.3 + ph) * .4); g.scale(s, s);
  glow(g, 0, 0, 70, '#5affb0', .45 + .2 * Math.sin(t * 4 + ph));
  rrect(g, -20, -32, 40, 64, 16, lg(g, -20, 0, 20, 0, ['#8a92a0', '#ffffff', '#7a8290']));
  rrect(g, -14, -20, 28, 40, 10, lg(g, 0, -20, 0, 20, ['#aaffd8', '#2ae890', '#0a9a5a']));
  rrect(g, -20, -36, 40, 10, 4, '#4a4e58'); rrect(g, -20, 26, 40, 10, 4, '#4a4e58');
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-8, -16, 4, 30);
  g.restore();
}
function asteroid(g, x, y, r, rot) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = rg(g, -r * .3, -r * .3, 2, 0, 0, r, ['#9a8a7a', '#5a4e44', '#2a2420']); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = r * (.78 + ((i * 7) % 5) * .06); i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill();
  for (let i = 0; i < 4; i++) circle(g, Math.cos(i * 2) * r * .4, Math.sin(i * 2) * r * .35, r * .14, 'rgba(30,24,20,.4)');
  g.restore();
}
function planet(g, P, x, y, R, t) {
  if (P.ring) { g.save(); g.strokeStyle = 'rgba(232,208,138,.35)'; g.lineWidth = R * .14; g.beginPath(); g.ellipse(x, y, R * 1.8, R * .45, -.25, Math.PI, TAU); g.stroke(); g.restore(); }
  g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip();
  g.fillStyle = rg(g, x - R * .4, y - R * .4, R * .1, x, y, R, [shade(P.c, .3), P.c, P.c2]); g.fillRect(x - R, y - R, R * 2, R * 2);
  if (P.bands || P.ring) for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,210,.25)' : 'rgba(120,60,20,.2)'; g.fillRect(x - R, y - R + i * R * .23, R * 2, R * .12); }
  if (P.bands) ellipse(g, x + R * .3, y + R * .25, R * .2, R * .1, 'rgba(180,60,30,.6)');
  if (P.name === 'Ay' || P.name === 'Mars') for (let i = 0; i < 9; i++) { const cx = x + Math.cos(i * 2.3) * R * .6, cy = y + Math.sin(i * 1.7) * R * .6, cr = R * (.06 + (i % 3) * .04); circle(g, cx, cy, cr, 'rgba(0,0,0,.18)'); circle(g, cx - cr * .2, cy - cr * .2, cr * .8, 'rgba(255,255,255,.08)'); }
  const sh = g.createRadialGradient(x - R * .5, y - R * .5, R * .2, x, y, R * 1.15); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(.7, 'rgba(0,0,0,.1)'); sh.addColorStop(1, 'rgba(0,0,0,.7)'); g.fillStyle = sh; g.fillRect(x - R, y - R, R * 2, R * 2);
  g.restore();
  glow(g, x, y, R * 1.25, P.c, .25);
  if (P.ring) { g.save(); g.strokeStyle = lg(g, x - R * 1.8, 0, x + R * 1.8, 0, ['rgba(232,208,138,.3)', 'rgba(255,236,190,.8)', 'rgba(232,208,138,.3)']); g.lineWidth = R * .14; g.beginPath(); g.ellipse(x, y, R * 1.8, R * .45, -.25, 0, Math.PI); g.stroke(); g.restore(); }
}

export class Rocket extends Game {
  static meta = {
    id: 'rocket', title: 'Roket Yolculuğu', tagline: 'Yakıt kapsüllerini topla, roketi fırlat, gezegenleri gez!', category: 'Refleks',
    color: '#5affb0', music: 'space', bpm: 96,
    tutorial: [
      { text: 'Yakıt kapsülüne bas', say: 'Roketimizin yakıtı bitti! Parlayan yakıt kapsüllerine bas.' },
      { text: 'Depo dolunca kalkış!', say: 'Depo dolunca hep birlikte sayıyoruz: üç, iki, bir, kalkış!' },
    ],
  };
  setup() {
    this.need = { toddler: 5, child: 8, adult: 10 }[this.profile];
    this.goalTrips = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.S = { toddler: 1.5, child: 1.25, adult: 1.05 }[this.profile];
    this.trips = 0; this.fuel = 0; this.q = []; this.ending = false; this.talkT = -9; this.caps = []; this.rocks = []; this.fly = []; this.launch = -1;
    this.order = [...PLANETS.keys()].sort(() => this.random() - .5);
    this.stars = Array.from({ length: 160 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: .3 + Math.random() * .7 }));
    for (let i = 0; i < 4; i++) this.spawn();
    if (this.profile !== 'toddler') for (let i = 0; i < (this.profile === 'adult' ? 4 : 2); i++) this.spawnRock();
    this.later(.4, () => audio.say('Roketin yakıtı bitti! Yakıt kapsüllerine bas!', true));
  }
  get progress() { return (this.trips + this.fuel / this.need * .9) / this.goalTrips; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pods() { return this.caps; }
  endSub() { return `${this.trips} gezegen ziyaret edildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  spawn() {
    const p = findSpawn({ random: this.random, r: 50 * this.S, bounds: { x0: 40, y0: 130, x1: W - 40, y1: H - 40 }, others: [...this.caps, ...this.rocks], feet: this.feet(), minPrev: 0, minFoot: 140, avoidZones: [{ x0: 520, y0: 400, x1: 760, y1: H }] }) || { x: 200 + this.random() * 300, y: 250 + this.random() * 200 };
    const v = { toddler: 15, child: 30, adult: 55 }[this.profile], a = this.random() * TAU;
    this.caps.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ph: this.random() * 6, born: this.time });
  }
  spawnRock() { const p = findSpawn({ random: this.random, r: 60, bounds: { x0: 60, y0: 150, x1: W - 60, y1: H - 60 }, others: [...this.caps, ...this.rocks], feet: this.feet(), minPrev: 0, avoidZones: [{ x0: 520, y0: 400, x1: 760, y1: H }] }) || { x: 300, y: 300 }; const a = this.random() * TAU; this.rocks.push({ x: p.x, y: p.y, r: 36 + this.random() * 20, vx: Math.cos(a) * 25, vy: Math.sin(a) * 25, rot: 0, vr: (this.random() - .5) * 1.2 }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const warp = this.launch >= 0 && this.launch > 4 && this.launch < 7 ? 8 : 1;
    for (const s of this.stars) { s.y += 12 * s.z * warp * dt * (warp > 1 ? 60 : 1); if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
    const mv = (o, r) => { o.x += o.vx * dt; o.y += o.vy * dt; if (o.x < r + 30 || o.x > W - r - 30) o.vx *= -1; if (o.y < 130 + r || o.y > H - r - 20) o.vy *= -1; if (o.x > 520 - r && o.x < 760 + r && o.y > 400 - r) { o.vy = -Math.abs(o.vy) - 5; } };
    for (const c of this.caps) { mv(c, 40); if (this.profile === 'adult') for (const f of this.feet()) { const d = Math.hypot(c.x - f.x, c.y - f.y); if (d < 200) { c.x += (c.x - f.x) / d * 60 * dt; c.y += (c.y - f.y) / d * 60 * dt; } } }
    for (const r of this.rocks) { mv(r, r.r); r.rot += r.vr * dt; }
    for (const f of this.fly) f.t += dt * 1.8;
    for (const f of this.fly.filter(f => f.t >= 1)) { this.fuel = Math.min(this.need, this.fuel + 1); audio.sfx.coin(1.3); if (this.fuel >= this.need && this.launch < 0) this.countdown(); }
    this.fly = this.fly.filter(f => f.t < 1);
    if (this.launch >= 0) this.launch += dt;
    if (this.duration && this.time >= this.duration) this.finish(this.trips >= 2, 'SÜRE BİTTİ!');
  }
  countdown() {
    this.launch = 0; this.caps = []; this.rocks = [];
    audio.say('Depo doldu! Hep birlikte say!', true);
    this.later(1.2, () => { audio.say('Üç!', true); audio.sfx.tick(); }); this.later(2.2, () => { audio.say('İki!', true); audio.sfx.tick(); }); this.later(3.2, () => { audio.say('Bir!', true); audio.sfx.tick(); });
    this.later(4.2, () => { audio.say('Kalkış!', true); audio.sfx.rumble(); audio.sfx.whoosh(); });
    const P = PLANETS[this.order[this.trips % PLANETS.length]];
    this.later(7.4, () => { audio.sfx.cheer(); audio.say(P.say, true); this.fx.confetti(640, 360, [P.c, '#ffffff', '#5affb0'], 60); });
    this.trips++; this.hits++; this.score += 80;
    if (this.trips >= this.goalTrips) { this.ending = true; this.later(11, () => this.finish(true, 'ASTRONOT!')); return; }
    this.later(11, () => { this.launch = -1; this.fuel = 0; this.stage = Math.min(3, this.trips + 1); this.showBanner(`ETAP ${this.stage}`, 'Yeni yolculuk!'); for (let i = 0; i < 4; i++) this.spawn(); if (this.profile !== 'toddler') for (let i = 0; i < (this.profile === 'adult' ? 4 : 2); i++) this.spawnRock(); audio.say('Yakıt yine bitti! Kapsülleri topla!', true); });
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.launch >= 0) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    const c = this.caps.find(c => Math.hypot(ev.x - c.x, ev.y - c.y) < 60 * this.S * tol);
    if (c) {
      this.caps.splice(this.caps.indexOf(c), 1); this.fly.push({ x0: c.x, y0: c.y, t: 0 }); this.combo++; this.score += 10;
      audio.sfx.pop(1.3); this.fx.burst(c.x, c.y, { n: 16, colors: ['#5affb0', '#ffffff', '#aaffd8'], speed: 240, life: .6, size: 5, gravity: 0 });
      const n = this.fuel + this.fly.length; if (n < this.need) { if (this.profile === 'toddler') audio.say(`${NUM[n]}!`, true); else if (this.need - n === 2) audio.say('İki kapsül kaldı!', true); this.later(.6, () => { if (this.launch < 0 && this.caps.length + this.fuel + this.fly.length < this.need + 2) this.spawn(); }); }
      return true;
    }
    const r = this.rocks.find(r => Math.hypot(ev.x - r.x, ev.y - r.y) < r.r * 1.2);
    if (r) { this.combo = 0; audio.sfx.bonk(); r.vx += (r.x - ev.x) * 2; r.vy += (r.y - ev.y) * 2; if (this.profile === 'adult') { this.misses++; this.fuel = Math.max(0, this.fuel - 1); } if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say(this.profile === 'adult' ? 'Göktaşı! Bir kapsül düştü.' : 'Dikkat, göktaşı! Yeşil kapsülleri topla.', true); } }
    return true;
  }
  draw(g, t) {
    g.fillStyle = lg(g, 0, 0, 0, H, ['#02030e', '#0a0e2a', '#141a40']); g.fillRect(0, 0, W, H);
    for (const [x, y, r, c] of [[200, 180, 380, '110,40,160'], [1080, 300, 420, '30,80,170']]) { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, `rgba(${c},.25)`); d.addColorStop(1, `rgba(${c},0)`); g.fillStyle = d; g.fillRect(0, 0, W, H); }
    const warp = this.launch > 4 && this.launch < 7;
    for (const s of this.stars) { if (warp) { g.strokeStyle = `rgba(255,255,255,${s.z})`; g.lineWidth = s.z * 2; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x, s.y - 60 * s.z); g.stroke(); } else circle(g, s.x, s.y, s.z * 1.6, `rgba(255,255,255,${.4 + .6 * s.z * (.6 + .4 * Math.sin(t * 2 + s.x))})`); }
    const L = this.launch, P = PLANETS[this.order[(this.trips - (L >= 0 ? 1 : 0) + PLANETS.length) % PLANETS.length]];
    if (L >= 6.2) { const k = clamp((L - 6.2) / 1.2, 0, 1); planet(g, P, 640, H + 300 - k * 560, 330, t); if (L > 7.2) text(g, P.name.toLocaleUpperCase('tr-TR'), 640, 140, 64, '#ffffff', { stroke: shade(P.c, -.5), shadowBlur: 24 }); }
    // fırlatma rampası (yalnız yerdeyken)
    const off = L < 0 ? 0 : L < 4.2 ? 0 : Math.min(1, (L - 4.2) / 1.6);
    if (off < 1) { g.save(); g.translate(0, off * 500); softShadow(g, PAD.x, PAD.y + 110, 170, 30, .5, 0, 0); rrect(g, PAD.x - 170, PAD.y + 96, 340, 30, 8, lg(g, 0, PAD.y + 96, 0, PAD.y + 126, ['#8a92a0', '#4a4e58'])); for (const d of [-1, 1]) { g.strokeStyle = '#c8a030'; g.lineWidth = 8; g.beginPath(); g.moveTo(PAD.x + d * 120, PAD.y + 96); g.lineTo(PAD.x + d * 70, PAD.y - 60); g.stroke(); g.lineWidth = 4; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(PAD.x + d * (120 - i * 10), PAD.y + 96 - i * 31); g.lineTo(PAD.x + d * (110 - i * 10), PAD.y + 65 - i * 31); g.stroke(); } } g.restore(); }
    // roket
    let ry = PAD.y - 20, flame = 0, shake = 0;
    if (L >= 0 && L < 4.2) { shake = Math.sin(t * 60) * (L / 4.2) * 3; flame = L > 3.2 ? .5 : 0; }
    if (L >= 4.2 && L < 6.2) { const k = (L - 4.2) / 2; ry = PAD.y - 20 - k * k * 700; flame = 1; }
    if (L >= 6.2 && L < 7.4) { ry = PAD.y - 720 + (L - 6.2) / 1.2 * 500; flame = .6; }
    if (L >= 7.4) { ry = 300; flame = 0; }
    if (L >= 4.2 && L < 6.2) for (let i = 0; i < 10; i++) { const k = ((t * 2 + i / 10) % 1); circle(g, PAD.x + Math.sin(i * 3) * 80 * k, PAD.y + 120 - k * 40 + off * 500, 40 + k * 60, `rgba(220,220,230,${.4 * (1 - k)})`); }
    if (L < 0 || L < 7.4) rocket(g, PAD.x + shake, ry, .85, t, flame);
    else rocket(g, 640, 300 + Math.sin(t * 2) * 6, .6, t, 0);
    // fuel bar on rocket side
    if (L < 4.2) { rrect(g, PAD.x + 90, PAD.y - 110, 26, 200, 13, 'rgba(0,0,0,.5)', '#ffffff55', 2); const k = this.fuel / this.need; rrect(g, PAD.x + 94, PAD.y - 106 + 192 * (1 - k), 18, 192 * k, 9, lg(g, 0, PAD.y + 90, 0, PAD.y - 110, ['#2ae890', '#aaffd8'])); }
    for (const r of this.rocks) asteroid(g, r.x, r.y, r.r, r.rot);
    for (const c of this.caps) capsule(g, c.x, c.y, this.S * clamp((this.time - c.born) / .4, 0, 1), t, c.ph);
    for (const f of this.fly) { const k = f.t, x = f.x0 + (PAD.x + 103 - f.x0) * k, y = f.y0 + (PAD.y - 10 - f.y0) * k - Math.sin(k * Math.PI) * 100; capsule(g, x, y, this.S * (1 - .5 * k), t, 0); }
    if (L >= 0 && L < 4.2 && L > 1.1) { const n = 3 - Math.floor(L - 1.2); if (n >= 1 && n <= 3) text(g, String(n), 640, 300, 150, '#ffffff', { stroke: '#2ae890', sw: 10, shadowBlur: 30 }); }
    if (L >= 4.2 && L < 5.4) text(g, 'KALKIŞ!', 640, 260, 110, '#ffe060', { stroke: '#a83a0a', sw: 10, shadowBlur: 30 });
    vignette(g, .35, 380);
    if (['running', 'paused', 'countdown'].includes(this.status) && L < 0) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 10, w = 400, h = 92;
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 20; rrect(g, x0, y0, w, h, 28, lg(g, 0, y0, 0, y0 + h, ['rgba(20,30,70,.94)', 'rgba(10,16,44,.94)']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 24, null, '#5affb0', 4);
    capsule(g, x0 + 52, y0 + h / 2, .9, t, 0);
    text(g, 'YAKIT TOPLA', 690, y0 + 34, 28, '#d8fff0', { stroke: null, shadowBlur: 0 });
    for (let i = 0; i < this.need; i++) { const cx = 690 - (this.need - 1) * 14 + i * 28; rrect(g, cx - 9, y0 + 58, 18, 24, 6, i < this.fuel ? '#2ae890' : 'rgba(255,255,255,.15)'); }
  }
  drawIcon(g, x, y, s, t) { rocket(g, x, y, s / 170, t, .6); }
}
register(Rocket);
