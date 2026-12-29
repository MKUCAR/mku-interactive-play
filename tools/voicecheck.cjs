// Sesli yönerge akışı denetimi: node tools/voicecheck.cjs <oyun> <profil> <saniye> [doğru basma aralığı sn]
const { chromium } = require('playwright');
(async () => {
  const [id, profile = 'child', secs = '30', every = '0'] = process.argv.slice(2);
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  await p.goto(`http://127.0.0.1:8765/stage.html?game=${id}&profile=${profile}&flip=0`);
  await p.waitForFunction(() => !!(window.MKU_STAGE && window.MKU_COMMAND), null, { timeout: 60000, polling: 250 }); await p.waitForTimeout(800);
  await p.evaluate(() => { window.SAID = []; const t0 = performance.now(); window.MKU_STAGE.audio.setSpeaker((s, prio) => window.SAID.push(((performance.now() - t0) / 1000).toFixed(1) + (prio ? ' !' : '  ') + s)); window.MKU_COMMAND({ type: 'start', skipTutorial: true }); });
  const t0 = Date.now(); let nextHit = +every ? Date.now() + 9000 : Infinity;
  while (Date.now() - t0 < +secs * 1000) {
    await p.waitForTimeout(250);
    if (Date.now() > nextHit) { nextHit += +every * 1000; await p.evaluate(() => {
      // oyuna göre "doğru" basma noktası
      const g = window.MKU_STAGE.state.game; let pt = null;
      const id = g.meta.id;
      if (id === 'animals') { const c = g.critters.find(c => c.id === g.goal && c.hide <= 0); if (c) pt = [c.x, c.y - 10]; }
      else if (id === 'moles') { const m = g.moles.find(m => m.state === 'up' && m.kind !== 'hog'); if (m) pt = [m.x, m.y - 40]; }
      else if (id === 'koi') { const f = g.fish.find(f => f.kind === g.goal); if (f) pt = [f.x ?? f.sp[0].x, f.y ?? f.sp[0].y]; }
      else if (id === 'hopscotch') { const nx = g.small ? [g.next] : (g.phase === 'hop' ? g.need() : null); const c = nx && nx.length && g.cells.find(c => c.n === nx[0]); if (c) pt = [c.arc ? c.x + 62 : c.x + c.w / 2, c.y + c.h / 2]; }
      else if (id === 'dino') { const p = g.prints[g.idx]; if (p) pt = [p.x, p.y]; }
      else if (id === 'paint') { if (g.profile !== 'toddler' && g.task && g.brush !== g.task.col) { const b = g.buckets.find(b => b.id === g.task.col); pt = [b.x, b.y]; } else { const t = g.task || g.parts.find(p => !p.fill && !p.wave); if (t) for (let k = 0; k < 400; k++) { const x = 60 + Math.random() * 1160, y = 100 + Math.random() * 520; if (g.ctx.isPointInPath(t.p, x, y) && g.hitPart(x, y) === t) { pt = [x, y]; break; } } } }
      else if (id === 'garden') { const f = g.flowers.find(f => f.open === 0 && !f.opening && (!g.want || f.k === g.want)); if (f) pt = [f.x, f.y]; }
      else if (id === 'sequence') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'bubblewrap') { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (['syllable', 'climb'].includes(id)) { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'lanterns') { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'boats') { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'numline') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'pinata') { const p = g.items[0]; if (p) pt = [p.x, p.y]; }
      else if (['keeper', 'canal'].includes(id)) { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'laser') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'mosaic') { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (['firstsound', 'measure'].includes(id)) { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'torch') { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'bearsays') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'recycle') { const p = g.items[0]; if (p) pt = [p.x, p.y]; }
      else if (['hotair', 'meadow'].includes(id)) { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'bus') { const p = g.items[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'chimes') { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'race') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'tangram') { const p = g.items[0]; if (p) pt = [p.x, p.y]; }
      else if (['hoops', 'kaleido'].includes(id)) { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'dots') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'soup') { const p = g.items[0]; if (p) pt = [p.x, p.y]; }
      else if (['ink', 'gravity'].includes(id)) { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (['missing', 'dice'].includes(id)) { const p = g.items[0]; if (p) pt = [p.x, p.y]; }
      else if (['tower', 'rain', 'aurora'].includes(id)) { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'roads') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'scale') { const p = g.buckets[0]; if (p) pt = [p.x, p.y]; }
      else if (['deepsea', 'zen'].includes(id)) { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'cookies') { const p = g.items[0]; if (p) pt = [p.x, p.y]; }
      else if (['clock', 'mirror'].includes(id)) { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'soap') { const p = g.balloons[0]; if (p) pt = [p.x, p.y]; }
      else if (['ballpit', 'sheep', 'apples'].includes(id)) { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (['beach', 'domino', 'disco'].includes(id)) { const p = g.items[0]; if (p) pt = [p.x, p.y]; }
      else if (['juice', 'ripples', 'stardust', 'bloom'].includes(id)) { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'birds' || id === 'ship') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'caterpillar' || id === 'kites') { const o = g.items[0]; if (o) pt = [o.x, o.y]; }
      else if (id === 'bowling') { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'postman') { const p = g.spots[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'turtle') { const o = g.items[0]; if (o) pt = [o.x, o.y]; }
      else if (id === 'hide') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'mix') { const p = g.buckets[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'bridge' || id === 'sandcastle') { const o = g.items[0]; if (o) pt = [o.x, o.y]; }
      else if (id === 'robot') { const o = g.items[0]; if (o) pt = [o.x, o.y]; }
      else if (id === 'seasons' || id === 'lights') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'cups') { const c = g.phase === 'pick' ? g.has : null; if (c) pt = [c.x, c.y - 60]; }
      else if (id === 'carwash') { const s = g.spots[0]; if (s) pt = [s.x, s.y]; }
      else if (id === 'maze') { const p = g.pads[0]; if (p) pt = [p.x, p.y]; }
      else if (id === 'icecream') { const b = g.give < 0 && !g.fly && g.order && g.order[g.on.length] ? g.tubs.find(t => t.f === g.order[g.on.length]) : null; if (b) pt = [b.x, b.y]; }
      else if (id === 'flies') { const b = g.tongue ? null : g.items.find(b => g.good(b)); if (b) pt = [b.x, b.y]; }
      else if (id === 'tidy') { const o = g.items[0]; if (o) pt = [o.x, o.y]; }
      else if (id === 'pattern') { const w = g.ok < 0 ? g.bowls.find(w => w.b === g.want) : null; if (w) pt = [w.x, w.y]; }
      else if (id === 'fireworks') { const r = g.items[0]; if (r) pt = [r.x, r.y]; }
      else if (id === 'vehicles') { const z = g.cur && !g.go ? g.zones.find(z => z.k === g.cur.v.z) : null; if (z) pt = [z.x, z.y]; }
      else if (id === 'shadows') { const c = g.cur && g.ok < 0 ? g.cards.find(c => c.a === g.cur.a) : null; if (c) pt = [c.x, c.y - 20]; }
      else if (id === 'oddone') { const o = g.ok < 0 ? g.objs.find(o => o.odd) : null; if (o) pt = [o.x, o.y]; }
      else if (id === 'jigsaw') { const o = !g.fly && g.complete < 0 ? g.opts.find(o => o.ok) : null; if (o) pt = [o.x, o.y]; }
      else if (id === 'nest') { const n = g.spots[0]; if (n) pt = [n.x, n.y - 20]; }
      else if (id === 'market') { const o = g.list && g.pay < 0 ? g.list.find(o => o.got < o.n) : null, s = o ? g.slots.find(s => s.p === o.p) : null; if (s) pt = [s.x, s.y]; }
      else if (id === 'stopgo') { const s = g.items[0]; if (s) pt = [s.x, s.y]; }
      else if (id === 'planets') { const o = g.cur && !g.fly ? g.pls.find(o => o.p === g.cur.p) : null, q = o ? g.pos(o) : null; if (q) pt = q; }
      else if (id === 'shells') { const o = g.items[0]; if (o) pt = [o.x, o.y]; }
      else if (id === 'butterfly') { const S = g.spots[g.si], p = g.flyT < 0 && S ? S.p : null; if (p) pt = [p.x, p.y]; }
      else if (id === 'babies') { const m = g.cur && !g.run ? g.moms.find(m => m.id === g.cur.a.id) : null; if (m) pt = [m.x, m.y]; }
      else if (id === 'socks') { const s = g.cur && !g.fly ? g.floor.find(s => s.ok) : null; if (s) pt = [s.x, s.y + 10]; }
      else if (id === 'feelings') { const f = g.cur && g.ok < 0 ? g.faces.find(f => f.e === g.cur.e) : null; if (f) pt = [f.x, f.y]; }
      else if (id === 'count') { const c = g.task && g.ok < 0 ? g.cards.find(c => c.v === g.task.n) : null; if (c) pt = [c.x, c.y]; }
      else if (id === 'parking') { const s = g.cur && !g.drive ? g.cur.target : null; if (s) pt = [s.x, s.y]; }
      else if (id === 'cake') { const T = g.lit < 0 && g.ti < g.tasks.length ? g.tasks[g.ti] : null, b = T ? g.bowls.find(b => b.k === T.k) : null; if (b) pt = [b.x, b.y]; }
      else if (id === 'sounds') { const z = g.cur && !g.cur.got ? g.zoo.find(z => z.id === g.cur.a.id) : null; if (z) pt = [z.x, z.y]; }
      else if (id === 'watering') { const f = g.fl.find(f => f.need > 0); if (f) pt = [f.x, f.y - 60]; }
      else if (id === 'sizes') { const it = g.task && !g.hop ? g.task.target : null; if (it) pt = [it.x, it.y]; }
      else if (id === 'feed') { const z = g.cur && !g.fly ? g.zoo.find(z => z.id === ({ carrot: 'rabbit', bone: 'dog', fish: 'cat', honey: 'bear', seeds: 'bird', fly: 'frog', bread: 'duck' })[g.cur.k]) : null; if (z) pt = [z.x, z.y]; }
      else if (id === 'teeth') { const d = g.teeth.find(d => d.germ > 0); if (d) pt = [d.x, d.top ? d.y - 20 : d.y + 20]; }
      else if (id === 'fire') { const w = g.wins.find(w => w.fire > 0); if (w) pt = [w.x, w.y]; }
      else if (id === 'shapes') { const b = g.task ? g.blocks.find(b => g.match(b)) : null; if (b) pt = [b.x, b.y]; }
      else if (id === 'weather') { const it = g.happy < 0 ? g.its.find(i => i.ok && !i.used) : null; if (it) pt = [it.x, it.y]; }
      else if (id === 'veggies') { const p = g.plots.find(p => p.k && p.grow >= 1 && (!g.task || p.k === g.task.k)); if (p) pt = [p.x, p.y - 20]; }
      else if (id === 'fishing') { const f = g.fish.find(f => !g.task || f.col.k === g.task.col.k); if (f) pt = [f.x, f.y]; }
      else if (id === 'rainbow') { const p = g.done ? null : g.pots.find(p => !p.used && p.i === g.bi); if (p) pt = [p.x, p.y]; }
      else if (id === 'train') { const c = g.off === 0 && g.leave < 0 ? g.cars.find(c => !c.on && c.n === g.next + 1) : null; if (c) pt = [c.x, c.y - 25]; }
      else if (id === 'homes') { const h = g.cur && !g.walk ? g.homesSlots.find(h => h.k === ({ dog: 'kennel', bear: 'cave', frog: 'pond', duck: 'pond', bird: 'nest', owl: 'hollow', rabbit: 'burrow', cat: 'basket' })[g.cur.a.id]) : null; if (h) pt = [h.x, h.y - 20]; }
      else if (id === 'snowman') { const w = g.wave < 0 ? g.want() : null, p = w ? g.piles.find(p => p.k === w.k && (p.alt === undefined || p.alt === (w.k === 'scarf' ? g.scarf : g.hat))) : null; if (p) pt = [p.x, p.y]; }
      else if (id === 'rocket') { const c = g.launch < 0 ? g.caps[0] : null; if (c) pt = [c.x, c.y]; }
      else if (id === 'drums') { const d = g.mode === 'input' ? g.drums[g.seq[g.inp]] : null; if (d) pt = [d.x, d.y]; }
      else if (id === 'pizza') { const w = g.want ? g.want() : null, b = g.oven < 0 ? g.bowls.find(b => (w ? b.k === w : !['sauce','cheese'].includes(b.k) || (b.k === 'sauce' && !g.sauce) || (b.k === 'cheese' && !g.cheese))) : null; if (b) pt = [b.x, b.y]; }
      else if (id === 'sea') { const it = g.items.find(i => !g.want || i.k === g.want); if (it) pt = [it.x, it.y]; }
      else if (id === 'stars') { const p = g.pts[g.idx]; if (p && g.reveal < 0) pt = [p.x, p.y]; }
      else if (id === 'fruits') { const f = g.items.find(i => i.fall >= 1 && (!g.task || i.kind === g.task.kind)); if (f) pt = [f.x, f.y]; }
      else if (id === 'traffic') { let PT; const m = g.me || { x: 640, y: 660 }, tg = g.pads[0]; if (g.phase === 'green' || g.back || !g.me) { const dy = (g.back ? (g.dir < 0 ? 680 : 60) : tg.y) - m.y; PT = [m.x + (640 - m.x) * .3, m.y + Math.sign(dy) * Math.min(Math.abs(dy), 70)]; } else PT = [m.x, m.y]; pt = PT; }
      else if (id === 'fireflies') { const b = g.bugs.find(b => b.lit > .3); if (b) pt = [b.x, b.y]; }
      else if (id === 'leaves') { const p = g.piles.find(p => !p.gone); if (p) pt = [p.x, p.y]; }
      else if (id === 'puddles') { const d = g.ducks[0]; if (d.hop >= 1) pt = [d.x, d.y]; }
      else if (id === 'eggs') { const n = g.nests.find(n => n.egg && (!g.want || n.egg.k === g.want)); if (n) pt = [n.x, n.y - 25]; }
      else if (id === 'treasure') { const m = g.spots[0]; if (m) pt = [m.x, m.y]; }
      else if (id === 'snow') { for (let k = 0; k < 14; k++) g.touch({ kind: 'move', x: 100 + Math.random() * 1080, y: 120 + Math.random() * 560, source: 'mouse' }); }
      else if (id === 'river') { const path = g.stones.filter(s => s.path && !g.stonesHit.has(s)).sort((a, b) => g.side === 0 ? a.x - b.x : b.x - a.x); pt = path.length ? [path[0].x, path[0].y] : [g.side === 0 ? 1150 : 130, 420]; }
      else if (id === 'lava') { const k = g.rocks.find(k => k.gem); if (k) pt = [k.x, k.y]; }
      if (pt) window.MKU_COMMAND({ type: 'touch', kind: 'down', x: pt[0], y: pt[1] });
    }); }
  }
  const r = await p.evaluate(() => ({ said: window.SAID, st: (g => ({ status: g.status, found: g.found, hits: g.hits, stage: g.stage, score: g.score }))(window.MKU_STAGE.state.game) }));
  console.log(r.said.join('\n')); console.log(JSON.stringify(r.st)); if (errs.length) console.log(errs.join('\n'));
  await b.close();
})();
