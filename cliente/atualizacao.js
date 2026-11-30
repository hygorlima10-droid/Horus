/* ============================================================
   ATUALIZAÇÃO MONETÁRIA (menu: Atualização): cálculo de débito atualizado, no formato do demonstrativo do TJDFT, com PDF para juntar no processo.
   O motor (cliente/atualizacao-motor.js) faz as contas; os índices oficiais vêm do servidor (/api/indices-atualizacao: Banco Central e IBGE).
   Cada cálculo é salvo na coleção `calculos`, ligado ao processo e ao cliente, e pode ser refeito "até hoje" com um toque.
   Cenários: cumprimento de sentença, execução de título extrajudicial, ação monitória, honorários sucumbenciais e projeção de juros futuros.
   ============================================================ */
var auS = { itens: [], ok: false, carregando: false, erro: '', series: null, serieEm: '', serieErro: '', carregandoSeries: false, calc: null, view: 'lista', evol: false, sujo: false, msg: '' };
var AU_CENARIOS = [
  ['cumprimento', 'Cumprimento de sentença', 'Vale para sentença e acórdão: você informa os termos iniciais fixados na decisão. Multa e honorários do art. 523 opcionais.'],
  ['execucao', 'Execução de título extrajudicial', 'Juros e multa do contrato; honorários do art. 827 do CPC.'],
  ['monitoria', 'Ação monitória', 'Demonstrativo da inicial; honorários do art. 701 do CPC.'],
  ['honorarios', 'Honorários sucumbenciais (avulso)', 'Só os honorários: valor da causa atualizado, condenação, valor informado ou valor fixo.'],
  ['projecao', 'Projeção · juros futuros', 'Saldo mês a mês até uma data futura, com os meses sem índice marcados como projetados.']
];
var AU_PERFIS = [['lei14905', 'Lei 14.905/2024 (padrão)'], ['selic', 'Selic até 29/08/2024 e Lei 14.905 depois'], ['personalizado', 'Personalizado']];
function auCss(){
  if (qs('auCss')) return;
  var st = document.createElement('style'); st.id = 'auCss';
  st.textContent = '.au-wrap{max-width:980px;margin:0 auto;padding:4px 0 90px}.au-h{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:6px 0 10px}.au-h b{font-size:var(--t5,18px)}' +
    '.au-cen{display:block;width:100%;text-align:left;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:11px 14px;margin:0 0 8px;font:inherit;color:var(--ink);cursor:pointer}.au-cen b{display:block;font-size:var(--t3)}.au-cen small{color:var(--ink-soft);font-size:var(--t2)}.au-cen:hover{border-color:var(--accent)}' +
    '.au-sec{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin:0 0 10px}.au-sec>h3{margin:0 0 8px;font-size:var(--t1);letter-spacing:.07em;text-transform:uppercase;color:var(--accent)}' +
    '.au-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.au-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.au-f label{display:block;font-size:var(--t1);font-weight:700;color:var(--ink-soft);margin:6px 0 2px}' +
    '.au-f input,.au-f select{width:100%;box-sizing:border-box;min-height:38px;border:1px solid var(--border);border-radius:10px;padding:6px 9px;font:inherit;background:var(--bg,#fff);color:var(--ink)}' +
    '.au-lin{display:grid;grid-template-columns:minmax(120px,1.1fr) minmax(90px,1fr) minmax(0,1.4fr) 34px;gap:6px;align-items:center;margin:5px 0}.au-lin input{width:100%;box-sizing:border-box;min-height:36px;border:1px solid var(--border);border-radius:9px;padding:5px 8px;font:inherit;background:var(--bg,#fff);color:var(--ink)}' +
    '.au-x{min-height:34px;border:0;background:transparent;color:var(--urgente);font-size:18px;cursor:pointer}.au-seg{display:inline-flex;background:var(--surface-2,#eceae4);border-radius:99px;padding:3px;margin:2px 0 6px}.au-seg button{border:0;background:transparent;border-radius:99px;padding:5px 13px;font:inherit;font-weight:800;font-size:var(--t2);cursor:pointer;color:var(--ink)}.au-seg button.on{background:var(--ink);color:var(--bg,#fff)}' +
    '.au-ac{border:1px solid var(--border);border-radius:12px;padding:8px 10px;margin:6px 0}.au-ac>label{display:flex;align-items:center;gap:8px;font-weight:700}.au-ac>label input{width:auto;min-height:0}.au-nota{font-size:var(--t2);color:var(--ink-soft);margin:4px 0}' +
    '.au-res{background:#12172A;color:#fff;border-radius:16px;padding:13px 15px;margin:10px 0}.au-res .t{font-size:var(--t1);opacity:.7;text-transform:uppercase;letter-spacing:.05em}.au-res .v{font-size:28px;font-weight:800;margin:2px 0 8px}.au-res .l{display:flex;justify-content:space-between;gap:10px;font-size:var(--t2);padding:2px 0;opacity:.92}.au-res .l.n{color:#FFB4B4}.au-res .l.s{font-weight:800;opacity:1;border-top:1px solid rgba(255,255,255,.25);margin-top:3px;padding-top:5px}' +
    '.au-av{background:rgba(201,133,0,.14);border-radius:10px;padding:8px 10px;margin:6px 0;font-size:var(--t2)}.au-tb{width:100%;border-collapse:collapse;font-size:var(--t2)}.au-tb th{text-align:right;font-size:var(--t1);color:var(--ink-soft);padding:4px 5px;border-bottom:1px solid var(--border)}.au-tb th:first-child,.au-tb td:first-child{text-align:left}.au-tb td{text-align:right;padding:5px;border-bottom:1px solid var(--surface-2,#eee);font-variant-numeric:tabular-nums}.au-tb tr.pj td{color:var(--ink-soft);font-style:italic}' +
    '.au-it{display:flex;justify-content:space-between;align-items:center;gap:10px;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:10px 12px;margin:0 0 8px}.au-it b{display:block}.au-it small{color:var(--ink-soft);font-size:var(--t2)}.au-it .v{font-weight:800;white-space:nowrap}' +
    '.au-acts{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}@media (max-width:640px){.au-g3{grid-template-columns:repeat(2,minmax(0,1fr))}.au-lin{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 34px}.au-lin .d{grid-column:1/3;order:4}}';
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
    .catch(function(e){ auS.erro = e.message || 'Não consegui carregar os cálculos.'; auS.ok = true; }).then(function(){ auS.carregando = false; auAtualizar(); });
}
function auDoProcesso(num){ var d = String(num || '').replace(/\D/g, ''); return d ? auS.itens.filter(function(x){ return String(x.processo || '').replace(/\D/g, '') === d; }) : []; }
function auDoCliente(cid){ return cid ? auS.itens.filter(function(x){ return x.clienteId === cid; }) : []; }

/* ---------- o cálculo em edição ---------- */
function auNovoCalc(cenario, pre){
  pre = pre || {}; var hoje = todayISO();
  var c = { id: '', cenario: cenario, clienteId: pre.clienteId || '', processo: pre.processo || '', dataFinal: hoje, perfil: 'lei14905', indice: 'ipca', jurosPers: { tipo: 'taxalegal', taxa: '1' }, troca: null,
    termoCorrecao: { modo: 'cada', data: '' }, termoJuros: { modo: 'cada', data: '' }, projetar: false, modoParcelas: 'sucessivas', gerador: { data: '', valor: '', qtd: '3', periodo: 'mes', ate: false },
    principais: [], custas: [], abatimentos: [],
    acessorios: { multa523: { ativo: true, pct: '10' }, hon523: { ativo: true, pct: '10' }, multaContratual: { ativo: false, modo: 'pct', pct: '2', base: 'principal', valor: '', data: '' }, honSuc: { ativo: false, modo: 'pct', base: 'causa', pct: '10', valorBase: '', dataBase: '', transito: '', valor: '' } } };
  if (cenario === 'execucao'){ c.acessorios.multa523.ativo = false; }
  if (cenario === 'monitoria'){ c.acessorios.multa523.ativo = false; c.acessorios.hon523.pct = '5'; }
  if (cenario === 'honorarios'){ c.acessorios.multa523.ativo = false; c.acessorios.hon523.ativo = false; c.acessorios.honSuc.ativo = true; }
  if (cenario === 'projecao'){ c.projetar = true; c.dataFinal = auMais(hoje.slice(0, 7), 3) + '-' + hoje.slice(8, 10); if (c.dataFinal.slice(8) > '28') c.dataFinal = auUltimoDia(auMais(hoje.slice(0, 7), 3)); }
  return c;
}
function auSeriesObj(){ return auS.series || {}; }
function auResultado(){ var c = auS.calc; if (!c || !auS.series) return null; try{ return auCalcular(auLimpo(c), auS.series); }catch(e){ console.error('atualização', e); return null; } }
function auLimpo(c){
  var o = JSON.parse(JSON.stringify(c));
  if (o.troca && !(o.troca.data && o.troca.indice)) o.troca = null;
  return o;
}
function auNomeCenario(c){ return (AU_CENARIOS.filter(function(x){ return x[0] === c; })[0] || ['', 'Cálculo'])[1]; }
function auCliNome(id){ try{ var x = id ? clienteById(id) : null; return x ? x.nome : ''; }catch(e){ return ''; } }

/* ---------- aba: lista e novo cálculo ---------- */
function auTabAbrir(){ auCss(); auCarregarSeries(); auCarregarLista(); if (auS.view !== 'calc' && auS.view !== 'novo') auS.view = 'lista'; auRender(); }
function auAtualizar(){ try{ if (activeTab === 'atualizacao') auRender(); }catch(e){} try{ auRefazerSecoes(); }catch(e){} }
function auItemHtml(x){
  var r = x.resumo || {};
  return '<div class="au-it"><div style="min-width:0"><b>' + escapeHtml(x.titulo || 'Cálculo') + '</b><small>' + escapeHtml(auCliNome(x.clienteId) || '') + (x.processo ? ' · proc. ' + escapeHtml(x.processo) : '') + ' · até ' + escapeHtml(fmtData(r.dataFinal || x.dataFinal)) + '</small>' +
    '<div class="au-acts" style="margin:6px 0 0"><button type="button" class="btn btn-ghost" data-au-a="abrir" data-id="' + escapeHtml(x.id) + '">Abrir</button><button type="button" class="btn btn-primary" data-au-a="refazer" data-id="' + escapeHtml(x.id) + '">Refazer até hoje</button><button type="button" class="btn btn-ghost" data-au-a="apagar" data-id="' + escapeHtml(x.id) + '" aria-label="Apagar">Apagar</button></div></div>' +
    '<span class="v">' + auRs(r.total) + '</span></div>';
}
function auListaHtml(){
  var h = '<div class="au-h"><b>Atualização monetária</b><button type="button" class="btn btn-primary" data-au-a="novo">＋ Novo cálculo</button></div>' + auSerieAviso();
  if (auS.erro) h += '<div class="au-av">' + escapeHtml(auS.erro) + '</div>';
  if (!auS.ok) return h + '<div class="financeiro-vazio">Carregando…</div>';
  if (!auS.itens.length) return h + '<div class="financeiro-vazio">Nenhum cálculo salvo ainda. Toque em <b>Novo cálculo</b>: os índices são oficiais (Banco Central e IBGE) e o resultado sai em PDF para juntar no processo.</div>';
  return h + auS.itens.map(auItemHtml).join('');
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
  var g = c.gerador, h = '<div class="au-seg"><button type="button" class="' + (c.modoParcelas === 'sucessivas' ? 'on' : '') + '" data-au-a="set" data-p="modoParcelas" data-v="sucessivas">Sucessivas</button><button type="button" class="' + (c.modoParcelas === 'avulsas' ? 'on' : '') + '" data-au-a="set" data-p="modoParcelas" data-v="avulsas">Avulsas</button></div>';
  if (c.modoParcelas === 'sucessivas'){
    h += '<div class="au-g3">' + auCampo('1ª data', 'gerador.data', g.data, { tipo: 'date' }) + auCampo('Valor (R$)', 'gerador.valor', g.valor, { num: 1, m: 1 }) + (g.ate ? '<div class="au-f"><label>Quantidade</label><input type="text" value="até a data final" disabled></div>' : auCampo('Quantidade', 'gerador.qtd', g.qtd, { num: 1 })) + '</div>' +
      '<div class="au-g">' + auSel('A cada', 'gerador.periodo', g.periodo, [['mes', 'mês'], ['semana', 'semana'], ['ano', 'ano']]) + '<div class="au-f"><label>&nbsp;</label><label style="display:flex;gap:6px;align-items:center;font-weight:600"><input type="checkbox" style="width:auto;min-height:0" data-au="gerador.ate" data-t="b"' + (g.ate ? ' checked' : '') + '> Até a data final do cálculo</label></div></div>' +
      '<div class="au-acts"><button type="button" class="btn btn-primary" data-au-a="gerar">Gerar parcelas</button></div><div class="au-nota">As datas seguintes saem sozinhas (dia 31 vira o último dia dos meses curtos). Cada linha continua editável.</div>';
  }
  return h + auLinhas('principais', 'Adicionar parcela');
}
function auTermosHtml(c){
  var tc = c.termoCorrecao, tj = c.termoJuros, j = c.jurosPers;
  return '<div class="au-g">' + auSel('Correção desde', 'termoCorrecao.modo', tc.modo, [['cada', 'a data de cada valor'], ['unica', 'uma data única (da decisão)']]) + (tc.modo === 'unica' ? auCampo('Data', 'termoCorrecao.data', tc.data, { tipo: 'date' }) : '<div></div>') + '</div>' +
    '<div class="au-g">' + auSel('Juros desde', 'termoJuros.modo', tj.modo, [['cada', 'a data de cada valor'], ['unica', 'uma data única (citação, sentença…)']]) + (tj.modo === 'unica' ? auCampo('Data', 'termoJuros.data', tj.data, { tipo: 'date' }) : '<div></div>') + '</div>' +
    (c.perfil === 'personalizado' ? '<div class="au-g">' + auSel('Juros', 'jurosPers.tipo', j.tipo, [['taxalegal', 'Taxa legal (Selic − IPCA)'], ['legais', 'Juros legais (0,5% e 1% a.m.)'], ['fixo', 'Taxa fixa ao mês'], ['nenhum', 'Sem juros']]) + (j.tipo === 'fixo' ? auCampo('Taxa (% ao mês)', 'jurosPers.taxa', j.taxa, { num: 1 }) : '<div></div>') + '</div>' : '') +
    '<div class="au-g">' + auCampo('Trocar de índice em (opcional)', 'troca.data', c.troca && c.troca.data, { tipo: 'date' }) + auSel('Passa a valer', 'troca.indice', c.troca && c.troca.indice || '', [['', '—']].concat(AU_INDICES.filter(function(x){ return x[0] !== 'nenhum'; }))) + '</div>';
}
function auNotaPerfil(c){
  if (c.perfil === 'selic') return 'Até 29/08/2024: Selic acumulada como índice único (sem juros à parte); depois: o índice escolhido e a taxa legal.';
  if (c.perfil === 'personalizado') return 'Você escolhe o índice e os juros de todo o período.';
  return 'Taxa legal (Selic − IPCA, art. 406 do CC) desde 30/08/2024; antes, juros legais de 0,5% a.m. (até 10/01/2003) e 1% a.m. depois. Juros simples, pró-rata dia.';
}
function auCalcHtml(){
  var c = auS.calc, h = '<div class="au-h"><b>' + escapeHtml(auNomeCenario(c.cenario)) + '</b><button type="button" class="btn btn-ghost" data-au-a="lista">Voltar</button></div>' + auSerieAviso();
  var cli = (typeof clientes !== 'undefined' ? clientes : []).filter(function(x){ return !x.arquivado; }).sort(function(a, b){ return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
  var procs = []; try{ procs = Object.keys(prMapa().m); }catch(e){}
  h += '<div class="au-sec"><h3>Processo e cliente</h3><div class="au-g">' + '<div class="au-f"><label>Processo</label><input type="text" list="auProcs" data-au="processo" data-t="s" value="' + escapeHtml(c.processo) + '" placeholder="Número do processo" autocomplete="off"><datalist id="auProcs">' + procs.map(function(n){ return '<option value="' + escapeHtml(n) + '">'; }).join('') + '</datalist></div>' +
    auSel('Cliente', 'clienteId', c.clienteId, [['', '—']].concat(cli.map(function(x){ return [x.id, x.nome]; }))) + '</div></div>';
  h += '<div class="au-sec"><h3>Datas e índices</h3><div class="au-g3">' + auCampo('Atualizar até', 'dataFinal', c.dataFinal, { tipo: 'date' }) + auSel('Regra de juros', 'perfil', c.perfil, AU_PERFIS) + auSel('Índice de correção', 'indice', c.indice, AU_INDICES) + '</div><div class="au-acts" style="margin:2px 0"><button type="button" class="btn btn-ghost" data-au-a="hoje">Usar hoje</button></div><div class="au-nota">' + auNotaPerfil(c) + '</div>' +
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
function auSoResultado(){ var a = qs('auRes'), b = qs('auEvol'); if (a) a.innerHTML = auResHtml(); if (b) b.innerHTML = auS.evol ? auEvolHtml() : ''; }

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
  auSetCaminho(c, cam, v); auS.sujo = true;
  if (cam === 'troca.data' || cam === 'troca.indice'){ if (!c.troca) c.troca = {}; }
  if (t === 'b' || el.tagName === 'SELECT' || AU_ESTRUTURAIS[cam]) auRender(); else auSoResultado();
}
function auAcao(a, b){
  var c = auS.calc;
  if (a === 'novo'){ auS.view = 'novo'; auRender(); }
  else if (a === 'lista'){ auS.view = 'lista'; auS.calc = null; auS.msg = ''; auRender(); }
  else if (a === 'cenario'){ var pre = auS.pre || {}; auS.pre = null; auS.calc = auNovoCalc(b.getAttribute('data-v'), pre); auS.view = 'calc'; auS.evol = false; auS.sujo = false; auS.msg = ''; auCarregarSeries(); auRender(); }
  else if (a === 'abrir' || a === 'refazer'){ var x = auS.itens.filter(function(i){ return i.id === b.getAttribute('data-id'); })[0]; if (x) auAbrirCalc(x, a === 'refazer'); }
  else if (a === 'apagar'){ if (b.getAttribute('data-sure') !== '1'){ b.setAttribute('data-sure', '1'); b.textContent = 'Toque de novo'; return; } var id = b.getAttribute('data-id'); auApi('/api/db/calculos/' + encodeURIComponent(id), 'DELETE').then(function(){ auS.itens = auS.itens.filter(function(i){ return i.id !== id; }); auAtualizar(); toast('Cálculo apagado.'); }).catch(function(e){ toast(e.message || 'Não consegui apagar.'); }); }
  else if (a === 'reindices'){ auS.serieErro = ''; auS.series = null; auCarregarSeries(true); auRender(); }
  else if (!c) return;
  else if (a === 'hoje'){ c.dataFinal = todayISO(); auS.sujo = true; auRender(); }
  else if (a === 'set'){ auSetCaminho(c, b.getAttribute('data-p'), b.getAttribute('data-v')); auS.sujo = true; auRender(); }
  else if (a === 'add'){ var l = b.getAttribute('data-l'); (c[l] = c[l] || []).push({ data: '', valor: '', desc: '' }); auS.sujo = true; auRender(); }
  else if (a === 'del'){ var ll = b.getAttribute('data-l'); c[ll].splice(Number(b.getAttribute('data-i')), 1); auS.sujo = true; auRender(); }
  else if (a === 'gerar'){
    var g = c.gerador; if (!g.data || !auNum(g.valor)){ toast('Informe a 1ª data e o valor.'); return; }
    c.principais = auGerarParcelas({ data: g.data, valor: g.valor, qtd: g.qtd, periodo: g.periodo, ate: g.ate ? c.dataFinal : null }); auS.sujo = true; auRender();
    toast(c.principais.length + (c.principais.length === 1 ? ' parcela gerada.' : ' parcelas geradas.'));
  }
  else if (a === 'evol'){ auS.evol = !auS.evol; auRender(); }
  else if (a === 'salvar') auSalvar(false);
  else if (a === 'pdf') auGerarPdf(false);
  else if (a === 'compartilhar') auGerarPdf(true);
}
function auAbrirCalc(x, hoje){
  auS.calc = JSON.parse(JSON.stringify(x)); delete auS.calc.resumo; if (hoje){ auS.calc.dataFinal = todayISO(); auS.sujo = true; } else auS.sujo = false;
  auS.view = 'calc'; auS.evol = false; auS.msg = ''; try{ if (activeTab !== 'atualizacao') setActiveTab('atualizacao'); }catch(e){} auCarregarSeries(); auRender();
  if (hoje) toast('Cálculo refeito até hoje. Salve para guardar a nova versão.');
}
/* atalho das fichas: abre o "Novo cálculo" já ligado ao cliente e/ou ao processo */
function auAbrirPara(pre){ auS.pre = pre || {}; auS.view = 'novo'; auS.calc = null; try{ fecharPerfil(); }catch(e){} try{ fecharModal(); }catch(e){} try{ qs('overlayPr').classList.remove('show'); }catch(e){} setActiveTab('atualizacao'); }

/* ---------- salvar ---------- */
function auSalvar(silencioso){
  var c = auS.calc; if (!c) return Promise.resolve();
  var r = auResultado(); if (!r){ toast('Preencha o cálculo antes de salvar.'); return Promise.resolve(); }
  var corpo = JSON.parse(JSON.stringify(c)); delete corpo.id;
  corpo.titulo = auNomeCenario(c.cenario) + (auCliNome(c.clienteId) ? ' · ' + auCliNome(c.clienteId) : '') + (c.processo ? ' · ' + c.processo : '');
  corpo.resumo = { total: r.agrupamento.totalCalculo, montante: r.agrupamento.montanteCredor, honorarios: r.agrupamento.totalHonorarios, dataFinal: c.dataFinal };
  corpo.atualizadoEm = new Date().toISOString(); if (!corpo.criadoEm) corpo.criadoEm = corpo.atualizadoEm;
  var p = c.id ? auApi('/api/db/calculos/' + encodeURIComponent(c.id), 'PUT', corpo).then(function(){ return c.id; }) : auApi('/api/db/calculos', 'POST', corpo).then(function(j){ return j.id; });
  return p.then(function(id){ c.id = id; corpo.id = id; var i = auS.itens.map(function(x){ return x.id; }).indexOf(id); if (i >= 0) auS.itens[i] = corpo; else auS.itens.unshift(corpo); auS.sujo = false; auS.msg = 'Salvo às ' + new Date().toTimeString().slice(0, 5) + '. Fica na ficha do processo e do cliente.'; var m = qs('auMsg'); if (m) m.textContent = auS.msg; if (!silencioso) toast('Cálculo salvo.'); auRefazerSecoes(); })
    .catch(function(e){ toast(e.message || 'Não consegui salvar.'); });
}

/* ---------- PDF ---------- */
function auPdfBytes(c, r, ev){
  var d = pdfCriar({ titulo: 'Demonstrativo de débito atualizado', autor: 'Horus' }), M = 36, L = PDF_L - M, y = 0, pagina = 0, tam = 8;
  var nova = function(){ d.nova(); pagina++; y = 44; };
  var chk = function(h){ if (y + h > PDF_A - 52) nova(); };
  var tx = function(x, s, op){ return d.texto(x, y, s, op); };
  nova();
  d.texto(PDF_L / 2, y, 'DEMONSTRATIVO DE DÉBITO ATUALIZADO', { tam: 14, neg: true, alinha: 'c' }); y += 16;
  var cab = auNomeCenario(c.cenario) + (c.processo ? ' · Proc. ' + c.processo : '') + (auCliNome(c.clienteId) ? ' · ' + auCliNome(c.clienteId) : '') + ' · cálculo em ' + fmtData(todayISO());
  d.texto(PDF_L / 2, y, cab, { tam: 8.5, alinha: 'c', cor: [0.3, 0.3, 0.3] }); y += 16;
  var perfilTxt = c.perfil === 'selic' ? 'Selic acumulada até 29/08/2024; depois, taxa legal (Lei 14.905/2024)' : (c.perfil === 'personalizado' ? 'Regra personalizada: ' + ({ taxalegal: 'taxa legal', legais: 'juros legais', fixo: 'taxa fixa de ' + (c.jurosPers.taxa || 0) + '% a.m.', nenhum: 'sem juros' }[c.jurosPers.tipo] || '') : 'Taxa legal (Lei 14.905/2024, art. 406 do CC) desde 30/08/2024; antes, juros legais de 0,5% e 1% a.m.');
  var idxNome = (AU_INDICES.filter(function(x){ return x[0] === c.indice; })[0] || ['', c.indice])[1];
  var cx = [M, M + 150, M + 340], bw = [145, 185, L - M - 340 + 0];
  d.ret(M, y - 8, L - M, 46, { borda: [0.7, 0.7, 0.7] });
  d.texto(cx[0] + 4, y + 2, 'Moeda', { neg: true, tam: 8.5 }); d.texto(cx[0] + 4, y + 13, 'Real (R$), de 01/07/1994 a ' + fmtData(c.dataFinal), { tam: 7.5 });
  d.texto(cx[1] + 4, y + 2, 'Atualização monetária' + (r.indiceAte ? ' até ' + auMes(r.indiceAte) : ''), { neg: true, tam: 8.5 }); d.texto(cx[1] + 4, y + 13, 'Data final do cálculo: ' + fmtData(c.dataFinal), { tam: 7.5 }); d.texto(cx[1] + 4, y + 23, 'Índice: ' + idxNome + (c.troca && c.troca.data ? ' (troca em ' + fmtData(c.troca.data) + ')' : ''), { tam: 7.5 });
  d.texto(cx[2] + 4, y + 2, 'Juros', { neg: true, tam: 8.5 });
  var jl = d.largura(perfilTxt, 7.5), jw = L - cx[2] - 8, palavras = perfilTxt.split(' '), lin = '', yy = y + 13;
  palavras.forEach(function(p){ if (d.largura(lin + ' ' + p, 7.5) > jw){ d.texto(cx[2] + 4, yy, lin, { tam: 7.5 }); yy += 9; lin = p; } else lin = lin ? lin + ' ' + p : p; }); if (lin) d.texto(cx[2] + 4, yy, lin, { tam: 7.5 });
  var termo = (c.termoCorrecao.modo === 'unica' && c.termoCorrecao.data ? 'Correção desde ' + fmtData(c.termoCorrecao.data) : 'Correção desde a data de cada valor') + ' · ' + (c.termoJuros.modo === 'unica' && c.termoJuros.data ? 'juros desde ' + fmtData(c.termoJuros.data) : 'juros desde a data de cada valor');
  y += 50; d.texto(M, y, termo + '. Juros simples, pró-rata dia.', { tam: 7.5, cor: [0.3, 0.3, 0.3] }); y += 14;
  /* tabela genérica: cols = [{ t, w, al, v(linha) }]; as linhas "total" saem em negrito com filete */
  var tabela = function(titulo, cols, linhas){
    chk(40); d.texto(M, y, titulo.toUpperCase(), { neg: true, tam: 8.5 }); y += 4; d.linha(M, y, L, y, { larg: 0.8 }); y += 11;
    var cab2 = function(){ var x = M; cols.forEach(function(k){ d.texto(k.al === 'd' ? x + k.w - 3 : x + 3, y, k.t, { neg: true, tam: 7, alinha: k.al === 'd' ? 'd' : 'e' }); x += k.w; }); y += 4; d.linha(M, y, L, y, { larg: 0.6 }); y += 10; };
    cab2();
    linhas.forEach(function(l){
      if (y + 14 > PDF_A - 52){ nova(); cab2(); }
      var x = M; if (l.tot) d.linha(M, y - 8, L, y - 8, { larg: 0.6 });
      cols.forEach(function(k){ var s = k.v(l); d.texto(k.al === 'd' ? x + k.w - 3 : x + 3, y, s == null ? '' : String(s), { tam: 7.5, neg: !!l.tot, alinha: k.al === 'd' ? 'd' : 'e' }); x += k.w; });
      y += 11;
    });
    y += 8;
  };
  var W = L - M;
  if (r.principais.length){
    var cw = [52, 66, 46, 62, 66, 48, 62, 0]; cw[7] = W - cw.slice(0, 7).reduce(function(a, b){ return a + b; }, 0);
    tabela('Demonstrativo dos valores principais', [{ t: 'Data', w: cw[0], v: function(l){ return l.tot ? 'Total (A)' : fmtData(l.data); } }, { t: 'Valor', w: cw[1], al: 'd', v: function(l){ return auFm(l.valor); } }, { t: 'Fator', w: cw[2], al: 'd', v: function(l){ return l.tot ? '' : auPct(l.fatorPct); } }, { t: 'Atualização', w: cw[3], al: 'd', v: function(l){ return auFm(l.atualizacao); } },
      { t: 'Atualizado', w: cw[4], al: 'd', v: function(l){ return auFm(l.atualizado); } }, { t: '% juros', w: cw[5], al: 'd', v: function(l){ return l.tot ? '' : auPct(l.jurosPct); } }, { t: 'Juros', w: cw[6], al: 'd', v: function(l){ return auFm(l.juros); } }, { t: 'Total', w: cw[7], al: 'd', v: function(l){ return auFm(l.total); } }],
      r.principais.concat([{ tot: true, valor: r.A.valor, atualizacao: r.A.atualizacao, atualizado: r.A.atualizado, juros: r.A.juros, total: r.A.total }]));
  }
  if (r.abatimentos.length){
    var aw = [60, 80, 60, 90]; aw.push(W - aw.reduce(function(a, b){ return a + b; }, 0));
    tabela('Demonstrativo dos abatimentos', [{ t: 'Data', w: aw[0], v: function(l){ return l.tot ? 'Total (D)' : fmtData(l.data); } }, { t: 'Valor pago', w: aw[1], al: 'd', v: function(l){ return auFm(l.valor); } }, { t: 'Fator', w: aw[2], al: 'd', v: function(l){ return l.tot ? '' : auPct(l.fatorPct); } }, { t: 'Atualização', w: aw[3], al: 'd', v: function(l){ return auFm(l.atualizacao); } }, { t: 'Atualizado', w: aw[4], al: 'd', v: function(l){ return auFm(l.atualizado); } }],
      r.abatimentos.concat([{ tot: true, valor: r.D.valor, atualizacao: r.D.atualizacao, atualizado: r.D.atualizado }]));
  }
  if (r.acessorios.length){
    var wb = 78, wp = 40, wt = 78, wd = W - wb - wp - wt;
    tabela('Demonstrativo dos valores acessórios', [{ t: 'Descrição', w: wd, v: function(l){ return l.desc; } }, { t: 'Base de cálculo', w: wb, al: 'd', v: function(l){ return l.base != null ? auFm(l.base) : ''; } }, { t: '%', w: wp, al: 'd', v: function(l){ return l.pct != null ? auPct(l.pct, 2) : ''; } }, { t: 'Total', w: wt, al: 'd', v: function(l){ return auFm(l.total); } }], r.acessorios);
  }
  if (r.custas.length){
    var kw = [56, 0, 70, 56, 70, 0]; kw[1] = 120; kw[5] = W - kw.slice(0, 5).reduce(function(a, b){ return a + b; }, 0);
    tabela('Demonstrativo dos valores de custas e despesas', [{ t: 'Data', w: kw[0], v: function(l){ return l.tot ? 'Total' : fmtData(l.data); } }, { t: 'Descrição', w: kw[1], v: function(l){ return l.desc || (l.tot ? '' : 'Custas/despesa'); } }, { t: 'Valor', w: kw[2], al: 'd', v: function(l){ return auFm(l.valor); } }, { t: 'Fator', w: kw[3], al: 'd', v: function(l){ return l.tot ? '' : auPct(l.fatorPct); } }, { t: 'Atualização', w: kw[4], al: 'd', v: function(l){ return auFm(l.atualizacao); } }, { t: 'Atualizado', w: kw[5], al: 'd', v: function(l){ return auFm(l.atualizado); } }],
      r.custas.concat([{ tot: true, valor: r.C.valor, atualizacao: r.C.atualizacao, atualizado: r.C.atualizado }]));
  }
  var g = r.agrupamento, ag = [];
  if (r.principais.length || r.abatimentos.length) ag.push(['Principal atualizado, com juros (A)' + (r.abatimentos.length ? ' − abatimentos (D)' : ''), auFm(r.base523)]);
  r.acessorios.forEach(function(x){ if (x.tipo !== 'hon523' && x.tipo !== 'honSuc') ag.push([x.desc, auFm(x.total)]); });
  if (r.custas.length) ag.push(['Custas e despesas atualizadas', auFm(r.C.atualizado)]);
  ag.push(['MONTANTE EM FAVOR DO(S) CREDOR(A)(ES)', auFm(g.montanteCredor), 1]);
  r.acessorios.forEach(function(x){ if (x.tipo === 'hon523' || x.tipo === 'honSuc') ag.push([x.desc, auFm(x.total)]); });
  ag.push(['TOTAL DOS HONORÁRIOS ADVOCATÍCIOS', auFm(g.totalHonorarios), 1]);
  chk(24 + ag.length * 12); d.texto(M, y, 'AGRUPAMENTO DOS VALORES APURADOS', { neg: true, tam: 8.5 }); y += 4; d.linha(M, y, L, y, { larg: 0.8 }); y += 11;
  ag.forEach(function(l){ d.texto(M + 3, y, l[0], { tam: 8, neg: !!l[2] }); d.texto(L - 3, y, l[1], { tam: 8, neg: !!l[2], alinha: 'd' }); y += 12; });
  y += 2; d.linha(M, y - 6, L, y - 6, { larg: 1 }); d.texto(M + 3, y + 6, 'TOTAL DO CÁLCULO', { neg: true, tam: 10 }); d.texto(L - 3, y + 6, auRs(g.totalCalculo), { neg: true, tam: 10, alinha: 'd' }); y += 22;
  /* evolução do saldo, numa folha à parte */
  if (ev && ev.length){
    nova(); d.texto(M, y, 'EVOLUÇÃO DO SALDO', { neg: true, tam: 10 }); y += 4; d.linha(M, y, L, y, { larg: 0.8 }); y += 12;
    d.texto(M, y, 'Saldo = principais atualizados + juros − abatimentos atualizados, ao fim de cada mês (base da multa e dos honorários do art. 523).', { tam: 7.5, cor: [0.3, 0.3, 0.3] }); y += 10;
    var mn = Math.min.apply(null, ev.map(function(x){ return x.saldo; })), mx = Math.max.apply(null, ev.map(function(x){ return x.saldo; })), rg = (mx - mn) || 1, gx = M, gw = W, gy = y + 4, gh = 90;
    d.ret(gx, gy, gw, gh, { borda: [0.8, 0.8, 0.8] });
    d.polilinha(ev.map(function(x, i){ return [gx + 6 + i * (gw - 12) / Math.max(1, ev.length - 1), gy + gh - 8 - (x.saldo - mn) * (gh - 16) / rg]; }), { cor: [0.72, 0.47, 0.1], larg: 1.6 });
    d.texto(gx + 4, gy + gh + 9, auMes(ev[0].mes), { tam: 7 }); d.texto(gx + gw - 4, gy + gh + 9, auMes(ev[ev.length - 1].mes), { tam: 7, alinha: 'd' }); y = gy + gh + 22;
    var ew = [70, 80, 78, 78, 90]; ew.push(W - ew.reduce(function(a, b){ return a + b; }, 0));
    tabela('Saldo mês a mês', [{ t: 'Mês', w: ew[0], v: function(l){ return auMes(l.mes) + (l.projetado ? ' (proj.)' : ''); } }, { t: 'Principal', w: ew[1], al: 'd', v: function(l){ return auFm(l.historico); } }, { t: 'Correção', w: ew[2], al: 'd', v: function(l){ return auFm(l.correcao); } }, { t: 'Juros', w: ew[3], al: 'd', v: function(l){ return auFm(l.juros); } }, { t: 'Abatimentos', w: ew[4], al: 'd', v: function(l){ return l.abatimentos ? '-' + auFm(l.abatimentos) : '-'; } }, { t: 'Saldo', w: ew[5], al: 'd', v: function(l){ return auFm(l.saldo); } }], ev);
  }
  var src = 'Índices: Banco Central do Brasil (SGS) e IBGE' + (auS.serieEm ? ', consultados em ' + fmtData(String(auS.serieEm).slice(0, 10)) : '') + '. Correção do mês da data até o último mês publicado; juros simples, pró-rata dia.';
  chk(30); d.texto(M, y, src, { tam: 7, cor: [0.3, 0.3, 0.3] }); y += 9; d.texto(M, y, 'Memória de cálculo conforme o método do demonstrativo do TJDFT. Conferir com a decisão antes de juntar ao processo.', { tam: 7, cor: [0.3, 0.3, 0.3] });
  var n = d.paginas(), i; for (i = 1; i <= n; i++){ d.ir(i); d.linha(M, PDF_A - 34, L, PDF_A - 34, { larg: 0.4, cor: [0.6, 0.6, 0.6] }); d.texto(M, PDF_A - 24, 'Gerado pelo Horus', { tam: 7, cor: [0.4, 0.4, 0.4] }); d.texto(L, PDF_A - 24, 'Página ' + i + '/' + n, { tam: 7, cor: [0.4, 0.4, 0.4], alinha: 'd' }); }
  return d.bytes();
}
function auNomeArquivo(c){ var base = 'Atualizacao-' + (String(c.processo || '').replace(/\D/g, '') || (auCliNome(c.clienteId) || 'calculo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-')) + '-' + String(c.dataFinal || '').replace(/-/g, ''); return base + '.pdf'; }
function auGerarPdf(compartilhar){
  var c = auS.calc, r = auResultado(); if (!r || !auS.series){ toast('Preencha o cálculo antes de gerar o PDF.'); return; }
  var ev = []; try{ ev = auEvolucao(auLimpo(c), auS.series); }catch(e){}
  var bytes; try{ bytes = auPdfBytes(c, r, ev); }catch(e){ console.error('pdf', e); toast('Não consegui gerar o PDF.'); return; }
  var blob = new Blob([bytes], { type: 'application/pdf' }), nome = auNomeArquivo(c);
  auS.ultimoPdf = { nome: nome, bytes: bytes.length };
  try{ if (compartilhar && navigator.canShare && navigator.share){ var f = new File([blob], nome, { type: 'application/pdf' }); if (navigator.canShare({ files: [f] })){ navigator.share({ files: [f], title: nome }).catch(function(){}); return; } } }catch(e){}
  var url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = nome; a.rel = 'noopener'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 30000); toast('PDF gerado: ' + nome);
}

/* ---------- blocos nas fichas do cliente e do processo ---------- */
function auSecaoHtml(chave, lista, pre){
  if (!auPode()) return '';
  var linhas = lista.map(function(x){ var r = x.resumo || {}; return '<div class="cli-item"><div class="t"><span>' + escapeHtml(x.titulo || 'Cálculo') + '</span><span>' + auRs(r.total) + '</span></div><div class="s">até ' + escapeHtml(fmtData(r.dataFinal || x.dataFinal)) + ' · <button type="button" class="btn-text" data-aut="abrir" data-id="' + escapeHtml(x.id) + '">Abrir</button> · <button type="button" class="btn-text" data-aut="refazer" data-id="' + escapeHtml(x.id) + '">Refazer até hoje</button></div></div>'; }).join('');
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
  document.addEventListener('input', function(e){ var el = e.target; if (el && el.closest && qs('auWrap') && qs('auWrap').contains(el) && (el.getAttribute('data-au') || el.getAttribute('data-au-l')) && el.type !== 'checkbox' && el.tagName !== 'SELECT') auEntrada(el, false); });
  document.addEventListener('change', function(e){ var el = e.target; if (el && el.closest && qs('auWrap') && qs('auWrap').contains(el) && (el.getAttribute('data-au') || el.getAttribute('data-au-l'))) auEntrada(el, true); });
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { auS: function(){ return auS; }, auCalcular: auCalcular, auEvolucao: auEvolucao, auNovoCalc: auNovoCalc, auPdfBytes: auPdfBytes, auResultado: auResultado });
})();
