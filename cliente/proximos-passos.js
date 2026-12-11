/* Aba PRÓXIMOS PASSOS (menu lateral): o que fazer em cada processo, escrito pela equipe e CONFERIDO por advogado/proprietário.
   Fluxo: quem escreve (normalmente a estagiária) digita 3 campos (processo, o que fazer, prazo) → "A conferir" → o advogado do processo
   (ou o proprietário) responde De acordo / Ajustar / Dúvida → De acordo cria a tarefa em Delegadas e, havendo prazo, na Agenda → ao concluir, "Feito".
   Dados: coleção `proximosPassos` (pbApi /api/db/proximosPassos). Quem pode o quê é decidido no servidor (src/politica.js, checarPasso).
   Mesmas ideias da aba Revisões: listas "Comigo / Em andamento / Feitos", número vermelho no menu, "parado" = 2 dias úteis sem andamento. Prefixo pp. */
var ppS = { docs: [], ok: false, carregando: false, filtro: '', q: '', ajuda: false, f: null, pickQ: '', nota: null };
/* PASSOS PRONTOS de execução: toque e o "o que fazer" e as observações já vêm escritos (a pessoa ajusta o que precisar) */
var PP_PRONTOS = [
  { k: 'SISBAJUD', nome: 'SISBAJUD · penhora de contas', titulo: 'Pedir penhora online de contas e aplicações via SISBAJUD', detalhe: 'Usar o valor atualizado do débito (aba Atualização). Conferir CPF/CNPJ do executado e se há bloqueio anterior.' },
  { k: 'RENAJUD', nome: 'RENAJUD · veículos', titulo: 'Pedir pesquisa e restrição de veículos via RENAJUD', detalhe: 'Pedir a consulta de veículos em nome do executado e, se houver, a restrição de transferência (e a penhora, se compensar).' },
  { k: 'INFOJUD', nome: 'INFOJUD · Receita Federal', titulo: 'Pedir consulta de declarações do executado via INFOJUD', detalhe: 'Pedir as últimas declarações de imposto de renda para localizar bens e rendimentos.' },
  { k: 'SNIPER', nome: 'SNIPER · pesquisa de bens', titulo: 'Pedir pesquisa patrimonial via SNIPER', detalhe: 'Pedir o cruzamento de bases para localizar bens, vínculos e endereços do executado.' },
  { k: 'SERP-JUD', nome: 'SERP-Jud · imóveis', titulo: 'Pedir pesquisa de imóveis do executado via SERP-Jud', detalhe: 'Pedir a pesquisa nos cartórios de registro de imóveis e, achando, a averbação da penhora.' },
  { k: 'SERASAJUD', nome: 'SERASAJUD · negativação', titulo: 'Pedir inclusão do executado nos cadastros de inadimplentes via SERASAJUD', detalhe: 'Pedir a negativação do executado (e, se for o caso, o protesto da decisão).' },
  { k: 'CNIB', nome: 'CNIB · indisponibilidade', titulo: 'Pedir indisponibilidade de bens imóveis via CNIB', detalhe: 'Pedir a indisponibilidade quando o executado tiver imóveis e a penhora direta ainda não for possível.' }
];
function ppPronto(k){ for (var i = 0; i < PP_PRONTOS.length; i++) if (PP_PRONTOS[i].k === k) return PP_PRONTOS[i]; return null; }
var PP_ROTULO = { a_conferir: 'A conferir', de_acordo: 'De acordo', ajustar: 'Ajustar', duvida: 'Dúvida', feito: 'Feito' };

function ppEu(){ return (typeof esS !== 'undefined' && esS.eu) || window.__horusEu || {}; }
function ppConfere(){ var p = ppEu().papel; return p === 'proprietario' || p === 'advogado'; }
function ppNorm(x){ return (typeof normNome === 'function' ? normNome : function(v){ return String(v || '').toLowerCase(); })(x); }
function ppPrim(n){ return String(n || '').trim().split(/\s+/)[0] || ''; }
function ppDoc(id){ for (var i = 0; i < ppS.docs.length; i++) if (ppS.docs[i].id === id) return ppS.docs[i]; return null; }
function ppSemId(d){ var o = {}; Object.keys(d).forEach(function(k){ if (k !== 'id') o[k] = d[k]; }); return o; }
function ppCarregar(){
  if (!window.__SERVIDOR){ ppS.ok = true; return Promise.resolve(); }
  ppS.carregando = true;
  return (window.__horusListarTudo ? window.__horusListarTudo('proximosPassos') : pbApi('/api/db/proximosPassos')).then(function(r){
    ppS.docs = (r.docs || []).map(function(d){ var x = d.data || {}; x.id = d.id; return x; }); ppS.ok = true; ppS.carregando = false; ppAtualizar();
  }).catch(function(){ ppS.ok = true; ppS.carregando = false; ppAtualizar(); });
}
function ppGravar(d){
  d.atualizadoEm = new Date().toISOString();
  if (d.id) return pbApi('/api/db/proximosPassos/' + encodeURIComponent(d.id), 'PUT', ppSemId(d)).then(function(r){ var x = Object.assign({}, d, r && r.doc ? r.doc : {}); x.id = d.id; ppS.docs = ppS.docs.map(function(y){ return y.id === d.id ? x : y; }); return x; });
  return pbApi('/api/db/proximosPassos', 'POST', ppSemId(d)).then(function(j){ d.id = j.id; ppS.docs.push(d); return d; });
}
/* 'comigo' = a próxima ação é minha; 'andamento' = está com outra pessoa; 'feito' */
function ppClasse(p){
  if (p.status === 'feito') return 'feito';
  var eu = ppEu(); if (!eu.id) return 'andamento';
  if (p.status === 'a_conferir') return ppConfere() ? 'comigo' : 'andamento';
  return p.criadoPor === eu.id ? 'comigo' : 'andamento';   // devolvido ou aprovado: quem escreveu age (ajustar / executar)
}
function ppComigoN(){ return ppS.docs.filter(function(p){ return ppClasse(p) === 'comigo'; }).length; }
function ppParadaDias(p){
  if (p.status === 'feito' || typeof rwDiasUteis !== 'function') return 0;
  var n = rwDiasUteis(p.atualizadoEm); return n >= (typeof RW_PARADA_DIAS !== 'undefined' ? RW_PARADA_DIAS : 2) ? n : 0;
}
function ppVencido(p){ return p.status !== 'feito' && !!p.prazo && p.prazo < todayISO(); }
function ppOrdem(l){
  return l.sort(function(a, b){ var pa = a.prazo || '9999', pb = b.prazo || '9999'; return pa !== pb ? pa.localeCompare(pb) : String(a.atualizadoEm || '').localeCompare(String(b.atualizadoEm || '')); });
}
function ppLista(){
  var q = ppNorm(ppS.q || ''), por = { comigo: [], andamento: [], feito: [] };
  ppS.docs.forEach(function(p){
    if (q && ppNorm([p.partes, p.processo, p.titulo, p.detalhe, p.autorNome].join(' ')).indexOf(q) < 0) return;
    por[ppClasse(p)].push(p);
  });
  Object.keys(por).forEach(function(k){ if (k === 'feito') por[k].sort(function(a, b){ return String(b.feitoEm || b.atualizadoEm || '').localeCompare(String(a.feitoEm || a.atualizadoEm || '')); }); else ppOrdem(por[k]); });
  return por;
}
function ppQuem(p){
  var aut = ppPrim(p.autorNome) || 'alguém', conf = ppPrim(p.conferidoNome);
  if (p.status === 'a_conferir') return 'Escrito por ' + aut + ' · espera conferência';
  if (p.status === 'ajustar') return 'Ajustes pedidos por ' + (conf || 'quem conferiu') + ' · com ' + aut;
  if (p.status === 'duvida') return 'Dúvida de ' + (conf || 'quem conferiu') + ' · com ' + aut;
  if (p.status === 'de_acordo') return 'Aprovado por ' + (conf || 'quem conferiu') + ' · para ' + aut + ' fazer';
  return 'Feito por ' + (ppPrim(p.feitoNome) || aut);
}
function ppCartao(p, semProc){
  var cls = ppClasse(p), par = ppParadaDias(p), venc = ppVencido(p), eu = ppEu(), meu = p.criadoPor === eu.id, b = '';
  if (p.status === 'a_conferir' && ppConfere()){
    b += '<button type="button" class="btn btn-primary" data-pp="deacordo" data-id="' + escapeHtml(p.id) + '">De acordo</button>' +
      '<button type="button" class="btn" data-pp="ajustar" data-id="' + escapeHtml(p.id) + '">Ajustar</button>' +
      '<button type="button" class="btn" data-pp="duvida" data-id="' + escapeHtml(p.id) + '">Dúvida</button>';
  }
  if ((p.status === 'ajustar' || p.status === 'duvida') && meu) b += '<button type="button" class="btn btn-primary" data-pp="editar" data-id="' + escapeHtml(p.id) + '">Corrigir e reenviar</button>';
  if (p.status === 'de_acordo' && (meu || ppConfere())) b += '<button type="button" class="btn ' + (meu ? 'btn-primary' : '') + '" data-pp="feito" data-id="' + escapeHtml(p.id) + '">Marcar como feito</button>';
  var mais = '';   /* Editar e Excluir ficam atrás do "⋯": o cartão mostra só o que se faz no dia a dia */
  if (p.status === 'a_conferir' && meu) mais += '<button type="button" class="btn" data-pp="editar" data-id="' + escapeHtml(p.id) + '">Editar</button>';
  if (p.status !== 'de_acordo' && p.status !== 'feito' && (meu || eu.papel === 'proprietario')) mais += '<button type="button" class="btn" data-pp="excluir" data-id="' + escapeHtml(p.id) + '">Excluir</button>';
  if (typeof cvBotao === 'function') b += cvBotao('passo', p.id, p.titulo || '');
  if (mais) b += '<details class="pp-mais"><summary class="btn" aria-label="Mais ações" title="Mais ações">⋯</summary><div class="pp-mm">' + mais + '</div></details>';
  var meta = '<span class="pp-est pp-e-' + p.status + '">' + escapeHtml(PP_ROTULO[p.status] || p.status) + '</span>' + (p.medida ? '<span class="pp-pz">' + escapeHtml(p.medida) + '</span>' : '') +
    (p.prazo ? '<span class="pp-pz' + (venc ? ' pp-venc' : '') + '">prazo ' + escapeHtml(fmtData(p.prazo)) + (venc ? ' · vencido' : '') + '</span>' : '<span class="pp-pz">sem prazo</span>') +
    (par && p.status === 'a_conferir' ? '<span class="pp-par">parado há ' + par + ' dias úteis</span>' : '');
  return '<div class="pp-card pp-c-' + cls + (par && p.status === 'a_conferir' ? ' pp-parado' : '') + '">' + (semProc ? '' : '<div class="pp-t"><b>' + escapeHtml(p.partes || p.processo || 'Processo') + '</b></div>' +
    (p.processo ? '<div class="pp-s">' + escapeHtml(p.processo) + '</div>' : '')) +
    '<div class="pp-x">' + escapeHtml(p.titulo || '') + '</div>' +
    (p.detalhe ? '<div class="pp-s">' + escapeHtml(p.detalhe) + '</div>' : '') +
    ((p.status === 'ajustar' || p.status === 'duvida') && p.nota ? '<div class="pp-nota"><b>' + (p.status === 'duvida' ? 'Dúvida' : 'Ajustar') + ':</b> ' + escapeHtml(p.nota) + '</div>' : '') +
    ((typeof dkAnexoHtml === 'function') ? dkAnexoHtml('passo:' + p.id, p.processo) : '') +
    '<div class="pp-q">' + escapeHtml(ppQuem(p)) + '</div><div class="pp-m">' + meta + '</div>' +
    (b ? '<div class="pp-b">' + b + '</div>' : '') + '</div>';
}
function ppVazio(f){
  var t = { comigo: ['Nada para você agora', ppConfere() ? 'Quando alguém enviar um passo para conferência, ele aparece aqui.' : 'Quando um advogado devolver um passo para ajustes, ou aprovar, ele aparece aqui.'],
    andamento: ['Nenhum passo em andamento', 'Os passos que estão com outra pessoa aparecem aqui.'],
    feito: ['Nenhum passo feito ainda', 'Depois de marcado como feito, o passo fica guardado aqui para consulta.'] }[f];
  return '<div class="pp-vazio"><b>' + t[0] + '</b><span>' + t[1] + '</span></div>';
}
function ppAjudaHtml(){
  return '<div class="pp-ajuda"><b>Como funciona</b><ol><li>Toque em “＋ Novo passo”: escolha o processo, escreva o que fazer e o prazo.</li><li>O advogado do processo (ou o proprietário) responde: De acordo, Ajustar ou Dúvida.</li><li>Com “De acordo”, a tarefa vai para Delegadas e, havendo prazo, para a Agenda. Quando fizer, toque em “Marcar como feito”.</li></ol>' +
    '<span>“Parado” = 2 dias úteis sem conferência.</span></div>';
}
function ppRender(){
  var w = qs('ppWrap'); if (!w) return; ppCss();
  var por = ppLista(), foco = document.activeElement && document.activeElement.id === 'ppBusca', total = ppS.docs.length;
  var f = ppS.filtro || (por.comigo.length ? 'comigo' : (por.andamento.length ? 'andamento' : 'comigo'));
  var chips = [['comigo', 'Comigo'], ['andamento', 'Em andamento'], ['feito', 'Feitos']].map(function(x){
    return '<button type="button" class="pp-chip' + (f === x[0] ? ' on' : '') + (x[0] === 'comigo' && por.comigo.length ? ' pp-pede' : '') + '" data-pp="filtro" data-v="' + x[0] + '">' + x[1] + ' (' + por[x[0]].length + ')</button>';
  }).join('');
  var lista = por[f];
  w.innerHTML = '<div class="pp-wrap"><div class="pp-h"><div><b>Próximos passos</b><span>' + total + (total === 1 ? ' passo' : ' passos') + ' · o que fazer em cada processo</span></div>' +
    '<div class="pp-hb"><button type="button" class="btn" data-pp="ajuda" aria-label="Como funciona">?</button><button type="button" class="btn btn-primary" data-pp="novo">＋ Novo passo</button></div></div>' +
    (ppS.ajuda ? ppAjudaHtml() : '') +
    '<div class="pp-barra"><input type="text" id="ppBusca" placeholder="Buscar por cliente, processo ou texto" autocomplete="off" value="' + escapeHtml(ppS.q) + '"></div>' +
    '<div class="pp-chips">' + chips + '</div>' +
    '<div id="ppCorpo" class="pp-lista">' + (!ppS.ok ? '<div class="pp-vazio"><b>Carregando…</b></div>' : (lista.length ? lista.map(ppCartao).join('') : ppVazio(f))) + '</div></div>';
  if (foco){ var b = qs('ppBusca'); if (b){ b.focus(); var n = b.value.length; try{ b.setSelectionRange(n, n); }catch(e){} } }
}
function ppBadge(){
  var e = qs('menuNPassos'); if (!e) return; var n = ppComigoN();
  e.textContent = n > 0 ? String(n) : '';
  e.className = 'dr-n' + (n > 0 ? ' red' : '');
}
function ppAtualizar(){ ppBadge(); if (typeof activeTab !== 'undefined' && activeTab === 'passos') ppRender(); try{ if (typeof prEquipeAtualizar === 'function') prEquipeAtualizar(); }catch(e){} }
/* ---------- na ficha do processo (aba "Passos"): os passos deste processo e o botão de escrever um novo já com o processo escolhido ---------- */
function ppDigs(n){ return String(n || '').replace(/\D/g, ''); }
function ppDoProcesso(num){ var d = ppDigs(num); return d ? ppS.docs.filter(function(p){ return ppDigs(p.processo) === d; }) : []; }
function ppAbertosDoProcesso(num){ return ppDoProcesso(num).filter(function(p){ return p.status !== 'feito'; }).length; }
function ppFichaHtml(r){
  ppCss(); var num = r.num, l = ppDoProcesso(num).sort(function(a, b){ return (a.status === 'feito') - (b.status === 'feito') || String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || '')); });
  var partes = (typeof prPartes === 'function' ? prPartes(r) : '') || '';
  return '<div class="pp-wrap pp-ficha"><div class="pp-h"><div><b>Próximos passos deste processo</b><span>' + (l.length ? l.length + (l.length === 1 ? ' passo' : ' passos') : 'nenhum passo ainda') + '</span></div>' +
    '<div class="pp-hb"><button type="button" class="btn btn-primary" data-pp="novo-proc" data-n="' + escapeHtml(r.numero) + '" data-p="' + escapeHtml(partes) + '">＋ Novo passo</button></div></div>' +
    '<div class="pp-lista">' + (!ppS.ok ? '<div class="pp-vazio"><b>Carregando…</b></div>' : (l.length ? l.map(function(p){ return ppCartao(p, true); }).join('') : '<div class="pp-vazio"><b>Nenhum passo para este processo</b><span>Escreva o que precisa ser feito; o advogado confere e, com "De acordo", vira tarefa com prazo na Agenda.</span></div>')) + '</div></div>';
}
/* ---------- vindo da Publicação: "Escrever próximo passo" abre o formulário já com o processo, o prazo (se a publicação já tem) e um texto sugerido ---------- */
function ppDePublicacao(id){
  var p = typeof pbPub === 'function' ? pbPub(id) : null; if (!p) return;
  var num0 = p.numero || p.processo || '', d = ppDigs(num0), ex = (typeof prDocs !== 'undefined' ? prDocs : []).filter(function(x){ return d && ppDigs(x.numero) === d; })[0], num = (ex && ex.numero) || num0;
  var v = null, pz = null, pc = null; try{ v = pbVinculo(p.processo); pz = pbPrazoGrupo(p); pc = pbPecaPrincipal(pbPecasDe(p)); }catch(e){}
  var tipo = String(p.tipo || 'publicação'), quando = typeof fmtData === 'function' ? fmtData(p.data) : String(p.data || '');
  var partes = (ex && ex.partes) || (typeof pbNomeParte === 'function' ? pbNomeParte(p, v) : '') || '';
  ppForm(null, {
    processo: num, partes: partes,
    titulo: pc && pc.peca ? 'Fazer a peça: ' + pc.peca : 'Providência sobre ' + tipo.toLowerCase() + ' de ' + quando.slice(0, 5),
    prazo: pz && pz.data && pz.data >= todayISO() ? pz.data : '',
    detalhe: ('Publicação de ' + quando + ' (' + tipo + (p.orgao ? ' · ' + p.orgao : '') + '). ' + String(p.trecho || '')).slice(0, 600)
  });
}
function ppTabAbrir(){ ppCss(); ppS.filtro = ''; ppRender(); ppCarregar(); }
/* número no menu mesmo sem abrir a aba: carrega uma vez e a cada 2 minutos */
function ppIniciar(){
  if (!window.__SERVIDOR || ppS.timer) return;
  ppS.timer = setInterval(function(){ if (!document.hidden) ppCarregar(); }, 120000);
  ppCarregar();
}
/* ---------- novo passo / editar ---------- */
function ppProcessos(){
  var q = ppNorm(ppS.pickQ || ''), qd = String(ppS.pickQ || '').replace(/\D/g, '');
  return (typeof prDocs !== 'undefined' ? prDocs : []).filter(function(d){ return d && d.numero && !d.arquivado; }).filter(function(d){
    if (!q) return true; return ppNorm([d.partes, d.cliente, d.numero, d.orgao].join(' ')).indexOf(q) >= 0 || (qd.length >= 4 && String(d.numero).replace(/\D/g, '').indexOf(qd) >= 0);
  }).sort(function(a, b){ return String(a.partes || a.numero).localeCompare(String(b.partes || b.numero), 'pt-BR'); });
}
function ppPickLista(){
  var el = qs('ppPickLista'); if (!el) return;
  var l = ppProcessos(), corte = l.slice(0, 30);
  el.innerHTML = corte.length ? corte.map(function(d){
    return '<button type="button" class="pp-pick-i" data-pp="pick" data-n="' + escapeHtml(d.numero) + '"><b>' + escapeHtml(d.partes || 'Sem partes') + '</b><small>' + escapeHtml(d.numero) + '</small></button>';
  }).join('') + (l.length > corte.length ? '<p class="pp-s">Mostrando 30 de ' + l.length + '. Digite para filtrar.</p>' : '') : '<p class="pp-s">' + (typeof prOk !== 'undefined' && !prOk ? 'Carregando os processos…' : 'Nenhum processo encontrado. Cadastre o processo na aba Processos primeiro.') + '</p>';
}
function ppFormHtml(){
  var f = ppS.f, hoje = todayISO();
  var proc = f.processo ? '<div class="pp-sel"><span><b>' + escapeHtml(f.partes || 'Processo') + '</b><small>' + escapeHtml(f.processo) + '</small></span><button type="button" class="btn" data-pp="trocar">Trocar</button></div>' :
    '<input type="text" id="ppPickBusca" placeholder="Buscar por cliente ou número do processo" autocomplete="off" value="' + escapeHtml(ppS.pickQ) + '"><div id="ppPickLista" class="pp-pick-l"></div>';
  return '<div class="pp-form">' +
    (f.nota ? '<div class="pp-nota"><b>' + (f.statusAntes === 'duvida' ? 'Dúvida' : 'Ajustar') + ':</b> ' + escapeHtml(f.nota) + '</div>' : '') +
    '<label class="pp-lb">1. Processo</label>' + proc +
    '<label class="pp-lb">Passo pronto (opcional)</label><div class="pp-prontos">' + PP_PRONTOS.map(function(x){ return '<button type="button" class="pp-chip' + (f.medida === x.k ? ' on' : '') + '" data-pp="pronto" data-k="' + escapeHtml(x.k) + '" aria-pressed="' + (f.medida === x.k) + '">' + escapeHtml(x.nome) + '</button>'; }).join('') + '</div>' +
    '<label class="pp-lb" for="ppTitulo">2. O que fazer</label><textarea id="ppTitulo" rows="3" maxlength="600" placeholder="Ex.: Pedir penhora via SISBAJUD do valor atualizado">' + escapeHtml(f.titulo) + '</textarea>' +
    '<label class="pp-lb" for="ppPrazo">3. Prazo (opcional)</label><input type="date" id="ppPrazo" min="' + hoje + '" value="' + escapeHtml(f.prazo) + '">' +
    '<label class="pp-lb" for="ppDetalhe">Observações (opcional)</label><textarea id="ppDetalhe" rows="2" maxlength="1200" placeholder="Pontos de atenção, onde achar a informação…">' + escapeHtml(f.detalhe) + '</textarea>' +
    '<div class="pp-b"><button type="button" class="btn btn-primary" data-pp="enviar">' + (f.id ? 'Reenviar para conferência' : 'Enviar para conferência') + '</button></div></div>';
}
function ppForm(p, pre){
  ppCss();   // o formulário também abre de fora da aba (publicação, ficha do processo)
  if (typeof prOk !== 'undefined' && !prOk && typeof prCarregar === 'function') prCarregar().then(function(){ ppPickLista(); });
  ppS.pickQ = '';
  ppS.f = p ? { id: p.id, medida: p.medida || '', processo: p.processo || '', partes: p.partes || '', titulo: p.titulo || '', prazo: p.prazo || '', detalhe: p.detalhe || '', nota: p.nota || '', statusAntes: p.status } : { id: '', processo: '', partes: '', titulo: '', prazo: '', detalhe: '', nota: '', statusAntes: '', medida: '' };
  if (!p && pre){ ppS.f.processo = pre.processo || ''; ppS.f.partes = pre.partes || ''; ppS.f.titulo = pre.titulo || ''; ppS.f.prazo = pre.prazo || ''; ppS.f.detalhe = pre.detalhe || ''; }   // passo novo já com o processo (e, vindo de uma publicação, com o texto sugerido)
  var ov = sgMontar('overlayPpNovo', 'Próximo passo');
  if (!ov.getAttribute('data-ppov')){
    ov.setAttribute('data-ppov', '1');
    ov.addEventListener('input', function(e){ if (e.target && e.target.id === 'ppPickBusca'){ ppS.pickQ = e.target.value; ppPickLista(); } });
  }
  ov.classList.add('show'); ppFormDesenhar();
}
function ppFormDesenhar(){ qs('overlayPpNovoC').innerHTML = ppFormHtml(); ppPickLista(); }
function ppPronto2(k){   /* aplica o passo pronto: troca o "o que fazer" e junta o texto de apoio às observações */
  ppFormLer(); var f = ppS.f, x = ppPronto(k); if (!f || !x) return;
  if (f.medida === k){ f.medida = ''; ppFormDesenhar(); return; }   // tocar de novo desmarca (o texto fica)
  var ant = ppPronto(f.medida);
  if (!String(f.titulo || '').trim() || (ant && f.titulo === ant.titulo)) f.titulo = x.titulo;   // o que a pessoa já escreveu no "o que fazer" não é apagado
  if (!String(f.detalhe || '').trim() || (ant && f.detalhe === ant.detalhe)) f.detalhe = x.detalhe; else if (f.detalhe.indexOf(x.detalhe) < 0) f.detalhe = f.detalhe + '\n' + x.detalhe;
  f.medida = k; ppFormDesenhar();
}
function ppFormLer(){ var f = ppS.f; if (!f) return; var t = qs('ppTitulo'), z = qs('ppPrazo'), d = qs('ppDetalhe'); if (t) f.titulo = t.value; if (z) f.prazo = z.value; if (d) f.detalhe = d.value; }
function ppEnviar(){
  ppFormLer(); var f = ppS.f; if (!f) return;
  if (!f.processo){ toast('Escolha o processo.'); return; }
  if (!String(f.titulo).trim()){ toast('Escreva o que fazer.'); var t = qs('ppTitulo'); if (t) t.focus(); return; }
  var eu = ppEu(), agora = new Date().toISOString();
  var base = f.id ? Object.assign({}, ppDoc(f.id)) : { criadoEm: agora, criadoPor: eu.id || '', autorNome: eu.nome || '', autorChave: (typeof dgMe === 'function' ? dgMe() : '') };
  var d = Object.assign(base, { processo: f.processo, partes: f.partes, titulo: String(f.titulo).trim(), prazo: f.prazo || '', detalhe: String(f.detalhe || '').trim(), medida: f.medida || '', status: 'a_conferir', reenviadoEm: agora });
  ppGravar(d).then(function(){
    var ov = qs('overlayPpNovo'); if (ov) ov.classList.remove('show');
    ppS.filtro = 'andamento'; if (ppConfere()) ppS.filtro = 'comigo'; ppAtualizar(); ppRender(); toast('Enviado para conferência.');
  }).catch(function(e){ toast('Não consegui salvar: ' + e.message); });
}
/* ---------- conferência ---------- */
function ppConferir(id, status, nota){
  var p = ppDoc(id); if (!p) return Promise.resolve();
  var eu = ppEu(), d = Object.assign({}, p, { status: status, nota: nota || '', conferidoPor: eu.id || '', conferidoNome: eu.nome || '', conferidoEm: new Date().toISOString() });
  if (status !== 'de_acordo') return ppGravar(d).then(function(){ ppAtualizar(); toast(status === 'duvida' ? 'Dúvida enviada.' : 'Pedido de ajuste enviado.'); }).catch(function(e){ toast('Não consegui salvar: ' + e.message); });
  /* de acordo: grava, depois cria a tarefa em Delegadas e (com prazo) o item na Agenda */
  return ppGravar(d).then(function(x){ return ppCriarTarefas(x).catch(function(e){ toast('Aprovado, mas não consegui criar a tarefa: ' + e.message); return x; }); }).then(function(){ ppAtualizar(); toast('De acordo. Tarefa criada.'); }).catch(function(e){ toast('Não consegui salvar: ' + e.message); });
}
function ppCriarTarefas(p){
  var eu = ppEu(), resp = p.autorChave || (p.criadoPor ? 'u:' + p.criadoPor : ''), por = (typeof dgMe === 'function' ? dgMe() : ''), agora = new Date().toISOString(), passos = [];
  var ex = (typeof prDocs !== 'undefined' ? prDocs : []).filter(function(x){ return x.numero === p.processo; })[0] || {}, cliente = p.partes || ex.partes || '';
  var campos = {};
  if (!p.delegadaId){
    passos.push(pbApi('/api/db/delegadas', 'POST', { titulo: p.titulo, cliente: cliente, clienteId: '', processo: p.processo, resp: resp, delegadoPor: por, prioridade: 'Média', status: 'afazer', trabalhar: '', fatal: p.prazo || '', obs: p.detalhe || '', passoId: p.id, criadoPor: eu.id || '', criadoEm: agora }).then(function(j){ campos.delegadaId = j.id; }));
  }
  if (!p.agendaId && p.prazo && typeof agCriar === 'function'){
    var doc = { tipo: 'tarefa', titulo: p.titulo, processo: p.processo, cliente: cliente, data: p.prazo, hora: '', trabalhar: '', situacao: 'afazer', concluido: false, avisos: (typeof AG_PADRAO !== 'undefined' ? AG_PADRAO.slice() : []), pubId: '', passoId: p.id, criadoEm: agora };
    if (resp) doc.resp = [resp];
    passos.push(agCriar(doc).then(function(d){ campos.agendaId = d.id; }));
  }
  return Promise.all(passos).then(function(){
    if (!Object.keys(campos).length) return p;
    return ppGravar(Object.assign({}, p, campos));   // guarda os vínculos (para concluir junto)
  }).then(function(x){ try{ if (typeof dgCarregar === 'function') dgCarregar(true); }catch(e){} return x; });
}
function ppFeito(id){
  var p = ppDoc(id); if (!p) return Promise.resolve();
  var eu = ppEu(), agora = new Date().toISOString(), d = Object.assign({}, p, { status: 'feito', feitoEm: agora, feitoNome: eu.nome || '', feitoPor: eu.id || '' });
  return ppGravar(d).then(function(){
    var extra = [];
    if (p.delegadaId) extra.push(pbApi('/api/db/delegadas/' + encodeURIComponent(p.delegadaId) + '?mesclar=1', 'PUT', { status: 'concluida', concluidoEm: todayISO(), concluidoPor: (typeof dgMe === 'function' ? dgMe() : ''), atualizadoEm: agora }).catch(function(){}));
    if (p.agendaId && typeof agDocs !== 'undefined'){
      var a = agDocs.filter(function(x){ return x.id === p.agendaId; })[0];
      if (a && !a.concluido){ var nd = Object.assign({}, a, { concluido: true, situacao: 'feito', concluidoEm: todayISO(), concluidoPor: eu.nome || '' }); delete nd.id; extra.push(pbApi('/api/db/agenda/' + encodeURIComponent(a.id), 'PUT', nd).then(function(){ Object.assign(a, nd); try{ agDepois(); }catch(e){} }).catch(function(){})); }
    }
    return Promise.all(extra);
  }).then(function(){ try{ if (typeof dgCarregar === 'function') dgCarregar(true); }catch(e){} ppAtualizar(); toast('Passo marcado como feito.'); }).catch(function(e){ toast('Não consegui salvar: ' + e.message); });
}
function ppExcluir(id){
  var p = ppDoc(id); if (!p) return;
  if (!confirm('Excluir este passo?\n\n' + (p.titulo || ''))) return;
  pbApi('/api/db/proximosPassos/' + encodeURIComponent(id), 'DELETE').then(function(){ ppS.docs = ppS.docs.filter(function(x){ return x.id !== id; }); ppAtualizar(); toast('Passo excluído.'); }).catch(function(e){ toast('Não consegui excluir: ' + e.message); });
}
/* ajustar / dúvida pedem uma frase */
function ppNotaAbrir(id, status){
  ppS.nota = { id: id, status: status };
  var ov = sgMontar('overlayPpNota', 'Conferência');
  ov.classList.add('show');
  qs('overlayPpNotaC').innerHTML = '<div class="pp-form"><label class="pp-lb" for="ppNotaT">' + (status === 'duvida' ? 'Qual é a sua dúvida?' : 'O que precisa ajustar?') + '</label><textarea id="ppNotaT" rows="3" maxlength="600" placeholder="Escreva em uma ou duas frases"></textarea>' +
    '<div class="pp-b"><button type="button" class="btn btn-primary" data-pp="notaok">Enviar</button></div></div>';
  setTimeout(function(){ var t = qs('ppNotaT'); if (t) t.focus(); }, 50);
}
/* ---------- cliques e busca ---------- */
document.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-pp]') : null; if (!b) return;
  var a = b.getAttribute('data-pp'), id = b.getAttribute('data-id');
  if (a === 'filtro'){ ppS.filtro = b.getAttribute('data-v'); ppRender(); }
  else if (a === 'ajuda'){ ppS.ajuda = !ppS.ajuda; ppRender(); }
  else if (a === 'novo') ppForm(null);
  else if (a === 'novo-proc') ppForm(null, { processo: b.getAttribute('data-n') || '', partes: b.getAttribute('data-p') || '' });
  else if (a === 'editar') ppForm(ppDoc(id));
  else if (a === 'pick'){ ppFormLer(); var n = b.getAttribute('data-n'), d = (typeof prDocs !== 'undefined' ? prDocs : []).filter(function(x){ return x.numero === n; })[0] || {}; ppS.f.processo = n; ppS.f.partes = d.partes || ''; ppFormDesenhar(); }
  else if (a === 'trocar'){ ppFormLer(); ppS.f.processo = ''; ppS.f.partes = ''; ppS.pickQ = ''; ppFormDesenhar(); }
  else if (a === 'pronto') ppPronto2(b.getAttribute('data-k'));
  else if (a === 'enviar') ppEnviar();
  else if (a === 'deacordo') ppConferir(id, 'de_acordo', '');
  else if (a === 'ajustar') ppNotaAbrir(id, 'ajustar');
  else if (a === 'duvida') ppNotaAbrir(id, 'duvida');
  else if (a === 'notaok'){
    var t = qs('ppNotaT'), txt = t ? t.value.trim() : ''; if (!txt){ toast('Escreva uma frase.'); return; }
    var n2 = ppS.nota; if (!n2) return; var ov = qs('overlayPpNota'); if (ov) ov.classList.remove('show'); ppConferir(n2.id, n2.status, txt);
  }
  else if (a === 'feito') ppFeito(id);
  else if (a === 'excluir') ppExcluir(id);
});
document.addEventListener('input', function(e){ if (e.target && e.target.id === 'ppBusca'){ ppS.q = e.target.value; ppRender(); } });
function ppCss(){
  if (qs('ppCss')) return;
  var st = document.createElement('style'); st.id = 'ppCss';
  st.textContent = '#overlayPpNovo,#overlayPpNota{z-index:170}.pp-ficha{padding-bottom:12px}.pp-ficha .pp-lista{grid-template-columns:minmax(0,1fr)}' +
    '.pp-wrap{width:100%;box-sizing:border-box;padding:4px 0 90px}.pp-h{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:6px 0 10px}.pp-h>div:first-child{display:flex;flex-direction:column}.pp-h b{font-size:var(--t5,18px)}.pp-h span{font-size:var(--t2);color:var(--ink-soft)}.pp-hb{display:flex;gap:8px}.pp-hb .btn{min-height:42px}' +
    '.pp-barra input,.pp-pick-busca,#ppPickBusca,.pp-form input,.pp-form textarea{width:100%;box-sizing:border-box;min-height:42px;border:1px solid var(--border);border-radius:12px;padding:8px 12px;font:inherit;background:var(--surface);color:var(--ink)}.pp-chips{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}' +
    '.pp-prontos{display:flex;flex-wrap:wrap;gap:6px}.pp-prontos .pp-chip{min-height:40px;text-align:left}' +
    '.pp-chip{border:1.5px solid var(--border);border-radius:99px;background:transparent;color:inherit;font:inherit;font-size:var(--t2);padding:6px 14px;min-height:38px;cursor:pointer}.pp-chip.on{background:var(--ink,#0f1011);color:var(--bg,#fff);border-color:var(--ink,#0f1011);font-weight:700}.pp-chip.pp-pede:not(.on){border-color:#c0392b;color:#c0392b;font-weight:700}' +
    '.pp-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px}.pp-card{border:1px solid var(--border);border-left:5px solid #CB863F;border-radius:12px;background:var(--surface);padding:12px 14px;display:flex;flex-direction:column;gap:4px;min-width:0}.pp-c-comigo{border-left-color:#c0392b}.pp-c-feito{border-left-color:#1F8A4C}.pp-parado{box-shadow:0 0 0 1px #c0392b inset}' +
    '.pp-t b{overflow-wrap:anywhere}.pp-s{font-size:var(--t2);color:var(--ink-soft);overflow-wrap:anywhere}.pp-x{overflow-wrap:anywhere;white-space:pre-wrap}.pp-q{font-size:var(--t2)}.pp-nota{border-radius:10px;background:#FDE3E3;color:#7A1F1F;padding:8px 10px;font-size:var(--t2);overflow-wrap:anywhere}' +
    '.pp-m{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:2px}.pp-est{display:inline-block;border-radius:999px;padding:3px 10px;font-size:var(--t1);font-weight:700;background:var(--surface-2);white-space:nowrap}.pp-e-a_conferir{background:#FBEFD2;color:#8A5A0B}.pp-e-ajustar,.pp-e-duvida{background:#FDE3E3;color:#B42323}.pp-e-de_acordo{background:#DDF3E4;color:#17653A}.pp-e-feito{background:#E4E8F0;color:#3A4660}' +
    '.pp-pz{font-size:var(--t2);color:var(--ink-soft)}.pp-venc,.pp-par{font-size:var(--t1);font-weight:700;color:#c0392b}.pp-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.pp-b .btn{min-height:40px}' +
    '.pp-vazio,.pp-ajuda{display:flex;flex-direction:column;gap:4px;border:1px dashed var(--border);border-radius:12px;padding:16px;color:var(--ink-soft);grid-column:1/-1}.pp-vazio b,.pp-ajuda b{color:var(--ink)}.pp-ajuda{margin:0 0 10px}.pp-ajuda ol{margin:4px 0 4px 18px;padding:0}' +
    '.pp-form{display:flex;flex-direction:column;gap:8px}.pp-lb{font-weight:700;font-size:var(--t2);margin-top:4px}.pp-sel{display:flex;justify-content:space-between;align-items:center;gap:10px;border:1px solid var(--border);border-radius:12px;padding:8px 12px}.pp-sel span{display:flex;flex-direction:column;min-width:0}.pp-sel small,.pp-pick-i small{color:var(--ink-soft)}' +
    '.pp-mais{position:relative}.pp-mais>summary{list-style:none;background:buttonface;color:buttontext;min-width:44px;justify-content:center;padding-left:12px;padding-right:12px}.pp-mais>summary::-webkit-details-marker{display:none}.pp-mm{position:absolute;right:0;bottom:calc(100% + 4px);z-index:5;display:flex;flex-direction:column;gap:4px;padding:6px;border:1px solid var(--border);border-radius:14px;background:var(--surface);box-shadow:0 6px 18px rgba(0,0,0,.18)}.pp-mm .btn{justify-content:flex-start}'+
    '.pp-pick-l{display:flex;flex-direction:column;gap:6px;max-height:34vh;overflow:auto}.pp-pick-i{flex-shrink:0;display:flex;flex-direction:column;align-items:flex-start;text-align:left;border:1px solid var(--border);border-radius:12px;background:var(--surface);color:inherit;font:inherit;padding:10px 12px;min-height:44px;cursor:pointer}';
  document.head.appendChild(st);
}
/* ---------- Central de atenção (tela Início): um aviso só, "N passos esperando você", vermelho se algum está parado ---------- */
function ppAtencao(){
  var l = ppS.docs.filter(function(p){ return ppClasse(p) === 'comigo'; }); if (!l.length) return [];
  var conf = l.filter(function(p){ return p.status === 'a_conferir'; }), par = conf.filter(function(p){ return ppParadaDias(p) > 0; }).length;
  return [{ n: l.length, conf: conf.length, par: par, dev: l.length - conf.length }];
}
function ppCentralChip(x){
  var sub = [x.conf ? x.conf + (x.conf === 1 ? ' para conferir' : ' para conferir') : '', x.dev ? x.dev + (x.dev === 1 ? ' devolvido ou aprovado' : ' devolvidos ou aprovados') : ''].filter(Boolean).join(' · ');
  return '<div class="stall-chip pp-central" data-ir-aba="passos"><div class="up-data"><b>' + x.n + '</b><span>passos</span></div>' +
    '<div class="up-top"><span>Próximos passos' + (x.par ? ' <span class="est est-atraso">' + x.par + (x.par === 1 ? ' parado' : ' parados') + ' há mais de 2 dias úteis</span>' : '') + '</span></div>' +
    '<div class="up-when">' + escapeHtml(sub) + ' · toque para abrir</div></div>';
}
document.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-ir-aba]') : null; if (!b) return;
  try{ setActiveTab(b.getAttribute('data-ir-aba')); }catch(x){}
});
/* para os testes (o código do app roda dentro de um fechamento) */
window.ppTeste = { classe: ppClasse, comigo: ppComigoN, atencao: ppAtencao };
