// Modelos (portado de docs/poc-minutas/modelos.mjs): cada um recebe os dados do atendimento/cliente e devolve o miolo (HTML) com os estilos do escritório.
import { B, nome, nomeSL, esc, b, i, l, dataExtenso } from './base.js';
import { partesTexto, assinantes, ehPJ, qualPJ, partesLeves } from './partes.js';
import { extensoMoeda, extensoNumero, brl } from './extenso.js';
import { montarAcordo } from './acordo.js';

const fem = (p) => p.sexo === 'F';
const art = (p, m, f) => (fem(p) ? f : m);
const qualifica = (p) => `${nome(p.nome)}${l(`, ${[p.nacionalidade, p.estadoCivil, p.profissao].filter(Boolean).join(', ')}${p.rg ? `, portador${art(p, '', 'a')} do RG com o n.º ${p.rg}` : ''}, inscrit${art(p, 'o', 'a')} no CPF sob o n.º ${p.cpf}`)}`;

// Outorgantes (1 ou mais): "ambos/ambas residentes…" quando houver mais de um
function outorgantesTexto(ps, endereco) { return partesTexto(ps, endereco, { nome, txt: l }); }   // pessoa física ou jurídica (src/minutas/partes.js)

export function outorgado(a) { // advogado + sociedade (dados vêm do cadastro do advogado)
  return nome(a.nome) + esc(`, ${a.nacionalidade}, ${a.estadoCivil}, advogado${a.sexo === 'F' ? 'a' : ''}${a.oabTxt}, com escritório profissional situado na ${a.escritorio}, sócio proprietário ${a.sociedadeTxt} `) + nome(a.sociedade) + esc(`, pessoa jurídica de direito privado, CNPJ ${a.cnpj}, ${a.sedeTxt} ${a.sede}${a.fim}`);
}

// Texto PADRONIZADO (corrige as divergências dos modelos antigos: "devidamente inscrito", OAB-GO × OAB/GO, pessoa jurídica × empresa, nº × n.º, com sede × sediada)
export function outorgadoPadrao(a, fim) {
  const o = a.sexo === 'F' ? 'a' : 'o';
  if (!a.sociedade) return nome(a.nome) + esc(`, ${a.nacionalidade}, ${a.estadoCivil}, advogad${o} inscrit${o} na OAB/${a.oab.uf} n.º ${a.oab.numero}, com escritório profissional situado na ${a.escritorio}${fim}`);   // sem sociedade: o texto não fala em sócio
  return nome(a.nome) + esc(`, ${a.nacionalidade}, ${a.estadoCivil}, advogad${o} inscrit${o} na OAB/${a.oab.uf} n.º ${a.oab.numero}, com escritório profissional situado na ${a.escritorio}, sóci${o} proprietári${o} da pessoa jurídica `) + nome(a.sociedade.nome) + esc(`, pessoa jurídica de direito privado, inscrita no CNPJ sob o n.º ${a.sociedade.cnpj}, com sede na ${a.sociedade.sede}${fim}`);
}
const listaOutorgados = (d) => d.outorgados.map((a, k) => B.clausula(k + 1, d.legado ? outorgado(a) : outorgadoPadrao(a, k === d.outorgados.length - 1 ? '.' : ';'))).join('');
// "O Outorgante" / "A Outorgante" / "Os Outorgantes" / "As Outorgantes"
const tratamento = (ps) => { const plural = ps.length > 1; const todasF = ps.every(fem); return { plural, art: plural ? (todasF ? 'As' : 'Os') : (todasF ? 'A' : 'O'), artMin: plural ? (todasF ? 'das' : 'dos') : (todasF ? 'da' : 'do'), substantivo: plural ? 'Outorgantes' : 'Outorgante' }; };

function poderesVistas(ps, autos) {
  const t = tratamento(ps);
  return `${esc(`${t.art} ${t.substantivo} ${t.plural ? 'nomeiam e constituem' : 'nomeia e constitui'} como seus procuradores os advogados acima qualificados, conferindo-lhes poderes específicos e limitados, `)}<b>${esc(`exclusivamente para o fim de obter vistas dos autos n.º ${autos}`)}</b>${esc(`, em qualquer instância ou tribunal, inclusive para solicitar cópias e certidões, físicos ou eletrônicos. Fica expressamente vedado aos procuradores ora constituídos praticar quaisquer outros atos processuais, inclusive os que impliquem manifestação de vontade, reconhecimento, ciência, requerimentos, juntada de documentos ou comparecimento voluntário ${t.artMin} ${t.substantivo} nos autos, seja judicial ou extrajudicialmente, não se admitindo qualquer interpretação extensiva ou analógica deste mandato.`)}`;
}

/* Declaração de hipossuficiência de pessoa jurídica: a declarante é a empresa, por seus representantes (texto sugerido; o advogado revisa antes de usar) */
function declaracaoPJ(d) {
  const p = d.declarante, a = art(p, 'o', 'a'), reps = p.representantes || [];
  const ass = reps.map((r) => `<p class="ass" style="height:${1.3301 * 11}pt;margin-top:${1.3301 * 11}pt"><i></i></p><p class="ass">${esc(r.nome)}</p><p class="ass" style="font-weight:400;font-size:9pt;letter-spacing:0">${esc(`${r.cargo} da ${p.nome}`)}</p>`).join('');
  return B.titulo('DECLARAÇÃO DE HIPOSSUFICIÊNCIA', { tam: 11, antes: 12 }) +
    B.secao('Declarante', 11) + B.par(qualPJ(p, { nome, txt: esc }) + esc('.')) +
    B.secao('Declaração', 11) +
    B.txt(`<b>DECLARA</b>${esc(`, para todos os fins de direito e sob as penas da lei, que ${a === 'a' ? 'a declarante' : 'o declarante'} não possui condições de arcar com as despesas inerentes ao presente processo sem comprometer a continuidade das suas atividades, necessitando, portanto, da Gratuidade da Justiça, nos termos do Art. 98 e seguintes, do Código de Processo Civil. Requer, ainda, que o benefício abranja a todos os atos do processo.`)}`) +
    B.vazio() + `<p class="hy L" style="text-align:right">${esc(d.local)}, ${esc(dataExtenso(d.data))}.</p>` + B.vazio() + ass;
}

export const modelos = {
  declaracao(d) {
    if (ehPJ(d.declarante)) return declaracaoPJ(d);
    const o = art(d.declarante, 'o', 'a');
    return B.titulo('DECLARAÇÃO DE HIPOSSUFICIÊNCIA', { tam: 11, antes: 12 }) +
      B.secao('Declarante', 11) +
      B.par(nome(d.declarante.nome) + esc(`, ${[d.declarante.nacionalidade, d.declarante.estadoCivil, d.declarante.profissao].filter(Boolean).join(', ')}${d.declarante.rg ? `, portador${art(d.declarante, '', 'a')} do RG com o n.º ${d.declarante.rg}` : ''}, inscrit${o} no CPF sob o n.º ${d.declarante.cpf}, residente e domiciliad${o} na ${d.endereco}`)) +
      B.secao('Declaração', 11) +
      B.txt(`<b>DECLARO</b>${esc(', para todos os fins de direito e sob as penas da lei, que não tenho condições de arcar com as despesas inerentes ao presente processo, sem prejuízo do meu sustento e de minha família, necessitando, portanto, da Gratuidade da Justiça, nos termos do Art. 98 e seguintes, do Código de Processo Civil. Requeiro, ainda, que o benefício abranja a todos os atos do processo.')}`) +
      B.vazio() + `<p class="hy L" style="text-align:right">${esc(d.local)}, ${esc(dataExtenso(d.data))}.</p>` + B.vazio() + B.vazio() + B.vazio() + B.vazio() +
      `<p class="ass" style="height:${1.3301 * 11}pt"><i></i></p><p class="ass">Declarante</p>`;
  },

  procuracao(d) {
    const tr = tratamento(d.outorgantes);
    const plural = tr.plural && !d.rotuloSingular; // rotuloSingular: só para reproduzir o modelo antigo nos testes
    const ref = d.rotuloSingular ? ['O Outorgante constitui', 'Outorgante'] : [`${tr.art} ${tr.substantivo} ${plural ? 'constituem' : 'constitui'}`, tr.substantivo];
    return B.titulo('PROCURAÇÃO') +
      B.secao(ref[1]) + B.par(outorgantesTexto(d.outorgantes, d.endereco), { L: true }) +
      B.secao('Outorgados') + listaOutorgados(d) +
      (d.objeto ? B.secao('Objeto') + B.par(esc(`O presente mandato é outorgado para a atuação em: ${d.objeto}.`)) : '') +
      B.secao('Poderes') + B.par(esc(`${ref[0]} os Outorgados seus procuradores, conferindo-lhes poderes plenos e gerais:`)) +
      d.poderes.map((t) => B.check(t)).join('') +
      (d.especial ? B.par(esc(d.especial), { antes: 12 }) : '') + B.vazio({ antes: 12, depois: 12 }) +
      B.assinatura(d.rotuloAssinatura ? [d.rotuloAssinatura] : assinantes(d.outorgantes), d.local, dataExtenso(d.data));
  },

  // Procuração para vistas dos autos: poderes específicos e limitados
  vistas(d) {
    const tr = tratamento(d.outorgantes);
    const outorgante = partesTexto(d.outorgantes, d.endereco, { nome: nomeSL, txt: esc });
    return B.titulo('PROCURAÇÃO') +
      B.secao(d.rotuloSingular ? 'Outorgante' : tr.substantivo) + B.par(outorgante) +
      B.secao('Outorgados') + listaOutorgados(d) +
      B.secao('Poderes') + B.par(d.poderesHtml ?? poderesVistas(d.outorgantes, d.autos)) +
      B.vazio({ antes: 12, depois: 12 }) + B.vazio({ antes: 12, depois: 12 }) +
      B.assinatura(d.rotuloAssinatura ? [d.rotuloAssinatura] : assinantes(d.outorgantes), d.local, dataExtenso(d.data));
  },

  // ---------- documentos simples ----------
  // Recibo de honorários: o advogado (ou a sociedade dele) declara ter recebido um valor e dá quitação dele
  recibo(d) {
    const a = d.advogado, o = a.sexo === 'F' ? 'a' : 'o', ps = d.pagadores, pl = ps.length > 1, E = { nome, txt: esc };
    const FORMAS = { pix: 'via PIX', cartao: 'por meio de cartão', boleto: 'mediante boleto bancário', dinheiro: 'em espécie', transferencia: 'por transferência bancária' };
    const quem = nome(a.nome) + esc(`, advogad${o} inscrit${o} na OAB/${a.oab.uf} n.º ${a.oab.numero}`) + (a.sociedade ? esc(', sóci' + o + ' proprietári' + o + ' da pessoa jurídica ') + nome(a.sociedade.nome) + esc(`, inscrita no CNPJ sob o n.º ${a.sociedade.cnpj}`) : '');
    const todasF = ps.every((x) => ehPJ(x) ? x.sexo !== 'M' : x.sexo === 'F');
    const de = pl ? (todasF ? 'das pagadoras acima identificadas' : 'dos pagadores acima identificados') : (todasF ? 'da pagadora acima identificada' : 'do pagador acima identificado');
    const pago = (d.dataPagamento ? ` no dia ${dataExtenso(new Date(d.dataPagamento + 'T12:00:00Z'))}` : '');
    return B.titulo('RECIBO DE HONORÁRIOS ADVOCATÍCIOS', { tam: 11, antes: 12 }) +
      B.secao('Valor', 11) + B.par(`<b>${esc(brl(d.valor))}</b>${esc(` (${extensoMoeda(d.valor)})`)}`) +
      B.secao('Recebedor', 11) + B.par(quem + esc('.')) +
      B.secao(pl ? 'Pagadores' : 'Pagador', 11) + B.par(partesLeves(ps, E) + esc('.')) +
      B.secao('Recibo', 11) +
      B.txt(`<b>RECEBI</b>${esc(` ${de} a quantia de ${brl(d.valor)} (${extensoMoeda(d.valor)}), ${FORMAS[d.forma]}${pago}, referente a ${d.referencia}. Pelo que firmo o presente, dando plena, geral e irrevogável quitação da quantia recebida, nada mais tendo a reclamar quanto a ela.`)}`) +
      B.vazio() + `<p class="hy L" style="text-align:right">${esc(d.local)}, ${esc(dataExtenso(d.data))}.</p>` + B.vazio() + B.vazio() +
      `<p class="ass" style="height:${1.3301 * 11}pt"><i></i></p><p class="ass">${esc(a.nome)}</p><p class="ass" style="font-weight:400;font-size:9pt;letter-spacing:0">${esc(`OAB/${a.oab.uf} n.º ${a.oab.numero}`)}</p>`;
  },

  // Substabelecimento, com ou sem reserva de poderes
  substabelecimento(d) {
    const sc = d.substabelecentes, sd = d.substabelecidos, cl = d.cliente, plc = sc.length > 1, pld = sd.length > 1, com = d.reserva !== 'sem';
    const lista = (as) => as.map((x, k) => B.clausula(k + 1, outorgadoPadrao(x, k === as.length - 1 ? '.' : ';'))).join('');
    const cli = partesLeves([cl], { nome, txt: esc });
    const da = ehPJ(cl) || cl.sexo === 'F' ? 'da' : 'do';
    const autos = d.autos ? `, para atuar nos autos n.º ${d.autos}` : '';
    const reserva = com ? 'COM reserva de iguais poderes' : 'SEM reserva de poderes';
    const efeito = com
      ? `${plc ? 'Os Substabelecentes continuam' : (sc[0].sexo === 'F' ? 'A Substabelecente continua' : 'O Substabelecente continua')} a exercê-los concorrentemente com ${pld ? 'os Substabelecidos' : (sd[0].sexo === 'F' ? 'a Substabelecida' : 'o Substabelecido')}.`
      : `${plc ? 'Os Substabelecentes ficam exonerados' : (sc[0].sexo === 'F' ? 'A Substabelecente fica exonerada' : 'O Substabelecente fica exonerado')} do encargo a partir desta data, ressalvados os atos já praticados.`;
    const sdMasc = pld ? (sd.every((x) => x.sexo === 'F') ? 'às Substabelecidas' : 'aos Substabelecidos') : (sd[0].sexo === 'F' ? 'à Substabelecida' : 'ao Substabelecido');
    const verbo = plc ? 'substabelecem' : 'substabelece';
    const ass = sc.map((a) => ({ nome: a.nome, sub: `OAB/${a.oab.uf} n.º ${a.oab.numero}` }));
    return B.titulo('SUBSTABELECIMENTO') +
      B.secao(plc ? 'Substabelecentes' : 'Substabelecente') + lista(sc) +
      B.secao(pld ? 'Substabelecidos' : 'Substabelecido') + lista(sd) +
      B.secao('Substabelecimento') +
      B.txt(`${esc(`${plc ? 'Os Substabelecentes' : (sc[0].sexo === 'F' ? 'A Substabelecente' : 'O Substabelecente')}, na qualidade de procurador${plc ? (sc.every((x) => x.sexo === 'F') ? 'as' : 'es') : (sc[0].sexo === 'F' ? 'a' : '')} ${da} `)}${cli}${esc(`, nos termos da procuração outorgada ${plc ? 'a eles' : (sc[0].sexo === 'F' ? 'a ela' : 'a ele')}, `)}<b>${esc(verbo.toUpperCase())}</b>${esc(`, ${reserva}, ${sdMasc} os poderes que lhe${pld ? 's' : ''} foram conferidos${autos}. ${efeito}`)}`) +
      (d.observacao ? B.par(esc(d.observacao), { antes: 6 }) : '') +
      B.vazio({ antes: 12, depois: 12 }) +
      B.assinatura(ass, d.local, dataExtenso(d.data));
  },

  // Declaração de residência (Lei 7.115/83): pessoa física
  residencia(d) {
    const p = d.declarante, o = art(p, 'o', 'a');
    return B.titulo('DECLARAÇÃO DE RESIDÊNCIA', { tam: 11, antes: 12 }) +
      B.secao('Declarante', 11) +
      B.par(nome(p.nome) + esc(`, ${[p.nacionalidade, p.estadoCivil, p.profissao].filter(Boolean).join(', ')}${p.rg ? `, portador${art(p, '', 'a')} do RG com o n.º ${p.rg}` : ''}, inscrit${o} no CPF sob o n.º ${p.cpf}.`)) +
      B.secao('Declaração', 11) +
      B.txt(`<b>DECLARO</b>${esc(`, para os devidos fins e sob as penas da lei, nos termos da Lei n.º 7.115/83, que resido e sou domiciliad${o} na ${d.endereco}.`)}`) +
      (d.comprovanteDe ? B.txt(esc(`Declaro, ainda, que o comprovante de residência apresentado encontra-se em nome de ${d.comprovanteDe}, razão pela qual faço a presente declaração.`)) : '') +
      B.txt(esc('Declaro estar ciente de que a falsidade desta declaração configura crime previsto no art. 299 do Código Penal.')) +
      B.vazio() + `<p class="hy L" style="text-align:right">${esc(d.local)}, ${esc(dataExtenso(d.data))}.</p>` + B.vazio() + B.vazio() + B.vazio() +
      `<p class="ass" style="height:${1.3301 * 11}pt"><i></i></p><p class="ass">Declarante</p>`;
  },

  // Notificação extrajudicial simples: o cliente, por seu advogado, notifica uma pessoa a fazer algo no prazo
  notificacao(d) {
    const ps = d.notificantes, plN = ps.length > 1, ad = d.advogados, plA = ad.length > 1, n = d.notificado;
    const paras = (t) => String(t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => B.txt(esc(x))).join('');
    const advTxt = ad.map((a) => nome(a.nome) + esc(`, advogad${a.sexo === 'F' ? 'a' : 'o'} inscrit${a.sexo === 'F' ? 'a' : 'o'} na OAB/${a.oab.uf} n.º ${a.oab.numero}`)).join(esc(plA ? '; ' : ''));
    const femP = (x) => (ehPJ(x) ? x.sexo !== 'M' : x.sexo === 'F'), todasFN = ps.every(femP), femN = femP(ps[0]);
    const prazo = Number(d.prazo);
    const cons = d.consequencia || 'Decorrido o prazo sem o atendimento do que aqui se exige, serão adotadas as medidas judiciais cabíveis, independentemente de nova comunicação, com a cobrança das custas, dos honorários advocatícios e das demais cominações legais.';
    const ass = ad.map((a) => ({ nome: a.nome, sub: `OAB/${a.oab.uf} n.º ${a.oab.numero}` }));
    return B.titulo('NOTIFICAÇÃO EXTRAJUDICIAL', { tam: 11, antes: 12 }) +
      B.secao(plN ? 'Notificantes' : 'Notificante', 11) + B.par(partesLeves(ps, { nome, txt: esc }) + esc(`, ${plN ? (todasFN ? 'neste ato representadas' : 'neste ato representados') : (femN ? 'neste ato representada' : 'neste ato representado')} por ${plA ? 'seus advogados' : 'seu advogado'} `) + advTxt + esc('.')) +
      B.secao('Notificado', 11) + B.par(nome(n.nome) + esc(`${n.documento ? `, inscrito no CPF/CNPJ sob o n.º ${n.documento}` : ''}, com endereço na ${n.endereco}.`)) +
      B.secao('Assunto', 11) + B.par(esc(d.assunto)) +
      B.secao('Dos fatos', 11) + paras(d.fatos) +
      B.secao('Da providência exigida', 11) +
      B.txt(esc(`Diante do exposto, ${plN ? (ps.every((x) => ehPJ(x) ? x.sexo !== 'M' : x.sexo === 'F') ? 'as Notificantes' : 'os Notificantes') : (ehPJ(ps[0]) ? (ps[0].sexo === 'M' ? 'o Notificante' : 'a Notificante') : (ps[0].sexo === 'F' ? 'a Notificante' : 'o Notificante'))} `) + `<b>${esc(plN ? 'NOTIFICAM' : 'NOTIFICA')}</b>` + esc(` ${n.sexo === 'F' ? 'a Notificada' : 'o Notificado'} para, no prazo de ${String(prazo).padStart(2, '0')} (${extensoNumero(prazo)}) dias, contados do recebimento desta, ${String(d.exigencia).replace(/^\s*[,;:.]+\s*/, '').replace(/[.;\s]+$/, '')}.`)) +
      B.txt(esc(cons)) +
      (d.via ? B.txt(esc(`Esta notificação é encaminhada ${d.via}.`)) : '') +
      B.vazio({ antes: 6, depois: 6 }) +
      B.assinatura(ass, d.local, dataExtenso(d.data)) +
      B.vazio({ antes: 6, depois: 0 }) + `<p class="par" style="font-size:9.5pt;margin-top:6pt;text-align:left">${esc('Ciente em ____/____/________.')}<br>${esc('Assinatura d' + (n.sexo === 'F' ? 'a notificada' : 'o notificado') + ': ______________________________')}</p>`;
  },
  acordo(d) { return montarAcordo(d); },
};
