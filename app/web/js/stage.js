// Projeksiyon sahnesi: oyunları ve gece modunu TEK kez çizer; yönetici panelinden komut alır.
import { W, H, clamp, FLOOR_GAMES } from './core/util.js';
import { setQuality } from './core/realism.js';
import { REGISTRY } from './core/game.js';
import { InputRouter } from './core/input.js';
import { text, circle, rrect, footMarker, glow, lg } from './core/gfx.js';
import * as audio from './core/audio.js';
import './games/all.js';
import { Night } from './night/night.js';

const ui = document.getElementById('ui'), gl = document.getElementById('gl'), wrap = document.getElementById('wrap');
const g = ui.getContext('2d');
const input = new InputRouter();
const night = new Night();
const state = {
  mode: 'idle', game: null, gameId: 'bubbles', profile: 'child', inputMode: 'mouse', showFeet: true,
  calib: null, flipIds: new Set(FLOOR_GAMES), scale: 1, dpr: 1, frameTimes: [], fps: 0, lastStatus: 0, cameraRequired: false, staleSince: 0, autoPaused: false,
};
window.MKU_STAGE = { state, input, night, REGISTRY, audio };   // testler ve hata ayıklama için

// ------------------------------------------------------------------ boyutlandırma (letterbox)
function resize() {
  const s = Math.min(innerWidth / W, innerHeight / H), dpr = Math.min(2, devicePixelRatio || 1);
  state.scale = s; state.dpr = dpr; setQuality(s * dpr);
  const cw = Math.round(W * s), ch = Math.round(H * s);
  wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px';
  wrap.style.left = Math.round((innerWidth - cw) / 2) + 'px'; wrap.style.top = Math.round((innerHeight - ch) / 2) + 'px';
  for (const c of [ui, gl]) { c.style.width = cw + 'px'; c.style.height = ch + 'px'; }
  ui.width = Math.round(cw * dpr); ui.height = Math.round(ch * dpr);
  state.game?.onResize?.(cw, ch, dpr);
}
addEventListener('resize', resize); resize();

function toLogical(e) { const r = ui.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }

// ------------------------------------------------------------------ oyun yönetimi
function selectGame(id, profile = state.profile) {
  const Cls = REGISTRY.get(id); if (!Cls) return;
  state.game?.dispose?.();
  audio.stopMusic(); audio.allNotesOff();
  state.gameId = id; state.profile = profile; state.mode = 'game';
  const gm = new Cls({ profile, gl });
  gm.feet = () => input.footList().map(f => { const [x, y] = flipXY(f.x, f.y); return { x, y, player: f.player, grounded: f.grounded }; });
  gm.input = input;
  state.game = gm;
  input.mouseSplit = id === 'family';
  gl.style.visibility = gm.uses3D ? 'visible' : 'hidden';
  gm.onResize?.(parseFloat(ui.style.width), parseFloat(ui.style.height), state.dpr);
  night.stop();
  report(true);
}
function startGame(skipTutorial) {
  const gm = state.game; if (!gm) return;
  if (state.cameraRequired && input.stale()) { gm.pauseReason = 'Kamera görüntüsü yok. Yetişkin panelinden kamerayı kontrol edin.'; return; }
  audio.resume();
  if (gm.status === 'paused') gm.resume(); else gm.start(skipTutorial);
  if (!audio.isMuted() && gm.meta.music) audio.startMusic(gm.meta.music, gm.meta.bpm);
  state.autoPaused = false;
}

// 180° çevrilmiş oyun: fiziksel zemin (projektör) koordinatı -> oyun koordinatı
function flipped() { return state.mode === 'game' && state.flipIds.has(state.gameId); }
function flipXY(x, y) { return flipped() ? [W - x, H - y] : [x, y]; }
input.on(ev => {
  if (state.mode === 'game' && state.game) {
    if (flipped()) { ev = { ...ev, x: W - ev.x, y: H - ev.y }; }
    if (state.game.meta.id === 'family' && input.frozen && ev.source === 'camera') return; // kimlik belirsiz: skor dondur
    state.game.touch(ev);
  }
});

// ------------------------------------------------------------------ fare / klavye
ui.addEventListener('pointerdown', e => { audio.resume(); const [x, y] = toLogical(e); ui.setPointerCapture(e.pointerId); input.pointer('down', x, y, 'p' + e.pointerId); });
ui.addEventListener('pointermove', e => { if (e.buttons) { const [x, y] = toLogical(e); input.pointer('move', x, y, 'p' + e.pointerId); } });
ui.addEventListener('pointerup', e => { const [x, y] = toLogical(e); input.pointer('up', x, y, 'p' + e.pointerId); });
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'duck', KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'duck' };
addEventListener('keydown', e => {
  if (e.repeat) return;
  if (KEYS[e.code] && state.game) { e.preventDefault(); state.game.action(KEYS[e.code], true); }
  if (e.code === 'Escape') { if (state.mode === 'game') state.game?.pause(); else if (state.mode === 'night') night.togglePause(); }
  if (e.code === 'Space' || e.code === 'Enter') { if (state.mode === 'game') startGame(false); }
  if (e.code === 'KeyB') setBlack(!document.getElementById('black').classList.contains('on'));
  if (e.code === 'KeyM') audio.setMuted(!audio.isMuted());
  if (e.code === 'KeyC') document.body.classList.toggle('cursor');
});
addEventListener('keyup', e => { if (KEYS[e.code] && state.game) state.game.action(KEYS[e.code], false); });

function setBlack(on) { document.getElementById('black').classList.toggle('on', !!on); if (on) { state.game?.pause(); audio.allNotesOff(); } }

// ------------------------------------------------------------------ köprü (Qt WebChannel)
let bridge = null;
function command(cmd) {
  switch (cmd.type) {
    case 'select': selectGame(cmd.game, cmd.profile || state.profile); if (cmd.autostart) startGame(cmd.skipTutorial); break;
    case 'start': startGame(cmd.skipTutorial); break;
    case 'pause': state.game?.pause(); night.pause?.(true); break;
    case 'resume': state.mode === 'game' ? startGame() : night.pause?.(false); break;
    case 'restart': if (state.game) { state.game.reset(state.profile); startGame(true); } break;
    case 'action': state.game?.action(cmd.name, cmd.down !== false); break;
    case 'touch': input.pointer(cmd.kind || 'down', cmd.x, cmd.y, cmd.id || 'remote'); break;
    case 'profile': state.profile = cmd.profile; if (state.game) selectGame(state.gameId, cmd.profile); break;
    case 'mute': audio.setMuted(cmd.on); if (cmd.on) audio.stopMusic(); else if (state.game?.status === 'running' && state.game.meta.music) audio.startMusic(state.game.meta.music, state.game.meta.bpm); break;
    case 'volume': audio.setVolume(cmd.value); break;
    case 'music': audio.setMusicVolume(cmd.value); break;
    case 'black': setBlack(cmd.on); break;
    case 'tracking': input.camera(cmd.data); if (state.game?.pose) state.game.pose(cmd.data.persons || [], cmd.data); break;
    case 'inputMode': state.inputMode = cmd.mode; state.cameraRequired = cmd.mode === 'camera'; if (cmd.mode !== 'camera') input.releaseAll(); break;
    case 'showFeet': state.showFeet = !!cmd.on; break;
    case 'flip': state.flipIds = new Set(cmd.ids || []); break;
    case 'night': state.game?.pause(); audio.stopMusic(); state.mode = 'night'; gl.style.visibility = 'hidden'; night.apply(cmd.options || {}); night.start(); break;
    case 'nightOptions': night.apply(cmd.options || {}); break;
    case 'nightAction': night.action(cmd.name, cmd); break;
    case 'idle': state.game?.pause(); audio.stopMusic(); night.stop(); state.mode = 'idle'; gl.style.visibility = 'hidden'; break;
    case 'calib': state.mode = 'calib'; state.calib = cmd; gl.style.visibility = 'hidden'; state.game?.pause(); break;
    case 'calibEnd': state.mode = state.game ? 'game' : 'idle'; state.calib = null; if (state.game?.uses3D) gl.style.visibility = 'visible'; break;
  }
}
window.MKU_COMMAND = command;
function report(force = false) {
  const now = performance.now(); if (!force && now - state.lastStatus < 250) return; state.lastStatus = now;
  const gm = state.game;
  const ft = state.frameTimes.slice().sort((a, b) => a - b), p95 = ft.length ? ft[Math.floor(ft.length * .95)] : 0;
  const s = { mode: state.mode, game: state.gameId, profile: state.profile, status: gm?.status, score: gm ? Math.floor(gm.score) : 0, progress: gm?.progress ?? 0,
    stage: gm?.stage, timeLeft: gm?.timeLeft ?? null, fps: Math.round(state.fps), p95_ms: +p95.toFixed(1), night: night.status(), feet: input.footList().length, frozen: input.frozen };
  bridge?.reportState(JSON.stringify(s));
}
if (window.qt && window.QWebChannel) {
  new QWebChannel(qt.webChannelTransport, ch => {
    bridge = ch.objects.bridge;
    bridge.stageCommand.connect(json => { try { command(JSON.parse(json)); } catch (e) { console.error(e); } });
    audio.setSpeaker((s, prio) => bridge.speak(s, !!prio));
    bridge.stageReady();
  });
}

// ------------------------------------------------------------------ ana döngü
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  state.frameTimes.push(dt * 1000); if (state.frameTimes.length > 240) state.frameTimes.shift();
  state.fps = state.fps * .95 + (1 / Math.max(1e-3, dt)) * .05;
  const s = state.scale * state.dpr;
  g.setTransform(s, 0, 0, s, 0, 0);
  // kamera kaybı: oyun güvenli duraklar
  if (state.cameraRequired && state.mode === 'game' && state.game?.status === 'running' && input.stale()) {
    state.game.pauseReason = 'Kamera görüntüsü kesildi. Kontrol edip devam edin.'; state.game.pause(); state.autoPaused = true; input.releaseAll(); audio.say('Oyun duraklatıldı.');
  }
  if (state.mode === 'game' && state.game) {
    state.game.step(dt);
    g.clearRect(0, 0, W, H);
    if (flipped()) { g.save(); g.translate(W, H); g.rotate(Math.PI); state.game.render(g, now / 1000); g.restore(); }
    else state.game.render(g, now / 1000);
    if (state.showFeet && state.inputMode === 'camera') for (const f of input.footList()) footMarker(g, f, now / 1000);
  } else if (state.mode === 'night') {
    night.render(g, now);
  } else if (state.mode === 'calib') {
    drawCalib(g, state.calib, now / 1000);
  } else drawIdle(g, now / 1000);
  sendStageFrame(now);
  report();
  requestAnimationFrame(frame);
}

// Zemin dokunma algılaması için: projeksiyonun küçük gri kopyası (160×90) Python'a ~15 Hz gönderilir.
const snap = document.createElement('canvas'); snap.width = 160; snap.height = 90;
const sg = snap.getContext('2d', { willReadFrequently: true });
let lastSnap = 0;
function sendStageFrame(now) {
  if (!bridge || state.inputMode !== 'camera' || state.mode === 'calib' || now - lastSnap < 66) return;
  lastSnap = now;
  sg.fillStyle = '#000'; sg.fillRect(0, 0, 160, 90);
  if (gl.style.visibility === 'visible') sg.drawImage(gl, 0, 0, 160, 90);
  sg.drawImage(ui, 0, 0, 160, 90);
  if (document.getElementById('black').classList.contains('on')) { sg.fillStyle = '#000'; sg.fillRect(0, 0, 160, 90); }
  const d = sg.getImageData(0, 0, 160, 90).data, out = new Uint8Array(160 * 90);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  let bin = ''; for (let i = 0; i < out.length; i += 0x4000) bin += String.fromCharCode.apply(null, out.subarray(i, i + 0x4000));
  bridge.stageFrame(btoa(bin));
}

function drawIdle(g, t) {
  g.fillStyle = lg(g, 0, 0, W, H, ['#071428', '#0d2a4a', '#160c33']); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) glow(g, (i * 211 + t * 20 * (1 + i % 3)) % (W + 200) - 100, 100 + (i * 97) % 520, 30 + (i % 5) * 12, ['#2fb6ff', '#ff4f6d', '#5ee07a', '#ffcf3a', '#a878ff'][i % 5], .25);
  text(g, 'MKU Interactive Play', 640, 330, 80, '#fff'); text(g, 'Hareketle oyna · Yetişkin panelinden oyun seçin', 640, 410, 30, '#bfe');
}
function drawCalib(g, c, t) {
  g.fillStyle = (c && c.fill) || '#000'; g.fillRect(0, 0, W, H);
  if (!c) return;
  if (c.border) { g.strokeStyle = '#3cf'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); }
  for (const p of c.points || []) {
    const r = p.r || 18;
    if (p.style === 'blob') { circle(g, p.x, p.y, r, '#ffffff'); }
    else if (p.style === 'target') { circle(g, p.x, p.y, r * 2.2, null, p.color || '#ffcf3a', 4); g.strokeStyle = p.color || '#ffcf3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x - r * 3, p.y); g.lineTo(p.x + r * 3, p.y); g.moveTo(p.x, p.y - r * 3); g.lineTo(p.x, p.y + r * 3); g.stroke(); if (p.label) text(g, p.label, p.x, p.y - r * 3.6, 26, '#fff'); }
    else circle(g, p.x, p.y, r, p.color || '#fff', '#000', 2);
  }
  for (const v of c.vectors || []) { g.strokeStyle = '#ff5a5a'; g.lineWidth = 4; g.beginPath(); g.moveTo(v[0], v[1]); g.lineTo(v[2], v[3]); g.stroke(); circle(g, v[2], v[3], 7, '#ff5a5a'); }
  if (c.headline) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(240, 250, 800, 200); text(g, c.headline, 640, 320, 64, c.ok ? '#5f5' : '#ffcf3a'); if (c.sub) text(g, c.sub, 640, 395, 36, '#fff'); }
  if (c.message) text(g, c.message, 640, 690, 34, '#fff');
}

const params = new URLSearchParams(location.search);
if (params.get('flip') === '0') state.flipIds = new Set();   // ekran görüntüsü/küçük resim araçları için
if (params.get('game')) { selectGame(params.get('game'), params.get('profile') || 'child'); if (params.get('autostart')) startGame(params.get('skip') === '1'); }
if (params.get('night')) command({ type: 'night', options: { scene: params.get('night') } });
if (params.get('cursor')) document.body.classList.add('cursor');
requestAnimationFrame(frame);
