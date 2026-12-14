// Rutina, log de series y peso corporal.
'use strict';
const express = require('express');
const { getSetting, setSetting } = require('../db');
const { analyzeWeights } = require('../lib/weight');
const { h, num, str, isoDate, HttpError } = require('./util');

const CODES = ['A', 'B', 'C'];

// Asigna A/B/C en rotación a los días elegidos (0 = lunes)
function schedule(weekdays) {
  const sorted = [...new Set(weekdays)].sort((a, b) => a - b);
  return Array.from({ length: 7 }, (_, d) => {
    const i = sorted.indexOf(d);
    return { day: d, code: i === -1 ? null : CODES[i % CODES.length] };
  });
}

module.exports = db => {
  const r = express.Router();

  r.get('/workout', h((req, res) => {
    const days = db.prepare('SELECT * FROM workout_days ORDER BY position').all();
    const exs = db.prepare('SELECT * FROM exercises ORDER BY day_id, position').all();
    const training = getSetting(db, 'training');
    res.json({
      training, schedule: schedule(training.weekdays),
      days: days.map(d => ({ ...d, exercises: exs.filter(e => e.day_id === d.id) })),
    });
  }));

  r.put('/workout/training', h((req, res) => {
    const wd = req.body?.weekdays;
    if (!Array.isArray(wd) || wd.length < 1 || wd.length > 6 || wd.some(d => !Number.isInteger(d) || d < 0 || d > 6))
      throw new HttpError(400, 'Elige entre 1 y 6 días de entreno');
    const training = { ...getSetting(db, 'training'), weekdays: [...new Set(wd)].sort((a, b) => a - b) };
    setSetting(db, 'training', training);
    res.json({ training, schedule: schedule(training.weekdays) });
  }));

  r.put('/exercises/:id', h((req, res) => {
    const e = db.prepare('SELECT * FROM exercises WHERE id = ?').get(req.params.id);
    if (!e) throw new HttpError(404, 'Ejercicio no encontrado');
    const b = req.body || {};
    for (const k of ['name', 'muscle', 'sets', 'reps', 'rir', 'tempo', 'notes'])
      if (b[k] !== undefined) e[k] = str(b[k], { max: k === 'notes' ? 500 : 120, allowEmpty: k === 'notes', name: k });
    if (b.rest_s !== undefined) e.rest_s = Math.round(num(b.rest_s, { min: 15, max: 600, name: 'descanso' }));
    db.prepare(`UPDATE exercises SET name=@name, muscle=@muscle, sets=@sets, reps=@reps, rir=@rir, tempo=@tempo,
                rest_s=@rest_s, notes=@notes WHERE id=@id`).run(e);
    res.json(e);
  }));

  // Sesión de un día: series de hoy + última sesión anterior de cada ejercicio
  r.get('/workout/session', h((req, res) => {
    const code = String(req.query.code || '').toUpperCase();
    const date = isoDate(String(req.query.date || ''));
    const day = db.prepare('SELECT * FROM workout_days WHERE code = ?').get(code);
    if (!day) throw new HttpError(404, 'Día de rutina no encontrado');
    const exs = db.prepare('SELECT * FROM exercises WHERE day_id = ? ORDER BY position').all(day.id);
    const setsOn = db.prepare('SELECT * FROM workout_sets WHERE exercise_slug = ? AND date = ? ORDER BY set_no, id');
    const prevDate = db.prepare('SELECT MAX(date) AS d FROM workout_sets WHERE exercise_slug = ? AND date < ?');
    const best = db.prepare('SELECT MAX(weight) AS w, MAX(reps) AS r FROM workout_sets WHERE exercise_slug = ?');
    res.json({
      day, date,
      exercises: exs.map(e => {
        const pd = prevDate.get(e.slug, date).d;
        return { ...e, today: setsOn.all(e.slug, date), previous: pd ? { date: pd, sets: setsOn.all(e.slug, pd) } : null, best: best.get(e.slug) };
      }),
    });
  }));

  r.get('/workout/history/:slug', h((req, res) => {
    const rows = db.prepare('SELECT * FROM workout_sets WHERE exercise_slug = ? ORDER BY date DESC, set_no').all(req.params.slug);
    const byDate = [];
    for (const s of rows) {
      let g = byDate[byDate.length - 1];
      if (!g || g.date !== s.date) { g = { date: s.date, sets: [] }; byDate.push(g); }
      g.sets.push(s);
    }
    res.json(byDate.slice(0, Math.min(Number(req.query.limit) || 8, 50)));
  }));

  r.post('/workout/sets', h((req, res) => {
    const b = req.body || {};
    const slug = str(b.exercise_slug, { max: 60, name: 'ejercicio' });
    const date = isoDate(b.date);
    const weight = b.weight === null || b.weight === '' || b.weight === undefined ? null : num(b.weight, { min: 0, max: 500, name: 'peso' });
    const reps = b.reps === null || b.reps === '' || b.reps === undefined ? null : Math.round(num(b.reps, { min: 0, max: 500, name: 'reps' }));
    if (weight === null && reps === null) throw new HttpError(400, 'Indica peso o repeticiones');
    const setNo = db.prepare('SELECT COALESCE(MAX(set_no), 0) + 1 AS n FROM workout_sets WHERE exercise_slug = ? AND date = ?').get(slug, date).n;
    const note = b.note ? str(b.note, { max: 200, allowEmpty: true, name: 'nota' }) : '';
    const { lastInsertRowid } = db.prepare(`INSERT INTO workout_sets (exercise_slug, date, set_no, weight, reps, note, created_at)
                                            VALUES (?, ?, ?, ?, ?, ?, ?)`).run(slug, date, setNo, weight, reps, note, new Date().toISOString());
    res.status(201).json(db.prepare('SELECT * FROM workout_sets WHERE id = ?').get(lastInsertRowid));
  }));

  r.delete('/workout/sets/:id', h((req, res) => {
    db.prepare('DELETE FROM workout_sets WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  }));

  // ---- Peso corporal ----
  const weightsPayload = () => {
    const p = db.prepare('SELECT * FROM profile WHERE id = 1').get();
    const entries = db.prepare('SELECT * FROM weights ORDER BY date').all();
    return { initial: p.peso_inicial, factor: p.factor, entries, analysis: analyzeWeights(entries, { kcalBase: (p.kcal_min + p.kcal_max) / 2 }) };
  };

  r.get('/weights', h((req, res) => res.json(weightsPayload())));

  r.post('/weights', h((req, res) => {
    const date = isoDate(req.body?.date);
    const kg = Math.round(num(req.body?.kg, { min: 30, max: 250, name: 'peso' }) * 10) / 10;
    const note = req.body?.note ? str(req.body.note, { max: 200, allowEmpty: true, name: 'nota' }) : '';
    db.prepare(`INSERT INTO weights (date, kg, note) VALUES (?, ?, ?)
                ON CONFLICT(date) DO UPDATE SET kg = excluded.kg, note = excluded.note`).run(date, kg, note);
    res.status(201).json(weightsPayload());
  }));

  r.delete('/weights/:id', h((req, res) => {
    db.prepare('DELETE FROM weights WHERE id = ?').run(req.params.id);
    res.json(weightsPayload());
  }));

  return r;
};

module.exports.schedule = schedule;
