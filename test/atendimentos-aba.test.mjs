// Aba "Atendimentos" e as pontes com Clientes e Iniciais: menu e número, lista com filtros e busca no texto, cartões com cliente e Inicial, "Vincular", "Criar Inicial a partir do atendimento"
// (liga os dois ao salvar), selos nos cartões de Clientes e Iniciais, "Ver todos/Ver na aba", Central de atenção, Saúde dos dados e quem não vê a aba.  Grupo 'atendimentos':  node test/rodar.mjs atendimentos-aba
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8823';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (q, m, p, b, cab = {}) => fetch(B + '/api/' + p, { method: m, headers: { cookie: 'sessao=' + TOK[q], ...(b && !(b instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}), ...cab }, body: b === undefined ? undefined : (b instanceof Uint8Array ? b : JSON.stringify(b)) });
const J = async (r) => r.json().catch(() => ({}));
const agora = new Date().toISOString();
const novoAt = async (titulo, cliente, caso, texto) => {
  const a = await J(await api('dono', 'POST', 'atendimentos', { titulo, clienteId: cliente, casoId: caso }));
  if (texto){ await api('dono', 'PUT', `atendimentos/${a.id}/trecho/0?dur=120`, new TextEncoder().encode(texto), { 'content-type': 'audio/mp4' }); await api('dono', 'POST', `atendimentos/${a.id}/transcrever`, {}); await api('dono', 'POST', `atendimentos/${a.id}/resumir`, {}); }
  return a.id;
};
await api('dono', 'PUT', 'db/clientes/ab-c1', { nome: 'MARIA DA SILVA', pagador: 'cliente', criadoEm: agora, atualizadoEm: agora, notas: [], cobrancas: [], promessas: [] });
await api('dono', 'PUT', 'db/clientes/ab-c2', { nome: 'JOAO PEREIRA', pagador: 'cliente', criadoEm: agora, atualizadoEm: agora, notas: [], cobrancas: [], promessas: [] });
const caso = (id, cli, nome, cid) => api('dono', 'PUT', 'db/casos/' + id, { tipo: 'inicial', cliente: cli, nomeAcao: nome, origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', formaPagamento: 'avista', valorHonorarios: 1000, avista: { data: agora.slice(0, 10), pago: false }, clienteIds: [cid], criadoEm: agora, atualizadoEm: agora });
await caso('ab-k1', 'Maria da Silva', 'Reclamação trabalhista', 'ab-c1');
const A1 = await novoAt('Demissão sem justa causa', 'ab-c1', 'ab-k1', '0: Fui demitido em março de 2024, sem justa causa.\n0: Recebi só metade das verbas.');
await api('dono', 'PUT', 'atendimentos/' + A1, { notas: 'POSSÍVEIS TESES:\n- Verbas rescisórias\n\nDOCUMENTOS A PEDIR AO CLIENTE:\n- Carteira de trabalho' });
const A2 = await novoAt('Primeira conversa', '', '', '0: Quero saber sobre pensão.\n0: Meu filho tem 8 anos.');
const A3 = await novoAt('Pensão alimentícia', 'ab-c2', '', '');
await api('dono', 'PUT', `atendimentos/${A3}/trecho/0?dur=90`, new TextEncoder().encode('0: Pagamento atrasado.\n0: Valor combinado de 800 reais.'), { 'content-type': 'audio/mp4' });   // enviado, ainda sem transcrição
const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 390, height: 900 } }); await ctx.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]);
const p = await ctx.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\./, (r) => r.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); localStorage.setItem('horus.subaba.v1', JSON.stringify({ sub: { peticoes: 'lista', clientes: 'lista' }, per: 6 })); } catch (e) {} });
await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3500);
const txt = async (sel) => (await p.locator(sel).innerText()).replace(/\s+/g, ' ');
const foto = async (nome) => { if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/aba-' + nome + '.png' }); };
const geometria = async (rot) => {
  const g = await p.evaluate(() => {
    const vw = innerWidth, bt = [...document.querySelectorAll('#atWrap button, #atWrap input, #atWrap select')].filter((b) => b.getClientRects().length), r = bt.map((b) => ({ r: b.getBoundingClientRect(), t: (b.innerText || b.id || '').slice(0, 24), b: b.tagName === 'BUTTON' }));
    const fora = r.filter((x) => x.r.right > vw + 1 || x.r.left < -1).map((x) => x.t), sob = [], bs = r.filter((x) => x.b);
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i].r, b = bs[j].r, w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 2 && h > 2) sob.push(bs[i].t + ' × ' + bs[j].t); }
    return { fora, sob, lado: document.scrollingElement.scrollWidth > document.scrollingElement.clientWidth + 1 };
  });
  check(g.fora.length === 0 && g.sob.length === 0 && !g.lado, rot + ': botões dentro da tela, sem sobreposição e sem rolagem lateral' + (g.fora.length || g.sob.length ? ' → ' + JSON.stringify(g) : ''));
  if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/aba-' + rot.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.png' });
};
// 1) menu e número
check(await p.locator('#drawer [data-tab="atendimentos"]').count() === 1 && /Atendimentos/.test(await txt('#drawer [data-tab="atendimentos"]')), 'o menu tem "Atendimentos" (grupo Ferramentas)');
const ordem = await p.evaluate(() => [...document.querySelectorAll('#drawer .dr-it[data-tab]')].map((b) => b.getAttribute('data-tab')));
check(ordem.indexOf('atendimentos') > ordem.indexOf('revisoes') && ordem.indexOf('atendimentos') > ordem.indexOf('clientes'), 'a aba fica no grupo Ferramentas, depois de Clientes e Revisões');
check((await txt('#menuNAtend')) === '1', 'o número no menu conta o atendimento sem cliente (1)');
// 2) a lista
await p.evaluate(() => document.querySelector('#drawer [data-tab="atendimentos"]').click()); await p.waitForTimeout(1500);
let t = await txt('#atWrap');
check(/Todos 3/.test(t) && /Sem cliente 1/.test(t) && /A transcrever 1/.test(t) && /Com Inicial 1/.test(t), 'filtros com a contagem: Todos 3 · Sem cliente 1 · A transcrever 1 · Com Inicial 1');
check(await p.locator('#atWrap .at-card').count() === 3 && /Demissão sem justa causa/.test(t) && /Primeira conversa/.test(t) && /Pensão alimentícia/.test(t) && await p.locator('#atWrap .lc-mes').count() >= 1, 'três cartões, agrupados por mês');
check(await p.locator('#atWrap .at-card:has-text("Demissão") [data-att="cli"]').count() === 1 && await p.locator('#atWrap .at-card:has-text("Demissão") [data-att="ini"]').count() === 1, 'o cartão traz o cliente e a Inicial como botões');
check(await p.locator('#atWrap .at-card:has-text("Primeira conversa") [data-att="vincular"]').count() === 1, 'o atendimento sem cliente traz "Vincular a um cliente"');
await geometria('Lista de atendimentos');
await p.click('#atWrap [data-att="filtro"][data-v="semcli"]'); await p.waitForTimeout(300);
check(await p.locator('#atWrap .at-card').count() === 1 && /Primeira conversa/.test(await txt('#atWrap')), 'filtro Sem cliente: só o solto');
await p.click('#atWrap [data-att="filtro"][data-v="pend"]'); await p.waitForTimeout(300);
check(await p.locator('#atWrap .at-card').count() === 1 && /Pensão alimentícia/.test(await txt('#atWrap')), 'filtro A transcrever: só o que não foi transcrito');
await p.click('#atWrap [data-att="filtro"][data-v="ini"]'); await p.waitForTimeout(300);
check(await p.locator('#atWrap .at-card').count() === 1 && /Demissão/.test(await txt('#atWrap')), 'filtro Com Inicial: só o que tem Inicial');
await p.click('#atWrap [data-att="filtro"][data-v="todos"]');
// 3) busca no texto da conversa
await p.fill('#atTBusca', 'demitido'); await p.waitForTimeout(1200);
t = await txt('#atWrap');
check(await p.locator('#atWrap .at-card').count() === 1 && /Demissão/.test(t) && await p.locator('#atWrap .at-trecho mark.at-busca').count() >= 1, 'a busca acha o que foi dito ("demitido") e mostra o trecho com o termo marcado');
await p.fill('#atTBusca', 'pensao'); await p.waitForTimeout(1200);
check(await p.locator('#atWrap .at-card').count() >= 2, 'a busca ignora acento ("pensao" acha "Pensão" e a ficha)');
await p.fill('#atTBusca', 'zzzzzz'); await p.waitForTimeout(1200);
check(await p.locator('#atWrap .at-card').count() === 0 && /Nenhum atendimento com esses filtros/.test(await txt('#atWrap')), 'busca sem resultado diz que não há');
await p.fill('#atTBusca', ''); await p.waitForTimeout(500);
// 3b) anotações: prévia no cartão, botão e busca
check(/Anotações: POSSÍVEIS TESES/.test(await txt('#atWrap .at-card:has-text("Demissão")')) && await p.locator('#atWrap .at-card:has-text("Demissão") [data-aba="notas"]').count() === 1, 'o cartão com anotações mostra a prévia delas e o botão "Anotações"');
await p.fill('#atTBusca', 'carteira'); await p.waitForTimeout(1200);
check(await p.locator('#atWrap .at-card').count() === 1 && /nas anotações/.test(await txt('#atWrap')), 'a busca acha o que foi anotado e diz que veio das anotações');
await p.fill('#atTBusca', ''); await p.waitForTimeout(500);
await p.click('#atWrap .at-card:has-text("Demissão") [data-aba="notas"]'); await p.waitForTimeout(1000);
check(await p.locator('#overlayAt.show').count() === 1 && /Carteira de trabalho/.test(await p.inputValue('#atNotas')), '"Anotações" abre o atendimento direto na aba de anotações');
await p.click('#atFecha'); await p.waitForTimeout(300);
// 4) ponte: atendimento → cliente
await p.click('#atWrap .at-card:has-text("Demissão") [data-att="cli"]'); await p.waitForTimeout(1500);
check(await p.locator('#overlayClientePerfil.show').count() === 1 && /MARIA DA SILVA/.test(await txt('#perfilTitulo')), 'tocar o cliente no cartão abre a ficha do cliente (na aba Clientes)');
await p.click('#perfilBody [data-pf="aba"][data-v="atend"]'); await p.waitForTimeout(300);
await p.evaluate(() => { const d = document.querySelector('#perfilBody details[data-sec="atendimentos"]'); if (d) d.open = true; }); await p.waitForTimeout(200);
check(/Anotações: POSSÍVEIS TESES/.test(await txt('#perfilBody')), 'a ficha do cliente mostra a prévia das anotações do atendimento');
check(/Atendimentos \(1\)/.test(await txt('#perfilBody')) && await p.locator('#perfilBody [data-att="ver-cli"]').count() === 1, 'a ficha do cliente tem o bloco com "Ver todos na aba"');
await p.evaluate(() => { const d = document.querySelector('#perfilBody details[data-sec="atendimentos"]'); if (d) d.open = true; });
await p.click('#perfilBody [data-att="ver-cli"]'); await p.waitForTimeout(1000);
check(/Cliente: MARIA DA SILVA/.test(await txt('#atWrap')) && await p.locator('#atWrap .at-card').count() === 1 && await p.locator('#overlayClientePerfil.show').count() === 0, '"Ver todos na aba" abre a aba já filtrada pelo cliente');
await p.click('#atWrap [data-att="limpar-cli"]'); await p.waitForTimeout(300);
check(await p.locator('#atWrap .at-card').count() === 3, '"Tirar o filtro" volta a mostrar tudo');
// 5) selo no cartão do cliente e da Inicial
await p.evaluate(() => document.querySelector('#drawer [data-tab="clientes"]').click()); await p.waitForTimeout(900);
check(/1 atendimento · último/.test(await txt('.cli-card[data-cli-abrir="ab-c1"]')), 'o cartão do cliente mostra "1 atendimento · último dd/mm"');
await foto('cliente-selo');
await p.evaluate(() => document.querySelector('#drawer [data-tab="peticoes"]').click()); await p.waitForTimeout(900);
check(/Atendimento de origem/i.test(await txt('.card[data-card="ab-k1"]')), 'o cartão da Inicial mostra "Atendimento de origem"');
await foto('inicial-selo');
// 6) ficha da Inicial: bloco e "Ver na aba"
await p.evaluate(() => { document.querySelector('.card[data-card="ab-k1"] [data-toggle]').click(); }); await p.waitForTimeout(400);
await p.evaluate(() => document.querySelector('[data-editar="ab-k1"]').click()); await p.waitForTimeout(1500);
check(/Atendimento de origem/i.test(await txt('#atInicialBox')) && await p.locator('#atInicialBox [data-att="ver-caso"]').count() === 1, 'a ficha da Inicial mostra o bloco com "Ver na aba"');
await p.click('#atInicialBox [data-att="ver-caso"]'); await p.waitForTimeout(1000);
check(/Anotações: POSSÍVEIS TESES/.test(await txt('#atInicialBox')), 'a ficha da Inicial mostra a prévia das anotações do atendimento de origem');
check(/Inicial: Reclamação trabalhista/.test(await txt('#atWrap')) && await p.locator('#atWrap .at-card').count() === 1, '"Ver na aba" abre a aba filtrada pela Inicial');
await p.click('#atWrap [data-att="limpar-caso"]'); await p.waitForTimeout(300);
// 7) vincular
await p.click('#atWrap .at-card:has-text("Primeira conversa") [data-att="vincular"]'); await p.waitForTimeout(500);
check(await p.locator('#overlayAt.show').count() === 1 && /Vincular a um cliente/.test(await txt('#atTitulo')), 'Vincular abre a janela com a lista de clientes');
await p.click('#atBody [data-at="vinc-ok"]'); await p.waitForTimeout(300);
check(/Escolha o cliente/.test(await txt('#atBody')), 'sem escolher o cliente, avisa');
await p.selectOption('#atVCli', 'ab-c2'); await p.click('#atBody [data-at="vinc-ok"]'); await p.waitForTimeout(1800);
check((await J(await api('dono', 'GET', 'atendimentos/' + A2))).clienteId === 'ab-c2' && await p.locator('#overlayAt.show').count() === 0, 'vincular grava o cliente no atendimento e fecha a janela');
await p.waitForTimeout(500);
check(await p.locator('#atWrap .at-card:has-text("Primeira conversa") [data-att="cli"]').count() === 1 && (await txt('#menuNAtend')) === '', 'o cartão passa a mostrar o cliente e o número do menu zera');
// 8) Criar Inicial a partir do atendimento
await p.click('#atWrap .at-card:has-text("Pensão alimentícia") [data-att="abrir"]'); await p.waitForTimeout(1200);
await p.click('#atBody [data-at="aba"][data-v="dados"]'); await p.waitForTimeout(300);
check(await p.locator('#atBody [data-at="ir-cli"]').count() >= 1 && await p.locator('#atBody [data-at="linha"]').count() === 1 && await p.locator('#atBody [data-at="criar-ini"]').count() === 1, 'em "Dados": abrir o cliente, linha do tempo e "Criar Inicial a partir deste atendimento"');
await foto('dados-ligacoes');
await p.click('#atBody [data-at="criar-ini"]'); await p.waitForTimeout(1500);
check(await p.locator('#overlay.show').count() === 1 && await p.inputValue('#clienteInput') === 'JOAO PEREIRA' && await p.inputValue('#nomeAcaoInput') === 'Pensão alimentícia', 'abre o cadastro da Inicial já com o cliente e o assunto');
await p.fill('#valorInput', '1500'); await p.click('#saveBtn'); await p.waitForTimeout(2500);
const casos = (await J(await api('dono', 'GET', 'db/casos'))).docs.filter((d) => d.data.nomeAcao === 'Pensão alimentícia');
const a3 = await J(await api('dono', 'GET', 'atendimentos/' + A3));
check(casos.length === 1 && (casos[0].data.clienteIds || [])[0] === 'ab-c2' && a3.casoId === casos[0].id, 'ao salvar, a Inicial nasce ligada ao cliente e o atendimento fica ligado a ela');
// 9) Central de atenção (o atendimento solto há dias)
const A4 = await novoAt('Consulta antiga', '', '', '0: Conversa sobre contrato.');
await p.evaluate(() => window.__horusTeste.atCarregarLista(true)); await p.waitForTimeout(1200);
await p.evaluate(() => { const a = window.__horusTeste.atL().itens.find((x) => x.titulo === 'Consulta antiga'); a.criadoEm = new Date(Date.now() - 12 * 864e5).toISOString(); });
const at = await p.evaluate(() => window.__horusTeste.atAtencao().map((x) => x.tipo + '|' + x.a.titulo + '|' + x.dias));
check(at.some((x) => /^semcli\|Consulta antiga\|1[12]$/.test(x)), 'a Central de atenção enxerga o atendimento sem cliente há 12 dias');
await p.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]').click()); await p.waitForTimeout(1200);
t = await txt('#atencaoLista');
check(/Atendimento sem cliente há 1[12] dias/.test(t) && /Consulta antiga/.test(t), 'o aviso aparece na Central de atenção do Início');
await foto('central');
await p.click('#atencaoLista .at-central'); await p.waitForTimeout(600);
check(await p.locator('#overlayAt.show').count() === 1 && /Vincular a um cliente/.test(await txt('#atTitulo')), 'tocar no aviso abre a janela de vincular');
await p.click('#atFecha'); await p.waitForTimeout(300);
// 10) Saúde dos dados
const sd = await p.evaluate(() => { const c = window.__horusTeste.sdChecksDoPapel().find((x) => x.id === 'jur-atend'); return c ? c.run().map((i) => i.t) : null; });
check(sd && sd.includes('Consulta antiga'), 'a Saúde dos dados tem a conferência "Atendimentos sem cliente ou sem transcrição" e ela acha o atendimento solto');
check(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
// 11) quem não vê a aba
const ctx2 = await br.newContext({ viewport: { width: 390, height: 900 } }); await ctx2.addCookies([{ name: 'sessao', value: TOK.caio, url: B }]);
const q = await ctx2.newPage(); await q.route(/fonts\./, (r) => r.abort()); await q.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) {} });
await q.goto(B + '/'); await q.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await q.waitForTimeout(3000);
const est = await q.evaluate(() => { const b = document.querySelector('#drawer [data-tab="atendimentos"]'); const vis = !!b && b.getClientRects().length > 0 && getComputedStyle(b).display !== 'none'; if (b) b.click(); return { vis }; });
await q.waitForTimeout(600);
const est2 = await q.evaluate(() => ({ corpo: getComputedStyle(document.getElementById('bodyAtendimentos')).display, titulo: document.getElementById('tituloTela').textContent }));
check(!est.vis && est2.corpo === 'none' && est2.titulo !== 'Atendimentos', 'o estagiário não vê a aba: menu escondido e, mesmo forçando, a tela não abre');
const lista = await q.evaluate(() => fetch('/api/atendimentos', { credentials: 'same-origin' }).then((r) => r.status));
check(lista === 403, 'e o servidor também recusa (403)');
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
