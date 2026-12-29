// Tarayıcı içi oyun testlerini parçalara bölüp aynı anda çalıştırır: node tools/runtests.cjs [parça sayısı]
// Kendi yerel sunucusunu açar (python http.server çok sayıda eşzamanlı bağlantıyı reddediyor).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const N = Number(process.argv[2] || 8), ROOT = path.resolve(__dirname, '../app/web');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); });
});
async function part(i, port) {
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await b.newPage(), errs = []; let stop;
    const broken = new Promise((_, rej) => { stop = rej; }); broken.catch(() => {});
    p.on('pageerror', e => { errs.push(e.message); });
    p.on('requestfailed', q => stop(new Error('yüklenemedi: ' + q.url())));
    p.on('response', q => { if (q.status() >= 400 && !q.url().endsWith('favicon.ico')) stop(new Error(q.status() + ' ' + q.url())); });
    await p.goto(`http://127.0.0.1:${port}/test/games.html?part=${i}/${N}`, { waitUntil: 'commit', timeout: 30000 });
    await Promise.race([broken, p.waitForFunction(() => window.TEST_RESULT, null, { timeout: 600000 })]);
    const r = await p.evaluate(() => window.TEST_RESULT);
    return { pass: r.pass, fail: [...r.fail, ...errs.map(e => 'PAGE ERROR ' + e)] };
  } finally { await b.close(); }
}
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  const rs = await Promise.all(Array.from({ length: N }, (_, i) => part(i, port).then(r => { console.log(`parça ${i}: ${r.pass} geçti, ${r.fail.length} kaldı`); return r; }).catch(e => ({ pass: 0, fail: [`parça ${i}: ${e.message}`] }))));
  const pass = rs.reduce((a, r) => a + r.pass, 0), fail = rs.flatMap(r => r.fail);
  console.log(JSON.stringify({ pass, fail }, null, 1));
  process.exit(fail.length ? 1 : 0);
});
