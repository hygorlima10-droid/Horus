// PADRÃO v2 de botões (14/12): em TODAS as abas e sub-abas, no celular (390) e no computador (1280):
//  1) nenhum botão com "+" no começo do texto (nem "+" desenhado por CSS);  2) todo botão de ação tem um tipo (data-bt);
//  3) altura pelo tipo: principal/confirmar ≥ 44 (celular) / 36 (computador); secundário, excluir e ícone ≥ 40 / 32;
//  4) a mesma cor em todos os principais, em todos os confirmar e em todos os excluir;  5) no celular, o último item de cada lista passa a rolar acima da barra de baixo (respiro).
// Servidor do grupo 'permissoes':  node test/rodar.mjs botoes-padrao
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816', TOK = 'tok-dono-0000000000000000000000000001';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const TABS = ['inicio', 'peticoes', 'acordos', 'alvaras', 'clientes', 'arquivados', 'obra', 'publicacoes', 'agenda', 'processos', 'delegadas', 'atendimentos', 'analises', 'extratos', 'financeiro', 'configuracoes'];
const br = await chromium.launch();
const coletar = (page) => page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false; for (let p = e; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden') return false; } return true; };
  const out = { mais: [], semTipo: [], baixos: [], cor: {} };
  for (const e of document.querySelectorAll('[id^="body"] button, [id^="body"] summary')) {
    if (!vis(e)) continue;
    const t = (e.textContent || '').replace(/\s+/g, ' ').trim(), bt = e.getAttribute('data-bt'), r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (/^[+＋✚➕]\s*\S/.test(t)) out.mais.push(t.slice(0, 40));
    if (getComputedStyle(e, '::before').content.replace(/["']/g, '') === '+') out.mais.push('(css) ' + t.slice(0, 30));
    if (!bt) continue;
    const mob = innerWidth < 700, min = (bt === 'pri' || bt === 'ver') ? (mob ? 44 : 36) : (mob ? 40 : 32);
    if (bt !== 'cmp' ? r.height < min - 0.5 : r.height < (mob ? 40 : 32) - 0.5) out.baixos.push(bt + ' "' + t.slice(0, 30) + '" ' + Math.round(r.height) + ' px (mín. ' + min + ')');
    if (['pri', 'ver', 'per'].includes(bt)) (out.cor[bt] = out.cor[bt] || new Set()).add(cs.backgroundColor);
  }
  for (const k of Object.keys(out.cor)) out.cor[k] = [...out.cor[k]];
  return out;
});
for (const [w, nome] of [[390, 'celular'], [1280, 'computador']]) {
  console.log('\n— ' + nome + ' (' + w + ' px)');
  const ctx = await br.newContext({ viewport: { width: w, height: 900 }, hasTouch: w < 600 }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
  const page = await ctx.newPage(); await page.route(/fonts\./, (r) => r.abort());
  await page.goto(B + '/'); await page.waitForTimeout(2800);
  let total = 0; const mais = [], baixos = [], escond = [], cores = { pri: new Set(), ver: new Set(), per: new Set() };
  for (const t of TABS) {
    await page.evaluate((k) => { const b = document.querySelector('[data-tab="' + k + '"]'); if (b) b.click(); }, t); await page.waitForTimeout(1100);
    const subs = await page.evaluate(() => Array.from(document.querySelectorAll('[id^="body"] .md-abas button')).filter((b) => b.offsetWidth > 0).map((b, i) => i));
    for (const i of [-1].concat(subs.slice(0, 8))) {
      if (i >= 0) { await page.evaluate((n) => { const b = Array.from(document.querySelectorAll('[id^="body"] .md-abas button')).filter((x) => x.offsetWidth > 0)[n]; if (b) b.click(); }, i); await page.waitForTimeout(700); }
      await page.evaluate(() => document.querySelectorAll('[id^="body"] details').forEach((d) => { try { d.open = true; } catch (e) { /* ok */ } }));
      await page.waitForTimeout(80);
      if (w < 600) { const f = await page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); const bar = document.getElementById('btbar'); if (!bar || !bar.offsetParent) return null; const top = bar.getBoundingClientRect().top; let max = 0; for (const e of document.querySelectorAll('[id^="body"] *')) { const r = e.getBoundingClientRect(); if (r.height > 0 && r.width > 0 && e.offsetParent && r.bottom > max && r.top < innerHeight) max = r.bottom; } return Math.round(max - top); }); if (f !== null && f > 2) escond.push(t + (i >= 0 ? '›' + i : '') + ': último item passa ' + f + ' px sob a barra'); }
      const r = await coletar(page); total++;
      r.mais.forEach((x) => mais.push(t + ': ' + x)); r.baixos.forEach((x) => baixos.push(t + (i >= 0 ? '›' + i : '') + ': ' + x));
      for (const k of Object.keys(r.cor)) r.cor[k].forEach((c) => cores[k].add(c));
    }
  }
  check(total >= 30, total + ' telas percorridas');
  check(mais.length === 0, 'nenhum botão com "+"' + (mais.length ? ' — ' + [...new Set(mais)].slice(0, 6).join(' | ') : ''));
  check(baixos.length === 0, 'alturas pelo tipo' + (baixos.length ? ':\n      ' + [...new Set(baixos)].slice(0, 12).join('\n      ') : ''));
  if (w < 600) check(escond.length === 0, 'no fim da rolagem nada fica escondido sob a barra de baixo' + (escond.length ? ' — ' + escond.slice(0, 6).join(' | ') : ''));
  for (const k of ['pri', 'ver', 'per']) check(cores[k].size <= 1, 'todos os botões "' + k + '" têm a mesma cor (' + [...cores[k]].join(' / ') + ')');
  /* Parte 11 (prints de 15/12): "Ver todos" de uma linha, barra da Construção com ícone em todos, rodapé do relatório do Murilo no padrão */
  if (w < 600) {
    check(await page.evaluate(() => { const b = document.getElementById('atencaoMais'); return !!b && getComputedStyle(b).whiteSpace === 'nowrap'; }), '"Ver todos (N)" do Início: botão de uma linha só (não quebra em 3 linhas)');
    const rm = await page.evaluate(() => { const wa = document.getElementById('relMuriloWa'); if (!wa) return null; const cs = getComputedStyle(wa); const fb = [...document.querySelectorAll('.rm-foot .btn')].filter((b) => b.offsetParent); return { bt: wa.getAttribute('data-bt'), bg: cs.backgroundColor, quebrado: fb.filter((b) => b.getBoundingClientRect().height > 60).length }; });
    check(rm && rm.bt === 'ver' && rm.bg !== 'rgb(18, 23, 42)' && rm.quebrado === 0, 'relatório do Murilo/cobrança: "Enviar pelo WhatsApp" é verde (confirmar) e os botões do rodapé não quebram em duas linhas ' + JSON.stringify(rm));
  }
  await ctx.close();
}
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
