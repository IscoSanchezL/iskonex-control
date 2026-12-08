import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS, PRODUCT_KEYS, STAGES, cleanCliente, cleanInstalacion, cleanPago, addMonths, paymentBase, suggestPayment, estado, mrr, resumen, needsCollection, addDays, daysBetween, isIso, cleanPagoWeb, mensajeCobro, cleanFirebaseConfig, licenciaDe, sincronia, isMonth, rangoMes, resumenMes, aCsv, filasPagos, filasCartera, saldoWeb, stageLabel, WEB_KINDS } from '../src/modelo.js';

const inst = (o = {}) => ({ cliente_id: 'c1', product: 'hotelex', name: 'Hotel Mar', plan: 'pro', billing_cycle: 'monthly', price: 239000, valid_until: '2027-01-20', grace_days: 7, suspended: false, active: true, ...o });

test('productos: Hotelex, Scrum y Vértice, cada uno con su color y nombre de unidad', () => {
  assert.deepEqual(PRODUCT_KEYS, ['hotelex', 'scrum', 'vertice', 'web']);
  assert.deepEqual(PRODUCT_KEYS.map((k) => PRODUCTS[k].unit), ['Hotel', 'Empresa', 'Negocio', 'Sitio']);
  assert.equal(new Set(PRODUCT_KEYS.map((k) => PRODUCTS[k].color)).size, 4, 'colores distintos para distinguirlos');
});

test('fechas', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-12-01', '2026-12-08'), 7);
  assert.ok(isIso('2028-02-29')); assert.ok(!isIso('2027-02-29')); assert.ok(!isIso('mañana'));
});

test('cliente: nombre obligatorio; correos y teléfonos validados; se normalizan', () => {
  const c = cleanCliente({ name: '  Hoteles del Mar SAS ', owner_email: ' DUEÑO@Ejemplo.COM ', owner_phone: '+57 300 111 2222', tax_id: '900.123.456-7' });
  assert.equal(c.name, 'Hoteles del Mar SAS'); assert.equal(c.owner_email, 'dueño@ejemplo.com'); assert.equal(c.active, true);
  assert.throws(() => cleanCliente({ name: '' }), /nombre del cliente/);
  assert.throws(() => cleanCliente({ name: 'X', owner_email: 'no-es-correo' }), /correo/);
  assert.throws(() => cleanCliente({ name: 'X', owner_phone: 'abc' }), /teléfono/);
  assert.throws(() => cleanCliente({ name: 'X'.repeat(200) }), /máximo/);
  assert.equal(cleanCliente({ name: 'X', active: false }).active, false);
});

test('instalación: producto y cliente obligatorios; dirección web limpia; precio y fechas válidos', () => {
  const ok = cleanInstalacion({ cliente_id: 'c1', product: 'hotelex', name: 'Hotel Mar', domain: 'https://Mar.Iskonex.com/admin', plan: 'pro', price: '239000', valid_until: '2027-01-20' });
  assert.equal(ok.domain, 'mar.iskonex.com'); assert.equal(ok.price, 239000); assert.equal(ok.grace_days, 7); assert.equal(ok.billing_cycle, 'monthly');
  assert.throws(() => cleanInstalacion({ cliente_id: 'c1', product: 'otro', name: 'X' }), /producto/);
  assert.throws(() => cleanInstalacion({ product: 'scrum', name: 'X' }), /cliente/);
  assert.throws(() => cleanInstalacion({ cliente_id: 'c1', product: 'scrum', name: '' }), /nombre de la empresa/);
  assert.throws(() => cleanInstalacion({ cliente_id: 'c1', product: 'vertice', name: 'X', domain: 'no es dominio' }), /dirección web/);
  assert.throws(() => cleanInstalacion({ cliente_id: 'c1', product: 'vertice', name: 'X', price: -5 }), /precio/);
  assert.throws(() => cleanInstalacion({ cliente_id: 'c1', product: 'vertice', name: 'X', valid_until: '2027-13-01' }), /vencimiento/);
  assert.throws(() => cleanInstalacion({ cliente_id: 'c1', product: 'vertice', name: 'X', grace_days: 99 }), /gracia/);
  assert.throws(() => cleanInstalacion({ cliente_id: 'c1', product: 'vertice', name: 'X', suspended: true }), /motivo/);
  assert.equal(cleanInstalacion({ cliente_id: 'c1', product: 'scrum', name: 'Acme' }).plan, 'por-definir');
});

test('estado de cobro: vigente, vence pronto, gracia, bloqueada, suspendida, inactiva y sin fecha', () => {
  const v = inst({ valid_until: '2027-01-01' });
  assert.equal(estado(v, '2026-12-10').status, 'active');
  assert.equal(estado(v, '2026-12-26').status, 'due_soon');
  assert.equal(estado(v, '2027-01-02').status, 'grace');
  assert.equal(estado(v, '2027-01-07').status, 'grace');
  assert.equal(estado(v, '2027-01-08').status, 'locked');
  assert.equal(estado(inst({ suspended: true, suspended_reason: 'Falta de pago' }), '2026-12-01').status, 'suspended');
  assert.equal(estado(inst({ active: false }), '2026-12-01').status, 'inactive');
  assert.equal(estado(inst({ valid_until: '' }), '2026-12-01').status, 'none');
  assert.ok(needsCollection(estado(v, '2027-01-02')) && !needsCollection(estado(v, '2026-12-10')));
});

test('ingreso mensual recurrente: anual ÷ 12; solo lo vigente suma', () => {
  assert.equal(mrr(inst({ price: 239000 }), estado(inst({ valid_until: '2099-01-01' }))), 239000);
  assert.equal(mrr(inst({ billing_cycle: 'annual', price: 2390000, valid_until: '2099-01-01' })), 2390000 / 12);
  assert.equal(mrr(inst({ valid_until: '2020-01-01' })), 0, 'bloqueada no suma');
  assert.equal(mrr(inst({ active: false, valid_until: '2099-01-01' })), 0);
});

test('resumen por producto: cada producto se cuenta aparte y hay total', () => {
  const rows = [
    inst({ valid_until: '2099-01-01', price: 100 }),
    inst({ product: 'scrum', valid_until: '2099-01-01', price: 50 }),
    inst({ product: 'vertice', valid_until: '2020-01-01', price: 30 }),
    inst({ product: 'vertice', valid_until: '2099-01-01', price: 30, active: false }),
  ];
  const r = resumen(rows, '2026-12-08');
  assert.equal(r.hotelex.mrr, 100); assert.equal(r.scrum.mrr, 50); assert.equal(r.vertice.mrr, 0);
  assert.equal(r.vertice.total, 2); assert.equal(r.vertice.active, 1); assert.equal(r.vertice.locked, 1);
  assert.equal(r.all.mrr, 150); assert.equal(r.all.total, 4);
});

test('etapas: prospecto y demostración no generan ingreso ni cobranza; sin etapa cuenta como activo', () => {
  assert.deepEqual(Object.keys(STAGES), ['prospecto', 'demo', 'activo', 'perdido']);
  const venc = { valid_until: '2020-01-01', price: 100 };
  for (const st of ['prospecto', 'demo', 'perdido']) {
    const e = estado(inst({ ...venc, stage: st }), '2026-12-08');
    assert.equal(e.billable, false); assert.ok(!needsCollection(e), st); assert.equal(mrr(inst({ ...venc, stage: st })), 0);
  }
  assert.equal(estado(inst({ ...venc }), '2026-12-08').status, 'locked', 'sin etapa = activo');
  assert.equal(estado(inst({ stage: 'demo' })).label, 'Demostración');
  assert.equal(cleanInstalacion({ cliente_id: 'c1', product: 'hotelex', name: 'H' }).stage, 'activo');
  assert.equal(cleanInstalacion({ cliente_id: 'c1', product: 'hotelex', name: 'H', stage: 'prospecto' }).stage, 'prospecto');
  assert.throws(() => cleanInstalacion({ cliente_id: 'c1', product: 'hotelex', name: 'H', stage: 'vip' }), /etapa/);
});

test('resumen separa los prospectos de los clientes que pagan', () => {
  const r = resumen([inst({ stage: 'demo', price: 0, valid_until: '' }), inst({ stage: 'prospecto', price: 0, valid_until: '' }), inst({ valid_until: '2099-01-01', price: 100 })], '2026-12-08');
  assert.equal(r.hotelex.total, 3); assert.equal(r.hotelex.active, 1); assert.equal(r.hotelex.prospects, 2); assert.equal(r.hotelex.mrr, 100); assert.equal(r.all.prospects, 2);
});

test('meses: no se salen del mes', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28'); assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-12-15', 1), '2027-01-15'); assert.equal(addMonths('2026-12-15', 12), '2027-12-15');
});

test('pagos: se paga desde el vencimiento original (la gracia no se regala); la reactivación cuenta desde hoy', () => {
  const hoy = '2027-01-25';
  const tarde = inst({ id: 'i1', valid_until: '2027-01-20' });               // venció hace 5 días, en gracia
  assert.equal(paymentBase(tarde, hoy), '2027-01-20');
  assert.equal(cleanPago({ date: hoy, months: 1, amount: 239000, method: 'cash' }, tarde, hoy).period_to, '2027-02-20', 'el periodo no se corre');
  const re = cleanPago({ date: hoy, months: 1, amount: 239000, method: 'cash', restart: true }, tarde, hoy);
  assert.equal(re.period_from, '2027-01-25'); assert.equal(re.period_to, '2027-02-25');
  const aTiempo = inst({ id: 'i1', valid_until: '2027-02-10' });
  assert.equal(cleanPago({ date: hoy, months: 1, amount: 1, method: 'cash', restart: true }, aTiempo, hoy).period_from, '2027-02-10', 'adelantado: reactivar no pierde días');
  const nueva = inst({ id: 'i1', valid_until: '' });
  assert.equal(cleanPago({ date: hoy, months: 3, amount: 1, method: 'cash' }, nueva, hoy).period_to, '2027-04-25', 'primer pago: cuenta desde hoy');
});

test('pagos: validaciones y valores sugeridos', () => {
  const i = inst({ id: 'i1' });
  assert.throws(() => cleanPago({ date: 'x', months: 1, amount: 1, method: 'cash' }, i), /fecha/);
  assert.throws(() => cleanPago({ date: '2026-12-08', months: 0, amount: 1, method: 'cash' }, i), /meses/);
  assert.throws(() => cleanPago({ date: '2026-12-08', months: 25, amount: 1, method: 'cash' }, i), /meses/);
  assert.throws(() => cleanPago({ date: '2026-12-08', months: 1, amount: 0, method: 'cash' }, i), /mayor que cero/);
  assert.throws(() => cleanPago({ date: '2026-12-08', months: 1, amount: 1, method: 'cripto' }, i), /medio/);
  assert.throws(() => cleanPago({ date: '2026-12-08', months: 1, amount: 1, method: 'transfer' }, i), /referencia/);
  const p = cleanPago({ date: '2026-12-08', months: 1, amount: '239000', method: 'transfer', reference: 'TRF-1', note: ' ok ' }, i);
  assert.equal(p.amount, 239000); assert.equal(p.reference, 'TRF-1'); assert.equal(p.note, 'ok'); assert.equal(p.product, 'hotelex'); assert.equal(p.cliente_id, 'c1');
  assert.deepEqual(suggestPayment(inst({ price: 100 })), { months: 1, amount: 100 });
  assert.deepEqual(suggestPayment(inst({ billing_cycle: 'annual', price: 1200 })), { months: 12, amount: 1200 });
});

test('sitio web: el valor del proyecto y los abonos dan el saldo; solo lo entregado con saldo se cobra', () => {
  const web = (o = {}) => inst({ product: 'web', plan: 'proyecto', price: 3000000, valid_until: '', ...o });
  assert.equal(saldoWeb(web({ paid_total: 1000000 })), 2000000); assert.equal(saldoWeb(web()), 3000000); assert.equal(saldoWeb(web({ paid_total: 9e9 })), 0);
  assert.equal(stageLabel('web', 'prospecto'), 'Cotización'); assert.equal(stageLabel('web', 'demo'), 'En desarrollo'); assert.equal(stageLabel('web', 'activo'), 'Entregado');
  assert.equal(stageLabel('hotelex', 'demo'), 'Demostración');
  const cot = estado(web({ stage: 'prospecto' })), dev = estado(web({ stage: 'demo', paid_total: 1500000 })), ent = estado(web({ stage: 'activo', paid_total: 1500000 })), pag = estado(web({ stage: 'activo', paid_total: 3000000 }));
  assert.deepEqual([cot.status, dev.status, ent.status, pag.status], ['prospecto', 'desarrollo', 'saldo', 'pagado']);
  assert.ok(needsCollection(ent) && !needsCollection(dev) && !needsCollection(pag) && !needsCollection(cot), 'solo el entregado con saldo se cobra');
  assert.equal(ent.saldo, 1500000); assert.equal(mrr(web({ stage: 'activo' })), 0, 'un sitio no es ingreso mensual recurrente');
  const r = resumen([web({ stage: 'activo', paid_total: 1000000 }), web({ stage: 'demo', paid_total: 500000 }), web({ stage: 'prospecto' }), web({ stage: 'perdido' })], '2026-12-08');
  assert.equal(r.web.receivable, 2000000, 'solo cuenta el saldo del sitio ya entregado'); assert.equal(r.web.prospects, 1); assert.equal(r.web.active, 2); assert.equal(r.all.receivable, 2000000); assert.equal(r.all.mrr, 0);
});

test('pago de un sitio web: anticipo manual, abonos y saldo exacto; sin pasarse del saldo', () => {
  const w = inst({ id: 'w1', product: 'web', price: 3000000, paid_total: 1000000 });
  assert.deepEqual(Object.keys(WEB_KINDS), ['anticipo', 'saldo', 'abono']);
  const a = cleanPagoWeb({ kind: 'anticipo', date: '2026-12-08', amount: '1500000', method: 'transfer', reference: 'TRF-5' }, { ...w, paid_total: 0 });
  assert.equal(a.amount, 1500000); assert.equal(a.product, 'web'); assert.equal(a.kind, 'anticipo'); assert.ok(!('months' in a) && !('period_to' in a), 'no extiende vencimientos');
  assert.throws(() => cleanPagoWeb({ kind: 'abono', date: '2026-12-08', amount: 2000001, method: 'cash' }, w), /supera el saldo/);
  assert.throws(() => cleanPagoWeb({ kind: 'saldo', date: '2026-12-08', amount: 500000, method: 'cash' }, w), /exactamente/);
  assert.equal(cleanPagoWeb({ kind: 'saldo', date: '2026-12-08', amount: 2000000, method: 'cash' }, w).kind, 'saldo');
  assert.throws(() => cleanPagoWeb({ kind: 'anticipo', date: '2026-12-08', amount: 1, method: 'transfer' }, w), /referencia/);
  assert.throws(() => cleanPagoWeb({ kind: 'anticipo', date: '2026-12-08', amount: 1, method: 'cash' }, { ...w, price: 0 }), /valor del proyecto/);
  assert.throws(() => cleanPagoWeb({ kind: 'x', date: '2026-12-08', amount: 1, method: 'cash' }, w), /anticipo/);
});

test('recordatorio de cobranza: texto según estado; nada si está al día', () => {
  const c = { owner_name: 'Ana' };
  const venc = inst({ valid_until: '2027-01-10' });
  assert.match(mensajeCobro(venc, c, estado(venc, '2027-01-08'), '2027-01-08'), /vence el 2027-01-10 \(en 2 días\)/);
  assert.match(mensajeCobro(venc, c, estado(venc, '2027-01-12'), '2027-01-12'), /días de gracia/);
  assert.match(mensajeCobro(venc, c, estado(venc, '2027-02-01'), '2027-02-01'), /bloqueado/);
  const ok = inst({ valid_until: '2027-06-01' });
  assert.equal(mensajeCobro(ok, c, estado(ok, '2027-01-08')), null);
});

const FB = `const firebaseConfig = { apiKey: "AIzaSyA-0123456789abcdefghijklmnopqrstu", authDomain: "hotel-x.firebaseapp.com", projectId: "hotel-x", storageBucket: "hotel-x.appspot.com", appId: "1:123456789:web:abc123def456", extra: "no" };`;
test('config de Firebase del hotel: acepta el bloque de la consola y solo guarda claves conocidas', () => {
  const c = cleanFirebaseConfig(FB);
  assert.equal(c.projectId, 'hotel-x'); assert.equal(c.extra, undefined); assert.equal(cleanFirebaseConfig(JSON.stringify(c)).appId, c.appId);
  assert.equal(cleanFirebaseConfig('  '), null);
});
test('config de Firebase: rechaza claves privadas, apiKey enmascarada y datos que faltan', () => {
  assert.throws(() => cleanFirebaseConfig('{"type":"service_account","private_key":"-----BEGIN PRIVATE KEY-----"}'), /clave privada/);
  assert.throws(() => cleanFirebaseConfig(FB.replace(/AIza[^"]+/, 'AIza••••••••••••••••••••••••')), /apiKey/);
  assert.throws(() => cleanFirebaseConfig(FB.replace('projectId: "hotel-x",', '')), /projectId/);
  assert.throws(() => cleanFirebaseConfig(FB.replace('1:123456789:web:abc123def456', '1:1:android:abc')), /appId/);
});
test('config de Firebase: solo Hotelex la guarda', () => {
  assert.equal(cleanInstalacion(inst({ firebase_config: FB })).firebase_config.projectId, 'hotel-x');
  assert.equal(cleanInstalacion(inst({ product: 'scrum', firebase_config: FB })).firebase_config, undefined);
});

test('licencia del hotel: lo que se escribe y cómo se compara', () => {
  const i = inst({ plan: 'pro', valid_until: '2027-01-20', grace_days: 7 });
  const l = licenciaDe(i, 'Dueño@Ejemplo.com', '2026-12-08 10:00:00');
  assert.deepEqual([l.plan, l.valid_until, l.grace_days, l.lock_from, l.suspended, l.currency, l.updated_by], ['pro', '2027-01-20', 7, '2027-01-27', false, 'COP', 'dueño@ejemplo.com']);
  assert.equal(sincronia(i, null), 'sin_licencia');
  assert.equal(sincronia(i, l), 'ok');
  assert.equal(sincronia({ ...i, valid_until: '2027-02-20' }, l), 'desfasada');
  assert.equal(sincronia({ ...i, max_users: 9 }, l), 'desfasada'); assert.equal(sincronia({ ...i, price: 1 }, l), 'desfasada');
  const off = licenciaDe({ ...i, active: false }, 'a@b.co');
  assert.equal(off.suspended, true); assert.match(off.suspended_reason, /inactiva/);
  assert.equal(licenciaDe({ ...i, suspended: true, suspended_reason: 'Falta de pago' }, 'a@b.co').suspended_reason, 'Falta de pago');
});

test('reportes: rango del mes y totales por producto, medio y concepto', () => {
  assert.deepEqual(rangoMes('2026-12'), ['2026-12-01', '2027-01-01']); assert.deepEqual(rangoMes('2027-02'), ['2027-02-01', '2027-03-01']);
  assert.ok(isMonth('2026-01')); assert.ok(!isMonth('2026-13')); assert.throws(() => rangoMes('x'), /Mes/);
  const r = resumenMes([{ product: 'hotelex', amount: 100, method: 'transfer' }, { product: 'web', amount: 50, method: 'cash', kind: 'anticipo' }, { product: 'web', amount: 25, method: 'cash', kind: 'saldo' }]);
  assert.equal(r.total, 175); assert.equal(r.producto.web, 75); assert.equal(r.metodo.cash, 75); assert.deepEqual([r.concepto.Licencia, r.concepto.Anticipo], [100, 50]);
});
test('CSV: separador «;», BOM, comillas y fórmulas neutralizadas', () => {
  const t = aCsv(['A', 'B'], [['=1+1', 'dice "hola"; adiós'], ['-5', '+57 300'], ['Ana\nPérez', 12]]);
  assert.ok(t.startsWith('\uFEFFA;B\r\n'));
  assert.ok(t.includes("'=1+1;\"dice \"\"hola\"\"; adiós\""));
  assert.ok(t.includes("-5;'+57 300"), 'un número negativo se deja; un teléfono con + se neutraliza');
  assert.ok(t.includes('Ana Pérez;12'));
});
test('exportar: pagos y cartera con nombres, no ids', () => {
  const I = { id: 'i1', ...inst({ name: 'Hotel Mar' }) }, C = [{ id: 'c1', name: 'Hoteles del Mar SAS' }];
  const f = filasPagos([{ instalacion_id: 'i1', cliente_id: 'c1', product: 'hotelex', date: '2026-12-02', amount: 239000, method: 'transfer', reference: 'TRF-1', period_from: '2026-12-20', period_to: '2027-01-20', by: 'a@b.co' }], [I], C);
  assert.deepEqual(f[1].slice(0, 7), ['2026-12-02', 'Hotelex', 'Hotel Mar', 'Hoteles del Mar SAS', 'Licencia', 239000, 'Transferencia']);
  const c = filasCartera([I], C, '2027-01-12');
  assert.equal(c.length, 2); assert.equal(c[1][1], 'Hotel Mar'); assert.equal(c[1][10], 'Vigente');
});
