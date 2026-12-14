#!/usr/bin/env node
// GERADOR DE TELAS PARA AUDITORIA (Horus). Sobe o app localmente com DADOS INVENTADOS, entra com cada perfil e fotografa todas as telas
// (menu lateral, sub-abas e alguns estados importantes) no celular (390 px) e no computador (1280 px).
// Gera, na pasta de saída:  telas/*.jpg · galeria.html (abrir no navegador) · manifesto.json (medidas e problemas de layout) · RESUMO.md
//
// Uso (na raiz do projeto):
//   npm install                                   # uma vez (wrangler)
//   npm install --no-save playwright && npx playwright install chromium   # uma vez, se o Playwright ainda não existir
//   node auditoria/gerar-telas.mjs                # tudo
// Variáveis opcionais:
//   SAIDA=/pasta           onde gravar (padrão: ./auditoria-saida)
//   PORTA=8840             porta do servidor local
//   PERFIS=proprietario,advogada,estagiario,secretaria     quais perfis fotografar
//   APARELHOS=celular,computador                            quais tamanhos de tela
//   BASE=http://127.0.0.1:8840   usa um servidor que você já subiu (não sobe nem derruba nada)
// Nada daqui toca em dados reais: o banco é um arquivo temporário novo; nenhuma chamada sai para a internet (fontes e CEP são bloqueados).
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SAIDA = resolve(process.env.SAIDA || join(RAIZ, 'auditoria-saida')), TELAS = join(SAIDA, 'telas');
const PORTA = Number(process.env.PORTA || 8840), BASE = process.env.BASE || 'http://127.0.0.1:' + PORTA, SENHA = 'senha-de-teste-123';
const PERFIS = (process.env.PERFIS || 'proprietario,advogada,estagiario,secretaria').split(',').map((s) => s.trim()).filter(Boolean);
const APARELHOS = (process.env.APARELHOS || 'celular,computador').split(',').map((s) => s.trim()).filter(Boolean);
const TOK = { proprietario: 'tok-dono-0000000000000000000000000001', advogada: 'tok-adv-ana-00000000000000000000000002', estagiario: 'tok-est-caio-0000000000000000000000004', secretaria: 'tok-sec-sara-0000000000000000000000008' };
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* ---------- Playwright (procura onde estiver instalado) ---------- */
async function carregarPlaywright() {
  for (const tentativa of [() => import('playwright'), () => import(pathToFileURL(join(RAIZ, 'node_modules', 'playwright', 'index.mjs')).href), () => import(pathToFileURL('/opt/node22/lib/node_modules/playwright/index.mjs').href)]) {
    try { const m = await tentativa(); return m.chromium || (m.default && m.default.chromium); } catch (e) { /* tenta a próxima */ }
  }
  console.error('Playwright não encontrado. Rode:  npm install --no-save playwright && npx playwright install chromium'); process.exit(2);
}
const chromium = await carregarPlaywright();
const { auditar } = await import(pathToFileURL(join(RAIZ, 'test', '_layout.mjs')).href);

/* ---------- servidor local com banco novo ---------- */
let servidor = null, dirDados = null;
async function subirServidor() {
  dirDados = join(tmpdir(), 'horus-auditoria-' + process.pid); rmSync(dirDados, { recursive: true, force: true });
  const d1 = (extra) => execSync('npx wrangler d1 execute controle-juridico --local --persist-to "' + dirDados + '" ' + extra, { cwd: RAIZ, stdio: 'ignore' });
  d1('--file schema.sql'); d1('--file test/semente-permissoes.sql'); d1('--file test/semente-secretaria.sql');
  const args = ['wrangler', 'dev', '--local', '--persist-to', dirDados, '--port', String(PORTA), '--var', 'SENHA:' + SENHA, '--var', 'IMPORTAR_AUTO:0', '--var', 'MINUTAS_RENDERIZADOR_TESTE:1'];
  servidor = spawn('npx', args, { cwd: RAIZ, detached: true, stdio: ['ignore', 'ignore', 'ignore'] });
  for (let i = 0; i < 90; i++) { try { const r = await fetch(BASE + '/login', { redirect: 'manual', signal: AbortSignal.timeout(2000) }); if (r) return; } catch (e) { /* subindo */ } await espera(1000); }
  throw new Error('o servidor local não subiu (veja se "npm install" já foi feito)');
}
function desligar() { try { if (servidor) process.kill(-servidor.pid); } catch (e) { /* já saiu */ } servidor = null; try { if (dirDados) rmSync(dirDados, { recursive: true, force: true }); } catch (e) { /* ok */ } }
process.on('exit', desligar); process.on('SIGINT', () => { desligar(); process.exit(130); });

/* ---------- dados inventados (todas as pessoas e números são fictícios) ---------- */
const hojeBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const dia = (n) => new Date(Date.parse(hojeBR() + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const agora = new Date().toISOString();
async function semear() {
  const api = async (m, p, b) => { const r = await fetch(BASE + '/api/db/' + p, { method: m, headers: { cookie: 'sessao=' + TOK.proprietario, 'content-type': 'application/json' }, body: b !== undefined ? JSON.stringify(b) : undefined }); return r.status; };
  const cli = ['Alice Fictícia', 'Bruno Exemplo', 'Carla Modelo', 'Diego Amostra', 'Eva Demonstração', 'Fábio Teste'];
  for (let i = 0; i < cli.length; i++) await api('PUT', 'clientes/aud' + i, { nome: cli[i], telefone: '(64) 90000-000' + i, email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora });
  const proc = (id, num, partes, cid, extra) => api('PUT', 'processos/' + id, { numero: num, partes, orgao: 'TJGO · Comarca Modelo · 1ª Vara Cível', classe: 'Procedimento Comum Cível', clienteIds: cid ? [cid] : [], criadoEm: agora, ...extra });
  await proc('aud1', '0000101-11.2026.8.09.0001', 'Alice Fictícia x Banco Exemplo', 'aud0', { proxima: 'Juntar réplica', proximaData: dia(6) });
  await proc('aud2', '0000102-22.2026.8.09.0001', 'Bruno Exemplo x Seguradora Modelo', 'aud1', {});
  await proc('aud3', '0000103-33.2026.8.09.0001', 'Carla Modelo x Construtora Amostra', 'aud2', { proxima: 'Audiência', proximaData: dia(3) });
  await proc('aud4', '0000104-44.2026.8.09.0001', 'Fulano de Tal x Beltrano', '', {});
  const caso = (id, cliente, acao, st, val, parc, extra) => api('PUT', 'casos/' + id, { tipo: 'inicial', cliente, nomeAcao: acao, origem: 'proprio', prioridade: 'normal', status: st, statusDesde: agora, modalidadeHonorario: 'fixo', formaPagamento: parc ? 'parcelado' : 'avista', valorHonorarios: val, parcelas: parc || [], clienteIds: [], criadoEm: agora, atualizadoEm: agora, ...extra });
  await caso('aud1', cli[0], 'Ação de cobrança', 'pendente', 2000, [{ numero: 1, valor: 1000, data: dia(-10), pago: false }, { numero: 2, valor: 1000, data: dia(20), pago: false }], { prioridade: 'urgente' });
  await caso('aud2', cli[1], 'Indenização', 'pendente', 3000, [{ numero: 1, valor: 3000, data: dia(0), pago: true, dataRecebimento: dia(0) }]);
  await caso('aud3', cli[2], 'Revisional', 'protocolado', 1500, null, {});
  await caso('aud4', cli[3], 'Alimentos', 'concluido', 900, null, { arquivado: true, arquivadoEm: agora });
  const ac = (id, partes, ps) => api('PUT', 'termosAcordo/' + id, { partes, numeroProcesso: '9' + id, origem: 'proprio', status: 'pendente', valorTotal: 4000, valorMeuHonorario: ps.reduce((t, p) => t + p.valor, 0), parcelas: ps.map((p, i) => ({ numero: i + 1, valor: p.valor, data: p.data, pago: !!p.pago })), data: ps[0].data, clienteIds: [], criadoEm: agora, atualizadoEm: agora });
  await ac('aud1', 'Alice Fictícia x Banco Exemplo', [{ valor: 562.44, data: dia(26), pago: true }, { valor: 562.44, data: dia(28) }]);
  await ac('aud2', 'Eva Demonstração x Loja Amostra', [{ valor: 1000, data: dia(-5) }]);
  const al = (id, partes, fase, v) => api('PUT', 'alvaras/' + id, { numeroProcesso: '9' + id, partes, origem: 'proprio', valorTotalHonorarios: v, valorMeuHonorario: v, status: 'pendente', fase, faseDesde: dia(-3), previsaoLevantamento: dia(30), clienteIds: [], criadoEm: agora, atualizadoEm: agora });
  await al('aud1', 'Diego Amostra x Empresa Modelo', 'protocolada', 780);
  /* agenda: um pouco de cada situação, para exercitar Atrasado / Hoje / Amanhã / 7 dias / Mais adiante, fatal × trabalhar, audiência que passou, calendário */
  const ag = (id, o) => api('PUT', 'agenda/' + id, { concluido: false, situacao: 'afazer', avisos: [], processo: '', cliente: 'Alice Fictícia', criadoEm: agora, atualizadoEm: agora, responsaveis: ['Hygor'], ...o });
  await ag('aud01', { tipo: 'prazo', titulo: 'Contestação (prazo vencido)', data: dia(-2), processo: '0000101-11.2026.8.09.0001' });
  await ag('aud02', { tipo: 'prazo', titulo: 'Embargos (trabalho atrasado)', data: dia(5), trabalhar: dia(-1), processo: '0000102-22.2026.8.09.0001' });
  await ag('aud03', { tipo: 'tarefa', titulo: 'Ligar para o cliente (atrasada)', data: dia(-3) });
  await ag('aud04', { tipo: 'audiencia', titulo: 'Audiência de conciliação (já passou)', data: dia(-1), hora: '14:00', processo: '0000103-33.2026.8.09.0001' });
  await ag('aud05', { tipo: 'prazo', titulo: 'Réplica (hoje)', data: dia(0), processo: '0000101-11.2026.8.09.0001' });
  await ag('aud06', { tipo: 'tarefa', titulo: 'Preparar procuração (hoje)', data: dia(0) });
  await ag('aud07', { tipo: 'tarefa', titulo: 'Enviar documentos (amanhã)', data: dia(1) });
  await ag('aud08', { tipo: 'audiencia', titulo: 'Audiência de instrução', data: dia(3), hora: '09:30', processo: '0000103-33.2026.8.09.0001' });
  await ag('aud09', { tipo: 'prazo', titulo: 'Recurso (fatal em 4 dias, trabalhar em 2)', data: dia(4), trabalhar: dia(2) });
  await ag('aud10', { tipo: 'tarefa', titulo: 'Revisar contrato (daqui a 12 dias)', data: dia(12) });
  await ag('aud11', { tipo: 'prazo', titulo: 'Prazo longe (40 dias)', data: dia(40) });
  await ag('aud12', { tipo: 'tarefa', titulo: 'Tarefa de outra pessoa', data: dia(2), responsaveis: ['Estagiários'] });
  await ag('aud13', { tipo: 'prazo', titulo: 'Prazo sem responsável', data: dia(6), responsaveis: [] });
  await ag('aud14', { tipo: 'tarefa', titulo: 'Tarefa concluída', data: dia(-4), concluido: true, situacao: 'feito' });
  await api('PUT', 'delegadas/aud1', { titulo: 'Juntar procuração (delegada)', status: 'afazer', prazo: dia(1), fatal: dia(2), prioridade: 'Média', criadoEm: agora });
  /* finanças */
  await api('PUT', 'despesas/aud1', { nome: 'Aluguel do escritório', coluna: 'pj', tipo: 'fixa', valorPadrao: 1500, diaVencimento: 28, categoria: 'estrutura', ativa: true, pagamentos: {}, criadoEm: '2026-01-01T00:00:00.000Z' });
  await api('PUT', 'despesas/aud2', { nome: 'Plano de saúde', coluna: 'pf', tipo: 'fixa', valorPadrao: 800, diaVencimento: 28, categoria: 'outros', ativa: true, pagamentos: {}, criadoEm: '2026-01-01T00:00:00.000Z' });
  await api('PUT', 'saldos/pj', { coluna: 'pj', saldoAtual: 9000, atualizadoEm: agora, historico: [{ valor: 3000, data: dia(-40) + 'T12:00:00.000Z' }, { valor: 9000, data: agora }] });
  await api('PUT', 'saldos/pf', { coluna: 'pf', saldoAtual: 200, atualizadoEm: agora, historico: [{ valor: 200, data: dia(-40) + 'T12:00:00.000Z' }, { valor: 200, data: agora }] });
  await api('PUT', 'metas/aud1', { tipo: 'reserva', coluna: 'pj', nome: 'Reserva de emergência', movimentos: [{ id: 'i1', tipo: 'inicial', valor: 1000, dia: dia(-60), data: dia(-60) + 'T12:00:00.000Z' }], criadoEm: agora });
}

/* ---------- fotografar ---------- */
const nomeArq = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
const manifesto = { gerado: new Date().toISOString(), base: BASE, perfis: PERFIS, aparelhos: APARELHOS, telas: [], erros: [] };
const limpa = (s) => String(s || '').replace(/\s+/g, ' ').trim();

async function fotografarPerfil(br, quem, aparelho) {
  const cel = aparelho === 'celular', larg = cel ? 390 : 1280, alt = cel ? 844 : 900, rotuloPerfil = quem + '/' + aparelho;
  const ctx = await br.newContext({ viewport: { width: larg, height: alt }, hasTouch: cel, isMobile: cel, deviceScaleFactor: cel ? 2 : 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
  await ctx.addCookies([{ name: 'sessao', value: TOK[quem], url: BASE }]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => manifesto.erros.push({ perfil: rotuloPerfil, erro: e.message.slice(0, 300) }));
  await p.route(/fonts\.|viacep|brasilapi|awesomeapi/, (r) => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { /* ok */ } });
  await p.goto(BASE + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto && document.getElementById('mainTabs'), null, { timeout: 60000 }); await p.waitForTimeout(1500);

  const feitos = new Set();
  const fechar = () => p.evaluate(() => { document.querySelectorAll('.overlay.show, .overlay.sho, .overlay.open').forEach((o) => o.classList.remove('show', 'sho', 'open')); });
  const registrar = async (nome, extra) => {
    const m = await p.evaluate(() => {
      const t = document.getElementById('tituloTela'), s = document.getElementById('subtitle'), e = document.getElementById('esSel');
      const vis = (x) => !!x && x.offsetParent !== null;
      return { titulo: t ? t.textContent.trim() : '', subtituloVisivel: vis(s), seletor: vis(e) ? [...e.options].map((o) => o.textContent + (o.selected ? '*' : '')).join('|') : '', rolagemLateral: document.documentElement.scrollWidth > window.innerWidth + 1, altura: document.documentElement.scrollHeight };
    });
    let lay = []; try { lay = await auditar(p, '#app', { celular: cel, ignorar: ['#drawer', '#btbar'] }); } catch (e) { lay = []; }
    const arq = quem + '-' + aparelho + '-' + nomeArq(nome) + '.jpg';
    if (feitos.has(arq)) return; feitos.add(arq);   // mesma tela já fotografada neste perfil/aparelho
    await p.screenshot({ path: join(TELAS, arq), type: 'jpeg', quality: 72, fullPage: false });
    manifesto.telas.push({ perfil: quem, aparelho, nome, arquivo: 'telas/' + arq, ...m, problemasLayout: lay.length, exemplosLayout: lay.slice(0, 4).map((x) => x.tipo + ': ' + limpa(x.desc).slice(0, 100) + (x.medida ? ' (' + x.medida + ')' : '')), ...(extra || {}) });
    process.stdout.write('.');
  };
  const clicar = async (sel) => { const ok = await p.evaluate((s) => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel); if (ok) await p.waitForTimeout(700); return ok; };

  /* menu lateral: o que aparece de verdade para este perfil */
  const menu = await p.evaluate(() => { const out = []; let grupo = ''; for (const e of document.querySelectorAll('#drawer .dr-grp, #drawer .dr-it')) { if (e.offsetParent === null && getComputedStyle(e).position !== 'fixed') continue; if (e.classList.contains('dr-grp')) { grupo = e.textContent.trim(); continue; } out.push({ grupo, nome: (e.textContent || '').trim().replace(/\s+/g, ' ').replace(/\d+$/, '').trim(), tab: e.getAttribute('data-tab') || '', fin: e.getAttribute('data-fin') || '', id: e.id || '' }); } return out; });
  manifesto.telas.push({ perfil: quem, aparelho, nome: '(menu lateral)', menu: menu.map((m) => m.nome) });
  await registrar('Início');
  for (const it of menu) {
    if (/^(Sair|Backup|Exportar|Desfazer|Início)/.test(it.nome) && !it.tab) continue;
    if (/^Desfazer/.test(it.nome)) continue;
    const seletor = it.id ? '#' + it.id : '#drawer .dr-it[data-tab="' + it.tab + '"]' + (it.fin ? '[data-fin="' + it.fin + '"]' : ':not([data-fin])');
    if (!(await clicar(seletor))) continue; await p.waitForTimeout(500);
    await registrar(it.nome);
    /* cada sub-aba da tela (Resumo, Lista, Quadro, Calendário...) */
    const abas = await p.evaluate(() => [...document.querySelectorAll('#app .md-abas button, #app [role=tab]')].filter((b) => b.offsetParent !== null).map((b, i) => ({ i, nome: (b.textContent || '').trim().replace(/\s+/g, ' ').replace(/\s\d+$/, '') })));
    const vistos = new Set();
    for (const a of abas) {
      if (vistos.has(a.nome) || !a.nome) continue; vistos.add(a.nome);
      const ok = await p.evaluate((nome) => { const b = [...document.querySelectorAll('#app .md-abas button, #app [role=tab]')].find((x) => x.offsetParent !== null && (x.textContent || '').trim().replace(/\s+/g, ' ').replace(/\s\d+$/, '') === nome); if (!b) return false; b.click(); return true; }, a.nome);
      if (ok) { await p.waitForTimeout(700); await registrar(it.nome + ' › ' + a.nome); }
    }
    /* Agenda: estados que mudaram na última rodada */
    if (it.tab === 'agenda') await estadosAgenda(p, registrar, clicar, cel, it.nome);
    await fechar(); await clicar('#drawer .dr-it[data-tab="inicio"]'); await p.waitForTimeout(250);
  }
  await ctx.close();
}

/* Agenda: Calendário (Mês | Semana), Lista | Quadro, cartão aberto, folha do dia (celular), seletor Minha | Escritório */
async function estadosAgenda(p, registrar, clicar, cel, base) {
  const aba = async (rotulo) => { const ok = await p.evaluate((r) => { const b = [...document.querySelectorAll('#agSeg .md-abas button')].find((x) => (x.textContent || '').trim().replace(/\s+\d+$/, '') === r); if (!b) return false; b.click(); return true; }, rotulo); if (ok) await p.waitForTimeout(700); return ok; };
  const sub = (k) => clicar('.ag-sub [data-v="' + k + '"]');
  if (await aba('Calendário')) { await registrar(base + ' › Calendário (Mês)'); if (await sub('semana')) await registrar(base + ' › Calendário (Semana)'); if (await sub('mes')) await registrar(base + ' › Calendário (Mês, de novo)'); }
  if (cel) { const abriu = await p.evaluate(() => { const c = document.querySelector('.ag-cd:not(.fora)') || document.querySelector('.ag-cd'); if (!c) return false; c.click(); return true; }); if (abriu) { await p.waitForTimeout(700); await registrar(base + ' › Calendário: folha do dia (celular)'); await p.evaluate(() => { const x = document.getElementById('agDiaX'); if (x) x.click(); }); await p.waitForTimeout(300); } }
  if (await aba('Lista')) {
    await registrar(base + ' › Lista (faixas)');
    if (await p.evaluate(() => { const c = document.querySelector('.agc .agc-t'); if (!c) return false; c.click(); return true; })) { await p.waitForTimeout(500); await registrar(base + ' › Lista: cartão aberto'); }
    if (await clicar('[data-ag="adiante"]')) await registrar(base + ' › Lista: "Mais adiante" aberta');
    if (await sub('quadro')) { await registrar(base + ' › Quadro'); await sub('lista'); }
  }
  if (await aba('Meu dia')) await registrar(base + ' › Meu dia');
  const trocou = await p.evaluate(() => { const e = document.getElementById('esSel'); if (!e) return false; e.value = 'escritorio'; e.dispatchEvent(new Event('change', { bubbles: true })); return true; });
  if (trocou) { await p.waitForTimeout(900); await registrar(base + ' › escopo Escritório'); await p.evaluate(() => { const e = document.getElementById('esSel'); if (e) { e.value = 'minha'; e.dispatchEvent(new Event('change', { bubbles: true })); } }); await p.waitForTimeout(500); }
}

/* ---------- galeria + resumo ---------- */
function escrever() {
  writeFileSync(join(SAIDA, 'manifesto.json'), JSON.stringify(manifesto, null, 1));
  const telas = manifesto.telas.filter((t) => t.arquivo);
  const grupos = {}; for (const t of telas) (grupos[t.perfil + ' · ' + t.aparelho] = grupos[t.perfil + ' · ' + t.aparelho] || []).push(t);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  let h = '<!doctype html><meta charset="utf-8"><title>Horus — telas para auditoria</title><style>body{font:14px system-ui;margin:20px;background:#f4f4f6;color:#111}h2{margin:28px 0 8px}.g{display:flex;flex-wrap:wrap;gap:14px}figure{margin:0;background:#fff;border:1px solid #ddd;border-radius:10px;padding:8px;max-width:360px}figure img{width:100%;display:block;border-radius:6px}figcaption{font-size:12px;margin-top:6px}.ruim{color:#b42323;font-weight:700}.ok{color:#14803c}</style><h1>Horus — telas geradas em ' + esc(manifesto.gerado) + '</h1><p>Dados inventados. Vermelho = problema de layout, rolagem lateral ou subtítulo visível.</p>';
  for (const [g, ts] of Object.entries(grupos)) {
    h += '<h2>' + esc(g) + ' (' + ts.length + ' telas)</h2><div class="g">';
    for (const t of ts) { const ruim = t.problemasLayout > 0 || t.rolagemLateral || t.subtituloVisivel; h += '<figure><a href="' + esc(t.arquivo) + '"><img loading="lazy" src="' + esc(t.arquivo) + '"></a><figcaption><b>' + esc(t.nome) + '</b><br>' + (ruim ? '<span class="ruim">' : '<span class="ok">') + (t.problemasLayout ? t.problemasLayout + ' problema(s) de layout' : 'layout ok') + (t.rolagemLateral ? ' · ROLAGEM LATERAL' : '') + (t.subtituloVisivel ? ' · SUBTÍTULO VISÍVEL' : '') + '</span>' + (t.seletor ? '<br>seletor: ' + esc(t.seletor) : '') + (t.exemplosLayout && t.exemplosLayout.length ? '<br><small>' + t.exemplosLayout.map(esc).join('<br>') + '</small>' : '') + '</figcaption></figure>'; }
    h += '</div>';
  }
  writeFileSync(join(SAIDA, 'galeria.html'), h);
  const ruins = telas.filter((t) => t.problemasLayout > 0 || t.rolagemLateral || t.subtituloVisivel);
  let r = '# Resumo da geração de telas\n\n- Gerado em: ' + manifesto.gerado + '\n- Perfis: ' + PERFIS.join(', ') + ' · Aparelhos: ' + APARELHOS.join(', ') + '\n- Telas fotografadas: **' + telas.length + '**\n- Com problema de layout / rolagem lateral / subtítulo visível: **' + ruins.length + '**\n- Erros de JavaScript na página: **' + manifesto.erros.length + '**\n\n';
  if (ruins.length) { r += '## Telas com alerta\n\n'; for (const t of ruins) r += '- `' + t.arquivo + '` — ' + t.perfil + '/' + t.aparelho + ' · ' + t.nome + ': ' + (t.problemasLayout ? t.problemasLayout + ' layout (' + (t.exemplosLayout || []).join('; ') + ')' : '') + (t.rolagemLateral ? ' ROLAGEM LATERAL' : '') + (t.subtituloVisivel ? ' SUBTÍTULO VISÍVEL' : '') + '\n'; }
  if (manifesto.erros.length) { r += '\n## Erros de JavaScript\n\n'; for (const e of manifesto.erros.slice(0, 40)) r += '- ' + e.perfil + ': ' + e.erro + '\n'; }
  writeFileSync(join(SAIDA, 'RESUMO.md'), r);
  return { total: telas.length, alertas: ruins.length, erros: manifesto.erros.length };
}

/* ---------- principal ---------- */
mkdirSync(TELAS, { recursive: true });
if (!process.env.BASE) { console.log('Subindo o app local com banco novo (1-2 min na primeira vez)…'); await subirServidor(); }
console.log('Criando dados inventados…'); await semear();
const br = await chromium.launch();
for (const quem of PERFIS) for (const ap of APARELHOS) {
  process.stdout.write('\n' + quem + '/' + ap + ' ');
  try { await fotografarPerfil(br, quem, ap); } catch (e) { manifesto.erros.push({ perfil: quem + '/' + ap, erro: 'falha ao percorrer: ' + String(e.message).slice(0, 300) }); console.log('\n  ! ' + e.message.slice(0, 160)); }
}
await br.close(); desligar();
const res = escrever();
console.log('\n\nPronto: ' + res.total + ' telas, ' + res.alertas + ' com alerta, ' + res.erros + ' erro(s) de JavaScript.\nAbra ' + join(SAIDA, 'galeria.html') + ' (imagens JPEG em telas/, medidas em manifesto.json, resumo em RESUMO.md).');
process.exit(0);
