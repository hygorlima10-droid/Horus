/* CONVERSA: botão flutuante 💬 (folha compacta com "Ampliar"), dentro de um item (botão "Conversa" no cartão do Próximo passo e da Revisão) e na aba CONVERSAS (lista de todas as minhas conversas + a conversa ao lado). Uma conversa por item (id "passo-<id>" ou "rev-<casoId>").
   Quem vê: o proprietário, quem participa e o advogado do processo; a estagiária só as suas. Qualquer participante pode chamar outra pessoa.
   Mensagens só pelo servidor (POST /api/conversa/msg): ele carimba autor e hora e avisa os outros no celular. Coleção `conversas` (leitura em /api/db/conversas).
   Mensagem nova para mim = escrita por outra pessoa depois do meu "lido até". Número no botão, ponto vermelho no cartão e número no menu (mensagens não lidas). Não aparece na Central de atenção (decisão de 8/12). Arquivar é de cada pessoa (doc.arq[id] = quando arquivou); mensagem nova de outra pessoa, ou uma minha, traz a conversa de volta. Prefixo cv. */
var cvS = { docs: [], ok: false, aberta: null, pessoas: null, chamando: false, envio: false, rasc: '', timer: null, modo: 'overlay', q: '', filtro: 'todas', sub: 'ativas' };

function cvEu(){ var e = (typeof ppEu === 'function' ? ppEu() : {}) || {}; return { id: e.id || (e.papel === 'proprietario' ? 'dono' : ''), papel: e.papel || '', nome: e.nome || '' }; }
function cvId(tipo, ref){ return tipo + '-' + ref; }
function cvDoc(tipo, ref){ var id = cvId(tipo, ref); for (var i = 0; i < cvS.docs.length; i++) if (cvS.docs[i].id === id) return cvS.docs[i]; return null; }
/* arquivada para mim: arquivei e ninguém mais escreveu depois (mensagem nova de outra pessoa traz de volta) */
function cvArq(d){
  var eu = cvEu(); if (!d || !eu.id || !d.arq || !d.arq[eu.id]) return false;
  var q = String(d.arq[eu.id]); return !(d.msgs || []).some(function(m){ return !m.sis && m.de !== eu.id && String(m.em) > q; });
}
function cvNovasDe(d){
  var eu = cvEu(); if (!d || !eu.id || cvArq(d)) return 0;
  var lido = (d.lido && d.lido[eu.id]) || '';
  return (d.msgs || []).filter(function(m){ return !m.sis && m.de !== eu.id && String(m.em) > lido; }).length;
}
function cvConversasNovasN(){ return cvS.docs.filter(function(d){ return cvNovasDe(d) > 0; }).length; }
function cvMsgsNovasN(){ var n = 0; cvS.docs.forEach(function(d){ n += cvNovasDe(d); }); return n; }
/* número vermelho no menu: mensagens ainda não lidas (conta mensagens, não conversas) */
function cvBadge(){ try{ cvFabAtualizar(); }catch(x){} var e = qs('menuNConversas'); if (!e) return; var n = cvMsgsNovasN(); e.textContent = n > 99 ? '99+' : (n > 0 ? String(n) : ''); e.className = 'dr-n' + (n > 0 ? ' red' : ''); }

/* o lugar onde a conversa está desenhada agora: a folha (botão Conversa) ou o painel da aba Conversas */
function cvRaiz(){ return cvS.modo === 'aba' ? qs('cvPainel') : (cvS.modo === 'fab' ? qs('cvFabCorpo') : qs('overlayCvC')); }
function cvEl(id){ var r = cvRaiz(); return r ? r.querySelector('#' + id) : null; }
function cvVisivel(){
  if (cvS.modo === 'fab'){ var f = qs('cvFolha'); return !!(f && !f.hidden); }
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
  if (!window.__SERVIDOR) return;
  try{ cvFabMontar(); }catch(e){}
  if (cvS.timer) return;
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
    if (cvVisivel() && !cvS.envio && ms && d){ var fim = ms.scrollTop + ms.clientHeight >= ms.scrollHeight - 30; ms.innerHTML = cvMsgsHtml(d); var dc0 = cvEl('cvDec'); if (dc0) dc0.innerHTML = cvDecHtml(d); if (fim) ms.scrollTop = ms.scrollHeight; cvMarcarLido(); }
  }
}

/* botão que vai dentro do cartão do passo ou da revisão */
/* botão Conversa de uma petição/peça (dentro da folha e do leitor da revisão): mesma conversa do cartão da aba Revisões */
function cvBotaoRev(p, cls){
  if (!p || !p.id || (typeof cvEu === 'function' && cvEu().papel === 'familiar')) return '';
  var av = !p.casoId, tit = av ? (p.tipoPeca || 'Peça') + ' — ' + (p.cliente || p.numero || '') : 'Petição de ' + (p.cliente || '');
  return cvBotao('rev', p.casoId || p.id, tit, cls);
}
function cvBotao(tipo, ref, titulo, cls){
  var d = cvDoc(tipo, ref), n = d ? (d.msgs || []).filter(function(m){ return !m.sis; }).length : 0, nv = cvNovasDe(d);
  return '<button type="button" class="' + (cls && /\bpt-bt\b/.test(cls) ? '' : 'btn ') + (cls ? cls + ' ' : '') + 'cv-bt' + (nv ? ' cv-tem-nova' : '') + '" data-cv="abrir" data-t="' + escapeHtml(tipo) + '" data-r="' + escapeHtml(ref) + '" data-ti="' + escapeHtml(titulo || '') + '">Conversa' + (n ? ' · ' + n : '') + (nv ? ' <span class="cv-pt" aria-label="mensagem nova">' + nv + ' nova' + (nv > 1 ? 's' : '') + '</span>' : '') + '</button>';
}

function cvAbrir(tipo, ref, titulo){
  cvCss(); cvFabFechar();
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
  try{ if (typeof prEquipeAtualizar === 'function') prEquipeAtualizar(); }catch(e){}
  try{ if (typeof activeTab !== 'undefined'){ if (activeTab === 'passos' && typeof ppRender === 'function') ppRender(); if (activeTab === 'revisoes' && typeof rwRender === 'function') rwRender(); } }catch(e){}
}
function cvDesenhar(){
  var a = cvS.aberta, c = cvRaiz(); if (!a || !c) return;
  var d = cvDoc(a.tipo, a.ref), eu = cvEu(), tit = (d && d.titulo) || a.titulo || 'Conversa';
  var gente = d ? (d.participantes || []) : [], aba = cvS.modo === 'aba', fab = cvS.modo === 'fab';
  var itemBt = '<button type="button" class="btn cv-item" data-cv="item">' + (a.tipo === 'rev' ? 'Abrir a revisão' : (a.tipo === 'processo' ? 'Abrir o processo' : (a.tipo === 'pub' ? 'Abrir a publicação' : (a.tipo === 'agenda' ? 'Abrir o compromisso' : 'Abrir o passo')))) + '</button>';
  var h = '<div class="cv-wrap">' + (aba ? '<div class="cv-topo"><button type="button" class="btn cv-volta" data-cv="voltar">‹ Conversas</button>' + itemBt + '</div>'
    : (fab ? '<div class="cv-topo"><button type="button" class="btn" data-cv="fvolta">‹ Conversas</button><button type="button" class="btn" data-cv="ampliar">Ampliar ⤢</button></div>' : '')) +
    '<div class="cv-tit">' + ((aba || fab) ? '<span class="cv-tp">' + escapeHtml(cvTipoRot(a.tipo)) + '</span> ' : '') + escapeHtml(tit) + '</div>';
  if (d) h += '<div class="cv-gente"><span class="cv-gl">Na conversa:</span>' + gente.map(function(p){ return '<span class="cv-pe">' + escapeHtml(cvPrim(p.nome) || 'Equipe') + '</span>'; }).join('') + '<button type="button" class="cv-chamar" data-cv="chamar">＋ Chamar alguém</button><button type="button" class="cv-chamar" data-cv="arquivar">' + (cvArq(d) ? 'Tirar do arquivo' : 'Arquivar') + '</button></div>';
  if (cvS.chamando) h += cvPickHtml(d);
  h += '<div id="cvDec">' + cvDecHtml(d) + '</div><div class="cv-msgs" id="cvMsgs">' + cvMsgsHtml(d);
  h += '</div><div class="cv-env"><textarea id="cvTexto" rows="2" maxlength="2000" placeholder="Escreva a sua mensagem">' + escapeHtml(cvS.rasc || '') + '</textarea>' +
    '<button type="button" class="btn btn-primary" data-cv="enviar"' + (cvS.envio ? ' disabled' : '') + '>' + (cvS.envio ? 'Enviando…' : 'Enviar') + '</button></div></div>';
  c.innerHTML = h;
  var m = cvEl('cvMsgs'); if (m) m.scrollTop = m.scrollHeight;
}
/* DECISÃO: o advogado/proprietário marca uma mensagem como decisão; ela fica fixa no topo da conversa e aparece na ficha do processo */
function cvPodeDecidir(){ var p = cvEu().papel; return p === 'proprietario' || p === 'advogado'; }
function cvDecisoesDe(d){ return d ? (d.msgs || []).filter(function(m){ return m && m.dec && !m.sis; }) : []; }
function cvDecHtml(d){
  var l = cvDecisoesDe(d); if (!l.length) return '';
  return '<div class="cv-decs"><b>Decisões desta conversa</b>' + l.map(function(m){ return '<div class="cv-dec"><span>' + escapeHtml(String(m.txt || '').slice(0, 260)) + '</span><small>' + escapeHtml(cvPrim(m.dec.nome) || 'Advogado') + ' · ' + escapeHtml(cvQuando(m.dec.em)) + '</small></div>'; }).join('') + '</div>';
}
function cvDecidir(mid){
  var a = cvS.aberta, d = a && cvDoc(a.tipo, a.ref); if (!d) return;
  var m = (d.msgs || []).filter(function(x){ return x.id === mid; })[0]; if (!m) return;
  pbApi('/api/conversa/decisao', 'POST', { id: d.id, msg: mid, marcar: !m.dec }).then(function(r){
    if (r && r.conversa){ cvPoe(r.conversa); var dd = cvDoc(a.tipo, a.ref), ms = cvEl('cvMsgs'), dc = cvEl('cvDec'); if (ms && dd) ms.innerHTML = cvMsgsHtml(dd); if (dc) dc.innerHTML = cvDecHtml(dd); try{ if (typeof prEquipeAtualizar === 'function') prEquipeAtualizar(); }catch(e){} }
    toast(m.dec ? 'Marca de decisão retirada.' : 'Marcada como decisão. Ela fica no topo da conversa e na ficha do processo.');
  }).catch(function(e){ toast('Não consegui marcar: ' + e.message); });
}
function cvMsgsHtml(d){
  var eu = cvEu();
  if (!d || !(d.msgs || []).length) return '<div class="cv-vazio">Nenhuma mensagem ainda. Escreva abaixo; quem confere este item recebe o aviso no celular.' + (d ? '' : ' Depois da primeira mensagem você pode chamar mais alguém.') + '</div>';
  return d.msgs.map(function(m){
    if (m.sis) return '<div class="cv-sis">' + escapeHtml(m.txt) + '</div>';
    var meu = m.de === eu.id, pode = cvPodeDecidir();
    return '<div class="cv-m' + (meu ? ' cv-meu' : '') + (m.dec ? ' cv-decidida' : '') + '"><div class="cv-mq">' + escapeHtml(meu ? 'Você' : cvPrim(m.nome)) + ' · ' + escapeHtml(cvQuando(m.em)) + (m.dec ? ' · <b class="cv-dtag">decisão</b>' : '') + '</div><div class="cv-mt">' + escapeHtml(m.txt) + '</div>' +
      (pode ? '<button type="button" class="cv-dbt" data-cv="dec" data-m="' + escapeHtml(m.id) + '">' + (m.dec ? 'Tirar a marca de decisão' : 'Marcar como decisão') + '</button>' : '') + '</div>';
  }).join('');
}
function cvPickHtml(d){
  if (!cvS.pessoas) return '<div class="cv-pick"><div class="cv-vazio">Procurando a equipe…</div></div>';
  var ja = {}; (d.participantes || []).forEach(function(p){ ja[p.id] = 1; });
  var l = cvS.pessoas.filter(function(p){ return !ja[p.id]; });
  var rot = { proprietario: 'proprietário', advogado: 'advogado(a)', estagiario: 'estagiário(a)', secretaria: 'secretária' };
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
function cvArquivar(){
  var a = cvS.aberta, d = a && cvDoc(a.tipo, a.ref); if (!d) return;
  var arq = !cvArq(d);
  pbApi('/api/conversa/arquivar', 'POST', { id: d.id, arquivar: arq }).then(function(r){
    if (r && r.conversa) cvPoe(r.conversa);
    toast(arq ? 'Conversa arquivada. Ela fica na subaba Arquivadas.' : 'Conversa de volta para as ativas.');
    if (cvS.modo === 'aba'){ cvS.aberta = null; cvTabRender(); }
    else if (cvS.modo === 'fab'){ cvS.aberta = null; cvFabDesenhar(); }
    else cvDesenhar();
    cvAtualizarSemRedesenhar();
  }).catch(function(e){ toast('Não consegui arquivar: ' + e.message); });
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
  else if (a === 'arquivar') cvArquivar();
});
function cvCss(){
  if (qs('cvCss')) return;
  var st = document.createElement('style'); st.id = 'cvCss';
  st.textContent = '#overlayCv{z-index:170}' +
    '.cv-wrap{display:flex;flex-direction:column;gap:10px}.cv-tit{font-weight:700;overflow-wrap:anywhere}.cv-gente{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.cv-gl{font-size:var(--t2);color:var(--ink-soft)}' +
    '.cv-pe{border:1px solid var(--border);border-radius:999px;padding:3px 10px;font-size:var(--t2)}.cv-chamar{border:1.5px dashed var(--border);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:var(--t2);padding:4px 12px;min-height:36px;cursor:pointer}' +
    '.cv-msgs{display:flex;flex-direction:column;gap:8px;max-height:46vh;min-height:90px;overflow:auto;padding:4px 2px}.cv-m{align-self:flex-start;max-width:88%;border:1px solid var(--border);border-radius:14px;padding:8px 12px;background:var(--surface)}' +
    '.cv-m.cv-meu{align-self:flex-end;border-color:#CB863F;background:rgba(203,134,63,.12)}.cv-mq{font-size:var(--t1);color:var(--ink-soft);margin-bottom:2px}.cv-mt{white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.cv-sis{align-self:center;text-align:center;font-size:var(--t1);color:var(--ink-soft)}.cv-vazio{border:1px dashed var(--border);border-radius:12px;padding:14px;color:var(--ink-soft);font-size:var(--t2)}' +
    '.cv-env{display:flex;flex-direction:column;gap:8px;position:sticky;bottom:0;z-index:2;background:var(--surface);border-top:1px solid var(--border);padding:8px 0 calc(8px + env(safe-area-inset-bottom));margin-top:2px}.cv-env textarea{width:100%;box-sizing:border-box;min-height:64px;border:1px solid var(--border);border-radius:12px;padding:8px 12px;font:inherit;background:transparent;color:inherit;resize:vertical}.cv-env .btn{min-height:44px}' +
    '.cv-pick{display:flex;flex-direction:column;gap:6px;max-height:30vh;overflow:auto}.cv-pi{flex-shrink:0;display:flex;flex-direction:column;align-items:flex-start;text-align:left;border:1px solid var(--border);border-radius:10px;background:transparent;color:inherit;font:inherit;padding:8px 12px;min-height:44px;cursor:pointer}.cv-pi span{font-size:var(--t1);color:var(--ink-soft)}' +
    '.cvt-barra{display:flex;flex-direction:column;gap:10px}.cvt-busca{width:100%;box-sizing:border-box;min-height:44px;border:1px solid var(--border);border-radius:12px;padding:8px 14px;font:inherit;background:var(--surface);color:inherit}' +
    '.cvt-chips{display:flex;gap:8px;flex-wrap:wrap}.cvt-chip{border:1px solid var(--border);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:var(--t2);padding:6px 14px;min-height:40px;cursor:pointer}.cvt-chip.on{background:var(--ink,#111);color:var(--bg,#fff);border-color:var(--ink,#111)}' +
    '.cvt-grid{display:grid;grid-template-columns:minmax(280px,380px) 1fr;gap:16px;align-items:start}.cvt-lista{display:flex;flex-direction:column;gap:8px}.cvt-painel{border:1px solid var(--border);border-radius:16px;padding:14px;min-height:240px;background:var(--surface)}' +
    '.cvt-li{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;border:1px solid var(--border);border-radius:14px;background:var(--surface);color:inherit;font:inherit;padding:10px 14px;min-height:44px;cursor:pointer;width:100%}' +
    '.cvt-li.cvt-nova{border-color:#c0392b}.cvt-li.cvt-sel{outline:2px solid #CB863F}.cvt-l1{display:flex;align-items:center;gap:8px;width:100%;font-size:var(--t1);color:var(--ink-soft)}.cvt-qd{margin-left:auto}.cvt-l1 .cv-pt{margin-left:0}' +
    '.cvt-ti{font-weight:700;overflow-wrap:anywhere}.cvt-pr{font-size:var(--t2);color:var(--ink-soft);overflow-wrap:anywhere}.cv-tp{font-size:var(--t1);font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#8a5a0e}' +
    '.cv-topo{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap}.cv-volta{display:none}.cvt-painel .cv-msgs{max-height:52vh}' +
    '@media (max-width:899px){.cvt-grid{display:block}.cvt-grid.sel .cvt-lista{display:none}.cvt-grid:not(.sel) .cvt-painel{display:none}.cv-volta{display:inline-flex}.cvt-painel .cv-msgs{max-height:48vh}}' +
    '.cvt-sub{display:flex;gap:6px;border-bottom:1px solid var(--border);margin-bottom:12px}.cvt-st{border:none;border-bottom:3px solid transparent;background:transparent;color:var(--ink-soft);font:inherit;font-weight:700;padding:8px 14px;min-height:44px;cursor:pointer}.cvt-st.on{color:inherit;border-bottom-color:#CB863F}' +
    '#cvFabBtn{position:fixed;right:88px;bottom:calc(24px + env(safe-area-inset-bottom));z-index:40;width:56px;height:56px;border-radius:50%;border:1.5px solid #d9d4c8;background:#fff;color:#4a4a4a;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;box-shadow:0 10px 26px rgba(0,0,0,.22)}#cvFabBtn:hover{filter:brightness(.97)}' +
    '#fabNew[style*="none"] + #cvFabBtn{right:20px}#cvFabBtn.cvf-nova{background:#E8892B;border-color:#E8892B;color:#fff}.cvf-n{position:absolute;top:-6px;right:-6px;min-width:22px;height:22px;border-radius:11px;box-sizing:border-box;border:2px solid #fff;background:#c0392b;color:#fff;font:700 12px/18px var(--font-sans,sans-serif);text-align:center;padding:0 4px}' +
    '#cvFolha{position:fixed;right:20px;bottom:calc(92px + env(safe-area-inset-bottom));width:400px;max-width:calc(100vw - 24px);max-height:min(640px,calc(100vh - 130px));display:flex;flex-direction:column;background:var(--surface);color:var(--ink);border:1px solid var(--border);border-radius:18px;box-shadow:0 18px 48px rgba(0,0,0,.3);z-index:41;overflow:hidden}#cvFolha[hidden]{display:none}' +
    '.cvf-cab{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--border)}.cvf-t{flex:1;font-weight:700}.cvf-bt{border:1px solid var(--border);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:var(--t2);padding:4px 12px;min-height:40px;cursor:pointer}.cvf-corpo{overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px}#cvFolha .cv-msgs{max-height:34vh}' +
    '@media (max-width:999.98px){#cvFabBtn{right:72px;bottom:calc(88px + env(safe-area-inset-bottom) - var(--vv-folga,0px));width:46px;height:46px}#fabNew[style*="none"] + #cvFabBtn{right:16px}#cvFolha{left:8px;right:8px;width:auto;max-width:none;bottom:calc(144px + env(safe-area-inset-bottom) - var(--vv-folga,0px));max-height:calc(100vh - 170px)}}' +
    '.papel-familiar #cvFabBtn,.papel-familiar #cvFolha{display:none!important}' +
    '.cv-bt.cv-tem-nova{border-color:#c0392b}.cv-pt{display:inline-block;margin-left:6px;border-radius:999px;background:#c0392b;color:#fff;font-size:var(--t1);font-weight:700;padding:1px 8px}' +
    '.cv-dbt{align-self:flex-start;margin-top:6px;border:1px dashed var(--border);border-radius:999px;background:transparent;color:var(--ink-soft);font:inherit;font-size:var(--t2);padding:6px 12px;min-height:36px;cursor:pointer}.cv-m.cv-decidida{border-color:var(--success);background:rgba(31,157,99,.08)}.cv-dtag{color:var(--success)}' +
    '.cv-decs{border:1.5px solid var(--success);border-radius:12px;padding:8px 12px;background:rgba(31,157,99,.08);display:flex;flex-direction:column;gap:6px;max-height:22vh;overflow:auto}.cv-dec{display:flex;flex-direction:column;gap:2px;overflow-wrap:anywhere}.cv-dec small{color:var(--ink-soft)}' +
    '.cvf-m{border:1px solid var(--border);border-radius:12px;padding:8px 12px;margin:6px 0;display:flex;flex-direction:column;gap:2px;background:var(--surface)}.cvf-m small{color:var(--ink-soft)}.cvf-m span{overflow-wrap:anywhere}.cvf-outras{display:flex;flex-direction:column;gap:8px}';
  document.head.appendChild(st);
}
/* ---------- aba CONVERSAS: lista de todas as minhas conversas + a conversa ao lado ---------- */
/* ---------- na ficha do processo (aba "Conversa"): a conversa do processo e as outras conversas ligadas a ele (passos, revisões) ---------- */
function cvDigs(n){ return String(n || '').replace(/\D/g, ''); }
function cvDoProcesso(num){ var d = cvDigs(num); return d ? cvS.docs.filter(function(x){ return cvDigs(x.processo) === d; }) : []; }
function cvNovasDoProcesso(num){ var n = 0; cvDoProcesso(num).forEach(function(d){ n += cvNovasDe(d); }); return n; }
function cvFichaDecisoes(num){
  var l = []; cvDoProcesso(num).forEach(function(d){ cvDecisoesDe(d).forEach(function(m){ l.push({ m: m, d: d }); }); });
  if (!l.length) return '';
  l.sort(function(a, b){ return String(b.m.dec.em).localeCompare(String(a.m.dec.em)); });
  return '<div class="cv-decs" style="max-height:none;margin:8px 0"><b>Decisões deste processo</b>' + l.map(function(x){ return '<div class="cv-dec"><span>' + escapeHtml(String(x.m.txt || '').slice(0, 300)) + '</span><small>' + escapeHtml(cvPrim(x.m.dec.nome) || 'Advogado') + ' · ' + escapeHtml(cvQuando(x.m.dec.em)) + ' · ' + escapeHtml(cvTipoRot(x.d.tipo)) + '</small></div>'; }).join('') + '</div>';
}
function cvFichaHtml(r){
  cvCss(); try{ ppCss(); }catch(e){} var ref = r.num, tit = (typeof prTitulo === 'function' ? prTitulo(r) : 'Processo') + ' — ' + r.numero;
  var d = cvDoc('processo', ref), outras = cvDoProcesso(ref).filter(function(x){ return x.id !== cvId('processo', ref) && !cvArq(x); }).sort(cvOrdem);
  var msgs = d ? (d.msgs || []).filter(function(m){ return !m.sis; }) : [], ult = msgs.slice(-3), nv = cvNovasDe(d), eu = cvEu();
  var resumo = ult.length ? ult.map(function(m){ return '<div class="cvf-m"><b>' + escapeHtml(m.de === eu.id ? 'Você' : cvPrim(m.nome)) + '</b> <small>' + escapeHtml(cvQuando(m.em)) + '</small><span>' + escapeHtml(String(m.txt || '').slice(0, 220)) + '</span></div>'; }).join('') :
    '<div class="pp-vazio"><b>Ninguém escreveu ainda</b><span>Use para combinar o que fazer neste processo. Os advogados do processo entram na conversa.</span></div>';
  return '<div class="pp-wrap pp-ficha"><div class="pp-h"><div><b>Conversa deste processo</b><span>' + (msgs.length ? msgs.length + (msgs.length === 1 ? ' mensagem' : ' mensagens') : 'sem mensagens') + (nv ? ' · ' + nv + ' nova' + (nv > 1 ? 's' : '') : '') + '</span></div>' +
    '<div class="pp-hb"><button type="button" class="btn btn-primary" data-cv="abrir" data-t="processo" data-r="' + escapeHtml(ref) + '" data-ti="' + escapeHtml(tit) + '">' + (msgs.length ? 'Abrir a conversa' : 'Escrever') + (nv ? ' <span class="cv-pt">' + nv + '</span>' : '') + '</button></div></div>' +
    cvFichaDecisoes(ref) + '<div class="cvf-res">' + resumo + '</div>' +
    (outras.length ? '<div class="pb-sec-t" style="margin:14px 0 6px">Outras conversas deste processo</div><div class="cvt-lista cvf-outras">' + outras.map(function(x){ return cvLinhaHtml(x, 'abrir'); }).join('') + '</div>' : '') + '</div>';
}
function cvTipoRot(t){ return t === 'rev' ? 'Revisão' : (t === 'passo' ? 'Próximo passo' : (t === 'processo' ? 'Processo' : (t === 'pub' ? 'Publicação' : (t === 'agenda' ? 'Agenda' : 'Conversa')))); }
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
    if (cvArq(d) !== (cvS.sub === 'arq')) return false;
    if (cvS.sub !== 'arq' && cvS.filtro === 'novas' && !cvNovasDe(d)) return false;
    if (!q) return true;
    return cvNorm((d.titulo || '') + ' ' + (d.participantes || []).map(function(p){ return p.nome; }).join(' ') + ' ' + d.msgs.map(function(m){ return m.txt; }).join(' ')).indexOf(q) >= 0;
  }).sort(cvOrdem);
}
function cvLinhaHtml(d, acao){
  var eu = cvEu(), u = cvUlt(d), nv = cvNovasDe(d), sel = cvS.aberta && cvS.aberta.tipo === d.tipo && cvS.aberta.ref === d.ref;
  return '<button type="button" class="cvt-li' + (nv ? ' cvt-nova' : '') + (sel ? ' cvt-sel' : '') + '" data-cv="' + (acao || 'sel') + '" data-id="' + escapeHtml(d.id) + '" data-t="' + escapeHtml(d.tipo) + '" data-r="' + escapeHtml(d.ref) + '" data-ti="' + escapeHtml(d.titulo || '') + '">' +
    '<span class="cvt-l1"><span class="cv-tp">' + escapeHtml(cvTipoRot(d.tipo)) + '</span>' + (u ? '<span class="cvt-qd">' + escapeHtml(cvQuando(u.em)) + '</span>' : '') + (nv ? '<span class="cv-pt">' + nv + '</span>' : '') + '</span>' +
    '<span class="cvt-ti">' + escapeHtml(d.titulo || 'Conversa') + '</span>' +
    (u ? '<span class="cvt-pr">' + escapeHtml(u.de === eu.id ? 'Você' : cvPrim(u.nome)) + ': ' + escapeHtml(String(u.txt || '').slice(0, 90)) + '</span>' : '') + '</button>';
}
function cvListaHtml(){
  if (!cvS.ok) return '<div class="cv-vazio">Carregando as conversas…</div>';
  var l = cvListaFiltrada();
  if (!l.length) return '<div class="cv-vazio">' + (cvS.q || (cvS.sub !== 'arq' && cvS.filtro === 'novas') ? 'Nenhuma conversa encontrada.' : (cvS.sub === 'arq' ? 'Nenhuma conversa arquivada. Dentro de uma conversa, o botão “Arquivar” guarda ela aqui; se alguém escrever de novo, ela volta para as ativas.' : 'Nenhuma conversa ainda. Ela nasce dentro de um Próximo passo ou de uma Revisão, no botão “Conversa” do cartão.')) + '</div>';
  return l.map(function(d){ return cvLinhaHtml(d); }).join('');
}
/* só a lista é redesenhada nas atualizações (a busca digitada e a mensagem em escrita não são mexidas) */
function cvTabLista(){
  if (typeof activeTab === 'undefined' || activeTab !== 'conversas') return;
  var el = qs('cvtLista'); if (el) el.innerHTML = cvListaHtml();
  var ch = qs('cvtChipN'); if (ch){ var n = cvConversasNovasN(); ch.textContent = n ? ' (' + n + ')' : ''; }
  var ca = qs('cvtArqN'); if (ca){ var na = cvS.docs.filter(function(d){ return (d.msgs || []).length && cvArq(d); }).length; ca.textContent = na ? ' (' + na + ')' : ''; }
}
function cvTabRender(){
  var w = qs('cvWrap'); if (!w) return; cvCss();
  var n = cvConversasNovasN();
  var na = cvS.docs.filter(function(d){ return (d.msgs || []).length && cvArq(d); }).length, arq = cvS.sub === 'arq';
  w.innerHTML = '<div class="cvt-sub" role="tablist"><button type="button" role="tab" class="cvt-st' + (arq ? '' : ' on') + '" data-cv="sub" data-v="ativas">Conversas</button><button type="button" role="tab" class="cvt-st' + (arq ? ' on' : '') + '" data-cv="sub" data-v="arq">Arquivadas<span id="cvtArqN">' + (na ? ' (' + na + ')' : '') + '</span></button></div>' +
    '<div class="cvt-barra"><input type="search" id="cvtBusca" class="cvt-busca" placeholder="Buscar por cliente, processo ou texto" autocomplete="off" value="' + escapeHtml(cvS.q) + '">' + (arq ? '' : '<div class="cvt-chips">' +
    '<button type="button" class="cvt-chip' + (cvS.filtro === 'todas' ? ' on' : '') + '" data-cv="filtro" data-v="todas">Todas</button>' +
    '<button type="button" class="cvt-chip' + (cvS.filtro === 'novas' ? ' on' : '') + '" data-cv="filtro" data-v="novas">Com mensagem nova<span id="cvtChipN">' + (n ? ' (' + n + ')' : '') + '</span></button></div>') + '</div>' +
    '<div class="cvt-grid' + (cvS.aberta ? ' sel' : '') + '" id="cvtGrid"><div class="cvt-lista" id="cvtLista">' + cvListaHtml() + '</div><div class="cvt-painel" id="cvPainel"></div></div>';
  if (cvS.aberta) cvDesenhar(); else cvPainelVazio();
}
function cvPainelVazio(){ var p = qs('cvPainel'); if (p) p.innerHTML = '<div class="cv-vazio cvt-escolha">Escolha uma conversa na lista para ler e responder.</div>'; }
function cvTabAbrir(){
  cvCss(); cvFabFechar(); cvS.modo = 'aba'; if (cvS.aberta && cvS.aberta.__aba !== true) cvS.aberta = null;
  cvTabRender(); cvBadge(); cvCarregar();
}
function cvTabSair(){
  if (cvS.modo === 'aba'){ cvS.aberta = null; var p = qs('cvPainel'); if (p) p.innerHTML = ''; }
}
function cvSelecionar(id){
  var d = cvS.docs.filter(function(x){ return x.id === id; })[0]; if (!d) return;
  var sub = cvArq(d) ? 'arq' : 'ativas';
  cvS.modo = 'aba'; cvS.aberta = { tipo: d.tipo, ref: d.ref, titulo: d.titulo || '', __aba: true }; cvS.chamando = false; cvS.rasc = '';
  if (cvS.sub !== sub){ cvS.sub = sub; cvTabRender(); cvMarcarLido(); return; }
  var g = qs('cvtGrid'); if (g) g.classList.add('sel');
  cvTabLista(); cvDesenhar(); cvMarcarLido();
}
/* vai para a aba Conversas já aberta numa conversa (usado pelo "Ampliar" do botão flutuante) */
function cvIrPara(tipo, ref){
  var id = cvId(tipo, ref); cvS.aberta = null;
  if (typeof setActiveTab === 'function') setActiveTab('conversas');
  cvCarregar().then(function(){ cvSelecionar(id); });
}
/* ---------- botão flutuante 💬 (ao lado do +): folha compacta com a lista e a conversa; "Ampliar" vai para a aba Conversas ---------- */
var CV_ICONE = '<svg width="24" height="24" aria-hidden="true"><use href="#ic-conversas"/></svg>';   /* o mesmo ícone da aba Conversas do menu */
function cvFabMontar(){
  if (qs('cvFabBtn') || !window.__SERVIDOR) return;
  cvCss();
  var b = document.createElement('button'); b.type = 'button'; b.id = 'cvFabBtn'; b.setAttribute('data-cv', 'fabrir'); b.title = 'Conversas'; b.setAttribute('aria-label', 'Conversas');
  b.innerHTML = CV_ICONE + '<span class="cvf-n" style="display:none"></span>';
  var ref = qs('fabNew'); if (ref && ref.parentNode) ref.parentNode.insertBefore(b, ref.nextSibling); else document.body.appendChild(b);
  var f = document.createElement('div'); f.id = 'cvFolha'; f.hidden = true; f.setAttribute('role', 'dialog'); f.setAttribute('aria-label', 'Conversas');
  f.innerHTML = '<div class="cvf-cab"><span class="cvf-t" id="cvFabTit">Conversas</span><button type="button" class="cvf-bt" data-cv="fababa">Abrir a aba</button><button type="button" class="cvf-bt" data-cv="ffechar" aria-label="Fechar">✕</button></div><div class="cvf-corpo" id="cvFabCorpo"></div>';
  document.body.appendChild(f);
  cvFabAtualizar();
}
function cvFabAberta(){ var f = qs('cvFolha'); return !!(f && !f.hidden); }
/* cor e número do botão (branco; laranja com número vermelho quando há mensagem não lida) e a lista da folha, se aberta */
function cvFabAtualizar(){
  var b = qs('cvFabBtn'); if (!b) return;
  var n = cvMsgsNovasN(), oculto = typeof activeTab !== 'undefined' && activeTab === 'conversas';
  b.classList.toggle('cvf-nova', n > 0);
  var sp = b.querySelector('.cvf-n'); if (sp){ sp.textContent = n > 99 ? '99+' : String(n); sp.style.display = n > 0 ? '' : 'none'; }
  b.setAttribute('aria-label', n ? 'Conversas: ' + n + (n > 1 ? ' mensagens não lidas' : ' mensagem não lida') : 'Conversas');
  b.style.display = oculto ? 'none' : '';
  if (oculto) cvFabFechar();
  else if (cvFabAberta() && cvS.modo === 'fab' && !cvS.aberta) cvFabDesenhar();
}
function cvFabDesenhar(){
  var c = qs('cvFabCorpo'); if (!c) return;
  var t = qs('cvFabTit'); if (t) t.textContent = 'Conversas';
  var ativas = cvS.docs.filter(function(d){ return (d.msgs || []).length && !cvArq(d); }).sort(cvOrdem);
  if (!cvS.ok) c.innerHTML = '<div class="cv-vazio">Carregando as conversas…</div>';
  else c.innerHTML = ativas.length ? ativas.map(function(d){ return cvLinhaHtml(d, 'fsel'); }).join('') : '<div class="cv-vazio">Nenhuma conversa ativa. Ela nasce dentro de um Próximo passo ou de uma Revisão, no botão “Conversa” do cartão.</div>';
}
function cvFabAbrir(){
  cvFabMontar(); var f = qs('cvFolha'); if (!f) return;
  cvCss(); cvS.modo = 'fab'; cvS.aberta = null; cvS.chamando = false; cvS.rasc = '';
  f.hidden = false; cvFabDesenhar(); cvCarregar();
}
function cvFabFechar(){
  var f = qs('cvFolha'); if (!f || f.hidden) return;
  f.hidden = true; var c = qs('cvFabCorpo'); if (c) c.innerHTML = '';
  if (cvS.modo === 'fab'){ cvS.aberta = null; cvS.chamando = false; cvS.rasc = ''; }
}
function cvFabSel(id){
  var d = cvS.docs.filter(function(x){ return x.id === id; })[0]; if (!d) return;
  cvS.modo = 'fab'; cvS.aberta = { tipo: d.tipo, ref: d.ref, titulo: d.titulo || '' }; cvS.chamando = false; cvS.rasc = '';
  var t = qs('cvFabTit'); if (t) t.textContent = cvTipoRot(d.tipo);
  cvDesenhar(); cvMarcarLido();
}
function cvFabAmpliar(){
  var a = cvS.aberta; cvFabFechar();
  if (a) cvIrPara(a.tipo, a.ref); else if (typeof setActiveTab === 'function') setActiveTab('conversas');
}
document.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-cv]') : null; if (!b) return;
  var a = b.getAttribute('data-cv');
  if (a === 'fabrir'){ if (cvFabAberta()) cvFabFechar(); else cvFabAbrir(); }
  else if (a === 'ffechar') cvFabFechar();
  else if (a === 'fababa'){ cvFabFechar(); if (typeof setActiveTab === 'function') setActiveTab('conversas'); }
  else if (a === 'fsel') cvFabSel(b.getAttribute('data-id'));
  else if (a === 'fvolta'){ cvS.aberta = null; cvFabDesenhar(); }
  else if (a === 'ampliar') cvFabAmpliar();
  else if (a === 'dec') cvDecidir(b.getAttribute('data-m'));
  else if (a === 'sel') cvSelecionar(b.getAttribute('data-id'));
  else if (a === 'voltar'){ cvS.aberta = null; var g = qs('cvtGrid'); if (g) g.classList.remove('sel'); cvPainelVazio(); cvTabLista(); }
  else if (a === 'item'){ var t = cvS.aberta && cvS.aberta.tipo; if (t === 'processo'){ try{ prAbrir(cvS.aberta.ref); }catch(x){ toast('Processo não encontrado.'); } } else if (t === 'agenda'){ try{ if (!agdItem('a:' + cvS.aberta.ref)) toast('Abra a Agenda uma vez para carregar os compromissos e toque de novo.'); else agdAbrir('a:' + cvS.aberta.ref); }catch(x){ toast('Compromisso não encontrado.'); } } else if (t === 'pub'){ try{ if (!pbPub(cvS.aberta.ref)) toast('Publicação não está na lista dos últimos 90 dias.'); else pbAbrirDetalhe(cvS.aberta.ref); }catch(x){ toast('Publicação não encontrada.'); } } else if (typeof setActiveTab === 'function') setActiveTab(t === 'rev' ? 'revisoes' : 'passos'); }
  else if (a === 'sub'){ cvS.sub = b.getAttribute('data-v') === 'arq' ? 'arq' : 'ativas'; cvS.aberta = null; cvTabRender(); }
  else if (a === 'filtro'){ cvS.filtro = b.getAttribute('data-v') || 'todas'; cvTabRender(); }
});
document.addEventListener('input', function(e){ if (e.target && e.target.id === 'cvtBusca'){ cvS.q = e.target.value; var el = qs('cvtLista'); if (el) el.innerHTML = cvListaHtml(); } });
window.cvTeste = { novas: cvConversasNovasN, msgs: cvMsgsNovasN, doc: cvDoc, arq: cvArq, carregar: cvCarregar };
