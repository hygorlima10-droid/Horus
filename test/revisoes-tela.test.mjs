// Aba Revisões (etapa 1: só Iniciais) + menu em grupos + ícones novos. Servidor com banco novo (grupo 'peticoes'):  node test/rodar.mjs revisoes-tela
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8818', TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = async (n, m, p, b, bruto) => { const h = { cookie: 'sessao=' + TOK[n] }; if (!bruto) h['content-type'] = 'application/json'; const x = await fetch(B + p, { method: m, headers: h, body: bruto || (b !== undefined ? JSON.stringify(b) : undefined) }); let j = null; try { j = await x.json(); } catch (e) { /* sem corpo */ } return { s: x.status, j }; };
const docx = (t) => Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.from(t)]);
const br = await chromium.launch();
async function abrir(quem, larg = 1280) { const ctx = await br.newContext({ viewport: { width: larg, height: 900 } }); await ctx.addCookies([{ name: 'sessao', value: TOK[quem], url: B }]); const page = await ctx.newPage(); page.erros = []; page.on('pageerror', (e) => page.erros.push(e.message)); await page.route(/fonts\./, (r) => r.abort()); await page.goto(B + '/'); await page.waitForTimeout(2500); return page; }
const bId = (await api('dono', 'GET', '/api/peticoes/revisores')).j.revisores.find((r) => r.nome.startsWith('Bruno')).id;
const caso = async (cli) => (await api('dono', 'POST', '/api/db/casos', { tipo: 'inicial', cliente: cli, nomeAcao: 'Ação de Cobrança', status: 'pendente', prioridade: 'normal', origem: 'proprio', advogados: [{ oab: '11111/GO', nome: 'Ana' }] })).j.id;
const cA = await caso('Cliente Alfa Revisão'), cB = await caso('Cliente Beta Revisão'), cC = await caso('Cliente Gama Sem Petição');
const pA = (await api('caio', 'POST', '/api/peticoes/enviar/' + cA + '?nome=alfa.docx&revisor=' + bId, undefined, docx('v1'))).j.peticao.id;
const pB = (await api('ana', 'POST', '/api/peticoes/enviar/' + cB + '?nome=beta.docx&revisor=' + bId, undefined, docx('v1'))).j.peticao.id;
await api('bruno', 'POST', '/api/peticoes/' + pB + '/comentar', { texto: 'Ajustar o pedido.' }); await api('bruno', 'POST', '/api/peticoes/' + pB + '/devolver', {});
const irRev = async (p) => { await p.evaluate(() => document.querySelector('#drawer [data-tab="revisoes"]').click()); await p.waitForSelector('#rwWrap .rw-wrap', { timeout: 8000 }); await p.waitForTimeout(1200); };
const texto = (p, sel) => p.evaluate((s) => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\s+/g, ' '), sel);

// ---- menu em grupos e ícones sem repetição ----
const bruno = await abrir('bruno');
const M = await bruno.evaluate(() => {
  const nav = document.getElementById('mainTabs'), ord = [...nav.children].map((e) => e.classList.contains('dr-grp') ? '#' + e.textContent.trim() : (e.getAttribute('data-tab') || e.id || '?'));
  const usos = [...document.querySelectorAll('#drawer .dr-it use')].filter((u) => u.closest('.dr-it').getClientRects().length > 0).map((u) => u.getAttribute('href'));
  return { ord, usos, rev: !!document.querySelector('#drawer [data-tab="revisoes"] use[href="#ic-revisoes"]') };
});
const i = (k) => M.ord.indexOf(k);
check(i('#Dia a dia') > i('inicio') && i('#Peças e conferência') > i('#Dia a dia') && i('#Ferramentas') > i('#Peças e conferência'), 'o menu tem os 3 grupos na ordem: Dia a dia, Peças e conferência, Ferramentas');
check(i('peticoes') > i('#Peças e conferência') && i('revisoes') === i('peticoes') + 1 && i('revisoes') < i('#Ferramentas'), 'Iniciais e Revisões ficam juntas no grupo "Peças e conferência"');
check(['agenda', 'processos', 'delegadas', 'publicacoes', 'clientes'].every((k) => i(k) > i('#Dia a dia') && i(k) < i('#Peças e conferência')) && ['acordos', 'alvaras', 'minutas', 'atualizacao', 'atendimentos', 'arquivados'].every((k) => i(k) > i('#Ferramentas')), 'cada item continua no seu grupo (nada sumiu)');
check(i('passos') === i('revisoes') + 1 && i('passos') < i('#Ferramentas'), 'Próximos passos fica logo depois de Revisões, no mesmo grupo');
check(M.rev && M.usos.filter((u) => u === '#ic-revisoes').length === 1 && new Set(M.usos).size === M.usos.length, 'o ícone de Revisões é próprio: nenhum ícone se repete no menu');
const sprite = await bruno.evaluate(() => !!document.getElementById('ic-revisoes') && !!document.getElementById('ic-passos'));
check(sprite, 'os dois ícones novos (Revisões e Próximos passos) existem no conjunto de ícones');

// ---- Bruno é revisor de Alfa (Comigo) e devolveu Beta (Em andamento) ----
const badge = await texto(bruno, '#menuNRevisoes');
check(badge === '1', 'o menu mostra "1" em Revisões (o que está com ele): "' + badge + '"');
await irRev(bruno);
check(/^Revisões/.test(await texto(bruno, '#tituloTela')), 'a aba abre com o título Revisões');
const chips = await texto(bruno, '.rw-chips');
check(/Comigo \(1\)/.test(chips) && /Em andamento \(1\)/.test(chips) && /Concluídas \(0\)/.test(chips), 'as 3 listas têm a contagem certa: ' + chips);
const cardA = await texto(bruno, '.rw-lista');
check(/Cliente Alfa Revisão/.test(cardA) && /Inicial/.test(cardA) && /Revisar/.test(cardA) && !/Cliente Beta/.test(cardA), 'em "Comigo": a Inicial do Alfa, com a etiqueta Inicial e o botão Revisar');
await bruno.click('[data-rw="filtro"][data-v="andamento"]'); await bruno.waitForTimeout(300);
const cardB = await texto(bruno, '.rw-lista');
check(/Cliente Beta Revisão/.test(cardB) && /Devolvida para ajustes/.test(cardB) && /Ana/.test(cardB), 'em "Em andamento": a Beta devolvida, com o nome de quem ajusta');
await bruno.click('[data-rw="filtro"][data-v="comigo"]'); await bruno.waitForTimeout(300);
await bruno.click('.rw-card [data-rw="abrir"]'); await bruno.waitForSelector('#overlayPet.show', { timeout: 6000 }); await bruno.waitForTimeout(1200);
check(/Cliente Alfa Revisão/.test(await texto(bruno, '#overlayPetC')), 'o botão Revisar abre a mesma ficha de revisão da Inicial');
await bruno.evaluate(() => document.getElementById('overlayPet').classList.remove('show'));
// busca
await bruno.fill('#rwBusca', 'alfa'); await bruno.waitForTimeout(300);
check(/Comigo \(1\)/.test(await texto(bruno, '.rw-chips')) && /Em andamento \(0\)/.test(await texto(bruno, '.rw-chips')), 'a busca filtra por cliente');
await bruno.fill('#rwBusca', ''); await bruno.waitForTimeout(300);
// parada = 2 dias úteis
const P = await bruno.evaluate(() => ({ hoje: rwTeste.diasUteis(rwTeste.hoje()), velho: rwTeste.diasUteis('2020-01-06T10:00:00Z'), pv: rwTeste.parada({ estado: 'a_corrigir', atualizadoEm: '2020-01-06T10:00:00Z' }), prot: rwTeste.parada({ estado: 'protocolada', atualizadoEm: '2020-01-06T10:00:00Z' }), novo: rwTeste.parada({ estado: 'a_corrigir', atualizadoEm: new Date().toISOString() }) }));
check(P.hoje === 0 && P.velho > 100 && P.pv >= 2 && P.prot === 0 && P.novo === 0, 'a "parada" conta dias úteis: antiga marca, recente e protocolada não');
// celular
const cel = await abrir('bruno', 390); await irRev(cel);
check(await cel.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no celular (390 px) a aba não ganha rolagem lateral');
check(await cel.evaluate(() => { const b = document.querySelector('.rw-card [data-rw="abrir"]'); return !b || b.getBoundingClientRect().height >= 38; }), 'no celular os botões têm tamanho de toque');
if (process.env.FOTO) { await cel.screenshot({ path: process.env.FOTO + '/revisoes-celular.png' }); await bruno.setViewportSize({ width: 1400, height: 800 }); await irRev(bruno); await bruno.screenshot({ path: process.env.FOTO + '/revisoes-desktop.png' }); }

// ---- estagiário: vê a própria, sem nada "comigo", e a aba abre ----
const caio = await abrir('caio'); await irRev(caio);
const cc = await texto(caio, '.rw-chips');
check(/Comigo \(0\)/.test(cc) && /Em andamento \(2\)/.test(cc), 'a estagiária (que enxerga todas as petições) não tem nada "Comigo" e vê as duas em "Em andamento": ' + cc);
check((await texto(caio, '#menuNRevisoes')) === '', 'sem pendência não aparece número no menu');
await caio.click('[data-rw="filtro"][data-v="comigo"]'); await caio.waitForTimeout(300);
check(/Nada para você agora/.test(await texto(caio, '.rw-lista')), 'lista vazia explica o que aparece ali');

// ---- Ana: a devolvida é dela ("Comigo") ----
const ana = await abrir('ana'); await irRev(ana);
check(/Comigo \(1\)/.test(await texto(ana, '.rw-chips')) && /Ajustar/.test(await texto(ana, '.rw-lista')), 'a advogada que recebeu a devolução vê "Ajustar" em Comigo');
// Enviar para revisão: escolher a Inicial
await ana.click('[data-rw="nova"]'); await ana.waitForSelector('#overlayRwNova.show #rwPickBusca', { timeout: 5000 });
await ana.fill('#rwPickBusca', 'Gama'); await ana.waitForTimeout(300);
const pk = await texto(ana, '#rwPickLista');
check(/Cliente Gama Sem Petição/.test(pk) && !/Alfa/.test(pk), 'o seletor "Enviar para revisão" lista as Iniciais e filtra pelo nome');
await ana.click('#rwPickLista [data-rw="pick"]'); await ana.waitForSelector('#overlayPet.show', { timeout: 6000 }); await ana.waitForTimeout(1200);
check(/Cliente Gama Sem Petição/.test(await texto(ana, '#overlayPetC')) && !(await ana.evaluate(() => document.getElementById('overlayRwNova').classList.contains('show'))), 'escolher a Inicial abre a tela de enviar o arquivo e fecha o seletor');
await ana.evaluate(() => document.getElementById('overlayPet').classList.remove('show'));
for (const p of [bruno, cel, caio, ana]) check(p.erros.length === 0, 'sem erros de script' + (p.erros[0] ? ': ' + p.erros[0] : ''));
await br.close();
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
