// Civciv Yumurtaları — çiftlik avlusunda saman yuvalar ve yumurtalar. Yumurtaya bas: çatlar, bir daha bas:
// civciv çıkar, "cik cik" der, koşup annesinin peşine katılır. Tavuk yuvaya yeni yumurta bırakır.
// Minik: tek basış yeter, her civciv sayılır. Çocuk: iki basış; 2. etaptan sonra anne tavuk bir renk ister.
// Yetişkin: üç basış, hep renk istenir, süre var; yanlış renk zaman kaybettirir.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, star, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const KINDS = [
  { id: 'white', name: 'BEYAZ', acc: 'Beyaz', c: '#f6f1e8', d: '#cfc4b0' },
  { id: 'brown', name: 'KAHVERENGİ', acc: 'Kahverengi', c: '#d9a06a', d: '#a8703e' },
  { id: 'blue', name: 'MAVİ', acc: 'Mavi', c: '#a8d8e8', d: '#6aa8c0' },
  { id: 'spot', name: 'BENEKLİ', acc: 'Benekli', c: '#efe4cc', d: '#b8a888', spots: true },
];
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];
const NESTS = {
  toddler: { pts: [[330, 380], [640, 360], [950, 380], [480, 590], [800, 590]], s: 1.25 },
  child: { pts: [[260, 340], [520, 320], [780, 320], [1040, 340], [390, 570], [650, 590], [910, 570]], s: 1.05 },
  adult: { pts: [[230, 330], [470, 310], [710, 310], [950, 330], [330, 550], [580, 580], [830, 580], [1070, 550]], s: .95 },
};

function vol(g, x, y, rx, ry, col, rot = 0, hi = .32, lo = -.42) {
  g.save(); g.translate(x, y); g.rotate(rot);
  const d = g.createRadialGradient(-rx * .35, -ry * .45, Math.min(rx, ry) * .06, 0, 0, Math.max(rx, ry) * 1.05);
  d.addColorStop(0, shade(col, hi)); d.addColorStop(.55, col); d.addColorStop(1, shade(col, lo));
  g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill(); g.restore();
}
// yumurta: alttan geniş, üstten sivri; çatlak çizgisi ve benekler
function egg(g, x, y, s, k, crack, wob) {
  g.save(); g.translate(x, y); g.rotate(wob); g.scale(s, s);
  g.beginPath(); g.moveTo(0, -46); g.bezierCurveTo(26, -46, 36, -6, 36, 10); g.bezierCurveTo(36, 34, 20, 44, 0, 44); g.bezierCurveTo(-20, 44, -36, 34, -36, 10); g.bezierCurveTo(-36, -6, -26, -46, 0, -46); g.closePath();
  const d = g.createRadialGradient(-12, -18, 3, 0, 4, 52); d.addColorStop(0, shade(k.c, .35)); d.addColorStop(.55, k.c); d.addColorStop(1, k.d); g.fillStyle = d; g.fill();
  if (k.spots) { g.save(); g.clip(); let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 22; i++) ellipse(g, (r() - .5) * 64, (r() - .5) * 80, 2 + r() * 4, 1.6 + r() * 3, `rgba(120,80,40,${.35 + r() * .35})`, r() * 3); g.restore(); }
  ellipse(g, -12, -20, 7, 12, 'rgba(255,255,255,.45)', -.4);
  if (crack > 0) {
    g.strokeStyle = 'rgba(60,40,20,.85)'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath();
    const n = 3 + crack * 3; g.moveTo(-32, -2); for (let i = 1; i <= n; i++) g.lineTo(-32 + i * 64 / n, (i % 2 ? -9 : 4) * (crack > 1 ? 1.4 : 1));
    if (crack > 1) { g.moveTo(-6, -6); g.lineTo(-2, -20); g.lineTo(5, -26); g.moveTo(12, 0); g.lineTo(16, 14); }
    g.stroke();
  }
  g.restore();
}
export function chick(g, x, y, s, t, ph = 0, run = 0) {
  const b = Math.abs(Math.sin(t * (run ? 14 : 3) + ph)) * (run ? 6 : 2);
  g.save(); g.translate(x, y - b * s); g.scale(s, s);
  softShadow(g, 0, 26 + b, 26, 7, .3, 2, 3);
  g.strokeStyle = '#e88a1a'; g.lineWidth = 3; g.lineCap = 'round';
  for (const k of [-1, 1]) { const st = run ? Math.sin(t * 14 + ph + (k > 0 ? Math.PI : 0)) * 5 : 0; g.beginPath(); g.moveTo(k * 8, 14); g.lineTo(k * 8 + st, 26); g.lineTo(k * 8 + st + 6, 27); g.stroke(); }
  vol(g, 0, 4, 25, 22, '#ffd84a', 0, .38, -.3);
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; g.strokeStyle = 'rgba(255,240,170,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(Math.cos(a) * 20, 4 + Math.sin(a) * 17); g.lineTo(Math.cos(a) * 26, 4 + Math.sin(a) * 22); g.stroke(); }
  vol(g, 2, -18, 17, 16, '#ffe060', 0, .4, -.25);
  vol(g, -14, 4, 9, 13, '#f8c83a', .5 + Math.sin(t * 9 + ph) * .3 * (run ? 1 : .2));
  for (const k of [-1, 1]) { circle(g, 2 + k * 7, -21, 3.4, '#1a1208'); circle(g, 3 + k * 7, -22.5, 1.2, '#ffffff'); }
  g.fillStyle = '#ff9a1a'; g.beginPath(); g.moveTo(-3, -14); g.lineTo(9, -13); g.lineTo(2, -8); g.closePath(); g.fill();
  ellipse(g, -8, -12, 4, 2.6, 'rgba(255,140,120,.4)'); ellipse(g, 13, -12, 4, 2.6, 'rgba(255,140,120,.4)');
  g.restore();
}
function hen(g, x, y, s, t) {
  const nod = Math.sin(t * 2.4) * 3;
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(g, 0, 58, 70, 14, .35, 6, 6);
  g.strokeStyle = '#e8961a'; g.lineWidth = 6; g.lineCap = 'round'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 14, 36); g.lineTo(k * 16, 58); g.stroke(); }
  for (let i = 0; i < 5; i++) vol(g, 46 + i * 4, -22 - i * 8, 13, 26, i % 2 ? '#6a3a1a' : '#8a4a20', .5 + i * .12);
  vol(g, 0, 8, 62, 46, '#c8682a', 0, .32, -.38);
  vol(g, -14, 12, 34, 24, '#a8501e', .25);
  for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(80,30,10,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(-16 + i * 6, 10 + i * 2, 18, .2, 1.6); g.stroke(); }
  g.save(); g.translate(-46, -30 + nod);
  vol(g, 0, 0, 25, 27, '#d8783a', 0, .3, -.3);
  for (let i = 0; i < 3; i++) vol(g, -4 + i * 9, -27 - (i === 1 ? 4 : 0), 7, 10, '#e8302a');
  g.fillStyle = '#f0a81a'; g.beginPath(); g.moveTo(-22, -2); g.lineTo(-38, 3); g.lineTo(-22, 8); g.closePath(); g.fill();
  vol(g, -20, 14, 6, 9, '#e8302a');
  circle(g, -10, -4, 5, '#fffaf0'); circle(g, -11, -4, 3.2, '#1a1208'); circle(g, -12, -5, 1.1, '#ffffff');
  g.restore();
  g.restore();
}

export class Eggs extends Game {
  static meta = {
    id: 'eggs', title: 'Civciv Yumurtaları', tagline: 'Yumurtalara bas: çatlasın, civciv çıksın! Anne tavuk hangi rengi istiyor?', category: 'Eğitim',
    color: '#ffd84a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Yumurtaya bas, çatlasın!', say: 'Yuvalarda yumurtalar var. Yumurtaya bas, çatlasın!' },
      { text: 'Civcivler annesine koşar', say: 'Civciv çıkınca annesine koşar. Bütün civcivleri çıkaralım!' },
    ],
  };
  setup() {
    const N = NESTS[this.profile]; this.S = N.s; this.progressVisible = false;
    this.taps = { toddler: 1, child: 2, adult: 3 }[this.profile];
    this.goalCount = { toddler: 8, child: 12, adult: 16 }[this.profile];
    this.duration = this.profile === 'adult' ? 100 : 0;
    this.nests = N.pts.map(([x, y], i) => ({ x, y, i, egg: null, refill: 0 }));
    this.chicks = []; this.q = []; this.ending = false; this.want = null; this.talkT = -9; this.henPos = { x: 120, y: 640 };
    for (const n of this.nests) this.lay(n, true);
    this.later(.4, () => audio.say(this.profile === 'toddler' ? 'Yumurtalara bas! Civcivler çıksın!' : 'Yumurtalara bas, civcivleri çıkar!', true));
  }
  get progress() { return this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} civciv çıktı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  get eggs() { return this.nests.filter(n => n.egg).map(n => ({ x: n.x, y: n.y - 30 * this.S })); }
  get asking() { return this.profile === 'adult' || (this.profile === 'child' && this.stage >= 2); }
  lay(n, quiet) {
    const present = this.nests.filter(m => m.egg).map(m => m.egg.k.id);
    let k = KINDS[Math.floor(this.random() * KINDS.length)];
    if (this.want && !present.includes(this.want.id) && this.random() < .6) k = this.want;
    n.egg = { k, crack: 0, wob: 0, wobT: 0, born: this.time, drop: quiet ? 0 : 1 };
  }
  pickWant() {
    const have = [...new Set(this.nests.filter(n => n.egg).map(n => n.egg.k))];
    if (!have.length) return;
    this.want = have[Math.floor(this.random() * have.length)];
    audio.say(`${this.want.acc} yumurtayı çatlat!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.asking && !this.want && !this.ending && this.time >= (this.wantAt || 0)) this.pickWant();
    if (this.want && !this.nests.some(n => n.egg && n.egg.k === this.want)) { const n = this.nests.find(n => n.egg && n.egg.crack === 0); if (n) n.egg.k = this.want; }
    for (const n of this.nests) {
      if (!n.egg) { n.refill -= dt; if (n.refill <= 0) { this.lay(n); audio.sfx.pop(.8); } continue; }
      const e = n.egg; e.drop = Math.max(0, e.drop - dt * 2.5); e.wobT -= dt;
      const idle = Math.sin(this.time * 2 + n.i) > .96 ? Math.sin(this.time * 30) * .06 : 0;
      e.wob = e.wobT > 0 ? Math.sin(e.wobT * 40) * .18 * e.wobT / .5 : idle * (this.profile === 'toddler' ? 2 : 1);
    }
    for (const c of this.chicks) {
      c.t += dt;
      if (c.t < .9) continue; // kabuktan çıkış
      const i = this.chicks.indexOf(c), tx = this.henPos.x + 90 + (i % 8) * 46, ty = this.henPos.y + 30 - Math.floor(i / 8) * 34;
      const dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy); c.run = d > 6;
      if (c.run) { const v = Math.min(d, 260 * dt); c.x += dx / d * v; c.y += dy / d * v; }
    }
    if (this.chicks.length > 24) this.chicks.shift();
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1; let best = null, bd = 1e9;
    for (const n of this.nests) { if (!n.egg || n.egg.drop > .3) continue; const d = Math.hypot((ev.x - n.x) / (85 * this.S * tol), (ev.y - (n.y - 22 * this.S)) / (90 * this.S * tol)); if (d < 1 && d < bd) { bd = d; best = n; } }
    if (!best) return true;
    const e = best.egg;
    if (this.want && e.k !== this.want) {
      e.wobT = .5; audio.sfx.soft(); this.combo = 0;
      if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 1.6) { this.talkT = this.time; audio.say(`Bu ${e.k.acc.toLocaleLowerCase('tr-TR')}. ${this.want.acc} yumurtayı bul!`, true); }
      return true;
    }
    e.crack++; e.wobT = .5; audio.sfx.bonk();
    this.fx.burst(best.x, best.y - 30 * this.S, { n: 6, colors: ['#ffffff', e.k.c], speed: 160, life: .4, size: 4, gravity: 500, dir: -Math.PI / 2, spread: 2 });
    if (e.crack >= this.taps) this.hatch(best);
    else if (this.time - this.talkT > 1.2) { this.talkT = this.time; audio.say(e.crack === 1 ? 'Çatladı! Bir daha bas!' : 'Az kaldı!', true); }
    return true;
  }
  hatch(n) {
    const e = n.egg, x = n.x, y = n.y - 26 * this.S; n.egg = null; n.refill = this.profile === 'toddler' ? 1.2 : 1.6 + this.random();
    this.hits++; this.combo++; const pts = 10 + Math.min(10, this.combo * 2); this.score += pts;
    this.chicks.push({ x, y, t: 0, ph: this.random() * 6, run: false, shell: e.k });
    audio.sfx.pop(1.3); this.later(.35, () => audio.sfx.animal('bird'));
    this.fx.burst(x, y, { n: 14, colors: [e.k.c, e.k.d, '#ffffff'], speed: 260, life: .7, size: 6, gravity: 700, dir: -Math.PI / 2, spread: 2.4 });
    this.fx.sparkle(x, y - 20, '#fff6a8', 12); this.fx.pop(x, y - 80, '+' + pts, '#ffffff', 40);
    if (this.hits >= this.goalCount) { this.ending = true; this.want = null; audio.say(this.profile === 'toddler' ? 'Yaşasın! Bütün civcivler annesine kavuştu!' : 'Bütün civcivler çıktı! Anne tavuk çok mutlu!', true); this.later(2.6, () => this.finish(true, 'CİVCİV ÇOBANI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goalCount / 3)));
    let line = this.profile === 'toddler' ? `${NUM[this.hits]} civciv! Cik cik!` : this.hits % 4 === 0 ? `${NUM[this.hits] || this.hits} civciv oldu!` : null;
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, this.asking ? 'Anne tavuk renk söyleyecek!' : 'Civcivler çoğalıyor!'); }
    if (this.want) { this.want = null; this.wantAt = this.time + 1.6; line = line || 'Aferin! Doğru yumurta!'; }
    if (line) audio.say(line, true);
  }

  bg() {
    return layer('eggs-bg-' + this.profile, g => {
      g.drawImage(bake('grass', W, H, { uA: [.24, .4, .12], uB: [.56, .66, .3], uSoil: [.3, .22, .12], uStripe: 0, uStripeW: 160, uDry: .45, uDensity: .9 }, null, 61), 0, 0, W, H);
      // avlu toprağı (ortada çiğnenmiş alan)
      const s = bake('soil', 512, 512, { uA: [.46, .34, .22] }, null, 4);
      g.save(); const m = g.createRadialGradient(640, 470, 120, 640, 470, 560); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
      const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; const tg = tmp.getContext('2d'); tg.fillStyle = tg.createPattern(s, 'repeat'); tg.fillRect(0, 0, W, H); tg.globalCompositeOperation = 'destination-in'; tg.fillStyle = m; tg.fillRect(0, 0, W, H);
      g.globalAlpha = .75; g.drawImage(tmp, 0, 0); g.restore();
      // ahşap çit (üst)
      for (let x = -20; x < W + 40; x += 92) { const d = g.createLinearGradient(x, 0, x + 26, 0); d.addColorStop(0, '#8a6038'); d.addColorStop(.5, '#b8885a'); d.addColorStop(1, '#6a4422'); softShadow(g, x + 13, 168, 18, 6, .35, 4, 5); g.fillStyle = d; g.beginPath(); g.moveTo(x, 170); g.lineTo(x, 40); g.lineTo(x + 13, 26); g.lineTo(x + 26, 40); g.lineTo(x + 26, 170); g.fill(); }
      for (const y of [70, 128]) { const d = g.createLinearGradient(0, y, 0, y + 22); d.addColorStop(0, '#c09060'); d.addColorStop(1, '#7a5230'); g.fillStyle = d; g.fillRect(0, y, W, 22); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y + 22, W, 5); }
      // saman yuvalar
      let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (const n of this.nests) {
        const S = this.S; softShadow(g, n.x, n.y + 10 * S, 92 * S, 34 * S, .4, 8, 10);
        ellipse(g, n.x, n.y, 84 * S, 36 * S, '#9a7a32');
        ellipse(g, n.x, n.y - 4 * S, 60 * S, 22 * S, '#5a4418');
        for (let i = 0; i < 150; i++) { const a = r() * TAU, rr = (48 + r() * 40) * S, x = n.x + Math.cos(a) * rr, y = n.y + Math.sin(a) * rr * .42, l = (10 + r() * 16) * S, b = a + Math.PI / 2 + (r() - .5);
          g.strokeStyle = ['#e8c870', '#d4a848', '#f4dc90', '#b88a30'][i % 4]; g.lineWidth = 1.6 + r() * 1.4; g.beginPath(); g.moveTo(x - Math.cos(b) * l, y - Math.sin(b) * l * .5); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l * .5); g.stroke(); }
      }
      // dağınık saman ve tüyler
      for (let i = 0; i < 120; i++) { const x = r() * W, y = 190 + r() * 520, a = r() * 3; g.strokeStyle = `rgba(230,200,120,${.4 + r() * .4})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 6); g.stroke(); }
      g.globalAlpha = .2; g.drawImage(bake('leafshade', W, H, {}, null, 27), 0, 0, W, H); g.globalAlpha = 1;
    });
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H);
    hen(g, this.henPos.x, this.henPos.y - 20, .95, t);
    for (const n of this.nests) {
      if (!n.egg) continue; const e = n.egg, S = this.S, yy = n.y - 26 * S - e.drop * 160;
      if (this.want === e.k) glow(g, n.x, yy, 90 * S, '#fff2a0', .35 + .2 * Math.sin(t * 5));
      if (this.profile === 'toddler' && Math.sin(t * 2 + n.i) > .7) glow(g, n.x, yy, 80 * S, '#ffffff', .25);
      egg(g, n.x, yy, S * 1.05, e.k, e.crack, e.wob);
    }
    for (const c of this.chicks) {
      if (c.t < .9) { // kabuk iki yana açılır, civciv yükselir
        const k = c.t / .9; egg(g, c.x - 18 * k, c.y + 14, .55 * this.S, c.shell, 2, -k * .9); chick(g, c.x, c.y + 10 - 20 * k, this.S * (.6 + .4 * k), t, c.ph); egg(g, c.x + 18 * k, c.y + 14, .55 * this.S, c.shell, 2, k * .9);
      } else chick(g, c.x, c.y, .9, t, c.ph, c.run);
    }
    vignette(g, .22, 400);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#fffbea', '#f6e6b8']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#e8b830', 5);
    g.save(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.fillStyle = rg(g, x0 + 50, y0 + 40, 4, x0 + 62, y0 + h / 2, 42, ['#d8f0a8', '#7aaa4a']); g.fill(); g.clip();
    if (this.want) egg(g, x0 + 62, y0 + h / 2 + 2, .62, this.want, 0, Math.sin(t * 3) * .08); else chick(g, x0 + 62, y0 + h / 2 + 4, 1, t);
    g.restore(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
    if (this.want) { text(g, this.want.name, 702, y0 + 38, this.want.name.length > 7 ? 28 : 34, '#5a3a08', { stroke: null, shadowBlur: 0 }); text(g, 'yumurtayı çatlat', 702, y0 + 76, 24, '#8a6a2a', { stroke: null, shadowBlur: 0 }); }
    else { text(g, 'CİVCİV ÇIKAR', 702, y0 + 38, 30, '#5a3a08', { stroke: null, shadowBlur: 0 }); text(g, `${this.hits} / ${this.goalCount}`, 702, y0 + 78, 30, '#8a6a2a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { egg(g, x - s * .45, y + s * .1, s / 70, KINDS[3], 1, -.2); chick(g, x + s * .45, y + s * .25, s / 42, t); }
}
register(Eggs);
