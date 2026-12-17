// Notas fiscais (NFS-e), fase 1 — parte pura de cliente/notas-fiscais.js: alíquota do Simples (Anexo IV), chave do recebimento, chave de acesso, tomador e textos.  Sem servidor:  node test/rodar.mjs notas-fiscais
import { readFileSync } from 'node:fs';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const ql = readFileSync(new URL('../cliente/qualificacao.js', import.meta.url), 'utf8');
const src = readFileSync(new URL('../cliente/notas-fiscais.js', import.meta.url), 'utf8');
const N = new Function(ql + ';' + src + ';return { nfAliqIV, nfAnexoIV, nfImpostoMes, nfCobrarParaSobrar, nfEfeitoBoleto, nfFaltaFaixa, nfRbt12, nfVencDas, nfHash, nfRkSistema, nfRkReceita, nfDocId, nfChaveOk, nfChaveMascara, nfDescricao, nfTextoEnvio, nfTomadorDe, nfMotivoRotulo, nfDataBr, nfMesclarTomador, nfCepMascara, nfEndTexto, NF_COD_ADVOCACIA, NF_IBGE , nfCancErro, nfSubstErro, nfExplicacaoErro, nfNotaCancelavel, nfCanceladaTexto, nfMotivoRotulo2, NF_MOT_CANC, NF_MOT_SUBST };')();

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

console.log('\n— cancelar e substituir (Fase 5): conferências antes de ir ao governo');
check(N.nfCancErro('', 'x'.repeat(20)) !== '' && N.nfCancErro('5', 'x'.repeat(20)) !== '' && N.nfCancErro('2', '') !== '' && N.nfCancErro('2', 'curto') !== '' && N.nfCancErro('2', 'x'.repeat(256)) !== '', 'cancelar: sem motivo, motivo inventado, explicação vazia/curta/longa demais: recusa');
check(N.nfCancErro('1', 'x'.repeat(15)) === '' && N.nfCancErro('2', 'x'.repeat(255)) === '' && N.nfCancErro(9, '  ' + 'y'.repeat(15) + '  ') === '', 'cancelar: motivos 1, 2 e 9 com 15 a 255 letras passam (espaços das pontas não contam)');
check(N.nfSubstErro('99', '') === '' && N.nfSubstErro('01', 'x'.repeat(15)) === '' && N.nfSubstErro('77', '') !== '' && N.nfSubstErro('99', 'curta') !== '', 'substituir: a explicação é opcional, mas se vier precisa ter 15 a 255 letras; motivo tem que ser da lista oficial');
check(N.NF_MOT_CANC.map((m) => m[0]).join() === '1,2,9' && N.NF_MOT_SUBST.map((m) => m[0]).sort().join() === '01,02,03,04,05,99', 'os códigos de motivo são os do XSD oficial');
const ch50 = '5'.repeat(50);
check(N.nfNotaCancelavel({ emitidaPeloHorus: true, chave: ch50, status: 'emitida' }) && N.nfNotaCancelavel({ emitidaPeloHorus: true, chave: ch50, status: 'teste' }), 'só nota emitida pelo Horus, válida (emitida ou teste) e com chave de 50 números se cancela por aqui');
check(!N.nfNotaCancelavel({ emitidaPeloHorus: false, chave: ch50, status: 'emitida' }) && !N.nfNotaCancelavel({ emitidaPeloHorus: true, chave: '123', status: 'emitida' }) && !N.nfNotaCancelavel({ emitidaPeloHorus: true, chave: ch50, status: 'cancelada' }) && !N.nfNotaCancelavel(null), 'registro feito à mão, sem chave, já cancelada ou vazio: não');
check(N.nfCanceladaTexto({ substituidaPor: { numero: '9' } }) === 'Substituída pela nota nº 9' && N.nfCanceladaTexto({ cancelamento: { motivo: 'Serviço não prestado' } }) === 'Cancelada: Serviço não prestado', 'texto da nota cancelada ou substituída');

console.log('\n— Fase 6: imposto, receita de 12 meses e calculadora (dados inventados)');
a = N.nfAliqIV(360000); check(a.efetiva === 6.75 && N.nfAliqIV(360000.01).efetiva === 6.75, 'na virada da faixa 2→3 a alíquota é contínua: 6,75% dos dois lados');
check(N.nfAliqIV(180000).efetiva === 4.5 && N.nfAliqIV(180000.01).efetiva === 4.5, 'virada 1→2: 4,50% dos dois lados');
check(N.nfAliqIV(720000).efetiva === 8.48 && N.nfAliqIV(1800000).efetiva === 11.79, '720 mil → 8,48%; 1,8 milhão → 11,79%');
check(N.nfAnexoIV(2026).faixas.length === 6 && N.nfAnexoIV(2030) === N.nfAnexoIV(2027) && N.nfAnexoIV(2020) === N.nfAnexoIV(2026), 'tabela por ano: 2027 em diante usa a mais recente; ano antigo cai na primeira');
let r = N.nfImpostoMes(10000, 262400);
check(r.faixa === 2 && r.efetiva === 5.91 && r.imposto === 591.31 && r.sobra === 9408.69, 'R$ 10.000 com receita de 262.400: efetiva 5,91%, imposto R$ 591,31, sobra R$ 9.408,69 (' + r.imposto + ')');
check(r.iss === 236.52 && r.federais === 354.79 && Math.round((r.iss + r.federais) * 100) === Math.round(r.imposto * 100) && r.issPct === 40, 'faixa 2: ISS 40% = R$ 236,52 e federais R$ 354,79 somam o imposto');
check(Math.round((r.irpj + r.csll + r.cofins + r.pis) * 100) === Math.round(r.federais * 100) && r.irpj > 0 && r.pis > 0, 'IRPJ + CSLL + Cofins + PIS = federais (sem sobra de centavo)');
r = N.nfImpostoMes(10000, 100000); check(r.imposto === 450 && r.iss === 200.25 && r.federais === 249.75, 'faixa 1: R$ 10.000 × 4,5% = R$ 450 (ISS 44,5% = 200,25)');
r = N.nfImpostoMes(10000, 3600000); check(r.faixa === 5 && r.issTeto === true && r.iss === 500 && Math.round(r.federais * 100) === Math.round((r.imposto - 500) * 100), 'faixa 5 acima de 12,5% efetivos: ISS trava em 5 pontos (R$ 500) e o resto vai para os federais');
r = N.nfImpostoMes(10000, 4000000); check(r.faixa === 6 && r.issForaDas === true && r.iss === 0 && r.imposto === r.federais, 'faixa 6: o ISS sai do boleto (vai ao município)');
check(N.nfImpostoMes(10000, 4800001) === null, 'acima de R$ 4,8 milhões: sem conta (fora do Simples)');
check(N.nfImpostoMes(0, 100000).imposto === 0 && N.nfImpostoMes('x', 100000).imposto === 0, 'valor vazio ou texto: imposto zero, sem erro');
r = N.nfCobrarParaSobrar(8000, 262400);
check(r.valor === 8502.78 && r.sobra >= 7999.99 && r.sobra <= 8000.01, 'para sobrar R$ 8.000 com 5,91%: cobrar R$ 8.502,78 (' + r.valor + ' → sobra ' + r.sobra + ')');
check(N.nfCobrarParaSobrar(8000, 4800001) === null, 'cobrar para sobrar fora do Simples: sem conta');
const eb = N.nfEfeitoBoleto(18000, 10000, 262400);
check(eb.antes === 1064.36 && eb.depois === 1655.67 && eb.diferenca === 591.31, 'efeito no boleto: já entrou R$ 18.000 → boleto de R$ 1.064,36 passa a R$ 1.655,67 (' + eb.antes + ' → ' + eb.depois + ')');
let ff = N.nfFaltaFaixa(262400);
check(ff.faixa === 2 && ff.falta === 97600 && ff.avisar === false && ff.proxima === 3 && ff.efetivaNoLimite === 6.75, 'faltam R$ 97.600 para a faixa 3 (27%): sem aviso; no limite a efetiva chega a 6,75%');
ff = N.nfFaltaFaixa(330000); check(ff.falta === 30000 && ff.avisar === true, 'faltando menos de 10% do limite (R$ 30 mil de 360 mil): avisa');
ff = N.nfFaltaFaixa(324000); check(ff.avisar === false, 'exatamente 10% faltando (R$ 36 mil): ainda não avisa');
ff = N.nfFaltaFaixa(4500000); check(ff.foraDoSimples === true && ff.proxima === 0 && ff.avisar === true, 'perto de R$ 4,8 milhões: aviso de sair do Simples');
check(N.nfVencDas('2026-12') === '20/01/2027' && N.nfVencDas('2026-05') === '20/06/2026', 'o boleto vence dia 20 do mês seguinte');
/* receita dos 12 meses: por data de recebimento, 12 meses ANTES do mês */
const its = []; for (let m = 1; m <= 12; m++) its.push({ data: '2026-' + String(m).padStart(2, '0') + '-15', v: 1000 * m });
let b = N.nfRbt12(its, '2026-12', {}, '2026-01');
check(b.meses.length === 12 && b.meses[0].mes === '2025-12' && b.meses[11].mes === '2026-11', 'janela de 2026: 12/2025 a 11/2026 (o mês da nota não entra)');
check(b.total === 66000 && b.faltam.length === 1 && b.faltam[0] === '2025-12', 'soma de 01 a 11/2026 = R$ 66.000; 12/2025 é antes do Horus e falta (' + b.total + ')');
b = N.nfRbt12(its, '2026-12', { '2025-12': 5000 }, '2026-01'); check(b.total === 71000 && b.faltam.length === 0 && b.meses[0].origem === 'informado', 'mês informado à mão entra na soma e deixa de faltar');
b = N.nfRbt12(its, '2026-12', {}, ''); check(b.faltam.length === 0 && b.total === 66000, 'sem "início" conhecido não aponta falta');
b = N.nfRbt12([{ data: '2026-12-31', v: 500 }, { data: '2026-11-01', v: 300 }, { data: '2025-11-30', v: 900 }], '2026-12', {}, ''); check(b.total === 300, 'só conta o que recebeu dentro da janela (mês do próprio recebimento e mês anterior a 12 meses ficam de fora)');
b = N.nfRbt12(its, '2027-02', {}, '2026-01'); check(b.desl === 2 && b.meses[0].mes === '2026-01' && b.meses[11].mes === '2026-12' && b.total === 78000, '2027 em diante: 12 meses antes do mês anterior (01 a 12/2026 para fevereiro de 2027)');

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo certo'); process.exit(falhas ? 1 : 0);
