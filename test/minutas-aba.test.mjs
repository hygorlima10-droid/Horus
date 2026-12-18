// Aba MINUTAS: a lista das minutas guardadas, "Nova minuta" (cliente cadastrado ou novo), reabrir a ficha, e os atalhos "Gerar minuta" (perfil do cliente, ficha do processo, ficha do
// atendimento), todos levando à aba Minutas com tudo preenchido.
// Use: node test/rodar.mjs minutas-aba   (servidor do grupo 'principal' com MINUTAS_RENDERIZADOR_TESTE=1)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.82' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const NUM = '0000123-45.2026.8.09.0004';
const limpar = async () => {
  for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f);
  for (const c of ['minutas', 'escritorio', 'processos']) for (const d of (await api('GET', '/api/db/' + c)).j.docs || []) if (c !== 'processos' || d.data.numero === NUM) await api('DELETE', '/api/db/' + c + '/' + d.id);
  for (const d of (await api('GET', '/api/db/clientes')).j.docs || []) if (/^TESTE-MA /.test(d.data.nome)) await api('DELETE', '/api/db/clientes/' + d.id);
  for (const d of (await api('GET', '/api/atendimentos')).j.itens || []) if (/^TESTE-MA /.test(d.titulo || '')) await api('DELETE', '/api/atendimentos/' + d.id);
};
await limpar();
const ttf = (k) => { const u = Buffer.alloc(4000 + k); u.set([0, 1, 0, 0]); return u; };
let k = 0; for (const f of FONTES) await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/octet-stream' }, body: ttf(k++) });
const qual = (sx, cpf, rg) => ({ sexo: sx, nacionalidade: sx === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'produtor rural', cpf, rg, rgOrgao: 'SSP/GO', logradouro: 'Fazenda Exemplo', numero: 's/n', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' });
const agora = new Date().toISOString();
const cli = async (nome, extra) => (await api('POST', '/api/db/clientes', { nome, telefone: '', email: '', pagador: 'cliente', obs: '', arquivado: false, criadoEm: agora, atualizadoEm: agora, notas: [], promessas: [], cobrancas: [], ...extra })).j.id;
const idMaria = await cli('TESTE-MA Maria das Dores', { qual: qual('F', '529.982.247-25', '7654321') });
const idJoao = await cli('TESTE-MA João Carlos', { qual: qual('M', '123.456.789-09', '1234567') });
await api('PUT', '/api/db/escritorio/firma', { tipo: 'firma', local: 'Morrinhos', telefone: '(00) 0000-0000', whatsapp: '(00) 90000-9999', email: 'contato@exemplo.com.br', end: { logradouro: 'Rua Exemplo', numero: '100', bairro: 'Centro', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' } });
await api('PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(00) 90000-0000', sociedade: { nome: 'Souza Lima Sociedade Individual de Advocacia', cnpj: '11.222.333/0001-81' } });
await api('POST', '/api/db/processos', { numero: NUM, partes: 'Maria x Banco', orgao: 'TJGO · Morrinhos', classe: 'Procedimento comum', clienteIds: [idMaria, idJoao], honorarios: 'sem', arquivado: false, origem: 'manual', criadoEm: agora });
const at = await api('POST', '/api/atendimentos', { titulo: 'TESTE-MA Consulta', clienteId: idMaria });

const br = await chromium.launch(); const page = await (await br.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\.|viacep/, x => x.abort());
const erros = []; page.on('pageerror', e => erros.push(e.message));
const pedidos = []; page.on('request', rq => { if (/\/api\/minutas\/pdf/.test(rq.url()) && rq.method() === 'POST') pedidos.push(JSON.parse(rq.postData())); });
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const txt = (sel) => page.locator(sel).innerText();
const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, sel);
const noTopo = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const m = e.querySelector('.modal') || e, r = m.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 200)); return !!t && e.contains(t); }, sel);
const aba = () => page.evaluate(() => document.body.getAttribute('data-tab'));

console.log('\n— a aba no menu');
check(await page.evaluate(() => { const b = document.querySelector('#drawer [data-tab="minutas"]'); return !!b && /Minutas/.test(b.textContent); }), 'o menu lateral tem "Minutas"');
await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(1200);
check(await aba() === 'minutas' && /Minutas/.test(await txt('#tituloTela')) && await vis('#mnWrap'), 'abre a aba Minutas');
check(/Nenhuma minuta ainda/.test(await txt('#mnWrap')) && await vis('#mnWrap [data-mnt="nova"]'), 'sem minutas: explica e mostra "Nova minuta"');
const larg = await page.evaluate(() => ({ a: document.getElementById('mnWrap').getBoundingClientRect().width, c: document.querySelector('#mnWrap .mnt-wrap').getBoundingClientRect().width }));
check(larg.c >= larg.a - 2 && larg.a >= 800, 'no desktop o conteúdo ocupa a largura da aba (' + Math.round(larg.c) + ' de ' + Math.round(larg.a) + ' px)');

console.log('\n— Nova minuta com cliente cadastrado');
await page.click('#mnWrap [data-mnt="nova"]'); await page.waitForTimeout(1200);
check(await vis('#overlayMn.show') && /Para quem é a minuta/i.test(await txt('#overlayMnC')) && await vis('#mn_cbusca'), 'sem cliente: a ficha começa perguntando para quem é a minuta');
await page.fill('#mn_cbusca', 'maria'); await page.waitForTimeout(200);
check(/TESTE-MA Maria/.test(await txt('#mn_clista')) && !/João Carlos/.test(await txt('#mn_clista')), 'a busca acha o cliente pelo nome');
await page.click('#mn_clista [data-mna="cliente"]'); await page.waitForTimeout(500);
check(/Maria das Dores/.test(await txt('#overlayMnC')) && /Tudo certo/.test(await txt('#mn_pend')), 'escolhido o cliente, a ficha da minuta aparece completa ' + (await txt('#mn_pend')).slice(0, 200));
await page.fill('#mn_especial', 'Poderes especiais de teste.'); await page.click('#mn_gerar'); await page.waitForTimeout(1800);
check(/Minuta pronta/i.test(await txt('#overlayMnC')) && /guardada na aba Minutas/.test(await txt('#overlayMnC')), 'gera o PDF e avisa que a minuta ficou guardada na aba');
const g1 = (await api('GET', '/api/db/minutas')).j.docs || [];
check(g1.length === 1 && g1[0].data.cid === idMaria && g1[0].data.modelo === 'procuracao' && g1[0].data.geradas === 1 && !!g1[0].data.geradoEm && g1[0].data.f.especial === 'Poderes especiais de teste.' && g1[0].data.clienteNome === 'TESTE-MA Maria das Dores' , 'a minuta foi guardada com os dados (cliente, modelo, campos e quantas vezes o PDF foi gerado)');
await page.click('#overlayMn [data-mna="fechar"]'); await page.waitForTimeout(500);
check(/Procuração/.test(await txt('#mnWrap')) && /TESTE-MA Maria das Dores/.test(await txt('#mnWrap')) && /PDF gerado 1 vez/.test(await txt('#mnWrap')), 'a lista da aba mostra o cartão da minuta');

if (process.env.FOTOS) await page.screenshot({ path: process.env.FOTOS + '/minutas-aba-pc.png' });
console.log('\n— reabrir, rascunho e excluir');
await page.click('#mnWrap [data-mnt="abrir"]'); await page.waitForTimeout(1200);
check(await vis('#overlayMn.show') && await page.inputValue('#mn_especial') === 'Poderes especiais de teste.', 'abrir o cartão reabre a ficha com o que foi escolhido');
await page.click('#overlayMn [data-mna="modelo"][data-v="vistas"]'); await page.fill('#mn_autos', NUM); await page.click('#overlayMn [data-mna="rascunho"]'); await page.waitForTimeout(1000);
const g2 = ((await api('GET', '/api/db/minutas')).j.docs || []);
check(g2.length === 1 && g2[0].data.modelo === 'vistas' && g2[0].data.f.autos === NUM && g2[0].data.geradas === 1, '"Salvar rascunho" atualiza a mesma minuta (sem criar outra e sem apagar o histórico de PDFs)');
await page.click('#overlayMn [data-mna="fechar"]'); await page.waitForTimeout(400); if (await page.locator('.fp-desc').count()) await page.click('.fp-desc [data-fp=descartar]');
await page.fill('#mnBusca', NUM.slice(0, 11)); await page.waitForTimeout(300);
check(/Vistas|vistas/i.test(await txt('#mnCorpo')) && !/Nenhuma minuta com esse filtro/.test(await txt('#mnCorpo')), 'a busca acha pelo número do processo');
await page.fill('#mnBusca', 'zzzz'); await page.waitForTimeout(300); check(/Nenhuma minuta com esse filtro/.test(await txt('#mnCorpo')), 'busca sem resultado: avisa');
await page.fill('#mnBusca', ''); await page.waitForTimeout(300);
check(!(await page.locator('.mnt-chip').count()) && await page.locator('#mnWrap [data-mnt="filtro-menu"]').count() === 1 && await page.locator('#mnWrap .mnt-fi').count() === 0, 'Minutas: um único botão "Filtro" no lugar das pílulas (a lista só aparece ao tocar)');
await page.click('#mnWrap [data-mnt="filtro-menu"]'); await page.waitForTimeout(200);
check(await page.evaluate(() => { const m = document.querySelector('.mnt-fmenu'), b = document.querySelector('.mnt-filbtn'); if (!m || !b) return false; const r = m.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && document.querySelectorAll('.mnt-fi').length >= 7 && b.getAttribute('aria-expanded') === 'true'; }), 'Minutas: o botão abre a lista com todos os modelos, dentro da tela');
await page.click('#mnWrap [data-mnt="filtro"][data-v="contrato"]'); check(/Nenhuma minuta com esse filtro/.test(await txt('#mnCorpo')) && /Contrato/.test(await txt('.mnt-filbtn')), 'o filtro por modelo funciona e o botão mostra o modelo escolhido'); await page.click('#mnWrap [data-mnt="filtro-menu"]'); await page.waitForTimeout(150); await page.click('#mnWrap [data-mnt="filtro"][data-v="todos"]');

console.log('\n— cliente novo na hora');
await page.click('#mnWrap [data-mnt="nova"]'); await page.waitForTimeout(800);
await page.fill('#mn_cbusca', 'TESTE-MA Cliente Novo'); await page.click('#overlayMn [data-mna="novocli"]'); await page.waitForTimeout(900);
check(!(await vis('#overlayMn.show')) && await vis('#overlayClienteEdit.show') && await noTopo('#overlayClienteEdit'), 'cadastrar novo cliente: o cadastro abre POR CIMA (a folha da minuta se esconde)');
check(await page.inputValue('#cliNomeInput') === 'TESTE-MA Cliente Novo' && await page.evaluate(() => { const b = document.querySelector('#cfqBox'); return !!b && !b.closest('details') && b.getBoundingClientRect().height > 100; }), 'o nome digitado já vem no cadastro e a qualificação já está à vista');
await page.fill('#cfq_cpf', '52998224725'); await page.click('#cliSalvarBtn'); await page.waitForTimeout(1500);
check(await vis('#overlayMn.show') && /Cliente Novo/.test(await txt('#overlayMnC')) && /falta: .*sexo/i.test(await txt('#overlayMnC')), 'salvo o cadastro, a ficha da minuta volta com o cliente novo e mostra o que ainda falta');
await page.click('#overlayMnC [data-mna="ficha"]'); await page.waitForTimeout(700);
check(await vis('#overlayClienteEdit.show') && await noTopo('#overlayClienteEdit') && !(await vis('#overlayMn.show')), '"Completar" também abre o cadastro por cima da folha');
await page.click('#cliCancelBtn'); await page.waitForTimeout(600);
check(await vis('#overlayMn.show'), 'cancelar o cadastro devolve a folha da minuta');
await page.click('#overlayMn [data-mna="fechar"]');

console.log('\n— atalhos: perfil do cliente, processo e atendimento');
await page.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]').click()); await page.waitForTimeout(400);
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), idMaria); await page.waitForTimeout(800);
await page.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await page.waitForTimeout(300);
check(await page.evaluate(() => !!document.querySelector('#perfilBody [data-pf="minuta"]')) && /Minutas \(\d+\)/.test(await txt('#perfilBody')), 'o perfil do cliente tem o botão "Gerar minuta" e a seção "Minutas (n)"');
await page.waitForTimeout(200);   /* a seção já abre sozinha dentro da aba Minutas */
check(/Procuração|Vistas|Procuração para vistas/.test(await txt('#perfilBody details[data-sec^="minutas-"]')), 'a seção lista as minutas do cliente');
await page.click('#perfilBody [data-pf="minuta"]'); await page.waitForTimeout(1200);
check(await aba() === 'minutas' && await vis('#overlayMn.show') && /Maria das Dores/.test(await txt('#overlayMnC')) && !(await vis('#overlayClientePerfil.show')), 'o botão do perfil leva à aba Minutas com a ficha aberta para esse cliente');
await page.click('#overlayMn [data-mna="fechar"]');

await page.evaluate(() => document.querySelector('#drawer [data-tab="processos"]').click()); await page.waitForTimeout(1200);
await page.evaluate((n) => window.__horusTeste.prAbrir ? window.__horusTeste.prAbrir(n) : null, NUM.replace(/\D/g, '')); await page.waitForTimeout(1200);
const temPr = await page.evaluate(() => !!document.querySelector('#mnPrBox'));
check(temPr, 'a ficha do processo tem a seção "Minutas"');
if (temPr) {
  check(/Minutas \(1\)/.test(await txt('#mnPrBox')), 'a seção do processo lista a minuta ligada ao processo (a de vistas, com o número dos autos)');
  await page.click('#prAbas [data-v="docs"]'); await page.waitForTimeout(300);   /* as minutas do processo ficam na aba Documentos */
  await page.click('#mnPrBox summary'); await page.click('#mnPrBox [data-mnt="nova"]'); await page.waitForTimeout(1500);
  const s = await page.evaluate(() => window.__horusTeste.mnS());
  check(await aba() === 'minutas' && s.ctx.processo.replace(/\D/g, '') === NUM.replace(/\D/g, ''), 'o botão do processo leva à aba Minutas com o número do processo no contexto');
  const s2 = await page.evaluate(() => window.__horusTeste.mnS());
  check(s2.cid !== '' && s2.outros.length === 1 && s2.ctx.processo.replace(/\D/g, '') === NUM.replace(/\D/g, ''), 'a ficha já traz os clientes do processo (um principal e o outro como outra parte): ' + s2.outros.length + ' outra(s)');
  check(await page.evaluate(() => { const m = window.__horusTeste.mnS(); return m.f.autos === m.ctx.processo; }), 'e o número do processo já vai para os "autos" das vistas');
  await page.click('#overlayMn [data-mna="fechar"]');
}

const atId = at.j && (at.j.id || (at.j.atendimento && at.j.atendimento.id));
if ((at.s === 200 || at.s === 201) && atId) {
  await page.evaluate(() => document.querySelector('#drawer [data-tab="atendimentos"]').click()); await page.waitForTimeout(800);
  await page.evaluate((id) => window.__horusTeste.atAbrir(id), atId); await page.waitForTimeout(1500);
  check(await page.evaluate(() => !!document.querySelector('#overlayAt [data-at="minuta"]')), 'a ficha do atendimento tem o botão "Gerar minuta"');
  await page.click('#overlayAt [data-at="minuta"]'); await page.waitForTimeout(1500);
  const s3 = await page.evaluate(() => window.__horusTeste.mnS());
  check(await aba() === 'minutas' && await vis('#overlayMn.show') && s3.cid === idMaria && !!s3.ctx.atendimentoId && !(await vis('#overlayAt.show')), 'o botão do atendimento leva à aba Minutas com o cliente do atendimento e o atendimento no contexto');
  await page.click('#overlayMn [data-mna="rascunho"]'); await page.waitForTimeout(900);
  const gm = ((await api('GET', '/api/db/minutas')).j.docs || []).find((d) => d.data.atendimentoId === atId);
  check(!!gm && gm.data.cid === idMaria, 'a minuta guardada fica ligada ao atendimento');
  await page.click('#overlayMn [data-mna="fechar"]');
} else check(true, '(atendimentos indisponíveis neste servidor: ' + at.s + ') o atalho do atendimento é testado no grupo de atendimentos');

console.log('\n— arquivar e desarquivar (sub-abas Ativas / Arquivadas)');
await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(800);
const subTxt = () => txt('#mnWrap .md-abas');
const nAt0 = await page.locator('#mnWrap .mnt-card').count();
check(await page.locator('#mnWrap .md-abas [data-mnt="sub"]').count() === 2 && /Ativas \(\d+\)/.test(await subTxt()) && /Arquivadas \(0\)/.test(await subTxt()), 'a aba tem as sub-abas Ativas e Arquivadas (com a quantidade)');
check(/\d+ ativas?/.test(await txt('#mnWrap .mnt-h')) && await page.locator('#mnWrap [data-mnt="arquivar"]').count() === nAt0 && nAt0 > 0, 'cada cartão ativo tem o botão Arquivar');
const idArq = await page.locator('#mnWrap [data-mnt="arquivar"]').first().getAttribute('data-id');
await page.locator('#mnWrap [data-mnt="arquivar"]').first().click(); await page.waitForTimeout(900);
const dArq = ((await api('GET', '/api/db/minutas')).j.docs || []).filter(x => x.id === idArq)[0];
check(!!dArq && !!dArq.data.arquivadaEm && dArq.data.cid && dArq.data.modelo, 'Arquivar grava a marca na própria minuta, sem perder o resto');
check(await page.locator('#mnWrap [data-mnt="arquivar"]').count() === nAt0 - 1 && /Arquivadas \(1\)/.test(await subTxt()), 'o cartão sai das Ativas e a sub-aba Arquivadas conta 1');
await page.click('#mnWrap [data-mnt="sub"][data-v="arquivadas"]'); await page.waitForTimeout(400);
check(await page.locator('#mnWrap .mnt-card').count() === 1 && /arquivada/.test(await txt('#mnWrap .mnt-card')) && await page.locator('#mnWrap [data-mnt="desarquivar"]').count() === 1 && !(await page.locator('#mnWrap [data-mnt="arquivar-antigas"]').count()), 'Arquivadas mostra a minuta com a tag, o botão Desarquivar e sem a sugestão dos 90 dias');
check(await page.getAttribute('#mnBusca', 'placeholder') === 'Buscar nas arquivadas', 'a busca da sub-aba diz "Buscar nas arquivadas"');
await page.fill('#mnBusca', 'zzzz'); await page.waitForTimeout(300); check(/Nenhuma minuta com esse filtro/.test(await txt('#mnCorpo')), 'a busca vale só dentro das arquivadas'); await page.fill('#mnBusca', ''); await page.waitForTimeout(200);
await page.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]').click()); await page.waitForTimeout(400);
await page.evaluate((id) => window.__horusTeste.abrirPerfilCliente(id), dArq.data.cid); await page.waitForTimeout(800);
await page.click('#perfilBody [data-pf="aba"][data-v="doc"]'); await page.waitForTimeout(500);
check(/arquivada/.test(await txt('#perfilBody details[data-sec^="minutas-"]')), 'a ficha do cliente continua listando a minuta arquivada (com a tag)');
await page.click('#perfilBody [data-pf="minuta"]'); await page.waitForTimeout(1000); await page.click('#overlayMn [data-mna="fechar"]'); await page.waitForTimeout(400);
await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(600);
check(/Arquivadas \(1\)/.test(await subTxt()) && await page.locator('#mnWrap .md-abas [aria-selected="true"]').innerText().then(t => /Arquivadas/.test(t)), 'voltar à aba Minutas mantém a sub-aba Arquivadas');
await page.click('#mnWrap [data-mnt="abrir"]'); await page.waitForTimeout(1200);
await page.click('#overlayMn [data-mna="rascunho"]'); await page.waitForTimeout(900);
await page.click('#overlayMn [data-mna="fechar"]'); await page.waitForTimeout(400); if (await page.locator('.fp-desc').count()) await page.click('.fp-desc [data-fp=descartar]');
const dArq2 = ((await api('GET', '/api/db/minutas')).j.docs || []).filter(x => x.id === idArq)[0];
check(!!dArq2 && dArq2.data.arquivadaEm === dArq.data.arquivadaEm, 'salvar a minuta pela ficha NÃO tira a marca de arquivada');
await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(400);
check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await vis('#mnWrap [data-mnt="sub"][data-v="ativas"]'), 'no celular as duas sub-abas cabem sem rolar para o lado');
await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(300);
if (process.env.FOTOS) { await page.screenshot({ path: process.env.FOTOS + '/minutas-arquivadas-pc.png' }); await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(300); await page.screenshot({ path: process.env.FOTOS + '/minutas-arquivadas-cel.png' }); await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(300); }
await page.click('#mnWrap [data-mnt="desarquivar"]'); await page.waitForTimeout(900);
const dArq3 = ((await api('GET', '/api/db/minutas')).j.docs || []).filter(x => x.id === idArq)[0];
check(!!dArq3 && !dArq3.data.arquivadaEm && /Arquivadas \(0\)/.test(await subTxt()) && /Nenhuma minuta arquivada/.test(await txt('#mnCorpo')), 'Desarquivar devolve à lista de Ativas e a sub-aba fica vazia');
const velho = new Date(Date.now() - 100 * 86400000).toISOString(), base = (cid, nome) => ({ cid, clienteNome: nome, outros: [], outrosNomes: [], modelo: 'declaracao', titulo: 'Declaração', f: {}, advs: [], subs: [], criadoEm: velho, atualizadoEm: velho });
await api('PUT', '/api/db/minutas/ma-velha-g', { ...base(idMaria, 'TESTE-MA Maria das Dores'), geradoEm: velho, geradas: 1 });
await api('PUT', '/api/db/minutas/ma-velha-r', { ...base(idJoao, 'TESTE-MA João Carlos'), geradoEm: '', geradas: 0 });
await page.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]').click()); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(1200);
await page.click('#mnWrap [data-mnt="sub"][data-v="ativas"]'); await page.waitForTimeout(400);
check(/1 minuta gerada há mais de 90 dias/.test(await txt('#mnWrap .mnt-sug')), 'sugere arquivar só a gerada há mais de 90 dias (o rascunho antigo não conta)');
await page.click('#mnWrap [data-mnt="arquivar-antigas"]'); await page.waitForTimeout(1000);
const vg = ((await api('GET', '/api/db/minutas')).j.docs || []);
check(!!vg.filter(x => x.id === 'ma-velha-g')[0].data.arquivadaEm && !vg.filter(x => x.id === 'ma-velha-r')[0].data.arquivadaEm && !(await page.locator('#mnWrap .mnt-sug').count()), 'Arquivar as antigas arquiva só a gerada; o rascunho segue ativo e a sugestão some');
for (const x of ['ma-velha-g', 'ma-velha-r']) await api('DELETE', '/api/db/minutas/' + x);
await page.evaluate(() => document.querySelector('#drawer [data-tab="inicio"]').click()); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(1000);

console.log('\n— excluir');
await page.evaluate(() => document.querySelector('#drawer [data-tab="minutas"]').click()); await page.waitForTimeout(800);
const n0 = ((await api('GET', '/api/db/minutas')).j.docs || []).length;
await page.click('#mnWrap [data-mnt="apagar"]'); await page.waitForTimeout(200); check(/Confirmar exclusão/.test(await txt('#mnWrap')), 'excluir pede confirmação');
await page.click('#mnWrap [data-mnt="apagar-ok"]'); await page.waitForTimeout(900);
check(((await api('GET', '/api/db/minutas')).j.docs || []).length === n0 - 1, 'confirmado: a minuta é excluída');
check(erros.length === 0, 'nenhum erro no navegador' + (erros.length ? ': ' + erros.join(' | ') : ''));
await limpar(); await br.close();
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
