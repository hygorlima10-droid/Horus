// Motor da atualização monetária (cliente/atualizacao-motor.js): reproduz o demonstrativo do TJDFT (JuriscalcWeb) com índices oficiais fixos (BCB/IBGE),
// confere a regra de juros (legais antes de 30/08/2024, taxa legal depois), abatimentos só com correção, custas, honorários sucumbenciais (valor da causa atualizado, fixo),
// multa contratual, parcelas sucessivas e a evolução do saldo.  Sem servidor:  node test/rodar.mjs atualizacao-motor
import { readFileSync } from 'node:fs';
let falhas = 0; const check = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
const src = readFileSync(new URL('../cliente/atualizacao-motor.js', import.meta.url), 'utf8');
const M = new Function(src + ';return { auCalcular, auEvolucao, auGerarParcelas, auJuros, auCorrecao, auR2, auNum, auGerarPensao, auJurosFuturos, auCronogramaJuros };')();
const S = JSON.parse(readFileSync(new URL('./fixtura-atualizacao.json', import.meta.url), 'utf8'));
const perto = (a, b, t = 0.0051) => Math.abs(a - b) <= t;

// 1) caso de referência: demonstrativo do TJDFT (valores e datas do modelo enviado; sem nomes)
{
  const r = M.auCalcular({ dataFinal: '2026-11-26', perfil: 'lei14905', indice: 'ipca', principais: [{ data: '2026-01-05', valor: 405985.90 }], custas: [{ data: '2025-10-09', valor: 621.77 }],
    acessorios: { multa523: { ativo: true, pct: 10 }, hon523: { ativo: true, pct: 10 } } }, S);
  const p = r.principais[0];
  check(perto(p.fatorPct, 4.0968, 0.0005), 'fator da atualização 4,0968% (IPCA de 01/2026 a 10/2026): ' + p.fatorPct.toFixed(4));
  check(p.atualizacao === 16632.63, 'valor da atualização R$ 16.632,63: ' + p.atualizacao);
  check(p.atualizado === 422618.53, 'valor atualizado R$ 422.618,53: ' + p.atualizado);
  check(perto(p.jurosPct, 7.742148, 0.00001), '% de juros acumulado 7,742148% (taxa legal pró-rata dia): ' + p.jurosPct.toFixed(6));
  check(p.juros === 32719.75 && p.total === 455338.28, 'juros R$ 32.719,75 e total (A) R$ 455.338,28: ' + p.juros + ' / ' + p.total);
  check(r.indiceAte === '2026-10', 'índice aplicado até 10/2026: ' + r.indiceAte);
  const m = r.acessorios.find((x) => x.tipo === 'multa523'), h = r.acessorios.find((x) => x.tipo === 'hon523');
  check(m.total === 45533.83 && h.total === 45533.83, 'multa e honorários do art. 523: R$ 45.533,83 cada');
  check(r.custas[0].atualizado === 651.13 && perto(r.custas[0].fatorPct, 4.722526, 0.00001), 'custas de 10/2025: 4,722526% e R$ 651,13');
  check(perto(r.agrupamento.montanteCredor, 501523.23, 0.011), 'montante em favor do credor R$ 501.523,23: ' + r.agrupamento.montanteCredor);
  check(r.agrupamento.totalHonorarios === 45533.83 && perto(r.agrupamento.totalCalculo, 547057.06, 0.011), 'total do cálculo R$ 547.057,06: ' + r.agrupamento.totalCalculo);
}
// 2) juros legais antes de 30/08/2024: 1% a.m. (2 meses = 2%) e sem correção quando o índice é "nenhum"
{
  const j = M.auJuros({ perfil: 'lei14905' }, S, '2024-01-10', '2024-03-10');
  check(perto(j.pct, 2.0, 0.0001), '10/01/2024 a 10/03/2024 = 2% de juros legais: ' + j.pct);
  const j2 = M.auJuros({ perfil: 'lei14905' }, S, '2002-12-20', '2003-02-10');
  check(j2.pct > 0 && perto(j2.pct, 0.5 * 12 / 31 + (0.5 * 10 + 1 * 21) / 31 + 1 * 9 / 28, 0.001), 'troca de 0,5% para 1% a.m. em 11/01/2003, dia a dia: ' + j2.pct.toFixed(4));
  const k = M.auCalcular({ dataFinal: '2024-03-10', perfil: 'lei14905', indice: 'nenhum', principais: [{ data: '2024-01-10', valor: 1000 }] }, S);
  check(k.principais[0].atualizacao === 0 && k.principais[0].juros === 20, 'sem correção: 1.000,00 → juros 20,00');
}
// 3) virada da lei: juros legais até 29/08/2024 e taxa legal depois
{
  const a = M.auJuros({ perfil: 'lei14905' }, S, '2024-08-01', '2024-10-01');
  check(perto(a.pct, 1 + S.taxalegal['2024-09'], 1e-6), '01/08 a 01/10/2024 = 1% a.m. em agosto (sem taxa legal publicada) + taxa legal de 09/2024: ' + a.pct.toFixed(4));
  const b = M.auJuros({ perfil: 'lei14905' }, S, '2026-03-01', '2026-04-01');
  check(perto(b.pct, S.taxalegal['2026-03'], 1e-9), 'mês cheio de 03/2026 = taxa legal publicada: ' + b.pct);
  const z = M.auJuros({ perfil: 'lei14905' }, S, '2025-03-01', '2025-04-01');
  check(z.pct === 0, 'taxa legal negativa (Selic < IPCA) vale zero, como a lei manda: 03/2025');
}
// 4) abatimentos: só correção, nunca juros; saem do total atualizado; a base do art. 523 é o saldo depois deles
{
  const r = M.auCalcular({ dataFinal: '2026-11-30', perfil: 'lei14905', indice: 'ipca', principais: [{ data: '2026-01-05', valor: 5000 }], abatimentos: [{ data: '2026-05-10', valor: 2000 }],
    acessorios: { multa523: { ativo: true, pct: 10 } } }, S);
  const ab = r.abatimentos[0];
  check(ab.juros === 0 && ab.total === ab.atualizado && ab.atualizado > 2000, 'abatimento corrigido pela inflação e sem juros: ' + ab.atualizado);
  check(r.D.atualizado === ab.atualizado && perto(r.base523, r.A.total - r.D.atualizado), 'base do art. 523 = principais com juros − abatimento atualizado: ' + r.base523);
  check(perto(r.acessorios[0].total, r.base523 * 0.1, 0.0051), 'multa de 10% sobre essa base');
}
// 5) honorários sucumbenciais: 10% do valor da causa atualizado (correção desde o ajuizamento) e juros desde o trânsito em julgado
{
  const hs = { ativo: true, modo: 'pct', base: 'causa', pct: 10, valorBase: 30000, dataBase: '2025-03-20', transito: '2025-10-20' };
  const r = M.auCalcular({ dataFinal: '2026-11-30', perfil: 'lei14905', indice: 'ipca', principais: [], acessorios: { honSuc: hs } }, S);
  const h = r.acessorios[0];
  check(h.base === 32088.41 && perto(h.fatorPct, 6.9614, 0.0005), 'valor da causa atualizado R$ 32.088,41 (IPCA 03/2025 a 10/2026, +6,9614%): ' + h.base);
  check(h.principal === 3208.84 && h.juros === 327.2 && h.total === 3536.04, 'honorários 10% = 3.208,84; juros desde o trânsito 327,20; total 3.536,04: ' + [h.principal, h.juros, h.total]);
  check(r.agrupamento.honorariosSuc === 3536.04 && r.agrupamento.totalHonorarios === 3536.04, 'entram no total dos honorários advocatícios');
  const f = M.auCalcular({ dataFinal: '2026-11-30', perfil: 'lei14905', indice: 'ipca', principais: [], acessorios: { honSuc: { ativo: true, modo: 'fixo', valor: 1000, dataBase: '2025-09-15', transito: '2025-10-20' } } }, S);
  const k = M.auCorrecao({ indice: 'ipca', perfil: 'lei14905' }, S, '2025-09-15', '2026-11-30');
  check(f.acessorios[0].principal === M.auR2(1000 * k.fator) && f.acessorios[0].juros > 0, 'valor fixo: corrigido desde o arbitramento, com juros desde o trânsito: ' + f.acessorios[0].total);
  const inf = M.auCalcular({ dataFinal: '2026-11-30', perfil: 'lei14905', indice: 'ipca', principais: [], acessorios: { honSuc: { ativo: true, modo: 'pct', base: 'informado', pct: 10, valorBase: 32000, transito: '2025-10-20' } } }, S);
  check(inf.acessorios[0].base === 32000 && inf.acessorios[0].principal === 3200, 'valor atualizado informado: o percentual incide direto, sem corrigir de novo');
}
// 6) multa contratual: percentual (sobre o principal atualizado) e valor fixo (corre como principal)
{
  const r = M.auCalcular({ dataFinal: '2026-11-30', perfil: 'lei14905', indice: 'ipca', principais: [{ data: '2026-01-05', valor: 10000 }],
    acessorios: { multaContratual: { ativo: true, modo: 'pct', pct: 2, base: 'principal' } } }, S);
  check(perto(r.acessorios[0].total, r.A.atualizado * 0.02), 'multa contratual de 2% sobre o principal atualizado: ' + r.acessorios[0].total);
  check(r.agrupamento.montanteCredor === M.auR2(r.A.total + r.acessorios[0].total), 'entra no montante em favor do credor');
  const f = M.auCalcular({ dataFinal: '2026-11-30', perfil: 'lei14905', indice: 'ipca', principais: [], acessorios: { multaContratual: { ativo: true, modo: 'fixo', valor: 500, data: '2026-02-10' } } }, S);
  check(f.acessorios[0].juros > 0 && f.acessorios[0].total > 500, 'multa contratual fixa corre com correção e juros: ' + f.acessorios[0].total);
}
// 7) parcelas sucessivas
{
  const l = M.auGerarParcelas({ data: '2026-01-31', valor: 100, qtd: 4, periodo: 'mes' }).map((x) => x.data);
  check(l.join() === '2026-01-31,2026-02-28,2026-03-31,2026-04-30', 'mensal a partir de 31/01: ' + l.join());
  const a = M.auGerarParcelas({ data: '2026-01-05', valor: 100, periodo: 'mes', ate: '2026-04-30' }).map((x) => x.data);
  check(a.join() === '2026-01-05,2026-02-05,2026-03-05,2026-04-05', '"até a data final" gera até o mês atual: ' + a.join());
  const s = M.auGerarParcelas({ data: '2026-01-05', valor: 100, qtd: 3, periodo: 'semana' }).map((x) => x.data);
  check(s.join() === '2026-01-05,2026-01-12,2026-01-19', 'semanal: ' + s.join());
  const y = M.auGerarParcelas({ data: '2024-02-29', valor: 100, qtd: 3, periodo: 'ano' }).map((x) => x.data);
  check(y.join() === '2024-02-29,2025-02-28,2026-02-28', 'anual a partir de 29/02: ' + y.join());
}
// 8) evolução do saldo: o último ponto é o saldo do cálculo; troca de índice; índice ausente
{
  const c = { dataFinal: '2026-11-30', perfil: 'lei14905', indice: 'ipca', principais: [{ data: '2026-01-05', valor: 5000 }, { data: '2026-02-05', valor: 5000 }], abatimentos: [{ data: '2026-05-10', valor: 2000 }] };
  const ev = M.auEvolucao(c, S), r = M.auCalcular(c, S);
  check(ev.length === 11 && ev[ev.length - 1].saldo === M.auR2(r.A.total - r.D.atualizado), 'a evolução tem 1 linha por mês e termina no saldo do cálculo: ' + ev[ev.length - 1].saldo);
  check(ev[4].abatimentos > 0 && ev[3].abatimentos === 0, 'o abatimento de 10/05 aparece a partir de maio');
  const t = M.auCorrecao({ indice: 'ipca', perfil: 'lei14905', troca: { data: '2026-06-01', indice: 'inpc' } }, S, '2026-01-05', '2026-11-30');
  const so = M.auCorrecao({ indice: 'ipca', perfil: 'lei14905' }, S, '2026-01-05', '2026-11-30');
  check(t.fator !== so.fator && t.indices.includes('inpc') && t.indices.includes('ipca'), '"trocar de índice em…": IPCA até 05/2026 e INPC depois');
  const f = M.auCalcular({ dataFinal: '2027-03-31', perfil: 'lei14905', indice: 'ipca', principais: [{ data: '2026-01-05', valor: 1000 }] }, S);
  check(f.indiceAte === '2026-10' && f.principais[0].ultimoMes === '2026-10', 'sem índice publicado: aplica só até o último mês disponível (10/2026)');
  const p = M.auCalcular({ dataFinal: '2027-03-31', perfil: 'lei14905', indice: 'ipca', projetar: true, principais: [{ data: '2026-01-05', valor: 1000 }] }, S);
  check(p.projetados > 0 && p.principais[0].atualizado > f.principais[0].atualizado, 'projeção: completa os meses sem índice com o último conhecido e marca como projetado (' + p.projetados + ')');
}
// 9) o valor digitado vale em qualquer jeito (vírgula, ponto, milhar, R$)
{
  const casos = [['405.985,90', 405985.9], ['405985,90', 405985.9], ['405985.90', 405985.9], ['R$ 1.000,50', 1000.5], ['1.000', 1000], ['12.345.678,9', 12345678.9], ['5000.5', 5000.5], ['0,5', 0.5], ['0.500', 0.5], ['1,000.25', 1000.25], ['10', 10], ['', 0], ['abc', 0], ['-250,00', -250], ['2,5', 2.5], [3000, 3000]];
  const ruins = casos.filter(([t, v]) => !perto(M.auNum(t), v, 1e-9)).map(([t, v]) => t + ' → ' + M.auNum(t) + ' (esperado ' + v + ')');
  check(!ruins.length, 'valor digitado: ' + casos.length + ' formas (405.985,90 · 405985,90 · 405985.90 · R$ · milhar) leem certo' + (ruins.length ? ': ' + ruins.join('; ') : ''));
}
// 10) pensão alimentícia: percentual do salário mínimo vigente no mês do vencimento
{
  const l = M.auGerarPensao({ pct: '30', dia: '10', de: '2023-12', ate: '2026-11-30', decimo13: false }, S);
  check(l.length === 36 && l[0].data === '2023-12-10' && l[0].valor === 396 && l[1].valor === 423.6 && l[13].valor === 455.4 && l[35].data === '2026-11-10' && l[35].valor === 486.3, 'pensão de 30% do salário mínimo: 36 parcelas (396,00 em 12/2023; 423,60 em 2024; 455,40 em 2025; 486,30 em 2026)');
  check(M.auR2(l.reduce((a, b) => a + b.valor, 0)) === 16293.3, 'soma nominal R$ 16.293,30');
  check(l.every((x, i) => i === 0 || x.data > l[i - 1].data) && l[0].sm === 1320 && /30% do salário mínimo/.test(l[1].desc), 'cada linha traz o salário mínimo e a descrição');
  const t = M.auGerarPensao({ pct: '100', dia: '31', de: '2026-01', ate: '2026-04-30', decimo13: false }, S).map((x) => x.data);
  check(t.join() === '2026-01-31,2026-02-28,2026-03-31,2026-04-30' && M.auGerarPensao({ pct: '100', dia: '5', de: '2026-01', ate: '2026-01-31' }, S)[0].desc.startsWith('Pensão alimentícia · 1 salário mínimo'), 'dia 31 vira o último dia dos meses curtos; 100% é "1 salário mínimo"');
  const d13 = M.auGerarPensao({ pct: '30', dia: '10', de: '2025-11', ate: '2026-01-31', decimo13: true }, S);
  check(d13.length === 4 && d13.filter((x) => /13º/.test(x.desc)).length === 1 && d13[1].data === '2025-12-10' && d13[2].data === '2025-12-10' && d13[2].valor === d13[1].valor, 'com o 13º: uma parcela extra em dezembro, no mesmo valor e no mesmo dia');
  const fut = M.auGerarPensao({ pct: '30', dia: '10', de: '2026-10', ate: '2027-02-28' }, S);
  check(fut.length === 5 && fut[4].valor === 486.3 && fut[4].proj === true && fut[0].proj === false, 'mês sem salário mínimo publicado usa o último conhecido e fica marcado como projetado');
  check(M.auGerarPensao({ pct: '1,5', dia: '10', de: '2026-01', ate: '2026-01-31' }, S).length === 1 && M.auGerarPensao({ pct: '150', dia: '10', de: '2026-01', ate: '2026-01-31' }, S)[0].valor === 2431.5, 'em número de salários: 150% do salário mínimo');
  const r = M.auCalcular({ dataFinal: '2026-11-30', perfil: 'lei14905', indice: 'ipca', principais: l, acessorios: { multa523: { ativo: true, pct: 10 }, hon523: { ativo: true, pct: 10 } } }, S);
  check(r.principais[0].sm === 1320 && r.A.valor === 16293.3 && r.A.total === 19673.6 && r.agrupamento.totalCalculo === 23608.32, 'o cálculo da pensão (valores do esboço): A = 19.673,60; total R$ 23.608,32');
}
// 11) juros futuros (a calculadora do DrCalc): três contas conferidas lá e as inversas
{
  const j = (o) => M.auJurosFuturos({ calc: 'futuro', tipo: 'simples', taxa: '1', tipTaxa: 1, prazo: '18', tipPrazo: 1, presente: '10.000,00', ...o });
  check(j({}).futuro === 11800 && j({ tipo: 'composto' }).futuro === 11961.47, 'R$ 10.000 a 1% ao mês por 18 meses: 11.800,00 (simples) e 11.961,47 (composto), como no DrCalc');
  check(j({ tipo: 'composto', taxa: '12', tipTaxa: 2, prazo: '540', tipPrazo: 0 }).futuro === 11852.97, '12% ao ano por 540 dias, composto: 11.852,97 (ano de 360 dias), como no DrCalc');
  check(j({ calc: 'presente', futuro: '11800', presente: '' }).presente === 10000 && j({ calc: 'presente', futuro: '11961,47', presente: '', tipo: 'composto' }).presente === 10000, 'valor presente a partir do futuro (simples e composto)');
  check(perto(j({ calc: 'taxa', futuro: '11800' }).taxa, 1, 1e-9) && perto(j({ calc: 'taxa', futuro: '11961.47', tipo: 'composto' }).taxa, 1, 1e-4), 'taxa a partir do presente, do futuro e do prazo');
  check(perto(j({ calc: 'prazo', futuro: '11800' }).prazo, 18, 1e-9) && perto(j({ calc: 'prazo', futuro: '11961.47', tipo: 'composto' }).prazo, 18, 1e-3), 'prazo a partir do presente, do futuro e da taxa (18 meses)');
  const a = j({ calc: 'prazo', futuro: '11800', taxa: '1', tipTaxa: 1, tipPrazo: 2 });
  check(perto(a.prazo, 1.5, 1e-9), 'o prazo sai na unidade escolhida (1,5 ano)');
  const c = j({ presente: '50000', prazo: '60' });
  check(c.futuro === 80000 && c.comparacao.tipo === 'composto' && c.comparacao.futuro === 90834.83 && c.juros === 30000, '50.000 a 1% a.m. por 60 meses: 80.000,00 simples; 90.834,83 composto para comparar');
  check(M.auJurosFuturos({ calc: 'futuro', tipo: 'simples', taxa: '0', tipTaxa: 1, prazo: '10', tipPrazo: 1, presente: '100' }) === null && M.auJurosFuturos({ calc: 'futuro', tipo: 'simples', taxa: '1', tipTaxa: 1, prazo: '', tipPrazo: 1, presente: '100' }) === null, 'faltou dado: não calcula');
  const cr = M.auCronogramaJuros(j({ tipo: 'composto' }));
  check(cr.length === 18 && cr[17].saldo === 11961.47 && cr[0].saldo === 10100, 'cronograma: 18 linhas, 10.100,00 no 1º mês e 11.961,47 no último');
  const cs = M.auCronogramaJuros(j({ prazo: '45', tipPrazo: 0, taxa: '0,1', tipTaxa: 0 }));
  check(cs.length === 2 && cs[1].parcial === true && cs[1].saldo === j({ prazo: '45', tipPrazo: 0, taxa: '0,1', tipTaxa: 0 }).futuro, 'prazo que não é múltiplo de 30 dias: a última linha é o trecho parcial');
}
process.exit(falhas ? 1 : 0);
