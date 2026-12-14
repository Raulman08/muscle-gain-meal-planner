// Ajustes: zona, perfil, temporizadores y restaurar el plan inicial.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, confirmDialog, attempt } from '../ui.js';
import { zoneFormHtml, saveZoneForm, onZoneChange } from '../zone.js';
import { startTimer } from '../timers.js';
import { sectionHead, chev, trackOpen, isOpen } from './shared.js';

const opened = new Set(['zona']);
const group = (key, title, body) => `
  <details class="set-group" data-key="${key}" ${isOpen(opened, key)}>
    <summary><h2 class="h-sm">${title}</h2>${chev()}</summary>
    <div class="set-group__body">${body}</div>
  </details>`;

const RESETS = [
  ['menu', 'Menú semanal', 'Las 28 comidas y el factor ×1,00.'],
  ['bloques', 'Bloques de cocina', 'Pasos, checklist y táperes.'],
  ['compra', 'Lista de la compra', 'Productos, precios orientativos; borra precios manuales.'],
  ['rutina', 'Rutina', 'Ejercicios A/B/C y 3 días por semana. Tus series se conservan.'],
  ['todo', 'Todo el plan', 'Las cuatro cosas a la vez. Peso e historial de entreno no se tocan.'],
];

export async function render(root) {
  let profile = await api.get('/profile');

  const draw = () => {
    root.innerHTML = `
      ${sectionHead('Ajustes')}
      <div class="settings">
        ${group('zona', `${icon('pin')} Zona y supermercados`, `
          <p class="small muted">Se usa para comparar precios. Puedes cambiarla cuando quieras, también desde la cabecera.</p>
          <form id="zone-form" class="stack">${zoneFormHtml(undefined, 'za')}
            <button class="btn btn--primary" type="submit">Guardar zona</button></form>`)}

        ${group('perfil', `${icon('peso')} Perfil y objetivo`, `
          <form id="profile-form" class="stack">
            <div class="field"><label for="p-obj">Objetivo</label><input id="p-obj" name="objetivo" maxlength="200" value="${esc(profile.objetivo)}"></div>
            <div class="field-row">
              <div class="field"><label for="p-peso">Peso inicial (kg)</label><input id="p-peso" name="peso_inicial" inputmode="decimal" value="${String(profile.peso_inicial).replace('.', ',')}"></div>
              <div class="field"><label for="p-f">Factor del menú</label><input id="p-f" name="factor" inputmode="decimal" value="${String(profile.factor).replace('.', ',')}"></div>
            </div>
            <div class="field-row field-row--4">
              <div class="field"><label for="p-k1">kcal mín.</label><input id="p-k1" name="kcal_min" type="number" value="${profile.kcal_min}"></div>
              <div class="field"><label for="p-k2">kcal máx.</label><input id="p-k2" name="kcal_max" type="number" value="${profile.kcal_max}"></div>
              <div class="field"><label for="p-p1">Prot. mín. g</label><input id="p-p1" name="prot_min" type="number" value="${profile.prot_min}"></div>
              <div class="field"><label for="p-p2">Prot. máx. g</label><input id="p-p2" name="prot_max" type="number" value="${profile.prot_max}"></div>
            </div>
            <button class="btn btn--primary" type="submit">Guardar perfil</button>
          </form>`)}

        ${group('timers', `${icon('timer')} Temporizadores`, `
          <p class="small muted">Suenan y vibran al terminar (en iPhone la vibración no está disponible). Siguen contando aunque cambies de sección.</p>
          <div class="chips">
            ${[60, 90, 120, 180].map(s => `<button class="chip" data-act="rest" data-s="${s}">Descanso <span class="tnum">${s / 60 >= 1 && s % 60 === 0 ? `${s / 60} min` : `${s} s`}</span></button>`).join('')}
            ${[5, 10, 20, 30].map(m => `<button class="chip" data-act="cook" data-m="${m}">Cocina <span class="tnum">${m} min</span></button>`).join('')}
          </div>`)}

        ${group('resets', `${icon('reset')} Volver al plan inicial`, `
          <ul class="resets">
            ${RESETS.map(([id, t, d]) => `
              <li><div><b>${t}</b><span class="small muted">${d}</span></div>
                <button class="btn btn--ghost btn--sm${id === 'todo' ? ' btn--danger' : ''}" data-act="reset" data-id="${id}" data-t="${t}">Restaurar</button></li>`).join('')}
          </ul>`)}
      </div>`;
  };

  root.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (e.target.id === 'zone-form') await saveZoneForm(fd);
    if (e.target.id === 'profile-form') {
      const body = Object.fromEntries(fd);
      const p = await attempt(() => api.put('/profile', body), 'Perfil guardado');
      if (p) { profile = p; draw(); }
    }
  });

  root.addEventListener('click', async e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'rest') startTimer({ key: 'rest', label: 'Descanso', seconds: Number(el.dataset.s), kind: 'descanso' });
    if (el.dataset.act === 'cook') startTimer({ label: `Cocina ${el.dataset.m} min`, seconds: Number(el.dataset.m) * 60, kind: 'cocina' });
    if (el.dataset.act === 'reset' && await confirmDialog(`Restaurar: ${el.dataset.t}`, 'Se vuelve a sembrar con el plan inicial. El peso y los registros de entreno se conservan.', 'Restaurar')) {
      await attempt(() => api.post('/reset', { section: el.dataset.id }), 'Restaurado');
      profile = await api.get('/profile'); draw();
    }
  });

  trackOpen(root, opened);
  const off = onZoneChange(() => draw());
  draw();
  return off;
}
