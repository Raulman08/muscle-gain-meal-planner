// Análisis orientativo de la evolución del peso para volumen limpio.
'use strict';

const DAY = 86400000;
const toMs = d => Date.parse(`${d}T00:00:00Z`);

/**
 * entries: [{date:'YYYY-MM-DD', kg}] en cualquier orden.
 * Compara el último registro con el más reciente que tenga 14–21+ días de antigüedad.
 * - ganancia < 0,2 kg en ≥ 2 semanas  → 'estancado' (sugerir +150–200 kcal)
 * - ritmo > 0,5 kg/semana             → 'rapido'
 * - en otro caso                      → 'ok'
 */
function analyzeWeights(entries, { kcalBase = 2975 } = {}) {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 2) return { status: 'pocos-datos', message: 'Apunta tu peso una vez por semana (mismo día, en ayunas) para ver la tendencia.' };
  const last = sorted[sorted.length - 1];
  const lastMs = toMs(last.date);
  const ref = [...sorted].reverse().find(e => lastMs - toMs(e.date) >= 14 * DAY);
  if (!ref) {
    const first = sorted[0];
    const days = (lastMs - toMs(first.date)) / DAY;
    return { status: 'pocos-datos', message: `Llevas ${Math.round(days)} días registrados. Con 2–3 semanas de datos se puede valorar si hay que ajustar.` };
  }
  const weeks = (lastMs - toMs(ref.date)) / (7 * DAY);
  const gain = +(last.kg - ref.kg).toFixed(2);
  const rate = +(gain / weeks).toFixed(2);
  const base = { gain, weeks: +weeks.toFixed(1), rate, from: ref.date, to: last.date };
  if (gain < 0.2) {
    return { ...base, status: 'estancado', kcal_suggest: [150, 200],
      factor_suggest: +(1 + 175 / kcalBase).toFixed(3),
      message: `${gain < 0 ? 'El peso ha bajado' : 'El peso apenas se ha movido'} en ${base.weeks} semanas (${fmt(gain)} kg). Orientativo: sube 150–200 kcal al día (p. ej. 30 g más de avena o 1 cucharada más de AOVE) y revisa en 2 semanas.` };
  }
  if (rate > 0.5) {
    return { ...base, status: 'rapido',
      message: `Subes ${fmt(rate)} kg/semana. Por encima de 0,5 kg/semana suele acumularse más grasa; valora quitar 100–150 kcal.` };
  }
  return { ...base, status: 'ok', message: `Ritmo de ${fmt(rate)} kg/semana: dentro del rango orientativo (0,25–0,5 kg/semana).` };
}

const fmt = n => (n > 0 ? '+' : '') + String(n).replace('.', ',');

module.exports = { analyzeWeights };
