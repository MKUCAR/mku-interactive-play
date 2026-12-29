// yeni oyunları fareyle oynayıp ara kareleri kaydeder: node play.cjs <oyun> <çıktı.png> <sn>
const { chromium } = require('playwright');
(async () => {
  const [id, out, secs] = process.argv.slice(2);
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-gl=angle'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:8765/stage.html?game=${id}&profile=child&autostart=1&skip=1&flip=0`);
  await p.waitForTimeout(5000);
  const t0 = Date.now(); let i = 0;
  while (Date.now() - t0 < +secs * 1000) {
    const pt = await p.evaluate((i) => { const g = window.MKU_STAGE.state.game;
      if (g.meta.id === 'sequence') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'bubblewrap') { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (['syllable', 'climb'].includes(g.meta.id)) { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'lanterns') { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'boats') { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'numline') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'pinata') { const p = g.items[0]; return p ? [p.x, p.y] : null; }
      if (['keeper', 'canal'].includes(g.meta.id)) { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'laser') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'mosaic') { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (['firstsound', 'measure'].includes(g.meta.id)) { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'torch') { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'bearsays') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'recycle') { const p = g.items[0]; return p ? [p.x, p.y] : null; }
      if (['hotair', 'meadow'].includes(g.meta.id)) { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'bus') { const p = g.items[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'chimes') { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'race') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'tangram') { const p = g.items[0]; return p ? [p.x, p.y] : null; }
      if (['hoops', 'kaleido'].includes(g.meta.id)) { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'dots') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'soup') { const p = g.items[0]; return p ? [p.x, p.y] : null; }
      if (['ink', 'gravity'].includes(g.meta.id)) { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (['missing', 'dice'].includes(g.meta.id)) { const p = g.items[0]; return p ? [p.x, p.y] : null; }
      if (['tower', 'rain', 'aurora'].includes(g.meta.id)) { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'roads') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'scale') { const p = g.buckets[0]; return p ? [p.x, p.y] : null; }
      if (['deepsea', 'zen'].includes(g.meta.id)) { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'cookies') { const p = g.items[0]; return p ? [p.x, p.y] : null; }
      if (['clock', 'mirror'].includes(g.meta.id)) { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'soap') { const p = g.balloons[0]; return p ? [p.x, p.y] : null; }
      if (['ballpit', 'sheep', 'apples'].includes(g.meta.id)) { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (['beach', 'domino', 'disco'].includes(g.meta.id)) { const p = g.items[0]; return p ? [p.x, p.y] : null; }
      if (['juice', 'ripples', 'stardust', 'bloom'].includes(g.meta.id)) { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'birds' || g.meta.id === 'ship') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'caterpillar' || g.meta.id === 'kites') { const o = g.items[0]; return o ? [o.x, o.y] : null; }
      if (g.meta.id === 'bowling') { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'postman') { const p = g.spots[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'turtle') { const o = g.items[0]; return o ? [o.x, o.y] : null; }
      if (g.meta.id === 'hide') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'mix') { const p = g.buckets[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'bridge' || g.meta.id === 'sandcastle') { const o = g.items[0]; return o ? [o.x, o.y] : null; }
      if (g.meta.id === 'robot') { const o = g.items[0]; return o ? [o.x, o.y] : null; }
      if (g.meta.id === 'seasons' || g.meta.id === 'lights') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'cups') { const c = g.phase === 'pick' ? g.has : null; return c ? [c.x, c.y - 60] : null; }
      if (g.meta.id === 'carwash') { const s = g.spots[0]; return s ? [s.x, s.y] : null; }
      if (g.meta.id === 'maze') { const p = g.pads[0]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'icecream') { const b = g.give < 0 && !g.fly && g.order && g.order[g.on.length] ? g.tubs.find(t => t.f === g.order[g.on.length]) : null; return b ? [b.x, b.y] : null; }
      if (g.meta.id === 'flies') { const b = g.tongue ? null : g.items.find(b => g.good(b)); return b ? [b.x, b.y] : null; }
      if (g.meta.id === 'tidy') { const o = g.items[0]; return o ? [o.x, o.y] : null; }
      if (g.meta.id === 'pattern') { const w = g.ok < 0 ? g.bowls.find(w => w.b === g.want) : null; return w ? [w.x, w.y] : null; }
      if (g.meta.id === 'fireworks') { const r = g.items[0]; return r ? [r.x, r.y] : null; }
      if (g.meta.id === 'vehicles') { const z = g.cur && !g.go ? g.zones.find(z => z.k === g.cur.v.z) : null; return z ? [z.x, z.y] : null; }
      if (g.meta.id === 'shadows') { const c = g.cur && g.ok < 0 ? g.cards.find(c => c.a === g.cur.a) : null; return c ? [c.x, c.y - 20] : null; }
      if (g.meta.id === 'oddone') { const o = g.ok < 0 ? g.objs.find(o => o.odd) : null; return o ? [o.x, o.y] : null; }
      if (g.meta.id === 'jigsaw') { const o = !g.fly && g.complete < 0 ? g.opts.find(o => o.ok) : null; return o ? [o.x, o.y] : null; }
      if (g.meta.id === 'nest') { const n = g.spots[0]; return n ? [n.x, n.y - 20] : null; }
      if (g.meta.id === 'market') { const o = g.list && g.pay < 0 ? g.list.find(o => o.got < o.n) : null, s = o ? g.slots.find(s => s.p === o.p) : null; return s ? [s.x, s.y] : null; }
      if (g.meta.id === 'stopgo') { const s = g.items[0]; return s ? [s.x, s.y] : null; }
      if (g.meta.id === 'planets') { const o = g.cur && !g.fly ? g.pls.find(o => o.p === g.cur.p) : null, q = o ? g.pos(o) : null; return q; }
      if (g.meta.id === 'shells') { const o = g.items[0]; return o ? [o.x, o.y] : null; }
      if (g.meta.id === 'butterfly') { const S = g.spots[g.si], p = g.flyT < 0 && S ? S.p : null; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'babies') { const m = g.cur && !g.run ? g.moms.find(m => m.id === g.cur.a.id) : null; return m ? [m.x, m.y] : null; }
      if (g.meta.id === 'socks') { const s = g.cur && !g.fly ? g.floor.find(s => s.ok) : null; return s ? [s.x, s.y + 10] : null; }
      if (g.meta.id === 'feelings') { const f = g.cur && g.ok < 0 ? g.faces.find(f => f.e === g.cur.e) : null; return f ? [f.x, f.y] : null; }
      if (g.meta.id === 'count') { const c = g.task && g.ok < 0 ? g.cards.find(c => c.v === g.task.n) : null; return c ? [c.x, c.y] : null; }
      if (g.meta.id === 'parking') { const s = g.cur && !g.drive ? g.cur.target : null; return s ? [s.x, s.y] : null; }
      if (g.meta.id === 'cake') { const T = g.lit < 0 && g.ti < g.tasks.length ? g.tasks[g.ti] : null, b = T ? g.bowls.find(b => b.k === T.k) : null; return b ? [b.x, b.y] : null; }
      if (g.meta.id === 'sounds') { const z = g.cur && !g.cur.got ? g.zoo.find(z => z.id === g.cur.a.id) : null; return z ? [z.x, z.y] : null; }
      if (g.meta.id === 'watering') { const f = g.fl.find(f => f.need > 0); return f ? [f.x, f.y - 60] : null; }
      if (g.meta.id === 'sizes') { const it = g.task && !g.hop ? g.task.target : null; return it ? [it.x, it.y] : null; }
      if (g.meta.id === 'feed') { const z = g.cur && !g.fly ? g.zoo.find(z => z.id === ({ carrot: 'rabbit', bone: 'dog', fish: 'cat', honey: 'bear', seeds: 'bird', fly: 'frog', bread: 'duck' })[g.cur.k]) : null; return z ? [z.x, z.y] : null; }
      if (g.meta.id === 'teeth') { const d = g.teeth.find(d => d.germ > 0); return d ? [d.x, d.top ? d.y - 20 : d.y + 20] : null; }
      if (g.meta.id === 'fire') { const w = g.wins.find(w => w.fire > 0); return w ? [w.x, w.y] : null; }
      if (g.meta.id === 'shapes') { const b = g.task ? g.blocks.find(b => g.match(b)) : null; return b ? [b.x, b.y] : null; }
      if (g.meta.id === 'weather') { const it = g.happy < 0 ? g.its.find(i => i.ok && !i.used) : null; return it ? [it.x, it.y] : null; }
      if (g.meta.id === 'veggies') { const p = g.plots.find(p => p.k && p.grow >= 1 && (!g.task || p.k === g.task.k)); return p ? [p.x, p.y - 20] : null; }
      if (g.meta.id === 'fishing') { const f = g.fish.find(f => !g.task || f.col.k === g.task.col.k); return f ? [f.x, f.y] : null; }
      if (g.meta.id === 'rainbow') { const p = g.done ? null : g.pots.find(p => !p.used && p.i === g.bi); return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'train') { const c = g.off === 0 && g.leave < 0 ? g.cars.find(c => !c.on && c.n === g.next + 1) : null; return c ? [c.x, c.y - 25] : null; }
      if (g.meta.id === 'homes') { const h = g.cur && !g.walk ? g.homesSlots.find(h => h.k === ({ dog: 'kennel', bear: 'cave', frog: 'pond', duck: 'pond', bird: 'nest', owl: 'hollow', rabbit: 'burrow', cat: 'basket' })[g.cur.a.id]) : null; return h ? [h.x, h.y - 20] : null; }
      if (g.meta.id === 'snowman') { const w = g.wave < 0 ? g.want() : null, p = w ? g.piles.find(p => p.k === w.k && (p.alt === undefined || p.alt === (w.k === 'scarf' ? g.scarf : g.hat))) : null; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'rocket') { const c = g.launch < 0 ? g.caps[0] : null; return c ? [c.x, c.y] : null; }
      if (g.meta.id === 'drums') { const d = g.mode === 'input' ? g.drums[g.seq[g.inp]] : null; return d ? [d.x, d.y] : null; }
      if (g.meta.id === 'pizza') { const w = g.want ? g.want() : null, b = g.oven < 0 ? g.bowls.find(b => (w ? b.k === w : !['sauce','cheese'].includes(b.k) || (b.k === 'sauce' && !g.sauce) || (b.k === 'cheese' && !g.cheese))) : null; return b ? [b.x, b.y] : null; }
      if (g.meta.id === 'sea') { const it = g.items.find(i => !g.want || i.k === g.want); return it ? [it.x, it.y] : null; }
      if (g.meta.id === 'stars') { const p = g.pts[g.idx]; return p && g.reveal < 0 ? [p.x, p.y] : null; }
      if (g.meta.id === 'fruits') { const f = g.items.find(i => i.fall >= 1 && (!g.task || i.kind === g.task.kind)); return f ? [f.x, f.y] : null; }
      if (g.meta.id === 'traffic') { let PT; const m = g.me || { x: 640, y: 660 }, tg = g.pads[0]; if (g.phase === 'green' || g.back || !g.me) { const dy = (g.back ? (g.dir < 0 ? 680 : 60) : tg.y) - m.y; PT = [m.x + (640 - m.x) * .3, m.y + Math.sign(dy) * Math.min(Math.abs(dy), 70)]; } else PT = [m.x, m.y]; return PT; }
      if (g.meta.id === 'eggs') { const n = g.nests.find(n => n.egg && (!g.want || n.egg.k === g.want)); return n ? [n.x, n.y - 25] : null; }
      if (g.meta.id === 'dino') { const p = g.prints[g.idx]; return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'paint') { if (g.profile !== 'toddler' && g.task && g.brush !== g.task.col) { const b = g.buckets.find(b => b.id === g.task.col); return [b.x, b.y]; } const t = g.task || g.parts.find(p => !p.fill && !p.wave); if (!t) return null; for (let k = 0; k < 400; k++) { const x = 60 + Math.random() * 1160, y = 100 + Math.random() * 520; if (g.ctx.isPointInPath(t.p, x, y) && g.hitPart(x, y) === t) return [x, y]; } return null; }
      if (g.meta.id === 'garden') { const f = g.flowers.find(f => f.open === 0 && !f.opening && (!g.want || f.k === g.want)); return f ? [f.x, f.y] : null; }
      if (g.meta.id === 'fireflies') { const b = g.bugs.find(b => b.lit > .3); return b ? [b.x, b.y] : null; }
      if (g.meta.id === 'leaves') { const p = g.piles.find(p => !p.gone); return p ? [p.x, p.y] : null; }
      if (g.meta.id === 'puddles') { const d = g.ducks[0]; return d.hop >= 1 ? [d.x, d.y] : null; }
      if (g.meta.id === 'treasure') { const m = g.spots[0]; return m ? [m.x, m.y] : null; }
      return [200 + (i * 97) % 880, 180 + (i * 53) % 500]; }, i++);
    if (pt) { await p.mouse.move(pt[0], pt[1]); await p.mouse.down(); if (id === 'snow') { for (let k = 0; k < 6; k++) await p.mouse.move(pt[0] + k * 25, pt[1] + (k % 2) * 30); } await p.mouse.up(); }
    await p.waitForTimeout(id === 'snow' ? 60 : 700);
  }
  await p.screenshot({ path: out });
  console.log(id, JSON.stringify(await p.evaluate(() => { const g = window.MKU_STAGE.state.game; return { status: g.status, hits: g.hits, score: g.score, stage: g.stage, frac: g.frac }; })), errs.join(' | '));
  await b.close();
})();
