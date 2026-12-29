// Oyun temel sınıfı: ortak yaşam döngüsü, HUD ve ekran katmanları.
// Durumlar: ready -> tutorial -> countdown -> running <-> paused -> win | over
import { W, H, TAU, clamp, ease, easeOutBack, rng, fmtTime, PROFILES } from './util.js';
import { text, rrect, circle, star, glow, lg, FONT } from './gfx.js';
import { FX } from './fx.js';
import * as audio from './audio.js';

export class Game {
  static meta = { id: 'base', title: 'Oyun', tagline: '', category: '', color: '#4dc5ff', music: 'happy', bpm: 100, tutorial: [] };
  constructor(opts = {}) {
    this.random = opts.random || Math.random;
    this.fx = new FX();
    this.feet = () => [];          // sahne tarafından bağlanır (ayak konumları)
    this.reset(opts.profile || 'child');
  }
  get meta() { return this.constructor.meta; }
  reset(profile = this.profile || 'child', seed) {
    this.profile = PROFILES[profile] ? profile : 'child';
    this.P = PROFILES[this.profile];
    if (seed !== undefined) this.random = rng(seed);
    this.status = 'ready'; this.time = 0; this.score = 0; this.hits = 0; this.misses = 0; this.combo = 0;
    this.stage = 1; this.stages = 3; this.goal = 0; this.phaseT = 0; this.banner = null; this.feedback = null;
    this.fx.clear(); this.events = [];
    this.setup();
  }
  setup() { }
  // ---- yaşam döngüsü
  start(skipTutorial = false) {
    if (this.status === 'win' || this.status === 'over') this.reset(this.profile);
    if (this.status === 'paused') { this.status = 'running'; return; }
    this.status = skipTutorial || !this.meta.tutorial.length ? 'countdown' : 'tutorial';
    this.phaseT = 0; this.tutIndex = -1;
    if (this.status === 'countdown') this.countdownStart();
  }
  countdownStart() { this.status = 'countdown'; this.phaseT = 0; this.lastCount = 4; audio.say('Hazır mısın?'); }
  pause() { if (['running', 'countdown', 'tutorial'].includes(this.status)) { this.prevStatus = this.status; this.status = 'paused'; audio.allNotesOff(); } }
  resume() { if (this.status === 'paused') { this.status = this.prevStatus === 'tutorial' ? 'tutorial' : 'countdown'; this.phaseT = 0; this.lastCount = 4; } }
  togglePause() { this.status === 'paused' ? this.resume() : this.pause(); }
  finish(win, title) { if (this.status !== 'running') return; this.status = win ? 'win' : 'over'; this.phaseT = 0; this.endTitle = title || (win ? 'HARİKA!' : 'TEKRAR DENEYELİM!'); audio.allNotesOff(); win ? audio.sfx.win() : audio.sfx.soft(); audio.say(win ? 'Tebrikler! Görevi tamamladın.' : 'Güzel denemeydi. Bir daha oynayalım mı?', true); this.emit('end', { win, score: this.score }); }
  emit(type, data = {}) { this.events.push({ type, ...data, t: this.time }); }
  say(s, prio) { audio.say(s, prio); }
  flash(msg, color = '#ffffff', dur = 1.4) { this.feedback = { msg, color, until: this.time + dur, at: this.time }; }
  showBanner(msg, sub = '', dur = 2.2) { this.banner = { msg, sub, at: this.time, dur }; }
  step(dt) {
    dt = clamp(dt, 0, .05); this.phaseT += dt; this.fx.step(dt);
    if (this.status === 'tutorial') {
      const steps = this.meta.tutorial, per = 4.2, i = Math.floor(this.phaseT / per);
      if (i !== this.tutIndex && i < steps.length) { this.tutIndex = i; audio.say(steps[i].say || steps[i].text, i === 0); }
      this.tutorialStep?.(dt, this.phaseT % per / per, i);
      if (i >= steps.length) this.countdownStart();
      return;
    }
    if (this.status === 'countdown') {
      const n = 3 - Math.floor(this.phaseT / .8);
      if (n !== this.lastCount && n >= 0) { this.lastCount = n; audio.sfx.count(n); }
      if (this.phaseT >= 3.2) { this.status = 'running'; this.phaseT = 0; audio.say(this.goText || 'Başla!'); }
      this.idle?.(dt); return;
    }
    if (this.status === 'running') { this.time += dt; this.update(dt); return; }
    if (this.status === 'ready') this.idle?.(dt);
  }
  update(dt) { }
  touch(ev) { return false; }
  action(name) { }
  pose(persons) { }
  // ---- ilerleme / HUD bilgisi
  get progress() { return 0; }
  get timeLeft() { return null; }
  hudExtra() { return ''; }
  starCount() { const p = this.progress; return p >= 1 ? 3 : p >= .66 ? 2 : p >= .33 ? 1 : 0; }

  // ---- çizim
  render(g, t) {
    this.draw(g, t);
    this.fx.draw(g);
    this.drawHUD(g, t);
    this.drawOverlay(g, t);
  }
  draw(g, t) { g.fillStyle = '#123'; g.fillRect(0, 0, W, H); }
  drawHUD(g, t) {
    if (!['running', 'paused', 'countdown'].includes(this.status)) return;
    const c = this.meta.color;
    // skor
    rrect(g, 18, 14, 210, 64, 32, 'rgba(6,14,32,.62)', c + '99', 3);
    star(g, 52, 46, 20, '#ffd24a'); text(g, String(Math.floor(this.score)), 140, 47, 36, '#fff');
    // ilerleme
    const p = clamp(this.progress, 0, 1);
    if (this.progressVisible !== false && this.profile !== 'toddler') {
      rrect(g, 440, 22, 400, 30, 15, 'rgba(6,14,32,.62)', c + '88', 3);
      if (p > 0) rrect(g, 444, 26, 392 * p, 22, 11, lg(g, 444, 0, 836, 0, [c, '#ffffff']));
      for (let s = 1; s < this.stages; s++) circle(g, 440 + 400 * s / this.stages, 37, 6, '#0b1630', '#ffffffaa', 2);
      text(g, `ETAP ${this.stage}`, 640, 70, 20, '#dff', { stroke: 'rgba(0,0,0,.6)', sw: 4 });
    }
    const tl = this.timeLeft;
    if (tl !== null && tl !== undefined) {
      rrect(g, W - 168, 14, 150, 64, 32, 'rgba(6,14,32,.62)', tl < 10 ? '#ff8a7a' : c + '99', 3);
      const a = clamp(tl / (this.duration || 60), 0, 1);
      g.save(); g.beginPath(); g.arc(W - 136, 46, 18, -Math.PI / 2, -Math.PI / 2 + a * TAU); g.strokeStyle = tl < 10 ? '#ff8a7a' : '#7ff0ff'; g.lineWidth = 6; g.stroke(); g.restore();
      text(g, fmtTime(tl), W - 76, 47, 32, tl < 10 ? '#ffb3a8' : '#fff');
    }
    const ex = this.hudExtra(); if (ex) text(g, ex, 240 + 0, 47, 24, '#e8f6ff', { align: 'left' });
    // banner
    if (this.banner && this.time - this.banner.at < this.banner.dur) {
      const k = (this.time - this.banner.at) / this.banner.dur, a = k < .15 ? k / .15 : k > .8 ? (1 - k) / .2 : 1, s = easeOutBack(Math.min(1, k / .2));
      g.save(); g.globalAlpha = a; g.translate(640, 330); g.scale(s, s);
      rrect(g, -330, -70, 660, 140, 40, 'rgba(8,16,40,.78)', c, 5); text(g, this.banner.msg, 0, -12, 64, '#fff'); if (this.banner.sub) text(g, this.banner.sub, 0, 42, 28, '#cfe');
      g.restore();
    }
    if (this.feedback && this.time < this.feedback.until) {
      const k = (this.time - this.feedback.at) / (this.feedback.until - this.feedback.at);
      g.save(); g.globalAlpha = k > .75 ? (1 - k) / .25 : 1; text(g, this.feedback.msg, 640, (this.feedbackY || 120) + (1 - Math.min(1, k * 5)) * 20, 46, this.feedback.color); g.restore();
    }
  }
  drawOverlay(g, t) {
    const m = this.meta;
    if (this.status === 'ready') {
      g.save(); g.fillStyle = 'rgba(4,10,26,.55)'; g.fillRect(0, 0, W, H);
      const bob = Math.sin(t * 2) * 6;
      this.drawIcon?.(g, 640, 250 + bob, 120, t);
      text(g, m.title, 640, 420, 84, '#fff'); text(g, m.tagline, 640, 490, 30, '#d6f3ff', { maxW: 1100 });
      rrect(g, 470, 545, 340, 70, 35, m.color + 'cc', '#ffffff', 4); text(g, '▶  BAŞLAMAYA HAZIR', 640, 581, 28, '#fff');
      text(g, `Profil: ${this.P.name}`, 640, 650, 22, '#bfe');
      g.restore();
    } else if (this.status === 'tutorial') {
      const steps = m.tutorial, per = 4.2, i = Math.min(steps.length - 1, Math.floor(this.phaseT / per)), k = (this.phaseT % per) / per;
      this.drawTutorial?.(g, t, i, k);
      g.save(); rrect(g, 190, 586, 900, 104, 30, 'rgba(6,14,34,.8)', m.color, 4);
      text(g, steps[i].text, 640, 626, 34, '#fff', { maxW: 860 });
      for (let j = 0; j < steps.length; j++) circle(g, 640 + (j - (steps.length - 1) / 2) * 26, 668, 7, j <= i ? m.color : '#ffffff44');
      text(g, 'NASIL OYNANIR', 640, 556, 22, m.color, { stroke: 'rgba(0,0,0,.7)' });
      g.restore();
    } else if (this.status === 'countdown') {
      const n = 3 - Math.floor(this.phaseT / .8), k = (this.phaseT % .8) / .8;
      g.save(); g.globalAlpha = 1 - k * .6; const s = 1.4 - ease(k) * .5;
      g.translate(640, 360); g.scale(s, s); circle(g, 0, 0, 120, 'rgba(6,14,32,.6)', m.color, 8);
      text(g, n > 0 ? String(n) : 'BAŞLA!', 0, 6, n > 0 ? 130 : 64, '#fff'); g.restore();
    } else if (this.status === 'paused') {
      g.save(); g.fillStyle = 'rgba(2,6,18,.66)'; g.fillRect(0, 0, W, H);
      circle(g, 640, 300, 90, 'rgba(255,255,255,.1)', '#fff', 6); g.fillStyle = '#fff'; g.fillRect(605, 255, 24, 90); g.fillRect(651, 255, 24, 90);
      text(g, 'DURAKLATILDI', 640, 450, 64, '#fff'); text(g, this.pauseReason || 'Devam etmek için yetişkin panelini kullanın', 640, 515, 28, '#cde', { maxW: 1100 });
      g.restore();
    } else if (this.status === 'win' || this.status === 'over') {
      const k = Math.min(1, this.phaseT / .6);
      g.save(); g.fillStyle = `rgba(4,10,26,${.6 * k})`; g.fillRect(0, 0, W, H);
      g.translate(640, 330); g.scale(easeOutBack(k), easeOutBack(k));
      rrect(g, -380, -220, 760, 420, 50, 'rgba(10,22,52,.92)', m.color, 6);
      text(g, this.endTitle, 0, -150, 66, '#fff');
      const st = this.starCount();
      for (let i = 0; i < 3; i++) { const on = i < st, sx = (i - 1) * 130, sy = i === 1 ? -50 : -30, pop = clamp((this.phaseT - .5 - i * .25) * 4, 0, 1); if (on && pop > 0) glow(g, sx, sy, 80, '#ffd24a', .6 * pop); star(g, sx, sy, 52 * (on ? .7 + .3 * easeOutBack(pop) : 1), on && pop > 0 ? '#ffd24a' : '#ffffff22'); }
      text(g, `PUAN  ${Math.floor(this.score)}`, 0, 60, 48, '#bff');
      text(g, this.endSub?.() || '', 0, 112, 28, '#dfe');
      text(g, 'Tekrar oynamak için yetişkin panelinden ▶', 0, 165, 22, '#9cc');
      g.restore();
      if (this.status === 'win' && Math.random() < .25) this.fx.confetti(200 + Math.random() * 880, 60, ['#ff647b', '#4dc5ff', '#79ec8c', '#ffdb63', '#b59bff']);
    }
  }
}

export const REGISTRY = new Map();
export function register(cls) { REGISTRY.set(cls.meta.id, cls); return cls; }
