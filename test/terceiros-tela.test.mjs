// Compras para terceiros: "alguém me pede para comprar e me paga por Pix". Conta corrente por pessoa (saída = paguei por ela; entrada = ela me pagou),
// nos extratos da conta (paguei por Pix/débito; ela pagou por Pix, antes ou depois) e na fatura do cartão de crédito (compra marcada "É de terceiro").
// Nada disso é despesa nem receita: não entra no dia a dia nem em receitas. Sugere a pessoa quando o nome do Pix bate com uma conta aberta.
// Servidor do grupo 'leitor':  node test/rodar.mjs terceiros-tela
import fs from 'node:fs'; import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8822', TOK = 'tok-dono-0000000000000000000000000001';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (m, p, b) => fetch(B + '/api/db/' + p, { method: m, headers: { cookie: 'sessao=' + TOK, 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined });
const lista = async (c) => ((await (await api('GET', c)).json()).docs || []).map((d) => ({ id: d.id, ...d.data }));
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
const arq = (id, titulo, lanc) => api('PUT', 'extratos/arq_' + id, { tipo: 'arquivo', fileId: id, titulo, lidoEm: agora, status: 'pendente', motivo: '', chave: 'sicoob-1-1', banco: 'Sicoob', tipoConta: 'pf', ag: '', cc: '1', titular: {}, de: dia(-14), ate: dia(-1), emitido: agora, saldoAtual: null, saldoNovo: false, nTotal: lanc.length, lanc, todas: lanc.map((l) => [l.d, l.v, l.s]) });
const lc = (h, d, s, n, v) => ({ h, d, s, n, o: '', v });
for (const c of ['extratos', 'despesas', 'receitasManuais']) for (const d of await lista(c)) await api('DELETE', c + '/' + d.id);
await api('PUT', 'config/extratos', { contas: { 'sicoob-1-1': { coluna: 'pf', rotulo: 'Sicoob PF · cc 1', banco: 'Sicoob', confirmada: true } }, pastaId: 'p', pastaNome: 'Extratos' });
await arq('t1', 'extrato-1', [lc('h1', dia(-3), 'Pix enviado LOJA DO BAIRRO', 'LOJA DO BAIRRO LTDA', -8500), lc('h2', dia(-2), 'Pix enviado MERCADO', 'MERCADO CENTRAL', -4000)]);
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 } }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
const p = await ctx.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\./, (r) => r.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) {} });
p.on('dialog', (d) => d.accept('Maria Prado')); if (process.env.DEBUG_TT) p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
const abrirExtratos = async () => { await p.evaluate(() => document.querySelector('#drawer [data-tab="extratos"]').click()); await p.waitForTimeout(1200); };
await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000); await abrirExtratos();

console.log('\n— Paguei por outra pessoa (Pix) e conferência do extrato');
await p.click('#extConferir'); await p.waitForTimeout(1200);
const opts = await p.evaluate(() => [...document.querySelectorAll('#extLinhas select[data-campo="act"]')][0].innerText);
check(/Paguei por outra pessoa/.test(opts), 'nas saídas aparece a opção "Paguei por outra pessoa (a conta dela fica com você)"');
await p.selectOption('#extLinhas [data-lin="0"] select[data-campo="act"]', 'terceCompra'); await p.waitForTimeout(400);
check(await p.locator('#extLinhas [data-lin="0"] input[data-campo="pessoa"]').count() === 1 && await p.locator('#extLinhas [data-lin="0"] input[data-campo="descr"]').count() === 1, 'a linha pede o nome da pessoa e o que foi');
await p.click('#extConfirmarBtn'); await p.waitForTimeout(600);
check(/diga de quem é a compra/.test(await p.locator('#extErro').innerText()), 'sem o nome da pessoa o app não deixa confirmar');
await p.fill('#extLinhas [data-lin="0"] input[data-campo="pessoa"]', 'João Silva'); await p.dispatchEvent('#extLinhas [data-lin="0"] input[data-campo="pessoa"]', 'input');
await p.fill('#extLinhas [data-lin="0"] input[data-campo="descr"]', 'Tinta e rolo'); await p.dispatchEvent('#extLinhas [data-lin="0"] input[data-campo="descr"]', 'input');
await p.selectOption('#extLinhas [data-lin="1"] select[data-campo="act"]', 'ignorar'); await p.waitForTimeout(300);
await p.click('#extConfirmarBtn'); await p.waitForTimeout(2500);
let ter = (await lista('extratos')).filter((d) => d.tipo === 'terceiro');
check(ter.length === 1 && ter[0].pessoa === 'João Silva' && ter[0].movs.length === 1 && ter[0].movs[0].tipo === 'saida' && ter[0].movs[0].valor === 85 && ter[0].movs[0].desc === 'Tinta e rolo' && ter[0].movs[0].via === 'conta', 'a conta de João Silva nasce com a saída de R$ 85,00 (Tinta e rolo)');
check((await lista('extratos')).filter((d) => d.tipo === 'diaadia').length === 0 && (await lista('despesas')).length === 0 && (await lista('receitasManuais')).length === 0, 'não vira gasto do dia a dia, nem despesa, nem receita');
await abrirExtratos();
let tx = await p.locator('#extTerc').innerText();
check(/Compras para terceiros/.test(tx) && /João Silva/.test(tx) && /te deve R\$\s?85,00/.test(tx) && /Não é despesa nem receita sua/.test(tx), 'a aba Extratos mostra "Compras para terceiros": João Silva te deve R$ 85,00');

console.log('\n— O Pix dele chega: a pessoa é sugerida');
await arq('t2', 'extrato-2', [lc('h3', dia(-1), 'Pix recebido JOAO SILVA', 'JOAO SILVA', 8500), lc('h4', dia(-1), 'Pix recebido FULANO', 'FULANO DE TAL', 3000)]);
await p.reload(); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000); await abrirExtratos();
await p.click('#extConferir'); await p.waitForTimeout(1200);
const l0 = await p.evaluate(() => { const l = [...document.querySelectorAll('#extLinhas [data-lin]')].find((e) => /JOAO SILVA/.test(e.innerText)); return { act: l.querySelector('select[data-campo="act"]').value, pessoa: (l.querySelector('input[data-campo="pessoa"]') || {}).value, txt: l.innerText.replace(/\s+/g, ' ') }; });
check(l0.act === 'terceRec' && l0.pessoa === 'João Silva' && /conta de terceiro de João Silva/.test(l0.txt), 'o Pix de "JOAO SILVA" já vem como "Pix de quem pediu a compra", com a pessoa João Silva (' + l0.act + ')');
const l1 = await p.evaluate(() => { const l = [...document.querySelectorAll('#extLinhas [data-lin]')].find((e) => /FULANO/.test(e.innerText)); return l.querySelector('select[data-campo="act"]').value; });
check(l1 === 'pend', 'um Pix de quem não tem conta continua para decidir (' + l1 + ')');
await p.evaluate(() => { const l = [...document.querySelectorAll('#extLinhas [data-lin]')].find((e) => /FULANO/.test(e.innerText)); const s = l.querySelector('select[data-campo="act"]'); s.value = 'terceRec'; s.dispatchEvent(new Event('change', { bubbles: true })); });
await p.waitForTimeout(300);
await p.evaluate(() => { const l = [...document.querySelectorAll('#extLinhas [data-lin]')].find((e) => /FULANO/.test(e.innerText)); const i = l.querySelector('input[data-campo="pessoa"]'); i.value = 'Fulano de Tal'; i.dispatchEvent(new Event('input', { bubbles: true })); });
await p.click('#extConfirmarBtn'); await p.waitForTimeout(2500);
ter = (await lista('extratos')).filter((d) => d.tipo === 'terceiro').sort((a, b) => a.pessoa.localeCompare(b.pessoa));
const joao = ter.find((d) => d.pessoa === 'João Silva'), fulano = ter.find((d) => d.pessoa === 'Fulano de Tal');
check(joao.movs.length === 2 && joao.movs.some((m) => m.tipo === 'entrada' && m.valor === 85) && joao.apelidos.includes('JOAO SILVA'), 'João Silva: entrada de R$ 85,00 registrada e o nome do Pix aprendido');
check(!!fulano && fulano.movs[0].tipo === 'entrada' && fulano.movs[0].valor === 30, 'Fulano de Tal: pagou R$ 30,00 antes de qualquer compra (conta aberta pelo Pix)');
if (process.env.DEBUG_TT) console.log('OVERLAY', await p.evaluate(() => document.getElementById('overlayExt').className + ' | ' + [...document.querySelectorAll('#extLinhas [data-lin]')].map((e) => e.innerText.replace(/\s+/g, ' ').slice(0, 120) + ' => ' + e.querySelector('select[data-campo="act"]').value).join(' || ') + ' | ERR ' + document.getElementById('extErro').innerText), JSON.stringify((await lista('extratos')).filter((d) => d.tipo === 'arquivo').map((d) => d.id + ':' + d.status)));
await abrirExtratos(); tx = await p.locator('#extTerc').innerText();
check(/João Silva[\s\S]*quitado/.test(tx) && /Fulano de Tal[\s\S]*você deve R\$\s?30,00/.test(tx), 'João Silva fica "quitado" e Fulano de Tal "você deve R$ 30,00 (ele pagou antes)"');
check((await lista('receitasManuais')).length === 0, 'nenhum dos dois Pix virou receita');
// abrir a conta, tirar um lançamento e acertar
await p.locator('#extTerc [data-ter="abrir"]').filter({ hasText: 'Fulano' }).click(); await p.waitForTimeout(300);
check(/recebi \(conta\)/.test(await p.locator('#extTerc').innerText()) && await p.locator('#extTerc [data-ter="quitar"]').count() === 1, 'a conta aberta lista os lançamentos e oferece "Acertar (dar por quitado)"');
await p.click('#extTerc [data-ter="quitar"]'); await p.waitForTimeout(1500);
check(/Fulano de Tal[\s\S]*quitado/.test(await p.locator('#extTerc').innerText()), 'acertar zera o saldo (entra um acerto manual)');
// o mesmo Pix lido de novo não duplica
const antes = (await lista('extratos')).filter((d) => d.tipo === 'terceiro').reduce((t, d) => t + d.movs.length, 0);
await p.evaluate(() => window.__horusTeste.terAdd('João Silva', { tipo: 'entrada', via: 'conta', valor: 85, data: '2026-01-01', h: 'h3' })); await p.waitForTimeout(800);
check((await lista('extratos')).filter((d) => d.tipo === 'terceiro').reduce((t, d) => t + d.movs.length, 0) === antes, 'a mesma linha do extrato (mesmo código) não entra duas vezes');

// layout da lista de contas no celular e no desktop (conta aberta, nomes longos)
await api('PUT', 'extratos/ter_NOME-MUITO-LONGO', { tipo: 'terceiro', pessoa: 'Maria das Graças Albuquerque de Vasconcelos Prado Filho', apelidos: [], movs: [{ id: 'm1', tipo: 'saida', via: 'cartao', valor: 1234.56, data: dia(-2), desc: 'Eletrodoméstico parcelado em várias vezes no cartão de crédito da loja' }], atualizadoEm: agora });
await p.reload(); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000); await abrirExtratos();
await p.locator('#extTerc [data-ter="abrir"]').filter({ hasText: 'Albuquerque' }).click(); await p.waitForTimeout(300);
for (const [nome, vp] of [['desktop', { width: 1280, height: 1000 }], ['celular', { width: 390, height: 844 }]]) { await p.setViewportSize(vp); await p.waitForTimeout(400); await relatar(check, 'Compras para terceiros (' + nome + ')', await auditar(p, '#extTerc', {})); }
await p.setViewportSize({ width: 1280, height: 1000 });
await api('DELETE', 'extratos/ter_NOME-MUITO-LONGO');

console.log('\n— Compra no cartão de crédito');
const csv = ['date,title,amount', `${dia(-6)},Supermercado Central,"100,00"`, `${dia(-5)},Loja Presente Ana,"150,00"`, `${dia(-4)},Farmacia Saude Total,"50,00"`].join('\n');
fs.writeFileSync('/tmp/fatura-terceiro_2099-01-01.csv', csv);
await p.evaluate(() => { document.getElementById('impArq').style.display = 'block'; });
await p.setInputFiles('#impArq', '/tmp/fatura-terceiro_2099-01-01.csv'); await p.waitForTimeout(3500);
const cartao = () => p.evaluate(() => (document.getElementById('fatCartao') || { innerText: '' }).innerText.replace(/\s+/g, ' '));
await p.evaluate(() => { const b = [...document.querySelectorAll('#fatCartao [data-fat="cats-todas"]')][0]; if (b) b.click(); }); await p.waitForTimeout(500);
const nBot = await p.locator('#fatCartao [data-fat="terc"]').count();
check(nBot >= 3, 'cada compra aberta na fatura tem o botão "É de terceiro" (' + nBot + ')');
const idx = await p.evaluate(() => { const b = [...document.querySelectorAll('#fatCartao [data-fat="terc"]')].find((x) => /Presente/.test(x.closest('.fat-lin').innerText)); return b ? b.getAttribute('data-i') : null; });
await p.locator('#fatCartao [data-fat="terc"][data-i="' + idx + '"]').click(); await p.waitForTimeout(600);
let ct = await cartao();
if (process.env.DEBUG_TT) console.log('CARTAO', ct.slice(0, 1500), '| TERC', await p.evaluate(() => JSON.stringify(window.__horusTeste.fatS && window.__horusTeste.fatS.terc)));
check(/Compras de terceiros — não contam como gasto seu \(1 · R\$ 150,00\)/i.test(ct) && /Maria Prado te deve/.test(ct), 'marcada: aparece em "Compras de terceiros — não contam como gasto seu (1 · R$ 150,00)" com a Maria Prado');
check(/Supermercado 1 lançamento/.test(ct) && /Farmácia e medicamentos 1 lançamento/.test(ct) && !/Outros \d+ lançamento/i.test(ct.split(/Compras de terceiros/i)[0]), 'a compra sai das categorias (ficam só Supermercado e Farmácia)');
await p.fill('#fatCartao input[type=date]', dia(20)); await p.dispatchEvent('#fatCartao input[type=date]', 'change'); await p.waitForTimeout(400);
await p.evaluate(() => { [...document.querySelectorAll('#fatCartao select[data-fat-k]')].forEach((e) => { if (![...e.options].some((o) => o.value === 'Outros')) e.add(new Option('Outros', 'Outros')); e.value = 'Outros'; e.dispatchEvent(new Event('change', { bubbles: true })); }); }); await p.waitForTimeout(500);
await p.click('#fatCartao  [data-fat="paga"][data-v="nao"]'); await p.waitForTimeout(300); await p.click('#fatCartao  [data-fat="confirmar"]'); await p.waitForTimeout(2500);
const dd = (await lista('extratos')).filter((d) => d.tipo === 'diaadia' && d.origem === 'cartao');
const soma = dd.reduce((t, d) => t + Object.values(d.cats).reduce((a, c) => a + c.v, 0), 0);
check(dd.length >= 1 && Math.abs(soma - 150) < 0.005 && dd.every((d) => !d.linhas.some((l) => /Presente/.test(l.t))), 'o dia a dia do cartão tem só as compras suas (R$ 150,00 = 100 + 50), sem a compra de terceiro');
ter = (await lista('extratos')).filter((d) => d.tipo === 'terceiro');
const maria = ter.find((d) => d.pessoa === 'Maria Prado');
check(!!maria && maria.movs.length === 1 && maria.movs[0].via === 'cartao' && maria.movs[0].tipo === 'saida' && maria.movs[0].valor === 150 && !!maria.movs[0].fatura, 'a compra foi para a conta de Maria Prado, como saída por cartão de R$ 150,00, ligada à fatura');
await abrirExtratos();
check(/Maria Prado[\s\S]*te deve R\$\s?150,00/.test(await p.locator('#extTerc').innerText()), 'Maria Prado te deve R$ 150,00');
// desfazer a fatura tira a compra da conta
await p.evaluate(() => { const b = document.querySelector('#fatCartao [data-fat="desfazer"]'); if (b) b.click(); }); await p.waitForTimeout(2500);
ter = (await lista('extratos')).filter((d) => d.tipo === 'terceiro');
check(!(ter.find((d) => d.pessoa === 'Maria Prado') || { movs: [] }).movs.some((m) => m.fatura), 'desfazer a fatura tira a compra da conta da Maria');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
for (const c of ['extratos', 'despesas', 'receitasManuais']) for (const d of await lista(c)) await api('DELETE', c + '/' + d.id);
await api('DELETE', 'config/extratos');
await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
