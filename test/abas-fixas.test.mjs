// Testa que as barras de sub-abas não mexem na vertical (defeito do iPhone: balançavam ao arrastar o dedo) e que, no celular, rolam só na horizontal,
// numa linha só, com a sub-aba ativa à vista. Grupo principal (porta 8812):  node test/rodar.mjs abas-fixas
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch();
async function varrer(ctx, nome, celular) {
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.route(/fonts\./, (x) => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  const barras = () => page.evaluate(() => [...document.querySelectorAll('.md-abas')].filter((e) => e.getClientRects().length).map((e) => { const cs = getComputedStyle(e), on = e.querySelector('button.on'), r = e.getBoundingClientRect(), o = on && on.getBoundingClientRect(); return { n: e.children.length, rola: e.scrollWidth > e.clientWidth + 1, vertical: cs.overflowY === 'auto' || cs.overflowY === 'scroll' || e.scrollHeight > e.clientHeight, linhas: new Set([...e.children].map((b) => Math.round(b.getBoundingClientRect().top))).size, ativaVisivel: !o || (o.left >= r.left - 1 && o.right <= r.right + 1) }; }));
  let vistas = 0, ruins = [];
  const alvos = [['financeiro', 'resumo'], ['financeiro', 'geral'], ['financeiro', 'pj'], ['financeiro', 'pf'], ['financeiro', 'despesas'], ['financeiro', 'patrimonio'], ['financeiro', 'orcamento'], ['obra'], ['extratos'], ['analises'], ['inicio'], ['peticoes'], ['acordos'], ['alvaras'], ['agenda'], ['processos'], ['publicacoes'], ['clientes']];
  for (const [tab, fin] of alvos) {
    await page.evaluate(([tab, fin]) => { const b = document.querySelector('#drawer [data-tab="' + tab + '"]' + (fin ? '[data-fin="' + fin + '"]' : '')) || document.querySelector('#drawer [data-tab="' + tab + '"]'); if (b) b.click(); }, [tab, fin]);
    await page.waitForTimeout(600);
    for (const b of await barras()) { vistas++; if (b.vertical || b.linhas !== 1 || !b.ativaVisivel) ruins.push(tab + (fin ? '/' + fin : '') + ' ' + JSON.stringify(b)); }
  }
  check(vistas > 10 && ruins.length === 0, nome + ': ' + vistas + ' barras de sub-abas conferidas: nenhuma mexe na vertical, todas numa linha só, com a sub-aba ativa à vista' + (ruins.length ? ' → ' + ruins.join(' | ') : ''));
  if (celular) {
    /* defesa do iPhone: se a tela visível passar da área da página (teclado que "ficou"), a barra de baixo e o botão + descem pela diferença */
    const medir = () => page.evaluate(() => { const b = document.getElementById('btbar').getBoundingClientRect(), f = document.getElementById('fabNew').getBoundingClientRect(); return { b: b.bottom, f: f.bottom, vis: getComputedStyle(document.getElementById('btbar')).display !== 'none' }; });
    const a0 = await medir(); await page.evaluate(() => document.documentElement.style.setProperty('--vv-folga', '80px')); const a1 = await medir(); await page.evaluate(() => document.documentElement.style.setProperty('--vv-folga', '0px')); const a2 = await medir();
    check(a0.vis && Math.round(a1.b - a0.b) === 80 && Math.round(a2.b - a0.b) === 0, nome + ': com a "folga" da tela do iPhone a barra de baixo desce pela diferença e volta ao normal (' + Math.round(a1.b - a0.b) + ' px)');
    await page.evaluate(() => document.querySelector('#drawer [data-tab="financeiro"][data-fin="resumo"]').click()); await page.waitForTimeout(600);
    const b = (await barras())[0]; check(b.n === 5 && !b.rola && b.linhas === 1, nome + ': as 5 abas do Financeiro (Resumo, Contas, Despesas, Entradas, Mais) cabem numa linha só, sem rolar (' + b.n + ')');
    /* a rolagem é só na horizontal: tentar mexer na vertical não move nada, e na horizontal a barra anda */
    const r = await page.evaluate(() => { const e = [...document.querySelectorAll('.md-abas')].find((x) => x.getClientRects().length); e.scrollTop = 25; e.scrollLeft = 120; return { st: e.scrollTop, sl: e.scrollLeft, sh: e.scrollHeight, ch: e.clientHeight }; });
    check(r.st === 0, nome + ': a barra não tem rolagem vertical (scrollTop ' + r.st + '; altura ' + r.sh + '/' + r.ch + ')');
    const ult = await page.evaluate(() => { const e = [...document.querySelectorAll('.md-abas')].find((x) => x.getClientRects().length); const b = e.querySelector('button:last-child'); b.click(); return b.textContent; }); await page.waitForTimeout(700);
    const vis = await barras(); check(vis[0].ativaVisivel, nome + ': ao escolher a última sub-aba (' + ult.trim() + '), a barra rola sozinha e ela fica à vista');
  }
  /* os ícones da barra de baixo são os mesmos do menu lateral (biblioteca nova, ic-lc-*) */
  const par = await page.evaluate(() => [...document.querySelectorAll('#btbar [data-tab]')].map((b) => { const t = b.getAttribute('data-tab'), ic = (b.querySelector('use') || {}).getAttribute ? b.querySelector('use').getAttribute('href') : '', d = document.querySelector('#drawer .dr-it[data-tab="' + t + '"]' + (t === 'financeiro' ? '[data-fin="geral"]' : '')), id = d && d.querySelector('use') ? d.querySelector('use').getAttribute('href') : ''; return { t, ic, id }; }));
  check(par.length >= 7 && par.every((x) => /^#ic-lc-/.test(x.ic) && x.ic === x.id), nome + ': os ícones da barra inferior são os mesmos do menu lateral' + (par.every((x) => x.ic === x.id) ? ' (' + par.length + ' itens)' : ' → ' + JSON.stringify(par.filter((x) => x.ic !== x.id))));
  check(erros.length === 0, nome + ': sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await page.close();
}
await varrer(await br.newContext({ ...devices['iPhone 13'] }), 'celular', true);
await varrer(await br.newContext({ viewport: { width: 1280, height: 900 } }), 'computador', false);
/* a tela não "treme": o app grava umas configurações logo ao abrir; quando o vigia de 15 s confere o servidor, isso NÃO pode virar "alguém mudou" e redesenhar o Início (a página dava um pulinho de alguns pixels). Mudança de verdade (de outro aparelho) continua redesenhando. */
{
  const ctx = await br.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage();
  await page.route(/fonts\./, (x) => x.abort());
  await page.addInitScript(() => {
    window.__pulos = []; window.__redes = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__pulos.push(e.value); }).observe({ type: 'layout-shift', buffered: true });
    const d = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    Object.defineProperty(Element.prototype, 'innerHTML', { set(v) { if (this.id === 'colunaFinanceiroPj') window.__redes++; d.set.call(this, v); }, get() { return d.get.call(this); }, configurable: true });
  });
  /* para o app regravar as duas configurações de abertura (como na 1ª vez de quem entra), apaga-as antes */
  { const lg = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.73' } }), c0 = lg.headers.get('set-cookie').split(';')[0];
    for (const k of ['vinculoIniciais', 'importacaoAuto']) await fetch(B + '/api/db/config/' + k, { method: 'DELETE', headers: { cookie: c0 } }); }
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(5000);
  await page.evaluate(() => { window.__pulos.length = 0; window.__redes = 0; });
  await page.waitForTimeout(17000);   /* passa pelo 1º vigia (15 s) */
  const q = await page.evaluate(() => ({ pulos: window.__pulos.length, redes: window.__redes }));
  check(q.pulos === 0 && q.redes === 0, 'computador: depois do vigia de 15 s a tela do Início não pulou nem foi redesenhada à toa (' + q.pulos + ' pulos, ' + q.redes + ' redesenhos)');
  const ck = (await ctx.cookies()).map((c) => c.name + '=' + c.value).join('; '), id = 'tremor-' + Date.now();
  await fetch(B + '/api/db/receitasManuais/' + id, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ descricao: 'TESTE de outro aparelho', valor: 10, coluna: 'pj', data: new Date().toISOString().slice(0, 10), criadoEm: new Date().toISOString() }) });
  await page.waitForTimeout(16500);
  check(await page.evaluate(() => window.__redes) > 0, 'computador: uma mudança de verdade (gravada por outro aparelho) continua redesenhando a tela no vigia seguinte');
  await fetch(B + '/api/db/receitasManuais/' + id, { method: 'DELETE', headers: { cookie: ck } });
  await ctx.close();
}


/* No Windows a barra de rolagem ocupa ~15 px: quando a página passa a rolar (ou deixa de rolar) o conteúdo anda de lado e a tela "treme" (18/12). O navegador de teste
   normal esconde a barra; este usa a barra de verdade. A largura útil da página tem de ser a mesma com e sem rolagem (reserva fixa da barra). */
{
  const brB = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--headless=new'] });
  const ctxB = await brB.newContext({ viewport: { width: 1440, height: 900 } }), pg = await ctxB.newPage();
  await pg.route(/fonts\./, (x) => x.abort());
  await pg.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await pg.goto(B + '/'); await pg.fill('input[name=senha]', SENHA); await pg.click('button[type=submit]'); await pg.waitForTimeout(3500);
  const larg = () => pg.evaluate(() => ({ w: document.documentElement.clientWidth, l: Math.round(document.getElementById('mnWrap').getBoundingClientRect().left), barra: window.innerWidth - document.documentElement.clientWidth }));
  await pg.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await pg.waitForTimeout(1200);
  const a = await larg();
  await pg.evaluate(() => { const d = document.createElement('div'); d.id = '__alto'; d.style.cssText = 'height:3000px'; document.body.appendChild(d); }); await pg.waitForTimeout(300);
  const b = await larg();
  await pg.evaluate(() => document.getElementById('__alto').remove()); await pg.waitForTimeout(300);
  const c = await larg();
  check(a.w === b.w && b.w === c.w && a.l === b.l && b.l === c.l, 'computador com barra de rolagem: a largura útil e a posição do conteúdo não mudam quando a página passa a rolar e volta (' + a.w + '/' + b.w + '/' + c.w + ' px)');
  await brB.close();
}
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
