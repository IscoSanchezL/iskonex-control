// Acceso a los datos: clientes e instalaciones. Nada se borra (se desactiva).
import { db, doc, getDoc, getDocs, setDoc, collection } from './firebase.js';
import { nowTs } from './modelo.js';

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
  for (const k of ['last_payment_date', 'last_payment_amount']) if (previo && previo[k] !== undefined) body[k] = previo[k];
  await setDoc(ref, body);
  return { id: ref.id, ...body };
}
export const guardarCliente = (data, previo) => guardar('clientes', previo?.id, data, previo);
export const guardarInstalacion = (data, previo) => guardar('instalaciones', previo?.id, data, previo);
