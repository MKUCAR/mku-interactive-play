// Renk Dedektifi — istenen renk/şekli bul; her doğru cevapta yerler değişir.
// Erişilebilirlik: renk + şekil + yazı + sesli ipucu; yanlışta cesaretlendirici öğretici geri bildirim.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, easeOutBack } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, noiseTexture, vignette, shade, shape, rrect, SHAPE_NAMES, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

export const COLORS = [
  { name: 'KIRMIZI', hex: '#ff4f5e' }, { name: 'MAVİ', hex: '#2f8bff' }, { name: 'YEŞİL', hex: '#3fcf5a' },
  { name: 'SARI', hex: '#ffd23a' }, { name: 'MOR', hex: '#9a5cff' }, { name: 'TURUNCU', hex: '#ff8a2e' },
];
const AC = { 'KIRMIZI': 'kırmızı', 'MAVİ': 'mavi', 'YEŞİL': 'yeşil', 'SARI': 'sarı', 'MOR': 'mor', 'TURUNCU': 'turuncu' };
const AS = ['daireyi', 'üçgeni', 'kareyi', 'yıldızı', 'elması', 'kalbi'];

export class Tiles extends Game {
  static meta = {
    id: 'tiles', title: 'Renk Dedektifi', tagline: 'Dedektif Baykuş ne arıyor? Doğru renk ve şekle bas!', category: 'Dikkat',
    color: '#ff8a2e', music: 'happy', bpm: 92,
    tutorial: [
      { text: 'Baykuş bir renk ve şekil söyler.', say: 'Dedektif Baykuş sana bir renk ve şekil söyleyecek.' },
      { text: 'Doğru karta bas: kartlar yer değiştirir!', say: 'Doğru karta bas. Sonra kartlar yer değiştirir, dikkat et!' },
    ],
  };
  setup() { this.feedbackY = 212;
    this.goalCount = 12; this.stages = 3; this.cards = []; this.wrong = null; this.solved = 0; this.layoutAt = 0;
    this.duration = { toddler: 0, child: 150, adult: 100 }[this.profile];
    this.newRound(null);
  }
  get progress() { return this.solved / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.solved} ipucu çözüldü`; }
  layout(n) {
    const cols = n <= 4 ? n : n <= 6 ? 3 : 4, rows = Math.ceil(n / cols), cw = 1080 / cols, ch = 470 / rows;
    const out = []; for (let i = 0; i < n; i++) { const c = i % cols, r = Math.floor(i / cols); out.push({ x: 100 + cw * (c + .5), y: 225 + ch * (r + .5), w: Math.min(cw - 34, 250), h: Math.min(ch - 30, 200) }); }
    return out;
  }
  newRound(prevGoalPos) {
    const n = { toddler: 4, child: 6, adult: 8 }[this.profile], R = this.random;
    const slots = this.layout(n);
    const lvl = this.stage;
    let cards = [];
    if (lvl === 1) { // sadece renk: hepsi farklı renk
      const cs = [0, 1, 2, 3, 4, 5].sort(() => R() - .5);
      for (let i = 0; i < n; i++) cards.push({ c: cs[i % 6], s: Math.floor(R() * 3) });
    } else { // renk + şekil: çeldiriciler aynı rengi veya aynı şekli paylaşır
      const gc = Math.floor(R() * 6), gs = Math.floor(R() * (lvl === 3 ? 6 : 3));
      cards.push({ c: gc, s: gs });
      while (cards.length < n) { const k = { c: R() < .45 ? gc : Math.floor(R() * 6), s: R() < .45 ? gs : Math.floor(R() * (lvl === 3 ? 6 : 3)) }; if (!cards.some(q => q.c === k.c && q.s === k.s)) cards.push(k); }
    }
    cards = cards.sort(() => R() - .5);
    // hedef: önceki doğru kartın yerinde OLMASIN
    let gi, guard = 0; do { gi = Math.floor(R() * n); guard++; } while (prevGoalPos !== null && guard < 20 && Math.hypot(slots[gi].x - prevGoalPos.x, slots[gi].y - prevGoalPos.y) < 10);
    if (lvl >= 2) { const goalCard = cards.find((q, i) => i === gi); this.goalKey = { c: goalCard.c, s: goalCard.s }; }
    else this.goalKey = { c: cards[gi].c, s: null };
    this.cards = cards.map((q, i) => ({ ...q, ...slots[i], i, flip: 0, shake: 0, born: this.time + i * .06 }));
    this.goalIdx = gi;
    this.prompt = lvl >= 2 ? `${COLORS[this.goalKey.c].name} ${SHAPE_NAMES[this.goalKey.s]}` : COLORS[this.goalKey.c].name;
    this.promptSay = lvl >= 2 ? `${AC[COLORS[this.goalKey.c].name]} ${AS[this.goalKey.s]} bul` : `${AC[COLORS[this.goalKey.c].name]} rengi bul`;
    if (this.status === 'running') audio.say(this.promptSay, true);
    this.layoutAt = this.time;
  }
  matches(card) { return card.c === this.goalKey.c && (this.goalKey.s === null || card.s === this.goalKey.s); }
  touch(ev) {
    if (ev.kind !== 'down' || this.status !== 'running' || this.time - this.layoutAt < .5) return false;
    const card = this.cards.find(q => Math.abs(ev.x - q.x) < q.w / 2 + 8 && Math.abs(ev.y - q.y) < q.h / 2 + 8);
    if (!card) return false;
    if (this.matches(card)) {
      this.solved++; this.hits++; this.combo++; this.score += 20 + Math.min(10, this.combo * 2);
      card.flip = 1; audio.sfx.good(); this.fx.confetti(card.x, card.y, [COLORS[card.c].hex, '#ffffff', '#ffe680'], 36); this.fx.pop(card.x, card.y - card.h / 2, 'BULDUN!', '#ffe680', 42);
      const prev = { x: card.x, y: card.y };
      if (this.solved >= this.goalCount && this.profile !== 'toddler') { this.finish(true, 'VAKA ÇÖZÜLDÜ!'); return true; }
      const st = Math.min(3, 1 + Math.floor(this.solved / 4)); if (st !== this.stage && this.profile !== 'toddler') { this.stage = st; this.showBanner(`ETAP ${st}`, st === 2 ? 'Renk + şekil' : 'Yeni şekiller!'); }
      setTimeout(() => { if (this.status === 'running') this.newRound(prev); }, 700);
      this.layoutAt = this.time + 1;
    } else {
      this.combo = 0; card.shake = 1; this.misses++; audio.sfx.soft();
      const msg = this.stage >= 2 ? `Bu ${AC[COLORS[card.c].name]} ${['daire', 'üçgen', 'kare', 'yıldız', 'elmas', 'kalp'][card.s]}. ${this.promptSay}.` : `Bu ${AC[COLORS[card.c].name]}. ${this.promptSay}.`;
      this.flash('NEREDEYSE! BİR DAHA BAK', '#cfe'); audio.say(msg, true);
    }
    return true;
  }
  update(dt) { for (const c of this.cards) { c.shake = Math.max(0, c.shake - dt * 2.5); c.flip = Math.max(0, c.flip - dt * 1.2); } if (this.duration && this.time >= this.duration) this.finish(this.solved >= 8, 'SÜRE DOLDU'); }
  static bg() {
    return layer('tiles-bg2', g => {
      let sd = 17; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      // ahşap parke: farklı tonlarda tahtalar, damar çizgileri, aralarda ince derz
      g.fillStyle = '#3a2414'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 64) { let x = -r() * 200; while (x < W) { const len = 180 + r() * 260, tone = r(); const base = [`#${['8a5a32', '9a6a3a', '7a4a28', 'a8784a', '8e6036'][Math.floor(tone * 5)]}`][0];
        g.fillStyle = lg(g, 0, y, 0, y + 62, [shade(base, .12), base, shade(base, -.15)]); g.fillRect(x + 1, y + 1, len - 2, 62);
        g.save(); g.beginPath(); g.rect(x + 1, y + 1, len - 2, 62); g.clip(); g.strokeStyle = 'rgba(50,25,10,.22)'; g.lineWidth = 1.2;
        for (let k = 0; k < 7; k++) { const yy = y + 6 + k * 8 + r() * 4; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + len * .3, yy + (r() - .5) * 8, x + len * .6, yy + (r() - .5) * 8, x + len, yy + (r() - .5) * 4); g.stroke(); }
        if (r() < .4) { const kx = x + r() * len, ky = y + 14 + r() * 34; g.strokeStyle = 'rgba(50,25,10,.35)'; for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(kx, ky, 4 * k, 2 * k, 0, 0, TAU); g.stroke(); } }
        g.restore(); x += len; } }
      // halı: koyu lacivert zemin, kırmızı bordür, motifli kenar, saçaklar
      const X0 = 60, Y0 = 186, X1 = W - 60, Y1 = H - 14;
      g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = '#7a1a22'; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0); g.restore();
      g.fillStyle = '#1e2448'; g.fillRect(X0 + 34, Y0 + 34, X1 - X0 - 68, Y1 - Y0 - 68);
      g.strokeStyle = '#e8c070'; g.lineWidth = 3; g.strokeRect(X0 + 12, Y0 + 12, X1 - X0 - 24, Y1 - Y0 - 24); g.strokeRect(X0 + 34, Y0 + 34, X1 - X0 - 68, Y1 - Y0 - 68);
      g.fillStyle = '#e8c070'; for (let x = X0 + 30; x < X1 - 20; x += 26) for (const yy of [Y0 + 23, Y1 - 23]) { g.beginPath(); g.moveTo(x, yy - 7); g.lineTo(x + 7, yy); g.lineTo(x, yy + 7); g.lineTo(x - 7, yy); g.fill(); }
      for (let y = Y0 + 30; y < Y1 - 20; y += 26) for (const xx of [X0 + 23, X1 - 23]) { g.beginPath(); g.moveTo(xx, y - 7); g.lineTo(xx + 7, y); g.lineTo(xx, y + 7); g.lineTo(xx - 7, y); g.fill(); }
      // iç motif: köşe süsleri ve orta madalyon
      g.strokeStyle = 'rgba(232,192,112,.25)'; g.lineWidth = 2; for (let k = 1; k < 6; k++) { g.beginPath(); g.ellipse(W / 2, (Y0 + Y1) / 2, 80 * k, 44 * k, 0, 0, TAU); g.stroke(); }
      for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,230,200'},${r() * .07})`; g.fillRect(X0 + r() * (X1 - X0), Y0 + r() * (Y1 - Y0), 2, 2); }
      g.strokeStyle = '#d8c8a8'; g.lineWidth = 2; for (let x = X0 + 4; x < X1; x += 7) { g.beginPath(); g.moveTo(x, Y1); g.lineTo(x + (r() - .5) * 3, Y1 + 12); g.stroke(); }
      // masa lambası ışığı
      const L = g.createRadialGradient(240, 60, 20, 240, 60, 900); L.addColorStop(0, 'rgba(255,200,120,.28)'); L.addColorStop(.5, 'rgba(255,180,100,.08)'); L.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = L; g.fillRect(0, 0, W, H);
      vignette(g, .55, 320);
    });
  }
  drawOwl(g, x, y, t) {
    const blink = (t % 4) < .12, vol = (cx, cy, rx, ry, c) => { const d = g.createRadialGradient(cx - rx * .35, cy - ry * .4, 2, cx, cy, Math.max(rx, ry) * 1.1); d.addColorStop(0, shade(c, .3)); d.addColorStop(.6, c); d.addColorStop(1, shade(c, -.45)); g.fillStyle = d; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill(); };
    ellipse(g, x + 6, y + 70, 50, 10, 'rgba(0,0,0,.35)');
    for (const s of [-1, 1]) vol(x + s * 44, y + 18, 18, 40, '#6a4224');
    vol(x, y + 8, 52, 62, '#8a5a32');
    vol(x, y + 24, 34, 40, '#e2c09a');
    g.strokeStyle = 'rgba(120,80,40,.45)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) { g.beginPath(); g.arc(x + j * 11 + (i % 2) * 5, y + 8 + i * 12, 5, .3, Math.PI - .3); g.stroke(); }
    for (const s of [-1, 1]) { vol(x + s * 20, y - 14, 21, 21, '#f6ead6'); circle(g, x + s * 20, y - 14, 15, rg(g, x + s * 20 - 4, y - 18, 1, x + s * 20, y - 14, 15, ['#ffe48a', '#e8a020', '#a86010']));
      if (!blink) { circle(g, x + s * 20 + Math.sin(t * .7) * 3, y - 14, 8, '#140a04'); circle(g, x + s * 17, y - 18, 3.5, '#fff'); } else { g.strokeStyle = '#2a1a0c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + s * 20 - 12, y - 14); g.lineTo(x + s * 20 + 12, y - 14); g.stroke(); } }
    g.fillStyle = lg(g, x, y - 4, x, y + 12, ['#ffc04a', '#c87a10']); g.beginPath(); g.moveTo(x - 8, y - 2); g.lineTo(x + 8, y - 2); g.lineTo(x, y + 12); g.fill();
    // dedektif şapkası
    vol(x, y - 40, 56, 13, '#5a3c20'); g.fillStyle = lg(g, x - 32, 0, x + 32, 0, ['#5a3c20', '#9a7044', '#5a3c20']); g.beginPath(); g.moveTo(x - 30, y - 42); g.quadraticCurveTo(x - 32, y - 74, x, y - 76); g.quadraticCurveTo(x + 32, y - 74, x + 30, y - 42); g.fill(); g.fillStyle = '#2a1a0c'; g.fillRect(x - 30, y - 50, 60, 9);
    // büyüteç: cam yansıması
    g.save(); g.translate(x + 60, y + 20); g.rotate(-.6 + Math.sin(t * 2) * .15); g.strokeStyle = lg(g, -4, 0, 4, 0, ['#3a2410', '#8a5a2a', '#3a2410']); g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 22); g.lineTo(0, 54); g.stroke();
    circle(g, 0, 0, 22, rg(g, -8, -8, 2, 0, 0, 22, ['rgba(255,255,255,.75)', 'rgba(190,230,255,.35)', 'rgba(120,170,220,.5)']), '#d8d8e0', 6); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 14, 3.6, 4.6); g.stroke(); g.restore();
  }
  drawCard(g, q, t) {
    const age = clamp((this.time - q.born) / .4, 0, 1); if (age <= 0) return;
    const s = easeOutBack(age), sh = Math.sin(q.shake * 30) * q.shake * 14, col = COLORS[q.c].hex;
    g.save(); g.translate(q.x + sh, q.y); g.scale(s * (1 - q.flip * .1), s);
    if (q.flip > 0) glow(g, 0, 0, q.w * .9, '#ffe680', q.flip);
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 22; g.shadowOffsetY = 12; rrect(g, -q.w / 2, -q.h / 2, q.w, q.h, 24, '#f4ead8'); g.restore();
    rrect(g, -q.w / 2, -q.h / 2, q.w, q.h, 24, lg(g, 0, -q.h / 2, 0, q.h / 2, ['#fffdf6', '#f2e6d0', '#dccbae']));
    rrect(g, -q.w / 2 + 2, -q.h / 2 + 2, q.w - 4, q.h - 4, 22, null, 'rgba(255,255,255,.9)', 2);
    rrect(g, -q.w / 2 + 12, -q.h / 2 + 12, q.w - 24, q.h - 24, 16, rg(g, 0, -10, 10, 0, -10, q.w * .6, [col + '30', col + '10']), col + 'aa', 3);
    const r = Math.min(q.w, q.h) * .28;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 10; g.shadowOffsetY = 6; shape(g, q.s, 0, -10, r, lg(g, -r, -r, r, r, [shade(col, .4), col, shade(col, -.35)]), shade(col, -.5)); g.restore();
    g.save(); g.globalAlpha = .45; g.beginPath(); g.ellipse(-r * .25, -10 - r * .45, r * .55, r * .25, -.3, 0, TAU); g.fillStyle = lg(g, 0, -10 - r * .7, 0, -10 - r * .2, ['#ffffff', 'rgba(255,255,255,0)']); g.fill(); g.restore();
    text(g, COLORS[q.c].name, 0, q.h / 2 - 26, 22, shade(col, -.5), { stroke: null, shadowBlur: 0 });
    g.restore();
  }
  draw(g, t) {
    g.drawImage(Tiles.bg(), 0, 0);
    this.drawOwl(g, 110, 92, t);
    if (['running', 'paused', 'countdown'].includes(this.status) || this.status === 'tutorial') {
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 18; g.shadowOffsetY = 8; rrect(g, 190, 96, 900, 80, 40, lg(g, 0, 96, 0, 176, ['#fffdf6', '#efe2c8']), null); g.restore(); rrect(g, 190, 96, 900, 80, 40, null, COLORS[this.goalKey.c].hex, 6);
      shape(g, this.goalKey.s ?? 0, 260, 136, 26, COLORS[this.goalKey.c].hex, '#0004');
      text(g, `${this.prompt}  BUL!`, 680, 138, 44, '#2a1a3a', { stroke: null, shadowBlur: 0 });
    }
    for (const q of this.cards) this.drawCard(g, q, t);
  }
  drawIcon(g, x, y, s, t) { this.drawOwl(g, x, y, t); }
}
register(Tiles);
