// Fatura do cartão = a despesa de cartão (uma só): na leitura o app reconhece o vencimento e PERGUNTA se a fatura já foi paga. Paga → despesa já paga (na data informada);
// ainda não paga → despesa a pagar no vencimento. Sem responder não confirma. As despesas de cartão cadastradas à mão podem ser excluídas de uma vez (lixeira de 30 dias).
// Servidor do grupo 'leitor':  node test/rodar.mjs fatura-paga-tela
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8822', TOK = 'tok-dono-0000000000000000000000000001';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (m, p, b) => fetch(B + '/api/db/' + p, { method: m, headers: { cookie: 'sessao=' + TOK, 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined });
const lista = async (c) => ((await (await api('GET', c)).json()).docs || []).map((d) => ({ id: d.id, ...d.data }));
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
for (const c of ['extratos', 'despesas']) for (const d of await lista(c)) await api('DELETE', c + '/' + d.id);
// despesas de cartão cadastradas à mão (uma única e uma recorrente) e uma despesa comum, que não pode ser tocada
const base = { coluna: 'pf', categoria: 'outros', pago: false, ativa: true, parciais: [], pagamentos: {}, criadoEm: agora, valorPadrao: null, diaVencimento: null, pausadaAPartirDeMes: null, pagoEm: null, dataPagamento: null };
if (!process.env.SEM_DESP) await api('PUT', 'despesas/cad1', { ...base, nome: 'Cartão Nubank', tipo: 'unica', categoria: 'cartao', valor: 1800, data: dia(5), mesReferencia: dia(5).slice(0, 7) });
if (!process.env.SEM_DESP) await api('PUT', 'despesas/cad2', { ...base, nome: 'Fatura Itaú', tipo: 'fixa', categoria: 'cartao', valor: 900, valorPadrao: 900, diaVencimento: 10, data: dia(1), mesReferencia: dia(1).slice(0, 7) });
if (!process.env.SEM_DESP) await api('PUT', 'despesas/comum', { ...base, nome: 'Aluguel', tipo: 'unica', valor: 2000, data: dia(3), mesReferencia: dia(3).slice(0, 7) });
const csv = ['date,title,amount', `${dia(-6)},Supermercado Central,"100,00"`, `${dia(-5)},Farmacia Saude Total,"50,00"`, `${dia(-4)},Uber *Trip,"30,00"`].join('\n');
fs.writeFileSync('/tmp/fatura-teste_2099-01-01.csv', csv);
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 } }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
const p = await ctx.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\./, (r) => r.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) {} });
if (process.env.DEBUG_FP) p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); }); let dlg = ''; p.on('dialog', (d) => { dlg = d.message(); d.accept(); });
await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000);
await p.evaluate(() => document.querySelector('#drawer [data-tab="extratos"]').click()); await p.waitForTimeout(1000);
const cartao = () => p.evaluate(() => (document.getElementById('fatCartao') || { innerText: '' }).innerText.replace(/\s+/g, ' '));
const enviar = async () => { await p.evaluate(() => { document.getElementById('impArq').style.display = 'block'; }); await p.setInputFiles('#impArq', '/tmp/fatura-teste_2099-01-01.csv'); await p.waitForTimeout(3500); };
await enviar();
let t = await cartao(); if (process.env.DEBUG_FP) console.log('CARTAO', t.slice(0, 600), '| BODY', await p.evaluate(() => document.getElementById('bodyExtratos').innerText.replace(/\s+/g, ' ').slice(0, 900)));
check(/Esta fatura já foi paga\?/i.test(t) && await p.locator('#fatCartao [data-fat="paga"]').count() === 2, 'a fatura lida pergunta "Esta fatura já foi paga?" (Já paguei / Ainda não paguei)');
check(/Há 2 despesa\(s\) de cartão cadastrada\(s\) à mão/.test(t) && /Cartão Nubank/.test(t) && !/Aluguel/.test(t), 'avisa das despesas de cartão cadastradas à mão (a despesa comum não entra)');
check(!/Trocar a despesa/.test(t), 'a opção antiga "Trocar a despesa Cartão pelo detalhe" não existe mais');
await p.fill('#fatCartao input[type=date]', dia(10)); await p.dispatchEvent('#fatCartao input[type=date]', 'change'); await p.waitForTimeout(400);
await p.evaluate(() => { [...document.querySelectorAll('#fatCartao select[data-fat-k]')].forEach((e) => { if (![...e.options].some((o) => o.value === 'Outros')) e.add(new Option('Outros', 'Outros')); e.value = 'Outros'; e.dispatchEvent(new Event('change', { bubbles: true })); }); }); await p.waitForTimeout(400);
// sem responder: não confirma
await p.click('#fatCartao [data-fat="confirmar"]'); await p.waitForTimeout(800);
check((await lista('despesas')).filter((d) => d.faturaId).length === 0 && /Diga se a fatura já foi paga/.test(await p.evaluate(() => document.body.innerText)), 'sem responder se foi paga, a fatura não é confirmada (o app avisa)');
// ainda não paga
await p.click('#fatCartao [data-fat="paga"][data-v="nao"]'); await p.waitForTimeout(500);
t = await cartao();
check(/despesa de cartão a pagar/.test(t) && !/Data em que foi paga/.test(t), '"Ainda não paguei": explica que vai como despesa a pagar e não pede data');
await p.click('#fatCartao [data-fat="confirmar"]'); await p.waitForTimeout(2500);
let df = (await lista('despesas')).filter((d) => d.faturaId);
check(df.length === 1 && df[0].pago === false && df[0].dataPagamento === null && df[0].data === dia(10) && df[0].coluna === 'pf' && Math.abs(df[0].valor - 180) < 0.005 && df[0].categoria === 'cartao', 'a despesa da fatura nasce A PAGAR, vence em ' + dia(10) + ', R$ 180,00, na conta PF');
// desfaz e refaz como paga
await p.evaluate(() => { const b = document.querySelector('#fatCartao [data-fat="desfazer"]'); if (b) b.click(); }); await p.waitForTimeout(2500);
check((await lista('despesas')).filter((d) => d.faturaId).length === 0, 'desfazer a fatura tira a despesa');
t = await cartao();
await p.click('#fatCartao [data-fat="paga"][data-v="sim"]'); await p.waitForTimeout(500);
check(await p.locator('#fatCartao input[id$="_pagaem"]').count() === 1 && /despesa de cartão já paga/.test(await cartao()), '"Já paguei": pede a data em que foi paga e explica que vai como despesa já paga');
await p.fill('#fatCartao input[id$="_pagaem"]', ''); await p.dispatchEvent('#fatCartao input[id$="_pagaem"]', 'change');
await p.click('#fatCartao [data-fat="confirmar"]'); await p.waitForTimeout(800);
check((await lista('despesas')).filter((d) => d.faturaId).length === 0, 'paga, mas sem a data: não confirma');
await p.fill('#fatCartao input[id$="_pagaem"]', dia(-1)); await p.dispatchEvent('#fatCartao input[id$="_pagaem"]', 'change');
await p.click('#fatCartao [data-fat="confirmar"]'); await p.waitForTimeout(2500);
df = (await lista('despesas')).filter((d) => d.faturaId);
check(df.length === 1 && df[0].pago === true && df[0].dataPagamento === dia(-1) && !!df[0].pagoEm && Math.abs(df[0].valor - 180) < 0.005, 'a despesa nasce JÁ PAGA, na data informada (' + dia(-1) + ')');
// excluir as cadastradas à mão
await p.evaluate(() => document.querySelector('#drawer [data-tab="extratos"]').click()); await p.waitForTimeout(600);
await p.evaluate(() => window.__horusTeste && window.__horusTeste.fatExcluirCadastradas ? window.__horusTeste.fatExcluirCadastradas() : null); await p.waitForTimeout(2500);
const resto = (await lista('despesas')).map((d) => d.nome).sort();
check(!resto.includes('Cartão Nubank') && !resto.includes('Fatura Itaú') && resto.includes('Aluguel') && df.length === 1 && /Excluir 2 despesa\(s\) de cartão/.test(dlg) && /Cartão Nubank/.test(dlg) && /Fatura Itaú \(recorrente\)/.test(dlg), 'excluir remove as 2 despesas de cartão cadastradas à mão (confirmando os nomes), mantém "Aluguel" e a despesa da fatura lida');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
for (const c of ['extratos', 'despesas']) for (const d of await lista(c)) await api('DELETE', c + '/' + d.id);
await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
