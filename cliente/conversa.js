/* CONVERSA: dentro de um item (botão "Conversa" no cartão do Próximo passo e da Revisão) e na aba CONVERSAS (lista de todas as minhas conversas + a conversa ao lado). Uma conversa por item (id "passo-<id>" ou "rev-<casoId>").
   Quem vê: o proprietário, quem participa e o advogado do processo; a estagiária só as suas. Qualquer participante pode chamar outra pessoa.
   Mensagens só pelo servidor (POST /api/conversa/msg): ele carimba autor e hora e avisa os outros no celular. Coleção `conversas` (leitura em /api/db/conversas).
   Mensagem nova para mim = escrita por outra pessoa depois do meu "lido até". Número no botão, ponto vermelho no cartão e número no menu (mensagens não lidas). Não aparece na Central de atenção (decisão de 8/12). Prefixo cv. */
var cvS = { docs: [], ok: false, aberta: null, pessoas: null, chamando: false, envio: false, rasc: '', timer: null, modo: 'overlay', q: '', filtro: 'todas' };

function cvEu(){ var e = (typeof ppEu === 'function' ? ppEu() : {}) || {}; return { id: e.id || (e.papel === 'proprietario' ? 'dono' : ''), papel: e.papel || '', nome: e.nome || '' }; }
function cvId(tipo, ref){ return tipo + '-' + ref; }
function cvDoc(tipo, ref){ var id = cvId(tipo, ref); for (var i = 0; i < cvS.docs.length; i++) if (cvS.docs[i].id === id) return cvS.docs[i]; return null; }
function cvNovasDe(d){
  var eu = cvEu(); if (!d || !eu.id) return 0;
  var lido = (d.lido && d.lido[eu.id]) || '';
  return (d.msgs || []).filter(function(m){ return !m.sis && m.de !== eu.id && String(m.em) > lido; }).length;
}
function cvConversasNovasN(){ return cvS.docs.filter(function(d){ return cvNovasDe(d) > 0; }).length; }
function cvMsgsNovasN(){ var n = 0; cvS.docs.forEach(function(d){ n += cvNovasDe(d); }); return n; }
/* número vermelho no menu: mensagens ainda não lidas (conta mensagens, não conversas) */
function cvBadge(){ var e = qs('menuNConversas'); if (!e) return; var n = cvMsgsNovasN(); e.textContent = n > 99 ? '99+' : (n > 0 ? String(n) : ''); e.className = 'dr-n' + (n > 0 ? ' red' : ''); }
/* o lugar onde a conversa está desenhada agora: a folha (botão Conversa) ou o painel da aba Conversas */
function cvRaiz(){ return cvS.modo === 'aba' ? qs('cvPainel') : qs('overlayCvC'); }
function cvEl(id){ var r = cvRaiz(); return r ? r.querySelector('#' + id) : null; }
function cvVisivel(){
  if (cvS.modo === 'aba') return typeof activeTab !== 'undefined' && activeTab === 'conversas' && !!qs('cvPainel');
  var ov = qs('overlayCv'); return !!(ov && ov.classList.contains('show'));
}
function cvQuando(iso){ var d = new Date(iso); if (isNaN(d)) return ''; var p = function(n){ return ('0' + n).slice(-2); }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
function cvPrim(n){ return String(n || '').trim().split(/\s+/)[0] || ''; }
function cvPoe(c){ var ok = false; cvS.docs = cvS.docs.map(function(d){ if (d.id === c.id){ ok = true; return c; } return d; }); if (!ok) cvS.docs.push(c); }

function cvCarregar(){
  if (!window.__SERVIDOR){ cvS.ok = true; return Promise.resolve(); }
  return (window.__horusListarTudo ? window.__horusListarTudo('conversas') : pbApi('/api/db/conversas')).then(function(r){
    cvS.docs = (r.docs || []).map(function(d){ var x = d.data || {}; x.id = d.id; return x; }); cvS.ok = true; cvAtualizar();
  }).catch(function(){ cvS.ok = true; });
}
function cvIniciar(){
  if (!window.__SERVIDOR || cvS.timer) return;
  cvS.timer = setInterval(function(){ if (!document.hidden) cvCarregar(); }, 60000);
  cvCarregar();
}
/* depois de carregar ou escrever: atualiza o que mostra o número (abas, Central de atenção e a própria conversa aberta) */
function cvAtualizar(){
  try{ if (typeof ppAtualizar === 'function') ppAtualizar(); }catch(e){}
  try{ if (typeof rwAtualizar === 'function') rwAtualizar(); }catch(e){}
  cvBadge(); cvTabLista();
  if (cvS.aberta){   /* conversa aberta: só a lista de mensagens muda (o que a pessoa está digitando não é mexido) */
    var ms = cvEl('cvMsgs'), d = cvDoc(cvS.aberta.tipo, cvS.aberta.ref);
    if (cvVisivel() && !cvS.envio && ms && d){ var fim = ms.scrollTop + ms.clientHeight >= ms.scrollHeight - 30; ms.innerHTML = cvMsgsHtml(d); if (fim) ms.scrollTop = ms.scrollHeight; cvMarcarLido(); }
  }
}

/* botão que vai dentro do cartão do passo ou da revisão */
function cvBotao(tipo, ref, titulo){
  var d = cvDoc(tipo, ref), n = d ? (d.msgs || []).filter(function(m){ return !m.sis; }).length : 0, nv = cvNovasDe(d);
  return '<button type="button" class="btn cv-bt' + (nv ? ' cv-tem-nova' : '') + '" data-cv="abrir" data-t="' + escapeHtml(tipo) + '" data-r="' + escapeHtml(ref) + '" data-ti="' + escapeHtml(titulo || '') + '">Conversa' + (n ? ' · ' + n : '') + (nv ? ' <span class="cv-pt" aria-label="mensagem nova">' + nv + ' nova' + (nv > 1 ? 's' : '') + '</span>' : '') + '</button>';
}

function cvAbrir(tipo, ref, titulo){
  cvCss();
  cvS.modo = 'overlay'; cvS.aberta = { tipo: tipo, ref: ref, titulo: titulo || '' }; cvS.chamando = false; cvS.rasc = '';
  var ov = sgMontar('overlayCv', 'Conversa'); ov.classList.add('show');
  cvDesenhar(); cvMarcarLido();
}
function cvMarcarLido(){
  var a = cvS.aberta; if (!a) return; var d = cvDoc(a.tipo, a.ref); if (!d || !cvNovasDe(d)) return;
  pbApi('/api/conversa/lido', 'POST', { id: d.id }).then(function(r){ if (r && r.conversa){ cvPoe(r.conversa); cvAtualizarSemRedesenhar(); } }).catch(function(){});
}
function cvAtualizarSemRedesenhar(){
  try{ if (typeof ppBadge === 'function') ppBadge(); }catch(e){}
  try{ if (typeof rwBadge === 'function') rwBadge(); }catch(e){}
  cvBadge(); cvTabLista();
  try{ if (typeof activeTab !== 'undefined'){ if (activeTab === 'passos' && typeof ppRender === 'function') ppRender(); if (activeTab === 'revisoes' && typeof rwRender === 'function') rwRender(); } }catch(e){}
}
function cvDesenhar(){
  var a = cvS.aberta, c = cvRaiz(); if (!a || !c) return;
  var d = cvDoc(a.tipo, a.ref), eu = cvEu(), tit = (d && d.titulo) || a.titulo || 'Conversa';
  var gente = d ? (d.participantes || []) : [], aba = cvS.modo === 'aba';
  var h = '<div class="cv-wrap">' + (aba ? '<div class="cv-topo"><button type="button" class="btn cv-volta" data-cv="voltar">‹ Conversas</button><button type="button" class="btn cv-item" data-cv="item">' + (a.tipo === 'rev' ? 'Abrir a revisão' : 'Abrir o passo') + '</button></div>' : '') + '<div class="cv-tit">' + (aba ? '<span class="cv-tp">' + escapeHtml(cvTipoRot(a.tipo)) + '</span> ' : '') + escapeHtml(tit) + '</div>';
  if (d) h += '<div class="cv-gente"><span class="cv-gl">Na conversa:</span>' + gente.map(function(p){ return '<span class="cv-pe">' + escapeHtml(cvPrim(p.nome) || 'Equipe') + '</span>'; }).join('') + '<button type="button" class="cv-chamar" data-cv="chamar">＋ Chamar alguém</button></div>';
  if (cvS.chamando) h += cvPickHtml(d);
  h += '<div class="cv-msgs" id="cvMsgs">' + cvMsgsHtml(d);
  h += '</div><div class="cv-env"><textarea id="cvTexto" rows="2" maxlength="2000" placeholder="Escreva a sua mensagem">' + escapeHtml(cvS.rasc || '') + '</textarea>' +
    '<button type="button" class="btn btn-primary" data-cv="enviar"' + (cvS.envio ? ' disabled' : '') + '>' + (cvS.envio ? 'Enviando…' : 'Enviar') + '</button></div></div>';
  c.innerHTML = h;
  var m = cvEl('cvMsgs'); if (m) m.scrollTop = m.scrollHeight;
}
function cvMsgsHtml(d){
  var eu = cvEu();
  if (!d || !(d.msgs || []).length) return '<div class="cv-vazio">Nenhuma mensagem ainda. Escreva abaixo; quem confere este item recebe o aviso no celular.' + (d ? '' : ' Depois da primeira mensagem você pode chamar mais alguém.') + '</div>';
  return d.msgs.map(function(m){
    if (m.sis) return '<div class="cv-sis">' + escapeHtml(m.txt) + '</div>';
    var meu = m.de === eu.id;
    return '<div class="cv-m' + (meu ? ' cv-meu' : '') + '"><div class="cv-mq">' + escapeHtml(meu ? 'Você' : cvPrim(m.nome)) + ' · ' + escapeHtml(cvQuando(m.em)) + '</div><div class="cv-mt">' + escapeHtml(m.txt) + '</div></div>';
  }).join('');
}
function cvPickHtml(d){
  if (!cvS.pessoas) return '<div class="cv-pick"><div class="cv-vazio">Procurando a equipe…</div></div>';
  var ja = {}; (d.participantes || []).forEach(function(p){ ja[p.id] = 1; });
  var l = cvS.pessoas.filter(function(p){ return !ja[p.id]; });
  var rot = { proprietario: 'proprietário', advogado: 'advogado(a)', estagiario: 'estagiário(a)' };
  return '<div class="cv-pick">' + (l.length ? l.map(function(p){ return '<button type="button" class="cv-pi" data-cv="add" data-u="' + escapeHtml(p.id) + '"><b>' + escapeHtml(p.nome) + '</b><span>' + escapeHtml(rot[p.papel] || '') + '</span></button>'; }).join('') : '<div class="cv-vazio">Todos da equipe já estão na conversa.</div>') + '</div>';
}
function cvChamar(){
  cvS.chamando = !cvS.chamando; var ta = cvEl('cvTexto'); if (ta) cvS.rasc = ta.value;
  if (cvS.chamando && !cvS.pessoas){ pbApi('/api/conversa/pessoas').then(function(r){ cvS.pessoas = r.pessoas || []; cvDesenhar(); }).catch(function(){ cvS.chamando = false; toast('Não consegui ver a equipe agora.'); cvDesenhar(); }); }
  cvDesenhar();
}
function cvAdd(uid){
  var a = cvS.aberta, d = a && cvDoc(a.tipo, a.ref); if (!d) return;
  pbApi('/api/conversa/add', 'POST', { id: d.id, uid: uid }).then(function(r){ cvS.chamando = false; if (r && r.conversa) cvPoe(r.conversa); cvDesenhar(); toast('Pessoa chamada para a conversa.'); }).catch(function(e){ toast('Não consegui chamar: ' + e.message); });
}
function cvEnviar(){
  var a = cvS.aberta, ta = cvEl('cvTexto'); if (!a || cvS.envio) return;
  var txt = ta ? ta.value.trim() : ''; if (!txt){ toast('Escreva a mensagem.'); return; }
  cvS.envio = true; cvS.rasc = txt; cvDesenhar();
  pbApi('/api/conversa/msg', 'POST', { tipo: a.tipo, ref: a.ref, txt: txt }).then(function(r){
    cvS.envio = false; cvS.rasc = ''; if (r && r.conversa) cvPoe(r.conversa); cvDesenhar(); cvAtualizarSemRedesenhar();
  }).catch(function(e){ cvS.envio = false; cvDesenhar(); toast('Não enviei: ' + e.message); });
}
document.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-cv]') : null; if (!b) return;
  var a = b.getAttribute('data-cv');
  if (a === 'abrir') cvAbrir(b.getAttribute('data-t'), b.getAttribute('data-r'), b.getAttribute('data-ti') || '');
  else if (a === 'enviar') cvEnviar();
  else if (a === 'chamar') cvChamar();
  else if (a === 'add') cvAdd(b.getAttribute('data-u'));
});
function cvCss(){
  if (qs('cvCss')) return;
  var st = document.createElement('style'); st.id = 'cvCss';
  st.textContent = '.cv-wrap{display:flex;flex-direction:column;gap:10px}.cv-tit{font-weight:700;overflow-wrap:anywhere}.cv-gente{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.cv-gl{font-size:var(--t2);color:var(--ink-soft)}' +
    '.cv-pe{border:1px solid var(--border);border-radius:999px;padding:3px 10px;font-size:var(--t2)}.cv-chamar{border:1.5px dashed var(--border);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:var(--t2);padding:4px 12px;min-height:36px;cursor:pointer}' +
    '.cv-msgs{display:flex;flex-direction:column;gap:8px;max-height:46vh;min-height:90px;overflow:auto;padding:4px 2px}.cv-m{align-self:flex-start;max-width:88%;border:1px solid var(--border);border-radius:14px;padding:8px 12px;background:var(--surface)}' +
    '.cv-m.cv-meu{align-self:flex-end;border-color:#CB863F;background:rgba(203,134,63,.12)}.cv-mq{font-size:var(--t1);color:var(--ink-soft);margin-bottom:2px}.cv-mt{white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.cv-sis{align-self:center;text-align:center;font-size:var(--t1);color:var(--ink-soft)}.cv-vazio{border:1px dashed var(--border);border-radius:12px;padding:14px;color:var(--ink-soft);font-size:var(--t2)}' +
    '.cv-env{display:flex;flex-direction:column;gap:8px}.cv-env textarea{width:100%;box-sizing:border-box;min-height:64px;border:1px solid var(--border);border-radius:12px;padding:8px 12px;font:inherit;background:transparent;color:inherit;resize:vertical}.cv-env .btn{min-height:44px}' +
    '.cv-pick{display:flex;flex-direction:column;gap:6px;max-height:30vh;overflow:auto}.cv-pi{display:flex;flex-direction:column;align-items:flex-start;text-align:left;border:1px solid var(--border);border-radius:10px;background:transparent;color:inherit;font:inherit;padding:8px 12px;min-height:44px;cursor:pointer}.cv-pi span{font-size:var(--t1);color:var(--ink-soft)}' +
    '.cvt-barra{display:flex;flex-direction:column;gap:10px}.cvt-busca{width:100%;box-sizing:border-box;min-height:44px;border:1px solid var(--border);border-radius:12px;padding:8px 14px;font:inherit;background:var(--surface);color:inherit}' +
    '.cvt-chips{display:flex;gap:8px;flex-wrap:wrap}.cvt-chip{border:1px solid var(--border);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:var(--t2);padding:6px 14px;min-height:40px;cursor:pointer}.cvt-chip.on{background:var(--ink,#111);color:var(--bg,#fff);border-color:var(--ink,#111)}' +
    '.cvt-grid{display:grid;grid-template-columns:minmax(280px,380px) 1fr;gap:16px;align-items:start}.cvt-lista{display:flex;flex-direction:column;gap:8px}.cvt-painel{border:1px solid var(--border);border-radius:16px;padding:14px;min-height:240px;background:var(--surface)}' +
    '.cvt-li{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;border:1px solid var(--border);border-radius:14px;background:var(--surface);color:inherit;font:inherit;padding:10px 14px;min-height:44px;cursor:pointer;width:100%}' +
    '.cvt-li.cvt-nova{border-color:#c0392b}.cvt-li.cvt-sel{outline:2px solid #CB863F}.cvt-l1{display:flex;align-items:center;gap:8px;width:100%;font-size:var(--t1);color:var(--ink-soft)}.cvt-qd{margin-left:auto}.cvt-l1 .cv-pt{margin-left:0}' +
    '.cvt-ti{font-weight:700;overflow-wrap:anywhere}.cvt-pr{font-size:var(--t2);color:var(--ink-soft);overflow-wrap:anywhere}.cv-tp{font-size:var(--t1);font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#8a5a0e}' +
    '.cv-topo{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap}.cv-volta{display:none}.cvt-painel .cv-msgs{max-height:52vh}' +
    '@media (max-width:899px){.cvt-grid{display:block}.cvt-grid.sel .cvt-lista{display:none}.cvt-grid:not(.sel) .cvt-painel{display:none}.cv-volta{display:inline-flex}.cvt-painel .cv-msgs{max-height:48vh}}' +
    '.cv-bt.cv-tem-nova{border-color:#c0392b}.cv-pt{display:inline-block;margin-left:6px;border-radius:999px;background:#c0392b;color:#fff;font-size:var(--t1);font-weight:700;padding:1px 8px}';
  document.head.appendChild(st);
}
/* ---------- aba CONVERSAS: lista de todas as minhas conversas + a conversa ao lado ---------- */
function cvTipoRot(t){ return t === 'rev' ? 'Revisão' : (t === 'passo' ? 'Próximo passo' : 'Conversa'); }
function cvNorm(t){ return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function cvUlt(d){ var m = (d.msgs || []).filter(function(x){ return !x.sis; }); return m.length ? m[m.length - 1] : null; }
function cvOrdem(a, b){
  var na = cvNovasDe(a) > 0 ? 1 : 0, nb = cvNovasDe(b) > 0 ? 1 : 0; if (na !== nb) return nb - na;
  var ua = cvUlt(a), ub = cvUlt(b); return String(ub ? ub.em : '').localeCompare(String(ua ? ua.em : ''));
}
function cvListaFiltrada(){
  var q = cvNorm(cvS.q).trim();
  return cvS.docs.filter(function(d){
    if (!(d.msgs || []).length) return false;
    if (cvS.filtro === 'novas' && !cvNovasDe(d)) return false;
    if (!q) return true;
    return cvNorm((d.titulo || '') + ' ' + (d.participantes || []).map(function(p){ return p.nome; }).join(' ') + ' ' + d.msgs.map(function(m){ return m.txt; }).join(' ')).indexOf(q) >= 0;
  }).sort(cvOrdem);
}
function cvLinhaHtml(d){
  var eu = cvEu(), u = cvUlt(d), nv = cvNovasDe(d), sel = cvS.aberta && cvS.aberta.tipo === d.tipo && cvS.aberta.ref === d.ref;
  return '<button type="button" class="cvt-li' + (nv ? ' cvt-nova' : '') + (sel ? ' cvt-sel' : '') + '" data-cv="sel" data-id="' + escapeHtml(d.id) + '">' +
    '<span class="cvt-l1"><span class="cv-tp">' + escapeHtml(cvTipoRot(d.tipo)) + '</span>' + (u ? '<span class="cvt-qd">' + escapeHtml(cvQuando(u.em)) + '</span>' : '') + (nv ? '<span class="cv-pt">' + nv + '</span>' : '') + '</span>' +
    '<span class="cvt-ti">' + escapeHtml(d.titulo || 'Conversa') + '</span>' +
    (u ? '<span class="cvt-pr">' + escapeHtml(u.de === eu.id ? 'Você' : cvPrim(u.nome)) + ': ' + escapeHtml(String(u.txt || '').slice(0, 90)) + '</span>' : '') + '</button>';
}
function cvListaHtml(){
  if (!cvS.ok) return '<div class="cv-vazio">Carregando as conversas…</div>';
  var l = cvListaFiltrada();
  if (!l.length) return '<div class="cv-vazio">' + (cvS.q || cvS.filtro === 'novas' ? 'Nenhuma conversa encontrada.' : 'Nenhuma conversa ainda. Ela nasce dentro de um Próximo passo ou de uma Revisão, no botão “Conversa” do cartão.') + '</div>';
  return l.map(cvLinhaHtml).join('');
}
/* só a lista é redesenhada nas atualizações (a busca digitada e a mensagem em escrita não são mexidas) */
function cvTabLista(){
  if (typeof activeTab === 'undefined' || activeTab !== 'conversas') return;
  var el = qs('cvtLista'); if (el) el.innerHTML = cvListaHtml();
  var ch = qs('cvtChipN'); if (ch){ var n = cvConversasNovasN(); ch.textContent = n ? ' (' + n + ')' : ''; }
}
function cvTabRender(){
  var w = qs('cvWrap'); if (!w) return; cvCss();
  var n = cvConversasNovasN();
  w.innerHTML = '<div class="cvt-barra"><input type="search" id="cvtBusca" class="cvt-busca" placeholder="Buscar por cliente, processo ou texto" autocomplete="off" value="' + escapeHtml(cvS.q) + '"><div class="cvt-chips">' +
    '<button type="button" class="cvt-chip' + (cvS.filtro === 'todas' ? ' on' : '') + '" data-cv="filtro" data-v="todas">Todas</button>' +
    '<button type="button" class="cvt-chip' + (cvS.filtro === 'novas' ? ' on' : '') + '" data-cv="filtro" data-v="novas">Com mensagem nova<span id="cvtChipN">' + (n ? ' (' + n + ')' : '') + '</span></button></div></div>' +
    '<div class="cvt-grid' + (cvS.aberta ? ' sel' : '') + '" id="cvtGrid"><div class="cvt-lista" id="cvtLista">' + cvListaHtml() + '</div><div class="cvt-painel" id="cvPainel"></div></div>';
  if (cvS.aberta) cvDesenhar(); else cvPainelVazio();
}
function cvPainelVazio(){ var p = qs('cvPainel'); if (p) p.innerHTML = '<div class="cv-vazio cvt-escolha">Escolha uma conversa na lista para ler e responder.</div>'; }
function cvTabAbrir(){
  cvCss(); cvS.modo = 'aba'; if (cvS.aberta && cvS.aberta.__aba !== true) cvS.aberta = null;
  cvTabRender(); cvBadge(); cvCarregar();
}
function cvTabSair(){
  if (cvS.modo === 'aba'){ cvS.aberta = null; var p = qs('cvPainel'); if (p) p.innerHTML = ''; }
}
function cvSelecionar(id){
  var d = cvS.docs.filter(function(x){ return x.id === id; })[0]; if (!d) return;
  cvS.modo = 'aba'; cvS.aberta = { tipo: d.tipo, ref: d.ref, titulo: d.titulo || '', __aba: true }; cvS.chamando = false; cvS.rasc = '';
  var g = qs('cvtGrid'); if (g) g.classList.add('sel');
  cvTabLista(); cvDesenhar(); cvMarcarLido();
}
/* vai para a aba Conversas já aberta numa conversa (usado pelo "Ampliar" do botão flutuante) */
function cvIrPara(tipo, ref){
  var id = cvId(tipo, ref); cvS.aberta = null;
  if (typeof setActiveTab === 'function') setActiveTab('conversas');
  cvCarregar().then(function(){ cvSelecionar(id); });
}
document.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-cv]') : null; if (!b) return;
  var a = b.getAttribute('data-cv');
  if (a === 'sel') cvSelecionar(b.getAttribute('data-id'));
  else if (a === 'voltar'){ cvS.aberta = null; var g = qs('cvtGrid'); if (g) g.classList.remove('sel'); cvPainelVazio(); cvTabLista(); }
  else if (a === 'item'){ var t = cvS.aberta && cvS.aberta.tipo; if (typeof setActiveTab === 'function') setActiveTab(t === 'rev' ? 'revisoes' : 'passos'); }
  else if (a === 'filtro'){ cvS.filtro = b.getAttribute('data-v') || 'todas'; cvTabRender(); }
});
document.addEventListener('input', function(e){ if (e.target && e.target.id === 'cvtBusca'){ cvS.q = e.target.value; var el = qs('cvtLista'); if (el) el.innerHTML = cvListaHtml(); } });
window.cvTeste = { novas: cvConversasNovasN, msgs: cvMsgsNovasN, doc: cvDoc };
