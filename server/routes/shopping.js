// Lista de la compra y comparador de precios.
'use strict';
const express = require('express');
const { getSetting, setSetting } = require('../db');
const { buildShopping } = require('../prices/service');
const { byId } = require('../prices/adapters');
const { h, num, str, HttpError } = require('./util');

module.exports = db => {
  const r = express.Router();
  const build = (refresh = false) => buildShopping(db, getSetting(db, 'zone'), { refresh, globalStore: getSetting(db, 'shopping_store') });

  r.get('/shopping', h(async (req, res) => res.json(await build(req.query.refresh === '1'))));

  r.patch('/shopping/:id', h(async (req, res) => {
    const it = db.prepare('SELECT * FROM shopping_items WHERE id = ?').get(req.params.id);
    if (!it) throw new HttpError(404, 'Producto no encontrado');
    const b = req.body || {};
    if (b.purchased !== undefined) it.purchased = b.purchased ? 1 : 0;
    if (b.name !== undefined) it.name = str(b.name, { max: 120, name: 'nombre' });
    if (b.quantity !== undefined) it.quantity = str(b.quantity, { max: 80, name: 'cantidad' });
    if (b.chosen_store !== undefined) {
      if (b.chosen_store !== null && !byId[b.chosen_store]) throw new HttpError(400, 'Supermercado no válido');
      it.chosen_store = b.chosen_store;
    }
    db.prepare('UPDATE shopping_items SET purchased=@purchased, name=@name, quantity=@quantity, chosen_store=@chosen_store WHERE id=@id').run(it);
    res.json({ ok: true });
  }));

  r.post('/shopping/uncheck-all', h((req, res) => {
    db.prepare('UPDATE shopping_items SET purchased = 0').run();
    res.json({ ok: true });
  }));

  // Elegir supermercado para toda la compra: store = id | null (null = el más barato por producto)
  r.post('/shopping/choose', h((req, res) => {
    const store = req.body ? req.body.store : null;
    if (store !== null && store !== undefined && !byId[store]) throw new HttpError(400, 'Supermercado no válido');
    setSetting(db, 'shopping_store', store ?? null);
    db.prepare('UPDATE shopping_items SET chosen_store = NULL').run();
    res.json({ ok: true, store: store ?? null });
  }));

  // Precio a mano: origin 'manual' (lo apuntas tú) o 'verificado' (comprobado en tienda/web)
  r.put('/prices/:itemId/:store', h((req, res) => {
    const { itemId, store } = req.params;
    if (!byId[store]) throw new HttpError(400, 'Supermercado no válido');
    if (!db.prepare('SELECT 1 FROM shopping_items WHERE id = ?').get(itemId)) throw new HttpError(404, 'Producto no encontrado');
    const price = Math.round(num(req.body?.price, { min: 0, max: 500, name: 'precio' }) * 100) / 100;
    const origin = req.body?.origin === 'verificado' ? 'verificado' : 'manual';
    db.prepare(`INSERT INTO price_overrides (item_id, store, price, origin, updated_at) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(item_id, store) DO UPDATE SET price = excluded.price, origin = excluded.origin, updated_at = excluded.updated_at`)
      .run(itemId, store, price, origin, new Date().toISOString());
    res.json({ ok: true, price, origin });
  }));

  r.delete('/prices/:itemId/:store', h((req, res) => {
    db.prepare('DELETE FROM price_overrides WHERE item_id = ? AND store = ?').run(req.params.itemId, req.params.store);
    res.json({ ok: true });
  }));

  return r;
};
