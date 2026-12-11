// Ficha ampliada do cliente: qualificação para procurações e contratos dentro do cadastro (sexo, estado civil, CPF, RG, endereço com CEP) e resumo no perfil.
// Use: node test/rodar.mjs cliente-ficha
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.78' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const meus = async () => ((await api('GET', '/api/db/clientes')).j.docs || []).filter(d => /^TESTE-CF /.test(d.data.nome));
const limpar = async () => { for (const c of await meus()) await api('DELETE', '/api/db/clientes/' + c.id); };
await limpar();
const br = await chromium.launch(); const page = await (await br.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\.|viacep|brasilapi|awesomeapi/, x => x.abort());
const erros = []; page.on('pageerror', e => erros.push(e.message));
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const abre = (a) => page.evaluate((a) => { document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')); window.__horusTeste.fichas.abrirClienteEdit(a); }, a);
const V = (id) => page.inputValue('#' + id);

console.log('\n— a seção no cadastro novo');
await abre({ nome: '', pagador: 'cliente' }); await page.waitForTimeout(400);
check(await page.evaluate(() => document.querySelectorAll('#overlayClienteEdit details.f-mais').length === 1 && !!document.querySelector('#cfqBox') && !document.querySelector('#overlayClienteEdit details.f-mais #cfqBox') && !!document.querySelector('#cfqBox').closest('.f-sec')), 'os dados da minuta ficam à vista (fora do "Mais detalhes", que não tem mais o bloco)');
check(await page.evaluate(() => { const d = document.querySelector('#overlayClienteEdit details.f-mais'); return !d.open && !/qualificação/i.test(d.querySelector('summary small').innerText); }), 'cadastro novo: o "Mais detalhes" fica fechado e só guarda observações, outros nomes, vínculo e arquivar');
await page.fill('#cliNomeInput', 'TESTE-CF Maria das Dores');
await page.evaluate(() => document.querySelector('#overlayClienteEdit details.f-mais').open = true);
check(await page.locator('#cfq_cpf, #cfq_rg, #cfq_org, #cfq_cep, #cfq_log, #cfq_num, #cfq_bai, #cfq_cid, #cfq_uf, #cfq_ec, #cfq_prof, #cfq_nac').count() === 12, 'os 12 campos da qualificação estão lá');

console.log('\n— sexo, máscaras e a prévia do texto');
await page.click('#cfq_sexo [data-value="F"]');
check(await V('cfq_nac') === 'brasileira', 'escolher o sexo feminino sugere "brasileira"');
check(await page.evaluate(() => document.querySelector('#cfq_ec option[value=casado]').textContent) === 'Casada', 'o estado civil concorda com o sexo: "Casada"');
await page.selectOption('#cfq_ec', 'casado'); await page.fill('#cfq_prof', 'produtora rural');
await page.fill('#cfq_cpf', '52998224725'); check(await V('cfq_cpf') === '529.982.247-25', 'o CPF ganha pontos e traço enquanto digita');
await page.fill('#cfq_rg', '7654321'); await page.fill('#cfq_org', 'dgpc/go');
await page.fill('#cfq_cep', '75650079'); check(await V('cfq_cep') === '75.650-079', 'o CEP ganha a máscara');
await page.waitForTimeout(500); check(/preencha o endereço à mão|Sem consulta|não encontrado/i.test(await page.locator('#cfq_cep_msg').innerText()), 'sem a consulta de CEP, o app avisa para preencher à mão (não trava)');
{ // 1) ViaCEP conhece o CEP; 2) ViaCEP não conhece e a BrasilAPI responde; 3) a falha não fica guardada: o mesmo CEP, depois, tenta de novo
  const resp = (corpo, status = 200) => ({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(corpo) });
  const limparEnd = async () => { for (const i of ['cfq_log', 'cfq_bai', 'cfq_cid']) await page.fill('#' + i, ''); await page.selectOption('#cfq_uf', ''); await page.fill('#cfq_cep', ''); };
  await limparEnd(); await page.unroute(/fonts\.|viacep|brasilapi|awesomeapi/); await page.route(/fonts\./, x => x.abort());
  await page.route(/viacep\.com\.br/, r => r.fulfill(resp({ logradouro: 'Avenida 101 B', bairro: 'Aeroporto', localidade: 'Morrinhos', uf: 'GO' })));
  await page.fill('#cfq_cep', '75654110'); await page.waitForTimeout(700);
  check(await V('cfq_log') === 'Avenida 101 B' && await V('cfq_bai') === 'Aeroporto' && await V('cfq_cid') === 'Morrinhos' && await V('cfq_uf') === 'GO' && /preenchido pelo CEP/.test(await page.locator('#cfq_cep_msg').innerText()), 'CEP digitado: rua, bairro, cidade e UF vêm sozinhos (ViaCEP)');
  await limparEnd(); await page.unroute(/viacep\.com\.br/);
  await page.route(/viacep\.com\.br/, r => r.fulfill(resp({ erro: 'true' })));
  await page.route(/brasilapi\.com\.br/, r => r.fulfill(resp({ cep: '75654110', street: 'Avenida 101 B', neighborhood: 'Aeroporto', city: 'Morrinhos', state: 'GO' })));
  await page.fill('#cfq_cep', '75654110'); await page.waitForTimeout(900);
  check(await V('cfq_log') === 'Avenida 101 B' && await V('cfq_cid') === 'Morrinhos' && await V('cfq_uf') === 'GO', 'o ViaCEP não conhece o CEP novo: a BrasilAPI completa o endereço');
  await limparEnd(); await page.unroute(/viacep\.com\.br/); await page.unroute(/brasilapi\.com\.br/);
  await page.route(/viacep\.com\.br|brasilapi\.com\.br|awesomeapi\.com\.br/, r => r.abort());
  await page.fill('#cfq_cep', '75654110'); await page.waitForTimeout(900);
  check(/Sem consulta de CEP agora/.test(await page.locator('#cfq_cep_msg').innerText()) && await V('cfq_log') === '', 'sem nenhum serviço de CEP no ar, o app avisa e deixa preencher à mão');
  await page.unroute(/viacep\.com\.br|brasilapi\.com\.br|awesomeapi\.com\.br/); await page.route(/awesomeapi\.com\.br/, r => r.fulfill(resp({ cep: '75654110', address: 'Avenida 101 B', district: 'Aeroporto', city: 'Morrinhos', state: 'GO' }))); await page.route(/viacep\.com\.br|brasilapi\.com\.br/, r => r.abort());
  await page.fill('#cfq_cep', ''); await page.fill('#cfq_cep', '75654110'); await page.waitForTimeout(900);
  check(await V('cfq_log') === 'Avenida 101 B' && await V('cfq_uf') === 'GO', 'a falha anterior não fica guardada: digitando o CEP de novo, ele tenta outra vez (AwesomeAPI)');
  await limparEnd(); await page.unroute(/awesomeapi\.com\.br/); await page.unroute(/viacep\.com\.br|brasilapi\.com\.br/); await page.route(/viacep|brasilapi|awesomeapi/, x => x.abort());
  await page.fill('#cfq_cep', '75650079'); await page.waitForTimeout(300);
}
await page.fill('#cfq_log', 'Fazenda Exemplo'); await page.fill('#cfq_num', 's/n'); await page.fill('#cfq_comp', 'Zona Rural'); await page.fill('#cfq_bai', 'Rural'); await page.fill('#cfq_cid', 'Morrinhos'); await page.selectOption('#cfq_uf', 'GO');
const previa = await page.locator('#cfq_previa').innerText();
check(/casada/.test(previa) && /portadora do RG com o n\.º 7654321 DGPC\/GO/.test(previa) && /inscrita no CPF sob o n\.º 529\.982\.247-25/.test(previa) && /Fazenda Exemplo, s\/n\.º, Zona Rural, Rural, Morrinhos-GO, CEP: 75\.650-079/.test(previa), 'a prévia mostra como sai na minuta, no feminino: ' + previa.slice(0, 160));
check(/completa/i.test(await page.locator('#cfqResumo').innerText()), 'o título da seção mostra "completa"');

if (process.env.FOTOS) { await page.evaluate(() => { document.querySelector('#cfqBox').scrollIntoView(); }); await page.screenshot({ path: process.env.FOTOS + '/ficha-cliente-1.png' }); await page.evaluate(() => { document.querySelector('#cfq_log').scrollIntoView(); }); await page.screenshot({ path: process.env.FOTOS + '/ficha-cliente-2.png' }); await page.evaluate(() => { document.querySelector('#cfq_previa').scrollIntoView(); }); await page.screenshot({ path: process.env.FOTOS + '/ficha-cliente-3.png' }); }
console.log('\n— validação do CPF e gravação');
await page.fill('#cfq_cpf', '111.111.111-11'); await page.click('#cliSalvarBtn'); await page.waitForTimeout(500);
check(/CPF não confere/.test(await page.locator('#formErrorCli').innerText()) && (await meus()).length === 0, 'CPF inválido: avisa e não salva');
await page.fill('#cfq_cpf', '529.982.247-25'); await page.click('#cliSalvarBtn'); await page.waitForTimeout(1200);
const c1 = (await meus())[0];
check(!!c1 && c1.data.qual && c1.data.qual.cpf === '529.982.247-25' && c1.data.qual.sexo === 'F' && c1.data.qual.estadoCivil === 'casado' && c1.data.qual.rgOrgao === 'DGPC/GO' && c1.data.qual.cep === '75.650-079' && c1.data.qual.uf === 'GO' && c1.data.nome === 'TESTE-CF Maria das Dores', 'o cliente é gravado com a qualificação em "qual"');

console.log('\n— reabrir e o resumo no perfil');
await abre({ id: c1.id }); await page.waitForTimeout(400);
check(await V('cfq_cpf') === '529.982.247-25' && await V('cfq_ec') === 'casado' && await V('cfq_cid') === 'Morrinhos' && await page.evaluate(() => document.querySelector('#cfq_sexo .seg-btn.active').getAttribute('data-value')) === 'F', 'ao editar, os campos voltam preenchidos');
check(await page.evaluate(() => { const b = document.querySelector('#cfqBox'), r = b.getBoundingClientRect(); return !b.closest('details') && r.height > 100; }), 'os campos da qualificação aparecem sem precisar abrir nada');
const ph = await page.evaluate((c) => window.__horusTeste.cfqPerfilHtml(Object.assign({ id: 'x' }, c)), c1.data);
check(/529\.982\.247-25/.test(ph) && /7654321 DGPC\/GO/.test(ph) && /casada/.test(ph) && /dados completos/.test(ph), 'o perfil mostra CPF, RG, estado civil, endereço e "dados completos"');
{ const semEcProf = await page.evaluate((c) => { const q = Object.assign({}, c.qual, { estadoCivil: '', profissao: '' }); return window.__horusTeste.qlFaltando(Object.assign({}, c, { qual: q })); }, c1.data);
  check(Array.isArray(semEcProf) && semEcProf.length === 0, 'estado civil e profissão em branco não impedem a minuta (nada "falta")');
  const semCpf = await page.evaluate((c) => window.__horusTeste.qlFaltando(Object.assign({}, c, { qual: Object.assign({}, c.qual, { cpf: '' }) })), c1.data);
  check(semCpf.length === 1 && semCpf[0] === 'CPF', 'o resto continua obrigatório (sem CPF falta o CPF)');
  const phv = await page.evaluate((c) => window.__horusTeste.cfqPerfilHtml(Object.assign({ id: 'x' }, c, { qual: Object.assign({}, c.qual, { estadoCivil: '', profissao: '' }) })), c1.data);
  check(/não informado/.test(phv) && /dados completos/.test(phv), 'o perfil mostra "não informado" no que ficou em branco e segue "dados completos"'); }
const pv = await page.evaluate((c) => window.__horusTeste.qlParaMinuta(c), c1.data);
check(pv.pessoa.sexo === 'F' && pv.pessoa.estadoCivil === 'casada' && pv.faltando.length === 0, 'qlParaMinuta entrega a pessoa pronta para o motor de minutas');

console.log('\n— cliente só com o nome continua igual');
await abre({ nome: '', pagador: 'cliente' }); await page.fill('#cliNomeInput', 'TESTE-CF Só Nome'); await page.click('#cliSalvarBtn'); await page.waitForTimeout(1200);
const c2 = (await meus()).find(c => c.data.nome === 'TESTE-CF Só Nome');
check(!!c2 && !c2.data.qual, 'sem preencher nada, nenhum campo "qual" é criado');
const ph2 = await page.evaluate((c) => window.__horusTeste.cfqPerfilHtml(c), c2.data);
check(/não preenchida/.test(ph2), 'o perfil avisa que a qualificação não foi preenchida');
check(erros.length === 0, 'nenhum erro no navegador' + (erros.length ? ': ' + erros.join(' | ') : ''));
await limpar(); await br.close();
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
