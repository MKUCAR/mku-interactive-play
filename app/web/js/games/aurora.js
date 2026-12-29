// Kuzey Işıkları (deneyim) — karlı bir gecede gökyüzüne bakıyoruz. Yürünen yolu kuzey ışıkları perde perde takip eder,
// basılan yerde ışık dalgası yayılır ve bir yıldız kayar. Kar tanecikleri ayağın etrafında döner. Ara sıra gökte bir
// "ışık kristali" belirir; ona basınca bütün gökyüzü renk değiştirir ve bir kutup hayvanı (penguen, fok, kutup ayısı)
// selam verir. Kazanma/kaybetme yok; kristaller toplanınca (Minik 4, Çocuk 6, Yetişkin 8) biter.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const PALS = [['#3aff9a', '#3ad8ff'], ['#ff5ad8', '#7a5aff'], ['#ffe23a', '#3aff9a'], ['#3ad8ff', '#ff5ad8']];

function penguin(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); ellipse(g, 0, 40, 30, 8, 'rgba(0,0,40,.3)'); ellipse(g, 0, 0, 30, 42, '#1a1a2a'); ellipse(g, 0, 8, 20, 32, '#f4f8ff'); circle(g, -8, -22, 4, '#ffffff'); circle(g, 8, -22, 4, '#ffffff'); circle(g, -8, -22, 2, '#1a1a1a'); circle(g, 8, -22, 2, '#1a1a1a'); g.fillStyle = '#ffa020'; g.beginPath(); g.moveTo(-6, -14); g.lineTo(6, -14); g.lineTo(0, -6); g.fill(); const w = Math.sin(t * 8) * .5; g.save(); g.translate(26, -4); g.rotate(-.6 + w); ellipse(g, 0, 10, 8, 20, '#1a1a2a'); g.restore(); ellipse(g, -26, 6, 8, 20, '#1a1a2a', .3); ellipse(g, -10, 42, 10, 5, '#ffa020'); ellipse(g, 10, 42, 10, 5, '#ffa020'); g.restore(); }
function bear(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); ellipse(g, 0, 40, 50, 10, 'rgba(0,0,40,.3)'); ellipse(g, 0, 10, 52, 36, '#f4f4f8'); circle(g, 40, -14, 24, '#f8f8fc'); circle(g, 30, -34, 8, '#f0f0f4'); circle(g, 52, -34, 8, '#f0f0f4'); ellipse(g, 58, -8, 10, 7, '#e8e8ee'); circle(g, 64, -10, 4, '#1a1a1a'); circle(g, 46, -18, 3, '#1a1a1a'); for (const dx of [-34, -12, 14, 34]) rrect(g, dx - 8, 30, 16, 16, 6, '#ececf2'); g.restore(); }
function seal(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); ellipse(g, 0, 26, 50, 8, 'rgba(0,0,40,.3)'); ellipse(g, 0, 8, 48, 22, '#9aa8b8'); circle(g, 40, -4, 18, '#a8b4c4'); circle(g, 46, -8, 3, '#1a1a1a'); circle(g, 54, -2, 3, '#2a2a2a'); g.save(); g.translate(-48, 10); g.rotate(Math.sin(t * 6) * .3); ellipse(g, -10, 0, 14, 7, '#8a98a8'); g.restore(); g.restore(); }

export class Aurora extends Game {
  static meta = {
    id: 'aurora', title: 'Kuzey Işıkları', tagline: 'Yürü, kuzey ışıkları seni izlesin! Işık kristallerini bul.', category: 'Deneyim',
    color: '#3aff9a', music: 'space', bpm: 64,
    tutorial: [
      { text: 'Yürü', say: 'Karlı bir gecedeyiz. Yürüdüğün yolu kuzey ışıkları takip eder.' },
      { text: 'Kristal bul', say: 'Gökte parlayan ışık kristaline bas, gökyüzü renk değiştirsin!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 6, adult: 8 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.got = 0; this.pal = 0; this.palK = 1; this.ribbon = []; this.waves = []; this.shoot = []; this.guest = null;
    this.snow = Array.from({ length: 120 }, () => ({ x: this.random() * W, y: this.random() * H, v: 20 + this.random() * 40, r: 1 + this.random() * 2.5, ph: this.random() * 6 }));
    this.crystal = null; this.later(2.5, () => this.newCrystal());
  }
  get progress() { return this.got / this.goal; }
  get spots() { return this.crystal ? [this.crystal] : [{ x: 640, y: 300 }]; }
  endSub() { return `${this.got} ışık kristali`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newCrystal() { if (this.ending) return; this.crystal = { x: 180 + this.random() * 920, y: 140 + this.random() * 360, born: this.time }; }
  addR(x, y) { const l = this.ribbon.at(-1); if (l && Math.hypot(l.x - x, l.y - y) < 18) return; this.ribbon.push({ x, y, t: this.time }); if (this.ribbon.length > 140) this.ribbon.shift(); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const feet = this.feet() || []; for (const f of feet) this.addR(f.x, f.y);
    this.ribbon = this.ribbon.filter(p => this.time - p.t < 6);
    for (const w of this.waves) w.r += dt * 500; this.waves = this.waves.filter(w => w.r < 900);
    for (const s of this.shoot) s.t += dt; this.shoot = this.shoot.filter(s => s.t < 1.2);
    this.palK = Math.min(1, this.palK + dt * .8);
    const all = feet.concat(this.lastFoot && this.time - this.lastFoot.t < 1.5 ? [this.lastFoot] : []);
    for (const s of this.snow) { s.y += s.v * dt; s.x += Math.sin(this.time + s.ph) * 10 * dt; for (const f of all) { const dx = s.x - f.x, dy = s.y - f.y, d = Math.hypot(dx, dy); if (d < 110 && d > 1) { s.x += (-dy / d * 120 + dx / d * 30) * dt; s.y += (dx / d * 120 + dy / d * 30) * dt; } } if (s.y > H) { s.y = -5; s.x = this.random() * W; } }
    if (this.guest) this.guest.t += dt;
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.kind === 'move') { this.addR(ev.x, ev.y); this.lastFoot = { x: ev.x, y: ev.y, t: this.time }; return true; }
    if (ev.kind !== 'down' || this.ending) return ev.kind === 'down';
    this.lastFoot = { x: ev.x, y: ev.y, t: this.time }; this.addR(ev.x, ev.y); this.waves.push({ x: ev.x, y: ev.y, r: 0 }); this.shoot.push({ x: ev.x - 200, y: ev.y - 200, t: 0 }); this.hits++; this.score += 2;
    audio.noteOn('au' + this.hits, [329.63, 392, 493.88, 587.33, 659.25][this.hits % 5], .12, 'pad'); const id = 'au' + this.hits; this.later(1.2, () => audio.noteOff(id));
    const c = this.crystal, tol = ev.source === 'camera' ? 1.3 : 1;
    if (c && Math.hypot(ev.x - c.x, ev.y - c.y) < 80 * tol) {
      this.crystal = null; this.got++; this.score += 20; this.pal = (this.pal + 1) % PALS.length; this.palK = 0; audio.sfx.good(); audio.sfx.coin(1.3); this.fx.burst(c.x, c.y, { n: 30, colors: [...PALS[this.pal], '#ffffff'], speed: 240, life: .9, size: 5 });
      const kinds = ['penguin', 'seal', 'bear']; this.guest = { k: kinds[this.got % 3], t: 0 };
      if (this.time - this.talkT > 3) { this.talkT = this.time; audio.say({ penguin: 'Bir penguen selam veriyor!', seal: 'Fok balığı geldi!', bear: 'Kutup ayısı da ışıkları seyrediyor!' }[this.guest.k], true); }
      if (this.got >= this.goal) { this.ending = true; this.later(1.6, () => { audio.sfx.cheer(); audio.say('Gökyüzü rengârenk oldu! Ne büyülü bir gece!', true); }); this.later(5.2, () => this.finish(true, 'BÜYÜLÜ GECE!')); }
      else this.later(3, () => this.newCrystal());
    }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#02061a', '#0a1a3a', '#1a2a4a']); g.fillRect(0, 0, W, H);
    let sd = 127; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 300; i++) circle(g, r() * W, r() * H * .8, r() * 1.4 + .3, `rgba(230,240,255,${.2 + r() * .6})`);
    g.fillStyle = lg(g, 0, 560, 0, H, ['#c8d8f0', '#9ab0d0']); g.beginPath(); g.moveTo(0, 600); for (let x = 0; x <= W; x += 40) g.lineTo(x, 590 + Math.sin(x * .008) * 20 + Math.sin(x * .03) * 6); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (let i = 0; i < 6; i++) { const x = 80 + i * 230 + r() * 60, h = 70 + r() * 50; g.fillStyle = '#0a1a2a'; g.beginPath(); g.moveTo(x, 600 - h); g.lineTo(x - h * .35, 610); g.lineTo(x + h * .35, 610); g.fill(); g.fillStyle = 'rgba(230,240,255,.7)'; g.beginPath(); g.moveTo(x, 600 - h); g.lineTo(x - h * .12, 600 - h * .6); g.lineTo(x + h * .12, 600 - h * .6); g.fill(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const [c1, c2] = PALS[this.pal];
    // sabit perde + ayak izi perdesi
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let x = 0; x <= W; x += 20) { const y = 120 + k * 60 + Math.sin(x * .006 + t * .4 + k) * 40 + Math.sin(x * .017 + t * .9) * 14; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = (k ? c2 : c1) + '22'; g.lineWidth = 70; g.stroke(); g.strokeStyle = (k ? c2 : c1) + '33'; g.lineWidth = 24; g.stroke(); }
    const rb = this.ribbon; for (let i = 1; i < rb.length; i++) { const a = rb[i - 1], b = rb[i], age = clamp(1 - (this.time - b.t) / 6, 0, 1); if (Math.hypot(a.x - b.x, a.y - b.y) > 120) continue; const col = i % 2 ? c1 : c2; for (let k = 0; k < 4; k++) { const off = -k * 26 - Math.sin(t * 2 + i * .3 + k) * 8; g.strokeStyle = col + Math.round(age * (90 - k * 18)).toString(16).padStart(2, '0'); g.lineWidth = 26 - k * 4; g.beginPath(); g.moveTo(a.x, a.y + off); g.lineTo(b.x, b.y + off); g.stroke(); } }
    for (const w of this.waves) { const a = clamp(1 - w.r / 900, 0, 1); g.strokeStyle = c2 + Math.round(a * 150).toString(16).padStart(2, '0'); g.lineWidth = 10; g.beginPath(); g.arc(w.x, w.y, w.r, 0, TAU); g.stroke(); }
    g.restore();
    for (const s of this.shoot) { const x = s.x + s.t * 500, y = s.y + s.t * 200; g.strokeStyle = `rgba(255,255,255,${1 - s.t / 1.2})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 90, y - 36); g.stroke(); }
    for (const s of this.snow) circle(g, s.x, s.y, s.r, 'rgba(255,255,255,.85)');
    if (this.crystal) { const c = this.crystal, k = clamp((this.time - c.born) / .5, 0, 1), p = .5 + .5 * Math.sin(t * 4); glow(g, c.x, c.y, (70 + 20 * p) * k, c1, .7); g.save(); g.translate(c.x, c.y); g.rotate(t * .5); g.scale(k, k); g.fillStyle = rg(g, -6, -10, 2, 0, 0, 40, ['#ffffff', c1, c2]); g.beginPath(); g.moveTo(0, -42); g.lineTo(18, 0); g.lineTo(0, 42); g.lineTo(-18, 0); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.stroke(); g.restore(); star(g, c.x + 26, c.y - 30, 7 * p, '#ffffff'); }
    if (this.guest && this.guest.t < 4) { const k = this.guest.t < .6 ? this.guest.t / .6 : this.guest.t > 3.4 ? (4 - this.guest.t) / .6 : 1, x = 1060, y = 640 - 10 * k; g.save(); g.globalAlpha = k; ({ penguin, seal, bear }[this.guest.k])(g, x, y, 1.3, t); g.restore(); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 490, 16, 300, 44, 22, 'rgba(10,20,50,.7)', c1, 2); text(g, `KRİSTAL: ${this.got} / ${this.goal}`, 640, 38, 19, '#e8f4ff', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { circle(g, x, y, s * .42, rg(g, x, y, 4, x, y, s * .42, ['#1a2a5a', '#02061a'])); g.save(); g.beginPath(); g.arc(x, y, s * .42, 0, TAU); g.clip(); for (let k = 0; k < 3; k++) { g.strokeStyle = ['#3aff9a88', '#3ad8ff88', '#ff5ad888'][k]; g.lineWidth = s * .08; g.beginPath(); for (let i = 0; i <= 20; i++) { const xx = x - s * .45 + i * s * .045, yy = y - s * .1 + k * s * .1 + Math.sin(i * .6 + k) * s * .06; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } g.restore(); }
}
register(Aurora);
