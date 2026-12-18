// Boas-vindas no Início e quadros (kanban) no computador: saudação por horário e nome, colunas legíveis (≥ 236 px, cartões compactos),
// "Editar colunas" na linha da busca, coluna vazia em faixa (abre ao arrastar) e botão "Ampliar quadro" (menu só com ícones, lembrado).  Use: node test/rodar.mjs quadros
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.91' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const dia = n => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
for (const d of (await f('GET', '/api/db/casos')).j.docs || []) if (d.id.startsWith('qz')) await f('DELETE', '/api/db/casos/' + d.id);
for (const d of (await f('GET', '/api/db/alvaras')).j.docs || []) if (d.id.startsWith('qz')) await f('DELETE', '/api/db/alvaras/' + d.id);
const NOMES = ['Marinho do Carmo Marques da Silva', 'Ray Costa Ávila', 'Alexandre Barbosa', 'Rafael de Paula'];
for (let i = 0; i < 4; i++) await f('PUT', '/api/db/casos/qz' + i, { tipo: 'inicial', cliente: NOMES[i] + ' QZ', nomeAcao: 'Ação de Rescisão Contratual c/c Despejo Rural', origem: 'proprio', prioridade: 'normal', status: i % 2 ? 'aguardando_cliente' : 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', formaPagamento: 'avista', valorHonorarios: 1500, avista: { data: dia(10), pago: false }, parcelas: [], clienteIds: [], criadoEm: agora, atualizadoEm: agora });
for (let i = 0; i < 6; i++) await f('PUT', '/api/db/alvaras/qz' + i, { numeroProcesso: '5368644-67.2026.8.09.01' + (10 + i), partes: 'Ciclano de Tal x Banco Bradesco S/A QZ', origem: 'proprio', valorTotalHonorarios: 5000, valorMeuHonorario: 4000, status: 'pendente', fase: ['protocolada', 'aguardando', 'expedido', 'banco', 'protocolada', 'aguardando'][i], faseDesde: dia(-3), previsaoLevantamento: dia(5), clienteIds: [], criadoEm: agora, atualizadoEm: agora });
for (const d of (await f('GET', '/api/db/agenda')).j.docs || []) if ((d.data || {}).titulo && /^QZ /.test(d.data.titulo)) await f('DELETE', '/api/db/agenda/' + d.id);
for (const [ti, n] of [['QZ prazo hoje', 0], ['QZ prazo amanhã', 1], ['QZ prazo adiante', 9]]) await f('POST', '/api/db/agenda', { tipo: 'prazo', titulo: ti, cliente: 'Complem QZ', processo: '5142731-43.2021.8.09.0107', data: dia(n), situacao: 'afazer', concluido: false, criadoEm: agora });
await f('POST', '/api/db/agenda', { tipo: 'audiencia', titulo: 'QZ audiência', cliente: 'César QZ', processo: '5123979-73.2024.8.09.0024', data: dia(6), hora: '13:30', local: 'Fórum', situacao: 'afazer', concluido: false, criadoEm: agora });
const br = await chromium.launch(); const erros = [];
async function abrir(w, h) {
  const page = await (await br.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  return page;
}
const t = (page, sel) => page.locator(sel).innerText().then(x => x.replace(/\s+/g, ' '));
const aba = async (page, tab, sub) => { await page.evaluate(x => document.querySelector('#drawer [data-tab="' + x + '"]').click(), tab); await page.waitForTimeout(900); if (sub) { await page.evaluate(re => { const b = Array.from(document.querySelectorAll('.md-abas button')).find(x => x.offsetParent && new RegExp(re).test(x.innerText)); b && b.click(); }, sub); await page.waitForTimeout(700); } };

// ---- boas-vindas
let page = await abrir(1440, 900);
const hBr = new Date(Date.now() - 3 * 3600e3).getUTCHours(), esperado = hBr >= 5 && hBr < 12 ? 'Bom dia' : (hBr >= 12 && hBr < 18 ? 'Boa tarde' : 'Boa noite');
await page.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]').click()); await page.waitForTimeout(800);
const sau = await t(page, '#iniSauda');
check(sau.startsWith(esperado + ', Hygor'), 'o Início abre com a boas-vindas e o nome (proprietário sem usuário cadastrado é o Hygor): ' + sau);
check(/(segunda|terça|quarta|quinta|sexta)-feira|sábado|domingo/i.test(sau), 'mostra o dia da semana e a data: ' + sau);
const per = await page.evaluate(() => [0, 4, 5, 11, 12, 17, 18, 23].map(h => window.__horusTeste.qdPeriodo(h)[0]));
check(per.join('|') === 'Boa noite|Boa noite|Bom dia|Bom dia|Boa tarde|Boa tarde|Boa noite|Boa noite', 'os períodos: bom dia 5h–11h59, boa tarde 12h–17h59, boa noite 18h–4h59: ' + per.join(', '));
check(await page.evaluate(() => { const T = window.__horusTeste, e0 = T.esS.eu; T.esS.eu = { nome: 'Kamyla Souza Lima', papel: 'estagiario' }; const a = T.qdNome(); T.esS.eu = { nome: '', papel: 'advogado' }; const b = T.qdNome(); T.esS.eu = e0; return a === 'Kamyla' && b === ''; }), 'usa o primeiro nome do usuário (e, sem nome cadastrado, só a saudação)');
if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/q-inicio.png' });
await page.close();

// ---- quadro de Iniciais (computador)
page = await abrir(1440, 900); await aba(page, 'peticoes', 'Quadro');
const col = await page.evaluate(() => Array.from(document.querySelectorAll('#kanbanPeticoes .kanban-col')).map(c => ({ vazia: !c.querySelector('.kanban-card'), cls: c.classList.contains('q-vazia'), w: Math.round(c.getBoundingClientRect().width), head: c.querySelector('h4').innerText.replace(/\s+/g, ' ') })));
check(col.filter(c => !c.vazia).length >= 2 && col.filter(c => !c.vazia).every(c => !c.cls && c.w >= 236), 'colunas com cartões têm 236 px ou mais (' + col.filter(c => !c.vazia).map(c => c.w).join(', ') + ')');
check(col.some(c => c.vazia) && col.filter(c => c.vazia).every(c => c.cls && c.w <= 56), 'coluna sem cartões vira faixa estreita (' + col.filter(c => c.vazia).map(c => c.head + ' ' + c.w + ' px').join('; ') + ')');
check(await page.evaluate(() => { const r = document.querySelector('#kanbanPeticoes .q-vazia'); return !!r && !!r.querySelector('.q-rot') && getComputedStyle(r.querySelector('.q-rot')).writingMode.startsWith('vertical'); }), 'o nome da coluna vazia fica na vertical, com o contador');
const nm = await page.evaluate(() => { const n = Array.from(document.querySelectorAll('#kanbanPeticoes .kanban-card .kc-nome')).find(x => /Marinho/.test(x.innerText)); const lh = parseFloat(getComputedStyle(n).lineHeight); return { h: n.getBoundingClientRect().height, lh, txt: n.innerText }; });
check(nm.h <= nm.lh * 2 + 2, 'o nome longo do cliente cabe em até 2 linhas (' + Math.round(nm.h) + ' px de altura): ' + nm.txt);
// arrastar um cartão para a faixa: ela abre
const antes = await page.evaluate(() => { const c = document.querySelector('#kanbanPeticoes .q-vazia'); c.classList.add('drag-over'); const w = c.getBoundingClientRect().width; c.classList.remove('drag-over'); return w; });
check(antes >= 230, 'ao arrastar um cartão por cima, a faixa abre (' + Math.round(antes) + ' px)');
// mover um cartão para a coluna vazia: deixa de ser faixa
const mv = await page.evaluate(() => { const col = document.querySelector('#kanbanPeticoes .q-vazia'); return col.getAttribute('data-pcol'); });
await page.evaluate(() => { const b = document.querySelector('#kanbanPeticoes [data-p-mover$="|aguardando_documentacao"]'); b && b.click(); }); await page.waitForTimeout(1000);
check(await page.evaluate(m => { const c = document.querySelector('#kanbanPeticoes [data-pcol="aguardando_documentacao"]'); return !!c && !c.classList.contains('q-vazia') && !!c.querySelector('.kanban-card'); }, mv), 'quando a coluna recebe um cartão, volta a ser coluna normal');
if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/q-iniciais.png' });
// botões dos cartões: cartõezinhos coloridos (ouro avançar, cinza voltar), no lugar do botão preto
const cor = async (sel) => page.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const c = getComputedStyle(e), m = c.backgroundColor.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] === undefined ? 1 : m[3], raio: c.borderRadius, h: Math.round(e.getBoundingClientRect().height), fg: c.color }; }, sel);
const av = await cor('#kanbanPeticoes .kc-acoes .kc-avancar'), vt = await cor('#kanbanPeticoes .kc-acoes button[data-p-mover]:not(.kc-avancar)');
check(av && av.r > 150 && av.g > 90 && av.b < 60 && av.raio === '9px' && av.h >= 32, 'Iniciais: "Avançar ›" é ouro (padrão v2, não mais preto), cantos de 9 px, no mínimo 32 px de altura: ' + JSON.stringify(av));
check(vt && vt.r >= 238 && vt.g >= 238 && vt.raio === '9px', 'Iniciais: "‹ Voltar" é cinza/neutro, do mesmo formato: ' + JSON.stringify(vt));
// barra numa linha
check(await page.evaluate(() => { const f = document.querySelector('#headPeticoes .filters'); return !!f.querySelector('#editarColunasPeticao') && !!f.querySelector('.q-amplo-btn') && !!f.querySelector('input#buscaInput'); }), '"Editar colunas", a busca e o botão "Ampliar quadro" ficam na mesma linha');
const lin = await page.evaluate(() => { const f = document.querySelector('#headPeticoes .filters'); const ys = ['input#buscaInput', '#editarColunasPeticao', '.q-amplo-btn'].map(s => Math.round(f.querySelector(s).getBoundingClientRect().top)); return ys; });
check(Math.max(...lin) - Math.min(...lin) <= 16, 'na mesma altura (' + lin.join(', ') + ')');
// ampliar quadro
const mw = () => page.evaluate(() => ({ menu: Math.round(document.querySelector('#drawer').getBoundingClientRect().width), main: Math.round(document.querySelector('.main').getBoundingClientRect().left) }));
let w0 = await mw(); check(w0.menu === 264 && /Ampliar quadro/.test(await t(page, '#headPeticoes .q-amplo-btn')), 'o menu começa aberto (264 px) e o botão diz "Ampliar quadro"');
await page.click('#headPeticoes .q-amplo-btn'); await page.waitForTimeout(400);
w0 = await mw(); check(w0.menu === 68 && w0.main === 68 && /Restaurar menu/.test(await t(page, '#headPeticoes .q-amplo-btn')), 'Ampliar quadro: menu só com ícones (68 px), o quadro ganha a largura e o botão vira "Restaurar menu"');
await page.hover('#drawer'); await page.waitForTimeout(400); check((await mw()).menu === 264 && (await mw()).main === 68, 'passando o mouse no menu, ele abre por cima sem empurrar o quadro'); await page.mouse.move(700, 500); await page.waitForTimeout(300);
await aba(page, 'processos'); check((await mw()).menu === 264, 'em outras telas o menu volta ao tamanho normal');
await aba(page, 'alvaras', 'Fases'); check((await mw()).menu === 68 && /Restaurar menu/.test(await t(page, '#headAlvaras .q-amplo-btn')), 'em Alvarás também fica ampliado (a escolha vale para os dois quadros)');
await page.reload(); await page.waitForTimeout(3500); await aba(page, 'peticoes', 'Quadro'); check((await mw()).menu === 68, 'a escolha fica salva neste computador (continua ampliado após recarregar)');
// quadro de Alvarás
await aba(page, 'alvaras', 'Fases');
const colA = await page.evaluate(() => Array.from(document.querySelectorAll('#kanbanAlvaras .kanban-col')).filter(c => c.offsetParent).map(c => ({ vazia: !c.querySelector('.kanban-card'), cls: c.classList.contains('q-vazia'), w: Math.round(c.getBoundingClientRect().width) })));
check(colA.filter(c => !c.vazia).every(c => c.w >= 236 && !c.cls) && colA.filter(c => c.vazia).every(c => c.cls && c.w <= 56), 'Alvarás: colunas com cartões ≥ 236 px e as vazias em faixa (' + colA.map(c => c.w).join(', ') + ')');
if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/q-alvaras-amplo.png' });
await page.click('#headAlvaras .q-amplo-btn'); await page.waitForTimeout(300); check((await mw()).menu === 264 && /Ampliar quadro/.test(await t(page, '#headAlvaras .q-amplo-btn')), '"Restaurar menu" devolve o menu ao normal');
await page.evaluate(() => { const b = Array.from(document.querySelectorAll('.md-abas button')).find(x => x.offsetParent && /Lista/.test(x.innerText)); b && b.click(); }); await page.waitForTimeout(500);
check(!(await page.locator('#editarColunasAlvara').isVisible()), '"Editar colunas" não aparece na Lista (só nos quadros)');
// Agenda › Lista: barra única (vistas, buscar, filtros, Novo e ⋯) na mesma linha, sem rolagem lateral
for (const w of [1280, 1000]) {
  await page.setViewportSize({ width: w, height: 800 }); await aba(page, 'agenda'); await page.evaluate(() => { const b = document.querySelector('[data-ag="vista"][data-v="lista"]'); b && b.click(); }); await page.waitForTimeout(700);
  const bt = await page.evaluate(() => ['[data-ag="busca"]', '[data-ag="filtros"]', '[data-ag="novo"]', '[data-ag="menu"]'].map(s => { const e = document.querySelector(s); const r = e ? e.getBoundingClientRect() : null; return { s, y: r ? Math.round(r.top) : -1, h: r ? Math.round(r.height) : 0 }; }));
  check(bt.every(b => b.y >= 0 && b.h >= 36) && Math.max(...bt.map(b => b.y)) - Math.min(...bt.map(b => b.y)) <= 2 && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Agenda › Lista em ' + w + ' px: os 4 botões da barra ficam na mesma linha (' + bt.map(b => b.s.slice(10, -2) + ' y=' + b.y).join('; ') + ')');
}
// Agenda › Quadro: botões coloridos por função
await aba(page, 'agenda'); await page.evaluate(() => { const b = document.querySelector('[data-ag="vista"][data-v="quadro"]'); b && b.click(); }); await page.waitForTimeout(900);
const ac = async (a) => page.evaluate(a => { const e = Array.from(document.querySelectorAll('.ag-quadro .kc-acoes [data-ag="' + a + '"]')).find(x => x.offsetParent); if (!e) return null; const c = getComputedStyle(e), m = c.backgroundColor.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], raio: c.borderRadius, h: Math.round(e.getBoundingClientRect().height), t: e.innerText.trim() }; }, a);
await page.evaluate(() => document.querySelectorAll('.ag-quadro .kc-mm').forEach(b => b.click())); await page.waitForTimeout(200);
const kc = await ac('concluir'), ka = await ac('adiar'), ke = await ac('abrir');
check(kc && kc.g > kc.r && kc.g > kc.b && kc.raio === '9px' && kc.h >= 32, 'Agenda: "' + (kc && kc.t) + '" (concluir) é um cartãozinho verde: ' + JSON.stringify(kc));
check(ka && ka.b > ka.r && ka.b > 100 && ka.raio === '9px', 'Agenda: "Adiar" é azul: ' + JSON.stringify(ka));
check(ke && ke.r >= 238 && ke.raio === '9px' && ke.h >= 32, 'Agenda: "Editar" é cinza/neutro, do mesmo tamanho: ' + JSON.stringify(ke));
if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/q-agenda-botoes.png' });
check(await page.evaluate(() => { const l = Array.from(document.querySelectorAll('.ag-quadro .kanban-card')).find(c => c.querySelector('.kc-acoes [data-ag="concluir"]')); const bs = Array.from(l.querySelectorAll('.kc-acoes > *')).map(b => Math.round(b.getBoundingClientRect().top)); return bs.length >= 3; }), 'Agenda: o cartão tem os botões Marcar protocolada, ⋯, Adiar e Editar');
await page.setViewportSize({ width: 1440, height: 900 });
check(erros.length === 0, 'computador: sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await page.close();

// ---- celular: nada muda no quadro, sem o botão e sem rolagem para o lado
page = await abrir(390, 844);
await page.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]') && document.querySelector('#btbar [data-tab="inicio"]').click()); await page.waitForTimeout(800);
check(/^(Bom dia|Boa tarde|Boa noite), Hygor/.test(await t(page, '#iniSauda')) && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'celular: a boas-vindas aparece e a tela não rola para o lado');
await aba(page, 'peticoes', 'Quadro').catch(() => { });
check(!(await page.locator('#headPeticoes .q-amplo-btn').isVisible()), 'celular: o botão "Ampliar quadro" não aparece');
check(await page.evaluate(() => { const w = document.getElementById('kanbanPeticoes'), cs = [...w.querySelectorAll('.kanban-col')]; return w.scrollWidth <= w.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1 && cs.filter((c) => getComputedStyle(c).display !== 'none').length === 1; }), 'celular: Iniciais mostra uma coluna só, sem rolar para o lado');
const qAbas = async (id) => page.evaluate((id) => { const b = document.getElementById(id + 'Abas'); if (!b) return null; const r = b.getBoundingClientRect(); return { n: b.querySelectorAll('.ag-qaba').length, vis: r.height > 30 && getComputedStyle(b).display !== 'none', total: Number([...b.querySelectorAll('.ag-qaba em')].reduce((a, e) => a + Number(e.textContent), 0)), cards: document.querySelectorAll('#' + id + ' .kanban-card').length, on: b.querySelectorAll('.ag-qaba.on').length }; }, id);
const qi = await qAbas('kanbanPeticoes'); check(qi && qi.vis && qi.n >= 3 && qi.on === 1 && qi.total === qi.cards && qi.cards >= 4, 'celular: fileira de abas das colunas de Iniciais, com a contagem de cada uma (' + JSON.stringify(qi) + ')');
const colAntes = await page.evaluate(() => document.querySelector('#kanbanPeticoes .kanban-col.qativa').getAttribute('data-pcol'));
await page.evaluate((a) => { const b = [...document.querySelectorAll('#kanbanPeticoesAbas .ag-qaba')].find((x) => x.getAttribute('data-qd-aba') !== a); b.click(); }, colAntes); await page.waitForTimeout(300);
check(await page.evaluate((a) => { const c = document.querySelector('#kanbanPeticoes .kanban-col.qativa'); return c && c.getAttribute('data-pcol') !== a && getComputedStyle(c).display !== 'none' && document.querySelectorAll('#kanbanPeticoes .kanban-col.qativa').length === 1; }, colAntes), 'celular: tocar numa aba troca a coluna mostrada');
const vazios = await page.evaluate(() => [...document.querySelectorAll('#kanbanPeticoesAbas .ag-qaba')].every((b) => b.getBoundingClientRect().height >= 40));
check(vazios, 'celular: as abas são tocáveis (altura ≥ 40)');
await aba(page, 'alvaras', 'Fases').catch(() => { });
const qa = await qAbas('kanbanAlvaras'); check(qa && qa.vis && qa.n >= 3 && qa.on === 1 && qa.total === qa.cards && await page.evaluate(() => { const w = document.getElementById('kanbanAlvaras'); return w.scrollWidth <= w.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1; }), 'celular: Alvarás › Fases com as mesmas abas e sem rolar para o lado (' + JSON.stringify(qa) + ')');
if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/q-celular.png' });
await page.close();
page = await abrir(1440, 900); await aba(page, 'peticoes', 'Quadro');
check(await page.evaluate(() => { const b = document.getElementById('kanbanPeticoesAbas'); return (!b || getComputedStyle(b).display === 'none') && [...document.querySelectorAll('#kanbanPeticoes .kanban-col')].every((c) => getComputedStyle(c).display !== 'none'); }), 'computador: sem fileira de abas e com todas as colunas lado a lado');
await page.close();
if (process.env.FOTOS) { const pg = await abrir(1366, 768); await aba(pg, 'agenda'); await pg.evaluate(() => { const b = document.querySelector('[data-ag="vista"][data-v="quadro"]'); b && b.click(); }); await pg.waitForTimeout(800); await pg.screenshot({ path: process.env.FOTOS + '/q-agenda.png' }); await pg.close(); }
await br.close();
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
