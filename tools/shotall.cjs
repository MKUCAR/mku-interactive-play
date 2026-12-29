// Tüm oyunların ekran görüntüsü: node tools/shotall.cjs <outdir> [profile] [bekleme_ms]
const { chromium } = require('playwright');
const IDS = ['runner', 'bubbles', 'football', 'targets', 'piano', 'tiles', 'letters', 'animals', 'dance', 'family'];
(async () => {
  const [out, profile = 'child', wait = '5500'] = process.argv.slice(2);
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  for (const id of IDS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; p.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('ERR ' + m.text()); });
    await p.goto(`http://127.0.0.1:8765/stage.html?game=${id}&profile=${profile}&autostart=1&skip=1`);
    await p.waitForTimeout(+wait);
    // birkaç fare dokunuşu
    for (const [x, y] of [[300, 400], [640, 500], [900, 350], [1000, 600]]) { await p.mouse.click(x, y); await p.waitForTimeout(150); }
    await p.waitForTimeout(600);
    const st = await p.evaluate(() => { const g = window.MKU_STAGE?.state?.game || window.MKU_STAGE?.game; return g ? { status: g.status, score: g.score, stage: g.stage } : null; });
    await p.screenshot({ path: `${out}/${id}_${profile}.png` });
    console.log(id, JSON.stringify(st), errs.join(' | ') || 'ok');
    await p.close();
  }
  await b.close();
})();
