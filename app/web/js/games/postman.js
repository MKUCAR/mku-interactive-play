// Postacı — postacının çantasında mektuplar var. Her mektubun üstünde bir renk (Minik), bir sayı (Çocuk) ya da renk ve
// sayı (Yetişkin) yazıyor. Aynı renkteki/numaradaki evin posta kutusuna bas: mektup uçup kutuya girer, ev sahibi el sallar!
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const HC = [{ c: '#e84a4a', n: 'kırmızı' }, { c: '#3a8aff', n: 'mavi' }, { c: '#ffc21a', n: 'sarı' }, { c: '#3ac86a', n: 'yeşil' }, { c: '#a86aff', n: 'mor' }];
const NUMS = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const LET = { x: 640, y: 560 };

function house(g, x, y, col, num, t, wave, hl) {
  g.save(); g.translate(x, y);
  if (hl) glow(g, 0, -80, 150, '#ffffff', .45);
  softShadow(g, 0, 8, 110, 14, .35, 0, 0);
  rrect(g, -90, -150, 180, 150, 6, lg(g, -90, 0, 90, 0, [shade(col, .15), shade(col, .35), shade(col, .05)]));
  g.fillStyle = lg(g, 0, -240, 0, -150, [shade(col, -.25), shade(col, -.45)]); g.beginPath(); g.moveTo(-110, -146); g.lineTo(0, -236); g.lineTo(110, -146); g.closePath(); g.fill();
  rrect(g, 46, -220, 24, 46, 3, '#8a5a4a');
  rrect(g, -24, -78, 48, 78, 22, '#7a4a2a'); circle(g, 14, -38, 4, '#ffd02a');
  for (const d of [-1, 1]) { rrect(g, d * 56 - 22, -126, 44, 40, 4, '#ffffff'); rrect(g, d * 56 - 18, -122, 36, 32, 3, wave && d === 1 ? '#ffe8a0' : '#9ad8ff'); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.moveTo(d * 56, -122); g.lineTo(d * 56, -90); g.moveTo(d * 56 - 18, -106); g.lineTo(d * 56 + 18, -106); g.stroke(); }
  if (wave) { const a = Math.sin(t * 14) * .5; circle(g, 56, -104, 10, '#ffd8b0'); circle(g, 53, -106, 1.6, '#1a1a1a'); circle(g, 59, -106, 1.6, '#1a1a1a'); g.save(); g.translate(68, -100); g.rotate(-1 + a); rrect(g, -3, -18, 6, 18, 3, '#ffd8b0'); g.restore(); }
  rrect(g, -30, -196, 60, 38, 10, '#ffffff', shade(col, -.4), 3); text(g, String(num), 0, -177, 26, '#2a2a3a', { stroke: null, shadowBlur: 0 });
  // posta kutusu
  g.fillStyle = '#6a6a7a'; g.fillRect(-150, -60, 8, 60);
  rrect(g, -176, -100, 60, 42, 18, lg(g, 0, -100, 0, -58, [shade(col, .2), shade(col, -.2)])); rrect(g, -168, -84, 44, 6, 3, '#2a2a3a');
  g.restore();
}
function letter(g, x, y, s, col, num, rot) {
  g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
  rrect(g, -70, -46, 140, 92, 8, '#fffaf0', '#c8b898', 3); g.strokeStyle = '#d8c8a8'; g.lineWidth = 3; g.beginPath(); g.moveTo(-70, -46); g.lineTo(0, 8); g.lineTo(70, -46); g.stroke();
  if (col) { rrect(g, 30, -38, 32, 36, 4, col); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.setLineDash([4, 3]); g.strokeRect(33, -35, 26, 30); g.setLineDash([]); }
  if (num) { circle(g, -36, 18, 24, '#ffffff', '#2a2a3a', 3); text(g, String(num), -36, 19, 26, '#2a2a3a', { stroke: null, shadowBlur: 0 }); }
  g.restore();
}

export class Postman extends Game {
  static meta = {
    id: 'postman', title: 'Postacı', tagline: 'Mektupları doğru evin posta kutusuna götür!', category: 'Eğitim',
    color: '#e84a4a', music: 'happy', bpm: 106,
    tutorial: [
      { text: 'Mektuba bak', say: 'Postacının mektubu var! Üstündeki renge ve sayıya bak.' },
      { text: 'Doğru eve bas', say: 'Aynı renkteki ya da aynı numaralı evin posta kutusuna bas!' },
    ],
  };
  setup() {
    this.goal = { toddler: 8, child: 10, adult: 12 }[this.profile];
    this.duration = this.profile === 'adult' ? 130 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.cur = null; this.fly = null; this.wave = null;
    this.n = { toddler: 3, child: 4, adult: 4 }[this.profile];
    this.later(.4, () => this.street(true));
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { return this.cur && !this.fly ? this.houses.slice().sort((a, b) => (b === this.cur.h) - (a === this.cur.h)).map(h => ({ x: h.x - 146, y: h.y - 79, h })) : []; }
  endSub() { return `${this.hits} mektup teslim edildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  street(first) {
    const cols = HC.slice().sort(() => this.random() - .5).slice(0, this.n), nums = [];
    let tries = 0; while (nums.length < this.n && tries++ < 60) { const v = 1 + Math.floor(this.random() * 9); if (!nums.includes(v)) nums.push(v); }
    const gap = 1180 / this.n; this.houses = cols.map((c, i) => ({ ...c, num: nums[i] || i + 1, x: 50 + gap * (i + .5) + 40, y: 400 }));
    if (this.profile === 'adult') { // aynı renkten iki ev: sayı da önemli
      this.houses[this.n - 1].c = this.houses[0].c; this.houses[this.n - 1].n = this.houses[0].n; }
    this.next(first);
  }
  next(first) {
    if (this.ending) return;
    let h; do { h = this.houses[Math.floor(this.random() * this.n)]; } while (this.cur && h === this.cur.h && this.random() < .7);
    this.cur = { h, col: this.profile !== 'child' ? h.c : null, num: this.profile !== 'toddler' ? h.num : null }; this.born = this.time; this.ask = this.time; this.fly = null;
    audio.say(this.profile === 'toddler' ? `${first ? 'Postacı geldi! ' : ''}Bu mektup ${h.n} eve!` : this.profile === 'child' ? `${first ? 'Postacı geldi! ' : ''}Bu mektup ${NUMS[h.num]} numaraya!` : `${first ? 'Postacı geldi! ' : ''}${h.n[0].toLocaleUpperCase('tr-TR') + h.n.slice(1)}, ${NUMS[h.num]} numara!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) this.fly.t = Math.min(1, this.fly.t + dt * 2);
    if (this.cur && !this.fly && !this.ending && this.time - this.ask > 9) { this.ask = this.time; audio.say('Bu mektup hangi eve gidiyor?', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.fly || this.time - this.born < .5) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, h = this.houses.find(h => ev.x > h.x - 190 * tol && ev.x < h.x + 110 * tol && ev.y > h.y - 250 && ev.y < h.y + 30 * tol);
    if (!h) return true;
    if (h !== this.cur.h) {
      h.shake = this.time; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.profile === 'toddler' ? `Bu ev ${h.n}. Mektup ${this.cur.h.n} eve!` : `Bu ev ${NUMS[h.num]} numara. Mektubun numarasına bak!`, true); }
      return true;
    }
    this.fly = { t: 0 }; this.hits++; this.combo++; this.score += 12 + Math.min(10, this.combo * 2); audio.sfx.whoosh();
    this.later(.55, () => { audio.sfx.coin(1.1); this.wave = { h, t: this.time }; this.fx.burst(h.x - 146, h.y - 80, { n: 18, colors: ['#ffffff', h.c, '#ffe27a'], speed: 180, life: .6, size: 5 }); audio.say(['Teşekkürler postacı!', 'Mektubum gelmiş, yaşasın!', 'Ne güzel bir mektup!'][this.hits % 3], true); });
    if (this.hits >= this.goal) { this.ending = true; this.later(2, () => { audio.sfx.cheer(); audio.say('Bütün mektupları dağıttın! En hızlı postacı sensin!', true); }); this.later(4.6, () => this.finish(true, 'SÜPER POSTACI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3)));
    if (st !== this.stage) { this.stage = st; this.later(1.4, () => this.showBanner(`ETAP ${st}`, 'Yeni sokak!')); this.later(2, () => this.street(false)); }
    else this.later(1.8, () => this.next(false));
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 400, ['#7ac8ff', '#d8f0ff']); g.fillRect(0, 0, W, 400);
    for (const [x, y] of [[180, 70], [700, 50], [1120, 90]]) { g.fillStyle = 'rgba(255,255,255,.9)'; for (const [dx, dy, r] of [[-36, 0, 26], [0, -14, 34], [38, 0, 26]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, TAU); g.fill(); } }
    g.fillStyle = '#7ab85a'; g.fillRect(0, 380, W, 40); g.fillStyle = lg(g, 0, 418, 0, 470, ['#d8d4cc', '#b8b4ac']); g.fillRect(0, 418, W, 52);
    for (let x = 0; x < W; x += 64) { g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 418); g.lineTo(x, 470); g.stroke(); }
    g.fillStyle = lg(g, 0, 470, 0, H, ['#5a5a6a', '#4a4a58']); g.fillRect(0, 470, W, H - 470);
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.setLineDash([40, 30]); g.beginPath(); g.moveTo(0, 700); g.lineTo(W, 700); g.stroke(); g.setLineDash([]);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (!this.houses) return;
    for (const h of this.houses) { const sh = h.shake && this.time - h.shake < .4 ? Math.sin(t * 60) * 6 : 0, wv = this.wave && this.wave.h === h && this.time - this.wave.t < 1.6; house(g, h.x + sh, h.y, h.c, h.num, t, wv, this.profile === 'toddler' && this.cur && h === this.cur.h && !this.fly && this.time - this.born > 5); }
    // postacı çantası
    softShadow(g, LET.x, 680, 150, 14, .35, 0, 0);
    rrect(g, LET.x - 150, 590, 300, 90, 20, lg(g, 0, 590, 0, 680, ['#a86a3a', '#7a4a20'])); rrect(g, LET.x - 150, 590, 300, 30, 14, '#c88a4a'); circle(g, LET.x, 620, 10, '#ffd02a');
    if (this.cur) {
      if (this.fly) { const k = this.fly.t, e = k * k * (3 - 2 * k), h = this.cur.h, tx = h.x - 146, ty = h.y - 80; if (k < 1) letter(g, LET.x + (tx - LET.x) * e, LET.y + (ty - LET.y) * e - Math.sin(k * Math.PI) * 150, 1 - .7 * e, this.cur.col, this.cur.num, e * 3); }
      else { const s = clamp((this.time - this.born) / .3, 0, 1); letter(g, LET.x, LET.y - 20 + Math.sin(t * 2) * 4, s * 1.1, this.cur.col, this.cur.num, Math.sin(t * 1.5) * .05); }
    }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 52, 26, 'rgba(255,255,255,.94)', '#e84a4a', 4); text(g, `MEKTUP: ${this.hits} / ${this.goal}`, 640, 42, 21, '#6a1a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.save(); g.translate(x + s * .1, y + s * .3); g.scale(s / 420, s / 420); house(g, 0, 0, '#3a8aff', 3, t, false, false); g.restore(); letter(g, x - s * .18, y + s * .12, s / 380, '#e84a4a', 3, -.2); }
}
register(Postman);
