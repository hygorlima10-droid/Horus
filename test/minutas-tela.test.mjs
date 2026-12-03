// "Gerar minuta" no perfil do cliente: modelo, pessoas, advogados, dados do contrato, pendências, envio ao servidor e a folha com o PDF; e o envio das fontes nas Configurações.
// Use: node test/rodar.mjs minutas-tela   (servidor do grupo 'principal' com MINUTAS_RENDERIZADOR_TESTE=1)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.80' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const limpar = async () => {
  for (const d of (await api('GET', '/api/db/minutas')).j.docs || []) await api('DELETE', '/api/db/minutas/' + d.id);   // as minutas geradas ficam guardadas
  for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f);
  for (const d of (await api('GET', '/api/db/escritorio')).j.docs || []) await api('DELETE', '/api/db/escritorio/' + d.id);
  for (const d of (await api('GET', '/api/db/clientes')).j.docs || []) if (/^TESTE-MN /.test(d.data.nome)) await api('DELETE', '/api/db/clientes/' + d.id);
};
await limpar();
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const qual = (sx, n, cpf, rg) => ({ sexo: sx, nacionalidade: sx === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'produtor rural', cpf, rg, rgOrgao: 'SSP/GO', logradouro: 'Fazenda Exemplo', numero: 's/n', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' });
const agora = new Date().toISOString();
const cli = async (nome, q) => (await api('POST', '/api/db/clientes', { nome, telefone: '', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], ...(q ? { qual: q } : {}) })).j.id;
const idMaria = await cli('TESTE-MN Maria das Dores', qual('F', 'Maria', '529.982.247-25', '7654321'));
const idJoao = await cli('TESTE-MN João Carlos', qual('M', 'João', '123.456.789-09', '1234567'));
const idVazio = await cli('TESTE-MN Sem Ficha', null);
await api('PUT', '/api/db/escritorio/firma', { tipo: 'firma', nome: 'Escritório Teste', local: 'Morrinhos', telefone: '(00) 0000-0000', whatsapp: '(00) 90000-9999', email: 'contato@exemplo.com.br', end: { logradouro: 'Rua Exemplo', numero: '100', bairro: 'Centro', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' } });
await api('PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(00) 90000-0000', assinatura: png, sociedade: { nome: 'Souza Lima Sociedade Individual de Advocacia', cnpj: '11.222.333/0001-81' } });
await api('PUT', '/api/db/escritorio/adv-22222-GO', { tipo: 'advogado', nome: 'Carlos Eduardo Prado', sexo: 'M', nacionalidade: 'brasileiro', estadoCivil: 'casado', oab: { numero: '22222', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(00) 90000-1111' });
await api('PUT', '/api/db/escritorio/adv-33333-GO', { tipo: 'advogado', nome: 'Incompleto Teste', oab: { numero: '33333', uf: 'GO' } });

const br = await chromium.launch(); const page = await (await br.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\.|viacep/, x => x.abort());
const erros = []; page.on('pageerror', e => erros.push(e.message));
const pedidos = []; page.on('request', rq => { if (/\/api\/minutas\/pdf/.test(rq.url()) && rq.method() === 'POST') pedidos.push(JSON.parse(rq.postData())); });
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const txt = (sel) => page.locator(sel).innerText();
const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, sel);

console.log('\n— o gerador sem as fontes (e o envio delas pelas Configurações)');
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idMaria); await page.waitForTimeout(600);
check(await page.evaluate(() => !!document.querySelector('#perfilBody [data-pf="minuta"]')), 'o perfil do cliente tem o botão "Gerar minuta"');
await page.click('#perfilBody [data-pf="minuta"]'); await page.waitForTimeout(1500);
check(await vis('#overlayMn.show') && /ainda não está pronto/.test(await txt('#overlayMnC')) && /faltam as fontes/.test(await txt('#overlayMnC')), 'sem as fontes a tela avisa que o gerador não está pronto');
check(await page.evaluate(() => document.getElementById('mn_gerar').disabled), 'e o botão Gerar PDF fica desligado');
await page.click('#overlayMn [data-mna="fechar"]');
await page.evaluate(() => window.__horusTeste.esqAbrir()); await page.waitForTimeout(1500);
check(/0 de 5/.test(await txt('#overlayEsqC')) && /C:\\Windows\\Fonts/.test(await txt('#overlayEsqC')), 'Configurações › Advogados e escritório mostra "Fontes das minutas (0 de 5)" e onde achar os arquivos');
const ttf = (k) => { const b = Buffer.alloc(4000 + k); b.set([0, 1, 0, 0]); return b; };
await page.setInputFiles('#esq_fontes', [{ name: 'segoeui.ttf', mimeType: 'font/ttf', buffer: ttf(0) }, { name: 'segoeuib.ttf', mimeType: 'font/ttf', buffer: ttf(1) }, { name: 'segoeuii.ttf', mimeType: 'font/ttf', buffer: ttf(2) }, { name: 'segoeuiz.ttf', mimeType: 'font/ttf', buffer: ttf(3) }, { name: 'seguisbi.ttf', mimeType: 'font/ttf', buffer: ttf(4) }, { name: 'arial.ttf', mimeType: 'font/ttf', buffer: ttf(5) }]);
await page.waitForTimeout(2500);
check(/5 fonte\(s\) enviada\(s\)/.test(await txt('#overlayEsqC')) && /arial\.ttf \(nome não reconhecido\)/.test(await txt('#overlayEsqC')), 'enviar os arquivos do Windows: 5 aceitos (segoeuiz.ttf vira o negrito itálico) e o que não é da lista é recusado com motivo');
check(/5 de 5/.test(await txt('#overlayEsqC')) && (await api('GET', '/api/minutas/ativos')).j.pronto === true, 'o servidor passa a mostrar as 5 fontes e o gerador pronto');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));

console.log('\n— procuração');
await page.evaluate((id) => window.__horusTeste.mnAbrir(id), idMaria); await page.waitForTimeout(1500);
check(/Maria das Dores/.test(await txt('#overlayMnC')) && /ficha completa/.test(await txt('#overlayMnC')), 'a pessoa principal aparece com "ficha completa"');
check(await page.evaluate(() => [...document.querySelectorAll('#overlayMnC [data-mna="adv"]')].map(i => i.value + ':' + i.checked).join()) === 'adv-11111-GO:true,adv-22222-GO:true,adv-33333-GO:false', 'os advogados completos já vêm marcados; o incompleto não');
check(/Tudo certo para gerar/.test(await txt('#mn_pend')) && await page.evaluate(() => !document.getElementById('mn_gerar').disabled), 'com tudo cadastrado: "Tudo certo" e o botão liga');
check(await page.inputValue('#mn_local') === 'Morrinhos' && /Fazenda Exemplo, s\/n\.º/.test(await page.inputValue('#mn_endereco')), 'cidade vem do escritório e o endereço da ficha do cliente');
await page.click('#overlayMn [data-mna="addabrir"]'); await page.fill('#mn_busca', 'joão'); await page.waitForTimeout(200);
check(/TESTE-MN João Carlos/.test(await txt('#mn_buscalista')) && !/Maria das Dores/.test(await txt('#mn_buscalista')), 'incluir outra pessoa: a busca acha o cliente e não repete a principal');
await page.click('#mn_buscalista [data-mna="add"]'); await page.waitForTimeout(300);
check(/João Carlos/.test(await txt('#overlayMnC')), 'o segundo outorgante entra na lista');
if (process.env.FOTOS) { await page.evaluate(() => document.getElementById('overlayMnC').scrollTo(0, 0)); await page.screenshot({ path: process.env.FOTOS + '/minuta-1.png' }); await page.evaluate(() => document.getElementById('mn_especial').scrollIntoView()); await page.screenshot({ path: process.env.FOTOS + '/minuta-2.png' }); }
await page.fill('#mn_especial', 'Poderes especiais para desistir.');
await page.click('#mn_gerar'); await page.waitForTimeout(1500);
const p1 = pedidos[pedidos.length - 1];
check(!!p1 && p1.modelo === 'procuracao' && p1.dados.outorgantes.length === 2 && p1.dados.outorgantes[0].estadoCivil === 'casada' && p1.dados.outorgantes[1].estadoCivil === 'casado' && p1.dados.outorgados.length === 2 && p1.dados.outorgados[0].sociedade.cnpj === '11.222.333/0001-81' && !p1.dados.outorgados[1].sociedade && p1.dados.especial === 'Poderes especiais para desistir.' && /^\d{4}-\d{2}-\d{2}$/.test(p1.dados.data) && p1.dados.local === 'Morrinhos', 'o pedido leva dois outorgantes (casada/casado), dois advogados, poderes especiais, data e cidade');
check(!/assinatura/.test(JSON.stringify(p1.dados)), 'a imagem da assinatura não viaja no pedido da procuração');
check(/Minuta pronta/i.test(await txt('#overlayMnC')) && await vis('#overlayMnC a[download]') && await vis('#overlayMnC a[target="_blank"]'), 'a folha mostra "Minuta pronta" com "Abrir o PDF" e "Baixar"');
const res = await page.evaluate(() => window.__horusTeste.mnS().resultado);
check(res && res.tipo === 'application/pdf' && res.tamanho > 10 && /Procuração - TESTE-MN Maria/.test(res.nome), 'o arquivo é um PDF com o nome "' + (res && res.nome) + '"');

console.log('\n— contrato');
await page.click('#overlayMn [data-mna="outra"]'); await page.waitForTimeout(300);
await page.click('#overlayMn [data-mna="modelo"][data-v="contrato"]'); await page.waitForTimeout(300);
check(await page.evaluate(() => (document.querySelector('input[data-mna="titular"]:checked') || {}).value) === 'adv-11111-GO', 'o único advogado com sociedade já vem como titular');
check(/ação/.test(await txt('#mn_pend')) && /valor dos honorários/.test(await txt('#mn_pend')) && await page.evaluate(() => document.getElementById('mn_gerar').disabled), 'campos do contrato em branco: a lista mostra o que falta e o botão fica desligado');
await page.fill('#mn_acao', 'Ação Anulatória de Leilão Extrajudicial'); await page.dispatchEvent('#mn_acao', 'change');
check(await page.inputValue('#mn_objeto') === 'propositura e acompanhamento de Ação Anulatória de Leilão Extrajudicial', 'o resumo do objeto é sugerido a partir da ação');
await page.fill('#mn_total', '70.000,00'); await page.fill('#mn_parcelas', '7'); await page.fill('#mn_primeiroVencimento', '2026-12-30');
check(/chave Pix/.test(await (async () => { await page.selectOption('#mn_pag', 'pix'); await page.waitForTimeout(300); return txt('#mn_pend'); })()), 'escolher Pix pede a chave Pix');
await page.selectOption('#mn_pag', 'boleto'); await page.waitForTimeout(300);
check(/Tudo certo/.test(await txt('#mn_pend')), 'preenchido: "Tudo certo"');
await page.click('#mn_gerar'); await page.waitForTimeout(500); if (await page.locator('#mnDlg').count()) await page.click('#mnDlg [data-mna="so-gerar"]'); await page.waitForTimeout(1500);   /* contrato sem honorários cadastrados: a pergunta aparece; aqui só se quer o PDF */
const p2 = pedidos[pedidos.length - 1];
check(p2.modelo === 'contrato' && p2.dados.honorarios.total === 70000 && p2.dados.honorarios.parcelas === 7 && p2.dados.honorarios.primeiroVencimento === '2026-12-30' && p2.dados.pagamento === 'boleto' && p2.dados.foro === 'Morrinhos' && p2.dados.contratados.length === 1 && p2.dados.contratados[0].assinaturaDe === '11111-GO' && p2.dados.contratados[0].sociedade.nome.startsWith('Souza Lima') && p2.dados.contratantes.length === 2, 'o pedido do contrato leva honorários, forma de pagamento, foro, titular com sociedade, a referência da assinatura e os dois contratantes (a pessoa incluída na procuração continua) ' + JSON.stringify({ m: p2.modelo, h: p2.dados.honorarios, pg: p2.dados.pagamento, f: p2.dados.foro, a: p2.dados.assinaturaDe, s: p2.dados.contratado && p2.dados.contratado.sociedade, n: p2.dados.contratantes && p2.dados.contratantes.length }));
check(p2.dados.canais.geral.email === 'contato@exemplo.com.br' && p2.dados.canais.geral.telefone === '(00) 90000-9999' && p2.dados.canais.advogados.length === 2 && p2.dados.canais.advogados[0].tratamento === 'Dra.', 'canais oficiais: WhatsApp e e-mail do escritório e WhatsApp dos dois advogados');

console.log('\n— vistas e declaração');
await page.click('#overlayMn [data-mna="outra"]'); await page.click('#overlayMn [data-mna="modelo"][data-v="vistas"]'); await page.waitForTimeout(300);
check(/número dos autos/.test(await txt('#mn_pend')), 'vistas sem autos: aponta o que falta');
await page.fill('#mn_autos', '0000000-00.2026.8.09.0000'); await page.click('#mn_gerar'); await page.waitForTimeout(1200);
check(pedidos[pedidos.length - 1].modelo === 'vistas' && pedidos[pedidos.length - 1].dados.autos === '0000000-00.2026.8.09.0000', 'vistas: o número dos autos vai no pedido');
await page.click('#overlayMn [data-mna="outra"]'); await page.click('#overlayMn [data-mna="modelo"][data-v="declaracao"]'); await page.waitForTimeout(300);
check(await page.locator('#overlayMn [data-mna="addabrir"]').count() === 0 && await page.locator('#overlayMn [data-mna="adv"]').count() === 0, 'declaração: só o declarante, sem advogados e sem incluir outras pessoas');
await page.click('#mn_gerar'); await page.waitForTimeout(1200);
check(pedidos[pedidos.length - 1].modelo === 'declaracao' && pedidos[pedidos.length - 1].dados.declarante.nome === 'TESTE-MN Maria das Dores', 'declaração: gerada com o declarante');

console.log('\n— cliente sem a ficha');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
await page.evaluate((id) => window.__horusTeste.mnAbrir(id), idVazio); await page.waitForTimeout(1500);
check(/falta: sexo/.test(await txt('#overlayMnC')) && await page.evaluate(() => document.getElementById('mn_gerar').disabled), 'cliente sem ficha: mostra o que falta e não deixa gerar');
await page.click('#overlayMnC [data-mna="ficha"]'); await page.waitForTimeout(500);
check(await vis('#overlayClienteEdit.show'), '"Completar" abre o cadastro do cliente');
check(erros.length === 0, 'nenhum erro no navegador' + (erros.length ? ': ' + erros.join(' | ') : ''));
await limpar(); await br.close();
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
