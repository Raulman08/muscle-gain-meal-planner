// C) Entrenamiento en casa: rutina A/B/C, log por serie, historial y descanso.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, n1, mmss, DAYS_SHORT, DAYS, todayIdx, todayISO, fmtDate, openDialog, attempt, toast } from '../ui.js';
import { startTimer, getTimers, remaining } from '../timers.js';
import { sectionHead, chev, trackOpen, isOpen, more } from './shared.js';

const ui = { code: null, date: todayISO() };
const opened = new Set();
let autoOpened = false;

export async function render(root) {
  let w = await api.get('/workout');
  let ses = null;
  const todayCode = () => w.schedule[todayIdx()].code;
  if (!ui.code) ui.code = todayCode() || 'A';

  const loadSession = async () => { ses = await api.get(`/workout/session?code=${ui.code}&date=${ui.date}`); };
  await loadSession();

  const setTxt = s => `${s.weight != null ? `${n1(s.weight)} kg` : 'Peso corporal'}${s.reps != null ? ` × ${s.reps}` : ''}`;

  const draw = () => {
    const isToday = ui.date === todayISO();
    const restToday = isToday && !todayCode();
    const day = w.days.find(d => d.code === ui.code);
    if (!autoOpened) {
      // Abre de entrada el primer ejercicio sin series hoy: es el que toca
      const first = ses.exercises.find(e => !e.today.length) || ses.exercises[0];
      if (first) opened.add(`x${first.slug}`);
      autoOpened = true;
    }
    root.innerHTML = `
      ${sectionHead('Entreno')}

      <div class="weekplan">
        <div class="weekplan__days" aria-label="Semana de entreno">
          ${w.schedule.map(s => `
            <div class="weekplan__d${s.day === todayIdx() ? ' is-today' : ''}${s.code ? '' : ' is-rest'}" aria-label="${DAYS[s.day]}: ${s.code ? `día ${s.code}` : 'descanso'}">
              <span aria-hidden="true">${DAYS_SHORT[s.day]}</span><b aria-hidden="true">${s.code || '·'}</b>
            </div>`).join('')}
        </div>
        <button class="icon-btn" data-act="freq" aria-label="Cambiar días de entreno">${icon('edit')}</button>
      </div>

      ${restToday ? `
        <section class="hero rest-card">
          <span class="hero__label">Hoy</span>
          <h2 class="num">Descanso</h2>
          <ul class="dash-list">${w.training.movilidad.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          <p class="small">Si hoy te viene mejor entrenar, elige un día abajo.</p>
        </section>` : ''}

      <div class="session-bar">
        <div class="seg seg--abc" role="tablist" aria-label="Día de rutina">
          ${w.days.map(d => `<button role="tab" data-act="code" data-code="${d.code}" aria-selected="${d.code === ui.code}">
            <b>Día ${d.code}</b><span>${esc(d.name)}</span></button>`).join('')}
        </div>
      </div>

      <div class="dayrow">
        <h2 class="dayname">${esc(day.name)}${isToday ? '' : ` <small>· ${fmtDate(ui.date)}</small>`}</h2>
        <label class="date-pick"><span class="sr-only">Fecha de la sesión</span>
          <input type="date" value="${ui.date}" max="${todayISO()}" data-act="date"></label>
      </div>

      <div class="exercises">${ses.exercises.map(exCard).join('')}</div>

      ${more(opened, 'tip', 'Cómo progresar', 'info', `<p class="muted">Sobrecarga progresiva: cuando llegues al tope del rango de reps en todas las series con 1–2 en reserva, sube peso (o dificultad) y vuelve al mínimo del rango. Entrenas ${w.training.weekdays.length} días por semana.</p>`)}`;
  };

  const exCard = (e, i) => {
    const lastPrev = e.previous?.sets.at(-1);
    const lastToday = e.today.at(-1);
    const ref = lastToday || lastPrev;
    const rest = getTimers().find(t => t.id === 'rest');
    const key = `x${e.slug}`;
    return `
    <details class="ex${e.today.length ? ' is-started' : ''}" data-slug="${esc(e.slug)}" data-key="${esc(key)}" ${isOpen(opened, key)}>
      <summary>
        <span class="ex__n tnum">${e.today.length ? icon('check') : i + 1}</span>
        <span class="ex__title"><h3>${esc(e.name)}</h3>
          <span class="ex__muscle tnum"><b>${esc(e.sets)} × ${esc(e.reps)}</b> · ${e.today.length ? `${e.today.length} ${e.today.length === 1 ? 'serie' : 'series'} hoy` : esc(e.muscle)}</span></span>
        ${chev()}
      </summary>
      <div class="ex__body">
        <ul class="rx tnum">
          <li>RIR <b>${esc(e.rir)}</b></li>
          <li>Tempo <b>${esc(e.tempo)}</b></li>
          <li>Descanso <b>${mmss(e.rest_s)}</b></li>
          ${e.today.length ? `<li>${esc(e.muscle)}</li>` : ''}
        </ul>
        ${e.notes ? `<p class="ex__notes">${esc(e.notes)}</p>` : ''}
        <div class="ex__prev">${icon('history')}
          ${e.previous ? `<span>Última vez · ${fmtDate(e.previous.date)}: <b class="tnum">${e.previous.sets.map(setTxt).join(' · ')}</b></span>`
                       : '<span>Sin registros anteriores. Apunta la primera sesión.</span>'}
        </div>
        ${e.today.length ? `
          <ol class="sets">
            ${e.today.map(s => `<li><span class="sets__n tnum">S${s.set_no}</span><span class="tnum">${setTxt(s)}</span>
              <button class="icon-btn icon-btn--sm" data-act="del-set" data-id="${s.id}" aria-label="Borrar serie ${s.set_no}">${icon('close')}</button></li>`).join('')}
          </ol>` : ''}
        <form class="logset" data-slug="${esc(e.slug)}" data-rest="${e.rest_s}" data-name="${esc(e.name)}">
          <label><span>kg</span><input name="weight" inputmode="decimal" placeholder="—" value="${ref?.weight != null ? String(ref.weight).replace('.', ',') : ''}" aria-label="Peso o resistencia en kg"></label>
          <label><span>reps</span><input name="reps" inputmode="numeric" placeholder="0" value="${ref?.reps ?? ''}" aria-label="Repeticiones"></label>
          <button class="btn btn--primary" type="submit">${icon('check')}<span>Serie ${e.today.length + 1}</span></button>
          <button class="btn btn--ghost" type="button" data-act="rest" data-rest="${e.rest_s}" data-name="${esc(e.name)}" aria-label="Iniciar descanso">${icon('timer')}<span class="tnum">${rest && rest.label.endsWith(e.name) && !rest.done ? `<span data-timer="rest">${mmss(remaining(rest))}</span>` : mmss(e.rest_s)}</span></button>
        </form>
        <div class="ex__tools"><button class="btn btn--ghost btn--sm" data-act="edit-ex" data-id="${e.id}">${icon('edit')}<span>Editar ejercicio</span></button></div>
      </div>
    </details>`;
  };

  const restTimer = (seconds, name) => startTimer({ key: 'rest', label: `Descanso · ${name}`, seconds, kind: 'descanso' });

  const freqDialog = () => openDialog({
    title: 'Días de entreno',
    body: `
      <p class="muted small">Elige los días; se reparten A → B → C en orden y se repite. Por defecto 3 días (lunes, miércoles, viernes).</p>
      <div class="chips chips--days">
        ${DAYS.map((d, i) => `<label class="chip-check"><input type="checkbox" name="d" value="${i}" ${w.training.weekdays.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}
      </div>`,
    onSubmit: async fd => {
      const weekdays = fd.getAll('d').map(Number);
      const r = await attempt(() => api.put('/workout/training', { weekdays }), 'Frecuencia guardada');
      if (!r) return false;
      w = await api.get('/workout'); draw();
    },
  });

  const exDialog = e => openDialog({
    title: 'Editar ejercicio',
    body: `
      <div class="field"><label for="e-n">Nombre</label><input id="e-n" name="name" maxlength="120" required value="${esc(e.name)}"></div>
      <div class="field"><label for="e-m">Grupo muscular</label><input id="e-m" name="muscle" maxlength="120" required value="${esc(e.muscle)}"></div>
      <div class="field-row field-row--4">
        <div class="field"><label for="e-s">Series</label><input id="e-s" name="sets" maxlength="20" required value="${esc(e.sets)}"></div>
        <div class="field"><label for="e-r">Reps</label><input id="e-r" name="reps" maxlength="40" required value="${esc(e.reps)}"></div>
        <div class="field"><label for="e-rir">RIR</label><input id="e-rir" name="rir" maxlength="20" required value="${esc(e.rir)}"></div>
        <div class="field"><label for="e-d">Descanso (s)</label><input id="e-d" name="rest_s" type="number" min="15" max="600" required value="${e.rest_s}"></div>
      </div>
      <div class="field"><label for="e-t">Tempo</label><input id="e-t" name="tempo" maxlength="60" required value="${esc(e.tempo)}"></div>
      <div class="field"><label for="e-no">Técnica y material</label><textarea id="e-no" name="notes" rows="3" maxlength="500">${esc(e.notes)}</textarea></div>`,
    onSubmit: async fd => {
      const r = await attempt(() => api.put(`/exercises/${e.id}`, Object.fromEntries(fd)), 'Ejercicio guardado');
      if (!r) return false;
      await loadSession(); draw();
    },
  });

  root.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-act]');
    if (!el || el.tagName === 'INPUT') return;
    const act = el.dataset.act;
    if (act === 'code') { ui.code = el.dataset.code; autoOpened = false; await loadSession(); draw(); }
    if (act === 'rest') restTimer(Number(el.dataset.rest), el.dataset.name);
    if (act === 'freq') freqDialog();
    if (act === 'edit-ex') exDialog(ses.exercises.find(x => x.id === Number(el.dataset.id)));
    if (act === 'del-set') { await attempt(() => api.del(`/workout/sets/${el.dataset.id}`)); await loadSession(); draw(); }
  });

  root.addEventListener('change', async ev => {
    if (ev.target.dataset.act === 'date' && ev.target.value) { ui.date = ev.target.value; await loadSession(); draw(); }
  });

  root.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = ev.target.closest('.logset');
    if (!f) return;
    const fd = new FormData(f);
    const body = { exercise_slug: f.dataset.slug, date: ui.date, weight: fd.get('weight').trim().replace(',', '.') || null, reps: fd.get('reps').trim() || null };
    if (body.weight == null && body.reps == null) { toast('Apunta las reps (y el peso si usas carga)', 'error'); return; }
    const r = await attempt(() => api.post('/workout/sets', body));
    if (!r) return;
    restTimer(Number(f.dataset.rest), f.dataset.name);
    await loadSession(); draw();
  });

  trackOpen(root, opened);
  draw();
}
