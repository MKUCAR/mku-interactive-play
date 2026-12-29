// Melodi Bahçesi — 8 çiçek nota (Do–Do), polifonik: basınca nota başlar, ayağı kaldırınca söner.
// Minik: serbest keşif. Çocuk/Yetişkin: telif dışı halk ezgileriyle 3 etap; yetişkinde "dinle-tekrarla".
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, easeOutBack } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, noiseTexture, vignette, shade, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';
import { bake, softShadow } from '../core/realism.js';

export const NOTES = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];
export const NAMES = ['DO', 'RE', 'Mİ', 'FA', 'SOL', 'LA', 'Sİ', 'DO'];
const COLS = ['#ff4f6d', '#ff8a3d', '#ffcf3a', '#5ee07a', '#2fd8c8', '#2fb6ff', '#8a78ff', '#ff6fd0'];
// Kamu malı ezgiler (12 nota): Ah vous dirai-je maman (Twinkle), Neşeye Övgü (Beethoven), Frère Jacques
export const MELODIES = [
  { name: 'Parla Parla Küçük Yıldız', notes: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1] },
  { name: 'Neşeye Övgü', notes: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2] },
  { name: 'Uyuyor musun Jacques', notes: [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, 4] },
];
const PADS = Array.from({ length: 8 }, (_, i) => ({ x: 105 + i * 153, y: (i % 2 ? 575 : 330) + Math.sin(i / 7 * Math.PI) * -30 }));   // zikzak: komşu yapraklar çakışmaz

export class Piano extends Game {
  static meta = {
    id: 'piano', title: 'Melodi Bahçesi', tagline: 'Çiçeklere bas, notaları çal; parlayan çiçeği takip ederek şarkıyı tamamla.', category: 'Müzik',
    color: '#ffcf3a', music: null, bpm: 90,
    tutorial: [
      { text: 'Her çiçek bir nota: bas ve dinle!', say: 'Her çiçek bir nota çalar. Üstüne bas ve dinle!' },
      { text: 'Parlayan çiçeği takip et, şarkı çalsın.', say: 'Parlayan çiçeği takip et, şarkı kendiliğinden ortaya çıksın.' },
      { text: 'İki ayakla iki çiçeğe basarsan akor olur!', say: 'İki çiçeğe aynı anda basarsan akor çalarsın.' },
    ],
  };
  setup() {
    this.stages = 3; this.melodyIdx = 0; this.pos = 0; this.active = new Map(); this.bloom = new Array(8).fill(0); this.floating = [];
    this.pads = PADS.map((p, i) => ({ ...p, r: this.profile === 'toddler' ? 82 : 72, i }));
    this.goalCount = MELODIES.length * 12; this.echo = null; this.wrongHint = 0;
    this.latency = [];
  }
  get free() { return this.profile === 'toddler'; }
  get progress() { return this.free ? 0 : (this.melodyIdx * 12 + this.pos) / this.goalCount; }
  get target() { if (this.free) return -1; if (this.echo) return this.echo.phase === 'listen' ? -1 : this.echo.seq[this.echo.i]; return MELODIES[this.melodyIdx]?.notes[this.pos] ?? -1; }
  hudExtra() { return this.free ? 'SERBEST ÇAL' : (MELODIES[this.melodyIdx]?.name || ''); }
  endSub() { return 'Üç şarkı tamamlandı'; }
  padAt(x, y) { let best = null, bd = 1e9; for (const p of this.pads) { const d = Math.hypot(x - p.x, y - p.y); if (d < p.r * 1.12 && d < bd) { best = p; bd = d; } } return best; }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'up') { const i = this.active.get(ev.id); if (i !== undefined) { audio.noteOff(ev.id); this.active.delete(ev.id); } return false; }
    if (ev.kind === 'move') { const p = this.padAt(ev.x, ev.y), cur = this.active.get(ev.id); if (cur !== undefined && (!p || p.i !== cur)) { audio.noteOff(ev.id); this.active.delete(ev.id); } return false; }
    if (ev.kind !== 'down') return false;
    const p = this.padAt(ev.x, ev.y); if (!p) return false;
    if (this.active.get(ev.id) === p.i) return false; // aynı ayak aynı çiçek: tekrar tetik yok
    audio.noteOn(ev.id, NOTES[p.i]); this.active.set(ev.id, p.i); this.bloom[p.i] = 1;
    if (ev.source === 'mouse') setTimeout(() => { if (this.active.get(ev.id) === p.i) { audio.noteOff(ev.id); this.active.delete(ev.id); } }, 450);
    this.floating.push({ x: p.x + (Math.random() - .5) * 40, y: p.y - p.r, age: 0, color: COLS[p.i], ch: Math.random() < .5 ? '♪' : '♫' });
    this.fx.ring(p.x, p.y, COLS[p.i], p.r * .7, p.r * 1.8, .5, 8);
    this.emit('note', { i: p.i, freq: NOTES[p.i] });
    if (this.free) { this.hits++; this.score += 2; return true; }
    this.judge(p.i); return true;
  }
  judge(i) {
    if (this.echo) {
      if (this.echo.phase !== 'play') return;
      if (i === this.echo.seq[this.echo.i]) { this.echo.i++; this.score += 15; if (this.echo.i >= this.echo.seq.length) { this.echo.rounds++; this.pos += this.echo.seq.length; audio.sfx.good(); this.flash('AYNEN BÖYLE!', '#ffe680'); if (this.pos >= 12) this.nextMelody(); else this.newEcho(); } }
      else { this.wrongHint = 1; this.flash('TEKRAR DİNLE', '#cfe'); this.echo.i = 0; this.playEcho(); }
      return;
    }
    const want = this.target;
    if (i === want) { this.pos++; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo); if (this.pos % 4 === 0) this.fx.sparkle(640, 360, '#ffe680', 16); if (this.pos >= 12) this.nextMelody(); }
    else { this.combo = 0; this.wrongHint = 1; }
  }
  nextMelody() {
    audio.sfx.win(); this.showBanner('ŞARKI TAMAM!', MELODIES[this.melodyIdx].name); this.fx.confetti(640, 200, COLS, 60);
    this.melodyIdx++; this.pos = 0; this.echo = null;
    if (this.melodyIdx >= MELODIES.length) { this.finish(true, 'BAHÇE ŞARKI SÖYLÜYOR!'); return; }
    this.stage = this.melodyIdx + 1;
    if (this.profile === 'adult' && this.stage === 3) { audio.say('Son etap: dinle ve tekrarla!'); this.newEcho(); }
    else { audio.say(`Etap ${this.stage}: ${MELODIES[this.melodyIdx].name}`); this.demoMelody(); }
  }
  demoMelody() { const n = MELODIES[this.melodyIdx].notes.slice(0, 4); n.forEach((k, j) => setTimeout(() => { audio.noteOn('demo' + j, NOTES[k], .15); this.bloom[k] = .7; setTimeout(() => audio.noteOff('demo' + j), 300); }, 1600 + j * 420)); }
  newEcho() { const mel = MELODIES[this.melodyIdx].notes; this.echo = { seq: mel.slice(this.pos, this.pos + 4), i: 0, phase: 'listen', rounds: this.echo?.rounds || 0 }; this.playEcho(); }
  playEcho() { const e = this.echo; e.phase = 'listen'; e.seq.forEach((k, j) => setTimeout(() => { if (this.echo !== e) return; audio.noteOn('echo' + j, NOTES[k], .18); this.bloom[k] = 1; setTimeout(() => audio.noteOff('echo' + j), 320); if (j === e.seq.length - 1) setTimeout(() => { if (this.echo === e) e.phase = 'play'; }, 450); }, 600 + j * 520)); }
  update(dt) {
    for (let i = 0; i < 8; i++) this.bloom[i] = Math.max([...this.active.values()].includes(i) ? .8 : 0, this.bloom[i] - dt * 1.6);
    for (const f of this.floating) f.age += dt; this.floating = this.floating.filter(f => f.age < 1.6);
    this.wrongHint = Math.max(0, this.wrongHint - dt * 1.5);
    if (!this.free && this.pos === 0 && this.melodyIdx === 0 && this.time < .1 && !this._demo) { this._demo = true; this.demoMelody(); }
  }
  static bg() {
    return layer('piano-bg', g => {
      g.drawImage(bake('grass', W, H, { uA: [.08, .22, .08], uB: [.26, .46, .17], uSoil: [.14, .11, .07], uStripe: 0, uStripeW: 160, uDry: .15, uDensity: 1.1 }, null, 21), 0, 0, W, H);
      // taş patika
      const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(5);
      for (let i = 0; i < 60; i++) { const a = Math.PI * (.95 - i / 60 * .9), x = 640 + Math.cos(a) * 520 + (rnd() - .5) * 60, y = 640 - Math.sin(a) * 330 + 110 + (rnd() - .5) * 40, w = 36 + rnd() * 32; softShadow(g, x + 2, y + 3, w * .5, w * .3, .35, 3, 4); g.drawImage(bake('rock', 80, 80, { uA: [.36, .38, .35], uB: [.6, .63, .58], uMoss: .55, uWet: .2, uHot: 0, uFlat: .85, uRough: 1, uDome: .35 }, null, 40 + i % 7), x - w / 2, y - w * .32, w, w * .64); }
      // çimen tutamları ve küçük çiçekler
      for (let i = 0; i < 260; i++) { const x = rnd() * W, y = 90 + rnd() * (H - 90); g.strokeStyle = ['#3f8f4f', '#5aae5c', '#2c6e3e'][i % 3]; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 10, x + (rnd() - .5) * 10, y - 18); g.stroke(); if (i % 9 === 0) circle(g, x, y - 18, 3, ['#fff', '#ffe36e', '#ffb3d1'][i % 3]); }
      // üst: ağaç gölgeleri ve fenerler
      for (let i = 0; i < 9; i++) { const x = 70 + i * 142; const d = g.createRadialGradient(x, 30, 10, x, 30, 140); d.addColorStop(0, 'rgba(10,30,15,.7)'); d.addColorStop(1, 'rgba(10,30,15,0)'); g.fillStyle = d; g.fillRect(x - 140, -110, 280, 280); }
      for (let i = 0; i < 12; i++) { const x = 60 + i * 105, y = 40 + Math.sin(i) * 12; g.strokeStyle = '#2a1e10'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); const d = g.createRadialGradient(x, y + 10, 0, x, y + 10, 40); d.addColorStop(0, 'rgba(255,220,140,.9)'); d.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = d; g.fillRect(x - 40, y - 30, 80, 80); circle(g, x, y + 10, 7, '#ffe8b0'); }
      vignette(g, .45, 300);
    });
  }
  drawFlower(g, p, t) {
    const i = p.i, c = COLS[i], b = this.bloom[i], tgt = this.target === i, r = p.r * (1 + b * .12);
    if (tgt) { glow(g, p.x, p.y, r * 2.2, c, .55 + .35 * Math.sin(t * 6)); g.save(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.globalAlpha = .6 + .4 * Math.sin(t * 6); g.beginPath(); g.arc(p.x, p.y, r * 1.28 + Math.sin(t * 6) * 6, 0, TAU); g.stroke(); g.restore(); }
    // nilüfer yaprağı
    ellipse(g, p.x + 6, p.y + 10, r * 1.18, r * 1.05, 'rgba(0,0,0,.25)');
    g.save(); g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, r * 1.15, -1.35, -1.35 + TAU - .4); g.closePath(); g.fillStyle = rg(g, p.x - r * .3, p.y - r * .3, 4, p.x, p.y, r * 1.2, ['#7ad07a', '#3e9c4f', '#1f5e30']); g.fill(); g.restore();
    // taç yapraklar (basınca açılır)
    const n = 8, open = .55 + b * .45;
    g.save(); g.translate(p.x, p.y); g.rotate(t * .1 + i);
    for (let k = 0; k < n; k++) { g.save(); g.rotate(k * TAU / n); const L = r * .78 * open; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * .3, -L * .4, -r * .22, -L, 0, -L * 1.05); g.bezierCurveTo(r * .22, -L, r * .3, -L * .4, 0, 0); g.fillStyle = lg(g, 0, 0, 0, -L, [shade(c, -.25), c, shade(c, .55)]); g.fill(); g.restore(); }
    circle(g, 0, 0, r * .3, rg(g, -4, -4, 2, 0, 0, r * .3, ['#fff7c2', '#ffd24a', '#c88a10']));
    g.restore();
    text(g, NAMES[i], p.x, p.y + r * 1.32, 26, '#fff', { stroke: 'rgba(0,0,0,.7)' });
    for (let k = 0; k <= i; k++) circle(g, p.x - (i) * 6 + k * 12, p.y + r * 1.62, 4, c); // renk dışı ipucu: nokta sayısı
  }
  draw(g, t) {
    g.drawImage(Piano.bg(), 0, 0);
    for (const p of this.pads) this.drawFlower(g, p, t);
    for (const f of this.floating) { const k = f.age / 1.6; g.save(); g.globalAlpha = 1 - k; text(g, f.ch, f.x + Math.sin(k * 8) * 16, f.y - k * 160, 44 + k * 10, f.color); g.restore(); }
    if (!this.free && ['running', 'paused'].includes(this.status)) {
      // nota şeridi
      const mel = MELODIES[this.melodyIdx]; if (mel) for (let k = 0; k < 12; k++) { const x = 640 + (k - 5.5) * 50, y = 118, done = k < this.pos, cur = k === this.pos; circle(g, x, y, cur ? 18 : 13, done ? COLS[mel.notes[k]] : cur ? '#ffffff' : 'rgba(255,255,255,.2)', cur ? COLS[mel.notes[k]] : null, 4); }
      if (this.echo) text(g, this.echo.phase === 'listen' ? '👂 DİNLE…' : '🎵 ŞİMDİ SEN ÇAL', 640, 170, 34, '#fff');
    }
  }
  drawIcon(g, x, y, s, t) { this.drawFlower(g, { x, y, r: s * .45, i: 2 }, t); }
  dispose() { audio.allNotesOff(); }
}
register(Piano);
