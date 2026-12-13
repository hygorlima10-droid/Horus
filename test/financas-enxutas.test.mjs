// Finanças enxutas (M3 do minimalismo): Visão geral com "Mais indicadores", legendas viram "i" (Visão geral, Orçamento, PJ/PF, Extratos, Obra) + guarda do limite de legendas.  Use: node test/rodar.mjs financas-enxutas  (PRINTS=<pasta> tira fotos)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123', PR = process.env.PRINTS || '';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch(); const erros = [];
const LIM = 30;   // palavras de legenda fixa por tela (o resto tem de estar atrás de um "i")
for (const larg of [1280, 390]) {
  const page = await (await br.newContext({ viewport: { width: larg, height: larg < 600 ? 844 : 900 }, hasTouch: larg < 600 })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  const foto = async (n) => { if (PR) await page.screenshot({ path: PR + '/fin-' + n + '-' + larg + '.png' }); };
  const aba = async (t) => { await page.evaluate((t) => document.querySelector('#drawer [data-tab="' + t + '"]').click(), t); await page.waitForTimeout(1000); };
  const MAIS = { 'Orçamento': 'orcamento', 'Patrimônio': 'patrimonio', 'Análises': 'analises' };   // proposta B: essas telas ficam dentro de "Mais"
  const sub = async (nome) => { if (MAIS[nome]) { await page.evaluate((n) => window.__horusTeste.mfIr(n), MAIS[nome]); await page.waitForTimeout(900); return; } await page.evaluate((n) => { const b = [...document.querySelectorAll('.md-abas button')].filter(x => x.offsetParent && x.textContent.trim().startsWith(n))[0]; if (b) b.click(); }, nome); await page.waitForTimeout(900); };
  const vis = (s) => page.evaluate((s) => [...document.querySelectorAll(s)].some(e => e.offsetParent), s);
  const palavras = () => page.evaluate(() => { const raiz = document.getElementById('bodyFinanceiro') && document.getElementById('bodyFinanceiro').offsetParent ? document.getElementById('bodyFinanceiro') : document.querySelector('main') || document.body; return [...raiz.querySelectorAll('.saldo-data,.parcela-sum,.fp-nota,.an-sem-nota')].filter(e => e.offsetParent && !e.closest('button,.info-bolha') && e.getBoundingClientRect().height > 2).map(e => (e.innerText || '').trim()).filter(Boolean).join(' ').split(/\s+/).filter(Boolean).length; });
  await aba('financeiro');
  /* --- Visão geral --- */
  await sub('Visão geral'); await foto('visao');
  check(await vis('.mf-mais-b') && !(await page.evaluate(() => [...document.querySelectorAll('#bodyFinanceiro .md-kpi')].some(k => k.offsetParent && /Reserva de emerg/i.test(k.textContent)))), larg + ': Visão geral — Reserva e Recebido começam recolhidos em "Mais indicadores"');
  await page.click('.mf-mais-b'); await page.waitForTimeout(400); await foto('visao-mais');
  check(await page.evaluate(() => { const t = [...document.querySelectorAll('#bodyFinanceiro .md-kpi')].filter(k => k.offsetParent).map(k => k.textContent); return t.some(x => /Reserva de emerg/i.test(x)) && t.some(x => /Recebido/i.test(x)); }), larg + ': ao abrir, Reserva de emergência e Recebido aparecem (nada foi retirado)');
  await page.click('.mf-mais-b'); await page.waitForTimeout(300);
  check(!(await page.evaluate(() => [...document.querySelectorAll('#bodyFinanceiro .md-kpi')].some(k => k.offsetParent && /Reserva de emerg/i.test(k.textContent)))), larg + ': fecha de novo');
  check(await page.evaluate(() => [...document.querySelectorAll('#bodyFinanceiro .md-card .info-btn')].filter(b => b.offsetParent).length) >= 3, larg + ': Visão geral — explicações dos gráficos e cartões viraram "i"');
  check(!/Toque num mês para ver os valores|Tracejado = previsão|Toque numa categoria/.test(await page.evaluate(() => document.getElementById('bodyFinanceiro').innerText)), larg + ': as legendas dos 3 gráficos não ficam mais na tela');
  const i0 = await page.evaluate(() => { const b = [...document.querySelectorAll('#bodyFinanceiro .md-kpi .info-btn')].filter(x => x.offsetParent)[0]; if (!b) return null; b.click(); return true; }); await page.waitForTimeout(300);
  const dbg = [i0, await page.evaluate(() => !!document.querySelector('.info-bolha')), await vis('.mf-topo')];
  check(i0 && await page.evaluate(() => !!document.querySelector('.info-bolha')) && await vis('.mf-topo'), larg + ' (' + dbg.join(',') + '): tocar no "i" de um cartão abre a bolha e NÃO navega para outra tela');
  await page.keyboard.press('Escape');
  check(await palavras() <= LIM, larg + ': Visão geral — legendas fixas ≤ ' + LIM + ' palavras (' + await palavras() + ')');
  /* --- Orçamento --- */
  await sub('Orçamento'); await foto('orcamento');
  check(!/Como funciona/.test(await page.evaluate(() => document.getElementById('bodyFinanceiro').innerText)) && !/Toque numa categoria para ver/.test(await page.evaluate(() => document.getElementById('bodyFinanceiro').innerText)), larg + ': Orçamento — o bloco "Como funciona" e a dica saíram da tela');
  const ob = await page.evaluate(() => { const b = [...document.querySelectorAll('#bodyFinanceiro .an-tit .info-btn')].filter(x => x.offsetParent)[0]; if (!b) return 0; b.click(); const n = document.querySelectorAll('.info-bolha li').length; return n; });
  check(ob === 4, larg + ': Orçamento — o "i" ao lado do título abre os 4 itens do "Como funciona" (' + ob + ')'); await page.keyboard.press('Escape');
  check(await palavras() <= LIM, larg + ': Orçamento — legendas fixas ≤ ' + LIM + ' (' + await palavras() + ')');
  /* --- PJ e PF --- */
  for (const n of ['PJ', 'PF', 'Divisão do mês', 'Despesas', 'Patrimônio', 'Análises']) { await sub(n); if (n === 'PJ') await foto('pj'); check(await palavras() <= LIM, larg + ': ' + n + ' — legendas fixas ≤ ' + LIM + ' (' + await palavras() + ')'); }
  await sub('PJ'); check(await page.evaluate(() => document.querySelectorAll('#bodyFinanceiro .fp-proj .info-btn').length) >= 1 && !/O que ainda vai entrar/.test(await page.evaluate(() => [...document.querySelectorAll('#bodyFinanceiro .fp-proj .saldo-data')].filter(e => e.offsetParent && e.getBoundingClientRect().height > 2).map(e => e.innerText).join(' '))), larg + ': PJ — a explicação da projeção ficou atrás do "i" no título da caixa tracejada');
  /* --- Extratos e Obra --- */
  await aba('extratos'); await foto('extratos');
  check(await page.evaluate(() => document.querySelectorAll('.ext-topo-tit .info-btn').length) === 1 && !/Envie extratos, boletos e comprovantes/.test(await page.evaluate(() => document.body.innerText)), larg + ': Extratos — o parágrafo de "Documentos do banco" virou "i"');
  check(await page.evaluate(() => { const b = document.querySelector('.ext-topo-tit .info-btn'); b.click(); return /OFX/.test((document.querySelector('.info-bolha') || {}).innerText || ''); }), larg + ': Extratos — o "i" mostra o texto original'); await page.keyboard.press('Escape');
  await aba('obra'); await foto('obra');
  check(await page.evaluate(() => !/Acompanhe o orçamento por etapas/.test(document.getElementById('bodyObra') ? document.getElementById('bodyObra').innerText : '') ), larg + ': Obra — a descrição fixa saiu da tela (ou a obra já existe)');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), larg + ': sem rolagem horizontal');
  await page.context().close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ' — ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nOK'); process.exit(falhas ? 1 : 0);
