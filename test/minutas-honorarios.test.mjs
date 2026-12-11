// Fase B, passo 1: ao gerar o PDF do contrato sem honorários cadastrados o app pergunta; "Cadastrar e gerar PDF" abre a ficha completa (enxuta) de honorários já preenchida,
// grava como contrato (fora da aba Iniciais) e gera o PDF; "Só gerar o PDF" mantém o lembrete; desistir não gera.
// Grupo 'principal':  node test/rodar.mjs minutas-honorarios
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.93' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const limpar = async () => {
  for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f);
  for (const c of ['minutas', 'escritorio']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) await api('DELETE', '/api/db/' + c + '/' + d.id);
  for (const c of ['clientes', 'casos']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-MH /.test(d.data.nome || d.data.cliente || '')) await api('DELETE', '/api/db/' + c + '/' + d.id);
};
await limpar();
let k = 0; for (const f of FONTES) { const u = Buffer.alloc(4000 + k++); u.set([0, 1, 0, 0]); await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/octet-stream' }, body: u }); }
const agora = new Date().toISOString();
const qual = (sx) => ({ sexo: sx, nacionalidade: sx === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'comerciante', cpf: sx === 'F' ? '529.982.247-25' : '123.456.789-09', rg: '7654321', rgOrgao: 'SSP/GO', logradouro: 'Rua das Flores', numero: '10', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-000' });
const cli = async (nome, sx) => (await api('POST', '/api/db/clientes', { nome, telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], qual: qual(sx) })).j.id;
const idA = await cli('TESTE-MH Helena Prado', 'F'), idB = await cli('TESTE-MH Roberto Prado', 'M');
await api('PUT', '/api/db/escritorio/firma', { tipo: 'firma', local: 'Morrinhos', telefone: '(64) 3513-1414', whatsapp: '(64) 99999-9999', email: 'contato@exemplo.com.br', end: { logradouro: 'Av. Doutor Gumercindo Otero', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-079' } });
await api('PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(64) 90000-0000', sociedade: { nome: 'Souza Lima Sociedade Individual de Advocacia', cnpj: '11.222.333/0001-81' } });

const br = await chromium.launch(); const erros = [];
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo' });
const page = await ctx.newPage(); page.on('pageerror', (e) => erros.push(e.message)); await page.route(/fonts\.|viacep|brasilapi|awesomeapi/, x => x.abort());
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const T = () => page.evaluate(() => window.__horusTeste.mnS());
const txt = (s) => page.locator(s).innerText().then(x => x.replace(/\s+/g, ' '));
const preencher = async (acao, total, parcelas, venc) => {
  await page.fill('#mn_acao', acao); await page.dispatchEvent('#mn_acao', 'change'); await page.fill('#mn_total', total); await page.dispatchEvent('#mn_total', 'change');
  await page.fill('#mn_parcelas', parcelas); await page.dispatchEvent('#mn_parcelas', 'change'); await page.fill('#mn_primeiroVencimento', venc); await page.dispatchEvent('#mn_primeiroVencimento', 'change'); await page.waitForTimeout(300);
};
const habilitaAdv = async () => { await page.locator('#overlayMn input[data-mna="canal"]').first().check().catch(() => { }); await page.locator('#overlayMn input[data-mna="titular"]').first().check().catch(() => { }); await page.waitForTimeout(300); };
const casosMH = async () => (await api('GET', '/api/db/casos')).j.docs.filter(d => /TESTE-MH /.test(d.data.cliente || ''));

console.log('\n— Só gerar o PDF');
await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: 'contrato' }), idA); await page.waitForTimeout(1000);
await preencher('Ação de Cobrança contra o Banco X', '6.000,00', '3', '2026-12-11'); await habilitaAdv();
check(/Tudo certo para gerar/.test(await txt('#mn_pend')), 'contrato pronto para gerar (' + (await txt('#mn_pend')).slice(0, 80) + ')');
await page.click('#mn_gerar'); await page.waitForTimeout(600);
check(await page.locator('#mnDlg').count() === 1 && /Cadastrar os honorários deste contrato\?/.test(await txt('#mnDlg')), 'ao gerar o contrato, o app pergunta se quer cadastrar os honorários');
const dl = await txt('#mnDlg');
check(/Ação de Cobrança contra o Banco X/.test(dl) && /R\$\s?6\.000,00/.test(dl) && /3 parcelas de R\$\s?2\.000,00/.test(dl) && /11\/12\/2026/.test(dl) && /TESTE-MH Helena/.test(dl), 'a pergunta resume a ação, o valor, as parcelas, o vencimento e o cliente');
check(await page.locator('#mnDlg [data-mna="cad-gerar"]').count() === 1 && await page.locator('#mnDlg [data-mna="so-gerar"]').count() === 1 && await page.locator('#mnDlg [data-mna="cad-cancelar"]').count() >= 1, 'com as três opções: Cadastrar e gerar PDF, Só gerar o PDF e Cancelar');
await page.click('#mnDlg .btn-text[data-mna="cad-cancelar"]'); await page.waitForTimeout(300);
check(await page.locator('#mnDlg').count() === 0 && (await T()).resultado === null, 'Cancelar fecha a pergunta e não gera nada');
await page.click('#mn_gerar'); await page.waitForTimeout(500); await page.click('#mnDlg [data-mna="so-gerar"]'); await page.waitForTimeout(2500);
check(/minuta pronta/i.test(await txt('#overlayMnC')) && (await casosMH()).length === 0, '"Só gerar o PDF": o PDF sai e nada é cadastrado');
check(/não estão cadastrados/.test(await txt('#overlayMnC')) || (await page.locator('#overlayMn [data-mna="lancar"]').count()) === 1, 'e o lembrete de honorários não cadastrados continua');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));

console.log('\n— Cadastrar e gerar PDF (ficha completa)');
await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: 'contrato' }), idB); await page.waitForTimeout(1000);
await preencher('Ação de Rescisão Contratual', '4.000,00', '2', '2027-01-10'); await habilitaAdv();
await page.click('#mn_gerar'); await page.waitForTimeout(500); await page.click('#mnDlg [data-mna="cad-gerar"]'); await page.waitForTimeout(1500);
const f1 = await page.evaluate(() => ({ aberto: document.getElementById('overlay').classList.contains('show'), mm: document.getElementById('overlayMn').classList.contains('show'), t: document.getElementById('modalTitle').textContent, cab: (document.getElementById('honCab') || {}).innerText || '', valor: document.getElementById('valorInput').value, parc: document.querySelectorAll('#parcelasEditor .parcela-edit-row').length, nomeVisivel: !!document.getElementById('nomeAcaoInput').offsetParent, tipoVisivel: !!document.getElementById('segTipo').offsetParent, statusVisivel: !!document.getElementById('segStatus').offsetParent, divisao: !!document.querySelector('#esResp_casos'), orig: !!document.getElementById('segOrigem').offsetParent }));
check(f1.aberto && !f1.mm && f1.t === 'Honorários do contrato', 'abre a ficha de honorários do contrato (título "' + f1.t + '")');
check(/contrato/i.test(f1.cab) && /Rescisão/.test(f1.cab) && /Roberto/.test(f1.cab), 'o cabeçalho mostra o contrato e o cliente (' + f1.cab.replace(/\s+/g, ' ') + ')');
check(f1.valor === '4000' && f1.parc === 2 && !f1.tipoVisivel && !f1.statusVisivel && f1.orig && f1.divisao, 'valor e 2 parcelas já preenchidos; sem os campos de petição (tipo, status); com origem e responsáveis');
await page.click('#saveBtn'); await page.waitForTimeout(4500);
let c1 = await casosMH(); const rescisao = c1.find(d => /Rescis/.test(d.data.nomeAcao));
check(!!rescisao && rescisao.data.contrato === true && rescisao.data.doProcesso === true && rescisao.data.parcelas.length === 2, 'os honorários foram cadastrados como contrato (fora da aba Iniciais)');
check(/minuta pronta/i.test(await txt('#overlayMnC')) && await page.evaluate(() => document.getElementById('overlayMn').classList.contains('show')), 'ao salvar, volta para a minuta e o PDF é gerado sozinho');
check(/honorários do contrato/i.test(await txt('#overlayMnC')) && await page.locator('#overlayMn [data-mna="abrircaso"]').count() === 1, 'e o bloco mostra os honorários cadastrados, com atalho para abrir');
await page.click('#overlayMn [data-mna="voltar"]'); await page.waitForTimeout(400);
await page.click('#mn_gerar'); await page.waitForTimeout(2500);
check(await page.locator('#mnDlg').count() === 0 && /minuta pronta/i.test(await txt('#overlayMnC')), 'contrato já cadastrado: gerar de novo não pergunta mais');
check((await casosMH()).filter(d => /Rescis/.test(d.data.nomeAcao)).length === 1, 'e não duplica o cadastro');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
// na aba Iniciais o contrato não aparece
await page.evaluate(() => document.querySelector('#drawer [data-tab="peticoes"]').click()); await page.waitForTimeout(1200);
check(!/Rescisão Contratual/.test(await page.evaluate(() => document.body.innerText)), 'o contrato cadastrado NÃO aparece na aba Iniciais');

console.log('\n— Central de honorários na ficha do cliente (passo 2)');
const idRes = rescisao.id;
await page.evaluate((id) => window.__horusTeste.marcarParcela(id, 1, true), idRes); await page.waitForTimeout(1500);
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idB); await page.waitForTimeout(1200);
await page.click('#perfilBody [data-pf="aba"][data-v="hon"]'); await page.waitForTimeout(300);
const secao = await page.evaluate(() => { const d = document.querySelector('#perfilBody [data-pn="hon"]'); return d ? { aberto: d.classList.contains('on'), txt: d.innerText.replace(/\s+/g, ' '), cards: d.querySelectorAll('.hn-card').length } : null; });
check(!!secao && secao.aberto && /contratos e honorários \(1\)/i.test(secao.txt) && secao.cards === 1, 'a ficha do cliente tem a aba "Honorários" com o contrato');
check(/Ação de Rescisão Contratual/.test(secao.txt) && /Contrato/.test(secao.txt) && /R\$\s?4\.000,00/.test(secao.txt) && /2 parcelas/.test(secao.txt), 'o cartão mostra a ação, o valor e as parcelas');
check(/✓ pago/.test(secao.txt) && /a vencer/.test(secao.txt) && /recebido R\$\s?2\.000,00/.test(secao.txt) && /a receber R\$\s?2\.000,00/.test(secao.txt), 'com a 1.ª parcela paga: ✓ pago, a vencer, recebido e a receber R$ 2.000,00');
check(await page.locator('#perfilBody .hn-card [data-pf="docbaixa"]').count() === 1 && await page.locator('#perfilBody .hn-card [data-pf="mn-abrir"]').count() === 1 && await page.locator('#perfilBody .hn-card [data-pf="hon-inicial"]').count() === 1 && await page.locator('#perfilBody [data-pf="hon-novo"]').count() === 1, 'com Registrar pagamento, Contrato (PDF), Criar a Inicial e Novo contrato de honorários');
check(!/Contrato · Ação de Rescisão/.test(await page.evaluate(() => document.querySelector('#perfilBody details[data-sec="atos"]').innerText)), 'o contrato não aparece repetido em "Processos e atos"');
await page.click('#perfilBody .hn-card [data-pf="docbaixa"]'); await page.waitForTimeout(800);
check(await page.evaluate(() => [...document.querySelectorAll('.overlay.show')].some(o => /Registrar pagamento/.test(o.innerText))), 'Registrar pagamento abre a baixa já na ficha do cliente');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idB); await page.waitForTimeout(900);
await page.click('#perfilBody [data-pf="aba"][data-v="hon"]'); await page.waitForTimeout(300);
await page.click('#perfilBody [data-pf="hon-novo"]'); await page.waitForTimeout(1200);
check(await page.evaluate(() => document.getElementById('overlayMn').classList.contains('show')) && (await T()).modelo === 'contrato' && (await T()).cid === idB, '"Novo contrato de honorários" abre a minuta de contrato já com este cliente');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));

console.log('\n— Criar a Inicial a partir do contrato (passo 3)');
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idB); await page.waitForTimeout(900);
await page.click('#perfilBody [data-pf="aba"][data-v="hon"]'); await page.waitForTimeout(300);
await page.click('#perfilBody .hn-card [data-pf="hon-inicial"]'); await page.waitForTimeout(1200);
const pi = await page.evaluate(() => ({ aberto: document.getElementById('overlay').classList.contains('show'), t: document.getElementById('modalTitle').textContent, tipo: !!document.getElementById('segTipo').offsetParent, status: !!document.getElementById('segStatus').offsetParent, nome: document.getElementById('nomeAcaoInput').value }));
check(pi.aberto && pi.t === 'Nova inicial (do contrato)' && pi.tipo && pi.status && pi.nome === 'Ação de Rescisão Contratual', 'abre a ficha completa de Inicial, já com a ação do contrato (' + pi.t + ')');
await page.click('#saveBtn'); await page.waitForTimeout(3500);
const apos = (await casosMH()).find(d => d.id === idRes);
check(!!apos && apos.data.doProcesso === false && apos.data.contrato === true && apos.data.minutaId === rescisao.data.minutaId && apos.data.parcelas.length === 2 && apos.data.parcelas[0].pago === true, 'o mesmo registro virou Inicial: honorários, parcelas e o pagamento da 1.ª continuam (sem duplicar)');
check((await casosMH()).filter(d => /Rescis/.test(d.data.nomeAcao)).length === 1, 'continua um só registro de honorários');
await page.evaluate(() => document.querySelector('#drawer [data-tab="peticoes"]').click()); await page.waitForTimeout(1200);
await page.evaluate(() => { const b = [...document.querySelectorAll('button, [role=tab], .seg-btn')].find(x => /^Lista$/.test(x.innerText.trim())); if (b) b.click(); }); await page.waitForTimeout(700);
check(/Rescisão Contratual/.test(await page.evaluate(() => document.body.innerText)), 'agora a Inicial aparece na aba Iniciais');
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idB); await page.waitForTimeout(900);
await page.click('#perfilBody [data-pf="aba"][data-v="hon"]'); await page.waitForTimeout(300);
check(/Inicial/.test(await page.locator('#perfilBody .hn-card .badge').first().innerText()) && await page.locator('#perfilBody .hn-card [data-pf="hon-inicial"]').count() === 0, 'na ficha do cliente o cartão passa a ser "Inicial" (sem o botão de criar Inicial)');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
// Nova inicial oferece o contrato que o cliente já tem
const idBn = (await api('POST', '/api/db/casos', { tipo: 'inicial', cliente: 'TESTE-MH Roberto Prado', clienteIds: [idB], nomeAcao: 'Ação Banner', numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', valorHonorarios: 1200, formaPagamento: 'avista', avista: { data: '2027-05-01', pago: false }, parcelas: null, observacoes: '', concluido: false, doProcesso: true, contrato: true, minutaId: 'm-banner', criadoEm: agora, atualizadoEm: agora })).j.id;
await page.reload(); await page.waitForTimeout(3800);
await page.evaluate((id) => { window.__horusTeste.abrirNovo(); window.__horusTeste.pickerDefinir('caso', [id]); }, idB); await page.waitForTimeout(900);
check(await page.locator('#honUsarBox [data-hon-usar="' + idBn + '"]').count() === 1 && /Ação Banner/.test(await txt('#honUsarBox')), 'na Nova inicial, o cliente com contrato cadastrado vê "Usar este contrato"');
await page.click('#honUsarBox [data-hon-usar="' + idBn + '"]'); await page.waitForTimeout(1200);
check(await page.evaluate(() => document.getElementById('modalTitle').textContent) === 'Nova inicial (do contrato)' && await page.evaluate(() => document.getElementById('nomeAcaoInput').value) === 'Ação Banner', 'usar o contrato abre a Inicial dele (sem digitar os honorários de novo)');
await page.evaluate(() => document.getElementById('overlay').classList.remove('show')); await page.waitForTimeout(500);
check((await casosMH()).find(d => d.id === idBn).data.doProcesso === true, 'desistindo, o contrato continua só na ficha do cliente (nada mudou)');

console.log('\n— Desistir da ficha');
await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: 'contrato' }), idA); await page.waitForTimeout(1000);
await preencher('Ação de Despejo', '3.000,00', '1', '2027-02-01'); await habilitaAdv();
await page.click('#mn_gerar'); await page.waitForTimeout(500); await page.click('#mnDlg [data-mna="cad-gerar"]'); await page.waitForTimeout(1500);
await page.click('#cancelBtn, #overlay [data-fechar], #overlay .modal-head button').catch(() => { }); await page.evaluate(() => document.getElementById('overlay').classList.remove('show')); await page.waitForTimeout(6000);
check(await page.evaluate(() => document.getElementById('overlayMn').classList.contains('show')) && /não foram cadastrados, então o PDF não foi gerado/.test(await txt('#overlayMnC')), 'desistindo da ficha, volta para a minuta, avisa e NÃO gera o PDF');
check((await casosMH()).filter(d => /Despejo/.test(d.data.nomeAcao)).length === 0, 'nada foi cadastrado');

console.log('\n— Contrato nascido de uma Inicial não pergunta');
const casoI = (await api('POST', '/api/db/casos', { tipo: 'inicial', cliente: 'TESTE-MH Helena Prado', clienteIds: [idA], nomeAcao: 'Ação Já Cadastrada', numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', valorHonorarios: 1000, formaPagamento: 'avista', avista: { data: '2027-03-01', pago: false }, parcelas: null, observacoes: '', concluido: false, criadoEm: agora, atualizadoEm: agora })).j.id;
await page.reload(); await page.waitForTimeout(3800);
await page.evaluate((id) => window.__horusTeste.mnNova({ casoId: id, modelo: 'contrato' }), casoI); await page.waitForTimeout(1200); await habilitaAdv();
await page.click('#mn_gerar'); await page.waitForTimeout(2500);
check(await page.locator('#mnDlg').count() === 0 && /minuta pronta/i.test(await txt('#overlayMnC')), 'contrato vindo de uma Inicial já tem honorários: gera direto, sem perguntar');

check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
for (const d of (await api('GET', '/api/db/casos')).j.docs || []) if (/TESTE-MH /.test(d.data.cliente || '')) await api('DELETE', '/api/db/casos/' + d.id);
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
