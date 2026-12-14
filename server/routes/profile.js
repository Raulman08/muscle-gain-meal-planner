// Perfil, zona, supermercados y resets.
'use strict';
const express = require('express');
const { getSetting, setSetting } = require('../db');
const { resetSection } = require('../seed');
const { listStores } = require('../prices/service');
const { byId } = require('../prices/adapters');
const { h, num, str, HttpError } = require('./util');

module.exports = db => {
  const r = express.Router();

  r.get('/profile', h((req, res) => res.json(db.prepare('SELECT * FROM profile WHERE id = 1').get())));

  r.put('/profile', h((req, res) => {
    const cur = db.prepare('SELECT * FROM profile WHERE id = 1').get();
    const b = req.body || {};
    const next = {
      nombre: b.nombre !== undefined ? str(b.nombre, { max: 80, allowEmpty: true, name: 'nombre' }) : cur.nombre,
      peso_inicial: b.peso_inicial !== undefined ? num(b.peso_inicial, { min: 30, max: 250, name: 'peso' }) : cur.peso_inicial,
      objetivo: b.objetivo !== undefined ? str(b.objetivo, { max: 200, name: 'objetivo' }) : cur.objetivo,
      kcal_min: b.kcal_min !== undefined ? num(b.kcal_min, { min: 1200, max: 6000, name: 'kcal mínimas' }) : cur.kcal_min,
      kcal_max: b.kcal_max !== undefined ? num(b.kcal_max, { min: 1200, max: 6000, name: 'kcal máximas' }) : cur.kcal_max,
      prot_min: b.prot_min !== undefined ? num(b.prot_min, { min: 40, max: 400, name: 'proteína mínima' }) : cur.prot_min,
      prot_max: b.prot_max !== undefined ? num(b.prot_max, { min: 40, max: 400, name: 'proteína máxima' }) : cur.prot_max,
      factor: b.factor !== undefined ? num(b.factor, { min: 0.6, max: 1.6, name: 'factor' }) : cur.factor,
    };
    if (next.kcal_min > next.kcal_max || next.prot_min > next.prot_max) throw new HttpError(400, 'El mínimo no puede superar al máximo');
    db.prepare(`UPDATE profile SET nombre=@nombre, peso_inicial=@peso_inicial, objetivo=@objetivo, kcal_min=@kcal_min,
                kcal_max=@kcal_max, prot_min=@prot_min, prot_max=@prot_max, factor=@factor WHERE id = 1`).run(next);
    res.json(db.prepare('SELECT * FROM profile WHERE id = 1').get());
  }));

  r.get('/zone', h((req, res) => res.json(getSetting(db, 'zone'))));

  r.put('/zone', h((req, res) => {
    const b = req.body || {};
    const supers = Array.isArray(b.supermercados) ? b.supermercados.filter(id => byId[id]) : null;
    if (!supers || !supers.length) throw new HttpError(400, 'Elige al menos un supermercado');
    const zone = {
      ciudad: str(b.ciudad, { max: 80, name: 'ciudad' }),
      cp: str(b.cp ?? '', { max: 10, allowEmpty: true, name: 'CP' }),
      barrio: str(b.barrio ?? '', { max: 80, allowEmpty: true, name: 'barrio' }),
      supermercados: [...new Set(supers)],
    };
    if (zone.cp && !/^\d{5}$/.test(zone.cp)) throw new HttpError(400, 'El CP debe tener 5 cifras');
    setSetting(db, 'zone', zone);
    res.json(zone);
  }));

  r.get('/stores', h((req, res) => res.json(listStores())));

  // Re-siembra menú / bloques / compra / rutina (o 'todo'). No toca pesos ni logs.
  r.post('/reset', h((req, res) => {
    const section = (req.body && req.body.section) || 'todo';
    try { res.json({ ok: true, reset: resetSection(db, section) }); }
    catch (e) { throw new HttpError(400, e.message); }
  }));

  return r;
};
