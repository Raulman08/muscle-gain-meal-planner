#!/usr/bin/env node
// Verifica el seed. Por defecto sobre una BD nueva en memoria; con --db usa la BD real
// (ruta de DB_PATH o data/masa-plan.db).
'use strict';
const path = require('node:path');
const { openDb, getSetting } = require('../server/db');

const useReal = process.argv.includes('--db');
const file = useReal ? (process.env.DB_PATH || path.join(__dirname, '..', 'data', 'masa-plan.db')) : ':memory:';
const db = openDb(file);

const checks = [];
const check = (name, ok, detail = '') => checks.push({ name, ok: !!ok, detail });
const one = sql => db.prepare(sql).get();

// Perfil y zona
const p = one('SELECT * FROM profile WHERE id = 1');
check('Perfil con peso inicial', p && p.peso_inicial > 0, p && `${p.peso_inicial} kg`);
check('Objetivo de masa muscular', p && /masa muscular/i.test(p.objetivo));
check('Rango kcal 2.900–3.050', p && p.kcal_min === 2900 && p.kcal_max === 3050);
check('Rango proteína 145–165 g', p && p.prot_min === 145 && p.prot_max === 165);
const zone = getSetting(db, 'zone');
check('Zona inicial con ciudad', zone && zone.ciudad.length > 0, zone && zone.ciudad);
check('Zona con supermercados', zone && zone.supermercados.length >= 2);

// Menú: 7 días × 4 comidas
const meals = db.prepare('SELECT * FROM meals').all();
check('28 comidas (7 días × 4)', meals.length === 28, `${meals.length}`);
for (let d = 0; d < 7; d++) {
  const dm = meals.filter(m => m.day === d);
  const slots = new Set(dm.map(m => m.slot));
  const kcal = dm.reduce((s, m) => s + m.kcal, 0);
  const prot = dm.reduce((s, m) => s + m.protein, 0);
  check(`Día ${d + 1}: 4 comidas`, slots.size === 4 && dm.length === 4);
  check(`Día ${d + 1}: kcal ~2.900–3.050 (±60)`, kcal >= 2840 && kcal <= 3110, `${kcal} kcal`);
  check(`Día ${d + 1}: proteína ~145–165 (±15)`, prot >= 130 && prot <= 180, `${prot} g`);
}
check('Todas las comidas con descripción y origen', meals.every(m => m.description.length > 10 && m.origin_label));
check('Comidas de táper Bloque 1 y 2', meals.some(m => m.origin_type === 'bloque1') && meals.some(m => m.origin_type === 'bloque2'));
check('Comidas rápidas con minutos', meals.some(m => /Rápida \d+ min/.test(m.origin_label)));

// Bloques
const blocks = db.prepare('SELECT * FROM batch_blocks').all();
check('2 bloques de batch cooking', blocks.length === 2);
for (const b of blocks) {
  const steps = db.prepare('SELECT * FROM batch_steps WHERE block_id = ?').all(b.id);
  const conts = db.prepare('SELECT * FROM batch_containers WHERE block_id = ?').all(b.id);
  check(`${b.name}: pasos (≥ 5)`, steps.length >= 5, `${steps.length} pasos`);
  check(`${b.name}: paso de enfriado sin tapar`, steps.some(s => s.kind === 'enfriado' && /sin tapar/i.test(s.title + s.detail)));
  check(`${b.name}: táperes asignados`, conts.length >= 3, `${conts.reduce((s, c) => s + c.qty, 0)} táperes`);
}

// Compra
const items = db.prepare('SELECT * FROM shopping_items').all();
const priced = items.filter(i => i.base_price != null);
check('17+ líneas de compra con precio', priced.length >= 17, `${priced.length} con precio / ${items.length} líneas`);
check('4 categorías', new Set(items.map(i => i.category)).size === 4);
const base = priced.reduce((s, i) => s + i.base_price, 0);
check('Total orientativo 64,40 €', Math.abs(base - 64.4) < 0.01, `${base.toFixed(2)} €`);

// Rutina
const days = db.prepare('SELECT * FROM workout_days').all();
const exs = db.prepare('SELECT * FROM exercises').all();
check('3 días de rutina (A, B, C)', days.length === 3 && days.map(d => d.code).join('') === 'ABC');
check('14 ejercicios', exs.length === 14, `${exs.length}`);
check('Ejercicios con RIR, tempo y descanso', exs.every(e => e.rir && e.tempo && e.rest_s > 0));
const training = getSetting(db, 'training');
check('Frecuencia por defecto 3 días', training && training.weekdays.length === 3);

const failed = checks.filter(c => !c.ok);
for (const c of checks) console.log(`${c.ok ? 'OK  ' : 'FALLO'} ${c.name}${c.detail ? `  (${c.detail})` : ''}`);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones correctas${useReal ? ` en ${file}` : ' (BD nueva en memoria)'}`);
db.close();
process.exit(failed.length ? 1 : 0);
