import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanInstalacion } from '../src/modelo.js';
import { faltantesComprobante, armarComprobante, comprobanteHtml } from '../src/comprobante.js';
import { TEXTOS, PREFIJO_COMPROBANTE } from '../src/textos.js';

// Datos ficticios: no hay ninguna persona ni empresa real en las pruebas.
const emisor = { name: 'Emisor de Prueba', doc: '1000000001', city: 'Ciudad de Prueba', email: 'emisor@example.com', phone: '+57 300 000 0001' };
const cliente = { id: 'c1', name: 'Hotel Ficticio SAS', tax_id: '900000001-1' };
const inst = { id: 'i1', ...cleanInstalacion({ cliente_id: 'c1', product: 'hotelex', name: 'Hotel Ficticio', plan: 'pro', price: 240000, valid_until: '2027-02-20', domain: 'hotel.example.com', starts: '2026-12-20' }) };
const pago = { id: 'p1', instalacion_id: 'i1', cliente_id: 'c1', product: 'hotelex', date: '2026-12-08', amount: 240000, months: 1, method: 'transfer', reference: 'TRF-123', period_from: '2027-01-20', period_to: '2027-02-20' };

test('comprobante: lista lo que falta del emisor, del cliente y del pago', () => {
  assert.deepEqual(faltantesComprobante(emisor, cliente, pago), []);
  assert.deepEqual(faltantesComprobante({ ...emisor, city: '', phone: '' }, { ...cliente, tax_id: '' }, pago), ['Mi empresa: ciudad', 'Mi empresa: teléfono', 'Cliente: NIT o documento']);
  assert.ok(faltantesComprobante(null, null, null).length >= 7);
});
test('comprobante: instantánea con emisor, cliente, concepto con producto y plan, periodo, valor sin IVA, medio, referencia y fecha', () => {
  const d = armarComprobante({ pago, inst, cliente, emisor, numero: 'CP-2026-001', emitido: '2026-12-09' });
  assert.deepEqual(d.emisor, { nombre: 'Emisor de Prueba', cedula: '1000000001', ciudad: 'Ciudad de Prueba', correo: 'emisor@example.com', telefono: '+57 300 000 0001' });
  assert.deepEqual(d.cliente, { nombre: 'Hotel Ficticio SAS', nit: '900000001-1' });
  assert.equal(d.concepto, 'Licencia Hotelex · plan Pro · Hotel Ficticio');
  assert.equal(d.periodo, '20 de enero de 2027 al 20 de febrero de 2027 (1 mes)');
  assert.deepEqual([d.valor, d.valor_nota, d.medio, d.referencia, d.fecha_pago, d.numero], [240000, 'sin IVA', 'Transferencia', 'TRF-123', '2026-12-08', 'CP-2026-001']);
  assert.equal(d.leyenda_emisor, 'No responsable de IVA'); assert.equal(d.pie, 'No responsable de IVA. No es factura electrónica de venta');
});
test('comprobante: el nombre comercial sale solo si existe', () => {
  const d = armarComprobante({ pago, inst, cliente, emisor: { ...emisor, trade_name: 'Marca de Prueba' }, numero: 'CP-2026-002', emitido: '2026-12-09' });
  assert.equal(d.emisor.comercial, 'Marca de Prueba'); assert.match(comprobanteHtml(d), /Nombre comercial[\s\S]*Marca de Prueba/);
  assert.ok(!('comercial' in armarComprobante({ pago, inst, cliente, emisor, numero: 'CP-2026-003', emitido: '2026-12-09' }).emisor));
});
test('comprobante: la hoja lleva título, número, leyenda del emisor, datos y el pie; todo escapado', () => {
  const h = comprobanteHtml(armarComprobante({ pago, inst, cliente: { ...cliente, name: 'A<b>C' }, emisor, numero: 'CP-2026-001', emitido: '2026-12-09' }));
  for (const t of ['<h1>Comprobante de pago</h1>', 'CP-2026-001', 'Emisor de Prueba', '1000000001', 'Ciudad de Prueba', 'emisor@example.com', '+57 300 000 0001', 'No responsable de IVA', 'NIT o documento', '900000001-1',
    'Licencia Hotelex · plan Pro · Hotel Ficticio', 'Periodo cubierto', '20 de enero de 2027 al 20 de febrero de 2027', '240.000 COP (sin IVA)', 'Transferencia', 'TRF-123', '8 de diciembre de 2026', 'No responsable de IVA. No es factura electrónica de venta']) assert.ok(h.includes(t), t);
  assert.ok(h.includes('A&lt;b&gt;C') && !h.includes('A<b>C'));
  assert.ok(!/cuenta de cobro|borrador/i.test(h));
});
test('comprobante: un sitio web (anticipo) no tiene periodo cubierto', () => {
  const web = { id: 'i2', ...cleanInstalacion({ cliente_id: 'c1', product: 'web', name: 'Sitio Ficticio', plan: 'proyecto', price: 3000000 }) };
  const d = armarComprobante({ pago: { id: 'p2', instalacion_id: 'i2', cliente_id: 'c1', product: 'web', kind: 'anticipo', date: '2026-12-08', amount: 1500000, method: 'cash' }, inst: web, cliente, emisor, numero: 'CP-2026-002' });
  assert.equal(d.concepto, 'Sitio web Web · plan Proyecto web · Anticipo · Sitio Ficticio'); assert.equal(d.periodo, TEXTOS.comprobante.sinPeriodo); assert.equal(d.referencia, '');
});
test('textos: títulos y leyendas están en un solo lugar y los demás archivos no los repiten', () => {
  assert.equal(PREFIJO_COMPROBANTE, 'CP');
  for (const f of ['../src/app.js', '../src/comprobante.js', '../src/data.js', '../src/modelo.js']) {
    const c = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.ok(!c.includes('No es factura electrónica de venta') && !c.includes("'Comprobante de pago'") && !c.includes('No responsable de IVA'), `${f} repite un texto de src/textos.js`);
  }
});
