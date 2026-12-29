// Dinozor İzleri — çamurlu bir ormanda dev dinozor ayak izleri. Parlayan ize bas: "Güm!" diye çamura gömülür,
// sıradaki iz parlar. İzlerin sonunda yuvadaki yumurta çatlar, yavru dinozor çıkar ve sevinçle zıplar.
// Minik: kısa yol, büyük izler. Çocuk: uzun, kıvrımlı yol. Yetişkin: en uzun yol, süre ve iz sönmeden basma.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];
const DCOL = ['#6ac84a', '#4ab8d8', '#e8a030', '#c870e0', '#e8604a'];

function vol(g, x, y, rx, ry, col, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  const d = g.createRadialGradient(-rx * .35, -ry * .45, Math.min(rx, ry) * .06, 0, 0, Math.max(rx, ry) * 1.05);
  d.addColorStop(0, shade(col, .35)); d.addColorStop(.55, col); d.addColorStop(1, shade(col, -.4));
  g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill(); g.restore();
}
// üç parmaklı ayak izi (çamurda çukur): koyu iç, aydınlık kenar
function print(g, x, y, s, rot, depth, lit, t) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  if (lit > 0) { glow(g, 0, -10, 90, '#fff2a0', .5 * lit); }
  const shape = (k) => { g.beginPath(); g.ellipse(0, 10, 26 * k, 30 * k, 0, 0, TAU); for (const a of [-.55, 0, .55]) { g.moveTo(Math.sin(a) * 52 * k + 9 * k, -Math.cos(a) * 52 * k); g.ellipse(Math.sin(a) * 46 * k, -Math.cos(a) * 40 * k - 6 * k, 9 * k, 24 * k, a, 0, TAU); } };
  if (depth > 0) {
    shape(1.08); g.fillStyle = `rgba(200,170,120,${.35 * depth})`; g.fill();
    shape(1); const d = g.createRadialGradient(0, 0, 4, 0, 0, 70); d.addColorStop(0, `rgba(40,28,14,${.85 * depth})`); d.addColorStop(1, `rgba(80,58,32,${.75 * depth})`); g.fillStyle = d; g.fill();
    g.save(); g.clip(); g.fillStyle = `rgba(140,170,190,${.14 * depth})`; g.beginPath(); g.ellipse(-4, 18, 22, 8, 0, 0, TAU); g.fill(); g.restore(); // su birikmiş
  } else {
    shape(1); g.fillStyle = lit > 0 ? `rgba(255,230,120,${.25 + .25 * lit})` : 'rgba(30,20,8,.22)'; g.fill(); g.lineWidth = 5; g.strokeStyle = lit > 0 ? `rgba(255,240,160,${.7 + .3 * lit})` : 'rgba(255,248,225,.5)'; g.stroke();
  }
  g.restore();
}
export function dino(g, x, y, s, t, col, jump = 0) {
  const hop = jump > 0 ? Math.abs(Math.sin(jump * 9)) * 30 : Math.abs(Math.sin(t * 2.2)) * 3;
  g.save(); g.translate(x, y - hop); g.scale(s, s);
  softShadow(g, 0, 70 + hop, 70, 14, .4, 4, 4);
  g.beginPath(); g.moveTo(30, 30); g.quadraticCurveTo(95, 40, 110, 10 + Math.sin(t * 3) * 6); g.quadraticCurveTo(90, 50, 25, 55); g.closePath(); g.fillStyle = shade(col, -.15); g.fill(); // kuyruk
  for (const k of [-1, 1]) vol(g, k * 20, 55, 14, 18, shade(col, -.2));
  vol(g, 10, 22, 48, 40, col);
  vol(g, 4, 34, 28, 24, shade(col, .45));
  for (let i = 0; i < 5; i++) { g.fillStyle = shade(col, -.3); g.beginPath(); const bx = 40 - i * 14, by = -12 + i * 4; g.moveTo(bx - 7, by + 8); g.lineTo(bx, by - 8); g.lineTo(bx + 7, by + 8); g.fill(); }
  vol(g, -30, -16, 36, 30, col);
  vol(g, -50, -6, 18, 12, shade(col, .2));
  for (const k of [0, 1]) { circle(g, -36 + k * 20, -28, 8, '#ffffff'); circle(g, -37 + k * 20, -27, 4.6, '#1a1208'); circle(g, -38 + k * 20, -29, 1.6, '#ffffff'); }
  g.strokeStyle = shade(col, -.55); g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); g.arc(-46, -8, 10, .3, Math.PI - .6); g.stroke();
  ellipse(g, -16, -6, 6, 4, 'rgba(255,130,130,.35)');
  for (const k of [-1, 1]) vol(g, -10 + k * 14, 34, 7, 11, shade(col, -.1), k * .5);
  g.restore();
}

export class Dino extends Game {
  static meta = {
    id: 'dino', title: 'Dinozor İzleri', tagline: 'Dev ayak izlerini sırayla takip et, yuvadaki yumurtadan yavru dinozor çıksın!', category: 'Hareket',
    color: '#6ac84a', music: 'drive', bpm: 96,
    tutorial: [
      { text: 'Parlayan ize bas!', say: 'Burada bir dinozor yürümüş! Parlayan ayak izine bas, güm!' },
      { text: 'İzlerin sonu yuvaya gider', say: 'İzleri sırayla takip et. Sonunda yuvada bir sürpriz var!' },
    ],
  };
  setup() {
    this.len = { toddler: 5, child: 8, adult: 10 }[this.profile];
    this.S = { toddler: 1.2, child: 1, adult: .9 }[this.profile];
    this.goalRounds = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.rounds = 0; this.q = []; this.ending = false; this.talkT = -9; this.babies = [];
    this.newPath(true);
    this.later(.4, () => audio.say(this.profile === 'toddler' ? 'Parlayan ayak izine bas! Güm güm!' : 'Dinozorun izlerini sırayla takip et!', true));
  }
  get progress() { return (this.rounds + this.idx / this.prints.length * .9) / this.goalRounds; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.rounds} yavru dinozor çıktı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newPath(first) {
    // kıvrımlı yol: soldan/sağdan başlar, yuvaya gider
    const fromLeft = this.rounds % 2 === 0, n = this.len;
    const x0 = fromLeft ? 150 : W - 150, x1 = fromLeft ? W - 230 : 230, y0 = 290 + this.random() * 220, y1 = 290 + this.random() * 220, amp = this.profile === 'toddler' ? 40 : 90 + this.random() * 50, ph = this.random() * 6;
    this.prints = [];
    for (let i = 0; i < n; i++) {
      const k = i / n, x = x0 + (x1 - x0) * k, yc = y0 + (y1 - y0) * k + Math.sin(k * Math.PI * 1.6 + ph) * amp;
      const k2 = (i + .5) / n, dx = (x1 - x0) / n, dy = (y0 + (y1 - y0) * k2 + Math.sin(k2 * Math.PI * 1.6 + ph) * amp) - yc;
      const ang = Math.atan2(dy, dx), side = i % 2 ? 1 : -1;
      this.prints.push({ x: x - Math.sin(ang) * side * 34, y: clamp(yc + Math.cos(ang) * side * 34, 230, H - 165), rot: ang + Math.PI / 2, depth: 0 });
    }
    this.nest = { x: x1 + (fromLeft ? 110 : -110), y: clamp(y1, 280, H - 170), crack: 0, col: DCOL[this.rounds % DCOL.length] };
    this.idx = 0; this.litT = 0; this.hatchT = -1;
    if (!first) audio.say('Yeni izler! Bu kez hangi yavru çıkacak?', true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.litT += dt; if (this.hatchT >= 0) this.hatchT += dt;
    for (const b of this.babies) { b.t += dt; b.x += b.vx * dt; }
    this.babies = this.babies.filter(b => b.x > -200 && b.x < W + 200);
    // yetişkin: parlayan iz 3,5 sn içinde basılmazsa yol başa döner
    if (this.profile === 'adult' && this.hatchT < 0 && this.idx > 0 && this.litT > 3.5) { for (const p of this.prints) p.depth = 0; this.idx = 0; this.litT = 0; this.combo = 0; this.misses++; audio.say('İz kayboldu! Baştan başlayalım.', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.rounds >= Math.ceil(this.goalRounds * .6), 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.hatchT >= 0) return true;
    const p = this.prints[this.idx], tol = ev.source === 'camera' ? 1.3 : 1;
    if (!p) return true;
    if (Math.hypot(ev.x - p.x, ev.y - p.y) < 95 * this.S * tol) {
      p.depth = 1; this.idx++; this.litT = 0; this.score += 5; this.combo++;
      audio.sfx.kick(); audio.sfx.dirt(); this.fx.shake = Math.max(this.fx.shake || 0, 6);
      this.fx.burst(p.x, p.y, { n: 14, colors: ['#6a4a28', '#8a6a3a', '#4a3218'], speed: 220, life: .6, size: 6, gravity: 700, dir: -Math.PI / 2, spread: 2.6 });
      if (this.idx >= this.prints.length) this.hatch();
      else if (this.profile === 'toddler') audio.say(`Güm! ${NUM[this.idx]}!`, true);
      else if (this.idx === Math.floor(this.prints.length / 2)) audio.say('Yarıladın! Yuva yakın!', true);
      return true;
    }
    const near = this.prints.findIndex(q => q.depth === 0 && Math.hypot(ev.x - q.x, ev.y - q.y) < 80 * this.S * tol);
    if (near > this.idx && this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say('Sırayla! Parlayan ize bas.', true); }
    return true;
  }
  hatch() {
    this.hatchT = 0; this.rounds++; this.hits++; this.score += 50;
    const n = this.nest; audio.sfx.rumble(); this.later(.9, () => { audio.sfx.pop(1); audio.sfx.cheer(); this.fx.confetti(n.x, n.y - 40, [n.col, '#ffffff', '#ffe27a'], 50); });
    this.later(1, () => audio.say(['Yavru dinozor çıktı! Rooar!', 'Merhaba küçük dinozor!', 'Ne tatlı bir yavru! Rooar!'][this.rounds % 3], true));
    if (this.rounds >= this.goalRounds) { this.ending = true; this.later(3.6, () => this.finish(true, 'DİNOZOR İZCİSİ!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.rounds / (this.goalRounds / 3)));
    this.later(3.4, () => { if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'İzler uzuyor!'); } this.babies.push({ x: n.x, y: n.y, vx: n.x > W / 2 ? 260 : -260, col: n.col, t: 0 }); this.newPath(false); });
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('soil', W, H, { uA: [.4, .3, .18], uClump: .6 }, null, 44), 0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(210,200,170)'; g.fillRect(0, 0, W, H); g.restore();
    // çamur gölcükleri ve kenarda eğrelti otları
    let sd = 8; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 10; i++) { const x = r() * W, y = 180 + r() * 520, rx = 40 + r() * 70; ellipse(g, x, y, rx, rx * .5, 'rgba(50,36,20,.35)'); ellipse(g, x - rx * .2, y - rx * .1, rx * .5, rx * .2, 'rgba(160,180,200,.18)'); }
    const fern = (x, y, s, a) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); for (let i = 0; i < 14; i++) { const yy = -i * 9, w = 34 * (1 - i / 16); g.strokeStyle = i % 2 ? '#3a7a2a' : '#4a9a34'; g.lineWidth = 5; g.lineCap = 'round'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, yy); g.quadraticCurveTo(k * w * .6, yy - 8, k * w, yy - 2); g.stroke(); } } g.strokeStyle = '#2a5a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -126); g.stroke(); g.restore(); };
    for (let i = 0; i < 26; i++) { const top = i < 13, x = (i % 13) / 12 * W + (r() - .5) * 60, y = top ? 150 + r() * 30 : H - 10 - r() * 20; softShadow(g, x, y, 50, 14, .3, 6, 6); fern(x, y, .8 + r() * .5, (r() - .5) * .8 + (top ? 0 : 0)); }
    g.globalAlpha = .3; g.drawImage(bake('leafshade', W, H, {}, null, 46), 0, 0, W, H); g.globalAlpha = 1;
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H);
    // yuva
    const n = this.nest; softShadow(g, n.x, n.y + 14, 90, 30, .45, 6, 8);
    for (let i = 0; i < 90; i++) { const a = i * 2.4, rr = 50 + (i * 13) % 34, b = a + 1.4; g.strokeStyle = ['#8a6a3a', '#a8844a', '#6a4a24'][i % 3]; g.lineWidth = 4; g.beginPath(); g.moveTo(n.x + Math.cos(a) * rr - Math.cos(b) * 16, n.y + Math.sin(a) * rr * .45 - Math.sin(b) * 6); g.lineTo(n.x + Math.cos(a) * rr + Math.cos(b) * 16, n.y + Math.sin(a) * rr * .45 + Math.sin(b) * 6); g.stroke(); }
    ellipse(g, n.x, n.y, 52, 20, '#4a3218');
    if (this.hatchT < .9) { const wob = this.hatchT >= 0 ? Math.sin(this.hatchT * 40) * .2 : Math.sin(t * 2) * .03; g.save(); g.translate(n.x, n.y - 30); g.rotate(wob); vol(g, 0, 0, 38, 48, '#f2ead8'); for (let i = 0; i < 9; i++) circle(g, -20 + (i * 17) % 40, -26 + (i * 23) % 50, 4 + i % 3, `${shade(n.col, -.1)}88`); g.restore(); if (this.idx > this.prints.length * .6 && this.hatchT < 0) glow(g, n.x, n.y - 30, 90, '#fff2a0', .3 + .2 * Math.sin(t * 5)); }
    else { const k = clamp((this.hatchT - .9) / .4, 0, 1); dino(g, n.x, n.y - 40 * k, .75 + .25 * k, t, n.col, this.hatchT - .9); vol(g, n.x - 34, n.y - 4, 24, 14, '#f2ead8', -.4); vol(g, n.x + 34, n.y - 4, 24, 14, '#f2ead8', .4); }
    for (let i = 0; i < this.prints.length; i++) { const p = this.prints[i], lit = i === this.idx && this.hatchT < 0 ? .6 + .4 * Math.sin(t * 6) : 0; if (i > this.idx + (this.profile === 'adult' ? 1 : 3) && p.depth === 0) continue; print(g, p.x, p.y, this.S * 1.1, p.rot, p.depth, lit, t); }
    for (const b of this.babies) dino(g, b.x, b.y, .7, t * 3, b.col, b.t);
    vignette(g, .3, 400);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#f4fbe8', '#d8ecc0']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#5aa83a', 5);
    g.save(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.fillStyle = rg(g, x0 + 50, y0 + 40, 4, x0 + 62, y0 + h / 2, 42, ['#e8f8c8', '#7aaa4a']); g.fill(); g.clip(); dino(g, x0 + 66, y0 + h / 2 + 10, .38, t, this.nest.col); g.restore();
    text(g, 'İZLERİ TAKİP ET', 702, y0 + 38, 29, '#2a4a12', { stroke: null, shadowBlur: 0 });
    text(g, `${this.idx} / ${this.prints.length}`, 702, y0 + 78, 30, '#4a8a2a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { dino(g, x, y + s * .1, s / 110, t, '#6ac84a'); }
}
register(Dino);
