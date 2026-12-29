// Tarayıcı içi testler: tüm oyunlar × 3 profil × tohumlar (çökme/durum), A13 yeniden doğma kuralları.
import { REGISTRY } from '../js/core/game.js';
import '../js/games/all.js';
import { rng } from '../js/core/util.js';
import * as audio from '../js/core/audio.js';
audio.setMuted(true); audio.setSpeaker(() => {});
const R = { pass: [], fail: [] };
const ok = (c, name, info = '') => (c ? R.pass : R.fail).push(name + (c ? '' : ' :: ' + info));
const g = document.getElementById('ui').getContext('2d'), gl = document.getElementById('gl');
const STATES = new Set(['ready', 'tutorial', 'countdown', 'running', 'paused', 'win', 'over']);
const MOVES = ['ARMS_UP', 'LEFT_UP', 'RIGHT_UP', 'T_POSE', 'SQUAT', 'JUMP', 'STEP_LEFT', 'STEP_RIGHT'];

function play(id, profile, seed, secs = 90) {
  const Cls = REGISTRY.get(id), r = rng(seed * 7919 + 13);
  const gm = new Cls({ profile, gl: id === 'runner' ? gl : undefined, random: rng(seed) });
  gm.reset(profile, seed);
  let feet = [{ x: 400, y: 400, player: 1 }, { x: 900, y: 500, player: 2 }];
  gm.feet = () => feet; gm.input = { cameraOk: false, frozen: false };
  gm.start(true);
  const seq = {}; let ended = false;
  for (let f = 0; f < secs * 30; f++) {
    feet = feet.map(p => ({ ...p, x: Math.max(60, Math.min(1220, p.x + (r() - .5) * 40)), y: Math.max(140, Math.min(690, p.y + (r() - .5) * 40)) }));
    if (gm.status === 'running' && f % 9 === 0) {
      // akıllı dokunuş: yarıda bir hedefe (balon/öğe/kart) bas
      let x = r() * 1280, y = 120 + r() * 600;
      const tgt = (gm.balloons || gm.items || gm.pods || gm.cards || gm.critters || gm.pads || gm.fish || gm.moles || gm.stones || gm.rocks || gm.cells || gm.eggs || gm.spots || gm.bugs || gm.piles || gm.puddles || gm.prints || gm.buckets || gm.flowers || gm.pts || gm.drums || gm.bowls || [])[Math.floor(r() * 6)];
      if (tgt && r() < .6 && tgt.x !== undefined) { x = tgt.x + (tgt.w ? tgt.w / 2 : 0); y = tgt.y + (tgt.h ? tgt.h / 2 : 0); }
      if (gm.ball && r() < .5) { x = gm.ball.x - 30; y = gm.ball.y + 30; }
      const player = x < 640 ? 1 : 2;
      gm.touch({ kind: 'down', x, y, id: 'm' + (f % 3), player, source: 'mouse' });
      gm.touch({ kind: 'up', x, y, id: 'm' + (f % 3), player, source: 'mouse' });
    }
    if (f % 23 === 0) gm.action(['left', 'right', 'jump', 'duck'][Math.floor(r() * 4)], true);
    if (gm.pose && f % 6 === 0) {
      const m = MOVES[Math.floor(r() * MOVES.length)]; seq[m] = (seq[m] || 0) + 1;
      gm.pose([{ player: 1, calibrated: true, lane: Math.floor(r() * 3) - 1, duck: r() < .1, jump_seq: f % 60 === 0 ? f : 0, moves: [m], move_seq: { ...seq }, ambiguous: false }]);
    }
    gm.step(1 / 30);
    if (f % 15 === 0) gm.render(g, f / 30);
    if (!STATES.has(gm.status)) throw new Error('geçersiz durum ' + gm.status);
    if (!Number.isFinite(gm.score)) throw new Error('puan sayı değil');
    if (gm.status === 'win' || gm.status === 'over') { ended = true; gm.render(g, f / 30); break; }
  }
  gm.dispose?.();
  return { gm, ended };
}

// ?part=i/n: oyunları n parçaya böler (0 ≤ i < n); A13 yalnız 0. parçada çalışır
const [PART, PARTS] = (new URLSearchParams(location.search).get('part') || '0/1').split('/').map(Number);
const results = {};
for (const id of [...REGISTRY.keys()].filter((_, i) => i % PARTS === PART)) for (const p of ['toddler', 'child', 'adult']) for (let s = 1; s <= 4; s++) {
  const name = `${id}/${p}/${s}`;
  try { const { gm, ended } = play(id, p, s); results[name] = { status: gm.status, score: Math.floor(gm.score), ended }; ok(true, name); }
  catch (e) { ok(false, name, e.stack?.split('\n').slice(0, 3).join(' | ')); }
}
// A13: balon yeniden doğma
let spawns = 0, bad = [];
if (PART === 0) for (const p of ['toddler', 'child', 'adult']) for (let s = 1; s <= 40; s++) {
  const { gm } = play('bubbles', p, 100 + s, 60);
  for (const e of gm.spawnLog) {
    if (!e.prev) continue; spawns++;
    const dPrev = Math.hypot(e.x - e.prev.x, e.y - e.prev.y);
    const dFoot = Math.min(...e.feet.map(f => Math.hypot(e.x - f.x, e.y - f.y)), 1e9);
    if (dPrev < 300 * .6) bad.push(`prev ${dPrev.toFixed(0)}`);
    if (dFoot < 200 * .6) bad.push(`foot ${dFoot.toFixed(0)}`);
  }
}
if (PART === 0) ok(spawns >= 100 && bad.length === 0, `A13 balon yeniden doğma (${spawns} doğuş)`, bad.slice(0, 5).join(', '));
document.getElementById('out').textContent = JSON.stringify({ pass: R.pass.length, fail: R.fail, spawns, results }, null, 1);
window.TEST_RESULT = { pass: R.pass.length, fail: R.fail, spawns, sample: Object.entries(results) };
