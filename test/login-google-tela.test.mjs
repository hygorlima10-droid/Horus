// Tela de entrada com Google (celular 390 px): botões, formulário de e-mail que abre ao tocar, "Último usado". Roda depois de login-google (o dono já existe).
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8814', DONO = 'dono@exemplo.com.br', S1 = 'minha-senha-forte-1';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' }); const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(e.message)); await page.route(/fonts\./, r => r.abort());
await page.goto(B + '/login'); await page.waitForTimeout(500);
const vis = s => page.evaluate(x => { const e = document.querySelector(x); return !!e && e.offsetParent !== null; }, s);
check(await vis('#bg') && await vis('#bem') && !(await vis('input[name=email]')), 'ao abrir: botão do Google e "Continuar com e-mail" à vista; campos de e-mail ainda guardados');
if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/login-google-1.png' });
await page.click('#bem'); await page.waitForTimeout(200);
check(await vis('input[name=email]') && await vis('input[name=senha]') && await vis('#volta'), 'tocar em "Continuar com e-mail": sobe a folha com e-mail, senha e "Voltar"');
if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/login-google-2.png' });
await page.click('#volta'); await page.waitForTimeout(200);
check(!(await vis('input[name=email]')) && await vis('#bg'), '"Voltar às outras formas de entrar" fecha a folha');
await page.click('#bem'); await page.waitForTimeout(200);
await page.fill('input[name=email]', DONO); await page.fill('input[name=senha]', S1); await Promise.all([page.waitForNavigation(), page.click('button[type=submit]')]);
check(!/login/.test(page.url()), 'entrar com e-mail e senha continua funcionando');
// "Último usado" depois de entrar com e-mail
const p2 = await ctx.newPage(); await p2.goto(B + '/sair').catch(() => {}); await p2.goto(B + '/login'); await p2.waitForTimeout(400);
check(await p2.evaluate(() => { const u = document.querySelector('.ult[data-u="email"]'); return !!u && !u.hidden; }), 'depois de entrar com e-mail, "Último usado" aparece no botão de e-mail');
const larg = await p2.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1); check(larg, 'sem rolagem na horizontal no celular');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
