import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS, PRODUCT_KEYS, cleanCliente, cleanInstalacion, estado, mrr, resumen, needsCollection, addDays, daysBetween, isIso } from '../src/modelo.js';

const inst = (o = {}) => ({ cliente_id: 'c1', product: 'hotelex', name: 'Hotel Mar', plan: 'pro', billing_cycle: 'monthly', price: 239000, valid_until: '2027-01-20', grace_days: 7, suspended: false, active: true, ...o });

test('productos: Hotelex, Scrum y Vértice, cada uno con su color y nombre de unidad', () => {
  assert.deepEqual(PRODUCT_KEYS, ['hotelex', 'scrum', 'vertice']);
  assert.deepEqual(PRODUCT_KEYS.map((k) => PRODUCTS[k].unit), ['Hotel', 'Empresa', 'Negocio']);
  assert.equal(new Set(PRODUCT_KEYS.map((k) => PRODUCTS[k].color)).size, 3, 'colores distintos para distinguirlos');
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
