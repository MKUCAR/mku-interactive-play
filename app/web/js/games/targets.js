// Galaksi Kurtarma — rotada süzülen ışıklı kurtarma kapsülleri, kristal bonuslar, 24 görev / 3 etap.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn, easeOutBack } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, star, vignette, shade, rrect, poly } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const B = { x0: 50, y0: 100, x1: W - 50, y1: H - 30 };
const PODS = ['#4dc5ff', '#ff6fd0', '#79ec8c', '#ffb84d', '#b59bff'];

export class Targets extends Game {
  static meta = {
    id: 'targets', title: 'Galaksi Kurtarma', tagline: 'Uzayda süzülen kapsüllere bas, astronotları kurtar!', category: 'Refleks',
    color: '#b59bff', music: 'space', bpm: 108,
    tutorial: [
      { text: 'Işıklı kapsüle bas, astronotu kurtar!', say: 'Işıklı kapsüle bas ve astronotu kurtar!' },
      { text: 'Kapsüller rotalarında hareket eder: takip et!', say: 'Kapsüller hareket eder, onları takip et.' },
      { text: 'Mor kristal üç kat puan!', say: 'Mor kristali yakalarsan üç kat puan!' },
    ],
  };
  setup() {
    this.goalCount = 24; this.stages = 3; this.pods = []; this.pending = []; this.serial = 0; this.rescued = [];
    this.duration = { toddler: 0, child: 100, adult: 75 }[this.profile];
    this.n = { toddler: 3, child: 4, adult: 5 }[this.profile];
    for (let i = 0; i < this.n; i++) this.spawn(null, true);
  }
  get free() { return this.profile === 'toddler'; }
  get progress() { return this.free ? (this.hits % 8) / 8 : this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} astronot kurtarıldı`; }
  spawn(prev, initial = false) {
    const r = { toddler: 78, child: 62, adult: 52 }[this.profile];
    const p = findSpawn({ random: this.random, r: r * 1.1, bounds: B, others: this.pods, feet: this.feet(), prev, minPrev: 280, minFoot: 210, maxFoot: 700 });
    if (!p) return false;
    const crystal = !initial && this.random() < .15;
    const a = this.random() * TAU, speed = { toddler: 22, child: 48, adult: 72 }[this.profile] * (1 + (this.stage - 1) * .25);
    this.pods.push({ id: ++this.serial, x: p.x, y: p.y, r, crystal, color: crystal ? '#c58bff' : PODS[Math.floor(this.random() * PODS.length)], vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, phase: this.random() * TAU, born: initial ? -1 : this.time, turn: (this.random() - .5) * 1.2, blink: 0 });
    return true;
  }
  update(dt) {
    for (const p of this.pods) {
      // yumuşak eğrisel rota: hız vektörü yavaşça döner
      const ang = p.turn * dt * (1 + Math.sin(this.time * .6 + p.phase) * .8), c = Math.cos(ang), s = Math.sin(ang);
      [p.vx, p.vy] = [p.vx * c - p.vy * s, p.vx * s + p.vy * c];
      // 3. etap: ayağa çok yakınsa hafifçe kaçar (ama yakalanabilir)
      if (this.stage === 3 && this.profile === 'adult') for (const f of this.feet()) { const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy); if (d < 220 && d > 1) { p.x += dx / d * 40 * dt; p.y += dy / d * 40 * dt; } }
      if (this.time - p.born > .4) { p.x += p.vx * dt; p.y += p.vy * dt; }
      if (p.x < B.x0 + p.r || p.x > B.x1 - p.r) { p.vx *= -1; p.x = clamp(p.x, B.x0 + p.r, B.x1 - p.r); }
      if (p.y < B.y0 + p.r || p.y > B.y1 - p.r) { p.vy *= -1; p.y = clamp(p.y, B.y0 + p.r, B.y1 - p.r); }
    }
    for (let i = 0; i < this.pods.length; i++) for (let j = i + 1; j < this.pods.length; j++) {
      const a = this.pods[i], b = this.pods[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, m = a.r + b.r + 16;
      if (d < m) { const k = (m - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * k; a.y -= ny * k; b.x += nx * k; b.y += ny * k; [a.vx, b.vx] = [b.vx, a.vx]; [a.vy, b.vy] = [b.vy, a.vy]; }
    }
    for (const q of this.pending.filter(q => q.at <= this.time)) { if (this.spawn(q.prev)) this.pending.splice(this.pending.indexOf(q), 1); else q.at = this.time + .15; }
    for (const r of this.rescued) r.age += dt; this.rescued = this.rescued.filter(r => r.age < 1.4);
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= 16, 'GÖREV SÜRESİ DOLDU');
  }
  touch(ev) {
    if (ev.kind !== 'down' || this.status !== 'running') return false;
    let best = null, bd = 1e9;
    for (const p of this.pods) { const d = Math.hypot(ev.x - p.x, ev.y - p.y); if (d < p.r * (ev.source === 'camera' ? 1.15 : 1.05) && d < bd && this.time - p.born > .3) { best = p; bd = d; } }
    if (!best) return false;
    const p = best; this.pods = this.pods.filter(x => x !== p);
    const pts = p.crystal ? 30 : 10; this.score += pts + Math.min(10, this.combo * 2); this.hits++; this.combo++;
    audio.sfx.coin(p.crystal ? 1.4 : 1); this.fx.ring(p.x, p.y, p.color, p.r * .5, p.r * 2.6, .55, 10); this.fx.sparkle(p.x, p.y, p.crystal ? '#e0b8ff' : '#e8fbff', 18); this.fx.pop(p.x, p.y - p.r, `+${pts}`, p.crystal ? '#e0b8ff' : '#fff');
    this.rescued.push({ x: p.x, y: p.y, age: 0, color: p.color });
    this.pending.push({ prev: { x: p.x, y: p.y }, at: this.time + .3 + this.random() * .3 });
    if (this.free) { if (this.hits % 8 === 0) { this.showBanner('SÜPER KAHRAMAN!', `${this.hits} astronot`); audio.say('Süper kahraman!'); } return true; }
    if (this.hits >= this.goalCount) { this.finish(true, 'GALAKSİ KURTARILDI!'); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / 8));
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, st === 2 ? 'Kapsüller hızlandı!' : 'Kaçan kapsüller!'); audio.say(`Etap ${st}!`); audio.sfx.good(); }
    return true;
  }
  static bg() {
    return layer('targets-bg2', g => {
      g.fillStyle = lg(g, 0, 0, W, H, ['#03041a', '#070a26', '#02030f']); g.fillRect(0, 0, W, H);
      const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
      // bulutsu: yüzlerce yumuşak renkli bulut, koyu toz şeritleri
      for (let i = 0; i < 320; i++) { const u = rnd(), x = 100 + u * 1080 + (rnd() - .5) * 200, y = 360 + Math.sin(u * 5) * 160 + (rnd() - .5) * 220, r = 30 + rnd() * 110; const col = rnd() < .45 ? '170,60,200' : rnd() < .6 ? '40,120,220' : '230,80,140'; const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, `rgba(${col},${.04 + rnd() * .06})`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 50; i++) { const u = rnd(), x = 100 + u * 1080, y = 360 + Math.sin(u * 5 + .4) * 150 + (rnd() - .5) * 60; g.fillStyle = 'rgba(10,6,24,.12)'; g.beginPath(); g.ellipse(x, y, 60 + rnd() * 80, 8 + rnd() * 12, Math.cos(u * 5) * .5, 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 900; i++) { const s = rnd(); g.globalAlpha = .25 + rnd() * .7; circle(g, rnd() * W, rnd() * H, s < .95 ? .6 + s * .8 : 2, i % 9 ? '#ffffff' : '#ffe2a8'); }
      g.globalAlpha = 1; for (let i = 0; i < 12; i++) { const x = rnd() * W, y = 100 + rnd() * 600; const d = g.createRadialGradient(x, y, 0, x, y, 14); d.addColorStop(0, 'rgba(255,255,255,.9)'); d.addColorStop(1, 'rgba(160,200,255,0)'); g.fillStyle = d; g.fillRect(x - 14, y - 14, 28, 28); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 18, y); g.lineTo(x + 18, y); g.moveTo(x, y - 18); g.lineTo(x, y + 18); g.stroke(); }
      // gezegen: bantlı yüzey, atmosfer kenarı, gölgeli halka
      const px = 1110, py = 640, R = 160;
      g.save(); g.strokeStyle = 'rgba(255,215,168,.25)'; g.lineWidth = 16; g.beginPath(); g.ellipse(px, py, 250, 52, -.3, Math.PI, TAU); g.stroke(); g.restore();
      g.save(); g.beginPath(); g.arc(px, py, R, 0, TAU); g.clip();
      g.fillStyle = '#b2452f'; g.fillRect(px - R, py - R, R * 2, R * 2);
      for (let i = 0; i < 14; i++) { const y = py - R + i * 24 + rnd() * 8; g.fillStyle = ['rgba(255,190,130,.45)', 'rgba(120,30,20,.35)', 'rgba(230,140,90,.35)'][i % 3]; g.beginPath(); g.moveTo(px - R, y); for (let x = px - R; x <= px + R; x += 20) g.lineTo(x, y + Math.sin(x * .05 + i) * 5); g.lineTo(px + R, y + 18); g.lineTo(px - R, y + 18); g.fill(); }
      ellipse(g, px - 40, py + 30, 30, 16, 'rgba(255,220,180,.35)');
      const sh = g.createRadialGradient(px - 70, py - 70, 20, px, py, R * 1.1); sh.addColorStop(0, 'rgba(255,255,255,.2)'); sh.addColorStop(.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = sh; g.fillRect(px - R, py - R, R * 2, R * 2);
      g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,150,100,.35)'; g.lineWidth = 6; g.beginPath(); g.arc(px, py, R + 2, Math.PI * 1.05, Math.PI * 1.7); g.stroke(); g.restore();
      g.save(); g.strokeStyle = lg(g, px - 250, 0, px + 250, 0, ['rgba(255,215,168,.15)', 'rgba(255,225,190,.6)', 'rgba(255,215,168,.2)']); g.lineWidth = 16; g.beginPath(); g.ellipse(px, py, 250, 52, -.3, 0, Math.PI); g.stroke(); g.restore();
      // istasyon çerçevesi: metal paneller, perçinler, ışık şeritleri
      g.fillStyle = lg(g, 0, 0, 0, 92, ['#3a4260', '#1c2140', '#12162c']); g.fillRect(0, 0, W, 92);
      for (let x = 0; x < W; x += 80) { rrect(g, x + 4, 14, 72, 60, 8, lg(g, 0, 14, 0, 74, ['#2e365a', '#1a2040']), 'rgba(140,160,220,.45)', 1.5); for (const [rx, ry] of [[10, 20], [70, 20], [10, 68], [70, 68]]) circle(g, x + rx, ry, 2.2, '#8a96c0'); const c = x % 160 ? '#56f0ff' : '#ff6fd0'; glow(g, x + 40, 44, 22, c, .5); circle(g, x + 40, 44, 7, c); }
      g.fillStyle = lg(g, 0, 88, 0, 96, ['#56f0ff', 'rgba(86,240,255,0)']); g.fillRect(0, 88, W, 8);
      for (const side of [0, 1]) { const x = side ? W - 26 : 0; g.fillStyle = lg(g, x, 0, x + 26, 0, side ? ['#12162c', '#2a3152'] : ['#2a3152', '#12162c']); g.fillRect(x, 92, 26, H); for (let y = 120; y < H; y += 60) { glow(g, x + 13, y, 14, '#56f0ff', .4); circle(g, x + 13, y, 4, '#9af6ff'); } }
      vignette(g, .45, 300);
    });
  }
  drawPod(g, p, t, sc = 1) {
    const age = this.time - p.born, s = easeOutBack(clamp(age / .5, 0, 1)) * sc; if (s <= 0) return;
    const r = p.r * s, x = p.x, y = p.y + Math.sin(t * 2.4 + p.phase) * 5;
    glow(g, x, y, r * 2.1, p.color, .55 + .2 * Math.sin(t * 4 + p.phase));
    // yörünge halkası
    g.save(); g.strokeStyle = p.color + 'aa'; g.lineWidth = 3; g.setLineDash([10, 10]); g.lineDashOffset = -t * 40; g.beginPath(); g.ellipse(x, y, r * 1.45, r * 1.45, 0, 0, TAU); g.stroke(); g.restore();
    if (p.crystal) {
      g.save(); g.translate(x, y); g.rotate(Math.sin(t * 1.5 + p.phase) * .3);
      poly(g, [[0, -r * 1.05], [r * .62, -r * .2], [r * .4, r * .85], [-r * .4, r * .85], [-r * .62, -r * .2]], lg(g, -r, -r, r, r, ['#f6e2ff', '#c58bff', '#6b2bb8']), '#ffffff', 3);
      poly(g, [[0, -r * 1.05], [r * .2, -r * .2], [0, r * .85], [-r * .2, -r * .2]], 'rgba(255,255,255,.35)');
      g.restore(); return;
    }
    g.save(); g.translate(x, y); g.rotate(Math.atan2(p.vy, p.vx) * .15);
    // gövde
    circle(g, 0, 0, r, rg(g, -r * .3, -r * .35, 2, 0, 0, r, ['#ffffff', shade(p.color, .2), shade(p.color, -.45)]));
    circle(g, 0, 0, r * .62, rg(g, -r * .15, -r * .2, 2, 0, 0, r * .62, ['#c9f3ff', '#2a5a8a', '#0b1838']), '#ffffffcc', 3);
    // astronot
    circle(g, 0, r * .05, r * .3, '#ffffff'); ellipse(g, 0, r * .02, r * .2, r * .13, '#1b2240'); ellipse(g, -r * .06, -r * .02, r * .05, r * .03, '#9be7ff');
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t; circle(g, Math.cos(a) * r * .82, Math.sin(a) * r * .82, r * .06, i % 2 ? '#ffffff' : p.color); }
    ellipse(g, -r * .4, -r * .48, r * .16, r * .1, 'rgba(255,255,255,.7)', -.6);
    g.restore();
  }
  draw(g, t) {
    g.drawImage(Targets.bg(), 0, 0);
    // kayan yıldız akışı
    g.save(); g.globalAlpha = .5; for (let i = 0; i < 40; i++) { const x = (i * 331 + t * (30 + i % 5 * 20)) % W, y = 100 + (i * 173) % 600; g.fillStyle = '#ffffff'; g.fillRect(x, y, 2 + i % 3, 1.2); } g.restore();
    for (const p of this.pods) this.drawPod(g, p, t);
    for (const r of this.rescued) { const k = r.age / 1.4; g.save(); g.globalAlpha = 1 - k; const yy = r.y - k * 200; circle(g, r.x, yy, 20, '#fff'); ellipse(g, r.x, yy, 13, 9, '#1b2240'); text(g, '★', r.x + 30, yy - 20, 28, '#ffe680'); g.restore(); }
  }
  drawIcon(g, x, y, s, t) { this.drawPod(g, { x, y, r: s * .45, color: '#4dc5ff', born: -9, phase: 0, vx: 1, vy: 0 }, t); }
  drawTutorial(g, t, i, k) { const p = this.pods[0]; if (!p) return; const fx = p.x + (1 - Math.min(1, k * 2)) * 200, fy = p.y + 70; g.save(); g.globalAlpha = .9; ellipse(g, fx, fy, 24, 40, 'rgba(255,255,255,.85)'); g.restore(); }
}
register(Targets);
