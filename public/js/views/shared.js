// Piezas de interfaz compartidas entre vistas.
import { icon } from '../icons.js';
import { esc } from '../ui.js';

export const SLOT_LABEL = { desayuno: 'Desayuno', comida: 'Comida', merienda: 'Merienda', cena: 'Cena' };

// Etiqueta tipo cinta de carrocero con el origen de la comida
export function originTag(type, label) {
  const ico = type === 'rapida' ? 'bolt' : type === 'fresco' ? 'fresco' : 'taper';
  return `<span class="tape tape--${esc(type)}">${icon(ico)}<span>${esc(label)}</span></span>`;
}

// Escala cantidades "135 g", "300 ml", "1,1 kg" por el factor (redondeo a 5 g/ml)
export function scaleText(text, f) {
  if (!f || Math.abs(f - 1) < 0.001) return esc(text);
  return esc(text).replace(/(\d+(?:[.,]\d+)?)\s?(kg|g|ml)\b/g, (m, n, u) => {
    const v = parseFloat(n.replace(',', '.')) * f;
    const out = u === 'kg' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(Math.round(v / 5) * 5);
    return `<mark class="scaled" title="Original: ${m}">${out} ${u}</mark>`;
  });
}

export function sectionHead(title, sub = '', actions = '') {
  return `<header class="vhead">
    <div><h1>${title}</h1>${sub ? `<p class="vhead__sub">${sub}</p>` : ''}</div>
    ${actions ? `<div class="vhead__acts">${actions}</div>` : ''}
  </header>`;
}

export const btn = (act, label, ico, extra = '', cls = 'btn--ghost') =>
  `<button type="button" class="btn ${cls}" data-act="${act}" ${extra}>${ico ? icon(ico) : ''}<span>${label}</span></button>`;

// Flecha de los acordeones
export const chev = () => icon('chevron', 'chev');

// Las vistas se redibujan con innerHTML: recordamos qué <details data-key> estaban abiertos.
// El evento "toggle" no burbujea, por eso se escucha en captura.
export function trackOpen(root, set) {
  root.addEventListener('toggle', e => {
    const k = e.target.dataset?.key;
    if (!k) return;
    e.target.open ? set.add(k) : set.delete(k);
  }, true);
}
export const isOpen = (set, key) => (set.has(key) ? 'open' : '');

// Fila desplegable secundaria ("Más opciones", "Registros"…)
export const more = (set, key, title, ico, body) => `
  <details class="more" data-key="${key}" ${isOpen(set, key)}>
    <summary>${ico ? icon(ico) : ''}<span>${title}</span>${chev()}</summary>
    <div class="more__body">${body}</div>
  </details>`;
