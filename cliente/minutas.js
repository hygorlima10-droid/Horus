/* Gerar minuta: a FICHA DA MINUTA (folha aberta pelos atalhos de todos os lugares e pela aba Minutas): procuração, procuração para vistas, declaração de hipossuficiência e
   contrato de honorários em PDF. A folha junta o que já está cadastrado (ficha do cliente, perfil dos advogados e dados do escritório; ver cliente/qualificacao.js, qlMontarMinuta)
   e pede só o que muda a cada minuta (cidade e data, autos, ação, honorários…). O PDF é gerado no servidor (POST /api/minutas/pdf, ver src/minutas.js) e abre numa folha com
   "Abrir" e "Baixar". Cada minuta gerada (ou salva como rascunho) fica guardada na coleção `minutas` e aparece na aba Minutas (cliente/minutas-aba.js), de onde se reabre a ficha.
   TODOS os atalhos "Gerar minuta" (aba Minutas, perfil do cliente, ficha do atendimento, ficha do processo) chamam mnNova(contexto): levam à aba Minutas e abrem esta ficha com o
   cliente, o processo e o atendimento já preenchidos. Sem cliente (ou com cliente novo), a ficha começa escolhendo o cliente ou cadastrando um agora. Só proprietário e advogados usam. */
var mnS = { cid: '', modelo: 'procuracao', outros: [], assinam: {}, advs: [], titular: '', canais: [], f: {}, firma: null, perfis: {}, ativos: null, ok: false, gerando: false, resultado: null, erro: '', busca: '', cbusca: '', docId: '', ctx: {}, doc: null, padrao: true };

function mnPode(){ try{ return typeof ppCap === 'function' ? ppCap('minutas.ver') : true; }catch(e){ return false; } }   /* quem tem a caixa Minutas (o familiar não) */
function mnBotaoPerfil(){ return mnPode() ? '<button type="button" class="btn btn-ghost" data-pf="minuta">Gerar minuta</button>' : ''; }
function mnHoje(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function mnCliente(){ return mnS.cid ? clienteById(mnS.cid) : null; }

function mnCarregar(){
  return Promise.all([pbApi('/api/minutas/perfis'), pbApi('/api/minutas/ativos').catch(function(){ return null; })]).then(function(r){   /* perfis: sem a imagem da assinatura, para todos da equipe */
    mnS.firma = r[0].firma || null; mnS.perfis = r[0].perfis || {};
    mnS.ativos = r[1]; mnS.ok = true;
    if (mnS.padrao){   /* padrões (minuta nova): advogados completos marcados; WhatsApp de quem tem; titular se só um tiver sociedade */
      var ps = mnPerfisLista();
      mnS.advs = ps.filter(function(p){ return qlAdvFaltando(p, mnS.firma).filter(function(x){ return x !== 'assinatura'; }).length === 0; }).map(function(p){ return p._id; });
      mnS.canais = ps.filter(function(p){ return qlTitulo(p.whatsapp); }).map(function(p){ return p._id; });
      var comSoc = ps.filter(function(p){ return p.sociedade && qlTitulo(p.sociedade.nome); }); if (comSoc.length === 1){ mnS.titular = comSoc[0]._id; mnS.titulares = [comSoc[0]._id]; }
    }
    if (!mnS.f.local && mnS.firma && mnS.firma.local) mnS.f.local = mnS.firma.local;
    mnDesenhar();
  }).catch(function(e){ qs('overlayMnC').innerHTML = '<div class="pb-aviso">Não consegui abrir: ' + escapeHtml(e.message) + '</div>'; });
}
function mnPerfisLista(){ return Object.keys(mnS.perfis).map(function(k){ return Object.assign({ _id: k }, mnS.perfis[k]); }).sort(function(a, b){ return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); }); }
function mnProcessosDoCliente(){ try{ return auProcsDoCliente(mnS.cid).map(function(r){ return r.numero; }); }catch(e){ return []; } }
/* clientes ligados a um processo (pelo cadastro de processos) */
function mnClientesDoProcesso(num){ try{ var r = auAcharProc(num)[0]; return r ? prClienteIds(r).filter(function(i){ return !!clienteById(i); }) : []; }catch(e){ return []; } }

/* o ponto de entrada único: ctx = { cid, processo, atendimentoId, modelo, doc } */
function mnNova(ctx){
  ctx = ctx || {}; if (!mnPode()) return;
  try{ if (typeof fecharPerfil === 'function') fecharPerfil(); }catch(e){}
  ['overlayPr', 'overlayAt', 'overlayClienteEdit'].forEach(function(id){ var o = qs(id); if (o) o.classList.remove('show'); });
  try{ if (activeTab !== 'minutas') setActiveTab('minutas'); }catch(e){}
  var doc = ctx.doc || null, proc = doc ? (doc.processo || '') : (ctx.processo || ''), cid = doc ? doc.cid : (ctx.cid || '');
  var caso = (!doc && ctx.casoId) ? casos.filter(function(x){ return x.id === ctx.casoId; })[0] : null;   /* vindo de uma Inicial: cliente, ação e honorários já vêm dela */
  if (caso){ cid = cid || (caso.clienteIds || [])[0] || ''; proc = proc || caso.numeroProcesso || ''; }
  if (!cid && proc){ var ids = mnClientesDoProcesso(proc); if (ids.length) cid = ids[0]; }
  var c = cid ? clienteById(cid) : null;
  mnS = { cid: c ? cid : '', modelo: doc ? doc.modelo : (ctx.modelo || 'procuracao'), outros: doc ? (doc.outros || []).filter(function(i){ return !!clienteById(i); }) : [], assinam: doc ? JSON.parse(JSON.stringify(doc.assinam || {})) : {},
    advs: doc ? (doc.advs || []).slice() : [], subs: doc ? (doc.subs || []).slice() : [], titular: doc ? (doc.titular || '') : '', titulares: doc ? (doc.titulares && doc.titulares.length ? doc.titulares.slice() : (doc.titular ? [doc.titular] : [])) : [], canais: doc ? (doc.canais || []).slice() : [],
    f: doc ? JSON.parse(JSON.stringify(doc.f || {})) : { data: mnHoje(), endereco: c ? qlEnderecoLinha(c.qual || {}) : '', pagamento: 'boleto', parcelas: '1', modalidade: 'fixo', prazo: '10', forma: 'pix', reserva: 'com', notSexo: 'M' },
    firma: null, perfis: {}, ativos: null, ok: false, gerando: false, resultado: null, erro: '', busca: '', cbusca: '', docId: doc ? doc.id : '', ctx: { processo: proc, atendimentoId: doc ? (doc.atendimentoId || '') : (ctx.atendimentoId || ''), casoId: doc ? (doc.casoId || '') : (caso ? caso.id : ''), acordoId: doc ? (doc.acordoId || '') : (ctx.acordoId || '') }, doc: doc, padrao: !doc };
  if (caso) mnPreencherDeCaso(caso);
  if (!doc && ctx.f) Object.keys(ctx.f).forEach(function(k){ if (ctx.f[k] != null && ctx.f[k] !== '') mnS.f[k] = ctx.f[k]; });   /* valores já conhecidos (ex.: recibo de uma parcela paga) */
  if (!doc && c && proc){   /* vindo de um processo: os outros clientes dele entram como outras partes e o número vai para os autos */
    mnS.outros = mnClientesDoProcesso(proc).filter(function(i){ return i !== mnS.cid; }).slice(0, 3); mnS.f.autos = proc;
  }
  var ov = sgMontar('overlayMn', 'Gerar minuta'); ov.querySelector('h2').textContent = doc ? 'Minuta' : 'Nova minuta';
  if (!ov.getAttribute('data-mn')){
    ov.setAttribute('data-mn', '1');
    ov.addEventListener('click', mnClique);
    ov.addEventListener('input', function(e){
      var t = e.target; if (!t || !t.getAttribute) return;
      var k = t.getAttribute('data-mnf'); if (k){ mnS.f[k] = t.value; mnPendencias(); return; }
      var kc = t.getAttribute('data-acf'); if (kc){ if (t.type !== 'checkbox' && t.tagName !== 'SELECT'){ acSetPath(kc, t.value); mnPendencias(); } return; }   /* termo de acordo (cliente/acordo-ficha.js) */
      if (t.id === 'mn_busca'){ mnS.busca = t.value; var l = qs('mn_buscalista'); if (l) l.innerHTML = mnSugestoesHtml(); }
      if (t.id === 'mn_cbusca'){ mnS.cbusca = t.value; var l2 = qs('mn_clista'); if (l2) l2.innerHTML = mnClientesHtml(); }
    });
    ov.addEventListener('change', function(e){
      var t = e.target; if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-acf') || t.getAttribute('data-acv')){ acMudou(t); return; }   /* termo de acordo */
      var a = t.getAttribute('data-mna');
      if (a === 'adv'){ var i = mnS.advs.indexOf(t.value); if (t.checked && i < 0) mnS.advs.push(t.value); if (!t.checked && i >= 0) mnS.advs.splice(i, 1); mnPendencias(); }
      else if (a === 'sub'){ var k2 = mnS.subs.indexOf(t.value); if (t.checked && k2 < 0) mnS.subs.push(t.value); if (!t.checked && k2 >= 0) mnS.subs.splice(k2, 1); mnPendencias(); }
      else if (a === 'canal'){ var j = mnS.canais.indexOf(t.value); if (t.checked && j < 0) mnS.canais.push(t.value); if (!t.checked && j >= 0) mnS.canais.splice(j, 1); mnPendencias(); }
      else if (a === 'titular'){
        if (mnS.modelo === 'contrato'){ var k3 = mnS.titulares.indexOf(t.value); if (t.checked && k3 < 0) mnS.titulares.push(t.value); if (!t.checked && k3 >= 0) mnS.titulares.splice(k3, 1); mnS.titular = mnS.titulares[0] || ''; if (mnS.f.pagamento === 'pix') mnDesenhar(); else mnPendencias(); }   /* contrato: um ou mais advogados contratados */
        else { mnS.titular = t.value; mnPendencias(); }
      }
      else if (a === 'rep'){ var cid2 = t.getAttribute('data-cid'), cl = clienteById(cid2), sel = mnAssinam(cl), n = parseInt(t.value, 10), pos = sel.indexOf(n); if (t.checked && pos < 0) sel.push(n); if (!t.checked && pos >= 0) sel.splice(pos, 1); sel.sort(function(x, y){ return x - y; }); mnS.assinam[cid2] = sel; mnPendencias(); }
      else if (t.getAttribute('data-mnf') === 'pagamento'){ mnS.f.pagamento = t.value; mnDesenhar(); }
      else if (t.getAttribute('data-mnf') === 'modalidade'){ mnS.f.modalidade = t.value; mnS.f.bloqueioHon = ''; mnS.erro = ''; mnDesenhar(); }
      else if (t.getAttribute('data-mnf') === 'dAcordoTipo' || t.getAttribute('data-mnf') === 'dAcaoTipo'){ mnS.f[t.getAttribute('data-mnf')] = t.value; mnPendencias(); }
      else if (t.getAttribute('data-mnf') === 'acao' && !mnS.f.objetoResumo && t.value.trim()){ mnS.f.objetoResumo = 'propositura e acompanhamento de ' + t.value.trim(); var o = qs('mn_objeto'); if (o) o.value = mnS.f.objetoResumo; mnPendencias(); }
    });
  }
  ov.classList.add('show'); qs('overlayMnC').innerHTML = '<div class="saldo-data">Carregando…</div>'; mnCarregar();
  try{ if (typeof mnCarregarDocs === 'function') mnCarregarDocs(); }catch(e){}
}
function mnAbrir(cid){ mnNova({ cid: cid }); }   /* nome antigo, mantido */

/* abre o cadastro do cliente POR CIMA da folha (as duas têm o mesmo nível: a mais nova ficaria na frente): a folha se esconde e volta quando o cadastro fecha */
/* os dados da Inicial entram na minuta: outras partes, ação (objeto), foro dos autos e os honorários (valor, parcelas, primeiro vencimento) */
function mnDinheiroTxt(v){ return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function mnPctTxt(v){ return String(Number(v) || 0).replace('.', ','); }
function mnPreencherDeCaso(caso){
  mnS.outros = (caso.clienteIds || []).filter(function(i){ return i !== mnS.cid && !!clienteById(i); }).slice(0, 3);
  var f = mnS.f; f.acao = caso.nomeAcao || ''; if (f.acao) f.objetoResumo = 'propositura e acompanhamento de ' + f.acao;
  if (caso.numeroProcesso) f.autos = caso.numeroProcesso;
  var m = caso.modalidadeHonorario || 'fixo'; f.bloqueioHon = '';
  if (m === 'sem_honorarios' || m === 'aguardando_murilo'){ f.bloqueioHon = m; f.modalidade = 'fixo'; return; }   /* sem honorários não há contrato; a confirmar, também não */
  f.modalidade = m;
  if (m === 'fixo' || m === 'fixo_exito'){
    if (caso.formaPagamento === 'parcelado' && caso.parcelas && caso.parcelas.length){
      f.total = mnDinheiroTxt(caso.parcelas.reduce(function(t, p){ return t + (Number(p.valor) || 0); }, 0)); f.parcelas = String(caso.parcelas.length); f.primeiroVencimento = caso.parcelas[0].data || '';
    } else if (caso.formaPagamento === 'avista' && Number(caso.valorHonorarios) > 0){
      f.total = mnDinheiroTxt(caso.valorHonorarios); f.parcelas = '1'; f.primeiroVencimento = (caso.avista && caso.avista.data) || '';
    }
  }
  if (m === 'fixo_exito' || m === 'exito') f.percentual = mnPctTxt(caso.percentualExito);
  if (m === 'fixo_no_exito') f.valorExito = mnDinheiroTxt(caso.valorExitoFixo);
  if (m === 'desfecho'){
    var a = desfCenario(caso, 'acordo'), b = desfCenario(caso, 'acao');
    f.dAcordoTipo = a.tipo === 'fixo' ? 'fixo' : 'pct'; f.dAcordoValor = a.tipo === 'fixo' ? mnDinheiroTxt(a.valor) : mnPctTxt(a.valor);
    f.dAcaoTipo = b.tipo === 'fixo' ? 'fixo' : 'pct'; f.dAcaoValor = b.tipo === 'fixo' ? mnDinheiroTxt(b.valor) : mnPctTxt(b.valor);
  }
}
/* a Inicial (financeiro) ligada a esta minuta: a que ela veio ou a que nasceu dela */
function mnCasoDaMinuta(docId, casoId){
  return casos.filter(function(c){ return (casoId && c.id === casoId) || (docId && c.minutaId === docId); })[0] || null;
}
function mnEditarCliente(opts, depois){
  var ov = qs('overlayMn'), ed = qs('overlayClienteEdit'); if (!ov || !ed) return;
  ov.classList.remove('show');
  var obs = new MutationObserver(function(){ if (!ed.classList.contains('show')){ obs.disconnect(); ov.classList.add('show'); if (depois) depois(); else mnDesenhar(); } });
  abrirClienteEdit(opts); obs.observe(ed, { attributes: true, attributeFilter: ['class'] });
  setTimeout(function(){ try{ if (opts && !opts.id) cfqAbrir(); }catch(e){} }, 150);   /* cliente novo: já abre a qualificação */
}
function mnEscolherCliente(id){
  var c = clienteById(id); if (!c) return;
  mnS.cid = id; mnS.f.endereco = qlEnderecoLinha(c.qual || {}); mnS.cbusca = '';
  if (mnS.ctx.processo){ mnS.outros = mnClientesDoProcesso(mnS.ctx.processo).filter(function(i){ return i !== id; }).slice(0, 3); }
}

function mnEntrada(){
  var c = mnCliente(), perfis = mnS.perfis, sel = function(ids){ return ids.map(function(id){ return perfis[id]; }).filter(Boolean); };
  var advs = mnS.modelo === 'contrato' ? sel(mnS.canais) : sel(mnS.advs);
  var pessoas = [c].concat(mnS.outros.map(clienteById)).filter(Boolean), assinam = {};
  pessoas.forEach(function(p){ if (qlEhPJ(p)) assinam[p.id] = mnAssinam(p); });
  return { principal: c, outros: mnS.outros.map(clienteById).filter(Boolean), advogados: advs, titular: perfis[mnS.titular] || null, titulares: (mnS.titulares || []).map(function(id){ return perfis[id]; }).filter(Boolean), subs: sel(mnS.subs || []), firma: mnS.firma || {}, form: mnS.f, assinam: assinam };
}
/* representantes da pessoa jurídica que assinam esta minuta (padrão: todos se assinam em conjunto; só o primeiro se cada um assina sozinho) */
function mnAssinam(c){
  if (mnS.assinam[c.id]) return mnS.assinam[c.id];
  var p = c.pj || {}, n = (p.representantes || []).length;
  return p.assinatura === 'isolada' ? (n ? [0] : []) : (p.representantes || []).map(function(r, i){ return i; });
}
function mnTemPF(){ return [mnCliente()].concat(mnS.outros.map(clienteById)).filter(Boolean).some(function(p){ return !qlEhPJ(p); }); }
function mnPendencias(){
  var el = qs('mn_pend'), bt = qs('mn_gerar'); if (!el) return [];
  var fb = qs('mn_fin'); if (fb) fb.innerHTML = mnFinInner();   /* o aviso de valores diferentes da Inicial acompanha o que está sendo digitado */
  var r = qlMontarMinuta(mnS.modelo, mnEntrada()), fal = r.faltando.slice();
  if (mnS.ativos && !mnS.ativos.pronto) fal.unshift('gerador de PDF ainda não pronto');
  el.innerHTML = fal.length ? '<div class="mn-falta"><b>Falta para gerar:</b><ul>' + fal.map(function(x){ return '<li>' + escapeHtml(x) + '</li>'; }).join('') + '</ul></div>' : '<div class="mn-ok">Tudo certo para gerar.</div>';
  if (bt) bt.disabled = fal.length > 0 || mnS.gerando;
  try{ if (mnS.modelo === 'acordo' && typeof acAtualizar === 'function') acAtualizar(); }catch(e){}   /* a conferência da soma acompanha o que se digita */
  return r;
}
function mnSugestoesHtml(){
  var q = normNome(mnS.busca || ''), usados = [mnS.cid].concat(mnS.outros);
  var l = clientes.filter(function(c){ return !c.arquivado && usados.indexOf(c.id) < 0 && (!q || normNome(c.nome).indexOf(q) >= 0); });
  l.sort(q ? function(a, b){ return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); } : function(a, b){ return String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')); }); l = l.slice(0, 6);
  return l.length ? l.map(function(c){ var f = qlFaltando(c); return '<button type="button" class="cli-sug-item" data-mna="add" data-v="' + escapeHtml(c.id) + '"><b>' + escapeHtml(c.nome) + '</b><span>' + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'ficha completa') + '</span></button>'; }).join('') : '<div class="saldo-data" style="padding:6px 2px">Nenhum cliente com esse nome.</div>';
}
/* a escolha do cliente (minuta sem cliente ainda): busca entre os cadastrados, ou cadastra um novo na hora */
function mnClientesHtml(){
  var q = normNome(mnS.cbusca || ''), dig = String(mnS.cbusca || '').replace(/\D/g, '');
  var todos = clientes.filter(function(c){ return !c.arquivado && (!q || normNome(c.nome).indexOf(q) >= 0 || (dig.length >= 3 && String((c.pj && c.pj.cnpj) || (c.qual && c.qual.cpf) || '').replace(/\D/g, '').indexOf(dig) >= 0)); });
  todos.sort(q ? function(a, b){ return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); } : function(a, b){ return String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });   /* sem busca: os cadastrados por último primeiro (o cliente que acabou de ser criado aparece no topo) */
  var l = todos.slice(0, 8), aviso = todos.length > l.length ? '<div class="saldo-data" style="padding:8px 12px">' + (q ? 'Mostrando ' + l.length + ' de ' + todos.length + ': digite mais letras para achar o cliente.' : 'Mostrando os ' + l.length + ' mais recentes de ' + todos.length + ' clientes: digite o nome para buscar.') + '</div>' : '';
  return (l.length ? l.map(function(c){ var f = qlFaltando(c); return '<button type="button" class="cli-sug-item" data-mna="cliente" data-v="' + escapeHtml(c.id) + '"><b>' + escapeHtml(c.nome) + '</b><span>' + (qlEhPJ(c) ? 'pessoa jurídica · ' : '') + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'ficha completa') + '</span></button>'; }).join('') + aviso : '<div class="saldo-data" style="padding:6px 2px">Nenhum cliente com esse nome.</div>');
}
function mnContextoHtml(){
  var p = mnS.ctx.processo, a = mnS.ctx.atendimentoId; if (!p && !a) return '';
  return '<div class="saldo-data" style="margin:0 0 8px">' + (p ? 'Processo <b>' + escapeHtml(p) + '</b>' : '') + (p && a ? ' · ' : '') + (a ? 'a partir de um atendimento' : '') + '</div>';
}
function mnCampo(id, rot, html){ return '<div class="field"><label class="field-label" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
function mnIn(k, rot, o){ o = o || {}; var id = o.id || 'mn_' + k; return mnCampo(id, rot, '<input type="' + (o.tipo || 'text') + '" id="' + id + '" data-mnf="' + k + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.list ? ' list="' + o.list + '"' : '') + ' maxlength="' + (o.max || 200) + '" autocomplete="off" value="' + escapeHtml(mnS.f[k] || '') + '"' + (o.ph ? ' placeholder="' + escapeHtml(o.ph) + '"' : '') + '>' + (o.extra || '')); }

/* campos dos documentos simples (recibo, substabelecimento, declaração de residência, notificação) */
function mnSelect(id, k, rot, opcoes){ return mnCampo(id, rot, '<select id="' + id + '" class="filter-select" style="width:100%" data-mnf="' + k + '">' + opcoes.map(function(o){ return '<option value="' + o[0] + '"' + ((mnS.f[k] || opcoes[0][0]) === o[0] ? ' selected' : '') + '>' + escapeHtml(o[1]) + '</option>'; }).join('') + '</select>'); }
function mnTexto(id, k, rot, o){ o = o || {}; return mnCampo(id, rot, '<textarea id="' + id + '" rows="' + (o.rows || 4) + '" data-mnf="' + k + '" maxlength="' + (o.max || 1900) + '"' + (o.ph ? ' placeholder="' + escapeHtml(o.ph) + '"' : '') + '>' + escapeHtml(mnS.f[k] || '') + '</textarea>'); }
function mnCamposSimples(mod){
  var h = '';
  if (mod.id === 'recibo'){
    h += mnIn('valor', 'Valor recebido (R$)', { mode: 'decimal', max: 16, ph: '2.000,00' }) + mnSelect('mn_forma', 'forma', 'Forma de pagamento', [['pix', 'Pix'], ['cartao', 'Cartão'], ['boleto', 'Boleto'], ['transferencia', 'Transferência bancária'], ['dinheiro', 'Dinheiro']]) +
      mnIn('dataPagamento', 'Data em que recebeu (opcional)', { tipo: 'date' }) + mnTexto('mn_ref', 'referencia', 'Referente a', { rows: 3, max: 300, ph: 'Ex.: parcela 2 de 3 dos honorários da Ação de Cobrança contra o Banco X' });
  } else if (mod.id === 'substabelecimento'){
    var pr = mnProcessosDoCliente();
    h += mnSelect('mn_reserva', 'reserva', 'Reserva de poderes', [['com', 'Com reserva de poderes'], ['sem', 'Sem reserva de poderes']]) +
      mnIn('autos', 'Número dos autos (opcional)', { max: 60, list: 'mn_autos', ph: '0000000-00.0000.0.00.0000', extra: '<datalist id="mn_autos">' + pr.map(function(n){ return '<option value="' + escapeHtml(n) + '">'; }).join('') + '</datalist>' }) +
      mnIn('observacao', 'Observação (opcional)', { max: 400, ph: 'Ex.: para atuar apenas na audiência do dia 10/12' }) +
      '<div class="f-sec-t" style="margin-top:12px">Substabelecido de fora do escritório (opcional)</div><div class="saldo-data" style="margin-bottom:6px" data-ii>Preencha só se o advogado que recebe não está cadastrado em Configurações.</div>' +
      mnIn('extNome', 'Nome do advogado', { max: 120 }) + '<div class="pb-dois">' + mnSelect('mn_extsexo', 'extSexo', 'Sexo', [['', 'Escolha'], ['M', 'Masculino'], ['F', 'Feminino']]) + mnIn('extEC', 'Estado civil', { max: 40, ph: 'casado' }) + '</div>' +
      '<div class="pb-dois">' + mnIn('extOabNumero', 'OAB n.º', { mode: 'numeric', max: 12 }) + mnIn('extOabUf', 'UF', { max: 2, ph: 'GO' }) + '</div>' + mnIn('extNac', 'Nacionalidade (opcional)', { max: 40, ph: 'brasileiro' }) + mnIn('extEnd', 'Endereço profissional', { max: 300, ph: 'Rua, n.º, bairro, cidade-UF, CEP' });
  } else if (mod.id === 'residencia'){
    h += mnIn('comprovanteDe', 'Comprovante em nome de outra pessoa? (opcional)', { max: 200, ph: 'Ex.: Roberto Prado (cônjuge)' });
  } else if (mod.id === 'notificacao'){
    h += '<div class="f-sec-t" style="margin-top:6px">Notificado (quem recebe)</div>' + mnIn('notNome', 'Nome', { max: 160 }) + mnSelect('mn_notsexo', 'notSexo', 'Tratamento', [['M', 'o Notificado (masculino ou empresa “o”)'], ['F', 'a Notificada (feminino ou empresa “a”)']]) +
      mnIn('notDoc', 'CPF ou CNPJ (opcional)', { max: 30 }) + mnIn('notEnd', 'Endereço', { max: 300, ph: 'Rua, n.º, bairro, cidade-UF, CEP' }) +
      mnIn('assunto', 'Assunto', { max: 150, ph: 'Ex.: Cobrança de aluguéis em atraso' }) + mnTexto('mn_fatos', 'fatos', 'Dos fatos', { rows: 6, max: 1900, ph: 'Conte o que aconteceu. Uma linha em branco separa os parágrafos.' }) +
      mnTexto('mn_exig', 'exigencia', 'O que o notificado deve fazer', { rows: 3, max: 900, ph: 'Ex.: pagar os aluguéis vencidos, no valor de R$ 6.000,00, mediante PIX' }) +
      mnIn('prazo', 'Prazo (dias)', { mode: 'numeric', max: 2, ph: '10' }) + mnIn('via', 'Como será enviada (opcional)', { max: 120, ph: 'Ex.: por carta com aviso de recebimento e por WhatsApp' }) +
      mnTexto('mn_cons', 'consequencia', 'Consequência do descumprimento (opcional)', { rows: 3, max: 500, ph: 'Em branco: “serão adotadas as medidas judiciais cabíveis…”' });
  }
  return h;
}
function mnRodapeHtml(){ return '<div class="f-rod-in"><button type="button" class="btn btn-ghost" data-mna="fechar">Fechar</button><button type="button" class="btn btn-ghost" data-mna="rascunho">Salvar rascunho</button><button type="button" class="btn btn-primary" data-mna="gerar" id="mn_gerar">' + (mnS.gerando ? 'Gerando…' : 'Gerar PDF') + '</button></div>'; }
function mnDesenhar(){
  var c = mnCliente();
  if (!c){   /* primeiro passo: quem é o cliente */
    qs('overlayMnC').innerHTML = mnContextoHtml() + '<div class="f-sec"><div class="f-sec-t">Para quem é a minuta?</div><input type="text" id="mn_cbusca" placeholder="Digite o nome do cliente…" autocomplete="off" value="' + escapeHtml(mnS.cbusca || '') + '"><div id="mn_clista" class="cli-sug mn-lista">' + mnClientesHtml() + '</div>' +
      '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-mna="novocli">Cadastrar novo cliente</button></div><div class="saldo-data">Cliente novo: informe o nome e a qualificação (CPF, RG, estado civil, endereço…); ao salvar, a minuta continua daqui.</div></div>' +
      '<div class="f-rod-in"><button type="button" class="btn btn-ghost" data-mna="fechar">Fechar</button></div>'; var i0 = qs('mn_cbusca'); if (i0) i0.focus(); return;
  }
  var mod = QL_MODELOS.filter(function(x){ return x.id === mnS.modelo; })[0], perfis = mnPerfisLista(), h = '';
  if (mnS.resultado){ qs('overlayMnC').innerHTML = mnResultadoHtml(); return; }
  h += mnContextoHtml();
  /* gerador */
  if (mnS.ativos && !mnS.ativos.pronto){
    var donoUser = typeof ppPapel === 'function' ? ppPapel() === 'proprietario' : true;
    h += '<div class="pb-aviso">O gerador de PDF ainda não está pronto: ' + (mnS.ativos.renderizador === 'nenhum' ? 'falta ligar o Browser Run. ' : '') + (mnS.ativos.ativos.some(function(a){ return !a.ok; }) ? 'faltam as fontes. ' : '') + (donoUser ? '<button type="button" class="btn-text" data-mna="config">Abrir Configurações › Advogados e escritório</button>' : 'O proprietário precisa ligar em Configurações.') + '</div>';
  }
  if (mod.id === 'acordo' && typeof acFicha === 'function'){   /* termo de acordo: ficha em seções que recolhem (cliente/acordo-ficha.js) */
    h += acFicha() + '<div id="mn_pend"></div>' + (mnS.erro ? '<div class="form-error">' + escapeHtml(mnS.erro) + '</div>' : '') + mnRodapeHtml();
    qs('overlayMnC').innerHTML = h; mnPendencias(); return;
  }
  /* modelo */
  h += '<div class="f-sec"><div class="f-sec-t">Modelo</div><div class="mn-modelos">' + QL_MODELOS.map(function(m){ return '<button type="button" class="mn-mod' + (m.id === mnS.modelo ? ' on' : '') + '" data-mna="modelo" data-v="' + m.id + '"><b>' + escapeHtml(m.t) + '</b><small>' + escapeHtml(m.s) + '</small></button>'; }).join('') + '</div></div>';
  /* pessoas */
  var rotP = { declaracao: 'Declarante', residencia: 'Declarante', contrato: 'Contratantes', recibo: 'Quem pagou', acordo: 'Partes', substabelecimento: 'Cliente representado', notificacao: 'Notificantes (clientes)' }[mod.id] || 'Outorgantes';
  h += '<div class="f-sec"><div class="f-sec-t">' + rotP + '</div>' + mnPessoaHtml(c, true) + mnS.outros.map(function(id){ var o = clienteById(id); return o ? mnPessoaHtml(o, false) : ''; }).join('') +
    (mod.max > 1 && mnS.outros.length + 1 < mod.max ? '<div id="mn_add_box"><button type="button" class="btn btn-ghost pb-b" data-mna="addabrir">Incluir outra pessoa (cônjuge, sócio…)</button></div>' : '') + '</div>';
  /* advogados */
  var advLista = function(tipo, titulo, sel){ return '<div class="f-sec"><div class="f-sec-t">' + titulo + '</div>' + (perfis.length ? perfis.map(function(p){ var f = qlAdvFaltando(p, mnS.firma).filter(function(x){ return x !== 'assinatura'; }); return '<label class="ad-it" style="border:0;padding:5px 0"><input type="checkbox" data-mna="' + tipo + '" value="' + escapeHtml(p._id) + '"' + (sel.indexOf(p._id) >= 0 ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(p.nome) + '</b> <small class="saldo-data">' + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'completo') + '</small></span></label>'; }).join('') : mnSemPerfis()) + '</div>'; };
  var advMulti = function(titulo){ return '<div class="f-sec"><div class="f-sec-t">' + titulo + '</div><div class="saldo-data" style="margin-bottom:4px" data-ii>Marque um ou mais advogados: cada um entra no contrato com a sua sociedade e o seu CNPJ.</div>' + (perfis.length ? perfis.map(function(p){ var f = qlAdvFaltando(p, mnS.firma).filter(function(x){ return x !== 'assinatura'; }); return '<label class="ad-it" style="border:0;padding:5px 0"><input type="checkbox" data-mna="titular" value="' + escapeHtml(p._id) + '"' + (mnS.titulares.indexOf(p._id) >= 0 ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(p.nome) + '</b> <small class="saldo-data">' + (p.sociedade && p.sociedade.nome ? escapeHtml(p.sociedade.nome) + ' · ' : 'sem sociedade · ') + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'completo') + (p.assinatura ? ' · assinatura' : ' · sem assinatura') + '</small></span></label>'; }).join('') : mnSemPerfis()) + '</div>'; };
  var advRadio = function(titulo){ return '<div class="f-sec"><div class="f-sec-t">' + titulo + '</div>' + (perfis.length ? perfis.map(function(p){ var f = qlAdvFaltando(p, mnS.firma).filter(function(x){ return x !== 'assinatura'; }); return '<label class="ad-it" style="border:0;padding:5px 0"><input type="radio" name="mn_tit" data-mna="titular" value="' + escapeHtml(p._id) + '"' + (mnS.titular === p._id ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(p.nome) + '</b> <small class="saldo-data">' + (p.sociedade && p.sociedade.nome ? '' : 'sem sociedade · ') + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'completo') + (p.assinatura ? ' · assinatura' : ' · sem assinatura') + '</small></span></label>'; }).join('') : mnSemPerfis()) + '</div>'; };
  if (mod.id === 'contrato'){
    h += advMulti('Advogados contratados (titulares)') +
      '<div class="f-sec"><div class="f-sec-t">WhatsApp dos advogados no contrato</div>' + perfis.map(function(p){ return '<label class="ad-it" style="border:0;padding:5px 0"><input type="checkbox" data-mna="canal" value="' + escapeHtml(p._id) + '"' + (mnS.canais.indexOf(p._id) >= 0 ? ' checked' : '') + (p.whatsapp ? '' : ' disabled') + '><span class="ad-t"><b>' + escapeHtml(p.nome) + '</b> <small class="saldo-data">' + escapeHtml(p.whatsapp || 'sem WhatsApp cadastrado') + '</small></span></label>'; }).join('') + '</div>';
  } else if (mod.id === 'recibo') h += advRadio('Advogado que recebe');
  else if (mod.id === 'substabelecimento') h += advLista('adv', 'Substabelecentes (quem passa os poderes)', mnS.advs) + advLista('sub', 'Substabelecidos do escritório (quem recebe)', mnS.subs);
  else if (mod.id === 'notificacao') h += advLista('adv', 'Advogados que assinam a notificação', mnS.advs);
  else if (mod.id !== 'declaracao' && mod.id !== 'residencia') h += advLista('adv', 'Advogados outorgados', mnS.advs);
  /* dados da minuta */
  h += '<div class="f-sec"><div class="f-sec-t">Dados da minuta</div><div class="pb-dois">' + mnIn('local', 'Cidade', { max: 60 }) + mnIn('data', 'Data', { tipo: 'date' }) + '</div>' +
    (mod.leve ? '' : mnTemPF() ? mnIn('endereco', 'Endereço de residência', { max: 300, ph: 'Rua, n.º, bairro, cidade-UF, CEP' }) : '<div class="saldo-data" data-ii>A pessoa jurídica usa o endereço da sede, do cadastro.</div>');
  h += mnCamposSimples(mod);
  if (mod.id === 'procuracao') h += mnIn('acao', 'Objeto / ação (opcional)', { max: 300, ph: 'Ex.: Ação de Cobrança contra o Banco X (deixe em branco para uma procuração geral)' }) + mnCampo('mn_especial', 'Poderes especiais (opcional)', '<textarea id="mn_especial" rows="3" data-mnf="especial" maxlength="800" placeholder="Ex.: poderes para desistir, firmar compromisso…">' + escapeHtml(mnS.f.especial || '') + '</textarea>');
  if (mod.id === 'vistas'){ var pr = mnProcessosDoCliente(); h += mnIn('autos', 'Número dos autos', { max: 60, list: 'mn_autos', ph: '0000000-00.0000.0.00.0000', extra: '<datalist id="mn_autos">' + pr.map(function(n){ return '<option value="' + escapeHtml(n) + '">'; }).join('') + '</datalist>' }); }
  if (mod.id === 'contrato'){
    h += mnIn('acao', 'Ação', { ph: 'Ex.: Ação Anulatória de Leilão Extrajudicial' }) + mnIn('objetoResumo', 'Resumo do objeto', { id: 'mn_objeto', max: 300, ph: 'Ex.: propositura e acompanhamento de Ação Anulatória' }) +
      mnIn('foro', 'Foro', { max: 80, ph: mnS.f.local || 'Cidade' }) +
      mnHonForm();
  }
  h += '</div>' + mnFinHtml() + '<div id="mn_pend"></div>' + (mnS.erro ? '<div class="form-error">' + escapeHtml(mnS.erro) + '</div>' : '') + mnRodapeHtml();
  qs('overlayMnC').innerHTML = h; mnPendencias();
}
/* honorários do contrato: valor fixo (boleto, Pix ou cartão) e/ou êxito (a contratada recebe e destaca) */
var MN_MODAIS = [['fixo', 'Valor fixo'], ['fixo_exito', 'Fixo + êxito'], ['exito', 'Só êxito (percentual)'], ['fixo_no_exito', 'Valor fixo no êxito'], ['desfecho', 'Variável por desfecho (acordo ou ação)']];
function mnModal(f){ return (f && f.modalidade) || 'fixo'; }
function mnTemFixo(m){ return m === 'fixo' || m === 'fixo_exito'; }
function mnPctNum(v){ var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
function mnHonForm(){
  var f = mnS.f, m = mnModal(f), h = '';
  h += mnCampo('mn_modal', 'Modalidade dos honorários', '<select id="mn_modal" class="filter-select" style="width:100%" data-mnf="modalidade">' + MN_MODAIS.map(function(x){ return '<option value="' + x[0] + '"' + (m === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>');
  if (f.bloqueioHon === 'sem_honorarios') h += '<div class="mn-falta"><b>Este caso está marcado “Sem honorários”.</b> Não há contrato de honorários a gerar. Se houver honorários, escolha a modalidade acima (e ajuste o cadastro depois).</div>';
  if (f.bloqueioHon === 'aguardando_murilo') h += '<div class="mn-falta"><b>Os honorários deste caso ainda estão “a confirmar com o Murilo”.</b> Defina a modalidade acima para gerar o contrato.</div>';
  if (mnTemFixo(m)) h += '<div class="pb-dois">' + mnIn('total', m === 'fixo_exito' ? 'Honorários fixos (R$)' : 'Honorários (R$)', { mode: 'decimal', max: 16, ph: '70.000,00' }) + mnIn('parcelas', 'Parcelas', { mode: 'numeric', max: 3 }) + '</div>' + mnIn('primeiroVencimento', 'Primeiro vencimento', { tipo: 'date' });
  if (m === 'fixo_exito' || m === 'exito') h += mnIn('percentual', 'Percentual de êxito (%)', { mode: 'decimal', max: 6, ph: 'Ex.: 30' });
  if (m === 'fixo_no_exito') h += mnIn('valorExito', 'Valor dos honorários de êxito (R$)', { mode: 'decimal', max: 16, ph: '15.000,00' });
  if (m === 'desfecho'){
    var linha = function(k, rot){ return mnCampo('mn_d' + k, rot, '<div class="pb-dois"><select id="mn_d' + k + '" class="filter-select" data-mnf="d' + k + 'Tipo"><option value="pct"' + (f['d' + k + 'Tipo'] !== 'fixo' ? ' selected' : '') + '>Percentual (%)</option><option value="fixo"' + (f['d' + k + 'Tipo'] === 'fixo' ? ' selected' : '') + '>Valor fixo (R$)</option></select><input type="text" id="mn_d' + k + 'v" data-mnf="d' + k + 'Valor" inputmode="decimal" maxlength="16" autocomplete="off" value="' + escapeHtml(f['d' + k + 'Valor'] || '') + '" placeholder="Ex.: 20"></div>'); };
    h += linha('Acordo', 'Se houver acordo') + linha('Acao', 'Se a ação prosseguir e for ganha');
  }
  if (mnTemFixo(m)) h += mnCampo('mn_pag', m === 'fixo_exito' ? 'Forma de pagamento da parte fixa' : 'Forma de pagamento', '<select id="mn_pag" class="filter-select" style="width:100%" data-mnf="pagamento"><option value="boleto"' + (f.pagamento === 'boleto' ? ' selected' : '') + '>Boleto</option><option value="pix"' + (f.pagamento === 'pix' ? ' selected' : '') + '>Pix</option><option value="cartao"' + (f.pagamento === 'cartao' ? ' selected' : '') + '>Cartão</option></select>') + (f.pagamento === 'pix' ? mnIn('chavePix', 'Chave Pix', { max: 120 }) + (mnS.titulares.length > 1 ? mnSelect('mn_pixtit', 'pixTitular', 'A chave Pix é de', mnS.titulares.map(function(id, i){ var pf = mnS.perfis[id] || {}; return [String(i), (pf.sociedade && pf.sociedade.nome) || pf.nome || ('Advogado ' + (i + 1))]; })) : '') : '');
  if (m !== 'fixo') h += '<div class="saldo-data">O êxito não é pago por boleto, Pix ou cartão: o contrato autoriza o escritório a receber o valor em dinheiro, destacar os honorários e repassar o restante ao cliente. O êxito só é devido quando o cliente recebe.</div>';
  return h;
}
function mnDesTxt(t, v){ return t === 'fixo' ? fmtMoeda(qlDinheiro(v)) : (mnPctNum(v) + '%'); }
/* resumo dos honorários (do formulário/minuta guardada, ou do cadastro) no mesmo formato, para comparar e mostrar */
function mnResumoForm(f){
  f = f || {}; var m = mnModal(f), np = parseInt(f.parcelas, 10) || 1, fix = fmtMoeda(qlDinheiro(f.total) || 0) + ' em ' + np;
  if (m === 'fixo') return fix;
  if (m === 'fixo_exito') return fix + ' + ' + mnPctNum(f.percentual) + '% de êxito';
  if (m === 'exito') return mnPctNum(f.percentual) + '% de êxito';
  if (m === 'fixo_no_exito') return fmtMoeda(qlDinheiro(f.valorExito) || 0) + ' no êxito';
  return 'acordo ' + mnDesTxt(f.dAcordoTipo, f.dAcordoValor) + ' · ação ' + mnDesTxt(f.dAcaoTipo, f.dAcaoValor);
}
function mnResumoCaso(c){
  var m = c.modalidadeHonorario || 'fixo', n = c.formaPagamento === 'parcelado' && c.parcelas ? c.parcelas.length : 1, fix = fmtMoeda(mnCasoTotal(c)) + ' em ' + n;
  if (m === 'fixo') return fix;
  if (m === 'fixo_exito') return fix + ' + ' + mnPctNum(c.percentualExito) + '% de êxito';
  if (m === 'exito') return mnPctNum(c.percentualExito) + '% de êxito';
  if (m === 'fixo_no_exito') return fmtMoeda(c.valorExitoFixo) + ' no êxito';
  if (m === 'desfecho'){ var a = desfCenario(c, 'acordo'), b = desfCenario(c, 'acao'); return 'acordo ' + mnDesTxt(a.tipo, a.valor) + ' · ação ' + mnDesTxt(b.tipo, b.valor); }
  return honorarioPrincipal(c);
}
/* o contrato e o cadastro dizem o mesmo? (null = sim) */
function mnHonDiverge(f, caso){
  f = f || {}; var m = mnModal(f), mc = caso.modalidadeHonorario || 'fixo', dif = m !== mc;
  if (!dif && mnTemFixo(m)){ var meu = qlDinheiro(f.total), np = parseInt(f.parcelas, 10) || 1, n = caso.formaPagamento === 'parcelado' && caso.parcelas ? caso.parcelas.length : 1; if (meu > 0 && (Math.abs(meu - mnCasoTotal(caso)) > 0.009 || np !== n)) dif = true; }
  if (!dif && (m === 'fixo_exito' || m === 'exito') && Math.abs(mnPctNum(f.percentual) - (Number(caso.percentualExito) || 0)) > 0.0001) dif = true;
  if (!dif && m === 'fixo_no_exito' && Math.abs((qlDinheiro(f.valorExito) || 0) - (Number(caso.valorExitoFixo) || 0)) > 0.009) dif = true;
  if (!dif && m === 'desfecho'){
    [['Acordo', 'acordo'], ['Acao', 'acao']].forEach(function(k){ var sc = desfCenario(caso, k[1]), t = f['d' + k[0] + 'Tipo'] === 'fixo' ? 'fixo' : 'pct', v = t === 'fixo' ? qlDinheiro(f['d' + k[0] + 'Valor']) : mnPctNum(f['d' + k[0] + 'Valor']); if (sc.tipo !== t || Math.abs((v || 0) - sc.valor) > 0.009) dif = true; });
  }
  if (!dif) return null;
  if (mnTemFixo(m) && !(qlDinheiro(f.total) > 0) && m === mc) return null;   /* contrato antigo sem valor: não compara */
  return { meu: mnResumoForm(f), cad: mnResumoCaso(caso) };
}
/* contrato de honorários: a ligação com o financeiro (aba Iniciais) */
function mnCasoTotal(c){ return c.formaPagamento === 'parcelado' && c.parcelas ? c.parcelas.reduce(function(t, p){ return t + (Number(p.valor) || 0); }, 0) : (Number(c.valorHonorarios) || 0); }
function mnFinHtml(){ return mnS.modelo === 'contrato' && mnS.cid ? '<div id="mn_fin">' + mnFinInner() + '</div>' : ''; }
function mnFinInner(){
  if (mnS.modelo !== 'contrato' || !mnS.cid) return '';
  var caso = mnCasoDaMinuta(mnS.docId, mnS.ctx.casoId);
  if (caso){
    var dv = mnHonDiverge(mnS.f, caso), sit = mnFinSituacao({ id: mnS.docId, casoId: mnS.ctx.casoId, modelo: 'contrato' });
    return '<div class="f-sec mn-fin"><div class="f-sec-t">Honorários do contrato</div><div class="esq-card"><div><b>' + escapeHtml(caso.nomeAcao || 'Honorários') + '</b><small>' + escapeHtml(mnResumoCaso(caso)) + ' · ' + escapeHtml(mnFinTexto(sit)) + '</small></div>' +
      '<button type="button" class="btn btn-ghost pb-b" data-mna="abrircaso" data-v="' + escapeHtml(caso.id) + '">Abrir os honorários</button></div>' +
      (dv ? '<div class="mn-falta"><b>Os valores deste contrato são diferentes dos honorários cadastrados.</b> Contrato: ' + escapeHtml(dv.meu) + '. Cadastrado: ' + escapeHtml(dv.cad) + '. Escolha qual vale, para o app não ficar com dois valores:' +
        '<div class="pb-acts" style="margin-top:8px"><button type="button" class="btn btn-ghost pb-b" data-mna="usarinicial">Usar os valores cadastrados</button><button type="button" class="btn btn-ghost pb-b" data-mna="atualizarinicial">Atualizar o cadastro com os do contrato</button></div></div>' : '') + '</div>';
  }
  return '<div class="f-sec mn-fin"><div class="f-sec-t">Honorários do contrato</div><div class="saldo-data" style="margin-bottom:8px">Estes honorários ainda não estão cadastrados na ficha do cliente. Cadastre para acompanhar as parcelas, o que já foi pago e a cobrança, sem digitar de novo: abre a ficha de honorários já preenchida com o cliente, a ação, o valor e as parcelas deste contrato.</div>' +
    '<button type="button" class="btn btn-ghost pb-b" data-mna="lancar">Cadastrar honorários do contrato</button></div>';
}
/* situação financeira do contrato: a Inicial ligada e o que já foi pago (as unidades de cobrança da Inicial) */
function mnFinSituacao(d){
  if (!d || d.modelo !== 'contrato') return null;
  var caso = mnCasoDaMinuta(d.id, d.casoId); if (!caso) return { ligado: false };
  var us = listarUnidades().filter(function(u){ return u.docTipo === 'caso' && u.docId === caso.id; });
  return { ligado: true, caso: caso, r: resumoDeUnidades(us), n: us.length };
}
function mnFinTexto(s){
  if (!s || !s.ligado) return 'honorários não cadastrados';
  if (!s.n || !(typeof ppVerTotais !== 'function' || ppVerTotais())) return 'honorários cadastrados';   /* sem a permissão de ver totais, só mostra que está cadastrado (o quanto falta receber não aparece) */
  if (s.r.receber <= 0.004) return 'tudo recebido (' + fmtMoeda(s.r.recebido) + ')';
  return 'recebido ' + fmtMoeda(s.r.recebido) + ' · a receber ' + fmtMoeda(s.r.receber) + (s.r.atrasado > 0.004 ? ' · em atraso ' + fmtMoeda(s.r.atrasado) : '');
}
function mnFinValidar(){
  var m = mnModal(mnS.f), total = qlDinheiro(mnS.f.total), prim = mnS.f.primeiroVencimento || '';
  if (mnTemFixo(m)){
    if (!(total > 0)) return 'Informe o valor dos honorários antes de cadastrar.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(prim)) return 'Informe o primeiro vencimento antes de cadastrar.';
  }
  if ((m === 'fixo_exito' || m === 'exito') && !(mnPctNum(mnS.f.percentual) > 0 && mnPctNum(mnS.f.percentual) <= 100)) return 'Informe o percentual de êxito antes de cadastrar.';
  if (m === 'fixo_no_exito' && !(qlDinheiro(mnS.f.valorExito) > 0)) return 'Informe o valor dos honorários de êxito antes de cadastrar.';
  if (m === 'desfecho' && !(mnDesNum('Acordo') > 0 && mnDesNum('Acao') > 0)) return 'Informe o que se paga no acordo e na ação antes de cadastrar.';
  return '';
}
function mnDesNum(k){ var f = mnS.f, t = f['d' + k + 'Tipo'] === 'fixo'; return t ? qlDinheiro(f['d' + k + 'Valor']) : mnPctNum(f['d' + k + 'Valor']); }
/* "valem os da Inicial": o contrato passa a mostrar os valores atuais da Inicial (nada é gravado) */
function mnUsarInicial(){ var caso = mnCasoDaMinuta(mnS.docId, mnS.ctx.casoId); if (!caso) return; mnPreencherDeCaso(caso); mnS.erro = ''; mnDesenhar(); toast('O contrato passou a usar os valores cadastrados. Gere o PDF de novo para conferir.'); }
/* "valem os do contrato": a Inicial recebe valor, parcelas e vencimentos do contrato, salvo se já houver pagamento registrado (aí se ajusta pela própria Inicial, para não perder o histórico) */
function mnAtualizarInicial(){
  var caso = mnCasoDaMinuta(mnS.docId, mnS.ctx.casoId); if (!caso) return;
  var e = mnFinValidar(); if (e){ mnS.erro = e.replace('cadastrar', 'atualizar o cadastro'); mnDesenhar(); return; }
  var modal = caso.modalidadeHonorario || 'fixo', m = mnModal(mnS.f);
  if (modal !== m){ mnS.erro = 'A modalidade do contrato é diferente da dos honorários cadastrados: ajuste pela ficha de honorários.'; mnDesenhar(); return; }
  if (modal !== 'fixo' && modal !== 'fixo_exito' && modal !== 'exito' && modal !== 'fixo_no_exito' && modal !== 'desfecho'){ mnS.erro = 'Estes honorários não têm valores a atualizar: ajuste pela ficha de honorários.'; mnDesenhar(); return; }
  if (modal !== 'fixo' && caso.exito){ mnS.erro = 'O êxito destes honorários já foi registrado: ajuste pela ficha de honorários, para não perder o histórico.'; mnDesenhar(); return; }
  var patch = { nomeAcao: qlTitulo(mnS.f.acao) || caso.nomeAcao || '', alteradoVia: 'contrato (minuta)' };   /* o registro de ações mostra de onde veio a mudança */
  if (mnTemFixo(modal)){
    var pago = (caso.parcelas || []).some(function(p){ return p.pago || (p.parciais && p.parciais.length); }) || (caso.avista && (caso.avista.pago || (caso.avista.parciais && caso.avista.parciais.length)));
    if (pago){ mnS.erro = 'Já há pagamento registrado nestes honorários: ajuste pela ficha de honorários (Renegociar), para não perder o histórico de pagamentos.'; mnDesenhar(); return; }
    var total = qlDinheiro(mnS.f.total), n = Math.max(1, Math.min(60, parseInt(mnS.f.parcelas, 10) || 1)), prim = mnS.f.primeiroVencimento;
    patch.valorHonorarios = total;
    if (n > 1){ patch.formaPagamento = 'parcelado'; patch.avista = null; patch.parcelas = gerarParcelasAuto(total, n, 0, prim).map(function(l, i){ return { numero: i + 1, valor: l.valor, data: l.data, pago: false, dataRecebimento: null }; }); }
    else { patch.formaPagamento = 'avista'; patch.parcelas = null; patch.avista = { data: prim, pago: false, dataRecebimento: null }; }
  }
  if (modal === 'fixo_exito' || modal === 'exito') patch.percentualExito = mnPctNum(mnS.f.percentual);
  if (modal === 'fixo_no_exito') patch.valorExitoFixo = qlDinheiro(mnS.f.valorExito);
  if (modal === 'desfecho'){
    var cen = function(k, q){ var v0 = (caso.variavel && caso.variavel[q]) || {}; return { tipo: mnS.f['d' + k + 'Tipo'] === 'fixo' ? 'fixo' : 'pct', valor: mnDesNum(k), forma: v0.forma === 'parcelado' ? 'parcelado' : 'avista', parcelas: v0.forma === 'parcelado' ? (v0.parcelas || null) : null }; };
    patch.variavel = { acordo: cen('Acordo', 'acordo'), acao: cen('Acao', 'acao') };
  }
  mnS.erro = '';
  Promise.resolve(persistPatch(caso, patch)).then(function(){ setTimeout(function(){ mnDesenhar(); toast('Honorários atualizados com os valores do contrato.'); }, 500); }).catch(function(er){ mnS.erro = 'Não consegui atualizar os honorários: ' + (er && er.message ? er.message : er); mnDesenhar(); });
}
/* abre a ficha de honorários (a mesma ficha enxuta dos honorários de processo) já preenchida com o contrato; volta para a minuta quando ela fecha e, se pedido, gera o PDF */
function mnCadastrarHonorarios(gerarDepois){
  var c = mnCliente(); if (!c || mnS.modelo !== 'contrato') return;
  var total = qlDinheiro(mnS.f.total) || 0, n = Math.max(1, Math.min(60, parseInt(mnS.f.parcelas, 10) || 1)), prim = mnS.f.primeiroVencimento || '';
  var ev = mnFinValidar(); if (ev){ mnS.erro = ev; mnDesenhar(); return; }
  mnS.erro = '';
  mnSalvar(false).then(function(){
    var ov = qs('overlayMn'), form = qs('overlay'); if (!ov || !form) return;
    var ids = [mnS.cid].concat(mnS.outros).filter(function(i){ return !!clienteById(i); });
    ov.classList.remove('show');
    var obs = new MutationObserver(function(){
      if (form.classList.contains('show')) return; obs.disconnect();
      var tent = 0;   /* a ficha gravou? (o registro chega de volta do servidor em instantes) */
      (function espera(){
        var caso = mnCasoDaMinuta(mnS.docId, mnS.ctx.casoId);
        if (!caso && tent++ < 12) return setTimeout(espera, 300);
        ov.classList.add('show'); mnS.erro = '';
        if (!caso && gerarDepois) mnS.erro = 'Os honorários não foram cadastrados, então o PDF não foi gerado. Toque em Gerar PDF para tentar de novo.';
        mnDesenhar(); if (caso && gerarDepois) mnGerar();
      })();
    });
    mnPrepararHonorarios({ ids: ids, nomes: ids.map(function(i){ return clienteById(i).nome; }), origem: c.pagador === 'murilo' ? 'murilo' : 'proprio', acao: qlTitulo(mnS.f.acao), processo: mnS.ctx.processo || '', total: total, n: n, primeira: prim, minutaId: mnS.docId, modal: mnModal(mnS.f), pct: mnPctNum(mnS.f.percentual), valorExito: qlDinheiro(mnS.f.valorExito) || 0, desf: { acordo: { tipo: mnS.f.dAcordoTipo === 'fixo' ? 'fixo' : 'pct', valor: mnDesNum('Acordo') }, acao: { tipo: mnS.f.dAcaoTipo === 'fixo' ? 'fixo' : 'pct', valor: mnDesNum('Acao') } } });
    obs.observe(form, { attributes: true, attributeFilter: ['class'] });
  }).catch(function(e){ mnS.erro = 'Não consegui guardar a minuta antes de abrir os honorários: ' + e.message; mnDesenhar(); });
}
function mnLancarInicial(){ mnCadastrarHonorarios(false); }   /* nome antigo, mantido */
function mnPrepararHonorarios(pre){
  prProximoHon = true; window.__contratoNovo = true; abrirNovo();
  qs('clienteInput').value = pre.nomes.join(' e '); pickerDefinir('caso', pre.ids);
  formState.origem = pre.origem; setSegValue('segOrigem', pre.origem);
  qs('nomeAcaoInput').value = pre.acao || 'Honorários do contrato'; if (pre.processo) qs('processoInput').value = pre.processo;
  var mod = pre.modal || 'fixo'; formState.modalidade = mod; setSegValue('segModalidade', mod); toggleModalidadeCampos(mod);
  if (mod === 'fixo' || mod === 'fixo_exito'){
    qs('valorInput').value = String(pre.total);
    if (pre.n > 1){
      parcelasState = gerarParcelasAuto(pre.total, pre.n, 0, pre.primeira).map(function(l, i){ return { numero: i + 1, valor: l.valor, data: l.data, pago: false }; });
      formState.pagamento = 'parcelado'; setSegValue('segPagamento', 'parcelado'); togglePagamentoCampos('parcelado'); renderParcelasEditor();
    } else { formState.pagamento = 'avista'; setSegValue('segPagamento', 'avista'); togglePagamentoCampos('avista'); qs('dataAvistaInput').value = pre.primeira; }
  }
  if (mod === 'fixo_exito' || mod === 'exito') qs('percentualInput').value = String(pre.pct || '');
  if (mod === 'fixo_no_exito') qs('valorExitoFixoInput').value = String(pre.valorExito || '');
  if (mod === 'desfecho' && pre.desf){
    qs('desfAcordoTipo').value = pre.desf.acordo.tipo; qs('desfAcordoValor').value = String(pre.desf.acordo.valor || ''); qs('desfAcaoTipo').value = pre.desf.acao.tipo; qs('desfAcaoValor').value = String(pre.desf.acao.valor || '');
  }
  window.__minutaParaCaso = pre.minutaId || '';
  try{ prHonEnxuto(true); }catch(e){}   /* atualiza o cabeçalho com a ação e o cliente */
}
/* pergunta ao gerar o PDF de um contrato que ainda não tem os honorários cadastrados */
function mnFecharDlg(){ var d = qs('mnDlg'); if (d && d.parentNode) d.parentNode.removeChild(d); }
function mnPerguntarCadastro(){
  var ov = qs('overlayMn'); if (!ov) return; mnFecharDlg();
  var m = mnModal(mnS.f), total = qlDinheiro(mnS.f.total) || 0, n = Math.max(1, Math.min(60, parseInt(mnS.f.parcelas, 10) || 1)), prim = mnS.f.primeiroVencimento || '', l = mnTemFixo(m) ? gerarParcelasAuto(total, n, 0, prim) : [];
  var nomes = [mnS.cid].concat(mnS.outros).map(function(i){ var o = clienteById(i); return o ? o.nome : ''; }).filter(Boolean).join(' e ');
  var forma = { boleto: 'boleto', pix: 'Pix', cartao: 'cartão' }[mnS.f.pagamento] || '';
  var d = document.createElement('div'); d.id = 'mnDlg'; d.className = 'mn-dlg'; d.setAttribute('data-fp-livre', '1');
  d.innerHTML = '<div class="mn-dim" data-mna="cad-cancelar"></div><div class="mn-dlgbox" role="dialog" aria-modal="true"><h3>Cadastrar os honorários deste contrato?</h3>' +
    '<p>Assim ele entra na ficha de <b>' + escapeHtml(nomes) + '</b>, com as parcelas e o que já foi pago.</p>' +
    '<div class="mn-res"><b>' + escapeHtml(qlTitulo(mnS.f.acao) || 'Contrato de honorários') + '</b><br>' + (m === 'fixo' ? fmtMoeda(total) + ' · ' + (n === 1 ? 'pagamento único' : n + ' parcelas de ' + fmtMoeda(l[0].valor)) : escapeHtml(mnResumoForm(mnS.f).replace(/ em (\d+)/, function(x, k){ return k === '1' ? ' (pagamento único)' : ' em ' + k + ' parcelas'; }))) + (mnTemFixo(m) ? '<br><small>' + (n === 1 ? 'vencimento ' : '1.º vencimento ') + escapeHtml(fmtData(prim)) + (forma ? ' · ' + forma : '') + '</small>' : '<br><small>êxito: recebido pelo escritório e destacado do valor</small>') + '</div>' +
    '<div class="mn-dlg-b"><button type="button" class="btn btn-primary" data-mna="cad-gerar">Cadastrar e gerar PDF</button><button type="button" class="btn btn-ghost" data-mna="so-gerar">Só gerar o PDF (cadastro depois)</button><button type="button" class="btn-text" data-mna="cad-cancelar">Cancelar</button></div>' +
    '<div class="saldo-data" style="margin-top:6px" data-ii>“Cadastrar” abre a ficha completa de honorários (origem, quem recebe e divisão), já preenchida.</div></div>';
  ov.appendChild(d);
}
function mnSemPerfis(){ return '<div class="saldo-data">Nenhum advogado cadastrado ainda. O proprietário cadastra em Configurações › Advogados e escritório.</div>'; }
function mnPessoaHtml(c, principal){
  var md = QL_MODELOS.filter(function(x){ return x.id === mnS.modelo; })[0], leve = !!(md && md.leve);   /* documentos simples: só nome, sexo e CPF/CNPJ */
  var pj = qlEhPJ(c), sel = pj && !leve ? mnAssinam(c) : [], f = md && md.id === 'acordo' ? acPessoaFaltando(c) : (leve ? qlFaltandoLeve(c) : (pj ? qlPJFaltando(c, sel) : qlFaltando(c)));
  var reps = pj ? ((c.pj && c.pj.representantes) || []) : [];
  return '<div class="esq-card" style="flex-wrap:wrap"><div><b>' + escapeHtml(c.nome) + '</b>' + (pj ? '<small class="saldo-data">pessoa jurídica' + (c.pj && c.pj.cnpj ? ' · ' + escapeHtml(c.pj.cnpj) : '') + '</small>' : '') + '<small class="' + (f.length ? 'esq-falta' : 'esq-ok') + '">' + (f.length ? 'falta: ' + escapeHtml(f.join('; ')) : 'ficha completa') + '</small></div>' +
    '<div style="display:flex;gap:6px;flex-shrink:0">' + (f.length && !pj && typeof lpEscolher === 'function' ? '<button type="button" class="btn btn-ghost pb-b" data-mna="ler" data-v="' + escapeHtml(c.id) + '">Ler de um documento</button>' : '') + (f.length ? '<button type="button" class="btn btn-ghost pb-b" data-mna="ficha" data-v="' + escapeHtml(c.id) + '">Completar</button>' : '') + (principal ? '<button type="button" class="btn-text pb-b" data-mna="trocar">Trocar</button>' : '<button type="button" class="btn-text pb-b" style="color:var(--urgente)" data-mna="tirar" data-v="' + escapeHtml(c.id) + '">Tirar</button>') + '</div>' +
    (pj && !leve ? '<div style="flex-basis:100%"><div class="saldo-data" style="margin:6px 0 2px">Quem assina pela empresa' + ((c.pj && c.pj.assinatura === 'isolada') ? ' (basta um)' : ' (em conjunto)') + ':</div>' + (reps.length ? reps.map(function(r, i){ return '<label class="ad-it" style="border:0;padding:4px 0"><input type="checkbox" data-mna="rep" data-cid="' + escapeHtml(c.id) + '" value="' + i + '"' + (sel.indexOf(i) >= 0 ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(r.nome || 'Representante ' + (i + 1)) + '</b> <small class="saldo-data">' + escapeHtml(r.cargo || '') + '</small></span></label>'; }).join('') : '<div class="saldo-data">Nenhum representante cadastrado.</div>') + '</div>' : '') + '</div>';
}
function mnResultadoHtml(){
  var r = mnS.resultado;
  return '<div class="f-sec"><div class="f-sec-t">Minuta pronta</div><div class="esq-card"><div><b>' + escapeHtml(r.nome) + '</b><small>' + Math.round(r.tamanho / 1024) + ' KB · PDF · guardada na aba Minutas</small></div></div>' +
    '<div class="pb-acts"><a class="btn btn-primary pb-b" href="' + r.url + '" target="_blank" rel="noopener" data-mna="aberto">Abrir o PDF</a><a class="btn btn-ghost pb-b" href="' + r.url + '" download="' + escapeHtml(r.nome) + '.pdf">Baixar</a></div>' +
    '<div class="saldo-data" data-ii>Confira o texto antes de imprimir ou mandar para assinatura.</div>' + (typeof dkResultadoHtml === 'function' ? dkResultadoHtml() : '') + '</div>' + mnFinHtml() + avResultadoHtml() + '<div class="f-rod-in"><button type="button" class="btn btn-ghost" data-mna="voltar">Voltar à minuta</button><button type="button" class="btn btn-ghost" data-mna="outra">Gerar outra minuta</button><button type="button" class="btn btn-primary" data-mna="fechar">Concluir</button></div>';
}
/* a minuta fica guardada (aba Minutas): o que foi escolhido, para reabrir, ajustar e gerar de novo */
function mnDocAtual(gerou){
  var c = mnCliente(), mod = QL_MODELOS.filter(function(x){ return x.id === mnS.modelo; })[0], agora = new Date().toISOString(), antes = mnS.doc || {};
  return { cid: mnS.cid, clienteNome: c ? c.nome : '', outros: mnS.outros.slice(), outrosNomes: mnS.outros.map(function(i){ var o = clienteById(i); return o ? o.nome : ''; }).filter(Boolean), modelo: mnS.modelo, titulo: mod.t + (mnS.modelo === 'acordo' && (typeof acEhExt === 'function' && acEhExt()) ? ' extrajudicial' : ''), processo: mnS.ctx.processo || (mnS.modelo === 'vistas' ? qlTitulo(mnS.f.autos) : (mnS.modelo === 'acordo' && mnS.f.ac && !(typeof acEhExt === 'function' && acEhExt()) ? qlTitulo(mnS.f.ac.autos) : '')), atendimentoId: mnS.ctx.atendimentoId || '',
    f: JSON.parse(JSON.stringify(mnS.f)), advs: mnS.advs.slice(), subs: (mnS.subs || []).slice(), titular: mnS.titular, titulares: (mnS.titulares || []).slice(), canais: mnS.canais.slice(), assinam: JSON.parse(JSON.stringify(mnS.assinam)),
    casoId: mnS.ctx.casoId || antes.casoId || '', acordoId: mnS.ctx.acordoId || antes.acordoId || '', criadoEm: antes.criadoEm || agora, atualizadoEm: agora, geradoEm: gerou ? agora : (antes.geradoEm || ''), geradas: (antes.geradas || 0) + (gerou ? 1 : 0), arquivadaEm: antes.arquivadaEm || '' };
}
function mnSalvar(gerou){
  if (!mnS.cid) return Promise.resolve();
  var id = mnS.docId || uid(), doc = mnDocAtual(gerou);
  return pbApi('/api/db/minutas/' + encodeURIComponent(id), 'PUT', doc).then(function(){
    mnS.docId = id; mnS.doc = Object.assign({ id: id }, doc);
    try{ if (typeof mnAposSalvar === 'function') mnAposSalvar(mnS.doc); }catch(e){}
    try{ if (typeof avAposSalvar === 'function') avAposSalvar(mnS.doc); }catch(e){}
  });
}
function mnGerar(){
  var r = qlMontarMinuta(mnS.modelo, mnEntrada()); if (r.faltando.length || mnS.gerando) return;
  if (mnS.modelo === 'contrato' && !mnS.semCadastro && !mnCasoDaMinuta(mnS.docId, mnS.ctx.casoId)){ mnPerguntarCadastro(); return; }   /* contrato sem honorários cadastrados: pergunta antes */
  if (mnS.modelo === 'acordo' && !mnS.semCadastro && !avAcordoDaMinuta(mnS.docId, mnS.ctx.acordoId)){ avPerguntar(); return; }   /* termo de acordo sem cadastro na aba Termos de Acordo: pergunta antes */
  var c = mnCliente(), mod = QL_MODELOS.filter(function(x){ return x.id === mnS.modelo; })[0];
  r.dados.nomeArquivo = mod.t + ' - ' + c.nome;
  mnS.gerando = true; mnS.erro = ''; var bt = qs('mn_gerar'); if (bt){ bt.disabled = true; bt.textContent = 'Gerando…'; }
  fetch('/api/minutas/pdf', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ modelo: mnS.modelo, dados: r.dados }) }).then(function(resp){
    if (!resp.ok) return resp.json().catch(function(){ return {}; }).then(function(j){ throw new Error((j.error && j.error.message) || ('Erro ' + resp.status)); });
    return resp.blob();
  }).then(function(blob){
    mnS.gerando = false; mnS.resultado = { url: URL.createObjectURL(blob), nome: r.dados.nomeArquivo, tamanho: blob.size, tipo: blob.type }; mnDesenhar();
    mnSalvar(true).catch(function(e){ console.error('guardar a minuta', e); });   // o PDF já está na tela; guardar a minuta não pode atrapalhar
  }).catch(function(e){ mnS.gerando = false; mnS.erro = 'Não consegui gerar: ' + e.message; mnDesenhar(); });
}
function mnClique(ev){
  var b = ev.target.closest ? ev.target.closest('[data-mna]') : null; if (!b || b.tagName === 'INPUT') return;
  var a = b.getAttribute('data-mna'), v = b.getAttribute('data-v') || '';
  if (a.indexOf('ac-') === 0 && typeof acClique === 'function') acClique(a, v, b);   /* termo de acordo */
  else if (a.indexOf('av-') === 0) avClique(a, v);   /* termo de acordo ligado à aba Termos de Acordo */
  else if (a === 'modelo'){ mnS.acAberta = undefined; mnS.modelo = v; mnS.erro = ''; var md = QL_MODELOS.filter(function(x){ return x.id === v; })[0]; if (md && md.max === 1) mnS.outros = []; mnDesenhar(); }
  else if (a === 'addabrir'){ var box = qs('mn_add_box'); if (box){ box.innerHTML = '<input type="text" id="mn_busca" placeholder="Digite o nome do cliente…" autocomplete="off"><div id="mn_buscalista" class="cli-sug mn-lista">' + mnSugestoesHtml() + '</div>'; var i = qs('mn_busca'); if (i) i.focus(); } }
  else if (a === 'add'){ if (mnS.outros.indexOf(v) < 0) mnS.outros.push(v); mnS.busca = ''; mnDesenhar(); }
  else if (a === 'tirar'){ mnS.outros = mnS.outros.filter(function(x){ return x !== v; }); mnDesenhar(); }
  else if (a === 'lancar') mnCadastrarHonorarios(false);
  else if (a === 'cad-gerar'){ mnFecharDlg(); mnCadastrarHonorarios(true); }
  else if (a === 'so-gerar'){ mnFecharDlg(); mnS.semCadastro = true; mnGerar(); }
  else if (a === 'cad-cancelar') mnFecharDlg();
  else if (a === 'usarinicial') mnUsarInicial();
  else if (a === 'atualizarinicial') mnAtualizarInicial();
  else if (a === 'abrircaso'){ qs('overlayMn').classList.remove('show'); var cs0 = casos.filter(function(x){ return x.id === v; })[0]; try{ if (cs0 && !cs0.doProcesso && activeTab !== 'peticoes' && typeof setActiveTab === 'function') setActiveTab('peticoes'); }catch(e){} abrirEdicao(v); }
  else if (a === 'ler'){ lpEscolher(v); }
  else if (a === 'ficha'){ mnEditarCliente({ id: v }); }
  else if (a === 'cliente'){ mnEscolherCliente(v); mnDesenhar(); }
  else if (a === 'trocar'){ mnS.cid = ''; mnS.outros = []; mnDesenhar(); }
  else if (a === 'novocli'){ mnEditarCliente({ nome: (mnS.cbusca || '').trim(), pagador: 'cliente', aoSalvar: function(c){ mnEscolherCliente(c.id); } }); }
  else if (a === 'config'){ qs('overlayMn').classList.remove('show'); if (typeof esqAbrir === 'function') esqAbrir(); }
  else if (a === 'gerar') mnGerar();
  else if (a === 'rascunho'){ mnSalvar(false).then(function(){ toast('Rascunho guardado na aba Minutas.'); }).catch(function(e){ mnS.erro = 'Não consegui guardar: ' + e.message; mnDesenhar(); }); }
  else if (a === 'voltar'){ mnS.resultado = null; mnDesenhar(); }
  else if (a === 'outra'){ mnS.resultado = null; mnS.docId = ''; mnS.doc = null; mnDesenhar(); }
  else if (a === 'fechar') qs('overlayMn').classList.remove('show');
}
(function(){
  var st = document.createElement('style');
  st.textContent = '.mn-dlg{position:absolute;inset:0;z-index:6;display:flex;align-items:flex-end;justify-content:center}.mn-dim{position:absolute;inset:0;background:rgba(15,16,17,.45)}.mn-dlgbox{position:relative;background:var(--surface,#fff);color:var(--ink);border-radius:20px;padding:16px;margin:0 12px 12px;width:min(520px,calc(100% - 24px));box-shadow:0 10px 30px rgba(0,0,0,.3);max-height:90%;overflow-y:auto}.mn-dlgbox h3{margin:0 0 6px;font-size:var(--t5,17px)}.mn-dlgbox p{margin:0 0 10px;color:var(--ink-soft)}.mn-res{background:var(--surface-2,#f1f2f6);border-radius:12px;padding:10px 12px;margin-bottom:12px;line-height:1.45}.mn-dlg-b{display:flex;flex-direction:column;gap:8px}.mn-dlg-b .btn{min-height:46px;justify-content:center}.mn-dlg-b .btn-text{min-height:40px}#overlayMn .f-rod-in{gap:8px}#overlayMn .f-rod-in .btn{min-width:0;padding-left:8px;padding-right:8px;white-space:nowrap}@media(max-width:420px){#overlayMn .f-rod-in .btn{font-size:var(--t2)}}#overlayMn #mn_cbusca,#overlayMn #mn_busca{width:100%;box-sizing:border-box;min-height:44px;padding:8px 12px}.mn-lista.cli-sug{margin:8px 0 0;border:1px solid var(--border);border-radius:12px;max-height:240px;overflow-y:auto;overscroll-behavior:contain}.mn-lista .cli-sug-item{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;width:100%;box-sizing:border-box;min-height:50px;border:0;border-bottom:1px solid var(--border);background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:9px 12px}.mn-lista .cli-sug-item:last-child{border-bottom:0}.mn-lista .cli-sug-item b{font-size:var(--t4);line-height:1.25;overflow-wrap:anywhere}.mn-lista .cli-sug-item span{white-space:normal;font-size:var(--t2);color:var(--ink-soft);line-height:1.3}.mn-lista .saldo-data{padding:10px 12px!important}' +
    '.mn-modelos{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mn-mod{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:1.5px solid var(--line,#d6d9e0);border-radius:12px;background:transparent;color:inherit;padding:10px 12px;font:inherit;cursor:pointer;min-height:64px}.mn-mod small{font-size:var(--t1);color:var(--ink-soft)}.mn-mod.on{background:#fdf1d8;border-color:#e3b25a;color:#6b4500}.mn-mod.on small{color:inherit;opacity:.85}' +
    '.mn-falta{background:#fff7e6;border:1px solid #f0d9a8;border-radius:12px;padding:10px 12px;margin:10px 0;font-size:var(--t2);color:#6b4500}.mn-falta ul{margin:4px 0 0 18px;padding:0}.mn-ok{color:#1F8A4C;font-weight:700;margin:10px 0;font-size:var(--t2)}';
  document.head.appendChild(st);
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { abrirNovo: function(){ abrirNovo(); }, pickerDefinir: function(k, ids){ pickerDefinir(k, ids); }, mnAbrir: mnAbrir, mnNova: mnNova, mnDesenhar: mnDesenhar, mnS: function(){ return mnS; }, abrirPerfilCliente: abrirPerfilCliente });
})();
