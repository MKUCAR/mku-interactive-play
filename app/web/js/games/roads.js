// Yol Yap — araba evine gitmek istiyor ama yol parçaları yanlış dönmüş! Yol karelerine basınca kare 90° döner. Bütün
// yol araba ile ev arasında birleşince araba yola çıkar ve eve varır. Minik: 3 kare, tek sıra. Çocuk: 3×3 ızgarada
// 4–5 kare. Yetişkin: 4×3 ızgarada 6–8 kare ve köşeler; sabit taşlar yol göstermez.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { car } from './traffic.js';
import * as audio from '../core/audio.js';

// yön bitleri: 1=yukarı 2=sağ 4=aşağı 8=sol
const DIRS = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
const rot = (m, k) => { let r = m; for (let i = 0; i < k; i++) r = ((r << 1) | (r >> 3)) & 15; return r; };
const CS = 150;

export class Roads extends Game {
  static meta = {
    id: 'roads', title: 'Yol Yap', tagline: 'Yol karelerine bas, döndür; arabayı evine ulaştır!', category: 'Eğitim',
    color: '#5a5a6a', music: 'drive', bpm: 104,
    tutorial: [
      { text: 'Kareyi döndür', say: 'Yol parçaları karışmış! Bir kareye basınca döner.' },
      { text: 'Yolu birleştir', say: 'Arabadan eve kadar yolu birleştir, araba eve gitsin!' },
    ],
  };
  setup() {
    this.goal = { toddler: 4, child: 5, adult: 6 }[this.profile]; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.done = 0; this.tiles = []; this.drive = null; this.lock = true; this.path = [];
    this.later(.4, () => this.newRound(true));
  }
  get progress() { const ok = this.tiles.filter(t => t.path && t.m === t.goal).length, tot = this.tiles.filter(t => t.path).length || 1; return (this.done + ok / tot * .8) / this.goal; }
  get pads() { if (this.lock) return []; return this.tiles.filter(t => t.path && t.m !== t.goal).concat(this.tiles.filter(t => !(t.path && t.m !== t.goal))).map(t => ({ ...this.xy(t.c, t.r), t })); }
  endSub() { return `${this.done} yol yapıldı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  xy(c, r) { return { x: this.ox + c * CS + CS / 2, y: this.oy + r * CS + CS / 2 }; }
  newRound(first) {
    if (this.ending) return;
    const [cols, rows] = this.profile === 'toddler' ? [3, 1] : this.profile === 'child' ? [3, 3] : [4, 3];
    this.cols = cols; this.rows = rows; this.ox = 640 - cols * CS / 2; this.oy = 380 - rows * CS / 2;
    // rastgele yol: soldan girip sağdan çıkan basit yürüyüş
    let path, tr = 0;
    do { path = []; let r = Math.floor(this.random() * rows), c = 0; const seen = new Set(); path.push([c, r]); seen.add(c + ',' + r);
      while (c < cols - 1 && path.length < 20) { const opts = [[1, 0]]; if (this.profile !== 'toddler') { if (r > 0) opts.push([0, -1]); if (r < rows - 1) opts.push([0, 1]); } const o = opts[Math.floor(this.random() * opts.length)]; const nc = c + o[0], nr = r + o[1]; if (seen.has(nc + ',' + nr)) { const nc2 = c + 1; c = nc2; } else { c = nc; r = nr; } if (seen.has(c + ',' + r)) break; seen.add(c + ',' + r); path.push([c, r]); }
      tr++; } while (tr < 50 && (path.at(-1)[0] !== cols - 1 || (this.profile === 'child' && path.length < 4) || (this.profile === 'adult' && path.length < 6)));
    this.startR = path[0][1]; this.endR = path.at(-1)[1];
    this.tiles = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) this.tiles.push({ c, r, m: 0, goal: 0, path: false, spin: 0 });
    path.forEach(([c, r], i) => { const t = this.tiles.find(t => t.c === c && t.r === r); let m = 0; const prev = i ? path[i - 1] : [c - 1, r], nxt = i < path.length - 1 ? path[i + 1] : [c + 1, r]; for (const [dx, dy, b] of DIRS) { if ((prev[0] - c === dx && prev[1] - r === dy) || (nxt[0] - c === dx && nxt[1] - r === dy)) m |= b; } t.goal = m; t.path = true; t.order = i; });
    for (const t of this.tiles) { if (!t.path) { const ks = [5, 3, 6, 10, 12, 9]; t.goal = ks[Math.floor(this.random() * ks.length)]; t.m = t.goal; t.deco = true; continue; } let k = 1 + Math.floor(this.random() * 3); if ((t.goal === 5 || t.goal === 10) && k === 2) k = 1; t.m = rot(t.goal, k); }
    this.path = path; this.lock = false; this.drive = null; this.ask = this.time; this.carT = this.time;
    audio.say(first ? 'Araba evine gitmek istiyor! Yol karelerine basıp döndür, yolu birleştir.' : 'Yeni yol! Kareleri döndür.', true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const t of this.tiles) t.spin = Math.max(0, t.spin - dt * 6);
    if (this.drive) { this.drive.t += dt * 1.6; if (this.drive.t >= this.path.length + 1 && !this.drive.done) { this.drive.done = true; this.arrived(); } }
    if (!this.ending && !this.lock && this.time - this.ask > 12) { this.ask = this.time; const t = this.tiles.find(t => t.path && t.m !== t.goal); if (t) { t.hint = this.time; audio.say('Parlayan kareyi döndürmeyi dene.', true); } }
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.lock) return true;
    const c = Math.floor((ev.x - this.ox) / CS), r = Math.floor((ev.y - this.oy) / CS), t = this.tiles.find(t => t.c === c && t.r === r); if (!t) return true;
    if (t.deco) { audio.sfx.soft(); return true; }
    t.m = rot(t.m, 1); t.spin = 1; audio.sfx.tick ? audio.sfx.tick() : audio.sfx.pop(1.2); this.hits++;
    if (t.m === t.goal) { this.score += 5; audio.sfx.pop(1.3); }
    if (this.tiles.every(t => t.m === t.goal)) { this.lock = true; this.score += 25; audio.sfx.good(); audio.say(['Yol tamam! Haydi araba!', 'Birleşti! Vın vın!', 'Süper yol!'][this.done % 3], true); this.later(.6, () => { this.drive = { t: 0 }; audio.sfx.whoosh(); }); }
    return true;
  }
  arrived() {
    this.done++; audio.sfx.win(); const e = this.xy(this.cols, this.endR); this.fx.confetti(e.x, e.y, ['#ffe27a', '#ffffff', '#3a9aff'], 60); audio.say(['Eve vardı! Teşekkürler!', 'Dıt dıt! Evdeyiz!', 'Harika şoför!'][this.done % 3], true);
    if (this.done >= this.goal) { this.ending = true; this.later(2.2, () => { audio.sfx.cheer(); audio.say('Bütün arabalar evine ulaştı! Usta yol yapımcısı sensin!', true); }); this.later(4.8, () => this.finish(true, 'YOL USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.done / (this.goal / 3))); if (st !== this.stage) { this.stage = st; this.later(1.6, () => this.showBanner(`ETAP ${st}`, 'Yeni yol!')); }
    this.later(2.8, () => this.newRound(false));
  }
  carPos() {
    const p = this.path, t = this.drive ? this.drive.t : 0, pts = [[-1, this.startR], ...p, [this.cols, this.endR]];
    const i = clamp(Math.floor(t), 0, pts.length - 2), f = clamp(t - i, 0, 1), a = this.xy(...pts[i]), b = this.xy(...pts[i + 1]); return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dir: b.x < a.x ? -1 : 1 };
  }
  tileDraw(g, t, tt) {
    const p = this.xy(t.c, t.r), ok = t.m === t.goal && t.path;
    g.save(); g.translate(p.x, p.y);
    rrect(g, -CS / 2 + 4, -CS / 2 + 4, CS - 8, CS - 8, 14, t.deco ? '#7ab85a' : '#8ac86a', '#5a9a4a', 3);
    if (t.deco) { for (let i = 0; i < 3; i++) circle(g, -30 + i * 30, -20 + (i % 2) * 40, 14, '#4a9a3a'); g.restore(); return; }
    g.rotate(-t.spin * Math.PI / 2);
    const m = t.m; g.fillStyle = '#5a5a66'; circle(g, 0, 0, 30, '#5a5a66');
    for (const [dx, dy, b] of DIRS) if (m & b) { g.save(); g.rotate(Math.atan2(dy, dx)); g.fillRect(0, -30, CS / 2, 60); g.fillStyle = '#ffffff'; for (let k = 18; k < CS / 2; k += 26) g.fillRect(k, -3, 12, 6); g.fillStyle = '#5a5a66'; g.restore(); }
    g.restore();
    if (ok) { g.strokeStyle = 'rgba(255,226,90,.7)'; g.lineWidth = 4; g.strokeRect(p.x - CS / 2 + 6, p.y - CS / 2 + 6, CS - 12, CS - 12); }
    if (t.hint && this.time - t.hint < 3 && !ok) glow(g, p.x, p.y, CS * .7, '#ffffff', .4 + .3 * Math.sin(tt * 8));
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = lg(g, 0, 0, 0, H, ['#9ad86a', '#7ac85a']); g.fillRect(0, 0, W, H);
    let sd = 101; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 200; i++) { const x = r() * W, y = r() * H; g.strokeStyle = 'rgba(40,110,40,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 9); g.stroke(); }
    return c;
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    if (!this.tiles.length) return;
    // giriş/çıkış yolları
    const s = this.xy(-1, this.startR), e = this.xy(this.cols, this.endR); g.fillStyle = '#5a5a66'; g.fillRect(0, s.y - 30, this.ox, 60); g.fillRect(this.ox + this.cols * CS, e.y - 30, W - this.ox - this.cols * CS, 60);
    // ev
    const hx = Math.min(W - 90, e.x + 20), hy = e.y; rrect(g, hx - 60, hy - 120, 120, 100, 6, '#f4e0c0', '#a8703a', 3); g.fillStyle = '#c83a2a'; g.beginPath(); g.moveTo(hx - 76, hy - 116); g.lineTo(hx, hy - 180); g.lineTo(hx + 76, hy - 116); g.fill(); rrect(g, hx - 18, hy - 70, 36, 50, 4, '#8a5a2a'); rrect(g, hx + 22, hy - 100, 26, 24, 3, '#8ad0ff');
    for (const tl of this.tiles) this.tileDraw(g, tl, t);
    const cp = this.carPos(); car(g, cp.x, cp.y, cp.dir, ['#e8303a', '#3a8aff', '#ffb020', '#a050e8'][this.done % 4], t, 'car');
    if (this.status === 'running' || this.status === 'countdown') { rrect(g, 440, 20, 400, 48, 24, 'rgba(255,255,255,.94)', '#5a5a6a', 3); text(g, `YOL: ${this.done} / ${this.goal}`, 640, 44, 21, '#2a2a3a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { rrect(g, x - s * .4, y - s * .4, s * .8, s * .8, 12, '#8ac86a'); g.fillStyle = '#5a5a66'; g.fillRect(x - s * .4, y - s * .1, s * .5, s * .2); g.fillRect(x - s * .1, y - s * .1, s * .2, s * .5); g.fillStyle = '#ffffff'; g.fillRect(x - s * .32, y - 2, s * .12, 4); }
}
register(Roads);
