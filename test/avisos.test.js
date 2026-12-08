import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { resumenDiario } from '../src/modelo.js';
import { accessToken, val, correr } from '../worker-avisos/index.js';

const cli = [{ id: 'c1', name: 'Hoteles del Mar SAS' }];
const inst = (o = {}) => ({ id: 'i1', cliente_id: 'c1', product: 'hotelex', name: 'Hotel Mar', plan: 'pro', billing_cycle: 'monthly', price: 239000, valid_until: '2027-01-10', grace_days: 7, suspended: false, active: true, ...o });

test('resumen diario: agrupa por urgencia, sin teléfonos ni correos, y calla si no hay nada', () => {
  const t = resumenDiario([inst(), inst({ id: 'i2', name: 'Hotel Sol', valid_until: '2026-12-01' }), inst({ id: 'i3', name: 'Hotel Luna', valid_until: '2027-06-01' })], cli, '2027-01-12');
  assert.match(t, /En gracia \(1\)\n- Hotel Mar \(Hoteles del Mar SAS\)/);
  assert.match(t, /Bloqueadas o suspendidas \(1\)\n- Hotel Sol/);
  assert.doesNotMatch(t, /Luna|@|\+57/);
  assert.equal(resumenDiario([inst({ valid_until: '2027-06-01' })], cli, '2027-01-12'), null);
  assert.match(resumenDiario([inst(), inst({ id: 'x', name: 'Otro' })], cli, '2027-01-12', 1), /y 1 más en Control/);
});

test('Firestore REST: convierte los tipos de valor', () => {
  assert.deepEqual(val({ mapValue: { fields: { a: { stringValue: 'x' }, n: { integerValue: '7' }, b: { booleanValue: true }, z: { nullValue: null } } } }), { a: 'x', n: 7, b: true, z: null });
});

test('worker: firma la cuenta de servicio, lee Firestore y manda UN mensaje a Telegram; sin nada por cobrar no manda', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  const sa = { client_email: 'avisos@demo.iam.gserviceaccount.com', private_key: privateKey };
  const docs = (name, fields) => ({ documents: [{ name: `projects/p/databases/(default)/documents/${name}`, fields }] });
  const llamadas = [];
  const mk = (valid) => async (url, init) => {
    llamadas.push(String(url));
    if (url.includes('oauth2')) { assert.match(String(init.body), /assertion=[\w-]+\.[\w-]+\.[\w-]+/); return Response.json({ access_token: 'tok' }); }
    if (url.includes('/clientes?')) return Response.json(docs('clientes/c1', { name: { stringValue: 'Hoteles del Mar SAS' } }));
    if (url.includes('/instalaciones?')) return Response.json(docs('instalaciones/i1', { cliente_id: { stringValue: 'c1' }, product: { stringValue: 'hotelex' }, name: { stringValue: 'Hotel Mar' }, plan: { stringValue: 'pro' }, price: { integerValue: '239000' }, valid_until: { stringValue: valid }, grace_days: { integerValue: '7' }, suspended: { booleanValue: false }, active: { booleanValue: true }, billing_cycle: { stringValue: 'monthly' } }));
    if (url.includes('api.telegram.org')) { assert.match(init.body, /Hotel Mar/); return Response.json({ ok: true }); }
    throw new Error('url inesperada ' + url);
  };
  const env = { GOOGLE_SERVICE_ACCOUNT: JSON.stringify(sa), TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '1', FIREBASE_PROJECT_ID: 'p' };
  const ahora = new Date('2027-01-12T13:00:00Z');
  assert.match(await correr(env, mk('2027-01-10'), ahora), /Hotel Mar/);
  assert.equal(llamadas.filter((u) => u.includes('telegram')).length, 1);
  llamadas.length = 0;
  assert.equal(await correr(env, mk('2027-06-01'), ahora), null);
  assert.equal(llamadas.filter((u) => u.includes('telegram')).length, 0);
  await assert.rejects(() => correr({ ...env, TELEGRAM_CHAT_ID: '' }, mk('x'), ahora), /TELEGRAM_CHAT_ID/);
  assert.ok(await accessToken(sa, mk('x')) === 'tok');
});
