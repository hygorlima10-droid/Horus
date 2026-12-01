// Auditoria de LAYOUT da aba Atualização (lista vazia, novo cálculo, cada cenário, resultado, evolução, lista com cálculos, busca, filtros, "Por cliente", menu "…", seção nos perfis),
// no celular (390 px), no tablet (768 px) e no desktop (1280 px): sem rolagem lateral, nada fora da tela, nada cortado, alvos de toque do tamanho certo, botões sem sobreposição.
// Com FOTOS=<pasta> grava uma foto de cada estado.   Use: node test/rodar.mjs layout-atualizacao   (grupo 'atualizacao', Banco Central simulado pelo próprio teste)
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8824';
const TOK = { dono: 'tok-dono-0000000000000000000000000001' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (m, p, b) => fetch(B + '/api/' + p, { method: m, headers: { cookie: 'sessao=' + TOK.dono, ...(b ? { 'content-type': 'application/json' } : {}) }, body: b === undefined ? undefined : JSON.stringify(b) }).then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const F = JSON.parse(readFileSync(new URL('./fixtura-atualizacao.json', import.meta.url), 'utf8'));
const SER = { 433: F.ipca, 188: F.inpc, 4390: F.selic, 29543: F.taxalegal, 1619: F.salminimo };
const bcb = http.createServer((q, r) => {
  const cod = Number((/sgs\.(\d+)/.exec(q.url) || [])[1]), ini = /dataInicial=(\d\d)\/(\d\d)\/(\d{4})/.exec(q.url), s = SER[cod] || F.ipca, de = ini ? ini[3] + '-' + ini[2] : '0000-00';
  r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(Object.keys(s).filter((k) => k >= de).sort().map((k) => ({ data: '01/' + k.slice(5) + '/' + k.slice(0, 4), valor: String(s[k]) }))));
});
await new Promise((ok) => bcb.listen(8897, '127.0.0.1', ok));
await api('GET', 'indices-atualizacao?atualizar=1');
const agora = new Date().toISOString();
const cli = (id, nome) => api('PUT', 'db/clientes/' + id, { nome, pagador: 'cliente', criadoEm: agora, atualizadoEm: agora, notas: [], cobrancas: [], promessas: [], telefone: '(64) 99999-0000' });
await cli('lay-c1', 'MARIA APARECIDA DOS SANTOS OLIVEIRA DA SILVA'); await cli('lay-c2', 'JOÃO PEREIRA');
const NUM = '0007777-88.2026.8.09.0002';
await api('POST', 'db/processos', { numero: NUM, partes: 'Maria Aparecida x Banco Y S.A.', orgao: 'TJGO · 2ª Vara Cível', clienteIds: ['lay-c1'], honorarios: 'sem', arquivado: false, origem: 'manual' });

const br = await chromium.launch(); const erros = [];
const VIEWS = [['celular', 390, 844, true], ['tablet', 768, 1024, false], ['desktop', 1280, 900, false]];
for (const [vn, w, h, cel] of VIEWS) {
  console.log('\n══ ' + vn + ' (' + w + ' px) ══');
  // cada tamanho começa sem cálculos: a lista vazia é um dos estados auditados
  for (const d of (await api('GET', 'db/calculos')).j.docs || []) await api('DELETE', 'db/calculos/' + d.id);
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel }); await ctx.addCookies([{ name: 'sessao', value: TOK.dono, url: B }]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(vn + ': ' + e.message)); await p.route(/fonts\./, (r) => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000);
  const foto = async (nome) => { if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/la-' + vn + '-' + nome + '.png', fullPage: false }); };
  const aud = async (rotulo, regiao, nome, extra) => { await p.waitForTimeout(300); await foto(nome); relatar(check, vn + ': ' + rotulo, await auditar(p, regiao, { celular: cel, ...(extra || {}) })); };
  const fecharTudo = () => p.evaluate(() => document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')));
  const irAba = async (t) => { await fecharTudo(); await p.evaluate((t) => document.querySelector('#drawer [data-tab="' + t + '"]').click(), t); await p.waitForTimeout(1200); };
  const R = '#auWrap';

  await irAba('atualizacao'); await aud('lista vazia (explicação e botão Novo cálculo)', R, 'vazia');
  await p.click('[data-au-a="novo"]'); await p.waitForTimeout(500); await aud('novo cálculo: escolha do cenário', R, 'cenarios');

  // ---- cumprimento de sentença, com parcelas avulsas, custas, abatimento e acessórios
  await p.click('[data-au-a="cenario"][data-v="cumprimento"]'); await p.waitForTimeout(800); await aud('cumprimento de sentença: formulário em branco', R, 'cump-branco');
  await p.fill('[data-au="dataFinal"]', '2026-11-26');
  await p.click('[data-au-a="set"][data-p="modoParcelas"][data-v="avulsas"]');
  await p.click('[data-au-a="add"][data-l="principais"]'); await p.fill('[data-au-l="principais"][data-i="0"][data-c="data"]', '2026-01-05'); await p.fill('[data-au-l="principais"][data-i="0"][data-c="valor"]', '405.985,90');
  await p.click('[data-au-a="add"][data-l="principais"]'); await p.fill('[data-au-l="principais"][data-i="1"][data-c="data"]', '2026-03-05'); await p.fill('[data-au-l="principais"][data-i="1"][data-c="valor"]', '1.250,00');
  await p.click('[data-au-a="add"][data-l="custas"]'); await p.fill('[data-au-l="custas"][data-i="0"][data-c="data"]', '2025-10-09'); await p.fill('[data-au-l="custas"][data-i="0"][data-c="valor"]', '621,77');
  await p.click('[data-au-a="add"][data-l="abatimentos"]'); await p.fill('[data-au-l="abatimentos"][data-i="0"][data-c="data"]', '2026-05-10'); await p.fill('[data-au-l="abatimentos"][data-i="0"][data-c="valor"]', '1000');
  await p.waitForTimeout(500); await aud('cumprimento de sentença: parcelas, custas e abatimento + resultado', R, 'cump-parcelas');
  await p.check('[data-au="acessorios.honSuc.ativo"]'); await p.fill('[data-au="acessorios.honSuc.valorBase"]', '30000'); await p.fill('[data-au="acessorios.honSuc.dataBase"]', '2025-03-20'); await p.fill('[data-au="acessorios.honSuc.transito"]', '2025-10-20');
  await p.check('[data-au="acessorios.multaContratual.ativo"]'); await p.waitForTimeout(400); await aud('cumprimento de sentença: honorários sucumbenciais e multa contratual ligados', R, 'cump-acessorios');
  await p.click('[data-au-a="set"][data-p="modoParcelas"][data-v="sucessivas"]'); await p.waitForTimeout(300); await aud('cumprimento de sentença: parcelas sucessivas (gerador)', R, 'cump-sucessivas');
  await p.fill('[data-au="gerador.data"]', '2026-01-31'); await p.fill('[data-au="gerador.valor"]', '1000'); await p.fill('[data-au="gerador.qtd"]', '4'); await p.click('[data-au-a="gerar"]'); await p.waitForTimeout(500); await aud('cumprimento de sentença: parcelas geradas', R, 'cump-geradas');
  await p.click('[data-au-a="set"][data-p="modoParcelas"][data-v="pensao"]'); await p.waitForTimeout(300);
  await p.fill('[data-au="pensao.pct"]', '30'); await p.fill('[data-au="pensao.data"]', '2023-12-10'); await p.click('[data-au-a="gerar-pensao"]'); await p.waitForTimeout(800); await aud('cumprimento de sentença: pensão alimentícia (13º, salário mínimo por data)', R, 'cump-pensao');
  await p.click('[data-au-a="evol"]').catch(() => { }); await p.waitForTimeout(500); await aud('evolução do débito mês a mês', R, 'evolucao');
  await p.click('[data-au-a="evol"]').catch(() => { });
  await p.fill('[data-au="processo"]', NUM); await p.waitForTimeout(500); await p.selectOption('[data-au="clienteId"]', 'lay-c1').catch(() => { });
  await p.check('[data-au="perfilPers"]').catch(() => { }); await p.waitForTimeout(300); await aud('juros de contrato (opção à parte) e ligação ao processo', R, 'cump-juros-contrato');
  await p.uncheck('[data-au="perfilPers"]').catch(() => { });
  await p.click('[data-au-a="salvar"]'); await p.waitForTimeout(1200); await aud('cálculo salvo (mensagem, PDF, refazer até hoje)', R, 'salvo');

  // ---- juros sobre valor
  await p.click('[data-au-a="lista"]'); await p.click('[data-au-a="novo"]'); await p.click('[data-au-a="cenario"][data-v="juros"]'); await p.waitForTimeout(600);
  await p.fill('[data-au="juros.presente"]', '50.000,00'); await p.fill('[data-au="juros.taxa"]', '1'); await p.fill('[data-au="juros.prazo"]', '60'); await p.waitForTimeout(400); await aud('juros futuros: formulário e resultado', R, 'juros');
  await p.selectOption('[data-au="juros.tipo"]', 'composto'); await p.check('[data-au="juros.cronograma"]'); await p.waitForTimeout(500); await aud('juros futuros: cronograma mês a mês (tabela de 60 linhas)', R, 'juros-cronograma');
  await p.click('[data-au-a="set"][data-p="juros.calc"][data-v="prazo"]'); await p.waitForTimeout(400); await aud('juros futuros: calculando o prazo', R, 'juros-prazo');
  await p.click('[data-au-a="salvar"]'); await p.waitForTimeout(1000);

  // ---- os demais cenários do novo cálculo
  await p.click('[data-au-a="lista"]'); await p.click('[data-au-a="novo"]');
  const outros = await p.locator('[data-au-a="cenario"]').evaluateAll((l) => l.map((x) => x.getAttribute('data-v')));
  for (const v of outros.filter((x) => x !== 'cumprimento' && x !== 'juros')) {
    await p.click('[data-au-a="cenario"][data-v="' + v + '"]'); await p.waitForTimeout(700); await aud('cenário "' + v + '": formulário', R, 'cen-' + v);
    await p.click('[data-au-a="lista"]'); await p.click('[data-au-a="novo"]');
  }
  await p.click('[data-au-a="lista"]'); await p.waitForTimeout(500);

  // ---- lista com cálculos
  await aud('lista com cálculos salvos (cartões, filtros, busca)', R, 'lista');
  await p.fill('#auBusca', 'zzzz'); await p.waitForTimeout(400); await aud('lista: busca sem resultado', R, 'lista-busca-vazia'); await p.fill('#auBusca', 'maria'); await p.waitForTimeout(400); await aud('lista: busca com resultado', R, 'lista-busca'); await p.fill('#auBusca', '');
  await p.click('[data-au-a="filtro"][data-v="defasados"]').catch(() => { }); await p.waitForTimeout(400); await aud('lista: filtro Desatualizados', R, 'lista-defasados'); await p.click('[data-au-a="filtro"][data-v="todos"]').catch(() => { });
  await p.click('[data-au-a="visao"][data-v="cliente"]'); await p.waitForTimeout(400); await aud('lista: visão Por cliente', R, 'lista-cliente');
  await p.click('[data-au-a="grupo"] >> nth=0').catch(() => { }); await p.waitForTimeout(400); await aud('lista: grupo de cliente aberto', R, 'lista-grupo');
  await p.click('[data-au-a="visao"][data-v="recentes"]'); await p.waitForTimeout(300);
  await p.click('[data-au-a="menu"] >> nth=0').catch(() => { }); await p.waitForTimeout(400); await aud('lista: menu "…" do cartão aberto (arquivar, apagar)', R, 'lista-menu');
  await p.click('[data-au-a="menu"] >> nth=0').catch(() => { });
  await p.click('[data-au-a="abrir"] >> nth=0').catch(() => { }); await p.waitForTimeout(700); await aud('cálculo salvo reaberto', R, 'reaberto');

  // ---- a seção "Cálculos de atualização" nos perfis
  await fecharTudo(); await p.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), 'lay-c1'); await p.waitForTimeout(800);
  await p.click('#perfilBody details[data-sec^="calculos-"] summary').catch(() => { }); await aud('perfil do cliente com a seção Cálculos de atualização aberta', '#overlayClientePerfil .modal', 'perfil');
  await fecharTudo();
  await ctx.close();
}
check(erros.length === 0, 'sem erros de script na página' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await br.close(); bcb.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
