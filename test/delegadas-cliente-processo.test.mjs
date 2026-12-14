// Parte 4a da auditoria: ao digitar/colar o número de um processo JÁ cadastrado na ficha "Delegar tarefa",
// o nome do cliente deve vir sozinho (celular e computador), sem sobrescrever o que a pessoa já escreveu.
// Dados fictícios. Porta 8815 (grupo diario-isolado).
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8815', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.72' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
for (const col of ['delegadas', 'processos', 'clientes']) for (const d of (await f('GET', '/api/db/' + col)).j.docs || []) await f('DELETE', '/api/db/' + col + '/' + d.id);
await f('PUT', '/api/db/config/backup', { ultimoEm: new Date().toISOString() });
const NUM = '5727644-22.2026.8.09.0107', NUM_CRU = '57276442220268090107';
await f('POST', '/api/db/clientes', { nome: 'Cooperativa Fictícia de Leite' });
await f('POST', '/api/db/processos', { numero: NUM, partes: 'Cooperativa x Fulano', cliente: 'Cooperativa Fictícia de Leite' });
const br = await chromium.launch(); const erros = [];
async function abrir(w, h) {
  const page = await (await br.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  await page.evaluate(() => document.querySelector('#drawer [data-tab="delegadas"]').click()); await page.waitForTimeout(1200);
  return page;
}
for (const [nome, w, h] of [['computador', 1280, 800], ['celular', 390, 844]]) {
  const page = await abrir(w, h);
  if (w > 700) { const id = (await f('POST', '/api/db/delegadas', { titulo: 'Tarefa de ' + nome, resp: '60456/GO', prioridade: 'Média', status: 'andamento', fatal: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), criadoEm: new Date().toISOString() })).j.id; await page.reload(); await page.waitForTimeout(3500); await page.evaluate(() => document.querySelector('#drawer [data-tab="delegadas"]').click()); await page.waitForTimeout(1200); await page.click('tr[data-dgl="' + id + '"] [data-dg="mais"]'); await page.waitForTimeout(300); await page.click('#dgDD .dg-dd-i >> text=Abrir a ficha completa'); } else await page.click('[data-dg="fichanova"]');
  await page.waitForTimeout(500);
  check(await page.locator('#dgf_processo').isVisible() && await page.locator('#dgf_cliente').isVisible(), nome + ': a ficha tem os campos Processo e Cliente');
  await page.fill('#dgf_processo', NUM); await page.waitForTimeout(300);
  check(await page.locator('#dgf_cliente').inputValue() === 'Cooperativa Fictícia de Leite', nome + ': número cadastrado puxa o cliente: ' + await page.locator('#dgf_cliente').inputValue());
  await page.fill('#dgf_cliente', ''); await page.fill('#dgf_processo', ''); await page.fill('#dgf_processo', NUM_CRU); await page.waitForTimeout(300);
  check(await page.locator('#dgf_cliente').inputValue() === 'Cooperativa Fictícia de Leite', nome + ': número só com dígitos também puxa o cliente');
  await page.fill('#dgf_cliente', 'Outro nome digitado'); await page.fill('#dgf_processo', NUM); await page.waitForTimeout(300);
  check(await page.locator('#dgf_cliente').inputValue() === 'Outro nome digitado', nome + ': não sobrescreve um cliente já escrito');
  await page.fill('#dgf_cliente', ''); await page.fill('#dgf_processo', '1234567-00.2026.8.09.0001'); await page.waitForTimeout(300);
  check(await page.locator('#dgf_cliente').inputValue() === '', nome + ': número desconhecido deixa o cliente vazio');
  await page.fill('#dgf_processo', NUM); await page.fill('#dgf_titulo', 'Tarefa de ' + nome); await page.click('[data-dgfa="salvar"]'); await page.waitForTimeout(1200);
  const d = ((await f('GET', '/api/db/delegadas')).j.docs || []).map(x => x.data).find(x => x.titulo === 'Tarefa de ' + nome);
  check(d && d.cliente === 'Cooperativa Fictícia de Leite', nome + ': a tarefa salva guarda o cliente: ' + JSON.stringify(d && d.cliente));
  await page.close();
}
check(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
