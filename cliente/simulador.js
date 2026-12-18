
/* ============================================================
   SIMULADOR FINANCEIRO (prefixo sim) — Fase 3, etapa 3.6 (Análises > Simulador; proprietário, advogado e familiar)
   - Você monta um "e se" com receita extra, despesa nova, transferência PJ → PF e aporte na reserva, e vê o efeito no caixa livre (PJ + PF).
   - Usa a MESMA projeção do caixa dos próximos meses (Futuro) (anProjecao: parcelas com data, despesas não pagas, dia a dia pela média; alvarás de fora).
   - Padrão = "Este mês e o próximo" (curto prazo): PF e PJ separadas, com hoje no caixa, logo depois do gasto e como cada conta fecha o mês depois de pagar as despesas pendentes. 6 e 12 meses (caixa livre somado) ficam para dívidas longas.
   - Cada receita/despesa/aporte tem a conta (PF ou PJ); a transferência sempre sai da PJ e entra na PF.
   - NADA é gravado nos lançamentos. O cenário fica na memória da tela; "Guardar neste aparelho" salva só neste navegador (localStorage).
   - FAMILIAR (Finanças pessoais): versão só com a conta pessoal (sem PJ, sem transferência, sem "Pergunte ao app"); receita/salário e despesas que ele lança no cenário entram na conta dele.
   - O "Pergunte ao app" liga aqui: a resposta de um "e se" tem o botão "Abrir no Simulador" (simDeCenario converte a pergunta em eventos).
   ============================================================ */
var SIM_CHAVE = 'horus.simulador.v1';
var SIM_TIPOS = { receita: ['Receita extra', 'trending-up', MD_COR.verde], despesa: ['Despesa nova', 'trending-down', MD_COR.verm], transf: ['Transferência PJ → PF', 'arrow-left-right', MD_COR.azul], aporte: ['Aporte na reserva', 'piggy-bank', MD_COR.verde] };
var simS = { eventos: [], ed: null, n: 2, seq: 1 };
(function(){ try{ var o = JSON.parse(localStorage.getItem(SIM_CHAVE) || 'null'); if (o && Array.isArray(o.eventos)){ simS.eventos = o.eventos; simS.seq = o.eventos.length + 1; } }catch(e){} })();
function simMeses(){ var m0 = todayISO().slice(0, 7), l = []; for (var i = 0; i < 12; i++) l.push(deslocarMes(m0, i)); return l; }
function simIdx(mes){ var m0 = todayISO().slice(0, 7), i = 0; if (!/^\d{4}-\d{2}$/.test(mes || '') || mes < m0) return 0; for (var m = m0; m < mes && i < 60; m = deslocarMes(m, 1)) i++; return i; }
function simFam(){ try{ return ppFamiliar(); }catch(e){ return false; } }
function simConta(e){ return !simFam() && e && e.conta === 'pj' ? 'pj' : 'pf'; }
function simRot(tipo){ return simFam() && tipo === 'receita' ? 'Salário ou receita extra' : SIM_TIPOS[tipo][0]; }
function simDesc(e){
  var v = Number(e.valor) || 0, mes = mesCurto(e.mes), c = (e.tipo === 'transf' || simFam()) ? '' : ' · ' + (simConta(e) === 'pj' ? 'PJ' : 'PF');
  if (e.rep === 'mensal') return fmtMoeda(v) + ' por mês · a partir de ' + mes + c;
  if (e.rep === 'parcelas'){ var n = Math.max(2, parseInt(e.n, 10) || 2); return fmtMoeda(v) + ' em ' + n + 'x de ' + fmtMoeda(r2(v / n)) + ' · a partir de ' + mes + c; }
  return fmtMoeda(v) + ' · ' + mes + c;
}
/* efeito mês a mês: caixa livre e reserva, sem e com o cenário */
function simCalcular(eventos, H){
  var pr = anProjecao(Math.max(2, H)), n = pr.linhas.length, dCx = [], dRes = [], dC = { pf: [], pj: [] }, i, res = computeReservaInfo();
  for (i = 0; i < n; i++){ dCx.push(0); dRes.push(0); dC.pf.push(0); dC.pj.push(0); }
  eventos.forEach(function(e){
    var v = Number(e.valor) || 0; if (!(v > 0) || (simFam() && e.tipo === 'transf')) return;
    var i0 = simIdx(e.mes), sinal = e.tipo === 'receita' ? 1 : (e.tipo === 'despesa' || e.tipo === 'aporte' ? -1 : 0);
    for (var k = i0; k < n; k++){
      var j = k - i0, val = 0;
      if (e.rep === 'mensal') val = v;
      else if (e.rep === 'parcelas'){ var np = Math.max(2, parseInt(e.n, 10) || 2); if (j < np) val = v / np; }
      else if (j === 0) val = v;
      if (!val) continue;
      dCx[k] += sinal * val; if (e.tipo === 'aporte') dRes[k] += val;
      if (e.tipo === 'transf'){ dC.pj[k] -= val; dC.pf[k] += val; } else dC[simConta(e)][k] += sinal * val;
    }
  });
  var cx = 0, rs = 0, linhas = pr.linhas.map(function(l, k){
    cx = r2(cx + dCx[k]); rs = r2(rs + dRes[k]);
    return { m: l.m, base: l.saldoBase, cen: r2(l.saldoBase + cx), resBase: r2(res.atual), resCen: r2(res.atual + rs) };
  });
  /* por conta (PF e PJ): começa com + cenário + a receber − despesas = como fecha o mês */
  var contas = { pf: [], pj: [] };
  ['pf', 'pj'].forEach(function(c){
    var ib = pr.iniC[c], ic = pr.iniC[c];
    pr.linhas.forEach(function(l, k){
      var rec = l.pc[c].rec, desp = l.pc[c].desp, ev = r2(dC[c][k]), fb = r2(ib + rec - desp), fc = r2(ic + ev + rec - desp);
      contas[c].push({ m: l.m, iniBase: ib, iniCen: ic, ev: ev, rec: rec, desp: desp, depoisGasto: r2(ic + ev), fimBase: fb, fimCen: fc });
      ib = fb; ic = fc;
    });
  });
  var menor = function(f){ return linhas.reduce(function(a, l){ return !a || f(l) < f(a) ? l : a; }, null); };
  return { ini: pr.ini, iniC: pr.iniC, repasse: pr.repasseHoje, contas: contas, linhas: linhas, menorBase: menor(function(l){ return l.base; }), menorCen: menor(function(l){ return l.cen; }),
    negCen: linhas.filter(function(l){ return l.cen < -0.004; })[0] || null, negBase: linhas.filter(function(l){ return l.base < -0.004; })[0] || null };
}
/* do "e se" do Pergunte ao app para eventos do simulador */
function simDeCenario(c){
  var m0 = todayISO().slice(0, 7), valor = Math.abs(Number(c.valor) || 0), n = Math.max(1, Math.min(60, parseInt(c.parcelas, 10) || 1)), ent = Math.max(0, Number(c.entrada) || 0);
  var mes = /^\d{4}-\d{2}$/.test(c.mes || '') && c.mes >= m0 ? c.mes : m0, tipo = c.tipoEvento === 'entrada' ? 'receita' : 'despesa', d = String(c.descricao || '').slice(0, 60), out = [];
  if (ent > 0 && ent < valor) out.push({ tipo: tipo, valor: r2(ent), mes: mes, rep: 'uma', n: 1, conta: 'pf', desc: (d ? d + ' · ' : '') + 'entrada' });
  var resto = ent > 0 && ent < valor ? r2(valor - ent) : valor;
  if (n > 1) out.push({ tipo: tipo, valor: resto, mes: mes, rep: 'parcelas', n: n, conta: 'pf', desc: d });
  else out.push({ tipo: tipo, valor: resto, mes: mes, rep: 'uma', n: 1, conta: 'pf', desc: d });
  out.forEach(function(e, k){ e.id = 'p' + (k + 1); });
  return out;
}
function simAbrir(eventos){
  simS.eventos = eventos.slice(); simS.seq = eventos.length + 1; simS.ed = null; anPeriodo = 'sim';
  if (activeTab !== 'analises') setActiveTab('analises'); else renderAnalises();
}
function simPergunta(){
  var partes = simS.eventos.map(function(e){ var t = SIM_TIPOS[e.tipo][0].toLowerCase(); return t + (e.desc ? ' (' + e.desc + ')' : '') + ' de ' + simDesc(e); });
  return partes.length ? 'E se eu tivesse: ' + partes.join('; ') + '? O caixa aguenta? Em qual mês fica mais apertado?' : '';
}
function simForm(e){
  var meses = simMeses(), tipo = SIM_TIPOS[e.tipo], podeParc = e.tipo === 'receita' || e.tipo === 'despesa';
  return '<div class="sim-form"><div class="sim-ft"><b>' + (e.id ? 'Editar' : 'Novo') + ': ' + simRot(e.tipo) + '</b></div>' +
    '<label>Valor (R$)<input type="text" id="simV" inputmode="decimal" value="' + (e.valor ? String(e.valor).replace('.', ',') : '') + '" placeholder="ex.: 5000"></label>' +
    ((e.tipo === 'transf' || simFam()) ? '' : '<label>' + (e.tipo === 'receita' ? 'Entra na conta' : 'Sai da conta') + '<select id="simC"><option value="pf"' + (simConta(e) === 'pf' ? ' selected' : '') + '>Minha PF</option><option value="pj"' + (simConta(e) === 'pj' ? ' selected' : '') + '>PJ</option></select></label>') +
    '<label>Mês<select id="simM">' + meses.map(function(m){ return '<option value="' + m + '"' + (m === e.mes ? ' selected' : '') + '>' + escapeHtml(mesCurto(m)) + '</option>'; }).join('') + '</select></label>' +
    '<label>Quando<select id="simR" data-sim-rep="1"><option value="uma"' + (e.rep === 'uma' ? ' selected' : '') + '>Uma vez só</option><option value="mensal"' + (e.rep === 'mensal' ? ' selected' : '') + '>Todo mês, a partir daí</option>' + (podeParc ? '<option value="parcelas"' + (e.rep === 'parcelas' ? ' selected' : '') + '>Parcelado (o valor é o total)</option>' : '') + '</select></label>' +
    (e.rep === 'parcelas' ? '<label>Parcelas<input type="number" id="simN" min="2" max="60" value="' + (e.n || 3) + '"></label>' : '') +
    '<label class="sim-desc">Descrição (opcional)<input type="text" id="simD" maxlength="60" value="' + escapeHtml(e.desc || '') + '" placeholder="ex.: carro novo"></label>' +
    '<div class="sim-bt"><button type="button" class="btn btn-primary" data-sim="salvar">Salvar</button>' + (e.id ? '<button type="button" class="btn btn-ghost" data-sim="excluir">Excluir</button>' : '') + '<button type="button" class="btn btn-ghost" data-sim="cancelar">Cancelar</button></div></div>';
}
function simLerForm(){
  var g = function(id){ var x = document.getElementById(id); return x ? x.value : ''; }, e = simS.ed; if (!e) return;
  e.valor = orcNum(g('simV')); e.conta = g('simC') || e.conta || 'pf'; e.mes = g('simM') || e.mes; e.rep = g('simR') || e.rep; e.n = parseInt(g('simN'), 10) || e.n || 3; e.desc = g('simD');
}
/* curto prazo: PF e PJ separadas, este mês e o próximo */
function simV(v, sinal){
  var zero = Math.abs(v) < 0.005, neg = v < -0.004;
  if (sinal && zero) return '<span class="saldo-data">—</span>';
  return '<b class="' + (neg ? 'neg' : '') + '">' + (sinal ? (v > 0 ? '+ ' : '− ') : (neg ? '− ' : '')) + fmtMoeda(Math.abs(v)) + '</b>';
}
function simLin(rot, a, b, cls){ return '<div class="sim-lin' + (cls ? ' ' + cls : '') + '"><span>' + rot + '</span><span>' + a + '</span><span>' + b + '</span></div>'; }
function simNomeConta(c){ return c === 'pj' ? 'a PJ' : 'a PF'; }
function simVereditoFam(S){
  var mes = function(k){ return escapeHtml(mesCurto(S.linhas[k].m)); }, a = S.contas.pf[0], b = S.contas.pf[1];
  var resumo = 'Você fecha ' + mes(0) + ' com ' + fmtMoeda(a.fimCen) + ' (sem o cenário: ' + fmtMoeda(a.fimBase) + ') e ' + mes(1) + ' com ' + fmtMoeda(b.fimCen) + ' (sem o cenário: ' + fmtMoeda(b.fimBase) + ').';
  var ruins = [a, b].map(function(x, k){ return { x: x, k: k }; }).filter(function(q){ return q.x.fimCen < -0.004; });
  if (!ruins.length) return '<div class="an-sem-aviso ok"><b>Com este cenário o seu dinheiro fecha este mês e o próximo no positivo.</b><span>' + resumo + '</span></div>';
  var txt = ruins.map(function(q){ return mes(q.k) + ' (−' + fmtMoeda(Math.abs(q.x.fimCen)) + (q.x.fimBase < -0.004 ? ', e sem o cenário já estaria no negativo' : '') + ')'; }).join('; ');
  return '<div class="an-sem-aviso neg"><b>Com este cenário você fica no negativo em ' + txt + '.</b><span>' + resumo + '</span></div>';
}
function simVeredito(S){
  if (simFam()) return simVereditoFam(S);
  var ruins = [], mes = function(k){ return escapeHtml(mesCurto(S.linhas[k].m)); };
  [0, 1].forEach(function(k){ ['pf', 'pj'].forEach(function(c){ var x = S.contas[c][k]; if (x.fimCen < -0.004) ruins.push({ c: c, k: k, x: x }); }); });
  var pf0 = S.contas.pf[0], pf1 = S.contas.pf[1];
  var resumo = 'A PF fecha ' + mes(0) + ' com ' + fmtMoeda(pf0.fimCen) + ' (sem o cenário: ' + fmtMoeda(pf0.fimBase) + ') e ' + mes(1) + ' com ' + fmtMoeda(pf1.fimCen) + ' (sem o cenário: ' + fmtMoeda(pf1.fimBase) + ').';
  if (!ruins.length) return '<div class="an-sem-aviso ok"><b>Com este cenário a PF e a PJ fecham este mês e o próximo no positivo.</b><span>' + resumo + '</span></div>';
  var r = ruins[0], outra = S.contas[r.c === 'pf' ? 'pj' : 'pf'][r.k], falta = -r.x.fimCen, folga = outra.fimCen;
  var txt = ruins.map(function(q){ return simNomeConta(q.c) + ' em ' + mes(q.k) + ' (−' + fmtMoeda(Math.abs(q.x.fimCen)) + (q.x.fimBase < -0.004 ? ', e sem o cenário já estaria no negativo' : '') + ')'; }).join('; ');
  var cobre = folga >= falta ? ' ' + (r.c === 'pf' ? 'A PJ' : 'A PF') + ' tem folga para cobrir: passar ' + fmtMoeda(falta) + ' ' + (r.c === 'pf' ? 'da PJ para a PF' : 'da PF para a PJ') + ' resolve.' : (folga > 0.004 ? ' Mesmo usando a folga ' + (r.c === 'pf' ? 'da PJ' : 'da PF') + ' (' + fmtMoeda(folga) + '), ainda faltaria ' + fmtMoeda(falta - folga) + '.' : '');
  return '<div class="an-sem-aviso neg"><b>Com este cenário ' + txt + ' fica no negativo.</b><span>' + resumo + cobre + '</span></div>';
}
function simPainel(S, tem){
  var h = '';
  [0, 1].forEach(function(k){
    var mes = S.linhas[k].m, mc = escapeHtml(mesCurto(mes));
    h += '<section class="ini-card an-card"><div class="an-tit"><h4>' + (k === 0 ? 'Este mês' : 'Mês que vem') + ' · ' + escapeHtml(mesLabel(mes)) + '</h4></div>';
    (simFam() ? [['pf', 'Minha conta']] : [['pf', 'Minha PF'], ['pj', 'PJ']]).forEach(function(c){
      var x = S.contas[c[0]][k], temEv = tem && Math.abs(x.ev) > 0.004;
      h += '<div class="sim-conta">' + simLin(c[1], 'Sem o cenário', 'Com o cenário', 'sim-cab') +
        simLin(k === 0 ? 'Hoje no caixa' : 'Começa com', simV(x.iniBase), simV(x.iniCen)) +
        (tem ? simLin(k === 0 ? 'O gasto do cenário' : 'Cenário no mês', '<span class="saldo-data">—</span>', simV(x.ev, true)) : '') +
        (k === 0 && temEv ? simLin('Logo depois do gasto', simV(x.iniBase), simV(x.depoisGasto), 'sim-dest') : '') +
        simLin(k === 0 ? 'Despesas pendentes' : 'Despesas do mês', simV(-x.desp, true), simV(-x.desp, true)) +
        (x.rec > 0.004 ? simLin('A receber (previsto)', simV(x.rec, true), simV(x.rec, true)) : '') +
        simLin('Fecha ' + mc, simV(x.fimBase), simV(x.fimCen), 'sim-fecha') + '</div>';
    });
    if (!simFam()) h += simLin('PF + PJ fecham ' + mc, simV(S.contas.pf[k].fimBase + S.contas.pj[k].fimBase), simV(S.contas.pf[k].fimCen + S.contas.pj[k].fimCen), 'sim-fecha sim-total') + '</section>';
  });
  h += '<div class="saldo-data an-nota">“Hoje no caixa” é o saldo informado mais os lançamentos feitos depois' + (S.repasse > 0.004 && !simFam() ? ' (na PJ já está descontado o repasse a pagar de ' + fmtMoeda(S.repasse) + ')' : '') + '. “A receber” são parcelas com data e receitas fixas ainda não recebidas (alvarás ficam de fora). Gastos do dia a dia que você ainda não lançou não entram aqui.</div>';
  return h;
}
function renderAnaliseSimulador(el){
  var w = Math.max(280, Math.floor((el.clientWidth || 360) - 30)), wMeia = (el.clientWidth || 360) >= 760 ? Math.floor(((el.clientWidth || 360) - 12) * 0.58) - 34 : w, h = '';
  var H = simS.n, curto = H < 6, S = simCalcular(simS.eventos, curto ? 2 : H), L = S.linhas, fim = L[L.length - 1], tem = simS.eventos.length > 0;
  var SB = curto ? simCalcular(simS.eventos, 12) : S;   /* aviso de longo prazo também no modo curto */
  h += '<div class="an-topo"><div class="segmented" id="anPeriodoSeg" role="group" aria-label="Período">' + anSegBotoes() + '</div></div>';
  h += '<div class="sim-hor"><span>Olhar</span><div class="segmented" role="group" aria-label="Quanto tempo olhar">' + [[2, 'Este mês e o próximo'], [6, '6 meses'], [12, '12 meses']].map(function(o){ return '<button type="button" class="seg-btn' + (H === o[0] || (curto && o[0] === 2) ? ' active' : '') + '" data-sim="n:' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
  h += '<div class="an-sem-aviso ok"><b>Aqui nada é gravado.</b><span>Você monta um “e se” e vê o efeito ' + (simFam() ? 'no seu dinheiro' : 'na PF e na PJ') + ': hoje, logo depois do gasto e depois de pagar as despesas do mês. Sair da tela apaga o cenário, a não ser que você guarde neste aparelho. Para dívidas longas (carro, casa), use 6 ou 12 meses.</span></div>';
  if (tem && curto) h += simVeredito(S);
  if (tem && SB.negCen) h += '<div class="an-sem-aviso neg"><b>' + (curto ? 'Olhando mais adiante (12 meses): c' : 'C') + 'om este cenário o caixa livre fica negativo em ' + escapeHtml(mesLabel(SB.negCen.m)) + ' (−' + fmtMoeda(Math.abs(SB.negCen.cen)) + ').</b><span>' + (SB.negBase ? 'Sem o cenário ele já ficaria negativo em ' + escapeHtml(mesLabel(SB.negBase.m)) + '.' : 'Sem o cenário o caixa não fica negativo.') + '</span></div>';
  else if (tem && !curto) h += '<div class="an-sem-aviso ok"><b>Com este cenário o caixa livre não fica negativo em nenhum dos próximos ' + H + ' meses.</b><span>O ponto mais baixo é ' + fmtMoeda(S.menorCen.cen) + ', em ' + escapeHtml(mesLabel(S.menorCen.m)) + '.</span></div>';
  /* cenário */
  var linhasEv = simS.eventos.map(function(e){
    var t = SIM_TIPOS[e.tipo];
    return '<div class="sim-ev">' + mdIc(t[1], t[2]) + '<span class="sim-tx"><b>' + escapeHtml(e.desc || simRot(e.tipo)) + '</b><span class="saldo-data">' + (e.desc ? escapeHtml(simRot(e.tipo)) + ' · ' : '') + escapeHtml(simDesc(e)) + '</span></span><button type="button" class="md-link" data-sim="editar:' + escapeHtml(e.id) + '">editar</button></div>';
  }).join('');
  var cen = '<section class="ini-card an-card"><div class="an-tit an-tit-acao"><h4>Cenário</h4>' + (tem ? '<button type="button" class="an-sem-mais" data-sim="limpar">limpar ›</button>' : '') + '</div>' +
    (tem ? linhasEv : '<div class="financeiro-vazio">Nenhum evento ainda. Adicione o que quer testar.</div>') +
    (simS.ed ? simForm(simS.ed) : '<div class="plano-tit sim-tit">Adicionar ao cenário</div><div class="sim-opcoes">' + [['receita', simFam() ? 'Salário ou receita' : 'Receita extra', 'entra dinheiro'], ['despesa', 'Despesa nova', 'sai dinheiro'], ['transf', 'Transferência', 'da PJ para a PF'], ['aporte', 'Aporte', 'para a reserva']].filter(function(o){ return !(simFam() && o[0] === 'transf'); }).map(function(o){ var t = SIM_TIPOS[o[0]]; return '<button type="button" class="sim-opc" data-sim="novo:' + o[0] + '">' + mdIc(t[1], t[2]) + '<span class="sim-opc-tx"><b>' + o[1] + '</b><span>' + o[2] + '</span></span></button>'; }).join('') + '</div>') +
    (tem && !simS.ed ? '<div class="sim-acoes"><button type="button" class="btn btn-ghost" data-sim="guardar">Guardar neste aparelho</button>' + (!simFam() && typeof paTemSample === 'function' && paTemSample() ? '<button type="button" class="btn btn-ghost" data-pa-abrir="' + escapeHtml(simPergunta()) + '">Perguntar ao app</button>' : '') + '</div>' : '') +
    (simFam() ? '<div class="saldo-data an-nota">Para testar um salário ou uma despesa que se repete, escolha <b>Todo mês, a partir daí</b>. O salário e as despesas que você já lançou em Finanças entram sozinhos; aqui você só soma o que quer testar.</div>' : '<div class="saldo-data an-nota">Quem usa o <b>Pergunte ao app</b> (“e se eu…”) pode abrir a resposta aqui, já preenchida: é o mesmo cálculo, só que com tela para ajustar.</div>') + '</section>';
  /* gráfico e indicadores */
  var pontos = L.map(function(l){ return { rot: anRotMes(l.m), v: { base: l.base, cen: l.cen }, tip: '<b>' + escapeHtml(mesCurto(l.m)) + '</b><br>Sem o cenário: <b>' + fmtMoeda(l.base) + '</b><br>Com o cenário: <b>' + fmtMoeda(l.cen) + '</b>' }; });
  var series = [{ key: 'base', nome: 'Sem o cenário', cor: 'var(--an-ref, #8D8D95)', tracejada: true }, { key: 'cen', nome: 'Com o cenário', cor: 'var(--accent)' }];
  var kp = function(rot, v, cls, foot){ return '<div class="md-card md-kpi an-kpi-i"><div class="md-h"><span class="md-k"><span>' + rot + '</span></span></div><b class="md-v' + (cls ? ' ' + cls : '') + '">' + v + '</b><div class="md-foot">' + foot + '</div></div>'; };
  var dir = '<section class="ini-card an-card"><div class="an-tit an-tit-acao"><h4>Caixa livre' + (simFam() ? '' : ' (PJ + PF)') + ' · hoje × cenário</h4></div>' +
    '<div class="saldo-data">Começa com o caixa de hoje: ' + fmtMoeda(S.ini) + '. Só parcelas com data e despesas não pagas; alvarás ficam de fora.</div>' +
    anLegenda(series.map(function(s){ return { nome: s.nome, cor: s.cor }; })) + anLinhas({ w: wMeia, pontos: pontos, series: series, rotulo: 'Caixa livre previsto, sem e com o cenário' }) +
    anTabela(['Mês', 'Sem o cenário', 'Com o cenário'], L.map(function(l){ return [escapeHtml(mesCurto(l.m)), fmtMoeda(l.base), fmtMoeda(l.cen)]; })) + '</section>' +
    '<div class="md-kpis sim-kpis">' + kp('Caixa livre em ' + escapeHtml(mesCurto(fim.m)), fmtMoeda(fim.cen), fim.cen < 0 ? 'neg' : '', 'antes: ' + fmtMoeda(fim.base)) +
    kp('Menor caixa no período', fmtMoeda(S.menorCen.cen), S.menorCen.cen < 0 ? 'neg' : '', escapeHtml(mesCurto(S.menorCen.m)) + ' · antes: ' + fmtMoeda(S.menorBase.base) + ' (' + escapeHtml(mesCurto(S.menorBase.m)) + ')') +
    kp('Reserva em ' + escapeHtml(mesCurto(fim.m)), fmtMoeda(fim.resCen), '', 'antes: ' + fmtMoeda(fim.resBase)) + '</div>';
  var tipos = {}; simS.eventos.forEach(function(e){ tipos[e.tipo] = 1; });
  var nota = (tipos.transf ? '<div class="an-sem-nota"><span>↔</span><div>A <b>transferência PJ → PF não muda o caixa livre</b> (o dinheiro só muda de bolso); ela reduz o caixa da PJ e aumenta o da PF.</div></div>' : '') +
    (tipos.aporte ? '<div class="an-sem-nota"><span>↗</span><div>O <b>aporte na reserva sai do caixa livre</b> e entra na reserva (por isso o caixa cai e a reserva sobe).</div></div>' : '');
  h += '<div class="sim-grid">' + cen + '<div class="sim-dir">' + simPainel(S, tem) + (curto ? '' : dir) + (nota ? '<section class="ini-card an-card">' + nota + '</section>' : '') + '</div></div>';
  el.innerHTML = h + '<div id="anTip" class="an-tip" role="status" style="display:none;"></div>';
  anTipEl = qs('anTip');
}
document.addEventListener('click', function(ev){
  var b = ev.target.closest ? ev.target.closest('#anWrap [data-sim]') : null; if (!b) return;
  var a = b.getAttribute('data-sim'), p = a.split(':'), k = p[0], v = p[1];
  if (k === 'novo'){ simS.ed = { id: null, tipo: v, valor: 0, mes: todayISO().slice(0, 7), rep: 'uma', n: 3, conta: 'pf', desc: '' }; }
  else if (k === 'editar'){ var e0 = simS.eventos.filter(function(x){ return x.id === v; })[0]; if (e0) simS.ed = JSON.parse(JSON.stringify(e0)); }
  else if (k === 'cancelar'){ simS.ed = null; }
  else if (k === 'salvar'){
    simLerForm(); var e = simS.ed;
    if (!(e.valor > 0)){ toast('Digite um valor maior que zero.'); return; }
    if (e.rep === 'parcelas' && !(e.n >= 2)){ toast('Informe pelo menos 2 parcelas.'); return; }
    if (e.id){ simS.eventos = simS.eventos.map(function(x){ return x.id === e.id ? e : x; }); }
    else { e.id = 's' + (simS.seq++); simS.eventos.push(e); }
    simS.ed = null;
  }
  else if (k === 'excluir'){ var id = simS.ed && simS.ed.id; simS.eventos = simS.eventos.filter(function(x){ return x.id !== id; }); simS.ed = null; }
  else if (k === 'limpar'){ simS.eventos = []; simS.ed = null; try{ localStorage.removeItem(SIM_CHAVE); }catch(e1){} }
  else if (k === 'guardar'){ try{ localStorage.setItem(SIM_CHAVE, JSON.stringify({ eventos: simS.eventos })); toast('Cenário guardado neste aparelho.'); }catch(e2){ toast('Não consegui guardar neste aparelho.'); } return; }
  else if (k === 'n'){ simS.n = v === '12' ? 12 : (v === '6' ? 6 : 2); }
  renderAnalises();
});
document.addEventListener('change', function(ev){
  var s = ev.target && ev.target.closest ? ev.target.closest('#anWrap [data-sim-rep]') : null; if (!s || !simS.ed) return;
  simLerForm(); renderAnalises();
});
/* Pergunte ao app: "Abrir no Simulador" na resposta de um "e se" */
document.addEventListener('click', function(ev){
  var b = ev.target.closest ? ev.target.closest('[data-sim-pergunte]') : null; if (!b) return;
  var t = paHistorico[parseInt(b.getAttribute('data-sim-pergunte'), 10)]; if (!t || !t.cen) return;
  paFechar(); simAbrir(simDeCenario(t.cen));
});
(function(){
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { simS: simS, simDeCenario: simDeCenario, simAbrir: simAbrir, simCalcular: simCalcular });
  var st = document.createElement('style'); st.id = 'simCss';
  st.textContent = '.sim-grid{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.3fr);gap:12px;align-items:start}.sim-dir{display:flex;flex-direction:column;gap:12px}.sim-grid .an-card{margin:0}@media(max-width:999px){.sim-grid{grid-template-columns:minmax(0,1fr)}}' +
    '.sim-ev{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--border)}.sim-ev:first-of-type{border-top:0}.sim-tx{flex:1;min-width:0}.sim-tx b{display:block;font-size:var(--t4)}' +
    '.sim-hor{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px}.sim-hor>span{font-size:var(--t2);font-weight:700;color:var(--ink-soft)}.sim-hor .segmented{flex:1;min-width:0}.sim-hor .seg-btn{white-space:normal;line-height:1.2}' +
    '.sim-conta{margin:10px 0 12px}.sim-lin{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr) minmax(0,1fr);gap:6px;align-items:baseline;padding:6px 0;border-top:1px solid var(--border);font-size:var(--t3)}.sim-lin>span{min-width:0}.sim-lin>span:nth-child(n+2){text-align:right;white-space:nowrap}.sim-lin b{font-weight:700}.sim-lin b.neg{color:var(--urgente)}' +
    '.sim-cab{border-top:0;border-bottom:2px solid var(--border);font-weight:800;font-size:var(--t2);color:var(--ink-soft);padding-top:0}.sim-cab>span:first-child{color:var(--ink);font-size:var(--t3)}.sim-dest{background:var(--surface-2);border-radius:10px;padding:6px 8px;margin:2px -8px}.sim-fecha{border-top:2px solid var(--border);font-weight:700}.sim-total{border-top-style:dashed;margin-top:4px}' +
    '.sim-bt{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}' +
    '.sim-tit{margin:16px 0 8px}.sim-opcoes{display:grid;grid-template-columns:1fr 1fr;gap:8px}.sim-opc{display:flex;align-items:center;gap:10px;text-align:left;border:1px solid var(--border);background:var(--surface);color:var(--ink);border-radius:14px;padding:10px 12px;font:inherit;cursor:pointer;min-width:0;transition:background .12s,border-color .12s}.sim-opc:hover{background:var(--surface-2);border-color:var(--accent)}.sim-opc-tx{display:flex;flex-direction:column;min-width:0}.sim-opc-tx b{font-size:var(--t3);font-weight:700;line-height:1.25}.sim-opc-tx span{font-size:var(--t1);color:var(--ink-soft);line-height:1.3}' +
    '.sim-acoes{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:14px 0 4px;padding-top:12px;border-top:1px solid var(--border)}.sim-acoes .btn{width:100%;justify-content:center}' +
    '.sim-form{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0;padding:12px;border-radius:14px;background:var(--surface-2)}.sim-ft{grid-column:1/-1}.sim-form label{display:flex;flex-direction:column;gap:4px;font-size:var(--t2);color:var(--ink-soft);font-weight:600}.sim-form input,.sim-form select{height:40px;border-radius:12px;border:1px solid var(--border);background:var(--surface);color:var(--ink);font:inherit;padding:0 10px}.sim-desc,.sim-bt{grid-column:1/-1}' +
    '.md-kpis.sim-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.sim-kpis .md-card{cursor:default}@media(max-width:560px){.sim-lin{grid-template-columns:minmax(0,1fr) auto auto;gap:10px;font-size:var(--t2)}.sim-lin>span:nth-child(n+2){min-width:84px}.sim-hor>span{display:none}.sim-hor .segmented{display:grid;grid-template-columns:1fr 1fr}.sim-hor .seg-btn:first-child{grid-column:1/-1}.md-kpis.sim-kpis{grid-template-columns:minmax(0,1fr)}.sim-form{grid-template-columns:1fr}}';
  document.head.appendChild(st);
})();
