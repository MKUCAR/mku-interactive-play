// Domino Yolu — masada domino sırası var. Sıranın son taşının sağ yarısında kaç nokta varsa, aşağıdaki taşlardan sol
// yarısında aynı sayıda nokta olanı seç: taş uçup sıraya eklenir. Yol tamamlanınca büyük İT düğmesi çıkar: basınca bütün
// taşlar tık tık tık sırayla devrilir. Minik: 1–3 nokta, noktalar renkli (renk de ipucu), 2 seçenek. Çocuk: 1–6 nokta,
// 3 seçenek. Yetişkin: 0–6 nokta, 4 seçenek, benzer sayılar şaşırtır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const DOTC = ['#888888', '#e8303a', '#3a8aff', '#2ab84a', '#ff8a1a', '#a050e8', '#e83a9a'];
const NUM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı'];
const TW = 128, TH = 64, BTN = { x: 1110, y: 420, r: 72 };
const PIPS = { 0: [], 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };

function tile(g, x, y, a, b, s, colored, rot, hl) {
  g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
  rrect(g, -TW / 2 + 3, -TH / 2 + 6, TW, TH, 10, 'rgba(0,0,0,.25)');
  rrect(g, -TW / 2, -TH / 2, TW, TH, 10, lg(g, 0, -TH / 2, 0, TH / 2, ['#ffffff', '#f4f0e6', '#dcd6c8']), hl || '#3a3a3a', hl ? 5 : 2);
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -TH / 2 + 8); g.lineTo(0, TH / 2 - 8); g.stroke(); circle(g, 0, 0, 3, '#c8a040');
  for (const [n, cx] of [[a, -TW / 4], [b, TW / 4]]) for (const [px, py] of PIPS[n] || []) { const c = colored ? DOTC[n] : '#1a1a1a'; circle(g, cx + px * 16, py * 16, 6.5, rg(g, cx + px * 16 - 2, py * 16 - 2, 1, cx + px * 16, py * 16, 7, [shade(c, .4), c])); }
  g.restore();
}

export class Domino extends Game {
  static meta = {
    id: 'domino', title: 'Domino Yolu', tagline: 'Noktaları say, eşleşen dominoyu ekle, sonra hepsini devir!', category: 'Eğitim',
    color: '#3a3a3a', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Noktaları say', say: 'Son dominonun sağ tarafındaki noktaları say.' },
      { text: 'Eşini bul', say: 'Aşağıdan sol tarafında aynı sayıda nokta olan dominoyu seç. Yol bitince İT düğmesine bas!' },
    ],
  };
  setup() {
    this.goal = 3; this.progressVisible = false; this.q = []; this.ending = false; this.talkT = -9; this.done = 0;
    this.max = { toddler: 3, child: 6, adult: 6 }[this.profile]; this.min = this.profile === 'adult' ? 0 : 1; this.nopt = { toddler: 2, child: 3, adult: 4 }[this.profile];
    this.len = { toddler: 3, child: 5, adult: 6 }[this.profile]; this.colored = this.profile === 'toddler';
    this.chain = []; this.opts = []; this.fly = null; this.push = -1; this.ready = false;
    this.later(.4, () => this.newRound(true));
  }
  get progress() { return (this.done + (this.chain.length - 1) / this.len * .9) / this.goal; }
  get items() { if (this.ready) return [BTN]; if (this.fly || this.push >= 0) return []; const need = this.chain.at(-1)?.b; return this.opts.filter(o => o.a === need).concat(this.opts.filter(o => o.a !== need)); }
  endSub() { return `${this.done} domino yolu devrildi`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  rnd() { return this.min + Math.floor(this.random() * (this.max - this.min + 1)); }
  slot(i) { const n = this.len + 1, gap = Math.min(TW + 14, 1000 / n), x0 = 640 - gap * (n - 1) / 2 - 40; return { x: x0 + i * gap, y: 250 + Math.sin(i * .9) * 34, rot: Math.sin(i * .9 + .5) * .12 }; }
  newRound(first) {
    if (this.ending) return;
    this.push = -1; this.ready = false; this.chain = [{ a: this.rnd(), b: this.rnd(), ...this.slot(0) }];
    this.deal(); audio.say(first ? 'Domino yolu yapalım! Son taşın sağındaki noktaları say ve eşini bul.' : 'Yeni domino yolu!', true);
  }
  deal() {
    const need = this.chain.at(-1).b, vals = [need]; let tr = 0;
    while (vals.length < this.nopt && tr++ < 60) { let v = this.rnd(); if (this.profile === 'adult' && this.random() < .6) v = clamp(need + (this.random() < .5 ? -1 : 1), this.min, this.max); if (!vals.includes(v)) vals.push(v); }
    vals.sort(() => this.random() - .5);
    const n = vals.length, gap = 230; this.opts = vals.map((v, i) => ({ a: v, b: this.rnd(), x: 640 - gap * (n - 1) / 2 + i * gap, y: 575, born: this.time + i * .08 }));
    this.ask = this.time;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.fly) { this.fly.t = Math.min(1, this.fly.t + dt * 2.2); if (this.fly.t >= 1) { const f = this.fly; this.fly = null; this.chain.push({ a: f.o.a, b: f.o.b, ...this.slot(this.chain.length) }); audio.sfx.hit(); if (this.chain.length > this.len) { this.ready = true; this.opts = []; audio.say('Yol tamam! Şimdi büyük İT düğmesine bas!', true); } else this.deal(); } }
    if (this.push >= 0) { const k = Math.floor((this.time - this.push) / .22); if (k !== this.lastK && k < this.chain.length) { this.lastK = k; audio.sfx.tick ? audio.sfx.tick() : audio.sfx.pop(1.2); } }
    if (!this.ending && !this.fly && this.push < 0 && this.time - this.ask > 10) { this.ask = this.time; const n = this.chain.at(-1)?.b; audio.say(this.ready ? 'İT düğmesine bas!' : `Solunda ${NUM[n]} nokta olan dominoyu bul.`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.fly || this.push >= 0) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1;
    if (this.ready) {
      if (Math.hypot(ev.x - BTN.x, ev.y - BTN.y) < BTN.r * tol) { this.ready = false; this.push = this.time; this.lastK = -1; audio.sfx.whoosh(); const dur = this.chain.length * .22 + .5; this.later(dur, () => this.roundDone()); }
      return true;
    }
    const o = this.opts.find(o => Math.abs(ev.x - o.x) < (TW * .65) * tol && Math.abs(ev.y - o.y) < (TH * 1.1) * tol); if (!o) return true;
    const need = this.chain.at(-1).b;
    if (o.a === need) { this.opts.splice(this.opts.indexOf(o), 1); this.fly = { o, t: 0, x: o.x, y: o.y }; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.good(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say([`Evet, ${NUM[need]}!`, 'Doğru eş!', 'Aferin!'][this.hits % 3], true); } }
    else { o.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(`Bunda ${NUM[o.a]} nokta var. Bize ${NUM[need]} lazım.`, true); } }
    return true;
  }
  roundDone() {
    this.done++; this.score += 30; audio.sfx.win(); this.fx.confetti(640, 260, ['#ffffff', '#3a3a3a', '#ffd23a', '#e8303a'], 70); this.push = -1;
    audio.say(['Tık tık tık! Hepsi devrildi!', 'Harika bir domino yolu!', 'Şıkır şıkır devrildi!'][this.done % 3], true);
    if (this.done >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Domino ustası oldun!', true); }); this.later(5, () => this.finish(true, 'DOMİNO USTASI!')); return; }
    this.stage = this.done + 1; this.later(1.8, () => this.showBanner(`ETAP ${this.stage}`, 'Yeni yol!')); this.later(3.2, () => this.newRound(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 330, 60, 640, 360, 820, ['#3aa86a', '#1a7a4a', '#0a4a2a']); g.fillRect(0, 0, W, H);
    let sd = 53; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2500; i++) circle(g, r() * W, r() * H, .7, `rgba(0,0,0,${.06 + r() * .08})`);
    g.strokeStyle = '#8a5a2a'; g.lineWidth = 28; g.strokeRect(0, 0, W, H); g.strokeStyle = '#c8904a'; g.lineWidth = 6; g.strokeRect(14, 14, W - 28, H - 28);
    rrect(g, 120, 470, 1040, 210, 24, 'rgba(0,0,0,.18)');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    this.chain.forEach((d, i) => {
      let rot = d.rot, sy = 1, dy = 0; if (this.push >= 0) { const k = clamp((this.time - this.push - i * .22) / .25, 0, 1); rot += k * .5; sy = 1 - k * .35; dy = k * 14; }
      g.save(); g.translate(d.x, d.y + dy); g.scale(1, sy); tile(g, 0, 0, d.a, d.b, 1, this.colored, rot); g.restore();
    });
    const last = this.chain.at(-1);
    if (last && !this.ready && this.push < 0 && !this.fly) { const p = .5 + .5 * Math.sin(t * 5); g.save(); g.translate(last.x, last.y); g.rotate(last.rot); g.strokeStyle = `rgba(255,226,90,${.5 + .5 * p})`; g.lineWidth = 6; g.strokeRect(4, -TH / 2 - 6, TW / 2 + 2, TH + 12); g.restore(); const sl = this.slot(this.chain.length); g.save(); g.setLineDash([10, 8]); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.strokeRect(sl.x - TW / 2, sl.y - TH / 2, TW, TH); g.restore(); }
    for (const o of this.opts) { const k = clamp((this.time - o.born) / .35, 0, 1), sh = o.shake && this.time - o.shake < .4 ? Math.sin(t * 60) * 7 : 0; if (k > 0) tile(g, o.x + sh, o.y, o.a, o.b, 1.45 * k, this.colored, 0, this.profile === 'toddler' ? null : null); }
    if (this.fly) { const f = this.fly, e = f.t * f.t * (3 - 2 * f.t), sl = this.slot(this.chain.length); tile(g, f.x + (sl.x - f.x) * e, f.y + (sl.y - f.y) * e - Math.sin(f.t * Math.PI) * 100, f.o.a, f.o.b, 1.45 - .45 * e, this.colored, sl.rot * e + f.t * TAU); }
    if (this.ready) { const p = .5 + .5 * Math.sin(t * 6); glow(g, BTN.x, BTN.y, BTN.r + 40, '#ff5a3a', .5 + .3 * p); softShadow(g, BTN.x, BTN.y + BTN.r - 6, BTN.r, 14, .35, 0, 0); circle(g, BTN.x, BTN.y + 8, BTN.r, '#8a1a1a'); circle(g, BTN.x, BTN.y, BTN.r, rg(g, BTN.x - 20, BTN.y - 24, 6, BTN.x, BTN.y, BTN.r, ['#ff9a7a', '#e8303a', '#a81a1a'])); text(g, 'İT!', BTN.x, BTN.y, 40, '#ffffff'); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 40, 400, 48, 24, 'rgba(255,255,255,.94)', '#1a1a1a', 3); text(g, `YOL ${Math.min(this.done + 1, this.goal)}/${this.goal}  ·  TAŞ ${Math.max(0, this.chain.length - 1)}/${this.len}`, 640, 64, 20, '#1a1a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { tile(g, x - s * .12, y - s * .1, 3, 5, s / 220, false, -.2); tile(g, x + s * .12, y + s * .14, 5, 2, s / 220, false, .15); }
}
register(Domino);
