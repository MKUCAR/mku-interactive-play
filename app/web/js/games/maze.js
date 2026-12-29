// Labirent — fare peynirine ulaşmak istiyor! Farenin yanındaki parlayan karelerden birine bas: fare oraya yürür.
// Duvarlardan geçilmez. Peynire varınca yeni labirent. Minik: 4×3 küçük labirent, doğru yol hafifçe görünür.
// Çocuk: 6×4. Yetişkin: 8×5, yol ipucu yok, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

function mouse(g, x, y, s, t, dir, moving) {
  g.save(); g.translate(x, y); g.scale(s * (dir < 0 ? -1 : 1), s);
  const b = moving ? Math.sin(t * 20) * 2 : 0;
  g.strokeStyle = '#d88a9a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-22, 4); g.quadraticCurveTo(-40, 0 + Math.sin(t * 6) * 6, -46, -12); g.stroke();
  ellipse(g, 0, 4 + b, 24, 17, rg(g, -6, -4, 2, 0, 4, 26, ['#e8e4ec', '#b8b4c4', '#8a869a']));
  circle(g, 20, -4 + b, 13, rg(g, 16, -8, 2, 20, -4, 14, ['#f0ecf4', '#b8b4c4']));
  for (const d of [-1, 1]) { circle(g, 14 + d * 2, -16 + b + d * 2, 9, '#c8c4d4'); circle(g, 14 + d * 2, -16 + b + d * 2, 5, '#ffb0c0'); }
  circle(g, 25, -7 + b, 3, '#1a1a1a'); circle(g, 24, -8 + b, 1, '#ffffff'); circle(g, 33, -2 + b, 3.5, '#ff7a9a');
  g.strokeStyle = 'rgba(60,60,70,.6)'; g.lineWidth = 1; for (const d of [-1, 0, 1]) { g.beginPath(); g.moveTo(30, 0 + b); g.lineTo(44, -2 + d * 5 + b); g.stroke(); }
  g.restore();
}
function cheese(g, x, y, s, t) {
  g.save(); g.translate(x, y + Math.sin(t * 3) * 3); g.scale(s, s); glow(g, 0, 0, 40, '#ffe060', .4);
  g.fillStyle = lg(g, -26, -20, 26, 20, ['#fff0a0', '#ffd02a', '#e8a810']); g.beginPath(); g.moveTo(-26, 16); g.lineTo(26, 16); g.lineTo(26, -4); g.lineTo(-26, -20); g.closePath(); g.fill();
  g.fillStyle = '#ffe880'; g.beginPath(); g.moveTo(-26, -20); g.lineTo(26, -4); g.lineTo(30, -10); g.lineTo(-20, -24); g.closePath(); g.fill();
  for (const [dx, dy, r] of [[-10, 2, 5], [8, 6, 4], [16, -2, 3], [-2, 10, 3]]) circle(g, dx, dy, r, '#d89a10');
  g.restore();
}

export class Maze extends Game {
  static meta = {
    id: 'maze', title: 'Labirent', tagline: 'Fareye yol göster, peynire ulaşsın!', category: 'Eğitim',
    color: '#ffb020', music: 'calm', bpm: 92,
    tutorial: [
      { text: 'Fare acıktı', say: 'Küçük fare peynire ulaşmak istiyor! Ama yol bir labirent.' },
      { text: 'Parlayan kareye bas', say: 'Farenin yanındaki parlayan karelerden birine bas, fare oraya yürüsün. Duvarlardan geçemez!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile];
    [this.cw, this.ch] = { toddler: [4, 3], child: [6, 4], adult: [8, 5] }[this.profile];
    this.duration = this.profile === 'adult' ? 160 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.solved = 0; this.walk = null; this.win = -1;
    this.build();
    this.later(.4, () => audio.say('Fareye yol göster! Parlayan karelere bas.', true));
  }
  get progress() { return (this.solved + (this.path ? clamp(1 - this.dist(this.pos) / this.path.length, 0, 1) * .9 : 0)) / this.goal; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get pads() { if (this.walk || this.win >= 0) return []; const nb = this.nbrs(this.pos), best = nb.slice().sort((a, b) => this.dist(a) - this.dist(b)); return best.map(c => this.cellXY(c)); }
  endSub() { return `${this.solved} labirent çözüldü`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  build() {
    const cw = this.cw, ch = this.ch, n = cw * ch; this.walls = Array.from({ length: n }, () => [1, 1, 1, 1]); // N E S W
    const seen = new Array(n).fill(false), stack = [0]; seen[0] = true;
    while (stack.length) { const c = stack[stack.length - 1], x = c % cw, y = Math.floor(c / cw), opts = [];
      if (y > 0 && !seen[c - cw]) opts.push([0, c - cw, 2]); if (x < cw - 1 && !seen[c + 1]) opts.push([1, c + 1, 3]); if (y < ch - 1 && !seen[c + cw]) opts.push([2, c + cw, 0]); if (x > 0 && !seen[c - 1]) opts.push([3, c - 1, 1]);
      if (!opts.length) { stack.pop(); continue; } const [d, nx, od] = opts[Math.floor(this.random() * opts.length)]; this.walls[c][d] = 0; this.walls[nx][od] = 0; seen[nx] = true; stack.push(nx); }
    // birkaç ek geçit (Minik/Çocuk için daha kolay)
    if (this.profile !== 'adult') for (let k = 0; k < Math.floor(n / 6); k++) { const c = Math.floor(this.random() * n), x = c % cw; if (x < cw - 1) { this.walls[c][1] = 0; this.walls[c + 1][3] = 0; } }
    this.pos = 0; this.goalC = n - 1; this.dir = 1; this.trail = [0];
    // en kısa yol için BFS mesafeleri
    const dist = new Array(n).fill(1e9), qq = [this.goalC]; dist[this.goalC] = 0;
    while (qq.length) { const c = qq.shift(); for (const nb of this.nbrs(c)) if (dist[nb] > dist[c] + 1) { dist[nb] = dist[c] + 1; qq.push(nb); } }
    this.D = dist; this.path = []; let c = 0; while (c !== this.goalC) { this.path.push(c); c = this.nbrs(c).sort((a, b) => dist[a] - dist[b])[0]; } this.path.push(this.goalC);
    const S = Math.min(1040 / cw, 560 / ch); this.S = S; this.ox = 640 - cw * S / 2; this.oy = 120 + (580 - ch * S) / 2;
    this.born = this.time; this.win = -1; this._mz = null;
  }
  dist(c) { return this.D ? this.D[c] : 0; }
  nbrs(c) { const cw = this.cw, w = this.walls[c], r = []; if (!w[0]) r.push(c - cw); if (!w[1]) r.push(c + 1); if (!w[2]) r.push(c + cw); if (!w[3]) r.push(c - 1); return r; }
  cellXY(c) { return { x: this.ox + (c % this.cw + .5) * this.S, y: this.oy + (Math.floor(c / this.cw) + .5) * this.S, c }; }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.walk) { this.walk.t = Math.min(1, this.walk.t + dt * 3.2); if (this.walk.t >= 1) { this.pos = this.walk.to; this.trail.push(this.pos); this.walk = null; if (this.pos === this.goalC) this.arrive(); } }
    if (this.duration && this.time >= this.duration) this.finish(this.solved >= 3, 'SÜRE BİTTİ!');
  }
  arrive() {
    this.win = this.time; this.solved++; this.score += 40; audio.sfx.win(); const p = this.cellXY(this.goalC); this.fx.confetti(p.x, p.y, ['#ffd02a', '#ffffff', '#ff8ab0'], 60);
    audio.say(['Peynire ulaştı! Afiyet olsun fare!', 'Yolu buldun! Çok akıllısın!', 'Labirent çözüldü! Harika!'][this.solved % 3], true);
    if (this.solved >= this.goal) { this.ending = true; this.later(2.4, () => { audio.sfx.cheer(); audio.say('Bütün labirentleri çözdün! Yol bulma ustasısın!', true); }); this.later(5, () => this.finish(true, 'LABİRENT USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.solved / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(2, () => this.showBanner(`ETAP ${st}`, 'Yeni labirent!')); }
    this.later(2.8, () => { this.build(); audio.say('Yeni bir labirent! Peynir nerede?', true); });
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.walk || this.win >= 0) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, cx = Math.floor((ev.x - this.ox) / this.S), cy = Math.floor((ev.y - this.oy) / this.S);
    let c = cx >= 0 && cx < this.cw && cy >= 0 && cy < this.ch ? cy * this.cw + cx : -1;
    const nb = this.nbrs(this.pos);
    if (!nb.includes(c)) { const near = nb.map(n => this.cellXY(n)).find(p => Math.hypot(ev.x - p.x, ev.y - p.y) < this.S * .6 * tol); c = near ? near.c : c; }
    if (!nb.includes(c)) {
      if (c < 0 || c === this.pos) return true;
      audio.sfx.bonk(); this.combo = 0; this.bump = this.time; if (this.profile === 'adult') this.misses++;
      if (this.time - this.talkT > 2.5) { this.talkT = this.time; audio.say('Oradan geçemez! Farenin yanındaki parlayan karelere bas.', true); }
      return true;
    }
    const from = this.cellXY(this.pos), to = this.cellXY(c); this.dir = to.x > from.x ? 1 : to.x < from.x ? -1 : this.dir;
    const better = this.dist(c) < this.dist(this.pos); this.walk = { from: this.pos, to: c, t: 0 }; this.hits++; audio.sfx.pop(better ? 1.2 : .9);
    if (better) { this.combo++; this.score += 5; } else if (this.time - this.talkT > 4 && this.profile !== 'adult') { this.talkT = this.time; audio.say('Bu yol peynirden uzaklaşıyor gibi. Başka yolu da dene!', true); }
    return true;
  }
  mz() {
    if (this._mz) return this._mz;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._mz = c;
    const S = this.S, ox = this.ox, oy = this.oy;
    softShadow(g, 640, oy + this.ch * S + 10, this.cw * S / 2 + 20, 20, .35, 0, 0);
    rrect(g, ox - 16, oy - 16, this.cw * S + 32, this.ch * S + 32, 16, lg(g, 0, oy, 0, oy + this.ch * S, ['#a8d880', '#7ab85a']));
    for (let i = 0; i < this.cw * this.ch; i++) { const x = ox + (i % this.cw) * S, y = oy + Math.floor(i / this.cw) * S; g.fillStyle = (i + Math.floor(i / this.cw)) % 2 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.04)'; g.fillRect(x, y, S, S); }
    const wall = (x1, y1, x2, y2) => { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1 + 3, y1 + 5); g.lineTo(x2 + 3, y2 + 5); g.stroke(); g.strokeStyle = '#5a8a3a'; g.lineWidth = 14; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = '#8ac85a'; g.lineWidth = 6; g.beginPath(); g.moveTo(x1, y1 - 2); g.lineTo(x2, y2 - 2); g.stroke(); };
    for (let i = 0; i < this.cw * this.ch; i++) { const x = ox + (i % this.cw) * S, y = oy + Math.floor(i / this.cw) * S, w = this.walls[i]; if (w[0]) wall(x, y, x + S, y); if (w[3]) wall(x, y, x, y + S); if (i % this.cw === this.cw - 1 && w[1]) wall(x + S, y, x + S, y + S); if (Math.floor(i / this.cw) === this.ch - 1 && w[2]) wall(x, y + S, x + S, y + S); }
    return c;
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#fff4d8', '#f0dcb0']); g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 40) for (let x = (y / 40 % 2) * 40; x < W; x += 80) { g.fillStyle = 'rgba(200,150,80,.1)'; g.fillRect(x, y, 40, 40); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (!this.walls) return;
    g.drawImage(this.mz(), 0, 0);
    const S = this.S;
    if (this.profile === 'toddler' && this.win < 0) for (const c of this.path) { const p = this.cellXY(c); circle(g, p.x, p.y, 6, 'rgba(255,255,255,.55)'); }
    for (const c of this.trail) { const p = this.cellXY(c); for (const d of [-1, 1]) ellipse(g, p.x + d * 6, p.y + d * 4, 3, 2, 'rgba(120,90,60,.35)'); }
    const gp = this.cellXY(this.goalC); cheese(g, gp.x, gp.y, S / 90, t);
    if (!this.walk && this.win < 0) for (const n of this.nbrs(this.pos)) { const p = this.cellXY(n); g.fillStyle = `rgba(255,240,120,${.35 + .2 * Math.sin(t * 6)})`; g.fillRect(p.x - S / 2 + 6, p.y - S / 2 + 6, S - 12, S - 12); }
    let mp = this.cellXY(this.pos); if (this.walk) { const a = this.cellXY(this.walk.from), b = this.cellXY(this.walk.to), k = this.walk.t; mp = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
    const shake = this.bump && this.time - this.bump < .3 ? Math.sin(t * 60) * 4 : 0;
    mouse(g, mp.x + shake, mp.y, S / 95, t, this.dir, !!this.walk);
    vignette(g, .1, 480);
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 24, 400, 56, 28, 'rgba(255,255,255,.94)', '#ffb020', 4); text(g, this.win >= 0 ? `PEYNİR! ${this.solved} / ${this.goal}` : `LABİRENT ${this.solved + 1} / ${this.goal}`, 640, 52, 22, '#6a3a0a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .32, y - s * .26, s * .64, s * .52, 8, '#a8d880'); g.strokeStyle = '#5a8a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - s * .1, y - s * .26); g.lineTo(x - s * .1, y + s * .08); g.moveTo(x + s * .12, y + s * .26); g.lineTo(x + s * .12, y - s * .08); g.stroke(); mouse(g, x - s * .22, y + s * .14, s / 260, t, 1, false); cheese(g, x + s * .24, y - s * .14, s / 300, t); }
}
register(Maze);
