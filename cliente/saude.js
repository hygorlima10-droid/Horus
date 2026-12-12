/* ============================================================
   SAÚDE DOS DADOS (prefixo sd) — Configurações › Saúde dos dados.
   Um botão "Verificar agora" que confere, SÓ LENDO, os dados que o app já tem na tela e lista o que merece um olhar. Nunca corrige nada sozinho,
   não roda sozinho para mandar aviso (nada de e-mail nem notificação): a única coisa automática é o número (bolinha) de itens em "Atenção".
   - Organizada por ÁREA, em abas: Finanças, Jurídico, Equipe e Sistema (cada papel vê as suas: proprietário todas; advogado Finanças e Jurídico; estagiário Equipe; familiar Finanças).
   - 15 checagens. Cada item tem "Abrir" (vai ao cadastro) e "Dispensar": o item some e VOLTA SÓ SE O DADO MUDAR (a dispensa guarda uma "assinatura" do que foi visto).
   - Cada item traz, na própria tela, os registros envolvidos (`det`: valor, data, conta, categoria, quando foi lançado…), cada um com o seu "Abrir": ninguém precisa ir caçar na aba.
   - As dispensas são da PESSOA, iguais no celular e no computador (guardadas no servidor, em /api/saude; cada aparelho também guarda uma cópia).
   ============================================================ */
var SD_ABAS = [['fin', 'Finanças'], ['jur', 'Jurídico'], ['eq', 'Equipe'], ['sis', 'Sistema']];
var SD_POR_PAPEL = { proprietario: ['fin', 'jur', 'eq', 'sis'], advogado: ['fin', 'jur'], estagiario: ['eq'], secretaria: ['eq'], familiar: ['fin'] };
var sdS = { aba: '', res: null, quando: 0, aberto: {}, todos: {}, mostrarDisp: false, rodando: false, backup: undefined, pendRecarga: false };

function sdPapel(){ var e = window.__horusEu || {}; return e.papel || 'proprietario'; }
function sdAbasPermitidas(){ return SD_POR_PAPEL[sdPapel()] || []; }
function sdDias(a, b){ return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
function sdN(s){ return String(typeof normNome === 'function' ? normNome(s) : String(s || '').toLowerCase()).replace(/\s+/g, ' ').trim(); }
function sdMoeda(v){ return fmtMoeda(Number(v) || 0); }
function sdSig(s){ var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function sdPlural(n, um, varios){ return n + ' ' + (n === 1 ? um : varios); }
function sdProcTxt(n){ var d = String(n || '').replace(/\D/g, ''); return d.length === 20 ? d.slice(0, 7) + '-' + d.slice(7, 9) + '.' + d.slice(9, 13) + '.' + d.slice(13, 14) + '.' + d.slice(14, 16) + '.' + d.slice(16) : String(n || ''); }

/* ---------- dispensas (por pessoa, iguais em todos os aparelhos) ----------
   Cada chave guarda { s: assinatura do dado que foi dispensado (null = dispensa desfeita), t: carimbo }. O aparelho guarda uma cópia (localStorage) e sincroniza com o servidor
   (PUT /api/saude): vale o carimbo mais novo de cada chave, então dispensar no celular vale no computador e desfazer também. Sem conexão, continua valendo a cópia do aparelho. */
function sdChaveLS(){ var e = window.__horusEu || {}; return 'horus.saude.v2.' + (e.id || 'u'); }
function sdDispTudo(){
  var t = {}; try{ t = JSON.parse(localStorage.getItem(sdChaveLS()) || '{}') || {}; }catch(e){ t = {}; }
  if (!Object.keys(t).length){   /* aparelho que ainda tem a lista do formato antigo (só a assinatura por chave): vira o formato novo, com carimbo antigo */
    try{ var v1 = JSON.parse(localStorage.getItem(sdChaveLS().replace('.v2.', '.v1.')) || '{}') || {}; Object.keys(v1).forEach(function(k){ if (typeof v1[k] === 'string') t[k] = { s: v1[k], t: 1 }; }); }catch(e){}
  }
  return t;
}
function sdDispGravarTudo(t){ try{ localStorage.setItem(sdChaveLS(), JSON.stringify(t)); }catch(e){} }
function sdDispLer(){ var t = sdDispTudo(), o = {}; Object.keys(t).forEach(function(k){ if (t[k] && t[k].s !== null && t[k].s !== undefined) o[k] = t[k].s; }); return o; }
function sdMesclar(a, b){ var o = {}; [a, b].forEach(function(m){ Object.keys(m || {}).forEach(function(k){ var v = m[k]; if (v && typeof v === 'object' && (!o[k] || v.t > o[k].t)) o[k] = { s: v.s === undefined ? null : v.s, t: v.t }; }); }); return o; }
function sdDispSet(k, sig){ var t = sdDispTudo(); t[k] = { s: sig, t: Date.now() }; sdDispGravarTudo(t); return sdDispEnviar(); }
function sdDispDel(k){ var t = sdDispTudo(); t[k] = { s: null, t: Date.now() }; sdDispGravarTudo(t); return sdDispEnviar(); }
function sdDispEnviar(){
  var local = sdDispTudo();
  return fetch('/api/saude', { method: 'PUT', credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ d: local }) })
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(j){ if (j && j.d){ sdDispGravarTudo(sdMesclar(sdDispTudo(), j.d)); sdAtualizarTela(); } })
    .catch(function(){});
}

/* ---------- detalhes de cada item: linhas { t (o registro), s (os dados dele), go (abrir esse registro) } ---------- */
function sdQ(iso){ try{ return iso ? extFmtQuando(iso) : ''; }catch(e){ return ''; } }
function sdConta(c){ return c === 'pj' ? 'PJ' : 'PF'; }
function sdDiaTxt(d){ d = String(d || ''); return d.length === 10 ? fmtData(d) : d; }
function sdCatNome(id){ try{ return CATEGORIA_LABEL[catIdValida(id)] || ''; }catch(e){ return ''; } }
function sdIni(s, n){ s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function sdDespDet(d){
  var v = Number(d.valor != null ? d.valor : d.valorPadrao) || 0, dia = d.data || d.mesReferencia || '', p = [sdConta(d.coluna)];
  if (dia) p.push((d.tipo === 'unica' ? 'data ' : 'mês ') + sdDiaTxt(dia));
  var cat = sdCatNome(d.categoria); if (cat) p.push('categoria ' + cat);
  if (d.tipo === 'unica') p.push(d.pago ? 'paga' + (d.dataPagamento ? ' em ' + fmtData(d.dataPagamento) : '') : 'em aberto');
  if (d.parcelamento) p.push('parcelada'); if (d.origemExtrato) p.push('veio do extrato');
  var q = sdQ(d.criadoEm); if (q) p.push('lançada em ' + q);
  if (d.observacoes) p.push('obs.: ' + sdIni(d.observacoes, 60));
  return { t: (d.nome || 'Sem nome') + ' · ' + sdMoeda(v), s: p.join(' · '), go: function(){ sdFechar(); try{ abrirEdicaoDespesa(d.id); }catch(e){} } };
}
function sdRecDet(x){
  var dia = x.data || x.mesReferencia || '', p = [sdConta(x.coluna)];
  if (dia) p.push(sdDiaTxt(dia)); if (x.recorrente) p.push('recorrente'); if (x.origemExtrato) p.push('veio do extrato');
  var q = sdQ(x.criadoEm); if (q) p.push('lançada em ' + q);
  return { t: (x.descricao || x.nome || 'Receita') + ' · ' + sdMoeda(x.valor), s: p.join(' · '), go: function(){ sdFechar(); try{ abrirEdicaoReceita(x.id); }catch(e){} } };
}
function sdMovDet(m, x){
  var rot = x.tipo === 'aporte' ? 'Aporte' : (x.tipo === 'retirada' ? 'Retirada' : 'Rendimento'), p = ['data ' + sdDiaTxt(x.dia)];
  if (x.origemExtrato) p.push('veio do extrato'); var q = sdQ(x.data); if (q) p.push('lançado em ' + q);
  return { t: rot + ' de ' + sdMoeda(Math.abs(Number(x.valor) || 0)), s: p.join(' · '), go: function(){ sdFechar(); try{ sdIrFin('patrimonio'); abrirMetaHist(m.id); }catch(e){} } };
}
function sdClienteDet(c){
  var n = (prDocs || []).filter(function(p){ return (p.clienteIds || []).indexOf(c.id) >= 0; }).length, a = 0; try{ a = docsDoCliente(c.id).length; }catch(e){}
  var p = []; if (c.telefone) p.push(c.telefone); if (c.email) p.push(c.email); if (c.criadoEm) p.push('cadastrado em ' + fmtData(String(c.criadoEm).slice(0, 10)));
  p.push(sdPlural(n, 'processo', 'processos')); p.push(sdPlural(a, 'Inicial/acordo/alvará', 'Iniciais/acordos/alvarás'));
  return { t: c.nome, s: p.join(' · '), go: function(){ sdFechar(); try{ abrirClienteEdit({ id: c.id }); }catch(e){} } };
}

/* ---------- navegação (fecha a janela e abre o cadastro) ---------- */
function sdFechar(){ var ov = qs('overlaySd'); if (ov) ov.classList.remove('show'); }
function sdIrFin(aba, busca){
  sdFechar(); try{ setActiveTab('financeiro'); }catch(e){}
  var b = document.querySelector('#drawer [data-fin="' + aba + '"]'); if (b) b.click();
  if (busca && aba === 'despesas' && typeof dspS !== 'undefined'){ try{ dspS.q = busca; if (typeof dspAplicar === 'function') dspAplicar(); }catch(e){} }
}
function sdIrAba(tab){ sdFechar(); try{ setActiveTab(tab); }catch(e){} }

/* ---------- as checagens: cada uma devolve itens { k (chave estável), t (título), s (detalhe), sig (assinatura do dado), go (abrir) } ---------- */
function sdFinDup(){
  var out = [], g = {};
  (despesas || []).forEach(function(d){
    if (d.tipo !== 'unica' || d.transferenciaId) return;
    var v = Number(d.valor != null ? d.valor : d.valorPadrao) || 0, dia = d.data || d.mesReferencia || '';
    var k = 'd|' + (d.coluna || '') + '|' + sdN(d.nome) + '|' + v.toFixed(2) + '|' + dia; (g[k] = g[k] || []).push(d);
  });
  Object.keys(g).forEach(function(k){
    var l = g[k]; if (l.length < 2) return; var d = l[0], v = Number(d.valor != null ? d.valor : d.valorPadrao) || 0, dia = d.data || d.mesReferencia || '';
    out.push({ k: k, t: (d.nome || 'Sem nome') + ' · ' + sdMoeda(v), s: l.length + ' despesas iguais' + (dia ? ' em ' + (dia.length === 10 ? fmtData(dia) : dia) : '') + ' (' + (d.coluna === 'pj' ? 'PJ' : 'PF') + ')', sig: l.map(function(x){ return x.id; }).sort().join(','), det: l.map(sdDespDet), go: function(){ sdIrFin('despesas', d.nome || ''); } });
  });
  var r = {};
  (receitasManuais || []).forEach(function(x){
    if (x.transferenciaId) return; var v = Number(x.valor) || 0, k = 'r|' + (x.coluna || '') + '|' + sdN(x.descricao) + '|' + v.toFixed(2) + '|' + (x.data || x.mesReferencia || ''); (r[k] = r[k] || []).push(x);
  });
  Object.keys(r).forEach(function(k){
    var l = r[k]; if (l.length < 2) return; var x = l[0];
    out.push({ k: k, t: (x.descricao || 'Receita') + ' · ' + sdMoeda(x.valor), s: l.length + ' receitas iguais' + (x.data ? ' em ' + fmtData(x.data) : '') + ' (' + (x.coluna === 'pj' ? 'PJ' : 'PF') + ')', sig: l.map(function(y){ return y.id; }).sort().join(','), det: l.map(sdRecDet), go: function(){ sdIrFin(x.coluna === 'pj' ? 'pj' : 'pf'); } });
  });
  (metas || []).forEach(function(m){
    var g2 = {}; (m.movimentos || []).forEach(function(x){ if (x.tipo === 'inicial') return; var k = 'm|' + m.id + '|' + x.tipo + '|' + (Number(x.valor) || 0).toFixed(2) + '|' + x.dia; (g2[k] = g2[k] || []).push(x); });
    Object.keys(g2).forEach(function(k){
      var l = g2[k]; if (l.length < 2) return; var x = l[0], rot = x.tipo === 'aporte' ? 'aporte' : (x.tipo === 'retirada' ? 'retirada' : 'rendimento');
      out.push({ k: k, t: (m.nome || 'Meta') + ' · ' + rot + ' de ' + sdMoeda(Math.abs(Number(x.valor) || 0)), s: l.length + ' movimentos iguais em ' + fmtData(x.dia), sig: l.map(function(y){ return y.id; }).sort().join(','), det: l.map(function(y){ return sdMovDet(m, y); }), go: function(){ sdIrFin('patrimonio'); } });
    });
  });
  return out;
}
/* transferência PJ ↔ PF: a despesa de um lado e a receita do outro têm o mesmo código; se só existe um dos lados, o saldo das duas contas fica errado */
function sdFinTransf(){
  var m = {};
  (despesas || []).forEach(function(d){ if (d.transferenciaId){ var o = m[d.transferenciaId] = m[d.transferenciaId] || { d: null, r: null }; o.d = d; } });
  (receitasManuais || []).forEach(function(x){ if (x.transferenciaId){ var o = m[x.transferenciaId] = m[x.transferenciaId] || { d: null, r: null }; o.r = x; } });
  var out = [];
  Object.keys(m).forEach(function(id){
    var o = m[id]; if (o.d && o.r) return;
    var ex = o.d || o.r, valor = o.d ? (o.d.valor != null ? o.d.valor : o.d.valorPadrao) : o.r.valor;
    out.push({ k: id, t: (o.d ? o.d.nome : o.r.descricao) || 'Transferência', s: 'Só existe ' + (o.d ? 'a despesa (' + (o.d.coluna === 'pj' ? 'PJ' : 'PF') + ')' : 'a receita (' + (o.r.coluna === 'pj' ? 'PJ' : 'PF') + ')') + ' de ' + sdMoeda(valor) + '; falta o outro lado', sig: id + '|' + (o.d ? 'd' : 'r') + '|' + (Number(valor) || 0), det: [o.d ? sdDespDet(o.d) : sdRecDet(o.r), { t: 'Falta o outro lado', s: 'a ' + (o.d ? 'receita' : 'despesa') + ' de ' + sdMoeda(valor) + ' na conta ' + (o.d ? (o.d.coluna === 'pj' ? 'PF' : 'PJ') : (o.r.coluna === 'pj' ? 'PF' : 'PJ')) + ' (a transferência deve ter os dois lados)' }], go: function(){ if (o.d) sdIrFin('despesas', o.d.nome || ''); else sdIrFin(o.r.coluna === 'pj' ? 'pj' : 'pf'); } });
  });
  return out;
}
function sdFinOutros(){
  if (typeof catRcColeta !== 'function' || typeof CAT_PRONTO !== 'undefined' && !CAT_PRONTO) return [];
  var c = catRcColeta(), out = [];
  c.desp.concat(c.dd).forEach(function(x){
    out.push({ k: x.k + ':' + x.id, t: x.t + ' · ' + sdMoeda(x.v), s: 'está em “Outros” · sugestão: ' + x.sug + (x.d ? ' · ' + fmtData(x.d) : ''), sig: x.sug + '|' + x.v, det: (function(){ var d0 = x.id ? (despesas || []).filter(function(z){ return z.id === x.id; })[0] : null; return d0 ? [sdDespDet(d0)] : null; })(), go: function(){ sdFechar(); try{ catRcAbrir(); }catch(e){} } });
  });
  return out;
}
function sdFinFatura(){
  var out = [];
  (extratos || []).forEach(function(doc){
    if (doc.tipo !== 'documento' || doc.kind !== 'fatura' || doc.status !== 'concluido' || !doc.dados || !doc.dados.diferenca || !doc.dados.diferenca.v) return;
    var x = doc.dados, df = x.diferenca;
    out.push({ k: doc.id, t: (doc.titulo || 'Fatura do cartão'), s: 'total ' + fatM(x.total) + ' · compras lidas ' + fatM(x.soma) + ' · diferença ' + (df.v > 0 ? '' : '− ') + fatM(Math.abs(df.v)), sig: x.total + '|' + x.soma + '|' + df.v, det: (function(){ var n = (x.compras || x.itens || x.lanc || []).length, l = [{ t: 'Total da fatura', s: fatM(x.total) }, { t: 'Soma das compras lidas', s: fatM(x.soma) + (n ? ' · ' + sdPlural(n, 'compra', 'compras') : '') }, { t: 'Diferença', s: (df.v > 0 ? 'faltam ' : 'sobram ') + fatM(Math.abs(df.v)) + ' em relação ao total' }]; var q = sdQ(doc.lidoEm || doc.criadoEm); l.push({ t: 'Arquivo', s: (doc.titulo || 'fatura') + (q ? ' · lido em ' + q : ''), go: function(){ sdIrAba('extratos'); } }); return l; })(), go: function(){ sdIrAba('extratos'); } });
  });
  return out;
}
function sdFinReserva(){
  var out = [], hoje = todayISO();
  (metas || []).forEach(function(m){
    if (m.tipo !== 'reserva') return;
    var ult = ''; (m.movimentos || []).forEach(function(x){ if ((x.tipo === 'rendimento' || x.tipo === 'inicial') && String(x.dia || '') > ult) ult = String(x.dia); });
    var conf = String((config.extratos || {}).reservaConferidaEm || ''); if (conf > ult) ult = conf;   /* "Marcar a reserva como conferida" na conferência com o extrato */
    if (!ult) ult = String(m.criadoEm || '').slice(0, 10); if (!ult) return;
    var n = sdDias(ult, hoje); if (n < 40) return;
    out.push({ k: m.id, t: m.nome || 'Reserva de emergência', s: 'valor conferido pela última vez há ' + n + ' dias (' + fmtData(ult) + '): confira com o extrato do banco (Conferir com o extrato)', sig: m.id + '|' + ult, det: (function(){ var l = [{ t: 'Valor guardado no app hoje', s: sdMoeda(typeof metaValorAtual === 'function' ? metaValorAtual(m) : 0) }, { t: 'Última conferência', s: fmtData(ult) + ' (há ' + n + ' dias)' }]; (m.movimentos || []).slice().sort(function(a, b){ return String(b.dia).localeCompare(String(a.dia)); }).slice(0, 3).forEach(function(x){ l.push(sdMovDet(m, x)); }); return l; })(), go: function(){ sdFechar(); try{ sdIrFin('patrimonio'); if (typeof apAbrirReserva === 'function') apAbrirReserva(); else abrirMovMeta(m.id, 'atualizar'); }catch(e){} } });
  });
  return out;
}
/* ---- jurídico ---- */
var SD_SUFIXOS = { sa: 1, s: 1, a: 1, ltda: 1, me: 1, epp: 1, eireli: 1, cia: 1, companhia: 1, de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1 };
function sdCanon(nome){ return sdN(nome).split(' ').filter(function(t){ return t && !SD_SUFIXOS[t]; }).join(' '); }
function sdParecidos(a, b){
  var ca = sdCanon(a), cb = sdCanon(b); if (!ca || !cb) return false; if (ca === cb) return true;
  var A = ca.split(' '), B = cb.split(' '); if (A.length < 2 || B.length < 2) return false;
  var sh = 0; A.forEach(function(w){ if (B.indexOf(w) >= 0) sh++; });
  return sh / (A.length + B.length - sh) >= 0.8;
}
function sdJurClientes(){
  var out = [], l = (clientes || []).filter(function(c){ return !c.arquivado && c.nome; });
  for (var i = 0; i < l.length; i++) for (var j = i + 1; j < l.length; j++){
    if (!sdParecidos(l[i].nome, l[j].nome)) continue;
    var a = l[i], b = l[j]; if (String(a.nome).localeCompare(String(b.nome), 'pt-BR') > 0){ var tmp = a; a = b; b = tmp; }   /* ordem alfabética: o texto não muda de uma vez para outra */
    var nProc = (prDocs || []).filter(function(p){ return (p.clienteIds || []).indexOf(a.id) >= 0 || (p.clienteIds || []).indexOf(b.id) >= 0; }).length;
    out.push({ k: [a.id, b.id].sort().join('+'), t: a.nome + ' ≈ ' + b.nome, s: '2 cadastros' + (nProc ? ' · ' + sdPlural(nProc, 'processo', 'processos') : ''), sig: a.id + '|' + a.nome + '|' + b.id + '|' + b.nome, det: [sdClienteDet(a), sdClienteDet(b)], go: function(){ sdFechar(); try{ abrirClienteEdit({ id: a.id }); }catch(e){} } });
  }
  return out;
}
function sdJurSemCliente(){
  if (typeof prOk !== 'undefined' && !prOk) return [];
  var out = [];
  (prDocs || []).forEach(function(p){
    if (p.arquivado || (p.clienteIds && p.clienteIds.length)) return;
    out.push({ k: p.id, t: sdProcTxt(p.numero), s: (p.partes || 'sem partes') + ' · nenhum cliente vinculado', sig: p.id + '|' + (p.partes || ''), det: (function(){ var pu = []; try{ pu = prPubsDe(prNum(p.numero)); }catch(e){} var q = []; if (p.orgao) q.push(p.orgao); if (p.classe) q.push(p.classe); if (p.ajuizamento) q.push('ajuizado em ' + fmtData(p.ajuizamento)); if (p.valorCausa) q.push('valor da causa ' + sdMoeda(p.valorCausa)); var l = [{ t: p.partes || 'Sem partes', s: q.join(' · ') || 'sem dados do tribunal', go: function(){ sdFechar(); try{ prAbrir(p.numero); }catch(e){} } }]; if (pu.length) l.push({ t: sdPlural(pu.length, 'publicação', 'publicações') + ' deste processo', s: 'a última em ' + fmtData(pu[0].data) + (pu[0].tipo ? ' · ' + pu[0].tipo : '') + (pu[0].advs && pu[0].advs.length ? ' · advogados: ' + pu[0].advs.map(function(a){ return a.n; }).slice(0, 3).join(', ') : '') }); if (p.criadoEm) l.push({ t: 'Cadastrado', s: sdQ(p.criadoEm) + (p.origem ? ' · origem: ' + p.origem : '') }); return l; })(), go: function(){ sdFechar(); try{ prAbrir(p.numero); }catch(e){} } });
  });
  return out;
}
function sdJurSemAdv(){
  var j = typeof esS !== 'undefined' ? esS.sem : null; if (!j || !Array.isArray(j.itens)) return [];
  return j.itens.map(function(x){ return { k: x.colecao + ':' + x.id, t: (x.titulo || x.numero || x.rotulo), s: x.rotulo + ' sem advogado definido' + (x.sugestao && x.sugestao.length ? ' · sugestão: ' + x.sugestao.map(function(s){ return s.nome; }).join(', ') : ''), sig: x.colecao + ':' + x.id + '|' + (x.sugestao || []).length, det: [{ t: x.rotulo + ' · ' + (x.titulo || x.numero || ''), s: (x.numero ? 'processo ' + sdProcTxt(x.numero) + ' · ' : '') + (x.sugestao && x.sugestao.length ? 'advogados que apareceram nas publicações: ' + x.sugestao.map(function(s2){ return s2.nome; }).join(', ') : 'nenhuma publicação indica o advogado') }], go: function(){ sdFechar(); try{ esAbrirRev(); }catch(e){} } }; });
}
function sdJurPubs(){
  if (typeof pbS === 'undefined' || !pbS.carregado || typeof pbGrupos !== 'function') return [];
  var corte = (function(){ var d = new Date(Date.parse(todayISO() + 'T12:00:00Z') - 30 * 864e5); return d.toISOString().slice(0, 10); })(), out = [];
  pbGrupos(pbVisiveis()).forEach(function(p){
    if (!p.data || p.data >= corte || pbLidaG(p) || pbSemPrazoG(p) || pbPrazoGrupo(p)) return;
    out.push({ k: String(p.id), t: sdProcTxt(p.processo) || 'Publicação sem processo', s: 'publicada em ' + fmtData(p.data) + ' · há ' + sdDias(p.data, todayISO()) + ' dias · sem leitura e sem prazo', sig: String(p.id), det: (function(){ var q = []; if (p.tribunal) q.push(p.tribunal); if (p.orgao) q.push(p.orgao); if (p.classe) q.push(p.classe); var l = [{ t: (p.tipo || 'Publicação') + ' · ' + fmtData(p.data), s: q.join(' · '), go: function(){ sdFechar(); try{ setActiveTab('publicacoes'); setTimeout(function(){ pbAbrirDetalhe(p.id); }, 80); }catch(e){} } }]; if (p.trecho) l.push({ t: 'Trecho', s: sdIni(p.trecho, 220) }); if (p.dest && p.dest.length) l.push({ t: 'Destinatários', s: p.dest.map(function(d){ return d.n; }).slice(0, 3).join(' · ') }); return l; })(), go: function(){ sdIrAba('publicacoes'); } });
  });
  return out;
}
function sdJurAtend(){
  if (typeof atL === 'undefined' || !atL.itens || typeof atPode !== 'function' || !atPode()) return [];
  var out = [], vistos = {};
  atSemCliente().concat(atAPassar()).forEach(function(a){
    if (vistos[a.id]) return; vistos[a.id] = 1;
    var sem = !a.clienteId, pend = a.nComAudio > 0 && a.nTranscritos < a.nComAudio;
    out.push({ k: a.id, t: a.titulo, s: fmtData(a.data) + ' · ' + (sem ? 'sem cliente' : '') + (sem && pend ? ' e ' : '') + (pend ? 'transcrição pendente' : ''), sig: a.id + '|' + (a.clienteId || '') + '|' + a.nTranscritos, det: [{ t: a.titulo, s: [fmtData(a.data), atDurTxt(a.dur), sem ? 'sem cliente' : 'cliente: ' + ((clienteById(a.clienteId) || {}).nome || ''), 'transcrição ' + a.nTranscritos + ' de ' + a.nComAudio, a.criadoEm ? 'gravado em ' + sdQ(a.criadoEm) : ''].filter(Boolean).join(' · '), go: function(){ sdFechar(); try{ atS.aba = sem ? 'dados' : 'texto'; atAbrir(a.id); }catch(e){} } }], go: function(){ sdFechar(); try{ atS.aba = sem ? 'dados' : 'texto'; atAbrir(a.id); }catch(e){} } });
  });
  return out;
}
function sdJurSemProc(){
  if (typeof prOk !== 'undefined' && !prOk) return [];
  var tem = {}; (prDocs || []).forEach(function(p){ var n = prNum(p.numero); if (n) tem[n] = 1; });
  var out = [];
  [['casos', casos, 'Inicial', function(id){ abrirEdicao(id); }], ['acordos', acordos, 'Acordo', function(id){ abrirEdicaoAcordo(id); }], ['alvaras', alvaras, 'Alvará', function(id){ abrirEdicaoAlvara(id); }]].forEach(function(g){
    (g[1] || []).forEach(function(c){
      if (c.arquivado) return; var n = prNum(c.numeroProcesso || c.numero); if (!n || tem[n]) return;
      out.push({ k: g[0] + ':' + c.id, t: (c.cliente || 'Sem cliente') + ' · ' + g[2], s: 'processo ' + sdProcTxt(c.numeroProcesso || c.numero) + ' não está cadastrado em Processos', sig: g[0] + ':' + c.id + '|' + n, det: (function(){ var q = [g[2]]; if (c.nomeAcao) q.push(c.nomeAcao); q.push('processo ' + sdProcTxt(c.numeroProcesso || c.numero)); if (c.valorHonorarios) q.push('honorários ' + sdMoeda(c.valorHonorarios)); if (c.criadoEm) q.push('cadastrado em ' + sdQ(c.criadoEm)); return [{ t: c.cliente || c.partes || 'Sem cliente', s: q.join(' · '), go: function(){ sdFechar(); try{ g[3](c.id); }catch(e){} } }, { t: 'Como resolver', s: 'cadastre o processo em Processos (o app pode buscar os dados no Diário Oficial) ou corrija o número aqui' }]; })(), go: function(){ sdFechar(); try{ g[3](c.id); }catch(e){} } });
    });
  });
  return out;
}
function sdJurPartes(){
  var por = {};
  [[casos, 'Inicial'], [acordos, 'Acordo'], [alvaras, 'Alvará']].forEach(function(g){
    (g[0] || []).forEach(function(c){ if (c.arquivado) return; var n = prNum(c.numeroProcesso || c.numero); if (!n || !c.cliente) return; (por[n] = por[n] || []).push({ nome: c.cliente, tipo: g[1], acao: c.nomeAcao || c.partes || '', criadoEm: c.criadoEm, abrir: function(){ sdFechar(); try{ if (g[1] === 'Inicial') abrirEdicao(c.id); else if (g[1] === 'Acordo') abrirEdicaoAcordo(c.id); else abrirEdicaoAlvara(c.id); }catch(e){} } }); });
  });
  var out = [];
  Object.keys(por).forEach(function(n){
    var l = por[n], dif = false; for (var i = 0; i < l.length && !dif; i++) for (var j = i + 1; j < l.length; j++) if (!sdParecidos(l[i].nome, l[j].nome)){ dif = true; break; }
    if (!dif) return; var nomes = []; l.forEach(function(x){ if (nomes.indexOf(x.nome) < 0) nomes.push(x.nome); });
    out.push({ k: n, t: sdProcTxt(n), s: 'cadastros com clientes diferentes: ' + nomes.join(' · '), sig: n + '|' + nomes.sort().join('|'), det: l.map(function(x){ return { t: x.tipo + ' · ' + x.nome, s: [x.acao, x.criadoEm ? 'cadastrado em ' + sdQ(x.criadoEm) : ''].filter(Boolean).join(' · '), go: x.abrir }; }), go: function(){ sdFechar(); try{ prAbrir(n); }catch(e){} } });
  });
  return out;
}
/* ---- equipe ---- */
function sdEqContas(){
  if (typeof dgS === 'undefined' || !dgS.ok || typeof dgFixasAtencao !== 'function') return [];
  var hoje = todayISO(), out = [];
  dgFixasAtencao().forEach(function(it){
    if (it.data >= hoje) return;
    out.push({ k: it.id + '|' + it.c, t: it.titulo || 'Conta', s: 'venceu em ' + fmtData(it.data) + ' · há ' + sdDias(it.data, hoje) + ' dias' + (it.valor ? ' · ' + sdMoeda(it.valor) : ''), sig: it.id + '|' + it.c, det: (function(){ var f = null; try{ f = dgFixas().filter(function(z){ return z.id === it.id; })[0]; }catch(e){} var q = ['venceu em ' + fmtData(it.data), 'há ' + sdDias(it.data, hoje) + ' dias']; if (it.valor) q.push(sdMoeda(it.valor)); if (f && f.repete) q.push('repete ' + f.repete); var l = [{ t: it.titulo || 'Conta', s: q.join(' · '), go: function(){ sdIrAba('delegadas'); try{ dgS.aba = 'fixas'; dgRender(); }catch(e){} } }]; if (f && f.pagas && f.pagas.length){ var u = f.pagas[f.pagas.length - 1]; l.push({ t: 'Última vez paga', s: (u && u.data ? fmtData(String(u.data).slice(0, 10)) : '') + (u && u.valor ? ' · ' + sdMoeda(u.valor) : '') }); } l.push({ t: 'Como resolver', s: 'em Delegadas › Fixas, registre o pagamento (data e valor) ou pause a conta' }); return l; })(), go: function(){ sdIrAba('delegadas'); try{ dgS.aba = 'fixas'; dgRender(); }catch(e){} } });
  });
  return out;
}
function sdEqTarefas(){
  if (typeof dgS === 'undefined' || !dgS.ok) return [];
  var out = [];
  dgTarefas().forEach(function(d){
    if (dgFeita(d) || (typeof dgEhFixaT === 'function' && dgEhFixaT(d))) return;
    var sem = []; if (!d.resp) sem.push('sem responsável'); if (!d.fatal && !d.trabalhar) sem.push('sem data');
    if (!sem.length) return;
    out.push({ k: d.id, t: d.titulo || 'Tarefa', s: sem.join(' e '), sig: d.id + '|' + (d.resp || '') + '|' + (d.fatal || '') + '|' + (d.trabalhar || ''), det: (function(){ var q = []; q.push(d.resp ? 'responsável: ' + d.resp : 'sem responsável'); if (d.fatal) q.push('prazo fatal ' + fmtData(d.fatal)); if (d.trabalhar) q.push('trabalhar em ' + fmtData(d.trabalhar)); if (!d.fatal && !d.trabalhar) q.push('sem data'); if (d.prioridade) q.push('prioridade ' + d.prioridade); if (d.processo) q.push('processo ' + sdProcTxt(d.processo)); if (d.cliente) q.push('cliente ' + d.cliente); if (d.criadoEm) q.push('criada em ' + sdQ(d.criadoEm)); if (d.delegadoPor) q.push('delegada por ' + d.delegadoPor); var l = [{ t: d.titulo || 'Tarefa', s: q.join(' · '), go: function(){ sdFechar(); try{ dgAbrirFicha(d.id); }catch(e){} } }]; if (d.obs) l.push({ t: 'Observação', s: sdIni(d.obs, 200) }); return l; })(), go: function(){ sdFechar(); try{ dgAbrirFicha(d.id); }catch(e){} } });
  });
  return out;
}
/* ---- sistema ---- */
function sdSisBackup(){
  if (sdS.backup === undefined || sdS.backup === null) return [];
  var l = sdS.backup, hoje = todayISO(), ult = l.length ? String(l[0].dia || '') : '';
  if (!ult) return [{ k: 'nenhum', t: 'Nenhum backup automático encontrado', s: 'o servidor guarda uma cópia toda segunda-feira', sig: 'nenhum', det: [{ t: 'O que fazer', s: 'faça um backup agora em Configurações › Backup e restauração; o servidor faz um por semana (segundas)' }], go: function(){ sdFechar(); var b = qs('backupBtn'); if (b) b.click(); } }];
  var n = sdDias(ult, hoje); if (n <= 8) return [];
  return [{ k: ult, t: 'Último backup automático: ' + fmtData(ult), s: 'faz ' + n + ' dias (o servidor faz um por semana)', sig: ult, det: l.slice(0, 5).map(function(b){ return { t: 'Backup de ' + fmtData(String(b.dia || '')), s: (b.docs != null ? sdPlural(b.docs, 'registro', 'registros') : '') + (b.partes ? ' · ' + sdPlural(b.partes, 'parte', 'partes') : '') }; }).concat([{ t: 'Como resolver', s: 'faça um backup agora em Configurações › Backup e restauração' }]), go: function(){ sdFechar(); var b = qs('backupBtn'); if (b) b.click(); } }];
}

var SD_CHECKS = [
  { id: 'fin-dup', aba: 'fin', gr: 'a', t: 'Lançamentos duplicados', sub: 'despesas, receitas e reserva iguais', run: sdFinDup },
  { id: 'fin-transf', aba: 'fin', gr: 'a', t: 'Transferência sem o outro lado', sub: 'PJ ↔ PF com só uma das pontas', run: sdFinTransf },
  { id: 'fin-outros', aba: 'fin', gr: 'c', t: 'Despesas em “Outros” com categoria sugerida', sub: 'reclassificar em lote', run: sdFinOutros },
  { id: 'fin-fatura', aba: 'fin', gr: 'c', t: 'Fatura: total diferente das compras', sub: 'cartões já confirmados', run: sdFinFatura },
  { id: 'fin-reserva', aba: 'fin', gr: 'c', t: 'Reserva sem conferência há 40+ dias', sub: 'conferir com o extrato do banco', run: sdFinReserva },
  { id: 'jur-clientes', aba: 'jur', gr: 'a', t: 'Clientes com nome quase igual', sub: 'possível cadastro repetido', run: sdJurClientes },
  { id: 'jur-semcliente', aba: 'jur', gr: 'c', t: 'Processos sem cliente vinculado', sub: 'cadastro de Processos', run: sdJurSemCliente },
  { id: 'jur-semadv', aba: 'jur', gr: 'c', t: 'Registros sem advogado definido', sub: 'Iniciais, acordos, alvarás e processos', papeis: ['proprietario'], run: sdJurSemAdv },
  { id: 'jur-pubs', aba: 'jur', gr: 'c', t: 'Publicações pendentes há mais de 30 dias', sub: 'sem leitura e sem prazo cadastrado', papeis: ['proprietario', 'advogado'], run: sdJurPubs },
  { id: 'jur-atend', aba: 'jur', gr: 'c', t: 'Atendimentos sem cliente ou sem transcrição', sub: 'gravações que ficaram soltas', papeis: ['proprietario', 'advogado'], run: sdJurAtend },
  { id: 'jur-semproc', aba: 'jur', gr: 'c', t: 'Iniciais, acordos e alvarás sem processo', sub: 'o número não está em Processos', run: sdJurSemProc },
  { id: 'jur-partes', aba: 'jur', gr: 'c', t: 'Mesmo processo, clientes diferentes', sub: 'registros do mesmo número com partes que não batem', run: sdJurPartes },
  { id: 'eq-contas', aba: 'eq', gr: 'a', t: 'Contas fixas do escritório atrasadas', sub: 'Delegadas › Fixas', run: sdEqContas },
  { id: 'eq-tarefas', aba: 'eq', gr: 'c', t: 'Tarefas sem responsável ou sem data', sub: 'Delegadas', run: sdEqTarefas },
  { id: 'sis-backup', aba: 'sis', gr: 'c', t: 'Backup com mais de 8 dias', sub: 'cópia automática do servidor', papeis: ['proprietario'], run: sdSisBackup }
];
function sdChecksDoPapel(){
  var abas = sdAbasPermitidas(), p = sdPapel();
  return SD_CHECKS.filter(function(c){ return abas.indexOf(c.aba) >= 0 && (!c.papeis || c.papeis.indexOf(p) >= 0); });
}

/* ---------- verificar ---------- */
function sdCarregarExtras(){
  var l = [];
  if (sdPapel() === 'proprietario'){
    l.push(fetch('/api/backups', { credentials: 'same-origin', cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ sdS.backup = j && Array.isArray(j.itens) ? j.itens : null; }).catch(function(){ sdS.backup = null; }));
    if (typeof esJson === 'function') l.push(esJson('/api/sem-advogado').then(function(j){ esS.sem = j; }).catch(function(){}));
  }
  if (typeof dgS !== 'undefined' && !dgS.ok && !dgS.carregando && typeof dgCarregar === 'function' && sdChecksDoPapel().some(function(c){ return c.aba === 'eq'; })) l.push(dgCarregar(true).catch(function(){}));
  if (typeof atL !== 'undefined' && !atL.itens && typeof atPode === 'function' && atPode() && typeof atCarregarLista === 'function') l.push(atCarregarLista(true).catch(function(){}));
  if (typeof pbS !== 'undefined' && !pbS.carregado && !pbS.carregando && typeof pbCarregar === 'function' && sdChecksDoPapel().some(function(c){ return c.id === 'jur-pubs'; })) l.push(pbCarregar(true).catch(function(){}));
  return Promise.all(l);
}
function sdCalcular(){
  var res = {};
  sdChecksDoPapel().forEach(function(c){ var it = []; try{ it = c.run() || []; }catch(e){ console.error('saúde dos dados: ' + c.id, e); } res[c.id] = it; });
  sdS.res = res; sdS.quando = Date.now();
  sdAtualizarTela();
}
function sdVerificar(comRede){
  var e = window.__horusEu; if (!e || !e.pronto) return Promise.resolve();
  if (sdS.rodando) return Promise.resolve();
  sdS.rodando = true; sdCalcular();
  if (!comRede){ sdS.rodando = false; return Promise.resolve(); }
  return Promise.all([sdCarregarExtras(), sdDispEnviar()]).then(function(){ sdCalcular(); }).catch(function(){}).then(function(){ sdS.rodando = false; sdAtualizarTela(); });
}
/* itens que valem (os dispensados com a mesma assinatura ficam de fora) */
function sdVisiveis(c){
  var disp = sdDispLer(), todos = (sdS.res && sdS.res[c.id]) || [], vis = [], ocultos = [];
  todos.forEach(function(it){ if (disp[c.id + '|' + it.k] === it.sig) ocultos.push(it); else vis.push(it); });
  return { vis: vis, ocultos: ocultos };
}
function sdContagens(){
  var porAba = {}, atencao = 0, total = 0, ocultos = 0;
  sdChecksDoPapel().forEach(function(c){ var v = sdVisiveis(c); porAba[c.aba] = (porAba[c.aba] || 0) + v.vis.length; total += v.vis.length; ocultos += v.ocultos.length; if (c.gr === 'a') atencao += v.vis.length; });
  return { porAba: porAba, atencao: atencao, total: total, ocultos: ocultos };
}

/* ---------- bolinha (número de itens em "Atenção") ---------- */
function sdBolinhaDrawer(){
  var it = document.querySelector('#drawer [data-tab="configuracoes"]'); if (!it) return null;
  var s = qs('menuNSaude'); if (!s){ s = document.createElement('span'); s.className = 'dr-n red'; s.id = 'menuNSaude'; it.appendChild(s); }
  return s;
}
function sdAtualizarTela(){
  if (!sdS.res) return;
  var c = sdContagens(), b = sdBolinhaDrawer(); if (b) b.textContent = c.atencao > 0 ? String(c.atencao) : '';
  var ln = document.querySelector('#cfWrap [data-cf="saude"] .cf-seta'); if (ln){ var n = ln.parentNode.querySelector('.sd-bol'); if (c.atencao > 0){ if (!n){ n = document.createElement('span'); n.className = 'sd-bol'; ln.parentNode.insertBefore(n, ln); } n.textContent = String(c.atencao); } else if (n) n.remove(); }
  var ov = qs('overlaySd'); if (ov && ov.classList.contains('show')) sdDesenhar();
}

/* ---------- tela ---------- */
function sdQuando(){
  if (!sdS.quando) return 'ainda não verificado';
  var d = new Date(sdS.quando), hh = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), hoje = new Date();
  return (d.toDateString() === hoje.toDateString() ? 'hoje' : fmtData(d.toISOString().slice(0, 10))) + ' às ' + hh;
}
function sdDetHtml(c, it){
  if (!it.det || !it.det.length) return '';
  return '<div class="sd-dets">' + it.det.map(function(d, i){
    return '<div class="sd-d"><div class="sd-dt"><b>' + escapeHtml(d.t) + '</b>' + (d.s ? '<small>' + escapeHtml(d.s) + '</small>' : '') + '</div>' +
      (d.go ? '<button type="button" class="btn btn-ghost sd-dab" data-sd="irdet" data-id="' + c.id + '" data-k="' + escapeHtml(it.k) + '" data-i="' + i + '">Abrir</button>' : '') + '</div>';
  }).join('') + '</div>';
}
function sdItemHtml(c, it, dispensado){
  return '<div class="sd-it"><div class="sd-itt"><b>' + escapeHtml(it.t) + '</b><small>' + escapeHtml(it.s) + '</small></div><div class="sd-acts">' +
    (dispensado ? '<button type="button" class="btn btn-ghost" data-sd="rest" data-id="' + c.id + '" data-k="' + escapeHtml(it.k) + '">Restaurar</button>' :
      '<button type="button" class="btn btn-ghost" data-sd="ir" data-id="' + c.id + '" data-k="' + escapeHtml(it.k) + '">Abrir</button><button type="button" class="btn btn-ghost" data-sd="disp" data-id="' + c.id + '" data-k="' + escapeHtml(it.k) + '">Dispensar</button>') + '</div>' + sdDetHtml(c, it) + '</div>';
}
function sdDesenhar(){
  var box = qs('overlaySdC'); if (!box) return;
  var abas = sdAbasPermitidas(), ct = sdContagens();
  if (abas.indexOf(sdS.aba) < 0) sdS.aba = abas[0] || '';
  var h = '<div class="sd-top"><span class="saldo-data">Verificado ' + escapeHtml(sdQuando()) + '</span><button type="button" class="btn btn-primary" data-sd="rodar"' + (sdS.rodando ? ' disabled' : '') + '>' + ico('refresh-cw', 16) + ' ' + (sdS.rodando ? 'Verificando…' : 'Verificar agora') + '</button></div>';
  if (abas.length > 1) h += '<div class="sd-tabs">' + SD_ABAS.filter(function(a){ return abas.indexOf(a[0]) >= 0; }).map(function(a){ var n = ct.porAba[a[0]] || 0; return '<button type="button" class="dg-aba sd-tab' + (sdS.aba === a[0] ? ' on' : '') + '" data-sd="aba" data-v="' + a[0] + '">' + a[1] + (n ? ' <b class="sd-n' + (sdS.aba === a[0] ? ' on' : '') + '">' + n + '</b>' : '') + '</button>'; }).join('') + '</div>';
  var checks = sdChecksDoPapel().filter(function(c){ return c.aba === sdS.aba; }), comItens = [], ok = [], ocultosAba = [];
  checks.forEach(function(c){ var v = sdVisiveis(c); if (v.vis.length) comItens.push({ c: c, v: v }); else ok.push(c); v.ocultos.forEach(function(it){ ocultosAba.push({ c: c, it: it }); }); });
  comItens.sort(function(a, b){ return (a.c.gr === b.c.gr ? 0 : (a.c.gr === 'a' ? -1 : 1)); });
  if (!sdS.res) h += '<div class="financeiro-vazio">Verificando…</div>';
  else if (!comItens.length) h += '<div class="sd-vazio">' + ico('check-circle', 20) + '<span>Nada a olhar nesta área. Tudo certo.</span></div>';
  comItens.forEach(function(x){
    var c = x.c, aberto = sdS.aberto[c.id] !== false && (sdS.aberto[c.id] || c.gr === 'a'), lim = sdS.todos[c.id] ? 999 : 6;
    h += '<div class="sd-ck ' + (c.gr === 'a' ? 'a' : 'c') + '"><button type="button" class="sd-ckh" data-sd="ck" data-id="' + c.id + '" aria-expanded="' + (aberto ? 'true' : 'false') + '"><span class="sd-ckt">' + escapeHtml(c.t) + '<small>' + escapeHtml(c.sub) + '</small></span><span class="sd-n ' + (c.gr === 'a' ? 'r' : 'am') + '">' + x.v.vis.length + '</span><span class="sd-seta">' + (aberto ? '⌄' : '›') + '</span></button>';
    if (aberto){
      h += '<div class="sd-its">' + x.v.vis.slice(0, lim).map(function(it){ return sdItemHtml(c, it, false); }).join('') + (x.v.vis.length > lim ? '<button type="button" class="btn btn-ghost sd-mais" data-sd="todos" data-id="' + c.id + '">Ver todos (' + x.v.vis.length + ')</button>' : '') + '</div>';
    }
    h += '</div>';
  });
  if (ok.length) h += '<div class="sd-ok"><div class="sd-ok-t">' + ico('check-circle', 16) + ' Tudo certo nesta área · ' + sdPlural(ok.length, 'checagem', 'checagens') + '</div><div class="sd-ok-l">' + ok.map(function(c){ return '<span>' + escapeHtml(c.t) + '</span>'; }).join('') + '</div></div>';
  if (ocultosAba.length){
    h += '<button type="button" class="btn btn-ghost sd-disp-b" data-sd="mostrarDisp">' + (sdS.mostrarDisp ? 'Esconder' : 'Mostrar') + ' ' + sdPlural(ocultosAba.length, 'item dispensado', 'itens dispensados') + '</button>';
    if (sdS.mostrarDisp) h += '<div class="sd-its sd-disp">' + ocultosAba.map(function(x){ return sdItemHtml(x.c, x.it, true); }).join('') + '<div class="saldo-data">Um item dispensado volta sozinho se o dado dele mudar.</div></div>';
  }
  box.innerHTML = h;
}
function sdAcharItem(id, k){ var r = sdS.res && sdS.res[id]; if (!r) return null; for (var i = 0; i < r.length; i++) if (r[i].k === k) return r[i]; return null; }
function sdClique(a, b){
  var id = b.getAttribute('data-id'), k = b.getAttribute('data-k');
  if (a === 'aba'){ sdS.aba = b.getAttribute('data-v'); sdDesenhar(); }
  else if (a === 'rodar') sdVerificar(true);
  else if (a === 'ck'){ var c0 = SD_CHECKS.filter(function(x){ return x.id === id; })[0], atual = sdS.aberto[id] !== undefined ? sdS.aberto[id] : (c0 && c0.gr === 'a'); sdS.aberto[id] = !atual; sdDesenhar(); }
  else if (a === 'todos'){ sdS.todos[id] = true; sdDesenhar(); }
  else if (a === 'mostrarDisp'){ sdS.mostrarDisp = !sdS.mostrarDisp; sdDesenhar(); }
  else if (a === 'ir'){ var it = sdAcharItem(id, k); if (it && it.go) it.go(); }
  else if (a === 'irdet'){ var itd = sdAcharItem(id, k), dd = itd && itd.det && itd.det[Number(b.getAttribute('data-i'))]; if (dd && dd.go) dd.go(); }
  else if (a === 'disp'){
    var it2 = sdAcharItem(id, k); if (!it2) return; var chave = id + '|' + k, antes = sdDispLer()[chave]; sdDispSet(chave, it2.sig); sdAtualizarTela();
    toast('Item dispensado. Ele volta se o dado mudar.', 'Desfazer', function(){ if (antes === undefined) sdDispDel(chave); else sdDispSet(chave, antes); sdAtualizarTela(); });
  }
  else if (a === 'rest'){ sdDispDel(id + '|' + k); sdAtualizarTela(); }
}
function sdAbrir(){
  var ov = sgMontar('overlaySd', 'Saúde dos dados');
  if (!ov.getAttribute('data-sd')){
    ov.setAttribute('data-sd', '1');
    ov.addEventListener('click', function(e){ var b = e.target.closest ? e.target.closest('[data-sd]') : null; if (b && !b.disabled) sdClique(b.getAttribute('data-sd'), b); });
  }
  sdS.mostrarDisp = false; sdS.todos = {};
  var abas = sdAbasPermitidas(); if (abas.indexOf(sdS.aba) < 0) sdS.aba = abas[0] || '';
  sdCalcular();
  var ct = sdContagens(); if (abas.length > 1 && !(ct.porAba[sdS.aba])){ var primeira = abas.filter(function(a){ return ct.porAba[a]; })[0]; if (primeira) sdS.aba = primeira; }
  sdDesenhar(); ov.classList.add('show');
  sdVerificar(true);
}
function sdCss(){
  if (document.getElementById('sdCss')) return;
  var st = document.createElement('style'); st.id = 'sdCss';
  st.textContent = '.sd-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px}.sd-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.sd-tab .sd-n{margin-left:4px}' +
    '.sd-n{display:inline-grid;place-items:center;min-width:22px;height:20px;padding:0 6px;border-radius:7px;font-size:12px;font-weight:800;line-height:1;background:var(--surface-2);color:var(--ink)}.sd-n.on{background:rgba(255,255,255,.25);color:inherit}.sd-n.r{background:#D93B3B;color:#fff}.sd-n.am{background:#F2B01E;color:#3b2a00}' +
    '.sd-ck{background:var(--surface);border:1px solid var(--border);border-left:4px solid #F2B01E;border-radius:14px;margin:0 0 8px;overflow:hidden}.sd-ck.a{border-left-color:#D93B3B}' +
    '.sd-ckh{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;border:0;background:transparent;font:inherit;text-align:left;padding:8px 12px;cursor:pointer;color:var(--ink)}.sd-ckt{flex:1;min-width:0;font-weight:700}.sd-ckt small{display:block;font-weight:400;color:var(--ink-soft);font-size:var(--t1)}.sd-seta{color:var(--ink-soft);flex:none}' +
    '.sd-its{padding:0 12px 8px}.sd-it{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid var(--border);padding:8px 0}.sd-itt{flex:1 1 180px;min-width:0}.sd-itt b{display:block;overflow-wrap:anywhere}.sd-itt small{display:block;color:var(--ink-soft);font-size:var(--t1);overflow-wrap:anywhere}.sd-acts{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}' +
    '.sd-dets{flex:1 1 100%;display:flex;flex-direction:column;gap:6px;margin-top:6px}.sd-d{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;background:var(--surface-2);border-radius:10px;padding:7px 10px}.sd-dt{flex:1 1 200px;min-width:0}.sd-dt b{display:block;font-size:var(--t2);overflow-wrap:anywhere}.sd-dt small{display:block;color:var(--ink-soft);font-size:var(--t1);overflow-wrap:anywhere;line-height:1.4}.sd-dab{margin-left:auto}' +
    '.sd-mais,.sd-disp-b{margin:8px 0 0}.sd-ok{background:var(--surface);border:1px solid var(--border);border-left:4px solid #17895A;border-radius:14px;padding:10px 12px;margin:10px 0}.sd-ok-t{font-weight:700;color:#17895A;display:flex;align-items:center;gap:6px}.sd-ok-l{display:flex;flex-direction:column;gap:2px;margin-top:6px;color:var(--ink-soft);font-size:var(--t2)}' +
    '.sd-vazio{display:flex;align-items:center;gap:8px;background:var(--surface);border-radius:14px;padding:16px;color:#17895A;font-weight:700}.sd-bol{display:inline-grid;place-items:center;min-width:22px;height:20px;padding:0 6px;border-radius:7px;font-size:12px;font-weight:800;background:#D93B3B;color:#fff;margin-right:6px}.sd-disp{margin-top:6px}';
  document.head.appendChild(st);
}
(function(){
  sdCss(); sdBolinhaDrawer();
  var cf0 = (typeof cfRender === 'function') ? cfRender : null;
  if (cf0) cfRender = function(){ var r = cf0.apply(this, arguments); try{ sdAtualizarTela(); }catch(e){} return r; };
  setTimeout(function(){ sdVerificar(true); }, 9000);
  setInterval(function(){ if (!document.hidden) sdVerificar(true); }, 180000);
  window.addEventListener('horus-escopo', function(){ if (sdS.res) sdCalcular(); });
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { sdS: sdS, sdVerificar: sdVerificar, sdCalcular: sdCalcular, sdContagens: sdContagens, sdChecksDoPapel: sdChecksDoPapel, sdAbrir: sdAbrir, sdDispEnviar: sdDispEnviar });
})();
