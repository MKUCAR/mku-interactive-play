// Gol Ustası — sanal topa ayakla dokun; temas noktasından yön ve hız, sürtünme, YZ kaleci.
// Sert tekme gerekmez: topun kenarına basmak yeterli. Gol çizgisi bir kez sayılır.
import { Game, register } from '../core/game.js';
import { W, H, TAU, clamp, findSpawn, lerp } from '../core/util.js';
import { circle, ellipse, glow, lg, rg, shadow, text, layer, noiseTexture, rrect, poly, vignette, star } from '../core/gfx.js';
import * as audio from '../core/audio.js';
import { bake } from '../core/realism.js';

const GOAL = { x0: 440, x1: 840, y: 118 };
const FIELD = { x0: 70, y0: GOAL.y, x1: W - 70, y1: H - 30 };

export class Football extends Game {
  static meta = {
    id: 'football', title: 'Gol Ustası', tagline: 'Topun kenarına bas, yön ver; kaleciyi geç ve 5 gol at!', category: 'Spor',
    color: '#5ee07a', music: 'happy', bpm: 104,
    tutorial: [
      { text: 'Topun ARKASINA bas: top ters yöne gider.', say: 'Topun arkasına bas, top ileri gider.' },
      { text: 'Sağ kenarına basarsan top sola kayar.', say: 'Topun sağ kenarına basarsan top sola gider. Yönü sen seçersin.' },
      { text: 'Kaleciyi geç, beş gol at!', say: 'Kaleciyi geç ve beş gol at!' },
    ],
  };
  setup() {
    this.goalCount = 5; this.stages = 3; this.goals = 0; this.shots = 0;
    this.duration = { toddler: 0, child: 120, adult: 80 }[this.profile];
    this.keeper = { x: 640, vx: 0, w: { toddler: 0, child: 96, adult: 120 }[this.profile], dive: 0, react: 0 };
    this.defender = null; this.trail = []; this.netRipple = 0; this.netX = 640; this.cooldown = 0;
    this.resetBall(true);
  }
  get progress() { return this.goals / this.goalCount; }
  get timeLeft() { return this.duration ? Math.max(0, this.duration - this.time) : null; }
  hudExtra() { return `⚽ ${this.goals}/${this.goalCount}`; }
  endSub() { return `${this.goals} gol · ${this.shots} şut`; }
  resetBall(first = false) {
    const r = this.profile === 'toddler' ? 58 : 46;
    const p = first ? { x: 640, y: 540 } : findSpawn({ random: this.random, r: r * 1.5, bounds: { x0: 260, y0: 420, x1: 1020, y1: 670 }, feet: this.feet(), minFoot: 170, minPrev: 0 }) || { x: 640, y: 560 };
    this.ball = { x: p.x, y: p.y, vx: 0, vy: 0, r, spin: 0, moving: false, scored: false, born: this.time };
  }
  touch(ev) {
    if (ev.kind !== 'down' || this.status !== 'running') return false;
    const b = this.ball; if (b.moving || this.time - b.born < .35 || this.cooldown > 0) return false;
    const d = Math.hypot(ev.x - b.x, ev.y - b.y), reach = b.r * (ev.source === 'camera' ? 2.1 : 1.8);
    if (d > reach) return false;
    let dx = b.x - ev.x, dy = b.y - ev.y;
    if (d < b.r * .35 || this.profile === 'toddler') { dx = 640 - b.x; dy = GOAL.y - b.y; } // merkeze basış veya minik: kaleye
    if (dy > -10) dy = -Math.abs(dy) - 40; // her zaman ileri doğru biraz
    const n = Math.hypot(dx, dy) || 1, sp = { toddler: 760, child: 900, adult: 1060 }[this.profile];
    b.vx = dx / n * sp; b.vy = dy / n * sp; b.moving = true; b.scored = false; this.shots++;
    this.keeper.react = { toddler: 9, child: .32, adult: .2 }[this.profile] - (this.stage - 1) * .04;
    audio.sfx.hit(); audio.sfx.whoosh(); this.fx.ring(b.x, b.y, '#ffffff', 10, 90, .35, 8); this.cooldown = .4;
    return true;
  }
  update(dt) {
    const b = this.ball, k = this.keeper; this.cooldown = Math.max(0, this.cooldown - dt); this.netRipple = Math.max(0, this.netRipple - dt * 1.2);
    // kaleci
    if (k.w) {
      k.react -= dt; const target = b.moving && k.react <= 0 ? clamp(b.x + b.vx * Math.max(0, (b.y - GOAL.y) / Math.max(1, -b.vy)) * .6, GOAL.x0 + 30, GOAL.x1 - 30) : 640 + Math.sin(this.time * (1.2 + this.stage * .3)) * 120;
      const maxV = { child: 230, adult: 330 }[this.profile] * (1 + (this.stage - 1) * .18);
      k.vx = clamp((target - k.x) * 4, -maxV, maxV); k.x += k.vx * dt; k.dive = Math.max(0, k.dive - dt);
    }
    // savunma mankeni (3. etap)
    if (this.stage === 3 && this.profile !== 'toddler') { if (!this.defender) this.defender = { x: 640, y: 300, r: 40 }; this.defender.x = 640 + Math.sin(this.time * 1.3) * 300; }
    if (b.moving) {
      const fr = Math.exp(-.55 * dt); b.vx *= fr; b.vy *= fr; b.x += b.vx * dt; b.y += b.vy * dt; b.spin += Math.hypot(b.vx, b.vy) * dt / b.r;
      this.trail.push({ x: b.x, y: b.y, t: this.time }); if (this.trail.length > 18) this.trail.shift();
      if (b.x < FIELD.x0 + b.r || b.x > FIELD.x1 - b.r) { b.vx *= -.75; b.x = clamp(b.x, FIELD.x0 + b.r, FIELD.x1 - b.r); audio.sfx.tick(); }
      if (b.y > FIELD.y1 - b.r) { b.vy *= -.7; b.y = FIELD.y1 - b.r; }
      if (this.defender && Math.hypot(b.x - this.defender.x, b.y - this.defender.y) < b.r + this.defender.r) { const nx = (b.x - this.defender.x), ny = (b.y - this.defender.y), nn = Math.hypot(nx, ny); b.vx = nx / nn * Math.hypot(b.vx, b.vy) * .7; b.vy = ny / nn * Math.hypot(b.vx, b.vy) * .7 + 40; audio.sfx.tick(); }
      // kale çizgisi (bir kez)
      if (!b.scored && b.y - b.r <= GOAL.y + 6) {
        b.scored = true;
        const inGoal = b.x > GOAL.x0 + 10 && b.x < GOAL.x1 - 10;
        const saved = k.w && Math.abs(b.x - k.x) < k.w / 2 + b.r * .6;
        if (inGoal && !saved) this.scoreGoal();
        else { b.vy = Math.abs(b.vy) * .45; b.vx *= .6; if (saved) { k.dive = .5; this.flash('KALECİ KURTARDI!', '#ffe08a'); audio.say('Kaleci kurtardı! Tekrar dene.'); } else { this.flash('AUT · TEKRAR', '#cfe'); } this.combo = 0; this.pendingReset = this.time + 1.1; }
      }
      if (Math.hypot(b.vx, b.vy) < 25 && !this.pendingReset) { b.moving = false; b.vx = b.vy = 0; b.born = this.time - 1; if (b.y < 300) this.pendingReset = this.time + .6; }
    }
    if (this.pendingReset && this.time >= this.pendingReset) { this.pendingReset = 0; this.resetBall(); this.trail = []; }
    if (this.duration && this.time >= this.duration) this.finish(this.goals >= 3, 'MAÇ BİTTİ!');
  }
  scoreGoal() {
    const b = this.ball; this.goals++; this.hits++; this.combo++; this.score += 100 + this.combo * 10;
    this.netRipple = 1; this.netX = b.x; b.vx *= .15; b.vy = -40;
    audio.sfx.cheer(); audio.say('Gooool!', true);
    this.fx.confetti(b.x, GOAL.y + 20, ['#5ee07a', '#ffffff', '#ffd24a', '#2fb6ff'], 70); this.fx.pop(b.x, GOAL.y + 80, 'GOOOL!', '#ffe680', 80);
    this.pendingReset = this.time + 1.6;
    if (this.goals >= this.goalCount && this.profile !== 'toddler') { this.finish(true, 'ŞAMPİYON!'); return; }
    const st = Math.min(3, 1 + Math.floor(this.goals / 2)); if (st !== this.stage && this.profile !== 'toddler') { this.stage = st; this.showBanner(`ETAP ${st}`, st === 2 ? 'Kaleci hızlandı!' : 'Savunma mankenine dikkat!'); }
  }
  static bg() {
    return layer('football-bg', g => {
      g.fillStyle = '#123b1f'; g.fillRect(0, 0, W, H);
      // tribün
      g.fillStyle = lg(g, 0, 0, 0, 96, ['#1b2340', '#2c3560']); g.fillRect(0, 0, W, 96);
      for (let row = 0; row < 4; row++) for (let i = 0; i < 64; i++) { const x = 10 + i * 20 + (row % 2) * 10, y = 14 + row * 19; circle(g, x, y, 6, ['#ff647b', '#4dc5ff', '#ffdb63', '#ffffff', '#79ec8c', '#b59bff'][(i * 7 + row * 3) % 6]); circle(g, x, y + 9, 7, '#0d1430'); }
      // çim şeritleri
      const turf = bake('grass', W, H - 96, { uA: [.12, .37, .11], uB: [.33, .64, .19], uSoil: [.2, .16, .1], uStripe: 1, uStripeW: 1280 / 12, uDry: .06, uDensity: 1.25 }, null, 4);
      g.drawImage(turf, 0, 96, W, H - 96);
      // çizgiler
      g.strokeStyle = 'rgba(250,252,248,.84)'; g.lineWidth = 6;
      g.strokeRect(FIELD.x0, GOAL.y, FIELD.x1 - FIELD.x0, H + 40);
      g.strokeRect(GOAL.x0 - 110, GOAL.y, (GOAL.x1 - GOAL.x0) + 220, 210); g.strokeRect(GOAL.x0 + 20, GOAL.y, GOAL.x1 - GOAL.x0 - 40, 90);
      g.beginPath(); g.arc(640, GOAL.y + 210, 90, .15 * Math.PI, .85 * Math.PI); g.stroke(); circle(g, 640, GOAL.y + 160, 7, '#fff');
      g.beginPath(); g.arc(640, H + 20, 150, Math.PI, TAU); g.stroke();
      // köşe bayrakları
      for (const x of [FIELD.x0, FIELD.x1]) { g.strokeStyle = '#ddd'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, GOAL.y); g.lineTo(x, GOAL.y - 40); g.stroke(); poly(g, [[x, GOAL.y - 40], [x + (x < 640 ? 26 : -26), GOAL.y - 32], [x, GOAL.y - 24]], '#ffdb63'); }
      // ışıklar
      for (const x of [140, 1140]) { const d = g.createRadialGradient(x, 120, 10, x, 360, 600); d.addColorStop(0, 'rgba(255,255,230,.18)'); d.addColorStop(1, 'rgba(255,255,230,0)'); g.fillStyle = d; g.fillRect(0, 0, W, H); }
      vignette(g, .35, 360);
    });
  }
  drawGoal(g, t) {
    const { x0, x1, y } = GOAL, depth = 56;
    g.save();
    // file
    g.fillStyle = 'rgba(10,20,30,.55)'; g.fillRect(x0, y - depth, x1 - x0, depth);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
    for (let x = x0; x <= x1; x += 16) { g.beginPath(); for (let yy = y - depth; yy <= y; yy += 6) { const rip = this.netRipple * Math.exp(-Math.abs(x - this.netX) / 90) * Math.sin(t * 25 + yy * .3) * 6; g.lineTo(x + rip, yy - this.netRipple * 10 * Math.exp(-Math.abs(x - this.netX) / 120)); } g.stroke(); }
    for (let yy = y - depth; yy <= y; yy += 12) { g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke(); }
    // direkler
    rrect(g, x0 - 10, y - depth - 8, x1 - x0 + 20, 12, 6, '#f4f6fa'); rrect(g, x0 - 12, y - depth - 8, 14, depth + 14, 6, '#f4f6fa'); rrect(g, x1 - 2, y - depth - 8, 14, depth + 14, 6, '#f4f6fa');
    g.restore();
  }
  drawKeeper(g, t) {
    const k = this.keeper; if (!k.w) { text(g, 'Zzz', 640 + Math.sin(t) * 10, GOAL.y + 40, 30, '#fff'); return; }
    const x = k.x, y = GOAL.y + 26, lean = clamp(k.vx / 300, -1, 1), dive = k.dive > 0 ? Math.sin(k.dive / .5 * Math.PI) : 0;
    shadow(g, x, y + 30, k.w * .55, 16, .4);
    g.save(); g.translate(x, y); g.rotate(lean * .25 + dive * .6 * Math.sign(lean || 1));
    rrect(g, -k.w / 2, -10, k.w, 34, 16, '#ff9a2e', '#000a', 2); // eldiven-kollar
    circle(g, -k.w / 2, 6, 15, '#ffffff', '#333', 2); circle(g, k.w / 2, 6, 15, '#ffffff', '#333', 2);
    ellipse(g, 0, 6, 30, 26, '#ff7a1a'); text(g, '1', 0, 8, 26, '#fff', { stroke: '#7a3000' });
    circle(g, 0, -20, 19, '#f1c59b'); g.fillStyle = '#3a2416'; g.beginPath(); g.arc(0, -24, 19, Math.PI, TAU); g.fill();
    circle(g, -6, -18, 3, '#222'); circle(g, 6, -18, 3, '#222');
    g.restore();
  }
  drawBall(g, b, t) {
    for (let i = 0; i < this.trail.length; i++) { const p = this.trail[i], a = i / this.trail.length; circle(g, p.x, p.y, b.r * a * .8, `rgba(255,255,255,${a * .18})`); }
    shadow(g, b.x + 8, b.y + b.r * .7, b.r * 1.05, b.r * .4, .45);
    g.save(); g.translate(b.x, b.y);
    circle(g, 0, 0, b.r, rg(g, -b.r * .35, -b.r * .35, 2, 0, 0, b.r * 1.1, ['#ffffff', '#f0f0f0', '#b9bec8']));
    g.save(); g.beginPath(); g.arc(0, 0, b.r, 0, TAU); g.clip(); g.rotate(b.spin);
    const pent = (cx, cy, s) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; g.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s); } g.closePath(); g.fillStyle = '#1d2230'; g.fill(); };
    pent(0, 0, b.r * .32); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; pent(Math.cos(a) * b.r * .82, Math.sin(a) * b.r * .82, b.r * .3); }
    g.restore();
    circle(g, -b.r * .35, -b.r * .38, b.r * .22, 'rgba(255,255,255,.65)');
    g.restore();
    if (!b.moving && this.status === 'running') { g.save(); g.globalAlpha = .5 + .3 * Math.sin(t * 5); circle(g, b.x, b.y, b.r * 1.9, null, '#ffe680', 4); g.restore(); }
  }
  draw(g, t) {
    g.drawImage(Football.bg(), 0, 0);
    this.drawGoal(g, t);
    this.drawKeeper(g, t);
    if (this.defender) { const d = this.defender; shadow(g, d.x, d.y + 40, 40, 14, .4); rrect(g, d.x - 26, d.y - 50, 52, 90, 20, '#2f6bff', '#fff', 3); circle(g, d.x, d.y - 62, 20, '#ffd6b0'); }
    this.drawBall(g, this.ball, t);
    if (this.status === 'running' && !this.ball.moving) { g.save(); g.globalAlpha = .35; g.setLineDash([14, 14]); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(this.ball.x, this.ball.y - this.ball.r - 10); g.lineTo(640, GOAL.y + 30); g.stroke(); g.restore(); }
  }
  drawTutorial(g, t, i, k) {
    const b = this.ball; const ang = i === 1 ? 0 : Math.PI / 2, fx = b.x + Math.cos(ang) * b.r * 1.4, fy = b.y + Math.sin(ang) * b.r * 1.4;
    g.save(); g.globalAlpha = .9; ellipse(g, fx, fy + 10, 24, 40, 'rgba(255,255,255,.85)'); g.restore();
    const ex = b.x - Math.cos(ang) * 160, ey = b.y - Math.sin(ang) * 160; g.save(); g.strokeStyle = '#ffe680'; g.lineWidth = 8; g.setLineDash([16, 12]); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(ex, ey); g.stroke(); g.restore();
  }
  drawIcon(g, x, y, s) { this.drawBall(g, { x, y, r: s * .45, spin: 0, moving: true }, 0); }
}
register(Football);
