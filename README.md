# ISKONEX Control

Consola privada para administrar clientes y productos de ISKONEX (Hotelex, Scrum, Vértice, Web). Ver `CLAUDE.md` para el contexto completo.

## Puesta en marcha (una vez)
1. Firebase `iskonex-control`: activar Authentication con Google y crear Firestore (modo producción).
2. Autorizar el dominio `control.iskonex.com` en Authentication → Configuración → Dominios autorizados.
3. Publicar `firestore.rules` en Firestore → Reglas.
4. Crear a mano el documento `admins/<su correo en minúsculas>` (colección `admins`, cualquier campo, por ejemplo `name`).
5. Cloudflare Workers Builds: conectar este repositorio, variable de compilación `FIREBASE_CONFIG` con el JSON de la app web, comando `npx wrangler deploy`, dominio `control.iskonex.com`.

## Pruebas locales
```
npm install
npm test
npm run emulators            # en otra terminal
npm run test:emulator        # reglas
npm run seed:emulator && npm run build:emulator && node scripts/serve.mjs dist-emulator 5174
node test-ui/control.cjs     # pantalla
```
