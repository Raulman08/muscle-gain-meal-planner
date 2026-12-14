// Punto de entrada: abre la BD (migra + siembra si está vacía) y escucha.
'use strict';
const { openDb } = require('./db');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 8104;
const HOST = process.env.HOST || '127.0.0.1';

const db = openDb();
const server = createApp(db).listen(PORT, HOST, () => console.log(`Masa Plan escuchando en http://${HOST}:${PORT}`));

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { server.close(() => { db.close(); process.exit(0); }); });
}
