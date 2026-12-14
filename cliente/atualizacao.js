/* ============================================================
   ATUALIZAÇÃO MONETÁRIA (menu: Atualização): cálculo de débito atualizado, no formato do demonstrativo do TJDFT, com PDF para juntar no processo.
   O motor (cliente/atualizacao-motor.js) faz as contas; os índices oficiais vêm do servidor (/api/indices-atualizacao: Banco Central e IBGE).
   Cada cálculo é salvo na coleção `calculos`, ligado ao processo e ao cliente, e pode ser refeito "até hoje" com um toque.
   Cenários: cumprimento de sentença, execução de título extrajudicial, ação monitória, honorários sucumbenciais e projeção de juros futuros.
   ============================================================ */
var auS = { itens: [], ok: false, carregando: false, erro: '', series: null, serieEm: '', serieErro: '', carregandoSeries: false, calc: null, view: 'lista', evol: false, sujo: false, msg: '', vinc: '', buscaCli: '', q: '', filtro: 'todos', visao: 'recentes', limite: 8, abertos: {}, menu: '' };
var AU_CENARIOS = [
  ['cumprimento', 'Cumprimento de sentença', 'Vale para sentença e acórdão: você informa os termos iniciais fixados na decisão. Multa e honorários do art. 523 opcionais.'],
  ['execucao', 'Execução de título extrajudicial', 'Juros e multa do contrato; honorários do art. 827 do CPC.'],
  ['monitoria', 'Ação monitória', 'Demonstrativo da inicial; honorários do art. 701 do CPC.'],
  ['honorarios', 'Honorários sucumbenciais (avulso)', 'Só os honorários: valor da causa atualizado, condenação, valor informado ou valor fixo.'],
  ['juros', 'Juros futuros', 'Quanto vai dar daqui a um prazo (termo de acordo longo, novação de dívida): calculadora simples de juros, simples ou compostos.']
];
function auCss(){
  if (qs('auCss')) return;
  var st = document.createElement('style'); st.id = 'auCss';
  st.textContent = '.au-wrap{width:100%;box-sizing:border-box;max-width:none;margin:0;padding:4px 0 90px}.au-h{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:6px 0 10px}.au-h b{font-size:var(--t5,18px)}' +
    '.au-cen{display:block;width:100%;text-align:left;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:11px 14px;margin:0 0 8px;font:inherit;color:var(--ink);cursor:pointer}.au-cen b{display:block;font-size:var(--t3)}.au-cen small{color:var(--ink-soft);font-size:var(--t2)}.au-cen:hover{border-color:var(--accent)}' +
    '.au-sec{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin:0 0 10px}.au-sec>h3{margin:0 0 8px;font-size:var(--t1);letter-spacing:.07em;text-transform:uppercase;color:var(--accent)}' +
    '.au-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.au-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.au-f label{display:block;font-size:var(--t1);font-weight:700;color:var(--ink-soft);margin:6px 0 2px}' +
    '.au-f input,.au-f select{width:100%;min-width:0;max-width:100%;box-sizing:border-box;min-height:38px;border:1px solid var(--border);border-radius:10px;padding:6px 9px;font:inherit;background:var(--bg,#fff);color:var(--ink)}' +
    '.au-lin{display:grid;grid-template-columns:minmax(120px,1.1fr) minmax(90px,1fr) minmax(0,1.4fr) 34px;gap:6px;align-items:center;margin:5px 0}.au-lin input{width:100%;box-sizing:border-box;min-height:36px;border:1px solid var(--border);border-radius:9px;padding:5px 8px;font:inherit;background:var(--bg,#fff);color:var(--ink)}' +
    '.au-x{min-height:36px;min-width:36px;border:0;background:transparent;color:var(--urgente);font-size:18px;cursor:pointer}.au-seg{display:inline-flex;background:var(--surface-2,#eceae4);border-radius:99px;padding:3px;margin:2px 0 6px}.au-seg button{border:0;background:transparent;border-radius:99px;padding:5px 14px;min-height:36px;font:inherit;font-weight:800;font-size:var(--t2);cursor:pointer;color:var(--ink)}.au-seg button.on{background:var(--ink);color:var(--bg,#fff)}' +
    '.au-ac{border:1px solid var(--border);border-radius:12px;padding:8px 10px;margin:6px 0}.au-ac>label{display:flex;align-items:center;gap:8px;font-weight:700}.au-ac>label input{width:auto;min-height:0}.au-nota{font-size:var(--t2);color:var(--ink-soft);margin:4px 0}' +
    '.au-res{background:#12172A;color:#fff;border-radius:16px;padding:13px 15px;margin:10px 0}.au-res .t{font-size:var(--t1);opacity:.7;text-transform:uppercase;letter-spacing:.05em}.au-res .v{font-size:28px;font-weight:800;margin:2px 0 8px}.au-res .l{display:flex;justify-content:space-between;gap:10px;font-size:var(--t2);padding:2px 0;opacity:.92}.au-res .l.n{color:#FFB4B4}.au-res .l.s{font-weight:800;opacity:1;border-top:1px solid rgba(255,255,255,.25);margin-top:3px;padding-top:5px}' +
    '.au-av{background:rgba(201,133,0,.14);border-radius:10px;padding:8px 10px;margin:6px 0;font-size:var(--t2)}.au-tb{width:100%;border-collapse:collapse;font-size:var(--t2)}.au-tb th{text-align:right;font-size:var(--t1);color:var(--ink-soft);padding:4px 5px;border-bottom:1px solid var(--border)}.au-tb th:first-child,.au-tb td:first-child{text-align:left}.au-tb td{text-align:right;padding:5px;border-bottom:1px solid var(--surface-2,#eee);font-variant-numeric:tabular-nums}.au-tb tr.pj td{color:var(--ink-soft);font-style:italic}' +
    '.au-it{display:flex;justify-content:space-between;align-items:center;gap:10px;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:10px 12px;margin:0 0 8px}.au-it b{display:block}.au-it small{color:var(--ink-soft);font-size:var(--t2)}.au-it .v{font-weight:800;white-space:nowrap}' +
    '.au-acts{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.au-bar{margin:0 0 8px}.au-bar input{width:100%;box-sizing:border-box;min-height:42px;border:1px solid var(--border);border-radius:12px;padding:8px 12px;font:inherit;background:var(--bg,#fff);color:var(--ink)}.au-fil{display:flex;flex-wrap:wrap;margin:0 0 8px}.au-cont{margin:2px 2px 6px}.au-it2{display:block;padding:9px 12px}.au-it-l{min-width:0}.au-it-t{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.au-it-t b{min-width:0;overflow-wrap:anywhere}.au-it2 small{display:block;margin-top:1px}.au-sm{min-height:36px;padding:5px 12px;font-size:var(--t2)}.au-bd{display:inline-block;font-size:var(--t1);font-weight:800;border-radius:99px;padding:1px 8px;margin-left:2px;background:rgba(201,133,0,.16);color:#8a5a00}.au-bd.ok{background:rgba(23,137,90,.14);color:#0f6b46}.au-mn{margin:4px 0 0;padding-top:6px;border-top:1px dashed var(--border)}.au-gr{margin:0 0 8px}.au-gh{display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:10px 12px;font:inherit;color:var(--ink);cursor:pointer;margin:0 0 6px}.au-gn{font-weight:800;flex:1;min-width:0;overflow-wrap:anywhere}.au-gc{font-size:var(--t2);color:var(--ink-soft)}.au-gs{color:var(--ink-soft)}.au-gr .au-it{margin-left:10px}.au-f input[type=date],.au-lin input[type=date]{-webkit-appearance:none;appearance:none;min-width:0;text-align:left;display:block}.au-f select+input,.au-f input+select{margin-top:6px}.au-f>*,.au-g>*,.au-g3>*{min-width:0}.au-lin>*{min-width:0}@media (max-width:640px){.au-g3{grid-template-columns:repeat(2,minmax(0,1fr))}.au-lin{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 34px}.au-lin .d{grid-column:1/3;order:4}}@media (max-width:520px){.au-g,.au-g3{grid-template-columns:minmax(0,1fr)}}';
  document.head.appendChild(st);
}
function auFmtCnj(n){ var d = String(n || '').replace(/\D/g, ''); return d.length === 20 ? d.slice(0, 7) + '-' + d.slice(7, 9) + '.' + d.slice(9, 13) + '.' + d.slice(13, 14) + '.' + d.slice(14, 16) + '.' + d.slice(16) : String(n || ''); }
function auPode(){ return typeof ppPapel !== 'function' || ppPapel() !== 'familiar'; }
function auRs(v){ return 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function auFm(v){ return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function auPct(v, c){ return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: c == null ? 4 : c, maximumFractionDigits: c == null ? 4 : c }) + '%'; }
function auMes(ym){ return ym ? ym.slice(5, 7) + '/' + ym.slice(0, 4) : '—'; }
function auApi(url, metodo, corpo){ return pbApi(url, metodo, corpo); }

/* ---------- dados: índices oficiais e cálculos salvos ---------- */
function auCarregarSeries(forcar){
  if (auS.series && !forcar) return Promise.resolve(auS.series);
  if (auS.carregandoSeries) return auS.promSeries;
  auS.carregandoSeries = true;
  auS.promSeries = fetch('/api/indices-atualizacao' + (forcar ? '?atualizar=1' : ''), { credentials: 'same-origin' }).then(function(r){ return r.json().then(function(j){ if (!r.ok) throw new Error((j.error && j.error.message) || 'Não consegui buscar os índices.'); return j; }); })
    .then(function(j){ auS.series = j.series || {}; auS.serieEm = j.atualizadoEm || ''; auS.serieErro = ''; auS.carregandoSeries = false; if (!Object.keys(auS.series.ipca || {}).length) auS.serieErro = 'Os índices oficiais ainda não foram buscados. Tente de novo em instantes.'; auAtualizar(); return auS.series; })
    .catch(function(e){ auS.carregandoSeries = false; auS.serieErro = e.message || 'Não consegui buscar os índices.'; auAtualizar(); return null; });
  return auS.promSeries;
}
function auCarregarLista(forcar){
  if (auS.carregando || (auS.ok && !forcar)) return Promise.resolve();
  auS.carregando = true;
  return auApi('/api/db/calculos').then(function(r){ auS.itens = (r.docs || []).map(function(d){ var x = d.data || {}; x.id = d.id; return x; }).sort(function(a, b){ return String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || '')); }); auS.ok = true; auS.erro = ''; })
    .catch(function(e){ auS.erro = e.message || 'Não consegui carregar os cálculos.'; auS.ok = true; }).then(function(){ auS.carregando = false; auAtualizar(); try{ auGravarVinculosAntigos(); }catch(e){} });
}
function auDoProcesso(num){ var d = String(num || '').replace(/\D/g, ''); return d ? auS.itens.filter(function(x){ return String(x.processo || '').replace(/\D/g, '') === d; }) : []; }
function auDoCliente(cid){ return cid ? auS.itens.filter(function(x){ return auClienteDoCalc(x).id === cid; }) : []; }
/* nome do cliente guardado dentro do próprio cálculo: campo clienteNome (cálculos novos) ou o trecho do título "Cenário · Cliente · Processo" (antigos) */
function auNomeSalvo(x){
  if (x.clienteNome) return String(x.clienteNome);
  var t = String(x.titulo || '').split(' · ');
  if (t.length >= 2 && t[1] && !/^\d[\d.\-]{14,}$/.test(t[1].trim())) return t[1].trim();
  return '';
}
/* cliente de um cálculo: o gravado; se não houver (cálculo antigo), o do processo no cadastro; por último, o achado pelo nome das partes.
   via: 'gravado' | 'cadastro' (ligado no cadastro do processo) | 'nome' (só deduzido pelo nome, a confirmar) | '' (nenhum) */
function auClienteDoCalc(x){
  if (x.clienteId){
    if (auCliNome(x.clienteId)) return { id: x.clienteId, via: 'gravado' };
    var sn = auNomeSalvo(x);   /* o cliente gravado não está (ainda) na lista deste aparelho: usa o nome que o cálculo guardou, em vez de "Sem cliente" */
    if (sn) return { id: x.clienteId, via: 'gravado', nome: sn };
  }
  var n = prNum(x.processo || ''); if (!n) return { id: '', via: '' };
  var r; try{ r = prMapa().m[n]; }catch(e){ r = null; }
  if (!r) return { id: '', via: '', foraCadastro: true };
  var ids = prClienteIds(r).filter(function(i){ return !!auCliNome(i); });
  if (ids.length === 1) return { id: ids[0], via: 'cadastro' };
  if (ids.length > 1) return { id: '', via: '', varios: true, nomes: ids.map(auCliNome).filter(Boolean) };
  var nomes = auClientesPorPartes(prPartes(r)).exatos;
  return nomes.length === 1 ? { id: nomes[0].id, via: 'nome' } : { id: '', via: '' };
}
/* cálculos antigos sem cliente gravado: quando o cadastro do processo já diz quem é o cliente, grava o vínculo (uma vez, em segundo plano) */
function auGravarVinculosAntigos(){
  if (auS.gravandoVinc) return; var pend = auS.itens.filter(function(x){ return !x.clienteId && auClienteDoCalc(x).via === 'cadastro'; });
  if (!pend.length) return; auS.gravandoVinc = true;
  Promise.all(pend.map(function(x){
    var cid = auClienteDoCalc(x).id, corpo = JSON.parse(JSON.stringify(x)); delete corpo.id; corpo.clienteId = cid;
    return auApi('/api/db/calculos/' + encodeURIComponent(x.id), 'PUT', corpo).then(function(){ x.clienteId = cid; }).catch(function(){});
  })).then(function(){ auS.gravandoVinc = false; auAtualizar(); });
}


/* ---------- processo e cliente: vínculo pelo número ou pelo nome ---------- */
function auNorm(t){ return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function auClientesAtivos(){ return (typeof clientes !== 'undefined' ? clientes : []).filter(function(x){ return !x.arquivado; }).sort(function(a, b){ return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); }); }
/* clientes parecidos com um texto de partes: compara palavra por palavra (sem acento, sem "de/da/do"), em qualquer ordem.
   exato = todas as palavras do nome do cliente aparecem no texto (pelo menos 2); parecido = pelo menos metade e 2 palavras */
var AU_LIGA = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1, x: 1, vs: 1, a: 1, o: 1 };
function auPalavras(t){ return auNorm(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(function(w){ return w.length >= 2 && !AU_LIGA[w]; }); }
function auClientesPorPartes(texto){
  var pal = {}; auPalavras(texto).forEach(function(w){ pal[w] = 1; });
  var exatos = [], parecidos = [];
  auClientesAtivos().forEach(function(c){
    var ws = auPalavras(c.nome); if (!ws.length) return;
    var ach = ws.filter(function(w){ return pal[w]; }).length;
    if (ws.length >= 2 && ach === ws.length) exatos.push(c);
    else if (ach >= 2 && ach / ws.length >= 0.5) parecidos.push({ c: c, p: ach / ws.length });
  });
  parecidos.sort(function(a, b){ return b.p - a.p; });
  return { exatos: exatos, parecidos: parecidos.map(function(x){ return x.c; }) };
}
function auTodosProcessos(){ try{ var mp = prMapa(); return mp.ordem.map(function(n){ return mp.m[n]; }); }catch(e){ return []; } }
function auProcsDoCliente(cid){ return cid ? auTodosProcessos().filter(function(r){ return prClienteIds(r).indexOf(cid) >= 0; }) : []; }
/* acha processos do cadastro pelo número (com ou sem pontos) ou por um pedaço do nome das partes/do cliente */
function auAcharProc(txt){
  var t = String(txt || '').trim(); if (!t) return [];
  var dig = t.replace(/\D/g, ''), todos = auTodosProcessos();
  if (dig.length >= 15){ var n = prNum(t); return todos.filter(function(r){ return r.num === n; }); }
  var q = auNorm(t); if (q.length < 3) return [];
  return todos.filter(function(r){ return auNorm([r.numero, prPartes(r), prClienteIds(r).map(auCliNome).join(' ')].join(' ')).indexOf(q) >= 0; });
}
function auPreencherPorProcesso(c, saindo){
  var t = String(c.processo || '').trim(); auS.vincSug = [];
  if (!t){ auS.vinc = ''; return false; }
  if (!saindo && t.replace(/\D/g, '').length < 15) return false;   /* digitando um nome: só liga ao sair do campo, para não trocar o texto no meio da digitação */
  var ach = auAcharProc(t);
  if (ach.length === 1){
    var r = ach[0], ids = prClienteIds(r), mudou = c.processo !== r.numero;
    c.processo = r.numero;
    if (ids.length === 1){ c.clienteId = ids[0]; auS.vinc = 'Processo do cadastro, ligado a ' + auCliNome(ids[0]) + '.'; }
    else if (ids.length > 1){ if (ids.indexOf(c.clienteId) < 0) c.clienteId = ''; auS.vinc = 'Este processo tem ' + ids.length + ' clientes: escolha o cliente deste cálculo.'; }
    else {   /* processo cadastrado só com o nome das partes (sem cliente ligado): tenta achar o cliente pelo nome */
      var ac = auClientesPorPartes(prPartes(r)), nomes = ac.exatos; auS.vincSug = [];
      if (nomes.length === 1){ c.clienteId = nomes[0].id; auS.vinc = 'Processo do cadastro (' + prPartes(r) + '); cliente achado pelo nome: ' + nomes[0].nome + '. Confira se está certo.'; }
      else {
        auS.vincSug = (nomes.length ? nomes : ac.parecidos).slice(0, 5).map(function(x){ return x.id; });
        auS.vinc = 'Processo do cadastro' + (prPartes(r) ? ' (' + prPartes(r) + ')' : '') + ', ainda sem cliente ligado.' + (auS.vincSug.length ? ' Clientes parecidos (toque para escolher):' : ' Não achei cliente com esse nome: escolha ao lado ou cadastre o cliente.');
      }
    }
    return true;
  }
  if (ach.length > 1){ auS.vinc = ach.length + ' processos combinam com “' + t + '”: escolha um da lista ou digite o número completo.'; return saindo; }
  auS.vinc = saindo ? 'Não achei esse processo no cadastro; o cálculo fica ligado só pelo número digitado.' : '';
  return false;
}
function auPreencherPorCliente(c){
  if (!c.clienteId){ auS.vinc = ''; return; }
  var ps = auProcsDoCliente(c.clienteId), atual = String(c.processo || '').trim();
  if (atual && ps.some(function(r){ return r.numero === atual || prNum(r.numero) === prNum(atual); })){ auS.vinc = ''; return; }
  if (!atual && ps.length === 1){ c.processo = ps[0].numero; auS.vinc = 'Processo do cliente preenchido: ' + ps[0].numero + '.'; }
  else if (!atual && ps.length > 1) auS.vinc = auCliNome(c.clienteId) + ' tem ' + ps.length + ' processos: escolha no campo Processo.';
  else if (!ps.length) auS.vinc = auCliNome(c.clienteId) + ' ainda não tem processo cadastrado.';
  else auS.vinc = '';
}
function auOpcoesCli(c){
  var q = auNorm(auS.buscaCli), sel = c.clienteId, cli = auClientesAtivos();
  var achados = q ? cli.filter(function(x){ return x.id === sel || auNorm(x.nome).indexOf(q) >= 0; }) : cli;
  return '<option value="">—</option>' + achados.map(function(x){ return '<option value="' + escapeHtml(x.id) + '"' + (x.id === sel ? ' selected' : '') + '>' + escapeHtml(x.nome) + '</option>'; }).join('');
}
function auOpcoesProcs(c){
  var doCli = c.clienteId ? auProcsDoCliente(c.clienteId) : [], procs = doCli.length ? doCli : auTodosProcessos();
  return procs.map(function(r){ return '<option value="' + escapeHtml(r.numero) + '" label="' + escapeHtml(prTitulo(r)) + '"></option>'; }).join('');
}
function auVincHtml(c){
  var sug = (auS.vincSug || []).filter(function(id){ return auCliNome(id); });
  return escapeHtml(auS.vinc) + (!c.clienteId && sug.length ? '<div class="au-acts" style="margin:6px 0 0">' + sug.map(function(id){ return '<button type="button" class="btn btn-ghost au-sm" data-au-a="cli-sug" data-id="' + escapeHtml(id) + '">' + escapeHtml(auCliNome(id)) + '</button>'; }).join('') + '</div>' : '');
}
function auProcCliHtml(c, titulo){
  return '<div class="au-sec"><h3>' + titulo + '</h3><div class="au-g">' +
    '<div class="au-f"><label>Processo (número ou nome da parte)</label><input type="text" list="auProcs" data-au="processo" data-t="s" value="' + escapeHtml(c.processo) + '" placeholder="Número ou nome" autocomplete="off"><datalist id="auProcs">' + auOpcoesProcs(c) + '</datalist></div>' +
    '<div class="au-f"><label>Cliente (digite o nome para buscar)</label><input type="search" data-au="_buscaCli" data-t="s" value="' + escapeHtml(auS.buscaCli) + '" placeholder="Buscar cliente pelo nome" autocomplete="off">' +
    '<select data-au="clienteId" data-t="s">' + auOpcoesCli(c) + '</select></div></div>' +
    (auS.vinc ? (function(h){ return '<div class="au-nota" id="auVinc" data-h="' + escapeHtml(h) + '">' + h + '</div>'; })(auVincHtml(c)) : '') + '</div>';
}
/* atualiza só os campos do vínculo, sem redesenhar a tela (redesenhar no meio da digitação/saída de campo derruba o foco) */
function auVincNoLugar(){
  var w = qs('auWrap'), c = auS.calc; if (!w || !c) return;
  var pi = w.querySelector('[data-au="processo"]'), si = w.querySelector('select[data-au="clienteId"]'), dl = w.querySelector('#auProcs'), nota = w.querySelector('#auVinc');
  if (pi && pi.value !== c.processo) pi.value = c.processo;
  if (si){ si.innerHTML = auOpcoesCli(c); si.value = c.clienteId || ''; }
  if (dl) dl.innerHTML = auOpcoesProcs(c);
  if (auS.vinc){ if (!nota && pi){ var sec = pi.closest('.au-sec'); if (sec){ nota = document.createElement('div'); nota.className = 'au-nota'; nota.id = 'auVinc'; sec.appendChild(nota); } } if (nota){ var hv = auVincHtml(c); if (nota.getAttribute('data-h') !== hv){ nota.innerHTML = hv; nota.setAttribute('data-h', hv); } } }   /* só reescreve se mudou: trocar o botão no meio do toque (o campo perde o foco) faria o toque se perder */
  else if (nota) nota.remove();
}

/* ---------- o cálculo em edição ---------- */
function auNovoCalc(cenario, pre){
  pre = pre || {}; var hoje = todayISO();
  var c = { id: '', cenario: cenario, clienteId: pre.clienteId || '', processo: pre.processo || '', dataFinal: hoje, perfil: 'selic', indice: 'ipca', jurosPers: { tipo: 'taxalegal', taxa: '1' }, troca: null,
    termoCorrecao: { modo: 'cada', data: '' }, termoJuros: { modo: 'cada', data: '' }, projetar: false, modoParcelas: 'sucessivas', gerador: { data: '', valor: '', qtd: '3', periodo: 'mes', ate: false },
    principais: [], custas: [], abatimentos: [],
    acessorios: { multa523: { ativo: true, pct: '10' }, hon523: { ativo: true, pct: '10' }, multaContratual: { ativo: false, modo: 'pct', pct: '2', base: 'principal', valor: '', data: '' }, honSuc: { ativo: false, modo: 'pct', base: 'causa', pct: '10', valorBase: '', dataBase: '', transito: '', valor: '' } } };
  if (cenario === 'execucao'){ c.acessorios.multa523.ativo = false; }
  if (cenario === 'monitoria'){ c.acessorios.multa523.ativo = false; c.acessorios.hon523.pct = '5'; }
  if (cenario === 'honorarios'){ c.acessorios.multa523.ativo = false; c.acessorios.hon523.ativo = false; c.acessorios.honSuc.ativo = true; }
  c.pensao = { pct: '30', data: '', decimo13: false, geradoAte: '' };
  c.juros = { calc: 'futuro', tipo: 'simples', taxa: '', tipTaxa: '1', prazo: '', tipPrazo: '1', presente: '', futuro: '', cronograma: false };
  return c;
}
function auSeriesObj(){ return auS.series || {}; }
function auResultado(){ var c = auS.calc; if (c && c.cenario === 'juros'){ try{ return auJurosFuturos(c.juros); }catch(e){ return null; } } if (!c || !auS.series) return null; try{ return auCalcular(auLimpo(c), auS.series); }catch(e){ console.error('atualização', e); return null; } }
function auLimpo(c){
  var o = JSON.parse(JSON.stringify(c));
  if (o.troca && !(o.troca.data && o.troca.indice)) o.troca = null;
  return o;
}
function auNomeCenario(c){ return c === 'projecao' ? 'Projeção' : (AU_CENARIOS.filter(function(x){ return x[0] === c; })[0] || ['', 'Cálculo'])[1]; }
function auCliNome(id){ try{ var x = id ? clienteById(id) : null; return x ? x.nome : ''; }catch(e){ return ''; } }

/* ---------- aba: lista e novo cálculo ---------- */
function auTabAbrir(){ auCss(); auCarregarSeries(); auCarregarLista(); if (auS.view !== 'calc' && auS.view !== 'novo') auS.view = 'lista'; auRender(); }
/* quando chegam clientes ou processos: só redesenha a LISTA (nunca um cálculo em edição) e as seções das fichas */
function auAtualizarCadastro(){ try{ if (activeTab === 'atualizacao' && auS.ok && auS.view !== 'calc' && auS.view !== 'novo' && qs('auListaCorpo')) auCorpoNoLugar(); }catch(e){} try{ auRefazerSecoes(); }catch(e){} }
function auAtualizar(){ try{ if (activeTab === 'atualizacao') auRender(); }catch(e){} try{ auRefazerSecoes(); }catch(e){} }
var AU_PAG = 8;
/* dias desde a data final do cálculo até hoje (null: cálculo sem data final, como os juros futuros) */
function auDefasagem(x){
  if (x.cenario === 'juros') return null;
  var df = (x.resumo && x.resumo.dataFinal) || x.dataFinal; if (!df) return null;
  return Math.round((Date.parse(todayISO() + 'T12:00:00Z') - Date.parse(String(df).slice(0, 10) + 'T12:00:00Z')) / 86400000);
}
/* a busca vale para o nome do cliente, o número do processo (com ou sem pontos e traços), o título e o tipo de cálculo; todas as palavras digitadas precisam aparecer */
function auCombina(x, q){
  if (!q) return true;
  var texto = auNorm([auCliNome(auClienteDoCalc(x).id), x.titulo, x.processo, x.resumo && x.resumo.rotulo, auNomeCenario(x.cenario)].join(' ')), dig = String(x.processo || '').replace(/\D/g, '');
  return auNorm(q).split(' ').every(function(t){ var d = t.replace(/\D/g, ''); if (d.length >= 3 && /^[\d.\-\/]+$/.test(t)) return dig.indexOf(d) >= 0; return texto.indexOf(t) >= 0; });
}
function auContagens(){
  var n = { todos: 0, defasados: 0, arquivados: 0 };
  auS.itens.forEach(function(x){ if (x.arquivado){ n.arquivados++; return; } n.todos++; var d = auDefasagem(x); if (d != null && d > 0) n.defasados++; });
  return n;
}
function auFiltrados(){
  var l = auS.itens.filter(function(x){
    if (auS.filtro === 'arquivados') return !!x.arquivado;
    if (x.arquivado) return false;
    if (auS.filtro === 'defasados'){ var d = auDefasagem(x); return d != null && d > 0; }
    return true;
  });
  return auS.q ? l.filter(function(x){ return auCombina(x, auS.q); }) : l;
}
function auItemHtml(x){
  var r = x.resumo || {}, d = auDefasagem(x), id = escapeHtml(x.id), cl = auClienteDoCalc(x), nome = auCliNome(cl.id) || cl.nome || (cl.varios && cl.nomes ? cl.nomes.join(' ou ') : '') || (x.processo ? '' : x.titulo) || 'Sem cliente';
  var sel = d == null ? '' : (d <= 0 ? '<span class="au-bd ok">em dia</span>' : '<span class="au-bd">' + (d === 1 ? 'há 1 dia' : 'há ' + d + ' dias') + '</span>');
  var sub = [x.processo ? escapeHtml(x.processo) : '', escapeHtml(auNomeCenario(x.cenario)), r.rotulo ? escapeHtml(r.rotulo) : 'até ' + escapeHtml(fmtData(r.dataFinal || x.dataFinal)), cl.via === 'nome' ? 'cliente achado pelo nome; abra e salve para confirmar' : (!cl.id && x.processo ? (cl.foraCadastro ? 'processo não está no cadastro' : (cl.varios ? 'processo com mais de um cliente: abra e escolha o deste cálculo' : 'processo sem cliente ligado')) : '')].filter(Boolean).join(' · ');
  return '<div class="au-it au-it2"><div class="au-it-l"><div class="au-it-t"><b>' + escapeHtml(nome) + '</b><span class="v">' + auRs(r.total) + '</span></div><small>' + sub + ' ' + sel + '</small>' +
    '<div class="au-acts" style="margin:6px 0 0"><button type="button" class="btn btn-primary au-sm" data-au-a="refazer" data-id="' + id + '">Refazer até hoje</button><button type="button" class="btn btn-ghost au-sm" data-au-a="abrir" data-id="' + id + '">Abrir</button><button type="button" class="btn btn-ghost au-sm" data-au-a="menu" data-id="' + id + '" aria-label="Mais opções" title="Mais opções">⋯</button></div>' +
    (auS.menu === x.id ? '<div class="au-acts au-mn"><button type="button" class="btn btn-ghost au-sm" data-au-a="arquivar" data-id="' + id + '">' + (x.arquivado ? 'Tirar dos arquivados' : 'Arquivar') + '</button><button type="button" class="btn btn-ghost au-sm" data-au-a="apagar" data-id="' + id + '">Apagar</button></div>' : '') + '</div></div>';
}
function auGruposHtml(l){
  var m = {}, ordem = [];
  l.forEach(function(x){ var k = auClienteDoCalc(x).id || ''; if (!m[k]){ m[k] = []; ordem.push(k); } m[k].push(x); });
  var nomeG = function(k){ return auCliNome(k) || (m[k] && m[k][0] ? auClienteDoCalc(m[k][0]).nome : '') || ''; };
  ordem.sort(function(a, b){ return (nomeG(a) || 'zzz').localeCompare(nomeG(b) || 'zzz', 'pt-BR'); });
  var vis = ordem.slice(0, auS.limite), h = vis.map(function(k){
    var itens = m[k], aberto = !!auS.abertos[k], def = itens.filter(function(x){ var d = auDefasagem(x); return d != null && d > 0; }).length;
    return '<div class="au-gr"><button type="button" class="au-gh" data-au-a="grupo" data-k="' + escapeHtml(k) + '" aria-expanded="' + aberto + '"><span class="au-gn">' + escapeHtml(nomeG(k) || 'Sem cliente') + '</span><span class="au-gc">' + itens.length + (itens.length === 1 ? ' cálculo' : ' cálculos') + (def ? ' · ' + def + ' desatualizado' + (def === 1 ? '' : 's') : '') + '</span><span class="au-gs">' + (aberto ? '▾' : '▸') + '</span></button>' + (aberto ? itens.map(auItemHtml).join('') : '') + '</div>';
  }).join('');
  return { h: h, mais: ordem.length - vis.length, unidade: 'clientes' };
}
function auCorpoLista(){
  var l = auFiltrados(), tot = l.length, h = '';
  if (!tot) return '<div class="financeiro-vazio">' + (auS.q ? 'Nenhum cálculo com “' + escapeHtml(auS.q) + '”.' : (auS.filtro === 'arquivados' ? 'Nenhum cálculo arquivado.' : (auS.filtro === 'defasados' ? 'Todos os cálculos estão em dia.' : 'Nenhum cálculo.'))) + '</div>';
  var agrupar = auS.visao === 'cliente' && !auS.q, mais, unid = 'cálculos';
  if (agrupar){ var g = auGruposHtml(l); h = g.h; mais = g.mais; unid = g.unidade; }
  else { var vis = l.slice(0, auS.limite); h = vis.map(auItemHtml).join(''); mais = tot - vis.length; }
  var cab = '<div class="au-nota au-cont">' + (auS.q || auS.filtro !== 'todos' ? tot + (tot === 1 ? ' cálculo encontrado' : ' cálculos encontrados') : tot + (tot === 1 ? ' cálculo' : ' cálculos')) + '</div>';
  return cab + h + (mais > 0 ? '<div class="au-acts" style="justify-content:center"><button type="button" class="btn btn-ghost" data-au-a="mais">Mostrar mais (' + mais + ' ' + (mais === 1 && unid === 'cálculos' ? 'cálculo' : (mais === 1 ? 'cliente' : unid)) + ')</button></div>' : '');
}
function auListaHtml(){
  var h = '<div class="au-h"><b>Atualização monetária</b><button type="button" class="btn btn-primary" data-au-a="novo">＋ Novo cálculo</button></div>' + auSerieAviso();
  if (auS.erro) h += '<div class="au-av">' + escapeHtml(auS.erro) + '</div>';
  if (!auS.ok) return h + '<div class="financeiro-vazio">Carregando…</div>';
  if (!auS.itens.length) return h + '<div class="financeiro-vazio">Nenhum cálculo salvo ainda. Toque em <b>Novo cálculo</b>.' + infoHtml('Os índices são oficiais (Banco Central e IBGE) e o resultado sai em PDF para juntar no processo.') + '</div>';
  var n = auContagens(), fl = function(k, rot, c){ return '<button type="button" class="' + (auS.filtro === k ? 'on' : '') + '" data-au-a="filtro" data-v="' + k + '">' + rot + ' (' + c + ')</button>'; };
  h += '<div class="au-bar"><input type="search" id="auBusca" value="' + escapeHtml(auS.q) + '" placeholder="Buscar por cliente ou nº do processo" autocomplete="off" aria-label="Buscar cálculos por cliente ou número do processo"></div>' +
    '<div class="au-seg au-fil">' + fl('todos', 'Todos', n.todos) + fl('defasados', 'Desatualizados', n.defasados) + (n.arquivados ? fl('arquivados', 'Arquivados', n.arquivados) : '') + '</div>' +
    '<div class="au-seg au-fil"><button type="button" class="' + (auS.visao === 'recentes' ? 'on' : '') + '" data-au-a="visao" data-v="recentes">Mais recentes</button><button type="button" class="' + (auS.visao === 'cliente' ? 'on' : '') + '" data-au-a="visao" data-v="cliente">Por cliente</button></div>';
  return h + '<div id="auListaCorpo">' + auCorpoLista() + '</div>';
}
function auSerieAviso(){
  if (auS.serieErro) return '<div class="au-av">' + escapeHtml(auS.serieErro) + ' <button type="button" class="btn btn-ghost" data-au-a="reindices">Tentar de novo</button></div>';
  if (!auS.series) return '<div class="au-nota">Buscando os índices oficiais…</div>';
  return '';
}
function auNovoHtml(){
  var h = '<div class="au-h"><b>Novo cálculo</b><button type="button" class="btn btn-ghost" data-au-a="lista">Voltar</button></div>';
  h += AU_CENARIOS.map(function(x){ return '<button type="button" class="au-cen" data-au-a="cenario" data-v="' + x[0] + '"><b>' + x[1] + '</b><small>' + x[2] + '</small></button>'; }).join('');
  return h;
}

/* ---------- aba: a tela do cálculo ---------- */
function auCampo(rot, caminho, val, op){
  op = op || {}; var t = op.tipo || 'text';
  return '<div class="au-f"><label>' + rot + '</label><input type="' + t + '" data-au="' + caminho + '" data-t="' + (op.t || 's') + '" value="' + escapeHtml(val == null ? '' : val) + '"' + (t === 'text' && op.num ? ' inputmode="decimal" autocomplete="off"' : '') + (op.m ? ' data-m="1"' : '') + (op.ph ? ' placeholder="' + escapeHtml(op.ph) + '"' : '') + '></div>';
}
function auSel(rot, caminho, val, ops){ return '<div class="au-f"><label>' + rot + '</label><select data-au="' + caminho + '" data-t="s">' + ops.map(function(o){ return '<option value="' + o[0] + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + escapeHtml(o[1]) + '</option>'; }).join('') + '</select></div>'; }
function auLinhas(lista, rotulo){
  var c = auS.calc, a = c[lista] || [];
  return a.map(function(x, i){ return '<div class="au-lin"><input type="date" data-au-l="' + lista + '" data-i="' + i + '" data-c="data" value="' + escapeHtml(x.data || '') + '" aria-label="Data"><input type="text" inputmode="decimal" autocomplete="off" data-au-l="' + lista + '" data-i="' + i + '" data-c="valor" data-m="1" value="' + escapeHtml(x.valor == null ? '' : x.valor) + '" placeholder="Valor (R$)" aria-label="Valor"><input class="d" type="text" data-au-l="' + lista + '" data-i="' + i + '" data-c="desc" value="' + escapeHtml(x.desc || '') + '" placeholder="Descrição (opcional)" aria-label="Descrição"><button type="button" class="au-x" data-au-a="del" data-l="' + lista + '" data-i="' + i + '" aria-label="Remover">×</button></div>'; }).join('') +
    '<div class="au-acts" style="margin:4px 0 0"><button type="button" class="btn btn-ghost" data-au-a="add" data-l="' + lista + '">＋ ' + rotulo + '</button></div>';
}
function auAcessoriosHtml(c){
  var a = c.acessorios, h = '', chk = function(caminho, on){ return '<input type="checkbox" data-au="' + caminho + '" data-t="b"' + (on ? ' checked' : '') + '>'; };
  var m5 = c.cenario === 'execucao' ? ['Honorários da execução (art. 827 do CPC)', 'Pagando em 3 dias, os honorários caem pela metade (art. 827, §1º): digite 5.'] : (c.cenario === 'monitoria' ? ['Honorários da ação monitória (art. 701 do CPC)', ''] : ['Honorários do art. 523, §1º', '']);
  if (c.cenario !== 'execucao' && c.cenario !== 'monitoria') h += '<div class="au-ac"><label>' + chk('acessorios.multa523.ativo', a.multa523.ativo) + ' Multa do art. 523, §1º do CPC</label>' + (a.multa523.ativo ? '<div class="au-g"><div class="au-f"><label>Percentual (%)</label><input type="text" inputmode="decimal" data-au="acessorios.multa523.pct" data-t="s" value="' + escapeHtml(a.multa523.pct) + '"></div></div>' : '') + '</div>';
  if (c.cenario !== 'honorarios') h += '<div class="au-ac"><label>' + chk('acessorios.hon523.ativo', a.hon523.ativo) + ' ' + m5[0] + '</label>' + (a.hon523.ativo ? '<div class="au-g"><div class="au-f"><label>Percentual (%)</label><input type="text" inputmode="decimal" data-au="acessorios.hon523.pct" data-t="s" value="' + escapeHtml(a.hon523.pct) + '"></div></div>' + (m5[1] ? '<div class="au-nota">' + m5[1] + '</div>' : '') : '') + '</div>';
  var mc = a.multaContratual;
  if (c.cenario !== 'honorarios') h += '<div class="au-ac"><label>' + chk('acessorios.multaContratual.ativo', mc.ativo) + ' Multa contratual</label>' + (mc.ativo ? '<div class="au-seg"><button type="button" class="' + (mc.modo === 'pct' ? 'on' : '') + '" data-au-a="set" data-p="acessorios.multaContratual.modo" data-v="pct">Percentual</button><button type="button" class="' + (mc.modo === 'fixo' ? 'on' : '') + '" data-au-a="set" data-p="acessorios.multaContratual.modo" data-v="fixo">Valor fixo</button></div>' +
    (mc.modo === 'fixo' ? '<div class="au-g">' + auCampo('Valor (R$)', 'acessorios.multaContratual.valor', mc.valor, { num: 1, m: 1 }) + auCampo('Data (vencimento)', 'acessorios.multaContratual.data', mc.data, { tipo: 'date' }) + '</div><div class="au-nota">O valor fixo corre como um principal: correção e juros desde a data.</div>'
      : '<div class="au-g">' + auCampo('Percentual (%)', 'acessorios.multaContratual.pct', mc.pct, { num: 1 }) + auSel('Calculada sobre', 'acessorios.multaContratual.base', mc.base, [['principal', 'o principal atualizado'], ['total', 'o total atualizado (com juros)']]) + '</div>') : '') + '</div>';
  var hs = a.honSuc;
  h += '<div class="au-ac"><label>' + chk('acessorios.honSuc.ativo', hs.ativo) + ' Honorários sucumbenciais (da condenação)</label>';
  if (hs.ativo){
    h += '<div class="au-seg"><button type="button" class="' + (hs.modo === 'pct' ? 'on' : '') + '" data-au-a="set" data-p="acessorios.honSuc.modo" data-v="pct">Percentual</button><button type="button" class="' + (hs.modo === 'fixo' ? 'on' : '') + '" data-au-a="set" data-p="acessorios.honSuc.modo" data-v="fixo">Valor fixo</button></div>';
    if (hs.modo === 'fixo') h += '<div class="au-g3">' + auCampo('Valor (R$)', 'acessorios.honSuc.valor', hs.valor, { num: 1, m: 1 }) + auCampo('Arbitrado em', 'acessorios.honSuc.dataBase', hs.dataBase, { tipo: 'date' }) + auCampo('Trânsito em julgado', 'acessorios.honSuc.transito', hs.transito, { tipo: 'date' }) + '</div><div class="au-nota">Correção desde o arbitramento; juros desde o trânsito em julgado (art. 85, §16 do CPC; REsp 1.984.292/DF).</div>';
    else {
      var rotBase = { causa: ['Valor da causa (R$)', 'Ajuizamento'], condenacao: ['Valor da condenação (R$)', 'Fixados em (sentença)'], informado: ['Valor atualizado (R$)', ''] }[hs.base] || ['Valor (R$)', 'Data'];
      h += '<div class="au-g">' + auSel('O percentual incide sobre', 'acessorios.honSuc.base', hs.base, [['causa', 'o valor da causa (o sistema atualiza)'], ['condenacao', 'o valor da condenação'], ['informado', 'um valor atualizado que eu informo']]) + auCampo('Percentual (%)', 'acessorios.honSuc.pct', hs.pct, { num: 1 }) + '</div>' +
        '<div class="au-g3">' + auCampo(rotBase[0], 'acessorios.honSuc.valorBase', hs.valorBase, { num: 1, m: 1 }) + (hs.base === 'informado' ? '' : auCampo(rotBase[1], 'acessorios.honSuc.dataBase', hs.dataBase, { tipo: 'date' })) + auCampo('Trânsito em julgado', 'acessorios.honSuc.transito', hs.transito, { tipo: 'date' }) + '</div>' +
        '<div class="au-nota">' + (hs.base === 'causa' ? 'Súmula 14 do STJ: a correção do valor da causa conta desde o ajuizamento; o percentual incide sobre o valor já atualizado.' : (hs.base === 'condenacao' ? 'Correção desde a data em que os honorários foram fixados.' : 'O percentual incide direto sobre o valor informado, sem corrigir de novo.')) + ' Juros desde o trânsito em julgado (art. 85, §16 do CPC; REsp 1.984.292/DF).</div>';
    }
  }
  return h + '</div>';
}
function auPrincipaisHtml(c){
  var g = c.gerador, h = '<div class="au-seg"><button type="button" class="' + (c.modoParcelas === 'sucessivas' ? 'on' : '') + '" data-au-a="set" data-p="modoParcelas" data-v="sucessivas">Sucessivas</button><button type="button" class="' + (c.modoParcelas === 'avulsas' ? 'on' : '') + '" data-au-a="set" data-p="modoParcelas" data-v="avulsas">Avulsas</button><button type="button" class="' + (c.modoParcelas === 'pensao' ? 'on' : '') + '" data-au-a="set" data-p="modoParcelas" data-v="pensao">Pensão alimentícia</button></div>';
  if (c.modoParcelas === 'pensao'){
    var pn = c.pensao || (c.pensao = { pct: '30', data: '', decimo13: false, geradoAte: '' });
    h += '<div class="au-g">' + auCampo('Percentual do salário mínimo (%)', 'pensao.pct', pn.pct, { num: 1 }) + auCampo('Data do 1º vencimento', 'pensao.data', pn.data, { tipo: 'date' }) + '</div>' +
      '<div class="au-f"><label style="display:flex;gap:6px;align-items:center;font-weight:600"><input type="checkbox" style="width:auto;min-height:0" data-au="pensao.decimo13" data-t="b"' + (pn.decimo13 ? ' checked' : '') + '> Incluir o 13º (uma parcela extra em dezembro, no mesmo valor e dia)</label></div>' +
      '<div class="au-acts"><button type="button" class="btn btn-primary" data-au-a="gerar-pensao">Gerar parcelas da pensão</button></div>' +
      '<div class="au-nota">Cada parcela é o percentual do <b>salário mínimo vigente no mês do vencimento</b> (valor oficial, buscado do Banco Central) e vai até a data final do cálculo. Para 1,5 salário, digite 150. Cada linha continua editável.</div>' +
      (pn.geradoAte && pn.geradoAte !== c.dataFinal ? '<div class="au-av">A data final mudou depois que as parcelas foram geradas: gere de novo para incluir ou tirar competências.</div>' : '');
    return h + auLinhas('principais', 'Adicionar parcela');
  }
  if (c.modoParcelas === 'sucessivas'){
    h += '<div class="au-g3">' + auCampo('1ª data', 'gerador.data', g.data, { tipo: 'date' }) + auCampo('Valor (R$)', 'gerador.valor', g.valor, { num: 1, m: 1 }) + (g.ate ? '<div class="au-f"><label>Quantidade</label><input type="text" value="até a data final" disabled></div>' : auCampo('Quantidade', 'gerador.qtd', g.qtd, { num: 1 })) + '</div>' +
      '<div class="au-g">' + auSel('A cada', 'gerador.periodo', g.periodo, [['mes', 'mês'], ['semana', 'semana'], ['ano', 'ano']]) + '<div class="au-f"><label>&nbsp;</label><label style="display:flex;gap:6px;align-items:center;font-weight:600"><input type="checkbox" style="width:auto;min-height:0" data-au="gerador.ate" data-t="b"' + (g.ate ? ' checked' : '') + '> Até a data final do cálculo</label></div></div>' +
      '<div class="au-acts"><button type="button" class="btn btn-primary" data-au-a="gerar">Gerar parcelas</button></div><div class="au-nota">As datas seguintes saem sozinhas (dia 31 vira o último dia dos meses curtos). Cada linha continua editável.</div>';
  }
  return h + auLinhas('principais', 'Adicionar parcela');
}
function auTermosHtml(c){
  var tc = c.termoCorrecao, tj = c.termoJuros;
  return '<div class="au-g">' + auSel('Correção desde', 'termoCorrecao.modo', tc.modo, [['cada', 'a data de cada valor'], ['unica', 'uma data única (da decisão)']]) + (tc.modo === 'unica' ? auCampo('Data', 'termoCorrecao.data', tc.data, { tipo: 'date' }) : '<div></div>') + '</div>' +
    '<div class="au-g">' + auSel('Juros desde', 'termoJuros.modo', tj.modo, [['cada', 'a data de cada valor'], ['unica', 'uma data única (citação, sentença…)']]) + (tj.modo === 'unica' ? auCampo('Data', 'termoJuros.data', tj.data, { tipo: 'date' }) : '<div></div>') + '</div>' +
    '<div class="au-g">' + auCampo('Trocar de índice em (opcional)', 'troca.data', c.troca && c.troca.data, { tipo: 'date' }) + auSel('Passa a valer', 'troca.indice', c.troca && c.troca.indice || '', [['', '—']].concat(AU_INDICES.filter(function(x){ return x[0] !== 'nenhum'; }))) + '</div>';
}
function auJurosPersHtml(c){
  if (c.perfil !== 'personalizado') return '';
  var j = c.jurosPers || { tipo: 'taxalegal' };
  return '<div class="au-g">' + auSel('Juros', 'jurosPers.tipo', j.tipo, [['taxalegal', 'Taxa legal (Selic − IPCA)'], ['legais', 'Juros legais (0,5% e 1% a.m.)'], ['fixo', 'Taxa fixa ao mês'], ['nenhum', 'Sem juros']]) + (j.tipo === 'fixo' ? auCampo('Taxa (% ao mês)', 'jurosPers.taxa', j.taxa, { num: 1 }) : '<div></div>') + '</div>';
}
function auNotaPerfil(c){
  if (c.perfil === 'personalizado') return 'Você escolhe o índice e os juros de todo o período (juros de contrato ou da decisão).';
  if (c.perfil === 'lei14905') return 'Cálculo salvo com a regra antiga (juros legais de 1% a.m. até 29/08/2024). Para seguir a regra automática por data, use o botão abaixo.';
  return 'Regra automática, pela data de cada valor: até 29/08/2024, Selic acumulada (correção e juros); a partir de 30/08/2024, o índice escolhido e a taxa legal (Selic − IPCA, art. 406 do CC, Lei 14.905/2024). Juros simples, pró-rata dia.';
}
function auCalcHtml(){
  if (auS.calc && auS.calc.cenario === 'juros') return auJurosTela();
  var c = auS.calc, h = '<div class="au-h"><b>' + escapeHtml(auNomeCenario(c.cenario)) + '</b><button type="button" class="btn btn-ghost" data-au-a="lista">Voltar</button></div>' + auSerieAviso();
  h += auProcCliHtml(c, 'Processo e cliente');
  h += '<div class="au-sec"><h3>Datas e índices</h3><div class="au-g">' + auCampo('Atualizar até', 'dataFinal', c.dataFinal, { tipo: 'date' }) + auSel('Índice de correção', 'indice', c.indice, AU_INDICES) + '</div><div class="au-acts" style="margin:2px 0"><button type="button" class="btn btn-ghost" data-au-a="hoje">Usar hoje</button>' + (c.perfil === 'lei14905' ? '<button type="button" class="btn btn-ghost" data-au-a="regra-auto">Usar a regra automática</button>' : '') + '</div><div class="au-nota">' + auNotaPerfil(c) + '</div>' +
    '<label class="au-nota" style="display:flex;gap:6px;align-items:center"><input type="checkbox" style="width:auto;min-height:0" data-au="perfilPers" data-t="b"' + (c.perfil === 'personalizado' ? ' checked' : '') + '> Juros diferentes do legal (contrato ou decisão): escolher os juros de todo o período</label>' + auJurosPersHtml(c) +
    '<label class="au-nota" style="display:flex;gap:6px;align-items:center"><input type="checkbox" style="width:auto;min-height:0" data-au="projetar" data-t="b"' + (c.projetar ? ' checked' : '') + '> Projetar até uma data futura: completar os meses sem índice publicado com o último conhecido (sai marcado como projetado)</label>' +
    '<details class="au-ac"' + (c.termoCorrecao.modo === 'unica' || c.termoJuros.modo === 'unica' || c.troca ? ' open' : '') + '><summary><b>Termos iniciais conforme a decisão (sentença ou acórdão)</b></summary>' + auTermosHtml(c) + '</details></div>';
  if (c.cenario !== 'honorarios') h += '<div class="au-sec"><h3>Valores principais</h3>' + auPrincipaisHtml(c) + '</div>';
  h += '<div class="au-sec"><h3>Valores acessórios</h3>' + auAcessoriosHtml(c) + '</div>';
  h += '<div class="au-sec"><h3>Custas e despesas</h3><div class="au-nota">Cada uma com a sua data e o seu valor; só correção monetária.</div>' + auLinhas('custas', 'Adicionar custa ou despesa') + '</div>';
  h += '<div class="au-sec"><h3>Abatimentos</h3><div class="au-nota">Pagamentos já feitos: saem do total atualizado, corrigidos pela inflação desde a data de cada um (sem juros, pois não há mora em valor pago).</div>' + auLinhas('abatimentos', 'Adicionar abatimento') + '</div>';
  h += '<div id="auRes">' + auResHtml() + '</div>';
  h += '<div class="au-acts"><button type="button" class="btn btn-primary" data-au-a="pdf">Gerar PDF</button><button type="button" class="btn btn-ghost" data-au-a="evol">' + (auS.evol ? 'Ocultar a evolução do saldo' : 'Evolução do saldo') + '</button><button type="button" class="btn btn-ghost" data-au-a="salvar">Salvar no processo</button></div><div class="au-nota" id="auMsg">' + escapeHtml(auS.msg) + '</div>';
  h += '<div id="auEvol">' + (auS.evol ? auEvolHtml() : '') + '</div>';
  return h;
}
function auResHtml(){
  if (auS.calc && auS.calc.cenario === 'juros') return auJurosRes();
  var c = auS.calc, r = auResultado();
  if (!auS.series) return '<div class="au-nota">Buscando os índices oficiais…</div>';
  if (!r) return '<div class="au-nota">Preencha os valores para ver o resultado.</div>';
  var g = r.agrupamento, h = '<div class="au-res"><div class="t">Total do cálculo em ' + escapeHtml(fmtData(c.dataFinal)) + '</div><div class="v">' + auRs(g.totalCalculo) + '</div>';
  if (r.principais.length) h += '<div class="l"><span>Principais atualizados, com juros (A)</span><span>' + auFm(r.A.total) + '</span></div>';
  if (r.abatimentos.length) h += '<div class="l n"><span>Abatimentos atualizados (D)</span><span>− ' + auFm(r.D.atualizado) + '</span></div>';
  r.acessorios.forEach(function(x){ if (x.tipo !== 'hon523' && x.tipo !== 'honSuc') h += '<div class="l"><span>' + escapeHtml(x.desc) + '</span><span>' + auFm(x.total) + '</span></div>'; });
  if (r.custas.length) h += '<div class="l"><span>Custas e despesas atualizadas</span><span>' + auFm(r.C.atualizado) + '</span></div>';
  h += '<div class="l s"><span>Montante em favor do credor</span><span>' + auFm(g.montanteCredor) + '</span></div>';
  r.acessorios.forEach(function(x){ if (x.tipo === 'hon523' || x.tipo === 'honSuc') h += '<div class="l"><span>' + escapeHtml(x.desc) + '</span><span>' + auFm(x.total) + '</span></div>'; });
  h += '<div class="l s"><span>Total dos honorários advocatícios</span><span>' + auFm(g.totalHonorarios) + '</span></div></div>';
  var av = r.avisos.slice();
  if (r.indiceAte) av.push('Índice aplicado até ' + auMes(r.indiceAte) + (r.indiceAte < auMais(String(c.dataFinal).slice(0, 7), -1) ? ' (os meses seguintes ainda não foram publicados' + (c.projetar ? ' e entram como projetados' : '') + ').' : '.'));
  if (r.projetados) av.push('Há ' + r.projetados + ' mês(es) projetado(s) com o último índice conhecido.');
  return h + av.map(function(a){ return '<div class="au-av">' + escapeHtml(a) + '</div>'; }).join('');
}
function auEvolHtml(){
  var c = auS.calc; if (!auS.series) return '';
  var ev = auEvolucao(auLimpo(c), auS.series); if (!ev.length) return '<div class="au-nota">Cadastre ao menos um valor principal com data.</div>';
  var mn = Math.min.apply(null, ev.map(function(x){ return x.saldo; })), mx = Math.max.apply(null, ev.map(function(x){ return x.saldo; })), W = 620, H = 110, rg = (mx - mn) || 1;
  var pts = ev.map(function(x, i){ return (8 + i * (W - 16) / Math.max(1, ev.length - 1)).toFixed(1) + ',' + (H - 10 - (x.saldo - mn) * (H - 22) / rg).toFixed(1); }).join(' ');
  return '<div class="au-sec"><h3>Evolução do saldo</h3><div class="au-nota">Saldo = principais atualizados + juros − abatimentos atualizados, ao fim de cada mês.</div><svg viewBox="0 0 ' + W + ' ' + (H + 4) + '" width="100%" style="max-width:' + W + 'px"><rect width="' + W + '" height="' + H + '" rx="8" fill="rgba(120,120,140,.08)"/><polyline points="' + pts + '" fill="none" stroke="#B7791E" stroke-width="2.4"/></svg>' +
    '<div style="overflow-x:auto"><table class="au-tb"><tr><th>Mês</th><th>Principal</th><th>Correção</th><th>Juros</th><th>Abatimentos</th><th>Saldo</th></tr>' + ev.map(function(x){ return '<tr' + (x.projetado ? ' class="pj"' : '') + '><td>' + auMes(x.mes) + (x.projetado ? ' · projetado' : '') + '</td><td>' + auFm(x.historico) + '</td><td>' + auFm(x.correcao) + '</td><td>' + auFm(x.juros) + '</td><td>' + (x.abatimentos ? '− ' + auFm(x.abatimentos) : '—') + '</td><td><b>' + auFm(x.saldo) + '</b></td></tr>'; }).join('') + '</table></div></div>';
}
function auRender(){
  var w = qs('auWrap'); if (!w) return; auCss();
  var h;
  if (auS.view === 'calc' && auS.calc) h = auCalcHtml(); else if (auS.view === 'novo') h = auNovoHtml(); else h = auListaHtml();
  var foco = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-au');
  w.innerHTML = '<div class="au-wrap">' + h + '</div>';
  if (foco){ var el = w.querySelector('[data-au="' + foco + '"]'); if (el && el.focus && el.type !== 'date') { try{ el.focus(); var n = el.value.length; if (el.setSelectionRange && el.type === 'text') el.setSelectionRange(n, n); }catch(e){} } }
}
function auCorpoNoLugar(){ var c = qs('auListaCorpo'); if (c) c.innerHTML = auCorpoLista(); }
function auSoResultado(){ var a = qs('auRes'), b = qs('auEvol'); if (a) a.innerHTML = auResHtml(); if (b) b.innerHTML = auS.evol ? auEvolHtml() : ''; }

/* ---------- juros futuros: a calculadora simples ---------- */
function auJurosTela(){
  var c = auS.calc, J = c.juros, un = [['0', 'ao dia'], ['1', 'ao mês'], ['2', 'ao ano']], pz = [['0', 'dias'], ['1', 'meses'], ['2', 'anos']], cb = function(k, rot){ return '<button type="button" class="' + (J.calc === k ? 'on' : '') + '" data-au-a="set" data-p="juros.calc" data-v="' + k + '">' + rot + '</button>'; };
  var h = '<div class="au-h"><b>Juros futuros</b><button type="button" class="btn btn-ghost" data-au-a="lista">Voltar</button></div><div class="au-nota">Para saber quanto vai dar num termo de acordo de prazo longo, numa novação de dívida ou em qualquer prazo futuro. Mês de 30 dias e ano de 360 dias, como na calculadora do DrCalc.</div>';
  h += '<div class="au-sec"><h3>O que você quer calcular</h3><div class="au-seg">' + cb('futuro', 'Valor futuro') + cb('presente', 'Valor presente') + cb('taxa', 'Taxa de juros') + cb('prazo', 'Prazo') + '</div>' +
    '<div class="au-g">' + auSel('Capitalização', 'juros.tipo', J.tipo, [['simples', 'Juros simples'], ['composto', 'Juros compostos']]) + '<div></div></div>' +
    '<div class="au-g">' + (J.calc === 'presente' ? '<div class="au-f"><label>Valor presente (R$)</label><input type="text" value="calculado" disabled></div>' : auCampo('Valor presente (R$)', 'juros.presente', J.presente, { num: 1, m: 1 })) + (J.calc === 'futuro' ? '<div class="au-f"><label>Valor futuro (R$)</label><input type="text" value="calculado" disabled></div>' : (J.calc === 'presente' || J.calc === 'taxa' || J.calc === 'prazo' ? auCampo('Valor futuro (R$)', 'juros.futuro', J.futuro, { num: 1, m: 1 }) : '')) + '</div>' +
    '<div class="au-g">' + (J.calc === 'taxa' ? '<div class="au-f"><label>Taxa de juros (%)</label><input type="text" value="calculada" disabled></div>' : auCampo('Taxa de juros (%)', 'juros.taxa', J.taxa, { num: 1 })) + auSel('Período da taxa', 'juros.tipTaxa', J.tipTaxa, un) + '</div>' +
    '<div class="au-g">' + (J.calc === 'prazo' ? '<div class="au-f"><label>Prazo</label><input type="text" value="calculado" disabled></div>' : auCampo('Prazo', 'juros.prazo', J.prazo, { num: 1 })) + auSel('Unidade do prazo', 'juros.tipPrazo', J.tipPrazo, pz) + '</div></div>';
  h += '<div id="auRes">' + auJurosRes() + '</div>';
  h += '<div class="au-sec"><label style="display:flex;gap:6px;align-items:center;font-weight:600"><input type="checkbox" style="width:auto;min-height:0" data-au="juros.cronograma" data-t="b"' + (J.cronograma ? ' checked' : '') + '> Incluir o cronograma mês a mês (na tela e no PDF)</label></div>';
  h += auProcCliHtml(c, 'Processo e cliente (opcional)');
  h += '<div class="au-acts"><button type="button" class="btn btn-primary" data-au-a="pdf">Gerar PDF</button><button type="button" class="btn btn-ghost" data-au-a="salvar">Salvar</button></div><div class="au-nota" id="auMsg">' + escapeHtml(auS.msg) + '</div>';
  return h;
}
function auJurosRes(){
  var c = auS.calc, r = auJurosFuturos(c.juros);
  if (!r) return '<div class="au-nota">Preencha os dados para ver o resultado.</div>';
  var un = ['dia', 'mês', 'ano'], unp = ['dias', 'meses', 'anos'], tit, val;
  if (r.calc === 'futuro'){ tit = 'Valor futuro (juros ' + (r.tipo === 'composto' ? 'compostos' : 'simples') + ')'; val = auRs(r.futuro); }
  else if (r.calc === 'presente'){ tit = 'Valor presente'; val = auRs(r.presente); }
  else if (r.calc === 'taxa'){ tit = 'Taxa de juros'; val = auPct(r.taxa) + ' ao ' + un[r.tipTaxa]; }
  else { tit = 'Prazo de pagamento'; val = auNum2(r.prazo) + ' ' + unp[r.tipPrazo]; }
  var h = '<div class="au-res"><div class="t">' + tit + '</div><div class="v">' + val + '</div><div class="l"><span>Valor presente</span><span>' + auFm(r.presente) + '</span></div><div class="l"><span>Juros no período</span><span>' + auFm(r.juros) + '</span></div><div class="l s"><span>Valor futuro</span><span>' + auFm(r.futuro) + '</span></div></div>';
  if (r.comparacao) h += '<div class="au-av">Para comparar, em <b>juros ' + (r.comparacao.tipo === 'composto' ? 'compostos' : 'simples') + '</b> daria <b>' + auRs(r.comparacao.futuro) + '</b>.</div>';
  if (c.juros.cronograma){
    var cr = auCronogramaJuros(r);
    h += '<div class="au-sec"><h3>Cronograma</h3><div style="overflow-x:auto"><table class="au-tb"><tr><th>Mês</th><th>Dias</th><th>Juros acumulados</th><th>Saldo</th></tr>' + cr.map(function(x){ return '<tr><td>' + x.mes + 'º' + (x.parcial ? ' (final)' : '') + '</td><td>' + auNum2(x.dias) + '</td><td>' + auFm(x.juros) + '</td><td><b>' + auFm(x.saldo) + '</b></td></tr>'; }).join('') + '</table></div></div>';
  }
  return h;
}

/* ---------- eventos ---------- */
function auSetCaminho(o, caminho, v){
  var p = caminho.split('.'), i; for (i = 0; i < p.length - 1; i++){ if (o[p[i]] == null || typeof o[p[i]] !== 'object') o[p[i]] = {}; o = o[p[i]]; }
  o[p[p.length - 1]] = v;
}
var AU_ESTRUTURAIS = { perfil: 1, 'termoCorrecao.modo': 1, 'termoJuros.modo': 1, 'jurosPers.tipo': 1, 'acessorios.multa523.ativo': 1, 'acessorios.hon523.ativo': 1, 'acessorios.multaContratual.ativo': 1, 'acessorios.honSuc.ativo': 1, 'acessorios.honSuc.base': 1, 'acessorios.multaContratual.base': 1, 'gerador.ate': 1, 'clienteId': 0 };
function auEntrada(el, saindo){
  var c = auS.calc; if (!c) return;
  if (saindo && el.getAttribute('data-m') === '1' && String(el.value).trim()){ var n = auNum(el.value); el.value = n ? auFm(n) : el.value; }   /* ao sair do campo de dinheiro, mostra 405.985,90 */
  var cam = el.getAttribute('data-au'), lista = el.getAttribute('data-au-l');
  if (lista){ var i = Number(el.getAttribute('data-i')), k = el.getAttribute('data-c'); if (c[lista] && c[lista][i]) c[lista][i][k] = el.value; auS.sujo = true; auSoResultado(); return; }
  if (!cam) return;
  var t = el.getAttribute('data-t'), v = t === 'b' ? el.checked : el.value;
  if (cam === '_buscaCli'){   /* busca de cliente pelo nome: filtra a lista; se só um combina, já liga */
    auS.buscaCli = v; var q = auNorm(v), ach = q.length >= 2 ? auClientesAtivos().filter(function(x){ return auNorm(x.nome).indexOf(q) >= 0; }) : [];
    if (ach.length === 1){ c.clienteId = ach[0].id; auS.sujo = true; auPreencherPorCliente(c); }
    else if (q && !ach.length) auS.vinc = 'Nenhum cliente com “' + v.trim() + '”.';
    else if (ach.length > 1) auS.vinc = ach.length + ' clientes combinam: escolha na lista ou digite mais do nome.';
    else auS.vinc = '';
    auVincNoLugar(); auSoResultado(); return;
  }
  if (cam === 'perfilPers'){ c.perfil = v ? 'personalizado' : 'selic'; auS.sujo = true; auRender(); return; }
  auSetCaminho(c, cam, v); auS.sujo = true;
  if (cam === 'processo'){ auPreencherPorProcesso(c, saindo); auVincNoLugar(); auSoResultado(); return; }
  if (cam === 'clienteId'){ auS.buscaCli = ''; var bi = qs('auWrap') && qs('auWrap').querySelector('[data-au="_buscaCli"]'); if (bi) bi.value = ''; auPreencherPorCliente(c); auVincNoLugar(); auSoResultado(); return; }
  if (cam === 'troca.data' || cam === 'troca.indice'){ if (!c.troca) c.troca = {}; }
  if (t === 'b' || el.tagName === 'SELECT' || AU_ESTRUTURAIS[cam] || (saindo && cam === 'dataFinal')) auRender(); else auSoResultado();
}
function auAcao(a, b){
  var c = auS.calc;
  if (a === 'novo'){ auS.view = 'novo'; auRender(); }
  else if (a === 'lista'){ auS.view = 'lista'; auS.calc = null; auS.msg = ''; auRender(); }
  else if (a === 'cenario'){ var pre = auS.pre || {}; auS.pre = null; auS.calc = auNovoCalc(b.getAttribute('data-v'), pre); auS.vinc = ''; auS.buscaCli = ''; auS.view = 'calc'; auS.evol = false; auS.sujo = false; auS.msg = ''; auCarregarSeries(); auRender(); }
  else if (a === 'abrir' || a === 'refazer'){ var x = auS.itens.filter(function(i){ return i.id === b.getAttribute('data-id'); })[0]; if (x) auAbrirCalc(x, a === 'refazer'); }
  else if (a === 'apagar'){ if (b.getAttribute('data-sure') !== '1'){ b.setAttribute('data-sure', '1'); b.textContent = 'Toque de novo'; return; } var id = b.getAttribute('data-id'); auApi('/api/db/calculos/' + encodeURIComponent(id), 'DELETE').then(function(){ auS.itens = auS.itens.filter(function(i){ return i.id !== id; }); auAtualizar(); toast('Cálculo apagado.'); }).catch(function(e){ toast(e.message || 'Não consegui apagar.'); }); }
  else if (a === 'filtro'){ auS.filtro = b.getAttribute('data-v'); auS.limite = AU_PAG; auS.menu = ''; auRender(); }
  else if (a === 'visao'){ auS.visao = b.getAttribute('data-v'); auS.limite = AU_PAG; auS.menu = ''; auRender(); }
  else if (a === 'cli-sug'){ if (!c) return; var sid = b.getAttribute('data-id'); c.clienteId = sid; auS.sujo = true; auS.vincSug = []; auS.vinc = 'Cliente escolhido: ' + auCliNome(sid) + '. Salve o cálculo para guardar a ligação.'; auVincNoLugar(); auSoResultado(); }
  else if (a === 'mais'){ auS.limite += AU_PAG; auCorpoNoLugar(); }
  else if (a === 'grupo'){ var gk = b.getAttribute('data-k'); auS.abertos[gk] = !auS.abertos[gk]; auCorpoNoLugar(); }
  else if (a === 'menu'){ var mid = b.getAttribute('data-id'); auS.menu = auS.menu === mid ? '' : mid; auCorpoNoLugar(); }
  else if (a === 'arquivar'){
    var ax = auS.itens.filter(function(i){ return i.id === b.getAttribute('data-id'); })[0]; if (!ax) return;
    var corpoA = JSON.parse(JSON.stringify(ax)); delete corpoA.id; corpoA.arquivado = !ax.arquivado;
    auApi('/api/db/calculos/' + encodeURIComponent(ax.id), 'PUT', corpoA).then(function(){ ax.arquivado = corpoA.arquivado; auS.menu = ''; if (auS.filtro === 'arquivados' && !auS.itens.some(function(i){ return i.arquivado; })) auS.filtro = 'todos'; auAtualizar(); toast(ax.arquivado ? 'Cálculo arquivado.' : 'Cálculo de volta à lista.'); }).catch(function(e){ toast(e.message || 'Não consegui arquivar.'); });
  }
  else if (a === 'reindices'){ auS.serieErro = ''; auS.series = null; auCarregarSeries(true); auRender(); }
  else if (!c) return;
  else if (a === 'hoje'){ c.dataFinal = todayISO(); auS.sujo = true; auRender(); }
  else if (a === 'regra-auto'){ c.perfil = 'selic'; auS.sujo = true; auRender(); }
  else if (a === 'set'){ auSetCaminho(c, b.getAttribute('data-p'), b.getAttribute('data-v')); auS.sujo = true; auRender(); }
  else if (a === 'add'){ var l = b.getAttribute('data-l'); (c[l] = c[l] || []).push({ data: '', valor: '', desc: '' }); auS.sujo = true; auRender(); }
  else if (a === 'del'){ var ll = b.getAttribute('data-l'); c[ll].splice(Number(b.getAttribute('data-i')), 1); auS.sujo = true; auRender(); }
  else if (a === 'gerar'){
    var g = c.gerador; if (!g.data || !auNum(g.valor)){ toast('Informe a 1ª data e o valor.'); return; }
    c.principais = auGerarParcelas({ data: g.data, valor: g.valor, qtd: g.qtd, periodo: g.periodo, ate: g.ate ? c.dataFinal : null }); auS.sujo = true; auRender();
    toast(c.principais.length + (c.principais.length === 1 ? ' parcela gerada.' : ' parcelas geradas.'));
  }
  else if (a === 'gerar-pensao'){
    var pn2 = c.pensao || {}; if (!pn2.data || !auNum(pn2.pct)){ toast('Informe o percentual e a data do 1º vencimento.'); return; }
    if (!auS.series || !Object.keys(auS.series.salminimo || {}).length){ toast('O salário mínimo oficial ainda não foi carregado. Tente de novo em instantes.'); auCarregarSeries(true); return; }
    var ln = auGerarPensao({ pct: pn2.pct, dia: pn2.data.slice(8, 10), de: pn2.data.slice(0, 7), ate: c.dataFinal, decimo13: pn2.decimo13 }, auS.series);
    if (!ln.length){ toast('Nenhuma parcela no período: confira a data do 1º vencimento e a data final.'); return; }
    c.principais = ln; pn2.geradoAte = c.dataFinal; auS.sujo = true; auRender();
    toast(ln.length + (ln.length === 1 ? ' parcela gerada' : ' parcelas geradas') + (ln.some(function(x){ return x.proj; }) ? ' (algumas usam o último salário mínimo conhecido).' : '.'));
  }
  else if (a === 'evol'){ auS.evol = !auS.evol; auRender(); }
  else if (a === 'salvar') auSalvar(false);
  else if (a === 'pdf') auGerarPdf(false);
  else if (a === 'compartilhar') auGerarPdf(true);
}
function auAbrirCalc(x, hoje){
  var base = auNovoCalc(x.cenario || 'cumprimento'); auS.calc = Object.assign(base, JSON.parse(JSON.stringify(x))); delete auS.calc.resumo; if (!auS.calc.clienteId){ var dc = auClienteDoCalc(x); if (dc.id){ auS.calc.clienteId = dc.id; } } auS.calc.pensao = Object.assign(base.pensao, auS.calc.pensao || {}); auS.calc.juros = Object.assign(base.juros, auS.calc.juros || {}); if (hoje){ auS.calc.dataFinal = todayISO(); auS.sujo = true; } else auS.sujo = false;
  auS.view = 'calc'; auS.evol = false; auS.msg = ''; auS.vinc = ''; auS.buscaCli = ''; try{ if (activeTab !== 'atualizacao') setActiveTab('atualizacao'); }catch(e){} auCarregarSeries(); auRender();
  if (hoje) toast('Cálculo refeito até hoje. Salve para guardar a nova versão.');
}
/* atalho das fichas: abre o "Novo cálculo" já ligado ao cliente e/ou ao processo */
function auAbrirPara(pre){ auS.pre = pre || {}; auS.view = 'novo'; auS.calc = null; try{ fecharPerfil(); }catch(e){} try{ fecharModal(); }catch(e){} try{ qs('overlayPr').classList.remove('show'); }catch(e){} setActiveTab('atualizacao'); }

/* ---------- salvar ---------- */
function auSalvar(silencioso){
  var c = auS.calc; if (!c) return Promise.resolve();
  var r = auResultado(); if (!r){ toast('Preencha o cálculo antes de salvar.'); return Promise.resolve(); }
  var ehJ = c.cenario === 'juros';
  var corpo = JSON.parse(JSON.stringify(c)); delete corpo.id;
  corpo.titulo = auNomeCenario(c.cenario) + (auCliNome(c.clienteId) ? ' · ' + auCliNome(c.clienteId) : '') + (c.processo ? ' · ' + c.processo : '');
  corpo.resumo = ehJ ? { total: r.calc === 'taxa' || r.calc === 'prazo' ? r.futuro : (r.calc === 'presente' ? r.presente : r.futuro), rotulo: 'prazo de ' + auNum2(r.prazo) + ' ' + ['dias', 'meses', 'anos'][r.tipPrazo] + ' a ' + auPct(r.taxa).replace(/(,\d{2})\d{2}%$/, '$1%') + ' ao ' + ['dia', 'mês', 'ano'][r.tipTaxa], dataFinal: '' } : { total: r.agrupamento.totalCalculo, montante: r.agrupamento.montanteCredor, honorarios: r.agrupamento.totalHonorarios, dataFinal: c.dataFinal };
  corpo.clienteNome = auCliNome(c.clienteId) || '';
  corpo.atualizadoEm = new Date().toISOString(); if (!corpo.criadoEm) corpo.criadoEm = corpo.atualizadoEm;
  var p = c.id ? auApi('/api/db/calculos/' + encodeURIComponent(c.id), 'PUT', corpo).then(function(){ return c.id; }) : auApi('/api/db/calculos', 'POST', corpo).then(function(j){ return j.id; });
  return p.then(function(id){ c.id = id; corpo.id = id; var i = auS.itens.map(function(x){ return x.id; }).indexOf(id); if (i >= 0) auS.itens[i] = corpo; else auS.itens.unshift(corpo); auS.sujo = false; auS.msg = 'Salvo às ' + new Date().toTimeString().slice(0, 5) + '. Fica na ficha do processo e do cliente.'; var m = qs('auMsg'); if (m) m.textContent = auS.msg; if (!silencioso) toast('Cálculo salvo.'); auRefazerSecoes(); })
    .catch(function(e){ toast(e.message || 'Não consegui salvar.'); });
}

/* ---------- PDF ---------- */
/* ---------- PDF: uma tabela para cada item, como no demonstrativo do TJDFT ---------- */
var AU_COR = { verde: [0.23, 0.65, 0.36], azul: [0.16, 0.47, 0.84], laranja: [0.91, 0.64, 0.09], cinza: [0.55, 0.55, 0.55] };
function auPdfDoc(){
  var d = pdfCriar({ titulo: 'Demonstrativo de débito atualizado', autor: 'Horus' }), M = 36, L = PDF_L - M, W = L - M, st = { y: 44 };
  var o = { d: d, M: M, L: L, W: W, st: st };
  o.nova = function(){ d.nova(); st.y = 44; };
  o.chk = function(h){ if (st.y + h > PDF_A - 52) o.nova(); };
  o.ajusta = function(sx, w, tam, neg){ sx = String(sx == null ? '' : sx); if (d.largura(sx, tam, neg) <= w - 6) return sx; while (sx.length > 1 && d.largura(sx + '…', tam, neg) > w - 6) sx = sx.slice(0, -1); return sx + '…'; };
  o.quebra = function(sx, w, tam, neg){ var pal = String(sx).split(' '), lin = '', out = []; pal.forEach(function(p){ var t = lin ? lin + ' ' + p : p; if (d.largura(t, tam, neg) > w - 6 && lin){ out.push(lin); lin = p; } else lin = t; }); if (lin) out.push(lin); return out; };
  /* tabela: { titulo, cols: [{ t, w (proporção), al, v(l) }], linhas, total: bool (última linha é total) } */
  o.tabela = function(op){
    var cols = op.cols, soma = cols.reduce(function(a, k){ return a + k.w; }, 0), x0 = M, ws = cols.map(function(k){ return k.w / soma * W; }), TAM = 7.5, linhas = op.linhas, i, top, ini;
    var cabecalho = function(){
      var ls = cols.map(function(k, j){ return o.quebra(k.t, ws[j], 6.8, true); }), n = Math.max.apply(null, ls.map(function(l){ return l.length; })), h = 8 * n + 6, x = x0;
      d.ret(M, st.y, W, h, { preenche: [0.94, 0.94, 0.94] });
      cols.forEach(function(k, j){ ls[j].forEach(function(t, q){ d.texto(k.al === 'd' ? x + ws[j] - 4 : x + 4, st.y + 9 + q * 8, t, { tam: 6.8, neg: true, alinha: k.al === 'd' ? 'd' : 'e' }); }); x += ws[j]; });
      d.linha(M, st.y + h, L, st.y + h, { larg: 0.5, cor: [0.75, 0.75, 0.75] }); st.y += h;
    };
    var abre = function(cont){
      o.chk(18 + 22 + 13 * 3); top = st.y; d.ret(M, st.y, W, 18, { preenche: [1, 1, 1] }); d.texto(PDF_L / 2, st.y + 12.5, op.titulo + (cont ? ' (continuação)' : ''), { tam: 9, neg: true, alinha: 'c' });
      d.linha(M, st.y + 18, L, st.y + 18, { larg: 0.5, cor: [0.75, 0.75, 0.75] }); st.y += 18; cabecalho();
    };
    var fecha = function(){ d.ret(M, top, W, st.y - top, { borda: [0.72, 0.72, 0.72], larg: 0.6 }); };
    abre(false);
    linhas.forEach(function(l, k){
      if (st.y + 13 > PDF_A - 52){ fecha(); o.nova(); abre(true); }
      var x = x0;
      if (l.tot) d.ret(M, st.y, W, 13, { preenche: [0.9, 0.9, 0.9] }); else if (k % 2 === 1) d.ret(M, st.y, W, 13, { preenche: [0.972, 0.972, 0.972] });
      if (l.tot) d.linha(M, st.y, L, st.y, { larg: 0.7, cor: [0.6, 0.6, 0.6] });
      cols.forEach(function(kk, j){ var sx = kk.v(l); sx = o.ajusta(sx, ws[j], TAM, !!l.tot); d.texto(kk.al === 'd' ? x + ws[j] - 4 : x + 4, st.y + 9.2, sx, { tam: TAM, neg: !!l.tot, alinha: kk.al === 'd' ? 'd' : 'e' }); x += ws[j]; });
      st.y += 13;
    });
    fecha(); st.y += 12;
  };
  o.cabecalhoDoc = function(titulo, sub){
    d.texto(PDF_L / 2, st.y, titulo, { tam: 14, neg: true, alinha: 'c' }); st.y += 14; d.texto(PDF_L / 2, st.y, sub, { tam: 8, alinha: 'c', cor: [0.35, 0.35, 0.35] }); st.y += 14;
  };
  o.quadros = function(q){   /* três quadros com filete colorido no alto: moeda, atualização, juros */
    var ws = [0.26, 0.34, 0.40].map(function(f){ return f * W; }), x = M, alt = 0, cores = [AU_COR.verde, AU_COR.azul, AU_COR.laranja], ls = q.map(function(b, j){ var arr = [], t; b.linhas.forEach(function(sx){ o.quebra(sx, ws[j] - 8, 7.5, false).forEach(function(z){ arr.push(z); }); }); return arr; });
    alt = 26 + 9 * Math.max.apply(null, ls.map(function(l){ return l.length; }));
    q.forEach(function(b, j){ d.ret(x, st.y, ws[j], alt, { preenche: [0.985, 0.985, 0.985] }); d.ret(x, st.y, ws[j], 2.2, { preenche: cores[j] }); d.texto(x + 5, st.y + 14, b.titulo, { tam: 8.5, neg: true, cor: cores[j] });
      ls[j].forEach(function(z, k){ d.texto(x + 5, st.y + 25 + k * 9, z, { tam: 7.5 }); }); x += ws[j]; });
    st.y += alt + 10;
  };
  o.rodape = function(){ var n = d.paginas(), i; for (i = 1; i <= n; i++){ d.ir(i); d.linha(M, PDF_A - 34, L, PDF_A - 34, { larg: 0.4, cor: [0.6, 0.6, 0.6] }); d.texto(M, PDF_A - 24, 'Gerado pelo Horus', { tam: 7, cor: [0.4, 0.4, 0.4] }); d.texto(L, PDF_A - 24, 'Página ' + i + '/' + n, { tam: 7, cor: [0.4, 0.4, 0.4], alinha: 'd' }); } };
  o.nova();
  return o;
}
function auPdfBytes(c, r, ev){
  if (c.cenario === 'juros') return auPdfJuros(c);
  var D = auPdfDoc(), d = D.d, M = D.M, L = D.L, W = D.W, st = D.st;
  var cab = auNomeCenario(c.cenario) + (c.processo ? ' · Proc. ' + c.processo : '') + (auCliNome(c.clienteId) ? ' · ' + auCliNome(c.clienteId) : '') + ' · cálculo em ' + fmtData(todayISO());
  D.cabecalhoDoc('DEMONSTRATIVO DE DÉBITO ATUALIZADO', cab);
  var perfilTxt = c.perfil === 'personalizado' ? (({ taxalegal: 'Taxa legal (Selic − IPCA)', legais: 'Juros legais (0,5% e 1% a.m.)', fixo: 'Taxa fixa de ' + (c.jurosPers.taxa || 0) + '% a.m.', nenhum: 'Sem juros' })[c.jurosPers.tipo] || '') + ' · ' : (c.perfil === 'lei14905' ? 'Juros legais (0,5% até 10/01/2003 e 1% a partir de 11/01/2003) e taxa legal a partir de 30/08/2024 (Lei 14.905/2024) · ' : 'Regra pela data de cada valor: Selic acumulada até 29/08/2024 (sem juros à parte) e, a partir de 30/08/2024, taxa legal (Lei 14.905/2024) · ');
  var idxNome = (AU_INDICES.filter(function(x){ return x[0] === c.indice; })[0] || ['', c.indice])[1], datas = r.principais.map(function(p){ return p.data; }).sort();
  var termoJ = c.termoJuros.modo === 'unica' && c.termoJuros.data ? 'a partir de ' + fmtData(c.termoJuros.data) : 'a partir da data de cada valor', termoC = c.termoCorrecao.modo === 'unica' && c.termoCorrecao.data ? 'desde ' + fmtData(c.termoCorrecao.data) : 'desde a data de cada valor';
  D.quadros([{ titulo: 'Moeda', linhas: ['Valores em Real (R$), de 01/07/1994 a ' + fmtData(c.dataFinal)] },
    { titulo: 'Atualização monetária' + (r.indiceAte ? ' até ' + auMes(r.indiceAte) : ''), linhas: ['Data final do cálculo: ' + fmtData(c.dataFinal), 'Índice: ' + idxNome + (datas.length && r.indiceAte ? ' de ' + auMes(datas[0].slice(0, 7)) + ' até ' + auMes(r.indiceAte) : '') + (c.troca && c.troca.data ? ' (troca em ' + fmtData(c.troca.data) + ')' : ''), 'Correção ' + termoC] },
    { titulo: 'Juros', linhas: [perfilTxt + 'juros simples, pró-rata dia, ' + termoJ] }]);
  var pensao = r.principais.some(function(p){ return p.sm; }), temDesc = !pensao && r.principais.some(function(p){ return p.desc; });
  var fm = function(v){ return auFm(v); }, pc = function(v){ return auPct(v); };
  if (r.principais.length){
    var cols = [{ t: pensao ? 'Vencimento' : 'Data', w: 52, v: function(l){ return l.tot ? 'Total (A)' : fmtData(l.data); } }];
    if (pensao) cols.push({ t: 'Sal. mínimo', w: 50, al: 'd', v: function(l){ return l.sm ? fm(l.sm) : ''; } }); else if (temDesc) cols.push({ t: 'Descrição', w: 70, v: function(l){ return l.desc || ''; } });
    cols = cols.concat([{ t: 'Valor', w: 54, al: 'd', v: function(l){ return fm(l.valor); } }, { t: 'Fator da atualização', w: 50, al: 'd', v: function(l){ return l.tot ? '' : pc(l.fatorPct); } }, { t: 'Valor da atualização', w: 52, al: 'd', v: function(l){ return fm(l.atualizacao); } }, { t: 'Valor atualizado', w: 56, al: 'd', v: function(l){ return fm(l.atualizado); } },
      { t: '% de juros acumulado', w: 54, al: 'd', v: function(l){ return l.tot ? '' : pc(l.jurosPct); } }, { t: 'Valor dos juros', w: 52, al: 'd', v: function(l){ return fm(l.juros); } }, { t: 'Total', w: 58, al: 'd', v: function(l){ return fm(l.total); } }]);
    D.tabela({ titulo: 'Demonstrativo dos valores principais' + (pensao ? ' · pensão alimentícia' : ''), cols: cols, linhas: r.principais.concat([{ tot: true, valor: r.A.valor, atualizacao: r.A.atualizacao, atualizado: r.A.atualizado, juros: r.A.juros, total: r.A.total }]) });
  }
  if (r.abatimentos.length) D.tabela({ titulo: 'Demonstrativo dos abatimentos (pagamentos já feitos)', cols: [{ t: 'Data', w: 52, v: function(l){ return l.tot ? 'Total (D)' : fmtData(l.data); } }, { t: 'Descrição', w: 120, v: function(l){ return l.desc || ''; } }, { t: 'Valor pago', w: 70, al: 'd', v: function(l){ return fm(l.valor); } }, { t: 'Fator da atualização', w: 70, al: 'd', v: function(l){ return l.tot ? '' : pc(l.fatorPct); } }, { t: 'Valor da atualização', w: 70, al: 'd', v: function(l){ return fm(l.atualizacao); } }, { t: 'Valor atualizado', w: 76, al: 'd', v: function(l){ return fm(l.atualizado); } }],
    linhas: r.abatimentos.concat([{ tot: true, valor: r.D.valor, atualizacao: r.D.atualizacao, atualizado: r.D.atualizado }]) });
  var letras = { multa523: 'B', hon523: 'C', multaContratual: 'E', honSuc: 'F' }, ordem = ['multa523', 'hon523', 'multaContratual'], ac = r.acessorios.filter(function(x){ return x.tipo !== 'honSuc'; }).sort(function(x, y){ return ordem.indexOf(x.tipo) - ordem.indexOf(y.tipo); }), hs = r.acessorios.filter(function(x){ return x.tipo === 'honSuc'; })[0];
  if (ac.length){
    var somaP = 0, somaJ = 0, somaT = 0; ac.forEach(function(x){ somaP += x.principal != null ? x.principal : x.total; somaJ += x.juros || 0; somaT += x.total; });
    D.tabela({ titulo: 'Demonstrativo dos valores acessórios', cols: [{ t: 'Descrição', w: 215, v: function(l){ return l.tot ? 'Total acessórios' : l.desc; } }, { t: 'Base de cálculo', w: 70, al: 'd', v: function(l){ return l.base != null ? fm(l.base) : ''; } }, { t: 'Percentual', w: 48, al: 'd', v: function(l){ return l.pct != null ? auPct(l.pct, 2) : ''; } }, { t: 'Principal', w: 64, al: 'd', v: function(l){ return fm(l.principal != null ? l.principal : l.total); } }, { t: 'Juros', w: 50, al: 'd', v: function(l){ return l.juros ? fm(l.juros) : '—'; } }, { t: 'Total', w: 72, al: 'd', v: function(l){ return l.tot ? fm(l.total) : fm(l.total) + ' (' + letras[l.tipo] + ')'; } }],
      linhas: ac.concat([{ tot: true, principal: auR2(somaP), juros: auR2(somaJ), total: auR2(somaT) }]) });
  }
  if (hs){
    var fixo = hs.pct == null, cols2 = [{ t: fixo ? 'Valor fixado' : (/causa/.test(hs.desc) ? 'Valor da causa' : (/condena/.test(hs.desc) ? 'Valor da condenação' : 'Valor informado')), w: 62, al: 'd', v: function(l){ return fm(l.baseHistorica); } }];
    if (hs.dataBase) cols2.push({ t: /causa/.test(hs.desc) ? 'Ajuizamento' : 'Fixados em', w: 54, v: function(l){ return fmtData(l.dataBase); } }, { t: 'Fator da atualização', w: 50, al: 'd', v: function(l){ return pc(l.fatorPct); } }, { t: 'Valor atualizado', w: 62, al: 'd', v: function(l){ return fm(l.base); } });
    if (!fixo) cols2.push({ t: 'Percentual', w: 44, al: 'd', v: function(l){ return auPct(l.pct, 2); } }, { t: 'Honorários', w: 56, al: 'd', v: function(l){ return fm(l.principal); } });
    cols2.push({ t: 'Trânsito em julgado', w: 62, v: function(l){ return l.transito ? fmtData(l.transito) : '—'; } }, { t: '% de juros', w: 46, al: 'd', v: function(l){ return l.transito ? pc(l.jurosPct) : '—'; } }, { t: 'Juros', w: 48, al: 'd', v: function(l){ return fm(l.juros); } }, { t: 'Total', w: 66, al: 'd', v: function(l){ return fm(l.total) + ' (F)'; } });
    D.tabela({ titulo: 'Demonstrativo dos honorários sucumbenciais' + (fixo ? ' · valor fixo' : ''), cols: cols2, linhas: [hs] });
  }
  if (r.custas.length) D.tabela({ titulo: 'Demonstrativo dos valores de custas e despesas', cols: [{ t: 'Data', w: 52, v: function(l){ return l.tot ? 'Total' : fmtData(l.data); } }, { t: 'Descrição', w: 120, v: function(l){ return l.tot ? '' : (l.desc || 'Custas / despesa'); } }, { t: 'Valor', w: 70, al: 'd', v: function(l){ return fm(l.valor); } }, { t: 'Fator da atualização', w: 70, al: 'd', v: function(l){ return l.tot ? '' : pc(l.fatorPct); } }, { t: 'Valor da atualização', w: 70, al: 'd', v: function(l){ return fm(l.atualizacao); } }, { t: 'Valor atualizado', w: 76, al: 'd', v: function(l){ return fm(l.atualizado); } }],
    linhas: r.custas.concat([{ tot: true, valor: r.C.valor, atualizacao: r.C.atualizacao, atualizado: r.C.atualizado }]) });
  /* agrupamento */
  var g = r.agrupamento, linhasAg = [], partes = [];
  if (r.principais.length) partes.push('Principal (A)'); if (r.abatimentos.length) partes.push('abatimentos (D)'); if (letras && r.acessorios.some(function(x){ return x.tipo === 'multa523'; })) partes.push('multa (B)'); if (r.acessorios.some(function(x){ return x.tipo === 'multaContratual'; })) partes.push('multa contratual (E)'); if (r.custas.length) partes.push('custas');
  var tx = partes.length ? partes.join(' − ').replace(' − abatimentos', ' − abatimentos').replace(/ − multa/g, ' + multa').replace(/ − custas/, ' + custas') : '';
  linhasAg.push({ a: tx, b: 'Montante em favor do(s) credor(a)(es)', v: fm(g.montanteCredor) });
  var hp = []; if (r.acessorios.some(function(x){ return x.tipo === 'hon523'; })) hp.push('Honorários art. 523 (C)'); if (hs) hp.push('sucumbenciais (F)');
  linhasAg.push({ a: hp.join(' + '), b: 'Total dos honorários advocatícios', v: fm(g.totalHonorarios) });
  linhasAg.push({ tot: true, a: 'TOTAL DO CÁLCULO', b: '', v: auRs(g.totalCalculo) });
  D.tabela({ titulo: 'Agrupamento dos valores apurados', cols: [{ t: 'Composição', w: 300, v: function(l){ return l.a; } }, { t: 'Resultado', w: 150, al: 'd', v: function(l){ return l.b; } }, { t: 'Valor (R$)', w: 90, al: 'd', v: function(l){ return l.v; } }], linhas: linhasAg });
  /* evolução do saldo, numa folha à parte */
  if (ev && ev.length){
    if (st.y > PDF_A - 52 - 270) D.nova(); else st.y += 8;
    d.texto(M, st.y, 'EVOLUÇÃO DO SALDO', { neg: true, tam: 11 }); st.y += 14;
    d.texto(M, st.y, 'Saldo = principais atualizados + juros − abatimentos atualizados, ao fim de cada mês (é a base da multa e dos honorários do art. 523).', { tam: 7.5, cor: [0.3, 0.3, 0.3] }); st.y += 10;
    var mn = Math.min.apply(null, ev.map(function(x){ return x.saldo; })), mx = Math.max.apply(null, ev.map(function(x){ return x.saldo; })), rg = (mx - mn) || 1, gx = M, gw = W, gy = st.y + 4, gh = 90;
    d.ret(gx, gy, gw, gh, { borda: [0.8, 0.8, 0.8] });
    d.polilinha(ev.map(function(x, i){ return [gx + 6 + i * (gw - 12) / Math.max(1, ev.length - 1), gy + gh - 8 - (x.saldo - mn) * (gh - 16) / rg]; }), { cor: [0.72, 0.47, 0.1], larg: 1.6 });
    d.texto(gx + 4, gy + gh + 9, auMes(ev[0].mes), { tam: 7 }); d.texto(gx + gw - 4, gy + gh + 9, auMes(ev[ev.length - 1].mes), { tam: 7, alinha: 'd' }); st.y = gy + gh + 20;
    D.tabela({ titulo: 'Saldo mês a mês', cols: [{ t: 'Mês', w: 70, v: function(l){ return auMes(l.mes) + (l.projetado ? ' (proj.)' : ''); } }, { t: 'Principal', w: 80, al: 'd', v: function(l){ return fm(l.historico); } }, { t: 'Correção', w: 78, al: 'd', v: function(l){ return fm(l.correcao); } }, { t: 'Juros', w: 78, al: 'd', v: function(l){ return fm(l.juros); } }, { t: 'Abatimentos', w: 90, al: 'd', v: function(l){ return l.abatimentos ? '-' + fm(l.abatimentos) : '-'; } }, { t: 'Saldo', w: 100, al: 'd', v: function(l){ return fm(l.saldo); } }], linhas: ev });
  }
  var src = 'Índices: Banco Central do Brasil (SGS) e IBGE' + (auS.serieEm ? ', consultados em ' + fmtData(String(auS.serieEm).slice(0, 10)) : '') + (pensao ? '; salário mínimo: Banco Central (SGS 1619)' : '') + '. Correção do mês da data até o último mês publicado; juros simples, pró-rata dia.';
  D.chk(30); d.texto(M, st.y, src, { tam: 7, cor: [0.3, 0.3, 0.3] }); st.y += 9; d.texto(M, st.y, 'Memória de cálculo conforme o método do demonstrativo do TJDFT. Conferir com a decisão antes de juntar ao processo.', { tam: 7, cor: [0.3, 0.3, 0.3] });
  D.rodape();
  return d.bytes();
}
function auPdfJuros(c){
  var D = auPdfDoc(), d = D.d, st = D.st, J = c.juros, r = auJurosFuturos(J), fm = function(v){ return auFm(v); }, un = ['dia', 'mês', 'ano'], unp = ['dias', 'meses', 'anos'];
  D.cabecalhoDoc('CÁLCULO DE JUROS FUTUROS', (auCliNome(c.clienteId) ? auCliNome(c.clienteId) + ' · ' : '') + (c.processo ? 'Proc. ' + c.processo + ' · ' : '') + 'cálculo em ' + fmtData(todayISO()));
  if (!r){ d.texto(D.M, st.y, 'Cálculo incompleto.', { tam: 9 }); D.rodape(); return d.bytes(); }
  var nomeCalc = { futuro: 'Valor futuro', presente: 'Valor presente', taxa: 'Taxa de juros', prazo: 'Prazo de pagamento' }[r.calc];
  D.quadros([{ titulo: 'Moeda', linhas: ['Real (R$)'] }, { titulo: 'Cálculo realizado', linhas: [nomeCalc, 'Capitalização: ' + (r.tipo === 'composto' ? 'juros compostos' : 'juros simples')] }, { titulo: 'Convenção', linhas: ['Mês de 30 dias e ano de 360 dias (como na calculadora do DrCalc).'] }]);
  D.tabela({ titulo: 'Cálculo de juros futuros · ' + (r.tipo === 'composto' ? 'juros compostos' : 'juros simples'), cols: [{ t: 'Valor presente', w: 80, al: 'd', v: function(l){ return fm(l.presente); } }, { t: 'Taxa', w: 90, al: 'd', v: function(l){ return auPct(l.taxa).replace(/(,\d{2})\d{2}%$/, '$1%') + ' ao ' + un[l.tipTaxa]; } }, { t: 'Prazo', w: 80, al: 'd', v: function(l){ return auNum2(l.prazo) + ' ' + unp[l.tipPrazo]; } }, { t: 'Capitalização', w: 80, v: function(l){ return l.tipo === 'composto' ? 'Composta' : 'Simples'; } }, { t: 'Juros no período', w: 90, al: 'd', v: function(l){ return fm(l.juros); } }, { t: 'Valor futuro', w: 90, al: 'd', v: function(l){ return fm(l.futuro); } }], linhas: [r] });
  if (r.comparacao) D.tabela({ titulo: 'Para comparar · ' + (r.comparacao.tipo === 'composto' ? 'juros compostos' : 'juros simples'), cols: [{ t: 'Capitalização', w: 120, v: function(l){ return l.t; } }, { t: 'Valor futuro', w: 120, al: 'd', v: function(l){ return fm(l.futuro); } }, { t: 'Juros no período', w: 120, al: 'd', v: function(l){ return fm(l.juros); } }], linhas: [{ t: r.comparacao.tipo === 'composto' ? 'Composta' : 'Simples', futuro: r.comparacao.futuro, juros: auR2(r.comparacao.futuro - r.presente) }] });
  if (J.cronograma){ var cr = auCronogramaJuros(r); if (cr.length) D.tabela({ titulo: 'Cronograma · saldo ao fim de cada mês de 30 dias', cols: [{ t: 'Mês', w: 60, v: function(l){ return l.mes + 'º' + (l.parcial ? ' (final)' : ''); } }, { t: 'Dias', w: 60, al: 'd', v: function(l){ return auNum2(l.dias); } }, { t: 'Juros acumulados', w: 120, al: 'd', v: function(l){ return fm(l.juros); } }, { t: 'Saldo', w: 120, al: 'd', v: function(l){ return fm(l.saldo); } }], linhas: cr }); }
  D.chk(24); d.texto(D.M, st.y, 'Conferir o regime de juros combinado no acordo ou no contrato antes de juntar ao processo.', { tam: 7, cor: [0.3, 0.3, 0.3] });
  D.rodape(); return d.bytes();
}
function auNum2(v){ return (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 }); }
function auNomeArquivo(c){ if (c.cenario === 'juros') return 'Juros-futuros-' + todayISO().replace(/-/g, '') + '.pdf'; var base = 'Atualizacao-' + (String(c.processo || '').replace(/\D/g, '') || (auCliNome(c.clienteId) || 'calculo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-')) + '-' + String(c.dataFinal || '').replace(/-/g, ''); return base + '.pdf'; }
function auGerarPdf(compartilhar){
  var c = auS.calc, r = auResultado(); if (!r || (c.cenario !== 'juros' && !auS.series)){ toast('Preencha o cálculo antes de gerar o PDF.'); return; }
  var ev = []; try{ if (c.cenario !== 'juros') ev = auEvolucao(auLimpo(c), auS.series); }catch(e){}
  var bytes; try{ bytes = auPdfBytes(c, r, ev); }catch(e){ console.error('pdf', e); toast('Não consegui gerar o PDF.'); return; }
  var blob = new Blob([bytes], { type: 'application/pdf' }), nome = auNomeArquivo(c);
  auS.ultimoPdf = { nome: nome, bytes: bytes.length };
  /* gerar o PDF também guarda o cálculo (antes só o botão Salvar guardava e o demonstrativo ficava sem registro) */
  var precisaSalvar = !c.id || auS.sujo, salvando = precisaSalvar ? auSalvar(true).then(function(){ return !!c.id && !auS.sujo; }) : Promise.resolve(true);
  var avisa = function(txt){ salvando.then(function(ok){ toast(txt + (precisaSalvar ? (ok ? ' O cálculo foi salvo.' : ' Atenção: não consegui salvar o cálculo; toque em Salvar.') : '')); }); };
  try{ if (compartilhar && navigator.canShare && navigator.share){ var f = new File([blob], nome, { type: 'application/pdf' }); if (navigator.canShare({ files: [f] })){ navigator.share({ files: [f], title: nome }).catch(function(){}); avisa('Demonstrativo pronto para compartilhar.'); return; } } }catch(e){}
  var url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = nome; a.rel = 'noopener'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 30000); avisa('PDF gerado: ' + nome + '.');
}

/* ---------- blocos nas fichas do cliente e do processo ---------- */
function auSecaoHtml(chave, lista, pre){
  if (!auPode()) return '';
  var linhas = lista.map(function(x){ var r = x.resumo || {}; return '<div class="cli-item"><div class="t"><span>' + escapeHtml(x.titulo || 'Cálculo') + '</span><span style="white-space:nowrap">' + auRs(r.total) + '</span></div><div class="s">' + (r.rotulo ? escapeHtml(r.rotulo) : 'até ' + escapeHtml(fmtData(r.dataFinal || x.dataFinal))) + ' · <button type="button" class="btn-text" data-aut="abrir" data-id="' + escapeHtml(x.id) + '">Abrir</button> · <button type="button" class="btn-text" data-aut="refazer" data-id="' + escapeHtml(x.id) + '">Refazer até hoje</button></div></div>'; }).join('');
  return '<details class="cli-sec" data-sec="calculos-' + chave + '"><summary><span>Cálculos de atualização' + (auS.ok ? ' (' + lista.length + ')' : '') + '</span></summary><div class="cli-sec-body"><div class="lc-acts"><button type="button" class="btn btn-primary" data-aut="novo" data-cli="' + escapeHtml(pre.clienteId || '') + '" data-proc="' + escapeHtml(pre.processo || '') + '">Atualizar valor</button></div>' +
    (auS.ok ? (lista.length ? linhas : '<div class="s" style="color:var(--ink-soft);font-size:var(--t3);">Nenhum cálculo salvo ainda.</div>') : '<div class="s" style="color:var(--ink-soft);font-size:var(--t3);">Carregando…</div>') + '</div></details>';
}
function auPerfilHtml(cid){ if (!auPode()) return ''; auCarregarLista(); return auSecaoHtml('cli-' + cid, auDoCliente(cid), { clienteId: cid }); }
function auRefazerSecoes(){
  var pr = qs('auPrBox'); if (pr && auS.prNum) pr.innerHTML = auSecaoHtml('proc', auDoProcesso(auS.prNum), { processo: auFmtCnj(auS.prNum), clienteId: auS.prCli || '' });
}
function auAposFichaProcesso(){
  try{
    if (!auPode() || typeof prEd === 'undefined' || !prEd || prEd.novo || !prEd.num) return;
    var corpo = qs('prCorpo'); if (!corpo) return; auCarregarLista();
    var box = qs('auPrBox'); if (!box){ box = document.createElement('div'); box.id = 'auPrBox'; corpo.appendChild(box); }
    auS.prNum = prEd.num; auS.prCli = (prEd.ids && prEd.ids[0]) || '';
    box.innerHTML = auSecaoHtml('proc', auDoProcesso(prEd.num), { processo: auFmtCnj(prEd.num), clienteId: auS.prCli });
  }catch(e){ console.error('cálculos na ficha do processo', e); }
}
(function(){
  var o = prDesenhar; prDesenhar = function(){ var r = o.apply(this, arguments); auAposFichaProcesso(); return r; };
  document.addEventListener('click', function(e){
    var t = e.target; if (!t.closest) return;
    var b = t.closest('[data-au-a]'); if (b && qs('auWrap') && qs('auWrap').contains(b)){ e.preventDefault(); auAcao(b.getAttribute('data-au-a'), b); return; }
    var s = t.closest('[data-aut]');
    if (s){
      var a = s.getAttribute('data-aut');
      if (a === 'novo') auAbrirPara({ clienteId: s.getAttribute('data-cli') || '', processo: s.getAttribute('data-proc') || '' });
      else { var x = auS.itens.filter(function(i){ return i.id === s.getAttribute('data-id'); })[0]; if (x){ try{ fecharPerfil(); }catch(er){} try{ qs('overlayPr').classList.remove('show'); }catch(er){} auAbrirCalc(x, a === 'refazer'); } }
    }
  });
  document.addEventListener('input', function(e){ var bu = e.target; if (bu && bu.id === 'auBusca' && qs('auWrap') && qs('auWrap').contains(bu)){ auS.q = bu.value.trim(); auS.limite = AU_PAG; auS.menu = ''; auCorpoNoLugar(); return; } var el = e.target; if (el && el.closest && qs('auWrap') && qs('auWrap').contains(el) && (el.getAttribute('data-au') || el.getAttribute('data-au-l')) && el.type !== 'checkbox' && el.tagName !== 'SELECT') auEntrada(el, false); });
  document.addEventListener('change', function(e){ var el = e.target; if (el && el.closest && qs('auWrap') && qs('auWrap').contains(el) && (el.getAttribute('data-au') || el.getAttribute('data-au-l'))) auEntrada(el, true); });
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { auS: function(){ return auS; }, auCalcular: auCalcular, auEvolucao: auEvolucao, auNovoCalc: auNovoCalc, auPdfBytes: auPdfBytes, auResultado: auResultado });
})();
