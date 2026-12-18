// Parte 4b da auditoria: no cadastro de NOVO processo, a busca de clientes já cadastrados para vincular
// precisa funcionar (celular e computador): digitar parte do nome mostra sugestões visíveis e clicáveis,
// escolher vira "chip", a seta ▾ abre a lista completa com busca. Dados fictícios.
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.73' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
for (const col of ['processos', 'clientes', 'casos', 'termosAcordo', 'alvaras']) for (const d of (await f('GET', '/api/db/' + col)).j.docs || []) await f('DELETE', '/api/db/' + col + '/' + d.id);
await f('PUT', '/api/db/config/backup', { ultimoEm: new Date().toISOString() });
const nomes = ['Ana Beatriz Fictícia', 'Bruno Cardoso Teste', 'Cooperativa Mista Fictícia', 'Daniela Souza Exemplo', 'Eduardo Lima Modelo', 'Fátima Ribeiro Teste', 'Gustavo Alves Exemplo', 'Helena Martins Teste', 'Ivo Pereira Modelo', 'João Antônio Fictício', 'Karla Nunes Teste', 'Luís Carvalho Exemplo'];
for (let i = 0; i < nomes.length; i++) await f('PUT', '/api/db/clientes/cl' + i, { nome: nomes[i], pagador: 'cliente', criadoEm: new Date().toISOString() });
const br = await chromium.launch(); const erros = [];
for (const [nome, w, h] of [['celular', 390, 700], ['computador', 1280, 800]]) {
  const page = await (await br.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  await page.evaluate(() => document.querySelector('#drawer [data-tab="processos"]').click()); await page.waitForTimeout(900);
  await page.click('[data-pr="novo"]'); await page.waitForTimeout(500);
  // por onde a sugestão é vista: o primeiro item precisa estar dentro da janela e receber o toque (nada por cima)
  const ve = async () => page.evaluate(() => {
    const it = document.querySelector('#pr_sug .cli-sug-item'); if (!it) return { n: 0 };
    it.scrollIntoView({ block: 'nearest' }); const r = it.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, top = document.elementFromPoint(cx, cy);
    return { n: document.querySelectorAll('#pr_sug .cli-sug-item').length, visivel: r.width > 20 && r.height > 10 && cy > 0 && cy < innerHeight && cx > 0 && cx < innerWidth, recebeToque: !!top && (top === it || it.contains(top)), cobertoPor: top ? (top.className || top.tagName) : '' };
  });
  await page.fill('#pr_cli', 'coop'); await page.waitForTimeout(400);
  let v = await ve();
  check(v.n >= 1 && v.visivel && v.recebeToque, nome + ': digitar "coop" mostra a sugestão visível e tocável: ' + JSON.stringify(v));
  await page.fill('#pr_cli', 'fatima'); await page.waitForTimeout(400); v = await ve();
  check(v.n >= 1, nome + ': a busca ignora acento ("fatima" acha Fátima): ' + v.n);
  await page.fill('#pr_cli', 'coop'); await page.waitForTimeout(300);
  await page.locator('#pr_sug .cli-sug-item').first().click(); await page.waitForTimeout(300);
  check(/Cooperativa Mista/.test(await page.locator('#pr_chips').innerText()), nome + ': tocar na sugestão vincula o cliente (chip)');
  await page.click('.cli-seta'); await page.waitForTimeout(400);
  check(await page.locator('#pr_clisq').isVisible(), nome + ': a seta ▾ abre a lista completa com busca');
  await page.fill('#pr_clisq', 'souza'); await page.waitForTimeout(300);
  v = await ve();
  check(v.n >= 1 && v.visivel && v.recebeToque, nome + ': buscar na lista completa funciona e é tocável: ' + JSON.stringify(v));
  await page.locator('#pr_sugl .cli-sug-item').first().click(); await page.waitForTimeout(300);
  check(/Daniela Souza/.test(await page.locator('#pr_chips').innerText()) && /Cooperativa Mista/.test(await page.locator('#pr_chips').innerText()), nome + ': escolher na lista completa também vincula (dois chips)');
  if (process.env.FOTOS) { await page.fill('#pr_cli', 'a'); await page.waitForTimeout(300); await page.screenshot({ path: process.env.FOTOS + '/pr-cli-' + nome + '.png' }); }
  await page.close();
}
check(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
