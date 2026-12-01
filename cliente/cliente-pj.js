/* Cliente PESSOA JURÍDICA no cadastro (dentro de "Qualificação para procurações e contratos"): escolher Pessoa física / Pessoa jurídica; para a jurídica, CNPJ, sede, tratamento
   (A empresa / O sindicato), como assinam (em conjunto ou isolada) e a lista de representantes legais (um ou mais: presidente e vice-presidente, diretores…).
   Guardado em cliente.tipoPessoa = 'pj' e cliente.pj (ver cliente/qualificacao.js); o nome do cliente é a razão social. Ganchos em cliente/cliente-ficha.js
   (cfqPreencher, cfqValidar, cfqAplicar, cfqPerfilHtml). Na hora de gerar a minuta, quem assina é escolhido em cliente/minutas.js. */
var cpjTipo = 'pf', cpjReps = [], cpjGenero = 'F', cpjAssin = 'conjunta';

function cpjHtml(){
  return esqCampo('cpj_cnpj', 'CNPJ', '<input type="text" id="cpj_cnpj" inputmode="numeric" maxlength="18" placeholder="00.000.000/0001-00" autocomplete="off">') +
    '<div class="saldo-data" style="margin:-4px 0 8px">O nome do cliente, lá em cima, é a razão social da empresa.</div>' +
    '<div class="field"><label class="field-label">Tratamento no texto das minutas</label><div class="segmented" id="cpj_gen"><button type="button" class="seg-btn" data-cpj="gen" data-value="F">A (empresa, cooperativa…)</button><button type="button" class="seg-btn" data-cpj="gen" data-value="M">O (sindicato, banco…)</button></div></div>' +
    '<div class="f-sec-t" style="margin-top:8px">Sede</div>' + esqEndHtml('cpjs', {}) +
    '<div class="f-sec-t" style="margin-top:12px">Representantes legais</div>' +
    '<div class="field"><label class="field-label">Como assinam</label><div class="segmented" id="cpj_ass"><button type="button" class="seg-btn" data-cpj="ass" data-value="conjunta">Em conjunto</button><button type="button" class="seg-btn" data-cpj="ass" data-value="isolada">Cada um sozinho</button></div>' +
    '<div class="saldo-data">Em conjunto: todos os escolhidos assinam e o texto diz “neste ato representada, em conjunto, por…” (ex.: presidente e vice-presidente). Sozinho: basta um (a minuta usa o primeiro, e você escolhe outro ao gerar).</div></div>' +
    '<div id="cpj_reps"></div><div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-cpj="addrep">＋ Adicionar representante</button></div><datalist id="cpj_cargos">' + QL_CARGOS.map(function(c){ return '<option value="' + c + '">'; }).join('') + '</datalist><div class="saldo-data" id="cpj_previa"></div>';
}
function cpjRepVazio(){ return { cargo: '', nome: '', sexo: '', nacionalidade: '', estadoCivil: '', profissao: '', cpf: '', rg: '', rgOrgao: '', endereco: '' }; }
function cpjCampoRep(i, f, rot, tipo, extra){ return '<div class="field"><label class="field-label">' + rot + '</label><input type="text" data-cpjr="' + i + ':' + f + '" ' + (extra || '') + ' autocomplete="off" value="' + escapeHtml(cpjReps[i][f] || '') + '"></div>'; }
function cpjRepsHtml(){
  return cpjReps.map(function(r, i){
    var sx = qlSexo(r);
    return '<div class="esq-card cpj-rep" style="flex-direction:column;align-items:stretch"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>Representante ' + (i + 1) + '</b>' + (cpjReps.length > 1 ? '<button type="button" class="btn-text pb-b" style="color:var(--urgente)" data-cpj="delrep" data-i="' + i + '">Remover</button>' : '') + '</div>' +
      '<div class="pb-dois">' + cpjCampoRep(i, 'cargo', 'Cargo', 'text', 'list="cpj_cargos" maxlength="60" placeholder="Ex.: Presidente"') + cpjCampoRep(i, 'nome', 'Nome completo', 'text', 'maxlength="120"') + '</div>' +
      '<div class="field"><label class="field-label">Sexo (para o texto)</label><div class="segmented"><button type="button" class="seg-btn' + (sx === 'M' ? ' active' : '') + '" data-cpj="repsexo" data-i="' + i + '" data-value="M">Masculino</button><button type="button" class="seg-btn' + (sx === 'F' ? ' active' : '') + '" data-cpj="repsexo" data-i="' + i + '" data-value="F">Feminino</button></div></div>' +
      '<div class="pb-dois">' + cpjCampoRep(i, 'nacionalidade', 'Nacionalidade', 'text', 'maxlength="40" placeholder="brasileiro(a)"') +
        '<div class="field"><label class="field-label">Estado civil</label><select class="filter-select" style="width:100%" data-cpjr="' + i + ':estadoCivil"><option value="">Não informado</option>' + QL_ESTADOS.map(function(e){ var t = sx === 'F' ? e[2] : e[1]; return '<option value="' + e[0] + '"' + (r.estadoCivil === e[0] ? ' selected' : '') + '>' + t.charAt(0).toUpperCase() + t.slice(1) + '</option>'; }).join('') + '</select></div></div>' +
      cpjCampoRep(i, 'profissao', 'Profissão', 'text', 'maxlength="80"') +
      '<div class="pb-dois">' + cpjCampoRep(i, 'cpf', 'CPF', 'text', 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00"') + cpjCampoRep(i, 'rg', 'RG (número)', 'text', 'maxlength="30"') + '</div>' +
      cpjCampoRep(i, 'rgOrgao', 'Órgão emissor do RG', 'text', 'maxlength="20" placeholder="Ex.: SSP/GO"') +
      cpjCampoRep(i, 'endereco', 'Endereço de residência (opcional)', 'text', 'maxlength="300" placeholder="Só se a minuta precisar dizer onde reside"') + '</div>';
  }).join('');
}
function cpjMarca(id, v){ Array.prototype.forEach.call(document.querySelectorAll('#' + id + ' .seg-btn'), function(b){ b.classList.toggle('active', b.getAttribute('data-value') === v); }); }
function cpjAplicarTipo(){
  var pj = cpjTipo === 'pj', a = qs('cfq_pfwrap'), b = qs('cfq_pjwrap'); if (a) a.hidden = pj; if (b) b.hidden = !pj;
  Array.prototype.forEach.call(document.querySelectorAll('#cfq_tipo .seg-btn'), function(x){ x.classList.toggle('active', x.getAttribute('data-value') === cpjTipo); });
  var n = qs('cliNomeInput'), l = n && n.parentNode ? n.parentNode.querySelector('label') : null; if (l) l.textContent = pj ? 'Razão social' : 'Nome completo';
  if (pj){ cpjMarca('cpj_gen', cpjGenero); cpjMarca('cpj_ass', cpjAssin); var r = qs('cpj_reps'); if (r) r.innerHTML = cpjRepsHtml(); cpjAtualizar(); } else cfqAtualizarPrevia();
}
function cpjPreencher(c){
  cpjTipo = qlEhPJ(c) ? 'pj' : 'pf'; var p = (c && c.pj) || {};
  cpjGenero = p.genero === 'M' ? 'M' : 'F'; cpjAssin = p.assinatura === 'isolada' ? 'isolada' : 'conjunta';
  cpjReps = JSON.parse(JSON.stringify(p.representantes || [])); if (!cpjReps.length) cpjReps = [cpjRepVazio()];
  cfqSet('cpj_cnpj', p.cnpj); var e = p.end || {}; cfqSet('cpjs_cep', e.cep); cfqSet('cpjs_log', e.logradouro); cfqSet('cpjs_num', e.numero); cfqSet('cpjs_comp', e.complemento); cfqSet('cpjs_bai', e.bairro); cfqSet('cpjs_cid', e.cidade); cfqSet('cpjs_uf', e.uf);
  var m = qs('cpjs_cep_msg'); if (m) m.textContent = '';
  cpjAplicarTipo();
}
function cpjLer(){ return { cnpj: cfqV('cpj_cnpj'), genero: cpjGenero, assinatura: cpjAssin, end: esqLerEnd('cpjs'), representantes: cpjReps }; }
function cpjClienteAtual(){ return { nome: cfqV('cliNomeInput') || 'Razão social', tipoPessoa: 'pj', pj: qlPJLimpar(cpjLer()) }; }
function cpjAtualizar(){
  var c = cpjClienteAtual(), fal = qlPJFaltando(c), r = qs('cfqResumo'), p = qs('cpj_previa'), reps = c.pj.representantes;
  if (r) r.textContent = fal.length ? '· falta: ' + fal.join('; ') : '· completa';
  if (p) p.innerHTML = '<b>Como sai na minuta:</b> ' + escapeHtml(c.nome + ', pessoa jurídica de direito privado, inscrita no CNPJ sob o n.º ' + (qlCnpjMascara(c.pj.cnpj) || '…') + ', com sede na ' + (qlEnderecoLinha(c.pj.end) || '…') + ', neste ato representada' + (c.pj.assinatura !== 'isolada' && reps.length > 1 ? ', em conjunto,' : '') + ' por ' + (reps.length ? reps.map(function(x, k){ return (k ? (k === reps.length - 1 ? ', e por ' : ', por ') : '') + (qlSexo(x) === 'F' ? 'sua' : 'seu') + ' ' + (x.cargo || 'representante') + ', ' + (x.nome || '…'); }).join('') : '…') + '…') + (fal.length ? '<br><span style="color:#8a5a00">Falta: ' + escapeHtml(fal.join('; ')) + '.</span>' : '');
}
function cpjValidar(){
  if (cpjTipo !== 'pj') return '';
  var ab = function(){ cfqAbrir(); };
  var cnpj = cfqV('cpj_cnpj'); if (qlDigitos(cnpj).length && !qlCnpjValido(cnpj)){ ab(); return 'O CNPJ não confere. Confira os números (ou apague o campo para salvar sem CNPJ).'; }
  var cep = cfqV('cpjs_cep'); if (qlDigitos(cep).length && qlDigitos(cep).length !== 8){ ab(); return 'O CEP da sede deve ter 8 números.'; }
  for (var i = 0; i < cpjReps.length; i++) if (qlDigitos(cpjReps[i].cpf).length && !qlCpfValido(cpjReps[i].cpf)){ ab(); return 'O CPF do representante ' + (i + 1) + ' não confere.'; }
  return '';
}
/* linhas do perfil do cliente pessoa jurídica */
function cpjPerfilHtml(c){
  var p = c.pj || {}, fal = qlPJFaltando(c), reps = p.representantes || [];
  var l = function(rot, v){ return '<div class="cli-linha"><span class="l">' + rot + '</span><span>' + v + '</span></div>'; };
  return l('Pessoa jurídica', escapeHtml(qlCnpjMascara(p.cnpj) || 'sem CNPJ')) + l('Sede', escapeHtml(qlEnderecoLinha(p.end || {}) || '—')) +
    l('Representantes', reps.length ? reps.map(function(r){ return escapeHtml([r.cargo, r.nome].filter(Boolean).join(': ')); }).join('<br>') + '<br><small class="saldo-data">' + (p.assinatura === 'isolada' ? 'assina cada um sozinho' : 'assinam em conjunto') + '</small>' : '—') +
    (fal.length ? l('Minutas', '<span style="color:#8a5a00">falta: ' + escapeHtml(fal.join('; ')) + '</span>') : l('Minutas', '<span style="color:#1F8A4C">dados completos</span>'));
}
(function(){
  var box = qs('cfqBox'), pf = qs('cfq_pfwrap'), pjw = qs('cfq_pjwrap'); if (pjw && !pjw.innerHTML) pjw.innerHTML = cpjHtml();
  var ov = qs('overlayClienteEdit'); if (!ov) return;
  ov.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-cpj]') : null; if (!b) return;
    var a = b.getAttribute('data-cpj'), v = b.getAttribute('data-value'), i = parseInt(b.getAttribute('data-i'), 10);
    if (a === 'tipo'){ cpjTipo = v; if (v === 'pj' && !cpjReps.length) cpjReps = [cpjRepVazio()]; cpjAplicarTipo(); }
    else if (a === 'gen'){ cpjGenero = v; cpjMarca('cpj_gen', v); cpjAtualizar(); }
    else if (a === 'ass'){ cpjAssin = v; cpjMarca('cpj_ass', v); cpjAtualizar(); }
    else if (a === 'addrep'){ cpjReps.push(cpjRepVazio()); qs('cpj_reps').innerHTML = cpjRepsHtml(); cpjAtualizar(); }
    else if (a === 'delrep'){ cpjReps.splice(i, 1); if (!cpjReps.length) cpjReps = [cpjRepVazio()]; qs('cpj_reps').innerHTML = cpjRepsHtml(); cpjAtualizar(); }
    else if (a === 'repsexo'){
      var r = cpjReps[i]; r.sexo = qlSexo(r) === v ? '' : v;
      var padrao = ['brasileiro', 'brasileira']; if (!qlTitulo(r.nacionalidade) || padrao.indexOf(qlTitulo(r.nacionalidade)) >= 0) r.nacionalidade = qlNacionalidadePadrao(r.sexo);
      qs('cpj_reps').innerHTML = cpjRepsHtml(); cpjAtualizar();
    }
  });
  var mudou = function(ev){
    var t = ev.target; if (!t) return;
    var k = t.getAttribute && t.getAttribute('data-cpjr');
    if (k){ var p = k.split(':'), i = parseInt(p[0], 10), f = p[1]; if (cpjReps[i]){ if (f === 'cpf') t.value = qlCpfMascara(t.value); cpjReps[i][f] = t.value; cpjAtualizar(); } return; }
    if (t.id === 'cpj_cnpj'){ t.value = qlCnpjMascara(t.value); cpjAtualizar(); }
    else if (t.id === 'cpjs_cep'){ t.value = qlCepMascara(t.value); if (qlDigitos(t.value).length === 8) cfqBuscarCep(t.value, 'cpjs'); cpjAtualizar(); }
    else if (/^cpjs_/.test(t.id) || t.id === 'cliNomeInput') { if (cpjTipo === 'pj') cpjAtualizar(); }
  };
  ov.addEventListener('input', mudou); ov.addEventListener('change', mudou);
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { cpjPerfilHtml: cpjPerfilHtml, qlPJParaMinuta: qlPJParaMinuta, qlPJFaltando: qlPJFaltando });
})();
