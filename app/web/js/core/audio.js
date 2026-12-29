// Tamamen yerel sentez ses motoru: efektler, polifonik nota, ritim ve hafif müzik döngüsü.
// Kayıt/dış dosya yok; ani yüksek ses yok (sıkıştırıcı + düşük master).
let ctx = null, master = null, sfxBus = null, musicBus = null, comp = null, noiseBuf = null;
let muted = false, volume = 0.7, musicVol = 0.35, music = null;

function ensure() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = muted ? 0 : volume;
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9;
    musicBus = ctx.createGain(); musicBus.gain.value = musicVol;
    sfxBus.connect(comp); musicBus.connect(comp); comp.connect(master); master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
  return ctx;
}
export function resume() { ensure(); if (ctx && ctx.state !== 'running') ctx.resume().catch(() => { }); }
export function setMuted(m) { muted = !!m; if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, .05); }
export function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master && !muted) master.gain.setTargetAtTime(volume, ctx.currentTime, .05); }
export function setMusicVolume(v) { musicVol = Math.max(0, Math.min(1, v)); if (musicBus) musicBus.gain.setTargetAtTime(musicVol, ctx.currentTime, .1); }
export const isMuted = () => muted;
export function now() { return ctx ? ctx.currentTime : 0; }

function env(g, t, a, peak, d, sustain = 0.0001, r = 0.1) {
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + a + d);
  if (r) g.gain.exponentialRampToValueAtTime(0.0001, t + a + d + r);
}
function osc(type, f, t, dur, peak = .2, bus = sfxBus, a = .008, detune = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  env(g, t, a, peak, dur, 0.0001, 0); o.connect(g); g.connect(bus); o.start(t); o.stop(t + a + dur + .05); return o;
}
function noise(t, dur, peak, type = 'bandpass', freq = 2000, q = 1, bus = sfxBus) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; env(g, t, .002, peak, dur, 0.0001, 0);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .05); return f;
}

export const sfx = {
  pop(pitch = 1) { if (!ensure()) return; const t = ctx.currentTime; noise(t, .08, .5, 'bandpass', 1800 * pitch, 1.2); const o = osc('sine', 520 * pitch, t, .14, .22); o.frequency.exponentialRampToValueAtTime(1300 * pitch, t + .1); osc('triangle', 1560 * pitch, t + .03, .1, .07); },
  coin(pitch = 1) { if (!ensure()) return; const t = ctx.currentTime; osc('square', 988 * pitch, t, .07, .06); osc('square', 1319 * pitch, t + .07, .22, .06); osc('sine', 1976 * pitch, t + .07, .25, .05); },
  hit() { if (!ensure()) return; const t = ctx.currentTime; noise(t, .18, .35, 'lowpass', 600); const o = osc('sawtooth', 160, t, .22, .12); o.frequency.exponentialRampToValueAtTime(60, t + .2); },
  soft() { if (!ensure()) return; const t = ctx.currentTime; osc('sine', 392, t, .16, .12); osc('sine', 330, t + .12, .25, .1); },
  good() { if (!ensure()) return; const t = ctx.currentTime;[523.25, 659.25, 783.99].forEach((f, i) => osc('triangle', f, t + i * .07, .25, .12)); },
  win() { if (!ensure()) return; const t = ctx.currentTime;[523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => { osc('triangle', f, t + i * .12, .35, .13); osc('sine', f / 2, t + i * .12, .35, .06); }); for (let i = 0; i < 6; i++) noise(t + .6 + i * .05, .2, .06, 'highpass', 5000); },
  whoosh() { if (!ensure()) return; const t = ctx.currentTime; const f = noise(t, .35, .18, 'bandpass', 400, 2); f.frequency.exponentialRampToValueAtTime(3000, t + .3); },
  jump() { if (!ensure()) return; const t = ctx.currentTime; const o = osc('square', 300, t, .2, .06); o.frequency.exponentialRampToValueAtTime(800, t + .18); },
  tick() { if (!ensure()) return; const t = ctx.currentTime; osc('sine', 1200, t, .04, .08); },
  cheer() { if (!ensure()) return; const t = ctx.currentTime; for (let i = 0; i < 14; i++) noise(t + i * .03, .5, .05, 'bandpass', 900 + Math.random() * 1600, 3); sfx.win(); },
  count(n) { if (!ensure()) return; const t = ctx.currentTime; osc('sine', n > 0 ? 660 : 990, t, n > 0 ? .15 : .4, .15); },
  kick(t) { if (!ensure()) return; t = t ?? ctx.currentTime; const o = osc('sine', 150, t, .22, .5, musicBus, .002); o.frequency.exponentialRampToValueAtTime(45, t + .18); },
  hat(t, open = false) { if (!ensure()) return; t = t ?? ctx.currentTime; noise(t, open ? .18 : .05, .12, 'highpass', 7000, 1, musicBus); },
  snare(t) { if (!ensure()) return; t = t ?? ctx.currentTime; noise(t, .16, .25, 'bandpass', 1800, .8, musicBus); osc('triangle', 220, t, .1, .1, musicBus); },
  // Hayvan sesleri: biçimlendirici (formant) sentezi — kaynak + ünlü filtreleri + titreşim/hırıltı.
  // Süre (sn) döndürür; oyun, sesli yönergeyi bu sürenin ardına koyar.
  animal(kind, t0) {
    if (!ensure()) return 0; const t = t0 ?? ctx.currentTime + .02;
    const A = ANIMAL_CALLS[kind]; if (!A) return 0;
    return A(t);
  },
  splash(size = 1) { if (!ensure()) return; const t = ctx.currentTime; const f = noise(t, .35 * size, .22 * Math.min(1.4, size), 'bandpass', 900, .7); f.frequency.exponentialRampToValueAtTime(320, t + .3); noise(t + .02, .18, .12, 'highpass', 3500); for (let i = 0; i < 5; i++) { const o = osc('sine', 600 + Math.random() * 900, t + .05 + i * .045, .05, .03); o.frequency.exponentialRampToValueAtTime(1800 + Math.random() * 900, t + .1 + i * .045); } },
  drip() { if (!ensure()) return; const t = ctx.currentTime; const o = osc('sine', 700 + Math.random() * 300, t, .09, .07); o.frequency.exponentialRampToValueAtTime(1900, t + .07); },
  bonk() { if (!ensure()) return; const t = ctx.currentTime; const o = osc('sine', 420, t, .18, .22, sfxBus, .002); o.frequency.exponentialRampToValueAtTime(130, t + .16); noise(t, .06, .2, 'lowpass', 1200); osc('triangle', 1250, t + .01, .08, .05); },
  dirt() { if (!ensure()) return; const t = ctx.currentTime; for (let i = 0; i < 6; i++) noise(t + i * .025, .06, .08, 'bandpass', 500 + Math.random() * 900, 1.5); },
  chalk() { if (!ensure()) return; const t = ctx.currentTime; noise(t, .07, .08, 'highpass', 2500, .7); },
  sizzle() { if (!ensure()) return; const t = ctx.currentTime; const f = noise(t, .6, .1, 'highpass', 4000, .5); f.frequency.linearRampToValueAtTime(6000, t + .5); },
  rumble(d = 1.2) { if (!ensure()) return; const t = ctx.currentTime; const o = osc('sine', 48, t, d, .25, sfxBus, .25); o.frequency.linearRampToValueAtTime(36, t + d); noise(t, d, .1, 'lowpass', 180, .8); },
  hop(n = 1) { if (!ensure()) return; const t = ctx.currentTime; const o = osc('sine', 330 + n * 18, t, .12, .12); o.frequency.exponentialRampToValueAtTime(660 + n * 30, t + .1); noise(t, .04, .08, 'lowpass', 900); },
};

// ------------------------------------------------------------------ biçimlendirici ses sentezi
// Kaynak (testere/kare) + gürültü -> paralel bant geçiren ünlü filtreleri (F1..F3) -> zarf.
// f0: [[sn, Hz]...], form: [[sn, [F1,F2,F3]]...]; vib: [Hz, sapma]; am: [Hz, derinlik] (hırıltı/çatırtı).
function voice(t, o) {
  const { dur = .5, f0 = [[0, 300]], form = [[0, [700, 1200, 2600]]], q = [6, 8, 10], fg = [1, .6, .3], src = 'sawtooth', noiseMix = 0, vib = null, am = null,
    peak = .22, attack = .02, release = .08, nf = 2500 } = o;
  const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(peak, t + attack);
  out.gain.setValueAtTime(peak, t + Math.max(attack, dur - release)); out.gain.exponentialRampToValueAtTime(0.0001, t + dur); out.connect(sfxBus);
  const amp = ctx.createGain(); amp.gain.value = 1; amp.connect(out);
  if (am) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = am[0]; lg.gain.value = am[1] * .5; amp.gain.value = 1 - am[1] * .5; l.connect(lg); lg.connect(amp.gain); l.start(t); l.stop(t + dur + .05); }
  const bank = form[0][1].map((f, i) => { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.Q.value = q[i] || 6; b.frequency.setValueAtTime(f, t); g.gain.value = (fg[i] ?? .3) * 2.2; b.connect(g); g.connect(amp); return b; });
  for (const [dt, fs] of form.slice(1)) fs.forEach((f, i) => bank[i]?.frequency.linearRampToValueAtTime(f, t + dt));
  const s = ctx.createOscillator(); s.type = src; s.frequency.setValueAtTime(f0[0][1], t);
  for (const [dt, f] of f0.slice(1)) s.frequency.linearRampToValueAtTime(f, t + dt);
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib[0]; lg.gain.value = vib[1]; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + dur + .05); }
  const sg = ctx.createGain(); sg.gain.value = 1 - noiseMix * .7; s.connect(sg); bank.forEach(b => sg.connect(b)); s.start(t); s.stop(t + dur + .05);
  if (noiseMix > 0) { const n = ctx.createBufferSource(), nfl = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = noiseBuf; nfl.type = 'lowpass'; nfl.frequency.value = nf; ng.gain.value = noiseMix * 1.4; n.connect(nfl); nfl.connect(ng); bank.forEach(b => ng.connect(b)); n.start(t, Math.random() * .4); n.stop(t + dur + .05); }
}
const ANIMAL_CALLS = {
  // "miyaav": i -> a -> u ünlü kayması, perde önce yükselip iner
  cat: t => { voice(t, { dur: .82, f0: [[0, 470], [.22, 720], [.5, 640], [.82, 430]], form: [[0, [380, 2300, 3100]], [.25, [900, 1550, 2800]], [.62, [720, 1150, 2600]], [.82, [420, 850, 2400]]], q: [7, 10, 12], fg: [1, .75, .35], vib: [6.5, 10], peak: .2, attack: .07, release: .2, noiseMix: .06 }); return .85; },
  // "hav hav": sert atak, gürültülü iki havlama + göğüs rezonansı
  dog: t => { for (const d of [0, .34]) { voice(t + d, { dur: .2, f0: [[0, 430], [.04, 360], [.2, 210]], form: [[0, [650, 1350, 2500]], [.2, [520, 1050, 2300]]], q: [5, 6, 8], fg: [1, .7, .3], peak: .3, attack: .006, release: .08, noiseMix: .32, nf: 3500 }); const o = osc('sine', 170, t + d, .12, .18, sfxBus, .004); o.frequency.exponentialRampToValueAtTime(90, t + d + .12); } return .6; },
  // tavşan ses çıkarmaz: iki ayak vuruşu + kıtır kıtır havuç
  rabbit: t => { for (const d of [0, .24]) { const o = osc('sine', 95, t + d, .14, .35, sfxBus, .003); o.frequency.exponentialRampToValueAtTime(45, t + d + .12); noise(t + d, .05, .12, 'lowpass', 500); } for (let i = 0; i < 5; i++) noise(t + .55 + i * .085, .045, .1, 'bandpass', 2200 + Math.random() * 1500, 2.5); return .98; },
  // ayı: alçak, pürüzlü hırlama (genlik modülasyonu)
  bear: t => { voice(t, { dur: 1.05, f0: [[0, 88], [.35, 112], [1.05, 78]], form: [[0, [420, 820, 2100]], [.5, [520, 900, 2200]], [1.05, [380, 760, 1900]]], q: [4, 5, 6], fg: [1, .55, .2], am: [27, .75], noiseMix: .3, nf: 900, peak: .34, attack: .14, release: .25 }); return 1.05; },
  // kurbağa: "vı-rak" darbe dizisi
  frog: t => { for (const d of [0, .42]) voice(t + d, { dur: .26, f0: [[0, 105], [.18, 120], [.26, 150]], src: 'square', form: [[0, [480, 1150, 2400]], [.26, [600, 1350, 2500]]], q: [6, 8, 9], fg: [1, .55, .2], am: [38, .95], peak: .3, attack: .015, release: .06, noiseMix: .1 }); return .7; },
  // kuş: hızlı yukarı süzülen cıvıltılar
  bird: t => { const n = 6; for (let i = 0; i < n; i++) { const st = t + i * .085 + (i > 2 ? .12 : 0); const o = osc('sine', 3100 + (i % 3) * 300, st, .055, .09, sfxBus, .004); o.frequency.exponentialRampToValueAtTime(4700 + (i % 2) * 400, st + .05); const o2 = osc('sine', 6200, st, .035, .015, sfxBus, .004); o2.frequency.exponentialRampToValueAtTime(9000, st + .03); } return .75; },
  // baykuş: yumuşak "hu ... hu-huuu", nefesli
  owl: t => { const hoot = (d, len, f) => { const o = osc('sine', f, t + d, len, .22, sfxBus, .06); o.frequency.linearRampToValueAtTime(f * .93, t + d + len); osc('sine', f * 2, t + d, len, .02, sfxBus, .06); noise(t + d, len, .03, 'lowpass', 700); }; hoot(0, .32, 395); hoot(.62, .16, 380); hoot(.86, .55, 372); return 1.45; },
  // ördek: genizden, burunsu "vak vak vak"
  duck: t => { for (const d of [0, .2, .42]) voice(t + d, { dur: .16, f0: [[0, 260], [.16, 190]], form: [[0, [950, 1600, 2700]], [.16, [750, 1450, 2500]]], q: [9, 13, 15], fg: [1, .9, .5], am: [65, .35], peak: .3, attack: .008, release: .05, noiseMix: .18, nf: 4000 }); return .6; },
};

// Polifonik nota: on/off (ayak bırakınca söner)
const voices = new Map();
export function noteOn(id, freq, vel = .22, timbre = 'bell') {
  if (!ensure()) return; noteOff(id); const t = ctx.currentTime, out = ctx.createGain(); out.connect(sfxBus);
  const parts = timbre === 'bell' ? [[1, vel], [2, vel * .35], [3, vel * .12], [4.01, vel * .06]] : [[1, vel], [2, vel * .2]];
  const oscs = parts.map(([m, a]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = m === 1 ? 'triangle' : 'sine'; o.frequency.value = freq * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + .006); g.gain.exponentialRampToValueAtTime(a * .35, t + .4 / m); o.connect(g); g.connect(out); o.start(t); return { o, g }; });
  voices.set(id, { out, oscs, t });
}
export function noteOff(id) {
  const v = voices.get(id); if (!v || !ctx) return; voices.delete(id);
  const t = ctx.currentTime; v.oscs.forEach(({ o, g }) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, .12); o.stop(t + .8); });
}
export function allNotesOff() { [...voices.keys()].forEach(noteOff); }

// Basit üretken müzik döngüsü (sakin, düşük ses). bpm, akor dizisi, karakter.
export function startMusic(style = 'happy', bpm = 100) {
  stopMusic(); if (!ensure()) return;
  const prog = { happy: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], space: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], calm: [[0, 4, 7, 11], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 17]], drive: [[0, 3, 7], [10, 14, 17], [8, 12, 15], [7, 11, 14]] }[style] || [[0, 4, 7]];
  const root = { happy: 60, space: 57, calm: 62, drive: 57 }[style] || 60;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const spb = 60 / bpm; let step = 0, next = ctx.currentTime + .1;
  const drums = style === 'drive' || style === 'happy';
  const timer = setInterval(() => {
    if (!ctx) return;
    while (next < ctx.currentTime + .25) {
      const bar = Math.floor(step / 8) % prog.length, ch = prog[bar], s8 = step % 8;
      const f = mtof(root + ch[s8 % ch.length] + (s8 >= 4 ? 12 : 0));
      osc('triangle', f, next, spb * .45, .045, musicBus, .01);
      if (s8 === 0) { osc('sine', mtof(root - 12 + ch[0]), next, spb * 3.5, .09, musicBus, .02); osc('sine', mtof(root + ch[1]), next, spb * 3.6, .025, musicBus, .3); }
      if (drums) { if (s8 % 4 === 0) sfx.kick(next); if (s8 % 4 === 2) sfx.snare(next); sfx.hat(next); }
      next += spb / 2; step++;
    }
  }, 60);
  music = { timer, style, bpm, start: ctx.currentTime };
}
export function stopMusic() { if (music) clearInterval(music.timer); music = null; }
export function musicBeat() { if (!music || !ctx) return null; const spb = 60 / music.bpm; return ((ctx.currentTime - music.start) / spb); }

// Türkçe sesli yönerge: önce Python köprüsü (Windows yerel TTS), yoksa tarayıcı.
let speaker = null;
export function setSpeaker(fn) { speaker = fn; }
export function say(s, prio = false) {
  if (muted || !s) return;
  if (speaker) { speaker(s, prio); return; }
  try { const u = new SpeechSynthesisUtterance(s); u.lang = 'tr-TR'; u.rate = 0.95; if (prio) speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { }
}
