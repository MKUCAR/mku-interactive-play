// 12 gece sahnesini başsız tarayıcıda çekip tek bir karşılaştırma sayfasına dizer: node tools/nightsheet.cjs <çıktı.png> [bekleme_ms]
const { chromium } = require('playwright');
const NIGHT = ['castle', 'forest', 'ocean', 'snow', 'rain', 'aurora', 'space', 'underwater', 'fireplace', 'city', 'lanterns', 'sakura'];
(async () => {
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const imgs = [];
  for (const id of NIGHT) {
    await p.goto(`http://127.0.0.1:8765/stage.html?night=${id}`);
    await p.waitForTimeout(+(process.argv[3] || 4000));
    imgs.push((await p.screenshot({ type: 'jpeg', quality: 70 })).toString('base64'));
  }
  const html = `<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(4,480px);gap:4px">` +
    imgs.map((d, i) => `<div style="position:relative"><img src="data:image/jpeg;base64,${d}" width=480><span style="position:absolute;left:6px;top:4px;color:#fff;font:bold 20px sans-serif;text-shadow:0 0 4px #000">${NIGHT[i]}</span></div>`).join('') + '</body>';
  await p.setViewportSize({ width: 1932, height: 828 }); await p.setContent(html); await p.waitForTimeout(500);
  await p.screenshot({ path: process.argv[2] }); await b.close();
})();
