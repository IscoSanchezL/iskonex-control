# ISKONEX Control · contexto permanente

Consola privada del dueño de ISKONEX (`control.iskonex.com`). Una sola plataforma para saber **quién es cada cliente y qué tiene contratado**: hoteles (Hotelex), empresas (Scrum), negocios (Vértice) y sitios web a la medida (Web), con su propietario, correo, teléfono, plan, vencimiento y estado de cobro. Más adelante: pagos, cobranza y aplicar licencias a cada hotel.

## Usuario y reglas de trabajo
- Francisco Javier «Isco» Sánchez, único usuario. Responde en español (Colombia), corto, explicando el porqué; no le des siempre la razón.
- **Control es solo suyo: no hay entorno de pruebas (QA) en la nube.** Las pruebas son con emuladores locales.
- Nunca pedir ni pegar secretos. La configuración web de Firebase es pública (la protección son las reglas).
- Antes de borrar, gastar, migrar datos o cambiar reglas de Firestore, pedir confirmación (él publica las reglas a mano en la consola).
- Privacidad: ningún dato personal real (correos, teléfonos) en el código ni en las pruebas.
- Nombre único en todo: **Control** (`control.iskonex.com`, proyecto Firebase `iskonex-control`, repositorio `iskonex-control`, Worker `iskonex-control`).

## Modelo
- `clientes/{id}`: quien paga (nombre, propietario, correo y teléfono del propietario, contacto, NIT, ciudad, notas, `active`).
- `instalaciones/{id}`: lo que un cliente tiene de un producto (`product` = hotelex | scrum | vertice | web, `stage` = prospecto | demo | activo | perdido (sin etapa = activo), nombre del hotel/empresa/negocio, plan, ciclo, precio, `valid_until`, `grace_days`, suspensión, dirección web, proyecto de Firebase). El producto y el cliente no cambian después de crear.
- `pagos/{id}`: historial inmutable. Registrar un pago escribe el pago Y renueva la instalación (`valid_until` = fin del periodo, `stage` = activo, último pago) en un solo lote atómico. Solo `activo` genera ingreso y cobranza; un prospecto o una demo no.
- Regla de pago (igual que Hotelex): se paga desde el **vencimiento original**; los días de gracia no se regalan. Solo la «reactivación» explícita, o el primer pago (sin vencimiento), cuenta desde hoy. Con transferencia o tarjeta la referencia es obligatoria.
- **Web (sitios para clientes, no es suscripción):** `price` = valor del proyecto, `paid_total` = lo abonado, saldo = price − paid_total. Pagos con `kind` = anticipo (valor manual) | abono | saldo (debe ser exactamente lo que falta), sin meses ni periodo; nunca generan MRR. Etapas: Cotización → En desarrollo (con el primer anticipo) → Entregado (con el saldo). Solo un sitio entregado con saldo cuenta como «por cobrar». Pago y `paid_total` se guardan en un lote atómico (`registrarPagoWeb`).
- **Entrega de una licencia de Hotelex:** `clientes` suma `owner_doc` (cédula del representante), `owner_role` (calidad) y `address`. `config/emisor` («Mi empresa», solo admin; la ciudad es obligatoria; `trade_name` = nombre comercial opcional, sale en el comprobante) guarda los datos de quien emite: están en Firestore, nunca en el código. Planes en `HOTELEX_PLANS` (`src/modelo.js`): start 10 hab./3 usuarios/$170.000, pro 20/5/$240.000, plus 30/10/$300.000, enterprise desde 31 hab. = $300.000 + $5.000 por cada habitación sobre 30 (más de 60 se negocia); incluye 1 usuario por cada 3 habitaciones (hacia arriba) y cada usuario adicional cuesta $15.000 (`usuariosEnterprise`, `PRECIO_USUARIO_EXTRA`); mismo cálculo que Hotelex `core/license.js`. Plan anual = 10 mensualidades (cubre 12 meses; `MESES_COBRADOS_ANUAL`), el precio se rellena solo al elegir el ciclo. Al elegir plan se rellenan `max_rooms`, `max_users`, `modules` (fnb, compras, minibar, conciliacion, correo), `starts` y precio (editables). «Ficha de licencia» (`src/ficha.js`) genera `HXLIC1.` + base64 UTF-8 del JSON, validado como lo valida Hotelex, y se ofrece de nuevo tras cada pago. «Generar contrato» (`src/contrato.js`) rellena `docs/plantilla-contrato-hotelex.md` (incrustada en el build; el texto legal no se toca, solo variables y bloques `[[SI …]]`), valida que no falten datos, toma el consecutivo `CTR-AAAA-NNN` en una transacción (`contadores/contrato-AAAA`) y guarda el contrato inmutable en `contratos/`. `delivery` en la instalación es la lista de entrega (10 puntos con fecha). El comprobante de pago (`src/comprobante.js`, títulos y leyendas en un solo lugar: `src/textos.js`) se genera desde un pago ya registrado, con consecutivo `CP-AAAA-NNN` (`contadores/comprobante-AAAA`), inmutable en `comprobantes/{id del pago}` (uno por pago). Lleva emisor con «No responsable de IVA» y pie «No responsable de IVA. No es factura electrónica de venta». No hay cuenta de cobro. **El documento definitivo lo define el contador del dueño.**
- `admins/{correo}`: se crea **a mano en la consola de Firebase**; ninguna pantalla puede crearlo.
- Nada se borra: se desactiva (`active=false`). Reglas en `firestore.rules`; lógica pura en `src/modelo.js`.
- Estados de cobro: vigente, vence pronto (≤ 7 días), en gracia, vencida y bloqueada, suspendida, sin vencimiento, inactiva.

## Seguridad
- Entra solo una cuenta de **Google con correo verificado** que tenga su documento en `admins/`. Cualquier otra se desconecta con un aviso.
- Cabeceras estrictas y `noindex` (`scripts/build.mjs`).

## Comandos
- `npm test` (modelo, contrato, ficha y comprobante, 46) · `npm run test:emulator` (reglas, 155) · interfaz: `npm run emulators`, `npm run seed:emulator` (resembrar antes de cada corrida), `npm run build:emulator && node scripts/serve.mjs dist-emulator 5174`, `node test-ui/control.cjs` (42 pasos).
- Si cambia `firestore.rules`: el dueño debe publicarlas en la consola ANTES de subir el código que las usa (Cloudflare despliega al subir a `main`).
- Producción: `npm run build` exige la variable `FIREBASE_CONFIG` (JSON de la app web de `iskonex-control`); Cloudflare Workers Builds publica con `npx wrangler deploy`.

## Pendiente (fases)
1. Hecho: etapas y pagos; botón «Recordar» (WhatsApp/correo) en «Para cobrar»; aviso diario por Telegram al dueño (`worker-avisos/`, Worker aparte con cron, sin ruta pública; secretos `GOOGLE_SERVICE_ACCOUNT` de solo lectura, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` los pone el dueño con `wrangler secret put`). Reportes por mes (página Pagos, con selector de mes) y exportación a CSV (pagos del mes y cartera) hechos.
2. Licencia por hotel desde Control: hecha (sección «Licencias»; `src/licencia.js` usa una segunda app de Firebase con el Google del dueño; la ficha del hotel guarda `firebase_config`; Hotelex lee `license/current`). Escribe en `license/current` el MISMO documento que usa Hotelex (`core/license.js`: topes, módulos, `lock_from`, precio…), validado antes de enviar. Hotelex solo deja cambiarla al rol `admin` del hotel (no hay `license_admins`). Requiere en cada hotel: las reglas de licencias de Hotelex publicadas, tu cuenta de Google como admin del hotel (`users/{uid}`), y `control.iskonex.com` autorizado en la clave de API y en los dominios de Auth.
3. Scrum y Vértice aún no tienen bloqueo por licencia.
