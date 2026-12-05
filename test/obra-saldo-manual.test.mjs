// Saldo da conta da obra: além do cálculo (aportes − gastos), o proprietário digita o saldo que o banco mostra (botão "Saldo" na aba Construção) e o app lança a diferença
// como "ajuste de saldo" (nem aporte, nem gasto, nem receita); o saldo do extrato da conta da obra também pode ajustar, como na PF e na PJ. Dá para excluir o ajuste.
// Grupo 'principal':  node test/rodar.mjs obra-saldo-manual
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.96' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + '/api/db/' + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
const lista = async (c) => ((await (await api('GET', c)).json()).docs || []).map((d) => ({ id: d.id, ...d.data }));
for (const c of ['obraMov', 'extratos', 'config', 'despesas', 'receitasManuais', 'saldos']) for (const d of await lista(c)) await api('DELETE', c + '/' + d.id);
await api('PUT', 'config/backup', { ultimoEm: agora });
await api('PUT', 'config/obra', { nome: 'Casa', criada: true, orcamentoTotal: 100000, criadoEm: agora, financiamento: { status: 'estimado', valor: 0 }, etapas: [{ id: 'e1', nome: 'Alvenaria', orcado: 20000, status: 'andamento', ordem: 1 }] });
await api('PUT', 'obraMov/a1', { tipo: 'aporte', origem: 'pf', data: dia(-5), valor: 10000, criadoEm: agora });
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 900 } }); const page = await ctx.newPage(); const erros = []; page.on('pageerror', (e) => erros.push(e.message));
await page.route(/fonts\./, (r) => r.abort()); await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) {} });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3200);
const txt = (s) => page.evaluate((s) => (document.querySelector(s) || {}).innerText || '', s).then((x) => x.replace(/\s+/g, ' '));
const conteudo = (s) => page.evaluate((s) => (document.querySelector(s) || {}).textContent || '', s).then((x) => x.replace(/\s+/g, ' '));
const irObra = async () => { await page.evaluate(() => document.querySelector('[data-tab="obra"]').click()); await page.waitForTimeout(1200); };
await irObra();
check(await page.locator('#obraSaldoBtn').count() === 1, 'a aba Construção tem o botão "Saldo" (atualizar o saldo da conta da obra)');
check(/R\$\s?10\.000,00/.test(await txt('#obraWrap .rs-hero')), 'o saldo calculado pelo app é R$ 10.000,00');
await page.click('#obraSaldoBtn'); await page.waitForTimeout(500);
check(await page.evaluate(() => document.getElementById('overlayObraForm').classList.contains('show')) && /Saldo da conta da obra no app: R\$\s?10\.000,00/.test(await txt('#obraFormCorpo')), 'abre a folha mostrando o saldo do app (R$ 10.000,00)');
await page.fill('#of_valor', '9500.5'); await page.waitForTimeout(300);
check(/ajuste de − R\$\s?499,50/.test(await txt('#of_aviso')), 'avisa que vai lançar um ajuste de − R$ 499,50');
await page.fill('#of_obs', 'conferi no app do Sicoob'); await page.click('#obraFormSalvar'); await page.waitForTimeout(1500);
let mov = (await lista('obraMov')).filter((m) => m.tipo === 'ajuste');
check(mov.length === 1 && mov[0].valor === -499.5 && mov[0].saldoInformado === 9500.5 && mov[0].saldoAntes === 10000 && mov[0].origem === 'manual' && mov[0].obs === 'conferi no app do Sicoob', 'o ajuste fica gravado: −R$ 499,50 (o banco mostrava 9.500,50, o app tinha 10.000,00)');
await irObra();
check(/R\$\s?9\.500,50/.test(await txt('#obraWrap .rs-hero')), 'o saldo da obra no app passa a R$ 9.500,50');
const lst = await conteudo('#obraWrap');
check(/Ajuste de saldo/.test(lst) && /o banco mostrava R\$\s?9\.500,50, o app tinha R\$\s?10\.000,00/.test(lst) && /ajustes de saldo R\$\s?499,50/.test(lst), 'a lista "Dinheiro da obra" mostra o ajuste e a nota do saldo o inclui');
check((await lista('despesas')).length === 0 && (await lista('receitasManuais')).length === 0 && (await lista('obraMov')).filter((m) => m.tipo === 'gasto' || m.tipo === 'aporte').length === 1, 'o ajuste não é gasto, aporte, despesa nem receita');
// mesmo valor: nada a ajustar
await page.click('#obraSaldoBtn'); await page.waitForTimeout(400); await page.fill('#of_valor', '9500.50'); await page.waitForTimeout(300);
check(/Já bate/.test(await txt('#of_aviso')), 'saldo igual ao do app: "Já bate: nada a ajustar"');
await page.click('#obraFormSalvar'); await page.waitForTimeout(1200);
check((await lista('obraMov')).filter((m) => m.tipo === 'ajuste').length === 1, 'e não cria um segundo ajuste');
// sem valor: recusa
await page.click('#obraSaldoBtn'); await page.waitForTimeout(400); await page.click('#obraFormSalvar'); await page.waitForTimeout(400);
check(/Informe o saldo/.test(await txt('#obraFormErro')), 'sem o saldo, o app pede para informar');
await page.evaluate(() => document.getElementById('overlayObraForm').classList.remove('show')); await page.waitForTimeout(200);
// excluir o ajuste devolve o saldo calculado
await page.evaluate((id) => document.querySelector('[data-ob-del="' + id + '"]').click(), mov[0].id); await page.waitForTimeout(500);
check(/este ajuste de saldo/.test(await txt('#obraFormCorpo')), 'excluir pergunta por "este ajuste de saldo"');
await page.click('#obraFormSalvar'); await page.waitForTimeout(1500);
check((await lista('obraMov')).filter((m) => m.tipo === 'ajuste').length === 0, 'o ajuste foi excluído');
await irObra(); check(/R\$\s?10\.000,00/.test(await txt('#obraWrap .rs-hero')), 'o saldo volta a R$ 10.000,00');

console.log('\n— Saldo do extrato da conta da obra');
await api('PUT', 'config/extratos', { contas: { 'sicoob-1-1': { coluna: 'pf', rotulo: 'Sicoob obra', banco: 'Sicoob', confirmada: true, obra: true } }, pastaId: 'p', pastaNome: 'Extratos' });
await api('PUT', 'extratos/arq_ob1', { tipo: 'arquivo', fileId: 'ob1', titulo: 'extrato-obra', lidoEm: agora, status: 'pendente', motivo: '', chave: 'sicoob-1-1', banco: 'Sicoob', tipoConta: 'pf', ag: '', cc: '1', titular: {}, de: dia(-10), ate: dia(-1), emitido: agora, saldoAtual: 980000, saldoNovo: true, nTotal: 0, lanc: [], todas: [] });
await page.reload(); await page.waitForTimeout(3500);
await page.evaluate(() => document.querySelector('[data-tab="extratos"]').click()); await page.waitForTimeout(1200);
await page.click('#extConferir'); await page.waitForTimeout(1200);
const corpo = await txt('#extCorpo');
check(/Saldo da conta da obra/.test(corpo) && /Diferença de R\$\s?200,00/.test(corpo) && await page.locator('#extCorpo input[data-saldo="obra"]:checked').count() === 1, 'a conferência mostra a diferença (R$ 200,00) e oferece, já marcado, "Atualizar o saldo da conta da obra no app para R$ 9.800,00"');
await page.click('#extConfirmarBtn'); await page.waitForTimeout(2500);
mov = (await lista('obraMov')).filter((m) => m.tipo === 'ajuste');
check(mov.length === 1 && mov[0].valor === -200 && mov[0].origem === 'extrato' && mov[0].saldoInformado === 9800, 'confirmar lança o ajuste de −R$ 200,00 com origem "extrato" (saldo 9.800,00)');
await irObra(); check(/R\$\s?9\.800,00/.test(await txt('#obraWrap .rs-hero')) && /Ajuste de saldo \(extrato\)/.test(await conteudo('#obraWrap')), 'a obra passa a R$ 9.800,00 e a lista mostra "Ajuste de saldo (extrato)"');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
for (const c of ['obraMov', 'extratos', 'config']) for (const d of await lista(c)) await api('DELETE', c + '/' + d.id);
await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
