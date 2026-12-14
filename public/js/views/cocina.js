// A) Cocina en bloques: pasos con checklist persistente y temporizador, reparto por táperes.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, n0, mmss, todayIdx, confirmDialog, attempt } from '../ui.js';
import { startTimer, getTimers, remaining, onTimersChange, stopTimer } from '../timers.js';
import { sectionHead, btn, chev, trackOpen, isOpen, more } from './shared.js';

const KIND = { prep: 'Preparar', coccion: 'Cocción', enfriado: 'Enfriado', reparto: 'Reparto' };
const opened = new Set();
const ui = { block: [0, 1, 6].includes(todayIdx()) ? 'bloque1' : 'bloque2' }; // Dom–Mar → B1; Mié–Sáb → B2

export async function render(root) {
  let blocks = await api.get('/blocks');
  const timerFor = id => getTimers().find(t => t.id === `step-${id}`);

  const draw = () => {
    const b = blocks.find(x => x.code === ui.block) || blocks[0];
    const done = b.steps.filter(s => s.done).length;
    const pct = b.steps.length ? Math.round((done / b.steps.length) * 100) : 0;
    const firstReparto = b.steps.findIndex(x => x.kind === 'reparto');
    const next = b.steps.findIndex(x => !x.done);
    root.innerHTML = `
      ${sectionHead('Cocina')}
      <div class="seg seg--wide" role="tablist" aria-label="Bloque">
        ${blocks.map(x => `<button role="tab" data-act="block" data-code="${x.code}" aria-selected="${x.code === b.code}">
          <b>${esc(x.name)}</b><span>${esc(x.cook_day)} → ${esc(x.covers)}</span></button>`).join('')}
      </div>

      <div class="hero">
        <div class="hero__top"><span class="hero__label">Progreso del ${esc(b.name).toLowerCase()}</span><span class="pill tnum">${pct}%</span></div>
        <div class="hero__big"><span class="num tnum">${done}</span><span class="unit tnum">de ${b.steps.length} pasos</span></div>
        <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progreso del bloque">
          <div class="progress__fill" style="width:${pct}%"></div>
        </div>
        <p class="hero__summary">${next >= 0 ? `Siguiente: <b>${esc(b.steps[next].title)}</b>` : 'Bloque terminado. A disfrutar de la semana.'}</p>
      </div>

      <ol class="steps">
        ${b.steps.map((s, i) => {
          const t = timerFor(s.id);
          const key = `s${s.id}`;
          return `
          <li class="step step--${s.kind}${s.done ? ' is-done' : ''}">
            <label class="step__check">
              <input type="checkbox" data-act="step" data-id="${s.id}" ${s.done ? 'checked' : ''}>
              <span class="checkmark">${icon('check')}</span>
              <span class="sr-only">Marcar paso ${i + 1}</span>
            </label>
            <details class="step__body" data-key="${key}" ${isOpen(opened, key)}>
              <summary>
                <span class="step__txt">
                  <span class="step__meta"><span class="step__n">${String(i + 1).padStart(2, '0')}</span><span class="step__kind">${KIND[s.kind]}</span>${s.minutes ? `<span>· ${s.minutes} min</span>` : ''}</span>
                  <h3>${esc(s.title)}</h3>
                </span>
                ${chev()}
              </summary>
              <div class="step__detail">
                <p>${esc(s.detail)}</p>
                ${s.kind === 'reparto' && i === firstReparto ? containers(b) : ''}
              </div>
            </details>
            ${s.minutes ? `
              <div class="step__timer">
                ${t ? `<span class="timer-big tnum" data-timer="${t.id}">${t.done ? 'Listo' : mmss(remaining(t))}</span>
                       <button class="icon-btn" data-act="stop" data-id="${s.id}" aria-label="Quitar temporizador">${icon('close')}</button>`
                    : `<button class="btn btn--ghost btn--sm" data-act="timer" data-id="${s.id}" aria-label="Temporizador de ${s.minutes} minutos">${icon('timer')}<span class="tnum">${s.minutes}′</span></button>`}
              </div>` : ''}
          </li>`;
        }).join('')}
      </ol>

      ${more(opened, 'quick', 'Temporizador rápido', 'timer', `
        <div class="chips">
          ${[3, 5, 10, 12, 15, 20, 25, 30, 40].map(m => `<button class="chip" data-act="quick" data-min="${m}"><span class="tnum">${m}</span> min</button>`).join('')}
        </div>`)}
      ${more(opened, 'opts', 'Sobre este bloque y opciones', 'info', `
        <p class="muted">${esc(b.summary)}</p>
        <p class="note">${icon('info')}<span>Dos sesiones de batch cooking cubren las comidas de táper de toda la semana.</span></p>
        <div class="foot-acts">
          ${btn('clear', 'Desmarcar este bloque', 'refresh')}
          ${btn('reset', 'Restaurar bloques iniciales', 'reset')}
        </div>`)}`;
  };

  const containers = b => `
    <div class="tapers">
      ${b.containers.map(c => {
        const h = Math.round(22 + (c.size_ml / 1040) * 30);
        return `
        <div class="taper">
          <svg class="taper__jar" viewBox="0 0 44 56" aria-hidden="true">
            <rect x="4" y="${54 - h}" width="36" height="${h}" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>
            <rect x="2" y="${50 - h}" width="40" height="6" rx="2" fill="currentColor"/>
          </svg>
          <div class="taper__info">
            <span class="taper__size tnum"><b>${c.qty} ×</b> ${n0(c.size_ml)} ml</span>
            <span class="taper__content">${esc(c.content)}</span>
            <span class="taper__for">${esc(c.for_meals)}</span>
          </div>
        </div>`;
      }).join('')}
    </div>`;

  root.addEventListener('click', async e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'block') { ui.block = el.dataset.code; draw(); }
    if (act === 'timer') {
      const s = blocks.flatMap(x => x.steps).find(x => x.id === Number(el.dataset.id));
      startTimer({ key: `step-${s.id}`, label: s.title, seconds: s.minutes * 60, kind: 'cocina' });
    }
    if (act === 'stop') stopTimer(`step-${el.dataset.id}`);
    if (act === 'quick') startTimer({ label: `Cocina ${el.dataset.min} min`, seconds: Number(el.dataset.min) * 60, kind: 'cocina' });
    if (act === 'clear') {
      await attempt(() => api.post(`/blocks/${ui.block}/clear`), 'Checklist desmarcada');
      blocks = await api.get('/blocks'); draw();
    }
    if (act === 'reset' && await confirmDialog('Restaurar bloques', 'Se vuelven a cargar los pasos y el reparto de táperes del plan inicial.', 'Restaurar')) {
      await attempt(() => api.post('/reset', { section: 'bloques' }), 'Bloques restaurados');
      blocks = await api.get('/blocks'); draw();
    }
  });

  root.addEventListener('change', async e => {
    const el = e.target.closest('[data-act="step"]');
    if (!el) return;
    const id = Number(el.dataset.id);
    const r = await attempt(() => api.patch(`/steps/${id}`, { done: el.checked }));
    if (!r) { el.checked = !el.checked; return; }
    blocks.flatMap(x => x.steps).find(x => x.id === id).done = r.done;
    draw();
  });

  trackOpen(root, opened);
  const off = onTimersChange(draw);
  draw();
  return off;
}
