// Construye la app Express (separada de index.js para poder testearla).
'use strict';
const path = require('node:path');
const express = require('express');

function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  const api = express.Router();
  api.get('/health', (req, res) => res.json({ ok: true, version: require('../package.json').version }));
  api.use(require('./routes/profile')(db));
  api.use(require('./routes/menu')(db));
  api.use(require('./routes/shopping')(db));
  api.use(require('./routes/training')(db));
  api.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
  api.use((err, req, res, _next) => {
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Error interno' : err.message });
  });
  app.use('/api', api);

  const pub = path.join(__dirname, '..', 'public');
  app.use(express.static(pub, {
    setHeaders(res, file) {
      // Todo revalida con ETag en cada carga: un despliegue nuevo se ve al momento
      // (sw.js nunca debe quedar en caché larga o el navegador no detecta versiones nuevas)
      res.setHeader('Cache-Control', 'no-cache');
    },
  }));
  // SPA: cualquier otra ruta GET devuelve index.html
  app.get('*', (req, res) => res.sendFile(path.join(pub, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } }));
  return app;
}

module.exports = { createApp };
