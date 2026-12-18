// Quadro da Agenda: tocar no cartão abre a ficha da tarefa; atalho de copiar o número do processo no cartão; botões e arrasto continuam.  Use: node test/rodar.mjs agenda-cartao-ficha
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.91' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const dia = n => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
for (const d of (await f('GET', '/api/db/agenda')).j.docs || []) if ((d.data || {}).titulo && /^CF /.test(d.data.titulo)) await f('DELETE', '/api/db/agenda/' + d.id);
await f('POST', '/api/db/agenda', { tipo: 'prazo', titulo: 'CF contestação', cliente: 'Cliente CF', processo: '5142731-43.2021.8.09.0107', data: dia(0), situacao: 'afazer', concluido: false, criadoEm: agora });
await f('POST', '/api/db/agenda', { tipo: 'tarefa', titulo: 'CF tarefa sem processo', cliente: '', processo: '', data: dia(2), situacao: 'afazer', concluido: false, criadoEm: agora });
const br = await chromium.launch(); const erros = [];
async function abrir(w, h) {
  const page = await (await br.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  return page;
}
const aberta = (page) => page.evaluate(() => { const o = document.getElementById('overlayAgDet'); return !!o && o.classList.contains('show'); });
for (const larg of [1440, 390]) {
  const page = await abrir(larg, larg < 600 ? 844 : 900);
  await page.evaluate(() => document.querySelector('#drawer [data-tab="agenda"]').click()); await page.waitForTimeout(900);
  await page.evaluate(() => { const l = document.querySelector('[data-ag="vista"][data-v="lista"]'); l && l.click(); const b = document.querySelector('.ag-sub [data-v="quadro"]'); b && b.click(); }); await page.waitForTimeout(900);
  // no celular o Quadro mostra uma coluna por vez: abre a aba da coluna onde o cartão está
  const mostrar = async () => { await page.evaluate(() => { const c = [...document.querySelectorAll('.ag-quadro .ag-kc')].find(x => /CF contestação/.test(x.textContent)); const col = c && c.closest('[data-agcol]'); const ab = col && document.querySelector('.ag-qaba[data-v="' + col.getAttribute('data-agcol') + '"]'); if (ab && ab.getBoundingClientRect().width) ab.click(); }); await page.waitForTimeout(400); };
  await mostrar();
  const cartao = page.locator('.ag-quadro .ag-kc', { hasText: 'CF contestação' }).first();
  if (process.env.PRINTS) { await cartao.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); } if (process.env.PRINTS) await page.screenshot({ path: process.env.PRINTS + '/quadro-' + larg + '.png' });
  check(await cartao.count() === 1, larg + 'px: o cartão aparece no quadro');
  check(await cartao.locator('[data-pbcp]').count() === 1 && /5142731-43\.2021\.8\.09\.0107/.test(await cartao.locator('[data-pbcp]').getAttribute('data-pbcp')), larg + 'px: o cartão tem o atalho de copiar o número do processo');
  check((await page.locator('.ag-quadro .ag-kc', { hasText: 'CF tarefa sem processo' }).first().locator('[data-pbcp]').count()) === 0, larg + 'px: sem processo, sem atalho de copiar');
  const tam = await cartao.locator('[data-pbcp]').evaluate(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  check(tam[0] >= 32 && tam[1] >= 32, larg + 'px: o atalho de copiar é tocável (' + tam + ')');
  const antes = await cartao.boundingBox();
  await cartao.locator('[data-pbcp]').click({ force: false }); await page.waitForTimeout(500);
  check(!(await aberta(page)), larg + 'px: copiar não abre a ficha');
  check(/Número copiado/.test(await page.evaluate(() => document.body.innerText)), larg + 'px: aparece "Número copiado."');
  await cartao.locator('.kc-mm').click(); await cartao.locator('[data-ag="adiar"]').click(); await page.waitForTimeout(500);
  check(!(await aberta(page)), larg + 'px: "Adiar" continua abrindo só o adiamento, não a ficha');
  await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
  await mostrar(); await cartao.locator('.kc-nome').click(); await page.waitForTimeout(600);
  check(await aberta(page) && /CF contestação/.test(await page.locator('#agdC').innerText()), larg + 'px: tocar no título abre a ficha da tarefa');
  await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
  await mostrar(); await cartao.locator('.kc-chips').click({ position: { x: 3, y: 3 } }).catch(() => cartao.click({ position: { x: 8, y: 8 } })); await page.waitForTimeout(600);
  check(await aberta(page), larg + 'px: tocar em outra parte do cartão também abre a ficha');
  await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
  check(await cartao.getAttribute('draggable') === 'true', larg + 'px: o cartão continua podendo ser arrastado');
  await page.close();
}
check(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
for (const d of (await f('GET', '/api/db/agenda')).j.docs || []) if ((d.data || {}).titulo && /^CF /.test(d.data.titulo)) await f('DELETE', '/api/db/agenda/' + d.id);
await br.close();
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
