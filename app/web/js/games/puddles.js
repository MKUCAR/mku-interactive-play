// Su Birikintisi — yağmurlu bir sokak. Islak asfaltta birikintiler var, yağmur damlaları halka halka düşer.
// Lastik ördek bir birikintide yüzüyor: o birikintiye zıpla! Su sıçrar, ördek başka birikintiye kaçar.
// Minik: her birikinti sayılır, ördek yavaş. Çocuk: ördekli birikinti. Yetişkin: iki ördek, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];
const SPOTS = [[260, 300], [560, 260], [880, 300], [1100, 440], [380, 520], [700, 480], [980, 620], [220, 640], [560, 660]];

function blob(g, p, k = 1) {
  g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 1 + .14 * Math.sin(a * 3 + p.seed) + .08 * Math.sin(a * 5 + p.seed * 2); const x = p.x + Math.cos(a) * p.rx * r * k, y = p.y + Math.sin(a) * p.ry * r * k; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath();
}
function duck(g, x, y, s, t, ph) {
  const bob = Math.sin(t * 3 + ph) * 3;
  g.save(); g.translate(x, y + bob); g.scale(s, s);
  ellipse(g, 0, 20, 40, 9, 'rgba(0,0,0,.25)');
  ellipse(g, 2, 6, 36, 22, rg(g, -8, -4, 2, 2, 6, 38, ['#fff4a0', '#ffd23a', '#d8a010']));
  g.beginPath(); g.moveTo(30, 0); g.quadraticCurveTo(48, -14, 40, -22); g.quadraticCurveTo(34, -4, 26, -6); g.fillStyle = '#f0b820'; g.fill();
  circle(g, -18, -20, 18, rg(g, -24, -26, 2, -18, -20, 19, ['#fff4a0', '#ffd23a', '#d8a010']));
  g.fillStyle = '#ff8a1a'; g.beginPath(); g.ellipse(-36, -16, 12, 5.5, -.15, 0, TAU); g.fill();
  circle(g, -22, -25, 4, '#1a1208'); circle(g, -23, -26.5, 1.4, '#ffffff');
  ellipse(g, -8, 4, 14, 8, 'rgba(255,255,255,.35)', -.3);
  g.restore();
}

export class Puddles extends Game {
  static meta = {
    id: 'puddles', title: 'Su Birikintisi', tagline: 'Yağmur yağdı! Ördeğin yüzdüğü birikintiye zıpla, şap diye sıçrasın!', category: 'Zıplama',
    color: '#6ab8f0', music: 'happy', bpm: 108,
    tutorial: [
      { text: 'Ördekli birikintiye zıpla!', say: 'Yağmur yağdı, her yer su birikintisi! Ördeğin yüzdüğü birikintiye zıpla!' },
      { text: 'Şap! Su sıçrasın', say: 'İki ayağınla zıpla, su şap diye sıçrasın!' },
    ],
  };
  setup() {
    this.goalCount = { toddler: 10, child: 15, adult: 22 }[this.profile];
    this.duration = this.profile === 'adult' ? 90 : 0; this.progressVisible = false;
    const n = { toddler: 5, child: 7, adult: 9 }[this.profile], S = { toddler: 1.25, child: 1.05, adult: .9 }[this.profile];
    const idx = [...SPOTS.keys()].sort(() => this.random() - .5).slice(0, n);
    this.puddles = idx.map((i, k) => ({ x: SPOTS[i][0] + (this.random() - .5) * 60, y: SPOTS[i][1] + (this.random() - .5) * 40, rx: (100 + this.random() * 30) * S, ry: (58 + this.random() * 18) * S, seed: this.random() * 9, ripples: [], wave: 0 }));
    this._bg = null; this.drops = []; this.q = []; this.ending = false; this.talkT = -9;
    this.ducks = [{ p: 0, x: 0, y: 0, ph: 0, hop: 1 }]; if (this.profile === 'adult') this.ducks.push({ p: 1, x: 0, y: 0, ph: 2, hop: 1 });
    for (const d of this.ducks) { d.p = this.ducks.indexOf(d) * 2 % this.puddles.length; const p = this.puddles[d.p]; d.x = p.x; d.y = p.y; }
    this.later(.4, () => audio.say(this.profile === 'toddler' ? 'Su birikintisine zıpla! Şap!' : 'Ördeğin olduğu birikintiye zıpla!', true));
  }
  get progress() { return this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} kez şap!`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  moveDuck(d) {
    const taken = this.ducks.map(o => o.p), feet = this.feet();
    const opts = this.puddles.map((p, i) => i).filter(i => !taken.includes(i) && !feet.some(f => Math.hypot(f.x - this.puddles[i].x, f.y - this.puddles[i].y) < 160));
    const all = opts.length ? opts : this.puddles.map((p, i) => i).filter(i => !taken.includes(i));
    d.from = { x: d.x, y: d.y }; d.p = all[Math.floor(this.random() * all.length)]; d.hop = 0;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    // yağmur: birikintilere düşen damla halkaları
    for (const p of this.puddles) { if (Math.random() < dt * 5) p.ripples.push({ x: (Math.random() - .5) * p.rx * 1.4, y: (Math.random() - .5) * p.ry * 1.3, t: 0, big: 0 }); for (const r of p.ripples) r.t += dt; p.ripples = p.ripples.filter(r => r.t < (r.big ? 1.6 : 1)); p.wave = Math.max(0, p.wave - dt); }
    const hopT = this.profile === 'toddler' ? 1.1 : this.profile === 'child' ? .8 : .6;
    for (const d of this.ducks) {
      const p = this.puddles[d.p];
      if (d.hop < 1) { d.hop = Math.min(1, d.hop + dt / hopT); const k = d.hop, e = k * k * (3 - 2 * k); d.x = d.from.x + (p.x - d.from.x) * e; d.y = d.from.y + (p.y - d.from.y) * e; }
      else { d.x = p.x + Math.sin(this.time * .7 + d.ph) * p.rx * .3; d.y = p.y + Math.cos(this.time * .9 + d.ph) * p.ry * .25; }
    }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  splash(p, ex, ey, big) {
    p.wave = 1; p.ripples.push({ x: ex - p.x, y: ey - p.y, t: 0, big: 1 });
    audio.sfx.splash(big ? 1.4 : .8);
    this.fx.burst(ex, ey, { n: big ? 34 : 14, colors: ['#e8f6ff', '#9ad0f0', '#6aa8d8', '#ffffff'], speed: big ? 420 : 240, life: .8, size: big ? 7 : 5, gravity: 900, dir: -Math.PI / 2, spread: 2.8 });
    this.fx.ring(ex, ey, 'rgba(220,240,255,.8)', 10, p.rx * 1.2, .6, 5);
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    const p = this.puddles.find(p => Math.hypot((ev.x - p.x) / (p.rx * 1.15 * tol), (ev.y - p.y) / (p.ry * 1.3 * tol)) < 1);
    if (!p) { audio.sfx.hop(); return true; }
    const d = this.ducks.find(d => this.puddles[d.p] === p && d.hop >= 1);
    if (!d && this.profile !== 'toddler') {
      this.splash(p, ev.x, ev.y, false); this.combo = 0;
      if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say('Şap! Ama ördek orada değil. Ördekli birikintiye zıpla!', true); }
      return true;
    }
    this.splash(p, ev.x, ev.y, true);
    this.hits++; this.combo++; const pts = 10 + Math.min(10, this.combo * 2); this.score += pts;
    this.fx.pop(ev.x, ev.y - 90, '+' + pts, '#ffffff', 42);
    if (d) { audio.sfx.animal('duck'); this.moveDuck(d); }
    if (this.hits >= this.goalCount) { this.ending = true; audio.say('Şapır şupur! Ördek de sen de sırılsıklam oldunuz! Harika!', true); this.later(2.6, () => this.finish(true, 'ŞAP ŞAP USTASI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goalCount / 3)));
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Ördek hızlanıyor!'); }
    const line = this.profile === 'toddler' ? `Şap! ${NUM[this.hits]}!` : this.hits % 5 === 0 ? `${NUM[this.hits] || this.hits} kez şap!` : ['Şap!', 'Şıp!', 'Vak vak, kaçtı!'][this.hits % 3];
    audio.say(line, true);
    return true;
  }

  bg() {
    if (this._bg) return this._bg;   // birikinti yerleri her oyunda değişir: arka plan oyun başına bir kez çizilir
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; this._bg = cv;
    return ((g) => {
      g.drawImage(bake('asphalt', W, H, { uA: [.36, .36, .38], uWear: .5, uCrack: .35 }, null, 15), 0, 0, W, H);
      g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(150,160,180)'; g.fillRect(0, 0, W, H); g.restore();
      // ıslaklık: yer yer parlak lekeler (gökyüzü yansıması)
      let sd = 17; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * H, rr = 60 + r() * 140; const d = g.createRadialGradient(x, y, 0, x, y, rr); d.addColorStop(0, 'rgba(170,190,220,.16)'); d.addColorStop(1, 'rgba(170,190,220,0)'); g.fillStyle = d; g.beginPath(); g.ellipse(x, y, rr, rr * .6, 0, 0, TAU); g.fill(); }
      // kaldırım kenarı (üst) ve yaya çizgileri
      const k = g.createLinearGradient(0, 0, 0, 130); k.addColorStop(0, '#8a8a8e'); k.addColorStop(.8, '#6a6a70'); k.addColorStop(1, '#3a3a40'); g.fillStyle = k; g.fillRect(0, 0, W, 128);
      for (let x = 0; x < W; x += 160) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 3, 128); }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 128, W, 8);
      for (let y = 190; y < H; y += 110) { g.fillStyle = 'rgba(235,235,225,.55)'; g.fillRect(40, y, 18, 64); }
      for (const p of this.puddles) {
        // birikinti: kenarı koyu ıslak, içi gökyüzü yansıması (bulutlu gri-mavi) + karşı kaldırım yansıması
        g.save(); blob(g, p, 1.12); g.fillStyle = 'rgba(10,12,18,.35)'; g.filter = 'blur(6px)'; g.fill(); g.restore();
        g.save(); blob(g, p, 1); g.clip();
        const s = g.createLinearGradient(0, p.y - p.ry, 0, p.y + p.ry); s.addColorStop(0, '#5a6a86'); s.addColorStop(.5, '#34405a'); s.addColorStop(1, '#1a2232'); g.fillStyle = s; g.fillRect(p.x - p.rx * 1.4, p.y - p.ry * 1.4, p.rx * 2.8, p.ry * 2.8);
        for (let i = 0; i < 5; i++) { const cx = p.x + (r() - .5) * p.rx * 1.6, cy = p.y - p.ry * .3 + (r() - .5) * p.ry; const c = g.createRadialGradient(cx, cy, 0, cx, cy, 50); c.addColorStop(0, 'rgba(200,214,236,.22)'); c.addColorStop(1, 'rgba(230,236,246,0)'); g.fillStyle = c; g.fillRect(cx - 60, cy - 40, 120, 80); }
        g.fillStyle = 'rgba(40,40,46,.5)'; g.fillRect(p.x - p.rx * 1.4, p.y + p.ry * .55, p.rx * 2.8, p.ry); // kenar gölgesi
        g.restore();
        g.save(); blob(g, p, 1); g.strokeStyle = 'rgba(20,22,30,.55)'; g.lineWidth = 3; g.stroke(); g.restore();
      }
      return cv;
    })(cv.getContext('2d'));
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H);
    for (const p of this.puddles) {
      g.save(); blob(g, p, 1); g.clip();
      if (p.wave > 0) { g.fillStyle = `rgba(200,220,245,${.25 * p.wave})`; g.fillRect(p.x - p.rx * 1.3, p.y - p.ry * 1.3, p.rx * 2.6, p.ry * 2.6); }
      for (const r of p.ripples) { const life = r.big ? 1.6 : 1, k = r.t / life; g.strokeStyle = `rgba(225,238,255,${(1 - k) * (r.big ? .8 : .5)})`; g.lineWidth = r.big ? 3 : 1.5;
        for (let j = 0; j < (r.big ? 3 : 1); j++) { const rr = (r.big ? 160 : 34) * k - j * 18; if (rr > 0) { g.beginPath(); g.ellipse(p.x + r.x, p.y + r.y, rr, rr * .55, 0, 0, TAU); g.stroke(); } } }
      g.restore();
    }
    for (const d of this.ducks) {
      const k = d.hop, air = k < 1 ? Math.sin(k * Math.PI) * 90 : 0;
      if (air > 2) ellipse(g, d.x, d.y + 18, 34, 8, 'rgba(0,0,0,.25)');
      if (this.profile !== 'adult') { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, d.x, d.y, 120, '#fff2a0', .12 + .06 * Math.sin(t * 4)); g.restore(); }
      duck(g, d.x, d.y - air, 1.05, t, d.ph);
    }
    // yağmur çizgileri
    g.save(); g.strokeStyle = 'rgba(210,225,245,.35)'; g.lineWidth = 1.4;
    for (let i = 0; i < 120; i++) { const x = (i * 97 + t * 260) % (W + 100) - 50, y = (i * 211 + t * 900) % (H + 60) - 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke(); }
    g.restore();
    vignette(g, .3, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#f2f8ff', '#cfe2f6']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#4a90d0', 5);
    g.save(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.fillStyle = rg(g, x0 + 50, y0 + 40, 4, x0 + 62, y0 + h / 2, 42, ['#b8d8f8', '#4a7ab8']); g.fill(); g.clip(); duck(g, x0 + 66, y0 + h / 2 + 8, .8, t, 0); g.restore();
    text(g, 'ŞAP DİYE ZIPLA', 702, y0 + 38, 28, '#143a62', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goalCount}`, 702, y0 + 78, 30, '#3a6aa8', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { const p = { x, y: y + s * .2, rx: s * 1.1, ry: s * .6, seed: 1 }; g.save(); blob(g, p, 1); g.fillStyle = lg(g, 0, y - s, 0, y + s, ['#9aa8c0', '#3a4660']); g.fill(); g.restore(); duck(g, x, y + s * .1, s / 70, t, 0); }
}
register(Puddles);
