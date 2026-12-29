// Sonbahar Yaprakları — çimenin üstünde kabarık yaprak yığınları. Yığına bas: yapraklar havalanıp dağılır,
// altından palamut, mantar ya da uyuyan bir kirpi çıkar. Sincap palamutları topluyor: bulunan palamut ona uçar.
// Minik: her yığında palamut, tek basış. Çocuk: iki basış, bazı yığınlar boş. Yetişkin: iki basış, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, shade, vignette } from '../core/gfx.js';
import { bake, softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];
const COLS = ['#e8701a', '#f0a020', '#c8401a', '#d8b030', '#a85a20', '#e88a3a'];
const SQ = { x: 120, y: 600 };

let LEAF = null;
function leafSprites() {
  if (LEAF) return LEAF;
  LEAF = COLS.map((c, i) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.translate(32, 32);
    g.beginPath(); // akçaağaç yaprağı (beş loblu)
    for (let k = 0; k <= 60; k++) { const a = k / 60 * TAU - Math.PI / 2, lobe = Math.pow(Math.abs(Math.cos(a * 2.5)), .6), r = (i % 2 ? 14 : 12) + 14 * lobe * (a > .6 && a < 2.5 ? .55 : 1); const x = Math.cos(a) * r, y = Math.sin(a) * r * .95; k ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); const d = g.createLinearGradient(-26, -26, 26, 26); d.addColorStop(0, shade(c, .3)); d.addColorStop(.55, c); d.addColorStop(1, shade(c, -.35)); g.fillStyle = d; g.fill();
    g.strokeStyle = shade(c, -.45); g.lineWidth = 1.3; for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * .75; g.beginPath(); g.moveTo(0, 6); g.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); g.stroke(); }
    g.beginPath(); g.moveTo(0, 6); g.lineTo(0, 28); g.lineWidth = 2; g.stroke();
    return cv;
  });
  return LEAF;
}
// Parlaklık basamakları önceden çizilir: her karede yaprak başına canvas filtresi kareyi ~0,8 sn'ye çıkarıyordu
const LV0 = .72, LV1 = 1.12, LVN = 8;
let LIT = null;
function litLeaf(ci, b) {
  LIT ||= leafSprites().map(src => Array.from({ length: LVN + 1 }, (_, k) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    g.filter = `brightness(${LV0 + (LV1 - LV0) * k / LVN})`; g.drawImage(src, 0, 0); return cv;
  }));
  return LIT[ci][Math.round(clamp((b - LV0) / (LV1 - LV0), 0, 1) * LVN)];
}
function drawLeaf(g, x, y, s, rot, ci, flip = 1, img = leafSprites()[ci]) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s * flip); g.drawImage(img, -32, -32); g.restore(); }
function acorn(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); softShadow(g, 0, 18, 16, 5, .35, 2, 3);
  ellipse(g, 0, 6, 13, 16, rg(g, -4, 0, 1, 0, 6, 18, ['#e8a858', '#b86a28', '#7a4214']));
  ellipse(g, 0, -6, 15, 9, rg(g, -3, -9, 1, 0, -6, 16, ['#a8885a', '#6a4a28']));
  g.strokeStyle = 'rgba(60,40,20,.5)'; g.lineWidth = 1; for (let i = -12; i <= 12; i += 4) { g.beginPath(); g.moveTo(i, -12); g.lineTo(i + 3, -1); g.stroke(); }
  g.strokeStyle = '#5a3a18'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -14); g.lineTo(2, -21); g.stroke();
  ellipse(g, -4, 6, 3, 6, 'rgba(255,240,200,.35)'); g.restore();
}
function mushroom(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); softShadow(g, 0, 20, 22, 6, .35, 2, 3);
  rrect(g, -7, -4, 14, 24, 6, lg(g, -7, 0, 7, 0, ['#f8f0e0', '#c8b8a0']));
  g.beginPath(); g.ellipse(0, -6, 24, 15, 0, Math.PI, 0); g.closePath(); g.fillStyle = rg(g, -6, -14, 2, 0, -6, 26, ['#ff7a5a', '#d82a1a', '#8a140a']); g.fill();
  for (const [a, b, r] of [[-12, -10, 3.5], [2, -15, 3], [12, -9, 3], [-2, -8, 2.4]]) circle(g, a, b, r, '#fff6ec');
  g.restore();
}
function hedgehog(g, x, y, s, t) {
  g.save(); g.translate(x, y); g.scale(s, s); softShadow(g, 0, 14, 36, 9, .35, 2, 3);
  for (let i = 0; i < 34; i++) { const a = Math.PI + i / 33 * Math.PI, r0 = 18, r1 = 36 + (i % 2) * 6; g.strokeStyle = i % 2 ? '#5a3a1a' : '#8a6a42'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * r0, 4 + Math.sin(a) * r0 * .8); g.lineTo(Math.cos(a) * r1, 4 + Math.sin(a) * r1 * .75); g.stroke(); }
  ellipse(g, 0, 6, 30, 16, '#6a4a2a'); ellipse(g, -26, 8, 12, 9, '#e8caa0'); circle(g, -37, 8, 3, '#1a1208');
  g.strokeStyle = '#2a1a10'; g.lineWidth = 1.6; g.beginPath(); g.arc(-25, 5, 3, .2, Math.PI - .2); g.stroke();
  const z = (t * .6) % 1; text(g, 'z', -10 + z * 20, -30 - z * 30, 14 + z * 8, `rgba(255,255,255,${1 - z})`, { stroke: null, shadowBlur: 0 });
  g.restore();
}
function squirrel(g, x, y, s, t, happy) {
  const b = happy > 0 ? Math.abs(Math.sin(happy * 14)) * 12 : Math.abs(Math.sin(t * 2)) * 2;
  g.save(); g.translate(x, y - b); g.scale(s, s); softShadow(g, 0, 50 + b, 50, 12, .4, 4, 4);
  g.beginPath(); g.moveTo(14, 40); g.bezierCurveTo(70, 40, 74, -40, 40, -56); g.bezierCurveTo(20, -66, 10, -40, 30, -30); g.bezierCurveTo(50, -10, 40, 20, 14, 30); g.closePath();
  g.fillStyle = rg(g, 40, -20, 4, 40, -10, 60, ['#f0a050', '#c8641a', '#8a3a10']); g.fill();
  ellipse(g, 0, 14, 26, 32, rg(g, -8, 0, 2, 0, 14, 34, ['#e89050', '#b85a1a', '#7a3a10']));
  ellipse(g, -4, 20, 14, 20, '#f6dcb0');
  ellipse(g, -6, -22, 20, 18, rg(g, -12, -28, 2, -6, -22, 22, ['#f0a050', '#b85a1a']));
  for (const k of [-1, 1]) ellipse(g, -6 + k * 12, -40, 6, 10, '#b85a1a', k * .3);
  circle(g, -14, -24, 4, '#1a1208'); circle(g, -15, -25.5, 1.4, '#ffffff'); circle(g, -24, -18, 3, '#3a1a10');
  acorn(g, -14, 4, .75);
  g.restore();
}

export class Leaves extends Game {
  static meta = {
    id: 'leaves', title: 'Sonbahar Yaprakları', tagline: 'Yaprak yığınlarına bas, yapraklar uçuşsun! Sincabın palamutlarını bul.', category: 'Keşif',
    color: '#f0a020', music: 'happy', bpm: 98,
    tutorial: [
      { text: 'Yaprak yığınına bas!', say: 'Sonbahar geldi, her yer yaprak dolu. Yaprak yığınına bas, yapraklar uçuşsun!' },
      { text: 'Palamutları sincaba ver', say: 'Yaprakların altında palamutlar saklı. Bulduklarını sincap toplayacak!' },
    ],
  };
  setup() {
    this.steps = this.profile === 'toddler' ? 1 : 2;
    this.goalCount = { toddler: 8, child: 12, adult: 16 }[this.profile];
    this.duration = this.profile === 'adult' ? 110 : 0; this.progressVisible = false;
    this.piles = []; this.loose = []; this.q = []; this.ending = false; this.talkT = -9; this.happy = 0; this.flying = [];
    this.ground = document.createElement('canvas'); this.ground.width = W; this.ground.height = H;
    this.layout();
    this.later(.4, () => audio.say(this.profile === 'toddler' ? 'Yaprak yığınına bas! Bakalım altında ne var?' : 'Yaprak yığınlarını dağıt, palamutları bul!', true));
  }
  get progress() { return this.hits / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.hits} palamut bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  layout() {
    const n = { toddler: 5, child: 7, adult: 8 }[this.profile]; let tries = 0;
    while (this.piles.filter(p => !p.gone).length < n && tries++ < 500) {
      const x = 300 + this.random() * 820, y = 230 + this.random() * 420;
      if (this.piles.some(p => !p.gone && Math.hypot(p.x - x, p.y - y) < 210) || Math.hypot(x - SQ.x, y - SQ.y) < 220) continue;
      const roll = this.random(), hide = this.profile === 'toddler' ? 'acorn' : roll < .58 ? 'acorn' : roll < .78 ? 'mushroom' : roll < .9 ? 'hedgehog' : 'none';
      const leaves = []; for (let i = 0; i < 70; i++) { const a = this.random() * TAU, r = Math.sqrt(this.random()) * 78; leaves.push({ dx: Math.cos(a) * r, dy: Math.sin(a) * r * .62 - (78 - r) * .35, rot: this.random() * TAU, ci: Math.floor(this.random() * COLS.length), s: .7 + this.random() * .4, f: this.random() < .5 ? 1 : -1 }); }
      leaves.sort((a, b) => a.dy - b.dy);
      this.piles.push({ x, y, hide, hp: this.steps, leaves, gone: false, t: 0, wob: 0 });
    }
  }
  scatter(p, frac) {
    const k = Math.ceil(p.leaves.length * frac), out = p.leaves.splice(p.leaves.length - k, k);
    for (const l of out) { const a = Math.atan2(l.dy, l.dx) + (Math.random() - .5), sp = 160 + Math.random() * 260;
      this.loose.push({ x: p.x + l.dx, y: p.y + l.dy, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .6, vz: 220 + Math.random() * 260, rot: l.rot, vr: (Math.random() - .5) * 12, ci: l.ci, s: l.s, f: l.f }); }
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.happy = Math.max(0, this.happy - dt);
    const gc = this.ground.getContext('2d');
    for (const l of this.loose) {
      l.vz -= 520 * dt; l.z = Math.max(0, l.z + l.vz * dt); const drag = l.z > 0 ? 1.6 : 7;
      l.vx -= l.vx * drag * dt; l.vy -= l.vy * drag * dt; l.x += l.vx * dt + (l.z > 0 ? Math.sin(this.time * 4 + l.rot) * 30 * dt : 0); l.y += l.vy * dt;
      l.rot += l.vr * dt * (l.z > 0 ? 1 : .1);
      if (l.z <= 0 && Math.hypot(l.vx, l.vy) < 12) { l.done = true; drawLeaf(gc, l.x, l.y, l.s, l.rot, l.ci, l.f); }
      if (l.z > 0 && l.vz < 0) l.vz = Math.max(l.vz, -60); // süzülerek düşer
    }
    this.loose = this.loose.filter(l => !l.done);
    for (const p of this.piles) { p.wob = Math.max(0, p.wob - dt * 3); if (p.gone) p.t += dt; }
    for (const f of this.flying) f.t += dt;
    this.flying = this.flying.filter(f => { if (f.t >= 1 && !f.landed) { f.landed = true; this.happy = .8; audio.sfx.pop(1.1); } return f.t < 1.05; });
    if (!this.ending && !this.relayout && this.piles.filter(p => !p.gone).length === 0) { this.relayout = true; this.later(1.8, () => { if (this.ending) return; this.piles = this.piles.filter(p => p.t < 3); this.layout(); this.relayout = false; audio.say('Rüzgâr yeni yapraklar getirdi!', true); }); }
    if (this.duration && this.time >= this.duration) this.finish(this.hits >= this.goalCount * .6, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending) return true;
    const tol = ev.source === 'camera' ? 1.3 : 1; let best = null, bd = 1e9;
    for (const p of this.piles) { if (p.gone) continue; const d = Math.hypot((ev.x - p.x) / 1.1, ev.y - p.y); if (d < 105 * tol && d < bd) { bd = d; best = p; } }
    if (!best) { this.fx.burst(ev.x, ev.y, { n: 5, colors: COLS, speed: 120, life: .5, size: 5, gravity: 300 }); return true; }
    best.hp--; best.wob = 1; audio.sfx.whoosh(); audio.sfx.dirt();
    if (best.hp > 0) { this.scatter(best, .5); if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say('Hışır hışır! Bir daha bas!', true); } return true; }
    this.scatter(best, 1); best.gone = true; best.t = 0;
    const h = best.hide;
    if (h === 'acorn') {
      this.hits++; this.combo++; const pts = 10 + Math.min(10, this.combo * 2); this.score += pts;
      this.flying.push({ x0: best.x, y0: best.y, t: -.5 });
      this.fx.sparkle(best.x, best.y - 20, '#ffe0a0', 12); this.fx.pop(best.x, best.y - 80, '+' + pts, '#ffffff', 40); audio.sfx.good();
      if (this.hits >= this.goalCount) { this.ending = true; audio.say('Sincabın kışlık palamutları tamam! Çok teşekkür ediyor!', true); this.later(2.8, () => this.finish(true, 'SİNCABIN DOSTU!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.hits / (this.goalCount / 3)));
      if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Yapraklar çoğalıyor!'); }
      audio.say(this.profile === 'toddler' ? `Palamut! ${NUM[this.hits]}!` : this.hits % 4 === 0 ? `${NUM[this.hits] || this.hits} palamut!` : 'Palamut buldun!', true);
    } else if (h === 'mushroom') { audio.sfx.soft(); audio.say('Bu bir mantar! Palamut başka yaprakta.', true); }
    else if (h === 'hedgehog') { audio.sfx.soft(); audio.say('Şşş! Kirpi uyuyor. Onu uyandırmayalım.', true); }
    else { audio.say('Burası boş! Başka yığına bak.', true); if (this.profile === 'adult') this.combo = 0; }
    return true;
  }

  bg() {
    return layer('leaves-bg', g => {
      g.drawImage(bake('grass', W, H, { uA: [.24, .32, .1], uB: [.56, .58, .24], uSoil: [.3, .2, .1], uStripe: 0, uStripeW: 160, uDry: .55, uDensity: 1 }, null, 91), 0, 0, W, H);
      // sincabın ağacı: sol altta kalın gövde kesiti ve kökler
      const tx = SQ.x - 10, ty = SQ.y - 70; softShadow(g, tx + 20, ty + 70, 150, 50, .45, 10, 12);
      for (let i = 0; i < 5; i++) { const a = .2 + i * .55; g.strokeStyle = '#4a3018'; g.lineWidth = 26 - i * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(tx, ty + 30); g.quadraticCurveTo(tx + Math.cos(a) * 80, ty + 30 + Math.sin(a) * 40, tx + Math.cos(a) * 150, ty + 50 + Math.sin(a) * 70); g.stroke(); }
      ellipse(g, tx, ty, 105, 92, rg(g, tx - 30, ty - 30, 6, tx, ty, 110, ['#7a5a3a', '#5a3e22', '#3a2612']));
      ellipse(g, tx, ty, 78, 66, rg(g, tx, ty, 2, tx, ty, 80, ['#d8b080', '#b88a58']));
      g.strokeStyle = 'rgba(110,70,30,.6)'; g.lineWidth = 2; for (let r = 10; r < 70; r += 9) { g.beginPath(); g.ellipse(tx, ty, r * 1.1, r * .94, 0, 0, TAU); g.stroke(); }
      let sd = 31; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      g.globalAlpha = .75; for (let i = 0; i < 70; i++) drawLeaf(g, r() * W, 140 + r() * (H - 140), .45 + r() * .3, r() * TAU, Math.floor(r() * COLS.length), r() < .5 ? 1 : -1);
      g.globalAlpha = .3; g.drawImage(bake('leafshade', W, H, {}, null, 93), 0, 0, W, H); g.globalAlpha = 1;
    });
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0, W, H); g.drawImage(this.ground, 0, 0);
    for (const p of this.piles) {
      if (p.gone && p.t > 3) continue;
      // saklanan şey (yığın inceldikçe görünür)
      if (p.gone || p.leaves.length < 40) {
        const a = p.gone ? 1 : .5; g.save(); g.globalAlpha = a;
        if (p.hide === 'acorn' && !p.gone) acorn(g, p.x, p.y, 1.2); else if (p.hide === 'mushroom') mushroom(g, p.x, p.y, 1.4); else if (p.hide === 'hedgehog') hedgehog(g, p.x, p.y, 1.2, t);
        g.restore();
      }
      if (!p.gone) {
        softShadow(g, p.x, p.y + 22, 104, 46, .6, 8, 10);
        const w = p.wob * Math.sin(t * 30) * 4;
        // yığın: alttakiler gölgede (koyu), üsttekiler güneşte; tümsek hissi
        for (const l of p.leaves) { const up = clamp(-l.dy / 70, 0, 1); drawLeaf(g, p.x + l.dx + w, p.y + l.dy, l.s * 1.05, l.rot, l.ci, l.f, litLeaf(l.ci, .72 + .4 * up)); }
        if (this.profile === 'toddler') { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, p.x, p.y - 20, 90, '#ffd890', .1 + .08 * Math.sin(t * 3 + p.x)); g.restore(); }
      }
    }
    for (const l of this.loose) { softShadow(g, l.x, l.y + 4, 12 * l.s, 5 * l.s, .25 * clamp(1 - l.z / 200, 0, 1), 2, 2); drawLeaf(g, l.x, l.y - l.z, l.s, l.rot, l.ci, l.f * (l.z > 0 ? Math.cos(l.rot * 2) : 1)); }
    for (const f of this.flying) { if (f.t < 0) { acorn(g, f.x0, f.y0 - (f.t + .5) * 40, 1.2); continue; } const k = clamp(f.t, 0, 1), e = k * k * (3 - 2 * k); acorn(g, f.x0 + (SQ.x - f.x0) * e, f.y0 + (SQ.y - 20 - f.y0) * e - Math.sin(k * Math.PI) * 160, 1.2 - .4 * k); }
    squirrel(g, SQ.x + 40, SQ.y - 70, 1.1, t, this.happy);
    vignette(g, .25, 420);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    const x0 = 440, y0 = 12, w = 400, h = 104;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; g.shadowOffsetY = 8; rrect(g, x0, y0, w, h, 30, lg(g, 0, y0, 0, y0 + h, ['#fff6e8', '#f4dcb8']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 26, null, '#e8901a', 5);
    g.save(); g.beginPath(); g.arc(x0 + 62, y0 + h / 2, 40, 0, TAU); g.fillStyle = rg(g, x0 + 50, y0 + 40, 4, x0 + 62, y0 + h / 2, 42, ['#f8e0a8', '#c8882a']); g.fill(); g.restore();
    acorn(g, x0 + 62, y0 + h / 2 + 2, 1.5);
    text(g, 'PALAMUT BUL', 702, y0 + 38, 30, '#5a2a08', { stroke: null, shadowBlur: 0 });
    text(g, `${this.hits} / ${this.goalCount}`, 702, y0 + 78, 30, '#a8601a', { stroke: null, shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { for (let i = 0; i < 14; i++) drawLeaf(g, x + Math.cos(i * 2.4) * s * .5 * (i / 14), y + Math.sin(i * 2.4) * s * .3 * (i / 14), s / 70, i, i % COLS.length); acorn(g, x + s * .5, y + s * .3, s / 45); }
}
register(Leaves);
