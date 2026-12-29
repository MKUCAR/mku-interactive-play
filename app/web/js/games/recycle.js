// Geri Dönüşüm — bant üzerinde çöpler gelir: gazete, karton, pet şişe, yoğurt kabı, cam şişe, kavanoz, elma koçanı,
// muz kabuğu. Doğru renkli kutuya bas: mavi KAĞIT, sarı PLASTİK, yeşil CAM, kahverengi ORGANİK. Kutunun kapağı açılır,
// çöp içine uçar. Minik: 2 kutu ve çöpün çevresi doğru kutunun renginde parlar. Çocuk: 3 kutu. Yetişkin: 4 kutu ve
// bant hızlanır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const BINS = { paper: { n: 'KAĞIT', s: 'kağıt', c: '#2a7aff' }, plastic: { n: 'PLASTİK', s: 'plastik', c: '#ffc21a' }, glass: { n: 'CAM', s: 'cam', c: '#2ab84a' }, organic: { n: 'ORGANİK', s: 'organik', c: '#9a6a3a' } };
const ITEMS = [
  { k: 'news', b: 'paper', n: 'gazete' }, { k: 'box', b: 'paper', n: 'karton kutu' },
  { k: 'bottle', b: 'plastic', n: 'pet şişe' }, { k: 'cup', b: 'plastic', n: 'yoğurt kabı' },
  { k: 'gbottle', b: 'glass', n: 'cam şişe' }, { k: 'jar', b: 'glass', n: 'kavanoz' },
  { k: 'apple', b: 'organic', n: 'elma koçanı' }, { k: 'banana', b: 'organic', n: 'muz kabuğu' },
];
const CY = 300;

function item(g, k, x, y, s, rot) {
  g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
  if (k === 'news') { rrect(g, -50, -38, 100, 76, 4, '#f4f0e4', '#b8b0a0', 2); g.fillStyle = '#3a3a3a'; g.fillRect(-42, -30, 60, 10); for (let i = 0; i < 5; i++) g.fillRect(-42, -12 + i * 9, i % 2 ? 50 : 84, 3); rrect(g, 22, -30, 20, 16, 2, '#8ab8d8'); }
  else if (k === 'box') { g.fillStyle = '#c8904a'; g.fillRect(-46, -30, 92, 66); g.fillStyle = '#e0a860'; g.beginPath(); g.moveTo(-46, -30); g.lineTo(-30, -46); g.lineTo(62, -46); g.lineTo(46, -30); g.fill(); g.fillStyle = '#a87030'; g.beginPath(); g.moveTo(46, -30); g.lineTo(62, -46); g.lineTo(62, 20); g.lineTo(46, 36); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-10, -30, 20, 66); }
  else if (k === 'bottle') { g.fillStyle = 'rgba(120,200,255,.75)'; g.beginPath(); g.moveTo(-18, 50); g.lineTo(-18, -10); g.quadraticCurveTo(-18, -28, -8, -36); g.lineTo(-8, -48); g.lineTo(8, -48); g.lineTo(8, -36); g.quadraticCurveTo(18, -28, 18, -10); g.lineTo(18, 50); g.closePath(); g.fill(); g.strokeStyle = '#4a9ad0'; g.lineWidth = 2; g.stroke(); rrect(g, -10, -58, 20, 12, 3, '#2a7aff'); rrect(g, -18, 0, 36, 22, 2, '#e8303a'); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-12, -20, 5, 60); }
  else if (k === 'cup') { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-30, -30); g.lineTo(30, -30); g.lineTo(22, 36); g.lineTo(-22, 36); g.closePath(); g.fill(); g.strokeStyle = '#c8c8d0'; g.lineWidth = 2; g.stroke(); ellipse(g, 0, -30, 32, 8, '#e8e8f0'); g.strokeStyle = '#c8c8d0'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ff9ac0'; g.fillRect(-26, -6, 50, 16); circle(g, 0, 2, 6, '#ffffff'); }
  else if (k === 'gbottle') { g.fillStyle = 'rgba(40,150,70,.85)'; g.beginPath(); g.moveTo(-16, 52); g.lineTo(-16, -4); g.quadraticCurveTo(-16, -22, -6, -30); g.lineTo(-6, -54); g.lineTo(6, -54); g.lineTo(6, -30); g.quadraticCurveTo(16, -22, 16, -4); g.lineTo(16, 52); g.closePath(); g.fill(); rrect(g, -8, -60, 16, 8, 2, '#d8b040'); rrect(g, -16, 6, 32, 24, 2, '#f4e8c8'); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-11, -14, 4, 60); }
  else if (k === 'jar') { rrect(g, -30, -30, 60, 70, 12, 'rgba(200,230,240,.8)', '#8ab0c0', 2); rrect(g, -26, -44, 52, 16, 4, '#e8303a'); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-20, -20, 6, 46); }
  else if (k === 'apple') { ellipse(g, 0, -28, 22, 14, '#e8303a'); ellipse(g, 0, 28, 20, 12, '#e8303a'); rrect(g, -12, -24, 24, 50, 8, '#f4e8b8'); for (const y of [-6, 6]) ellipse(g, 0, y, 3, 5, '#3a2a1a'); g.strokeStyle = '#5a3a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -40); g.lineTo(3, -52); g.stroke(); }
  else { g.fillStyle = '#ffd23a'; for (const a of [-.9, 0, .9]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(14, 20, 4, 48); g.quadraticCurveTo(-8, 22, 0, -4); g.fill(); g.restore(); } rrect(g, -6, -16, 12, 16, 3, '#8a6a2a'); }
  g.restore();
}

export class Recycle extends Game {
  static meta = {
    id: 'recycle', title: 'Geri Dönüşüm', tagline: 'Çöpü doğru renkli kutuya at: kağıt, plastik, cam, organik!', category: 'Eğitim',
    color: '#2ab84a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Çöpe bak', say: 'Bantta bir çöp geliyor. Ne olduğuna bak!' },
      { text: 'Doğru kutu', say: 'Kağıt maviye, plastik sarıya, cam yeşile! Doğru kutuya bas.' },
    ],
  };
  setup() {
    const P = this.profile; this.goal = { toddler: 8, child: 10, adult: 12 }[P]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.sorted = 0; this.cur = null; this.fly = null; this.belt = 0;
    const kinds = P === 'toddler' ? ['paper', 'plastic'] : P === 'child' ? ['paper', 'plastic', 'glass'] : ['paper', 'plastic', 'glass', 'organic'];
    const gap = 1100 / kinds.length; this.bins = kinds.map((b, i) => ({ b, x: 640 - gap * (kinds.length - 1) / 2 + i * gap, y: 590, openT: -9, shake: -9 }));
    this.pool = ITEMS.filter(it => kinds.includes(it.b)); this.last = null;
    this.later(.4, () => this.next(true));
  }
  get progress() { return this.sorted / this.goal; }
  get items() { if (!this.cur || this.cur.x < 600 || this.fly) return []; return this.bins.filter(b => b.b === this.cur.b).concat(this.bins.filter(b => b.b !== this.cur.b)); }
  endSub() { return `${this.sorted} çöp ayrıştırıldı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    let it; for (let k = 0; k < 6; k++) { it = this.pool[Math.floor(this.random() * this.pool.length)]; if (it !== this.last) break; } this.last = it;
    this.cur = { ...it, x: -80, rot: 0 }; this.ask = this.time + 1;
    if (first) audio.say('Geri dönüşüm zamanı! Çöpü doğru kutuya at.', true);
    else if (this.profile !== 'adult') this.later(.6, () => { if (this.cur && !this.fly) audio.say(`Bir ${it.n}!`, true); });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const sp = this.profile === 'adult' ? 420 + this.sorted * 12 : 380; this.belt += dt * (this.cur && this.cur.x < 640 ? sp : 0);
    if (this.cur && !this.fly) { this.cur.x = Math.min(640, this.cur.x + sp * dt); }
    if (this.fly) { this.fly.t = Math.min(1, this.fly.t + dt * 2.2); if (this.fly.t >= 1) { const b = this.fly.bin; this.fly = null; b.openT = this.time; audio.sfx.hit(); this.fx.burst(b.x, b.y - 80, { n: 12, colors: [BINS[b.b].c, '#ffffff'], speed: 140, life: .45, size: 4 }); if (this.sorted >= this.goal && !this.ending) this.end(); else this.later(.3, () => this.next(false)); } }
    if (this.cur && !this.fly && this.cur.x >= 640 && !this.ending && this.time - this.ask > 9) { this.ask = this.time; this.hintT = this.time; audio.say(`${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} ${BINS[this.cur.b].s}. ${BINS[this.cur.b].n === 'KAĞIT' ? 'Mavi' : BINS[this.cur.b].n === 'PLASTİK' ? 'Sarı' : BINS[this.cur.b].n === 'CAM' ? 'Yeşil' : 'Kahverengi'} kutuya at!`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.fly || this.cur.x < 600) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, b = this.bins.find(b => Math.abs(ev.x - b.x) < 110 * tol && ev.y > 420); if (!b) return true;
    if (b.b === this.cur.b) { this.fly = { ...this.cur, bin: b, t: 0 }; this.cur = null; this.sorted++; this.hits++; this.combo++; this.score += 8 + Math.min(10, this.combo * 2); audio.sfx.whoosh(); b.openT = this.time;
      if (this.time - this.talkT > 1.2) { this.talkT = this.time; audio.say(this.combo >= 4 ? `${this.combo} doğru üst üste! Doğa sana teşekkür ediyor!` : ['Doğru!', 'Aferin, geri dönüştü!', 'Harika!'][this.sorted % 3], true); }
      const st = Math.min(3, 1 + Math.floor(this.sorted / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, this.profile === 'adult' ? 'Bant hızlanıyor!' : 'Süper gidiyorsun!', 1.2); } }
    else { b.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(`${this.cur.n[0].toLocaleUpperCase('tr-TR') + this.cur.n.slice(1)} ${BINS[b.b].s} değil, ${BINS[this.cur.b].s}!`, true); } }
    return true;
  }
  end() { this.ending = true; this.later(.4, () => { audio.sfx.cheer(); this.fx.confetti(640, 280, ['#2ab84a', '#2a7aff', '#ffc21a'], 90); audio.say('Bütün çöpleri ayırdın! Dünyamız sana teşekkür ediyor!', true); }); this.later(3.6, () => this.finish(true, 'DOĞA DOSTU!')); }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#c8ecff', '#e8f8e0']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) { const x = 120 + i * 260; rrect(g, x - 8, 120, 16, 120, 4, '#8a5a2a'); circle(g, x, 110, 60, '#5ac85a'); circle(g, x - 40, 140, 40, '#4ab84a'); circle(g, x + 40, 140, 40, '#4ab84a'); }
    g.fillStyle = '#8ad06a'; g.fillRect(0, 230, W, 60);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // bant
    rrect(g, 0, CY + 40, W, 44, 10, '#4a4a52'); g.fillStyle = '#6a6a72'; for (let x = -((this.belt) % 60); x < W; x += 60) g.fillRect(x, CY + 44, 30, 36); for (let x = 40; x < W; x += 120) { circle(g, x, CY + 92, 14, '#3a3a42'); circle(g, x, CY + 92, 5, '#8a8a92'); }
    rrect(g, 560, CY - 110, 160, 26, 13, 'rgba(255,255,255,.85)'); text(g, 'NEREYE?', 640, CY - 97, 16, '#2a4a2a', { stroke: null, shadowBlur: 0 });
    if (this.cur) { const c = this.cur, ok = c.x >= 640, hl = this.profile === 'toddler' || (this.hintT && this.time - this.hintT < 3); if (ok && hl) glow(g, c.x, CY - 10, 90, BINS[c.b].c, .6 + .2 * Math.sin(t * 6)); softShadow(g, c.x, CY + 40, 50, 8, .3, 0, 0); item(g, c.k, c.x, CY - 10 + (ok ? Math.sin(t * 3) * 4 : 0), 1.3, 0); }
    for (const b of this.bins) {
      const B = BINS[b.b], open = clamp(1 - (this.time - b.openT) / .7, 0, 1), sh = this.time - b.shake < .4 ? Math.sin(t * 60) * 8 : 0, x = b.x + sh, y = b.y;
      softShadow(g, x, y + 100, 110, 14, .3, 0, 0);
      g.fillStyle = lg(g, x - 90, 0, x + 90, 0, [shade(B.c, -.2), shade(B.c, .15), B.c, shade(B.c, -.25)]); g.beginPath(); g.moveTo(x - 90, y - 60); g.lineTo(x + 90, y - 60); g.lineTo(x + 74, y + 100); g.lineTo(x - 74, y + 100); g.closePath(); g.fill();
      g.save(); g.translate(x - 96, y - 60); g.rotate(-open * .9); rrect(g, 0, -20, 192, 22, 8, shade(B.c, -.15), shade(B.c, -.35), 2); rrect(g, 76, -30, 40, 12, 5, shade(B.c, -.35)); g.restore();
      rrect(g, x - 70, y - 30, 140, 40, 10, 'rgba(255,255,255,.9)'); text(g, B.n, x, y - 10, B.n.length > 5 ? 20 : 24, shade(B.c, -.4), { stroke: null, shadowBlur: 0 });
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; for (let k = 0; k < 3; k++) { const a = k * TAU / 3 - Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * 8, y + 54 + Math.sin(a) * 8, 18, a + .5, a + 1.9); g.stroke(); }
    }
    if (this.fly) { const f = this.fly, e = f.t * f.t * (3 - 2 * f.t); item(g, f.k, 640 + (f.bin.x - 640) * e, CY - 10 + (f.bin.y - 70 - CY + 10) * e - Math.sin(f.t * Math.PI) * 120, 1.3 - .7 * e, f.t * 6); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#2ab84a', 3); text(g, `AYRILAN: ${this.sorted} / ${this.goal}`, 640, 35, 20, '#1a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.strokeStyle = '#2ab84a'; g.lineWidth = s * .07; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { const a = k * TAU / 3 - Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * s * .1, y + Math.sin(a) * s * .1, s * .24, a + .5, a + 1.9); g.stroke(); } }
}
register(Recycle);
