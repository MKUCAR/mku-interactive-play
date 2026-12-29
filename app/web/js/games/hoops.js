// Basket Atışı — pota sahanın sağında. Topun yanındaki güç çubuğu inip kalkar; çubuk yeşil bölgedeyken ATIŞ düğmesine
// bas: top kavisli uçarak potaya gider. Fazla güçlü ya da zayıfsa çembere çarpıp seker. Minik: yeşil bölge geniş, çubuk
// yavaş, 5 basket. Çocuk: 8 basket. Yetişkin: 10 basket, pota yukarı aşağı hareket eder ve yeşil bölge dar.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const BALL0 = { x: 260, y: 520 }, BTN = { x: 640, y: 620, r: 72 }, BAR = { x: 150, y: 300, h: 300 };

function ball(g, x, y, r, rot) {
  g.save(); g.translate(x, y); g.rotate(rot);
  circle(g, 0, 0, r, rg(g, -r * .35, -r * .4, 2, 0, 0, r, ['#ffb070', '#ff7a1a', '#c8500a']));
  g.strokeStyle = '#4a2a0a'; g.lineWidth = r * .07; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.stroke();
  g.beginPath(); g.arc(-r * 1.3, 0, r * .95, -.75, .75); g.stroke(); g.beginPath(); g.arc(r * 1.3, 0, r * .95, Math.PI - .75, Math.PI + .75); g.stroke();
  g.restore();
}

export class Hoops extends Game {
  static meta = {
    id: 'hoops', title: 'Basket Atışı', tagline: 'Güç çubuğu yeşildeyken ATIŞ! Topu potaya sok.', category: 'Hareket',
    color: '#ff7a1a', music: 'happy', bpm: 112,
    tutorial: [
      { text: 'Çubuğu izle', say: 'Topun yanındaki güç çubuğu inip kalkıyor.' },
      { text: 'Yeşilde at!', say: 'Çubuk yeşil bölgeye gelince ATIŞ düğmesine bas, top potaya girsin!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 8, adult: 10 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.made = 0; this.pw = 0; this.pdir = 1; this.shot = null; this.hoopY = 270; this.swish = -9; this.ready = false;
    this.zone = { toddler: [.42, .78], child: [.5, .72], adult: [.56, .7] }[this.profile];
    this.later(.4, () => { this.ready = true; audio.say('Çubuk yeşildeyken ATIŞ düğmesine bas!', true); });
  }
  get hoop() { return { x: 1010, y: this.hoopY }; }
  get progress() { return this.made / this.goal; }
  get spots() { if (!this.ready || this.shot) return []; const m = (this.zone[0] + this.zone[1]) / 2; return Math.abs(this.pw - m) < (this.zone[1] - this.zone[0]) * .35 ? [BTN] : []; }
  endSub() { return `${this.made} basket, ${this.misses} kaçan`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const sp = { toddler: .55, child: .8, adult: 1.05 }[this.profile] + this.made * (this.profile === 'adult' ? .04 : .015);
    if (!this.shot) { this.pw += this.pdir * sp * dt; if (this.pw > 1) { this.pw = 1; this.pdir = -1; } if (this.pw < 0) { this.pw = 0; this.pdir = 1; } }
    if (this.profile === 'adult') this.hoopY = 270 + Math.sin(this.time * .8) * 70;
    const s = this.shot; if (s) {
      s.t += dt; s.vy += 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += dt * 8;
      const h = this.hoop;
      if (!s.scored && s.vy > 0 && Math.abs(s.y - h.y) < 22 && Math.abs(s.x - h.x) < 38 && !s.bounced) { s.scored = true; s.vx *= .2; this.scored(); }
      if (!s.scored && !s.bounced && Math.hypot(s.x - (h.x - 52), s.y - h.y) < 20) { s.bounced = true; s.vx = -Math.abs(s.vx) * .5; s.vy = -Math.abs(s.vy) * .4; audio.sfx.bonk(); }
      if (!s.scored && !s.bounced && Math.hypot(s.x - (h.x + 52), s.y - h.y) < 20) { s.bounced = true; s.vx = -Math.abs(s.vx) * .6; s.vy = -200; audio.sfx.bonk(); }
      if (!s.scored && s.x > 1150) { s.vx = -Math.abs(s.vx) * .4; s.bounced = true; audio.sfx.hit(); }
      if (s.y > 640) { s.y = 640; s.vy = -s.vy * .45; if (Math.abs(s.vy) < 120) s.vy = 0; }
      if (s.t > 2.2) { const miss = !s.scored; this.shot = null; this.ready = true; if (miss) { this.misses++; this.combo = 0; if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(s.power < this.zone[0] ? 'Biraz zayıf kaldı! Çubuk daha yukarıdayken at.' : s.power > this.zone[1] ? 'Çok güçlü oldu! Çubuk biraz aşağıdayken at.' : 'Ah, kaçtı! Bir daha!', true); } } if (this.made >= this.goal && !this.ending) this.end(); }
    }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.shot || !this.ready) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    if (Math.hypot(ev.x - BTN.x, ev.y - BTN.y) > BTN.r * 1.25 * tol && ev.y < 480) return true;
    const p = this.pw, m = (this.zone[0] + this.zone[1]) / 2, h = this.hoop, inZone = p >= this.zone[0] && p <= this.zone[1];
    // ideal kavis: T sn'de potaya ulaş; güç hatası hedefi kaydırır
    const T0 = 1.05, hy = this.profile === 'adult' ? 270 + Math.sin((this.time + T0) * .8) * 70 : h.y; const err = inZone ? (p - m) * .15 : (p - m) * 1.4, tx = h.x + err * 500, ty = hy - 4, T = T0;
    const vx = (tx - BALL0.x) / T, vy = (ty - BALL0.y - .5 * 1500 * T * T) / T;
    this.shot = { x: BALL0.x, y: BALL0.y, vx, vy, t: 0, rot: 0, power: p }; this.ready = false; this.hits++; audio.sfx.whoosh(); this.press = this.time;
    return true;
  }
  scored() {
    this.made++; this.combo++; this.score += 15 + Math.min(15, this.combo * 3); this.swish = this.time; audio.sfx.good(); audio.sfx.cheer(); const h = this.hoop; this.fx.confetti(h.x, h.y + 30, ['#ff7a1a', '#ffffff', '#3a9aff'], 50);
    if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(this.combo >= 3 ? `${this.combo} basket üst üste!` : ['Basket!', 'Fileleri titrettin!', 'Süper atış!'][this.made % 3], true); }
    const st = Math.min(3, 1 + Math.floor(this.made / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, this.profile === 'adult' ? 'Pota hızlanıyor!' : 'Harika gidiyorsun!', 1.4); }
  }
  end() { this.ending = true; this.later(.6, () => { audio.sfx.cheer(); audio.say('Basket şampiyonu sensin!', true); }); this.later(3.6, () => this.finish(true, 'ŞAMPİYON!')); }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 420, ['#2a3a6a', '#4a5a8a']); g.fillRect(0, 0, W, 420);
    for (let i = 0; i < 4; i++) { glow(g, 200 + i * 300, 40, 140, '#fff2c8', .25); circle(g, 200 + i * 300, 30, 14, '#fffbe8'); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 40; i++) circle(g, i * 33 + (r % 2) * 16, 300 + r * 34, 12, `hsl(${(i * 47 + r * 90) % 360},50%,${40 + r * 6}%)`);
    g.fillStyle = lg(g, 0, 420, 0, H, ['#d8a060', '#c08848', '#a87038']); g.fillRect(0, 420, W, H - 420);
    for (let x = 0; x < W; x += 60) { g.strokeStyle = 'rgba(90,50,20,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 420); g.lineTo(x - 30, H); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 5; g.beginPath(); g.ellipse(1010, 560, 260, 90, 0, Math.PI * .5, Math.PI * 1.5); g.stroke();
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const h = this.hoop;
    // direk + pano
    rrect(g, 1150, h.y - 40, 16, 700, 4, '#5a5a6a'); rrect(g, 1060, h.y - 130, 100, 150, 8, 'rgba(255,255,255,.92)', '#3a3a4a', 4); g.strokeStyle = '#e8303a'; g.lineWidth = 4; g.strokeRect(1080, h.y - 70, 60, 50);
    // file (arka)
    const sw = this.time - this.swish < .6 ? Math.sin((this.time - this.swish) * 30) * 6 : 0;
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; for (let i = 0; i <= 6; i++) { const x0 = h.x - 50 + i * 16.6; g.beginPath(); g.moveTo(x0, h.y); g.lineTo(h.x - 30 + i * 10 + sw, h.y + 70); g.stroke(); } for (let k = 1; k <= 3; k++) { g.beginPath(); g.moveTo(h.x - 50 + k * 7, h.y + k * 23); g.lineTo(h.x + 50 - k * 7, h.y + k * 23); g.stroke(); }
    const s = this.shot; const behind = s && s.scored && s.y > h.y;
    if (behind) { ball(g, s.x, s.y, 30, s.rot); }
    g.strokeStyle = '#ff5a1a'; g.lineWidth = 7; g.beginPath(); g.ellipse(h.x, h.y, 52, 12, 0, 0, TAU); g.stroke();
    if (s && !behind) { softShadow(g, s.x, 650, 30 * clamp(1 - (640 - s.y) / 600, .3, 1), 8, .3, 0, 0); ball(g, s.x, s.y, 30, s.rot); }
    if (!s) { softShadow(g, BALL0.x, 560, 34, 9, .35, 0, 0); ball(g, BALL0.x, BALL0.y, 32, 0); }
    // güç çubuğu
    rrect(g, BAR.x - 22, BAR.y - 10, 44, BAR.h + 20, 22, 'rgba(0,0,0,.35)'); const z0 = BAR.y + BAR.h * (1 - this.zone[1]), z1 = BAR.y + BAR.h * (1 - this.zone[0]);
    rrect(g, BAR.x - 14, BAR.y, 28, BAR.h, 14, lg(g, 0, BAR.y, 0, BAR.y + BAR.h, ['#ff4a4a', '#ffd23a', '#ffd23a', '#ff9a3a'])); rrect(g, BAR.x - 14, z0, 28, z1 - z0, 6, '#3ad86a');
    const py = BAR.y + BAR.h * (1 - this.pw), inZ = this.pw >= this.zone[0] && this.pw <= this.zone[1]; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(BAR.x + 22, py); g.lineTo(BAR.x + 44, py - 14); g.lineTo(BAR.x + 44, py + 14); g.fill(); rrect(g, BAR.x - 20, py - 5, 40, 10, 5, inZ ? '#ffffff' : '#2a2a2a');
    // düğme
    const on = !s && this.ready, pr = this.press && this.time - this.press < .2 ? 8 : 0; if (on && inZ) glow(g, BTN.x, BTN.y, BTN.r + 46, '#3ad86a', .6);
    circle(g, BTN.x, BTN.y + 10, BTN.r, '#8a3a0a'); circle(g, BTN.x, BTN.y + pr, BTN.r, rg(g, BTN.x - 20, BTN.y - 24 + pr, 6, BTN.x, BTN.y + pr, BTN.r, on ? ['#ffc07a', '#ff7a1a', '#c8500a'] : ['#c8c8c8', '#9a9a9a', '#6a6a6a'])); text(g, 'ATIŞ', BTN.x, BTN.y + pr, 30, '#ffffff');
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 16, 400, 48, 24, 'rgba(255,255,255,.94)', '#ff7a1a', 3); text(g, `BASKET: ${this.made} / ${this.goal}`, 640, 40, 21, '#5a2a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.strokeStyle = '#ff5a1a'; g.lineWidth = s * .04; g.beginPath(); g.ellipse(x + s * .12, y - s * .15, s * .2, s * .05, 0, 0, TAU); g.stroke(); ball(g, x - s * .12, y + s * .12, s * .17, .5); }
}
register(Hoops);
