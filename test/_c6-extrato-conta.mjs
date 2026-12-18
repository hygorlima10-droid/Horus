// Linhas de um extrato do C6 no layout "Extrato da conta" (como o PDF novo do app/site), com dados inventados.
// Cada pedaço: [texto, x] ou [texto, xDireita, 'd'] (alinhado pela borda direita). Os saldos fecham: cada "Saldo contábil do dia" = o anterior + os lançamentos do grupo.
const W = 6.2, L = (...cs) => cs.map(([t, x, d]) => ({ s: t, x: d ? x - t.length * W : x, w: t.length * W }));
const COL = { d1: 56, d2: 150, tipo: 242, desc: 362, val: 862 };
const lin = (d1, d2, tipo, desc, v) => L([d1, COL.d1], [d2, COL.d2], [tipo, COL.tipo], [desc, COL.desc], [v, COL.val, 'd']);
const dia = (txt, v) => L([txt, 56], [v, COL.val, 'd']);
const cab = () => [L(['Data', COL.d1], ['Data', COL.d2], ['Tipo', COL.tipo], ['Descrição', COL.desc], ['Valor', COL.val, 'd']), L(['da transação', COL.d1], ['de processamento', COL.d2])];
export function linhasC6Conta({ saldoFinalCab = 'R$ 5.194,90', ultimoDia = 'R$ 5.194,90', quebraPagina = true } = {}) {
  return [
    L(['Extrato da conta', 780, 'd']), L(['EMPRESA EXEMPLO ADVOCACIA • CNPJ: 11.222.333/0001-81', 840, 'd']), L(['Agência: 1 • Conta: 123456789', 840, 'd']), L(['Exportado em 03/12/26 às 11:34', 840, 'd']),
    L(['Período da Exportação', 70], ['Saldo no dia da exportação', 500]),
    L(['18/11/2026 a 03/12/2026', 70], [saldoFinalCab, 500]),
    L(['Novembro 2026', 56], ['(18/11/2026 - 30/11/2026)', 130], ['Entradas: R$ 12.806,99', 560], ['•', 690], ['Saídas: R$ 9.000,56', 720]),
    ...cab(),
    lin('19/11', '19/11', 'Entrada PIX', 'Pix recebido c6 de CLIENTE UM LTDA', 'R$ 9.000,00'),
    dia('Saldo contábil do dia 19/11/26', 'R$ 4.870,47'),
    lin('21/11', '23/11', 'Pagamento', 'SIMPLES NACIONAL', '-R$ 398,36'),
    lin('21/11', '23/11', 'Pagamento', 'FORNECEDOR EXEMPLO LTDA', '-R$ 210,00'),
    lin('21/11', '23/11', 'Entrada PIX', 'Pix recebido de FULANO DE TAL', 'R$ 750,00'),
    lin('21/11', '23/11', 'Saída PIX', 'Pix enviado para BELTRANO SILVA', '-R$ 100,00'),
    lin('21/11', '23/11', 'Saída PIX', 'Pix enviado para CICLANO SOUZA 05194107188', '-R$ 184,00'),
    dia('Saldo contábil do dia 23/11/26', 'R$ 4.728,11'),
    lin('24/11', '24/11', 'Entrada PIX', 'Pix recebido c6 de CLIENTE UM LTDA', 'R$ 1.393,00'),
    lin('24/11', '24/11', 'Saída PIX', 'Pix enviado para SOCIO EXEMPLO', '-R$ 600,00'),
    lin('24/11', '24/11', 'Saída PIX', 'Pix enviado para SOCIO EXEMPLO', '-R$ 424,22'),
    lin('24/11', '24/11', 'Saída PIX', 'Pix enviado para SOCIO EXEMPLO', '-R$ 285,15'),
    dia('Saldo contábil do dia 24/11/26', 'R$ 4.811,74'),
    lin('25/11', '25/11', 'Saída PIX', 'Pix enviado para LANCHES E CONVENIENCIA', '-R$ 19,50'),
    lin('25/11', '25/11', 'Saída PIX', 'Pix enviado para RESTAURANTE EXEMPLO LTDA', '-R$ 48,47'),
    lin('25/11', '25/11', 'Saída PIX', 'Pix enviado para PADARIA', '-R$ 25,50'),
    lin('25/11', '25/11', 'Saída PIX', 'Pix enviado para ESTACIONAMENTO', '-R$ 18,96'),
    dia('Saldo contábil do dia 25/11/26', 'R$ 4.699,31'),
    lin('26/11', '26/11', 'Entrada PIX', 'Pix recebido c6 de OUTRA SOCIEDADE INDIVIDUAL', 'R$ 847,87'),
    lin('26/11', '26/11', 'Entrada PIX', 'Pix recebido de SOCIO EXEMPLO', 'R$ 5.048,62'),
    lin('26/11', '26/11', 'Outros gastos', 'CDB C6 LIM.GARANT.', '-R$ 5.048,00'),
    lin('26/11', '26/11', 'Outros gastos', 'CDB C6 LIM.GARANT.', '-R$ 1.223,00'),
    lin('26/11', '26/11', 'Saída PIX', 'Pix enviado para SOCIO EXEMPLO', '-R$ 2.175,40'),
    dia('Saldo contábil do dia 26/11/26', 'R$ 2.149,40'),
    lin('30/11', '30/11', 'Entradas', 'RECEBIMENTO DE TED', 'R$ 1.815,50'),
    dia('Saldo contábil do dia 30/11/26', 'R$ 3.964,90'),
    L(['Dezembro 2026', 56], ['(01/12/2026 - 03/12/2026)', 130], ['Entradas: R$ 4.350,00', 560], ['•', 690], ['Saídas: R$ 3.180,00', 720]),
    ...cab(),
    lin('03/12', '03/12', 'Entrada PIX', 'Pix recebido de CLIENTE DOIS LTDA', 'R$ 3.000,00'),
    lin('03/12', '03/12', 'Entrada PIX', 'Pix recebido de CLIENTE TRES', 'R$ 270,00'),
    lin('03/12', '03/12', 'Entrada PIX', 'Pix recebido de SOCIO EXEMPLO', 'R$ 1.080,00'),
    lin('03/12', '03/12', 'Saída PIX', 'Pix enviado para PESSOA UM', '-R$ 870,00'),
    lin('03/12', '03/12', 'Devolução PIX', 'Devol recebida pix de PESSOA UM', 'R$ 60,00'),
    lin('03/12', '03/12', 'Saída PIX', 'Pix enviado para PESSOA DOIS', '-R$ 810,00'),
    lin('03/12', '03/12', 'Saída PIX', 'Pix enviado para PESSOA TRES', '-R$ 1.500,00'),
    L(['1/2', 56], ['C6 Bank • Av. Nove de Julho, 3186 - Jardim Paulista, São Paulo/SP', 800, 'd']),
    ...(quebraPagina ? cab() : []),
    dia('Saldo contábil do dia 03/12/26', ultimoDia),
    L(['Informações sujeitas à alteração até o final do dia', 56]),
    L(['Atendimento 24 horas', 56], ['Ouvidoria', 362]),
  ];
}
