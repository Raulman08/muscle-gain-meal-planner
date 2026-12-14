// Menú semanal y bloques de batch cooking.
'use strict';
const express = require('express');
const { h, num, str, HttpError } = require('./util');

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const SLOTS = ['desayuno', 'comida', 'merienda', 'cena'];
const ORIGINS = ['bloque1', 'bloque2', 'fresco', 'rapida', 'mixto'];

module.exports = db => {
  const r = express.Router();

  r.get('/menu', h((req, res) => {
    const profile = db.prepare('SELECT * FROM profile WHERE id = 1').get();
    const meals = db.prepare('SELECT * FROM meals ORDER BY day').all();
    const days = DAYS.map((name, day) => {
      const list = SLOTS.map(s => meals.find(m => m.day === day && m.slot === s)).filter(Boolean);
      const totals = list.reduce((t, m) => ({ kcal: t.kcal + m.kcal, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 });
      return { day, name, meals: list, totals };
    });
    res.json({ factor: profile.factor, target: { kcal: [profile.kcal_min, profile.kcal_max], protein: [profile.prot_min, profile.prot_max] }, days });
  }));

  r.put('/meals/:id', h((req, res) => {
    const cur = db.prepare('SELECT * FROM meals WHERE id = ?').get(req.params.id);
    if (!cur) throw new HttpError(404, 'Comida no encontrada');
    const b = req.body || {};
    const next = { ...cur };
    if (b.description !== undefined) next.description = str(b.description, { max: 400, name: 'descripción' });
    if (b.origin_type !== undefined) {
      if (!ORIGINS.includes(b.origin_type)) throw new HttpError(400, 'Origen no válido');
      next.origin_type = b.origin_type;
    }
    if (b.origin_label !== undefined) next.origin_label = str(b.origin_label, { max: 60, name: 'etiqueta' });
    for (const k of ['kcal', 'protein', 'carbs', 'fat']) if (b[k] !== undefined) next[k] = Math.round(num(b[k], { min: 0, max: 3000, name: k }));
    db.prepare(`UPDATE meals SET description=@description, origin_type=@origin_type, origin_label=@origin_label,
                kcal=@kcal, protein=@protein, carbs=@carbs, fat=@fat WHERE id=@id`).run(next);
    res.json(next);
  }));

  // Intercambia el contenido de dos comidas (p. ej. la comida del martes con la del jueves)
  r.post('/meals/swap', h((req, res) => {
    const { a, b } = req.body || {};
    const ma = db.prepare('SELECT * FROM meals WHERE id = ?').get(a);
    const mb = db.prepare('SELECT * FROM meals WHERE id = ?').get(b);
    if (!ma || !mb) throw new HttpError(404, 'Comida no encontrada');
    const upd = db.prepare(`UPDATE meals SET description=?, origin_type=?, origin_label=?, kcal=?, protein=?, carbs=?, fat=? WHERE id=?`);
    db.transaction(() => {
      upd.run(mb.description, mb.origin_type, mb.origin_label, mb.kcal, mb.protein, mb.carbs, mb.fat, ma.id);
      upd.run(ma.description, ma.origin_type, ma.origin_label, ma.kcal, ma.protein, ma.carbs, ma.fat, mb.id);
    })();
    res.json({ ok: true });
  }));

  // ---- Batch cooking ----
  r.get('/blocks', h((req, res) => {
    const blocks = db.prepare('SELECT * FROM batch_blocks ORDER BY id').all();
    const steps = db.prepare('SELECT * FROM batch_steps ORDER BY block_id, position').all();
    const conts = db.prepare('SELECT * FROM batch_containers ORDER BY block_id, position').all();
    res.json(blocks.map(b => ({
      ...b,
      steps: steps.filter(s => s.block_id === b.id).map(s => ({ ...s, done: !!s.done })),
      containers: conts.filter(c => c.block_id === b.id),
    })));
  }));

  r.patch('/steps/:id', h((req, res) => {
    const done = req.body && req.body.done ? 1 : 0;
    const info = db.prepare('UPDATE batch_steps SET done = ? WHERE id = ?').run(done, req.params.id);
    if (!info.changes) throw new HttpError(404, 'Paso no encontrado');
    res.json({ ok: true, done: !!done });
  }));

  r.post('/blocks/:code/clear', h((req, res) => {
    const info = db.prepare('UPDATE batch_steps SET done = 0 WHERE block_id = (SELECT id FROM batch_blocks WHERE code = ?)').run(req.params.code);
    res.json({ ok: true, cleared: info.changes });
  }));

  return r;
};
