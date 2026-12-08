// ISKONEX Control · una sola consola para todos los clientes e instalaciones (Hotelex, Scrum, Vértice).
import { auth, EMULATOR, loginGoogle, loginEmulador, signOut, onAuthStateChanged } from './firebase.js';
import { leerLicenciaHotel, aplicarLicenciaHotel } from './licencia.js';
import PLANTILLA from '../docs/plantilla-contrato-hotelex.md';
import { mostrarHoja } from './hoja.js';
import { fichaDe } from './ficha.js';
import { datosFaltantes, variablesContrato, rellenarPlantilla, mdAHtml } from './contrato.js';
import { faltantesComprobante, armarComprobante, comprobanteHtml } from './comprobante.js';
import { PREFIJO_COMPROBANTE } from './textos.js';
import { esAdmin, cargarTodo, guardarCliente, guardarInstalacion, pagosDe, pagosDelMes, guardarEmisor, generarContrato, contratosDe, leerComprobante, generarComprobante, registrarPago, registrarPagoWeb } from './data.js';
import { PRODUCTS, PRODUCT_KEYS, CYCLES, STAGES, METHODS, DEFAULT_GRACE, estado, needsCollection, isLive, resumen, cop, today, cleanCliente, cleanInstalacion, cleanPago, cleanPagoWeb, cleanEmisor, HOTELEX_PLANS, MODULES, MODULE_KEYS, DELIVERY, planDefaults, mensajeCobro, resumenMes, aCsv, filasPagos, filasCartera, isMonth, sincronia, SINCRONIA, stageLabel, stageOptions, saldoWeb, WEB_KINDS, suggestPayment, paymentBase, addMonths } from './modelo.js';
import { esc, $, $$, toast, modal, field, area, select, check, formData, badge, chip } from './ui.js';

const S = { emisor: null, pagoMap: {}, mes: '', lic: {}, user: null, clientes: [], instalaciones: [], pagos: null, q: '', etapa: '', menu: false, msg: '' };
const app = $('#app');
const cli = (id) => S.clientes.find((c) => c.id === id);
const route = () => { const h = location.hash.replace(/^#\/?/, '').split('/'); return h[0] === 'p' && PRODUCTS[h[1]] ? { page: 'p', p: h[1] } : { page: ['clientes', 'pagos', 'licencias', 'empresa'].includes(h[0]) ? h[0] : 'resumen' }; };

/* ---------- tema ---------- */
const theme = () => { try { return localStorage.getItem('control-theme'); } catch { return null; } };
const setTheme = (t) => { document.documentElement.dataset.theme = t; try { localStorage.setItem('control-theme', t); } catch { /* sin almacenamiento */ } };
if (theme()) document.documentElement.dataset.theme = theme();

/* ---------- entrada ---------- */
function renderLogin(msg = '') {
  app.innerHTML = `<div class="login"><div class="card">
    <div><img class="logo light" src="/img/logo.png" alt="ISKONEX"><img class="logo dark" src="/img/logo-blanco.png" alt="ISKONEX"></div>
    <h1>Control</h1><p class="muted">Consola privada de ISKONEX: clientes, productos y cobros.</p>
    ${msg ? `<div class="err" role="alert">${esc(msg)}</div>` : ''}
    <button class="btn primary" data-act="login">Entrar con Google</button></div></div>`;
}

onAuthStateChanged(auth, async (u) => {
  if (!u) { S.user = null; renderLogin(S.msg); S.msg = ''; return; }
  if (!(await esAdmin(u.email))) { S.msg = `La cuenta ${u.email} no está autorizada en Control.`; await signOut(auth); return; }
  S.user = u;
  try { Object.assign(S, await cargarTodo()); } catch (e) { S.msg = 'No se pudieron cargar los datos: ' + (e.message || e); await signOut(auth); return; }
  if (!location.hash) location.hash = '#/resumen';
  render();
});
window.addEventListener('hashchange', () => { S.menu = false; S.q = ''; S.etapa = ''; if (S.user) render(); });
if (EMULATOR) window.__emuGoogleLogin = (email) => loginEmulador(email);

/* ---------- pantallas ---------- */
const instOf = (cid) => S.instalaciones.filter((i) => i.cliente_id === cid);
const count = (k) => S.instalaciones.filter((i) => i.product === k && isLive(estado(i))).length;

function nav(r) {
  const a = (href, on, inner, pc = '') => `<a href="${href}" class="${on ? 'on' : ''}" ${pc ? `style="--pc:${pc}"` : ''}>${inner}</a>`;
  return `<nav class="nav" aria-label="Principal">
    ${a('#/resumen', r.page === 'resumen', 'Resumen')}${a('#/clientes', r.page === 'clientes', `Clientes <span class="n">${S.clientes.filter((c) => c.active).length}</span>`)}${a('#/pagos', r.page === 'pagos', 'Pagos')}${a('#/licencias', r.page === 'licencias', 'Licencias')}${a('#/empresa', r.page === 'empresa', 'Mi empresa')}
    <div class="sec">Productos</div>
    ${PRODUCT_KEYS.map((k) => { const p = PRODUCTS[k]; return a(`#/p/${k}`, r.page === 'p' && r.p === k, `<span class="dot"></span>${p.name}<span class="n">${count(k)}</span>`, p.color); }).join('')}</nav>`;
}

function render() {
  if (!S.user) return;
  const r = route();
  const pc = r.page === 'p' ? PRODUCTS[r.p].color : 'var(--primary)';
  const body = r.page === 'resumen' ? vResumen() : r.page === 'clientes' ? vClientes() : r.page === 'pagos' ? vPagos() : r.page === 'licencias' ? vLicencias() : r.page === 'empresa' ? vEmpresa() : vProducto(r.p);
  if (r.page === 'pagos' && !S.pagos) cargarPagos();
  app.innerHTML = `<div class="shell" style="--pc:${pc}">
    <aside class="side${S.menu ? ' open' : ''}"><div class="brand"><img class="logo light" src="/img/logo.png" alt="ISKONEX"><img class="logo dark" src="/img/logo-blanco.png" alt="ISKONEX"><small>CONTROL</small></div>
      ${nav(r)}<div class="who"><div class="muted">${esc(S.user.email)}</div><button class="btn sm" data-act="theme">Tema</button> <button class="btn sm" data-act="logout">Salir</button></div></aside>
    <div class="main"><div class="top"><button class="btn menu-btn icon-btn" data-act="menu" aria-label="Menú">☰</button><h1>${esc(titulo(r))}</h1><span class="spacer"></span></div>
    <main class="content">${body}</main></div></div>`;
  const s = $('[data-q]'); if (s) { s.value = S.q; }
}
const titulo = (r) => (r.page === 'resumen' ? 'Resumen' : r.page === 'clientes' ? 'Clientes' : r.page === 'pagos' ? 'Pagos' : r.page === 'licencias' ? 'Licencias' : r.page === 'empresa' ? 'Mi empresa' : `${PRODUCTS[r.p].name}`);

function vResumen() {
  const R = resumen(S.instalaciones);
  const cobrar = S.instalaciones.map((i) => ({ i, e: estado(i) })).filter((x) => needsCollection(x.e)).sort((a, b) => (a.e.days ?? -999) - (b.e.days ?? -999));
  return `<div class="stack">
    <div class="grid g4">
      <div class="card stat"><span class="v">${R.all.active}</span><span class="l">Clientes que pagan</span></div>
      <div class="card stat"><span class="v">${cop(R.all.mrr)}</span><span class="l">Ingreso mensual recurrente</span></div>
      <div class="card stat"><span class="v">${R.all.due}</span><span class="l">Por vencer o en gracia</span></div>
      <div class="card stat"><span class="v">${R.all.locked}</span><span class="l">Bloqueadas o suspendidas</span></div></div>
    <div class="grid g4">${PRODUCT_KEYS.map((k) => { const p = PRODUCTS[k], r = R[k];
      return `<a class="card pcard" href="#/p/${k}" style="--pc:${p.color};color:inherit;text-decoration:none"><div class="head"><h2>${p.name}</h2><span class="spacer"></span><span class="muted">${esc(p.units)}</span></div>
        ${k === 'web'
        ? `<div class="row wrap"><div class="stat"><span class="v">${r.active}</span><span class="l">entregados</span></div><div class="spacer"></div><div class="stat right"><span class="v">${cop(r.receivable)}</span><span class="l">por cobrar</span></div></div>
        <p class="muted">${r.prospects} en cotización o desarrollo</p>`
        : `<div class="row wrap"><div class="stat"><span class="v">${r.active}</span><span class="l">activos</span></div><div class="spacer"></div><div class="stat right"><span class="v">${cop(r.mrr)}</span><span class="l">al mes</span></div></div>
        <p class="muted">${r.due} por vencer · ${r.locked} bloqueados · ${r.prospects} en prospecto o demo</p>`}</a>`; }).join('')}</div>
    <div class="card"><div class="head"><h2>Para cobrar</h2><span class="muted">Vencen en 7 días, están en gracia, bloqueadas, suspendidas o son sitios entregados con saldo</span></div>
      ${cobrar.length ? `<div class="table-wrap"><table class="rt"><thead><tr><th>Producto</th><th>Instalación</th><th>Cliente</th><th>Vence</th><th>Estado</th><th class="right">Precio</th></tr></thead><tbody>${cobrar.map(({ i, e }) => filaCobro(i, e)).join('')}</tbody></table></div>` : '<div class="empty">Nada por cobrar por ahora</div>'}</div></div>`;
}
/** Enlace de WhatsApp (o correo) con el recordatorio ya escrito; no envía nada solo. */
function recordatorio(i, c, e) {
  const msg = mensajeCobro(i, c, e); if (!msg) return '';
  const tel = String(c?.owner_phone || c?.phone || '').replace(/\D/g, '');
  const mail = c?.owner_email || c?.email || '';
  const href = tel ? `https://wa.me/${tel.length === 10 ? '57' + tel : tel}?text=${encodeURIComponent(msg)}` : mail ? `mailto:${mail}?subject=${encodeURIComponent('Recordatorio de pago · ISKONEX')}&body=${encodeURIComponent(msg)}` : '';
  return href ? `<br><a class="btn sm" href="${href}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Recordar</a>` : '';
}
function filaCobro(i, e) {
  const p = PRODUCTS[i.product], c = cli(i.cliente_id);
  return `<tr class="click" data-act="edit-inst" data-id="${i.id}"><td data-l="Producto">${chip(p)}</td><td data-l="${esc(p.unit)}"><b>${esc(i.name)}</b></td><td data-l="Cliente">${esc(c?.name || '—')}<br><small>${esc(c?.owner_phone || '')}</small></td><td data-l="Vence">${i.product === 'web' ? 'Saldo a la entrega' : esc(i.valid_until || '—')}</td><td data-l="Estado">${badge(e)}</td><td data-l="Precio" class="right">${i.product === 'web' ? cop(e.saldo) : cop(i.price)}${recordatorio(i, c, e)}</td></tr>`;
}

function vLicencias() {
  const hoteles = S.instalaciones.filter((i) => i.product === 'hotelex' && i.active);
  const fila = (i) => {
    const e = estado(i), c = cli(i.cliente_id), r = S.lic[i.id], sin = sincronia(i, r === undefined ? undefined : r);
    const sync = r === undefined ? '<span class="muted">Sin verificar</span>' : `<span class="badge b-${sin === 'ok' ? 'ok' : 'warn'}">${esc(SINCRONIA[sin])}</span>`;
    return `<tr><td data-l="Hotel"><b>${esc(i.name)}</b><br><small>${esc(i.domain || '')}</small></td><td data-l="Cliente">${esc(c?.name || '—')}</td><td data-l="Vence">${esc(i.valid_until || '—')}<br><small>gracia ${i.grace_days ?? DEFAULT_GRACE} días</small></td>
      <td data-l="Cobro">${badge(e)}</td><td data-l="En el hotel">${i.firebase_config ? sync : '<span class="badge b-warn">Falta la configuración de Firebase</span>'}</td>
      <td data-l="Acciones" class="right">${i.firebase_config ? `<button class="btn sm" data-act="lic-ver" data-id="${i.id}">Verificar</button> <button class="btn sm primary" data-act="lic-aplicar" data-id="${i.id}">Aplicar licencia</button>` : `<button class="btn sm" data-act="edit-inst" data-id="${i.id}">Abrir ficha</button>`}</td></tr>`;
  };
  return `<div class="card"><div class="head"><h2>Licencia de cada hotel</h2><span class="muted">Control escribe el vencimiento en el hotel; el panel del hotel se bloquea solo al terminar la gracia. «Verificar» y «Aplicar» piden entrar con su Google en el proyecto de ese hotel.</span></div>
    ${hoteles.length ? `<div class="table-wrap"><table class="rt"><thead><tr><th>Hotel</th><th>Cliente</th><th>Vence</th><th>Cobro</th><th>En el hotel</th><th></th></tr></thead><tbody>${hoteles.map(fila).join('')}</tbody></table></div>` : '<div class="empty">Aún no hay hoteles activos.</div>'}</div>`;
}
/** Datos de quien emite los contratos (se guardan en Firestore, config/emisor; no están en el código). */
function vEmpresa() {
  const v = S.emisor || {};
  return `<div class="card"><div class="head"><h2>Mi empresa</h2><span class="muted">Datos del licenciante que salen en cada contrato. Sin la ciudad no se genera ningún contrato.</span></div>
    <form class="form" id="f-empresa" novalidate>${field('Nombre completo *', 'name', v.name)}${field('Nombre comercial', 'trade_name', v.trade_name)}${field('Cédula *', 'doc', v.doc)}
    ${field('Ciudad *', 'city', v.city)}${field('Dirección', 'address', v.address)}${field('Correo', 'email', v.email, { type: 'email' })}${field('Teléfono', 'phone', v.phone, { type: 'tel' })}
    <div class="err full" hidden></div><div class="full"><button type="button" class="btn primary" data-act="save-empresa">Guardar</button></div></form></div>`;
}
function vClientes() {
  const q = S.q.trim().toLowerCase();
  const list = S.clientes.filter((c) => !q || [c.name, c.owner_name, c.owner_email, c.email, c.tax_id, ...instOf(c.id).map((i) => i.name)].join(' ').toLowerCase().includes(q));
  return `<div class="row wrap" style="margin-bottom:14px"><input class="search" data-q placeholder="Buscar cliente, dueño, correo o instalación…" aria-label="Buscar" value="${esc(S.q)}"><span class="spacer"></span><button class="btn primary" data-act="new-cli">+ Nuevo cliente</button></div>
    <div class="card"><div class="table-wrap" id="tabla-clientes">${tablaClientes(list)}</div></div>`;
}
function tablaClientes(list) {
  if (!list.length) return '<div class="empty">Sin clientes todavía. Cree el primero con «Nuevo cliente».</div>';
  return `<table class="rt"><thead><tr><th>Cliente</th><th>Propietario</th><th>Contacto</th><th>Productos</th></tr></thead><tbody>${list.map((c) => {
    const ins = instOf(c.id).filter((i) => i.active);
    return `<tr class="click" data-act="ficha" data-id="${c.id}"><td data-l="Cliente"><b>${esc(c.name)}</b>${c.active ? '' : ' <span class="badge">Inactivo</span>'}<br><small>${esc(c.city || '')}</small></td>
      <td data-l="Propietario">${esc(c.owner_name || '—')}<br><small>${esc(c.owner_email || '')}${c.owner_phone ? ' · ' + esc(c.owner_phone) : ''}</small></td>
      <td data-l="Contacto">${esc(c.email || '—')}<br><small>${esc(c.phone || '')}</small></td>
      <td data-l="Productos">${ins.length ? ins.map((i) => chip(PRODUCTS[i.product]).replace('</span>', ` · ${esc(i.name)}</span>`)).join(' ') : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody></table>`;
}

function vProducto(k) {
  const p = PRODUCTS[k], R = resumen(S.instalaciones)[k];
  const q = S.q.trim().toLowerCase();
  const list = S.instalaciones.filter((i) => i.product === k && filtraEtapa(i) && (!q || [i.name, i.domain, i.project, cli(i.cliente_id)?.name].join(' ').toLowerCase().includes(q)));
  return `<div class="pband"><div><h1>${p.name}</h1><p>${esc(p.hint)} · ${k === 'web' ? `${R.active} entregados · ${R.prospects} en cotización o desarrollo · ${cop(R.receivable)} por cobrar` : `${R.active} ${esc(p.units.toLowerCase())} que pagan · ${R.prospects} en prospecto o demo · ${cop(R.mrr)} al mes`}</p></div><span class="spacer"></span><button class="btn" data-act="new-inst" data-p="${k}">+ Nuevo ${esc(p.unit.toLowerCase())}</button></div>
    <div class="row wrap" style="margin-bottom:14px"><input class="search" data-q placeholder="Buscar ${esc(p.unit.toLowerCase())}, cliente o dirección…" aria-label="Buscar" value="${esc(S.q)}"><select data-etapa class="search" style="max-width:200px" aria-label="Etapa">${[['', 'Todas las etapas'], ...stageOptions(k)].map(([v, t]) => `<option value="${v}"${v === S.etapa ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    <div class="card"><div class="table-wrap" id="tabla-inst">${tablaInst(list, p)}</div></div>`;
}
const filtraEtapa = (i) => !S.etapa || (i.stage || 'activo') === S.etapa;
function tablaInst(list, p) {
  if (!list.length) return `<div class="empty">Sin ${esc(p.units.toLowerCase())} registrados.</div>`;
  if (p.key === 'web') return `<table class="rt"><thead><tr><th>Sitio</th><th>Cliente</th><th>Dirección</th><th class="right">Valor</th><th class="right">Pagado</th><th class="right">Saldo</th><th>Estado</th></tr></thead><tbody>${list.map((i) => {
    const e = estado(i), c = cli(i.cliente_id);
    return `<tr class="click" data-act="edit-inst" data-id="${i.id}"><td data-l="Sitio"><b>${esc(i.name)}</b></td><td data-l="Cliente">${esc(c?.name || '—')}<br><small>${esc(c?.owner_name || '')}</small></td><td data-l="Dirección">${esc(i.domain || '—')}</td>
      <td data-l="Valor" class="right">${cop(i.price)}</td><td data-l="Pagado" class="right">${cop(i.paid_total || 0)}</td><td data-l="Saldo" class="right">${cop(e.saldo)}</td><td data-l="Estado">${badge(e)}</td></tr>`; }).join('')}</tbody></table>`;
  return `<table class="rt"><thead><tr><th>${esc(p.unit)}</th><th>Cliente</th><th>Plan</th><th>Dirección / proyecto</th><th>Vence</th><th>Estado</th><th class="right">Precio</th></tr></thead><tbody>${list.map((i) => {
    const e = estado(i), c = cli(i.cliente_id);
    return `<tr class="click" data-act="edit-inst" data-id="${i.id}"><td data-l="${esc(p.unit)}"><b>${esc(i.name)}</b></td><td data-l="Cliente">${esc(c?.name || '—')}<br><small>${esc(c?.owner_name || '')}</small></td><td data-l="Plan">${esc(i.plan)}</td>
      <td data-l="Dirección">${esc(i.domain || '—')}<br><small>${esc(i.project || '')}</small></td><td data-l="Vence">${esc(i.valid_until || '—')}</td><td data-l="Estado">${badge(e)}</td><td data-l="Precio" class="right">${cop(i.price)}<br><small>${CYCLES[i.billing_cycle]}</small></td></tr>`; }).join('')}</tbody></table>`;
}

/* ---------- ventanas ---------- */
function fichaCliente(id) {
  const c = cli(id); if (!c) return;
  const ins = instOf(id);
  const kv = (k, v) => `<dt>${k}</dt><dd>${v ? esc(v) : '<span class="muted">—</span>'}</dd>`;
  const m = modal({ title: c.name, wide: true, body: `
    <dl class="kv">${kv('NIT / documento', c.tax_id)}${kv('Propietario', c.owner_name)}${kv('Correo propietario', c.owner_email)}${kv('Teléfono propietario', c.owner_phone)}${kv('Correo de contacto', c.email)}${kv('Teléfono de contacto', c.phone)}${kv('Ciudad', c.city)}${kv('Dirección', c.address)}${kv('Representante', c.owner_name)}${kv('Cédula del representante', c.owner_doc)}${kv('Calidad', c.owner_role)}${kv('Notas', c.notes)}</dl>
    <div class="card"><div class="head"><h3>Contratos generados</h3></div><div id="ctr-list"><p class="muted">Cargando…</p></div></div>
    ${PRODUCT_KEYS.map((k) => { const p = PRODUCTS[k], l = ins.filter((i) => i.product === k);
      return `<div class="card pcard" style="--pc:${p.color}"><div class="head"><h3>${p.name}</h3><span class="spacer"></span><button class="btn sm" data-new="${k}">+ ${esc(p.unit)}</button></div>
        ${l.length ? l.map((i) => `<div class="row wrap" style="padding:4px 0"><a href="#" data-edit="${i.id}"><b>${esc(i.name)}</b></a><span class="muted">${esc(i.plan)}</span><span class="spacer"></span>${badge(estado(i))}</div>`).join('') : `<span class="muted">Sin ${esc(p.units.toLowerCase())}.</span>`}</div>`; }).join('')}`,
    footer: '<button class="btn" data-edit-cli>Editar cliente</button>' });
  cargarContratos(m, id);
  m.el.addEventListener('click', (e) => {
    const vc = e.target.closest('[data-ctr]');
    if (vc) { const k = m.contratos?.find((x) => x.id === vc.dataset.ctr); if (k) mostrarHoja({ title: k.number, html: mdAHtml(k.text) }); return; }
    const n = e.target.closest('[data-new]'), ed = e.target.closest('[data-edit]');
    if (n) { m.close(); formInst({ product: n.dataset.new, cliente_id: id }); }
    else if (ed) { e.preventDefault(); m.close(); formInst(S.instalaciones.find((i) => i.id === ed.dataset.edit)); }
    else if (e.target.closest('[data-edit-cli]')) { m.close(); formCliente(c); }
  });
}

async function cargarContratos(m, id) {
  const box = $('#ctr-list', m.el); if (!box) return;
  try {
    m.contratos = await contratosDe(id);
    if (box.isConnected) box.innerHTML = m.contratos.length ? `<div class="table-wrap"><table class="rt"><thead><tr><th>Contrato</th><th>Hotel</th><th>Fecha</th><th></th></tr></thead><tbody>${m.contratos.map((k) => `<tr><td data-l="Contrato"><b>${esc(k.number)}</b></td><td data-l="Hotel">${esc(k.hotel_name)}</td><td data-l="Fecha">${esc(k.date)}</td><td class="right"><button class="btn sm" data-ctr="${k.id}">Ver o imprimir</button></td></tr>`).join('')}</tbody></table></div>` : '<span class="muted">Aún no hay contratos.</span>';
  } catch (e) { if (box.isConnected) box.innerHTML = `<div class="err">No se pudieron cargar los contratos: ${esc(e.message || e)}</div>`; }
}
function formCliente(c = null) {
  const v = c || { active: true };
  const m = modal({ title: c ? 'Editar cliente' : 'Nuevo cliente', body: `<form class="form" novalidate>
    ${field('Nombre del cliente (quien paga) *', 'name', v.name, { full: true })}${field('NIT o documento', 'tax_id', v.tax_id)}${field('Ciudad', 'city', v.city)}
    ${field('Dirección', 'address', v.address, { full: true })}
    ${field('Nombre del propietario o representante', 'owner_name', v.owner_name)}${field('Cédula del representante', 'owner_doc', v.owner_doc)}${field('Calidad (representante legal, propietario…)', 'owner_role', v.owner_role, { attrs: 'list="calidades"' })}<datalist id="calidades"><option value="representante legal"><option value="propietario"></datalist>${field('Correo del propietario', 'owner_email', v.owner_email, { type: 'email' })}${field('Teléfono del propietario', 'owner_phone', v.owner_phone, { type: 'tel' })}<span></span>
    ${field('Correo de contacto', 'email', v.email, { type: 'email' })}${field('Teléfono de contacto', 'phone', v.phone, { type: 'tel' })}
    ${area('Notas', 'notes', v.notes)}${c ? check('Cliente activo', 'active', v.active) : ''}<div class="err full" hidden></div></form>`,
    footer: '<button class="btn" data-x2>Cancelar</button><button class="btn primary" data-save>Guardar</button>' });
  $('[data-x2]', m.el).onclick = m.close;
  $('[data-save]', m.el).onclick = (ev) => enviar(ev.target, m, async () => {
    const o = formData(m.el); if (!c) o.active = true;
    const saved = await guardarCliente(cleanCliente(o), c);
    S.clientes = [...S.clientes.filter((x) => x.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    toast('Cliente guardado'); m.close(); render();
  });
}

/** Topes y módulos de la licencia de Hotelex (se rellenan al elegir el plan; todo editable). */
const bloqueLicencia = (v) => `<h3 class="full" style="margin:6px 0 0">Licencia de Hotelex</h3>
    ${field('Habitaciones (tope)', 'max_rooms', v.max_rooms, { type: 'number', attrs: 'min="1" max="1000" inputmode="numeric"' })}${field('Usuarios del personal (tope)', 'max_users', v.max_users, { type: 'number', attrs: 'min="1" max="500" inputmode="numeric"' })}
    ${field('Inicio de la licencia', 'starts', v.starts, { type: 'date' })}<span class="muted" style="align-self:end;font-size:.82rem">Enterprise: $300.000 hasta 30 habitaciones + $5.000 por cada una sobre 30. Más de 60 se negocia: el valor es solo de referencia.</span>
    <div class="full modgrid">${MODULE_KEYS.map((k) => check(MODULES[k], `mod_${k}`, v.modules?.[k] === true)).join('')}</div>`;
/** Lista de entrega: cada punto, con casilla y la fecha en que se cumplió. */
const bloqueEntrega = (v) => `<h3 class="full" style="margin:6px 0 0">Lista de entrega</h3>
    <div class="full entrega">${DELIVERY.map(([k, t]) => `<label class="chk"><input type="checkbox" name="dl_${k}"${v.delivery?.[k] ? ' checked' : ''}> ${esc(t)}</label><input type="date" name="dd_${k}" value="${esc(v.delivery?.[k] || '')}" aria-label="Fecha: ${esc(t)}">`).join('')}</div>`;

function formInst(i = null) {
  const nuevo = !i?.id; const p = PRODUCTS[i.product], web = p.key === 'web'; const v = { billing_cycle: 'monthly', grace_days: DEFAULT_GRACE, active: true, suspended: false, price: '', plan: p.plans[0][0], ...i, stage: i.stage || (nuevo ? 'prospecto' : 'activo') };
  const hx = p.key === 'hotelex', dflt = hx ? planDefaults(v.plan, v.max_rooms) : null;
  if (hx && dflt) { if (v.price === '' || v.price === undefined) v.price = dflt.price; v.max_rooms ??= dflt.max_rooms; v.max_users ??= dflt.max_users; v.modules ??= dflt.modules; }
  const activos = S.clientes.filter((c) => c.active || c.id === v.cliente_id);
  if (!activos.length) { toast('Primero cree un cliente.', true); return; }
  const m = modal({ title: nuevo ? `Nuevo ${p.unit.toLowerCase()} · ${p.name}` : `${p.unit}: ${v.name}`, wide: true, color: p.color, body: `<form class="form" novalidate>
    <datalist id="planes">${p.plans.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</datalist>
    ${nuevo ? select('Cliente *', 'cliente_id', [['', 'Elija…'], ...activos.map((c) => [c.id, c.name])], v.cliente_id, true) : `<div class="full muted">Cliente: <b>${esc(cli(v.cliente_id)?.name || '')}</b></div>`}
    ${field(`Nombre ${p.de} *`, 'name', v.name, { full: true })}
    ${select('Etapa', 'stage', stageOptions(p.key), v.stage)}<span class="muted" style="align-self:end;font-size:.82rem">${web ? 'Cotización → En desarrollo (con el anticipo) → Entregado (con el saldo).' : 'Solo «Activo» cuenta como ingreso y cobranza. Un pago lo pasa a Activo.'}</span>
    ${web ? `${field('Valor del proyecto (COP)', 'price', v.price, { type: 'number', attrs: 'min="0" step="1" inputmode="numeric"' })}<div class="muted" style="align-self:end">Pagado: <b>${cop(v.paid_total || 0)}</b> · Saldo: <b>${cop(saldoWeb(v))}</b></div>
    ${field('Dirección del sitio', 'domain', v.domain, { attrs: `placeholder="${esc(p.domainHint)}"` })}${field('Hosting o repositorio', 'project', v.project, { attrs: `placeholder="${esc(p.projectHint)}"` })}`
    : `${hx ? select('Plan', 'plan', [...Object.entries(HOTELEX_PLANS).map(([k, d]) => [k, d.name]), ...(v.plan in HOTELEX_PLANS ? [] : [[v.plan, v.plan]])], v.plan) : field('Plan', 'plan', v.plan, { list: 'planes' })}${select('Ciclo de cobro', 'billing_cycle', Object.entries(CYCLES), v.billing_cycle)}
    ${field('Precio (COP)', 'price', v.price, { type: 'number', attrs: 'min="0" step="1" inputmode="numeric"' })}${field('Vence el', 'valid_until', v.valid_until, { type: 'date' })}
    ${field('Días de gracia', 'grace_days', v.grace_days, { type: 'number', attrs: 'min="0" max="60"' })}${field('Dirección web', 'domain', v.domain, { attrs: `placeholder="${esc(p.domainHint)}"` })}
    ${field('Proyecto de Firebase', 'project', v.project, { attrs: `placeholder="${esc(p.projectHint)}"` })}<span></span>
    ${p.key === 'hotelex' ? area('Configuración web de Firebase del hotel (pública; la de la app web, no una clave privada)', 'firebase_config', v.firebase_config ? JSON.stringify(v.firebase_config, null, 2) : '') + bloqueLicencia(v) : ''}`}
    ${field(`Correo ${p.de}`, 'email', v.email, { type: 'email' })}${field(`Teléfono ${p.de}`, 'phone', v.phone, { type: 'tel' })}
    ${web ? '' : `${check('Suspendida (bloqueo manual)', 'suspended', v.suspended)}${field('Motivo de la suspensión', 'suspended_reason', v.suspended_reason, { full: true })}`}
    ${hx && !nuevo ? bloqueEntrega(v) : ''}
    ${area('Notas', 'notes', v.notes)}${nuevo ? '' : check(web ? 'Sitio activo' : 'Instalación activa', 'active', v.active)}<div class="err full" hidden></div></form>${nuevo ? '' : '<div id="hist"><h3>Pagos</h3><p class="muted">Cargando…</p></div>'}`,
    footer: `<button class="btn" data-x2>Cancelar</button>${nuevo || !hx ? '' : '<button class="btn" data-ficha>Ficha de licencia</button><button class="btn" data-contrato>Generar contrato</button>'}${nuevo ? '' : `<button class="btn" data-pay>${web ? 'Registrar anticipo o pago' : 'Registrar pago'}</button>`}<button class="btn primary" data-save style="--pc:${p.color}">Guardar</button>` });
  if (!nuevo) {
    cargarHistorial(m, i.id);
    $('[data-pay]', m.el).onclick = () => { m.close(); formPago(S.instalaciones.find((x) => x.id === i.id)); };
  }
  $('[data-x2]', m.el).onclick = m.close;
  if (!nuevo && hx) {
    const actual = () => S.instalaciones.find((x) => x.id === i.id);
    $('[data-ficha]', m.el).onclick = () => abrirFicha(actual());
    $('[data-contrato]', m.el).onclick = () => { m.close(); abrirContrato(actual()); };
  }
  if (hx) {
    const f = (n) => m.el.querySelector(`[name="${n}"]`);
    m.el.addEventListener('change', (e) => {
      if (e.target.name === 'billing_cycle') { // anual = 10 mensualidades (cubre 12 meses); el precio sigue siendo editable
        const d = planDefaults(f('plan').value, f('max_rooms').value, e.target.value, f('plan').value === 'enterprise' ? f('max_users').value : undefined); if (d) f('price').value = d.price;
      }
      if (e.target.name === 'plan') { // al elegir el plan se rellenan topes, módulos y precio (se pueden editar)
        const d = planDefaults(e.target.value, f('max_rooms').value, f('billing_cycle').value); if (!d) return;
        f('max_rooms').value = d.max_rooms; f('max_users').value = d.max_users; f('price').value = d.price;
        for (const k of MODULE_KEYS) f(`mod_${k}`).checked = d.modules[k];
      }
      if (e.target.name?.startsWith('dl_') && e.target.checked && !f(`dd_${e.target.name.slice(3)}`).value) f(`dd_${e.target.name.slice(3)}`).value = today();
      if (e.target.name?.startsWith('dd_')) f(`dl_${e.target.name.slice(3)}`).checked = !!e.target.value;
    });
    // Enterprise: al cambiar las habitaciones se proponen los usuarios incluidos (habitaciones ÷ 3, salvo que ya los haya escrito a mano) y el precio; al cambiar los usuarios, solo el precio.
    let usuariosAMano = false;
    f('max_users').addEventListener('input', () => { usuariosAMano = true; if (f('plan').value === 'enterprise') f('price').value = planDefaults('enterprise', f('max_rooms').value, f('billing_cycle').value, f('max_users').value)?.price ?? f('price').value; });
    f('max_rooms').addEventListener('input', () => {
      if (f('plan').value !== 'enterprise') return;
      const d = planDefaults('enterprise', f('max_rooms').value, f('billing_cycle').value, usuariosAMano ? f('max_users').value : undefined);
      if (!usuariosAMano) f('max_users').value = d.max_users;
      f('price').value = d.price;
    });
  }
  $('[data-save]', m.el).onclick = (ev) => enviar(ev.target, m, async () => {
    const o = formData(m.el); o.product = i.product;
    if (hx) { // módulos y lista de entrega salen de casillas sueltas
      o.modules = Object.fromEntries(MODULE_KEYS.map((k) => [k, o[`mod_${k}`] === true]));
      o.delivery = Object.fromEntries(DELIVERY.filter(([k]) => o[`dl_${k}`] || o[`dd_${k}`]).map(([k]) => [k, o[`dd_${k}`] || today()]));
    } if (!nuevo) o.cliente_id = v.cliente_id; else o.active = true;
    if (!web && o.stage === 'activo' && nuevo && !o.valid_until) throw new Error('Un cliente activo necesita fecha de vencimiento; si aún no paga, déjelo como prospecto o demostración y registre su primer pago.');
    const saved = await guardarInstalacion(cleanInstalacion(o), nuevo ? null : i);
    S.instalaciones = [...S.instalaciones.filter((x) => x.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    toast(`${p.unit} guardado`); m.close(); render();
  });
}

const filaPago = (x, conInst = false) => {
  S.pagoMap[x.id] = x;
  const i = S.instalaciones.find((y) => y.id === x.instalacion_id), c = cli(x.cliente_id), p = PRODUCTS[x.product];
  return `<tr><td data-l="Fecha">${esc(x.date)}</td>${conInst ? `<td data-l="Producto">${p ? chip(p) : ''}</td><td data-l="Instalación"><b>${esc(i?.name || '—')}</b><br><small>${esc(c?.name || '')}</small></td>` : ''}
    <td data-l="Valor" class="right">${cop(x.amount)}</td><td data-l="Medio">${esc(METHODS[x.method] || x.method)}${x.reference ? `<br><small>${esc(x.reference)}</small>` : ''}</td>
    <td data-l="Cubre">${x.kind ? `${esc(WEB_KINDS[x.kind] || x.kind)}${x.note ? `<br><small>${esc(x.note)}</small>` : ''}` : `${esc(x.period_from)} → ${esc(x.period_to)}<br><small>${x.months} mes(es)${x.restart ? ' · reactivación' : ''}</small>`}</td><td data-l="Registró"><small>${esc(x.by || '')}</small></td><td class="right"><button class="btn sm" data-comprobante="${x.id}">Comprobante</button></td></tr>`;
};
const tablaPagos = (list, conInst) => list.length
  ? `<div class="table-wrap"><table class="rt"><thead><tr><th>Fecha</th>${conInst ? '<th>Producto</th><th>Instalación</th>' : ''}<th class="right">Valor</th><th>Medio</th><th>Concepto</th><th>Registró</th><th></th></tr></thead><tbody>${list.map((x) => filaPago(x, conInst)).join('')}</tbody></table></div>`
  : '<div class="empty">Aún no hay pagos registrados.</div>';

async function cargarHistorial(m, id) {
  const box = $('#hist', m.el); if (!box) return;
  try { const l = await pagosDe(id); if (box.isConnected) box.innerHTML = `<h3 style="margin-bottom:8px">Pagos</h3>${tablaPagos(l, false)}`; }
  catch (e) { if (box.isConnected) box.innerHTML = `<h3>Pagos</h3><div class="err">No se pudo cargar el historial: ${esc(e.message || e)}</div>`; }
}
async function cargarPagos() {
  const mes = S.mes || today().slice(0, 7);
  try { S.pagos = await pagosDelMes(mes); S.mes = mes; } catch (e) { S.pagos = []; toast('No se pudieron cargar los pagos: ' + (e.message || e), true); }
  if (S.user && route().page === 'pagos') render();
}
function descargar(nombre, headers, rows) {
  const url = URL.createObjectURL(new Blob([aCsv(headers, rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function vPagos() {
  if (!S.pagos) return '<div class="empty">Cargando pagos…</div>';
  const mes = S.mes || today().slice(0, 7), R = resumenMes(S.pagos);
  return `<div class="stack">
    <div class="row wrap"><label class="f" style="max-width:200px">Mes<input type="month" data-mes value="${esc(mes)}" max="${esc(today().slice(0, 7))}"></label><span class="spacer"></span>
      <button class="btn" data-act="exp-pagos">Exportar pagos del mes (CSV)</button><button class="btn" data-act="exp-cartera">Exportar cartera (CSV)</button></div>
    <div class="grid g4">
    <div class="card stat"><span class="v">${cop(R.total)}</span><span class="l">Cobrado en el mes · ${R.count} pago(s)</span></div>
    ${PRODUCT_KEYS.map((k) => { const p = PRODUCTS[k]; return `<div class="card stat" style="--pc:${p.color};border-top:4px solid ${p.color}"><span class="v">${cop(R.producto[k])}</span><span class="l">${p.name}</span></div>`; }).join('')}</div>
    <div class="card"><div class="head"><h2>Por medio y concepto</h2></div><p class="muted" style="margin:0 0 6px">${Object.entries(R.metodo).map(([m, v]) => `${esc(METHODS[m] || m)}: <b>${cop(v)}</b>`).join(' · ') || 'Sin pagos'}</p>
      <p class="muted" style="margin:0">${Object.entries(R.concepto).map(([c, v]) => `${esc(c)}: <b>${cop(v)}</b>`).join(' · ')}</p></div>
    <div class="card"><div class="head"><h2>Pagos de ${esc(mes)}</h2><span class="muted">Un pago no se edita ni se borra.</span></div>${tablaPagos(S.pagos, true)}</div></div>`;
}

function formPagoWeb(i) {
  const p = PRODUCTS.web, saldo = saldoWeb(i), hoy = today(), primero = !(Number(i.paid_total) > 0);
  const m = modal({ title: `Pago del sitio · ${i.name}`, color: p.color, body: `<form class="form" novalidate>
    <div class="full muted">Valor del proyecto: <b>${cop(i.price)}</b> · pagado <b>${cop(i.paid_total || 0)}</b> · saldo <b>${cop(saldo)}</b></div>
    ${select('Concepto *', 'kind', Object.entries(WEB_KINDS), primero ? 'anticipo' : 'saldo')}${field('Fecha del pago *', 'date', hoy, { type: 'date' })}
    ${field('Valor recibido (COP) *', 'amount', primero ? '' : saldo, { type: 'number', attrs: 'min="1" step="1" inputmode="numeric"' })}${select('Medio de pago *', 'method', Object.entries(METHODS), 'transfer')}
    ${field('Referencia (obligatoria con transferencia o tarjeta)', 'reference', '', { full: true })}${field('Nota', 'note', '', { full: true })}
    <div class="note full">El anticipo es un valor manual. El saldo a la entrega debe ser exactamente lo que falta; si paga menos, registre un abono.</div><div class="err full" hidden></div></form>`,
    footer: '<button class="btn" data-x2>Cancelar</button><button class="btn primary" data-save>Registrar pago</button>' });
  $('[data-x2]', m.el).onclick = m.close;
  $('[data-save]', m.el).onclick = (ev) => enviar(ev.target, m, async () => {
    const pago = cleanPagoWeb(formData(m.el), i);
    const r = await registrarPagoWeb(i, pago, S.user.email);
    S.instalaciones = S.instalaciones.map((x) => (x.id === r.inst.id ? r.inst : x));
    S.pagos = null;
    toast('Pago registrado'); m.close(); render();
  });
}

function formPago(i) {
  if (i.product === 'web') return formPagoWeb(i);
  const p = PRODUCTS[i.product], sug = suggestPayment(i), hoy = today();
  const m = modal({ title: `Registrar pago · ${i.name}`, color: p.color, body: `<form class="form" novalidate>
    <div class="full muted">Vence hoy: <b>${esc(i.valid_until || 'sin fecha (primer pago)')}</b> · ${esc(CYCLES[i.billing_cycle])} · precio ${cop(i.price)}</div>
    ${field('Fecha del pago *', 'date', hoy, { type: 'date' })}${field('Meses que cubre *', 'months', sug.months, { type: 'number', attrs: 'min="1" max="24"' })}
    ${field('Valor recibido (COP) *', 'amount', sug.amount || '', { type: 'number', attrs: 'min="1" step="1" inputmode="numeric"' })}${select('Medio de pago *', 'method', Object.entries(METHODS), 'transfer')}
    ${field('Referencia (obligatoria con transferencia o tarjeta)', 'reference', '', { full: true })}
    ${i.valid_until ? check('Reactivación: contar desde hoy y no desde el vencimiento anterior (solo si el cliente estuvo suspendido o perdió el servicio)', 'restart', false) : ''}
    ${field('Nota', 'note', '', { full: true })}
    <div class="note full" id="prev"></div><div class="err full" hidden></div></form>`,
    footer: '<button class="btn" data-x2>Cancelar</button><button class="btn primary" data-save>Registrar pago</button>' });
  const prev = () => {
    const o = formData(m.el); const meses = Number(o.months);
    const base = paymentBase(i, hoy, { restart: !!o.restart });
    $('#prev', m.el).textContent = Number.isInteger(meses) && meses >= 1 && meses <= 24 ? `Cubre desde ${base} hasta ${addMonths(base, meses)}. Estado resultante: Activo.` : 'Escriba los meses (1 a 24).';
  };
  m.el.addEventListener('input', prev); m.el.addEventListener('change', prev); prev();
  $('[data-x2]', m.el).onclick = m.close;
  $('[data-save]', m.el).onclick = (ev) => enviar(ev.target, m, async () => {
    const pago = cleanPago(formData(m.el), i, hoy);
    const r = await registrarPago(i, pago, S.user.email);
    S.instalaciones = S.instalaciones.map((x) => (x.id === r.inst.id ? r.inst : x));
    S.pagos = null;
    toast('Pago registrado'); m.close(); render();
    if (r.inst.product === 'hotelex') abrirFicha(r.inst, 'Pago registrado: ficha con el nuevo vencimiento'); // para aplicarla en el hotel
  });
}

/** Ejecuta el guardado mostrando el error dentro de la ventana, sin cerrarla. */
/* ---------- ficha de licencia, contrato y comprobante ---------- */
/** Ficha HXLIC1 de la instalación, lista para pegar en el hotel. Se puede regenerar cuando cambie el vencimiento (por ejemplo tras un pago). */
function abrirFicha(inst, aviso = '') {
  let texto;
  try { texto = fichaDe(inst); } catch (e) { toast(e.message, true); return; }
  const m = modal({ title: `Ficha de licencia: ${inst.name}`, wide: true, color: PRODUCTS.hotelex.color, body: `${aviso ? `<div class="note">${esc(aviso)}</div>` : ''}
    <p>En el hotel: <b>Licencia, Esta licencia, Importar ficha</b>. Pegue este texto y confirme. Vence el <b>${esc(inst.valid_until)}</b>.</p>
    <textarea class="ficha" rows="8" readonly aria-label="Ficha de licencia">${esc(texto)}</textarea>`, footer: '<button class="btn" data-x2>Cerrar</button><button class="btn primary" data-copy>Copiar ficha</button>' });
  $('[data-x2]', m.el).onclick = m.close;
  $('[data-copy]', m.el).onclick = async () => {
    const ta = $('textarea', m.el); ta.select();
    try { await navigator.clipboard.writeText(texto); toast('Ficha copiada'); } catch { document.execCommand?.('copy'); toast('Ficha seleccionada: copie con Ctrl+C'); }
  };
}

/** Valida los datos, pide la puesta a punto (opcional) y genera el contrato con consecutivo atómico. */
function abrirContrato(inst) {
  const c = cli(inst.cliente_id), faltan = datosFaltantes(S.emisor, c, inst);
  if (faltan.length) {
    const m = modal({ title: 'Faltan datos para el contrato', color: PRODUCTS.hotelex.color, body: `<p>Complete estos datos y vuelva a generar:</p><ul>${faltan.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
      footer: '<button class="btn" data-x2>Cerrar</button><button class="btn" data-emp>Mi empresa</button><button class="btn primary" data-cli>Editar cliente</button>' });
    $('[data-x2]', m.el).onclick = m.close;
    $('[data-emp]', m.el).onclick = () => { m.close(); location.hash = '#/empresa'; };
    $('[data-cli]', m.el).onclick = () => { m.close(); formCliente(c); };
    return;
  }
  const m = modal({ title: `Generar contrato: ${inst.name}`, color: PRODUCTS.hotelex.color, body: `<form class="form" novalidate>
    <p class="full">Se genera con los datos guardados de ${esc(c.name)} y de este hotel, y queda registrado con su número consecutivo. No se puede borrar ni editar.</p>
    ${field('Puesta a punto (COP, opcional)', 'puesta', '', { type: 'number', full: true, attrs: 'min="0" step="1" inputmode="numeric" placeholder="Solo si contrató la carga inicial de datos"' })}<div class="err full" hidden></div></form>`,
    footer: '<button class="btn" data-x2>Cancelar</button><button class="btn primary" data-save>Generar contrato</button>' });
  $('[data-x2]', m.el).onclick = m.close;
  $('[data-save]', m.el).onclick = (ev) => enviar(ev.target, m, async () => {
    const hoy = today(), puesta = Number(formData(m.el).puesta) || 0;
    if (puesta < 0) throw new Error('La puesta a punto no puede ser negativa.');
    const k = await generarContrato({ year: Number(hoy.slice(0, 4)), cliente_id: c.id, instalacion_id: inst.id, hotel_name: inst.name, date: hoy, by: S.user.email,
      armar: (numero) => { const data = variablesContrato({ emisor: S.emisor, cliente: c, inst, numero, fecha: hoy, puesta }); return { text: rellenarPlantilla(PLANTILLA, data), data }; } });
    m.close(); toast(`Contrato ${k.number} generado`);
    mostrarHoja({ title: k.number, html: mdAHtml(k.text), color: PRODUCTS.hotelex.color });
  });
}
/** Comprobante de un pago ya registrado: si ya existe lo muestra; si no, valida los datos y lo genera con su consecutivo (queda inmutable). */
async function abrirComprobante(pagoId) {
  const pago = S.pagoMap[pagoId]; if (!pago) return;
  try {
    let k = await leerComprobante(pagoId);
    if (!k) {
      const inst = S.instalaciones.find((i) => i.id === pago.instalacion_id), c = cli(pago.cliente_id), faltan = faltantesComprobante(S.emisor, c, pago);
      if (faltan.length) { toast(`Faltan datos para el comprobante: ${faltan.join('; ')}.`, true); return; }
      if (!confirm('Se genera el comprobante con su número consecutivo. Queda registrado y no se puede editar ni borrar. ¿Continuar?')) return;
      k = await generarComprobante({ year: Number(today().slice(0, 4)), pago, by: S.user.email, prefijo: PREFIJO_COMPROBANTE, armar: (numero) => armarComprobante({ pago, inst, cliente: c, emisor: S.emisor, numero }) });
      toast(`Comprobante ${k.number} generado`);
    }
    mostrarHoja({ title: k.number, html: comprobanteHtml(k.data) });
  } catch (e) { toast(e.code === 'permission-denied' ? 'Firestore rechazó la operación (reglas sin publicar).' : (e.message || String(e)), true); }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-comprobante]'); if (b) abrirComprobante(b.dataset.comprobante); });

async function enviar(btn, m, fn) {
  const box = $('.err', m.el); box.hidden = true; btn.disabled = true;
  try { await fn(); } catch (e) { box.textContent = e.code === 'permission-denied' ? 'Firestore rechazó el guardado (reglas).' : (e.message || String(e)); box.hidden = false; }
  finally { btn.disabled = false; }
}

/* ---------- eventos ---------- */
app.addEventListener('input', (e) => {
  if (!e.target.matches('[data-q]')) return;
  S.q = e.target.value; const r = route();
  if (r.page === 'clientes') { const q = S.q.trim().toLowerCase(); $('#tabla-clientes').innerHTML = tablaClientes(S.clientes.filter((c) => !q || [c.name, c.owner_name, c.owner_email, c.email, c.tax_id, ...instOf(c.id).map((i) => i.name)].join(' ').toLowerCase().includes(q))); }
  else if (r.page === 'p') { const p = PRODUCTS[r.p], q = S.q.trim().toLowerCase(); $('#tabla-inst').innerHTML = tablaInst(S.instalaciones.filter((i) => i.product === r.p && filtraEtapa(i) && (!q || [i.name, i.domain, i.project, cli(i.cliente_id)?.name].join(' ').toLowerCase().includes(q))), p); }
});
app.addEventListener('change', (e) => {
  if (e.target.matches('[data-mes]')) { if (isMonth(e.target.value)) { S.mes = e.target.value; S.pagos = null; render(); } return; }
  if (!e.target.matches('[data-etapa]')) return;
  S.etapa = e.target.value; const r = route(), p = PRODUCTS[r.p], q = S.q.trim().toLowerCase();
  $('#tabla-inst').innerHTML = tablaInst(S.instalaciones.filter((i) => i.product === r.p && filtraEtapa(i) && (!q || [i.name, i.domain, i.project, cli(i.cliente_id)?.name].join(' ').toLowerCase().includes(q))), p);
});
/** Verifica o aplica la licencia de un hotel. Aplicar pide confirmar: si el estado es vencida/suspendida, el hotel se bloquea. */
async function licenciaHotel(aplicar, i, btn) {
  if (!i || EMULATOR) { if (EMULATOR) toast('En el emulador no hay hoteles reales.', true); return; }
  const e = estado(i);
  if (aplicar && !confirm(`Aplicar la licencia a «${i.name}»:\n· vence ${i.valid_until || 'sin fecha'} · gracia ${i.grace_days ?? DEFAULT_GRACE} días · ${i.suspended || !i.active ? 'SUSPENDIDO' : 'no suspendido'}\nEstado de cobro: ${e.label}.${['locked', 'suspended', 'inactive'].includes(e.status) ? '\n\nATENCIÓN: el hotel quedará BLOQUEADO.' : ''}\n\nSe abrirá la ventana de Google del hotel.`)) return;
  btn.disabled = true;
  try {
    if (aplicar) { S.lic[i.id] = await aplicarLicenciaHotel(i); toast(`Licencia aplicada a ${i.name}`); }
    else { S.lic[i.id] = await leerLicenciaHotel(i); toast(`${i.name}: ${SINCRONIA[sincronia(i, S.lic[i.id])]}`); }
  } catch (err) { toast(err.message || String(err), true); }
  btn.disabled = false; render();
}
app.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act;
  if (a === 'login') { try { await loginGoogle(); } catch (err) { renderLogin(err.code === 'auth/popup-closed-by-user' ? '' : 'No se pudo iniciar sesión: ' + (err.message || err)); } }
  else if (a === 'logout') await signOut(auth);
  else if (a === 'menu') { S.menu = !S.menu; $('.side').classList.toggle('open', S.menu); }
  else if (a === 'theme') setTheme((document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark' ? 'light' : 'dark');
  else if (a === 'lic-ver' || a === 'lic-aplicar') await licenciaHotel(a === 'lic-aplicar', S.instalaciones.find((i) => i.id === t.dataset.id), t);
  else if (a === 'exp-pagos') { const [h, ...r] = filasPagos(S.pagos || [], S.instalaciones, S.clientes); descargar(`control-pagos-${S.mes}.csv`, h, r); }
  else if (a === 'exp-cartera') { const [h, ...r] = filasCartera(S.instalaciones, S.clientes); descargar(`control-cartera-${today()}.csv`, h, r); }
  else if (a === 'save-empresa') {
    const f = $('#f-empresa'), err = $('.err', f); err.hidden = true; t.disabled = true;
    try { S.emisor = await guardarEmisor(cleanEmisor(formData(f)), S.emisor); toast('Datos de la empresa guardados'); render(); }
    catch (x) { err.textContent = x.code === 'permission-denied' ? 'Firestore rechazó el guardado (reglas sin publicar).' : (x.message || String(x)); err.hidden = false; }
    t.disabled = false;
  }
  else if (a === 'new-cli') formCliente();
  else if (a === 'ficha') fichaCliente(t.dataset.id);
  else if (a === 'new-inst') formInst({ product: t.dataset.p });
  else if (a === 'edit-inst') formInst(S.instalaciones.find((i) => i.id === t.dataset.id));
});
