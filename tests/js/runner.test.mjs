// Neon Run mantık testleri (node --test). DOM gerektirmez.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RunnerLogic } from '../../app/web/js/games/runner_logic.js';
import { rng } from '../../app/web/js/core/util.js';

test('her engel satırında en az bir boş şerit ve jeton rotası var', () => {
  for (const mode of ['child', 'adult']) for (let seed = 1; seed <= 50; seed++) {
    const L = new RunnerLogic(mode, rng(seed));
    for (let st = 1; st <= 3; st++) { L.stage = st; for (let i = 0; i < 40; i++) {
      L.objects = []; L.spawnRow();
      const obs = new Set(L.objects.filter(o => o.type !== 'coin').map(o => o.lane));
      const coins = new Set(L.objects.filter(o => o.type === 'coin').map(o => o.lane));
      assert.ok(obs.size <= 2, 'en fazla iki engel');
      assert.equal(coins.size, 1); assert.ok(!obs.has([...coins][0]), 'jeton engelli şeritte olmamalı');
    } }
  }
});

test('çarpışma z<=0 geçtiği karede, şerit eşleşmesiyle olur; dokunulmazlık çift hasarı önler', () => {
  const L = new RunnerLogic('child', rng(3)); L.spawnIn = 99;
  L.objects = [{ id: 1, lane: 0, type: 'block', z: .01 }, { id: 2, lane: 0, type: 'block', z: .02 }];
  L.step(1 / 30); const e = L.drain();
  assert.equal(e.filter(x => x.type === 'hit').length, 1); assert.equal(L.lives, 4);
  L.objects = [{ id: 3, lane: 1, type: 'block', z: .01 }]; L.invuln = 0; L.step(1 / 30);
  assert.equal(L.drain().filter(x => x.type === 'hit').length, 0, 'farklı şerit çarpmaz');
});

test('zıplama bariyeri, eğilme kemeri aşar; tersi aşamaz', () => {
  const run = (type, act) => { const L = new RunnerLogic('child', rng(1)); L.spawnIn = 99; L.objects = [{ id: 1, lane: 0, type, z: .3 * .2 }]; if (act === 'jump') L.action('jump'); if (act === 'duck') L.action('duck', true); for (let i = 0; i < 20; i++) L.step(1 / 30); return L.drain().map(e => e.type); };
  assert.ok(run('barrier', 'jump').includes('clear')); assert.ok(run('barrier', 'duck').includes('hit'));
  assert.ok(run('arch', 'duck').includes('clear')); assert.ok(run('arch', 'jump').includes('hit'));
  assert.ok(run('block', 'jump').includes('hit'), 'blok yalnız şerit değiştirerek geçilir');
});

test('kusursuz oyuncu her tohumda kazanır (oyun adil)', () => {
  for (const mode of ['toddler', 'child', 'adult']) for (let seed = 1; seed <= 30; seed++) {
    const L = new RunnerLogic(mode, rng(seed)); let t = 0;
    while (!L.done && t < 600) {
      const ahead = L.objects.filter(o => o.z > 0 && o.z < .5 && !o.done).sort((a, b) => a.z - b.z);
      const coin = ahead.find(o => o.type === 'coin'); if (coin) L.setLane(coin.lane);
      L.step(1 / 60); t += 1 / 60; L.drain();
      if (mode === 'toddler' && L.stage === 3 && L.coins > 30) break;
    }
    if (mode !== 'toddler') { assert.ok(L.done && L.lives > 0, `${mode} seed ${seed}: lives ${L.lives}`); assert.equal(L.lives, L.cfg.lives, 'hiç hasar almamalı'); }
    else assert.equal(L.lives, Infinity);
  }
});
