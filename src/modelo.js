// ISKONEX Control · modelo de datos y reglas de negocio (puro, sin Firebase: lo usan la pantalla y las pruebas).
//
//  cliente      = la persona o empresa que paga (dueño, correo, teléfono, NIT). Se guarda UNA vez.
//  instalación  = lo que ese cliente tiene de un producto: un hotel (Hotelex), una empresa (Scrum) o un negocio (Vértice).
//  Un cliente puede tener varias instalaciones, incluso de productos distintos.

/** Productos de ISKONEX. El orden es el del menú. `unit` es cómo se llama la instalación en ese producto. */
export const PRODUCTS = {
  hotelex: {
    key: 'hotelex', name: 'Hotelex', unit: 'Hotel', units: 'Hoteles', de: 'del hotel', color: '#2563eb', soft: '#e0e9ff', icon: '🏨',
    plans: [['start', 'Start'], ['pro', 'Pro'], ['plus', 'Plus'], ['enterprise', 'Enterprise']],
    hint: 'Sistema de gestión hotelera', domainHint: 'hotel.iskonex.com', projectHint: 'booking-…',
  },
  scrum: {
    key: 'scrum', name: 'Scrum', unit: 'Empresa', units: 'Empresas', de: 'de la empresa', color: '#7b5bd6', soft: '#ece6fb', icon: '🧭',
    plans: [['por-definir', 'Por definir']],
    hint: 'Gestión ágil de proyectos y equipos', domainHint: 'scrum.iskonex.com', projectHint: 'iskonex-407e2',
  },
  vertice: {
    key: 'vertice', name: 'Vértice', unit: 'Negocio', units: 'Negocios', de: 'del negocio', color: '#0e8fc0', soft: '#dcf1fa', icon: '🏪',
    plans: [['por-definir', 'Por definir']],
    hint: 'Ventas e inventario para tiendas y almacenes', domainHint: 'vertice.iskonex.com', projectHint: 'iskonex-store',
  },
};
export const PRODUCT_KEYS = Object.keys(PRODUCTS);
export const CYCLES = { monthly: 'Mensual', annual: 'Anual anticipado' };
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
    email: mail(i.email, 'El correo de contacto'),
    phone: phone(i.phone, 'El teléfono de contacto'),
    city: text(i.city, 60, 'La ciudad'),
    notes: text(i.notes, 1000, 'Las notas'),
    active: !(i.active === false || i.active === 'false'),
  };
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
  const suspended = i.suspended === true || i.suspended === 'true';
  const suspended_reason = text(i.suspended_reason, 200, 'El motivo de la suspensión');
  if (suspended && suspended_reason.length < 5) throw new Error('Escriba el motivo de la suspensión (mínimo 5 caracteres).');
  return {
    cliente_id: String(i.cliente_id).trim(), product: product.key,
    name: text(i.name, 120, `el nombre ${product.de}`, { required: true }),
    domain: domain(i.domain), project: text(i.project, 80, 'El proyecto de Firebase'),
    plan, billing_cycle: i.billing_cycle || 'monthly', price, valid_until, grace_days: grace,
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
  if (inst.suspended) return { status: 'suspended', label: 'Suspendida', level: 'danger', days: null, billable: false };
  if (!inst.valid_until) return { status: 'none', label: 'Sin vencimiento', level: 'info', days: null, billable: true };
  const days = daysBetween(hoy, inst.valid_until);
  const lock = addDays(inst.valid_until, inst.grace_days ?? DEFAULT_GRACE);
  if (hoy >= lock) return { status: 'locked', label: 'Vencida · bloqueada', level: 'danger', days, billable: false };
  if (days < 0) return { status: 'grace', label: 'En gracia', level: 'warn', days, billable: true };
  if (days <= WARN_DAYS) return { status: 'due_soon', label: 'Vence pronto', level: 'warn', days, billable: true };
  return { status: 'active', label: 'Vigente', level: 'ok', days, billable: true };
}
export const needsCollection = (e) => ['due_soon', 'grace', 'locked', 'suspended'].includes(e.status);

/** Ingreso mensual recurrente de una instalación (las anuales se reparten en 12). Solo cuenta lo que hoy está generando. */
export const mrr = (inst, e = estado(inst)) => (e.billable && inst.price > 0 ? (inst.billing_cycle === 'annual' ? inst.price / 12 : inst.price) : 0);

/** Resumen por producto (y total) para el tablero. */
export function resumen(instalaciones, hoy = today()) {
  const out = Object.fromEntries(PRODUCT_KEYS.map((k) => [k, { total: 0, active: 0, mrr: 0, due: 0, locked: 0 }]));
  for (const i of instalaciones) {
    const r = out[i.product]; if (!r) continue;
    const e = estado(i, hoy);
    r.total++; if (e.status !== 'inactive') r.active++;
    r.mrr += mrr(i, e);
    if (['due_soon', 'grace'].includes(e.status)) r.due++;
    if (['locked', 'suspended'].includes(e.status)) r.locked++;
  }
  out.all = Object.values(out).reduce((a, r) => ({ total: a.total + r.total, active: a.active + r.active, mrr: a.mrr + r.mrr, due: a.due + r.due, locked: a.locked + r.locked }), { total: 0, active: 0, mrr: 0, due: 0, locked: 0 });
  return out;
}

export const cop = (n) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(n) || 0);
