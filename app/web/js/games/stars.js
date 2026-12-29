// Yıldız Resmi — gece gökyüzünde numaralı yıldızlar. Sıradaki yıldıza bas: önceki yıldızdan ona ışıklı bir çizgi
// uzanır. Son yıldızda çizgi başa kapanır, gökyüzünde bir resim belirir (ev, balık, roket...).
// Minik: 3-5 yıldız, yalnız sıradaki yıldız büyük ve parlak. Çocuk: 6-9 yıldız, numaralar görünür, ses sayar.
// Yetişkin: bütün yıldızlar aynı parlaklıkta, yanlış yıldız ceza, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, glow, lg, rg, text, rrect, star, shade } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On'];
const SHAPES = [
  { name: 'Çadır', say: 'Bir çadır! Gökyüzünde kamp yapıyoruz!', c: '#ffb04a', lvl: 0, pts: [[.5, .05], [.95, .95], [.05, .95]] },
  { name: 'Elmas', say: 'Kocaman bir elmas!', c: '#6ae0ff', lvl: 0, pts: [[.5, 0], [.92, .42], [.5, 1], [.08, .42]] },
  { name: 'Ev', say: 'Bir ev! Yıldızlardan bir ev yaptın!', c: '#ff7a5a', lvl: 0, pts: [[.2, 1], [.2, .45], [.5, .05], [.8, .45], [.8, 1]] },
  { name: 'Kayık', say: 'Bir yelkenli! Gökyüzünde yüzüyor!', c: '#7ab8ff', lvl: 1, pts: [[.08, .68], [.48, .68], [.48, .04], [.86, .62], [.92, .68], [.76, .96], [.24, .96]] },
  { name: 'Kalp', say: 'Bir kalp! Çok güzel!', c: '#ff5a8a', lvl: 1, pts: [[.5, .3], [.72, .05], [.96, .2], [.94, .52], [.5, .98], [.06, .52], [.04, .2], [.28, .05]] },
  { name: 'Roket', say: 'Bir roket! Uzaya gidiyor! Üç, iki, bir!', c: '#c0c8e0', lvl: 1, pts: [[.5, 0], [.68, .25], [.68, .68], [.86, .96], [.5, .84], [.14, .96], [.32, .68], [.32, .25]] },
  { name: 'Balık', say: 'Bir balık! Yıldızların arasında yüzüyor!', c: '#ffd04a', lvl: 1, pts: [[.02, .5], [.3, .16], [.68, .22], [.84, .46], [1, .16], [1, .84], [.84, .56], [.68, .8], [.3, .84]] },
  { name: 'Yıldız', say: 'Yıldızlardan kocaman bir yıldız!', c: '#ffe680', lvl: 2, pts: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .21 : .5; return [.5 + Math.cos(a) * r, .53 + Math.sin(a) * r]; }) },
];
const BOX = { x: 330, y: 150, w: 620, h: 500 };

export class Stars extends Game {
  static meta = {
    id: 'stars', title: 'Yıldız Resmi', tagline: 'Yıldızlara sırayla bas, gökyüzünde bir resim belirsin!', category: 'Eğitim',
    color: '#ffe680', music: 'calm', bpm: 80,
    tutorial: [
      { text: 'Parlayan yıldıza bas', say: 'Gökyüzünde numaralı yıldızlar var. Parlayan yıldıza bas!' },
      { text: 'Sırayla bas, resim çıksın', say: 'Yıldızlara sırayla basınca bir resim ortaya çıkar!' },
    ],
  };
  setup() {
    this.goalShapes = { toddler: 4, child: 5, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.R = { toddler: 95, child: 78, adult: 66 }[this.profile];
    const maxLvl = { toddler: 0, child: 1, adult: 2 }[this.profile];
    this.deck = SHAPES.filter(s => s.lvl <= maxLvl && (this.profile !== 'adult' || s.lvl >= 1)).sort(() => this.random() - .5);
    this.done = 0; this.q = []; this.ending = false; this.talkT = -9; this.trail = []; this.shooting = [];
    this.newShape(true);
  }
  get progress() { return (this.done + this.idx / this.pts.length * .9) / this.goalShapes; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.done} resim çizildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newShape(first) {
    const S = this.deck[this.done % this.deck.length]; this.shape = S;
    const sc = this.profile === 'toddler' ? 1 : .92, ox = BOX.x + (this.random() - .5) * 160, oy = BOX.y + (this.random() - .5) * 30;
    // kaydırma: şekil sırası her seferinde farklı bir köşeden başlar (yetişkin)
    let pts = S.pts.map(([u, v]) => ({ x: ox + BOX.w * (.5 + (u - .5) * sc), y: oy + BOX.h * (.5 + (v - .5) * sc), on: 0, tw: this.random() * 6 }));
    if (this.profile === 'adult') { const k = Math.floor(this.random() * pts.length); pts = [...pts.slice(k), ...pts.slice(0, k)]; }
    this.pts = pts; this.idx = 0; this.reveal = -1; this.lineK = 1;
    this.later(first ? .4 : .2, () => audio.say(first ? (this.profile === 'toddler' ? 'Parlayan yıldıza bas!' : 'Bir numaralı yıldızdan başla!') : 'Yeni yıldızlar doğdu! Bir numaradan başla.', true));
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const p of this.pts) p.on = Math.max(0, p.on - dt * 2);
    this.lineK = Math.min(1, this.lineK + dt * 3.5);
    if (this.reveal >= 0) this.reveal += dt;
    for (const s of this.shooting) s.t += dt; this.shooting = this.shooting.filter(s => s.t < 1.2);
    if (this.random() < dt * .12) this.shooting.push({ x: 200 + this.random() * 900, y: 40 + this.random() * 200, a: .4 + this.random() * .4, t: 0 });
    if (this.duration && this.time >= this.duration) this.finish(this.done >= Math.ceil(this.goalShapes * .5), 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.reveal >= 0) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, p = this.pts[this.idx];
    if (Math.hypot(ev.x - p.x, ev.y - p.y) < this.R * tol) {
      this.idx++; p.on = 1; this.lineK = this.idx > 1 ? 0 : 1; this.score += 10; this.combo++;
      audio.sfx.coin(); audio.sfx.tick?.();
      this.fx.burst(p.x, p.y, { n: 16, colors: ['#ffffff', '#fff2a0', this.shape.c], speed: 200, life: .6, size: 4, gravity: 0 });
      if (this.idx >= this.pts.length) { this.complete(); return true; }
      if (this.profile !== 'adult' || this.idx === 1) audio.say(NUM[this.idx] + '!', true);
      return true;
    }
    const other = this.pts.findIndex((q, i) => i > this.idx && Math.hypot(ev.x - q.x, ev.y - q.y) < this.R * tol);
    if (other >= 0) {
      this.combo = 0; this.pts[other].shake = 1;
      if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(this.profile === 'toddler' ? 'Parlayan yıldıza bas!' : `Sırada ${NUM[this.idx + 1].toLocaleLowerCase('tr-TR')} var!`, true); }
    }
    return true;
  }
  complete() {
    this.reveal = 0; this.done++; this.hits++; this.score += 60;
    const S = this.shape, cx = this.pts.reduce((a, p) => a + p.x, 0) / this.pts.length, cy = this.pts.reduce((a, p) => a + p.y, 0) / this.pts.length;
    this.later(.45, () => { audio.sfx.win(); this.fx.confetti(cx, cy, [S.c, '#ffffff', '#fff2a0'], 60); audio.say(S.say, true); });
    if (this.done >= this.goalShapes) { this.ending = true; this.later(3.6, () => this.finish(true, 'YILDIZ RESSAMI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goalShapes / 3)));
    this.later(3.6, () => { if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Yeni takımyıldızlar!'); } this.newShape(false); });
  }

  sky() {
    if (this._sky) return this._sky;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._sky = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#050816', '#0b1434', '#16204a']); g.fillRect(0, 0, W, H);
    let sd = 21; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // samanyolu: çapraz bant boyunca yumuşak bulut ve yoğun toz
    g.save(); g.translate(640, 360); g.rotate(-.42);
    for (let i = 0; i < 260; i++) { const x = (r() - .5) * 1700, y = (r() + r() + r() - 1.5) * 120, rr = 30 + r() * 90; const d = g.createRadialGradient(x, y, 0, x, y, rr); const hue = r() < .5 ? '150,130,220' : r() < .5 ? '110,160,230' : '230,170,200'; d.addColorStop(0, `rgba(${hue},${.05 + r() * .05})`); d.addColorStop(1, `rgba(${hue},0)`); g.fillStyle = d; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 2600; i++) { const x = (r() - .5) * 1700, y = (r() + r() + r() + r() - 2) * 90; g.fillStyle = `rgba(255,255,255,${.2 + r() * .5})`; g.fillRect(x, y, r() < .9 ? 1 : 2, 1); }
    g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 40; i++) { const x = (r() - .5) * 1500, y = (r() - .5) * 60, rr = 20 + r() * 50; g.fillStyle = 'rgba(20,16,40,.16)'; g.beginPath(); g.ellipse(x, y, rr * 2.2, rr * .3, r() * .4, 0, TAU); g.fill(); }
    g.restore();
    // bulutsular
    for (const [x, y, rr, col] of [[180, 160, 260, '120,60,160'], [1120, 560, 300, '40,90,170'], [1050, 130, 200, '160,60,110']]) { const d = g.createRadialGradient(x, y, 0, x, y, rr); d.addColorStop(0, `rgba(${col},.28)`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(0, 0, W, H); }
    for (let i = 0; i < 700; i++) { const s = r(); g.fillStyle = `rgba(${220 + r() * 35},${220 + r() * 35},255,${.3 + s * .6})`; g.beginPath(); g.arc(r() * W, r() * H, s < .93 ? .7 + s * .6 : 1.8, 0, TAU); g.fill(); }
    // ufukta ağaç silueti ve uzak dağlar
    g.fillStyle = '#0a1024'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 40) g.lineTo(x, H - 70 - Math.sin(x * .006) * 30 - Math.sin(x * .017) * 14); g.lineTo(W, H); g.fill();
    g.fillStyle = '#04060e'; for (let i = 0; i < 60; i++) { const x = i * 22 + r() * 10, h = 30 + r() * 50, w = 12 + r() * 10; g.beginPath(); g.moveTo(x - w, H); g.lineTo(x, H - h - 20); g.lineTo(x + w, H); g.fill(); }
    const hz = g.createLinearGradient(0, H - 160, 0, H); hz.addColorStop(0, 'rgba(60,90,160,0)'); hz.addColorStop(1, 'rgba(60,90,160,.18)'); g.fillStyle = hz; g.fillRect(0, H - 160, W, 160);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.sky(), 0, 0);
    // küçük yıldızların ışıldaması
    for (let i = 0; i < 40; i++) { const x = (i * 337) % W, y = (i * 191) % (H - 120), a = .5 + .5 * Math.sin(t * (1 + i % 5 * .4) + i); circle(g, x, y, 1.6, `rgba(255,255,255,${.3 + .6 * a})`); }
    for (const s of this.shooting) { const k = s.t / 1.2, x = s.x + k * 420, y = s.y + k * 420 * s.a; g.save(); g.globalAlpha = Math.sin(k * Math.PI); const d = g.createLinearGradient(x - 160, y - 160 * s.a, x, y); d.addColorStop(0, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(255,255,255,.9)'); g.strokeStyle = d; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 160, y - 160 * s.a); g.lineTo(x, y); g.stroke(); g.restore(); }
    const P = this.pts, S = this.shape, n = this.idx;
    // açılan resim: dolgu ve parıltı
    if (this.reveal >= 0) {
      const k = clamp(this.reveal / .8, 0, 1);
      g.save(); g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath();
      const cx = P.reduce((a, p) => a + p.x, 0) / P.length, cy = P.reduce((a, p) => a + p.y, 0) / P.length;
      g.globalAlpha = .55 * k; g.fillStyle = rg(g, cx - 60, cy - 80, 10, cx, cy, 380, [shade(S.c, .5), S.c, shade(S.c, -.4)]); g.fill();
      g.globalAlpha = k; g.clip(); for (let i = 0; i < 26; i++) { const x = cx + Math.cos(i * 2.39) * (i * 12), y = cy + Math.sin(i * 2.39) * (i * 9); circle(g, x, y, 1.5 + (i % 3), `rgba(255,255,255,${.3 + .3 * Math.sin(t * 4 + i)})`); }
      g.restore();
      if (this.reveal > .5) text(g, S.name.toLocaleUpperCase('tr-TR'), cx, Math.max(...P.map(p => p.y)) + 50, 44, '#ffffff', { stroke: shade(S.c, -.5), shadowBlur: 20 });
    }
    // çizgiler
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const seg = (a, b, k) => { const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; g.shadowColor = S.c; g.shadowBlur = 22; g.strokeStyle = 'rgba(255,240,200,.9)'; g.lineWidth = 7; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(x, y); g.stroke(); g.shadowBlur = 0; g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.stroke(); };
    for (let i = 1; i < n; i++) seg(P[i - 1], P[i], i === n - 1 ? this.lineK : 1);
    if (this.reveal >= 0) seg(P[n - 1], P[0], clamp(this.reveal / .4, 0, 1));
    else if (n > 0 && this.profile === 'toddler') { g.setLineDash([6, 14]); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(P[n - 1].x, P[n - 1].y); g.lineTo(P[n].x, P[n].y); g.stroke(); g.setLineDash([]); }
    g.restore();
    // yıldızlar
    P.forEach((p, i) => {
      const next = i === n && this.reveal < 0, lit = i < n || this.reveal >= 0, sh = p.shake ? Math.sin(t * 50) * 8 * p.shake : 0; if (p.shake) p.shake = Math.max(0, p.shake - .03);
      const hide = this.profile === 'toddler' && !lit && !next;
      const r = (next && this.profile !== 'adult' ? 30 + 6 * Math.sin(t * 5) : lit ? 24 : 20) * (hide ? .6 : 1), x = p.x + sh;
      if (next && this.profile !== 'adult') { g.save(); g.globalAlpha = .4 + .2 * Math.sin(t * 5); g.strokeStyle = '#fff6c8'; g.lineWidth = 3; g.beginPath(); g.arc(x, p.y, this.R * .8, 0, TAU); g.stroke(); g.restore(); }
      glow(g, x, p.y, r * 3.4, lit ? S.c : '#cfe0ff', hide ? .15 : lit ? .7 + p.on * .3 : next ? .55 : .35);
      g.save(); g.globalAlpha = hide ? .5 : 1;
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; for (const a of [0, Math.PI / 2]) { g.beginPath(); g.moveTo(x - Math.cos(a) * r * 2, p.y - Math.sin(a) * r * 2); g.lineTo(x + Math.cos(a) * r * 2, p.y + Math.sin(a) * r * 2); g.stroke(); }
      star(g, x, p.y, r, rg(g, x - r * .3, p.y - r * .3, 1, x, p.y, r, ['#ffffff', lit ? shade(S.c, .4) : '#fff6d8', lit ? S.c : '#c8d4ff']), 5, .5, -Math.PI / 2 + Math.sin(t + p.tw) * .1);
      g.restore();
      if (this.profile !== 'toddler' && !(this.profile === 'adult' && lit && this.reveal < 0)) text(g, String(i + 1), x + r + 14, p.y - r - 6, 26, lit ? '#fff2b0' : '#ffffff', { stroke: 'rgba(0,0,30,.8)', shadowBlur: 0 });
    });
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 10, w = 400, h = 92;
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 20; rrect(g, x0, y0, w, h, 28, lg(g, 0, y0, 0, y0 + h, ['rgba(20,30,70,.92)', 'rgba(10,16,44,.92)']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 24, null, '#ffe680', 4);
    glow(g, x0 + 54, y0 + h / 2, 40, '#fff2a0', .5); star(g, x0 + 54, y0 + h / 2, 26, rg(g, x0 + 48, y0 + 40, 1, x0 + 54, y0 + h / 2, 26, ['#ffffff', '#ffe680', '#e8a830']));
    const nx = this.reveal >= 0 ? null : this.idx + 1;
    text(g, nx ? `SIRADA: ${nx}` : this.shape.name.toLocaleUpperCase('tr-TR'), 690, y0 + 36, 30, '#fff6d0', { stroke: null, shadowBlur: 0 });
    text(g, `${this.done} / ${this.goalShapes} resim`, 690, y0 + 70, 24, '#a8b8ff', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { const P = [[-.6, .4], [-.2, -.5], [.3, -.2], [.7, .5]]; g.save(); g.strokeStyle = '#fff2b0'; g.lineWidth = 3; g.beginPath(); P.forEach(([u, v], i) => i ? g.lineTo(x + u * s, y + v * s) : g.moveTo(x + u * s, y + v * s)); g.stroke(); g.restore(); for (const [u, v] of P) { glow(g, x + u * s, y + v * s, s * .4, '#ffe680', .6); star(g, x + u * s, y + v * s, s * .16, '#ffffff'); } }
}
register(Stars);
