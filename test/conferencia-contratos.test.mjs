// Fase G: conferência dos contratos de honorários. (1) contrato sem honorários cadastrados, (2) contrato com valores diferentes dos honorários, (3) Iniciais com honorário fixo sem contrato (só para conferir).
// Aviso na Central de atenção (Início), botão "Conferir contratos" na aba Minutas, lista com as ações e layout nos 3 tamanhos.
// Grupo 'principal':  node test/rodar.mjs conferencia-contratos
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.95' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const dia = (n) => new Date(Date.now() - 3 * 3600e3 + n * 86400000).toISOString().slice(0, 10);
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const limpar = async () => {
  for (const d of (await api('GET', '/api/db/minutas')).j.docs || []) await api('DELETE', '/api/db/minutas/' + d.id);
  for (const c of ['casos', 'clientes']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-CF /.test(d.data.cliente || d.data.nome || '')) await api('DELETE', '/api/db/' + c + '/' + d.id);
};
await limpar();
const antes = '2025-03-10T10:00:00.000Z', depois = new Date().toISOString();
const cid = (await api('POST', '/api/db/clientes', { nome: 'TESTE-CF Cliente', telefone: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: antes, atualizadoEm: antes, notas: [], promessas: [], cobrancas: [], qual: { sexo: 'F', nacionalidade: 'brasileira', cpf: '529.982.247-25', rg: '1', logradouro: 'Rua A', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-000' } })).j.id;
const caso = (extra) => ({ tipo: 'inicial', cliente: 'TESTE-CF Cliente', clienteIds: [cid], numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: depois, modalidadeHonorario: 'fixo', observacoes: '', concluido: false, criadoEm: depois, atualizadoEm: depois, formaPagamento: 'avista', avista: { data: dia(30), pago: false }, parcelas: null, ...extra });
const casoB = (await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação B divergente', valorHonorarios: 1000, doProcesso: true, contrato: true, minutaId: 'cf-m2' }))).j.id;
const casoC = (await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação C em ordem', valorHonorarios: 2000, doProcesso: true, contrato: true, minutaId: 'cf-m3' }))).j.id;
const casoD = (await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação D sem contrato', valorHonorarios: 500 }))).j.id;
await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação E antiga', valorHonorarios: 700, criadoEm: antes }));
await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação F de processo', valorHonorarios: 800, doProcesso: true }));
await api('POST', '/api/db/casos', caso({ nomeAcao: 'Ação G só êxito', modalidadeHonorario: 'exito', valorHonorarios: 0, percentualExito: 20, formaPagamento: null, avista: null }));
const mk = (id, extra) => api('PUT', '/api/db/minutas/' + id, { cid, clienteNome: 'TESTE-CF Cliente', outros: [], outrosNomes: [], modelo: 'contrato', titulo: 'Contrato de honorários', processo: '', atendimentoId: '', advs: [], titular: '', canais: [], assinam: {}, criadoEm: depois, atualizadoEm: depois, geradoEm: depois, geradas: 1, ...extra });
await mk('cf-m1', { f: { data: dia(0), acao: 'Ação A sem cadastro', total: '3.000,00', parcelas: '1', primeiroVencimento: dia(20) } });
await mk('cf-m2', { casoId: casoB, f: { data: dia(0), acao: 'Ação B divergente', total: '1.500,00', parcelas: '1', primeiroVencimento: dia(30) } });
await mk('cf-m3', { casoId: casoC, f: { data: dia(0), acao: 'Ação C em ordem', total: '2.000,00', parcelas: '1', primeiroVencimento: dia(30) } });

const br = await chromium.launch(); const erros = [];
for (const [vn, w, h, cel] of [['celular', 390, 844, true], ['tablet', 768, 1024, false], ['desktop', 1280, 900, false]]) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel, timezoneId: 'America/Sao_Paulo' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(vn + ': ' + e.message)); await p.route(/fonts\.|viacep/, x => x.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.fill('input[name=senha]', SENHA); await p.click('button[type=submit]'); await p.waitForTimeout(4500);
  const foto = async (n) => { if (process.env.FOTOS) await p.screenshot({ path: process.env.FOTOS + '/cf-' + vn + '-' + n + '.png' }); };
  const txt = (s) => p.locator(s).innerText().then(x => x.replace(/\s+/g, ' '));
  if (vn === 'celular') {
    // Central de atenção (Início)
    await p.evaluate(() => document.querySelector('#drawer [data-tab="inicio"], .bt-it[data-tab="inicio"]').click()); await p.waitForTimeout(1500);
    const ch = await p.locator('#atencaoLista .cf-central').count();
    check(ch === 1, 'a Central de atenção tem o aviso "Conferência dos contratos de honorários"');
    const tc = ch ? await txt('#atencaoLista .cf-central') : '';
    check(/1 contrato sem honorários cadastrados/.test(tc) && /1 com valores diferentes/.test(tc), 'o aviso diz: 1 sem honorários cadastrados · 1 com valores diferentes (' + tc.slice(0, 160) + ')');
    // aba Minutas: botão com a contagem
    await p.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await p.waitForTimeout(1500);
    check(/Conferir contratos \(2\)/.test(await txt('#mnWrap')), 'a aba Minutas tem o botão "Conferir contratos (2)"');
    await p.click('#mnWrap [data-mnt-conf]'); await p.waitForTimeout(700);
    const sh = await txt('#overlayMnConf');
    check(/Contratos sem honorários cadastrados \(1\)/i.test(sh) && /Ação A sem cadastro/.test(sh) && /R\$\s?3\.000,00/.test(sh), 'a lista mostra o contrato sem honorários cadastrados (Ação A, R$ 3.000,00)');
    check(/Contratos com valores diferentes dos honorários \(1\)/i.test(sh) && /Contrato: R\$\s?1\.500,00 em 1/.test(sh) && /Cadastrado: R\$\s?1\.000,00 em 1/.test(sh), 'e o contrato com valores diferentes (contrato R$ 1.500 × cadastrado R$ 1.000)');
    check(/Iniciais com honorários sem contrato no sistema \(2\)/i.test(sh) && /Ação D sem contrato/.test(sh) && /Ação G só êxito/.test(sh) && !/Ação E antiga/.test(sh) && !/Ação F de processo/.test(sh) && !/Ação C em ordem/.test(sh), 'só as Iniciais D e G (de êxito: agora também tem contrato) aparecem em "sem contrato" (a antiga, a de processo e a que tem contrato ficam de fora)');
    await relatar(check, vn + ': layout da conferência', await auditar(p, '#overlayMnConf .modal', { celular: cel }));
    // ações
    await p.click('#overlayMnConf [data-cf="cadastrar"]'); await p.waitForTimeout(2500);
    const fc = await p.evaluate(() => ({ aberta: document.getElementById('overlay').classList.contains('show'), t: document.getElementById('modalTitle').textContent, v: document.getElementById('valorInput').value, mn: document.getElementById('overlayMn') && document.getElementById('overlayMn').classList.contains('show'), erro: (window.__horusTeste.mnS() || {}).erro }));
check(fc.aberta && /Honorários do contrato/.test(fc.t) && fc.v === '3000', '"Cadastrar honorários" abre a ficha de honorários já preenchida (R$ 3.000): ' + JSON.stringify(fc));
    await p.click('#saveBtn'); await p.waitForTimeout(4000);
    await p.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show'))); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await p.waitForTimeout(1200);
    check(/Conferir contratos \(1\)/.test(await txt('#mnWrap')), 'depois de cadastrar, sobra 1 pendência (o contrato com valores diferentes)');
    await p.click('#mnWrap [data-mnt-conf]'); await p.waitForTimeout(500);
    await p.click('#overlayMnConf .esq-card:has-text("Ação D sem contrato") [data-cf="contrato"]'); await p.waitForTimeout(1500);
    const s = await p.evaluate(() => window.__horusTeste.mnS());
    check(s.modelo === 'contrato' && s.ctx.casoId === casoD && s.f.total === '500,00' && s.f.acao === 'Ação D sem contrato', '"Gerar contrato" abre a minuta de contrato já com a ação e os honorários da Inicial D');
    await p.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
    // resolver a divergência na minuta
    await p.evaluate(async () => { const r = await fetch('/api/db/minutas'); const j = await r.json(); window.__d2 = j.docs.find(d => d.id === 'cf-m2'); });
    await p.evaluate(() => window.__horusTeste.mnNova({ doc: Object.assign({ id: window.__d2.id }, window.__d2.data) })); await p.waitForTimeout(1000);
    await p.click('#overlayMn [data-mna="usarinicial"]'); await p.waitForTimeout(500);
    await p.click('#overlayMn [data-mna="rascunho"]'); await p.waitForTimeout(1500); await p.click('#overlayMn [data-mna="fechar"]').catch(() => { }); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
    await p.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await p.waitForTimeout(1500);
    check(!/Conferir contratos/.test(await txt('#mnWrap')), 'resolvida a divergência, o botão de conferência some');
    await p.evaluate(() => document.querySelector('#drawer [data-tab="inicio"], .bt-it[data-tab="inicio"]').click()); await p.waitForTimeout(1200);
    check(await p.locator('#atencaoLista .cf-central').count() === 0, 'e o aviso sai da Central de atenção');
  } else {
    await p.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await p.waitForTimeout(1500);
    await p.click('#mnWrap [data-mnt-conf]').catch(() => { }); await p.waitForTimeout(600);
    if (await p.locator('#overlayMnConf.show').count()) { await foto('lista'); relatar(check, vn + ': layout da conferência', await auditar(p, '#overlayMnConf .modal', { celular: cel })); } else check(false, vn + ': a conferência não abriu');
  }
  if (vn === 'celular') await foto('lista');
  await ctx.close();
  if (vn === 'celular') { /* restaura as pendências para os outros tamanhos */
    await limpar();
    const c2 = (await api('POST', '/api/db/clientes', { nome: 'TESTE-CF Cliente', telefone: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: antes, atualizadoEm: antes, notas: [], promessas: [], cobrancas: [] })).j.id;
    await api('POST', '/api/db/casos', { ...caso({ nomeAcao: 'Ação D sem contrato', valorHonorarios: 500 }), clienteIds: [c2] });
    await mk('cf-m1', { cid: c2, f: { data: dia(0), acao: 'Ação A sem cadastro', total: '3.000,00', parcelas: '1', primeiroVencimento: dia(20) } });
  }
}
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
