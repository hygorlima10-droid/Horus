// Excluir um extrato já enviado ao app e ainda não conferido: botão "Excluir" no cartão de "Para conferir", pede confirmação, nada é lançado,
// o cartão some (e o selo do menu), o arquivo fica no Histórico como "excluído" e "Ler de novo" o traz de volta; os outros cartões não mudam.
// Grupo 'telas-isoladas':  node test/rodar.mjs extratos-excluir
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816', TOK = 'tok-dono-0000000000000000000000000001';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (m, p, b) => fetch(B + '/api/db/' + p, { method: m, headers: { cookie: 'sessao=' + TOK, 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined });
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
const arq = (id, titulo, chave, banco, cc, lanc) => api('PUT', 'extratos/arq_' + id, { tipo: 'arquivo', fileId: id, titulo, lidoEm: agora, status: 'pendente', motivo: '', chave, banco, tipoConta: 'pf', ag: '', cc, titular: {}, de: dia(-14), ate: dia(-1), emitido: agora, saldoAtual: null, saldoNovo: false, nTotal: lanc.length, lanc, todas: lanc.map((l) => [l.d, l.v, l.s]) });
const lc = (h, d, s, v) => ({ h, d, s, n: '', o: '', v });
for (const d of (await (await api('GET', 'extratos')).json()).docs || []) await api('DELETE', 'extratos/' + d.id);
await api('PUT', 'config/extratos', { contas: { 'sicoob|pf|1': { coluna: 'pf', rotulo: 'Sicoob PF · cc 1', banco: 'Sicoob', confirmada: true }, 'itau|pf|2': { coluna: 'pf', rotulo: 'Itaú PF · cc 2', banco: 'Itaú', confirmada: true } }, pastaId: 'p', pastaNome: 'Extratos' });
await arq('xa', 'comprovante_03-12-2026', 'sicoob|pf|1', 'Sicoob', '1', [lc('h1', dia(-3), 'MERCADO', -8000), lc('h2', dia(-2), 'FARMACIA', -3500)]);
await arq('xb', 'extrato-itau', 'itau|pf|2', 'Itaú', '2', [lc('h3', dia(-4), 'PADARIA', -1500)]);
const br = await chromium.launch();
for (const [nome, vp] of [['desktop', { width: 1280, height: 900 }], ['celular', { width: 390, height: 844 }]]) {
  console.log('\n— ' + nome);
  const ctx = await br.newContext({ viewport: vp }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\./, (r) => r.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) {} });
  let dialogo = ''; p.on('dialog', (d) => { dialogo = d.message(); d.dismiss(); });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => document.querySelector('#drawer [data-tab="extratos"]').click()); await p.waitForTimeout(1200);
  check(await p.locator('#extPend .ext-card').count() === 2 && await p.locator('#extPend [data-ext-excluir]').count() === 2, 'cada cartão de "Para conferir" tem o botão Excluir');
  await relatar(check, nome + ': cartões com Excluir', await auditar(p, '#extPend', {}));
  // cancelar na confirmação não exclui
  await p.locator('#extPend [data-ext-excluir="arq_xa"]').click(); await p.waitForTimeout(400);
  check(/Excluir este extrato/.test(dialogo) && /2 linha\(s\) nova\(s\)/.test(dialogo), 'pede confirmação e diz quantas linhas não serão lançadas (' + dialogo.replace(/\s+/g, ' ').slice(0, 90) + ')');
  check(await p.locator('#extPend .ext-card').count() === 2 && (await (await api('GET', 'extratos')).json()).docs.find((d) => d.id === 'arq_xa').data.status === 'pendente', 'cancelar não exclui nada');
  // confirmar
  p.removeAllListeners('dialog'); p.on('dialog', (d) => { dialogo = d.message(); d.accept(); });
  await p.locator('#extPend [data-ext-excluir="arq_xa"]').click(); await p.waitForTimeout(1200);
  const xa = (await (await api('GET', 'extratos')).json()).docs.find((d) => d.id === 'arq_xa').data;
  check(xa.status === 'ignorado' && /Excluído por você/.test(xa.motivo) && !!xa.excluidoEm && (xa.lanc || []).length === 0, 'o extrato fica como "ignorado", com o motivo e a hora, sem as linhas');
  check(await p.locator('#extPend .ext-card').count() === 1 && !/comprovante_03-12-2026/.test(await p.locator('#extPend').innerText()) && /extrato-itau/.test(await p.locator('#extPend').innerText()), 'o cartão some e o outro continua');
  check(/Conferir 1 extrato/.test(await p.locator('#extConferir').innerText()), 'o botão passa a "Conferir 1 extrato(s)"');
  await p.evaluate(() => document.querySelector('#extHist details').open = true);
  const hist = await p.locator('#extHist').innerText();
  check(/comprovante_03-12-2026/.test(hist) && /Excluído por você antes de conferir/.test(hist) && await p.locator('#extHist [data-ext-reler="arq_xa"]').count() === 1, 'o Histórico de arquivos mostra o arquivo excluído, com "Ler de novo"');
  check(!(await (await api('GET', 'extratos')).json()).docs.some((d) => d.data.tipo === 'arquivo' && d.data.status === 'concluido'), 'nada foi lançado nem marcado como conferido');
  check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
  await ctx.close();
  if (nome === 'desktop') await arq('xa', 'comprovante_03-12-2026', 'sicoob|pf|1', 'Sicoob', '1', [lc('h1', dia(-3), 'MERCADO', -8000), lc('h2', dia(-2), 'FARMACIA', -3500)]);   // devolve o cartão para o teste do celular
}
for (const d of (await (await api('GET', 'extratos')).json()).docs || []) await api('DELETE', 'extratos/' + d.id);
await api('DELETE', 'config/extratos');
await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
