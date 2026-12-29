const { chromium } = require('playwright');
(async () => {
  const [out, profile, wait, ...ids] = process.argv.slice(2);
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  for (const id of ids) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await p.goto(`http://127.0.0.1:8765/stage.html?game=${id}&profile=${profile}&autostart=1&skip=1`);
    await p.waitForTimeout(+wait);
    for (const [x, y] of [[300, 400], [640, 500], [900, 350]]) { await p.mouse.click(x, y); await p.waitForTimeout(150); }
    await p.waitForTimeout(500);
    const st = await p.evaluate(() => { const g = window.MKU_STAGE.state.game; return { status: g.status, score: g.score, stage: g.stage }; });
    await p.screenshot({ path: `${out}/${id}_${profile}.png` }); console.log(id, JSON.stringify(st), errs.join(' | ') || 'ok'); await p.close();
  }
  await b.close();
})();
