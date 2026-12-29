// Pizza Atölyesi — ortada hamur, çevrede malzeme kâseleri. Sipariş fişindekini yap: önce sos, sonra peynir,
// sonra istenen sayıda malzeme. Kâseye bas: malzeme pizzaya uçar. Pizza tamamlanınca fırına girer, pişip çıkar.
// Minik: sıra yok, her kâse pizzaya bir şey ekler; 8 malzemede pizza fırına gider.
// Çocuk: sos → peynir → 1-2 çeşit malzeme (1-3 adet). Yetişkin: 2-3 çeşit, 2-4 adet, yanlış malzeme puan düşürür, süre var.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, text, rrect, shade, vignette } from '../core/gfx.js';
import { softShadow } from '../core/realism.js';
import * as audio from '../core/audio.js';

const NUM = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı'];
const ING = {
  sauce: { name: 'domates sosu', short: 'SOS', acc: 'Domates sosu', c: '#c8281a' }, cheese: { name: 'peynir', short: 'PEYNİR', acc: 'Peynir', c: '#ffd870' },
  olive: { name: 'zeytin', short: 'ZEYTİN', acc: 'zeytin', c: '#2a2a2a' }, mush: { name: 'mantar', short: 'MANTAR', acc: 'mantar', c: '#d8c0a0' },
  pepper: { name: 'biber', short: 'BİBER', acc: 'biber', c: '#3aa83a' }, corn: { name: 'mısır', short: 'MISIR', acc: 'mısır', c: '#ffc820' },
  tomato: { name: 'domates', short: 'DOMATES', acc: 'domates', c: '#e8402a' }, salami: { name: 'sucuk', short: 'SUCUK', acc: 'sucuk', c: '#a8282a' },
};
const TOPS = ['olive', 'mush', 'pepper', 'corn', 'tomato', 'salami'];
const P = { x: 640, y: 400, r: 165 };

function topping(g, k, x, y, s, rot) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  if (k === 'olive') { circle(g, 0, 0, 11, rg(g, -3, -3, 1, 0, 0, 11, ['#6a6a6a', '#1a1a1a'])); circle(g, 0, 0, 4.5, '#5a3a2a'); }
  else if (k === 'mush') { g.fillStyle = rg(g, -4, -6, 1, 0, -2, 16, ['#fff4e4', '#d8c0a0', '#a8865a']); g.beginPath(); g.arc(0, 0, 15, Math.PI, 0); g.quadraticCurveTo(15, 5, 6, 5); g.lineTo(6, 14); g.quadraticCurveTo(0, 17, -6, 14); g.lineTo(-6, 5); g.quadraticCurveTo(-15, 5, -15, 0); g.fill(); g.strokeStyle = 'rgba(120,80,40,.4)'; g.lineWidth = 1.2; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 3, 4); g.lineTo(i * 5, -10); g.stroke(); } }
  else if (k === 'pepper') { g.strokeStyle = lg(g, -14, 0, 14, 0, ['#1a7a1a', '#5ad04a', '#1a7a1a']); g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 13, 3.6, 4.8); g.stroke(); }
  else if (k === 'corn') { for (const [dx, dy] of [[-5, -3], [5, -2], [0, 5]]) circle(g, dx, dy, 6, rg(g, dx - 2, dy - 2, 1, dx, dy, 6, ['#fff6a0', '#ffc820', '#c88a08'])); }
  else if (k === 'tomato') { circle(g, 0, 0, 15, rg(g, -4, -4, 1, 0, 0, 15, ['#ff7a5a', '#e8402a', '#a8201a'])); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4; ellipse(g, Math.cos(a) * 7, Math.sin(a) * 7, 4, 2.5, '#ffd0a0', a); } circle(g, 0, 0, 3, '#ffb070'); }
  else if (k === 'salami') { circle(g, 0, 0, 15, rg(g, -4, -4, 1, 0, 0, 15, ['#d8484a', '#a8282a', '#6a1418'])); for (let i = 0; i < 7; i++) circle(g, Math.cos(i * 2.4) * (3 + i * 1.4), Math.sin(i * 2.4) * (3 + i * 1.4), 1.6, '#ffd0c0'); }
  g.restore();
}
function bowl(g, x, y, k, t, hi) {
  softShadow(g, x + 6, y + 12, 70, 34, .5, 0, 0);
  if (hi) glow(g, x, y, 110, '#fff6b0', .35 + .2 * Math.sin(t * 6));
  ellipse(g, x, y, 68, 40, lg(g, x - 68, 0, x + 68, 0, ['#c8ccd4', '#ffffff', '#a0a6b0']));
  ellipse(g, x, y - 2, 58, 32, rg(g, x, y + 6, 5, x, y, 60, ['#5a6270', '#9aa2ae']));
  g.save(); g.beginPath(); g.ellipse(x, y - 2, 56, 30, 0, 0, TAU); g.clip();
  if (k === 'sauce') { ellipse(g, x, y, 56, 28, rg(g, x - 14, y - 8, 2, x, y, 56, ['#ff6a4a', '#c8281a', '#7a140a'])); ellipse(g, x - 16, y - 8, 14, 5, 'rgba(255,255,255,.35)', -.2); }
  else if (k === 'cheese') { for (let i = 0; i < 40; i++) { const a = i * 2.4, d = (i % 10) * 5; g.save(); g.translate(x + Math.cos(a) * d * 1.2, y + Math.sin(a) * d * .6); g.rotate(a); rrect(g, -9, -2, 18, 4, 2, i % 2 ? '#fff0a0' : '#f0d060'); g.restore(); } }
  else for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 8 + (i % 4) * 11; topping(g, k, x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d * .55, .85, a); }
  g.restore();
  text(g, ING[k].short, x, y + 58, 20, '#fff8e8', { stroke: 'rgba(40,20,0,.75)', shadowBlur: 0 });
}

export class Pizza extends Game {
  static meta = {
    id: 'pizza', title: 'Pizza Atölyesi', tagline: 'Siparişe göre pizza yap: sos, peynir, malzeme... Fırına ver!', category: 'Eğitim',
    color: '#e8402a', music: 'happy', bpm: 110,
    tutorial: [
      { text: 'Kâseye bas, malzeme pizzaya uçsun', say: 'Pizza yapıyoruz! Malzeme kâsesine bas, malzeme pizzaya uçar.' },
      { text: 'Siparişi dinle', say: 'Önce sos, sonra peynir, sonra siparişteki malzemeler!' },
    ],
  };
  setup() {
    this.goalPizzas = { toddler: 3, child: 4, adult: 5 }[this.profile];
    this.duration = this.profile === 'adult' ? 150 : 0; this.progressVisible = false;
    const ks = ['sauce', 'cheese', ...TOPS], n = ks.length;
    this.bowls = ks.map((k, i) => { const a = -Math.PI / 2 + (i + .5) / n * TAU; return { k, x: P.x + Math.cos(a) * 470, y: P.y + 20 + Math.sin(a) * 255 }; });
    this.pizzas = 0; this.q = []; this.ending = false; this.talkT = -9; this.fly = [];
    this.newPizza(true);
  }
  get progress() { return (this.pizzas + (this.order ? this.doneSteps() / this.totalSteps() * .9 : 0)) / this.goalPizzas; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  endSub() { return `${this.pizzas} pizza pişti`; }
  later(dt, fn) { this.q.push({ at: this.time + dt, fn }); }
  totalSteps() { return this.order ? 2 + this.order.items.reduce((a, it) => a + it.n, 0) : 8; }
  doneSteps() { return (this.sauce ? 1 : 0) + (this.cheese ? 1 : 0) + this.tops.length; }
  newPizza(first) {
    this.sauce = 0; this.cheese = 0; this.tops = []; this.oven = -1; this.slide = 0;
    if (this.profile === 'toddler') { this.order = null; this.later(first ? .4 : .3, () => audio.say(first ? 'Kâselere bas, pizzaya malzeme koy!' : 'Yeni pizza! Malzeme koyalım!', true)); return; }
    const kinds = TOPS.slice().sort(() => this.random() - .5).slice(0, this.profile === 'adult' ? 2 + Math.floor(this.random() * 2) : 1 + Math.floor(this.random() * 2));
    const [lo, hi] = this.profile === 'adult' ? [2, 4] : [1, 3];
    this.order = { items: kinds.map(k => ({ k, n: lo + Math.floor(this.random() * (hi - lo + 1)), got: 0 })) };
    const list = this.order.items.map(it => `${NUM[it.n].toLocaleLowerCase('tr-TR')} ${ING[it.k].name}`).join(this.order.items.length > 2 ? ', ' : ' ve ');
    this.later(first ? .4 : .3, () => { audio.say(`Sipariş geldi: ${list}! Önce domates sosu.`, true); });
  }
  want() {
    if (!this.order) return null;
    if (!this.sauce) return 'sauce'; if (!this.cheese) return 'cheese';
    const it = this.order.items.find(it => it.got < it.n); return it ? it.k : null;
  }
  update(dt) {
    for (const e of this.q.filter(e => e.at <= this.time)) { this.q.splice(this.q.indexOf(e), 1); e.fn(); }
    this.sauce = this.sauce ? Math.min(1, this.sauce + dt * 2) : 0; this.cheese = this.cheese ? Math.min(1, this.cheese + dt * 2) : 0;
    for (const f of this.fly) f.t += dt * 2.2;
    for (const f of this.fly.filter(f => f.t >= 1)) { if (f.k === 'sauce') this.sauce = .01; else if (f.k === 'cheese') this.cheese = .01; else this.tops.push({ k: f.k, x: f.tx, y: f.ty, rot: f.rot }); audio.sfx.soft(); }
    this.fly = this.fly.filter(f => f.t < 1);
    if (this.oven >= 0) this.oven += dt;
    if (this.duration && this.time >= this.duration) this.finish(this.pizzas >= 3, 'SÜRE BİTTİ!');
  }
  touch(ev) {
    if (this.status !== 'running' || ev.kind !== 'down') return false;
    if (this.ending || this.oven >= 0) return true;
    const tol = ev.source === 'camera' ? 1.25 : 1, b = this.bowls.find(b => Math.hypot(ev.x - b.x, (ev.y - b.y) * 1.4) < 80 * tol);
    if (!b) return true;
    const w = this.want(), k = b.k;
    if (this.order && !w) return true;
    if (this.order && k !== w) {
      b.shake = 1; this.combo = 0; audio.sfx.soft(); if (this.profile === 'adult') { this.misses++; this.score = Math.max(0, this.score - 5); }
      if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(w === 'sauce' ? 'Önce domates sosu!' : w === 'cheese' ? 'Şimdi peynir sırası!' : `Bu ${ING[k].name}. Şimdi ${ING[w].name} koyalım.`, true); }
      return true;
    }
    if (!this.order && ((k === 'sauce' && (this.sauce || this.fly.some(f => f.k === 'sauce'))) || (k === 'cheese' && (this.cheese || this.fly.some(f => f.k === 'cheese'))))) { if (this.time - this.talkT > 2) { this.talkT = this.time; audio.say(k === 'sauce' ? 'Sos tamam! Başka malzeme koy.' : 'Peynir tamam! Başka malzeme koy.', true); } return true; }
    // malzemeyi pizzaya uçur
    let tx = P.x, ty = P.y; if (k !== 'sauce' && k !== 'cheese') { for (let i = 0; i < 30; i++) { const a = this.random() * TAU, d = Math.sqrt(this.random()) * (P.r - 40); tx = P.x + Math.cos(a) * d; ty = P.y + Math.sin(a) * d; if (!this.tops.some(t => Math.hypot(t.x - tx, t.y - ty) < 34)) break; } }
    this.fly.push({ k, x0: b.x, y0: b.y, tx, ty, t: 0, rot: this.random() * TAU });
    this.score += 10; this.combo++; audio.sfx.pop(1.1); this.hits++;
    if (this.order) {
      if (k === 'sauce') audio.say('Sos sürüldü! Şimdi peynir.', true);
      else if (k === 'cheese') { const it = this.order.items[0]; audio.say(`Peynir tamam! Şimdi ${NUM[it.n].toLocaleLowerCase('tr-TR')} ${ING[it.k].name}.`, true); }
      else { const it = this.order.items.find(it => it.k === k && it.got < it.n); it.got++; const nx = this.order.items.find(it => it.got < it.n);
        if (it.got < it.n) audio.say(`${NUM[it.got]}!`, true); else if (nx) audio.say(`${NUM[it.got]}! Şimdi ${NUM[nx.n].toLocaleLowerCase('tr-TR')} ${ING[nx.k].name}.`, true); }
      if (!this.want()) this.later(.6, () => this.bake());
    } else if (this.fly.length + this.tops.length + (this.sauce ? 1 : 0) + (this.cheese ? 1 : 0) >= 8) this.later(.6, () => this.bake());
    else audio.say(['Ham!', 'Ne güzel!', 'Bir tane daha!', 'Lezzetli!'][this.hits % 4], true);
    return true;
  }
  bake() {
    if (this.oven >= 0) return; this.oven = 0; audio.sfx.whoosh(); audio.say('Pizza fırına giriyor!', true);
    this.later(2.6, () => { audio.sfx.sizzle?.(); audio.sfx.cheer(); this.pizzas++; this.score += 50; this.fx.confetti(P.x, P.y - 60, ['#ffd870', '#e8402a', '#3aa83a', '#ffffff'], 60); audio.say(['Pizza pişti! Afiyet olsun!', 'Mis gibi kokuyor! Afiyet olsun!', 'Harika bir pizza yaptın!'][this.pizzas % 3], true); });
    if (this.pizzas + 1 >= this.goalPizzas) { this.ending = true; this.later(5.2, () => this.finish(true, 'PİZZA USTASI!')); return; }
    const st = Math.min(3, 1 + Math.floor((this.pizzas + 1) / (this.goalPizzas / 3)));
    this.later(5, () => { if (st !== this.stage) { this.stage = st; this.showBanner(`ETAP ${st}`, 'Siparişler büyüyor!'); } this.newPizza(false); });
  }

  bg() {
    if (this._bg) return this._bg;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); this._bg = c;
    // mermer tezgâh
    g.fillStyle = lg(g, 0, 0, W, H, ['#e8e4de', '#d8d2ca', '#ece8e2']); g.fillRect(0, 0, W, H);
    let sd = 77; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) { let x = r() * W, y = r() * H; g.strokeStyle = `rgba(120,110,100,${.06 + r() * .12})`; g.lineWidth = .8 + r() * 2.2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 16; k++) { x += (r() - .3) * 60; y += (r() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(90,80,70,${r() * .05})`; g.fillRect(r() * W, r() * H, 2, 2); }
    // un serpintisi ve tahta pizza küreği altlığı
    softShadow(g, P.x + 10, P.y + 18, P.r + 40, P.r + 30, .5, 0, 0);
    circle(g, P.x, P.y, P.r + 34, rg(g, P.x - 60, P.y - 60, 10, P.x, P.y, P.r + 34, ['#d8a868', '#b8843e', '#8a5a24']));
    g.strokeStyle = 'rgba(90,50,20,.25)'; g.lineWidth = 1.5; for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(P.x - P.r - 30, P.y + k * 28); g.bezierCurveTo(P.x - 60, P.y + k * 28 + 6, P.x + 60, P.y + k * 28 - 6, P.x + P.r + 30, P.y + k * 28); g.stroke(); }
    for (let i = 0; i < 900; i++) { const a = r() * TAU, d = P.r + 20 + r() * 120; g.fillStyle = `rgba(255,255,255,${r() * .5})`; g.fillRect(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d * .9, 2, 2); }
    vignette(g, .3, 420);
    return c;
  }
  drawPizza(g, x, y, s, t, baked) {
    g.save(); g.translate(x, y); g.scale(s, s);
    // hamur: kenarı kabarık, pişince kızarır
    const crust = baked ? ['#e8b060', '#c07a2a', '#8a4a14'] : ['#fff0d0', '#f0d8a8', '#d8b880'];
    circle(g, 0, 0, P.r, rg(g, -40, -50, 10, 0, 0, P.r, crust));
    circle(g, 0, 0, P.r - 20, rg(g, -30, -40, 10, 0, 0, P.r, baked ? ['#f0c070', '#d89a48'] : ['#fff4dc', '#f4e0bc']));
    if (baked) for (let i = 0; i < 18; i++) { const a = i * 2.1; ellipse(g, Math.cos(a) * (P.r - 10), Math.sin(a) * (P.r - 10), 8, 5, 'rgba(90,40,10,.35)', a); }
    if (this.sauce) { const k = this.sauce; g.save(); g.beginPath(); g.arc(0, 0, (P.r - 22) * k, 0, TAU); g.fillStyle = rg(g, -30, -30, 5, 0, 0, P.r, baked ? ['#e8502a', '#b02a14', '#8a1a0a'] : ['#ff6a4a', '#d83a1e', '#a8240e']); g.fill(); g.restore(); }
    if (this.cheese) { g.save(); g.globalAlpha = this.cheese; for (let i = 0; i < 46; i++) { const a = i * 2.39, d = Math.sqrt(i / 46) * (P.r - 34); g.fillStyle = baked ? (i % 3 ? 'rgba(255,220,120,.9)' : 'rgba(230,160,60,.85)') : (i % 2 ? '#fff4b0' : '#ffe080'); g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, baked ? 22 : 14, baked ? 16 : 5, a, 0, TAU); g.fill(); } if (baked) for (let i = 0; i < 12; i++) circle(g, Math.cos(i * 1.9) * (i * 9), Math.sin(i * 1.9) * (i * 8), 6, 'rgba(180,90,20,.35)'); g.restore(); }
    for (const tp of this.tops) topping(g, tp.k, tp.x - P.x, tp.y - P.y, 1.2, tp.rot);
    g.restore();
  }
  draw(g, t) {
    g.drawImage(this.bg(), 0, 0);
    const w = this.want();
    for (const b of this.bowls) { const sh = b.shake ? Math.sin(t * 50) * 7 * b.shake : 0; if (b.shake) b.shake = Math.max(0, b.shake - .03); bowl(g, b.x + sh, b.y, b.k, t, this.profile !== 'adult' && w === b.k && this.oven < 0); }
    if (this.oven < 0) this.drawPizza(g, P.x, P.y, 1, t, false);
    else {
      // fırın: pizza küçülerek fırına girer, kızarıp çıkar
      const k = this.oven, ox = P.x, oy = P.y; g.save(); g.translate(ox, oy + 20); g.scale(.78, .78); g.translate(-ox, -oy);
      softShadow(g, ox + 10, oy + 30, 240, 120, .55, 0, 0);
      rrect(g, ox - 230, oy - 200, 460, 360, 120, lg(g, ox - 230, 0, ox + 230, 0, ['#8a3a1a', '#c8643a', '#8a3a1a']));
      for (let row = 0; row < 7; row++) for (let i = 0; i < 9; i++) rrect(g, ox - 220 + i * 50 + (row % 2) * 25, oy - 190 + row * 50, 46, 22, 4, 'rgba(0,0,0,.12)');
      ellipse(g, ox, oy + 20, 170, 120, rg(g, ox, oy + 30, 10, ox, oy + 20, 170, ['#ffb030', '#c84a10', '#2a0a04']));
      for (let i = 0; i < 6; i++) { const fx = ox - 110 + i * 44, fh = 40 + Math.sin(t * 9 + i) * 14; g.fillStyle = `rgba(255,${160 + i * 10},40,.8)`; g.beginPath(); g.moveTo(fx - 16, oy + 110); g.quadraticCurveTo(fx, oy + 110 - fh * 2, fx + 16, oy + 110); g.fill(); }
      const inK = k < .6 ? k / .6 : k > 2.4 ? Math.max(0, 1 - (k - 2.4) / .5) : 1;
      if (k < 2.9) this.drawPizza(g, ox, oy + 10 * inK, 1 - .45 * inK, t, k > 1.2);
      else this.drawPizza(g, ox, oy, 1, t, true);
      if (k > 1 && k < 2.4) for (let i = 0; i < 3; i++) { const p = (t * .6 + i / 3) % 1; g.save(); g.globalAlpha = (1 - p) * .5; g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); const sx = ox - 40 + i * 40; g.moveTo(sx, oy - 100 - p * 120); g.bezierCurveTo(sx + 20, oy - 130 - p * 120, sx - 20, oy - 160 - p * 120, sx, oy - 190 - p * 120); g.stroke(); g.restore(); }
      g.restore();
    }
    for (const f of this.fly) { const k = f.t, x = f.x0 + (f.tx - f.x0) * k, y = f.y0 + (f.ty - f.y0) * k - Math.sin(k * Math.PI) * 130;
      if (f.k === 'sauce') { ellipse(g, x, y, 34, 22, '#d83a1e'); } else if (f.k === 'cheese') { for (let i = 0; i < 8; i++) rrect(g, x - 20 + (i % 4) * 10, y - 8 + Math.floor(i / 4) * 10, 14, 4, 2, '#fff0a0'); } else topping(g, f.k, x, y, 1.3, f.rot + k * 5); }
    vignette(g, .12, 480);
    if (['running', 'paused', 'countdown'].includes(this.status)) this.drawCard(g, t);
  }
  drawCard(g, t) {
    // sipariş fişi: sol üstte
    const x0 = 20, y0 = 96, w = 230, O = this.order;
    const rows = O ? 2 + O.items.length : 2, h = 60 + rows * 38;
    g.save(); g.translate(x0, y0); g.rotate(-.03);
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h); g.restore();
    g.fillStyle = '#fffdf6'; g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, h + (x / 12 % 2 ? 6 : 0)); g.lineTo(w, h - 2); g.fill();
    g.fillStyle = '#e8402a'; g.fillRect(0, 0, w, 8);
    text(g, 'SİPARİŞ', w / 2, 34, 24, '#4a2a14', { stroke: null, shadowBlur: 0 });
    const line = (i, label, done, cur) => { const y = 66 + i * 38; if (cur) rrect(g, 8, y - 16, w - 16, 32, 8, 'rgba(255,220,100,.45)'); text(g, (done ? '✓ ' : '○ ') + label, 18, y + 2, 20, done ? '#2a8a3a' : '#4a2a14', { align: 'left', stroke: null, shadowBlur: 0 }); };
    const wn = this.want();
    if (O) { line(0, 'Domates sosu', this.sauce > 0, wn === 'sauce'); line(1, 'Peynir', this.cheese > 0, wn === 'cheese'); O.items.forEach((it, i) => line(2 + i, `${it.n} ${ING[it.k].name} (${it.got})`, it.got >= it.n, wn === it.k)); }
    else { line(0, 'Malzeme koy!', false, true); line(1, `${Math.min(8, this.tops.length + (this.sauce ? 1 : 0) + (this.cheese ? 1 : 0))} / 8`, false, false); }
    g.restore();
    text(g, `${this.pizzas} / ${this.goalPizzas} PİZZA`, 640, 40, 30, '#4a2a14', { stroke: 'rgba(255,255,255,.85)', shadowBlur: 0 });
  }
  drawIcon(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s / 170, s / 170); circle(g, 0, 0, 165, rg(g, -40, -50, 10, 0, 0, 165, ['#e8b060', '#c07a2a', '#8a4a14'])); circle(g, 0, 0, 140, '#d83a1e'); for (let i = 0; i < 20; i++) circle(g, Math.cos(i * 2.4) * (i * 6), Math.sin(i * 2.4) * (i * 6), 16, '#ffe080'); for (let i = 0; i < 6; i++) topping(g, TOPS[i], Math.cos(i) * 80, Math.sin(i) * 80, 2, i); g.restore(); }
}
register(Pizza);
