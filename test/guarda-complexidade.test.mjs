// GUARDA DE COMPLEXIDADE (proposta F, 13/12/2026): o app não pode voltar a ficar pesado sem alguém perceber.
// Percorre o menu de cada perfil no celular (390 px) e mede: itens do menu, fileiras de abas por tela, abas por fileira e controles à vista ao abrir.
// Passou do limite? O teste falha. Para aceitar de propósito, escreva o motivo em JUSTIFICADOS (tela → { perfis?, controles | abas, motivo }), abaixo.
// Banco semeado do grupo 'permissoes':  node test/rodar.mjs guarda-complexidade
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { proprietario: 'tok-dono-0000000000000000000000000001', advogada: 'tok-adv-ana-00000000000000000000000002', estagiario: 'tok-est-caio-0000000000000000000000004' };
/* ---- limites (iniciais, ajustados depois das propostas A a E) ---- */
const LIM = { menu: { proprietario: 26, advogada: 24, estagiario: 18 }, fileirasAbas: 1, abasPorFileira: 6, controles: 30 };
/* ---- exceções aceitas de propósito (precisam de motivo) ---- */
const JUSTIFICADOS = {
  'Resumo': { controles: 36, motivo: 'o Resumo de Finanças junta a Visão geral e a Divisão do mês numa tela (proposta B); são cartões que levam a cada assunto' },
  'Iniciais': { perfis: ['estagiario'], controles: 52, motivo: 'perfil estagiário: cada cartão da lista tem "Avançar ›" e "⋯" (a coluna ativa mostra todos) e as 4 abas de coluna do celular; vale rever se a lista passar a paginar' },
};
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const br = await chromium.launch();
for (const quem of Object.keys(TOK)) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }); await ctx.addCookies([{ name: 'sessao', value: TOK[quem], url: B }]);
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', (e) => erros.push(e.message)); await p.route(/fonts\.|viacep/, (r) => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto && document.getElementById('mainTabs'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
  const menu = await p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('#drawer .dr-it')) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue; const n = (e.querySelector('.lab') || e).textContent.trim().replace(/\s+\d+$/, ''); if (/^(Sair|Desfazer)/.test(n)) continue; out.push({ nome: n, tab: e.getAttribute('data-tab') || '', fin: e.getAttribute('data-fin') || '' }); } return out; });
  console.log('\n— ' + quem + ' (celular): ' + menu.length + ' itens no menu');
  check(menu.length <= LIM.menu[quem], quem + ': menu com ' + menu.length + ' itens (limite ' + LIM.menu[quem] + ')');
  const medidas = [], just = (nome) => { const j = JUSTIFICADOS[nome]; return j && (!j.perfis || j.perfis.includes(quem)) ? j : {}; };
  const medir = async (nome) => p.evaluate((nome) => {
    const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('#drawer, #btbar, header.topbar, .overlay, [hidden]'); };
    const area = document.getElementById('app') || document.body;
    const ctl = [...area.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]')].filter(vis);
    const barras = [...area.querySelectorAll('.md-abas, .dg-abas, .abas, [role=tablist]')].filter((b) => vis(b) && !b.classList.contains('qd-abas'));   /* .qd-abas escolhe a coluna do quadro no celular: não é fileira de abas da tela */
    const fileiras = new Set(barras.map((b) => Math.round(b.getBoundingClientRect().top / 8))).size;
    const abas = Math.max(0, ...barras.map((b) => [...b.querySelectorAll('button, [role=tab]')].filter(vis).length));
    const por = {}; ctl.forEach((e) => { const k = (e.closest('[id]') || {}).id || e.tagName; por[k] = (por[k] || 0) + 1; });
    return { nome, controles: ctl.length, fileiras, abas, por: JSON.stringify(por).slice(0, 300) };
  }, nome);
  medidas.push(Object.assign(await medir('Início'), { menuTab: 'inicio' }));
  for (const it of menu) {
    if (it.tab === 'inicio') continue;
    const ok = await p.evaluate(({ tab, fin }) => { const b = document.querySelector('#drawer .dr-it[data-tab="' + tab + '"]' + (fin ? '[data-fin="' + fin + '"]' : ':not([data-fin])')); if (!b) return false; b.click(); return true; }, it);
    if (!ok) continue; await p.waitForTimeout(900);
    medidas.push(Object.assign(await medir(it.nome), { menuTab: it.tab }));
    await p.evaluate(() => { document.querySelectorAll('.overlay.show, .overlay.sho, .overlay.open').forEach((o) => o.classList.remove('show', 'sho', 'open')); const i = document.querySelector('#drawer .dr-it[data-tab="inicio"]'); if (i) i.click(); }); await p.waitForTimeout(250);
  }
  for (const m of medidas) {
    const j = just(m.nome);
    console.log('       ' + m.nome.padEnd(28) + ' controles ' + String(m.controles).padStart(3) + ' · fileiras de abas ' + m.fileiras + ' · abas ' + m.abas + (m.controles > LIM.controles ? ' · ' + m.por : ''));
    if (j.motivo) console.log('         (exceção aceita: ' + j.motivo + ')');
  }
  const ruins = (campo, lim) => medidas.filter((m) => m[campo] > (just(m.nome)[campo] || lim));
  const rc = ruins('controles', LIM.controles), rf = ruins('fileiras', LIM.fileirasAbas), ra = ruins('abas', LIM.abasPorFileira);
  check(rc.length === 0, quem + ': nenhuma tela abre com mais de ' + LIM.controles + ' controles à vista' + (rc.length ? ' · passaram: ' + rc.map((m) => m.nome + ' ' + m.controles).join(', ') + ' (simplifique ou justifique no teste)' : ''));
  check(rf.length === 0, quem + ': no máximo ' + LIM.fileirasAbas + ' fileira de abas por tela' + (rf.length ? ' · passaram: ' + rf.map((m) => m.nome + ' ' + m.fileiras).join(', ') : ''));
  check(ra.length === 0, quem + ': no máximo ' + LIM.abasPorFileira + ' abas por fileira' + (ra.length ? ' · passaram: ' + ra.map((m) => m.nome + ' ' + m.abas).join(', ') : ''));
  const e = erros.filter((x) => !/Só o proprietário pode abrir isto/.test(x)); check(e.length === 0, quem + ': sem erros de JavaScript' + (e.length ? ': ' + e.join(' | ') : ''));
  await ctx.close();
}
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
