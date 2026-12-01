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
const br = await chromium.launch(); const page = await (await br.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\.|viacep/, x => x.abort());
const erros = []; page.on('pageerror', e => erros.push(e.message));
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const abre = (a) => page.evaluate((a) => { document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')); window.__horusTeste.fichas.abrirClienteEdit(a); }, a);
const V = (id) => page.inputValue('#' + id);

console.log('\n— a seção no cadastro novo');
await abre({ nome: '', pagador: 'cliente' }); await page.waitForTimeout(400);
check(await page.evaluate(() => document.querySelectorAll('#overlayClienteEdit details.f-mais').length === 1 && !!document.querySelector('#overlayClienteEdit details.f-mais #cfqBox')), 'a qualificação fica dentro do único "Mais detalhes"');
check(await page.evaluate(() => !document.querySelector('#overlayClienteEdit details.f-mais').open) && /qualificação/i.test(await page.locator('#overlayClienteEdit details.f-mais summary small').innerText()), 'cadastro novo: fechado, e o resumo avisa que tem a qualificação');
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
check(await page.evaluate(() => document.querySelector('#overlayClienteEdit details.f-mais').open), 'com qualificação preenchida o "Mais detalhes" abre sozinho');
const ph = await page.evaluate((c) => window.__horusTeste.cfqPerfilHtml(Object.assign({ id: 'x' }, c)), c1.data);
check(/529\.982\.247-25/.test(ph) && /7654321 DGPC\/GO/.test(ph) && /casada/.test(ph) && /dados completos/.test(ph), 'o perfil mostra CPF, RG, estado civil, endereço e "dados completos"');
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
