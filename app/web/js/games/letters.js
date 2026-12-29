// Bilgi Adası — Türkçe sesli harfler (A E I İ O Ö U Ü), 0–10 sayma ve harf–resim eşleme. 12 görev / 3 etap.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, easeOutBack } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, layer, noiseTexture, vignette, shade, rrect, poly, star, shadow } from '../core/gfx.js';
import * as audio from '../core/audio.js';
import { softShadow } from '../core/realism.js';
import { bake, Water, depthMap } from '../core/realism.js';

export const VOWELS = ['A', 'E', 'I', 'İ', 'O', 'Ö', 'U', 'Ü'];
export const WORDS = { A: 'ARI', E: 'ELMA', I: 'IRMAK', 'İ': 'İNEK', O: 'ORMAN', 'Ö': 'ÖRDEK', U: 'UÇAK', 'Ü': 'ÜZÜM' };
const SAYW = { A: 'arı', E: 'elma', I: 'ırmak', 'İ': 'inek', O: 'orman', 'Ö': 'ördek', U: 'uçak', 'Ü': 'üzüm' };
const NUMW = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'];

// Basit özgün resim ikonları
export function picture(g, word, x, y, s, t = 0) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  if (word === 'ARI') { ellipse(g, 0, 0, 42, 30, '#ffcf3a'); for (const k of [-14, 6, 26]) { g.fillStyle = '#2a1a0c'; g.fillRect(k - 6, -28, 10, 56); } ellipse(g, -6, -36, 20, 14, 'rgba(220,240,255,.85)', -.4); ellipse(g, 16, -36, 20, 14, 'rgba(220,240,255,.85)', .4); circle(g, -40, -4, 14, '#2a1a0c'); circle(g, -44, -8, 4, '#fff'); }
  if (word === 'ELMA') { circle(g, -14, 6, 36, '#ff3b4f'); circle(g, 14, 6, 36, '#ff3b4f'); ellipse(g, -16, -8, 9, 14, 'rgba(255,255,255,.5)', -.4); g.strokeStyle = '#6b3a12'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, -26); g.lineTo(4, -46); g.stroke(); ellipse(g, 20, -42, 16, 8, '#3fcf5a', -.5); }
  if (word === 'IRMAK') { for (let k = 0; k < 3; k++) { g.strokeStyle = ['#2f8bff', '#53b5ff', '#9ad7ff'][k]; g.lineWidth = 12; g.beginPath(); for (let xx = -50; xx <= 50; xx += 5) g.lineTo(xx, -24 + k * 24 + Math.sin(xx * .08 + t * 3 + k) * 8); g.stroke(); } }
  if (word === 'İNEK') { ellipse(g, 0, 4, 42, 38, '#ffffff'); ellipse(g, -16, -6, 12, 9, '#2a2a2a'); ellipse(g, 20, 14, 10, 8, '#2a2a2a'); ellipse(g, 0, 26, 26, 16, '#ffb3c1'); circle(g, -8, 26, 4, '#7a3040'); circle(g, 8, 26, 4, '#7a3040'); circle(g, -14, -10, 5, '#111'); circle(g, 14, -10, 5, '#111'); ellipse(g, -38, -30, 12, 8, '#f2e6d8', -.5); ellipse(g, 38, -30, 12, 8, '#f2e6d8', .5); poly(g, [[-22, -34], [-30, -50], [-14, -38]], '#e8d6b0'); poly(g, [[22, -34], [30, -50], [14, -38]], '#e8d6b0'); }
  if (word === 'ORMAN') { for (const [dx, sc, c] of [[-26, .8, '#2f8a4a'], [22, .9, '#3fa85a'], [0, 1.1, '#4fc06a']]) { poly(g, [[dx, -50 * sc], [dx - 30 * sc, 20 * sc], [dx + 30 * sc, 20 * sc]], c); } g.fillStyle = '#6b3a12'; g.fillRect(-6, 18, 12, 24); }
  if (word === 'ÖRDEK') { ellipse(g, 6, 14, 40, 26, '#ffd23a'); circle(g, -26, -16, 22, '#ffd23a'); poly(g, [[-46, -16], [-64, -10], [-46, -6]], '#ff8a2e'); circle(g, -30, -22, 4, '#111'); ellipse(g, 14, 8, 18, 10, '#f0b81a', -.3); }
  if (word === 'UÇAK') { g.rotate(-.2); ellipse(g, 0, 0, 52, 13, '#e8eef8'); poly(g, [[-6, -2], [-26, -40], [-14, -40], [16, -2]], '#2f8bff'); poly(g, [[-6, 2], [-26, 40], [-14, 40], [16, 2]], '#2f8bff'); poly(g, [[-44, -2], [-54, -22], [-46, -22], [-36, -2]], '#ff4f5e'); for (let k = 0; k < 4; k++) circle(g, 10 + k * 9, -2, 3, '#2a4a7a'); }
  if (word === 'ÜZÜM') { const pts = [[0, -26], [-14, -10], [14, -10], [-24, 6], [0, 6], [24, 6], [-12, 22], [12, 22], [0, 38]]; for (const [px, py] of pts) circle(g, px, py, 13, rg(g, px - 4, py - 4, 1, px, py, 13, ['#c9a2ff', '#8a4fe0', '#4b1e8a'])); ellipse(g, 12, -40, 14, 7, '#3fcf5a', -.4); g.strokeStyle = '#6b3a12'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -38); g.lineTo(2, -50); g.stroke(); }
  if (word === 'ELMA_S') { circle(g, 0, 0, 30, '#ff3b4f'); ellipse(g, -10, -10, 7, 11, 'rgba(255,255,255,.5)', -.4); ellipse(g, 12, -32, 12, 6, '#3fcf5a', -.5); }
  g.restore();
}

export class Letters extends Game {
  static meta = {
    id: 'letters', title: 'Bilgi Adası', tagline: 'Sesli harfleri, sayıları ve resimleri eşleştir; adanın hazinesini bul!', category: 'Eğitim',
    color: '#3fcf5a', music: 'happy', bpm: 88,
    tutorial: [
      { text: 'Söylenen harfi bul ve üstüne bas!', say: 'Söylenen harfi bul ve üstüne bas!' },
      { text: 'Sonra elmaları sayacağız!', say: 'Sonra elmaları sayıp doğru sayıya basacağız.' },
      { text: 'Resmin ilk harfini bul!', say: 'En son resimlerin ilk harfini bulacağız.' },
    ],
  };
  setup() { this.feedbackY = 240; this.goalCount = 12; this.stages = 3; this.cards = []; this.solved = 0; this.prevPos = null; this.recent = []; this.duration = 0; this.newTask(); }
  get progress() { return this.solved / this.goalCount; }
  endSub() { return `${this.solved} görev · hazine bulundu`; }
  slots(n) { const out = [], cols = n <= 4 ? n : 3, rows = Math.ceil(n / cols); for (let i = 0; i < n; i++) { const c = i % cols, r = Math.floor(i / cols); out.push({ x: 640 + (c - (cols - 1) / 2) * 300 + (r % 2 ? 40 : -40) * (rows > 1 ? 1 : 0), y: (rows > 1 ? 330 : 420) + r * 220 }); } return out; }
  newTask() {
    const R = this.random, n = { toddler: 3, child: 4, adult: 6 }[this.profile];
    const st = this.stage; let options = [], answer, prompt, say, kind;
    if (st === 1) { kind = 'letter'; const pool = VOWELS.filter(v => !this.recent.includes(v)); answer = pool[Math.floor(R() * pool.length)]; options = [answer]; const conf = { 'I': 'İ', 'İ': 'I', 'O': 'Ö', 'Ö': 'O', 'U': 'Ü', 'Ü': 'U' }[answer]; if (conf && n > 2) options.push(conf); while (options.length < n) { const v = VOWELS[Math.floor(R() * 8)]; if (!options.includes(v)) options.push(v); } prompt = `${answer} HARFİNİ BUL`; say = `${answer} harfini bul. ${answer}, ${SAYW[answer]} gibi.`; }
    else if (st === 2) { kind = 'count'; const max = this.profile === 'adult' ? 10 : this.profile === 'child' ? 7 : 5; do { answer = 1 + Math.floor(R() * max); } while (this.recent.includes(answer)); options = [answer]; while (options.length < n) { const v = Math.max(0, Math.min(10, answer + Math.floor(R() * 7) - 3)); if (!options.includes(v)) options.push(v); } prompt = 'KAÇ ELMA VAR?'; say = 'Elmaları say. Kaç tane elma var?'; }
    else { kind = 'picture'; const pool = VOWELS.filter(v => !this.recent.includes(v)); answer = pool[Math.floor(R() * pool.length)]; options = [answer]; while (options.length < n) { const v = VOWELS[Math.floor(R() * 8)]; if (!options.includes(v)) options.push(v); } prompt = `${WORDS[answer]} HANGİ HARFLE BAŞLAR?`; say = `${SAYW[answer]}. Hangi harfle başlar?`; }
    this.recent.push(answer); if (this.recent.length > 3) this.recent.shift();
    options = options.sort(() => R() - .5);
    let slots = this.slots(options.length);
    // doğru cevap önceki doğru kartın yerine gelmesin
    if (this.prevPos) { const ai = options.indexOf(answer); const sp = slots[ai]; if (Math.hypot(sp.x - this.prevPos.x, sp.y - this.prevPos.y) < 60) { const j = (ai + 1) % options.length;[options[ai], options[j]] = [options[j], options[ai]]; } }
    this.task = { kind, answer, prompt, say, count: kind === 'count' ? answer : 0 };
    this.cards = options.map((v, i) => ({ v, ...slots[i], born: this.time + i * .08, shake: 0, ok: 0 }));
    this.taskAt = this.time;
    if (this.status === 'running') audio.say(say, true);
  }
  touch(ev) {
    if (ev.kind !== 'down' || this.status !== 'running' || this.time - this.taskAt < .6) return false;
    const c = this.cards.find(q => Math.abs(ev.x - q.x) < 120 && Math.abs(ev.y - q.y) < 95); if (!c) return false;
    if (c.v === this.task.answer) {
      c.ok = 1; this.solved++; this.hits++; this.combo++; this.score += 20 + this.combo * 2; audio.sfx.good();
      this.fx.confetti(c.x, c.y, ['#3fcf5a', '#ffd23a', '#2f8bff', '#ffffff'], 40); this.fx.pop(c.x, c.y - 100, 'AFERİN!', '#ffe680', 46);
      const wd = this.task.kind === 'count' ? `${NUMW[c.v]}! Doğru.` : `${c.v}! ${SAYW[c.v] ? SAYW[c.v].charAt(0).toLocaleUpperCase('tr-TR') + SAYW[c.v].slice(1) : ''}. Aferin!`;
      audio.say(wd, true); this.prevPos = { x: c.x, y: c.y };
      if (this.solved >= this.goalCount) { this.finish(true, 'HAZİNE BULUNDU!'); return true; }
      const st = Math.min(3, 1 + Math.floor(this.solved / 4)); if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, st === 2 ? 'Sayma zamanı!' : 'Resim ve harf'); }
      this.taskAt = this.time + 2; setTimeout(() => { if (this.status === 'running') this.newTask(); }, 1400);
    } else {
      c.shake = 1; this.combo = 0; audio.sfx.soft();
      const hint = this.task.kind === 'count' ? `Bu ${NUMW[c.v]}. Elmaları birlikte sayalım.` : `Bu ${c.v} harfi, ${SAYW[c.v]} gibi. ${this.task.say}`;
      audio.say(hint, true); this.flash('BİR DAHA DENE', '#cfe');
    }
    return true;
  }
  update(dt) { for (const c of this.cards) { c.shake = Math.max(0, c.shake - dt * 2.5); c.ok = Math.max(0, c.ok - dt); } }
  static bg() {
    return layer('letters-bg2', g => {
      const E = (x, y) => Math.hypot((x - 640) / 620, (y - 420) / 300);
      const sea = new Water({ deep: [0, .26, .44], shallow: [.1, .64, .7], skyA: [.6, .8, .9], skyB: [.92, .97, 1], murk: 1.05, caus: .6, wind: .38, refract: 22 });
      const wc = sea.render(bake('sand', W, H, { uA: [.84, .76, .58], uB: [.6, .5, .36], uRipple: 1, uWet: .6, uRipDir: 2.1 }, null, 12), depthMap((x, y) => clamp((E(x, y) - .97) * 2.4, 0, 1)), 3); sea.dispose();
      if (wc) g.drawImage(wc, 0, 0, W, H); else { g.fillStyle = lg(g, 0, 0, 0, H, ['#1a8fc0', '#1fa6c8']); g.fillRect(0, 0, W, H); }
      g.save(); g.beginPath(); g.ellipse(640, 420, 620, 300, 0, 0, TAU); g.clip();
      g.drawImage(bake('sand', W, H, { uA: [.96, .87, .66], uB: [.74, .62, .44], uRipple: .6, uWet: 0, uRipDir: 2.4 }, null, 14), 0, 0, W, H);
      g.translate(640, 420); g.scale(1, 300 / 620); const wet = g.createRadialGradient(0, 0, 520, 0, 0, 622); wet.addColorStop(0, 'rgba(110,80,40,0)'); wet.addColorStop(1, 'rgba(90,64,34,.42)'); g.fillStyle = wet; g.fillRect(-700, -700, 1400, 1400);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6; g.beginPath(); g.ellipse(640, 420, 630, 308, 0, 0, TAU); g.stroke();
      // hazine haritası noktalı yol
      g.save(); g.setLineDash([12, 14]); g.strokeStyle = 'rgba(140,60,20,.45)'; g.lineWidth = 6; g.beginPath(); g.moveTo(120, 640); g.bezierCurveTo(400, 520, 300, 300, 640, 260); g.bezierCurveTo(980, 220, 900, 560, 1160, 600); g.stroke(); g.restore();
      text(g, '✕', 1160, 600, 54, '#b0331a', { stroke: null });
      // palmiyeler (tepeden): gövde gölgesi, yaprakçıklı kıvrık dallar, hindistan cevizleri
      const palm = (x, y, R, rot) => { softShadow(g, x + 50, y + 40, R * 1.1, R * .8, .45, 0, 0);
        for (let k = 0; k < 9; k++) { const a = rot + k / 9 * TAU; g.save(); g.translate(x, y); g.rotate(a);
          for (let i = 0; i < 16; i++) { const u = i / 16, px = u * R, py = Math.sin(u * 2.2) * R * .12, L = 30 * Math.sin(u * Math.PI) + 6; for (const sd of [-1, 1]) { g.strokeStyle = sd > 0 ? '#2e8a3a' : '#4ab050'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py); g.lineTo(px + 10, py + sd * L); g.stroke(); } }
          g.strokeStyle = '#2a6a22'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(R * .5, R * .2, R, R * .12); g.stroke(); g.restore(); }
        for (let i = 0; i < 4; i++) circle(g, x + Math.cos(i * 1.6) * 12, y + Math.sin(i * 1.6) * 12, 10, rg(g, x + Math.cos(i * 1.6) * 12 - 3, y + Math.sin(i * 1.6) * 12 - 3, 1, x + Math.cos(i * 1.6) * 12, y + Math.sin(i * 1.6) * 12, 10, ['#a87a3a', '#5a3a14'])); };
      for (const [x, y, R, rt] of [[80, 190, 120, .2], [1190, 230, 130, 1.1], [120, 560, 110, 2.3], [1170, 640, 100, .7]]) palm(x, y, R, rt);
      vignette(g, .35, 320);
    });
  }
  drawCard(g, c, t) {
    const a = clamp((this.time - c.born) / .4, 0, 1); if (a <= 0) return;
    const s = easeOutBack(a) * (1 + c.ok * .12), sh = Math.sin(c.shake * 30) * c.shake * 14;
    g.save(); g.translate(c.x + sh, c.y); g.scale(s, s);
    if (c.ok) glow(g, 0, 0, 170, '#ffe680', c.ok);
    softShadow(g, 14, 100, 130, 22, .45, 0, 0);
    rrect(g, -9, 50, 18, 52, 4, lg(g, -9, 0, 9, 0, ['#4a2a0c', '#8a5a2a', '#4a2a0c']));
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 16; g.shadowOffsetY = 8; rrect(g, -115, -88, 230, 160, 18, '#a8682e'); g.restore();
    for (let i = 0; i < 3; i++) { const y0 = -88 + i * 53.3, base = ['#c88a4a', '#b8783a', '#d0944e'][i]; rrect(g, -115, y0, 230, 52, i === 0 ? [18, 18, 4, 4] : i === 2 ? [4, 4, 18, 18] : 4, lg(g, 0, y0, 0, y0 + 52, [shade(base, .18), base, shade(base, -.2)]));
      g.strokeStyle = 'rgba(80,40,12,.28)'; g.lineWidth = 1.4; for (let k = 0; k < 4; k++) { const yy = y0 + 10 + k * 11; g.beginPath(); g.moveTo(-110, yy); g.bezierCurveTo(-40, yy + 4, 40, yy - 4, 110, yy + 2); g.stroke(); }
      for (const nx of [-100, 100]) { circle(g, nx, y0 + 26, 5, rg(g, nx - 1.5, y0 + 24.5, .5, nx, y0 + 26, 5, ['#e8e8f0', '#6a6a72'])); } }
    rrect(g, -115, -88, 230, 160, 18, null, 'rgba(60,30,8,.8)', 3);
    const label = String(c.v);
    if (this.task.kind === 'letter' || this.task.kind === 'picture') { text(g, label, 2, -5, 108, 'rgba(60,28,6,.55)', { stroke: null, shadowBlur: 0 }); text(g, label, 0, -8, 108, '#fff8e8', { stroke: '#4a2408', sw: 9, shadowBlur: 4 }); }
    else text(g, label, 0, -8, 100, '#fff8e8', { stroke: '#4a2408', sw: 10 });
    g.restore();
  }
  draw(g, t) {
    g.drawImage(Letters.bg(), 0, 0);
    if (this.task && ['running', 'paused', 'countdown', 'tutorial'].includes(this.status)) {
      rrect(g, 220, 92, 840, 84, 42, 'rgba(255,250,235,.95)', '#3fcf5a', 6);
      text(g, this.task.prompt, 640, 136, 42, '#2a3a1a', { stroke: null, shadowBlur: 0, maxW: 780 });
      if (this.task.kind === 'count') { const n = this.task.count; for (let i = 0; i < n; i++) { const cx = 640 + (i % 5 - 2) * 70, cy = 205 + Math.floor(i / 5) * 60; picture(g, 'ELMA_S', cx, cy + Math.sin(t * 3 + i) * 3, 80); } }
      if (this.task.kind === 'picture') { glow(g, 640, 205, 70, '#ffffff', .5); picture(g, WORDS[this.task.answer], 640, 210, 90, t); }
    }
    for (const c of this.cards) this.drawCard(g, c, t);
  }
  drawIcon(g, x, y, s, t) { picture(g, 'ARI', x, y, s, t); }
}
register(Letters);
