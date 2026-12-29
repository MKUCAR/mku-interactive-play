// Sistem testleri (A15 gece zamanlayıcısı, A16 arıza davranışı): node tools/systemtests.cjs
// http.server 8765 (app/web) açık olmalı. Başsız tarayıcı; ekranda pencere açılmaz.
const { chromium } = require('playwright');
const R = { pass: [], fail: [] };
const ok = (c, name, info = '') => (c ? R.pass : R.fail).push(name + (c ? '' : ' :: ' + JSON.stringify(info)));
const track = (persons = 1) => ({ type: 'tracking', data: { camera_ok: true, persons: Array.from({ length: persons }, (_, i) => ({ id: i + 1, player: i + 1 })), feet: [] } });

(async () => {
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8765/stage.html');
  await p.waitForFunction(() => window.MKU_COMMAND && window.MKU_STAGE);

  // ---------- A15: gece zamanlayıcısı, hızlandırılmış saatle (Session sınıfı)
  const night = await p.evaluate(async () => {
    const { NIGHT } = await import('./js/night/legacy_state.js');
    const out = {};
    for (const m of [15, 30, 45, 60, 90, 120]) {
      const s = new NIGHT.Session({ timer: m, rotate: 5 }); let now = 1e9; s.start(now);
      let ended = null, rotations = 0, fadeAtMinus30s = null;
      for (let k = 0; k < m * 60 * 4 + 40; k++) {                 // 250 ms adımlarla
        now += 250; const r = s.tick(now);
        if (r.rotate) { rotations++; s.next(); }
        if (fadeAtMinus30s === null && s.remaining(now) <= 30000) fadeAtMinus30s = s.fade(now);
        if (r.ended && ended === null) ended = (now - 1e9) / 60000;
      }
      out[m] = { ended, rotations, asleep: s.asleep, fade: s.fade(now), fadeAtMinus30s: +fadeAtMinus30s.toFixed(2) };
    }
    const bad = NIGHT.normalize({ timer: 17, rotate: 3, brightness: 999, scene: 'yok' });
    out.normalize = bad;
    const z = new NIGHT.Session({ timer: 0 }); z.start(0); let zr = false; for (let k = 1; k < 4 * 3600 * 4; k++) zr = zr || z.tick(k * 250).ended; out.noTimer = { ended: zr, asleep: z.asleep };
    const ps = new NIGHT.Session({ rotate: 5 }); ps.start(0); ps.paused = true; let pr = 0; for (let k = 1; k < 20 * 60 * 4; k++) if (ps.tick(k * 250).rotate) pr++; out.pausedRotations = pr;
    return out;
  });
  for (const m of [15, 30, 45, 60, 90, 120]) {
    const n = night[m];
    ok(n.ended !== null && Math.abs(n.ended - m) < 0.01 && n.asleep && n.fade === 0, `A15 zamanlayıcı ${m} dk biter ve uyku (siyah)`, n);
    ok(n.rotations === Math.floor((m - 1e-9) / 5), `A15 ${m} dk içinde 5 dk rotasyon sayısı`, n);
    ok(n.fadeAtMinus30s > 0.4 && n.fadeAtMinus30s <= 0.5, `A15 son dakikada kararma (${m} dk)`, n);
  }
  ok(night.normalize.timer === 0 && night.normalize.rotate === 0 && night.normalize.brightness === 100 && night.normalize.scene === 'castle', 'A15 geçersiz ayarlar güvenli değerlere döner', night.normalize);
  ok(!night.noTimer.ended && !night.noTimer.asleep, 'A15 zamanlayıcı kapalıyken 4 saatte uyumaz', night.noTimer);
  ok(night.pausedRotations === 0, 'A15 duraklatılmışken sahne değişmez', night.pausedRotations);

  // ---------- A16: kamera yokken oyun başlamaz
  const cmd = c => p.evaluate(x => window.MKU_COMMAND(x), c);
  const st = () => p.evaluate(() => ({ status: window.MKU_STAGE.state.game?.status, reason: window.MKU_STAGE.state.game?.pauseReason, mode: window.MKU_STAGE.state.mode, auto: window.MKU_STAGE.state.autoPaused }));
  await cmd({ type: 'inputMode', mode: 'camera' });
  await cmd({ type: 'select', game: 'bubbles', profile: 'child', autostart: true, skipTutorial: true });
  await p.waitForTimeout(1500);
  let s = await st();
  ok(s.status !== 'running' && /Kamera/.test(s.reason || ''), 'A16 kamera verisi yokken çocuk oyunu kendiliğinden başlamaz', s);

  // kamera verisi akarken başlar, kesilince güvenli duraklar
  let feeding = true;
  const feed = (async () => { while (feeding) { await cmd(track(1)); await p.waitForTimeout(60); } })();
  await p.waitForTimeout(300);
  await cmd({ type: 'start', skipTutorial: true });
  await p.waitForTimeout(4500);                                  // geri sayım
  s = await st();
  ok(s.status === 'running', 'A16 kamera verisiyle oyun başlar', s);
  feeding = false; await feed;
  await p.waitForTimeout(1500);
  s = await st();
  ok(s.status === 'paused' && s.auto && /kesildi/.test(s.reason || ''), 'A16 kamera kesilince oyun 1,5 sn içinde duraklar', s);
  // kamera dönünce kendiliğinden devam etmez (yetişkin onayı gerekir)
  for (let i = 0; i < 20; i++) { await cmd(track(1)); await p.waitForTimeout(60); }
  s = await st();
  ok(s.status === 'paused', 'A16 kamera geri gelince oyun kendiliğinden başlamaz', s);

  // ---------- A16: gece modu kamerayı gerektirmez, kamera kesilse de sürer
  await cmd({ type: 'night', options: { scene: 'aurora', timer: 15 } });
  await p.waitForTimeout(1200);
  s = await st();
  ok(s.mode === 'night', 'A16 gece modu kamera olmadan çalışır', s);

  // ---------- A09: Aile Düellosu'nda kimlik belirsizken (ambiguous) kameradan skor verilmez; netken verilir
  await cmd({ type: 'inputMode', mode: 'camera' });
  feeding = true;
  const feed2 = (async () => { while (feeding) { await cmd(track(2)); await p.waitForTimeout(60); } })();
  await p.waitForTimeout(300);
  await cmd({ type: 'select', game: 'family', profile: 'child', autostart: true, skipTutorial: true });
  await p.waitForTimeout(4500);
  feeding = false; await feed2;
  const stepOn = (amb) => p.evaluate(async (amb) => {
    const g = window.MKU_STAGE.state.game, score = () => JSON.stringify([g.score, g.scores, g.hits]);
    const before = score(), items = (g.items || g.targets || []).slice(0, 4);
    let land = 0;
    for (const it of items) {
      const persons = [{ id: 1, player: 1, ambiguous: amb }, { id: 2, player: 2, ambiguous: amb }];
      const pl = it.x < 640 ? 1 : 2;
      window.MKU_COMMAND({ type: 'tracking', data: { camera_ok: true, persons, feet: [{ id: 'f' + pl, player: pl, game: [it.x, it.y], grounded: false, land }] } });
      land++;
      window.MKU_COMMAND({ type: 'tracking', data: { camera_ok: true, persons, feet: [{ id: 'f' + pl, player: pl, game: [it.x, it.y], grounded: true, land }] } });
      await new Promise(r => setTimeout(r, 80));
    }
    return { before, after: score(), n: items.length, status: g.status };
  }, amb);
  const famA = await stepOn(true);
  ok(famA.n > 0 && famA.before === famA.after, 'A09 belirsiz kimlikte (dondurma) kameradan skor verilmez', famA);
  const famB = await stepOn(false);
  ok(famB.n > 0 && famB.before !== famB.after, 'A09 kimlik netken aynı basmalar skor verir (test geçerliliği)', famB);

  ok(errs.length === 0, 'sayfa hatası yok', errs.slice(0, 3));
  console.log(JSON.stringify(R, null, 1));
  await b.close(); process.exit(R.fail.length ? 1 : 0);
})();
