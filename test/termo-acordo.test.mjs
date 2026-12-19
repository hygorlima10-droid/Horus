// Termo de acordo (motor do texto): reproduz as estruturas dos três modelos do escritório e mais cenários, com DADOS INVENTADOS.
// Confere: tratamento e gênero/número (Exequente/Executado, Autor/Réu…), "01 (uma) parcela"/"02 (duas) parcelas", valores e datas por extenso,
// soma dos blocos em centavos (erro quando não fecha; ajuste na última parcela quando pedido), honorários nos 4 jeitos (inclusive parcela única),
// cláusulas liga/desliga, disposições específicas, pedido por fase e assinaturas. Sem navegador: só o HTML montado. Use: node test/rodar.mjs termo-acordo
import { montarHtml, MODELOS } from '../src/minutas/montar.js';
import { validarDados } from '../src/minutas.js';
import { planoPagamento, dividir, addMeses } from '../src/minutas/acordo.js';
import { extensoNumeroFem, extensoNumero } from '../src/minutas/extenso.js';
import { validarAcordo } from '../src/minutas/acordo.js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
let falhas = 0; const check = (c, m) => { if (!c) { console.log('  FALHA ' + m); falhas++; } return c; };

const adv = (nome, sexo, numero) => ({ nome, sexo, oab: { uf: 'GO', numero } });
const ADV1 = () => adv('Hygor Lima', 'M', '12345'), ADV2 = () => adv('Ana Beatriz Souza', 'F', '23456'), EXT = () => adv('Carlos Eduardo Prado', 'M', '34567');
const COOP = () => ({ tipo: 'pj', nome: 'Cooperativa Exemplo de Laticínios', cnpj: '11.222.333/0001-81', sexo: 'F' });
const FULANO = () => ({ nome: 'Fulano de Tal', sexo: 'M', cpf: '529.982.247-25' });
const MARIA = () => ({ nome: 'Maria Exemplo da Silva', sexo: 'F', cpf: '123.456.789-09' });
const CONTA_C = () => ({ banco: 'Banco Exemplo', agencia: '0001', conta: '12345-6', titular: 'Cooperativa Exemplo de Laticínios', doc: '11.222.333/0001-81', pix: 'financeiro@exemplo.test' });
const CONTA_A = () => ({ banco: 'Banco Exemplo', agencia: '0002', conta: '65432-1', titular: 'Hygor Lima Advocacia', doc: '22.333.444/0001-55', pix: 'adv@exemplo.test' });
const base = (o = {}) => ({
  data: '2026-12-19', local: 'Rio Verde', fase: 'cumprimento', autos: '0001234-56.2026.8.09.0107', juizo: 'Excelentíssimo Senhor Doutor Juiz de Direito da 1ª Vara Cível da Comarca de Rio Verde - GO',
  termos: 'exequente', nossoLado: 'credor', credores: [COOP()], devedores: [FULANO()], advogados: [ADV1()],
  total: 5000, blocos: [{ tipo: 'unica', valor: 5000, data: '2027-01-10' }], honorarios: { modo: 'sem' }, contas: { credor: CONTA_C(), advogado: CONTA_A() }, pedido: 'suspender', ...o,
});
const texto = (d) => {
  const e = validarDados('acordo', JSON.parse(JSON.stringify(d))); if (e) return 'ERRO: ' + e;
  return montarHtml('acordo', d, {}, (x) => x, '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/​/g, '').replace(/\s+/g, ' ');
};
const tem = (t, re, m) => check(re.test(t), m + '  [procurava ' + re + ']');
const nao = (t, re, m) => check(!re.test(t), m + '  [não devia ter ' + re + ']');
const erro = (d) => validarDados('acordo', JSON.parse(JSON.stringify(d)));

check(MODELOS.includes('acordo'), 'o modelo "acordo" está registrado');
// ---- pequenas peças
check(extensoNumeroFem(1) === 'uma' && extensoNumeroFem(2) === 'duas' && extensoNumeroFem(22) === 'vinte e duas' && extensoNumeroFem(200) === 'duzentas' && extensoNumeroFem(3) === 'três', 'extenso feminino (uma, duas, vinte e duas, duzentas, três)');
check(extensoNumero(2) === 'dois', 'extenso masculino continua igual (dois)');
check(dividir(58707, 2).join() === '29353,29354' && dividir(1000, 3).reduce((a, x) => a + x, 0) === 1000, 'dividir em centavos sem perder nada');
check(addMeses('2027-01-31', 1) === '2027-02-28' && addMeses('2026-11-10', 3) === '2027-02-10', 'mês seguinte no mesmo dia (dia 31 cai no último dia do mês curto)');

// ---- Modelo A (estrutura): entrada por penhora + 2 parcelas de um valor + 7 de outro; honorários adicionais em 2 parcelas; centavos ajustados na última
const A = base({
  total: 8700.05, ajustarCentavos: true, blocos: [
    { tipo: 'entrada', meio: 'penhora', valor: 3000, data: '2027-01-20', subsidiaria: true, subsidiariaData: '2027-02-10' },
    { tipo: 'parcelas', quantidade: 2, valor: 400, primeiroVencimento: '2027-02-10', rotulo: 'o saldo, inicialmente' },
    { tipo: 'parcelas', quantidade: 7, valor: 700, primeiroVencimento: '2027-04-10' }],
  honorarios: { modo: 'adicionais', valor: 587.07, parcelas: 2, primeiroVencimento: '2027-02-15' },
});
let t = texto(A);
check(!t.startsWith('ERRO'), 'A: o servidor aceita (' + t.slice(0, 120) + ')');
tem(t, /EXCELENT[ÍI]SSIMO SENHOR DOUTOR JUIZ DE DIREITO DA 1ª VARA/i, 'A: endereçamento ao juízo em maiúsculas');
tem(t, /Autos n\.º 0001234-56\.2026\.8\.09\.0107/, 'A: número dos autos');
tem(t, /\(Exequente\).*\(Executado\)/, 'A: tratamento Exequente/Executado');
tem(t, /já qualificados nos autos em epígrafe, vêm,/, 'A: concordância "já qualificados … vêm"');
tem(t, /O Executado reconhece e confessa dever à Exequente o valor total de R\$ 8\.700,05 \(oito mil e setecentos reais e cinco centavos\)/, 'A: confissão com valor por extenso');
tem(t, /a\) entrada de R\$ 3\.000,00 \(três mil reais\), mediante a liberação em favor da Exequente do valor já bloqueado nestes autos \(SISBAJUD\)/, 'A: entrada por penhora');
tem(t, /Se, por qualquer motivo, o valor não for liberado à Exequente até essa data, o Executado o pagará diretamente/, 'A: cláusula subsidiária');
tem(t, /02 \(duas\) parcelas mensais e consecutivas de R\$ 400,00 \(quatrocentos reais\) cada, vencendo a primeira em 10 de fevereiro de 2027 e a segunda em 10 de março de 2027/, 'A: 2 parcelas (feminino) com datas');
tem(t, /07 \(sete\) parcelas mensais e consecutivas, sendo as 06 \(seis\) primeiras de R\$ 700,00 \(setecentos reais\) e a última de R\$ 700,05 \(setecentos reais e cinco centavos\)/, 'A: centavos de diferença caem na última parcela');
tem(t, /até a última, em 10 de outubro de 2027/, 'A: data da última parcela calculada');
tem(t, /Além do valor ajustado na Cláusula 1, o Executado pagará, a título de honorários advocatícios, R\$ 587,07 \(quinhentos e oitenta e sete reais e sete centavos\), em 02 \(duas\) parcelas mensais e consecutivas, sendo a primeira de R\$ 293,53 \(.*\) e a última de R\$ 293,54/, 'A: honorários adicionais em 2 parcelas, sem perder 0,01');
tem(t, /Dos dados para pagamento/, 'A: cláusula dos dados para pagamento');
tem(t, /conta corrente n\.º 12345-6, agência n\.º 0001, do Banco Exemplo, de titularidade de Cooperativa Exemplo de Laticínios/, 'A: conta do credor por campos fixos');
tem(t, /Pix, chave adv@exemplo\.test/, 'A: Pix do advogado');
tem(t, /art\. 922/, 'A: cumprimento de sentença suspende pelo art. 922');
tem(t, /multa de 20% \(vinte por cento\)/, 'A: multa padrão de 20%');
nao(t, /art\. 90/, 'A: cumprimento de sentença não pede dispensa de custas pelo art. 90 § 3º');
nao(t, /undefined|NaN|\[object|\{|\}/, 'A: sem undefined, NaN ou chaves');
// a mesma soma sem permissão de ajuste NÃO fecha: o servidor recusa e diz quanto falta
const semAjuste = { ...A, ajustarCentavos: false };
check(/não fecha.*faltam R\$ 0,05/.test(erro(semAjuste) || ''), 'A sem ajuste: recusa e diz que faltam R$ 0,05 (' + erro(semAjuste) + ')');
{ const pl = planoPagamento(semAjuste); check(pl.dif === 5 && !pl.ajustado, 'plano: diferença de 5 centavos sem ajuste'); const pl2 = planoPagamento(A); check(pl2.dif === 0 && pl2.ajustado, 'plano: com ajuste a diferença some'); }

// ---- Modelo B (estrutura): dação em pagamento de grãos + saldo em parcela futura; honorários inclusos repassados com nota fiscal; 2º advogado
const Bm = base({
  fase: 'execucao', total: 260000, advogados: [ADV1(), ADV2()], advogadoContrario: EXT(),
  blocos: [
    { tipo: 'dacao', bem: 'soja em grãos', quantidade: 120000, unidade: 'kg', valor: 240000, local: 'armazém Exemplo, em Rio Verde-GO', dataEntrega: '2027-05-30', tradicaoAntecipada: true },
    { tipo: 'unica', valor: 20000, data: '2027-08-31' }],
  honorarios: { modo: 'inclusos_repassados', valor: 26000, parcelas: 1, primeiroVencimento: '2027-09-15' },
});
t = texto(Bm);
check(!t.startsWith('ERRO'), 'B: o servidor aceita (' + t.slice(0, 120) + ')');
tem(t, /dação em pagamento, nos termos do art\. 356 do Código Civil, de 120\.000 kg de soja em grãos \(equivalentes a 2\.000 sacas de 60 kg\), avaliados em R\$ 240\.000,00 \(duzentos e quarenta mil reais\), o que corresponde a R\$ 120,00 por saca/, 'B: dação com kg convertido em sacas e preço por saca');
tem(t, /atualmente armazenados em armazém Exemplo, em Rio Verde-GO/, 'B: local dos bens');
tem(t, /permanecerão em nome do Executado até 30 de maio de 2027, quando serão entregues à Exequente \(tradição\), correndo por conta do Executado as despesas de armazenagem e os riscos/, 'B: prazo, tradição e riscos');
tem(t, /poderá exigir a tradição antecipada/, 'B: tradição antecipada a pedido');
tem(t, /poderá dispor livremente dos bens, inclusive revendê-los/, 'B: poder de revenda');
tem(t, /pagamento em parcela única de R\$ 20\.000,00 \(vinte mil reais\), com vencimento em 31 de agosto de 2027/, 'B: saldo em parcela única futura');
tem(t, /Do valor total ajustado na Cláusula 1, R\$ 26\.000,00 \(vinte e seis mil reais\) correspondem aos honorários advocatícios, que serão repassados pela Exequente aos advogados, em parcela única de R\$ 26\.000,00 \(vinte e seis mil reais\), com vencimento em 15 de setembro de 2027, na conta indicada na Cláusula 2, mediante a emissão da respectiva nota fiscal/, 'B: honorários inclusos repassados mediante nota fiscal, em parcela única');
tem(t, /Hygor Lima.*OAB\/GO n\.º 12345.*Ana Beatriz Souza.*OAB\/GO n\.º 23456.*Carlos Eduardo Prado.*OAB\/GO n\.º 34567/, 'B: assinam os dois advogados do escritório e o da outra parte');
tem(t, /Exequente.*Executado/, 'B: partes assinam com o tratamento');

// ---- Modelo C (estrutura): compra e venda com compensação + saldo em 2 parcelas; honorários inclusos pagos direto; ato cooperativo
const Cm = base({
  fase: 'execucao', total: 100000, juros: { taxaMensal: 1, atoCooperativo: true },
  blocos: [
    { tipo: 'compra', bem: 'milho em grãos', quantidade: 60000, unidade: 'kg', valor: 70000, repasseValor: 20000, repasseData: '2027-03-15' },
    { tipo: 'parcelas', quantidade: 2, valorTotal: 50000, primeiroVencimento: '2027-06-10', intervalo: 1 }],
  honorarios: { modo: 'inclusos_diretos', valor: 8000, parcelas: 3, primeiroVencimento: '2027-04-10' },
});
t = texto(Cm);
check(!t.startsWith('ERRO'), 'C: o servidor aceita (' + t.slice(0, 120) + ')');
tem(t, /compra e venda, pela Exequente, de 60\.000 kg de milho em grãos \(equivalentes a 1\.000 sacas de 60 kg\), de propriedade do Executado, pelo preço total de R\$ 70\.000,00 \(setenta mil reais\), o que corresponde a R\$ 70,00 por saca, dos quais R\$ 20\.000,00 \(vinte mil reais\) serão repassados ao Executado até 15 de março de 2027 e R\$ 50\.000,00 \(cinquenta mil reais\) ficarão retidos pela Exequente/, 'C: compra e venda com parte repassada e parte retida');
tem(t, /02 \(duas\) parcelas mensais e consecutivas de R\$ 25\.000,00/, 'C: saldo em duas parcelas iguais');
tem(t, /juros de 1% \(um por cento\) ao mês, com a finalidade exclusiva de recompor o saldo devedor, sem que isso descaracterize o ato cooperativo/, 'C: juros só para recompor, sem descaracterizar o ato cooperativo');
tem(t, /serão pagos pelo Executado diretamente ao advogado, em 03 \(três\) parcelas mensais e consecutivas, sendo as 02 \(duas\) primeiras de R\$ 2\.666,66 .* e a última de R\$ 2\.666,68/, 'C: honorários inclusos pagos direto, em 3 parcelas, sem perder centavo');
check(planoPagamento(Cm).dif === 0, 'C: soma fecha em centavos');

// ---- cenários simples
t = texto(base({ total: 5000, blocos: [{ tipo: 'unica', valor: 5000, data: '2027-01-10' }] }));
tem(t, /pagamento em parcela única de R\$ 5\.000,00 \(cinco mil reais\), com vencimento em 10 de janeiro de 2027/, '1: pagamento único');
tem(t, /Cada parte arcará com os honorários de seus respectivos advogados/, '1: sem honorários');
tem(t, /Dos honorários advocatícios/, '1: a cláusula de honorários aparece mesmo sem valor (cada um arca com os seus)');
t = texto(base({ total: 5000, blocos: [{ tipo: 'parcelas', quantidade: 10, valor: 500, primeiroVencimento: '2027-01-10' }] }));
tem(t, /10 \(dez\) parcelas mensais e consecutivas de R\$ 500,00 \(quinhentos reais\) cada, vencendo a primeira em 10 de janeiro de 2027 e as demais nas mesmas datas dos meses seguintes, até a última, em 10 de outubro de 2027/, '2: 10 parcelas iguais');
t = texto(base({ total: 7000, blocos: [{ tipo: 'entrada', meio: 'pix', valor: 1000, data: '2027-01-05' }, { tipo: 'parcelas', quantidade: 6, valor: 1000, primeiroVencimento: '2027-02-05' }] }));
tem(t, /a\) entrada de R\$ 1\.000,00 \(mil reais\), a ser paga pelo Executado até 5 de janeiro de 2027, por Pix ou transferência|a\) entrada de R\$ 1\.000,00 \(mil reais\), a ser paga pelo Executado até 5 de janeiro de 2027, por transferência ou Pix/, '3: entrada por Pix');
tem(t, /b\) pagamento em 06 \(seis\) parcelas mensais/, '3: parcelas depois da entrada, com letras a) b)');
t = texto(base({ total: 1000, blocos: [{ tipo: 'parcelas', quantidade: 1, valor: 1000, primeiroVencimento: '2027-01-10' }] }));
tem(t, /pagamento em parcela única de R\$ 1\.000,00/, 'uma parcela vira "parcela única", não "01 parcelas"');
t = texto(base({ total: 3000, blocos: [{ tipo: 'unica', valor: 3000, data: '2027-01-10' }], desconto: { percentual: 30, ate: '2027-01-05' } }));
tem(t, /Se o pagamento integral for efetuado até 5 de janeiro de 2027, a Exequente concederá desconto de 30% \(trinta por cento\) sobre o valor total, que passará a ser de R\$ 2\.100,00 \(dois mil e cem reais\)/, '6: desconto condicional');
// cliente DEVEDOR, parte feminina, termos Autor/Réu, fase de conhecimento (art. 90 § 3º e art. 313, II)
t = texto(base({ fase: 'conhecimento', termos: 'autor', nossoLado: 'devedor', credores: [FULANO()], devedores: [MARIA()], advogados: [ADV2()], advogadoContrario: EXT(), honorarios: { modo: 'adicionais', valor: 600, parcelas: 1, primeiroVencimento: '2027-01-30' } }));
check(!t.startsWith('ERRO'), '12: cliente devedor aceito (' + t.slice(0, 120) + ')');
tem(t, /\(Autor\).*\(Ré\)/, '12: Autor/Ré (gênero certo)');
tem(t, /A Ré reconhece e confessa dever ao Autor/, '12: "A Ré … ao Autor"');
tem(t, /em parcela única de R\$ 600,00 \(seiscentos reais\), com vencimento em 30 de janeiro de 2027, por depósito ou transferência na conta do advogado/, '12: honorários em parcela única, a conta é do advogado da outra parte (beneficiário)');
tem(t, /art\. 90, § 3\.º/, '12: fase de conhecimento pede dispensa das custas pelo art. 90 § 3º');
tem(t, /art\. 313, II/, '12: suspensão na fase de conhecimento pelo art. 313, II');
nao(t, /Executad|Exequente/, '12: não mistura tratamento de outro par');
tem(t, /Ré(?![\p{L}])/u, '12: assinatura da ré com o tratamento no feminino');
// plural: dois devedores, uma credora
t = texto(base({ termos: 'requerente', devedores: [FULANO(), MARIA()] }));
tem(t, /\(Requerente\).*\(Requeridos\)/, '13: Requerente/Requeridos (plural misto no masculino)');
tem(t, /Os Requeridos reconhecem e confessam dever à Requerente/, '13: verbo no plural');
tem(t, /Fulano de Tal.*Maria Exemplo da Silva|FULANO DE TAL.*MARIA EXEMPLO DA SILVA/i, '13: os dois assinam');
t = texto(base({ termos: 'credor', credores: [MARIA(), { ...MARIA(), nome: 'Joana Exemplo' }], devedores: [FULANO()] }));
tem(t, /\(Credoras\).*\(Devedor\)/, '13: Credoras (plural feminino)');
tem(t, /as Credoras aceitam recebê-lo/i, '13: "as Credoras aceitam"');
// pedido de extinção, cláusulas desligadas, multa editável, disposições específicas
t = texto(base({ pedido: 'extinguir', clausulas: { baixaRestricoes: false, custas: false, renuncia: false, quitacao: false, multa: { ativa: true, percentual: 10 } }, especificas: [{ titulo: 'Da garantia', texto: 'A penhora sobre o veículo fica mantida até a quitação.\nOcorrida a quitação, será levantada.' }, { texto: 'Cláusula livre sem título.' }] }));
check(!t.startsWith('ERRO'), '14: aceito (' + t.slice(0, 120) + ')');
nao(t, /Da baixa de restrições|Das custas|Da renúncia|Da quitação/, '14: cláusulas desligadas não aparecem');
tem(t, /multa de 10% \(dez por cento\)/, '14: multa editável');
tem(t, /Da garantia\. A penhora sobre o veículo fica mantida até a quitação\./, '14: disposição específica com título');
tem(t, /Ocorrida a quitação, será levantada\./, '14: segundo parágrafo da disposição');
tem(t, /Cláusula livre sem título\./, '14: disposição sem título');
tem(t, /extinção do processo com resolução do mérito/, '14: pedido de extinção');
nao(t, /art\. 922/, '14: extinção não fala em suspensão');
{ const n = [...t.matchAll(/(\d+)\. (Do acordo|Dos dados|Dos honorários|Do descumprimento|Da garantia|Cláusula livre)/g)].map((m) => m[1]).join(); check(n === '1,2,3,4,5,6', 'as cláusulas se numeram sozinhas em sequência (' + n + ')'); }
// multa desligada
t = texto(base({ clausulas: { multa: { ativa: false } } })); nao(t, /Do descumprimento/, 'multa/descumprimento desligado');

// ---- validações
check(/soma dos pagamentos/.test(erro(base({ total: 5000, blocos: [{ tipo: 'unica', valor: 4999.99, data: '2027-01-10' }] })) || ''), 'recusa soma que não fecha por um centavo');
check(/Informe o valor total/.test(erro(base({ total: 0 })) || ''), 'recusa total zero');
check(/Escolha a fase/.test(erro(base({ fase: 'x' })) || ''), 'recusa fase inválida');
check(/tratamento das partes/.test(erro(base({ termos: 'x' })) || ''), 'recusa tratamento inválido');
check(/Informe a conta/.test(erro(base({ contas: {} })) || ''), 'recusa pagamento por Pix/parcela sem conta de quem recebe');
check(!erro(base({ total: 240000, blocos: [{ tipo: 'dacao', bem: 'gado', quantidade: 100, unidade: 'cabeca', valor: 240000, dataEntrega: '2027-03-01' }], contas: {} })), 'dação sem nenhum pagamento em dinheiro não exige conta');
check(/menores que o valor total/.test(erro(base({ honorarios: { modo: 'inclusos_diretos', valor: 5000, parcelas: 1, primeiroVencimento: '2027-02-01' } })) || ''), 'honorários inclusos não passam do total');
check(/1 a 60 parcelas/.test(erro(base({ honorarios: { modo: 'adicionais', valor: 500, parcelas: 0, primeiroVencimento: '2027-02-01' } })) || ''), 'honorários: pelo menos 1 parcela');
check(/outra parte, que recebe os honorários/.test(erro(base({ nossoLado: 'devedor', honorarios: { modo: 'adicionais', valor: 500, parcelas: 1, primeiroVencimento: '2027-02-01' } })) || ''), 'cliente devedor com honorários exige o advogado da outra parte');
check(/data da entrada/.test(erro(base({ total: 100, blocos: [{ tipo: 'entrada', meio: 'pix', valor: 100 }] })) || ''), 'entrada por Pix exige data');
check(/até quando/.test(erro(base({ total: 100, blocos: [{ tipo: 'entrada', meio: 'penhora', valor: 100, subsidiaria: true }] })) || ''), 'subsidiária exige data');
check(/Escolha o pedido final/.test(erro(base({ pedido: 'x' })) || ''), 'recusa pedido inválido');
check(/oito pagamentos/.test(erro(base({ blocos: [] })) || ''), 'recusa zero pagamentos');
check(/Informe a data da minuta/.test(erro(base({ data: 'x' })) || ''), 'recusa data inválida');
// o texto vindo do pedido nunca entra com marcação
{ const e = base({ especificas: [{ texto: 'Teste <script>alert(1)</script>' }] }); const limpo = montarHtml('acordo', JSON.parse(JSON.stringify(e).replace(/[<>]/g, '')), {}, (x) => x, ''); check(!/<script>alert/.test(limpo), 'sem marcação do pedido (o servidor já tira < e >)'); }

// ---- Fase 4a: termo EXTRAJUDICIAL (instrumento particular) e prova de que o JUDICIAL não mudou
{
  const sha = (d) => createHash('sha256').update(montarHtml('acordo', d, {}, (x) => x, '')).digest('hex').slice(0, 16);
  // fotografia do HTML judicial tirada ANTES da Fase 4a: se mudar um byte, o termo judicial foi alterado sem querer
  check(sha(base()) === '6dfd1465ab6574dc', 'judicial: texto básico idêntico ao de antes da Fase 4a');
  check(sha(base({ total: 8700.05, ajustarCentavos: true, blocos: [{ tipo: 'entrada', meio: 'penhora', valor: 3000, data: '2027-01-20', subsidiaria: true, subsidiariaData: '2027-02-10' }, { tipo: 'parcelas', quantidade: 7, valor: 800, primeiroVencimento: '2027-04-10' }], honorarios: { modo: 'adicionais', valor: 587.07, parcelas: 2, primeiroVencimento: '2027-02-15' } })) === 'a4d825e70a89f1af', 'judicial: entrada por penhora + parcelas + honorários idêntico ao de antes');
  check(sha(base({ fase: 'conhecimento', termos: 'autor', total: 6000, blocos: [{ tipo: 'dacao', bem: 'milho', quantidade: 100, unidade: 'saca', valor: 6000, local: 'Armazém X', despesas: 'devedor', revenda: true }], pedido: 'extinguir', honorarios: { modo: 'sem' }, desconto: { percentual: 5, ate: '2027-01-05' }, juros: { taxaMensal: 1 } })) === 'f6f63f5660fd63f3', 'judicial: dação + desconto + juros + extinguir idêntico ao de antes');

  const T1 = () => ({ nome: 'Joana Exemplo da Silva', cpf: '123.456.789-09' }), T2 = () => ({ nome: 'Marcos Exemplo Souza', cpf: '529.982.247-25' });
  const X = (o = {}) => base({ tipo: 'extrajudicial', autos: undefined, fase: undefined, pedido: undefined, termos: 'credor', foro: 'Comarca de Rio Verde/GO', objeto: 'contrato de fornecimento de leite, firmado em 10/03/2025.', testemunhas: [T1(), T2()],
    total: 5000, blocos: [{ tipo: 'entrada', meio: 'pix', valor: 1000, data: '2027-02-01' }, { tipo: 'parcelas', quantidade: 4, valor: 1000, primeiroVencimento: '2027-03-10' }], ...o });
  const x = texto(X());
  check(!x.startsWith('ERRO'), 'extrajudicial: o servidor aceita (' + x.slice(0, 140) + ')');
  tem(x, /TERMO DE ACORDO EXTRAJUDICIAL/, 'extra: título do termo');
  tem(x, /Pelo presente instrumento particular,.*pessoa jurídica de direito privado, inscrita no CNPJ sob o n\.º 11\.222\.333\/0001-81 \(Credora\) e .*inscrito no CPF sob o n\.º 529\.982\.247-25 \(Devedor\)/, 'extra: partes identificadas pelo CPF/CNPJ');
  tem(x, /arts\. 840 e seguintes do Código Civil/, 'extra: transação (art. 840 CC)');
  tem(x, /dever à Credora o valor total de R\$ 5\.000,00 \(cinco mil reais\), decorrente de contrato de fornecimento de leite, firmado em 10\/03\/2025, e a Credora aceita recebê-lo, para prevenir ou terminar o litígio/, 'extra: origem do débito sem ponto sobrando');
  tem(x, /Do título executivo\. Este termo, assinado pelas partes e por duas testemunhas, constitui título executivo extrajudicial, nos termos do art\. 784, III, do Código de Processo Civil/, 'extra: cláusula do título executivo');
  tem(x, /Do foro\. Fica eleito o foro da Comarca de Rio Verde\/GO/, 'extra: foro de eleição (sem repetir "Comarca de")');
  tem(x, /por duas testemunhas|na presença das duas testemunhas abaixo/, 'extra: fecho com testemunhas');
  tem(x, /Joana Exemplo da Silva.*Testemunha · CPF n\.º 123\.456\.789-09.*Marcos Exemplo Souza.*Testemunha · CPF n\.º 529\.982\.247-25/, 'extra: duas testemunhas na assinatura');
  tem(x, /Cooperativa Exemplo de Laticínios.*Fulano de Tal.*Joana Exemplo.*Marcos Exemplo.*Hygor Lima/, 'extra: ordem das assinaturas (partes, testemunhas, advogados)');
  nao(x, /Autos n\.º|Vossa Excelência|homologa|JUIZ|Nestes termos, pedem deferimento|Das custas|Da renúncia|nestes autos|SISBAJUD|alvará/i, 'extra: nada de processo, juízo, homologação, custas, renúncia');
  tem(x, /podendo a Credora exigir, inclusive por execução, o valor remanescente/, 'extra: descumprimento fala em execução (não em prosseguir o feito)');
  tem(x, /quitação quanto ao débito objeto deste termo/, 'extra: quitação do débito do termo');
  // foro em branco usa a cidade; dação sem homologação
  tem(texto(X({ foro: '', objeto: undefined })), /foro da Comarca de Rio Verde, para dirimir/, 'extra: foro em branco usa a cidade da assinatura');
  nao(texto(X({ objeto: undefined })), /decorrente de/, 'extra: sem origem do débito, a frase não aparece');
  const dc = texto(X({ total: 6000, blocos: [{ tipo: 'dacao', bem: 'milho', quantidade: 100, unidade: 'saca', valor: 6000, despesas: 'devedor', revenda: true }], honorarios: { modo: 'sem' }, contas: {} }));
  tem(dc, /A tradição dos bens ocorrerá na assinatura deste termo/, 'extra: dação sem a palavra "homologação"'); nao(dc, /homologa/i, 'extra: dação não cita homologação');
  // cláusulas ligam/desligam e as específicas entram ANTES do foro (o foro fecha)
  const es = texto(X({ especificas: [{ titulo: 'Das garantias', texto: 'Fica constituída a garantia X.' }], clausulas: { quitacao: false, baixaRestricoes: false, multa: { ativa: false } } }));
  tem(es, /Do título executivo.*Das garantias\..*Do foro/, 'extra: específicas entram antes do foro'); nao(es, /Da quitação|Da baixa|Do descumprimento/, 'extra: cláusulas desligadas somem');
  // validação
  check(/duas testemunhas/.test(erro(X({ testemunhas: [T1()] })) || ''), 'extra: recusa com uma testemunha só');
  check(/duas testemunhas/.test(erro(X({ testemunhas: [T1(), { nome: 'Sem CPF', cpf: '' }] })) || ''), 'extra: recusa testemunha sem CPF');
  check(/CPF de Fulano de Tal/.test(erro(X({ devedores: [{ nome: 'Fulano de Tal', sexo: 'M' }] })) || ''), 'extra: recusa parte sem CPF');
  check(/CNPJ de Cooperativa/.test(erro(X({ credores: [{ tipo: 'pj', nome: 'Cooperativa Exemplo', sexo: 'F' }] })) || ''), 'extra: recusa empresa sem CNPJ');
  check(/só pode ser paga por Pix/.test(erro(X({ blocos: [{ tipo: 'entrada', meio: 'penhora', valor: 5000, data: '2027-02-01' }] })) || ''), 'extra: entrada por penhora/depósito não vale fora do processo');
  check(/judicial ou extrajudicial/.test(erro(X({ tipo: 'particular' })) || ''), 'tipo desconhecido é recusado');
  check(erro(X({ autos: undefined, juizo: undefined })) === null, 'extra: não pede autos, juízo, fase nem pedido');
  check(/número dos autos/.test(erro(base({ autos: '' })) || ''), 'judicial continua pedindo os autos');
}

// ---- a ficha (cliente/acordo-ficha.js): a conta e a conferência da tela dão o mesmo resultado do servidor
{
  const src = readFileSync(new URL('../cliente/qualificacao.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('../cliente/acordo-ficha.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('../cliente/acordo-credito.js', import.meta.url), 'utf8');
  const F = new Function(src + ';return { acValidar, acPlano, acDados, acNovo, qlMontarAcordo, acrDoTermo, acrResumo, acrAddMeses };')();
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const dif = (rot, d) => { const a = F.acValidar(clone(d)), b = validarAcordo(clone(d)); check(a === b, `ficha e servidor concordam: ${rot}  [ficha: ${a} | servidor: ${b}]`); };
  const M = base({ total: 12700.05, blocos: [{ tipo: 'entrada', meio: 'pix', valor: 1000, data: '2026-12-20' }, { tipo: 'parcelas', quantidade: 2, valor: 400, primeiroVencimento: '2027-01-10', intervalo: 1 }, { tipo: 'parcelas', quantidade: 7, valorTotal: 4900.05, primeiroVencimento: '2027-03-10' }, { tipo: 'dacao', bem: 'milho', quantidade: 100, unidade: 'saca', valor: 6000, dataEntrega: '2027-04-30', local: 'Armazém Exemplo' }], honorarios: { modo: 'adicionais', valor: 1200, parcelas: 1, primeiroVencimento: '2027-01-19' } });
  dif('termo completo', M);
  dif('sem autos', { ...M, autos: '' }); dif('fase inválida', { ...M, fase: 'x' }); dif('soma não fecha', { ...M, total: 12700 }); dif('soma não fecha, ajustando', { ...M, total: 12700.04, ajustarCentavos: true });
  dif('sem advogado', { ...M, advogados: [] }); dif('sem sexo da parte', { ...M, devedores: [{ nome: 'Fulano de Tal' }] }); dif('honorários parcela 0', { ...M, honorarios: { modo: 'adicionais', valor: 1200, parcelas: 0, primeiroVencimento: '2027-01-19' } });
  dif('honorários inclusos maiores que o total', { ...M, honorarios: { modo: 'inclusos_diretos', valor: 99999, parcelas: 1, primeiroVencimento: '2027-01-19' } }); dif('sem conta do credor', { ...M, contas: { advogado: CONTA_A() } });
  dif('sem conta dos honorários', { ...M, contas: { credor: CONTA_C() } }); dif('multa 200%', { ...M, clausulas: { multa: { ativa: true, percentual: 200 } } }); dif('pedido inválido', { ...M, pedido: 'x' });
  dif('desconto sem data', { ...M, desconto: { percentual: 5 } }); dif('juros 50%', { ...M, juros: { taxaMensal: 50 } }); dif('específica vazia', { ...M, especificas: [{ texto: '' }] });
  dif('entrada por penhora sem data e sem subsidiária', { ...M, blocos: [{ tipo: 'entrada', meio: 'penhora', valor: 12700.05 }], contas: { advogado: CONTA_A() } });
  dif('compra com repasse maior que o preço', { ...M, total: 5000, blocos: [{ tipo: 'compra', bem: 'milho', quantidade: 10, unidade: 'saca', valor: 100, repasseValor: 200 }], honorarios: { modo: 'sem' } });
  dif('cliente devedor sem advogado da outra parte', { ...M, nossoLado: 'devedor' });
  { const XT = [{ nome: 'Joana Exemplo da Silva', cpf: '123.456.789-09' }, { nome: 'Marcos Exemplo Souza', cpf: '529.982.247-25' }];
    const MX = { ...M, tipo: 'extrajudicial', autos: undefined, fase: undefined, pedido: undefined, termos: 'credor', foro: 'Rio Verde/GO', testemunhas: XT, blocos: [{ tipo: 'entrada', meio: 'pix', valor: 1000, data: '2026-12-20' }, { tipo: 'parcelas', quantidade: 2, valor: 400, primeiroVencimento: '2027-01-10', intervalo: 1 }, { tipo: 'parcelas', quantidade: 7, valorTotal: 4900.05, primeiroVencimento: '2027-03-10', intervalo: 1 }, { tipo: 'dacao', bem: 'milho', quantidade: 100, unidade: 'saca', valor: 6000, despesas: 'devedor' }] };
    dif('extra completo', MX); dif('extra sem testemunha', { ...MX, testemunhas: [XT[0]] }); dif('extra testemunha sem cpf', { ...MX, testemunhas: [XT[0], { nome: 'X', cpf: '' }] });
    dif('extra parte sem cpf', { ...MX, devedores: [{ nome: 'Fulano de Tal', sexo: 'M' }] }); dif('extra empresa sem cnpj', { ...MX, credores: [{ tipo: 'pj', nome: 'Coop', sexo: 'F' }] });
    dif('extra entrada por penhora', { ...MX, blocos: [{ tipo: 'entrada', meio: 'penhora', valor: 12700.05 }] }); dif('extra tipo inválido', { ...MX, tipo: 'x' }); dif('extra foro longo', { ...MX, foro: 'x'.repeat(130) });
    dif('extra origem longa', { ...MX, objeto: 'x'.repeat(301) }); dif('extra soma não fecha', { ...MX, total: 12700 }); }
  // plano: mesmas somas e ajuste da última parcela
  for (const d of [M, { ...M, total: 12700.04, ajustarCentavos: true }, { ...M, total: 12700.9 }]) { const a = F.acPlano(clone(d)), b = planoPagamento(clone(d)); check(a.soma === b.soma && a.dif === b.dif && a.ajustado === b.ajustado, 'a soma da ficha é a do servidor'); }

  // crédito do cliente (cronograma do acordo): soma = total do termo, datas dos meses curtos, sentido, e nunca com plano aberto
  { const cr = F.acrDoTermo(clone(M)), pl = planoPagamento(clone(M));
    check(!!cr && cr.total === pl.total && cr.itens.reduce((t, i) => t + i.valor, 0) === pl.total && cr.sentido === 'receber', 'crédito: os itens somam exatamente o total do termo (' + (cr && cr.total) + ')');
    check(cr.itens.filter((i) => i.k === 'parcela').length >= 2 && cr.itens.every((i) => Number.isInteger(i.valor) && i.valor > 0 && i.pago === false), 'crédito: parcelas viram itens em centavos inteiros, todos em aberto');
    check(F.acrDoTermo({ ...clone(M), nossoLado: 'devedor' }).sentido === 'pagar', 'crédito: cliente devedor = a pagar');
    check(F.acrDoTermo({ ...clone(M), total: 12700 }) === null, 'crédito: com a soma aberta não gera cronograma');
    const m31 = F.acrDoTermo({ ...clone(M), total: 300, blocos: [{ tipo: 'parcelas', quantidade: 3, valor: 100, primeiroVencimento: '2027-01-31', intervalo: 1 }], honorarios: { modo: 'sem' } });
    check(m31.itens.map((i) => i.data).join() === '2027-01-31,2027-02-28,2027-03-31', 'crédito: dia 31 cai no último dia do mês curto (' + m31.itens.map((i) => i.data).join() + ')');
    const rs = F.acrResumo({ itens: [{ valor: 100, pago: true, data: '2020-01-01' }, { valor: 250, pago: false, data: '2020-02-01' }, { valor: 50, pago: false, data: '2999-01-01' }] });
    check(rs.pago === 100 && rs.falta === 300 && rs.total === 400 && rs.atrasados === 1 && rs.proximo.valor === 250, 'crédito: resumo (pago, falta, atrasados, próximo)'); }

  // o que a tela preenche → dados do servidor → texto
  const f = { local: 'Rio Verde', data: '2026-12-20', ac: { ...F.acNovo(), autos: '0001234-56.2026.8.09.0107', vara: '1ª Vara Cível da Comarca de Rio Verde', fase: 'cumprimento', termos: 'exequente', lado: 'credor', total: '12.700,05',
    contras: [{ nome: 'Fulano de Tal', tipo: 'pf', sexo: 'M', doc: '529.982.247-25' }],
    blocos: [{ tipo: 'entrada', valor: '1.000,00', meio: 'pix', data: '2026-12-20', subsidiaria: false, subsidiariaData: '' }, { tipo: 'parcelas', quantidade: '2', modo: 'cada', valor: '400,00', primeiroVencimento: '2027-01-10', intervalo: '1', rotulo: '' },
      { tipo: 'parcelas', quantidade: '7', modo: 'total', valor: '4.900,05', primeiroVencimento: '2027-03-10', intervalo: '1', rotulo: '' },
      { tipo: 'dacao', bem: 'milho', quantidade: '100', unidade: 'saca', valor: '6.000,00', local: 'Armazém Exemplo', dataEntrega: '2027-04-30', despesas: 'devedor', tradicaoAntecipada: false, revenda: true, mostrarSacas: true }],
    hon: { modo: 'adicionais', valor: '1.200,00', parcelas: '1', vencimento: '2027-01-19' },
    contas: { credor: { banco: 'Banco Exemplo', agencia: '0001', conta: '12345-6', tipo: 'corrente', pix: 'financeiro@exemplo.test', titular: 'Cooperativa Exemplo', doc: '' }, advogado: { banco: '', agencia: '', conta: '', tipo: 'corrente', pix: 'adv@exemplo.test', titular: '', doc: '' }, devedor: { banco: '', agencia: '', conta: '', tipo: 'corrente', pix: '', titular: '', doc: '' } } } };
  const pessoas = [{ tipo: 'pj', nome: 'Cooperativa Exemplo de Laticínios', cnpj: '11.222.333/0001-81', sexo: 'F' }], advs = [{ advogado: ADV1() }];
  let r = F.qlMontarAcordo(f, pessoas, advs, { data: f.data, local: f.local }, []);
  check(r.faltando.length === 0, 'ficha preenchida: nada falta  [' + r.faltando + ']');
  check(!validarDados('acordo', clone(r.dados)), 'ficha preenchida: o servidor aceita os dados');
  const tx = texto(r.dados); tem(tx, /em parcela única de R\$ 1\.200,00/, 'ficha: honorários em parcela única saem no texto'); tem(tx, /JUIZ\(A\) DE DIREITO DA 1ª VARA CÍVEL/i, 'ficha: a vara vira o endereçamento'); tem(tx, /100 sacas de milho/, 'ficha: bem entregue sai no texto');
  { const fx = clone(f); fx.ac.tipo = 'extrajudicial'; fx.ac.foro = 'Rio Verde/GO'; fx.ac.objeto = 'contrato de fornecimento de leite'; fx.ac.testemunhas = [{ nome: 'Joana Exemplo da Silva', cpf: '12345678909' }, { nome: 'Marcos Exemplo Souza', cpf: '529.982.247-25' }];
    fx.ac.blocos[0].meio = 'pix'; fx.ac.contras[0].doc = '52998224725';
    const rx = F.qlMontarAcordo(fx, pessoas, advs, { data: fx.data, local: fx.local }, []);
    check(rx.faltando.length === 0, 'ficha extrajudicial: nada falta  [' + rx.faltando + ']');
    check(rx.dados.tipo === 'extrajudicial' && rx.dados.autos === undefined && rx.dados.fase === undefined && rx.dados.pedido === undefined && rx.dados.juizo === undefined && rx.dados.termos === 'credor', 'ficha extrajudicial: não manda autos, fase, juízo nem pedido');
    check(rx.dados.testemunhas[0].cpf === '123.456.789-09' && rx.dados.devedores[0].cpf === '529.982.247-25', 'ficha extrajudicial: CPF completo ganha a máscara (testemunha e parte)');
    check(!validarDados('acordo', clone(rx.dados)), 'ficha extrajudicial: o servidor aceita os dados');
    tem(texto(rx.dados), /TERMO DE ACORDO EXTRAJUDICIAL/, 'ficha extrajudicial: sai o texto extrajudicial');
    const fy = clone(fx); fy.ac.testemunhas[1].cpf = ''; check(/duas testemunhas/.test(F.qlMontarAcordo(fy, pessoas, advs, { data: fy.data, local: fy.local }, []).faltando.join()), 'ficha extrajudicial: falta testemunha aparece em "falta para gerar"');
    const fz = clone(f); check(F.qlMontarAcordo(fz, pessoas, advs, { data: fz.data, local: fz.local }, []).dados.tipo === undefined, 'ficha judicial: não manda o campo "tipo" (dados idênticos aos de antes)'); }
  // sem soma: avisa
  const f2 = clone(f); f2.ac.total = '12.700,00'; r = F.qlMontarAcordo(f2, pessoas, advs, { data: f2.data, local: f2.local }, []);
  check(r.faltando.length === 1 && /não fecha/.test(r.faltando[0]), 'ficha: soma errada aparece em "falta para gerar"');
  f2.ac.total = '12.700,04'; f2.ac.ajustar = true; r = F.qlMontarAcordo(f2, pessoas, advs, { data: f2.data, local: f2.local }, []); check(r.faltando.length === 0, 'ficha: "ajustar na última parcela" fecha a soma');
  // parte contrária sem nome; cliente devedor
  const f3 = clone(f); f3.ac.contras[0].nome = ''; r = F.qlMontarAcordo(f3, pessoas, advs, { data: f3.data, local: f3.local }, []); check(r.faltando.length === 1, 'ficha: sem nome da parte contrária não gera');
  const f4 = clone(f); f4.ac.lado = 'devedor'; f4.ac.advContra = { ativo: true, nome: 'Carlos Eduardo Prado', sexo: 'M', oabNumero: '34.567', oabUf: 'go' }; r = F.qlMontarAcordo(f4, pessoas, advs, { data: f4.data, local: f4.local }, []);
  check(r.faltando.length === 0 && r.dados.devedores[0].nome.startsWith('Cooperativa') && r.dados.credores[0].nome === 'Fulano de Tal' && r.dados.advogadoContrario.oab.uf === 'GO', 'ficha: cliente devedor troca os lados e aceita o advogado da outra parte');
}

console.log(falhas ? `termo-acordo: ${falhas} falha(s)` : 'termo-acordo: ok');
process.exit(falhas ? 1 : 0);
