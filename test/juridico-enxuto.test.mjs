// Jurídico enxuto (M4/M5 do minimalismo): legendas de uso viram "i" nas telas jurídicas e o atributo data-ii faz o mesmo nas fichas e formulários.
// Use: node test/rodar.mjs juridico-enxuto  (PRINTS=<pasta> tira fotos)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123', PR = process.env.PRINTS || '';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch(); const erros = [];
const LIM = 30;   // palavras de legenda fixa por tela (o resto fica atrás de um "i")
for (const larg of [1280, 390]) {
  const page = await (await br.newContext({ viewport: { width: larg, height: larg < 600 ? 844 : 900 }, hasTouch: larg < 600 })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  const foto = async (n) => { if (PR) await page.screenshot({ path: PR + '/jur-' + n + '-' + larg + '.png' }); };
  const aba = async (t) => { await page.evaluate((t) => { const b = document.querySelector('#drawer [data-tab="' + t + '"]'); if (b) b.click(); }, t); await page.waitForTimeout(1100); };
  const sub = async (nome) => { await page.evaluate((n) => { const b = [...document.querySelectorAll('.md-abas button, [id^="mdAbas-"] button, #pbSeg button')].filter(x => x.offsetParent && x.textContent.trim().startsWith(n))[0]; if (b) b.click(); }, nome); await page.waitForTimeout(900); };
  const palavras = () => page.evaluate(() => {
    const raiz = document.querySelector('.overlay.show .modal') || document.querySelector('main') || document.body;
    return [...raiz.querySelectorAll('.saldo-data,.pb-aviso,.md-foot')].filter(e => e.offsetParent && !e.classList.contains('ii-oculta') && !e.closest('.ii-oculta')).reduce((s, e) => s + (e.innerText || '').trim().split(/\s+/).filter(Boolean).length, 0);
  });
  const texto = () => page.evaluate(() => (document.querySelector('main') || document.body).innerText);
  /* --- telas: limite de legenda fixa --- */
  for (const [t, rot] of [['publicacoes', 'Publicações'], ['processos', 'Processos'], ['delegadas', 'Delegadas'], ['alvaras', 'Alvarás'], ['acordos', 'Termos de Acordo'], ['peticoes', 'Iniciais'], ['atualizacao', 'Atualização'], ['configuracoes', 'Configurações']]) {
    await aba(t); const n = await palavras(); await foto(t);
    check(n <= LIM, larg + ': ' + rot + ' — legendas fixas ≤ ' + LIM + ' palavras (' + n + ')');
  }
  await aba('processos'); await sub('Análises'); await foto('analises');
  check(await palavras() <= LIM, larg + ': Processos › Análises — legendas fixas ≤ ' + LIM + ' (' + await palavras() + ')');
  check(await page.evaluate(() => [...document.querySelectorAll('.pan-card .pb-sec-t .info-btn')].filter(b => b.offsetParent).length) >= 2, larg + ': Análises — as notas dos gráficos viraram "i" ao lado do título');
  check(!/A área é sugerida pelo tribunal|a semana começa na segunda/.test(await texto()), larg + ': Análises — as notas não ficam mais soltas na tela');
  /* --- textos que repetiam o gesto óbvio sumiram --- */
  for (const t of ['alvaras', 'acordos', 'peticoes']) { await aba(t); check(!/Toque numa fase para abrir|Toque num mês para ver os valores/.test(await texto()), larg + ': ' + t + ' — sem "Toque numa fase…" nem "Toque num mês…"'); }
  await aba('configuracoes'); check(!/Cada linha abre a tela que já existia/.test(await texto()), larg + ': Configurações — sem o aviso "Cada linha abre a tela que já existia"');
  /* --- Delegadas: "i" no cabeçalho da coluna Tarefa (desktop) --- */
  if (larg > 600) {
    await aba('delegadas');
    check(await page.evaluate(() => document.querySelectorAll('.dg-ta th .info-btn').length) === 1 && !/Digite a tarefa e tecle Enter \(ou toque em Lançar\)\. Tab/.test(await texto()), larg + ': Delegadas — "i" no título da coluna Tarefa');
    await page.evaluate(() => document.querySelector('.dg-ta th .info-btn').click()); await page.waitForTimeout(300);
    check(await page.evaluate(() => /Enter/.test((document.querySelector('.info-bolha') || {}).innerText || '') && /Esc/.test((document.querySelector('.info-bolha') || {}).innerText || '')), larg + ': Delegadas — a bolha ensina Enter, Tab e Esc');
    await foto('delegadas-i'); await page.keyboard.press('Escape');
  }
  /* --- mecanismo data-ii (fichas e formulários) --- */
  await aba('processos');
  const r = await page.evaluate(() => {
    const raiz = document.createElement('div'); raiz.id = 'tstII'; raiz.innerHTML =
      '<div class="pb-sec" id="s1"><div class="pb-sec-t">Convidar pessoa</div><div class="pb-aviso" data-ii id="l1">Ela recebe um link e cria a própria senha.</div></div>' +
      '<div class="pb-sec" id="s2"><div class="pb-aviso" data-ii id="l2">Sem título por perto.</div></div>';
    document.body.appendChild(raiz); return true;
  });
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => ({ l1: document.getElementById('l1').classList.contains('ii-oculta'), b1: !!document.querySelector('#s1 .pb-sec-t .info-btn'), l2: document.getElementById('l2').classList.contains('ii-oculta') }));
  check(m.l1 && m.b1, larg + ': data-ii — a legenda some e o "i" aparece no título da seção');
  check(!m.l2, larg + ': data-ii — sem título por perto a legenda continua à vista (nunca some sem "i")');
  await page.evaluate(() => document.querySelector('#s1 .info-btn').click()); await page.waitForTimeout(250);
  check(await page.evaluate(() => /Ela recebe um link/.test((document.querySelector('.info-bolha') || {}).innerText || '')), larg + ': data-ii — a bolha mostra o texto da legenda'); await page.keyboard.press('Escape');
  await page.evaluate(() => document.getElementById('tstII').remove());
  /* --- Publicações: rodapés de gráfico viram "i" (Resumo) --- */
  await aba('publicacoes'); await sub('Resumo');
  check(!/Toque para ver só as dessa OAB|Toque para ver só as desse tribunal/.test(await texto()), larg + ': Publicações › Resumo — sem as legendas de rodapé dos gráficos');
  await foto('publicacoes-resumo');
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO CERTO'); process.exit(falhas ? 1 : 0);
