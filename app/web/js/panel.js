// Yetişkin paneli: Python köprüsüne JSON komut gönderir, durumları gösterir.
import { REGISTRY } from './core/game.js';
import { FLOOR_GAMES } from './core/util.js';
import './games/all.js';
import { NIGHT } from './night/legacy_state.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let bridge = null, settings = {}, selected = null, stage = {}, vision = {}, cameras = [], manual = null, nightOpts = { ...NIGHT.DEFAULTS };
const STATUS_TR = { ready: 'Hazır', tutorial: 'Anlatım', countdown: 'Geri sayım', running: 'Oynanıyor', paused: 'Duraklatıldı', win: 'Kazandı', over: 'Bitti' };
const EXTRA = { runner: '3B', dance: '1–2 kişi', family: '2 kişi', koi: 'Yeni', hopscotch: 'Yeni', river: 'Yeni', lava: 'Yeni', moles: 'Yeni', snow: 'Yeni', eggs: 'Yeni', treasure: 'Yeni', fireflies: 'Yeni', leaves: 'Yeni', puddles: 'Yeni', dino: 'Yeni', paint: 'Yeni', garden: 'Yeni', stars: 'Yeni', fruits: 'Yeni', traffic: 'Yeni', drums: 'Yeni', pizza: 'Yeni', sea: 'Yeni', homes: 'Yeni', snowman: 'Yeni', rocket: 'Yeni', fishing: 'Yeni', rainbow: 'Yeni', train: 'Yeni', shapes: 'Yeni', weather: 'Yeni', veggies: 'Yeni', feed: 'Yeni', teeth: 'Yeni', fire: 'Yeni', sounds: 'Yeni', watering: 'Yeni', sizes: 'Yeni', count: 'Yeni', parking: 'Yeni', cake: 'Yeni', babies: 'Yeni', socks: 'Yeni', feelings: 'Yeni', planets: 'Yeni', shells: 'Yeni', butterfly: 'Yeni', nest: 'Yeni', market: 'Yeni', stopgo: 'Yeni', shadows: 'Yeni', oddone: 'Yeni', jigsaw: 'Yeni', pattern: 'Yeni', fireworks: 'Yeni', vehicles: 'Yeni', icecream: 'Yeni', flies: 'Yeni', tidy: 'Yeni', cups: 'Yeni', carwash: 'Yeni', maze: 'Yeni', robot: 'Yeni', seasons: 'Yeni', lights: 'Yeni', mix: 'Yeni', bridge: 'Yeni', sandcastle: 'Yeni', postman: 'Yeni', turtle: 'Yeni', hide: 'Yeni', caterpillar: 'Yeni', bowling: 'Yeni', kites: 'Yeni', juice: 'Yeni', birds: 'Yeni', ship: 'Yeni', ripples: 'Yeni', stardust: 'Yeni', bloom: 'Yeni', ballpit: 'Yeni', sheep: 'Yeni', apples: 'Yeni', beach: 'Yeni', domino: 'Yeni', disco: 'Yeni', soap: 'Yeni', deepsea: 'Yeni', cookies: 'Yeni', clock: 'Yeni', mirror: 'Yeni', zen: 'Yeni', tower: 'Yeni', roads: 'Yeni', scale: 'Yeni', rain: 'Yeni', aurora: 'Yeni', missing: 'Yeni', dice: 'Yeni', ink: 'Yeni', gravity: 'Yeni', dots: 'Yeni', hoops: 'Yeni', soup: 'Yeni', kaleido: 'Yeni', tangram: 'Yeni', race: 'Yeni', chimes: 'Yeni', bus: 'Yeni', hotair: 'Yeni', meadow: 'Yeni', recycle: 'Yeni', bearsays: 'Yeni', torch: 'Yeni', firstsound: 'Yeni', measure: 'Yeni', mosaic: 'Yeni', keeper: 'Yeni', laser: 'Yeni', canal: 'Yeni', numline: 'Yeni', pinata: 'Yeni', boats: 'Yeni', syllable: 'Yeni', climb: 'Yeni', lanterns: 'Yeni', sequence: 'Yeni', bubblewrap: 'Yeni' };

function send(cmd, extra = {}) { const m = JSON.stringify({ cmd, ...extra }); if (bridge) bridge.panelCommand(m); else console.log('[panel→py]', m); }
const stageCmd = data => send('stage', { data });
function calibBanner(ok, msg) {
  $('#calBusy').hidden = true; const b = $('#calDone'); b.className = 'calDone ' + (ok ? 'ok' : 'bad'); b.hidden = false;
  b.querySelector('h3').textContent = ok ? '✓ Kalibrasyon tamam' : '⚠ Kalibrasyon tamamlanamadı';
  b.querySelector('p').textContent = msg + (ok ? ' Sıradaki adım: ⭐ Ayak hizalama (çocuk 5 sarı yıldıza sırayla basar).' : ' Alandaki herkes kamera görüşünden çıksın, ışık sabit kalsın ve tekrar deneyin; olmazsa ✋ Elle 4 köşe.');
  b.querySelector('.next').textContent = ok ? '⭐ Ayak hizalamaya geç' : '✨ Tekrar dene';
  b.querySelector('.next').onclick = () => { b.hidden = true; $(ok ? '#calAlign' : '#calAuto').click(); };
}
function toast(msg, level = 'info') { const d = document.createElement('div'); d.className = 'toast ' + level; d.textContent = msg; $('#toasts').append(d); setTimeout(() => d.remove(), level === 'error' ? 9000 : 5500); }

// ---------------------------------------------------------------- sekmeler
$$('#nav button').forEach(b => b.onclick = () => { $$('#nav button').forEach(x => x.classList.toggle('on', x === b)); $$('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab)); send('preview', { on: b.dataset.tab === 'camera' && $('#prevOn').checked }); });

// ---------------------------------------------------------------- oyunlar
const games = [...REGISTRY.values()].map(c => c.meta);
$('#cards').innerHTML = games.map(m => `<button class="gcard" data-id="${m.id}"><img src="assets/thumbs/${m.id}.jpg" onerror="this.style.visibility='hidden'"><div class="tags">${EXTRA[m.id] ? `<i>${EXTRA[m.id]}</i>` : ''}<i>${m.category}</i></div><div class="gt"><b>${m.title}</b><span>${m.tagline}</span></div></button>`).join('');
$$('#cards .gcard').forEach(b => b.onclick = () => selectGame(b.dataset.id));
function selectGame(id) { selected = id; $$('#cards .gcard').forEach(x => x.classList.toggle('on', x.dataset.id === id)); stageCmd({ type: 'select', game: id, profile: settings.profile }); renderGameOpts(); }
function renderGameOpts() {
  const o = $('#gameOpts'); o.innerHTML = '';
  if (selected === 'dance') o.innerHTML = '<button id="optSeated">🪑 Oturarak mod aç/kapa</button>';
  if (selected === 'family') o.innerHTML = '<button id="optMode">🤝 Yarış / Takım modu</button>';
  $('#optSeated') && ($('#optSeated').onclick = () => stageCmd({ type: 'action', name: 'seated' }));
  $('#optMode') && ($('#optMode').onclick = () => stageCmd({ type: 'action', name: 'mode' }));
  // her oyun için ayrı yön: zemin oyunları varsayılan 180° çevrili (yazılar projektör tarafında)
  if (selected) { const btn = document.createElement('button'); btn.id = 'optFlip'; btn.title = 'Oyun görüntüsünü 180° döndürür. Çocuk projektöre dönük oynar; gölgesi arkasına düşer, yazılar düz okunur.'; o.append(btn);
    btn.onclick = () => { const f = new Set(flipList()); f.has(selected) ? f.delete(selected) : f.add(selected); setFlip([...f]); }; markFlip(); }
}
$$('#profiles button').forEach(b => b.onclick = () => { settings.profile = b.dataset.p; markProfile(); stageCmd({ type: 'profile', profile: b.dataset.p }); });
function markProfile() { $$('#profiles button').forEach(x => x.classList.toggle('on', x.dataset.p === settings.profile)); }
$('#bStart').onclick = () => { if (!selected && stage.mode !== 'game') return toast('Önce bir oyun seçin.', 'warn'); stageCmd({ type: 'start', skipTutorial: true }); };
$('#bTutorial').onclick = () => { if (!selected) return toast('Önce bir oyun seçin.', 'warn'); stageCmd({ type: 'select', game: selected, profile: settings.profile, autostart: true, skipTutorial: false }); };
$('#bPause').onclick = () => stageCmd({ type: 'pause' });
$('#bResume').onclick = () => stageCmd({ type: 'resume' });
$('#bRestart').onclick = () => stageCmd({ type: 'restart' });
$('#bIdle').onclick = () => { selected = null; $$('#cards .gcard').forEach(x => x.classList.remove('on')); stageCmd({ type: 'idle' }); };
let black = false;
$('#bBlack').onclick = () => { black = !black; stageCmd({ type: 'black', on: black }); $('#bBlack').textContent = black ? '☀ Görüntüyü aç' : '⬛ Siyah'; };
$('#blackOn').onclick = () => { black = true; stageCmd({ type: 'black', on: true }); $('#bBlack').textContent = '☀ Görüntüyü aç'; };
$('#blackOff').onclick = () => { black = false; stageCmd({ type: 'black', on: false }); $('#bBlack').textContent = '⬛ Siyah'; };
const setMute = on => { settings.muted = on; stageCmd({ type: 'mute', on }); $('#bMute').textContent = on ? '🔇 Sessiz' : '🔊 Ses'; $('#muteBtn').textContent = on ? '🔊 Sesi aç' : '🔇 Sessiz'; };
$('#bMute').onclick = () => setMute(!settings.muted); $('#muteBtn').onclick = () => setMute(!settings.muted);

// ---------------------------------------------------------------- kamera
$('#camOpen').onclick = () => { const id = $('#camSel').value; if (!id) return toast('Kamera seçin.', 'warn'); send('camera.open', { id }); };
$('#camClose').onclick = () => send('camera.close');
$('#camRefresh').onclick = () => send('camera.refresh');
$$('#inputMode button').forEach(b => b.onclick = () => { setInputMode(b.dataset.m); send('inputMode', { mode: b.dataset.m }); });
function setInputMode(m) { settings.input_mode = m; $$('#inputMode button').forEach(x => x.classList.toggle('on', x.dataset.m === m)); }
$('#mirror').onchange = e => send('setting', { key: 'mirror', value: e.target.checked });
$('#flipFloor').onchange = e => setFlip(e.target.checked ? FLOOR_GAMES : []);
function flipList() { return settings.flip_games || FLOOR_GAMES; }
function setFlip(ids) { settings.flip_games = [...new Set(ids)]; send('setting', { key: 'flip_games', value: settings.flip_games }); markFlip(); }
function markFlip() { const f = flipList(); $('#flipFloor').checked = FLOOR_GAMES.every(id => f.includes(id)); $('#flipFloor').indeterminate = !$('#flipFloor').checked && FLOOR_GAMES.some(id => f.includes(id)); const b = $('#optFlip'); if (b) b.textContent = f.includes(selected) ? '↻ 180° çevrili (projektör tarafı)' : '↻ Çevrilmemiş: 180° çevir'; }
$('#showFeet').onchange = e => send('setting', { key: 'show_feet', value: e.target.checked });
$('#prevOn').onchange = e => send('preview', { on: e.target.checked });
$('#neutral').onclick = () => send('neutral');
$('#calAuto').onclick = () => send('calib.auto');
$('#calManual').onclick = () => send('calib.manual');
$('#calVerify').onclick = () => send('calib.verify');
$('#calAlign').onclick = () => send('calib.footalign');
$('#calTest').onclick = () => send('calib.test');
$('#testPattern').onclick = () => send('calib.test');
$('#calEnd').onclick = () => send('calib.end');
$('#floorSave').onclick = () => send('floor_cm', { w: +$('#floorW').value || 0, h: +$('#floorH').value || 0 });
$('#prevWrap').onclick = e => {
  if (!manual) return;
  const img = $('#prev'), r = img.getBoundingClientRect(), nw = img.naturalWidth, nh = img.naturalHeight; if (!nw) return;
  const s = Math.min(r.width / nw, r.height / nh), ox = r.left + (r.width - nw * s) / 2, oy = r.top + (r.height - nh * s) / 2;
  const x = (e.clientX - ox) / (nw * s), y = (e.clientY - oy) / (nh * s); if (x < 0 || x > 1 || y < 0 || y > 1) return;
  send('calib.click', { x, y });
};
addEventListener('keydown', e => { if (manual && (e.key === 'Backspace' || (e.ctrlKey && e.key === 'z'))) send('calib.undo'); });

// ---------------------------------------------------------------- ekran
$('#fullscreen').onchange = e => send('screen.fullscreen', { on: e.target.checked });

// ---------------------------------------------------------------- gece
$('#scenes').innerHTML = NIGHT.SCENES.map(s => `<button class="gcard" data-id="${s.id}"><img src="assets/thumbs/night_${s.id}.jpg" onerror="this.style.visibility='hidden'"><div class="tags"><i>${s.group}</i></div><div class="gt"><b>${s.name}</b><span>${s.detail}</span></div></button>`).join('');
$$('#scenes .gcard').forEach(b => b.onclick = () => { nightOpts.scene = b.dataset.id; markScene(); if (stage.mode === 'night') nightSet({ scene: b.dataset.id }); });
function markScene() { $$('#scenes .gcard').forEach(x => x.classList.toggle('on', x.dataset.id === nightOpts.scene)); }
function nightSet(o) { Object.assign(nightOpts, o); stageCmd({ type: 'nightOptions', options: o }); }
const rng = (id, key, out) => { $(id).oninput = e => { $(out).textContent = e.target.value; nightSet({ [key]: +e.target.value }); }; };
rng('#nBright', 'brightness', '#oBright'); rng('#nMotion', 'motion', '#oMotion'); rng('#nVol', 'volume', '#oVol');
$('#nTimer').onchange = e => nightSet({ timer: +e.target.value }); $('#nRotate').onchange = e => nightSet({ rotate: +e.target.value }); $('#nFrame').onchange = e => nightSet({ frame: e.target.value });
$('#nSound').onchange = e => nightSet({ sound: e.target.checked });
$('#nStart').onclick = () => { $$('#cards .gcard').forEach(x => x.classList.remove('on')); selected = null; stageCmd({ type: 'night', options: { ...nightOpts, sound: $('#nSound').checked } }); };
$('#nPause').onclick = () => stageCmd({ type: 'nightAction', name: 'togglePause' });
$('#nNext').onclick = () => stageCmd({ type: 'nightAction', name: 'next' });
$('#nStop').onclick = () => stageCmd({ type: 'idle' });
$('#nMedia').onclick = () => send('night.media');
$('#nMediaClear').onclick = () => stageCmd({ type: 'nightOptions', options: { media: null } });
function showNightOpts() { $('#nBright').value = nightOpts.brightness; $('#oBright').textContent = nightOpts.brightness; $('#nMotion').value = nightOpts.motion; $('#oMotion').textContent = nightOpts.motion; $('#nVol').value = nightOpts.volume; $('#oVol').textContent = nightOpts.volume; $('#nTimer').value = nightOpts.timer; $('#nRotate').value = nightOpts.rotate; $('#nFrame').value = nightOpts.frame; markScene(); }

// ---------------------------------------------------------------- ayarlar
$('#vol').oninput = e => stageCmd({ type: 'volume', value: +e.target.value });
$('#music').oninput = e => stageCmd({ type: 'music', value: +e.target.value });
$('#ttsTest').onclick = () => send('speak.test');
$$('#model button').forEach(b => b.onclick = () => { $$('#model button').forEach(x => x.classList.toggle('on', x === b)); send('setting', { key: 'model', value: b.dataset.v }); });
$$('#floorDetect button').forEach(b => b.onclick = () => { $$('#floorDetect button').forEach(x => x.classList.toggle('on', x === b)); send('setting', { key: 'floor_detect', value: b.dataset.v }); });
$('#numPoses').onchange = e => send('setting', { key: 'num_poses', value: +e.target.value });
$('#quit').onclick = () => send('quit');

// ---------------------------------------------------------------- Python olayları
function onEvent(ev) {
  switch (ev.type) {
    case 'settings': settings = ev.data; $('#ver').textContent = 'v' + ev.version; markProfile(); setInputMode(settings.input_mode); setMute(!!settings.muted);
      $('#mirror').checked = settings.mirror; $('#showFeet').checked = settings.show_feet; markFlip(); $('#vol').value = settings.volume; $('#music').value = settings.music;
      $$('#model button').forEach(x => x.classList.toggle('on', x.dataset.v === settings.model)); $('#numPoses').value = settings.num_poses;
      $$('#floorDetect button').forEach(x => x.classList.toggle('on', x.dataset.v === (settings.floor_detect || 'auto')));
      $('#floorW').value = settings.floor_cm?.[0] || ''; $('#floorH').value = settings.floor_cm?.[1] || '';
      nightOpts = NIGHT.normalize({ ...NIGHT.DEFAULTS, ...(settings.night || {}) }); showNightOpts();
      $('#ttsInfo').innerHTML = `<b>Türkçe ses</b><span>${ev.tts?.voice || '—'} ${ev.tts?.error ? '⚠ ' + ev.tts.error : ''}</span>`;
      $('#about').textContent = `MKU Interactive Play v${ev.version} · Çevrimdışı çalışır · Veriler: %LOCALAPPDATA%\\MKUTeknoloji\\InteractivePlay`;
      if (ev.load_error) toast(ev.load_error, 'warn'); break;
    case 'stage': onStage(ev.data); break;
    case 'vision': onVision(ev.data); break;
    case 'preview': if (ev.url) { $('#prev').src = ev.url; $('#prevMsg').textContent = ''; } break;
    case 'cameras': cameras = ev.list;
      $('#camSel').innerHTML = cameras.map(c => `<option value="${c.id.replace(/"/g, '&quot;')}">${c.name}${c.virtual ? ' (sanal kamera)' : ''}</option>`).join('') || '<option value="">Kamera bulunamadı</option>';
      { const pref = cameras.find(c => c.id === ev.selected) || cameras.find(c => !c.virtual && !/user facing|integrated|hd camera/i.test(c.name)) || cameras.find(c => !c.virtual); if (pref) $('#camSel').value = pref.id; } break;
    case 'screens': {
      $('#screens').innerHTML = ev.list.map(s => `<button class="scr ${s.id === ev.stage ? 'on' : ''}" data-id="${s.id.replace(/"/g, '&quot;')}"><b>${s.label}</b><span>${s.pixels[0]}×${s.pixels[1]} · ${s.hz} Hz${s.primary ? ' · ana ekran' : ''}${s.panel ? ' · panel burada' : ''}</span></button>`).join('');
      $$('#screens .scr').forEach(b => b.onclick = () => send('screen.set', { id: b.dataset.id }));
      const st = ev.list.find(s => s.id === ev.stage); $('#pScreen').textContent = '🖥️ ' + (st ? st.label : '—'); $('#pScreen').className = 'pill ' + (st && !st.panel ? 'ok' : 'warn');
      $('#fullscreen').checked = ev.fullscreen; if (ev.list.length < 2) toast('Yalnız bir ekran bulundu. Projektör bağlıysa Win+P → Genişlet seçin.', 'warn'); break; }
    case 'manual': manual = ev.kind ? ev : null; $('#prevWrap').classList.toggle('pick', !!manual);
      $('#calMsg').className = 'msg warn';
      $('#calMsg').textContent = manual ? (manual.kind === 'fit' ? `Önizlemede, projeksiyondaki sarı hedefin merkezine tıklayın (${manual.step + 1}/4: ${['sol üst', 'sağ üst', 'sağ alt', 'sol alt'][manual.step]}). Geri almak için Backspace.` : `Doğrulama: projeksiyondaki hedefin önizlemedeki yerine tıklayın (${manual.step + 1}/${manual.total}).`) : ''; break;
    case 'toast': toast(ev.msg, ev.level); break;
    case 'calibDone': calibBanner(ev.ok, ev.msg); break;
  }
}
function onStage(s) {
  stage = s; const m = REGISTRY.get(s.game)?.meta;
  $('#pFps').textContent = `${s.fps} fps`; $('#pFps').className = 'pill ' + (s.fps >= 50 ? 'ok' : s.fps >= 30 ? 'warn' : 'bad');
  if (s.mode === 'game' && m) { $('#npTitle').textContent = m.title; $('#npStatus').textContent = STATUS_TR[s.status] || s.status; $('#npScore').textContent = `Puan ${s.score}`; $('#npStage').textContent = `Etap ${s.stage}`; $('#npTime').textContent = s.timeLeft != null ? `Kalan ${Math.ceil(s.timeLeft)} sn` : ''; $('#npBar').style.width = Math.round(Math.min(1, s.progress) * 100) + '%'; if (!selected) { selected = s.game; $$('#cards .gcard').forEach(x => x.classList.toggle('on', x.dataset.id === selected)); renderGameOpts(); } }
  else if (s.mode === 'night' && s.night) { $('#npTitle').textContent = '🌙 ' + s.night.name; $('#npStatus').textContent = s.night.asleep ? 'Uyku (siyah)' : s.night.paused ? 'Duraklatıldı' : 'Oynuyor'; $('#npScore').textContent = ''; $('#npStage').textContent = ''; $('#npTime').textContent = s.night.remaining_s != null ? `Kalan ${Math.ceil(s.night.remaining_s / 60)} dk` : ''; $('#nState').textContent = `${s.night.name} · ${$('#npStatus').textContent}${s.night.media?.error ? ' · ⚠ ' + s.night.media.error : ''}`; }
  else if (s.mode === 'idle') { $('#npTitle').textContent = 'Bekleme ekranı'; $('#npStatus').textContent = '—'; $('#npScore').textContent = ''; $('#npStage').textContent = ''; $('#npTime').textContent = ''; $('#npBar').style.width = '0'; }
  if (s.frozen) $('#pPeople').className = 'pill warn';
}
function onVision(v) {
  vision = v; const cam = v.camera || {}, st = v.state;
  const okState = st === 'çalışıyor';
  $('#pCam').textContent = '📷 ' + (okState ? `${cam.name || ''} ${v.stats?.cam_fps || 0} fps` : st);
  $('#pCam').className = 'pill ' + (okState ? 'ok' : st === 'hata' ? 'bad' : st === 'kapalı' ? '' : 'warn');
  $('#pInput').textContent = settings.input_mode === 'camera' ? '📷 Kamera ile' : '🖱️ Fare';
  $('#pPeople').textContent = `👤 ${v.stats?.persons || 0}`;
  if (!okState) $('#prevMsg').textContent = st === 'hata' ? 'Kamera açılamadı:\n' + (v.error || '') : st === 'kapalı' ? 'Kamera kapalı' : 'Kamera ' + st + '…';
  const r = cam.res ? `${cam.res[0]}×${cam.res[1]}` : '—';
  $('#camInfo').innerHTML = `<b>Durum</b><span>${st}${v.error && st !== 'hata' ? ' · ⚠ ' + v.error : ''}</span><b>Çözünürlük</b><span>${r}</span><b>Kamera hızı</b><span>${v.stats?.cam_fps ?? 0} fps</span><b>İşleme</b><span>${v.stats?.loop_fps ?? 0} fps · poz ${Math.round(v.stats?.pose_ms || 0)} ms (${v.model || '—'})</span>`;
  const c = v.calibration;
  $('#calInfo').innerHTML = c ? `<b>Kalibrasyon</b><span>${c.method} · ${c.created}</span><b>Eşleme hatası</b><span>rms ${(c.reproj.rms ?? 0).toFixed(1)} px (oyun pikseli)</span><b>Doğrulama</b><span>${c.verification?.n ? `${c.verification.n} nokta · p95 %${(c.verification.p95_pct_width ?? 0).toFixed(2)} genişlik${c.verification.p95_cm ? ` (${c.verification.p95_cm.toFixed(1)} cm)` : ''} · ${c.verification.pass_geom ? '✅ GEÇTİ' : '⚠ sınır aşıldı'}` : 'yapılmadı'}</span>` : '<b>Kalibrasyon</b><span>Bu kamera + ekran için kayıtlı kalibrasyon yok</span>';
  { const run = v.task && !v.task.done && v.task.kind === 'auto'; $('#calBusy').hidden = !run; if (run) { $('#calBusy').textContent = `⏳ Kalibrasyon sürüyor: ${v.task.message}  — alana girmeyin`; $('#calDone').hidden = true; } }
  if (v.task && !manual) { $('#calMsg').className = 'msg ' + (v.task.done ? (/tamam/.test(v.task.message) ? 'ok' : 'warn') : 'warn'); $('#calMsg').textContent = (v.task.done ? '' : '⏳ ') + v.task.message; }
}

// ---------------------------------------------------------------- bağlantı
if (window.qt && window.QWebChannel) {
  new QWebChannel(qt.webChannelTransport, ch => { bridge = ch.objects.bridge; bridge.panelEvent.connect(js => { try { onEvent(JSON.parse(js)); } catch (e) { console.error(e); } }); bridge.panelReady(); });
} else {
  // tarayıcıda önizleme (köprü yok)
  onEvent({ type: 'settings', data: { profile: 'child', input_mode: 'mouse', muted: false, mirror: true, show_feet: true, volume: .8, music: .6, model: 'full', num_poses: 2, night: {} }, version: 'dev', tts: {} });
  onEvent({ type: 'vision', data: { state: 'kapalı', camera: {}, stats: {} } });
}
window.MKU_PANEL = { onEvent, send };
