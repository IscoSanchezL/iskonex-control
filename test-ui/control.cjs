// Prueba de pantalla de ISKONEX Control (Playwright contra los emuladores).
//   npm run emulators · npm run seed:emulator · npm run build:emulator && node scripts/serve.mjs dist-emulator 5174
//   node test-ui/control.cjs
const { chromium } = require('playwright');
const BASE = process.env.CONTROL_URL || 'http://127.0.0.1:5174/';
const errs = []; let ok = 0, bad = 0;
const step = async (name, fn) => {
  const t0 = Date.now();
  try { const r = await fn(); const good = !(r && r.fail); good ? ok++ : bad++; console.log(good ? 'OK  ' : 'FALLA', name, `(${Date.now() - t0} ms)`, r && r.msg !== undefined ? r.msg : ''); }
  catch (e) { bad++; console.log('FALLA', name, '→', e.message.split('\n')[0]); }
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 } }); ctx.setDefaultTimeout(7000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 150)); });
  const entrar = async (email) => { await p.waitForFunction(() => window.__emuGoogleLogin); await p.evaluate((e) => window.__emuGoogleLogin(e), email); };
  const ir = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(400); };
  const guardar = async () => { await p.click('.modal [data-save]'); await p.waitForTimeout(900); };
  const llenar = async (o) => { for (const [k, v] of Object.entries(o)) { const el = p.locator(`.modal [name=${k}]`); if ((await el.evaluate((e) => e.tagName)) === 'SELECT') await el.selectOption(v); else await el.fill(String(v)); } };

  console.log('— Entrada');
  await p.goto(BASE);
  await step('sin sesión se ve la pantalla de entrada', async () => { await p.waitForSelector('[data-act=login]'); });
  await step('una cuenta de Google que no es administrador NO entra', async () => {
    await entrar('otro@control.test'); await p.waitForSelector('.err[role=alert]');
    const t = await p.locator('.err[role=alert]').innerText(); return { fail: !/no está autorizada/.test(t) || (await p.locator('.shell').count()) > 0, msg: t };
  });
  await step('el administrador entra y ve el resumen vacío', async () => {
    await entrar('admin@control.test'); await p.waitForSelector('.shell');
    const t = await p.locator('main').innerText(); return { fail: !/Nada por cobrar/.test(t), msg: t.replace(/\n/g, ' | ').slice(0, 80) };
  });

  console.log('— Clientes');
  await step('menú: Resumen, Clientes y los tres productos separados', async () => {
    const n = (await p.locator('.nav a').allInnerTexts()).join(' | '); return { fail: !/Hotelex/.test(n) || !/Scrum/.test(n) || !/Vértice/.test(n), msg: n.replace(/\n/g, ' ') };
  });
  await ir('#/clientes');
  await step('crear cliente con propietario, correo y teléfono', async () => {
    await p.click('[data-act=new-cli]'); await p.waitForSelector('.modal');
    await llenar({ name: 'Grupo Mar SAS', owner_name: 'Ana Dueña', owner_email: 'Ana@Example.com', owner_phone: '+57 300 111 2222', email: 'info@example.com', phone: '601 555 1234', city: 'Cartagena' });
    await guardar(); const t = await p.locator('#tabla-clientes').innerText();
    return { fail: !/Grupo Mar SAS/.test(t) || !/ana@example\.com/.test(t), msg: t.replace(/\n/g, ' ').slice(0, 90) };
  });
  await step('un correo inválido se rechaza dentro de la ventana', async () => {
    await p.click('[data-act=new-cli]'); await p.waitForSelector('.modal'); await llenar({ name: 'X', owner_email: 'no-es-correo' }); await guardar();
    const e = await p.locator('.modal .err').innerText(); await p.keyboard.press('Escape'); return { fail: !/correo inválido/.test(e), msg: e };
  });

  console.log('— Productos separados');
  const casos = [['hotelex', 'Hotel Mar', 'Hotel', 'pro', 'hotel.iskonex.com'], ['scrum', 'Mar Consultores', 'Empresa', 'por-definir', 'scrum.iskonex.com'], ['vertice', 'Farmacia Mar', 'Negocio', 'por-definir', 'vertice.iskonex.com']];
  for (const [k, nombre, unidad, plan, dom] of casos) {
    await ir(`#/p/${k}`);
    await step(`${k}: crear ${unidad.toLowerCase()} y verlo solo en su producto`, async () => {
      await p.click(`[data-act=new-inst][data-p=${k}]`); await p.waitForSelector('.modal');
      await llenar({ cliente_id: await p.locator('.modal [name=cliente_id] option', { hasText: 'Grupo Mar SAS' }).getAttribute('value'), name: nombre, plan, price: 239000, valid_until: '2027-03-01', domain: dom, project: `proj-${k}` });
      await guardar(); const t = await p.locator('#tabla-inst').innerText();
      return { fail: !t.includes(nombre) || !t.includes(dom), msg: t.replace(/\n/g, ' ').slice(0, 80) };
    });
  }
  await step('Hotelex no muestra lo de Scrum ni Vértice', async () => {
    await ir('#/p/hotelex'); const t = await p.locator('#tabla-inst').innerText(); return { fail: !t.includes('Hotel Mar') || t.includes('Mar Consultores') || t.includes('Farmacia Mar') };
  });
  await step('cada producto pinta su propio color (banda y menú)', async () => {
    const col = async (k) => { await ir(`#/p/${k}`); return p.locator('.pband').evaluate((e) => getComputedStyle(e).backgroundImage); };
    const [a, c, d] = [await col('hotelex'), await col('scrum'), await col('vertice')]; return { fail: new Set([a, c, d]).size !== 3, msg: 'tres colores distintos' };
  });
  await step('el cliente muestra sus tres productos con chips de colores', async () => {
    await ir('#/clientes'); const t = await p.locator('#tabla-clientes').innerText(); return { fail: !/Hotelex/.test(t) || !/Scrum/.test(t) || !/Vértice/.test(t), msg: t.replace(/\n/g, ' ').slice(0, 100) };
  });
  await step('la ficha del cliente agrupa por producto', async () => {
    await p.click('[data-act=ficha]'); await p.waitForSelector('.modal'); const t = await p.locator('.modal').innerText(); await p.keyboard.press('Escape');
    return { fail: !/Ana Dueña/.test(t) || !/Hotel Mar/.test(t) || !/Mar Consultores/.test(t) || !/Farmacia Mar/.test(t) };
  });

  console.log('— Cobro y reglas');
  await step('resumen: 3 instalaciones activas e ingreso mensual', async () => {
    await ir('#/resumen'); const t = await p.locator('main').innerText(); return { fail: !/3\s+Instalaciones activas/.test(t.replace(/\n/g, ' ')) && !/3\nInstalaciones/.test(t) || !/717\.000/.test(t), msg: t.replace(/\n/g, ' ').slice(0, 90) };
  });
  await step('suspender exige motivo y luego aparece en «Para cobrar»', async () => {
    await ir('#/p/hotelex'); await p.click('[data-act=edit-inst]'); await p.waitForSelector('.modal');
    await p.locator('.modal [name=suspended]').check(); await guardar(); const e = await p.locator('.modal .err').innerText();
    await llenar({ suspended_reason: 'Falta de pago de diciembre' }); await guardar();
    await ir('#/resumen'); const t = await p.locator('main').innerText(); return { fail: !/motivo/.test(e) || !/Hotel Mar/.test(t) || !/Suspendida/.test(t), msg: e };
  });
  await step('los datos siguen ahí tras recargar la página', async () => {
    await p.reload(); await p.waitForSelector('.shell'); await ir('#/clientes'); const t = await p.locator('#tabla-clientes').innerText(); return { fail: !/Grupo Mar SAS/.test(t) };
  });
  await step('búsqueda de clientes por nombre de instalación', async () => {
    await p.fill('[data-q]', 'farmacia'); await p.waitForTimeout(200); const t = await p.locator('#tabla-clientes').innerText(); await p.fill('[data-q]', 'zzz'); await p.waitForTimeout(200);
    return { fail: !/Grupo Mar/.test(t) || !/Sin clientes/.test(await p.locator('#tabla-clientes').innerText()) };
  });
  await step('salir devuelve a la pantalla de entrada', async () => { await p.click('[data-act=logout]'); await p.waitForSelector('[data-act=login]'); });

  console.log('— Celular');
  const m = await b.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }); m.setDefaultTimeout(7000);
  const q = await m.newPage(); q.on('pageerror', (e) => errs.push(e.message));
  await step('en celular no hay desplazamiento horizontal y el menú se abre', async () => {
    await q.goto(BASE + '#/clientes'); await q.waitForFunction(() => window.__emuGoogleLogin); await q.evaluate(() => window.__emuGoogleLogin('admin@control.test')); await q.waitForSelector('.shell');
    const ancho = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); await q.click('[data-act=menu]'); await q.waitForTimeout(300);
    const vis = await q.locator('.side.open').count(); return { fail: ancho > 1 || !vis, msg: `exceso ${ancho}px` };
  });

  console.log('Errores JS:', errs.length ? [...new Set(errs)] : 'ninguno');
  await b.close(); console.log(bad ? `${bad} FALLAS` : 'TODO BIEN', `(${ok} pasos bien)`); process.exit(bad ? 1 : 0);
})();
