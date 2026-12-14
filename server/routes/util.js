'use strict';

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Envuelve handlers async para que los errores lleguen al middleware de errores
const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const num = (v, { min = -Infinity, max = Infinity, name = 'valor' } = {}) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${name} no válido`);
  return n;
};
const str = (v, { max = 500, name = 'texto', allowEmpty = false } = {}) => {
  if (typeof v !== 'string') throw new HttpError(400, `${name} no válido`);
  const s = v.trim();
  if (!allowEmpty && !s) throw new HttpError(400, `${name} vacío`);
  if (s.length > max) throw new HttpError(400, `${name} demasiado largo`);
  return s;
};
const isoDate = (v, name = 'fecha') => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new HttpError(400, `${name} no válida (YYYY-MM-DD)`);
  return v;
};

module.exports = { HttpError, h, num, str, isoDate };
