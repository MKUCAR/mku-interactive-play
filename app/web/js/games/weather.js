// Hava Durumu — pencereden havaya bak, çocuğu havaya göre giydir! Güneşli: şapka, güneş gözlüğü, şort.
// Yağmurlu: şemsiye, yağmurluk, çizme. Karlı: bere, mont, eldiven. Rüzgârlı: atkı, uçurtma, rüzgârlık.
// Etraftaki eşyalardan doğrusuna bas: çocuğun üstüne geçer. Minik: 2 eşya, doğrusu parlar. Çocuk: 3 eşya. Yetişkin: 3 eşya, yanlış eşya puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const WX = {
  sun: { n: 'Güneşli', say: 'Hava güneşli! Ne giyelim?', items: ['cap', 'glasses', 'shorts'] },
  rain: { n: 'Yağmurlu', say: 'Yağmur yağıyor! Ne giyelim?', items: ['umbrella', 'raincoat', 'boots'] },
  snow: { n: 'Karlı', say: 'Kar yağıyor! Ne giyelim?', items: ['beanie', 'coat', 'gloves'] },
};
const IT = {
  cap: { n: 'şapka', acc: 'şapkayı' }, glasses: { n: 'güneş gözlüğü', acc: 'güneş gözlüğünü' }, shorts: { n: 'şort', acc: 'şortu' },
  umbrella: { n: 'şemsiye', acc: 'şemsiyeyi' }, raincoat: { n: 'yağmurluk', acc: 'yağmurluğu' }, boots: { n: 'çizme', acc: 'çizmeleri' },
  beanie: { n: 'bere', acc: 'bereyi' }, coat: { n: 'mont', acc: 'montu' }, gloves: { n: 'eldiven', acc: 'eldivenleri' },
};
const KID = { x: 640, y: 500 };
const SLOTS = [[150, 230], [150, 440], [170, 600], [1130, 230], [1130, 440], [1110, 600], [370, 560], [910, 560], [360, 300]];
const NUM = ['', 'Bir', 'İki', 'Üç'];

function item(g, k, x, y, s, t) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (k === 'cap') { ellipse(g, 10, 14, 58, 14, '#c8a040'); g.fillStyle = lg(g, -36, -30, 36, 10, ['#ffe080', '#e8b840']); g.beginPath(); g.ellipse(0, 6, 38, 34, 0, Math.PI, TAU); g.fill(); rrect(g, -38, -2, 76, 10, 3, '#ff5a4a'); for (let i = -30; i < 30; i += 8) { g.strokeStyle = 'rgba(120,80,10,.3)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(i, -24); g.lineTo(i + 6, 4); g.stroke(); } }
  else if (k === 'glasses') { for (const d of [-1, 1]) { ellipse(g, d * 24, 0, 22, 16, lg(g, 0, -16, 0, 16, ['#3a4a6a', '#0a0e1a'])); ellipse(g, d * 24 - 8, -6, 6, 3, 'rgba(255,255,255,.5)'); g.strokeStyle = '#ff3a8a'; g.lineWidth = 4; g.beginPath(); g.ellipse(d * 24, 0, 22, 16, 0, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(-4, -4); g.quadraticCurveTo(0, -10, 4, -4); g.stroke(); }
  else if (k === 'shorts') { g.fillStyle = lg(g, -36, 0, 36, 0, ['#1a8ad8', '#4ab8ff', '#1a8ad8']); g.beginPath(); g.moveTo(-36, -24); g.lineTo(36, -24); g.lineTo(40, 30); g.lineTo(6, 30); g.lineTo(0, 4); g.lineTo(-6, 30); g.lineTo(-40, 30); g.closePath(); g.fill(); rrect(g, -36, -28, 72, 10, 3, '#0a5aa8'); for (const p of [[-20, 8], [18, 14], [-10, 20], [26, -6]]) circle(g, p[0], p[1], 4, '#ffe060'); }
  else if (k === 'umbrella') { g.strokeStyle = '#4a3a2a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -30); g.lineTo(0, 44); g.arc(-8, 44, 8, 0, Math.PI); g.stroke(); const cols = ['#ff4a3a', '#ffd02a', '#3ac84a', '#2a8aff']; for (let i = 0; i < 4; i++) { g.fillStyle = cols[i]; g.beginPath(); g.moveTo(0, -46); g.arc(0, -10, 56, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); g.closePath(); g.fill(); } g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(-20, -36, 18, 8, -.5, 0, TAU); g.fill(); }
  else if (k === 'raincoat') { g.fillStyle = lg(g, -40, 0, 40, 0, ['#e8b800', '#ffe040', '#d8a800']); g.beginPath(); g.moveTo(-20, -44); g.lineTo(20, -44); g.lineTo(46, -20); g.lineTo(40, 44); g.lineTo(-40, 44); g.lineTo(-46, -20); g.closePath(); g.fill(); g.strokeStyle = '#a87800'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -40); g.lineTo(0, 44); g.stroke(); for (let i = 0; i < 4; i++) circle(g, 6, -26 + i * 18, 3.5, '#5a3a00'); }
  else if (k === 'boots') { for (const d of [-1, 1]) { g.save(); g.translate(d * 22, 0); rrect(g, -14, -34, 28, 54, 6, lg(g, -14, 0, 14, 0, ['#c8201a', '#ff4a3a', '#b8100a'])); ellipse(g, 6, 22, 22, 11, '#b8100a'); rrect(g, -14, -36, 28, 8, 3, '#ffffff'); ellipse(g, -4, -16, 3, 10, 'rgba(255,255,255,.35)'); g.restore(); } }
  else if (k === 'beanie') { g.fillStyle = lg(g, -40, -40, 40, 10, ['#ff6a9a', '#d83a6a']); g.beginPath(); g.ellipse(0, 6, 40, 40, 0, Math.PI, TAU); g.fill(); rrect(g, -42, 0, 84, 18, 8, '#ffffff'); for (let i = -36; i <= 36; i += 8) { g.strokeStyle = 'rgba(160,20,60,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(i, -30 + Math.abs(i) * .4); g.lineTo(i, 0); g.stroke(); } for (let i = 0; i < 12; i++) circle(g, Math.cos(i * .52) * 10, -40 + Math.sin(i * .52) * 10, 7, '#ffffff'); }
  else if (k === 'coat') { g.fillStyle = lg(g, -46, 0, 46, 0, ['#1a5a3a', '#2a8a5a', '#1a5a3a']); g.beginPath(); g.moveTo(-22, -46); g.lineTo(22, -46); g.lineTo(50, -22); g.lineTo(44, 48); g.lineTo(-44, 48); g.lineTo(-50, -22); g.closePath(); g.fill(); for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-44, -14 + i * 18); g.lineTo(44, -14 + i * 18); g.stroke(); } rrect(g, -24, -52, 48, 14, 7, '#f4f0e8'); g.strokeStyle = '#c8c8c8'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -40); g.lineTo(0, 48); g.stroke(); }
  else if (k === 'gloves') { for (const d of [-1, 1]) { g.save(); g.translate(d * 26, 0); g.scale(d, 1); ellipse(g, 0, -4, 20, 26, lg(g, -20, 0, 20, 0, ['#2a6ad8', '#5a9aff'])); ellipse(g, 18, -10, 8, 13, '#3a7ae8', .5); rrect(g, -18, 16, 36, 14, 5, '#ffffff'); for (let i = 0; i < 3; i++) circle(g, -8 + i * 8, -10, 2.5, '#ffffff'); g.restore(); } }
  g.restore();
}
function kid(g, x, y, s, worn, t, wx) {
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(g, 0, 150, 90, 18, .45, 0, 0);
  const skin = '#ffd9b8', bob = Math.sin(t * 2) * 2;
  // bacaklar ve ayaklar
  for (const d of [-1, 1]) { rrect(g, d * 20 - 11, 60, 22, 76, 10, '#3a4a8a'); if (worn.has('boots')) { g.save(); g.translate(d * 20, 130); item(g, 'boots', 0, 0, .55, t); g.restore(); } else ellipse(g, d * 22, 142, 20, 10, '#ffffff'); }
  if (worn.has('shorts')) { g.save(); g.translate(0, 70); item(g, 'shorts', 0, 0, .95, t); g.restore(); for (const d of [-1, 1]) rrect(g, d * 20 - 10, 98, 20, 36, 9, skin); }
  // gövde
  if (worn.has('coat')) item(g, 'coat', 0, 18, 1.15, t); else if (worn.has('raincoat')) item(g, 'raincoat', 0, 18, 1.15, t);
  else { rrect(g, -42, -32, 84, 100, 30, lg(g, -42, 0, 42, 0, ['#e85a8a', '#ff8ab0', '#e85a8a'])); circle(g, 0, 14, 12, 'rgba(255,255,255,.7)'); }
  // kollar
  for (const d of [-1, 1]) { g.strokeStyle = worn.has('coat') ? '#2a8a5a' : worn.has('raincoat') ? '#f0c800' : '#ff8ab0'; g.lineWidth = 20; g.lineCap = 'round'; g.beginPath(); g.moveTo(d * 40, -20); g.lineTo(d * 60, 40); g.stroke(); if (worn.has('gloves')) { ellipse(g, d * 62, 50, 13, 16, '#3a7ae8'); } else circle(g, d * 62, 50, 11, skin); }
  if (worn.has('umbrella')) { g.save(); g.translate(64, -40); item(g, 'umbrella', 0, 0, 1.5, t); g.restore(); }
  // baş
  g.save(); g.translate(0, bob);
  circle(g, 0, -80, 48, rg(g, -14, -96, 6, 0, -80, 50, ['#fff0e4', skin, '#eab494']));
  g.fillStyle = '#4a2a14'; g.beginPath(); g.arc(0, -88, 50, Math.PI * 1.05, Math.PI * 1.95); g.quadraticCurveTo(10, -110, -30, -100); g.fill();
  if (worn.has('glasses')) item(g, 'glasses', 0, -84, .9, t); else for (const ex of [-16, 16]) { ellipse(g, ex, -82, 7, 8, '#ffffff'); circle(g, ex, -81, 5, '#2a1a10'); circle(g, ex - 2, -83, 1.8, '#ffffff'); }
  const happy = wx && WX[wx].items.every(k => worn.has(k));
  g.strokeStyle = '#a0402a'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); if (happy) g.arc(0, -66, 13, .15, Math.PI - .15); else g.arc(0, -62, 9, .3, Math.PI - .3); g.stroke();
  ellipse(g, -28, -66, 8, 5, 'rgba(255,130,140,.45)'); ellipse(g, 28, -66, 8, 5, 'rgba(255,130,140,.45)');
  if (worn.has('cap')) item(g, 'cap', 0, -122, 1.2, t);
  if (worn.has('beanie')) item(g, 'beanie', 0, -118, 1.25, t);
  g.restore();
  g.restore();
}

export class Weather extends Game {
  static meta = {
    id: 'weather', title: 'Hava Durumu', tagline: 'Havaya bak, çocuğu doğru giydir: yağmurda şemsiye, karda bere!', category: 'Eğitim',
    color: '#2aa8ff', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Pencereden havaya bak', say: 'Pencereden bak: hava güneşli mi, yağmurlu mu, karlı mı?' },
      { text: 'Doğru eşyaya bas', say: 'Havaya uygun eşyanın üstüne bas, arkadaşımız giyinsin!' },
    ],
  };
  setup() {
    this.need = { toddler: 2, child: 3, adult: 3 }[this.profile];
    this.goal = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 130 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.dressed = 0; this.flies = []; this.wx = null; this.prevWx = null;
    this.parts = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), v: .3 + Math.random() * .4 }));
    this.newWeather(true);
  }
  get progress() { return (this.dressed + this.got / this.need * .9) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { return this.its; }
  endSub() { return `${this.dressed} kez giyindi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newWeather(first) {
    let w; do { w = Object.keys(WX)[Math.floor(this.random() * 3)]; } while (w === this.prevWx);
    this.wx = this.prevWx = w; this.worn = new Set(); this.got = 0; this.happy = -1;
    const right = WX[w].items.slice(0, this.need), wrong = Object.keys(IT).filter(k => !WX[w].items.includes(k)).sort(() => this.random() - .5).slice(0, this.profile === 'toddler' ? 2 : this.profile === 'child' ? 3 : 5);
    const ks = [...right, ...wrong].sort(() => this.random() - .5), slots = [...SLOTS.keys()].sort(() => this.random() - .5);
    this.its = ks.map((k, i) => ({ k, x: SLOTS[slots[i]][0], y: SLOTS[slots[i]][1], ok: right.includes(k), born: this.time + i * .07 }));
    this.later(first ? .4 : .1, () => audio.say(WX[w].say, true));
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const p of this.parts) { p.y += p.v * dt * (this.wx === 'rain' ? 2.4 : this.wx === 'snow' ? .35 : 0); if (this.wx === 'snow') p.x += Math.sin(this.time + p.v * 9) * .02 * dt; if (p.y > 1) { p.y = 0; p.x = Math.random(); } }
    for (const f of this.flies) f.t += dt * 1.8;
    for (const f of this.flies.filter(f => f.t >= 1)) { this.worn.add(f.k); audio.sfx.soft(); }
    this.flies = this.flies.filter(f => f.t < 1);
    if (!this.ending && this.happy < 0 && this.time - this.talkT > 10) { this.talkT = this.time; audio.say(`${WX[this.wx].n} havada başka ne lazım?`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.dressed >= 3, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.happy >= 0) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, it = this.its.find(i => !i.used && Math.hypot(ev.x - i.x, ev.y - i.y) < 85 * tol);
    if (!it) return true;
    if (!it.ok) {
      it.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${WX[this.wx].n} havada ${IT[it.k].n} mi? Olmaz! Başka bir şey bul.`, true); }
      return true;
    }
    it.used = true; this.flies.push({ k: it.k, x0: it.x, y0: it.y, t: 0 }); this.got++; this.hits++; this.combo++; this.score += 15; this.talkT = this.time;
    audio.sfx.good(); this.fx.burst(it.x, it.y, { n: 16, colors: ['#ffffff', '#ffe27a', '#8ad8ff'], speed: 240, life: .6, size: 6, gravity: 300 });
    if (this.got >= this.need) { this.later(.7, () => this.done()); audio.say(`${cap(IT[it.k].n)}!`, true); return true; }
    audio.say(`${cap(IT[it.k].n)}! Aferin. Başka ne lazım?`, true);
    return true;
  }
  done() {
    this.happy = this.time; this.dressed++; this.score += 40; audio.sfx.cheer();
    this.fx.confetti(KID.x, KID.y - 200, ['#ffe27a', '#ff8ab0', '#8ad8ff'], 50);
    audio.say({ sun: 'Hazırım! Güneşte oynamaya gidiyorum!', rain: 'Hazırım! Artık ıslanmam!', snow: 'Hazırım! Hadi kardan adam yapalım!' }[this.wx], true);
    if (this.dressed >= this.goal) { this.ending = true; this.later(3.4, () => this.finish(true, 'HAVA UZMANI!')); return; }
    this.stage = Math.min(3, this.dressed + 1);
    this.later(3.6, () => { this.showBanner(`ETAP ${this.stage}`, 'Hava değişiyor!'); this.newWeather(false); });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fbe8c8', '#f4d8b0']); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 46) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, 0, 22, 430); }
    // zemin: ahşap
    let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let y = 430; y < H; y += 34) for (let x = -((y / 34) % 2) * 90; x < W; x += 180) { const tn = 160 + r() * 30 | 0; g.fillStyle = `rgb(${tn},${tn - 50},${tn - 100})`; g.fillRect(x, y, 178, 32); }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 430, W, 6);
    // halı
    ellipse(g, KID.x, KID.y + 186, 260, 50, lg(g, 0, KID.y + 90, 0, KID.y + 210, ['#a85aff', '#7a3ad8'])); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 4; g.setLineDash([12, 8]); g.beginPath(); g.ellipse(KID.x, KID.y + 186, 230, 40, 0, 0, TAU); g.stroke(); g.setLineDash([]);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // pencere (hava durumu)
    const wx = this.wx, fx = 480, fy = 30, fw = 320, fh = 160;
    g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 16; rrect(g, fx - 14, fy - 14, fw + 28, fh + 28, 10, '#ffffff'); g.restore();
    g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
    g.fillStyle = lg(g, 0, fy, 0, fy + fh, wx === 'sun' ? ['#3aa0ff', '#a8dcff'] : wx === 'rain' ? ['#5a6a7a', '#9aa4b0'] : ['#a8b8cc', '#e8eef6']); g.fillRect(fx, fy, fw, fh);
    if (wx === 'sun') { glow(g, fx + 250, fy + 70, 120, '#fff6c0', .8); circle(g, fx + 250, fy + 70, 40, rg(g, fx + 240, fy + 60, 4, fx + 250, fy + 70, 40, ['#ffffff', '#ffe060', '#ffb81a'])); g.save(); g.translate(fx + 250, fy + 70); g.rotate(t * .4); g.strokeStyle = '#ffd040'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); g.beginPath(); g.moveTo(52, 0); g.lineTo(68, 0); g.stroke(); } g.restore(); }
    const cloud = (x, y, s, c) => { for (const [dx, dy, rr] of [[-40, 6, 30], [0, -8, 40], [40, 6, 30]]) circle(g, x + dx * s, y + dy * s, rr * s, c); };
    if (wx !== 'sun') { cloud(fx + 90, fy + 50, 1.2, wx === 'rain' ? '#6a7480' : '#f4f6fa'); cloud(fx + 250, fy + 40, 1, wx === 'rain' ? '#5a6470' : '#e8ecf2'); } else cloud(fx + 80, fy + 60, .8, '#ffffff');
    if (wx === 'rain') { g.strokeStyle = 'rgba(200,220,255,.8)'; g.lineWidth = 2; g.beginPath(); for (const p of this.parts) { const x = fx + p.x * fw, y = fy + p.y * fh; g.moveTo(x, y); g.lineTo(x - 3, y + 14); } g.stroke(); }
    if (wx === 'snow') for (const p of this.parts) circle(g, fx + p.x * fw, fy + p.y * fh, 3, '#ffffff');
    g.fillStyle = wx === 'snow' ? '#ffffff' : '#6ab84a'; g.fillRect(fx, fy + fh - 30, fw, 30);
    g.restore();
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.beginPath(); g.moveTo(fx + fw / 2, fy); g.lineTo(fx + fw / 2, fy + fh); g.moveTo(fx, fy + fh / 2); g.lineTo(fx + fw, fy + fh / 2); g.stroke();
    rrect(g, fx - 24, fy + fh + 10, fw + 48, 16, 6, '#e8d8c0');
    rrect(g, fx + fw / 2 - 90, fy + fh + 30, 180, 40, 20, 'rgba(255,255,255,.95)', '#2aa8ff', 3); text(g, WX[wx].n.toLocaleUpperCase('tr-TR'), fx + fw / 2, fy + fh + 50, 22, '#1a4a7a', { stroke: null, shadowBlur: 0 });
    kid(g, KID.x, KID.y, 1.28, this.worn, t, wx);
    for (const it of this.its) {
      if (it.used) continue; const k = clamp((this.time - it.born) / .35, 0, 1); if (k <= 0) continue;
      const sh = it.shake ? Math.sin(t * 50) * 7 * it.shake : 0; if (it.shake) it.shake = Math.max(0, it.shake - .03);
      if (it.ok && this.happy < 0 && this.profile !== 'adult' && (this.profile === 'toddler' || this.time - this.talkT > 5)) glow(g, it.x, it.y, 100, '#fff6a0', .45 + .2 * Math.sin(t * 5));
      g.save(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 14; circle(g, it.x, it.y, 74 * k, 'rgba(255,255,255,.85)'); g.restore();
      circle(g, it.x, it.y, 74 * k, null, '#2aa8ff55', 3);
      item(g, it.k, it.x + sh, it.y - 4, 1.05 * k, t);
      text(g, IT[it.k].n.toLocaleUpperCase('tr-TR'), it.x, it.y + 88, 18, '#3a2a1a', { stroke: 'rgba(255,255,255,.9)', shadowBlur: 0 });
    }
    for (const f of this.flies) { const k = f.t, x = f.x0 + (KID.x - f.x0) * k, y = f.y0 + (KID.y - 60 - f.y0) * k - Math.sin(k * Math.PI) * 120; item(g, f.k, x, y, 1 - .3 * k, t); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 940, 20, 300, 46, 23, 'rgba(255,255,255,.92)', '#2aa8ff', 3); text(g, `${this.got} / ${this.need} eşya · ${this.dressed}/${this.goal}`, 1090, 43, 20, '#1a4a7a', { stroke: null, shadowBlur: 0 }); }
    vignette(g, .18, 460);
  }
  drawIcon(g, x, y, s, t) { item(g, 'umbrella', x - s * .12, y, s / 110, t); item(g, 'boots', x + s * .28, y + s * .3, s / 260, t); }
}
const cap = s => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);
register(Weather);
