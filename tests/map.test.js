import test from 'node:test';
import assert from 'node:assert/strict';
import { districtClient } from '../services/map.js';

test('при отсутствии сети карта использует геометрию района и кэширует результат', async () => {
  let calls = 0;
  const getMap = districtClient(async () => { calls++; throw new Error('Без сети'); });
  const [first, second] = await Promise.all([getMap(), getMap()]);
  assert.equal(first.source, 'local');
  assert.equal(first, second);
  assert.equal(first, await getMap());
  assert.equal(calls, 1);
  for (const layer of ['building', 'transportation', 'water']) {
    assert.ok(first.features.some(feature => feature.properties.layer === layer));
  }
});

test('клиент использует только домен OpenFreeMap и не следует стороннему адресу', async () => {
  const calls = [];
  const getMap = districtClient(async (url, options) => {
    calls.push(String(url));
    assert.equal(options.redirect, 'error');
    return Response.json({tiles:['https://example.org/{z}/{x}/{y}.pbf']});
  });
  assert.equal((await getMap()).source, 'local');
  assert.deepEqual(calls, ['https://tiles.openfreemap.org/planet']);
});

test('при повреждённом фрагменте показывается резервная карта', async () => {
  const calls = [];
  const getMap = districtClient(async url => {
    calls.push(String(url));
    if (calls.length === 1) return Response.json({tiles:['https://tiles.openfreemap.org/demo/{z}/{x}/{y}.pbf']});
    return new Response(new Uint8Array([]));
  });
  assert.equal((await getMap()).source, 'local');
  assert.equal(calls[1], 'https://tiles.openfreemap.org/demo/14/10427/5119.pbf');
});
