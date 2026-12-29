// Köprü Kur — küçük araba dereyi geçmek istiyor ama köprünün tahtaları eksik! Kıyıdaki tahtalardan boşluğa uyanına bas:
// tahta yerine uçar. Bütün boşluklar dolunca araba köprüden geçer. Minik: tek boy tahta, sırayla. Çocuk: kısa ve uzun
// tahtalar, boşluğun boyuna uygun olan. Yetişkin: üç boy tahta ve fazladan şaşırtmaca tahtalar, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { car } from './traffic.js';
import * as audio from '../core/audio.js';

const BY = 330, BX0 = 250, BX1 = 1030;
const SIZE = { 1: { w: 70, n: 'kısa' }, 2: { w: 130, n: 'orta' }, 3: { w: 190, n: 'uzun' } };
const CARC = ['#e83a3a', '#2a8aff', '#ffb020', '#3ac85a', '#a85aff'];

function plank(g, x, y, w, rot, hl) {
  g.save(); g.translate(x, y); g.rotate(rot || 0);
  if (hl) glow(g, 0, 0, w * .7 + 30, '#ffe27a', .55);
  rrect(g, -w / 2, -16, w, 32, 6, lg(g, 0, -16, 0, 16, ['#e8b878', '#c88a48', '#9a6a30']));
  g.strokeStyle = 'rgba(90,50,20,.35)'; g.lineWidth = 2; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(-w / 2 + 6, -16 + i * 10.6); g.lineTo(w / 2 - 6, -16 + i * 10.6 + (i % 2 ? 1 : -1)); g.stroke(); }
  for (const d of [-1, 1]) circle(g, d * (w / 2 - 10), 0, 4, '#5a4a3a');
  g.restore();
}

export class Bridge extends Game {
  static meta = {
    id: 'bridge', title: 'Köprü Kur', tagline: 'Eksik tahtaları yerleştir, araba dereden geçsin!', category: 'Eğitim',
    color: '#c88a48', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Boşluklara bak', say: 'Köprünün tahtaları eksik! Araba geçemiyor.' },
      { text: 'Uyan tahtaya bas', say: 'Boşluğa uyan tahtaya bas, yerine uçsun. Hepsi dolunca araba geçer!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.crossed = 0; this.items = []; this.gaps = []; this.fly = []; this.go = -1;
    this.later(.4, () => this.newBridge(true));
  }
  get progress() { const tot = this.gaps.length || 1; return (this.crossed + this.gaps.filter(g => g.done).length / tot * .8) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get gap() { return this.gaps.find(g => !g.done && !g.flying); }
  endSub() { return `${this.crossed} araba karşıya geçti`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newBridge(first) {
    if (this.ending) return;
    this.go = -1; this.fly = []; this.col = CARC[this.crossed % CARC.length]; this.born = this.time; this.ask = this.time;
    const sizes = this.profile === 'toddler' ? [2] : this.profile === 'child' ? [1, 3] : [1, 2, 3], n = { toddler: 3, child: 4, adult: 5 }[this.profile];
    const list = Array.from({ length: n }, () => sizes[Math.floor(this.random() * sizes.length)]);
    // köprü boyunca boşlukları yerleştir: tahta + sabit ara parçalar
    const total = list.reduce((s, k) => s + SIZE[k].w, 0), fixed = (BX1 - BX0 - total) / (n + 1); let x = BX0 + fixed;
    this.gaps = list.map(k => { const gp = { k, x: x + SIZE[k].w / 2, w: SIZE[k].w, done: false }; x += SIZE[k].w + fixed; return gp; });
    this.fixedW = fixed;
    const pile = list.slice(); if (this.profile === 'adult') pile.push(sizes[Math.floor(this.random() * 3)], sizes[Math.floor(this.random() * 3)]);
    const spots = [[160, 520], [340, 600], [540, 640], [740, 640], [940, 600], [1120, 520], [260, 680], [1020, 680]].sort(() => this.random() - .5);
    this.items = pile.map((k, i) => ({ k, w: SIZE[k].w, x: spots[i % spots.length][0], y: spots[i % spots.length][1], rot: (this.random() - .5) * .4 }));
    this.sortItems();
    audio.say(first ? 'Köprünün tahtaları eksik! Boşluğa uyan tahtaya bas.' : ['Yeni bir araba geldi! Köprüyü onaralım.', 'Bu köprüde de boşluklar var!'][this.crossed % 2], true);
  }
  sortItems() { const gp = this.gap; this.items.sort((a, b) => (gp && b.k === gp.k) - (gp && a.k === gp.k)); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.fly) { f.t = Math.min(1, f.t + dt * 2.6); if (f.t >= 1 && !f.gp.done) { f.gp.done = true; f.gp.flying = false; audio.sfx.hit(); this.fx.burst(f.gp.x, BY, { n: 10, colors: ['#e8b878', '#ffffff'], speed: 140, life: .5, size: 4 }); } }
    if (this.gap && this.go < 0 && !this.ending && this.time - this.ask > 9) { this.ask = this.time; audio.say(this.profile === 'toddler' ? 'Bir tahtaya bas!' : `Şimdi ${SIZE[this.gap.k].n} bir tahta lazım!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.crossed >= 3, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.go >= 0 || !this.gap || this.time - this.born < .5) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, it = this.items.slice().sort((a, b) => Math.hypot(ev.x - a.x, ev.y - a.y) - Math.hypot(ev.x - b.x, ev.y - b.y))[0];
    if (!it || Math.abs(ev.x - it.x) > (it.w / 2 + 40) * tol || Math.abs(ev.y - it.y) > 60 * tol) return true;
    const gp = this.gap;
    if (it.k !== gp.k) {
      it.shake = this.time; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(it.k < gp.k ? 'Bu tahta kısa kaldı! Daha uzununu bul.' : 'Bu tahta çok uzun! Daha kısasını bul.', true); }
      return true;
    }
    this.items.splice(this.items.indexOf(it), 1); gp.flying = true; this.fly.push({ gp, x: it.x, y: it.y, rot: it.rot, t: 0 });
    this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.whoosh();
    if (!this.gap) { this.later(.6, () => this.cross()); return true; }
    if (this.time - this.talkT > 1.5 && this.profile !== 'toddler') { this.talkT = this.time; audio.say(`Tamam! Sıradaki boşluk ${SIZE[this.gap.k].n}.`, true); }
    this.sortItems(); return true;
  }
  cross() {
    this.go = this.time; audio.sfx.good(); audio.say('Köprü hazır! Araba geçiyor, bip bip!', true);
    this.later(2.8, () => {
      this.crossed++; this.score += 30; audio.sfx.win(); this.fx.confetti(1150, 260, [this.col, '#ffffff', '#ffe27a'], 40); audio.say(['Karşıya geçti! Teşekkürler!', 'Yaşasın, köprü çok sağlam!'][this.crossed % 2], true);
      if (this.crossed >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); audio.say('Bütün köprüleri kurdun! Usta bir mühendissin!', true); }); this.later(4.8, () => this.finish(true, 'KÖPRÜ USTASI!')); return; }
      const st = Math.min(3, 1 + Math.floor(this.crossed / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, 'Yeni köprü!')); }
      this.later(2.2, () => this.newBridge(false));
    });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 260, ['#7ac8ff', '#d8f0ff']); g.fillRect(0, 0, W, 260);
    for (const [x, y, s] of [[200, 90, 1], [760, 60, .8], [1100, 110, .9]]) { g.fillStyle = 'rgba(255,255,255,.9)'; for (const [dx, dy, r] of [[-40, 0, 30], [0, -16, 40], [44, 0, 30]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); g.fill(); } }
    g.fillStyle = '#7ab85a'; g.beginPath(); g.moveTo(0, 230); for (let x = 0; x <= W; x += 80) g.lineTo(x, 210 + Math.sin(x * .01) * 20); g.lineTo(W, 260); g.lineTo(0, 260); g.fill();
    // dere vadisi
    g.fillStyle = lg(g, 0, 260, 0, H, ['#8ac85a', '#6aa84a']); g.fillRect(0, 260, W, H - 260);
    g.fillStyle = lg(g, 0, 360, 0, 470, ['#2a7ac8', '#4aa8e8', '#2a6ab8']); g.beginPath(); g.moveTo(BX0 - 30, 470); g.bezierCurveTo(BX0 + 60, 380, BX1 - 60, 380, BX1 + 30, 470); g.lineTo(BX1 + 30, 470); g.bezierCurveTo(BX1 - 60, 500, BX0 + 60, 500, BX0 - 30, 470); g.fill();
    g.fillStyle = lg(g, 0, 340, 0, 480, ['#2a8ad8', '#1a5aa8']); g.fillRect(BX0, 350, BX1 - BX0, 120);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; for (let i = 0; i < 14; i++) { const x = BX0 + 30 + (i * 67) % (BX1 - BX0 - 60), y = 375 + (i * 29) % 80; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 15, y - 5, x + 30, y); g.stroke(); }
    // kıyılar ve yol
    for (const [x0, x1] of [[0, BX0], [BX1, W]]) { g.fillStyle = lg(g, 0, 300, 0, 480, ['#a8885a', '#7a5a3a']); g.fillRect(x0, 300, x1 - x0, 180); rrect(g, x0, 300, x1 - x0, 46, 0, '#5a5a6a'); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.setLineDash([24, 18]); g.beginPath(); g.moveTo(x0, 323); g.lineTo(x1, 323); g.stroke(); g.setLineDash([]); }
    // köprü direkleri ve korkuluk ipleri
    for (const x of [BX0, BX1]) { rrect(g, x - 12, 230, 24, 120, 6, lg(g, x - 12, 0, x + 12, 0, ['#8a5a2a', '#c88a48', '#7a4a1a'])); }
    g.strokeStyle = '#8a6a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(BX0, 240); g.quadraticCurveTo(640, 320, BX1, 240); g.stroke();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // sabit köprü parçaları + boşluklar
    let x = BX0; for (const gp of this.gaps) { plank(g, x + this.fixedW / 2, BY, this.fixedW, 0); x = gp.x + gp.w / 2; }
    if (this.gaps.length) plank(g, x + this.fixedW / 2, BY, this.fixedW, 0);
    const cur = this.gap;
    for (const gp of this.gaps) {
      if (gp.done) { plank(g, gp.x, BY, gp.w, 0); continue; }
      if (gp.flying) continue;
      g.save(); g.setLineDash([10, 8]); g.lineWidth = 4; g.strokeStyle = gp === cur ? `rgba(255,240,120,${.7 + .3 * Math.sin(t * 6)})` : 'rgba(255,255,255,.5)'; g.strokeRect(gp.x - gp.w / 2, BY - 16, gp.w, 32); g.restore();
      if (gp === cur && this.profile !== 'toddler') text(g, SIZE[gp.k].n.toLocaleUpperCase('tr-TR'), gp.x, BY - 36, 16, '#ffffff', { stroke: 'rgba(0,0,0,.5)', shadowBlur: 0 });
    }
    for (const f of this.fly) if (f.t < 1) { const e = f.t * f.t * (3 - 2 * f.t); plank(g, f.x + (f.gp.x - f.x) * e, f.y + (BY - f.y) * e - Math.sin(f.t * Math.PI) * 120, f.gp.w, f.rot * (1 - e)); }
    // araba
    let cx = 120; if (this.go >= 0) cx = 120 + clamp((this.time - this.go) / 2.6, 0, 1) * 1060; const by = this.go >= 0 && cx > BX0 && cx < BX1 ? Math.sin(t * 30) * 1.5 : 0;
    if (this.gaps.length) { g.save(); g.translate(cx, 312 + by); g.scale(.8, .8); car(g, 0, 0, 1, this.col, t, 0); g.restore(); }
    for (const it of this.items) {
      const sh = it.shake && this.time - it.shake < .4 ? Math.sin(t * 60) * 6 : 0, hl = cur && it.k === cur.k && (this.profile === 'toddler' ? this.time - this.ask > 4 : this.time - this.ask > 7 && this.profile === 'child');
      softShadow(g, it.x, it.y + 20, it.w * .55, 8, .3, 0, 0); plank(g, it.x + sh, it.y, it.w, it.rot, hl);
    }
    if (this.status === 'running' || this.status === 'countdown') { const left = this.gaps.filter(g => !g.done).length; rrect(g, 440, 20, 400, 52, 26, 'rgba(255,255,255,.94)', '#c88a48', 4); text(g, this.go >= 0 ? `GEÇİYOR! ${this.crossed} / ${this.goal}` : `BOŞLUK: ${left}  ·  KÖPRÜ ${this.crossed + 1}/${this.goal}`, 640, 46, 21, '#5a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .4, y, s * .8, s * .2, 6, '#2a8ad8'); plank(g, x - s * .22, y - s * .02, s * .26, 0); plank(g, x + s * .22, y - s * .02, s * .26, 0); plank(g, x, y + s * .22, s * .26, .2, true); }
}
register(Bridge);
