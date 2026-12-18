// Cartões/blocos que se sobrepõem no celular (390 px): Finanças › Resumo e Extratos › Cartão (Faturas lançadas). Dono, 15/12: no iPhone o 2º cartão cobria o 1º.
// Servidor do grupo 'leitor':  node test/rodar.mjs sobreposicao-telas
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8822', TOK = 'tok-dono-0000000000000000000000000001';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), mes = hoje.slice(0, 7), dia = (n) => mes + '-' + String(n).padStart(2, '0');
fs.writeFileSync('/tmp/sobrep-fatura_2099-01-01.csv', ['date,title,amount', `${dia(2)},Supermercado Central,"100,00"`, `${dia(3)},Farmacia Saude Total,"50,00"`, `${dia(4)},Uber *Trip,"30,00"`].join('\n'));
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
const p = await ctx.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\./, (r) => r.abort());
/* irmãos consecutivos (na ordem da tela) cujo 2º começa antes de o 1º terminar = cobrindo um ao outro */
const varrer = (raizSel) => p.evaluate((raizSel) => {
  const raiz = document.querySelector(raizSel), out = [];
  const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.position !== 'fixed' && cs.position !== 'absolute'; };
  const nome = (e) => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName) + ' "' + (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 22) + '"';
  for (const pai of [raiz, ...raiz.querySelectorAll('*')]) {
    const fl = [...pai.children].filter(vis); if (fl.length < 2) continue;
    const cs = getComputedStyle(pai); if (cs.display.includes('flex') && cs.flexDirection.startsWith('row') || cs.display.includes('grid')) continue;
    for (let i = 0; i < fl.length - 1; i++) { const a = fl[i].getBoundingClientRect(), b = fl[i + 1].getBoundingClientRect(); if (b.top < a.bottom - 2 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 20) out.push(nome(fl[i]) + ' × ' + nome(fl[i + 1]) + ' (' + Math.round(a.bottom - b.top) + ' px)');
      /* dois cartões (com borda e canto redondo) encostados, sem espaço entre eles: no celular parece que um cobre o outro */
      const ca = getComputedStyle(fl[i]), cb = getComputedStyle(fl[i + 1]), cartao = (c) => parseFloat(c.borderTopWidth) > 0 && parseFloat(c.borderTopLeftRadius) >= 8;
      if (cartao(ca) && cartao(cb) && b.top - a.bottom < 6 && b.top - a.bottom > -3 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 20) out.push('colados: ' + nome(fl[i]) + ' e ' + nome(fl[i + 1]) + ' (' + Math.round(b.top - a.bottom) + ' px de espaço)'); }
    /* conteúdo que escapa do próprio cartão (altura menor que o conteúdo, sem rolagem) */
    if ((cs.overflowY === 'hidden' || cs.overflowY === 'clip') && pai.scrollHeight > pai.clientHeight + 4) out.push('conteúdo cortado em ' + nome(pai));
  }
  /* visão geral da tela: todos os cartões (borda + canto redondo), do alto para baixo; os que se encostam sem espaço, mesmo em caixas diferentes */
  const cart = [...raiz.querySelectorAll('*')].filter((e) => { if (!vis(e)) return false; const c = getComputedStyle(e); return parseFloat(c.borderTopWidth) > 0 && parseFloat(c.borderTopLeftRadius) >= 8 && e.getBoundingClientRect().height > 30; })
    .filter((e, _, t) => !t.some((o) => o !== e && o.contains(e) && getComputedStyle(o).display === 'block' && false)).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  for (let i = 0; i < cart.length; i++) for (let j = i + 1; j < cart.length; j++) {
    const a = cart[i], b = cart[j]; if (a.contains(b) || b.contains(a)) continue; const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    if (rb.top > ra.bottom + 6) break; if (rb.top >= ra.bottom - 3 && rb.top - ra.bottom < 6 && Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) > 40) { const k = 'colados: ' + nome(a) + ' e ' + nome(b); if (!out.some((x) => x === k || x.includes(nome(a)) && x.includes(nome(b)))) out.push(k + ' (' + Math.round(rb.top - ra.bottom) + ' px)'); }
  }
  return out;
}, raizSel);
await p.goto(B + '/'); await p.waitForTimeout(2500);
// Finanças › Resumo
await p.evaluate(() => document.querySelector('#drawer [data-tab="financeiro"], .btbar [data-tab="financeiro"], [data-tab="financeiro"]').click()); await p.waitForTimeout(1500);
const ent = await p.evaluate(() => !!document.querySelector('.fv-entenda'));
check(ent, 'Finanças › Resumo mostra "Entenda sua divisão mensal"');
if (process.env.DEBUG_SB) console.log('DEBUG ent', await p.evaluate(() => { const e = document.querySelector('.fv-entenda'), n = e && e.nextElementSibling, pr = e && e.previousElementSibling; const g = (x, y) => x && y ? Math.round(y.getBoundingClientRect().top - x.getBoundingClientRect().bottom) : null; const fg = document.getElementById('finGeral'), nx = fg.nextElementSibling; return JSON.stringify({ fg: nx && (nx.id + '.' + nx.className), gapFg: nx && Math.round(nx.getBoundingClientRect().top - fg.getBoundingClientRect().bottom), pai: e.parentElement.id + '.' + e.parentElement.className, prox: n && n.className, gapProx: g(e, n), ant: pr && pr.className, gapAnt: g(pr, e) }); }));
let sob = await varrer('#financeiroWrap, #tab-financeiro, #finGeral, main'); if (process.env.DEBUG_SB) console.log('DEBUG fin', sob);
check(await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('finGeral')).marginBottom) >= 10 && parseFloat(getComputedStyle(document.querySelector('.fv-entenda')).marginBottom) >= 10), 'Finanças › Resumo: o fim da visão geral ("Entenda sua divisão mensal") deixa espaço para o cartão seguinte');
check(sob.length === 0, 'Finanças › Resumo: nenhum cartão cobre ou encosta no outro (' + sob.slice(0, 3).join(' | ') + ')');
// Extratos › Cartão: lança 2 faturas e confere "Faturas lançadas"
await p.evaluate(() => document.querySelector('[data-tab="extratos"]').click()); await p.waitForTimeout(1200);
await p.evaluate(() => { document.getElementById('impArq').style.display = 'block'; });
await p.setInputFiles('#impArq', '/tmp/sobrep-fatura_2099-01-01.csv'); await p.waitForTimeout(3500);
await p.fill('#fatCartao input[type=date]', dia(20)); await p.dispatchEvent('#fatCartao input[type=date]', 'change'); await p.waitForTimeout(400);
await p.click('#fatCartao  [data-fat="paga"][data-v="nao"]'); await p.waitForTimeout(300); await p.click('#fatCartao  [data-fat="confirmar"]'); await p.waitForTimeout(2200);
// 2º cartão em "Faturas lançadas": copia o primeiro (só o espaçamento entre cartões importa aqui)
await p.evaluate(() => { const c = document.querySelector('#fatCartao .fat-ja'); if (c) c.after(c.cloneNode(true)); });
check(await p.evaluate(() => document.querySelectorAll('#fatCartao .fat-ja').length === 2), 'há dois cartões em "Faturas lançadas"');
sob = await varrer('#fatCartao'); if (process.env.DEBUG_SB) console.log('DEBUG fat', sob);
check(sob.length === 0, 'Extratos › Cartão: nenhum cartão cobre ou encosta no outro (' + sob.slice(0, 3).join(' | ') + ')');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
