/* Aba MINUTAS (menu lateral): as minutas geradas ou guardadas como rascunho, com busca e filtro por modelo, e o atalho "Nova minuta" (para cliente cadastrado ou novo).
   Cada cartão abre a FICHA DA MINUTA (cliente/minutas.js) com tudo como estava, para ajustar e gerar o PDF de novo. As mesmas minutas aparecem na seção "Minutas" do perfil do
   cliente e da ficha do processo, e o atalho "Gerar minuta" de todos esses lugares (e da ficha do atendimento) leva para cá: mnNova(contexto).
   Os registros ficam na coleção `minutas` (só o proprietário e quem gerou, ou advogados do processo). O PDF não é guardado: sai de novo dos dados guardados. */
var mnT = { docs: [], ok: false, carregando: false, q: '', sub: 'ativas', filtro: 'todos', menuFiltro: false, limite: 12, erro: '', apagar: '', prNum: '', prCli: '' };
var MN_COR = { procuracao: '#2A78D6', vistas: '#7B5CD6', declaracao: '#1F8A4C', contrato: '#CB863F' };

function mnCarregarDocs(){
  if (mnT.carregando || !mnPode()) return Promise.resolve();
  mnT.carregando = true;
  return pbApi('/api/db/minutas').then(function(r){ mnT.docs = (r.docs || []).map(function(d){ return Object.assign({ id: d.id }, d.data || {}); }); mnT.erro = ''; })
    .catch(function(e){ mnT.erro = e.message; }).then(function(){ mnT.carregando = false; mnT.ok = true; mnTabAtualizar(); mnRefazerSecoes(); try{ renderPainelAtencao(); }catch(e){} try{ if (activeTab === 'acordos') renderAcordos(); }catch(e){} });
}
function mnCarregarSeFalta(){ if (!mnT.ok && !mnT.carregando) mnCarregarDocs(); }
/* chamada pela ficha quando guarda uma minuta */
function mnAposSalvar(doc){
  var i = mnT.docs.findIndex(function(x){ return x.id === doc.id; }); if (i >= 0) mnT.docs[i] = doc; else mnT.docs.unshift(doc);
  mnT.ok = true; mnTabAtualizar(); mnRefazerSecoes();
}
function mnTabAbrir(){ mnTabCss(); mnCarregarDocs(); mnTabRender(); }
function mnTabAtualizar(){ if (activeTab === 'minutas') mnTabRender(); }
function mnQuando(iso){ if (!iso) return ''; var d = new Date(iso); return isNaN(d) ? '' : ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function mnDocsOrdenados(l){ return l.slice().sort(function(a, b){ return String(b.atualizadoEm || b.criadoEm || '').localeCompare(String(a.atualizadoEm || a.criadoEm || '')); }); }
function mnDocsDoCliente(cid){ return mnDocsOrdenados(mnT.docs.filter(function(d){ return d.cid === cid || (d.outros || []).indexOf(cid) >= 0; })); }
function mnDocsDoProcesso(num){ var n = typeof prNum === 'function' ? prNum(num) : String(num || '').replace(/\D/g, ''); return mnDocsOrdenados(mnT.docs.filter(function(d){ return d.processo && (typeof prNum === 'function' ? prNum(d.processo) : String(d.processo).replace(/\D/g, '')) === n; })); }
/* ATIVAS / ARQUIVADAS: a marca fica na própria minuta (`arquivadaEm`), sem coleção nova; a ficha do cliente e do processo continuam mostrando todas */
function mnArquivada(d){ return !!(d && d.arquivadaEm); }
function mnDaSub(sub){ return mnT.docs.filter(function(d){ return sub === 'arquivadas' ? mnArquivada(d) : !mnArquivada(d); }); }
/* geradas (PDF) há mais de 90 dias e ainda ativas: o app só SUGERE arquivar; rascunho nunca entra */
function mnAntigas(){ var corte = Date.now() - 90 * 86400000; return mnDaSub('ativas').filter(function(d){ return d.geradoEm && Date.parse(d.geradoEm) <= corte; }); }
function mnGravarArquivada(d, quando){
  var doc = Object.assign({}, d); delete doc.id; doc.arquivadaEm = quando;
  return pbApi('/api/db/minutas/' + encodeURIComponent(d.id), 'PUT', doc).then(function(){ d.arquivadaEm = quando; });
}
function mnArquivar(ids, quando){
  var lista = ids.map(function(id){ return mnT.docs.filter(function(x){ return x.id === id; })[0]; }).filter(Boolean);
  return lista.reduce(function(p, d){ return p.then(function(){ return mnGravarArquivada(d, quando); }); }, Promise.resolve())
    .then(function(){ mnT.limite = 12; mnTabRender(); mnRefazerSecoes(); try{ renderPainelAtencao(); }catch(e){} toast(quando ? (lista.length === 1 ? 'Minuta arquivada.' : lista.length + ' minutas arquivadas.') : 'Minuta desarquivada.'); })
    .catch(function(e){ toast('Não consegui salvar: ' + (e && e.message || e)); mnTabRender(); });
}
function mnFiltrados(){
  var q = normNome(mnT.q || ''), dig = String(mnT.q || '').replace(/\D/g, '');
  return mnDocsOrdenados(mnDaSub(mnT.sub).filter(function(d){
    if (mnT.filtro !== 'todos' && d.modelo !== mnT.filtro) return false;
    if (!q) return true;
    return normNome([d.clienteNome, (d.outrosNomes || []).join(' '), d.titulo, d.processo, d.f && d.f.acao].join(' ')).indexOf(q) >= 0 || (dig.length >= 4 && String(d.processo || '').replace(/\D/g, '').indexOf(dig) >= 0);
  }));
}
/* situação financeira dos contratos de honorários (a Inicial ligada); a lista de unidades é calculada uma vez por desenho */
var mnUnCache = null;
function mnComCache(fn){ mnUnCache = listarUnidades(); try{ return fn(); } finally { mnUnCache = null; } }
function mnFinLinha(d){
  if (d.modelo !== 'contrato') return '';
  var s = mnFinSituacao(d); if (!s) return '';
  return '<div class="mnt-fin ' + (s.ligado ? 'ok' : 'sem') + '">' + (s.ligado ? '✓ ' : '! ') + escapeHtml(mnFinTexto(s)) + '</div>';
}
function mnAbrirDoc(id, lancar){
  var d = mnT.docs.filter(function(x){ return x.id === id; })[0]; if (!d) return;
  mnNova({ doc: d }); if (lancar) setTimeout(mnLancarInicial, 0);
}
/* perfil do cliente: contrato gerado sem lançamento no financeiro (a central financeira do cliente fica incompleta) */
function mnContratosSemCadastro(cid){
  if (!mnPode() || !mnT.ok) return [];
  return mnComCache(function(){ return mnDocsDoCliente(cid).filter(function(d){ return d.modelo === 'contrato' && !mnCasoDaMinuta(d.id, d.casoId); }); });
}
function mnAvisoFin(cid){
  var sem = mnContratosSemCadastro(cid);
  if (!sem.length) return '';
  return '<div class="cli-aviso"><span>' + (sem.length === 1 ? 'Há 1 contrato de honorários sem os honorários cadastrados: ele não entra no “a receber” deste cliente.' : 'Há ' + sem.length + ' contratos de honorários sem os honorários cadastrados: eles não entram no “a receber” deste cliente.') + '</span><button type="button" class="btn btn-ghost" data-pf="mn-lancar" data-v="' + escapeHtml(sem[0].id) + '">Cadastrar' + (sem.length > 1 ? ' o mais recente' : '') + '</button></div>';
}
/* o contrato de honorários (minuta) ligado a um registro de honorários */
function mnContratoDoCaso(casoId){
  if (!mnPode() || !mnT.ok) return null;
  return mnT.docs.filter(function(d){ if (d.modelo !== 'contrato') return false; var c = mnCasoDaMinuta(d.id, d.casoId); return !!c && c.id === casoId; })[0] || null;
}
/* cartão da Inicial no perfil do cliente: o contrato de honorários dela */
function mnLinhaContratoDoAto(casoId){
  var d = mnContratoDoCaso(casoId); if (!d) return '';
  return '<div class="s">Contrato de honorários: ' + (d.geradoEm ? 'PDF gerado em ' + escapeHtml(fmtData(String(d.geradoEm).slice(0, 10))) : 'rascunho') + ' · <button type="button" class="btn-text" data-pf="mn-abrir" data-v="' + escapeHtml(d.id) + '">Abrir minuta</button></div>';
}
function mnCartaoHtml(d){
  var pessoas = [d.clienteNome].concat(d.outrosNomes || []).filter(Boolean).join(' e ');
  return '<div class="mnt-card" style="--mnt-cor:' + (MN_COR[d.modelo] || '#999') + '"><div class="mnt-t"><b>' + escapeHtml(d.titulo || 'Minuta') + '</b>' + (d.geradoEm ? '' : ' <span class="mnt-rasc">rascunho</span>') + (mnArquivada(d) ? ' <span class="mnt-rasc">arquivada</span>' : '') + '</div>' +
    '<div class="mnt-p">' + escapeHtml(pessoas || 'sem cliente') + '</div>' + mnFinLinha(d) + (typeof dkMinLinha === 'function' ? dkMinLinha(d) : '') +
    '<div class="mnt-s">' + escapeHtml([d.processo ? 'Proc. ' + d.processo : '', d.f && d.f.acao ? d.f.acao : '', mnQuando(d.atualizadoEm || d.criadoEm), d.geradas ? 'PDF gerado ' + d.geradas + (d.geradas === 1 ? ' vez' : ' vezes') : ''].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="mnt-b"><button type="button" class="btn btn-primary pb-b" data-mnt="abrir" data-id="' + escapeHtml(d.id) + '">Abrir</button>' + ((d.modelo === 'contrato' && !mnCasoDaMinuta(d.id, d.casoId)) ? '<button type="button" class="btn btn-ghost pb-b" data-mnt="lancar" data-id="' + escapeHtml(d.id) + '">Cadastrar honorários</button>' : '') +
    '<button type="button" class="btn btn-ghost pb-b" data-mnt="' + (mnArquivada(d) ? 'desarquivar' : 'arquivar') + '" data-id="' + escapeHtml(d.id) + '">' + (mnArquivada(d) ? 'Desarquivar' : 'Arquivar') + '</button>' +
    (mnT.apagar === d.id ? '<button type="button" class="btn btn-ghost pb-b" style="color:var(--urgente)" data-mnt="apagar-ok" data-id="' + escapeHtml(d.id) + '">Confirmar exclusão</button><button type="button" class="btn-text pb-b" data-mnt="apagar-nao">Cancelar</button>' : '<button type="button" class="btn-text pb-b" style="color:var(--urgente)" data-mnt="apagar" data-id="' + escapeHtml(d.id) + '">Excluir</button>') + '</div></div>';
}
function mnCorpoLista(){
  if (!mnT.ok) return '<div class="saldo-data">Carregando…</div>';
  if (mnT.erro) return '<div class="pb-aviso">Não consegui carregar as minutas: ' + escapeHtml(mnT.erro) + '</div>';
  var l = mnFiltrados();
  if (!mnT.docs.length) return '<div class="mnt-vazio"><b>Nenhuma minuta ainda.</b><span>Toque em “Nova minuta” e escolha o modelo. Para um cliente novo, cadastre-o na própria tela da minuta.</span></div>';
  if (!mnDaSub(mnT.sub).length) return '<div class="mnt-vazio"><b>' + (mnT.sub === 'arquivadas' ? 'Nenhuma minuta arquivada.' : 'Nenhuma minuta ativa.') + '</b><span>' + (mnT.sub === 'arquivadas' ? 'Toque em “Arquivar” num cartão da aba Ativas: ele sai da lista principal e fica guardado aqui.' : 'Todas as minutas estão arquivadas. Veja na aba Arquivadas ou toque em “Nova minuta”.') + '</span></div>';
  if (!l.length) return '<div class="saldo-data">Nenhuma minuta com esse filtro.</div>';
  return '<div class="mnt-lista">' + mnComCache(function(){ return l.slice(0, mnT.limite).map(mnCartaoHtml).join(''); }) + '</div>' + (l.length > mnT.limite ? '<div class="pb-acts"><button type="button" class="btn btn-ghost" data-mnt="mais">Mostrar mais (' + (l.length - mnT.limite) + ')</button></div>' : '');
}
/* um único botão "Filtro" no lugar das pílulas: abre a lista de modelos (com a quantidade de cada um) e mostra o modelo escolhido */
function mnFiltroHtml(cont){
  var itens = [['todos', 'Todas']].concat(QL_MODELOS.map(function(m){ return [m.id, m.t]; }));
  var atual = itens.filter(function(f){ return f[0] === mnT.filtro; })[0] || itens[0], ativo = atual[0] !== 'todos';
  return '<div class="mnt-fil"><button type="button" class="btn btn-ghost mnt-filbtn' + (ativo ? ' on' : '') + '" data-mnt="filtro-menu" aria-haspopup="true" aria-expanded="' + (mnT.menuFiltro ? 'true' : 'false') + '" title="Filtrar por modelo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg><span>' + (ativo ? escapeHtml(atual[1]) : 'Filtro') + '</span></button>' +
    (mnT.menuFiltro ? '<div class="mnt-fmenu" role="menu">' + itens.map(function(f){ return '<button type="button" role="menuitemradio" aria-checked="' + (mnT.filtro === f[0]) + '" class="mnt-fi' + (mnT.filtro === f[0] ? ' on' : '') + '" data-mnt="filtro" data-v="' + f[0] + '"><span>' + escapeHtml(f[1]) + '</span><em>' + cont(f[0]) + '</em></button>'; }).join('') + '</div>' : '') + '</div>';
}
/* faixa da sub-aba Ativas: sugere arquivar as geradas há mais de 90 dias (nunca arquiva sozinho) */
function mnAvisoAntigas(){
  if (mnT.sub !== 'ativas' || !mnT.ok) return '';
  var n = mnAntigas().length; if (!n) return '';
  return '<div class="mnt-sug"><span>' + (n === 1 ? '1 minuta gerada há mais de 90 dias. <b>Arquivar?</b>' : n + ' minutas geradas há mais de 90 dias. <b>Arquivar as ' + n + '?</b>') + '</span><button type="button" class="btn btn-ghost" data-mnt="arquivar-antigas">Arquivar</button></div>';
}
function mnTabRender(){
  var w = qs('mnWrap'); if (!w) return; mnTabCss();
  if (!mnPode()){ w.innerHTML = '<div class="pb-aviso">As minutas são da equipe do escritório.</div>'; return; }
  var cont = function(m){ return mnDaSub(mnT.sub).filter(function(d){ return m === 'todos' || d.modelo === m; }).length; };
  var foco = document.activeElement && document.activeElement.id === 'mnBusca';
  w.innerHTML = '<div class="mnt-wrap"><div class="mnt-h"><div><b>Minutas</b><span>' + mnDaSub(mnT.sub).length + (mnT.sub === 'arquivadas' ? (mnDaSub('arquivadas').length === 1 ? ' arquivada' : ' arquivadas') : (mnDaSub('ativas').length === 1 ? ' ativa' : ' ativas')) + '</span></div><div class="mnt-hb">' + (function(){ var n = 0; try{ var c = cfConferir(); n = c.semCadastro.length + c.divergentes.length; }catch(e){} return n ? '<button type="button" class="btn btn-ghost mnt-conf" data-mnt-conf="1">Conferir contratos (' + n + ')</button>' : ''; })() + '<button type="button" class="btn btn-primary" data-mnt="nova" data-cli="" data-proc="">Nova minuta</button></div></div>' +
    mdBarraHtml([['ativas', 'Ativas (' + mnDaSub('ativas').length + ')'], ['arquivadas', 'Arquivadas (' + mnDaSub('arquivadas').length + ')']], mnT.sub, function(v){ return 'data-mnt="sub" data-v="' + v + '"'; }) + mnAvisoAntigas() +
    '<div class="mnt-barra"><input type="text" id="mnBusca" placeholder="' + (mnT.sub === 'arquivadas' ? 'Buscar nas arquivadas' : 'Buscar por cliente, processo, ação ou modelo') + '" autocomplete="off" value="' + escapeHtml(mnT.q) + '">' + mnFiltroHtml(cont) + '</div>' +
    '<div id="mnCorpo">' + mnCorpoLista() + '</div></div>';
  if (foco){ var b = qs('mnBusca'); if (b){ b.focus(); var n = b.value.length; try{ b.setSelectionRange(n, n); }catch(e){} } }
}
/* seção "Minutas" do perfil do cliente e da ficha do processo (mesmo desenho dos cálculos de atualização) */
function mnSecaoHtml(chave, lista, pre){
  if (!mnPode()) return '';
  var itens = mnComCache(function(){ return lista.slice(0, 6).map(function(d){ return '<div class="cli-item"><div class="t"><span>' + escapeHtml(d.titulo || 'Minuta') + (d.geradoEm ? '' : ' <span class="mnt-rasc">rascunho</span>') + (mnArquivada(d) ? ' <span class="mnt-rasc">arquivada</span>' : '') + '</span><span>' + escapeHtml(mnQuando(d.atualizadoEm || d.criadoEm).slice(0, 10)) + '</span></div><div class="s">' + escapeHtml([d.processo ? 'Proc. ' + d.processo : '', d.f && d.f.acao ? d.f.acao : ''].filter(Boolean).join(' · ')) + (d.processo || (d.f && d.f.acao) ? ' · ' : '') + '<button type="button" class="btn-text" data-mnt="abrir" data-id="' + escapeHtml(d.id) + '">Abrir</button></div>' + mnFinLinha(d) + (typeof dkMinLinha === 'function' ? dkMinLinha(d) : '') + '</div>'; }).join(''); });
  return '<details class="cli-sec" data-sec="minutas-' + chave + '"><summary><span>Minutas' + (mnT.ok ? ' (' + lista.length + ')' : '') + '</span></summary><div class="cli-sec-body"><div class="lc-acts"><button type="button" class="btn btn-primary" data-mnt="nova" data-cli="' + escapeHtml(pre.cid || '') + '" data-proc="' + escapeHtml(pre.processo || '') + '">Gerar minuta</button><button type="button" class="btn btn-ghost" data-mnt="aba">Ver todas</button></div>' +
    (mnT.ok ? (lista.length ? itens + (lista.length > 6 ? '<div class="s" style="color:var(--ink-soft)">e mais ' + (lista.length - 6) + ' na aba Minutas.</div>' : '') : '<div class="s" style="color:var(--ink-soft);font-size:var(--t3);">Nenhuma minuta ainda.</div>') : '<div class="s" style="color:var(--ink-soft);font-size:var(--t3);">Carregando…</div>') + '</div></details>';
}
function mnPerfilHtml(cid){ if (!mnPode()) return ''; mnCarregarSeFalta(); return mnSecaoHtml('cli-' + cid, mnDocsDoCliente(cid), { cid: cid }); }
function mnRefazerSecoes(){
  try{ var pr = qs('mnPrBox'); if (pr && mnT.prNum) pr.innerHTML = mnSecaoHtml('proc', mnDocsDoProcesso(mnT.prNum), { cid: mnT.prCli, processo: mnT.prFmt || mnT.prNum }); }catch(e){}
  try{ if (typeof perfilClienteId !== 'undefined' && perfilClienteId && qs('overlayClientePerfil') && qs('overlayClientePerfil').classList.contains('show')) renderPerfil(); }catch(e){}
}
function mnAposFichaProcesso(){
  try{
    if (!mnPode() || typeof prEd === 'undefined' || !prEd || prEd.novo || !prEd.num) return;
    var corpo = qs('prCorpo'); if (!corpo) return; mnCarregarSeFalta();
    var box = qs('mnPrBox'); if (!box){ box = document.createElement('div'); box.id = 'mnPrBox'; corpo.appendChild(box); }
    mnT.prNum = prEd.num; mnT.prCli = (prEd.ids && prEd.ids[0]) || ''; mnT.prFmt = typeof auFmtCnj === 'function' ? auFmtCnj(prEd.num) : prEd.num;
    box.innerHTML = mnSecaoHtml('proc', mnDocsDoProcesso(prEd.num), { cid: mnT.prCli, processo: mnT.prFmt });
  }catch(e){ console.error('minutas na ficha do processo', e); }
}
function mnAcao(b){
  var a = b.getAttribute('data-mnt'), id = b.getAttribute('data-id') || '';
  if (a === 'nova') mnNova({ cid: b.getAttribute('data-cli') || '', processo: b.getAttribute('data-proc') || '' });
  else if (a === 'abrir'){ var d = mnT.docs.filter(function(x){ return x.id === id; })[0]; if (d) mnNova({ doc: d }); }
  else if (a === 'aba'){ try{ fecharPerfil(); }catch(e){} try{ qs('overlayPr').classList.remove('show'); }catch(e){} setActiveTab('minutas'); }
  else if (a === 'filtro-menu'){ mnT.menuFiltro = !mnT.menuFiltro; mnTabRender(); }
  else if (a === 'filtro'){ mnT.filtro = b.getAttribute('data-v'); mnT.menuFiltro = false; mnT.limite = 12; mnTabRender(); }
  else if (a === 'mais'){ mnT.limite += 12; mnTabRender(); }
  else if (a === 'sub'){ mnT.sub = b.getAttribute('data-v') === 'arquivadas' ? 'arquivadas' : 'ativas'; mnT.q = ''; mnT.filtro = 'todos'; mnT.menuFiltro = false; mnT.limite = 12; mnT.apagar = ''; mnTabRender(); }
  else if (a === 'arquivar') mnArquivar([id], new Date().toISOString());
  else if (a === 'desarquivar') mnArquivar([id], '');
  else if (a === 'arquivar-antigas') mnArquivar(mnAntigas().map(function(d){ return d.id; }), new Date().toISOString());
  else if (a === 'lancar') mnAbrirDoc(id, true);
  else if (a === 'apagar'){ mnT.apagar = id; mnTabRender(); }
  else if (a === 'apagar-nao'){ mnT.apagar = ''; mnTabRender(); }
  else if (a === 'apagar-ok'){ mnT.apagar = ''; pbApi('/api/db/minutas/' + encodeURIComponent(id), 'DELETE').then(function(){ mnT.docs = mnT.docs.filter(function(x){ return x.id !== id; }); mnTabRender(); mnRefazerSecoes(); toast('Minuta excluída.'); }).catch(function(e){ toast('Não consegui excluir: ' + e.message); mnTabRender(); }); }
}
function mnTabCss(){
  if (qs('mnTabCss')) return;
  var st = document.createElement('style'); st.id = 'mnTabCss';
  st.textContent = '.mnt-wrap{width:100%;box-sizing:border-box;padding:4px 0 90px}.mnt-h{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:6px 0 10px}.mnt-h div{display:flex;flex-direction:column}.mnt-h b{font-size:var(--t5,18px)}.mnt-h span{font-size:var(--t2);color:var(--ink-soft)}' +
    '.mnt-barra input{width:100%;box-sizing:border-box;min-height:42px;border:1px solid var(--border);border-radius:12px;padding:8px 12px;font:inherit;background:var(--surface);color:var(--ink)}.mnt-barra{display:flex;gap:8px;align-items:center;margin-bottom:10px}.mnt-barra input{flex:1 1 auto;min-width:0;width:auto}.mnt-fil{position:relative;flex:none}.mnt-filbtn{display:inline-flex;align-items:center;gap:6px;min-height:44px;max-width:46vw;white-space:nowrap}.mnt-filbtn span{overflow:hidden;text-overflow:ellipsis}.mnt-filbtn.on{border-color:var(--accent);color:var(--accent)}' +
    '.mnt-fmenu{position:absolute;right:0;top:calc(100% + 6px);z-index:40;min-width:260px;max-width:calc(100vw - 32px);background:var(--surface);border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow);padding:6px;display:flex;flex-direction:column;gap:2px}.mnt-fi{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;padding:8px 12px;border:0;border-radius:10px;background:transparent;color:var(--ink);font:inherit;font-size:var(--t3);text-align:left;cursor:pointer}.mnt-fi em{font-style:normal;color:var(--ink-soft);font-weight:700}.mnt-fi.on{background:var(--surface-2);font-weight:700}' +
    '.mnt-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:10px}.mnt-card{border:1px solid var(--border);border-left:5px solid var(--mnt-cor,#999);border-radius:12px;background:var(--surface);padding:12px 14px;display:flex;flex-direction:column;gap:4px;min-width:0}' +
    '.mnt-hb{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.mnt-conf{border-color:#e3b25a;color:#6b4500;background:#fff7e6}' +
    '.mnt-fin{font-size:var(--t2);font-weight:700;margin:2px 0}.mnt-fin.ok{color:#1F8A4C}.mnt-fin.sem{color:#8a5a00}' +
    '.mnt-t{display:flex;gap:8px;align-items:center}.mnt-p{font-weight:600}.mnt-s{font-size:var(--t2);color:var(--ink-soft);overflow-wrap:anywhere}.mnt-b{display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap}.mnt-rasc{font-size:var(--t1);font-weight:700;background:#fdf1d8;color:#8a5a00;border-radius:8px;padding:1px 7px}' +
    '.mnt-sug{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;border:1px solid #e3b25a;border-left:4px solid #CB863F;border-radius:12px;background:var(--surface);padding:10px 12px;margin:0 0 10px}.mnt-sug span{flex:1 1 220px;min-width:0}' +
    '.mnt-vazio{display:flex;flex-direction:column;gap:4px;border:1px dashed var(--border);border-radius:12px;padding:18px;color:var(--ink-soft)}.mnt-vazio b{color:var(--ink)}';
  document.head.appendChild(st);
}
(function(){
  document.addEventListener('click', function(e){ if (mnT.menuFiltro && !(e.target.closest && e.target.closest('.mnt-fil'))){ mnT.menuFiltro = false; mnTabRender(); } }, true);
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && mnT.menuFiltro){ mnT.menuFiltro = false; mnTabRender(); } });
  document.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('[data-mnt]') : null; if (!b || b.disabled) return;
    e.preventDefault(); mnAcao(b);
  });
  document.addEventListener('input', function(e){
    var t = e.target; if (!t || t.id !== 'mnBusca') return;
    mnT.q = t.value.trim(); mnT.limite = 12; var c = qs('mnCorpo'); if (c) c.innerHTML = mnCorpoLista();
  });
  /* a ficha do processo ganha a seção Minutas (depois de cada desenho, como os cálculos de atualização) */
  if (typeof prDesenhar === 'function'){ var o = prDesenhar; prDesenhar = function(){ var r = o.apply(this, arguments); mnAposFichaProcesso(); return r; }; }
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { mnT: function(){ return mnT; }, mnTabAbrir: mnTabAbrir, mnCarregarDocs: mnCarregarDocs });
})();

/* ---------- Fase G: conferência dos contratos de honorários ----------
   (1) contrato gerado sem honorários cadastrados; (2) contrato e honorários cadastrados com valores diferentes; (3) Iniciais com honorário fixo criadas depois que o escritório começou a usar as Minutas e
   que não têm contrato no sistema (só para conferir: não entra no aviso da Central, porque contratos feitos fora do app são normais). */
function cfConferir(){
  var r = { semCadastro: [], divergentes: [], semContrato: [] };
  if (!mnPode() || !mnT.ok) return r;
  var contratos = mnT.docs.filter(function(d){ return d.modelo === 'contrato'; }), ligados = {};
  contratos.forEach(function(d){
    var caso = mnCasoDaMinuta(d.id, d.casoId);
    if (!caso){ r.semCadastro.push(d); return; }
    ligados[caso.id] = 1;
    var dv = mnHonDiverge(d.f, caso);
    if (dv) r.divergentes.push({ d: d, caso: caso, meu: dv.meu, cad: dv.cad });
  });
  var corte = mnT.docs.map(function(d){ return String(d.criadoEm || ''); }).filter(Boolean).sort()[0] || '';
  if (corte) casos.forEach(function(c){
    if (c.doProcesso || c.arquivado || c.concluido || ligados[c.id]) return;
    var m = c.modalidadeHonorario || 'fixo'; if (m === 'sem_honorarios' || m === 'aguardando_murilo') return;
    if (!(Number(c.valorHonorarios) > 0 || Number(c.percentualExito) > 0 || Number(c.valorExitoFixo) > 0 || (m === 'desfecho' && c.variavel))) return;
    if (String(c.criadoEm || '') < corte) return;
    r.semContrato.push(c);
  });
  return r;
}
function cfAtencao(){
  if (!mnPode()) return [];
  if (!mnT.ok){ try{ mnCarregarSeFalta(); }catch(e){} return []; }
  var r = cfConferir(); if (!r.semCadastro.length && !r.divergentes.length) return [];
  return [{ sem: r.semCadastro.length, dif: r.divergentes.length }];
}
function cfCentralChip(x){
  var p = []; if (x.sem) p.push(x.sem + (x.sem === 1 ? ' contrato sem honorários cadastrados' : ' contratos sem honorários cadastrados')); if (x.dif) p.push(x.dif + (x.dif === 1 ? ' com valores diferentes dos honorários' : ' com valores diferentes dos honorários'));
  return '<div class="stall-chip cf-central" data-mnt-conf="1">' + upData(todayISO(), '') + '<div class="up-top"><span>Conferência dos contratos de honorários <span class="est est-breve">Minutas</span></span></div><div class="up-when">' + escapeHtml(p.join(' · ')) + ' · toque para conferir</div></div>';
}
function cfLinhaHtml(titulo, sub, botoes){ return '<div class="esq-card" style="flex-wrap:wrap"><div style="min-width:0"><b>' + titulo + '</b><small>' + sub + '</small></div><div style="display:flex;gap:6px;flex-wrap:wrap;flex-shrink:0">' + botoes + '</div></div>'; }
function cfSheetHtml(){
  var r = cfConferir(), e = escapeHtml, h = '';
  var nome = function(d){ return e([d.clienteNome].concat(d.outrosNomes || []).filter(Boolean).join(' e ') || 'sem cliente'); };
  var bloco = function(tit, expl, n, itens){ return '<div class="f-sec"><div class="f-sec-t">' + tit + ' (' + n + ')</div><div class="saldo-data" style="margin-bottom:8px">' + expl + '</div>' + (n ? itens : '<div class="mn-ok">Tudo certo aqui.</div>') + '</div>'; };
  h += bloco('Contratos sem honorários cadastrados', 'O contrato foi gerado, mas os honorários não estão na ficha do cliente: não entram no “a receber”.', r.semCadastro.length, r.semCadastro.map(function(d){ var t = mnResumoForm(d.f), tem = (mnModal(d.f) !== 'fixo') || qlDinheiro((d.f || {}).total) > 0; return cfLinhaHtml(nome(d), e((d.f && d.f.acao) || 'Contrato de honorários') + (tem ? ' · ' + e(t) : ''), '<button type="button" class="btn btn-primary pb-b" data-cf="cadastrar" data-id="' + e(d.id) + '">Cadastrar honorários</button><button type="button" class="btn btn-ghost pb-b" data-cf="abrir" data-id="' + e(d.id) + '">Abrir minuta</button>'); }).join(''));
  h += bloco('Contratos com valores diferentes dos honorários', 'O valor ou o número de parcelas do contrato não bate com os honorários cadastrados. Abra a minuta e escolha qual vale.', r.divergentes.length, r.divergentes.map(function(x){ return cfLinhaHtml(nome(x.d), e((x.d.f && x.d.f.acao) || 'Contrato') + '<br>Contrato: ' + e(x.meu) + ' · Cadastrado: ' + e(x.cad), '<button type="button" class="btn btn-primary pb-b" data-cf="abrir" data-id="' + e(x.d.id) + '">Resolver na minuta</button>'); }).join(''));
  h += bloco('Iniciais com honorários sem contrato no sistema', 'Só para conferir (não entra no aviso da Central): Iniciais criadas depois que as Minutas começaram a ser usadas e que não têm contrato gerado aqui.', r.semContrato.length, r.semContrato.map(function(c){ return cfLinhaHtml(e(c.cliente || 'Sem nome'), e(c.nomeAcao || 'Inicial') + ' · ' + e(mnResumoCaso(c)), '<button type="button" class="btn btn-ghost pb-b" data-cf="contrato" data-id="' + e(c.id) + '">Gerar contrato</button><button type="button" class="btn btn-ghost pb-b" data-cf="inicial" data-id="' + e(c.id) + '">Abrir Inicial</button>'); }).join(''));
  return h + '<div class="f-rod-in"><button type="button" class="btn btn-primary" data-sg="fechar">Fechar</button></div>';
}
function cfAbrir(){
  if (!mnPode()) return;
  var ov = sgMontar('overlayMnConf', 'Conferência dos contratos'), corpo = qs('overlayMnConfC');
  if (!ov.getAttribute('data-cf')){
    ov.setAttribute('data-cf', '1');
    ov.addEventListener('click', function(ev){
      var b = ev.target.closest ? ev.target.closest('[data-cf]') : null; if (!b) return;
      var a = b.getAttribute('data-cf'), id = b.getAttribute('data-id'); ov.classList.remove('show');
      if (a === 'cadastrar') mnAbrirDoc(id, true);
      else if (a === 'abrir') mnAbrirDoc(id, false);
      else if (a === 'contrato') mnNova({ casoId: id, modelo: 'contrato' });
      else if (a === 'inicial'){ try{ if (activeTab !== 'peticoes') setActiveTab('peticoes'); }catch(e){} abrirEdicao(id); }
    });
  }
  if (corpo) corpo.innerHTML = cfSheetHtml();
  ov.classList.add('show');
}
document.addEventListener('click', function(ev){ var b = ev.target.closest ? ev.target.closest('[data-mnt-conf]') : null; if (b){ ev.preventDefault(); cfAbrir(); } });
