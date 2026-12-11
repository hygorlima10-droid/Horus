// Auditoria das telas de Revisões, Conversas e Próximos passos (folhas e fichas): sobreposição, botão coberto, botão pequeno, texto cortado, estilo dos botões.
// Grupo 'peticoes' (porta 8818):  PRINTS=<pasta> node test/rodar.mjs auditoria-equipe   → relatório em <pasta>/auditoria.json
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8818', TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', bruno: 'tok-adv-bruno-000000000000000000000003', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b, bruto) => { const h = { cookie: 'sessao=' + TOK[n] }; if (!bruto) h['content-type'] = 'application/json'; const x = await fetch(B + p, { method: m, headers: h, body: bruto ? bruto : (b !== undefined ? JSON.stringify(b) : undefined) }); let j = null; try { j = await x.json(); } catch (e) {} return { s: x.status, j }; };
const dono = quem('dono'), ana = quem('ana'), bruno = quem('bruno'), caio = quem('caio');
const docx = (t) => Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.from(t)]);
const ids = (await dono('GET', '/api/peticoes/revisores')).j.revisores, aId = ids.find((r) => r.nome.startsWith('Ana')).id, bId = ids.find((r) => r.nome.startsWith('Bruno')).id;
const P1 = '0000001-11.2024.8.09.0001';

// ---- dados de exemplo
const cc = await dono('POST', '/api/db/casos', { tipo: 'inicial', cliente: 'Cliente Um', nomeAcao: 'Cobrança', status: 'pendente', numeroProcesso: P1, advogados: [{ oab: '11111/GO', nome: 'Ana' }] }); const CID = cc.j.id;
let r = await ana('POST', '/api/peticoes/enviar/' + CID + '?nome=Inicial%20Cliente%20Um.docx&revisor=' + bId + '&prazo=2026-12-20&recado=Conferir%20o%20pedido%20de%20tutela', undefined, docx('i1'));
await bruno('POST', '/api/peticoes/' + r.j.peticao.id + '/comentar', { texto: 'Falta o valor da causa.' });
await caio('POST', '/api/peticoes/enviar/nova-peca?processo=00000011120248090001&numero=' + P1 + '&cliente=Cliente%20Um&tipoPeca=Agravo%20de%20instrumento&nome=Agravo.docx&revisor=' + aId, undefined, docx('ag'));
await ana('POST', '/api/db/proximosPassos', { processo: P1, partes: 'Um x Alguem', titulo: 'Pedir penhora online de contas via SISBAJUD', prazo: '2026-12-20', detalhe: 'Usar o valor atualizado do débito.', status: 'a_conferir', medida: 'SISBAJUD' });
await caio('POST', '/api/db/proximosPassos', { processo: P1, partes: 'Um x Alguem', titulo: 'Juntar substabelecimento', prazo: '', detalhe: '', status: 'a_conferir' });
const rp = await ana('POST', '/api/conversa/msg', { tipo: 'processo', ref: '00000011120248090001', txt: 'Vamos pedir penhora online.' });
await caio('POST', '/api/conversa/msg', { tipo: 'processo', ref: '00000011120248090001', txt: 'Ok, separo o cálculo e o extrato.' });
await ana('POST', '/api/conversa/decisao', { id: rp.j.conversa.id, msg: rp.j.conversa.msgs[0].id, marcar: true });
await ana('POST', '/api/conversa/msg', { tipo: 'rev', ref: CID, txt: 'Revisor, pode olhar o valor da causa?' });

for (let i = 0; i < 8; i++) await dono('POST', '/api/db/processos', { numero: '55' + String(i).padStart(5, '0') + '-20.2026.8.09.0123', partes: i % 2 ? 'BANCO DA AMAZONIA SA, BANCO DO BRASIL SA, BANCO SANTANDER (BRASIL) S.A. e mais 1' : 'BANCO BRADESCO SA x MAURO CESAR ANTONIO DA SILVA FERREIRA MESSIAS', clienteIds: [], honorarios: 'sem', arquivado: false, origem: 'manual', criadoEm: new Date().toISOString() });

// ---- instrumentos
const AUDIT = `(rootSel) => {
  const root = document.querySelector(rootSel); if (!root) return { erro: 'sem raiz ' + rootSel };
  const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
  const nome = (e) => ((e.getAttribute('data-pp') || e.getAttribute('data-cv') || e.getAttribute('data-rw') || e.getAttribute('data-pta') || e.getAttribute('data-pbd') || e.id || String(e.className).split(' ')[0] || e.tagName) + ':' + String(e.textContent || e.placeholder || '').trim().replace(/\\s+/g, ' ').slice(0, 24));
  const vw = innerWidth, vh = innerHeight, out = { sobraH: document.documentElement.scrollWidth - vw, pequenos: [], sobrepostos: [], cobertos: [], cortados: [], fora: [], vazando: [], estilos: [] };
  const rodar = () => {
    const todos = [...root.querySelectorAll('button,a[href],input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]),select,textarea')].filter(vis);
    const ponto = (e) => { const r = e.getBoundingClientRect(); const x = Math.min(Math.max(r.left + r.width / 2, 0), vw - 1), y = Math.min(Math.max(r.top + r.height / 2, 0), vh - 1); return document.elementFromPoint(x, y); };
    const ok = (e, t) => t && (e === t || e.contains(t) || t.contains(e) || (e.closest('label') && e.closest('label').contains(t)));
    const els = [], rs = [];
    todos.forEach((e) => { const r = e.getBoundingClientRect(), n = nome(e);
      if ((r.right > vw + 1 || r.left < -1) && !out.fora.includes(n) && !e.closest('[class*=abas],[id$=Abas],.md-barra')) out.fora.push(n);
      if (r.bottom < 0 || r.top > vh) return;
      const t = ponto(e);
      if (!ok(e, t)) { if (t && !t.closest('.modal-head') && !out.cobertos.some((x) => x[0] === n)) out.cobertos.push([n, String(t.id || t.className || t.tagName).slice(0, 30)]); return; }   // coberto pelo cabeçalho fixo = rolado para baixo dele (normal)
      els.push(e); rs.push(r);
    });
    els.forEach((e, i) => { const r = rs[i], n = nome(e);
      if ((r.height < 36 || (e.tagName === 'BUTTON' && r.width < 32)) && !out.pequenos.some((x) => x[0] === n)) out.pequenos.push([n, Math.round(r.width), Math.round(r.height)]);
      if (e.tagName === 'BUTTON' && e.scrollHeight > e.clientHeight + 2 && !out.vazando.includes(n)) out.vazando.push(n);   // o texto passa da borda do botão (cartão espremido por outro)
      if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible' && !out.cortados.includes(n)) out.cortados.push(n);
      if (e.tagName === 'BUTTON') { const cs = getComputedStyle(e); out.estilos.push({ k: String(e.className).split(' ').filter(Boolean).slice(0, 2).join('.') || 'button', h: Math.round(r.height), raio: cs.borderRadius, fonte: cs.fontSize, peso: cs.fontWeight, fundo: cs.backgroundColor }); }
    });
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = rs[i], b = rs[j]; if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 3 && h > 3) { const k = nome(els[i]) + ' × ' + nome(els[j]); if (!out.sobrepostos.includes(k)) out.sobrepostos.push(k); }
    }
  };
  rodar();
  const rolam = [root, ...root.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 8 && /(auto|scroll)/.test(getComputedStyle(e).overflowY));
  rolam.forEach((e) => { e.scrollTop = e.scrollHeight; }); if (rolam.length) rodar(); rolam.forEach((e) => { e.scrollTop = 0; });
  return out;
}`;
const br = await chromium.launch(); const PR = process.env.PRINTS || ''; const relatorio = [];
async function abrir(q, larg) { const ctx = await br.newContext({ viewport: { width: larg, height: larg < 600 ? 844 : 900 } }); await ctx.addCookies([{ name: 'sessao', value: TOK[q], url: B }]); const page = await ctx.newPage(); page.erros = []; page.on('pageerror', (e) => page.erros.push(String(e.message || e).slice(0, 180))); await page.goto(B + '/'); await page.waitForSelector('#drawer [data-tab="revisoes"]', { state: 'attached', timeout: 20000 }); await page.waitForTimeout(1800); return page; }
const tela = async (p, quem, larg, nome, raiz) => {
  await p.waitForTimeout(700);
  const a = await p.evaluate(`(${AUDIT})(${JSON.stringify(raiz)})`);
  if (PR) await p.screenshot({ path: PR + '/' + nome + '-' + quem + '-' + larg + '.png' });
  relatorio.push({ nome, quem, larg, raiz, ...a });
  const ruim = (a.sobraH > 1 ? 1 : 0) + (a.sobrepostos || []).length + (a.cobertos || []).length + (a.fora || []).length + (a.cortados || []).length + (a.vazando || []).length;
  if ((a.vazando || []).length) check(false, nome + ' · ' + quem + ' · ' + larg + 'px: texto passa da borda do botão: ' + a.vazando.join(' | '));
  console.log('  ' + (ruim ? 'ACHADO ' : 'ok     ') + nome + ' · ' + quem + ' · ' + larg + 'px' + (a.erro ? ' · ' + a.erro : '') + (a.sobraH > 1 ? ' · rolagem lateral ' + a.sobraH : '') + ((a.sobrepostos || []).length ? ' · sobrepostos: ' + a.sobrepostos.join(' | ') : '') + ((a.cobertos || []).length ? ' · cobertos: ' + a.cobertos.map((x) => x.join('→')).join(' | ') : '') + ((a.fora || []).length ? ' · fora: ' + a.fora.join(' | ') : '') + ((a.cortados || []).length ? ' · cortados: ' + a.cortados.join(' | ') : '') + ((a.pequenos || []).length ? ' · pequenos: ' + a.pequenos.map((x) => x.join(' ')).join(' | ') : ''));
};
const fecha = (p) => p.evaluate(() => document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')));
const clicaTab = (p, t) => p.evaluate((x) => document.querySelector('#drawer [data-tab="' + x + '"]').click(), t);

for (const larg of [1280, 390]) {
  console.log('\n— ' + larg + ' px');
  // advogada Ana
  const a = await abrir('ana', larg);
  await clicaTab(a, 'revisoes'); await a.waitForSelector('#rwWrap .rw-card', { timeout: 8000 });
  await tela(a, 'ana', larg, 'revisoes-lista', '#rwWrap');
  await a.click('[data-rw="filtro"][data-v="andamento"]'); await tela(a, 'ana', larg, 'revisoes-andamento', '#rwWrap');
  await a.click('[data-rw="nova"]'); await a.waitForSelector('#overlayRwNova.show [data-rw="pick"]', { timeout: 6000 }); await tela(a, 'ana', larg, 'revisoes-escolher-inicial', '#overlayRwNova');
  await a.click('#overlayRwNova [data-rw="pmodo"][data-v="peca"]'); await a.waitForSelector('#overlayRwNova [data-rw="pickproc"]', { timeout: 6000 }); await tela(a, 'ana', larg, 'revisoes-escolher-processo', '#overlayRwNova'); await fecha(a);
  await a.click('[data-rw="filtro"][data-v="comigo"]'); await a.locator('#rwCorpo .rw-card', { hasText: 'Agravo' }).locator('[data-rw="abrir"]').first().click(); await a.waitForSelector('#overlayPet.show .pt-cab', { timeout: 6000 }); await tela(a, 'ana', larg, 'folha-peca-avulsa-revisor', '#overlayPet'); await fecha(a);
  await a.locator('#rwCorpo .rw-card').first().locator('[data-cv="abrir"][data-t="rev"]').first().click().catch(() => {});
  await a.waitForTimeout(600); if (await a.locator('#overlayCv.show').count()) { await tela(a, 'ana', larg, 'conversa-da-revisao', '#overlayCv'); } await fecha(a);
  // Conversas
  await clicaTab(a, 'conversas'); await a.waitForSelector('#cvtLista .cvt-li', { timeout: 8000 }); await tela(a, 'ana', larg, 'conversas-lista', '#cvTab, #cvtLista');
  await a.locator('#cvtLista .cvt-li', { hasText: 'Um x Alguem' }).first().click().catch(() => a.locator('#cvtLista .cvt-li').first().click()); await a.waitForTimeout(600); await tela(a, 'ana', larg, 'conversas-aberta', 'body > #drawer ~ * , #cvPainel');
  if (larg < 600) {   // celular: rolando até o fim, o campo de mensagem e o Enviar não podem ficar atrás da barra de baixo
    await a.evaluate(() => { const els = [document.scrollingElement, ...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 20 && /(auto|scroll|visible)/.test(getComputedStyle(e).overflowY)); els.forEach((e) => { e.scrollTop = e.scrollHeight; }); });
    await a.waitForTimeout(500);
    const m = await a.evaluate(() => { const e = document.querySelector('#cvPainel [data-cv="enviar"]') || document.querySelector('[data-cv="enviar"]'), bt = document.querySelector('.btbar'); if (!e || !bt) return null; const r = e.getBoundingClientRect(), b = bt.getBoundingClientRect(); return { enviarBottom: Math.round(r.bottom), barraTop: Math.round(b.top), vh: innerHeight }; });
    if (PR) await a.screenshot({ path: PR + '/conversas-aberta-fim-ana-' + larg + '.png' });
    check(!m || m.enviarBottom <= m.barraTop + 1, 'celular: o botão Enviar da conversa (aba Conversas) fica acima da barra de baixo ao rolar até o fim ' + JSON.stringify(m));
    await a.evaluate(() => window.scrollTo(0, 0));
  }
  // botão flutuante
  await clicaTab(a, 'inicio'); await a.waitForTimeout(500);
  if (await a.locator('#cvFabBtn').count()) { await a.click('#cvFabBtn'); await a.waitForTimeout(800); const raizF = await a.evaluate(() => { const e = document.querySelector('#cvFabBtn').parentElement; const p = [...document.querySelectorAll('[id^=cvF]')].filter((x) => x.id !== 'cvFabBtn' && x.getBoundingClientRect().height > 100)[0]; return p ? '#' + p.id : ''; }); if (raizF) await tela(a, 'ana', larg, 'conversa-flutuante', raizF); const fe = a.locator('[data-cv="ffechar"]').first(); if (await fe.count()) await fe.click().catch(() => {}); await a.waitForTimeout(400); await fecha(a); }
  // Próximos passos
  await clicaTab(a, 'passos'); await a.waitForSelector('#ppWrap .pp-card, #ppWrap .pp-c', { timeout: 8000 }).catch(() => {}); await tela(a, 'ana', larg, 'passos-lista', '#ppWrap');
  await a.click('#ppWrap [data-pp="novo"]'); await a.waitForSelector('#overlayPpNovo.show .pp-prontos', { timeout: 6000 }); await tela(a, 'ana', larg, 'passos-novo', '#overlayPpNovo'); await fecha(a);
  const aj = a.locator('#ppWrap [data-pp="ajustar"]').first(); if (await aj.count()) { await aj.click(); await a.waitForSelector('#overlayPpNota.show', { timeout: 4000 }).catch(() => {}); await tela(a, 'ana', larg, 'passos-nota-ajustar', '#overlayPpNota'); await fecha(a); }
  // ficha do processo: Passos e Conversa
  await clicaTab(a, 'processos'); await a.evaluate(() => { const b = document.querySelector('#bodyProcessos [data-pr="sub"][data-v="lista"]'); if (b) b.click(); });
  await a.waitForSelector('[data-pr="abrir"][data-n="00000011120248090001"]', { timeout: 10000 }); await a.click('[data-pr="abrir"][data-n="00000011120248090001"]'); await a.waitForSelector('#prAbas [data-v="passos"]', { timeout: 8000 });
  await a.click('#prAbas [data-v="passos"]'); await tela(a, 'ana', larg, 'ficha-aba-passos', '#overlayPr');
  await a.click('#prAbas [data-v="conv"]'); await tela(a, 'ana', larg, 'ficha-aba-conversa', '#overlayPr');
  await a.click('.prp[data-prp="conv"] [data-cv="abrir"][data-t="processo"]'); await a.waitForSelector('#overlayCv.show #cvMsgs .cv-m', { timeout: 6000 }); await tela(a, 'ana', larg, 'conversa-do-processo-sobre-ficha', '#overlayCv');
  check(a.erros.length === 0, 'sem erros de script (ana, ' + larg + '): ' + a.erros.join(' | '));
  // estagiária Caio
  const c = await abrir('caio', larg);
  await clicaTab(c, 'passos'); await c.waitForTimeout(800); await tela(c, 'caio', larg, 'passos-lista', '#ppWrap');
  await clicaTab(c, 'revisoes'); await c.waitForSelector('#rwWrap .rw-wrap', { timeout: 8000 }); await tela(c, 'caio', larg, 'revisoes-lista', '#rwWrap');
  await c.click('[data-rw="filtro"][data-v="andamento"]'); await c.waitForTimeout(300);
  const ab = c.locator('#rwCorpo [data-rw="abrir"]').first(); if (await ab.count()) { await ab.click(); await c.waitForSelector('#overlayPet.show .pt-cab', { timeout: 6000 }); await tela(c, 'caio', larg, 'folha-peca-autor', '#overlayPet'); }
  check(c.erros.length === 0, 'sem erros de script (caio, ' + larg + '): ' + c.erros.join(' | '));
  // revisor Bruno: folha de revisão de uma Inicial
  const b = await abrir('bruno', larg);
  await clicaTab(b, 'revisoes'); await b.waitForSelector('#rwWrap .rw-card', { timeout: 8000 }); await b.locator('#rwCorpo .rw-card', { hasText: 'Cliente Um' }).locator('[data-rw="abrir"]').first().click(); await b.waitForSelector('#overlayPet.show [data-pta="aprovar"]', { timeout: 8000 }); await tela(b, 'bruno', larg, 'folha-inicial-revisor', '#overlayPet');
  // proprietário: lista de processos (nomes compridos) do formulário de passo e da escolha da revisão: nenhum cartão espremido nem texto por cima de outro
  const d = await abrir('dono', larg);
  await clicaTab(d, 'passos'); await d.waitForSelector('#ppWrap [data-pp="novo"]', { timeout: 8000 }); await d.click('#ppWrap [data-pp="novo"]'); await d.waitForSelector('#overlayPpNovo .pp-pick-i', { timeout: 8000 });
  await tela(d, 'dono', larg, 'passos-novo-lista-comprida', '#overlayPpNovo');
  const esp = await d.evaluate(() => [...document.querySelectorAll('#overlayPpNovo .pp-pick-i')].filter((e) => e.scrollHeight > e.clientHeight + 1).length);
  const n = await d.evaluate(() => document.querySelectorAll('#overlayPpNovo .pp-pick-i').length);
  check(n >= 8 && esp === 0, 'lista de processos do passo (' + larg + 'px): ' + n + ' cartões, nenhum com texto passando da borda (' + esp + ')');
  const sob = await d.evaluate(() => { const r = [...document.querySelectorAll('#overlayPpNovo .pp-pick-i')].map((e) => e.getBoundingClientRect()); let k = 0; for (let i = 1; i < r.length; i++) if (r[i].top < r[i - 1].bottom - 1) k++; return k; });
  check(sob === 0, 'lista de processos do passo (' + larg + 'px): um cartão não entra no outro (' + sob + ')');
  await fecha(d);
  check(d.erros.length === 0, 'sem erros de script (dono, ' + larg + '): ' + d.erros.join(' | '));
  await d.context().close();
  await a.context().close(); await c.context().close(); await b.context().close();
}
if (PR) fs.writeFileSync(PR + '/auditoria.json', JSON.stringify(relatorio, null, 1));
const k = {}; relatorio.forEach((t) => t.estilos.forEach((e) => { const ch = e.k + '|' + e.h + '|' + e.raio + '|' + e.fonte + '|' + e.peso; k[ch] = (k[ch] || 0) + 1; }));
console.log('\nESTILOS DE BOTÃO (classe|altura|raio|fonte|peso: quantas vezes)'); Object.entries(k).sort((x, y) => y[1] - x[1]).slice(0, 60).forEach(([a, n]) => console.log('  ' + n + ' × ' + a));
await br.close();
console.log(falhas ? '\nFALHARAM ' + falhas : '\nFim da auditoria'); process.exit(falhas ? 1 : 0);
