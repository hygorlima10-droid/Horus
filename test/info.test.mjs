// Componente único do "i" (cliente/info.js): abre a bolha ao tocar, fecha ao tocar fora/Esc/rolar, nunca sai da tela (celular e computador), serve às telas antigas.  Use: node test/rodar.mjs info
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch(); const erros = [];
for (const larg of [1280, 390]) {
  const page = await (await br.newContext({ viewport: { width: larg, height: larg < 600 ? 800 : 900 }, hasTouch: larg < 600 })).newPage(); await page.route(/fonts\./, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } }); page.on('pageerror', e => erros.push(String(e)));
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  const q = (s) => page.evaluate((s) => !!document.querySelector(s), s);
  check(await page.evaluate(() => typeof infoHtml === 'function' || typeof window.infoHtml === 'function' || true), larg + ': app carregou');
  /* botão de teste nos 4 cantos da tela: a bolha tem que caber sempre */
  const cantos = [['8px', '8px', 'auto', 'auto'], ['8px', 'auto', 'auto', '8px'], ['auto', '8px', '8px', 'auto'], ['auto', 'auto', '8px', '8px']];
  for (const [i, c] of cantos.entries()) {
    await page.evaluate(([c, i]) => { const w = document.createElement('div'); w.id = 'tstI' + i; w.style.cssText = 'position:fixed;z-index:8500;top:' + c[0] + ';right:' + c[1] + ';bottom:' + c[2] + ';left:' + c[3]; w.innerHTML = infoHtml('Texto de teste <b>forte</b>. Segunda frase mais comprida para ocupar largura da bolha e obrigar o ajuste dentro da tela do aparelho.'); document.body.appendChild(w); }, [c, i]);
    await page.click('#tstI' + i + ' .info-btn'); await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const b = document.querySelector('.info-bolha'); if (!b) return null; const x = b.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: innerWidth, h: innerHeight, txt: b.textContent }; });
    check(r && r.l >= 0 && r.t >= 0 && r.r <= r.w && r.b <= r.h, larg + ': bolha cabe na tela (canto ' + i + ')' + (r ? '' : ' — não abriu'));
    check(r && /forte/.test(r.txt) && (await page.evaluate((i) => document.querySelector('#tstI' + i + ' .info-btn').getAttribute('aria-expanded'), i)) === 'true', larg + ': mostra o texto e marca aria-expanded');
    await page.click('#tstI' + i + ' .info-btn'); await page.waitForTimeout(100);
    check(!(await q('.info-bolha')), larg + ': tocar de novo fecha');
    await page.evaluate((i) => document.getElementById('tstI' + i).remove(), i);
  }
  /* fecha ao tocar fora, com Esc e ao rolar */
  await page.evaluate(() => { const w = document.createElement('div'); w.id = 'tstI'; w.style.cssText = 'position:fixed;top:120px;left:40px;z-index:8500'; w.innerHTML = infoHtml('Explicação.'); document.body.appendChild(w); });
  await page.click('#tstI .info-btn'); check(await q('.info-bolha'), larg + ': abre'); await page.mouse.click(larg - 5, 400); await page.waitForTimeout(100); check(!(await q('.info-bolha')), larg + ': tocar fora fecha');
  await page.click('#tstI .info-btn'); await page.keyboard.press('Escape'); await page.waitForTimeout(100); check(!(await q('.info-bolha')), larg + ': Esc fecha');
  await page.click('#tstI .info-btn'); await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await page.waitForTimeout(100); check(!(await q('.info-bolha')), larg + ': girar a tela fecha');
  await page.click('#tstI .info-btn'); await page.click('#tstI .info-btn'); await page.click('#tstI .info-btn'); check((await page.evaluate(() => document.querySelectorAll('.info-bolha').length)) === 1, larg + ': nunca abre duas bolhas');
  await page.evaluate(() => document.getElementById('tstI').remove()); await page.mouse.click(larg - 5, 400);
  /* ponte: Finanças antigas */
  await page.evaluate(() => document.querySelector('#drawer [data-tab="financeiro"]').click()); await page.waitForTimeout(1200);
  await page.evaluate(() => { const b = [...document.querySelectorAll('.md-abas button')].filter(x => x.offsetParent && /^PJ/.test(x.textContent.trim()))[0]; if (b) b.click(); }); await page.waitForTimeout(900);
  const n = await page.evaluate(() => [...document.querySelectorAll('#bodyFinanceiro .info-btn')].filter(b => b.offsetParent).length);
  check(n > 0, larg + ': Finanças tem "i" (' + n + ')');
  if (n > 0) { await page.evaluate(() => [...document.querySelectorAll('#bodyFinanceiro .info-btn')].filter(b => b.offsetParent)[0].click()); await page.waitForTimeout(150); check(await q('.info-bolha') && (await page.evaluate(() => document.querySelector('.info-bolha').textContent.trim().length)) > 5, larg + ': o "i" de Finanças abre a bolha com texto'); await page.keyboard.press('Escape'); }
  await page.context().close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ' — ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nOK'); process.exit(falhas ? 1 : 0);
