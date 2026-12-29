// Panel küçük resimleri (http.server 8765 açıkken):
//   node tools/thumbs.cjs                 -> tüm oyunlar + gece sahneleri
//   node tools/thumbs.cjs koi lava        -> yalnız verilen oyunlar
// PNG olarak yazar; ardından .venv içindeki PIL ile 480x270 JPG'ye çevrilmeli:
//   .venv/Scripts/python.exe tools/thumbs_jpg.py
const { chromium } = require('playwright');
const GAMES = ['runner', 'bubbles', 'football', 'targets', 'piano', 'tiles', 'letters', 'animals', 'koi', 'hopscotch', 'river', 'lava', 'moles', 'snow', 'eggs', 'treasure', 'fireflies', 'leaves', 'puddles', 'dino', 'paint', 'garden', 'stars', 'fruits', 'traffic', 'drums', 'pizza', 'sea', 'homes', 'snowman', 'rocket', 'fishing', 'rainbow', 'train', 'shapes', 'weather', 'veggies', 'feed', 'teeth', 'fire', 'sounds', 'watering', 'sizes', 'count', 'parking', 'cake', 'babies', 'socks', 'feelings', 'planets', 'shells', 'butterfly', 'nest', 'market', 'stopgo', 'shadows', 'oddone', 'jigsaw', 'pattern', 'fireworks', 'vehicles', 'icecream', 'flies', 'tidy', 'cups', 'carwash', 'maze', 'robot', 'seasons', 'lights', 'mix', 'bridge', 'sandcastle', 'postman', 'turtle', 'hide', 'caterpillar', 'bowling', 'kites', 'juice', 'birds', 'ship', 'ripples', 'stardust', 'bloom', 'ballpit', 'sheep', 'apples', 'beach', 'domino', 'disco', 'soap', 'deepsea', 'cookies', 'clock', 'mirror', 'zen', 'tower', 'roads', 'scale', 'rain', 'aurora', 'missing', 'dice', 'ink', 'gravity', 'dots', 'hoops', 'soup', 'kaleido', 'tangram', 'race', 'chimes', 'bus', 'hotair', 'meadow', 'recycle', 'bearsays', 'torch', 'firstsound', 'measure', 'mosaic', 'keeper', 'laser', 'canal', 'numline', 'pinata', 'boats', 'syllable', 'climb', 'lanterns', 'sequence', 'bubblewrap', 'dance', 'family'];
const NIGHT = ['castle', 'forest', 'ocean', 'snow', 'rain', 'aurora', 'space', 'underwater', 'fireplace', 'city', 'lanterns', 'sakura'];
(async () => {
  const only = process.argv.slice(2);
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  // flip=0: zemin oyunları varsayılan 180° çevrili; küçük resimler dik çekilir
  for (const id of GAMES.filter(g => !only.length || only.includes(g))) { await p.goto(`http://127.0.0.1:8765/stage.html?game=${id}&profile=child&autostart=1&skip=1&flip=0`); await p.waitForTimeout(6500); if (id === 'snow') { await p.evaluate(() => { const g = window.MKU_STAGE.state.game; for (let k = 0; k < 40; k++) g.touch({ kind: 'move', x: g.pos.x - 260 + k * 13, y: g.pos.y - 40 + Math.sin(k * .5) * 70, source: 'mouse' }); }); await p.waitForTimeout(300); } await p.screenshot({ path: `app/web/assets/thumbs/${id}.png` }); console.log('ok', id); }
  if (!only.length) for (const id of NIGHT) { await p.goto(`http://127.0.0.1:8765/stage.html?night=${id}`); await p.waitForTimeout(4000); await p.screenshot({ path: `app/web/assets/thumbs/night_${id}.png` }); console.log('ok night', id); }
  await b.close();
})();
