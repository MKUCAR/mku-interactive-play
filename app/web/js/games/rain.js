// Yağmurlu Gün (deneyim) — yukarıdan bakılan bir çayıra yağmur yağıyor; damlalar yere düşüp halkalar yapar. Durulan
// yerin üstünde kocaman renkli bir şemsiye açılır, altına yağmur düşmez. Basılan yere tohum ekilir; yağmur tohumu sular,
// tohum filizlenip mantar ya da çiçek olur. Kurbağalar zıplar. Kazanma/kaybetme yok; belli sayıda bitki büyüyünce
// (Minik 5, Çocuk 7, Yetişkin 9) yağmur diner, gökkuşağı çıkar.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const UMB = ['#e8303a', '#ffd23a', '#3a9aff', '#a050e8'];

function umbrella(g, x, y, r, col, t, open) {
  g.save(); g.translate(x, y); g.scale(open, open); g.rotate(t * .3);
  ellipse(g, 10, 14, r, r * .9, 'rgba(0,30,20,.25)');
  for (let i = 0; i < 8; i++) { const a0 = i / 8 * TAU, a1 = (i + 1) / 8 * TAU; g.fillStyle = i % 2 ? col : shade(col, .35); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a0) * r, Math.sin(a0) * r); g.quadraticCurveTo(Math.cos((a0 + a1) / 2) * r * .88, Math.sin((a0 + a1) / 2) * r * .88, Math.cos(a1) * r, Math.sin(a1) * r); g.closePath(); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); }
  circle(g, 0, 0, 7, '#3a3a3a'); g.restore();
}
function plant(g, p, t) {
  const k = clamp(p.grow, 0, 1); if (k <= 0) { ellipse(g, p.x, p.y, 10, 6, '#6a4a2a'); circle(g, p.x, p.y - 2, 4, '#c8a060'); return; }
  g.save(); g.translate(p.x, p.y); const s = .3 + .9 * k; g.scale(s, s);
  if (p.kind === 0) { ellipse(g, 0, 10, 24, 8, 'rgba(0,30,0,.25)'); rrect(g, -7, -12, 14, 24, 6, '#f4ecd8'); ellipse(g, 0, -14, 28, 20, rg(g, -8, -22, 2, 0, -14, 30, ['#ff7a6a', '#e8303a', '#a81a1a'])); for (const [dx, dy] of [[-12, -18], [8, -22], [14, -10], [-4, -8]]) circle(g, dx, dy, 3.5, '#ffffff'); }
  else { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.sin(t + p.x) * .05; g.fillStyle = p.c; g.beginPath(); g.ellipse(Math.cos(a) * 14, Math.sin(a) * 14, 13, 8, a, 0, TAU); g.fill(); } circle(g, 0, 0, 8, '#ffd23a'); g.fillStyle = '#4aa83a'; g.beginPath(); g.ellipse(-22, 18, 14, 6, -.5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(22, 18, 14, 6, .5, 0, TAU); g.fill(); }
  g.restore();
}
function frog(g, f, t) { const hop = f.hop > 0 ? Math.sin(f.hop * Math.PI) * 20 : 0; g.save(); g.translate(f.x, f.y - hop); g.rotate(f.a); ellipse(g, 0, hop + 6, 20, 8, 'rgba(0,30,0,.25)'); ellipse(g, 0, 0, 18, 15, rg(g, -4, -5, 2, 0, 0, 18, ['#9aef6a', '#4ab83a', '#2a8a2a'])); for (const d of [-1, 1]) { circle(g, 10, d * 9, 6, '#4ab83a'); circle(g, 12, d * 9, 3.5, '#ffffff'); circle(g, 13, d * 9, 2, '#1a1a1a'); ellipse(g, -10, d * 14, 9, 5, '#3aa83a', d * .4); } g.restore(); }

export class Rain extends Game {
  static meta = {
    id: 'rain', title: 'Yağmurlu Gün', tagline: 'Dur, şemsiyen açılsın! Bas, tohum ek; yağmur sulasın, çiçek açsın.', category: 'Deneyim',
    color: '#3a9aff', music: 'calm', bpm: 78,
    tutorial: [
      { text: 'Şemsiye', say: 'Yağmur yağıyor! Bir yerde durursan üstünde şemsiye açılır.' },
      { text: 'Tohum ek', say: 'Bastığın yere tohum ekilir. Yağmur sular, mantar ya da çiçek büyür!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 7, adult: 9 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.grown = 0; this.drops = []; this.splash = []; this.plants = []; this.umb = []; this.rainK = 1; this.bow = 0;
    this.frogs = Array.from({ length: 2 }, () => ({ x: 200 + this.random() * 880, y: 200 + this.random() * 400, a: this.random() * TAU, hop: 0, next: 1 + this.random() * 3 }));
  }
  get progress() { return this.grown / this.goal; }
  get spots() { const seed = this.plants.find(p => p.grow < 1 && !p.done); return [{ x: 300 + (this.plants.length * 233) % 700, y: 180 + (this.plants.length * 151) % 420 }].concat(seed ? [] : []); }
  endSub() { return `${this.grown} bitki büyüdü`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  under(x, y) { return this.umb.some(u => u.open > .5 && Math.hypot(u.x - x, u.y - y) < 95 * u.open); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const feet = (this.feet() || []).map((f, i) => ({ x: f.x, y: f.y, key: 'f' + i })).concat(this.lastFoot && this.time - this.lastFoot.t < 2.5 ? [{ ...this.lastFoot, key: 'm' }] : []);
    for (const f of feet) { let u = this.umb.find(u => u.key === f.key); if (!u) { u = { key: f.key, x: f.x, y: f.y, open: 0, col: UMB[this.umb.length % UMB.length], seen: this.time }; this.umb.push(u); } u.x += (f.x - u.x) * Math.min(1, dt * 6); u.y += (f.y - u.y) * Math.min(1, dt * 6); u.seen = this.time; }
    for (const u of this.umb) u.open = this.time - u.seen < .3 ? Math.min(1, u.open + dt * 3) : Math.max(0, u.open - dt * 3); this.umb = this.umb.filter(u => u.open > 0 || this.time - u.seen < .3);
    if (this.ending) this.rainK = Math.max(0, this.rainK - dt * .4), this.bow = Math.min(1, this.bow + dt * .5);
    const n = Math.floor(260 * dt * this.rainK + this.random());
    for (let i = 0; i < n; i++) { const x = this.random() * W, y = this.random() * H; this.drops.push({ x, y, t: 0, life: .25 + this.random() * .1 }); }
    for (const d of this.drops) d.t += dt; for (const d of this.drops.filter(d => d.t >= d.life)) { if (this.under(d.x, d.y)) continue; this.splash.push({ x: d.x, y: d.y, t: 0 }); for (const p of this.plants) if (p.grow < 1 && Math.hypot(p.x - d.x, p.y - d.y) < 90) p.water += .03; } this.drops = this.drops.filter(d => d.t < d.life);
    for (const s of this.splash) s.t += dt; this.splash = this.splash.filter(s => s.t < .5); if (this.splash.length > 500) this.splash.splice(0, this.splash.length - 500);
    for (const p of this.plants) { if (p.grow < 1) { p.grow = Math.min(1, p.grow + p.water * dt * 1.2 + dt * .06); p.water *= Math.pow(.6, dt); } if (p.grow >= 1 && !p.done) { p.done = true; this.grown++; this.score += 15; audio.sfx.good(); this.fx.burst(p.x, p.y, { n: 14, colors: ['#ffffff', p.c, '#9aef6a'], speed: 140, life: .6, size: 4 }); if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say(p.kind === 0 ? ['Bir mantar çıktı!', 'Kırmızı benekli mantar!'][this.grown % 2] : ['Çiçek açtı!', 'Yağmur çiçeği büyüttü!'][this.grown % 2], true); }
      if (this.grown >= this.goal && !this.ending) { this.ending = true; this.later(1, () => { audio.sfx.cheer(); audio.say('Yağmur dindi, gökkuşağı çıktı! Bahçe ne güzel oldu!', true); }); this.later(5.5, () => this.finish(true, 'GÖKKUŞAĞI!')); } } }
    for (const f of this.frogs) { f.next -= dt; if (f.hop > 0) { f.hop = Math.max(0, f.hop - dt * 2.5); f.x += Math.cos(f.a) * 160 * dt; f.y += Math.sin(f.a) * 160 * dt; } else if (f.next <= 0) { f.next = 1.5 + this.random() * 3; f.hop = 1; f.a = Math.atan2(360 - f.y, 640 - f.x) + (this.random() - .5) * 2.5; for (const ft of feet) if (Math.hypot(ft.x - f.x, ft.y - f.y) < 200) f.a = Math.atan2(f.y - ft.y, f.x - ft.x); } f.x = clamp(f.x, 40, W - 40); f.y = clamp(f.y, 40, H - 40); }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.lastFoot = { x: ev.x, y: ev.y, t: this.time }; return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.lastFoot = { x: ev.x, y: ev.y, t: this.time };
    if (this.plants.some(p => Math.hypot(p.x - ev.x, p.y - ev.y) < 50)) { audio.sfx.drip(); return true; }
    const kind = this.random() < .45 ? 0 : 1; this.plants.push({ x: ev.x + 50, y: ev.y + 40, grow: 0, water: .4, kind, c: ['#ff9ac0', '#ffffff', '#b07aff', '#ff8a3a'][this.plants.length % 4], done: false }); if (this.plants.length > 30) this.plants.shift();
    this.hits++; this.score += 2; audio.sfx.dirt ? audio.sfx.dirt() : audio.sfx.soft();
    if (this.time - this.talkT > 8) { this.talkT = this.time; audio.say('Tohum ektin! Yağmur sulasın diye şemsiyenin altından çekil.', true); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, W, H, ['#5a9a4a', '#4a8a3a', '#3a7a34']); g.fillRect(0, 0, W, H);
    let sd = 109; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) { const x = r() * W, y = r() * H; g.strokeStyle = `rgba(${30 + r() * 40},${90 + r() * 50},${30 + r() * 20},.6)`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 6, y - 8 - r() * 6); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * H; ellipse(g, x, y, 60 + r() * 50, 30 + r() * 20, 'rgba(70,110,140,.45)', r() * 3); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    g.fillStyle = `rgba(20,40,70,${.25 * this.rainK})`; g.fillRect(0, 0, W, H);
    for (const s of this.splash) { const k = s.t / .5; g.strokeStyle = `rgba(220,240,255,${.6 * (1 - k)})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(s.x, s.y, 3 + k * 14, 2 + k * 9, 0, 0, TAU); g.stroke(); }
    for (const p of this.plants) plant(g, p, t);
    for (const f of this.frogs) frog(g, f, t);
    g.strokeStyle = 'rgba(220,240,255,.55)'; g.lineWidth = 2; g.beginPath(); for (const d of this.drops) { if (this.under(d.x, d.y)) continue; const k = d.t / d.life, ox = (1 - k) * -30, oy = (1 - k) * -70; g.moveTo(d.x + ox, d.y + oy); g.lineTo(d.x + ox + 4, d.y + oy + 12); } g.stroke();
    for (const u of this.umb) umbrella(g, u.x - 30, u.y - 50, 100, u.col, t, u.open);
    if (this.bow > 0) { g.save(); g.globalAlpha = this.bow * .7; ['#ff4a4a', '#ff9a3a', '#ffe23a', '#5ad84a', '#3a9aff', '#7a5ae8'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 22; g.beginPath(); g.arc(640, 820, 620 - i * 22, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }); g.restore(); glow(g, 1100, 80, 160, '#fff2a0', this.bow * .6); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 490, 16, 300, 44, 22, 'rgba(255,255,255,.9)', '#3a9aff', 3); text(g, `BİTKİ: ${Math.min(this.grown, this.goal)} / ${this.goal}`, 640, 38, 19, '#1a3a5a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, '#4a8a3a'); umbrella(g, x - s * .05, y - s * .05, s * .3, '#e8303a', 0, 1); g.strokeStyle = 'rgba(220,240,255,.8)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const dx = x - s * .35 + i * s * .14; g.beginPath(); g.moveTo(dx, y + s * .2); g.lineTo(dx + 3, y + s * .3); g.stroke(); } }
}
register(Rain);
