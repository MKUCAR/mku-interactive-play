// Koi Göleti — gerçek zamanlı su: her adım dalga halkaları yayar ve yem düşürür; koi balıkları suyun altında,
// kırılan ışıkla görünür. Görev: istenen renkteki balığı besle ("Sarı balığı besle!"). Balığın yanına basınca
// yem tam ağzının önüne düşer, balık döner ve yutar. Minik: hedef balık parlar ve ayaklara doğru yüzer.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, lerp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow, Water, depthMap } from '../core/realism.js';
import * as audio from '../core/audio.js';

export const KOI = [
  { id: 'red', name: 'KIRMIZI', nom: 'Kırmızı balık', acc: 'Kırmızı balığı', base: '#e2461e', belly: '#f2c0a0', fin: '#f08060' },
  { id: 'gold', name: 'SARI', nom: 'Sarı balık', acc: 'Sarı balığı', base: '#f2bd2a', belly: '#fbe8a0', fin: '#f8d870', metal: true },
  { id: 'white', name: 'BEYAZ', nom: 'Beyaz balık', acc: 'Beyaz balığı', base: '#f2efe8', belly: '#ffffff', fin: '#ffffff', spot: '#e0341a' },
  { id: 'black', name: 'SİYAH', nom: 'Siyah balık', acc: 'Siyah balığı', base: '#22222a', belly: '#4a4a52', fin: '#e8782a' },
  { id: 'orange', name: 'TURUNCU', nom: 'Turuncu balık', acc: 'Turuncu balığı', base: '#ff8a1c', belly: '#ffd2a0', fin: '#ffb070' },
  { id: 'spotted', name: 'BENEKLİ', nom: 'Benekli balık', acc: 'Benekli balığı', base: '#f2efe8', belly: '#ffffff', fin: '#ffffff', patches: '#d8341a' },
];
const byId = id => KOI.find(k => k.id === id);
// gölet: süperelips (kenarları düzensiz); üst şerit kıyı (soru kartı orada)
const P = { x: 640, y: 432, rx: 600, ry: 268, p: 3.2 };
const pondE = (x, y) => Math.pow(Math.abs(x - P.x) / P.rx, P.p) + Math.pow(Math.abs(y - P.y) / P.ry, P.p);
function shore(a) { return 1 + .035 * Math.sin(3 * a + 1) + .025 * Math.sin(7 * a + 2) + .015 * Math.sin(13 * a); }
function pondPath() {
  const p = new Path2D();
  for (let i = 0; i <= 240; i++) { const a = i / 240 * TAU, c = Math.cos(a), s = Math.sin(a), k = shore(a); const x = P.x + Math.sign(c) * Math.pow(Math.abs(c), 2 / P.p) * P.rx * k, y = P.y + Math.sign(s) * Math.pow(Math.abs(s), 2 / P.p) * P.ry * k; i ? p.lineTo(x, y) : p.moveTo(x, y); }
  p.closePath(); return p;
}

// ------------------------------------------------------------------ koi çizimi (omurga + yüzgeçler)
const PROF = [.5, .82, .98, 1, .94, .82, .66, .5, .36, .24, .15];
let scalePat = null;
function scales(g) {
  if (scalePat) return scalePat;
  const c = document.createElement('canvas'); c.width = 24; c.height = 16; const s = c.getContext('2d');
  s.strokeStyle = 'rgba(0,0,0,.5)'; s.lineWidth = 1;
  for (const [x, y] of [[0, 0], [12, 8], [24, 0], [0, 16], [24, 16]]) { s.beginPath(); s.arc(x, y, 8, .2 * Math.PI, .8 * Math.PI); s.stroke(); }
  scalePat = g.createPattern(c, 'repeat'); return scalePat;
}
function bodyPath(f, sc = 1) {
  const n = f.sp.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const p = f.sp[i], q = f.sp[Math.min(n - 1, i + 1)], o = f.sp[Math.max(0, i - 1)];
    const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, w = f.w * PROF[i] * sc;
    L.push([p.x + nx * w, p.y + ny * w]); R.push([p.x - nx * w, p.y - ny * w]);
  }
  const path = new Path2D(), h = f.sp[0], h1 = f.sp[1], hd = Math.atan2(h.y - h1.y, h.x - h1.x);
  path.moveTo(L[0][0], L[0][1]);
  path.quadraticCurveTo(h.x + Math.cos(hd) * f.w * .9 * sc + Math.cos(hd + 1.2) * f.w * .4, h.y + Math.sin(hd) * f.w * .9 * sc + Math.sin(hd + 1.2) * f.w * .4, h.x + Math.cos(hd) * f.w * .95 * sc, h.y + Math.sin(hd) * f.w * .95 * sc);
  path.quadraticCurveTo(h.x + Math.cos(hd) * f.w * .9 * sc + Math.cos(hd - 1.2) * f.w * .4, h.y + Math.sin(hd) * f.w * .9 * sc + Math.sin(hd - 1.2) * f.w * .4, R[0][0], R[0][1]);
  for (let i = 1; i < n; i++) path.lineTo(R[i][0], R[i][1]);
  for (let i = n - 1; i >= 1; i--) path.lineTo(L[i][0], L[i][1]);
  path.closePath(); return { path, L, R, hd };
}
function fin(g, x, y, ang, len, wid, col, a = .55) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const d = g.createLinearGradient(0, 0, len, 0); d.addColorStop(0, col); d.addColorStop(1, col + '00');
  g.globalAlpha *= a; g.fillStyle = d; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, -wid, len, -wid * .3); g.quadraticCurveTo(len * .8, wid * .4, 0, 0); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = .8; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(len * .9, -wid * (.9 - k * .25)); g.stroke(); }
  g.restore();
}
export function drawKoi(g, f, t, shadowOnly = false) {
  const n = f.sp.length, k = byId(f.kind), { path, hd } = bodyPath(f), tail = f.sp[n - 1], pre = f.sp[n - 3];
  const tdir = Math.atan2(tail.y - pre.y, tail.x - pre.x), beat = Math.sin(f.ph) * .5;
  if (shadowOnly) {   // gölet tabanında bulanık gölge (yalnız gölge çizilir, cisim ekran dışında)
    g.save(); g.shadowColor = 'rgba(0,10,20,.42)'; g.shadowBlur = 14; g.shadowOffsetX = 10000 + 16; g.shadowOffsetY = 20;
    g.translate(-10000, 0); g.fillStyle = '#000'; g.fill(path); g.restore(); return;
  }
  // kuyruk yüzgeci
  for (const s of [-1, 1]) fin(g, tail.x, tail.y, tdir + s * (.42 + beat * .3) + beat * .4, f.w * 2.5, f.w * 1.15, k.fin, .78);
  // göğüs yüzgeçleri
  const pf = f.sp[2], pp = Math.atan2(f.sp[1].y - f.sp[3].y, f.sp[1].x - f.sp[3].x), fl = Math.sin(t * 3 + f.seed) * .25;
  for (const s of [-1, 1]) fin(g, pf.x, pf.y, pp + Math.PI + s * (1.15 + fl), f.w * 1.7, f.w * .85, k.fin, .72);
  // gövde
  g.save(); g.clip(path);
  const c = f.sp[4], nx = Math.cos(hd + Math.PI / 2), ny = Math.sin(hd + Math.PI / 2);
  const d = g.createLinearGradient(c.x + nx * f.w * 1.1, c.y + ny * f.w * 1.1, c.x - nx * f.w * 1.1, c.y - ny * f.w * 1.1);
  d.addColorStop(0, shade(k.base, -.38)); d.addColorStop(.42, shade(k.base, .12)); d.addColorStop(.58, shade(k.base, .12)); d.addColorStop(1, shade(k.base, -.38));
  g.fillStyle = d; g.fill(path);
  if (k.patches || k.spot) {      // kohaku lekeleri / tançonun kafa lekesi
    g.fillStyle = k.patches || k.spot;
    const pts = k.spot ? [[1.2, 0, .85]] : f.patches;
    for (const [si, off, r] of pts) { const i = Math.min(n - 2, Math.floor(si)), p = f.sp[i]; g.beginPath(); g.ellipse(p.x + nx * off * f.w, p.y + ny * off * f.w, f.w * r, f.w * r * .8, hd, 0, TAU); g.fill(); }
  }
  g.globalAlpha = .22; g.fillStyle = scales(g); g.fill(path); g.globalAlpha = 1;
  // sırt parlaması
  g.strokeStyle = k.metal ? 'rgba(255,250,210,.5)' : 'rgba(255,255,255,.14)'; g.lineWidth = f.w * (k.metal ? .4 : .5); g.lineCap = 'round'; g.filter = 'blur(2px)';
  g.beginPath(); for (let i = 1; i < n - 3; i++) { const p = f.sp[i]; i === 1 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y); } g.stroke(); g.filter = 'none';
  g.restore();
  // gözler
  const h = f.sp[0];
  for (const s of [-1, 1]) { const ex = h.x + Math.cos(hd) * f.w * .25 + nx * s * f.w * .55, ey = h.y + Math.sin(hd) * f.w * .25 + ny * s * f.w * .55; circle(g, ex, ey, f.w * .14, '#101014'); circle(g, ex - .6, ey - .6, f.w * .05, 'rgba(255,255,255,.8)'); }
  // yutma: ağız açılır
  if (f.gulp > 0) circle(g, h.x + Math.cos(hd) * f.w * .9, h.y + Math.sin(hd) * f.w * .9, f.w * .22 * f.gulp, 'rgba(40,10,10,.75)');
}

// ------------------------------------------------------------------ oyun
export class Koi extends Game {
  static meta = {
    id: 'koi', title: 'Koi Göleti', tagline: 'Suya bas, dalgalar yayılsın! İstenen renkteki balığı besle.', category: 'Keşif',
    color: '#3ec8d8', music: 'calm', bpm: 70,
    tutorial: [
      { text: 'Suya bas: dalgalar yayılır, yem düşer.', say: 'Suya bas! Dalgalar yayılır ve yem düşer.' },
      { text: 'İstenen renkteki balığın yanına bas.', say: 'Sana söylediğim renkteki balığın yanına bas, o balık yemini yesin.' },
    ],
  };
  setup() {
    this.goalCount = { toddler: 8, child: 10, adult: 12 }[this.profile]; this.stages = 3; this.fed = 0; this.progressVisible = false;
    this.duration = this.profile === 'adult' ? 130 : 0;
    const kinds = this.profile === 'toddler' ? ['red', 'gold', 'white', 'black'] : this.profile === 'child' ? ['red', 'gold', 'white', 'black', 'orange'] : KOI.map(k => k.id);
    this.fish = kinds.map((kind, i) => this.makeFish(kind, i));
    this.pellets = []; this.leaves = []; this.q = []; this.ending = false; this.goal = null; this.callT = -9; this.talkT = -9; this.calls = 0;
    for (let i = 0; i < 7; i++) this.leaves.push({ x: 140 + this.random() * 1000, y: 230 + this.random() * 420, r: this.random() * TAU, s: .7 + this.random() * .6, pad: i < 5, vx: 0, vy: 0, flower: i % 2 === 0 });
    this.water = new Water({ deep: [.06, .28, .32], shallow: [.3, .56, .52], skyA: [.55, .72, .82], skyB: [.9, .96, 1], murk: .14, caus: .5, wind: .32, refract: 24, damp: .986 });
    this.depth = null; this.under = null;
    this.pickGoal(null, 1.0);
  }
  dispose() { this.water?.dispose(); }
  makeFish(kind, i) {
    const big = this.profile === 'toddler' ? 1.25 : this.profile === 'adult' ? .92 : 1.08, w = (19 + this.random() * 3) * big, len = w * 8.2;
    const x = 260 + (i % 3) * 360 + this.random() * 80, y = 300 + Math.floor(i / 3) * 200 + this.random() * 60, a = this.random() * TAU;
    const sp = Array.from({ length: PROF.length }, (_, k) => ({ x: x - Math.cos(a) * k * len / (PROF.length - 1), y: y - Math.sin(a) * k * len / (PROF.length - 1) }));
    const patches = Array.from({ length: 3 }, () => [1 + this.random() * 5.5, (this.random() - .5) * .8, .55 + this.random() * .45]);
    return { kind, w, seg: len / (PROF.length - 1), sp, a, v: 50, ph: this.random() * TAU, seed: i * 1.7, tx: x, ty: y, wait: 0, gulp: 0, eat: null, flee: 0, patches, glowT: 0 };
  }
  get progress() { return this.fed / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.fed} balık beslendi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  goalFish() { return this.fish.find(f => f.kind === this.goal); }
  pickGoal(prev, delay = 2.4) {
    const pool = this.fish.filter(f => f.kind !== prev); const f = pool[Math.floor(this.random() * pool.length)];
    this.goal = f.kind; this.goalSince = this.time + delay; this.calls = 0; this.later(delay, () => this.call(true));
  }
  call(first) {
    if (this.status !== 'running' || !this.goal) return;
    const k = byId(this.goal); this.calls++; this.callT = this.time; this.nextCall = this.time + 8; audio.sfx.drip();
    audio.say(first ? `${k.acc} besle! Yanına bas.` : this.profile === 'toddler' && this.calls >= 3 ? `Bak! ${k.nom} parlıyor. Yanına bas!` : `${k.nom} nerede? Yanına bas.`, first);
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;   // hedefe ulaşıldı: bitiş ekranı gelene kadar yeni puan/söz yok
    if (pondE(ev.x, ev.y) > 1.05) return false;
    // dalga + sıçrama + yem
    this.water.disturb(ev.x, ev.y, 30, 1.6, .9); audio.sfx.splash(.7);
    this.fx.burst(ev.x, ev.y, { n: 14, colors: ['#e8fbff', '#bfefff', '#ffffff'], speed: 260, life: .55, size: 5, gravity: 500 });
    const R = { toddler: 175, child: 135, adult: 105 }[this.profile] * (ev.source === 'camera' ? 1.15 : 1);
    let best = null, bd = 1e9;
    for (const f of this.fish) { const d = Math.hypot(ev.x - f.sp[0].x, ev.y - f.sp[0].y); if (d < R && d < bd && !f.eat) { best = f; bd = d; } }
    const target = this.goalFish(), tOK = target && !target.eat && Math.hypot(ev.x - target.sp[0].x, ev.y - target.sp[0].y) < R && this.time >= this.goalSince;
    const eater = tOK ? target : best;
    // yetişkin: tam balığın üstüne basılırsa ürker ve kaçar
    if (this.profile === 'adult' && best && bd < best.w * 2.2) { best.flee = 1.2; best.v = 260; this.combo = 0; if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Balığı ürküttün! Önüne bas.', true); } return true; }
    const n = 3, pel = [];
    for (let i = 0; i < n; i++) { const p = { x: ev.x + (this.random() - .5) * 30, y: ev.y + (this.random() - .5) * 30, age: 0, sink: 0, by: eater || null }; this.pellets.push(p); pel.push(p); }
    if (eater) { eater.eat = pel; eater.v = 150; }
    if (tOK) {
      const k = byId(target.kind); this.fed++; this.hits++; this.combo++; this.score += this.profile === 'toddler' ? 10 : 20 + Math.min(20, this.combo * 3);
      this.fx.pop(ev.x, ev.y - 70, 'AFERİN!', '#ffe680', 48); audio.sfx.good();
      this.later(.4, () => audio.say(`Aferin! ${k.acc} besledin!`, true));
      this.goal = null;
      if (this.fed >= this.goalCount) { this.ending = true; this.later(2.8, () => this.finish(true, 'BÜTÜN BALIKLAR DOYDU!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.fed / (this.goalCount / 3)));
      if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, st === 2 ? 'Balıklar hızlandı' : 'Son etap!')); }
      this.pickGoal(target.kind, 2.6);
    } else if (best && this.goal && this.time - this.talkT > 2.4) {
      const k = byId(best.kind), g = byId(this.goal); this.talkT = this.time; if (this.profile !== 'toddler') this.combo = 0;
      this.later(.5, () => audio.say(`Bu ${k.nom.toLocaleLowerCase('tr-TR')}! ${g.acc} bul.`, true));
    }
    return true;
  }
  steerFish(f, dt) {
    const sp = { toddler: 38, child: 55, adult: 75 }[this.profile] * (1 + (this.stage - 1) * .25);
    let tx = f.tx, ty = f.ty, want = sp;
    if (f.eat && f.eat.length) { const p = f.eat.find(p => !p.gone); if (p) { tx = p.x; ty = p.y; want = 150; if (Math.hypot(f.sp[0].x - p.x, f.sp[0].y - p.y) < f.w * 1.1) { p.gone = true; f.gulp = 1; this.water.disturb(p.x, p.y, 14, .45); audio.sfx.drip(); } } else f.eat = null; }
    else {
      // minik: hedef balık ayaklara doğru gelir
      const feet = this.feet(); if (this.profile === 'toddler' && f.kind === this.goal && feet.length && this.time - this.goalSince > 2) { const ft = feet[0]; tx = ft.x; ty = ft.y; want = 45; }
      else { const fp = this.pellets.find(p => !p.gone && !p.by && Math.hypot(p.x - f.sp[0].x, p.y - f.sp[0].y) < 260); if (fp) { tx = fp.x; ty = fp.y; want = 90; if (Math.hypot(f.sp[0].x - fp.x, f.sp[0].y - fp.y) < f.w) { fp.gone = true; f.gulp = 1; this.water.disturb(fp.x, fp.y, 12, .35); } } }
      f.wait -= dt;
      if (Math.hypot(tx - f.sp[0].x, ty - f.sp[0].y) < 40 || f.wait <= 0) { for (let i = 0; i < 20; i++) { const x = 150 + this.random() * 980, y = 220 + this.random() * 440; if (pondE(x, y) < .55) { f.tx = x; f.ty = y; break; } } f.wait = 4 + this.random() * 5; }
    }
    if (f.flee > 0) { f.flee -= dt; want = 230; }
    // ayrışma + kenardan kaçınma
    let ax = Math.cos(f.a), ay = Math.sin(f.a), dx = tx - f.sp[0].x, dy = ty - f.sp[0].y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    for (const o of this.fish) if (o !== f) { const ex = f.sp[0].x - o.sp[3].x, ey = f.sp[0].y - o.sp[3].y, d = Math.hypot(ex, ey); if (d < 90) { dx += ex / d * (90 - d) / 60; dy += ey / d * (90 - d) / 60; } }
    const e = pondE(f.sp[0].x, f.sp[0].y); if (e > .62) { dx += (P.x - f.sp[0].x) / 300 * (e - .62) * 8; dy += (P.y - f.sp[0].y) / 150 * (e - .62) * 8; }
    const ta = Math.atan2(dy, dx); let da = ((ta - f.a + Math.PI * 3) % TAU) - Math.PI;
    const turn = (f.flee > 0 ? 5 : f.eat ? 3.2 : 1.6) * dt; f.a += clamp(da, -turn, turn);
    f.v = lerp(f.v, want, Math.min(1, dt * 1.6));
    const h = f.sp[0]; h.x += Math.cos(f.a) * f.v * dt; h.y += Math.sin(f.a) * f.v * dt;
    // kuyruk vuruşu: yanal salınım omurgaya yayılır
    f.ph += dt * (2.5 + f.v / 22);
    for (let i = 1; i < f.sp.length; i++) {
      const a = f.sp[i - 1], b = f.sp[i], ddx = b.x - a.x, ddy = b.y - a.y, d = Math.hypot(ddx, ddy) || 1;
      const sway = Math.sin(f.ph - i * .75) * (i / f.sp.length) * f.w * .07 * (1 + f.v / 120);
      b.x = a.x + ddx / d * f.seg - ddy / d * sway; b.y = a.y + ddy / d * f.seg + ddx / d * sway;
    }
    f.gulp = Math.max(0, f.gulp - dt * 3);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.goal && this.time >= this.goalSince && this.nextCall && this.time >= this.nextCall) this.call(false);
    this.sim(dt);
    if (this.duration && this.time >= this.duration) this.finish(this.fed >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  sim(dt) {
    for (const f of this.fish) this.steerFish(f, dt);
    for (const p of this.pellets) { p.age += dt; if (p.age > 6) p.sink = Math.min(1, p.sink + dt * .5); }
    this.pellets = this.pellets.filter(p => !p.gone && p.sink < 1);
    for (const l of this.leaves) { l.r += dt * .02; l.x += Math.sin(this.phaseT * .1 + l.s) * dt * 3; }
    // ara sıra kendiliğinden küçük halkalar (böcek, damla)
    if (this.random() < dt * .25) { const x = 150 + this.random() * 980, y = 220 + this.random() * 440; if (pondE(x, y) < .8) this.water.disturb(x, y, 8, .25); }
    this.water.step(dt);
  }
  idle(dt) { for (const f of this.fish) this.steerFish(f, dt * .7); this.water.step(dt); }

  // ---------------------------------------------------------------- çizim
  static shore() {
    return layer('koi-shore', g => {
      g.drawImage(bake('grass', W, H, { uA: [.14, .34, .1], uB: [.42, .64, .22], uSoil: [.2, .16, .1], uStripe: 0, uStripeW: 160, uDry: .3, uDensity: 1 }, null, 11), 0, 0, W, H);
      const pp = pondPath();
      // ıslak çamur bandı
      g.save(); g.lineWidth = 46; g.strokeStyle = 'rgba(52,40,26,.55)'; g.filter = 'blur(10px)'; g.stroke(pp); g.restore();
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(pp); g.restore();
      // kıyı taşları
      for (let i = 0; i < 64; i++) {
        const a = i / 64 * TAU + (i % 2) * .03, c = Math.cos(a), s = Math.sin(a), k = shore(a) * 1.012;
        const x = P.x + Math.sign(c) * Math.pow(Math.abs(c), 2 / P.p) * P.rx * k, y = P.y + Math.sign(s) * Math.pow(Math.abs(s), 2 / P.p) * P.ry * k;
        const sz = 34 + (i * 37 % 5) * 7; const r = bake('rock', 110, 110, { uA: [.34, .32, .29], uB: [.62, .6, .55], uMoss: .55, uWet: .7, uHot: 0, uFlat: .8, uRough: 1 }, null, 30 + i % 9);
        softShadow(g, x, y, sz * .5, sz * .4, .35, 6, 7); g.drawImage(r, x - sz / 2, y - sz / 2, sz, sz * .86);
      }
      // sazlıklar (köşeler)
      for (const [cx, cy, n] of [[70, 640, 14], [1215, 660, 12], [1190, 180, 10], [90, 190, 9]]) for (let i = 0; i < n; i++) {
        const x = cx + (i * 29 % 70) - 35, y = cy + (i * 17 % 40) - 20, l = 40 + (i * 13 % 30), a = -1.9 + (i % 7) * .12;
        g.strokeStyle = i % 3 ? '#4a7a2a' : '#6a9a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 6, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
        if (i % 4 === 0) { g.fillStyle = '#5a3a1a'; g.beginPath(); g.ellipse(x + Math.cos(a) * l, y + Math.sin(a) * l, 3.5, 9, a + Math.PI / 2, 0, TAU); g.fill(); }
      }
      g.globalAlpha = .3; g.globalCompositeOperation = 'source-atop'; g.drawImage(bake('leafshade', W, H, {}, null, 8), 0, 0, W, H);
    });
  }
  bed() {
    if (!this._bed) {
      this._bed = bake('pebbles', W, H, { uSand: [.6, .54, .42], uStretch: 1, uSize: 26, uAlgae: .7, uFill: .82 }, null, 6);
      this.depth = depthMap((x, y) => clamp((1 - pondE(x, y)) * 1.7, 0, 1) * .95);
      // taban derinliğe göre önceden boyanır (balıklar yüzeye yakın: canlı renkli kalır)
      const tint = document.createElement('canvas'); tint.width = 320; tint.height = 180; const tg = tint.getContext('2d'), im = tg.createImageData(320, 180);
      for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) { const d = clamp((1 - pondE((x + .5) * 4, (y + .5) * 4)) * 1.7, 0, 1), i = (y * 320 + x) * 4; im.data[i] = 14; im.data[i + 1] = 70; im.data[i + 2] = 82; im.data[i + 3] = 40 + d * 150; }
      tg.putImageData(im, 0, 0);
      const tb = document.createElement('canvas'); tb.width = W; tb.height = H; const tbg = tb.getContext('2d'); tbg.drawImage(this._bed, 0, 0, W, H); tbg.drawImage(tint, 0, 0, W, H); this._bed = tb;
      this.under = document.createElement('canvas'); this.under.width = W; this.under.height = H;
    }
    return this._bed;
  }
  draw(g, t) {
    const bed = this.bed(), u = this.under.getContext('2d');
    u.drawImage(bed, 0, 0, W, H);
    for (const p of this.pellets) if (p.sink > 0) circle(u, p.x + 6, p.y + 6, 3.2, `rgba(120,70,20,${1 - p.sink})`);
    for (const f of this.fish) drawKoi(u, f, t, true);
    const goal = this.goalFish(), glowOn = goal && this.status === 'running' && this.time >= this.goalSince && (this.profile === 'toddler' ? this.time - this.goalSince > 2.5 : this.time - this.goalSince > 14);
    for (const f of this.fish) { if (f === goal && glowOn) glow(u, f.sp[3].x, f.sp[3].y, f.w * 6, '#fff3a0', .45 + .25 * Math.sin(t * 5)); drawKoi(u, f, t); }
    const wc = this.water.render(this.under, this.depth, t);
    if (wc) g.drawImage(wc, 0, 0, W, H); else { g.drawImage(this.under, 0, 0); g.fillStyle = 'rgba(30,110,130,.35)'; g.fillRect(0, 0, W, H); }
    // yüzen yem ve nilüferler
    for (const p of this.pellets) if (p.sink === 0) { circle(g, p.x + 2, p.y + 3, 4, 'rgba(0,0,0,.25)'); circle(g, p.x, p.y, 4, rg(g, p.x - 1, p.y - 1, .5, p.x, p.y, 4, ['#d89a50', '#8a5420'])); }
    for (const l of this.leaves) this.drawPad(g, l, t);
    g.drawImage(Koi.shore(), 0, 0, W, H);
    vignette(g, .22, 380);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawPad(g, l, t) {
    const r = 30 * l.s, bob = Math.sin(t * 1.3 + l.s * 9) * 1.5;
    softShadow(g, l.x, l.y + bob, r, r * .8, .25, 7, 9);
    g.save(); g.translate(l.x, l.y + bob); g.rotate(l.r);
    if (l.pad) {
      const d = g.createRadialGradient(-r * .3, -r * .3, 2, 0, 0, r); d.addColorStop(0, '#7ccf5a'); d.addColorStop(1, '#2e7a2c');
      g.fillStyle = d; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, .3, TAU - .05); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(20,70,20,.45)'; g.lineWidth = 1; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(.35 + k * .66) * r * .92, Math.sin(.35 + k * .66) * r * .92); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(-r * .35, -r * .35, r * .25, r * .12, -.7, 0, TAU); g.fill();
      if (l.flower) for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; g.save(); g.translate(r * .1, -r * .1); g.rotate(a); const pd = g.createLinearGradient(0, 0, 0, -r * .55); pd.addColorStop(0, '#ffffff'); pd.addColorStop(1, '#ff9ac8'); g.fillStyle = pd; g.beginPath(); g.ellipse(0, -r * .3, r * .13, r * .32, 0, 0, TAU); g.fill(); g.restore(); }
      if (l.flower) circle(g, r * .1, -r * .1, r * .12, '#ffd84a');
    } else { const d = g.createLinearGradient(-r, 0, r, 0); d.addColorStop(0, '#b8742a'); d.addColorStop(1, '#e0a040'); g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, r * .7, r * .32, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(90,50,10,.6)'; g.beginPath(); g.moveTo(-r * .7, 0); g.lineTo(r * .7, 0); g.stroke(); }
    g.restore();
  }
  drawCard(g, t) {
    const k = byId(this.goal), x0 = 400, y0 = 12, w = 480, h = 128;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 22; g.shadowOffsetY = 9; rrect(g, x0, y0, w, h, 32, lg(g, 0, y0, 0, y0 + h, ['#f4fdff', '#d6f0f4']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 28, null, '#3ec8d8', 5);
    if (!k) text(g, 'AFERİN!', x0 + w / 2, y0 + h / 2, 54, '#1e5a66', { stroke: null, shadowBlur: 0 });
    else {
      g.save(); g.beginPath(); g.arc(x0 + 80, y0 + h / 2, 52, 0, TAU); g.fillStyle = rg(g, x0 + 70, y0 + 50, 4, x0 + 80, y0 + h / 2, 52, ['#bdeef4', '#6ab8c8']); g.fill(); g.clip();
      const f = { kind: k.id, w: 13, seg: 9.5, ph: t * 4, seed: 1, gulp: 0, patches: [[2, .2, .7], [5, -.2, .6]], sp: Array.from({ length: PROF.length }, (_, i) => ({ x: x0 + 128 - i * 9.5, y: y0 + h / 2 + Math.sin(t * 4 - i * .7) * i * .6 })) };
      drawKoi(g, f, t); g.restore(); circle(g, x0 + 80, y0 + h / 2, 52, null, '#3ec8d8', 5);
      text(g, k.name, x0 + 290, y0 + 52, k.name.length > 6 ? 50 : 58, '#123a44', { stroke: null, shadowBlur: 0 });
      text(g, 'balığı besle', x0 + 290, y0 + 98, 28, '#2a6a76', { stroke: null, shadowBlur: 0, weight: 700 });
    }
    const n = this.goalCount, sp = Math.min(32, 440 / n);
    for (let i = 0; i < n; i++) { const x = 640 + (i - (n - 1) / 2) * sp, y = y0 + h + 20; circle(g, x, y, 10, i < this.fed ? '#ffd24a' : 'rgba(255,255,255,.4)', i < this.fed ? '#a8780a' : 'rgba(0,0,0,.25)', 2); }
  }
  drawIcon(g, x, y, s, t) {
    g.save(); g.beginPath(); g.ellipse(x, y, s * 1.3, s * .8, 0, 0, TAU); g.fillStyle = rg(g, x - 20, y - 20, 5, x, y, s * 1.3, ['#5ad0e0', '#1e6a8a']); g.fill(); g.clip();
    for (const [kind, dx, dy, a] of [['red', -40, -10, .3], ['gold', 40, 20, 3.4]]) { const f = { kind, w: 13, seg: 13, ph: t * 4, seed: 1, gulp: 0, patches: [], sp: Array.from({ length: PROF.length }, (_, i) => ({ x: x + dx - Math.cos(a) * i * 13, y: y + dy - Math.sin(a) * i * 13 })) }; drawKoi(g, f, t); }
    g.restore();
  }
}
register(Koi);
