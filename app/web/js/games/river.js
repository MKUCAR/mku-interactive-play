// Dere Geçidi — akan dere (gerçek zamanlı su; dalgalar akıntıyla sürüklenir), yosunlu basamak taşları.
// Taşlara basarak karşı kıyıya geç; suya basınca şıpırtıyla sıçrar, halkalar akıntıyla gider.
// Her geçişte taşlar yeniden dizilir. Altın yıldızlı taş bonus; kurbağalı taş sürpriz yapar.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, star, shade, arrow, vignette } from '../core/gfx.js';
import { bake, softShadow, Water, depthMap } from '../core/realism.js';
import { drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const xl = y => 335 + 26 * Math.sin(y * .010 + 1) + 12 * Math.sin(y * .027);
const xr = y => 945 + 24 * Math.sin(y * .012 + 2.5) + 10 * Math.sin(y * .031);
const FLOW = 62;   // px/sn (oyun koordinatında aşağı)

let FOAM = null;   // köpük lekesi (bir kez üretilir)
function foamSprite() {
  if (FOAM) return FOAM;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(250,254,255,1)'); gr.addColorStop(.3, 'rgba(240,250,255,.62)'); gr.addColorStop(.66, 'rgba(228,244,252,.16)'); gr.addColorStop(1, 'rgba(228,244,252,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return (FOAM = c);
}

export class River extends Game {
  static meta = {
    id: 'river', title: 'Dere Geçidi', tagline: 'Akan derede taştan taşa zıpla, karşı kıyıya geç! Suya basarsan şıpır!', category: 'Zıplama',
    color: '#4ab8e8', music: 'calm', bpm: 88,
    tutorial: [
      { text: 'Taşlara basarak karşıya geç!', say: 'Taşlara basarak derenin karşısına geç!' },
      { text: 'Suya basarsan ıslanırsın.', say: 'Suya basarsan şıpır diye ıslanırsın. Taştan taşa zıpla!' },
    ],
  };
  setup() {
    this.goalCount = { toddler: 6, child: 6, adult: 8 }[this.profile]; this.crossings = 0; this.progressVisible = false;
    this.duration = this.profile === 'adult' ? 150 : 0;
    this.ending = false; this.side = 0; this.stonesHit = new Set(); this.splashes = 0; this.q = []; this.talkT = -9;
    this.water = new Water({ flow: [0, FLOW], deep: [.05, .26, .3], shallow: [.32, .56, .5], skyA: [.56, .72, .82], skyB: [.9, .96, 1], murk: .45, caus: .55, wind: .5, refract: 30, damp: .982 });
    this.floaters = Array.from({ length: 7 }, (_, i) => ({ x: 0, y: this.random() * H, r: this.random() * TAU, kind: i % 3, s: .8 + this.random() * .5, seed: this.random() }));
    for (const f of this.floaters) f.x = xl(f.y) + 60 + this.random() * (xr(f.y) - xl(f.y) - 120);
    this.fish = Array.from({ length: 3 }, (_, i) => ({ x: 480 + i * 160, y: 300 + i * 120, a: -Math.PI / 2, dart: 0, ph: i * 2 }));
    this.jump = null; this.frogT = -9;
    this.layout(true);
    this.later(.8, () => audio.say(this.profile === 'toddler' ? 'Taşlara bas, karşıya geç! Suya basınca şıpır olur!' : 'Taşlara basarak karşıya geç!', true));
  }
  dispose() { this.water?.dispose(); }
  get progress() { return this.crossings / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.crossings} kez karşıya geçildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  // Taşları diz: soldan sağa zikzak yol + birkaç süs taşı
  layout(initial = false) {
    const n = { toddler: 3, child: 4, adult: 5 }[this.profile], R = { toddler: 80, child: 66, adult: 56 }[this.profile];
    const old = this.stones || []; this.stones = [];
    let y = 260 + this.random() * 320;
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1), yy = clamp(y, 230, 640), x = xl(yy) + 40 + t * (xr(yy) - xl(yy) - 80);
      this.stones.push({ x, y: yy, r: R * (.92 + this.random() * .16), seed: 1 + Math.floor(this.random() * 9), path: true, born: initial ? -9 : this.time + i * .15, bob: 0 });
      y += (this.random() - .5) * 260;
    }
    const gold = this.stones[1 + Math.floor(this.random() * (n - 1))]; if (gold) gold.gold = true;
    for (let k = 0; k < 2; k++) { for (let tries = 0; tries < 20; tries++) { const yy = 220 + this.random() * 440, x = xl(yy) + 60 + this.random() * (xr(yy) - xl(yy) - 120); if (this.stones.every(s => Math.hypot(s.x - x, s.y - yy) > s.r + R + 40)) { this.stones.push({ x, y: yy, r: R * .8, seed: 2 + k * 3, path: false, frog: k === 0 && this.profile !== 'adult', born: initial ? -9 : this.time + .6, bob: 0 }); break; } } }
    this.sinking = old.map(s => ({ ...s, sinkAt: this.time }));
    this.stonesHit.clear(); this.splashes = 0;
  }
  where(x, y, tol) {
    for (const s of this.stones) if (this.time >= s.born && Math.hypot(x - s.x, y - s.y) < s.r * tol) return { kind: 'stone', s };
    if (x < xl(y) - 6) return { kind: 'bank', side: 0 };
    if (x > xr(y) + 6) return { kind: 'bank', side: 1 };
    return { kind: 'water' };
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;   // hedefe ulaşıldı: bitiş ekranı gelene kadar yeni puan/söz yok
    const w = this.where(ev.x, ev.y, ev.source === 'camera' ? 1.2 : 1);
    if (w.kind === 'stone') {
      const s = w.s; s.bob = 1; audio.sfx.hop(this.stonesHit.size + 1); this.water.disturb(s.x, s.y, s.r * 1.15, .35);
      if (s.frog && this.time - this.frogT > 3) { this.frogT = this.time; s.frog = false; this.jump = { x0: s.x, y0: s.y, x1: s.x + (s.x < 640 ? 160 : -160), y1: s.y + 60, t: 0 }; audio.sfx.animal('frog'); }
      if (!this.stonesHit.has(s)) { this.stonesHit.add(s); this.hits++; this.combo++; this.score += 5 + Math.min(10, this.combo); this.fx.pop(s.x, s.y - s.r - 20, '+5', '#ffffff', 36); }
      if (s.gold) { s.gold = false; this.score += 15; audio.sfx.coin(1.2); this.fx.sparkle(s.x, s.y, '#ffe680', 22); this.fx.pop(s.x, s.y - s.r - 50, 'YILDIZ +15', '#ffe680', 40); }
      return true;
    }
    if (w.kind === 'water') {
      this.water.disturb(ev.x, ev.y, 36, 1.9, 1.1); audio.sfx.splash(1.1); this.splashes++;
      this.fx.burst(ev.x, ev.y, { n: 26, colors: ['#eafcff', '#bfefff', '#ffffff'], speed: 420, life: .7, size: 6, gravity: 700, dir: -Math.PI / 2, spread: 2.6 });
      if (this.profile !== 'toddler') { this.combo = 0; this.score = Math.max(0, this.score - 3); }
      if (this.time - this.talkT > 2.6) { this.talkT = this.time; audio.say(this.profile === 'toddler' ? (this.random() < .5 ? 'Şıpır şıpır!' : 'Şıpır! Su soğuk mu?') : 'Şıpır! Taşlara bas.', true); }
      return true;
    }
    if (w.kind === 'bank' && w.side !== this.side) {
      // çocuk en az 1, yetişkin en az 2 taşa basarak geçmeli; Minik her geçişte kazanır
      const need = { toddler: 0, child: 1, adult: 2 }[this.profile];
      if (this.stonesHit.size >= need) this.crossed();
      else if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.sfx.soft(); audio.say(need === 1 ? 'Taşlara basmadan olmaz! Taştan taşa zıplayarak geç.' : 'En az iki taşa basarak geç!', true); }
    }
    return true;
  }
  crossed() {
    const n = this.stonesHit.size;
    this.crossings++; this.side = 1 - this.side;
    const pts = 20 + n * 5 - this.splashes * 3; this.score += Math.max(5, pts);
    audio.sfx.good(); this.fx.confetti(this.side ? 1120 : 160, 420, ['#7ad8ff', '#ffe680', '#9aff8a', '#ffffff'], 50);
    if (this.crossings >= this.goalCount) { this.ending = true; audio.say('Harika! Dereyi defalarca geçtin!', true); this.later(2.2, () => this.finish(true, 'DERE KAHRAMANI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.crossings / (this.goalCount / 3))); if (st !== this.stage) { this.stage = st; this.water.flow[1] = FLOW * (1 + (st - 1) * .25); }
    const dry = ['Kuru kuru geçtin! Şimdi geri dön.', 'Süper! Ayakların hiç ıslanmadı. Geri dön!', 'Harika zıpladın! Şimdi öbür kıyıya.'], wet = ['Karşıya geçtin! Şimdi geri dön.', 'Geçtin! Şıpır şıpır ama olsun. Geri dön!'];
    audio.say(this.splashes === 0 ? dry[this.crossings % dry.length] : wet[this.crossings % wet.length], true);
    this.layout();
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.sim(dt);
    if (this.duration && this.time >= this.duration) this.finish(this.crossings >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  sim(dt) {
    const fl = this.water.flow[1];
    // taşların akıntıya karşı küçük dalga izi (iz suyu)
    for (const s of [...this.stones, ...(this.sinking || [])]) {
      s.bob = Math.max(0, s.bob - dt * 3); s.foam ||= [];
      const live = this.time - s.born > .5 && !s.sinkAt;
      if (live && Math.random() < dt * 9) this.water.disturb(s.x + (Math.random() - .5) * s.r, s.y - s.r * .75, s.r * .35, .08, .15);
      // köpük: taşın akıntıya bakan yüzünde birikir, iki yandan sarar, arkada iz olarak sürüklenir
      s.fAcc = (s.fAcc || 0) + (live ? dt * 70 * s.r / 66 * (fl / FLOW) : 0);
      while (s.fAcc > 1) { s.fAcc--; const side = Math.random() < .5 ? -1 : 1; s.foam.push({ th: -Math.PI / 2 + side * Math.random() * .55, side, rr: s.r * (.94 + Math.random() * .2) + 2, sz: 1.4 + Math.random() * 3.6, age: 0, life: 1.4 + Math.random() * 1.8, free: false, x: s.x, y: s.y - s.r, w: .8 + Math.random() * .6 }); }
      for (const p of s.foam) {
        p.age += dt;
        if (!p.free) { p.rr += dt * 5; p.th += p.side * dt * 1.5 * p.w; p.x = s.x + Math.cos(p.th) * p.rr; p.y = s.y + Math.sin(p.th) * p.rr; if (Math.abs(p.th + Math.PI / 2) > Math.PI * .56) p.free = true; }
        else { p.y += fl * dt * (1 + p.w * .2); p.x += p.side * dt * 10 * p.w + Math.sin(p.age * 5 + p.w * 9) * dt * 8; }
      }
      s.foam = s.foam.filter(p => p.age < p.life);
    }
    this.sinking = (this.sinking || []).filter(s => this.time - s.sinkAt < 1);
    for (const f of this.floaters) { f.y += fl * dt * (.9 + f.seed * .3); f.r += dt * .3 * (f.seed - .5); f.x += Math.sin(this.time * .6 + f.seed * 9) * dt * 6;
      for (const s of this.stones) { const d = Math.hypot(f.x - s.x, f.y - s.y); if (d < s.r + 14) { f.x += (f.x - s.x) / d * 40 * dt * 3; } }
      if (f.y > H + 40) { f.y = -40; f.x = xl(0) + 70 + Math.random() * (xr(0) - xl(0) - 140); } }
    for (const f of this.fish) { f.ph += dt * 6; f.dart = Math.max(0, f.dart - dt); f.y += (f.dart > 0 ? -160 : -fl * .02 + Math.sin(this.time + f.ph) * 4) * dt; if (f.y < 180) f.y = 660; if (this.random() < dt * .1) f.dart = .4; f.x = clamp(f.x + Math.sin(this.time * .5 + f.ph) * dt * 10, xl(f.y) + 70, xr(f.y) - 70); }
    if (this.jump) { this.jump.t += dt / .7; if (this.jump.t >= 1) { this.water.disturb(this.jump.x1, this.jump.y1, 30, 1.2, .8); audio.sfx.splash(.6); this.jump = null; } }
    this.water.step(dt);
  }
  idle(dt) { this.sim(dt); }

  // ---------------------------------------------------------------- çizim
  static banks() {
    return layer('river-banks', g => {
      g.drawImage(bake('grass', W, H, { uA: [.15, .35, .1], uB: [.44, .66, .22], uSoil: [.2, .16, .1], uStripe: 0, uStripeW: 160, uDry: .3, uDensity: 1 }, null, 17), 0, 0, W, H);
      const riv = new Path2D(); riv.moveTo(xl(-20), -20); for (let y = -20; y <= H + 20; y += 10) riv.lineTo(xl(y), y); for (let y = H + 20; y >= -20; y -= 10) riv.lineTo(xr(y), y); riv.closePath();
      // ıslak kum / çamur kıyı bandı
      const sand = bake('sand', W, H, { uA: [.66, .58, .44], uB: [.42, .36, .27], uRipple: .3, uWet: .5, uRipDir: 1.5 }, null, 2);
      g.save(); g.lineWidth = 70; g.strokeStyle = '#000'; const m = new Path2D(); m.addPath(riv); g.filter = 'blur(6px)'; g.globalCompositeOperation = 'destination-out'; g.stroke(m); g.restore();
      g.save(); g.globalCompositeOperation = 'destination-over'; g.drawImage(sand, 0, 0, W, H); g.restore();
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(riv); g.restore();
      // kıyı taşları
      for (let i = 0; i < 40; i++) { const y = -10 + i * 19 + (i * 7 % 9), left = i % 2 === 0, x = left ? xl(y) - 8 - (i * 13 % 16) : xr(y) + 8 + (i * 11 % 16), sz = 22 + (i * 17 % 4) * 7;
        const r = bake('rock', 90, 90, { uA: [.34, .32, .29], uB: [.6, .58, .53], uMoss: .6, uWet: .8, uHot: 0, uFlat: .75, uRough: 1 }, null, 40 + i % 8); softShadow(g, x, y, sz * .5, sz * .4, .3, 4, 5); g.drawImage(r, x - sz / 2, y - sz / 2, sz, sz * .85); }
      // sazlar ve çiçekler
      for (let i = 0; i < 60; i++) { const left = i % 2 === 0, y = 20 + (i * 53 % 680), x = left ? xl(y) - 40 - (i * 29 % 120) : xr(y) + 40 + (i * 31 % 120), l = 30 + (i * 13 % 30), a = -1.7 + ((i * 7) % 9 - 4) * .08;
        g.strokeStyle = i % 3 ? '#4a7a2a' : '#6a9a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 5, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
        if (i % 5 === 0) { g.fillStyle = '#5a3a1a'; g.beginPath(); g.ellipse(x + Math.cos(a) * l, y + Math.sin(a) * l, 3.5, 9, a + Math.PI / 2, 0, TAU); g.fill(); } }
      // kıyı varış yerleri: tahta iskele
      for (const [x, y, d] of [[150, 420, 1], [1130, 420, -1]]) { softShadow(g, x, y, 90, 70, .3, 8, 10); for (let k = 0; k < 5; k++) { const py = y - 80 + k * 34; const wd = g.createLinearGradient(0, py, 0, py + 30); wd.addColorStop(0, '#b08050'); wd.addColorStop(1, '#7a5030'); rrect(g, x - 80, py, 160, 30, 4, wd); g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = 1; for (let q = 0; q < 3; q++) { g.beginPath(); g.moveTo(x - 76, py + 8 + q * 7); g.bezierCurveTo(x - 20, py + 5 + q * 8, x + 20, py + 11 + q * 6, x + 76, py + 8 + q * 7); g.stroke(); } circle(g, x - 70, py + 15, 2.5, '#3a2a1a'); circle(g, x + 70, py + 15, 2.5, '#3a2a1a'); } }
      g.globalAlpha = .28; g.globalCompositeOperation = 'source-atop'; g.drawImage(bake('leafshade', W, H, {}, null, 12), 0, 0, W, H);
    });
  }
  prep() {
    if (this.under) return;
    this.bedTex = bake('pebbles', W, H, { uSand: [.58, .52, .4], uStretch: .6, uSize: 24, uAlgae: .5, uFill: .86 }, null, 9);
    this.depth = depthMap((x, y) => { const a = xl(y), b = xr(y); if (x < a || x > b) return 0; return Math.pow(Math.sin(Math.PI * (x - a) / (b - a)), .7) * .9; });
    this.under = document.createElement('canvas'); this.under.width = W; this.under.height = H;
  }
  draw(g, t) {
    this.prep();
    const u = this.under.getContext('2d'); u.drawImage(this.bedTex, 0, 0, W, H);
    // dere balıkları (alabalık gölgeleri)
    for (const f of this.fish) { u.save(); u.translate(f.x, f.y); u.rotate(f.a + Math.PI / 2 + Math.sin(f.ph) * .12); const d = u.createLinearGradient(-10, 0, 10, 0); d.addColorStop(0, 'rgba(50,58,40,.85)'); d.addColorStop(.5, 'rgba(110,118,80,.9)'); d.addColorStop(1, 'rgba(50,58,40,.85)'); u.fillStyle = d; u.beginPath(); u.ellipse(0, 0, 9, 30, 0, 0, TAU); u.fill(); u.beginPath(); u.moveTo(0, 26); u.lineTo(-10 + Math.sin(f.ph * 2) * 3, 44); u.lineTo(10 + Math.sin(f.ph * 2) * 3, 44); u.closePath(); u.fill(); u.restore(); }
    const wc = this.water.render(this.under, this.depth, t);
    if (wc) g.drawImage(wc, 0, 0, W, H); else { g.drawImage(this.under, 0, 0); g.fillStyle = 'rgba(40,120,150,.35)'; g.fillRect(0, 0, W, H); }
    // yüzen yapraklar ve dallar
    for (const f of this.floaters) { g.save(); g.translate(f.x, f.y); g.rotate(f.r); softShadow(g, 0, 0, 12 * f.s, 7 * f.s, .2, 5, 6); const c = ['#c8742a', '#7a9a2a', '#8a5a2a'][f.kind]; if (f.kind === 2) { g.strokeStyle = c; g.lineWidth = 4 * f.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18 * f.s, 0); g.lineTo(18 * f.s, 2); g.moveTo(4, 1); g.lineTo(12, -8); g.stroke(); } else { const d = g.createLinearGradient(-14, 0, 14, 0); d.addColorStop(0, c); d.addColorStop(1, shade(c, -.35)); g.fillStyle = d; g.beginPath(); g.moveTo(-14 * f.s, 0); g.quadraticCurveTo(0, -9 * f.s, 14 * f.s, 0); g.quadraticCurveTo(0, 9 * f.s, -14 * f.s, 0); g.fill(); } g.restore(); }
    g.drawImage(River.banks(), 0, 0, W, H);
    // taşlar + köpük
    for (const s of this.sinking || []) this.drawStone(g, s, t, 1 - (this.time - s.sinkAt));
    for (const s of this.stones) { const k = clamp((this.time - s.born) / .5, 0, 1); if (k > 0) this.drawStone(g, s, t, k); }
    if (this.jump) { const j = this.jump, k = j.t, x = j.x0 + (j.x1 - j.x0) * k, y = j.y0 + (j.y1 - j.y0) * k - Math.sin(k * Math.PI) * 90; drawAnimal(g, { id: 'frog', moving: false, dir: j.x1 > j.x0 ? 1 : -1 }, x, y, .55, t, 0); }
    vignette(g, .22, 380);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawStone(g, s, t, k) {
    const r = s.r * (.4 + .6 * k), sink = s.bob * 4;
    // köpük halkası: akıntıya karşı (üst) yoğun, altta V iz
    glow(g, s.x, s.y - r * .78, r * .75, '#f4fcff', .22 * k);
    // köpük: yumuşak, üst üste binen yarı saydam lekeler (taşı saran bant) + akıntıda uzayıp dağılan iz + ince kabarcıklar
    if (s.foam?.length) { const sp = foamSprite(); g.save(); g.fillStyle = '#ffffff';
      for (const p of s.foam) { const life = p.age / p.life, a = (1 - life) * k; if (a <= .02) continue;
        if (!p.free) { const R = p.sz * 2.3; g.globalAlpha = a * .62; g.drawImage(sp, p.x - R, p.y - R, R * 2, R * 2); }
        else { const R = p.sz * (1.8 + life * 2.4); g.globalAlpha = a * .36; g.drawImage(sp, p.x - R * .8, p.y - R * 1.7, R * 1.6, R * 3.4); }
        if (p.w > 1.05) { g.globalAlpha = a * .75; g.fillRect(p.x - .8, p.y - .8, 1.6, 1.6); } }
      g.restore(); }
    softShadow(g, s.x, s.y + 4, r * .95, r * .8, .32 * k, 6, 9);
    const tex = bake('rock', 160, 160, { uA: [.33, .32, .29], uB: [.62, .6, .54], uMoss: .75, uWet: .9, uHot: 0, uFlat: .85, uRough: 1, uDome: .34 }, null, 60 + s.seed);
    g.save(); g.globalAlpha = k; g.drawImage(tex, s.x - r * 1.08, s.y - r * 1.0 + sink, r * 2.16, r * 2.0); g.restore();
    if (s.gold && k >= 1) { glow(g, s.x, s.y, r * 1.1, '#ffe27a', .5 + .2 * Math.sin(t * 5)); star(g, s.x, s.y + sink, r * .42, '#ffd84a', 5, .45, t * .8); star(g, s.x - 4, s.y - 4 + sink, r * .18, '#fff8d0', 5, .45, t * .8); }
    if (s.frog && k >= 1) drawAnimal(g, { id: 'frog', moving: false, dir: 1 }, s.x, s.y - 4 + sink, .5, t, 0);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 112;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#f4fbff', '#d4ecf8']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#4ab8e8', 5);
    text(g, 'KARŞIYA GEÇ', 640, y0 + 36, 36, '#143a52', { stroke: null, shadowBlur: 0 });
    arrow(g, 640 + Math.sin(t * 4) * 8, y0 + 82, 50, this.side === 0 ? 'right' : 'left', '#4ab8e8', '#ffffff');
    const n = this.goalCount; for (let i = 0; i < n; i++) circle(g, 640 + (i - (n - 1) / 2) * 30, y0 + h + 20, 10, i < this.crossings ? '#ffd24a' : 'rgba(255,255,255,.4)', i < this.crossings ? '#a8780a' : 'rgba(0,0,0,.25)', 2);
  }
  drawIcon(g, x, y, s, t) {
    g.save(); g.fillStyle = lg(g, x - s, 0, x + s, 0, ['#2f6a3a', '#3a8ab8', '#3a8ab8', '#2f6a3a']); rrect(g, x - s * 1.4, y - s * .7, s * 2.8, s * 1.4, 20, g.fillStyle);
    for (const [dx, dy] of [[-.6, .1], [0, -.15], [.6, .12]]) { circle(g, x + dx * s, y + dy * s, s * .24, rg(g, x + dx * s - 6, y + dy * s - 6, 2, x + dx * s, y + dy * s, s * .24, ['#a8a49a', '#5a5850'])); }
    g.restore();
  }
}
register(River);
