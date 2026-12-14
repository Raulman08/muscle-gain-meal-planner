// Utilidades de interfaz: escape, formato, avisos y diálogos.
import { icon } from './icons.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const nf2 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf1 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
export const eur = n => `${nf2.format(n)} €`;
export const n1 = n => nf1.format(n);
export const n0 = n => nf0.format(n);

export const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const DAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const DAYS_ABBR = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const todayIdx = () => (new Date().getDay() + 6) % 7; // 0 = lunes
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fmtDate = iso => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
};
export const mmss = s => {
  s = Math.max(0, Math.ceil(s));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
};

// Aviso breve en la parte baja
export function toast(msg, kind = 'info') {
  const host = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast--${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.innerHTML = `${icon(kind === 'error' ? 'alert' : kind === 'ok' ? 'check' : 'info')}<span>${esc(msg)}</span>`;
  host.append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, kind === 'error' ? 4200 : 2600);
}

// Ejecuta una acción async mostrando el error si falla
export async function attempt(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg, 'ok'); return r; }
  catch (e) { toast(e.message || 'Algo ha fallado', 'error'); return undefined; }
}

// Diálogo modal (hoja inferior en móvil). onSubmit(formData, form) → true para cerrar.
export function openDialog({ title, body, submit = 'Guardar', onSubmit, wide = false, cancel = 'Cancelar' }) {
  const dlg = document.createElement('dialog');
  dlg.className = `sheet${wide ? ' sheet--wide' : ''}`;
  dlg.innerHTML = `
    <form method="dialog" class="sheet__form" novalidate>
      <header class="sheet__head">
        <h2>${esc(title)}</h2>
        <button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('close')}</button>
      </header>
      <div class="sheet__body">${body}</div>
      ${onSubmit ? `<footer class="sheet__foot">
        <button type="button" class="btn btn--ghost" data-close>${esc(cancel)}</button>
        <button type="submit" class="btn btn--primary">${esc(submit)}</button>
      </footer>` : ''}
    </form>`;
  document.body.append(dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) close(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  const form = dlg.querySelector('form');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!onSubmit) return close();
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    try { if ((await onSubmit(new FormData(form), form, dlg)) !== false) close(); }
    finally { btn.disabled = false; }
  });
  dlg.showModal();
  const first = dlg.querySelector('input, textarea, select');
  if (first && matchMedia('(pointer: fine)').matches) first.focus();
  return { dlg, close };
}

export function confirmDialog(title, text, submit = 'Confirmar') {
  return new Promise(resolve => {
    let decided = false;
    const { dlg } = openDialog({
      title, submit,
      body: `<p class="muted">${esc(text)}</p>`,
      onSubmit: () => { decided = true; resolve(true); },
    });
    dlg.addEventListener('close', () => { if (!decided) resolve(false); });
  });
}
