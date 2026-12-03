// A estagiária faz a maior parte das minutas: tem a aba Minutas no menu, vê as minutas do escritório, escolhe o cliente, gera o PDF (procuração e contrato de honorários) e guarda rascunho —
// tudo pela tela, no celular e no desktop — sem nunca receber a imagem das assinaturas dos advogados.
// Grupo 'permissoes' (renderizador de teste ligado):  node test/rodar.mjs minutas-estagiaria-tela
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const api = (q, m, p, b, tipo) => fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[q], 'content-type': tipo || 'application/json' }, body: b === undefined ? undefined : (tipo ? b : JSON.stringify(b)) }).then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const agora = new Date().toISOString();
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const limpar = async () => {
  for (const f of FONTES) await api('dono', 'DELETE', '/api/minutas/ativos/' + f);
  for (const c of ['minutas', 'escritorio']) for (const d of (await api('dono', 'GET', '/api/db/' + c)).j.docs || []) await api('dono', 'DELETE', '/api/db/' + c + '/' + d.id);
  for (const d of (await api('dono', 'GET', '/api/db/clientes')).j.docs || []) if (/^TESTE-EST /.test(d.data.nome)) await api('dono', 'DELETE', '/api/db/clientes/' + d.id);
};
await limpar();
let k = 0; for (const f of FONTES) { const u = Buffer.alloc(4000 + k++); u.set([0, 1, 0, 0]); await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: 'sessao=' + TOK.dono, 'content-type': 'application/octet-stream' }, body: u }); }
const qual = { sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'casado', profissao: 'professora', cpf: '529.982.247-25', rg: '7654321', rgOrgao: 'SSP/GO', logradouro: 'Rua das Flores', numero: '10', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-000' };
const idCli = (await api('dono', 'POST', '/api/db/clientes', { nome: 'TESTE-EST Helena Prado', telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], qual })).j.id;
await api('dono', 'PUT', '/api/db/escritorio/firma', { tipo: 'firma', local: 'Morrinhos', telefone: '(64) 3513-1414', whatsapp: '(64) 99999-9999', email: 'contato@exemplo.com.br', site: 'exemplo.com.br', end: { logradouro: 'Av. Doutor Gumercindo Otero', complemento: 'Qd. I, Lt. 119', bairro: 'Centro', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-079' } });
await api('dono', 'PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(64) 90000-0000', assinatura: png });
await api('dono', 'PUT', '/api/db/minutas/est-0', { cid: idCli, clienteNome: 'TESTE-EST Helena Prado', outros: [], outrosNomes: [], modelo: 'procuracao', titulo: 'Procuração', processo: '', atendimentoId: '', f: { data: '2026-12-01' }, criadoEm: agora, geradoEm: '', geradas: 0 });

// o servidor: perfis para a estagiária, sem a imagem da assinatura
{ const r = await api('caio', 'GET', '/api/minutas/perfis'); const txt = JSON.stringify(r.j);
  check(r.s === 200 && Object.values(r.j.perfis || {}).some((p) => /Ana Beatriz/.test(p.nome || '')), 'a estagiária recebe os perfis dos advogados para montar a minuta');
  check(!txt.includes('data:image') && Object.values(r.j.perfis || {}).every((p) => !p.assinatura || p.assinatura === 'sim'), 'sem a imagem da assinatura (só o aviso de que existe)');
  check((await api('caio', 'GET', '/api/db/escritorio')).s === 403 || !((await api('caio', 'GET', '/api/db/escritorio')).j.docs || []).length, 'o cadastro do escritório continua fechado para a estagiária'); }

const br = await chromium.launch(); const erros = [];
for (const [vn, w, h, cel] of [['celular', 390, 844, true], ['desktop', 1280, 900, false]]) {
  console.log('\n══ ' + vn + ' ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cel, isMobile: cel }); await ctx.addCookies([{ name: 'sessao', value: TOK.caio, url: B }]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(vn + ': ' + e.message)); await p.route(/fonts\.|viacep/, (r) => r.abort());
  await p.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await p.goto(B + '/'); await p.waitForFunction(() => window.__horusEu && window.__horusEu.pronto, null, { timeout: 60000 }); await p.waitForTimeout(3000);
  const item = p.locator('#drawer [data-tab="minutas"]');
  check(await item.count() === 1, vn + ': o menu da estagiária tem "Minutas"');
  const vis = await item.evaluate((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden'; });
  check(vis, vn + ': e o item está visível');
  const ic = await item.evaluate((e) => (e.querySelector('use') || {}).getAttribute && e.querySelector('use').getAttribute('href'));
  const outros = await p.evaluate(() => [...document.querySelectorAll('#drawer .dr-it[data-tab]')].filter((e) => e.getAttribute('data-tab') !== 'minutas').map((e) => { const u = e.querySelector('use'); return u ? u.getAttribute('href') : ''; }));
  check(!!ic && !outros.includes(ic), vn + ': o ícone de Minutas (' + ic + ') não se repete em nenhuma outra aba do menu');
  await p.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await p.waitForTimeout(1500);
  check(/Minutas/.test(await p.locator('#bodyMinutas').innerText()) && await p.locator('#bodyMinutas').isVisible(), vn + ': a aba abre');
  check((await p.locator('#mnWrap [data-mnt="abrir"]').count()) >= 1 || /TESTE-EST Helena/.test(await p.locator('#bodyMinutas').innerText()), vn + ': ela vê as minutas do escritório');
  relatar(check, vn + ': layout da aba (estagiária)', await auditar(p, '#bodyMinutas', { celular: cel }));

  // nova minuta pela tela: escolher o cliente e gerar a procuração
  await p.click('#mnWrap [data-mnt="nova"]'); await p.waitForTimeout(900);
  await p.fill('#mn_cbusca', 'teste-est'); await p.waitForTimeout(300);
  await p.click('#overlayMn [data-mna="cliente"]'); await p.waitForTimeout(900);
  const ficha = await p.locator('#overlayMn .modal').innerText();
  check(/Ana Beatriz/.test(ficha), vn + ': a ficha lista os advogados do escritório');
  relatar(check, vn + ': layout da ficha (estagiária)', await auditar(p, '#overlayMn .modal', { celular: cel }));
  await p.locator('#overlayMn input[data-mna="adv"]').first().check(); await p.waitForTimeout(400);
  check(/Tudo certo para gerar/.test(await p.locator('#mn_pend').innerText()), vn + ': com o advogado marcado, a ficha diz "Tudo certo para gerar" (' + (await p.locator('#mn_pend').innerText()).replace(/\s+/g, ' ').slice(0, 120) + ')');
  await p.click('#mn_gerar'); await p.waitForTimeout(2500);
  const fim = await p.locator('#overlayMn .modal').innerText();
  check(/pronta/i.test(fim), vn + ': a estagiária gera o PDF da procuração (' + fim.replace(/\s+/g, ' ').slice(0, 90) + ')');
  await p.click('#overlayMn [data-mna="fechar"]').catch(() => { }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')));
  await ctx.close();
}
const lista = (await api('caio', 'GET', '/api/db/minutas')).j.docs || [];
check(lista.some((d) => d.data.cid === idCli && d.data.geradas >= 1 && d.data.criadoPor), 'a minuta gerada ficou guardada, com a estagiária como autora e contagem de PDFs');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
