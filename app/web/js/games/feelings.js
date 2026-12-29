// Duygular — yerde büyük, canlı yüzler durur: mutlu, üzgün, şaşkın, kızgın, uykulu, korkmuş.
// Minik: "Mutlu yüzü bul!" (3 yüz, doğru yüz 4 sn sonra parlar). Çocuk: küçük bir olay anlatılır ("Dondurması yere düştü.
// Nasıl hisseder?"), 4 yüz. Yetişkin: 6 yüz, olay sorusu, yanlış seçim puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const EMO = [
  { k: 'happy', n: 'mutlu', c: '#ffd02a', s: ['Doğum gününde hediye aldı.', 'Parkta salıncağa bindi.', 'Annesi ona sarıldı.'] },
  { k: 'sad', n: 'üzgün', c: '#6aa8ff', s: ['Dondurması yere düştü.', 'Balonu uçup gitti.', 'Oyuncağı kırıldı.'] },
  { k: 'surprised', n: 'şaşkın', c: '#ff9a3a', s: ['Kutuyu açınca içinden kurbağa zıpladı!', 'Gökyüzünde gökkuşağı gördü!'] },
  { k: 'angry', n: 'kızgın', c: '#ff5a4a', s: ['Arkadaşı kulesini yıktı.', 'Sırada biri önüne geçti.'] },
  { k: 'sleepy', n: 'uykulu', c: '#a88aff', s: ['Akşam oldu, çok oynadı.', 'Gece yarısı uyandı.'] },
  { k: 'scared', n: 'korkmuş', c: '#5ac8b0', s: ['Gök gürledi, çok ses çıktı!', 'Karanlıkta bir gölge gördü.'] },
];
const POS = { 3: [[300, 470], [640, 500], [980, 470]], 4: [[220, 450], [500, 520], [780, 520], [1060, 450]], 6: [[200, 380], [640, 360], [1080, 380], [330, 600], [640, 620], [950, 600]] };

export function face(g, k, x, y, r, col, t) {
  g.save(); g.translate(x, y);
  g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 16; g.shadowOffsetY = 6; circle(g, 0, 0, r, rg(g, -r * .35, -r * .4, r * .1, 0, 0, r, [shade(col, .45), col, shade(col, -.25)])); g.restore();
  ellipse(g, -r * .3, -r * .55, r * .3, r * .14, 'rgba(255,255,255,.45)', -.4);
  const blink = k === 'sleepy' ? 1 : (Math.sin(t * 1.3 + x) > .97 ? 1 : 0), ex = r * .34, ey = -r * .12;
  g.strokeStyle = '#3a2410'; g.lineCap = 'round'; g.lineWidth = r * .07; g.fillStyle = '#3a2410';
  for (const d of [-1, 1]) {
    if (k === 'sleepy' || blink) { g.beginPath(); g.arc(d * ex, ey, r * .11, .2, Math.PI - .2); g.stroke(); }
    else { const er = k === 'surprised' || k === 'scared' ? .15 : .11; ellipse(g, d * ex, ey, r * er * .85, r * er * 1.15, '#3a2410'); circle(g, d * ex - r * .03, ey - r * .05, r * .035, '#ffffff'); }
    g.beginPath();
    if (k === 'angry') { g.moveTo(d * ex - d * r * .18, ey - r * .14); g.lineTo(d * ex + d * r * .12, ey - r * .28); }
    else if (k === 'sad' || k === 'scared') { g.moveTo(d * ex - d * r * .16, ey - r * .28); g.lineTo(d * ex + d * r * .14, ey - r * .18); }
    else if (k === 'surprised') { g.arc(d * ex, ey - r * .12, r * .14, Math.PI + .5, -.5); }
    else { g.arc(d * ex, ey - r * .06, r * .16, Math.PI + .7, -.7); }
    g.stroke();
  }
  if (k !== 'angry' && k !== 'scared') for (const d of [-1, 1]) ellipse(g, d * r * .58, r * .18, r * .13, r * .08, 'rgba(255,90,110,.35)');
  g.beginPath(); g.lineWidth = r * .07;
  if (k === 'happy') { g.fillStyle = '#7a1a1a'; g.moveTo(-r * .4, r * .2); g.quadraticCurveTo(0, r * .7, r * .4, r * .2); g.closePath(); g.fill(); g.stroke(); ellipse(g, 0, r * .42, r * .14, r * .08, '#ff7a8a'); }
  else if (k === 'sad') { g.arc(0, r * .55, r * .28, Math.PI + .5, -.5); g.stroke(); g.fillStyle = '#7ac8ff'; g.beginPath(); g.ellipse(ex + r * .05, ey + r * .25 + (t * 30 % (r * .4)), r * .05, r * .08, 0, 0, TAU); g.fill(); }
  else if (k === 'surprised') { ellipse(g, 0, r * .4, r * .14, r * .19, '#7a1a1a'); }
  else if (k === 'angry') { g.moveTo(-r * .3, r * .45); g.quadraticCurveTo(0, r * .3, r * .3, r * .45); g.stroke(); }
  else if (k === 'sleepy') { ellipse(g, 0, r * .4, r * .09, r * .11, '#7a1a1a'); g.font = `bold ${r * .3}px sans-serif`; g.fillStyle = '#ffffff'; g.fillText('z', r * .62, -r * .6 - Math.sin(t * 2) * 6); g.font = `bold ${r * .22}px sans-serif`; g.fillText('z', r * .85, -r * .85 - Math.sin(t * 2 + 1) * 6); }
  else if (k === 'scared') { g.moveTo(-r * .28, r * .42); for (let i = 1; i <= 6; i++) g.lineTo(-r * .28 + i * r * .093, r * .42 + (i % 2 ? -r * .06 : 0)); g.stroke(); for (const d of [-1, 1]) ellipse(g, d * r * .78, -r * .3, r * .05, r * .09, 'rgba(140,210,255,.8)'); }
  g.restore();
}

export class Feelings extends Game {
  static meta = {
    id: 'feelings', title: 'Duygular', tagline: 'Mutlu mu, üzgün mü? Doğru yüzü bul!', category: 'Eğitim',
    color: '#ffd02a', music: 'calm', bpm: 88,
    tutorial: [
      { text: 'Yüzlere bak', say: 'Yerde yüzler var: mutlu, üzgün, şaşkın, kızgın!' },
      { text: 'Doğru yüze bas', say: 'Sesi dinle ve doğru duyguyu gösteren yüzün üstüne bas.' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 12 }[this.profile];
    this.nf = { toddler: 3, child: 4, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.faces = []; this.cur = null; this.prev = null; this.ok = -1;
    this.later(.4, () => this.next());
  }
  get progress() { return this.hits / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { return this.faces; }
  endSub() { return `${this.hits} duygu bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next() {
    if (this.ending) return;
    const pool = this.profile === 'toddler' ? EMO.slice(0, 4) : EMO;
    let e; do { e = pool[Math.floor(this.random() * pool.length)]; } while (e === this.prev); this.prev = e;
    const others = pool.filter(x => x !== e).sort(() => this.random() - .5).slice(0, this.nf - 1);
    this.faces = [e, ...others].sort(() => this.random() - .5).map((x, i) => ({ e: x, x: POS[this.nf][i][0], y: POS[this.nf][i][1], r: this.nf === 6 ? 86 : 105, born: this.time + i * .08 }));
    const story = this.profile === 'toddler' ? null : e.s[Math.floor(this.random() * e.s.length)];
    this.cur = { e, story, born: this.time, askT: this.time }; this.ok = -1;
    this.sayAsk();
  }
  sayAsk() { const c = this.cur; audio.say(c.story ? `${c.story} Nasıl hisseder?` : `${c.e.n[0].toLocaleUpperCase('tr-TR') + c.e.n.slice(1)} yüzü bul!`, true); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.cur && this.ok < 0 && !this.ending && this.time - this.cur.askT > 10) { this.cur.askT = this.time; this.sayAsk(); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || !this.cur || this.ok >= 0) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, f = this.faces.find(f => Math.hypot(ev.x - f.x, ev.y - f.y) < f.r * 1.1 * tol);
    if (!f) return true;
    if (f.e !== this.cur.e) {
      f.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Bu yüz ${f.e.n}. Bir daha düşün!`, true); }
      return true;
    }
    this.ok = this.time; f.win = this.time; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
    audio.sfx.good(); this.fx.confetti(f.x, f.y - 60, [f.e.c, '#ffffff', '#ff8ab0'], 40);
    audio.say(this.cur.story ? `Evet, ${this.cur.e.n} hisseder. Duyguları çok iyi anlıyorsun!` : `Evet! Bu ${this.cur.e.n} yüz!`, true);
    if (this.hits >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün duyguları buldun! Harikasın!', true); }); this.later(5.2, () => this.finish(true, 'DUYGU USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni yüzler!')); }
    this.later(3.2, () => this.next());
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, W, H, ['#ffe8f4', '#e8f0ff', '#e8fff0']); g.fillRect(0, 0, W, H);
    let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, rr = 20 + r() * 70; circle(g, x, y, rr, `hsla(${r() * 360},80%,75%,.18)`); }
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, H - 140, W, 140);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const f of this.faces) {
      const k = clamp((this.time - f.born) / .4, 0, 1); if (k <= 0) continue;
      const sh = f.shake ? Math.sin(t * 50) * 8 * f.shake : 0; if (f.shake) f.shake = Math.max(0, f.shake - .03);
      const bob = Math.sin(t * 2 + f.x) * 4, sc = f.win ? 1 + .12 * Math.sin(clamp((this.time - f.win) * 6, 0, Math.PI)) : 1;
      if (this.profile === 'toddler' && this.ok < 0 && this.cur && f.e === this.cur.e && this.time - this.cur.born > 4) glow(g, f.x, f.y, f.r * 1.5, '#ffffff', .4 + .2 * Math.sin(t * 5));
      if (f.win) glow(g, f.x, f.y, f.r * 1.6, f.e.c, .5);
      softShadow(g, f.x, f.y + f.r + 14, f.r * .8, 14, .3, 0, 0);
      face(g, f.e.k, f.x + sh, f.y + bob, f.r * k * sc, f.e.c, t);
      text(g, f.e.n.toLocaleUpperCase('tr-TR'), f.x, f.y + f.r + 30, 22, shade(f.e.c, -.5), { stroke: 'rgba(255,255,255,.9)', shadowBlur: 0 });
    }
    vignette(g, .12, 480);
    if (this.cur && (this.status === 'running' || this.status === 'countdown')) {
      const w = this.cur.story ? 760 : 400, x0 = 640 - w / 2;
      rrect(g, x0, 90, w, this.cur.story ? 110 : 76, 30, 'rgba(255,255,255,.95)', '#ff8ab0', 5);
      if (this.cur.story) { text(g, this.cur.story, 640, 125, 26, '#4a2a5a', { stroke: null, shadowBlur: 0 }); text(g, `NASIL HİSSEDER?  ${this.hits} / ${this.goal}`, 640, 168, 22, '#a84a7a', { stroke: null, shadowBlur: 0 }); }
      else text(g, `${this.cur.e.n.toLocaleUpperCase('tr-TR')} YÜZÜ BUL  ${this.hits}/${this.goal}`, 640, 128, 26, '#4a2a5a', { stroke: null, shadowBlur: 0 });
    }
  }
  drawIcon(g, x, y, s, t) { face(g, 'happy', x - s * .14, y, s * .26, '#ffd02a', t); face(g, 'sad', x + s * .2, y + s * .08, s * .2, '#6aa8ff', t); }
}
register(Feelings);
