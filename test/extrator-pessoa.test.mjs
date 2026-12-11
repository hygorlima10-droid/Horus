// Extrator de dados pessoais (cliente/extrator-pessoa.js): RG/CIN, CNH, CPF e comprovante de residência, com textos SINTÉTICOS (nenhum dado real).  Sem servidor:  node test/rodar.mjs extrator-pessoa
import { readFileSync } from 'node:fs';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const q = readFileSync(new URL('../cliente/qualificacao.js', import.meta.url), 'utf8');
const e = readFileSync(new URL('../cliente/extrator-pessoa.js', import.meta.url), 'utf8');
const X = new Function(q + '\n' + e + ';return { exAnalisar, exNomeProprio, exAplicarQual, qlCpfValido };')();
const get = (r, k) => { const c = r.campos.find((x) => x.k === k); return c ? c.v : undefined; };
const sel = (r, k) => { const c = r.campos.find((x) => x.k === k); return c ? c.sel : undefined; };

console.log('\n— Nome Próprio');
check(X.exNomeProprio('MARIA APARECIDA DA SILVA') === 'Maria Aparecida da Silva', 'maiúsculas viram Nome Próprio, "da" fica minúsculo');
check(X.exNomeProprio("JOAO D'AVILA DOS SANTOS") === "João D'Avila dos Santos".replace('João', 'Joao'), "apóstrofo: D'Avila");

console.log('\n— CIN (novo RG), CPF provado, sexo e nacionalidade só se o documento disser');
let r = X.exAnalisar('REPÚBLICA FEDERATIVA DO BRASIL\nCARTEIRA DE IDENTIDADE NACIONAL\nNOME / NAME\nMARIA APARECIDA DA SILVA\nCPF\n529.982.247-25\nSEXO / SEX\nF\nNACIONALIDADE / NATIONALITY\nBRASILEIRA\nDATA DE NASCIMENTO\n12/03/1980');
check(r.tipo === 'rg' && get(r, 'nome') === 'Maria Aparecida da Silva', 'CIN: reconhece o tipo e o nome');
check(get(r, 'cpf') === '529.982.247-25' && sel(r, 'cpf') === 'provado', 'CPF com selo "provado" (dígitos verificadores)');
check(get(r, 'sexo') === 'F' && get(r, 'nacionalidade') === 'brasileira', 'sexo F e nacionalidade brasileira vêm do documento');
check(get(r, 'rg') === undefined, 'a data de nascimento não vira RG');
r = X.exAnalisar('CARTEIRA DE IDENTIDADE NACIONAL\nNOME\nPEDRO ALVES\nNACIONALIDADE\nBRASILEIRA');
check(get(r, 'sexo') === undefined && get(r, 'nacionalidade') === undefined, 'sem campo sexo no documento, o sexo NÃO é deduzido do nome e a nacionalidade fica de fora');
r = X.exAnalisar('CARTEIRA DE IDENTIDADE NACIONAL\nNOME\nPEDRO ALVES\nNACIONALIDADE\nBRASILEIRA', { sexo: 'M' });
check(get(r, 'nacionalidade') === 'brasileiro', 'sexo já conhecido na ficha escolhe brasileiro/brasileira');

console.log('\n— RG antigo (verso/frente) e CNH');
r = X.exAnalisar('SECRETARIA DE SEGURANÇA PÚBLICA\nREGISTRO GERAL 1234567 DATA DE EXPEDIÇÃO 10/05/2010\nNOME\nJOÃO PEDRO DE OLIVEIRA\nFILIAÇÃO\nJOSÉ DE OLIVEIRA\nANA PEDRO\nNATURALIDADE GOIÂNIA - GO\nCPF 111.444.777-35');
check(get(r, 'nome') === 'João Pedro de Oliveira' && get(r, 'rg') === '1234567', 'RG antigo: nome e número (não pega a data nem os pais)');
check(get(r, 'cpf') === '111.444.777-35', 'CPF do RG antigo');
r = X.exAnalisar('CARTEIRA NACIONAL DE HABILITAÇÃO\n2 e 1 NOME E SOBRENOME\nCARLOS EDUARDO MENDES\n3 DATA, LOCAL E UF DE NASCIMENTO\n01/01/1985\n4d CPF 529.982.247-25\n4b DOC. IDENTIDADE / ORG. EMISSOR / UF\n2345678 SSP GO');
check(r.tipo === 'cnh' && get(r, 'nome') === 'Carlos Eduardo Mendes' && get(r, 'rg') === '2345678' && get(r, 'rgOrgao') === 'SSP/GO', 'CNH: nome, RG e órgão/UF (SSP/GO)');
r = X.exAnalisar('CARTEIRA NACIONAL DE HABILITAÇÃO 2 e 1 NOME E SOBRENOME CARLOS EDUARDO MENDES 3 DATA 01/01/1985 4d CPF 529.982.247-25 4b DOC. IDENTIDADE / ORG. EMISSOR / UF 2345678 SSP GO');
check(get(r, 'nome') === 'Carlos Eduardo Mendes' && get(r, 'cpf') === '529.982.247-25' && get(r, 'rg') === '2345678', 'texto corrido numa linha só (como sai do OCR do celular) também funciona');

console.log('\n— CPF: erros de leitura');
r = X.exAnalisar('CADASTRO DE PESSOAS FISICAS\nNome: ANA LUCIA PEREIRA\nCPF: 529 982 247 25');
check(r.tipo === 'cpf' && get(r, 'cpf') === '529.982.247-25', 'CPF com espaços no lugar de pontos');
r = X.exAnalisar('CPF: S29.9B2.247-2S\nNOME JOAO DA SILVA SAURO');
check(get(r, 'cpf') === '529.982.247-25' && sel(r, 'cpf') === 'provado', 'S→5 e B→8 só valem se a conta dos dígitos fechar');
r = X.exAnalisar('CPF 529.982.247-24\nNOME JOSE DA SILVA');
check(get(r, 'cpf') === '529.982.247-24' && sel(r, 'cpf') === 'incerto', 'CPF que não fecha a conta aparece como "incerto" (nunca como provado)');
r = X.exAnalisar('CNPJ 12.345.678/0001-95\nCLIENTE: EMPRESA XPTO LTDA');
check(get(r, 'cpf') === undefined, 'CNPJ não é confundido com CPF');
r = X.exAnalisar('REGISTRO GERAL 12345G7\nCPF 5Z9.982.247-25\nNOME\nMARIO SERGIO');
check(get(r, 'rg') === undefined && get(r, 'cpf') === '529.982.247-25', 'RG com letra no meio (leitura ruim) não entra pela metade; o CPF não vira RG');
r = X.exAnalisar('CPF 529.982.247-25 e CPF 111.444.777-35');
check(r.cpfs === 2 && /2 CPFs/.test(r.campos.find((c) => c.k === 'cpf').obs), 'dois CPFs válidos no documento: avisa para conferir');

console.log('\n— Comprovante de residência (endereço)');
r = X.exAnalisar('ENEL DISTRIBUIÇÃO GOIÁS\nFATURA DE ENERGIA ELÉTRICA\nCLIENTE: MARIA APARECIDA DA SILVA\nRUA DAS FLORES, 123 QD 4 LT 5\nSETOR BUENO\n74215-030 GOIANIA - GO\nUNIDADE CONSUMIDORA 12345 VENCIMENTO 10/12/2026');
check(r.tipo === 'comp' && get(r, 'cep') === '74.215-030' && get(r, 'logradouro') === 'Rua das Flores' && get(r, 'numero') === '123', 'conta de luz: CEP sem a palavra CEP, rua e número');
check(get(r, 'bairro') === 'Bueno' && get(r, 'uf') === 'GO' && get(r, 'rg') === undefined, 'bairro por rótulo, UF; comprovante nunca produz RG');
r = X.exAnalisar('SANEAGO\nCONTA DE AGUA\nTITULAR: JOSE CARLOS DE SOUZA\nAV. BRASIL N° 45 - CENTRO\nCEP: 75650-000 MORRINHOS/GO\nVALOR A PAGAR');
check(get(r, 'cep') === '75.650-000' && get(r, 'logradouro') === 'Av. Brasil' && get(r, 'numero') === '45' && get(r, 'bairro') === 'Centro' && get(r, 'cidade') === 'Morrinhos', 'conta de água: "N° 45 - CENTRO" e "MORRINHOS/GO"');
r = X.exAnalisar('FATURA DE ENERGIA\nCLIENTE: PEDRO ALVES\nFAZENDA SAO JOSE S/N\nZONA RURAL\nCEP 75650-000\nMORRINHOS - GO');
check(get(r, 'numero') === 's/n' && get(r, 'cep') === '75.650-000', 'fazenda sem número: "s/n"');
r = X.exAnalisar('CARTEIRA NACIONAL DE HABILITAÇÃO\nNOME E SOBRENOME\nLUIZ PAULO RAMOS\n01/10/2020 74215030');
check(get(r, 'cep') === undefined, 'CNH não gera endereço');
r = X.exAnalisar('texto qualquer sem nenhum dado de pessoa');
check(r.campos.length === 0 && r.tipo === '', 'texto sem dados: nada é inventado');

console.log('\n— Aplicar na ficha');
let qq = X.exAplicarQual({ cpf: '', nacionalidade: 'brasileiro', sexo: 'M' }, { cpf: '529.982.247-25', rg: '1234567', rgOrgao: 'SSP/GO', nome: 'X', foo: 'y' });
check(qq.cpf === '529.982.247-25' && qq.rg === '1234567' && qq.rgOrgao === 'SSP/GO' && qq.sexo === 'M' && qq.nacionalidade === 'brasileiro', 'só entra o que foi marcado, o resto da ficha fica como estava');
check(qq.nome === undefined && qq.foo === undefined, 'campos fora da ficha (nome etc.) nunca entram em cliente.qual');

console.log(falhas ? `\nFALHAS: ${falhas}` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
