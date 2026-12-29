// Şekil Avı — oyun odasının halısına renkli ahşap şekil blokları dağılmış. Ses bir şekil ister: "Üçgene bas!"
// Doğru bloğa basınca blok oyuncak kutusuna zıplar. Minik: yalnız 3 şekil (daire, kare, üçgen), 3 sn sonra doğru blok parlar.
// Çocuk: 5 şekil. Yetişkin: renk + şekil ("Mavi yıldız"), 6 şekil, yanlış blok puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const SH = [
  { k: 'circle', n: 'daire', dat: 'daireye' }, { k: 'square', n: 'kare', dat: 'kareye' }, { k: 'triangle', n: 'üçgen', dat: 'üçgene' },
  { k: 'star', n: 'yıldız', dat: 'yıldıza' }, { k: 'heart', n: 'kalp', dat: 'kalbe' }, { k: 'rect', n: 'dikdörtgen', dat: 'dikdörtgene' },
];
const CL = [{ n: 'kırmızı', c: '#ff4a3a' }, { n: 'mavi', c: '#2a8aff' }, { n: 'sarı', c: '#ffcc1a' }, { n: 'yeşil', c: '#3ac84a' }, { n: 'mor', c: '#a85aff' }];
const BOX = { x: 640, y: 650 };
const cap = s => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);

function path(g, k, r) {
  g.beginPath();
  if (k === 'circle') g.arc(0, 0, r, 0, TAU);
  else if (k === 'square') { const a = r * .86; g.roundRect(-a, -a, a * 2, a * 2, r * .12); }
  else if (k === 'rect') g.roundRect(-r * 1.25, -r * .62, r * 2.5, r * 1.24, r * .1);
  else if (k === 'triangle') { g.moveTo(0, -r * 1.05); g.lineTo(r * 1.05, r * .8); g.lineTo(-r * 1.05, r * .8); g.closePath(); }
  else if (k === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r * 1.08; i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }
  else if (k === 'heart') { g.moveTo(0, r * .9); g.bezierCurveTo(-r * 1.4, -r * .1, -r * .7, -r * 1.2, 0, -r * .45); g.bezierCurveTo(r * .7, -r * 1.2, r * 1.4, -r * .1, 0, r * .9); g.closePath(); }
}
export function block(g, k, x, y, r, col) {
  g.save(); g.translate(x, y);
  softShadow(g, r * .15, r * .95, r * 1.1, r * .28, .45, 0, 0);
  // kalınlık (yan yüz)
  g.save(); g.translate(0, r * .16); path(g, k, r); g.fillStyle = shade(col, -.45); g.fill(); g.restore();
  path(g, k, r); g.fillStyle = rg(g, -r * .4, -r * .5, r * .1, 0, 0, r * 1.3, [shade(col, .45), col, shade(col, -.2)]); g.fill();
  // ahşap damar
  g.save(); path(g, k, r); g.clip(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(-r * 1.5, i * r * .25); g.bezierCurveTo(-r * .5, i * r * .25 + 6, r * .5, i * r * .25 - 6, r * 1.5, i * r * .25); g.stroke(); } g.restore();
  g.save(); g.scale(.8, .8); path(g, k, r); g.restore(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 3; g.stroke();
  g.save(); path(g, k, r); g.clip(); ellipse(g, -r * .3, -r * .55, r * .6, r * .2, 'rgba(255,255,255,.35)', -.3); g.restore();
  g.restore();
}

export class Shapes extends Game {
  static meta = {
    id: 'shapes', title: 'Şekil Avı', tagline: 'Daire, kare, üçgen, yıldız! İstenen şekle bas.', category: 'Eğitim',
    color: '#ff8a1a', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Hangi şekil isteniyor?', say: 'Halıda renkli şekiller var. Sesi dinle, hangi şekil isteniyor?' },
      { text: 'Doğru şeklin üstüne bas', say: 'Doğru şeklin üstüne bas, şekil oyuncak kutusuna zıplasın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 10, adult: 12 }[this.profile];
    this.kinds = SH.slice(0, { toddler: 3, child: 5, adult: 6 }[this.profile]);
    this.R = { toddler: 62, child: 52, adult: 46 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.blocks = []; this.jumps = []; this.task = null; this.inBox = [];
    const n = { toddler: 5, child: 8, adult: 10 }[this.profile];
    for (let i = 0; i < n; i++) this.spawn(this.kinds[i % this.kinds.length]);
    this.later(.4, () => this.newTask());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get items() { return this.blocks; }
  endSub() { return `${this.hits} şekil bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  spawn(sh) {
    const p = findSpawn({ random: this.random, r: this.R * 1.3, bounds: { x0: 40, y0: 120, x1: W - 40, y1: H - 30 }, others: this.blocks, feet: this.feet(), minPrev: 0, minFoot: 150, avoidZones: [{ x0: 480, y0: 560, x1: 800, y1: H }] }) || { x: 150 + this.random() * 980, y: 200 + this.random() * 320 };
    this.blocks.push({ x: p.x, y: p.y, r: this.R * 1.3, sh, col: CL[Math.floor(this.random() * CL.length)], rot: (this.random() - .5) * .5, born: this.time });
  }
  newTask() {
    if (this.ending) return;
    const b = this.blocks[Math.floor(this.random() * this.blocks.length)];
    this.task = { sh: b.sh, col: this.profile === 'adult' ? b.col : null, askT: this.time };
    audio.say(this.task.col ? `${cap(b.col.n)} ${b.sh.n} nerede? Bas!` : `${cap(b.sh.dat)} bas!`, true);
  }
  match(b) { return this.task && b.sh.k === this.task.sh.k && (!this.task.col || b.col.n === this.task.col.n); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const j of this.jumps) j.t += dt * 1.7;
    for (const j of this.jumps.filter(j => j.t >= 1)) { this.inBox.push(j.b); if (this.inBox.length > 6) this.inBox.shift(); audio.sfx.bonk(); }
    this.jumps = this.jumps.filter(j => j.t < 1);
    if (this.task && !this.ending && this.time - this.task.askT > 9) { this.task.askT = this.time; audio.say(this.task.col ? `${cap(this.task.col.n)} ${this.task.sh.n} arıyoruz!` : `${cap(this.task.sh.n)} nerede? Bul onu!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.task) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, b = this.blocks.find(b => Math.hypot(ev.x - b.x, ev.y - b.y) < b.r * tol);
    if (!b) return true;
    if (!this.match(b)) {
      b.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.profile === 'adult' ? `Bu ${b.col.n} ${b.sh.n}. Bir daha bak!` : `Bu bir ${b.sh.n}. Biz ${this.task.sh.n} arıyoruz!`, true); }
      return true;
    }
    this.blocks.splice(this.blocks.indexOf(b), 1); this.jumps.push({ b, t: 0 });
    this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); this.task = null;
    audio.sfx.good(); this.fx.burst(b.x, b.y, { n: 18, colors: [b.col.c, '#ffffff', '#ffe27a'], speed: 260, life: .6, size: 6, gravity: 300 });
    audio.say(['Aferin!', 'Harika!', 'Buldun!', 'Süper!'][this.hits % 4] + ` Bu bir ${b.sh.n}!`, true);
    this.later(.8, () => this.spawn(this.kinds[Math.floor(this.random() * this.kinds.length)]));
    if (this.hits >= this.goal) { this.ending = true; this.later(1.6, () => { audio.sfx.cheer(); audio.say('Bütün şekilleri buldun! Şekil ustası!', true); }); this.later(4.4, () => this.finish(true, 'ŞEKİL USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.2, () => this.showBanner(`ETAP ${st}`, 'Yeni şekiller!')); }
    this.later(2.2, () => this.newTask());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    // parke
    let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < H; y += 40) for (let x = -((y / 40) % 2) * 120; x < W; x += 240) { const tone = 150 + r() * 40 | 0; g.fillStyle = lg(g, x, y, x, y + 40, [`rgb(${tone + 40},${tone},${tone - 60})`, `rgb(${tone + 20},${tone - 20},${tone - 80})`]); g.fillRect(x, y, 238, 38); g.strokeStyle = 'rgba(80,40,10,.12)'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, y + 6 + k * 9 + r() * 3); g.bezierCurveTo(x + 80, y + 4 + k * 9, x + 160, y + 10 + k * 9, x + 238, y + 6 + k * 9); g.stroke(); } }
    // halı
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 20; rrect(g, 30, 100, W - 60, H - 120, 40, '#3a7ac8'); g.restore();
    rrect(g, 46, 116, W - 92, H - 152, 30, lg(g, 0, 116, 0, H, ['#5a9ae0', '#3a7ac8']));
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6; g.setLineDash([18, 12]); g.beginPath(); g.roundRect(70, 140, W - 140, H - 200, 24); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '10,30,80'},${r() * .08})`; g.fillRect(46 + r() * (W - 92), 116 + r() * (H - 152), 2, 2); }
    g.globalAlpha = .1; for (let i = 0; i < 14; i++) { g.save(); g.translate(120 + (i % 7) * 170, 230 + Math.floor(i / 7) * 280); g.fillStyle = '#ffffff'; path(g, SH[i % SH.length].k, 46); g.fill(); g.restore(); } g.globalAlpha = 1;
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // oyuncak kutusu
    softShadow(g, BOX.x + 10, BOX.y + 56, 170, 26, .5, 0, 0);
    rrect(g, BOX.x - 150, BOX.y - 40, 300, 100, 12, lg(g, BOX.x - 150, 0, BOX.x + 150, 0, ['#c8302a', '#ff5a4a', '#b8201a']));
    for (const [dx, c] of [[-100, '#ffd02a'], [0, '#3ac84a'], [100, '#2a8aff']]) { g.save(); g.translate(BOX.x + dx, BOX.y + 12); g.fillStyle = c; path(g, ['star', 'circle', 'triangle'][(dx / 100 + 1)], 20); g.fill(); g.restore(); }
    ellipse(g, BOX.x, BOX.y - 40, 150, 18, '#7a1a12');
    for (let i = 0; i < this.inBox.length; i++) { const b = this.inBox[i]; g.save(); g.translate(BOX.x - 100 + i * 40, BOX.y - 46 - (i % 2) * 8); g.rotate(-.4 + i * .2); g.fillStyle = b.col.c; path(g, b.sh.k, 22); g.fill(); g.restore(); }
    rrect(g, BOX.x - 150, BOX.y - 44, 300, 14, 6, '#ff6a5a');
    const hintOn = this.task && this.profile !== 'adult' && this.time - this.task.askT > 3;
    for (const b of this.blocks) {
      const k = clamp((this.time - b.born) / .35, 0, 1); if (k <= 0) continue;
      const sh = b.shake ? Math.sin(t * 50) * 7 * b.shake : 0; if (b.shake) b.shake = Math.max(0, b.shake - .03);
      if (hintOn && this.match(b)) glow(g, b.x, b.y, b.r * 1.5, '#ffffff', .4 + .2 * Math.sin(t * 5));
      g.save(); g.translate(b.x + sh, b.y); g.rotate(b.rot); block(g, b.sh.k, 0, 0, this.R * k, b.col.c); g.restore();
    }
    for (const j of this.jumps) { const k = j.t, x = j.b.x + (BOX.x - j.b.x) * k, y = j.b.y + (BOX.y - 50 - j.b.y) * k - Math.sin(k * Math.PI) * 160; g.save(); g.translate(x, y); g.rotate(k * 6); block(g, j.b.sh.k, 0, 0, this.R * (1 - .5 * k), j.b.col.c); g.restore(); }
    vignette(g, .2, 440);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 6, w = 400, h = 92, T = this.task;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#ffffff', '#fff4e4']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#ff8a1a', 5);
    if (T) block(g, T.sh.k, x0 + 58, y0 + h / 2 - 4, 30, T.col ? T.col.c : '#9aa2b0');
    const label = T ? (T.col ? `${T.col.n} ${T.sh.n}` : T.sh.n).toLocaleUpperCase('tr-TR') : this.ending ? 'ŞEKİL USTASI!' : 'AFERİN!';
    text(g, label, 690, y0 + 36, label.length > 12 ? 24 : 30, '#5a2a0a', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goal}`, 690, y0 + 70, 24, '#c8601a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { block(g, 'star', x - s * .18, y - s * .12, s * .26, '#ffcc1a'); block(g, 'triangle', x + s * .24, y + s * .02, s * .2, '#2a8aff'); block(g, 'circle', x - s * .05, y + s * .3, s * .16, '#ff4a3a'); }
}
register(Shapes);
