// D) Peso corporal semanal con gráfica SVG propia y aviso de ajuste calórico.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, n1, todayISO, fmtDate, confirmDialog, attempt } from '../ui.js';
import { sectionHead, trackOpen, more } from './shared.js';

const DAY = 86400000;
const opened = new Set();
const ms = d => Date.parse(`${d}T00:00:00Z`);

export async function render(root) {
  let data = await api.get('/weights');

  const draw = () => {
    const a = data.analysis;
    const last = data.entries.at(-1);
    const total = last ? last.kg - data.initial : 0;
    root.innerHTML = `
      ${sectionHead('Peso')}

      <div class="hero">
        <div class="hero__top">
          <span class="hero__label">${last ? `Último registro · ${fmtDate(last.date)}` : 'Peso inicial del plan'}</span>
          ${last ? `<span class="pill tnum">${total >= 0 ? '+' : ''}${n1(total)} kg</span>` : ''}
        </div>
        <div class="hero__big"><span class="num tnum">${last ? n1(last.kg) : n1(data.initial)}</span><span class="unit">kg</span></div>
        <p class="hero__line tnum">${last ? `Empezaste en ${n1(data.initial)} kg` : 'Apunta tu primer peso para ver la evolución.'}</p>
      </div>

      <form class="weigh__form" id="wform">
        <label class="field"><span>Peso de hoy (kg)</span><input name="kg" inputmode="decimal" required placeholder="${last ? n1(last.kg) : '77,0'}"></label>
        <button class="btn btn--primary" type="submit">${icon('plus')}<span>Apuntar</span></button>
        <details class="weigh__date">
          <summary>${icon('history')}<span>Otra fecha</span></summary>
          <label class="field"><span>Fecha</span><input type="date" name="date" value="${todayISO()}" max="${todayISO()}" required></label>
        </details>
      </form>

      <div class="advice advice--${a.status}" role="status">
        ${icon(a.status === 'estancado' || a.status === 'rapido' ? 'alert' : 'info')}
        <div>
          <p>${esc(a.message)}</p>
          ${a.status === 'estancado' ? `<button class="btn btn--primary btn--sm" data-act="apply">${icon('plus')}<span>Subir ~175 kcal (factor ×${(data.factor * a.factor_suggest).toFixed(2).replace('.', ',')})</span></button>` : ''}
          <p class="small muted">Orientativo: no sustituye el consejo de un profesional.</p>
        </div>
      </div>

      <section class="chart-card">
        <h2 class="h-sm">Evolución</h2>
        ${chart()}
        <p class="legend small"><span class="lg lg--line"></span>Peso <span class="lg lg--band"></span>Ritmo objetivo 0,25–0,5 kg/sem <span class="lg lg--dash"></span>Inicio ${n1(data.initial)} kg</p>
      </section>

      ${data.entries.length ? more(opened, 'log', `Registros <span class="tnum">(${data.entries.length})</span>`, 'history', `
        <table class="wtable tnum">
          <thead><tr><th>Fecha</th><th>Peso</th><th>Cambio</th><th><span class="sr-only">Borrar</span></th></tr></thead>
          <tbody>
            ${[...data.entries].reverse().map((e, i, arr) => {
              const prev = arr[i + 1];
              const d = prev ? e.kg - prev.kg : null;
              return `<tr><td>${fmtDate(e.date)}</td><td>${n1(e.kg)} kg</td>
                <td class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d == null ? '—' : `${d >= 0 ? '+' : ''}${n1(d)}`}</td>
                <td><button class="icon-btn icon-btn--sm" data-act="del" data-id="${e.id}" aria-label="Borrar registro del ${fmtDate(e.date)}">${icon('trash')}</button></td></tr>`;
            }).join('')}
          </tbody>
        </table>`) : ''}`;
  };

  const chart = () => {
    const W = 640, H = 280, L = 58, R = 16, T = 18, B = 40;
    const es = data.entries;
    if (es.length < 1) return `<div class="empty empty--chart">${icon('peso')}<p>Aún no hay registros. El primero marca el punto de partida.</p></div>`;
    const start = { date: es[0].date, kg: es[0].kg };
    const t0 = ms(start.date);
    const tN = Math.max(ms(es.at(-1).date), t0 + 28 * DAY);
    const weeks = (tN - t0) / (7 * DAY);
    const ys = [...es.map(e => e.kg), data.initial, start.kg + weeks * 0.5];
    const yMin = Math.floor(Math.min(...ys) - 0.5), yMax = Math.ceil(Math.max(...ys) + 0.5);
    const x = t => L + ((t - t0) / (tN - t0)) * (W - L - R);
    const y = kg => T + (1 - (kg - yMin) / (yMax - yMin)) * (H - T - B);
    const ticks = [];
    const step = yMax - yMin > 6 ? 2 : 1;
    for (let v = yMin; v <= yMax; v += step) ticks.push(v);
    const band = `${x(t0)},${y(start.kg)} ${x(tN)},${y(start.kg + weeks * 0.5)} ${x(tN)},${y(start.kg + weeks * 0.25)}`;
    const pts = es.map(e => `${x(ms(e.date)).toFixed(1)},${y(e.kg).toFixed(1)}`).join(' ');
    return `
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de peso: ${es.length} registros, último ${n1(es.at(-1).kg)} kg">
      ${ticks.map(v => `<line class="chart__grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="chart__ylab" x="${L - 8}" y="${y(v) + 5}">${v}</text>`).join('')}
      <polygon class="chart__band" points="${band}"/>
      <line class="chart__init" x1="${L}" x2="${W - R}" y1="${y(data.initial)}" y2="${y(data.initial)}"/>
      ${es.length > 1 ? `<polyline class="chart__line" points="${pts}"/>` : ''}
      ${es.map(e => `<circle class="chart__dot" cx="${x(ms(e.date)).toFixed(1)}" cy="${y(e.kg).toFixed(1)}" r="4.5"><title>${fmtDate(e.date)}: ${n1(e.kg)} kg</title></circle>`).join('')}
      <text class="chart__xlab" x="${L}" y="${H - 8}">${fmtDate(start.date)}</text>
      <text class="chart__xlab" x="${W - R}" y="${H - 8}" text-anchor="end">${fmtDate(new Date(tN).toISOString().slice(0, 10))}</text>
    </svg>`;
  };

  root.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const r = await attempt(() => api.post('/weights', { date: fd.get('date'), kg: fd.get('kg') }), 'Peso apuntado');
    if (r) { data = r; draw(); }
  });

  root.addEventListener('click', async e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'del' && await confirmDialog('Borrar registro', '¿Seguro que quieres borrar este peso?', 'Borrar')) {
      const r = await attempt(() => api.del(`/weights/${el.dataset.id}`));
      if (r) { data = r; draw(); }
    }
    if (el.dataset.act === 'apply') {
      const next = Math.round(data.factor * data.analysis.factor_suggest * 100) / 100;
      const p = await attempt(() => api.put('/profile', { factor: next }), `Factor del menú en ×${next.toFixed(2).replace('.', ',')}`);
      if (p) { data.factor = p.factor; draw(); }
    }
  });

  trackOpen(root, opened);
  draw();
}
