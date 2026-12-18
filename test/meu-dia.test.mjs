// "Meu dia" (Agenda > Meu dia + cartão-atalho no Início): além do que já existia (audiência, vence hoje, para trabalhar, atrasado, amanhã), passa a trazer as
// tarefas DELEGADAS, as CONTAS FIXAS (a partir de 2 dias antes do vencimento) e o DINHEIRO a receber (vencido ou de hoje), cada um com o botão de resolver na linha,
// respeitando o escopo Meus/Escritório e o papel (estagiário: sem dinheiro de clientes).  Grupo 'telas-isoladas':  node test/rodar.mjs meu-dia
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (q, m, p, b) => fetch(B + '/api/' + p, { method: m, headers: { cookie: 'sessao=' + TOK[q], ...(b ? { 'content-type': 'application/json' } : {}) }, body: b === undefined ? undefined : JSON.stringify(b) }).then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), agora = new Date().toISOString();
const dia = (n) => new Date(Date.parse(hoje + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const diaMes = (n) => Math.min(28, Number(dia(n).slice(8, 10)));   // evita dia 29-31 (meses curtos) nas contas mensais do teste

const br = await chromium.launch();
async function abrir(q, w, h) {
  const ctx = await br.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' }); await ctx.addCookies([{ name: 'sessao', value: TOK[q], url: B }]);
  const p = await ctx.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); await p.route(/fonts\./, (r) => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3500);
  return p;
}
const dono = await abrir('dono', 1280, 900);
const eu = await dono.evaluate(() => ({ id: window.__horusEu.id, papel: window.__horusEu.papel })), euChave = 'u:' + eu.id;
// ---- dados: audiência e prazo de hoje (já existiam), 3 delegadas minhas (atrasada, de hoje, futura), 1 de outra pessoa, 3 contas fixas, 1 parcela vencida
await api('dono', 'POST', 'db/agenda', { tipo: 'audiencia', titulo: 'Audiência de instrução', cliente: 'João Pereira', data: hoje, hora: '14:00', situacao: 'afazer', concluido: false, avisos: [0], criadoEm: agora });
await api('dono', 'POST', 'db/agenda', { tipo: 'prazo', titulo: 'Réplica', cliente: 'Pedro', data: hoje, situacao: 'afazer', concluido: false, avisos: [0], criadoEm: agora });
const dg = (o) => api('dono', 'POST', 'db/delegadas', { prioridade: 'Média', status: 'afazer', criadoEm: agora, ...o });
await dg({ titulo: 'Juntar procuração', resp: euChave, fatal: dia(-2), cliente: 'Ana Souza' });
await dg({ titulo: 'Pedir certidão', resp: euChave, fatal: hoje, cliente: 'Carlos' });
await dg({ titulo: 'Tarefa de semana que vem', resp: euChave, fatal: dia(6) });
await dg({ titulo: 'Tarefa da outra pessoa', resp: 'u:outra-pessoa', fatal: dia(-1) });
const conta = (o) => api('dono', 'POST', 'db/delegadas', { tipo: 'fixa', valor: '', repete: 'mensal', dow: 1, data: '', avisarDias: 3, resp: '', pagas: [], criadoEm: dia(-10) + 'T12:00:00Z', ...o });
await conta({ titulo: 'Aluguel (vence em 2 dias)', valor: 3200, dia: diaMes(2) });
await conta({ titulo: 'Internet (vence em 4 dias)', valor: 150, dia: diaMes(4) });
await conta({ titulo: 'Condomínio (venceu há 5 dias)', valor: 900, dia: diaMes(-5) });
await api('dono', 'PUT', 'db/clientes/md-c1', { nome: 'MARIA SOUZA', pagador: 'cliente', criadoEm: agora, atualizadoEm: agora, notas: [], cobrancas: [], promessas: [] });
await api('dono', 'PUT', 'db/casos/md-k1', { tipo: 'inicial', cliente: 'Maria Souza', nomeAcao: 'Revisão', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', formaPagamento: 'avista', valorHonorarios: 800, avista: { data: dia(-2), pago: false }, clienteIds: ['md-c1'], criadoEm: agora, atualizadoEm: agora });
await dono.reload(); await dono.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await dono.waitForTimeout(4000);

const txt = async (p, sel) => (await p.locator(sel).innerText()).replace(/\s+/g, ' ');
const abrirMeuDia = async (p) => {
  await p.evaluate(() => { const t = document.querySelector('#drawer [data-tab="agenda"]') || document.querySelector('[data-tab="agenda"]'); t.click(); }); await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.querySelector('[data-ag="vista"][data-v="meudia"]'); b && b.click(); }); await p.waitForTimeout(1500);
  return txt(p, '#agCorpo');
};
const abrirSec = async (p, s) => { await p.evaluate((x) => { const b = document.querySelector('#agCorpo [data-ag="mdsec"][data-s="' + x + '"]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); }, s); await p.waitForTimeout(500); };
let t = await abrirMeuDia(dono);
{ const ini = await dono.evaluate(() => ({ atr: document.querySelector('#agCorpo [data-ag="mdsec"][data-s="atr"]')?.getAttribute('aria-expanded'), sete: document.querySelector('#agCorpo [data-ag="mdsec"][data-s="sete"]')?.getAttribute('aria-expanded'), din: document.querySelector('#agCorpo [data-ag="mdsec"][data-s="din"]')?.getAttribute('aria-expanded'), kpis: document.querySelectorAll('#agCorpo .agm-kpis .agm-k').length })); check(ini.kpis === 3 && ini.atr === 'true' && ini.din === 'false', 'Meu dia novo: 3 números no topo, Atrasados aberto e Dinheiro e contas recolhido (' + JSON.stringify(ini) + ')'); }
await abrirSec(dono, 'din'); t = await txt(dono, '#agCorpo');
if (process.env.DEPURAR) console.log('TEXTO:', t.slice(0, 1500));
check(/Hoje/.test(t) && /Vence hoje/i.test(t) && /Audiência/i.test(t), 'o que já existia continua (audiência e vence hoje, agora na faixa Hoje)');
check(/Delegadas a mim/i.test(t) && /Juntar procuração/.test(t) && /Pedir certidão/.test(t), 'delegadas minhas (atrasada e de hoje) aparecem');
check(!/Tarefa de semana que vem/.test(t), 'delegada com data futura não aparece');
check(!/Tarefa da outra pessoa/.test(t), 'delegada de outra pessoa não aparece em "Meus"');
check(/Aluguel \(vence em 2 dias\)/.test(t) && /Condomínio \(venceu há 5 dias\)/.test(t), 'conta fixa que vence em 2 dias e a atrasada aparecem');
check(!/Internet \(vence em 4 dias\)/.test(t), 'conta fixa que vence só em 4 dias não aparece (a regra é 2 dias antes)');
check(/Dinheiro a receber/i.test(t) && /Maria Souza/i.test(t), 'parcela vencida do cliente aparece em "Dinheiro a receber"');
check(/\d+ de \d+ resolvidos hoje/.test(t), 'o placar considera os itens novos: ' + (t.match(/\d+ de \d+ resolvidos hoje/) || [''])[0]);
{ const ordem = await dono.evaluate(() => Array.from(document.querySelectorAll('#agCorpo .agb span')).map(e => e.innerText.trim())); const ix = (r) => ordem.findIndex(x => r.test(x)); check(ix(/^Hoje/) >= 0 && ix(/^Hoje/) < ix(/^Delegadas/) && ix(/^Delegadas/) < ix(/^Atrasados/) && ix(/^Atrasados/) < ix(/^Dinheiro e contas/), 'a ordem é Hoje → Delegadas → Atrasados → Dinheiro e contas: ' + ordem.join(' | ')); }

// resolver na linha: delegada concluída some e entra no placar
const antes = Number((t.match(/(\d+) de \d+ resolvidos hoje/) || [0, 0])[1]);
await dono.locator('[data-agmd="dgfeita"]').first().click(); await dono.waitForTimeout(1500);
t = await txt(dono, '#agCorpo');
const dgs = (await api('dono', 'GET', 'db/delegadas')).j.docs.map((d) => d.data);
check(dgs.filter((d) => d.status === 'concluida' && d.concluidoEm === hoje).length === 1, 'o botão da linha concluiu a tarefa delegada (concluidoEm = hoje)');
check(Number((t.match(/(\d+) de \d+ resolvidos hoje/) || [0, 0])[1]) === antes + 1, 'o placar subiu um');
// conta fixa: o botão abre a janela de pagamento
await dono.locator('[data-agmd="conta"]').first().click(); await dono.waitForTimeout(800);
check(await dono.locator('#overlayDgPg.show').count() === 1, 'o botão da conta fixa abre "Registrar pagamento"');
await dono.click('[data-dgpg="cancelar"]'); await dono.waitForTimeout(300);
// dinheiro: o botão abre o recebimento
await dono.locator('[data-agmd="receber"]').first().click(); await dono.waitForTimeout(900);
check(/Recebi/.test(await dono.evaluate(() => document.body.innerText)) && (await dono.locator('.overlay.show, [class*=overlay].show').count()) >= 1, 'o botão do dinheiro abre a janela de recebimento');
await dono.keyboard.press('Escape'); await dono.evaluate(() => document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')));

// escopo Escritório: aparece a delegada da outra pessoa
await dono.selectOption('#esSel', 'escritorio'); await dono.waitForTimeout(1200);
t = await txt(dono, '#agCorpo');
check(/Tarefa da outra pessoa/.test(t) && /Delegadas (atrasadas|\(escritório\))/i.test(t), 'no modo Escritório o proprietário vê a delegada da outra pessoa');
await dono.selectOption('#esSel', 'minha'); await dono.waitForTimeout(800);

// cartão-atalho no Início
await dono.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]').click()); await dono.waitForTimeout(1500);
const card = await txt(dono, '#inicioMeuDia');
check(/Meu dia/.test(card) && /Abrir o Meu dia/.test(card) && /resolvidos hoje/.test(card), 'cartão "Meu dia" no Início com contagem e placar: ' + card.slice(0, 160));
const pos = await dono.evaluate(() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; return { md: r('#inicioMeuDia'), hero: r('.ini-hero'), at: r('.ini-atencao') }; });
check(pos.md && pos.hero && pos.md.bottom <= pos.hero.top + 1, 'no computador o cartão fica acima dos números, na coluna da esquerda');
check(pos.md && pos.at && pos.md.right <= pos.at.left + 1, 'e não invade a coluna da Central de atenção');
await dono.locator('[data-ag-meudia]').click(); await dono.waitForTimeout(1500);
check(await dono.evaluate(() => (window.activeTab || '') === 'agenda' || !!document.querySelector('#agCorpo .agm-h')), 'tocar em "Abrir o Meu dia" leva à Agenda › Meu dia');
check(/Hoje/.test(await txt(dono, '#agCorpo')) && !!(await dono.$('#agCorpo .agb.hoje')), 'e abre direto na sub-aba Meu dia');
if (process.env.FOTOS) { await dono.screenshot({ path: process.env.FOTOS + '/meudia-agenda.png' }); }

// celular: sem rolagem lateral e o cartão vem antes dos números
const cel = await abrir('dono', 390, 900);
const geo = await cel.evaluate(() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, md: r('#inicioMeuDia'), hero: r('.ini-hero'), card: r('#inicioMeuDia .ini-card') }; });
check(geo.sw <= geo.cw + 1, 'celular: sem rolagem horizontal (' + geo.sw + ' x ' + geo.cw + ')');
check(geo.md && geo.hero && geo.md.bottom <= geo.hero.top + 1, 'celular: o cartão fica acima dos números');
check(geo.card && geo.card.right <= geo.cw && geo.card.left >= 0, 'celular: o cartão cabe na largura da tela');
if (process.env.FOTOS) { await cel.screenshot({ path: process.env.FOTOS + '/meudia-inicio-cel.png' }); }
await abrirMeuDia(cel); await abrirSec(cel, 'din'); await abrirSec(cel, 'sete');
const geo2 = await cel.evaluate(() => { const l = [...document.querySelectorAll('#agCorpo .agc')].map((e) => e.getBoundingClientRect()); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, fora: l.filter((r) => r.right > document.documentElement.clientWidth + 1 || r.left < -1).length, n: l.length }; });
check(geo2.sw <= geo2.cw + 1 && geo2.fora === 0 && geo2.n >= 7, 'celular: as linhas do Meu dia (inclusive as novas) cabem na tela (' + geo2.n + ' cartões)');
if (process.env.FOTOS) { await cel.setViewportSize({ width: 390, height: 2300 }); await cel.waitForTimeout(500); await cel.screenshot({ path: process.env.FOTOS + '/meudia-agenda-cel.png' }); }

// estagiário: vê as contas fixas e as delegadas dele, nunca o dinheiro dos clientes
const est = await abrir('caio', 1280, 900);
const eEst = await est.evaluate(() => window.__horusEu.id);
await api('dono', 'POST', 'db/delegadas', { titulo: 'Tarefa do Caio', resp: 'u:' + eEst, prioridade: 'Média', status: 'afazer', fatal: hoje, criadoEm: agora });
await est.reload(); await est.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await est.waitForTimeout(4000);
t = await abrirMeuDia(est); await abrirSec(est, 'din'); t = await txt(est, '#agCorpo');
check(/Tarefa do Caio/.test(t) && /Delegadas a mim/i.test(t), 'estagiário vê a tarefa delegada a ele');
check(/Aluguel \(vence em 2 dias\)/.test(t), 'estagiário vê as contas fixas do escritório');
check(!/Dinheiro a receber/i.test(t) && !/MARIA SOUZA|Maria Souza/i.test(t), 'estagiário NÃO vê o dinheiro dos clientes');
check(!/Tarefa da outra pessoa|Juntar procuração/.test(t), 'estagiário não vê as tarefas dos outros');
for (const p of [dono, cel, est]) check(!p.erros.length, 'sem erros de script na tela' + (p.erros.length ? ': ' + p.erros.join(' | ') : ''));
await br.close(); process.exit(falhas ? 1 : 0);
