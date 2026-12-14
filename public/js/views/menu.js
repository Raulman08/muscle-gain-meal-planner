// A) Menú semanal: vista por día o semana, editar, intercambiar, factor y reset.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, n0, DAYS, DAYS_ABBR, todayIdx, openDialog, confirmDialog, attempt } from '../ui.js';
import { originTag, scaleText, sectionHead, btn, SLOT_LABEL, chev, trackOpen, isOpen, more } from './shared.js';

const ui = { day: todayIdx(), mode: 'dia' };
const opened = new Set();

export async function render(root) {
  let data = await api.get('/menu');

  const meal = id => data.days.flatMap(d => d.meals).find(m => m.id === id);

  const draw = () => {
    const f = data.factor;
    const d = data.days[ui.day];
    root.innerHTML = `
      ${sectionHead('Menú',  '',
        `<div class="seg" role="tablist" aria-label="Vista">
           <button role="tab" data-act="mode" data-mode="dia" aria-selected="${ui.mode === 'dia'}">Día</button>
           <button role="tab" data-act="mode" data-mode="semana" aria-selected="${ui.mode === 'semana'}">Semana</button>
         </div>`)}
      ${ui.mode === 'dia' ? dayView(d, f) : weekView(f)}
      ${more(opened, 'opts', `Cantidades <span class="tnum">×${f.toFixed(2).replace('.', ',')}</span> y opciones`, 'ajustes', `
        <div class="factor">
          <div class="factor__txt">
            <b>Factor de cantidades</b>
            <span class="muted small">Súbelo si el peso se estanca: escala gramos y macros de todo el menú.</span>
          </div>
          <div class="stepper">
            <button class="icon-btn" data-act="factor" data-d="-0.05" aria-label="Bajar factor">${icon('minus')}</button>
            <output class="stepper__val tnum">×${f.toFixed(2).replace('.', ',')}</output>
            <button class="icon-btn" data-act="factor" data-d="0.05" aria-label="Subir factor">${icon('plus')}</button>
          </div>
        </div>
        <p class="note">${icon('info')}<span>Objetivo ${n0(data.target.kcal[0])}–${n0(data.target.kcal[1])} kcal y ${data.target.protein[0]}–${data.target.protein[1]} g de proteína. Macros orientativos estimados con tablas de composición habituales; cantidades en seco o crudo.</span></p>
        <div class="foot-acts">${btn('reset', 'Volver al menú inicial', 'reset')}</div>`)}`;
  };

  const dayStrip = () => `
    <div class="daystrip" role="tablist" aria-label="Día">
      ${data.days.map((d, i) => `
        <button role="tab" class="daystrip__d${i === todayIdx() ? ' is-today' : ''}" data-act="day" data-day="${i}" aria-selected="${i === ui.day}" aria-label="${DAYS[i]}${i === todayIdx() ? ' (hoy)' : ''}">${DAYS_ABBR[i]}</button>`).join('')}
    </div>`;

  const hero = (d, f) => {
    const t = d.totals;
    const [lo, hi] = data.target.kcal;
    const kcal = t.kcal * f;
    const min = lo * 0.7, max = hi * 1.1;
    const pct = v => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100)).toFixed(1);
    const inRange = kcal >= lo - 60 && kcal <= hi + 60;
    return `
      <div class="hero">
        <div class="hero__top">
          <span class="hero__label">${DAYS[d.day]}${d.day === todayIdx() ? ' · hoy' : ''}</span>
          <span class="pill">${inRange ? 'En rango' : kcal < lo ? 'Por debajo' : 'Por encima'}</span>
        </div>
        <div class="hero__big"><span class="num tnum">${n0(kcal)}</span><span class="unit">kcal</span></div>
        <div class="range" role="img" aria-label="Objetivo entre ${n0(lo)} y ${n0(hi)} kcal">
          <div class="range__band" style="left:${pct(lo)}%;width:${(pct(hi) - pct(lo)).toFixed(1)}%"></div>
          <div class="range__fill" style="width:${pct(kcal)}%"></div>
        </div>
        <dl class="macros tnum">
          <div><dt>Proteína</dt><dd>${n0(t.protein * f)} g</dd></div>
          <div><dt>Hidratos</dt><dd>${n0(t.carbs * f)} g</dd></div>
          <div><dt>Grasa</dt><dd>${n0(t.fat * f)} g</dd></div>
        </dl>
      </div>`;
  };

  const dayView = (d, f) => `
    ${dayStrip()}
    ${hero(d, f)}
    <div class="meals">
      ${d.meals.map(m => `
        <details class="meal" data-key="m${m.id}" ${isOpen(opened, `m${m.id}`)}>
          <summary>
            <span class="meal__head">
              <h3 class="meal__slot">${SLOT_LABEL[m.slot]}</h3>
              ${originTag(m.origin_type, m.origin_label)}
            </span>
            <span class="meal__kcal tnum">${n0(m.kcal * f)}<small>kcal</small>${chev()}</span>
            <span class="meal__desc">${scaleText(m.description, f)}</span>
          </summary>
          <div class="meal__more">
            <span class="meal__macros tnum"><span>Prot.<b>${n0(m.protein * f)}</b></span><span>HC<b>${n0(m.carbs * f)}</b></span><span>Grasa<b>${n0(m.fat * f)}</b></span></span>
            <span class="meal__acts">
              <button class="btn btn--ghost btn--sm" data-act="swap" data-id="${m.id}" aria-label="Intercambiar ${SLOT_LABEL[m.slot]} con otro día">${icon('swap')}<span>Cambiar día</span></button>
              <button class="icon-btn" data-act="edit" data-id="${m.id}" aria-label="Editar ${SLOT_LABEL[m.slot]}">${icon('edit')}</button>
            </span>
          </div>
        </details>`).join('')}
    </div>`;

  const weekView = f => `
    <div class="week">
      ${data.days.map(d => `
        <section class="week__day${d.day === todayIdx() ? ' is-today' : ''}">
          <header><h2>${DAYS[d.day]}</h2><span class="tnum">${n0(d.totals.kcal * f)} kcal · ${n0(d.totals.protein * f)} g prot.</span></header>
          ${d.meals.map(m => `
            <button class="week__meal" data-act="goto" data-day="${d.day}">
              <span class="week__slot">${SLOT_LABEL[m.slot]}</span>
              <span class="week__desc">${scaleText(m.description, f)}</span>
            </button>`).join('')}
        </section>`).join('')}
    </div>`;

  const editDialog = m => openDialog({
    title: `${SLOT_LABEL[m.slot]} del ${DAYS[m.day].toLowerCase()}`,
    body: `
      <div class="field"><label for="m-desc">Descripción</label>
        <textarea id="m-desc" name="description" rows="4" maxlength="400" required>${esc(m.description)}</textarea></div>
      <div class="field-row">
        <div class="field"><label for="m-ot">Origen</label>
          <select id="m-ot" name="origin_type">
            ${[['bloque1', 'Táper Bloque 1'], ['bloque2', 'Táper Bloque 2'], ['fresco', 'Fresco'], ['rapida', 'Rápida'], ['mixto', 'Táper + fresco']]
              .map(([v, l]) => `<option value="${v}" ${m.origin_type === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select></div>
        <div class="field"><label for="m-ol">Etiqueta</label>
          <input id="m-ol" name="origin_label" maxlength="60" value="${esc(m.origin_label)}"></div>
      </div>
      <div class="field-row field-row--4">
        ${[['kcal', 'kcal'], ['protein', 'Prot. g'], ['carbs', 'HC g'], ['fat', 'Grasa g']].map(([k, l]) => `
          <div class="field"><label for="m-${k}">${l}</label><input id="m-${k}" name="${k}" type="number" inputmode="numeric" min="0" max="3000" value="${m[k]}"></div>`).join('')}
      </div>
      <p class="muted small">Valores base (factor ×1). El factor se aplica al mostrarlos.</p>`,
    onSubmit: async fd => {
      const body = Object.fromEntries(fd);
      const ok = await attempt(() => api.put(`/meals/${m.id}`, body), 'Comida guardada');
      if (!ok) return false;
      data = await api.get('/menu'); draw();
    },
  });

  const swapDialog = m => {
    const others = data.days.filter(d => d.day !== m.day).map(d => ({ d, x: d.meals.find(y => y.slot === m.slot) })).filter(o => o.x);
    openDialog({
      title: `Intercambiar ${SLOT_LABEL[m.slot].toLowerCase()} del ${DAYS[m.day].toLowerCase()}`,
      submit: 'Intercambiar',
      body: `
        <p class="muted small">Elige con qué día cambiarlo. Ojo: si mueves un táper, revisa qué día cocinas ese bloque.</p>
        <div class="radio-list">
          ${others.map(({ d, x }) => `
            <label class="radio-row">
              <input type="radio" name="b" value="${x.id}" required>
              <span class="radio-row__day">${DAYS_ABBR[d.day]}</span>
              <span class="radio-row__txt">${esc(x.description)}</span>
            </label>`).join('')}
        </div>`,
      onSubmit: async fd => {
        const b = Number(fd.get('b'));
        if (!b) return false;
        const ok = await attempt(() => api.post('/meals/swap', { a: m.id, b }), 'Comidas intercambiadas');
        if (!ok) return false;
        data = await api.get('/menu'); draw();
      },
    });
  };

  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'day') { ui.day = Number(b.dataset.day); draw(); }
    if (act === 'mode') { ui.mode = b.dataset.mode; draw(); }
    if (act === 'goto') { ui.day = Number(b.dataset.day); ui.mode = 'dia'; draw(); }
    if (act === 'edit') editDialog(meal(Number(b.dataset.id)));
    if (act === 'swap') swapDialog(meal(Number(b.dataset.id)));
    if (act === 'factor') {
      const next = Math.round((data.factor + Number(b.dataset.d)) * 100) / 100;
      const p = await attempt(() => api.put('/profile', { factor: next }));
      if (p) { data.factor = p.factor; draw(); }
    }
    if (act === 'reset' && await confirmDialog('Volver al menú inicial', 'Se restauran las 28 comidas originales y el factor ×1,00. El peso y los registros de entreno no se tocan.', 'Restaurar')) {
      await attempt(() => api.post('/reset', { section: 'menu' }), 'Menú restaurado');
      data = await api.get('/menu'); draw();
    }
  });

  trackOpen(root, opened);
  draw();
}
