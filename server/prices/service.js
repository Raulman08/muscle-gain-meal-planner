// Servicio de precios: overrides del usuario > caché por zona (TTL) > adaptador live > estimación.
'use strict';
const { adapters, byId } = require('./adapters');

const TTL_MS = (Number(process.env.PRICE_TTL_HOURS) || 24) * 3600 * 1000;
const LIVE = process.env.PRICES_LIVE === '1';
const LIVE_TIMEOUT_MS = 4000;

function zoneKey(zone = {}) {
  return `${(zone.ciudad || '').trim().toLowerCase()}|${(zone.cp || '').trim()}`;
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

async function resolvePrice(db, adapter, item, zone, zkey, now, refresh) {
  if (!refresh) {
    const c = db.prepare('SELECT * FROM price_cache WHERE zone_key = ? AND store = ? AND item_id = ?').get(zkey, adapter.id, item.id);
    if (c && now - c.fetched_at < TTL_MS) return { price: c.price, origin: c.origin, source: c.source, updated: c.fetched_at };
  }
  let result = null;
  if (LIVE && adapter.live) {
    try {
      const r = await withTimeout(adapter.fetchLive(item, zone, {}), LIVE_TIMEOUT_MS);
      if (r && Number.isFinite(r.price)) result = { price: r.price, origin: 'verificado', source: r.source || adapter.name };
    } catch { /* fallo o timeout: seguimos con la estimación, sin reintentar */ }
  }
  if (!result) {
    const e = adapter.estimate(item, zone);
    if (!e) return null;
    result = { price: e.price, origin: 'estimado', source: e.source };
  }
  db.prepare(`INSERT INTO price_cache (zone_key, store, item_id, price, origin, source, fetched_at)
              VALUES (?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(zone_key, store, item_id) DO UPDATE SET price = excluded.price, origin = excluded.origin,
                source = excluded.source, fetched_at = excluded.fetched_at`)
    .run(zkey, adapter.id, item.id, result.price, result.origin, result.source, now);
  return { ...result, updated: now };
}

// Devuelve la lista con precios por supermercado, totales y cesta elegida.
async function buildShopping(db, zone, { refresh = false, globalStore = null } = {}) {
  const now = Date.now();
  const zkey = zoneKey(zone);
  const stores = (zone.supermercados || []).map(id => byId[id]).filter(Boolean);
  const items = db.prepare('SELECT * FROM shopping_items ORDER BY position').all();
  const overrides = db.prepare('SELECT * FROM price_overrides').all();
  const ov = new Map(overrides.map(o => [`${o.item_id}:${o.store}`, o]));

  const outItems = [];
  for (const item of items) {
    const prices = {};
    for (const a of stores) {
      const o = ov.get(`${item.id}:${a.id}`);
      if (o) { prices[a.id] = { price: o.price, origin: o.origin, source: 'Introducido por ti', updated: Date.parse(o.updated_at) }; continue; }
      const p = await resolvePrice(db, a, item, zone, zkey, now, refresh);
      if (p) prices[a.id] = p;
    }
    const priced = Object.entries(prices);
    const cheapest = priced.length ? priced.reduce((m, e) => (e[1].price < m[1].price ? e : m))[0] : null;
    const chosen = (item.chosen_store && prices[item.chosen_store]) ? item.chosen_store
      : (globalStore && prices[globalStore]) ? globalStore : cheapest;
    outItems.push({
      id: item.id, position: item.position, category: item.category, name: item.name, quantity: item.quantity,
      base_price: item.base_price, base_origin: 'estimado', optional: !!item.optional, purchased: !!item.purchased,
      chosen_store: item.chosen_store, prices, cheapest, chosen,
    });
  }

  const storeTotals = stores.map(a => {
    let total = 0, missing = 0;
    for (const it of outItems) {
      if (it.optional) continue;
      const p = it.prices[a.id];
      if (p) total += p.price; else missing++;
    }
    return { id: a.id, name: a.name, total: round(total), missing };
  }).sort((x, y) => x.total - y.total);

  let basket = 0, pending = 0;
  for (const it of outItems) {
    if (it.optional || !it.chosen || !it.prices[it.chosen]) continue;
    basket += it.prices[it.chosen].price;
    if (!it.purchased) pending += it.prices[it.chosen].price;
  }
  const base = outItems.reduce((s, it) => s + (it.optional || it.base_price == null ? 0 : it.base_price), 0);

  return {
    zone, zone_key: zkey, live_enabled: LIVE, ttl_hours: TTL_MS / 3600000,
    stores: storeTotals, items: outItems,
    totals: { basket: round(basket), pending: round(pending), base_estimate: round(base), global_store: globalStore },
  };
}

function round(n) { return Math.round(n * 100) / 100; }

function listStores() {
  return adapters.map(a => ({ id: a.id, name: a.name, live: a.live && LIVE, price_index: a.priceIndex }));
}

module.exports = { buildShopping, listStores, zoneKey };
