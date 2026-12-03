// Fase C: comparativo dos contratos de honorários. Gera o contrato de cada modalidade (valor fixo, fixo + êxito, só êxito, valor fixo no êxito, por desfecho)
// com cada forma de pagamento (boleto, Pix, cartão) para uma pessoa, casal e pessoa jurídica, à vista e parcelado, e confere o texto de cada um:
// nada de "undefined"/"NaN"/chaves soltas; valor e valor por extenso batem; singular e plural; numeração contínua; "conforme cláusula N" aponta para a cláusula certa;
// só um bloco de pagamento (Pix, cartão ou boleto) e só quando há parcela fixa; cláusula do êxito só nas modalidades com êxito.
// O contrato de VALOR FIXO tem que sair idêntico ao de antes da Fase C (hash conferido com test/contrato-fixo-ouro.json).
// Parte de navegador (PDF): gera os PDFs no Chromium e confere páginas, última página e texto. Variáveis: FULL=1 (todas as combinações em PDF), PRANCHAS=<pasta> (grava os PDFs de conferência).
// Use: node test/rodar.mjs contratos-comparativo   (grupo unitários; precisa do Chromium e do pdftotext)
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarHtml, prepararDados } from '../src/minutas/montar.js';
import { blocosContrato } from '../src/minutas/contrato.js';
import { validarDados } from '../src/minutas.js';
import { extensoMoeda, extensoNumero } from '../src/minutas/extenso.js';
import { PODERES_PADRAO as PODERES } from '../src/minutas.js';
import { dadosContrato } from './_contratos-matriz.mjs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const AQUI = dirname(fileURLToPath(import.meta.url));
let falhas = 0; const check = (c, m) => { if (!c) { console.log('  FALHA ' + m); falhas++; } return c; };
const brl = (v) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const texto = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const ORD = ['', 'Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta', 'Sétima', 'Oitava', 'Nona', 'Décima'];
const MODS = ['fixo', 'fixo_exito', 'exito', 'fixo_no_exito', 'desfecho'], FORMAS = ['boleto', 'pix', 'cartao'], PARTES = ['uma', 'casal', 'pj'];
const temFixo = (m) => m === 'fixo' || m === 'fixo_exito';
const pctTxt = (p) => String(p).replace('.', ',');
const hifen = (p) => p;

/* ---------- 1. texto de todas as combinações ---------- */
let total = 0;
for (const partes of PARTES) for (const modalidade of MODS) for (const pagamento of FORMAS) for (const parcelas of (temFixo(modalidade) ? [1, 3] : [null])) {
  if (!temFixo(modalidade) && pagamento !== 'boleto') continue;   // sem parcela fixa a forma de pagamento não existe: uma combinação basta
  const nome = `${partes}/${modalidade}/${pagamento}${parcelas ? '/' + parcelas + 'x' : ''}`; total++;
  const dados = dadosContrato({ partes, modalidade, pagamento, parcelas: parcelas || undefined });
  const ev = validarDados('contrato', JSON.parse(JSON.stringify(dados))); check(!ev, `${nome}: o servidor aceita os dados (${ev})`);
  const html = blocosContrato(prepararDados('contrato', dados)), t = texto(html), h = dados.honorarios;
  check(!/undefined|NaN|\[object|[{}]|§DESP§/.test(t), `${nome}: sem undefined, NaN, chaves ou marcas soltas`);
  const pl = partes === 'casal';
  check(pl ? /As CONTRATANTES/.test(t) && !/A CONTRATANTE (pagará|autoriza)/.test(t) : !/CONTRATANTES/.test(t), `${nome}: singular/plural dos contratantes`);
  check(new RegExp(pl ? 'pagarão' : 'pagará').test(t), `${nome}: verbo do pagamento no número certo`);
  // cláusula de pagamento: uma só, e o quadro-resumo aponta para ela
  const pag = [...t.matchAll(/(\d+)\.Pelos serviços contratados/g)];
  check(pag.length === 1, `${nome}: uma só cláusula "Pelos serviços contratados" (${pag.length})`);
  const ref = (t.match(/conforme cláusula (\d+)/) || [])[1];
  check(pag.length === 1 && ref === pag[0][1], `${nome}: o quadro-resumo aponta para a cláusula do pagamento (${ref} × ${pag[0] && pag[0][1]})`);
  // numeração das cláusulas: 1, 2, 3… sem pular
  const nums = [...html.matchAll(/<b class="num">(\d+)\.<\/b>/g)].map((x) => Number(x[1]));
  check(nums.length > 10 && nums.every((n, i) => n === i + 1), `${nome}: numeração contínua das cláusulas (${nums.join(',')})`);
  // remissão à cláusula das despesas (êxito)
  const desp = (t.match(/(\d+)\.Todas as despesas/) || [])[1];
  if (!temFixo(modalidade) || modalidade === 'fixo_exito') { /* só as modalidades de êxito puro citam a cláusula */ }
  if (modalidade === 'exito' || modalidade === 'fixo_no_exito' || modalidade === 'desfecho') check(t.includes(`ressalvadas as despesas da Cláusula ${ORD[Number(desp)]}`), `${nome}: a remissão às despesas aponta para a cláusula ${desp}`);
  // organização: (a) e (b) em linhas próprias logo abaixo da cláusula; o texto de apoio em subcláusula 5.1
  const al = [...html.matchAll(/<p class="par c al">/g)].length;
  check(al === (modalidade === 'fixo_exito' || modalidade === 'desfecho' ? 2 : 0), `${nome}: alíneas (a) e (b) em linhas próprias (${al})`);
  if (modalidade === 'desfecho') check(/\(a\) caso a demanda seja encerrada por acordo.*\(b\) caso a demanda prossiga como ação/.test(t) && /<b class="num">5\.1\.<\/b>O desfecho será o que ocorrer primeiro/.test(html), `${nome}: desfecho: (a) e (b) abaixo da cláusula 5 e "o desfecho será…" na subcláusula 5.1`);
  if (modalidade === 'exito' || modalidade === 'fixo_no_exito') check(/<b class="num">5\.\d\.<\/b>Nada será devido a título de honorários contratuais caso não haja proveito econômico, ressalvadas as despesas da Cláusula/.test(html), `${nome}: "nada será devido…" em subcláusula própria`);
  // valores
  if (temFixo(modalidade)) {
    check(t.includes(brl(h.total)) && t.includes(extensoMoeda(h.total)), `${nome}: valor fixo e por extenso`);
    check(t.includes('10/12/2026'), `${nome}: primeiro vencimento`);
    check(h.parcelas === 1 ? /parcela única/.test(t) : t.includes(`${String(h.parcelas).padStart(2, '0')} (${extensoNumero(h.parcelas)}) parcelas`), `${nome}: número de parcelas por extenso`);
  }
  if (modalidade === 'fixo_exito' || modalidade === 'exito') check(t.includes(`${pctTxt(h.percentual)}% (`) && (modalidade === 'exito' ? t.includes('doze vírgula cinco por cento') : t.includes('trinta por cento')), `${nome}: percentual e por extenso`);
  if (modalidade === 'fixo_no_exito') check(t.includes(brl(h.valorExito)) && t.includes(extensoMoeda(h.valorExito)), `${nome}: valor do êxito e por extenso`);
  if (modalidade === 'desfecho') check(t.includes('20% (vinte por cento) do proveito econômico obtido') && t.includes(brl(30000)) && t.includes('trinta mil reais'), `${nome}: acordo e ação`);
  // blocos de pagamento: só um, e só com parcela fixa
  const blocos = { pix: /via PIX, na chave/.test(t), cartao: /o lançamento das parcelas em/.test(t), boleto: /boleto bancário emitido/.test(t) };
  const esperado = temFixo(modalidade) ? { pix: false, cartao: false, boleto: false, [pagamento]: true } : { pix: false, cartao: false, boleto: false };
  check(JSON.stringify(blocos) === JSON.stringify(esperado), `${nome}: blocos de pagamento ${JSON.stringify(blocos)} (esperado ${JSON.stringify(esperado)})`);
  // êxito: cláusula de recebimento e destaque; rescisão com êxito
  const exito = !temFixo(modalidade) || modalidade === 'fixo_exito';
  check(/autoriza(m)? expressamente a CONTRATADA a receber, em seu(s)? nome(s)?, o valor em dinheiro/.test(t) === exito, `${nome}: cláusula de recebimento e destaque do êxito só nas modalidades com êxito`);
  check(/considera-se proveito econômico/.test(t) === exito, `${nome}: definição de proveito econômico só com êxito`);
  check(/Parágrafo Segundo/.test(t) === exito, `${nome}: parágrafo da rescisão com êxito só com êxito`);
  check(/destaque dos honorários contratuais fixados diretamente na fonte/.test(t) === (modalidade === 'fixo'), `${nome}: destaque antigo só no valor fixo`);
  check(!exito || !/cartão|PIX|boleto/.test(t.slice(t.indexOf('considera-se proveito econômico'), t.indexOf('considera-se proveito econômico') + 1400).replace(/nomes? nos órgãos/, '')), `${nome}: o êxito não usa Pix, cartão ou boleto`);
  const quadro = (t.match(/não garante resultado\.Honorários(.+?), conforme cláusula/) || [])[1] || '';
  check(modalidade === 'fixo' ? quadro.startsWith('R$') : (modalidade === 'exito' ? /% do proveito econômico, somente em caso de êxito/.test(quadro) : modalidade === 'fixo_exito' ? /fixos, mais .+% do proveito econômico \(êxito\)/.test(quadro) : modalidade === 'fixo_no_exito' ? /valor fixo\), somente em caso de êxito/.test(quadro) : /^acordo, .+; ação, /.test(quadro)), `${nome}: linha "Honorários" do quadro-resumo (${quadro.slice(0, 80)})`);
}
console.log(`  ${total} combinações conferidas no texto`);

/* ---------- 2. o contrato de valor fixo não mudou ---------- */
const ouro = JSON.parse(readFileSync(join(AQUI, 'contrato-fixo-ouro.json'), 'utf8'));
let iguais = 0;
for (const partes of PARTES) for (const pagamento of FORMAS) for (const parcelas of [1, 3]) {
  const bruto = blocosContrato(prepararDados('contrato', (() => { const d = dadosContrato({ partes, modalidade: 'fixo', pagamento, parcelas }); delete d.honorarios.modalidade; return d; })()));
  const sem = bruto.replace('<div data-fecho="1" data-un="1">', '').replace(/<\/div>$/, '');   // o único acréscimo: o fecho vira um bloco só (assinatura nunca sozinha)
  const h = createHash('sha256').update(sem).digest('hex');
  if (check(h === ouro[`${partes}|${pagamento}|${parcelas}`], `valor fixo ${partes}/${pagamento}/${parcelas}x idêntico ao contrato de antes da Fase C`)) iguais++;
}
console.log(`  ${iguais}/18 contratos de valor fixo idênticos ao anterior`);
{ const d = dadosContrato({ modalidade: 'fixo' }); delete d.honorarios.modalidade; check(!validarDados('contrato', d), 'contrato antigo (sem modalidade) continua válido'); }

/* ---------- 3. validação do servidor ---------- */
const inv = (m, mud) => { const d = dadosContrato({ modalidade: m }); mud(d.honorarios, d); return validarDados('contrato', d); };
check(inv('exito', (h) => { h.percentual = 0; }), 'só êxito: percentual zero é recusado');
check(inv('exito', (h) => { h.percentual = 101; }), 'só êxito: percentual acima de 100 é recusado');
check(inv('fixo_exito', (h) => { delete h.percentual; }), 'fixo + êxito: sem percentual é recusado');
check(inv('fixo_exito', (h) => { h.total = 0; }), 'fixo + êxito: sem valor fixo é recusado');
check(inv('fixo_no_exito', (h) => { h.valorExito = 0; }), 'valor fixo no êxito: sem valor é recusado');
check(inv('desfecho', (h) => { h.desfecho.acao = { tipo: 'pct', valor: 0 }; }), 'desfecho: ação sem valor é recusado');
check(inv('desfecho', (h) => { delete h.desfecho; }), 'desfecho: sem cenários é recusado');
check(inv('inventada', () => {}), 'modalidade desconhecida é recusada');
check(!inv('exito', (h, d) => { d.pagamento = ''; delete d.chavePix; }), 'só êxito não exige forma de pagamento');
check(inv('fixo_exito', (h, d) => { d.pagamento = ''; }), 'fixo + êxito exige forma de pagamento');

/* ---------- 4. PDF no navegador ---------- */
const PRANCHAS = process.env.PRANCHAS || '';
if (PRANCHAS) mkdirSync(PRANCHAS, { recursive: true });
const browser = await chromium.launch();
const pdfDe = async (modelo, dados, arquivo) => {
  const html = montarHtml(modelo, dados, {}, hifen, '');
  const p = await browser.newPage(); await p.setContent(html, { waitUntil: 'load' }); await p.waitForSelector('body[data-pronto="1"]', { timeout: 30000 }).catch(() => {});
  const pdf = await p.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }); await p.close();
  const dir = PRANCHAS || join(tmpdir(), 'horus-comparativo'); mkdirSync(dir, { recursive: true }); const f = join(dir, arquivo + '.pdf'); writeFileSync(f, pdf);
  const pags = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }).split('\f').filter((x) => x.trim());
  return pags;
};
const amostra = [];
let rot = 0;
for (const modalidade of MODS) for (const partes of PARTES) { const pagamento = FORMAS[rot++ % 3]; amostra.push({ partes, modalidade, pagamento: temFixo(modalidade) ? pagamento : 'boleto', parcelas: temFixo(modalidade) ? (rot % 2 ? 3 : 1) : undefined }); }
if (process.env.FULL) for (const partes of PARTES) for (const modalidade of MODS) for (const pagamento of FORMAS) { if (!temFixo(modalidade) && pagamento !== 'boleto') continue; amostra.push({ partes, modalidade, pagamento, parcelas: temFixo(modalidade) ? 3 : undefined }); }
for (const a of amostra) {
  const nome = `${a.partes}-${a.modalidade}-${a.pagamento}${a.parcelas ? '-' + a.parcelas + 'x' : ''}`;
  const pags = await pdfDe('contrato', dadosContrato(a), 'contrato-' + nome);
  const t = pags.join('\n');
  check(pags.length >= 4 && pags.length <= 12, `PDF ${nome}: número de páginas razoável (${pags.length})`);
  check(!/undefined|NaN|\[object|[{}]/.test(t), `PDF ${nome}: sem undefined, NaN ou chaves`);
  const ultima = pags[pags.length - 1].replace(/\s+/g, ' ');
  check(ultima.length > 250, `PDF ${nome}: a última página não fica só com a assinatura (${ultima.length} letras)`);
  check(/OAB\/GO/.test(ultima) && /Contratante/.test(ultima), `PDF ${nome}: assinaturas na última página`);
  const hh = dadosContrato(a).honorarios; const tp = t.replace(/\s+/g, ' ');
  check(!hh.desfecho || (/20% \(vinte por cento\)/.test(tp) && /trinta mil reais/.test(tp) && !/\b0% \(zero por cento\)/.test(tp)), `PDF ${nome}: valores do desfecho no PDF`);
  check(hh.percentual == null || /por cento\)/.test(tp), `PDF ${nome}: percentual no PDF`);
  check(hh.valorExito == null || /quinze mil reais/.test(tp), `PDF ${nome}: valor do êxito no PDF`);
  check(hh.total == null || /sete mil reais/.test(tp), `PDF ${nome}: valor fixo no PDF`);
  const curtas = pags.slice(0, -2).map((x, k) => [k + 1, x.replace(/\s+/g, '').length]).filter(([k, len]) => k > 1 && len < 1200);
  check(!curtas.length, `PDF ${nome}: nenhuma página do meio fica quase vazia (${JSON.stringify(curtas)})`);
  check(/Do Pagamento/.test(t) && /Canais Oficiais/.test(t) && /Tecnologia e Assinatura Digital/.test(t), `PDF ${nome}: seções principais presentes`);
}
console.log(`  ${amostra.length} PDFs de contrato conferidos no navegador${PRANCHAS ? ' (gravados em ' + PRANCHAS + ')' : ''}`);

/* procurações de pessoa física e jurídica, para o pacote de conferência */
const advs = [{ nome: 'Hygor Lima', nacionalidade: 'brasileiro', estadoCivil: 'casado', sexo: 'M', oab: { uf: 'GO', numero: '12345' }, escritorio: 'Rua B, n.º 20, Centro, Rio Verde-GO', sociedade: { nome: 'Falone Advogados', cnpj: '11.111.111/0001-11', sede: 'Rua C, n.º 30, Centro, Rio Verde-GO' } }];
for (const partes of ['uma', 'pj']) {
  const base = dadosContrato({ partes });
  const dados = { data: base.data, local: base.local, endereco: base.endereco, outorgantes: base.contratantes, outorgados: advs, objeto: 'Ação Anulatória de Leilão Extrajudicial', especial: '', poderes: PODERES };
  if (!partes || partes === 'pj') delete dados.endereco;
  check(!validarDados('procuracao', JSON.parse(JSON.stringify(dados))), `procuração ${partes}: o servidor aceita os dados`);
  const pags = await pdfDe('procuracao', dados, 'procuracao-' + partes);
  check(pags.length >= 1 && pags.length <= 3 && /PROCURAÇÃO/.test(pags.join('')) && !/undefined|NaN|\[object|[{}]/.test(pags.join('')), `procuração ${partes}: PDF gerado (${pags.length} página(s))`);
}
await browser.close();
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
