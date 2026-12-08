/* CONVERSA dentro de um item: botão "Conversa" no cartão do Próximo passo e da Revisão (Inicial). Uma conversa por item (id "passo-<id>" ou "rev-<casoId>").
   Quem vê: o proprietário, quem participa e o advogado do processo; a estagiária só as suas. Qualquer participante pode chamar outra pessoa.
   Mensagens só pelo servidor (POST /api/conversa/msg): ele carimba autor e hora e avisa os outros no celular. Coleção `conversas` (leitura em /api/db/conversas).
   Mensagem nova para mim = escrita por outra pessoa depois do meu "lido até". Número no botão, ponto vermelho no cartão e chip na Central de atenção. Prefixo cv. */
var cvS = { docs: [], ok: false, aberta: null, pessoas: null, chamando: false, envio: false, rasc: '', timer: null };

function cvEu(){ var e = (typeof ppEu === 'function' ? ppEu() : {}) || {}; return { id: e.id || (e.papel === 'proprietario' ? 'dono' : ''), papel: e.papel || '', nome: e.nome || '' }; }
function cvId(tipo, ref){ return tipo + '-' + ref; }
function cvDoc(tipo, ref){ var id = cvId(tipo, ref); for (var i = 0; i < cvS.docs.length; i++) if (cvS.docs[i].id === id) return cvS.docs[i]; return null; }
function cvNovasDe(d){
  var eu = cvEu(); if (!d || !eu.id) return 0;
  var lido = (d.lido && d.lido[eu.id]) || '';
  return (d.msgs || []).filter(function(m){ return !m.sis && m.de !== eu.id && String(m.em) > lido; }).length;
}
function cvConversasNovasN(){ return cvS.docs.filter(function(d){ return cvNovasDe(d) > 0; }).length; }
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
  try{ if (typeof renderPainelAtencao === 'function') renderPainelAtencao(); }catch(e){}
  if (cvS.aberta){   /* conversa aberta: só a lista de mensagens muda (o que a pessoa está digitando não é mexido) */
    var ov = qs('overlayCv'), ms = qs('cvMsgs'), d = cvDoc(cvS.aberta.tipo, cvS.aberta.ref);
    if (ov && ov.classList.contains('show') && !cvS.envio && ms && d){ var fim = ms.scrollTop + ms.clientHeight >= ms.scrollHeight - 30; ms.innerHTML = cvMsgsHtml(d); if (fim) ms.scrollTop = ms.scrollHeight; cvMarcarLido(); }
  }
}

/* botão que vai dentro do cartão do passo ou da revisão */
function cvBotao(tipo, ref, titulo){
  var d = cvDoc(tipo, ref), n = d ? (d.msgs || []).filter(function(m){ return !m.sis; }).length : 0, nv = cvNovasDe(d);
  return '<button type="button" class="btn cv-bt' + (nv ? ' cv-tem-nova' : '') + '" data-cv="abrir" data-t="' + escapeHtml(tipo) + '" data-r="' + escapeHtml(ref) + '" data-ti="' + escapeHtml(titulo || '') + '">Conversa' + (n ? ' · ' + n : '') + (nv ? ' <span class="cv-pt" aria-label="mensagem nova">' + nv + ' nova' + (nv > 1 ? 's' : '') + '</span>' : '') + '</button>';
}

function cvAbrir(tipo, ref, titulo){
  cvCss();
  cvS.aberta = { tipo: tipo, ref: ref, titulo: titulo || '' }; cvS.chamando = false; cvS.rasc = '';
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
  try{ if (typeof renderPainelAtencao === 'function') renderPainelAtencao(); }catch(e){}
  try{ if (typeof activeTab !== 'undefined'){ if (activeTab === 'passos' && typeof ppRender === 'function') ppRender(); if (activeTab === 'revisoes' && typeof rwRender === 'function') rwRender(); } }catch(e){}
}
function cvDesenhar(){
  var a = cvS.aberta, c = qs('overlayCvC'); if (!a || !c) return;
  var d = cvDoc(a.tipo, a.ref), eu = cvEu(), tit = (d && d.titulo) || a.titulo || 'Conversa';
  var gente = d ? (d.participantes || []) : [];
  var h = '<div class="cv-wrap"><div class="cv-tit">' + escapeHtml(tit) + '</div>';
  if (d) h += '<div class="cv-gente"><span class="cv-gl">Na conversa:</span>' + gente.map(function(p){ return '<span class="cv-pe">' + escapeHtml(cvPrim(p.nome) || 'Equipe') + '</span>'; }).join('') + '<button type="button" class="cv-chamar" data-cv="chamar">＋ Chamar alguém</button></div>';
  if (cvS.chamando) h += cvPickHtml(d);
  h += '<div class="cv-msgs" id="cvMsgs">' + cvMsgsHtml(d);
  h += '</div><div class="cv-env"><textarea id="cvTexto" rows="2" maxlength="2000" placeholder="Escreva a sua mensagem">' + escapeHtml(cvS.rasc || '') + '</textarea>' +
    '<button type="button" class="btn btn-primary" data-cv="enviar"' + (cvS.envio ? ' disabled' : '') + '>' + (cvS.envio ? 'Enviando…' : 'Enviar') + '</button></div></div>';
  c.innerHTML = h;
  var m = qs('cvMsgs'); if (m) m.scrollTop = m.scrollHeight;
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
  cvS.chamando = !cvS.chamando; var ta = qs('cvTexto'); if (ta) cvS.rasc = ta.value;
  if (cvS.chamando && !cvS.pessoas){ pbApi('/api/conversa/pessoas').then(function(r){ cvS.pessoas = r.pessoas || []; cvDesenhar(); }).catch(function(){ cvS.chamando = false; toast('Não consegui ver a equipe agora.'); cvDesenhar(); }); }
  cvDesenhar();
}
function cvAdd(uid){
  var a = cvS.aberta, d = a && cvDoc(a.tipo, a.ref); if (!d) return;
  pbApi('/api/conversa/add', 'POST', { id: d.id, uid: uid }).then(function(r){ cvS.chamando = false; if (r && r.conversa) cvPoe(r.conversa); cvDesenhar(); toast('Pessoa chamada para a conversa.'); }).catch(function(e){ toast('Não consegui chamar: ' + e.message); });
}
function cvEnviar(){
  var a = cvS.aberta, ta = qs('cvTexto'); if (!a || cvS.envio) return;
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
    '.cv-msgs{display:flex;flex-direction:column;gap:8px;max-height:46vh;min-height:90px;overflow:auto;padding:4px 2px}.cv-m{align-self:flex-start;max-width:88%;border:1px solid var(--border);border-radius:14px;padding:8px 12px;background:var(--card,transparent)}' +
    '.cv-m.cv-meu{align-self:flex-end;border-color:#CB863F;background:rgba(203,134,63,.12)}.cv-mq{font-size:var(--t1);color:var(--ink-soft);margin-bottom:2px}.cv-mt{white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.cv-sis{align-self:center;text-align:center;font-size:var(--t1);color:var(--ink-soft)}.cv-vazio{border:1px dashed var(--border);border-radius:12px;padding:14px;color:var(--ink-soft);font-size:var(--t2)}' +
    '.cv-env{display:flex;flex-direction:column;gap:8px}.cv-env textarea{width:100%;box-sizing:border-box;min-height:64px;border:1px solid var(--border);border-radius:12px;padding:8px 12px;font:inherit;background:transparent;color:inherit;resize:vertical}.cv-env .btn{min-height:44px}' +
    '.cv-pick{display:flex;flex-direction:column;gap:6px;max-height:30vh;overflow:auto}.cv-pi{display:flex;flex-direction:column;align-items:flex-start;text-align:left;border:1px solid var(--border);border-radius:10px;background:transparent;color:inherit;font:inherit;padding:8px 12px;min-height:44px;cursor:pointer}.cv-pi span{font-size:var(--t1);color:var(--ink-soft)}' +
    '.cv-bt.cv-tem-nova{border-color:#c0392b}.cv-pt{display:inline-block;margin-left:6px;border-radius:999px;background:#c0392b;color:#fff;font-size:var(--t1);font-weight:700;padding:1px 8px}';
  document.head.appendChild(st);
}
/* Central de atenção: uma linha por conversa com mensagem nova para mim */
function cvAtencao(){ return cvS.docs.filter(function(d){ return cvNovasDe(d) > 0; }).sort(function(a, b){ return String(b.msgs[b.msgs.length - 1].em).localeCompare(String(a.msgs[a.msgs.length - 1].em)); }); }
function cvCentralChip(d){
  var eu = cvEu(), n = cvNovasDe(d), ult = d.msgs.filter(function(m){ return !m.sis && m.de !== eu.id; }).slice(-1)[0] || {}, dia = String(ult.em || '').slice(0, 10);
  return '<div class="stall-chip cv-central" data-cv="abrir" data-t="' + escapeHtml(d.tipo) + '" data-r="' + escapeHtml(d.ref) + '" data-ti="' + escapeHtml(d.titulo || '') + '">' + upData(dia, '') +
    '<div class="up-top"><span>Conversa: ' + escapeHtml(d.titulo || 'item') + ' <span class="est est-breve">' + n + (n === 1 ? ' nova' : ' novas') + '</span></span></div>' +
    '<div class="up-when">' + escapeHtml(cvPrim(ult.nome)) + ': ' + escapeHtml(String(ult.txt || '').slice(0, 90)) + '</div></div>';
}
window.cvTeste = { novas: cvConversasNovasN, doc: cvDoc, atencao: cvAtencao };
