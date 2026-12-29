// Boyama Kitabı — yere çizilmiş büyük bir boyama sayfası. Alttaki boya kovasına bas (fırça o renge bulanır),
// sonra resmin bir parçasına bas: boya, bastığın yerden dalga dalga yayılarak o parçayı doldurur.
// Minik: kova yok, bastığın parça kendi rengiyle boyanır. Çocuk: ses "Güneşi sarıya boya!" der.
// Yetişkin: sırayla iki görev, yanlış renk boyayı siler, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const COL = {
  red: { name: 'KIRMIZI', dat: 'kırmızıya', c: '#e83a2a' }, yellow: { name: 'SARI', dat: 'sarıya', c: '#ffd02a' }, blue: { name: 'MAVİ', dat: 'maviye', c: '#3a8ae8' },
  green: { name: 'YEŞİL', dat: 'yeşile', c: '#4ab83a' }, orange: { name: 'TURUNCU', dat: 'turuncuya', c: '#ff8a1a' }, purple: { name: 'MOR', dat: 'mora', c: '#9a4ad8' },
  brown: { name: 'KAHVERENGİ', dat: 'kahverengiye', c: '#9a5a2a' }, pink: { name: 'PEMBE', dat: 'pembeye', c: '#ff8ab8' },
};
// sayfalar: her parça bir yol, doğal rengi ve Türkçe adı (belirtme hâli)
const PAGES = [
  { name: 'Ev', parts: [
    { id: 'sun', acc: 'Güneşi', col: 'yellow', path: p => p.arc(1080, 230, 70, 0, TAU) },
    { id: 'roof', acc: 'Çatıyı', col: 'red', path: p => { p.moveTo(380, 330); p.lineTo(640, 170); p.lineTo(900, 330); p.closePath(); } },
    { id: 'wall', acc: 'Duvarı', col: 'orange', path: p => p.rect(420, 330, 440, 290) },
    { id: 'door', acc: 'Kapıyı', col: 'brown', path: p => { p.moveTo(590, 620); p.lineTo(590, 480); p.arc(640, 480, 50, Math.PI, 0); p.lineTo(690, 620); p.closePath(); } },
    { id: 'win1', acc: 'Pencereyi', col: 'blue', path: p => p.rect(460, 390, 100, 90) },
    { id: 'win2', acc: 'Öbür pencereyi', col: 'blue', path: p => p.rect(720, 390, 100, 90) },
    { id: 'tree', acc: 'Ağacı', col: 'green', path: p => { p.arc(190, 330, 110, 0, TAU); } },
    { id: 'trunk', acc: 'Ağacın gövdesini', col: 'brown', path: p => p.rect(165, 430, 50, 190) },
  ] },
  { name: 'Kelebek', parts: [
    { id: 'body', acc: 'Kelebeğin gövdesini', col: 'brown', path: p => p.ellipse(640, 420, 28, 170, 0, 0, TAU) },
    { id: 'lw1', acc: 'Sol üst kanadı', col: 'purple', path: p => p.ellipse(470, 320, 170, 120, -.5, 0, TAU) },
    { id: 'rw1', acc: 'Sağ üst kanadı', col: 'purple', path: p => p.ellipse(810, 320, 170, 120, .5, 0, TAU) },
    { id: 'lw2', acc: 'Sol alt kanadı', col: 'pink', path: p => p.ellipse(500, 530, 120, 90, .4, 0, TAU) },
    { id: 'rw2', acc: 'Sağ alt kanadı', col: 'pink', path: p => p.ellipse(780, 530, 120, 90, -.4, 0, TAU) },
    { id: 'flower', acc: 'Çiçeği', col: 'red', path: p => p.arc(160, 560, 70, 0, TAU) },
    { id: 'leaf', acc: 'Yaprağı', col: 'green', path: p => p.ellipse(1110, 560, 110, 55, -.4, 0, TAU) },
    { id: 'sun', acc: 'Güneşi', col: 'yellow', path: p => p.arc(1110, 220, 66, 0, TAU) },
  ] },
  { name: 'Gemi', parts: [
    { id: 'sea', acc: 'Denizi', col: 'blue', path: p => { p.moveTo(80, 560); for (let x = 80; x <= 1200; x += 40) p.quadraticCurveTo(x + 20, 540, x + 40, 560); p.lineTo(1200, 660); p.lineTo(80, 660); p.closePath(); } },
    { id: 'hull', acc: 'Geminin gövdesini', col: 'red', path: p => { p.moveTo(380, 470); p.lineTo(900, 470); p.lineTo(820, 570); p.lineTo(460, 570); p.closePath(); } },
    { id: 'sail1', acc: 'Büyük yelkeni', col: 'yellow', path: p => { p.moveTo(630, 160); p.lineTo(630, 450); p.lineTo(420, 450); p.closePath(); } },
    { id: 'sail2', acc: 'Küçük yelkeni', col: 'orange', path: p => { p.moveTo(660, 210); p.lineTo(660, 450); p.lineTo(830, 450); p.closePath(); } },
    { id: 'flag', acc: 'Bayrağı', col: 'green', path: p => { p.moveTo(645, 110); p.lineTo(730, 135); p.lineTo(645, 160); p.closePath(); } },
    { id: 'sun', acc: 'Güneşi', col: 'yellow', path: p => p.arc(1080, 200, 66, 0, TAU) },
    { id: 'fish', acc: 'Balığı', col: 'purple', path: p => { p.ellipse(220, 610, 60, 30, 0, 0, TAU); p.moveTo(270, 610); p.lineTo(310, 580); p.lineTo(310, 640); p.closePath(); } },
  ] },
];
const BUCKETS = ['red', 'yellow', 'blue', 'green', 'orange', 'purple', 'brown', 'pink'];

export class Paint extends Game {
  static meta = {
    id: 'paint', title: 'Boyama Kitabı', tagline: 'Boya kovasına bas, sonra resme bas: kocaman bir boyama sayfası!', category: 'Eğitim',
    color: '#ff8ab8', music: 'calm', bpm: 90,
    tutorial: [
      { text: 'Önce boya kovasına bas', say: 'Yerde kocaman bir boyama sayfası var! Önce bir boya kovasına bas.' },
      { text: 'Sonra resme bas, boyansın', say: 'Sonra resmin bir parçasına bas. Boya oraya yayılır!' },
    ],
  };
  setup() {
    this.goalPages = { toddler: 2, child: 3, adult: 3 }[this.profile];
    this.duration = this.profile === 'adult' ? 180 : 0; this.progressVisible = false;
    this.order = [...PAGES.keys()].sort(() => this.random() - .5);
    this.pages = 0; this.q = []; this.ending = false; this.talkT = -9; this.brush = null;
    this.buckets = BUCKETS.map((id, i) => ({ id, x: 175 + i * 133, y: 700 - 22 }));
    this.ctx = document.createElement('canvas').getContext('2d');
    this.newPage(true);
  }
  get progress() { return (this.pages + this.parts.filter(p => p.fill).length / this.parts.length) / this.goalPages; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.pages} sayfa boyandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  get usesBuckets() { return this.profile !== 'toddler'; }
  newPage(first) {
    const P = PAGES[this.order[this.pages % PAGES.length]]; this.page = P;
    this.parts = P.parts.map(d => { const p = new Path2D(); d.path(p); return { ...d, p, fill: null, wave: null }; });
    this.task = null; this.brush = null;
    this.later(first ? .4 : 1.2, () => { audio.say(this.usesBuckets ? `${P.name} resmi! Önce bir boya kovasına bas.` : `${P.name} resmi! Resmin bir yerine bas, boyansın!`, true); this.later(2.6, () => this.nextTask()); });
  }
  nextTask() {
    if (!this.usesBuckets || this.ending) return;
    const left = this.parts.filter(p => (p.wave ? p.wave.col : p.fill) !== p.col);
    if (!left.length) return;
    this.task = left[Math.floor(this.random() * left.length)];
    audio.say(`${this.task.acc} ${COL[this.task.col].dat} boya!`, true);
  }
  hitPart(x, y) { for (let i = this.parts.length - 1; i >= 0; i--) if (this.ctx.isPointInPath(this.parts[i].p, x, y)) return this.parts[i]; return null; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const p of this.parts) if (p.wave) { p.wave.r += dt * 900; if (p.wave.r > 1400) { p.fill = p.wave.col; p.wave = null; this.checkDone(); } }
    if (this.duration && this.time >= this.duration) this.finish(this.pages >= 2, 'SÜRE BİTTİ!');
  }
  checkDone() {
    if (this.ending || this.pageDone) return;
    const done = this.usesBuckets ? this.parts.every(p => p.fill === p.col) : this.parts.every(p => p.fill);
    if (!done) return;
    this.pageDone = true; this.pages++; this.hits++; this.score += 100;
    audio.sfx.cheer(); this.fx.confetti(640, 360, Object.values(COL).map(c => c.c), 70);
    if (this.pages >= this.goalPages) { this.ending = true; audio.say('Harika bir ressamsın! Bütün sayfalar rengârenk oldu!', true); this.later(3, () => this.finish(true, 'MİNİK RESSAM!')); return; }
    audio.say('Sayfa bitti! Ne güzel boyadın! Şimdi yeni sayfa.', true);
    this.stage = Math.min(3, this.pages + 1);
    this.later(3, () => { this.pageDone = false; this.newPage(false); });
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.pageDone) return true;
    if (this.usesBuckets) {
      const b = this.buckets.find(b => Math.hypot(ev.x - b.x, (ev.y - b.y) * 1.3) < (ev.source === 'camera' ? 80 : 62));
      if (b) { this.brush = b.id; audio.sfx.drip(); this.fx.burst(b.x, b.y - 30, { n: 12, colors: [COL[b.id].c, '#ffffff'], speed: 200, life: .5, size: 6, gravity: 500, dir: -Math.PI / 2, spread: 1.6 }); if (this.time - this.talkT > .8) { this.talkT = this.time; audio.say(COL[b.id].name.charAt(0) + COL[b.id].name.slice(1).toLocaleLowerCase('tr-TR') + '!', true); } return true; }
    }
    const part = this.hitPart(ev.x, ev.y);
    if (!part) return true;
    if (!this.usesBuckets) { if (!part.fill && !part.wave) { this.splash(part, ev, part.col); this.score += 10; audio.say([`${COL[part.col].name.charAt(0)}${COL[part.col].name.slice(1).toLocaleLowerCase('tr-TR')}!`, 'Çok güzel!', 'Aferin!'][this.parts.filter(p => p.fill || p.wave).length % 3], true); } return true; }
    if (!this.brush) { if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Önce bir boya kovasına bas!', true); } return true; }
    if ((part.wave ? part.wave.col : part.fill) === this.brush) return true;
    this.splash(part, ev, this.brush);
    const t = this.task;
    if (t && part === t) {
      if (this.brush === t.col) { this.task = null; this.score += 20; this.combo++; audio.sfx.good(); this.later(.6, () => { if (!this.parts.every(p => p.fill === p.col || (p.wave && p.wave.col === p.col))) { audio.say('Aferin! Doğru renk!', true); this.later(1.4, () => this.nextTask()); } }); }
      else { this.combo = 0; audio.say(`Bu ${COL[this.brush].name.toLocaleLowerCase('tr-TR')} oldu. ${t.acc} ${COL[t.col].dat} boyamalıyız!`, true); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); } }
    } else if (t && this.time - this.talkT > 2) { this.talkT = this.time; audio.say(`Şimdi ${t.acc.charAt(0).toLocaleLowerCase('tr-TR') + t.acc.slice(1)} boyayalım.`, true); }
    return true;
  }
  splash(part, ev, col) { part.wave = { x: ev.x, y: ev.y, r: 0, col, old: part.fill }; audio.sfx.splash(.5); this.fx.burst(ev.x, ev.y, { n: 16, colors: [COL[col].c, shade(COL[col].c, .3)], speed: 260, life: .5, size: 7, gravity: 400 }); }

  paper() {
    if (this._paper) return this._paper;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._paper = c;
    g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${120 + Math.random() * 60},${110 + Math.random() * 50},90,${Math.random() * .06})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    const v = g.createRadialGradient(640, 360, 300, 640, 360, 820); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(90,70,40,.25)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    return c;
  }
  fillPart(g, part, col, t) {
    const c = COL[col].c; g.fillStyle = c; g.fill(part.p);
    // boya dokusu: fırça izi ve hafif ışık
    g.save(); g.clip(part.p); g.globalAlpha = .18; g.strokeStyle = shade(c, .4); g.lineWidth = 14; for (let y = 0; y < H; y += 26) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(400, y + 12, 800, y - 12, W, y + 6); g.stroke(); } g.restore();
  }
  draw(g, t) {
    g.drawImage(this.paper(), 0, 0);
    for (const p of this.parts) {
      if (p.fill) this.fillPart(g, p, p.fill, t);
      if (p.wave) { g.save(); g.clip(p.p); g.beginPath(); g.arc(p.wave.x, p.wave.y, p.wave.r, 0, TAU); g.clip(); this.fillPart(g, p, p.wave.col, t); g.restore(); }
      if (this.task === p && !p.wave) { g.save(); g.globalAlpha = .25 + .2 * Math.sin(t * 5); g.fillStyle = COL[p.col].c; g.fill(p.p); g.restore(); }
    }
    g.save(); g.lineJoin = 'round'; g.strokeStyle = '#2a2a2a'; g.lineWidth = 8; for (const p of this.parts) g.stroke(p.p); g.restore();
    if (this.usesBuckets) for (const b of this.buckets) {
      const sel = this.brush === b.id, c = COL[b.id].c, y = b.y - (sel ? 10 : 0);
      softShadow(g, b.x, y + 14, 50, 14, .35, 4, 4);
      rrect(g, b.x - 44, y - 46, 88, 58, 12, lg(g, b.x - 44, 0, b.x + 44, 0, ['#b8bcc4', '#f0f2f6', '#8a8e96']));
      ellipse(g, b.x, y - 46, 44, 14, shade(c, -.25)); ellipse(g, b.x, y - 47, 38, 10, rg(g, b.x - 10, y - 50, 1, b.x, y - 47, 40, [shade(c, .35), c]));
      if (sel) { g.save(); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.ellipse(b.x, y - 20, 58, 46, 0, 0, TAU); g.stroke(); g.restore(); }
      if (this.task && this.profile !== 'adult' && this.task.col === b.id && !sel) { g.save(); g.globalAlpha = .4 + .3 * Math.sin(t * 6); g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.ellipse(b.x, y - 20, 60, 48, 0, 0, TAU); g.stroke(); g.restore(); }
    }
    vignette(g, .12, 460);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 8, w = 400, h = 92;
    g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 16; g.shadowOffsetY = 6; rrect(g, x0, y0, w, h, 28, '#ffffff', null); g.restore();
    const c = this.task ? COL[this.task.col] : this.brush ? COL[this.brush] : null;
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 24, null, c ? c.c : '#ff8ab8', 5);
    circle(g, x0 + 52, y0 + h / 2, 30, c ? c.c : lg(g, x0 + 22, 0, x0 + 82, 0, ['#e83a2a', '#ffd02a', '#3a8ae8']), '#2a2a2a', 3);
    if (this.task) { text(g, this.task.acc.toLocaleUpperCase('tr-TR'), 690, y0 + 34, this.task.acc.length > 12 ? 20 : 26, '#2a2a2a', { stroke: null, shadowBlur: 0 }); text(g, `${COL[this.task.col].dat} boya`, 690, y0 + 68, 24, shade(COL[this.task.col].c, -.3), { stroke: null, shadowBlur: 0 }); }
    else { text(g, 'BOYAMA KİTABI', 690, y0 + 34, 28, '#2a2a2a', { stroke: null, shadowBlur: 0 }); text(g, `${this.parts.filter(p => p.fill).length} / ${this.parts.length}`, 690, y0 + 68, 26, '#8a5a8a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { for (let i = 0; i < 3; i++) { const c = COL[['red', 'yellow', 'blue'][i]].c; rrect(g, x - s + i * s * .7, y - s * .3, s * .55, s * .7, 8, c, '#2a2a2a', 3); } }
}
register(Paint);
