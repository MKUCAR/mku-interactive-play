// Ritim Arenası — müziğin vuruşuna göre gelen dans komutlarını kamerayla taklit et.
// Kamera: tracking.py 8 hareketi (moves / move_seq) gönderir. 1–2 kişi ayrı puanlanır.
// Kamera yoksa alttaki hareket pedleri fare ile test içindir. "Oturarak" modunda yalnız kol hareketleri.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, lerp, easeOutBack } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, poly, layer, vignette, star, alpha, shade } from '../core/gfx.js';
import * as audio from '../core/audio.js';

export const MOVES = {
  ARMS_UP: { name: 'KOLLAR YUKARI', say: 'İki kol yukarı!', c: '#ff5fa2' },
  LEFT_UP: { name: 'SOL KOL', say: 'Sol kol yukarı!', c: '#4dc5ff' },
  RIGHT_UP: { name: 'SAĞ KOL', say: 'Sağ kol yukarı!', c: '#ffb02e' },
  T_POSE: { name: 'UÇAK OL', say: 'Kollarını yana aç!', c: '#79ec8c' },
  SQUAT: { name: 'ÇÖMEL', say: 'Çömel!', c: '#b59bff' },
  JUMP: { name: 'ZIPLA', say: 'Zıpla!', c: '#ffe14d' },
  STEP_LEFT: { name: 'SOLA ADIM', say: 'Sola adım!', c: '#3fe0d0' },
  STEP_RIGHT: { name: 'SAĞA ADIM', say: 'Sağa adım!', c: '#ff7a5c' },
};
const ARM_MOVES = ['ARMS_UP', 'LEFT_UP', 'RIGHT_UP', 'T_POSE'];
// Eklem açıları (aşağıdan ölçülür, + dışa): la/ra üst kol, le/re dirsek; ll/rl bacak; dy gövde, dx kayma
const POSES = {
  IDLE: { la: .35, le: .3, ra: .35, re: .3, ll: .12, rl: .12, kn: 0, dy: 0, dx: 0 },
  ARMS_UP: { la: 2.85, le: .1, ra: 2.85, re: .1, ll: .14, rl: .14, kn: 0, dy: -6, dx: 0 },
  LEFT_UP: { la: 2.8, le: .1, ra: .3, re: .4, ll: .12, rl: .12, kn: 0, dy: 0, dx: 0 },
  RIGHT_UP: { la: .3, le: .4, ra: 2.8, re: .1, ll: .12, rl: .12, kn: 0, dy: 0, dx: 0 },
  T_POSE: { la: 1.57, le: 0, ra: 1.57, re: 0, ll: .2, rl: .2, kn: 0, dy: 0, dx: 0 },
  SQUAT: { la: 1.25, le: .2, ra: 1.25, re: .2, ll: .55, rl: .55, kn: 1.2, dy: 46, dx: 0 },
  JUMP: { la: 2.4, le: .3, ra: 2.4, re: .3, ll: .3, rl: .3, kn: .5, dy: -70, dx: 0 },
  STEP_LEFT: { la: .9, le: .4, ra: .5, re: .5, ll: .5, rl: -.05, kn: 0, dy: 4, dx: -70 },
  STEP_RIGHT: { la: .5, le: .5, ra: .9, re: .4, ll: -.05, rl: .5, kn: 0, dy: 4, dx: 70 },
};

export function drawDancer(g, x, y, s, P, color, t, opts = {}) {
  const bob = Math.sin(t * Math.PI * 2 * (opts.bps || 1.6)) * 3;
  g.save(); g.translate(x + P.dx * s, y + (P.dy + bob) * s); g.scale(s, s);
  const lw = 15, skin = '#ffd9b8', dark = shade(color, -.4);
  // iki katmanlı uzuv: koyu kenar + açık iç + parlak şerit (hacim hissi)
  const limb = (x0, y0, a, l1, a2, l2, col, w) => { const x1 = x0 + Math.sin(a) * l1, y1 = y0 + Math.cos(a) * l1, x2 = x1 + Math.sin(a + a2) * l2, y2 = y1 + Math.cos(a + a2) * l2;
    g.lineCap = 'round'; g.lineJoin = 'round'; const path = () => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); };
    g.strokeStyle = shade(col, -.45); g.lineWidth = w + 4; path(); g.stroke(); g.strokeStyle = col; g.lineWidth = w; path(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = w * .3; g.save(); g.translate(-w * .18, -w * .12); path(); g.stroke(); g.restore(); return [x2, y2]; };
  ellipse(g, 0, 150 - P.dy, 62, 13, 'rgba(0,0,0,.4)');
  // bacaklar (ekranda solda = kişinin solu, ayna)
  limb(-14, 40, P.ll, 52, -P.kn, 52, '#2e3a78', lw + 3);
  limb(14, 40, -P.rl, 52, P.kn, 52, '#2e3a78', lw + 3);
  const fl = [-14 + Math.sin(P.ll) * 52 + Math.sin(P.ll - P.kn) * 52, 40 + Math.cos(P.ll) * 52 + Math.cos(P.ll - P.kn) * 52];
  const fr = [14 + Math.sin(-P.rl) * 52 + Math.sin(-P.rl + P.kn) * 52, 40 + Math.cos(P.rl) * 52 + Math.cos(-P.rl + P.kn) * 52];
  for (const [fx, fy, d] of [[fl[0] - 6, fl[1] + 4, -1], [fr[0] + 6, fr[1] + 4, 1]]) { ellipse(g, fx, fy, 18, 9, lg(g, 0, fy - 9, 0, fy + 9, ['#ffffff', '#d8dce8'])); ellipse(g, fx + d * 3, fy + 5, 14, 3.5, color); }
  // gövde: gölgeli tişört, yaka, parlak yıldız
  rrect(g, -31, -42, 62, 90, 26, lg(g, -31, 0, 31, 0, [dark, color, shade(color, .25), color, dark]));
  rrect(g, -31, 30, 62, 18, [0, 0, 22, 22], '#2e3a78');
  g.fillStyle = shade(color, -.25); g.beginPath(); g.moveTo(-12, -42); g.quadraticCurveTo(0, -28, 12, -42); g.fill();
  star(g, 0, -2, 15, rg(g, -4, -6, 1, 0, -2, 15, ['#ffffff', '#fff2a0', '#ffd040']));
  // kollar
  const [hlx, hly] = limb(-28, -30, -P.la, 44, -P.le, 40, color, lw);
  const [hrx, hry] = limb(28, -30, P.ra, 44, P.re, 40, color, lw);
  for (const [hx, hy] of [[hlx, hly], [hrx, hry]]) circle(g, hx, hy, 10, rg(g, hx - 3, hy - 3, 1, hx, hy, 10, ['#fff0e0', skin, '#e8a888']));
  if (opts.glowHands) { glow(g, hlx, hly, 30, '#ffffff', .5); glow(g, hrx, hry, 30, '#ffffff', .5); }
  // baş: hacimli ten, saç parlaması, parlak gözler
  rrect(g, -8, -50, 16, 12, 4, '#f0c0a0');
  circle(g, 0, -74, 32, rg(g, -10, -86, 4, 0, -74, 34, ['#fff0e4', skin, '#eab494']));
  const hair = opts.hair || '#3a2414';
  g.fillStyle = rg(g, -10, -100, 4, 0, -84, 38, [shade(hair, .45), hair, shade(hair, -.3)]); g.beginPath(); g.arc(0, -80, 34, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(20, -88, 4, -94); g.quadraticCurveTo(-14, -86, -33, -84); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(-4, -86, 22, 3.6, 4.4); g.stroke();
  for (const ex of [-11, 11]) { ellipse(g, ex, -73, 6, 7, '#ffffff'); circle(g, ex, -72, 4.5, '#2a1a10'); circle(g, ex - 1.5, -74, 1.6, '#ffffff'); }
  g.strokeStyle = '#a0402a'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(0, -64, 9, .25, Math.PI - .25); g.stroke();
  ellipse(g, -20, -63, 6, 4, 'rgba(255,130,140,.45)'); ellipse(g, 20, -63, 6, 4, 'rgba(255,130,140,.45)');
  g.restore();
}
const mix = (a, b, k) => { const o = {}; for (const key in a) o[key] = lerp(a[key], b[key], k); return o; };

export class Dance extends Game {
  static meta = {
    id: 'dance', title: 'Ritim Arenası', tagline: 'Müziği hisset! Ekrandaki dansçının hareketlerini taklit et.', category: 'Hareket',
    color: '#ff5fa2', music: 'drive', bpm: 104, camera: true,
    tutorial: [
      { text: 'Kartlar sağdan gelir. Kart halkaya gelince hareketi yap!', say: 'Kartlar sağdan gelir. Kart halkaya gelince hareketi yap!' },
      { text: 'Kollarını kaldır, yana aç, çömel, zıpla ya da yana adım at.', say: 'Kollarını kaldır, yana aç, çömel, zıpla ya da yana adım at.' },
      { text: 'İki kişi oynarsanız her birinizin puanı ayrı sayılır.', say: 'İki kişi oynarsanız her birinizin puanı ayrı sayılır.' },
    ],
  };
  setup() {
    this.seated = !!this.seatedOpt;
    this.bpm = { toddler: 80, child: 96, adult: 112 }[this.profile];
    this.every = { toddler: 6, child: 4, adult: 3 }[this.profile];   // komut aralığı (vuruş)
    this.total = { toddler: 12, child: 16, adult: 24 }[this.profile];
    this.stages = 3;
    const pool = this.seated ? ARM_MOVES : Object.keys(MOVES);
    this.cmds = []; let prev = null;
    for (let i = 0; i < this.total; i++) {
      const st = 1 + Math.floor(i * 3 / this.total), lim = st === 1 ? pool.filter(m => ARM_MOVES.includes(m) || m === 'JUMP') : pool;
      let m; do { m = lim[Math.floor(this.random() * lim.length)]; } while (m === prev && lim.length > 1); prev = m;
      const gap = this.every * (st === 3 && this.profile === 'adult' && i % 4 === 3 ? .67 : 1);
      this.cmds.push({ move: m, beat: (this.cmds.length ? this.cmds[this.cmds.length - 1].beat : 4) + gap, st, res: {}, done: false });
    }
    this.players = { 1: this.newPlayer(), 2: this.newPlayer() };
    this.twoPlayer = false; this.lastSaid = -1; this.dancerPose = POSES.IDLE; this.beatFlash = 0; this.lastBeatInt = -1;
  }
  newPlayer() { return { score: 0, hits: 0, perfect: 0, combo: 0, moves: new Set(), seq: {}, seqAt: {}, fresh: {}, seen: false }; }
  get beat() { return this.time * this.bpm / 60; }
  get progress() { const d = this.cmds.filter(c => c.done).length; return d / this.total; }
  hudExtra() { return this.twoPlayer ? '' : (this.players[1].combo > 2 ? `SERİ ×${this.players[1].combo}` : ''); }
  endSub() { const a = this.players[1], b = this.players[2]; return this.twoPlayer ? `Mavi ${a.hits}/${this.total}  ·  Turuncu ${b.hits}/${this.total}` : `${a.hits}/${this.total} hareket · ${a.perfect} mükemmel`; }
  starCount() { const best = Math.max(this.players[1].hits, this.players[2].hits) / this.total; return best >= .85 ? 3 : best >= .6 ? 2 : best >= .3 ? 1 : 0; }
  action(name, down) {
    if (!down) return;
    if (name === 'seated' && this.status === 'ready') { this.seatedOpt = !this.seatedOpt; this.reset(this.profile); return; }
    const m = { left: 'STEP_LEFT', right: 'STEP_RIGHT', jump: 'JUMP', duck: 'SQUAT' }[name]; if (m) this.register(1, m);
  }
  register(pl, move) { const p = this.players[pl]; p.fresh[move] = this.beat; p.seen = true; }
  pose(persons) {
    for (const per of persons) {
      const p = this.players[per.player]; if (!p) continue;
      p.seen = true; if (per.player === 2) this.twoPlayer = true;
      const ms = new Set(per.moves || []);
      for (const m of ms) if (!p.moves.has(m)) p.fresh[m] = this.beat;     // yeni başlayan duruş
      for (const [m, n] of Object.entries(per.move_seq || {})) { if (p.seq[m] !== undefined && n !== p.seq[m]) p.fresh[m] = this.beat; p.seq[m] = n; }
      p.moves = ms;
    }
  }
  pads() { const keys = this.seated ? ARM_MOVES : Object.keys(MOVES); const w = 140, gap = 10, x0 = 640 - (keys.length * (w + gap) - gap) / 2; return keys.map((k, i) => ({ k, x: x0 + i * (w + gap), y: 628, w, h: 70 })); }
  touch(ev) {
    if (ev.kind !== 'down' || ev.source === 'camera') return false;
    for (const p of this.pads()) if (ev.x > p.x && ev.x < p.x + p.w && ev.y > p.y && ev.y < p.y + p.h) { this.register(ev.player || 1, p.k); this.padHit = { k: p.k, t: this.time }; return true; }
    return false;
  }
  update(dt) {
    const b = this.beat, bi = Math.floor(b);
    if (bi !== this.lastBeatInt) { this.lastBeatInt = bi; this.beatFlash = 1; }
    this.beatFlash = Math.max(0, this.beatFlash - dt * 4);
    const win = this.profile === 'toddler' ? [1.6, 2.4] : this.profile === 'child' ? [1.1, 1.6] : [.8, 1.1];
    for (const c of this.cmds) {
      if (c.done) continue;
      if (c.beat - b < this.every * .9 && c.said !== true) { c.said = true; audio.say(MOVES[c.move].say, true); }
      if (b < c.beat - win[0]) continue;
      for (const pl of [1, 2]) {
        const p = this.players[pl]; if (c.res[pl] || !p.seen) continue;
        const ft = p.fresh[c.move], holding = p.moves.has(c.move) && ['ARMS_UP', 'LEFT_UP', 'RIGHT_UP', 'T_POSE', 'SQUAT'].includes(c.move);
        if ((ft !== undefined && ft >= c.beat - win[0]) || (holding && b >= c.beat - .3)) {
          const off = Math.abs((ft ?? b) - c.beat), perfect = off < .5;
          c.res[pl] = perfect ? 'perfect' : 'good'; p.hits++; p.combo++; if (perfect) p.perfect++;
          const pts = (perfect ? 100 : 60) + Math.min(50, p.combo * 5); p.score += pts;
          const x = this.twoPlayer ? (pl === 1 ? 320 : 960) : 640;
          this.fx.pop(x, 250, perfect ? 'MÜKEMMEL!' : 'İYİ!', perfect ? '#ffe14d' : '#9ff');
          this.fx.burst(x, 300, { n: perfect ? 26 : 14, colors: [MOVES[c.move].c, '#ffffff', '#ffe14d'], speed: 380, life: .8, size: 8, kind: 'star' });
          audio.sfx.good();
        }
      }
      if (b > c.beat + win[1]) {
        c.done = true;
        for (const pl of [1, 2]) { const p = this.players[pl]; if (p.seen && !c.res[pl]) { c.res[pl] = 'miss'; p.combo = 0; } }
        if (!c.res[1] && !c.res[2]) c.res[1] = 'miss';
        const st = Math.min(3, c.st + (this.cmds.indexOf(c) + 1 < this.total ? this.cmds[this.cmds.indexOf(c) + 1].st - c.st : 0));
        if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, st === 2 ? 'Tüm hareketler açıldı!' : 'Tempo artıyor!'); audio.sfx.cheer(); }
      }
    }
    this.score = this.players[1].score + this.players[2].score;
    this.hits = this.players[1].hits + this.players[2].hits;
    // dansçı karakter: sıradaki komutu vuruşta gösterir
    const next = this.cmds.find(c => !c.done && c.beat - b > -1.2);
    let target = POSES.IDLE;
    if (next && next.beat - b < 1.2) target = POSES[next.move];
    const k = 1 - Math.exp(-dt * 10); this.dancerPose = mix(this.dancerPose, target, k);
    if (this.cmds.every(c => c.done)) {
      const best = Math.max(this.players[1].hits, this.players[2].hits);
      this.finish(this.profile === 'toddler' || best >= this.total * .5, this.twoPlayer ? (this.players[1].score === this.players[2].score ? 'BERABERE!' : this.players[1].score > this.players[2].score ? 'MAVİ KAZANDI!' : 'TURUNCU KAZANDI!') : 'DANS USTASI!');
    }
  }
  idle(dt) { this.dancerPose = mix(this.dancerPose, POSES.IDLE, .1); }
  static bg() {
    return layer('dance-bg2', g => {
      g.fillStyle = lg(g, 0, 0, 0, H, ['#1a0630', '#2a0a4a', '#120420']); g.fillRect(0, 0, W, H);
      // sahne arka duvarı LED paneli
      for (let i = 0; i < 32; i++) for (let j = 0; j < 13; j++) { const v = .5 + .5 * Math.sin(i * .4 + j * .7) * Math.cos(i * .13 - j * .3); g.fillStyle = `rgba(255,${110 + Math.round(v * 120)},220,${.08 + .22 * v})`; g.beginPath(); g.arc(40 + i * 39, 30 + j * 26, 4, 0, TAU); g.fill(); }
      // zemin perspektif ızgara
      g.save(); g.beginPath(); g.rect(0, 380, W, H - 380); g.clip();
      g.fillStyle = lg(g, 0, 380, 0, H, ['#2a0a50', '#0c0320']); g.fillRect(0, 380, W, H - 380);
      for (let i = -12; i < 12; i++) for (let j = 0; j < 8; j++) { const y0 = 380 + Math.pow(j / 8, 1.8) * (H - 380), y1 = 380 + Math.pow((j + 1) / 8, 1.8) * (H - 380); const k0 = (y0 - 380) / (H - 380), k1 = (y1 - 380) / (H - 380); const x = (kk, ii) => 640 + ii * (30 + 120 * kk); if ((i + j) % 2) { g.fillStyle = `rgba(255,95,162,${.05 + .06 * k0})`; g.beginPath(); g.moveTo(x(k0, i), y0); g.lineTo(x(k0, i + 1), y0); g.lineTo(x(k1, i + 1), y1); g.lineTo(x(k1, i), y1); g.fill(); } }
      const rf = g.createLinearGradient(0, 380, 0, 470); rf.addColorStop(0, 'rgba(255,180,240,.22)'); rf.addColorStop(1, 'rgba(255,180,240,0)'); g.fillStyle = rf; g.fillRect(0, 380, W, 90);
      g.strokeStyle = 'rgba(255,95,162,.35)'; g.lineWidth = 2;
      for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(640 + i * 30, 380); g.lineTo(640 + i * 150, H); g.stroke(); }
      for (let j = 0; j < 9; j++) { const y = 380 + Math.pow(j / 8, 1.8) * (H - 380); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.restore();
      // hoparlörler
      for (const x of [70, W - 70]) { g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 20; rrect(g, x - 52, 250, 104, 180, 14, lg(g, x - 52, 0, x + 52, 0, ['#0e0a16', '#241c36', '#0e0a16'])); g.restore(); rrect(g, x - 52, 250, 104, 180, 14, null, '#4a3a6a', 2); for (const [yy, rr] of [[300, 28], [380, 38]]) { circle(g, x, yy, rr + 4, '#2a2238'); circle(g, x, yy, rr, rg(g, x - rr * .3, yy - rr * .3, 2, x, yy, rr, ['#3a3248', '#0a0812'])); circle(g, x, yy, rr * .3, rg(g, x - 3, yy - 3, 1, x, yy, rr * .3, ['#6a5a8a', '#1a1428'])); } }
      vignette(g, .5, 300);
    });
  }
  draw(g, t) {
    g.drawImage(Dance.bg(), 0, 0);
    const b = this.status === 'running' ? this.beat : t * 1.6, pulse = this.status === 'running' ? this.beatFlash : .5 + .5 * Math.sin(t * 6);
    // spot ışıkları
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) { const sx = 200 + i * 293, a = Math.sin(t * .8 + i * 1.7) * .35, c = ['#ff5fa2', '#4dc5ff', '#ffe14d', '#79ec8c'][i]; g.save(); g.translate(sx, -20); g.rotate(a); g.fillStyle = lg(g, 0, 0, 0, 700, [c + '55', c + '00']); g.beginPath(); g.moveTo(-14, 0); g.lineTo(14, 0); g.lineTo(170, 720); g.lineTo(-170, 720); g.fill(); g.restore(); }
    // ekolayzır
    for (let i = 0; i < 40; i++) { const h = 20 + 80 * Math.abs(Math.sin(i * .7 + b * 1.6)) * (.4 + .6 * pulse); g.fillStyle = `hsla(${300 + i * 3},90%,60%,.35)`; g.fillRect(i * 32 + 4, 372 - h, 24, h); }
    g.restore();
    // dans pisti halkası
    glow(g, 640, 530, 230, '#ff5fa2', .15 + .25 * pulse);
    ellipse(g, 640, 540, 220, 46, 'rgba(255,95,162,.12)');
    g.save(); g.strokeStyle = `rgba(255,220,255,${.4 + .5 * pulse})`; g.lineWidth = 4; g.beginPath(); g.ellipse(640, 540, 220, 46, 0, 0, TAU); g.stroke(); g.restore();
    // dansçı(lar)
    const P = this.dancerPose;
    drawDancer(g, 640, 395, 1.25, P, '#ff5fa2', t, { bps: this.bpm / 60, glowHands: pulse > .6 });
    // oyuncu göstergeleri
    if (this.twoPlayer || this.status !== 'running') {
      for (const pl of [1, 2]) { const p = this.players[pl], x = pl === 1 ? 150 : W - 150, c = pl === 1 ? '#4dc5ff' : '#ff9a3c'; if (!p.seen && this.status === 'running') continue; if (this.twoPlayer) { rrect(g, x - 110, 450, 220, 110, 24, 'rgba(10,8,30,.7)', c, 4); text(g, pl === 1 ? 'MAVİ' : 'TURUNCU', x, 480, 26, c); text(g, String(p.score), x, 524, 40, '#fff'); } }
    }
    this.drawTrack(g, t);
    if (this.seated) { rrect(g, 540, 92, 200, 40, 20, 'rgba(10,8,30,.7)', '#79ec8c', 3); text(g, 'OTURARAK MOD', 640, 112, 20, '#bfffd0'); }
    // fare pedleri (kamera yokken test)
    if (!this.input?.cameraOk && ['running', 'countdown'].includes(this.status)) {
      for (const p of this.pads()) { const hit = this.padHit && this.padHit.k === p.k && this.time - this.padHit.t < .25; rrect(g, p.x, p.y, p.w, p.h, 16, hit ? MOVES[p.k].c : 'rgba(10,8,30,.75)', MOVES[p.k].c, 3); text(g, MOVES[p.k].name, p.x + p.w / 2, p.y + p.h / 2, 17, '#fff', { maxW: p.w - 10 }); }
    }
  }
  drawTrack(g, t) {
    const b = this.status === 'running' ? this.beat : 0, hx = 300, y = 190, spd = 110;   // halkanın konumu, vuruş başına piksel
    rrect(g, 40, y - 62, W - 80, 124, 62, 'rgba(10,6,28,.55)', '#ff5fa255', 3);
    circle(g, hx, y, 64, 'rgba(255,255,255,.06)', `rgba(255,255,255,${.5 + .5 * this.beatFlash})`, 6);
    if (this.status !== 'running') return;
    for (const c of this.cmds) {
      const x = hx + (c.beat - b) * spd; if (x > W + 80 || x < -80) continue;
      const m = MOVES[c.move], r = c.done && (c.res[1] === 'perfect' || c.res[1] === 'good' || c.res[2] === 'perfect' || c.res[2] === 'good');
      g.save(); g.globalAlpha = c.done ? clamp(1 - (b - c.beat - 1.6) / 1.2, 0, 1) : 1;
      const s = c.done ? 1 + (r ? .2 : 0) : (Math.abs(x - hx) < 40 ? 1.12 : 1);
      g.translate(x, y); g.scale(s, s);
      rrect(g, -56, -56, 112, 112, 26, r ? '#2a7a3a' : c.done ? '#5a1a2a' : 'rgba(20,12,44,.92)', m.c, 5);
      drawDancer(g, 0, -6, .26, POSES[c.move], m.c, t, { bps: 0 });
      text(g, m.name, 0, 40, 15, '#fff', { maxW: 104 });
      if (c.done) text(g, r ? '✓' : '✗', 38, -38, 30, r ? '#9fff9f' : '#ff8a8a');
      g.restore();
    }
  }
  drawTutorial(g, t, i, k) { const seq = [['LEFT_UP', 'RIGHT_UP'], ['ARMS_UP', 'T_POSE', 'SQUAT', 'JUMP', 'STEP_LEFT', 'STEP_RIGHT'], ['ARMS_UP', 'T_POSE']][i] || ['IDLE']; const m = seq[Math.floor(k * seq.length * 2) % seq.length]; this.dancerPose = mix(this.dancerPose, POSES[m], .15); if (i === 2) { drawDancer(g, 330, 380, .9, this.dancerPose, '#4dc5ff', t); drawDancer(g, 950, 380, .9, this.dancerPose, '#ff9a3c', t, { hair: '#d08a2a' }); } }
  drawIcon(g, x, y, s, t) { const m = ['ARMS_UP', 'T_POSE', 'STEP_LEFT', 'JUMP'][Math.floor(t * 1.5) % 4]; this.iconPose = mix(this.iconPose || POSES.IDLE, POSES[m], .12); drawDancer(g, x, y - 20, .8, this.iconPose, '#ff5fa2', t); }
}
register(Dance);
