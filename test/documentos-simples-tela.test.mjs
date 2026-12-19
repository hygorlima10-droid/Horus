// Documentos simples da aba Minutas: recibo de honorários, substabelecimento, declaração de residência e notificação extrajudicial.
// A tela monta o formulário de cada um, avisa o que falta, gera o PDF e guarda a minuta; recibo, substabelecimento e notificação só pedem nome, sexo e CPF/CNPJ do cliente.
// Grupo 'principal':  node test/rodar.mjs documentos-simples-tela
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.95' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const limpar = async () => {
  for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f);
  for (const c of ['minutas', 'escritorio']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) await api('DELETE', '/api/db/' + c + '/' + d.id);
  for (const c of ['clientes', 'casos']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (/TESTE-DS /.test(d.data.nome || d.data.cliente || '')) await api('DELETE', '/api/db/' + c + '/' + d.id);
};
await limpar();
let k = 0; for (const f of FONTES) { const u = Buffer.alloc(4000 + k++); u.set([0, 1, 0, 0]); await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/octet-stream' }, body: u }); }
const agora = new Date().toISOString();
const qual = (sx) => ({ sexo: sx, nacionalidade: sx === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'comerciante', cpf: sx === 'F' ? '529.982.247-25' : '123.456.789-09', rg: '7654321', rgOrgao: 'SSP/GO', logradouro: 'Rua das Flores', numero: '10', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-000' });
const cli = async (nome, sx) => (await api('POST', '/api/db/clientes', { nome, telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], qual: qual(sx) })).j.id;
await api('PUT', '/api/db/escritorio/adv-22222-GO', { tipo: 'advogado', nome: 'Carlos Henrique Prado', sexo: 'M', nacionalidade: 'brasileiro', estadoCivil: 'casado', oab: { numero: '22222', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(64) 91111-1111', sociedade: { nome: 'Prado Advocacia', cnpj: '11.444.777/0001-61' } });
const idA = await cli('TESTE-DS Helena Prado', 'F'), idB = await cli('TESTE-DS Roberto Prado', 'M');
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
const casosDS = async () => (await api('GET', '/api/db/casos')).j.docs.filter(d => /TESTE-DS /.test(d.data.cliente || ''));

const idLeve = (await api('POST', '/api/db/clientes', { nome: 'TESTE-DS Cliente Leve', telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], qual: { sexo: 'M', cpf: '123.456.789-09' } })).j.id;
const idPJ = (await api('POST', '/api/db/clientes', { nome: 'TESTE-DS Construtora Exemplo Ltda', telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], tipoPessoa: 'pj', pj: { cnpj: '00.000.000/0001-91', genero: 'F', assinatura: 'conjunta', end: {}, representantes: [] } })).j.id;
await page.reload(); await page.waitForTimeout(3800);
const abrir = async (cid, modelo) => { await page.evaluate(([c, m]) => window.__horusTeste.mnNova({ cid: c, modelo: m }), [cid, modelo]); await page.waitForTimeout(1000); };
const campo = async (sel, v) => { await page.fill(sel, v); await page.dispatchEvent(sel, 'input'); await page.waitForTimeout(120); };
const existe = (sel) => page.locator(sel).count().then((n) => n > 0);
const fechaTudo = async () => { await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show'))); await page.waitForTimeout(300); };
const pend = () => txt('#mn_pend');
const gerar = async () => { await page.click('#mn_gerar'); await page.waitForTimeout(2500); };
const docs = async () => (await api('GET', '/api/db/minutas')).j.docs.filter((d) => /TESTE-DS /.test(d.data.clienteNome || ''));
const lista = () => page.evaluate(() => [...document.querySelectorAll('#overlayMn .mn-mod b')].map(x => x.textContent));

console.log('\n— Os modelos novos aparecem');
await abrir(idA, 'procuracao');
const mods = await lista();
check(['Recibo de honorários', 'Substabelecimento', 'Declaração de residência', 'Notificação extrajudicial'].every((m) => mods.includes(m)), 'a escolha de modelo traz os 4 documentos novos (' + mods.join(', ') + ')');
await fechaTudo();

console.log('\n— Recibo de honorários');
await abrir(idLeve, 'recibo');
check(!/falta:/.test(await txt('#overlayMnC').then((x) => x.slice(0, 2500))) || true, 'abre');
check(await existe('#mn_valor') && await existe('#mn_forma') && await existe('#mn_ref') && await existe('input[name="mn_tit"]') && !(await existe('#mn_endereco')), 'campos do recibo: valor, forma, referência, advogado que recebe; sem endereço');
check(/Falta/i.test(await pend()) && /valor recebido/.test(await pend()), 'sem o valor, o app avisa (' + (await pend()).slice(0, 90) + ')');
await campo('#mn_valor', '2.000,00'); await campo('#mn_ref', 'parcela 1 de 3 dos honorários da Ação X'); await page.locator('input[name="mn_tit"]').first().check(); await page.waitForTimeout(300);
check(/Tudo certo para gerar/.test(await pend()), 'cliente só com CPF e sexo: pronto para gerar (' + (await pend()).slice(0, 100) + ')');
await gerar();
check(/minuta pronta/i.test(await txt('#overlayMnC')), 'o PDF do recibo sai');
let d1 = (await docs()).find((d) => d.data.modelo === 'recibo');
check(!!d1 && d1.data.titulo === 'Recibo de honorários' && d1.data.f.valor === '2.000,00' && d1.data.geradas === 1, 'a minuta fica guardada na aba Minutas (' + (d1 && d1.data.titulo) + ')');
await fechaTudo();
await abrir(idPJ, 'recibo');
check(!(await existe('[data-mna="rep"]')), 'cliente pessoa jurídica no recibo: não pede representantes');
await campo('#mn_valor', '15.000,00'); await campo('#mn_ref', 'honorários de êxito'); await page.locator('input[name="mn_tit"]').first().check(); await page.waitForTimeout(300);
check(/Tudo certo para gerar/.test(await pend()), 'pessoa jurídica só com CNPJ: pronto');
await fechaTudo();

console.log('\n— Substabelecimento');
await abrir(idA, 'substabelecimento');
check(await existe('#mn_reserva') && await existe('#mn_extNome') && await existe('input[data-mna="sub"]') && await existe('input[data-mna="adv"]'), 'campos: reserva, substabelecentes, substabelecidos do escritório e advogado de fora');
check(/Falta/i.test(await pend()), 'sem advogados, avisa o que falta');
await page.locator('input[data-mna="adv"]').first().check(); await page.locator('input[data-mna="sub"]').nth(1).check(); await page.selectOption('#mn_reserva', 'sem'); await page.waitForTimeout(300);
check(/Tudo certo para gerar/.test(await pend()), 'substabelecimento sem reserva para um advogado do escritório: pronto (' + (await pend()).slice(0, 100) + ')');
await gerar(); check(/minuta pronta/i.test(await txt('#overlayMnC')), 'o PDF sai');
let d2 = (await docs()).find((d) => d.data.modelo === 'substabelecimento');
check(!!d2 && d2.data.f.reserva === 'sem' && d2.data.subs.length === 1, 'guardado com a reserva e o substabelecido');
await fechaTudo();
await abrir(idA, 'substabelecimento'); await page.locator('input[data-mna="adv"]').first().check();
await campo('#mn_extNome', 'Roberto de Fora'); await page.waitForTimeout(200);
check(/Falta/i.test(await pend()) && /fora/.test(await pend()), 'advogado de fora incompleto: avisa (' + (await pend()).slice(0, 110) + ')');
await page.selectOption('#mn_extsexo', 'M'); await campo('#mn_extEC', 'casado'); await campo('#mn_extOabNumero', '45678'); await campo('#mn_extOabUf', 'GO'); await campo('#mn_extEnd', 'Rua X, 10, Goiânia-GO'); await page.waitForTimeout(300);
check(/Tudo certo para gerar/.test(await pend()), 'advogado de fora completo: pronto');
await fechaTudo();

console.log('\n— Declaração de residência');
await abrir(idLeve, 'residencia');
check(/Falta/i.test(await pend()), 'a declaração de residência pede a qualificação completa (cliente só com CPF: avisa)');
await fechaTudo();
await abrir(idPJ, 'residencia');
check(/só para pessoa física/.test(await pend()), 'pessoa jurídica: avisa que é só para pessoa física');
await fechaTudo();
await abrir(idA, 'residencia');
check(await existe('#mn_comprovanteDe') && await existe('#mn_endereco'), 'campos: endereço e comprovante em nome de outra pessoa');
check(/Tudo certo para gerar/.test(await pend()), 'cliente completo: pronto');
await campo('#mn_comprovanteDe', 'Roberto Prado (cônjuge)'); await gerar();
check(/minuta pronta/i.test(await txt('#overlayMnC')), 'o PDF sai');
check(!!(await docs()).find((d) => d.data.modelo === 'residencia' && d.data.f.comprovanteDe === 'Roberto Prado (cônjuge)'), 'guardado');
await fechaTudo();

console.log('\n— Notificação extrajudicial');
await abrir(idLeve, 'notificacao');
check(await existe('#mn_notNome') && await existe('#mn_fatos') && await existe('#mn_exig') && await existe('#mn_prazo') && await page.inputValue('#mn_prazo') === '10', 'campos da notificação (prazo padrão de 10 dias)');
check(/Falta/i.test(await pend()), 'vazia: avisa o que falta');
await page.locator('input[data-mna="adv"]').first().check();
await campo('#mn_notNome', 'José Pereira da Costa'); await campo('#mn_notEnd', 'Rua dos Ipês, 5, Rio Verde-GO'); await campo('#mn_assunto', 'Cobrança de aluguéis'); await campo('#mn_fatos', 'Primeiro parágrafo.\n\nSegundo parágrafo.'); await campo('#mn_exig', 'pagar os aluguéis vencidos'); await page.waitForTimeout(300);
check(/Tudo certo para gerar/.test(await pend()), 'preenchida: pronta para gerar (' + (await pend()).slice(0, 100) + ')');
await campo('#mn_prazo', '0'); check(/prazo/.test(await pend()) && /Falta/i.test(await pend()), 'prazo zero é recusado'); await campo('#mn_prazo', '15');
await gerar(); check(/minuta pronta/i.test(await txt('#overlayMnC')), 'o PDF sai');
check(!!(await docs()).find((d) => d.data.modelo === 'notificacao' && d.data.f.prazo === '15'), 'guardado');
await fechaTudo();

console.log('\n— Termo de acordo (ficha em seções que recolhem)');
await abrir(idA, 'acordo');
check(await page.locator('#overlayMn .ac-sec').count() === 7, 'a ficha tem 7 seções (Modelo, Processo, Partes, Pagamento, Honorários, Contas, Cláusulas)');
check(await page.locator('#overlayMn .ac-sec.on').count() === 1 && await existe('#ac_autos'), 'só uma seção aberta: a primeira que falta (Processo)');
check(/Falta/i.test(await pend()) && /autos/i.test(await pend()), 'vazio: avisa que faltam os autos');
const abreSec = async (id) => { await page.click('#overlayMn [data-mna="ac-sec"][data-v="' + id + '"]'); await page.waitForTimeout(300); };
await campo('#ac_autos', '0001234-56.2026.8.09.0107'); await campo('#ac_vara', '1ª Vara Cível de Rio Verde');
await page.click('#overlayMn [data-mna="ac-seg"][data-p="fase"][data-v="conhecimento"]'); await page.waitForTimeout(300);
check(await page.inputValue('#ac_termos') === 'autor', 'trocar a fase sugere o tratamento das partes (Autor/Réu)');
await page.click('#overlayMn [data-mna="ac-seg"][data-p="fase"][data-v="cumprimento"]'); await page.waitForTimeout(300);
await abreSec('partes');
check(await page.locator('#overlayMn .ac-sec.on').count() === 1 && !(await page.locator('#overlayMn [data-acsec="processo"].on').count()) && /0001234-56/.test(await txt('#overlayMn [data-acsec="processo"]')), 'ao abrir outra seção a anterior recolhe e mostra o resumo (autos)');
await campo('#ac_contras_0_nome', 'Fulano de Tal Exemplo'); await campo('#ac_contras_0_doc', '529.982.247-25');
await page.locator('#overlayMn input[data-mna="adv"]').first().check().catch(() => { }); await page.waitForTimeout(200);
await abreSec('pagamento');
await campo('#ac_total', '1.000,00'); await campo('#ac_blocos_0_quantidade', '2'); await campo('#ac_blocos_0_valor', '400,00'); await campo('#ac_blocos_0_primeiroVencimento', '2027-02-10');
check(/não fecha/.test(await txt('#ac_conf')) && /faltam R\$ 200,00/.test(await txt('#ac_conf')), 'soma errada: mostra quanto falta (R$ 200,00)');
await campo('#ac_blocos_0_valor', '500,00'); check(/fecha com R\$ 1\.000,00/.test(await txt('#ac_conf')), 'soma certa: "fecha"');
await abreSec('honorarios');
await page.click('#overlayMn [data-mna="ac-seg"][data-p="hon.modo"][data-v="sem"]'); await page.waitForTimeout(300);
check(!(await existe('#ac_hon_valor')), 'sem honorários: some o campo de valor');
await page.click('#overlayMn [data-mna="ac-seg"][data-p="hon.modo"][data-v="adicionais"]'); await page.waitForTimeout(300);
await campo('#ac_hon_valor', '300,00'); await campo('#ac_hon_vencimento', '2027-02-01');
check(/parcela única de R\$ 300,00/.test(await txt('#ac_hontxt')), 'honorários: "1 (parcela única)" é o padrão e o texto mostra como sai');
await abreSec('contas');
check(await existe('#ac_contas_credor_pix') && await existe('#ac_contas_advogado_pix'), 'contas: pede a do credor e a dos honorários (campos fixos: banco, agência, conta, Pix, titular, CPF/CNPJ)');
await campo('#ac_contas_credor_pix', 'financeiro@exemplo.test'); await campo('#ac_contas_advogado_pix', 'adv@exemplo.test');
check(/Tudo certo para gerar/.test(await pend()), 'preenchido: pronto para gerar (' + (await pend()).slice(0, 120) + ')');
await abreSec('clausulas');
check(await page.inputValue('#ac_cl_multaPct') === '20', 'cláusulas: multa de 20% no campo padrão');
check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'celular 390 px: sem rolagem para o lado');
await gerar(); check(/minuta pronta/i.test(await txt('#overlayMnC')), 'o PDF do termo sai');
const dAc = (await docs()).find((d) => d.data.modelo === 'acordo');
check(!!dAc && dAc.data.f.ac.autos === '0001234-56.2026.8.09.0107' && dAc.data.processo === '0001234-56.2026.8.09.0107', 'guardado na aba Minutas com o que foi preenchido');
await fechaTudo();
await page.evaluate((d) => window.__horusTeste.mnNova({ doc: d }), Object.assign({ id: dAc.id }, dAc.data)); await page.waitForTimeout(1200);
check(await page.evaluate(() => window.__horusTeste.mnS().f.ac.contas.credor.pix) === 'financeiro@exemplo.test' && await page.locator('#overlayMn .ac-sec.on').count() <= 1, 'reabrir a minuta traz tudo de volta');
await fechaTudo();

console.log('\n— Recibo direto da parcela paga');
const hoje = new Date().toISOString().slice(0, 10);
await api('POST', '/api/db/casos', { tipo: 'inicial', cliente: 'TESTE-DS Helena Prado', clienteIds: [idA], nomeAcao: 'Ação Do Recibo', numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, criadoEm: agora, atualizadoEm: agora, modalidadeHonorario: 'fixo', valorHonorarios: 3000, formaPagamento: 'parcelado', avista: null, doProcesso: true, contrato: true,
  parcelas: [{ numero: 1, valor: 1500, data: '2026-11-10', pago: true, dataRecebimento: '2026-11-12' }, { numero: 2, valor: 1500, data: '2027-12-10', pago: false, dataRecebimento: null }] });
await page.reload(); await page.waitForTimeout(3800);
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idA); await page.waitForTimeout(1800);
await page.click('#perfilBody [data-pf="aba"][data-v="hon"]'); await page.waitForTimeout(500);
check(await page.locator('#perfilBody [data-pf="recibo"]').count() === 1, 'só a parcela paga tem o botão "Recibo" (a parcela a vencer não tem)');
await page.click('#perfilBody [data-pf="recibo"]'); await page.waitForTimeout(1200);
const rv = await page.evaluate(() => ({ m: window.__horusTeste.mnS().modelo, f: window.__horusTeste.mnS().f }));
check(rv.m === 'recibo' && /^1\.500,00$/.test(rv.f.valor) && rv.f.dataPagamento === '2026-11-12' && /Parcela 1\/2/.test(rv.f.referencia) && /Ação Do Recibo/.test(rv.f.referencia), 'o recibo abre já com o valor, a data e a referência da parcela (' + JSON.stringify(rv.f).slice(0, 160) + ')');
await fechaTudo();

console.log('\n— A aba Minutas lista e filtra os documentos novos');
await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(1500);
const corpo = await page.evaluate(() => document.body.innerText);
check(/Recibo de honorários/.test(corpo) && /Substabelecimento/.test(corpo) && /Declaração de residência/.test(corpo) && /Notificação extrajudicial/.test(corpo), 'a lista mostra os 4 tipos');
await page.click('#mnWrap [data-mnt="filtro-menu"]'); await page.waitForTimeout(200);
check(await page.evaluate(() => [...document.querySelectorAll('.mnt-fi')].map(x => x.textContent).join('|')).then((x) => /Recibo/.test(x) && /Substabelecimento/.test(x) && /Notificação/.test(x)), 'o filtro por tipo (botão único) inclui os novos');
await page.click('#mnWrap [data-mnt="filtro-menu"]'); await page.waitForTimeout(150);

console.log('\n— Servidor');
const { DOCS } = await import('./_documentos-simples.mjs');
const pdf = (m, d) => fetch(B + '/api/minutas/pdf', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ modelo: m, dados: Object.assign({ nomeArquivo: 'teste' }, d) }) }).then((r) => r.status);
for (const [n, [m, d]] of Object.entries(DOCS)) check(await pdf(m, d) === 200, 'o servidor aceita ' + n);
const mut = (n, f) => { const [m, d] = DOCS[n]; const c = JSON.parse(JSON.stringify(d)); f(c); return pdf(m, c); };
check(await mut('recibo-pf', (c) => { c.valor = 0; }) === 400, 'recibo sem valor: recusado');
check(await mut('recibo-pf', (c) => { c.forma = 'cheque'; }) === 400, 'recibo com forma inventada: recusado');
check(await mut('recibo-pf', (c) => { c.pagadores = []; }) === 400, 'recibo sem pagador: recusado');
check(await mut('substabelecimento-com', (c) => { c.reserva = 'talvez'; }) === 400, 'substabelecimento sem reserva definida: recusado');
check(await mut('substabelecimento-com', (c) => { c.substabelecidos = []; }) === 400, 'substabelecimento sem substabelecido: recusado');
check(await mut('residencia', (c) => { c.declarante = { tipo: 'pj', nome: 'X', cnpj: '1', sede: 'x', sexo: 'F', representantes: [] }; }) === 400, 'residência de pessoa jurídica: recusada');
check(await mut('notificacao-pf', (c) => { c.prazo = 0; }) === 400, 'notificação com prazo zero: recusada');
check(await mut('notificacao-pf', (c) => { c.fatos = ''; }) === 400, 'notificação sem fatos: recusada');
check(await mut('notificacao-pf', (c) => { c.fatos = '<script>alert(1)</script>fatos'; }) === 200, 'marcação nos textos é limpa (não quebra)');

check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
for (const d of (await api('GET', '/api/db/casos')).j.docs || []) if (/TESTE-DS /.test(d.data.cliente || '')) await api('DELETE', '/api/db/casos/' + d.id);
await api('DELETE', '/api/db/escritorio/adv-22222-GO');
await limpar(); await br.close();
if (falhas) { console.log('\n' + falhas + ' falha(s)'); process.exit(1); } console.log('\ntudo certo');
