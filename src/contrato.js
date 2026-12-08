// Contrato de licencia de Hotelex y comprobante de pago: funciones puras (sin Firebase) que usan la pantalla y las pruebas.
// El texto legal vive en docs/plantilla-contrato-hotelex.md y NO se modifica aquí: solo se reemplazan variables y se resuelven los bloques [[SI …]].
import { HOTELEX_PLANS, MODULES, MODULE_KEYS, METHODS, cop, today, isIso } from './modelo.js';
import { esc } from './ui.js';

/* ---------- números y fechas en letras ---------- */
const UN = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
  'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DEC = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CEN = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
const menosMil = (n) => {
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100), r = n % 100, out = [];
  if (c) out.push(CEN[c]);
  if (r) out.push(r < 30 ? UN[r] : DEC[Math.floor(r / 10)] + (r % 10 ? ` y ${UN[r % 10]}` : ''));
  return out.join(' ');
};
const apocope = (t) => t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
/** Entero en letras (0 a 999 999 999 999). Antes de «mil» y «millones» el «uno» pierde la «o» (veintiún mil, treinta y un millones). */
export function letras(n) {
  n = Math.floor(Number(n));
  if (!Number.isFinite(n) || n < 0 || n > 999999999999) throw new Error('Número fuera de rango.');
  if (n === 0) return 'cero';
  const mm = Math.floor(n / 1e9), m = Math.floor((n % 1e9) / 1e6), k = Math.floor((n % 1e6) / 1000), u = n % 1000, p = [];
  if (mm) p.push(mm === 1 ? 'mil' : `${apocope(menosMil(mm))} mil`);
  if (m) p.push(m === 1 && !mm ? 'un millón' : `${apocope(menosMil(m))} millones`); else if (mm) p.push('millones');
  if (k) p.push(k === 1 ? 'mil' : `${apocope(menosMil(k))} mil`);
  if (u) p.push(menosMil(u));
  return p.join(' ').replace(/\s+/g, ' ').trim();
}
/** «doscientos cuarenta mil pesos colombianos» (con «de» en millones exactos). */
export const valorLetras = (n) => { const v = Math.round(Number(n)); return `${letras(v)}${v >= 1e6 && v % 1e6 === 0 ? ' de' : ''} pesos colombianos`; };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const partesFecha = (iso) => { if (!isIso(iso)) throw new Error('Fecha inválida.'); const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };
/** «8 de diciembre de 2026». */
export const fechaCorta = (iso) => { const { y, m, d } = partesFecha(iso); return `${d} de ${MESES[m - 1]} de ${y}`; };
/** «ocho (8) de diciembre de dos mil veintiséis (2026)»; el día 1 es «primero (1)». */
export const fechaLetras = (iso) => { const { y, m, d } = partesFecha(iso); return `${d === 1 ? 'primero' : letras(d)} (${d}) de ${MESES[m - 1]} de ${letras(y)} (${y})`; };

/* ---------- variables del contrato ---------- */
const limpio = (v) => String(v ?? '').replace(/[|*<>]/g, ' ').replace(/\[\[|\]\]|\{\{|\}\}/g, ' ').replace(/\s+/g, ' ').trim();
const num = (n) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(n) || 0);

/** Datos que faltan para generar el contrato, con el lugar donde se completan. Lista vacía = listo. */
export function datosFaltantes(emisor, cliente, inst) {
  const f = [], falta = (ok, t) => { if (!ok) f.push(t); };
  const e = emisor || {}, c = cliente || {}, i = inst || {};
  for (const [k, t] of [['name', 'nombre'], ['doc', 'cédula'], ['city', 'ciudad'], ['address', 'dirección'], ['email', 'correo'], ['phone', 'teléfono']]) falta(String(e[k] || '').trim(), `Mi empresa: ${t}`);
  for (const [k, t] of [['name', 'nombre'], ['tax_id', 'NIT o documento'], ['city', 'ciudad'], ['address', 'dirección'], ['owner_name', 'nombre del representante'], ['owner_doc', 'cédula del representante'], ['owner_role', 'calidad del representante']]) falta(String(c[k] || '').trim(), `Cliente: ${t}`);
  falta(String(c.email || c.owner_email || '').trim(), 'Cliente: correo (de contacto o del propietario)');
  falta(String(c.phone || c.owner_phone || '').trim(), 'Cliente: teléfono (de contacto o del propietario)');
  falta(String(i.name || '').trim(), 'Hotel: nombre'); falta(String(i.domain || '').trim(), 'Hotel: dirección web');
  falta(i.plan in HOTELEX_PLANS, 'Hotel: plan (start, pro, plus o enterprise)');
  falta(Number.isInteger(i.max_rooms), 'Hotel: habitaciones'); falta(Number.isInteger(i.max_users), 'Hotel: usuarios');
  falta(Number(i.price) > 0, 'Hotel: precio'); falta(isIso(i.starts), 'Hotel: inicio de la licencia'); falta(isIso(i.valid_until), 'Hotel: vencimiento'); falta(Number.isInteger(i.grace_days), 'Hotel: días de gracia');
  return f;
}

/** Variables de la plantilla. `puesta` = valor opcional de la puesta a punto. */
export function variablesContrato({ emisor, cliente, inst, numero, fecha = today(), puesta = 0 }) {
  const mods = inst.modules || {};
  const incl = MODULE_KEYS.filter((k) => mods[k] === true).map((k) => MODULES[k]), no = MODULE_KEYS.filter((k) => mods[k] !== true).map((k) => MODULES[k]);
  const v = {
    CONTRATO_NUMERO: numero, FECHA: fechaCorta(fecha), FECHA_LETRAS: fechaLetras(fecha), CIUDAD_FIRMA: emisor.city,
    EMISOR_NOMBRE: emisor.name, EMISOR_DOC: emisor.doc, EMISOR_CIUDAD: emisor.city, EMISOR_DIRECCION: emisor.address, EMISOR_CORREO: emisor.email, EMISOR_TEL: emisor.phone,
    CLIENTE_NOMBRE: cliente.name, CLIENTE_NIT: cliente.tax_id, CLIENTE_CIUDAD: cliente.city, CLIENTE_DIRECCION: cliente.address, CLIENTE_CORREO: cliente.email || cliente.owner_email, CLIENTE_TEL: cliente.phone || cliente.owner_phone,
    REP_NOMBRE: cliente.owner_name, REP_DOC: cliente.owner_doc, REP_CALIDAD: cliente.owner_role,
    HOTEL_NOMBRE: inst.name, HOTEL_DOMINIO: inst.domain, PLAN: HOTELEX_PLANS[inst.plan]?.name || inst.plan, HABITACIONES: inst.max_rooms, USUARIOS: inst.max_users,
    MODULOS_INCLUIDOS: incl.length ? incl.join(', ') : 'Ninguno', MODULOS_NO_INCLUIDOS: no.length ? no.join(', ') : 'Ninguno',
    CICLO: inst.billing_cycle === 'annual' ? 'anual' : 'mensual', VALOR: num(inst.price), VALOR_LETRAS: valorLetras(inst.price),
    INICIO: fechaCorta(inst.starts), VENCIMIENTO: fechaCorta(inst.valid_until), GRACIA_DIAS: inst.grace_days,
    PUESTA_A_PUNTO: Number(puesta) > 0 ? num(puesta) : '',
  };
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, limpio(x)]));
}

/** Rellena la plantilla: quita el comentario inicial, resuelve [[SI VAR]]…[[/SI]] y reemplaza {{VAR}}. Una variable desconocida es un error (no sale un contrato a medias). */
export function rellenarPlantilla(plantilla, vars) {
  let t = String(plantilla).replace(/^\s*<!--[\s\S]*?-->\s*/, '');
  t = t.replace(/\[\[SI ([A-Z_]+)\]\]([\s\S]*?)\[\[\/SI\]\]/g, (_, k, cuerpo) => (vars[k] ? cuerpo : ''));
  t = t.replace(/\{\{([A-Z_]+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`La plantilla usa una variable desconocida: ${k}.`); return vars[k]; });
  if (/\{\{|\[\[/.test(t)) throw new Error('La plantilla tiene marcas sin resolver.');
  return t.trim() + '\n';
}

/** Markdown de la plantilla → HTML limpio (títulos, negrillas, tablas, líneas). Todo se escapa antes. */
export function mdAHtml(md) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const out = [], lines = md.split('\n');
  for (let n = 0; n < lines.length; n++) {
    const l = lines[n];
    if (!l.trim()) continue;
    if (l.startsWith('|')) {
      const rows = []; while (n < lines.length && lines[n].startsWith('|')) rows.push(lines[n++]); n--;
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const [head, , ...body] = rows;
      out.push(`<table><thead><tr>${cells(head).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c) || '&nbsp;'}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    } else if (/^---+$/.test(l.trim())) out.push('<hr>');
    else if (l.startsWith('## ')) out.push(`<h2>${inline(l.slice(3))}</h2>`);
    else if (l.startsWith('# ')) out.push(`<h1>${inline(l.slice(2))}</h1>`);
    else out.push(`<p>${inline(l)}</p>`);
  }
  return out.join('\n');
}

/* ---------- comprobante de pago ---------- */
export const AVISO_COMPROBANTE = 'Comprobante de pago. No es factura electrónica';
/** Hoja del comprobante: cliente, concepto, periodo cubierto, valor, medio, referencia y fecha. */
export function comprobanteHtml(pago, inst, cliente, emisor) {
  const concepto = pago.kind ? ({ anticipo: 'Anticipo', abono: 'Abono', saldo: 'Saldo a la entrega' }[pago.kind] || pago.kind) : `Licencia ${inst?.product === 'hotelex' ? 'Hotelex' : ''}`.trim();
  const periodo = pago.period_from ? `${fechaCorta(pago.period_from)} al ${fechaCorta(pago.period_to)} (${pago.months} ${pago.months === 1 ? 'mes' : 'meses'})` : 'No aplica';
  const fila = (k, v) => `<tr><th>${esc(k)}</th><td>${esc(v) || '&nbsp;'}</td></tr>`;
  return `<h1>Comprobante de pago</h1><p class="aviso"><b>${esc(AVISO_COMPROBANTE)}</b></p>
    <table><tbody>${fila('Recibido de', cliente?.name || '')}${fila('NIT o documento', cliente?.tax_id || '')}${fila('Concepto', `${concepto} · ${inst?.name || ''}`)}${fila('Periodo cubierto', periodo)}
    ${fila('Valor', `${cop(pago.amount)} COP`)}${fila('Medio de pago', METHODS[pago.method] || pago.method)}${fila('Referencia', pago.reference || '')}${fila('Fecha del pago', fechaCorta(pago.date))}</tbody></table>
    <p>Emitido por ${esc(emisor?.name || 'ISKONEX')}${emisor?.doc ? `, C.C. ${esc(emisor.doc)}` : ''} (ISKONEX)${emisor?.city ? `, ${esc(emisor.city)}` : ''}.</p>
    <p class="muted">Documento interno de control. El documento definitivo lo define el contador del emisor.</p>`;
}
