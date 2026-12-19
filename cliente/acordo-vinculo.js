/* TERMO DE ACORDO ↔ aba TERMOS DE ACORDO (Fase 3a). Copia o que o contrato de honorários faz com a Inicial:
   a minuta guarda `acordoId`; o acordo cadastrado guarda `minutaId`. A aba continua controlando só os HONORÁRIOS;
   o que o cliente recebe ou paga no acordo (crédito do cliente) fica em `credito` e nunca entra nas somas (ver acordo-credito.js).
   Situação do termo: rascunho → gerado → assinado (derivadas da minuta e de Documentos) e protocolado → homologado → em cumprimento →
   cumprido / descumprido (escolhidas à mão, guardadas em `termoSit` no acordo). */
var AV_SIT = [
  ['rascunho', 'Termo em rascunho', '#7A8399'], ['gerado', 'Termo gerado', '#2A78D6'], ['assinado', 'Termo assinado', '#1F8A4C'],
  ['protocolado', 'Protocolado', '#7B5CD6'], ['homologado', 'Homologado', '#1F8A4C'], ['cumprimento', 'Em cumprimento', '#2A78D6'],
  ['cumprido', 'Cumprido', '#1F8A4C'], ['descumprido', 'Descumprido', '#D93B3B']
];
var AV_MANUAIS = ['protocolado', 'homologado', 'cumprimento', 'cumprido', 'descumprido'];
function avInfoSit(id){ return AV_SIT.filter(function(x){ return x[0] === id; })[0] || null; }

/* a minuta (termo) ligada a um acordo e o acordo ligado a uma minuta */
function avMinutaDoAcordo(a){
  if (!a || typeof mnT === 'undefined') return null;
  return (mnT.docs || []).filter(function(d){ return d.modelo === 'acordo' && ((a.minutaId && d.id === a.minutaId) || d.acordoId === a.id); })[0] || null;
}
function avAcordoDaMinuta(docId, acordoId){
  return (typeof acordos === 'undefined' ? [] : acordos).filter(function(a){ return (acordoId && a.id === acordoId) || (docId && a.minutaId === docId); })[0] || null;
}
/* situação do termo: a escolhida à mão vale; senão sai da minuta (rascunho/gerado) e de Documentos (assinado) */
function avSituacao(a){
  if (!a) return null;
  if (a.termoSit && AV_MANUAIS.indexOf(a.termoSit) >= 0) return a.termoSit;
  var itens = (a.credito && a.credito.itens) || [];
  if (itens.length && itens.every(function(i){ return i.pago; })) return 'cumprido';   /* tudo recebido/pago */
  var d = avMinutaDoAcordo(a); if (!d) return null;
  if (!d.geradoEm) return 'rascunho';
  var ass = false; try{ ass = typeof dkMinAssinada === 'function' && dkMinAssinada(d); }catch(e){}
  return ass ? 'assinado' : 'gerado';
}
function avSeloHtml(a){
  try{ if (typeof mnCarregarSeFalta === 'function') mnCarregarSeFalta(); }catch(e){}
  var s = avInfoSit(avSituacao(a)); if (!s) return '';
  return '<div class="av-selo-l"><span class="av-selo" style="--c:' + s[2] + '">' + escapeHtml(s[1]) + '</span></div>';
}

/* ---------- cadastro a partir do termo ---------- */
function avDadosDoTermo(){
  var ac = acE(), h = ac.hon || {}, c = mnCliente();
  var nossos = acNossos().map(function(x){ return x.nome; }).filter(Boolean).join(' e ');
  var contra = (ac.contras || []).map(function(x){ return qlTitulo(x.nome); }).filter(Boolean).join(' e ');
  var sem = h.modo === 'sem', total = sem ? 0 : (acNum(h.valor) || 0), n = Math.max(1, Math.min(60, parseInt(h.parcelas, 10) || 1));
  return { processo: ac.tipo === 'extrajudicial' ? '' : qlTitulo(ac.autos), partes: contra ? nossos + ' x ' + contra : nossos, ids: [mnS.cid].concat(mnS.outros).filter(function(i){ return !!clienteById(i); }),
    sem: sem, total: total, n: n, primeira: h.vencimento || '', origem: c && c.pagador === 'murilo' ? 'murilo' : 'proprio', minutaId: mnS.docId };
}
/* abre a ficha de acordo (a mesma de sempre) já preenchida com o termo */
function avPreencherFicha(pre){
  abrirNovoAcordo();
  qs('acordoProcessoInput').value = pre.processo || ''; qs('acordoPartesInput').value = pre.partes || '';
  pickerAbrir('acordo', pre.ids);
  formStateAcordo.origem = pre.origem; setSegValue('segAcordoOrigem', pre.origem);
  if (pre.sem){ formStateAcordo.honorarios = 'sem'; setSegValue('segAcordoHonorarios', 'sem'); toggleAcordoHonorariosCampos('sem'); }
  else {
    qs('acordoValorTotalInput').value = String(pre.total); qs('acordoValorMeuInput').value = String(pre.total);
    if (pre.n > 1){
      parcelasAcordoState = gerarParcelasAuto(pre.total, pre.n, 0, pre.primeira).map(function(l, i){ return { numero: i + 1, valor: l.valor, data: l.data, pago: false }; });
      formStateAcordo.pagamento = 'parcelado'; setSegValue('segAcordoPagamento', 'parcelado'); toggleAcordoPagamentoCampos('parcelado'); renderParcelasAcordoEditor();
    } else { qs('acordoDataInput').value = pre.primeira || ''; }
    try{ updateAcordoPercentual(); }catch(e){}
  }
  window.__minutaParaAcordo = pre.minutaId || '';
  try{ window.__creditoDoTermo = acrDoTermo(acDadosAtuais()); }catch(e){ window.__creditoDoTermo = null; }   /* o que o cliente recebe/paga: só controle, nunca entra nas somas */
}
function avPerguntar(){
  var ov = qs('overlayMn'); if (!ov) return; mnFecharDlg();
  var p = avDadosDoTermo(), h = (acE().hon || {});
  var res = '<b>' + escapeHtml(p.partes || 'Termo de acordo') + '</b>' + (p.processo ? '<br>Processo ' + escapeHtml(p.processo) : '') + '<br>' + (p.sem ? 'Sem honorários neste acordo' : 'Honorários: ' + fmtMoeda(p.total) + (p.n === 1 ? ' em parcela única' : ' em ' + p.n + ' parcelas'));
  var d = document.createElement('div'); d.id = 'mnDlg'; d.className = 'mn-dlg'; d.setAttribute('data-fp-livre', '1');
  d.innerHTML = '<div class="mn-dim" data-mna="cad-cancelar"></div><div class="mn-dlgbox" role="dialog" aria-modal="true"><h3>Cadastrar este acordo na aba Termos de Acordo?</h3>' +
    '<div class="mn-res">' + res + '</div>' +
    '<div class="mn-dlg-b"><button type="button" class="btn btn-primary" data-mna="av-cad-gerar">Cadastrar e gerar PDF</button><button type="button" class="btn btn-ghost" data-mna="so-gerar">Só gerar o PDF (cadastro depois)</button><button type="button" class="btn-text" data-mna="cad-cancelar">Cancelar</button></div>' +
    '<div class="saldo-data" style="margin-top:6px">' + infoHtml('“Cadastrar” abre a ficha de honorários do acordo já preenchida. O que o cliente recebe ou paga no acordo fica separado dos seus honorários e não entra nos totais de Finanças.', 'Cadastrar o acordo') + '</div></div>';
  ov.appendChild(d);
}
function avCadastrar(gerarDepois){
  var c = mnCliente(); if (!c || mnS.modelo !== 'acordo') return;
  mnS.erro = '';
  mnSalvar(false).then(function(){
    var ov = qs('overlayMn'), form = qs('overlayAcordo'); if (!ov || !form) return;
    ov.classList.remove('show');
    avPreencherFicha(avDadosDoTermo());
    var obs = new MutationObserver(function(){
      if (form.classList.contains('show')) return; obs.disconnect();
      var tent = 0;   /* a ficha gravou? (o registro chega de volta do servidor em instantes) */
      (function espera(){
        var a = avAcordoDaMinuta(mnS.docId, mnS.ctx.acordoId);
        if (!a && tent++ < 12) return setTimeout(espera, 300);
        ov.classList.add('show'); mnS.erro = '';
        if (a){ mnS.ctx.acordoId = a.id; mnSalvar(false).catch(function(){}); }
        else if (gerarDepois) mnS.erro = 'O acordo não foi cadastrado, então o PDF não foi gerado. Toque em Gerar PDF para tentar de novo.';
        mnDesenhar(); if (a && gerarDepois) mnGerar();
      })();
    });
    obs.observe(form, { attributes: true, attributeFilter: ['class'] });
  }).catch(function(e){ mnS.erro = 'Não consegui guardar o termo antes de abrir o cadastro: ' + (e && e.message ? e.message : e); mnDesenhar(); });
}
/* depois que a minuta é guardada: se ela nasceu de um acordo do cartão, o acordo passa a apontar para ela */
function avAposSalvar(doc){
  if (!doc || doc.modelo !== 'acordo' || !doc.acordoId) return;
  var a = avAcordoDaMinuta(doc.id, doc.acordoId); if (!a) return;
  var patch = {};
  if (a.minutaId !== doc.id) patch.minutaId = doc.id;
  if (!a.credito && typeof mnS !== 'undefined' && mnS.docId === doc.id){ try{ var cr = acrDoFicha(doc.f && doc.f.ac); if (cr) patch.credito = cr; }catch(e){} }   /* o termo fechado traz o cronograma do cliente */
  if (Object.keys(patch).length){ try{ persistPatchAcordo(a, patch); }catch(e){} }
}
/* bloco que aparece com o PDF pronto */
function avResultadoHtml(){
  if (mnS.modelo !== 'acordo') return '';
  var a = avAcordoDaMinuta(mnS.docId, mnS.ctx.acordoId);
  return '<div class="f-sec"><div class="f-sec-t">Controle do acordo</div>' + (a
    ? '<div class="esq-card"><div><b>Cadastrado na aba Termos de Acordo</b><small>' + escapeHtml(a.partes || '') + ' · processo ' + escapeHtml(a.numeroProcesso || '') + '</small></div></div><div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-mna="av-abrir" data-v="' + escapeHtml(a.id) + '">Abrir o acordo</button></div>'
    : '<div class="saldo-data">Este acordo ainda não está na aba Termos de Acordo.</div><div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-mna="av-cad-depois">Cadastrar este acordo na aba Termos de Acordo</button></div>') + '</div>';
}
function avClique(a, v){
  if (a === 'av-cad-gerar'){ mnFecharDlg(); avCadastrar(true); }
  else if (a === 'av-cad-depois') avCadastrar(false);
  else if (a === 'av-abrir'){ qs('overlayMn').classList.remove('show'); try{ if (activeTab !== 'acordos' && typeof setActiveTab === 'function') setActiveTab('acordos'); }catch(e){} try{ expandedAcordoIds.add(v); renderAcordos(); }catch(e){} }
}

/* ---------- termo a partir do cartão do acordo ---------- */
function avGerarTermo(acordoId){
  var a = acordos.filter(function(x){ return x.id === acordoId; })[0]; if (!a) return;
  var go = function(){
    var d = avMinutaDoAcordo(a);
    if (d){ mnNova({ doc: d }); return; }
    var ids = (a.clienteIds || []).filter(function(i){ return !!clienteById(i); });
    mnNova({ modelo: 'acordo', acordoId: a.id, cid: ids[0] || '', processo: a.numeroProcesso || '' });
    mnS.modelo = 'acordo'; mnS.ctx.acordoId = a.id; mnS.outros = ids.slice(1, 4);
    var ac = acE(), ps = Array.isArray(a.parcelas) ? a.parcelas : [];
    if (a.semHonorarios) ac.hon = { modo: 'sem', valor: '', parcelas: '1', vencimento: '' };
    else ac.hon = { modo: 'adicionais', valor: mnDinheiroTxt(a.valorTotalHonorarios), parcelas: String(ps.length || 1), vencimento: (ps[0] && ps[0].data) || a.data || '' };
    mnDesenhar();
  };
  try{ if (typeof mnCarregarDocs === 'function' && !mnT.ok) return mnCarregarDocs().then(go); }catch(e){}
  go();
}
function avMudarSituacao(acordoId, sit){
  var a = acordos.filter(function(x){ return x.id === acordoId; })[0]; if (!a) return;
  var patch = { termoSit: AV_MANUAIS.indexOf(sit) >= 0 ? sit : null, termoSitEm: AV_MANUAIS.indexOf(sit) >= 0 ? todayISO() : null };
  if (sit !== 'descumprido') patch.descumprimento = null;
  return persistPatchAcordo(a, patch);
}
/* linha do detalhe do cartão */
function avDetalheHtml(a){
  try{ if (typeof mnPode === 'function' && !mnPode()) return ''; }catch(e){ return ''; }
  var d = avMinutaDoAcordo(a), s = avSituacao(a);
  var opc = '<option value="">' + (d ? 'Automática (do termo)' : 'Sem situação') + '</option>' + AV_MANUAIS.map(function(k){ return '<option value="' + k + '"' + (a.termoSit === k ? ' selected' : '') + '>' + escapeHtml(avInfoSit(k)[1]) + '</option>'; }).join('');
  return '<div class="av-termo"><div class="av-termo-t">Termo de acordo</div>' +
    '<div class="av-termo-b"><button type="button" class="btn-text" data-av-termo="' + escapeHtml(a.id) + '">' + (d ? 'Abrir o termo' : 'Gerar termo de acordo') + '</button>' +
    '<label class="av-sit">Situação <select class="filter-select" data-av-sit="' + escapeHtml(a.id) + '">' + opc + '</select></label></div>' + avDivHtml(a) + '</div>';
}

/* ---------- divergência: o termo gerado diz uma coisa e o cadastro outra ---------- */
function avDivergencia(a){
  var d = avMinutaDoAcordo(a); if (!d || !d.geradoEm || !d.f || !d.f.ac) return null;
  var ac = d.f.ac, h = ac.hon || {}, sem = h.modo === 'sem', dif = [];
  if (sem !== !!a.semHonorarios) dif.push({ campo: 'hon', txt: 'Honorários: o termo ' + (sem ? 'não tem honorários' : 'tem ' + fmtMoeda(acNum(h.valor) || 0)) + ', o cadastro ' + (a.semHonorarios ? 'não tem' : 'tem ' + fmtMoeda(a.valorTotalHonorarios || 0)) });
  else if (!sem){ var tv = acNum(h.valor) || 0; if (Math.abs(tv - (Number(a.valorTotalHonorarios) || 0)) > 0.005) dif.push({ campo: 'hon', txt: 'Honorários: o termo diz ' + fmtMoeda(tv) + ', o cadastro ' + fmtMoeda(a.valorTotalHonorarios || 0) }); }
  var cr = null; try{ cr = acrDoFicha(ac); }catch(e){}
  if (cr && a.credito && cr.total !== a.credito.total) dif.push({ campo: 'cred', txt: 'Valor do acordo: o termo diz ' + acrBrl(cr.total) + ', o cadastro ' + acrBrl(a.credito.total) });
  return dif.length ? dif : null;
}
function avDivergentes(){ return (typeof acordos === 'undefined' ? [] : acordos).filter(function(a){ return !a.arquivado && avDivergencia(a); }); }
function avDivHtml(a){
  var dv = avDivergencia(a); if (!dv) return '';
  return '<div class="av-div"><b>O termo e o cadastro estão diferentes</b><ul>' + dv.map(function(x){ return '<li>' + escapeHtml(x.txt) + '</li>'; }).join('') + '</ul>' +
    '<div class="av-desc-b"><button type="button" class="btn btn-ghost" data-av-div="atualizar" data-id="' + escapeHtml(a.id) + '">Atualizar o cadastro com o termo</button><button type="button" class="btn btn-ghost" data-av-div="usar" data-id="' + escapeHtml(a.id) + '">Usar os do cadastro no termo</button></div></div>';
}
/* o cadastro passa a seguir o termo. Honorários já recebidos e itens do cliente já pagos nunca são sobrescritos. */
function avAtualizarCadastro(id){
  var a = acordos.filter(function(x){ return x.id === id; })[0], d = a && avMinutaDoAcordo(a), dv = a && avDivergencia(a); if (!a || !d || !dv) return;
  var ac = d.f.ac, h = ac.hon || {}, patch = {}, avisos = [];
  var recebido = (a.parcelas || []).some(function(p){ return p.pago; }) || a.status === 'recebido' || (a.parciais || []).length > 0;
  dv.forEach(function(x){
    if (x.campo === 'hon'){
      if (recebido){ avisos.push('Os honorários já têm valor recebido: ajuste o cadastro à mão.'); return; }
      if (h.modo === 'sem'){ Object.assign(patch, { semHonorarios: true, valorTotalHonorarios: 0, valorMeuHonorario: 0, status: null, data: null, dataRecebimento: null, parcelas: null }); return; }
      var tv = acNum(h.valor) || 0, igual = a.semHonorarios || Number(a.valorMeuHonorario) === Number(a.valorTotalHonorarios), meu = igual ? tv : a.valorMeuHonorario, ps = Array.isArray(a.parcelas) ? a.parcelas : [];
      Object.assign(patch, { semHonorarios: false, valorTotalHonorarios: tv, valorMeuHonorario: meu });
      if (a.semHonorarios) patch.status = 'pendente';
      var prim = h.vencimento || (ps[0] && ps[0].data) || a.data || '';
      if (ps.length && meu !== a.valorMeuHonorario) patch.parcelas = gerarParcelasAuto(meu, parseInt(h.parcelas, 10) || ps.length, 0, prim).map(function(l, i){ return { numero: i + 1, valor: l.valor, data: l.data, pago: false, dataRecebimento: null }; });
      else if (!ps.length && prim) patch.data = prim;
      if (patch.parcelas) Object.assign(patch, acordoDerivado(Object.assign({}, a, patch)));
    } else if (x.campo === 'cred'){
      if ((a.credito.itens || []).some(function(i){ return i.pago; })){ avisos.push('Há itens do cliente já pagos: o cronograma não foi trocado.'); return; }
      patch.credito = acrDoFicha(ac);
    }
  });
  if (avisos.length) toast(avisos.join(' '));
  if (Object.keys(patch).length){ try{ var p = persistPatchAcordo(a, patch); if (p && p.then) p.then(function(){ toast('Cadastro atualizado com o termo.'); }); }catch(e){} }
}
/* o termo passa a usar os honorários do cadastro (não gera o PDF: o advogado confere e gera de novo) */
function avUsarDoCadastro(id){
  var a = acordos.filter(function(x){ return x.id === id; })[0], d = a && avMinutaDoAcordo(a); if (!a || !d) return;
  mnNova({ doc: d });
  var ac = acE(), ps = Array.isArray(a.parcelas) ? a.parcelas : [];
  ac.hon = a.semHonorarios ? { modo: 'sem', valor: '', parcelas: '1', vencimento: '' } : Object.assign({}, ac.hon, { valor: mnDinheiroTxt(a.valorTotalHonorarios), parcelas: String(ps.length || 1), vencimento: (ps[0] && ps[0].data) || a.data || (ac.hon && ac.hon.vencimento) || '' });
  mnS.acAberta = 'honorarios'; mnDesenhar(); toast('O termo passou a usar os honorários do cadastro. Confira e gere o PDF de novo.');
}
function avLigarCartao(listEl){
  Array.prototype.forEach.call(listEl.querySelectorAll('[data-av-termo]'), function(el){ el.addEventListener('click', function(ev){ ev.stopPropagation(); avGerarTermo(el.getAttribute('data-av-termo')); }); });
  Array.prototype.forEach.call(listEl.querySelectorAll('[data-av-div]'), function(el){ el.addEventListener('click', function(ev){ ev.stopPropagation(); var id = el.getAttribute('data-id'); if (el.getAttribute('data-av-div') === 'atualizar') avAtualizarCadastro(id); else avUsarDoCadastro(id); }); });
  Array.prototype.forEach.call(listEl.querySelectorAll('[data-av-sit]'), function(el){
    el.addEventListener('click', function(ev){ ev.stopPropagation(); });
    el.addEventListener('change', function(ev){ ev.stopPropagation(); avMudarSituacao(el.getAttribute('data-av-sit'), el.value); });
  });
}
(function(){
  if (typeof document === 'undefined') return;
  var st = document.createElement('style');
  st.textContent = '.av-selo-l{margin-top:4px}.av-selo-i{display:inline}.av-selo{display:inline-block;font-size:var(--t1,11px);font-weight:700;color:var(--c);background:color-mix(in srgb,var(--c) 12%,transparent);border-radius:999px;padding:2px 9px;line-height:1.5}' +
    '.av-termo{border-top:1px solid var(--line,#e3e6ee);margin-top:8px;padding-top:8px}.av-termo-t{font-weight:700;font-size:var(--t2)}.av-termo-b{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin-top:4px}.av-sit{display:flex;align-items:center;gap:6px;font-size:var(--t2)}.av-sit select{width:auto;max-width:210px}';
  document.head.appendChild(st);
})();
