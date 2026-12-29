// Deniz Temizliği — sığ, bulanık bir koyda çöpler yüzüyor. Çöpe bas: temizlik teknesinin ağına uçar.
// Her çöpte su biraz daha berraklaşır, yeni balıklar gelir; yarıda deniz kaplumbağası döner. Balıklara basma!
// Minik: her çöp sayılır, balığa basmak sorun değildir. Çocuk: balığa basınca nazik uyarı.
// Yetişkin: ses bir çöp türü ister ("Şişeleri topla!"), yanlış tür ve balığa basmak puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki', 'On üç', 'On dört', 'On beş', 'On altı', 'On yedi', 'On sekiz', 'On dokuz', 'Yirmi'];
const TRASH = { bottle: { name: 'şişe', pl: 'Şişeleri', c: '#7ac8e8' }, can: { name: 'kutu', pl: 'Kutuları', c: '#d8302a' }, bag: { name: 'poşet', pl: 'Poşetleri', c: '#f0f0f0' } };
const TK = Object.keys(TRASH);
const BOAT = { x: 1130, y: 610 };
const FISHC = ['#ff8a2a', '#ffd02a', '#3ab8ff', '#ff5a8a', '#8aff6a'];

function trash(g, k, x, y, s, rot, t) {
  g.save(); g.translate(x, y); g.rotate(rot + Math.sin(t * 1.5 + x) * .08); g.scale(s, s);
  ellipse(g, 6, 8, 40, 18, 'rgba(0,20,30,.25)');
  if (k === 'bottle') {
    rrect(g, -34, -13, 56, 26, 12, lg(g, 0, -13, 0, 13, ['rgba(220,250,255,.85)', 'rgba(120,200,230,.7)', 'rgba(60,140,180,.8)']));
    rrect(g, 20, -7, 12, 14, 4, 'rgba(160,220,240,.85)'); rrect(g, 30, -8, 9, 16, 3, '#2a8ad8');
    rrect(g, -18, -13, 22, 26, 3, lg(g, 0, -13, 0, 13, ['#4ad86a', '#1a8a3a'])); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-30, -9, 40, 4);
  } else if (k === 'can') {
    rrect(g, -24, -14, 48, 28, 6, lg(g, 0, -14, 0, 14, ['#ff8a7a', '#d8302a', '#8a140e'])); rrect(g, -24, -14, 6, 28, 3, lg(g, 0, -14, 0, 14, ['#ffffff', '#a8acb4', '#6a6e76'])); rrect(g, 18, -14, 6, 28, 3, lg(g, 0, -14, 0, 14, ['#ffffff', '#a8acb4', '#6a6e76']));
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(-12, -4, 24, 8); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-18, -11, 36, 3); g.save(); g.translate(-6, 10); g.rotate(.2); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(-4, -2, 16, 2); g.restore();
  } else {
    g.fillStyle = 'rgba(250,250,250,.7)'; g.beginPath(); g.moveTo(-30, -18); for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU; g.lineTo(Math.cos(a) * (28 + Math.sin(a * 5 + t) * 5), Math.sin(a) * (20 + Math.cos(a * 4) * 4)); } g.fill();
    g.strokeStyle = 'rgba(180,190,200,.8)'; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-20 + i * 9, -14); g.quadraticCurveTo(-16 + i * 9, 0, -22 + i * 10, 14); g.stroke(); }
    g.strokeStyle = 'rgba(240,240,245,.9)'; g.lineWidth = 3; for (const k2 of [-1, 1]) { g.beginPath(); g.ellipse(k2 * 12, -22, 8, 6, 0, Math.PI, TAU); g.stroke(); }
  }
  g.restore();
}
function fish(g, x, y, s, a, col, t, ph) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  const w = Math.sin(t * 9 + ph) * .35;
  ellipse(g, 8, 10, 26, 10, 'rgba(0,30,40,.22)');
  g.fillStyle = shade(col, -.15); g.beginPath(); g.moveTo(-20, 0); g.lineTo(-38, -12 + w * 10); g.lineTo(-38, 12 + w * 10); g.fill();
  ellipse(g, 0, 0, 26, 12, rg(g, 4, -4, 1, 0, 0, 26, [shade(col, .45), col, shade(col, -.35)]));
  g.fillStyle = shade(col, -.2); g.beginPath(); g.moveTo(-4, -10); g.quadraticCurveTo(4, -20, 10, -10); g.fill(); g.beginPath(); g.moveTo(-4, 10); g.quadraticCurveTo(4, 20, 10, 10); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (const xx of [-6, 4]) { g.beginPath(); g.moveTo(xx, -10); g.quadraticCurveTo(xx + 3, 0, xx, 10); g.stroke(); }
  circle(g, 15, -4, 3.5, '#ffffff'); circle(g, 16, -4, 2, '#111');
  g.restore();
}
function turtle(g, x, y, s, a, t) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  ellipse(g, 10, 12, 52, 40, 'rgba(0,30,40,.25)');
  const fl = Math.sin(t * 3) * .4;
  for (const [fx, fy, r0] of [[22, -30, -.6 - fl], [22, 30, .6 + fl], [-26, -24, -2.4 + fl * .5], [-26, 24, 2.4 - fl * .5]]) { g.save(); g.translate(fx, fy); g.rotate(r0); ellipse(g, 14, 0, 22, 9, '#6aa870'); g.restore(); }
  ellipse(g, 42, 0, 15, 12, rg(g, 44, -4, 1, 42, 0, 15, ['#9ad0a0', '#5a9860'])); circle(g, 50, -6, 2.5, '#111'); circle(g, 50, 6, 2.5, '#111');
  ellipse(g, 0, 0, 40, 33, rg(g, -8, -10, 2, 0, 0, 40, ['#b8a060', '#7a6a32', '#4a3e1a']));
  g.strokeStyle = 'rgba(40,30,10,.55)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const aa = i / 6 * TAU; g.beginPath(); g.moveTo(Math.cos(aa) * 13, Math.sin(aa) * 11); g.lineTo(Math.cos(aa) * 36, Math.sin(aa) * 30); g.stroke(); } g.beginPath(); g.ellipse(0, 0, 14, 12, 0, 0, TAU); g.stroke();
  g.restore();
}

export class Sea extends Game {
  static meta = {
    id: 'sea', title: 'Deniz Temizliği', tagline: 'Denizdeki çöpleri topla, su berraklaşsın, balıklar geri gelsin!', category: 'Keşif',
    color: '#3ab8d8', music: 'calm', bpm: 88,
    tutorial: [
      { text: 'Çöpe bas, tekneye uçsun', say: 'Denize çöp atılmış! Çöpe bas, temizlik teknesine uçsun.' },
      { text: 'Balıklara basma!', say: 'Balıklar burada yaşıyor. Onlara basma, sadece çöpleri topla!' },
    ],
  };
  setup() {
    this.goal = { toddler: 12, child: 18, adult: 24 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.S = { toddler: 1.6, child: 1.35, adult: 1.15 }[this.profile];
    this.items = []; this.fly = []; this.q = []; this.ending = false; this.talkT = -9; this.inNet = 0; this.want = null; this.turtle = null;
    this.fish = Array.from({ length: 3 }, (_, i) => this.newFish(i));
    for (let i = 0; i < { toddler: 6, child: 8, adult: 10 }[this.profile]; i++) this.spawn();
    this.later(.4, () => audio.say(this.profile === 'toddler' ? 'Çöplere bas, denizi temizle!' : 'Çöpleri topla, balıklara basma!', true));
    if (this.profile === 'adult') this.later(3, () => this.pickWant());
  }
  get clean() { return clamp(this.hits / this.goal, 0, 1); }
  get progress() { return this.clean; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} çöp toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newFish(i) { const a = this.random() * TAU; return { x: 200 + this.random() * 800, y: 180 + this.random() * 380, a, v: 40 + this.random() * 40, col: FISHC[i % FISHC.length], ph: this.random() * 6, turn: 0, s: .9 + this.random() * .5 }; }
  spawn() {
    const p = findSpawn({ random: this.random, r: 45 * this.S, bounds: { x0: 40, y0: 120, x1: W - 40, y1: H - 30 }, others: this.items, feet: this.feet(), minPrev: 0, minFoot: 150, avoidZones: [{ x0: 980, y0: 500, x1: W, y1: H }, { x0: 420, y0: 0, x1: 860, y1: 130 }] }) || { x: 200 + this.random() * 700, y: 200 + this.random() * 300 };
    const kinds = this.profile === 'adult' && this.want ? [...TK, this.want] : TK;
    this.items.push({ k: kinds[Math.floor(this.random() * kinds.length)], x: p.x, y: p.y, rot: this.random() * TAU, born: this.time, dx: (this.random() - .5) * 8 });
  }
  pickWant() { if (this.ending) return; const have = TK.filter(k => this.items.some(i => i.k === k)); this.want = have[Math.floor(this.random() * have.length)] || 'bottle'; this.wantLeft = 3; audio.say(`${TRASH[this.want].pl} topla!`, true); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const it of this.items) { it.x += it.dx * dt; if (it.x < 60 || it.x > W - 60) it.dx *= -1; }
    for (const f of this.fish) {
      f.turn -= dt; if (f.turn <= 0) { f.turn = 1.5 + this.random() * 2.5; f.ta = f.a + (this.random() - .5) * 2; }
      const cx = clamp(f.x, 120, W - 120), cy = clamp(f.y, 160, H - 80); if (cx !== f.x || cy !== f.y) f.ta = Math.atan2(cy - f.y, cx - f.x);
      // ayaktan kaç
      for (const ft of this.feet()) { const d = Math.hypot(f.x - ft.x, f.y - ft.y); if (d < 160) { f.ta = Math.atan2(f.y - ft.y, f.x - ft.x); f.boost = 1; } }
      let da = (f.ta ?? f.a) - f.a; da = Math.atan2(Math.sin(da), Math.cos(da)); f.a += da * Math.min(1, dt * 2.5);
      const v = f.v * (1 + (f.boost || 0) * 2); f.boost = Math.max(0, (f.boost || 0) - dt); f.x += Math.cos(f.a) * v * dt; f.y += Math.sin(f.a) * v * dt;
    }
    if (this.turtle) { const T = this.turtle; T.x += Math.cos(T.a) * 30 * dt; T.y += Math.sin(T.a) * 30 * dt; T.a += Math.sin(this.time * .3) * dt * .3; if (T.x > W - 150 || T.x < 150 || T.y < 180 || T.y > H - 120) T.a += dt * 1.5; }
    for (const f of this.fly) f.t += dt * 1.6;
    for (const f of this.fly.filter(f => f.t >= 1)) { this.inNet++; audio.sfx.splash(.3); }
    this.fly = this.fly.filter(f => f.t < 1);
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goal * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1; let best = null, bd = 1e9;
    for (const it of this.items) { const d = Math.hypot(ev.x - it.x, ev.y - it.y); if (d < 58 * this.S * tol && d < bd) { bd = d; best = it; } }
    if (!best) {
      const f = this.fish.find(f => Math.hypot(ev.x - f.x, ev.y - f.y) < 45 * f.s * 1.3);
      if (f) { f.ta = Math.atan2(f.y - ev.y, f.x - ev.x); f.boost = 1.5; if (this.profile !== 'toddler') { this.combo = 0; if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); } if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say('Balığı ürküttün! Balıklara basmayalım, sadece çöpler.', true); } } }
      return true;
    }
    if (this.want && best.k !== this.want) { best.shake = 1; this.combo = 0; this.misses++; this.score = Math.max(0, this.score - 3); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Bu bir ${TRASH[best.k].name}. ${TRASH[this.want].pl} topluyoruz!`, true); } return true; }
    this.items.splice(this.items.indexOf(best), 1);
    this.fly.push({ k: best.k, x0: best.x, y0: best.y, rot: best.rot, t: 0 });
    this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo); audio.sfx.splash(.6); audio.sfx.pop(1.2);
    this.fx.burst(best.x, best.y, { n: 14, colors: ['#e8f8ff', '#a8e0f0', '#ffffff'], speed: 200, life: .6, size: 5, gravity: 200 });
    this.fx.ring?.(best.x, best.y, '#e8f8ff', 20, 90, .6, 4);
    // ödüller: yeni balıklar, kaplumbağa
    if (this.hits % 3 === 0 && this.fish.length < 9) { this.fish.push(this.newFish(this.fish.length)); }
    if (!this.turtle && this.hits >= this.goal / 2) { this.turtle = { x: 200, y: 400, a: .2 }; this.later(2.2, () => audio.say('Bakın! Deniz kaplumbağası geri geldi! Su temizlendi!', true)); }
    if (this.hits >= this.goal) { this.ending = true; this.want = null; this.later(.8, () => { audio.sfx.cheer(); audio.say('Deniz pırıl pırıl oldu! Balıklar sana teşekkür ediyor!', true); }); this.later(3.4, () => this.finish(true, 'DENİZ KAHRAMANI!')); return true; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Su berraklaşıyor!'); }
    if (this.want) { this.wantLeft--; if (this.wantLeft <= 0 || !this.items.some(i => i.k === this.want)) { this.want = null; audio.say('Aferin!', true); this.later(1.5, () => this.pickWant()); } }
    else if (this.profile === 'toddler' || this.hits % 5 === 0) audio.say(this.profile === 'toddler' ? `${NUM[this.hits] || this.hits}!` : `${NUM[this.hits] || this.hits} çöp topladın!`, true);
    this.later(.8 + this.random(), () => { if (!this.ending && this.items.length < { toddler: 6, child: 8, adult: 10 }[this.profile] && this.hits + this.items.length + this.fly.length < this.goal + 2) this.spawn(); });
    return true;
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.drawImage(bake('sand', W, H, { uA: [.86, .78, .6], uB: [.62, .52, .38], uRipple: 1, uWet: .4, uRipDir: 1.2 }, null, 31), 0, 0, W, H);
    let sd = 91; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // kayalar ve deniz çayırı
    for (let i = 0; i < 14; i++) { const x = r() * W, y = 150 + r() * 560, rr = 20 + r() * 40; softShadow(g, x + 6, y + 8, rr, rr * .7, .4, 0, 0); ellipse(g, x, y, rr, rr * .75, rg(g, x - rr * .3, y - rr * .3, 2, x, y, rr, ['#a8a090', '#6a6458', '#3a3830']), r()); }
    for (let i = 0; i < 26; i++) { const x = r() * W, y = 150 + r() * 560; for (let k = 0; k < 6; k++) { g.strokeStyle = k % 2 ? '#2a7a3a' : '#3a9a4a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (k - 3) * 10, y - 30, x + (k - 3) * 14 + (r() - .5) * 20, y - 50 - r() * 30); g.stroke(); } }
    // su: derinlik renkleri, kıyıda sığlık
    g.fillStyle = lg(g, 0, 0, W, H, ['rgba(20,120,150,.62)', 'rgba(30,150,170,.5)', 'rgba(20,110,150,.6)']); g.fillRect(0, 0, W, H);
    const sh = g.createLinearGradient(0, 0, 0, 160); sh.addColorStop(0, 'rgba(240,230,200,.9)'); sh.addColorStop(1, 'rgba(240,230,200,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, 160);
    return c;
  }
  caustic() {
    if (this._ca) return this._ca;
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); this._ca = c;
    let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3;
    for (let i = 0; i < 90; i++) { const x = r() * 512, y = r() * 512, rr = 18 + r() * 30; g.beginPath(); for (let k = 0; k <= 7; k++) { const a = k / 7 * TAU, q = rr * (.8 + r() * .4); const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
    g.filter = 'blur(2px)'; g.drawImage(c, 0, 0); g.filter = 'none';
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // dalgalı ışık desenleri (kostik)
    const ca = this.caustic(); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .1 + .12 * this.clean;
    for (const [sx, sy, sp] of [[0, 0, 18], [256, 128, -14]]) { const ox = ((t * sp) % 512 + 512) % 512 - 512 + sx % 512, oy = ((t * sp * .6) % 512 + 512) % 512 - 512 + sy % 512; for (let x = ox; x < W; x += 512) for (let y = oy; y < H; y += 512) g.drawImage(ca, x, y); }
    g.restore();
    if (this.turtle) turtle(g, this.turtle.x, this.turtle.y, 1.1, this.turtle.a, t);
    for (const f of this.fish) fish(g, f.x, f.y, f.s, f.a, f.col, t, f.ph);
    // bulanıklık: temizlendikçe azalır
    g.fillStyle = `rgba(90,96,50,${.42 * (1 - this.clean)})`; g.fillRect(0, 0, W, H);
    for (const it of this.items) { const sh = it.shake ? Math.sin(t * 50) * 7 * it.shake : 0; if (it.shake) it.shake = Math.max(0, it.shake - .03); const k = clamp((this.time - it.born) / .5, 0, 1);
      if (this.want === it.k) glow(g, it.x, it.y, 70 * this.S, '#fff6b0', .25 + .12 * Math.sin(t * 5));
      g.save(); g.globalAlpha = k; trash(g, it.k, it.x + sh, it.y, this.S, it.rot, t); g.restore();
      g.save(); g.globalAlpha = .35; g.strokeStyle = '#e8f8ff'; g.lineWidth = 2; const p = (t * .6 + it.rot) % 1; g.beginPath(); g.ellipse(it.x, it.y, 40 * this.S * (1 + p), 24 * this.S * (1 + p), 0, 0, TAU); g.globalAlpha = .35 * (1 - p); g.stroke(); g.restore(); }
    // temizlik teknesi ve ağı
    const { x, y } = BOAT, bob = Math.sin(t * 1.4) * 3;
    softShadow(g, x + 10, y + 20 + bob, 120, 50, .4, 0, 0);
    g.save(); g.translate(x, y + bob); g.rotate(-.15);
    g.fillStyle = lg(g, 0, -50, 0, 50, ['#ffffff', '#d8dce4', '#9aa2ae']); g.beginPath(); g.moveTo(-120, -44); g.lineTo(80, -44); g.quadraticCurveTo(140, 0, 80, 44); g.lineTo(-120, 44); g.closePath(); g.fill();
    g.fillStyle = '#2a7ad8'; g.fillRect(-120, -44, 200, 10); g.fillRect(-120, 34, 200, 10);
    g.fillStyle = lg(g, 0, -34, 0, 34, ['#c89a5a', '#a87a3a']); g.beginPath(); g.moveTo(-110, -32); g.lineTo(74, -32); g.quadraticCurveTo(120, 0, 74, 32); g.lineTo(-110, 32); g.closePath(); g.fill();
    g.save(); g.beginPath(); g.rect(-100, -26, 110, 52); g.clip(); g.fillStyle = 'rgba(30,40,40,.35)'; g.fillRect(-100, -26, 110, 52);
    for (let i = 0; i < Math.min(this.inNet, 24); i++) trash(g, TK[i % 3], -86 + (i % 6) * 18, -14 + Math.floor(i / 6) * 12, .45, i, 0);
    g.strokeStyle = 'rgba(240,240,220,.6)'; g.lineWidth = 1.5; for (let k = -100; k < 10; k += 10) { g.beginPath(); g.moveTo(k, -26); g.lineTo(k + 26, 26); g.stroke(); g.beginPath(); g.moveTo(k + 26, -26); g.lineTo(k, 26); g.stroke(); } g.restore();
    rrect(g, 20, -22, 40, 44, 8, lg(g, 20, 0, 60, 0, ['#e8ecf4', '#aab2c0'])); rrect(g, 26, -16, 28, 14, 4, '#5ab8e8');
    g.restore();
    for (const f of this.fly) { const k = f.t, fx = f.x0 + (BOAT.x - 40 - f.x0) * k, fy = f.y0 + (BOAT.y - f.y0) * k - Math.sin(k * Math.PI) * 150; trash(g, f.k, fx, fy, this.S * (1 - .4 * k), f.rot + k * 6, t); }
    vignette(g, .25, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 10, w = 400, h = 96;
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#f4fcff', '#d8f0f8']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#2aa8d8', 5);
    circle(g, x0 + 56, y0 + h / 2, 38, rg(g, x0 + 46, y0 + 38, 4, x0 + 56, y0 + h / 2, 40, ['#a8e8ff', '#2a98c8']));
    if (this.want) trash(g, this.want, x0 + 56, y0 + h / 2, .9, 0, t); else fish(g, x0 + 58, y0 + h / 2, 1, 0, '#ff8a2a', t, 0);
    text(g, this.want ? `${TRASH[this.want].pl.toLocaleUpperCase('tr-TR')} TOPLA` : 'DENİZİ TEMİZLE', 690, y0 + 36, this.want ? 26 : 28, '#0a4a6a', { stroke: null, shadowBlur: 0 });
    rrect(g, 560, y0 + 60, 260, 16, 8, 'rgba(0,60,90,.15)'); rrect(g, 560, y0 + 60, 260 * this.clean, 16, 8, lg(g, 560, 0, 820, 0, ['#8a9a4a', '#2ab8e8']));
  }
  drawIcon(g, x, y, s, t) { fish(g, x - s * .3, y - s * .2, s / 45, 0, '#ff8a2a', t, 0); trash(g, 'bottle', x + s * .3, y + s * .3, s / 70, -.4, t); }
}
register(Sea);
