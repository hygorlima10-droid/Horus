// Auditoria de LAYOUT da aba Minutas e das telas que nascem dela (folha da minuta em todos os modelos, escolha de cliente, resultado, erro, cadastro de cliente PF/PJ,
// seções nos perfis, Configurações › Advogados e escritório), no celular (390 px), no tablet (768 px) e no desktop (1280 px): sem rolagem lateral, nada fora da tela, nada cortado,
// alvos de toque do tamanho certo, botões sem sobreposição e sem texto espremido.  Com FOTOS=<pasta> grava uma foto de cada estado.
// Use: node test/rodar.mjs layout-minutas   (servidor do grupo 'principal' com MINUTAS_RENDERIZADOR_TESTE=1)
import { createRequire } from 'node:module';
import { auditar, relatar } from './_layout.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.83' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const NUM = '0000123-45.2026.8.09.0004';
const limpar = async () => {
  for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f);
  for (const d of (await api('GET', '/api/db/casos')).j.docs || []) if (/TESTE-LM /.test(d.data.cliente || '')) await api('DELETE', '/api/db/casos/' + d.id);
  for (const c of ['minutas', 'escritorio', 'processos']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (c !== 'processos' || d.data.numero === NUM) await api('DELETE', '/api/db/' + c + '/' + d.id);
  for (const d of (await api('GET', '/api/db/clientes')).j.docs || []) if (/^TESTE-LM /.test(d.data.nome)) await api('DELETE', '/api/db/clientes/' + d.id);
  for (const d of (await api('GET', '/api/atendimentos')).j.itens || []) if (/^TESTE-LM /.test(d.titulo || '')) await api('DELETE', '/api/atendimentos/' + d.id);
};
await limpar();
const ttf = (k) => { const u = Buffer.alloc(4000 + k); u.set([0, 1, 0, 0]); return u; };
let k = 0; for (const f of FONTES) await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/octet-stream' }, body: ttf(k++) });
const agora = new Date().toISOString();
const qual = (sx, cpf, rg) => ({ sexo: sx, nacionalidade: sx === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'produtor rural', cpf, rg, rgOrgao: 'SSP/GO', logradouro: 'Fazenda Exemplo', numero: 's/n', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' });
const rep = (cargo, nome, sx, cpf, rg) => ({ cargo, nome, nacionalidade: sx === 'M' ? 'brasileiro' : 'brasileira', estadoCivil: 'casado', profissao: 'empresário', sexo: sx, rg, cpf, rgOrgao: 'SSP/GO' });
const cli = async (nome, extra) => (await api('POST', '/api/db/clientes', { nome, telefone: '(64) 99999-0000', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], ...extra })).j.id;
const idMaria = await cli('TESTE-LM Maria Aparecida dos Santos Oliveira da Silva', { qual: qual('F', '529.982.247-25', '7654321') });
const idJoao = await cli('TESTE-LM João Carlos da Silva', { qual: qual('M', '123.456.789-09', '1234567') });
const idCoop = await cli('TESTE-LM A CONSTRUTORA E MULT CASA MATERIAIS PARA CONSTRUCAO LTDA.', { tipoPessoa: 'pj', pj: { cnpj: '00.000.000/0001-91', genero: 'F', assinatura: 'conjunta', end: { logradouro: 'Avenida Exemplo', numero: '500', bairro: 'Centro', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' }, representantes: [rep('Presidente', 'João Carlos da Silva', 'M', '529.982.247-25', '1234567'), rep('Vice-Presidente', 'Maria das Dores da Silva', 'F', '123.456.789-09', '7654321')] } });
await cli('TESTE-LM Alexandre', {}); await cli('TESTE-LM Complem', { tipoPessoa: 'pj', pj: {} });
for (const n of ['Beatriz Fernandes', 'Carlos Eduardo Prado', 'Daniela Moura', 'Eduardo Lima', 'Fabiana Rocha']) await cli('TESTE-LM ' + n, { qual: qual('F', '529.982.247-25', '1') });
await api('PUT', '/api/db/escritorio/firma', { tipo: 'firma', local: 'Morrinhos', telefone: '(64) 3513-1414', whatsapp: '(64) 99999-9999', email: 'contato@exemplo.com.br', site: 'exemplo.com.br', end: { logradouro: 'Av. Doutor Gumercindo Otero', complemento: 'Qd. I, Lt. 119', bairro: 'Centro', cidade: 'Morrinhos', uf: 'GO', cep: '75.650-079' } });
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
await api('PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(64) 90000-0000', assinatura: png, sociedade: { nome: 'Souza Lima Sociedade Individual de Advocacia', cnpj: '11.222.333/0001-81' } });
await api('PUT', '/api/db/escritorio/adv-22222-GO', { tipo: 'advogado', nome: 'Carlos Eduardo Prado', sexo: 'M', nacionalidade: 'brasileiro', estadoCivil: 'casado', oab: { numero: '22222', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(64) 90000-1111' });
await api('PUT', '/api/db/escritorio/adv-33333-GO', { tipo: 'advogado', nome: 'Incompleto Teste', oab: { numero: '33333', uf: 'GO' } });
await api('POST', '/api/db/processos', { numero: NUM, partes: 'Maria x Banco', orgao: 'TJGO · Morrinhos', classe: 'Procedimento comum', clienteIds: [idMaria, idJoao], honorarios: 'sem', arquivado: false, origem: 'manual', criadoEm: agora });
const at = await api('POST', '/api/atendimentos', { titulo: 'TESTE-LM Consulta sobre contrato', clienteId: idMaria }); const atId = at.j && (at.j.id || (at.j.atendimento && at.j.atendimento.id));
const mk = (i, mod, tit, cid, nome, extra) => api('PUT', '/api/db/minutas/lm-' + i, { cid, clienteNome: nome, outros: [], outrosNomes: [], modelo: mod, titulo: tit, processo: '', atendimentoId: '', f: { data: '2026-12-01' }, advs: [], titular: '', canais: [], assinam: {}, criadoEm: agora, atualizadoEm: new Date(Date.now() - i * 3600e3).toISOString(), geradoEm: agora, geradas: 1, ...extra });
await mk(1, 'procuracao', 'Procuração', idMaria, 'TESTE-LM Maria Aparecida dos Santos Oliveira da Silva', { outrosNomes: ['TESTE-LM João Carlos da Silva'], processo: NUM });
await mk(2, 'contrato', 'Contrato de honorários', idCoop, 'TESTE-LM A CONSTRUTORA E MULT CASA MATERIAIS PARA CONSTRUCAO LTDA.', { f: { data: '2026-12-01', acao: 'Ação Anulatória de Leilão Extrajudicial com pedido de tutela de urgência' }, geradas: 3 });
await mk(3, 'vistas', 'Procuração para vistas', idJoao, 'TESTE-LM João Carlos da Silva', { processo: NUM, geradoEm: '', geradas: 0 });
await mk(4, 'declaracao', 'Declaração de hipossuficiência', idMaria, 'TESTE-LM Maria Aparecida dos Santos Oliveira da Silva', {});
await mk(5, 'procuracao', 'Procuração', idJoao, 'TESTE-LM João Carlos da Silva', { geradoEm: '', geradas: 0 });
await mk(6, 'contrato', 'Contrato de honorários', idMaria, 'TESTE-LM Maria Aparecida dos Santos Oliveira da Silva', { f: { acao: 'Ação de Cobrança' }, processo: NUM });
const casoLm = (await api('POST', '/api/db/casos', { tipo: 'inicial', cliente: 'TESTE-LM Maria Aparecida dos Santos Oliveira da Silva', clienteIds: [idMaria], nomeAcao: 'Ação de Cobrança', numeroProcesso: '', origem: 'proprio', prioridade: 'normal', status: 'pendente', statusDesde: agora, modalidadeHonorario: 'fixo', valorHonorarios: 6000, formaPagamento: 'parcelado', avista: null, parcelas: [1, 2, 3].map((n) => ({ numero: n, valor: 2000, data: '2026-12-1' + n, pago: n === 1 })), observacoes: '', concluido: false, criadoEm: agora, atualizadoEm: agora })).j.id;
await api('PUT', '/api/db/minutas/lm-6', { ...(await api('GET', '/api/db/minutas')).j.docs.find(d => d.id === 'lm-6').data, casoId: casoLm, f: { data: '2026-12-01', acao: 'Ação de Cobrança', objetoResumo: 'propositura e acompanhamento de Ação de Cobrança', total: '7.000,00', parcelas: '2', primeiroVencimento: '2027-01-10', pagamento: 'boleto' } });

const br = await chromium.launch(); const erros = [];
const VIEWS = [['celular', 390, 844, true], ['tablet', 768, 1024, false], ['desktop', 1280, 900, false]];
for (const [vn, w, h, cel] of VIEWS) {
  console.log('\n══ ' + vn + ' (' + w + ' px) ══');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/Sao_Paulo', hasTouch: cel, isMobile: cel });
  const page = await ctx.newPage(); page.on('pageerror', e => erros.push(vn + ': ' + e.message)); await page.route(/fonts\.|viacep/, x => x.abort());
  await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
  await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
  const foto = async (nome) => { if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/lm-' + vn + '-' + nome + '.png' }); };
  const fecharTudo = () => page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
  const aud = async (rotulo, regiao, nome, extra) => { await page.waitForTimeout(250); await foto(nome); relatar(check, vn + ': ' + rotulo, await auditar(page, regiao, { celular: cel, ...(extra || {}) })); };
  const irAba = async (t) => { await fecharTudo(); await page.evaluate((t) => document.querySelector('#drawer [data-tab="' + t + '"]').click(), t); await page.waitForTimeout(900); };

  // ---- a aba Minutas ----
  await irAba('minutas'); await aud('aba Minutas com a lista (cartões, filtros, busca)', '#bodyMinutas', 'aba');
  await page.fill('#mnBusca', 'zzzz'); await page.waitForTimeout(250); await aud('busca sem resultado', '#bodyMinutas', 'aba-busca'); await page.fill('#mnBusca', ''); await page.waitForTimeout(200);
  await page.click('#mnWrap [data-mnt="apagar"] >> nth=0'); await aud('cartão pedindo a confirmação de exclusão', '#bodyMinutas', 'aba-apagar'); await page.click('#mnWrap [data-mnt="apagar-nao"]');
  // ---- escolher o cliente ----
  await page.click('#mnWrap [data-mnt="nova"]'); await page.waitForTimeout(900); await aud('Nova minuta: escolher o cliente (lista de clientes)', '#overlayMn .modal', 'picker');
  await page.fill('#mn_cbusca', 'teste-lm'); await page.waitForTimeout(250); await aud('escolher o cliente, com a busca preenchida', '#overlayMn .modal', 'picker-busca');
  // ---- a ficha da minuta em cada modelo ----
  const modelos = [['procuracao', 'Procuração'], ['vistas', 'Procuração para vistas'], ['declaracao', 'Declaração'], ['contrato', 'Contrato de honorários']];
  for (const [id, rot] of modelos) {
    await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: window.__m }), idMaria); await page.waitForTimeout(900);
    await page.click('#overlayMn [data-mna="modelo"][data-v="' + id + '"]'); await page.waitForTimeout(300);
    if (id === 'contrato') { await page.fill('#mn_acao', 'Ação Anulatória de Leilão Extrajudicial'); await page.dispatchEvent('#mn_acao', 'change'); await page.fill('#mn_total', '70.000,00'); await page.fill('#mn_parcelas', '7'); await page.selectOption('#mn_pag', 'pix'); }
    await aud('ficha da minuta: ' + rot + ' (cliente pessoa física)', '#overlayMn .modal', 'ficha-' + id);
  }
  await page.click('#overlayMn [data-mna="addabrir"]').catch(() => { });
  await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c }), idMaria); await page.waitForTimeout(900);
  await page.click('#overlayMn [data-mna="addabrir"]'); await page.waitForTimeout(300); await aud('ficha da minuta com a busca de "outra pessoa" aberta', '#overlayMn .modal', 'ficha-outra');
  await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: 'contrato' }), idCoop); await page.waitForTimeout(900); await aud('ficha da minuta: cliente PESSOA JURÍDICA com representantes (procuração)', '#overlayMn .modal', 'ficha-pj');
  await page.click('#overlayMn [data-mna="modelo"][data-v="contrato"]'); await page.waitForTimeout(300); await aud('ficha da minuta: contrato de pessoa jurídica', '#overlayMn .modal', 'ficha-pj-contrato');
  // modalidades de honorários (Fase C): cada uma muda os campos do contrato
  for (const [m, rot] of [['fixo_exito', 'fixo + êxito'], ['exito', 'só êxito'], ['fixo_no_exito', 'valor fixo no êxito'], ['desfecho', 'por desfecho']]) {
    await page.selectOption('#mn_modal', m); await page.waitForTimeout(400); await aud('ficha da minuta: contrato com honorários ' + rot, '#overlayMn .modal', 'ficha-contrato-' + m);
  }
  await page.selectOption('#mn_modal', 'fixo'); await page.waitForTimeout(300);
  // documentos simples (recibo, substabelecimento, declaração de residência, notificação)
  for (const [m, rot] of [['recibo', 'recibo de honorários'], ['substabelecimento', 'substabelecimento'], ['residencia', 'declaração de residência'], ['notificacao', 'notificação extrajudicial']]) {
    await page.click('#overlayMn [data-mna="modelo"][data-v="' + m + '"]'); await page.waitForTimeout(400); await aud('ficha da minuta: ' + rot, '#overlayMn .modal', 'ficha-' + m);
  }
  // pendências, erro e gerador sem fontes
  await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c }), (await api('GET', '/api/db/clientes')).j.docs.find(d => d.data.nome === 'TESTE-LM Alexandre').id); await page.waitForTimeout(900); await aud('ficha com cliente sem ficha (lista "falta" + botão Completar)', '#overlayMn .modal', 'ficha-falta');
  await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c }), idMaria); await page.waitForTimeout(900);
  await page.evaluate(() => { window.__horusTeste.mnS().erro = 'Não consegui gerar: O gerador de PDF recusou o pedido, tente de novo em instantes.'; window.__horusTeste.mnDesenhar(); }); await aud('ficha com a mensagem de erro', '#overlayMn .modal', 'ficha-erro');
  await page.evaluate(() => { window.__horusTeste.mnS().erro = ''; window.__horusTeste.mnDesenhar(); });
  await page.click('#mn_gerar'); await page.waitForTimeout(1500); await aud('resultado: Minuta pronta (Abrir / Baixar)', '#overlayMn .modal', 'resultado');
  // ---- central financeira: contrato ligado à Inicial (com divergência), lista e perfil com a situação financeira ----
  await fecharTudo(); await page.evaluate(() => window.__horusTeste.mnNova({ doc: Object.assign({ id: 'lm-6' }, window.__lm6) })).catch(() => { });
  const d6 = (await api('GET', '/api/db/minutas')).j.docs.find(d => d.id === 'lm-6'); await page.evaluate((d) => window.__horusTeste.mnNova({ doc: Object.assign({ id: d.id }, d.data) }), d6); await page.waitForTimeout(1000);
  await aud('ficha do contrato ligado à Inicial, com valores diferentes (botões Usar / Atualizar)', '#overlayMn .modal', 'ficha-contrato-ligado');
  // a pergunta ao gerar o PDF de um contrato sem honorários cadastrados
  await fecharTudo(); await page.evaluate((c) => window.__horusTeste.mnNova({ cid: c, modelo: 'contrato' }), idCoop); await page.waitForTimeout(900);
  await page.fill('#mn_acao', 'Ação Anulatória de Leilão'); await page.dispatchEvent('#mn_acao', 'change'); await page.fill('#mn_total', '70.000,00'); await page.dispatchEvent('#mn_total', 'change'); await page.fill('#mn_parcelas', '7'); await page.dispatchEvent('#mn_parcelas', 'change'); await page.fill('#mn_primeiroVencimento', '2027-01-10'); await page.dispatchEvent('#mn_primeiroVencimento', 'change');
  await page.locator('#overlayMn input[data-mna="canal"]').first().check().catch(() => { }); await page.locator('#overlayMn input[data-mna="titular"]').first().check().catch(() => { }); await page.waitForTimeout(300);
  await page.evaluate(() => { const b = document.getElementById('mn_gerar'); if (b) { b.disabled = false; b.click(); } }); await page.waitForTimeout(500);
  if (await page.locator('#mnDlg').count()) await aud('pergunta ao gerar o contrato: cadastrar os honorários?', '#mnDlg .mn-dlgbox', 'pergunta-honorarios'); else check(false, vn + ': a pergunta não abriu');
  await fecharTudo(); await page.evaluate(() => { const d = document.getElementById('mnDlg'); if (d) d.remove(); });
  await fecharTudo(); await irAba('minutas'); await aud('lista de Minutas com a situação financeira dos contratos', '#bodyMinutas', 'aba-financeira');
  await fecharTudo(); await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idCoop); await page.waitForTimeout(800); await page.click('#perfilBody [data-pf="aba"][data-v="min"]').catch(() => { }); await aud('perfil com o aviso de contrato sem lançamento', '#overlayClientePerfil .modal', 'perfil-aviso');
  await fecharTudo(); await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idMaria); await page.waitForTimeout(800); await aud('perfil: cartão da Inicial com o contrato ligado', '#overlayClientePerfil .modal', 'perfil-contrato');
  // ---- cadastro do cliente (PF e PJ) ----
  await fecharTudo();
  await page.evaluate((c) => window.__horusTeste.fichas.abrirClienteEdit({ id: c }), idMaria); await page.waitForTimeout(500); await page.evaluate(() => document.querySelector('#overlayClienteEdit details.f-mais').open = true); await aud('cadastro do cliente: pessoa física com a qualificação', '#overlayClienteEdit .modal', 'cad-pf');
  await fecharTudo();
  await page.evaluate((c) => window.__horusTeste.fichas.abrirClienteEdit({ id: c }), idCoop); await page.waitForTimeout(500); await page.evaluate(() => document.querySelector('#overlayClienteEdit details.f-mais').open = true); await aud('cadastro do cliente: pessoa jurídica com 2 representantes', '#overlayClienteEdit .modal', 'cad-pj');
  // ---- seções nos perfis e fichas ----
  await fecharTudo(); await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idMaria); await page.waitForTimeout(700);
  await page.click('#perfilBody [data-pf="aba"][data-v="min"]').catch(() => { }); await aud('perfil do cliente com a seção Minutas aberta', '#overlayClientePerfil .modal', 'perfil');
  await irAba('processos'); await page.evaluate((n) => window.__horusTeste.prAbrir(n), NUM.replace(/\D/g, '')); await page.waitForTimeout(900);
  await page.click('#mnPrBox summary').catch(() => { }); await aud('ficha do processo com a seção Minutas', '#overlayPr .modal', 'processo');
  if (atId) { await irAba('atendimentos'); await page.evaluate((id) => window.__horusTeste.atAbrir(id), atId); await page.waitForTimeout(1200); await aud('ficha do atendimento com o chip "Gerar minuta"', '#overlayAt .modal', 'atendimento'); }
  // ---- Configurações › Advogados e escritório ----
  await fecharTudo(); await page.evaluate(() => window.__horusTeste.esqAbrir()); await page.waitForTimeout(1200); await aud('Advogados e escritório (lista, gerador de minutas, fontes)', '#overlayEsq .modal', 'esq');
  await page.click('#overlayEsq [data-esq="firma"]'); await page.waitForTimeout(400); await aud('dados do escritório (formulário e prévia do rodapé)', '#overlayEsqF .modal', 'esq-firma'); await page.click('#overlayEsqF [data-esq="cancelar"]');
  await page.click('#overlayEsq [data-esq="adv"][data-id="adv-11111-GO"]'); await page.waitForTimeout(400); await aud('cadastro do advogado (qualificação, sociedade, assinatura)', '#overlayEsqF .modal', 'esq-adv');
  // ---- menu lateral: ícones sem repetição ----
  const ic = await page.evaluate(() => [...document.querySelectorAll('#drawer .dr-it[data-tab] svg use')].map(u => u.getAttribute('href')));
  check(new Set(ic).size === ic.length, vn + ': cada item do menu lateral tem um ícone diferente (' + ic.length + ' itens)');
  await ctx.close();
}
check(erros.length === 0, 'nenhum erro de script' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
await limpar(); await br.close();
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
