// Acceso a los datos: clientes e instalaciones. Nada se borra (se desactiva).
import { db, doc, getDoc, getDocs, setDoc, collection, writeBatch, query, where, orderBy, limit } from './firebase.js';
import { nowTs, rangoMes } from './modelo.js';

const newId = () => doc(collection(db, 'clientes')).id; // id automático de Firestore (sirve para cualquier colección)

export async function esAdmin(email) {
  try { return (await getDoc(doc(db, 'admins', String(email).toLowerCase()))).exists(); } catch { return false; }
}

export async function cargarTodo() {
  const [c, i] = await Promise.all([getDocs(collection(db, 'clientes')), getDocs(collection(db, 'instalaciones'))]);
  const clientes = c.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const instalaciones = i.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return { clientes, instalaciones };
}

/** Crea o actualiza. `data` ya viene limpio (modelo.js). Conserva created_at al editar. */
async function guardar(col, id, data, previo) {
  const ref = doc(db, col, id || newId());
  const body = { ...data, created_at: previo?.created_at || nowTs(), updated_at: nowTs() };
  // conserva los campos que solo escribe el sistema (último pago)
  for (const k of ['last_payment_date', 'last_payment_amount', 'paid_total']) if (previo && previo[k] !== undefined) body[k] = previo[k];
  await setDoc(ref, body);
  return { id: ref.id, ...body };
}
export const guardarCliente = (data, previo) => guardar('clientes', previo?.id, data, previo);
export const guardarInstalacion = (data, previo) => guardar('instalaciones', previo?.id, data, previo);

/* ---------- pagos ---------- */
const porFecha = (a, b) => (b.created_at || '').localeCompare(a.created_at || '');
/** Historial de una instalación (consulta por un solo campo: no necesita índice). */
export async function pagosDe(instId) {
  const s = await getDocs(query(collection(db, 'pagos'), where('instalacion_id', '==', instId)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort(porFecha);
}
/** Todos los pagos de un mes AAAA-MM (rango sobre un solo campo: no necesita índice). */
export async function pagosDelMes(mes) {
  const [a, b] = rangoMes(mes);
  const s = await getDocs(query(collection(db, 'pagos'), where('date', '>=', a), where('date', '<', b)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => y.date.localeCompare(x.date) || porFecha(x, y));
}
/** Los últimos pagos de todos los productos. */
export async function pagosRecientes(n = 100) {
  const s = await getDocs(query(collection(db, 'pagos'), orderBy('created_at', 'desc'), limit(n)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() }));
}
/**
 * Registra el pago Y renueva la instalación en un solo paso (todo o nada): si falla una parte, no queda ni el pago suelto
 * ni un vencimiento extendido sin pago. El pago es inmutable; la instalación pasa a «activo» y su vencimiento al fin del periodo cubierto.
 */
export async function registrarPago(inst, pago, by) {
  const ts = nowTs();
  const pref = doc(collection(db, 'pagos'));
  const body = { ...pago, by, created_at: ts };
  const cambios = { valid_until: pago.period_to, last_payment_date: pago.date, last_payment_amount: pago.amount, stage: 'activo', updated_at: ts };
  const b = writeBatch(db);
  b.set(pref, body);
  b.update(doc(db, 'instalaciones', inst.id), cambios);
  await b.commit();
  return { pago: { id: pref.id, ...body }, inst: { ...inst, ...cambios } };
}

/**
 * Pago de un sitio web (anticipo, abono o saldo): crea el pago y suma lo abonado en la ficha, todo o nada.
 * El anticipo/abono pasa un sitio en cotización a «en desarrollo»; el saldo lo deja entregado. No toca ningún vencimiento.
 */
export async function registrarPagoWeb(inst, pago, by) {
  const ts = nowTs();
  const pref = doc(collection(db, 'pagos'));
  const body = { ...pago, by, created_at: ts };
  const stage = pago.kind === 'saldo' ? 'activo' : ((inst.stage || 'activo') === 'prospecto' ? 'demo' : (inst.stage || 'activo'));
  const cambios = { paid_total: (Number(inst.paid_total) || 0) + pago.amount, last_payment_date: pago.date, last_payment_amount: pago.amount, stage, updated_at: ts };
  const b = writeBatch(db);
  b.set(pref, body);
  b.update(doc(db, 'instalaciones', inst.id), cambios);
  await b.commit();
  return { pago: { id: pref.id, ...body }, inst: { ...inst, ...cambios } };
}
