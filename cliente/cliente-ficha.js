/* Ficha ampliada do cliente: a seção "Qualificação para procurações e contratos" no cadastro do cliente (sexo, nacionalidade, estado civil, profissão,
   CPF, RG e órgão, endereço com CEP) e o resumo no perfil. A parte pura (CPF, endereço, concordância de gênero) está em cliente/qualificacao.js.
   Tudo é opcional: o cliente continua podendo ser cadastrado só com o nome; a seção mostra o que ainda falta para a minuta sair completa.
   Ganchos no cadastro: abrirClienteEdit → cfqPreencher(c); salvar → cfqValidar() e cfqLer(); perfil → cfqPerfilHtml(c). */
var cfqSexo = '';

function cfqCampo(id, rot, html, extra){ return '<div class="field' + (extra ? ' ' + extra : '') + '"><label class="field-label" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
function cfqSecaoHtml(){
  return '<div id="cfqBox" class="cfq"><div class="f-sec-t">Qualificação para procurações e contratos <small class="saldo-data" id="cfqResumo"></small></div>' +
    '<div class="saldo-data" style="margin:0 0 8px">Serve para preencher a procuração, a declaração e o contrato sem digitar de novo. O sexo é escolhido por você (não é deduzido do nome) e só concorda o texto: brasileiro/brasileira, casado/casada, portador/portadora.</div>' +
    '<div class="field"><label class="field-label">Tipo de cliente</label><div class="segmented" id="cfq_tipo"><button type="button" class="seg-btn active" data-cpj="tipo" data-value="pf">Pessoa física</button><button type="button" class="seg-btn" data-cpj="tipo" data-value="pj">Pessoa jurídica</button></div></div>' +
    '<div id="cfq_pfwrap">' +
    '<div class="field"><label class="field-label">Sexo (para o texto das minutas)</label><div class="segmented" id="cfq_sexo"><button type="button" class="seg-btn" data-cfq="sexo" data-value="M">Masculino</button><button type="button" class="seg-btn" data-cfq="sexo" data-value="F">Feminino</button></div></div>' +
    '<div class="pb-dois">' + cfqCampo('cfq_nac', 'Nacionalidade', '<input type="text" id="cfq_nac" maxlength="40" placeholder="brasileiro(a)" autocomplete="off">') +
      cfqCampo('cfq_ec', 'Estado civil', '<select id="cfq_ec" class="filter-select" style="width:100%"><option value="">Não informado</option>' + QL_ESTADOS.map(function(e){ return '<option value="' + e[0] + '">' + e[1].charAt(0).toUpperCase() + e[1].slice(1) + '</option>'; }).join('') + '</select>') + '</div>' +
    cfqCampo('cfq_prof', 'Profissão', '<input type="text" id="cfq_prof" maxlength="80" placeholder="Ex.: produtor rural, comerciante, aposentada" autocomplete="off">') +
    '<div class="pb-dois">' + cfqCampo('cfq_cpf', 'CPF', '<input type="text" id="cfq_cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off">') +
      cfqCampo('cfq_rg', 'RG (número)', '<input type="text" id="cfq_rg" maxlength="30" placeholder="1234567" autocomplete="off">') + '</div>' +
    cfqCampo('cfq_org', 'Órgão emissor do RG', '<input type="text" id="cfq_org" maxlength="20" list="cfq_orgaos" placeholder="Ex.: SSP/GO" autocomplete="off"><datalist id="cfq_orgaos">' + QL_ORGAOS.map(function(o){ return '<option value="' + o + '/GO">'; }).join('') + '</datalist>') +
    '<div class="f-sec-t" style="margin-top:12px">Endereço</div>' +
    cfqCampo('cfq_cep', 'CEP', '<input type="text" id="cfq_cep" inputmode="numeric" maxlength="10" placeholder="00.000-000" autocomplete="off"><div class="saldo-data" id="cfq_cep_msg"></div>') +
    cfqCampo('cfq_log', 'Rua, avenida ou fazenda', '<input type="text" id="cfq_log" maxlength="120" placeholder="Ex.: Rua das Flores" autocomplete="off">') +
    '<div class="pb-dois">' + cfqCampo('cfq_num', 'Número', '<input type="text" id="cfq_num" maxlength="12" placeholder="100 ou s/n" autocomplete="off">') + cfqCampo('cfq_comp', 'Complemento', '<input type="text" id="cfq_comp" maxlength="60" placeholder="Qd. 1, Lt. 2, apto 3" autocomplete="off">') + '</div>' +
    cfqCampo('cfq_bai', 'Bairro ou setor', '<input type="text" id="cfq_bai" maxlength="60" autocomplete="off">') +
    '<div class="pb-dois">' + cfqCampo('cfq_cid', 'Cidade', '<input type="text" id="cfq_cid" maxlength="60" autocomplete="off">') + cfqCampo('cfq_uf', 'UF', '<select id="cfq_uf" class="filter-select" style="width:100%"><option value=""></option>' + QL_UFS.map(function(u){ return '<option>' + u + '</option>'; }).join('') + '</select>') + '</div>' +
    '<div class="saldo-data" id="cfq_previa"></div></div><div id="cfq_pjwrap" hidden></div><div class="f-sec-t" style="margin-top:14px">Outras informações</div></div>';
}
function cfqV(id){ var e = qs(id); return e ? e.value : ''; }
function cfqSet(id, v){ var e = qs(id); if (e) e.value = v == null ? '' : v; }
function cfqMarcaSexo(){
  Array.prototype.forEach.call(document.querySelectorAll('#cfq_sexo .seg-btn'), function(b){ b.classList.toggle('active', b.getAttribute('data-value') === cfqSexo); });
  /* os rótulos do estado civil concordam com o sexo escolhido (sem sexo: "casado(a)") */
  Array.prototype.forEach.call(document.querySelectorAll('#cfq_ec option'), function(o){
    var e = QL_ESTADOS.filter(function(x){ return x[0] === o.value; })[0]; if (!e) return;
    var t = cfqSexo === 'F' ? e[2] : (cfqSexo === 'M' ? e[1] : (e[1] !== e[2] ? e[1].replace(/o( |$)/, '(a)$1') : e[1])); o.textContent = t.charAt(0).toUpperCase() + t.slice(1);
  });
}
function cfqLerCampos(){ return { sexo: cfqSexo, nacionalidade: cfqV('cfq_nac'), estadoCivil: cfqV('cfq_ec'), profissao: cfqV('cfq_prof'), cpf: cfqV('cfq_cpf'), rg: cfqV('cfq_rg'), rgOrgao: cfqV('cfq_org'), cep: cfqV('cfq_cep'), logradouro: cfqV('cfq_log'), numero: cfqV('cfq_num'), complemento: cfqV('cfq_comp'), bairro: cfqV('cfq_bai'), cidade: cfqV('cfq_cid'), uf: cfqV('cfq_uf') }; }
/* uma frase com o que ainda falta e a prévia de como sai no texto da minuta */
function cfqAtualizarPrevia(){
  if (cpjTipo === 'pj'){ cpjAtualizar(); return; }
  var q = qlLimpar(cfqLerCampos()), fal = qlFaltando({ qual: q }), r = qs('cfqResumo'), p = qs('cfq_previa');
  var tem = Object.keys(q).some(function(k){ return !!q[k]; });
  if (r) r.textContent = !tem ? '' : (fal.length ? '· falta: ' + fal.join(', ') : '· completa');
  if (p){
    var m = qlParaMinuta({ nome: cfqV('cliNomeInput') || 'Nome do cliente', qual: q }), x = m.pessoa;
    p.innerHTML = !tem ? '' : '<b>Como sai na minuta:</b> ' + escapeHtml(x.nome + [x.nacionalidade, x.estadoCivil, x.profissao].filter(Boolean).map(function(t){ return ', ' + t; }).join('') + (x.rg ? ', portador' + (x.sexo === 'F' ? 'a' : '') + ' do RG com o n.º ' + x.rg : '') + (x.cpf ? ', inscrit' + (x.sexo === 'F' ? 'a' : 'o') + ' no CPF sob o n.º ' + x.cpf : '') + (m.endereco ? ', residente e domiciliad' + (x.sexo === 'F' ? 'a' : 'o') + ' na ' + m.endereco : '') + '.') + (fal.length ? '<br><span style="color:#8a5a00">Falta: ' + escapeHtml(fal.join(', ')) + '.</span>' : '');
  }
}
function cfqPreencher(c){
  var q = (c && c.qual) || {}; cfqSexo = qlSexo(q); cfqMarcaSexo();
  cfqSet('cfq_nac', q.nacionalidade); cfqSet('cfq_ec', q.estadoCivil); cfqSet('cfq_prof', q.profissao); cfqSet('cfq_cpf', q.cpf); cfqSet('cfq_rg', q.rg); cfqSet('cfq_org', q.rgOrgao);
  cfqSet('cfq_cep', q.cep); cfqSet('cfq_log', q.logradouro); cfqSet('cfq_num', q.numero); cfqSet('cfq_comp', q.complemento); cfqSet('cfq_bai', q.bairro); cfqSet('cfq_cid', q.cidade); cfqSet('cfq_uf', q.uf);
  var m = qs('cfq_cep_msg'); if (m) m.textContent = '';
  try{ cpjPreencher(c); }catch(e){ console.error('cliente pessoa jurídica', e); }   // alterna o formulário (física/jurídica) e atualiza a prévia
  cfqAtualizarPrevia();
}
/* grava a qualificação no cliente: pessoa jurídica em cliente.pj (o PF fica guardado), pessoa física em cliente.qual; nada é criado se tudo estiver vazio */
function cfqAplicar(obj, atual){
  if (cpjTipo === 'pj'){ obj.tipoPessoa = 'pj'; obj.pj = qlPJLimpar(cpjLer()); return; }
  if (atual && atual.tipoPessoa === 'pj') obj.tipoPessoa = 'pf';
  var q = cfqLer(atual); if (q) obj.qual = q;
}
/* devolve o texto do erro (ou '' se pode salvar) */
function cfqAbrir(){ var b = qs('cfqBox'), d = b && b.closest ? b.closest('details') : null; if (d) d.open = true; }
function cfqValidar(){
  if (cpjTipo === 'pj') return cpjValidar();
  var cpf = cfqV('cfq_cpf'); if (qlDigitos(cpf).length && !qlCpfValido(cpf)) { cfqAbrir(); return 'O CPF não confere. Confira os números (ou apague o campo para salvar sem CPF).'; }
  var cep = cfqV('cfq_cep'); if (qlDigitos(cep).length && qlDigitos(cep).length !== 8) { cfqAbrir(); return 'O CEP deve ter 8 números.'; }
  return '';
}
/* o que gravar em cliente.qual: nada, se tudo estiver vazio e o cliente nunca teve ficha */
function cfqLer(atual){
  var q = qlLimpar(cfqLerCampos()), tem = Object.keys(q).some(function(k){ return !!q[k]; });
  return (tem || (atual && atual.qual)) ? q : null;
}
/* linhas do perfil do cliente */
function cfqPerfilHtml(c){
  if (qlEhPJ(c)) return cpjPerfilHtml(c);
  var q = c.qual || {}, tem = Object.keys(q).some(function(k){ return !!q[k]; }), fal = qlFaltando(c), m = qlParaMinuta(c);
  var l = function(rot, v){ return '<div class="cli-linha"><span class="l">' + rot + '</span><span>' + v + '</span></div>'; };
  if (!tem) return l('Qualificação', '<span style="color:var(--ink-soft)">não preenchida (CPF, RG, estado civil, endereço…)</span>');
  return l('CPF · RG', escapeHtml([m.pessoa.cpf, m.pessoa.rg].filter(Boolean).join(' · ') || '—')) +
    l('Estado civil', escapeHtml([m.pessoa.nacionalidade, m.pessoa.estadoCivil, m.pessoa.profissao].filter(Boolean).join(' · ') || '—')) +
    l('Endereço', escapeHtml(m.endereco || '—')) +
    (fal.length ? l('Minutas', '<span style="color:#8a5a00">falta: ' + escapeHtml(fal.join(', ')) + '</span>') : l('Minutas', '<span style="color:#1F8A4C">dados completos</span>'));
}
(function(){
  /* dentro do "Mais detalhes" do cadastro (que já abre sozinho quando há algo preenchido) */
  var sum = document.querySelector('#overlayClienteEdit details.f-mais summary small');
  if (sum && sum.textContent.indexOf('qualificação') < 0) sum.textContent = 'qualificação para minutas · ' + sum.textContent;
  var alvo = document.querySelector('#overlayClienteEdit details.f-mais > summary');
  if (alvo && !qs('cfqBox')) alvo.insertAdjacentHTML('afterend', cfqSecaoHtml());
  var ov = qs('overlayClienteEdit'); if (!ov) return;
  ov.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-cfq="sexo"]') : null; if (!b) return;
    var v = b.getAttribute('data-value'); cfqSexo = cfqSexo === v ? '' : v; cfqMarcaSexo();
    var nac = qs('cfq_nac'), padrao = [qlNacionalidadePadrao('M'), qlNacionalidadePadrao('F')];
    if (nac && (!nac.value.trim() || padrao.indexOf(nac.value.trim()) >= 0)) nac.value = qlNacionalidadePadrao(cfqSexo);
    cfqAtualizarPrevia();
  });
  ov.addEventListener('input', function(ev){
    var t = ev.target; if (!t || !t.id) return;
    if (t.id === 'cfq_cpf'){ t.value = qlCpfMascara(t.value); }
    if (t.id === 'cfq_cep'){ t.value = qlCepMascara(t.value); if (qlDigitos(t.value).length === 8) cfqBuscarCep(t.value); }
    if (/^cfq_|^cliNomeInput$/.test(t.id)) cfqAtualizarPrevia();
  });
  ov.addEventListener('change', function(ev){ if (ev.target && /^cfq_/.test(ev.target.id)) cfqAtualizarPrevia(); });
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { cfqPreencher: cfqPreencher, cfqLer: cfqLer, cfqValidar: cfqValidar, cfqPerfilHtml: cfqPerfilHtml, qlParaMinuta: qlParaMinuta, qlFaltando: qlFaltando });
})();
/* CEP → rua, bairro, cidade e UF (ViaCEP, aberto). Só completa o que estiver vazio e, se a consulta falhar, o cadastro segue manual. */
var cfqUltimoCep = {};
function cfqBuscarCep(cep, pre){
  pre = pre || 'cfq';
  var d = qlDigitos(cep); if (d.length !== 8 || d === cfqUltimoCep[pre] || typeof fetch !== 'function') return; cfqUltimoCep[pre] = d;
  var msg = qs(pre + '_cep_msg'); if (msg) msg.textContent = 'Buscando o endereço…';
  var ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function(){ try{ if (ctl) ctl.abort(); }catch(e){} }, 6000);
  fetch('https://viacep.com.br/ws/' + d + '/json/', ctl ? { signal: ctl.signal } : {}).then(function(r){ return r.json(); }).then(function(j){
    clearTimeout(to); if (!j || j.erro){ if (msg) msg.textContent = 'CEP não encontrado: preencha o endereço à mão.'; return; }
    var pr = function(k, v){ var e = qs(pre + '_' + k); if (e && !e.value && v) e.value = v; };
    pr('log', j.logradouro); pr('bai', j.bairro); pr('cid', j.localidade); pr('uf', j.uf);
    if (msg) msg.textContent = 'Endereço preenchido pelo CEP: confira o número e o complemento.'; if (pre === 'cfq') cfqAtualizarPrevia();
  }).catch(function(){ clearTimeout(to); if (msg) msg.textContent = 'Sem consulta de CEP agora: preencha o endereço à mão.'; });
}
