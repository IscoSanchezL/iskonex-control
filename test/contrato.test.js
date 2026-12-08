import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { licenciaDe, cleanInstalacion, cleanEmisor, cleanCliente, cleanDelivery, planDefaults, precioEnterprise, usuariosEnterprise, HOTELEX_PLANS, DELIVERY, MODULE_KEYS } from '../src/modelo.js';
import { letras, valorLetras, fechaLetras, fechaCorta, datosFaltantes, variablesContrato, rellenarPlantilla, mdAHtml } from '../src/contrato.js';
import { contenidoFicha, codificarFicha, decodificarFicha, fichaDe, validarFicha } from '../src/ficha.js';

const PLANTILLA = readFileSync(new URL('../docs/plantilla-contrato-hotelex.md', import.meta.url), 'utf8');
// Datos ficticios: no hay ninguna persona ni empresa real en las pruebas.
const emisor = { name: 'Emisor de Prueba', doc: '1000000001', city: 'Ciudad de Prueba', address: 'Calle 1 n.º 2-3', email: 'emisor@example.com', phone: '+57 300 000 0001' };
const cliente = { id: 'c1', name: 'Hotel Ficticio SAS', tax_id: '900000001-1', city: 'Ciudad de Prueba', address: 'Carrera 4 n.º 5-6', owner_name: 'Persona de Prueba', owner_doc: '1000000002', owner_role: 'representante legal', owner_email: 'dueno@example.com', owner_phone: '+57 300 000 0002' };
const base = { cliente_id: 'c1', product: 'hotelex', name: 'Hotel Ficticio', plan: 'pro', billing_cycle: 'monthly', valid_until: '2027-01-20', grace_days: 7, domain: 'hotel.example.com', active: true, starts: '2026-12-20', price: 240000 };
const inst = (o = {}) => ({ id: 'i1', ...cleanInstalacion({ ...base, ...o }) });

test('planes: topes, módulos y precio de cada plan', () => {
  assert.deepEqual(Object.keys(HOTELEX_PLANS), ['start', 'pro', 'plus', 'enterprise']);
  const st = planDefaults('start'), pro = planDefaults('pro'), plus = planDefaults('plus');
  assert.deepEqual([st.max_rooms, st.max_users, st.price], [10, 3, 170000]);
  assert.ok(MODULE_KEYS.every((k) => st.modules[k] === false));
  assert.deepEqual([pro.max_rooms, pro.max_users, pro.price], [20, 5, 240000]);
  assert.deepEqual(pro.modules, { fnb: false, compras: true, minibar: true, conciliacion: true, correo: true });
  assert.deepEqual([plus.max_rooms, plus.max_users, plus.price], [30, 10, 300000]);
  assert.ok(MODULE_KEYS.every((k) => plus.modules[k] === true));
  assert.equal(planDefaults('otro'), null);
  assert.equal(planDefaults('start', undefined, 'annual').price, 1700000); assert.equal(planDefaults('enterprise', 45, 'annual').price, 3750000);
});
test('enterprise: $300.000 + $5.000 por habitación sobre 30', () => {
  assert.equal(precioEnterprise(30), 300000); assert.equal(precioEnterprise(31), 305000); assert.equal(precioEnterprise(45), 375000); assert.equal(precioEnterprise(60), 450000); assert.equal(precioEnterprise(10), 300000);
  assert.equal(planDefaults('enterprise', 45).price, 375000); assert.equal(planDefaults('enterprise').max_rooms, 31);
  // usuarios incluidos: 1 por cada 3 habitaciones (hacia arriba); cada usuario de más, $15.000
  assert.deepEqual([31, 45, 60, 30].map(usuariosEnterprise), [11, 15, 20, 10]);
  assert.equal(planDefaults('enterprise', 31).max_users, 11); assert.equal(planDefaults('enterprise', 45).max_users, 15);
  assert.equal(precioEnterprise(31, 11), 305000); assert.equal(precioEnterprise(31, 25), 305000 + 14 * 15000); assert.equal(precioEnterprise(31, 5), 305000);
  assert.equal(planDefaults('enterprise', 31, 'monthly', 25).price, 515000); assert.equal(planDefaults('enterprise', 31, 'annual', 25).price, 5150000);
  assert.equal(cleanInstalacion({ ...base, plan: 'enterprise', max_rooms: '45', max_users: '' }).max_users, 15);
  assert.equal(cleanInstalacion({ ...base, plan: 'enterprise', max_users: '25' }).max_users, 25);
});
test('instalación de Hotelex: topes y módulos por defecto del plan, editables, y validados', () => {
  const a = cleanInstalacion({ ...base, plan: 'pro' });
  assert.deepEqual([a.max_rooms, a.max_users, a.modules.compras, a.modules.fnb, a.starts, a.delivery], [20, 5, true, false, '2026-12-20', {}]);
  const b = cleanInstalacion({ ...base, plan: 'pro', max_rooms: '25', max_users: 8, modules: { fnb: true } });
  assert.deepEqual([b.max_rooms, b.max_users, b.modules.fnb, b.modules.compras], [25, 8, true, true]);
  assert.throws(() => cleanInstalacion({ ...base, max_rooms: 0 }), /habitaciones/); assert.throws(() => cleanInstalacion({ ...base, max_rooms: 1001 }), /habitaciones/);
  assert.throws(() => cleanInstalacion({ ...base, max_users: 501 }), /usuarios/); assert.throws(() => cleanInstalacion({ ...base, starts: 'ayer' }), /inicio/);
  const w = cleanInstalacion({ ...base, product: 'web', plan: 'proyecto' });
  assert.ok(!('max_rooms' in w) && !('delivery' in w) && !('modules' in w), 'solo Hotelex lleva licencia');
});
test('cliente: cédula, calidad y dirección del representante', () => {
  const c = cleanCliente({ name: 'X', owner_doc: ' 1000000002 ', owner_role: 'propietario', address: 'Calle 1' });
  assert.deepEqual([c.owner_doc, c.owner_role, c.address], ['1000000002', 'propietario', 'Calle 1']);
  assert.throws(() => cleanCliente({ name: 'X', address: 'x'.repeat(151) }), /máximo/);
});
test('emisor: nombre, cédula y ciudad obligatorios', () => {
  assert.equal(cleanEmisor(emisor).city, 'Ciudad de Prueba');
  assert.throws(() => cleanEmisor({ ...emisor, city: '' }), /ciudad/); assert.throws(() => cleanEmisor({ ...emisor, doc: '' }), /cédula/); assert.throws(() => cleanEmisor({ ...emisor, email: 'malo' }), /correo/);
});
test('lista de entrega: diez puntos con fecha', () => {
  assert.equal(DELIVERY.length, 10);
  assert.deepEqual(cleanDelivery({ contrato: '2026-12-08', pago: '', ficha: false, otro: '2026-12-08' }), { contrato: '2026-12-08' });
  assert.throws(() => cleanDelivery({ contrato: 'hoy' }), /fecha/);
});

test('letras: números, valor en pesos y fechas', () => {
  assert.deepEqual([0, 21, 100, 101, 1000, 2026, 21000, 240000, 375000, 1000000, 1500000, 31000000].map(letras),
    ['cero', 'veintiuno', 'cien', 'ciento uno', 'mil', 'dos mil veintiséis', 'veintiún mil', 'doscientos cuarenta mil', 'trescientos setenta y cinco mil', 'un millón', 'un millón quinientos mil', 'treinta y un millones']);
  assert.equal(valorLetras(240000), 'doscientos cuarenta mil pesos colombianos'); assert.equal(valorLetras(2000000), 'dos millones de pesos colombianos'); assert.equal(valorLetras(305000), 'trescientos cinco mil pesos colombianos');
  assert.equal(fechaLetras('2026-12-08'), 'ocho (8) de diciembre de dos mil veintiséis (2026)'); assert.equal(fechaLetras('2027-01-01'), 'primero (1) de enero de dos mil veintisiete (2027)'); assert.equal(fechaCorta('2027-02-03'), '3 de febrero de 2027');
  assert.throws(() => letras(-1)); assert.throws(() => fechaLetras('x'));
});
test('contrato: lista lo que falta antes de generar (emisor, cliente y hotel)', () => {
  assert.deepEqual(datosFaltantes(emisor, cliente, inst()), []);
  const f = datosFaltantes({ ...emisor, city: '' }, { ...cliente, owner_doc: '', address: '' }, inst({ domain: '' }));
  assert.deepEqual(f, ['Mi empresa: ciudad', 'Cliente: dirección', 'Cliente: cédula del representante', 'Hotel: dirección web']);
  assert.ok(datosFaltantes(null, null, {}).length > 10);
});
test('contrato: rellena la plantilla sin tocar el texto legal, con bloques [[SI]] y valores', () => {
  const v = variablesContrato({ emisor, cliente, inst: inst(), numero: 'CTR-2026-001', fecha: '2026-12-08' });
  const sin = rellenarPlantilla(PLANTILLA, v), con = rellenarPlantilla(PLANTILLA, { ...v, PUESTA_A_PUNTO: '500.000' });
  assert.ok(!/\{\{|\[\[|<!--/.test(sin) && !/borrador/i.test(sin));
  for (const t of ['Contrato n.º CTR-2026-001', 'ocho (8) de diciembre de dos mil veintiséis (2026)', 'Emisor de Prueba', '1000000001', 'Persona de Prueba', 'representante legal', 'plan Pro',
    '240.000 pesos colombianos (doscientos cuarenta mil pesos colombianos) mensual', '20 de enero de 2027', 'Compras y almacenes, Minibar, Conciliación diaria, Correo de confirmación automático', 'Restaurante y bar']) assert.ok(sin.includes(t), t);
  assert.ok(!sin.includes('Puesta a punto.') && con.includes('3.7. **Puesta a punto.** El Licenciatario contrató la carga inicial de sus datos, con un valor único de **500.000 pesos colombianos**'));
  const legal = (t) => t.replace(/\*\*[^*]*\*\*/g, '').length > 0;
  assert.ok(legal(sin));
  // el texto de las cláusulas no cambia: cada línea de la plantilla sin variables está intacta
  for (const l of PLANTILLA.split('\n').filter((x) => x.startsWith('## ') || (/^\d+\.\d+\./.test(x) && !/\{\{|\[\[/.test(x)))) assert.ok(sin.includes(l), l.slice(0, 50));
});
test('contrato: anual, módulos no incluidos y un valor con símbolos no rompe el documento', () => {
  const v = variablesContrato({ emisor: { ...emisor, name: 'Ana | **Pérez** {{X}}' }, cliente, inst: inst({ plan: 'start', billing_cycle: 'annual', price: 1700000 }), numero: 'CTR-2026-002', fecha: '2026-12-08' });
  assert.equal(v.CICLO, 'anual'); assert.equal(v.MODULOS_INCLUIDOS, 'Ninguno'); assert.ok(v.MODULOS_NO_INCLUIDOS.includes('Restaurante y bar')); assert.equal(v.EMISOR_NOMBRE, 'Ana Pérez X');
  assert.ok(rellenarPlantilla(PLANTILLA, v).includes('un millón setecientos mil pesos colombianos'));
  assert.throws(() => rellenarPlantilla('Hola {{NO_EXISTE}}', v), /variable desconocida/);
});
test('contrato: HTML escapado, con títulos, tablas y negrillas', () => {
  const html = mdAHtml(rellenarPlantilla(PLANTILLA, variablesContrato({ emisor: { ...emisor, name: 'A<b>C' }, cliente, inst: inst(), numero: 'CTR-2026-003', fecha: '2026-12-08' })));
  assert.ok(html.includes('<h1>CONTRATO DE LICENCIA') && html.includes('<h2>1. Objeto</h2>') && html.includes('<table>') && html.includes('<b>EL LICENCIANTE:</b>') && html.includes('A b C'));
});

test('ficha: ida y vuelta con los mismos campos y la misma codificación que Hotelex', () => {
  const i = inst({ plan: 'plus', price: 300000, suspended: false });
  const f = contenidoFicha(i);
  assert.deepEqual(Object.keys(f), ['plan', 'trial', 'max_rooms', 'max_users', 'modules', 'starts', 'valid_until', 'grace_days', 'lock_from', 'suspended', 'suspended_reason', 'billing_cycle', 'price', 'currency', 'notes']);
  assert.deepEqual([f.trial, f.currency, f.notes, f.lock_from, f.price, f.max_rooms], [false, 'COP', '', '2027-01-27', 300000, 30]);
  const t = fichaDe(i);
  assert.ok(t.startsWith('HXLIC1.'));
  assert.equal(t, 'HXLIC1.' + Buffer.from(JSON.stringify(f), 'utf8').toString('base64'), 'btoa de los bytes UTF-8 = base64 del JSON');
  assert.deepEqual(decodificarFicha(t), f);
  assert.equal(decodificarFicha(codificarFicha({ ...f, suspended_reason: 'Falta de pago ñandú' })).suspended_reason, 'Falta de pago ñandú');
});
test('ficha: rechaza lo que Hotelex rechazaría', () => {
  const f = contenidoFicha(inst());
  const mal = (o, re) => assert.throws(() => validarFicha({ ...f, ...o }), re);
  mal({ plan: 'gold' }, /plan/); mal({ max_rooms: 0 }, /habitaciones/); mal({ max_rooms: 1001 }, /habitaciones/); mal({ max_rooms: 2.5 }, /habitaciones/); mal({ max_users: 501 }, /usuarios/);
  mal({ valid_until: '20/01/2027' }, /vencimiento/); mal({ grace_days: 61 }, /gracia/); mal({ grace_days: -1 }, /gracia/); mal({ billing_cycle: 'weekly' }, /ciclo/); mal({ price: '240000' }, /precio/);
  assert.throws(() => decodificarFicha('XXX.abc'), /HXLIC1/);
  assert.throws(() => contenidoFicha({ ...inst(), starts: '' }), /inicio/);
  assert.throws(() => contenidoFicha({ ...inst(), valid_until: '' }), /vencimiento/);
  const s = contenidoFicha(inst({ suspended: true, suspended_reason: 'Falta de pago' })); assert.deepEqual([s.suspended, s.suspended_reason], [true, 'Falta de pago']);
});
test('ficha: tras un pago el nuevo vencimiento sale en la ficha', () => {
  const antes = contenidoFicha(inst()), despues = contenidoFicha({ ...inst(), valid_until: '2027-02-20' });
  assert.deepEqual([antes.valid_until, despues.valid_until, despues.lock_from], ['2027-01-20', '2027-02-20', '2027-02-27']);
});

test('aplicar al hotel: el documento tiene solo los campos que las reglas de Hotelex aceptan y pasa su validación', () => {
  const permitidos = ['id', 'plan', 'trial', 'max_rooms', 'max_users', 'modules', 'starts', 'valid_until', 'grace_days', 'lock_from', 'suspended', 'suspended_reason', 'billing_cycle', 'price', 'currency', 'notes', 'updated_at', 'updated_by'];
  const l = licenciaDe(inst(), 'a@example.com', '2026-12-08 10:00:00');
  assert.deepEqual(Object.keys(l).filter((k) => !permitidos.includes(k)), []);
  assert.ok(l.lock_from >= l.valid_until); validarFicha(l);
});
