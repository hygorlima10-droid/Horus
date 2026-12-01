// Contrato de honorários advocatícios (molde padronizado). Gera os blocos HTML com os estilos do escritório.
import { C } from './motor-paginado.mjs';
import { esc, nomeSL, dataExtenso } from './motor.mjs';
import { extensoNumero, extensoMoeda, brl, dmy } from './extenso.mjs';

const fem = (p) => p.sexo === 'F';
const o = (p, m, f) => (fem(p) ? f : m);
const R = (s) => esc(s);                      // texto
const B = (s) => `<b>${esc(s)}</b>`;
const O = (s) => `<b style="color:#CB863F">${esc(s)}</b>`;   // destaque laranja (nome da ação)

export function blocosContrato(d, { assinaturaSrc } = {}) {
  const pl = d.contratantes.length > 1;
  const todasF = d.contratantes.every(fem);
  const CTE = pl ? 'CONTRATANTES' : 'CONTRATANTE';
  const aCTE = pl ? 'as CONTRATANTES' : 'a CONTRATANTE';           // "a CONTRATANTE" (invariável em gênero)
  const ACTE = pl ? 'As CONTRATANTES' : 'A CONTRATANTE';
  const v = (s, p) => (pl ? p : s);                                  // verbo no singular/plural
  const tit = d.contratado.titular;
  const soc = d.contratado.sociedade;
  const hon = d.honorarios;
  const nParc = hon.parcelas; const vParc = hon.valorParcela ?? hon.total / hon.parcelas;
  const dataPrimeira = new Date(hon.primeiroVencimento);
  const num2 = (n) => String(n).padStart(2, '0');

  // ---- qualificação das partes ----
  const qual = (p) => nomeSL(p.nome) + R(`, ${p.nacionalidade}, ${p.estadoCivil}, ${p.profissao}, portador${o(p, '', 'a')} do RG com o n.º ${p.rg}, inscrit${o(p, 'o', 'a')} no CPF sob o n.º ${p.cpf}`);
  const contratantes = d.contratantes.length === 1
    ? qual(d.contratantes[0]) + R(`, residente e domiciliad${o(d.contratantes[0], 'o', 'a')} na ${d.endereco}.`)
    : d.contratantes.map(qual).join(R(' e ')) + R(`, ${todasF ? 'ambas residentes e domiciliadas' : 'ambos residentes e domiciliados'} na ${d.endereco}.`);
  const contratado = nomeSL(soc.nome) + R(`, pessoa jurídica de direito privado, inscrita no CNPJ sob o n.º ${soc.cnpj}, com sede na ${soc.sede}, representada por seu titular `) + nomeSL(tit.nome) +
    R(`, ${tit.nacionalidade}, ${tit.estadoCivil}, advogad${o(tit, 'o', 'a')} inscrit${o(tit, 'o', 'a')} na OAB/${tit.oab.uf} n.º ${tit.oab.numero}, com endereço profissional na ${tit.escritorio}.`);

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
  c0(R(`Pelos serviços contratados, ${aCTE} ${v('pagará', 'pagarão')} à CONTRATADA a quantia de ${brl(hon.total)} (${extensoMoeda(hon.total)}), ${parcelasTxt}`), 'pagamento');
  if (d.pagamento === 'boleto') {
    c1(R(`Os pagamentos serão realizados exclusivamente mediante boleto bancário emitido pela CONTRATADA e enviado ao e-mail ou WhatsApp ${pl ? 'das' : 'da'} ${CTE}. O não recebimento do boleto não isenta ${aCTE} do pagamento, devendo solicitá-lo antes do vencimento.`));
    c1(B('Da Multa e Juros:') + R(' O atraso no pagamento de qualquer parcela acarretará multa moratória de 20% (vinte por cento), juros de 1% ao mês e correção monetária pelo IGPM.'));
    c1(R(`${ACTE} ${v('autoriza', 'autorizam')} expressamente, nos termos do art. 43, §2º do CDC, que em caso de inadimplência superior a 05 (cinco) dias corridos do vencimento de qualquer boleto, a CONTRATADA promova a imediata inclusão de ${pl ? 'seus nomes' : 'seu nome'} nos órgãos de proteção ao crédito (SPC/SERASA/Boa Vista), bem como o protesto do título em cartório, independentemente de nova notificação, correndo todas as despesas cartorárias por conta ${pl ? 'das' : 'da'} ${CTE}.`));
  } else if (d.pagamento === 'cartao') {
    c1(R(`${ACTE} ${v('autoriza', 'autorizam')} o lançamento das parcelas em ${pl ? 'seus cartões' : 'seu cartão'} de crédito e ${v('declara', 'declaram')} estar${pl ? 'em' : ''} ciente${pl ? 's' : ''} de que a contestação da compra junto à operadora do cartão, sem motivo legal justificado e sem prévia comunicação ao escritório, configurará inadimplência contratual e má-fé, sujeitando-se à execução imediata do valor total do contrato, acrescido de multa de 20%.`));
  } else if (d.pagamento === 'pix') {
    c1(R(`O pagamento será realizado via PIX, na chave ${d.chavePix}, de titularidade de ${soc.nome}.`));
    c1(R('O comprovante de transferência deverá ser enviado obrigatoriamente para o WhatsApp do escritório ou e-mail financeiro para a devida baixa. A ausência de envio do comprovante poderá impedir a identificação do pagamento e gerar cobranças automáticas indevidas, pelas quais o escritório não se responsabiliza.'));
    c1(R('Em caso de atraso do pagamento de quaisquer parcelas, ocorrerá o vencimento antecipado da obrigação e será cobrada multa de 20% (vinte por cento) do valor total do contrato, mais correção monetária pelo IGPM/FGV, ou qualquer outro índice oficial que vier a substituí-lo e juros de mora de 1% (um por cento) ao mês.'));
  }
  c0(R('Os honorários pactuados neste instrumento são independentes dos Honorários de Sucumbência, que pertencem exclusivamente ao advogado (Art. 23 da Lei 8.906/94), não podendo ser objeto de compensação ou desconto.'));
  c0(R(`No caso de convenção entre as partes para pagamento de honorários contratuais sobre o êxito da demanda, bem como, em eventual expedição de Alvará Judicial, RPV ou Precatório, ${aCTE} ${v('autoriza', 'autorizam')} expressamente o destaque dos honorários contratuais fixados diretamente na fonte, nos termos do art. 22, §4º, da Lei 8.906/94, devendo o saldo remanescente ser liberado à parte.`));
  c0(R(`Todas as despesas necessárias ao andamento do processo, incluindo mas não se limitando a custas judiciais, taxas de mandato, emolumentos de cartório, despesas postais, cópias, digitalizações, deslocamentos (quilometragem/hospedagem) e honorários periciais, são de responsabilidade exclusiva ${pl ? 'das' : 'da'} ${CTE}.`));
  c1(R(`A falta de pagamento das despesas ${pl ? 'pelas' : 'pela'} ${CTE}, após solicitada, isenta a CONTRATADA de qualquer responsabilidade por eventuais prejuízos processuais decorrentes da inércia (ex: arquivamento, preclusão de provas ou deserção de recursos).`));

  secao('Da Duração e Rescisão');
  c0(R(`O presente contrato terá vigência em todo o período de duração da demanda especificada na Cláusula ${ordinal(ref.objeto)} até eventual atuação em segundo grau. Recursos para Tribunais Superiores exigirão nova contratação.`));
  c1(`<b style="color:#CB863F">Parágrafo Primeiro</b><span style="color:#CB863F">:</span> ` + R(`Em caso de revogação do mandato por parte ${pl ? 'das' : 'da'} ${CTE} sem culpa do advogado, ou renúncia justificada por parte da CONTRATADA, os honorários serão devidos proporcionalmente ao trabalho realizado até o momento da rescisão, sem prejuízo da cobrança integral de eventuais parcelas iniciais já vencidas.`));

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

  // ---- cabeçalho (antes do fluxo numerado) ----
  const cab = [
    C.titulo('CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ADVOCACIA'),
    C.rt(pl ? 'Contratantes' : 'Contratante'), C.par(contratantes),
    C.rt('Contratada'), C.par(contratado),
    C.na(R(`As partes acima identificadas têm, entre si, justo e acertado o presente Contrato de Honorários Advocatícios, que se regerá pelas cláusulas e pelas condições a seguir descritas`)),
    C.quadro([
      [['Objeto', R(`Serviços advocatícios para ${d.objetoResumo}.`)], ['Natureza', R('É um serviço de meio, não garante resultado.')]],
      [['Honorários', R(`${brl(hon.total)}${nParc > 1 ? `, em ${num2(nParc)} (${extensoNumero(nParc)}) parcelas de ${brl(vParc)} cada` : ', em parcela única'}, conforme cláusula ${ref.pagamento}.`)], ['Despesas do processo', R('Custas judiciais, cartorárias, administrativas, cópias e demais despesas não estão incluídas nos honorários.')]],
    ]),
    C.vazio(), C.pb(),
  ].join('');

  // ---- fecho e assinaturas ----
  const fecho = [
    C.par(R('E, por estarem justos e contratados, assinam o presente instrumento. Este contrato constitui título executivo extrajudicial, independentemente da assinatura de duas testemunhas, conforme dispõe o art. 24, da Lei nº 8.906/94 (Estatuto da Advocacia).')),
    C.par(R(`${d.local}, ${dataExtenso(new Date(d.data))}.`), { align: 'right' }),
    C.vazio(), assinaturaSrc ? C.vazioImg(assinaturaSrc) : C.vazio(), C.vazio(),
    C.assinatura({ nome: tit.nome, oab: `OAB/${tit.oab.uf} n.º ${tit.oab.numero}`, partes: d.contratantes.map((p) => ({ nome: p.nome, rotulo: 'Contratante' })) }),
  ].join('');

  return cab + out.join('') + fecho;
}

function ordinal(n) { const o = ['', 'Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta', 'Sétima', 'Oitava', 'Nona', 'Décima']; return o[n] || `n.º ${n}`; }
