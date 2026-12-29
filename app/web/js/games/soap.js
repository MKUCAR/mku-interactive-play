// Sabun Köpükleri (deneyim) — gökkuşağı renkli dev sabun köpükleri zeminde süzülür. Basılan yerde yeni köpük doğar;
// yürüyen ayak köpüğe değince köpük "pıt" diye patlar ve küçük köpüklere bölünür. En küçükler patlayınca parıltı saçar.
// Arada içinde oyuncak (ördek, yıldız, kalp) olan sihirli köpük gelir; onu patlatınca oyuncak rafa uçar. Kazanma/kaybetme
// yok; raf dolunca (Minik 4, Çocuk 6, Yetişkin 8 oyuncak) biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star, heart } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const TOYS = ['duck', 'star', 'heart', 'ball'];

function toy(g, k, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (k === 'duck') { ellipse(g, 0, 6, 22, 15, '#ffd23a'); circle(g, 12, -10, 11, '#ffd23a'); g.fillStyle = '#ff8a1a'; g.beginPath(); g.moveTo(21, -10); g.lineTo(32, -7); g.lineTo(21, -4); g.fill(); circle(g, 15, -13, 2.5, '#1a1a1a'); ellipse(g, -4, 4, 10, 6, '#f8c020', -.3); }
  else if (k === 'star') star(g, 0, 0, 24, rg(g, -5, -6, 1, 0, 0, 24, ['#ffffff', '#ffe27a', '#e8a010']));
  else if (k === 'heart') heart(g, 0, 0, 1.4, '#ff4a7a');
  else { circle(g, 0, 0, 20, rg(g, -6, -6, 1, 0, 0, 20, ['#ffffff', '#3a9aff', '#1a5ad8'])); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 20, -.6, .6); g.stroke(); }
  g.restore();
}
function bubble(g, b, t) {
  const r = b.r * (1 + Math.sin(t * 3 + b.ph) * .03), rx = r * (1 + Math.sin(t * 2.3 + b.ph) * .04), ry = r * (1 - Math.sin(t * 2.3 + b.ph) * .04);
  g.save(); g.translate(b.x, b.y);
  ellipse(g, r * .2, r * 1.15, r * .7, r * .12, 'rgba(0,30,60,.12)');
  g.fillStyle = rg(g, 0, 0, r * .6, 0, 0, r, ['rgba(255,255,255,.04)', 'rgba(220,240,255,.18)', 'rgba(255,255,255,.6)']); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
  const h = (t * 40 + b.ph * 60) % 360; g.lineWidth = Math.max(3, r * .07);
  for (let i = 0; i < 3; i++) { g.strokeStyle = `hsla(${(h + i * 110) % 360},95%,72%,.85)`; g.beginPath(); g.ellipse(0, 0, rx - i * 2, ry - i * 2, 0, i * 2 + t * .5, i * 2 + t * .5 + 2.4); g.stroke(); }
  ellipse(g, -r * .38, -r * .42, r * .22, r * .1, 'rgba(255,255,255,.85)', -.7); circle(g, r * .42, r * .38, r * .05, 'rgba(255,255,255,.6)');
  g.restore();
  if (b.toy) { toy(g, b.toy, b.x, b.y, r / 50); }
}

export class Soap extends Game {
  static meta = {
    id: 'soap', title: 'Sabun Köpükleri', tagline: 'Köpükleri patlat, küçüklere bölünsün! İçinde oyuncak olanı bul.', category: 'Deneyim',
    color: '#7ad8ff', music: 'calm', bpm: 84,
    tutorial: [
      { text: 'Köpükleri patlat', say: 'Sabun köpükleri geldi! Bas ya da üstlerinden yürü, pıt pıt patlasınlar.' },
      { text: 'Oyuncak bul', say: 'Bazı köpüklerin içinde oyuncak var. Onları patlat, oyuncaklar rafa uçsun!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 6, adult: 8 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.got = []; this.list = []; this.sparks = []; this.flyT = [];
    for (let i = 0; i < 9; i++) this.add(100 + this.random() * 1080, 120 + this.random() * 520, 50 + this.random() * 40);
    this.later(2.5, () => this.addToy());
  }
  get progress() { return this.got.length / this.goal; }
  get balloons() { const t = this.list.filter(b => b.toy); return t.length ? t.concat(this.list.filter(b => !b.toy)) : this.list.slice(); }
  endSub() { return `${this.got.length} oyuncak kurtarıldı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  add(x, y, r, toy) { if (this.list.length > 34) return; const a = this.random() * TAU; this.list.push({ x, y, r, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 10, ph: this.random() * 6, toy, born: this.time }); }
  addToy() { if (this.ending) return; const k = TOYS[(this.got.length + Math.floor(this.random() * 2)) % TOYS.length]; this.add(200 + this.random() * 880, 200 + this.random() * 360, 85, k); }
  pop(b, quiet) {
    const i = this.list.indexOf(b); if (i < 0) return; this.list.splice(i, 1); this.hits++; this.score += 2;
    audio.sfx.pop(clamp(1.8 - b.r / 70, .6, 2)); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; this.sparks.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, t: 0 }); }
    if (b.toy) { this.got.push(b.toy); this.score += 20; this.flyT.push({ k: b.toy, x: b.x, y: b.y, t: 0, slot: this.got.length - 1 }); audio.sfx.good(); this.fx.confetti(b.x, b.y, ['#ffffff', '#7ad8ff', '#ff9ad8', '#ffe27a'], 40);
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say({ duck: 'Bir ördek çıktı! Vak vak!', star: 'Parlak bir yıldız!', heart: 'Bir kalp! Ne tatlı!', ball: 'Bir top çıktı!' }[b.toy], true); }
      if (this.got.length >= this.goal) { this.ending = true; this.later(1.4, () => { audio.sfx.cheer(); audio.say('Bütün oyuncakları kurtardın! Raf doldu!', true); }); this.later(4.6, () => this.finish(true, 'KÖPÜK USTASI!')); }
      else this.later(2.5, () => this.addToy());
      return;
    }
    if (b.r > 42) for (let k = 0; k < 2; k++) this.add(b.x + (k ? 1 : -1) * b.r * .4, b.y, b.r * .58);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const b of this.list) { b.vx += Math.sin(this.time * .7 + b.ph) * 8 * dt; b.vy += Math.cos(this.time * .5 + b.ph) * 8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < b.r || b.x > W - b.r) b.vx = -b.vx; if (b.y < b.r + 60 || b.y > H - b.r - 90) b.vy = -b.vy; b.x = clamp(b.x, b.r, W - b.r); b.y = clamp(b.y, b.r + 60, H - b.r - 90); }
    for (const f of this.feet() || []) for (const b of this.list.slice()) if (this.time - b.born > .8 && Math.hypot(f.x - b.x, f.y - b.y) < b.r * .9) this.pop(b);
    for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .94; s.vy *= .94; } this.sparks = this.sparks.filter(s => s.t < .6);
    for (const f of this.flyT) f.t = Math.min(1, f.t + dt * 1.5);
    if (this.list.filter(b => !b.toy).length < 6 && this.random() < dt * 1.2) this.add(this.random() < .5 ? 80 : W - 80, 200 + this.random() * 300, 50 + this.random() * 40);
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    const tol = ev.source === 'camera' ? 1.25 : 1;
    if (ev.kind === 'move') { for (const b of this.list.slice()) if (this.time - b.born > .8 && Math.hypot(ev.x - b.x, ev.y - b.y) < b.r * .8) this.pop(b); return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    const hit = this.list.filter(b => Math.hypot(ev.x - b.x, ev.y - b.y) < b.r * tol).sort((a, b) => (!!b.toy - !!a.toy) || a.r - b.r)[0];
    if (hit) this.pop(hit); else { this.add(ev.x, ev.y, 55 + this.random() * 25); this.list.at(-1).born = this.time; audio.sfx.soft(); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#3a7ac8', '#5aa8e0', '#8ad0f0']); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.08)' : 'rgba(0,40,100,.06)'; g.fillRect(i * W / 9, 0, W / 9, H - 90); }
    g.fillStyle = lg(g, 0, H - 100, 0, H, ['#c8905a', '#a8703a']); g.fillRect(0, H - 92, W, 92); rrect(g, 0, H - 98, W, 14, 4, '#e8b880');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (let i = 0; i < this.goal; i++) { const x = 640 - (this.goal - 1) * 60 + i * 120; circle(g, x, H - 46, 28, 'rgba(255,255,255,.25)', 'rgba(255,255,255,.6)', 2); }
    for (const f of this.flyT) { const x0 = 640 - (this.goal - 1) * 60 + f.slot * 120, e = f.t * f.t * (3 - 2 * f.t); toy(g, f.k, f.x + (x0 - f.x) * e, f.y + (H - 46 - f.y) * e - Math.sin(f.t * Math.PI) * 80, .8 + .2 * (1 - e)); }
    for (const b of this.list.slice().sort((a, b) => b.r - a.r)) { if (b.toy) glow(g, b.x, b.y, b.r * 1.5, '#ffffff', .35 + .2 * Math.sin(t * 5)); bubble(g, b, t); }
    for (const s of this.sparks) circle(g, s.x, s.y, 3 * (1 - s.t / .6), `rgba(255,255,255,${1 - s.t / .6})`);
  }
  drawIcon(g, x, y, s, t) { bubble(g, { x: x - s * .1, y: y - s * .05, r: s * .3, ph: 0 }, t); bubble(g, { x: x + s * .25, y: y + s * .2, r: s * .14, ph: 2 }, t); toy(g, 'duck', x - s * .1, y - s * .05, s / 220); }
}
register(Soap);
