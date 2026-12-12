// Sub-aba Entradas (Finanças) + linha de lucros na Divisão do mês. Só dados fictícios.
// Suba antes:  npx wrangler dev --local --persist-to .dev-data --var SENHA:senha-de-teste-123 --port 8802   (ou: node test/rodar.mjs entradas-tela)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8802', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const dia = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10), agora = new Date().toISOString(), hoje = dia(0), mes0 = hoje.slice(0, 7);
let r = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.2' } }); const ck = r.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + '/api/db/' + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
for (const col of ['casos', 'termosAcordo', 'alvaras', 'clientes', 'despesas', 'receitasManuais', 'metas', 'saldos', 'config', 'extratos', 'obraMov']) for (const d of (await (await api('GET', col)).json()).docs) await api('DELETE', col + '/' + d.id);
await api('PUT', 'config/backup', { ultimoEm: agora });
// honorários cadastrados e recebidos hoje: processo (à vista), acordo (1 parcela) e alvará
await api('PUT', 'casos/c1', { cliente: 'Joana Pereira Lima', nomeAcao: 'Inventário', origem: 'proprio', doProcesso: true, formaPagamento: 'avista', valorHonorarios: 1000, avista: { data: hoje, pago: true, dataRecebimento: hoje, recebidoEm: agora }, criadoEm: agora });
await api('PUT', 'termosAcordo/a1', { partes: 'Construtora Alfa', origem: 'proprio', valorMeuHonorario: 400, parcelas: [{ numero: 1, valor: 400, data: hoje, pago: true, dataRecebimento: hoje, recebidoEm: agora }], criadoEm: agora });
await api('PUT', 'alvaras/v1', { partes: 'Carlos Eduardo Menezes', origem: 'proprio', valorMeuHonorario: 700, status: 'recebido', dataRecebimento: hoje, recebidoEm: agora, previsaoLevantamento: hoje, criadoEm: agora });
// lançados à mão e transferências
await api('PUT', 'receitasManuais/r1', { descricao: 'Pix de Fulano de Tal', coluna: 'pj', valor: 300, mesReferencia: mes0, data: hoje, recorrente: false, criadoEm: agora });
await api('PUT', 'receitasManuais/r2', { descricao: 'Aluguel recebido', coluna: 'pf', valor: 1300, mesReferencia: mes0, data: hoje, recorrente: false, criadoEm: agora });
const par = async (id, rot, valor) => { await api('PUT', 'receitasManuais/t' + id, { descricao: rot + ' (da PJ)', coluna: 'pf', valor, mesReferencia: mes0, data: hoje, recorrente: false, transferenciaId: 'tf' + id, criadoEm: agora });
  await api('PUT', 'despesas/t' + id, { nome: rot + ' para PF', coluna: 'pj', tipo: 'unica', categoria: 'pessoal', valor, data: hoje, mesReferencia: mes0, pago: true, dataPagamento: hoje, transferenciaId: 'tf' + id, criadoEm: agora }); };
await par('1', 'Pró-labore', 3000); await par('2', 'Distribuição de lucros', 1000);
await api('PUT', 'receitasManuais/ap1', { descricao: 'Aporte da PF', coluna: 'pj', valor: 500, mesReferencia: mes0, data: hoje, recorrente: false, transferenciaId: 'tfap', semDivisao: true, criadoEm: agora });
await api('PUT', 'saldos/pj', { coluna: 'pj', saldoAtual: 9000, atualizadoEm: agora, historico: [{ valor: 9000, data: agora }] });
await api('PUT', 'saldos/pf', { coluna: 'pf', saldoAtual: 5000, atualizadoEm: agora, historico: [{ valor: 5000, data: agora }] });
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 900 } }); const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(e.message)); await page.route(/fonts\./, r => r.abort());
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(2800);
const aba = async k => { await page.evaluate(x => document.querySelector('#drawer .dr-it[data-fin="' + x + '"]').click(), k); await page.waitForTimeout(900); };
const vis = s => page.evaluate(x => { const e = document.querySelector(x); return !!e && e.offsetParent !== null; }, s);
const tx = s => page.evaluate(x => (document.querySelector(x) || {}).innerText.replace(/\s+/g, ' ') || '', s);
// 1) Divisão do mês: linha das transferências extras / dos lucros
await aba('geral');
let dv = await tx('#finGeral');
check(/Transferências extras para a PF/.test(dv) && /R\$\s*4\.000,00/.test(dv), 'Divisão: transferências acima do plano aparecem numa linha própria (R$ 4.000,00) — ' + (dv.match(/Transfer[^R]*R\$\s*[\d.,]+/) || [''])[0]);
// 2) sub-aba Entradas existe, depois de Despesas
await aba('pj');
const barra = await page.evaluate(() => [...document.querySelectorAll('[data-mf-aba]')].map(b => b.textContent.trim()).join('|'));
check(/Despesas\|Entradas\|/.test(barra), 'a sub-aba Entradas fica logo depois de Despesas (' + barra + ')');
check(/Ver em Entradas/.test(await tx('#colunaFinanceiroPj')) && !(await vis('#colunaFinanceiroPj [data-nova-receita]')), 'na PJ ficou só o resumo com "Ver em Entradas" (sem a lista nem o botão de lançar)');
check(/Cadastrados no sistema R\$\s*2\.100,00/.test(await tx('#colunaFinanceiroPj')), 'o resumo da PJ separa os honorários cadastrados (R$ 2.100,00)');
await aba('pf');
check(/Ver em Entradas/.test(await tx('#colunaFinanceiroPf')) && !(await vis('#colunaFinanceiroPf [data-nova-receita]')), 'na PF também: resumo com "Ver em Entradas"');
await page.click('#colunaFinanceiroPf [data-ent="ir"]'); await page.waitForTimeout(900);
check(await vis('#finEntradas') && !(await vis('#colunaFinanceiroPf')), 'o link leva à aba Entradas');
// 3) totais e lista
let e = await tx('#finEntradas');
check(/R\$\s*2\.400,00 ENTROU NA/i.test(e) || /R\$ 2\.400,00.*entrou na/i.test(e), 'total que entrou na PJ = R$ 2.400,00 (honorários 2.100 + avulso 300, sem o aporte)');
check(/R\$\s*1\.300,00/.test(e) && /R\$\s*4\.000,00/.test(e) && /R\$\s*500,00/.test(e), 'PF R$ 1.300,00, da PJ para a PF R$ 4.000,00 e da PF para a PJ R$ 500,00');
check(/Joana Pereira Lima/.test(e) && /Construtora Alfa/.test(e) && /Carlos Eduardo Menezes/.test(e), 'os honorários cadastrados (processo, acordo e alvará) aparecem');
check(/Processo/.test(e) && /Acordo/.test(e) && /Alvará/.test(e), 'cada um com a origem (Processo, Acordo, Alvará)');
check(/Pix de Fulano de Tal/.test(e) && /avulso/i.test(e) && /Aluguel recebido/.test(e), 'os avulsos aparecem com o selo "avulso"');
check(/transferência PJ → PF/i.test(e) && /transferência PF → PJ/i.test(e) && /Distribuição de lucros/.test(e) && /Pró-labore/.test(e), 'as transferências aparecem com o sentido (PJ → PF, PF → PJ)');
const btn = await page.evaluate(() => { const b = document.querySelector('#finEntradas [data-ent="nova"]'); return { t: b.textContent.trim(), antes: getComputedStyle(b, '::before').content }; });
check(btn.t === 'Lançar receita' && (btn.antes === 'none' || btn.antes === 'normal' || btn.antes === '""'), 'o botão é "Lançar receita", sem o sinal de +');
// 4) filtros
const f = async (g, v) => { await page.click('[data-ent-f="' + g + '"][data-v="' + v + '"]'); await page.waitForTimeout(400); return tx('#finEntradas'); };
e = await f('origem', 'cad'); check(/Joana Pereira Lima/.test(e) && !/Pix de Fulano/.test(e) && !/Aluguel recebido/.test(e) && !(await vis('#entRec_pj .financeiro-item')), 'Origem = Cadastrado mostra só os honorários do sistema');
e = await f('origem', 'transf'); check(!/Joana Pereira Lima/.test(e) && /Pró-labore/.test(e) && !/Pix de Fulano/.test(e), 'Origem = Transferência mostra só as transferências');
e = await f('origem', 'avulso'); check(/Pix de Fulano/.test(e) && /Aluguel recebido/.test(e) && !/Pró-labore/.test(e) && !/Joana Pereira Lima/.test(e), 'Origem = Avulso mostra só os lançados à mão');
e = await f('origem', 'tudo'); e = await f('conta', 'pf'); check(/Aluguel recebido/.test(e) && !/Pix de Fulano/.test(e) && !/Joana Pereira Lima/.test(e), 'Conta = PF esconde a PJ e os honorários');
e = await f('conta', 'tudo'); await page.fill('#entBusca', 'construtora'); await page.waitForTimeout(400); e = await tx('#finEntradas');
check(/Construtora Alfa/.test(e) && !/Joana Pereira Lima/.test(e) && !/Pix de Fulano/.test(e), 'a busca filtra por nome');
await page.fill('#entBusca', ''); await page.waitForTimeout(300);
// 5) lançar receita pela própria aba
await page.click('#finEntradas [data-ent="nova"]'); await page.waitForSelector('#receitaDescInput');
await page.fill('#receitaDescInput', 'Venda do tablet'); await page.fill('#receitaValorInput', '250').catch(() => {});
await page.click('#saveBtnReceita'); await page.waitForTimeout(1500);
const okRec = /Venda do tablet/.test(await tx('#finEntradas'));
if (!okRec) console.log('   DEBUG erro do formulário: ' + await tx('#formErrorReceita') + ' | aba atual: ' + await page.evaluate(() => [document.getElementById('finEntradas').style.display, document.querySelector('.dr-it.ativo,.dr-it.active')?.getAttribute('data-fin')].join(',')) + ' | texto: ' + (await tx('#finEntradas')).slice(0, 300));
check(okRec, '"Lançar receita" lança na própria aba e a receita aparece nela');
// 6) tocar num honorário abre a origem
await page.evaluate(() => document.querySelector('[data-ent-abrir^="acordo|"]').click()); await page.waitForTimeout(900);
check(await page.evaluate(() => /Construtora Alfa/.test((document.querySelector('#bodyAcordos') || document.body).innerText)) && await page.evaluate(() => document.querySelector('[data-tab="acordos"].ativo, [data-tab="acordos"].active, [data-tab="acordos"][aria-current]') !== null || !document.getElementById('finEntradas').offsetParent), 'tocar no acordo abre o acordo de origem');
// 7) só lucros: a linha passa a se chamar "Lucros distribuídos"
await api('DELETE', 'receitasManuais/t1'); await api('DELETE', 'despesas/t1');
await page.reload(); await page.waitForTimeout(2800); await aba('geral'); dv = await tx('#finGeral');
check(/Lucros distribuídos \(fora do plano\)/.test(dv) && /R\$\s*1\.000,00/.test(dv), 'só com lucros extras, a linha se chama "Lucros distribuídos (fora do plano)" (R$ 1.000,00)');
// 8) celular: nada estoura a largura
await aba('entradas'); await page.waitForTimeout(600);
const larg = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
check(larg.sw <= larg.cw + 1, 'no celular a aba Entradas não estoura a largura (' + larg.sw + ' / ' + larg.cw + ')');
const sub = await page.evaluate(() => { const l = document.querySelector('.ent-lk'); const sd = l && l.querySelector('.ent-sub'); if (!sd) return 'sem sub-linha'; const c = getComputedStyle(sd), r = sd.getBoundingClientRect(); return JSON.stringify({ t: sd.innerText, display: c.display, h: Math.round(r.height), w: Math.round(r.width), fs: c.fontSize, vis: c.visibility, op: c.opacity, col: c.color, pai: Math.round(l.getBoundingClientRect().height) }); });
check(!/sem sub-linha/.test(sub), 'cada honorário cadastrado mostra a data e a origem na segunda linha: ' + sub);
if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/entradas-390.png', fullPage: true });
// menu lateral enxuto: só o essencial de Finanças fica à vista; o resto abre pelas abas de Finanças
await page.evaluate(() => { const m = document.getElementById('btMais'); if (m) m.click(); }); await page.waitForTimeout(500);
const menu = await page.evaluate(() => [...document.querySelectorAll('#drawer .dr-it')].filter(e => e.offsetParent !== null).map(e => (e.querySelector('.lab') || e).textContent.trim()));
const fica = ['Visão geral', 'Divisão do mês', 'Hygor (PJ)', 'Pessoa física', 'Construção', 'Extratos do banco'], sai = ['Despesas', 'Entradas', 'Patrimônio e metas', 'Orçamento', 'Análises', 'Recebi R$'];
check(fica.every(n => menu.includes(n)), 'menu lateral: continuam à vista Visão geral, Divisão, PJ, PF, Construção e Extratos (faltando: ' + (fica.filter(n => !menu.includes(n)).join(', ') || 'nenhum') + ')');
check(sai.every(n => !menu.includes(n)), 'menu lateral: saíram Despesas, Entradas, Patrimônio, Orçamento, Análises e Recebi R$ (ainda à vista: ' + (sai.filter(n => menu.includes(n)).join(', ') || 'nenhum') + ')');
check(await page.evaluate(() => [...document.querySelectorAll('.md-abas button')].some(b => /Orçamento/.test(b.textContent)) || !!document.querySelector('#drawer .dr-it[data-fin="orcamento"]')), 'Orçamento continua existindo (barra de abas de Finanças / botão escondido)');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
