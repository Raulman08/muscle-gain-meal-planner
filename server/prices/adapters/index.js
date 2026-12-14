// Registro de supermercados. Para añadir uno: crea una instancia de StoreAdapter
// (o una subclase con fetchLive) y añádela aquí.
'use strict';
const { StoreAdapter } = require('./base');

// Índices de precio orientativos (comparativas de cestas tipo OCU, redondeados).
const adapters = [
  new StoreAdapter({ id: 'mercadona', name: 'Mercadona', priceIndex: 1.00 }),
  new StoreAdapter({ id: 'lidl', name: 'Lidl', priceIndex: 0.95, categoryIndex: { frescos: 0.97 } }),
  new StoreAdapter({ id: 'aldi', name: 'Aldi', priceIndex: 0.94 }),
  new StoreAdapter({ id: 'carrefour', name: 'Carrefour', priceIndex: 1.03, categoryIndex: { carbohidratos: 0.97 } }),
  new StoreAdapter({ id: 'alcampo', name: 'Alcampo', priceIndex: 0.98 }),
  new StoreAdapter({ id: 'eroski', name: 'Eroski', priceIndex: 1.07, categoryIndex: { proteinas: 1.03 } }),
  new StoreAdapter({ id: 'dia', name: 'Dia', priceIndex: 1.00, categoryIndex: { despensa: 0.97 } }),
];

const byId = Object.fromEntries(adapters.map(a => [a.id, a]));

module.exports = { adapters, byId };
