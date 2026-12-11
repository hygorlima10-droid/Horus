/* Aba REVISÕES (menu lateral): um lugar só para tudo que está em conferência.
   Lista as petições em revisão (as mesmas de cliente/peticoes.js: ptS.itens): as INICIAIS (ligadas a uma Inicial) e as peças AVULSAS (agravo, apelação,
   interlocutória…: ligadas só a um processo, sem Inicial; casoId vazio e tipoPeca preenchido). É uma visão da mesma lista, organizada em "Comigo" (preciso agir), "Em andamento" (está com outra pessoa)
   e "Concluídas". Os botões abrem as mesmas telas de sempre (ptAbrir = ficha da Inicial; leiAbrir = leitor com comentários).
   Marca como "parada" a revisão sem andamento há 2 dias úteis ou mais (feriados do TJGO contam como dia não útil).
   Prefixo rw. */
var rwS = { filtro: 'comigo', q: '', ajuda: false, pickQ: '', pickModo: 'inicial' };
var RW_PARADA_DIAS = 2;
var RW_ROTULO = { a_corrigir: 'Com o revisor', devolvida: 'Devolvida para ajustes', aprovada: 'Aprovada', protocolada: 'Protocolada' };

function rwItens(){ return (typeof ptS !== 'undefined' && ptS.itens) ? ptS.itens : []; }
function rwEu(){ return (typeof ptEu === 'function') ? ptEu() : {}; }
/* 'comigo' = a próxima ação é minha; 'andamento' = está com outra pessoa; 'concluida' = já protocolada */
function rwClasse(p){
  if (p.estado === 'protocolada') return 'concluida';
  var eu = rwEu(); if (!eu.id) return 'andamento';
  if (p.estado === 'a_corrigir' && p.revisor && p.revisor.id === eu.id) return 'comigo';
  if ((p.estado === 'devolvida' || p.estado === 'aprovada') && p.criadoPor && p.criadoPor.id === eu.id) return 'comigo';
  return 'andamento';
}
function rwComigoN(){ return rwItens().filter(function(p){ return rwClasse(p) === 'comigo'; }).length; }
function rwHojeISO(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
/* dias úteis desde a data (0 = hoje ou fim de semana/feriado seguido) */
function rwDiasUteis(de){
  var ini = String(de || '').slice(0, 10), hoje = rwHojeISO(); if (!/^\d{4}-\d{2}-\d{2}$/.test(ini) || ini >= hoje) return 0;
  var n = 0, d = ini, guarda = 0;
  while (d < hoje && guarda++ < 400){ d = pbSoma(d, 1); if (!pbNaoUtil(d)) n++; }
  return n;
}
function rwParadaDias(p){ if (p.estado === 'protocolada') return 0; var n = rwDiasUteis(p.atualizadoEm); return n >= RW_PARADA_DIAS ? n : 0; }
function rwPrim(n){ return String(n || '').trim().split(/\s+/)[0] || ''; }
function rwQuem(p){
  var rev = rwPrim(p.revisor && p.revisor.nome), aut = rwPrim(p.criadoPor && p.criadoPor.nome);
  if (p.estado === 'a_corrigir') return 'Com ' + (rev || 'o revisor') + ' · enviada por ' + (aut || '—');
  if (p.estado === 'devolvida') return 'Devolvida por ' + (rev || 'o revisor') + ' · ajustes com ' + (aut || '—');
  if (p.estado === 'aprovada') return 'Aprovada por ' + (rev || 'o revisor') + ' · protocolo com ' + (aut || '—');
  return 'Protocolada';
}
function rwAcao(p){
  var eu = rwEu();
  if (p.estado === 'a_corrigir' && eu.id && p.revisor && p.revisor.id === eu.id) return 'Revisar';
  if (p.estado === 'devolvida' && eu.id && p.criadoPor && p.criadoPor.id === eu.id) return 'Ajustar';
  if (p.estado === 'aprovada' && eu.id && p.criadoPor && p.criadoPor.id === eu.id) return 'Protocolar';
  return 'Abrir';
}
function rwOrdem(classe, l){
  var chave = function(p){ return String(p.atualizadoEm || ''); };
  if (classe === 'concluida') return l.sort(function(a, b){ return chave(b).localeCompare(chave(a)); });
  return l.sort(function(a, b){
    var pa = a.prazo || '9999', pb = b.prazo || '9999';
    return pa !== pb ? pa.localeCompare(pb) : chave(a).localeCompare(chave(b));
  });
}
function rwLista(){
  var q = (typeof normNome === 'function' ? normNome : function(x){ return String(x || '').toLowerCase(); })(rwS.q || '');
  var todos = rwItens().filter(function(p){
    if (!q) return true;
    return (typeof normNome === 'function' ? normNome : function(x){ return String(x || '').toLowerCase(); })([p.cliente, p.titulo, p.tipoPeca, p.numero, p.revisor && p.revisor.nome, p.criadoPor && p.criadoPor.nome].join(' ')).indexOf(q) >= 0;
  });
  var por = { comigo: [], andamento: [], concluida: [] };
  todos.forEach(function(p){ por[rwClasse(p)].push(p); });
  Object.keys(por).forEach(function(k){ rwOrdem(k, por[k]); });
  return por;
}
function rwCartao(p){
  var ult = p.versoes && p.versoes.length ? p.versoes[p.versoes.length - 1].n : 0, par = rwParadaDias(p), ac = rwAcao(p), cls = rwClasse(p);
  var meta = '<span class="rw-est rw-e-' + p.estado + '">' + escapeHtml(RW_ROTULO[p.estado] || p.estado) + '</span>' +
    (p.prazo ? '<span class="rw-pz">prazo ' + escapeHtml(fmtData(p.prazo)) + '</span>' : '') +
    (par ? '<span class="rw-par">parada há ' + par + ' dias úteis</span>' : '');
  var av = !p.casoId, ref = p.casoId || p.id;   /* peça avulsa: a chave é o id da petição */
  return '<div class="rw-card rw-c-' + cls + (par ? ' rw-parada' : '') + '"><div class="rw-t"><b>' + escapeHtml((av ? p.cliente || p.numero : p.cliente) || 'Sem nome') + '</b><span class="rw-tag">' + escapeHtml(av ? p.tipoPeca || 'Peça' : 'Inicial') + '</span></div>' +
    '<div class="rw-s">' + escapeHtml(p.titulo || 'Petição') + (ult ? ' · v' + ult : '') + (av && p.numero ? ' · ' + escapeHtml(p.numero) : '') + '</div>' +
    '<div class="rw-q">' + escapeHtml(rwQuem(p)) + '</div><div class="rw-m">' + meta + '</div>' +
    '<div class="rw-b"><button type="button" class="btn ' + (cls === 'comigo' ? 'btn-primary' : '') + '" data-rw="abrir" data-id="' + escapeHtml(ref) + '">' + ac + '</button>' +
    (ult ? '<button type="button" class="btn" data-rw="leitor" data-id="' + escapeHtml(p.id) + '">Abrir leitor</button>' : '') + (typeof cvBotao === 'function' ? cvBotao('rev', ref, av ? (p.tipoPeca || 'Peça') + ' — ' + (p.cliente || p.numero || '') : 'Petição de ' + (p.cliente || '')) : '') + '</div></div>';
}
function rwVazio(f){
  var t = { comigo: ['Nada para você agora', 'Quando alguém enviar uma petição para você revisar, ou devolver uma sua para ajustes, ela aparece aqui.'],
    andamento: ['Nenhuma revisão em andamento', 'As petições que você enviou e estão com outra pessoa aparecem aqui.'],
    concluida: ['Nenhuma petição protocolada ainda', 'Depois de protocolada, a petição fica guardada aqui para consulta.'] }[f];
  return '<div class="rw-vazio"><b>' + t[0] + '</b><span>' + t[1] + '</span></div>';
}
function rwAjudaHtml(){
  return '<div class="rw-ajuda"><b>Como funciona</b><ol><li>Em “＋ Enviar para revisão” (ou na ficha da Inicial) você escolhe a Inicial, ou o processo e o tipo de peça (agravo, apelação…), e envia o arquivo para um advogado.</li><li>O revisor comenta no leitor e devolve ou aprova.</li><li>Quem escreveu ajusta, envia de novo e, aprovada, protocola.</li></ol>' +
    '<span>Tudo o que está em revisão aparece nesta tela, Inicial ou outra peça. “Parada” = 2 dias úteis sem andamento.</span></div>';
}
function rwRender(){
  var w = qs('rwWrap'); if (!w) return; rwCss();
  var por = rwLista(), foco = document.activeElement && document.activeElement.id === 'rwBusca', total = rwItens().length;
  var chips = [['comigo', 'Comigo'], ['andamento', 'Em andamento'], ['concluida', 'Concluídas']].map(function(f){
    return '<button type="button" class="rw-chip' + (rwS.filtro === f[0] ? ' on' : '') + (f[0] === 'comigo' && por.comigo.length ? ' rw-pede' : '') + '" data-rw="filtro" data-v="' + f[0] + '">' + f[1] + ' (' + por[f[0]].length + ')</button>';
  }).join('');
  var lista = por[rwS.filtro];
  w.innerHTML = '<div class="rw-wrap"><div class="rw-h"><div><b>Revisões</b><span>' + total + (total === 1 ? ' petição' : ' petições') + ' · Iniciais e outras peças</span></div>' +
    '<div class="rw-hb"><button type="button" class="btn" data-rw="ajuda" aria-label="Como funciona">?</button><button type="button" class="btn btn-primary" data-rw="nova">＋ Enviar para revisão</button></div></div>' +
    (rwS.ajuda ? rwAjudaHtml() : '') +
    '<div class="rw-barra"><input type="text" id="rwBusca" placeholder="Buscar por cliente, arquivo ou pessoa" autocomplete="off" value="' + escapeHtml(rwS.q) + '"></div>' +
    '<div class="rw-chips">' + chips + '</div>' +
    '<div id="rwCorpo" class="rw-lista">' + (lista.length ? lista.map(rwCartao).join('') : rwVazio(rwS.filtro)) + '</div></div>';
  if (foco){ var b = qs('rwBusca'); if (b){ b.focus(); var n = b.value.length; try{ b.setSelectionRange(n, n); }catch(e){} } }
}
function rwBadge(){
  var e = qs('menuNRevisoes'); if (!e) return; var n = rwComigoN();
  e.textContent = n > 0 ? String(n) : '';
  e.className = 'dr-n' + (n > 0 ? ' red' : '');
}
/* chamada quando a lista de petições muda (cliente/peticoes.js) e ao abrir a aba */
function rwAtualizar(){ rwBadge(); if (typeof activeTab !== 'undefined' && activeTab === 'revisoes') rwRender(); }
function rwTabAbrir(){
  rwCss(); rwRender();
  if (typeof ptCarregar === 'function') Promise.resolve(ptCarregar()).then(rwAtualizar, rwAtualizar);
}
/* ---------- escolher a Inicial para enviar à revisão ---------- */
function rwPickAbrir(){
  rwS.pickQ = '';
  var ov = sgMontar('overlayRwNova', 'Enviar para revisão');
  if (!ov.getAttribute('data-rwov')){
    ov.setAttribute('data-rwov', '1');
    ov.addEventListener('input', function(e){ if (e.target && e.target.id === 'rwPickBusca'){ rwS.pickQ = e.target.value; rwPickLista(); } });
  }
  ov.classList.add('show');
  rwPickDesenhar();
}
function rwPickDesenhar(){
  var peca = rwS.pickModo === 'peca';
  qs('overlayRwNovaC').innerHTML = '<div class="rw-pick"><div class="rw-chips" style="margin:0"><button type="button" class="rw-chip' + (!peca ? ' on' : '') + '" data-rw="pmodo" data-v="inicial">Inicial</button><button type="button" class="rw-chip' + (peca ? ' on' : '') + '" data-rw="pmodo" data-v="peca">Outra peça</button></div>' +
    '<p class="rw-s">' + (peca ? 'Agravo, apelação, interlocutória… Escolha o processo; o tipo da peça e o arquivo você informa na tela seguinte.' : 'Escolha a Inicial. Você anexa o arquivo na tela seguinte.') + '</p>' +
    '<input type="text" id="rwPickBusca" placeholder="Buscar por cliente ou número do processo" autocomplete="off" value="' + escapeHtml(rwS.pickQ) + '"><div id="rwPickLista" class="rw-pick-l"></div></div>';
  rwPickLista();
}
function rwProcessos(){
  var nn = typeof normNome === 'function' ? normNome : function(x){ return String(x || '').toLowerCase(); }, q = nn(rwS.pickQ || ''), qd = String(rwS.pickQ || '').replace(/\D/g, '');
  return (typeof prDocs !== 'undefined' ? prDocs : []).filter(function(d){ return d && d.numero && !d.arquivado && String(d.numero).replace(/\D/g, '').length >= 10; }).filter(function(d){
    if (!q) return true; return nn([d.partes, rwClientesDe(d), d.numero].join(' ')).indexOf(q) >= 0 || (qd.length >= 4 && String(d.numero).replace(/\D/g, '').indexOf(qd) >= 0);
  }).sort(function(a, b){ return String(a.partes || a.numero).localeCompare(String(b.partes || b.numero), 'pt-BR'); });
}
function rwClientesDe(d){ try{ return (idsValidos(d.clienteIds || []).map(nomeCliente).filter(Boolean)).join(', '); }catch(e){ return ''; } }
function rwPickLista(){
  var el = qs('rwPickLista'); if (!el) return;
  if (rwS.pickModo === 'peca') return rwPickListaProc(el);
  var nn = typeof normNome === 'function' ? normNome : function(x){ return String(x || '').toLowerCase(); }, q = nn(rwS.pickQ || '');
  var l = casoAtivos().filter(function(c){ return !q || nn([c.cliente, c.numeroProcesso].join(' ')).indexOf(q) >= 0; })
    .sort(function(a, b){ return String(a.cliente || '').localeCompare(String(b.cliente || ''), 'pt-BR'); });
  var corte = l.slice(0, 30);
  el.innerHTML = corte.length ? corte.map(function(c){
    var p = typeof ptDoCaso === 'function' ? ptDoCaso(c.id) : null, sub = [c.numeroProcesso, STATUS_LABEL[statusDe(c)]].filter(Boolean).join(' · ');
    return '<button type="button" class="rw-pick-i" data-rw="pick" data-id="' + escapeHtml(c.id) + '"><span><b>' + escapeHtml(c.cliente || 'Sem nome') + '</b><small>' + escapeHtml(sub) + '</small></span>' +
      (p && p.estado !== 'protocolada' ? '<span class="rw-est rw-e-' + p.estado + '">' + escapeHtml(RW_ROTULO[p.estado]) + '</span>' : '<span class="rw-ir">Enviar ›</span>') + '</button>';
  }).join('') + (l.length > corte.length ? '<p class="rw-s">Mostrando 30 de ' + l.length + '. Digite para filtrar.</p>' : '') : '<p class="rw-s">Nenhuma Inicial encontrada. Cadastre a Inicial na aba Iniciais primeiro.</p>';
}
function rwPickListaProc(el){
  var l = rwProcessos(), corte = l.slice(0, 30);
  if (typeof prOk !== 'undefined' && !prOk && typeof prCarregar === 'function' && !rwS.carregandoPr){ rwS.carregandoPr = true; Promise.resolve(prCarregar()).then(function(){ rwS.carregandoPr = false; rwPickLista(); }, function(){ rwS.carregandoPr = false; }); }
  el.innerHTML = corte.length ? corte.map(function(d){
    var cli = rwClientesDe(d);
    return '<button type="button" class="rw-pick-i" data-rw="pickproc" data-n="' + escapeHtml(d.numero) + '"><span><b>' + escapeHtml(cli || d.partes || 'Sem nome') + '</b><small>' + escapeHtml([d.numero, cli && d.partes ? d.partes : ''].filter(Boolean).join(' · ')) + '</small></span><span class="rw-ir">Escolher ›</span></button>';
  }).join('') + (l.length > corte.length ? '<p class="rw-s">Mostrando 30 de ' + l.length + '. Digite para filtrar.</p>' : '') : '<p class="rw-s">' + (typeof prOk !== 'undefined' && !prOk ? 'Carregando os processos…' : 'Nenhum processo encontrado. Cadastre o processo na aba Processos primeiro.') + '</p>';
}
/* ---------- cliques e busca ---------- */
document.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-rw]') : null; if (!b) return;
  var a = b.getAttribute('data-rw'), id = b.getAttribute('data-id');
  if (a === 'filtro'){ rwS.filtro = b.getAttribute('data-v'); rwRender(); }
  else if (a === 'ajuda'){ rwS.ajuda = !rwS.ajuda; rwRender(); }
  else if (a === 'abrir') ptAbrir(id);
  else if (a === 'leitor') leiAbrir(id);
  else if (a === 'nova') rwPickAbrir();
  else if (a === 'pick'){ var ov = qs('overlayRwNova'); if (ov) ov.classList.remove('show'); ptAbrir(id); }
  else if (a === 'pmodo'){ rwS.pickModo = b.getAttribute('data-v') === 'peca' ? 'peca' : 'inicial'; rwS.pickQ = ''; rwPickDesenhar(); }
  else if (a === 'pickproc'){
    var num = b.getAttribute('data-n'), d = (typeof prDocs !== 'undefined' ? prDocs : []).filter(function(x){ return x.numero === num; })[0]; if (!d) return;
    var ov2 = qs('overlayRwNova'); if (ov2) ov2.classList.remove('show');
    ptAbrirNova({ processo: String(d.numero).replace(/\D/g, ''), numero: d.numero, cliente: rwClientesDe(d) || d.partes || '' });
  }
});
document.addEventListener('input', function(e){ if (e.target && e.target.id === 'rwBusca'){ rwS.q = e.target.value; rwRender(); } });
/* Central de atenção: o proprietário vê as revisões paradas de outras pessoas (as dele já aparecem como "Revisar/Ajustar/Protocolar") */
function rwAtencao(){
  if (rwEu().papel !== 'proprietario') return [];
  var l = rwItens().filter(function(p){ return rwClasse(p) !== 'comigo' && rwClasse(p) !== 'concluida' && rwParadaDias(p) > 0; }); return l.length ? [{ n: l.length, dias: Math.max.apply(null, l.map(rwParadaDias)) }] : [];
}
function rwCentralChip(x){
  return '<div class="stall-chip pt-central" data-ir-aba="revisoes"><div class="up-data"><b>' + x.n + '</b><span>revisões</span></div>' +
    '<div class="up-top"><span>Revisões paradas <span class="est est-atraso">' + (x.n === 1 ? '1 parada' : x.n + ' paradas') + ' há ' + x.dias + ' dias úteis ou mais</span></span></div>' +
    '<div class="up-when">Sem andamento há mais de 2 dias úteis · toque para abrir</div></div>';
}
function rwCss(){
  if (qs('rwCss')) return;
  var st = document.createElement('style'); st.id = 'rwCss';
  st.textContent = '.rw-wrap{width:100%;box-sizing:border-box;padding:4px 0 90px}.rw-h{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:6px 0 10px}.rw-h>div:first-child{display:flex;flex-direction:column}.rw-h b{font-size:var(--t5,18px)}.rw-h span{font-size:var(--t2);color:var(--ink-soft)}.rw-hb{display:flex;gap:8px;align-items:center}' +
    '.rw-barra input,.rw-pick input{width:100%;box-sizing:border-box;min-height:42px;border:1px solid var(--border);border-radius:12px;padding:8px 12px;font:inherit;background:var(--surface);color:var(--ink)}.rw-chips{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}' +
    '.rw-chip{border:1.5px solid var(--border);border-radius:99px;background:transparent;color:inherit;font:inherit;font-size:var(--t2);padding:6px 14px;min-height:38px;cursor:pointer}.rw-chip.on{background:var(--ink,#0f1011);color:var(--bg,#fff);border-color:var(--ink,#0f1011);font-weight:700}.rw-chip.rw-pede:not(.on){border-color:#c0392b;color:#c0392b;font-weight:700}' +
    '.rw-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px}.rw-card{border:1px solid var(--border);border-left:5px solid #CB863F;border-radius:12px;background:var(--surface);padding:12px 14px;display:flex;flex-direction:column;gap:4px;min-width:0}.rw-c-comigo{border-left-color:#c0392b}.rw-c-concluida{border-left-color:#1F8A4C}.rw-parada{background:rgba(192,57,43,.07)}' +
    '.rw-t{display:flex;gap:8px;align-items:center;justify-content:space-between}.rw-t b{overflow-wrap:anywhere}.rw-tag{font-size:var(--t1);font-weight:700;background:var(--surface-2);border-radius:8px;padding:2px 8px;white-space:nowrap}.rw-s{font-size:var(--t2);color:var(--ink-soft);overflow-wrap:anywhere}.rw-q{font-size:var(--t2)}' +
    '.rw-m{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:2px}.rw-est{display:inline-block;border-radius:999px;padding:3px 10px;font-size:var(--t1);font-weight:700;background:var(--surface-2);white-space:nowrap}.rw-e-a_corrigir{background:#FBEFD2;color:#8A5A0B}.rw-e-devolvida{background:#FDE3E3;color:#B42323}.rw-e-aprovada{background:#DDF3E5;color:#16683A}.rw-e-protocolada{background:#E3E8FB;color:#2F3E9E}' +
    '.rw-pz{font-size:var(--t2);color:var(--ink-soft)}.rw-par{font-size:var(--t1);font-weight:700;color:#c0392b}.rw-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.rw-b .btn{min-height:40px}' +
    '.rw-vazio,.rw-ajuda{display:flex;flex-direction:column;gap:4px;border:1px dashed var(--border);border-radius:12px;padding:16px;color:var(--ink-soft);grid-column:1/-1}.rw-vazio b,.rw-ajuda b{color:var(--ink)}.rw-ajuda{margin:0 0 10px}.rw-ajuda ol{margin:4px 0 4px 18px;padding:0}' +
    '.rw-pick{display:flex;flex-direction:column;gap:8px}.rw-pick-l{display:flex;flex-direction:column;gap:6px;max-height:55vh;overflow:auto}.rw-pick-i{flex-shrink:0;display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;border:1px solid var(--border);border-radius:12px;background:var(--surface);color:inherit;font:inherit;padding:10px 12px;min-height:48px;cursor:pointer}.rw-pick-i span:first-child{display:flex;flex-direction:column;min-width:0}.rw-pick-i b,.rw-pick-i small{overflow-wrap:anywhere}.rw-pick-i small{color:var(--ink-soft)}.rw-ir{font-weight:700;color:var(--accent)}';
  document.head.appendChild(st);
}
/* para os testes (o código do app roda dentro de um fechamento) */
window.rwTeste = { diasUteis: rwDiasUteis, parada: rwParadaDias, hoje: rwHojeISO };
