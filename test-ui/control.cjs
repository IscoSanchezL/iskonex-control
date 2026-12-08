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
  await step('menú: Resumen, Clientes y los cuatro productos separados', async () => {
    const n = (await p.locator('.nav a').allInnerTexts()).join(' | '); return { fail: !/Hotelex/.test(n) || !/Scrum/.test(n) || !/Vértice/.test(n) || !/Web/.test(n), msg: n.replace(/\n/g, ' ') };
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
      await llenar({ cliente_id: await p.locator('.modal [name=cliente_id] option', { hasText: 'Grupo Mar SAS' }).getAttribute('value'), name: nombre, stage: 'activo', plan, price: 239000, valid_until: '2027-03-01', domain: dom, project: `proj-${k}` });
      await guardar(); const t = await p.locator('#tabla-inst').innerText();
      return { fail: !t.includes(nombre) || !t.includes(dom), msg: t.replace(/\n/g, ' ').slice(0, 80) };
    });
  }
  await step('Hotelex no muestra lo de Scrum ni Vértice', async () => {
    await ir('#/p/hotelex'); const t = await p.locator('#tabla-inst').innerText(); return { fail: !t.includes('Hotel Mar') || t.includes('Mar Consultores') || t.includes('Farmacia Mar') };
  });
  await step('cada producto pinta su propio color (banda y menú)', async () => {
    const col = async (k) => { await ir(`#/p/${k}`); return p.locator('.pband').evaluate((e) => getComputedStyle(e).backgroundImage); };
    const [a, c, d, w] = [await col('hotelex'), await col('scrum'), await col('vertice'), await col('web')]; return { fail: new Set([a, c, d, w]).size !== 4, msg: 'cuatro colores distintos' };
  });
  await step('el cliente muestra sus tres productos con chips de colores', async () => {
    await ir('#/clientes'); const t = await p.locator('#tabla-clientes').innerText(); return { fail: !/Hotelex/.test(t) || !/Scrum/.test(t) || !/Vértice/.test(t), msg: t.replace(/\n/g, ' ').slice(0, 100) };
  });
  await step('la ficha del cliente agrupa por producto', async () => {
    await p.click('[data-act=ficha]'); await p.waitForSelector('.modal'); const t = await p.locator('.modal').innerText(); await p.keyboard.press('Escape');
    return { fail: !/Ana Dueña/.test(t) || !/Hotel Mar/.test(t) || !/Mar Consultores/.test(t) || !/Farmacia Mar/.test(t) };
  });

  console.log('— Cobro y reglas');
  await step('resumen: 3 clientes que pagan e ingreso mensual', async () => {
    await ir('#/resumen'); const t = await p.locator('main').innerText(); return { fail: !/3\s+Clientes que pagan/.test(t.replace(/\n/g, ' ')) && !/3\nInstalaciones/.test(t) || !/717\.000/.test(t), msg: t.replace(/\n/g, ' ').slice(0, 90) };
  });
  await step('suspender exige motivo y luego aparece en «Para cobrar»', async () => {
    await ir('#/p/hotelex'); await p.click('[data-act=edit-inst]'); await p.waitForSelector('.modal');
    await p.locator('.modal [name=suspended]').check(); await guardar(); const e = await p.locator('.modal .err').innerText();
    await llenar({ suspended_reason: 'Falta de pago de diciembre' }); await guardar();
    await ir('#/resumen'); const t = await p.locator('main').innerText(); return { fail: !/motivo/.test(e) || !/Hotel Mar/.test(t) || !/Suspendida/.test(t), msg: e };
  });
  console.log('— Etapas y pagos');
  const fila = (t) => p.locator('#tabla-inst tr', { hasText: t });
  await step('un prospecto en demostración no cuenta como ingreso ni como cobro', async () => {
    await ir('#/p/hotelex'); await p.click('[data-act=new-inst]'); await p.waitForSelector('.modal');
    await llenar({ cliente_id: await p.locator('.modal [name=cliente_id] option', { hasText: 'Grupo Mar SAS' }).getAttribute('value'), name: 'Hotel Demo', stage: 'demo' });
    await guardar(); const t = await p.locator('#tabla-inst').innerText();
    await ir('#/resumen'); const r = (await p.locator('main').innerText()).replace(/\n/g, ' ');
    return { fail: !/Hotel Demo[\s\S]*Demostración/.test(t) || !/3\s+Clientes que pagan/.test(r) || !/1 en prospecto o demo/.test(r) || /Para cobrar[\s\S]*Hotel Demo/.test(r), msg: r.slice(0, 90) };
  });
  await step('el filtro por etapa separa demostraciones de clientes', async () => {
    await ir('#/p/hotelex'); await p.locator('[data-etapa]').selectOption('demo'); await p.waitForTimeout(200);
    const t = await p.locator('#tabla-inst').innerText(); return { fail: !t.includes('Hotel Demo') || t.includes('Hotel Mar'), msg: t.replace(/\n/g, ' ').slice(0, 60) };
  });
  let hasta = '';
  await step('registrar el primer pago: exige referencia, activa el hotel y fija el vencimiento', async () => {
    await ir('#/p/hotelex'); await fila('Hotel Demo').click(); await p.waitForSelector('.modal'); await p.click('.modal [data-pay]'); await p.waitForSelector('.modal [name=amount]');
    await llenar({ amount: 239000, months: 1, method: 'transfer' }); await guardar(); const e = await p.locator('.modal .err').innerText();
    const prev = await p.locator('#prev').innerText(); hasta = /hasta (\d{4}-\d{2}-\d{2})/.exec(prev)?.[1] || '';
    await llenar({ reference: 'TRF-9' }); await guardar(); await p.waitForTimeout(300);
    await p.locator('[data-etapa]').selectOption(''); await p.waitForTimeout(200);
    const t = await fila('Hotel Demo').innerText();
    return { fail: !/referencia/.test(e) || !hasta || !t.includes(hasta) || !/Vigente/.test(t), msg: `${e} · hasta ${hasta}` };
  });
  await step('la pantalla Pagos lista el pago y suma lo cobrado del mes', async () => {
    await ir('#/pagos'); await p.waitForSelector('table'); const t = (await p.locator('main').innerText()).replace(/\n/g, ' ');
    return { fail: !/TRF-9/.test(t) || !/Hotel Demo/.test(t) || !/Cobrado este mes\s*\$?\s*239|239\.000[\s\S]*Cobrado este mes/.test(t) && !/239\.000/.test(t), msg: t.slice(0, 100) };
  });
  await step('la ficha de la instalación muestra su historial y ofrece reactivación', async () => {
    await ir('#/p/hotelex'); await fila('Hotel Demo').click(); await p.waitForSelector('#hist table'); const h = await p.locator('#hist').innerText();
    await p.click('.modal [data-pay]'); await p.waitForSelector('.modal [name=amount]'); const rest = await p.locator('.modal [name=restart]').count();
    await p.keyboard.press('Escape'); return { fail: !/TRF-9/.test(h) || rest !== 1, msg: h.replace(/\n/g, ' ').slice(0, 70) };
  });
  console.log('— Sitios web: anticipo y saldo a la entrega');
  const clienteId = async () => p.locator('.modal [name=cliente_id] option', { hasText: 'Grupo Mar SAS' }).getAttribute('value');
  await step('crear un sitio web: nace en «Cotización» y el saldo es todo el valor', async () => {
    await ir('#/p/web'); await p.click('[data-act=new-inst][data-p=web]'); await p.waitForSelector('.modal');
    const opts = await p.locator('.modal [name=stage] option').allInnerTexts(); const sinCiclo = await p.locator('.modal [name=billing_cycle]').count();
    await llenar({ cliente_id: await clienteId(), name: 'Sitio Mar', price: 3000000, domain: 'www.mar.example.com' }); await guardar();
    const t = (await p.locator('#tabla-inst').innerText()).replace(/\n/g, ' ');
    return { fail: !opts.includes('Cotización') || !opts.includes('Entregado') || sinCiclo !== 0 || !/Sitio Mar/.test(t) || !/3\.000\.000[\s\S]*3\.000\.000/.test(t) || !/Cotización/.test(t), msg: t.slice(0, 100) };
  });
  await step('anticipo manual con referencia: pasa a «En desarrollo» y baja el saldo', async () => {
    await fila('Sitio Mar').click(); await p.waitForSelector('.modal'); await p.click('.modal [data-pay]'); await p.waitForSelector('.modal [name=kind]');
    await llenar({ kind: 'anticipo', amount: 1500000, method: 'transfer' }); await guardar(); const e = await p.locator('.modal .err').innerText();
    await llenar({ reference: 'ANT-1' }); await guardar(); await p.waitForTimeout(300);
    const t = (await fila('Sitio Mar').innerText()).replace(/\n/g, ' ');
    return { fail: !/referencia/.test(e) || !/En desarrollo/.test(t) || !/1\.500\.000[\s\S]*1\.500\.000/.test(t), msg: t.slice(0, 100) };
  });
  await step('un sitio en desarrollo no aparece en «Para cobrar»', async () => {
    await ir('#/resumen'); const r = (await p.locator('main').innerText()).replace(/\n/g, ' '); return { fail: /Para cobrar[\s\S]*Sitio Mar/.test(r), msg: r.slice(0, 80) };
  });
  await step('el saldo a la entrega debe ser exacto y no puede pasarse', async () => {
    await ir('#/p/web'); await fila('Sitio Mar').click(); await p.waitForSelector('.modal'); await p.click('.modal [data-pay]'); await p.waitForSelector('.modal [name=kind]');
    await llenar({ kind: 'saldo', amount: 1000000, method: 'cash' }); await guardar(); const e1 = await p.locator('.modal .err').innerText();
    await llenar({ kind: 'abono', amount: 2000000 }); await guardar(); const e2 = await p.locator('.modal .err').innerText();
    return { fail: !/exactamente/.test(e1) || !/supera el saldo/.test(e2), msg: `${e1} | ${e2}` };
  });
  await step('el saldo exacto deja el sitio «Entregado» y «Pagado»; el historial lo muestra', async () => {
    await llenar({ kind: 'saldo', amount: 1500000 }); await guardar(); await p.waitForTimeout(300);
    const t = (await fila('Sitio Mar').innerText()).replace(/\n/g, ' ');
    await fila('Sitio Mar').click(); await p.waitForSelector('#hist table'); const h = (await p.locator('#hist').innerText()).replace(/\n/g, ' '); await p.keyboard.press('Escape');
    return { fail: !/Pagado/.test(t) || !/ANT-1/.test(h) || !/Anticipo/.test(h) || !/Saldo a la entrega/.test(h), msg: `${t.slice(0, 60)} | ${h.slice(0, 60)}` };
  });
  await step('el resumen y Pagos suman el sitio web sin tocar el ingreso mensual', async () => {
    await ir('#/resumen'); const r = (await p.locator('main').innerText()).replace(/\n/g, ' ');
    await ir('#/pagos'); await p.waitForSelector('table'); const g = (await p.locator('main').innerText()).replace(/\n/g, ' ');
    return { fail: !/Web/.test(r) || !/entregados/.test(r) || !/648\.000/.test(r) || !/ANT-1/.test(g) || !/3\.000\.000/.test(g), msg: r.slice(0, 80) };
  });
  console.log('— Entrega de una licencia (datos ficticios)');
  const hoyUI = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  await step('Mi empresa: sin ciudad no se guarda; con los datos del emisor sí', async () => {
    await ir('#/empresa'); await p.waitForSelector('#f-empresa');
    await p.fill('#f-empresa [name=name]', 'Emisor de Prueba'); await p.fill('#f-empresa [name=doc]', '1000000001'); await p.click('[data-act=save-empresa]'); await p.waitForTimeout(500);
    const e = await p.locator('#f-empresa .err').innerText();
    await p.fill('#f-empresa [name=city]', 'Ciudad de Prueba'); await p.fill('#f-empresa [name=address]', 'Calle 1 n.º 2-3'); await p.fill('#f-empresa [name=email]', 'emisor@example.com'); await p.fill('#f-empresa [name=phone]', '+57 300 000 0001');
    await p.click('[data-act=save-empresa]'); await p.waitForTimeout(700); await ir('#/clientes'); await ir('#/empresa');
    const c = await p.inputValue('#f-empresa [name=city]');
    return { fail: !/ciudad/i.test(e) || c !== 'Ciudad de Prueba', msg: e };
  });
  await step('crear el cliente con representante, y un hotel: el plan rellena topes, módulos y precio', async () => {
    await ir('#/clientes'); await p.click('[data-act=new-cli]'); await p.waitForSelector('.modal');
    await llenar({ name: 'Hotel Ficticio SAS', tax_id: '900000001-1', city: 'Ciudad de Prueba', owner_name: 'Persona de Prueba', owner_email: 'dueno@example.com', owner_phone: '+57 300 000 0002' }); await guardar();
    await ir('#/p/hotelex'); await p.click('[data-act=new-inst][data-p=hotelex]'); await p.waitForSelector('.modal');
    await llenar({ cliente_id: await p.locator('.modal [name=cliente_id] option', { hasText: 'Hotel Ficticio SAS' }).getAttribute('value'), name: 'Hotel Ficticio', domain: 'hotel.example.com' });
    const v = async () => ({ r: await p.inputValue('.modal [name=max_rooms]'), u: await p.inputValue('.modal [name=max_users]'), pr: await p.inputValue('.modal [name=price]'), mods: await p.locator('.modal [name^=mod_]').evaluateAll((l) => l.map((x) => x.checked)) });
    await p.selectOption('.modal [name=plan]', 'start'); const a = await v();
    await p.selectOption('.modal [name=plan]', 'pro'); const b2 = await v();
    await p.selectOption('.modal [name=plan]', 'enterprise'); await p.fill('.modal [name=max_rooms]', '45'); await p.waitForTimeout(100); const c2 = await v();
    await p.selectOption('.modal [name=plan]', 'plus'); const d = await v();
    const ok1 = a.r === '10' && a.u === '3' && a.pr === '170000' && a.mods.every((x) => !x) && b2.r === '20' && b2.u === '5' && b2.pr === '240000' && b2.mods.join() === 'false,true,true,true,true'
      && c2.pr === '375000' && d.r === '30' && d.u === '10' && d.pr === '300000' && d.mods.every(Boolean);
    await llenar({ stage: 'prospecto', valid_until: '2027-03-01', starts: '2026-12-20' }); await guardar();
    const t = await p.locator('#tabla-inst').innerText();
    return { fail: !ok1 || !/Hotel Ficticio/.test(t), msg: JSON.stringify([a.pr, b2.pr, c2.pr, d.pr]) };
  });
  const abrirHotel = async () => { await ir('#/p/hotelex'); await p.locator('#tabla-inst tr', { hasText: 'Hotel Ficticio' }).click(); await p.waitForSelector('.modal [data-ficha]'); };
  await step('«Generar contrato» con datos incompletos lista lo que falta y no genera nada', async () => {
    await abrirHotel(); await p.click('.modal [data-contrato]'); await p.waitForSelector('.modal li');
    const t = (await p.locator('.modal li').allInnerTexts()).join('|'); await p.keyboard.press('Escape');
    return { fail: !/Cliente: dirección/.test(t) || !/cédula del representante/.test(t) || !/calidad/.test(t) || /Mi empresa/.test(t), msg: t };
  });
  await step('completar el cliente y generar el contrato: número consecutivo y hoja con los datos', async () => {
    await ir('#/clientes'); await p.locator('#tabla-clientes tr', { hasText: 'Hotel Ficticio SAS' }).click(); await p.waitForSelector('.modal [data-edit-cli]'); await p.click('.modal [data-edit-cli]'); await p.waitForSelector('.modal [name=owner_doc]');
    await llenar({ address: 'Carrera 4 n.º 5-6', owner_doc: '1000000002', owner_role: 'representante legal' }); await guardar();
    await abrirHotel(); await p.click('.modal [data-contrato]'); await p.waitForSelector('.modal [name=puesta]'); await p.click('.modal [data-save]'); await p.waitForSelector('.hoja');
    const h = await p.locator('.hoja').innerText(); const sello = await p.locator('.modal header h2').last().innerText();
    return { fail: !/^CTR-\d{4}-001$/.test(sello) || !/Hotel Ficticio SAS/.test(h) || !/Persona de Prueba/.test(h) || !/trescientos mil pesos colombianos/.test(h) || !/plan Plus/.test(h) || !/Restaurante y bar/.test(h) || /borrador|\{\{|\[\[/i.test(h), msg: sello };
  });
  await step('la hoja se imprime limpia: sin botones ni resto de la pantalla', async () => {
    await p.evaluate(() => document.body.classList.add('printing')); await p.emulateMedia({ media: 'print' });
    const r = await p.evaluate(() => ({ app: getComputedStyle(document.querySelector('#app')).display, pie: getComputedStyle(document.querySelector('.modal footer')).display, cab: getComputedStyle(document.querySelector('.modal header')).display, hoja: getComputedStyle(document.querySelector('.hoja')).display }));
    await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => document.body.classList.remove('printing')); await p.keyboard.press('Escape');
    return { fail: r.app !== 'none' || r.pie !== 'none' || r.cab !== 'none' || r.hoja === 'none', msg: JSON.stringify(r) };
  });
  await step('el segundo contrato lleva el consecutivo 002 y el cliente los lista', async () => {
    await abrirHotel(); await p.click('.modal [data-contrato]'); await p.waitForSelector('.modal [name=puesta]'); await p.fill('.modal [name=puesta]', '500000'); await p.click('.modal [data-save]'); await p.waitForSelector('.hoja');
    const sello = await p.locator('.modal header h2').last().innerText(); const h = await p.locator('.hoja').innerText(); await p.keyboard.press('Escape');
    await ir('#/clientes'); await p.locator('#tabla-clientes tr', { hasText: 'Hotel Ficticio SAS' }).click(); await p.waitForSelector('#ctr-list table');
    const l = await p.locator('#ctr-list').innerText(); await p.click('#ctr-list [data-ctr]'); await p.waitForSelector('.hoja'); const otra = await p.locator('.hoja').innerText(); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    return { fail: !/-002$/.test(sello) || !/500\.000 pesos colombianos/.test(h) || !/-001/.test(l) || !/-002/.test(l) || !/Contrato n\.º CTR-/.test(otra), msg: l.replace(/\n/g, ' ').slice(0, 80) };
  });
  await step('ficha de licencia: HXLIC1 que se decodifica al plan, topes, módulos y vencimiento', async () => {
    await abrirHotel(); await p.click('.modal [data-ficha]'); await p.waitForSelector('textarea.ficha');
    const t = await p.inputValue('textarea.ficha'); const f = await p.evaluate((x) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.slice(7)), (c) => c.charCodeAt(0)))), t);
    const instr = await p.locator('.modal').last().innerText(); await p.keyboard.press('Escape');
    return { fail: !t.startsWith('HXLIC1.') || f.plan !== 'plus' || f.max_rooms !== 30 || f.max_users !== 10 || f.valid_until !== '2027-03-01' || f.lock_from !== '2027-03-08' || f.starts !== '2026-12-20' || f.trial !== false || f.currency !== 'COP' || !/Importar ficha/.test(instr), msg: JSON.stringify(f).slice(0, 80) };
  });
  await step('lista de entrega: la casilla pone la fecha de hoy, se guarda y vuelve a salir marcada', async () => {
    await abrirHotel(); await p.check('.modal [name=dl_cotizacion]'); const d = await p.inputValue('.modal [name=dd_cotizacion]'); await p.fill('.modal [name=dd_dominio]', '2026-12-15'); await guardar();
    await abrirHotel(); const a = await p.isChecked('.modal [name=dl_cotizacion]'), b2 = await p.isChecked('.modal [name=dl_dominio]'), c2 = await p.isChecked('.modal [name=dl_contrato]'), n = await p.locator('.modal [name^=dl_]').count();
    await p.keyboard.press('Escape'); return { fail: d !== hoyUI || !a || !b2 || c2 || n !== 10, msg: `${d} · ${n} puntos` };
  });
  await step('registrar un pago de Hotelex ofrece la ficha nueva', async () => {
    await abrirHotel(); await p.click('.modal [data-pay]'); await p.waitForSelector('.modal [name=months]'); await llenar({ reference: 'TRF-9' }); await guardar(); await p.waitForSelector('textarea.ficha');
    const f = await p.evaluate((x) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.slice(7)), (c) => c.charCodeAt(0)))), await p.inputValue('textarea.ficha'));
    await p.keyboard.press('Escape'); return { fail: f.valid_until !== '2027-04-01', msg: f.valid_until };
  });
  await step('comprobante CP-AAAA-NNN: faltan datos del cliente (NIT) y no se genera hasta completarlos', async () => {
    await p.evaluate(() => { location.hash = '#/pagos'; }); await p.waitForSelector('[data-comprobante]');
    const fila = p.locator('#app tr', { hasText: 'Hotel Demo' }).first(); await fila.locator('[data-comprobante]').click(); await p.waitForTimeout(600);
    const t = await p.locator('.toast').allInnerTexts(); const hoja = await p.locator('.hoja').count();
    return { fail: !/NIT o documento/.test(t.join(' ')) || hoja !== 0, msg: t.join(' | ').slice(0, 80) };
  });
  await step('comprobante: se genera con consecutivo, datos del emisor, leyendas y valor sin IVA; queda inmutable', async () => {
    p.once('dialog', (d) => d.accept());
    await abrirHotel(); await p.waitForSelector('#hist [data-comprobante]'); await p.click('#hist [data-comprobante]'); await p.waitForSelector('.hoja');
    const h = await p.locator('.hoja').innerText(), sello = await p.locator('.modal header h2').last().innerText(); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    const ok1 = /^CP-\d{4}-001$/.test(sello) && /comprobante de pago/i.test(h) && /Emisor de Prueba/.test(h) && /1000000001/.test(h) && /Ciudad de Prueba/.test(h) && /emisor@example\.com/.test(h) && /No responsable de IVA/.test(h)
      && /Hotel Ficticio SAS/.test(h) && /900000001-1/.test(h) && /Licencia Hotelex · plan Plus · Hotel Ficticio/.test(h) && /periodo cubierto/i.test(h) && /300\.000 COP \(sin IVA\)/.test(h) && /Transferencia/.test(h) && /TRF-9/.test(h)
      && /No responsable de IVA\. No es factura electrónica de venta/.test(h) && !/cuenta de cobro|borrador/i.test(h);
    await abrirHotel(); await p.click('#hist [data-comprobante]'); await p.waitForSelector('.hoja'); const otra = await p.locator('.modal header h2').last().innerText(); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    return { fail: !ok1 || otra !== sello, msg: sello };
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

  await step('en celular, Mi empresa y la hoja del comprobante caben sin desplazamiento horizontal', async () => {
    await q.evaluate(() => { location.hash = '#/empresa'; }); await q.waitForSelector('#f-empresa'); const a = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await q.evaluate(() => { location.hash = '#/pagos'; }); await q.waitForSelector('[data-comprobante]'); await q.locator('tr', { hasText: 'Hotel Ficticio' }).locator('[data-comprobante]').first().click(); await q.waitForSelector('.hoja'); const b3 = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    return { fail: a > 1 || b3 > 1, msg: `${a}px · ${b3}px` };
  });

  console.log('Errores JS:', errs.length ? [...new Set(errs)] : 'ninguno');
  await b.close(); console.log(bad ? `${bad} FALLAS` : 'TODO BIEN', `(${ok} pasos bien)`); process.exit(bad ? 1 : 0);
})();
