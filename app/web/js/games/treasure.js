// Kumda Hazine — sahil kumunun altına hazineler gömülmüş. Parıltının olduğu yere bas: her basışta kum biraz
// daha kazılır, çukur derinleşir, sonunda hazine çıkar (sandık, deniz yıldızı, istiridye incisi, deniz kabuğu).
// Yengeç kumda dolaşır, ayak yaklaşınca kaçar. Minik: işaretli yerler, tek basış. Çocuk: iki basış, parıltı ipucu.
// Yetişkin: üç basış, ipucu seyrek, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, star, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const LOOT = [
  { id: 'chest', name: 'Altın sandık', pts: 40 },
  { id: 'starfish', name: 'Deniz yıldızı', pts: 20 },
  { id: 'pearl', name: 'İnci', pts: 30 },
  { id: 'shell', name: 'Deniz kabuğu', pts: 15 },
];
const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];

function drawLoot(g, id, x, y, s, t, open = 1) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (id === 'chest') {
    softShadow(g, 0, 30, 60, 14, .35, 4, 4);
    const wood = lg(g, -50, 0, 50, 0, ['#6a3a14', '#a8642a', '#7a4418']);
    rrect(g, -50, -10, 100, 46, 8, wood); g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 3; i++) g.fillRect(-50, 2 + i * 12, 100, 2);
    for (const k of [-38, 38]) rrect(g, k - 6, -12, 12, 50, 3, lg(g, k - 6, 0, k + 6, 0, ['#b88a20', '#ffe070', '#a87810']));
    if (open > 0) { for (let i = 0; i < 9; i++) circle(g, -30 + i * 7.5, -12 - Math.sin(i * 1.7) * 6, 7, rg(g, -32 + i * 7.5, -15, 1, -30 + i * 7.5, -12, 7, ['#fff8c0', '#ffd23a', '#b88a10'])); glow(g, 0, -20, 70, '#ffe27a', .45 + .15 * Math.sin(t * 6)); }
    g.save(); g.translate(0, -10); g.rotate(-1.1 * open); rrect(g, -50, -26, 100, 26, [12, 12, 2, 2], lg(g, 0, -26, 0, 0, ['#b8743a', '#6a3a14'])); rrect(g, -8, -22, 16, 22, 3, '#ffd23a'); g.restore();
  } else if (id === 'starfish') {
    softShadow(g, 0, 8, 46, 14, .3, 3, 4);
    g.save(); g.rotate(t * .2); star(g, 0, 0, 44, rg(g, -10, -10, 2, 0, 0, 46, ['#ffb08a', '#f06a3a', '#b8401a']), 5, .42, -Math.PI / 2); for (let a = 0; a < 5; a++) for (let i = 1; i < 5; i++) { const an = -Math.PI / 2 + a * TAU / 5; circle(g, Math.cos(an) * i * 8, Math.sin(an) * i * 8, 2.2, 'rgba(255,230,200,.8)'); } g.restore();
  } else if (id === 'pearl') {
    softShadow(g, 0, 12, 50, 14, .3, 3, 4);
    g.save(); g.translate(0, 8); g.rotate(-.35 * open); ellipse(g, 0, -6, 46, 22, lg(g, -46, 0, 46, 0, ['#7a6a8a', '#c8b8d8', '#6a5a7a'])); g.restore();
    ellipse(g, 0, 10, 46, 20, lg(g, 0, -10, 0, 30, ['#e8d8f0', '#8a7a9a'])); ellipse(g, 0, 6, 34, 12, '#f8e8f8');
    circle(g, 0, 2, 13, rg(g, -4, -3, 1, 0, 2, 13, ['#ffffff', '#f0e8f8', '#b8a8c8'])); glow(g, 0, 0, 40, '#ffffff', .4 + .2 * Math.sin(t * 5));
  } else {
    softShadow(g, 0, 10, 40, 12, .3, 3, 4);
    g.beginPath(); g.moveTo(0, 26); for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI, r = 40 + (i % 2) * 4; g.lineTo(Math.cos(a) * r, 8 + Math.sin(a) * r * .9); } g.closePath();
    g.fillStyle = rg(g, -8, -16, 2, 0, 0, 46, ['#fff0e0', '#f0b8a0', '#c87a60']); g.fill();
    g.strokeStyle = 'rgba(160,80,60,.5)'; g.lineWidth = 2; for (let i = 1; i < 12; i++) { const a = Math.PI + i / 12 * Math.PI; g.beginPath(); g.moveTo(0, 24); g.lineTo(Math.cos(a) * 38, 8 + Math.sin(a) * 34); g.stroke(); }
    rrect(g, -12, 20, 24, 10, 4, '#e8a088');
  }
  g.restore();
}
function crab(g, x, y, s, t, run) {
  const w = Math.sin(t * (run ? 24 : 5)) * (run ? 6 : 2);
  g.save(); g.translate(x, y); g.scale(s, s); softShadow(g, 0, 14, 40, 10, .3, 3, 4);
  g.strokeStyle = '#c83a1a'; g.lineWidth = 4; g.lineCap = 'round';
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(k * 18, 4 + i * 5); g.lineTo(k * (32 + i * 2), 8 + i * 6 + (i % 2 ? w : -w)); g.lineTo(k * (38 + i * 3), 20 + i * 4); g.stroke(); }
  for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 16, -6); g.lineTo(k * 30, -18 + w); g.stroke(); ellipse(g, k * 34, -24 + w, 10, 8, rg(g, k * 32, -27, 1, k * 34, -24, 10, ['#ff8a5a', '#d84a1a']), k * .4); }
  ellipse(g, 0, 4, 26, 17, rg(g, -8, -4, 2, 0, 4, 28, ['#ff9a6a', '#e8502a', '#a8301a']));
  for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 7, -8); g.lineTo(k * 9, -20); g.stroke(); circle(g, k * 9, -22, 5, '#ffffff'); circle(g, k * 9.5, -22, 2.6, '#1a1208'); }
  g.strokeStyle = '#7a1a0a'; g.lineWidth = 2; g.beginPath(); g.arc(0, 2, 7, .3, Math.PI - .3); g.stroke();
  g.restore();
}

export class Treasure extends Game {
  static meta = {
    id: 'treasure', title: 'Kumda Hazine', tagline: 'Parıltının olduğu yerde kumu kaz: sandık, inci, deniz yıldızı!', category: 'Keşif',
    color: '#f0c878', music: 'happy', bpm: 100,
    tutorial: [
      { text: 'Parıltıya bas, kumu kaz!', say: 'Kumun altında hazineler var. Parıldayan yere bas, kumu kaz!' },
      { text: 'Yengeci rahat bırak', say: 'Kumda bir yengeç dolaşıyor. Yaklaşınca kaçar!' },
    ],
  };
  setup() {
    this.digs = { toddler: 1, child: 2, adult: 3 }[this.profile];
    this.perRound = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.goalCount = { toddler: 9, child: 12, adult: 15 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.holes = []; this.marks = []; this.talkT = -9; this.lastFound = this.time;
    this.crab = { x: 1000, y: 600, tx: 900, ty: 500, run: 0 };
    this.newRound(true);
    this.later(.4, () => audio.say(this.profile === 'toddler' ? 'Çarpı işaretli yere bas! Hazine çıksın!' : 'Parıldayan yerleri kaz, hazineleri bul!', true));
  }
  get progress() { return this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} hazine bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  get spots() { return this.marks.filter(m => !m.done); }
  newRound(first) {
    this.holes = []; this.marks = []; let tries = 0;
    while (this.marks.length < this.perRound && tries++ < 400) {
      const x = 170 + this.random() * 940, y = 230 + this.random() * 430;
      if (this.marks.some(m => Math.hypot(m.x - x, m.y - y) < 230)) continue;
      this.marks.push({ x, y, depth: 0, done: false, loot: LOOT[Math.floor(this.random() * LOOT.length)], t: 0, ph: this.random() * 6 });
    }
    if (!first) audio.say('Yeni hazineler gömüldü! Parıltıları bul!', true);
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const m of this.marks) if (m.done) m.t += dt;
    for (const h of this.holes) h.age += dt;
    this.holes = this.holes.filter(h => h.age < 6);
    // yengeç: rastgele dolaşır, ayak yaklaşınca yan yan kaçar
    const c = this.crab, feet = this.feet();
    for (const f of feet) { const d = Math.hypot(f.x - c.x, f.y - c.y); if (d < 170) { c.run = 1.2; c.tx = clamp(c.x + (c.x - f.x) / d * 300, 80, W - 80); c.ty = clamp(c.y + (c.y - f.y) / d * 120, 220, H - 50); } }
    c.run = Math.max(0, c.run - dt); const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
    if (d < 8) { c.tx = 120 + this.random() * 1040; c.ty = 240 + this.random() * 420; } else { const v = (c.run > 0 ? 330 : 45) * dt; c.x += dx / d * Math.min(v, d); c.y += dy / d * Math.min(v, d); }
    // uzun süre bulunamazsa ipucu
    if (this.time - this.lastFound > (this.profile === 'adult' ? 18 : 10) && this.time - this.talkT > 9) { this.talkT = this.time; audio.say(this.profile === 'toddler' ? 'Bak, şurada çarpı var! Oraya bas!' : 'Kumda parıldayan bir yer var. Bul bakalım!', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1, R = (this.profile === 'toddler' ? 105 : 85) * tol;
    let best = null, bd = 1e9; for (const m of this.spots) { const d = Math.hypot(ev.x - m.x, ev.y - m.y); if (d < R && d < bd) { bd = d; best = m; } }
    if (Math.hypot(ev.x - this.crab.x, ev.y - this.crab.y) < 70 && !best) { this.crab.run = 1.2; this.crab.tx = clamp(this.crab.x + (this.crab.x - ev.x) * 4, 80, W - 80); this.crab.ty = clamp(this.crab.y + 60, 220, H - 50); if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say('Yengeç kaçtı! Hazineyi kumda ara.', true); } }
    this.fx.burst(ev.x, ev.y, { n: 12, colors: ['#e8cc90', '#d4b070', '#f4e0b0'], speed: 230, life: .55, size: 5, gravity: 650, dir: -Math.PI / 2, spread: 2.4 });
    audio.sfx.dirt();
    if (!best) {
      this.holes.push({ x: ev.x, y: ev.y, age: 0, r: 34 + this.random() * 10 });
      if (this.profile === 'adult') this.combo = 0;
      if (this.time - this.talkT > 4) { this.talkT = this.time; audio.say('Burada bir şey yok. Parıltıya bak!', true); }
      return true;
    }
    best.depth++;
    if (best.depth >= this.digs) this.reveal(best);
    else if (this.time - this.talkT > 1.2) { this.talkT = this.time; audio.say(best.depth === 1 ? 'Kazmaya devam! Bir daha bas!' : 'Az kaldı, bir şey parlıyor!', true); }
    return true;
  }
  reveal(m) {
    m.done = true; m.t = 0; this.hits++; this.combo++; this.lastFound = this.time; const pts = m.loot.pts + Math.min(10, this.combo * 2); this.score += pts;
    m.loot.id === 'chest' ? audio.sfx.coin(1.2) : audio.sfx.good(); this.later(.25, () => audio.sfx.pop(1.2));
    this.fx.sparkle(m.x, m.y - 30, '#ffe27a', 22); this.fx.ring(m.x, m.y, '#fff6c0', 20, 150, .5, 8); this.fx.pop(m.x, m.y - 110, '+' + pts, '#ffffff', 42);
    if (this.hits >= this.goalCount) { this.ending = true; audio.say(`${m.loot.name}! Bütün hazineleri buldun! Sen gerçek bir kaşifsin!`, true); this.later(2.8, () => this.finish(true, 'HAZİNE AVCISI!')); return; }
    const st = Math.min(3, 1 + Math.floor(this.hits / (this.goalCount / 3)));
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Hazineler daha derinde!'); }
    audio.say(this.profile === 'toddler' ? `${m.loot.name}! ${NUM[this.hits]} hazine!` : `${m.loot.name} buldun!`, true);
    if (!this.spots.length) this.later(2.4, () => { if (!this.ending) this.newRound(false); });
  }

  bg() {
    return layer('treasure-bg', g => {
      g.drawImage(bake('sand', W, H, { uA: [.93, .83, .62], uB: [.7, .58, .4], uRipple: .9, uWet: .08, uRipDir: .7 }, null, 17), 0, 0, W, H);
      // üstte ıslak kum şeridi ve köpük çizgisi (deniz kıyısı)
      const d = g.createLinearGradient(0, 0, 0, 200); d.addColorStop(0, 'rgba(60,110,120,.55)'); d.addColorStop(.45, 'rgba(110,100,80,.35)'); d.addColorStop(1, 'rgba(110,100,80,0)'); g.fillStyle = d; g.fillRect(0, 0, W, 200);
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= W; x += 8) { const y = 60 + Math.sin(x * .013) * 14 + Math.sin(x * .041) * 6; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x += 8) { const y = 86 + Math.sin(x * .011 + 2) * 16; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      // kumdaki deniz kabukları, çakıllar, ayak izleri
      let sd = 13; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26; i++) { const x = r() * W, y = 160 + r() * 560; if (i % 3 === 0) drawLoot(g, 'shell', x, y, .22 + r() * .12, 0); else { softShadow(g, x, y + 2, 7, 4, .25, 1, 2); ellipse(g, x, y, 6 + r() * 6, 4 + r() * 3, rg(g, x - 2, y - 2, 1, x, y, 10, ['#d8d0c0', '#8a8070']), r() * 3); } }
      for (let i = 0; i < 9; i++) { const x = 140 + i * 120 + r() * 30, y = 660 - i * 40 + r() * 20; for (const k of [-1, 1]) ellipse(g, x + k * 14, y + (k > 0 ? 30 : 0), 9, 15, 'rgba(120,90,50,.16)', -.5); }
      g.globalAlpha = .14; g.drawImage(bake('leafshade', W, H, {}, null, 37), 0, 0, W, H); g.globalAlpha = 1;
    });
  }
  pit(g, x, y, r, k) {
    // kazılmış çukur: koyu nemli iç, açık kum kenar yığını
    ellipse(g, x, y + r * .15, r * 1.35, r * .8, rg(g, x - r * .3, y - r * .2, 2, x, y, r * 1.4, ['rgba(250,235,200,.7)', 'rgba(230,205,150,.5)', 'rgba(230,205,150,0)']));
    ellipse(g, x, y, r, r * .6, rg(g, x, y + r * .25, 2, x, y, r, [`rgba(90,66,38,${.85 * k})`, `rgba(150,118,76,${.7 * k})`]));
    ellipse(g, x, y - r * .3, r * .8, r * .2, `rgba(60,40,20,${.25 * k})`);
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H);
    for (const h of this.holes) this.pit(g, h.x, h.y, h.r, clamp(1 - h.age / 6, 0, 1));
    for (const m of this.marks) {
      if (m.done) { this.pit(g, m.x, m.y + 10, 60, 1); const k = clamp(m.t / .5, 0, 1); drawLoot(g, m.loot.id, m.x, m.y - 10 - k * 30, .9, t, k); continue; }
      if (m.depth > 0) this.pit(g, m.x, m.y + 10, 30 + m.depth * 16, .6 + .2 * m.depth);
      // ipucu: Minik'te çarpı + parıltı, Çocuk'ta düzenli parıltı, Yetişkin'de seyrek parıltı
      const per = { toddler: 1.6, child: 2.6, adult: 5 }[this.profile], ph = (t + m.ph) % per;
      if (this.profile === 'toddler') { g.save(); g.strokeStyle = 'rgba(200,60,30,.75)'; g.lineWidth = 11; g.lineCap = 'round'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(m.x - 34, m.y - 24 * k); g.lineTo(m.x + 34, m.y + 24 * k); g.stroke(); } g.restore(); }
      if (ph < .7) { const a = Math.sin(ph / .7 * Math.PI); glow(g, m.x, m.y, 70, '#fff6c0', .5 * a); star(g, m.x + 8, m.y - 6, 16 * a, '#ffffff', 4, .25, t); }
    }
    crab(g, this.crab.x, this.crab.y, .9, t, this.crab.run > 0);
    vignette(g, .2, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#fffaf0', '#f4e2b8']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#d8a850', 5);
    g.save(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.fillStyle = rg(g, x0 + 50, y0 + 40, 4, x0 + 62, y0 + h / 2, 42, ['#a8e0f0', '#3a8ab8']); g.fill(); g.clip();
    drawLoot(g, 'chest', x0 + 62, y0 + h / 2 + 6, .55, t, .6); g.restore();
    g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
    text(g, 'HAZİNEYİ KAZ', 702, y0 + 38, 30, '#5a3a08', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goalCount}`, 702, y0 + 78, 30, '#8a6a2a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { drawLoot(g, 'chest', x, y + s * .15, s / 70, t, .8); }
}
register(Treasure);
