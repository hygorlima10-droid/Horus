// Modelos (portado de docs/poc-minutas/modelos.mjs): cada um recebe os dados do atendimento/cliente e devolve o miolo (HTML) com os estilos do escritório.
import { B, nome, nomeSL, esc, b, i, l, dataExtenso } from './base.js';
import { partesTexto, assinantes, ehPJ, qualPJ } from './partes.js';

const fem = (p) => p.sexo === 'F';
const art = (p, m, f) => (fem(p) ? f : m);
const qualifica = (p) => `${nome(p.nome)}${l(`, ${[p.nacionalidade, p.estadoCivil, p.profissao].filter(Boolean).join(', ')}, portador${art(p, '', 'a')} do RG com o n.º ${p.rg}, inscrit${art(p, 'o', 'a')} no CPF sob o n.º ${p.cpf}`)}`;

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
      B.par(nome(d.declarante.nome) + esc(`, ${[d.declarante.nacionalidade, d.declarante.estadoCivil, d.declarante.profissao].filter(Boolean).join(', ')}, portador${art(d.declarante, '', 'a')} do RG com o n.º ${d.declarante.rg}, inscrit${o} no CPF sob o n.º ${d.declarante.cpf}, residente e domiciliad${o} na ${d.endereco}`)) +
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
};
