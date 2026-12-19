/* CRÉDITO DO CLIENTE NO ACORDO (Fase 3b). O termo de acordo diz o que o devedor paga (ou entrega) ao credor; isso é dinheiro DO CLIENTE,
   não receita do escritório. Fica no acordo cadastrado em `credito` e é só controle: nunca entra em computeStatsAcordos, listarUnidades,
   Entradas, Finanças nem nos avisos de honorários (esses leem só valorMeuHonorario/parcelas).
   credito = { sentido: 'receber'|'pagar', total: centavos, itens: [{ id, k, rotulo, valor: centavos, data, pago, pagoEm }], geradoEm }
   Dinheiro em CENTAVOS inteiros (regra do app para valores novos). */
function acrAddMeses(s, k){
  var p = String(s).split('-').map(Number), y = p[0], m = p[1], d = p[2], t = (m - 1) + k, yy = y + Math.floor(t / 12), mm = ((t % 12) + 12) % 12;
  var ult = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
  return yy + '-' + ('0' + (mm + 1)).slice(-2) + '-' + ('0' + Math.min(d, ult)).slice(-2);
}
var ACR_MEIO = { pix: 'Pix', penhora: 'penhora', deposito: 'depósito judicial' };
/* d = dados do termo (acDados); devolve o crédito, ou null se o plano ainda não está fechado */
function acrDoTermo(d){
  if (!d || !(d.blocos || []).length) return null;
  var pl = null; try{ pl = acPlano(d); }catch(e){ return null; }
  if (!pl || pl.dif !== 0 || !pl.total) return null;
  var itens = [], n = 0;
  var put = function(k, rotulo, valor, data){ if (valor > 0) itens.push({ id: 'i' + (++n), k: k, rotulo: rotulo, valor: valor, data: data || '', pago: false, pagoEm: '' }); };
  pl.itens.forEach(function(it){
    var b = it.b;
    if (it.tipo === 'entrada') put('entrada', 'Entrada (' + (ACR_MEIO[b.meio] || 'Pix') + ')', it.v, b.data);
    else if (it.tipo === 'unica') put('unica', 'Parcela única', it.v, b.data);
    else if (it.tipo === 'parcelas'){
      var q = it.valores.length, rot = b.rotulo || 'Parcela';
      it.valores.forEach(function(v, i){ put('parcela', rot + ' ' + (i + 1) + '/' + q, v, b.primeiroVencimento ? acrAddMeses(b.primeiroVencimento, i * (b.intervalo || 1)) : ''); });
    } else if (it.tipo === 'dacao') put('dacao', 'Entrega de ' + (b.bem || 'bem'), it.v, b.dataEntrega);
    else if (it.tipo === 'compra') put('compra', 'Compra e venda com compensação' + (b.bem ? ' (' + b.bem + ')' : ''), it.abate, b.repasseData);
  });
  if (!itens.length) return null;
  return { sentido: d.nossoLado === 'devedor' ? 'pagar' : 'receber', total: pl.total, itens: itens, geradoEm: new Date().toISOString() };
}
/* o mesmo, a partir da ficha guardada na minuta (sem precisar da tela aberta) */
function acrDoFicha(ac){
  if (!ac) return null;
  return acrDoTermo({ total: acNum(ac.total), blocos: (ac.blocos || []).map(acBlocoDados), ajustarCentavos: !!ac.ajustar, nossoLado: ac.lado === 'devedor' ? 'devedor' : 'credor' });
}
/* o que já foi pago, o que falta e a próxima data (tudo em centavos) */
function acrResumo(c){
  var itens = (c && c.itens) || [], pagos = itens.filter(function(i){ return i.pago; }), abertos = itens.filter(function(i){ return !i.pago; });
  var soma = function(l){ return l.reduce(function(t, i){ return t + (Number(i.valor) || 0); }, 0); };
  var hoje = typeof todayISO === 'function' ? todayISO() : new Date().toISOString().slice(0, 10);
  var datados = abertos.filter(function(i){ return i.data; }).sort(function(a, b){ return a.data < b.data ? -1 : 1; });
  return { n: itens.length, pagos: pagos.length, pago: soma(pagos), falta: soma(abertos), total: soma(itens), proximo: datados[0] || null, atrasados: datados.filter(function(i){ return i.data < hoje; }).length };
}
function acrBrl(cents){ return fmtMoeda((Number(cents) || 0) / 100); }

/* ---------- cartão do acordo: dois blocos de cores distintas ---------- */
var ACR_INFO_HON = 'Os honorários são do escritório: entram em Finanças e nos totais desta aba.';
var ACR_INFO_CRED = 'O que o cliente recebe ou paga no acordo é dele, não do escritório: serve só para acompanhar e cobrar, e não entra em Finanças nem nos totais desta aba.';
function acrHonorariosHtml(a, inner){
  return '<div class="av-bloco av-hon"><div class="av-bt">Seus honorários ' + (typeof infoHtml === 'function' ? infoHtml(ACR_INFO_HON, 'Seus honorários') : '') + '</div>' + inner + '</div>';
}
function acrCreditoHtml(a){
  var c = a.credito; if (!c || !(c.itens || []).length) return '';
  var r = acrResumo(c), pct = r.total ? Math.round(r.pago / r.total * 100) : 0, rec = c.sentido !== 'pagar';
  var linhas = c.itens.map(function(i){
    var atras = !i.pago && i.data && typeof todayISO === 'function' && i.data < todayISO();
    return '<div class="av-it' + (i.pago ? ' ok' : '') + (atras ? ' atr' : '') + '"><div class="av-it-t"><b>' + escapeHtml(i.rotulo) + '</b><small>' + (i.data ? (atras ? 'venceu em ' : 'vence em ') + fmtData(i.data) : 'sem data') + (i.pago && i.pagoEm ? ' · pago em ' + fmtData(i.pagoEm) : '') + '</small></div>' +
      '<div class="av-it-v">' + acrBrl(i.valor) + '</div><button type="button" class="btn-text av-it-b" data-av-pg="' + escapeHtml(a.id) + '" data-i="' + escapeHtml(i.id) + '">' + (i.pago ? 'Desfazer' : (rec ? 'Recebido' : 'Pago')) + '</button></div>';
  }).join('');
  return '<div class="av-bloco av-cred"><div class="av-bt">Crédito do cliente ' + (typeof infoHtml === 'function' ? infoHtml(ACR_INFO_CRED, 'Crédito do cliente') : '') + '</div>' +
    '<div class="av-cr-top"><span>' + (rec ? 'A receber pelo cliente' : 'A pagar pelo cliente') + '</span><b>' + acrBrl(r.total) + '</b></div>' +
    '<div class="kc-barra"><i style="width:' + pct + '%"></i></div><div class="kc-sub">' + r.pagos + ' de ' + r.n + (r.n === 1 ? ' item' : ' itens') + (rec ? ' recebidos' : ' pagos') + ' · falta ' + acrBrl(r.falta) + (r.atrasados ? ' · ' + r.atrasados + (r.atrasados === 1 ? ' atrasado' : ' atrasados') : '') + '</div>' +
    '<div class="av-its">' + linhas + '</div>' + acrDescHtml(a, r) + '</div>';
}
/* descumprimento: mostra o saldo e a multa do próprio termo antes de registrar */
function acrMultaPct(a){
  var d = typeof avMinutaDoAcordo === 'function' ? avMinutaDoAcordo(a) : null, cl = d && d.f && d.f.ac && d.f.ac.cl;
  return cl && cl.multa !== false ? (acNum(cl.multaPct) || 0) : 0;
}
function acrDescHtml(a, r){
  if (a.termoSit === 'descumprido'){
    var x = a.descumprimento || {};
    return '<div class="av-desc"><b>Descumprimento registrado' + (x.em ? ' em ' + fmtData(x.em) : '') + '</b><div>Saldo ' + acrBrl(x.saldo) + (x.multa ? ' + multa de ' + String(x.multaPct).replace('.', ',') + '% (' + acrBrl(x.multa) + ')' : '') + ' = <b>' + acrBrl((x.saldo || 0) + (x.multa || 0)) + '</b> <span class="saldo-data">sem correção nem juros</span></div></div>';
  }
  if (!r.falta || a.termoSit === 'cumprido') return '';
  if (window.__acrDesc !== a.id) return '<div class="av-desc-b"><button type="button" class="btn-text" data-av-desc="abrir" data-id="' + escapeHtml(a.id) + '">Registrar descumprimento</button></div>';
  var pct = acrMultaPct(a), multa = Math.round(r.falta * pct / 100);
  return '<div class="av-desc"><b>Registrar descumprimento</b><div>Saldo que falta: <b>' + acrBrl(r.falta) + '</b></div>' + (pct ? '<div>Multa do termo (' + String(pct).replace('.', ',') + '%): <b>' + acrBrl(multa) + '</b></div><div>Total ≈ <b>' + acrBrl(r.falta + multa) + '</b> <span class="saldo-data">sem correção nem juros</span></div>' : '<div class="saldo-data">Este termo não tem multa.</div>') +
    '<div class="av-desc-b"><button type="button" class="btn-danger-text" data-av-desc="confirmar" data-id="' + escapeHtml(a.id) + '">Registrar</button><button type="button" class="btn-text" data-av-desc="cancelar" data-id="' + escapeHtml(a.id) + '">Cancelar</button></div></div>';
}
function acrDescumprir(acordoId){
  var a = acordos.filter(function(x){ return x.id === acordoId; })[0]; if (!a || !a.credito) return;
  var r = acrResumo(a.credito), pct = acrMultaPct(a);
  return persistPatchAcordo(a, { termoSit: 'descumprido', termoSitEm: todayISO(), descumprimento: { em: todayISO(), saldo: r.falta, multaPct: pct, multa: Math.round(r.falta * pct / 100) } });
}
function acrMarcarPago(acordoId, itemId){
  var a = acordos.filter(function(x){ return x.id === acordoId; })[0]; if (!a || !a.credito) return;
  var c = JSON.parse(JSON.stringify(a.credito));
  c.itens.forEach(function(i){ if (i.id === itemId){ i.pago = !i.pago; i.pagoEm = i.pago ? todayISO() : ''; } });
  return persistPatchAcordo(a, { credito: c });
}
function acrLigarCartao(listEl){
  Array.prototype.forEach.call(listEl.querySelectorAll('[data-av-pg]'), function(el){ el.addEventListener('click', function(ev){ ev.stopPropagation(); acrMarcarPago(el.getAttribute('data-av-pg'), el.getAttribute('data-i')); }); });
  Array.prototype.forEach.call(listEl.querySelectorAll('[data-av-desc]'), function(el){
    el.addEventListener('click', function(ev){
      ev.stopPropagation(); var k = el.getAttribute('data-av-desc'), id = el.getAttribute('data-id');
      if (k === 'confirmar'){ window.__acrDesc = ''; acrDescumprir(id); return; }
      window.__acrDesc = k === 'abrir' ? id : ''; renderAcordos();
    });
  });
}

/* ---------- Central de atenção e Resumo ---------- */
function acrLista(){ return (typeof acordos === 'undefined' ? [] : acordos).filter(function(a){ return !a.arquivado && a.credito && (a.credito.itens || []).length; }); }
function acrAtencao(){
  var hoje = todayISO(), lim = somarDias(hoje, 3), atras = 0, breve = 0, n = 0, div = 0;
  acrLista().forEach(function(a){
    if (a.termoSit === 'cumprido' || a.termoSit === 'descumprido') return;
    var ab = a.credito.itens.filter(function(i){ return !i.pago && i.data; }), at = ab.filter(function(i){ return i.data < hoje; }).length, br = ab.filter(function(i){ return i.data >= hoje && i.data <= lim; }).length;
    if (at || br) n++; atras += at; breve += br;
  });
  try{ if (typeof avDivergentes === 'function') div = avDivergentes().length; }catch(e){}
  return (atras || breve || div) ? [{ atras: atras, breve: breve, n: n, div: div }] : [];
}
function acrCentralChip(x){
  var p = []; if (x.atras) p.push(x.atras + (x.atras === 1 ? ' item do crédito do cliente atrasado' : ' itens do crédito do cliente atrasados')); if (x.breve) p.push(x.breve + (x.breve === 1 ? ' vence em até 3 dias' : ' vencem em até 3 dias')); if (x.div) p.push(x.div + (x.div === 1 ? ' termo diferente do cadastro' : ' termos diferentes do cadastro'));
  return '<div class="stall-chip" data-acr-central="1">' + upData(todayISO(), x.atras ? 'up-d-atraso' : '') + '<div class="up-top"><span>Acordos dos clientes <span class="est ' + (x.atras ? 'est-atraso' : 'est-breve') + '">Acordos</span></span></div><div class="up-when">' + escapeHtml(p.join(' · ')) + ' · toque para ver</div></div>';
}
function acrResumoCardHtml(){
  var l = acrLista(); if (!l.length || typeof mdCard !== 'function') return '';
  var hoje = todayISO(), rec = 0, pago = 0, falta = 0, atras = 0, prox = [];
  l.forEach(function(a){
    var r = acrResumo(a.credito), sinal = a.credito.sentido === 'pagar' ? -1 : 1; if (sinal < 0) return;
    rec += r.total; pago += r.pago; falta += r.falta;
    a.credito.itens.forEach(function(i){ if (!i.pago && i.data){ if (i.data < hoje) atras++; prox.push({ a: a, i: i }); } });
  });
  prox.sort(function(x, y){ return x.i.data < y.i.data ? -1 : 1; });
  var linhas = prox.slice(0, 4).map(function(x){ return '<div class="av-rs-l"><span><b>' + escapeHtml(x.a.partes || 'Sem nome') + '</b><small>' + escapeHtml(x.i.rotulo) + ' · ' + (x.i.data < hoje ? 'venceu em ' : 'vence em ') + fmtData(x.i.data) + '</small></span><b>' + acrBrl(x.i.valor) + '</b></div>'; }).join('');
  return mdCard('Acompanhamento dos acordos dos clientes', '<div class="av-rs-t"><div><small>A receber pelos clientes</small><b>' + acrBrl(falta) + '</b></div><div><small>Já recebido</small><b>' + acrBrl(pago) + '</b></div><div><small>Atrasados</small><b' + (atras ? ' class="neg"' : '') + '>' + atras + '</b></div></div>' + (linhas ? '<div class="av-rs-ls">' + linhas + '</div>' : ''), null, 'O que cada cliente recebe nos acordos. É dinheiro do cliente, não do escritório: não entra nos totais de honorários.');
}
if (typeof document !== 'undefined') document.addEventListener('click', function(ev){ var b = ev.target.closest ? ev.target.closest('[data-acr-central]') : null; if (b){ ev.preventDefault(); try{ setActiveTab('acordos'); }catch(e){} } });
(function(){
  if (typeof document === 'undefined') return;
  var st = document.createElement('style');
  st.textContent = '.av-bloco{border-radius:12px;padding:10px 12px;margin-top:10px}.av-bt{font-weight:800;font-size:var(--t2);display:flex;align-items:center;gap:6px;margin-bottom:4px}' +
    '.av-hon{background:rgba(183,121,30,.08);border:1.5px solid rgba(183,121,30,.5)}.av-hon .av-bt{color:#B7791E}' +
    '.av-cred{background:rgba(42,120,214,.07);border:1.5px dashed rgba(42,120,214,.65)}.av-cred .av-bt{color:#2A78D6}' +
    '.av-cr-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:var(--t2)}.av-cr-top b{font-size:var(--t4,17px)}' +
    '.av-cred .kc-barra i{background:#2A78D6}.av-its{margin-top:6px}.av-it{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid rgba(42,120,214,.18)}.av-it-t{flex:1;min-width:0;display:flex;flex-direction:column}.av-it-t small{color:var(--muted,#6b7385);font-size:var(--t1)}' +
    '.av-desc,.av-div{background:#fff7e6;border:1px solid #f0d9a8;border-radius:10px;padding:8px 10px;margin-top:8px;font-size:var(--t2);color:#6b4500}.av-desc-b{margin-top:4px;display:flex;gap:8px;flex-wrap:wrap}.av-div ul{margin:4px 0 6px 18px;padding:0}' +
    '.av-rs-t{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:6px}.av-rs-t small{display:block;color:var(--muted,#6b7385);font-size:var(--t1)}.av-rs-t b{font-size:var(--t4,17px);font-variant-numeric:tabular-nums}.av-rs-t b.neg{color:#D93B3B}' +
    '.av-rs-ls{margin-top:8px}.av-rs-l{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-top:1px solid var(--line,#e3e6ee);font-size:var(--t2)}.av-rs-l span{min-width:0;display:flex;flex-direction:column}.av-rs-l small{color:var(--muted,#6b7385);font-size:var(--t1)}' +
    '.av-it-v{font-weight:700;white-space:nowrap}.av-it.ok .av-it-t b,.av-it.ok .av-it-v{opacity:.55;text-decoration:line-through}.av-it.atr .av-it-t small{color:#D93B3B;font-weight:700}.av-it-b{flex-shrink:0}';
  document.head.appendChild(st);
})();
