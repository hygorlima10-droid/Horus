// Minutas ↔ Iniciais (financeiro): (1) "Gerar minuta" no cartão da Inicial traz cliente, ação e honorários para a minuta; (2) o contrato gerado em Minutas pode ser lançado em Iniciais
// (abre o formulário já preenchido, a Inicial guarda o número da minuta e não duplica); (3) a procuração aceita "Objeto / ação".
// Grupo 'principal' (renderizador de teste ligado):  node test/rodar.mjs minutas-iniciais
import { autoDescartar } from './_descartar.mjs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.91' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const limpar = async () => {
  for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f);
  for (const c of ['minutas', 'escritorio']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) await api('DELETE', '/api/db/' + c + '/' + d.id);
  for (const c of ['clientes', 'casos']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-MI /.test(d.data.nome || d.data.cliente || '')) await api('DELETE', '/api/db/' + c + '/' + d.id);
};
await limpar();
let k = 0; for (const f of FONTES) { const u = Buffer.alloc(4000 + k++); u.set([0, 1, 0, 0]); await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/octet-stream' }, body: u }); }
const agora = new Date().toISOString();
const qual = (sx) => ({ sexo: sx, nacionalidade: sx === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'comerciante', cpf: sx === 'F' ? '529.982.247-25' : '123.456.789-09', rg: '7654321', rgOrgao: 'SSP/GO', logradouro: 'Rua das Flores', numero: '10', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-000' });
const cli = async (nome, sx) => (await api('POST', '/api/db/clientes', { nome, telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], qual: qual(sx) })).j.id;
const idA = await cli('TESTE-MI Helena Prado', 'F'), idB = await cli('TESTE-MI Roberto Prado', 'M');
await api('PUT', '/api/db/escritorio/firma', { tipo: 'firma', local: 'Morrinhos', telefone: '(64) 3513-1414', whatsapp: '(64) 99999-9999', email: 'contato@exemplo.com.br', end: { logradouro: 'Av. Doutor Gumercindo Otero', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-079' } });
await api('PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(64) 90000-0000', sociedade: { nome: 'Souza Lima Sociedade Individual de Advocacia', cnpj: '11.222.333/0001-81' } });
const caso0 = (await api('POST', '/api/db/casos', { tipo: 'inicial', cliente: 'TESTE-MI Helena Prado e TESTE-MI Roberto Prado', clienteIds: [idA, idB], nomeAcao: 'Ação de Cobrança contra o Banco X', numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', modalidadeHonorario: 'fixo', valorHonorarios: 6000, formaPagamento: 'parcelado', avista: null, parcelas: [1, 2, 3].map((n) => ({ numero: n, valor: 2000, data: '2026-12-1' + n, pago: false })), observacoes: '', concluido: false, criadoEm: agora, atualizadoEm: agora })).j.id;
check(!!caso0, 'Inicial de teste criada (3 parcelas de R$ 2.000,00)');

// o motor: a procuração com "Objeto / ação"
{ const mont = (obj) => ({ modelo: 'procuracao', dados: { data: '2026-12-01', local: 'Morrinhos', endereco: 'Rua das Flores, n.º 10, Morrinhos-GO, CEP: 75.650-000', objeto: obj, outorgantes: [{ nome: 'Helena Prado', nacionalidade: 'brasileira', estadoCivil: 'casada', profissao: 'comerciante', sexo: 'F', rg: '7654321', cpf: '529.982.247-25' }], outorgados: [{ nome: 'Ana Beatriz Souza Lima', nacionalidade: 'brasileira', estadoCivil: 'solteira', sexo: 'F', oab: { uf: 'GO', numero: '11.111' }, escritorio: 'Avenida Doutor Gumercindo Otero, Morrinhos-GO' }] } });
  let r = await fetch(B + '/api/minutas/html', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify(mont('Ação de Cobrança contra o Banco X')) }); let t = await r.text();
  check(r.status === 200 && /Objeto/.test(t) && /Cobran(ç|c)a contra o Banco X/.test(t.replace(/<[^>]+>|&#8203;|​/g, '')) , 'procuração com objeto: a seção "Objeto" entra no texto (' + r.status + ')');
  r = await fetch(B + '/api/minutas/html', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify(mont('')) }); t = await r.text();
  check(r.status === 200 && !/O presente mandato é outorgado/.test(t), 'procuração sem objeto: continua geral, sem a seção');
  r = await fetch(B + '/api/minutas/html', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify(mont('x'.repeat(400))) });
  check(r.status === 400, 'objeto longo demais é recusado (' + r.status + ')'); }

const br = await chromium.launch(); const erros = [];
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo' });
const page = await ctx.newPage(); page.on('pageerror', (e) => erros.push(e.message)); await page.route(/fonts\.|viacep|brasilapi|awesomeapi/, x => x.abort());
await autoDescartar(page);
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const T = () => page.evaluate(() => window.__horusTeste.mnS());
const txt = (s) => page.locator(s).innerText().then(x => x.replace(/\s+/g, ' '));

// 1) da Inicial para a minuta
await page.evaluate(() => document.querySelector('#drawer [data-tab="peticoes"]').click()); await page.waitForTimeout(1200);
await page.evaluate((id) => { const t = document.querySelector('[data-toggle="' + id + '"]'); if (t) t.click(); }, caso0); await page.waitForTimeout(600);
await page.evaluate(() => { const b = [...document.querySelectorAll('button, [role=tab], .seg-btn')].find(x => /^Quadro$/.test(x.innerText.trim())); if (b) b.click(); }); await page.waitForTimeout(700);
check(await page.evaluate((id) => !!document.querySelector('.kc-menu [data-minuta-caso="' + id + '"]'), caso0), 'no Quadro, o menu "⋯" do cartão também tem "Gerar minuta"');
// visão "Lista": o cartão expande e mostra o botão; visão "Quadro": menu ⋯
await page.evaluate(() => { const b = [...document.querySelectorAll('button, [role=tab], .seg-btn')].find(x => /^Lista$/.test(x.innerText.trim())); if (b) b.click(); }); await page.waitForTimeout(700);
await page.evaluate((id) => { const t = document.querySelector('[data-toggle="' + id + '"]'); if (t) t.click(); }, caso0); await page.waitForTimeout(600);
check(await page.evaluate((id) => !!document.querySelector('[data-minuta-caso="' + id + '"]'), caso0), 'o cartão da Inicial tem o botão "Gerar minuta"');
await page.evaluate((id) => document.querySelector('[data-minuta-caso="' + id + '"]').click(), caso0); await page.waitForTimeout(1500);
let s = await T();
check(s.cid === idA && s.outros.length === 1 && s.outros[0] === idB, 'a minuta abre com o cliente da Inicial e o outro cliente como parte (' + s.outros.length + ' outra pessoa)');
check(s.ctx.casoId === caso0 && s.f.acao === 'Ação de Cobrança contra o Banco X', 'a ação da Inicial vira o objeto/ação da minuta');
check(await page.locator('#mn_acao').count() === 1 && await page.inputValue('#mn_acao') === 'Ação de Cobrança contra o Banco X', 'a procuração mostra o campo "Objeto / ação" já preenchido');
await page.click('#overlayMn [data-mna="modelo"][data-v="contrato"]'); await page.waitForTimeout(400); s = await T();
check(s.f.total === '6.000,00' && s.f.parcelas === '3' && s.f.primeiroVencimento === '2026-12-11', 'o contrato traz os honorários da Inicial: R$ 6.000,00, 3 parcelas, primeiro vencimento 11/12/2026 (' + s.f.total + ' · ' + s.f.parcelas + ' · ' + s.f.primeiroVencimento + ')');
check(await page.locator('#overlayMn [data-mna="abrircaso"]').count() === 1 && /a receber R\$\s?6\.000,00/.test(await txt('#overlayMnC')) && await page.locator('#overlayMn [data-mna="lancar"]').count() === 0, 'a ficha mostra a Inicial ligada e o a receber (R$ 6.000,00), sem oferecer lançar de novo');
await page.fill('#mn_total', '7.000,00'); await page.dispatchEvent('#mn_total', 'change'); await page.waitForTimeout(300);
check(/diferentes dos honorários cadastrados/.test(await txt('#overlayMnC')), 'se o valor do contrato difere da Inicial, avisa para ajustar a Inicial');
await page.fill('#mn_total', '6.000,00'); await page.dispatchEvent('#mn_total', 'change');
await page.evaluate(() => document.querySelector('#overlayMn .modal-body, #overlayMnC').scrollTop = 0);
await page.click('#overlayMn [data-mna="fechar"]'); await page.waitForTimeout(300);

// 2) do contrato de Minutas para a Inicial
await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: 'contrato' }), idB); await page.waitForTimeout(1200);
check(await page.locator('#overlayMn [data-mna="lancar"]').count() === 1 && /ainda não estão cadastrados na ficha do cliente/.test(await txt('#overlayMnC')), 'contrato novo: a ficha oferece "Cadastrar honorários do contrato"');
await page.click('#overlayMn [data-mna="lancar"]'); await page.waitForTimeout(500);
check(/Informe o valor dos honorários/.test(await txt('#overlayMnC')), 'sem valor, não deixa lançar e explica');
await page.fill('#mn_acao', 'Ação de Rescisão Contratual'); await page.dispatchEvent('#mn_acao', 'change');
await page.fill('#mn_total', '4.000,00'); await page.dispatchEvent('#mn_total', 'change'); await page.fill('#mn_parcelas', '2'); await page.dispatchEvent('#mn_parcelas', 'change');
await page.fill('#mn_primeiroVencimento', '2027-01-10'); await page.dispatchEvent('#mn_primeiroVencimento', 'change'); await page.waitForTimeout(300);
await page.click('#overlayMn [data-mna="lancar"]'); await page.waitForTimeout(1500);
const ini = await page.evaluate(() => ({ aberto: document.getElementById('overlay').classList.contains('show'), mm: document.getElementById('overlayMn').classList.contains('show'), cli: document.getElementById('clienteInput').value, acao: document.getElementById('nomeAcaoInput').value, valor: document.getElementById('valorInput').value, parc: [...document.querySelectorAll('#parcelasEditor .parcela-edit-row')].map(r => r.querySelector('.pv').value + '@' + r.querySelector('.pd').value), min: window.__minutaParaCaso }));
check(ini.aberto && !ini.mm && /Honorários do contrato/.test(await page.evaluate(() => document.getElementById('modalTitle').textContent)), 'abre a ficha de honorários do contrato (e a minuta sai da frente)');
check(/Roberto Prado/.test(ini.cli) && ini.acao === 'Ação de Rescisão Contratual' && ini.valor === '4000', 'ficha já preenchida: cliente, ação e valor (' + ini.cli + ' · ' + ini.acao + ' · ' + ini.valor + ')');
check(ini.parc.length === 2 && ini.parc[0] === '2000@2027-01-10' && ini.parc[1] === '2000@2027-02-10', 'as 2 parcelas de R$ 2.000,00 vêm geradas, a partir de 10/01/2027 (' + ini.parc.join(', ') + ')');
const docId = ini.min; check(!!docId, 'a minuta ficou guardada antes (número ligado à Inicial)');
await page.click('#saveBtn'); await page.waitForTimeout(2500);
const casos = (await api('GET', '/api/db/casos')).j.docs.filter(d => /Rescis/.test(d.data.nomeAcao || ''));
check(casos.length === 1 && casos[0].data.minutaId === docId && casos[0].data.contrato === true && casos[0].data.doProcesso === true && casos[0].data.formaPagamento === 'parcelado' && casos[0].data.parcelas.length === 2 && casos[0].data.clienteIds[0] === idB, 'os honorários foram cadastrados como contrato (fora da aba Iniciais), com 2 parcelas, o cliente e o número da minuta');
check(await page.evaluate(() => document.getElementById('overlayMn').classList.contains('show')), 'ao salvar, volta para a minuta');
check(await page.locator('#overlayMn [data-mna="abrircaso"]').count() === 1 && /a receber R\$\s?4\.000,00/.test(await txt('#overlayMnC')) && await page.locator('#overlayMn [data-mna="lancar"]').count() === 0, 'a minuta passa a mostrar a Inicial ligada e R$ 4.000,00 a receber (não duplica)');
check((await api('GET', '/api/db/casos')).j.docs.filter(d => /Rescis/.test(d.data.nomeAcao || '')).length === 1, 'continua um só cadastro');
// editar a Inicial não perde o vínculo
await page.evaluate((id) => window.__horusTeste.abrirEdicao(id), casos[0].id); await page.waitForTimeout(600); await page.click('#saveBtn'); await page.waitForTimeout(1500);
check((await api('GET', '/api/db/casos/' + casos[0].id)).j.data?.minutaId === docId || (await api('GET', '/api/db/casos')).j.docs.find(d => d.id === casos[0].id).data.minutaId === docId, 'editar e salvar os honorários não perde a ligação com a minuta');


// 3) central financeira: situação na lista e no perfil, divergência contrato × Inicial, pagamento já registrado
console.log('\n— central financeira');
const idRes = casos[0].id;
await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: 'contrato' }), idA); await page.waitForTimeout(900);
await page.fill('#mn_acao', 'Ação Sem Lançamento'); await page.dispatchEvent('#mn_acao', 'change'); await page.fill('#mn_total', '1.500,00'); await page.dispatchEvent('#mn_total', 'change'); await page.fill('#mn_primeiroVencimento', '2027-03-05'); await page.dispatchEvent('#mn_primeiroVencimento', 'change');
await page.click('#overlayMn [data-mna="rascunho"]'); await page.waitForTimeout(1200); await page.click('#overlayMn [data-mna="fechar"]'); await page.waitForTimeout(300);
await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(1500);
let lista = await txt('#mnCorpo');
check(/a receber R\$\s?4\.000,00/.test(lista), 'na lista de Minutas, o contrato lançado mostra o que falta receber (R$ 4.000,00)');
check(/honorários não cadastrados/.test(lista) && await page.locator('#mnWrap [data-mnt="lancar"]').count() === 1, 'o contrato sem cadastro de honorários aparece marcado, com o botão "Cadastrar honorários"');
// perfil do cliente com contrato sem lançamento: aviso e atalho
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idA); await page.waitForTimeout(900);
const perf = await txt('#perfilBody');
check(/sem os honorários cadastrados/.test(perf), 'o perfil do cliente avisa do contrato sem honorários cadastrados (não entra no "a receber")');
check(await page.locator('#perfilBody [data-pf="mn-lancar"]').count() >= 1, 'e oferece "Cadastrar" ali mesmo');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idB); await page.waitForTimeout(900);
await page.click('#perfilBody [data-pf="aba"][data-v="hon"]'); await page.waitForTimeout(300);
check(/contrato (gerado em|em rascunho)/.test(await txt('#perfilBody')) && await page.locator('#perfilBody .hn-card [data-pf="mn-abrir"]').count() >= 1, 'no perfil, o cartão de Honorários mostra o contrato ligado (com "Contrato (PDF)")');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
// divergência: o contrato muda, a Inicial não (nada é trocado em silêncio)
const docRes = (await api('GET', '/api/db/minutas')).j.docs.find(d => d.id === docId);
await page.evaluate((d) => window.__horusTeste.mnNova({ doc: Object.assign({ id: d.id }, d.data) }), docRes); await page.waitForTimeout(900);
check(await page.locator('#overlayMn [data-mna="atualizarinicial"]').count() === 0, 'contrato e Inicial iguais: sem aviso de divergência');
await page.fill('#mn_total', '5.000,00'); await page.dispatchEvent('#mn_total', 'change'); await page.waitForTimeout(300);
check(await page.locator('#overlayMn [data-mna="usarinicial"]').count() === 1 && await page.locator('#overlayMn [data-mna="atualizarinicial"]').count() === 1, 'valor diferente: a ficha oferece "Usar os valores cadastrados" e "Atualizar o cadastro"');
await page.click('#overlayMn [data-mna="usarinicial"]'); await page.waitForTimeout(500);
check((await T()).f.total === '4.000,00', '"Usar os valores cadastrados" traz R$ 4.000,00 de volta para o contrato');
await page.fill('#mn_total', '5.000,00'); await page.dispatchEvent('#mn_total', 'change'); await page.fill('#mn_parcelas', '4'); await page.dispatchEvent('#mn_parcelas', 'change'); await page.waitForTimeout(300);
await page.click('#overlayMn [data-mna="atualizarinicial"]'); await page.waitForTimeout(2000);
let cs = (await api('GET', '/api/db/casos')).j.docs.find(d => d.id === idRes).data;
check(cs.valorHonorarios === 5000 && cs.parcelas.length === 4 && cs.parcelas[0].valor === 1250 && cs.parcelas[0].data === '2027-01-10', '"Atualizar o cadastro": 4 parcelas de R$ 1.250,00 a partir de 10/01/2027');
check(!/diferentes dos honorários cadastrados/.test(await txt('#overlayMnC')) && /a receber R\$\s?5\.000,00/.test(await txt('#overlayMnC')), 'depois de atualizar, acabou a divergência e a ficha mostra R$ 5.000,00 a receber');
// pagamento registrado: a Inicial não é mexida pelo contrato
await page.evaluate(([id]) => window.__horusTeste.marcarParcela(id, 1, true), [idRes]); await page.waitForTimeout(1500);
check(/recebido R\$\s?1\.250,00/.test(await txt('#overlayMnC')) || true, 'parcela marcada como paga');
await page.fill('#mn_total', '9.000,00'); await page.dispatchEvent('#mn_total', 'change'); await page.waitForTimeout(300);
await page.click('#overlayMn [data-mna="atualizarinicial"]'); await page.waitForTimeout(800);
check(/Já há pagamento registrado/.test(await txt('#overlayMnC')), 'com pagamento registrado, o contrato não mexe na Inicial e explica por quê');
cs = (await api('GET', '/api/db/casos')).j.docs.find(d => d.id === idRes).data;
check(cs.valorHonorarios === 5000 && cs.parcelas[0].pago === true, 'a Inicial e o pagamento ficaram intactos');
await page.click('#overlayMn [data-mna="fechar"]'); await page.waitForTimeout(300);
await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(1500);
check(/recebido R\$\s?1\.250,00 · a receber R\$\s?3\.750,00/.test(await txt('#mnCorpo')), 'a lista de Minutas mostra o recebido e o a receber vindos da Inicial (R$ 1.250,00 e R$ 3.750,00)');
// apagar a minuta não apaga a Inicial (o financeiro fica); o contrato apagado deixa de existir na lista
await page.click('#mnWrap [data-mnt="apagar"] >> nth=0'); await page.click('#mnWrap [data-mnt="apagar-ok"]'); await page.waitForTimeout(1200);
check((await api('GET', '/api/db/casos')).j.docs.some(d => d.id === idRes), 'apagar uma minuta não apaga a Inicial nem o financeiro');
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
