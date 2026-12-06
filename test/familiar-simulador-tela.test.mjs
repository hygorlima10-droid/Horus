// Simulador do familiar (só conta pessoal): sem PJ, sem transferência, sem Pergunte ao app; salário e despesas do cenário entram na conta dele.
// Servidor com banco novo (grupo 'familiar'):  node test/rodar.mjs familiar-simulador-tela
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8820', TOK = { fam2: 'tok-fam-fin-0000000000000000000000000007', dono: 'tok-dono-0000000000000000000000000001' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch();
async function abrir(quem, larg = 1280) { const ctx = await br.newContext({ viewport: { width: larg, height: 900 } }); await ctx.addCookies([{ name: 'sessao', value: TOK[quem], url: B }]); const page = await ctx.newPage(); page.erros = []; page.on('pageerror', (e) => page.erros.push(e.message)); await page.goto(B + '/'); await page.waitForTimeout(1800); return page; }
const txt = (p) => p.evaluate(() => (document.getElementById('anWrap') || document.getElementById('bodyFinanceiro')).innerText.replace(/\s+/g, ' '));
async function irSimulador(p) {
  await p.evaluate(() => [...document.querySelectorAll('#drawer .dr-it')].find((e) => /Análises/.test(e.textContent)).click()); await p.waitForTimeout(1000);
  const ok = await p.evaluate(() => { const b = document.querySelector('[data-an-periodo="sim"]'); if (b) b.click(); return !!b; }); await p.waitForTimeout(900); return ok;
}
const p = await abrir('fam2');
check(await irSimulador(p), 'o familiar tem o botão Simulador em Análises');
let t = await txt(p);
check(/Este mês e o próximo/i.test(t) && /6 meses/i.test(t) && /12 meses/i.test(t), 'tem o seletor Este mês e o próximo / 6 / 12 meses');
check(!/\bPJ\b/.test(t) && !/Transfer/i.test(t) && !/Perguntar ao app|Pergunte/i.test(t), 'sem PJ, sem transferência e sem Pergunte ao app: ' + (t.match(/.{20}(\bPJ\b|Transfer|Pergunt).{20}/i) || [''])[0]);
check(/Salário ou receita/.test(t) && /Despesa nova/.test(t) && /Aporte/.test(t), 'opções: salário/receita, despesa e aporte');
// despesa de R$ 400 este mês
await p.click('[data-sim="novo:despesa"]'); await p.waitForSelector('#simV');
check(!(await p.evaluate(() => !!document.getElementById('simC'))), 'o formulário não pergunta a conta (PF/PJ)');
await p.fill('#simV', '400'); await p.click('[data-sim="salvar"]'); await p.waitForTimeout(700);
t = await txt(p);
check(/Minha conta/.test(t) && /Logo depois do gasto/.test(t) && /Fecha/.test(t), 'mostra Minha conta com "Logo depois do gasto" e "Fecha o mês"');
check(!/\bPJ\b/.test(t) && !/PF \+ PJ/.test(t) && !/Minha PF/.test(t), 'a tela continua sem PJ depois do cenário');
check(/fica no negativo|fecha este mês e o próximo no positivo/.test(t), 'tem o aviso (verde ou vermelho) só da conta dele: ' + (t.match(/Com este cenário[^.]{0,120}/) || [''])[0]);
// salário de R$ 5.000 todo mês
await p.click('[data-sim="novo:receita"]'); await p.waitForSelector('#simV');
await p.fill('#simV', '5000'); await p.selectOption('#simR', 'mensal'); await p.fill('#simD', 'Salário'); await p.click('[data-sim="salvar"]'); await p.waitForTimeout(700);
t = await txt(p);
check(/Salário/.test(t) && /fecha este mês e o próximo no positivo/.test(t), 'com salário de R$ 5.000 todo mês o aviso fica verde: ' + (t.match(/Com este cenário[^.]{0,140}/) || [''])[0]);
const S = await p.evaluate(() => { const S = window.__horusTeste.simCalcular(window.__horusTeste.simS.eventos, 2); return { pf0: S.contas.pf[0], pf1: S.contas.pf[1], pjIni: S.iniC.pj }; });
check(Math.abs(S.pf0.ev - 4600) < 0.01 && Math.abs(S.pf1.ev - 5000) < 0.01, 'a conta dele recebe +4.600 no mês (5.000 − 400) e +5.000 no seguinte: ' + S.pf0.ev + ' / ' + S.pf1.ev);
await p.click('[data-sim="n:6"]'); await p.waitForTimeout(700);
t = await txt(p);
check(/Caixa livre/i.test(t) && !/\(PJ \+ PF\)/.test(t) && !/\bPJ\b/.test(t), '6 meses: gráfico sem "PJ + PF"');
check(p.erros.length === 0, 'sem erros na tela: ' + p.erros.join(' | '));
// celular
const m = await abrir('fam2', 390); await irSimulador(m);
check(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'celular: sem rolagem lateral');
// o dono continua com PF e PJ
const d = await abrir('dono'); 
await d.evaluate(() => { const b = [...document.querySelectorAll('#drawer .dr-it[data-fin], #drawer .dr-it')].find((e) => /Análises/.test(e.textContent)); b.click(); }); await d.waitForTimeout(1000);
await d.evaluate(() => { const b = document.querySelector('[data-an-periodo="sim"]'); if (b) b.click(); }); await d.waitForTimeout(900);
const td = await d.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
check(/Minha PF/.test(td) && /Transfer/i.test(td), 'o dono continua com Minha PF, PJ e transferência');
await br.close(); if (falhas) { console.log(falhas + ' falha(s)'); process.exit(1); }
