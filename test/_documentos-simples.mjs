// Dados de teste dos documentos simples (recibo, substabelecimento, declaração de residência, notificação extrajudicial).
const adv = (nome, sexo, numero, soc) => ({ nome, nacionalidade: sexo === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', sexo, oab: { uf: 'GO', numero }, escritorio: 'Rua B, n.º 20, Centro, Rio Verde-GO, CEP 75900-000',
  ...(soc ? { sociedade: { nome: soc[0], cnpj: soc[1], sede: 'Rua C, n.º 30, Centro, Rio Verde-GO' } } : {}) });
export const ADV1 = () => adv('Hygor Lima', 'M', '12345', ['Lima Advogados', '11.111.111/0001-11']);
export const ADV2 = () => adv('Ana Beatriz Souza', 'F', '23456', ['Souza Advocacia', '22.222.222/0001-22']);
export const EXTERNO = () => adv('Carlos Eduardo Prado', 'M', '34567', null);
export const PF = (nome = 'Maria Aparecida dos Santos', sexo = 'F') => ({ nome, cpf: sexo === 'F' ? '529.982.247-25' : '123.456.789-09', sexo });
export const PJ = () => ({ tipo: 'pj', nome: 'A CONSTRUTORA E MULT CASA MATERIAIS PARA CONSTRUCAO LTDA.', cnpj: '00.000.000/0001-91', sexo: 'F' });
const base = { data: '2026-12-02', local: 'Rio Verde' };
export const DOCS = {
  'recibo-pf': ['recibo', { ...base, pagadores: [PF()], advogado: ADV1(), valor: 2333.33, forma: 'pix', referencia: 'parcela 2 de 3 dos honorários advocatícios contratuais da Ação Anulatória de Leilão Extrajudicial', dataPagamento: '2026-12-01' }],
  'recibo-pj': ['recibo', { ...base, pagadores: [PJ()], advogado: ADV2(), valor: 15000, forma: 'transferencia', referencia: 'honorários de êxito da Ação de Cobrança' }],
  'recibo-casal': ['recibo', { ...base, pagadores: [PF(), PF('João Carlos da Silva', 'M')], advogado: ADV1(), valor: 1000, forma: 'dinheiro', referencia: 'entrada dos honorários' }],
  'substabelecimento-com': ['substabelecimento', { ...base, cliente: PF(), substabelecentes: [ADV1()], substabelecidos: [ADV2()], reserva: 'com', autos: '0000123-45.2026.8.09.0004' }],
  'substabelecimento-sem-externo': ['substabelecimento', { ...base, cliente: PJ(), substabelecentes: [ADV1(), ADV2()], substabelecidos: [EXTERNO()], reserva: 'sem', autos: '', observacao: 'Para atuar exclusivamente na audiência de instrução.' }],
  'residencia': ['residencia', { ...base, declarante: { nome: 'Maria Aparecida dos Santos', nacionalidade: 'brasileira', estadoCivil: 'casada', profissao: 'comerciante', sexo: 'F', rg: '1234567 SSP/GO', cpf: '529.982.247-25' }, endereco: 'Rua das Flores, n.º 10, Centro, Rio Verde-GO, CEP 75900-000', comprovanteDe: 'Roberto Prado (cônjuge)' }],
  'notificacao-pf': ['notificacao', { ...base, notificantes: [PF()], advogados: [ADV1()], notificado: { nome: 'José Pereira da Costa', documento: '987.654.321-00', endereco: 'Rua dos Ipês, n.º 5, Jardim América, Rio Verde-GO, CEP 75900-100', sexo: 'M' }, assunto: 'Cobrança de aluguéis em atraso', fatos: 'O Notificado locou o imóvel da Notificante por contrato firmado em 10/01/2025.\n\nDesde agosto de 2026 deixou de pagar os aluguéis, que somam R$ 6.000,00.', exigencia: 'pagar os aluguéis vencidos, no valor de R$ 6.000,00, mediante PIX na chave 11.111.111/0001-11', prazo: 10, via: 'por carta com aviso de recebimento e por WhatsApp' }],
  'notificacao-pj': ['notificacao', { ...base, notificantes: [PJ()], advogados: [ADV1(), ADV2()], notificado: { nome: 'Banco Exemplo S.A.', documento: '', endereco: 'Av. Central, n.º 1000, São Paulo-SP', sexo: 'M' }, assunto: 'Exclusão de cobrança indevida', fatos: 'A Notificante foi cobrada por tarifa não contratada.', exigencia: 'excluir a cobrança e restituir os valores', prazo: 5, consequencia: '' }],
};
