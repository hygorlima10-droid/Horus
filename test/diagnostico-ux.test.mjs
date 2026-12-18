// DIAGNÓSTICO DE EXPERIÊNCIA (só leitura; não é teste de aprovação). Percorre todas as telas do menu para cada perfil (proprietário, advogada, estagiário, secretária),
// no celular (390 px) e no computador (1280 px), com dados inventados do grupo 'diagnostico'. Mede: itens do menu, toques até cada tela, controles e texto por tela,
// sub-abas, rolagem; roda o verificador de layout; e salva um print de cada tela em $SHOTS/ux-<perfil>-<aparelho>-<tela>.png e o relatório em $SHOTS/ux-relatorio.json.
// Uso:  SHOTS=/pasta node test/rodar.mjs diagnostico-ux
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { auditar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8830';
const SHOTS = process.env.SHOTS || '/tmp/horus-ux'; mkdirSync(SHOTS, { recursive: true });
const TOK = { proprietario: 'tok-dono-0000000000000000000000000001', advogada: 'tok-adv-ana-00000000000000000000000002', estagiario: 'tok-est-caio-0000000000000000000000004', secretaria: 'tok-sec-sara-0000000000000000000000008' };
const api = async (m, p, b) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK.proprietario, 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); return x.status; };
const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
/* um pouco de dado inventado para as telas não ficarem vazias */
await api('PUT', '/api/db/clientes/ux1', { nome: 'DIAG Maria Souza', telefone: '(64) 98888-0001', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: new Date().toISOString() });
await api('PUT', '/api/db/casos/ux1', { tipo: 'inicial', origem: 'proprio', prioridade: 'normal', status: 'pendente', cliente: 'DIAG Maria Souza', nomeAcao: 'Ação de cobrança', numeroProcesso: '0000777-11.2024.8.09.0777', modalidadeHonorario: 'fixo', formaPagamento: 'avista', valorHonorarios: 1500 });
await api('PUT', '/api/db/agenda/ux1', { titulo: 'DIAG Audiência de conciliação', data: hoje, hora: '14:00', tipo: 'audiencia' });
await api('PUT', '/api/db/delegadas/ux1', { titulo: 'DIAG Juntar procuração', status: 'aberta', prazo: hoje });

const br = await chromium.launch(); const rel = { gerado: new Date().toISOString(), perfis: {} };
const limpa = (s) => String(s || '').replace(/\s+/g, ' ').trim();
for (const quem of Object.keys(TOK)) {
  for (const [aparelho, w, h, cel] of [['celular', 390, 844, true], ['desktop', 1280, 900, false]]) {
    const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel, deviceScaleFactor: 1 }); await ctx.addCookies([{ name: 'sessao', value: TOK[quem], url: B }]);
    const p = await ctx.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\.|viacep/, (r) => r.abort());
    await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
    await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto && document.getElementById('mainTabs'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
    /* menu lateral: o que aparece de verdade (ignora o que está escondido) */
    const menu = await p.evaluate(() => { const out = []; let grupo = ''; for (const e of document.querySelectorAll('#drawer .dr-grp, #drawer .dr-it')) { if (e.offsetParent === null && getComputedStyle(e).position !== 'fixed') continue; const r = e.getBoundingClientRect(); if (e.classList.contains('dr-grp')) { grupo = e.textContent.trim(); continue; } out.push({ grupo, nome: (e.textContent || '').trim().replace(/\s+/g, ' '), tab: e.getAttribute('data-tab') || '', fin: e.getAttribute('data-fin') || '', id: e.id || '' }); } return out; });
    const barra = await p.evaluate(() => [...document.querySelectorAll('#btbar [data-tab], #btbar button')].filter((b) => b.offsetParent !== null).map((b) => ({ tab: b.getAttribute('data-tab') || '', fin: b.getAttribute('data-fin') || '', nome: (b.textContent || '').trim().replace(/\s+/g, ' ') })));
    const inicioAcoes = await p.evaluate(() => [...document.querySelectorAll('#inicioAcoes .acao')].filter((b) => b.offsetParent !== null).map((b) => b.textContent.trim()));
    const telas = [];
    /* inicio */
    const medir = async (nome, clicar, arg) => {
      const ini = Date.now();
      if (clicar) { const ok = await p.evaluate(clicar, arg); if (ok === false) return null; await p.waitForTimeout(900); }
      const m = await p.evaluate(() => {
        const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' && e.closest('#drawer') === null && e.closest('#btbar') === null && e.closest('header, .topbar, #topbar') === null; };
        const area = document.getElementById('app') || document.body;
        const ctl = [...area.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]')].filter(vis);
        const rot = (e) => (e.textContent || e.getAttribute('aria-label') || e.title || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 28);
        const texto = (area.innerText || '').trim(); const abas = [...area.querySelectorAll('.md-abas button, .abas button, [role=tab]')].filter(vis).map(rot);
        const t = (document.getElementById('tituloTela') || {}).textContent || '';
        return { titulo: t.trim(), controles: ctl.length, botoes: ctl.filter((e) => e.tagName === 'BUTTON' || e.getAttribute('role') === 'button').length, campos: ctl.filter((e) => /INPUT|SELECT|TEXTAREA/.test(e.tagName)).length, palavras: texto ? texto.split(/\s+/).length : 0, subabas: abas, alturaTela: Math.round(document.documentElement.scrollHeight), altViewport: window.innerHeight, amostra: ctl.slice(0, 40).map(rot) };
      });
      let lay = []; try { lay = await auditar(p, '#app', { celular: cel, ignorar: ['#drawer', '#btbar'] }); } catch (e) { lay = []; }
      const arq = 'ux-' + quem + '-' + aparelho + '-' + nome.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.png';
      await p.screenshot({ path: SHOTS + '/' + arq });
      return Object.assign(m, { nome, arquivo: arq, problemasLayout: lay.length, exemplosLayout: lay.slice(0, 3).map((x) => x.tipo + ': ' + limpa(x.desc).slice(0, 90)), ms: Date.now() - ini });
    };
    const ini = await medir('Início', null); if (ini) telas.push(ini);
    for (const it of menu) {
      if (/^(Sair|Backup|Exportar|Início)/.test(it.nome) && !it.tab) continue;
      const nome = it.nome.replace(/^(Desfazer.*)$/, 'Desfazer');
      if (/^Desfazer/.test(nome)) continue;
      const t = await medir(nome, ({ tab, fin, id }) => { const sel = id ? '#' + id : '#drawer .dr-it[data-tab="' + tab + '"]' + (fin ? '[data-fin="' + fin + '"]' : ':not([data-fin])'); const b = document.querySelector(sel); if (!b) return false; b.click(); return true; }, { tab: it.tab, fin: it.fin, id: it.id });
      if (t) { t.toques = 0; telas.push(Object.assign(t, { menuTab: it.tab, menuFin: it.fin, menuId: it.id, grupo: it.grupo })); }
      /* fecha qualquer janela aberta e volta ao início */
      await p.evaluate(() => { document.querySelectorAll('.overlay.show, .overlay.sho, .overlay.open').forEach((o) => o.classList.remove('show', 'sho', 'open')); const i = document.querySelector('#drawer .dr-it[data-tab="inicio"]'); if (i) i.click(); }); await p.waitForTimeout(300);
    }
    /* toques até cada tela: barra de baixo (1), botão do Início (1), menu lateral (2 no celular; 1 no computador, onde o menu já fica aberto?) */
    const naBarra = (tab, fin) => barra.some((b) => b.tab === tab && (!fin || b.fin === fin));
    for (const t of telas) { if (!t.menuTab && !t.menuId) { t.toques = 0; continue; } t.noBarra = naBarra(t.menuTab, t.menuFin); t.toques = t.noBarra ? 1 : (cel ? 2 : 1); }
    rel.perfis[quem + '/' + aparelho] = { menu, barra, inicioAcoes, telas, erros };
    console.log(quem + '/' + aparelho + ': menu ' + menu.length + ' itens · barra ' + barra.length + ' · ' + telas.length + ' telas medidas · erros ' + erros.length);
    await ctx.close(); writeFileSync(SHOTS + '/ux-relatorio.json', JSON.stringify(rel, null, 1));
  }
}
writeFileSync(SHOTS + '/ux-relatorio.json', JSON.stringify(rel, null, 1));
console.log('\nRelatório em ' + SHOTS + '/ux-relatorio.json'); await br.close(); process.exit(0);
