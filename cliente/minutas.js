/* Gerar minuta (perfil do cliente › botão "Gerar minuta"): procuração, procuração para vistas, declaração de hipossuficiência e contrato de honorários em PDF.
   A tela junta o que já está cadastrado (ficha do cliente, perfil dos advogados e dados do escritório; ver cliente/qualificacao.js, qlMontarMinuta) e pede só o que muda a cada minuta
   (cidade e data, autos, ação, honorários…). O PDF é gerado no servidor (POST /api/minutas/pdf, ver src/minutas.js) e abre numa folha com "Abrir" e "Baixar". Só o proprietário e os advogados veem o botão. */
var mnS = { cid: '', modelo: 'procuracao', outros: [], assinam: {}, advs: [], titular: '', canais: [], f: {}, firma: null, perfis: {}, ativos: null, ok: false, gerando: false, resultado: null, erro: '', busca: '' };

function mnPode(){ var p = typeof ppPapel === 'function' ? ppPapel() : 'proprietario'; return p === 'proprietario' || p === 'advogado'; }
function mnBotaoPerfil(){ return mnPode() ? '<button type="button" class="btn btn-ghost" data-pf="minuta">Gerar minuta</button>' : ''; }
function mnHoje(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function mnCliente(){ return clienteById(mnS.cid); }

function mnCarregar(){
  return Promise.all([pbApi('/api/db/escritorio'), pbApi('/api/minutas/ativos').catch(function(){ return null; })]).then(function(r){
    var m = {}; (r[0].docs || []).forEach(function(d){ m[d.id] = d.data || {}; });
    mnS.firma = m.firma || null; mnS.perfis = {}; Object.keys(m).forEach(function(k){ if (/^adv-/.test(k)) mnS.perfis[k] = m[k]; });
    mnS.ativos = r[1]; mnS.ok = true;
    /* padrões: advogados completos marcados; WhatsApp de quem tem; titular se só um tiver sociedade */
    var ps = mnPerfisLista();
    mnS.advs = ps.filter(function(p){ return qlAdvFaltando(p, mnS.firma).filter(function(x){ return x !== 'assinatura'; }).length === 0; }).map(function(p){ return p._id; });
    mnS.canais = ps.filter(function(p){ return qlTitulo(p.whatsapp); }).map(function(p){ return p._id; });
    var comSoc = ps.filter(function(p){ return p.sociedade && qlTitulo(p.sociedade.nome); }); if (comSoc.length === 1) mnS.titular = comSoc[0]._id;
    if (!mnS.f.local && mnS.firma && mnS.firma.local) mnS.f.local = mnS.firma.local;
    mnDesenhar();
  }).catch(function(e){ qs('overlayMnC').innerHTML = '<div class="pb-aviso">Não consegui abrir: ' + escapeHtml(e.message) + '</div>'; });
}
function mnPerfisLista(){ return Object.keys(mnS.perfis).map(function(k){ return Object.assign({ _id: k }, mnS.perfis[k]); }).sort(function(a, b){ return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); }); }
function mnProcessosDoCliente(){ try{ return auProcsDoCliente(mnS.cid).map(function(r){ return r.numero; }); }catch(e){ return []; } }

function mnAbrir(cid){
  var c = clienteById(cid); if (!c) return;
  var q = c.qual || {};   // (pessoa jurídica: sem qual; o endereço do formulário só aparece quando há pessoa física)
  mnS = { cid: cid, modelo: 'procuracao', outros: [], assinam: {}, advs: [], titular: '', canais: [], f: { data: mnHoje(), endereco: qlEnderecoLinha(q), pagamento: 'boleto', parcelas: '1' }, firma: null, perfis: {}, ativos: null, ok: false, gerando: false, resultado: null, erro: '', busca: '' };
  var ov = sgMontar('overlayMn', 'Gerar minuta'); ov.querySelector('h2').textContent = 'Gerar minuta';
  if (!ov.getAttribute('data-mn')){
    ov.setAttribute('data-mn', '1');
    ov.addEventListener('click', mnClique);
    ov.addEventListener('input', function(e){
      var t = e.target; if (!t || !t.getAttribute) return;
      var k = t.getAttribute('data-mnf'); if (k){ mnS.f[k] = t.value; mnPendencias(); return; }
      if (t.id === 'mn_busca'){ mnS.busca = t.value; var l = qs('mn_buscalista'); if (l) l.innerHTML = mnSugestoesHtml(); }
    });
    ov.addEventListener('change', function(e){
      var t = e.target; if (!t || !t.getAttribute) return;
      var a = t.getAttribute('data-mna');
      if (a === 'adv'){ var i = mnS.advs.indexOf(t.value); if (t.checked && i < 0) mnS.advs.push(t.value); if (!t.checked && i >= 0) mnS.advs.splice(i, 1); mnPendencias(); }
      else if (a === 'canal'){ var j = mnS.canais.indexOf(t.value); if (t.checked && j < 0) mnS.canais.push(t.value); if (!t.checked && j >= 0) mnS.canais.splice(j, 1); mnPendencias(); }
      else if (a === 'titular'){ mnS.titular = t.value; mnPendencias(); }
      else if (a === 'rep'){ var cid = t.getAttribute('data-cid'), cl = clienteById(cid), sel = mnAssinam(cl), n = parseInt(t.value, 10), pos = sel.indexOf(n); if (t.checked && pos < 0) sel.push(n); if (!t.checked && pos >= 0) sel.splice(pos, 1); sel.sort(function(x, y){ return x - y; }); mnS.assinam[cid] = sel; mnPendencias(); }
      else if (t.getAttribute('data-mnf') === 'pagamento'){ mnS.f.pagamento = t.value; mnDesenhar(); }
      else if (t.getAttribute('data-mnf') === 'acao' && !mnS.f.objetoResumo && t.value.trim()){ mnS.f.objetoResumo = 'propositura e acompanhamento de ' + t.value.trim(); var o = qs('mn_objeto'); if (o) o.value = mnS.f.objetoResumo; mnPendencias(); }
    });
  }
  ov.classList.add('show'); qs('overlayMnC').innerHTML = '<div class="saldo-data">Carregando…</div>'; mnCarregar();
}

function mnEntrada(){
  var c = mnCliente(), perfis = mnS.perfis, sel = function(ids){ return ids.map(function(id){ return perfis[id]; }).filter(Boolean); };
  var advs = mnS.modelo === 'contrato' ? sel(mnS.canais) : sel(mnS.advs);
  var pessoas = [c].concat(mnS.outros.map(clienteById)).filter(Boolean), assinam = {};
  pessoas.forEach(function(p){ if (qlEhPJ(p)) assinam[p.id] = mnAssinam(p); });
  return { principal: c, outros: mnS.outros.map(clienteById).filter(Boolean), advogados: advs, titular: perfis[mnS.titular] || null, firma: mnS.firma || {}, form: mnS.f, assinam: assinam };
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
  var r = qlMontarMinuta(mnS.modelo, mnEntrada()), fal = r.faltando.slice();
  if (mnS.ativos && !mnS.ativos.pronto) fal.unshift('gerador de PDF ainda não pronto');
  el.innerHTML = fal.length ? '<div class="mn-falta"><b>Falta para gerar:</b><ul>' + fal.map(function(x){ return '<li>' + escapeHtml(x) + '</li>'; }).join('') + '</ul></div>' : '<div class="mn-ok">Tudo certo para gerar.</div>';
  if (bt) bt.disabled = fal.length > 0 || mnS.gerando;
  return r;
}
function mnSugestoesHtml(){
  var q = normNome(mnS.busca || ''), usados = [mnS.cid].concat(mnS.outros);
  var l = clientes.filter(function(c){ return !c.arquivado && usados.indexOf(c.id) < 0 && (!q || normNome(c.nome).indexOf(q) >= 0); }).slice(0, 6);
  return l.length ? l.map(function(c){ var f = qlFaltando(c); return '<button type="button" class="cli-sug-item" data-mna="add" data-v="' + escapeHtml(c.id) + '"><b>' + escapeHtml(c.nome) + '</b><span>' + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'ficha completa') + '</span></button>'; }).join('') : '<div class="saldo-data" style="padding:6px 2px">Nenhum cliente com esse nome.</div>';
}
function mnCampo(id, rot, html){ return '<div class="field"><label class="field-label" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
function mnIn(k, rot, o){ o = o || {}; var id = o.id || 'mn_' + k; return mnCampo(id, rot, '<input type="' + (o.tipo || 'text') + '" id="' + id + '" data-mnf="' + k + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.list ? ' list="' + o.list + '"' : '') + ' maxlength="' + (o.max || 200) + '" autocomplete="off" value="' + escapeHtml(mnS.f[k] || '') + '"' + (o.ph ? ' placeholder="' + escapeHtml(o.ph) + '"' : '') + '>' + (o.extra || '')); }

function mnDesenhar(){
  var c = mnCliente(); if (!c){ qs('overlayMnC').innerHTML = ''; return; }
  var mod = QL_MODELOS.filter(function(x){ return x.id === mnS.modelo; })[0], perfis = mnPerfisLista(), h = '';
  if (mnS.resultado){ qs('overlayMnC').innerHTML = mnResultadoHtml(); return; }
  /* gerador */
  if (mnS.ativos && !mnS.ativos.pronto){
    var donoUser = typeof ppPapel === 'function' ? ppPapel() === 'proprietario' : true;
    h += '<div class="pb-aviso">O gerador de PDF ainda não está pronto: ' + (mnS.ativos.renderizador === 'nenhum' ? 'falta ligar o Browser Run. ' : '') + (mnS.ativos.ativos.some(function(a){ return !a.ok; }) ? 'faltam as fontes. ' : '') + (donoUser ? '<button type="button" class="btn-text" data-mna="config">Abrir Configurações › Advogados e escritório</button>' : 'O proprietário precisa ligar em Configurações.') + '</div>';
  }
  /* modelo */
  h += '<div class="f-sec"><div class="f-sec-t">Modelo</div><div class="mn-modelos">' + QL_MODELOS.map(function(m){ return '<button type="button" class="mn-mod' + (m.id === mnS.modelo ? ' on' : '') + '" data-mna="modelo" data-v="' + m.id + '"><b>' + escapeHtml(m.t) + '</b><small>' + escapeHtml(m.s) + '</small></button>'; }).join('') + '</div></div>';
  /* pessoas */
  var rotP = mod.id === 'declaracao' ? 'Declarante' : (mod.id === 'contrato' ? 'Contratantes' : 'Outorgantes');
  h += '<div class="f-sec"><div class="f-sec-t">' + rotP + '</div>' + mnPessoaHtml(c, true) + mnS.outros.map(function(id){ var o = clienteById(id); return o ? mnPessoaHtml(o, false) : ''; }).join('') +
    (mod.max > 1 && mnS.outros.length + 1 < mod.max ? '<div id="mn_add_box"><button type="button" class="btn btn-ghost pb-b" data-mna="addabrir">＋ Incluir outra pessoa (cônjuge, sócio…)</button></div>' : '') + '</div>';
  /* advogados */
  if (mod.id !== 'declaracao'){
    if (mod.id === 'contrato'){
      h += '<div class="f-sec"><div class="f-sec-t">Advogado titular (contratada)</div>' + (perfis.length ? perfis.map(function(p){ var f = qlAdvFaltando(p, mnS.firma).filter(function(x){ return x !== 'assinatura'; }); return '<label class="ad-it" style="border:0;padding:5px 0"><input type="radio" name="mn_tit" data-mna="titular" value="' + escapeHtml(p._id) + '"' + (mnS.titular === p._id ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(p.nome) + '</b> <small class="saldo-data">' + (p.sociedade && p.sociedade.nome ? '' : 'sem sociedade · ') + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'completo') + (p.assinatura ? ' · assinatura' : ' · sem assinatura') + '</small></span></label>'; }).join('') : mnSemPerfis()) + '</div>' +
        '<div class="f-sec"><div class="f-sec-t">WhatsApp dos advogados no contrato</div>' + perfis.map(function(p){ return '<label class="ad-it" style="border:0;padding:5px 0"><input type="checkbox" data-mna="canal" value="' + escapeHtml(p._id) + '"' + (mnS.canais.indexOf(p._id) >= 0 ? ' checked' : '') + (p.whatsapp ? '' : ' disabled') + '><span class="ad-t"><b>' + escapeHtml(p.nome) + '</b> <small class="saldo-data">' + escapeHtml(p.whatsapp || 'sem WhatsApp cadastrado') + '</small></span></label>'; }).join('') + '</div>';
    } else {
      h += '<div class="f-sec"><div class="f-sec-t">Advogados outorgados</div>' + (perfis.length ? perfis.map(function(p){ var f = qlAdvFaltando(p, mnS.firma).filter(function(x){ return x !== 'assinatura'; }); return '<label class="ad-it" style="border:0;padding:5px 0"><input type="checkbox" data-mna="adv" value="' + escapeHtml(p._id) + '"' + (mnS.advs.indexOf(p._id) >= 0 ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(p.nome) + '</b> <small class="saldo-data">' + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'completo') + '</small></span></label>'; }).join('') : mnSemPerfis()) + '</div>';
    }
  }
  /* dados da minuta */
  h += '<div class="f-sec"><div class="f-sec-t">Dados da minuta</div><div class="pb-dois">' + mnIn('local', 'Cidade', { max: 60 }) + mnIn('data', 'Data', { tipo: 'date' }) + '</div>' +
    (mnTemPF() ? mnIn('endereco', 'Endereço de residência', { max: 300, ph: 'Rua, n.º, bairro, cidade-UF, CEP' }) : '<div class="saldo-data">A pessoa jurídica usa o endereço da sede, do cadastro.</div>');
  if (mod.id === 'procuracao') h += mnCampo('mn_especial', 'Poderes especiais (opcional)', '<textarea id="mn_especial" rows="3" data-mnf="especial" maxlength="800" placeholder="Ex.: poderes para desistir, firmar compromisso…">' + escapeHtml(mnS.f.especial || '') + '</textarea>');
  if (mod.id === 'vistas'){ var pr = mnProcessosDoCliente(); h += mnIn('autos', 'Número dos autos', { max: 60, list: 'mn_autos', ph: '0000000-00.0000.0.00.0000', extra: '<datalist id="mn_autos">' + pr.map(function(n){ return '<option value="' + escapeHtml(n) + '">'; }).join('') + '</datalist>' }); }
  if (mod.id === 'contrato'){
    h += mnIn('acao', 'Ação', { ph: 'Ex.: Ação Anulatória de Leilão Extrajudicial' }) + mnIn('objetoResumo', 'Resumo do objeto', { id: 'mn_objeto', max: 300, ph: 'Ex.: propositura e acompanhamento de Ação Anulatória' }) +
      mnIn('foro', 'Foro', { max: 80, ph: mnS.f.local || 'Cidade' }) +
      '<div class="pb-dois">' + mnIn('total', 'Honorários (R$)', { mode: 'decimal', max: 16, ph: '70.000,00' }) + mnIn('parcelas', 'Parcelas', { mode: 'numeric', max: 3 }) + '</div>' + mnIn('primeiroVencimento', 'Primeiro vencimento', { tipo: 'date' }) +
      mnCampo('mn_pag', 'Forma de pagamento', '<select id="mn_pag" class="filter-select" style="width:100%" data-mnf="pagamento"><option value="boleto"' + (mnS.f.pagamento === 'boleto' ? ' selected' : '') + '>Boleto</option><option value="pix"' + (mnS.f.pagamento === 'pix' ? ' selected' : '') + '>Pix</option><option value="cartao"' + (mnS.f.pagamento === 'cartao' ? ' selected' : '') + '>Cartão</option></select>') +
      (mnS.f.pagamento === 'pix' ? mnIn('chavePix', 'Chave Pix', { max: 120 }) : '');
  }
  h += '</div><div id="mn_pend"></div>' + (mnS.erro ? '<div class="form-error">' + escapeHtml(mnS.erro) + '</div>' : '') +
    '<div class="f-rod-in"><button type="button" class="btn btn-ghost" data-mna="fechar">Fechar</button><button type="button" class="btn btn-primary" data-mna="gerar" id="mn_gerar">' + (mnS.gerando ? 'Gerando…' : 'Gerar PDF') + '</button></div>';
  qs('overlayMnC').innerHTML = h; mnPendencias();
}
function mnSemPerfis(){ return '<div class="saldo-data">Nenhum advogado cadastrado ainda. O proprietário cadastra em Configurações › Advogados e escritório.</div>'; }
function mnPessoaHtml(c, principal){
  var pj = qlEhPJ(c), sel = pj ? mnAssinam(c) : [], f = pj ? qlPJFaltando(c, sel) : qlFaltando(c);
  var reps = pj ? ((c.pj && c.pj.representantes) || []) : [];
  return '<div class="esq-card" style="flex-wrap:wrap"><div><b>' + escapeHtml(c.nome) + '</b>' + (pj ? '<small class="saldo-data">pessoa jurídica' + (c.pj && c.pj.cnpj ? ' · ' + escapeHtml(c.pj.cnpj) : '') + '</small>' : '') + '<small class="' + (f.length ? 'esq-falta' : 'esq-ok') + '">' + (f.length ? 'falta: ' + escapeHtml(f.join('; ')) : 'ficha completa') + '</small></div>' +
    '<div style="display:flex;gap:6px;flex-shrink:0">' + (f.length ? '<button type="button" class="btn btn-ghost pb-b" data-mna="ficha" data-v="' + escapeHtml(c.id) + '">Completar</button>' : '') + (principal ? '' : '<button type="button" class="btn-text pb-b" style="color:var(--urgente)" data-mna="tirar" data-v="' + escapeHtml(c.id) + '">Tirar</button>') + '</div>' +
    (pj ? '<div style="flex-basis:100%"><div class="saldo-data" style="margin:6px 0 2px">Quem assina pela empresa' + ((c.pj && c.pj.assinatura === 'isolada') ? ' (basta um)' : ' (em conjunto)') + ':</div>' + (reps.length ? reps.map(function(r, i){ return '<label class="ad-it" style="border:0;padding:4px 0"><input type="checkbox" data-mna="rep" data-cid="' + escapeHtml(c.id) + '" value="' + i + '"' + (sel.indexOf(i) >= 0 ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(r.nome || 'Representante ' + (i + 1)) + '</b> <small class="saldo-data">' + escapeHtml(r.cargo || '') + '</small></span></label>'; }).join('') : '<div class="saldo-data">Nenhum representante cadastrado.</div>') + '</div>' : '') + '</div>';
}
function mnResultadoHtml(){
  var r = mnS.resultado;
  return '<div class="f-sec"><div class="f-sec-t">Minuta pronta</div><div class="esq-card"><div><b>' + escapeHtml(r.nome) + '</b><small>' + Math.round(r.tamanho / 1024) + ' KB · PDF</small></div></div>' +
    '<div class="pb-acts"><a class="btn btn-primary pb-b" href="' + r.url + '" target="_blank" rel="noopener" data-mna="aberto">Abrir o PDF</a><a class="btn btn-ghost pb-b" href="' + r.url + '" download="' + escapeHtml(r.nome) + '.pdf">Baixar</a></div>' +
    '<div class="saldo-data">Confira o texto antes de imprimir ou mandar para assinatura.</div></div><div class="f-rod-in"><button type="button" class="btn btn-ghost" data-mna="outra">Gerar outra minuta</button><button type="button" class="btn btn-ghost" data-mna="fechar">Fechar</button></div>';
}
function mnGerar(){
  var r = qlMontarMinuta(mnS.modelo, mnEntrada()); if (r.faltando.length || mnS.gerando) return;
  var c = mnCliente(), mod = QL_MODELOS.filter(function(x){ return x.id === mnS.modelo; })[0];
  r.dados.nomeArquivo = mod.t + ' - ' + c.nome;
  mnS.gerando = true; mnS.erro = ''; var bt = qs('mn_gerar'); if (bt){ bt.disabled = true; bt.textContent = 'Gerando…'; }
  fetch('/api/minutas/pdf', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ modelo: mnS.modelo, dados: r.dados }) }).then(function(resp){
    if (!resp.ok) return resp.json().catch(function(){ return {}; }).then(function(j){ throw new Error((j.error && j.error.message) || ('Erro ' + resp.status)); });
    return resp.blob();
  }).then(function(blob){
    mnS.gerando = false; mnS.resultado = { url: URL.createObjectURL(blob), nome: r.dados.nomeArquivo, tamanho: blob.size, tipo: blob.type }; mnDesenhar();
  }).catch(function(e){ mnS.gerando = false; mnS.erro = 'Não consegui gerar: ' + e.message; mnDesenhar(); });
}
function mnClique(ev){
  var b = ev.target.closest ? ev.target.closest('[data-mna]') : null; if (!b || b.tagName === 'INPUT') return;
  var a = b.getAttribute('data-mna'), v = b.getAttribute('data-v') || '';
  if (a === 'modelo'){ mnS.modelo = v; mnS.erro = ''; if (v === 'declaracao') mnS.outros = []; mnDesenhar(); }
  else if (a === 'addabrir'){ var box = qs('mn_add_box'); if (box){ box.innerHTML = '<input type="text" id="mn_busca" placeholder="Digite o nome do cliente…" autocomplete="off"><div id="mn_buscalista" class="cli-sug">' + mnSugestoesHtml() + '</div>'; var i = qs('mn_busca'); if (i) i.focus(); } }
  else if (a === 'add'){ if (mnS.outros.indexOf(v) < 0) mnS.outros.push(v); mnS.busca = ''; mnDesenhar(); }
  else if (a === 'tirar'){ mnS.outros = mnS.outros.filter(function(x){ return x !== v; }); mnDesenhar(); }
  else if (a === 'ficha'){ abrirClienteEdit({ id: v, aoSalvar: function(){ mnDesenhar(); } }); }
  else if (a === 'config'){ qs('overlayMn').classList.remove('show'); if (typeof esqAbrir === 'function') esqAbrir(); }
  else if (a === 'gerar') mnGerar();
  else if (a === 'outra'){ mnS.resultado = null; mnDesenhar(); }
  else if (a === 'fechar') qs('overlayMn').classList.remove('show');
}
(function(){
  var st = document.createElement('style');
  st.textContent = '.mn-modelos{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mn-mod{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:1.5px solid var(--line,#d6d9e0);border-radius:12px;background:transparent;color:inherit;padding:10px 12px;font:inherit;cursor:pointer;min-height:64px}.mn-mod small{font-size:var(--t1);color:var(--ink-soft)}.mn-mod.on{background:#fdf1d8;border-color:#e3b25a;color:#6b4500}.mn-mod.on small{color:inherit;opacity:.85}' +
    '.mn-falta{background:#fff7e6;border:1px solid #f0d9a8;border-radius:12px;padding:10px 12px;margin:10px 0;font-size:var(--t2);color:#6b4500}.mn-falta ul{margin:4px 0 0 18px;padding:0}.mn-ok{color:#1F8A4C;font-weight:700;margin:10px 0;font-size:var(--t2)}';
  document.head.appendChild(st);
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { mnAbrir: mnAbrir, mnS: function(){ return mnS; }, abrirPerfilCliente: abrirPerfilCliente });
})();
