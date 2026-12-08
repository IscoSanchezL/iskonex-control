# ISKONEX Control · contexto permanente

Consola privada del dueño de ISKONEX (`control.iskonex.com`). Una sola plataforma para saber **quién es cada cliente y qué tiene contratado**: hoteles (Hotelex), empresas (Scrum) y negocios (Vértice), con su propietario, correo, teléfono, plan, vencimiento y estado de cobro. Más adelante: pagos, cobranza y aplicar licencias a cada hotel.

## Usuario y reglas de trabajo
- Francisco Javier «Isco» Sánchez, único usuario. Responde en español (Colombia), corto, explicando el porqué; no le des siempre la razón.
- **Control es solo suyo: no hay entorno de pruebas (QA) en la nube.** Las pruebas son con emuladores locales.
- Nunca pedir ni pegar secretos. La configuración web de Firebase es pública (la protección son las reglas).
- Antes de borrar, gastar, migrar datos o cambiar reglas de Firestore, pedir confirmación (él publica las reglas a mano en la consola).
- Privacidad: ningún dato personal real (correos, teléfonos) en el código ni en las pruebas.
- Nombre único en todo: **Control** (`control.iskonex.com`, proyecto Firebase `iskonex-control`, repositorio `iskonex-control`, Worker `iskonex-control`).

## Modelo
- `clientes/{id}`: quien paga (nombre, propietario, correo y teléfono del propietario, contacto, NIT, ciudad, notas, `active`).
- `instalaciones/{id}`: lo que un cliente tiene de un producto (`product` = hotelex | scrum | vertice, nombre del hotel/empresa/negocio, plan, ciclo, precio, `valid_until`, `grace_days`, suspensión, dirección web, proyecto de Firebase). El producto y el cliente no cambian después de crear.
- `pagos/{id}`: historial inmutable (se usa en la fase 2).
- `admins/{correo}`: se crea **a mano en la consola de Firebase**; ninguna pantalla puede crearlo.
- Nada se borra: se desactiva (`active=false`). Reglas en `firestore.rules`; lógica pura en `src/modelo.js`.
- Estados de cobro: vigente, vence pronto (≤ 7 días), en gracia, vencida y bloqueada, suspendida, sin vencimiento, inactiva.

## Seguridad
- Entra solo una cuenta de **Google con correo verificado** que tenga su documento en `admins/`. Cualquier otra se desconecta con un aviso.
- Cabeceras estrictas y `noindex` (`scripts/build.mjs`).

## Comandos
- `npm test` (modelo, 7) · `npm run test:emulator` (reglas, 45) · interfaz: `npm run emulators`, `npm run seed:emulator`, `npm run build:emulator && node scripts/serve.mjs dist-emulator 5174`, `node test-ui/control.cjs` (19 pasos).
- Producción: `npm run build` exige la variable `FIREBASE_CONFIG` (JSON de la app web de `iskonex-control`); Cloudflare Workers Builds publica con `npx wrangler deploy`.

## Pendiente (fases)
1. Pagos y cobranza (registro de pago que extiende `valid_until`, con la regla de continuidad de Hotelex: se paga desde el vencimiento original, con «reactivación» explícita).
2. Aplicar la licencia a cada hotel desde Control (segunda app de Firebase con el Google del dueño; requiere autorizar `control.iskonex.com` en la clave de API y en los dominios de Auth de cada hotel).
3. Scrum y Vértice aún no tienen bloqueo por licencia.
