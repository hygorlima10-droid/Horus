/* ============================================================
   AGENDA DE PRAZOS PROCESSUAIS, AUDIÊNCIAS E TAREFAS
   - separada da Central de atenção (que fica só com dinheiro)
   - junta o que você cadastra na Agenda, os prazos confirmados nas Publicações e os prazos que já existiam nas Iniciais
   - cartão "Prazos processuais" no Início e avisos no celular (5, 2 e 1 dia antes e no dia, configurável por item)
   ============================================================ */
var agCliqueGlobal = null, agDocs = [], agOk = false, agEditKey = null, agEditTipo = 'prazo';
var agS = { vista: 'semana', quadro: 'urgencia', filtro: 'tudo', ref: '', mes: '', sel: '', feitos: false, escopo: 'minha', fatAb: {} };
try{ if (localStorage.getItem('horus.agendaEscopo') === 'escritorio') agS.escopo = 'escritorio'; }catch(e){}
var AG_PADRAO = [5, 2, 1, 0];
var AG_TIPOS = { prazo: 'Prazo', audiencia: 'Audiência', tarefa: 'Tarefa' };
var AG_MODAL = { presencial: 'Presencial', online: 'Online', hibrida: 'Híbrida', plenario: 'Plenário virtual (sem sessão ao vivo)' };
var AG_SESSAO = 'Sessão de julgamento (sustentação oral)';
var AG_AUDS = ['Conciliação', 'Mediação', 'Instrução e julgamento', 'Justificação', 'Saneamento', 'Custódia', 'Admonitória', AG_SESSAO, 'Outra'];
var agEditPre = null, agEditCalc = null;   /* agEditCalc: parâmetros do cálculo de prazo usado no editor */
var AG_SITUACAO = { afazer: 'A fazer', elaboracao: 'Em andamento', pronta: 'Peça pronta', feito: 'Concluído', cancelado: 'Cancelado' };
var AG_DOW = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], AG_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function agHoje(){ return todayISO(); }
function agDias(iso){ return Math.round((Date.parse(iso + 'T12:00:00Z') - Date.parse(agHoje() + 'T12:00:00Z')) / 86400000); }
function agMesCurto(iso){ return AG_MESES[Number(iso.slice(5, 7)) - 1].slice(0, 3).toUpperCase(); }
function agNomeFeriado(iso){
  var md = iso.slice(5);
  if (typeof dxTem === 'function' && dxTem(iso)) return dxNome(iso);
  if (pbFeriado(iso)){
    if (PB_FER_NOMES[md]) return PB_FER_NOMES[md];
    var d = Math.round((Date.parse(iso + 'T12:00:00Z') - Date.parse(pbPascoa(Number(iso.slice(0, 4))) + 'T12:00:00Z')) / 86400000);
    return ({ '-48': 'Carnaval', '-47': 'Carnaval', '-46': 'Carnaval', '-4': 'Semana Santa', '-3': 'Quinta-feira Santa', '-2': 'Sexta-feira Santa', '60': 'Corpus Christi' })[String(d)] || 'Feriado';
  }
  return '';
}
/* dias úteis (sem sábado, domingo, feriado do TJGO e recesso) entre hoje e a data: positivo = faltam, negativo = passaram */
function agUteis(iso){ var h = agHoje(); if (iso === h) return 0; var sinal = iso > h ? 1 : -1, a = sinal > 0 ? h : iso, b = sinal > 0 ? iso : h, n = 0, d = a; while (d < b){ d = pbSoma(d, 1); if (!pbNaoUtil(d)) n++; } return n * sinal; }
function agUtilTxt(n){ return n + (n === 1 ? ' dia útil' : ' dias úteis'); }
function agProxUtil(iso){ var d = pbSoma(iso, 1); while (pbNaoUtil(d)) d = pbSoma(d, 1); return d; }
function agAbrevDia(iso){ return AG_DOW[pbDow(iso)] + ' ' + fmtData(iso).slice(0, 5); }
/* prazo aberto com "trabalhar até" antes do fatal: o cartão fica no dia de TRABALHAR (é quando se age); no dia fatal só uma linha fina de lembrete */
function agTemTrab(i){ return i.tipo === 'prazo' && !i.concluido && i.situacao !== 'pronta' && !!i.trabalhar && i.trabalhar < i.data; }   /* peça pronta: só falta protocolar, o cartão vai para o dia fatal */
function agDataAgir(i){ return agTemTrab(i) ? i.trabalhar : i.data; }
function agAntesUteis(iso, n){ var d = iso; while (n > 0){ d = pbSoma(d, -1); if (!pbNaoUtil(d)) n--; } return d; }

/* ---------- dados ---------- */
function agCarregar(){
  if (!window.__SERVIDOR) { agOk = true; agDepois(); return Promise.resolve(); }
  return pbApi('/api/db/prazosPub').catch(function(){ return { docs: [] }; }).then(function(old){   /* migra os prazos da primeira versão */
    var docs = old.docs || []; if (!docs.length) return null;
    return Promise.all(docs.map(function(d){
      var x = d.data || {};
      return pbApi('/api/db/agenda', 'POST', { tipo: 'prazo', titulo: x.descricao || 'Prazo', processo: x.processo || '', cliente: x.cliente || '', data: x.data, trabalhar: '', situacao: x.concluido ? 'feito' : 'afazer', concluido: !!x.concluido, pubId: x.pubId || '', dias: x.dias, contagem: x.contagem, disp: x.disp, inicio: x.inicio, manual: !!x.manual, tribunal: x.tribunal || '', avisos: AG_PADRAO.slice(), criadoEm: x.criadoEm || new Date().toISOString() })
        .then(function(){ return pbApi('/api/db/prazosPub/' + encodeURIComponent(d.id), 'DELETE'); });
    }));
  }).then(function(){ return (window.__horusListarTudo ? window.__horusListarTudo('agenda') : pbApi('/api/db/agenda')); }).then(function(r){
    agDocs = (r.docs || []).map(function(d){ var x = d.data || {}; x.id = d.id; return x; }); agOk = true; agDepois();
  }).catch(function(){ agOk = true; agDepois(); });
}
function agDepois(){
  try{ agRenderInicio(); }catch(e){ console.error('prazos no início', e); }
  agAtualizarBadge();
  if (activeTab === 'agenda') agRender();
  if (activeTab === 'publicacoes') pbRender();
  try{ if (qs('overlayPb') && qs('overlayPb').classList.contains('show')) pbDesenharDetalhe(); }catch(e){}   /* a leitura aberta mostra a audiência recém-criada */
  try{ ntAgendarEnvio(); }catch(e){}
  try{ agdAtualizar(); }catch(e){}
}
function pbPrazoDaPub(pubId){
  for (var i = 0; i < agDocs.length; i++) if (agDocs[i].pubId === pubId) return { id: agDocs[i].id, data: agDocs[i].data, concluido: !!agDocs[i].concluido, descricao: agDocs[i].titulo };
  return null;
}
function agCriar(doc){
  return pbApi('/api/db/agenda', 'POST', doc).then(function(j){ doc.id = j.id; agDocs.push(doc); agDepois(); return doc; });
}
function agItens(op){
  var l = [], quadro = !!(op && op.quadro);
  agDocs.forEach(function(d){
    l.push({ key: 'a:' + d.id, fonte: 'agenda', id: d.id, tipo: d.tipo || 'prazo', titulo: d.titulo || 'Prazo', cliente: d.cliente || '', processo: d.processo || '', data: d.data || '', hora: d.hora || '', trabalhar: d.trabalhar || '', situacao: d.cancelado ? 'cancelado' : (d.concluido ? 'feito' : (d.situacao || 'afazer')), concluido: !!d.concluido, cancelado: !!d.cancelado, pubId: d.pubId || d.audPubId || '', avisos: Array.isArray(d.avisos) ? d.avisos : AG_PADRAO.slice(), doc: d, cat: d.tipo || 'prazo', audTipo: d.audTipo || '', modalidade: d.modalidade || '', local: d.local || '', link: d.link || '', obs: d.obs || '', protocoladoEm: d.protocoladoEm || '', protocoloObs: d.protocoloObs || '', prontaEm: d.prontaEm || '', prontaPor: d.prontaPor || '' });
  });
  casos.forEach(function(c){   /* prazos que já existiam nas Iniciais */
    if (c.arquivado || !c.prazo || !c.prazo.data) return;
    l.push({ key: 'c:' + c.id, fonte: 'caso', id: c.id, tipo: 'prazo', titulo: c.prazo.descricao || 'Prazo processual', cliente: c.cliente || '', processo: c.numeroProcesso || '', data: c.prazo.data, hora: '', trabalhar: '', situacao: c.prazo.concluido ? 'feito' : 'afazer', concluido: !!c.prazo.concluido, pubId: '', avisos: AG_PADRAO.slice(), caso: c, cat: 'inicial', protocoladoEm: c.prazo.protocoladoEm || '', protocoloObs: c.prazo.protocoloObs || '', faseTxt: STATUS_LABEL[statusDe(c)] || '' });
  });
  if (quadro) alvaras.forEach(function(a){   /* previsão de levantamento dos alvarás: só aparece no Quadro */
    if (a.arquivado || !a.previsaoLevantamento) return;
    var f = faseDoAlvara(a), fim = f === 'depositado' || a.status === 'recebido';
    l.push({ key: 'v:' + a.id, fonte: 'alvara', id: a.id, tipo: 'prazo', titulo: 'Levantamento do alvará', cliente: a.partes || '', processo: a.numeroProcesso || '', data: a.previsaoLevantamento, hora: '', trabalhar: '', situacao: fim ? 'feito' : 'afazer', concluido: fim, pubId: '', avisos: [], alvara: a, cat: 'alvara', faseTxt: FASE_CURTA[f] || '' });
  });
  var arq = {}; try{ arq = prArquivadosSet(); }catch(e){}   /* processo arquivado: seus prazos saem da Agenda (voltam se reabrir) */
  return l.filter(function(i){ return /^\d{4}-\d{2}-\d{2}$/.test(i.data) && !(i.processo && arq[prNum(i.processo)]); });
}
/* ---------- responsáveis e escopo (Fase 5, etapa 5.5) ----------
   `resp` do item guarda chaves de pessoas (OAB do advogado ou "u:<id>"). Item sem responsável gravado: vale o advogado do processo (o app sugere, e a revisão em lote grava). */
function agDaPlanilha(i){ var d = i.doc || {}; return !!(d.plan || d.planilha); }
function agRespChaves(i){
  var d = i.doc || {};
  if (Array.isArray(d.resp) && d.resp.length) return d.resp.slice();
  if (agDaPlanilha(i)) return [];   /* tarefa da planilha: responsável é só quem está na coluna Responsável; os advogados do processo não entram */
  return agRespProcesso(i);
}
/* advogados do cadastro do processo (para consulta; na tarefa da planilha aparecem à parte, não como responsáveis) */
function agRespProcesso(i){
  var d = i.doc || {};
  var num = i.processo ? prNum(i.processo) : '', r = num ? prMapa().m[num] : null;
  if (r){ var ks = lgUnirAdvogados(r.links.filter(function(l){ return !l.doc.arquivado; }), r.doc).map(function(a){ return a.oab; }); if (ks.length) return ks; }
  if (!r && i.fonte === 'caso' && Array.isArray(d.advogados)) return d.advogados.map(function(a){ return a.oab; }).filter(Boolean);
  return [];
}
function agTemRespGravado(i){ return !!(i.doc && ((Array.isArray(i.doc.resp) && i.doc.resp.length) || (i.doc.plan && i.doc.respNome))); }
function agMinha(i){
  var eu = esS.eu; if (!eu) return true;
  var meus = esMinhasChaves(), d = i.doc || {}, rs = agRespChaves(i);
  if (rs.some(function(k){ return meus.indexOf(k) >= 0; })) return true;
  /* a agenda "minha" é por RESPONSÁVEL, não por quem delegou: se a tarefa tem responsável e não sou eu (nem que eu a tenha criado/delegado), ela fica na agenda do Escritório e na da pessoa */
  if (rs.length || agTemRespGravado(i)) return false;
  if (d.criadoPor && d.criadoPor === eu.id) return true;
  if (!d.criadoPor && eu.papel === 'proprietario' && !rs.length) return true;   // item antigo sem responsável: fica com o proprietário até a revisão
  if (!d.criadoPor && eu.papel === 'proprietario' && i.tipo === 'tarefa') return true;
  return false;
}
/* "Escritório": prazos e audiências de todos; tarefas só se compartilhadas, com responsáveis ou minhas (a tarefa pessoal de outra pessoa não aparece) */
function agEscritorioOk(i){ if (i.tipo !== 'tarefa') return true; var d = i.doc || {}; return d.compartilhada === true || agRespChaves(i).length > 0 || agTemRespGravado(i) || agMinha(i); }
function agEscopoLista(l){ if (!esS.eu) return l; return l.filter(agS.escopo === 'minha' ? agMinha : agEscritorioOk); }
function agRespAvatares(i, max){
  var ks = agRespChaves(i).slice(0, max || 3), cores = ['#C98500', '#2A78D6', '#17895A', '#8B5CF6', '#D93B3B'], h = '';
  ks.forEach(function(k, n){ var nm = esNomeChave(k), sem = String(k).indexOf('n:') === 0; h += '<span class="agc-av' + (sem ? ' agc-sem' : '') + '"' + (sem ? '' : ' style="background:' + cores[n % cores.length] + ';color:#fff"') + ' title="' + escapeHtml(nm + (sem ? ' (sem acesso ao app)' : '')) + '">' + escapeHtml(agdSigla(nm)) + '</span>'; });
  return h;
}
/* tarefa da planilha: advogados do processo, pequenos e à parte (só para saber de quem é o processo) */
function agProcAvatares(i){
  if (!agDaPlanilha(i)) return '';
  var resp = agRespChaves(i), ks = agRespProcesso(i).filter(function(k){ return resp.indexOf(k) < 0; }).slice(0, 3); if (!ks.length) return '';
  var cores = ['#C98500', '#2A78D6', '#17895A', '#8B5CF6', '#D93B3B'], h = '<span class="agc-proc" title="Advogados do processo (só para consulta; o responsável é o da planilha)">processo';
  ks.forEach(function(k, n){ var nm = esNomeChave(k); h += '<span class="agc-av" style="background:' + cores[n % cores.length] + ';color:#fff" title="' + escapeHtml(nm) + '">' + escapeHtml(agdSigla(nm)) + '</span>'; });
  return h + '</span>';
}
function agOrdem(a, b){ return (a.data + (a.hora || '00:00')).localeCompare(b.data + (b.hora || '00:00')) || (a.tipo || '').localeCompare(b.tipo || ''); }
function agOrdemAgir(a, b){ return (agDataAgir(a) + (a.hora || '00:00')).localeCompare(agDataAgir(b) + (b.hora || '00:00')) || (a.tipo || '').localeCompare(b.tipo || '') || a.data.localeCompare(b.data); }
function agAbertos(){ return agItens().filter(function(i){ return !i.concluido; }).sort(agOrdem); }
function agChip(i){
  if (i.cancelado) return { t: 'Cancelado', c: 'neutro' };
  if (i.concluido) return { t: i.tipo === 'audiencia' ? 'Realizada' : 'Concluído', c: 'ok' };
  var d = agDias(i.data);
  if (i.tipo === 'prazo'){   /* prazo se conta em dias úteis */
    var u = agUteis(i.data);
    if (d < 0) return u < 0 ? { t: 'Venceu há ' + agUtilTxt(-u), c: 'atraso' } : { t: 'Atrasado há ' + (-d) + (d === -1 ? ' dia' : ' dias'), c: 'atraso' };
    if (d === 0) return { t: 'Hoje', c: 'atraso' };
    if (u >= 1) return { t: agUtilTxt(u), c: u <= 1 ? 'atraso' : (u <= 3 ? 'breve' : 'ok') };
  }
  if (d < 0) return { t: (i.tipo === 'audiencia' ? 'Passou' : 'Atrasado') + ' há ' + (-d) + (d === -1 ? ' dia' : ' dias'), c: 'atraso' };
  if (d === 0) return { t: 'Hoje' + (i.hora ? ' ' + i.hora : ''), c: 'atraso' };
  if (d === 1) return { t: 'Amanhã', c: 'breve' };
  return { t: 'Em ' + d + ' dias', c: d <= 3 ? 'breve' : 'ok' };
}
/* audiência que já passou e ninguém marcou como realizada: continua visível nas listas, mas não fica contando como pendência para sempre */
function agPassada(i){ return !i.concluido && i.tipo === 'audiencia' && i.data < agHoje(); }

/* ---------- regra única de contagem (Agenda enxuta, itens D e E) ----------
   atrasado = passou o dia de agir (o "trabalhar até"; sem ele, o prazo fatal) e ainda não foi feito; a audiência que passou sem marcar "realizada" também conta.
   hoje = é o dia de agir. O número do menu, do Início, do Resumo, do Meu dia e da Lista saem daqui. */
function agMotivoAtraso(i, hoje){
  if (i.concluido || i.cancelado) return '';
  if (i.tipo === 'audiencia') return i.data < hoje ? 'aud' : '';
  if (i.data < hoje) return i.tipo === 'prazo' ? 'venc' : 'tar';
  if (agTemTrab(i) && i.trabalhar < hoje) return 'trab';
  return '';
}
function agEhHoje(i, hoje){ if (i.concluido || i.cancelado) return false; return i.tipo === 'audiencia' ? i.data === hoje : agDataAgir(i) === hoje; }
function agRankHoje(i, hoje){ return i.tipo === 'audiencia' ? 0 : (i.tipo === 'prazo' ? (i.data === hoje ? 1 : 2) : 3); }
function agResumoDia(todos){
  var hoje = agHoje(), am = pbSoma(hoje, 1), r = { hoje: hoje, am: am, venc: [], trab: [], tar: [], aud: [], atr: [], dia: [], prontas: [], amanha: [], fatAm: [] };
  (todos || []).forEach(function(i){
    if (i.concluido || i.cancelado) return;
    var m = agMotivoAtraso(i, hoje);
    if (m){ r[m].push(i); return; }
    if (agEhHoje(i, hoje)) r.dia.push(i);
    else if (i.tipo === 'prazo' && i.situacao === 'pronta' && i.data > hoje) r.prontas.push(i);
    else if ((i.tipo === 'audiencia' ? i.data : agDataAgir(i)) === am) r.amanha.push(i);
    if (i.tipo === 'prazo' && agTemTrab(i) && i.data === am) r.fatAm.push(i);
  });
  r.venc.sort(agOrdemAgir); r.trab.sort(agOrdemAgir); r.tar.sort(agOrdemAgir); r.aud.sort(agOrdem);
  r.atr = r.venc.concat(r.trab, r.tar, r.aud);
  r.dia.sort(function(a, b){ return agRankHoje(a, hoje) - agRankHoje(b, hoje) || (a.hora || '').localeCompare(b.hora || '') || agOrdemAgir(a, b); });
  r.prontas.sort(agOrdem); r.amanha.sort(agOrdemAgir);
  return r;
}
/* selo de dias do cartão compacto: diz o que está medindo (trabalho × prazo fatal) */
function agChipCp(i){
  if (i.cancelado || i.concluido) return agChip(i);
  var hoje = agHoje(), m = agMotivoAtraso(i, hoje), d;
  if (m === 'venc' || m === 'tar') return agChip(i);
  if (m === 'aud'){ d = agDias(i.data); return { t: 'Passou há ' + (-d) + (d === -1 ? ' dia' : ' dias'), c: 'atraso' }; }
  if (m === 'trab'){ var ut = agUteis(i.trabalhar); return { t: 'Trabalho há ' + (ut < 0 ? agUtilTxt(-ut) : (-agDias(i.trabalhar)) + (agDias(i.trabalhar) === -1 ? ' dia' : ' dias')), c: 'atraso' }; }
  if (i.tipo === 'audiencia'){ d = agDias(i.data); return d === 0 ? { t: i.hora || 'Hoje', c: 'atraso' } : (d === 1 ? { t: 'Amanhã' + (i.hora ? ' ' + i.hora : ''), c: 'breve' } : { t: 'Em ' + d + ' dias', c: d <= 3 ? 'breve' : 'ok' }); }
  if (i.tipo === 'prazo'){
    if (i.situacao === 'pronta') return { t: 'Protocolar', c: 'ok' };
    if (agTemTrab(i)){
      if (i.trabalhar === hoje) return { t: 'Trabalhar hoje', c: 'breve' };
      var u = agUteis(i.data); return { t: 'Fatal em ' + (u >= 1 ? agUtilTxt(u) : agDias(i.data) + ' dias'), c: u <= 1 ? 'atraso' : (u <= 3 ? 'breve' : 'ok') };
    }
    if (i.data === hoje) return { t: 'Vence hoje', c: 'atraso' };
  }
  return agChip(i);
}

function agAtualizarBadge(){
  var l; try{ l = agEscopoLista(agItens()); }catch(e){ l = agItens(); }
  var r = agResumoDia(l), n = r.atr.length + r.dia.length, e = qs('menuNAgenda'); if (e) e.textContent = n > 0 ? String(n) : '';
}
function agPrazosResumo(hoje, lim){
  return agAbertos().filter(function(i){ return i.data >= hoje && i.data <= lim; }).map(function(i){ return { d: i.data, h: i.hora || '', n: i.cliente || 'Sem nome', l: i.titulo, t: i.tipo, a: (i.situacao === 'pronta' ? i.avisos.filter(function(n){ return n <= 1; }) : i.avisos) }; });
}

/* ---------- cartão no Início ---------- */
function agRenderInicio(){
  var el = qs('inicioPrazos'); if (!el) return;
  /* mesma regra do Meu dia/Resumo/Lista: escopo escolhido (Minha/Escritório) + dia de agir (agDataAgir), não a data fatal */
  var hoje = agHoje(), lim = pbSoma(hoje, 7), todos = agEscopoLista(agItens()), R = agResumoDia(todos), atr = R.atr.length;
  var dd = function(i){ return i.tipo === 'audiencia' ? i.data : agDataAgir(i); };
  var jan = todos.filter(function(i){ return !i.concluido && !i.cancelado && !agMotivoAtraso(i, hoje) && dd(i) <= lim; }).sort(agOrdemAgir);
  var sem = jan.filter(function(i){ return i.tipo !== 'audiencia'; }).length;
  var aud = jan.filter(function(i){ return i.tipo === 'audiencia'; }).length;
  var l = R.atr.concat(jan);
  var chips = (atr ? rsChip(atr + (atr === 1 ? ' atrasado' : ' atrasados'), 'neg') : '') + (sem ? rsChip(sem + (sem === 1 ? ' prazo' : ' prazos'), '') : '') + (aud ? rsChip(aud + (aud === 1 ? ' audiência' : ' audiências'), '') : '');
  var npub = 0; try{ if (pbS.carregado && (typeof ppCap !== 'function' || ppCap('aviso.publicacoes'))) npub = pbContaNaoLidas(); }catch(e){}
  var h = '<div class="ini-card ag-cartao"><div class="ag-cab"><span class="ag-tit">' + fvIc('scale', '#D93B3B') + '<b>Prazos processuais</b></span><span class="saldo-data">próximos 7 dias</span></div>' + (chips ? '<div class="ag-chips">' + chips + '</div>' : '');
  if (!l.length) h += '<div class="saldo-data" style="margin:8px 0;">Nenhum prazo nos próximos 7 dias.</div>';
  else h += l.slice(0, 5).map(function(i){ return agLinha(i); }).join('') + (l.length > 5 ? '<div class="saldo-data" style="margin-top:6px;">e mais ' + (l.length - 5) + '</div>' : '');
  h += '<div class="ag-rod"><button type="button" class="btn-text" data-ag-ir="agenda">Ver agenda completa ›</button>' + (npub ? '<button type="button" class="btn-text" data-ag-ir="publicacoes">● ' + npub + (npub === 1 ? ' publicação nova' : ' publicações novas') + ' ›</button>' : '') + '</div></div>';
  el.innerHTML = h;
  agRenderMeuDiaInicio();
}
/* cartão-atalho "Meu dia" no alto do Início: só a contagem e o placar; a lista fica na Agenda › Meu dia (sem segunda lista aqui) */

function agRenderMeuDiaInicio(){
  var el = qs('inicioMeuDia'); if (!el) return;
  var pap = typeof ppPapel === 'function' ? ppPapel() : 'proprietario';
  if (pap === 'familiar' || !agOk){ el.innerHTML = ''; return; }
  var D = agMdDados(), R = D.R, atrDg = D.dg.filter(function(x){ return x.atrasada; }).length, atr = R.atr.length + atrDg, dgHoje = D.dg.length - atrDg, c = function(n, t, cl){ return n ? '<span class="' + cl + '">' + n + ' ' + t + '</span>' : ''; };
  var aud = R.dia.filter(function(i){ return i.tipo === 'audiencia'; }), h1 = aud.length && aud[0].hora ? 'audiência ' + aud[0].hora.slice(0, 5) : '';
  var chips = c(atr, atr === 1 ? 'atrasado' : 'atrasados', 'r') + c(R.dia.length, 'hoje', 'g') + (aud.length ? '<span class="a">' + (aud.length > 1 ? aud.length + ' audiências' : (h1 || '1 audiência')) + '</span>' : '') + c(dgHoje, dgHoje === 1 ? 'delegada hoje' : 'delegadas hoje', 'v') + c(D.contas.length + D.din.length, 'contas e parcelas', 'a');
  el.innerHTML = '<div class="ini-card ag-cartao agm-ini"><div class="ag-cab"><span class="ag-tit">' + fvIc('check', '#17895A') + '<b>Meu dia</b></span><span class="saldo-data">' + escapeHtml(agdDiaSemana(D.hoje) + ', ' + fmtData(D.hoje).slice(0, 5)) + '</span></div>' +
    (chips ? '<div class="agm-res">' + chips + '</div>' : '<div class="saldo-data" style="margin:6px 0">Nada pedindo ação hoje.</div>') +
    (D.total ? '<div class="agm-prog"><i style="width:' + Math.round(D.feitos / D.total * 100) + '%"></i></div><div class="saldo-data" style="margin:0 0 2px">' + D.feitos + ' de ' + D.total + ' resolvidos hoje</div>' : '') +
    '<div class="ag-rod"><button type="button" class="btn-text" data-ag-meudia="1">Abrir o Meu dia ›</button></div></div>';
}
function agLinha(i){
  var c = agChip(i), hoje = agHoje(), atr = !i.concluido && i.data < hoje;
  return '<div class="ag-lin" data-ag-abrir="' + escapeHtml(i.key) + '"><div class="ag-dt' + (atr ? ' atr' : (i.data === hoje ? ' hoje' : '')) + '"><b>' + i.data.slice(8, 10) + '</b><span>' + agMesCurto(i.data) + '</span></div><div class="ag-lin-tx"><b>' + escapeHtml((i.tipo === 'audiencia' ? 'Audiência' + (i.hora ? ' ' + i.hora : '') + ' · ' : i.titulo + (i.cliente ? ' · ' : '')) + (i.tipo === 'audiencia' ? (i.cliente || i.titulo) : (i.cliente || ''))) + '</b><span>' + escapeHtml(i.processo || (i.tipo === 'audiencia' ? i.titulo : '')) + '</span></div><span class="est est-' + c.c + '">' + escapeHtml(c.t) + '</span></div>';
}
(function(){
  var orig = renderPainelAtencao;
  renderPainelAtencao = function(){ var r = orig.apply(this, arguments); try{ agRenderInicio(); if (activeTab === 'agenda' && agS.vista === 'meudia') agRender(); }catch(e){ console.error('prazos no início', e); } return r; };
  if (typeof dgAtualizarSelo === 'function'){ var oSelo = dgAtualizarSelo; dgAtualizarSelo = function(){ var r = oSelo.apply(this, arguments); try{ agMdRefazer(); }catch(e){} return r; }; }
  /* botões das linhas novas do Meu dia (delegadas, contas fixas, dinheiro): usam as mesmas ações das abas de origem */
  document.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-agmd]') : null; if (!b) return;
    var a = b.getAttribute('data-agmd'), id = b.getAttribute('data-id');
    if (a === 'tfixa') dgTFixaFeita(id).then(agMdRefazer);
    else if (a === 'dgfeita') dgSalvarCampos(id, { status: 'concluida' }, true).then(agMdRefazer);
    else if (a === 'conta') dgFixaPagar(id, b.getAttribute('data-c'));
    else if (a === 'receber') confirmarAcaoUpcoming(b.getAttribute('data-ch'));
  });
  document.addEventListener('change', function(ev){
    var t = ev.target; if (!t || !t.getAttribute) return;
    var sk = t.getAttribute('data-agmvcol');
    if (sk !== null){ if (t.value){ if (!agSoltar(sk, t.value)) toast('Não dá para mover para essa coluna.'); } return; }
    if (t.getAttribute('data-agmv') !== null && !(t.closest && t.closest('.ag-folha'))){
      if (!agSoltarDia(t.getAttribute('data-agmv'), t.getAttribute('data-f') || 'dia', t.value)) toast('Não dá para mover para essa data (só dias de hoje em diante).');
    }
  });
  document.addEventListener('click', function(ev){
    var t = ev.target, a = t.closest ? t.closest('[data-ag-abrir]') : null;
    if (a){ agdAbrir(a.getAttribute('data-ag-abrir')); return; }
    var md = t.closest ? t.closest('[data-ag-meudia]') : null;
    if (md){ agS.vista = 'meudia'; agS.mdOk = 1; try{ if (typeof mdLembrar === 'function') mdLembrar('agenda', 'meudia'); }catch(e){} setActiveTab('agenda'); return; }
    var g = t.closest ? t.closest('[data-ag-ir]') : null;
    if (g) setActiveTab(g.getAttribute('data-ag-ir'));
  });
})();

/* ---------- tela da Agenda ---------- */
function agIniSemana(iso){ return pbSoma(iso, -((pbDow(iso) + 6) % 7)); }
function agTextoBusca(i){
  var d = i.doc || {}, partes = Array.isArray(d.partes) ? d.partes.join(' ') : '';
  return normNome([i.titulo, i.cliente, i.processo, partes, d.obs || '', d.subtipo || '', (Array.isArray(d.responsaveis) ? d.responsaveis.join(' ') : '')].join(' ')) + ' ' + String(i.processo || '').replace(/\D/g, '');
}
function agFiltrados(l){
  var sit = agS.sit || 'abertos', hoje = agHoje(), busca = normNome(agS.busca || ''), dig = String(agS.busca || '').replace(/\D/g, ''), ini = '', fim = '';
  if (agS.periodo === 'hoje'){ ini = hoje; fim = hoje; }
  else if (agS.periodo === 'semana'){ ini = agIniSemana(hoje); fim = pbSoma(ini, 6); }
  else if (agS.periodo === 'mes'){ ini = hoje.slice(0, 7) + '-01'; fim = hoje.slice(0, 7) + '-31'; }
  return l.filter(function(i){
    if (!(agS.filtro === 'tudo' || i.cat === agS.filtro)) return false;
    if (sit === 'abertos' && i.concluido) return false;
    if (sit === 'concluidos' && !(i.concluido && !i.cancelado)) return false;
    if (sit === 'cancelados' && !i.cancelado) return false;
    if (agS.resp && !((i.doc && Array.isArray(i.doc.responsaveis)) ? i.doc.responsaveis : []).some(function(n){ return n === agS.resp; })) return false;
    var ag0 = agDataAgir(i); if (ini && !(i.data >= ini && i.data <= fim) && !(ag0 >= ini && ag0 <= fim) && !(!i.concluido && ag0 < hoje && i.tipo !== 'audiencia')) return false;   /* o que está atrasado aparece sempre */
    if (busca){ var t = agTextoBusca(i); if (t.indexOf(busca) < 0 && !(dig.length >= 4 && t.indexOf(dig) >= 0)) return false; }
    return true;
  });
}
function agMontarTela(){
  var w = qs('agWrap'); if (!w || w.getAttribute('data-ok')) return; w.setAttribute('data-ok', '1');
  w.addEventListener('input', function(e){ if (e.target && e.target.id === 'agBusca'){ agS.busca = e.target.value; var c = qs('agCorpo'); if (c) c.innerHTML = prComMemo(agCorpo); } });
  function agClique(e){
    if (ltS.on){ var sw = e.target.closest ? e.target.closest('.agsel') : null; if (sw){ e.preventDefault(); ltToggle(sw.getAttribute('data-k')); return; } }
    var b = e.target.closest ? e.target.closest('[data-ag]') : null; if (!b) return;
    var a = b.getAttribute('data-ag'), v = b.getAttribute('data-v'), k = b.getAttribute('data-k');
    if (a === 'vista'){ if (v === 'cal') v = agS.ultCal || 'mes'; agS.vista = v; if (v === 'semana' || v === 'mes') agS.ultCal = v; else if (v === 'lista' || v === 'quadro') agS.ultLista = v; mdLembrar('agenda', v); agRender(); }
    else if (a === 'qaba'){ agS.qcol = v; agRender(); }
    else if (a === 'mdsec'){ var ab = agMdAb(), sc = b.getAttribute('data-s'); ab[sc] = !ab[sc]; agRender(); }
    else if (a === 'mdkpi'){ var sk = b.getAttribute('data-s'); if (sk === 'atr' || sk === 'sete'){ agMdAb()[sk] = true; agRender(); } var al = sk === 'hoje' ? qs('agmHoje') : document.querySelector('#agCorpo .agb-t.' + (sk === 'atr' ? 'atr' : 'am')); if (al && al.scrollIntoView) al.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    else if (a === 'exp') agAlternarCartao(b);
    else if (a === 'rap'){ agS.rap = v; agS.vista = 'lista'; agS.ultLista = 'lista'; mdLembrar('agenda', 'lista'); agRender(); }
    else if (a === 'adiante'){ agS.adiante = !agS.adiante; agRender(); }
    else if (a === 'celula') agDiaAbrir(v);
    else if (a === 'moverdia'){ var inp = b.parentNode.querySelector('input[type=date]'); if (inp){ try{ inp.showPicker(); }catch(x){ inp.focus(); inp.click(); } } }
    else if (a === 'folha') agDiaAbrir(v);
    else if (a === 'novodia'){ e.stopPropagation(); agDiaFechar(); agAbrir(null, { tipo: 'tarefa', data: v }); }
    else if (a === 'link'){ /* abre a sala: nada a fazer aqui */ }
    else if (a === 'filtro'){ agS.filtro = v; agRender(); }
    else if (a === 'novo') agAbrir(null);
    else if (a === 'rel'){ agS.menu = false; rptAgenda(); }
    else if (a === 'busca'){ var ab = !(agS.buscaAb === undefined ? !!agS.busca : agS.buscaAb); agS.buscaAb = ab; if (!ab) agS.busca = ''; agRender(); if (ab){ var ib = qs('agBusca'); if (ib) ib.focus(); } }
    else if (a === 'filtros'){ var nf0 = agdFiltrosAtivos(); var vf = agS.filtrosAb === undefined ? (agS.filtro !== 'tudo' || nf0 > 0) : agS.filtrosAb; agS.filtrosAb = !vf; agRender(); }
    else if (a === 'kcmais'){ var cd = b.closest('[data-agcard]'), mm = cd && cd.querySelector('.kc-mais'); if (mm){ var ab2 = mm.hasAttribute('hidden'); if (ab2) mm.removeAttribute('hidden'); else mm.setAttribute('hidden', ''); b.setAttribute('aria-expanded', String(ab2)); } }
    else if (a === 'importar'){ agS.menu = false; agiAbrir(); }
    else if (a === 'calc'){ agS.menu = false; pzAbrir({}); }
    else if (a === 'selmodo'){ agS.menu = false; ltAtivar(!ltS.on); }
    else if (a === 'flt') agdFiltrosAbrir();
    else if (a === 'menu'){ agS.menu = !agS.menu; agRender(); }
    else if (a === 'det') agdAbrir(k);
    else if (a === 'fatais'){ var iso = b.getAttribute('data-v'); agS.fatAb[iso] = !agFatAberto(iso); agRender(); }
    else if (a === 'copiar') agdCopiarNumero(b.getAttribute('data-n'));
    else if (a === 'nav'){ var n = Number(v); if (agS.vista === 'mes'){ var d = new Date(agS.mes + '-01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); agS.mes = d.toISOString().slice(0, 7); agS.sel = agS.mes + '-01'; } else { agS.ref = pbSoma(agS.ref, 7 * n); } agRender(); }
    else if (a === 'hoje'){ agS.ref = agHoje(); agS.mes = agHoje().slice(0, 7); agS.sel = agHoje(); agRender(); }
    else if (a === 'dia'){ agS.sel = v; if (agS.vista === 'mes' && v.slice(0, 7) !== agS.mes) agS.mes = v.slice(0, 7); agRender(); if (agS.vista === 'semana'){ var g = qs('agd-' + v); if (g && g.scrollIntoView) g.scrollIntoView({ block: 'start' }); } }
    else if (a === 'abrir') agAbrir(k);
    else if (a === 'concluir') agConcluir(k, true);
    else if (a === 'reabrir') agConcluir(k, false);
    else if (a === 'pub'){ var it = agItens().filter(function(x){ return x.key === k; })[0]; if (it && it.pubId){ setActiveTab('publicacoes'); setTimeout(function(){ pbAbrirDetalhe(it.pubId); }, 80); } }
    else if (a === 'acao'){ var it2 = agItens({ quadro: true }).filter(function(x){ return x.key === k; })[0]; if (it2) irParaRelacionado(it2.fonte === 'alvara' ? 'alvara' : 'peticao', it2.id); }
    else if (a === 'modo'){ agS.quadro = v; agRender(); }
    else if (a === 'feito-toggle'){ if (e.target.closest && e.target.closest('[data-agcard]')) return; agS.feitoAberto = !agS.feitoAberto; agRender(); }
    else if (a === 'adiar') agAdiar(k);
    else if (a === 'zap'){ var iz = agdItem(k); if (iz) agdZapAbrir(iz); }
    else if (a === 'pronta') agPronta(k);
    else if (a === 'mover') agMover(k, v);
  }
  w.addEventListener('click', agClique);
  agCliqueGlobal = agClique;
  w.addEventListener('keydown', function(e){
    var c = e.target && e.target.getAttribute && e.target.getAttribute('data-ag') === 'celula' ? e.target : null; if (!c) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){ e.preventDefault(); agDiaAbrir(c.getAttribute('data-v')); }
  });
  /* arrastar cartões do Quadro: por situação muda a situação; por urgência só dá para soltar em Concluído (a data não muda arrastando) */
  var dragKey = '', railFechada = null;
  function colDe(e){ return e.target && e.target.closest ? e.target.closest('[data-agcol]') : null; }
  w.addEventListener('dragstart', function(e){
    var c = e.target.closest ? e.target.closest('[data-agcard]') : null; if (!c) return;
    dragKey = c.getAttribute('data-agcard'); try{ e.dataTransfer.setData('text/plain', dragKey); e.dataTransfer.effectAllowed = 'move'; }catch(x){}
    c.classList.add('arrastado');
    railFechada = w.querySelector('.ag-col-feito.recolhida'); if (railFechada) railFechada.classList.remove('recolhida');   /* a trilha de Concluído abre para receber o cartão */
  });
  /* tocar no cartão abre a ficha da tarefa; botões, o atalho de copiar e o arrasto continuam como antes */
  w.addEventListener('click', function(e){
    var c = e.target.closest ? e.target.closest('[data-agcard]') : null; if (!c) return;
    if (e.target.closest('button,a,input,select,textarea,label,[data-ag],[data-pbcp]')) return;
    agdAbrir(c.getAttribute('data-agcard'));
  });
  var calKey = '', calF = '';
  w.addEventListener('dragstart', function(e){
    var c = e.target.closest ? e.target.closest('.ch[draggable]') : null; if (!c) return;
    calKey = c.getAttribute('data-k'); calF = c.getAttribute('data-f') || 'dia'; try{ e.dataTransfer.setData('text/plain', calKey); e.dataTransfer.effectAllowed = 'move'; }catch(x){}
    c.classList.add('arrastado');
  });
  w.addEventListener('dragover', function(e){ var cel = calKey && e.target.closest ? e.target.closest('.ag-cd') : null; if (!cel) return; if (agPodeSoltar(calKey, calF, cel.getAttribute('data-v'))){ e.preventDefault(); cel.classList.add('drag-over'); } });
  w.addEventListener('dragleave', function(e){ var cel = e.target.closest ? e.target.closest('.ag-cd') : null; if (cel && !cel.contains(e.relatedTarget)) cel.classList.remove('drag-over'); });
  w.addEventListener('drop', function(e){ var cel = calKey && e.target.closest ? e.target.closest('.ag-cd') : null; if (!cel) return; e.preventDefault(); var k2 = calKey, f2 = calF; calKey = ''; cel.classList.remove('drag-over'); agSoltarDia(k2, f2, cel.getAttribute('data-v')); });
  w.addEventListener('dragend', function(){ calKey = ''; Array.prototype.forEach.call(w.querySelectorAll('.ch.arrastado,.ag-cd.drag-over'), function(x){ x.classList.remove('arrastado', 'drag-over'); }); });
  w.addEventListener('dragend', function(){
    dragKey = ''; Array.prototype.forEach.call(w.querySelectorAll('.arrastado,.drag-over'), function(x){ x.classList.remove('arrastado', 'drag-over'); });
    if (railFechada && !agS.feitoAberto) railFechada.classList.add('recolhida'); railFechada = null;
  });
  w.addEventListener('dragover', function(e){ var col = colDe(e); if (!col || !dragKey) return; if (agSoltar(dragKey, col.getAttribute('data-agcol'), true)){ e.preventDefault(); col.classList.add('drag-over'); } });
  w.addEventListener('dragleave', function(e){ var col = colDe(e); if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over'); });
  w.addEventListener('drop', function(e){ var col = colDe(e); if (!col || !dragKey) return; e.preventDefault(); var k2 = dragKey; dragKey = ''; col.classList.remove('drag-over'); railFechada = null; agSoltar(k2, col.getAttribute('data-agcol'), false); });
}
(function(){ window.__horusTeste = Object.assign(window.__horusTeste || {}, { agPodeSoltar: agPodeSoltar }); })();
var AG_IC = { busca: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>', funil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>', mais: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', pontos: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>' };

function agRender(){ var r = prComMemo(agRenderIn); try{ if (agS.diaFolha) agDiaDesenhar(); }catch(e){ console.error('folha do dia', e); } return r; }
function agRenderIn(){
  agMontarTela();
  var w = qs('agWrap'); if (!w) return;
  if (!agS.ref){ agS.ref = agHoje(); agS.mes = agHoje().slice(0, 7); agS.sel = agHoje(); }
  if (ltS.on && (agS.vista === 'resumo' || agS.vista === 'quadro')){ ltS.on = false; ltS.sel = {}; ltBarraRemover(); }
  /* sub-abas padrão (Fase 2): Resumo, Semana, Mês, Lista e Quadro; a última usada fica lembrada */
  if (!agS.mdOk){ agS.mdOk = 1; if (agS.vista === 'semana') agS.vista = mdInicial('agenda', ['meudia', 'semana', 'mes', 'lista', 'quadro']); }
  if (agS.vista === 'semana' || agS.vista === 'mes') agS.ultCal = agS.vista; else if (agS.vista === 'lista' || agS.vista === 'quadro') agS.ultLista = agS.vista;
  var lista = agS.vista !== 'resumo' && agS.vista !== 'meudia';
  if (agS.vista !== 'quadro' && agS.filtro === 'alvara') agS.filtro = 'tudo';
  var nf = lista ? agdFiltrosAtivos() : 0, filtrando = lista && (agS.filtro !== 'tudo' || nf > 0);
  var verBusca = lista && (agS.buscaAb === undefined ? !!agS.busca : agS.buscaAb), verFiltros = lista && (agS.filtrosAb === undefined ? filtrando : agS.filtrosAb);
  /* uma barra só: vistas à esquerda; à direita buscar, filtros, + Novo e ⋯ (Selecionar, Relatório, Importar, Calculadora de prazos) */
  var h = '<div class="ag-barra"><div id="agSeg">' + mdBarraHtml([['resumo', 'Resumo'], ['meudia', 'Meu dia'], ['cal', 'Calendário'], ['lista', 'Lista']], agAbaTopo(), function(k){ return 'data-ag="vista" data-v="' + (k === 'cal' ? (agS.ultCal || 'mes') : (k === 'lista' ? (agS.ultLista || 'lista') : k)) + '"'; }) + '</div>' +
    '<div class="ag-bar-ic">' +
    (lista ? '<button type="button" class="ag-ic' + (verBusca ? ' on' : '') + '" data-ag="busca" aria-label="Buscar" aria-pressed="' + verBusca + '">' + AG_IC.busca + '</button>' +
      '<button type="button" class="ag-ic' + (verFiltros ? ' on' : '') + (filtrando ? ' tem' : '') + '" data-ag="filtros" aria-label="Filtros' + (filtrando ? ' (ativos)' : '') + '" aria-pressed="' + verFiltros + '">' + AG_IC.funil + '</button>' : '') +
    '<button type="button" class="ag-ic ag-novo" data-ag="novo" aria-label="Novo compromisso"><span>Novo</span></button>' +
    '<button type="button" class="ag-ic' + (agS.menu ? ' on' : '') + '" data-ag="menu" aria-label="Mais ações" aria-expanded="' + !!agS.menu + '">' + AG_IC.pontos + '</button></div></div>';
  if (agS.menu) h += '<div class="ag-menu">' + (agS.vista === 'resumo' || agS.vista === 'quadro' ? '' : '<button type="button" class="ag-f" data-ag="selmodo">' + ico('check') + (ltS.on ? 'Cancelar seleção' : 'Selecionar') + '</button>') + '<button type="button" class="ag-f" data-ag="rel">' + ico('printer') + 'Relatório</button><button type="button" class="ag-f" data-ag="importar">' + ico('download') + 'Importar do Control Jus</button><button type="button" class="ag-f" data-ag="calc">' + ico('calculator') + 'Calculadora de prazos</button></div>';
  if (!lista){ w.innerHTML = h + '<div id="agCorpo">' + agCorpo() + '</div>'; if (agS.vista === 'resumo') agCarregarCarga(); return; }
  if (verBusca) h += '<input type="search" id="agBusca" class="ag-busca" placeholder="Buscar compromisso, processo ou cliente" autocomplete="off" value="' + escapeHtml(agS.busca || '') + '" style="margin-top:8px">';
  if (verFiltros) h += '<div class="ag-filtros" style="margin-top:8px">' + [['tudo', 'Tudo'], ['prazo', 'Prazos'], ['audiencia', 'Audiências'], ['tarefa', 'Tarefas'], ['inicial', 'Iniciais']].concat(agS.vista === 'quadro' ? [['alvara', 'Alvarás']] : []).map(function(f){ return '<button type="button" class="ag-f' + (agS.filtro === f[0] ? ' on' : '') + '" data-ag="filtro" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('') +
    '<button type="button" class="ag-f' + (nf ? ' tem' : '') + '" data-ag="flt">Filtros' + (nf ? ' · ' + nf : '') + '</button></div>';
  h += '<div id="agCorpo">' + agCorpo() + '</div>';
  w.innerHTML = h;
}

/* ---- agrupamentos de sub-abas: Calendário (Mês | Semana) e Lista (Lista | Quadro) ---- */
function agAbaTopo(){ var v = agS.vista; return (v === 'semana' || v === 'mes') ? 'cal' : ((v === 'lista' || v === 'quadro') ? 'lista' : v); }
function agSubToggle(){
  var v = agS.vista, a;
  if (v === 'semana' || v === 'mes') a = [['mes', 'Mês'], ['semana', 'Semana']]; else if (v === 'lista' || v === 'quadro') a = [['lista', 'Lista'], ['quadro', 'Quadro']]; else return '';
  return '<div class="segmented ag-sub" role="group" aria-label="Jeito de ver">' + a.map(function(f){ return '<button type="button" class="seg-btn' + (v === f[0] ? ' active' : '') + '" data-ag="vista" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>';
}
function agCalBarra(titulo){
  return '<div class="ag-calbar"><div class="ag-nav"><button type="button" class="icon-btn" data-ag="nav" data-v="-1" aria-label="' + (agS.vista === 'mes' ? 'Mês anterior' : 'Semana anterior') + '">‹</button><b>' + titulo + '</b><button type="button" class="icon-btn" data-ag="nav" data-v="1" aria-label="' + (agS.vista === 'mes' ? 'Próximo mês' : 'Próxima semana') + '">›</button><button type="button" class="btn-text" data-ag="hoje">Hoje</button></div>' + agSubToggle() + '</div>';
}
function agFatBloco(iso, fat){ var fl = fat[iso] || []; return fl.length ? agFatPilula(iso, fl.length) + agFatLista(iso, fl) : ''; }
function agCorpo(){
  if (agS.vista === 'resumo'){ try{ return mjPainel('agenda', mjAgenda()); }catch(e){ console.error('resumo da agenda', e); return '<div class="financeiro-vazio">Não consegui montar o resumo. As outras sub-abas continuam funcionando.</div>'; } }
  if (agS.vista === 'meudia'){ try{ return agMeuDiaHtml(); }catch(e){ console.error('meu dia', e); return '<div class="financeiro-vazio">Não consegui montar o Meu dia. As outras sub-abas continuam funcionando.</div>'; } }
  var todos = agS.vista === 'quadro' ? agEscopoLista(agItens({ quadro: true })).filter(function(i){ return agS.filtro === 'tudo' || i.cat === agS.filtro; }).sort(agOrdem) : agFiltrados(agEscopoLista(agItens())).sort(agOrdemAgir), h = '';
  if (agS.vista === 'quadro') h += agVistaQuadro(todos);
  else if (agS.vista === 'semana') h += agVistaSemana(todos);
  else if (agS.vista === 'mes') h += agVistaMes(todos);
  else h += agVistaLista(todos);
  return h;
}
function agAbertosDoDia(l){ return (l || []).filter(function(i){ return !i.concluido; }); }
function agCarga(l){ var n = agAbertosDoDia(l).length; return n >= 4 ? ' n3' : (n >= 2 ? ' n2' : (n === 1 ? ' n1' : '')); }
function agBadge(l){ var n = agAbertosDoDia(l).length; return n ? '<em class="ag-n" title="' + n + (n === 1 ? ' compromisso' : ' compromissos') + '">' + n + '</em>' : ''; }
/* avisos do dia: audiências a menos de 1 hora uma da outra (por pessoa responsável) e prazo + audiência do mesmo processo no mesmo dia */
function agConflitoHtml(l){
  var ab = agAbertosDoDia(l), msgs = [], min = function(h){ return Number(h.slice(0, 2)) * 60 + Number(h.slice(3)); };
  var au = ab.filter(function(i){ return i.tipo === 'audiencia' && /^\d{2}:\d{2}$/.test(i.hora || ''); }).sort(function(a, b){ return a.hora.localeCompare(b.hora); }), generica = null;
  for (var x = 0; x < au.length; x++) for (var y = x + 1; y < au.length; y++){
    if (min(au[y].hora) - min(au[x].hora) >= 60) break;
    var cx = agRespChaves(au[x]), comuns = agRespChaves(au[y]).filter(function(k){ return cx.indexOf(k) >= 0; });
    if (comuns.length) msgs.push('<b>' + comuns.map(function(k){ return escapeHtml(esNomeChave(k)); }).join(' e ') + '</b> ' + (comuns.length > 1 ? 'têm' : 'tem') + ' duas audiências em horários próximos: ' + escapeHtml(au[x].hora) + ' e ' + escapeHtml(au[y].hora) + '. Confira se dá tempo de ir de uma à outra.');
    else if (!generica) generica = 'Duas audiências em horários próximos: ' + escapeHtml(au[x].hora) + ' e ' + escapeHtml(au[y].hora) + '. Confira se dá tempo de ir de uma à outra.';
  }
  if (generica && !msgs.length) msgs.push(generica);
  au.forEach(function(a){ if (!a.processo) return; var n = prNum(a.processo); var pz = ab.filter(function(p){ return p.tipo === 'prazo' && p.processo && prNum(p.processo) === n; })[0]; if (pz) msgs.push('O processo <b>' + escapeHtml(a.cliente || a.processo) + '</b> tem audiência (' + escapeHtml(a.hora) + ') e prazo (' + escapeHtml(pz.titulo) + ') no mesmo dia.'); });
  return msgs.slice(0, 3).map(function(m){ return '<div class="ag-conf">' + ico('triangle-alert', 16) + '<span>' + m + '</span></div>'; }).join('');
}
function agPorDia(l){ var m = {}; l.forEach(function(i){ var k = agDataAgir(i); (m[k] = m[k] || []).push(i); }); return m; }
function agPontos(l){
  var s = {}; l.forEach(function(i){ if (i.concluido) return; s[i.tipo === 'audiencia' ? 'au' : (i.tipo === 'tarefa' ? 'pe' : 'pr')] = 1; });
  return ['pr', 'au', 'pe'].filter(function(k){ return s[k]; }).map(function(k){ return '<s class="ag-p ' + k + '"></s>'; }).join('');
}
/* dia fatal dos prazos que têm dia de trabalhar antes (o cartão está no dia de trabalhar): no cabeçalho do dia fica UMA pílula "N prazos vencem neste dia";
   toque para abrir a lista daquele dia. Hoje e amanhã abrem sozinhos, em vermelho (é quando importa). */
function agFatais(l){ var m = {}, hoje = agHoje(); l.forEach(function(i){ if (agTemTrab(i) && i.data >= hoje) (m[i.data] = m[i.data] || []).push(i); }); return m; }
function agFatAberto(iso){ var o = agS.fatAb[iso]; return o === undefined ? agDias(iso) <= 1 : !!o; }
function agFatUrg(iso){ return agDias(iso) <= 1; }
function agLinhaFatal(i){
  return '<div class="ag-fina" data-ag="det" data-k="' + escapeHtml(i.key) + '">' + ico('flag', 16) + '<span><b>' + escapeHtml(i.titulo) + '</b>' + (i.cliente ? ' · ' + escapeHtml(i.cliente) : '') + ' <i>(trabalhar até ' + escapeHtml(agAbrevDia(i.trabalhar)) + ')</i></span></div>';
}
function agFatPilula(iso, n){
  var q = agDias(iso) === 0 ? ' hoje' : (agDias(iso) === 1 ? ' amanhã' : ' neste dia'), ab = agFatAberto(iso);
  return '<button type="button" class="ag-fpill' + (agFatUrg(iso) ? ' urg' : '') + '" data-ag="fatais" data-v="' + iso + '" aria-expanded="' + (ab ? 'true' : 'false') + '">' + ico('flag', 14) + n + (n === 1 ? ' prazo vence' : ' prazos vencem') + q + '<span class="ag-fp-s">' + (ab ? '▴' : '▾') + '</span></button>';
}
function agFatLista(iso, fl){ return fl.length && agFatAberto(iso) ? '<div class="ag-fatbox' + (agFatUrg(iso) ? ' urg' : '') + '">' + fl.map(agLinhaFatal).join('') + '</div>' : ''; }
function agCabDia(iso, nFat){
  var f = agNomeFeriado(iso), rec = !f && pbRecesso(iso) && pbDow(iso) !== 0 && pbDow(iso) !== 6;
  var nome = PB_DIAS[pbDow(iso)]; nome = nome.charAt(0).toUpperCase() + nome.slice(1).split('-')[0];
  return '<div class="ag-dia' + (iso === agHoje() ? ' hoje' : '') + (nFat ? ' tem-fat' : '') + '" id="agd-' + iso + '"><span>' + nome + ' · ' + fmtData(iso).slice(0, 5) + (iso === agHoje() ? ' · hoje' : '') + (f ? ' · ' + escapeHtml(f) + ' (sem expediente)' : '') + (rec ? ' · recesso: prazos suspensos' : '') + '</span>' + (nFat ? agFatPilula(iso, nFat) : '') + '</div>';
}

function agVistaSemana(todos){
  var ini = agIniSemana(agS.ref), dias = [], i;
  for (i = 0; i < 7; i++) dias.push(pbSoma(ini, i));
  var por = agPorDia(todos), fat = agFatais(todos), hoje = agHoje(), nAtr = agResumoDia(todos).atr.length;
  var h = agCalBarra(fmtData(dias[0]).slice(0, 5) + ' a ' + fmtData(dias[6]).slice(0, 5));
  if (nAtr) h += '<button type="button" class="ag-atrlink" data-ag="rap" data-v="atr">' + ico('triangle-alert', 15) + nAtr + (nAtr === 1 ? ' atrasado fora desta semana' : ' atrasados') + ' · ver ›</button>';
  h += '<div class="ag-sem2">' + dias.map(function(d){
    var l = por[d] || [], fer = agNomeFeriado(d), rec = !fer && pbRecesso(d) && pbDow(d) !== 0 && pbDow(d) !== 6;
    return '<div class="ag-sdia' + (d === hoje ? ' hoje' : '') + (d < hoje ? ' pas' : '') + '" id="agd-' + d + '"><div class="ag-sd"><span>' + AG_DOW[pbDow(d)] + '</span><b>' + d.slice(8, 10) + '</b></div><div class="ag-sc">' +
      (fer ? '<div class="ag-tag fer">' + escapeHtml(fer) + ' · sem expediente</div>' : '') + (rec ? '<div class="ag-tag rec">Recesso · prazos suspensos</div>' : '') +
      agFatBloco(d, fat) + agConflitoHtml(l) + (l.length ? l.map(agCartao).join('') : '<div class="ag-sv">' + (fer || rec ? '' : 'Nada neste dia.') + '</div>') +
      '<button type="button" class="ag-sadd" data-ag="novodia" data-v="' + d + '" aria-label="Novo compromisso neste dia">Novo neste dia</button></div></div>';
  }).join('') + '</div>';
  return h;
}

/* faixa de um compromisso dentro do dia do calendário (texto inteiro no computador, curto no celular) */
function agChipCal(i, modo){
  var hoje = agHoje(), m = modo === 'fatal' ? '' : agMotivoAtraso(i, hoje), t = String(i.titulo || ''), cls, longo, curto, f = 'dia', pal = t.split(/\s+/)[0] || t;
  if (i.tipo === 'audiencia'){ cls = 'au'; longo = (i.hora ? i.hora + ' ' : '') + (t || 'Audiência'); curto = i.hora || 'Aud.'; }
  else if (i.tipo === 'tarefa'){ cls = 'pe'; longo = t; curto = pal; }
  else if (modo === 'fatal'){ cls = 'pz'; longo = 'Fatal: ' + t; curto = pal; f = 'fatal'; }
  else if (i.situacao === 'pronta' && !i.concluido){ cls = 'pr'; longo = '✓ Pronta: ' + t; curto = pal; f = 'fatal'; }
  else if (agTemTrab(i)){ cls = 'pz'; longo = 'Trabalhar: ' + t; curto = pal; f = 'trab'; }
  else { cls = 'pz'; longo = 'Fatal: ' + t; curto = pal; f = 'fatal'; }
  var drag = i.fonte === 'agenda' && !i.concluido && agArrastaOk();
  return { rank: (cls === 'pz' && f === 'fatal' ? '0' : (i.tipo === 'audiencia' ? '1' + (i.hora || '99:99') : (m ? '2' : (cls === 'pz' ? '3' : (cls === 'pr' ? '4' : '5'))))) + t, n: 1,
    h: '<div class="ch ' + cls + (m ? ' atr' : '') + (i.concluido ? ' ok' : '') + '" data-ag="det" data-k="' + escapeHtml(i.key) + '" data-f="' + f + '"' + (drag ? ' draggable="true"' : '') + ' title="' + escapeHtml(longo + (i.cliente ? ' · ' + i.cliente : '')) + '"><b>' + (m ? '!' : '') + '</b><span class="l">' + escapeHtml(longo) + '</span><span class="c">' + escapeHtml(curto) + '</span></div>' };
}
function agArrastaOk(){ try{ return !!(window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches); }catch(e){ return false; } }
function agVistaMes(todos){
  var primeiro = agS.mes + '-01', ini = pbSoma(primeiro, -pbDow(primeiro)), por = agPorDia(todos), fat = agFatais(todos), hoje = agHoje(), c = '', d, n;
  var ult = pbSoma(agS.mes + '-' + ('0' + new Date(Date.UTC(Number(agS.mes.slice(0, 4)), Number(agS.mes.slice(5, 7)), 0)).getUTCDate()).slice(-2), 0);
  n = Math.ceil((pbDow(primeiro) + Number(ult.slice(8))) / 7) * 7;
  var mesTxt = AG_MESES[Number(agS.mes.slice(5, 7)) - 1]; mesTxt = mesTxt.charAt(0).toUpperCase() + mesTxt.slice(1) + ' ' + agS.mes.slice(0, 4);
  c += agCalBarra(mesTxt);
  c += '<div class="ag-mg">' + AG_DOW.map(function(x){ return '<div class="h"><span class="gd">' + x + '</span><span class="pq">' + x.charAt(0).toUpperCase() + '</span></div>'; }).join('');
  for (var i = 0; i < n; i++){
    d = pbSoma(ini, i);
    var fora = d.slice(0, 7) !== agS.mes, fer = agNomeFeriado(d), rec = !fer && pbRecesso(d) && pbDow(d) !== 0 && pbDow(d) !== 6, chips = [];
    (por[d] || []).forEach(function(x){ chips.push(agChipCal(x, 'agir')); });
    (fat[d] || []).forEach(function(x){ chips.push(agChipCal(x, 'fatal')); });
    chips.sort(function(a, b){ return a.rank.localeCompare(b.rank); });
    c += '<div class="ag-cd' + (fora ? ' fora' : '') + (pbDow(d) === 0 || pbDow(d) === 6 ? ' fim' : '') + (fer || pbDow(d) === 0 ? ' fer' : '') + (d === hoje ? ' hoje' : '') + (d < hoje ? ' pas' : '') + '" data-ag="celula" data-v="' + d + '" role="button" tabindex="0" aria-label="' + escapeHtml(agdDiaSemana(d) + ', ' + fmtData(d).slice(0, 5) + (chips.length ? ', ' + chips.length + (chips.length === 1 ? ' item' : ' itens') : ', sem itens')) + '"><div class="ag-ct"><span class="ag-cn">' + Number(d.slice(8)) + '</span>' +
      (fer ? '<span class="ag-tag fer">' + escapeHtml(fer) + '</span>' : '') + (rec ? '<span class="ag-tag rec">Recesso</span>' : '') +
      '</div><div class="ag-cs">' +
      chips.slice(0, 2).map(function(x){ return x.h; }).join('') + (chips.length > 2 ? '<span class="ag-mais" data-ag="folha" data-v="' + d + '">+' + (chips.length - 2) + ' mais</span>' : '') +
      ((fer || rec) && !chips.length ? '<s class="ag-fb ' + (fer ? 'fer' : 'rec') + '"></s>' : '') + '</div>' +
      (chips.length ? '<div class="ag-cm"><span class="ag-pts">' + agPontos((por[d] || []).concat(fat[d] || [])) + '</span>' + (chips.length > 1 ? '<small>' + chips.length + ' itens</small>' : '') + '</div>' : '') + '</div>';
  }
  c += '</div><div class="ag-leg"><span><s class="ag-p pr"></s>prazo (fatal ou trabalhar)</span><span><s class="ag-p au"></s>audiência</span><span><s class="ag-p pe"></s>tarefa</span><span><s class="ag-p ok"></s>peça pronta</span><span><b class="ag-ex">!</b>atrasado</span></div>';
  return c;
}

/* folha do dia (toque numa célula do calendário): os cartões do dia e "Novo compromisso neste dia" */
function agDiaAbrir(iso){
  agS.diaFolha = iso;
  var ov = qs('overlayAgDia');
  if (!ov){
    ov = document.createElement('div'); ov.className = 'overlay ag-diaov'; ov.id = 'overlayAgDia';
    ov.innerHTML = '<div class="modal ag-folha" role="dialog" aria-modal="true" aria-labelledby="agDiaTit"><div class="ag-gr"></div><div class="modal-head"><div><h2 id="agDiaTit"></h2><div class="ag-fsub" id="agDiaSub"></div></div><button class="icon-btn" id="agDiaX" type="button" aria-label="Fechar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="modal-body" id="agDiaCorpo"></div><div class="ag-fol-rod"><button type="button" class="ag-novodia" id="agDiaNovo" data-ag="novodia" data-v="">Novo neste dia</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function(e){
      if (e.target === ov || (e.target.closest && e.target.closest('#agDiaX'))){ agDiaFechar(); return; }
      if (agCliqueGlobal) agCliqueGlobal(e);
    });
    ov.addEventListener('change', function(e){
      var t = e.target; if (!t || !t.getAttribute || t.getAttribute('data-agmv') === null) return;
      var dia = t.value, ok = agSoltarDia(t.getAttribute('data-agmv'), t.getAttribute('data-f') || 'dia', dia);
      if (!ok) toast('Não dá para mover para essa data (só dias de hoje em diante' + (t.getAttribute('data-f') === 'trab' ? ' e antes do prazo fatal' : '') + ').');
    });
    ov.addEventListener('keydown', function(e){ if (e.key === 'Escape') agDiaFechar(); });
  }
  agDiaDesenhar(); ov.classList.add('show');
  try{ var x = qs('agDiaX'); if (x) x.focus(); }catch(e){}
}
function agDiaFechar(){ agS.diaFolha = ''; var ov = qs('overlayAgDia'); if (ov) ov.classList.remove('show'); }
/* "Mover para…": alternativa de teclado e de toque ao arrastar (o mesmo caminho do arrastar: agSoltarDia) */
function agMoverHtml(i, f, rot){
  if (!i || i.fonte !== 'agenda' || i.concluido) return '';
  return '<div class="ag-mv"><button type="button" class="btn btn-ghost" data-ag="moverdia">' + (rot || 'Mover para…') + '</button><input type="date" data-agmv="' + escapeHtml(i.key) + '" data-f="' + f + '" min="' + agHoje() + '" aria-label="Escolher a nova data"></div>';
}
function agDiaGrupo(t, n, corpo, cl){ return n ? '<section class="ag-gd' + (cl ? ' ' + cl : '') + '"><div class="ag-gt">' + t + ' <em>' + n + '</em></div>' + corpo + '</section>' : ''; }
function agDiaDesenhar(){
  var iso = agS.diaFolha, corpo = qs('agDiaCorpo'); if (!iso || !corpo) return;
  var todos = agFiltrados(agEscopoLista(agItens())).sort(agOrdemAgir), por = agPorDia(todos), fat = agFatais(todos), l = por[iso] || [], fl = fat[iso] || [], fer = agNomeFeriado(iso);
  qs('agDiaTit').textContent = agdDiaSemana(iso) + ', ' + fmtData(iso).slice(0, 5) + (iso === agHoje() ? ' · hoje' : '');
  var fatais = l.filter(function(i){ return i.tipo === 'prazo' && !agTemTrab(i) && !i.concluido; }), aud = l.filter(function(i){ return i.tipo === 'audiencia'; }),
    trab = l.filter(function(i){ return i.tipo === 'prazo' && (agTemTrab(i) || i.concluido); }), tar = l.filter(function(i){ return i.tipo !== 'prazo' && i.tipo !== 'audiencia'; });
  var nAb = agAbertosDoDia(l).length + fl.length;
  qs('agDiaSub').textContent = (nAb ? nAb + (nAb === 1 ? ' item' : ' itens') : 'sem itens') + (fl.length + fatais.length ? ' · ' + (fl.length + fatais.length) + (fl.length + fatais.length === 1 ? ' fatal' : ' fatais') : '');
  var cart = function(i, f){ return agCartao(i) + agMoverHtml(i, f); };
  corpo.innerHTML = (fer ? '<div class="ag-tag fer">' + escapeHtml(fer) + ' · sem expediente</div>' : '') + agConflitoHtml(l) +
    agDiaGrupo('Fatais', fl.length + fatais.length, (fl.length ? '<div class="ag-fatbox' + (agFatUrg(iso) ? ' urg' : '') + '">' + fl.map(agLinhaFatal).join('') + '</div>' : '') + fatais.map(function(i){ return cart(i, 'fatal'); }).join(''), 'fat') +
    agDiaGrupo('Audiências', aud.length, aud.map(function(i){ return cart(i, 'dia'); }).join('')) +
    agDiaGrupo('Trabalhar até hoje', trab.length, trab.map(function(i){ return cart(i, i.concluido ? 'dia' : 'trab'); }).join('')) +
    agDiaGrupo('Tarefas', tar.length, tar.map(function(i){ return cart(i, 'dia'); }).join('')) +
    (!l.length && !fl.length ? '<div class="financeiro-vazio">Nada neste dia.</div>' : '');
  var nv = qs('agDiaNovo'); if (nv) nv.setAttribute('data-v', iso);
}
/* arrastar uma faixa para outro dia muda a data (só no computador): o dia de trabalhar, o prazo fatal ou a data da tarefa/audiência, conforme a faixa */
function agPodeSoltar(key, f, dia){
  var i = agdItem(key); if (!i || i.fonte !== 'agenda' || i.concluido || typeof dia !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia < agHoje()) return false;
  if (i.tipo === 'prazo' && f === 'trab') return dia !== i.trabalhar && dia <= i.data;
  return dia !== i.data;
}
function agSoltarDia(key, f, dia){
  if (!agPodeSoltar(key, f, dia)) return false;
  var i = agdItem(key);
  if (i.tipo === 'prazo' && f === 'trab') agdSalvarDoc(i, { trabalhar: dia >= i.data ? '' : dia }, 'Dia de trabalhar alterado para ' + agAbrevDia(dia) + '.', true);
  else if (i.tipo === 'prazo'){
    var patch = { data: dia };
    if (!(i.trabalhar && i.trabalhar < dia)){ var auto = agAntesUteis(dia, 2); patch.trabalhar = (auto >= agHoje() && auto < dia) ? auto : ''; }
    agdSalvarDoc(i, patch, 'Prazo fatal alterado para ' + agAbrevDia(dia) + '.', true);
  } else agdSalvarDoc(i, { data: dia }, (i.tipo === 'audiencia' ? 'Audiência' : 'Tarefa') + ' movida para ' + agAbrevDia(dia) + '.', true);
  return true;
}

function agVistaLista(todos){
  var hoje = agHoje(), R = agResumoDia(todos), am = R.am, fimSem = pbSoma(hoje, 7), rap = agS.rap || 'tudo', fat = agFatais(todos), h = '';
  var abertos = todos.filter(function(x){ return !x.concluido; }), feitos = todos.filter(function(x){ return x.concluido; }).sort(function(a, b){ return agOrdem(b, a); });
  var amL = [], esta = [], adiante = [];
  abertos.forEach(function(i){
    if (agMotivoAtraso(i, hoje) || agEhHoje(i, hoje)) return;
    var dg = agDataAgir(i); (dg === am ? amL : (dg <= fimSem ? esta : adiante)).push(i);
  });
  var nSem = R.dia.length + amL.length + esta.length;
  h += '<div class="ag-calbar"><div class="ag-rap">' + [['tudo', 'Tudo', ''], ['atr', 'Atrasados', R.atr.length], ['hoje', 'Hoje', R.dia.length], ['sem', '7 dias', nSem]].map(function(c){ return '<button type="button" class="ag-f' + (rap === c[0] ? ' on' : '') + '" data-ag="rap" data-v="' + c[0] + '">' + c[1] + (c[2] !== '' ? ' <small>' + c[2] + '</small>' : '') + '</button>'; }).join('') + '</div>' + agSubToggle() + '</div>';
  var dias = function(l){ var ult = '', s = ''; l.forEach(function(i){ var dg = agDataAgir(i); if (dg !== ult){ ult = dg; var nf = (fat[dg] || []).length; s += agCabDia(dg, nf) + agFatLista(dg, fat[dg] || []) + agConflitoHtml(l.filter(function(x){ return agDataAgir(x) === dg; })); } s += agCartao(i); }); return s; };
  if (rap === 'tudo' || rap === 'atr') h += agFaixa('atr', 'Atrasado', R.atr.length, agAtrasadoHtml(R));
  if (rap === 'tudo' || rap === 'hoje' || rap === 'sem') h += agFaixa('hoje', 'Hoje · ' + escapeHtml(agAbrevDia(hoje)), R.dia.length + (fat[hoje] || []).length, agFatBloco(hoje, fat) + agConflitoHtml(R.dia) + R.dia.map(agCartao).join(''));
  if (rap === 'tudo' || rap === 'sem') h += agFaixa('am', 'Amanhã · ' + escapeHtml(agAbrevDia(am)), amL.length + (fat[am] || []).length, agFatBloco(am, fat) + agConflitoHtml(amL) + amL.map(agCartao).join(''));
  if (rap === 'tudo' || rap === 'sem') h += agFaixa('sem', 'Próximos 7 dias', esta.length, dias(esta));
  if (rap === 'tudo' && adiante.length){
    h += '<button type="button" class="agb adi" data-ag="adiante" aria-expanded="' + !!agS.adiante + '"><span>Mais adiante</span><em>' + adiante.length + ' ' + (agS.adiante ? '▴' : '›') + '</em></button>';
    if (agS.adiante){ h += dias(adiante.slice(0, 80)); if (adiante.length > 80) h += '<div class="saldo-data">Mostrando os 80 primeiros. Use o calendário para ver os demais.</div>'; }
  }
  if ((agS.sit || 'abertos') !== 'abertos' && feitos.length) h += '<div class="agb am"><span>Concluídos e cancelados</span><em>' + feitos.length + '</em></div>' + feitos.slice(0, 30).map(agCartao).join('');
  if (!abertos.length && !((agS.sit || 'abertos') !== 'abertos' && feitos.length)) h += '<div class="financeiro-vazio">Nada na agenda. Toque em “Novo compromisso” ou confirme prazos nas Publicações.</div>';
  else if (rap !== 'tudo' && !(rap === 'atr' ? R.atr.length : (rap === 'hoje' ? R.dia.length : nSem))) h += '<div class="financeiro-vazio">Nada aqui. Toque em “Tudo” para ver o resto.</div>';
  return h;
}
function agTipoLinha(i){
  if (i.tipo === 'audiencia') return 'Audiência ' + fmtData(i.data).slice(0, 5) + (i.hora ? ' · ' + i.hora : '') + (i.audTipo ? ' · ' + i.audTipo : '');
  if (i.tipo === 'tarefa') return 'Fazer até ' + fmtData(i.data).slice(0, 5);
  return 'Prazo fatal ' + fmtData(i.data).slice(0, 5) + (!i.concluido && i.trabalhar && i.trabalhar < i.data ? ' · trabalhar até ' + fmtData(i.trabalhar).slice(0, 5) : '');
}
/* caixas "Trabalhar até" e "Prazo fatal" do prazo aberto (um cartão só, com as duas datas) */
function agDatasPrazo(i){
  var d = agDias(i.data), u = agUteis(i.data), tem = agTemTrab(i);
  var fe = d < 0 ? 'atrasado' : (d === 0 ? 'hoje' : (d === 1 ? 'amanhã' : (u >= 1 ? 'em ' + agUtilTxt(u) : 'em ' + d + ' dias')));
  var h = '<div class="agd2">';
  if (i.situacao === 'pronta') h += '<div class="ok"><small>Peça pronta</small><b>' + ico('check', 14) + escapeHtml(i.prontaEm ? agAbrevDia(i.prontaEm) : 'sim') + '</b><em>' + escapeHtml((i.prontaPor ? 'por ' + String(i.prontaPor).split(' ')[0] + ' · ' : '') + 'falta protocolar') + '</em></div>';
  if (tem){
    var dt = agDias(i.trabalhar), ut = agUteis(i.trabalhar), te = dt < 0 ? 'passou há ' + (ut < 0 ? agUtilTxt(-ut) : (-dt) + (dt === -1 ? ' dia' : ' dias')) : (dt === 0 ? 'hoje' : (dt === 1 ? 'amanhã' : (ut >= 1 ? 'em ' + agUtilTxt(ut) : 'em ' + dt + ' dias')));
    h += '<div class="t' + (dt < 0 ? ' at' : '') + '"><small>Trabalhar até</small><b>' + escapeHtml(agAbrevDia(i.trabalhar)) + '</b><em>' + escapeHtml(te) + '</em></div>';
  }
  return h + '<div class="f"' + (tem || i.situacao === 'pronta' ? '' : ' style="grid-column:1/3"') + '><small>Prazo fatal</small><b>' + escapeHtml(agAbrevDia(i.data)) + '</b><em>' + escapeHtml(fe) + '</em></div></div>';
}
/* atalhos do cartão: peça pronta / protocolar, adiar, editar, WhatsApp (e "Entrar na sala" nas audiências online) */

function agAcoesCartao(i){
  var k = escapeHtml(i.key), b = '';
  if (i.concluido) return '<div class="acx"><button type="button" data-ag="det" data-k="' + k + '">Detalhes</button></div>';
  if (i.tipo === 'audiencia' && /^https?:\/\//i.test(i.link || '')) b += '<a class="pri" data-ag="link" href="' + escapeHtml(i.link) + '" target="_blank" rel="noopener noreferrer">Entrar na sala ↗</a>';
  if (i.fonte === 'agenda' && i.tipo === 'prazo') b += i.situacao === 'pronta' ? '<button type="button" class="vd" data-ag="concluir" data-k="' + k + '">Protocolar</button>' : '<button type="button" class="vd" data-ag="pronta" data-k="' + k + '">' + ico('check') + 'Peça pronta</button>';
  b += '<button type="button" data-ag="adiar" data-k="' + k + '">' + ico('clock') + 'Adiar' + ico('chevron-down', 14).replace('class="ico"', 'class="ico ico-d"') + '</button>';
  b += i.fonte === 'agenda' ? '<button type="button" data-ag="abrir" data-k="' + k + '">' + ico('pencil') + 'Editar</button>' : '<button type="button" data-ag="acao" data-k="' + k + '">' + ico('pencil') + 'Abrir na Iniciais</button>';
  b += '<button type="button" data-ag="det" data-k="' + k + '">Detalhes</button>';
  b += '<button type="button" data-ag="zap" data-k="' + k + '" aria-label="Mensagem de WhatsApp" title="WhatsApp">' + icWhats(20) + '</button>';
  return '<div class="acx">' + b + '</div>';
}
function agBotaoOk(i){
  if (i.fonte === 'alvara') return '';
  var rot = i.concluido ? 'Reabrir' : (i.tipo === 'prazo' ? 'Marcar protocolada' : (i.tipo === 'audiencia' ? 'Marcar como realizada' : 'Concluir'));
  return '<button type="button" class="agc-ok' + (i.concluido ? ' on' : '') + '" data-ag="' + (i.concluido ? 'reabrir' : 'concluir') + '" data-k="' + escapeHtml(i.key) + '" aria-label="' + rot + '" title="' + rot + '">' + ico('check', 18) + '</button>';
}
/* "Peça pronta": o prazo segue aberto até ser protocolado; quem marcou fica registrado (o proprietário recebe o aviso no celular) */
function agPronta(key){
  var i = agdItem(key); if (!i || i.fonte !== 'agenda' || i.tipo !== 'prazo' || i.concluido) return;
  agdSalvarDoc(i, { situacao: 'pronta', prontaEm: agHoje(), prontaPor: esS.eu ? esS.eu.nome : '' }, 'Peça pronta. Falta protocolar.', true);
}

/* segunda linha do cartão compacto: cliente + o que importa (fatal, hora, sala) */
function agSubCp(i){
  var p = [], d = i.doc || {}, hoje = agHoje();
  if (i.cliente) p.push(escapeHtml(i.cliente));
  if (i.tipo === 'prazo'){
    if (i.situacao === 'pronta' && !i.concluido) p.push('<b class="agm-ok">pronta ' + ico('check', 13) + (i.prontaPor ? ' por ' + escapeHtml(String(i.prontaPor).split(' ')[0]) : '') + '</b>');
    p.push(i.data === hoje ? 'prazo fatal hoje' : 'fatal ' + escapeHtml(agAbrevDia(i.data)));
  } else if (i.tipo === 'audiencia'){
    var ss = d.sessao || null;
    if (ss && ss.orgao) p.push(escapeHtml(ss.orgao));
    if (ss && ss.sustentar && ss.inscAte) p.push(ss.inscFeita ? 'inscrição feita ' + ico('check', 13) : 'inscrição até ' + escapeHtml(fmtData(ss.inscAte).slice(0, 5) + (ss.inscHora ? ' ' + ss.inscHora : '')));
    if (i.modalidade) p.push(escapeHtml(AG_MODAL[i.modalidade] || i.modalidade).toLowerCase());
    if (i.local) p.push(ico('map-pin', 13) + escapeHtml(i.local));
    if (!i.concluido && /^https?:\/\//i.test(i.link || '')) p.push('<a class="agc-sala" data-ag="link" href="' + escapeHtml(i.link) + '" target="_blank" rel="noopener noreferrer">Entrar na sala ↗</a>');
  } else p.push('tarefa');
  return p.join(' · ');
}
function agCartao(i){
  var c = agChipCp(i), cls = i.concluido ? 'ok' : (i.situacao === 'pronta' ? 'pronta' : (i.tipo === 'audiencia' ? 'au' : (i.tipo === 'tarefa' ? 'pe' : 'pr'))), k = escapeHtml(i.key), d = i.doc || {}, tags = '', aberto = !i.concluido && i.tipo === 'prazo';
  if (i.situacao === 'elaboracao') tags += '<span class="pb-tg pz">Em andamento</span>';
  if (i.situacao === 'pronta' && !i.concluido) tags += '<span class="pb-tg ok">Peça pronta</span>';
  if (/alta/i.test(d.prioridade || '')) tags += '<span class="pb-tg pz">Prioridade alta</span>';
  if (d.plan && d.plan.id){ if (d.delegadoPor) tags += '<span class="pb-tg">delegado por ' + escapeHtml(d.delegadoPor) + '</span>'; if (d.aguardando) tags += '<span class="pb-tg pz">aguardando cliente</span>'; if (d.respNome && !(Array.isArray(d.resp) && d.resp.some(function(k){ return String(k).indexOf('n:') !== 0; }))) tags += '<span class="pb-tg">' + escapeHtml(d.respNome) + ' (sem acesso)</span>'; }
  if (i.tipo === 'audiencia' && i.modalidade) tags += '<span class="pb-tg">' + escapeHtml(AG_MODAL[i.modalidade] || i.modalidade) + '</span>';
  if (i.tipo === 'audiencia' && d.sessao && d.sessao.sustentar) tags += '<span class="pb-tg nv">Sustentação oral</span>';
  if (i.pubId) tags += '<span class="pb-tg nv">via publicação</span>';
  if (i.fonte === 'caso') tags += '<span class="pb-tg">da inicial</span>';
  if (i.concluido && !i.cancelado && i.tipo === 'prazo' && i.protocoladoEm) tags += '<span class="pb-tg ok">Protocolada em ' + escapeHtml(fmtData(i.protocoladoEm)) + '</span>';
  if (i.tipo === 'tarefa' && d.compartilhada === true) tags += '<span class="pb-tg nv">compartilhada</span>';
  if (i.tipo === 'tarefa' && d.repete) tags += '<span class="pb-tg nv">↻ ' + escapeHtml(rpTexto(d.repete)) + '</span>';
  if (esS.eu && agS.escopo === 'escritorio' && i.tipo !== 'tarefa' && i.fonte !== 'alvara' && !agRespChaves(i).length && !d.respNome) tags += '<span class="pb-tg">sem responsável</span>';   /* só aparece quando se olha o escritório todo (na "Minha agenda" seria ruído) */
  if (i.concluido && !i.cancelado && d.concluidoPor) tags += '<span class="pb-tg ok">por ' + escapeHtml(String(d.concluidoPor).split(' ')[0]) + '</span>';
  if (esS.eu) tags += agRespAvatares(i, 3) + agProcAvatares(i);
  else (Array.isArray(d.responsaveis) ? d.responsaveis : []).slice(0, 3).forEach(function(n){ tags += '<span class="agc-av" title="' + escapeHtml(n) + '">' + escapeHtml(agdSigla(n)) + '</span>'; });
  var ext = (i.processo ? '<div class="agc-n"><span>' + escapeHtml(i.processo) + '</span><button type="button" class="agc-cp" data-ag="copiar" data-n="' + escapeHtml(i.processo) + '" aria-label="Copiar o número do processo" title="Copiar o número">' + AGD_COPIA + '</button></div>' : '') +
    (i.tipo === 'audiencia' && d.sessao && (d.sessao.orgao || (d.sessao.sustentar && d.sessao.inscAte)) ? '<div class="agc-s">' + escapeHtml([d.sessao.orgao, d.sessao.sustentar && d.sessao.inscAte ? (d.sessao.inscFeita ? 'inscrição feita' : 'inscrição até ' + fmtData(d.sessao.inscAte).slice(0, 5) + (d.sessao.inscHora ? ' ' + d.sessao.inscHora : '')) : ''].filter(Boolean).join(' · ')) + '</div>' : '');
  return ltEnvolver(i, '<div class="agc cp ' + cls + (agS.aberto === i.key ? ' aberto' : '') + '" data-ag="exp" data-k="' + k + '"><div style="min-width:0"><div class="agc-t">' + escapeHtml(i.titulo) + '</div><div class="agc-s">' + agSubCp(i) + '</div></div>' +
    '<span class="est est-' + c.c + ' agc-chip">' + escapeHtml(c.t) + '</span>' + agBotaoOk(i) +
    '<div class="agc-x"><div class="agc-tipo">' + escapeHtml(aberto ? 'Prazo' : agTipoLinha(i)) + '</div>' + ext + (aberto ? agDatasPrazo(i) : '') + '<div class="agc-tg">' + tags + '</div>' + agAcoesCartao(i) + '</div></div>');
}
/* toca no cartão compacto: abre (só um por vez) mostrando datas e ações; tocar de novo fecha */
function agAlternarCartao(c){
  var k = c.getAttribute('data-k'), ja = c.classList.contains('aberto');
  Array.prototype.forEach.call(document.querySelectorAll('.agc.cp.aberto'), function(x){ x.classList.remove('aberto'); });
  if (!ja) c.classList.add('aberto');
  agS.aberto = ja ? '' : k;
}

/* ---------- Meu dia: só o que pede ação hoje ---------- */

function agMini(i){ return agCartao(i); }
/* ---- Meu dia: o que vem de outras abas (Delegadas, contas fixas, dinheiro). O Meu dia só LÊ essas abas e oferece o botão de resolver; não guarda nada seu. ---- */
function agMdRefazer(){ try{ if (activeTab === 'agenda' && agS.vista === 'meudia') agRender(); agRenderInicio(); }catch(e){ console.error('meu dia', e); } }
function agMdMinha(){ return !esS.eu || agS.escopo === 'minha' || !(typeof ppDono === 'function' && ppDono()); }
function agMdDelegadas(){
  if (typeof dgTarefas !== 'function') return [];
  if (!dgS.ok){ if (!dgS.carregando) dgCarregar(true).then(function(){ agMdRefazer(); }).catch(function(){}); return []; }
  var hoje = agHoje(), meus = dgMeus(), so = agMdMinha(), l = [];
  dgTarefas().forEach(function(d){
    if (dgFeita(d) || (so && !(d.resp && meus.indexOf(d.resp) >= 0))) return;
    if (dgEhFixaT(d)){ var e = dgTFixaEstado(d); if ((e.est === 'atrasada' || e.est === 'hoje') && e.prox) l.push({ id: d.id, fixa: true, titulo: d.titulo || 'Tarefa fixa', data: e.prox.data, atrasada: e.est === 'atrasada', resp: d.resp, cliente: d.cliente || '' }); return; }
    var dt = d.trabalhar && d.trabalhar < (d.fatal || '9999') ? d.trabalhar : d.fatal;
    if (!dt || dt > hoje) return;
    l.push({ id: d.id, titulo: d.titulo || 'Tarefa', data: dt, atrasada: dt < hoje, resp: d.resp, cliente: d.cliente || '', fatal: d.fatal || '', por: d.delegadoPor || '' });
  });
  return l.sort(function(x, y){ return x.data.localeCompare(y.data) || x.titulo.localeCompare(y.titulo, 'pt-BR'); });
}
/* contas fixas do escritório: entram 2 dias ANTES do vencimento (para não esquecer), no dia e enquanto estiverem atrasadas; só para quem vê as contas fixas na Central (estagiário e proprietário) */
function agMdContas(){
  if (typeof dgFixas !== 'function' || !dgS.ok || (typeof ppItemAtencaoOk === 'function' && !ppItemAtencaoOk({ origem: 'fixa' }))) return [];
  var lim = pbSoma(agHoje(), 2), out = [];
  dgFixas().forEach(function(f){
    if (f.ativa === false) return;
    dgOcorrencias(f, dgFixaDe(f), lim).forEach(function(o){ if (!dgPagaEm(f, o.c)) out.push({ id: f.id, c: o.c, data: o.data, titulo: f.titulo || 'Conta', valor: Number(f.valor) || 0 }); });
  });
  return out.sort(function(x, y){ return x.data.localeCompare(y.data) || x.titulo.localeCompare(y.titulo, 'pt-BR'); });
}
/* parcelas, acordos e alvarás a receber que venceram ou vencem hoje (as mesmas regras de papel da Central: proprietário e advogado; o estagiário não vê dinheiro de clientes) */
function agMdDinheiro(){
  var hoje = agHoje(), l = [];
  try{ l = getPainelAtencao().filter(function(x){ return x.origem === 'upcoming' && !x.ehPrazo && x.it && x.it.data && x.it.data <= hoje; }); }catch(e){ console.error('dinheiro no Meu dia', e); }
  return l.map(function(x){ return x.it; });
}
function agMdFeitosExtras(){
  var hoje = agHoje(), n = 0;
  try{
    if (typeof dgTarefas === 'function' && dgS.ok){ var meus = dgMeus(), so = agMdMinha(); dgTarefas().forEach(function(d){ if (dgFeita(d) && d.concluidoEm === hoje && (!so || (d.resp && meus.indexOf(d.resp) >= 0))) n++; }); }
    if (typeof dgFixas === 'function' && dgS.ok && (typeof ppItemAtencaoOk !== 'function' || ppItemAtencaoOk({ origem: 'fixa' }))) dgFixas().forEach(function(f){ var pg = dgPagamentos(f); Object.keys(pg).forEach(function(c){ if (pg[c] && pg[c].data === hoje) n++; }); });
  }catch(e){}
  return n;
}

function agMdDados(){
  var hoje = agHoje(), todos = agEscopoLista(agItens()), R = agResumoDia(todos), D = { R: R, hoje: hoje, am: R.am };
  D.dg = agMdDelegadas(); D.contas = agMdContas(); D.din = agMdDinheiro();
  D.feitos = todos.filter(function(i){ var d = i.doc || {}; return (i.concluido && !i.cancelado && d.concluidoEm === hoje) || (i.situacao === 'pronta' && !i.concluido && i.prontaEm === hoje); }).length + agMdFeitosExtras();
  D.abertosHoje = R.dia.length + R.atr.length + D.dg.length + D.contas.length + D.din.length;
  D.total = D.feitos + D.abertosHoje;
  return D;
}

function agMdLinha(cls, rot, est, titulo, sub, btn){
  return '<div class="agc cp ' + cls + '"><div style="min-width:0"><div class="agc-t">' + escapeHtml(titulo) + '</div><div class="agc-s"><b>' + rot + '</b>' + (sub ? ' · ' + sub : '') + '</div></div>' + (est ? '<span class="est est-' + est[1] + ' agc-chip">' + escapeHtml(est[0]) + '</span>' : '<span></span>') + btn + '</div>';
}
function agMdBtn(a, rot, attrs){ return '<button type="button" class="agc-ok" data-agmd="' + a + '" ' + attrs + ' aria-label="' + rot + '" title="' + rot + '">' + ico('check', 18) + '</button>'; }
function agMdEstData(iso){
  var d = agDias(iso);
  return d < 0 ? ['Atrasada há ' + (-d) + (d === -1 ? ' dia' : ' dias'), 'atraso'] : (d === 0 ? ['Vence hoje', 'breve'] : (d === 1 ? ['Amanhã', 'breve'] : ['Em ' + d + ' dias', 'ok']));
}
function agMdDelegadaHtml(x){
  var dono = typeof ppDono === 'function' && ppDono(), quem = !agMdMinha() && x.resp && typeof dgCurto === 'function' ? dgCurto(x.resp) : '';
  var sub = [x.cliente ? escapeHtml(x.cliente) : '', x.fixa ? 'tarefa fixa' : (x.por ? 'delegada por ' + escapeHtml(dgCurto(x.por)) : ''), quem ? 'com ' + escapeHtml(quem) : '', x.fatal && x.fatal !== x.data ? 'fatal ' + escapeHtml(agAbrevDia(x.fatal)) : ''].filter(Boolean).join(' · ');
  return agMdLinha('pe', 'Delegada', x.atrasada ? ['Atrasada', 'atraso'] : ['Hoje', 'breve'], x.titulo, sub, agMdBtn(x.fixa ? 'tfixa' : 'dgfeita', 'Marcar como feita', 'data-id="' + escapeHtml(x.id) + '"'));
}
function agMdContaHtml(x){
  return agMdLinha('pr', 'Conta fixa', agMdEstData(x.data), x.titulo + (x.valor ? ' · ' + fmtMoeda(x.valor) : ''), 'vencimento ' + escapeHtml(fmtData(x.data).slice(0, 5)) + ' · conta do escritório', agMdBtn('conta', 'Registrar o pagamento', 'data-id="' + escapeHtml(x.id) + '" data-c="' + escapeHtml(x.c) + '"'));
}
function agMdDinheiroHtml(it){
  var atr = it.data < agHoje();
  return agMdLinha('au', 'A receber', atr ? ['Atrasado', 'atraso'] : ['Hoje', 'breve'], (it.cliente || 'Sem nome') + ' · ' + fmtMoeda(it.valor), escapeHtml(it.label || 'Parcela') + ' · ' + (atr ? 'venceu em ' : 'vence em ') + escapeHtml(fmtData(it.data)), agMdBtn('receber', 'Registrar o recebimento', 'data-ch="' + escapeHtml(it.chave) + '"'));
}

/* faixa colorida com a contagem (some se estiver vazia) */
function agFaixa(cl, tit, n, corpo){ return n ? '<div class="agb ' + cl + '"><span>' + tit + '</span><em>' + n + '</em></div>' + corpo : ''; }
/* o bloco Atrasado separa o que mudou de natureza: prazo vencido, trabalho atrasado, tarefa atrasada e audiência que passou (foi realizada?) */
function agAtrasadoHtml(R){
  var grupos = [[R.venc, 'Prazo vencido'], [R.trab, 'Trabalho atrasado (o prazo fatal ainda não chegou)'], [R.tar, 'Tarefas atrasadas'], [R.aud, 'Audiências que passaram: foi realizada?']], n = grupos.filter(function(g){ return g[0].length; }).length;
  return grupos.map(function(g){ return g[0].length ? (n > 1 || g[0] === R.aud ? '<div class="agb-sub">' + g[1] + ' · ' + g[0].length + '</div>' : '') + g[0].map(agCartao).join('') : ''; }).join('');
}
/* Meu dia em 3 níveis (Parte 7): 1) o que é de HOJE domina a tela; 2) Atrasados (recolhível, por tipo); 3) Próximos 7 dias e Dinheiro e contas começam recolhidos */
function agMdAb(){ return agS.mdAb || (agS.mdAb = { atr: true, sete: false, din: false }); }
function agMdSec(cl, id, tit, n, corpo){
  if (!n) return '';
  var on = !!agMdAb()[id];
  return '<button type="button" class="agb ' + cl + ' agb-t" data-ag="mdsec" data-s="' + id + '" aria-expanded="' + on + '"><span>' + tit + '</span><em>' + n + '</em><i class="agb-ch" aria-hidden="true">' + (on ? '▴' : '▾') + '</i></button>' + (on ? corpo : '');
}
/* o que cai de amanhã até daqui a 7 dias, no dia de agir (a mesma regra da Lista); a peça pronta fica na própria faixa */
function agMdSete(todos, hoje){
  var lim = pbSoma(hoje, 7), dd = function(i){ return i.tipo === 'audiencia' ? i.data : agDataAgir(i); };
  return todos.filter(function(i){
    if (i.concluido || i.cancelado || agMotivoAtraso(i, hoje) || (i.tipo === 'prazo' && i.situacao === 'pronta')) return false;
    var d = dd(i); return d > hoje && d <= lim;
  }).sort(function(a, b){ return dd(a).localeCompare(dd(b)) || agOrdemAgir(a, b); });
}
function agMdSeteHtml(l, R){
  var dd = function(i){ return i.tipo === 'audiencia' ? i.data : agDataAgir(i); }, ult = '', h = '';
  l.forEach(function(i){
    var d = dd(i);
    if (d !== ult){ ult = d; h += '<div class="agb-sub">' + (d === R.am ? 'Amanhã' : escapeHtml(agdDiaSemana(d))) + ' · ' + escapeHtml(fmtData(d).slice(0, 5)) + '</div>'; }
    h += agCartao(i);
  });
  if (R.fatAm.length) h += '<div class="agb-sub">Vencem amanhã (o trabalho é antes) · ' + R.fatAm.length + '</div><div class="ag-fatbox urg">' + R.fatAm.map(agLinhaFatal).join('') + '</div>';
  return h;
}
function agMeuDiaHtml(){
  var D = agMdDados(), R = D.R, hoje = D.hoje, todos = agEscopoLista(agItens()), sete = agMdSete(todos, hoje), nSete = sete.length + R.fatAm.length;
  var dgAtr = D.dg.filter(function(x){ return x.atrasada; }), dgHj = D.dg.filter(function(x){ return !x.atrasada; }), nHoje = R.dia.length + dgHj.length, nAtr = R.atr.length + dgAtr.length, nDin = D.contas.length + D.din.length;
  var kpi = function(cl, n, rot, s){ return '<button type="button" class="agm-k ' + cl + '" data-ag="mdkpi" data-s="' + s + '"><b>' + n + '</b><span>' + rot + '</span></button>'; };
  var h = '<div class="agm-h"><b>' + escapeHtml(agdDiaSemana(hoje) + ', ' + fmtData(hoje).slice(0, 5)) + '</b><small>hoje</small></div>' +
    '<div class="agm-kpis">' + kpi('r', nAtr, nAtr === 1 ? 'atrasado' : 'atrasados', 'atr') + kpi('h', nHoje, 'hoje', 'hoje') + kpi('s', nSete, 'em 7 dias', 'sete') + '</div>';
  if (D.total) h += '<div class="agm-prog"><i style="width:' + Math.round(D.feitos / D.total * 100) + '%"></i></div><div class="saldo-data" style="margin:0 0 4px">' + D.feitos + ' de ' + D.total + ' resolvidos hoje</div>';
  var hojeH = agFaixa('hoje', 'Hoje', R.dia.length, R.dia.map(agCartao).join('')) + agFaixa('pr', 'Peça pronta · conferir e protocolar', R.prontas.length, R.prontas.map(agCartao).join('')) +
    agFaixa('dg', agMdMinha() ? 'Delegadas a mim' : 'Delegadas (escritório)', dgHj.length, dgHj.map(agMdDelegadaHtml).join(''));
  if (!D.abertosHoje && !R.prontas.length) hojeH += '<div class="financeiro-vazio">Nada pedindo ação hoje.</div>';
  var dinH = D.contas.length ? '<div class="agb-sub">Contas fixas · vencem em até 2 dias · ' + D.contas.length + '</div>' + D.contas.map(agMdContaHtml).join('') : '';
  if (D.din.length) dinH += '<div class="agb-sub">Dinheiro a receber · vencido ou de hoje · ' + D.din.length + '</div>' + D.din.map(agMdDinheiroHtml).join('');
  var ladoH = agMdSec('atr', 'atr', 'Atrasados', nAtr, agAtrasadoHtml(R) + (dgAtr.length ? '<div class="agb-sub">Delegadas atrasadas · ' + dgAtr.length + '</div>' + dgAtr.map(agMdDelegadaHtml).join('') : '')) + agMdSec('am', 'sete', 'Próximos 7 dias', nSete, agMdSeteHtml(sete, R)) + agMdSec('ct', 'din', 'Dinheiro e contas', nDin, dinH);
  return h + '<div class="agm-grid"><div class="agm-c1" id="agmHoje">' + hojeH + '</div><div class="agm-c2">' + ladoH + '</div></div>' +
    '<div class="agb-mais"><button type="button" class="btn-text" data-ag="vista" data-v="lista">Ver tudo na Lista ›</button></div>';
}

/* ---------- Quadro (Kanban geral: prazos, audiências, tarefas, prazos das Iniciais e previsões dos Alvarás) ---------- */
var AG_ICO = { prazo: ['scale', '#D93B3B'], audiencia: ['user', '#2A78D6'], tarefa: ['check', '#C98500'], inicial: ['doc', '#B7791E'], alvara: ['bank', '#2A78D6'] };
function agColunas(todos){
  var hoje = agHoje(), iniSem = agIniSemana(hoje), fimSem = pbSoma(iniSem, 6), fimProx = pbSoma(fimSem, 7), recente = pbSoma(hoje, -30), cols;
  if (agS.quadro === 'situacao'){
    cols = [{ k: 'afazer', t: 'A fazer', ic: 'list', l: [] }, { k: 'elaboracao', t: 'Em andamento', ic: 'doc', l: [] }, { k: 'pronta', t: 'Peça pronta', ic: 'check', l: [] }, { k: 'acomp', t: 'Acompanhando', ic: 'user', l: [] }, { k: 'feito', t: 'Concluído', ic: 'check', l: [] }];
    todos.forEach(function(i){
      if (i.concluido){ if (i.data >= recente) cols[4].l.push(i); }
      else if (i.fonte !== 'agenda') cols[3].l.push(i);
      else if (i.situacao === 'pronta') cols[2].l.push(i);
      else if (i.situacao === 'elaboracao') cols[1].l.push(i);
      else cols[0].l.push(i);
    });
  } else {
    cols = [{ k: 'atrasado', t: 'Atrasado', ic: 'alert', l: [] }, { k: 'hoje', t: 'Hoje', ic: 'clip', l: [] }, { k: 'semana', t: 'Esta semana', ic: 'list', l: [] }, { k: 'proxima', t: 'Próxima semana', ic: 'list', l: [] }, { k: 'adiante', t: 'Mais adiante', ic: 'list', l: [] }, { k: 'feito', t: 'Concluídos', ic: 'check', l: [] }];
    todos.forEach(function(i){
      if (i.concluido){ if (i.data >= recente) cols[5].l.push(i); return; }
      /* mesma regra do Meu dia/Lista: atraso por agMotivoAtraso (inclui audiência passada) e dia de agir; a data fatal fica só no cartão */
      var dg = i.tipo === 'audiencia' ? i.data : agDataAgir(i);
      if (agMotivoAtraso(i, hoje) || dg < hoje) cols[0].l.push(i);
      else if (dg === hoje) cols[1].l.push(i);
      else if (dg <= fimSem) cols[2].l.push(i);
      else if (dg <= fimProx) cols[3].l.push(i);
      else cols[4].l.push(i);
    });
  }
  cols.forEach(function(c){ c.l.sort(c.k === 'feito' ? function(a, b){ return agOrdem(b, a); } : agOrdem); });
  return cols;
}
function agCartaoQuadro(i){
  var c = agChip(i), ic = AG_ICO[i.cat] || AG_ICO.prazo, sit = agS.quadro === 'situacao', k = escapeHtml(i.key), tags = '', btn = '';
  tags += '<span class="est est-' + c.c + '">' + escapeHtml(c.t) + '</span>';
  if (i.fonte === 'caso') tags += '<span class="fv-chip">Inicial' + (i.faseTxt ? ' · ' + escapeHtml(i.faseTxt) : '') + '</span>';
  else if (i.fonte === 'alvara') tags += '<span class="fv-chip">Alvará' + (i.faseTxt ? ' · ' + escapeHtml(i.faseTxt) : '') + '</span>';
  else tags += '<span class="fv-chip">' + (i.tipo === 'audiencia' ? 'Audiência' : (i.tipo === 'tarefa' ? 'Tarefa' : AG_SITUACAO[i.situacao])) + '</span>';
  var prim = '', sec = '';
  if (!i.concluido){
    if (i.fonte === 'alvara') prim += '<button type="button" class="q-b q-neutro" data-ag="acao" data-k="' + k + '">Abrir alvará</button>';
    else if (sit && i.fonte === 'agenda' && i.tipo !== 'audiencia' && i.situacao === 'afazer') prim += '<button type="button" class="q-b q-ouro" data-ag="mover" data-k="' + k + '" data-v="elaboracao">Avançar ›</button>';
    else if (i.fonte === 'agenda' && i.tipo === 'prazo' && i.situacao === 'pronta') prim += '<button type="button" class="q-b q-verde" data-ag="concluir" data-k="' + k + '">Protocolar</button>';
    else if (sit && i.fonte === 'agenda' && i.tipo === 'prazo' && i.situacao === 'elaboracao'){ prim += '<button type="button" class="q-b q-verde" data-ag="pronta" data-k="' + k + '">' + ico('check') + 'Peça pronta</button>'; sec += '<button type="button" class="q-b q-verde" data-ag="concluir" data-k="' + k + '">Marcar protocolada</button>'; }
    else prim += '<button type="button" class="q-b q-verde" data-ag="concluir" data-k="' + k + '">' + (i.tipo === 'prazo' ? 'Marcar protocolada' : (i.tipo === 'audiencia' ? 'Realizada' : 'Concluir')) + '</button>';
    if (sit && i.fonte === 'agenda' && i.tipo !== 'audiencia' && (i.situacao === 'elaboracao' || i.situacao === 'pronta')) sec += '<button type="button" class="q-b q-neutro" data-ag="mover" data-k="' + k + '" data-v="' + (i.situacao === 'pronta' ? 'elaboracao' : 'afazer') + '">‹ Voltar</button>';
    sec += '<button type="button" class="q-b q-azul" data-ag="adiar" data-k="' + k + '">Adiar</button>';
    if (i.fonte === 'caso') sec += '<button type="button" class="q-b q-neutro" data-ag="acao" data-k="' + k + '">Abrir na aba Iniciais</button>';
    else if (i.fonte === 'agenda') sec += '<button type="button" class="q-b q-neutro" data-ag="abrir" data-k="' + k + '">Editar</button>';
  } else if (i.fonte !== 'alvara') prim += '<button type="button" class="q-b q-azul" data-ag="reabrir" data-k="' + k + '">Reabrir</button>';
  /* alternativas ao arrastar (celular e teclado): mudar a situação (Por situação) e mudar a data (tarefa e audiência; o prazo usa “Adiar”) */
  if (!i.concluido && i.fonte === 'agenda'){
    if (sit){
      var ops = [['afazer', 'A fazer'], ['elaboracao', 'Em andamento'], ['pronta', 'Peça pronta'], ['feito', 'Concluído']].filter(function(o){ return agSoltar(i.key, o[0], true); });
      if (ops.length) sec += '<label class="kc-sel"><span>Mudar situação</span><select data-agmvcol="' + k + '" aria-label="Mudar situação"><option value="">Escolher…</option>' + ops.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>';
    }
    if (i.tipo !== 'prazo') sec += agMoverHtml(i, 'dia', 'Mudar data…');
  }
  /* 1 botão principal + ⋯ (o resto: Adiar, Editar, Voltar…); tocar no cartão já abre a ficha */
  btn = prim + (sec ? '<button type="button" class="q-b q-neutro kc-mm" data-ag="kcmais" data-k="' + k + '" aria-label="Mais ações" aria-expanded="false">⋯</button>' : '');
  return '<div class="kanban-card ag-kc ' + i.cat + (i.concluido ? ' ok' : '') + '" data-agcard="' + k + '" draggable="true"><div class="kc-top">' + fvIc(ic[0], ic[1]) + '<div class="kc-tit"><div class="kc-nome">' + escapeHtml(i.titulo) + '</div>' + (i.processo || i.cliente ? '<div class="kc-sub kc-proc"><span>' + escapeHtml(i.cliente || '') + '</span>' + (i.processo ? pbBtnCopiar({ numero: i.processo }) : '') + '</div>' : '') + (i.processo ? '<div class="kc-sub kc-num">' + escapeHtml(i.processo) + '</div>' : '') + '</div></div>' +
    '<div class="kc-sub" style="margin-top:6px">' + escapeHtml(agTipoLinha(i)) + '</div>' + (i.tipo === 'audiencia' && i.local ? '<div class="kc-sub">' + ico('map-pin', 14) + escapeHtml(i.local) + '</div>' : '') + (i.concluido && i.tipo === 'prazo' && i.protocoladoEm ? '<div class="kc-sub">Protocolada em ' + escapeHtml(fmtData(i.protocoladoEm)) + '</div>' : '') + '<div class="kc-chips">' + tags + '</div><div class="kc-acoes">' + btn + (i.tipo === 'audiencia' && /^https?:\/\//i.test(i.link) ? '<a class="q-b q-neutro" href="' + escapeHtml(i.link) + '" target="_blank" rel="noopener noreferrer">Entrar na sala ↗</a>' : '') + '</div>' + (sec ? '<div class="kc-acoes kc-mais" hidden>' + sec + '</div>' : '') + '</div>';
}
/* solta um cartão do Quadro numa coluna: devolve se pode; com teste = true só confere, sem mudar nada */
function agSoltar(key, ck, teste){
  var i = agItens({ quadro: true }).filter(function(x){ return x.key === key; })[0]; if (!i) return false;
  var alvo = ck === 'feito' ? 'feito' : ((agS.quadro === 'situacao' && (ck === 'afazer' || ck === 'elaboracao' || ck === 'pronta')) ? ck : '');
  if (!alvo || i.fonte === 'alvara') return false;
  if (alvo !== 'feito' && (i.fonte !== 'agenda' || i.tipo === 'audiencia')) return false;
  if (alvo === 'pronta' && i.tipo !== 'prazo') return false;   /* “Peça pronta” só existe para prazo */   /* “Em andamento” não existe para audiência nem para prazo vindo das Iniciais */
  if (alvo === 'feito' ? (i.concluido && !i.cancelado) : (!i.concluido && i.situacao === alvo)) return false;   /* já está lá */
  if (teste) return true;
  agdSituacao(i, alvo); return true;
}
function agVistaQuadro(todos){
  var cols = agColunas(todos), h = '<div class="ag-calbar">' + agSubToggle() + '</div><div class="pb-seg-lin"><div class="segmented" id="agModo">' + [['urgencia', 'Por urgência'], ['situacao', 'Por situação']].map(function(f){ return '<button type="button" class="seg-btn' + (agS.quadro === f[0] ? ' active' : '') + '" data-ag="modo" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div></div>';
  h = h.replace(/<\/div><\/div>$/, '</div>' + infoHtml((agS.quadro === 'situacao' ? 'Arraste um cartão entre as colunas para mudar a situação (A fazer, Em andamento, Peça pronta, Concluído).' : 'Arraste um cartão para Concluído para marcar como feito. Para mudar a data de um prazo, use “Adiar”.')) + '</div>');
  var ativa = cols.some(function(c){ return c.k === agS.qcol; }) ? agS.qcol : (cols.filter(function(c){ return c.l.length && c.k !== 'feito'; })[0] || cols[0]).k;
  h += '<div class="ag-qabas" role="tablist" aria-label="Colunas do quadro">' + cols.map(function(c){ return '<button type="button" role="tab" class="ag-qaba' + (c.k === ativa ? ' on' : '') + '" aria-selected="' + (c.k === ativa) + '" data-ag="qaba" data-v="' + c.k + '">' + escapeHtml(c.t) + ' <em>' + c.l.length + '</em></button>'; }).join('') + '</div>';
  h += '<div class="kanban-wrap ag-quadro">' + cols.map(function(c){
    var rail = agS.quadro !== 'situacao' && c.k === 'feito';
    return '<div class="kanban-col ag-col-' + c.k + (c.k === ativa ? ' qativa' : '') + (rail && !agS.feitoAberto ? ' recolhida' : '') + '" data-agcol="' + c.k + '"' + (rail ? ' data-ag="feito-toggle" title="' + (agS.feitoAberto ? 'Recolher' : 'Abrir') + ' a coluna Concluído"' : '') + '><div class="kanban-col-head"><h4>' + rsIconeColuna(c.t) + ' ' + escapeHtml(c.t) + ' <span class="fv-chip">' + c.l.length + '</span></h4></div>' +
      (c.l.length ? c.l.map(agCartaoQuadro).join('') : '<div class="kanban-vazio">Nada aqui.</div>') + '</div>';
  }).join('') + '</div>';
  if (!todos.length) h += '<div class="financeiro-vazio">Nada na agenda para este filtro.</div>';
  return h;
}
function agMover(key, destino){
  var i = agItens({ quadro: true }).filter(function(x){ return x.key === key; })[0]; if (!i) return;
  if (i.fonte === 'caso'){ if (destino === 'feito') agConcluir(key, true); return; }
  if (i.fonte !== 'agenda') return;
  if (destino === 'feito' && i.tipo === 'tarefa' && i.doc.repete){ agConcluir(key, true); return; }
  var doc = Object.assign({}, i.doc, { situacao: destino, concluido: destino === 'feito', cancelado: false, concluidoEm: destino === 'feito' ? agHoje() : '' }, destino === 'afazer' || destino === 'elaboracao' ? { prontaEm: '', prontaPor: '' } : {}); delete doc.id;
  pbApi('/api/db/agenda/' + encodeURIComponent(i.id), 'PUT', doc).then(function(){ Object.assign(i.doc, doc); agDepois(); }).catch(function(e){ toast('Não consegui salvar: ' + e.message); });
}
var agAdiarKey = null, agAdtKey = null;
/* "Adiar": prazo com dia de trabalhar pergunta o que adiar (o trabalho, sem mexer no fatal, ou o próprio prazo fatal); os demais itens só mudam de data */
function agAdiar(key){
  var i = agItens({ quadro: true }).filter(function(x){ return x.key === key; })[0]; if (!i) return;
  if (i.fonte === 'agenda' && agTemTrab(i)) agAdiarTrab(i); else agAdiarFatal(key);
}
function agAdiarTrab(i){
  if (!qs('overlayAgAdT')){
    var d = document.createElement('div'); d.className = 'overlay'; d.id = 'overlayAgAdT';
    d.innerHTML = '<div class="modal"><div class="modal-head"><h2>Adiar</h2><button class="icon-btn" id="adtX" type="button" aria-label="Fechar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="modal-body"><div class="parcela-sum" id="adtInfo"></div>' +
      '<div class="pb-sec-t" style="margin:4px 4px 6px">Adiar o trabalho na peça <small style="text-transform:none;letter-spacing:0">(o prazo fatal não muda)</small></div>' +
      '<div class="pb-acts" style="flex-direction:column;align-items:stretch"><button type="button" class="btn btn-ghost" id="adtRapido"></button><button type="button" class="btn btn-ghost" id="adtOutroBtn">Escolher outro dia…</button></div>' +
      '<div class="field" id="adtOutro" style="display:none"><label class="field-label" for="adt_data">Novo dia de trabalhar (até o prazo fatal)</label><input type="date" id="adt_data"><div class="form-error" id="adt_erro"></div><div class="pb-acts"><button type="button" class="btn btn-primary" id="adtOk">Salvar</button></div></div>' +
      '<div class="pb-sec-t" style="margin:14px 4px 6px">Alterar o prazo fatal</div><button type="button" class="btn btn-ghost" id="adtFatal" style="width:100%">Mudar a data fatal… <small>(nova intimação ou dilação)</small></button></div></div>';
    document.body.appendChild(d); adAbrirData(qs('adt_data'));
    d.addEventListener('click', function(e){ if (e.target === d || (e.target.closest && e.target.closest('#adtX'))) d.classList.remove('show'); });
    qs('adtOutroBtn').addEventListener('click', function(){ qs('adtOutro').style.display = ''; });
    qs('adtRapido').addEventListener('click', function(){ agAdtSalvar(qs('adtRapido').getAttribute('data-d')); });
    qs('adtOk').addEventListener('click', function(){
      var v = qs('adt_data').value, it = agdItem(agAdtKey); if (!it) return;
      if (!v){ qs('adt_erro').textContent = 'Escolha o novo dia.'; return; }
      if (v < agHoje()){ qs('adt_erro').textContent = 'Escolha um dia a partir de hoje.'; return; }
      if (v > it.data){ qs('adt_erro').textContent = 'O dia de trabalhar não pode passar do prazo fatal (' + fmtData(it.data) + '). Para mudar o prazo, use “Mudar a data fatal”.'; return; }
      agAdtSalvar(v);
    });
    qs('adtFatal').addEventListener('click', function(){ qs('overlayAgAdT').classList.remove('show'); agAdiarFatal(agAdtKey); });
  }
  agAdtKey = i.key;
  var base = i.trabalhar > agHoje() ? i.trabalhar : agHoje(), rap = agProxUtil(base), ok = rap <= i.data, bt = qs('adtRapido');
  qs('adtInfo').textContent = i.titulo + (i.cliente ? ' · ' + i.cliente : '') + ' — trabalhar até ' + fmtData(i.trabalhar) + ' · prazo fatal ' + fmtData(i.data);
  bt.setAttribute('data-d', rap); bt.disabled = !ok;
  bt.innerHTML = ok ? (rap === pbSoma(agHoje(), 1) ? 'Amanhã' : 'Próximo dia útil') + ' <small>' + escapeHtml(agAbrevDia(rap)) + (rap === i.data ? ' · vence nesse dia' : '') + '</small>' : 'Próximo dia útil <small>passaria do prazo fatal</small>';
  qs('adtOutro').style.display = 'none'; qs('adt_erro').textContent = ''; qs('adt_data').value = ok ? rap : i.data;
  qs('overlayAgAdT').classList.add('show');
}
function agAdtSalvar(nd){
  var i = agdItem(agAdtKey); if (!i || !nd) return;
  qs('overlayAgAdT').classList.remove('show');
  agdSalvarDoc(i, { trabalhar: nd >= i.data ? '' : nd }, 'Trabalho adiado para ' + agAbrevDia(nd) + '.', true);
}
function agAdiarFatal(key){
  var i = agItens({ quadro: true }).filter(function(x){ return x.key === key; })[0]; if (!i) return;
  if (!qs('overlayAgAdiar')){
    var d = document.createElement('div'); d.className = 'overlay'; d.id = 'overlayAgAdiar';
    d.innerHTML = '<div class="modal"><div class="modal-head"><h2>Adiar</h2><button class="icon-btn" id="agaX" type="button" aria-label="Fechar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="modal-body"><div class="parcela-sum" id="agaInfo"></div><div class="field"><label class="field-label" for="aga_data">Nova data</label><input type="date" id="aga_data"></div><div class="form-error" id="aga_erro"></div><button type="button" class="btn btn-primary" id="agaOk" style="width:100%;justify-content:center;">Salvar nova data</button></div></div>';
    document.body.appendChild(d); adAbrirData(qs('aga_data'));
    d.addEventListener('click', function(e){ if (e.target === d || (e.target.closest && e.target.closest('#agaX'))) d.classList.remove('show'); });
    qs('agaOk').addEventListener('click', agAdiarSalvar);
  }
  agAdiarKey = key; qs('overlayAgAdiar').querySelector('h2').textContent = i.tipo === 'prazo' && i.fonte !== 'alvara' ? 'Alterar o prazo fatal' : 'Adiar'; qs('agaInfo').textContent = i.titulo + (i.cliente ? ' · ' + i.cliente : '') + ' — data atual ' + fmtData(i.data) + (i.fonte === 'caso' ? ' (prazo da inicial)' : (i.fonte === 'alvara' ? ' (previsão de levantamento)' : '')); qs('aga_data').value = pbSoma(i.data < agHoje() ? agHoje() : i.data, 1); qs('aga_erro').textContent = '';
  qs('overlayAgAdiar').classList.add('show');
}
function agAdiarSalvar(){
  var i = agItens({ quadro: true }).filter(function(x){ return x.key === agAdiarKey; })[0], nova = qs('aga_data').value; if (!i) return;
  if (!nova){ qs('aga_erro').textContent = 'Escolha a nova data.'; return; }
  function ok(msg){ qs('overlayAgAdiar').classList.remove('show'); toast(msg || 'Data alterada para ' + fmtData(nova) + '.'); setTimeout(agDepois, 350); }
  if (i.fonte === 'caso'){ persistPatch(i.caso, { prazo: Object.assign({}, i.caso.prazo, { data: nova, concluido: false }) }); ok(); return; }
  if (i.fonte === 'alvara'){ persistPatchAlvara(i.alvara, { previsaoLevantamento: nova }); ok(); return; }
  var doc = Object.assign({}, i.doc, { data: nova }); delete doc.id;
  if (i.tipo === 'prazo'){ var tr0 = doc.trabalhar; if (!(tr0 && tr0 < nova)){ var auto = agAntesUteis(nova, 2); doc.trabalhar = (auto >= agHoje() && auto < nova) ? auto : ''; } }   /* o dia de trabalhar que a pessoa escolheu é mantido; só se recalcula quando deixa de fazer sentido */
  pbApi('/api/db/agenda/' + encodeURIComponent(i.id), 'PUT', doc).then(function(){ Object.assign(i.doc, doc); agDepois(); ok(); }).catch(function(e){ qs('aga_erro').textContent = 'Não consegui salvar: ' + e.message; });
}

/* ---------- criar, editar, concluir ---------- */
/* prazo concluído = peça protocolada: pergunta a data do protocolo (pode ser de outro dia) */
function agPerguntarProtocolo(key){
  var i = agItens().filter(function(x){ return x.key === key; })[0]; if (!i) return;
  if (!qs('overlayAgProt')){
    var d = document.createElement('div'); d.className = 'overlay'; d.id = 'overlayAgProt';
    d.innerHTML = '<div class="modal"><div class="modal-head"><h2>Peça protocolada</h2><button class="icon-btn" id="agpX" type="button" aria-label="Fechar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="modal-body"><div class="parcela-sum" id="agpInfo"></div><div class="field"><label class="field-label" for="agp_data">Data do protocolo</label><input type="date" id="agp_data"></div><div class="field"><label class="field-label" for="agp_obs">Observação (opcional)</label><input type="text" id="agp_obs" maxlength="120" placeholder="Ex.: protocolo nº 123, juntado no evento 45"></div><div class="form-error" id="agp_erro"></div><button type="button" class="btn btn-primary" id="agpOk" style="width:100%;justify-content:center;">Confirmar protocolo</button></div></div>';
    document.body.appendChild(d); adAbrirData(qs('agp_data'));
    d.addEventListener('click', function(e){ if (e.target === d || (e.target.closest && e.target.closest('#agpX'))) d.classList.remove('show'); });
    qs('agpOk').addEventListener('click', function(){
      var data = qs('agp_data').value; if (!data){ qs('agp_erro').textContent = 'Escolha a data do protocolo.'; return; }
      if (data > agHoje()){ qs('agp_erro').textContent = 'A data do protocolo não pode ser no futuro.'; return; }
      qs('overlayAgProt').classList.remove('show'); agConcluir(qs('overlayAgProt').getAttribute('data-k'), true, { data: data, obs: qs('agp_obs').value.trim() });
    });
  }
  qs('overlayAgProt').setAttribute('data-k', key);
  qs('agpInfo').textContent = i.titulo + (i.cliente ? ' · ' + i.cliente : '') + ' — prazo fatal ' + fmtData(i.data);
  qs('agp_data').value = agHoje(); qs('agp_obs').value = ''; qs('agp_erro').textContent = '';
  qs('overlayAgProt').classList.add('show');
}
function agConcluir(key, feito, prot){
  var i = agItens().filter(function(x){ return x.key === key; })[0]; if (!i) return;
  if (feito && i.tipo === 'prazo' && !prot){ agPerguntarProtocolo(key); return; }
  var extra = (feito && prot) ? { protocoladoEm: prot.data, protocoloObs: prot.obs || '' } : { protocoladoEm: '', protocoloObs: '' };
  if (i.fonte === 'caso'){
    persistPatch(i.caso, { prazo: Object.assign({}, i.caso.prazo, { concluido: feito }, extra) });
    setTimeout(function(){ agDepois(); }, 400); toast(feito ? 'Prazo concluído.' : 'Prazo reaberto.'); return;
  }
  var doc = Object.assign({}, i.doc, { concluido: feito, cancelado: false, situacao: feito ? 'feito' : 'afazer', concluidoEm: feito ? agHoje() : '', concluidoPor: feito && esS.eu ? esS.eu.nome : '' }, feito ? {} : { prontaEm: '', prontaPor: '' }, i.tipo === 'prazo' ? extra : {}); delete doc.id;   /* um só "concluído" para todos os responsáveis; fica registrado quem concluiu */
  pbApi('/api/db/agenda/' + encodeURIComponent(i.id), 'PUT', doc).then(function(){
    Object.assign(i.doc, doc);
    if (i.tipo === 'tarefa' && i.doc.repete){   /* tarefa que se repete: concluir cria a próxima; reabrir tira a que o app criou */
      if (feito) return rpCriarProxima(i).then(function(r){ agDepois(); if (r) toast('Concluída. Próxima: ' + agAbrevDia(r.doc.data), 'Desfazer', function(){ rpDesfazerConclusao(i, r.doc); }); else toast('Concluída. A repetição terminou.'); });
      return rpRemoverProximaAuto(i).then(function(){ agDepois(); toast('Reaberto.'); });
    }
    agDepois(); toast(feito ? (i.tipo === 'prazo' ? 'Prazo marcado como protocolado.' : 'Concluído.') : 'Reaberto.');
  }).catch(function(e){ toast('Não consegui salvar: ' + e.message); });
}
function agMontarEd(){
  if (qs('overlayAg')) return;
  var d = document.createElement('div'); d.className = 'overlay'; d.id = 'overlayAg';
  d.innerHTML = '<div class="modal"><div class="modal-head"><h2 id="agEdTit">Novo item da agenda</h2><button class="icon-btn" id="agEdX" type="button" aria-label="Fechar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="modal-body" id="agEdCorpo"></div></div>';
  document.body.appendChild(d);
  d.addEventListener('click', function(e){
    if (e.target === d || (e.target.closest && e.target.closest('#agEdX'))){ d.classList.remove('show'); return; }
    var b = e.target.closest ? e.target.closest('[data-age]') : null; if (!b) return;
    var a = b.getAttribute('data-age');
    if (a === 'tipo'){ agEditTipo = b.getAttribute('data-v'); agAjustarCampos(); Array.prototype.forEach.call(d.querySelectorAll('[data-age="tipo"]'), function(x){ x.classList.toggle('active', x === b); }); }
    else if (a === 'calc'){ var pr0 = qs('age_data').value; pzAbrir({ retorno: function(res){ qs('age_data').value = res.vencimento; if (res.trabalhar) qs('age_trab').value = res.trabalhar; agEditCalc = { op: res.calculo, venc: res.vencimento }; qs('age_calc_info').textContent = 'contado: ' + pzTextoCalculo(res.calculo); try{ agDicasConflito(); }catch(e){} } }); }
    else if (a === 'salvar') agSalvarEd();
    else if (a === 'dup-salvar'){ agEdDup = true; agSalvarEd(); }
    else if (a === 'dup-abrir'){ d.classList.remove('show'); agdAbrir(b.getAttribute('data-k')); }
    else if (a === 'sug'){ var inp = qs('age_proc'); inp.value = b.getAttribute('data-v'); inp.dispatchEvent(new Event('input', { bubbles: true })); var sg = qs('age_sug'); if (sg) sg.innerHTML = ''; }
    else if (a === 'excluir') agExcluirEd(b);
    else if (a === 'cancelar') qs('overlayAg').classList.remove('show');
  });
  d.addEventListener('change', function(e){ if (e.target && (e.target.id === 'age_sit' || e.target.id === 'age_audtipo' || e.target.id === 'age_ses_sust')) agAjustarCampos(); });
  d.addEventListener('input', function(e){
    setTimeout(agDicasConflito, 0);
    if (e.target && (e.target.id === 'age_sit' || e.target.id === 'age_vis')) agAjustarCampos();
    if (e.target && /^age_(tit|data|proc|hora)$/.test(e.target.id)){ agEdDup = false; var dd = qs('age_dup'); if (dd) dd.innerHTML = ''; }
    if (e.target && e.target.id === 'age_proc'){ agProcSugestoes(e.target.value); agSugerirRespSeLivre(); }
    if (e.target && e.target.id === 'age_proc'){
      var v = pbVinculo(e.target.value), dica = qs('age_dica'); if (dica) dica.textContent = v ? v.cadastro + ' · cliente: ' + v.cliente : '';
      if (v && !qs('age_cli').value.trim()) qs('age_cli').value = v.cliente;
    }
  });
}
function agAjustarCampos(){
  var t = agEditTipo, rot = { prazo: 'Peça / o que fazer', audiencia: 'Assunto da audiência', tarefa: 'Tarefa' };
  qs('age_tit_l').textContent = rot[t]; qs('age_data_l').textContent = t === 'prazo' ? 'Prazo fatal' : (t === 'audiencia' ? 'Data da audiência' : 'Fazer até');
  if (qs('age_tit_box')){ var cs = agEditKey && agItens().filter(function(x){ return x.key === agEditKey; })[0]; qs('age_tit_box').style.display = (t === 'audiencia' || (cs && cs.fonte === 'caso')) ? 'none' : ''; }   /* audiência não tem "assunto": quem a define é o tipo (as sugestões do campo são peças processuais) */
  qs('age_hora_box').style.display = t === 'audiencia' ? '' : 'none'; qs('age_trab_box').style.display = t === 'prazo' ? '' : 'none';
  if (qs('age_calc_box')) qs('age_calc_box').style.display = t === 'prazo' && !(agEditKey && agItens().filter(function(x){ return x.key === agEditKey; })[0].fonte === 'caso') ? '' : 'none';
  qs('age_sit_box').style.display = t === 'audiencia' ? 'none' : '';
  var vis = qs('age_vis'), box = qs('age_vis_box'), er = qs('esResp_agenda');
  if (box){ box.style.display = t === 'tarefa' && !(agEditKey && agItens().filter(function(x){ return x.key === agEditKey; })[0].fonte === 'caso') ? '' : 'none'; if (er && !(agEditKey && agItens().filter(function(x){ return x.key === agEditKey; })[0].fonte === 'caso')) er.style.display = (t !== 'tarefa' || (vis && vis.value !== 'so_eu')) ? '' : 'none'; }
  qs('age_aud_box').style.display = t === 'audiencia' ? '' : 'none';
  var sesOn = t === 'audiencia' && qs('age_audtipo') && qs('age_audtipo').value === AG_SESSAO;
  if (qs('age_ses_box')){ qs('age_ses_box').style.display = sesOn ? '' : 'none'; qs('age_ses_insc').style.display = (sesOn && qs('age_ses_sust').checked) ? '' : 'none'; }
  if (sesOn) qs('age_data_l').textContent = 'Data da sessão';
  qs('age_prot_box').style.display = (t === 'prazo' && qs('age_sit').value === 'feito') ? '' : 'none';
  qs('age_data').closest('.pb-dois').style.gridTemplateColumns = t === 'audiencia' ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,1fr)';   /* minmax(0,…): no iPhone o campo de data/hora tem largura mínima própria e com só "1fr" a Hora vazava para fora do cartão */
  try{ rpEdAtualizar(); }catch(e){}
}
function agPresetAvisos(a){ var s = JSON.stringify(a || AG_PADRAO); return s === '[1,0]' ? 'umdia' : (s === '[0]' ? 'dia' : (s === '[]' ? 'nenhum' : 'padrao')); }
function agAbrir(key, pre){
  agMontarEd();
  var i = key ? agItens().filter(function(x){ return x.key === key; })[0] : null; if (key && !i) return;
  var P = (!i && pre) ? pre : null; agEditPre = P; agEditCalc = (P && P.calculo) ? { op: P.calculo, venc: P.data } : null;
  var V = function(k){ return i ? (i[k] || '') : (P ? (P[k] || '') : ''); };
  agEditKey = key || null; agEditTipo = i ? i.tipo : (P && P.tipo ? P.tipo : 'prazo');
  var caso = i && i.fonte === 'caso', sit = i ? i.situacao : 'afazer';
  var SES = (i && i.doc && i.doc.sessao) || (P && P.sessao) || {};
  var h = '<div class="segmented" id="age_seg"' + (i ? ' style="display:none"' : '') + '>' + ['prazo', 'audiencia', 'tarefa'].map(function(t){ return '<button type="button" class="seg-btn' + (agEditTipo === t ? ' active' : '') + '" data-age="tipo" data-v="' + t + '">' + AG_TIPOS[t] + '</button>'; }).join('') + '</div>';
  if (caso) h += '<div class="parcela-sum">Este prazo é da inicial <b>' + escapeHtml(i.cliente) + '</b>. Aqui você muda a data e a situação; o texto se edita na própria ação.</div>';
  h += fSec('O quê', '<div class="field" id="age_tit_box"' + (caso || agEditTipo === 'audiencia' ? ' style="display:none"' : '') + '><label class="field-label" id="age_tit_l" for="age_tit">Peça</label><input type="text" id="age_tit" maxlength="90" value="' + escapeHtml(V('titulo')) + '" placeholder="Ex.: Contestação"' + (typeof pbNomesPecas === 'function' ? ' list="age_pecas" autocomplete="off"' : '') + '>' + (typeof pbNomesPecas === 'function' ? '<datalist id="age_pecas">' + pbNomesPecas().map(function(n){ return '<option value="' + escapeHtml(n) + '"></option>'; }).join('') + '</datalist>' : '') + '</div>' + '<div class="field"' + (caso ? ' style="display:none"' : '') + '><label class="field-label" for="age_proc">Processo (opcional)</label><input type="text" id="age_proc" maxlength="40" value="' + escapeHtml(V('processo')) + '" placeholder="0000000-00.0000.0.00.0000"><div class="saldo-data" id="age_dica"></div><div id="age_sug"></div></div>' + '<div class="field"' + (caso ? ' style="display:none"' : '') + '><label class="field-label" for="age_cli">Cliente / partes</label><input type="text" id="age_cli" maxlength="90" value="' + escapeHtml(V('cliente')) + '"></div>' + '<div id="age_aud_box"><div class="pb-dois"><div class="field"><label class="field-label" for="age_audtipo">Tipo da audiência</label><select id="age_audtipo" class="filter-select" style="width:100%"><option value="">Não informado</option>' + AG_AUDS.map(function(t){ return '<option' + (V('audTipo') === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div><div class="field"><label class="field-label" for="age_mod">Modalidade</label><select id="age_mod" class="filter-select" style="width:100%"><option value="">Não informada</option>' + Object.keys(AG_MODAL).map(function(k){ return '<option value="' + k + '"' + (V('modalidade') === k ? ' selected' : '') + '>' + AG_MODAL[k] + '</option>'; }).join('') + '</select></div></div>' + '<div class="field"><label class="field-label" for="age_local">Local</label><input type="text" id="age_local" maxlength="140" value="' + escapeHtml(V('local')) + '" placeholder="Ex.: Fórum de Morrinhos, sala 2"></div>' + '<div class="field"><label class="field-label" for="age_link">Link da sala virtual (opcional)</label><input type="text" inputmode="url" autocapitalize="off" id="age_link" maxlength="300" value="' + escapeHtml(V('link')) + '" placeholder="https://…"></div>' +
    '<div id="age_ses_box" class="pb-sec" style="display:none"><div class="pb-sec-t">Sessão de julgamento</div>' +
    '<div class="field"><label class="field-label" for="age_ses_org">Órgão julgador</label><input type="text" id="age_ses_org" maxlength="120" value="' + escapeHtml(SES.orgao || '') + '" placeholder="Ex.: 2ª Turma Cível — TJGO"></div>' +
    '<div class="field"><label class="field-label" for="age_ses_rel">Relator(a)</label><input type="text" id="age_ses_rel" maxlength="90" value="' + escapeHtml(SES.relator || '') + '" placeholder="Ex.: Des. Fulana de Tal"></div>' +
    '<label class="ad-it" style="border:0;padding:4px 0"><input type="checkbox" id="age_ses_sust"' + (SES.sustentar ? ' checked' : '') + '><span class="ad-t">Vou fazer sustentação oral</span></label>' +
    '<div id="age_ses_insc"><div class="pb-dois"><div class="field"><label class="field-label" for="age_ses_ate">Pedir inscrição até</label><input type="date" id="age_ses_ate" value="' + escapeHtml(SES.inscAte || '') + '"></div><div class="field"><label class="field-label" for="age_ses_hora">Hora limite</label><input type="time" id="age_ses_hora" value="' + escapeHtml(SES.inscHora || '') + '"></div></div>' +
    '<label class="ad-it" style="border:0;padding:4px 0"><input type="checkbox" id="age_ses_feita"' + (SES.inscFeita ? ' checked' : '') + '><span class="ad-t">Inscrição já feita</span></label>' +
    '<div class="saldo-data">Com a data preenchida, o app cria na Agenda a tarefa “Pedir inscrição para sustentação oral” e avisa 2 dias, 1 dia e no dia. Ao marcar “Inscrição já feita”, a tarefa é concluída.</div></div></div></div>') +
    fSec('Quando', '<div class="pb-dois"><div class="field"><label class="field-label" id="age_data_l" for="age_data">Prazo fatal</label><input type="date" id="age_data" value="' + escapeHtml(V('data')) + '"></div><div class="field" id="age_hora_box"><label class="field-label" for="age_hora">Hora</label><input type="time" id="age_hora" value="' + escapeHtml(V('hora')) + '"></div></div>' + '<div id="age_calc_box" style="margin:-4px 0 8px"><button type="button" class="btn-text" data-age="calc">' + ico('calculator') + 'Calcular a partir da intimação ›</button> <span class="saldo-data" id="age_calc_info"></span></div>' + '<div class="saldo-data" id="age_dica2" style="margin:-4px 0 8px"></div>' + '<div class="field" id="age_trab_box"' + (caso ? ' style="display:none"' : '') + '><label class="field-label" for="age_trab">Trabalhar na peça até (opcional)</label><input type="date" id="age_trab" value="' + escapeHtml(i ? i.trabalhar : (P ? (P.trabalhar || '') : '')) + '"><div class="saldo-data">Em branco, o app marca 2 dias úteis antes do prazo fatal.</div></div>') +
    fSec('Responsáveis', '<div class="field" id="age_vis_box"><label class="field-label" for="age_vis">Quem vê esta tarefa</label><select id="age_vis" class="filter-select" style="width:100%"><option value="so_eu">Só eu (tarefa pessoal)</option><option value="resp">Os responsáveis que eu escolher</option><option value="todos">Todo o escritório</option></select></div>' + '<div class="field" id="esResp_agenda"' + (caso ? ' style="display:none"' : '') + '></div>') +
    fMais('observações · situação · avisos no celular · repetição', '<div class="field"><label class="field-label" for="age_obs">Observações (opcional)</label><textarea id="age_obs" maxlength="1200" rows="3" style="width:100%">' + escapeHtml(V('obs')) + '</textarea></div>' + '<div class="field" id="age_sit_box"><label class="field-label" for="age_sit">Situação</label><select id="age_sit" class="filter-select" style="width:100%"><option value="afazer"' + (sit === 'afazer' ? ' selected' : '') + '>A fazer</option>' + (caso ? '' : '<option value="elaboracao"' + (sit === 'elaboracao' ? ' selected' : '') + 'Em andamento</option>') + '<option value="feito"' + (sit === 'feito' ? ' selected' : '') + '>Concluído (protocolado)</option></select></div>' + '<div class="field" id="age_prot_box" style="display:none"><label class="field-label" for="age_protoc">Data do protocolo</label><input type="date" id="age_protoc" value="' + escapeHtml(V('protocoladoEm') || agHoje()) + '"></div>' + '<div class="field"' + (caso ? ' style="display:none"' : '') + '><label class="field-label" for="age_av">Avisar no celular</label><select id="age_av" class="filter-select" style="width:100%">' + [['padrao', '5, 2 e 1 dia antes + no dia'], ['umdia', '1 dia antes + no dia'], ['dia', 'só no dia'], ['nenhum', 'não avisar']].map(function(o){ return '<option value="' + o[0] + '"' + (agPresetAvisos(i ? i.avisos : null) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' + rpEdHtml(i, V('data'))) +
    '<div id="age_dup"></div><div class="form-error" id="age_erro"></div><div class="f-rod-in"><button type="button" class="btn btn-ghost" data-age="cancelar">Cancelar</button><button type="button" class="btn btn-primary" data-age="salvar">Salvar na agenda</button></div>' +
    (i && !caso ? '<button type="button" class="btn-text" data-age="excluir" style="color:var(--urgente)">Excluir este item</button>' : '');
  qs('agEdCorpo').innerHTML = h; try{ fichaMaisEm(qs('agEdCorpo')); }catch(e){} qs('agEdTit').textContent = i ? (caso ? 'Prazo da inicial' : 'Editar item') : 'Novo item da agenda';
  adAbrirData(qs('age_data')); adAbrirData(qs('age_trab')); adAbrirData(qs('age_protoc')); try{ adAbrirData(qs('age_ses_ate')); }catch(e){}
  agEdInicializar(i, caso);
  agAjustarCampos(); try{ rpEdIniciar(); }catch(e){ console.error('repetir', e); } if (i && !caso) qs('age_proc').dispatchEvent(new Event('input', { bubbles: true }));
  agDicasConflito();
  if (agEditCalc && qs('age_calc_info')) qs('age_calc_info').textContent = 'contado: ' + pzTextoCalculo(agEditCalc.op);
  qs('overlayAg').classList.add('show');
}
var agEdDup = false;
function agChavesProcesso(proc){
  var num = proc ? prNum(proc) : '', r = num ? prMapa().m[num] : null;
  return r ? lgUnirAdvogados(r.links.filter(function(l){ return !l.doc.arquivado; }), r.doc).map(function(a){ return a.oab; }) : [];
}
function agSugerirResp(proc){ return agChavesProcesso(proc); }
/* o seletor de responsáveis começa com o que o processo sugere (advogados do cadastro); sem processo, com quem está cadastrando */
function agEdInicializar(i, caso){
  agEdDup = false;
  var d = i ? (i.doc || {}) : {}, P = agEditPre || {}, proc = i ? i.processo : (P.processo || ''), vis = qs('age_vis');
  if (vis) vis.value = i ? (d.compartilhada === true ? 'todos' : (Array.isArray(d.resp) && d.resp.length ? 'resp' : 'so_eu')) : (proc ? 'resp' : 'so_eu');
  var ks = i ? (Array.isArray(d.resp) ? d.resp.slice() : []) : [], sug = false;
  if (esS.eu && esS.eu.id && esS.eu.oabs && esS.eu.oabs.length) ks = ks.map(function(k){ return k === 'u:' + esS.eu.id ? esS.eu.oabs[0] : k; });   /* eu, ligado pelo usuário: no seletor aparece como o advogado (mesma pessoa, marcada na lista) */
  if (!i){ var s0 = agSugerirResp(proc); if (s0.length){ ks = s0; sug = 'proc'; } else { var me = esMinhasChaves(); if (me.length){ ks = [me[0]]; sug = 'eu'; } } }   // 'proc' = sugeridos pelo processo; 'eu' = quem cadastra (ambos trocam sozinhos quando se escolhe um processo)
  esRespIniciarAg('agenda', ks, sug);
}
function agSugerirRespSeLivre(){
  var l = esS.resp.agenda || []; if (l.length && !esS.sugerido.agenda) return;
  var s0 = agSugerirResp(qs('age_proc').value); if (s0.length) esRespIniciarAg('agenda', s0, 'proc');
}
function agProcSugestoes(txt){
  var el = qs('age_sug'); if (!el) return;
  var dig = String(txt || '').replace(/\D/g, ''), q = normNome(txt || ''), mp = prMapa(), exato = dig.length >= 15 && mp.m[dig];
  if (exato || (dig.length < 3 && q.length < 3)){ el.innerHTML = ''; return; }
  var l = mp.ordem.map(function(n){ return mp.m[n]; }).filter(function(r){ return !prArquivado(r) && ((dig.length >= 3 && r.num.indexOf(dig) >= 0) || (q.length >= 3 && normNome(prTitulo(r)).indexOf(q) >= 0)); }).slice(0, 5);
  el.innerHTML = l.length ? '<div class="es-lista" style="margin-top:4px">' + l.map(function(r){ return '<button type="button" class="es-lk" style="display:block;text-align:left;padding:5px 2px" data-age="sug" data-v="' + escapeHtml(r.numero) + '">' + escapeHtml(prTitulo(r)) + ' <span class="saldo-data">' + escapeHtml(r.numero) + '</span></button>'; }).join('') + '</div>' : '';
}
/* ao CADASTRAR: o mesmo processo com tarefa de nome parecido ou para a mesma data (ver cliente/duplicidade.js); ao EDITAR, só o "igual" (como antes) */
function agDuplicado(doc, i){
  var l = dupAchar({ tipo: doc.tipo, titulo: doc.titulo, data: doc.data, processo: doc.processo, ignorarKey: i && i.key }, agItens(), { estrito: !!i });
  return l.length ? l : null;
}
/* avisos (sem bloquear): audiência e prazo do mesmo processo no mesmo dia; audiências próximas de uma pessoa responsável */
function agDicasConflito(){
  var el = qs('age_dica2'); if (!el) return;
  var t = agEditTipo, data = qs('age_data') ? qs('age_data').value : '', hora = qs('age_hora') ? qs('age_hora').value : '', proc = prNum(qs('age_proc') ? qs('age_proc').value : ''), out = [];
  if (!data){ el.innerHTML = ''; return; }
  var outros = agItens().filter(function(x){ return !x.concluido && !x.cancelado && x.key !== agEditKey && x.data === data; });
  if (proc) outros.filter(function(x){ return x.processo && prNum(x.processo) === proc; }).forEach(function(x){
    if (t === 'prazo' && x.tipo === 'audiencia') out.push('Este processo tem uma <b>audiência no mesmo dia</b>' + (x.hora ? ', às ' + escapeHtml(x.hora) : '') + '.');
    else if (t === 'audiencia' && x.tipo === 'prazo') out.push('Este processo tem um <b>prazo no mesmo dia</b>: ' + escapeHtml(x.titulo) + '.');
  });
  if (t === 'audiencia' && /^\d{2}:\d{2}$/.test(hora)){
    var ks = esRespChaves('agenda'); if (!ks.length) ks = agSugerirResp(qs('age_proc').value);
    var min = function(h){ return Number(h.slice(0, 2)) * 60 + Number(h.slice(3)); };
    ks.forEach(function(k){ outros.filter(function(x){ return x.tipo === 'audiencia' && /^\d{2}:\d{2}$/.test(x.hora || '') && Math.abs(min(x.hora) - min(hora)) < 60 && agRespChaves(x).indexOf(k) >= 0; }).forEach(function(x){ out.push('<b>' + escapeHtml(esNomeChave(k)) + '</b> já tem audiência às ' + escapeHtml(x.hora) + ' neste dia.'); }); });
  }
  el.innerHTML = out.map(function(x){ return '<div style="color:#8a5a00">' + ico('triangle-alert', 14) + x + '</div>'; }).join('');
}
/* o título da audiência sai do TIPO escolhido ("Audiência de conciliação"); sem tipo, mantém o que já havia (ex.: vindo da publicação) ou fica só "Audiência" */
function agTituloAud(tipo, docAnt){
  if (tipo === AG_SESSAO) return 'Sessão de julgamento';
  if (tipo && tipo !== 'Outra') return 'Audiência de ' + tipo.charAt(0).toLowerCase() + tipo.slice(1);
  var ant = docAnt && docAnt.titulo ? String(docAnt.titulo).trim() : '';
  return ant && !/^(Audiência de |Sessão de julgamento$)/.test(ant) ? ant : 'Audiência';
}
function agSalvarEd(){
  var t = agEditTipo, tit = qs('age_tit').value.trim(), data = qs('age_data').value, err = qs('age_erro');
  var i = agEditKey ? agItens().filter(function(x){ return x.key === agEditKey; })[0] : null, caso = i && i.fonte === 'caso';
  if (t === 'audiencia' && !caso) tit = agTituloAud(qs('age_audtipo').value, i && i.doc);
  if (!caso && !tit){ err.textContent = 'Escreva o que precisa ser feito.'; return; }
  if (!data){ err.textContent = 'Escolha a data.'; return; }
  var sit = t === 'audiencia' ? (i && i.concluido ? 'feito' : 'afazer') : qs('age_sit').value;
  if (caso){
    persistPatch(i.caso, { prazo: Object.assign({}, i.caso.prazo, { data: data, concluido: sit === 'feito' }) });
    qs('overlayAg').classList.remove('show'); toast('Prazo atualizado.'); setTimeout(agDepois, 400); return;
  }
  var trab = t === 'prazo' ? qs('age_trab').value : '';
  if (t === 'prazo' && !trab){ var auto = agAntesUteis(data, 2); if (auto >= agHoje() && auto < data) trab = auto; }
  var av = { padrao: AG_PADRAO.slice(), umdia: [1, 0], dia: [0], nenhum: [] }[qs('age_av').value] || AG_PADRAO.slice();
  var link = t === 'audiencia' ? qs('age_link').value.trim() : '';
  if (link && !/^https?:\/\/\S+$/i.test(link)){ err.textContent = 'O link da sala virtual deve começar com https://'; return; }
  var ses = null;
  if (t === 'audiencia' && qs('age_audtipo').value === AG_SESSAO){
    var sust = qs('age_ses_sust').checked, ate = sust ? qs('age_ses_ate').value : '';
    if (ate && ate > data){ err.textContent = 'O prazo para pedir a inscrição precisa ser até a data da sessão.'; return; }
    ses = { orgao: qs('age_ses_org').value.trim(), relator: qs('age_ses_rel').value.trim(), sustentar: sust, inscAte: ate, inscHora: ate ? qs('age_ses_hora').value : '', inscFeita: !!(ate && qs('age_ses_feita').checked) };
  }
  var base = i ? Object.assign({}, i.doc) : { criadoEm: new Date().toISOString(), pubId: '', audPubId: (agEditPre && agEditPre.audPubId) || '' }; delete base.id;
  var doc = Object.assign(base, { tipo: t, titulo: tit, processo: qs('age_proc').value.trim(), cliente: qs('age_cli').value.trim(), data: data, hora: t === 'audiencia' ? qs('age_hora').value : '', trabalhar: trab, situacao: sit, concluido: sit === 'feito', avisos: av,
    obs: qs('age_obs') ? qs('age_obs').value.trim() : (base.obs || ''), audTipo: t === 'audiencia' ? qs('age_audtipo').value : '', modalidade: t === 'audiencia' ? qs('age_mod').value : '', local: t === 'audiencia' ? qs('age_local').value.trim() : '', link: link });
  if (ses) doc.sessao = ses; else delete doc.sessao;
  if (t === 'prazo'){ if (agEditCalc && agEditCalc.venc === data) doc.calculo = agEditCalc.op; else if (i && i.doc && i.doc.calculo && i.data !== data) delete doc.calculo; }   /* o cálculo só vale enquanto a data é a que ele deu */
  if (t === 'prazo'){ if (sit === 'feito'){ doc.protocoladoEm = qs('age_protoc').value || agHoje(); if (!doc.concluidoEm) doc.concluidoEm = agHoje(); } else { doc.protocoladoEm = ''; doc.protocoloObs = ''; } }
  /* responsáveis (quem vê e quem recebe os avisos) e visibilidade da tarefa */
  var ks = esRespChaves('agenda'), vis = t === 'tarefa' && qs('age_vis') ? qs('age_vis').value : 'resp';
  if (t === 'tarefa'){
    if (vis === 'resp' && !ks.length){ err.textContent = 'Escolha ao menos um responsável (ou deixe “Só eu”).'; return; }
    doc.compartilhada = vis === 'todos'; doc.resp = vis === 'so_eu' ? [] : ks;
    var rpR = rpMontarRepete(i, doc); if (rpR) doc.repete = rpR; else delete doc.repete;
  } else doc.resp = ks;   // prazo e audiência: se ficar sem ninguém, vale o advogado do processo
  if (!agEdDup){
    var dup = agDuplicado(doc, i);
    if (dup){
      var igual = dup[0].motivo === 'igual';
      qs('age_dup').innerHTML = '<div class="pb-aviso" style="margin:8px 0;border:1px solid rgba(201,133,0,.4)"><b>Já existe ' + (igual ? (doc.tipo === 'audiencia' ? 'uma audiência igual' : (doc.tipo === 'prazo' ? 'um prazo igual' : 'uma tarefa igual')) : (doc.tipo === 'audiencia' ? 'uma audiência parecida' : (doc.tipo === 'prazo' ? 'um prazo parecido' : 'uma tarefa parecida'))) + ' neste processo</b>' +
        dup.map(function(r){ var x = r.item; return '<div class="saldo-data" style="margin:3px 0 6px">“' + escapeHtml(x.titulo) + '” · ' + escapeHtml(fmtData(x.data)) + (x.hora ? ' às ' + escapeHtml(x.hora) : '') + (x.concluido ? ' · já concluída' : '') + ' — ' + escapeHtml(dupMotivoTxt(r.motivo)) + ' <button type="button" class="es-lk" data-age="dup-abrir" data-k="' + escapeHtml(x.key) + '">Abrir</button></div>'; }).join('') +
        '<button type="button" class="es-lk" style="color:var(--ink-soft)" data-age="dup-salvar">Salvar mesmo assim</button></div>';
      err.textContent = ''; return;
    }
  }
  var p = i ? pbApi('/api/db/agenda/' + encodeURIComponent(i.id), 'PUT', doc).then(function(){ doc.id = i.id; agDocs = agDocs.map(function(x){ return x.id === i.id ? doc : x; }); }) : agCriar(doc);
  p.then(function(){ return agSincInscricao(doc); }).then(function(){ if (!i && doc.audPubId && typeof pbTratarDeAgenda === 'function'){ try{ pbTratarDeAgenda(doc.audPubId, doc.tipo); }catch(e){ console.error('publicação tratada', e); } } qs('overlayAg').classList.remove('show'); toast('Salvo na agenda.'); agDepois(); }).catch(function(e){ err.textContent = 'Não consegui salvar: ' + e.message; });
}
/* sessão de julgamento com sustentação oral: o prazo para pedir a inscrição vira uma tarefa na Agenda (avisos 2 dias, 1 dia e no dia) */
function agSincInscricao(doc){
  var s = doc.sessao, ant = doc.id ? agDocs.filter(function(x){ return x.sessaoDe === doc.id; })[0] : null;
  var quer = !!(doc.tipo === 'audiencia' && s && s.sustentar && s.inscAte);
  if (!quer){
    if (!ant) return Promise.resolve();
    return pbApi('/api/db/agenda/' + encodeURIComponent(ant.id), 'DELETE').then(function(){ agDocs = agDocs.filter(function(x){ return x.id !== ant.id; }); });
  }
  var resp = (doc.resp && doc.resp.length) ? doc.resp.slice() : (function(){ try{ return agSugerirResp(doc.processo); }catch(e){ return []; } })();
  var nd = Object.assign({ criadoEm: new Date().toISOString(), pubId: '', audPubId: '' }, ant || {}, { tipo: 'tarefa', titulo: 'Pedir inscrição para sustentação oral' + (doc.cliente ? ' — ' + doc.cliente : ''), processo: doc.processo || '', cliente: doc.cliente || '',
    data: s.inscAte, hora: s.inscHora || '', trabalhar: '', avisos: [2, 1, 0], resp: resp, compartilhada: false, sessaoDe: doc.id,
    obs: 'Sessão de julgamento em ' + fmtData(doc.data) + (doc.hora ? ' às ' + doc.hora : '') + (s.orgao ? ' · ' + s.orgao : '') + (s.relator ? ' · relator(a): ' + s.relator : '') });
  if (s.inscFeita){ nd.situacao = 'feito'; nd.concluido = true; nd.concluidoEm = nd.concluidoEm || agHoje(); }
  else { nd.situacao = 'afazer'; nd.concluido = false; nd.concluidoEm = ''; }
  if (ant){ delete nd.id; return pbApi('/api/db/agenda/' + encodeURIComponent(ant.id), 'PUT', nd).then(function(){ nd.id = ant.id; agDocs = agDocs.map(function(x){ return x.id === ant.id ? nd : x; }); }); }
  return agCriar(nd);
}
function agExcluirEd(b){
  var i = agItens().filter(function(x){ return x.key === agEditKey; })[0]; if (!i) return;
  if (b.getAttribute('data-sure') !== '1'){ b.setAttribute('data-sure', '1'); b.textContent = 'Toque de novo para excluir'; return; }
  var filhos = agDocs.filter(function(x){ return x.sessaoDe === i.id; }).map(function(x){ return x.id; });
  pbApi('/api/db/agenda/' + encodeURIComponent(i.id), 'DELETE').then(function(){ return Promise.all(filhos.map(function(fid){ return pbApi('/api/db/agenda/' + encodeURIComponent(fid), 'DELETE'); })); }).then(function(){ agDocs = agDocs.filter(function(x){ return x.id !== i.id && x.sessaoDe !== i.id; }); var pubDoItem = i.doc && (i.doc.pubId || i.doc.audPubId); if (pubDoItem && typeof pbDestratarDeAgenda === 'function'){ try{ pbDestratarDeAgenda(pubDoItem); }catch(e){ console.error('publicação tratada', e); } } qs('overlayAg').classList.remove('show'); toast('Item excluído.'); agDepois(); }).catch(function(e){ qs('age_erro').textContent = e.message; });
}

/* ---------- carga por pessoa (Resumo): todos veem, só contagens ---------- */
var agCarga2 = null;
function agCarregarCarga(){
  var box = qs('agCargaBox'); if (!box) return;
  if (agCarga2) agDesenharCarga(agCarga2);
  fetch('/api/agenda/carga?dias=7', { credentials: 'same-origin', cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ if (!j) return; agCarga2 = j; agDesenharCarga(j); }).catch(function(){});
}
var agCargaModo = (function(){ try{ var m = localStorage.getItem('horus.cargaModo'); return m === 'agenda' || m === 'del' ? m : 'todos'; }catch(e){ return 'todos'; } })();
/* os números de cada pessoa conforme a fonte escolhida: Agenda + Delegadas (padrão), só Agenda ou só Delegadas */
function agCargaNum(p, modo){
  var soma = function(a){ return a.reduce(function(t, n){ return t + n; }, 0); }, dl = p.del || [], delTot = soma(dl) + (p.delSem || 0);
  var dias = p.dias.map(function(n, i){ return (modo === 'del' ? 0 : n) + (modo === 'agenda' ? 0 : (dl[i] || 0)); });
  return { dias: dias, atr: (modo === 'del' ? 0 : (p.atrAg || 0)) + (modo === 'agenda' ? 0 : (p.atrDel || 0)), total: (modo === 'del' ? 0 : p.total) + (modo === 'agenda' ? 0 : delTot), tAg: p.total, tDel: delTot };
}
function agDesenharCarga(j){
  var box = qs('agCargaBox'); if (!box) return;
  var DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], cabec = '', i, modo = agCargaModo;
  for (i = 0; i < j.dias; i++) cabec += '<span class="agc-dia" style="flex:1 1 0;min-width:0;overflow:hidden;text-align:center;white-space:nowrap">' + DIAS[new Date(Date.parse(j.inicio + 'T12:00:00Z') + i * 864e5).getUTCDay()] + '</span>';
  var lista = j.pessoas.map(function(p){ return { p: p, n: agCargaNum(p, modo) }; }).sort(function(a, b){ return b.n.total - a.n.total || String(a.p.nome).localeCompare(String(b.p.nome), 'pt-BR'); });
  var max = lista.reduce(function(m, x){ return Math.max(m, x.n.total); }, 0), cores = ['#C98500', '#2A78D6', '#17895A', '#8B5CF6', '#D93B3B'], GRADE = 'grid-template-columns:84px minmax(0,1fr) 50px 30px';
  var cel = function(n){ return '<span style="flex:1;height:22px;border-radius:6px;background:' + (n === 0 ? 'var(--surface-2)' : n === 1 ? 'rgba(201,133,0,.28)' : n === 2 ? 'rgba(201,133,0,.55)' : '#C98500') + ';color:' + (n >= 2 ? '#fff' : 'var(--ink-soft)') + ';font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center">' + (n || '') + '</span>'; };
  var seg = [['todos', 'Agenda + Delegadas'], ['agenda', 'Só Agenda'], ['del', 'Só Delegadas']];
  var h = '<div class="ag-cg-seg" style="display:flex;gap:0;margin:0 0 8px;border:1px solid var(--border);border-radius:10px;overflow:hidden;width:100%">' + seg.map(function(x){ return '<button type="button" data-cgm="' + x[0] + '" style="flex:1 1 auto;min-width:0;border:0;background:' + (modo === x[0] ? 'var(--surface-2)' : 'var(--surface)') + ';color:' + (modo === x[0] ? 'var(--accent)' : 'var(--ink-soft)') + ';font:inherit;font-size:var(--t2);font-weight:700;padding:7px 6px;min-height:36px;cursor:pointer">' + x[1] + '</button>'; }).join('') + '</div>';
  h += '<div style="display:grid;' + GRADE + ';gap:6px;font-size:11px;color:var(--ink-soft);margin-bottom:2px"><span></span><span style="display:flex;gap:3px">' + cabec + '</span><span style="text-align:center;color:var(--urgente);font-weight:700;font-size:10px">atrasadas</span><span style="text-align:right">total</span></div>';
  h += lista.slice(0, 12).map(function(x, n){   /* todos os integrantes (advogados e estagiários), inclusive quem está com a agenda livre */
    var p = x.p, c = x.n, top = max > 0 && c.total === max;
    return '<div style="display:grid;' + GRADE + ';gap:6px;align-items:center;padding:4px ' + (top ? '8px' : '0') + ';' + (top ? 'background:rgba(201,133,0,.1);border-radius:10px;margin:0 -8px' : '') + '"><span style="display:flex;gap:6px;align-items:center;font-size:var(--t2);font-weight:700;min-width:0"><span class="agc-av" style="background:' + cores[n % cores.length] + ';color:#fff;flex:none">' + escapeHtml(agdSigla(p.nome)) + '</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escapeHtml(p.nome.split(' ')[0]) + '</span></span><span style="display:flex;gap:3px">' + c.dias.map(cel).join('') + '</span><span style="text-align:center">' + (c.atr ? '<span class="ag-cg-atr" style="display:inline-flex;align-items:center;justify-content:center;min-width:32px;height:22px;border-radius:11px;background:rgba(217,59,59,.14);color:var(--urgente);font-size:11.5px;font-weight:800">' + c.atr + '</span>' : '<span style="color:var(--ink-soft)">–</span>') + '</span><b style="text-align:right">' + c.total + '</b></div>';
  }).join('');
  var atrAll = lista.reduce(function(t, x){ return t + x.n.atr; }, 0), topo = lista[0], fonte = modo === 'agenda' ? 'Prazos, audiências e tarefas da Agenda em aberto' : (modo === 'del' ? 'Só tarefas delegadas em aberto (a data é a de trabalhar, ou o prazo fatal; sem data entra só no total)' : 'Prazos, audiências e tarefas da Agenda + tarefas delegadas em aberto (a data é a de trabalhar, ou o prazo fatal; sem data entra só no total)');
  h += '<div class="md-foot">' + (topo && topo.n.total > 0 ? '<b>' + escapeHtml(topo.p.nome.split(' ')[0]) + '</b> é quem está mais carregado nos próximos ' + j.dias + ' dias: ' + topo.n.total + (topo.n.total === 1 ? ' item' : ' itens') + (modo === 'todos' ? ' (' + topo.n.tAg + ' da Agenda + ' + topo.n.tDel + (topo.n.tDel === 1 ? ' delegada)' : ' delegadas)') : '') + (topo.n.atr ? ', ' + topo.n.atr + (topo.n.atr === 1 ? ' atrasada' : ' atrasadas') : '') + '.' + infoHtml(fonte + '; tarefa pessoal e contas fixas do escritório não entram. “Atrasadas” = já venceram e não foram concluídas (qualquer data passada).') : 'Nenhum compromisso em aberto com responsável nos próximos ' + j.dias + ' dias.' + (atrAll ? ' Há ' + atrAll + (atrAll === 1 ? ' item atrasado' : ' itens atrasados') + ' (coluna “atrasadas”).' : '')) + '</div>';
  box.innerHTML = h;
  /* coluna estreita (computador, 3 cartões lado a lado): o nome do dia não cabe e invadia “atrasadas”; fica só a inicial */
  Array.prototype.forEach.call(box.querySelectorAll('.agc-dia'), function(l){ if (l.scrollWidth > l.clientWidth + 1){ l.setAttribute('title', l.textContent); l.textContent = l.textContent.charAt(0).toUpperCase(); } });
  box.onclick = function(e){ var b = e.target.closest ? e.target.closest('[data-cgm]') : null; if (!b) return; agCargaModo = b.getAttribute('data-cgm'); try{ localStorage.setItem('horus.cargaModo', agCargaModo); }catch(x){} if (agCarga2) agDesenharCarga(agCarga2); };
}

/* ---------- revisão em lote: prazos e audiências sem responsável ---------- */
var agRevS = null;
function agSemResp(){ return agItens().filter(function(i){ return i.fonte === 'agenda' && !i.concluido && !i.cancelado && (i.tipo === 'prazo' || i.tipo === 'audiencia') && !agTemRespGravado(i); }); }
function agAbrirRevResp(){
  var ov = sgMontar('overlayAgRev', 'Sem responsável');
  if (!ov.getAttribute('data-ar')){
    ov.setAttribute('data-ar', '1');
    ov.addEventListener('click', function(e){ var b = e.target.closest ? e.target.closest('[data-arv]') : null; if (b) agRevClique(b.getAttribute('data-arv')); });
    ov.addEventListener('change', function(e){ var t = e.target; if (!t || !t.getAttribute) return; var a = t.getAttribute('data-arv'), k = t.getAttribute('data-k');
      if (a === 'item'){ if (t.checked) agRevS.sel[k] = 1; else delete agRevS.sel[k]; agRevDesenhar(); }
      else if (a === 'pessoa'){ if (t.checked) agRevS.pess[k] = 1; else delete agRevS.pess[k]; agRevDesenhar(); } });
  }
  agRevS = { sel: {}, pess: {}, ocupado: false }; ov.classList.add('show'); agRevDesenhar();
}
function agRevDesenhar(){
  var el = qs('overlayAgRevC'), R = agRevS; if (!el || !R) return;
  var itens = agSemResp().sort(agOrdem), n = Object.keys(R.sel).length, np = Object.keys(R.pess).length;
  var h = '<div class="pb-sec"><div class="pb-sec-t">' + itens.length + (itens.length === 1 ? ' prazo ou audiência sem responsável' : ' prazos e audiências sem responsável') + '</div><div class="pb-aviso">Enquanto não houver responsável, o item vale para os advogados do processo e para você. A sugestão vem do cadastro do processo. Marque os itens e aplique.</div></div>';
  if (!itens.length) h += '<div class="saldo-data" style="padding:10px 4px">Todos os prazos e audiências têm responsável.</div>';
  h += itens.map(function(i){
    var sug = agChavesProcesso(i.processo), tag = sug.length ? '<span class="pb-tg ok" style="margin-left:6px">sugestão: ' + escapeHtml(sug.map(function(k){ return esNomeChave(k).split(' ')[0]; }).join(', ')) + '</span>' : '<span class="pb-tg nv" style="margin-left:6px">' + (i.processo ? 'processo sem advogado' : 'sem processo') + '</span>';
    return '<label class="ad-it es-it"><input type="checkbox" data-arv="item" data-k="' + escapeHtml(i.key) + '"' + (R.sel[i.key] ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(i.titulo) + '</b>' + tag + '<br><span class="saldo-data">' + escapeHtml(AG_TIPOS[i.tipo] || i.tipo) + ' · ' + escapeHtml(fmtData(i.data)) + (i.hora ? ' às ' + escapeHtml(i.hora) : '') + (i.cliente ? ' · ' + escapeHtml(i.cliente) : '') + '</span></span></label>';
  }).join('');
  h += '<div class="es-aplicar"><div class="saldo-data" style="margin:0 0 6px"><b>' + n + (n === 1 ? ' selecionado' : ' selecionados') + '</b> · aplicar a sugestão do processo, ou escolher os responsáveis:</div>' +
    esS.equipeAg.map(function(a){ return '<label class="ad-it" style="border:0;padding:3px 0"><input type="checkbox" data-arv="pessoa" data-k="' + escapeHtml(a.oab) + '"' + (R.pess[a.oab] ? ' checked' : '') + '><span class="ad-t">' + escapeHtml(a.nome) + '</span></label>'; }).join('') +
    '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-arv="sugestoes">Marcar os que têm sugestão</button><button type="button" class="btn btn-primary pb-b" data-arv="aplicar"' + (R.ocupado || !n ? ' disabled' : '') + '>' + (np ? 'Aplicar os ' + np + ' escolhidos' : 'Aplicar a sugestão') + (n ? ' (' + n + ')' : '') + '</button></div></div>';
  el.innerHTML = h;
}
function agRevClique(a){
  var R = agRevS; if (!R) return;
  if (a === 'sugestoes'){ agSemResp().forEach(function(i){ if (agChavesProcesso(i.processo).length) R.sel[i.key] = 1; }); agRevDesenhar(); return; }
  if (a !== 'aplicar' || R.ocupado) return;
  var manual = Object.keys(R.pess), lista = agSemResp().filter(function(i){ return R.sel[i.key]; }), pulou = 0;
  R.ocupado = true; agRevDesenhar();
  lista.reduce(function(p, i){ return p.then(function(){
    var ks = manual.length ? manual : agChavesProcesso(i.processo); if (!ks.length){ pulou++; return null; }
    var doc = Object.assign({}, i.doc, { resp: ks }); delete doc.id;
    return pbApi('/api/db/agenda/' + encodeURIComponent(i.id), 'PUT', doc).then(function(){ i.doc.resp = ks; });
  }); }, Promise.resolve()).then(function(){
    R.ocupado = false; R.sel = {}; toast((lista.length - pulou) + ' definidos' + (pulou ? ' · ' + pulou + ' sem sugestão (escolha os responsáveis)' : '') + '.'); agDepois(); agRevDesenhar(); try{ esBarra(); }catch(e){}
  }).catch(function(e){ R.ocupado = false; agRevDesenhar(); toast('Não consegui salvar: ' + e.message); });
}

/* ---------- estilo e partida ---------- */
(function(){
  var st = document.createElement('style');
  st.textContent = '.ag-quadro{align-items:flex-start;overflow-x:auto}.ag-quadro .kanban-col{flex:1 1 230px;min-width:230px;max-width:260px}.ag-qabas{display:none}.ag-kc .kc-nome{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ag-kc .q-b{min-height:36px}.kc-sel{display:flex;flex-direction:column;gap:3px;font-size:var(--t1);font-weight:700;color:var(--ink-soft);flex:1 1 100%}.kc-sel select{min-height:36px;border:1px solid var(--border);border-radius:10px;background:var(--surface);color:var(--ink);padding:0 8px;font-family:inherit;font-size:var(--t2)}.kc-mais .ag-mv{flex:1 1 100%}@media(max-width:700px){.ag-kc .q-b,.kc-sel select{min-height:44px}.ag-qabas{display:flex;gap:6px;overflow-x:auto;margin:6px 0 10px;padding-bottom:2px}.ag-qaba{flex:0 0 auto;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--border);background:var(--surface);color:var(--ink);font-family:inherit;font-size:var(--t2);font-weight:700;cursor:pointer}.ag-qaba em{font-style:normal;font-weight:800;margin-left:4px;opacity:.7}.ag-qaba.on{background:#1c2a3a;border-color:#1c2a3a;color:#fff}.ag-quadro{overflow-x:visible}.ag-quadro .kanban-col{display:none;flex:1 1 100%;max-width:none;min-width:0}.ag-quadro .kanban-col.qativa{display:flex}}@media(pointer:coarse){.ag-kc .q-b,.kc-sel select{min-height:44px}}@media(min-width:1000px){.ag-quadro .ag-col-feito.recolhida{flex:0 0 56px;min-width:56px;padding:12px 6px;cursor:pointer;align-items:center}.ag-quadro .ag-col-feito.recolhida .kanban-col-head h4{writing-mode:vertical-rl;transform:rotate(180deg);margin:0}.ag-quadro .ag-col-feito.recolhida .ag-kc,.ag-quadro .ag-col-feito.recolhida .kanban-vazio{display:none}}.ag-dica{font-size:var(--t2);color:var(--ink-soft);margin:0 2px 8px}.ag-kc[draggable=true]{cursor:grab}.ag-kc.arrastado{opacity:.45}.ag-kc.ok{opacity:.7}.ag-kc .kc-acoes{flex-wrap:wrap}.ag-col-atrasado .kanban-col-head h4{color:var(--urgente)}' +
    '.ag-dt{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:6px 0;border-radius:12px;background:var(--surface-2);line-height:1.15}.ag-dt b{font-size:var(--t5)}.ag-dt span{font-size:var(--t1);font-weight:700;color:var(--ink-soft)}.ag-dt.atr{background:rgba(217,59,59,.12)}.ag-dt.atr b,.ag-dt.atr span{color:var(--urgente)}.ag-dt.hoje{background:rgba(183,121,30,.15)}.ag-dt.hoje b,.ag-dt.hoje span{color:var(--tutela)}' +
    '.ag-cartao{padding:14px 16px}.ag-cab{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}.ag-tit{display:flex;align-items:center;gap:10px;font-size:var(--t4)}.ag-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}' +
    '.ag-lin{display:grid;grid-template-columns:54px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--border);cursor:pointer}.ag-lin-tx{display:flex;flex-direction:column;min-width:0}.ag-lin-tx b{font-size:var(--t4);overflow-wrap:anywhere}.ag-lin-tx span{font-size:var(--t2);color:var(--ink-soft);overflow-wrap:anywhere}' +
    '.ag-barra{display:flex;align-items:center;gap:8px;margin:0 0 10px}.ag-barra #agSeg{flex:1 1 auto;min-width:0}.ag-barra #agSeg .md-abas{margin:0;max-width:100%;overflow-x:auto;scrollbar-width:none}.ag-barra #agSeg .md-abas::-webkit-scrollbar{display:none}' +
    '.ag-bar-ic{display:flex;align-items:center;gap:6px;flex:none}.ag-ic{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:40px;min-width:40px;padding:0;border-radius:12px;border:1px solid var(--border);background:var(--surface);color:var(--ink);font:inherit;font-size:var(--t3);font-weight:700;cursor:pointer}' +
    '.ag-ic svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.ag-ic svg circle[r="1.3"]{fill:currentColor;stroke:none}.ag-ic.on{background:var(--surface-2);border-color:var(--ink-soft)}.ag-ic.tem{border-color:var(--c-gold,#C98500);color:var(--c-gold,#C98500)}' +
    '.ag-ic.ag-novo{padding:0 14px;background:var(--bp-ouro-bg,rgba(201,133,0,.17));color:var(--bp-ouro-fg,#7A4E00);border-color:var(--bp-ouro-bd,rgba(201,133,0,.42))}' +
    '@media(max-width:700px){.ag-barra{flex-wrap:wrap}.ag-barra #agSeg{flex:1 1 100%;order:2}.ag-bar-ic{order:1;width:100%;justify-content:flex-end}.ag-ic.ag-novo span{display:inline}}' +
    '.ag-menu{margin:0 0 10px}.pb-seg-lin{display:flex;align-items:center;gap:4px}.pb-seg-lin .segmented{max-width:340px;flex:0 1 340px}' +
    '.kc-acoes .kc-mm{min-width:36px;padding:0 10px;font-size:18px;line-height:1;font-weight:800;letter-spacing:1px}.kc-mais{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}' +
    '.ag-rod{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-top:6px}.ag-filtros{display:flex;gap:6px;flex-wrap:wrap}' +
    '.ag-f{font-family:inherit;font-size:var(--t2);font-weight:600;padding:7px 12px;border-radius:99px;background:var(--surface);border:1px solid var(--border);color:var(--ink-soft);cursor:pointer}.ag-f.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}' +
    '.agd2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0 2px}.agd2>div{border-radius:11px;padding:6px 9px;background:var(--surface-2,#f6f4ee);border-left:4px solid var(--c-gold,#C98500)}.agd2>div.f,.agd2>div.at{border-left-color:var(--urgente);background:rgba(217,59,59,.07)}.agd2 small{display:block;font-size:var(--t1);font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-soft)}.agd2 b{display:block;font-size:var(--t3)}.agd2 em{font-style:normal;font-size:var(--t1);font-weight:700;color:#8a5a00}.agd2 .f em,.agd2 .at em{color:var(--urgente)}' +
    '.acx{display:flex;gap:6px;margin-top:9px;flex-wrap:wrap}.acx button,.acx a{display:inline-flex;align-items:center;gap:5px;font-family:inherit;border:1px solid var(--border);background:var(--surface);border-radius:99px;padding:8px 14px;min-height:36px;font-size:var(--t2);font-weight:700;color:var(--ink);cursor:pointer;text-decoration:none}.acx .pri{background:var(--ink);color:var(--bg);border-color:transparent}' +
    '.ini-acoes.ag-acoes.md-um{flex-wrap:wrap;justify-content:flex-start}' +
    '@media(min-width:1000px){.ini-acoes.ag-acoes.md-um{max-width:none;flex-wrap:nowrap}}' +   /* no computador os botões ficam na mesma linha (o limite de 520 px da barra de ações do Início quebrava a 3ª linha) */
    '.ag-kc{cursor:pointer}.ag-kc .kc-proc{display:flex;align-items:center;justify-content:space-between;gap:6px}.ag-kc .kc-proc>span{min-width:0;overflow-wrap:anywhere}.ag-kc .kc-num{overflow-wrap:anywhere}.ag-kc .kc-proc .pb-cp{width:36px;height:36px;flex:none}.agc>.agc-ok{align-self:start;margin-top:22px}.ag-fina{display:flex;gap:8px;align-items:center;font-size:var(--t2);color:var(--ink-soft);padding:6px 10px;border-left:3px solid var(--urgente);background:rgba(217,59,59,.06);border-radius:8px;margin:5px 0;cursor:pointer}.ag-fina b{color:var(--ink)}.ag-dia.tem-fat{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;text-transform:uppercase}.ag-fpill{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:99px;padding:3px 11px;min-height:36px;font:800 12px system-ui,sans-serif;background:#E8EBF5;color:#4A5372;cursor:pointer;text-transform:none;letter-spacing:0}.ag-fpill.urg{background:#FDE3E3;color:#B42323}.ag-fp-s{font-size:10px;margin-left:2px}.ag-fatbox{border:1px solid rgba(100,110,140,.25);border-radius:10px;padding:2px 8px;margin:5px 0;background:rgba(100,110,140,.05)}.ag-fatbox.urg{border-color:rgba(217,59,59,.3);background:rgba(217,59,59,.05)}.ag-fatbox .ag-fina{background:transparent;margin:3px 0}' +
    '.agc.pronta{--ag-c:var(--success)}.acx .vd{background:var(--success);color:#fff;border-color:transparent}.agd2>div.ok{border-left-color:var(--success);background:rgba(23,137,90,.09)}.agd2 .ok em{color:var(--success)}' +
    '.agm-h{display:flex;justify-content:space-between;align-items:flex-end;gap:8px}.agm-h b{font-size:var(--t5,18px)}.agm-h small{font-size:var(--t2);color:var(--ink-soft)}.agm-res{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.agm-res span{border-radius:99px;padding:4px 10px;font-size:var(--t1);font-weight:800;background:var(--surface-2,#eceae4);color:var(--ink)}.agm-res .r{background:rgba(217,59,59,.12);color:var(--urgente)}.agm-res .a{background:rgba(42,120,214,.13);color:var(--info)}.agm-res .g{background:rgba(201,133,0,.16);color:#8a5a00}.agm-res .v{background:rgba(23,137,90,.14);color:var(--success)}' +
    '.agm-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0}.agm-k{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:64px;padding:10px 12px;border-radius:14px;border:1px solid var(--border);background:var(--surface);color:var(--ink);font-family:inherit;text-align:left;cursor:pointer}.agm-k b{font-size:26px;line-height:1.1}.agm-k span{font-size:var(--t1);font-weight:700;color:var(--ink-soft)}.agm-k.r b{color:var(--urgente)}.agm-k.h{background:#1c2a3a;border-color:#1c2a3a}.agm-k.h b,.agm-k.h span{color:#fff}.agm-k.h span{opacity:.85}.agb-t{cursor:pointer;min-height:44px}.agb-ch{font-style:normal;margin-left:2px}.agm-grid{display:block}.agm-c2 .agc{margin-bottom:4px}@media (min-width:901px){.agm-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:18px;align-items:start}.agm-c1 .agb.hoje{background:#1c2a3a;color:#fff}.agm-c1 .agb.hoje em{background:rgba(255,255,255,.2)}.agm-c1 .agc-t{font-size:var(--t4,16px)}}' +
    '.agm-prog{height:8px;border-radius:99px;background:var(--surface-2,#eceae4);overflow:hidden;margin:2px 0 4px}.agm-prog i{display:block;height:100%;background:var(--success);border-radius:99px}.agm-sec{font-size:var(--t1);font-weight:800;letter-spacing:.07em;text-transform:uppercase;margin:14px 2px 5px;display:flex;justify-content:space-between;color:var(--ink-soft)}.agm-sec.r{color:var(--urgente)}.agm-sec.a{color:var(--info)}.agm-sec.g{color:#8a5a00}.agm-sec.v{color:var(--success)}.agm-sec small{font-weight:700;letter-spacing:0;text-transform:none;color:var(--ink-soft)}' +
    '.agm-am{display:flex;justify-content:space-between;gap:8px;font-size:var(--t2);padding:7px 10px;background:var(--surface-2,#f6f4ee);border-radius:10px;margin:4px 0;cursor:pointer}.agm-am span:last-child{color:var(--ink-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.agm-ok{color:var(--success)}.agm-at{color:var(--urgente)}' +
    '.ag-nav{display:flex;align-items:center;justify-content:space-between;gap:8px}.ag-nav b{font-size:var(--t4)}' +
    '.ag-sem{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.ag-d{font-family:inherit;display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 0 5px;border-radius:12px;background:var(--surface);border:1px solid var(--border);color:var(--ink-soft);cursor:pointer}.ag-d span{font-size:var(--t1);text-transform:uppercase;font-weight:600}.ag-d b{font-size:var(--t5);color:var(--ink)}.ag-d.on{background:var(--ink);border-color:var(--ink);color:var(--bg)}.ag-d.on b{color:var(--bg)}.ag-d.hoje:not(.on){border-color:var(--accent)}' +
    '.ag-d i,.ag-c i{display:flex;gap:2px;justify-content:center;min-height:6px;font-style:normal}.ag-p{display:inline-block;width:5px;height:5px;border-radius:50%}.ag-p.pr{background:var(--urgente)}.ag-p.au{background:var(--info)}.ag-p.pe{background:var(--c-gold,#C98500)}.ag-p.fe{background:#9a9aa3}' +
    '.ag-d.on .ag-p.fe{background:#ddd}.ag-mes{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;background:var(--surface);border:1px solid var(--border);border-radius:18px;padding:10px}.ag-mes .h{text-align:center;font-size:var(--t1);font-weight:700;color:var(--ink-soft);padding:3px 0}' +
    '.ag-c{font-family:inherit;font-size:var(--t3);font-weight:600;padding:7px 0 4px;border-radius:10px;border:0;background:transparent;color:var(--ink);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px}.ag-c.fora{color:var(--ink-soft);opacity:.45}.ag-c.fer{color:var(--urgente)}.ag-c.on{background:var(--ink);color:var(--bg)}.ag-c.hoje:not(.on){box-shadow:inset 0 0 0 2px var(--accent)}' +
    '.ag-leg{display:flex;gap:12px;flex-wrap:wrap;font-size:var(--t1);color:var(--ink-soft);font-weight:600}.ag-leg span{display:inline-flex;align-items:center;gap:5px}' +
    '.ag-dia{font-size:var(--t2);font-weight:700;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.5px;margin:6px 4px 0}.ag-dia.atr{color:var(--urgente)}.ag-dia.hoje{color:var(--accent)}' +
    '.ag-it{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:12px 14px 12px 17px;position:relative;overflow:hidden;box-shadow:var(--shadow-sm,0 1px 3px rgba(0,0,0,.06))}.ag-it:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--ag-c,#C4C4CB)}' +
    '.ag-it.pr{--ag-c:var(--urgente)}.ag-it.au{--ag-c:var(--info)}.ag-it.pe{--ag-c:var(--c-gold,#C98500)}.ag-it.ok{--ag-c:var(--success);opacity:.7}' +
    /* ===== agenda enxuta: faixas, cartão compacto, calendário grande ===== */
    '.agb{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:14px 2px 6px;padding:7px 12px;border-radius:12px;font-size:var(--t2);font-weight:800;letter-spacing:.2px;border:0;width:calc(100% - 4px);font-family:inherit;text-align:left}.agb em{font-style:normal;min-width:22px;height:22px;line-height:22px;border-radius:11px;text-align:center;padding:0 6px;font-size:var(--t1);background:rgba(0,0,0,.12)}' +
    '.agb.atr{background:rgba(217,59,59,.13);color:var(--urgente)}.agb.hoje{background:rgba(201,133,0,.16);color:var(--tutela,#8a5a00)}.agb.am,.agb.sem{background:var(--surface-2,rgba(0,0,0,.05));color:var(--ink-soft)}.agb.pr{background:rgba(23,137,90,.13);color:var(--success)}.agb.dg,.agb.ct,.agb.din{background:rgba(42,120,214,.12);color:var(--info)}' +
    'button.agb.adi{background:transparent;border:1px dashed var(--border);color:var(--ink-soft);cursor:pointer;min-height:40px}.agb-sub{font-size:var(--t1);font-weight:700;color:var(--ink-soft);margin:8px 4px 2px}' +
    '.agc.cp{grid-template-columns:minmax(0,1fr) auto auto;padding:9px 10px 9px 15px}.agc.cp .agc-t{margin-top:0;font-size:var(--t3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.agc.cp:not(.aberto) .agc-s{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.agc.cp .agc-chip{white-space:normal;text-align:right;max-width:116px;line-height:1.15}' +
    '.agc.cp .agc-x{grid-column:1/-1;display:none;padding-top:8px;border-top:1px dashed var(--border);margin-top:2px}.agc.cp.aberto .agc-x{display:block}.agc.cp.aberto .agc-t{white-space:normal}.agc-tipo{font-size:var(--t1);font-weight:700;color:var(--ink-soft);margin-bottom:2px}' +
    '.agc.cp .agc-sala{display:inline-flex;align-items:center;min-height:36px;margin:-10px 0;font-weight:700;color:var(--accent)}' +
    '.agm-res{display:flex;gap:8px;flex-wrap:wrap}.agm-res .n{font-weight:800}' +
    '.ag-calbar{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 8px}.ag-nav{display:flex;align-items:center;gap:6px}.ag-nav b{font-size:var(--t5,18px);min-width:120px;text-align:center}.ag-rap{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.ag-rap .ag-f small{font-weight:800;opacity:.75;margin-left:6px}.ag-rap .ag-f.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}' +
    '.ag-atrlink{display:flex;align-items:center;gap:6px;width:100%;border:1px solid rgba(217,59,59,.3);background:rgba(217,59,59,.08);color:var(--urgente);font:inherit;font-size:var(--t2);font-weight:700;border-radius:12px;padding:9px 12px;margin-bottom:8px;cursor:pointer;min-height:40px}' +
    '.ag-sem2{display:flex;flex-direction:column;gap:8px}.ag-sdia{display:grid;grid-template-columns:48px minmax(0,1fr);gap:10px;align-items:start;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:10px 10px 10px 8px}.ag-sdia.hoje{border-color:var(--c-gold,#C98500);box-shadow:0 0 0 1px var(--c-gold,#C98500)}.ag-sdia.pas{opacity:.75}' +
    '.ag-sd{display:flex;flex-direction:column;align-items:center;font-size:var(--t1);font-weight:700;color:var(--ink-soft);text-transform:uppercase}.ag-sd b{font-size:22px;color:var(--ink);line-height:1.1}.ag-sdia.hoje .ag-sd b{color:var(--c-gold,#C98500)}.ag-sc{display:flex;flex-direction:column;gap:6px;min-width:0}.ag-sv{font-size:var(--t2);color:var(--ink-soft)}' +
    '.ag-sadd{align-self:flex-start;border:0;background:transparent;color:var(--accent);font:inherit;font-size:var(--t2);font-weight:700;padding:6px 2px;cursor:pointer;min-height:36px}' +
    '.ag-tag{display:inline-block;font-size:var(--t1);font-weight:700;border-radius:8px;padding:2px 7px;background:var(--surface-2,rgba(0,0,0,.06));color:var(--ink-soft)}.ag-tag.fer{background:rgba(217,59,59,.12);color:var(--urgente)}.ag-tag.rec{background:rgba(42,120,214,.12);color:var(--info)}' +
    '.ag-mg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:var(--border);border:1px solid var(--border);border-radius:16px;overflow:hidden}.ag-mg .h{background:var(--surface-2,#f5f5f7);text-align:center;font-size:var(--t1);font-weight:800;color:var(--ink-soft);padding:6px 0;text-transform:uppercase}.ag-mg .pq{display:none}' +
    '.ag-cd{background:var(--surface);min-height:104px;padding:4px 4px 5px;display:flex;flex-direction:column;gap:3px;cursor:pointer;min-width:0;position:relative}.ag-cd.fora{background:var(--surface-2,#f7f7f9)}.ag-cd.fora .ag-cn{opacity:.4}.ag-cd.fim:not(.hoje){background:var(--surface-2,#fafafb)}.ag-cd.drag-over{outline:2px dashed var(--accent);outline-offset:-2px}' +
    '.ag-ct{display:flex;align-items:center;gap:4px;min-height:22px}.ag-cn{font-size:var(--t2);font-weight:800;min-width:22px;height:22px;line-height:22px;text-align:center;border-radius:11px}.ag-cd.fer .ag-cn{color:var(--urgente)}.ag-cd.hoje .ag-cn{background:var(--c-gold,#C98500);color:#fff}.ag-cd.hoje{box-shadow:inset 0 0 0 2px var(--c-gold,#C98500)}' +
    '.ag-cd .ag-tag{font-size:10px;padding:1px 5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.ag-cadd{margin-left:auto;width:22px;height:22px;border-radius:11px;border:0;background:var(--ink);color:var(--bg);font-size:15px;line-height:20px;padding:0;cursor:pointer;opacity:0;font-family:inherit}.ag-cd:hover .ag-cadd{opacity:.9}' +
    '.ag-cs{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}.ag-fb{flex:1;border-radius:6px;opacity:.5;background:repeating-linear-gradient(135deg,transparent 0 5px,rgba(120,120,130,.18) 5px 6px)}' +
    '.ch{display:flex;align-items:center;gap:3px;border-radius:6px;padding:2px 5px;font-size:11px;font-weight:700;line-height:1.25;min-width:0;cursor:pointer;border-left:3px solid var(--ag-c,#C4C4CB);background:color-mix(in srgb,var(--ag-c,#888) 14%,var(--surface));color:var(--ink)}.ch[draggable=true]{cursor:grab}.ch.arrastado{opacity:.4}' +
    '.ch.pz{--ag-c:var(--urgente)}.ch.au{--ag-c:var(--info)}.ch.pe{--ag-c:var(--c-gold,#C98500)}.ch.pr{--ag-c:var(--success)}.ch .l{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}.ch .c{display:none}.ch b{color:var(--urgente);font-weight:900}.ch b:empty{display:none}' +
    '.ch.atr{box-shadow:0 0 0 1.5px var(--urgente)}.ch.ok{opacity:.55;text-decoration:line-through;--ag-c:#9a9aa3}.ag-mais{font-size:11px;font-weight:800;color:var(--accent);padding:1px 4px;cursor:pointer}' +
    '.ag-leg .ag-p{display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--ag-c,#aaa)}.ag-leg .ag-p.pr{background:var(--urgente)}.ag-leg .ag-p.au{background:var(--info)}.ag-leg .ag-p.pe{background:var(--c-gold,#C98500)}.ag-leg .ag-p.ok{background:var(--success)}.ag-leg{margin-top:10px}.ag-ex{color:var(--urgente);font-weight:900}' +
    '.ag-folha{max-width:560px;width:100%;display:flex;flex-direction:column;max-height:90dvh;overflow:hidden}.ag-folha .modal-head{flex:none}.ag-folha .modal-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:6px;max-height:none;overflow-y:auto}.ag-fsub{font-size:var(--t2);color:var(--ink-soft);margin-top:2px}' +
    '.ag-fol-rod{flex:none;padding:10px 18px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--border);background:var(--surface)}.ag-novodia{width:100%;border:1.5px solid #d99a10;background:var(--gold,#F2B01E);color:#2b1d00;font:inherit;font-weight:700;border-radius:12px;padding:0 16px;cursor:pointer;min-height:44px}' +
    '.ag-gd{display:flex;flex-direction:column;gap:6px;margin-bottom:6px}.ag-gt{font-size:var(--t1);font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--ink-soft);margin:6px 0 0}.ag-gt em{font-style:normal;opacity:.7}.ag-gd.fat .ag-gt{color:var(--urgente)}' +
    '.ag-mv{display:flex;align-items:center;margin:-2px 0 4px 4px;position:relative}.ag-mv .btn{min-height:32px;padding:0 12px;font-size:var(--t2)}.ag-mv input[type=date]{position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;pointer-events:none}' +
    '.ag-cm{display:none}.ag-cd:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;z-index:1}' +
    '@media (max-width:700px){.ag-cd{min-height:68px;padding:3px 2px;align-items:center}.ag-cd .ag-tag,.ag-cadd{display:none}.ag-cs{display:none}.ag-cm{display:flex;flex-direction:column;align-items:center;gap:2px}.ag-pts{display:flex;gap:3px;min-height:8px}.ag-pts .ag-p{width:7px;height:7px;border-radius:99px;background:var(--ag-c,#aaa);display:block}.ag-pts .ag-p.pr{background:var(--urgente)}.ag-pts .ag-p.au{background:var(--info)}.ag-pts .ag-p.pe{background:var(--c-gold,#C98500)}.ag-cm small{font-size:9.5px;color:var(--ink-soft);font-weight:700}.ag-mg .gd{display:none}.ag-mg .pq{display:inline}.ag-nav b{min-width:96px}.ag-folha{max-height:90dvh;min-height:70dvh}}' +
    '@media (min-width:701px){.ag-cd{min-height:132px}.ch{font-size:12px;padding:3px 6px}.ag-diaov{justify-content:flex-end;align-items:stretch;padding:12px;background:rgba(15,16,17,.22)}.ag-diaov .ag-folha{max-width:420px;width:420px;max-height:none;height:calc(100dvh - 24px);margin:0;border-radius:18px}.ag-diaov .ag-gr{display:none}}';
  document.head.appendChild(st);
  agCarregar();
})();
