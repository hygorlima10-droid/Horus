/* ============================================================
   SUB-ABA "ENTRADAS" (prefixo ent) — Finanças › Entradas (depois de Despesas; o familiar não tem)
   - reúne TUDO o que entrou no mês, como a aba Despesas faz com o que saiu:
       · receitas lançadas à mão (avulsas, recorrentes) e transferências entre a PJ e a PF (pró-labore, lucros, aportes): o bloco "Receitas" que ficava
         nas abas PJ e PF é MOVIDO para cá (os botões continuam ligados) e, no lugar dele, fica uma linha-resumo com "Ver em Entradas";
       · honorários cadastrados no sistema e marcados como recebidos no mês (Iniciais, processos, acordos e alvarás), com a origem e atalho para abrir.
   - NENHUMA fórmula nova: os totais vêm de computeReceitaMes / computeReceitaTransferenciaMes / computeTransferidoMes e dos mesmos recebimentos
     (listarUnidades + recebimentosUn + meuValor) que já alimentam o "Recebido" do mês.
   ============================================================ */
var entS = { origem: 'tudo', conta: 'tudo', busca: '' };
function entCols(){ return entS.conta === 'pf' ? ['pf'] : (entS.conta === 'pj' ? ['pj'] : ['pf', 'pj']); }
/* honorários cadastrados (Iniciais, processos, acordos, alvarás) recebidos no mês selecionado: um lançamento por recebimento, no valor da parte do escritório */
function entLinhasSistema(){
  var out = [];
  listarUnidades().forEach(function(u){
    if (ehObraUn(u)) return;
    recebimentosUn(u).forEach(function(x){
      if (String(x.data).slice(0, 7) !== mesSelecionado) return;
      var v = meuValor(u, x.valor); if (!(v > 0.004)) return;
      out.push({ rk: (typeof nfRkSistema === 'function' ? nfRkSistema(u.chave, String(x.data).slice(0, 10), x.valor) : ''), data: String(x.data).slice(0, 10), v: v, cliente: u.cliente || 'Sem nome', rot: u.label || '', parte: u.fator < 1, docTipo: u.docTipo, docId: u.docId,
        tag: u.docTipo === 'acordo' ? 'Acordo' : (u.docTipo === 'alvara' ? 'Alvará' : (u.grupo === 'processo' ? 'Processo' : 'Inicial')) });
    });
  });
  out.sort(function(a, b){ return String(b.data).localeCompare(String(a.data)) || String(a.cliente).localeCompare(String(b.cliente)); });
  return out;
}
function entSoma(l){ var t = 0; l.forEach(function(x){ t += x.v; }); return r2(t); }
function entTotais(){
  var pjIn = r2(computeReceitaMes('pj') - computeReceitaTransferenciaMes('pj')), pfIn = r2(computeReceitaMes('pf') - computeReceitaTransferenciaMes('pf'));
  return { pjIn: pjIn, pfIn: pfIn, daPJ: r2(computeTransferidoMes()), daPF: r2(computeReceitaTransferenciaMes('pj')), sis: entSoma(entLinhasSistema()) };
}
function entTopoHtml(){
  var t = entTotais();
  var chip = function(g, k, rot, atual){ return '<button type="button" class="seg-btn' + (atual === k ? ' active' : '') + '" data-ent-f="' + g + '" data-v="' + k + '">' + rot + '</button>'; };
  var kv = function(v, rot, cls){ return '<div' + (cls ? ' class="' + cls + '"' : '') + '><b>' + fmtMoeda(v) + '</b><span class="dsp-rot">' + rot + '</span></div>'; };
  return '<div class="financeiro-bloco"><div class="financeiro-secao-head dsp-head"><h4>Entradas · ' + escapeHtml(mesCurto(mesSelecionado)) + '</h4><span class="ent-btns">' + (typeof nfPode === 'function' && nfPode() ? '<button type="button" class="btn btn-ghost" data-nf="lista" data-aba="pend">Notas fiscais</button>' : '') + '<button type="button" class="btn btn-primary" data-ent="nova">Lançar receita</button></span></div>' +
    '<div class="dsp-kv">' + kv(t.pjIn, 'entrou na ' + escapeHtml(ppNomePj())) + kv(t.pfIn, 'entrou na PF (fora transferências)') + kv(t.daPJ, 'da PJ para a PF') + (t.daPF > 0.004 ? kv(t.daPF, 'da PF para a PJ') : '') + '</div>' +
    '<div class="saldo-data" style="margin:-4px 0 12px;">Transferências entre a PJ e a PF (pró-labore, lucros, aportes) não contam como receita: aparecem na lista só para conferência.</div>' +
    '<div class="dsp-grupo"><span class="dsp-rot">Origem</span><div class="segmented">' + chip('origem', 'tudo', 'Tudo', entS.origem) + chip('origem', 'avulso', 'Avulso', entS.origem) + chip('origem', 'cad', 'Cadastrado', entS.origem) + chip('origem', 'transf', 'Transferência', entS.origem) + '</div></div>' +
    '<div class="dsp-grupo"><span class="dsp-rot">Conta</span><div class="segmented">' + chip('conta', 'tudo', 'PF e PJ', entS.conta) + chip('conta', 'pf', 'PF', entS.conta) + chip('conta', 'pj', 'PJ', entS.conta) + '</div></div>' +
    '<input type="search" id="entBusca" class="ct-busca" placeholder="Buscar por nome ou cliente" value="' + escapeHtml(entS.busca) + '"></div>';
}
function entSisVisivel(){ return (entS.origem === 'tudo' || entS.origem === 'cad') && entS.conta !== 'pf'; }
function entLinhasHtml(){
  if (!entSisVisivel()) return '';
  var q = entS.busca.toLowerCase(), l = entLinhasSistema().filter(function(x){ return !q || (x.cliente + ' ' + x.rot + ' ' + x.tag).toLowerCase().indexOf(q) >= 0; });
  var tipoNav = function(d){ return d === 'caso' ? 'peticao' : d; };
  return '<div class="financeiro-bloco"><div class="financeiro-secao-head"><h4>Honorários cadastrados · ' + l.length + (l.length === 1 ? ' recebimento' : ' recebimentos') + '</h4></div>' +
    '<div class="financeiro-totais">Total recebido no mês: <span class="v">' + fmtMoeda(entSoma(l)) + '</span> <small class="ent-sub" style="display:inline">(a sua parte)</small></div><div class="ent-sub" style="margin-bottom:6px;">Iniciais, processos, acordos e alvarás marcados como recebidos. Toque numa linha para abrir a origem.</div>' +
    (l.length ? l.slice(0, 200).map(function(x){
      return '<div class="ct-ja ent-lk" role="button" tabindex="0" data-ent-abrir="' + tipoNav(x.docTipo) + '|' + escapeHtml(x.docId) + '">' + fvIc('doc', '#1F8A4C') +
        '<div class="ct-ja-t"><b>' + escapeHtml(x.cliente) + '</b><span class="ent-sub">' + fmtData(x.data) + ' · PJ · <span class="dsp-tag ent-g-' + (x.tag === 'Acordo' ? 'a' : (x.tag === 'Alvará' ? 'l' : 'p')) + '">' + x.tag + '</span> ' + escapeHtml(String(x.rot).replace(/^Alvar[aá] · /, '')) + (x.parte ? ' · sua parte' : '') + '</span>' + (typeof nfBotaoHtml === 'function' ? '<span class="ent-sub">' + nfBotaoHtml(x.rk) + '</span>' : '') + '</div>' +
        '<div class="ct-ja-v">' + fmtMoeda(x.v) + '</div><span class="ent-seta" aria-hidden="true">›</span></div>';
    }).join('') : '<div class="financeiro-vazio">Nenhum honorário cadastrado foi marcado como recebido neste mês.</div>') +
    (l.length > 200 ? '<div class="saldo-data">Mostrando 200 de ' + l.length + '. Use a busca.</div>' : '') + '</div>';
}
function entResumoHtml(col){
  var transf = computeReceitaTransferenciaMes(col), total = r2(computeReceitaMes(col) - transf), sis = col === 'pj' ? entLinhasSistema() : [], sisV = entSoma(sis);
  var qtd = sis.length; getReceitasManuaisParaMes(col).forEach(function(it){ if (it.recebido && !it.receita.transferenciaId) qtd++; });
  var det = col === 'pj' ? 'Cadastrados no sistema ' + fmtMoeda(sisV) + ' · lançados à mão ' + fmtMoeda(r2(total - sisV)) + (transf > 0.004 ? ' · aportes da PF ' + fmtMoeda(transf) : '')
                         : 'Lançadas à mão ' + fmtMoeda(total) + (transf > 0.004 ? ' · da PJ (pró-labore e lucros) ' + fmtMoeda(transf) : '');
  return '<div class="financeiro-bloco ent-resumo"><div class="financeiro-secao-head"><h4>Entradas do mês</h4><button type="button" class="btn-text" data-ent="ir">Ver em Entradas ›</button></div><div class="financeiro-totais">Total: <span class="v">' + fmtMoeda(total) + '</span> · ' + qtd + (qtd === 1 ? ' lançamento' : ' lançamentos') + '</div><div class="saldo-data">' + det + '</div><div class="saldo-data">O lançamento e a conferência das entradas ficam na aba Entradas.</div></div>';
}
/* filtros de origem, conta e busca sobre os blocos movidos (cada item de receita traz data-ent-o = avulso | transf e o texto em data-ent-t) */
function entFiltrar(){
  var q = entS.busca.toLowerCase(), moveVis = entS.origem !== 'cad';
  ['pf', 'pj'].forEach(function(col){
    var h = document.getElementById('entRec_' + col); if (!h) return;
    h.style.display = (moveVis && entCols().indexOf(col) >= 0) ? '' : 'none';
    Array.prototype.forEach.call(h.querySelectorAll('.financeiro-item[data-ent-o]'), function(it){
      var o = it.getAttribute('data-ent-o'), ok = (entS.origem === 'tudo' || entS.origem === o) && (!q || (it.getAttribute('data-ent-t') || '').indexOf(q) >= 0);
      it.style.display = ok ? '' : 'none';
    });
  });
}
function entAplicar(){
  var corpo = qs('bodyFinanceiro'); if (!corpo || ppFamiliar()) return;
  var sec = document.getElementById('finEntradas');
  if (!sec){
    sec = document.createElement('div'); sec.id = 'finEntradas'; sec.className = 'md-painel'; sec.setAttribute('data-mf', 'ent');
    sec.innerHTML = '<div id="entTopo"></div><div id="entRec_pf"></div><div id="entRec_pj"></div><div id="entLin"></div>';
    corpo.insertBefore(sec, qs('finGeral'));
  }
  /* move o bloco "Receitas" de cada coluna para cá (os botões continuam ligados) e deixa a linha-resumo no lugar */
  ['pf', 'pj'].forEach(function(col){
    var cont = qs(col === 'pf' ? 'colunaFinanceiroPf' : 'colunaFinanceiroPj'), host = document.getElementById('entRec_' + col); if (!cont || !host) return;
    var bloco = Array.prototype.filter.call(cont.querySelectorAll('.financeiro-bloco'), function(b){ return !!b.querySelector('[data-nova-receita]'); })[0];
    if (!bloco) return;
    var r = document.createElement('div'); r.innerHTML = entResumoHtml(col); bloco.parentNode.insertBefore(r.firstChild, bloco);
    host.innerHTML = ''; var tit = document.createElement('div'); tit.className = 'dsp-tit'; tit.textContent = (col === 'pj' ? ppNomePj() : 'Pessoa física') + ' · receitas lançadas e transferências'; host.appendChild(tit); host.appendChild(bloco);
  });
  var vis = finTab === 'entradas' && activeTab === 'financeiro'; sec.style.display = vis ? '' : 'none';
  if (!vis) return;
  qs('entTopo').innerHTML = entTopoHtml(); qs('entLin').innerHTML = entLinhasHtml(); entFiltrar(); entNotasAvulsas();
}
/* notas fiscais: botão de status em cada receita avulsa da PJ (o item não traz o id; ele vem do botão ⋯ do próprio item) */
function entNotasAvulsas(){
  if (typeof nfBotaoHtml !== 'function' || typeof nfPode !== 'function' || !nfPode()) return;
  Array.prototype.forEach.call(document.querySelectorAll('#entRec_pj .financeiro-item[data-ent-o="avulso"]'), function(it){
    if (it.querySelector('[data-nf]')) return;
    var tg = it.querySelector('[data-menu-toggle]'), rid = tg && tg.getAttribute('data-menu-toggle'); if (!rid) return;
    var r = receitasManuais.filter(function(x){ return x.id === rid; })[0]; if (!r) return;
    if (r.recorrente){ var g = (r.recebimentos || {})[mesSelecionado]; if (!g || !g.recebido) return; }
    var alvo = it.querySelector('.financeiro-item-actions'); if (!alvo) return;
    var tmp = document.createElement('span'); tmp.innerHTML = nfBotaoHtml(nfRkReceita(rid, r.recorrente ? mesSelecionado : (r.mesReferencia || mesSelecionado)));
    if (tmp.firstChild) alvo.insertBefore(tmp.firstChild, alvo.firstChild);
  });
}
(function(){
  var st = document.createElement('style');
  st.textContent = '#finEntradas .financeiro-bloco{margin-bottom:14px}#finEntradas [data-nova-receita]{display:none!important}#finEntradas .ct-busca{width:100%;box-sizing:border-box}' +
    '.ent-sub{display:block;font-size:var(--t2);color:var(--ink-soft);margin-top:2px;overflow-wrap:anywhere}.ent-lk{cursor:pointer}.ent-btns{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}.ent-seta{color:var(--ink-soft);font-size:20px;line-height:1;padding:0 2px 0 6px;flex:0 0 auto}' +
    '.dsp-tag.ent-g-p{background:#E3F0FB;color:#1B5F93}.dsp-tag.ent-g-a{background:#E6F4EA;color:#17703C}.dsp-tag.ent-g-l{background:#FDF0D8;color:#946000}' +
    '.papel-familiar #drawer .dr-it[data-tab="financeiro"][data-fin="entradas"],.papel-familiar.fam-fin #drawer .dr-it[data-tab="financeiro"][data-fin="entradas"],html .papel-familiar #drawer .dr-it[data-fin="entradas"]{display:none!important}';
  document.head.appendChild(st);
  if (typeof mfAplicar === 'function'){ var oAp = mfAplicar; mfAplicar = function(){ oAp.apply(this, arguments); try{ entAplicar(); }catch(e){ console.error('entradas', e); } }; }
  document.addEventListener('click', function(ev){
    var f = ev.target.closest ? ev.target.closest('[data-ent-f]') : null;
    if (f){ entS[f.getAttribute('data-ent-f')] = f.getAttribute('data-v'); try{ entAplicar(); }catch(e){} return; }
    var o = ev.target.closest ? ev.target.closest('[data-ent-abrir]') : null;
    if (o){ var p = o.getAttribute('data-ent-abrir').split('|'); try{ irParaRelacionado(p[0], p[1]); }catch(e){ console.error('entradas', e); } return; }
    var b = ev.target.closest ? ev.target.closest('[data-ent]') : null; if (!b) return;
    var a = b.getAttribute('data-ent');
    if (a === 'ir'){ mfIr('entradas'); return; }
    if (a === 'nova'){ abrirNovaReceita(entS.conta === 'pf' ? 'pf' : 'pj'); return; }
  });
  document.addEventListener('keydown', function(ev){
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.classList && ev.target.classList.contains('ent-lk')){ ev.preventDefault(); ev.target.click(); }
  });
  document.addEventListener('input', function(ev){ if (ev.target && ev.target.id === 'entBusca'){ entS.busca = ev.target.value; var l = qs('entLin'); if (l) l.innerHTML = entLinhasHtml(); entFiltrar(); } });
})();
