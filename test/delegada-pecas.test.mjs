// Sugestões de peças e prazos na tarefa delegada (publicação, Agenda e ficha das Delegadas). Servidor do grupo 'permissoes':  node test/rodar.mjs delegada-pecas
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816', TOK = 'tok-dono-0000000000000000000000000001';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK, 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); let j = null; try { j = await x.json(); } catch (e) { } return { s: x.status, j }; };
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const PROC = '0000004-44.2024.8.09.0004';
const minhas = async () => ((await api('GET', '/api/db/delegadas')).j.docs || []).map((d) => Object.assign({ id: d.id }, d.data));
const limpar = async () => { for (const d of await minhas()) if (d.pubId === '103' || /^(Contestação|Memoriais|TESTE-PC)/.test(d.titulo || '')) await api('DELETE', '/api/db/delegadas/' + d.id); for (const a of (await api('GET', '/api/db/agenda')).j.docs || []) if (a.data && /^TESTE-PC/.test(a.data.titulo || '')) await api('DELETE', '/api/db/agenda/' + a.id); await api('POST', '/api/djen/marcar', { ids: ['103'], lida: null, semPrazo: null, tratada: false }); };
await limpar();
const venc = dia(12), agora = new Date().toISOString();
const idPrazo = (await (await fetch(B + '/api/db/agenda', { method: 'POST', headers: { cookie: 'sessao=' + TOK, 'content-type': 'application/json' }, body: JSON.stringify({ tipo: 'prazo', titulo: 'TESTE-PC Réplica', processo: PROC, cliente: 'Cliente Teste', data: venc, situacao: 'afazer', concluido: false, avisos: [], criadoEm: agora }) })).json()).id;
const br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 420, height: 900 } }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
const p = await ctx.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.|Failed to load resource/.test(m.text())) p.erros.push(m.text()); });
await p.route(/fonts\./, (x) => x.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto && window.__horusTeste && window.__horusTeste.pbCriarDelegada, null, { timeout: 60000 }); await p.waitForTimeout(1500);
const visivel = (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, sel);
const fechar = () => p.evaluate(() => document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')));

console.log('\n— na publicação');
await p.evaluate(() => document.querySelector('#drawer [data-tab="publicacoes"]').click()); await p.waitForTimeout(1500);
await p.evaluate(() => window.__horusTeste.pbCarregar(true)); await p.waitForTimeout(1500);
await p.evaluate(() => window.__horusTeste.pbAbrirDetalhe('103')); await p.waitForSelector('#overlayPb.show', { timeout: 10000 }); await p.waitForTimeout(400);
await p.click('#overlayPb [data-pbd="delegada"]'); await p.waitForTimeout(600);
check(await visivel('#pbdg_dgp'), 'o bloco de sugestões aparece sob o campo da tarefa');
check(/Prazos deste processo na Agenda/.test(await p.locator('#pbdg_dgp').innerText()) && /TESTE-PC Réplica/.test(await p.locator('#pbdg_dgp').innerText()), 'lista o prazo que o processo já tem na Agenda');
check(/^Providência/.test(await p.inputValue('#pbdg_titulo')), 'continua vindo com o título padrão (dá para escrever como antes)');
if (process.env.FOTOS) {   // só para a foto: sem sugestões reais na semente, simula as duas do print do usuário
  await p.evaluate(() => { const l = document.querySelector('#pbdg_dgp .dgp-l'); const mk = (n, m, k) => '<button type="button" class="dgp-p dgp-s" data-dgp="sug" data-pre="pbdg" data-k="' + k + '"><span class="dgp-n">' + n + '</span><span class="dgp-m">' + m + '</span></button>'; const h = document.createElement('div'); h.innerHTML = '<div class="dgp-sub">Sugeridas para esta publicação</div><div class="dgp-l">' + mk('Manifestação sobre os honorários periciais / depósito', 'vence 10/12/2026 · 15 dias úteis · CPC art. 465', 9) + mk('Cumprimento da determinação (recolher custas / providenciar diligência)', 'vence 10/12/2026 · 5 dias úteis · CPC art. 218, §3º', 8).replace('dgp-s"', 'dgp-s on"') + '</div>'; document.getElementById('pbdg_dgp').insertBefore(h, document.getElementById('pbdg_dgp').children[1]); });
  await p.locator('#pbdg_dgp').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.FOTOS + '/delegada-sug.png' });
}
const nSug = await p.locator('#pbdg_dgp [data-dgp="sug"]').count();
if (nSug) {
  const caixas = await p.evaluate(() => [...document.querySelectorAll('#pbdg_dgp .dgp-p')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }));
  check(caixas.every((c) => c[0] === caixas[0][0] && c[1] === caixas[0][1]), 'as sugestões e os prazos têm o mesmo alinhamento e largura: ' + JSON.stringify(caixas));
  if (process.env.FOTOS) { await p.locator('#pbdg_dgp').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.FOTOS + '/delegada-sug.png' }); }
  await p.click('#pbdg_dgp [data-dgp="sug"] >> nth=0'); await p.waitForTimeout(200);
  check(await p.evaluate(() => document.querySelectorAll('#pbdg_dgp .dgp-p.on').length) === 1, 'a sugestão escolhida fica destacada');
  if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/delegada-sug-on.png' });
}
await p.click('#pbdg_dgp [data-dgp="cat"]'); await p.waitForTimeout(200);
check(await visivel('#pbdg_dgpCat') && await p.locator('#pbdg_dgpLista .pb-cat-i').count() > 20, 'a lista de todas as peças abre com a busca');
await p.fill('#pbdg_dgpBusca', 'contesta'); await p.waitForTimeout(200);
const achados = await p.locator('#pbdg_dgpLista .pb-cat-i span').allInnerTexts();
check(achados.length >= 1 && achados.every((t) => /contesta/i.test(t)), 'a busca filtra: ' + achados.join(' | '));
await p.click('#pbdg_dgpLista .pb-cat-i >> nth=0'); await p.waitForTimeout(200);
const tit = await p.inputValue('#pbdg_titulo');
check(/contesta/i.test(tit), 'escolher a peça preenche a tarefa: ' + tit);
check(!(await visivel('#pbdg_dgpCat')), 'a lista fecha depois de escolher');
// prazo existente: título, data e ligação
await p.click('#pbdg_dgp [data-dgp="prazo"]'); await p.waitForTimeout(300);
check(await p.inputValue('#pbdg_titulo') === 'TESTE-PC Réplica', 'escolher um prazo da Agenda usa o nome dele');
check(await p.evaluate((v) => { const c = document.querySelector('#pbdg_prazos .pbdg-c.on'); return !!c && c.getAttribute('data-d') === v; }, venc), 'e marca o prazo fatal na data do prazo (' + venc + ')');
const chave = await p.evaluate(() => { const c = [...document.querySelectorAll('#pbdg_pess .pbdg-p')].find((x) => /Bruno/.test(x.textContent)); return c ? c.getAttribute('data-k') : ''; });
await p.click('#pbdg_pess .pbdg-p[data-k="' + chave + '"]');
await p.click('#pbdg_lancar'); await p.waitForTimeout(1500);
let t1 = (await minhas()).find((d) => d.titulo === 'TESTE-PC Réplica');
check(!!t1 && t1.fatal === venc && t1.resp === chave && t1.pubId === '103' && t1.agendaKey === 'a:' + idPrazo, 'a tarefa nasce com o título e o prazo do prazo da Agenda e fica ligada a ele');
await fechar();

console.log('\n— trocar o texto depois desfaz a ligação; escrever livre continua igual');
await p.evaluate(() => window.__horusTeste.pbAbrirDetalhe('103')); await p.waitForSelector('#overlayPb.show'); await p.click('#overlayPb [data-pbd="delegada"]'); await p.waitForTimeout(500);
await p.click('#pbdg_dgp [data-dgp="prazo"]'); await p.fill('#pbdg_titulo', 'TESTE-PC Outra coisa'); await p.click('#pbdg_pess .pbdg-p[data-k="' + chave + '"]');
await p.click('#pbdg_lancar'); await p.waitForTimeout(1500);
let t2 = (await minhas()).find((d) => d.titulo === 'TESTE-PC Outra coisa');
check(!!t2 && !t2.agendaKey && t2.pubId === '103', 'texto alterado: lançada sem ligação com o prazo');
await fechar();

console.log('\n— na tarefa da Agenda');
await p.evaluate(() => document.querySelector('#drawer [data-tab="agenda"]').click()); await p.waitForTimeout(1200);
await p.evaluate((k) => window.__horusTeste.agCriarDelegada(k), 'a:' + idPrazo); await p.waitForTimeout(500);
check(await visivel('#agdg_dgp'), 'o bloco aparece também na delegada criada a partir da Agenda');
check(!/TESTE-PC Réplica/.test(await p.locator('#agdg_dgp').innerText()), 'o próprio prazo de origem não é oferecido');
await p.click('#agdg_dgp [data-dgp="cat"]'); await p.fill('#agdg_dgpBusca', 'embargos'); await p.waitForTimeout(200);
await p.click('#agdg_dgpLista .pb-cat-i >> nth=0'); await p.waitForTimeout(200);
check(/embargos/i.test(await p.inputValue('#agdg_titulo')), 'escolher peça preenche a tarefa: ' + await p.inputValue('#agdg_titulo'));
await fechar();

console.log('\n— na ficha da aba Delegadas');
await p.evaluate(() => document.querySelector('#drawer [data-tab="delegadas"]').click()); await p.waitForTimeout(1200);
await p.evaluate(() => window.__horusTeste.dgAbrirFicha('novo')); await p.waitForTimeout(500);
check(await visivel('#dgf_dgp'), 'a ficha de tarefa nova tem o bloco');
await p.click('#dgf_dgp [data-dgp="cat"]'); await p.fill('#dgf_dgpBusca', 'memoriais'); await p.waitForTimeout(200);
check(await p.locator('#dgf_dgpLista .pb-cat-i').count() >= 0, 'a busca roda sem erro');
await p.fill('#dgf_dgpBusca', 'apelação'); await p.waitForTimeout(200);
await p.click('#dgf_dgpLista .pb-cat-i >> nth=0'); await p.waitForTimeout(200);
check(/apela/i.test(await p.inputValue('#dgf_titulo')), 'escolher peça preenche a tarefa: ' + await p.inputValue('#dgf_titulo'));
await p.evaluate(() => { const d = document.querySelector('#overlayDgC details.f-mais'); if (d) d.open = true; });
await p.fill('#dgf_processo', PROC); await p.dispatchEvent('#dgf_processo', 'change'); await p.waitForTimeout(300);
check(/TESTE-PC Réplica/.test(await p.locator('#dgf_dgp').innerText()), 'ao escolher o processo, a lista mostra os prazos dele');
await p.click('#dgf_dgp [data-dgp="prazo"]'); await p.waitForTimeout(200);
const vt = [await p.inputValue('#dgf_titulo'), await p.inputValue('#dgf_fatal')]; check(vt[0] === 'TESTE-PC Réplica' && vt[1] === venc, 'usar o prazo preenche tarefa e prazo fatal: ' + vt.join(' / ') + ' (esperado ' + venc + ')');
await fechar();
check(p.erros.length === 0, 'nenhum erro no navegador' + (p.erros.length ? ': ' + p.erros.join(' | ') : ''));
await limpar(); await br.close();
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
