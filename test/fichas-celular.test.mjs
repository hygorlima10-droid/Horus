// AUDITORIA DAS FICHAS NO CELULAR (Parte 9): abre cada ficha/modal a 390 px, tira print e lista os defeitos
// (sobreposição de quadros/textos, texto fora do quadro, mais de uma rolagem, rodapé fora da tela, toque pequeno).
// Use: node test/rodar.mjs fichas-celular      (FOTOS=/pasta grava os prints; RELATORIO=/arquivo.json grava a lista)
// Estrito por padrão: cada ficha que abrir precisa estar sem defeito (ESTRITO=0 só informa). Repasse, Despesa de obra, Foto ou PDF, Obra e Perfil do processo ainda não abrem no teste (precisam de dados que o teste não semeia).
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { auditar } = await import(pathToFileURL(new URL('./_layout.mjs', import.meta.url).pathname).href);
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123', FOTOS = process.env.FOTOS || '', RELATORIO = process.env.RELATORIO || '', ESTRITO = process.env.ESTRITO !== '0';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.78' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const f = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const agora = new Date().toISOString(), hoje = agora.slice(0, 10), dia = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const caso = await f('POST', '/api/db/casos', { cliente: 'Maria das Dores Albuquerque de Souza', nomeAcao: 'Ação de cobrança de honorários contratuais', tipo: 'inicial', status: 'pendente', prioridade: 'normal', modalidadeHonorario: 'fixo', valorHonorarios: 12500, formaPagamento: 'avista', observacoes: 'Observação preenchida com um texto razoavelmente longo para ver como quebra a linha no celular.', criadoEm: agora });
const cli = await f('POST', '/api/db/clientes', { nome: 'MARIA DAS DORES ALBUQUERQUE DE SOUZA', pagador: 'cliente', criadoEm: agora, atualizadoEm: agora, notas: [], cobrancas: [], promessas: [], cpf: '529.982.247-25', telefone: '(62) 99999-0000', email: 'maria.dores.albuquerque@exemplo.com.br' });
const ag = (d) => f('POST', '/api/db/agenda', Object.assign({ cliente: 'Maria das Dores Albuquerque', processo: '5142731-43.2021.8.09.0107', data: dia(3), criadoEm: agora, avisos: [5, 2, 1, 0], situacao: 'afazer' }, d));
const prazo = await ag({ tipo: 'prazo', titulo: 'Contestação aos embargos de terceiro com título bem comprido', trabalhar: dia(1) });
const aud = await ag({ tipo: 'audiencia', titulo: 'Audiência de instrução e julgamento', hora: '14:00', local: 'Fórum Cível — 3ª Vara, sala 12, Goiânia', modalidade: 'presencial' });
const tar = await ag({ tipo: 'tarefa', titulo: 'Ligar para o cliente e pedir os documentos pendentes' });
const dg = await f('POST', '/api/db/delegadas', { titulo: 'Juntar procuração e comprovante de residência', resp: 'u:x', prioridade: 'Média', status: 'afazer', fatal: dia(2), cliente: 'Maria das Dores', criadoEm: agora });
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo', hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); const page = await ctx.newPage(); await page.route(/fonts\./, x => x.abort());
const erros = []; page.on('pageerror', e => erros.push(e.message));
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(4000);
const id = (r) => r.j.id || (r.j.doc && r.j.doc.id) || (r.j.data && r.j.data.id) || '';
const chave = (titulo) => page.evaluate((t) => { const i = window.__horusTeste.agItens().filter(x => x.titulo === t)[0]; return i ? i.key : ''; }, titulo);
const H = (fn, ...a) => page.evaluate(([fn, a]) => { const t = window.__horusTeste || {}; const F = (t.fichas || {})[fn] || t[fn]; if (!F) throw new Error('sem ' + fn); return F.apply(null, a); }, [fn, a]);
const FICHAS = [
  ['Nova inicial', () => H('abrirNovo')], ['Editar inicial', () => H('abrirEdicao', id(caso))], ['Novo acordo', () => H('abrirNovoAcordo')], ['Novo alvará', () => H('abrirNovoAlvara')],
  ['Nova despesa', () => H('abrirNovaDespesa', 'pj')], ['Nova despesa PF', () => H('abrirNovaDespesa', 'pf')], ['Nova receita', () => H('abrirNovaReceita')], ['Nova meta', () => H('abrirNovaMeta')],
  ['Transferência', () => H('abrirTransferencia')], ['Saldo', () => H('abrirModalSaldo')], ['Repasse', () => H('abrirRepasse')], ['Êxito', () => H('abrirExito', id(caso))], ['Lançamentos', () => H('abrirLancamentos')],
  ['Novo cliente', () => H('abrirClienteEdit', {})], ['Editar cliente', () => H('abrirClienteEdit', { id: id(cli), nome: 'MARIA DAS DORES ALBUQUERQUE DE SOUZA', cpf: '529.982.247-25', telefone: '(62) 99999-0000', email: 'maria.dores.albuquerque@exemplo.com.br' })],
  ['Novo processo', () => H('prAbrirNovo', null)], ['Novo prazo (Agenda)', () => H('agAbrir', null)], ['Editar prazo', async () => H('agAbrir', await chave('Contestação aos embargos de terceiro com título bem comprido'))], ['Editar audiência', async () => H('agAbrir', await chave('Audiência de instrução e julgamento'))], ['Editar tarefa', async () => H('agAbrir', await chave('Ligar para o cliente e pedir os documentos pendentes'))],
  ['Backup', () => H('abrirModalBackup')], ['Usuários', () => H('usAbrir')], ['Despesa de obra', () => H('obraAbrirGasto', null)], ['Delegada (ficha)', () => H('dgAbrirFicha', id(dg))], ['Delegada nova', () => H('dgAbrirFicha', 'novo')], ['Conta fixa nova', () => H('dgAbrirFicha', 'fixa-nova')], ['Foto ou PDF', () => H('ldAbrir', 'pdf')], ['Obra (etapa)', () => H('obraAbrirObra')], ['Perfil do processo', async () => { const n = await page.evaluate(() => Object.keys(window.__horusTeste.prMapa().m)[0]); return H('prAbrir', n); }], ['Publicação nova (OABs)', () => H('pbAbrirOabs')],
];
const medir = (modo) => page.evaluate((modo) => {
  const ovs = [...document.querySelectorAll('.overlay.show')], ov = ovs[ovs.length - 1]; if (!ov) return null;
  const modal = ov.querySelector('.modal') || ov.firstElementChild, vh = window.innerHeight, vw = window.innerWidth, out = { tit: (modal.querySelector('h2,h3,.modal-head') || {}).innerText || '', ids: ov.id, defeitos: [] };
  const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]') && !(e.closest('details:not([open])') && e.tagName !== 'SUMMARY' && !e.closest('summary')); };
  const mr = modal.getBoundingClientRect(); out.modal = { top: Math.round(mr.top), bottom: Math.round(mr.bottom), h: Math.round(mr.height), vh };
  const rol = [ov, ...modal.querySelectorAll('*')].filter(e => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 2; });
  out.rolagens = rol.length; out.roladores = rol.map(e => e.className || e.id || e.tagName);
  if (rol.length > 1) out.defeitos.push({ tipo: 'mais de uma rolagem', desc: rol.map(e => String(e.className || e.id || e.tagName).split(' ')[0]).join(' + ') });
  if (mr.bottom > vh + 1) out.defeitos.push({ tipo: 'ficha passa da tela', desc: 'termina em ' + Math.round(mr.bottom) + ' (tela ' + vh + ')' });
  const foot = [...modal.querySelectorAll('.f-rod-in, .f-rod, .modal-foot, .modal-actions')].filter(vis)[0], ft = foot ? foot.getBoundingClientRect().top : vh, head = modal.querySelector('.modal-head'), hb = head ? head.getBoundingClientRect().bottom : mr.top;
  /* parte visível de um elemento: recortada pelas caixas com rolagem/overflow, pelo cabeçalho e pelo rodapé fixos */
  const recorte = (e) => { const r = e.getBoundingClientRect(); let L = r.left, T = r.top, R = r.right, B = r.bottom; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowY !== 'visible' || cs.overflowX !== 'visible') { const q = a.getBoundingClientRect(); L = Math.max(L, q.left); T = Math.max(T, q.top); R = Math.min(R, q.right); B = Math.min(B, q.bottom); } } if (!e.closest('.f-rod-in, .f-rod, .modal-foot, .modal-head')) { T = Math.max(T, hb); B = Math.min(B, ft); } return { left: L, top: T, right: R, bottom: B, width: Math.max(0, R - L), height: Math.max(0, B - T) }; };
  const bt = [...modal.querySelectorAll('.f-rod-in button, .modal-foot button, .modal-actions button')].filter(b => vis(b));
  const fora = bt.filter(b => { const r = b.getBoundingClientRect(); return r.bottom > vh + 1 || r.top < 0; });
  if (fora.length) out.defeitos.push({ tipo: 'botão de ação fora da tela', desc: fora.map(b => (b.innerText || '').trim().slice(0, 18)).join(', ') });
  if (!bt.length && !modal.querySelector('.icon-btn, [aria-label=Fechar]')) out.defeitos.push({ tipo: 'sem botão de salvar/fechar à vista', desc: '' });
  const caixa = (e) => { for (let a = e.parentElement; a && a !== modal.parentElement; a = a.parentElement) { const cs = getComputedStyle(a); const bw = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth); const bg = cs.backgroundColor; if (bw > 0 || (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent')) return a; } return null; };
  const folhas = [...modal.querySelectorAll('*')].filter(e => vis(e) && ![...e.childNodes].every(n => n.nodeType !== 3 || !n.textContent.trim()) && !['OPTION', 'SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT'].includes(e.tagName));
  const seen = new Set();
  for (const e of folhas) {
    const rg = document.createRange(); rg.selectNodeContents(e); const tr = rg.getBoundingClientRect(); if (!tr.width) continue;
    const c = caixa(e); const nome = (e.className && String(e.className).split(' ')[0]) || e.tagName;
    if (c && c !== modal) { const cr = c.getBoundingClientRect(); if (tr.right > cr.right + 1 || tr.left < cr.left - 1) { const k = 'fora|' + nome + (e.innerText || '').slice(0, 20); if (!seen.has(k)) { seen.add(k); out.defeitos.push({ tipo: 'texto fora do quadro', desc: nome + ' "' + (e.innerText || '').trim().slice(0, 30) + '"', medida: Math.round(tr.left) + '→' + Math.round(tr.right) + ' em ' + Math.round(cr.left) + '→' + Math.round(cr.right) }); } } }
    if (tr.right > vw + 1 || tr.left < -1) { const k = 'tela|' + nome + (e.innerText || '').slice(0, 20); if (!seen.has(k)) { seen.add(k); out.defeitos.push({ tipo: 'texto fora da tela', desc: nome + ' "' + (e.innerText || '').trim().slice(0, 30) + '"' }); } }
  }
  const alvos = [...modal.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, button, label, .f-sec, h2, h3, h4, p, small')].filter(e => vis(e));
  const nm = (e) => (e.id || e.getAttribute('name') || (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 16) || String(e.className).split(' ')[0] || e.tagName);
  for (let i = 0; i < alvos.length; i++) for (let j = i + 1; j < alvos.length; j++) {
    const a = alvos[i], b = alvos[j]; if (a.contains(b) || b.contains(a)) continue;
    const x = recorte(a), y = recorte(b), w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
    if (w > 6 && h > 6 && (w * h) / Math.max(1, Math.min(x.width * x.height, y.width * y.height)) > 0.25) out.defeitos.push({ tipo: 'sobreposição', desc: nm(a) + ' × ' + nm(b), medida: Math.round(w) + 'x' + Math.round(h) });
  }
  /* campos de data/hora: no iPhone, com a aparência nativa, passam da borda da ficha (o Chromium não mostra isso; por isso conferimos a causa e a posição) */
  for (const d of [...modal.querySelectorAll('input[type=date], input[type=time], input[type=month], input[type=datetime-local]')].filter(vis)) {
    const cs = getComputedStyle(d), r = d.getBoundingClientRect(), pr = (d.parentElement || modal).getBoundingClientRect();
    if ((cs.appearance || cs.webkitAppearance) !== 'none') out.defeitos.push({ tipo: 'campo de data com aparência nativa (estoura no iPhone)', desc: d.id || d.name || 'campo' });
    if (r.right > pr.right + 1 || r.right > mr.right + 1) out.defeitos.push({ tipo: 'campo de data passa da borda', desc: (d.id || d.name || 'campo') + ' ' + Math.round(r.right) + ' > ' + Math.round(Math.min(pr.right, mr.right)) });
  }
  if (modo === 'teclado') {   /* o campo em foco tem de ficar entre o cabeçalho e o rodapé */
    const fe = document.activeElement; if (fe && modal.contains(fe) && ['INPUT', 'SELECT', 'TEXTAREA'].includes(fe.tagName)) { const r = fe.getBoundingClientRect(); if (r.top < hb - 1 || r.bottom > ft + 1) out.defeitos.push({ tipo: 'campo em foco escondido', desc: nm(fe), medida: Math.round(r.top) + '→' + Math.round(r.bottom) + ' (livre ' + Math.round(hb) + '→' + Math.round(ft) + ') rolador=' + (() => { const c = fe.closest('.modal-body'); return c ? 'body st=' + Math.round(c.scrollTop) + '/' + c.scrollHeight + ' h=' + c.clientHeight + ' foot-dentro=' + !!c.querySelector('.f-rod-in') : 'sem body'; })() }); }
  }
  return out;
}, modo);
const rolar = (frac) => page.evaluate((frac) => { const ovs = [...document.querySelectorAll('.overlay.show')], ov = ovs[ovs.length - 1]; if (!ov) return 0; const rol = [ov, ...ov.querySelectorAll('*')].filter(e => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 2; }).sort((a, b) => b.scrollHeight - a.scrollHeight); const e = rol[0]; if (!e) return 0; e.scrollTop = frac >= 1 ? e.scrollHeight : e.clientHeight * 0.8 * frac; return Math.round(e.scrollTop); }, frac);
const RESULT = [];
if (FOTOS) mkdirSync(FOTOS, { recursive: true });
for (const [nome, abrir] of FICHAS) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
  let abriu = true, motivo = '';
  try { await abrir(); } catch (e) { abriu = false; motivo = String(e.message).slice(0, 90); }
  await page.waitForTimeout(800);
  const m0 = abriu ? await medir('normal') : null;
  if (!m0) { RESULT.push({ nome, abriu: false, motivo: motivo || 'nada abriu' }); console.log('  (n/d) ' + nome + ': não abriu (' + (motivo || 'nada abriu') + ')'); continue; }
  const arq = nome.replace(/[^a-z0-9]+/gi, '-').toLowerCase(), todos = [], vistos = new Set();
  const junta = (m, onde) => { for (const p of m.defeitos) { const k = p.tipo + '|' + p.desc; if (!vistos.has(k)) { vistos.add(k); todos.push({ ...p, onde }); } } };
  junta(m0, 'topo'); if (FOTOS) await page.screenshot({ path: FOTOS + '/ficha-' + arq + '-1-topo.png' });
  for (const [i, fr] of [[2, 1], [3, 2], [4, 3], [5, 99]]) { const t = await rolar(fr); if (!t && i > 2) break; await page.waitForTimeout(250); const mm = await medir('normal'); if (mm) junta(mm, 'rolado ' + t); if (FOTOS && t) await page.screenshot({ path: FOTOS + '/ficha-' + arq + '-' + i + '.png' }); if (t && fr >= 99) break; }
  const aud2 = await auditar(page, '.overlay.show:last-of-type .modal, .overlay.show .modal', { celular: true });
  for (const p of aud2) { const k = 'a|' + p.tipo + '|' + p.desc; if (!vistos.has(k) && !/sobreposição/.test(p.tipo)) { vistos.add(k); todos.push({ tipo: 'auditar: ' + p.tipo, desc: p.desc, medida: p.medida, onde: 'geral' }); } }
  // teclado aberto (a tela útil encolhe para ~510 px): o campo em foco precisa continuar visível
  await rolar(0); await page.setViewportSize({ width: 390, height: 510 }); await page.waitForTimeout(700);
  const campos = await page.evaluate(() => { const ovs = [...document.querySelectorAll('.overlay.show')], ov = ovs[ovs.length - 1]; return [...ov.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]') && !e.closest('details:not([open])'); }).map(e => e.id || e.name || '').filter(Boolean); });
  let nteclado = 0;
  for (const idc of [campos[0], campos[Math.floor(campos.length / 2)], campos[campos.length - 1]].filter((x, i, a) => x && a.indexOf(x) === i)) { await page.evaluate((idc) => { const e = document.getElementById(idc) || document.querySelector('[name="' + idc + '"]'); if (e) { e.blur(); e.focus(); } }, idc); await page.waitForTimeout(900); const mm = await medir('teclado'); if (mm) { junta(mm, 'teclado em ' + idc); nteclado++; } }
  if (FOTOS) await page.screenshot({ path: FOTOS + '/ficha-' + arq + '-6-teclado.png' });
  RESULT.push({ nome, abriu: true, titulo: m0.tit.replace(/\s+/g, ' ').slice(0, 40), overlay: m0.ids, modal: m0.modal, rolagens: m0.rolagens, roladores: m0.roladores, defeitos: todos });
  console.log((todos.length ? '  FICHA ' : '  ok   ') + nome + ' [' + m0.ids + '] ' + todos.length + ' defeito(s) · ' + m0.rolagens + ' rolagem(ns)' + (todos.length ? ': ' + todos.slice(0, 6).map(p => p.tipo + ' ' + p.desc + (p.medida ? ' (' + p.medida + ')' : '') + ' @' + p.onde).join(' | ') : ''));
}
// confirmação "Descartar o que você digitou?"
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
await H('abrirNovaDespesa'); await page.waitForTimeout(600);
await page.click('#overlayDespesa #cancelBtnDespesa'); await page.waitForTimeout(300);
check(!(await page.locator('.fp-desc').count()) && !(await page.locator('#overlayDespesa.show').count()), 'sem nada digitado, Cancelar fecha direto');
await H('abrirNovaDespesa'); await page.waitForTimeout(600);
await page.fill('#despesaNomeInput', 'Aluguel de teste'); await page.click('#overlayDespesa #cancelBtnDespesa'); await page.waitForTimeout(300);
check(await page.locator('.fp-desc').count() === 1 && await page.locator('#overlayDespesa.show').count() === 1, 'com algo digitado, Cancelar pergunta antes de fechar');
await page.click('.fp-desc [data-fp=voltar]'); await page.waitForTimeout(200);
check(!(await page.locator('.fp-desc').count()) && await page.locator('#overlayDespesa.show').count() === 1 && (await page.inputValue('#despesaNomeInput')) === 'Aluguel de teste', '"Continuar editando" mantém a ficha e o texto');
await page.click('#overlayDespesa #cancelBtnDespesa'); await page.waitForTimeout(200); await page.click('.fp-desc [data-fp=descartar]'); await page.waitForTimeout(300);
check(!(await page.locator('#overlayDespesa.show').count()), '"Descartar" fecha a ficha');
await H('abrirNovaDespesa'); await page.waitForTimeout(600);
check(!(await page.locator('#overlayDespesa.show').evaluate(o => o.hasAttribute('data-fp-sujo'))), 'ao reabrir a ficha, a marca de "digitado" começa limpa');
if (RELATORIO) writeFileSync(RELATORIO, JSON.stringify(RESULT, null, 1));
const defeituosas = RESULT.filter(r => r.abriu && r.defeitos.length);
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros[0] : ''));
if (ESTRITO) check(defeituosas.length === 0, 'nenhuma ficha com defeito no celular (' + defeituosas.map(r => r.nome).join(', ') + ')');
else console.log('\n' + RESULT.filter(r => r.abriu).length + ' fichas abertas; ' + defeituosas.length + ' com defeitos; ' + RESULT.filter(r => !r.abriu).length + ' não abriram.');
await br.close();
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo certo'); process.exit(falhas ? 1 : 0);
