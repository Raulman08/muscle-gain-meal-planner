// B) Lista de la compra + comparador de supermercados de la zona.
import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, eur, openDialog, confirmDialog, attempt } from '../ui.js';
import { state as zoneState, onZoneChange, zoneText, openZoneDialog } from '../zone.js';
import { sectionHead, btn, chev, trackOpen, isOpen, more } from './shared.js';

const CATS = [
  ['proteinas', 'Proteínas'],
  ['carbohidratos', 'Carbohidratos y legumbres'],
  ['frescos', 'Frutas, verduras y grasas saludables'],
  ['despensa', 'Despensa y extras'],
];
const ORIGIN = { estimado: 'Estimado', verificado: 'Verificado', manual: 'Manual' };
const open = new Set();
const opened = new Set();

const originBadge = o => `<span class="origin origin--${o}" title="Origen del precio">${ORIGIN[o] || o}</span>`;

export async function render(root) {
  let data = await api.get('/shopping');
  const storeName = id => (zoneState.stores.find(s => s.id === id) || { name: id }).name;
  const reload = async (refresh = false) => { data = await api.get(`/shopping${refresh ? '?refresh=1' : ''}`); draw(); };

  const draw = () => {
    const stores = data.stores;
    const max = Math.max(...stores.map(s => s.total), 1);
    const min = Math.min(...stores.map(s => s.total));
    const g = data.totals.global_store;
    const bought = data.items.filter(i => i.purchased && !i.optional).length;
    const total = data.items.filter(i => !i.optional).length;
    const cheapest = stores.find(s => s.total === min);
    root.innerHTML = `
      ${sectionHead('Compra')}

      <div class="hero">
        <div class="hero__top">
          <span class="hero__label">Tu cesta · ${g ? `todo en ${esc(storeName(g))}` : 'lo más barato de cada sitio'}</span>
          <span class="pill tnum">${bought}/${total}</span>
        </div>
        <div class="hero__big"><span class="num tnum">${eur(data.totals.basket)}</span></div>
        <div class="progress" role="progressbar" aria-valuenow="${bought}" aria-valuemin="0" aria-valuemax="${total}" aria-label="Productos comprados"><div class="progress__fill" style="width:${total ? (bought / total) * 100 : 0}%"></div></div>
        <p class="hero__line tnum">Falta por comprar: <b>${eur(data.totals.pending)}</b></p>
      </div>

      <details class="compare" data-key="cmp" ${isOpen(opened, 'cmp')}>
        <summary>
          <span class="compare__sum">
            <b id="cmp-h">Comparar supermercados</b>
            <span class="tnum">${cheapest ? `Más barato: ${esc(cheapest.name)}, ${eur(cheapest.total)}` : ''} · ${esc(zoneText())}</span>
          </span>
          ${chev()}
        </summary>
        <div class="compare__body">
          <ol class="bars">
            ${stores.map(s => `
              <li class="bar${g === s.id ? ' is-chosen' : ''}">
                <button class="bar__btn" data-act="choose" data-store="${s.id}" aria-pressed="${g === s.id}" aria-label="Comprar todo en ${esc(s.name)}, ${eur(s.total)}">
                  <span class="bar__name">${g === s.id ? icon('check') : ''}${esc(s.name)}${s.total === min ? '<span class="bar__best">Más barato</span>' : ''}</span>
                  <span class="bar__track"><span class="bar__fill" style="width:${((s.total / max) * 100).toFixed(1)}%"></span></span>
                  <span class="bar__val tnum">${eur(s.total)}</span>
                </button>
              </li>`).join('')}
            <li class="bar bar--mix${!g ? ' is-chosen' : ''}">
              <button class="bar__btn" data-act="choose" data-store="" aria-pressed="${!g}">
                <span class="bar__name">${!g ? icon('check') : icon('store')}Lo más barato de cada producto</span>
              </button>
            </li>
          </ol>
          <p class="note">${icon('info')}<span>${data.live_enabled ? 'Consulta en directo activada; si falla, se usa la estimación.' : 'Sin consulta en directo: precios <b>estimados</b> a partir del precio orientativo y el nivel de cada cadena en tu zona.'}
            Puedes poner el precio real de cada producto. Caché ${data.ttl_hours} h.</span></p>
          <div class="compare__head"><button class="btn btn--ghost btn--sm" data-act="refresh">${icon('refresh')}<span>Recalcular precios</span></button></div>
        </div>
      </details>

      ${CATS.map(([cat, label]) => {
        const items = data.items.filter(i => i.category === cat);
        if (!items.length) return '';
        const left = items.filter(i => !i.purchased).length;
        return `
        <section class="cat">
          <h2 class="cat__h">${label}<small class="tnum">${left ? `${left} por coger` : 'todo cogido'}</small></h2>
          <ul class="items">${items.map(itemRow).join('')}</ul>
        </section>`;
      }).join('')}

      ${more(opened, 'opts', 'Más opciones', 'ajustes', `
        <div class="foot-acts">
          ${btn('uncheck', 'Desmarcar todo', 'refresh')}
          ${btn('reset', 'Restaurar lista inicial', 'reset')}
        </div>`)}`;
  };

  const itemRow = it => {
    const p = it.chosen ? it.prices[it.chosen] : null;
    const isOpenItem = open.has(it.id);
    return `
    <li class="item${it.purchased ? ' is-done' : ''}${it.optional ? ' is-optional' : ''}">
      <div class="item__row">
        <label class="item__check">
          <input type="checkbox" data-act="buy" data-id="${it.id}" ${it.purchased ? 'checked' : ''}>
          <span class="checkmark">${icon('check')}</span>
          <span class="sr-only">Comprado: ${esc(it.name)}</span>
        </label>
        <button class="item__main" data-act="toggle" data-id="${it.id}" aria-expanded="${isOpenItem}" aria-label="${esc(it.name)}: ver precios por supermercado">
          <span class="item__txt">
            <span class="item__name">${esc(it.name)}</span>
            <span class="item__qty">${esc(it.quantity)}${it.optional ? ' · opcional' : ''}</span>
          </span>
          <span class="item__price">
            ${p ? `<span class="tnum item__eur">${eur(p.price)}</span><span class="item__store">${esc(storeName(it.chosen))}</span>`
                : '<span class="muted small">Sin precio</span>'}
          </span>
          ${chev()}
        </button>
      </div>
      ${isOpenItem ? `
      <div class="item__detail">
        <table class="ptable">
          <thead><tr><th>Súper</th><th>Precio</th><th>Origen</th><th><span class="sr-only">Acciones</span></th></tr></thead>
          <tbody>
          ${data.stores.map(s => {
            const sp = it.prices[s.id];
            const chosen = it.chosen === s.id;
            return `<tr class="${chosen ? 'is-chosen' : ''}${it.cheapest === s.id ? ' is-cheap' : ''}">
              <td><label class="pick"><input type="radio" name="pick-${it.id}" data-act="pick" data-id="${it.id}" data-store="${s.id}" ${chosen ? 'checked' : ''} ${sp ? '' : 'disabled'}><span>${esc(s.name)}</span></label></td>
              <td class="tnum">${sp ? eur(sp.price) : '—'}</td>
              <td>${sp ? originBadge(sp.origin) : ''}</td>
              <td><button class="icon-btn icon-btn--sm" data-act="price" data-id="${it.id}" data-store="${s.id}" aria-label="Editar precio en ${esc(s.name)}">${icon('edit')}</button></td>
            </tr>`;
          }).join('')}
          </tbody>
        </table>
        <div class="item__acts">
          ${it.base_price != null ? `<span class="small muted">Orientativo del plan: ${eur(it.base_price)}</span>` : ''}
          <button class="btn btn--ghost btn--sm" data-act="edit-item" data-id="${it.id}">${icon('edit')}<span>Nombre y cantidad</span></button>
        </div>
      </div>` : ''}
    </li>`;
  };

  const priceDialog = (it, store) => {
    const cur = it.prices[store];
    const isOverride = cur && cur.origin !== 'estimado';
    openDialog({
      title: `${it.name} · ${storeName(store)}`,
      body: `
        <div class="field"><label for="p-eur">Precio (€) para ${esc(it.quantity)}</label>
          <input id="p-eur" name="price" inputmode="decimal" required value="${cur ? String(cur.price).replace('.', ',') : ''}" placeholder="0,00"></div>
        <fieldset class="field"><legend>Origen</legend>
          <div class="chips">
            <label class="chip-check"><input type="radio" name="origin" value="manual" ${cur?.origin !== 'verificado' ? 'checked' : ''}><span>Manual (lo apunto yo)</span></label>
            <label class="chip-check"><input type="radio" name="origin" value="verificado" ${cur?.origin === 'verificado' ? 'checked' : ''}><span>Verificado en tienda/web</span></label>
          </div></fieldset>
        ${isOverride ? `<button type="button" class="btn btn--ghost btn--sm" data-del>${icon('trash')}<span>Volver al precio estimado</span></button>` : ''}`,
      onSubmit: async fd => {
        const ok = await attempt(() => api.put(`/prices/${it.id}/${store}`, { price: fd.get('price'), origin: fd.get('origin') }), 'Precio guardado');
        if (!ok) return false;
        await reload();
      },
    }).dlg.querySelector('[data-del]')?.addEventListener('click', async e => {
      await attempt(() => api.del(`/prices/${it.id}/${store}`), 'Precio estimado restaurado');
      e.target.closest('dialog').close(); e.target.closest('dialog').remove();
      await reload();
    });
  };

  const itemDialog = it => openDialog({
    title: 'Editar producto',
    body: `
      <div class="field"><label for="i-n">Nombre</label><input id="i-n" name="name" maxlength="120" required value="${esc(it.name)}"></div>
      <div class="field"><label for="i-q">Cantidad</label><input id="i-q" name="quantity" maxlength="80" required value="${esc(it.quantity)}"></div>`,
    onSubmit: async fd => {
      const ok = await attempt(() => api.patch(`/shopping/${it.id}`, Object.fromEntries(fd)), 'Producto guardado');
      if (!ok) return false;
      await reload();
    },
  });

  const find = id => data.items.find(i => i.id === Number(id));

  root.addEventListener('click', async e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.type === 'checkbox' || el.type === 'radio') return;
    const act = el.dataset.act;
    if (act === 'zone') openZoneDialog();
    if (act === 'toggle') { const id = Number(el.dataset.id); open.has(id) ? open.delete(id) : open.add(id); draw(); }
    if (act === 'choose') { await attempt(() => api.post('/shopping/choose', { store: el.dataset.store || null })); await reload(); }
    if (act === 'refresh') { await attempt(() => reload(true), 'Precios recalculados'); }
    if (act === 'price') priceDialog(find(el.dataset.id), el.dataset.store);
    if (act === 'edit-item') itemDialog(find(el.dataset.id));
    if (act === 'uncheck') { await attempt(() => api.post('/shopping/uncheck-all')); await reload(); }
    if (act === 'reset' && await confirmDialog('Restaurar lista', 'Se vuelve a la lista y precios orientativos iniciales. Se pierden tus precios manuales.', 'Restaurar')) {
      await attempt(() => api.post('/reset', { section: 'compra' }), 'Lista restaurada');
      open.clear(); await reload();
    }
  });

  root.addEventListener('change', async e => {
    const el = e.target;
    if (el.dataset.act === 'buy') {
      const ok = await attempt(() => api.patch(`/shopping/${el.dataset.id}`, { purchased: el.checked }));
      if (!ok) el.checked = !el.checked; else await reload();
    }
    if (el.dataset.act === 'pick') {
      await attempt(() => api.patch(`/shopping/${el.dataset.id}`, { chosen_store: el.dataset.store }));
      await reload();
    }
  });

  trackOpen(root, opened);
  const off = onZoneChange(() => reload());
  draw();
  return off;
}
