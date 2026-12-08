// Worker de avisos de Control: una vez al día lee clientes e instalaciones de Firestore y manda UN resumen de cobranza al dueño por Telegram.
//  - No tiene ruta pública (no hay `fetch`): solo corre por el cron de wrangler.jsonc.
//  - Lee Firestore con una cuenta de servicio de SOLO LECTURA (rol «Cloud Datastore Viewer»), por eso no toca las reglas.
//  - Secretos (los pone el dueño con `wrangler secret put`; no están en el código): GOOGLE_SERVICE_ACCOUNT (JSON), TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID.
//  - Variable: FIREBASE_PROJECT_ID (iskonex-control).
//  - Solo se envía a Telegram el resumen (nombres, fechas y valores); nunca teléfonos ni correos.
import { resumenDiario, today } from '../src/modelo.js';

const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));

/** Token de acceso de Google (solo lectura de Firestore) a partir de la cuenta de servicio. */
export async function accessToken(sa, fetchFn = fetch, now = Date.now()) {
  const iat = Math.floor(now / 1000);
  const head = enc({ alg: 'RS256', typ: 'JWT' }), body = enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3000 });
  const pem = String(sa.private_key).replace(/-----[A-Z ]+-----|\s/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${body}`));
  const r = await fetchFn('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${b64u(sig)}` }) });
  if (!r.ok) throw new Error(`Google rechazó la cuenta de servicio (${r.status})`);
  return (await r.json()).access_token;
}

/** Convierte un valor de la API REST de Firestore a un valor normal. */
export const val = (v) => {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  return null;
};

export async function leerColeccion(project, col, token, fetchFn = fetch) {
  const out = []; let page = '';
  do {
    const r = await fetchFn(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${col}?pageSize=300${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`, { headers: { authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`Firestore ${col}: ${r.status}`);
    const j = await r.json();
    for (const d of j.documents || []) out.push({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, val(v)])) });
    page = j.nextPageToken || '';
  } while (page);
  return out;
}

export async function enviarTelegram(token, chatId, text, fetchFn = fetch) {
  const r = await fetchFn(`https://api.telegram.org/bot${token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000), disable_web_page_preview: true }) });
  if (!r.ok) throw new Error(`Telegram respondió ${r.status}`);
}

/** Un ciclo: lee, arma el resumen y lo envía. Devuelve el texto enviado o null si no había nada que cobrar. */
export async function correr(env, fetchFn = fetch, now = new Date()) {
  for (const k of ['GOOGLE_SERVICE_ACCOUNT', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'FIREBASE_PROJECT_ID']) if (!env[k]) throw new Error(`Falta ${k}.`);
  const token = await accessToken(JSON.parse(env.GOOGLE_SERVICE_ACCOUNT), fetchFn, now.getTime());
  const [clientes, instalaciones] = await Promise.all(['clientes', 'instalaciones'].map((c) => leerColeccion(env.FIREBASE_PROJECT_ID, c, token, fetchFn)));
  const texto = resumenDiario(instalaciones, clientes, today(now));
  if (texto) await enviarTelegram(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_CHAT_ID, texto, fetchFn);
  return texto;
}

export default {
  async scheduled(_event, env, ctx) { ctx.waitUntil(correr(env).catch((e) => console.error('Aviso de cobranza falló:', e.message))); },
};
