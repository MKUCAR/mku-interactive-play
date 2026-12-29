// Orman Macerası — çayırda dolaşan hayvanlar. Her turda hayvanın SESİ çalar, ardından adı seslendirilir:
// "Miyav! Kedi nerede? Kediyi bul!" Çocuk o hayvana basar. Bulunamazsa ses 7 sn'de bir yinelenir.
// Minik: ceza yok; hedef hayvan parlar ve zıplar. Son etapta (çocuk/yetişkin) yalnız ses: "Bu sesi kim çıkarıyor?"
// Soru kartı resimli ve büyüktür; zemin oyunu varsayılan 180° çevrili olduğundan projektör tarafında, gölgesiz kalır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn, easeOutBack } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, rrect, poly, shade, star, vignette } from '../core/gfx.js';
import { bake, softShadow, Water, depthMap } from '../core/realism.js';
import * as audio from '../core/audio.js';

export const ANIMALS = [
  { id: 'cat', name: 'KEDİ', nom: 'Kedi', acc: 'Kediyi', snd: 'Miyav miyav', c: '#f0a060' },
  { id: 'dog', name: 'KÖPEK', nom: 'Köpek', acc: 'Köpeği', snd: 'Hav hav', c: '#c08a5a' },
  { id: 'rabbit', name: 'TAVŞAN', nom: 'Tavşan', acc: 'Tavşanı', snd: 'Hop hop', c: '#ece8e2' },
  { id: 'bear', name: 'AYI', nom: 'Ayı', acc: 'Ayıyı', snd: 'Hırrr', c: '#8a5a32' },
  { id: 'frog', name: 'KURBAĞA', nom: 'Kurbağa', acc: 'Kurbağayı', snd: 'Vırak vırak', c: '#5ec84a' },
  { id: 'bird', name: 'KUŞ', nom: 'Kuş', acc: 'Kuşu', snd: 'Cik cik', c: '#4da8f0' },
  { id: 'owl', name: 'BAYKUŞ', nom: 'Baykuş', acc: 'Baykuşu', snd: 'Huu huu', c: '#a77a52' },
  { id: 'duck', name: 'ÖRDEK', nom: 'Ördek', acc: 'Ördeği', snd: 'Vak vak', c: '#ffd23a' },
];
const byId = id => ANIMALS.find(a => a.id === id);
const B = { x0: 100, y0: 230, x1: W - 100, y1: H - 60 };
const POND = { x: 1085, y: 615, rx: 165, ry: 82 };

// ------------------------------------------------------------------ hacimli (peluş) hayvan çizimi
// Her hayvan önce ekran dışı bir tuvale çizilir: parçalar sol üstten aydınlatılmış degradeli hacimlerdir;
// ardından tüy dokusu ve ortam gölgesi aynı katmana uygulanır, en son göz/burun gibi keskin ayrıntılar eklenir.
const SPR = 300;
let SP = null;
function sprite() {
  if (!SP) { const c = document.createElement('canvas'); c.width = c.height = SPR * 2; SP = { c, g: c.getContext('2d') }; }
  return SP;
}
let furPat = null;
export function fur(g) {
  if (furPat) return furPat;
  const c = document.createElement('canvas'); c.width = c.height = 96; const f = c.getContext('2d');
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { const x = r() * 96, y = r() * 96, a = -1.2 + r() * .8, l = 3 + r() * 6; f.strokeStyle = r() < .5 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.55)'; f.lineWidth = .8 + r() * .8; f.beginPath(); f.moveTo(x, y); f.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); f.stroke(); }
  furPat = g.createPattern(c, 'repeat'); return furPat;
}
let LX = -1;   // ışık yönü (ayna çevrilince düzeltilir)
function vol(g, x, y, rx, ry, col, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  const d = g.createRadialGradient(rx * .38 * LX, -ry * .45, Math.min(rx, ry) * .08, 0, 0, Math.max(rx, ry) * 1.04);
  d.addColorStop(0, shade(col, .3)); d.addColorStop(.5, col); d.addColorStop(1, shade(col, -.42));
  g.fillStyle = d; g.beginPath(); g.ellipse(0, 0, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); g.fill(); g.restore();
}
function tri(g, pts, col) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const d = g.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)); d.addColorStop(0, shade(col, .2)); d.addColorStop(1, shade(col, -.3)); poly(g, pts, d); }
export function eye(g, ex, ey, r, blink, look = 0) {
  if (blink) { g.strokeStyle = '#2a1a10'; g.lineWidth = r * .45; g.lineCap = 'round'; g.beginPath(); g.moveTo(ex - r, ey); g.quadraticCurveTo(ex, ey + r * .5, ex + r, ey); g.stroke(); return; }
  const d = g.createRadialGradient(ex - r * .3, ey - r * .35, r * .1, ex, ey, r); d.addColorStop(0, '#ffffff'); d.addColorStop(1, '#d8d4cc'); circle(g, ex, ey, r, d);
  const p = g.createRadialGradient(ex + look - r * .15, ey - r * .1, r * .05, ex + look, ey + r * .05, r * .7); p.addColorStop(0, '#4a3220'); p.addColorStop(.6, '#160c06'); p.addColorStop(1, '#000'); circle(g, ex + look, ey + r * .08, r * .66, p);
  circle(g, ex + look - r * .25, ey - r * .25, r * .24, 'rgba(255,255,255,.95)'); circle(g, ex + look + r * .22, ey + r * .25, r * .1, 'rgba(255,255,255,.7)');
}
export function nose(g, x, y, r, col = '#2a1a12') { const d = g.createRadialGradient(x - r * .3, y - r * .4, r * .1, x, y, r); d.addColorStop(0, shade(col, .45)); d.addColorStop(1, col); ellipse(g, x, y, r, r * .72, d); }

function body(g, a, t, mv) {
  const id = a.id, sw = Math.sin(t * 8) * mv, legs = (col, dy, xs = [-24, -9, 9, 24]) => xs.forEach((lx, i) => vol(g, lx, dy + (i % 2 ? sw : -sw) * 3, 8, 13, col));
  if (id === 'cat') {
    g.strokeStyle = shade('#e08a48', -.1); g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(-34, 8); g.quadraticCurveTo(-64, -8 + Math.sin(t * 3) * 10, -54, -38); g.stroke();
    legs('#e08a48', 30); vol(g, 0, 12, 42, 27, '#f0a060'); vol(g, 6, 24, 24, 12, '#f8d6b0');
    tri(g, [[12, -30], [15, -60], [32, -38]], '#f0a060'); tri(g, [[34, -38], [48, -60], [52, -30]], '#f0a060'); tri(g, [[17, -34], [18, -50], [27, -39]], '#ffc0c8'); tri(g, [[38, -38], [46, -52], [48, -34]], '#ffc0c8');
    vol(g, 32, -14, 28, 26, '#f0a060'); vol(g, 33, -2, 15, 10, '#fbe2c8');
    g.fillStyle = 'rgba(170,80,20,.45)'; for (const k of [-20, -4, 12]) { g.beginPath(); g.ellipse(k, 0, 4, 16, 0, 0, TAU); g.fill(); }
  } else if (id === 'dog') {
    g.strokeStyle = '#b07a4a'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(-38, 2); g.lineTo(-58, -16 + Math.sin(t * 12) * 9); g.stroke();
    legs('#9a6a3e', 30); vol(g, 0, 12, 44, 28, '#c08a5a'); vol(g, 6, 22, 26, 13, '#e6c49a');
    vol(g, 34, -14, 28, 27, '#c08a5a'); vol(g, 14, -8, 10, 22, '#7a4a22', .3); vol(g, 54, -8, 10, 22, '#7a4a22', -.3); vol(g, 40, 2, 15, 11, '#ecd0a8');
  } else if (id === 'rabbit') {
    legs('#d8d4ce', 28); vol(g, -36, 10, 12, 12, '#ffffff'); vol(g, 0, 14, 38, 27, '#ece8e2');
    for (const k of [-1, 1]) { g.save(); g.translate(26 + k * 9, -34); g.rotate(k * .15 + Math.sin(t * 2 + k) * .12); vol(g, 0, -27, 10, 30, '#ece8e2'); vol(g, 0, -25, 4.5, 21, '#f4b8c4'); g.restore(); }
    vol(g, 27, -14, 25, 24, '#ece8e2'); vol(g, 29, -2, 12, 8, '#faf8f4');
  } else if (id === 'bear') {
    legs('#6b4022', 32, [-28, -10, 12, 30]); vol(g, 0, 12, 48, 35, '#8a5a32'); vol(g, 4, 20, 26, 18, '#a87a4a');
    vol(g, 12, -46, 12, 12, '#8a5a32'); vol(g, 50, -46, 12, 12, '#8a5a32'); vol(g, 12, -46, 6, 6, '#c69a6a'); vol(g, 50, -46, 6, 6, '#c69a6a');
    vol(g, 31, -20, 31, 29, '#8a5a32'); vol(g, 31, -7, 16, 12, '#c69a6a');
  } else if (id === 'frog') {
    vol(g, -28, 30, 22, 11, '#3aa834'); vol(g, 28, 30, 22, 11, '#3aa834'); vol(g, 0, 10, 46, 31, '#5ec84a'); vol(g, 0, 19, 31, 16, '#cff2a8');
    vol(g, -18, -18, 15, 15, '#5ec84a'); vol(g, 18, -18, 15, 15, '#5ec84a');
    g.fillStyle = 'rgba(30,90,20,.45)'; for (const [sx, sy, sr] of [[-20, 4, 6], [14, -2, 5], [26, 14, 4], [-30, 18, 4]]) { g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill(); }
  } else if (id === 'bird') {
    const flap = Math.sin(t * 14) * (mv ? 1 : .2);
    tri(g, [[-30, 0], [-54, -12], [-50, 12]], '#2a7ac8'); vol(g, 0, 6, 35, 27, '#4da8f0'); vol(g, 6, 15, 21, 14, '#d6f0ff');
    g.save(); g.translate(-6, 0); g.rotate(-.4 + flap * .5); vol(g, -10, -10, 27, 12, '#2a86d8'); g.restore();
    vol(g, 27, -12, 18, 17, '#4da8f0'); tri(g, [[41, -13], [60, -8], [41, -3]], '#ffb02e');
    g.strokeStyle = '#e09a20'; g.lineWidth = 3; for (const k of [-6, 6]) { g.beginPath(); g.moveTo(k, 30); g.lineTo(k, 41); g.stroke(); }
  } else if (id === 'owl') {
    vol(g, 0, 4, 40, 48, '#a77a52'); vol(g, 0, 16, 27, 31, '#e6cfa6');
    g.fillStyle = 'rgba(120,80,40,.5)'; for (let i = 0; i < 10; i++) { const x = -16 + (i % 4) * 10 + (Math.floor(i / 4) % 2) * 5, y = 8 + Math.floor(i / 4) * 11; g.beginPath(); g.moveTo(x - 4, y); g.quadraticCurveTo(x, y + 6, x + 4, y); g.fill(); }
    for (const k of [-1, 1]) { tri(g, [[k * 18, -36], [k * 30, -58], [k * 33, -32]], '#a77a52'); vol(g, k * 15, -16, 16, 16, '#fff2d2'); }
    vol(g, -34, 8, 10, 28, '#8a6040', .2); vol(g, 34, 8, 10, 28, '#8a6040', -.2);
  } else if (id === 'duck') {
    vol(g, 0, 14, 42, 27, '#ffd23a'); vol(g, -10, 8, 21, 12, '#f0b81a', -.3); vol(g, 31, -14, 23, 22, '#ffd23a');
    tri(g, [[49, -15], [72, -9], [49, -2]], '#ff8a2e');
    for (const k of [-10, 10]) tri(g, [[k - 9, 41], [k + 9, 41], [k, 31]], '#ff8a2e');
  }
}
function face(g, a, t, mood, blink) {
  const id = a.id, look = Math.sin(t * .7) * 1.5;
  if (id === 'cat') { eye(g, 23, -18, 6.5, blink, look); eye(g, 41, -18, 6.5, blink, look); nose(g, 33, -6, 4, '#e86a80'); g.strokeStyle = 'rgba(60,30,10,.7)'; g.lineWidth = 1.3; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(42, -3 + k * 3); g.lineTo(62, -6 + k * 7); g.stroke(); g.beginPath(); g.moveTo(24, -3 + k * 3); g.lineTo(6, -6 + k * 7); g.stroke(); } }
  if (id === 'dog') { eye(g, 25, -21, 6.5, blink, look); eye(g, 42, -21, 6.5, blink, look); nose(g, 45, -4, 7); if (mood > 0) { const d = g.createLinearGradient(0, 4, 0, 20); d.addColorStop(0, '#ff7a90'); d.addColorStop(1, '#d84a64'); ellipse(g, 42, 11, 6, 8, d); } }
  if (id === 'rabbit') { eye(g, 19, -17, 6, blink, look); eye(g, 35, -17, 6, blink, look); nose(g, 29, -4, 3.5, '#e87a98'); }
  if (id === 'bear') { eye(g, 21, -27, 6, blink, look); eye(g, 41, -27, 6, blink, look); nose(g, 31, -11, 7); }
  if (id === 'frog') { eye(g, -18, -20, 9, blink, look); eye(g, 18, -20, 9, blink, look); g.strokeStyle = '#2a6a20'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 20, .25, Math.PI - .25); g.stroke(); }
  if (id === 'bird') eye(g, 29, -16, 5.5, blink, look);
  if (id === 'owl') { eye(g, -15, -16, 10, blink, look); eye(g, 15, -16, 10, blink, look); tri(g, [[-6, -4], [6, -4], [0, 9]], '#ffb02e'); }
  if (id === 'duck') eye(g, 33, -20, 6, blink, look);
}
export function drawAnimal(g, a, x, y, s, t, mood = 0) {
  const hop = mood > 0 ? Math.abs(Math.sin(mood * Math.PI * 2)) * 40 : 0, mv = a.moving ? 1 : 0, blink = (t * .7 + x * .01) % 3 < .1, dir = a.dir || 1;
  softShadow(g, x, y + 40 * s, 54 * s * (1 - hop / 130), 15 * s, .42, 8 * s, 6 * s);
  const { c, g: o } = sprite(), k = c.width / SPR;
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, c.width, c.height);
  o.setTransform(k * dir, 0, 0, k, c.width / 2, c.height / 2 + 20 * k); LX = -dir;
  body(o, a, t, mv);
  // tüy dokusu + alttan ortam gölgesi yalnız boyalı piksellere
  o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-atop';
  if (a.id !== 'frog' && a.id !== 'duck') { o.globalAlpha = .16; o.fillStyle = fur(o); o.fillRect(0, 0, c.width, c.height); }
  o.globalAlpha = 1; const ao = o.createLinearGradient(0, c.height * .35, 0, c.height * .78); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(20,10,0,.3)'); o.fillStyle = ao; o.fillRect(0, 0, c.width, c.height);
  o.restore();
  face(o, a, t, mood, blink);
  g.drawImage(c, x - SPR / 2 * s, y - hop - (SPR / 2 + 20) * s, SPR * s, SPR * s);
}

// ------------------------------------------------------------------ oyun
export class Animals extends Game {
  static meta = {
    id: 'animals', title: 'Orman Macerası', tagline: 'Hayvanın sesini dinle, adını duy, ona bas! Miyav kimin sesi?', category: 'Keşif',
    color: '#5ed65a', music: 'calm', bpm: 76,
    tutorial: [
      { text: 'Sesi dinle: hangi hayvan?', say: 'Önce bir hayvanın sesini duyacaksın. Sonra adını söyleyeceğim.' },
      { text: 'O hayvanın yanına bas!', say: 'O hayvanı bul ve yanına bas!' },
    ],
  };
  setup() {
    this.goalCount = { toddler: 8, child: 10, adult: 12 }[this.profile]; this.stages = 3; this.found = 0;
    this.progressVisible = false;
    const n = { toddler: 5, child: 6, adult: 8 }[this.profile];
    const ids = ANIMALS.slice().sort(() => this.random() - .5).slice(0, n);
    this.critters = [];
    for (const a of ids) { const p = findSpawn({ random: this.random, r: 75, bounds: B, others: this.critters.map(c => ({ ...c, r: 75 })), minPrev: 0, feet: this.feet(), avoidZones: [this.pondZone()] }) || { x: 640, y: 450 }; this.critters.push({ ...a, x: p.x, y: p.y, tx: p.x, ty: p.y, dir: 1, mood: 0, moving: false, hide: 0, wait: this.random() * 2, talk: -9 }); }
    this.q = []; this.goal = null; this.calls = 0; this.callT = -9; this.wrongT = -9; this.revealed = false;
    this.pickGoal(null, 1.0);
  }
  pondZone() { return { x0: POND.x - POND.rx - 40, y0: POND.y - POND.ry - 40, x1: W, y1: H }; }
  get free() { return this.profile === 'toddler'; }
  get soundOnly() { return this.profile !== 'toddler' && this.stage === 3; }
  get progress() { return this.found / this.goalCount; }
  endSub() { return `${this.found} dost bulundu`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  goalCritter() { return this.critters.find(c => c.id === this.goal); }
  pickGoal(prev, delay = 2.4) {
    const pool = this.critters.filter(c => c.id !== prev);
    const c = pool[Math.floor(this.random() * pool.length)] || this.critters[0];
    this.goal = c.id; this.goalSince = this.time + delay; this.calls = 0; this.revealed = false;
    this.later(delay, () => this.call(true));
  }
  // Hayvanın sesi + adı. first: yeni hedefin ilk duyurusu
  call(first = false) {
    if (this.status !== 'running') return;
    const a = byId(this.goal), c = this.goalCritter(); if (!a || !c) return;
    this.calls++; this.callT = this.time; this.nextCall = this.time + 7;
    const dur = audio.sfx.animal(a.id) || .8;
    if (this.free && c) c.mood = Math.max(c.mood, .5);       // minik: hedef ses çıkarırken kıpırdar
    let msg;
    if (this.soundOnly && !this.revealed) {
      if (this.calls >= 3) { this.revealed = true; msg = `İpucu: ${a.nom.toLocaleLowerCase('tr-TR')}! ${a.acc} bul.`; }
      else msg = first ? 'Dinle! Bu sesi kim çıkarıyor?' : 'Dinle! Kimin sesi bu?';
    } else if (first) msg = `${a.snd}! ${a.nom} nerede? ${a.acc} bul!`;
    else if (this.free && this.calls >= 3) msg = `Bak! ${a.nom} zıplıyor! ${a.acc} bul!`;
    else msg = `${a.snd}! ${a.nom} nerede?`;
    this.later(dur + .15, () => audio.say(msg, first));
  }
  touch(ev) {
    if (ev.kind !== 'down' || this.status !== 'running') return false;
    let c = null, bd = 1e9; const tol = ev.source === 'camera' ? (this.free ? 1.35 : 1.15) : 1;
    for (const k of this.critters) { if (k.hide > 0) continue; const d = Math.hypot(ev.x - k.x, ev.y - (k.y - 10)); if (d < 88 * tol && d < bd) { c = k; bd = d; } }
    if (!c) return false;
    const a = byId(c.id);
    if (c.id === this.goal && this.time >= this.goalSince) {
      c.mood = 1; audio.sfx.animal(c.id); audio.sfx.good();
      this.fx.burst(c.x, c.y - 40, { n: 22, colors: ['#ffe680', '#ffffff', a.c], speed: 340, life: .9, size: 10, gravity: 200, kind: 'star' });
      this.fx.ring(c.x, c.y, '#fff6b0', 20, 160, .6, 10);
      this.hits++; this.found++; this.score += this.free ? 10 : 20 + Math.min(20, this.combo * 3) + (this.soundOnly && !this.revealed ? 10 : 0); this.combo++;
      this.fx.pop(c.x, c.y - 100, 'BULDUN!', '#ffe680', 50);
      this.later(.55, () => audio.say(`Aferin! ${a.acc} buldun!`, true));
      this.goal = null;
      if (this.found >= this.goalCount) { this.later(.1, () => this.finish(true, 'TÜM DOSTLAR BULUNDU!')); return true; }
      const st = Math.min(3, 1 + Math.floor(this.found / (this.goalCount / 3)));
      if (st !== this.stage) { this.stage = st; this.later(1.9, () => { this.showBanner(`ETAP ${st}`, st === 3 && !this.free ? 'Şimdi yalnız sesi dinle!' : 'Dostlar hızlandı'); }); }
      c.hide = 1.4; this.pickGoal(c.id, 2.6);
    } else if (this.time - c.talk > 2.2) {
      // yanlış hayvan: kendi sesini çıkarır ve adını söyler (öğretici, ceza yok)
      c.talk = this.time; c.mood = .35; audio.sfx.animal(c.id);
      if (!this.free) { this.combo = 0; this.misses++; }
      const g = byId(this.goal);
      if (g && this.time - this.wrongT > 1.2) { this.wrongT = this.time; this.later(.75, () => audio.say(this.soundOnly && !this.revealed ? `Bu ${a.nom.toLocaleLowerCase('tr-TR')}! Sesi tekrar dinle.` : `Bu ${a.nom.toLocaleLowerCase('tr-TR')}! ${a.snd}! ${g.acc} bul.`, true)); if (this.soundOnly && !this.revealed) this.later(2.4, () => this.call(false)); }
    }
    return true;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    if (this.goal && this.time >= this.goalSince && this.nextCall && this.time >= this.nextCall) this.call(false);
    const sp = { toddler: 26, child: 52, adult: 82 }[this.profile] * (1 + (this.stage - 1) * .3);
    const g = this.goalCritter(), waited = this.goal ? this.time - this.goalSince : 0;
    for (const c of this.critters) {
      c.mood = Math.max(0, c.mood - dt * .9);
      if (c.hide > 0) { c.hide -= dt; if (c.hide <= .7 && !c.moved) { const p = findSpawn({ random: this.random, r: 75, bounds: B, others: this.critters.filter(k => k !== c).map(k => ({ x: k.x, y: k.y, r: 75 })), feet: this.feet(), prev: { x: c.x, y: c.y }, minPrev: 260, avoidZones: [this.pondZone()] }); if (p) { c.x = c.tx = p.x; c.y = c.ty = p.y; } c.moved = true; } if (c.hide <= 0) c.moved = false; continue; }
      // minik: hedef bir süre sonra durup zıplar (bekleyen dost)
      if (this.free && c === g && waited > 3) { c.moving = false; if (waited > 6 && c.mood <= 0) c.mood = 1; continue; }
      c.wait -= dt;
      if (c.wait <= 0 && !c.moving) { const p = findSpawn({ random: this.random, r: 60, bounds: B, others: this.critters.filter(k => k !== c).map(k => ({ x: k.tx, y: k.ty, r: 75 })), minPrev: 120, prev: { x: c.x, y: c.y }, feet: [], avoidZones: [this.pondZone()] }); if (p) { c.tx = p.x; c.ty = p.y; c.moving = true; } }
      if (c.moving && c.mood <= 0) { const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy); if (d < 4) { c.moving = false; c.wait = 1 + this.random() * 2.5; } else { c.x += dx / d * sp * dt; c.y += dy / d * sp * dt; c.dir = dx < 0 ? -1 : 1; } }
    }
    for (let i = 0; i < this.critters.length; i++) for (let j = i + 1; j < this.critters.length; j++) { const a = this.critters[i], b = this.critters[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d < 135) { const k = (135 - d) / 2; a.x -= dx / d * k; a.y -= dy / d * k; b.x += dx / d * k; b.y += dy / d * k; } }
    for (const c of this.critters) { c.x = clamp(c.x, B.x0, B.x1); c.y = clamp(c.y, B.y0, B.y1); if (c.x > POND.x - POND.rx - 50 && c.y > POND.y - POND.ry - 50) { c.x = Math.min(c.x, POND.x - POND.rx - 50); } }
  }
  idle(dt) { this.update(dt * .5); }

  // ---------------------------------------------------------------- çizim
  static bg() {
    return layer('animals-bg2', g => {
      g.drawImage(bake('grass', W, H, { uA: [.15, .36, .1], uB: [.44, .68, .24], uSoil: [.22, .17, .1], uStripe: 0, uStripeW: 160, uDry: .35, uDensity: 1 }, null, 7), 0, 0, W, H);
      // gölet: durgun su bir kez pişirilir (çakıl taban + derinlik)
      // taban kopyası derinliğe göre camgöbeğine boyanır (önbellekteki dokuya dokunulmaz)
      const bed = document.createElement('canvas'); bed.width = W; bed.height = H; const bg = bed.getContext('2d');
      bg.drawImage(bake('pebbles', W, H, { uSand: [.55, .5, .38], uStretch: 1, uSize: 22, uAlgae: .8, uFill: .8 }, null, 4), 0, 0, W, H);
      bg.save(); bg.translate(POND.x, POND.y); bg.scale(1, POND.ry / POND.rx); const tn = bg.createRadialGradient(0, 0, 0, 0, 0, POND.rx); tn.addColorStop(0, 'rgba(12,72,86,.72)'); tn.addColorStop(.8, 'rgba(14,80,90,.4)'); tn.addColorStop(1, 'rgba(14,80,90,.12)'); bg.fillStyle = tn; bg.fillRect(-POND.rx, -POND.rx, POND.rx * 2, POND.rx * 2); bg.restore();
      const wt = new Water({ deep: [.05, .3, .36], shallow: [.28, .56, .52], skyA: [.58, .76, .86], skyB: [.9, .96, 1], murk: .2, caus: .5, wind: .32, refract: 18 });
      const dep = depthMap((x, y) => 1 - Math.hypot((x - POND.x) / POND.rx, (y - POND.y) / POND.ry));
      const wc = wt.render(bed, dep, 4); wt.dispose();
      g.save(); g.beginPath(); g.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, TAU); g.clip();
      if (wc) g.drawImage(wc, 0, 0, W, H); else { g.fillStyle = '#2f6a7a'; g.fillRect(0, 0, W, H); }
      const ed = g.createRadialGradient(POND.x, POND.y, POND.ry * .6, POND.x, POND.y, POND.rx * 1.02); ed.addColorStop(0, 'rgba(0,0,0,0)'); ed.addColorStop(1, 'rgba(30,25,10,.45)'); g.fillStyle = ed; g.fillRect(0, 0, W, H);
      g.restore();
      // kıyı taşları ve nilüferler
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + .2, x = POND.x + Math.cos(a) * (POND.rx + 6), y = POND.y + Math.sin(a) * (POND.ry + 5); const r = bake('rock', 90, 90, { uA: [.36, .34, .3], uB: [.6, .57, .52], uMoss: .7, uWet: .6, uHot: 0, uFlat: .8, uRough: 1 }, null, 20 + i % 6); g.drawImage(r, x - 22, y - 20, 44 + (i % 3) * 8, 40 + (i % 2) * 6); }
      for (const [x, y, s] of [[1020, 600, 1], [1130, 640, .8], [1110, 575, .7]]) { softShadow(g, x, y, 26 * s, 20 * s, .25, 5, 6); g.save(); g.translate(x, y); g.rotate(x * .01); const d = g.createRadialGradient(-6, -6, 2, 0, 0, 26 * s); d.addColorStop(0, '#6cbf4a'); d.addColorStop(1, '#2f7a2a'); g.fillStyle = d; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 26 * s, .35, TAU - .05); g.closePath(); g.fill(); g.strokeStyle = 'rgba(20,60,20,.5)'; g.lineWidth = 1; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(.4 + k * .85) * 24 * s, Math.sin(.4 + k * .85) * 24 * s); g.stroke(); } g.restore(); }
      // çiçek kümeleri (papatya, düğün çiçeği, menekşe) — gölgeli, küçük
      const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
      for (let i = 0; i < 70; i++) {
        const cx = rnd() * W, cy = 170 + rnd() * (H - 190); if (Math.hypot((cx - POND.x) / (POND.rx + 40), (cy - POND.y) / (POND.ry + 40)) < 1) continue;
        const kind = i % 3, n = 3 + Math.floor(rnd() * 5);
        for (let k = 0; k < n; k++) {
          const x = cx + (rnd() - .5) * 46, y = cy + (rnd() - .5) * 30, r = 4.5 + rnd() * 2.5;
          softShadow(g, x, y, r * 1.6, r * 1.2, .22, 3, 3);
          const pc = kind === 0 ? '#ffffff' : kind === 1 ? '#ffd84a' : '#b48aff';
          for (let p = 0; p < (kind === 0 ? 9 : 5); p++) { const a = p / (kind === 0 ? 9 : 5) * TAU + i; g.save(); g.translate(x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .7); g.rotate(a); const d = g.createLinearGradient(-r * .5, 0, r * .5, 0); d.addColorStop(0, shade(pc, -.15)); d.addColorStop(1, pc); ellipse(g, 0, 0, r * .62, r * .32, d); g.restore(); }
          circle(g, x, y, r * .38, kind === 0 ? '#f2c230' : kind === 1 ? '#e8a81a' : '#ffe680');
        }
      }
      // kenarlarda ağaç taçları (yukarıdan görünüm) ve benekli gölgeleri
      const can = bake('grass', 640, 360, { uA: [.05, .18, .05], uB: [.2, .42, .12], uSoil: [.03, .08, .03], uStripe: 0, uStripeW: 160, uDry: 0, uDensity: .55 }, null, 13);
      const blob = (x, y, r) => { g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 30; g.shadowOffsetX = 18; g.shadowOffsetY = 22; g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; g.arc(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .5, r * (.45 + .1 * ((k * 7) % 3)), 0, TAU); } g.fillStyle = '#1d4a18'; g.fill(); g.restore(); g.save(); g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; g.moveTo(x + Math.cos(a) * r * .55 + r * .5, y + Math.sin(a) * r * .5); g.arc(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .5, r * (.45 + .1 * ((k * 7) % 3)), 0, TAU); } g.clip(); g.drawImage(can, x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4); const d = g.createRadialGradient(x - r * .4, y - r * .4, r * .1, x, y, r * 1.2); d.addColorStop(0, 'rgba(255,255,200,.18)'); d.addColorStop(1, 'rgba(0,20,0,.5)'); g.fillStyle = d; g.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6); g.restore(); };
      for (const [x, y, r] of [[-20, 40, 120], [150, -30, 110], [1290, 60, 130], [1130, -40, 100], [-40, 420, 100], [1320, 380, 90]]) blob(x, y, r);
      g.globalAlpha = .35; g.drawImage(bake('leafshade', W, H, {}, null, 3), 0, 0, W, H); g.globalAlpha = 1;
      vignette(g, .28, 360);
    });
  }
  draw(g, t) {
    g.drawImage(Animals.bg(), 0, 0, W, H);
    // gölette yumuşak parıltılar
    g.save(); g.beginPath(); g.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, TAU); g.clip(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) { const a = t * .3 + i * 1.7, x = POND.x + Math.cos(a) * POND.rx * .6, y = POND.y + Math.sin(a * 1.3) * POND.ry * .5; glow(g, x, y, 10 + 6 * Math.sin(t * 2 + i), '#fff8e0', .25); }
    g.restore();
    // ateşböcekleri yerine uçuşan kelebekler (gündüz çayırı)
    for (let i = 0; i < 5; i++) { const x = (i * 263 + t * 40 * (i % 2 ? 1 : -1) + 4000) % (W + 100) - 50, y = 260 + (i * 97) % 380 + Math.sin(t * 1.4 + i) * 30, f = Math.abs(Math.sin(t * 14 + i)); g.save(); g.translate(x, y); for (const s of [-1, 1]) { const d = g.createRadialGradient(s * 5, -3, 1, s * 6, 0, 9); d.addColorStop(0, ['#ffe05a', '#ff9ad0', '#9ad8ff'][i % 3]); d.addColorStop(1, shade(['#ffe05a', '#ff9ad0', '#9ad8ff'][i % 3], -.35)); g.fillStyle = d; g.beginPath(); g.ellipse(s * 6 * f, -2, 7 * f + 1, 6, s * .4, 0, TAU); g.fill(); } g.fillStyle = '#2a1a10'; g.fillRect(-1, -5, 2, 10); g.restore(); }
    const goal = this.goalCritter(), waited = this.goal ? this.time - this.goalSince : 0, hint = this.status === 'running' && goal && goal.hide <= 0 && (this.free ? waited > 3 : (!this.soundOnly || this.revealed) && waited > 12);
    if (hint) { const p = .5 + .5 * Math.sin(t * 5); glow(g, goal.x, goal.y + 10, 120, '#fff3a0', .35 + .25 * p); g.save(); g.strokeStyle = `rgba(255,240,150,${.5 + .4 * p})`; g.lineWidth = 6; g.setLineDash([16, 12]); g.lineDashOffset = -t * 40; g.beginPath(); g.ellipse(goal.x, goal.y + 34, 82, 30, 0, 0, TAU); g.stroke(); g.restore(); }
    const list = [...this.critters].sort((a, b) => a.y - b.y);
    for (const c of list) {
      if (c.hide > 0) { if (c.hide > 1.0) { const k = (1.4 - c.hide) / .4; g.save(); g.globalAlpha = 1 - k; drawAnimal(g, c, c.x, c.y - k * 30, 1.15, t, 0); g.restore(); } else if (c.hide < .5) { const k = 1 - c.hide / .5; g.save(); g.globalAlpha = k; drawAnimal(g, c, c.x, c.y, 1.15 * easeOutBack(k), t, 0); g.restore(); } continue; }
      drawAnimal(g, c, c.x, c.y, 1.15, t, c.mood);
      // ses çıkaran hayvanın üstünde ses dalgaları (minik ve ipucu)
      if (c === goal && (this.free || hint) && this.time - this.callT < 1.4) this.waves(g, c.x + 30, c.y - 90, t, this.time - this.callT);
    }
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  waves(g, x, y, t, age) { g.save(); g.strokeStyle = '#fff6c0'; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const k = ((age * 1.6 + i / 3) % 1); g.globalAlpha = (1 - k) * .9; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 14 + k * 38, -.9, .9); g.stroke(); } g.restore(); }
  speaker(g, x, y, t, on) {
    g.save(); g.fillStyle = '#3a4a2a'; g.beginPath(); g.moveTo(x - 16, y - 8); g.lineTo(x - 6, y - 8); g.lineTo(x + 6, y - 18); g.lineTo(x + 6, y + 18); g.lineTo(x - 6, y + 8); g.lineTo(x - 16, y + 8); g.closePath(); g.fill();
    g.strokeStyle = '#3a4a2a'; g.lineWidth = 4; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = on ? .35 + .65 * Math.abs(Math.sin(t * 8 - i)) : .3; g.globalAlpha = a; g.beginPath(); g.arc(x + 8, y, 10 + i * 9, -.8, .8); g.stroke(); }
    g.restore();
  }
  // Soru kartı: hedef hayvanın resmi + adı + hoparlör. Etap 3'te yalnız ses (ipucuna kadar resim gizli).
  drawCard(g, t) {
    const a = byId(this.goal), x0 = 380, y0 = 12, w = 520, h = 150;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
    rrect(g, x0, y0, w, h, 34, lg(g, 0, y0, 0, y0 + h, ['#fffaf0', '#f3e9d2']), null); g.restore();
    rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 30, null, '#5ec84a', 5);
    const on = this.time - this.callT < 1.3;
    if (!a) { text(g, 'AFERİN!', x0 + w / 2, y0 + h / 2, 56, '#2e6a1e', { stroke: null, shadowBlur: 0 }); }
    else {
      const hide = this.soundOnly && !this.revealed;
      // portre
      g.save(); g.beginPath(); g.arc(x0 + 90, y0 + h / 2, 62, 0, TAU); g.fillStyle = rg(g, x0 + 80, y0 + 60, 5, x0 + 90, y0 + h / 2, 62, ['#e8f8d8', '#bfe3a0']); g.fill(); g.clip();
      if (hide) text(g, '?', x0 + 90, y0 + h / 2 + 4, 96, '#4a7a2a', { stroke: null, shadowBlur: 0 });
      else drawAnimal(g, { id: a.id, moving: false }, x0 + 92, y0 + h / 2 + 18, .82, t, on ? (this.time - this.callT) % 1 : 0);
      g.restore(); circle(g, x0 + 90, y0 + h / 2, 62, null, '#5ec84a', 5);
      if (hide) { text(g, 'KİM?', x0 + 300, y0 + 62, 60, '#2a3a1a', { stroke: null, shadowBlur: 0 }); text(g, 'Sesi dinle', x0 + 300, y0 + 112, 30, '#4a6a3a', { stroke: null, shadowBlur: 0, weight: 700 }); }
      else { text(g, a.name, x0 + 300, y0 + 60, a.name.length > 6 ? 54 : 64, '#2a3a1a', { stroke: null, shadowBlur: 0 }); text(g, 'nerede?', x0 + 300, y0 + 112, 32, '#4a6a3a', { stroke: null, shadowBlur: 0, weight: 700 }); }
      this.speaker(g, x0 + w - 58, y0 + h / 2, t, on);
    }
    // bulunan dost sayısı: pati izleri
    const n = this.goalCount, sp = Math.min(34, 480 / n);
    for (let i = 0; i < n; i++) { const x = 640 + (i - (n - 1) / 2) * sp, y = y0 + h + 22, f = i < this.found; circle(g, x, y, 11, f ? '#ffd24a' : 'rgba(255,255,255,.35)', f ? '#a8780a' : 'rgba(0,0,0,.25)', 2); if (f) for (let k = 0; k < 3; k++) circle(g, x - 6 + k * 6, y - 11, 3, '#ffd24a'); }
  }
  drawIcon(g, x, y, s, t) { drawAnimal(g, { id: 'cat', moving: false }, x - 55, y + 10, 1.25, t); drawAnimal(g, { id: 'dog', moving: false, dir: -1 }, x + 65, y + 10, 1.25, t); }
}
register(Animals);
