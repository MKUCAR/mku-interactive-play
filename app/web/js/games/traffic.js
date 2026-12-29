// Trafik Lambası — yaya geçidinden karşıya geç. Yeşil yanınca yürü, kırmızı yanınca heykel gibi dur!
// Kırmızıda arabalar geçitten geçer, yeşilde durma çizgisinde bekler. Karşı kaldırıma varınca tur biter.
// Minik: kıpırdamak ceza değildir, durunca alkış. Çocuk: kırmızıda kıpırdarsan ses uyarır, puan alamazsın.
// Yetişkin: kırmızıda kıpırdayan başa döner, ışıklar daha hızlı değişir, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, footMarker } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const ROAD = { y0: 170, y1: 560 }, CROSS = { x0: 520, x1: 760 };
const SIDE = { top: 120, bottom: 620 };
const CARCOL = ['#d8302a', '#2a6ad8', '#f0c020', '#f4f4f4', '#2a2a30', '#3aa84a', '#e87a1a'];

export function car(g, x, y, dir, col, t, kind) {
  g.save(); g.translate(x, y); g.scale(dir, 1);
  const L = kind ? 150 : 120, Wd = kind ? 66 : 58;
  softShadow(g, 6, 10, L * .55, Wd * .55, .5, 0, 0);
  rrect(g, -L / 2, -Wd / 2, L, Wd, 18, lg(g, 0, -Wd / 2, 0, Wd / 2, [shade(col, .35), col, shade(col, -.35)]));
  for (const k of [-1, 1]) for (const xx of [-L * .3, L * .3]) rrect(g, xx - 14, k * Wd / 2 - (k > 0 ? 4 : 2), 28, 6, 3, '#111');
  rrect(g, L * .08, -Wd / 2 + 7, L * .2, Wd - 14, 8, lg(g, L * .08, 0, L * .28, 0, ['#8ab8e0', '#2a4a6a']));
  rrect(g, -L * .3, -Wd / 2 + 8, L * .14, Wd - 16, 6, lg(g, -L * .3, 0, -L * .16, 0, ['#2a4a6a', '#6a98c0']));
  rrect(g, -L * .16, -Wd / 2 + 6, L * .24, Wd - 12, 8, lg(g, 0, -Wd / 2, 0, Wd / 2, [shade(col, .5), shade(col, .1)]));
  for (const k of [-1, 1]) { ellipse(g, L / 2 - 6, k * (Wd / 2 - 11), 5, 7, '#fff8d0'); ellipse(g, -L / 2 + 4, k * (Wd / 2 - 11), 3, 7, '#c81818'); }
  g.restore();
}
function walker(g, x, y, s, col, walking, t) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = 9;
  circle(g, 0, -42, 10, col);
  if (walking) { const a = Math.sin(t * 6) * .5; g.beginPath(); g.moveTo(0, -28); g.lineTo(0, 4); g.stroke(); for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, 4); g.lineTo(Math.sin(a * k) * 22, 36); g.stroke(); g.beginPath(); g.moveTo(0, -24); g.lineTo(-Math.sin(a * k) * 18, -2); g.stroke(); } }
  else { g.lineWidth = 12; g.beginPath(); g.moveTo(0, -28); g.lineTo(0, 6); g.stroke(); g.lineWidth = 8; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 6, 4); g.lineTo(k * 6, 38); g.stroke(); g.beginPath(); g.moveTo(k * 7, -24); g.lineTo(k * 9, 4); g.stroke(); } }
  g.restore();
}

export class Traffic extends Game {
  static meta = {
    id: 'traffic', title: 'Trafik Lambası', tagline: 'Yeşilde yürü, kırmızıda heykel gibi dur! Karşıya güvenle geç.', category: 'Hareket',
    color: '#3ac84a', music: 'drive', bpm: 100,
    tutorial: [
      { text: 'Yeşil yanınca yürü', say: 'Yaya geçidinden karşıya geçeceğiz. Yeşil yanınca yürü!' },
      { text: 'Kırmızı yanınca dur!', say: 'Kırmızı yanınca heykel gibi dur! Arabalar geçiyor!' },
    ],
  };
  setup() {
    this.goalRounds = { toddler: 3, child: 4, adult: 6 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.rounds = 0; this.q = []; this.ending = false; this.talkT = -9;
    this.dir = -1; this.me = null; this.meT = -9; this.cars = []; this.carT = 0; this.back = false;
    this.setPhase('red', 2.2);
    this.later(.4, () => audio.say('Kırmızı yanıyor. Bekle! Yeşil yanınca karşıya yürü.', true));
  }
  get progress() { return (this.rounds + clamp(this.frac, 0, 1) * .9) / this.goalRounds; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get frac() { if (!this.me) return 0; const from = this.dir < 0 ? SIDE.bottom : SIDE.top, to = this.dir < 0 ? SIDE.top : SIDE.bottom; return (this.me.y - from) / (to - from); }
  endSub() { return `${this.rounds} kez karşıya geçtin`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  get pads() { return [{ x: (CROSS.x0 + CROSS.x1) / 2, y: this.dir < 0 ? SIDE.top - 30 : SIDE.bottom + 30 }]; }
  setPhase(p, len) {
    this.phase = p; this.phaseT = 0; this.phaseLen = len; this.moved = 0; this.anchor = this.me ? { ...this.me } : null; this.caught = false;
    if (p === 'green') { audio.sfx.good(); if (this.time > 1) audio.say(this.back ? 'Yeşil! Ama önce başa dön.' : ['Yeşil! Yürü!', 'Yeşil yandı, karşıya yürü!', 'Haydi, yeşil!'][Math.floor(this.random() * 3)], true); }
    if (p === 'yellow') audio.sfx.tick();
    if (p === 'red') { audio.sfx.bonk(); if (this.time > 1) audio.say(['Kırmızı! Dur!', 'Heykel ol! Kırmızı!', 'Dur! Arabalar geliyor!'][Math.floor(this.random() * 3)], true); }
  }
  nextPhase() {
    const fast = this.profile === 'adult' ? .7 : this.profile === 'toddler' ? 1.3 : 1, r = this.random();
    if (this.phase === 'green') { if (this.profile === 'toddler') this.setPhase('red', 2.2); else this.setPhase('yellow', 1); }
    else if (this.phase === 'yellow') this.setPhase('red', (2 + r * 2) * fast);
    else {
      if (!this.caught && this.anchor && this.status === 'running' && !this.ending) { this.score += 15; this.hits++; if (this.profile === 'toddler' || r < .5) audio.say(['Harika durdun!', 'Tam bir heykel!', 'Hiç kıpırdamadın!'][Math.floor(r * 3)], true); this.fx.pop(this.me.x, this.me.y - 80, '+15', '#ffffff', 36); }
      this.setPhase('green', (2.5 + r * 2.5) * fast);
    }
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const ft = this.feet().filter(f => f.grounded !== false);
    if (ft.length) { const x = ft.reduce((a, f) => a + f.x, 0) / ft.length, y = ft.reduce((a, f) => a + f.y, 0) / ft.length; this.setMe(x, y); }
    this.phaseT += dt; if (this.phaseT >= this.phaseLen && !this.ending) this.nextPhase();
    // kırmızıda kıpırdama denetimi (ilk 0,7 sn tanınır)
    if (this.phase === 'red' && this.me && this.phaseT > .7 && !this.ending) {
      if (!this.anchor) this.anchor = { ...this.me };
      const d = Math.hypot(this.me.x - this.anchor.x, this.me.y - this.anchor.y);
      if (d > 55 && !this.caught) {
        this.caught = true; this.combo = 0; audio.sfx.hit();
        if (this.profile === 'toddler') audio.say('Dur dur! Kırmızı yanıyor!', true);
        else if (this.profile === 'child') { this.misses++; audio.say('Kıpırdadın! Kırmızıda durmalıyız.', true); }
        else { this.misses++; this.back = true; this.score = Math.max(0, this.score - 10); audio.say('Kıpırdadın! Başa dön.', true); }
      }
    }
    if (this.back && this.frac <= .05) { this.back = false; audio.say('Tamam! Şimdi yeşili bekle.', true); }
    // karşıya ulaştı mı?
    if (this.me && !this.back && !this.ending && this.frac >= 1 && this.time - this.meT < 1.5) this.arrive();
    // arabalar
    this.carT -= dt;
    if (this.carT <= 0) { this.carT = 1.2 + this.random() * 1.6; const lane = this.random() < .5 ? 0 : 1; if (!this.cars.some(c => c.lane === lane && Math.abs(c.x - (lane ? W + 120 : -120)) < 260)) this.cars.push({ lane, x: lane ? W + 120 : -120, v: 0, col: CARCOL[Math.floor(this.random() * CARCOL.length)], kind: this.random() < .25 }); }
    const go = this.phase === 'red';
    for (const c of this.cars) {
      const dir = c.lane ? -1 : 1, stop = c.lane ? CROSS.x1 + 100 : CROSS.x0 - 100, ahead = this.cars.filter(o => o !== c && o.lane === c.lane && (o.x - c.x) * dir > 0).sort((a, b) => (a.x - b.x) * dir)[0];
      let target = 320;
      if (!go && (stop - c.x) * dir > 0 && (stop - c.x) * dir < 200) target = Math.max(0, ((stop - c.x) * dir - 10) * 2);
      if (ahead && (ahead.x - c.x) * dir < 190) target = Math.min(target, Math.max(0, ((ahead.x - c.x) * dir - 170) * 2));
      c.v += clamp(target - c.v, -900 * dt, 500 * dt); c.x += c.v * dir * dt;
    }
    this.cars = this.cars.filter(c => c.x > -200 && c.x < W + 200);
    if (this.duration && this.time >= this.duration) this.finish(this.rounds >= Math.ceil(this.goalRounds * .5), 'SÜRE BİTTİ!');
  }
  setMe(x, y) { if (this.me) { this.moved += Math.hypot(x - this.me.x, y - this.me.y); } this.me = { x, y }; this.meT = this.time; }
  arrive() {
    this.rounds++; this.hits++; this.score += 50; this.dir *= -1; audio.sfx.cheer();
    this.fx.confetti(this.me.x, this.me.y - 40, ['#3ac84a', '#ffffff', '#ffd040'], 50);
    if (this.rounds >= this.goalRounds) { this.ending = true; audio.say('Bravo! Trafik kurallarını çok iyi biliyorsun!', true); this.later(3, () => this.finish(true, 'TRAFİK USTASI!')); return; }
    audio.say(['Karşıya geçtin! Şimdi geri dönelim.', 'Aferin! Güvenle geçtin. Şimdi geri.', 'Harika! Bir daha karşıya!'][this.rounds % 3], true);
    const st = Math.min(3, 1 + Math.floor(this.rounds / (this.goalRounds / 3)));
    if (st !== this.stage) { this.stage = st; this.later(2.4, () => this.showBanner(`ETAP ${st}`, 'Işıklar hızlanıyor!')); }
  }
  touch(ev) {
    if (this.status !== 'running') return false;
    if (ev.source !== 'camera' && (ev.kind === 'down' || ev.kind === 'move')) this.setMe(ev.x, ev.y);
    return true;
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    // kaldırımlar: taş döşeme
    const pave = (y0, y1) => { g.fillStyle = '#b8b0a4'; g.fillRect(0, y0, W, y1 - y0); for (let y = y0; y < y1; y += 46) for (let x = ((y - y0) / 46 % 2) * 46 - 46; x < W; x += 92) { rrect(g, x + 2, y + 2, 88, 42, 4, lg(g, 0, y, 0, y + 44, ['#d0c8bc', '#aaa296'])); } g.fillStyle = 'rgba(60,50,40,.15)'; for (let i = 0; i < 2000; i++) g.fillRect(Math.random() * W, y0 + Math.random() * (y1 - y0), 2, 2); };
    pave(0, ROAD.y0); pave(ROAD.y1, H);
    g.drawImage(bake('asphalt', W, ROAD.y1 - ROAD.y0, { uA: [.3, .3, .32], uWear: .45, uCrack: .25 }, null, 9), 0, ROAD.y0, W, ROAD.y1 - ROAD.y0);
    // kaldırım taşı (bordür) ve gölgesi
    for (const [y, d] of [[ROAD.y0, 1], [ROAD.y1, -1]]) { g.fillStyle = lg(g, 0, y - 14 * d, 0, y, ['#e8e4dc', '#9a968e']); g.fillRect(0, Math.min(y, y - 14 * d), W, 14); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, d > 0 ? y : y - 20, W, 20 * (d > 0 ? .5 : .5)); }
    // şerit çizgileri
    g.fillStyle = 'rgba(255,255,255,.75)'; for (let x = 0; x < W; x += 110) if (x + 60 < CROSS.x0 - 60 || x > CROSS.x1 + 60) g.fillRect(x, (ROAD.y0 + ROAD.y1) / 2 - 4, 60, 8);
    // durma çizgileri
    g.fillRect(CROSS.x0 - 60, (ROAD.y0 + ROAD.y1) / 2, 10, (ROAD.y1 - ROAD.y0) / 2 - 10); g.fillRect(CROSS.x1 + 50, ROAD.y0 + 10, 10, (ROAD.y1 - ROAD.y0) / 2 - 10);
    // zebra çizgileri (yıpranmış boya)
    for (let y = ROAD.y0 + 18; y < ROAD.y1 - 30; y += 56) { g.fillStyle = 'rgba(250,250,245,.92)'; g.fillRect(CROSS.x0, y, CROSS.x1 - CROSS.x0, 32); }
    g.save(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .5})`; g.fillRect(CROSS.x0 + Math.random() * (CROSS.x1 - CROSS.x0), ROAD.y0 + Math.random() * (ROAD.y1 - ROAD.y0), 3 + Math.random() * 6, 2); } g.restore();
    g.globalCompositeOperation = 'destination-over'; g.drawImage(bake('asphalt', W, ROAD.y1 - ROAD.y0, { uA: [.3, .3, .32], uWear: .45, uCrack: .25 }, null, 9), 0, ROAD.y0, W, ROAD.y1 - ROAD.y0); g.globalCompositeOperation = 'source-over';
    // ağaçlar ve banklar kaldırımda
    for (const [x, y] of [[120, 60], [330, 70], [960, 60], [1170, 70], [140, 660], [1150, 660], [360, 670], [930, 670]]) { softShadow(g, x + 20, y + 20, 70, 50, .45, 0, 0); g.fillStyle = '#5a4a3a'; g.fillRect(x - 40, y - 40, 80, 80); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = (i % 7) * 7; circle(g, x + Math.cos(a) * d, y + Math.sin(a) * d * .9, 30 - (i % 5) * 2, rg(g, x + Math.cos(a) * d - 8, y + Math.sin(a) * d - 8, 2, x + Math.cos(a) * d, y + Math.sin(a) * d, 30, ['#7ac04a', '#3a7a22', '#1e4a12'])); } }
    return c;
  }
  light(g, x, y, t, s = .72) {
    g.save(); g.translate(x, y); g.scale(s, s); x = 0; y = 0;
    softShadow(g, x + 10, y + 120, 30, 12, .45, 0, 0);
    rrect(g, x - 6, y + 40, 12, 80, 4, lg(g, x - 6, 0, x + 6, 0, ['#4a4a50', '#8a8a92', '#3a3a40']));
    rrect(g, x - 54, y - 120, 108, 170, 18, lg(g, x - 54, 0, x + 54, 0, ['#1a1a1e', '#3a3a40', '#141418']), '#0a0a0c', 3);
    const red = this.phase === 'red' || this.phase === 'yellow', blink = this.phase === 'yellow' ? (Math.sin(t * 16) > 0) : true;
    for (const [k, on, col] of [[0, red && blink, '#ff2a1a'], [1, this.phase === 'green', '#2aff6a']]) {
      const cy = y - 78 + k * 82; circle(g, x, cy, 36, '#050506');
      if (on) { glow(g, x, cy, 120, col, .6); circle(g, x, cy, 34, rg(g, x - 8, cy - 8, 2, x, cy, 36, [shade(col, .5), col, shade(col, -.4)])); walker(g, x, cy + 6, .62, '#111', k === 1, t); }
      else { circle(g, x, cy, 34, k ? '#0e2a16' : '#2a0e0c'); walker(g, x, cy + 6, .62, k ? '#1a4a2a' : '#4a1a16', k === 1, 0); }
    }
    if (this.phase !== 'yellow') { const k = 1 - this.phaseT / this.phaseLen; rrect(g, x - 44, y + 34, 88, 8, 4, 'rgba(255,255,255,.12)'); rrect(g, x - 44, y + 34, 88 * clamp(k, 0, 1), 8, 4, this.phase === 'red' ? '#ff4a3a' : '#3aff7a'); }
    g.restore();
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const col = this.phase === 'green' ? '#3aff6a' : this.phase === 'yellow' ? '#ffc81a' : '#ff3a2a';
    g.save(); g.globalAlpha = .55 + .25 * Math.sin(t * 6); g.strokeStyle = col; g.lineWidth = 8; g.shadowColor = col; g.shadowBlur = 24; g.strokeRect(CROSS.x0 - 8, ROAD.y0 - 4, CROSS.x1 - CROSS.x0 + 16, ROAD.y1 - ROAD.y0 + 8); g.restore();
    // varış hedefi
    const tg = this.pads[0]; if (!this.back) { glow(g, tg.x, tg.y, 110, '#fff6a0', .25 + .15 * Math.sin(t * 4)); text(g, this.dir < 0 ? '▲' : '▼', tg.x, tg.y + 14, 44, '#fff6c0', { stroke: 'rgba(0,0,0,.5)', shadowBlur: 8 }); }
    for (const c of this.cars) car(g, c.x, c.lane ? (ROAD.y0 + ROAD.y1) / 2 + 92 : (ROAD.y0 + ROAD.y1) / 2 - 92, c.lane ? -1 : 1, c.col, t, c.kind);
    this.light(g, 372, 92, t); this.light(g, 860, 640, t);
    if (this.me && this.time - this.meT < 1.5) footMarker(g, { x: this.me.x, y: this.me.y, player: 1, grounded: true }, t);
    vignette(g, .22, 440);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 8, w = 400, h = 92, col = this.phase === 'green' ? '#2ab84a' : this.phase === 'yellow' ? '#e8a810' : '#e0302a';
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 28, '#ffffff', null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 24, null, col, 6);
    circle(g, x0 + 52, y0 + h / 2, 32, col); walker(g, x0 + 52, y0 + h / 2 + 6, .6, '#ffffff', this.phase === 'green', t);
    text(g, this.back ? 'BAŞA DÖN' : this.phase === 'green' ? 'YÜRÜ!' : this.phase === 'yellow' ? 'HAZIRLAN' : 'DUR!', 690, y0 + 40, 38, col, { stroke: null, shadowBlur: 0 });
    text(g, `${this.rounds} / ${this.goalRounds} geçiş`, 690, y0 + 74, 22, '#555', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .35, y - s * .8, s * .7, s * 1.5, 12, '#2a2a30'); circle(g, x, y - s * .4, s * .24, '#ff3a2a'); circle(g, x, y + s * .3, s * .24, '#3aff6a'); }
}
register(Traffic);
