// Agenda enxuta (M2 do minimalismo): barra única, "Minha agenda | Escritório" no título, cartão do quadro com ⋯, legendas viram "i", Resumo sem subtítulos repetidos, Carga por pessoa sem sobreposição.
// Use: node test/rodar.mjs agenda-enxuta     (PRINTS=<pasta> tira fotos 1280/390)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123', PR = process.env.PRINTS || '';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.92' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const dia = n => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
for (const d of (await f('GET', '/api/db/agenda')).j.docs || []) if ((d.data || {}).titulo && /^EN /.test(d.data.titulo)) await f('DELETE', '/api/db/agenda/' + d.id);
await f('POST', '/api/db/agenda', { tipo: 'prazo', titulo: 'EN contestação', cliente: 'Cliente EN', processo: '5142731-43.2021.8.09.0107', data: dia(0), situacao: 'afazer', concluido: false, criadoEm: agora });
await f('POST', '/api/db/agenda', { tipo: 'tarefa', titulo: 'EN tarefa', cliente: '', processo: '', data: dia(2), situacao: 'afazer', concluido: false, criadoEm: agora });
await f('POST', '/api/db/agenda', { tipo: 'audiencia', titulo: 'EN audiência', cliente: 'Cliente EN', processo: '', data: dia(3), hora: '14:00', link: 'https://exemplo.com/sala', situacao: 'afazer', concluido: false, criadoEm: agora });
const br = await chromium.launch(); const erros = [];
for (const larg of [1280, 390]) {
  const page = await (await br.newContext({ viewport: { width: larg, height: larg < 600 ? 844 : 900 }, timezoneId: 'America/Sao_Paulo', hasTouch: larg < 600 })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  const foto = async (n) => { if (PR) await page.screenshot({ path: PR + '/agenda-' + n + '-' + larg + '.png' }); };
  const q = (s) => page.evaluate((s) => !!document.querySelector(s), s), vis = (s) => page.evaluate((s) => [...document.querySelectorAll(s)].some(e => e.offsetParent), s);
  const vista = async (v) => { await page.evaluate((v) => document.querySelector('[data-ag="vista"][data-v="' + v + '"]').click(), v); await page.waitForTimeout(700); };
  await page.evaluate(() => document.querySelector('#drawer [data-tab="agenda"]').click()); await page.waitForTimeout(1000);
  /* --- Resumo --- */
  await vista('resumo'); await page.waitForTimeout(800); await foto('resumo');
  check(!(await q('.ag-acoes')) && !(await q('.ag-dica')), larg + ': não há mais a faixa de botões nem a dica fixa');
  check(await page.evaluate(() => document.querySelectorAll('#agCorpo .md-kpi .md-foot').length) === 0, larg + ': Resumo — os 4 cartões não repetem subtítulo');
  check(await page.evaluate(() => document.querySelectorAll('#agCorpo .info-btn').length) >= 2, larg + ': Resumo — explicações viraram "i"');
  check(!/Toque num dia para abrir/.test(await page.evaluate(() => document.getElementById('agCorpo').innerText)), larg + ': "Toque num dia…" não aparece fixo na tela');
  await page.waitForTimeout(600);
  const sob = await page.evaluate(() => { const box = document.getElementById('agCargaBox'); if (!box) return 'sem caixa'; const sp = [...box.querySelectorAll('span')].filter(s => s.offsetParent); const lab = sp.find(s => /^atrasadas$/.test(s.textContent.trim())); if (!lab) return 'sem rótulo'; const a = lab.getBoundingClientRect(); const dias = sp.filter(s => /^(dom|seg|ter|qua|qui|sex|sáb)$/.test(s.textContent.trim())); const sobrep = dias.filter(d => { const b = d.getBoundingClientRect(); return b.right > a.left + 0.5 && b.left < a.right - 0.5 && b.bottom > a.top && b.top < a.bottom; }); return sobrep.length ? 'sobrepõe ' + sobrep.length : 'ok'; });
  check(sob === 'ok' || sob === 'sem caixa' || sob === 'sem rótulo', larg + ': Carga por pessoa — dias não sobrepõem "atrasadas" (' + sob + ')');
  /* --- barra única --- */
  await vista('lista'); await foto('lista');
  const pos = await page.evaluate(() => { const g = (s) => { const e = document.querySelector(s); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) }; }; return { seg: g('#agSeg'), novo: g('[data-ag="novo"]'), menu: g('[data-ag="menu"]'), busca: g('[data-ag="busca"]'), filtros: g('[data-ag="filtros"]'), eb: g('#esBarra') }; });
  check(pos.seg && pos.novo && pos.menu && pos.busca && pos.filtros, larg + ': barra tem vistas, buscar, filtros, Novo e ⋯');
  if (larg > 600) check(pos.seg && pos.novo && Math.abs(pos.seg.t - pos.novo.t) < 40, larg + ': vistas e botões na mesma linha');
  check(pos.novo.h >= 36 && pos.menu.h >= 36 && pos.busca.h >= 36, larg + ': botões da barra tocáveis (≥ 36 px)');
  check(!(await vis('#agBusca')) && !(await vis('.ag-filtros')), larg + ': busca e filtros começam recolhidos');
  await page.click('[data-ag="busca"]'); await page.waitForTimeout(300); check(await vis('#agBusca') && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'agBusca', larg + ': tocar na lupa abre a busca com o cursor');
  await page.fill('#agBusca', 'contestação'); await page.waitForTimeout(400); check(/EN contestação/.test(await page.evaluate(() => document.getElementById('agCorpo').innerText)) && !/EN tarefa/.test(await page.evaluate(() => document.getElementById('agCorpo').innerText)), larg + ': a busca filtra a lista');
  await page.click('[data-ag="busca"]'); await page.waitForTimeout(300); check(!(await vis('#agBusca')) && /EN tarefa/.test(await page.evaluate(() => document.getElementById('agCorpo').innerText)), larg + ': fechar a busca limpa o filtro');
  await page.click('[data-ag="filtros"]'); await page.waitForTimeout(300); check(await vis('.ag-filtros') && await vis('[data-ag="flt"]'), larg + ': o funil abre os filtros (Tudo, Prazos…, Filtros)');
  await page.click('[data-ag="filtro"][data-v="prazo"]'); await page.waitForTimeout(300); check(!/EN tarefa/.test(await page.evaluate(() => document.getElementById('agCorpo').innerText)) && await vis('.ag-filtros'), larg + ': filtrar por Prazos funciona e a fileira continua aberta');
  await page.click('[data-ag="filtro"][data-v="tudo"]'); await page.click('[data-ag="filtros"]'); await page.waitForTimeout(200);
  await page.click('[data-ag="menu"]'); await page.waitForTimeout(250); await foto('menu');
  const menu = await page.evaluate(() => document.querySelector('.ag-menu') ? document.querySelector('.ag-menu').innerText : '');
  check(/Selecionar/.test(menu) && /Relatório/.test(menu) && !/Importar/.test(menu) && /Calculadora de prazos/.test(menu), larg + ': o ⋯ guarda Selecionar, Relatório e Calculadora (sem Importar do Control Jus) de prazos');
  await page.click('[data-ag="menu"]'); await page.waitForTimeout(200);
  /* --- título --- */
  const tt = await page.evaluate(() => { const t = document.getElementById('esTitulo'); return t ? { v: !!t.offsetParent, txt: [...t.querySelectorAll('option')].map(o => o.textContent).join(' ') + ' ' + (t.querySelector('select') || {}).value, sub: document.getElementById('subtitle').offsetParent !== null } : null; });
  check(tt && tt.v && /Minha/.test(tt.txt) && /Escritório/.test(tt.txt) && !tt.sub, larg + ': o seletor Minha | Escritório está no título e não há subtítulo' + (tt ? '' : ' — faltou'));
  check(!(await vis('#esBarra')), larg + ': a faixa separada de Minha agenda | Escritório não aparece');
  /* --- quadro --- */
  await vista('quadro'); await foto('quadro');
  const cart = await page.evaluate(() => { const c = [...document.querySelectorAll('.ag-quadro .ag-kc')].find(x => /EN contestação/.test(x.textContent)); if (!c) return null; const vis = (e) => !!e.offsetParent; return { prim: [...c.querySelectorAll('.kc-acoes button')].filter(vis).map(b => b.textContent.trim()), mais: !!c.querySelector('.kc-mm'), maisVis: c.querySelector('.kc-mais') ? vis(c.querySelector('.kc-mais')) : null, adiar: !!c.querySelector('.kc-mais [data-ag="adiar"]'), editar: !!c.querySelector('.kc-mais [data-ag="abrir"]') }; });
  check(cart && cart.mais && cart.prim.length === 2 && cart.maisVis === false && cart.adiar && cart.editar, larg + ': cartão = 1 botão principal + ⋯; Adiar e Editar ficam dentro' + (cart ? ' (' + cart.prim.join('|') + ')' : ' — sem cartão'));
  await page.evaluate(() => [...document.querySelectorAll('.ag-quadro .ag-kc')].find(x => /EN contestação/.test(x.textContent)).querySelector('.kc-mm').click()); await page.waitForTimeout(250);
  check(await page.evaluate(() => { const c = [...document.querySelectorAll('.ag-quadro .ag-kc')].find(x => /EN contestação/.test(x.textContent)); return !!c.querySelector('.kc-mais').offsetParent && c.querySelector('.kc-mm').getAttribute('aria-expanded') === 'true'; }), larg + ': tocar no ⋯ mostra Adiar/Editar');
  await foto('quadro-mais');
  check(!(await page.evaluate(() => document.getElementById('overlayAgDet') && document.getElementById('overlayAgDet').classList.contains('show'))), larg + ': tocar no ⋯ não abre a ficha');
  check(await page.evaluate(() => !!document.querySelector('#agModo') && !!document.querySelector('.pb-seg-lin .info-btn')) && !(await q('.ag-dica')), larg + ': a dica de arrastar virou "i" ao lado de Por urgência | Por situação');
  /* --- sem erros de largura --- */
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), larg + ': sem rolagem horizontal da página');
  /* --- título some ao sair da Agenda --- */
  await page.evaluate(() => document.querySelector('#drawer [data-tab="financeiro"]').click()); await page.waitForTimeout(900);
  check(!(await vis('#esTitulo')), larg + ': o seletor do título não aparece fora das listas (Finanças)');
  await page.context().close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ' — ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nOK'); process.exit(falhas ? 1 : 0);
