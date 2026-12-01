// Qualificação do cliente para as minutas (cliente/qualificacao.js): CPF, máscaras, concordância de gênero, endereço em uma linha e o que falta.  Sem servidor:  node test/rodar.mjs qualificacao
import { readFileSync } from 'node:fs';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const src = readFileSync(new URL('../cliente/qualificacao.js', import.meta.url), 'utf8');
const Q = new Function(src + ';return { qlCpfValido, qlCpfMascara, qlCepMascara, qlEstadoCivilTexto, qlNacionalidadePadrao, qlEnderecoLinha, qlRgTexto, qlFaltando, qlParaMinuta, qlLimpar, QL_ESTADOS };')();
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
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
