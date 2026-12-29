// Ayı Diyor Ki — zeminde renkli büyük daireler var. Sahnede ayı ve yaramaz kedi konuşur. Yalnızca AYI "Ayı diyor ki:
// kırmızıya bas!" derse yapılır; KEDİ söylediğinde hiçbir yere basılmaz, beklenir (dinleme ve dürtü kontrolü).
// Minik: yalnız ayı konuşur, renk dairesi parlar. Çocuk: ara sıra kedi şaşırtır. Yetişkin: kedi daha sık ve ayı bazen
// iki adımlı komut verir ("önce sarı, sonra yeşil").
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, star, vignette } from '../core/gfx.js';
import { drawAnimal } from './animals.js';
import * as audio from '../core/audio.js';

const PADS = [
  { n: 'kırmızı', d: 'kırmızıya', c: '#ff3a4a', x: 200, y: 560 }, { n: 'mavi', d: 'maviye', c: '#2a7aff', x: 500, y: 600 },
  { n: 'sarı', d: 'sarıya', c: '#ffc81a', x: 780, y: 600 }, { n: 'yeşil', d: 'yeşile', c: '#2ab84a', x: 1080, y: 560 },
];

function bear(g, x, y, s, talk, t) {
  g.save(); g.translate(x, y); g.scale(s, s);
  ellipse(g, 0, 110, 90, 80, '#a8703a'); ellipse(g, 0, 120, 58, 52, '#e8c8a0');
  circle(g, -56, -58, 26, '#a8703a'); circle(g, 56, -58, 26, '#a8703a'); circle(g, -56, -58, 13, '#e8b090'); circle(g, 56, -58, 13, '#e8b090');
  circle(g, 0, 0, 74, rg(g, -20, -26, 6, 0, 0, 74, ['#c8905a', '#a8703a', '#7a4a1a'])); ellipse(g, 0, 24, 34, 26, '#e8c8a0'); circle(g, 0, 12, 10, '#2a1a0a');
  circle(g, -26, -14, 8, '#1a1a1a'); circle(g, 26, -14, 8, '#1a1a1a'); circle(g, -23, -17, 2.5, '#ffffff'); circle(g, 27, -17, 2.5, '#ffffff');
  if (talk) ellipse(g, 0, 36, 10, 6 + Math.abs(Math.sin(t * 14)) * 7, '#7a2a2a'); else { g.strokeStyle = '#2a1a0a'; g.lineWidth = 3; g.beginPath(); g.arc(0, 28, 12, .2, Math.PI - .2); g.stroke(); }
  g.restore();
}

export class Bearsays extends Game {
  static meta = {
    id: 'bearsays', title: 'Ayı Diyor Ki', tagline: 'Yalnız ayı söylerse yap! Kedi söylerse kıpırdama.', category: 'Eğitim',
    color: '#a8703a', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Ayıyı dinle', say: 'Ayı diyor ki derse, söylediği renge bas!' },
      { text: 'Kediye kanma', say: 'Yaramaz kedi söylerse hiçbir yere basma, bekle!' },
    ],
  };
  setup() {
    this.goal = { toddler: 8, child: 10, adult: 12 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.ok = 0; this.cmd = null; this.speakT = -9; this.flash = {}; this.lastTrick = 0;
    this.later(.5, () => this.next(true));
  }
  get progress() { return this.ok / this.goal; }
  get pads() { const c = this.cmd; if (!c || c.trick || c.done) return []; const p = PADS[c.seq[c.at]]; return [p].concat(PADS.filter(q => q !== p)); }
  endSub() { return `${this.ok} komut doğru`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  next(first) {
    if (this.ending) return;
    const P = this.profile, trick = P !== 'toddler' && this.ok > 0 && this.lastTrick > 1 && this.random() < (P === 'adult' ? .35 : .25);
    const a = Math.floor(this.random() * 4); let b = a; for (let k = 0; k < 6 && b === a; k++) b = Math.floor(this.random() * 4);
    const two = !trick && P === 'adult' && this.ok >= 3 && this.random() < .4;
    this.cmd = { trick, seq: two ? [a, b] : [a], at: 0, born: this.time, done: false }; this.lastTrick = trick ? 0 : this.lastTrick + 1;
    this.speakT = this.time;
    const say = trick ? `${PADS[a].d[0].toLocaleUpperCase('tr-TR') + PADS[a].d.slice(1)} bas!` : two ? `Ayı diyor ki: önce ${PADS[a].d}, sonra ${PADS[b].d} bas!` : `Ayı diyor ki: ${PADS[a].d} bas!`;
    audio.say(first ? `Oyun başlıyor! ${say}` : say, true);
    if (trick) this.later(first ? 5.5 : 4.2, () => { if (this.cmd && this.cmd.trick && !this.cmd.done) { this.cmd.done = true; this.ok++; this.hits++; this.score += 15; audio.sfx.good(); audio.say(['Aferin, kanmadın! Kedi söylemişti.', 'Süper dinledin! Ayı demedi.', 'Harika! Kediyi yakaladın!'][this.ok % 3], true); this.after(); } });
  }
  after() { const st = Math.min(3, 1 + Math.floor(this.ok / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.2, () => this.showBanner(`ETAP ${st}`, 'Dikkatle dinle!')); } if (this.ok >= this.goal) { this.ending = true; this.later(1.6, () => { audio.sfx.cheer(); this.fx.confetti(640, 200, PADS.map(p => p.c), 90); audio.say('Mükemmel dinleyici! Ayı seninle gurur duyuyor!', true); }); this.later(4.6, () => this.finish(true, 'SÜPER DİNLEYİCİ!')); return; } this.later(2.2, () => this.next(false)); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    const c = this.cmd; if (c && !c.trick && !c.done && !this.ending && this.time - Math.max(c.born, this.ask || 0) > 9) { this.ask = this.time; this.hintT = this.time; this.speakT = this.time; audio.say(`Ayı diyor ki: ${PADS[c.seq[c.at]].d} bas!`, true); }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    const c = this.cmd; if (this.ending || !c || c.done) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, i = PADS.findIndex(p => Math.hypot(ev.x - p.x, (ev.y - p.y) * 1.6) < 120 * tol); if (i < 0) return true;
    this.flash[i] = this.time;
    if (c.trick) { c.done = true; this.combo = 0; this.misses++; audio.sfx.bonk(); audio.say('Eyvah! Onu kedi söyledi, ayı demedi. Bir dahakine bekle!', true); this.later(2.6, () => this.next(false)); return true; }
    if (i === c.seq[c.at]) { c.at++; audio.sfx.pop(1.2 + c.at * .1); if (c.at >= c.seq.length) { c.done = true; this.ok++; this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.good(); this.fx.burst(PADS[i].x, PADS[i].y, { n: 16, colors: [PADS[i].c, '#ffffff'], speed: 180, life: .5, size: 5 }); if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(['Doğru!', 'Aferin!', 'Harika!'][this.ok % 3], true); } this.after(); } }
    else { this.combo = 0; this.misses++; audio.sfx.bonk(); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(`O ${PADS[i].n}. Ayı ${PADS[c.seq[c.at]].d} demişti.`, true); } }
    return true;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, 380, ['#5a2a6a', '#8a4a8a']); g.fillRect(0, 0, W, 380);
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#c8303a' : '#e8404a'; g.beginPath(); g.moveTo(i * 150 - 20, 0); g.quadraticCurveTo(i * 150 + 75, 60, i * 150 + 170, 0); g.fill(); }
    g.fillStyle = lg(g, 0, 380, 0, H, ['#e8c890', '#c8a060']); g.fillRect(0, 380, W, H - 380); for (let x = 0; x < W; x += 90) { g.strokeStyle = 'rgba(120,80,30,.2)'; g.beginPath(); g.moveTo(x, 380); g.lineTo(x - 60, H); g.stroke(); }
    rrect(g, 0, 372, W, 14, 4, '#a87a3a');
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const c = this.cmd, talking = this.time - this.speakT < 2.2, catTalk = c && c.trick && talking, bearTalk = c && !c.trick && talking;
    glow(g, catTalk ? 900 : 380, 250, 200, '#fff2c8', .25);
    bear(g, 380, 230, .9, bearTalk, t);
    drawAnimal(g, { id: 'cat', moving: false, dir: -1 }, 900, 300, 1.2, t, 1);
    if (catTalk) { const k = Math.abs(Math.sin(t * 14)); ellipse(g, 870, 268, 6, 3 + k * 4, '#7a2a2a'); }
    if (c && talking) {
      const bx = catTalk ? 900 : 380, by = 70, p = PADS[c.seq[0]];
      rrect(g, bx - 150, by - 40, 300, 84, 24, '#ffffff', catTalk ? '#c88aff' : '#a8703a', 4); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(bx - 20, by + 42); g.lineTo(bx + 10, by + 42); g.lineTo(bx - 4, by + 70); g.fill();
      circle(g, bx - 90, by + 2, 26, p.c, '#ffffff', 3); if (c.seq.length > 1) { text(g, '→', bx - 40, by + 2, 30, '#5a3a1a', { stroke: null, shadowBlur: 0 }); circle(g, bx + 10, by + 2, 26, PADS[c.seq[1]].c, '#ffffff', 3); }
      text(g, catTalk ? 'MİYAV!' : 'AYI DİYOR Kİ', bx + (c.seq.length > 1 ? 85 : 40), by + 2, c.seq.length > 1 ? 16 : 20, catTalk ? '#8a4ac8' : '#7a4a1a', { stroke: null, shadowBlur: 0 });
    }
    PADS.forEach((p, i) => {
      const fl = this.flash[i] && this.time - this.flash[i] < .3 ? 1 : 0, want = c && !c.trick && !c.done && c.seq[c.at] === i && (this.profile === 'toddler' || (this.hintT && this.time - this.hintT < 3));
      if (want) glow(g, p.x, p.y, 150, p.c, .5 + .3 * Math.sin(t * 7));
      ellipse(g, p.x, p.y + 12, 120, 54, 'rgba(0,0,0,.25)'); ellipse(g, p.x, p.y - fl * 4, 120, 54, rg(g, p.x - 30, p.y - 20, 10, p.x, p.y, 130, [shade(p.c, .45), p.c, shade(p.c, -.25)]), 0); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
      text(g, p.n.toLocaleUpperCase('tr-TR'), p.x, p.y, 22, '#ffffff');
    });
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 540, 16, 200, 44, 22, 'rgba(255,255,255,.92)', '#a8703a', 2); text(g, `DOĞRU: ${this.ok} / ${this.goal}`, 640, 38, 18, '#5a3a1a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { bear(g, x, y - s * .05, s / 300, false, t); }
}
register(Bearsays);
