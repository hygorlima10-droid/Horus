// Atualização: o NOME DO CLIENTE aparece em todo cálculo (foto do dono, 14/12: vários "Sem cliente"), com muitos clientes cadastrados,
// processo com mais de um cliente, cálculo novo ligado pelo número do processo ou pelo nome do cliente, e a aba aberta volta no recarregar.
// Grupo 'atualizacao':  node test/rodar.mjs atualizacao-nome-cliente
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8824';
const TOK = { dono: 'tok-dono-0000000000000000000000000001' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (m, p, b) => fetch(B + '/api/' + p, { method: m, headers: { cookie: 'sessao=' + TOK.dono, ...(b ? { 'content-type': 'application/json' } : {}) }, body: b === undefined ? undefined : JSON.stringify(b) }).then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const agora = new Date().toISOString(), hoje = agora.slice(0, 10);
const cli = (nome, extra) => ({ nome, pagador: 'cliente', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], cobrancas: [], promessas: [], ...(extra || {}) });
// 130 clientes (mais que uma página de 100) com nomes inventados
const nomes = []; for (let i = 1; i <= 130; i++) nomes.push('Cliente Fictício ' + String(i).padStart(3, '0') + ' Souza');
await Promise.all(nomes.map((n, i) => api('PUT', 'db/clientes/nc-' + (i + 1), cli(n))));
const dig = (n) => n.replace(/\D/g, '');
const procs = [['0001111-11.2026.8.09.0001', ['nc-5']], ['0002222-22.2026.8.09.0002', ['nc-128']], ['0003333-33.2026.8.09.0003', ['nc-3', 'nc-129']], ['0004444-44.2026.8.09.0004', []]];
for (const [n, ids] of procs) await api('PUT', 'db/processos/' + dig(n), { numero: n, partes: ids.length ? 'Fulano x Beltrano' : 'Cliente Fictício 130 Souza x Banco Y', orgao: 'TJGO · 1ª Vara Cível', clienteIds: ids, honorarios: 'sem', arquivado: false, origem: 'manual' });
const calc = (proc, cid, tit) => ({ cenario: 'cumprimento', titulo: tit, clienteId: cid, processo: proc, principais: [], custas: [], abatimentos: [], dataFinal: hoje, perfil: 'selic', indice: 'ipca', resumo: { total: 1000, dataFinal: hoje }, atualizadoEm: agora, criadoEm: agora });
await api('POST', 'db/calculos', calc('0001111-11.2026.8.09.0001', 'nc-5', 'Cumprimento de sentença · A'));
await api('POST', 'db/calculos', calc('0002222-22.2026.8.09.0002', 'nc-128', 'Cumprimento de sentença · B'));
await api('POST', 'db/calculos', calc('0003333-33.2026.8.09.0003', 'nc-129', 'Cumprimento de sentença · C'));
await api('POST', 'db/calculos', calc('', 'nc-127', 'Execução de título extrajudicial · D'));
const br = await chromium.launch(); const erros = [];
const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]);
const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\./, (r) => r.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 });
// abre a Atualização o mais cedo possível (sem esperar o app "assentar")
await p.evaluate(() => document.querySelector('#drawer [data-tab="atualizacao"]').click()); await p.waitForTimeout(2500);
const lista = async () => (await p.locator('#auListaCorpo').innerText()).replace(/\s+/g, ' ');
let t = await lista();
check(/Cliente Fictício 005 Souza/.test(t) && /Cliente Fictício 128 Souza/.test(t) && /Cliente Fictício 129 Souza/.test(t) && /Cliente Fictício 127 Souza/.test(t), 'cada cálculo mostra o nome do cliente gravado (inclusive clientes cadastrados depois do 100º): ' + t.slice(0, 200));
check(!/Sem cliente/.test(t), 'nenhum cálculo aparece como "Sem cliente"');

// cálculo cujo cliente gravado não está na lista deste aparelho: usa o nome guardado no cálculo (título), não "Sem cliente"
await api('POST', 'db/calculos', calc('0003333-33.2026.8.09.0003', 'cliente-que-sumiu', 'Cumprimento de sentença · Fulana de Tal Inventada · 0003333-33.2026.8.09.0003'));
await api('POST', 'db/calculos', { ...calc('', 'outro-que-sumiu', 'Execução de título extrajudicial'), clienteNome: 'Beltrano Inventado' });
await p.evaluate(() => { auS.ok = false; }).catch(() => { });
await p.reload(); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(1500);
t = await lista();
check(/Fulana de Tal Inventada/.test(t) && /Beltrano Inventado/.test(t) && !/Sem cliente/.test(t), 'cliente gravado que não está na lista: mostra o nome guardado no cálculo (' + t.slice(0, 120) + ')');
// ligação automática num cálculo NOVO
await p.click('[data-au-a="novo"]'); await p.click('[data-au-a="cenario"][data-v="cumprimento"]'); await p.waitForTimeout(500);
await p.fill('[data-au="processo"]', '0001111-11.2026.8.09.0001'); await p.waitForTimeout(700);
check(await p.inputValue('[data-au="clienteId"]') === 'nc-5', 'digitando o número do processo, o cliente do cadastro é ligado sozinho');
await p.fill('[data-au="processo"]', ''); await p.selectOption('[data-au="clienteId"]', ''); await p.waitForTimeout(300);
await p.fill('[data-au="processo"]', '0003333-33.2026.8.09.0003'); await p.waitForTimeout(700);
check(await p.inputValue('[data-au="clienteId"]') === '' && /2 clientes/.test((await p.locator('#auVinc').innerText())), 'processo com dois clientes: não escolhe sozinho e pede para escolher');
await p.fill('[data-au="processo"]', '0004444-44.2026.8.09.0004'); await p.waitForTimeout(300); await p.press('[data-au="processo"]', 'Tab'); await p.waitForTimeout(700);
check(await p.inputValue('[data-au="clienteId"]') === 'nc-130', 'processo só com o nome das partes: o cliente é achado pelo nome (' + (await p.inputValue('[data-au="clienteId"]')) + ')');
await p.fill('[data-au="processo"]', ''); await p.selectOption('[data-au="clienteId"]', ''); await p.waitForTimeout(300);
await p.fill('[data-au="_buscaCli"]', 'Cliente Fictício 005'); await p.waitForTimeout(600);
check(await p.inputValue('[data-au="clienteId"]') === 'nc-5' && (await p.inputValue('[data-au="processo"]')) === '0001111-11.2026.8.09.0001', 'digitando o nome do cliente, o cliente e o processo dele são ligados sozinhos');
// desktop: recarregar a página volta para a mesma aba
await p.evaluate(() => document.querySelector('#drawer [data-tab="clientes"]').click()); await p.waitForTimeout(600);
await p.reload(); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(1500);
check(await p.evaluate(() => getComputedStyle(document.getElementById('headClientes')).display !== 'none' && getComputedStyle(document.getElementById('bodyInicio')).display === 'none'), 'no computador, ao recarregar a página volta para a aba em que estava (Clientes)');
const p2 = await ctx.newPage(); await p2.route(/fonts\./, (r) => r.abort()); await p2.goto(B + '/'); await p2.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p2.waitForTimeout(1500);
check(await p2.evaluate(() => getComputedStyle(document.getElementById('bodyInicio')).display !== 'none'), 'abrir o app em outra janela continua começando no Início');
await p2.close();
const cel = await br.newContext({ viewport: { width: 390, height: 800 } }); await cel.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]);
const pc = await cel.newPage(); await pc.route(/fonts\./, (r) => r.abort()); await pc.goto(B + '/'); await pc.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await pc.waitForTimeout(1500);
await pc.evaluate(() => document.querySelector('#drawer [data-tab="clientes"]').click()); await pc.waitForTimeout(500); await pc.reload(); await pc.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await pc.waitForTimeout(1500);
check(await pc.evaluate(() => getComputedStyle(document.getElementById('bodyInicio')).display !== 'none'), 'no celular a página continua abrindo no Início (a volta à aba é só do computador)');
check(!erros.length, 'sem erros de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); process.exit(falhas ? 1 : 0);
