// ISKONEX Control · modelo de datos y reglas de negocio (puro, sin Firebase: lo usan la pantalla y las pruebas).
//
//  cliente      = la persona o empresa que paga (dueño, correo, teléfono, NIT). Se guarda UNA vez.
//  instalación  = lo que ese cliente tiene de un producto: un hotel (Hotelex), una empresa (Scrum) o un negocio (Vértice).
//  Un cliente puede tener varias instalaciones, incluso de productos distintos.

/** Productos de ISKONEX. El orden es el del menú. `unit` es cómo se llama la instalación en ese producto. */
export const PRODUCTS = {
  hotelex: {
    key: 'hotelex', name: 'Hotelex', unit: 'Hotel', units: 'Hoteles', de: 'del hotel', color: '#2563eb', soft: '#e0e9ff',
    plans: [['start', 'Start'], ['pro', 'Pro'], ['plus', 'Plus'], ['enterprise', 'Enterprise']],
    hint: 'Sistema de gestión hotelera', domainHint: 'hotel.iskonex.com', projectHint: 'booking-…',
  },
  scrum: {
    key: 'scrum', name: 'Scrum', unit: 'Empresa', units: 'Empresas', de: 'de la empresa', color: '#7b5bd6', soft: '#ece6fb',
    plans: [['por-definir', 'Por definir']],
    hint: 'Gestión ágil de proyectos y equipos', domainHint: 'scrum.iskonex.com', projectHint: 'iskonex-407e2',
  },
  vertice: {
    key: 'vertice', name: 'Vértice', unit: 'Negocio', units: 'Negocios', de: 'del negocio', color: '#0e8fc0', soft: '#dcf1fa',
    plans: [['por-definir', 'Por definir']],
    hint: 'Ventas e inventario para tiendas y almacenes', domainHint: 'vertice.iskonex.com', projectHint: 'iskonex-store',
  },
  web: {
    key: 'web', name: 'Web', unit: 'Sitio', units: 'Sitios', de: 'del sitio', color: '#d9822b', soft: '#fbebd7', kind: 'proyecto',
    plans: [['proyecto', 'Proyecto web']],
    hint: 'Páginas web para clientes: anticipo y saldo a la entrega', domainHint: 'www.cliente.com', projectHint: 'hosting o repositorio',
    // Un sitio no es una suscripción: la etapa cuenta el avance del proyecto.
    stageLabels: { prospecto: 'Cotización', demo: 'En desarrollo', activo: 'Entregado', perdido: 'Perdido' },
  },
};
export const PRODUCT_KEYS = Object.keys(PRODUCTS);
export const CYCLES = { monthly: 'Mensual', annual: 'Anual anticipado' };
/** Etapa comercial de una instalación. Solo «activo» (quien ya pagó) genera ingreso y cobranza. Lo anterior a esta función no tenía etapa: cuenta como activo. */
export const STAGES = { prospecto: 'Prospecto', demo: 'Demostración', activo: 'Activo', perdido: 'Perdido' };
export const METHODS = { transfer: 'Transferencia', cash: 'Efectivo', card: 'Tarjeta', other: 'Otro' };
export const WEB_KINDS = { anticipo: 'Anticipo', saldo: 'Saldo a la entrega', abono: 'Abono' };
/** Nombre de la etapa según el producto (un sitio web dice «Cotización», «En desarrollo», «Entregado»). */
export const stageLabel = (product, stage) => PRODUCTS[product]?.stageLabels?.[stage] || STAGES[stage] || stage;
export const stageOptions = (product) => Object.keys(STAGES).map((k) => [k, stageLabel(product, k)]);
/** Lo que falta por cobrar de un sitio web: valor del proyecto (el campo `price`) menos lo abonado. */
export const saldoWeb = (inst) => Math.max(0, (Number(inst.price) || 0) - (Number(inst.paid_total) || 0));
export const WARN_DAYS = 7;
export const DEFAULT_GRACE = 7;

/* ---------- fechas (todas AAAA-MM-DD, en el día de Colombia) ---------- */
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
export const today = (now = new Date()) => dayFmt.format(now);
export const isIso = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
export const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
export const nowTs = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/* ---------- validación ---------- */
const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
const text = (v, max, label, { required = false } = {}) => {
  const s = String(v ?? '').replace(CTRL, '').trim();
  if (required && !s) throw new Error(`Escriba ${label}.`);
  if (s.length > max) throw new Error(`${label}: máximo ${max} caracteres.`);
  return s;
};
const mail = (v, label) => {
  const s = text(v, 120, label).toLowerCase();
  if (s && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) throw new Error(`${label}: correo inválido.`);
  return s;
};
const phone = (v, label) => {
  const s = text(v, 30, label);
  if (s && !/^[+0-9()\-\s.]{6,30}$/.test(s)) throw new Error(`${label}: solo números, espacios, +, ( ) y guiones.`);
  return s;
};
/** Dirección web sin protocolo ni ruta: «hotel.iskonex.com». */
const domain = (v) => {
  const s = text(v, 120, 'La dirección web').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (s && !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(s)) throw new Error('La dirección web no es válida (ejemplo: hotel.iskonex.com).');
  return s;
};

export function cleanCliente(i) {
  return {
    name: text(i.name, 120, 'el nombre del cliente', { required: true }),
    tax_id: text(i.tax_id, 30, 'El NIT o documento'),
    owner_name: text(i.owner_name, 100, 'El nombre del propietario'),
    owner_email: mail(i.owner_email, 'El correo del propietario'),
    owner_phone: phone(i.owner_phone, 'El teléfono del propietario'),
    owner_doc: text(i.owner_doc, 30, 'La cédula del representante'),
    owner_role: text(i.owner_role, 60, 'La calidad del representante'),
    address: text(i.address, 150, 'La dirección'),
    email: mail(i.email, 'El correo de contacto'),
    phone: phone(i.phone, 'El teléfono de contacto'),
    city: text(i.city, 60, 'La ciudad'),
    notes: text(i.notes, 1000, 'Las notas'),
    active: !(i.active === false || i.active === 'false'),
  };
}

/* ---------- planes de Hotelex: topes, módulos y precio ---------- */
export const MODULES = { fnb: 'Restaurante y bar', compras: 'Compras y almacenes', minibar: 'Minibar', conciliacion: 'Conciliación diaria', correo: 'Correo de confirmación automático' };
export const MODULE_KEYS = Object.keys(MODULES);
/** Enterprise: $300.000 hasta 30 habitaciones + $5.000 por cada una sobre 30. Incluye 1 usuario por cada 3 habitaciones (redondeado hacia arriba);
 *  cada usuario adicional cuesta $15.000 (= 3 habitaciones × $5.000, para que los usuarios no salgan gratis). Con más de 60 habitaciones se negocia: es solo referencia. */
export const USUARIOS_POR_HABITACION = 3, PRECIO_USUARIO_EXTRA = 15000;
export const usuariosEnterprise = (rooms) => Math.max(1, Math.ceil((Math.floor(Number(rooms)) || 0) / USUARIOS_POR_HABITACION));
export const precioEnterprise = (rooms, users) => {
  const r = Math.floor(Number(rooms) || 0), u = Math.floor(Number(users));
  return 300000 + 5000 * Math.max(0, r - 30) + (Number.isFinite(u) ? PRECIO_USUARIO_EXTRA * Math.max(0, u - usuariosEnterprise(r)) : 0);
};
export const HOTELEX_PLANS = {
  start: { name: 'Start', rooms: 10, users: 3, price: 170000, modules: [] },
  pro: { name: 'Pro', rooms: 20, users: 5, price: 240000, modules: ['compras', 'minibar', 'conciliacion', 'correo'] },
  plus: { name: 'Plus', rooms: 30, users: 10, price: 300000, modules: MODULE_KEYS },
  enterprise: { name: 'Enterprise', rooms: 31, users: usuariosEnterprise(31), price: 305000, // 31 o más habitaciones; usuarios = habitaciones ÷ 3 (ver usuariosEnterprise)
    modules: MODULE_KEYS },
};
/** Topes, módulos y precio que se rellenan al elegir el plan (todo editable). `rooms` solo cambia el precio de Enterprise. */
/** Plan anual: se pagan 10 mensualidades y se cubren 12 meses. */
export const MESES_COBRADOS_ANUAL = 10;
export function planDefaults(plan, rooms, cycle = 'monthly', users) {
  const d = HOTELEX_PLANS[plan]; if (!d) return null;
  const max_rooms = plan === 'enterprise' && Number.isInteger(Number(rooms)) && Number(rooms) > 0 ? Number(rooms) : d.rooms;
  const ent = plan === 'enterprise', u = Number(users), max_users = ent ? (Number.isInteger(u) && u > 0 ? u : usuariosEnterprise(max_rooms)) : d.users;
  return { max_rooms, max_users, modules: Object.fromEntries(MODULE_KEYS.map((k) => [k, d.modules.includes(k)])), price: (ent ? precioEnterprise(max_rooms, max_users) : d.price) * (cycle === 'annual' ? MESES_COBRADOS_ANUAL : 1) };
}
/** Lista de entrega de un hotel nuevo: cada punto guarda la fecha en que se cumplió. */
export const DELIVERY = [['cotizacion', 'Cotización aceptada'], ['contrato', 'Contrato firmado'], ['pago', 'Pago registrado'], ['firebase', 'Proyecto de Firebase creado'], ['reglas', 'Reglas publicadas'],
  ['worker_correo', 'Worker de correo'], ['dominio', 'Dominio'], ['ficha', 'Ficha aplicada en el hotel'], ['acceso', 'Acceso entregado al propietario'], ['capacitacion', 'Capacitación de 30 minutos']];
const DELIVERY_KEYS = DELIVERY.map(([k]) => k);
export function cleanDelivery(d) {
  const out = {};
  for (const k of DELIVERY_KEYS) { const v = d?.[k]; if (v === undefined || v === '' || v === null || v === false) continue; if (!isIso(v)) throw new Error('Una fecha de la lista de entrega no es válida.'); out[k] = v; }
  return out;
}
/** Datos de quien emite el contrato (config/emisor). La ciudad es obligatoria: sin ella no hay ciudad de firma. */
export function cleanEmisor(i) {
  return {
    name: text(i.name, 120, 'el nombre', { required: true }), trade_name: text(i.trade_name, 60, 'El nombre comercial'), doc: text(i.doc, 30, 'La cédula', { required: true }),
    city: text(i.city, 60, 'la ciudad', { required: true }), address: text(i.address, 150, 'La dirección'),
    email: mail(i.email, 'El correo'), phone: phone(i.phone, 'El teléfono'),
  };
}

const FB_KEYS = ['apiKey', 'authDomain', 'projectId', 'appId', 'storageBucket', 'messagingSenderId', 'measurementId'];
/**
 * Configuración web de Firebase del hotel (pública por diseño). Acepta el bloque tal como lo da la consola (JSON o `const firebaseConfig = {...}`)
 * y devuelve solo las claves conocidas. Se niega si parece traer una clave privada o una apiKey enmascarada. Vacío → null.
 */
export function cleanFirebaseConfig(v) {
  if (v && typeof v === 'object') v = JSON.stringify(v);
  const raw = String(v ?? '').trim();
  if (!raw) return null;
  if (raw.length > 4000) throw new Error('La configuración de Firebase es demasiado larga.');
  if (/-----BEGIN|private_key|client_secret|service_account|refresh_token/i.test(raw)) throw new Error('Eso parece una clave privada. Pegue solo el bloque firebaseConfig de la app web (es público).');
  const out = {};
  for (const m of raw.matchAll(/["']?([A-Za-z]+)["']?\s*:\s*["']([^"']*)["']/g)) if (FB_KEYS.includes(m[1])) out[m[1]] = m[2].trim();
  for (const k of ['apiKey', 'authDomain', 'projectId', 'appId']) if (!out[k]) throw new Error(`Falta «${k}» en la configuración de Firebase.`);
  if (!/^AIza[0-9A-Za-z_-]{20,60}$/.test(out.apiKey)) throw new Error('La apiKey no es válida (¿está enmascarada con puntos?).');
  if (!/^[a-z0-9-]{4,60}$/.test(out.projectId)) throw new Error('El projectId no es válido.');
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(out.authDomain)) throw new Error('El authDomain no es válido.');
  if (!/^1:\d+:web:[0-9a-f]+$/.test(out.appId)) throw new Error('El appId no es válido (debe ser el de una app web: 1:…:web:…).');
  return out;
}

export function cleanInstalacion(i) {
  const product = PRODUCTS[i.product];
  if (!product) throw new Error('Elija el producto.');
  if (!String(i.cliente_id || '').trim()) throw new Error('Elija el cliente.');
  const plan = text(i.plan, 40, 'El plan') || product.plans[0][0];
  if (!/^[a-z0-9-]+$/.test(plan)) throw new Error('El plan solo admite minúsculas, números y guiones.');
  if (!CYCLES[i.billing_cycle || 'monthly']) throw new Error('Ciclo de cobro inválido.');
  const price = i.price === '' || i.price === undefined || i.price === null ? 0 : Number(i.price);
  if (!Number.isFinite(price) || price < 0 || price > 1e10) throw new Error('El precio no es válido.');
  const valid_until = String(i.valid_until || '').trim();
  if (valid_until && !isIso(valid_until)) throw new Error('La fecha de vencimiento no es válida.');
  const grace = i.grace_days === '' || i.grace_days === undefined ? DEFAULT_GRACE : Number(i.grace_days);
  if (!Number.isInteger(grace) || grace < 0 || grace > 60) throw new Error('Los días de gracia deben ser un entero entre 0 y 60.');
  const stage = i.stage || 'activo';
  if (!STAGES[stage]) throw new Error('La etapa no es válida.');
  const suspended = i.suspended === true || i.suspended === 'true';
  const suspended_reason = text(i.suspended_reason, 200, 'El motivo de la suspensión');
  if (suspended && suspended_reason.length < 5) throw new Error('Escriba el motivo de la suspensión (mínimo 5 caracteres).');
  const hotelex = product.key === 'hotelex';
  const firebase_config = hotelex ? cleanFirebaseConfig(i.firebase_config) : null;
  let extra = {};
  if (hotelex) {
    const d = planDefaults(plan), starts = String(i.starts || '').trim();
    if (starts && !isIso(starts)) throw new Error('La fecha de inicio de la licencia no es válida.');
    if (d) {
      const num = (v, def) => (v === '' || v === undefined || v === null ? def : Number(v));
      const max_rooms = num(i.max_rooms, d.max_rooms), max_users = num(i.max_users, plan === 'enterprise' && Number.isInteger(max_rooms) ? usuariosEnterprise(max_rooms) : d.max_users);
      if (!Number.isInteger(max_rooms) || max_rooms < 1 || max_rooms > 1000) throw new Error('Las habitaciones deben ser un entero entre 1 y 1000.');
      if (!Number.isInteger(max_users) || max_users < 1 || max_users > 500) throw new Error('Los usuarios deben ser un entero entre 1 y 500.');
      const modules = Object.fromEntries(MODULE_KEYS.map((k) => [k, i.modules && k in i.modules ? i.modules[k] === true || i.modules[k] === 'true' : d.modules[k]]));
      extra = { max_rooms, max_users, modules };
    }
    extra = { ...extra, starts, delivery: cleanDelivery(i.delivery) };
  }
  return {
    ...(firebase_config && { firebase_config }), ...extra,
    cliente_id: String(i.cliente_id).trim(), product: product.key,
    name: text(i.name, 120, `el nombre ${product.de}`, { required: true }),
    domain: domain(i.domain), project: text(i.project, 80, 'El proyecto de Firebase'),
    plan, stage, billing_cycle: i.billing_cycle || 'monthly', price, valid_until, grace_days: grace,
    email: mail(i.email, `El correo ${product.de}`), phone: phone(i.phone, `El teléfono ${product.de}`),
    suspended, suspended_reason: suspended ? suspended_reason : '',
    active: !(i.active === false || i.active === 'false'), notes: text(i.notes, 1000, 'Las notas'),
  };
}

/* ---------- estado de cobro ---------- */
/**
 * none (sin fecha de vencimiento) · active · due_soon (vence en ≤ 7 días) · grace (vencida, dentro de la gracia) · locked (vencida y sin gracia) · suspended · inactive
 * `level` = ok | info | warn | danger (color de la insignia).
 */
export function estado(inst, hoy = today()) {
  if (!inst.active) return { status: 'inactive', label: 'Inactivo', level: '', days: null, billable: false };
  const stage = inst.stage || 'activo';
  if (inst.product === 'web') {
    const saldo = saldoWeb(inst), base = { days: null, billable: false, saldo };
    if (stage === 'prospecto') return { ...base, status: 'prospecto', label: 'Cotización', level: 'info' };
    if (stage === 'demo') return { ...base, status: 'desarrollo', label: 'En desarrollo', level: 'info' };
    if (stage === 'perdido') return { ...base, status: 'lost', label: 'Perdido', level: '' };
    return saldo > 0 ? { ...base, status: 'saldo', label: 'Saldo por cobrar', level: 'warn' } : { ...base, status: 'pagado', label: 'Pagado', level: 'ok' };
  }
  if (stage !== 'activo') return { status: stage === 'perdido' ? 'lost' : stage, label: STAGES[stage] || stage, level: stage === 'perdido' ? '' : 'info', days: null, billable: false };
  if (inst.suspended) return { status: 'suspended', label: 'Suspendida', level: 'danger', days: null, billable: false };
  if (!inst.valid_until) return { status: 'none', label: 'Sin vencimiento', level: 'info', days: null, billable: true };
  const days = daysBetween(hoy, inst.valid_until);
  const lock = addDays(inst.valid_until, inst.grace_days ?? DEFAULT_GRACE);
  if (hoy >= lock) return { status: 'locked', label: 'Vencida · bloqueada', level: 'danger', days, billable: false };
  if (days < 0) return { status: 'grace', label: 'En gracia', level: 'warn', days, billable: true };
  if (days <= WARN_DAYS) return { status: 'due_soon', label: 'Vence pronto', level: 'warn', days, billable: true };
  return { status: 'active', label: 'Vigente', level: 'ok', days, billable: true };
}
export const needsCollection = (e) => ['due_soon', 'grace', 'locked', 'suspended', 'saldo'].includes(e.status);
/** ¿Es una instalación de un cliente real (no inactiva, ni prospecto, demo o perdida)? */
export const isLive = (e) => !['inactive', 'prospecto', 'demo', 'lost'].includes(e.status);
export const isPipeline = (e) => ['prospecto', 'demo'].includes(e.status);

/** Ingreso mensual recurrente de una instalación (las anuales se reparten en 12). Solo cuenta lo que hoy está generando. */
export const mrr = (inst, e = estado(inst)) => (e.billable && inst.price > 0 ? (inst.billing_cycle === 'annual' ? inst.price / 12 : inst.price) : 0);

/** Resumen por producto (y total) para el tablero. */
export function resumen(instalaciones, hoy = today()) {
  const out = Object.fromEntries(PRODUCT_KEYS.map((k) => [k, { total: 0, active: 0, prospects: 0, mrr: 0, due: 0, locked: 0, receivable: 0 }]));
  for (const i of instalaciones) {
    const r = out[i.product]; if (!r) continue;
    const e = estado(i, hoy);
    r.total++; if (isLive(e)) r.active++; if (isPipeline(e)) r.prospects++;
    r.mrr += mrr(i, e); if (e.status === 'saldo') r.receivable += e.saldo;
    if (['due_soon', 'grace'].includes(e.status)) r.due++;
    if (['locked', 'suspended'].includes(e.status)) r.locked++;
  }
  out.all = Object.values(out).reduce((a, r) => ({ total: a.total + r.total, active: a.active + r.active, prospects: a.prospects + r.prospects, mrr: a.mrr + r.mrr, due: a.due + r.due, locked: a.locked + r.locked, receivable: a.receivable + r.receivable }), { total: 0, active: 0, prospects: 0, mrr: 0, due: 0, locked: 0, receivable: 0 });
  return out;
}

/* ---------- pagos ---------- */
/** Suma `n` meses sin salirse del mes (31 ene + 1 mes = 28 feb). Misma regla que Hotelex. */
export function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}
/**
 * Desde dónde cuenta el pago. Se paga SIEMPRE desde el vencimiento original (los días de gracia no se regalan: si el cliente paga
 * tarde, el periodo no se corre). Solo la «reactivación» explícita, o una instalación sin vencimiento (primer pago), cuenta desde hoy.
 */
export const paymentBase = (inst, hoy, { restart = false } = {}) => {
  const v = inst.valid_until || hoy;
  return restart || !inst.valid_until ? (v > hoy ? v : hoy) : v;
};
/** Meses y valor sugeridos según el ciclo de cobro. */
export const suggestPayment = (inst) => (inst.billing_cycle === 'annual' ? { months: 12, amount: inst.price } : { months: 1, amount: inst.price });

/** Valida un pago y calcula el periodo que cubre. `inst` es la instalación (cliente_id y producto salen de ella). */
export function cleanPago(i, inst, hoy = today()) {
  const date = String(i.date || '').trim();
  if (!isIso(date)) throw new Error('La fecha del pago no es válida.');
  const months = Number(i.months);
  if (!Number.isInteger(months) || months < 1 || months > 24) throw new Error('Los meses deben ser un entero entre 1 y 24.');
  const amount = Number(i.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e10) throw new Error('El valor del pago debe ser mayor que cero.');
  const method = i.method || 'transfer';
  if (!METHODS[method]) throw new Error('Elija el medio de pago.');
  const reference = text(i.reference, 60, 'La referencia');
  if (['transfer', 'card'].includes(method) && reference.length < 3) throw new Error('Con transferencia o tarjeta escriba la referencia del pago (mínimo 3 caracteres).');
  const restart = i.restart === true || i.restart === 'true';
  const period_from = paymentBase(inst, hoy, { restart });
  const period_to = addMonths(period_from, months);
  const out = { instalacion_id: inst.id, cliente_id: inst.cliente_id, product: inst.product, date, amount, months, method, period_from, period_to, restart };
  if (reference) out.reference = reference;
  const note = text(i.note, 200, 'La nota'); if (note) out.note = note;
  return out;
}

/** Valida un pago de un sitio web: anticipo (valor manual), abonos y saldo a la entrega. No extiende ningún vencimiento. */
export function cleanPagoWeb(i, inst) {
  const kind = i.kind || 'anticipo';
  if (!WEB_KINDS[kind]) throw new Error('Elija si es anticipo, abono o saldo.');
  const date = String(i.date || '').trim();
  if (!isIso(date)) throw new Error('La fecha del pago no es válida.');
  const amount = Number(i.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e10) throw new Error('El valor del pago debe ser mayor que cero.');
  const saldo = saldoWeb(inst);
  if (!(Number(inst.price) > 0)) throw new Error('Primero escriba el valor del proyecto en la ficha del sitio.');
  if (amount > saldo) throw new Error(`El valor supera el saldo pendiente (${cop(saldo)}).`);
  if (kind === 'saldo' && amount !== saldo) throw new Error(`El saldo a la entrega debe ser exactamente ${cop(saldo)}. Si paga menos, regístrelo como abono.`);
  const method = i.method || 'transfer';
  if (!METHODS[method]) throw new Error('Elija el medio de pago.');
  const reference = text(i.reference, 60, 'La referencia');
  if (['transfer', 'card'].includes(method) && reference.length < 3) throw new Error('Con transferencia o tarjeta escriba la referencia del pago (mínimo 3 caracteres).');
  const out = { instalacion_id: inst.id, cliente_id: inst.cliente_id, product: 'web', kind, date, amount, method };
  if (reference) out.reference = reference;
  const note = text(i.note, 200, 'La nota'); if (note) out.note = note;
  return out;
}

export const cop = (n) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(n) || 0);

/* ---------- recordatorios de cobranza ---------- */
/** Texto del recordatorio según el estado de cobro. Devuelve null si no hay nada que recordar. Sin enviar nada: lo copia o abre el dueño. */
export function mensajeCobro(inst, cliente, e = estado(inst), hoy = today()) {
  if (!needsCollection(e)) return null;
  const quien = (cliente?.owner_name || cliente?.name || '').trim();
  const saludo = quien ? `Hola ${quien}` : 'Hola';
  const cosa = `${PRODUCTS[inst.product]?.name || ''} · ${inst.name}`.replace(/^ · /, '');
  let cuerpo;
  if (e.status === 'saldo') cuerpo = `el saldo de ${cosa} es ${cop(e.saldo)}, pagadero a la entrega.`;
  else if (e.status === 'suspended') cuerpo = `el servicio de ${cosa} está suspendido. Escríbanos para reactivarlo.`;
  else if (e.status === 'locked') cuerpo = `el servicio de ${cosa} está bloqueado por falta de pago (venció el ${inst.valid_until}). Valor: ${cop(inst.price)}.`;
  else if (e.status === 'grace') cuerpo = `el servicio de ${cosa} venció el ${inst.valid_until} y está en días de gracia. Valor a pagar: ${cop(inst.price)}.`;
  else cuerpo = `el servicio de ${cosa} vence el ${inst.valid_until} (${e.days === 0 ? 'hoy' : `en ${e.days} días`}). Valor a pagar: ${cop(inst.price)}.`;
  return `${saludo}, le recordamos que ${cuerpo} Gracias. — ISKONEX`;
}

/* ---------- licencia del hotel (Control la escribe en license/current del proyecto del hotel) ---------- */
/** Lo que Control escribe en el hotel. Una instalación inactiva queda suspendida; sin vencimiento no bloquea. */
export const licenciaDe = (inst, by, ts = nowTs()) => {
  const off = inst.active === false, susp = off || inst.suspended === true;
  const grace = Number.isInteger(inst.grace_days) ? inst.grace_days : DEFAULT_GRACE;
  // Mismo documento que Hotelex guarda en license/current (core/license.js, normalizeLicense): lock_from = vencimiento + días de gracia.
  return { plan: String(inst.plan || ''), trial: false, max_rooms: inst.max_rooms, max_users: inst.max_users, modules: inst.modules, starts: inst.starts || '',
    valid_until: inst.valid_until || '', grace_days: grace, lock_from: isIso(inst.valid_until) ? addDays(inst.valid_until, grace) : '',
    suspended: susp, suspended_reason: susp ? (off ? 'Instalación inactiva en Control' : String(inst.suspended_reason || '')) : '',
    billing_cycle: inst.billing_cycle, price: inst.price, currency: 'COP', notes: '', updated_at: ts, updated_by: String(by || '').toLowerCase() };
};
/** ¿Lo que tiene el hotel coincide con Control? sin_licencia · ok · desfasada. */
export function sincronia(inst, remota) {
  if (!remota) return 'sin_licencia';
  const l = licenciaDe(inst, ''), igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const mods = (m) => Object.fromEntries(MODULE_KEYS.map((k) => [k, m?.[k] === true]));
  return ['plan', 'max_rooms', 'max_users', 'starts', 'valid_until', 'grace_days', 'lock_from', 'suspended', 'billing_cycle', 'price'].every((k) => remota[k] === l[k]) && igual(mods(remota.modules), mods(l.modules)) ? 'ok' : 'desfasada';
}
export const SINCRONIA = { sin_licencia: 'Sin licencia en el hotel', ok: 'Sincronizada', desfasada: 'Desfasada: aplique la licencia' };

/* ---------- aviso diario de cobranza (lo envía el Worker programado, solo al dueño) ---------- */
/** Resumen para el dueño: quién está bloqueado, en gracia, por vencer o debe saldo. null si no hay nada que cobrar. Sin teléfonos ni correos. */
export function resumenDiario(instalaciones, clientes, hoy = today(), max = 30) {
  const cli = new Map(clientes.map((c) => [c.id, c]));
  const grupos = [['Bloqueadas o suspendidas', ['locked', 'suspended']], ['En gracia', ['grace']], ['Vencen pronto', ['due_soon']], ['Saldos de sitios web', ['saldo']]];
  const items = instalaciones.map((i) => ({ i, e: estado(i, hoy) })).filter((x) => needsCollection(x.e));
  if (!items.length) return null;
  const lines = [`Cobranza ISKONEX · ${hoy}`];
  let n = 0, resto = 0;
  for (const [titulo, sts] of grupos) {
    const g = items.filter((x) => sts.includes(x.e.status)).sort((a, b) => (a.e.days ?? 0) - (b.e.days ?? 0));
    if (!g.length) continue;
    lines.push('', `${titulo} (${g.length})`);
    for (const { i, e } of g) {
      if (n >= max) { resto++; continue; }
      n++;
      const cuando = e.status === 'saldo' ? `saldo ${cop(e.saldo)}` : `${e.status === 'suspended' ? 'suspendida' : `vence ${i.valid_until || 'sin fecha'}`} · ${cop(i.price)}`;
      lines.push(`- ${i.name} (${cli.get(i.cliente_id)?.name || 'sin cliente'}) · ${cuando}`);
    }
  }
  if (resto) lines.push('', `y ${resto} más en Control.`);
  return lines.join('\n');
}

/* ---------- reportes por mes y exportación ---------- */
export const isMonth = (m) => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
/** [primer día, primer día del mes siguiente) de un mes AAAA-MM. */
export const rangoMes = (m) => { if (!isMonth(m)) throw new Error('Mes inválido.'); const [y, mm] = m.split('-').map(Number); return [`${m}-01`, mm === 12 ? `${y + 1}-01-01` : `${y}-${String(mm + 1).padStart(2, '0')}-01`]; };
/** Totales de los pagos de un mes: por producto, por medio de pago y por concepto (licencia o anticipo/abono/saldo). */
export function resumenMes(pagos) {
  const out = { total: 0, count: pagos.length, producto: Object.fromEntries(PRODUCT_KEYS.map((k) => [k, 0])), metodo: {}, concepto: {} };
  for (const x of pagos) {
    out.total += x.amount; if (x.product in out.producto) out.producto[x.product] += x.amount;
    out.metodo[x.method] = (out.metodo[x.method] || 0) + x.amount;
    const c = x.kind ? WEB_KINDS[x.kind] || x.kind : 'Licencia'; out.concepto[c] = (out.concepto[c] || 0) + x.amount;
  }
  return out;
}
/** CSV para Excel en español (separador «;», BOM UTF-8). Neutraliza fórmulas (=, +, -, @) que alguien haya escrito en un nombre o una nota. */
export function aCsv(headers, rows) {
  const cell = (v) => {
    let t = String(v ?? '').replace(/\r?\n/g, ' ');
    if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = `'${t}`;
    return /[";]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return '\uFEFF' + [headers, ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}
export function filasPagos(pagos, instalaciones, clientes) {
  const ins = new Map(instalaciones.map((i) => [i.id, i])), cli = new Map(clientes.map((c) => [c.id, c]));
  return [['Fecha', 'Producto', 'Instalación', 'Cliente', 'Concepto', 'Valor', 'Medio', 'Referencia', 'Desde', 'Hasta', 'Registró'],
    ...[...pagos].sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, PRODUCTS[x.product]?.name || x.product, ins.get(x.instalacion_id)?.name || '', cli.get(x.cliente_id)?.name || '',
      x.kind ? WEB_KINDS[x.kind] || x.kind : 'Licencia', x.amount, METHODS[x.method] || x.method, x.reference || '', x.period_from || '', x.period_to || '', x.by || ''])];
}
export function filasCartera(instalaciones, clientes, hoy = today()) {
  const cli = new Map(clientes.map((c) => [c.id, c]));
  return [['Producto', 'Instalación', 'Cliente', 'Etapa', 'Plan', 'Ciclo', 'Precio o valor', 'Pagado (web)', 'Saldo (web)', 'Vence', 'Estado', 'Ingreso mensual'],
    ...instalaciones.map((i) => { const e = estado(i, hoy); return [PRODUCTS[i.product]?.name || i.product, i.name, cli.get(i.cliente_id)?.name || '', stageLabel(i.product, i.stage || 'activo'), i.plan, CYCLES[i.billing_cycle] || '',
      i.price || 0, i.product === 'web' ? i.paid_total || 0 : '', i.product === 'web' ? e.saldo : '', i.valid_until || '', e.label, Math.round(mrr(i, e))]; })];
}
