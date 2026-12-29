// Saat Kaç? — Baykuş saatçi bir saat söyler ("Saat üç!"). Zeminde üç–dört duvar saati durur; söylenen saati gösteren
// saate bas. Doğru saat çalar, guguk kuşu çıkar. Minik: saatler farklı renkte ve sadece "tam saat"; doğru saatin
// yanında o saatte yapılan bir etkinlik resmi (güneş, ay) ipucu verir. Çocuk: tam saatler ve buçuklar. Yetişkin: çeyrekler
// de vardır ve seçenekler birbirine yakındır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on', 'on bir', 'on iki'];
const FRAME = ['#e8303a', '#3a8aff', '#2ab84a', '#ff9a1a'];
// Türkçe ek uyumu için basit sözlük (ünlü uyumu): ekleri elle yazmak yerine hazır kalıplar
const ACC = { 1: 'biri', 2: 'ikiyi', 3: 'üçü', 4: 'dördü', 5: 'beşi', 6: 'altıyı', 7: 'yediyi', 8: 'sekizi', 9: 'dokuzu', 10: 'onu', 11: 'on biri', 12: 'on ikiyi' };
const DAT = { 1: 'bire', 2: 'ikiye', 3: 'üçe', 4: 'dörde', 5: 'beşe', 6: 'altıya', 7: 'yediye', 8: 'sekize', 9: 'dokuza', 10: 'ona', 11: 'on bire', 12: 'on ikiye' };
const SAY = (h, m) => m === 0 ? `Saat ${NUM[h]}` : m === 30 ? `Saat ${NUM[h]} buçuk` : m === 15 ? `Saat ${ACC[h]} çeyrek geçiyor` : `Saat ${DAT[h % 12 + 1]} çeyrek var`;
const LABEL = (h, m) => `${h}:${String(m).padStart(2, '0')}`;

function face(g, x, y, r, h, m, col, t, ring) {
  softShadow(g, x, y + r + 8, r * .8, 12, .3, 0, 0);
  circle(g, x, y, r + 14, lg(g, x - r, y - r, x + r, y + r, [shade(col, .3), col, shade(col, -.3)]));
  circle(g, x, y, r, rg(g, x - r * .3, y - r * .3, 4, x, y, r, ['#ffffff', '#fbf8f0', '#e8e2d4']));
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU - Math.PI / 2, big = i % 5 === 0; g.strokeStyle = big ? '#2a2a2a' : '#9a9a9a'; g.lineWidth = big ? 4 : 1.5; g.beginPath(); g.moveTo(x + Math.cos(a) * r * (big ? .82 : .9), y + Math.sin(a) * r * (big ? .82 : .9)); g.lineTo(x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95); g.stroke(); }
  for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU - Math.PI / 2; text(g, String(i), x + Math.cos(a) * r * .66, y + Math.sin(a) * r * .66, r * .2, '#2a2a2a', { stroke: null, shadowBlur: 0 }); }
  const ha = ((h % 12) + m / 60) / 12 * TAU - Math.PI / 2, ma = m / 60 * TAU - Math.PI / 2;
  g.lineCap = 'round'; g.strokeStyle = '#1a1a2a'; g.lineWidth = r * .09; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ha) * r * .45, y + Math.sin(ha) * r * .45); g.stroke();
  g.strokeStyle = '#2a3a8a'; g.lineWidth = r * .055; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ma) * r * .75, y + Math.sin(ma) * r * .75); g.stroke(); g.lineCap = 'butt';
  circle(g, x, y, r * .07, '#e8303a');
  ellipse(g, x - r * .35, y - r * .45, r * .3, r * .12, 'rgba(255,255,255,.5)', -.6);
  if (ring) { g.strokeStyle = `rgba(255,226,90,${ring})`; g.lineWidth = 8; g.beginPath(); g.arc(x, y, r + 24, 0, TAU); g.stroke(); }
}
function owl(g, x, y, s, t, talk) {
  g.save(); g.translate(x, y); g.scale(s, s);
  ellipse(g, 0, 10, 46, 56, rg(g, -10, -10, 4, 0, 10, 60, ['#c8905a', '#a8703a', '#7a4a1a']));
  ellipse(g, 0, 26, 28, 34, '#f4dcb0'); for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(160,110,60,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(-10 + (i % 3) * 10, 16 + Math.floor(i / 3) * 14, 5, .3, Math.PI - .3); g.stroke(); }
  g.fillStyle = '#7a4a1a'; g.beginPath(); g.moveTo(-40, -30); g.lineTo(-34, -60); g.lineTo(-16, -38); g.fill(); g.beginPath(); g.moveTo(40, -30); g.lineTo(34, -60); g.lineTo(16, -38); g.fill();
  const bl = Math.sin(t * .7) > .97 ? .15 : 1;
  for (const d of [-1, 1]) { circle(g, d * 18, -20, 17, '#ffffff', '#7a4a1a', 3); ellipse(g, d * 18, -20, 9, 9 * bl, '#1a1a1a'); circle(g, d * 15, -24, 3, '#ffffff'); circle(g, d * 18, -20, 21, null, '#3a3a3a', 3); }
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-1, -20); g.lineTo(1, -20); g.stroke();
  g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(-6, -4); g.lineTo(6, -4); g.lineTo(0, 6 + (talk ? Math.abs(Math.sin(t * 14)) * 5 : 0)); g.fill();
  g.restore();
}

export class Clock extends Game {
  static meta = {
    id: 'clock', title: 'Saat Kaç?', tagline: 'Baykuş saati söylesin, doğru saati gösteren saate bas!', category: 'Eğitim',
    color: '#2a3a8a', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'Dinle', say: 'Baykuş saatçi bir saat söyleyecek. Kısa kol saati, uzun kol dakikayı gösterir.' },
      { text: 'Saati bul', say: 'Söylenen saati gösteren saate bas. Doğruysa guguk kuşu çıkar!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.clocks = []; this.want = null; this.cuckoo = -9; this.lock = false;
    this.later(.4, () => this.newRound(true));
  }
  get progress() { return this.hits / this.goal; }
  get pads() { if (this.lock || !this.want) return []; return this.clocks.filter(c => c.h === this.want.h && c.m === this.want.m).concat(this.clocks.filter(c => !(c.h === this.want.h && c.m === this.want.m))); }
  endSub() { return `${this.hits} saat doğru bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  pick() { const ms = this.profile === 'toddler' ? [0] : this.profile === 'child' ? [0, 0, 30] : [0, 15, 30, 45]; return { h: 1 + Math.floor(this.random() * 12), m: ms[Math.floor(this.random() * ms.length)] }; }
  newRound(first) {
    if (this.ending) return;
    const n = this.profile === 'toddler' ? 3 : this.profile === 'child' ? 3 : 4, w = this.pick(), list = [w]; let tr = 0;
    while (list.length < n && tr++ < 80) { let c = this.pick(); if (this.profile === 'adult' && this.random() < .6) c = { h: w.h, m: [0, 15, 30, 45][Math.floor(this.random() * 4)] }; if (this.profile === 'child' && this.random() < .3) c = { h: w.h, m: w.m === 0 ? 30 : 0 }; if (!list.some(o => o.h === c.h && o.m === c.m)) list.push(c); }
    list.sort(() => this.random() - .5); const gap = n === 3 ? 360 : 290, r = n === 3 ? 120 : 105;
    this.clocks = list.map((c, i) => ({ ...c, x: 640 - gap * (n - 1) / 2 + i * gap + (n === 3 ? 0 : 0), y: 440, r, col: FRAME[i % FRAME.length], born: this.time + i * .08 }));
    this.want = w; this.lock = false; this.ask = this.time; this.talkAt = this.time;
    audio.say(first ? `Merhaba! Ben saatçi baykuşum. ${SAY(w.h, w.m)}! Bu saati bul.` : `${SAY(w.h, w.m)}!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (!this.ending && !this.lock && this.time - this.ask > 10) { this.ask = this.time; this.talkAt = this.time; audio.say(`${SAY(this.want.h, this.want.m)}. Kısa kola bak!`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.lock || !this.want) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, c = this.clocks.find(c => Math.hypot(ev.x - c.x, ev.y - c.y) < (c.r + 20) * tol); if (!c) return true;
    if (c.h === this.want.h && c.m === this.want.m) {
      this.lock = true; c.ok = this.time; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2); this.cuckoo = this.time; this.cuckooAt = c;
      audio.sfx.good(); for (let i = 0; i < Math.min(c.h, 4); i++) this.later(.3 + i * .45, () => audio.sfx.coin(1.6 - i * .05));
      this.fx.burst(c.x, c.y, { n: 20, colors: ['#ffe27a', '#ffffff', c.col], speed: 200, life: .7, size: 5 }); this.talkAt = this.time;
      audio.say(['Guguk! Doğru saat!', 'Aferin, tam bu saat!', 'Harika okudun!'][this.hits % 3], true);
      if (this.hits >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Saat okumayı öğrendin! Süpersin!', true); }); this.later(5, () => this.finish(true, 'SAAT USTASI!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni saatler!')); }
      this.later(2.8, () => this.newRound(false));
    } else {
      c.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); this.talkAt = this.time;
      if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(`Bu, ${SAY(c.h, c.m).toLocaleLowerCase('tr-TR')}. Bize ${SAY(this.want.h, this.want.m).toLocaleLowerCase('tr-TR')} lazım.`, true); }
    }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#f4e8d0', '#e8d4b0']); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 64) { g.fillStyle = x / 64 % 2 ? 'rgba(200,160,110,.12)' : 'rgba(255,255,255,.12)'; g.fillRect(x, 0, 64, H); }
    g.fillStyle = lg(g, 0, 600, 0, H, ['#a8703a', '#7a4a1a']); g.fillRect(0, 610, W, H - 610); rrect(g, 0, 600, W, 16, 4, '#c8904a');
    // dal
    g.strokeStyle = '#7a4a1a'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 168); g.quadraticCurveTo(200, 150, 360, 170); g.stroke(); g.lineCap = 'butt';
    for (let i = 0; i < 5; i++) { g.fillStyle = '#5aa84a'; g.beginPath(); g.ellipse(40 + i * 70, 150 + (i % 2) * 30, 22, 10, i, 0, TAU); g.fill(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    owl(g, 220, 110, 1.1, t, this.time - this.talkAt < 1.8);
    if (this.want) { rrect(g, 320, 50, 300, 90, 30, 'rgba(255,255,255,.96)', '#2a3a8a', 4); g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); g.moveTo(330, 100); g.lineTo(290, 120); g.lineTo(340, 120); g.fill();
      if (this.profile === 'toddler') { face(g, 470, 95, 34, this.want.h, this.want.m, '#2a3a8a', t, 0); text(g, `${this.want.h}`, 560, 95, 46, '#2a3a8a', { stroke: null, shadowBlur: 0 }); } else text(g, LABEL(this.want.h, this.want.m), 470, 96, 52, '#2a3a8a', { stroke: null, shadowBlur: 0 }); }
    for (const c of this.clocks) { const k = clamp((this.time - c.born) / .35, 0, 1); if (k <= 0) continue; const sh = c.shake && this.time - c.shake < .4 ? Math.sin(t * 60) * 8 : 0, ring = c.ok ? .9 : 0; face(g, c.x + sh, c.y, c.r * k, c.h, c.m, c.col, t, ring);
      if (c.ok && this.time - c.ok < 2.6) { const e = clamp((this.time - c.ok) / .4, 0, 1) * clamp((2.6 - (this.time - c.ok)) / .4, 0, 1), bx = c.x, by = c.y - c.r - 40 - e * 40; rrect(g, bx - 30, c.y - c.r - 50, 60, 30, 6, '#7a4a1a'); g.save(); g.translate(bx, by); circle(g, 0, 0, 20, '#5a8ad8'); circle(g, 8, -6, 4, '#ffffff'); circle(g, 9, -6, 2, '#1a1a1a'); g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(16, -2); g.lineTo(30, 2); g.lineTo(16, 6); g.fill(); ellipse(g, -6, 4, 12, 7, '#3a6ab8', -.4); g.restore(); } }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 840, 60, 340, 48, 24, 'rgba(255,255,255,.94)', '#2a3a8a', 3); text(g, `DOĞRU: ${this.hits} / ${this.goal}`, 1010, 84, 21, '#1a2a5a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { face(g, x, y, s * .32, 3, 0, '#2a3a8a', t, 0); }
}
register(Clock);
