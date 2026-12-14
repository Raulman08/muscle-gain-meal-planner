// Siembra del plan inicial y "resetear al plan inicial" por secciones.
// Los resets NUNCA tocan el historial (weights, workout_sets).
'use strict';
const data = require('./seed-data');

function setSetting(db, key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));
}

function seedProfile(db) {
  const p = data.profile;
  db.prepare(`INSERT INTO profile (id, nombre, peso_inicial, objetivo, kcal_min, kcal_max, prot_min, prot_max, factor)
              VALUES (1, @nombre, @peso_inicial, @objetivo, @kcal_min, @kcal_max, @prot_min, @prot_max, @factor)
              ON CONFLICT(id) DO NOTHING`).run(p);
  setSetting(db, 'zone', data.zone);
  setSetting(db, 'training', data.training);
}

function resetMenu(db) {
  db.prepare('DELETE FROM meals').run();
  const ins = db.prepare(`INSERT INTO meals (day, slot, description, origin_type, origin_label, kcal, protein, carbs, fat)
                          VALUES (@day, @slot, @description, @origin_type, @origin_label, @kcal, @protein, @carbs, @fat)`);
  for (const meal of data.meals) ins.run(meal);
  db.prepare('UPDATE profile SET factor = 1.0 WHERE id = 1').run();
}

function resetBlocks(db) {
  db.prepare('DELETE FROM batch_blocks').run(); // cascada a pasos y táperes
  const insB = db.prepare('INSERT INTO batch_blocks (code, name, cook_day, covers, summary) VALUES (?, ?, ?, ?, ?)');
  const insS = db.prepare('INSERT INTO batch_steps (block_id, position, kind, title, detail, minutes) VALUES (?, ?, ?, ?, ?, ?)');
  const insC = db.prepare('INSERT INTO batch_containers (block_id, position, size_ml, qty, content, for_meals) VALUES (?, ?, ?, ?, ?, ?)');
  for (const b of data.blocks) {
    const { lastInsertRowid: id } = insB.run(b.code, b.name, b.cook_day, b.covers, b.summary);
    b.steps.forEach(([kind, title, detail, minutes], i) => insS.run(id, i + 1, kind, title, detail, minutes));
    b.containers.forEach(([size, qty, content, forMeals], i) => insC.run(id, i + 1, size, qty, content, forMeals));
  }
}

function resetShopping(db) {
  db.prepare('DELETE FROM shopping_items').run(); // cascada a price_overrides
  db.prepare('DELETE FROM price_cache').run();
  const ins = db.prepare(`INSERT INTO shopping_items (position, category, name, quantity, base_price, optional)
                          VALUES (?, ?, ?, ?, ?, ?)`);
  data.shopping.forEach(([cat, name, qty, price, opt], i) => ins.run(i + 1, cat, name, qty, price, opt));
}

function resetWorkout(db) {
  db.prepare('DELETE FROM workout_days').run(); // cascada a ejercicios; los logs usan slug y se conservan
  const insD = db.prepare('INSERT INTO workout_days (code, name, position) VALUES (?, ?, ?)');
  const insE = db.prepare(`INSERT INTO exercises (day_id, slug, position, name, muscle, sets, reps, rir, tempo, rest_s, notes)
                           VALUES (?, ?, ?, ?, ?, ?, ?, '1–2', ?, ?, ?)`);
  data.workout.forEach(([code, name, exs], i) => {
    const { lastInsertRowid: dayId } = insD.run(code, name, i + 1);
    exs.forEach(([slug, ename, muscle, sets, reps, rest, notes, tempo], j) =>
      insE.run(dayId, slug, j + 1, ename, muscle, sets, reps, tempo || '2–3 s bajada', rest, notes));
  });
  setSetting(db, 'training', data.training);
}

const RESETS = { menu: resetMenu, bloques: resetBlocks, compra: resetShopping, rutina: resetWorkout };

function resetSection(db, section) {
  const sections = section === 'todo' ? Object.keys(RESETS) : [section];
  for (const s of sections) if (!RESETS[s]) throw new Error(`Sección desconocida: ${s}`);
  db.transaction(() => sections.forEach(s => RESETS[s](db)))();
  return sections;
}

function seedAll(db) {
  db.transaction(() => {
    seedProfile(db);
    resetMenu(db);
    resetBlocks(db);
    resetShopping(db);
    resetWorkout(db);
  })();
}

module.exports = { seedAll, resetSection, RESETS };
