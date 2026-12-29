// Ateşböceği Gecesi — ay ışığında bir çayır. Ateşböcekleri yanıp sönerek süzülür; yanındaki yere bas,
// ateşböceği kavanoza uçar ve kavanoz her yakalanan ile daha çok parlar.
// Minik: yavaş, hep yanan ateşböcekleri, geniş yakalama alanı, sesli sayma.
// Çocuk: 2. etaptan sonra yanıp sönerler, yalnız yanarken yakalanır; altın ateşböceği bonus.
// Yetişkin: hızlı, kısa yanma, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, star, vignette } from '../core/gfx.js';
import { bake } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];
const JAR = { x: 1150, y: 600 };

function bug(g, x, y, s, lit, t, gold) {
  const col = gold ? '#ffd84a' : '#c8ff6a';
  if (lit > .02) {
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, x, y + 4 * s, 70 * s, gold ? '#ffb020' : '#9aff3a', .35 * lit);
    glow(g, x, y + 4 * s, 22 * s, '#f8ffc0', .9 * lit);
    g.restore();
  }
  g.save(); g.translate(x, y); g.scale(s, s);
  const fl = Math.sin(t * 40 + x) * .5;
  g.fillStyle = 'rgba(220,235,255,.35)'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 8, -6, 10, 4, k * (.5 + fl), 0, TAU); g.fill(); }
  ellipse(g, 0, -3, 5, 8, '#2a2418'); ellipse(g, 0, 6, 5.5, 6, lit > .1 ? col : '#5a6a3a'); circle(g, 0, -10, 3.4, '#3a1a10');
  g.restore();
}

export class Fireflies extends Game {
  static meta = {
    id: 'fireflies', title: 'Ateşböceği Gecesi', tagline: 'Ay ışığında ateşböceklerini yakala, kavanozu ışıl ışıl yap!', category: 'Refleks',
    color: '#c8ff6a', music: 'calm', bpm: 84,
    tutorial: [
      { text: 'Ateşböceğinin yanına bas!', say: 'Gece oldu, ateşböcekleri çıktı. Bir ateşböceğinin yanına bas, kavanoza uçsun!' },
      { text: 'Kavanozu parlat', say: 'Ne kadar çok ateşböceği toplarsan kavanoz o kadar parlar!' },
    ],
  };
  setup() {
    this.goalCount = { toddler: 10, child: 18, adult: 26 }[this.profile];
    this.duration = this.profile === 'adult' ? 90 : 0; this.progressVisible = false;
    this.R = { toddler: 130, child: 100, adult: 80 }[this.profile] * 1;
    this.bugs = []; this.flying = []; this.q = []; this.ending = false; this.talkT = -9;
    this.max = { toddler: 6, child: 8, adult: 10 }[this.profile];
    for (let i = 0; i < this.max; i++) this.spawn(true);
    this.later(.4, () => audio.say(this.profile === 'toddler' ? 'Ateşböceklerini yakala! Yanına bas!' : 'Ateşböceklerini yakala, kavanozu doldur!', true));
  }
  get progress() { return this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} ateşböceği toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  get blinking() { return this.profile === 'adult' || (this.profile === 'child' && this.stage >= 2); }
  spawn(first) {
    const sp = { toddler: 40, child: 65, adult: 100 }[this.profile] * (1 + (this.stage - 1) * .15);
    this.bugs.push({ x: 150 + this.random() * 900, y: 200 + this.random() * 440, vx: 0, vy: 0, sp, ph: this.random() * 9, per: 2 + this.random() * 1.5, lit: 1, gold: !first && this.profile !== 'toddler' && this.random() < .12, born: this.time, wx: this.random() * 9, wy: this.random() * 9 });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const feet = this.feet();
    for (const b of this.bugs) {
      // yumuşak gezinme (iki sinüs) + ayağa çok yaklaşınca hafif kaçma (yetişkin)
      const ax = Math.sin(this.time * .7 + b.wx) + .6 * Math.sin(this.time * 1.9 + b.wy), ay = Math.cos(this.time * .6 + b.wy) + .6 * Math.sin(this.time * 1.4 + b.wx);
      b.vx += (ax * b.sp - b.vx) * dt * 1.5; b.vy += (ay * b.sp * .7 - b.vy) * dt * 1.5;
      if (this.profile === 'adult') for (const f of feet) { const d = Math.hypot(b.x - f.x, b.y - f.y); if (d < 140) { b.vx += (b.x - f.x) / d * 160 * dt; b.vy += (b.y - f.y) / d * 160 * dt; } }
      b.x = clamp(b.x + b.vx * dt, 90, W - 220); b.y = clamp(b.y + b.vy * dt, 170, H - 60);
      if (this.blinking) { const ph = ((this.time + b.ph) % b.per) / b.per, on = this.profile === 'adult' ? .45 : .6; b.lit = ph < on ? Math.min(1, Math.sin(ph / on * Math.PI) * 2) : 0; } else b.lit = .75 + .25 * Math.sin(this.time * 3 + b.ph);
    }
    for (const f of this.flying) f.t += dt;
    this.flying = this.flying.filter(f => f.t < 1);
    if (this.bugs.length < this.max && !this.ending && Math.random() < dt * 1.5) this.spawn();
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const R = this.R * (ev.source === 'camera' ? 1.25 : 1);
    let best = null, bd = 1e9; for (const b of this.bugs) { const d = Math.hypot(ev.x - b.x, ev.y - b.y); if (d < R && d < bd) { bd = d; best = b; } }
    if (!best) { this.fx.burst(ev.x, ev.y, { n: 6, colors: ['#3a5a2a', '#6a8a4a'], speed: 90, life: .4, size: 4, gravity: 200 }); return true; }
    if (best.lit < .25) { // sönükken kaçar
      best.vx += (best.x - ev.x) * 3; best.vy += (best.y - ev.y) * 3; audio.sfx.soft();
      if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say('Işığı yanarken yakala!', true); }
      return true;
    }
    this.catch(best);
    return true;
  }
  catch(b) {
    this.bugs.splice(this.bugs.indexOf(b), 1); this.hits++; this.combo++;
    const pts = (b.gold ? 30 : 10) + Math.min(10, this.combo); this.score += pts;
    this.flying.push({ x0: b.x, y0: b.y, t: 0, gold: b.gold });
    audio.sfx.pop(1.6); if (b.gold) audio.sfx.coin(1.3);
    this.fx.sparkle(b.x, b.y, b.gold ? '#ffe27a' : '#d8ff8a', 14); this.fx.pop(b.x, b.y - 50, '+' + pts, '#f8ffc0', 40);
    if (this.hits >= this.goalCount) { this.ending = true; audio.say('Kavanoz ışıl ışıl oldu! Gece lambamız hazır!', true); this.later(2.6, () => this.finish(true, 'IŞIK AVCISI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goalCount / 3)));
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, this.blinking ? 'Ateşböcekleri yanıp sönüyor!' : 'Daha çok ateşböceği!'); }
    const line = b.gold ? 'Altın ateşböceği! Süper!' : this.profile === 'toddler' ? `${NUM[this.hits]}! Yakaladın!` : this.hits % 5 === 0 ? `${NUM[this.hits] || this.hits} ateşböceği!` : null;
    if (line) audio.say(line, true);
  }

  bg() {
    return layer('fireflies-bg', g => {
      g.drawImage(bake('grass', W, H, { uA: [.06, .14, .07], uB: [.2, .34, .18], uSoil: [.08, .07, .05], uStripe: 0, uStripeW: 160, uDry: .1, uDensity: 1.2 }, null, 71), 0, 0, W, H);
      // ay ışığı: soğuk mavi ton, sol üstten parlak, köşelere koyulaşan
      g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(70,96,150)'; g.fillRect(0, 0, W, H); g.restore();
      const m = g.createRadialGradient(260, 120, 40, 260, 120, 900); m.addColorStop(0, 'rgba(170,200,255,.28)'); m.addColorStop(1, 'rgba(0,0,20,0)'); g.fillStyle = m; g.fillRect(0, 0, W, H);
      // ağaç gölgeleri (ay ışığıyla düşen) ve çiçekler
      g.globalAlpha = .55; g.drawImage(bake('leafshade', W, H, {}, null, 81), 0, 0, W, H); g.globalAlpha = 1;
      let sd = 21; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 70; i++) { const x = r() * W, y = 150 + r() * (H - 150); for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; ellipse(g, x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2.6, 1.3, 'rgba(170,185,230,.16)', a); } circle(g, x, y, 1.2, 'rgba(255,240,180,.22)'); }
      // kenarlarda koyu ağaç gölgeleri (çayırı çerçeveler)
      for (const [x, y, r] of [[0, 0, 420], [W, 60, 380], [0, H, 360], [W * .55, -80, 300]]) { const d = g.createRadialGradient(x, y, r * .3, x, y, r); d.addColorStop(0, 'rgba(0,4,10,.75)'); d.addColorStop(1, 'rgba(0,4,10,0)'); g.fillStyle = d; g.fillRect(0, 0, W, H); }
      // kavanoz yeri: taş üstünde
      ellipse(g, JAR.x, JAR.y + 62, 90, 26, 'rgba(0,0,0,.45)');
    });
  }
  jar(g, t) {
    const n = this.hits, k = clamp(n / this.goalCount, 0, 1), x = JAR.x, y = JAR.y;
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y + 10, 140 + 120 * k, '#b8ff5a', .08 + .35 * k); g.restore();
    rrect(g, x - 52, y - 50, 104, 110, 26, 'rgba(160,200,220,.18)', 'rgba(220,240,255,.6)', 3);
    for (let i = 0; i < Math.min(n, 30); i++) { const a = i * 2.4 + t * .6, rr = 10 + (i * 7) % 30; const bx = x + Math.cos(a) * rr, by = y + 10 + Math.sin(a * 1.3) * 28; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, bx, by, 16, '#d8ff8a', .5 + .3 * Math.sin(t * 4 + i)); g.restore(); }
    rrect(g, x - 44, y - 66, 88, 20, 6, lg(g, x - 44, 0, x + 44, 0, ['#8a6a3a', '#c8a060', '#7a5a2a']));
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 40, y - 40, 8, 80);
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H);
    // uzak, yakalanamayan küçük ateşböcekleri (atmosfer)
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) { const x = (i * 337 + Math.sin(t * .3 + i) * 60) % W, y = 170 + (i * 151) % 520 + Math.cos(t * .4 + i * 2) * 30, a = Math.max(0, Math.sin(t * 1.3 + i * 1.7)); if (a > .05) glow(g, x, y, 10, '#c8ff6a', .5 * a); }
    g.restore();
    this.jar(g, t);
    for (const b of this.bugs) { const k = clamp((this.time - b.born) / .6, 0, 1); bug(g, b.x, b.y, 1.15, b.lit * k, t, b.gold); if (this.profile === 'toddler' && b.lit > .5) { g.save(); g.strokeStyle = 'rgba(220,255,160,.25)'; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, 60 + Math.sin(t * 3 + b.ph) * 6, 0, TAU); g.stroke(); g.restore(); } }
    for (const f of this.flying) { const k = f.t, e = k * k * (3 - 2 * k), x = f.x0 + (JAR.x - f.x0) * e, y = f.y0 + (JAR.y - f.y0) * e - Math.sin(k * Math.PI) * 120; bug(g, x, y, 1.1 - k * .5, 1, t, f.gold); }
    vignette(g, .45, 360);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#1e2a48', '#141c34']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#b8ff5a', 4);
    bug(g, x0 + 62, y0 + h / 2, 1.5, .8 + .2 * Math.sin(t * 3), t, false);
    text(g, 'ATEŞBÖCEĞİ TOPLA', 702, y0 + 38, 27, '#e8ffc8', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goalCount}`, 702, y0 + 78, 30, '#b8ff5a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { g.save(); g.fillStyle = '#142038'; g.beginPath(); g.arc(x, y, s * 1.2, 0, TAU); g.fill(); g.restore(); bug(g, x - s * .3, y, s / 40, 1, t, false); bug(g, x + s * .5, y - s * .4, s / 70, .7, t, false); }
}
register(Fireflies);
