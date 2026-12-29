// Robot Yap — atölyede robot parçaları dağınık duruyor. Robotu aşağıdan yukarı kur: önce bacaklar, sonra gövde, kollar,
// kafa ve en son anten! Sıradaki parçaya bas, parça yerine uçar. Robot tamamlanınca canlanır ve dans eder.
// Minik: yalnızca sıradaki parça vardır ve parlar. Çocuk: bütün parçalar dağınık. Yetişkin: iki renk parça karışık,
// yalnızca robotun rengindeki parça doğrudur; süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const ORDER = ['legs', 'body', 'arms', 'head', 'antenna'];
const PN = { legs: { n: 'bacaklar', acc: 'bacakları' }, body: { n: 'gövde', acc: 'gövdeyi' }, arms: { n: 'kollar', acc: 'kolları' }, head: { n: 'kafa', acc: 'kafayı' }, antenna: { n: 'anten', acc: 'anteni' } };
const RC = [{ c: '#3a9aff', n: 'mavi' }, { c: '#ff5a5a', n: 'kırmızı' }, { c: '#3ac86a', n: 'yeşil' }, { c: '#ffb020', n: 'turuncu' }, { c: '#a86aff', n: 'mor' }];
const RB = { x: 640, y: 560 };
// parçaların robot üzerindeki yeri (RB'ye göre)
const POS = { legs: [0, -40], body: [0, -150], arms: [0, -165], head: [0, -280], antenna: [0, -345] };
const SLOTS = [[170, 250], [170, 470], [330, 620], [1110, 250], [1110, 470], [950, 620], [330, 330], [950, 330], [200, 650], [1080, 650]];

function metal(g, c, x0, y0, x1, y1) { return lg(g, x0, y0, x1, y1, [shade(c, .35), c, shade(c, -.3)]); }
function part(g, k, x, y, s, col, t, live) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (k === 'legs') { for (const d of [-1, 1]) { rrect(g, d * 34 - 16, -50, 32, 70, 10, metal(g, '#9aa4b4', d * 34 - 16, 0, d * 34 + 16, 0)); rrect(g, d * 34 - 26, 14, 52, 26, 10, metal(g, col, 0, 14, 0, 40)); for (const yy of [-34, -14]) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(d * 34 - 14, yy); g.lineTo(d * 34 + 14, yy); g.stroke(); } } }
  else if (k === 'body') { rrect(g, -80, -70, 160, 140, 26, metal(g, col, -80, -70, 80, 70)); rrect(g, -52, -40, 104, 70, 12, '#1a2430'); for (let i = 0; i < 3; i++) circle(g, -28 + i * 28, -5, 10, live ? ['#ff5a5a', '#ffd02a', '#5aff8a'][i] : '#4a5a6a'); if (live) for (let i = 0; i < 3; i++) glow(g, -28 + i * 28, -5, 22, ['#ff5a5a', '#ffd02a', '#5aff8a'][i], .5 + .5 * Math.sin(t * 6 + i)); rrect(g, -40, 40, 80, 12, 6, 'rgba(255,255,255,.35)'); }
  else if (k === 'arms') { for (const d of [-1, 1]) { const sw = live ? Math.sin(t * 6 + d) * .5 : 0; g.save(); g.translate(d * 96, -40); g.rotate(d * (.25 + sw)); rrect(g, -14, 0, 28, 90, 12, metal(g, '#9aa4b4', -14, 0, 14, 0)); circle(g, 0, 0, 18, metal(g, col, -18, -18, 18, 18)); g.strokeStyle = '#5a6474'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(-12, 108); g.lineTo(-4, 92); g.lineTo(4, 92); g.lineTo(12, 108); g.stroke(); g.restore(); } }
  else if (k === 'head') { rrect(g, -60, -50, 120, 100, 24, metal(g, col, -60, -50, 60, 50)); rrect(g, -46, -28, 92, 50, 14, '#1a2430'); const bl = live && (t % 3) < .12 ? .2 : 1; for (const d of [-1, 1]) { ellipse(g, d * 22, -4, 12, 12 * bl, live ? '#7ae8ff' : '#4a6a7a'); if (live) glow(g, d * 22, -4, 22, '#7ae8ff', .5); } if (live) { g.strokeStyle = '#7ae8ff'; g.lineWidth = 3; g.beginPath(); g.arc(0, 8, 12, .3, Math.PI - .3); g.stroke(); } for (const d of [-1, 1]) rrect(g, d * 66 - 8, -16, 16, 32, 6, '#9aa4b4'); }
  else if (k === 'antenna') { g.strokeStyle = '#9aa4b4'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 20); g.lineTo(0, -16); g.stroke(); circle(g, 0, -22, 13, rg(g, -4, -26, 1, 0, -22, 14, ['#ffffff', live ? '#ff4a6a' : col, shade(col, -.4)])); if (live) glow(g, 0, -22, 30 + 6 * Math.sin(t * 8), '#ff6a8a', .7); rrect(g, -18, 16, 36, 10, 5, '#7a8494'); }
  g.restore();
}

export class Robot extends Game {
  static meta = {
    id: 'robot', title: 'Robot Yap', tagline: 'Parçaları sırayla tak, robotu canlandır!', category: 'Eğitim',
    color: '#3a9aff', music: 'happy', bpm: 110,
    tutorial: [
      { text: 'Aşağıdan başla', say: 'Robotu aşağıdan yukarı kuracağız. Önce bacaklar, sonra gövde!' },
      { text: 'Sıradaki parçaya bas', say: 'Sıradaki parçaya bas, robota uçsun. En son anteni tak, robot canlansın!' },
    ],
  };
  setup() {
    this.goal = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.built = 0; this.items = []; this.on = []; this.fly = []; this.live = -1;
    this.later(.4, () => this.newRobot(true));
  }
  get progress() { return (this.built + this.on.length / 5 * .9) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get need() { return ORDER[this.on.length]; }
  endSub() { return `${this.built} robot yapıldı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  isGood(it) { return it.k === this.need && it.c === this.col.c; }
  newRobot(first) {
    if (this.ending) return;
    this.col = RC[this.built % RC.length]; this.on = []; this.fly = []; this.live = -1;
    const slots = SLOTS.slice().sort(() => this.random() - .5); let si = 0;
    this.items = [];
    if (this.profile !== 'toddler') for (const k of ORDER) this.items.push({ k, c: this.col.c, x: slots[si][0], y: slots[si++][1], b: this.random() * 6 });
    if (this.profile === 'adult') { const alt = RC[(this.built + 2) % RC.length]; for (const k of ORDER) if (this.random() < .7 && si < slots.length) this.items.push({ k, c: alt.c, x: slots[si][0], y: slots[si++][1], b: this.random() * 6 }); }
    this.slots = slots.slice(si); this.sortItems(); this.spawnNext();
    audio.say(first ? `${this.col.n[0].toLocaleUpperCase('tr-TR') + this.col.n.slice(1)} bir robot yapalım! Önce bacakları bul.` : `Yeni robot ${this.col.n}! Bacaklardan başla.`, true);
  }
  spawnNext() { if (this.profile === 'toddler' && this.need) { const s = this.slots[this.on.length % this.slots.length] || [200, 400]; this.items = [{ k: this.need, c: this.col.c, x: s[0], y: s[1], b: 0 }]; } this.ask = this.time; }
  sortItems() { this.items.sort((a, b) => this.isGood(b) - this.isGood(a)); }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.fly) f.t = Math.min(1, f.t + dt * 2.6);
    if (this.need && !this.ending && this.live < 0 && this.time - this.ask > 9) { this.ask = this.time; audio.say(`Şimdi ${PN[this.need].acc} bul!`, true); }
    if (this.duration && this.time >= this.duration) this.finish(this.built >= 2, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.live >= 0 || !this.need) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, it = this.items.slice().sort((a, b) => Math.hypot(ev.x - a.x, ev.y - a.y) - Math.hypot(ev.x - b.x, ev.y - b.y))[0];
    if (!it || Math.hypot(ev.x - it.x, ev.y - it.y) > 95 * tol) return true;
    if (!this.isGood(it)) {
      it.shake = this.time; this.combo = 0; audio.sfx.bonk(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(it.k !== this.need ? `O ${PN[it.k].n}. Sırada ${PN[this.need].n} var!` : `Robotumuz ${this.col.n}! Aynı renk parçayı bul.`, true); }
      return true;
    }
    this.items.splice(this.items.indexOf(it), 1); this.fly.push({ k: it.k, x: it.x, y: it.y, t: 0 }); this.on.push(it.k);
    this.hits++; this.combo++; this.score += 10 + Math.min(10, this.combo * 2); audio.sfx.whoosh(); this.later(.35, () => { audio.sfx.hit(); this.fx.burst(RB.x + POS[it.k][0], RB.y + POS[it.k][1], { n: 14, colors: ['#ffffff', '#ffe27a', this.col.c], speed: 180, life: .6, size: 5 }); });
    if (this.on.length === 5) { this.later(.6, () => this.wake()); return true; }
    if (this.time - this.talkT > 1) { this.talkT = this.time; audio.say(`Tık! Şimdi ${PN[this.need].acc} bul!`, true); }
    this.sortItems(); this.spawnNext();
    return true;
  }
  wake() {
    this.live = this.time; this.built++; this.score += 40; audio.sfx.win(); this.fx.confetti(RB.x, RB.y - 220, [this.col.c, '#ffffff', '#ffe27a'], 60);
    audio.say(['Bip bop! Merhaba! Ben bir robotum!', 'Bip bip! Beni yaptığın için teşekkürler!', 'Robot canlandı! Dans ediyor!'][this.built % 3], true);
    if (this.built >= this.goal) { this.ending = true; this.later(2.6, () => { audio.sfx.cheer(); audio.say('Bütün robotları yaptın! Sen bir mühendissin!', true); }); this.later(5.2, () => this.finish(true, 'ROBOT USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.built / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2.2, () => this.showBanner(`ETAP ${st}`, 'Yeni robot!')); }
    this.later(3.4, () => this.newRobot(false));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#2a3a52', '#1a2638']); g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,180,255,.08)'; g.lineWidth = 2; for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = lg(g, 0, 600, 0, H, ['#4a5468', '#2a3040']); g.fillRect(0, 600, W, 120);
    for (let x = 0; x < W; x += 80) { g.fillStyle = (x / 80) % 2 ? '#ffd02a' : '#1a1a1a'; g.beginPath(); g.moveTo(x, 600); g.lineTo(x + 40, 600); g.lineTo(x + 20, 612); g.lineTo(x - 20, 612); g.fill(); }
    // kurulum platformu
    ellipse(g, RB.x, RB.y + 30, 170, 34, '#1a2230'); ellipse(g, RB.x, RB.y + 22, 160, 28, lg(g, RB.x - 160, 0, RB.x + 160, 0, ['#5a6a80', '#8a9ab0', '#4a5a70'])); ellipse(g, RB.x, RB.y + 22, 120, 18, 'rgba(120,200,255,.25)');
    // dişliler
    for (const [x, y, r] of [[90, 110, 50], [1190, 120, 60], [1200, 230, 30]]) { g.save(); g.translate(x, y); g.fillStyle = 'rgba(150,170,200,.18)'; for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); g.fillRect(-r * .14, -r * 1.15, r * .28, r * .3); } circle(g, 0, 0, r, 'rgba(150,170,200,.18)'); circle(g, 0, 0, r * .35, '#22304a'); g.restore(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const live = this.live >= 0, dance = live ? Math.sin((this.time - this.live) * 8) * 10 : 0, hop = live ? Math.abs(Math.sin((this.time - this.live) * 6)) * 16 : 0;
    // hayalet şablon
    if (!live && this.need) { g.save(); g.globalAlpha = .16 + .08 * Math.sin(t * 4); part(g, this.need, RB.x + POS[this.need][0], RB.y + POS[this.need][1], 1, '#ffffff', t, false); g.restore(); }
    softShadow(g, RB.x, RB.y + 22, 110, 18, .4, 0, 0);
    const done = this.on.filter(k => !this.fly.find(f => f.k === k && f.t < 1));
    for (const k of ORDER) if (done.includes(k)) part(g, k, RB.x + POS[k][0] + (k === 'legs' ? 0 : dance), RB.y + POS[k][1] - (k === 'legs' ? hop * .3 : hop), 1, this.col.c, t, live);
    for (const f of this.fly) if (f.t < 1) { const e = f.t * f.t * (3 - 2 * f.t), tx = RB.x + POS[f.k][0], ty = RB.y + POS[f.k][1]; part(g, f.k, f.x + (tx - f.x) * e, f.y + (ty - f.y) * e - Math.sin(f.t * Math.PI) * 120, .7 + .3 * e, this.col.c, t, false); }
    if (live) for (let i = 0; i < 5; i++) star(g, RB.x - 200 + i * 100, RB.y - 380 + Math.sin(t * 4 + i) * 20, 8, 'rgba(255,230,120,.8)');
    for (const it of this.items) {
      const sh = it.shake && this.time - it.shake < .4 ? Math.sin(t * 60) * 6 : 0, bob = Math.sin(t * 2 + it.b) * 5;
      if (this.profile === 'toddler' || (this.time - this.ask > 6 && this.isGood(it) && this.profile !== 'adult')) glow(g, it.x, it.y, 90, '#7ae8ff', .3 + .2 * Math.sin(t * 5));
      softShadow(g, it.x, it.y + 50, 60, 10, .3, 0, 0);
      part(g, it.k, it.x + sh, it.y + bob + (it.k === 'legs' ? 10 : it.k === 'antenna' ? 0 : 0), it.k === 'body' ? .62 : it.k === 'arms' ? .55 : .75, it.c, t, false);
    }
    vignette(g, .25, 460);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 400, 20, 480, 60, 30, 'rgba(255,255,255,.94)', this.col ? this.col.c : '#3a9aff', 4); text(g, live ? `ROBOT ÇALIŞIYOR! ${this.built} / ${this.goal}` : this.need ? `SIRADA: ${PN[this.need].n.toLocaleUpperCase('tr-TR')}  ·  ${this.on.length}/5` : '', 640, 50, 22, '#1a2a4a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { g.save(); g.translate(x, y + s * .42); g.scale(s / 480, s / 480); for (const k of ORDER) part(g, k, POS[k][0], POS[k][1], 1, '#3a9aff', t, true); g.restore(); }
}
register(Robot);
