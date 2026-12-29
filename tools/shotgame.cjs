// Tek oyun ekran görüntüsü (dik, çevrilmemiş): node tools/shotgame.cjs <çıktı.png> <oyun> [profil] [bekleme ms] [tık sayısı]
const { chromium } = require('playwright');
(async () => {
  const [out, id, profile = 'child', wait = '6000', clicks = '0'] = process.argv.slice(2);
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text()); });
  await p.goto(`http://127.0.0.1:8765/stage.html?game=${id}&profile=${profile}&autostart=1&skip=1&flip=0`);
  await p.waitForTimeout(+wait);
  for (let i = 0; i < +clicks; i++) {
    const tgt = await p.evaluate(() => { const g = window.MKU_STAGE.state.game; const l = g.critters || g.fish || g.moles || g.cells || []; const c = (g.moles || []).find(m => m.state === 'up') || l.find(c => (c.id ?? c.kind) === g.goal) || l[Math.floor(Math.random() * l.length)]; const x = c && (c.x ?? c.sp?.[0]?.x), y = c && (c.y ?? c.sp?.[0]?.y); return c && x != null ? [x, y - 10] : [640, 400]; });
    await p.mouse.click(tgt[0], tgt[1]); await p.waitForTimeout(+(process.env.SHOT_CLICK_WAIT || 3500));
  }
  const st = await p.evaluate(() => { const g = window.MKU_STAGE.state.game; return { status: g.status, score: g.score, stage: g.stage, found: g.found, hits: g.hits, fps: Math.round(window.MKU_STAGE.state.fps) }; });
  await p.screenshot({ path: out }); console.log(id, profile, JSON.stringify(st)); if (errs.length) console.log(errs.join('\n'));
  await b.close();
})();
