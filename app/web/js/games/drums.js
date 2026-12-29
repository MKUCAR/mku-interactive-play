// Hafıza Davulları — sahnede renkli davullar. Davullar bir ezgi çalar (ışık + ses); sıra sana gelince aynı sırayla bas.
// Her doğru ezgide ezgi bir vuruş uzar. Minik: yalnız yanan davula bas, her vuruş sayılır.
// Çocuk: 4 davul, ezgi 2 vuruştan başlar; yanlışta ezgi tekrar çalınır. Yetişkin: 6 davul, 3 can, daha hızlı.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const DR = [
  { name: 'kırmızı', c: '#e8303a', f: 261.6 }, { name: 'mavi', c: '#2a7ae8', f: 329.6 }, { name: 'sarı', c: '#f4c020', f: 392 },
  { name: 'yeşil', c: '#2ab84a', f: 523.3 }, { name: 'mor', c: '#9a4ad8', f: 440 }, { name: 'turuncu', c: '#f07a1a', f: 293.7 },
];
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];

function drum(g, x, y, R, col, lit, hit, t) {
  softShadow(g, x + 10, y + 16, R * 1.05, R * .95, .55, 0, 0);
  if (lit > 0) glow(g, x, y, R * 2.1, col, .7 * lit);
  // gövde (lake) ve metal çember
  circle(g, x, y, R, rg(g, x - R * .4, y - R * .4, R * .1, x, y, R, [shade(col, .45), col, shade(col, -.45)]));
  g.save(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R - 4, Math.PI * 1.05, Math.PI * 1.6); g.stroke(); g.restore();
  circle(g, x, y, R * .86, null, lg(g, x - R, y - R, x + R, y + R, ['#ffffff', '#9aa0a8', '#e8ecf0', '#6a7078']), 7);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2, lx = x + Math.cos(a) * R * .93, ly = y + Math.sin(a) * R * .93; g.save(); g.translate(lx, ly); g.rotate(a); rrect(g, -7, -5, 14, 10, 3, lg(g, 0, -5, 0, 5, ['#ffffff', '#8a9098'])); g.restore(); }
  // deri: krem, ortada koyu vuruş lekesi, vurunca dalga
  const rr = R * .82, s = 1 - hit * .04;
  circle(g, x, y, rr * s, rg(g, x - rr * .3, y - rr * .35, rr * .05, x, y, rr, lit > 0 ? ['#ffffff', shade(col, .75), shade(col, .45)] : ['#fffaf0', '#f0e6d2', '#d8c8a8']));
  circle(g, x, y, rr * .28, `rgba(120,90,50,${lit > 0 ? .08 : .14})`);
  if (hit > 0) for (let k = 0; k < 3; k++) { const p = (1 - hit) + k * .25; if (p < 1) { g.save(); g.globalAlpha = (1 - p) * .6; g.strokeStyle = lit > 0 ? '#ffffff' : col; g.lineWidth = 4; g.beginPath(); g.arc(x, y, rr * p, 0, TAU); g.stroke(); g.restore(); } }
  const sp = g.createRadialGradient(x - rr * .35, y - rr * .45, 0, x - rr * .35, y - rr * .45, rr * .6); sp.addColorStop(0, 'rgba(255,255,255,.55)'); sp.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sp; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
}

export class Drums extends Game {
  static meta = {
    id: 'drums', title: 'Hafıza Davulları', tagline: 'Davulları dinle, aynı sırayla çal! Ezgi her seferinde uzar.', category: 'Dikkat',
    color: '#e8303a', music: '', bpm: 100,
    tutorial: [
      { text: 'Önce davulları dinle', say: 'Davullar bir ezgi çalacak. Önce dikkatle dinle ve izle!' },
      { text: 'Sonra aynı sırayla bas', say: 'Sıra sana gelince aynı davullara aynı sırayla bas!' },
    ],
  };
  setup() {
    this.nd = { toddler: 4, child: 4, adult: 6 }[this.profile];
    this.R = { toddler: 125, child: 115, adult: 92 }[this.profile];
    this.goalRounds = { toddler: 14, child: 6, adult: 7 }[this.profile];
    this.lives = this.profile === 'adult' ? 3 : 0; this.progressVisible = false;
    const pos = this.nd === 4 ? [[380, 290], [900, 290], [380, 560], [900, 560]] : [[260, 300], [640, 260], [1020, 300], [260, 580], [640, 600], [1020, 580]];
    this.drums = pos.map(([x, y], i) => ({ x, y, ...DR[i], i, lit: 0, hit: 0 }));
    this.seq = []; this.inp = 0; this.mode = 'wait'; this.q = []; this.ending = false; this.rounds = 0; this.talkT = -9; this.notes = 0;
    this.speed = this.profile === 'adult' ? .5 : .75;
    for (let i = 0; i < (this.profile === 'adult' ? 3 : this.profile === 'child' ? 2 : 1); i++) this.seq.push(this.pick());
    this.later(.6, () => this.play(true));
  }
  get progress() { return this.rounds / this.goalRounds; }
  endSub() { return this.profile === 'toddler' ? `${this.rounds} davul çalındı` : `En uzun ezgi: ${Math.max(this.best || 0, this.seq.length - 1)} vuruş`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  pick() { let k; do { k = Math.floor(this.random() * this.nd); } while (this.seq.length && k === this.seq[this.seq.length - 1] && this.random() < .6); return k; }
  strike(d, len = .3) {
    d.lit = 1; d.hit = 1; audio.sfx.kick(); const id = 'drum' + (this.notes++); audio.noteOn(id, d.f, .2, 'bell'); this.later(len, () => audio.noteOff(id));
    this.fx.burst(d.x, d.y, { n: 10, colors: [d.c, '#ffffff'], speed: 200, life: .4, size: 5, gravity: 0 });
  }
  play(first) {
    this.mode = 'show'; this.inp = 0;
    if (this.profile !== 'toddler') audio.say(first ? 'Dinle!' : ['Dinle!', 'Şimdi dinle!', 'Kulak ver!'][this.rounds % 3], true);
    const step = this.speed, lead = this.profile === 'toddler' ? .1 : .9;
    this.seq.forEach((k, i) => this.later(lead + i * step, () => this.strike(this.drums[k], step * .7)));
    this.later(lead + this.seq.length * step + .1, () => { this.mode = 'input'; this.inputT = this.time; if (this.profile !== 'toddler') audio.say('Şimdi sen çal!', true); });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const d of this.drums) { d.lit = Math.max(this.mode === 'input' && this.profile === 'toddler' && d.i === this.seq[this.inp] ? .6 + .4 * Math.sin(this.time * 6) : 0, d.lit - dt * 2.5); d.hit = Math.max(0, d.hit - dt * 2.2); }
    // uzun süre basılmazsa ezgiyi yeniden çal
    if (this.mode === 'input' && !this.ending && this.time - this.inputT > (this.profile === 'toddler' ? 6 : 9)) { this.inputT = this.time; if (this.profile === 'toddler') audio.say('Parlayan davula bas!', true); else { audio.say('Bir daha dinleyelim.', true); this.play(false); } }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.mode !== 'input') return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, d = this.drums.find(d => Math.hypot(ev.x - d.x, ev.y - d.y) < this.R * tol);
    if (!d) return true;
    this.strike(d, .3); this.inputT = this.time;
    const want = this.seq[this.inp];
    if (d.i === want) {
      this.inp++; this.score += 5; this.combo++;
      if (this.profile === 'toddler') { this.rounds++; this.hits++; audio.say(`${NUM[this.rounds] || this.rounds}!`, true); this.seq = [this.pick()]; this.inp = 0; this.mode = 'wait'; if (this.rounds >= this.goalRounds) return this.win(); if (this.rounds % 5 === 0) { this.stage = Math.min(3, this.stage + 1); this.showBanner(`ETAP ${this.stage}`, 'Davulcu oldun!'); } this.later(.5, () => this.play(false)); return true; }
      if (this.inp >= this.seq.length) {
        this.rounds++; this.hits++; this.best = this.seq.length; this.score += 20 * this.seq.length; this.mode = 'wait';
        this.later(.35, () => { audio.sfx.good(); this.fx.confetti(640, 420, DR.slice(0, this.nd).map(d => d.c), 40); });
        audio.say(this.seq.length >= 5 ? `Muhteşem! ${NUM[this.seq.length]} vuruşluk ezgi!` : ['Aferin! Doğru çaldın!', 'Harika! Ezgi uzuyor!', 'Süper davulcu!'][this.rounds % 3], true);
        if (this.rounds >= this.goalRounds) return this.win();
        const st = Math.min(3, 1 + Math.floor(this.rounds / (this.goalRounds / 3))); if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, 'Ezgiler uzuyor!')); }
        this.seq.push(this.pick()); this.later(2.4, () => this.play(false));
      }
      return true;
    }
    // yanlış davul
    this.combo = 0; this.misses++; this.mode = 'wait'; audio.sfx.bonk(); d.shake = 1;
    if (this.profile === 'toddler') { this.mode = 'input'; if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Bu ${d.name}. Parlayan davula bas!`, true); } return true; }
    if (this.profile === 'adult') { this.lives--; if (this.lives <= 0) { audio.say('Canların bitti! Yine de çok iyi çaldın.', true); this.ending = true; this.later(2.4, () => this.finish(this.rounds >= 3, 'KONSER BİTTİ!')); return true; } }
    audio.say(`Hımm, sırada ${DR[want].name} vardı. Bir daha dinleyelim!`, true);
    this.later(2.6, () => this.play(false));
    return true;
  }
  win() { this.ending = true; this.later(.6, () => { audio.sfx.cheer(); audio.say('Bravo! Hafızan davul gibi güçlü!', true); }); this.later(3.4, () => this.finish(true, 'DAVUL USTASI!')); return true; }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    let sd = 33; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // sahne tahtaları
    for (let x = 0; x < W; x += 80) { const base = ['#5a3a22', '#4a2e1a', '#64422a', '#553620'][Math.floor(r() * 4)]; g.fillStyle = lg(g, x, 0, x + 80, 0, [shade(base, -.2), shade(base, .1), shade(base, -.15)]); g.fillRect(x, 0, 80, H); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { g.beginPath(); const xx = x + 10 + k * 12 + r() * 4; g.moveTo(xx, 0); g.bezierCurveTo(xx + 6, H * .3, xx - 6, H * .6, xx + 3, H); g.stroke(); } g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, 0, 2, H); for (let y = r() * 300; y < H; y += 300 + r() * 200) g.fillRect(x, y, 80, 2); }
    // sahne ışıkları (renkli koni izleri)
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, col] of [[200, 120, '255,80,120'], [640, 80, '120,160,255'], [1080, 120, '255,200,80']]) { const d = g.createRadialGradient(x, y + 300, 20, x, y + 300, 460); d.addColorStop(0, `rgba(${col},.22)`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'source-over';
    // ön tarafta hoparlörler
    for (const x of [70, W - 70]) { softShadow(g, x + 8, 640, 60, 70, .5, 0, 0); rrect(g, x - 55, 560, 110, 150, 10, lg(g, x - 55, 0, x + 55, 0, ['#141418', '#2a2a30', '#141418'])); for (const [yy, rr] of [[600, 26], [668, 36]]) { circle(g, x, yy, rr, rg(g, x - 6, yy - 6, 2, x, yy, rr, ['#3a3a40', '#0a0a0c'])); circle(g, x, yy, rr * .35, '#2a2a30'); } }
    vignette(g, .55, 340);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // tepeden dönen spot ışıkları
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const a = t * .4 + i * 2.1, x = 640 + Math.cos(a) * 420, y = 420 + Math.sin(a * 1.3) * 160; const d = g.createRadialGradient(x, y, 10, x, y, 220); const col = ['255,90,140', '110,170,255', '255,210,90'][i]; d.addColorStop(0, `rgba(${col},.16)`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(x - 220, y - 220, 440, 440); }
    g.restore();
    for (const d of this.drums) { const sh = d.shake ? Math.sin(t * 50) * 9 * d.shake : 0; if (d.shake) d.shake = Math.max(0, d.shake - .03); drum(g, d.x + sh, d.y, this.R, d.c, d.lit, d.hit, t); }
    if (this.mode === 'show') { g.save(); g.globalAlpha = .9; text(g, '♪ DİNLE ♪', 640, 440 + (this.nd === 6 ? -10 : 0), 40, '#fff6d0', { stroke: 'rgba(0,0,0,.6)', shadowBlur: 12 }); g.restore(); }
    else if (this.mode === 'input' && this.profile !== 'toddler') text(g, 'SIRA SENDE!', 640, 430, 40, '#a8ffb8', { stroke: 'rgba(0,0,0,.6)', shadowBlur: 12 });
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 10, w = 400, h = 96;
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#2a1a2e', '#140c18']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#e8303a', 4);
    drum(g, x0 + 54, y0 + h / 2, 32, '#e8303a', 0, 0, t);
    if (this.profile === 'toddler') { text(g, 'DAVUL ÇAL', 690, y0 + 36, 30, '#ffe0d0', { stroke: null, shadowBlur: 0 }); text(g, `${this.rounds} / ${this.goalRounds}`, 690, y0 + 72, 28, '#ff9a8a', { stroke: null, shadowBlur: 0 }); return; }
    text(g, `EZGİ: ${this.seq.length} VURUŞ`, 690, y0 + 34, 28, '#ffe0d0', { stroke: null, shadowBlur: 0 });
    const n = this.seq.length; for (let i = 0; i < n; i++) { const cx = 690 - (n - 1) * 17 + i * 34; circle(g, cx, y0 + 70, 12, this.mode === 'input' && i < this.inp ? this.drums[this.seq[i]].c : 'rgba(255,255,255,.18)'); }
    if (this.lives) for (let i = 0; i < 3; i++) star(g, x0 + w + 30 + i * 34, y0 + 30, 13, i < this.lives ? '#ffd040' : 'rgba(255,255,255,.2)');
  }
  drawIcon(g, x, y, s, t) { drum(g, x - s * .35, y + s * .1, s * .42, '#e8303a', 0, 0, t); drum(g, x + s * .4, y - s * .2, s * .36, '#2a7ae8', .5, 0, t); }
}
register(Drums);
