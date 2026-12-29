// Ekran görüntüsü aracı: node tools/shot.cjs <url> <out.png> [bekleme_ms] [js]
const { chromium } = require('playwright');
(async () => {
  const [url, out, wait = '2500', js] = process.argv.slice(2);
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text()); });
  await p.goto(url); await p.waitForTimeout(+wait);
  if (js) { const r = await p.evaluate(js); if (r !== undefined) console.log('EVAL', JSON.stringify(r)); await p.waitForTimeout(1200); }
  await p.screenshot({ path: out }); console.log(errs.join('\n') || 'no errors'); await b.close();
})();
