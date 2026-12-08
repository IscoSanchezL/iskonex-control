// Acceso a los datos: clientes e instalaciones. Nada se borra (se desactiva).
import { db, doc, getDoc, getDocs, setDoc, collection, writeBatch, runTransaction, query, where, orderBy, limit } from './firebase.js';
import { nowTs, rangoMes } from './modelo.js';

const newId = () => doc(collection(db, 'clientes')).id; // id automático de Firestore (sirve para cualquier colección)

export async function esAdmin(email) {
  try { return (await getDoc(doc(db, 'admins', String(email).toLowerCase()))).exists(); } catch { return false; }
}

/** Datos de quien emite los contratos (config/emisor). Si no se puede leer (reglas aún sin publicar) la app sigue funcionando. */
export async function leerEmisor() {
  try { const s = await getDoc(doc(db, 'config', 'emisor')); return s.exists() ? s.data() : null; } catch { return null; }
}
export async function guardarEmisor(data, previo) {
  const body = { ...data, created_at: previo?.created_at || nowTs(), updated_at: nowTs() };
  await setDoc(doc(db, 'config', 'emisor'), body);
  return body;
}

export async function cargarTodo() {
  const [c, i] = await Promise.all([getDocs(collection(db, 'clientes')), getDocs(collection(db, 'instalaciones'))]);
  const clientes = c.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const instalaciones = i.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return { clientes, instalaciones, emisor: await leerEmisor() };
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

/* ---------- contratos ---------- */
/** Contratos de un cliente, del más reciente al más antiguo (consulta por un solo campo: no necesita índice). */
export async function contratosDe(clienteId) {
  const s = await getDocs(query(collection(db, 'contratos'), where('cliente_id', '==', clienteId)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.seq - a.seq);
}
/**
 * Genera el contrato en UNA transacción: toma el consecutivo del año (contadores/contrato-AAAA), lo sube y guarda el contrato
 * como documento inmutable (instantánea del texto y de los datos). `armar(numero)` devuelve el texto con ese número ya puesto.
 * Si algo falla no se gasta el número. Nunca se borra ni se edita un contrato.
 */
export async function generarContrato({ year, cliente_id, instalacion_id, hotel_name, date, armar, by }) {
  const cref = doc(db, 'contadores', `contrato-${year}`), kref = doc(collection(db, 'contratos'));
  return runTransaction(db, async (tx) => {
    const cur = await tx.get(cref), seq = (cur.exists() ? cur.data().n : 0) + 1, ts = nowTs();
    const number = `CTR-${year}-${String(seq).padStart(3, '0')}`;
    const { text, data } = armar(number);
    tx.set(cref, { n: seq, year, updated_at: ts });
    const body = { number, seq, year, cliente_id, instalacion_id, product: 'hotelex', hotel_name, date, text, data, by, created_at: ts };
    tx.set(kref, body);
    return { id: kref.id, ...body };
  });
}

/* ---------- comprobantes de pago ---------- */
/** El comprobante de un pago (su id es el del pago: solo puede haber uno). null si aún no se ha generado. */
export async function leerComprobante(pagoId) {
  const s = await getDoc(doc(db, 'comprobantes', pagoId));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}
/**
 * Genera el comprobante CP-AAAA-NNN de un pago ya registrado, en UNA transacción: toma el consecutivo del año (contadores/comprobante-AAAA),
 * lo sube y guarda el comprobante inmutable con id = id del pago. Si el pago ya tiene comprobante devuelve ese (no gasta número).
 * `armar(numero)` devuelve la instantánea (src/comprobante.js).
 */
export async function generarComprobante({ year, pago, armar, by, prefijo }) {
  const cref = doc(db, 'contadores', `comprobante-${year}`), kref = doc(db, 'comprobantes', pago.id);
  return runTransaction(db, async (tx) => {
    const [cur, ya] = await Promise.all([tx.get(cref), tx.get(kref)]);
    if (ya.exists()) return { id: ya.id, ...ya.data() };
    const seq = (cur.exists() ? cur.data().n : 0) + 1, ts = nowTs(), number = `${prefijo}-${year}-${String(seq).padStart(3, '0')}`;
    tx.set(cref, { n: seq, year, updated_at: ts });
    const body = { number, seq, year, pago_id: pago.id, cliente_id: pago.cliente_id, instalacion_id: pago.instalacion_id, product: pago.product, date: pago.date, data: armar(number), by, created_at: ts };
    tx.set(kref, body);
    return { id: kref.id, ...body };
  });
}
