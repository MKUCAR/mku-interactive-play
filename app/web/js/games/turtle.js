// Kaplumbağa Yarışı — kaplumbağa tavşanla yarışıyor! Ekranda beliren marula (yeşil yaprağa) bas: kaplumbağa yaprağı yer
// ve ileri atılır. Yapraklar farklı yerlerde çıkar, hızlı ol! Tavşan da koşuyor; bitiş bayrağına önce varan kazanır.
// Minik: tavşan sık sık uyuklar, yapraklar büyük. Çocuk: tavşan arada uyur. Yetişkin: tavşan hızlı, bazen çürük (kahverengi)
// yaprak çıkar, ona basılmaz.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import { drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const X0 = 120, X1 = 1130, TY = 640, RY = 520;

function turtle(g, x, y, s, t, run) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const st = run ? Math.sin(t * 22) : Math.sin(t * 3) * .2;
  for (const [dx, ph] of [[-30, 0], [30, Math.PI]]) { g.save(); g.translate(dx, 18); g.rotate(st * .4 * (ph ? -1 : 1)); ellipse(g, 0, 8, 13, 10, '#6ab84a'); g.restore(); }
  g.fillStyle = '#6ab84a'; g.beginPath(); g.ellipse(-56, 10, 12, 5, -.3, 0, TAU); g.fill();
  circle(g, 62, -4 + (run ? Math.sin(t * 22) * 2 : 0), 20, rg(g, 56, -10, 2, 62, -4, 22, ['#a8e888', '#6ab84a', '#4a8a3a']));
  circle(g, 70, -10, 4.5, '#ffffff'); circle(g, 71, -10, 2.6, '#1a1a1a'); g.strokeStyle = '#2a5a2a'; g.lineWidth = 2; g.beginPath(); g.arc(68, 2, 7, .2, Math.PI * .7); g.stroke();
  g.fillStyle = rg(g, -14, -34, 4, 0, -6, 64, ['#c8a050', '#8a6a2a', '#5a4418']); g.beginPath(); g.ellipse(0, 0, 56, 36, 0, Math.PI, TAU); g.quadraticCurveTo(56, 18, 0, 18); g.quadraticCurveTo(-56, 18, -56, 0); g.fill();
  g.strokeStyle = 'rgba(60,40,10,.6)'; g.lineWidth = 3; for (const [a, b] of [[-28, -18], [0, -26], [28, -18]]) { g.beginPath(); g.ellipse(a, b + 8, 15, 11, 0, 0, TAU); g.stroke(); }
  rrect(g, -50, 10, 100, 10, 5, '#e8d088');
  g.restore();
}
function leaf(g, x, y, s, bad, t) {
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 2 + x) * .15); g.scale(s, s);
  if (!bad) glow(g, 0, 0, 70, '#c8ff8a', .4);
  g.fillStyle = bad ? lg(g, -40, -40, 40, 40, ['#a8885a', '#6a4a2a']) : lg(g, -40, -40, 40, 40, ['#a8f07a', '#3aa83a']);
  g.beginPath(); g.moveTo(0, 46); g.quadraticCurveTo(-48, 0, 0, -50); g.quadraticCurveTo(48, 0, 0, 46); g.fill();
  g.strokeStyle = bad ? '#4a3a1a' : '#2a7a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 50); g.lineTo(0, -40); for (const yy of [-18, 4, 24]) { g.moveTo(0, yy); g.lineTo(-18, yy - 14); g.moveTo(0, yy); g.lineTo(18, yy - 14); } g.stroke();
  if (bad) for (const [dx, dy] of [[-10, -10], [12, 8], [-6, 20]]) circle(g, dx, dy, 5, '#3a2a10');
  g.restore();
}

export class Turtle extends Game {
  static meta = {
    id: 'turtle', title: 'Kaplumbağa Yarışı', tagline: 'Yapraklara bas, kaplumbağa tavşanı geçsin!', category: 'Hareket',
    color: '#6ab84a', music: 'happy', bpm: 118,
    tutorial: [
      { text: 'Yaprağa bas', say: 'Kaplumbağa tavşanla yarışıyor! Yeşil yaprağa bas, kaplumbağa yesin ve koşsun.' },
      { text: 'Hızlı ol', say: 'Yapraklar başka yerlerde çıkar. Hızlı ol, bitişe önce sen var!' },
    ],
  };
  setup() {
    this.goal = { toddler: 3, child: 3, adult: 4 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.wins = 0; this.races = 0; this.items = []; this.over = -1; this.tx = this.rx = this.ttx = X0; this.nap = 0; this.started = 1e9;
    this.later(.4, () => this.race(true));
  }
  get progress() { return (this.wins + (this.tx - X0) / (X1 - X0) * .9) / this.goal || 0; }
  endSub() { return `${this.wins} yarış kazanıldı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  race(first) {
    if (this.ending) return;
    this.tx = X0; this.rx = X0; this.ttx = X0; this.over = -1; this.items = []; this.nap = 0; this.started = this.time + 1.2; this.races++;
    const lvl = this.stage || 1; this.rspeed = { toddler: 34, child: 52, adult: 70 }[this.profile] * (1 + (lvl - 1) * .12); this.step_ = { toddler: 120, child: 95, adult: 80 }[this.profile];
    audio.say(first ? 'Yarış başlıyor! Yeşil yaprağa bas!' : `${this.races}. yarış! Hazır ol... Başla!`, true); this.later(1.2, () => { audio.sfx.whoosh(); this.spawn(); });
  }
  spawn() {
    if (this.over >= 0) return;
    let x, y, tr = 0; do { x = 160 + this.random() * 960; y = 150 + this.random() * 260; tr++; } while (tr < 30 && this.items.some(i => Math.hypot(i.x - x, i.y - y) < 200));
    const bad = this.profile === 'adult' && this.items.every(i => !i.bad) && this.random() < .3;
    this.items.push({ x, y, bad, born: this.time, s: this.profile === 'toddler' ? 1.3 : 1 });
    if (bad) this.spawn(); else this.items.sort((a, b) => a.bad - b.bad);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.tx += (this.ttx - this.tx) * Math.min(1, dt * 6);
    if (this.over < 0 && this.time > this.started) {
      if (this.nap > 0) this.nap -= dt; else { this.rx += this.rspeed * dt; const napP = { toddler: .35, child: .18, adult: .05 }[this.profile]; if (this.random() < napP * dt) { this.nap = 2 + this.random() * 2; if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say('Tavşan uyukluyor! Çabuk ol!', true); } } }
      for (const i of this.items) if (i.bad && this.time - i.born > 4) i.gone = true; this.items = this.items.filter(i => !i.gone); if (!this.items.some(i => !i.bad)) this.spawn();
      if (this.rx >= X1) this.end(false);
    }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.over >= 0 || this.time < this.started) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, it = this.items.find(i => Math.hypot(ev.x - i.x, ev.y - i.y) < 70 * i.s * tol);
    if (!it) return true;
    this.items.splice(this.items.indexOf(it), 1);
    if (it.bad) { this.combo = 0; this.misses++; audio.sfx.bonk(); this.ttx = Math.max(X0, this.ttx - 40); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Iyy, çürük yaprak! Yeşil olanı seç.', true); } this.spawn(); return true; }
    this.hits++; this.combo++; this.score += 6 + Math.min(8, this.combo); audio.sfx.pop(1 + Math.min(.6, this.combo * .05)); this.fx.burst(it.x, it.y, { n: 12, colors: ['#a8f07a', '#3aa83a', '#ffffff'], speed: 160, life: .5, size: 5 });
    this.ttx = Math.min(X1, this.ttx + this.step_); this.chomp = this.time;
    if (this.ttx >= X1) { this.later(.3, () => this.end(true)); return true; }
    if (this.combo % 5 === 0 && this.time - this.talkT > 3) { this.talkT = this.time; audio.say(['Koş kaplumbağa koş!', 'Çok hızlısın!', 'Tavşanı geçiyorsun!'][this.combo % 3], true); }
    this.spawn(); return true;
  }
  end(win) {
    if (this.over >= 0) return; this.over = this.time; this.items = []; this.lastWin = win;
    if (win) { this.wins++; this.score += 40; audio.sfx.win(); this.fx.confetti(X1, 500, ['#6ab84a', '#ffd02a', '#ffffff'], 60); audio.say(['Kaplumbağa kazandı! Yavaş ama azimli!', 'Birinci geldin! Bravo!', 'Tavşan şaşırdı, sen kazandın!'][this.wins % 3], true); }
    else { audio.sfx.soft(); audio.say('Tavşan önce vardı. Bir daha deneyelim!', true); }
    if (this.wins >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün yarışları kazandın! Şampiyon kaplumbağa!', true); }); this.later(5, () => this.finish(true, 'ŞAMPİYON!')); return; }
    if (this.races >= this.goal + 3) { this.ending = true; this.later(2.4, () => this.finish(this.wins > 0, 'YARIŞ BİTTİ')); return; }
    if (win) { const st = Math.min(3, 1 + this.wins); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Tavşan hızlanıyor!')); } }
    this.later(3.4, () => this.race(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 440, ['#8ad4ff', '#e0f6ff']); g.fillRect(0, 0, W, 440);
    g.fillStyle = '#9ad87a'; g.beginPath(); g.moveTo(0, 440); for (let x = 0; x <= W; x += 60) g.lineTo(x, 400 + Math.sin(x * .008 + 1) * 30); g.lineTo(W, 460); g.lineTo(0, 460); g.fill();
    for (const [x, s] of [[80, 1], [300, .8], [960, .9], [1200, 1.1]]) { g.fillStyle = '#6a4a2a'; g.fillRect(x - 8 * s, 360, 16 * s, 70); circle(g, x, 340, 46 * s, '#5aa84a'); circle(g, x - 24 * s, 360, 30 * s, '#4a984a'); circle(g, x + 26 * s, 356, 32 * s, '#6ab85a'); }
    g.fillStyle = lg(g, 0, 440, 0, H, ['#7ac85a', '#5aa84a']); g.fillRect(0, 440, W, H - 440);
    for (const y of [RY + 30, TY + 30]) { g.fillStyle = 'rgba(200,170,110,.55)'; g.fillRect(0, y - 22, W, 34); }
    // başlangıç ve bitiş
    g.fillStyle = '#ffffff'; g.fillRect(X0 - 4, 470, 8, 220);
    for (let i = 0; i < 11; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#1a1a1a' : '#ffffff'; g.fillRect(X1 + 30 + j * 14, 470 + i * 20, 14, 20); }
    g.fillStyle = '#6a4a2a'; g.fillRect(X1 + 56, 400, 6, 110); g.fillStyle = '#e83a3a'; g.beginPath(); g.moveTo(X1 + 62, 400); g.lineTo(X1 + 110, 418); g.lineTo(X1 + 62, 436); g.fill();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // tavşan
    const rRun = this.over < 0 && this.nap <= 0 && this.time > this.started;
    drawAnimal(g, { id: 'rabbit', moving: rRun, dir: 1 }, this.rx, RY, 1.5, t, this.over >= 0 && !this.lastWin ? (this.time - this.over) % 1 : 0);
    if (this.nap > 0) for (let i = 0; i < 3; i++) text(g, 'z', this.rx + 30 + i * 14, RY - 90 - i * 16 - ((t * 20) % 16), 20 + i * 4, '#4a6aaa', { stroke: '#ffffff', shadowBlur: 0 });
    softShadow(g, this.tx, TY + 26, 70, 10, .35, 0, 0);
    turtle(g, this.tx, TY, 1, t, Math.abs(this.ttx - this.tx) > 4);
    if (this.chomp && this.time - this.chomp < .3) circle(g, this.tx + 82, TY - 6, 6, '#7ad85a');
    for (const i of this.items) { const s = i.s * clamp((this.time - i.born) / .25, 0, 1); leaf(g, i.x, i.y + Math.sin(t * 3 + i.x) * 6, s, i.bad, t); if (this.profile === 'toddler' && !i.bad && this.time - i.born > 4) circle(g, i.x, i.y, 80 + 6 * Math.sin(t * 6), null, 'rgba(255,255,255,.7)', 4); }
    // ilerleme çubuğu
    rrect(g, 300, 86, 680, 22, 11, 'rgba(255,255,255,.7)'); circle(g, 300 + 680 * clamp((this.rx - X0) / (X1 - X0), 0, 1), 97, 13, '#ffffff', '#8a8a9a', 3); circle(g, 300 + 680 * clamp((this.tx - X0) / (X1 - X0), 0, 1), 97, 13, '#6ab84a', '#2a6a2a', 3);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 52, 26, 'rgba(255,255,255,.94)', '#6ab84a', 4); text(g, this.over >= 0 ? (this.lastWin ? 'KAZANDIN!' : 'TAVŞAN KAZANDI') : `YARIŞ ${this.races}  ·  GALİBİYET ${this.wins}/${this.goal}`, 640, 46, 21, '#1a4a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { turtle(g, x, y + s * .12, s / 220, t, false); leaf(g, x + s * .26, y - s * .2, s / 300, false, t); }
}
register(Turtle);
