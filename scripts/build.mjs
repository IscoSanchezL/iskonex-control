// Empaqueta ISKONEX Control en dist/ (Cloudflare lo publica con `wrangler deploy`).
//   npm run build            → dist/            (producción; exige FIREBASE_CONFIG)
//   npm run build:emulator   → dist-emulator/   (apunta a los emuladores locales de Firebase)
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const EMU = process.env.FIREBASE_EMULATOR === '1';
const out = path.join(root, EMU ? 'dist-emulator' : 'dist');

/* Configuración web de Firebase del proyecto iskonex-control (es pública, no es un secreto: la protección son las reglas).
 * Se pasa como variable de compilación FIREBASE_CONFIG (JSON de la app web). Sin ella la compilación FALLA a propósito. */
// Configuración web PÚBLICA del proyecto iskonex-control (la protección son las reglas de Firestore y la lista de administradores).
// La variable FIREBASE_CONFIG es opcional: si viene bien formada la reemplaza; si viene dañada se ignora con un aviso.
const PUBLICA = { apiKey: 'AIzaSyBywjMLGPpiRarRvOdG-AkLcDDjb41iYL0', authDomain: 'iskonex-control.firebaseapp.com', projectId: 'iskonex-control', storageBucket: 'iskonex-control.firebasestorage.app', messagingSenderId: '429614339895', appId: '1:429614339895:web:0864c687357e53ad522cb2' };
const validar = (c) => {
  for (const k of ['apiKey', 'authDomain', 'projectId', 'appId']) if (!c[k]) throw new Error(`falta «${k}»`);
  if (!/^[A-Za-z0-9_-]{10,}$/.test(String(c.apiKey))) throw new Error('la apiKey no es válida (¿se copió enmascarada con puntos?)');
  if (c.projectId !== 'iskonex-control') throw new Error(`apunta al proyecto «${c.projectId}»; Control solo usa «iskonex-control»`);
  return c;
};
let config;
if (EMU) config = { apiKey: 'fake-api-key', authDomain: 'demo-control.firebaseapp.com', projectId: 'demo-control', appId: '1:0:web:0' };
else {
  config = validar(PUBLICA);
  if (process.env.FIREBASE_CONFIG) {
    try { config = validar(JSON.parse(process.env.FIREBASE_CONFIG)); } catch (e) { console.warn(`AVISO: se ignora la variable FIREBASE_CONFIG (${e.message}); se usa la configuración pública del repositorio.`); }
  }
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'js'), { recursive: true });
await build({
  entryPoints: [path.join(root, 'src/app.js')], outfile: path.join(out, 'js/app.js'), bundle: true, format: 'esm', target: 'es2022', minify: true, legalComments: 'none', logLevel: 'warning',
  loader: { '.md': 'text' },
  define: { __FIREBASE_CONFIG__: JSON.stringify(config), __EMULATOR__: String(EMU) },
});
fs.cpSync(path.join(root, 'public'), out, { recursive: true });

// Cabeceras de seguridad. Control es privado: no se indexa y no se puede incrustar.
const connect = ["'self'", 'https://firestore.googleapis.com', 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', 'https://www.googleapis.com', ...(EMU ? ['http://127.0.0.1:8086', 'ws://127.0.0.1:8086', 'http://127.0.0.1:9099'] : [])].join(' ');
const frames = `https://${config.authDomain} https://*.firebaseapp.com https://*.web.app https://accounts.google.com${EMU ? ' http://127.0.0.1:9099' : ''}`;
const csp = ["default-src 'self'", "script-src 'self' https://apis.google.com", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: https://lh3.googleusercontent.com", `connect-src ${connect}`, `frame-src ${frames}`, "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'", "object-src 'none'"].join('; ');
fs.writeFileSync(path.join(out, '_headers'), `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  Strict-Transport-Security: max-age=31536000; includeSubDomains
/index.html
  Cache-Control: no-cache
/js/*
  Cache-Control: no-cache
`);
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(`Build ${EMU ? 'EMULADOR' : 'PRODUCCIÓN'} → ${path.relative(root, out)}/  (proyecto Firebase: ${config.projectId})`);
