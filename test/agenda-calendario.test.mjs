// Agenda enxuta (14/12): 4 sub-abas, regra única de "atrasado/hoje", faixas na ordem Atrasado → Hoje → Amanhã → 7 dias → Mais adiante, cartão que abre ao tocar,
// calendário grande com os compromissos dentro do dia, arrastar para mudar a data (só computador), folha do dia no celular e Semana por dia.
// Use: node test/rodar.mjs agenda-calendario     (PRINTS=<pasta> tira fotos 1280/390)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123', PR = process.env.PRINTS || '';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.93' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const hojeBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const dia = n => new Date(Date.parse(hojeBR() + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
for (const d of (await f('GET', '/api/db/agenda')).j.docs || []) if ((d.data || {}).titulo && /^CAL /.test(d.data.titulo)) await f('DELETE', '/api/db/agenda/' + d.id);
const novo = async (o) => (await f('POST', '/api/db/agenda', { situacao: 'afazer', concluido: false, criadoEm: agora, processo: '', cliente: 'Cliente CAL', ...o })).j.id;
const idVenc = await novo({ tipo: 'prazo', titulo: 'CAL prazo vencido', data: dia(-2) });
const idTrab = await novo({ tipo: 'prazo', titulo: 'CAL trabalho atrasado', data: dia(5), trabalhar: dia(-1) });
await novo({ tipo: 'tarefa', titulo: 'CAL tarefa atrasada', data: dia(-3) });
await novo({ tipo: 'audiencia', titulo: 'CAL audiência passou', data: dia(-1), hora: '14:00' });
await novo({ tipo: 'prazo', titulo: 'CAL prazo hoje', data: dia(0) });
await novo({ tipo: 'tarefa', titulo: 'CAL tarefa amanhã', data: dia(1) });
const idArr = await novo({ tipo: 'tarefa', titulo: 'CAL tarefa arrastar', data: dia(3) });
const idFat = await novo({ tipo: 'prazo', titulo: 'CAL prazo fatal arrastar', data: dia(4), trabalhar: dia(2) });
await novo({ tipo: 'prazo', titulo: 'CAL prazo longe', data: dia(40) });
await novo({ tipo: 'audiencia', titulo: 'CAL cheio audiência', data: dia(0), hora: '09:00' });
await novo({ tipo: 'tarefa', titulo: 'CAL cheio tarefa', data: dia(0) });
const ler = async id => ((await f('GET', '/api/db/agenda')).j.docs.find(d => d.id === id) || {}).data || {};
const br = await chromium.launch(); const erros = [];
async function abrir(larg, mobile) {
  const ctx = await br.newContext({ viewport: { width: larg, height: mobile ? 844 : 950 }, timezoneId: 'America/Sao_Paulo', hasTouch: !!mobile, isMobile: !!mobile });
  const page = await ctx.newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); if (!sessionStorage.getItem('calIni')) { sessionStorage.setItem('calIni', '1'); localStorage.removeItem('horus.subaba.v1'); } } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  await page.evaluate(() => document.querySelector('#drawer [data-tab="agenda"]').click()); await page.waitForTimeout(1200);
  return page;
}
const vis = (page, s) => page.evaluate((s) => [...document.querySelectorAll(s)].some(e => e.offsetParent), s);
const txt = (page, s) => page.evaluate((s) => (document.querySelector(s) || {}).innerText || '', s);
const vista = async (page, v) => { await page.evaluate((v) => document.querySelector('[data-ag="vista"][data-v="' + v + '"]').click(), v); await page.waitForTimeout(600); };
const foto = async (page, n, larg, full) => { if (PR) await page.screenshot({ path: PR + '/agcal-' + n + '-' + larg + '.png', fullPage: !!full }); };

/* ===== computador ===== */
let page = await abrir(1280, false);
check(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#agSeg [role=tab]')].map(b => b.innerText.trim()))) === JSON.stringify(['Resumo', 'Meu dia', 'Calendário', 'Lista']), 'as sub-abas são 4: Resumo, Meu dia, Calendário e Lista');
/* regra única: atrasados e hoje iguais em todas as telas */
await vista(page, 'meudia');
const md = await page.evaluate(() => { const g = (c) => { const e = document.querySelector('#agCorpo .agm-k.' + c + ' b'); return e ? Number(e.innerText) : 0; }; return { atr: g('r'), hoje: g('h') }; });
await vista(page, 'lista');
const ls = await page.evaluate(() => { const g = (t) => { const b = [...document.querySelectorAll('.ag-rap .ag-f')].find(x => x.innerText.trim().startsWith(t)); const m = b && b.innerText.match(/(\d+)\s*$/); return m ? Number(m[1]) : 0; }; return { atr: g('Atrasados'), hoje: g('Hoje') }; });
const menu = Number(await page.evaluate(() => (document.getElementById('menuNAgenda') || {}).textContent || '0'));
check(md.atr >= 4 && md.atr === ls.atr && md.hoje === ls.hoje && menu === ls.atr + ls.hoje, 'Meu dia, Lista e o número do menu contam igual (atrasados ' + md.atr + '/' + ls.atr + ', hoje ' + md.hoje + '/' + ls.hoje + ', menu ' + menu + ')');
await vista(page, 'resumo'); await page.waitForTimeout(500);
const kp = await page.evaluate(() => { const k = (t) => { const e = [...document.querySelectorAll('.md-kpi')].find(x => new RegExp(t, 'i').test(x.innerText)); const m = e && e.innerText.match(/(\d+)\s*$/m); return m ? Number(m[1]) : -1; }; return { atr: k('Atrasados'), hoje: k('Hoje') }; });
check(kp.atr === ls.atr && kp.hoje === ls.hoje, 'o Resumo mostra os mesmos números (' + kp.atr + ' atrasados, ' + kp.hoje + ' hoje)');
check(!/PRÓXIMOS COMPROMISSOS/i.test(await txt(page, '#agCorpo')), 'o Resumo não repete "Próximos compromissos"');
await page.evaluate(() => [...document.querySelectorAll('.md-kpi')].find(x => /Atrasados/i.test(x.innerText)).click()); await page.waitForTimeout(600);
check(await page.evaluate(() => document.querySelector('.ag-rap .ag-f.on') && /Atrasados/.test(document.querySelector('.ag-rap .ag-f.on').innerText)) && !/CAL prazo hoje/.test(await txt(page, '#agCorpo')), 'tocar no número "Atrasados" abre a Lista só com os atrasados');
/* faixas e ordem */
await page.evaluate(() => document.querySelector('.ag-rap .ag-f').click()); await page.waitForTimeout(500);
const faixas = await page.evaluate(() => [...document.querySelectorAll('#agCorpo .agb')].map(e => e.innerText.replace(/\s+/g, ' ').trim()));
const ixf = (r) => faixas.findIndex(x => r.test(x));
check(ixf(/^Atrasado/) === 0 && ixf(/^Hoje/) === 1 && ixf(/^Amanhã/) === 2 && ixf(/^Próximos 7 dias/) === 3 && ixf(/^Mais adiante/) === 4, 'a Lista tem sempre a mesma ordem: Atrasado → Hoje → Amanhã → Próximos 7 dias → Mais adiante: ' + faixas.join(' | '));
const sub = await page.evaluate(() => [...document.querySelectorAll('#agCorpo .agb-sub')].map(e => e.innerText));
check(sub.some(x => /Prazo vencido/.test(x)) && sub.some(x => /Trabalho atrasado/.test(x)) && sub.some(x => /Tarefas atrasadas/.test(x)) && sub.some(x => /foi realizada/.test(x)), 'o Atrasado separa: prazo vencido, trabalho atrasado, tarefas e audiências que passaram (“foi realizada?”)');
check(!/CAL prazo longe/.test(await txt(page, '#agCorpo')), '“Mais adiante” começa recolhida');
await page.evaluate(() => document.querySelector('[data-ag="adiante"]').click()); await page.waitForTimeout(400);
check(/CAL prazo longe/.test(await txt(page, '#agCorpo')), 'e abre ao tocar');
check(!/sem responsável/.test(await page.evaluate(() => document.getElementById('agCorpo').textContent)), '“sem responsável” não aparece em “Minha agenda”');
/* cartão que abre ao tocar */
const h1 = await page.evaluate(() => Math.round([...document.querySelectorAll('#agCorpo .agc')].find(e => /CAL prazo hoje/.test(e.textContent)).getBoundingClientRect().height));
check(h1 < 100, 'o cartão fechado tem só 2 linhas (' + h1 + ' px)');
await page.evaluate(() => [...document.querySelectorAll('#agCorpo .agc')].find(e => /CAL prazo hoje/.test(e.textContent)).querySelector('.agc-t').click()); await page.waitForTimeout(300);
check(await page.evaluate(() => { const c = [...document.querySelectorAll('#agCorpo .agc.aberto')]; return c.length === 1 && /CAL prazo hoje/.test(c[0].textContent) && c[0].querySelector('[data-ag="pronta"]').offsetParent !== null && c[0].querySelector('[data-ag="det"]').offsetParent !== null; }), 'tocar abre os detalhes e as ações (só um aberto por vez)');
await foto(page, 'lista', 1280, true);
/* Calendário: Mês grande, tarefas dentro do dia */
await page.evaluate(() => [...document.querySelectorAll('#agSeg [role=tab]')].find(b => /Calendário/.test(b.innerText)).click()); await page.waitForTimeout(600);
check(await vis(page, '.ag-mg') && await vis(page, '.ag-sub') && !(await vis(page, '#agCorpo .agc')), 'Calendário abre no Mês, com o botão Mês | Semana, e sem lista embaixo');
const cel = (d) => page.evaluate((d) => { const c = document.querySelector('.ag-cd[data-v="' + d + '"]'); return c ? [...c.querySelectorAll('.ch')].map(x => x.getAttribute('title')) : null; }, d);
check((await cel(dia(1))) && (await cel(dia(1))).some(x => /CAL tarefa amanhã/.test(x)), 'a tarefa aparece dentro do próprio dia do calendário');
/* parte 6 da auditoria: até 2 faixas por dia + "+N mais", fatal antes de audiência antes de tarefa; células acessíveis por teclado */
const hojeC = await page.evaluate((d) => { const c = document.querySelector('.ag-cd[data-v="' + d + '"]'); return c ? { n: c.querySelectorAll('.ch').length, mais: (c.querySelector('.ag-mais') || {}).textContent || '', tit: [...c.querySelectorAll('.ch')].map(x => x.getAttribute('title')), role: c.getAttribute('role'), tab: c.getAttribute('tabindex'), aria: c.getAttribute('aria-label') } : null; }, dia(0));
check(hojeC && hojeC.n === 2 && /^\+1 mais$/.test(hojeC.mais), 'desktop: a célula mostra no máximo 2 faixas e “+1 mais”: ' + JSON.stringify(hojeC));
check(hojeC && /CAL prazo hoje/.test(hojeC.tit[0]) && /CAL cheio audiência/.test(hojeC.tit[1]), 'a prioridade é fatal › audiência › tarefa');
check(hojeC && hojeC.role === 'button' && hojeC.tab === '0' && /3 itens/.test(hojeC.aria), 'a célula é um botão acessível (Tab) com o resumo lido em voz alta: ' + (hojeC && hojeC.aria));
await page.focus('.ag-cd[data-v="' + dia(0) + '"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
const abertaD = () => page.evaluate(() => { const o = document.getElementById('overlayAgDia'); return !!o && o.classList.contains('show'); });
check(await abertaD(), 'Enter numa célula abre o dia (painel lateral)');
const grupos = await page.evaluate(() => [...document.querySelectorAll('#agDiaCorpo .ag-gt')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
check(await page.evaluate(() => { const g = document.querySelector('.ag-folha .ag-gd.fat'); if (!g) return true; const c = [...g.querySelectorAll('.ag-fatw .agc')]; return c.length > 0 && !g.querySelector('.ag-fina') && c.every(x => x.querySelector('.agc-ok') && /Prazo fatal/.test(x.innerText)) && !g.querySelector('[data-ag="moverdia"]'); }), 'na folha do dia os prazos fatais são cartões iguais aos outros (botão verde e pílula "Prazo fatal"), sem "Mover para…" e sem bandeirinhas');
check(grupos.length >= 2 && /^Fatais/.test(grupos[0]) && grupos.some(g => /^Audiências/.test(g)) && grupos.some(g => /^Tarefas/.test(g)), 'a folha do dia tem os grupos Fatais, Audiências e Tarefas: ' + JSON.stringify(grupos));
const pn = await page.evaluate(() => { const m = document.querySelector('#overlayAgDia .ag-folha').getBoundingClientRect(); return { w: Math.round(m.width), dir: Math.round(innerWidth - m.right) }; });
check(pn.w >= 380 && pn.w <= 440 && pn.dir <= 20, 'no computador a folha é um painel lateral à direita: ' + JSON.stringify(pn));
check(await vis(page, '#overlayAgDia .ag-fol-rod #agDiaNovo') && /^Novo neste dia$/.test(await txt(page, '#agDiaNovo')), '“Novo neste dia” fica fixo no rodapé');
const mv = await page.evaluate(() => { const i = document.querySelector('#agDiaCorpo input[data-agmv]'); return i ? { f: i.getAttribute('data-f'), k: i.getAttribute('data-agmv') } : null; });
check(!!mv, 'cada item tem “Mover para…” (alternativa ao arrastar)');
check(await page.evaluate((a) => { const T = window.__horusTeste; return T.agPodeSoltar(a.k, a.f, a.d) === true && T.agPodeSoltar(a.k, a.f, '2026-13') === false && T.agPodeSoltar(a.k, a.f, { x: 1 }) === false && T.agPodeSoltar(a.k, a.f, null) === false; }, { k: 'a:' + idArr, f: 'dia', d: dia(7) }), 'soltar/mover só aceita uma data no formato AAAA-MM-DD');
await page.evaluate(() => document.querySelector('#agDiaX').click()); await page.waitForTimeout(300);
check((await cel(dia(2))) && (await cel(dia(2))).some(x => /Trabalhar: CAL prazo fatal arrastar/.test(x)) && (await cel(dia(4))).some(x => /Fatal: CAL prazo fatal arrastar/.test(x)), 'o prazo aparece em dois dias: “Trabalhar: …” e “Fatal: …”');
check(await page.evaluate((d) => !!document.querySelector('.ag-cd[data-v="' + d + '"] .ch.atr'), dia(-1)), 'o que está atrasado leva contorno vermelho e “!”');
check(await page.evaluate(() => !!document.querySelector('.ag-cd.hoje')), 'o dia de hoje fica destacado');
await foto(page, 'mes', 1280, false);
/* arrastar */
const drag = async (id, de, para) => { await page.locator('.ag-cd[data-v="' + de + '"] .ch[data-k="a:' + id + '"]').first().dragTo(page.locator('.ag-cd[data-v="' + para + '"]')); await page.waitForTimeout(1400); };
await drag(idArr, dia(3), dia(6));
check((await ler(idArr)).data === dia(6), 'arrastar a tarefa para outro dia muda a data (' + dia(3) + ' → ' + (await ler(idArr)).data + ')');
check(/Desfazer/.test(await page.evaluate(() => (document.getElementById('toast') || {}).innerText || '')), 'e oferece “Desfazer”');
await page.evaluate(() => { const b = document.querySelector('#toast button'); if (b) b.click(); }); await page.waitForTimeout(1000);
check((await ler(idArr)).data === dia(3), '“Desfazer” devolve a data');
await drag(idFat, dia(4), dia(7));
let dd = await ler(idFat); check(dd.data === dia(7) && dd.trabalhar === dia(2), 'arrastar a faixa “Fatal” muda o prazo fatal e mantém o dia de trabalhar');
await drag(idFat, dia(2), dia(5));
dd = await ler(idFat); check(dd.trabalhar === dia(5) && dd.data === dia(7), 'arrastar a faixa “Trabalhar” muda só o dia de trabalhar');
await drag(idFat, dia(5), dia(-1));
dd = await ler(idFat); check(dd.trabalhar === dia(5), 'não deixa soltar no passado');
/* Semana por dia */
await page.evaluate(() => document.querySelector('.ag-sub [data-v="semana"]').click()); await page.waitForTimeout(500);
check(await page.evaluate(() => document.querySelectorAll('.ag-sdia').length) === 7 && !(await vis(page, '.ag-mg')), 'a Semana mostra um dia por linha');
check(await vis(page, '.ag-atrlink') && /atrasad/.test(await txt(page, '.ag-atrlink')), 'e só avisa (numa linha) que há atrasados, em vez de repetir o bloco Atrasado');
await foto(page, 'semana', 1280, true);
/* Lista | Quadro */
await page.evaluate(() => [...document.querySelectorAll('#agSeg [role=tab]')].find(b => /Lista/.test(b.innerText)).click()); await page.waitForTimeout(500);
await page.evaluate(() => document.querySelector('.ag-sub [data-v="quadro"]').click()); await page.waitForTimeout(500);
check(await vis(page, '.ag-quadro'), 'dentro da Lista, o botão Quadro abre o quadro por situação');
await page.reload(); await page.waitForTimeout(3500); await page.evaluate(() => document.querySelector('#drawer [data-tab="agenda"]').click()); await page.waitForTimeout(1000);
check(await vis(page, '.ag-quadro') || await vis(page, '#agCorpo .agb'), 'a última tela usada fica lembrada');
await page.context().close();

/* ===== celular ===== */
page = await abrir(390, true);
await page.evaluate(() => [...document.querySelectorAll('#agSeg [role=tab]')].find(b => /Calendário/.test(b.innerText)).click()); await page.waitForTimeout(600);
await page.evaluate(() => document.querySelector('.ag-sub [data-v="mes"]').click()); await page.waitForTimeout(500);
check(await vis(page, '.ag-mg') && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'celular: o mês cabe na tela, sem rolagem para o lado');
check(await page.evaluate((d) => { const c = document.querySelector('.ag-cd[data-v="' + d + '"]'); const p = c.querySelectorAll('.ag-cm .ag-p').length; return p >= 1 && !c.querySelector('.ch') || (c.querySelector('.ag-cs') && c.querySelector('.ag-cs').offsetParent === null); }, dia(0)) && await page.evaluate((d) => { const c = document.querySelector('.ag-cd[data-v="' + d + '"] .ag-cm'); return !!c && c.offsetParent !== null && /3 itens/.test(c.textContent) && c.querySelectorAll('.ag-p').length === 3; }, dia(0)), 'celular: a célula mostra só pontinhos coloridos e “3 itens”');
await foto(page, 'mes', 390, false);
await page.evaluate((d) => document.querySelector('.ag-cd[data-v="' + d + '"]').click(), dia(1)); await page.waitForTimeout(500);
const aberta = () => page.evaluate(() => { const o = document.getElementById('overlayAgDia'); return !!o && o.classList.contains('show'); });
check(await aberta() && /CAL tarefa amanhã/.test(await txt(page, '#agDiaCorpo')), 'celular: tocar no dia abre a folha do dia, com os cartões');
await foto(page, 'folha', 390, false);
check(await vis(page, '#agDiaNovo') && /Novo neste dia/.test(await txt(page, '#agDiaNovo')), 'a folha tem “Novo neste dia” fixo no rodapé');
const fm = await page.evaluate(() => { const m = document.querySelector('#overlayAgDia .ag-folha').getBoundingClientRect(), n = document.getElementById('agDiaNovo').getBoundingClientRect(); return { h: Math.round(m.height), ih: innerHeight, nb: Math.round(n.bottom), nh: Math.round(n.height) }; });
check(fm.h >= fm.ih * 0.4 && fm.h <= fm.ih * 0.92 && fm.nb <= fm.ih && fm.nh >= 43, 'celular: folha de baixo (até 90% da tela), botão de 44 px dentro da tela: ' + JSON.stringify(fm));
await page.evaluate(() => document.querySelector('#agDiaX').click()); await page.waitForTimeout(300);
check(!(await aberta()), 'e fecha no X');
check(await page.evaluate(() => !document.querySelector('.ch[draggable="true"]')), 'celular: as faixas não são arrastáveis');
await vista(page, 'meudia'); await foto(page, 'meudia', 390, true);
await page.context().close();
check(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
