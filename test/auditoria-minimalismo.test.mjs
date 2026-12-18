// Auditoria de poluição visual (não é teste de regressão): percorre todas as abas e sub-abas do proprietário, tira capturas e mede o texto explicativo ("legendas") de cada tela.
// Relatório: <FOTOS>/minimalismo.json   Use:  FOTOS=/tmp/minimalismo node test/rodar.mjs auditoria-minimalismo   (grupo 'auditoria')
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816', OUT = process.env.FOTOS || '/tmp/minimalismo';
fs.mkdirSync(OUT, { recursive: true });
const TOK = 'tok-dono-0000000000000000000000000001';
const br = await chromium.launch(); const rel = [];
const MEDE = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && e.offsetParent !== null; };
  const raiz = document.querySelector('.overlay.show .modal, .overlay.show') || document.querySelector('main') || document.body;
  const proprio = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
  const marcadas = [], frases = [];
  for (const e of raiz.querySelectorAll('*')) {
    if (!vis(e) || e.closest('button,a,input,select,textarea,th,td,svg,#drawer,.tabs,[role=tab],nav')) continue;
    const t = e.children.length <= 3 ? (e.innerText || '').replace(/\s+/g, ' ').trim() : ''; if (t.length < 30) continue;
    const cls = typeof e.className === 'string' ? e.className : '', px = parseFloat(getComputedStyle(e).fontSize);
    const marc = /saldo-data|pb-aviso|md-foot|(^|\s)nota|dica|hint|ajuda|aviso|explic|legenda/.test(cls);
    if (marc) marcadas.push({ c: cls.split(' ').slice(0, 2).join('.'), t: t.slice(0, 110), n: t.length });
    else if (px <= 13.5 && /[.:)…]$/.test(t) && t.split(' ').length >= 8 && !e.closest('.saldo-data,.pb-aviso,.md-foot')) frases.push({ c: cls.split(' ')[0] || e.tagName, t: t.slice(0, 110), n: t.length });
  }
  const dedup = (l) => { const v = new Set(); return l.filter((x) => (v.has(x.t) ? false : v.add(x.t))); };
  const m = dedup(marcadas), f = dedup(frases).filter((x) => !m.some((y) => y.t.includes(x.t.slice(0, 40))));
  const botoes = [...raiz.querySelectorAll('button, a.q-b, [role=button]')].filter(vis).length;
  const campos = [...raiz.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(vis).length;
  const palavras = (l) => l.reduce((s, x) => s + x.t.split(' ').length, 0);
  return { altura: document.documentElement.scrollHeight, botoes, campos, nLeg: m.length + f.length, palLeg: palavras(m) + palavras(f), marcadas: m.slice(0, 14), frases: f.slice(0, 8) };
};
const nomeArq = (s) => s.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 40);
for (const w of [1280, 390]) {
  const ctx = await br.newContext({ viewport: { width: w, height: w < 600 ? 800 : 900 }, hasTouch: w < 600, isMobile: w < 600 }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
  const p = await ctx.newPage(); p.on('pageerror', () => { }); await p.route(/fonts\./, (x) => x.abort()); await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto && document.getElementById('mainTabs'), null, { timeout: 60000 }); await p.waitForTimeout(2500);
  const tabs = (await p.evaluate(() => [...new Set([...document.querySelectorAll('#drawer [data-tab]')].map((b) => b.getAttribute('data-tab')))])).filter((t) => !process.env.ABAS || process.env.ABAS.split(',').includes(t));   // ABAS=financeiro,obra limita a varredura
  for (const t of tabs) {
    await p.evaluate((t) => { const b = document.querySelector('#drawer [data-tab="' + t + '"]'); if (b) b.click(); }, t); await p.waitForTimeout(1000);
    const SEL = '.md-abas button, [id^="mdAbas-"] button, #pbSeg button, [data-ag="vista"], .pb-seg button, [data-pbseg] button';
    const subs = await p.evaluate((S) => [...new Set([...document.querySelectorAll(S)].filter((b) => b.offsetParent !== null).map((b) => b.textContent.trim().slice(0, 22)).filter(Boolean))], SEL);
    for (const v of ['(padrão)', ...subs.slice(0, 8)]) {
      if (v !== '(padrão)') { const ok = await p.evaluate(([S, v]) => { const b = [...document.querySelectorAll(S)].filter((x) => x.offsetParent !== null && x.textContent.trim().slice(0, 22) === v)[0]; if (b) { b.click(); return true; } return false; }, [SEL, v]); if (!ok) continue; await p.waitForTimeout(800); }
      const r = await p.evaluate(MEDE); r.tela = t + ' › ' + v; r.largura = w; rel.push(r);
      await p.screenshot({ path: OUT + '/' + w + '-' + nomeArq(t) + '-' + nomeArq(v) + '.png' });
    }
  }
  await ctx.close();
}
fs.writeFileSync(OUT + '/minimalismo.json', JSON.stringify(rel, null, 1));
console.log('telas medidas: ' + rel.length + ' → ' + OUT + '/minimalismo.json'); await br.close();
