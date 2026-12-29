// Yıldız Tozu (deneyim) — zemin gece gökyüzü olur. Yürünen yerde ışıltılı yıldız tozu izi kalır, basılan yerde yıldız
// doğar. Yakın yıldızlar ışıktan çizgilerle birbirine bağlanır; birkaç yıldız birleşince takımyıldız parlar ve bir kayan
// yıldız geçer. Arada beliren büyük altın yıldıza basmak bir dilek fişeği patlatır. Kazanma/kaybetme yok; gökyüzü
// yeterince yıldızla dolunca biter. İki kişi aynı anda oynayabilir: her ayağın izi farklı renktedir.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const TRAIL = ['#9ad8ff', '#ffb0e0', '#b0ffb8', '#ffe28a'];
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

export class Stardust extends Game {
  static meta = {
    id: 'stardust', title: 'Yıldız Tozu', tagline: 'Yürü, yıldız tozu bırak; bas, yıldız doğsun, takımyıldız kur!', category: 'Deneyim',
    color: '#7a6aff', music: 'calm', bpm: 70,
    tutorial: [
      { text: 'Yürü ve bas', say: 'Zemin gökyüzü oldu! Yürüdüğün yerde yıldız tozu kalır, bastığın yerde yıldız doğar.' },
      { text: 'Yıldızları bağla', say: 'Yakın yıldızlar birbirine bağlanır. Altın yıldıza basarsan dilek fişeği patlar!' },
    ],
  };
  setup() {
    this.goal = { toddler: 25, child: 35, adult: 45 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.dust = []; this.stars = []; this.links = []; this.shoot = []; this.talkT = -9; this.wishes = 0; this.ni = 0;
    this.gold = null; this.later(3, () => this.newGold());
  }
  get progress() { return this.stars.length / this.goal; }
  get spots() { return this.gold ? [this.gold] : [{ x: 300 + (this.stars.length * 173) % 700, y: 160 + (this.stars.length * 97) % 420 }]; }
  endSub() { return `${this.stars.length} yıldız, ${this.wishes} dilek`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newGold() { if (this.ending) return; let x, y, tr = 0; do { x = 160 + this.random() * 960; y = 120 + this.random() * 480; tr++; } while (tr < 30 && this.stars.some(s => Math.hypot(s.x - x, s.y - y) < 90)); this.gold = { x, y, born: this.time }; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const d of this.dust) { d.t += dt; d.y += d.vy * dt; d.x += d.vx * dt; } this.dust = this.dust.filter(d => d.t < d.life);
    for (const s of this.shoot) s.t += dt; this.shoot = this.shoot.filter(s => s.t < 1.4);
    const feet = this.feet() || []; feet.forEach((f, i) => { if (this.random() < .5) this.puff(f.x, f.y, TRAIL[(f.player ?? i) % TRAIL.length], 1); });
  }
  puff(x, y, c, n) { for (let i = 0; i < n; i++) this.dust.push({ x: x + (this.random() - .5) * 26, y: y + (this.random() - .5) * 26, vx: (this.random() - .5) * 20, vy: -10 - this.random() * 20, t: 0, life: 1.6 + this.random() * 1.6, c, r: 1.5 + this.random() * 3 }); if (this.dust.length > 900) this.dust.splice(0, this.dust.length - 900); }
  touch(ev) {
    if (this.status !== 'running') return false;
    const c = TRAIL[(typeof ev.player === 'number' ? ev.player : 0) % TRAIL.length];
    if (ev.kind === 'move') { this.puff(ev.x, ev.y, c, 3); return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    const tol = ev.source === 'camera' ? 1.3 : 1;
    if (this.gold && Math.hypot(ev.x - this.gold.x, ev.y - this.gold.y) < 80 * tol) {
      const gd = this.gold; this.gold = null; this.wishes++; this.score += 25; audio.sfx.cheer(); this.fx.confetti(gd.x, gd.y, ['#ffe27a', '#ffffff', '#ff9ad8', '#9ad8ff'], 90);
      for (let i = 0; i < 4; i++) this.later(i * .2, () => this.fx.burst(gd.x + (this.random() - .5) * 300, gd.y - 100 - this.random() * 150, { n: 30, colors: [TRAIL[i], '#ffffff'], speed: 260, life: 1, size: 5 }));
      if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say(['Dilek tuttun! Gökyüzü kutluyor!', 'Altın yıldız! Bir dilek tut!', 'Vay, ne güzel fişekler!'][this.wishes % 3], true); }
      this.later(4, () => this.newGold()); return true;
    }
    if (this.stars.some(s => Math.hypot(s.x - ev.x, s.y - ev.y) < 40)) { this.puff(ev.x, ev.y, c, 12); audio.sfx.pop(1.4); return true; }
    const s = { x: ev.x, y: ev.y, c, born: this.time, r: 8 + this.random() * 6 }; this.stars.push(s); this.hits++; this.score += 3; this.puff(ev.x, ev.y, c, 18);
    audio.noteOn('st' + this.ni, SCALE[this.ni % SCALE.length], .18, 'bell'); const id = 'st' + this.ni++; this.later(.6, () => audio.noteOff(id));
    const near = this.stars.filter(o => o !== s && Math.hypot(o.x - s.x, o.y - s.y) < 260).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)).slice(0, 2);
    for (const o of near) this.links.push({ a: o, b: s, born: this.time });
    // takımyıldız: zincirde 4+ yıldız
    const group = this.groupOf(s); if (group.size >= 4 && !this.celebrated?.has([...group].sort().join())) { (this.celebrated ||= new Set()).add([...group].sort().join()); this.shoot.push({ x0: -50, y0: 60 + this.random() * 200, t: 0 }); audio.sfx.good(); if (this.time - this.talkT > 4) { this.talkT = this.time; audio.say(['Bir takımyıldız oldu! Kayan yıldız geçti!', 'Yıldızlar el ele tutuştu!'][this.hits % 2], true); } }
    if (this.stars.length >= this.goal && !this.ending) { this.ending = true; this.later(1.2, () => { audio.sfx.cheer(); audio.say('Gökyüzü yıldızlarla doldu! Ne kadar güzel!', true); }); this.later(4, () => this.finish(true, 'YILDIZLI GECE!')); }
    return true;
  }
  groupOf(s) { const seen = new Set([this.stars.indexOf(s)]), st = [s]; while (st.length) { const c = st.pop(); for (const l of this.links) { const o = l.a === c ? l.b : l.b === c ? l.a : null; if (o) { const i = this.stars.indexOf(o); if (!seen.has(i)) { seen.add(i); st.push(o); } } } } return seen; }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 300, 60, 640, 360, 900, ['#2a2a6a', '#14143a', '#06061a']); g.fillRect(0, 0, W, H);
    let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${120 + r() * 100},${80 + r() * 60},${200},.06)`; g.beginPath(); g.ellipse(r() * W, r() * H, 200 + r() * 200, 80 + r() * 80, r() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 260; i++) circle(g, r() * W, r() * H, r() * 1.5 + .3, `rgba(220,225,255,${.15 + r() * .5})`);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const l of this.links) { const k = clamp((this.time - l.born) / .5, 0, 1), x = l.a.x + (l.b.x - l.a.x) * k, y = l.a.y + (l.b.y - l.a.y) * k; g.strokeStyle = 'rgba(200,220,255,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(l.a.x, l.a.y); g.lineTo(x, y); g.stroke(); }
    for (const d of this.dust) { const a = clamp(1 - d.t / d.life, 0, 1); circle(g, d.x, d.y, d.r * a + .5, d.c); if (d.r > 3) glow(g, d.x, d.y, d.r * 4, d.c, .25 * a); }
    for (const s of this.stars) { const k = clamp((this.time - s.born) / .4, 0, 1), tw = .8 + .2 * Math.sin(t * 3 + s.x); glow(g, s.x, s.y, s.r * 4 * k, s.c, .5 * tw); star(g, s.x, s.y, s.r * k * (1.4 - .4 * k + .2), '#ffffff'); star(g, s.x, s.y, s.r * .5 * k, s.c); }
    for (const sh of this.shoot) { const x = sh.x0 + sh.t * 1100, y = sh.y0 + sh.t * 260; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 140, y - 34); g.stroke(); glow(g, x, y, 24, '#ffffff', .8); }
    if (this.gold) { const gd = this.gold, k = clamp((this.time - gd.born) / .5, 0, 1), p = .5 + .5 * Math.sin(t * 4); glow(g, gd.x, gd.y, (80 + 20 * p) * k, '#ffd23a', .7); star(g, gd.x, gd.y, 40 * k, rg(g, gd.x - 8, gd.y - 10, 2, gd.x, gd.y, 42, ['#ffffff', '#ffe27a', '#e8a010']), 5, .5, t * .5); }
    if (this.status === 'running' || this.status === 'countdown') { text(g, `★ ${this.stars.length} / ${this.goal}`, 640, 40, 22, 'rgba(255,255,255,.75)', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, rg(g, x, y, 4, x, y, s * .42, ['#3a3a8a', '#0a0a2a'])); const pts = [[-.2, .1], [-.05, -.15], [.15, -.05], [.22, .18]]; g.strokeStyle = 'rgba(200,220,255,.7)'; g.lineWidth = 2; g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(x + a * s, y + b * s) : g.moveTo(x + a * s, y + b * s)); g.stroke(); for (const [a, b] of pts) { glow(g, x + a * s, y + b * s, s * .07, '#9ad8ff', .6); star(g, x + a * s, y + b * s, s * .05, '#ffffff'); } }
}
register(Stardust);
