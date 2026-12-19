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
const semNota = async () => { const t = await tx('#nfWrap .md-abas'); const m = t.match(/Emissão\s*(\d+)/i); return m ? +m[1] : 0; };
const fotoNf = async (n) => { if (!process.env.FOTOS) return; await page.screenshot({ path: process.env.FOTOS + '/nf-celular-' + n + '.png' }); await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(500); await page.screenshot({ path: process.env.FOTOS + '/nf-desktop-' + n + '.png' }); if (n === 'emitidas') { await page.locator('#drawer .nf-menu').scrollIntoViewIfNeeded(); await page.locator('#drawer').screenshot({ path: process.env.FOTOS + '/nf-desktop-menu.png' }); } await page.setViewportSize({ width: 390, height: 900 }); await page.waitForTimeout(300); };
const abreNotas = async () => { await page.evaluate(() => document.querySelector('#drawer .dr-it[data-tab="notasfiscais"]').click()); await page.waitForTimeout(900); };
const arq = async (sub) => { await page.click('#nfWrap [data-nfa="aba"][data-k="arq"]'); await page.waitForTimeout(300); await page.click('#nfWrap [data-nfa="filtro"]'); await page.waitForTimeout(200); await page.click('#nfWrap [data-nfa="sub"][data-k="' + sub + '"]'); await page.waitForTimeout(300); };
await page.evaluate(() => document.querySelector('#drawer .dr-it[data-tab="inicio"]').click()); await page.waitForTimeout(900);
check(!(await vis('#atencaoLista .nf-central')), 'Notas: sem data de início escolhida, a Central não acusa nada (não alarma o histórico)');
await ir();
check(!(await vis('#finEntradas [data-nf="lista"]')), 'Notas: Entradas não tem mais a sub-aba/botão de notas (só o estado em cada recebimento)');
check(await vis('#drawer .dr-it[data-tab="notasfiscais"]') && await page.evaluate(() => !!document.querySelector('#drawer .dr-it[data-tab="notasfiscais"] use[href="#ic-notas"]')), 'Notas: o menu Ferramentas tem o item "Notas fiscais" com o ícone de prancheta com por cento');
const nBot = await page.evaluate(() => document.querySelectorAll('#finEntradas [data-nf="abrir"]').length);
check(nBot >= 4, 'Notas: botão "Nota" em cada honorário cadastrado e na receita avulsa da PJ (' + nBot + ' botões)');
await abreNotas();
check(/Começar: preencher os dados/.test(await tx('#nfWrap')), 'Notas: primeira abertura explica e convida a preencher os dados');
await page.click('#nfWrap [data-nfa="aba"][data-k="cfg"]'); await page.waitForTimeout(300);
const dados = await tx('#nfWrap');
check(/Murilo/.test(dados) && /Morrinhos/.test(dados) && /A1/.test(dados) && !/A3|OAB/.test(dados) && !(await vis('#nfWrap [data-nfa="ass"]')), 'Notas: aba Dados mostra o Murilo como tomador, Morrinhos-GO e só o certificado A1 (sem escolha de A3)');
await page.route(/viacep\.com\.br/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ logradouro: 'Rua de Teste', bairro: 'Centro', localidade: 'Goiânia', uf: 'GO' }) }));
await page.fill('#nfc_pcep', '74000000'); await page.waitForTimeout(900);
check(await page.inputValue('#nfc_pcep') === '74000-000' && await page.inputValue('#nfp_log') === 'Rua de Teste' && await page.inputValue('#nfp_bai') === 'Centro' && await page.inputValue('#nfp_cid') === 'Goiânia', 'Notas: digitar o CEP do prestador preenche rua, bairro e cidade sozinho (e põe o hífen)');
await page.fill('#nfc_pcep', '75650000'); await page.fill('#nfp_cid', 'Morrinhos');
await page.fill('#nfc_pn', 'Advogado de Teste'); await page.fill('#nfc_pc', '11222333000181'); await page.fill('#nfc_desde', mes0 + '-01');
check(!(await vis('#nfc_rbt')) && await vis('#nfc_pam') && !(await vis('#nfc_pal')) && /Vai na nota/i.test(await tx('#nfWrap')) && /17\.14\.01/.test(await tx('#nfWrap')) && /1\.1301\.20\.00/.test(await page.inputValue('#nfc_nbs')), 'Notas (Fase 6): Dados mostra a alíquota calculada pelo Horus, o código 17.14.01 e o NBS; o campo manual fica escondido');
await page.check('#nfc_pam'); await page.waitForTimeout(150);
check(await vis('#nfc_pal'), 'Notas (Fase 6): ligar "Ajustar à mão" mostra o campo da alíquota');
await page.uncheck('#nfc_pam'); await page.waitForTimeout(150);
check(!(await vis('#nfc_pal')), 'Notas (Fase 6): desligar esconde o campo de novo');
await page.fill('#nfc_mn', 'Escritório de Teste Ltda'); await page.fill('#nfc_mc', '11444777000161');
await page.click('#nfWrap [data-nfa="cfgsalvar"]'); await page.waitForTimeout(1200);
check(/Dados salvos/.test(await tx('#nfWrap')) && await semNota() >= 4, 'Notas: dados salvos e o controle começa a valer (' + await semNota() + ' sem nota)');
await page.click('#nfWrap [data-nfa="aba"][data-k="imp"]'); await page.waitForTimeout(400);
{ const t = await tx('#nfWrap');
  check(/Resumo do m[eê]s/i.test(t) && /Calculadora/i.test(t) && /notas? emitidas?/i.test(t) && /imposto · vence/i.test(t) && /Sua faixa no Simples/i.test(t) && await page.evaluate(() => [...document.querySelectorAll('#nfWrap .info-btn')].some((b) => /n[aã]o ret[eé]m/i.test(b.getAttribute('data-info-txt') || ''))), 'Notas (Fase 6): aba Impostos > Resumo do mês mostra o total das notas emitidas, a alíquota, o imposto, a faixa, e o aviso de que o ISS não é retido fica no "i" (sem legendas na tela)'); }
await fotoNf('impostos-resumo');
await page.click('#nfWrap [data-nfa="impsub"][data-k="calc"]'); await page.waitForTimeout(300);
check(/Quanto vou pagar/i.test(await tx('#nfWrap')) && /Quanto cobrar/i.test(await tx('#nfWrap')) && /Tabela do Anexo IV/i.test(await tx('#nfWrap')), 'Notas (Fase 6): Calculadora livre com "Quanto vou pagar" e "Quanto cobrar"');
await page.fill('#nfcal_rbt', '262.400,00'); await page.dispatchEvent('#nfcal_rbt', 'input'); await page.fill('#nfcal_valor', '10.000,00'); await page.dispatchEvent('#nfcal_valor', 'input'); await page.waitForTimeout(300);
{ const t = await tx('#nfCalRes');
  check(/5,91%/.test(t) && /591,31/.test(t) && /9\.408,69/.test(t) && /236,52/.test(t) && /354,79/.test(t), 'Notas (Fase 6): R$ 10.000 com receita de 12 meses de R$ 262.400 dá alíquota 5,91%, imposto R$ 591,31 e sobra R$ 9.408,69'); }
await page.fill('#nfcal_ja', '18.000,00'); await page.dispatchEvent('#nfcal_ja', 'input'); await page.waitForTimeout(250);
check(/1\.064,36/.test(await tx('#nfCalRes')) && /1\.655,67/.test(await tx('#nfCalRes')), 'Notas (Fase 6): o efeito no boleto do mês usa o que já entrou (R$ 1.064,36 → R$ 1.655,67)');
await fotoNf('impostos-calculadora');
await page.click('#nfWrap [data-nfa="calmodo"][data-k="cobrar"]'); await page.waitForTimeout(250);
await page.fill('#nfcal_valor', '8.000,00'); await page.dispatchEvent('#nfcal_valor', 'input'); await page.waitForTimeout(250);
check(/8\.502,78/.test(await tx('#nfCalRes')), 'Notas (Fase 6): "Quanto cobrar" para sobrar R$ 8.000 resulta em R$ 8.502,78');
await page.fill('#nfcal_rbt', '4.900.000'); await page.dispatchEvent('#nfcal_rbt', 'input'); await page.waitForTimeout(200);
check(/fora do Simples/i.test(await tx('#nfCalRes')), 'Notas (Fase 6): acima de R$ 4,8 milhões a calculadora avisa que sai do Simples');
await page.click('#nfWrap [data-nfa="calvolta"]'); await page.waitForTimeout(250);
check(!/fora do Simples/i.test(await tx('#nfCalRes')), 'Notas (Fase 6): "Voltar ao do Horus" refaz a conta com a receita do Horus');
await page.click('#nfWrap [data-nfa="aba"][data-k="cfg"]'); await page.waitForTimeout(300);
check(/Faltam recebimentos de/i.test(await tx('#nfWrap')) && await vis('#nfc_rbtv'), 'Notas (Fase 6): Dados avisa que faltam meses de antes do Horus e pede a receita deles');
await page.click('#nfWrap [data-nfa="rbtmeses"]'); await page.waitForTimeout(250);
check(await page.evaluate(() => document.querySelectorAll('#nfWrap .nf-mes-l').length === 12), 'Notas (Fase 6): "Ver mês a mês" lista os 12 meses da janela');
await page.click('#nfWrap [data-nfa="rbtmeses"]'); await page.waitForTimeout(250);
await page.fill('#nfc_rbtv', '118.000,00'); await page.click('#nfWrap [data-nfa="rbtusar"]'); await page.waitForTimeout(1200);
{ const t = await tx('#nfWrap'); check(!/Faltam recebimentos de/i.test(t) && /completa/i.test(t), 'Notas (Fase 6): "Usar este valor" reparte a receita pelos meses sem dados e a janela fica completa'); }
await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(300);
const antes = await semNota();
await fecha(); await page.reload(); await page.waitForTimeout(3800);
const chip = await tx('#atencaoLista .nf-central');
check(/recebimentos sem nota fiscal/.test(chip) && chip.includes(String(antes)), 'Notas: depois de reabrir o Horus, a Central avisa "' + antes + ' recebimentos sem nota fiscal"');
check(await page.locator('#atencaoLista .nf-central .pa-soneca').count() === 1, 'Notas: o aviso "recebimentos sem nota fiscal" da Central tem o botão "Dispensar por 5 dias", como os outros alertas');
await page.click('#atencaoLista .nf-central'); await page.waitForTimeout(700);
check(await semNota() === antes && await vis('#nfWrap [data-nfa="abrir"]'), 'Notas: o aviso da Central abre a lista "Sem nota", um botão por recebimento');
check(!/Prepare a nota|Recebimentos desde/i.test(await tx('#nfWrap')) && !/Preparar nota/i.test(await tx('#nfWrap')) && /Emitir nota/i.test(await tx('#nfWrap [data-nfa="abrir"]')) && await vis('#nfWrap [data-nfa="disp"]'), 'Notas: "Sem nota" não tem legenda explicativa; o cartão tem só "Emitir nota" e "Dispensar"');
{ const al = await page.evaluate(() => { const cs = [...document.querySelectorAll('#nfWrap .nf-card')]; const bx = cs.map(c => { const a = c.querySelector('[data-nfa="abrir"]'); const r = a && a.getBoundingClientRect(), q = c.getBoundingClientRect(); return r ? { dir: Math.round(q.right - r.right), larg: Math.round(r.width) } : null; }).filter(Boolean); return bx; });
  check(al.length >= 2 && al.every(x => Math.abs(x.dir - al[0].dir) <= 1 && Math.abs(x.larg - al[0].larg) <= 1), 'Notas: os botões de todos os cartões ficam no mesmo alinhamento (' + JSON.stringify(al.slice(0, 3)) + ')'); }
await fotoNf('sem-nota');
await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(500);
const ficha = await tx('#nfWrap');
check(/conferir e emitir/i.test(ficha) && /171401|Advocacia/.test(ficha) && /Morrinhos/.test(ficha) && /Murilo|Advogado de Teste/.test(ficha) && /Emitir nota/i.test(ficha) && !/Copiar tudo/.test(ficha) && !/Preparar nota/i.test(ficha), 'Notas: a ficha já abre na conferência para emitir pelo Horus (serviço 171401, município, prestador), sem o caminho manual à vista');
check(/Al[ií]quota desta nota: \d+,\d\d%/i.test(ficha) && /Imposto estimado/i.test(ficha), 'Notas (Fase 6): a ficha de emissão mostra a alíquota desta nota, o imposto estimado e o que sobra');
check(await vis('#nfWrap [data-nfa="manual"]') && /Emissor Nacional/.test(ficha), 'Notas: o Emissor Nacional fica como opção secundária dentro da ficha');
await page.click('#nfWrap [data-nfa="manual"]'); await page.waitForTimeout(300);
check(/Copiar tudo/.test(await tx('#nfWrap')) && await vis('#nfWrap [data-nfa="regform"]') && await vis('#nfWrap [data-nfa="cancelar"]'), 'Notas: o caminho manual traz Copiar tudo, Abrir o Emissor Nacional e "Já emiti: registrar a nota"');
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
await page.click('#nfWrap [data-nfa="manual"]'); await page.waitForTimeout(300);
await page.click('#nfWrap [data-nfa="regform"]'); await page.waitForTimeout(300);
await page.fill('#nfr_n', '15'); await page.fill('#nfr_k', '12345678901234567890123456789012345678901234567890');
await page.click('#nfWrap [data-nfa="regsalvar"]'); await page.waitForTimeout(1500);
const emit = await tx('#nfWrap');
check(/Nota emitida/i.test(emit) && /1234 5678 9012/.test(emit), 'Notas: registrar a nota emitida (número e chave de 50 dígitos) muda o status');
check(await vis('#nfWrap [data-nfa="zap"]') && await vis('#nfWrap [data-nfa="mail"]'), 'Notas: nota emitida oferece enviar por WhatsApp e por e-mail');
await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(300);
check(await semNota() === antes - 2, 'Notas: a nota registrada também sai do alerta (' + await semNota() + ' sem nota)');
await arq('emit');
check(/Nota nº 15/.test(await tx('#nfWrap')), 'Notas: Arquivadas › Emitidas lista a nota nº 15');
await fotoNf('emitidas');
check(/\d+ notas? emitidas?/i.test(await tx('#nfWrap .nf-resumo')) && /R\$/.test(await tx('#nfWrap .nf-resumo')), 'Notas: Arquivadas › Emitidas traz o resumo do mês (quantas notas e quanto)');
{ const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('#nfWrap [data-nfa="csv"]')]);
  check(!!dl && /^notas-emitidas-\d{4}-\d{2}\.csv$/.test(dl.suggestedFilename()), 'Notas: "Relatório do mês para o contador" entrega o arquivo notas-emitidas-AAAA-MM.csv'); }
await page.click('#nfWrap [data-nfa="mes"][data-v="-1"]'); await page.waitForTimeout(300);
check(/Nenhuma nota emitida neste mês/i.test(await tx('#nfWrap')), 'Notas: o botão ‹ volta um mês (sem notas nesse mês)');
await page.click('#nfWrap [data-nfa="mes"][data-v="1"]'); await page.waitForTimeout(300);
check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Notas: a aba cabe em 390 px, sem barra de lado');
check(await page.evaluate(() => { const b = document.querySelector('#nfWrap .md-abas'); return !!b && b.getAttribute('role') === 'tablist' && b.querySelectorAll('button[role="tab"]').length === 4 && !b.querySelector('[data-k="emit"]'); }), 'Notas: sub-abas no mesmo desenho das outras abas (Emissão, Arquivadas, Impostos, Dados; as Emitidas moraram em Arquivadas)');

// 7) Notas fiscais (fase 3): emitir pelo Horus (governo de mentira), certificado no cofre, nota avulsa, teste × produção
{
  const { default: forge } = await import('node-forge'); const { createServer } = await import('node:http'); const zlib = await import('node:zlib');
  let conta = 0; const gov = createServer((rq, rs) => { let t = ''; rq.on('data', c => t += c); rq.on('end', () => { if (/pedidoRegistroEventoXmlGZipB64/.test(t)) { rs.setHeader('content-type', 'application/json'); rs.statusCode = 200; rs.end(JSON.stringify({ tipoAmbiente: 1 })); return; } if (rq.method === 'GET') { rs.statusCode = 404; rs.end('{}'); return; } conta++; const nfse = '<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe><nNFSe>' + conta + '</nNFSe></infNFSe></NFSe>';
    rs.setHeader('content-type', 'application/json'); rs.statusCode = 201; rs.end(JSON.stringify({ chaveAcesso: 'NFS' + String(conta).padStart(50, '5'), nfseXmlGZipB64: zlib.gzipSync(Buffer.from(nfse)).toString('base64') })); }); });
  await new Promise(ok => gov.listen(18818, '127.0.0.1', ok));
  const kp = forge.pki.rsa.generateKeyPair(2048), ct = forge.pki.createCertificate(); ct.publicKey = kp.publicKey; ct.serialNumber = '01'; ct.validity.notBefore = new Date('2026-01-10T00:00:00Z'); ct.validity.notAfter = new Date('2027-12-10T00:00:00Z');
  const at = [{ name: 'commonName', value: 'ADVOGADO DE TESTE ME:11222333000181' }]; ct.setSubject(at); ct.setIssuer(at); ct.sign(kp.privateKey, forge.md.sha256.create());
  const pfx = Buffer.from(forge.asn1.toDer(forge.pkcs12.toPkcs12Asn1(kp.privateKey, [ct], 'senha-falsa', { algorithm: '3des' })).getBytes(), 'binary');
  await page.route(/viacep\.com\.br/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ logradouro: 'Rua de Teste', bairro: 'Centro', localidade: 'Morrinhos', uf: 'GO', ibge: '5213806' }) }));
  await page.click('#nfWrap [data-nfa="voltar"]').catch(() => {}); await page.waitForTimeout(200);
  await page.click('#nfWrap [data-nfa="aba"][data-k="cfg"]'); await page.waitForTimeout(900);
  let d7 = await tx('#nfWrap');
  check(/Emissão de notas/i.test(d7) && /✗ Certificado A1/.test(d7) && !/segredo|cofre da cloudflare/i.test(d7), 'Emissão: aba Dados mostra o que falta (só o certificado), sem pedir segredo nem cofre da Cloudflare');
  check(!/Testes \(a nota|Valendo de verdade|PRODUCAO|Ambiente/.test(d7) && !(await vis('#nfWrap [data-nfa="amb1"]')) && !(await vis('#nfWrap [data-nfa="amb2"]')) && await vis('#nfWrap [data-nfa="verificar"]'), 'Emissão: não há escolha de ambiente (nada de testes/valendo); existe o botão Verificar');
  await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(300);
  await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(500);
  check(/falta enviar o certificado A1/.test(await tx('#nfWrap')) && await page.evaluate(() => document.querySelector('#nfWrap [data-nfa="emitirok"]').disabled), 'Emissão: sem certificado a ficha trava o botão de emitir e explica o que falta');
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.click('#nfWrap [data-nfa="aba"][data-k="cfg"]'); await page.waitForTimeout(400);
  await page.setInputFiles('#nfx_pfx', { name: 'certificado.pfx', mimeType: 'application/x-pkcs12', buffer: pfx }); await page.fill('#nfx_senha', 'errada');
  await page.click('#nfWrap [data-nfa="certenviar"]'); await page.waitForTimeout(1500);
  check(/Senha do certificado errada/.test(await tx('#nfWrap')), 'Emissão: senha errada é recusada com texto simples');
  await page.setInputFiles('#nfx_pfx', { name: 'certificado.pfx', mimeType: 'application/x-pkcs12', buffer: pfx }); await page.fill('#nfx_senha', 'senha-falsa');
  await page.click('#nfWrap [data-nfa="certenviar"]'); await page.waitForTimeout(1800);
  d7 = await tx('#nfWrap');
  check(/✓ Certificado A1/.test(d7) && /ADVOGADO DE TESTE ME/.test(d7) && /11222333000181/.test(d7) && !(await vis('#nfx_senha')), 'Emissão: certificado guardado; mostra titular e CNPJ e some o campo da senha');
  check(!d7.includes('senha-falsa') && !(await page.evaluate(() => document.documentElement.innerHTML.includes('senha-falsa'))), 'Emissão: a senha não fica na página');
  // botão Verificar: confere certificado, CNPJ e a conversa com o governo, sem emitir nada
  await page.click('#nfWrap [data-nfa="verificar"]'); await page.waitForTimeout(400);
  check(/Digite a senha do certificado/.test(await tx('#nfWrap')), 'Verificar: sem senha, avisa');
  await page.fill('#nfx_vsen', 'senha-errada'); await page.click('#nfWrap [data-nfa="verificar"]'); await page.waitForTimeout(1500);
  check(/Senha do certificado errada/i.test(await tx('#nfWrap')) && !/Tudo certo/.test(await tx('#nfWrap')) && await page.inputValue('#nfx_vsen') === '', 'Verificar: senha errada é recusada e o campo fica limpo');
  await page.fill('#nfx_vsen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="verificar"]'); await page.waitForTimeout(2500);
  const vv = await tx('#nfWrap');
  check(/Tudo certo/i.test(vv) && /Senha correta/.test(vv) && /Certificado vale até/.test(vv) && /CNPJ cadastrado em Dados é o do certificado/.test(vv) && /falou com o governo/.test(vv), 'Verificar: com a senha certa mostra os itens conferidos e a mensagem "Tudo certo"');
  check(!(await page.evaluate(() => document.documentElement.innerHTML.includes('senha-falsa'))), 'Verificar: a senha não fica na página');
  // recebimento: emitir de teste
  await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(300);
  const pend0 = await semNota();
  await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(600);
  check(await vis('#nfWrap [data-nfa="emitirok"]') && /^Emitir nota$/i.test((await tx('#nfWrap [data-nfa="emitirok"]')).trim()) && !(await vis('#nfWrap [data-nfa="emitirconf"]')), 'Emissão: com tudo pronto a ficha mostra um só botão, "Emitir nota"');
  if (/Falta o CPF ou CNPJ do tomador/.test(await tx('#nfWrap'))) {   // o tomador deste recebimento não tem CPF no cadastro: o botão de emitir fica travado até editar
    check(await page.evaluate(() => document.querySelector('#nfWrap [data-nfa="emitirok"]').disabled), 'Emissão: sem CPF/CNPJ do tomador o botão de emitir fica travado');
    await page.click('#nfWrap [data-nfa="editar"]'); await page.waitForTimeout(300); await page.fill('#nfe_doc', '52998224725'); await page.click('#nfWrap [data-nfa="editsalvar"]'); await page.waitForTimeout(900);
  }
  const cf = await tx('#nfWrap');
  check(/conferir e emitir/i.test(cf) && !/TESTES|VALE DE VERDADE/.test(cf) && /Morrinhos/.test(cf) && await vis('#nfWrap [data-nfa="emitirok"]'), 'Emissão: tela de conferência mostra prestador, tomador, serviço e valor, sem aviso de ambiente');
  check(await vis('#nfx_sen'), 'Emissão: a conferência pede a senha do certificado');
  await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(500);
  check(/Digite a senha do certificado/.test(await tx('#nfWrap')), 'Emissão: sem senha, avisa e não emite');
  await page.fill('#nfx_sen', 'senha-errada'); await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(2000);
  check(/Senha do certificado errada/.test(await tx('#nfWrap')) && await page.inputValue('#nfx_sen') === '', 'Emissão: senha errada é recusada e o campo fica limpo');
  await page.fill('#nfx_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(2500);
  check(!(await page.evaluate(() => document.documentElement.innerHTML.includes('senha-falsa'))), 'Emissão: depois de emitir, a senha não fica na página');
  const aposT = await tx('#nfWrap');
  check(/nota de TESTE antiga \(nº 1, não vale\)/i.test(aposT) && /continua .sem nota./.test(aposT), 'Emissão: nota de teste nº 1 emitida e o recebimento continua "sem nota"');
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(400);
  check(await semNota() === pend0, 'Emissão: nota de teste não tira o recebimento do alerta (' + await semNota() + ' sem nota)');
  // avulsa
  await arq('av');
  check(/Nenhuma nota avulsa/.test(await tx('#nfWrap')) && await vis('#nfWrap [data-nfa="avnova"]'), 'Avulsa: Arquivadas › Avulsas começa vazia com o botão "Nova nota avulsa"');
  check(await page.locator('#nfWrap .segmented.nf-filtro').count() === 0 && await vis('#nfWrap .nf-topo [data-nfa="filtro"]') && !(await vis('#nfWrap .nf-filt-menu')), 'Filtro: os botões soltos saíram; só o funil aparece ao lado de "Nova nota avulsa", com o menu fechado');
  const fx = await page.evaluate(() => { const a = document.querySelector('#nfWrap [data-nfa="avnova"]').getBoundingClientRect(), f = document.querySelector('#nfWrap [data-nfa="filtro"]').getBoundingClientRect(); return { mesmaLinha: Math.abs(a.top - f.top) < 12, largura: f.width, altura: f.height, dentro: f.right <= window.innerWidth }; });
  check(fx.mesmaLinha && fx.largura >= 38 && fx.altura >= 38 && fx.dentro, 'Filtro: o funil fica na mesma linha do botão, tocável e dentro da tela (' + Math.round(fx.largura) + '×' + Math.round(fx.altura) + ')');
  await page.click('#nfWrap [data-nfa="filtro"]'); await page.waitForTimeout(200);
  check(/Emitidas \(\d+\)/.test(await tx('#nfWrap .nf-filt-menu')) && /Avulsas \(0\)/.test(await tx('#nfWrap .nf-filt-menu')) && /Dispensadas \(\d+\)/.test(await tx('#nfWrap .nf-filt-menu')) && /Canceladas \(0\)/.test(await tx('#nfWrap .nf-filt-menu')), 'Filtro: o menu do funil tem Emitidas, Avulsas, Dispensadas e Canceladas com as contagens');
  await page.click('#nfWrap [data-nfa="sub"][data-k="av"]'); await page.waitForTimeout(200);
  check(!(await vis('#nfWrap .nf-filt-menu')) && /Mostrando: Avulsas/.test(await tx('#nfWrap')), 'Filtro: escolher uma opção fecha o menu e mostra qual filtro está valendo');
  await page.click('#nfWrap [data-nfa="avnova"]'); await page.waitForTimeout(400);
  await page.selectOption('#nfv_cli', 'murilo'); await page.waitForTimeout(300);
  check(await page.inputValue('#nfv_nome') === 'Escritório de Teste Ltda' && await page.inputValue('#nfv_doc') !== '', 'Avulsa: escolher "Murilo" preenche o tomador com o cadastro das notas');
  await page.fill('#nfv_doc', '123'); await page.fill('#nfv_val', '350,00'); await page.fill('#nfv_desc', 'Consulta jurídica');
  await page.click('#nfWrap [data-nfa="avconf"]'); await page.waitForTimeout(300);
  check(/CPF tem 11 números|CNPJ, 14/.test(await tx('#nfv_msg')), 'Avulsa: documento incompleto é recusado antes de emitir');
  await page.fill('#nfv_doc', '11444777000161'); await page.dispatchEvent('#nfv_doc', 'input');
  // rascunho: guardar a nota avulsa preenchida sem emitir, sair, voltar e continuar de onde parou
  await page.click('#nfWrap [data-nfa="avrasc"]'); await page.waitForTimeout(500);
  check(await vis('#nfWrap [data-nfa="avrasc"]') && await page.inputValue('#nfv_val') === '350,00', 'Rascunho: "Salvar rascunho" guarda e a ficha continua preenchida');
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(400);
  { const t0 = await tx('#nfWrap'); check(/Rascunho/.test(t0) && /350,00/.test(t0) && /Escritório de Teste Ltda/.test(t0) && await vis('#nfWrap [data-nfa="abrir"]') && await vis('#nfWrap [data-nfa="avrascapagar"]'), 'Rascunho: aparece em Arquivadas › Avulsas com o tomador, o valor, "Rascunho", Continuar e Apagar'); }
  await page.click('#nfWrap [data-nfa="filtro"]'); await page.waitForTimeout(200);
  { const m1 = await tx('#nfWrap'); check(/Avulsas \(1\)/.test(m1), 'Rascunho: entra em Avulsas (1)'); }
  await page.click('#nfWrap [data-nfa="filtro"]'); await page.waitForTimeout(200);
  await fecha(); await page.reload(); await page.waitForTimeout(3800); await abreNotas(); await arq('av');
  await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(500);
  check(await page.inputValue('#nfv_nome') === 'Escritório de Teste Ltda' && await page.inputValue('#nfv_doc') === '11.444.777/0001-61' && /^350(,00)?$/.test(await page.inputValue('#nfv_val')) && await page.inputValue('#nfv_desc') === 'Consulta jurídica', 'Rascunho: depois de recarregar a página, Continuar traz tudo de volta (tomador, CNPJ, valor e descrição)');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Rascunho: a ficha cabe em 390 px');
  await page.click('#nfWrap [data-nfa="avconf"]'); await page.waitForTimeout(500);
  check(/conferir e emitir/i.test(await tx('#nfWrap')) && /Consulta jurídica/.test(await tx('#nfWrap')) && /350,00/.test(await tx('#nfWrap')), 'Avulsa: conferência mostra serviço e valor');
  await page.fill('#nfx_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(2500);
  check(/nota de teste emitida/i.test(await tx('#nfWrap')), 'Avulsa: nota de teste emitida');
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(400);
  check(/TESTE nº 2/.test(await tx('#nfWrap')), 'Avulsa: aparece na lista de Avulsas como TESTE nº 2');
  // Fase 5: cancelar o teste e apagar (a senha do certificado é a confirmação; nada de digitar a palavra CANCELAR)
  await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(400);
  check(await vis('#nfWrap [data-nfa="canc"]') && await vis('#nfWrap [data-nfa="subst"]') && await vis('#nfWrap [data-nfa="apagarteste"]') && /Cancelar o teste/.test(await tx('#nfWrap')), 'Cancelar: a nota de teste oferece Cancelar o teste, Substituir nota e Apagar teste');
  await page.click('#nfWrap [data-nfa="canc"]'); await page.waitForTimeout(400);
  const c0 = await tx('#nfWrap');
  check(/Tem certeza que quer cancelar esta nota\?/i.test(c0) && await vis('#nfc_sen') && !/digite\s+CANCELAR/i.test(c0) && await page.evaluate(() => !document.querySelector('#nfWrap input[type="text"]')), 'Cancelar: só pergunta "tem certeza?" e pede a senha do certificado (sem palavra de confirmação)');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Cancelar: a tela cabe em 390 px');
  await fotoNf('cancelar');
  await page.click('#nfWrap [data-nfa="cancok"]'); await page.waitForTimeout(300);
  check(/Escolha o motivo do cancelamento/.test(await tx('#nfWrap')), 'Cancelar: sem motivo, avisa e não envia');
  await page.selectOption('#nfc_mot', '2'); await page.fill('#nfc_txt', 'curto'); await page.fill('#nfc_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="cancok"]'); await page.waitForTimeout(300);
  check(/pelo menos 15 letras/.test(await tx('#nfWrap')) && await page.inputValue('#nfc_mot') === '2' && await page.inputValue('#nfc_txt') === 'curto', 'Cancelar: explicação curta é recusada e o que foi digitado não se perde');
  await page.fill('#nfc_txt', 'O serviço combinado não foi prestado.'); await page.click('#nfWrap [data-nfa="cancok"]'); await page.waitForTimeout(300);
  check(/Digite a senha do certificado/.test(await tx('#nfWrap')), 'Cancelar: sem senha, avisa e não envia');
  await page.fill('#nfc_sen', 'senha-errada'); await page.click('#nfWrap [data-nfa="cancok"]'); await page.waitForTimeout(2000);
  check(/Senha do certificado errada/.test(await tx('#nfWrap')) && await page.inputValue('#nfc_sen') === '' && await page.inputValue('#nfc_txt') === 'O serviço combinado não foi prestado.', 'Cancelar: senha errada é recusada, o campo da senha fica limpo e a explicação continua');
  await page.fill('#nfc_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="cancok"]'); await page.waitForTimeout(2800);
  const c1 = await tx('#nfWrap');
  check(/Canceladas \(1\)/.test(c1) && /Nota nº 2/.test(c1) && /TESTE/.test(c1) && /Serviço não prestado/.test(c1) && !(await page.evaluate(() => document.documentElement.innerHTML.includes('senha-falsa'))), 'Cancelar: nota cancelada vai para Arquivadas › Canceladas (com o motivo e a marca de TESTE) e a senha não fica na página');
  await page.click('#nfWrap [data-nfa="filtro"]'); await page.waitForTimeout(200);
  check(/Avulsas \(0\)/.test(await tx('#nfWrap')), 'Cancelar: a avulsa cancelada sai da lista de Avulsas');
  await page.click('#nfWrap [data-nfa="filtro"]'); await page.waitForTimeout(200);
  await fotoNf('canceladas');
  await page.click('#nfWrap [data-nfa="abrirc"]'); await page.waitForTimeout(400);
  const c2 = await tx('#nfWrap');
  check(/Cancelada em/.test(c2) && /Serviço não prestado — O serviço combinado/.test(c2) && /Chave de acesso/.test(c2) && await vis('#nfWrap [data-nfa="apagarteste"]'), 'Cancelar: a ficha da nota cancelada mostra data, motivo, explicação e chave');
  page.once('dialog', dlg => dlg.accept()); await page.click('#nfWrap [data-nfa="apagarteste"]'); await page.waitForTimeout(1200);
  await arq('canc');
  check(/Canceladas \(0\)/.test(await tx('#nfWrap')) && /Nenhuma nota cancelada/.test(await tx('#nfWrap')), 'Apagar teste: a nota de teste cancelada some do Horus depois da confirmação');
  // produção
  // (no app de verdade o ambiente é sempre produção: aqui o servidor de testes é virado para produção por API, sem tela e sem palavra de confirmação)
  { const rr = await page.evaluate(() => fetch('/api/nfse/ambiente', { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ambiente: 1, confirmar: 'PRODUCAO' }) }).then(r => r.ok ? 'ok' : 'erro ' + r.status)); check(rr === 'ok', 'Produção: o servidor de testes passa para produção pela API (' + rr + ')'); }
  await fecha(); await page.reload(); await page.waitForTimeout(3800); await abreNotas();
  await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(300);
  await page.click('#nfWrap [data-nfa="abrir"]'); await page.waitForTimeout(500);
  check(!/VALE DE VERDADE|TESTES|PRODUCAO/.test(await tx('#nfWrap')) && /^Emitir nota$/i.test((await tx('#nfWrap [data-nfa="emitirok"]')).trim()) && !(await vis('#nfx_conf')), 'Produção: a conferência é a mesma (um só botão "Emitir nota"), sem palavra de confirmação; a senha confirma');
  await page.fill('#nfx_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="emitirok"]'); await page.waitForTimeout(2500);
  const aposP = await tx('#nfWrap');
  check(/nota emitida/i.test(aposP) && /Número da NFS-e\s*3/.test(aposP) && await vis('#nfWrap [data-nfa="zap"]') && await vis('#nfWrap [data-nfa="xml"]') && !(await vis('#nfWrap [data-nfa="desfazer"]')), 'Produção: nota nº 3 emitida; oferece WhatsApp, e-mail e XML; sem "Desfazer"');
  { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('#nfWrap [data-nfa="xml"]')]);
    check(!!dl && /^nfse-3\.xml$/.test(dl.suggestedFilename()), 'XML: o botão entrega o arquivo nfse-3.xml (sem abrir página em branco no celular)'); }
  /* Windows/Mac: o Chrome oferece navigator.share com arquivos; no computador o "Baixar" tem de baixar, sem abrir a folha de compartilhar (18/12) */
  await page.evaluate(() => { window.__comp = 0; navigator.canShare = () => true; navigator.share = () => { window.__comp++; return Promise.resolve(); }; });
  { const [dp] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('#nfWrap [data-nfa="pdf"]')]);
    check(!!dp && /^nfse-3\.pdf$/.test(dp.suggestedFilename()), 'PDF da nota: o botão entrega o arquivo nfse-3.pdf'); }
  check((await page.evaluate(() => window.__comp)) === 0, 'PDF no computador: baixa direto e NÃO abre a folha de compartilhar do Windows');
  { await page.route('**/api/nfse/danfse/*', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
    await page.click('#nfWrap [data-nfa="pdf"]'); await page.waitForTimeout(600);
    const temBtn = await vis('#nfWrap [data-nfa="recx"]'); await page.unroute('**/api/nfse/danfse/*');
    check(temBtn, 'nota sem XML guardado (404): aparece "Buscar o XML no governo"');
    if (temBtn) { await page.click('#nfWrap [data-nfa="recx"]'); await page.waitForTimeout(300);
      check(await vis('#nfx_rs') && await vis('#nfWrap [data-nfa="recxok"]'), 'Buscar o XML: pede a senha do certificado e tem o botão de buscar');
      await page.click('#nfWrap [data-nfa="cancelar"]'); await page.waitForTimeout(300); } }
  await page.click('#nfWrap [data-nfa="voltar"]'); await page.waitForTimeout(400);
  check(await semNota() === pend0 - 1, 'Produção: a nota que vale tira o recebimento do alerta (' + await semNota() + ' sem nota)');
  /* resumo do mês pelas NOTAS EMITIDAS (18/12): total, lista das notas do mês e o que ficou fora */
  await page.click('#nfWrap [data-nfa="aba"][data-k="imp"]'); await page.waitForTimeout(400);
  { const esp = await page.evaluate(() => { const num = (x) => Number(String(x).replace(/[^\d,]/g, '').replace(',', '.')) || 0, l = [...document.querySelectorAll('#nfWrap .nf-nlin .nf-v')];
      return { n: l.length, soma: Math.round(l.reduce((a, e) => a + num(e.textContent), 0) * 100) / 100, tot: num((document.querySelector('#nfWrap .nf-kv b') || {}).textContent) }; });
    const t = await tx('#nfWrap');
    check(esp.n >= 1 && esp.soma === esp.tot && /Notas do m[eê]s/i.test(t) && /Nota nº 3/.test(t) && new RegExp(esp.n + ' notas? emitidas?').test(t), 'Resumo do mês: o total (' + esp.tot + ') é a soma das notas listadas (' + esp.soma + ') e a lista traz a nota nº 3 (' + esp.n + ' nota(s))');
    check(await page.evaluate(() => !!document.querySelector('#nfWrap .nf-nlin[data-nfa="abrir"]')), 'Resumo do mês: cada nota da lista abre a ficha');
    check(/Calculada pelos recebimentos da PJ e pelas notas avulsas|Faltam/.test(t) || /Sua faixa no Simples/.test(t), 'Resumo do mês: a faixa do Simples continua à vista'); }
  // Fase 5: nota que vale — substituir (a antiga vira "substituída") e cancelar (o recebimento volta para "sem nota")
  const abreNota = async (n) => { await arq('emit'); await page.locator('#nfWrap .nf-card', { hasText: new RegExp('Nota nº ' + n + '(?!\\d)', 'i') }).first().locator('[data-nfa="abrir"]').click(); await page.waitForTimeout(500); };
  await abreNota(3);
  check(await vis('#nfWrap [data-nfa="canc"]') && await vis('#nfWrap [data-nfa="subst"]') && /Cancelar nota/.test(await tx('#nfWrap')) && !(await vis('#nfWrap [data-nfa="apagarteste"]')), 'Substituir: a nota que vale oferece Cancelar nota e Substituir nota (sem Apagar teste)');
  await page.click('#nfWrap [data-nfa="subst"]'); await page.waitForTimeout(400);
  const s0 = await tx('#nfWrap');
  check(/Tem certeza que quer substituir esta nota\?/i.test(s0) && /Nota atual/i.test(s0) && /Nota nova/i.test(s0) && await vis('#nfs_val') && await vis('#nfs_mot') && await vis('#nfs_sen'), 'Substituir: mostra a nota atual e a nova, o motivo, a pergunta "tem certeza?" e a senha');
  await fotoNf('substituir');
  await page.fill('#nfs_val', '0'); await page.fill('#nfs_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="substok"]'); await page.waitForTimeout(300);
  check(/Informe o valor da nota/.test(await tx('#nfWrap')), 'Substituir: valor zerado é recusado antes de ir ao governo');
  await page.fill('#nfs_val', '777,00'); await page.fill('#nfs_txt', 'curta'); await page.fill('#nfs_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="substok"]'); await page.waitForTimeout(300);
  check(/pelo menos 15 letras/.test(await tx('#nfWrap')), 'Substituir: explicação curta (quando escrita) é recusada');
  await page.fill('#nfs_txt', 'Valor corrigido a pedido do cliente.'); await page.fill('#nfs_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="substok"]'); await page.waitForTimeout(2800);
  const s1 = await tx('#nfWrap');
  check(/Nota emitida/i.test(s1) && /Número da NFS-e\s*4/.test(s1) && await vis('#nfWrap [data-nfa="canc"]'), 'Substituir: a nota nova (nº 4) fica no lugar da antiga');
  await page.click('#nfWrap [data-nfa="voltar"]'); await arq('canc');
  const s2 = await tx('#nfWrap');
  check(/Canceladas \(1\)/.test(s2) && /Nota nº 3/.test(s2) && /Substituída pela nota nº 4/.test(s2), 'Substituir: a nota nº 3 foi para Arquivadas › Canceladas como "substituída pela nota nº 4"');
  check(await semNota() === pend0 - 1, 'Substituir: o recebimento continua com nota (a nova) (' + await semNota() + ' sem nota)');
  await abreNota(4);
  await page.click('#nfWrap [data-nfa="canc"]'); await page.waitForTimeout(400);
  check(/O cancelamento vai para a Receita e não tem volta/i.test(await tx('#nfWrap')) && /volta para .sem nota./i.test(await tx('#nfWrap')), 'Cancelar: a nota que vale avisa que não tem volta e que o recebimento volta para "sem nota"');
  await page.selectOption('#nfc_mot', '1'); await page.fill('#nfc_txt', 'Valor digitado errado na emissão.'); await page.fill('#nfc_sen', 'senha-falsa'); await page.click('#nfWrap [data-nfa="cancok"]'); await page.waitForTimeout(2800);
  const s3 = await tx('#nfWrap');
  check(/Canceladas \(2\)/.test(s3) && /Nota nº 4/.test(s3) && /Erro na emissão/.test(s3), 'Cancelar: a nota nº 4 também vai para as Canceladas, com o motivo');
  check(await semNota() === pend0, 'Cancelar: o recebimento voltou para "sem nota" (' + await semNota() + ' sem nota)');
  await page.click('#nfWrap [data-nfa="aba"][data-k="pend"]'); await page.waitForTimeout(400);
  check(await vis('#nfWrap [data-nfa="abrir"]') && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Cancelar: o recebimento aparece de novo em "Sem nota" e a tela cabe em 390 px');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Emissão: a aba continua cabendo em 390 px');
  await new Promise(ok => gov.close(ok));
}
await fecha();
check(erros.length === 0, 'sem erros de script' + (erros.length ? ': ' + erros.join(' | ') : ''));
await br.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
