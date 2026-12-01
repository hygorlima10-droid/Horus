// Qualificação do cliente para as minutas (cliente/qualificacao.js): CPF, máscaras, concordância de gênero, endereço em uma linha e o que falta.  Sem servidor:  node test/rodar.mjs qualificacao
import { readFileSync } from 'node:fs';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const src = readFileSync(new URL('../cliente/qualificacao.js', import.meta.url), 'utf8');
const Q = new Function(src + ';return { qlCpfValido, qlCpfMascara, qlCepMascara, qlEstadoCivilTexto, qlNacionalidadePadrao, qlEnderecoLinha, qlRgTexto, qlFaltando, qlParaMinuta, qlLimpar, QL_ESTADOS, qlCnpjValido, qlCnpjMascara, qlOabPontos, qlAdvDocId, qlAdvFaltando, qlAdvParaMinuta, qlAdvLimpar, qlFirmaLimpar };')();
const ex = JSON.parse(readFileSync(new URL('../docs/poc-minutas/exemplos/procuracao-casal.json', import.meta.url), 'utf8'));

console.log('\n— CPF e máscaras');
check(Q.qlCpfValido('529.982.247-25') && Q.qlCpfValido('12345678909'), 'CPFs com dígitos verificadores certos passam (com ou sem pontos)');
check(!Q.qlCpfValido('529.982.247-24') && !Q.qlCpfValido('111.111.111-11') && !Q.qlCpfValido('123') && !Q.qlCpfValido(''), 'dígito errado, repetidos, curto e vazio não passam');
check(Q.qlCpfMascara('52998224725') === '529.982.247-25' && Q.qlCpfMascara('5299822') === '529.982.2', 'a máscara do CPF acompanha a digitação');
check(Q.qlCepMascara('75650079') === '75.650-079' && Q.qlCepMascara('7565') === '75.65', 'a máscara do CEP acompanha a digitação');

console.log('\n— concordância pelo sexo escolhido');
check(Q.qlEstadoCivilTexto({ sexo: 'M', estadoCivil: 'casado' }) === 'casado' && Q.qlEstadoCivilTexto({ sexo: 'F', estadoCivil: 'casado' }) === 'casada', 'casado / casada');
check(Q.qlEstadoCivilTexto({ sexo: 'F', estadoCivil: 'viuvo' }) === 'viúva' && Q.qlEstadoCivilTexto({ sexo: 'M', estadoCivil: 'separado' }) === 'separado judicialmente', 'viúva; separado judicialmente');
check(Q.qlEstadoCivilTexto({ sexo: 'F', estadoCivil: 'uniao' }) === 'em união estável' && Q.qlEstadoCivilTexto({ sexo: 'F', estadoCivil: '' }) === '', 'união estável não muda; vazio fica vazio');
check(Q.qlNacionalidadePadrao('F') === 'brasileira' && Q.qlNacionalidadePadrao('M') === 'brasileiro' && Q.qlNacionalidadePadrao('') === '', 'nacionalidade sugerida só quando o sexo foi escolhido (nada é deduzido do nome)');

console.log('\n— endereço e RG em uma linha (formato das minutas)');
check(Q.qlEnderecoLinha({ logradouro: 'Rua Exemplo', numero: '100', bairro: 'Centro', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' }) === 'Rua Exemplo, n.º 100, Centro, Cidade-GO, CEP: 00.000-000', 'rua, n.º, bairro, cidade-UF, CEP');
check(Q.qlEnderecoLinha({ logradouro: 'Fazenda Exemplo', numero: 's/n', complemento: 'Zona Rural', cidade: 'Cidade', uf: 'GO', cep: '00000000' }) === 'Fazenda Exemplo, s/n.º, Zona Rural, Cidade-GO, CEP: 00.000-000', 'sem número vira s/n.º; complemento entra depois do número');
check(Q.qlEnderecoLinha({ logradouro: 'Rua A', cidade: 'X', cep: '123' }) === 'Rua A, X', 'CEP incompleto não entra no texto');
check(Q.qlRgTexto({ rg: '1234567', rgOrgao: 'ssp / go' }) === '1234567 SSP/GO' && Q.qlRgTexto({ rg: '99' }) === '99' && Q.qlRgTexto({}) === '', 'RG com órgão emissor, sem órgão e vazio');

console.log('\n— o que falta e o formato do motor de minutas');
const comp = { nome: 'João Carlos da Silva', qual: { sexo: 'M', nacionalidade: 'brasileiro', estadoCivil: 'casado', profissao: 'produtor rural', cpf: '529.982.247-25', rg: '1234567', rgOrgao: 'SSP/GO', logradouro: 'Fazenda Exemplo', numero: 's/n', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' } };
check(Q.qlFaltando(comp).length === 0, 'ficha completa: nada falta');
check(Q.qlFaltando({ nome: 'X' }).join(',') === 'sexo,nacionalidade,estado civil,profissão,CPF,RG,endereço completo', 'cliente só com nome: lista tudo o que falta');
check(Q.qlFaltando({ nome: 'X', qual: { ...comp.qual, cpf: '111.111.111-11' } }).join(',') === 'CPF', 'CPF inválido conta como faltando');
const m = Q.qlParaMinuta(comp);
check(JSON.stringify(Object.keys(m.pessoa).sort()) === JSON.stringify(Object.keys(ex.outorgantes[0]).sort()), 'a pessoa sai com os mesmos campos que o motor de minutas lê: ' + Object.keys(m.pessoa).join(', '));
check(m.pessoa.rg === '1234567 SSP/GO' && m.pessoa.cpf === '529.982.247-25' && m.pessoa.estadoCivil === 'casado' && m.pessoa.sexo === 'M' && m.endereco.startsWith('Fazenda Exemplo, s/n.º'), 'valores no formato do texto das minutas');
const lim = Q.qlLimpar({ sexo: 'X', estadoCivil: 'qualquer', cpf: '52998224725', cep: '75650079', uf: 'zz', profissao: '  produtor   rural ', rgOrgao: 'ssp/go' });
check(lim.sexo === '' && lim.estadoCivil === '' && lim.uf === '' && lim.cpf === '529.982.247-25' && lim.cep === '75.650-079' && lim.profissao === 'produtor rural' && lim.rgOrgao === 'SSP/GO', 'ao salvar: valores inválidos são descartados e o resto é normalizado');

console.log('\n— advogados e escritório');
check(Q.qlCnpjValido('11.222.333/0001-81') && Q.qlCnpjValido('00000000000191') && !Q.qlCnpjValido('11.222.333/0001-80') && !Q.qlCnpjValido('11111111111111') && !Q.qlCnpjValido(''), 'CNPJ: dígitos verificadores conferem');
check(Q.qlCnpjMascara('11222333000181') === '11.222.333/0001-81' && Q.qlCnpjMascara('1122') === '11.22', 'a máscara do CNPJ acompanha a digitação');
check(Q.qlOabPontos('60456') === '60.456' && Q.qlOabPontos('060456') === '60.456' && Q.qlOabPontos('11111') === '11.111' && Q.qlOabPontos('123') === '123', 'número da OAB com ponto de milhar, como nas minutas');
check(Q.qlAdvDocId('060.456', 'go') === 'adv-60456-GO', 'o documento de cada advogado é adv-<número>-<UF>');
const firma = { nome: 'Escritório Teste', end: { logradouro: 'Rua Exemplo', numero: '100', bairro: 'Centro', cidade: 'Cidade', uf: 'GO', cep: '00.000-000' } };
const adv = { tipo: 'advogado', nome: 'Ana Beatriz Souza Lima', sexo: 'F', nacionalidade: 'brasileira', estadoCivil: 'solteiro', oab: { numero: '11111', uf: 'GO' }, usaEnderecoDoEscritorio: true, assinatura: 'data:image/png;base64,AAAA', sociedade: { nome: 'Souza Lima Sociedade Individual de Advocacia', cnpj: '11.222.333/0001-81' } };
check(Q.qlAdvFaltando(adv, firma).length === 0, 'advogado completo (endereço do escritório, assinatura e sociedade com CNPJ certo): nada falta');
check(Q.qlAdvFaltando({ nome: 'X' }, null).join(',') === 'sexo,nacionalidade,estado civil,OAB,endereço profissional,assinatura', 'só com o nome: lista o que falta');
check(Q.qlAdvFaltando({ ...adv, sociedade: { nome: 'S', cnpj: '11.222.333/0001-80' } }, firma).join(',') === 'CNPJ da sociedade', 'CNPJ errado da sociedade conta como faltando');
const exo = ex.outorgados[0], am = Q.qlAdvParaMinuta(adv, firma);
check(JSON.stringify(Object.keys(am.advogado).sort()) === JSON.stringify(Object.keys(exo).sort()), 'o advogado sai com os mesmos campos do "outorgado" do motor de minutas: ' + Object.keys(am.advogado).join(', '));
check(am.advogado.estadoCivil === 'solteira' && am.advogado.oab.numero === '11.111' && am.advogado.escritorio === 'Rua Exemplo, n.º 100, Centro, Cidade-GO, CEP: 00.000-000' && am.advogado.sociedade.sede === am.advogado.escritorio && am.advogado.sociedade.cnpj === '11.222.333/0001-81', 'valores no formato do texto das minutas (sede da sociedade = endereço profissional quando não há outra)');
const prop = Q.qlAdvParaMinuta({ ...adv, usaEnderecoDoEscritorio: false, end: { logradouro: 'Av. Própria', numero: '5', cidade: 'Outra', uf: 'GO' } }, firma);
check(prop.advogado.escritorio === 'Av. Própria, n.º 5, Outra-GO', 'endereço profissional próprio vale quando a opção do escritório está desligada');
check(am.assinatura === adv.assinatura && Q.qlAdvLimpar({ ...adv, assinatura: 'http://x/y.png' }).assinatura === '', 'a assinatura só é aceita como PNG embutido');
const al = Q.qlAdvLimpar({ nome: '  Fulano   de Tal ', sexo: 'M', oab: { numero: '060.456', uf: 'go' }, estadoCivil: 'casado', sociedade: { nome: '', cnpj: '' } });
check(al.nome === 'Fulano de Tal' && al.oab.numero === '60456' && al.oab.uf === 'GO' && !al.sociedade && al.usaEnderecoDoEscritorio === true, 'ao salvar: normaliza nome, OAB e UF; sem sociedade não cria o campo');
const fl = Q.qlFirmaLimpar({ nome: ' Falone  Advogados ', end: { cep: '75650079', uf: 'go', logradouro: 'Av. X' }, local: 'Morrinhos' });
check(fl.tipo === 'firma' && fl.nome === 'Falone Advogados' && fl.end.cep === '75.650-079' && fl.end.uf === 'GO' && fl.local === 'Morrinhos', 'dados do escritório normalizados');
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
