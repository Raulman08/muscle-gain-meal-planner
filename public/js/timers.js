// Temporizadores reutilizables (cocina y descanso). Persisten en localStorage
// con la hora de fin, así sobreviven a recargas y a cambiar de pestaña.
import { icon } from './icons.js';
import { esc, mmss, toast } from './ui.js';

const KEY = 'masa.timers.v1';
let timers = load();
let audioCtx = null;
const listeners = new Set();

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
function save() { localStorage.setItem(KEY, JSON.stringify(timers)); listeners.forEach(fn => fn(timers)); }

export const onTimersChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const getTimers = () => timers;

export function remaining(t) {
  if (t.done) return 0;
  return t.pausedAt != null ? t.left : (t.endAt - Date.now()) / 1000;
}

// Desbloquea el audio en el primer gesto del usuario (iOS/Safari lo exige)
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

function beep() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  [0, 0.28, 0.56].forEach((d, i) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'square';
    o.frequency.value = i === 2 ? 1180 : 880;
    g.gain.setValueAtTime(0.0001, now + d);
    g.gain.exponentialRampToValueAtTime(0.25, now + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.22);
    o.connect(g).connect(audioCtx.destination);
    o.start(now + d); o.stop(now + d + 0.24);
  });
}

/** start({ key, label, seconds, kind }) — si existe uno con la misma key, se reinicia */
export function startTimer({ key, label, seconds, kind = 'cocina' }) {
  ensureAudio();
  const id = key || `t${Date.now()}`;
  timers = timers.filter(t => t.id !== id);
  timers.push({ id, label, kind, duration: seconds, endAt: Date.now() + seconds * 1000, pausedAt: null, left: null, done: false });
  save();
  return id;
}

export function togglePause(id) {
  ensureAudio();
  const t = timers.find(x => x.id === id);
  if (!t || t.done) return;
  if (t.pausedAt != null) { t.endAt = Date.now() + t.left * 1000; t.pausedAt = null; t.left = null; }
  else { t.left = (t.endAt - Date.now()) / 1000; t.pausedAt = Date.now(); }
  save();
}

export function addTime(id, s) {
  const t = timers.find(x => x.id === id);
  if (!t) return;
  if (t.done) { t.done = false; t.endAt = Date.now() + s * 1000; }
  else if (t.pausedAt != null) t.left += s;
  else t.endAt += s * 1000;
  save();
}

export function stopTimer(id) { timers = timers.filter(t => t.id !== id); save(); }

function finish(t) {
  t.done = true;
  save();
  beep();
  if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 500]);
  toast(`${t.kind === 'descanso' ? 'Descanso terminado' : 'Tiempo'}: ${t.label}`, 'ok');
}

// ---- Barra flotante con el temporizador más urgente ----
export function mountTimerDock(el) {
  const render = () => {
    const active = [...timers].sort((a, b) => remaining(a) - remaining(b));
    if (!active.length) { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('has-dock'); return; }
    el.hidden = false;
    document.body.classList.add('has-dock');
    const t = active.find(x => !x.done) || active[0];
    const others = active.length - 1;
    el.innerHTML = `
      <div class="dock ${t.done ? 'dock--done' : ''} dock--${t.kind}" data-id="${esc(t.id)}">
        <div class="dock__bar" style="--p:${progress(t)}"></div>
        <span class="dock__ico">${icon('timer')}</span>
        <div class="dock__txt">
          <span class="dock__label">${esc(t.label)}${others ? ` <em>+${others}</em>` : ''}</span>
          <span class="dock__time tnum" data-timer="${esc(t.id)}">${t.done ? 'Listo' : mmss(remaining(t))}</span>
        </div>
        <button class="icon-btn" data-act="add" aria-label="Añadir 30 segundos"><span class="tiny">+30</span></button>
        ${t.done ? '' : `<button class="icon-btn" data-act="pause" aria-label="${t.pausedAt != null ? 'Reanudar' : 'Pausar'}">${icon(t.pausedAt != null ? 'play' : 'pause')}</button>`}
        <button class="icon-btn" data-act="stop" aria-label="Quitar temporizador">${icon('close')}</button>
      </div>`;
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    if (b.dataset.act === 'add') addTime(id, 30);
    if (b.dataset.act === 'pause') togglePause(id);
    if (b.dataset.act === 'stop') stopTimer(id);
  });
  onTimersChange(render);
  render();
}

function progress(t) {
  if (t.done) return 1;
  return Math.min(1, Math.max(0, 1 - remaining(t) / t.duration)).toFixed(3);
}

// Bucle único: actualiza todos los [data-timer] visibles y dispara los finales
setInterval(() => {
  for (const t of timers) if (!t.done && t.pausedAt == null && t.endAt <= Date.now()) finish(t);
  document.querySelectorAll('[data-timer]').forEach(n => {
    const t = timers.find(x => x.id === n.dataset.timer);
    if (t) n.textContent = t.done ? 'Listo' : mmss(remaining(t));
  });
  document.querySelectorAll('.dock').forEach(d => {
    const t = timers.find(x => x.id === d.dataset.id);
    if (t) d.querySelector('.dock__bar').style.setProperty('--p', progress(t));
  });
}, 250);

document.addEventListener('pointerdown', ensureAudio, { once: true });
