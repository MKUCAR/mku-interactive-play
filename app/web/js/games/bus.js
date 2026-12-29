// Otobüs Durağı — sevimli otobüs durağa yanaşır. Durak tabelasında bir sayı yazar: o kadar hayvan yolcuyu tek tek
// otobüse bindir (her binişte sesli sayılır). Sayı tamamlanınca kapı kapanır, otobüs korna çalıp yola çıkar.
// Minik: 1–3 yolcu, tabelada noktalar da var. Çocuk: 2–6 yolcu. Yetişkin: toplama ve çıkarma — "Otobüste 7 yolcu
// olsun" (içeride zaten birkaç yolcu var) ya da "3 yolcu insin" (pencerelerdeki yolculara basılır).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { drawAnimal, ANIMALS } from './animals.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUMW = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'];
const cap = s => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);
const BUSY = 360, WIN0 = -250, WINS = 8, WINW = 66;

export class Bus extends Game {
  static meta = {
    id: 'bus', title: 'Otobüs Durağı', tagline: 'Tabeladaki sayı kadar yolcuyu otobüse bindir!', category: 'Eğitim',
    color: '#ffc21a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Tabelaya bak', say: 'Durak tabelasında bir sayı var. O kadar yolcu binecek.' },
      { text: 'Yolcuya bas', say: 'Bekleyen yolculara tek tek bas, otobüse binsinler. Sayı tamamlanınca otobüs yola çıkar!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 6, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.wait = []; this.on = []; this.busX = -500; this.busTo = -500; this.phase = 'wait'; this.honkT = -9; this.fly = [];
    this.later(.3, () => this.newRound(true));
  }
  get progress() { return (this.done + (this.need ? this.cnt / this.need * .8 : 0)) / this.goal; }
  get items() { if (this.phase !== 'play') return []; return this.mode === 'leave' ? this.on.map((a, i) => this.winPos(i)) : this.wait.filter(w => !w.gone); }
  endSub() { return `${this.done} sefer tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  winPos(i) { return { x: this.busX + WIN0 + i * WINW + 30, y: BUSY - 50, i }; }
  pick() { return ANIMALS[Math.floor(this.random() * ANIMALS.length)].id; }
  newRound(first) {
    if (this.ending) return;
    const P = this.profile, ad = P === 'adult';
    this.mode = ad && this.done % 2 === 1 ? 'leave' : 'board';
    if (this.mode === 'leave') { const m0 = 5 + Math.floor(this.random() * 3); this.on = Array.from({ length: m0 }, () => this.pick()); this.need = 1 + Math.floor(this.random() * (m0 - 2)); this.wait = []; }
    else { const m0 = ad ? 1 + Math.floor(this.random() * 3) : 0; this.on = Array.from({ length: m0 }, () => this.pick()); const n = P === 'toddler' ? 1 + Math.floor(this.random() * 3) : ad ? 2 + Math.floor(this.random() * 4) : 2 + Math.floor(this.random() * 5); this.need = n; this.target = m0 + n;
      const cnt = Math.min(8, n + 2); this.wait = Array.from({ length: cnt }, (_, i) => ({ id: this.pick(), x: 1180 - (cnt - 1 - i) * 0 - i * 120 + (i % 2) * 10, y: 610 + (i % 2) * 30, bob: this.random() * TAU })).map((w, i) => ({ ...w, x: 260 + i * (880 / Math.max(1, cnt - 1)) })); }
    this.cnt = 0; this.phase = 'arrive'; this.busX = -500; this.busTo = 640; audio.sfx.rumble ? audio.sfx.rumble(1.2) : audio.sfx.whoosh();
    this.later(1.6, () => { this.phase = 'play'; this.ask = this.time; this.door = 1; audio.sfx.whoosh();
      const txt = this.mode === 'leave' ? `Otobüste ${NUMW[this.on.length]} yolcu var. ${cap(NUMW[this.need])} yolcu insin! Pencerelerdeki yolculara bas.` : this.on.length ? `Otobüste ${NUMW[this.on.length]} yolcu var. Toplam ${NUMW[this.target]} yolcu olsun! Kaç kişi binmeli?` : `${cap(NUMW[this.need])} yolcu binsin!`;
      audio.say(first ? `Otobüs geldi! ${txt}` : txt, true); });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.busX += (this.busTo - this.busX) * Math.min(1, dt * (this.phase === 'leave' ? 1.2 : 2.4));
    for (const f of this.fly) f.t = Math.min(1, f.t + dt * 2.4); this.fly = this.fly.filter(f => f.t < 1);
    if (this.phase === 'play' && !this.ending && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; audio.say(this.mode === 'leave' ? `${cap(NUMW[this.need - this.cnt])} yolcu daha insin.` : `${cap(NUMW[this.need - this.cnt])} yolcu daha binsin.`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.phase !== 'play') return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    if (this.mode === 'leave') {
      const w = this.on.map((a, i) => this.winPos(i)).filter(p => Math.abs(ev.x - p.x) < 36 * tol && Math.abs(ev.y - p.y) < 70 * tol)[0]; if (!w) return true;
      const id = this.on.splice(w.i, 1)[0]; this.fly.push({ id, x0: w.x, y0: w.y, x1: w.x + 40, y1: 640, t: 0, out: true }); this.count();
    } else {
      const w = this.wait.filter(w => !w.gone && Math.hypot(ev.x - w.x, ev.y - w.y + 30) < 75 * tol).sort((a, b) => Math.abs(ev.x - a.x) - Math.abs(ev.x - b.x))[0]; if (!w) return true;
      w.gone = true; const ix = this.on.length + this.fly.filter(f => !f.out).length; this.fly.push({ id: w.id, x0: w.x, y0: w.y, x1: this.winPos(ix).x, y1: BUSY - 40, t: 0 }); this.later(.42, () => this.on.push(w.id)); this.count();
    }
    return true;
  }
  count() {
    this.cnt++; this.hits++; this.score += 5; audio.sfx.pop(1 + this.cnt * .06); this.ask = this.time; audio.say(`${cap(NUMW[this.cnt])}!`, true);
    if (this.cnt >= this.need) { this.phase = 'go'; this.later(.9, () => this.depart()); }
  }
  depart() {
    this.door = 0; this.honkT = this.time; audio.sfx.hit(); this.done++; this.score += 20;
    this.later(.4, () => { audio.sfx.good(); audio.say(this.mode === 'leave' ? `Aferin! Otobüste ${NUMW[this.on.length]} yolcu kaldı. Güle güle!` : `Aferin! Otobüste ${NUMW[this.on.length]} yolcu var. Hadi yola!`, true); });
    this.later(1.8, () => { this.phase = 'leave'; this.busTo = 1900; this.wait = this.wait.filter(w => !w.gone); });
    if (this.done >= this.goal) { this.ending = true; this.later(3.4, () => { audio.sfx.cheer(); this.fx.confetti(640, 300, ['#ffc21a', '#ffffff', '#3a9aff'], 80); audio.say('Bütün seferleri tamamladın! Harika şoför!', true); }); this.later(6, () => this.finish(true, 'SÜPER ŞOFÖR!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(3, () => this.showBanner(`ETAP ${st}`, 'Yeni durak!')); }
    this.later(3.8, () => this.newRound(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 300, ['#7ac8ff', '#d8f0ff']); g.fillRect(0, 0, W, 300);
    const bl = [['#ffb0a0', 80, 140], ['#a8d8ff', 220, 100], ['#ffe0a0', 400, 160], ['#c8f0b0', 900, 120], ['#e0c0ff', 1060, 150]]; for (const [col, x, h] of bl) { rrect(g, x, 300 - h, 150, h, 6, col, shade(col, -.25), 2); for (let r = 0; r < Math.floor(h / 40); r++) for (let k = 0; k < 3; k++) rrect(g, x + 18 + k * 44, 300 - h + 16 + r * 40, 26, 22, 3, '#ffffffaa'); }
    g.fillStyle = '#c8c8c0'; g.fillRect(0, 300, W, 30); g.fillStyle = '#4a4a52'; g.fillRect(0, 330, W, 160); g.fillStyle = '#fff'; for (let x = 0; x < W; x += 120) g.fillRect(x, 408, 60, 8);
    g.fillStyle = lg(g, 0, 490, 0, H, ['#d8d0c0', '#c0b8a8']); g.fillRect(0, 490, W, H - 490); for (let x = 0; x < W; x += 80) { g.strokeStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.moveTo(x, 490); g.lineTo(x, H); g.stroke(); }
    rrect(g, 0, 486, W, 10, 2, '#a8a090');
    return c;
  }
  drawBus(g, x, t) {
    const y = BUSY, run = Math.abs(this.busTo - this.busX) > 5, bounce = run ? Math.sin(t * 20) * 2 : 0;
    softShadow(g, x, y + 112, 330, 16, .35, 0, 0);
    g.save(); g.translate(0, bounce);
    rrect(g, x - 320, y - 120, 640, 220, 34, lg(g, 0, y - 120, 0, y + 100, ['#ffe27a', '#ffc21a', '#e8a00a']), '#a8700a', 4);
    rrect(g, x - 320, y + 30, 640, 20, 4, '#e85a3a');
    for (let i = 0; i < WINS; i++) { const wx = x + WIN0 + i * WINW; rrect(g, wx, y - 100, 58, 80, 10, '#bfe6ff', '#6a8aaa', 2); }
    this.on.forEach((id, i) => { if (i < WINS) { g.save(); g.beginPath(); g.rect(x + WIN0 + i * WINW, y - 100, 58, 80); g.clip(); drawAnimal(g, { id, moving: false, dir: 1 }, x + WIN0 + i * WINW + 30, y - 40, .42, t, 1); g.restore(); const hl = this.mode === 'leave' && this.phase === 'play' && this.hintT && this.time - this.hintT < 3; if (hl) { g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(x + WIN0 + i * WINW, y - 100, 58, 80); } } });
    g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < WINS; i++) { const wx = x + WIN0 + i * WINW; g.beginPath(); g.moveTo(wx + 6, y - 96); g.lineTo(wx + 24, y - 96); g.lineTo(wx + 6, y - 60); g.fill(); }
    rrect(g, x + 260, y - 100, 50, 170, 8, this.door ? '#2a3a4a' : '#8ab8d8', '#5a5a6a', 3); if (!this.door) { g.strokeStyle = '#5a5a6a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 285, y - 100); g.lineTo(x + 285, y + 70); g.stroke(); }
    circle(g, x + 312, y + 60, 12, '#fff8c0'); rrect(g, x - 326, y + 50, 16, 24, 4, '#e8303a');
    for (const wx of [x - 210, x + 190]) { circle(g, wx, y + 100, 44, '#2a2a32'); circle(g, wx, y + 100, 20, '#a8a8b0'); g.save(); g.translate(wx, y + 100); g.rotate(this.busX * .02); g.strokeStyle = '#5a5a62'; g.lineWidth = 3; for (let k = 0; k < 3; k++) { g.rotate(TAU / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(18, 0); g.stroke(); } g.restore(); }
    g.restore();
    if (this.time - this.honkT < .8) text(g, 'DÜT DÜT!', x + 330, y - 160, 30, '#e8303a');
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // durak tabelası
    rrect(g, 1196, 150, 10, 340, 3, '#6a6a72'); rrect(g, 1120, 70, 160, 130, 16, '#ffffff', '#3a7aff', 5);
    if (this.need) { const lbl = this.mode === 'leave' ? `-${this.need}` : this.on.length && this.mode === 'board' && this.profile === 'adult' ? `=${this.target}` : String(this.need); text(g, lbl, 1200, 120, 54, '#1a3a8a', { stroke: null, shadowBlur: 0 }); if (this.profile === 'toddler') for (let i = 0; i < this.need; i++) circle(g, 1200 - (this.need - 1) * 16 + i * 32, 172, 11, '#3a7aff'); else text(g, this.mode === 'leave' ? 'İNSİN' : this.on.length && this.profile === 'adult' ? 'TOPLAM' : 'BİNSİN', 1200, 172, 18, '#3a7aff', { stroke: null, shadowBlur: 0 }); }
    this.drawBus(g, this.busX, t);
    for (const w of this.wait) if (!w.gone) { const hl = this.phase === 'play' && this.mode === 'board' && (this.profile === 'toddler' || (this.hintT && this.time - this.hintT < 3)); if (hl) glow(g, w.x, w.y - 30, 70, '#ffffff', .4 + .2 * Math.sin(t * 6)); softShadow(g, w.x, w.y + 30, 40, 8, .3, 0, 0); drawAnimal(g, { id: w.id, moving: false, dir: -1 }, w.x, w.y - 10 + Math.sin(t * 3 + w.bob) * 3, .75, t, 1); }
    for (const f of this.fly) { const e = f.t * f.t * (3 - 2 * f.t); drawAnimal(g, { id: f.id, moving: true, dir: f.out ? 1 : -1 }, f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e - Math.sin(f.t * Math.PI) * 110, .75 - (f.out ? -.2 : .3) * e, t, 1); }
    if (this.phase === 'play' || this.phase === 'go') { rrect(g, 20, 72, 240, 54, 27, 'rgba(255,255,255,.94)', '#ffc21a', 3); text(g, `${this.mode === 'leave' ? 'İNEN' : 'BİNEN'}: ${this.cnt} / ${this.need}`, 140, 99, 22, '#5a3a0a', { stroke: null, shadowBlur: 0 }); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#ffc21a', 3); text(g, `SEFER: ${this.done} / ${this.goal}`, 640, 35, 20, '#5a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .4, y - s * .22, s * .8, s * .38, s * .07, '#ffc21a', '#a8700a', 2); for (let i = 0; i < 3; i++) rrect(g, x - s * .32 + i * s * .2, y - s * .16, s * .15, s * .14, 3, '#bfe6ff'); circle(g, x - s * .22, y + s * .18, s * .08, '#2a2a32'); circle(g, x + s * .22, y + s * .18, s * .08, '#2a2a32'); }
}
register(Bus);
