// Zona (ciudad, CP/barrio, supermercados): chip en cabecera + formulario compartido con Ajustes.
import { api } from './api.js';
import { icon } from './icons.js';
import { esc, openDialog, attempt } from './ui.js';

export const state = { zone: null, stores: [] };
const subs = new Set();
export const onZoneChange = fn => { subs.add(fn); return () => subs.delete(fn); };

export async function loadZone() {
  [state.zone, state.stores] = await Promise.all([api.get('/zone'), api.get('/stores')]);
  subs.forEach(fn => fn(state.zone));
  return state.zone;
}

export function zoneText(z = state.zone) {
  if (!z) return '…';
  const extra = [z.cp, z.barrio].filter(Boolean).join(' · ');
  return extra ? `${z.ciudad} · ${extra}` : z.ciudad;
}

export function zoneFormHtml(z = state.zone, px = 'zd') {
  return `
    <div class="field">
      <label for="${px}-ciudad">Ciudad</label>
      <input id="${px}-ciudad" name="ciudad" required maxlength="80" value="${esc(z.ciudad)}" autocomplete="address-level2">
    </div>
    <div class="field-row">
      <div class="field">
        <label for="${px}-cp">Código postal</label>
        <input id="${px}-cp" name="cp" inputmode="numeric" pattern="\\d{5}" maxlength="5" value="${esc(z.cp)}" placeholder="07001" autocomplete="postal-code">
      </div>
      <div class="field">
        <label for="${px}-barrio">Barrio</label>
        <input id="${px}-barrio" name="barrio" maxlength="80" value="${esc(z.barrio)}" placeholder="Opcional">
      </div>
    </div>
    <fieldset class="field">
      <legend>Supermercados que te pillan cerca</legend>
      <div class="chips">
        ${state.stores.map(s => `
          <label class="chip-check">
            <input type="checkbox" name="supermercados" value="${s.id}" ${z.supermercados.includes(s.id) ? 'checked' : ''}>
            <span>${esc(s.name)}</span>
          </label>`).join('')}
      </div>
    </fieldset>`;
}

export async function saveZoneForm(fd) {
  const body = {
    ciudad: fd.get('ciudad') || '',
    cp: fd.get('cp') || '',
    barrio: fd.get('barrio') || '',
    supermercados: fd.getAll('supermercados'),
  };
  const z = await attempt(() => api.put('/zone', body), 'Zona guardada');
  if (!z) return false;
  state.zone = z;
  subs.forEach(fn => fn(z));
  return true;
}

export function openZoneDialog() {
  openDialog({ title: 'Tu zona', body: zoneFormHtml(), onSubmit: fd => saveZoneForm(fd) });
}

export function mountZoneChip(el) {
  const render = () => {
    el.innerHTML = `${icon('pin')}<span class="zone-chip__txt">${esc(zoneText())}</span><span class="zone-chip__edit">${icon('edit')}</span>`;
    el.title = 'Cambiar zona';
  };
  el.addEventListener('click', openZoneDialog);
  onZoneChange(render);
  render();
}
