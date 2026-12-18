// Aba Próximos passos (etapa 3): escrever, conferir (de acordo / ajustar / dúvida), tarefa em Delegadas e Agenda, feito; permissões do servidor. Grupo 'peticoes':  node test/rodar.mjs proximos-passos-tela
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8818', TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = async (n, m, p, b, bruto) => { const h = { cookie: 'sessao=' + TOK[n] }; if (!bruto) h['content-type'] = 'application/json'; const x = await fetch(B + p, { method: m, headers: h, body: bruto || (b !== undefined ? JSON.stringify(b) : undefined) }); let j = null; try { j = await x.json(); } catch (e) { /* sem corpo */ } return { s: x.status, j }; };
const br = await chromium.launch();
async function abrir(quem, larg = 1280) { const ctx = await br.newContext({ viewport: { width: larg, height: 900 } }); await ctx.addCookies([{ name: 'sessao', value: TOK[quem], url: B }]); const page = await ctx.newPage(); page.erros = []; page.on('pageerror', (e) => page.erros.push(e.message)); await page.route(/fonts\./, (r) => r.abort()); await page.goto(B + '/'); await page.waitForTimeout(2500); return page; }

const eu = async (n) => (await api(n, 'GET', '/api/eu')).j;
const E = { ana: await eu('ana'), bruno: await eu('bruno'), caio: await eu('caio') };
const N1 = '0000001-11.2024.8.09.0001';   // processos da semente: p1 (Ana), p2 (Bruno), p3 (sem advogado)
const lista = async (n) => ((await api(n, 'GET', '/api/db/proximosPassos')).j.docs || []);
const d10 = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
const irPassos = async (p) => { await p.evaluate(() => document.querySelector('#drawer [data-tab="passos"]').click()); await p.waitForSelector('#ppWrap .pp-wrap', { timeout: 8000 }); await p.waitForTimeout(1200); };
const texto = (p, sel) => p.evaluate((s) => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\s+/g, ' '), sel);

// ---- servidor: quem pode o quê ----
const novo = (extra) => Object.assign({ processo: N1, partes: 'Um x Alguem', titulo: 'Pedir penhora SISBAJUD', prazo: d10, status: 'a_conferir', autorNome: 'Caio' }, extra || {});
let r = await api('caio', 'POST', '/api/db/proximosPassos', novo({ status: 'de_acordo' }));
check(r.s === 403, 'estagiário não cria passo já aprovado (' + r.s + ')');
r = await api('caio', 'POST', '/api/db/proximosPassos', novo({ titulo: '' }));
check(r.s === 400, 'passo sem texto é recusado (' + r.s + ')');
r = await api('caio', 'POST', '/api/db/proximosPassos', novo({ processo: '' }));
check(r.s === 400, 'passo sem processo é recusado (' + r.s + ')');
r = await api('caio', 'POST', '/api/db/proximosPassos', novo());
check(r.s === 200 || r.s === 201, 'estagiário cria passo a conferir (' + r.s + ')');
const id1 = r.j.id;
check((await lista('ana')).length === 1 && (await lista('bruno')).length === 0, 'a advogada do processo vê o passo; o advogado de outro processo não');
check((await lista('caio')).length === 1 && (await lista('dono')).length === 1, 'estagiário e proprietário veem');
const dado = (await lista('ana'))[0].data;
check(dado.criadoPor === E.caio.id, 'o autor é carimbado pelo servidor');
r = await api('bruno', 'PUT', '/api/db/proximosPassos/' + id1, Object.assign({}, dado, { status: 'de_acordo' }));
check(r.s === 404 || r.s === 403, 'advogado de outro processo não confere (' + r.s + ')');
r = await api('caio', 'PUT', '/api/db/proximosPassos/' + id1, Object.assign({}, dado, { status: 'de_acordo', conferidoPor: 'x' }));
check(r.s === 403, 'estagiário não aprova o próprio passo (' + r.s + ')');
r = await api('ana', 'PUT', '/api/db/proximosPassos/' + id1, Object.assign({}, dado, { status: 'ajustar', nota: 'Citar o valor atualizado.' }));
check(r.s === 200, 'advogada do processo pede ajuste (' + r.s + ')');
let d1 = (await lista('ana'))[0].data;
check(d1.status === 'ajustar' && d1.conferidoPor === E.ana.id && !!d1.conferidoEm, 'o servidor carimba quem conferiu');
r = await api('caio', 'PUT', '/api/db/proximosPassos/' + id1, Object.assign({}, d1, { titulo: 'Pedir penhora SISBAJUD do valor atualizado', status: 'a_conferir', conferidoPor: 'forjado' }));
check(r.s === 200, 'estagiário corrige e reenvia (' + r.s + ')');
d1 = (await lista('ana'))[0].data;
check(d1.status === 'a_conferir' && d1.conferidoPor === E.ana.id, 'o reenvio não apaga nem forja o carimbo da conferência');
await api('ana', 'PUT', '/api/db/proximosPassos/' + id1, Object.assign({}, d1, { status: 'de_acordo' }));
d1 = (await lista('ana'))[0].data;
r = await api('caio', 'PUT', '/api/db/proximosPassos/' + id1, Object.assign({}, d1, { titulo: 'Outra coisa' }));
check(r.s === 403, 'passo aprovado: o estagiário não muda o texto (' + r.s + ')');
r = await api('caio', 'DELETE', '/api/db/proximosPassos/' + id1);
check(r.s === 403, 'passo aprovado: o estagiário não exclui (' + r.s + ')');
r = await api('caio', 'PUT', '/api/db/proximosPassos/' + id1, Object.assign({}, d1, { status: 'feito', feitoEm: new Date().toISOString() }));
check(r.s === 200, 'estagiário marca como feito o passo aprovado (' + r.s + ')');
await api('dono', 'DELETE', '/api/db/proximosPassos/' + id1);
check((await lista('dono')).length === 0, 'o proprietário exclui');

// ---- tela ----
const caio = await abrir('caio');
check((await texto(caio, '#menuNPassos')) === '', 'estagiário sem nada pendente: sem número no menu');
check(await caio.evaluate(() => !!document.querySelector('#drawer [data-tab="passos"] use[href="#ic-passos"]')), 'o menu tem "Próximos passos" com o ícone das três setas com check');
await irPassos(caio);
check(/^Próximos passos/.test(await texto(caio, '#tituloTela')), 'a aba abre com o título Próximos passos');
await caio.click('[data-pp="novo"]'); await caio.waitForSelector('#overlayPpNovo.show #ppPickBusca', { timeout: 6000 }); await caio.waitForTimeout(800);
check((await caio.locator('#ppPickLista .pp-pick-i').count()) === 3, 'estagiário escolhe entre todos os processos');
await caio.fill('#ppPickBusca', 'um x alguem'); await caio.waitForTimeout(300);
check((await caio.locator('#ppPickLista .pp-pick-i').count()) === 1, 'a busca filtra o processo');
await caio.click('#ppPickLista .pp-pick-i'); await caio.waitForSelector('#ppTitulo');
await caio.click('[data-pp="enviar"]'); await caio.waitForTimeout(300);
check(await caio.evaluate(() => document.getElementById('overlayPpNovo').classList.contains('show')), 'sem o texto, o passo não é enviado');
await caio.fill('#ppTitulo', 'Pedir penhora via SISBAJUD'); await caio.fill('#ppPrazo', d10);
await caio.click('[data-pp="enviar"]'); await caio.waitForFunction(() => !document.getElementById('overlayPpNovo').classList.contains('show'), null, { timeout: 6000 }); await caio.waitForTimeout(600);
check(/Em andamento \(1\)/.test(await texto(caio, '.pp-chips')), 'o passo enviado fica em "Em andamento" do estagiário: ' + await texto(caio, '.pp-chips'));
check(!/De acordo|Ajustar|Dúvida/.test(await texto(caio, '.pp-lista').then((t) => t.replace(/A conferir|De acordo por/g, ''))) || !(await caio.locator('[data-pp="deacordo"]').count()), 'o estagiário não vê os botões de conferência');

const ana = await abrir('ana');
check((await texto(ana, '#menuNPassos')) === '1', 'a advogada vê "1" no menu (passo a conferir)');
await irPassos(ana);
check(/Comigo \(1\)/.test(await texto(ana, '.pp-chips')) && /Um x Alguem/.test(await texto(ana, '.pp-lista')) && /SISBAJUD/.test(await texto(ana, '.pp-lista')), 'o passo aparece em "Comigo" da advogada');
if (process.env.SHOT) await ana.screenshot({ path: process.env.SHOT + '/passos-desktop.png' });
await ana.click('[data-pp="ajustar"]'); await ana.waitForSelector('#overlayPpNota.show #ppNotaT', { timeout: 6000 });
await ana.click('[data-pp="notaok"]'); await ana.waitForTimeout(300);
check(await ana.evaluate(() => document.getElementById('overlayPpNota').classList.contains('show')), 'ajustar sem escrever a frase não envia');
await ana.fill('#ppNotaT', 'Citar o valor atualizado.'); await ana.click('[data-pp="notaok"]'); await ana.waitForTimeout(900);
check(/Em andamento \(1\)/.test(await texto(ana, '.pp-chips')) && /Comigo \(0\)/.test(await texto(ana, '.pp-chips')), 'depois de pedir ajuste, o passo sai de "Comigo"');

await caio.reload(); await caio.waitForTimeout(1500);
check((await texto(caio, '#menuNPassos')) === '1', 'o estagiário vê "1" no menu (ajuste pedido)');
await irPassos(caio);
check(/Citar o valor atualizado/.test(await texto(caio, '.pp-lista')) && (await caio.locator('[data-pp="editar"]').count()) === 1, 'o estagiário vê a frase do ajuste e o botão "Corrigir e reenviar"');
await caio.click('[data-pp="editar"]'); await caio.waitForSelector('#ppTitulo');
check(/Citar o valor atualizado/.test(await texto(caio, '#overlayPpNovoC')), 'a ficha mostra o que a advogada pediu');
await caio.fill('#ppTitulo', 'Pedir penhora via SISBAJUD do valor atualizado'); await caio.click('[data-pp="enviar"]');
await caio.waitForFunction(() => !document.getElementById('overlayPpNovo').classList.contains('show'), null, { timeout: 6000 }); await caio.waitForTimeout(600);

await ana.reload(); await ana.waitForTimeout(1500); await irPassos(ana);
check(/Comigo \(1\)/.test(await texto(ana, '.pp-chips')) && /do valor atualizado/.test(await texto(ana, '.pp-lista')), 'o passo corrigido volta para a advogada');
await ana.click('[data-pp="deacordo"]'); await ana.waitForTimeout(1500);
const dgs = ((await api('ana', 'GET', '/api/db/delegadas')).j.docs || []).map((x) => x.data);
const tg = dgs.find((x) => x.passoId);
check(tg && tg.processo === N1 && tg.fatal === d10 && tg.resp === 'u:' + E.caio.id && /valor atualizado/.test(tg.titulo), 'De acordo cria a tarefa em Delegadas (para o estagiário, com o prazo)');
const ags = ((await api('ana', 'GET', '/api/db/agenda')).j.docs || []).map((x) => x.data);
const ta = ags.find((x) => x.passoId);
check(ta && ta.data === d10 && ta.processo === N1 && ta.tipo === 'tarefa', 'De acordo cria o prazo na Agenda');
const pz = (await lista('ana'))[0].data;
check(pz.status === 'de_acordo' && !!pz.delegadaId && !!pz.agendaId, 'o passo guarda os vínculos com a tarefa e a Agenda');
await ana.reload(); await ana.waitForTimeout(1200); await irPassos(ana);
check(/Em andamento \(1\)/.test(await texto(ana, '.pp-chips')) && !(await ana.locator('[data-pp="deacordo"]').count()), 'depois de aprovado, sai de "Comigo" da advogada');

await caio.reload(); await caio.waitForTimeout(1500); await irPassos(caio);
check(/Comigo \(1\)/.test(await texto(caio, '.pp-chips')) && /Aprovado por Ana/.test(await texto(caio, '.pp-lista')), 'para o estagiário, o passo aprovado vira "Comigo" (para fazer)');
await caio.click('[data-pp="feito"]'); await caio.waitForTimeout(1500);
check(/Feitos \(1\)/.test(await texto(caio, '.pp-chips')), 'marcar como feito leva para "Feitos"');
const dg2 = ((await api('ana', 'GET', '/api/db/delegadas')).j.docs || []).map((x) => x.data).find((x) => x.passoId);
const ag2 = ((await api('ana', 'GET', '/api/db/agenda')).j.docs || []).map((x) => x.data).find((x) => x.passoId);
check(dg2 && dg2.status === 'concluida', 'a tarefa em Delegadas é concluída junto');
check(ag2 && ag2.concluido === true, 'o prazo na Agenda é concluído junto (' + (ag2 && ag2.concluido) + ')');

// ---- outro advogado não vê; celular; erros ----
const bruno = await abrir('bruno'); await irPassos(bruno);
check(/Comigo \(0\)/.test(await texto(bruno, '.pp-chips')) && /Feitos \(0\)/.test(await texto(bruno, '.pp-chips')), 'o advogado de outro processo não vê o passo');
const cel = await abrir('caio', 390); await irPassos(cel);
check(await cel.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no celular (390 px) a aba não ganha rolagem lateral');
await cel.click('[data-pp="novo"]'); await cel.waitForSelector('#overlayPpNovo.show'); await cel.waitForTimeout(600);
check(await cel.evaluate(() => { const m = document.querySelector('#overlayPpNovo .modal'); return !!m && m.getBoundingClientRect().right <= window.innerWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1; }), 'no celular a ficha do passo cabe na tela');
if (process.env.SHOT) await cel.screenshot({ path: process.env.SHOT + '/passos-celular.png' });
check(await cel.evaluate(() => [...document.querySelectorAll('#overlayPpNovo .pp-pick-i, #overlayPpNovo [data-pp="enviar"]')].every((b) => b.getBoundingClientRect().height >= 38)), 'no celular os botões têm tamanho de toque');
for (const [n, p] of [['caio', caio], ['ana', ana], ['bruno', bruno], ['cel', cel]]) check(!p.erros.length, 'sem erros de script (' + n + '): ' + p.erros.join(' | ').slice(0, 200));
await br.close();
console.log(falhas ? falhas + ' FALHA(S)' : 'TUDO OK'); process.exit(falhas ? 1 : 0);
