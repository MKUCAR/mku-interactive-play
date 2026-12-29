// Hayvan Evleri — ortada bir hayvan belirir: "Köpek nerede yaşar?" Doğru evin üstüne bas: hayvan sevinçle evine
// yürür, sesini çıkarır. Evler: kulübe, mağara, göl, kuş yuvası, ağaç kovuğu, toprak yuva, kedi sepeti.
// Minik: 3 ev, 4 saniye sonra doğru ev parlar. Çocuk: 4 ev. Yetişkin: 5 ev, yanlış ev puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import { ANIMALS, drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const HOMES = {
  kennel: { name: 'Kulübe', loc: 'kulübede', dat: 'kulübesine' }, cave: { name: 'Mağara', loc: 'mağarada', dat: 'mağarasına' },
  pond: { name: 'Göl', loc: 'gölde', dat: 'gölüne' }, nest: { name: 'Kuş yuvası', loc: 'kuş yuvasında', dat: 'yuvasına' },
  hollow: { name: 'Ağaç kovuğu', loc: 'ağaç kovuğunda', dat: 'kovuğuna' }, burrow: { name: 'Toprak yuva', loc: 'toprak yuvada', dat: 'yuvasına' },
  basket: { name: 'Sepet', loc: 'sepette', dat: 'sepetine' },
};
const LIVES = { dog: 'kennel', bear: 'cave', frog: 'pond', duck: 'pond', bird: 'nest', owl: 'hollow', rabbit: 'burrow', cat: 'basket' };

function home(g, k, x, y, s, t) {
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(g, 8, 52, 105, 26, .45, 0, 0);
  if (k === 'kennel') {
    rrect(g, -70, -40, 140, 95, 6, lg(g, -70, 0, 70, 0, ['#a86a34', '#d08c48', '#9a5a28']));
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(70,35,10,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-70, -26 + i * 15); g.lineTo(70, -26 + i * 15); g.stroke(); }
    g.fillStyle = lg(g, 0, -100, 0, -30, ['#d83a2a', '#8a1a12']); g.beginPath(); g.moveTo(-86, -34); g.lineTo(0, -104); g.lineTo(86, -34); g.closePath(); g.fill();
    g.fillStyle = '#2a140a'; g.beginPath(); g.moveTo(-30, 55); g.lineTo(-30, 0); g.arc(0, 0, 30, Math.PI, 0); g.lineTo(30, 55); g.fill();
    rrect(g, -24, -66, 48, 16, 4, '#f4e4c0'); text(g, 'HAV', 0, -58, 13, '#6a3a14', { stroke: null, shadowBlur: 0 });
    ellipse(g, 52, 62, 18, 7, '#c83a3a'); ellipse(g, 52, 60, 13, 4, '#8a5a3a');
  } else if (k === 'cave') {
    g.fillStyle = rg(g, -30, -50, 10, 0, 0, 120, ['#b8b0a4', '#8a8478', '#4a4640']); g.beginPath(); g.moveTo(-110, 55); g.bezierCurveTo(-120, -40, -60, -100, 0, -96); g.bezierCurveTo(70, -100, 125, -30, 110, 55); g.closePath(); g.fill();
    for (let i = 0; i < 10; i++) ellipse(g, -80 + i * 18, -40 + Math.sin(i * 1.7) * 30, 14, 9, 'rgba(60,56,50,.25)', i);
    g.fillStyle = rg(g, 0, 30, 4, 0, 30, 60, ['#000000', '#1a1612']); g.beginPath(); g.moveTo(-48, 55); g.bezierCurveTo(-52, -10, -20, -38, 0, -38); g.bezierCurveTo(24, -38, 52, -8, 48, 55); g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = '#5a7a2a'; g.beginPath(); g.ellipse(-100 + i * 50, 52, 16, 7, 0, 0, TAU); g.fill(); }
  } else if (k === 'pond') {
    ellipse(g, 0, 18, 118, 58, '#6a5a3a'); ellipse(g, 0, 16, 110, 52, rg(g, -30, 0, 10, 0, 16, 110, ['#7ad8f0', '#2a98c0', '#1a5a80']));
    g.save(); g.globalAlpha = .5; g.strokeStyle = '#ffffff'; g.lineWidth = 2; const p = (t * .5) % 1; g.beginPath(); g.ellipse(30, 20, 20 + p * 40, 8 + p * 16, 0, 0, TAU); g.globalAlpha = .5 * (1 - p); g.stroke(); g.restore();
    for (const [lx, ly, a] of [[-60, 10, .3], [40, 36, 2.2], [70, -4, 4]]) { g.fillStyle = '#4aa83a'; g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, 18, a, a + TAU * .88); g.closePath(); g.fill(); }
    circle(g, -60, 6, 5, '#ff9ad0');
    for (let i = 0; i < 9; i++) { g.strokeStyle = '#3a7a2a'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(90 + i * 4, 40); g.lineTo(96 + i * 5, -10 - i % 3 * 10); g.stroke(); } ellipse(g, 104, -16, 5, 12, '#6a4a2a');
  } else if (k === 'nest') {
    rrect(g, -12, -20, 24, 76, 8, lg(g, -12, 0, 12, 0, ['#5a3a1e', '#8a6038', '#4a2e14']));
    g.strokeStyle = '#6a4a28'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(-50, -40, -90, -46); g.stroke();
    for (const [lx, ly] of [[-90, -50], [-60, -64], [-104, -30]]) ellipse(g, lx, ly, 22, 11, '#4aa83a', -.5);
    for (let i = 0; i < 70; i++) { const a = i * 2.4, rr = 40 + (i * 7) % 18; g.strokeStyle = ['#8a6a3a', '#a8844a', '#6a4a24'][i % 3]; g.lineWidth = 3.5; g.beginPath(); g.moveTo(Math.cos(a) * rr - 12, -30 + Math.sin(a) * rr * .4); g.lineTo(Math.cos(a) * rr + 12, -30 + Math.sin(a) * rr * .4 + 4); g.stroke(); }
    ellipse(g, 0, -32, 34, 12, '#4a3218'); for (const ex of [-14, 2, 16]) ellipse(g, ex, -36, 9, 11, rg(g, ex - 3, -40, 1, ex, -36, 11, ['#ffffff', '#cfe8f8']));
  } else if (k === 'hollow') {
    g.fillStyle = lg(g, -55, 0, 55, 0, ['#4a2e16', '#8a5e34', '#5a3a1e']); g.beginPath(); g.moveTo(-50, 58); g.lineTo(-40, -70); g.lineTo(40, -70); g.lineTo(55, 58); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,15,5,.4)'; g.lineWidth = 2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 12, 58); g.bezierCurveTo(i * 10 + 4, 0, i * 11 - 4, -60, i * 9, -70); g.stroke(); }
    ellipse(g, 0, -12, 24, 30, '#1a0e04'); ellipse(g, 0, -12, 24, 30, null); g.strokeStyle = '#a87a4a'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, -12, 26, 32, 0, 0, TAU); g.stroke();
    for (let i = 0; i < 20; i++) circle(g, -60 + (i % 7) * 20, -84 - Math.floor(i / 7) * 16 + Math.sin(i) * 6, 22, rg(g, -64 + (i % 7) * 20, -88 - Math.floor(i / 7) * 16, 2, -60 + (i % 7) * 20, -84 - Math.floor(i / 7) * 16, 22, ['#7ac04a', '#3a7a22']));
  } else if (k === 'burrow') {
    ellipse(g, 0, 20, 100, 46, rg(g, -20, 0, 10, 0, 20, 100, ['#e0b880', '#b8884e', '#7a5230'])); for (let i = 0; i < 16; i++) circle(g, Math.cos(i * 2.4) * 80, 20 + Math.sin(i * 2.4) * 34, 4 + i % 3, 'rgba(90,60,30,.5)');
    ellipse(g, 0, 22, 40, 24, rg(g, 0, 26, 2, 0, 22, 40, ['#000000', '#2a1a0a']));
    for (let i = 0; i < 14; i++) { g.strokeStyle = i % 2 ? '#4a9a2a' : '#6ab83a'; g.lineWidth = 4; g.lineCap = 'round'; const gx = -90 + i * 14; g.beginPath(); g.moveTo(gx, -10); g.lineTo(gx + (i % 3 - 1) * 6, -30 - i % 4 * 5); g.stroke(); }
    rrect(g, 60, 30, 8, 26, 3, '#ff8a2a'); for (const a of [-.4, 0, .4]) ellipse(g, 64 + Math.sin(a) * 10, 26 - 10, 4, 12, '#3a9a2a', a);
  } else if (k === 'basket') {
    ellipse(g, 0, 10, 100, 54, lg(g, -100, 0, 100, 0, ['#b88040', '#e0a860', '#a87030']));
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.strokeStyle = 'rgba(90,50,10,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(Math.cos(a) * 82, 10 + Math.sin(a) * 44); g.lineTo(Math.cos(a) * 100, 10 + Math.sin(a) * 54); g.stroke(); }
    ellipse(g, 0, 8, 78, 40, rg(g, -20, -6, 6, 0, 8, 80, ['#ffb0c8', '#e86a9a', '#a83a6a']));
    for (let i = 0; i < 8; i++) circle(g, Math.cos(i * .8) * 40, 8 + Math.sin(i * .8) * 20, 3, 'rgba(255,255,255,.5)');
    ellipse(g, 40, 0, 12, 12, '#5aa8f0'); g.strokeStyle = '#5aa8f0'; g.lineWidth = 2; g.beginPath(); g.moveTo(52, 0); g.quadraticCurveTo(70, -10, 64, 20); g.stroke();
  }
  g.restore();
}

export class Homes extends Game {
  static meta = {
    id: 'homes', title: 'Hayvan Evleri', tagline: 'Her hayvanı evine götür: köpek kulübeye, ayı mağaraya!', category: 'Eğitim',
    color: '#a86a34', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Hayvan nerede yaşar?', say: 'Ortada bir hayvan var. Bu hayvan nerede yaşar?' },
      { text: 'Doğru evin üstüne bas', say: 'Doğru evin üstüne bas, hayvan evine gitsin!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile];
    this.nh = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cur = null; this.walk = null; this.prev = null; this.homesSlots = [];
    this.later(.4, () => this.next(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { return this.homesSlots; }
  endSub() { return `${this.hits} hayvan evine gitti`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    let a; do { a = ANIMALS[Math.floor(this.random() * ANIMALS.length)]; } while (this.prev && a.id === this.prev && this.random() < .9);
    this.prev = a.id; const right = LIVES[a.id];
    const others = Object.keys(HOMES).filter(k => k !== right && !(right === 'pond' && k === 'pond')).sort(() => this.random() - .5).slice(0, this.nh - 1);
    const ks = [right, ...others].sort(() => this.random() - .5);
    const pos = { 3: [[230, 440], [1050, 440], [640, 640]], 4: [[210, 300], [1070, 300], [260, 590], [1020, 590]], 5: [[180, 290], [1100, 290], [200, 590], [1080, 590], [640, 650]] }[this.nh];
    this.homesSlots = ks.map((k, i) => ({ k, x: pos[i][0], y: pos[i][1], born: this.time + i * .08 }));
    this.cur = { a, born: this.time, askT: this.time }; this.walk = null;
    audio.say(`${a.nom} nerede yaşar?`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.walk) this.walk.t = Math.min(1, this.walk.t + dt * .8);
    if (this.cur && !this.walk && this.time - this.cur.askT > 9 && !this.ending) { this.cur.askT = this.time; audio.say(`${this.cur.a.nom} nerede yaşar? Evini bul!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.walk) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, h = this.homesSlots.find(h => Math.hypot(ev.x - h.x, ev.y - h.y + 20) < 120 * tol);
    if (!h) return true;
    const a = this.cur.a;
    if (h.k !== LIVES[a.id]) {
      h.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${a.nom} ${HOMES[h.k].loc} yaşamaz. Bir daha bak!`, true); }
      return true;
    }
    this.walk = { h, t: 0 }; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.fx.confetti(h.x, h.y - 60, [a.c, '#ffffff', '#ffe27a'], 36);
    this.later(.3, () => { audio.sfx.animal?.(a.id); audio.say(`${a.snd}! ${a.nom} ${HOMES[h.k].dat} gitti!`, true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün hayvanlar evlerine kavuştu! Teşekkürler!', true); }); this.later(5, () => this.finish(true, 'HAYVAN DOSTU!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni hayvanlar geliyor!')); }
    this.later(3.2, () => this.next(false));
    return true;
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('grass', W, H, { uA: [.24, .44, .13], uB: [.56, .74, .3], uSoil: [.3, .22, .12], uStripe: .04, uStripeW: 150, uDry: .2, uDensity: 1 }, null, 211), 0, 0, W, H);
    let sd = 4; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // ortada patika ve çiçek tarhı
    g.save(); g.globalAlpha = .9; ellipse(g, 640, 430, 190, 120, rg(g, 640, 420, 20, 640, 430, 190, ['#d8c098', '#b89a6a', 'rgba(150,120,80,0)'])); g.restore();
    for (let i = 0; i < 200; i++) { const x = r() * W, y = 120 + r() * 600; const col = ['#ffffff', '#ffe060', '#ff9ad0', '#b89aff'][i % 4]; for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 2, col); circle(g, x, y, 1.5, '#e8a020'); }
    g.globalAlpha = .2; g.drawImage(bake('leafshade', W, H, {}, null, 212), 0, 0, W, H); g.globalAlpha = 1;
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const a = this.cur?.a, right = a ? LIVES[a.id] : null;
    for (const h of this.homesSlots) {
      const k = clamp((this.time - h.born) / .4, 0, 1); if (k <= 0) continue;
      const sh = h.shake ? Math.sin(t * 50) * 8 * h.shake : 0; if (h.shake) h.shake = Math.max(0, h.shake - .03);
      if (this.profile === 'toddler' && h.k === right && !this.walk && this.time - this.cur.born > 4) glow(g, h.x, h.y - 20, 150, '#fff6b0', .3 + .2 * Math.sin(t * 5));
      if (this.walk && this.walk.h === h) glow(g, h.x, h.y - 20, 150, '#ffffff', .3);
      home(g, h.k, h.x + sh, h.y, k * (this.profile === 'adult' ? 1.15 : 1.35), t);
      text(g, HOMES[h.k].name.toLocaleUpperCase('tr-TR'), h.x, h.y + 104, 24, '#ffffff', { stroke: 'rgba(30,20,0,.75)', shadowBlur: 0 });
    }
    if (a) {
      let x = 640, y = 430, s = 2.1, al = 1;
      if (this.walk) { const k = this.walk.t, e = k * k * (3 - 2 * k); x += (this.walk.h.x - 640) * e; y += (this.walk.h.y - 430) * e - Math.abs(Math.sin(k * 12)) * 14; s *= 1 - .45 * e; al = k > .85 ? 1 - (k - .85) / .15 : 1; }
      else { const k = clamp((this.time - this.cur.born) / .5, 0, 1); s *= k; }
      if (!this.walk) { glow(g, 640, 430, 150, '#ffffff', .25); }
      g.save(); g.globalAlpha = al; drawAnimal(g, { id: a.id, moving: !!this.walk, dir: this.walk && this.walk.h.x < 640 ? -1 : 1 }, x, y, s, t, this.walk ? 1 : 0); g.restore();
      if (!this.walk) { rrect(g, 560, 548, 160, 40, 20, 'rgba(255,255,255,.92)', a.c, 3); text(g, a.name, 640, 568, 24, shade(a.c, -.5), { stroke: null, shadowBlur: 0 }); }
    }
    vignette(g, .22, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 10, w = 400, h = 92;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#fffaf0', '#f4e8d0']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#a86a34', 5);
    g.save(); g.beginPath(); g.arc(x0 + 56, y0 + h / 2, 36, 0, TAU); g.fillStyle = rg(g, x0 + 46, y0 + 36, 4, x0 + 56, y0 + h / 2, 40, ['#e8f8c8', '#7aaa4a']); g.fill(); g.clip(); home(g, 'kennel', x0 + 56, y0 + h / 2 + 10, .3, t); g.restore();
    text(g, this.cur ? `${this.cur.a.name} NEREDE?` : 'HAYVAN EVLERİ', 690, y0 + 36, this.cur && this.cur.a.name.length > 6 ? 24 : 28, '#4a2a10', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goal}`, 690, y0 + 70, 26, '#a8603a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { home(g, 'kennel', x + s * .25, y + s * .15, s / 160, t); drawAnimal(g, { id: 'dog', moving: false }, x - s * .35, y + s * .2, s / 120, t); }
}
register(Homes);
