// Kumsal (deneyim) — ıslak kumsal; dalgalar soldan köpüklü köpüklü gelip gider. Yürünen yerde kumda ayak izi kalır,
// basılan yerde küçük bir çukur açılır ve bazen içinden deniz kabuğu çıkar. Dalga gelince izler silinir, kabuklar ve
// yengeçler sahile vurur. Yengeçler yürüyen ayaktan yan yan kaçar. Kazanma/kaybetme yok; belli sayıda kabuk
// toplanınca (Minik 6, Çocuk 8, Yetişkin 10) gün batımıyla biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const SHELLC = ['#ffd8c8', '#ffe8a8', '#f8c0d8', '#e8e0ff', '#ffc890'];

function shell(g, x, y, s, kind, c, rot) {
  g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
  ellipse(g, 2, 4, 20, 8, 'rgba(90,60,20,.25)');
  if (kind === 0) { g.fillStyle = rg(g, -4, -6, 2, 0, 0, 22, ['#ffffff', c, shade(c, -.25)]); g.beginPath(); g.moveTo(0, 14); for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; g.lineTo(Math.cos(a) * 20, Math.sin(a) * 18 - 2); } g.closePath(); g.fill(); g.strokeStyle = shade(c, -.3); g.lineWidth = 1.5; for (let i = 1; i < 6; i++) { const a = Math.PI + i / 6 * Math.PI; g.beginPath(); g.moveTo(0, 12); g.lineTo(Math.cos(a) * 18, Math.sin(a) * 16 - 2); g.stroke(); } rrect(g, -6, 10, 12, 6, 2, shade(c, -.15)); }
  else if (kind === 1) { g.fillStyle = rg(g, -3, -3, 1, 0, 0, 18, ['#ffffff', c, shade(c, -.3)]); g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * .4, r = 2 + i * .42; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * .9); } g.fill(); g.strokeStyle = shade(c, -.35); g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * .4, r = 2 + i * .42; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * .9); } g.stroke(); }
  else { star(g, 0, 0, 18, rg(g, -3, -3, 1, 0, 0, 18, ['#ffd0a0', '#ff8a5a', '#d8603a']), 5, .45); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i / 5 * TAU; circle(g, Math.cos(a) * 8, Math.sin(a) * 8, 1.6, '#ffe8c8'); } }
  g.restore();
}
function crab(g, c, t) {
  g.save(); g.translate(c.x, c.y); const w = Math.abs(c.vx) > 10 ? Math.sin(t * 20) * 4 : 0;
  ellipse(g, 0, 14, 26, 7, 'rgba(90,60,20,.25)');
  g.strokeStyle = '#c83a2a'; g.lineWidth = 3; for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(d * 12, 2 + i * 4); g.lineTo(d * (24 + w * (i % 2 ? 1 : -1)), 8 + i * 5); g.stroke(); }
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 12, -4); g.lineTo(d * 22, -14); g.stroke(); circle(g, d * 25, -17, 7, '#e8503a'); }
  ellipse(g, 0, 0, 18, 12, rg(g, -4, -5, 1, 0, 0, 18, ['#ff8a6a', '#e8503a', '#b8302a']));
  for (const d of [-1, 1]) { g.strokeStyle = '#b8302a'; g.lineWidth = 2; g.beginPath(); g.moveTo(d * 5, -10); g.lineTo(d * 6, -18); g.stroke(); circle(g, d * 6, -19, 3.5, '#ffffff'); circle(g, d * 6, -19, 1.8, '#1a1a1a'); }
  g.restore();
}

export class Beach extends Game {
  static meta = {
    id: 'beach', title: 'Kumsal', tagline: 'Islak kumda ayak izi bırak, kabukları bul, yengeçlerle oyna!', category: 'Deneyim',
    color: '#3ac0d8', music: 'calm', bpm: 76,
    tutorial: [
      { text: 'Kumda yürü', say: 'Islak kumsaldayız! Yürüdüğün yerde ayak izin kalır, dalga gelince silinir.' },
      { text: 'Kabuk bul', say: 'Kuma basınca bazen deniz kabuğu çıkar. Parlayan kabuklara bas, topla!' },
    ],
  };
  setup() {
    this.goal = { toddler: 6, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.got = 0; this.prints = []; this.holes = []; this.shells = []; this.flyS = [];
    this.wave = 0; this.waveT = 0; this.sunset = 0; this.washed = false; this.lastFoot = null;
    this.crabs = Array.from({ length: 3 }, () => ({ x: 600 + this.random() * 600, y: 120 + this.random() * 500, vx: 0, vy: 0, tx: 0, ty: 0, re: 0 }));
    for (let i = 0; i < 3; i++) this.addShell(500 + this.random() * 700, 100 + this.random() * 520);
  }
  get progress() { return this.got / this.goal; }
  get items() { return this.shells.length ? this.shells : [{ x: 700, y: 360 }]; }
  endSub() { return `${this.got} deniz kabuğu toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  addShell(x, y) { if (this.shells.length >= 6) return; this.shells.push({ x: clamp(x, 420, W - 60), y: clamp(y, 80, H - 60), kind: Math.floor(this.random() * 3), c: SHELLC[Math.floor(this.random() * SHELLC.length)], rot: this.random() * 6, born: this.time }); }
  get shore() { return 330 + Math.sin(this.time * .4) * 30 + this.wave * 300; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    // dalga: ~9 sn'de bir gelir
    this.waveT += dt; const ph = this.waveT % 9; const prev = this.wave; this.wave = ph < 2.5 ? Math.sin(ph / 2.5 * Math.PI / 2) : ph < 5 ? Math.cos((ph - 2.5) / 2.5 * Math.PI / 2) : 0;
    if (prev < .02 && this.wave >= .02) audio.sfx.splash ? audio.sfx.splash() : audio.sfx.whoosh();
    if (this.wave > prev && this.wave > .7 && !this.washed) { this.washed = true; if (this.shells.length < 4) for (let i = 0; i < 2; i++) this.addShell(this.shore + 40 + this.random() * 120, 100 + this.random() * 520); }
    if (this.wave < .1) this.washed = false;
    const sx = this.shore; for (const p of this.prints) if (p.x < sx) p.wash = Math.min(1, (p.wash || 0) + dt * 2); this.prints = this.prints.filter(p => (p.wash || 0) < 1 && this.time - p.t < 40);
    for (const h of this.holes) if (h.x < sx) h.wash = Math.min(1, (h.wash || 0) + dt * 1.5); this.holes = this.holes.filter(h => (h.wash || 0) < 1);
    for (const f of this.feet() || []) this.step_(f.x, f.y, f.player ?? 0);
    for (const c of this.crabs) {
      c.re -= dt; if (c.re <= 0) { c.tx = 480 + this.random() * 740; c.ty = 100 + this.random() * 520; c.re = 3 + this.random() * 4; }
      for (const f of (this.feet() || []).concat(this.lastFoot && this.time - this.lastFoot.t < 1 ? [this.lastFoot] : [])) { const d = Math.hypot(c.x - f.x, c.y - f.y); if (d < 180) { c.tx = c.x + Math.sign(c.x - f.x || 1) * 260; c.ty = c.y + (c.y - f.y) * .3; c.re = 1.5; } }
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), sp = c.re < 2 ? 220 : 70; c.vx = d > 6 ? dx / d * sp : 0; c.vy = d > 6 ? dy / d * sp * .5 : 0; c.x = clamp(c.x + c.vx * dt, 460, W - 30); c.y = clamp(c.y + c.vy * dt, 60, H - 30);
    }
    for (const f of this.flyS) f.t = Math.min(1, f.t + dt * 1.6); this.flyS = this.flyS.filter(f => f.t < 1);
    if (this.ending) this.sunset = Math.min(1, this.sunset + dt * .4);
  }
  step_(x, y, pl) { const last = this.prints.filter(p => p.pl === pl).at(-1); if (last && Math.hypot(last.x - x, last.y - y) < 46) return; const side = last ? -last.side : 1, a = last ? Math.atan2(y - last.y, x - last.x) : 0; this.prints.push({ x: x + Math.cos(a + Math.PI / 2) * 12 * side, y: y + Math.sin(a + Math.PI / 2) * 12 * side, a, side, t: this.time, pl }); if (this.prints.length > 160) this.prints.shift(); }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.step_(ev.x, ev.y, 0); this.lastFoot = { x: ev.x, y: ev.y, t: this.time }; return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.lastFoot = { x: ev.x, y: ev.y, t: this.time }; this.step_(ev.x, ev.y, 0);
    const tol = ev.source === 'camera' ? 1.3 : 1, s = this.shells.find(s => Math.hypot(s.x - ev.x, s.y - ev.y) < 62 * tol);
    if (s) {
      this.shells.splice(this.shells.indexOf(s), 1); this.got++; this.hits++; this.score += 15; this.flyS.push({ s, t: 0 }); audio.sfx.coin(1 + this.got * .04); this.fx.burst(s.x, s.y, { n: 14, colors: ['#ffffff', s.c, '#ffe8a8'], speed: 150, life: .6, size: 4 });
      if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say([['Deniz kabuğu!', 'Ne güzel bir kabuk!', 'Deniz yıldızı buldun!'][s.kind], 'Bir kabuk daha!', 'Kulağına tut, denizi duy!'][this.got % 3], true); }
      if (this.got >= this.goal) { this.ending = true; this.later(1.4, () => { audio.sfx.cheer(); audio.say('Kovan kabuklarla doldu! Güneş batıyor, ne güzel bir gün!', true); }); this.later(5, () => this.finish(true, 'KUMSAL GÜNÜ!')); return true; }
      if (this.shells.length < 2) this.later(1, () => this.addShell(500 + this.random() * 700, 100 + this.random() * 520));
      return true;
    }
    if (ev.x > this.shore) { this.holes.push({ x: ev.x, y: ev.y, t: this.time }); audio.sfx.dirt ? audio.sfx.dirt() : audio.sfx.soft(); if (this.random() < .35 && this.shells.length < 6) { this.addShell(ev.x + 30, ev.y - 10); if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say('Kumun altından kabuk çıktı!', true); } } }
    else { audio.sfx.splash ? audio.sfx.splash() : audio.sfx.drip(); this.fx.burst(ev.x, ev.y, { n: 16, colors: ['#ffffff', '#bfefff'], speed: 200, life: .5, size: 4 }); }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, W, 0, ['#c8a870', '#e8cc90', '#f4dca8', '#f8e4b8']); g.fillRect(0, 0, W, H);
    let sd = 41; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2200; i++) circle(g, r() * W, r() * H, .6 + r() * 1.4, `rgba(${140 + r() * 60},${110 + r() * 50},${60 + r() * 40},${.25 + r() * .3})`);
    for (let i = 0; i < 18; i++) ellipse(g, 400 + r() * 880, r() * H, 3 + r() * 4, 2 + r() * 3, 'rgba(240,240,240,.7)', r() * 3);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const sx = this.shore;
    // ıslak kum bandı
    g.fillStyle = lg(g, sx - 60, 0, sx + 140, 0, ['rgba(120,90,50,.45)', 'rgba(120,90,50,0)']); g.fillRect(0, 0, sx + 140, H);
    for (const h of this.holes) { const a = 1 - (h.wash || 0); ellipse(g, h.x, h.y, 34, 22, `rgba(110,80,40,${.5 * a})`); ellipse(g, h.x, h.y - 3, 26, 15, `rgba(90,60,30,${.55 * a})`); }
    for (const p of this.prints) { const a = (1 - (p.wash || 0)) * clamp(1 - (this.time - p.t) / 40, 0, 1) * .5; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = `rgba(120,85,45,${a})`; g.beginPath(); g.ellipse(0, 0, 16, 8, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-16, 0, 7, 6.5, 0, 0, TAU); g.fill(); for (let i = 0; i < 5; i++) circle(g, 21 + (i === 0 ? 2 : 0), -8 + i * 4 * p.side + (p.side < 0 ? 16 : 0) - (p.side < 0 ? 0 : 0), i === 0 ? 3.5 : 2.4, `rgba(120,85,45,${a})`); g.restore(); }
    for (const s of this.shells) { const k = clamp((this.time - s.born) / .4, 0, 1), p = .5 + .5 * Math.sin(t * 3 + s.rot); glow(g, s.x, s.y, 50, '#ffffff', .35 * p * k); shell(g, s.x, s.y, 1.4 * k, s.kind, s.c, s.rot * .3); }
    for (const c of this.crabs) crab(g, c, t);
    // deniz
    g.fillStyle = lg(g, 0, 0, sx, 0, ['#0a6a9a', '#1a9ac0', '#3ac0d8']); g.beginPath(); g.moveTo(0, 0); g.lineTo(sx, 0); for (let y = 0; y <= H; y += 20) g.lineTo(sx + Math.sin(y * .03 + t * 2) * 14 + Math.sin(y * .011 + t) * 18, y); g.lineTo(0, H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 10; g.beginPath(); for (let y = 0; y <= H; y += 20) g.lineTo(sx + Math.sin(y * .03 + t * 2) * 14 + Math.sin(y * .011 + t) * 18, y); g.stroke();
    for (let y = 10; y < H; y += 26) circle(g, sx - 6 + Math.sin(y * .05 + t * 2) * 14 + Math.sin(y * .011 + t) * 18, y, 4 + Math.sin(y + t * 3) * 2, 'rgba(255,255,255,.8)');
    g.save(); g.globalAlpha = .18; g.strokeStyle = '#ffffff'; g.lineWidth = 3; for (let i = 0; i < 8; i++) { const x = (sx - 60 - i * 50); if (x < 0) break; g.beginPath(); for (let y = 0; y <= H; y += 30) g.lineTo(x + Math.sin(y * .02 + t * 1.5 + i) * 12, y); g.stroke(); } g.restore();
    for (const f of this.flyS) { const e = f.t * f.t, x = f.s.x + (1180 - f.s.x) * e, y = f.s.y + (650 - f.s.y) * e - Math.sin(f.t * Math.PI) * 120; shell(g, x, y, 1.2 * (1 - .4 * f.t), f.s.kind, f.s.c, f.t * 8); }
    // kova
    g.save(); g.translate(1180, 650); ellipse(g, 0, 40, 52, 10, 'rgba(90,60,20,.3)'); g.fillStyle = lg(g, -45, 0, 45, 0, ['#e8303a', '#ff6a5a', '#c82a2a']); g.beginPath(); g.moveTo(-46, -30); g.lineTo(46, -30); g.lineTo(36, 38); g.lineTo(-36, 38); g.closePath(); g.fill(); ellipse(g, 0, -30, 46, 10, '#a82020'); g.strokeStyle = '#ffd23a'; g.lineWidth = 4; g.beginPath(); g.arc(0, -30, 44, Math.PI, 0); g.stroke(); text(g, `${this.got}`, 0, 8, 26, '#ffffff'); g.restore();
    if (this.sunset > 0) { g.fillStyle = `rgba(255,120,60,${.3 * this.sunset})`; g.fillRect(0, 0, W, H); glow(g, 200, 0, 300, '#ffb050', .6 * this.sunset); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 44, 22, 'rgba(255,255,255,.9)', '#3ac0d8', 3); text(g, `KABUK: ${this.got} / ${this.goal}`, 640, 38, 19, '#0a4a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, lg(g, x - s * .42, 0, x + s * .42, 0, ['#1a9ac0', '#1a9ac0', '#f4dca8', '#f4dca8'])); shell(g, x + s * .12, y - s * .08, s / 90, 0, '#ffd8c8', 0); shell(g, x + s * .2, y + s * .18, s / 140, 2, '#ff8a5a', .3); }
}
register(Beach);
