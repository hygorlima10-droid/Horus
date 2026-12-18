// Parte 1 da auditoria (14/12): o mesmo prazo cai no mesmo lugar no Início (Prazos processuais), Resumo, Lista e Quadro por urgência (regra única: escopo + dia de agir).
// Use: node test/rodar.mjs agenda-coerencia
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.93' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const dia = n => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10), agora = new Date().toISOString();
for (const d of (await f('GET', '/api/db/agenda')).j.docs || []) if (/^CO /.test((d.data || {}).titulo || '')) await f('DELETE', '/api/db/agenda/' + d.id);
const base = { cliente: 'Cliente CO', processo: '', situacao: 'afazer', concluido: false, criadoEm: agora };
await f('POST', '/api/db/agenda', { ...base, tipo: 'prazo', titulo: 'CO trabalho vencido', data: dia(6), trabalhar: dia(-1) });   // fatal adiante, trabalhar já passou: ATRASADO
await f('POST', '/api/db/agenda', { ...base, tipo: 'prazo', titulo: 'CO trabalho hoje', data: dia(4), trabalhar: dia(0) });       // trabalhar hoje: HOJE
await f('POST', '/api/db/agenda', { ...base, tipo: 'audiencia', titulo: 'CO audiencia passada', data: dia(-1), hora: '10:00' }); // audiência passada: ATRASADO
await f('POST', '/api/db/agenda', { ...base, tipo: 'prazo', titulo: 'CO longe', data: dia(40), trabalhar: dia(38) });             // só mais adiante
const br = await chromium.launch(); const erros = [];
for (const larg of [1280, 390]) {
  const page = await (await br.newContext({ viewport: { width: larg, height: larg < 600 ? 844 : 900 }, timezoneId: 'America/Sao_Paulo', hasTouch: larg < 600 })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  /* referência = o filtro "Atrasados" da Lista (usa a regra única) */
  await page.evaluate(() => document.querySelector('#drawer [data-tab="agenda"]').click()); await page.waitForTimeout(1000);
  await page.evaluate(() => document.querySelector('[data-ag="vista"][data-v="lista"]').click()); await page.waitForTimeout(800);
  const chipAtr = await page.evaluate(() => { const b = document.querySelector('[data-ag="rap"][data-v="atr"]'); return b ? b.innerText.replace(/\s+/g, ' ').trim() : ''; });
  const NA = Number((chipAtr.match(/(\d+)$/) || [0, -1])[1]);
  check(NA >= 2 && /^Atrasados \d+$/.test(chipAtr), larg + ': Lista — filtro "Atrasados" com número separado por espaço (' + chipAtr + ')');
  const lista = await page.evaluate(() => document.getElementById('agCorpo').innerText);
  const faixaAtr = (lista.split(/Hoje ·/)[0] || '');
  check(/CO trabalho vencido/.test(faixaAtr) && /CO audiencia passada/.test(faixaAtr) && !/CO trabalho hoje/.test(faixaAtr), larg + ': Lista — faixa Atrasado tem o trabalho vencido e a audiência passada, não o de hoje');
  /* Início */
  await page.evaluate(() => { try { document.querySelector('#drawer [data-tab="inicio"]').click(); } catch (e) { } }); await page.waitForTimeout(1200);
  const ini = await page.evaluate(() => { const e = document.getElementById('inicioPrazos'); return e ? e.innerText : ''; });
  const m = ini.match(/(\d+) atrasados?/);
  check(!!m && Number(m[1]) === NA, larg + ': Início — "Prazos processuais" mostra ' + NA + ' atrasados, igual à regra única (' + (m ? m[1] : 'sem chip') + ')');
  check(/CO trabalho vencido/.test(ini) && /CO trabalho hoje/.test(ini) && !/CO longe/.test(ini), larg + ': Início — lista o atrasado por trabalho e o de hoje, e não o de daqui a 40 dias');
  /* Quadro por urgência */
  await page.evaluate(() => document.querySelector('#drawer [data-tab="agenda"]').click()); await page.waitForTimeout(1000);
  await page.evaluate(() => document.querySelector('[data-ag="vista"][data-v="quadro"]').click()); await page.waitForTimeout(800);
  const modo = await page.evaluate(() => { const b = document.querySelector('#agModo [data-v="urgencia"]'); if (b) b.click(); return !!b; }); await page.waitForTimeout(600);
  const col = await page.evaluate(() => { const o = {}; document.querySelectorAll('.ag-quadro [data-agcol]').forEach(c => { o[c.dataset.agcol] = c.innerText; }); return o; });
  check(modo && /CO trabalho vencido/.test(col.atrasado || '') && /CO audiencia passada/.test(col.atrasado || ''), larg + ': Quadro — "trabalho vencido" e a audiência passada estão em Atrasado' + (modo ? '' : ' (faltou o botão Por urgência)'));
  check(/CO trabalho hoje/.test(col.hoje || '') && !/CO trabalho hoje/.test(col.semana || ''), larg + ': Quadro — "trabalho hoje" está em Hoje, não em Esta semana');
  check(/CO longe/.test(col.adiante || '') && !/CO longe/.test((col.atrasado || '') + (col.hoje || '') + (col.semana || '')), larg + ': Quadro — o de 40 dias fica numa coluna futura');
  const nq = (col.atrasado || '').split('CO ').length - 1;
  check(nq >= 2, larg + ': Quadro — Atrasado tem os itens da regra única');
  await page.context().close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ' — ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nOK'); process.exit(falhas ? 1 : 0);
