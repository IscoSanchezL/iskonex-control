import test from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, collection, writeBatch } from 'firebase/firestore';

/** Las reglas de ISKONEX Control: solo una cuenta de Google verificada y listada en admins/ entra; nada se borra; los pagos no se editan. */
let env;
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8086').split(':');
const DUENO = 'dueno@control.test', OTRO = 'otro@control.test';
const ctx = (email, { verified = true, provider = 'google.com' } = {}) => env.authenticatedContext(`uid-${email}`, { email, email_verified: verified, firebase: { sign_in_provider: provider, identities: {} } }).firestore();
const dueno = () => ctx(DUENO);
const ok = (name, fn) => test(`✅ ${name}`, async () => { await assertSucceeds(fn()); });
const no = (name, fn) => test(`⛔ ${name}`, async () => { await assertFails(fn()); });
const TS = '2026-12-08 10:00:00';
const cliente = (o = {}) => ({ name: 'Hoteles del Mar SAS', owner_name: 'Ana Dueña', owner_email: 'ana@example.com', owner_phone: '+57 300 111 2222', active: true, created_at: TS, ...o });
const inst = (o = {}) => ({ cliente_id: 'c1', product: 'hotelex', name: 'Hotel Mar', plan: 'pro', billing_cycle: 'monthly', price: 239000, valid_until: '2027-01-20', grace_days: 7, suspended: false, active: true, created_at: TS, ...o });
const pago = (o = {}) => ({ instalacion_id: 'i1', cliente_id: 'c1', product: 'hotelex', date: '2026-12-08', amount: 239000, months: 1, method: 'transfer', reference: 'TRF-1', period_from: '2027-01-20', period_to: '2027-02-20', created_at: TS, ...o });

test.before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-control', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host, port: Number(port) } });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'admins', DUENO), { name: 'Dueño' });
    await setDoc(doc(db, 'clientes', 'c1'), cliente());
    await setDoc(doc(db, 'instalaciones', 'i1'), inst());
    await setDoc(doc(db, 'pagos', 'p1'), pago());
  });
});
test.after(async () => { await env.cleanup(); });

/* ---------- quién entra ---------- */
no('visitante sin sesión NO lee clientes', () => getDocs(collection(env.unauthenticatedContext().firestore(), 'clientes')));
no('cuenta de Google que NO está en admins/ no lee clientes', () => getDocs(collection(ctx(OTRO), 'clientes')));
no('cuenta listada pero con correo SIN verificar no entra', () => getDocs(collection(ctx(DUENO, { verified: false }), 'clientes')));
no('cuenta listada pero con contraseña (no Google) no entra', () => getDocs(collection(ctx(DUENO, { provider: 'password' }), 'clientes')));
ok('el dueño (Google verificado y en admins/) lee clientes', () => getDocs(collection(dueno(), 'clientes')));
ok('cada cuenta puede preguntar si es administrador', () => getDoc(doc(ctx(OTRO), 'admins', OTRO)));
no('nadie lee el documento de administrador de otra cuenta', () => getDoc(doc(ctx(OTRO), 'admins', DUENO)));
no('nadie lista los administradores', () => getDocs(collection(dueno(), 'admins')));
no('nadie se hace administrador desde la aplicación', () => setDoc(doc(ctx(OTRO), 'admins', OTRO), { name: 'Yo' }));
no('ni siquiera el dueño crea administradores desde la aplicación', () => setDoc(doc(dueno(), 'admins', OTRO), { name: 'X' }));

/* ---------- clientes ---------- */
ok('crear cliente', () => setDoc(doc(dueno(), 'clientes', 'c2'), cliente({ name: 'Tienda Sol' })));
ok('editar cliente conservando su fecha de creación', () => setDoc(doc(dueno(), 'clientes', 'c2'), cliente({ name: 'Tienda Sol 2' })));
no('cliente sin nombre', () => setDoc(doc(dueno(), 'clientes', 'c3'), cliente({ name: '' })));
no('cliente con campo inventado', () => setDoc(doc(dueno(), 'clientes', 'c3'), { ...cliente(), clave: 'x' }));
no('cliente con notas enormes', () => setDoc(doc(dueno(), 'clientes', 'c3'), cliente({ notes: 'x'.repeat(1001) })));
no('cambiar la fecha de creación de un cliente', () => setDoc(doc(dueno(), 'clientes', 'c2'), cliente({ created_at: '2020-01-01 00:00:00' })));
no('NADIE borra clientes (se desactivan)', () => deleteDoc(doc(dueno(), 'clientes', 'c1')));
ok('desactivar un cliente', () => setDoc(doc(dueno(), 'clientes', 'c2'), cliente({ name: 'Tienda Sol 2', active: false })));
no('un no administrador no crea clientes', () => setDoc(doc(ctx(OTRO), 'clientes', 'c9'), cliente()));

/* ---------- instalaciones por producto ---------- */
ok('crear un hotel (Hotelex)', () => setDoc(doc(dueno(), 'instalaciones', 'i2'), inst({ name: 'Hotel Sol' })));
ok('crear una empresa (Scrum)', () => setDoc(doc(dueno(), 'instalaciones', 'i3'), inst({ product: 'scrum', name: 'Acme', plan: 'por-definir' })));
ok('crear un negocio (Vértice)', () => setDoc(doc(dueno(), 'instalaciones', 'i4'), inst({ product: 'vertice', name: 'Farmacia Central', plan: 'por-definir', valid_until: '' })));
no('producto inexistente', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), inst({ product: 'otro' })));
no('instalación de un cliente que no existe', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), inst({ cliente_id: 'fantasma' })));
no('precio negativo', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), inst({ price: -1 })));
no('ciclo de cobro inválido', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), inst({ billing_cycle: 'semanal' })));
no('fecha de vencimiento con basura', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), inst({ valid_until: 'mañana' })));
no('gracia fuera de rango', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), inst({ grace_days: 400 })));
no('suspender sin motivo', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), inst({ suspended: true })));
ok('suspender con motivo', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), inst({ suspended: true, suspended_reason: 'Falta de pago de diciembre' })));
no('campo inventado en la instalación', () => setDoc(doc(dueno(), 'instalaciones', 'i5'), { ...inst(), hack: 1 }));
no('cambiar el producto de una instalación existente', () => setDoc(doc(dueno(), 'instalaciones', 'i1'), inst({ product: 'scrum' })));
no('pasar una instalación a otro cliente', () => setDoc(doc(dueno(), 'instalaciones', 'i1'), inst({ cliente_id: 'c2' })));
ok('renovar el vencimiento de una instalación', () => setDoc(doc(dueno(), 'instalaciones', 'i1'), inst({ valid_until: '2027-02-20', last_payment_date: '2026-12-08', last_payment_amount: 239000 })));
no('NADIE borra instalaciones', () => deleteDoc(doc(dueno(), 'instalaciones', 'i1')));
no('un no administrador no lee instalaciones', () => getDocs(collection(ctx(OTRO), 'instalaciones')));

/* ---------- etapa comercial ---------- */
ok('crear un prospecto (etapa prospecto)', () => setDoc(doc(dueno(), 'instalaciones', 'i6'), inst({ stage: 'prospecto', valid_until: '', price: 0 })));
ok('pasar a demostración', () => setDoc(doc(dueno(), 'instalaciones', 'i6'), inst({ stage: 'demo', valid_until: '', price: 0 })));
no('etapa inventada', () => setDoc(doc(dueno(), 'instalaciones', 'i6'), inst({ stage: 'vip', valid_until: '', price: 0 })));
ok('una instalación anterior, sin etapa, sigue siendo válida', () => setDoc(doc(dueno(), 'instalaciones', 'i7'), inst()));

/* ---------- pago + renovación atómicos ---------- */
ok('registrar un pago y renovar la instalación en un solo paso', async () => {
  const db = dueno(); const b = writeBatch(db);
  b.set(doc(db, 'pagos', 'p10'), pago({ instalacion_id: 'i1', restart: false, by: 'dueno@control.test', note: 'Pago de enero' }));
  b.update(doc(db, 'instalaciones', 'i1'), { valid_until: '2027-03-20', last_payment_date: '2026-12-08', last_payment_amount: 239000, stage: 'activo', updated_at: '2026-12-08 10:00:00' });
  await b.commit();
});
no('un pago con un campo inventado', () => setDoc(doc(dueno(), 'pagos', 'p11'), pago({ cupon: 'x' })));
no('una renovación con etapa inventada', () => updateDoc(doc(dueno(), 'instalaciones', 'i1'), { stage: 'regalo' }));

/* ---------- pagos ---------- */
ok('registrar un pago', () => setDoc(doc(dueno(), 'pagos', 'p2'), pago()));
no('pago de una instalación inexistente', () => setDoc(doc(dueno(), 'pagos', 'p3'), pago({ instalacion_id: 'fantasma' })));
no('pago de cero', () => setDoc(doc(dueno(), 'pagos', 'p3'), pago({ amount: 0 })));
no('pago por 0 meses', () => setDoc(doc(dueno(), 'pagos', 'p3'), pago({ months: 0 })));
no('medio de pago inventado', () => setDoc(doc(dueno(), 'pagos', 'p3'), pago({ method: 'cripto' })));
no('los pagos NO se editan', () => updateDoc(doc(dueno(), 'pagos', 'p1'), { amount: 1 }));
no('los pagos NO se borran', () => deleteDoc(doc(dueno(), 'pagos', 'p1')));
no('un no administrador no registra pagos', () => setDoc(doc(ctx(OTRO), 'pagos', 'p9'), pago()));
/* ---------- sitios web: anticipo, abonos y saldo ---------- */
const web = (o = {}) => inst({ product: 'web', plan: 'proyecto', price: 3000000, valid_until: '', stage: 'prospecto', ...o });
const pagoWeb = (o = {}) => ({ instalacion_id: 'w1', cliente_id: 'c1', product: 'web', kind: 'anticipo', date: '2026-12-08', amount: 1500000, method: 'transfer', reference: 'TRF-9', created_at: TS, ...o });
ok('crear un sitio web (sin vencimiento)', () => setDoc(doc(dueno(), 'instalaciones', 'w1'), web()));
no('un producto inventado', () => setDoc(doc(dueno(), 'instalaciones', 'w9'), web({ product: 'blog' })));
no('lo abonado no puede ser negativo', () => setDoc(doc(dueno(), 'instalaciones', 'w9'), web({ paid_total: -1 })));
ok('anticipo de un sitio web: pago sin meses ni periodo', () => setDoc(doc(dueno(), 'pagos', 'pw1'), pagoWeb()));
ok('el anticipo y la ficha se guardan juntos', async () => {
  const db = dueno(); const b = writeBatch(db);
  b.set(doc(db, 'pagos', 'pw2'), pagoWeb({ by: 'dueno@control.test' }));
  b.update(doc(db, 'instalaciones', 'w1'), { paid_total: 1500000, last_payment_date: '2026-12-08', last_payment_amount: 1500000, stage: 'demo', updated_at: '2026-12-08 10:00:00' });
  await b.commit();
});
no('un pago web con concepto inventado', () => setDoc(doc(dueno(), 'pagos', 'pw3'), pagoWeb({ kind: 'regalo' })));
no('un pago web con meses o periodo', () => setDoc(doc(dueno(), 'pagos', 'pw3'), pagoWeb({ months: 1, period_from: '2027-01-01', period_to: '2027-02-01' })));
no('un pago web sin concepto', () => { const d = pagoWeb(); delete d.kind; return setDoc(doc(dueno(), 'pagos', 'pw3'), d); });
no('un pago de licencia con concepto de sitio web', () => setDoc(doc(dueno(), 'pagos', 'pw3'), pago({ kind: 'anticipo' })));
no('un pago de licencia sin meses', () => { const d = pago(); delete d.months; return setDoc(doc(dueno(), 'pagos', 'pw3'), d); });
no('un pago de un sitio como si fuera hotelex sin periodo', () => setDoc(doc(dueno(), 'pagos', 'pw3'), pagoWeb({ product: 'hotelex' })));

no('colección desconocida denegada', () => setDoc(doc(dueno(), 'secretos', 'x'), { a: 1 }));

/* ---------- configuración web de Firebase del hotel ---------- */
const FBC = (o = {}) => ({ apiKey: 'AIzaSyA-0123456789abcdefghijklmnopqrstu', authDomain: 'hotel-x.firebaseapp.com', projectId: 'hotel-x', appId: '1:123456789:web:abc123def456', ...o });
ok('hotel con configuración de Firebase válida', () => setDoc(doc(dueno(), 'instalaciones', 'fb1'), inst({ firebase_config: FBC() })));
ok('hotel: editar y agregarle la configuración', () => updateDoc(doc(dueno(), 'instalaciones', 'i1'), { firebase_config: FBC({ storageBucket: 'hotel-x.appspot.com' }) }));
no('la configuración solo vale en Hotelex', () => setDoc(doc(dueno(), 'instalaciones', 'fb2'), inst({ product: 'scrum', plan: 'por-definir', firebase_config: FBC() })));
no('configuración con clave extra (clave privada)', () => setDoc(doc(dueno(), 'instalaciones', 'fb3'), inst({ firebase_config: FBC({ private_key: 'x' }) })));
no('configuración sin apiKey', () => setDoc(doc(dueno(), 'instalaciones', 'fb4'), inst({ firebase_config: (({ apiKey, ...r }) => r)(FBC()) })));
no('configuración con apiKey inválida', () => setDoc(doc(dueno(), 'instalaciones', 'fb5'), inst({ firebase_config: FBC({ apiKey: 'AIza••••' }) })));
no('configuración que no es un mapa', () => setDoc(doc(dueno(), 'instalaciones', 'fb6'), inst({ firebase_config: 'texto' })));
no('otra cuenta NO guarda la configuración', () => setDoc(doc(ctx(OTRO), 'instalaciones', 'fb7'), inst({ firebase_config: FBC() })));
