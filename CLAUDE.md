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
- `instalaciones/{id}`: lo que un cliente tiene de un producto (`product` = hotelex | scrum | vertice, `stage` = prospecto | demo | activo | perdido (sin etapa = activo), nombre del hotel/empresa/negocio, plan, ciclo, precio, `valid_until`, `grace_days`, suspensión, dirección web, proyecto de Firebase). El producto y el cliente no cambian después de crear.
- `pagos/{id}`: historial inmutable. Registrar un pago escribe el pago Y renueva la instalación (`valid_until` = fin del periodo, `stage` = activo, último pago) en un solo lote atómico. Solo `activo` genera ingreso y cobranza; un prospecto o una demo no.
- Regla de pago (igual que Hotelex): se paga desde el **vencimiento original**; los días de gracia no se regalan. Solo la «reactivación» explícita, o el primer pago (sin vencimiento), cuenta desde hoy. Con transferencia o tarjeta la referencia es obligatoria.
- `admins/{correo}`: se crea **a mano en la consola de Firebase**; ninguna pantalla puede crearlo.
- Nada se borra: se desactiva (`active=false`). Reglas en `firestore.rules`; lógica pura en `src/modelo.js`.
- Estados de cobro: vigente, vence pronto (≤ 7 días), en gracia, vencida y bloqueada, suspendida, sin vencimiento, inactiva.

## Seguridad
- Entra solo una cuenta de **Google con correo verificado** que tenga su documento en `admins/`. Cualquier otra se desconecta con un aviso.
- Cabeceras estrictas y `noindex` (`scripts/build.mjs`).

## Comandos
- `npm test` (modelo, 12) · `npm run test:emulator` (reglas, 52) · interfaz: `npm run emulators`, `npm run seed:emulator`, `npm run build:emulator && node scripts/serve.mjs dist-emulator 5174`, `node test-ui/control.cjs` (24 pasos).
- Si cambia `firestore.rules`: el dueño debe publicarlas en la consola ANTES de subir el código que las usa (Cloudflare despliega al subir a `main`).
- Producción: `npm run build` exige la variable `FIREBASE_CONFIG` (JSON de la app web de `iskonex-control`); Cloudflare Workers Builds publica con `npx wrangler deploy`.

## Pendiente (fases)
1. Hecho: etapas y pagos. Falta: recordatorios de cobranza (aviso por correo o Telegram), reportes por mes y exportar.
2. Aplicar la licencia a cada hotel desde Control (segunda app de Firebase con el Google del dueño; requiere autorizar `control.iskonex.com` en la clave de API y en los dominios de Auth de cada hotel).
3. Scrum y Vértice aún no tienen bloqueo por licencia.
