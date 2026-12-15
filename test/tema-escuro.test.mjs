// Tema escuro neutro (dono, 15/12): fundo cinza-escuro sem tom azulado (#121212), texto legível, e telas principais sem fundo claro "vazando".
// Servidor do grupo 'leitor':  node test/rodar.mjs tema-escuro      (FOTOS=pasta salva os prints)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8822', TOK = 'tok-dono-0000000000000000000000000001';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch(); const erros = [];
for (const [w, h, rotulo] of [[390, 844, 'celular'], [1280, 800, 'computador']]) {
  const ctx = await br.newContext({ viewport: { width: w, height: h }, ...(w < 700 ? { isMobile: true, hasTouch: true } : {}) }); await ctx.addCookies([{ name: 'sessao', value: TOK, url: B }]);
  await ctx.addInitScript(() => { try { localStorage.setItem('horus.tema', 'dark'); localStorage.setItem('theme', 'dark'); localStorage.setItem('horus.theme', 'dark'); } catch (e) { } });
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\./, (r) => r.abort());
  await p.goto(B + '/'); await p.waitForTimeout(3500);
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await p.waitForTimeout(300);
  const v = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue(n).trim().toLowerCase(); return { bg: g('--bg'), surface: g('--surface'), s2: g('--surface-2'), border: g('--border'), soft: g('--ink-soft'), ink: g('--ink') }; });
  const neutro = (hex) => /^#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3$|^#([0-9a-f]{2})\4\4$/i.test(hex) || (/^#[0-9a-f]{6}$/i.test(hex) && hex.slice(1, 3) === hex.slice(3, 5) && hex.slice(3, 5) === hex.slice(5, 7));
  check(v.bg === '#121212' && [v.bg, v.surface, v.s2, v.border, v.soft, v.ink].every(neutro), rotulo + ': fundos, bordas e textos do tema escuro são cinza neutro, sem azulado (' + JSON.stringify(v) + ')');
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ctr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  check(ctr(v.soft, v.surface) >= 6 && ctr(v.ink, v.bg) >= 12, rotulo + ': o texto de apoio e o texto principal têm contraste confortável (' + ctr(v.soft, v.surface).toFixed(1) + ' e ' + ctr(v.ink, v.bg).toFixed(1) + ')');
  const telas = ['inicio', 'agenda', 'processos', 'peticoes', 'financeiro'];
  for (const tab of telas) {
    await p.evaluate((t) => { const b = document.querySelector('#drawer [data-tab="' + t + '"]') || document.querySelector('#btbar [data-tab="' + t + '"]'); b && b.click(); }, tab); await p.waitForTimeout(900);
    const claro = await p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('.main *')) { const r = e.getBoundingClientRect(); if (r.width < 120 || r.height < 24) continue; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue; const m = cs.backgroundColor.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/); if (!m || (m[4] !== undefined && Number(m[4]) < 0.9)) continue; const l = (Number(m[1]) + Number(m[2]) + Number(m[3])) / 3; if (l > 215 && !e.closest('svg,img,canvas,input,select,textarea,button')) out.push((e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName) + ' ' + cs.backgroundColor); } return out.slice(0, 4); });
    check(claro.length === 0, rotulo + ' › ' + tab + ': nenhum bloco com fundo claro no tema escuro' + (claro.length ? ' (' + claro.join(' | ') + ')' : ''));
    if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/escuro-' + rotulo + '-' + tab + '.png' });
  }
  await ctx.close();
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros[0] : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
