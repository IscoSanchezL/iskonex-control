// Ficha de licencia de Hotelex: «HXLIC1.» + base64 del JSON en UTF-8. El hotel la importa en «Licencia · Esta licencia · Importar ficha».
// La codificación es la misma de Hotelex: bytes UTF-8 del JSON → texto binario → btoa.
import { HOTELEX_PLANS, addDays, isIso } from './modelo.js';

export const FICHA_PREFIJO = 'HXLIC1.';

/** Arma el contenido de la ficha desde la instalación. Lanza Error si falta algo que Hotelex exige. */
export function contenidoFicha(inst) {
  const f = { plan: inst.plan, trial: false, max_rooms: inst.max_rooms, max_users: inst.max_users, modules: inst.modules, starts: inst.starts, valid_until: inst.valid_until,
    grace_days: inst.grace_days, lock_from: isIso(inst.valid_until) && Number.isInteger(inst.grace_days) ? addDays(inst.valid_until, inst.grace_days) : '',
    suspended: inst.suspended === true || inst.active === false, suspended_reason: inst.suspended === true ? String(inst.suspended_reason || '') : (inst.active === false ? 'Instalación inactiva en Control' : ''),
    billing_cycle: inst.billing_cycle, price: inst.price, currency: 'COP', notes: '' };
  validarFicha(f);
  return f;
}

/** Las mismas validaciones que hace Hotelex al importar. */
export function validarFicha(f) {
  const bad = (m) => { throw new Error(m); };
  if (!f || typeof f !== 'object') bad('La ficha no es válida.');
  if (!(f.plan in HOTELEX_PLANS)) bad('El plan debe ser start, pro, plus o enterprise.');
  if (!Number.isInteger(f.max_rooms) || f.max_rooms < 1 || f.max_rooms > 1000) bad('Las habitaciones deben ser un entero entre 1 y 1000. Guarde la ficha del hotel con el plan elegido.');
  if (!Number.isInteger(f.max_users) || f.max_users < 1 || f.max_users > 500) bad('Los usuarios deben ser un entero entre 1 y 500.');
  if (!f.modules || typeof f.modules !== 'object') bad('Faltan los módulos.');
  if (!isIso(f.starts)) bad('Escriba la fecha de inicio de la licencia (AAAA-MM-DD).');
  if (!isIso(f.valid_until)) bad('Escriba la fecha de vencimiento (AAAA-MM-DD).');
  if (!Number.isInteger(f.grace_days) || f.grace_days < 0 || f.grace_days > 60) bad('Los días de gracia deben estar entre 0 y 60.');
  if (!['monthly', 'annual'].includes(f.billing_cycle)) bad('El ciclo de cobro debe ser mensual o anual.');
  if (typeof f.price !== 'number' || !Number.isFinite(f.price)) bad('El precio no es válido.');
  return f;
}

export function codificarFicha(f) {
  const bytes = new TextEncoder().encode(JSON.stringify(f));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return FICHA_PREFIJO + btoa(bin);
}
export function decodificarFicha(texto) {
  const t = String(texto || '').trim();
  if (!t.startsWith(FICHA_PREFIJO)) throw new Error('No es una ficha HXLIC1.');
  const bin = atob(t.slice(FICHA_PREFIJO.length));
  const f = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  return validarFicha(f);
}
/** Texto listo para pegar en el hotel. */
export const fichaDe = (inst) => codificarFicha(contenidoFicha(inst));
