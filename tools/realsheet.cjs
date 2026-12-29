// Gerçekçilik motoru önizleme sayfasının ekran görüntüsü: node tools/realsheet.cjs <çıktı.png>
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || 'realism.png';
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text()); });
  await p.goto('http://127.0.0.1:8765/test/realism.html');
  await p.waitForFunction(() => window.RESULT, null, { timeout: 120000 }).catch(() => {});
  console.log(JSON.stringify(await p.evaluate(() => window.RESULT)));
  await p.screenshot({ path: out }); if (errs.length) console.log(errs.join('\n'));
  await b.close();
})();
