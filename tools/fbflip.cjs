const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ channel: 'msedge' });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('http://127.0.0.1:8765/stage.html?game=football&profile=child&autostart=1&skip=1');
  await p.waitForTimeout(5000);
  // fiziksel zeminde topun olduğu yere bas (oyun koordinatı çevrilir)
  const st = await p.evaluate(() => { const g = MKU_STAGE.state.game; return { bx: g.ball.x, by: g.ball.y, goals: g.goals }; });
  const px = 1280 - st.bx, py = 720 - st.by - 60;
  await p.evaluate(([x, y]) => MKU_COMMAND({ type: 'touch', x, y, kind: 'down' }), [px, py]);
  await p.waitForTimeout(2500);
  const after = await p.evaluate(() => ({ goals: MKU_STAGE.state.game.goals, shots: MKU_STAGE.state.game.shots, status: MKU_STAGE.state.game.status }));
  await p.screenshot({ path: process.argv[2] });
  console.log(JSON.stringify({ st, after }));
  await b.close();
})();
