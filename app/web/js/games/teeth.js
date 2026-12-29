// Diş Fırçalama — kocaman gülen bir ağız. Dişlerde küçük yeşil mikroplar ve yemek artıkları var.
// Mikroplu dişin üstüne bas: fırça köpürterek temizler, diş parlar. Bütün dişler temizlenince ağız gülümser.
// Minik: her mikrop tek basışta gider. Çocuk: 2 basış. Yetişkin: 2 basış, mikroplar zamanla başka dişe atlar, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz'];

function germ(g, x, y, s, t, ph, hp) {
  g.save(); g.translate(x, y + Math.sin(t * 5 + ph) * 3); g.scale(s, s);
  const c = hp > 1 ? '#5ac83a' : '#9ae05a';
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t; g.strokeStyle = shade(c, -.3); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); g.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); g.stroke(); circle(g, Math.cos(a) * 31, Math.sin(a) * 31, 4, shade(c, -.2)); }
  circle(g, 0, 0, 24, rg(g, -8, -8, 2, 0, 0, 26, [shade(c, .5), c, shade(c, -.35)]));
  for (const d of [-1, 1]) { circle(g, d * 9, -4, 7, '#ffffff'); circle(g, d * 9 + 1, -3, 3.5, '#1a1a1a'); }
  g.strokeStyle = '#1a3a0a'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 6, 8, .3, Math.PI - .3); g.stroke(); rrect(g, -3, 10, 6, 5, 1, '#ffffff');
  g.restore();
}

export class Teeth extends Game {
  static meta = {
    id: 'teeth', title: 'Diş Fırçalama', tagline: 'Mikropları fırçala, dişler pırıl pırıl parlasın!', category: 'Refleks',
    color: '#4ad8f0', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Mikroplu dişe bas', say: 'Ağızda küçük mikroplar var! Mikroplu dişin üstüne bas, fırçalayalım.' },
      { text: 'Bütün dişler parlasın', say: 'Bütün dişler temizlenince ağız kocaman gülümser!' },
    ],
  };
  setup() {
    this.hp0 = this.profile === 'toddler' ? 1 : 2;
    this.goalR = { toddler: 2, child: 3, adult: 4 }[this.profile];
    this.duration = this.profile === 'adult' ? 120 : 0; this.progressVisible = false;
    this.q = []; this.ending = false; this.talkT = -9; this.rounds = 0; this.foam = []; this.brush = { x: 640, y: 400, t: -9 }; this.smile = -1;
    const top = [], bot = [];
    for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5; top.push({ x: 640 + u * 430, y: 300 - (1 - u * u) * 30 + 0, w: 130 - Math.abs(u) * 22, h: 150, top: true }); bot.push({ x: 640 + u * 400, y: 520 + (1 - u * u) * 26, w: 124 - Math.abs(u) * 22, h: 130, top: false }); }
    this.teeth = [...top, ...bot].map(d => ({ ...d, germ: 0, shine: -9, ph: Math.random() * 6 }));
    this.newRound(true);
  }
  get progress() { const n = this.teeth.filter(d => d.germ > 0).length; return (this.rounds + (this.tot ? 1 - n / this.tot : 0) * .9) / this.goalR; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  get spots() { return this.teeth.filter(d => d.germ > 0); }
  endSub() { return `${this.rounds} kez fırçalandı`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  newRound(first) {
    const n = { toddler: 4, child: 6, adult: 8 }[this.profile]; this.smile = -1;
    const idx = [...this.teeth.keys()].sort(() => this.random() - .5).slice(0, n);
    for (const i of idx) this.teeth[i].germ = this.hp0;
    this.tot = n; this.hopT = this.time + 5;
    this.later(first ? .4 : .1, () => audio.say(first ? `Ağızda ${NUM[n].toLocaleLowerCase('tr-TR')} mikrop var! Fırçalayalım!` : `Mikroplar geri geldi! ${NUM[n]} mikrop!`, true));
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    for (const f of this.foam) { f.t += dt; f.y -= 20 * dt; } this.foam = this.foam.filter(f => f.t < 1.4);
    if (this.profile === 'adult' && this.smile < 0 && this.time > this.hopT) { this.hopT = this.time + 4; const from = this.teeth.filter(d => d.germ > 0), to = this.teeth.filter(d => d.germ === 0); if (from.length && to.length) { const a = from[Math.floor(this.random() * from.length)], b = to[Math.floor(this.random() * to.length)]; b.germ = a.germ; a.germ = 0; audio.sfx.jump(); } }
    if (this.smile < 0 && !this.ending && this.time - this.talkT > 10) { this.talkT = this.time; audio.say('Mikroplar saklanıyor! Bul onları!', true); }
    if (this.duration && this.time >= this.duration) this.finish(this.rounds >= 2, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    this.brush = { x: ev.x, y: ev.y, t: this.time };
    if (this.ending || this.smile >= 0) return true;
    const tol = ev.source === 'camera' ? 1.2 : 1, d = this.teeth.find(d => Math.abs(ev.x - d.x) < d.w / 2 * tol + 10 && Math.abs(ev.y - (d.top ? d.y - 20 : d.y + 20)) < d.h / 2 * tol);
    if (!d) return true;
    for (let i = 0; i < 8; i++) this.foam.push({ x: d.x + (this.random() - .5) * d.w * .8, y: d.y + (this.random() - .5) * 60, r: 8 + this.random() * 14, t: this.random() * .3 });
    audio.sfx.whoosh();
    if (d.germ <= 0) return true;
    d.germ--; this.hits++; this.combo++; this.score += 8;
    if (d.germ === 0) {
      d.shine = this.time; this.score += 10; audio.sfx.pop(1.3); this.fx.burst(d.x, d.y, { n: 16, colors: ['#9ae05a', '#ffffff', '#bfffd0'], speed: 260, life: .6, size: 6, gravity: 200 });
      const left = this.teeth.filter(x => x.germ > 0).length;
      if (!left) { this.later(.5, () => this.done()); return true; }
      if (this.time - this.talkT > 1.5) { this.talkT = this.time; audio.say(left === 1 ? 'Son bir mikrop kaldı!' : ['Gitti!', 'Pırıl pırıl!', 'Mikrop kaçtı!'][this.hits % 3], true); }
    } else audio.sfx.soft();
    return true;
  }
  done() {
    this.smile = this.time; this.rounds++; this.score += 50; audio.sfx.cheer();
    this.fx.confetti(640, 300, ['#ffffff', '#4ad8f0', '#bfffd0'], 60);
    audio.say(['Dişler pırıl pırıl! Kocaman gülümse!', 'Harika fırçaladın! Mikrop kalmadı!', 'Ne güzel dişler!'][this.rounds % 3], true);
    if (this.rounds >= this.goalR) { this.ending = true; this.later(3.4, () => { audio.say('Unutma: dişlerini her gün iki kere fırçala!', true); }); this.later(6.4, () => this.finish(true, 'DİŞ KAHRAMANI!')); return; }
    this.stage = Math.min(3, this.rounds + 1);
    this.later(3.6, () => { this.showBanner(`ETAP ${this.stage}`, 'Mikroplar geri geldi!'); this.newRound(false); });
  }
  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    g.fillStyle = rg(g, 640, 400, 100, 640, 400, 800, ['#ffd0b8', '#f8b898', '#e89878']); g.fillRect(0, 0, W, H);
    // dudaklar ve ağız boşluğu
    g.fillStyle = lg(g, 0, 120, 0, 680, ['#e8506a', '#c83050']); g.beginPath(); g.ellipse(640, 410, 600, 300, 0, 0, TAU); g.fill();
    g.fillStyle = rg(g, 640, 420, 40, 640, 420, 560, ['#7a1a2a', '#5a0a1a', '#3a0410']); g.beginPath(); g.ellipse(640, 410, 560, 262, 0, 0, TAU); g.fill();
    // dil
    g.fillStyle = rg(g, 600, 560, 20, 640, 600, 300, ['#ff8a9a', '#e85a72', '#b83a52']); g.beginPath(); g.ellipse(640, 610, 300, 110, 0, Math.PI, TAU); g.fill(); g.strokeStyle = 'rgba(120,20,40,.4)'; g.lineWidth = 4; g.beginPath(); g.moveTo(640, 520); g.lineTo(640, 600); g.stroke();
    // diş etleri (ağız içine kırpılır)
    g.save(); g.beginPath(); g.ellipse(640, 410, 560, 262, 0, 0, TAU); g.clip();
    g.fillStyle = lg(g, 0, 150, 0, 230, ['#ff8aa0', '#e8607a']); g.beginPath(); g.ellipse(640, 210, 500, 70, 0, 0, Math.PI); g.lineTo(140, 150); g.lineTo(1140, 150); g.fill();
    g.fillStyle = lg(g, 0, 590, 0, 660, ['#e8607a', '#ff8aa0']); g.beginPath(); g.ellipse(640, 610, 470, 60, 0, Math.PI, TAU); g.lineTo(1110, 670); g.lineTo(170, 670); g.fill();
    g.restore();
    ellipse(g, 420, 160, 120, 18, 'rgba(255,255,255,.25)', -.08);
    return c;
  }
  tooth(g, d, t) {
    const x = d.x, y = d.y, w = d.w, h = d.h, dir = d.top ? 1 : -1, clean = d.germ === 0;
    const base = clean ? ['#ffffff', '#f4f8fc', '#d8e0ea'] : ['#fffbe8', '#f0e8c8', '#c8bc98'];
    g.save(); g.translate(x, y);
    g.fillStyle = lg(g, -w / 2, 0, w / 2, 0, [base[2], base[0], base[1], base[2]]);
    g.beginPath(); g.moveTo(-w / 2, -dir * h / 2); g.lineTo(w / 2, -dir * h / 2); g.lineTo(w / 2 - 6, dir * (h / 2 - 22)); g.quadraticCurveTo(w / 2 - 8, dir * h / 2, w / 4, dir * h / 2); g.quadraticCurveTo(0, dir * (h / 2 - 10), -w / 4, dir * h / 2); g.quadraticCurveTo(-w / 2 + 8, dir * h / 2, -w / 2 + 6, dir * (h / 2 - 22)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,100,90,.25)'; g.lineWidth = 2; g.stroke();
    ellipse(g, -w * .18, -dir * h * .05, w * .1, h * .28, 'rgba(255,255,255,.7)');
    if (!clean) { for (let i = 0; i < 4; i++) circle(g, -w * .25 + i * w * .16, dir * (h * .2 + (i % 2) * 8), 5 + (i % 2) * 3, ['#a87a3a', '#ffcc4a', '#7ac84a', '#c8843a'][i]); }
    g.restore();
    if (d.germ > 0) germ(g, x + w * .12, y + dir * 10, .9, t, d.ph, d.germ);
    const sk = this.time - d.shine; if (sk >= 0 && sk < 1.2) { g.save(); g.globalAlpha = 1 - sk / 1.2; star(g, x + w * .25, y - dir * h * .2, 16 + sk * 10, '#ffffff'); star(g, x - w * .2, y + dir * 10, 10, '#ffffff'); g.restore(); }
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    for (const d of this.teeth) this.tooth(g, d, t);
    for (const f of this.foam) { const a = 1 - f.t / 1.4; circle(g, f.x, f.y, f.r * (1 + f.t * .5), `rgba(255,255,255,${.85 * a})`); circle(g, f.x - f.r * .3, f.y - f.r * .3, f.r * .3, `rgba(200,240,255,${.9 * a})`); }
    // fırça
    const bt = this.time - this.brush.t;
    if (bt < .8) { const b = this.brush, sw = Math.sin(t * 40) * 14; g.save(); g.translate(b.x + sw, b.y); g.rotate(-.5); g.globalAlpha = 1 - Math.max(0, bt - .5) / .3;
      rrect(g, 10, -14, 230, 28, 14, lg(g, 0, -14, 0, 14, ['#6ae8ff', '#1aa8d8'])); rrect(g, -60, -12, 74, 24, 6, '#ffffff'); for (let i = 0; i < 9; i++) rrect(g, -56 + i * 8, -40, 5, 30, 2, i % 2 ? '#ffffff' : '#bfe8ff'); ellipse(g, -26, -46, 30, 12, 'rgba(255,255,255,.95)'); g.restore(); }
    if (this.smile >= 0) { const k = clamp((this.time - this.smile) / .6, 0, 1); g.save(); g.globalAlpha = k; glow(g, 640, 410, 420, '#ffffff', .25); text(g, 'PIRIL PIRIL!', 640, 410, 80, '#ffffff', { stroke: '#1aa8d8', sw: 10, shadowBlur: 24 }); g.restore(); }
    vignette(g, .25, 420);
    if (this.status === 'running' || this.status === 'countdown') { const n = this.teeth.filter(d => d.germ > 0).length; rrect(g, 470, 6, 340, 58, 29, 'rgba(255,255,255,.94)', '#4ad8f0', 4); germ(g, 512, 35, .7, t, 0, 2); text(g, `MİKROP: ${n}`, 660, 36, 28, '#1a5a7a', { stroke: null, shadowBlur: 0 }); }
  }
  drawIcon(g, x, y, s, t) { const d = { x, y, w: s * .55, h: s * .6, top: true, germ: 1, ph: 0, shine: -9 }; Teeth.prototype.tooth.call({ time: 0 }, g, d, t); }
}
register(Teeth);
