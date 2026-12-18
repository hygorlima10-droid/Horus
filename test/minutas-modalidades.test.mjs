// Fase C: modalidades de honorários no contrato (fixo + êxito, só êxito, valor fixo no êxito, por desfecho): o formulário muda por modalidade, a ficha de honorários vem preenchida,
// o contrato e o cadastro ficam ligados (divergência detectada, atualizar o cadastro), "Sem honorários" não gera contrato e o servidor aceita o contrato só de êxito.
// Grupo 'principal':  node test/rodar.mjs minutas-modalidades
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.94' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const limpar = async () => {
  for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f);
  for (const c of ['minutas', 'escritorio']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) await api('DELETE', '/api/db/' + c + '/' + d.id);
  for (const c of ['clientes', 'casos']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-MM /.test(d.data.nome || d.data.cliente || '')) await api('DELETE', '/api/db/' + c + '/' + d.id);
};
await limpar();
let k = 0; for (const f of FONTES) { const u = Buffer.alloc(4000 + k++); u.set([0, 1, 0, 0]); await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/octet-stream' }, body: u }); }
const agora = new Date().toISOString();
const qual = (sx) => ({ sexo: sx, nacionalidade: sx === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'comerciante', cpf: sx === 'F' ? '529.982.247-25' : '123.456.789-09', rg: '7654321', rgOrgao: 'SSP/GO', logradouro: 'Rua das Flores', numero: '10', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-000' });
const cli = async (nome, sx) => (await api('POST', '/api/db/clientes', { nome, telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], qual: qual(sx) })).j.id;
const idA = await cli('TESTE-MM Helena Prado', 'F'), idB = await cli('TESTE-MM Roberto Prado', 'M');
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
const casosMM = async () => (await api('GET', '/api/db/casos')).j.docs.filter(d => /TESTE-MM /.test(d.data.cliente || ''));
const abrirContrato = async (cid) => { await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: 'contrato' }), cid); await page.waitForTimeout(1000); await habilitaAdv(); };
const campo = async (sel, v) => { await page.fill(sel, v); await page.dispatchEvent(sel, 'change'); await page.waitForTimeout(150); };
const modalidade = async (m) => { await page.selectOption('#mn_modal', m); await page.waitForTimeout(500); await habilitaAdv(); };
const existe = (sel) => page.locator(sel).count().then((n) => n > 0);
const fechaTudo = async () => { await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show'))); await page.waitForTimeout(300); };
const cadastrarEGerar = async () => { await page.click('#mn_gerar'); await page.waitForTimeout(500); await page.click('#mnDlg [data-mna="cad-gerar"]'); await page.waitForTimeout(1500); };
const fichaHon = () => page.evaluate(() => ({ aberto: document.getElementById('overlay').classList.contains('show'), modal: (document.querySelector('#segModalidade .active') || {}).dataset ? document.querySelector('#segModalidade .active').dataset.value : '',
  valor: document.getElementById('valorInput').value, pct: document.getElementById('percentualInput').value, vex: document.getElementById('valorExitoFixoInput').value, da: document.getElementById('desfAcordoValor').value, dat: document.getElementById('desfAcordoTipo').value, dc: document.getElementById('desfAcaoValor').value, dct: document.getElementById('desfAcaoTipo').value }));
const salvarFicha = async () => { await page.click('#saveBtn'); await page.waitForTimeout(4500); };
const PDF = () => txt('#overlayMnC');
const caso = async (re) => (await casosMM()).find((d) => re.test(d.data.nomeAcao || ''));

console.log('\n— O formulário muda por modalidade');
await abrirContrato(idA);
check(await existe('#mn_modal') && await existe('#mn_total') && await existe('#mn_pag') && !(await existe('#mn_percentual')), 'valor fixo: valor, parcelas, vencimento e forma de pagamento; sem percentual');
await modalidade('exito');
check(await existe('#mn_percentual') && !(await existe('#mn_total')) && !(await existe('#mn_pag')) && /não é pago por boleto, Pix ou cartão/.test(await txt('#overlayMnC')), 'só êxito: só o percentual; sem boleto, Pix e cartão; explica como o êxito é recebido');
await modalidade('fixo_exito');
check(await existe('#mn_percentual') && await existe('#mn_total') && await existe('#mn_pag') && /Honorários fixos/.test(await txt('#overlayMnC')), 'fixo + êxito: parte fixa (com forma de pagamento) e o percentual');
await modalidade('fixo_no_exito');
check(await existe('#mn_valorExito') && !(await existe('#mn_total')) && !(await existe('#mn_pag')), 'valor fixo no êxito: só o valor do êxito');
await modalidade('desfecho');
check(await existe('#mn_dAcordo') && await existe('#mn_dAcao') && !(await existe('#mn_pag')), 'por desfecho: o que se paga no acordo e na ação');
await modalidade('exito'); await campo('#mn_acao', 'Ação Só Êxito'); await habilitaAdv();
check(/Falta/i.test(await txt('#mn_pend')) && /percentual de êxito/.test(await txt('#mn_pend')), 'sem o percentual, o app avisa o que falta (' + (await txt('#mn_pend')).slice(0, 90) + ')');
await campo('#mn_percentual', '20'); await habilitaAdv();
check(/Tudo certo para gerar/.test(await txt('#mn_pend')), 'com o percentual, o contrato está pronto para gerar');
await fechaTudo();

console.log('\n— Só êxito: cadastrar e gerar');
await abrirContrato(idA); await modalidade('exito'); await campo('#mn_acao', 'Ação Êxito Pura'); await campo('#mn_percentual', '20'); await habilitaAdv();
await page.click('#mn_gerar'); await page.waitForTimeout(500);
const dl = await txt('#mnDlg');
check(/20% de êxito/.test(dl) && /recebido pelo escritório e destacado do valor/.test(dl), 'a pergunta mostra "20% de êxito" e como é recebido (' + dl.slice(60, 220) + ')');
await page.click('#mnDlg [data-mna="cad-gerar"]'); await page.waitForTimeout(1500);
let f = await fichaHon();
check(f.aberto && f.modal === 'exito' && f.pct === '20', 'a ficha de honorários abre em "Percentual de êxito" com 20% (' + JSON.stringify(f).slice(0, 120) + ')');
await salvarFicha();
let cs = await caso(/Êxito Pura/);
check(!!cs && cs.data.modalidadeHonorario === 'exito' && cs.data.percentualExito === 20 && cs.data.contrato === true && cs.data.doProcesso === true && !!cs.data.minutaId, 'cadastrado como contrato de êxito (20%), ligado à minuta, fora da aba Iniciais');
check(/minuta pronta/i.test(await PDF()) && /20% de êxito/.test(await PDF()), 'o PDF é gerado e o bloco mostra os honorários cadastrados (20% de êxito)');
const idExito = cs && cs.id;
// divergência: muda o percentual no contrato
await page.click('#overlayMn [data-mna="voltar"]'); await page.waitForTimeout(400);
await campo('#mn_percentual', '25'); await page.waitForTimeout(300);
const fin = await txt('#mn_fin');
check(/diferentes dos honorários cadastrados/.test(fin) && /25% de êxito/.test(fin) && /20% de êxito/.test(fin), 'mudar o percentual no contrato avisa a divergência (25% × 20%)');
await page.click('#overlayMn [data-mna="usarinicial"]'); await page.waitForTimeout(500);
check(await page.inputValue('#mn_percentual') === '20' && !/diferentes dos honorários/.test(await txt('#mn_fin')), '"Usar os valores cadastrados" devolve 20%');
await campo('#mn_percentual', '25'); await page.waitForTimeout(300);
await page.click('#overlayMn [data-mna="atualizarinicial"]'); await page.waitForTimeout(2500);
cs = (await casosMM()).find((d) => d.id === idExito);
check(cs && cs.data.percentualExito === 25 && cs.data.alteradoVia === 'contrato (minuta)', '"Atualizar o cadastro" grava 25% no cadastro');
check(!/diferentes dos honorários/.test(await txt('#mn_fin')), 'e a divergência some');
await page.selectOption('#mn_modal', 'fixo'); await page.waitForTimeout(500);
check(/diferentes dos honorários cadastrados/.test(await txt('#mn_fin')), 'trocar a modalidade do contrato também é divergência');
await fechaTudo();

console.log('\n— Fixo + êxito');
await abrirContrato(idB); await modalidade('fixo_exito'); await campo('#mn_acao', 'Ação Fixo Mais Êxito'); await campo('#mn_total', '6.000,00'); await campo('#mn_parcelas', '3'); await campo('#mn_primeiroVencimento', '2027-01-15'); await campo('#mn_percentual', '30'); await habilitaAdv();
check(/Tudo certo para gerar/.test(await txt('#mn_pend')), 'fixo + êxito pronto para gerar');
await cadastrarEGerar(); f = await fichaHon();
check(f.aberto && f.modal === 'fixo_exito' && f.valor === '6000' && f.pct === '30', 'a ficha abre em "Fixo + êxito" com R$ 6.000 e 30% (' + JSON.stringify(f).slice(0, 100) + ')');
check(await page.evaluate(() => document.querySelectorAll('#parcelasEditor .parcela-row, #parcelasEditor [data-parcela], #parcelasEditor > div').length >= 3), 'com as 3 parcelas geradas');
await salvarFicha();
cs = await caso(/Fixo Mais Êxito/);
check(!!cs && cs.data.modalidadeHonorario === 'fixo_exito' && cs.data.percentualExito === 30 && cs.data.parcelas.length === 3 && cs.data.parcelas[0].data === '2027-01-15' && Math.round(cs.data.parcelas.reduce((t, p) => t + p.valor, 0)) === 6000, 'cadastrado: 3 parcelas (soma R$ 6.000, 1.ª em 15/01/2027) + 30% de êxito');
check(/minuta pronta/i.test(await PDF()), 'PDF gerado');
await page.click('#overlayMn [data-mna="voltar"]'); await page.waitForTimeout(400);
check(!/diferentes dos honorários/.test(await txt('#overlayMnC')), 'contrato e cadastro batem (sem aviso)');
await fechaTudo();

console.log('\n— Valor fixo no êxito');
await abrirContrato(idA); await modalidade('fixo_no_exito'); await campo('#mn_acao', 'Ação Fixo No Êxito'); await campo('#mn_valorExito', '15.000,00'); await habilitaAdv();
await cadastrarEGerar(); f = await fichaHon();
check(f.aberto && f.modal === 'fixo_no_exito' && f.vex === '15000', 'a ficha abre em "Valor fixo no êxito" com R$ 15.000');
await salvarFicha(); cs = await caso(/Fixo No Êxito/);
check(!!cs && cs.data.modalidadeHonorario === 'fixo_no_exito' && cs.data.valorExitoFixo === 15000, 'cadastrado: R$ 15.000 no êxito');
await fechaTudo();

console.log('\n— Por desfecho');
await abrirContrato(idB); await modalidade('desfecho'); await campo('#mn_acao', 'Ação Por Desfecho'); await campo('#mn_dAcordov', '20'); await page.selectOption('#mn_dAcao', 'fixo'); await campo('#mn_dAcaov', '30.000,00'); await habilitaAdv();
check(/Tudo certo para gerar/.test(await txt('#mn_pend')), 'desfecho pronto para gerar (acordo 20%, ação R$ 30.000)');
await cadastrarEGerar(); f = await fichaHon();
check(f.aberto && f.modal === 'desfecho' && f.da === '20' && f.dat === 'pct' && f.dc === '30000' && f.dct === 'fixo', 'a ficha abre em "Variável por desfecho" (acordo 20%; ação R$ 30.000)');
await salvarFicha(); cs = await caso(/Por Desfecho/);
check(!!cs && cs.data.modalidadeHonorario === 'desfecho' && cs.data.variavel.acordo.valor === 20 && cs.data.variavel.acordo.tipo === 'pct' && cs.data.variavel.acao.valor === 30000 && cs.data.variavel.acao.tipo === 'fixo', 'cadastrado com os dois cenários');
await page.click('#overlayMn [data-mna="voltar"]'); await page.waitForTimeout(400);
check(!/diferentes dos honorários/.test(await txt('#overlayMnC')), 'contrato e cadastro batem');
await fechaTudo();

console.log('\n— "Sem honorários" não gera contrato');
const mkCaso = async (nome, extra) => (await api('POST', '/api/db/casos', Object.assign({ tipo: 'inicial', cliente: 'TESTE-MM Helena Prado', clienteIds: [idA], nomeAcao: nome, numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, criadoEm: agora, atualizadoEm: agora, parcelas: null, avista: null }, extra))).j.id;
const idSem = await mkCaso('Ação Sem Honorários', { modalidadeHonorario: 'sem_honorarios' }), idAg = await mkCaso('Ação A Confirmar', { modalidadeHonorario: 'aguardando_murilo' });
await page.reload(); await page.waitForTimeout(3800);
await page.evaluate((id) => window.__horusTeste.mnNova({ casoId: id, modelo: 'contrato' }), idSem); await page.waitForTimeout(1200); await habilitaAdv();
check(/Sem honorários/.test(await txt('#overlayMnC')) && /não há contrato de honorários a gerar/i.test(await txt('#overlayMnC')) && /Falta/i.test(await txt('#mn_pend')), 'Inicial "Sem honorários": avisa que não há contrato e não deixa gerar (' + (await txt('#mn_pend')).slice(0, 100) + ')');
await page.selectOption('#mn_modal', 'exito'); await page.waitForTimeout(400);
check(!/não há contrato de honorários a gerar/i.test(await txt('#overlayMnC')), 'escolhendo uma modalidade, o aviso sai (o contrato vira o ponto de partida)');
await fechaTudo();
await page.evaluate((id) => window.__horusTeste.mnNova({ casoId: id, modelo: 'contrato' }), idAg); await page.waitForTimeout(1200); await habilitaAdv();
check(/a confirmar com o Murilo/.test(await txt('#overlayMnC')) && /Falta/i.test(await txt('#mn_pend')), 'Inicial "Confirmar com Murilo": pede para definir a modalidade antes de gerar');
await fechaTudo();
// a procuração desses casos continua podendo ser gerada
await page.evaluate((id) => window.__horusTeste.mnNova({ casoId: id, modelo: 'procuracao' }), idSem); await page.waitForTimeout(1200);
check(!/não há contrato de honorários/i.test(await txt('#overlayMnC')), 'a procuração do mesmo caso não é bloqueada');
await fechaTudo();

console.log('\n— Mais de um advogado contratado');
await api('PUT', '/api/db/escritorio/adv-22222-GO', { tipo: 'advogado', nome: 'Carlos Henrique Prado', sexo: 'M', nacionalidade: 'brasileiro', estadoCivil: 'casado', oab: { numero: '22222', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(64) 91111-1111', sociedade: { nome: 'Prado Advocacia', cnpj: '11.444.777/0001-61' } });
await page.reload(); await page.waitForTimeout(3800);
let corpoPdf = null; page.on('request', (rq) => { if (/\/api\/minutas\/pdf/.test(rq.url()) && rq.method() === 'POST') try { corpoPdf = JSON.parse(rq.postData()); } catch (e) { } });
await abrirContrato(idA);
const caixas = page.locator('#overlayMn input[data-mna="titular"]');
check(await caixas.count() >= 2 && await caixas.first().getAttribute('type') === 'checkbox', 'o contrato lista os advogados como caixas de marcar (dá para escolher mais de um)');
await caixas.nth(0).check(); await caixas.nth(1).check(); await page.waitForTimeout(300);
check((await T()).titulares.length === 2, 'os dois advogados ficam marcados');
await modalidade('fixo'); await campo('#mn_acao', 'Ação Dois Advogados'); await campo('#mn_total', '4.000,00'); await campo('#mn_parcelas', '2'); await campo('#mn_primeiroVencimento', '2027-02-10');
await page.selectOption('#mn_pag', 'pix'); await page.waitForTimeout(400); await campo('#mn_chavePix', '11.222.333/0001-81');
check(await existe('#mn_pixtit') && (await page.locator('#mn_pixtit option').allInnerTexts()).join('|').includes('Prado Advocacia'), 'com Pix e dois advogados, pergunta de quem é a chave Pix (' + (await page.locator('#mn_pixtit option').allInnerTexts()).join(' | ') + ')');
await page.selectOption('#mn_pixtit', '1'); await habilitaAdv(); await page.waitForTimeout(300);
check(/Tudo certo para gerar/.test(await txt('#mn_pend')), 'pronto para gerar com dois advogados');
await page.click('#mn_gerar'); await page.waitForTimeout(500); await page.click('#mnDlg [data-mna="so-gerar"]'); await page.waitForTimeout(2500);
check(!!corpoPdf && corpoPdf.dados.contratados.length === 2 && corpoPdf.dados.pixTitular === 1 && !corpoPdf.dados.contratado, 'o pedido ao gerador leva os dois contratados, cada um com a sua sociedade, e a chave Pix do segundo');
check(corpoPdf && corpoPdf.dados.contratados.every((c) => c.sociedade && c.sociedade.nome && c.sociedade.cnpj) && corpoPdf.dados.contratados[1].sociedade.nome === 'Prado Advocacia', 'cada contratado com a própria sociedade e CNPJ');
check(/minuta pronta/i.test(await txt('#overlayMnC')), 'o PDF sai');
const dm = (await api('GET', '/api/db/minutas')).j.docs.find((d) => /Dois Advogados/.test((d.data.f || {}).acao || ''));
check(!!dm && dm.data.titulares.length === 2 && dm.data.titular === dm.data.titulares[0], 'a minuta guarda os dois advogados');
await fechaTudo();
await page.evaluate((id) => window.__horusTeste.mnNova({ doc: null, cid: id, modelo: 'contrato' }), idA);
await page.waitForTimeout(500); await fechaTudo();
// reabrir a minuta guardada devolve os dois marcados; minuta antiga (só "titular") abre com um marcado
await page.evaluate((d) => window.__horusTeste.mnNova({ doc: d }), Object.assign({ id: dm.id }, dm.data)); await page.waitForTimeout(1200);
check((await T()).titulares.length === 2, 'reabrir a minuta devolve os dois advogados marcados');
await fechaTudo();
const antiga = Object.assign({ id: dm.id }, dm.data); delete antiga.titulares;
await page.evaluate((d) => window.__horusTeste.mnNova({ doc: d }), antiga); await page.waitForTimeout(1200);
check((await T()).titulares.length === 1, 'minuta antiga (só "titular") abre com o advogado marcado');
await fechaTudo();

console.log('\n— Servidor');
const adv = { nome: 'Ana Beatriz Souza Lima', nacionalidade: 'brasileira', estadoCivil: 'solteiro', sexo: 'F', oab: { uf: 'GO', numero: '11111' }, escritorio: 'Rua A, n.º 1, Morrinhos-GO' };
const pessoa = { nome: 'TESTE-MM Helena Prado', nacionalidade: 'brasileira', estadoCivil: 'casada', profissao: 'comerciante', sexo: 'F', rg: '7654321', cpf: '529.982.247-25' };
const base = { data: '2026-12-02', local: 'Morrinhos', endereco: 'Rua das Flores, 10, Morrinhos-GO', contratantes: [pessoa], contratado: { titular: adv, sociedade: { nome: 'Falone Advogados', cnpj: '11.111.111/0001-11', sede: 'Rua A, n.º 1' } }, acao: 'Ação X', objetoResumo: 'ação x', foro: 'Morrinhos', canais: { geral: { telefone: '(64) 3513-1414', email: 'a@b.com.br' }, advogados: [] }, nomeArquivo: 'teste' };
const pdf = (h, extra) => fetch(B + '/api/minutas/pdf', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ modelo: 'contrato', dados: Object.assign({}, base, extra, { honorarios: h }) }) }).then((r) => r.status);
check(await pdf({ modalidade: 'exito', percentual: 20 }, {}) === 200, 'o servidor gera o contrato só de êxito sem forma de pagamento');
check(await pdf({ modalidade: 'exito', percentual: 0 }, {}) === 400, 'e recusa percentual zero');
check(await pdf({ modalidade: 'fixo_exito', total: 5000, parcelas: 2, primeiroVencimento: '2027-01-10', percentual: 30 }, { pagamento: 'pix', chavePix: '11.111.111/0001-11' }) === 200, 'fixo + êxito com Pix: aceito');
check(await pdf({ modalidade: 'fixo_exito', total: 5000, parcelas: 2, primeiroVencimento: '2027-01-10', percentual: 30 }, {}) === 400, 'fixo + êxito sem forma de pagamento: recusado');
check(await pdf({ total: 5000, parcelas: 2, primeiroVencimento: '2027-01-10' }, { pagamento: 'boleto' }) === 200, 'contrato antigo (sem modalidade): continua aceito');

check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
for (const d of (await api('GET', '/api/db/casos')).j.docs || []) if (/TESTE-MM /.test(d.data.cliente || '')) await api('DELETE', '/api/db/casos/' + d.id);
await api('DELETE', '/api/db/escritorio/adv-22222-GO');
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
