// Arranque de la SPA: cabecera, navegación, router por hash y service worker.
import { icon } from './icons.js';
import { esc, toast } from './ui.js';
import { loadZone, mountZoneChip } from './zone.js';
import { mountTimerDock } from './timers.js';

const ROUTES = [
  { id: 'menu', label: 'Menú', icon: 'menu', load: () => import('./views/menu.js') },
  { id: 'cocina', label: 'Cocina', icon: 'cocina', load: () => import('./views/cocina.js') },
  { id: 'compra', label: 'Compra', icon: 'compra', load: () => import('./views/compra.js') },
  { id: 'entreno', label: 'Entreno', icon: 'entreno', load: () => import('./views/entreno.js') },
  { id: 'peso', label: 'Peso', icon: 'peso', load: () => import('./views/peso.js') },
  { id: 'ajustes', label: 'Ajustes', icon: 'ajustes', load: () => import('./views/ajustes.js'), secondary: true },
];

const main = document.getElementById('main');
const nav = document.getElementById('nav');
let current = null;
let cleanup = null;

function renderNav(active) {
  nav.innerHTML = ROUTES.map(r => `
    <a href="#/${r.id}" class="nav__item${r.secondary ? ' nav__item--secondary' : ''}" ${r.id === active ? 'aria-current="page"' : ''}>
      ${icon(r.icon)}<span>${esc(r.label)}</span>
    </a>`).join('');
}

async function route() {
  const [, id = 'menu', ...rest] = location.hash.split('/');
  const r = ROUTES.find(x => x.id === id) || ROUTES[0];
  renderNav(r.id);
  document.body.dataset.section = r.id;
  const cfg = document.getElementById('cfg-link');
  if (r.id === 'ajustes') cfg.setAttribute('aria-current', 'page'); else cfg.removeAttribute('aria-current');
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  const token = (current = Symbol(r.id));
  const view = document.createElement('section');
  view.className = `view view--${r.id}`;
  view.setAttribute('aria-label', r.label);
  view.innerHTML = '<div class="loading" aria-busy="true"><span></span><span></span><span></span></div>';
  main.replaceChildren(view);
  try {
    const mod = await r.load();
    if (token !== current) return;
    cleanup = await mod.render(view, { params: rest });
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="empty">${icon('alert')}<p>No se ha podido cargar esta sección.</p><p class="muted">${esc(e.message)}</p></div>`;
  }
  if (token === current) main.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

async function boot() {
  document.getElementById('brand-mark').innerHTML = icon('logo');
  document.getElementById('cfg-link').innerHTML = icon('ajustes');
  mountTimerDock(document.getElementById('timer-dock'));
  try { await loadZone(); } catch (e) { toast('No se pudo cargar la zona', 'error'); }
  mountZoneChip(document.getElementById('zone-chip'));
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Si ya había un SW y otro nuevo toma el control, recarga una sola vez para usar
    // los archivos nuevos (sin controlador previo es la primera instalación: no recarga)
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
}

boot();
