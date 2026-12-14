// Aba "Atualização" (atualização monetária): menu, índices oficiais (Banco Central simulado), cálculo no formato do TJDFT, parcelas sucessivas, honorários sucumbenciais,
// abatimentos, salvar no processo/cliente, refazer até hoje, PDF baixado (texto pesquisável), fichas, permissões e celular.  Grupo 'atualizacao':  node test/rodar.mjs atualizacao-tela
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8824';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (q, m, p, b) => fetch(B + '/api/' + p, { method: m, headers: { cookie: 'sessao=' + TOK[q], ...(b ? { 'content-type': 'application/json' } : {}) }, body: b === undefined ? undefined : JSON.stringify(b) }).then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const F = JSON.parse(readFileSync(new URL('./fixtura-atualizacao.json', import.meta.url), 'utf8'));
// Banco Central de mentira, com as séries fixas do teste (as que faltam repetem o IPCA)
const SER = { 433: F.ipca, 188: F.inpc, 4390: F.selic, 29543: F.taxalegal, 1619: F.salminimo };
const bcb = http.createServer((q, r) => {
  const cod = Number((/sgs\.(\d+)/.exec(q.url) || [])[1]), ini = /dataInicial=(\d\d)\/(\d\d)\/(\d{4})/.exec(q.url), s = SER[cod] || F.ipca, de = ini ? ini[3] + '-' + ini[2] : '0000-00';
  r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(Object.keys(s).filter((k) => k >= de).sort().map((k) => ({ data: '01/' + k.slice(5) + '/' + k.slice(0, 4), valor: String(s[k]) }))));
});
await new Promise((ok) => bcb.listen(8897, '127.0.0.1', ok));
const semCookie = await fetch(B + '/api/indices-atualizacao');
check(semCookie.status === 401 || semCookie.status === 403, 'sem login os índices não abrem (' + semCookie.status + ')');
const ind = await api('dono', 'GET', 'indices-atualizacao?atualizar=1');
check(ind.s === 200 && ind.j.series.ipca['2026-10'] !== undefined && ind.j.series.taxalegal['2026-11'] !== undefined, 'o servidor busca e entrega os índices oficiais');
await api('dono', 'PUT', 'db/clientes/au-c2', { nome: 'JOÃO PEREIRA', pagador: 'cliente', criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), notas: [], cobrancas: [], promessas: [] });
await api('dono', 'PUT', 'db/clientes/au-c1', { nome: 'MARIA SOUZA', pagador: 'cliente', criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), notas: [], cobrancas: [], promessas: [] });

await api('dono', 'POST', 'db/processos', { numero: '0007777-88.2026.8.09.0002', partes: 'Maria Souza x Banco Y', orgao: 'TJGO · 2ª Vara Cível', clienteIds: ['au-c1'], honorarios: 'sem', arquivado: false, origem: 'manual' });
await api('dono', 'PUT', 'db/clientes/au-c3', { nome: 'ANA CLARA LIMA', pagador: 'cliente', criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), notas: [], cobrancas: [], promessas: [] });
await api('dono', 'POST', 'db/processos', { numero: '0003333-44.2026.8.09.0004', partes: 'Ana Clara Lima x Plano Z', orgao: 'TJGO · 4ª Vara Cível', clienteIds: ['au-c3'], honorarios: 'sem', arquivado: false, origem: 'manual' });
await api('dono', 'POST', 'db/processos', { numero: '0005555-11.2026.8.09.0003', partes: 'Casal Pereira x Seguradora', orgao: 'TJGO · 3ª Vara Cível', clienteIds: ['au-c2'], honorarios: 'sem', arquivado: false, origem: 'manual' });
await api('dono', 'POST', 'db/processos', { numero: '0005556-22.2026.8.09.0003', partes: 'Pereira x Construtora', orgao: 'TJGO · 3ª Vara Cível', clienteIds: ['au-c2'], honorarios: 'sem', arquivado: false, origem: 'manual' });
await api('dono', 'POST', 'db/processos', { numero: '0004444-55.2026.8.09.0005', partes: 'JOÃO PEREIRA x Banco Z', orgao: 'TJGO · 5ª Vara Cível', clienteIds: [], honorarios: 'sem', arquivado: false, origem: 'manual' });   // cadastrado só com o nome das partes

await api('dono', 'PUT', 'db/clientes/au-c4', { nome: 'VICENTINA ETERNA SOUSA SILVA CHAGAS NUNES', pagador: 'cliente', criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), notas: [], cobrancas: [], promessas: [] });
await api('dono', 'POST', 'db/processos', { numero: '0008888-77.2026.8.09.0006', partes: 'VICENTINA ETERNA DE SOUSA SILVA CHAGAS', orgao: 'TJGO · 6ª Vara Cível', clienteIds: [], honorarios: 'sem', arquivado: false, origem: 'manual' });   // nome do cliente com palavra a mais: só "parecido"

const br = await chromium.launch(); const erros = [];
async function abrir(q, w, h) {
  const ctx = await br.newContext({ viewport: { width: w, height: h }, acceptDownloads: true }); await ctx.addCookies([{ name: 'sessao', value: TOK[q], url: B }]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(q + ': ' + e.message)); await p.route(/fonts\./, (r) => r.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000);
  return p;
}
const txt = async (p, sel) => (await p.locator(sel).innerText()).replace(/\s+/g, ' ');
const p = await abrir('dono', 1280, 900);
const item = p.locator('#drawer [data-tab="atualizacao"]');
check(await item.count() === 1 && /Atualização/.test(await item.innerText()), 'o menu tem "Atualização"');
await item.click(); await p.waitForTimeout(2500);
check(/Atualização monetária/.test(await txt(p, '#auWrap')) && /Nenhum cálculo salvo/.test(await txt(p, '#auWrap')), 'a aba abre com a lista vazia e a explicação');
check(/Débito atualizado com índices oficiais/.test(await p.locator('#subtitle').textContent()), 'o subtítulo da tela');
await p.click('[data-au-a="novo"]');
const cen = await p.locator('.au-cen').allInnerTexts();
check(cen.length === 5 && /Cumprimento de sentença/.test(cen[0]) && cen.some((x) => /Honorários sucumbenciais/.test(x)) && cen.some((x) => /Juros futuros/.test(x)) && !cen.some((x) => /^Condenação/i.test(x)), 'cenários: cumprimento de sentença, execução, monitória, honorários, projeção (sem "condenação" à parte)');
await p.click('[data-au-a="cenario"][data-v="cumprimento"]'); await p.waitForTimeout(800);
// o demonstrativo do TJDFT: valor, data, custas, art. 523
await p.fill('[data-au="dataFinal"]', '2026-11-26');
await p.click('[data-au-a="set"][data-p="modoParcelas"][data-v="avulsas"]');
await p.click('[data-au-a="add"][data-l="principais"]'); await p.fill('[data-au-l="principais"][data-i="0"][data-c="data"]', '2026-01-05'); await p.fill('[data-au-l="principais"][data-i="0"][data-c="valor"]', '405985,90');
{ const campo = '[data-au-l="principais"][data-i="0"][data-c="valor"]';
  await p.fill(campo, '405985.90'); await p.press(campo, 'Tab'); await p.waitForTimeout(300);
  check(await p.inputValue(campo) === '405.985,90', 'valor digitado com ponto decimal (405985.90) é entendido e mostrado como 405.985,90: ' + await p.inputValue(campo));
  await p.fill(campo, '405.985,90'); await p.press(campo, 'Tab'); await p.waitForTimeout(300);
  check(await p.inputValue(campo) === '405.985,90', 'valor digitado com milhar e vírgula (405.985,90) continua igual'); }
await p.click('[data-au-a="add"][data-l="custas"]'); await p.fill('[data-au-l="custas"][data-i="0"][data-c="data"]', '2025-10-09'); await p.fill('[data-au-l="custas"][data-i="0"][data-c="valor"]', '621,77'); await p.waitForTimeout(500);
let res = await txt(p, '#auRes');
check(/547\.057,0[67]/.test(res), 'total do cálculo = R$ 547.057,06 do demonstrativo do TJDFT: ' + (res.match(/R\$ [\d.]+,\d\d/) || [''])[0]);
check(/455\.338,28/.test(res) && /45\.533,83/.test(res) && /501\.523,2[34]/.test(res) && /Índice aplicado até 10\/2026/.test(res), 'A = 455.338,28; multa e honorários 45.533,83; montante do credor 501.523,23; índice até 10/2026');
check(/Total dos honorários advocatícios/.test(res), 'agrupamento: montante em favor do credor e total dos honorários advocatícios');
// parcelas sucessivas
await p.click('[data-au-a="set"][data-p="modoParcelas"][data-v="sucessivas"]');
await p.fill('[data-au="gerador.data"]', '2026-01-31'); await p.fill('[data-au="gerador.valor"]', '1000'); await p.fill('[data-au="gerador.qtd"]', '4'); await p.click('[data-au-a="gerar"]'); await p.waitForTimeout(500);
const datas = await p.locator('[data-au-l="principais"][data-c="data"]').evaluateAll((l) => l.map((x) => x.value));
check(datas.join() === '2026-01-31,2026-02-28,2026-03-31,2026-04-30', 'parcelas sucessivas: o sistema preenche as datas seguintes: ' + datas.join());
// abatimento: só correção, na lista
await p.click('[data-au-a="add"][data-l="abatimentos"]'); await p.fill('[data-au-l="abatimentos"][data-i="0"][data-c="data"]', '2026-05-10'); await p.fill('[data-au-l="abatimentos"][data-i="0"][data-c="valor"]', '1000'); await p.waitForTimeout(500);
res = await txt(p, '#auRes'); check(/Abatimentos atualizados/.test(res), 'abatimento entra no resultado, com a sua linha');
// honorários sucumbenciais sobre o valor da causa atualizado
await p.fill('[data-au="dataFinal"]', '2026-11-30');
await p.check('[data-au="acessorios.honSuc.ativo"]'); await p.waitForTimeout(400);
await p.fill('[data-au="acessorios.honSuc.valorBase"]', '30000'); await p.fill('[data-au="acessorios.honSuc.dataBase"]', '2025-03-20'); await p.fill('[data-au="acessorios.honSuc.transito"]', '2025-10-20'); await p.waitForTimeout(500);
res = await txt(p, '#auRes');
check(/Honorários sucumbenciais \(10% do valor da causa atualizado\)/.test(res) && /3\.536,04/.test(res), 'honorários sucumbenciais: 10% do valor da causa atualizado, com juros desde o trânsito = 3.536,04');
await p.click('[data-au-a="set"][data-p="acessorios.honSuc.modo"][data-v="fixo"]'); await p.fill('[data-au="acessorios.honSuc.valor"]', '1000'); await p.fill('[data-au="acessorios.honSuc.dataBase"]', '2025-09-15'); await p.waitForTimeout(400);
check(/valor fixo atualizado/.test(await txt(p, '#auRes')), 'honorários sucumbenciais também em valor fixo');
await p.click('[data-au-a="set"][data-p="acessorios.honSuc.modo"][data-v="pct"]');
await p.check('[data-au="acessorios.multaContratual.ativo"]'); await p.waitForTimeout(300);
check(/Multa contratual \(sobre o principal atualizado\)/.test(await txt(p, '#auRes')), 'multa contratual em percentual');
await p.click('[data-au-a="set"][data-p="acessorios.multaContratual.modo"][data-v="fixo"]'); await p.fill('[data-au="acessorios.multaContratual.valor"]', '500'); await p.fill('[data-au="acessorios.multaContratual.data"]', '2026-02-10'); await p.waitForTimeout(400);
check(/Multa contratual \(valor fixo\)/.test(await txt(p, '#auRes')), 'multa contratual também em valor fixo');
// evolução
await p.click('[data-au-a="evol"]'); await p.waitForTimeout(400);
check(await p.locator('#auEvol .au-tb tr').count() >= 10 && await p.locator('#auEvol svg polyline').count() === 1, 'evolução do saldo: tabela mês a mês e gráfico');
// salvar no processo e no cliente
await p.fill('[data-au="processo"]', '0001234-56.2026.8.09.0001'); await p.selectOption('[data-au="clienteId"]', 'au-c1');
await p.click('[data-au-a="salvar"]'); await p.waitForTimeout(1200);
const salvos = (await api('dono', 'GET', 'db/calculos')).j.docs || [];
check(salvos.length === 1 && salvos[0].data.clienteId === 'au-c1' && salvos[0].data.processo === '0001234-56.2026.8.09.0001' && salvos[0].data.resumo.total > 0, 'o cálculo foi salvo na coleção, ligado ao processo e ao cliente');
check(/Salvo às/.test(await txt(p, '#auMsg')), 'a tela confirma "Salvo às hh:mm"');
// PDF direto no app
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('[data-au-a="pdf"]')]);
const dir = mkdtempSync(join(tmpdir(), 'au-')), arq = join(dir, 'a.pdf'); await dl.saveAs(arq);
const bytes = readFileSync(arq); if (process.env.FOTOS) writeFileSync(process.env.FOTOS + '/atualizacao.pdf', bytes);
check(bytes.slice(0, 5).toString() === '%PDF-' && /^Atualizacao-0001234562026809000.*\.pdf$/.test(dl.suggestedFilename()), 'o PDF é baixado: ' + dl.suggestedFilename() + ' (' + bytes.length + ' bytes)');
let pdfTxt = ''; try { pdfTxt = execFileSync('pdftotext', ['-layout', arq, '-'], { encoding: 'utf8' }); } catch (e) { pdfTxt = null; }
if (pdfTxt === null) console.log('  (pdftotext não instalado: leitura do PDF pulada)');
else check(/DEMONSTRATIVO DE DÉBITO ATUALIZADO/.test(pdfTxt) && /Demonstrativo dos valores principais/i.test(pdfTxt) && /abatimentos/i.test(pdfTxt) && /valores acessórios/i.test(pdfTxt) && /custas e despesas/i.test(pdfTxt) && /Agrupamento dos valores apurados/i.test(pdfTxt) && /TOTAL DO CÁLCULO/.test(pdfTxt) && /EVOLUÇÃO DO SALDO/.test(pdfTxt) && /honorários sucumbenciais/i.test(pdfTxt), 'o PDF tem todos os quadros do demonstrativo e a evolução do saldo, em texto pesquisável');
// lista, refazer até hoje, abrir
await p.click('[data-au-a="lista"]'); await p.waitForTimeout(500);
check(/Maria Souza/i.test(await txt(p, '#auWrap')) && /Refazer até hoje/.test(await txt(p, '#auWrap')), 'o cálculo salvo aparece na lista');
await p.click('[data-au-a="refazer"]'); await p.waitForTimeout(800);
const hoje = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });   /* a data do próprio navegador, como o app usa */
check(await p.inputValue('[data-au="dataFinal"]') === hoje, '"Refazer até hoje" reabre o cálculo com a data de hoje');
// ficha do cliente: bloco com os cálculos e o atalho "Atualizar valor"
await p.evaluate(() => document.querySelector('#drawer [data-tab="clientes"]').click()); await p.waitForTimeout(1200);
await p.evaluate(() => { const l = [...document.querySelectorAll('[data-cli-abrir],[data-cliente],[data-pf-abrir],.cli-card,.cli-item')].find((e) => /MARIA SOUZA/i.test(e.textContent)); if (l) l.click(); }); await p.waitForTimeout(1200);
if (await p.locator('#perfilBody [data-pf="aba"][data-v="proc"]').count()) { await p.click('#perfilBody [data-pf="aba"][data-v="proc"]'); await p.waitForTimeout(300); }
const bloco = p.locator('details[data-sec^="calculos-"]');
check(await bloco.count() >= 1, 'a ficha do cliente tem o bloco "Cálculos de atualização"');
if (await bloco.count()) {
  await bloco.first().evaluate((d) => { d.open = true; }); await p.waitForTimeout(300);
  check(/Cálculos de atualização \(1\)/.test(await bloco.first().innerText()) && /Atualizar valor/.test(await bloco.first().innerText()), 'o bloco mostra o cálculo salvo e o botão "Atualizar valor"');
  await bloco.first().locator('[data-aut="novo"]').click(); await p.waitForTimeout(600); await p.click('[data-au-a="cenario"][data-v="cumprimento"]'); await p.waitForTimeout(500);
  check(await p.inputValue('[data-au="clienteId"]') === 'au-c1', 'o atalho abre o cálculo já ligado ao cliente');
}
// pensão alimentícia: 30% do salário mínimo vigente no mês do vencimento, de 10/12/2023 até 30/11/2026
await p.evaluate(() => document.querySelector('#drawer [data-tab="atualizacao"]').click()); await p.waitForTimeout(600);
await p.click('[data-au-a="lista"]').catch(() => { }); await p.click('[data-au-a="novo"]'); await p.click('[data-au-a="cenario"][data-v="cumprimento"]'); await p.waitForTimeout(600);
await p.fill('[data-au="dataFinal"]', '2026-11-30'); await p.click('[data-au-a="set"][data-p="modoParcelas"][data-v="pensao"]'); await p.waitForTimeout(300);
await p.fill('[data-au="pensao.pct"]', '30'); await p.fill('[data-au="pensao.data"]', '2023-12-10'); await p.click('[data-au-a="gerar-pensao"]'); await p.waitForTimeout(800);
const pens = await p.locator('[data-au-l="principais"][data-c="valor"]').evaluateAll((l) => l.map((x) => x.value));
check(pens.length === 36 && pens[0] === '396' && /423[,.]6/.test(pens[1]) && /486[,.]3/.test(pens[35]), 'pensão alimentícia: 36 parcelas geradas com o salário mínimo oficial de cada mês (' + pens.slice(0, 2).join(' · ') + ' … ' + pens[35] + ')');
check(/Pensão alimentícia · 30% do salário mínimo \(R\$ 1\.320,00\)/.test(await p.inputValue('[data-au-l="principais"][data-i="0"][data-c="desc"]')), 'cada linha mostra o salário mínimo usado');
res = await txt(p, '#auRes'); check(/23\.542,79/.test(res) && /19\.618,99/.test(res), 'resultado da pensão (regra automática por data): A = 19.618,99 e total R$ 23.542,79');
await p.check('[data-au="pensao.decimo13"]'); await p.click('[data-au-a="gerar-pensao"]'); await p.waitForTimeout(600);
check(await p.locator('[data-au-l="principais"][data-c="valor"]').count() === 39, 'com o 13º: 3 parcelas extras (dezembros de 2023, 2024 e 2025)');
await p.fill('[data-au="dataFinal"]', '2026-12-31'); await p.waitForTimeout(400);
check(/data final mudou/.test(await txt(p, '#auWrap')), 'avisa quando a data final muda depois de gerar as parcelas');
await p.fill('[data-au="dataFinal"]', '2026-11-30'); await p.uncheck('[data-au="pensao.decimo13"]'); await p.click('[data-au-a="gerar-pensao"]'); await p.waitForTimeout(500);
const [dlp] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('[data-au-a="pdf"]')]);
const arqp = join(mkdtempSync(join(tmpdir(), 'au-')), 'p.pdf'); await dlp.saveAs(arqp);
let tp = ''; try { tp = execFileSync('pdftotext', ['-layout', arqp, '-'], { encoding: 'utf8' }); } catch (e) { tp = null; }
if (tp !== null) check(/pensão alimentícia/.test(tp) && /Sal\. mínimo/.test(tp) && /1\.320,00/.test(tp) && /Total \(A\)/.test(tp) && /23\.542,79/.test(tp), 'o PDF da pensão tem a coluna do salário mínimo e o total');
// juros futuros: a calculadora simples
await p.click('[data-au-a="lista"]'); await p.click('[data-au-a="novo"]'); await p.click('[data-au-a="cenario"][data-v="juros"]'); await p.waitForTimeout(600);
await p.fill('[data-au="juros.presente"]', '50.000,00'); await p.fill('[data-au="juros.taxa"]', '1'); await p.fill('[data-au="juros.prazo"]', '60'); await p.waitForTimeout(400);
res = await txt(p, '#auRes');
check(/R\$ 80\.000,00/.test(res) && /Juros no período/.test(res) && /R\$ 90\.834,83/.test(res), 'juros futuros: 50.000 a 1% ao mês por 60 meses = R$ 80.000,00 (simples) e R$ 90.834,83 (composto, para comparar)');
await p.selectOption('[data-au="juros.tipo"]', 'composto'); await p.waitForTimeout(300);
check(/R\$ 90\.834,83/.test(await txt(p, '#auRes')), 'trocando para juros compostos: R$ 90.834,83');
await p.click('[data-au-a="set"][data-p="juros.calc"][data-v="prazo"]'); await p.fill('[data-au="juros.futuro"]', '90.834,83'); await p.waitForTimeout(400);
{ const rr = await txt(p, '#auRes'); check(/Prazo de pagamento/i.test(rr) && /60 meses/.test(rr), 'calculando o prazo a partir do valor futuro: 60 meses (' + rr.slice(0, 120) + ')'); }
await p.click('[data-au-a="set"][data-p="juros.calc"][data-v="futuro"]'); await p.check('[data-au="juros.cronograma"]'); await p.waitForTimeout(400);
check(await p.locator('#auRes .au-tb tr').count() === 61, 'cronograma mês a mês: 60 linhas');
await p.click('[data-au-a="salvar"]'); await p.waitForTimeout(1000);
const dj = ((await api('dono', 'GET', 'db/calculos')).j.docs || []).filter((d) => d.data.cenario === 'juros');
check(dj.length === 1 && dj[0].data.resumo.total === 90834.83 && /60 meses/.test(dj[0].data.resumo.rotulo), 'o cálculo de juros futuros também é salvo: ' + (dj[0] && dj[0].data.resumo.rotulo));
const [dlj] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('[data-au-a="pdf"]')]);
const arqj = join(mkdtempSync(join(tmpdir(), 'au-')), 'j.pdf'); await dlj.saveAs(arqj);
let tj = ''; try { tj = execFileSync('pdftotext', ['-layout', arqj, '-'], { encoding: 'utf8' }); } catch (e) { tj = null; }
if (tj !== null) check(/CÁLCULO DE JUROS FUTUROS/.test(tj) && /90\.834,83/.test(tj) && /Cronograma/.test(tj) && /Juros compostos/i.test(tj) && /Juros no período/.test(tj), 'o PDF dos juros futuros tem a tabela do cálculo e o cronograma');
check(/^Juros-futuros-\d{8}\.pdf$/.test(dlj.suggestedFilename()), 'nome do arquivo: ' + dlj.suggestedFilename());
if (process.env.FOTOS) { writeFileSync(process.env.FOTOS + '/atualizacao-pensao.pdf', readFileSync(arqp)); writeFileSync(process.env.FOTOS + '/atualizacao-juros.pdf', readFileSync(arqj)); }
// ficha do processo: bloco com os cálculos daquele processo e o atalho
await api('dono', 'POST', 'db/processos', { numero: '0001234-56.2026.8.09.0001', partes: 'Maria Souza x Banco X', orgao: 'TJGO · 1ª Vara Cível', clienteIds: ['au-c1'], honorarios: 'sem', arquivado: false, origem: 'manual', criadoEm: new Date().toISOString() });
await p.reload(); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(2500);
await p.evaluate(() => document.querySelector('#drawer [data-tab="processos"]').click()); await p.waitForTimeout(1500);
await p.evaluate(() => { const b = document.querySelector('#bodyProcessos [data-pr="sub"][data-v="lista"]'); if (b) b.click(); }); await p.waitForTimeout(800); const sel = '#bodyProcessos [data-pr="abrir"][data-n*="12345620268090001"]', nAbrir = await p.locator(sel).count(); if (nAbrir) await p.locator(sel).first().click({ force: true }); await p.waitForTimeout(1500); if (process.env.DEPURAR) console.log('abrir:', nAbrir, await p.evaluate(() => !!document.querySelector('#overlayPr.show')));
const blocoPr = p.locator('#auPrBox details[data-sec="calculos-proc"]');
check(await blocoPr.count() === 1, 'a ficha do processo tem o bloco "Cálculos de atualização"');
if (await blocoPr.count()) {
  await blocoPr.evaluate((d) => { d.open = true; }); await p.waitForTimeout(300);
  if (process.env.DEPURAR) console.log('BLOCO:', (await blocoPr.innerText()).replace(/\s+/g, ' '), '| prNum:', await p.evaluate(() => (window.__horusTeste.auS().prNum)));
  check(/Cálculos de atualização \(1\)/.test(await blocoPr.innerText()) && /Atualizar valor/.test(await blocoPr.innerText()), 'o bloco mostra o cálculo salvo daquele processo');
  await blocoPr.locator('[data-aut="novo"]').click(); await p.waitForTimeout(800); await p.click('[data-au-a="cenario"][data-v="cumprimento"]'); await p.waitForTimeout(500);
  check(await p.inputValue('[data-au="processo"]') === '0001234-56.2026.8.09.0001' && await p.inputValue('[data-au="clienteId"]') === 'au-c1', 'o atalho abre o cálculo já com o processo e o cliente');
}
// permissões: advogado só vê os cálculos dele ou dos processos dele
const pa = await api('ana', 'GET', 'db/calculos');
check(pa.s === 200 && (pa.j.docs || []).length === 0, 'advogada não vê o cálculo do proprietário (de outro processo)');
const mine = await api('ana', 'POST', 'db/calculos', { cenario: 'cumprimento', titulo: 'Da Ana', processo: '', principais: [], dataFinal: hoje, perfil: 'lei14905', indice: 'ipca' });
check(mine.s === 200 || mine.s === 201, 'advogada cria o próprio cálculo');
check(((await api('ana', 'GET', 'db/calculos')).j.docs || []).length === 1 && ((await api('bruno', 'GET', 'db/calculos')).j.docs || []).length === 0, 'cada advogado vê só os seus; o proprietário vê todos (' + ((await api('dono', 'GET', 'db/calculos')).j.docs || []).length + ')');
const pc = await abrir('caio', 1280, 900);
check(await pc.locator('#drawer [data-tab="atualizacao"]').count() === 1, 'o estagiário também tem a aba');

// ---- regra de juros automática (sem campo de escolha) e vínculo processo/cliente pelo número ou pelo nome ----
const pv = await abrir('dono', 1280, 900);
await pv.evaluate(() => document.querySelector('#drawer [data-tab="atualizacao"]').click()); await pv.waitForTimeout(1200);
await pv.click('[data-au-a="novo"]'); await pv.click('[data-au-a="cenario"][data-v="cumprimento"]'); await pv.waitForTimeout(800);
let tv = await txt(pv, '#auWrap');
check(!/Regra de juros/.test(tv) && await pv.locator('select[data-au="perfil"]').count() === 0, 'não há mais o campo "Regra de juros"');
check(/Regra automática, pela data de cada valor/.test(tv) && /Selic acumulada/.test(tv), 'a tela explica a regra automática (Selic até 29/08/2024; taxa legal depois)');
check(await pv.locator('[data-au="perfilPers"]').count() === 1 && !(await pv.locator('[data-au="perfilPers"]').isChecked()), 'juros de contrato ficam como opção à parte (desmarcada)');
await pv.check('[data-au="perfilPers"]'); await pv.waitForTimeout(300);
check(await pv.locator('select[data-au="jurosPers.tipo"]').count() === 1, 'marcando a opção, aparecem os juros do contrato');
await pv.uncheck('[data-au="perfilPers"]'); await pv.waitForTimeout(300);
// número digitado (só dígitos) -> processo do cadastro + cliente
await pv.fill('[data-au="processo"]', '00077778820268090002'); await pv.waitForTimeout(500);
check(await pv.inputValue('[data-au="processo"]') === '0007777-88.2026.8.09.0002' && await pv.inputValue('[data-au="clienteId"]') === 'au-c1', 'digitando o número, o sistema acha o processo e liga o cliente (' + await pv.inputValue('[data-au="clienteId"]') + ')');
check(/ligado a MARIA SOUZA/.test(await txt(pv, '#auWrap')), 'avisa de quem é o processo');
// cliente pelo nome -> processo do cliente (só um)
await pv.click('[data-au-a="lista"]'); await pv.click('[data-au-a="novo"]'); await pv.click('[data-au-a="cenario"][data-v="cumprimento"]'); await pv.waitForTimeout(600);
await pv.fill('[data-au="_buscaCli"]', 'clara'); await pv.waitForTimeout(500);
check(await pv.inputValue('[data-au="clienteId"]') === 'au-c3' && await pv.inputValue('[data-au="processo"]') === '0003333-44.2026.8.09.0004', 'buscando o cliente pelo nome, liga o cliente e preenche o único processo dele');
// cliente com dois processos -> pede para escolher
await pv.click('[data-au-a="lista"]'); await pv.click('[data-au-a="novo"]'); await pv.click('[data-au-a="cenario"][data-v="cumprimento"]'); await pv.waitForTimeout(600);
await pv.selectOption('[data-au="clienteId"]', 'au-c2'); await pv.waitForTimeout(400);
check(await pv.inputValue('[data-au="processo"]') === '' && /tem 2 processos/.test(await txt(pv, '#auWrap')), 'cliente com dois processos: pede para escolher em vez de adivinhar');
check(await pv.locator('#auProcs option').count() === 2, 'a lista de processos mostra só os do cliente (2)');
// nome da parte no campo do processo (ao sair do campo)
await pv.click('[data-au-a="lista"]'); await pv.click('[data-au-a="novo"]'); await pv.click('[data-au-a="cenario"][data-v="cumprimento"]'); await pv.waitForTimeout(600);
await pv.fill('[data-au="processo"]', 'banco y'); await pv.locator('[data-au="processo"]').blur(); await pv.waitForTimeout(500);
check(await pv.inputValue('[data-au="processo"]') === '0007777-88.2026.8.09.0002' && await pv.inputValue('[data-au="clienteId"]') === 'au-c1', 'digitando o nome da parte, acha o processo e o cliente');
// número que não existe
await pv.fill('[data-au="processo"]', '0009999-00.2026.8.09.0009'); await pv.locator('[data-au="processo"]').blur(); await pv.waitForTimeout(400);
check(/Não achei esse processo no cadastro/.test(await txt(pv, '#auWrap')) && await pv.inputValue('[data-au="processo"]') === '0009999-00.2026.8.09.0009', 'número fora do cadastro: avisa e mantém o que foi digitado');
// o cálculo novo é salvo com a regra automática
await pv.fill('[data-au="processo"]', '0007777-88.2026.8.09.0002'); await pv.locator('[data-au="processo"]').blur(); await pv.waitForTimeout(400);
await pv.fill('[data-au="dataFinal"]', '2026-11-30'); await pv.click('[data-au-a="add"][data-l="principais"]'); await pv.fill('[data-au-l="principais"][data-i="0"][data-c="data"]', '2024-06-10'); await pv.fill('[data-au-l="principais"][data-i="0"][data-c="valor"]', '1000'); await pv.waitForTimeout(500);
await pv.click('[data-au-a="salvar"]'); await pv.waitForTimeout(1200);
const salvosV = ((await api('dono', 'GET', 'db/calculos')).j.docs || []).filter((d) => d.data.processo === '0007777-88.2026.8.09.0002' && d.data.principais && d.data.principais.length === 1 && d.data.principais[0].data === '2024-06-10');
check(salvosV.length === 1 && salvosV[0].data.perfil === 'selic' && salvosV[0].data.clienteId === 'au-c1', 'o cálculo novo é salvo com a regra automática, ligado ao processo e ao cliente');

// processo cadastrado só com o nome das partes (sem cliente ligado): acha o cliente pelo nome
await pv.click('[data-au-a="lista"]'); await pv.click('[data-au-a="novo"]'); await pv.click('[data-au-a="cenario"][data-v="execucao"]'); await pv.waitForTimeout(600);
await pv.fill('[data-au="processo"]', '00044445520268090005'); await pv.waitForTimeout(500);
check(await pv.inputValue('[data-au="clienteId"]') === 'au-c2' && /achado pelo nome/.test(await txt(pv, '#auWrap')), 'processo só com o nome das partes: o cliente é achado pelo nome e o app pede conferência (' + await pv.inputValue('[data-au="clienteId"]') + ')');
// gerar o PDF também guarda o cálculo (sem precisar tocar em Salvar)
await pv.fill('[data-au="dataFinal"]', '2026-11-30'); await pv.click('[data-au-a="add"][data-l="principais"]'); await pv.fill('[data-au-l="principais"][data-i="0"][data-c="data"]', '2024-06-10'); await pv.fill('[data-au-l="principais"][data-i="0"][data-c="valor"]', '2000'); await pv.waitForTimeout(500);
const antes = ((await api('dono', 'GET', 'db/calculos')).j.docs || []).filter((d) => d.data.processo === '0004444-55.2026.8.09.0005').length;
await Promise.all([pv.waitForEvent('download', { timeout: 15000 }), pv.click('[data-au-a="pdf"]')]); await pv.waitForTimeout(1500);
const depois = ((await api('dono', 'GET', 'db/calculos')).j.docs || []).filter((d) => d.data.processo === '0004444-55.2026.8.09.0005');
check(antes === 0 && depois.length === 1 && depois[0].data.clienteId === 'au-c2' && depois[0].data.resumo && depois[0].data.resumo.total > 0, 'gerar o PDF também salva o cálculo (ligado ao processo e ao cliente)');
check(/Salvo às/.test(await txt(pv, '#auMsg')), 'a tela mostra "Salvo às hh:mm" depois de gerar o PDF');
await Promise.all([pv.waitForEvent('download', { timeout: 15000 }), pv.click('[data-au-a="pdf"]')]); await pv.waitForTimeout(1000);
check(((await api('dono', 'GET', 'db/calculos')).j.docs || []).filter((d) => d.data.processo === '0004444-55.2026.8.09.0005').length === 1, 'gerar o PDF de novo não duplica o cálculo');

// ---- lista de cálculos: busca, filtros, por cliente, páginas e arquivar ----
const hojeL = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
const velha = '2026-01-15';
const mk = (cli, proc, tot, df) => ({ cenario: 'cumprimento', titulo: 'Cumprimento de sentença', clienteId: cli, processo: proc, principais: [], custas: [], abatimentos: [], dataFinal: df, perfil: 'selic', indice: 'ipca', resumo: { total: tot, dataFinal: df }, atualizadoEm: new Date().toISOString(), criadoEm: new Date().toISOString() });
for (let i = 0; i < 11; i++) await api('dono', 'POST', 'db/calculos', mk(i % 2 ? 'au-c2' : 'au-c3', '00' + String(1000 + i) + '-12.2026.8.09.0001'.replace('-12', '-1' + (i % 10)), 1000 + i, i < 8 ? velha : hojeL));
await api('dono', 'POST', 'db/calculos', mk('au-c3', '0003333-44.2026.8.09.0004', 777, velha));
const pl = await abrir('dono', 390, 900);
await pl.evaluate(() => document.querySelector('#drawer [data-tab="atualizacao"]').click()); await pl.waitForTimeout(1800);
const nItens = () => pl.locator('#auListaCorpo .au-it2').count();
check(await pl.locator('#auBusca').count() === 1, 'a lista tem o campo de busca por cliente ou número do processo');
check(await nItens() === 8 && /Mostrar mais/.test(await txt(pl, '#auListaCorpo')), 'a lista mostra só os 8 primeiros e oferece "Mostrar mais" (' + await nItens() + ')');
await pl.click('[data-au-a="mais"]'); await pl.waitForTimeout(300);
check(await nItens() >= 13 || (await nItens()) === (await pl.locator('#auListaCorpo').innerText().then((t) => (/(\d+) cálculos/.exec(t) || [])[1] * 1)), 'mostrar mais traz o resto');
await pl.fill('#auBusca', '3333-44'); await pl.waitForTimeout(400);
check(await nItens() === 1 && /ANA CLARA LIMA/.test(await txt(pl, '#auListaCorpo')), 'busca pelo número do processo (com pontuação parcial) acha o cálculo');
await pl.fill('#auBusca', '00033334420268090004'); await pl.waitForTimeout(400);
check(await nItens() === 1, 'busca pelo número só com dígitos também acha');
await pl.fill('#auBusca', 'clara lima'); await pl.waitForTimeout(400);
check(await nItens() === 7 && (await txt(pl, '#auListaCorpo')).includes('ANA CLARA LIMA'), 'busca pelo nome do cliente (várias palavras): 7 cálculos da Ana Clara (' + await nItens() + ')');
await pl.fill('#auBusca', 'JOAO'); await pl.waitForTimeout(400);
check(await nItens() === 6 && /JOÃO PEREIRA/.test(await txt(pl, '#auListaCorpo')), 'a busca ignora acento e maiúsculas (' + await nItens() + ' do João)');
await pl.fill('#auBusca', 'zzzz'); await pl.waitForTimeout(300);
check(/Nenhum cálculo com/.test(await txt(pl, '#auListaCorpo')), 'sem resultado: mensagem clara');
await pl.fill('#auBusca', ''); await pl.waitForTimeout(300);
check(await pl.locator('#auBusca').inputValue() === '', 'limpar a busca volta a lista inteira');
await pl.click('[data-au-a="filtro"][data-v="defasados"]'); await pl.waitForTimeout(400);
check(/Desatualizados/.test(await txt(pl, '.au-seg.au-fil >> nth=0')) && await pl.locator('#auListaCorpo .au-bd:not(.ok)').count() > 0 && await pl.locator('#auListaCorpo .au-bd.ok').count() === 0, 'o filtro "Desatualizados" mostra só os que não estão em dia');
await pl.click('[data-au-a="filtro"][data-v="todos"]'); await pl.click('[data-au-a="visao"][data-v="cliente"]'); await pl.waitForTimeout(400);
check(await pl.locator('#auListaCorpo .au-gh').count() >= 3 && await pl.locator('#auListaCorpo .au-it2').count() === 0, 'visão "Por cliente": um cabeçalho por cliente, fechado');
await pl.locator('#auListaCorpo .au-gh').first().click(); await pl.waitForTimeout(300);
check(await pl.locator('#auListaCorpo .au-it2').count() >= 1, 'tocar no cliente abre os cálculos dele');
await pl.click('[data-au-a="visao"][data-v="recentes"]'); await pl.waitForTimeout(300);
// arquivar
await pl.fill('#auBusca', '3333-44'); await pl.waitForTimeout(300);
await pl.click('#auListaCorpo [data-au-a="menu"]'); await pl.waitForTimeout(200);
await pl.click('#auListaCorpo [data-au-a="arquivar"]'); await pl.waitForTimeout(1200);
check(/Nenhum cálculo com/.test(await txt(pl, '#auListaCorpo')) && /Arquivados \(1\)/.test(await txt(pl, '.au-seg.au-fil >> nth=0')), 'arquivar tira da lista e cria o filtro "Arquivados (1)"');
await pl.fill('#auBusca', ''); await pl.click('[data-au-a="filtro"][data-v="arquivados"]'); await pl.waitForTimeout(400);
check(await nItens() === 1, 'o filtro "Arquivados" mostra o cálculo arquivado');
const arqSalvo = ((await api('dono', 'GET', 'db/calculos')).j.docs || []).filter((d) => d.data.arquivado === true);
check(arqSalvo.length === 1, 'o arquivamento ficou salvo no servidor');
await pl.click('#auListaCorpo [data-au-a="menu"]'); await pl.click('#auListaCorpo [data-au-a="arquivar"]'); await pl.waitForTimeout(1000);
check(await pl.locator('[data-au-a="filtro"][data-v="arquivados"]').count() === 0, 'tirando dos arquivados, o filtro some');
const semRolagem = await pl.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
check(semRolagem, 'celular: a lista não rola para o lado');
// refazer até hoje direto da lista
await pl.fill('#auBusca', '3333-44'); await pl.waitForTimeout(300);
await pl.click('#auListaCorpo [data-au-a="refazer"]'); await pl.waitForTimeout(900);
check(await pl.inputValue('[data-au="dataFinal"]') === hojeL && await pl.inputValue('[data-au="processo"]') === '0003333-44.2026.8.09.0004', 'achar pelo número e tocar em "Refazer até hoje" reabre o cálculo com a data de hoje');

// celular: sem rolagem horizontal
const cel = await abrir('dono', 390, 900);
await cel.evaluate(() => document.querySelector('#drawer [data-tab="atualizacao"]').click()); await cel.waitForTimeout(1500); await cel.click('[data-au-a="novo"]'); await cel.click('[data-au-a="cenario"][data-v="cumprimento"]'); await cel.waitForTimeout(800);
await cel.click('[data-au-a="add"][data-l="principais"]'); await cel.click('[data-au-a="add"][data-l="abatimentos"]'); await cel.check('[data-au="acessorios.honSuc.ativo"]'); await cel.waitForTimeout(500);
const geo = await cel.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, fora: [...document.querySelectorAll('#auWrap input,#auWrap select,#auWrap button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > document.documentElement.clientWidth + 1 || r.left < -1); }).length }));
const sobre = await cel.evaluate(() => { const el = [...document.querySelectorAll('#auWrap input:not([type=checkbox]),#auWrap select')].filter((e) => e.offsetParent && (!e.checkVisibility || e.checkVisibility()) && e.getBoundingClientRect().width > 0); const l = el.map((e) => e.getBoundingClientRect()); let n = 0; const pares = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) { n++; pares.push([el[i].getAttribute('data-au') || el[i].getAttribute('data-c'), el[j].getAttribute('data-au') || el[j].getAttribute('data-c')]); } } return { n, total: l.length, pares }; });
if (sobre.n) console.log('sobreposição:', JSON.stringify(sobre.pares));
check(sobre.n === 0, 'celular: nenhum campo fica em cima de outro (' + sobre.total + ' campos conferidos)');
check(geo.sw <= geo.cw + 1 && geo.fora === 0, 'celular: sem rolagem lateral e nada fora da tela (' + geo.sw + ' x ' + geo.cw + ', ' + geo.fora + ' fora)');
if (process.env.FOTOS) { await cel.screenshot({ path: process.env.FOTOS + '/atualizacao-cel.png', fullPage: true }); await p.setViewportSize({ width: 1280, height: 1500 }); await p.evaluate(() => document.querySelector('#drawer [data-tab="atualizacao"]').click()); await p.waitForTimeout(800); await p.screenshot({ path: process.env.FOTOS + '/atualizacao-pc.png' }); }
{ // desktop: o conteúdo ocupa a largura da aba (como as outras abas), sem ficar numa coluna estreita no meio
  await p.setViewportSize({ width: 1280, height: 900 }); await p.evaluate(() => document.querySelector('#drawer [data-tab="atualizacao"]').click()); await p.waitForTimeout(800);
  const lg = await p.evaluate(() => { const w = document.getElementById('auWrap').getBoundingClientRect(), c = document.querySelector('#auWrap .au-wrap').getBoundingClientRect(), outra = document.querySelector('#bodyAtendimentos .ob-wrap'); return { aba: Math.round(w.width), conteudo: Math.round(c.width) }; });
  check(lg.aba >= 800 && lg.conteudo >= lg.aba - 2, 'desktop: o conteúdo da Atualização ocupa a largura da aba (' + lg.conteudo + ' de ' + lg.aba + ' px), como as outras abas');
}
{ // cálculos ANTIGOS salvos sem cliente (foto do dono: "Sem cliente"): a lista acha o cliente pelo processo
  const velho = (proc) => ({ cenario: 'cumprimento', titulo: 'Cumprimento de sentença', clienteId: '', processo: proc, principais: [], custas: [], abatimentos: [], dataFinal: velha, perfil: 'selic', indice: 'ipca', resumo: { total: 4321, dataFinal: velha }, atualizadoEm: '2026-12-31T10:00:00.000Z', criadoEm: '2026-12-31T10:00:00.000Z' });
  const a1 = (await api('dono', 'POST', 'db/calculos', velho('0007777-88.2026.8.09.0002'))).j.id;   // processo com cliente ligado no cadastro
  const a2 = (await api('dono', 'POST', 'db/calculos', velho('00044445520268090005'))).j.id;       // processo só com nome das partes
  const a3 = (await api('dono', 'POST', 'db/calculos', velho('9999999-99.2026.8.09.0999'))).j.id;  // processo que não está no cadastro
  const pv2 = await abrir('dono', 390, 900);
  await pv2.evaluate(() => document.querySelector('#drawer [data-tab="atualizacao"]').click()); await pv2.waitForTimeout(2200);
  const itemDe = (num) => pv2.locator('#auListaCorpo .au-it2', { hasText: num });
  const t1 = (await itemDe('0007777-88').first().innerText()).replace(/\s+/g, ' ');
  check(/MARIA SOUZA/i.test(t1) && !/Sem cliente/i.test(t1), 'cálculo antigo sem cliente mostra o cliente do processo cadastrado (' + t1.slice(0, 60) + ')');
  const doc = async (id) => { const d = ((await api('dono', 'GET', 'db/calculos')).j.docs || []).filter((x) => x.id === id)[0]; return d ? d.data : null; };
  let g1 = await doc(a1); for (let i = 0; i < 10 && !(g1 && g1.clienteId); i++) { await pv2.waitForTimeout(500); g1 = await doc(a1); }
  check(g1 && g1.clienteId === 'au-c1', 'e o vínculo do cálculo antigo é gravado (cadastro do processo)' + (g1 ? '' : ' [cálculo não achado]'));
  const t2 = (await itemDe('00044445520268090005').first().innerText()).replace(/\s+/g, ' ');
  check(/JO[ÃA]O PEREIRA/i.test(t2) && /pelo nome/i.test(t2), 'processo só com nome das partes: cliente achado pelo nome, com aviso para confirmar (' + t2.slice(0, 90) + ')');
  const g2 = await doc(a2);
  check(g2 && !g2.clienteId, 'o cliente deduzido só pelo nome NÃO é gravado sozinho');
  const t3 = (await itemDe('9999999-99').first().innerText()).replace(/\s+/g, ' ');
  check(/Sem cliente/i.test(t3) && /não está no cadastro/i.test(t3), 'processo fora do cadastro continua "Sem cliente", agora dizendo o motivo');
  await itemDe('00044445520268090005').first().locator('[data-au-a="abrir"]').click(); await pv2.waitForTimeout(600);
  check(await pv2.locator('select[data-au="clienteId"]').inputValue().then((v) => /./.test(v)), 'ao abrir o cálculo antigo o cliente deduzido já vem escolhido');
  // cálculo novo com processo cadastrado só pelas partes e cliente de nome "parecido": o app sugere o cliente com um toque
  await pv2.click('[data-au-a="lista"]'); await pv2.click('[data-au-a="novo"]'); await pv2.click('[data-au-a="cenario"][data-v="execucao"]'); await pv2.waitForTimeout(600);
  await pv2.fill('[data-au="processo"]', '00088887720268090006'); await pv2.waitForTimeout(600);
  check(await pv2.inputValue('[data-au="clienteId"]') === '' && await pv2.locator('#auVinc [data-au-a="cli-sug"][data-id="au-c4"]').count() === 1, 'processo só com as partes e nome de cliente parecido: o app sugere o cliente (botão)');
  await pv2.click('#auVinc [data-au-a="cli-sug"][data-id="au-c4"]'); await pv2.waitForTimeout(400);
  check(await pv2.inputValue('[data-au="clienteId"]') === 'au-c4' && await pv2.locator('#auVinc [data-au-a="cli-sug"]').count() === 0, 'tocar na sugestão escolhe o cliente e tira os botões');
}
check(!erros.length, 'sem erros de script na tela' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); bcb.close(); process.exit(falhas ? 1 : 0);
