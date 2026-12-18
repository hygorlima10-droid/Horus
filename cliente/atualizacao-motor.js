/* ATUALIZAÇÃO MONETÁRIA: o motor de cálculo (só contas, sem tela; usado pela aba "Atualização" e pelos testes).
   Método conferido com o demonstrativo do TJDFT (JuriscalcWeb), com os índices oficiais do Banco Central e do IBGE:
   - CORREÇÃO: índice escolhido do MÊS DA DATA do valor até o ÚLTIMO MÊS PUBLICADO (inclusive), nunca além do mês anterior ao da data final.
   - JUROS: simples, sobre o valor já corrigido; soma das taxas mensais, com PRÓ-RATA DIA no mês parcial (dias da data do valor, inclusive, até a data final, exclusive).
     Perfil "Lei 14.905/2024": juros legais antes de 30/08/2024 (0,5% a.m. até 10/01/2003, 1% a.m. depois) e taxa legal (Selic − IPCA, Banco Central) depois.
   - ABATIMENTOS: só correção (não há mora em valor já pago); saem do total atualizado, cada um com a sua data e o seu valor.
   - CUSTAS E DESPESAS: só correção. MULTA E HONORÁRIOS DO ART. 523 (CPC): percentuais sobre o saldo atualizado (principais + correção + juros − abatimentos).
   - HONORÁRIOS SUCUMBENCIAIS: percentual (sobre o valor da causa, da condenação ou um valor atualizado informado) ou valor fixo; correção desde a data-base (Súmula 14 do STJ: ajuizamento,
     se sobre o valor da causa; arbitramento nos demais casos) e juros desde o trânsito em julgado (art. 85, §16 do CPC; REsp 1.984.292/DF).
   - MULTA CONTRATUAL: percentual (sobre o principal atualizado ou sobre o total atualizado) ou valor fixo (que corre como um principal, com correção e juros desde a sua data).
   Séries: { ipca: {'2026-01': 0.33, ...}, inpc, igpm, igpdi, ipca15, ipcae, selic, tr, taxalegal } em % ao mês. Datas em ISO (AAAA-MM-DD). Valores em reais. */
var AU_INDICES = [['ipca', 'IPCA (IBGE)'], ['inpc', 'INPC (IBGE)'], ['igpm', 'IGP-M (FGV)'], ['igpdi', 'IGP-DI (FGV)'], ['ipca15', 'IPCA-15 (IBGE)'], ['ipcae', 'IPCA-E (IBGE)'], ['selic', 'Selic acumulada no mês'], ['tr', 'TR'], ['nenhum', 'Sem correção']];
var AU_MARCO_LEI = '2024-08-30', AU_INICIO = '1994-07';
function auR2(x){ var s = x < 0 ? -1 : 1; return s * Math.round(Math.abs(x) * 100 + 1e-7) / 100; }
/* lê o valor digitado, em qualquer jeito: 405.985,90 · 405985,90 · 405985.90 · R$ 1.000 · 1,5 (o último separador, se for vírgula ou ponto com 1, 2 ou 4+ dígitos depois, é o decimal; ponto com 3 dígitos depois, como em 1.000, é milhar) */
function auNum(v){
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  var s = String(v == null ? '' : v).trim(), neg = /^\s*(-|−|\()/.test(s); s = s.replace(/[^\d.,]/g, ''); if (!s) return 0;
  var lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (lc >= 0) s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (ld >= 0){ var p = s.split('.'); if (p.length > 2) s = s.replace(/\./g, ''); else if (p[1].length === 3 && p[0] !== '0' && p[0] !== '' && p[0].length <= 3) s = p[0] + p[1]; }
  var n = parseFloat(s); return isFinite(n) ? (neg ? -n : n) : 0;
}
function auYM(iso){ return String(iso).slice(0, 7); }
function auDiasDoMes(y, m){ return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
function auDias(a, b){ return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
function auMais(ym, n){ var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + (m < 9 ? '0' : '') + (m + 1); }
function auIso(y, m, d){ return y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d; }
function auUltimoDia(ym){ return ym + '-' + auDiasDoMes(Number(ym.slice(0, 4)), Number(ym.slice(5, 7))); }
function auSomaDias(iso, n){ return new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10); }

/* REGIMES por período: { ate: data ISO inclusive ou null, indice, juros: { tipo: 'legais' | 'taxalegal' | 'fixo' | 'nenhum', taxa } }.
   O índice de cada MÊS vem do regime do último dia desse mês quando a troca cai no meio dele não existe: a troca de índice vale do mês da data de troca em diante. */
function auRegimes(c){
  var idx = c.indice || 'ipca', p = c.perfil || 'lei14905', r;
  if (p === 'selic') r = [{ ate: '2024-08-29', indice: 'selic', juros: { tipo: 'nenhum' } }, { ate: null, indice: idx, juros: { tipo: 'taxalegal' } }];
  else if (p === 'personalizado'){ var j = c.jurosPers || { tipo: 'taxalegal' }; r = [{ ate: null, indice: idx, juros: j }]; }
  else r = [{ ate: '2024-08-29', indice: idx, juros: { tipo: 'legais' } }, { ate: null, indice: idx, juros: { tipo: 'taxalegal' } }];
  if (c.troca && c.troca.data && c.troca.indice){   /* "trocar de índice em…": do mês da data em diante vale o outro índice */
    r = r.map(function(x){ return { ate: x.ate, indice: x.indice, juros: x.juros, trocaDe: auYM(c.troca.data), indice2: c.troca.indice }; });
  }
  return r;
}
function auRegimeDoDia(regs, iso){ for (var i = 0; i < regs.length; i++) if (regs[i].ate == null || iso <= regs[i].ate) return regs[i]; return regs[regs.length - 1]; }
function auIndiceDoMes(regs, ym){
  var r = auRegimeDoDia(regs, ym + '-01'), id = r.indice;   /* o regime que vale no 1º dia do mês manda no índice do mês inteiro */
  if (r.trocaDe && ym >= r.trocaDe) id = r.indice2;
  return id;
}

/* fator de correção (em fração: 1,04097) e dados da conta. dataIni inclusive pelo MÊS; vai até o mês anterior ao da data final */
function auCorrecao(c, S, dataIni, dataFinal){
  var regs = auRegimes(c), ini = auYM(dataIni), fim = auMais(auYM(dataFinal), -1), f = 1, usados = [], ultimo = null, projetados = 0, avisos = [];
  if (ini < AU_INICIO){ avisos.push('Há valores anteriores a 07/1994 (Plano Real): a correção começa em 07/1994.'); ini = AU_INICIO; }
  var ym = ini, ult = {};
  while (ym <= fim){
    var id = auIndiceDoMes(regs, ym);
    if (id !== 'nenhum'){
      var serie = S[id] || {}, v = serie[ym];
      if (v == null && c.projetar && ult[id] != null){ v = ult[id]; projetados++; }
      if (v != null){ f *= 1 + v / 100; ult[id] = v; ultimo = ym; usados.push(id); }
    }
    ym = auMais(ym, 1);
  }
  return { fator: f, ultimoMes: ultimo, projetados: projetados, avisos: avisos, indices: usados.filter(function(x, i, a){ return a.indexOf(x) === i; }) };
}

/* % de juros acumulado de dataIni (inclusive) até dataFinal (exclusive), pró-rata dia. */
function auJuros(c, S, dataIni, dataFinal, opc){
  opc = opc || {}; if (!(dataFinal > dataIni)) return { pct: 0, projetados: 0 };
  var regs = auRegimes(c), pct = 0, proj = 0, ym = auYM(dataIni), fimYm = auYM(dataFinal), tlUlt = null;
  var tl = S.taxalegal || {};
  Object.keys(tl).forEach(function(k){ if (tlUlt == null || k > tlUlt) tlUlt = k; });
  while (ym <= fimYm){
    var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)), dim = auDiasDoMes(y, m);
    var ini = ym === auYM(dataIni) ? dataIni : auIso(y, m, 1), fimEx = ym === fimYm ? dataFinal : auSomaDias(auIso(y, m, dim), 1);
    /* se há troca de regime dentro do mês, divide por dia: antes e depois da data de corte */
    var cortes = [ini];
    regs.forEach(function(r){ if (r.ate){ var cx = auSomaDias(r.ate, 1); if (cx > ini && cx < fimEx) cortes.push(cx); } });
    if (y === 2003 && m === 1){ var c2 = '2003-01-11'; if (c2 > ini && c2 < fimEx) cortes.push(c2); }
    cortes.sort(); cortes.push(fimEx);
    for (var i = 0; i < cortes.length - 1; i++){
      var a = cortes[i], b = cortes[i + 1]; if (!(b > a)) continue;
      var dias = auDias(a, b), reg = auRegimeDoDia(regs, a), j = reg.juros || { tipo: 'nenhum' }, tx = 0;
      if (j.tipo === 'fixo') tx = auNum(j.taxa);
      else if (j.tipo === 'legais') tx = a <= '2003-01-10' ? 0.5 : 1;
      else if (j.tipo === 'taxalegal'){
        var v = tl[ym];
        if (v == null){ if (ym <= '2024-08') v = 1; else if (c.projetar && tlUlt && tl[tlUlt] != null){ v = tl[tlUlt]; proj++; } }
        tx = v == null ? 0 : v;
      }
      pct += tx * dias / dim;
    }
    ym = auMais(ym, 1);
  }
  return { pct: pct, projetados: proj };
}

/* uma linha de valor: corrige desde a data e, se for o caso, soma os juros */
function auLinha(c, S, data, valor, dataFinal, comJuros, dataJuros){
  var k = auCorrecao(c, S, data, dataFinal), atualizado = auR2(valor * k.fator), atualizacao = auR2(atualizado - valor);
  var jp = comJuros ? auJuros(c, S, dataJuros || data, dataFinal) : { pct: 0, projetados: 0 };
  var juros = auR2(atualizado * jp.pct / 100);
  return { data: data, valor: auR2(valor), fatorPct: (k.fator - 1) * 100, atualizacao: atualizacao, atualizado: atualizado, jurosPct: jp.pct, juros: juros, total: auR2(atualizado + juros),
           ultimoMes: k.ultimoMes, projetados: k.projetados + jp.projetados, avisos: k.avisos, indices: k.indices };
}
function auSoma(l, campos){ var o = {}; campos.forEach(function(k){ o[k] = auR2(l.reduce(function(s, x){ return s + (x[k] || 0); }, 0)); }); return o; }

function auCalcular(c, S){
  var fim = c.dataFinal, avisos = [], ultimos = [], proj = 0;
  var termoC = c.termoCorrecao && c.termoCorrecao.modo === 'unica' && c.termoCorrecao.data ? c.termoCorrecao.data : null;
  var termoJ = c.termoJuros && c.termoJuros.modo === 'unica' && c.termoJuros.data ? c.termoJuros.data : null;
  var reg = function(x){ if (x.ultimoMes) ultimos.push(x.ultimoMes); proj += x.projetados || 0; (x.avisos || []).forEach(function(a){ if (avisos.indexOf(a) < 0) avisos.push(a); }); return x; };
  var principais = (c.principais || []).filter(function(p){ return p.data && auNum(p.valor); }).map(function(p){
    var x = reg(auLinha(c, S, termoC || p.data, auNum(p.valor), fim, true, termoJ || p.data)); x.data = p.data; x.desc = p.desc || ''; if (p.sm) x.sm = auNum(p.sm); return x; });
  if (fim) principais.forEach(function(p){ if (p.data > fim) avisos.indexOf('Há valor com data posterior à data final do cálculo.') < 0 && avisos.push('Há valor com data posterior à data final do cálculo.'); });
  var A = auSoma(principais, ['valor', 'atualizacao', 'atualizado', 'juros', 'total']);
  var abatimentos = (c.abatimentos || []).filter(function(p){ return p.data && auNum(p.valor); }).map(function(p){
    var x = reg(auLinha(c, S, termoC || p.data, auNum(p.valor), fim, false)); x.data = p.data; x.desc = p.desc || ''; return x; });
  var D = auSoma(abatimentos, ['valor', 'atualizacao', 'atualizado']);
  var custas = (c.custas || []).filter(function(p){ return p.data && auNum(p.valor); }).map(function(p){
    var x = reg(auLinha(c, S, p.data, auNum(p.valor), fim, false)); x.data = p.data; x.desc = p.desc || ''; return x; });
  var C = auSoma(custas, ['valor', 'atualizacao', 'atualizado']);
  var base = auR2(A.total - D.atualizado), ac = c.acessorios || {}, acessorios = [], credor = [], hons = [];
  var pctDe = function(x){ return auNum(x); };
  if (ac.multa523 && ac.multa523.ativo){ var m1 = auR2(base * pctDe(ac.multa523.pct) / 100); acessorios.push({ tipo: 'multa523', desc: 'Multa conforme art. 523, §1º do CPC', base: base, pct: pctDe(ac.multa523.pct), total: m1 }); credor.push(m1); }
  if (ac.multaContratual && ac.multaContratual.ativo){
    var mc = ac.multaContratual;
    if (mc.modo === 'fixo' && auNum(mc.valor) && mc.data){ var lx = reg(auLinha(c, S, mc.data, auNum(mc.valor), fim, true)); acessorios.push({ tipo: 'multaContratual', desc: 'Multa contratual (valor fixo)', base: auNum(mc.valor), pct: null, principal: lx.atualizado, juros: lx.juros, total: lx.total, data: mc.data }); credor.push(lx.total); }
    else if (mc.modo !== 'fixo'){ var bm = mc.base === 'total' ? A.total : A.atualizado, v2 = auR2(bm * pctDe(mc.pct) / 100); acessorios.push({ tipo: 'multaContratual', desc: 'Multa contratual (' + (mc.base === 'total' ? 'sobre o total atualizado' : 'sobre o principal atualizado') + ')', base: bm, pct: pctDe(mc.pct), total: v2 }); credor.push(v2); }
  }
  var h1 = 0, h2 = 0;
  if (ac.hon523 && ac.hon523.ativo){ h1 = auR2(base * pctDe(ac.hon523.pct) / 100); acessorios.push({ tipo: 'hon523', desc: { execucao: 'Honorários da execução (art. 827 do CPC)', monitoria: 'Honorários da ação monitória (art. 701 do CPC)' }[c.cenario] || 'Honorários de cumprimento de sentença (art. 523 do CPC)', base: base, pct: pctDe(ac.hon523.pct), total: h1 }); }
  var hs = ac.honSuc;
  if (hs && hs.ativo){
    var fixo = hs.modo === 'fixo', vBase = fixo ? auNum(hs.valor) : auNum(hs.valorBase), dBase = hs.dataBase || null;
    if (vBase){
      var corrige = (fixo || hs.base !== 'informado') && dBase, k = corrige ? reg(auCorrecao(c, S, dBase, fim)) : { fator: 1 };
      var baseAtu = auR2(vBase * k.fator), prin = fixo ? baseAtu : auR2(baseAtu * pctDe(hs.pct) / 100);
      var jp = hs.transito ? auJuros(c, S, hs.transito, fim) : { pct: 0, projetados: 0 }; proj += jp.projetados || 0;
      var jur = auR2(prin * jp.pct / 100); h2 = auR2(prin + jur);
      var rot = { causa: 'do valor da causa atualizado', condenacao: 'da condenação atualizada', informado: 'do valor atualizado informado' }[hs.base] || '';
      acessorios.push({ tipo: 'honSuc', desc: 'Honorários sucumbenciais' + (fixo ? ' (valor fixo atualizado)' : ' (' + pctDe(hs.pct) + '% ' + rot + ')'), base: baseAtu, baseHistorica: vBase, pct: fixo ? null : pctDe(hs.pct),
        principal: prin, juros: jur, jurosPct: jp.pct, total: h2, fatorPct: (k.fator - 1) * 100, dataBase: dBase, transito: hs.transito || null });
    }
  }
  var cred = auR2(base + credor.reduce(function(s, x){ return s + x; }, 0) + C.atualizado), honTot = auR2(h1 + h2);
  var ult = ultimos.length ? ultimos.reduce(function(a, b){ return a < b ? a : b; }) : null;
  return { dataFinal: fim, principais: principais, A: A, abatimentos: abatimentos, D: D, base523: base, acessorios: acessorios, custas: custas, C: C,
    agrupamento: { honorarios523: h1, honorariosSuc: h2, totalHonorarios: honTot, montanteCredor: cred, totalCalculo: auR2(cred + honTot) },
    indiceAte: ult, projetados: proj, avisos: avisos };
}

/* evolução do saldo (principais atualizados + juros − abatimentos atualizados) ao fim de cada mês, até a data final */
function auEvolucao(c, S){
  var datas = (c.principais || []).map(function(p){ return p.data; }).filter(Boolean).sort();
  if (!datas.length || !c.dataFinal) return [];
  var out = [], ym = auYM(datas[0]), fimYm = auYM(c.dataFinal);
  while (ym <= fimYm){
    var fim = ym === fimYm ? c.dataFinal : auUltimoDia(ym), c2 = JSON.parse(JSON.stringify(c)); c2.dataFinal = fim;
    c2.principais = (c.principais || []).filter(function(p){ return p.data && p.data <= fim; }); c2.abatimentos = (c.abatimentos || []).filter(function(p){ return p.data && p.data <= fim; });
    c2.custas = []; c2.acessorios = {};
    var r = auCalcular(c2, S);
    out.push({ mes: ym, data: fim, historico: r.A.valor, correcao: r.A.atualizacao, juros: r.A.juros, abatimentos: r.D.atualizado, saldo: auR2(r.A.total - r.D.atualizado), projetado: r.projetados > 0 });
    ym = auMais(ym, 1);
  }
  return out;
}

/* parcelas sucessivas: a 1ª data, o valor, a quantidade e a periodicidade; o dia do mês se mantém (31 vira o último dia dos meses curtos) */
function auGerarParcelas(o){
  var l = [], d0 = o.data, valor = auNum(o.valor), n = Math.max(1, Math.min(480, parseInt(o.qtd, 10) || 1)), per = o.periodo || 'mes', ate = o.ate || null;
  var dia0 = Number(d0.slice(8, 10)), ym0 = auYM(d0);
  for (var i = 0; i < 480; i++){
    var d;
    if (per === 'semana') d = auSomaDias(d0, 7 * i);
    else if (per === 'ano'){ var ym = auMais(ym0, 12 * i); d = ym + '-' + (function(x){ return x < 10 ? '0' + x : x; })(Math.min(dia0, auDiasDoMes(Number(ym.slice(0, 4)), Number(ym.slice(5, 7))))); }
    else { var ym2 = auMais(ym0, i); d = ym2 + '-' + (function(x){ return x < 10 ? '0' + x : x; })(Math.min(dia0, auDiasDoMes(Number(ym2.slice(0, 4)), Number(ym2.slice(5, 7))))); }
    if (ate){ if (d > ate) break; } else if (i >= n) break;
    l.push({ data: d, valor: valor, desc: '' });
  }
  return l;
}

/* PENSÃO ALIMENTÍCIA: parcelas sucessivas cujo valor é um percentual do SALÁRIO MÍNIMO vigente no MÊS DO VENCIMENTO (série oficial do Banco Central).
   o = { pct: 30 (ou 150 para 1,5 salário), dia: 10, de: 'AAAA-MM' (1ª competência), ate: data final ISO, decimo13: true | false }.
   Mês sem salário mínimo publicado usa o último conhecido (marcado em `proj`). O 13º vence no mesmo dia da parcela de dezembro, no mesmo valor. */
function auGerarPensao(o, S){
  var sm = (S && S.salminimo) || {}, pct = auNum(o.pct), dia = Math.max(1, Math.min(31, parseInt(o.dia, 10) || 1)), ym = String(o.de || '').slice(0, 7), fim = o.ate, out = [], ult = null, i;
  if (!ym || !fim || !pct) return out;
  Object.keys(sm).forEach(function(k){ if (ult == null || k > ult) ult = k; });
  for (i = 0; i < 480; i++){
    var d = ym + '-' + (function(x){ return x < 10 ? '0' + x : '' + x; })(Math.min(dia, auDiasDoMes(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)))));
    if (d > fim) break;
    var v = sm[ym], proj = false; if (v == null && ult && ym > ult){ v = sm[ult]; proj = true; }
    if (v != null){
      var val = auR2(v * pct / 100), rot = pct === 100 ? '1 salário mínimo' : (auNum(pct).toLocaleString('pt-BR') + '% do salário mínimo');
      out.push({ data: d, valor: val, sm: v, proj: proj, desc: 'Pensão alimentícia · ' + rot + ' (R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + ')' });
      if (o.decimo13 && ym.slice(5, 7) === '12') out.push({ data: d, valor: val, sm: v, proj: proj, desc: '13º da pensão alimentícia · ' + rot });
    }
    ym = auMais(ym, 1);
  }
  return out;
}

/* JUROS FUTUROS: a calculadora simples (como a do DrCalc) para termo de acordo longo, novação de dívida e qualquer prazo futuro.
   o = { calc: 'futuro' | 'presente' | 'taxa' | 'prazo', tipo: 'simples' | 'composto', taxa (%), tipTaxa: 0 dia | 1 mês | 2 ano, prazo, tipPrazo: 0 dias | 1 meses | 2 anos, presente (R$), futuro (R$) }.
   Mês de 30 dias e ano de 360 dias. Devolve null se faltar dado. */
var AU_DIAS_UN = [1, 30, 360];
function auJurosFuturos(o){
  var tt = Number(o.tipTaxa) || 0, tp = Number(o.tipPrazo) || 0, comp = o.tipo === 'composto', P = auNum(o.presente), F = auNum(o.futuro), i = auNum(o.taxa) / 100, pz = auNum(o.prazo), n = pz * AU_DIAS_UN[tp] / AU_DIAS_UN[tt], r = { calc: o.calc, tipo: comp ? 'composto' : 'simples' };
  var fut = function(p, ii, nn){ return comp ? p * Math.pow(1 + ii, nn) : p * (1 + ii * nn); };
  if (o.calc === 'futuro'){ if (!(P > 0) || !(i > 0) || !(n > 0)) return null; F = fut(P, i, n); }
  else if (o.calc === 'presente'){ if (!(F > 0) || !(i > 0) || !(n > 0)) return null; P = comp ? F / Math.pow(1 + i, n) : F / (1 + i * n); }
  else if (o.calc === 'taxa'){ if (!(P > 0) || !(F > 0) || !(n > 0)) return null; i = comp ? Math.pow(F / P, 1 / n) - 1 : (F / P - 1) / n; }
  else if (o.calc === 'prazo'){ if (!(P > 0) || !(F > 0) || !(i > 0)) return null; n = comp ? Math.log(F / P) / Math.log(1 + i) : (F / P - 1) / i; pz = n * AU_DIAS_UN[tt] / AU_DIAS_UN[tp]; }
  else return null;
  if (!isFinite(F) || !isFinite(P) || !isFinite(i) || !isFinite(pz)) return null;
  r.presente = auR2(P); r.futuro = auR2(F); r.juros = auR2(F - P); r.taxa = i * 100; r.tipTaxa = tt; r.prazo = pz; r.tipPrazo = tp; r.dias = n * AU_DIAS_UN[tt];
  /* para comparar: o outro regime de capitalização, com os mesmos dados */
  if (o.calc === 'futuro') r.comparacao = { tipo: comp ? 'simples' : 'composto', futuro: auR2(comp ? P * (1 + i * n) : P * Math.pow(1 + i, n)) };
  return r;
}
/* cronograma: saldo ao fim de cada mês de 30 dias (e do último trecho, se o prazo não for múltiplo de 30 dias) */
function auCronogramaJuros(r){
  if (!r || !(r.dias > 0)) return [];
  var comp = r.tipo === 'composto', im = r.taxa / 100, mensal = comp ? Math.pow(1 + im, 30 / AU_DIAS_UN[r.tipTaxa]) - 1 : im * 30 / AU_DIAS_UN[r.tipTaxa], out = [], k, total = r.dias;
  for (k = 1; k * 30 <= total + 1e-9 && k <= 600; k++) out.push({ mes: k, dias: k * 30, saldo: auR2(comp ? r.presente * Math.pow(1 + mensal, k) : r.presente * (1 + mensal * k)) });
  if (total % 30 > 1e-9 && out.length < 600) out.push({ mes: Math.ceil(total / 30), dias: total, saldo: r.futuro, parcial: true });
  return out.map(function(x){ x.juros = auR2(x.saldo - r.presente); return x; });
}
