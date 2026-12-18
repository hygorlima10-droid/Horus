// Contrato de honorários advocatícios (molde padronizado). Gera os blocos HTML com os estilos do escritório.
import { C } from './paginado.js';
import { esc, nomeSL, dataExtenso } from './base.js';
import { partesTexto, assinantes } from './partes.js';
import { extensoNumero, extensoMoeda, brl, dmy } from './extenso.js';

const fem = (p) => p.sexo === 'F';
const o = (p, m, f) => (fem(p) ? f : m);
const R = (s) => esc(s);                      // texto
const B = (s) => `<b>${esc(s)}</b>`;
const O = (s) => `<b style="color:#CB863F">${esc(s)}</b>`;   // destaque laranja (nome da ação)

/* percentual por extenso: 30 → "trinta"; 12,5 → "doze vírgula cinco" */
function pctExtenso(p) {
  const n = Number(p); const inteiro = Math.floor(n + 1e-9);
  const dec = String(Math.round((n - inteiro) * 100)).padStart(2, '0').replace(/0$/, '');
  if (!dec || Number(dec) === 0) return extensoNumero(inteiro);
  const ze = dec.length === 2 && dec[0] === '0' ? 'zero ' : '';
  return `${extensoNumero(inteiro)} vírgula ${ze}${extensoNumero(Number(dec))}`;
}
const pctTxt = (p) => String(Number(p)).replace('.', ',');
/* o que cada desfecho paga: percentual do proveito econômico ou valor fixo */
function desfechoTxt(x) {
  return x.tipo === 'fixo' ? `o valor fixo de ${brl(Number(x.valor))} (${extensoMoeda(Number(x.valor))})` : `${pctTxt(x.valor)}% (${pctExtenso(x.valor)} por cento) do proveito econômico obtido`;
}
const desfechoResumo = (x) => (x.tipo === 'fixo' ? brl(Number(x.valor)) : `${pctTxt(x.valor)}% do proveito econômico`);
export const MODALIDADES = ['fixo', 'fixo_exito', 'exito', 'fixo_no_exito', 'desfecho'];

/* vários advogados contratados (cada um com a própria sociedade): "a CONTRATADA" vira "as CONTRATADAS" e os verbos concordam */
const paraPlural = (h) => h
  .replace(/A CONTRATADA deverá/g, 'As CONTRATADAS deverão').replace(/A CONTRATADA deve /g, 'As CONTRATADAS devem ')
  .replace(/a CONTRATADA promova/g, 'as CONTRATADAS promovam').replace(/a CONTRATADA não solicita/g, 'as CONTRATADAS não solicitam')
  .replace(/e que objetiva/g, 'e que objetivam')
  .replace(/(?<![\p{L}])A CONTRATADA(?![\p{L}])/gu, 'As CONTRATADAS').replace(/(?<![\p{L}])a CONTRATADA(?![\p{L}])/gu, 'as CONTRATADAS')
  .replace(/(?<![\p{L}])à CONTRATADA(?![\p{L}])/gu, 'às CONTRATADAS').replace(/(?<![\p{L}])da CONTRATADA(?![\p{L}])/gu, 'das CONTRATADAS')
  .replace(/(?<![\p{L}])pela CONTRATADA(?![\p{L}])/gu, 'pelas CONTRATADAS').replace(/(?<![\p{L}])CONTRATADA(?![\p{L}])/gu, 'CONTRATADAS');

export function blocosContrato(d, { assinaturaSrc } = {}) {
  const pl = d.contratantes.length > 1;
  const todasF = d.contratantes.every(fem);
  const CTE = pl ? 'CONTRATANTES' : 'CONTRATANTE';
  const aCTE = pl ? 'as CONTRATANTES' : 'a CONTRATANTE';           // "a CONTRATANTE" (invariável em gênero)
  const ACTE = pl ? 'As CONTRATANTES' : 'A CONTRATANTE';
  const v = (s, p) => (pl ? p : s);                                  // verbo no singular/plural
  const contratados = Array.isArray(d.contratados) && d.contratados.length ? d.contratados : [d.contratado];   // um ou mais advogados, cada um com a sua sociedade
  const pc = contratados.length > 1;
  const tit = contratados[0].titular;
  const soc = contratados[0].sociedade;
  const socPix = (contratados[Number(d.pixTitular) || 0] || contratados[0]).sociedade;   // de quem é a chave Pix
  const hon = d.honorarios;
  const modal = hon.modalidade || 'fixo';
  const temFixo = modal === 'fixo' || modal === 'fixo_exito';   // há parcelas a pagar por Pix, cartão ou boleto
  const temExito = modal !== 'fixo';                            // o êxito é recebido pela CONTRATADA (sem Pix, cartão ou boleto)
  const nParc = hon.parcelas; const vParc = hon.valorParcela ?? hon.total / hon.parcelas;
  const dataPrimeira = new Date(hon.primeiroVencimento);
  const num2 = (n) => String(n).padStart(2, '0');

  // ---- qualificação das partes ----
  const qual = (p) => nomeSL(p.nome) + R(`, ${[p.nacionalidade, p.estadoCivil, p.profissao].filter(Boolean).join(', ')}${p.rg ? `, portador${o(p, '', 'a')} do RG com o n.º ${p.rg}` : ''}, inscrit${o(p, 'o', 'a')} no CPF sob o n.º ${p.cpf}`);
  const contratantes = partesTexto(d.contratantes, d.endereco, { nome: nomeSL, txt: R });   // pessoa física ou jurídica (src/minutas/partes.js)
  const qualContratado = (c, fim) => nomeSL(c.sociedade.nome) + R(`, pessoa jurídica de direito privado, inscrita no CNPJ sob o n.º ${c.sociedade.cnpj}, com sede na ${c.sociedade.sede}, representada por seu titular `) + nomeSL(c.titular.nome) +
    R(`, ${c.titular.nacionalidade}, ${c.titular.estadoCivil}, advogad${o(c.titular, 'o', 'a')} inscrit${o(c.titular, 'o', 'a')} na OAB/${c.titular.oab.uf} n.º ${c.titular.oab.numero}, com endereço profissional na ${c.titular.escritorio}${fim}`);
  const contratado = qualContratado(contratados[0], '.');   // um só: o texto de sempre
  const contratadosParas = contratados.map((c, k) => C.par(qualContratado(c, k === contratados.length - 1 ? '.' : (k === contratados.length - 2 ? '; e' : ';')))).join('');

  // ---- numeração automática das cláusulas ----
  let n = 0, m = 0; const out = []; const ref = {};
  const c0 = (h, chave) => { n++; m = 0; if (chave) ref[chave] = n; out.push(C.c0(n, h)); };
  const c1 = (h) => { m++; out.push(C.c1(n, m, h)); };
  const secao = (t) => out.push(C.secao(t));

  secao('Do Objeto');
  c0(R(`O presente contrato tem como objeto a prestação de serviços advocatícios para a defesa dos interesses d${pl ? 'as' : 'a'} ${CTE}, especificadamente para propor `) + O(d.acao) + R(', devendo incumbir-se com zelo e atividade do seu encargo.'), 'objeto');

  secao('Das Atividades');
  c0(R('A CONTRATADA deverá praticar todos os atos relacionados ao exercício da advocacia, obrigações tipicamente de meio, particularmente aqueles constantes no Estatuto da Ordem dos Advogados do Brasil, assim como o que for especificado na outorga da procuração, com a diligência habitual que se presume da atuação profissional.'));
  c1(R(`As rotinas e recomendações emanadas da CONTRATADA e que objetiva racionalização, segurança e cumprimento dos aspectos legais, serão acatadas ${pl ? 'pelas' : 'pela'} ${CTE}. ${ACTE} ${v('compromete-se', 'comprometem-se')} a prestar todas as informações e entregar à CONTRATADA, nas datas solicitadas, os documentos relevantes para o bom andamento e sucesso dos serviços ora contratados.`));
  c0(R('A CONTRATADA deve realizar os serviços dentro das formas e limites legalmente permitidos e de padrões éticos, em consonância com a legislação em vigor, abstendo-se da prática de quaisquer atos abusivos ou lesivos aos direitos e aos costumes.'));
  c1(R(`${ACTE}, para a execução dos serviços ora contratados, se ${v('compromete', 'comprometem')} a disponibilizar todo o material, condições e informações necessárias, bem como acompanhar os trabalhos para o bom e fiel cumprimento das obrigações aqui assumidas pela CONTRATADA.`));
  c0(R('O contrato ora firmado é totalmente de meio, não havendo qualquer responsabilidade da CONTRATADA acerca do sucesso do empreendido, respondendo apenas e tão-somente por atitude de desídia, imperícia e negligência.'));

  secao('Do Pagamento');
  const parcelasTxt = nParc === 1
    ? `em parcela única de ${brl(hon.total)} (${extensoMoeda(hon.total)}), com vencimento em ${dmy(dataPrimeira)}.`
    : `em ${num2(nParc)} (${extensoNumero(nParc)}) parcelas de ${brl(vParc)} (${extensoMoeda(vParc)}) cada, vencível a primeira em ${dmy(dataPrimeira)} e as demais no mesmo dia dos meses subsequentes.`;
  const parcelasInline = nParc === 1
    ? `em parcela única, com vencimento em ${dmy(dataPrimeira)}`
    : `em ${num2(nParc)} (${extensoNumero(nParc)}) parcelas de ${brl(vParc)} (${extensoMoeda(vParc)}) cada, vencível a primeira em ${dmy(dataPrimeira)} e as demais no mesmo dia dos meses subsequentes`;
  const vtc = modal === 'fixo' ? 'do valor total do contrato' : 'do valor total dos honorários fixos';
  const pctE = temExito && hon.percentual != null ? `${pctTxt(hon.percentual)}% (${pctExtenso(hon.percentual)} por cento)` : '';
  const abre = `Pelos serviços contratados, ${aCTE} ${v('pagará', 'pagarão')} à CONTRATADA`;
  const nadaSub = `Nada será devido a título de honorários contratuais caso não haja proveito econômico, ressalvadas as despesas da Cláusula §DESP§ e o disposto na seção “Da Duração e Rescisão”.`;
  const alineas = [];   // (a), (b): cada uma numa linha, logo abaixo da cláusula
  let sub1 = '';        // subcláusula 5.1 do texto de apoio
  let textoPag;
  if (modal === 'fixo') textoPag = `${abre} a quantia de ${brl(hon.total)} (${extensoMoeda(hon.total)}), ${parcelasTxt}`;
  else if (modal === 'fixo_exito') {
    textoPag = `${abre}:`;
    alineas.push(`(a) honorários fixos no valor de ${brl(hon.total)} (${extensoMoeda(hon.total)}), ${parcelasInline}; e`, `(b) honorários de êxito correspondentes a ${pctE} do proveito econômico obtido na demanda.`);
  } else if (modal === 'exito') { textoPag = `${abre} honorários exclusivamente de êxito, correspondentes a ${pctE} do proveito econômico obtido na demanda.`; sub1 = nadaSub; }
  else if (modal === 'fixo_no_exito') { textoPag = `${abre} honorários de êxito no valor fixo de ${brl(hon.valorExito)} (${extensoMoeda(hon.valorExito)}), devidos somente se a demanda resultar em proveito econômico ${pl ? 'para as' : 'para a'} ${CTE}.`; sub1 = nadaSub; }
  else {
    textoPag = `${abre} honorários de êxito calculados conforme o desfecho da demanda:`;
    alineas.push(`(a) caso a demanda seja encerrada por acordo, judicial ou extrajudicial, ${desfechoTxt(hon.desfecho.acordo)}; e`, `(b) caso a demanda prossiga como ação e seja julgada com proveito econômico, ${desfechoTxt(hon.desfecho.acao)}.`);
    sub1 = `O desfecho será o que ocorrer primeiro e se tornará definitivo com o recebimento do proveito econômico. Não havendo proveito econômico em nenhuma das hipóteses, nada será devido a título de honorários contratuais, ressalvadas as despesas da Cláusula §DESP§ e o disposto na seção “Da Duração e Rescisão”.`;
  }
  c0(R(textoPag), 'pagamento');
  alineas.forEach((t) => out.push(C.al(R(t))));
  if (sub1) c1(R(sub1));
  if (modal === 'fixo_exito') c1(R('Os honorários fixos da alínea (a) são devidos independentemente do resultado da demanda.'));
  if (modal === 'fixo_no_exito') c1(R('O valor dos honorários de êxito é fixo e não varia com o montante do proveito econômico obtido.'));
  if (!temFixo) { /* só êxito: não há parcelas a pagar por boleto, Pix ou cartão */ }
  else if (d.pagamento === 'boleto') {
    c1(R(`Os pagamentos serão realizados exclusivamente mediante boleto bancário emitido pela CONTRATADA e enviado ao e-mail ou WhatsApp ${pl ? 'das' : 'da'} ${CTE}. O não recebimento do boleto não isenta ${aCTE} do pagamento, devendo solicitá-lo antes do vencimento.`));
    c1(B('Da Multa e Juros:') + R(' O atraso no pagamento de qualquer parcela acarretará multa moratória de 20% (vinte por cento), juros de 1% ao mês e correção monetária pelo IGPM.'));
    c1(R(`${ACTE} ${v('autoriza', 'autorizam')} expressamente, nos termos do art. 43, §2º do CDC, que em caso de inadimplência superior a 05 (cinco) dias corridos do vencimento de qualquer boleto, a CONTRATADA promova a imediata inclusão de ${pl ? 'seus nomes' : 'seu nome'} nos órgãos de proteção ao crédito (SPC/SERASA/Boa Vista), bem como o protesto do título em cartório, independentemente de nova notificação, correndo todas as despesas cartorárias por conta ${pl ? 'das' : 'da'} ${CTE}.`));
  } else if (d.pagamento === 'cartao') {
    c1(R(`${ACTE} ${v('autoriza', 'autorizam')} o lançamento das parcelas em ${pl ? 'seus cartões' : 'seu cartão'} de crédito e ${v('declara', 'declaram')} estar${pl ? 'em' : ''} ciente${pl ? 's' : ''} de que a contestação da compra junto à operadora do cartão, sem motivo legal justificado e sem prévia comunicação ao escritório, configurará inadimplência contratual e má-fé, sujeitando-se à execução imediata ${vtc}, acrescido de multa de 20%.`));
  } else if (d.pagamento === 'pix') {
    c1(R(`O pagamento será realizado via PIX, na chave ${d.chavePix}, de titularidade de ${socPix.nome}.`));
    c1(R('O comprovante de transferência deverá ser enviado obrigatoriamente para o WhatsApp do escritório ou e-mail financeiro para a devida baixa. A ausência de envio do comprovante poderá impedir a identificação do pagamento e gerar cobranças automáticas indevidas, pelas quais o escritório não se responsabiliza.'));
    c1(R(`Em caso de atraso do pagamento de quaisquer parcelas, ocorrerá o vencimento antecipado da obrigação e será cobrada multa de 20% (vinte por cento) ${vtc}, mais correção monetária pelo IGPM/FGV, ou qualquer outro índice oficial que vier a substituí-lo e juros de mora de 1% (um por cento) ao mês.`));
  }
  c0(R('Os honorários pactuados neste instrumento são independentes dos Honorários de Sucumbência, que pertencem exclusivamente ao advogado (Art. 23 da Lei 8.906/94), não podendo ser objeto de compensação ou desconto.'));
  if (!temExito) {
    c0(R(`No caso de convenção entre as partes para pagamento de honorários contratuais sobre o êxito da demanda, bem como, em eventual expedição de Alvará Judicial, RPV ou Precatório, ${aCTE} ${v('autoriza', 'autorizam')} expressamente o destaque dos honorários contratuais fixados diretamente na fonte, nos termos do art. 22, §4º, da Lei 8.906/94, devendo o saldo remanescente ser liberado à parte.`));
  } else {
    // êxito: devido quando o cliente recebe; a CONTRATADA recebe o valor em dinheiro, destaca os honorários e repassa o residual
    c0(R(`Para os fins deste contrato, considera-se proveito econômico todo valor, bem ou vantagem obtido ${pl ? 'pelas' : 'pela'} ${CTE} em razão da demanda, seja por sentença, acórdão, acordo judicial ou extrajudicial, ou cumprimento espontâneo da obrigação, incluindo principal, correção monetária, juros, multas, indenizações, parcelas vencidas e vincendas, apurado pelo valor bruto, sem dedução de custas, despesas ou tributos.`));
    c1(R(`Os honorários de êxito são devidos somente se houver proveito econômico e se tornam exigíveis à medida que ${aCTE} o ${v('receba', 'recebam')}, na proporção de cada valor recebido.`));
    c0(R(`${ACTE} ${v('autoriza', 'autorizam')} expressamente a CONTRATADA a receber, em ${pl ? 'seus nomes' : 'seu nome'}, o valor em dinheiro correspondente a eventual proveito econômico obtido na demanda, inclusive por meio de Alvará Judicial, RPV, Precatório ou depósito, e a destacar os honorários de êxito fixados neste contrato, nos termos do art. 22, §4º, da Lei 8.906/94, repassando ${pl ? 'às' : 'à'} ${CTE} o valor residual no prazo de 05 (cinco) dias úteis contados do efetivo recebimento, com a respectiva prestação de contas.`));
    c1(R(`Caso o valor seja recebido diretamente ${pl ? 'pelas' : 'pela'} ${CTE}, ${v('esta deverá', 'estas deverão')} comunicar o fato à CONTRATADA em até 02 (dois) dias úteis e pagar os honorários de êxito em até 05 (cinco) dias úteis do recebimento, sujeitando-se, no atraso, à multa de 20% (vinte por cento) sobre o valor devido, correção monetária pelo IGPM/FGV e juros de mora de 1% (um por cento) ao mês.`));
  }
  c0(R(`Todas as despesas necessárias ao andamento do processo, incluindo mas não se limitando a custas judiciais, taxas de mandato, emolumentos de cartório, despesas postais, cópias, digitalizações, deslocamentos (quilometragem/hospedagem) e honorários periciais, são de responsabilidade exclusiva ${pl ? 'das' : 'da'} ${CTE}.`), 'despesas');
  c1(R(`A falta de pagamento das despesas ${pl ? 'pelas' : 'pela'} ${CTE}, após solicitada, isenta a CONTRATADA de qualquer responsabilidade por eventuais prejuízos processuais decorrentes da inércia (ex: arquivamento, preclusão de provas ou deserção de recursos).`));

  secao('Da Duração e Rescisão');
  c0(R(`O presente contrato terá vigência em todo o período de duração da demanda especificada na Cláusula ${ordinal(ref.objeto)} até eventual atuação em segundo grau. Recursos para Tribunais Superiores exigirão nova contratação.`));
  c1(`<b style="color:#CB863F">Parágrafo Primeiro</b><span style="color:#CB863F">:</span> ` + R(`Em caso de revogação do mandato por parte ${pl ? 'das' : 'da'} ${CTE} sem culpa do advogado, ou renúncia justificada por parte da CONTRATADA, os honorários serão devidos proporcionalmente ao trabalho realizado até o momento da rescisão, sem prejuízo da cobrança integral de eventuais parcelas iniciais já vencidas.`));
  if (temExito) c1(`<b style="color:#CB863F">Parágrafo Segundo</b><span style="color:#CB863F">:</span> ` + R(`Havendo revogação do mandato sem culpa da CONTRATADA, ou renúncia justificada, os honorários de êxito permanecem devidos, em valor proporcional ao trabalho realizado até a rescisão, a ser apurado de comum acordo ou, na falta, arbitrado nos termos da Lei 8.906/94, e exigíveis se e quando houver proveito econômico na demanda.`));

  secao('Canais Oficiais e Prevenção a Fraudes');
  c0(R(`${ACTE} ${v('declara', 'declaram')} estar${pl ? 'em' : ''} ciente${pl ? 's' : ''} de que a CONTRATADA não solicita pagamentos por meio de terceiros, contas bancárias estranhas ao presente contrato, links suspeitos ou mensagens enviadas por números não oficiais, especialmente sob justificativas de “liberação de alvará”, “taxas urgentes”, “custas emergenciais” ou expressões similares.`));
  c0(R('Os canais oficiais de comunicação da CONTRATADA são exclusivamente:'));
  const itens = [`WhatsApp geral do escritório: ${d.canais.geral.telefone} e e-mail: ${d.canais.geral.email}`, ...d.canais.advogados.map((a) => `WhatsApp ${a.tratamento} ${a.nome}: ${a.whatsapp}`)];
  itens.forEach((t, k) => out.push(C.chk(R(t + (k === itens.length - 1 ? '.' : ';')))));
  c1(R('Qualquer solicitação financeira recebida por outro número, e-mail, perfil de rede social ou terceiro deverá ser considerada suspeita e previamente confirmada diretamente pelos canais oficiais acima indicados.'));
  c0(R(`${ACTE} ${v('declara', 'declaram')} estar${pl ? 'em' : ''} ciente${pl ? 's' : ''} de que pagamentos somente deverão ser realizados para as contas bancárias expressamente indicadas neste contrato ou posteriormente confirmadas por escrito pelos canais oficiais da CONTRATADA, não se responsabilizando a CONTRATADA por pagamentos realizados a terceiros, contas não autorizadas ou mediante fraude praticada por pessoas estranhas à relação contratual.`));

  secao('Utilização de Inteligência Artificial');
  c0(R(`${ACTE} ${v('autoriza', 'autorizam')} a CONTRATADA a utilizar ferramentas de inteligência artificial no desempenho dos serviços jurídicos contratados, sempre sob supervisão profissional, com observância do sigilo profissional, da confidencialidade das informações, da legislação de proteção de dados pessoais e das normas éticas aplicáveis à advocacia.`));
  c1(R('A utilização dessas ferramentas terá finalidade exclusivamente auxiliar, voltada à organização de informações, análise documental, pesquisa jurídica, revisão textual e elaboração de minutas, permanecendo a responsabilidade técnica da atuação jurídica com a CONTRATADA.'));

  secao('Tecnologia e Assinatura Digital');
  c0(R('As partes reconhecem a plena validade jurídica das assinaturas eletrônicas e digitais apostas neste instrumento (via plataformas como DocuSign, ClickSign, Gov.br, ou similares), bem como comunicações via WhatsApp, servindo como prova documental para todos os fins, nos termos do art. 10, § 2º, da MP nº 2.200-2/2001.'));

  secao('Outras Avenças');
  c0(R(`${ACTE} ${v('obriga-se', 'obrigam-se')} a manter ${pl ? 'seus' : 'seus'} dados cadastrais (endereço, telefone, e-mail e WhatsApp) sempre atualizados junto ao escritório.`));
  c1(R(`As comunicações realizadas via aplicativo de mensagens (WhatsApp) ou e-mail, nos contatos fornecidos neste contrato, são consideradas válidas e eficazes para todos os fins processuais e contratuais, inclusive para avisos de audiências, perícias e pagamentos de custas.`));
  c1(R(`O silêncio ${pl ? 'das' : 'da'} ${CTE} por mais de 48 horas após o envio da mensagem será interpretado como ciência tácita.`));
  c0(R(`${ACTE} ${pl ? 'declaram-se cientes e autorizam' : 'declara-se ciente e autoriza'} o tratamento de ${pl ? 'seus' : 'seus'} dados pessoais sensíveis e não sensíveis pela CONTRATADA, para fins exclusivos de execução deste contrato, defesa processual e cumprimento de obrigações legais, podendo tais dados serem compartilhados com o Poder Judiciário, órgãos públicos, peritos e assistentes técnicos, em conformidade com a Lei 13.709/2018.`));
  c0(R(`As partes elegem o foro de ${d.foro}, Estado de Goiás, para solucionar qualquer questão decorrente deste contrato.`));

  const fixoResumo = () => `${brl(hon.total)}${nParc > 1 ? `, em ${num2(nParc)} (${extensoNumero(nParc)}) parcelas de ${brl(vParc)} cada` : ', em parcela única'}`;
  const resumoHon = () => modal === 'fixo' ? fixoResumo()
    : modal === 'fixo_exito' ? `${fixoResumo()} fixos, mais ${pctTxt(hon.percentual)}% do proveito econômico (êxito)`
    : modal === 'exito' ? `${pctTxt(hon.percentual)}% do proveito econômico, somente em caso de êxito`
    : modal === 'fixo_no_exito' ? `${brl(hon.valorExito)} (valor fixo), somente em caso de êxito`
    : `acordo, ${desfechoResumo(hon.desfecho.acordo)}; ação, ${desfechoResumo(hon.desfecho.acao)}, somente em caso de êxito`;

  // ---- cabeçalho (antes do fluxo numerado) ----
  const cab = [
    C.titulo('CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ADVOCACIA'),
    C.rt(pl ? 'Contratantes' : 'Contratante'), C.par(contratantes),
    C.rt(pc ? 'Contratadas' : 'Contratada'), pc ? contratadosParas : C.par(contratado),
    C.na(R(`As partes acima identificadas têm, entre si, justo e acertado o presente Contrato de Honorários Advocatícios, que se regerá pelas cláusulas e pelas condições a seguir descritas`)),
    C.quadro([
      [['Objeto', R(`Serviços advocatícios para ${d.objetoResumo}.`)], ['Natureza', R('É um serviço de meio, não garante resultado.')]],
      [['Honorários', R(`${resumoHon()}, conforme cláusula ${ref.pagamento}.`)], ['Despesas do processo', R('Custas judiciais, cartorárias, administrativas, cópias e demais despesas não estão incluídas nos honorários.')]],
    ]),
    C.vazio(), C.pb(),
  ].join('');

  // ---- fecho e assinaturas ----
  /* o fecho ("E, por estarem justos…", data e assinaturas) é um bloco só: a assinatura nunca fica sozinha numa página */
  const partesAss = assinantes(d.contratantes).map((a) => ({ nome: a.nome, rotulo: a.sub ? `${a.sub}, Contratante` : 'Contratante' }));
  const textoFecho = [
    C.par(R('E, por estarem justos e contratados, assinam o presente instrumento. Este contrato constitui título executivo extrajudicial, independentemente da assinatura de duas testemunhas, conforme dispõe o art. 24, da Lei nº 8.906/94 (Estatuto da Advocacia).')),
    C.par(R(`${d.local}, ${dataExtenso(new Date(d.data))}.`), { align: 'right' }),
  ];
  const imgDe = (c, k) => { const src = c.assinaturaImagem || (k === 0 ? assinaturaSrc : ''); return src ? C.vazioImg(src) : C.vazio(); };
  const oabDe = (c) => `OAB/${c.titular.oab.uf} n.º ${c.titular.oab.numero}`;
  const fecho = !pc
    ? '<div data-fecho="1" data-un="1">' + [...textoFecho, C.vazio(), imgDe(contratados[0], 0), C.vazio(), C.assinatura({ nome: tit.nome, oab: oabDe(contratados[0]), partes: partesAss })].join('') + '</div>'
    // vários advogados: o 1.º fica junto do texto do fecho; os demais e as partes seguem, cada qual como um bloco que não se parte
    : '<div data-fecho="1" data-un="1">' + [...textoFecho, C.vazio(), imgDe(contratados[0], 0), C.vazio(), C.assAdv({ nome: tit.nome, oab: oabDe(contratados[0]) })].join('') + '</div>' +
      contratados.slice(1).map((c, k, arr) => '<div data-un="1">' + [C.vazio(), imgDe(c, k + 1), C.vazio(), C.assAdv({ nome: c.titular.nome, oab: oabDe(c) })].join('') + (k === arr.length - 1 ? C.vazio() + C.vazio() + C.assPartes(partesAss) : '') + '</div>').join('');   // as partes ficam junto do último advogado: nunca sozinhas
  const html = (cab + out.join('') + fecho).replaceAll('§DESP§', ordinal(ref.despesas));
  return pc ? paraPlural(html) : html;
}

function ordinal(n) { const o = ['', 'Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta', 'Sétima', 'Oitava', 'Nona', 'Décima']; return o[n] || `n.º ${n}`; }
