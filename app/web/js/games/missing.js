// Ne Eksik? — sahnede hayvanlar sıralanır, iyice bak! Sonra perde kapanır ("Gözlerini kapat!"), perde açılınca bir hayvan
// kaybolmuştur. Aşağıdaki seçeneklerden kaybolan hayvana bas. Minik: 3 hayvan, 2 seçenek, perde kısa. Çocuk: 4 hayvan,
// 3 seçenek. Yetişkin: 5 hayvan, 4 seçenek ve perde açılınca kalanların yeri de karışır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { ANIMALS, drawAnimal } from './animals.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const STAGE_Y = 330;

export class Missing extends Game {
  static meta = {
    id: 'missing', title: 'Ne Eksik?', tagline: 'Hayvanlara iyi bak! Perde açılınca kim kaybolmuş, bul.', category: 'Eğitim',
    color: '#a83a5a', music: 'happy', bpm: 96,
    tutorial: [
      { text: 'İyi bak', say: 'Sahnedeki hayvanlara iyice bak, hepsini aklında tut.' },
      { text: 'Kim kayıp?', say: 'Perde kapanıp açılınca bir hayvan kaybolacak. Kaybolan hayvanı aşağıdan bul!' },
    ],
  };
  setup() {
    this.goal = { toddler: 5, child: 6, adult: 7 }[this.profile]; this.progressVisible = false;
    this.n = { toddler: 3, child: 4, adult: 5 }[this.profile]; this.no = { toddler: 2, child: 3, adult: 4 }[this.profile];
    this.q = []; this.ending = false; this.talkT = -9; this.row = []; this.opts = []; this.gone = null; this.phase = 'wait'; this.curtain = 0; this.cT = 0; this.found = -9;
    this.later(.4, () => this.newRound(true));
  }
  get progress() { return this.hits / this.goal; }
  get items() { if (this.phase !== 'ask') return []; return this.opts.filter(o => o.id === this.gone).concat(this.opts.filter(o => o.id !== this.gone)); }
  endSub() { return `${this.hits} kayıp hayvan bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  slot(i, n) { const gap = Math.min(230, 1100 / n); return { x: 640 - gap * (n - 1) / 2 + i * gap, y: STAGE_Y }; }
  newRound(first) {
    if (this.ending) return;
    const ids = ANIMALS.map(a => a.id).sort(() => this.random() - .5).slice(0, this.n);
    this.row = ids.map((id, i) => ({ id, ...this.slot(i, this.n), born: this.time + i * .15 }));
    this.phase = 'look'; this.gone = null; this.opts = []; this.curtain = 0;
    audio.say(first ? 'Sahneye hayvanlar çıktı! İyice bak, hepsini aklında tut.' : 'Yeni hayvanlar! İyi bak.', true);
    const look = { toddler: 4.5, child: 5, adult: 5.5 }[this.profile] + this.n * .15;
    this.later(look, () => { this.phase = 'close'; this.cT = this.time; audio.say('Gözlerini kapat! Perde kapanıyor.', true); audio.sfx.whoosh(); });
    this.later(look + 2.6, () => this.reveal());
  }
  reveal() {
    if (this.ending) return;
    const k = Math.floor(this.random() * this.row.length), g = this.row[k]; this.gone = g.id;
    const rest = this.row.filter(r => r !== g); if (this.profile === 'adult') rest.sort(() => this.random() - .5);
    this.row = rest.map((r, i) => ({ ...r, ...this.slot(i, rest.length), born: this.time }));
    const others = ANIMALS.map(a => a.id).filter(id => id !== g.id && (this.profile === 'adult' || !rest.some(r => r.id === id))).sort(() => this.random() - .5);
    let pool = others.slice(0, this.no - 1); if (this.profile === 'adult') { const seen = rest.map(r => r.id).filter(id => !pool.includes(id)); if (seen.length) pool[0] = seen[0]; }
    const ids = [g.id, ...pool].sort(() => this.random() - .5), gap = 1000 / ids.length;
    this.opts = ids.map((id, i) => ({ id, x: 640 - gap * (ids.length - 1) / 2 + i * gap, y: 605, born: this.time + .4 + i * .08 }));
    this.phase = 'open'; this.cT = this.time; audio.sfx.whoosh();
    this.later(1, () => { this.phase = 'ask'; this.ask = this.time; audio.say('Perde açıldı! Kim kayboldu?', true); });
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const target = this.phase === 'close' ? 1 : this.phase === 'open' || this.phase === 'ask' || this.phase === 'look' ? 0 : this.curtain; this.curtain += (target - this.curtain) * Math.min(1, dt * 4); if (this.back) this.back.t = Math.min(1, this.back.t + dt * 1.6);
    if (this.phase === 'ask' && !this.ending && this.time - this.ask > 10) { this.ask = this.time; audio.say(this.profile === 'toddler' ? 'Aşağıdaki hayvanlardan hangisi sahnede yok?' : 'Sahnede kimler var, say bakalım. Kim eksik?', true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.phase !== 'ask') return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, o = this.opts.find(o => Math.hypot(ev.x - o.x, ev.y - o.y) < 85 * tol); if (!o) return true;
    const A = ANIMALS.find(a => a.id === o.id);
    if (o.id === this.gone) {
      this.phase = 'found'; this.found = this.time; this.hits++; this.combo++; this.score += 15 + Math.min(10, this.combo * 2); audio.sfx.good(); audio.sfx.animal?.(o.id);
      const sl = this.slot(this.row.length, this.row.length + 1); this.back = { id: o.id, x: o.x, y: o.y, tx: sl.x, ty: STAGE_Y, t: 0 };
      this.fx.burst(o.x, o.y, { n: 18, colors: ['#ffe27a', '#ffffff', A.c], speed: 180, life: .7, size: 5 });
      audio.say([`Evet! ${A.nom} kaybolmuştu!`, `Buldun, ${A.nom} geri geldi!`, `Aferin, ${A.acc.toLocaleLowerCase('tr-TR')} buldun!`][this.hits % 3], true);
      if (this.hits >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Hafızan çok güçlü! Hepsini buldun!', true); }); this.later(5, () => this.finish(true, 'HAFIZA USTASI!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.hits / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Daha çok hayvan!')); }
      this.later(3, () => { this.back = null; this.newRound(false); });
    } else { o.shake = this.time; this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(this.row.some(r => r.id === o.id) ? `${A.nom} sahnede duruyor, bak!` : `${A.nom} hiç sahneye çıkmamıştı.`, true); } }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 300, 60, 640, 300, 760, ['#5a2a4a', '#3a1a32', '#1a0a18']); g.fillRect(0, 0, W, H);
    // sahne
    g.fillStyle = lg(g, 0, 410, 0, 470, ['#c8904a', '#8a5a2a']); g.beginPath(); g.moveTo(60, 410); g.lineTo(1220, 410); g.lineTo(1260, 470); g.lineTo(20, 470); g.fill(); rrect(g, 20, 466, 1240, 20, 4, '#5a3a1a');
    for (let x = 80; x < 1220; x += 90) { g.strokeStyle = 'rgba(90,50,20,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 412); g.lineTo(x - 10, 468); g.stroke(); }
    // kenar perdeler
    for (const s of [-1, 1]) { const x0 = s < 0 ? 0 : W - 90; g.fillStyle = lg(g, x0, 0, x0 + 90, 0, ['#a81a3a', '#e83a5a', '#a81a3a']); g.fillRect(x0, 0, 90, 480); }
    g.fillStyle = lg(g, 0, 0, 0, 70, ['#e83a5a', '#a81a3a']); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 50); for (let x = W; x >= 0; x -= 80) g.quadraticCurveTo(x - 40, 90, x - 80, 50); g.fill();
    // spot
    g.fillStyle = 'rgba(255,240,200,.07)'; g.beginPath(); g.moveTo(560, 0); g.lineTo(720, 0); g.lineTo(1000, 460); g.lineTo(280, 460); g.fill();
    rrect(g, 120, 520, 1040, 180, 26, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.2)', 2);
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const r of this.row) { const k = clamp((this.time - r.born) / .4, 0, 1); if (k <= 0) continue; softShadow(g, r.x, STAGE_Y + 82, 60 * k, 12, .35, 0, 0); drawAnimal(g, { id: r.id, moving: false, dir: 1 }, r.x, STAGE_Y + 10 - (1 - k) * 60, 1.35 * k, t, 0); }
    if (this.back) { const b = this.back, e = b.t * b.t * (3 - 2 * b.t); drawAnimal(g, { id: b.id, moving: true, dir: 1 }, b.x + (b.tx - b.x) * e, b.y + (b.ty + 10 - b.y) * e - Math.sin(b.t * Math.PI) * 120, 1.1 + .25 * e, t, 1); }
    // ana perde
    const cw = this.curtain * 640; if (cw > 2) { for (const s of [-1, 1]) { const x0 = s < 0 ? 0 : W - cw; g.fillStyle = lg(g, x0, 0, x0 + cw, 0, ['#b81a3a', '#e83a5a', '#a81a3a', '#d82a4a']); g.fillRect(x0, 40, cw, 440); g.strokeStyle = 'rgba(90,0,20,.35)'; g.lineWidth = 4; for (let x = x0 + 30; x < x0 + cw; x += 60) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + Math.sin(t + x) * 6, 480); g.stroke(); } } if (this.curtain > .9) { text(g, 'Gözlerini kapat!', 640, 250, 46, '#ffffff'); text(g, ['3', '2', '1'][clamp(Math.floor((this.time - this.cT) / .8), 0, 2)], 640, 330, 60, '#ffe27a'); } }
    for (const o of this.opts) { const k = clamp((this.time - o.born) / .35, 0, 1); if (k <= 0) continue; const sh = o.shake && this.time - o.shake < .4 ? Math.sin(t * 60) * 8 : 0, hl = this.phase === 'found' && o.id === this.gone; circle(g, o.x + sh, o.y, 78 * k, hl ? 'rgba(255,226,90,.5)' : 'rgba(255,255,255,.14)', hl ? '#ffe27a' : 'rgba(255,255,255,.4)', 3); if (!(this.back && o.id === this.gone)) drawAnimal(g, { id: o.id, moving: false, dir: 1 }, o.x + sh, o.y + 4, 1.0 * k, t, 0); }
    if (this.phase === 'look') { const left = Math.max(0, Math.ceil(({ toddler: 4.5, child: 5, adult: 5.5 }[this.profile] + this.n * .15) - (this.time - (this.row[0]?.born || this.time)))); rrect(g, 540, 520, 200, 60, 30, 'rgba(255,255,255,.9)', '#a83a5a', 3); text(g, `BAK: ${left}`, 640, 550, 30, '#5a1a2a', { stroke: null, shadowBlur: 0 }); }
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 990, 70, 250, 46, 23, 'rgba(255,255,255,.94)', '#a83a5a', 3); text(g, `BULUNAN: ${this.hits} / ${this.goal}`, 1115, 93, 19, '#5a1a2a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .42, y - s * .35, s * .84, s * .7, 10, '#3a1a32'); g.fillStyle = '#e83a5a'; g.fillRect(x - s * .42, y - s * .35, s * .16, s * .7); g.fillRect(x + s * .26, y - s * .35, s * .16, s * .7); drawAnimal(g, { id: 'cat', moving: false, dir: 1 }, x - s * .05, y + s * .02, s / 200, t, 0); text(g, '?', x + s * .15, y - s * .12, s * .25, '#ffe27a'); }
}
register(Missing);
