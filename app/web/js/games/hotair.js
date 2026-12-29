// Balon Yolculuğu — rengârenk sıcak hava balonu gökyüzünde yükseliyor. Balon, zeminde durduğun yerin hizasına süzülür:
// sağa yürü balon sağa, sola yürü sola gider (kamera ile bütün vücut hareketi; dokunmada basılan yere gider). Yukarıdan
// gelen yıldızları topla. Minik: yalnız yıldızlar ve bulutlar. Çocuk: arada kuşlar da uçar, çarpınca balon sallanır
// (puan kaybı yok). Yetişkin: daha hızlı, rüzgâr balonu hafifçe iter; çift yıldızlar.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const BY = 330, STRIPES = ['#e8303a', '#ffc21a', '#3ab84a', '#3a7aff', '#a05aff', '#ff7a1a'];

function balloon(g, x, y, s, t, tilt) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
  g.strokeStyle = '#6a4a2a'; g.lineWidth = 2; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 60, 40); g.lineTo(d * 24, 118); g.stroke(); }
  const n = STRIPES.length; for (let i = 0; i < n; i++) { g.save(); g.beginPath(); g.ellipse(0, -30, 90, 100, 0, 0, TAU); g.clip(); g.fillStyle = STRIPES[i]; g.beginPath(); const a0 = -90 + i * 180 / n; g.moveTo(0, 90); g.lineTo(a0 * 1.2 - 20, -140); g.lineTo((a0 + 180 / n) * 1.2 + 20, -140); g.closePath(); g.fill(); g.restore(); }
  g.save(); g.beginPath(); g.ellipse(0, -30, 90, 100, 0, 0, TAU); g.clip(); g.fillStyle = rg(g, -40, -80, 10, 0, -30, 120, ['rgba(255,255,255,.45)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.25)']); g.fillRect(-100, -140, 200, 220); g.restore();
  g.fillStyle = '#c8402a'; g.beginPath(); g.moveTo(-40, 50); g.lineTo(40, 50); g.lineTo(20, 74); g.lineTo(-20, 74); g.fill();
  glow(g, 0, 96, 30 + Math.sin(t * 20) * 4, '#ffb03a', .5);
  rrect(g, -26, 114, 52, 36, 6, lg(g, 0, 114, 0, 150, ['#c8904a', '#8a5a2a']), '#5a3a1a', 2); g.strokeStyle = 'rgba(90,58,26,.6)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-26, 122 + k * 10); g.lineTo(26, 122 + k * 10); g.stroke(); }
  circle(g, -8, 106, 11, '#f0c8a0'); circle(g, 12, 108, 10, '#f0c8a0'); g.fillStyle = '#e8303a'; g.beginPath(); g.arc(-8, 102, 11, Math.PI, 0); g.fill();
  g.restore();
}

export class Hotair extends Game {
  static meta = {
    id: 'hotair', title: 'Balon Yolculuğu', tagline: 'Sağa sola yürü, balonu yönet, yıldızları topla!', category: 'Hareket',
    color: '#3a9aff', music: 'calm', bpm: 92,
    tutorial: [
      { text: 'Balonu yönet', say: 'Balon senin durduğun yere doğru süzülür. Sağa yürü, sola yürü!' },
      { text: 'Yıldız topla', say: 'Yukarıdan gelen yıldızları topla. Kuşlara dikkat!' },
    ],
  };
  setup() {
    this.goal = { toddler: 10, child: 15, adult: 20 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.got = 0; this.objs = []; this.bx = 640; this.tx = 640; this.vx = 0; this.alt = 0; this.spawnT = 0; this.bumpT = -9; this.lastIn = 0; this.clouds = [];
    for (let i = 0; i < 6; i++) this.clouds.push({ x: this.random() * W, y: this.random() * H, s: .6 + this.random() * .8, sp: 20 + this.random() * 30 });
    this.speed = { toddler: 120, child: 160, adult: 210 }[this.profile];
  }
  get progress() { return this.got / this.goal; }
  get spots() { const s = this.objs.filter(o => o.k === 'star' && o.y < BY + 40).sort((a, b) => b.y - a.y)[0]; return s ? [{ x: s.x, y: 600 }] : []; }
  endSub() { return `${this.got} yıldız toplandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  spawn() {
    const P = this.profile, r = this.random(), lane = 140 + this.random() * 1000;
    if (P !== 'toddler' && r < (P === 'adult' ? .32 : .22)) this.objs.push({ k: 'bird', x: this.random() < .5 ? -60 : W + 60, y: -40, vx: 0, ph: this.random() * TAU, side: 0 });
    else { this.objs.push({ k: 'star', x: lane, y: -40, ph: this.random() * TAU }); if (P === 'adult' && r > .8) this.objs.push({ k: 'star', x: clamp(lane + 120, 140, 1140), y: -120, ph: 0 }); }
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.status !== 'running') return;
    const ft = this.feet() || []; if (ft.length) { this.tx = ft.reduce((s, f) => s + f.x, 0) / ft.length; this.lastIn = this.time; }
    const wind = this.profile === 'adult' ? Math.sin(this.time * .5) * 40 : 0;
    const want = clamp(this.tx, 110, 1170) - this.bx; this.vx += (want * 4 - this.vx * 2.6) * dt; this.bx += (this.vx + wind) * dt; this.bx = clamp(this.bx, 90, 1190);
    this.alt += dt * this.speed;
    if (!this.ending) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = { toddler: 1.3, child: 1.1, adult: .85 }[this.profile]; this.spawn(); } }
    for (const o of this.objs) { o.y += this.speed * dt * (o.k === 'bird' ? .7 : 1); if (o.k === 'bird') { if (!o.side) o.side = o.x < 0 ? 1 : -1; o.x += o.side * 130 * dt; } }
    for (const c of this.clouds) { c.y += c.sp * dt * (this.speed / 120); if (c.y > H + 80) { c.y = -80; c.x = this.random() * W; } }
    for (const o of this.objs) {
      if (o.hit) continue;
      if (o.k === 'star' && Math.abs(o.x - this.bx) < 95 && Math.abs(o.y - (BY - 30)) < 110) { o.hit = true; this.got++; this.hits++; this.combo++; this.score += 5 + Math.min(10, this.combo); audio.sfx.coin(1 + (this.got % 8) * .06); this.fx.burst(o.x, o.y, { n: 12, colors: ['#ffe27a', '#ffffff'], speed: 150, life: .5, size: 4 });
        if (this.got % 5 === 0 && this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`${this.got} yıldız! ${['Harika!', 'Yükseliyoruz!', 'Süper pilot!'][(this.got / 5) % 3]}`, true); }
        const st = Math.min(3, 1 + Math.floor(this.got / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Daha yükseğe!', 1.2); }
        if (this.got >= this.goal && !this.ending) { this.ending = true; this.later(.6, () => { audio.sfx.cheer(); this.fx.confetti(this.bx, BY - 60, STRIPES, 90); audio.say('Bulutların üstüne çıktın! Yıldız pilotu sensin!', true); }); this.later(4, () => this.finish(true, 'YILDIZ PİLOTU!')); } }
      if (o.k === 'bird' && Math.abs(o.x - this.bx) < 80 && Math.abs(o.y - (BY - 40)) < 90) { o.hit = true; this.bumpT = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); this.vx += o.side * 160; if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Kuşa çarptık! Kuşlardan kaç.', true); } }
    }
    this.objs = this.objs.filter(o => o.y < H + 60 && !(o.hit && o.k === 'star') && o.x > -120 && o.x < W + 120);
    if (!ft.length && this.time - this.lastIn > 10 && this.time - this.talkT > 10) { this.talkT = this.time; audio.say('Yıldızın altına doğru yürü, balon seni takip eder!', true); }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'down' || ev.kind === 'move') { this.tx = ev.x; this.lastIn = this.time; }
    return true;
  }
  draw(g, t) {
    const k = clamp(this.alt / 4000, 0, 1);
    g.fillStyle = lg(g, 0, 0, 0, H, k < .5 ? ['#5ab0ff', '#bfe4ff'] : ['#2a4ab8', '#7ab0ff']); g.fillRect(0, 0, W, H);
    if (k > .3) for (let i = 0; i < 40; i++) circle(g, (i * 211) % W, (i * 97) % 300, 1.5, `rgba(255,255,255,${(k - .3) * .9})`);
    const ground = H - 120 + this.alt * .4; if (ground < H + 300) { g.fillStyle = '#7ac85a'; g.beginPath(); g.moveTo(0, H + 400); for (let x = 0; x <= W; x += 40) g.lineTo(x, ground + Math.sin(x * .01) * 30); g.lineTo(W, H + 400); g.fill(); for (let i = 0; i < 8; i++) { const x = 80 + i * 160; circle(g, x, ground + 20, 30, '#3a9a3a'); rrect(g, x + 50, ground - 10, 40, 34, 4, ['#ff9a7a', '#ffe08a', '#a8d8ff'][i % 3]); } }
    for (const c of this.clouds) { g.globalAlpha = .85; for (let j = 0; j < 4; j++) circle(g, c.x + (j - 1.5) * 34 * c.s, c.y - (j % 2) * 18 * c.s, 34 * c.s, '#ffffff'); g.globalAlpha = 1; }
    for (const o of this.objs) {
      if (o.k === 'star') { glow(g, o.x, o.y, 46, '#ffe27a', .55); star(g, o.x, o.y, 28, '#ffd23a', 5, .5, Math.sin(t * 2 + o.ph) * .3); }
      else { const w = Math.sin(t * 12 + o.ph) * 16; g.save(); g.translate(o.x, o.y); g.scale(o.side || 1, 1); ellipse(g, 0, 0, 26, 14, '#3a3a4a'); circle(g, 22, -6, 10, '#3a3a4a'); g.fillStyle = '#ff9a1a'; g.beginPath(); g.moveTo(30, -6); g.lineTo(42, -2); g.lineTo(30, 0); g.fill(); circle(g, 25, -8, 2.5, '#ffffff'); g.strokeStyle = '#3a3a4a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-4, -4); g.lineTo(-14, -20 - w); g.stroke(); g.restore(); }
    }
    const bump = this.time - this.bumpT < .6 ? Math.sin((this.time - this.bumpT) * 30) * .15 : 0;
    balloon(g, this.bx, BY + Math.sin(t * 1.5) * 8, 1, t, clamp(this.vx / 900, -.18, .18) + bump);
    // hedef göstergesi
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.setLineDash([8, 10]); g.lineWidth = 3; g.beginPath(); g.moveTo(this.tx, 520); g.lineTo(this.tx, 700); g.stroke(); g.setLineDash([]); circle(g, this.tx, 640, 22, 'rgba(255,255,255,.35)', '#ffffff', 3);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#3a9aff', 3); text(g, `★ ${this.got} / ${this.goal}`, 640, 35, 21, '#1a2a6a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { balloon(g, x, y - s * .05, s / 360, t, 0); }
}
register(Hotair);
