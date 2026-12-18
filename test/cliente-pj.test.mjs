// Cadastro de cliente PESSOA JURÍDICA: alternar física/jurídica, CNPJ, sede, tratamento, como assinam e vários representantes legais; perfil; e uso no "Gerar minuta".
// Use: node test/rodar.mjs cliente-pj   (servidor do grupo 'principal' com MINUTAS_RENDERIZADOR_TESTE=1)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8812', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const r0 = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.81' } }); const ck = r0.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }));
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'seguisbi.ttf', 'segoeuibi.ttf'];
const meus = async () => ((await api('GET', '/api/db/clientes')).j.docs || []).filter(d => /^TESTE-PJ /.test(d.data.nome));
const limpar = async () => { for (const d of (await api('GET', '/api/db/minutas')).j.docs || []) await api('DELETE', '/api/db/minutas/' + d.id); for (const c of await meus()) await api('DELETE', '/api/db/clientes/' + c.id); for (const f of FONTES) await api('DELETE', '/api/minutas/ativos/' + f); for (const d of (await api('GET', '/api/db/escritorio')).j.docs || []) await api('DELETE', '/api/db/escritorio/' + d.id); };
await limpar();
const ttf = (k) => { const u = Buffer.alloc(4000 + k); u.set([0, 1, 0, 0]); return u; };
let k = 0; for (const f of FONTES) await fetch(B + '/api/minutas/ativos/' + f, { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/octet-stream' }, body: ttf(k++) });
await api('PUT', '/api/db/escritorio/firma', { tipo: 'firma', local: 'Morrinhos', telefone: '(00) 0000-0000', whatsapp: '(00) 90000-9999', email: 'contato@exemplo.com.br', end: { logradouro: 'Rua Exemplo', numero: '100', bairro: 'Centro', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' } });
await api('PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, whatsapp: '(00) 90000-0000', sociedade: { nome: 'Souza Lima Sociedade Individual de Advocacia', cnpj: '11.222.333/0001-81' } });

const br = await chromium.launch(); const page = await (await br.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' })).newPage(); await page.route(/fonts\.|viacep/, x => x.abort());
const erros = []; page.on('pageerror', e => erros.push(e.message));
const pedidos = []; page.on('request', rq => { if (/\/api\/minutas\/pdf/.test(rq.url()) && rq.method() === 'POST') pedidos.push(JSON.parse(rq.postData())); });
await page.addInitScript(() => { try { localStorage.setItem('horus.leituraAuto', '0'); } catch (e) { } });
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(3500);
const abre = (a) => page.evaluate((a) => { document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')); window.__horusTeste.fichas.abrirClienteEdit(a); }, a);
const txt = (sel) => page.locator(sel).innerText();
const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, sel);

console.log('\n— o cadastro');
await abre({ nome: '', pagador: 'cliente' }); await page.waitForTimeout(400);
await page.fill('#cliNomeInput', 'TESTE-PJ Cooperativa Mista Exemplo'); await page.evaluate(() => document.querySelector('#overlayClienteEdit details.f-mais').open = true);
check(await vis('#cfq_pfwrap') && !(await vis('#cfq_pjwrap')), 'começa como pessoa física (campos de CPF, RG… visíveis)');
await page.click('#cfq_tipo [data-value="pj"]'); await page.waitForTimeout(300);
check(!(await vis('#cfq_pfwrap')) && await vis('#cfq_pjwrap') && /Razão social/.test(await txt('#overlayClienteEdit .field:has(#cliNomeInput) label')), 'pessoa jurídica: some o CPF/RG, aparecem CNPJ, sede e representantes, e o nome vira "Razão social"');
check(await page.locator('#cpj_reps .cpj-rep').count() === 1, 'já vem com um representante em branco');
await page.fill('#cpj_cnpj', '00000000000191'); check(await page.inputValue('#cpj_cnpj') === '00.000.000/0001-91', 'o CNPJ ganha a máscara');
await page.fill('#cpjs_cep', '75650079'); await page.fill('#cpjs_log', 'Avenida Exemplo'); await page.fill('#cpjs_num', '500'); await page.fill('#cpjs_bai', 'Centro'); await page.fill('#cpjs_cid', 'Cidade'); await page.selectOption('#cpjs_uf', 'GO');
check(/falta:.*representante/i.test(await txt('#cfqResumo')), 'o título mostra o que falta (ainda sem representante)');
// representante 1
const campo = (i, f) => `[data-cpjr="${i}:${f}"]`;
await page.fill(campo(0, 'cargo'), 'Presidente'); await page.fill(campo(0, 'nome'), 'João Carlos da Silva'); await page.click('[data-cpj="repsexo"][data-i="0"][data-value="M"]');
check(await page.inputValue(campo(0, 'nacionalidade')) === 'brasileiro', 'escolher o sexo do representante sugere a nacionalidade');
await page.selectOption(campo(0, 'estadoCivil'), 'casado'); await page.fill(campo(0, 'profissao'), 'produtor rural'); await page.fill(campo(0, 'cpf'), '52998224725'); check(await page.inputValue(campo(0, 'cpf')) === '529.982.247-25', 'CPF do representante com máscara'); await page.fill(campo(0, 'rg'), '1234567'); await page.fill(campo(0, 'rgOrgao'), 'ssp/go');
// representante 2
await page.click('[data-cpj="addrep"]'); await page.waitForTimeout(200);
check(await page.locator('#cpj_reps .cpj-rep').count() === 2 && await page.inputValue(campo(0, 'nome')) === 'João Carlos da Silva', 'adicionar outro representante não perde o que já foi digitado');
await page.fill(campo(1, 'cargo'), 'Vice-Presidente'); await page.fill(campo(1, 'nome'), 'Maria das Dores da Silva'); await page.click('[data-cpj="repsexo"][data-i="1"][data-value="F"]');
await page.selectOption(campo(1, 'estadoCivil'), 'casado'); await page.fill(campo(1, 'profissao'), 'empresária'); await page.fill(campo(1, 'cpf'), '123.456.789-09'); await page.fill(campo(1, 'rg'), '7654321'); await page.fill(campo(1, 'rgOrgao'), 'DGPC/GO');
check(/Casada/.test(await page.locator(campo(1, 'estadoCivil') + ' option[value=casado]').innerText()), 'o estado civil do representante concorda com o sexo (Casada)');
check(/completa/i.test(await txt('#cfqResumo')) && /neste ato representada, em conjunto, por seu Presidente, João Carlos da Silva, e por sua Vice-Presidente, Maria das Dores da Silva/.test(await txt('#cpj_previa')), 'completa; a prévia mostra "neste ato representada, em conjunto, por seu Presidente… e por sua Vice-Presidente…"');
if (process.env.FOTOS) { await page.evaluate(() => document.getElementById('cfq_tipo').scrollIntoView()); await page.screenshot({ path: process.env.FOTOS + '/pj-1.png' }); await page.evaluate(() => document.getElementById('cpj_reps').scrollIntoView()); await page.screenshot({ path: process.env.FOTOS + '/pj-2.png' }); await page.evaluate(() => document.getElementById('cpj_previa').scrollIntoView()); await page.screenshot({ path: process.env.FOTOS + '/pj-3.png' }); }
// validação
await page.fill('#cpj_cnpj', '00.000.000/0001-90'); await page.click('#cliSalvarBtn'); await page.waitForTimeout(400);
check(/CNPJ não confere/.test(await txt('#formErrorCli')) && (await meus()).length === 0, 'CNPJ errado: avisa e não salva');
await page.fill('#cpj_cnpj', '00.000.000/0001-91'); await page.fill(campo(1, 'cpf'), '111.111.111-11'); await page.click('#cliSalvarBtn'); await page.waitForTimeout(400);
check(/CPF do representante 2/.test(await txt('#formErrorCli')), 'CPF de representante errado: avisa qual');
await page.fill(campo(1, 'cpf'), '123.456.789-09'); await page.click('#cliSalvarBtn'); await page.waitForTimeout(1200);
const c1 = (await meus())[0];
check(!!c1 && c1.data.tipoPessoa === 'pj' && c1.data.pj.cnpj === '00.000.000/0001-91' && c1.data.pj.assinatura === 'conjunta' && c1.data.pj.genero === 'F' && c1.data.pj.end.cep === '75.650-079' && c1.data.pj.representantes.length === 2 && c1.data.pj.representantes[1].cargo === 'Vice-Presidente' && c1.data.pj.representantes[0].rgOrgao === 'SSP/GO' && !c1.data.qual, 'gravado em tipoPessoa "pj" e pj (CNPJ, sede, 2 representantes), sem o campo da pessoa física');

console.log('\n— reabrir e o perfil');
await abre({ id: c1.id }); await page.waitForTimeout(400);
check(await vis('#cfq_pjwrap') && await page.locator('#cpj_reps .cpj-rep').count() === 2 && await page.inputValue('#cpj_cnpj') === '00.000.000/0001-91' && await page.inputValue('#cpjs_cid') === 'Cidade' && await page.inputValue(campo(1, 'cargo')) === 'Vice-Presidente', 'ao editar, volta como pessoa jurídica com tudo preenchido');
const ph = await page.evaluate((c) => window.__horusTeste.cfqPerfilHtml(Object.assign({ id: 'x' }, c)), c1.data);
check(/00\.000\.000\/0001-91/.test(ph) && /Presidente<\/b> João Carlos da Silva/.test(ph) && /Vice-Presidente<\/b> Maria das Dores da Silva/.test(ph) && /assinam em conjunto/.test(ph) && /dados completos/.test(ph), 'o perfil mostra CNPJ, sede, os representantes com cargo, "assinam em conjunto" e "dados completos"');
await page.click('#cfq_tipo [data-value="pf"]'); await page.waitForTimeout(200); check(await vis('#cfq_pfwrap'), 'dá para voltar para pessoa física (os dados da empresa ficam guardados)');
await page.click('#cfq_tipo [data-value="pj"]'); await page.waitForTimeout(200); check(await page.locator('#cpj_reps .cpj-rep').count() === 2, 'e voltar para jurídica traz os representantes de volta');

console.log('\n— Gerar minuta com pessoa jurídica');
await page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
await page.evaluate((id) => window.__horusTeste.mnAbrir(id), c1.id); await page.waitForTimeout(1500);
check(/pessoa jurídica/.test(await txt('#overlayMnC')) && await page.locator('#overlayMnC [data-mna="rep"]').count() === 2 && await page.evaluate(() => [...document.querySelectorAll('#overlayMnC [data-mna="rep"]')].every(i => i.checked)), 'a folha mostra a empresa e os dois representantes já marcados (assinam em conjunto)');
check(await page.locator('#mn_endereco').count() === 0 && /endereço da sede/.test(await txt('#overlayMnC')), 'sem pessoa física, não pede endereço de residência (usa a sede)');
await page.click('#overlayMn [data-mna="modelo"][data-v="contrato"]'); await page.waitForTimeout(300);
await page.fill('#mn_acao', 'Ação de Cobrança'); await page.dispatchEvent('#mn_acao', 'change'); await page.fill('#mn_total', '10.000,00'); await page.fill('#mn_parcelas', '2'); await page.fill('#mn_primeiroVencimento', '2026-12-30');
check(/Tudo certo/.test(await txt('#mn_pend')), 'contrato preenchido: "Tudo certo"');
await page.click('#overlayMnC [data-mna="rep"][value="1"]'); await page.waitForTimeout(200);
check(/Tudo certo/.test(await txt('#mn_pend')), 'desmarcar um representante ainda deixa gerar (basta quem assina)');
await page.click('#overlayMnC [data-mna="rep"][value="0"]'); await page.waitForTimeout(200);
check(/escolha quem assina pela empresa/.test(await txt('#mn_pend')) && await page.evaluate(() => document.getElementById('mn_gerar').disabled), 'nenhum representante marcado: a lista pede para escolher e o botão desliga');
await page.click('#overlayMnC [data-mna="rep"][value="0"]'); await page.click('#overlayMnC [data-mna="rep"][value="1"]'); await page.waitForTimeout(200);
await page.click('#mn_gerar'); await page.waitForTimeout(500); if (await page.locator('#mnDlg').count()) await page.click('#mnDlg [data-mna="so-gerar"]'); await page.waitForTimeout(1500);   /* contrato sem honorários cadastrados: a pergunta aparece; aqui só se quer o PDF */
const p1 = pedidos[pedidos.length - 1];
check(!!p1 && p1.modelo === 'contrato' && p1.dados.contratantes[0].tipo === 'pj' && p1.dados.contratantes[0].conjunta === true && p1.dados.contratantes[0].representantes.length === 2 && p1.dados.contratantes[0].representantes[0].cargo === 'Presidente' && p1.dados.contratantes[0].sede.startsWith('Avenida Exemplo, n.º 500') && p1.dados.contratantes[0].cnpj === '00.000.000/0001-91', 'o pedido leva a pessoa jurídica com os dois representantes, o cargo, a sede e "em conjunto"');
check(/Minuta pronta/i.test(await txt('#overlayMnC')), 'o PDF é gerado');
await page.click('#overlayMn [data-mna="outra"]'); await page.click('#overlayMnC [data-mna="rep"][value="1"]'); await page.waitForTimeout(200);
await page.click('#overlayMn [data-mna="modelo"][data-v="declaracao"]'); await page.waitForTimeout(300); await page.click('#mn_gerar'); await page.waitForTimeout(1200);
const p2 = pedidos[pedidos.length - 1];
check(p2.modelo === 'declaracao' && p2.dados.declarante.tipo === 'pj' && p2.dados.declarante.conjunta === false && p2.dados.declarante.representantes.length === 1, 'declaração: só o representante marcado assina (não é mais "em conjunto")');
check(erros.length === 0, 'nenhum erro no navegador' + (erros.length ? ': ' + erros.join(' | ') : ''));
await limpar(); await br.close();
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
