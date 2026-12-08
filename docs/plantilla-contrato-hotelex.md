<!--
PLANTILLA DEL CONTRATO DE LICENCIA DE USO DE HOTELEX (ISKONEX Control la rellena sola).
Variables: {{NOMBRE}} se reemplaza por el dato; los bloques «[[SI cond]] … [[/SI]]» se incluyen solo si se cumple la condición.
Emisor (configuración de Control): EMISOR_NOMBRE, EMISOR_DOC, EMISOR_CIUDAD, EMISOR_DIRECCION, EMISOR_CORREO, EMISOR_TEL.
Cliente (ficha del cliente): CLIENTE_NOMBRE, CLIENTE_NIT, CLIENTE_CIUDAD, CLIENTE_DIRECCION, CLIENTE_CORREO, CLIENTE_TEL, REP_NOMBRE, REP_DOC, REP_CALIDAD.
Licencia (instalación): HOTEL_NOMBRE, HOTEL_DOMINIO, PLAN, HABITACIONES, USUARIOS, MODULOS_INCLUIDOS, MODULOS_NO_INCLUIDOS, CICLO, VALOR, VALOR_LETRAS, INICIO, VENCIMIENTO, GRACIA_DIAS.
Contrato: CONTRATO_NUMERO, FECHA, FECHA_LETRAS, CIUDAD_FIRMA, PUESTA_A_PUNTO (opcional, valor en pesos).
-->

# CONTRATO DE LICENCIA DE USO DE SOFTWARE EN LA NUBE «HOTELEX»

**Contrato n.º {{CONTRATO_NUMERO}}**

En {{CIUDAD_FIRMA}}, a {{FECHA_LETRAS}}, entre:

**EL LICENCIANTE:** {{EMISOR_NOMBRE}}, mayor de edad, identificado con cédula de ciudadanía n.º {{EMISOR_DOC}}, quien actúa en nombre propio bajo el nombre comercial **ISKONEX**, con domicilio en {{EMISOR_CIUDAD}}, dirección {{EMISOR_DIRECCION}}, correo electrónico {{EMISOR_CORREO}} y teléfono {{EMISOR_TEL}}.

**EL LICENCIATARIO:** {{CLIENTE_NOMBRE}}, identificado con NIT o documento n.º {{CLIENTE_NIT}}, con domicilio en {{CLIENTE_CIUDAD}}, dirección {{CLIENTE_DIRECCION}}, correo electrónico {{CLIENTE_CORREO}} y teléfono {{CLIENTE_TEL}}, representado por {{REP_NOMBRE}}, identificado con cédula de ciudadanía n.º {{REP_DOC}}, en su calidad de {{REP_CALIDAD}}, quien declara tener facultades suficientes para obligarlo.

Han acordado el presente contrato, que se rige por las siguientes cláusulas:

## 1. Objeto
El Licenciante concede al Licenciatario una licencia **no exclusiva, intransferible y no sublicenciable** para usar el software **Hotelex** en la modalidad de servicio en la nube, para la operación del establecimiento **{{HOTEL_NOMBRE}}**, con las características, topes y módulos del **plan {{PLAN}}** descritos en el Anexo 1. El software no se entrega en copia: se accede a él por internet.

## 2. Alcance y exclusiones
2.1. La licencia comprende únicamente las funciones de los módulos indicados en el Anexo 1, además de las funciones básicas incluidas en todos los planes (reservas y disponibilidad, habitaciones y recepción, registro de huéspedes, ingreso y salida, pagos y caja, reportes, limpieza y mantenimiento, inventario, web pública de reservas, auditoría y copia de seguridad).
2.2. **No están incluidos**, salvo pacto escrito posterior: la facturación electrónica ante la DIAN, la conexión con plataformas de reservas externas (como Booking, Airbnb o Expedia), las pasarelas de pago en línea, la conexión con datáfonos y el reporte de registro de huéspedes ante autoridades.
2.3. El comprobante de pago que emite Hotelex es un documento interno del Licenciatario. **No es una factura electrónica y no tiene validez ante la DIAN.** El Licenciatario es el único responsable de cumplir sus obligaciones tributarias y de facturación, y de validarlas con su contador.
2.4. Los cambios o desarrollos a la medida se cotizan y se acuerdan por escrito aparte.

## 3. Valor y forma de pago
3.1. El valor de la licencia es de **{{VALOR}} pesos colombianos ({{VALOR_LETRAS}}) {{CICLO}}**, pagadero **por adelantado**, según el Anexo 1.
3.2. A la fecha de este contrato el Licenciante **no es responsable del impuesto sobre las ventas (IVA)**, por lo que el valor no lo incluye. Si esa condición cambia, el Licenciante lo informará por escrito y el IVA se aplicará desde el siguiente periodo de facturación.
3.3. El pago se hace por transferencia, efectivo o tarjeta, a los datos que el Licenciante informe por escrito. Con transferencia o tarjeta, el Licenciatario informará la referencia del pago. El Licenciante confirmará el pago por escrito.
3.4. **Cada pago extiende la vigencia a partir de la fecha de vencimiento anterior**, sin importar cuándo se pague; los días de gracia ya utilizados se descuentan del nuevo periodo. Si la licencia estuvo suspendida o bloqueada, el nuevo periodo puede contarse desde la fecha de reactivación, previo acuerdo de las partes.
3.5. En el plan anual se pagan diez (10) mensualidades por doce (12) meses de servicio, en un solo pago al inicio del periodo.
3.6. El Licenciante puede modificar el valor de la licencia avisando por escrito con al menos **treinta (30) días** de anticipación a la finalización del periodo pagado. El nuevo valor no se aplica a periodos ya pagados.
[[SI PUESTA_A_PUNTO]]3.7. **Puesta a punto.** El Licenciatario contrató la carga inicial de sus datos, con un valor único de **{{PUESTA_A_PUNTO}} pesos colombianos**, confirmado por escrito después de revisar la información entregada. Su alcance se limita a los datos recibidos del Licenciatario; el Licenciante no es responsable por errores o vacíos de los archivos que reciba.[[/SI]]

## 4. Vigencia, renovación y terminación
4.1. La licencia rige desde el **{{INICIO}}** hasta el **{{VENCIMIENTO}}** y **se renueva por periodos iguales con cada pago**. No hay permanencia mínima.
4.2. Cualquiera de las partes puede dar por terminado el contrato al finalizar el periodo pagado, sin penalidad, con aviso escrito de **quince (15) días** de anticipación. El valor de un periodo ya pagado no se reembolsa, salvo que la terminación se deba a un incumplimiento del Licenciante, caso en el cual se devolverá la parte proporcional no utilizada.
4.3. El Licenciante puede terminar el contrato de inmediato, con aviso escrito, si el Licenciatario usa el software de forma ilícita o contraria a este contrato, afecta la seguridad o el funcionamiento del servicio o de otros clientes, o comparte sus credenciales de acceso con terceros ajenos al establecimiento.
4.4. Al terminar el contrato, el Licenciatario conserva su derecho a **consultar y exportar sus datos durante treinta (30) días**. Vencido ese plazo, el Licenciante eliminará los datos del Licenciatario de los sistemas de producción y, a solicitud escrita, certificará la eliminación. Las copias de seguridad se eliminan dentro de su ciclo normal de rotación.

## 5. Mora, gracia y suspensión
5.1. Vencido el periodo pagado, el Licenciatario cuenta con **{{GRACIA_DIAS}} días de gracia** durante los cuales el servicio sigue funcionando con avisos de vencimiento.
5.2. Terminada la gracia sin pago, el servicio pasa a **modo de solo lectura**: el Licenciatario puede consultar y descargar su información, pero no registrar operaciones nuevas, y la web pública deja de recibir solicitudes de reserva. **El Licenciante no borra ni oculta información por falta de pago.**
5.3. El servicio se restablece al registrarse el pago, y cuando la suspensión fue manual, al levantarla el Licenciante.
5.4. El Licenciante puede suspender el servicio de inmediato, con aviso escrito y motivo, en los casos de la cláusula 4.3.

## 6. Obligaciones del Licenciante
6.1. Mantener el servicio disponible con esfuerzo razonable, aplicar las actualizaciones y las copias de seguridad previstas, y prestar soporte por correo electrónico, en días hábiles, dentro de los canales informados en la cotización del plan.
6.2. Aplicar medidas razonables de seguridad: acceso con cuenta de Google de cada persona, roles por cargo, reglas de acceso a la base de datos, aislamiento de los datos de cada establecimiento en su propia base de datos y registro de auditoría.
6.3. Informar al Licenciatario, sin demora injustificada y dentro de las setenta y dos (72) horas siguientes a conocerlo, cualquier incidente de seguridad que afecte sus datos personales.

## 7. Obligaciones del Licenciatario
7.1. Usar el software solo para la operación de su establecimiento y de forma lícita.
7.2. Mantener la confidencialidad de las credenciales, designar y dar de baja a su personal, y responder por las acciones realizadas con las cuentas de su personal.
7.3. No copiar, descompilar, aplicar ingeniería inversa, revender, sublicenciar ni ofrecer el software a terceros, ni intentar eludir los topes, módulos o controles de la licencia.
7.4. Respetar los topes de habitaciones y usuarios del plan contratado. Para ampliarlos debe cambiar de plan o acordar un plan a medida.
7.5. Obtener de sus huéspedes y de su personal las autorizaciones que la ley exija para el tratamiento de sus datos personales y mantener su propia política de tratamiento.
7.6. Pagar oportunamente el valor de la licencia.

## 8. Propiedad intelectual
8.1. El software Hotelex, su código, diseño, marcas, logos, documentación y mejoras son y seguirán siendo de propiedad del Licenciante. Este contrato no transfiere ningún derecho de propiedad, solo el derecho de uso aquí descrito.
8.2. Los datos que el Licenciatario registra en el software (reservas, huéspedes, cuentas, inventarios, tarifas y demás información de su operación) **son del Licenciatario**, quien puede exportarlos cuando lo requiera.
8.3. El Licenciatario autoriza al Licenciante a usar su nombre y logo únicamente para identificarlo como cliente, salvo que lo rechace por escrito.

## 9. Protección de datos personales
9.1. Para los datos personales de los huéspedes, del personal y de terceros que el Licenciatario registra en Hotelex, el **Licenciatario actúa como responsable del tratamiento** y el **Licenciante como encargado**, en los términos de la Ley 1581 de 2012 y sus normas reglamentarias.
9.2. El Licenciante tratará esos datos **únicamente** para prestar el servicio contratado y siguiendo las instrucciones del Licenciatario; no los venderá, cederá ni usará para fines propios.
9.3. El Licenciante mantendrá la confidencialidad de los datos, aplicará las medidas de seguridad de la cláusula 6.2, permitirá al Licenciatario ejercer los derechos de los titulares (consulta, actualización, rectificación y supresión) por medio de las funciones del software o de solicitud escrita, y eliminará los datos al terminar el contrato según la cláusula 4.4.
9.4. El Licenciatario autoriza que el Licenciante utilice proveedores de infraestructura en la nube (entre ellos servicios de Google Firebase y Cloudflare, y de envío de correo electrónico), cuyos servidores pueden estar fuera de Colombia, lo que implica una transmisión de datos al exterior para la prestación del servicio. El Licenciante exigirá a esos proveedores condiciones de confidencialidad y seguridad adecuadas.
9.5. El Licenciatario declara que cuenta con la autorización de los titulares para ese tratamiento y mantendrá indemne al Licenciante por reclamaciones derivadas de la falta de dicha autorización.

## 10. Confidencialidad
Cada parte mantendrá en reserva la información no pública de la otra que conozca por este contrato (incluida la información comercial, de precios y de seguridad) y la usará solo para cumplirlo. La obligación subsiste dos (2) años después de terminado el contrato y no aplica a la información que sea pública, deba divulgarse por orden de autoridad competente o ya fuera conocida legítimamente.

## 11. Disponibilidad y limitación de responsabilidad
11.1. El servicio se presta por internet y depende de proveedores de infraestructura (como Google y Cloudflare) y de la conexión del Licenciatario. El Licenciante **no garantiza disponibilidad ininterrumpida** y puede realizar mantenimientos, procurando avisar con anticipación cuando sean previsibles.
11.2. El Licenciante responde por los daños directos que cause por su incumplimiento. **Su responsabilidad total frente al Licenciatario, por cualquier causa, no excederá el valor pagado por el Licenciatario en los tres (3) meses anteriores al hecho que originó el reclamo.** Esta limitación no aplica en caso de dolo o culpa grave del Licenciante, ni a obligaciones que la ley no permita limitar.
11.3. El Licenciante no responde por lucro cesante, pérdida de reservas o de ingresos, daños indirectos o consecuenciales, ni por decisiones tributarias, contables o comerciales que el Licenciatario tome con base en la información del software.
11.4. Ninguna parte responde por incumplimientos causados por fuerza mayor o caso fortuito, incluidas fallas generales de internet o de los proveedores de infraestructura que no dependan de ella.

## 12. Cesión
Ninguna de las partes puede ceder este contrato, total o parcialmente, sin el consentimiento escrito de la otra.

## 13. Notificaciones
Las comunicaciones entre las partes se harán por escrito a los correos electrónicos indicados en este contrato, que se tendrán por recibidos al día hábil siguiente de su envío. Cualquier cambio de dirección se informará por el mismo medio.

## 14. Ley aplicable y solución de controversias
14.1. Este contrato se rige por las leyes de la República de Colombia.
14.2. Las partes intentarán resolver cualquier diferencia mediante negociación directa durante treinta (30) días calendario desde el aviso escrito de la diferencia. Si no hay acuerdo, podrán acudir a la conciliación en un centro de conciliación de {{CIUDAD_FIRMA}} y, agotada esta, a los jueces competentes de la jurisdicción ordinaria.

## 15. Disposiciones finales
15.1. Este contrato y su Anexo 1 son el acuerdo completo entre las partes sobre su objeto y reemplazan cualquier propuesta o conversación anterior, salvo la cotización que se menciona en el Anexo 1 en lo que no lo contradiga. Si hay diferencias, prevalece este contrato.
15.2. Toda modificación debe constar por escrito y estar firmada o aceptada por ambas partes.
15.3. Si alguna cláusula resulta inválida, las demás siguen vigentes.
15.4. Las partes aceptan que este contrato pueda firmarse física o electrónicamente y que los mensajes de datos y las firmas electrónicas tienen plena validez, conforme a la Ley 527 de 1999.

En constancia, se firma en dos ejemplares del mismo tenor en {{CIUDAD_FIRMA}}, el {{FECHA}}.

| EL LICENCIANTE | EL LICENCIATARIO |
|---|---|
| | |
| ______________________________ | ______________________________ |
| {{EMISOR_NOMBRE}} | {{REP_NOMBRE}} |
| C.C. {{EMISOR_DOC}} | C.C. {{REP_DOC}} |
| ISKONEX | {{CLIENTE_NOMBRE}} · NIT {{CLIENTE_NIT}} |

---

## ANEXO 1 · Condiciones de la licencia

| Concepto | Detalle |
|---|---|
| Establecimiento | {{HOTEL_NOMBRE}} |
| Dirección web del servicio | {{HOTEL_DOMINIO}} |
| Plan | {{PLAN}} |
| Habitaciones (tope) | {{HABITACIONES}} |
| Usuarios del personal (tope) | {{USUARIOS}} |
| Módulos incluidos | {{MODULOS_INCLUIDOS}} |
| Módulos no incluidos | {{MODULOS_NO_INCLUIDOS}} |
| Ciclo de pago | {{CICLO}} |
| Valor por ciclo | {{VALOR}} COP (sin IVA) |
| Inicio de la licencia | {{INICIO}} |
| Vencimiento del periodo pagado | {{VENCIMIENTO}} |
| Días de gracia | {{GRACIA_DIAS}} |
