// Interfaz común de los adaptadores de supermercado.
//
// Cada adaptador expone:
//   id, name, priceIndex      → identidad y nivel de precios relativo (1 = media)
//   live                      → true si sabe consultar una fuente real
//   async fetchLive(item, zone, { signal }) → { price, source } | null
//   estimate(item, zone)      → { price, source } con origen 'estimado'
//
// El servicio llama a fetchLive solo si PRICES_LIVE=1 y el adaptador es live,
// con timeout y sin reintentos agresivos. Si falla o devuelve null, usa estimate().
'use strict';

// Hash determinista (FNV-1a) para que la variación por producto sea estable
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) / 0xffffffff;
}

// Ajuste orientativo por zona (transporte/insularidad); 1 = península media
function zoneIndex(zone = {}) {
  const txt = `${zone.ciudad || ''} ${zone.barrio || ''}`.toLowerCase();
  const cp = String(zone.cp || '');
  if (/balear|palma|mallorca|ibiza|eivissa|menorca|formentera/.test(txt) || cp.startsWith('07')) return 1.04;
  if (/canaria|tenerife|las palmas|lanzarote|fuerteventura/.test(txt) || cp.startsWith('35') || cp.startsWith('38')) return 0.98;
  if (/madrid|barcelona|donostia|san sebasti|bilbao/.test(txt)) return 1.02;
  return 1.0;
}

class StoreAdapter {
  constructor({ id, name, priceIndex = 1, categoryIndex = {}, note = '' }) {
    this.id = id;
    this.name = name;
    this.priceIndex = priceIndex;
    this.categoryIndex = categoryIndex;
    this.note = note;
    this.live = false;
  }

  // Sin fuente real por defecto: el fallback estimado es el camino normal.
  async fetchLive(_item, _zone, _opts) { return null; }

  estimate(item, zone) {
    if (item.base_price == null) return null;
    const jitter = 0.94 + hash(`${this.id}:${item.name}`) * 0.12; // ±6 % estable por producto
    const cat = this.categoryIndex[item.category] || 1;
    const price = item.base_price * this.priceIndex * cat * zoneIndex(zone) * jitter;
    return { price: Math.round(price * 100) / 100, source: `Estimación ${this.name} (nivel ${this.priceIndex.toFixed(2)})` };
  }
}

// Petición HTTP con timeout para adaptadores live (uso futuro)
async function fetchJson(url, { timeoutMs = 4000, signal } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  signal?.addEventListener('abort', () => ctrl.abort());
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'user-agent': 'masa-plan/1.0 (+https://github.com/Raulman08/masa-plan)' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(t); }
}

module.exports = { StoreAdapter, zoneIndex, hash, fetchJson };
