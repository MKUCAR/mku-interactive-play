// Aile Düellosu — iki kişilik: Mavi (sol yarı) ve Turuncu (sağ yarı). Kendi alanındaki meyveleri topla.
// Kamera kişi kimliği (player 1/2) ile puan ayrı sayılır; kimlik belirsizse puan dondurulur (stage.js + uyarı).
// Mod: "Yarış" (en çok toplayan kazanır) veya "Takım" (iki kişi ortak sepeti doldurur). Minik profil: Takım.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn, easeOutBack } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, poly, layer, vignette, star, shadow, alpha, noiseTexture } from '../core/gfx.js';
import * as audio from '../core/audio.js';
import { bake, softShadow } from '../core/realism.js';

const SIDES = {
  1: { name: 'MAVİ', c: '#3fa8ff', dark: '#1a4a8a', b: { x0: 40, y0: 150, x1: 610, y1: H - 30 } },
  2: { name: 'TURUNCU', c: '#ff9a3c', dark: '#8a4a12', b: { x0: 670, y0: 150, x1: W - 40, y1: H - 30 } },
};
const FRUITS = ['apple', 'orange', 'grape', 'melon', 'cherry'];
export function drawFruit(g, kind, x, y, r, t) {
  shadow(g, x, y + r * .95, r * .8, r * .22, .3);
  g.save(); g.translate(x, y + Math.sin(t * 3 + x) * 3);
  if (kind === 'apple') { circle(g, -r * .3, 0, r * .72, '#e8333a'); circle(g, r * .3, 0, r * .72, '#e8333a'); circle(g, 0, r * .1, r * .78, '#ff4a4f'); g.strokeStyle = '#5a3010'; g.lineWidth = r * .12; g.beginPath(); g.moveTo(0, -r * .6); g.lineTo(r * .1, -r * .95); g.stroke(); ellipse(g, r * .32, -r * .8, r * .3, r * .14, '#4fcf3a', -.5); ellipse(g, -r * .3, -r * .25, r * .18, r * .28, '#ffffff66', .4); }
  if (kind === 'orange') { circle(g, 0, 0, r * .85, rg(g, -r * .3, -r * .3, 2, 0, 0, r, ['#ffd27a', '#ff9a1a', '#e07a0a'])); for (let i = 0; i < 9; i++) circle(g, Math.cos(i * 1.7) * r * .5, Math.sin(i * 2.3) * r * .5, r * .04, '#d0700a'); ellipse(g, 0, -r * .82, r * .22, r * .1, '#4fcf3a'); }
  if (kind === 'grape') { for (const [gx, gy] of [[-.3, -.3], [.3, -.3], [0, -.35], [-.45, .1], [0, .05], [.45, .1], [-.2, .45], [.2, .45], [0, .8]]) circle(g, gx * r, gy * r, r * .3, rg(g, gx * r - 4, gy * r - 4, 1, gx * r, gy * r, r * .3, ['#d8a0ff', '#8a3ad0', '#5a1a90'])); ellipse(g, r * .2, -r * .75, r * .3, r * .14, '#4fcf3a', .3); }
  if (kind === 'melon') { g.beginPath(); g.moveTo(-r, -r * .2); g.arc(0, -r * .2, r, 0, Math.PI); g.closePath(); g.fillStyle = '#2a9a3a'; g.fill(); g.beginPath(); g.moveTo(-r * .86, -r * .2); g.arc(0, -r * .2, r * .86, 0, Math.PI); g.closePath(); g.fillStyle = '#ff4a5f'; g.fill(); for (let i = 0; i < 6; i++) ellipse(g, -r * .5 + i * r * .2, r * .15 + (i % 2) * r * .15, r * .05, r * .09, '#1a1a1a'); }
  if (kind === 'cherry') { g.strokeStyle = '#3a8a1a'; g.lineWidth = r * .1; g.beginPath(); g.moveTo(-r * .35, r * .1); g.quadraticCurveTo(-r * .1, -r * .7, r * .15, -r * .9); g.moveTo(r * .35, r * .2); g.quadraticCurveTo(r * .3, -r * .5, r * .15, -r * .9); g.stroke(); circle(g, -r * .35, r * .3, r * .42, '#d01a3a'); circle(g, r * .38, r * .4, r * .42, '#e8243f'); circle(g, -r * .48, r * .15, r * .1, '#ffffff88'); }
  if (kind === 'star') { glow(g, 0, 0, r * 1.6, '#ffe14d', .6); star(g, 0, 0, r, '#ffd21a'); star(g, 0, 0, r * .6, '#fff6a8'); }
  g.restore();
}

export class Family extends Game {
  static meta = {
    id: 'family', title: 'Aile Düellosu', tagline: 'İki kişilik meyve şenliği! Mavi solda, turuncu sağda.', category: 'Aile',
    color: '#ffb02e', music: 'happy', bpm: 118, camera: true, players: 2,
    tutorial: [
      { text: 'Mavi oyuncu sol tarafta, turuncu oyuncu sağ tarafta durur.', say: 'Mavi oyuncu sol tarafta, turuncu oyuncu sağ tarafta durur.' },
      { text: 'Kendi alanındaki meyvelere bas! Yıldız üç puan.', say: 'Kendi alanındaki meyvelere bas! Yıldız üç puan.' },
      { text: 'Yer değiştirmeyin; karışırsa oyun puanı bir an dondurur.', say: 'Yer değiştirmeyin. Karışırsa oyun puanı bir an dondurur.' },
    ],
  };
  setup() {
    this.coop = this.modeOpt ? this.modeOpt === 'coop' : this.profile === 'toddler';
    this.duration = { toddler: 75, child: 60, adult: 60 }[this.profile];
    this.coopGoal = { toddler: 30, child: 50, adult: 70 }[this.profile];
    this.per = { toddler: 3, child: 3, adult: 4 }[this.profile];
    this.stages = 3; this.pts = { 1: 0, 2: 0 }; this.items = []; this.spawnLog = []; this.frozenT = 0; this.lead = 0;
    for (const s of [1, 2]) for (let i = 0; i < this.per; i++) this.spawn(s, null, true);
  }
  spawn(side, prev, initial) {
    const S = SIDES[side], r = this.profile === 'toddler' ? 62 : this.profile === 'adult' ? 46 : 54;
    const feet = this.feet().filter(f => f.player === side || (side === 1 ? f.x < 640 : f.x >= 640));
    const p = findSpawn({ random: this.random, r, bounds: S.b, others: this.items.filter(o => o.side === side && !o.gone).map(o => ({ x: o.x, y: o.y, r: o.r })), feet, prev, minPrev: 220, minFoot: 170, maxFoot: 420 }) || { x: (S.b.x0 + S.b.x1) / 2, y: (S.b.y0 + S.b.y1) / 2 };
    const golden = this.stage >= 2 && this.random() < .16;
    const it = { side, x: p.x, y: p.y, r, kind: golden ? 'star' : FRUITS[Math.floor(this.random() * FRUITS.length)], born: initial ? -1 : this.time, gone: false, value: golden ? 3 : 1 };
    if (this.stage === 3 && this.profile === 'adult' && !golden) { it.vx = (this.random() - .5) * 120; it.vy = (this.random() - .5) * 80; }
    this.items.push(it); this.spawnLog.push({ side, x: p.x, y: p.y, prev });
    return it;
  }
  get timeLeft() { return this.profile === 'toddler' && this.coop ? null : Math.max(0, this.duration - this.time); }
  get progress() { return this.coop ? (this.pts[1] + this.pts[2]) / this.coopGoal : clamp(this.time / this.duration, 0, 1); }
  endSub() { return `Mavi ${this.pts[1]}  ·  Turuncu ${this.pts[2]}`; }
  starCount() { if (this.coop) return super.starCount(); const tot = this.pts[1] + this.pts[2]; return tot >= 40 ? 3 : tot >= 24 ? 2 : tot >= 8 ? 1 : 0; }
  action(name, down) { if (down && name === 'mode' && this.status === 'ready') { this.modeOpt = this.coop ? 'race' : 'coop'; this.reset(this.profile); } }
  touch(ev) {
    if (ev.kind !== 'down' || this.status !== 'running') return false;
    const pl = ev.player === 2 ? 2 : 1;
    let best = null, bd = 1e9;
    for (const it of this.items) { if (it.gone) continue; const d = Math.hypot(ev.x - it.x, ev.y - it.y); if (d < it.r + 34 && d < bd) { best = it; bd = d; } }
    if (!best) return false;
    if (best.side !== pl && !this.coop) { this.fx.pop(best.x, best.y - 60, 'KENDİ ALANIN!', SIDES[pl].c, 30); audio.sfx.soft(); return true; }
    best.gone = true; best.goneAt = this.time;
    this.pts[pl] += best.value; this.score = this.pts[1] + this.pts[2]; this.hits++;
    const c = SIDES[pl].c;
    this.fx.burst(best.x, best.y, { n: best.value > 1 ? 30 : 16, colors: [c, '#ffffff', best.kind === 'star' ? '#ffe14d' : '#ff6f6f'], speed: 360, life: .7, size: 9, gravity: 300 });
    this.fx.ring(best.x, best.y, c, best.r * .6, best.r * 2.2, .45, 8);
    this.fx.pop(best.x, best.y - 50, best.value > 1 ? '+3' : '+1', c, best.value > 1 ? 54 : 40);
    best.value > 1 ? audio.sfx.coin(1.2) : audio.sfx.pop(pl === 1 ? 1 : 1.25);
    setTimeout(() => { if (this.status === 'running') this.spawn(best.side, { x: best.x, y: best.y }); }, 250 + this.random() * 350);
    if (this.coop && this.pts[1] + this.pts[2] >= this.coopGoal) this.finish(true, 'TAKIM ZAFERİ!');
    return true;
  }
  update(dt) {
    const st = this.coop ? 1 + Math.min(2, Math.floor(this.progress * 3)) : 1 + Math.min(2, Math.floor(this.time / (this.duration / 3)));
    if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, st === 2 ? 'Altın yıldızlar geliyor!' : 'Son hamle, hızlanın!'); audio.sfx.whoosh(); }
    for (const it of this.items) if (!it.gone && it.vx) { it.x += it.vx * dt; it.y += it.vy * dt; const b = SIDES[it.side].b; if (it.x < b.x0 + it.r || it.x > b.x1 - it.r) it.vx *= -1; if (it.y < b.y0 + it.r || it.y > b.y1 - it.r) it.vy *= -1; it.x = clamp(it.x, b.x0 + it.r, b.x1 - it.r); it.y = clamp(it.y, b.y0 + it.r, b.y1 - it.r); }
    this.items = this.items.filter(it => !it.gone || this.time - it.goneAt < .4);
    this.frozenT = this.input?.frozen ? this.frozenT + dt : 0;
    const lead = Math.sign(this.pts[1] - this.pts[2]);
    if (!this.coop && lead !== this.lead && lead !== 0 && this.time > 5) { this.lead = lead; audio.say(`${lead > 0 ? 'Mavi' : 'Turuncu'} öne geçti!`); }
    if (this.timeLeft !== null && this.timeLeft <= 0) {
      if (this.coop) this.finish(this.profile === 'toddler', this.profile === 'toddler' ? 'SÜPER TAKIM!' : 'SÜRE DOLDU!');
      else this.finish(true, this.pts[1] === this.pts[2] ? 'BERABERE!' : this.pts[1] > this.pts[2] ? 'MAVİ KAZANDI!' : 'TURUNCU KAZANDI!');
    }
  }
  static bg() {
    return layer('family-bg2', g => {
      g.drawImage(bake('grass', W, H, { uA: [.2, .4, .12], uB: [.52, .7, .28], uSoil: [.26, .18, .1], uStripe: .06, uStripeW: 120, uDry: .15, uDensity: 1.1 }, null, 61), 0, 0, W, H);
      // iki piknik örtüsü: kareli kumaş, kıvrım gölgeleri, dikiş kenarı
      for (const s of [1, 2]) {
        const S = SIDES[s], b = S.b, w = b.x1 - b.x0, h = b.y1 - b.y0, c = s === 1 ? [70, 140, 230] : [240, 130, 40];
        g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 22; g.shadowOffsetY = 10; g.fillStyle = '#f4f0e8'; g.fillRect(b.x0 - 8, b.y0 - 8, w + 16, h + 16); g.restore();
        g.save(); g.beginPath(); g.rect(b.x0 - 8, b.y0 - 8, w + 16, h + 16); g.clip();
        const cs = 48; for (let x = b.x0 - 8; x < b.x1 + 8; x += cs) { g.fillStyle = `rgba(${c},.45)`; g.fillRect(x, b.y0 - 8, cs / 2, h + 16); }
        for (let y = b.y0 - 8; y < b.y1 + 8; y += cs) { g.fillStyle = `rgba(${c},.45)`; g.fillRect(b.x0 - 8, y, w + 16, cs / 2); }
        g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; for (let y = b.y0; y < b.y1; y += 4) { g.beginPath(); g.moveTo(b.x0 - 8, y); g.lineTo(b.x1 + 8, y); g.stroke(); }
        for (const [fx, fy, a] of [[.3, .35, .3], [.7, .7, -.4], [.55, .2, .1]]) { const x = b.x0 + w * fx, y = b.y0 + h * fy; g.save(); g.translate(x, y); g.rotate(a); const d = g.createLinearGradient(0, -40, 0, 40); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(.45, 'rgba(0,0,0,.07)'); d.addColorStop(.55, 'rgba(255,255,255,.07)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(-260, -40, 520, 80); g.restore(); }
        g.restore();
        g.setLineDash([10, 7]); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.5; g.strokeRect(b.x0 + 4, b.y0 + 4, w - 8, h - 8); g.setLineDash([]);
      }
      // ortada ahşap çit
      softShadow(g, 652, 440, 30, 300, .4, 0, 0);
      for (let y = 140; y < H; y += 64) { rrect(g, 628, y, 24, 56, 6, lg(g, 628, 0, 652, 0, ['#6a4424', '#a87a4a', '#6a4424']), '#3a2410', 2); }
      for (const yy of [160, 0]) { if (!yy) continue; }
      g.fillStyle = lg(g, 0, 0, 0, 132, ['rgba(0,0,0,.45)', 'rgba(0,0,0,.15)']); g.fillRect(0, 0, W, 132);
      vignette(g, .3, 380);
    });
  }
  draw(g, t) {
    g.drawImage(Family.bg(), 0, 0);
    // takım bayrakları ve puanlar
    for (const s of [1, 2]) {
      const S = SIDES[s], cx = s === 1 ? 320 : 960, lead = !this.coop && this.pts[s] > this.pts[3 - s];
      rrect(g, cx - 170, 84, 340, 44, 22, 'rgba(0,0,0,.4)', S.c, 3);
      text(g, `${S.name}  ${this.pts[s]}`, cx, 106, 30, '#fff');
      if (lead) star(g, cx + 190, 106, 18, '#ffd21a');
    }
    if (this.coop) {
      const p = clamp((this.pts[1] + this.pts[2]) / this.coopGoal, 0, 1);
      rrect(g, 560, 84, 160, 44, 22, 'rgba(0,0,0,.5)', '#79ec8c', 3); text(g, `${this.pts[1] + this.pts[2]}/${this.coopGoal}`, 640, 106, 24, '#cfffd8');
      // ortak sepet
      g.save(); g.translate(640, 400); rrect(g, -40, -10, 80, 70, 14, '#8a5a2a', '#5a3010', 4); g.fillStyle = '#79ec8c'; g.fillRect(-34, 54 - 60 * p, 68, 60 * p); for (let i = 0; i < 3; i++) { g.strokeStyle = '#5a3010'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, 8 + i * 18); g.lineTo(40, 8 + i * 18); g.stroke(); } g.restore();
    }
    for (const it of this.items) {
      let s = 1, a = 1;
      if (it.gone) { const k = (this.time - it.goneAt) / .4; s = 1 + k * .6; a = 1 - k; }
      else if (it.born >= 0) s = easeOutBack(clamp((this.time - it.born) / .35, 0, 1));
      g.save(); g.globalAlpha = a; g.translate(it.x, it.y); g.scale(s, s);
      g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 12; g.shadowOffsetY = 6; circle(g, 0, 0, it.r + 8, '#f2f2f4'); g.restore(); circle(g, 0, 0, it.r + 8, rg(g, -it.r * .4, -it.r * .5, 2, 0, 0, it.r + 8, ['#ffffff', '#ececf0', '#c8c8d0'])); circle(g, 0, 0, it.r - 2, rg(g, it.r * .3, it.r * .3, 2, 0, 0, it.r, ['#ffffff', '#e4e4ea']), alpha(SIDES[it.side].c, .8), 3);
      drawFruit(g, it.kind, 0, 0, it.r * .8, t); g.restore();
    }
    // ayak işaretleri oyuncu rengiyle
    for (const f of this.feet()) { const c = SIDES[f.player === 2 ? 2 : 1].c; glow(g, f.x, f.y, 40, c, .5); circle(g, f.x, f.y, 12, c, '#fff', 3); }
    if (this.input?.frozen && this.status === 'running') {
      rrect(g, 340, 300, 600, 120, 30, 'rgba(10,10,30,.85)', '#ffe14d', 5);
      text(g, 'BİR AN DURUN!', 640, 340, 44, '#ffe14d'); text(g, 'Mavi solda, turuncu sağda kalsın', 640, 390, 26, '#fff');
    }
    text(g, this.coop ? 'TAKIM MODU' : 'YARIŞ MODU', 640, 150, 18, '#ffffffaa');
  }
  drawTutorial(g, t, i, k) { if (i === 0) { glow(g, 320, 420, 200, '#3fa8ff', .4 + .3 * Math.sin(t * 4)); glow(g, 960, 420, 200, '#ff9a3c', .4 + .3 * Math.cos(t * 4)); } if (i === 1) { drawFruit(g, 'apple', 320, 400, 50, t); drawFruit(g, 'star', 960, 400, 50, t); } }
  drawIcon(g, x, y, s, t) { drawFruit(g, 'apple', x - 60, y, 50, t); drawFruit(g, 'orange', x + 60, y, 50, t); text(g, 'VS', x, y, 40, '#fff'); }
}
register(Family);
