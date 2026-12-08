// Prepara el emulador de Firestore para las pruebas: lo vacía y crea el administrador de prueba (admins/admin@control.test).
// Usa la API REST del emulador con el token «owner» (que se salta las reglas; solo existe en el emulador).
const BASE = 'http://127.0.0.1:8086';
const DB = '/projects/demo-control/databases/(default)/documents';
const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

await fetch(`${BASE}/emulator/v1${DB}`, { method: 'DELETE', headers: H });
const r = await fetch(`${BASE}/v1${DB}/admins/${encodeURIComponent('admin@control.test')}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { name: { stringValue: 'Dueño de pruebas' } } }) });
if (!r.ok) throw new Error(`No se pudo sembrar el administrador: ${r.status} ${await r.text()}`);
console.log('Emulador listo. Administrador de prueba: admin@control.test (otro@control.test NO es administrador).');
