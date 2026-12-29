// Parça Resim — sahnede kesik çizgili boş bir resim kalıbı var (ev, ağaç, roket, araba, kardan adam, tekne). Aşağıdaki
// tepside renkli parçalar duruyor: kare, dikdörtgen, üçgen, daire. Resimde yeri olan parçaya bas, parça uçup kalıptaki
// yerine oturur. Bütün parçalar yerleşince resim canlanır. Minik: tepside yalnız doğru parçalar. Çocuk: 2 şaşırtmaca
// parça (resimde olmayan şekil). Yetişkin: 3 şaşırtmaca, aynı şeklin yanlış boyu (boyut ayırt etme).
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const C = { x: 640, y: 300 };
const KN = { rect: 'dikdörtgen', sq: 'kare', tri: 'üçgen', circ: 'daire' };
const PICS = [
  { n: 'ev', p: [['rect', 0, 60, 240, 170, '#ffb04a'], ['tri', 0, -88, 290, 130, '#e8503a'], ['rect', 0, 100, 60, 90, '#8a5a2a'], ['sq', -80, 40, 54, 54, '#6ac8ff']] },
  { n: 'ağaç', p: [['rect', 0, 110, 50, 150, '#8a5a2a'], ['circ', 0, -50, 210, 210, '#3ab84a'], ['circ', -90, 10, 120, 120, '#5ad86a'], ['circ', 90, 10, 120, 120, '#5ad86a']] },
  { n: 'roket', p: [['rect', 0, 20, 100, 220, '#e8e8f4'], ['tri', 0, -145, 100, 110, '#e8303a'], ['tri', -70, 105, 60, 90, '#3a7aff'], ['tri', 70, 105, 60, 90, '#3a7aff'], ['circ', 0, -20, 56, 56, '#6ac8ff']] },
  { n: 'araba', p: [['rect', 0, 40, 380, 90, '#e8303a'], ['rect', -10, -40, 200, 80, '#ff6a5a'], ['circ', -115, 95, 84, 84, '#2a2a32'], ['circ', 115, 95, 84, 84, '#2a2a32']] },
  { n: 'kardan adam', p: [['circ', 0, 90, 200, 200, '#ffffff'], ['circ', 0, -60, 140, 140, '#f4f8ff'], ['rect', 0, -150, 90, 60, '#2a2a3a'], ['tri', 30, -60, 50, 26, '#ff8a1a']] },
  { n: 'tekne', p: [['rect', 0, 110, 340, 60, '#8a5a2a'], ['rect', -40, -10, 14, 230, '#5a3a1a'], ['tri', 30, -40, 120, 170, '#ffffff'], ['sq', 120, 60, 50, 50, '#ffd23a']] },
];
const DECOY = ['circ', 'tri', 'sq', 'rect'], DCOL = ['#c88aff', '#5ad8c8', '#ff9ac0', '#ffd23a'];

function piece(g, k, x, y, w, h, fill, stroke, dash) {
  g.save(); if (dash) g.setLineDash([10, 9]); g.beginPath();
  if (k === 'rect' || k === 'sq') g.rect(x - w / 2, y - h / 2, w, h); else if (k === 'tri') { g.moveTo(x, y - h / 2); g.lineTo(x + w / 2, y + h / 2); g.lineTo(x - w / 2, y + h / 2); g.closePath(); } else g.ellipse(x, y, w / 2, h / 2, 0, 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = dash ? 4 : 3; g.stroke(); } g.restore();
}

export class Tangram extends Game {
  static meta = {
    id: 'tangram', title: 'Parça Resim', tagline: 'Şekilleri yerine oturt, resmi tamamla!', category: 'Eğitim',
    color: '#ffb04a', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Kalıba bak', say: 'Kesik çizgili bir resim var. Hangi şekiller lazım?' },
      { text: 'Parçaya bas', say: 'Aşağıdaki tepside resme uyan parçaya bas, uçup yerine otursun!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.tray = []; this.slots = []; this.fly = []; this.doneT = -9;
    this.order = PICS.map((_, i) => i).sort(() => this.random() - .5);
    this.later(.4, () => this.newRound(true));
  }
  get progress() { return (this.done + (this.slots.length ? this.slots.filter(s => s.on).length / this.slots.length * .8 : 0)) / this.goal; }
  get items() { if (this.doneT > 0) return []; return this.tray.filter(t => t.slot).concat(this.tray.filter(t => !t.slot)); }
  endSub() { return `${this.done} resim tamamlandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newRound(first) {
    if (this.ending) return;
    const pic = PICS[this.order[this.done % PICS.length]]; this.pic = pic; this.doneT = -9;
    this.slots = pic.p.map(([k, x, y, w, h, c], i) => ({ k, x: C.x + x, y: C.y + y, w, h, c, i, on: false }));
    const tr = this.slots.map(s => ({ k: s.k, w: s.w, h: s.h, c: s.c, slot: s }));
    const nd = { toddler: 0, child: 2, adult: 3 }[this.profile];
    for (let i = 0; i < nd; i++) {
      if (this.profile === 'adult') { const s = this.slots[i % this.slots.length], f = i % 2 || Math.max(s.w, s.h) > 200 ? .55 : 1.5; tr.push({ k: s.k, w: s.w * f, h: s.h * f, c: s.c, slot: null }); }
      else { const used = new Set(this.slots.map(s => s.k)), free = DECOY.filter(d => !used.has(d) && !(d === 'sq' && used.has('rect')) && !(d === 'rect' && used.has('sq'))), k = free.length ? free[i % free.length] : 'tri'; tr.push({ k, w: 90, h: 90, c: DCOL[i % DCOL.length], slot: null }); }
    }
    tr.sort(() => this.random() - .5);
    const gap = 1180 / tr.length; tr.forEach((t, i) => { const sc = Math.min(1, 120 / Math.max(t.w, t.h)) * (this.profile === 'adult' ? 1 : 1); t.s = sc; t.x = 640 - gap * (tr.length - 1) / 2 + i * gap; t.y = 640; t.born = this.time + i * .07; });
    // yetişkinde yanlış boylar ölçeklenmeden aynı oranda küçültülür ki boy farkı görülsün
    if (this.profile === 'adult') { const sc = Math.min(...tr.map(t => 120 / Math.max(t.w, t.h))); tr.forEach(t => t.s = Math.max(sc, .35)); }
    this.tray = tr; this.ask = this.time;
    audio.say(first ? `Bir ${pic.n} resmi yapalım! Parçaları yerine oturt.` : `Şimdi bir ${pic.n} yapalım!`, true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.fly) f.t = Math.min(1, f.t + dt * 2.2);
    for (const f of this.fly.filter(f => f.t >= 1)) { f.slot.on = true; f.slot.landT = this.time; audio.sfx.hit(); this.fx.burst(f.slot.x, f.slot.y, { n: 12, colors: [f.slot.c, '#ffffff'], speed: 140, life: .45, size: 4 }); if (this.slots.every(s => s.on)) this.complete(); }
    this.fly = this.fly.filter(f => f.t < 1);
    if (!this.ending && this.doneT < 0 && this.time - this.ask > 10) { this.ask = this.time; this.hintT = this.time; const s = this.slots.find(s => !s.on && !this.fly.some(f => f.slot === s)); if (s) audio.say(`Bir ${KN[s.k]} lazım. Parlayan parçayı bul!`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.doneT > 0) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, t = this.tray.filter(t => Math.hypot(ev.x - t.x, ev.y - t.y) < 75 * tol).sort((a, b) => Math.hypot(ev.x - a.x, ev.y - a.y) - Math.hypot(ev.x - b.x, ev.y - b.y))[0]; if (!t) return true;
    if (t.slot) { this.tray.splice(this.tray.indexOf(t), 1); this.fly.push({ ...t, t: 0, x0: t.x, y0: t.y }); this.hits++; this.combo++; this.score += 8 + Math.min(8, this.combo * 2); audio.sfx.whoosh(); this.ask = this.time; }
    else { t.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(this.profile === 'adult' ? `Bu ${KN[t.k]} kalıba uymuyor, boyuna dikkat!` : `Resimde ${KN[t.k]} yok. Başka parça dene.`, true); } }
    return true;
  }
  complete() {
    this.doneT = this.time; this.done++; this.score += 25; audio.sfx.win(); this.fx.confetti(C.x, C.y - 60, ['#ffffff', '#ffd23a', this.slots[0].c], 70);
    this.later(.5, () => audio.say(`Harika bir ${this.pic.n}!`, true));
    if (this.done >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün resimleri tamamladın! Şekil ustası!', true); }); this.later(5, () => this.finish(true, 'ŞEKİL USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.2, () => this.showBanner(`ETAP ${st}`, 'Yeni resim!')); }
    this.later(3.4, () => this.newRound(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#e8f4ff', '#d4e8fa']); g.fillRect(0, 0, W, H);
    rrect(g, 300, 70, 680, 470, 28, 'rgba(255,255,255,.75)', 'rgba(120,160,210,.5)', 3);
    g.fillStyle = lg(g, 0, 560, 0, H, ['#c8a070', '#a8804a']); g.fillRect(0, 560, W, H - 560); rrect(g, 0, 552, W, 14, 4, '#d8b080');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const done = this.doneT > 0 ? clamp((this.time - this.doneT) / .6, 0, 1) : 0, bob = done ? Math.sin(t * 4) * 6 * done : 0;
    if (this.pic && this.pic.n === 'ağaç' && done) for (let i = 0; i < 5; i++) circle(g, C.x - 90 + i * 45, C.y - 70 + (i % 2) * 50, 12, '#e8303a');
    for (const s of this.slots) {
      if (s.on) { const k = clamp((this.time - s.landT) / .25, 0, 1), sq = 1 + .12 * Math.sin(k * Math.PI); g.save(); g.translate(s.x, s.y + bob); g.scale(sq, sq); piece(g, s.k, 0, 0, s.w, s.h, lg(g, 0, -s.h / 2, 0, s.h / 2, [shade(s.c, .2), s.c, shade(s.c, -.15)]), shade(s.c, -.35)); g.restore(); }
      else { const hl = this.profile === 'toddler' || (this.hintT && this.time - this.hintT < 3); piece(g, s.k, s.x, s.y, s.w, s.h, hl ? s.c + '33' : 'rgba(120,150,190,.08)', hl ? shade(s.c, -.2) : '#7a96b8', true); }
    }
    if (this.pic && done) { const p = this.pic.n; if (p === 'kardan adam') { circle(g, C.x - 22, C.y - 80 + bob, 8, '#1a1a1a'); circle(g, C.x + 22, C.y - 80 + bob, 8, '#1a1a1a'); for (let i = 0; i < 3; i++) circle(g, C.x, C.y + 50 + i * 36 + bob, 8, '#1a1a1a'); } if (p === 'roket') for (let i = 0; i < 3; i++) glow(g, C.x + (i - 1) * 26, C.y + 150 + bob, 40, '#ff9a3a', .7); if (p === 'ev') glow(g, C.x - 80, C.y + 40, 50, '#ffe27a', .6); }
    for (const tr of this.tray) { const k = clamp((this.time - tr.born) / .35, 0, 1), sh = tr.shake && this.time - tr.shake < .4 ? Math.sin(t * 60) * 7 : 0, hl = tr.slot && this.hintT && this.time - this.hintT < 3; if (hl) glow(g, tr.x, tr.y, 80, '#ffffff', .5 + .3 * Math.sin(t * 7)); softShadow(g, tr.x, tr.y + 50, 50, 8, .25, 0, 0); g.save(); g.translate(tr.x + sh, tr.y); g.scale(tr.s * k, tr.s * k); piece(g, tr.k, 0, 0, tr.w, tr.h, lg(g, 0, -tr.h / 2, 0, tr.h / 2, [shade(tr.c, .2), tr.c, shade(tr.c, -.15)]), shade(tr.c, -.35)); g.restore(); }
    for (const f of this.fly) { const e = f.t * f.t * (3 - 2 * f.t), s = f.s + (1 - f.s) * e; g.save(); g.translate(f.x0 + (f.slot.x - f.x0) * e, f.y0 + (f.slot.y - f.y0) * e - Math.sin(f.t * Math.PI) * 120); g.scale(s, s); piece(g, f.k, 0, 0, f.w, f.h, f.c, shade(f.c, -.35)); g.restore(); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 12, 400, 46, 23, 'rgba(255,255,255,.94)', '#ffb04a', 3); text(g, `RESİM: ${this.done} / ${this.goal}`, 640, 35, 20, '#5a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { piece(g, 'rect', x, y + s * .12, s * .5, s * .32, '#ffb04a', '#8a5a2a'); piece(g, 'tri', x, y - s * .17, s * .6, s * .26, '#e8503a', '#8a2a1a'); }
}
register(Tangram);
