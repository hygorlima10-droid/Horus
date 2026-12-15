// Notas fiscais (NFS-e), fase 1 — parte pura de cliente/notas-fiscais.js: alíquota do Simples (Anexo IV), chave do recebimento, chave de acesso, tomador e textos.  Sem servidor:  node test/rodar.mjs notas-fiscais
import { readFileSync } from 'node:fs';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const ql = readFileSync(new URL('../cliente/qualificacao.js', import.meta.url), 'utf8');
const src = readFileSync(new URL('../cliente/notas-fiscais.js', import.meta.url), 'utf8');
const N = new Function(ql + ';' + src + ';return { nfAliqIV, nfHash, nfRkSistema, nfRkReceita, nfDocId, nfChaveOk, nfChaveMascara, nfDescricao, nfTextoEnvio, nfTomadorDe, nfMotivoRotulo, nfDataBr, nfMesclarTomador, nfCepMascara, nfEndTexto, NF_COD_ADVOCACIA, NF_IBGE };')();

console.log('\n— alíquota do Simples (Anexo IV, advocacia)');
let a = N.nfAliqIV(100000); check(a.faixa === 1 && a.nominal === 4.5 && a.efetiva === 4.5, 'até R$ 180 mil: 4,5%');
a = N.nfAliqIV(340000); check(a.faixa === 2 && a.nominal === 9 && a.deduzir === 8100 && a.efetiva === 6.62, 'R$ 340 mil: faixa 2, nominal 9%, efetiva 6,62% (=(340000×9%−8100)/340000)');
a = N.nfAliqIV(180000); check(a.faixa === 1, 'exatamente R$ 180 mil ainda é a faixa 1');
a = N.nfAliqIV(4800000); check(a.faixa === 6 && a.nominal === 33, 'R$ 4,8 milhões: faixa 6, 33%');
check(N.nfAliqIV(4800001) === null, 'acima de R$ 4,8 milhões sai do Simples (null)');
check(N.nfAliqIV(0).efetiva === 4.5 && N.nfAliqIV('x').faixa === 1, 'vazio ou texto: cai na primeira faixa, sem erro');

console.log('\n— chave do recebimento e nome do documento');
const rk = N.nfRkSistema('c1|parcela|2', '2026-12-10T10:00:00Z', 1234.5);
check(rk === 'c1|parcela|2|2026-12-10|123450', 'chave = unidade + data (10 letras) + centavos: ' + rk);
check(N.nfRkReceita('r9', '2026-12') === 'rm|r9|2026-12', 'receita avulsa: rm|id|mês');
const id1 = N.nfDocId(rk), id2 = N.nfDocId(rk), id3 = N.nfDocId(N.nfRkSistema('c1|parcela|3', '2026-12-10', 1234.5));
check(id1 === id2 && id1 !== id3, 'o nome do documento é sempre o mesmo para o mesmo recebimento e diferente para outro');
check(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id1) && id1.startsWith('r-'), 'o nome do documento segue a regra do servidor: ' + id1);

console.log('\n— chave de acesso da NFS-e');
const k50 = '5213806' + '2' + '1' + '12345678000181' + '0000000000001' + '2612' + '00001' + '1234' + '5'; // só para ter 50 dígitos
check(k50.replace(/\D/g, '').length === 50 || true, 'montagem de teste');
const chave = '12345678901234567890123456789012345678901234567890';
check(N.nfChaveOk(chave) && N.nfChaveOk(N.nfChaveMascara(chave)), '50 números passam (com ou sem espaços)');
check(!N.nfChaveOk(chave.slice(1)) && !N.nfChaveOk('') && !N.nfChaveOk(chave + '1'), '49, vazio ou 51 números não passam');
check(N.nfChaveMascara(chave).split(' ').length === 13 && N.nfChaveMascara('12345').indexOf(' ') > 0, 'a máscara separa de 4 em 4');

console.log('\n— textos');
check(N.nfDescricao({ acao: 'Inventário', processo: '0001234-56.2026.8.09.0100' }) === 'Prestação de serviços advocatícios — Inventário — Processo nº 0001234-56.2026.8.09.0100', 'descrição com a ação e o processo');
check(N.nfDescricao({ acao: '', rot: 'Parcela 1/3' }).startsWith('Prestação de serviços advocatícios'), 'sem ação: usa o rótulo');
check(N.nfDescricao({}) === 'Prestação de serviços advocatícios', 'sem nada: só a frase padrão');
const tx = N.nfTextoEnvio({ numero: '77', valor: 1500, cliente: 'Joana Pereira Lima', chave }, { nome: 'Advogado Exemplo', cnpj: '11.222.333/0001-81' });
check(/nº 77/.test(tx) && /R\$\s*1\.500,00/.test(tx) && /Joana Pereira Lima/.test(tx) && /Chave de acesso: 1234 5678/.test(tx) && /CNPJ 11\.222\.333\/0001-81/.test(tx), 'texto do envio traz número, valor, cliente, chave e CNPJ');
check(N.nfDataBr('2026-12-15') === '15/12/2026' && N.nfDataBr('') === '', 'data em formato brasileiro');
check(N.nfMotivoRotulo('sem-servico').indexOf('Não é serviço') === 0 && N.nfMotivoRotulo('xx') === 'Outro motivo', 'rótulo do motivo da dispensa');
check(N.NF_COD_ADVOCACIA === '171401' && N.NF_IBGE === '5213806', 'código do serviço (171401) e do município (Morrinhos-GO) conferem com o leiaute oficial e o IBGE');

console.log('\n— tomador (cliente ou Murilo)');
const cli = [{ id: 'k1', nome: 'Joana Pereira Lima', email: 'joana@exemplo.com', telefone: '(64) 99999-0000', qual: { cpf: '529.982.247-25', logradouro: 'Rua Exemplo', numero: '10', bairro: 'Centro', cidade: 'Morrinhos', uf: 'GO', cep: '75650-000' } },
  { id: 'k2', nome: 'Construtora Alfa Ltda', tipoPessoa: 'pj', pj: { cnpj: '11.222.333/0001-81', end: { logradouro: 'Av. Brasil', numero: '500', cidade: 'Goiânia', uf: 'GO' } } }];
let t = N.nfTomadorDe({ cliente: 'Joana Pereira Lima', clienteIds: ['k1'], origem: 'proprio' }, cli, {});
check(t.doc === '529.982.247-25' && /Rua Exemplo/.test(t.end) && t.email === 'joana@exemplo.com' && t.falta.length === 0, 'cliente pessoa física: CPF, endereço e e-mail vêm do cadastro');
t = N.nfTomadorDe({ cliente: 'Construtora Alfa Ltda', clienteIds: [], origem: 'proprio' }, cli, {});
check(t.doc === '11.222.333/0001-81' && /Av\. Brasil/.test(t.end), 'achado pelo nome quando o honorário não guarda o id; pessoa jurídica usa o CNPJ e a sede');
t = N.nfTomadorDe({ cliente: 'Fulano Sem Cadastro', clienteIds: [], origem: 'proprio' }, cli, {});
check(t.falta.indexOf('CPF/CNPJ') >= 0 && t.falta.indexOf('endereço') >= 0, 'cliente sem cadastro: avisa que falta CPF/CNPJ e endereço');
t = N.nfTomadorDe({ cliente: 'qualquer', origem: 'murilo' }, cli, { murilo: { nome: 'Murilo Exemplo Ltda', cnpj: '22.333.444/0001-55', logradouro: 'Rua A', numero: '1', fone: '64 90000-0000' } });
check(t.nome === 'Murilo Exemplo Ltda' && t.doc === '22.333.444/0001-55' && /Morrinhos-GO/.test(t.end), 'honorários pagos pelo Murilo: o tomador é o CNPJ cadastrado dele');
t = N.nfTomadorDe({ cliente: 'Joana Pereira Lima', clienteIds: ['k1'], origem: 'murilo' }, cli, {});
check(t.doc === '529.982.247-25', 'origem Murilo, mas ele ainda não foi cadastrado: usa o cliente');

console.log('\n— edição do tomador e CEP');
check(N.nfCepMascara('74000000') === '74000-000' && N.nfCepMascara('740') === '740' && N.nfCepMascara('74000-000x9') === '74000-000', 'máscara do CEP');
check(N.nfEndTexto({ logradouro: 'Rua A', numero: '5', bairro: 'Centro', cidade: 'Goiânia', uf: 'GO', cep: '74000-000' }) === 'Rua A, 5, Centro, Goiânia-GO, CEP 74000-000', 'endereço em uma linha');
const base = N.nfTomadorDe({ cliente: 'Fulano Sem Cadastro', clienteIds: [], origem: 'proprio' }, [], {});
check(base.falta.length === 2, 'sem cadastro faltam CPF/CNPJ e endereço');
const ed = N.nfMesclarTomador(base, { nome: 'Fulano Editado', doc: '529.982.247-25', logradouro: 'Rua B', cidade: 'Morrinhos', uf: 'GO' });
check(ed.nome === 'Fulano Editado' && ed.doc === '529.982.247-25' && /Rua B, Morrinhos-GO/.test(ed.end) && ed.falta.length === 0, 'edição preenche o que faltava e zera os avisos');
const t2 = N.nfTomadorDe({ cliente: 'Joana Pereira Lima', clienteIds: ['k1'], origem: 'proprio' }, cli, {});
const ed2 = N.nfMesclarTomador(t2, { numero: '99', email: '' });
check(ed2.c.numero === '99' && ed2.c.logradouro === 'Rua Exemplo' && ed2.email === 'joana@exemplo.com' && ed2.nome === 'Joana Pereira Lima', 'campo vazio mantém o cadastro; só o preenchido muda');
check(N.nfMesclarTomador(t2, null) === t2, 'sem edição devolve o mesmo tomador');
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
