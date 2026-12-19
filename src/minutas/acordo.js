/* Termo de acordo: monta as cláusulas a partir de BLOCOS de pagamento. Dois tipos: JUDICIAL (petição ao juízo para homologar; o padrão) e EXTRAJUDICIAL
   (instrumento particular, d.tipo === 'extrajudicial': sem autos, juízo, homologação, custas e renúncia; com partes identificadas pelo CPF/CNPJ, foro, cláusula de
   título executivo extrajudicial — art. 784, III, do CPC — e duas testemunhas).
   Corrige sozinho o que os modelos antigos erravam: tratamento (Exequente/Executado | Autor/Réu | Requerente/Requerido | Credor/Devedor) com o gênero e o número certos,
   "01 (uma) parcela" / "02 (duas) parcelas", valores e datas por extenso, soma dos blocos conferida em centavos (a diferença pode cair na última parcela).
   Dados (d): { data (Date), local, fase: 'conhecimento'|'cumprimento'|'execucao', autos, juizo?, termos: 'exequente'|'autor'|'requerente'|'credor', nossoLado: 'credor'|'devedor',
     credores:[parte], devedores:[parte], advogados:[adv], advogadoContrario?, total, ajustarCentavos?, blocos:[…], desconto?, juros?, honorarios, contas, clausulas?, pedido, especificas? }
   Extrajudicial: { tipo:'extrajudicial', foro?, objeto? (origem do débito, depois de "decorrente de"), testemunhas:[{nome,cpf},{nome,cpf}] } (autos/juizo/fase/pedido não se usam; a entrada só por Pix).
   parte = { nome, sexo 'M'|'F', tipo?: 'pj', cpf?/cnpj? }.  Os dados chegam já limpos de < e > pelo servidor (src/minutas.js). */
import { B, esc, nome, dataExtenso } from './base.js';
import { extensoMoeda, extensoNumero, extensoNumeroFem, brl } from './extenso.js';
import { qualLeve } from './partes.js';

export const FASES = ['conhecimento', 'cumprimento', 'execucao'];
export const TIPOS = ['judicial', 'extrajudicial'];
export const PARES = { exequente: ['Exequente', 'Executado'], autor: ['Autor', 'Réu'], requerente: ['Requerente', 'Requerido'], credor: ['Credor', 'Devedor'] };
const FORMAS = {   // [masculino, feminino, masculino plural, feminino plural]
  Exequente: ['Exequente', 'Exequente', 'Exequentes', 'Exequentes'], Executado: ['Executado', 'Executada', 'Executados', 'Executadas'],
  Autor: ['Autor', 'Autora', 'Autores', 'Autoras'], 'Réu': ['Réu', 'Ré', 'Réus', 'Rés'],
  Requerente: ['Requerente', 'Requerente', 'Requerentes', 'Requerentes'], Requerido: ['Requerido', 'Requerida', 'Requeridos', 'Requeridas'],
  Credor: ['Credor', 'Credora', 'Credores', 'Credoras'], Devedor: ['Devedor', 'Devedora', 'Devedores', 'Devedoras'],
};
export const UNIDADES = { kg: ['kg', 'kg'], saca: ['saca', 'sacas'], tonelada: ['tonelada', 'toneladas'], arroba: ['arroba', 'arrobas'], cabeca: ['cabeça', 'cabeças'], litro: ['litro', 'litros'], unidade: ['unidade', 'unidades'] };
export const MEIOS_ENTRADA = ['pix', 'penhora', 'deposito'];
export const MODOS_HONORARIOS = ['adicionais', 'inclusos_repassados', 'inclusos_diretos', 'sem'];

/* ---------- dinheiro (centavos inteiros), datas e números ---------- */
export const cents = (v) => Math.round(Number(v) * 100 + (Number(v) < 0 ? -1e-7 : 1e-7));
const money = (c) => `${brl(c / 100)} (${extensoMoeda(c / 100)})`;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const dataOk = (s) => typeof s === 'string' && ISO.test(s) && !isNaN(Date.parse(s + 'T12:00:00Z'));
const dExt = (s) => dataExtenso(new Date(s + 'T12:00:00Z'));
export function addMeses(s, k) {   // mesmo dia, k meses depois (dia 31 cai no último dia do mês curto)
  const [y, m, d] = s.split('-').map(Number), t = (m - 1) + k, yy = y + Math.floor(t / 12), mm = ((t % 12) + 12) % 12;
  const ult = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
  return `${yy}-${String(mm + 1).padStart(2, '0')}-${String(Math.min(d, ult)).padStart(2, '0')}`;
}
/* divide em n partes iguais em centavos; o que sobra fica na última (nada de 0,01 perdido) */
export function dividir(totalCents, n) { const base = Math.floor(totalCents / n); return Array.from({ length: n }, (_, k) => (k === n - 1 ? totalCents - base * (n - 1) : base)); }
const dois = (n) => String(n).padStart(2, '0');
const qtdFem = (n, sing, plu) => `${dois(n)} (${extensoNumeroFem(n)}) ${n === 1 ? sing : plu}`;
const fmtNum = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
const pctTxt = (p) => (Number.isInteger(p) ? `${p}% (${extensoNumero(p)} por cento)` : `${fmtNum(p)}%`);

/* ---------- o plano de pagamento: soma dos blocos × total ---------- */
export function planoPagamento(d) {
  const total = cents(d.total), itens = []; let soma = 0;
  for (const b of d.blocos || []) {
    if (b.tipo === 'entrada' || b.tipo === 'unica' || b.tipo === 'dacao') { const v = cents(b.valor); itens.push({ b, tipo: b.tipo, v }); soma += v; }
    else if (b.tipo === 'parcelas') {
      const valores = b.valorTotal != null ? dividir(cents(b.valorTotal), b.quantidade) : Array(b.quantidade).fill(cents(b.valor));
      itens.push({ b, tipo: 'parcelas', valores }); soma += valores.reduce((a, x) => a + x, 0);
    } else if (b.tipo === 'compra') { const preco = cents(b.valor), repasse = cents(b.repasseValor || 0); itens.push({ b, tipo: 'compra', preco, repasse, abate: preco - repasse }); soma += preco - repasse; }
  }
  let dif = total - soma, ajustado = false;
  if (dif !== 0 && d.ajustarCentavos) {
    const ult = itens.slice().reverse().find((i) => i.tipo === 'parcelas');
    if (ult && ult.valores[ult.valores.length - 1] + dif > 0) { ult.valores[ult.valores.length - 1] += dif; soma += dif; dif = 0; ajustado = true; }
  }
  return { itens, soma, total, dif, ajustado };
}

/* ---------- partes: tratamento, gênero e número ---------- */
const femP = (p) => (p.tipo === 'pj' ? p.sexo !== 'M' : p.sexo === 'F');
function lado(pessoas, base) {
  const fem = pessoas.every(femP), plural = pessoas.length > 1, f = FORMAS[base];
  const termo = f[(plural ? 2 : 0) + (fem ? 1 : 0)];
  return { pessoas, fem, plural, termo, art: plural ? (fem ? 'as' : 'os') : (fem ? 'a' : 'o'), por: plural ? (fem ? 'pelas' : 'pelos') : (fem ? 'pela' : 'pelo'), de: plural ? (fem ? 'das' : 'dos') : (fem ? 'da' : 'do'), a: plural ? (fem ? 'às' : 'aos') : (fem ? 'à' : 'ao') };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const termoDe = (base, p) => FORMAS[base][femP(p) ? 1 : 0];   // o tratamento de UMA pessoa (assinatura)

/* ---------- contas bancárias (campos fixos) ---------- */
export const contaPreenchida = (c) => !!c && typeof c === 'object' && ((c.pix && String(c.pix).trim()) || (c.banco && c.conta));
function contaTxt(c) {
  const p = [];
  if (c.conta) p.push(`${c.tipo === 'poupanca' ? 'conta poupança' : 'conta corrente'} n.º ${c.conta}${c.agencia ? `, agência n.º ${c.agencia}` : ''}${c.banco ? `, do ${c.banco}` : ''}`);
  else if (c.banco) p.push(`do ${c.banco}`);
  if (c.titular) p.push(`de titularidade de ${c.titular}${c.doc ? ` (CPF/CNPJ n.º ${c.doc})` : ''}`);
  if (c.pix) p.push(`${p.length ? 'ou ' : ''}por Pix, chave ${c.pix}`);
  return p.join(', ');
}

/* ---------- textos dos blocos ---------- */
function parcelasTxt(valores, primeiro, intervalo = 1) {
  const n = valores.length;
  if (n === 1) return `parcela única de ${money(valores[0])}, com vencimento em ${dExt(primeiro)}`;
  const base = valores[0], ult = valores[n - 1], iguais = valores.every((v) => v === base);
  const per = intervalo === 1 ? 'mensais e consecutivas' : `consecutivas, com intervalo de ${intervalo} meses`;
  const valor = iguais ? ` de ${money(base)} cada`
    : `, sendo ${n === 2 ? 'a primeira' : `as ${qtdFem(n - 1, 'primeira', 'primeiras')}`} de ${money(base)} e a última de ${money(ult)}`;
  const datas = n === 2 ? `vencendo a primeira em ${dExt(primeiro)} e a segunda em ${dExt(addMeses(primeiro, intervalo))}`
    : `vencendo a primeira em ${dExt(primeiro)} e as demais nas mesmas datas dos meses seguintes, até a última, em ${dExt(addMeses(primeiro, (n - 1) * intervalo))}`;
  return `${qtdFem(n, 'parcela', 'parcelas')} ${per}${valor}, ${datas}`;
}
function bemTxt(b) {
  const q = Number(b.quantidade), u = UNIDADES[b.unidade] || UNIDADES.unidade, sacas = b.unidade === 'kg' && b.mostrarSacas !== false;
  const quantidade = b.unidade === 'kg' ? `${fmtNum(q)} kg` : `${fmtNum(q)} ${q === 1 ? u[0] : u[1]}`;
  const eq = sacas ? ` (equivalentes a ${fmtNum(q / 60)} ${q / 60 === 1 ? 'saca' : 'sacas'} de 60 kg)` : '';
  const unid = sacas ? q / 60 : q;
  return { texto: `${quantidade} de ${b.bem}${eq}`, unid, rotuloUn: sacas ? 'saca' : (b.unidade === 'kg' ? 'kg' : (UNIDADES[b.unidade] || UNIDADES.unidade)[0]) };
}
const precoUn = (c, unid, rot) => (unid > 0 ? `, o que corresponde a ${brl(Math.round(c / unid) / 100)} por ${rot}` : '');

/* ---------- o texto ---------- */
export function montarAcordo(d) {
  const [tc, td] = PARES[d.termos] || PARES.credor;
  const C = lado(d.credores, tc), D = lado(d.devedores, td), nosso = d.nossoLado === 'credor' ? C : D;
  const plano = planoPagamento(d), h = d.honorarios || { modo: 'sem' }, cl = d.clausulas || {}, contas = d.contas || {};
  const T = (L) => L.art + ' ' + L.termo;                                        // "o Executado", "a Credora", "os Réus"
  const P = (L) => L.por + ' ' + L.termo;                                        // "pelo Executado", "pelas Credoras"
  const V = (L, s1, p1) => (L.plural ? p1 : s1);                                 // verbo concorda com o número da parte
  const benef = d.nossoLado === 'credor' ? d.advogados : (d.advogadoContrario ? [d.advogadoContrario] : []);
  const benefNomes = benef.map((a) => nome(a.nome)).join(esc(benef.length > 2 ? ', ' : '') + (benef.length === 2 ? esc(' e ') : esc('')));
  const precisaContaCredor = plano.itens.some((i) => (i.tipo === 'entrada' && i.b.meio === 'pix') || i.tipo === 'parcelas' || i.tipo === 'unica' || (i.tipo === 'entrada' && i.b.subsidiaria))
    ;
  const hPaga = h.modo !== 'sem';
  const ext = d.tipo === 'extrajudicial';

  /* ordem e número das cláusulas (para as remissões "indicada na Cláusula 2") */
  const ordem = ['acordo'];
  if (precisaContaCredor || hPaga) ordem.push('contas');
  ordem.push('honorarios');
  if (cl.quitacao !== false) ordem.push('quitacao');
  if (cl.baixaRestricoes !== false) ordem.push('restricoes');
  if (!cl.multa || cl.multa.ativa !== false) ordem.push('descumprimento');
  if (ext) ordem.push('titulo');
  if (!ext && cl.custas !== false) ordem.push('custas');
  if (!ext && cl.renuncia !== false) ordem.push('renuncia');
  (d.especificas || []).forEach((_, k) => ordem.push('esp' + k));
  if (ext) ordem.push('foro');
  const N = (id) => ordem.indexOf(id) + 1;
  const refConta = N('contas') ? ` na conta indicada na Cláusula ${N('contas')}` : '';

  const cab = (id, titulo, corpo) => B.clausula(N(id), `<b>${esc(titulo)}.</b> ${corpo}`);
  const sub = (num, corpo) => `<p class="par cl" style="margin-left:18pt;padding-left:24pt"><b class="n" style="color:#000">${esc(num)}</b>${corpo}</p>`;
  const item = (letra, corpo) => `<p class="par cl" style="margin-left:42pt;padding-left:16pt"><b class="n" style="color:#000">${letra})</b>${corpo}</p>`;

  /* ---- cabeçalho ---- */
  const juizo = (d.juizo && d.juizo.trim()) ? d.juizo.trim().toUpperCase() : 'EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO';
  const todas = d.credores.concat(d.devedores), todasFem = todas.every(femP);
  const intro = `${listaPartes(C, nome)}${esc(` (${C.termo})`)}${esc(' e ')}${listaPartes(D, nome)}${esc(` (${D.termo})`)}${esc(`, já qualificad${todasFem ? 'as' : 'os'} nos autos em epígrafe, vêm, respeitosamente, à presença de Vossa Excelência, informar que se compuseram amigavelmente, nos seguintes termos:`)}`;
  const qualP = (L) => { const E = { nome, txt: esc }, q = L.pessoas.map((p) => qualLeve(p, E)); return q.length < 2 ? q.join('') : q.slice(0, -1).join(esc(', ')) + esc(' e ') + q[q.length - 1]; };
  const introExt = `${esc('Pelo presente instrumento particular, ')}${qualP(C)}${esc(` (${C.termo})`)}${esc(' e ')}${qualP(D)}${esc(` (${D.termo})`)}${esc(', resolvem, de comum acordo, prevenir ou terminar o litígio mediante transação, nos termos dos arts. 840 e seguintes do Código Civil, e firmam o presente termo, nas cláusulas e condições seguintes:')}`;
  let html = ext ? B.titulo('TERMO DE ACORDO EXTRAJUDICIAL', { tam: 10.5, antes: 6 }) + B.par(introExt)
    : B.titulo(juizo, { tam: 10.5, antes: 6 }) + B.par(`<b>${esc('Autos n.º ' + d.autos)}</b>`) + B.par(intro);

  /* ---- cláusula do acordo e da forma de pagamento ---- */
  const objeto = ext ? 'débito objeto deste termo' : (d.fase === 'conhecimento' ? 'objeto da presente ação' : (d.fase === 'cumprimento' ? 'objeto do presente cumprimento de sentença' : 'objeto da presente execução'));
  const origem = ext && d.objeto && String(d.objeto).trim() ? `, decorrente de ${String(d.objeto).trim().replace(/[.;,\s]+$/, '')}` : '';
  let n2 = 0; const subn = () => `${N('acordo')}.${++n2}.`;
  let acordo = cab('acordo', 'Do acordo e da forma de pagamento',
    esc(`${cap(T(D))} ${V(D, 'reconhece e confessa', 'reconhecem e confessam')} dever ${C.a} ${C.termo} o valor total de `) + esc(money(plano.total)) +
    esc(ext ? `${origem}, e ${T(C)} ${V(C, 'aceita', 'aceitam')} recebê-lo, para prevenir ou terminar o litígio, desde que cumpridas rigorosamente as condições aqui pactuadas.`
      : `, ${objeto}, e ${T(C)} ${V(C, 'aceita', 'aceitam')} recebê-lo, para pôr fim ao litígio, desde que cumpridas rigorosamente as condições aqui pactuadas.`));
  acordo += sub(subn(), esc(`O pagamento será feito da seguinte forma:`));
  const letras = 'abcdefghijklmnopqrstuvwxyz'; let li = 0;
  for (const it of plano.itens) {
    const b = it.b; let t = '';
    if (it.tipo === 'entrada') {
      if (b.meio === 'pix') t = `entrada de ${money(it.v)}, a ser paga ${P(D)} até ${dExt(b.data)}, por transferência ou Pix${refConta};`;
      else if (b.meio === 'penhora') t = `entrada de ${money(it.v)}, mediante a liberação em favor ${C.de} ${C.termo} do valor já bloqueado nestes autos (SISBAJUD), com o que ${T(D)} desde já ${V(D, 'concorda', 'concordam')}${b.data ? `, devendo o levantamento ocorrer até ${dExt(b.data)}` : ''}${b.subsidiaria ? `. Se, por qualquer motivo, o valor não for liberado ${C.a} ${C.termo} até essa data, ${T(D)} o ${V(D, 'pagará', 'pagarão')} diretamente, por transferência ou Pix${refConta}, até ${dExt(b.subsidiariaData)}` : ''};`;
      else t = `entrada de ${money(it.v)}, mediante o levantamento, por alvará ou ofício, do depósito judicial já existente nestes autos${b.data ? `, a ser expedido até ${dExt(b.data)}` : ''};`;
    } else if (it.tipo === 'parcelas') {
      t = `${b.rotulo ? b.rotulo + ' em ' : 'pagamento em '}${parcelasTxt(it.valores, b.primeiroVencimento, b.intervalo || 1)}, por transferência ou Pix${refConta};`;
    } else if (it.tipo === 'unica') {
      t = `pagamento em parcela única de ${money(it.v)}, com vencimento em ${dExt(b.data)}, por transferência ou Pix${refConta};`;
    } else if (it.tipo === 'dacao') {
      const bm = bemTxt(b);
      t = `dação em pagamento, nos termos do art. 356 do Código Civil, de ${bm.texto}, avaliados em ${money(it.v)}${precoUn(it.v, bm.unid, bm.rotuloUn)}${b.local ? `, atualmente armazenados em ${b.local}` : ''}. `
        + (b.dataEntrega ? `Os bens permanecerão em nome ${D.de} ${D.termo} até ${dExt(b.dataEntrega)}, quando serão entregues ${C.a} ${C.termo} (tradição)` : `A tradição dos bens ocorrerá ${ext ? 'na assinatura deste termo' : 'com a homologação deste acordo'}`)
        + `, correndo por conta ${b.despesas === 'credor' ? C.de + ' ' + C.termo : D.de + ' ' + D.termo} as despesas de armazenagem e os riscos de perda ou deterioração até a tradição`
        + `${b.tradicaoAntecipada ? `. ${cap(T(C))} ${V(C, 'poderá', 'poderão')} exigir a tradição antecipada a qualquer tempo, mediante simples comunicação` : ''}`
        + `${b.revenda !== false ? `. Feita a tradição, ${T(C)} ${V(C, 'poderá', 'poderão')} dispor livremente dos bens, inclusive revendê-los` : ''};`;
    } else if (it.tipo === 'compra') {
      const bm = bemTxt(b);
      t = `compra e venda, ${P(C)}, de ${bm.texto}, de propriedade ${D.de} ${D.termo}, pelo preço total de ${money(it.preco)}${precoUn(it.preco, bm.unid, bm.rotuloUn)}, `
        + (it.repasse > 0 ? `dos quais ${money(it.repasse)} serão repassados ${D.a} ${D.termo}${b.repasseData ? ` até ${dExt(b.repasseData)}` : ''}${contas.devedor ? ` (${contaTxt(contas.devedor)})` : ''} e ${money(it.abate)} ficarão retidos ${P(C)}, a título de pagamento, para abatimento da dívida`
          : `ficando o valor integralmente retido ${P(C)}, a título de pagamento, para abatimento da dívida`)
        + `. A tradição dos bens ocorrerá ${b.dataEntrega ? `até ${dExt(b.dataEntrega)}` : 'na assinatura deste termo'};`;
    }
    acordo += item(letras[li++], esc(t.replace(/;$/, li === plano.itens.length ? '.' : ';')));
  }
  if (d.desconto) {
    const v = plano.total - Math.round(plano.total * Number(d.desconto.percentual) / 100);
    acordo += sub(subn(), esc(`Se o pagamento integral for efetuado até ${dExt(d.desconto.ate)}, ${T(C)} ${V(C, 'concederá', 'concederão')} desconto de ${pctTxt(Number(d.desconto.percentual))} sobre o valor total, que passará a ser de ${money(v)}. Vencida essa data sem o pagamento, o desconto perde o efeito e o valor volta a ser o integral, a ser pago na forma do item anterior.`));
  }
  if (d.juros) {
    acordo += sub(subn(), esc(`Sobre o saldo parcelado incidirão juros de ${pctTxt(Number(d.juros.taxaMensal))} ao mês, com a finalidade exclusiva de recompor o saldo devedor${d.juros.atoCooperativo ? ', sem que isso descaracterize o ato cooperativo' : ''}.`));
  }
  html += acordo;

  /* ---- dados para pagamento ---- */
  if (N('contas')) {
    let c = cab('contas', 'Dos dados para pagamento', esc(`Os pagamentos serão realizados exclusivamente nas contas abaixo, sendo o comprovante suficiente para a prova do pagamento.`));
    let k = 0;
    if (precisaContaCredor) c += sub(`${N('contas')}.${++k}.`, esc(`Pagamentos ${C.a} ${C.termo}: ${contaTxt(contas.credor)}.`));
    if (hPaga) c += sub(`${N('contas')}.${++k}.`, esc(`Honorários advocatícios, em favor de ${benef.map((a) => a.nome).join(benef.length === 2 ? ' e ' : ', ')}: ${contaTxt(contas.advogado)}.`));
    html += c;
  }

  /* ---- honorários ---- */
  if (N('honorarios')) {
    let t;
    if (!hPaga) t = `Cada parte arcará com os honorários de seus respectivos advogados, nada mais tendo a reclamar a esse título.`;
    else {
      const valores = dividir(cents(h.valor), h.parcelas), quando = `em ${parcelasTxt(valores, h.primeiroVencimento)}`;
      const quem = benef.length > 1 ? 'dos advogados' : (benef[0] && benef[0].sexo === 'F' ? 'da advogada' : 'do advogado');
      if (h.modo === 'adicionais') t = `Além do valor ajustado na Cláusula ${N('acordo')}, ${T(D)} ${V(D, 'pagará', 'pagarão')}, a título de honorários advocatícios, ${money(cents(h.valor))}, ${quando}, por depósito ou transferência na conta ${quem} indicada na Cláusula ${N('contas')}.`;
      else if (h.modo === 'inclusos_repassados') t = `Do valor total ajustado na Cláusula ${N('acordo')}, ${money(cents(h.valor))} correspondem aos honorários advocatícios, que serão repassados ${P(C)} ${quem === 'dos advogados' ? 'aos advogados' : quem === 'da advogada' ? 'à advogada' : 'ao advogado'}, ${quando}, na conta indicada na Cláusula ${N('contas')}, mediante a emissão da respectiva nota fiscal, sem qualquer acréscimo para ${T(D)}.`;
      else t = `Do valor total ajustado na Cláusula ${N('acordo')}, ${money(cents(h.valor))} correspondem aos honorários advocatícios, que serão pagos ${P(D)} diretamente ${quem === 'dos advogados' ? 'aos advogados' : quem === 'da advogada' ? 'à advogada' : 'ao advogado'}, ${quando}, na conta indicada na Cláusula ${N('contas')}.`;
    }
    html += cab('honorarios', 'Dos honorários advocatícios', esc(t) + '');
  }
  if (N('quitacao')) html += cab('quitacao', 'Da quitação', esc(`Cumprido integralmente este acordo, ${T(C)} ${V(C, 'dará', 'darão')} ${D.a} ${D.termo} plena, geral e irrevogável quitação quanto ao ${objeto}, nada mais tendo a reclamar, a qualquer título, em relação a ele.`));
  if (N('restricoes')) html += cab('restricoes', 'Da baixa de restrições', esc(`Cumprido o acordo e compensados os pagamentos, ${T(C)} ${V(C, 'fornecerá', 'fornecerão')} ${D.a} ${D.termo}, em até ${cl.baixaDias || 5} (${extensoNumero(cl.baixaDias || 5)}) dias úteis, carta de anuência para a baixa de eventual protesto e de inscrições em cadastros de inadimplentes (SERASA, SPC e congêneres) relativas ao débito, ficando as providências e as custas dessa baixa por conta ${D.de} ${D.termo}.`));
  if (N('descumprimento')) {
    const p = Number(cl.multa && cl.multa.percentual != null ? cl.multa.percentual : 20);
    html += cab('descumprimento', 'Do descumprimento', esc(`O atraso no pagamento de qualquer parcela ou o descumprimento de qualquer obrigação deste acordo acarretará, independentemente de notificação ou interpelação, o vencimento antecipado de todas as obrigações vincendas e a incidência de multa de ${pctTxt(p)} sobre o saldo devedor (principal, juros, encargos e honorários), podendo ${T(C)} ${ext ? 'exigir, inclusive por execução, o valor remanescente' : 'requerer o prosseguimento do feito pelo valor remanescente'}, abatidos os pagamentos já feitos.`));
  }
  if (N('titulo')) html += cab('titulo', 'Do título executivo', esc(`Este termo, assinado pelas partes e por duas testemunhas, constitui título executivo extrajudicial, nos termos do art. 784, III, do Código de Processo Civil, apto a embasar a execução do valor acordado em caso de descumprimento.`));
  if (N('custas')) {
    const resp = cl.custasResponsavel === 'credor' ? `${T(C)}` : (cl.custasResponsavel === 'metade' ? 'ambas as partes, em partes iguais' : `${T(D)}`);
    html += cab('custas', 'Das custas', esc(d.fase === 'conhecimento'
      ? `As partes requerem a dispensa do pagamento das custas processuais remanescentes, nos termos do art. 90, § 3.º, do Código de Processo Civil, por se tratar de transação anterior à sentença. Não sendo acolhido o pedido, as custas finais ficarão a cargo de ${resp}.`
      : `As custas finais, se houver, ficarão a cargo de ${resp}.`));
  }
  if (N('renuncia')) html += cab('renuncia', 'Da renúncia', esc(`As partes renunciam ao prazo para recorrer da sentença homologatória e ${T(D)} ${V(D, 'desiste', 'desistem')} de qualquer defesa, impugnação ou embargo quanto ao débito ora acordado, ressalvado o cumprimento do que foi pactuado.`));
  (d.especificas || []).forEach((e, k) => {
    const par = String(e.texto || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
    html += B.clausula(N('esp' + k), `${e.titulo ? `<b>${esc(e.titulo.replace(/\.$/, ''))}.</b> ` : ''}${esc(par[0] || '')}`) + par.slice(1).map((x) => `<p class="par" style="margin-left:18pt">${esc(x)}</p>`).join('');
  });

  if (N('foro')) {
    const foro = String(d.foro || '').trim().replace(/^comarca\s+d[aeo]s?\s+/i, '') || String(d.local || '').trim();
    html += cab('foro', 'Do foro', esc(`Fica eleito o foro da Comarca de ${foro}, para dirimir quaisquer questões decorrentes deste termo, com renúncia a qualquer outro, por mais privilegiado que seja.`));
  }

  /* ---- pedido (judicial) ou fecho (extrajudicial) ---- */
  const cumpre = d.fase !== 'conhecimento';
  const pedido = d.pedido === 'extinguir'
    ? `Diante do exposto, as partes requerem a Vossa Excelência a homologação deste acordo, por sentença, nos termos do art. 487, III, “b”, do Código de Processo Civil, com a extinção do processo com resolução do mérito, ficando o acordo como título executivo judicial para o caso de descumprimento.`
    : `Diante do exposto, as partes requerem a Vossa Excelência a homologação deste acordo, por sentença, nos termos do art. 487, III, “b”, do Código de Processo Civil, e a suspensão do feito, nos termos do ${cumpre ? 'art. 922' : 'art. 313, II'} do mesmo Código, até o integral cumprimento do acordado, ficando ${T(C)} incumbid${C.plural ? (C.fem ? 'as' : 'os') : (C.fem ? 'a' : 'o')} de comunicar nos autos o cumprimento ou o descumprimento, para as providências cabíveis.`;
  html += ext ? B.par(esc('E, por estarem justas e acordadas, as partes firmam o presente termo, em duas vias de igual teor, na presença das duas testemunhas abaixo.'), { antes: 6 })
    : B.par(esc(pedido), { antes: 6 }) + B.par(esc('Nestes termos, pedem deferimento.'));

  /* ---- assinaturas ---- */
  const sub1 = (a) => `OAB/${a.oab.uf} n.º ${a.oab.numero}`;
  const rotAdv = d.advogados.map((a) => ({ nome: a.nome, sub: sub1(a) }));
  if (d.advogadoContrario) rotAdv.push({ nome: d.advogadoContrario.nome, sub: sub1(d.advogadoContrario) });
  const rotPartes = [];
  for (const [L, ps] of [[C, d.credores], [D, d.devedores]]) for (const p of ps) rotPartes.push({ nome: p.nome, sub: `${termoDe(L === C ? tc : td, p)}${p.tipo === 'pj' ? ', por seu representante legal' : ''}` });
  const rotTest = (d.testemunhas || []).map((t) => ({ nome: t.nome, sub: `Testemunha · CPF n.º ${t.cpf}` }));
  const rot = ext ? rotPartes.concat(rotTest, rotAdv) : rotAdv.concat(rotPartes);   // extrajudicial: partes, testemunhas, advogados; judicial: advogados, partes (como sempre)
  html += B.vazio({ antes: 6, depois: 6 }) + B.assinatura(rot, d.local, dataExtenso(d.data));
  return html;

  function listaPartes(L, nm) {   // "A", "A e B", "A, B e C"
    const ns = L.pessoas.map((p) => nm(p.nome));
    return ns.length < 2 ? ns.join('') : ns.slice(0, -1).join(esc(', ')) + esc(' e ') + ns[ns.length - 1];
  }
}

/* ---------- validação ---------- */
const txt = (s, max = 300) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const opc = (s, max = 300) => s == null || s === '' || (typeof s === 'string' && s.length <= max);
const SEX = (s) => s === 'M' || s === 'F';
const valorOk = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 1e9;
const parteOk = (p, rot) => (p && typeof p === 'object' && txt(p.nome, 160) && SEX(p.sexo) && opc(p.cpf, 20) && opc(p.cnpj, 20)) ? null : `Faltam dados de ${rot} (nome e sexo; o CPF ou CNPJ é opcional).`;
const advOk = (a, rot) => (a && typeof a === 'object' && txt(a.nome, 120) && SEX(a.sexo) && a.oab && txt(a.oab.uf, 2) && txt(a.oab.numero, 12)) ? null : `Faltam dados de ${rot} (nome, sexo e OAB).`;
const contaOk = (c, rot) => {
  if (!contaPreenchida(c)) return `Informe a conta de ${rot} (banco, conta e agência, ou a chave Pix).`;
  for (const k of ['banco', 'agencia', 'conta', 'pix', 'titular', 'doc']) if (!opc(c[k], 120)) return `O campo ${k} da conta de ${rot} é longo demais.`;
  return null;
};
function blocoOk(b, n) {
  const r = `no pagamento ${n}`;
  if (!b || typeof b !== 'object') return `Confira o pagamento ${n}.`;
  const dtOk = (x, rot, obrig = true) => (!x && !obrig) || dataOk(x) ? null : `Informe a data ${rot} ${r}.`;
  if (b.tipo === 'entrada') {
    if (!valorOk(b.valor)) return `Informe o valor da entrada (pagamento ${n}).`;
    if (!MEIOS_ENTRADA.includes(b.meio)) return `Escolha como a entrada será paga (pagamento ${n}).`;
    const e = dtOk(b.data, 'da entrada', b.meio === 'pix'); if (e) return e;
    if (b.subsidiaria && !dataOk(b.subsidiariaData)) return `Informe até quando ${'o devedor paga diretamente'} se o valor não for liberado (pagamento ${n}).`;
    return null;
  }
  if (b.tipo === 'parcelas') {
    if (!Number.isInteger(b.quantidade) || b.quantidade < 1 || b.quantidade > 120) return `A quantidade de parcelas do pagamento ${n} deve ser de 1 a 120.`;
    if (!valorOk(b.valorTotal != null ? b.valorTotal : b.valor)) return `Informe o valor das parcelas (pagamento ${n}).`;
    if (!dataOk(b.primeiroVencimento)) return `Informe o primeiro vencimento (pagamento ${n}).`;
    if (b.intervalo != null && !(Number.isInteger(b.intervalo) && b.intervalo >= 1 && b.intervalo <= 12)) return `O intervalo entre as parcelas deve ser de 1 a 12 meses (pagamento ${n}).`;
    if (!opc(b.rotulo, 60)) return `O título do pagamento ${n} é longo demais.`;
    return null;
  }
  if (b.tipo === 'unica') return valorOk(b.valor) ? (dataOk(b.data) ? null : `Informe a data do pagamento ${n}.`) : `Informe o valor do pagamento ${n}.`;
  if (b.tipo === 'dacao' || b.tipo === 'compra') {
    if (!txt(b.bem, 200)) return `Descreva o bem do pagamento ${n}.`;
    if (!(typeof b.quantidade === 'number' && b.quantidade > 0 && b.quantidade < 1e9)) return `Informe a quantidade do bem (pagamento ${n}).`;
    if (!UNIDADES[b.unidade]) return `Escolha a unidade do bem (pagamento ${n}).`;
    if (!valorOk(b.valor)) return `Informe o valor do bem (pagamento ${n}).`;
    if (!opc(b.local, 200)) return `O local do bem é longo demais (pagamento ${n}).`;
    if (b.dataEntrega && !dataOk(b.dataEntrega)) return `A data de entrega do bem é inválida (pagamento ${n}).`;
    if (b.tipo === 'compra') {
      if (b.repasseValor != null && !(typeof b.repasseValor === 'number' && b.repasseValor >= 0 && cents(b.repasseValor) < cents(b.valor))) return `O valor repassado deve ser menor que o preço (pagamento ${n}).`;
      if (b.repasseValor > 0 && b.repasseData && !dataOk(b.repasseData)) return `A data do repasse é inválida (pagamento ${n}).`;
    }
    return null;
  }
  return `Tipo de pagamento desconhecido (pagamento ${n}).`;
}
export function validarAcordo(d) {
  if (d.tipo != null && !TIPOS.includes(d.tipo)) return 'Escolha se o termo é judicial ou extrajudicial.';
  const ext = d.tipo === 'extrajudicial';
  if (!ext && !FASES.includes(d.fase)) return 'Escolha a fase do processo (conhecimento, cumprimento de sentença ou execução).';
  if (!ext && !txt(d.autos, 60)) return 'Informe o número dos autos.';
  if (!ext && !opc(d.juizo, 200)) return 'O endereçamento ao juízo é longo demais.';
  if (!PARES[d.termos]) return 'Escolha o tratamento das partes (Exequente/Executado, Autor/Réu, Requerente/Requerido ou Credor/Devedor).';
  if (d.nossoLado !== 'credor' && d.nossoLado !== 'devedor') return 'Diga se o cliente é o credor ou o devedor.';
  for (const [lista, rot] of [[d.credores, 'credor'], [d.devedores, 'devedor']]) {
    if (!Array.isArray(lista) || lista.length < 1 || lista.length > 4) return `Informe de um a quatro ${rot === 'credor' ? 'credores' : 'devedores'}.`;
    for (const p of lista) {
      const e = parteOk(p, `${p && p.nome ? p.nome : 'um ' + rot}`); if (e) return e;
      if (ext && !txt(p.tipo === 'pj' ? p.cnpj : p.cpf, 20)) return `Informe o ${p.tipo === 'pj' ? 'CNPJ' : 'CPF'} de ${p.nome}: no termo extrajudicial as partes são identificadas por ele.`;
    }
  }
  if (!Array.isArray(d.advogados) || d.advogados.length < 1 || d.advogados.length > 4) return 'Escolha de um a quatro advogados que assinam.';
  for (const a of d.advogados) { const e = advOk(a, `o advogado ${a && a.nome ? a.nome : ''}`.trim()); if (e) return e; }
  if (d.advogadoContrario) { const e = advOk(d.advogadoContrario, 'o advogado da outra parte'); if (e) return e; }
  if (ext) {
    if (!opc(d.foro, 120)) return 'O foro é longo demais.';
    if (!opc(d.objeto, 300)) return 'A descrição do que se trata é longa demais.';
    const ts = d.testemunhas;
    if (!Array.isArray(ts) || ts.length !== 2 || ts.some((t) => !t || typeof t !== 'object' || !txt(t.nome, 120) || !txt(t.cpf, 20))) return 'Informe as duas testemunhas (nome e CPF).';
  }
  if (!valorOk(d.total)) return 'Informe o valor total do acordo.';
  if (!Array.isArray(d.blocos) || d.blocos.length < 1 || d.blocos.length > 8) return 'Informe de um a oito pagamentos.';
  for (let k = 0; k < d.blocos.length; k++) { if (ext && d.blocos[k] && d.blocos[k].tipo === 'entrada' && d.blocos[k].meio !== 'pix') return `No termo extrajudicial a entrada só pode ser paga por Pix ou transferência (pagamento ${k + 1}).`; const e = blocoOk(d.blocos[k], k + 1); if (e) return e; }
  const pl = planoPagamento(d);
  if (pl.dif !== 0) return `A soma dos pagamentos (${brl(pl.soma / 100)}) não fecha com o valor total do acordo (${brl(pl.total / 100)}): ${pl.dif > 0 ? 'faltam' : 'sobram'} ${brl(Math.abs(pl.dif) / 100)}. Ajuste os valores ou marque para ajustar na última parcela.`;
  if (d.desconto != null && !(typeof d.desconto === 'object' && Number(d.desconto.percentual) > 0 && Number(d.desconto.percentual) < 100 && dataOk(d.desconto.ate))) return 'Confira o desconto (percentual entre 0 e 100 e a data limite).';
  if (d.juros != null && !(typeof d.juros === 'object' && Number(d.juros.taxaMensal) > 0 && Number(d.juros.taxaMensal) <= 20)) return 'Confira os juros (taxa ao mês entre 0 e 20%).';
  const h = d.honorarios; if (!h || !MODOS_HONORARIOS.includes(h.modo)) return 'Escolha como ficam os honorários.';
  const contas = d.contas || {};
  if (h.modo !== 'sem') {
    if (!valorOk(h.valor)) return 'Informe o valor dos honorários.';
    if (h.modo !== 'adicionais' && cents(h.valor) >= pl.total) return 'Os honorários inclusos devem ser menores que o valor total do acordo.';
    if (!Number.isInteger(h.parcelas) || h.parcelas < 1 || h.parcelas > 60) return 'Os honorários podem ser pagos em 1 a 60 parcelas (1 = parcela única).';
    if (!dataOk(h.primeiroVencimento)) return 'Informe o vencimento dos honorários (ou da primeira parcela).';
    const benef = d.nossoLado === 'credor' ? d.advogados : (d.advogadoContrario ? [d.advogadoContrario] : []);
    if (!benef.length) return 'Informe o advogado da outra parte, que recebe os honorários.';
    const e = contaOk(contas.advogado, 'honorários'); if (e) return e;
  }
  if (pl.itens.some((i) => (i.tipo === 'entrada' && (i.b.meio === 'pix' || i.b.subsidiaria)) || i.tipo === 'parcelas' || i.tipo === 'unica')) { const e = contaOk(contas.credor, 'quem recebe o acordo'); if (e) return e; }
  if (contas.devedor != null && typeof contas.devedor !== 'object') return 'Confira a conta de quem recebe o repasse.';
  const cl = d.clausulas || {};
  if (cl.multa && cl.multa.ativa !== false && cl.multa.percentual != null && !(Number(cl.multa.percentual) > 0 && Number(cl.multa.percentual) <= 100)) return 'A multa deve ser de 1 a 100%.';
  if (cl.baixaDias != null && !(Number.isInteger(cl.baixaDias) && cl.baixaDias >= 1 && cl.baixaDias <= 60)) return 'O prazo para a baixa de restrições deve ser de 1 a 60 dias.';
  if (cl.custasResponsavel != null && !['devedor', 'credor', 'metade'].includes(cl.custasResponsavel)) return 'Escolha quem paga as custas.';
  if (!ext && d.pedido !== 'suspender' && d.pedido !== 'extinguir') return 'Escolha o pedido final (suspender até o cumprimento ou extinguir o processo).';
  if (d.especificas != null) {
    if (!Array.isArray(d.especificas) || d.especificas.length > 8) return 'Use no máximo oito disposições específicas.';
    for (const e of d.especificas) if (!e || !txt(e.texto, 1900) || !opc(e.titulo, 100)) return 'Cada disposição específica precisa de um texto (até 1.900 letras) e, se quiser, um título curto.';
  }
  return null;
}
