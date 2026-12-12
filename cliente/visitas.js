/* ============================================================
   VISITAS AO ESCRITÓRIO (prefixo vs): sub-abas "Visitas" e "Relatório" dentro da aba Atendimentos (não existe aba nova).
   Servidor: coleções `visitas` e `relatoriosVisitas` (src/politica.js: só a secretária grava; proprietário e advogados leem) e limpeza diária em src/visitas.js.
   - Visitas: quem foi ao escritório, o que queria, quem procurou, telefone para retorno, hora de chegada e de saída, "precisa de retorno".
   - Relatório: o do dia é obrigatório no fim do expediente (a secretária "envia"; se não enviar, a Central de atenção avisa depois das 17:30);
     o semanal/mensal é opcional, para quando algum advogado pedir (folha para imprimir ou salvar em PDF).
   - "Enviar" = abre o Compartilhar do aparelho (WhatsApp etc.) com o resumo; sem Compartilhar, copia o texto. O app não manda e-mail.
   - Dados pessoais de quem passou pelo escritório ficam só 6 meses; depois o servidor apaga sozinho (não vai para a lixeira).
   ============================================================ */
var VS_MOTIVOS = ['Andamento do processo', 'Entregar documentos', 'Pagamento', 'Quer abrir uma causa', 'Reunião marcada', 'Outro assunto'];
var VS_TIPOS = [['cliente', 'Cliente'], ['novo', 'Novo contato'], ['outro', 'Outros']];
var VS_HORA_LIMITE = '17:30';   /* depois desta hora, o relatório do dia que não foi enviado aparece na Central de atenção */
var vsForcaUtil = false;   /* só os testes ligam: trata todo dia como dia útil */
var vsS = { lista: null, rels: null, em: 0, carregando: null, erro: false, sub: '', filtro: 'hoje', busca: '', form: null, confExcl: false };

function vsPapel(){ try{ return ppPapel(); }catch(e){ return ''; } }
function vsEscreve(){ return vsPapel() === 'secretaria'; }
function vsVe(){ var p = vsPapel(); return p === 'secretaria' || p === 'proprietario' || p === 'advogado'; }
function vsAbas(){ var a = []; if (atPode()) a.push(['reunioes', 'Reuniões']); a.push(['visitas', 'Visitas'], ['relatorio', 'Relatório']); return a; }
function vsSubAtual(){ var a = vsAbas(); if (!a.some(function(x){ return x[0] === vsS.sub; })) vsS.sub = a[0][0]; return vsS.sub; }
function vsBarraHtml(){ return mdBarraHtml(vsAbas(), vsSubAtual(), function(id){ return 'data-vs="sub" data-v="' + id + '"'; }); }
function vsAgora(){ var d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function vsNaoUtil(d){ return vsForcaUtil ? false : pbNaoUtil(d); }
function vsHoraOk(t){ return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || '')); }
function vsDiaCurto(iso){ return fmtData(iso).slice(0, 5); }
function vsNovoId(){ return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function vsTipoRot(t){ var r = VS_TIPOS.filter(function(x){ return x[0] === t; })[0]; return r ? r[1] : 'Visitante'; }
function vsDigitos(t){ return String(t || '').replace(/\D/g, ''); }
function vsPend(v){ return !!v.retorno && !v.retornoFeito; }
function vsOrdenar(l){ return l.slice().sort(function(a, b){ return String(b.data).localeCompare(String(a.data)) || String(b.entrada || '').localeCompare(String(a.entrada || '')); }); }
function vsNomeEu(){ try{ return String((window.__horusEu && window.__horusEu.nome) || '').trim(); }catch(e){ return ''; } }

/* ---------- carregar ---------- */
function vsCarregar(forcar){
  if (!vsVe() || !window.__SERVIDOR) return Promise.resolve();
  if (!forcar && vsS.lista && Date.now() - vsS.em < 60000) return Promise.resolve();
  if (vsS.carregando) return vsS.carregando;
  vsS.carregando = Promise.all([pbApi('/api/db/visitas'), pbApi('/api/db/relatoriosVisitas')]).then(function(r){
    vsS.lista = (r[0].docs || []).map(function(d){ return Object.assign({}, d.data, { id: d.id }); });
    vsS.rels = {}; (r[1].docs || []).forEach(function(d){ vsS.rels[d.id] = d.data || {}; }); vsS.erro = false;
  }).catch(function(){ vsS.erro = true; if (!vsS.lista){ vsS.lista = []; vsS.rels = {}; } }).then(function(){
    vsS.carregando = null; vsS.em = Date.now(); vsAposCarga();
  });
  return vsS.carregando;
}
function vsAposCarga(){
  try{ if (activeTab === 'atendimentos' && vsSubAtual() !== 'reunioes') vsTabRender(); }catch(e){}
  try{ renderPainelAtencao(); }catch(e){}
}
function vsGravar(id, doc){
  return pbApi('/api/db/visitas/' + encodeURIComponent(id), 'PUT', doc).then(function(){
    var novo = Object.assign({}, doc, { id: id }), i = -1;
    (vsS.lista || []).forEach(function(v, k){ if (v.id === id) i = k; });
    if (i >= 0) vsS.lista[i] = novo; else vsS.lista.push(novo);
    vsAposCarga(); return novo;
  });
}
function vsBase(v){ var b = Object.assign({}, v); delete b.id; return b; }

/* ---------- Central de atenção ---------- */
function vsRelDia(dia){ var r = vsS.rels && vsS.rels['dia-' + dia]; return r && r.enviadoEm ? r : null; }
function vsAtencao(){
  var p = vsPapel(); if ((p !== 'secretaria' && p !== 'proprietario') || !vsS.lista) return [];
  var hoje = todayISO(), out = [], primeiro = '';
  vsS.lista.forEach(function(v){ if (v.data && (!primeiro || v.data < primeiro)) primeiro = v.data; });
  for (var i = 0; i < 4; i++){
    var dia = somarDias(hoje, -i); if (vsNaoUtil(dia)) continue;
    if (i === 0){ if (vsAgora() < VS_HORA_LIMITE) continue; }
    else if (!vsS.lista.some(function(v){ return v.data === dia; })) continue;   /* dia passado sem nenhuma visita: nada a relatar */
    if (!vsRelDia(dia)) out.push({ tipo: 'dia', dia: dia });
  }
  if (p === 'secretaria'){
    var n = vsS.lista.filter(function(v){ return vsPend(v) && (v.retornoAte || '') <= hoje; }).length;
    if (n) out.push({ tipo: 'ret', n: n, dia: hoje });
  }
  return out;
}
function vsCentralChip(x){
  var hoje = todayISO(), dono = vsPapel() === 'proprietario', tit, sub;
  if (x.tipo === 'dia'){
    tit = x.dia === hoje ? 'Relatório de visitas de hoje não foi enviado' : 'Relatório de visitas de ' + vsDiaCurto(x.dia) + ' não foi enviado';
    sub = dono ? 'a secretária ainda não enviou · toque para abrir' : 'é obrigatório no fim do dia · toque para enviar';
  } else {
    tit = x.n + (x.n === 1 ? ' visitante para retornar' : ' visitantes para retornar'); sub = 'ligue e marque "Retorno feito" · toque para abrir';
  }
  return '<div class="stall-chip vs-central" data-vs="central" data-tipo="' + x.tipo + '">' + upData(x.dia, '') +
    '<div class="up-top"><span>' + escapeHtml(tit) + ' <span class="est est-breve">Visitas</span></span></div><div class="up-when">' + escapeHtml(sub) + '</div></div>';
}

/* ---------- a aba (Visitas e Relatório) ---------- */
/* devolve true quando a sub-aba aberta é uma das nossas (aí atTabRender não desenha as reuniões) */
function vsTabRender(){
  var w = qs('atWrap'); if (!w || !vsVe()) return false;
  var sub = vsSubAtual(); if (sub === 'reunioes') return false;
  var foco = document.activeElement && document.activeElement.id === 'vsBusca', pos = foco ? document.activeElement.selectionStart : 0;
  var h = vsBarraHtml();
  if (!vsS.lista) h += '<div class="financeiro-vazio">Carregando…</div>';
  else h += (vsS.erro ? '<div class="at-erro">Não consegui atualizar agora; o que aparece pode estar desatualizado.</div>' : '') + (sub === 'relatorio' ? vsRelatorioHtml() : vsVisitasHtml());
  w.innerHTML = h;
  if (foco){ var i = qs('vsBusca'); if (i){ i.focus(); try{ i.setSelectionRange(pos, pos); }catch(e){} } }
  try{ mdRolarAtivas(); }catch(e){}
  return true;
}
function vsFiltradas(){
  var hoje = todayISO(), ini = vsS.filtro === 'semana' ? agIniSemana(hoje) : (vsS.filtro === 'hoje' ? hoje : ''), q = vsS.busca.trim().toLowerCase();
  return vsOrdenar(vsS.lista.filter(function(v){
    if (vsS.filtro === 'retornar') { if (!vsPend(v)) return false; }
    else if (ini && String(v.data) < ini) return false;
    if (q.length >= 2){ var t = [v.nome, v.telefone, v.motivo, v.detalhe, v.procurou].join(' ').toLowerCase(); if (t.indexOf(q) < 0) return false; }
    return true;
  }));
}
function vsVisitasHtml(){
  var hoje = todayISO(), L = vsS.lista, dHoje = L.filter(function(v){ return v.data === hoje; });
  var aqui = dHoje.filter(function(v){ return !v.saida; }).length, ret = L.filter(vsPend).length;
  var h = vsEscreve() ? '<div class="at-topo"><button type="button" class="btn btn-primary" data-vs="novo">Registrar visita</button></div>' :
    '<div class="saldo-data vs-nota">Quem registra as visitas é a secretária; aqui você só acompanha.</div>';
  h += '<div class="vs-kpis"><div><b>' + dHoje.length + '</b><span>Hoje</span></div><div><b>' + aqui + '</b><span>Aqui agora</span></div><div class="' + (ret ? 'vs-k-ret' : '') + '"><b>' + ret + '</b><span>A retornar</span></div></div>';
  var F = [['hoje', 'Hoje'], ['semana', 'Esta semana'], ['retornar', 'A retornar ' + ret], ['tudo', 'Todas']];
  h += '<input type="search" id="vsBusca" class="ext-sel at-busca-in" placeholder="Buscar: nome, telefone, assunto" value="' + escapeHtml(vsS.busca) + '" aria-label="Buscar visitas">' +
    '<div class="fl-filtros">' + F.map(function(f){ return '<button type="button" class="seg-btn' + (vsS.filtro === f[0] ? ' active' : '') + '" data-vs="filtro" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>';
  var l = vsFiltradas(), dia = '';
  if (!l.length) h += '<div class="financeiro-vazio">' + (L.length ? 'Nenhuma visita com esses filtros.' : (vsEscreve() ? 'Nenhuma visita registrada ainda. Toque em "Registrar visita" quando alguém chegar.' : 'Nenhuma visita registrada ainda.')) + '</div>';
  l.forEach(function(v){ if (v.data !== dia){ dia = v.data; h += '<div class="lc-mes">' + escapeHtml(rptDiaTit(dia)) + '</div>'; } h += vsCartao(v); });
  return h + '<div class="saldo-data vs-nota">Os dados das visitas ficam guardados por 6 meses; depois o app apaga sozinho.</div>';
}
function vsCartao(v){
  var hoje = todayISO(), cli = v.clienteId ? clienteById(v.clienteId) : null, tel = String(v.telefone || '').trim(), pend = vsPend(v);
  var hora = escapeHtml(v.entrada || '--:--') + (v.saida ? ' – ' + escapeHtml(v.saida) : (v.data === hoje ? ' · aqui agora' : ''));
  var h = '<div class="vs-card' + (pend ? ' vs-ret' : '') + '"><div class="t"><b>' + escapeHtml(v.nome) + '</b><span class="vs-hora">' + hora + '</span></div>' +
    '<div class="saldo-data">' + escapeHtml(vsTipoRot(v.tipo)) + (v.motivo ? ' · ' + escapeHtml(v.motivo) : '') + (v.detalhe ? ': ' + escapeHtml(v.detalhe) : '') + '</div>' +
    (v.procurou ? '<div class="saldo-data">Procurou: ' + escapeHtml(v.procurou) + '</div>' : '') +
    (tel ? '<div class="vs-tel-l"><a class="vs-tel" href="tel:' + escapeHtml(vsDigitos(tel)) + '">' + ico('phone', 14) + ' ' + escapeHtml(tel) + '</a></div>' : '') +
    (v.retorno ? '<div class="vs-retorno">' + (v.retornoFeito ? 'Retorno feito' : 'Retornar até ' + escapeHtml(v.retornoAte ? fmtData(v.retornoAte) : 'quando puder')) + '</div>' : '');
  var a = '';
  if (cli) a += '<button type="button" class="at-chip" data-att="cli" data-id="' + escapeHtml(cli.id) + '">' + ico('user-round', 13) + ' ' + escapeHtml(cli.nome) + '</button>';
  if (vsEscreve()){
    if (!v.saida && v.data === hoje) a += '<button type="button" class="btn btn-ghost" data-vs="saiu" data-id="' + escapeHtml(v.id) + '">Saiu</button>';
    if (pend) a += '<button type="button" class="btn btn-ghost" data-vs="retfeito" data-id="' + escapeHtml(v.id) + '">Retorno feito</button>';
    a += '<button type="button" class="btn btn-ghost" data-vs="editar" data-id="' + escapeHtml(v.id) + '">Editar</button>';
  }
  return h + (a ? '<div class="vs-acts">' + a + '</div>' : '') + '</div>';
}

/* ---------- a folha "Registrar visita" ---------- */
function vsOverlay(){
  var d = qs('overlayVs'); if (d) return d;
  d = document.createElement('div'); d.className = 'overlay'; d.id = 'overlayVs';
  d.innerHTML = '<div class="modal"><div class="modal-head"><h2 id="vsFormTit">Registrar visita</h2><button class="icon-btn" type="button" data-vs="fechar" aria-label="Fechar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="modal-body" id="overlayVsC"></div></div>';
  document.body.appendChild(d);
  d.addEventListener('click', function(e){ if (e.target === d) vsFechar(); });
  return d;
}
function vsFechar(){ var d = qs('overlayVs'); if (d) d.classList.remove('show'); vsS.form = null; vsS.confExcl = false; }
function vsNomesProcurados(){
  var l = ((typeof esS !== 'undefined' && esS.equipe) || []).map(function(a){ return String(a.nome || '').trim(); }).filter(Boolean);
  l.push('Secretária', 'Qualquer advogado'); return l.filter(function(n, i){ return l.indexOf(n) === i; });
}
function vsFormAbrir(id){
  var v = id ? (vsS.lista || []).filter(function(x){ return x.id === id; })[0] : null;
  if (id && !v) return;
  var base = v || {};
  vsS.form = { id: id || '', data: base.data || todayISO(), nome: base.nome || '', telefone: base.telefone || '', tipo: base.tipo || 'cliente', clienteId: base.clienteId || '', motivo: base.motivo || '', detalhe: base.detalhe || '',
    procurou: base.procurou || '', entrada: base.entrada || vsAgora(), saida: base.saida || '', retorno: !!base.retorno, retornoAte: base.retornoAte || '', erro: '' };
  vsS.confExcl = false; vsOverlay(); vsFormDesenhar(); qs('overlayVs').classList.add('show');
}
function vsLerForm(){
  var f = vsS.form; if (!f) return null;
  function val(i){ var e = qs(i); return e ? e.value : null; }
  var n = val('vsNome'); if (n !== null) f.nome = n;
  var t = val('vsTel'); if (t !== null) f.telefone = t;
  var d = val('vsDet'); if (d !== null) f.detalhe = d;
  var p = val('vsProc'); if (p !== null) f.procurou = p;
  var e = val('vsEnt'); if (e !== null) f.entrada = e;
  var s = val('vsSai'); if (s !== null) f.saida = s;
  var r = qs('vsRet'); if (r) f.retorno = r.checked;
  var ra = val('vsRetAte'); if (ra !== null) f.retornoAte = ra;
  return f;
}
function vsFormDesenhar(){
  var f = vsS.form, c = qs('overlayVsC'); if (!f || !c) return;
  qs('vsFormTit').textContent = f.id ? 'Editar visita' : 'Registrar visita';
  var chips = function(lista, atual, acao){ return '<div class="fl-filtros vs-chips">' + lista.map(function(x){ var id = Array.isArray(x) ? x[0] : x, rot = Array.isArray(x) ? x[1] : x; return '<button type="button" class="seg-btn' + (atual === id ? ' active' : '') + '" data-vs="' + acao + '" data-v="' + escapeHtml(id) + '">' + escapeHtml(rot) + '</button>'; }).join('') + '</div>'; };
  var nomes = (typeof clientes !== 'undefined' ? clientes : []).map(function(x){ return '<option value="' + escapeHtml(x.nome) + '"></option>'; }).join('');
  var procs = ['<option value="">Não informado</option>'].concat(vsNomesProcurados().map(function(n){ return '<option value="' + escapeHtml(n) + '"' + (f.procurou === n ? ' selected' : '') + '>' + escapeHtml(n) + '</option>'; }));
  if (f.procurou && vsNomesProcurados().indexOf(f.procurou) < 0) procs.push('<option value="' + escapeHtml(f.procurou) + '" selected>' + escapeHtml(f.procurou) + '</option>');
  c.innerHTML =
    '<div class="field"><label class="field-label" for="vsNome">Nome de quem veio</label><input type="text" id="vsNome" list="vsClis" autocomplete="off" maxlength="120" value="' + escapeHtml(f.nome) + '" placeholder="Comece a digitar; se for cliente, o telefone vem sozinho"><datalist id="vsClis">' + nomes + '</datalist></div>' +
    '<div class="field"><label class="field-label" for="vsTel">Telefone para retorno</label><input type="tel" id="vsTel" inputmode="tel" maxlength="30" value="' + escapeHtml(f.telefone) + '" placeholder="(62) 99999-0000"></div>' +
    '<div class="field"><div class="field-label">Quem é</div>' + chips(VS_TIPOS, f.tipo, 'tipo') + '</div>' +
    '<div class="field"><div class="field-label">O que queria</div>' + chips(VS_MOTIVOS, f.motivo, 'motivo') + '<input type="text" id="vsDet" maxlength="300" value="' + escapeHtml(f.detalhe) + '" placeholder="Detalhe (opcional)" aria-label="Detalhe"></div>' +
    '<div class="field"><label class="field-label" for="vsProc">Quem procurou</label><select id="vsProc" class="ext-sel">' + procs.join('') + '</select></div>' +
    '<div class="vs-horas"><div class="field"><label class="field-label" for="vsEnt">Chegou às</label><input type="time" id="vsEnt" value="' + escapeHtml(f.entrada) + '"></div>' +
    '<div class="field"><label class="field-label" for="vsSai">Saiu às (opcional)</label><input type="time" id="vsSai" value="' + escapeHtml(f.saida) + '"></div></div>' +
    '<label class="ad-it" style="border:0;padding:6px 0"><input type="checkbox" id="vsRet" data-vs="retchk"' + (f.retorno ? ' checked' : '') + '><span class="ad-t">Precisa de retorno</span></label>' +
    (f.retorno ? '<div class="field"><label class="field-label" for="vsRetAte">Retornar até</label><input type="date" id="vsRetAte" value="' + escapeHtml(f.retornoAte || somarDias(todayISO(), 1)) + '"></div>' : '') +
    (f.erro ? '<div class="at-erro">' + escapeHtml(f.erro) + '</div>' : '') +
    '<div class="lc-acts"><button type="button" class="btn btn-primary" data-vs="salvar">Salvar</button><button type="button" class="btn btn-ghost" data-vs="fechar">Cancelar</button></div>' +
    (f.id ? '<div class="lc-acts"><button type="button" class="btn btn-ghost vs-excl" data-vs="excluir">' + (vsS.confExcl ? 'Toque de novo para excluir de vez' : 'Excluir esta visita') + '</button></div>' : '') +
    '<div class="saldo-data">Guardado por 6 meses. Telefone e nome só servem para retornar o contato.</div>';
}
function vsCasaCliente(f){
  var n = f.nome.trim().toLowerCase(); if (!n) { f.clienteId = ''; return; }
  var c = (typeof clientes !== 'undefined' ? clientes : []).filter(function(x){ return String(x.nome || '').trim().toLowerCase() === n; })[0];
  if (c){ f.clienteId = c.id; f.tipo = 'cliente'; if (!f.telefone.trim() && c.telefone) f.telefone = c.telefone; } else f.clienteId = '';
}
function vsSalvar(){
  var f = vsLerForm(); if (!f) return;
  vsCasaCliente(f);
  if (!f.nome.trim()){ f.erro = 'Escreva o nome de quem veio.'; vsFormDesenhar(); return; }
  if (!vsHoraOk(f.entrada)){ f.erro = 'Confira a hora de chegada.'; vsFormDesenhar(); return; }
  if (f.saida && !vsHoraOk(f.saida)){ f.erro = 'Confira a hora de saída.'; vsFormDesenhar(); return; }
  if (f.saida && f.saida < f.entrada){ f.erro = 'A saída não pode ser antes da chegada.'; vsFormDesenhar(); return; }
  var antes = f.id ? (vsS.lista || []).filter(function(x){ return x.id === f.id; })[0] : null;
  var id = f.id || vsNovoId();
  var doc = Object.assign(antes ? vsBase(antes) : {}, { data: f.data, entrada: f.entrada, saida: f.saida || '', nome: f.nome.trim(), telefone: f.telefone.trim(), clienteId: f.clienteId || '', tipo: f.tipo || 'outro',
    motivo: f.motivo || '', detalhe: f.detalhe.trim(), procurou: f.procurou || '', retorno: !!f.retorno, retornoAte: f.retorno ? (f.retornoAte || somarDias(todayISO(), 1)) : '' });
  if (!doc.retorno) doc.retornoFeito = false; else if (doc.retornoFeito == null) doc.retornoFeito = false;
  vsGravar(id, doc).then(function(){ vsFechar(); toast(antes ? 'Visita atualizada.' : 'Visita registrada.'); }).catch(function(e){ f.erro = 'Não deu para salvar: ' + (e && e.message ? e.message : 'tente de novo'); vsFormDesenhar(); });
}
function vsExcluir(){
  var f = vsS.form; if (!f || !f.id) return;
  if (!vsS.confExcl){ vsLerForm(); vsS.confExcl = true; vsFormDesenhar(); return; }
  pbApi('/api/db/visitas/' + encodeURIComponent(f.id), 'DELETE').then(function(){
    vsS.lista = vsS.lista.filter(function(x){ return x.id !== f.id; }); vsFechar(); vsAposCarga(); toast('Visita excluída.');
  }).catch(function(e){ f.erro = 'Não deu para excluir: ' + (e && e.message ? e.message : 'tente de novo'); vsS.confExcl = false; vsFormDesenhar(); });
}
function vsMudar(id, campos, msg){
  var v = (vsS.lista || []).filter(function(x){ return x.id === id; })[0]; if (!v) return;
  var antes = vsBase(v);
  vsGravar(id, Object.assign(vsBase(v), campos)).then(function(){ toast(msg, 'Desfazer', function(){ vsGravar(id, antes).catch(function(){}); }); }).catch(function(e){ toast('Não deu certo: ' + (e && e.message ? e.message : 'tente de novo')); });
}

/* ---------- relatório ---------- */
function vsDoDia(dia){ return (vsS.lista || []).filter(function(v){ return v.data === dia; }); }
function vsPeriodo(p, hoje){
  var ini = hoje, fim = hoje, nome = 'Hoje';
  if (p === 'ontem'){ ini = fim = somarDias(hoje, -1); nome = 'Ontem'; }
  else if (p === 'semana'){ ini = agIniSemana(hoje); fim = pbSoma(ini, 6); nome = 'Esta semana'; }
  else if (p === 'semanapassada'){ ini = pbSoma(agIniSemana(hoje), -7); fim = pbSoma(ini, 6); nome = 'Semana passada'; }
  else if (p === 'mes'){ ini = hoje.slice(0, 7) + '-01'; fim = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 0)).toISOString().slice(0, 10); nome = 'Este mês'; }
  else if (/^d:\d{4}-\d{2}-\d{2}$/.test(p)){ ini = fim = p.slice(2); nome = 'Dia ' + fmtData(ini); }
  return { ini: ini, fim: fim, nome: nome };
}
function vsDoPeriodo(ini, fim){ return (vsS.lista || []).filter(function(v){ return v.data >= ini && v.data <= fim; }).sort(function(a, b){ return String(a.data).localeCompare(String(b.data)) || String(a.entrada || '').localeCompare(String(b.entrada || '')); }); }
function vsContagem(l){
  var cli = l.filter(function(v){ return v.tipo === 'cliente'; }).length, nov = l.filter(function(v){ return v.tipo === 'novo'; }).length;
  return l.length + (l.length === 1 ? ' visita' : ' visitas') + (l.length ? ' (' + cli + ' de clientes · ' + nov + ' novos contatos · ' + (l.length - cli - nov) + ' outros)' : '') + ' · ' + l.filter(vsPend).length + ' para retornar';
}
function vsResumoTxt(ini, fim){
  var l = vsDoPeriodo(ini, fim), un = ini === fim, t = 'Relatório de visitas ao escritório\n' + (un ? rptDiaTit(ini).replace(/ \(sem expediente\)/, '') : fmtData(ini) + ' a ' + fmtData(fim)) + '\n' + vsContagem(l) + '\n';
  if (!l.length) return t + '\nNenhuma visita nesse período.';
  l.forEach(function(v, i){
    t += '\n' + (i + 1) + '. ' + (un ? '' : vsDiaCurto(v.data) + ' ') + (v.entrada || '') + (v.saida ? '–' + v.saida : '') + ' ' + v.nome + ' (' + vsTipoRot(v.tipo).toLowerCase() + ')' +
      (v.motivo ? ' · ' + v.motivo + (v.detalhe ? ': ' + v.detalhe : '') : (v.detalhe ? ' · ' + v.detalhe : '')) + (v.procurou ? ' · procurou ' + v.procurou : '') + (v.telefone ? ' · ' + v.telefone : '') +
      (vsPend(v) ? ' · RETORNAR' + (v.retornoAte ? ' até ' + vsDiaCurto(v.retornoAte) : '') : '');
  });
  return t;
}
function vsRelatorioHtml(){
  var hoje = todayISO(), dias = [], i;
  for (i = 0; i < 7; i++) dias.push(somarDias(hoje, -i));
  var h = '<div class="vs-rel"><div class="saldo-data">Resumo do relatório</div><div class="vs-rel-t">Hoje · ' + escapeHtml(fmtData(hoje)) + '</div><div class="saldo-data">' + escapeHtml(vsContagem(vsDoDia(hoje))) + '</div>';
  var r = vsRelDia(hoje);
  if (vsNaoUtil(hoje) && !r) h += '<div class="saldo-data">Hoje não é dia de expediente; o relatório só é cobrado nos dias úteis.</div>';
  else if (r) h += '<div class="vs-ok">Enviado às ' + escapeHtml(new Date(r.enviadoEm).toTimeString().slice(0, 5)) + (r.enviadoPor ? ' por ' + escapeHtml(r.enviadoPor) : '') + '</div>';
  else h += '<div class="vs-falta">Ainda não enviado' + (vsAgora() >= VS_HORA_LIMITE ? ' · já passou das ' + VS_HORA_LIMITE : ' · envie no fim do dia') + '</div>';
  h += '<div class="lc-acts">' + (vsEscreve() ? '<button type="button" class="btn btn-primary" data-vs="enviar" data-dia="' + hoje + '">' + (r ? 'Enviar de novo' : 'Enviar relatório do dia') + '</button>' : '') +
    '<button type="button" class="btn btn-ghost" data-vs="rel-ver" data-v="dia">Ver e imprimir</button></div>' +
    (vsEscreve() && !r ? '<div class="lc-acts"><button type="button" class="btn btn-ghost" data-vs="marcar" data-dia="' + hoje + '">Já enviei de outro jeito</button></div>' : '') + '</div>';
  h += '<div class="vs-rel"><div class="vs-rel-t">Relatório da semana ou do mês</div><div class="saldo-data">Opcional: use quando algum advogado pedir. Abre a folha para imprimir ou salvar em PDF.</div>' +
    '<div class="lc-acts"><button type="button" class="btn btn-ghost" data-vs="rel-ver" data-v="semana">Esta semana</button><button type="button" class="btn btn-ghost" data-vs="rel-ver" data-v="semanapassada">Semana passada</button><button type="button" class="btn btn-ghost" data-vs="rel-ver" data-v="mes">Este mês</button></div></div>';
  h += '<div class="lc-mes">Últimos 7 dias</div>';
  dias.forEach(function(d){
    var n = vsDoDia(d).length, rr = vsRelDia(d), util = !vsNaoUtil(d);
    h += '<div class="vs-dia"><div><b>' + escapeHtml(rptDiaTit(d).replace(/ \(sem expediente\)/, '')) + '</b><div class="saldo-data">' + n + (n === 1 ? ' visita' : ' visitas') + '</div></div><div class="vs-dia-d">' +
      (rr ? '<span class="vs-ok">Enviado</span>' : (util && (n || d === hoje) ? '<span class="vs-falta">Não enviado</span>' : '<span class="saldo-data">—</span>')) +
      '<button type="button" class="btn btn-ghost" data-vs="rel-ver" data-v="d:' + d + '">Ver</button>' +
      (vsEscreve() && !rr && util && d !== hoje && n ? '<button type="button" class="btn btn-ghost" data-vs="enviar" data-dia="' + d + '">Enviar</button>' : '') + '</div></div>';
  });
  return h + '<div class="saldo-data vs-nota">Os dados das visitas ficam guardados por 6 meses; depois o app apaga sozinho.</div>';
}
function vsRelVer(padrao){
  var vals = [['dia', 'Hoje'], ['ontem', 'Ontem'], ['semana', 'Esta semana'], ['semanapassada', 'Semana passada'], ['mes', 'Este mês']];
  if (/^d:/.test(padrao)) vals.unshift([padrao, 'Dia ' + fmtData(padrao.slice(2))]);
  rptAbrir({ titulo: 'Relatório de visitas', opcoes: [{ id: 'periodo', rot: 'Período', padrao: padrao, valores: vals }], gerar: function(op){
    var p = vsPeriodo(op.periodo === 'dia' ? 'hoje' : op.periodo, todayISO()), l = vsDoPeriodo(p.ini, p.fim), un = p.ini === p.fim;
    var cols = (un ? [] : ['Dia']).concat(['Hora', 'Nome', 'Telefone', 'O que queria', 'Procurou', 'Retorno']);
    var linhas = l.map(function(v){
      return (un ? [] : [rptE(vsDiaCurto(v.data))]).concat([rptE((v.entrada || '') + (v.saida ? ' – ' + v.saida : '')), '<b>' + rptE(v.nome) + '</b><br>' + rptE(vsTipoRot(v.tipo)), rptE(v.telefone || '—'),
        rptE((v.motivo || '—') + (v.detalhe ? ': ' + v.detalhe : '')), rptE(v.procurou || '—'), rptE(v.retorno ? (v.retornoFeito ? 'Feito' : 'Até ' + (v.retornoAte ? fmtData(v.retornoAte) : '—')) : '—')]);
    });
    return { sub: p.nome + ' · ' + (un ? fmtData(p.ini) : fmtData(p.ini) + ' a ' + fmtData(p.fim)), html: '<div class="rpt-resumo">' + rptE(vsContagem(l)) + '</div>' + rptTabela(cols, linhas) };
  } });
}
function vsMarcarEnviado(dia, aviso){
  var rid = 'dia-' + dia, total = vsDoDia(dia).length, antes = vsS.rels && vsS.rels[rid] ? Object.assign({}, vsS.rels[rid]) : null;
  var doc = { tipo: 'dia', data: dia, total: total, enviadoEm: new Date().toISOString(), enviadoPor: vsNomeEu() };
  return pbApi('/api/db/relatoriosVisitas/' + encodeURIComponent(rid), 'PUT', doc).then(function(){
    vsS.rels['dia-' + dia] = doc; vsAposCarga();
    toast(aviso || 'Relatório marcado como enviado.', 'Desfazer', function(){
      var volta = antes || { tipo: 'dia', data: dia, total: total, enviadoEm: '', enviadoPor: '' };
      if (!volta.enviadoEm) volta = Object.assign({}, volta, { enviadoEm: '', enviadoPor: '' });
      pbApi('/api/db/relatoriosVisitas/' + encodeURIComponent(rid), 'PUT', volta).then(function(){ vsS.rels[rid] = volta; vsAposCarga(); }).catch(function(){});
    });
  }).catch(function(e){ toast('Não deu certo: ' + (e && e.message ? e.message : 'tente de novo')); });
}
function vsEnviar(dia){
  var txt = vsResumoTxt(dia, dia);
  function copiar(){
    var ok = function(){ vsMarcarEnviado(dia, 'Texto copiado. Cole no WhatsApp; o relatório ficou marcado como enviado.'); };
    try{ if (navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(ok).catch(falha); return; } }catch(e){}
    falha();
  }
  function falha(){ toast('Não consegui copiar. Toque em "Ver e imprimir" e salve em PDF; depois use "Já enviei de outro jeito".'); }
  try{
    if (navigator.share){ navigator.share({ title: 'Relatório de visitas', text: txt }).then(function(){ vsMarcarEnviado(dia, 'Relatório enviado e registrado.'); }).catch(function(e){ if (e && e.name === 'AbortError') return; copiar(); }); return; }
  }catch(e){}
  copiar();
}

/* ---------- cliques ---------- */
document.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-vs]') : null; if (!b || b.disabled) return;
  var a = b.getAttribute('data-vs'), v = b.getAttribute('data-v') || '', id = b.getAttribute('data-id') || '';
  if (a === 'sub'){ vsS.sub = v; if (v === 'reunioes'){ atTabRender(); } else { vsTabRender(); vsCarregar(true); } }
  else if (a === 'filtro'){ vsS.filtro = v; vsTabRender(); }
  else if (a === 'novo') vsFormAbrir('');
  else if (a === 'editar') vsFormAbrir(id);
  else if (a === 'fechar') vsFechar();
  else if (a === 'saiu') vsMudar(id, { saida: vsAgora() }, 'Saída anotada às ' + vsAgora() + '.');
  else if (a === 'retfeito') vsMudar(id, { retornoFeito: true }, 'Retorno anotado como feito.');
  else if (a === 'tipo'){ var f = vsLerForm(); if (f){ f.tipo = v; vsFormDesenhar(); } }
  else if (a === 'motivo'){ var f2 = vsLerForm(); if (f2){ f2.motivo = f2.motivo === v ? '' : v; vsFormDesenhar(); } }
  else if (a === 'salvar') vsSalvar();
  else if (a === 'excluir') vsExcluir();
  else if (a === 'enviar') vsEnviar(b.getAttribute('data-dia') || todayISO());
  else if (a === 'marcar') vsMarcarEnviado(b.getAttribute('data-dia') || todayISO());
  else if (a === 'rel-ver') vsRelVer(v);
  else if (a === 'central'){
    vsS.sub = b.getAttribute('data-tipo') === 'ret' ? 'visitas' : 'relatorio'; if (vsS.sub === 'visitas') vsS.filtro = 'retornar';
    setActiveTab('atendimentos'); vsCarregar(true);
  }
});
document.addEventListener('change', function(e){
  var t = e.target; if (!t) return;
  if (t.id === 'vsRet' && vsS.form){ vsLerForm(); if (vsS.form.retorno && !vsS.form.retornoAte) vsS.form.retornoAte = somarDias(todayISO(), 1); vsFormDesenhar(); }
  else if (t.id === 'vsNome' && vsS.form){   /* sem redesenhar a folha: quem está digitando não pode perder o campo em que tocou */
    var f = vsLerForm(); vsCasaCliente(f);
    if (f.clienteId){
      var tl = qs('vsTel'); if (tl && !tl.value.trim()) tl.value = f.telefone;
      Array.prototype.forEach.call(document.querySelectorAll('#overlayVs [data-vs="tipo"]'), function(x){ x.classList.toggle('active', x.getAttribute('data-v') === f.tipo); });
    }
  }
});
document.addEventListener('input', function(e){
  if (!e.target || e.target.id !== 'vsBusca') return;
  vsS.busca = e.target.value; vsTabRender();
});
(function(){
  function iniciar(){
    var p = vsPapel(); if (p !== 'secretaria' && p !== 'proprietario') return;
    vsCarregar(true);
    setInterval(function(){ if (!document.hidden) vsCarregar(true); }, 90000);
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) vsCarregar(); });
  }
  window.addEventListener('horus-eu', iniciar, { once: true }); if (window.__horusEu && window.__horusEu.pronto) iniciar();
  var st = document.createElement('style'); st.id = 'vsCss';
  st.textContent = '.vs-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0}.vs-kpis>div{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:10px 6px;text-align:center}' +
    '.vs-kpis b{display:block;font-size:22px;line-height:1.2}.vs-kpis span{font-size:var(--t1);color:var(--ink-soft)}.vs-kpis .vs-k-ret{border-color:#D9A441;background:rgba(217,164,65,.12)}' +
    '.vs-card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin:8px 0}.vs-card.vs-ret{border-left:4px solid #D9A441}' +
    '.vs-card .t{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}.vs-hora{font-size:var(--t2);color:var(--ink-soft);font-weight:700}' +
    '.vs-tel-l{margin:6px 0}.vs-tel{display:inline-flex;align-items:center;gap:6px;min-height:40px;font-weight:700;color:#1F4E9E;text-decoration:none}' +
    '.vs-retorno{display:inline-block;margin-top:4px;font-size:var(--t1);font-weight:700;color:#8A5A00;background:rgba(217,164,65,.16);border-radius:99px;padding:2px 10px}' +
    '.vs-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.vs-acts .btn{min-height:40px}.vs-nota{margin:12px 0}' +
    '.vs-chips{margin:4px 0 8px}#overlayVs .field input[type=text],#overlayVs .field input[type=tel],#overlayVs .field input[type=time],#overlayVs .field input[type=date]{width:100%;box-sizing:border-box}' +
    '.vs-horas input,#overlayVs input[type=text],#overlayVs input[type=tel]{min-height:40px}.vs-horas{display:grid;grid-template-columns:1fr 1fr;gap:10px}.vs-excl{color:#B42318}' +
    '.vs-rel{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin:8px 0}.vs-rel-t{font-weight:800;font-size:var(--t3,16px);margin:2px 0}' +
    '.vs-ok{color:#1B7F4B;font-weight:700;font-size:var(--t2)}.vs-falta{color:#B42318;font-weight:700;font-size:var(--t2)}' +
    '.vs-dia{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1px solid var(--border);padding:8px 0}.vs-dia-d{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.vs-central{cursor:pointer}';
  document.head.appendChild(st);
})();
window.__horusTeste = Object.assign(window.__horusTeste || {}, { vsForcar: function(hora, util){ VS_HORA_LIMITE = hora; vsForcaUtil = !!util; }, ppItemAtencaoOk: ppItemAtencaoOk, renderPainelAtencao: function(){ renderPainelAtencao(); } });
