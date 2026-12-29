// Meyve Sepeti — meyve bahçesinde ağaçların altına meyveler düşmüş. Ses ne isterse onu topla:
// "Üç elma topla!". Meyveye basınca sepete uçar, sesli sayılır. Ağaçlar arada sallanıp yeni meyve düşürür.
// Minik: her meyve sayılır, ses yalnız sayar. Çocuk: meyve adı ve 1-3 adet. Yetişkin: 2-5 adet, yanlış meyve
// sepetten bir meyve düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki', 'On üç', 'On dört', 'On beş', 'On altı', 'On yedi', 'On sekiz', 'On dokuz', 'Yirmi'];
const FRUIT = {
  apple: { name: 'elma', acc: 'elma', c: '#d8282a', c2: '#ff6a4a' }, pear: { name: 'armut', acc: 'armut', c: '#b8c83a', c2: '#e8f07a' },
  orange: { name: 'portakal', acc: 'portakal', c: '#f08a10', c2: '#ffc04a' }, plum: { name: 'erik', acc: 'erik', c: '#6a2a8a', c2: '#a86ad0' },
  cherry: { name: 'kiraz', acc: 'kiraz', c: '#b8101e', c2: '#ff4a5a' }, lemon: { name: 'limon', acc: 'limon', c: '#f0d018', c2: '#fff27a' },
};
const KINDS = Object.keys(FRUIT);
const BASKET = { x: 640, y: 640 };
const TREES = [[90, 120, 170], [1190, 130, 180], [70, 560, 150], [1210, 590, 150], [640, -40, 150]];

export function fruit(g, kind, x, y, s, rot = 0) {
  const F = FRUIT[kind]; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  const ball = (cx, cy, rx, ry) => { const d = g.createRadialGradient(cx - rx * .35, cy - ry * .4, rx * .08, cx, cy, Math.max(rx, ry) * 1.1); d.addColorStop(0, F.c2); d.addColorStop(.55, F.c); d.addColorStop(1, shade(F.c, -.45)); g.fillStyle = d; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill(); const sp = g.createRadialGradient(cx - rx * .4, cy - ry * .45, 0, cx - rx * .4, cy - ry * .45, rx * .45); sp.addColorStop(0, 'rgba(255,255,255,.75)'); sp.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sp; g.beginPath(); g.ellipse(cx - rx * .38, cy - ry * .42, rx * .42, ry * .3, -.5, 0, TAU); g.fill(); };
  const leaf = (lx, ly, a) => { g.save(); g.translate(lx, ly); g.rotate(a); const d = g.createLinearGradient(0, 0, 22, 0); d.addColorStop(0, '#2a7a1a'); d.addColorStop(1, '#7ad04a'); g.fillStyle = d; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(11, -9, 24, 0); g.quadraticCurveTo(11, 9, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(2, 0); g.lineTo(20, 0); g.stroke(); g.restore(); };
  const stem = (x0, y0, x1, y1) => { g.strokeStyle = '#5a3a1a'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 4, (y0 + y1) / 2, x1, y1); g.stroke(); };
  if (kind === 'apple') { ball(0, 2, 30, 28); g.fillStyle = 'rgba(80,10,10,.35)'; g.beginPath(); g.ellipse(0, -22, 7, 4, 0, 0, TAU); g.fill(); stem(0, -22, 4, -36); leaf(4, -32, -.5); }
  else if (kind === 'pear') { ball(0, 10, 28, 26); ball(0, -14, 17, 20); stem(0, -32, 3, -44); leaf(3, -40, -.7); for (let i = 0; i < 12; i++) circle(g, Math.cos(i * 2.1) * 18, 8 + Math.sin(i * 1.7) * 16, 1.2, 'rgba(120,90,20,.4)'); }
  else if (kind === 'orange') { ball(0, 0, 30, 29); for (let i = 0; i < 40; i++) circle(g, Math.cos(i * 2.4) * (i % 27), Math.sin(i * 2.4) * (i % 26), 1, 'rgba(160,70,0,.25)'); circle(g, 0, -26, 3, '#5a7a1a'); leaf(2, -26, -.3); }
  else if (kind === 'plum') { ball(0, 0, 25, 27); g.strokeStyle = 'rgba(40,10,60,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(-6, 0, 0, 24); g.stroke(); g.fillStyle = 'rgba(220,210,255,.12)'; g.beginPath(); g.ellipse(0, 0, 25, 27, 0, 0, TAU); g.fill(); stem(0, -24, 2, -34); }
  else if (kind === 'cherry') { stem(-12, -2, 2, -40); stem(14, 2, 2, -40); leaf(2, -40, -.4); ball(-13, 8, 17, 16); ball(14, 12, 17, 16); }
  else if (kind === 'lemon') { g.rotate(-.3); ball(0, 0, 32, 23); g.fillStyle = F.c; g.beginPath(); g.ellipse(32, 0, 6, 5, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-32, 0, 5, 4, 0, 0, TAU); g.fill(); }
  g.restore();
}

export class Fruits extends Game {
  static meta = {
    id: 'fruits', title: 'Meyve Sepeti', tagline: 'İstenen meyveden istenen kadar topla, sepeti doldur!', category: 'Eğitim',
    color: '#d8282a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Meyveye bas, sepete uçsun', say: 'Ağaçların altına meyveler düşmüş. Meyveye bas, sepete uçsun!' },
      { text: 'İstenen kadar topla', say: 'Sesi dinle: kaç tane, hangi meyve? Sonra topla!' },
    ],
  };
  setup() {
    this.goalTasks = { toddler: 12, child: 6, adult: 8 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.S = { toddler: 1.6, child: 1.3, adult: 1.1 }[this.profile];
    this.n = { toddler: 7, child: 9, adult: 11 }[this.profile];
    this.items = []; this.flying = []; this.inBasket = []; this.q = []; this.ending = false; this.talkT = -9; this.tasks = 0; this.task = null; this.shakeT = TREES.map(() => 0);
    for (let i = 0; i < this.n; i++) this.spawn(i % KINDS.length < 3 || this.profile !== 'toddler' ? KINDS[Math.floor(this.random() * KINDS.length)] : 'apple', false);
    this.later(.4, () => this.profile === 'toddler' ? audio.say('Meyvelere bas, sepete topla!', true) : this.newTask());
  }
  get progress() { return this.profile === 'toddler' ? this.hits / this.goalTasks : (this.tasks + (this.task ? this.task.got / this.task.n : 0)) / this.goalTasks; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return this.profile === 'toddler' ? `${this.hits} meyve toplandı` : `${this.tasks} görev tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  spawn(kind, drop = true) {
    const p = findSpawn({ random: this.random, r: 40 * this.S, bounds: { x0: 120, y0: 120, x1: W - 120, y1: 600 }, others: this.items, feet: this.feet(), minPrev: 0, minFoot: 120, avoidZones: [{ x0: 0, y0: 0, x1: 290, y1: 300 }, { x0: 990, y0: 0, x1: W, y1: 320 }, { x0: 0, y0: 400, x1: 250, y1: H }, { x0: 1030, y0: 420, x1: W, y1: H }, { x0: 450, y0: 0, x1: 830, y1: 140 }, { x0: 460, y0: 540, x1: 820, y1: H }] }) || { x: 300 + this.random() * 680, y: 220 + this.random() * 260 };
    const ti = Math.floor(this.random() * 4), T = TREES[ti];
    this.items.push({ kind, x: p.x, y: p.y, rot: (this.random() - .5) * .8, fall: drop ? 0 : 1, fx: T[0] + (p.x - T[0]) * .3, fy: T[1] + (p.y - T[1]) * .3 });
    if (drop) this.shakeT[ti] = .8;
  }
  newTask() {
    if (this.ending) return;
    const have = KINDS.filter(k => this.items.filter(i => i.kind === k).length >= 1);
    const kind = have[Math.floor(this.random() * have.length)];
    const [lo, hi] = this.profile === 'adult' ? [2, 5] : [1, 3];
    const n = lo + Math.floor(this.random() * (hi - lo + 1));
    while (this.items.filter(i => i.kind === kind).length < n) this.spawn(kind);
    this.task = { kind, n, got: 0 };
    audio.say(`${NUM[n]} ${FRUIT[kind].name} topla!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const it of this.items) if (it.fall < 1) it.fall = Math.min(1, it.fall + dt * 1.6);
    for (let i = 0; i < this.shakeT.length; i++) this.shakeT[i] = Math.max(0, this.shakeT[i] - dt);
    for (const f of this.flying) f.t += dt * 1.8;
    for (const f of this.flying.filter(f => f.t >= 1)) { this.inBasket.push({ kind: f.kind, rot: f.rot, k: this.inBasket.length }); audio.sfx.soft(); }
    this.flying = this.flying.filter(f => f.t < 1);
    if (this.inBasket.length > 14) this.inBasket.splice(0, this.inBasket.length - 14);
    if (this.items.length < this.n - 2 && !this.ending) this.spawn(KINDS[Math.floor(this.random() * KINDS.length)]);
    if (this.duration && this.time >= this.duration) this.finish(this.tasks >= Math.ceil(this.goalTasks * .6), 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1; let best = null, bd = 1e9;
    for (const it of this.items) { if (it.fall < 1) continue; const d = Math.hypot(ev.x - it.x, ev.y - it.y); if (d < 62 * this.S * tol && d < bd) { bd = d; best = it; } }
    if (!best) return true;
    const T = this.task;
    if (!T && this.profile !== 'toddler') return true;
    if (T && best.kind !== T.kind) {
      best.shake = 1; this.combo = 0; audio.sfx.soft();
      if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 1.8) { this.talkT = this.time; audio.say(`Bu bir ${FRUIT[best.kind].name}. Biz ${FRUIT[T.kind].name} topluyoruz!`, true); }
      return true;
    }
    this.items.splice(this.items.indexOf(best), 1);
    this.flying.push({ kind: best.kind, x0: best.x, y0: best.y, rot: best.rot, t: 0 });
    this.hits++; this.combo++; this.score += 10; audio.sfx.pop(1.2);
    this.fx.burst(best.x, best.y, { n: 12, colors: [FRUIT[best.kind].c, FRUIT[best.kind].c2, '#7ad04a'], speed: 180, life: .5, size: 5, gravity: 300 });
    if (!T) {
      audio.say(`${NUM[this.hits] || this.hits}!`, true);
      if (this.hits >= this.goalTasks) { this.ending = true; this.later(1.2, () => { audio.sfx.cheer(); audio.say('Sepet doldu! Ne çok meyve topladın!', true); }); this.later(3.4, () => this.finish(true, 'MEYVE USTASI!')); }
      else if (this.hits % 4 === 0) { this.stage = Math.min(3, this.stage + 1); }
      return true;
    }
    T.got++;
    if (T.got < T.n) { audio.say(`${NUM[T.got]}!`, true); return true; }
    this.task = null; this.tasks++; this.score += 30;
    this.later(.5, () => { audio.sfx.good(); this.fx.confetti(BASKET.x, BASKET.y - 60, [FRUIT[best.kind].c, '#ffffff', '#ffe27a'], 40); });
    audio.say(`${T.n > 1 ? NUM[T.n] + "! " : ""}Aferin, ${NUM[T.n].toLocaleLowerCase('tr-TR')} ${FRUIT[T.kind].name} topladın!`, true);
    if (this.tasks >= this.goalTasks) { this.ending = true; this.later(3.2, () => this.finish(true, 'MEYVE USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.tasks / (this.goalTasks / 3)));
    if (st !== this.stage) { this.stage = st; this.later(2.6, () => this.showBanner(`ETAP ${st}`, 'Sepet doluyor!')); }
    this.later(3, () => this.newTask());
    return true;
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('grass', W, H, { uA: [.22, .42, .12], uB: [.55, .72, .3], uSoil: [.28, .2, .1], uStripe: .05, uStripeW: 140, uDry: .2, uDensity: 1 }, null, 71), 0, 0, W, H);
    let sd = 13; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) { const x = r() * W, y = r() * H; const col = ['#ffffff', '#ffe060', '#e8a0e0'][i % 3]; for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 2, col); circle(g, x, y, 1.6, '#e8b020'); }
    return c;
  }
  tree(g, x, y, R, t, sh) {
    const wob = sh > 0 ? Math.sin(t * 40) * 8 * sh : 0;
    softShadow(g, x + 36, y + 44, R * 1.05, R * .9, .4, 0, 0);
    let sd = Math.floor(x + y); const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.save(); g.translate(x + wob, y);
    for (let i = 0; i < 38; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * .78, cx = Math.cos(a) * d, cy = Math.sin(a) * d, rr = R * (.22 + r() * .16); const k = (cx - cy) / (R * 2); g.fillStyle = rg(g, cx - rr * .3, cy - rr * .4, 2, cx, cy, rr, [shade('#7ac84a', .15 + k * .35), '#4a9a32', '#24601a']); g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.fill(); }
    for (let i = 0; i < 9; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * .7; fruit(g, ['apple', 'orange', 'pear', 'plum'][(Math.floor(x) + i) % 4], Math.cos(a) * d, Math.sin(a) * d, .45, r()); }
    g.restore();
  }
  basket(g, t) {
    const { x, y } = BASKET; softShadow(g, x, y + 40, 150, 30, .5, 6, 8);
    g.save(); g.beginPath(); g.ellipse(x, y, 150, 70, 0, 0, TAU); g.fillStyle = rg(g, x, y, 20, x, y, 150, ['#4a2a10', '#2a1608']); g.fill();
    g.clip(); for (const b of this.inBasket) { const a = b.k * 2.39, d = 30 + (b.k % 5) * 18; fruit(g, b.kind, x + Math.cos(a) * d * 1.6, y + Math.sin(a) * d * .5 - (b.k > 6 ? 10 : 0), .95, b.rot); } g.restore();
    // hasır örgü kenar
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, px = x + Math.cos(a) * 150, py = y + Math.sin(a) * 70; g.fillStyle = i % 2 ? '#c8904a' : '#a8703a'; g.beginPath(); g.ellipse(px, py, 16, 9, a + Math.PI / 2, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(255,230,180,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 150, 70, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // yerdeki meyveler
    for (const it of this.items) {
      const k = it.fall, x = it.fx + (it.x - it.fx) * k, y = it.fy + (it.y - it.fy) * k - Math.sin(k * Math.PI) * 120, s = this.S * (k < 1 ? 1.2 - .2 * k : 1);
      const sh = it.shake ? Math.sin(t * 50) * 7 * it.shake : 0; if (it.shake) it.shake = Math.max(0, it.shake - .03);
      softShadow(g, it.x + 6, it.y + 26 * this.S, 30 * this.S * (.4 + .6 * k), 10 * this.S, .4 * k, 0, 0);
      if (this.task && this.task.kind === it.kind && this.profile === 'child') glow(g, it.x, it.y, 60 * this.S, '#fff6c0', .18 + .1 * Math.sin(t * 5));
      fruit(g, it.kind, x + sh, y, s, it.rot);
    }
    for (let i = 0; i < TREES.length; i++) this.tree(g, ...TREES[i], t, this.shakeT[i]);
    this.basket(g, t);
    for (const f of this.flying) { const k = f.t, x = f.x0 + (BASKET.x - f.x0) * k, y = f.y0 + (BASKET.y - 20 - f.y0) * k - Math.sin(k * Math.PI) * 160; fruit(g, f.kind, x, y, this.S * (1 - .3 * k), f.rot + k * 6); }
    vignette(g, .25, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 10, w = 400, h = 96, T = this.task;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#fffaf0', '#f4e8d0']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, T ? FRUIT[T.kind].c : '#d8282a', 5);
    circle(g, x0 + 56, y0 + h / 2, 38, rg(g, x0 + 46, y0 + 36, 4, x0 + 56, y0 + h / 2, 40, ['#ffffff', '#f0e0c0']));
    fruit(g, T ? T.kind : KINDS[Math.floor(t / 1.5) % KINDS.length], x0 + 56, y0 + h / 2 + 4, .95, 0);
    if (T) {
      text(g, `${T.n} ${FRUIT[T.kind].name.toLocaleUpperCase('tr-TR')}`, 690, y0 + 36, 32, '#4a2a10', { stroke: null, shadowBlur: 0 });
      for (let i = 0; i < T.n; i++) { const cx = 690 - (T.n - 1) * 20 + i * 40; circle(g, cx, y0 + 72, 13, i < T.got ? FRUIT[T.kind].c : 'rgba(0,0,0,.1)', i < T.got ? null : 'rgba(0,0,0,.25)', 2); }
    } else { text(g, 'MEYVE TOPLA', 690, y0 + 36, 30, '#4a2a10', { stroke: null, shadowBlur: 0 }); text(g, this.profile === 'toddler' ? `${this.hits} / ${this.goalTasks}` : `${this.tasks} / ${this.goalTasks}`, 690, y0 + 72, 28, '#a8503a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { fruit(g, 'apple', x - s * .35, y, s / 50); fruit(g, 'orange', x + s * .35, y + s * .15, s / 55); fruit(g, 'cherry', x, y - s * .35, s / 60); }
}
register(Fruits);
