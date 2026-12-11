// Dados de teste para o comparativo dos contratos de honorários: as 5 modalidades × formas de pagamento × (1 pessoa, casal, pessoa jurídica) × (à vista, parcelado).
const pf = (nome, sexo) => ({ nome, nacionalidade: sexo === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'produtor rural', sexo, rg: '1234567 SSP/GO', cpf: sexo === 'F' ? '529.982.247-25' : '123.456.789-09' });
const rep = (nome, sexo, cargo) => ({ nome, cargo, nacionalidade: sexo === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', profissao: 'empresário', sexo, rg: '7654321 SSP/GO', cpf: sexo === 'F' ? '529.982.247-25' : '123.456.789-09' });
export const PARTES = {
  quatro: () => ({ contratantes: [pf('Maria Aparecida dos Santos', 'F'), pf('João Carlos da Silva', 'M'), pf('Ana Clara Ribeiro', 'F'), pf('Pedro Henrique Alves', 'M')], endereco: 'Fazenda Exemplo, n.º 10, Zona Rural, Rio Verde-GO, CEP 75900-000' }),
  uma: () => ({ contratantes: [pf('Maria Aparecida dos Santos', 'F')], endereco: 'Fazenda Exemplo, n.º 10, Zona Rural, Rio Verde-GO, CEP 75900-000' }),
  casal: () => ({ contratantes: [pf('Maria Aparecida dos Santos', 'F'), pf('João Carlos da Silva', 'M')], endereco: 'Fazenda Exemplo, n.º 10, Zona Rural, Rio Verde-GO, CEP 75900-000' }),
  pj: () => ({ contratantes: [{ tipo: 'pj', nome: 'A CONSTRUTORA E MULT CASA MATERIAIS PARA CONSTRUCAO LTDA.', cnpj: '00.000.000/0001-91', sexo: 'F', sede: 'Avenida Exemplo, n.º 100, Centro, Rio Verde-GO, CEP 75900-000', assinatura: 'conjunta', representantes: [rep('Carlos Eduardo Lima', 'M', 'sócio administrador'), rep('Ana Paula Lima', 'F', 'sócia')] }] }),
};
export const MODALIDADES = {
  fixo: { total: 7000, parcelas: 3, primeiroVencimento: '2026-12-10' },
  fixo_exito: { total: 7000, parcelas: 3, primeiroVencimento: '2026-12-10', percentual: 30 },
  exito: { percentual: 12.5 },
  fixo_no_exito: { valorExito: 15000 },
  desfecho: { desfecho: { acordo: { tipo: 'pct', valor: 20 }, acao: { tipo: 'fixo', valor: 30000 } } },
};
const CONTRATADOS = [['Hygor Lima Andrade', 'M', '12345', 'Lima Andrade Advogados', '11.111.111/0001-11'], ['Murilo Falone Rocha', 'M', '23456', 'Falone Rocha Sociedade Individual de Advocacia', '22.222.222/0001-22'],
  ['Ana Beatriz Souza', 'F', '34567', 'Souza Advocacia', '33.333.333/0001-33'], ['Carlos Henrique Prado', 'M', '45678', 'Prado & Prado Advogados Associados', '44.444.444/0001-44']];
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
/* n advogados contratados, cada um com a sua sociedade e o seu CNPJ */
export const contratadosN = (n, comImagem = false) => CONTRATADOS.slice(0, n).map(([nome, sexo, oab, soc, cnpj]) => ({ titular: { nome, nacionalidade: sexo === 'F' ? 'brasileira' : 'brasileiro', estadoCivil: 'casado', sexo, oab: { uf: 'GO', numero: oab }, escritorio: 'Rua B, n.º 20, Centro, Rio Verde-GO' }, sociedade: { nome: soc, cnpj, sede: 'Rua C, n.º 30, Centro, Rio Verde-GO' }, ...(comImagem ? { assinaturaImagem: PNG } : {}) }));
export function dadosContrato({ partes = 'uma', modalidade = 'fixo', pagamento = 'boleto', parcelas, contratados, pixTitular, comImagem } = {}) {
  const h = { modalidade, ...JSON.parse(JSON.stringify(MODALIDADES[modalidade] || {})) };   // cópia: os testes alteram os dados
  if (parcelas != null && h.parcelas != null) h.parcelas = parcelas;
  return {
    data: '2026-12-02', local: 'Rio Verde', ...PARTES[partes](),
    contratado: { titular: { nome: 'Hygor Lima', nacionalidade: 'brasileiro', estadoCivil: 'casado', sexo: 'M', oab: { uf: 'GO', numero: '12345' }, escritorio: 'Rua B, n.º 20, Centro, Rio Verde-GO' }, sociedade: { nome: 'Falone Advogados', cnpj: '11.111.111/0001-11', sede: 'Rua C, n.º 30, Centro, Rio Verde-GO' } },
    acao: 'Ação Anulatória de Leilão Extrajudicial', objetoResumo: 'propositura e acompanhamento de Ação Anulatória de Leilão Extrajudicial', foro: 'Rio Verde',
    pagamento, chavePix: '11.111.111/0001-11', canais: { geral: { telefone: '(64) 99999-0000', email: 'contato@exemplo.adv.br' }, advogados: [{ tratamento: 'Dr.', nome: 'Hygor', whatsapp: '(64) 98888-0000' }] },
    honorarios: h,
  };
}
export function dadosContratoN(o) {
  const d = dadosContrato(o); delete d.contratado; d.contratados = contratadosN(o.contratados || 1, o.comImagem); if (o.pixTitular != null) d.pixTitular = o.pixTitular; return d;
}
