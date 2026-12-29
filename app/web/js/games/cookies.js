// Kurabiye Kalıbı — tezgâhta açılmış hamur var. Sipariş kartında hangi şekilden kaç kurabiye istendiği yazar.
// Aşağıdaki kalıplardan istenen şekle bas: kalıp hamura iner, "çat" diye keser, kurabiye tepsiye geçer. Sipariş bitince
// tepsi fırına girer, kurabiyeler kızarıp çıkar. Minik: 2 kalıp, tek şekil, 3 kurabiye. Çocuk: 3 kalıp, iki şekil ve
// sayılar. Yetişkin: 4 kalıp, üç şekil; yanlış kalıp hamuru boşa harcar.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, shape, vignette, SHAPE_NAMES } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const DOUGH = { x: 540, y: 300, w: 560, h: 300 }, TRAY = { x: 1080, y: 330 };
const NAMES = ['daire', 'üçgen', 'kare', 'yıldız', 'elmas', 'kalp'];
const NUM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş'];
const CCOL = ['#e8303a', '#3a8aff', '#2ab84a', '#ffb020', '#a050e8', '#ff5a9a'];

function cookie(g, k, x, y, r, bake) {
  const b = clamp(bake, 0, 1), base = b > 0 ? lerpC('#f4dca0', '#d89a4a', b) : '#f4dca0';
  g.save(); shape(g, k, x + 2, y + 4, r, 'rgba(90,50,20,.25)'); shape(g, k, x, y, r, base, shade(base, -.2)); shape(g, k, x - r * .06, y - r * .08, r * .7, shade(base, .12));
  for (let i = 0; i < 4; i++) circle(g, x + Math.cos(i * 1.7) * r * .35, y + Math.sin(i * 2.3) * r * .3, r * .05, shade(base, -.25));
  g.restore();
}
function lerpC(a, b, k) { const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
function cutter(g, k, x, y, r, col, press) {
  g.save(); g.translate(x, y + press * 10);
  shape(g, k, 3, 6, r, 'rgba(0,0,0,.2)');
  g.lineWidth = r * .22; shape(g, k, 0, 0, r, null, shade(col, -.25)); shape(g, k, 0, -4, r, null, col);
  rrect(g, -r * .35, -r * 1.35, r * .7, r * .3, 6, col); rrect(g, -r * .35, -r * 1.35, r * .7, r * .12, 6, shade(col, .3));
  g.restore();
}

export class Cookies extends Game {
  static meta = {
    id: 'cookies', title: 'Kurabiye Kalıbı', tagline: 'Siparişe bak, doğru kalıpla kurabiye kes, fırına gönder!', category: 'Eğitim',
    color: '#d89a4a', music: 'happy', bpm: 102,
    tutorial: [
      { text: 'Siparişe bak', say: 'Kurabiye dükkânı açıldı! Sipariş kartında hangi şekiller lazım, bak.' },
      { text: 'Kalıba bas', say: 'Aşağıdan doğru şekilli kalıba bas, kalıp hamuru kessin. Hepsi bitince fırına!' },
    ],
  };
  setup() {
    this.goal = { toddler: 3, child: 4, adult: 4 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.trays = 0; this.cut = []; this.holes = []; this.order = []; this.cutters = []; this.anim = null; this.oven = -1;
    this.later(.4, () => this.newOrder(true));
  }
  get need() { return this.order.find(o => o.have < o.n); }
  get progress() { const tot = this.order.reduce((s, o) => s + o.n, 0) || 1, have = this.order.reduce((s, o) => s + o.have, 0); return (this.trays + have / tot * .9) / this.goal; }
  get items() { if (this.anim || this.oven >= 0) return []; const n = this.need; return n ? this.cutters.filter(c => c.k === n.k).concat(this.cutters.filter(c => c.k !== n.k)) : []; }
  endSub() { return `${this.trays} tepsi kurabiye pişti`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newOrder(first) {
    if (this.ending) return;
    const nk = { toddler: 2, child: 3, adult: 4 }[this.profile], pool = [0, 1, 2, 3, 4, 5].sort(() => this.random() - .5).slice(0, nk);
    const ns = { toddler: 1, child: 2, adult: 3 }[this.profile]; this.order = pool.slice(0, ns).map(k => ({ k, n: this.profile === 'toddler' ? 3 : 1 + Math.floor(this.random() * (this.profile === 'adult' ? 2 : 3)), have: 0 }));
    const ks = pool.slice().sort(() => this.random() - .5), gap = 1000 / ks.length; this.cutters = ks.map((k, i) => ({ k, x: 640 - gap * (ks.length - 1) / 2 + i * gap, y: 615, col: CCOL[k] }));
    this.cut = []; this.holes = []; this.oven = -1; this.ask = this.time;
    const t = this.order.map(o => `${NUM[o.n]} ${NAMES[o.k]}`).join(', '); audio.say(first ? `Kurabiye zamanı! Sipariş: ${t}.` : `Yeni sipariş: ${t}.`, true);
  }
  spot() { const i = this.holes.length, cols = 4; return { x: DOUGH.x - DOUGH.w / 2 + 80 + (i % cols) * 130, y: DOUGH.y - DOUGH.h / 2 + 80 + Math.floor(i / cols) % 2 * 140 }; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.anim) { this.anim.t += dt; if (this.anim.t >= 1.4) { const a = this.anim; this.anim = null; this.cut.push({ k: a.c.k, i: this.cut.length }); this.afterCut(); } else if (this.anim.t >= .55 && !this.anim.chop) { this.anim.chop = true; this.holes.push({ k: this.anim.c.k, ...this.anim.to }); audio.sfx.chalk ? audio.sfx.hit() : audio.sfx.hit(); this.fx.burst(this.anim.to.x, this.anim.to.y, { n: 10, colors: ['#f4dca0', '#ffffff'], speed: 120, life: .5, size: 4 }); } }
    if (!this.ending && !this.anim && this.oven < 0 && this.time - this.ask > 11) { this.ask = this.time; const n = this.need; if (n) audio.say(`${NAMES[n.k][0].toLocaleUpperCase('tr-TR') + NAMES[n.k].slice(1)} kalıbını bul!`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.anim || this.oven >= 0) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, c = this.cutters.find(c => Math.hypot(ev.x - c.x, ev.y - c.y) < 75 * tol); if (!c) return true;
    const n = this.need; if (!n) return true;
    if (c.k === n.k) { this.anim = { c, t: 0, to: this.spot() }; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.whoosh(); }
    else { c.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(`Bu ${NAMES[c.k]}. Bize ${NAMES[n.k]} lazım.`, true); } }
    return true;
  }
  afterCut() {
    const n = this.need; n.have++; audio.sfx.coin(1 + this.cut.length * .05);
    if (this.need) { if (this.time - this.talkT > 1) { this.talkT = this.time; const m = this.need; audio.say(m === n ? `${NUM[n.have][0].toLocaleUpperCase('tr-TR') + NUM[n.have].slice(1)}!` : `${NAMES[n.k][0].toLocaleUpperCase('tr-TR') + NAMES[n.k].slice(1)}ler tamam! Şimdi ${NAMES[m.k]}.`, true); } return; }
    this.oven = this.time; audio.say('Sipariş tamam! Fırına!', true); audio.sfx.sizzle ? this.later(1.2, () => audio.sfx.sizzle()) : 0;
    this.later(3.6, () => { this.trays++; this.score += 30; audio.sfx.win(); this.fx.confetti(TRAY.x, TRAY.y, ['#f4dca0', '#d89a4a', '#ffffff'], 50); audio.say(['Mis gibi kokuyor!', 'Kurabiyeler pişti!', 'Çıtır çıtır oldu!'][this.trays % 3], true);
      if (this.trays >= this.goal) { this.ending = true; this.later(2, () => { audio.sfx.cheer(); audio.say('Bütün siparişler hazır! Usta pastacı sensin!', true); }); this.later(4.6, () => this.finish(true, 'USTA PASTACI!')); return; }
      const st = Math.min(3, 1 + this.trays); if (st !== this.stage) { this.stage = st; this.later(1.4, () => this.showBanner(`ETAP ${st}`, 'Yeni sipariş!')); }
      this.later(2.6, () => this.newOrder(false)); });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff0dc', '#f8e0c0']); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 48) for (let y = 0; y < 120; y += 48) { g.fillStyle = (x + y) / 48 % 2 ? '#ffffff' : '#ffe4c8'; g.fillRect(x, y, 48, 48); }
    g.fillStyle = lg(g, 0, 120, 0, H, ['#c8905a', '#a8703a', '#8a5a2a']); g.fillRect(0, 120, W, H - 120);
    let sd = 71; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; g.strokeStyle = 'rgba(90,50,20,.18)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const y = 130 + r() * 590; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(400, y + r() * 20, 800, y - r() * 20, W, y + r() * 10); g.stroke(); }
    for (let i = 0; i < 70; i++) circle(g, 230 + r() * 640, 130 + r() * 360, 1 + r() * 2, 'rgba(255,255,255,.6)');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    // hamur
    const d = DOUGH; softShadow(g, d.x, d.y + d.h / 2, d.w / 2, 16, .3, 0, 0); g.fillStyle = rg(g, d.x - 80, d.y - 60, 40, d.x, d.y, d.w * .6, ['#fff0c8', '#f4dca0', '#e8c888']); g.beginPath(); g.ellipse(d.x, d.y, d.w / 2, d.h / 2, 0, 0, TAU); g.fill();
    for (const h of this.holes) { shape(g, h.k, h.x, h.y, 46, '#b8885a'); shape(g, h.k, h.x, h.y + 3, 43, '#9a6a3a'); }
    // fırın + tepsi
    const ox = TRAY.x, oy = TRAY.y; rrect(g, ox - 150, oy - 190, 300, 300, 18, lg(g, ox - 150, 0, ox + 150, 0, ['#5a5a6a', '#8a8a9a', '#4a4a5a'])); rrect(g, ox - 120, oy - 150, 240, 200, 12, this.oven >= 0 ? `rgba(255,${120 + 60 * Math.sin(t * 6)},40,.9)` : '#1a1a22', '#2a2a32', 6); for (let i = 0; i < 4; i++) circle(g, ox - 90 + i * 60, oy + 80, 10, '#2a2a32', '#aaa', 2);
    if (this.oven >= 0) glow(g, ox, oy - 50, 160, '#ff9a3a', .4 + .1 * Math.sin(t * 6));
    const bake = this.oven >= 0 ? clamp((this.time - this.oven - .6) / 2.8, 0, 1) : 0, n = this.cut.length;
    this.cut.forEach((c, i) => { const cx = ox - 80 + (i % 4) * 54, cy = oy - 110 + Math.floor(i / 4) * 60; cookie(g, c.k, cx, cy, 22, bake); });
    // sipariş kartı
    rrect(g, 30, 140, 190, 60 + this.order.length * 74, 16, 'rgba(255,255,255,.96)', '#d89a4a', 4); text(g, 'SİPARİŞ', 125, 168, 20, '#8a4a1a', { stroke: null, shadowBlur: 0 });
    this.order.forEach((o, i) => { const y = 225 + i * 74, cur = this.need === o; if (cur) rrect(g, 38, y - 32, 174, 64, 12, `rgba(255,226,90,${.35 + .2 * Math.sin(t * 5)})`); cookie(g, o.k, 80, y, 24, 0); text(g, `${o.have}/${o.n}`, 160, y, 26, o.have >= o.n ? '#2a8a2a' : '#5a3a0a', { stroke: null, shadowBlur: 0 }); });
    // kalıplar
    for (const c of this.cutters) { if (this.anim && this.anim.c === c) continue; const sh = c.shake && this.time - c.shake < .4 ? Math.sin(t * 60) * 7 : 0; cutter(g, c.k, c.x + sh, c.y, 52, c.col, 0); }
    if (this.anim) { const a = this.anim, c = a.c, k1 = clamp(a.t / .45, 0, 1), e = k1 * k1 * (3 - 2 * k1), up = a.t > .75 ? clamp((a.t - .75) / .5, 0, 1) : 0; const x = c.x + (a.to.x - c.x) * e + (c.x - a.to.x) * up * up, y = c.y + (a.to.y - c.y) * e - Math.sin(k1 * Math.PI) * 120 + (c.y - a.to.y) * up * up; cutter(g, c.k, x, y, 52 - 6 * (1 - up) * e, c.col, a.t > .45 && a.t < .75 ? 1 : 0); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 48, 24, 'rgba(255,255,255,.94)', '#d89a4a', 3); text(g, `TEPSİ: ${this.trays} / ${this.goal}`, 640, 44, 21, '#6a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { cookie(g, 3, x - s * .12, y + s * .08, s * .2, .5); cutter(g, 5, x + s * .18, y - s * .1, s * .15, '#ff5a9a', 0); }
}
register(Cookies);
