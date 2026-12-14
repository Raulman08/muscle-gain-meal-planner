// Tests de la API con BD en memoria: node --test test/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../server/db');
const { createApp } = require('../server/app');
const { analyzeWeights } = require('../server/lib/weight');

let server, base, db;

test.before(async () => {
  db = openDb(':memory:');
  server = createApp(db).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => { server.close(); db.close(); });

const api = async (path, opts = {}) => {
  const res = await fetch(base + path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'content-type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};

test('health y perfil sembrado', async () => {
  assert.equal((await api('/health')).body.ok, true);
  const { body } = await api('/profile');
  assert.equal(body.peso_inicial, 75);
});

test('menú: 7 días × 4 comidas, editar e intercambiar', async () => {
  const { body } = await api('/menu');
  assert.equal(body.days.length, 7);
  assert.ok(body.days.every(d => d.meals.length === 4));
  const lunComida = body.days[0].meals[1];
  const jueComida = body.days[3].meals[1];
  await api('/meals/swap', { method: 'POST', body: { a: lunComida.id, b: jueComida.id } });
  const after = (await api('/menu')).body;
  assert.equal(after.days[0].meals[1].description, jueComida.description);
  assert.equal(after.days[3].meals[1].origin_type, 'bloque1');
  const ed = await api(`/meals/${lunComida.id}`, { method: 'PUT', body: { kcal: 900 } });
  assert.equal(ed.body.kcal, 900);
  assert.equal((await api(`/meals/${lunComida.id}`, { method: 'PUT', body: { origin_type: 'xx' } })).status, 400);
});

test('reset del menú restaura el plan y no toca historial', async () => {
  await api('/weights', { method: 'POST', body: { date: '2026-12-01', kg: 77.2 } });
  await api('/workout/sets', { method: 'POST', body: { exercise_slug: 'b-curl', date: '2026-12-01', weight: 10, reps: 12 } });
  await api('/profile', { method: 'PUT', body: { factor: 1.1 } });
  const r = await api('/reset', { method: 'POST', body: { section: 'todo' } });
  assert.deepEqual(r.body.reset, ['menu', 'bloques', 'compra', 'rutina']);
  const m = (await api('/menu')).body;
  assert.match(m.days[0].meals[1].description, /^Arroz \(135 g/);
  assert.equal(m.factor, 1);
  assert.equal((await api('/weights')).body.entries.length, 1);
  assert.equal((await api('/workout/history/b-curl')).body.length, 1);
  assert.equal((await api('/reset', { method: 'POST', body: { section: 'nada' } })).status, 400);
});

test('bloques: checklist persistente', async () => {
  const blocks = (await api('/blocks')).body;
  assert.equal(blocks.length, 2);
  const step = blocks[0].steps[0];
  await api(`/steps/${step.id}`, { method: 'PATCH', body: { done: true } });
  assert.equal((await api('/blocks')).body[0].steps[0].done, true);
  await api('/blocks/bloque1/clear', { method: 'POST' });
  assert.equal((await api('/blocks')).body[0].steps[0].done, false);
});

test('compra: precios por zona con origen y comparador', async () => {
  const s = (await api('/shopping')).body;
  assert.ok(s.items.length >= 17);
  assert.ok(s.stores.length >= 2);
  const it = s.items.find(i => i.name === 'Huevos');
  for (const p of Object.values(it.prices)) assert.equal(p.origin, 'estimado');
  // Precio manual
  await api(`/prices/${it.id}/mercadona`, { method: 'PUT', body: { price: '5,99' } });
  const s2 = (await api('/shopping')).body;
  const it2 = s2.items.find(i => i.id === it.id);
  assert.equal(it2.prices.mercadona.price, 5.99);
  assert.equal(it2.prices.mercadona.origin, 'manual');
  // Supermercado para toda la compra
  await api('/shopping/choose', { method: 'POST', body: { store: 'lidl' } });
  const s3 = (await api('/shopping')).body;
  assert.ok(s3.items.filter(i => !i.optional).every(i => i.chosen === 'lidl'));
  assert.equal(s3.totals.basket, s3.stores.find(x => x.id === 'lidl').total);
  // Comprado
  await api(`/shopping/${it.id}`, { method: 'PATCH', body: { purchased: true } });
  assert.ok((await api('/shopping')).body.totals.pending < s3.totals.pending);
});

test('zona editable y validada', async () => {
  const ok = await api('/zone', { method: 'PUT', body: { ciudad: 'Valencia', cp: '46001', barrio: 'Ruzafa', supermercados: ['mercadona', 'dia'] } });
  assert.equal(ok.status, 200);
  const s = (await api('/shopping')).body;
  assert.deepEqual(s.stores.map(x => x.id).sort(), ['dia', 'mercadona']);
  assert.equal((await api('/zone', { method: 'PUT', body: { ciudad: 'X', cp: 'abc', supermercados: ['dia'] } })).status, 400);
  assert.equal((await api('/zone', { method: 'PUT', body: { ciudad: 'X', supermercados: [] } })).status, 400);
});

test('entreno: frecuencia, sesión y sobrecarga', async () => {
  const w = (await api('/workout')).body;
  assert.equal(w.days.reduce((n, d) => n + d.exercises.length, 0), 14);
  assert.deepEqual(w.schedule.filter(d => d.code).map(d => d.code), ['A', 'B', 'C']);
  const t = (await api('/workout/training', { method: 'PUT', body: { weekdays: [0, 1, 3, 5] } })).body;
  assert.deepEqual(t.schedule.filter(d => d.code).map(d => d.code), ['A', 'B', 'C', 'A']);
  await api('/workout/sets', { method: 'POST', body: { exercise_slug: 'a-flexiones', date: '2026-12-08', reps: 12 } });
  const set = (await api('/workout/sets', { method: 'POST', body: { exercise_slug: 'a-flexiones', date: '2026-12-15', reps: 13 } })).body;
  const ses = (await api('/workout/session?code=A&date=2026-12-15')).body;
  const fl = ses.exercises.find(e => e.slug === 'a-flexiones');
  assert.equal(fl.today.length, 1);
  assert.equal(fl.previous.date, '2026-12-08');
  await api(`/workout/sets/${set.id}`, { method: 'DELETE' });
  assert.equal((await api('/workout/sets', { method: 'POST', body: { exercise_slug: 'a-flexiones', date: '2026-12-15' } })).status, 400);
});

test('análisis de peso: estancado → +150–200 kcal', () => {
  const flat = analyzeWeights([{ date: '2026-11-01', kg: 77 }, { date: '2026-11-08', kg: 77.1 }, { date: '2026-11-15', kg: 77.1 }, { date: '2026-11-22', kg: 77.0 }]);
  assert.equal(flat.status, 'estancado');
  assert.deepEqual(flat.kcal_suggest, [150, 200]);
  const ok = analyzeWeights([{ date: '2026-11-01', kg: 77 }, { date: '2026-11-15', kg: 77.7 }]);
  assert.equal(ok.status, 'ok');
  assert.equal(analyzeWeights([{ date: '2026-11-01', kg: 77 }]).status, 'pocos-datos');
  assert.equal(analyzeWeights([{ date: '2026-11-01', kg: 77 }, { date: '2026-11-15', kg: 79 }]).status, 'rapido');
});
