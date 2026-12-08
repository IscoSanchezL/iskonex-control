// Comprobante de pago con consecutivo CP-AAAA-NNN. Funciones puras (sin Firebase): las usan la pantalla y las pruebas.
// Se genera desde un pago YA registrado. No es factura electrónica ni cuenta de cobro. Los textos están en src/textos.js.
import { PRODUCTS, HOTELEX_PLANS, METHODS, WEB_KINDS, cop, today } from './modelo.js';
import { fechaCorta } from './contrato.js';
import { TEXTOS } from './textos.js';
import { esc } from './ui.js';

/** Lo que falta para generar el comprobante (lista vacía = listo). */
export function faltantesComprobante(emisor, cliente, pago) {
  const f = [], falta = (ok, t) => { if (!ok) f.push(t); };
  const e = emisor || {}, c = cliente || {};
  for (const [k, t] of [['name', 'nombre'], ['doc', 'cédula'], ['city', 'ciudad'], ['email', 'correo'], ['phone', 'teléfono']]) falta(String(e[k] || '').trim(), `Mi empresa: ${t}`);
  falta(String(c.name || '').trim(), 'Cliente: nombre'); falta(String(c.tax_id || '').trim(), 'Cliente: NIT o documento');
  falta(pago && pago.id, 'El pago debe estar registrado');
  return f;
}

const planNombre = (inst) => (inst.product === 'hotelex' ? HOTELEX_PLANS[inst.plan]?.name : PRODUCTS[inst.product]?.plans.find(([k]) => k === inst.plan)?.[1]) || inst.plan;
const conceptoDe = (pago, inst) => {
  const p = PRODUCTS[inst.product]?.name || inst.product;
  return pago.kind ? `Sitio web ${p} · plan ${planNombre(inst)} · ${WEB_KINDS[pago.kind] || pago.kind} · ${inst.name}` : `Licencia ${p} · plan ${planNombre(inst)} · ${inst.name}`;
};

/** Instantánea del comprobante: es lo que se guarda (inmutable) y lo que se imprime. Incluye las leyendas vigentes al emitirlo. */
export function armarComprobante({ pago, inst, cliente, emisor, numero, emitido = today() }) {
  const T = TEXTOS.comprobante;
  return {
    titulo: T.titulo, numero, emitido,
    emisor: { nombre: emisor.name, ...(emisor.trade_name ? { comercial: emisor.trade_name } : {}), cedula: emisor.doc, ciudad: emisor.city, correo: emisor.email, telefono: emisor.phone }, leyenda_emisor: T.leyendaEmisor,
    cliente: { nombre: cliente.name, nit: cliente.tax_id },
    concepto: conceptoDe(pago, inst),
    periodo: pago.period_from ? `${fechaCorta(pago.period_from)} al ${fechaCorta(pago.period_to)} (${pago.months} ${pago.months === 1 ? 'mes' : 'meses'})` : T.sinPeriodo,
    valor: pago.amount, valor_texto: `${cop(pago.amount)} COP`, valor_nota: T.valorNota,
    medio: METHODS[pago.method] || pago.method, referencia: pago.reference || '', fecha_pago: pago.date, pie: T.pie,
  };
}

/** Hoja del comprobante a partir de la instantánea guardada. */
export function comprobanteHtml(d) {
  const L = TEXTOS.comprobante.etiquetas, fila = (k, v) => `<tr><th>${esc(k)}</th><td>${esc(v) || '&nbsp;'}</td></tr>`;
  return `<h1>${esc(d.titulo)}</h1><p class="aviso"><b>${esc(d.numero)}</b></p>
    <table><tbody>${fila(L.emisor, d.emisor.nombre)}${d.emisor.comercial ? fila(L.comercial, d.emisor.comercial) : ''}${fila(L.cedula, d.emisor.cedula)}${fila(L.ciudad, d.emisor.ciudad)}${fila(L.correo, d.emisor.correo)}${fila(L.telefono, d.emisor.telefono)}</tbody></table>
    <p class="leyenda"><b>${esc(d.leyenda_emisor)}</b></p>
    <table><tbody>${fila(L.cliente, d.cliente.nombre)}${fila(L.nit, d.cliente.nit)}${fila(L.concepto, d.concepto)}${fila(L.periodo, d.periodo)}
    ${fila(L.valor, `${d.valor_texto} (${d.valor_nota})`)}${fila(L.medio, d.medio)}${fila(L.referencia, d.referencia)}${fila(L.fecha, fechaCorta(d.fecha_pago))}${fila(L.emitido, fechaCorta(d.emitido))}</tbody></table>
    <p class="pie"><b>${esc(d.pie)}</b></p>`;
}
