// Köstebek Yakala — bahçede toprak tümsekleri. Önce toprak kıpırdar, sonra bir köstebek kafasını çıkarır:
// tümseğine bas, "Cee!" — köstebek sersemler ve saklanır. Altın baretli köstebek bonus; kirpi dikenlidir, ona basma.
// Minik: tek köstebek, uzun bekler, el sallar; her bulunca sesli kutlama ve sayma.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, star, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import { fur, eye, nose } from './animals.js';
import * as audio from '../core/audio.js';

const GRID = {
  toddler: { xs: [300, 640, 980], ys: [350, 585], s: 1.18 },
  child: { xs: [290, 640, 990], ys: [285, 455, 625], s: .98 },
  adult: { xs: [215, 498, 782, 1065], ys: [285, 455, 625], s: .86 },
};
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];
const CHEER_T = ['Cee! Buldun!', 'Yakaladın!', 'Hihi, gıdıkladın!', 'Aferin sana!', 'Cee! Bir daha!'];

// ------------------------------------------------------------------ çizim yardımcıları
const SPR = 220;
let SP = null;
function sprite() { if (!SP) { const c = document.createElement('canvas'); c.width = c.height = SPR * 2; SP = { c, g: c.getContext('2d') }; } return SP; }
function vel(g, x, y, rx, ry, col, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  const d = g.createRadialGradient(-rx * .38, -ry * .45, Math.min(rx, ry) * .08, 0, 0, Math.max(rx, ry) * 1.04);
  d.addColorStop(0, shade(col, .3)); d.addColorStop(.5, col); d.addColorStop(1, shade(col, -.45));
  g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill(); g.restore();
}
function paw(g, x, y, rot, lift) {
  g.save(); g.translate(x, y - lift); g.rotate(rot);
  vel(g, 0, 0, 19, 15, '#f0a2ae');
  for (let i = 0; i < 4; i++) { const a = -.75 + i * .5; g.save(); g.translate(Math.cos(a - Math.PI / 2) * 16, Math.sin(a - Math.PI / 2) * 13); g.rotate(a); vel(g, 0, -3, 3.4, 6.5, '#f8eee4'); g.restore(); }
  g.restore();
}
function moleBody(o, m, t) {
  const gold = m.kind === 'gold', C = gold ? '#c08a2c' : '#5f4a40', B = gold ? '#f2cc6a' : '#a08070';
  vel(o, 0, -50, 43, 66, C);
  vel(o, 0, -22, 27, 36, B);
  const wave = m.wave ? Math.sin(t * 11) * .5 : 0;
  paw(o, -38, -2, -.45, 0); paw(o, 38, -2 - (m.wave ? 34 : 0), .45 + wave, 0);
  vel(o, 0, -66, 18, 13.5, '#f6b6c2');
}
function moleFace(o, m, t) {
  const gold = m.kind === 'gold';
  if (m.state === 'hit') {
    o.strokeStyle = '#2a1a12'; o.lineWidth = 2.6; o.lineCap = 'round';
    for (const k of [-1, 1]) { o.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU * 1.6 + t * 9 * k, r = 1 + i * .38; i ? o.lineTo(k * 15 + Math.cos(a) * r, -87 + Math.sin(a) * r) : o.moveTo(k * 15, -87); } o.stroke(); }
  } else { const look = m.look || 0; eye(o, -15, -87, 6.3, m.blink, look); eye(o, 15, -87, 6.3, m.blink, look); }
  nose(o, 0, -73, 7.5, '#e0587a');
  o.strokeStyle = '#4a2a22'; o.lineWidth = 2.2; o.lineCap = 'round'; o.beginPath(); o.arc(0, -63, 7, .35, Math.PI - .35); o.stroke();
  rrect(o, -4.2, -57.5, 3.8, 5.5, 1.2, '#fffaf0'); rrect(o, .4, -57.5, 3.8, 5.5, 1.2, '#fffaf0');
  o.strokeStyle = 'rgba(40,24,18,.55)'; o.lineWidth = 1.1; for (const k of [-1, 1]) for (const d of [-4, 0, 4]) { o.beginPath(); o.moveTo(k * 12, -67 + d * .5); o.lineTo(k * 32, -70 + d * 1.6); o.stroke(); }
  o.fillStyle = 'rgba(255,120,140,.28)'; for (const k of [-1, 1]) { o.beginPath(); o.ellipse(k * 27, -70, 7, 4.5, 0, 0, TAU); o.fill(); }
  if (gold) { // altın baret + lamba
    vel(o, 0, -106, 41, 22, '#ffd23a'); o.fillStyle = lg(o, -48, 0, 48, 0, ['#d8a010', '#ffe070', '#d8a010']); o.beginPath(); o.ellipse(0, -96, 49, 8, 0, 0, TAU); o.fill();
    circle(o, 0, -110, 8.5, rg(o, -2, -112, 1, 0, -110, 8.5, ['#ffffff', '#fff2a0', '#e0b030']), '#a07810', 2);
  }
}
function hogDraw(o, m, t) {
  const curl = m.state === 'hit' ? Math.min(1, m.t * 4) : 0;
  for (let i = 0; i < 52; i++) {
    const a = -Math.PI - .35 + i / 51 * (Math.PI + .7), l = (58 + (i % 3) * 7) * (1 - curl * .15), w = .085;
    const x0 = Math.cos(a) * 30, y0 = -48 + Math.sin(a) * 34, x1 = Math.cos(a) * l, y1 = -48 + Math.sin(a) * l * 1.08;
    const d = o.createLinearGradient(x0, y0, x1, y1); d.addColorStop(0, '#3a2414'); d.addColorStop(.75, '#7a5432'); d.addColorStop(1, '#f2e2c8');
    o.fillStyle = d; o.beginPath(); o.moveTo(Math.cos(a - w) * 30, -48 + Math.sin(a - w) * 34); o.lineTo(x1, y1); o.lineTo(Math.cos(a + w) * 30, -48 + Math.sin(a + w) * 34); o.closePath(); o.fill();
  }
  vel(o, 0, -46, 46, 54, '#6a4a2e');
  o.strokeStyle = 'rgba(240,226,200,.55)'; o.lineWidth = 2; o.lineCap = 'round';
  for (let i = 0; i < 40; i++) { const a = (i * 2.399) % TAU, r = 10 + (i * 7 % 30), x = Math.cos(a) * r, y = -60 + Math.sin(a) * r * .9; o.beginPath(); o.moveTo(x, y); o.lineTo(x * 1.12, y - 7); o.stroke(); }
  if (curl < .7) {
    vel(o, 0, -34, 29, 30, '#ecd2aa');
    for (const k of [-1, 1]) vel(o, k * 23, -60, 7, 7, '#d8b088');
    if (m.state === 'hit') { o.strokeStyle = '#2a1a12'; o.lineWidth = 2.4; for (const k of [-1, 1]) { o.beginPath(); o.moveTo(k * 10 - 4, -46); o.lineTo(k * 10 + 4, -40); o.moveTo(k * 10 + 4, -46); o.lineTo(k * 10 - 4, -40); o.stroke(); } }
    else { eye(o, -10, -44, 4.6, m.blink, 0); eye(o, 10, -44, 4.6, m.blink, 0); }
    nose(o, 0, -30, 6, '#1a1210');
    o.strokeStyle = '#5a3a22'; o.lineWidth = 2; o.beginPath(); o.arc(0, -24, 5, .4, Math.PI - .4); o.stroke();
  }
}
function drawCritter(g, m, x, y, s, t) {
  const { c, g: o } = sprite(), k = c.width / SPR;
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, c.width, c.height);
  const sq = m.state === 'hit' ? 1 - .14 * Math.max(0, 1 - m.t * 5) : 1;
  o.setTransform(k / sq * .98 + .02 * k, 0, 0, k * sq, c.width / 2, c.height * .76);
  if (m.kind === 'hog') hogDraw(o, m, t);
  else {
    moleBody(o, m, t);
    o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-atop';
    o.globalAlpha = .15; o.fillStyle = fur(o); o.fillRect(0, 0, c.width, c.height);
    o.globalAlpha = 1; const ao = o.createLinearGradient(0, c.height * .55, 0, c.height * .8); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(20,10,0,.45)'); o.fillStyle = ao; o.fillRect(0, 0, c.width, c.height);
    o.restore();
    moleFace(o, m, t);
  }
  g.drawImage(c, x - SPR / 2 * s, y - SPR * .76 * s, SPR * s, SPR * s);
}

// ------------------------------------------------------------------ oyun
export class Moles extends Game {
  static meta = {
    id: 'moles', title: 'Köstebek Yakala', tagline: 'Toprak kıpırdar, köstebek çıkar: tümseğine bas, Cee! Kirpiye basma, dikenli!', category: 'Refleks',
    color: '#c8964a', music: 'happy', bpm: 116,
    tutorial: [
      { text: 'Köstebek çıkınca tümseğine bas!', say: 'Bahçede köstebekler saklambaç oynuyor. Biri kafasını çıkarınca tümseğine bas!' },
      { text: 'Kirpiye basma, dikenli!', say: 'Bazen kirpi çıkar. Ona basma, dikenli!' },
    ],
  };
  setup() {
    const G = GRID[this.profile]; this.S = G.s; this.progressVisible = false;
    this.goalCount = { toddler: 12, child: 20, adult: 30 }[this.profile];
    this.duration = this.profile === 'adult' ? 90 : 0; this.lives = this.P.lives;
    let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    this.moles = []; G.ys.forEach((y, j) => G.xs.forEach((x, i) => this.moles.push({ x: x + (r() - .5) * 40, y: y + (r() - .5) * 26, seed: this.moles.length, state: 'hidden', t: 0, rise: 0, kind: 'mole', dur: 0, blink: false, look: 0, wave: false, told: false })));
    this.spawnT = 1.2; this.q = []; this.ending = false; this.lastHole = -1; this.hogSeen = false; this.talkT = -9;
    this.later(.6, () => audio.say(this.profile === 'toddler' ? 'Köstebekler saklambaç oynuyor! Biri kafasını çıkarınca yanına bas!' : 'Köstebek çıkınca tümseğine bas!', true));
  }
  get progress() { return this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  hudExtra() { return this.profile === 'adult' ? '❤'.repeat(Math.max(0, this.lives)) : ''; }
  endSub() { return `${this.hits} köstebek yakalandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  get holeR() { return { rx: 47 * this.S, ry: 29 * this.S }; }
  tune() {
    const st = this.stage - 1;
    if (this.profile === 'toddler') return { gap: 1.1, maxUp: 1, dur: 5.2, pre: .7 };
    if (this.profile === 'child') return { gap: [1.3, 1.0, .8][st], maxUp: [1, 2, 2][st], dur: [2.8, 2.3, 1.9][st], pre: .45 };
    return { gap: [1.0, .75, .55][st], maxUp: [2, 2, 3][st], dur: [1.9, 1.5, 1.15][st], pre: .32 };
  }
  spawn() {
    const T = this.tune(), feet = this.feet();
    const free = this.moles.filter((m, i) => m.state === 'hidden' && i !== this.lastHole && !feet.some(f => Math.hypot(f.x - m.x, f.y - m.y) < 120 * this.S));
    if (!free.length) return false;
    const m = free[Math.floor(this.random() * free.length)]; this.lastHole = this.moles.indexOf(m);
    const rr = this.random();
    m.kind = this.profile !== 'toddler' && (this.profile === 'adult' || this.stage >= 2) && rr < (this.profile === 'adult' ? .2 : .14) ? 'hog' : rr > .9 ? 'gold' : 'mole';
    m.state = 'pre'; m.t = 0; m.rise = 0; m.dur = T.dur * (m.kind === 'gold' ? .8 : 1); m.wave = false; m.told = false;
    return true;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const T = this.tune(), up = this.moles.filter(m => m.state !== 'hidden').length;
    this.spawnT -= dt;
    if (this.spawnT <= 0 && up < T.maxUp) { if (this.spawn()) this.spawnT = T.gap * (.8 + this.random() * .4); }
    for (const m of this.moles) this.stepMole(m, dt, T);
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  stepMole(m, dt, T) {
    m.t += dt; m.blink = (this.time * .8 + m.seed * .37) % 3.2 < .12; m.look = Math.sin(this.time * 1.3 + m.seed) * 1.6;
    if (m.state === 'pre') {
      if (Math.random() < dt * 14) this.fx.burst(m.x + (Math.random() - .5) * 60 * this.S, m.y + (Math.random() - .5) * 20, { n: 3, colors: ['#6a4a30', '#8a6440', '#4a3220'], speed: 90, life: .4, size: 5, gravity: 300, dir: -Math.PI / 2, spread: 1.8 });
      if (m.t >= T.pre) { m.state = 'up'; m.t = 0; audio.sfx.dirt(); this.fx.burst(m.x, m.y - 10, { n: 16, colors: ['#6a4a30', '#8a6440', '#4a3220'], speed: 240, life: .6, size: 6, gravity: 700, dir: -Math.PI / 2, spread: 2.2 });
        if (m.kind === 'hog' && !this.hogSeen) { this.hogSeen = true; audio.say('Dikkat, bir kirpi! Ona basma, dikenli!', true); } }
    } else if (m.state === 'up') {
      m.rise = Math.min(1, m.rise + dt / .22);
      if (this.profile === 'toddler' && m.t > 2.4) { m.wave = true; if (!m.told) { m.told = true; audio.say('Bak, burada! Köstebeğe bas!', true); } }
      if (m.t >= m.dur) { m.state = 'down'; m.t = 0; if (m.kind !== 'hog' && this.profile === 'adult') { this.misses++; this.combo = 0; } }
    } else if (m.state === 'down' || (m.state === 'hit' && m.t > .75)) {
      m.rise = Math.max(0, m.rise - dt / .26); if (m.rise <= 0) { m.state = 'hidden'; m.t = 0; }
    }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;   // hedefe ulaşıldı: bitiş ekranı gelene kadar yeni puan/söz yok
    const tol = ev.source === 'camera' ? 1.25 : 1; let best = null, bd = 1e9;
    for (const m of this.moles) { const d = Math.hypot((ev.x - m.x) / (118 * this.S * tol), (ev.y - (m.y - 34 * this.S)) / (104 * this.S * tol)); if (d < 1 && d < bd) { best = m; bd = d; } }
    if (!best) return true;
    if (best.state === 'up' && best.rise > .25) this.whack(best);
    else { audio.sfx.dirt(); this.fx.burst(ev.x, ev.y, { n: 8, colors: ['#6a4a30', '#8a6440'], speed: 140, life: .4, size: 5, gravity: 500, dir: -Math.PI / 2, spread: 2 }); }
    return true;
  }
  whack(m) {
    m.state = 'hit'; m.t = 0; m.wave = false;
    const cx = m.x, cy = m.y - 80 * this.S;
    if (m.kind === 'hog') {
      audio.sfx.hit(); this.combo = 0; this.fx.burst(cx, cy, { n: 14, colors: ['#7a5432', '#f2e2c8'], speed: 260, life: .6, size: 5, gravity: 300 });
      if (this.profile === 'adult') { this.lives--; this.flash('AY, DİKENLİ!', '#ffb3a8'); if (this.lives <= 0) { audio.say('Ay! Kirpi dikenli.', true); this.later(.6, () => this.finish(false, 'KİRPİ KAZANDI!')); return; } }
      else { this.score = Math.max(0, this.score - 5); this.flash('AY, DİKENLİ!', '#ffb3a8'); }
      if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say('Ay, dikenli! Kirpiye basma.', true); }
      return;
    }
    this.hits++; this.combo++;
    const pts = m.kind === 'gold' ? 30 : 10 + Math.min(10, this.combo); this.score += pts;
    audio.sfx.bonk(); if (m.kind === 'gold') audio.sfx.coin(1.2);
    this.fx.ring(cx, cy, m.kind === 'gold' ? '#ffe27a' : '#ffffff', 20, 120 * this.S, .45, 8);
    this.fx.sparkle(cx, cy, m.kind === 'gold' ? '#ffe27a' : '#fff6a8', m.kind === 'gold' ? 26 : 12);
    this.fx.pop(cx, cy - 70 * this.S, '+' + pts, m.kind === 'gold' ? '#ffe27a' : '#ffffff', 44);
    if (this.hits >= this.goalCount) { this.ending = true; audio.say(this.profile === 'toddler' ? 'Yaşasın! Bütün köstebekleri buldun!' : 'Bütün köstebekleri yakaladın!', true); this.later(2.2, () => this.finish(true, 'KÖSTEBEK AVCISI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goalCount / 3)));
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, this.profile === 'toddler' ? 'Köstebekler çok mutlu!' : 'Köstebekler hızlanıyor!'); }
    let line = null;
    if (m.kind === 'gold') line = 'Altın köstebek! Süper!';
    else if (this.profile === 'toddler') line = this.hits % 3 === 0 ? `${NUM[this.hits]} köstebek! Aferin!` : CHEER_T[this.hits % CHEER_T.length];
    else if (this.hits % 5 === 0) line = `${NUM[this.hits] || this.hits} köstebek!`;
    if (line) audio.say(line, true);
  }

  // ---------------------------------------------------------------- çizim
  bg() {
    return layer('moles-bg-' + this.profile, g => {
      g.drawImage(bake('grass', W, H, { uA: [.17, .37, .1], uB: [.47, .68, .24], uSoil: [.22, .17, .1], uStripe: 0, uStripeW: 160, uDry: .22, uDensity: 1 }, null, 31), 0, 0, W, H);
      let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const near = (x, y, d) => this.moles.some(m => Math.hypot((x - m.x) / 1.3, y - m.y) < d * this.S);
      // yonca ve çiçekler
      for (let i = 0; i < 70; i++) { const x = r() * W, y = 140 + r() * (H - 140); if (near(x, y, 130)) continue; const kind = i % 3;
        if (kind === 0) { for (let p = 0; p < 7; p++) { const a = p / 7 * TAU; ellipse(g, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 5.5, 2.6, '#fbfaf4', a); } circle(g, x, y, 3.6, rg(g, x - 1, y - 1, 0, x, y, 3.6, ['#ffe680', '#e0a010'])); }
        else if (kind === 1) { for (let p = 0; p < 10; p++) { const a = p / 10 * TAU; ellipse(g, x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4.6, 2, '#ffd23a', a); } circle(g, x, y, 3.2, '#e8a010'); }
        else { for (const a of [0, 2.1, 4.2]) { const d = g.createRadialGradient(x + Math.cos(a) * 5 - 1, y + Math.sin(a) * 5 - 1, 0, x + Math.cos(a) * 5, y + Math.sin(a) * 5, 6); d.addColorStop(0, '#7ac850'); d.addColorStop(1, '#3a7a22'); g.fillStyle = d; g.beginPath(); g.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 5.5, 0, TAU); g.fill(); } } }
      // havuç sırası (köstebeklerin peşinde olduğu bahçe)
      for (const [x0, y0] of [[70, 200], [1210, 200]]) for (let i = 0; i < 5; i++) { const x = x0 + (i % 2) * 18 - 9, y = y0 + i * 100;
        softShadow(g, x, y + 4, 16, 7, .3, 3, 4); const d = g.createLinearGradient(x - 10, y, x + 10, y); d.addColorStop(0, '#e86a1a'); d.addColorStop(.5, '#ffa040'); d.addColorStop(1, '#c84a10'); g.fillStyle = d; g.beginPath(); g.ellipse(x, y, 11, 8, 0, 0, TAU); g.fill();
        for (let l = 0; l < 6; l++) { const a = -Math.PI / 2 + (l - 2.5) * .32; g.strokeStyle = l % 2 ? '#3a8a2a' : '#5aaa3a'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 5); g.quadraticCurveTo(x + Math.cos(a) * 18, y - 5 + Math.sin(a) * 14, x + Math.cos(a) * 34, y - 5 + Math.sin(a) * 30); g.stroke(); } }
      // tümsekler + saçılmış toprak
      const { rx } = this.holeR;
      for (const m of this.moles) {
        const w = 300 * this.S, h = w * .62; softShadow(g, m.x + 6, m.y + 10, w * .46, h * .44, .35, 8, 10);
        g.drawImage(bake('mound', 256, 256, { uA: [.44, .3, .19] }, null, 5 + m.seed % 5), m.x - w / 2, m.y - h / 2, w, h);
        for (let i = 0; i < 26; i++) { const a = r() * TAU, d = w * (.42 + r() * .2), x = m.x + Math.cos(a) * d, y = m.y + Math.sin(a) * d * .62; circle(g, x, y, 1.5 + r() * 3.5, ['#5a3e28', '#7a5838', '#4a3220'][i % 3]); }
      }
      g.globalAlpha = .25; g.drawImage(bake('leafshade', W, H, {}, null, 19), 0, 0, W, H); g.globalAlpha = 1;
    });
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H);
    const { rx, ry } = this.holeR;
    for (const m of this.moles) {
      if (m.state === 'hidden' || m.state === 'pre') { if (m.state === 'pre') { const k = Math.sin(m.t * 40) * 3; ellipse(g, m.x + k, m.y + 2, rx * .9, ry * .7, 'rgba(40,24,12,.35)'); } continue; }
      const s = this.S, oy = m.y + (1 - m.rise) * 128 * s;
      g.save(); g.beginPath(); g.rect(0, 0, W, m.y); g.ellipse(m.x, m.y, rx, ry, 0, 0, TAU); g.clip();
      if (m.kind === 'gold' && m.state === 'up') glow(g, m.x, m.y - 70 * s, 110 * s, '#ffe27a', .45 + .2 * Math.sin(t * 6));
      drawCritter(g, m, m.x, oy, s, t);
      g.restore();
      // ön dudak: deliğin ön kenarı gövdenin altını örter
      g.save(); g.lineCap = 'round'; g.strokeStyle = '#3a2618'; g.lineWidth = 9 * s; g.beginPath(); g.ellipse(m.x, m.y + 1, rx * 1.02, ry * 1.04, 0, .15, Math.PI - .15); g.stroke();
      g.strokeStyle = 'rgba(150,110,70,.7)'; g.lineWidth = 3.5 * s; g.beginPath(); g.ellipse(m.x, m.y + 5 * s, rx * 1.06, ry * 1.08, 0, .25, Math.PI - .25); g.stroke(); g.restore();
      if (m.state === 'hit' && m.kind !== 'hog') for (let i = 0; i < 3; i++) { const a = t * 6 + i * TAU / 3; star(g, m.x + Math.cos(a) * 42 * s, oy - 128 * s + Math.sin(a) * 12 * s, 9 * s, '#ffe680', 5, .45, t * 4); }
    }
    vignette(g, .25, 380);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#fffaf0', '#f0e2c8']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#c8964a', 5);
    g.save(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 42, 0, TAU); g.fillStyle = rg(g, x0 + 50, y0 + 40, 4, x0 + 62, y0 + h / 2, 44, ['#a8e070', '#4a8a2a']); g.fill(); g.clip();
    drawCritter(g, { kind: 'mole', state: 'up', blink: (t % 3) < .12, look: 0, wave: false, t: 0 }, x0 + 62, y0 + h / 2 + 66, .62, t); g.restore();
    g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 42, 0, TAU); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
    text(g, 'KÖSTEBEK YAKALA', 702, y0 + 40, 27, '#4a2a10', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goalCount}`, 702, y0 + 78, 30, '#8a5a2a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) {
    const w = s * 2.6; g.drawImage(bake('mound', 256, 256, { uA: [.44, .3, .19] }, null, 5), x - w / 2, y + s * .2 - w * .31, w, w * .62);
    g.save(); g.beginPath(); g.rect(x - w, y - w, w * 2, w + s * .2); g.clip(); drawCritter(g, { kind: 'mole', state: 'up', blink: false, look: 0, wave: false, t: 0 }, x, y + s * .25, s / 90, t); g.restore();
  }
}
register(Moles);
