// Piezas de interfaz comunes.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function toast(msg, bad = false) {
  const el = document.createElement('div');
  el.className = `toast${bad ? ' err' : ''}`; el.textContent = msg;
  $('#toasts').append(el); setTimeout(() => el.remove(), bad ? 6000 : 3000);
}

/** Ventana modal. `body` es HTML; devuelve { el, close }. Se cierra con Escape o clic fuera. */
export function modal({ title, body, footer = '', wide = false, color = '' }) {
  const ov = document.createElement('div'); ov.className = 'overlay';
  ov.innerHTML = `<div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}" style="${color ? `--pc:${color}` : ''}">
    <header><h2>${esc(title)}</h2><button class="btn sm icon-btn" data-x aria-label="Cerrar">✕</button></header>
    <div class="body">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}</div>`;
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  $('[data-x]', ov).addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.append(ov);
  const first = $('input:not([type=hidden]),select,textarea', ov); first?.focus();
  return { el: ov, close };
}

export const field = (label, name, value = '', { type = 'text', full = false, attrs = '', list = '' } = {}) =>
  `<label class="f${full ? ' full' : ''}">${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${list ? `list="${list}"` : ''} ${attrs}></label>`;
export const area = (label, name, value = '', full = true) => `<label class="f${full ? ' full' : ''}">${esc(label)}<textarea name="${name}" rows="3">${esc(value)}</textarea></label>`;
export const select = (label, name, options, value = '', full = false) =>
  `<label class="f${full ? ' full' : ''}">${esc(label)}<select name="${name}">${options.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
export const check = (label, name, on) => `<label class="chk full"><input type="checkbox" name="${name}"${on ? ' checked' : ''}> ${esc(label)}</label>`;

/** Lee un formulario como objeto; las casillas dan true/false. */
export function formData(root) {
  const o = {};
  $$('input,select,textarea', root).forEach((el) => { if (el.name) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
  return o;
}

export const badge = (e) => `<span class="badge${e.level ? ` b-${e.level}` : ''}">${esc(e.label)}${e.days !== null && e.days !== undefined && e.status !== 'inactive' && e.status !== 'suspended' ? ` · ${e.days >= 0 ? `${e.days} d` : `hace ${-e.days} d`}` : ''}</span>`;
export const chip = (p) => `<span class="chip" style="--pc:${p.color}">${p.icon} ${esc(p.name)}</span>`;
