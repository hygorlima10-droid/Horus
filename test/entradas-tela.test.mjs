// Sub-aba Entradas (Finanças) + linha de lucros na Divisão do mês. Só dados fictícios.
// Suba antes:  npx wrangler dev --local --persist-to .dev-data --var SENHA:senha-de-teste-123 --port 8802   (ou: node test/rodar.mjs entradas-tela)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8802', SENHA = 'senha-de-teste-123';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const dia = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10), agora = new Date().toISOString(), hoje = dia(0), mes0 = hoje.slice(0, 7);
let r = await fetch(B + '/login', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ senha: SENHA }), headers: { 'cf-connecting-ip': '9.9.9.2' } }); const ck = r.headers.get('set-cookie').split(';')[0];
const api = (m, p, b) => fetch(B + '/api/db/' + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
for (const col of ['casos', 'termosAcordo', 'alvaras', 'clientes', 'despesas', 'receitasManuais', 'metas', 'saldos', 'config', 'extratos', 'obraMov']) for (const d of (await (await api('GET', col)).json()).docs) await api('DELETE', col + '/' + d.id);
await api('PUT', 'config/backup', { ultimoEm: agora });
// honorários cadastrados e recebidos hoje: processo (à vista), acordo (1 parcela) e alvará
await api('PUT', 'casos/c1', { cliente: 'Joana Pereira Lima', nomeAcao: 'Inventário', origem: 'proprio', doProcesso: true, formaPagamento: 'avista', valorHonorarios: 1000, avista: { data: hoje, pago: true, dataRecebimento: hoje, recebidoEm: agora }, criadoEm: agora });
await api('PUT', 'termosAcordo/a1', { partes: 'Construtora Alfa', origem: 'proprio', valorMeuHonorario: 400, parcelas: [{ numero: 1, valor: 400, data: hoje, pago: true, dataRecebimento: hoje, recebidoEm: agora }], criadoEm: agora });
await api('PUT', 'alvaras/v1', { partes: 'Carlos Eduardo Menezes', origem: 'proprio', valorMeuHonorario: 700, status: 'recebido', dataRecebimento: hoje, recebidoEm: agora, previsaoLevantamento: hoje, criadoEm: agora });
// lançados à mão e transferências
await api('PUT', 'receitasManuais/r1', { descricao: 'Pix de Fulano de Tal', coluna: 'pj', valor: 300, mesReferencia: mes0, data: hoje, recorrente: false, criadoEm: agora });
await api('PUT', 'receitasManuais/r2', { descricao: 'Aluguel recebido', coluna: 'pf', valor: 1300, mesReferencia: mes0, data: hoje, recorrente: false, criadoEm: agora });
const par = async (id, rot, valor) => { await api('PUT', 'receitasManuais/t' + id, { descricao: rot + ' (da PJ)', coluna: 'pf', valor, mesReferencia: mes0, data: hoje, recorrente: false, transferenciaId: 'tf' + id, criadoEm: agora });
  await api('PUT', 'despesas/t' + id, { nome: rot + ' para PF', coluna: 'pj', tipo: 'unica', categoria: 'pessoal', valor, data: hoje, mesReferencia: mes0, pago: true, dataPagamento: hoje, transferenciaId: 'tf' + id, criadoEm: agora }); };
await par('1', 'Pró-labore', 3000); await par('2', 'Distribuição de lucros', 1000);
await api('PUT', 'receitasManuais/ap1', { descricao: 'Aporte da PF', coluna: 'pj', valor: 500, mesReferencia: mes0, data: hoje, recorrente: false, transferenciaId: 'tfap', semDivisao: true, criadoEm: agora });
await api('PUT', 'saldos/pj', { coluna: 'pj', saldoAtual: 9000, atualizadoEm: agora, historico: [{ valor: 9000, data: agora }] });
await api('PUT', 'saldos/pf', { coluna: 'pf', saldoAtual: 5000, atualizadoEm: agora, historico: [{ valor: 5000, data: agora }] });
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 900 } }); const page = await ctx.newPage(); const erros = []; page.on('pageerror', e => erros.push(e.message)); page.on('console', m => { if (m.type() === 'error' && /notas:/.test(m.text())) erros.push(m.text()); }); await page.route(/fonts\./, r => r.abort());
await page.goto(B + '/'); await page.fill('input[name=senha]', SENHA); await page.click('button[type=submit]'); await page.waitForTimeout(2800);
const aba = async k => { await page.evaluate(x => document.querySelector('#drawer .dr-it[data-fin="' + x + '"]').click(), k); await page.waitForTimeout(900); };
const vis = s => page.evaluate(x => { const e = document.querySelector(x); return !!e && e.offsetParent !== null; }, s);
const tx = s => page.evaluate(x => (document.querySelector(x) || {}).innerText.replace(/\s+/g, ' ') || '', s);
// 1) Divisão do mês: linha das transferências extras / dos lucros
await aba('geral');
let dv = await tx('#finGeral');
check(/Transferências extras para a PF/.test(dv) && /R\$\s*4\.000,00/.test(dv), 'Divisão: transferências acima do plano aparecem numa linha própria (R$ 4.000,00) — ' + (dv.match(/Transfer[^R]*R\$\s*[\d.,]+/) || [''])[0]);
// 2) sub-aba Entradas existe, depois de Despesas
await aba('pj');
const barra = await page.evaluate(() => [...document.querySelectorAll('[data-mf-aba]')].map(b => b.textContent.trim()).join('|'));
check(/Despesas\|Entradas\|/.test(barra), 'a sub-aba Entradas fica logo depois de Despesas (' + barra + ')');
check(/Ver em Entradas/.test(await tx('#colunaFinanceiroPj')) && !(await vis('#colunaFinanceiroPj [data-nova-receita]')), 'na PJ ficou só o resumo com "Ver em Entradas" (sem a lista nem o botão de lançar)');
check(/Cadastrados no sistema R\$\s*2\.100,00/.test(await tx('#colunaFinanceiroPj')), 'o resumo da PJ separa os honorários cadastrados (R$ 2.100,00)');
await aba('pf');
check(/Ver em Entradas/.test(await tx('#colunaFinanceiroPf')) && !(await vis('#colunaFinanceiroPf [data-nova-receita]')), 'na PF também: resumo com "Ver em Entradas"');
await page.click('#colunaFinanceiroPf [data-ent="ir"]'); await page.waitForTimeout(900);
check(await vis('#finEntradas') && !(await vis('#colunaFinanceiroPf')), 'o link leva à aba Entradas');
// 3) totais e lista
let e = await tx('#finEntradas');
check(/R\$\s*2\.400,00 ENTROU NA/i.test(e) || /R\$ 2\.400,00.*entrou na/i.test(e), 'total que entrou na PJ = R$ 2.400,00 (honorários 2.100 + avulso 300, sem o aporte)');
check(/R\$\s*1\.300,00/.test(e) && /R\$\s*4\.000,00/.test(e) && /R\$\s*500,00/.test(e), 'PF R$ 1.300,00, da PJ para a PF R$ 4.000,00 e da PF para a PJ R$ 500,00');
check(/Joana Pereira Lima/.test(e) && /Construtora Alfa/.test(e) && /Carlos Eduardo Menezes/.test(e), 'os honorários cadastrados (processo, acordo e alvará) aparecem');
check(/Processo/.test(e) && /Acordo/.test(e) && /Alvará/.test(e), 'cada um com a origem (Processo, Acordo, Alvará)');
check(/Pix de Fulano de Tal/.test(e) && /avulso/i.test(e) && /Aluguel recebido/.test(e), 'os avulsos aparecem com o selo "avulso"');
check(/transferência PJ → PF/i.test(e) && /transferência PF → PJ/i.test(e) && /Distribuição de lucros/.test(e) && /Pró-labore/.test(e), 'as transferências aparecem com o sentido (PJ → PF, PF → PJ)');
const btn = await page.evaluate(() => { const b = document.querySelector('#finEntradas [data-ent="nova"]'); return { t: b.textContent.trim(), antes: getComputedStyle(b, '::before').content }; });
check(btn.t === 'Lançar receita' && (btn.antes === 'none' || btn.antes === 'normal' || btn.antes === '""'), 'o botão é "Lançar receita", sem o sinal de +');
// 4) filtros
const f = async (g, v) => { await page.click('[data-ent-f="' + g + '"][data-v="' + v + '"]'); await page.waitForTimeout(400); return tx('#finEntradas'); };
e = await f('origem', 'cad'); check(/Joana Pereira Lima/.test(e) && !/Pix de Fulano/.test(e) && !/Aluguel recebido/.test(e) && !(await vis('#entRec_pj .financeiro-item')), 'Origem = Cadastrado mostra só os honorários do sistema');
e = await f('origem', 'transf'); check(!/Joana Pereira Lima/.test(e) && /Pró-labore/.test(e) && !/Pix de Fulano/.test(e), 'Origem = Transferência mostra só as transferências');
e = await f('origem', 'avulso'); check(/Pix de Fulano/.test(e) && /Aluguel recebido/.test(e) && !/Pró-labore/.test(e) && !/Joana Pereira Lima/.test(e), 'Origem = Avulso mostra só os lançados à mão');
e = await f('origem', 'tudo'); e = await f('conta', 'pf'); check(/Aluguel recebido/.test(e) && !/Pix de Fulano/.test(e) && !/Joana Pereira Lima/.test(e), 'Conta = PF esconde a PJ e os honorários');
e = await f('conta', 'tudo'); await page.fill('#entBusca', 'construtora'); await page.waitForTimeout(400); e = await tx('#finEntradas');
check(/Construtora Alfa/.test(e) && !/Joana Pereira Lima/.test(e) && !/Pix de Fulano/.test(e), 'a busca filtra por nome');
await page.fill('#entBusca', ''); await page.waitForTimeout(300);
// 5) lançar receita pela própria aba
await page.click('#finEntradas [data-ent="nova"]'); await page.waitForSelector('#receitaDescInput');
await page.fill('#receitaDescInput', 'Venda do tablet'); await page.fill('#receitaValorInput', '250').catch(() => {});
await page.click('#saveBtnReceita'); await page.waitForTimeout(1500);
const okRec = /Venda do tablet/.test(await tx('#finEntradas'));
if (!okRec) console.log('   DEBUG erro do formulário: ' + await tx('#formErrorReceita') + ' | aba atual: ' + await page.evaluate(() => [document.getElementById('finEntradas').style.display, document.querySelector('.dr-it.ativo,.dr-it.active')?.getAttribute('data-fin')].join(',')) + ' | texto: ' + (await tx('#finEntradas')).slice(0, 300));
check(okRec, '"Lançar receita" lança na própria aba e a receita aparece nela');
// 6) tocar num honorário abre a origem
await page.evaluate(() => document.querySelector('[data-ent-abrir^="acordo|"]').click()); await page.waitForTimeout(900);
check(await page.evaluate(() => /Construtora Alfa/.test((document.querySelector('#bodyAcordos') || document.body).innerText)) && await page.evaluate(() => document.querySelector('[data-tab="acordos"].ativo, [data-tab="acordos"].active, [data-tab="acordos"][aria-current]') !== null || !document.getElementById('finEntradas').offsetParent), 'tocar no acordo abre o acordo de origem');
// 7) só lucros: a linha passa a se chamar "Lucros distribuídos"
await api('DELETE', 'receitasManuais/t1'); await api('DELETE', 'despesas/t1');
await page.reload(); await page.waitForTimeout(2800); await aba('geral'); dv = await tx('#finGeral');
check(/Lucros distribuídos \(fora do plano\)/.test(dv) && /R\$\s*1\.000,00/.test(dv), 'só com lucros extras, a linha se chama "Lucros distribuídos (fora do plano)" (R$ 1.000,00)');
// 8) celular: nada estoura a largura
await aba('entradas'); await page.waitForTimeout(600);
const larg = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
check(larg.sw <= larg.cw + 1, 'no celular a aba Entradas não estoura a largura (' + larg.sw + ' / ' + larg.cw + ')');
const sub = await page.evaluate(() => { const l = document.querySelector('.ent-lk'); const sd = l && l.querySelector('.ent-sub'); if (!sd) return 'sem sub-linha'; const c = getComputedStyle(sd), r = sd.getBoundingClientRect(); return JSON.stringify({ t: sd.innerText, display: c.display, h: Math.round(r.height), w: Math.round(r.width), fs: c.fontSize, vis: c.visibility, op: c.opacity, col: c.color, pai: Math.round(l.getBoundingClientRect().height) }); });
check(!/sem sub-linha/.test(sub), 'cada honorário cadastrado mostra a data e a origem na segunda linha: ' + sub);
if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/entradas-390.png', fullPage: true });
// menu lateral enxuto: só o essencial de Finanças fica à vista; o resto abre pelas abas de Finanças
await page.evaluate(() => { const m = document.getElementById('btMais'); if (m) m.click(); }); await page.waitForTimeout(500);
const menu = await page.evaluate(() => [...document.querySelectorAll('#drawer .dr-it')].filter(e => e.offsetParent !== null).map(e => (e.querySelector('.lab') || e).textContent.trim()));
const fica = ['Resumo', 'Hygor (PJ)', 'Pessoa física', 'Construção', 'Extratos do banco'], sai = ['Despesas', 'Entradas', 'Patrimônio e metas', 'Orçamento', 'Análises', 'Recebi R$'];
check(fica.every(n => menu.includes(n)), 'menu lateral: continuam à vista Resumo, PJ, PF, Construção e Extratos (faltando: ' + (fica.filter(n => !menu.includes(n)).join(', ') || 'nenhum') + ')');
check(sai.every(n => !menu.includes(n)), 'menu lateral: saíram Despesas, Entradas, Patrimônio, Orçamento, Análises e Recebi R$ (ainda à vista: ' + (sai.filter(n => menu.includes(n)).join(', ') || 'nenhum') + ')');
check(await page.evaluate(() => [...document.querySelectorAll('.md-abas button')].some(b => /Orçamento/.test(b.textContent)) || !!document.querySelector('#drawer .dr-it[data-fin="orcamento"]')), 'Orçamento continua existindo (barra de abas de Finanças / botão escondido)');
// 6) Notas fiscais (fase 1, só o proprietário): botão em cada recebimento, aviso na Central, dispensar, registrar a nota emitida
const ir = async () => { await aba('pj'); await page.click('#colunaFinanceiroPj [data-ent="ir"]'); await page.waitForTimeout(900); };
const fecha = () => page.evaluate(() => document.querySelectorAll('.overlay.show').forEach(o => o.classList.remove('show')));
const semNota = async () => { const t = await tx('#nfWrap .md-abas'); const m = t.match(/Sem nota\s*(\d+)/i); return m ? +m[1] : 0; };
const fotoNf = async (n) => { if (!process.env.FOTOS) return; await page.screenshot({ path: process.env.FOTOS + '/nf-celular-' + n + '.png' }); await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(500); await page.screenshot({ path: process.env.FOTOS + '/nf-desktop-' + n + '.png' }); if (n === 'emitidas') { await page.locator('#drawer .nf-menu').scrollIntoViewIfNeeded(); await page.locator('#drawer').screenshot({ path: process.env.FOTOS + '/nf-desktop-menu.png' }); } await page.setViewportSize({ width: 390, height: 900 }); await page.waitForTimeout(300); };
const abreNotas = async () => { await page.evaluate(() => document.querySelector('#drawer .dr-it[data-tab="notasfiscais"]').click()); await page.waitForTimeout(900); };
const arq = async (sub) => { await page.click('#nfWrap [data-nfa="aba"][data-k="arq"]'); await page.waitForTimeout(300); await page.click('#nfWrap [data-nfa="sub"][data-k="' + sub + '"]'); await page.waitForTimeout(300); };
await page.evaluate(() => document.querySelector('#drawer .dr-it[data-tab="inicio"]').click()); await page.waitForTimeout(900);
check(!(await vis('#atencaoLista .nf-central')), 'Notas: sem data de início escolhida, a Central não acusa nada (não alarma o histórico)');
await ir();
check(!(await vis('#finEntradas [data-nf="lista"]')), 'Notas: Entradas não tem mais a sub-aba/botão de notas (só o estado em cada recebimento)');
check(await vis('#drawer .dr-it[data-tab="notasfiscais"]') && await page.evaluate(() => !!document.querySelector('#drawer .dr-it[data-tab="notasfiscais"] use[href="#ic-leao"]')), 'Notas: o menu Ferramentas tem o item "Notas fiscais" com o ícone do leão');
const nBot = await page.evaluate(() => document.querySelectorAll('#finEntradas [data-nf="abrir"]').length);
check(nBot >= 4, 'Notas: botão "Nota" em cada honorário cadastrado e na receita avulsa da PJ (' + nBot + ' botões)');
await abreNotas();
check(/Começar: preencher os dados/.test(await tx('#nfWrap')), 'Notas: primeira abertura explica e convida a preencher os dados');
await page.click('#nfWrap [data-nfa="aba"][data-k="cfg"]'); await page.waitForTimeout(300);
const dados = await tx('#nfWrap');
check(/Murilo/.test(dados) && /Morrinhos/.test(dados) && /A3/.test(dados) && /A1/.test(dados), 'Notas: aba Dados mostra o Murilo como tomador, Morrinhos-GO e a escolha de assinatura A1/A3');
await page.route(/viacep\.com\.br/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ logradouro: 'Rua de Teste', bairro: 'Centro', localidade: 'Goiânia', uf: 'GO' }) }));
await page.fill('#nfc_pcep', '74000000'); await page.waitForTimeout(900);
check(await page.inputValue('#nfc_pcep') === '74000-000' && await page.inputValue('#nfp_log') === 'Rua de Teste' && await page.inputValue('#nfp_bai') === 'Centro' && await page.inputValue('#nfp_cid') === 'Goiânia', 'Notas: digitar o CEP do prestador preenche rua, bairro e cidade sozinho (e põe o hífen)');
await page.fill('#nfc_pcep', '75650000'); await page.fill('#nfp_cid', 'Morrinhos');
await page.fill('#nfc_pn', 'Advogado de Teste'); await page.fill('#nfc_pc', '11222333000181'); await page.fill('#nfc_desde', mes0 + '-01');
await page.fill('#nfc_rbt', '340000'); await page.dispatchEvent('#nfc_rbt', 'input'); await page.waitForTimeout(300);
check(/Faixa 2/.test(await tx('#nfc_rbtr')) && /6,62/.test(await tx('#nfc_rbtr')), 'Notas: ajuda de alíquota do Simples (Anexo IV) calcula 6,62% para R$ 340 mil');
await page.click('#nfWrap [data-nfa="usaraliq"]'); await page.fill('#nfc_mn', 'Escritório de Teste Ltda'); await page.fill('#nfc_mc', '11444777000161');
await page.click('#nfWrap [data-nfa="cfgsalvar"]'); await page.waitForTimeout(1200);
check(/Dados salvos/.test(await tx('#nfWrap')) && await semNota() >= 4, 'Notas: dados salvos e o controle começa a valer (' + await semNota() + ' sem nota)');
const antes = await semNota();
await fecha(); await page.reload(); await page.waitForTimeout(3800);
const chip = await tx('#atencaoLista .nf-central');
check(/recebimentos sem nota fiscal/.test(chip) && chip.includes(String(antes)), 'Notas: depois de reabrir o Horus, a Central avisa "' + antes + ' recebimentos sem nota fiscal"');
await page.click('#atencaoLista .nf-central'); await page.waitForTimeout(700);
check(await semNota() === antes && await vis('#nfWrap [data-nfa="abrir"]'), 'Notas: o aviso da Central abre a lista "Sem nota", um botão por recebimento');
await fotoNf('sem-nota');
await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(500);
const ficha = await tx('#nfWrap');
check(/Copiar tudo/.test(ficha) && /171401|Advocacia/.test(ficha) && /Morrinhos/.test(ficha) && /Murilo|Advogado de Teste/.test(ficha), 'Notas: ficha "Preparar nota" traz serviço (advocacia 171401), município, prestador e botão Copiar tudo');
// editar tomador e serviço da nota
await page.click('#nfWrap [data-nfa="editar"]'); await page.waitForTimeout(300);
check(await vis('#nfe_nome') && await vis('#nfe_doc') && await vis('#nfe_desc') && await vis('#nfe_val') && await vis('#nfe_comp'), 'Notas: dá para editar tomador, endereço, descrição, data e valor da nota');
await page.fill('#nfe_nome', 'Tomador Editado Ltda'); await page.fill('#nfe_doc', '52998224725'); await page.fill('#nfe_cep', '74000000'); await page.waitForTimeout(900); await page.fill('#nfe_num', '77');
check(await page.inputValue('#nfe_log') === 'Rua de Teste' && await page.inputValue('#nfe_cid') === 'Goiânia', 'Notas: o CEP do tomador também preenche o endereço');
await page.fill('#nfe_doc', '11111111111'); await page.click('#nfWrap [data-nfa="editsalvar"]'); await page.waitForTimeout(300);
check(/CPF não confere/.test(await tx('#nfe_msg')), 'Notas: CPF inválido é recusado na edição');
await page.fill('#nfe_doc', '52998224725'); await page.fill('#nfe_desc', 'Honorários de êxito — descrição editada'); await page.fill('#nfe_val', '900,50');
await page.click('#nfWrap [data-nfa="editsalvar"]'); await page.waitForTimeout(1000);
const fe = await tx('#nfWrap');
check(/Tomador Editado Ltda/.test(fe) && /529\.982\.247-25/.test(fe) && /Rua de Teste/.test(fe) && /descrição editada/.test(fe) && /R\$\s*900,50/.test(fe) && /editada à mão/.test(fe), 'Notas: a ficha passa a mostrar os dados editados e marca "editada à mão"');
check(!/falta preencher/.test(fe) || !/CPF\/CNPJ do tomador\s*falta/.test(fe), 'Notas: com o CPF informado à mão, some o aviso de CPF faltando');
await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(400);
check(await semNota() === antes, 'Notas: editar não tira o recebimento do alerta (continua sem nota)');
await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(400);
check(/Tomador Editado Ltda/.test(await tx('#nfWrap')), 'Notas: ao reabrir a nota, os dados editados continuam lá');
await page.click('#nfWrap [data-nfa="disp"]'); await page.waitForTimeout(300);
check(/responsabilidade do advogado/.test(await tx('#nfWrap')), 'Notas: dispensar avisa que é decisão e responsabilidade do advogado');
await page.click('#nfWrap [data-nfa="dispsalvar"]'); await page.waitForTimeout(1000);
await page.evaluate(() => document.querySelector('#nfWrap [data-nfa="voltar"]') && document.querySelector('#nfWrap [data-nfa="voltar"]').click()); await page.waitForTimeout(400);
check(await semNota() === antes - 1, 'Notas: dispensar tira o recebimento do alerta (' + await semNota() + ' sem nota)');
await arq('disp');
check(/Dispensada/.test(await tx('#nfWrap')) && await vis('#nfWrap [data-nfa="abrir"]'), 'Notas: o recebimento dispensado aparece em Arquivadas › Dispensadas');
await fotoNf('arquivadas');
await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(400);
await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(400);
await page.click('#nfWrap [data-nfa="regform"]'); await page.waitForTimeout(300);
await page.fill('#nfr_n', '15'); await page.fill('#nfr_k', '12345678901234567890123456789012345678901234567890');
await page.click('#nfWrap [data-nfa="regsalvar"]'); await page.waitForTimeout(1500);
const emit = await tx('#nfWrap');
check(/Nota emitida/i.test(emit) && /1234 5678 9012/.test(emit), 'Notas: registrar a nota emitida (número e chave de 50 dígitos) muda o status');
check(await vis('#nfWrap [data-nfa="zap"]') && await vis('#nfWrap [data-nfa="mail"]'), 'Notas: nota emitida oferece enviar por WhatsApp e por e-mail');
await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(300);
check(await semNota() === antes - 2, 'Notas: a nota registrada também sai do alerta (' + await semNota() + ' sem nota)');
await page.click('#nfWrap [data-nfa="aba"][data-k="emit"]'); await page.waitForTimeout(400);
check(/Nota nº 15/.test(await tx('#nfWrap')), 'Notas: aba Emitidas lista a nota nº 15');
await fotoNf('emitidas');
check(/\d+ notas? emitidas?/i.test(await tx('#nfWrap .nf-resumo')) && /R\$/.test(await tx('#nfWrap .nf-resumo')), 'Notas: Emitidas traz o resumo do mês (quantas notas e quanto)');
{ const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('#nfWrap [data-nfa="csv"]')]);
  check(!!dl && /^notas-emitidas-\d{4}-\d{2}\.csv$/.test(dl.suggestedFilename()), 'Notas: "Relatório do mês para o contador" entrega o arquivo notas-emitidas-AAAA-MM.csv'); }
await page.click('#nfWrap [data-nfa="mes"][data-v="-1"]'); await page.waitForTimeout(300);
check(/Nenhuma nota de recebimento cadastrado emitida neste mês/i.test(await tx('#nfWrap')), 'Notas: o botão ‹ volta um mês (sem notas nesse mês)');
await page.click('#nfWrap [data-nfa="mes"][data-v="1"]'); await page.waitForTimeout(300);
check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Notas: a aba cabe em 390 px, sem barra de lado');
check(await page.evaluate(() => { const b = document.querySelector('#nfWrap .md-abas'); return !!b && b.getAttribute('role') === 'tablist' && b.querySelectorAll('button[role="tab"]').length === 4; }), 'Notas: sub-abas no mesmo desenho das outras abas (Sem nota, Emitidas, Arquivadas, Dados)');

// 7) Notas fiscais (fase 3): emitir pelo Horus (governo de mentira), certificado no cofre, nota avulsa, teste × produção
{
  const { default: forge } = await import('node-forge'); const { createServer } = await import('node:http'); const zlib = await import('node:zlib');
  let conta = 0; const gov = createServer((rq, rs) => { let t = ''; rq.on('data', c => t += c); rq.on('end', () => { conta++; const nfse = '<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe><nNFSe>' + conta + '</nNFSe></infNFSe></NFSe>';
    rs.setHeader('content-type', 'application/json'); rs.statusCode = 201; rs.end(JSON.stringify({ chaveAcesso: 'NFS' + String(conta).padStart(50, '5'), nfseXmlGZipB64: zlib.gzipSync(Buffer.from(nfse)).toString('base64') })); }); });
  await new Promise(ok => gov.listen(18818, '127.0.0.1', ok));
  const kp = forge.pki.rsa.generateKeyPair(2048), ct = forge.pki.createCertificate(); ct.publicKey = kp.publicKey; ct.serialNumber = '01'; ct.validity.notBefore = new Date('2026-01-10T00:00:00Z'); ct.validity.notAfter = new Date('2027-12-10T00:00:00Z');
  const at = [{ name: 'commonName', value: 'ADVOGADO DE TESTE ME:11222333000181' }]; ct.setSubject(at); ct.setIssuer(at); ct.sign(kp.privateKey, forge.md.sha256.create());
  const pfx = Buffer.from(forge.asn1.toDer(forge.pkcs12.toPkcs12Asn1(kp.privateKey, [ct], 'senha-falsa', { algorithm: '3des' })).getBytes(), 'binary');
  await page.route(/viacep\.com\.br/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ logradouro: 'Rua de Teste', bairro: 'Centro', localidade: 'Morrinhos', uf: 'GO', ibge: '5213806' }) }));
  await page.click('#nfWrap [data-nfa="voltar"]').catch(() => {}); await page.waitForTimeout(200);
  await page.click('#nfWrap [data-nfa="aba"][data-k="cfg"]'); await page.waitForTimeout(900);
  let d7 = await tx('#nfWrap');
  check(/Emitir pelo Horus/.test(d7) && /✗ Certificado A1/.test(d7) && !/segredo|cofre da cloudflare/i.test(d7), 'Emissão: aba Dados mostra o que falta (só o certificado), sem pedir segredo nem cofre da Cloudflare');
  check(/Testes \(a nota não vale\)/.test(d7) && await page.evaluate(() => document.querySelector('#nfWrap [data-nfa="amb2"]').classList.contains('active')), 'Emissão: o ambiente começa em TESTES');
  await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(300);
  await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(500);
  check(!(await vis('#nfWrap [data-nfa="emitirconf"]')) && /falta enviar o certificado A1/.test(await tx('#nfWrap')), 'Emissão: sem certificado a ficha não oferece emitir e explica o que falta');
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.click('#nfWrap [data-nfa="aba"][data-k="cfg"]'); await page.waitForTimeout(400);
  await page.setInputFiles('#nfx_pfx', { name: 'certificado.pfx', mimeType: 'application/x-pkcs12', buffer: pfx }); await page.fill('#nfx_senha', 'errada');
  await page.click('#nfWrap [data-nfa="certenviar"]'); await page.waitForTimeout(1500);
  check(/Senha do certificado errada/.test(await tx('#nfWrap')), 'Emissão: senha errada é recusada com texto simples');
  await page.setInputFiles('#nfx_pfx', { name: 'certificado.pfx', mimeType: 'application/x-pkcs12', buffer: pfx }); await page.fill('#nfx_senha', 'senha-falsa');
  await page.click('#nfWrap [data-nfa="certenviar"]'); await page.waitForTimeout(1800);
  d7 = await tx('#nfWrap');
  check(/✓ Certificado A1/.test(d7) && /ADVOGADO DE TESTE ME/.test(d7) && /11222333000181/.test(d7) && !(await vis('#nfx_senha')), 'Emissão: certificado guardado; mostra titular e CNPJ e some o campo da senha');
  check(!d7.includes('senha-falsa') && !(await page.evaluate(() => document.documentElement.innerHTML.includes('senha-falsa'))), 'Emissão: a senha não fica na página');
  // recebimento: emitir de teste
  await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(300);
  const pend0 = await semNota();
  await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(600);
  check(await vis('#nfWrap [data-nfa="emitirconf"]') && /\(teste\)/.test(await tx('#nfWrap [data-nfa="emitirconf"]')), 'Emissão: com tudo pronto a ficha oferece "Emitir pelo Horus (teste)"');
  await page.click('#nfWrap [data-nfa="emitirconf"]'); await page.waitForTimeout(500);
  if (/Falta o CPF ou CNPJ do tomador/.test(await tx('#nfWrap'))) {   // o tomador deste recebimento não tem CPF no cadastro: o botão de emitir fica travado até editar
    check(await page.evaluate(() => document.querySelector('#nfWrap [data-nfa="emitirok"]').disabled), 'Emissão: sem CPF/CNPJ do tomador o botão de emitir fica travado');
    await page.click('#nfWrap .pb-aviso [data-nfa="editar"]'); await page.waitForTimeout(300); await page.fill('#nfe_doc', '52998224725'); await page.click('#nfWrap [data-nfa="editsalvar"]'); await page.waitForTimeout(900);
    await page.click('#nfWrap [data-nfa="emitirconf"]'); await page.waitForTimeout(500);
  }
  const cf = await tx('#nfWrap');
  check(/conferir e emitir/i.test(cf) && /TESTES/.test(cf) && /Morrinhos/.test(cf) && await vis('#nfWrap [data-nfa="emitirok"]'), 'Emissão: tela de conferência mostra TESTES, prestador, tomador, serviço e valor');
  check(await vis('#nfx_sen'), 'Emissão: a conferência pede a senha do certificado');
  await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(500);
  check(/Digite a senha do certificado/.test(await tx('#nfWrap')), 'Emissão: sem senha, avisa e não emite');
  await page.fill('#nfx_sen', 'senha-errada'); await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(2000);
  check(/Senha do certificado errada/.test(await tx('#nfWrap')) && await page.inputValue('#nfx_sen') === '', 'Emissão: senha errada é recusada e o campo fica limpo');
  await page.fill('#nfx_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(2500);
  check(!(await page.evaluate(() => document.documentElement.innerHTML.includes('senha-falsa'))), 'Emissão: depois de emitir, a senha não fica na página');
  const aposT = await tx('#nfWrap');
  check(/nota de TESTE \(nº 1, não vale\)/i.test(aposT) && /continua .sem nota./.test(aposT), 'Emissão: nota de teste nº 1 emitida e o recebimento continua "sem nota"');
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(400);
  check(await semNota() === pend0, 'Emissão: nota de teste não tira o recebimento do alerta (' + await semNota() + ' sem nota)');
  // avulsa
  await arq('av');
  check(/Nenhuma nota avulsa/.test(await tx('#nfWrap')) && await vis('#nfWrap [data-nfa="avnova"]'), 'Avulsa: Arquivadas › Avulsas começa vazia com o botão "Nova nota avulsa"');
  await page.click('#nfWrap [data-nfa="avnova"]'); await page.waitForTimeout(400);
  await page.selectOption('#nfv_cli', 'murilo'); await page.waitForTimeout(300);
  check(await page.inputValue('#nfv_nome') === 'Escritório de Teste Ltda' && await page.inputValue('#nfv_doc') !== '', 'Avulsa: escolher "Murilo" preenche o tomador com o cadastro das notas');
  await page.fill('#nfv_doc', '123'); await page.fill('#nfv_val', '350,00'); await page.fill('#nfv_desc', 'Consulta jurídica');
  await page.click('#nfWrap [data-nfa="avconf"]'); await page.waitForTimeout(300);
  check(/CPF tem 11 números|CNPJ, 14/.test(await tx('#nfv_msg')), 'Avulsa: documento incompleto é recusado antes de emitir');
  await page.fill('#nfv_doc', '11444777000161'); await page.dispatchEvent('#nfv_doc', 'input');
  await page.click('#nfWrap [data-nfa="avconf"]'); await page.waitForTimeout(500);
  check(/conferir e emitir/i.test(await tx('#nfWrap')) && /Consulta jurídica/.test(await tx('#nfWrap')) && /350,00/.test(await tx('#nfWrap')), 'Avulsa: conferência mostra serviço e valor');
  await page.fill('#nfx_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(2500);
  check(/nota de teste emitida/i.test(await tx('#nfWrap')), 'Avulsa: nota de teste emitida');
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(400);
  check(/TESTE nº 2/.test(await tx('#nfWrap')), 'Avulsa: aparece na lista de Avulsas como TESTE nº 2');
  // produção
  await page.click('#nfWrap [data-nfa="aba"][data-k="cfg"]'); await page.waitForTimeout(500);
  await page.click('#nfWrap [data-nfa="amb1"]'); await page.waitForTimeout(300);
  check(/digite PRODUCAO/.test(await tx('#nfWrap')), 'Produção: pede para digitar PRODUCAO');
  await page.fill('#nfx_conf', 'errado'); await page.click('#nfWrap [data-nfa="amb1ok"]'); await page.waitForTimeout(800);
  check(/PRODUCAO/.test(await tx('#nfWrap')) && await page.evaluate(() => document.querySelector('#nfWrap [data-nfa="amb2"]').classList.contains('active')), 'Produção: confirmação errada não muda nada');
  await page.fill('#nfx_conf', 'PRODUCAO'); await page.click('#nfWrap [data-nfa="amb1ok"]'); await page.waitForTimeout(1200);
  check(await page.evaluate(() => document.querySelector('#nfWrap [data-nfa="amb1"]').classList.contains('active')), 'Produção: com a confirmação certa o ambiente passa a "Valendo de verdade"');
  await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(300);
  await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(500);
  await page.click('#nfWrap [data-nfa="emitirconf"]'); await page.waitForTimeout(500);
  check(/VALE DE VERDADE/.test(await tx('#nfWrap')) && /Emitir a nota que vale/.test(await tx('#nfWrap')), 'Produção: a conferência avisa em vermelho que a nota vale');
  await page.fill('#nfx_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(2500);
  const aposP = await tx('#nfWrap');
  check(/nota emitida/i.test(aposP) && /Número da NFS-e\s*3/.test(aposP) && await vis('#nfWrap [data-nfa="zap"]') && await vis('#nfWrap [data-nfa="xml"]') && !(await vis('#nfWrap [data-nfa="desfazer"]')), 'Produção: nota nº 3 emitida; oferece WhatsApp, e-mail e XML; sem "Desfazer"');
  { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('#nfWrap [data-nfa="xml"]')]);
    check(!!dl && /^nfse-3\.xml$/.test(dl.suggestedFilename()), 'XML: o botão entrega o arquivo nfse-3.xml (sem abrir página em branco no celular)'); }
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(400);
  check(await semNota() === pend0 - 1, 'Produção: a nota que vale tira o recebimento do alerta (' + await semNota() + ' sem nota)');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Emissão: a aba continua cabendo em 390 px');
  await new Promise(ok => gov.close(ok));
}
await fecha();
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
