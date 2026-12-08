# ISKONEX Control

Consola privada para administrar clientes y productos de ISKONEX (Hotelex, Scrum, Vértice, Web). Ver `CLAUDE.md` para el contexto completo.

## Puesta en marcha (una vez)
1. Firebase `iskonex-control`: activar Authentication con Google y crear Firestore (modo producción).
2. Autorizar el dominio `control.iskonex.com` en Authentication → Configuración → Dominios autorizados.
3. Publicar `firestore.rules` en Firestore → Reglas.
4. Crear a mano el documento `admins/<su correo en minúsculas>` (colección `admins`, cualquier campo, por ejemplo `name`).
5. Cloudflare Workers Builds: conectar este repositorio, variable de compilación `FIREBASE_CONFIG` con el JSON de la app web, comando `npx wrangler deploy`, dominio `control.iskonex.com`.

## Entregar una licencia de Hotelex
1. **Mi empresa:** guarde los datos del emisor (la ciudad es obligatoria). Quedan en Firestore (`config/emisor`).
2. **Cliente:** nombre, NIT, ciudad, dirección y los datos del representante (nombre, cédula y calidad).
3. **Hotel:** elija el plan (se rellenan topes, módulos y precio), el inicio y el vencimiento, la dirección web y la configuración web de Firebase.
4. **Generar contrato:** valida los datos, toma el consecutivo `CTR-AAAA-NNN` y abre una hoja A4 para imprimir o guardar como PDF. Los contratos quedan listados en la ficha del cliente y no se borran.
5. **Pago:** al registrarlo se ofrece la **ficha de licencia** con el nuevo vencimiento; en el hotel: Licencia, Esta licencia, Importar ficha. Desde el historial se genera el comprobante de pago CP-AAAA-NNN (inmutable; no es factura electrónica de venta). Sus títulos y leyendas están en `src/textos.js`.
6. **Lista de entrega** en la ficha del hotel: diez puntos con fecha.

## Pruebas locales
```
npm install
npm test
npm run emulators            # en otra terminal
npm run test:emulator        # reglas
npm run seed:emulator && npm run build:emulator && node scripts/serve.mjs dist-emulator 5174
node test-ui/control.cjs     # pantalla
```
