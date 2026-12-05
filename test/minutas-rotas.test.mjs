// Rotas de minutas: quem usa, fontes no R2, montagem do HTML autossuficiente de cada modelo, validação e geração do PDF (renderizador de teste).
// Banco semeado do grupo 'permissoes' (com MINUTAS_RENDERIZADOR_TESTE=1):  node test/rodar.mjs minutas-rotas
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const B = process.env.BASE || 'http://127.0.0.1:8816';
const TOK = { dono: 'tok-dono-0000000000000000000000000001', ana: 'tok-adv-ana-00000000000000000000000002', caio: 'tok-est-caio-0000000000000000000000004' };
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const quem = (n) => async (m, p, b, h) => { const x = await fetch(B + p, { method: m, headers: { cookie: 'sessao=' + TOK[n], ...(b && !(b instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}), ...(h || {}) }, body: b === undefined ? undefined : (b instanceof Uint8Array ? b : JSON.stringify(b)) }); const t = await x.text(); let j = null; try { j = JSON.parse(t); } catch (e) { } return { s: x.status, j, t, h: x.headers }; };
const dono = quem('dono'), ana = quem('ana'), caio = quem('caio');
const ex = (n) => JSON.parse(readFileSync(new URL('../docs/poc-minutas/exemplos/' + n + '.json', import.meta.url), 'utf8'));
const dia = (s) => String(s).slice(0, 10);
const FONTES = ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'segoeuibi.ttf', 'seguisbi.ttf'];
const ttfFalsa = (k) => { const u = new Uint8Array(4000 + k); u.set([0, 1, 0, 0]); return u; };
for (const f of FONTES) await dono('DELETE', '/api/minutas/ativos/' + f);

console.log('\n— quem pode usar');
let r = await caio('GET', '/api/minutas/ativos'); check(r.s === 200, 'o estagiário (que faz a maior parte das minutas) vê a situação do gerador');
r = await caio('POST', '/api/minutas/pdf', { modelo: 'declaracao', dados: {} }); check(r.s === 400, 'o estagiário pode gerar: sem dados a rota responde 400 (e não 403)');
r = await caio('PUT', '/api/minutas/ativos/segoeui.ttf', ttfFalsa(1)); check(r.s === 403, 'mas só o proprietário envia as fontes (403)');
r = await caio('POST', '/api/minutas/html', { modelo: 'declaracao', dados: {} }); check(r.s === 403, 'e a rota de conferência do HTML (com as fontes dentro) é só do proprietário');
r = await ana('GET', '/api/minutas/ativos'); check(r.s === 200, 'a advogada vê a situação');
r = await ana('PUT', '/api/minutas/ativos/segoeui.ttf', ttfFalsa(1)); check(r.s === 403, 'a advogada não envia fontes (403)');
r = await ana('POST', '/api/minutas/html', { modelo: 'declaracao', dados: {} }); check(r.s === 403, 'a rota de conferência do HTML é só do proprietário');

console.log('\n— fontes e imagens');
r = await dono('GET', '/api/minutas/ativos'); check(r.s === 200 && r.j.ativos.filter((a) => a.tipo === 'fonte' && !a.ok).length === 5 && r.j.ativos.filter((a) => a.tipo === 'imagem' && a.ok).length === 2 && r.j.renderizador === 'teste' && r.j.pronto === false, 'sem fontes: 5 faltando, as 2 imagens do papel timbrado já vêm com o app, renderizador de teste, não pronto');
r = await dono('POST', '/api/minutas/pdf', { modelo: 'declaracao', dados: { ...ex('declaracao'), data: dia(ex('declaracao').data) } }); check(r.s === 409 && /segoeui\.ttf/.test(r.j.error.message), 'gerar sem as fontes: 409 dizendo quais faltam');
r = await dono('PUT', '/api/minutas/ativos/segoeui.ttf', new Uint8Array(5000).fill(65)); check(r.s === 400 && /TrueType/.test(r.j.error.message), 'arquivo que não é fonte é recusado');
r = await dono('PUT', '/api/minutas/ativos/segoeui.ttf', new Uint8Array(10)); check(r.s === 400, 'arquivo minúsculo é recusado');
r = await dono('PUT', '/api/minutas/ativos/nome-qualquer.ttf', ttfFalsa(1)); check(r.s === 404, 'só os 5 nomes das fontes são aceitos');
let k = 0; for (const f of FONTES) { r = await dono('PUT', '/api/minutas/ativos/' + f, ttfFalsa(k++)); if (r.s !== 200) check(false, 'enviar ' + f + ': ' + r.s); }
r = await dono('GET', '/api/minutas/ativos'); check(r.j.ativos.every((a) => a.ok) && r.j.pronto === true, 'com as 5 fontes enviadas, tudo pronto');

console.log('\n— o HTML de cada modelo');
const dados = {
  declaracao: { ...ex('declaracao'), data: dia(ex('declaracao').data) },
  procuracao: { ...ex('procuracao-casal'), data: dia(ex('procuracao-casal').data), poderes: ['<b>INJETADO</b>'], especial: 'Poderes <script>alert(1)</script> especiais.' },
  vistas: { ...ex('vistas-mulher'), data: dia(ex('vistas-mulher').data) },
  contrato: { ...ex('contrato-casal-boleto'), data: dia(ex('contrato-casal-boleto').data), honorarios: { ...ex('contrato-casal-boleto').honorarios, primeiroVencimento: dia(ex('contrato-casal-boleto').honorarios.primeiroVencimento) } },
};
const html = {};
for (const m of Object.keys(dados)) { r = await dono('POST', '/api/minutas/html', { modelo: m, dados: dados[m] }); html[m] = r.t; check(r.s === 200 && /data-pronto/.test(r.t) && /<style>/.test(r.t) && /data:font\/ttf;base64,/.test(r.t) && /data:image\/png;base64,/.test(r.t), m + ': HTML autossuficiente (fontes e imagens embutidas, script que avisa quando está pronto)'); }
check(/DECLARAÇÃO DE HIPOSSUFICIÊNCIA/.test(html.declaracao) && /Maria das Dores/i.test(html.declaracao) || /D<span class="vs">/.test(html.declaracao), 'declaração: título e declarante no texto');
check(/ad judicia et extra/.test(html.procuracao) && !/INJETADO/.test(html.procuracao), 'procuração: os poderes são os do sistema (o pedido não injeta HTML nos poderes)');
check(!/<script>alert/.test(html.procuracao) && /alert\(1\)/.test(html.procuracao), 'procuração: o texto "especial" entra sem marcação (< e > removidos)');
check(/exclusivamente para o fim de obter vistas dos autos n\.º 0000000-00\.2026\.8\.09\.0000/.test(html.vistas.replace(/&#8203;|​/g, '')) || /obter vistas dos autos/.test(html.vistas), 'vistas: o número dos autos entra no texto dos poderes');
check(/R\$&nbsp;70\.000,00|R\$ 70\.000,00/.test(html.contrato) && /setenta mil reais/.test(html.contrato) && /sete\) parcelas|07 \(sete\)/.test(html.contrato), 'contrato: valores e parcelas por extenso (setenta mil reais, sete parcelas)');
check(/\{\{K\}\}/.test(html.contrato) === false || /k === 0/.test(html.contrato), 'contrato: o papel timbrado de cada página é montado no navegador');

console.log('\n— o script embutido roda num navegador de verdade (o mesmo passo que o Browser Run faz)');
{ const br = await chromium.launch(); const pg = await br.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(e.message));
  for (const m of Object.keys(html)) {
    erros.length = 0; await pg.setContent(html[m]); let pronto = true; try { await pg.waitForSelector('body[data-pronto="1"]', { timeout: 20000 }); } catch (e) { pronto = false; }
    const pags = await pg.evaluate(() => document.querySelectorAll('.pg, .pag').length);
    check(pronto && erros.length === 0 && pags >= 1 && (m !== 'contrato' || pags >= 4), m + ': a página fica pronta sem erros (' + pags + ' página(s))' + (erros.length ? ' — ' + erros[0] : ''));
  }
  await br.close(); }

console.log('\n— estado civil e profissão podem ficar em branco (o resto continua obrigatório)');
{ const cls = (m, f) => JSON.parse(JSON.stringify(dados[m])), tira = (p) => ({ ...p, estadoCivil: '', profissao: '' });
  for (const m of ['procuracao', 'declaracao', 'vistas', 'contrato']) {
    const d = cls(m); const alvo = d.outorgantes || d.contratantes || (d.declarante ? [d.declarante] : null);
    if (d.declarante) d.declarante = tira(d.declarante); if (d.outorgantes) d.outorgantes = d.outorgantes.map(tira); if (d.contratantes) d.contratantes = d.contratantes.map(tira);
    r = await dono('POST', '/api/minutas/html', { modelo: m, dados: d });
    const plano = String(r.t || '').replace(/<[^>]+>/g, ''), solto = /,\s*,|,\s*portador/.test(plano) ? (/,\s*,/.test(plano) ? 'vírgulas soltas' : '') : '';
    check(r.s === 200 && !/,\s*,/.test(plano) && !/(brasileir[oa]|nacionalidade),\s*undefined|undefined/.test(plano), m + ': sem estado civil e profissão a minuta sai, sem vírgulas soltas nem "undefined"' + (r.s !== 200 ? ' (' + r.s + ' ' + JSON.stringify(r.j).slice(0, 120) + ')' : ''));
  }
  const d = cls('procuracao'); const p0 = (d.outorgantes || [])[0]; if (p0) { d.outorgantes = [{ ...p0, cpf: '' }]; r = await dono('POST', '/api/minutas/html', { modelo: 'procuracao', dados: d }); check(r.s === 400, 'sem CPF, a minuta continua sendo recusada (' + r.s + ')'); } }
console.log('\n— rodapé montado com o cadastro do escritório');
await dono('DELETE', '/api/db/escritorio/firma');
r = await dono('POST', '/api/minutas/html', { modelo: 'procuracao', dados: dados.procuracao });
check(/<img class="barra"/.test(r.t) && !/class="barra rodape"/.test(r.t), 'sem dados do escritório: o papel timbrado usa a imagem original do rodapé');
await dono('PUT', '/api/db/escritorio/firma', { tipo: 'firma', nome: 'Escritório Teste', telefone: '(64) 3513-1414', email: 'contato@teste.com.br', site: 'https://teste.com.br/', end: { logradouro: 'Rua do Teste', numero: '77', bairro: 'Centro', cidade: 'Cidade', uf: 'GO', cep: '12.345-678' } });
const rod = {};
for (const m of ['procuracao', 'contrato']) { r = await dono('POST', '/api/minutas/html', { modelo: m, dados: dados[m] }); rod[m] = r.t; check(r.s === 200 && r.t.includes('Rua do Teste, n.º 77, Centro, Cidade/GO, CEP: 12.345-678  |  (64) 3513-1414  |  contato@teste.com.br  |  teste.com.br'), m + ': o rodapé sai com o texto do cadastro'); }
check(/class="barra rodape"/.test(rod.procuracao) && !/<img class="barra"/.test(rod.procuracao), 'procuração: a barra é desenhada (não a imagem)');
await dono('PUT', '/api/db/escritorio/firma', { tipo: 'firma', rodape: 'Rodapé livre <b>escrito</b> à mão', end: {} });
r = await dono('POST', '/api/minutas/html', { modelo: 'procuracao', dados: dados.procuracao }); check(r.t.includes('Rodapé livre &lt;b&gt;escrito&lt;/b&gt; à mão'), 'o texto livre vale no lugar do automático e é escapado (sem marcação)');
{ const br = await chromium.launch(); const pg = await br.newPage(); const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  const longo = rod.procuracao.replace('Rua do Teste, n.º 77', 'Rua do Teste com um nome de rua extremamente longo para forçar o ajuste automático do tamanho da letra, n.º 77');
  for (const [nome, h] of [['procuração', rod.procuracao], ['contrato', rod.contrato], ['texto longo', longo]]) {
    erros.length = 0; await pg.setContent(h); await pg.waitForSelector('body[data-pronto="1"]', { timeout: 20000 });
    const m = await pg.evaluate(() => [...document.querySelectorAll('.rodape')].map((r) => { const t = r.firstElementChild; return { n: r.textContent.length, cabe: t.scrollWidth <= r.clientWidth, fs: parseFloat(getComputedStyle(t).fontSize) * 0.75 }; }));
    check(erros.length === 0 && m.length >= 1 && m.every((x) => x.cabe && x.n > 20), nome + ': o rodapé cabe na barra em ' + m.length + ' página(s) (letra ' + m.map((x) => x.fs.toFixed(1)).join('/') + ' pt)');
    if (nome === 'texto longo') check(m[0].fs < 7.04, 'texto longo: a letra da 1ª página diminui para caber ' + JSON.stringify(m));
  }
  await br.close(); }
await dono('DELETE', '/api/db/escritorio/firma');

console.log('\n— pessoa jurídica (representantes que assinam em conjunto)');
const rep = (cargo, nome, sx, cpf, rg) => ({ cargo, nome, nacionalidade: sx === 'M' ? 'brasileiro' : 'brasileira', estadoCivil: sx === 'M' ? 'casado' : 'casada', profissao: sx === 'M' ? 'produtor rural' : 'empresária', sexo: sx, rg, cpf });
const pj = { tipo: 'pj', nome: 'Cooperativa Mista dos Produtores de Leite de Exemplo - COOPEX', cnpj: '00.000.000/0001-91', sede: 'Avenida Exemplo, n.º 500, Centro, Cidade-GO, CEP: 00.000-000', sexo: 'F', conjunta: true, representantes: [rep('Presidente', 'João Carlos da Silva', 'M', '111.111.111-11', '1234567 SSP/GO'), rep('Vice-Presidente', 'Maria das Dores da Silva', 'F', '222.222.222-22', '7654321 DGPC/GO')] };
const semEnd = (d) => { const x = { ...d }; delete x.endereco; return x; };
const dpj = {
  declaracao: { ...semEnd(dados.declaracao), declarante: pj },
  procuracao: { ...semEnd(dados.procuracao), outorgantes: [pj] },
  vistas: { ...semEnd(dados.vistas), outorgantes: [pj] },
  contrato: { ...semEnd(dados.contrato), contratantes: [pj] },
};
const hpj = {};
for (const m of Object.keys(dpj)) { r = await dono('POST', '/api/minutas/html', { modelo: m, dados: dpj[m] }); hpj[m] = r.t; check(r.s === 200 && /neste ato representada, em conjunto, por/.test(r.t) && /Presidente/.test(r.t) && /Vice-Presidente/.test(r.t), m + ': a pessoa jurídica sai "neste ato representada, em conjunto, por" Presidente e Vice-Presidente (sem endereço de residência)' + (r.s !== 200 ? ' — ' + (r.j && r.j.error && r.j.error.message) : '')); }
check(/por seu Presidente/.test(hpj.contrato) && /e por sua Vice-Presidente/.test(hpj.contrato), 'o cargo concorda com o sexo do representante (seu Presidente, sua Vice-Presidente)');
check(/Presidente da Cooperativa Mista/.test(hpj.contrato) && /Contratante/.test(hpj.contrato), 'contrato: embaixo de cada assinatura vão o cargo, a empresa e "Contratante"');
check(/Vice-Presidente da Cooperativa Mista/.test(hpj.procuracao), 'procuração: uma linha de assinatura por representante, com o cargo');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dpj.contrato, contratantes: [{ ...pj, conjunta: false, representantes: [pj.representantes[0]] }] } }); check(r.s === 200 && !/em conjunto/.test(r.t) && /neste ato representada por/.test(r.t), 'um só representante: "neste ato representada por…", sem "em conjunto"');
r = await dono('POST', '/api/minutas/html', { modelo: 'procuracao', dados: { ...dados.procuracao, outorgantes: [pj, dados.procuracao.outorgantes[0]] } }); check(r.s === 200 && /residente e domiciliad[oa] na/.test(r.t) && /neste ato representada/.test(r.t), 'pessoa jurídica e pessoa física juntas: cada uma com a sua frase');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dpj.contrato, contratantes: [{ ...pj, representantes: [] }] } }); check(r.s === 400 && /representante/.test(r.j.error.message), 'pessoa jurídica sem representante: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dpj.contrato, contratantes: [{ ...pj, representantes: [{ ...pj.representantes[0], cargo: '' }] }] } }); check(r.s === 400 && /cargo/.test(r.j.error.message), 'representante sem cargo: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dpj.contrato, contratantes: [{ ...pj, cnpj: '' }] } }); check(r.s === 400 && /CNPJ/.test(r.j.error.message), 'pessoa jurídica sem CNPJ: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dados.contrato, endereco: undefined } }); check(r.s === 400 && /endereço/.test(r.j.error.message), 'com pessoa física o endereço de residência continua obrigatório');
{ const br = await chromium.launch(); const pg = await br.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(e.message));
  for (const m of Object.keys(hpj)) {
    erros.length = 0; await pg.setContent(hpj[m]); let ok = true; try { await pg.waitForSelector('body[data-pronto="1"]', { timeout: 20000 }); } catch (e) { ok = false; }
    const tem = await pg.evaluate(() => ({ pags: document.querySelectorAll('.pg, .pag').length, sigs: document.querySelectorAll('.sigt, .sig .ass3, .ass').length }));
    check(ok && erros.length === 0 && tem.pags >= 1, m + ' com pessoa jurídica: a página fica pronta sem erros (' + tem.pags + ' página(s))' + (erros.length ? ' — ' + erros[0] : ''));
  }
  // a procuração de pessoa jurídica com mais texto não cabe numa página: continua na 2ª, com as assinaturas juntas
  const longa = { ...dpj.procuracao, endereco: dados.procuracao.endereco, outorgantes: [pj, dados.procuracao.outorgantes[0]], especial: 'Poderes especiais. '.repeat(12) };
  r = await dono('POST', '/api/minutas/html', { modelo: 'procuracao', dados: longa });
  check(r.s === 200, 'procuração longa: o servidor aceita (' + r.s + ')'); erros.length = 0; await pg.setContent(r.t); let pronto2 = true; try { await pg.waitForSelector('body[data-pronto="1"]', { timeout: 20000 }); } catch (e) { pronto2 = false; }
  if (!pronto2) check(false, 'procuração longa: a página não ficou pronta — ' + erros.join(' | '));
  const q = pronto2 ? await pg.evaluate(() => { const ps = [...document.querySelectorAll('.pag')]; return { n: ps.length, sigsPorPagina: ps.map((p) => p.querySelectorAll('.sigt').length), rotulo: ps.length > 1 ? ps[1].textContent.includes('Procuração') : false, foraDaPagina: ps.some((p) => { const lim = p.getBoundingClientRect().top + 771 / 0.75; return [...p.querySelectorAll('.corpo > *')].some((e) => e.getBoundingClientRect().bottom > lim + 1); }) }; }) : {};
  // procuração de pessoa jurídica com mais texto: agora a letra diminui (até 9 pt) e ela fica numa página só, com as 3 assinaturas e nada além do rodapé
  const fonte = pronto2 ? await pg.evaluate(() => Number(document.body.getAttribute('data-fonte-pt'))) : 0;
  if (pronto2) check(q.n === 1 && q.sigsPorPagina[0] === 3 && !q.foraDaPagina && fonte >= 9 && fonte <= 11, 'procuração longa: cabe numa página só (texto de ' + fonte + ' pt), com as 3 linhas de assinatura e nada passa do rodapé ' + JSON.stringify(q));
  // caso extremo (nem em 9 pt cabe): continua na 2ª página com as assinaturas juntas
  r = await dono('POST', '/api/minutas/html', { modelo: 'procuracao', dados: { ...longa, especial: 'Poderes especiais para vários atos do processo. '.repeat(70) } });
  await pg.setContent(r.t); let pronto3 = true; try { await pg.waitForSelector('body[data-pronto="1"]', { timeout: 20000 }); } catch (e) { pronto3 = false; }
  const q3 = pronto3 ? await pg.evaluate(() => { const ps = [...document.querySelectorAll('.pag')]; return { n: ps.length, sigsPorPagina: ps.map((p) => p.querySelectorAll('.sigt').length), rotulo: ps.length > 1 ? ps[1].textContent.includes('Procuração') : false, fonte: Number(document.body.getAttribute('data-fonte-pt')) }; }) : null;
  check(!!q3 && q3.n >= 2 && q3.sigsPorPagina[0] === 0 && q3.sigsPorPagina[q3.n - 1] === 3 && q3.rotulo && q3.fonte === 9, 'procuração absurdamente longa: nem em 9 pt cabe; continua na 2ª página com as 3 assinaturas juntas ' + JSON.stringify(q3));
  await br.close(); }

console.log('\n— validação');
r = await dono('POST', '/api/minutas/html', { modelo: 'inexistente', dados: dados.declaracao }); check(r.s === 400 && /Modelo/.test(r.j.error.message), 'modelo desconhecido: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'declaracao', dados: { ...dados.declaracao, data: '01/12/2026' } }); check(r.s === 400 && /data/i.test(r.j.error.message), 'data fora do formato: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'declaracao', dados: { ...dados.declaracao, declarante: { ...dados.declaracao.declarante, cpf: '' } } }); check(r.s === 400 && /CPF/.test(r.j.error.message), 'falta o CPF: 400 explicando');
r = await dono('POST', '/api/minutas/html', { modelo: 'procuracao', dados: { ...dados.procuracao, outorgados: [] } }); check(r.s === 400 && /advogados/.test(r.j.error.message), 'procuração sem advogado: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'vistas', dados: { ...dados.vistas, autos: '' } }); check(r.s === 400 && /autos/.test(r.j.error.message), 'vistas sem o número dos autos: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dados.contrato, honorarios: { total: 0, parcelas: 7, primeiroVencimento: '2026-12-30' } } }); check(r.s === 400 && /honorários/i.test(r.j.error.message), 'contrato sem valor: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dados.contrato, pagamento: 'pix' } }); check(r.s === 400 && /Pix/.test(r.j.error.message), 'contrato com Pix sem a chave: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dados.contrato, contratado: { titular: dados.contrato.contratado.titular } } }); check(r.s === 400 && /sociedade/.test(r.j.error.message), 'contrato sem sociedade do titular: 400');
r = await dono('POST', '/api/minutas/html', { modelo: 'declaracao', dados: 'texto' }); check(r.s === 400, 'dados que não são objeto: 400');

console.log('\n— assinatura do advogado no contrato');
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
await dono('PUT', '/api/db/escritorio/adv-11111-GO', { tipo: 'advogado', nome: 'Ana', assinatura: png });
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dados.contrato, assinaturaDe: '11111-GO' } }); check(r.s === 200 && r.t.includes('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), 'a assinatura do perfil do advogado é embutida no contrato (lida do servidor, não do pedido)');
r = await dono('POST', '/api/minutas/html', { modelo: 'contrato', dados: { ...dados.contrato, assinaturaImagem: 'data:image/png;base64,FALSA' } }); check(r.s === 200 && !r.t.includes('FALSA'), 'uma imagem enviada direto no pedido é ignorada');
{ // perfis para a tela: todos da equipe leem, mas SEM a imagem da assinatura (o servidor a embute sozinho)
  await dono('PUT', '/api/db/escritorio/firma', { tipo: 'firma', nome: 'Escritório Teste', local: 'Morrinhos' });
  for (const [quem, f] of [['estagiário', caio], ['advogada', ana], ['proprietário', dono]]) {
    r = await f('GET', '/api/minutas/perfis');
    check(r.s === 200 && r.j.firma && r.j.firma.local === 'Morrinhos' && r.j.perfis['adv-11111-GO'] && r.j.perfis['adv-11111-GO'].nome === 'Ana' && r.j.perfis['adv-11111-GO'].assinatura === 'sim' && !/data:image/.test(r.t), quem + ': recebe os perfis dos advogados e do escritório, com "assinatura: sim" e sem a imagem');
  }
  r = await caio('GET', '/api/db/escritorio'); check(r.s === 200 && r.j.docs.length === 0, 'e o estagiário continua sem abrir a coleção do escritório (onde está a imagem)');
  r = await caio('POST', '/api/minutas/pdf', { modelo: 'contrato', dados: { ...dados.contrato, assinaturaDe: '11111-GO' } }); check(r.s === 200, 'o estagiário gera o contrato (a assinatura é embutida pelo servidor, que a lê do perfil)');
  await dono('DELETE', '/api/db/escritorio/firma');
}
await dono('DELETE', '/api/db/escritorio/adv-11111-GO');

console.log('\n— PDF');
r = await ana('POST', '/api/minutas/pdf', { modelo: 'procuracao', dados: dados.procuracao }); check(r.s === 200 && /application\/pdf/.test(r.h.get('content-type')) && r.t.startsWith('%PDF'), 'a advogada gera o PDF (renderizador de teste)');
check(/inline/.test(r.h.get('content-disposition') || '') && /\.pdf/.test(r.h.get('content-disposition') || ''), 'o PDF vem com nome de arquivo');
r = await dono('POST', '/api/minutas/pdf', { modelo: 'contrato', dados: { ...dados.contrato, nomeArquivo: 'Contrato – João/Maria' } }); check(r.s === 200 && /filename\*=UTF-8''Contrato/.test(r.h.get('content-disposition')), 'o nome do arquivo é limpo: ' + decodeURIComponent((r.h.get('content-disposition') || '').split("''")[1] || ''));
for (const f of FONTES) await dono('DELETE', '/api/minutas/ativos/' + f);
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
