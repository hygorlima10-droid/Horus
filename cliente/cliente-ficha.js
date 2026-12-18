/* Ficha ampliada do cliente: a seção "Qualificação para procurações e contratos" no cadastro do cliente (sexo, nacionalidade, estado civil, profissão,
   CPF, RG e órgão, endereço com CEP) e o resumo no perfil. A parte pura (CPF, endereço, concordância de gênero) está em cliente/qualificacao.js.
   Tudo é opcional: o cliente continua podendo ser cadastrado só com o nome; a seção mostra o que ainda falta para a minuta sair completa.
   Ganchos no cadastro: abrirClienteEdit → cfqPreencher(c); salvar → cfqValidar() e cfqLer(); perfil → cfqPerfilHtml(c). */
var cfqSexo = '';

function cfqCampo(id, rot, html, extra){ return '<div class="field' + (extra ? ' ' + extra : '') + '"><label class="field-label" for="' + id + '">' + rot + '</label>' + html + '</div>'; }
function cfqSecaoHtml(){
  return '<div id="cfqBox" class="f-sec cfq"><div class="f-sec-t">Dados para procuração e contrato <small class="saldo-data" id="cfqResumo"></small></div>' +
    '<div class="saldo-data" style="margin:0 0 10px">Preencha agora: a procuração, a declaração e o contrato saem prontos, sem digitar de novo. Os campos com * são necessários para gerar a minuta; estado civil e profissão podem ficar em branco. O sexo é escolhido por você (não é deduzido do nome) e só concorda o texto: brasileiro/brasileira, portador/portadora.</div>' +
    '<div class="field"><label class="field-label">Tipo de cliente</label><div class="segmented" id="cfq_tipo"><button type="button" class="seg-btn active" data-cpj="tipo" data-value="pf">Pessoa física</button><button type="button" class="seg-btn" data-cpj="tipo" data-value="pj">Pessoa jurídica</button></div></div>' +
    '<div id="cfq_pfwrap">' +
    '<div class="cfq-ler"><button type="button" class="btn btn-ghost" data-lp="cadastro" id="cfq_ler">Preencher lendo um documento (RG, CNH, CPF ou comprovante)</button></div>' +
    '<div class="field"><label class="field-label">Sexo (para o texto das minutas) *</label><div class="segmented" id="cfq_sexo"><button type="button" class="seg-btn" data-cfq="sexo" data-value="M">Masculino</button><button type="button" class="seg-btn" data-cfq="sexo" data-value="F">Feminino</button></div></div>' +
    '<div class="pb-dois">' + cfqCampo('cfq_nac', 'Nacionalidade *', '<input type="text" id="cfq_nac" maxlength="40" placeholder="brasileiro(a)" autocomplete="off">') +
      cfqCampo('cfq_ec', 'Estado civil', '<select id="cfq_ec" class="filter-select" style="width:100%"><option value="">Não informado</option>' + QL_ESTADOS.map(function(e){ return '<option value="' + e[0] + '">' + e[1].charAt(0).toUpperCase() + e[1].slice(1) + '</option>'; }).join('') + '</select>') + '</div>' +
    cfqCampo('cfq_prof', 'Profissão', '<input type="text" id="cfq_prof" maxlength="80" placeholder="Ex.: produtor rural, comerciante, aposentada" autocomplete="off">') +
    '<div class="pb-dois">' + cfqCampo('cfq_cpf', 'CPF *', '<input type="text" id="cfq_cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off">') +
      cfqCampo('cfq_rg', 'RG (número)', '<input type="text" id="cfq_rg" maxlength="30" placeholder="1234567" autocomplete="off">') + '</div>' +
    cfqCampo('cfq_org', 'Órgão emissor do RG', '<input type="text" id="cfq_org" maxlength="20" list="cfq_orgaos" placeholder="Ex.: SSP/GO" autocomplete="off"><datalist id="cfq_orgaos">' + QL_ORGAOS.map(function(o){ return '<option value="' + o + '/GO">'; }).join('') + '</datalist>') +
    '<div class="f-sec-t" style="margin-top:12px">Endereço</div>' +
    cfqCampo('cfq_cep', 'CEP *', '<input type="text" id="cfq_cep" inputmode="numeric" maxlength="10" placeholder="00.000-000" autocomplete="off"><div class="saldo-data" id="cfq_cep_msg"></div>') +
    cfqCampo('cfq_log', 'Rua, avenida ou fazenda *', '<input type="text" id="cfq_log" maxlength="120" placeholder="Ex.: Rua das Flores" autocomplete="off">') +
    '<div class="pb-dois">' + cfqCampo('cfq_num', 'Número', '<input type="text" id="cfq_num" maxlength="12" placeholder="100 ou s/n" autocomplete="off">') + cfqCampo('cfq_comp', 'Complemento', '<input type="text" id="cfq_comp" maxlength="60" placeholder="Qd. 1, Lt. 2, apto 3" autocomplete="off">') + '</div>' +
    cfqCampo('cfq_bai', 'Bairro ou setor', '<input type="text" id="cfq_bai" maxlength="60" autocomplete="off">') +
    '<div class="pb-dois">' + cfqCampo('cfq_cid', 'Cidade *', '<input type="text" id="cfq_cid" maxlength="60" autocomplete="off">') + cfqCampo('cfq_uf', 'UF', '<select id="cfq_uf" class="filter-select" style="width:100%"><option value=""></option>' + QL_UFS.map(function(u){ return '<option>' + u + '</option>'; }).join('') + '</select>') + '</div>' +
    '<div class="saldo-data" id="cfq_previa"></div></div><div id="cfq_pjwrap" hidden></div></div>';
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
  cfqUltimoCep = {}; cfqEmCurso = {};   /* cada abertura do cadastro começa sem a lembrança do CEP anterior */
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
function cfqAbrir(){ var b = qs('cfqBox'), d = b && b.closest ? b.closest('details') : null; if (d) d.open = true; try{ if (b && b.scrollIntoView) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); }catch(e){} }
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
/* bloco "dados" do perfil do cliente: rótulo pequeno em cima, valor embaixo, em grade de duas colunas (cq-*) */
function cqPar(rot, v, largo){ return '<div class="cq-par' + (largo ? ' largo' : '') + '"><span class="cq-l">' + rot + '</span><span class="cq-v">' + (v || '<span class="cq-vazio">não informado</span>') + '</span></div>'; }
function cqSecao(titulo, fal, pares){
  var ok = !fal.length;
  return '<div class="cq-sep"></div><div class="cq-h"><b>' + titulo + '</b><span class="cq-pill ' + (ok ? 'ok' : 'falta') + '">' + (ok ? '✓ dados completos' : 'falta: ' + escapeHtml(fal.join(', '))) + '</span></div><div class="cq-grid">' + pares + '</div>';
}
/* linhas do perfil do cliente */
function cfqPerfilHtml(c){
  if (qlEhPJ(c)) return cpjPerfilHtml(c);
  var q = c.qual || {}, tem = Object.keys(q).some(function(k){ return !!q[k]; }), fal = qlFaltando(c), m = qlParaMinuta(c), e = escapeHtml;
  if (!tem) return '<div class="cq-sep"></div><div class="cq-h"><b>Para procurações e contratos</b><span class="cq-pill falta">não preenchida</span></div><div class="cq-vazio">CPF, RG, endereço… Toque em Editar para preencher.</div>';
  return cqSecao('Para procurações e contratos', fal,
    cqPar('CPF', e(m.pessoa.cpf || '')) + cqPar('RG', e(m.pessoa.rg || '')) +
    cqPar('Nacionalidade', e(m.pessoa.nacionalidade || '')) + cqPar('Estado civil', e(m.pessoa.estadoCivil || '')) + cqPar('Profissão', e(m.pessoa.profissao || '')) +
    cqPar('Endereço', e(m.endereco || ''), true));
}
(function(){
  /* os dados da minuta ficam sempre à vista, num bloco próprio logo antes do "Mais detalhes" (que guarda só observações, outros nomes, vínculo e arquivar) */
  var alvo = document.querySelector('#overlayClienteEdit details.f-mais');
  if (alvo && !qs('cfqBox')) alvo.insertAdjacentHTML('beforebegin', cfqSecaoHtml());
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
  ov.addEventListener('change', function(ev){ var t = ev.target; if (!t || !/^cfq_/.test(t.id)) return; if (t.id === 'cfq_cep' && qlDigitos(t.value).length === 8) cfqBuscarCep(t.value); cfqAtualizarPrevia(); });
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { cfqPreencher: cfqPreencher, cfqLer: cfqLer, cfqValidar: cfqValidar, cfqPerfilHtml: cfqPerfilHtml, qlParaMinuta: qlParaMinuta, qlFaltando: qlFaltando });
})();
/* CEP → rua, bairro, cidade e UF. Consulta, em ordem, ViaCEP, BrasilAPI e AwesomeAPI (serviços abertos): se um não conhece o CEP (os CEPs novos às vezes faltam) ou não responde,
   tenta o seguinte. Só completa o que estiver vazio; falha não fica guardada (digitar o CEP de novo ou sair do campo tenta outra vez) e, no fim, o cadastro segue manual. */
var cfqUltimoCep = {}, cfqEmCurso = {};
var CFQ_CEP_FONTES = [
  { url: function(d){ return 'https://viacep.com.br/ws/' + d + '/json/'; }, le: function(j){ return j && !j.erro && (j.localidade || j.logradouro) ? { log: j.logradouro, bai: j.bairro, cid: j.localidade, uf: j.uf } : null; } },
  { url: function(d){ return 'https://brasilapi.com.br/api/cep/v2/' + d; }, le: function(j){ return j && j.city ? { log: j.street, bai: j.neighborhood, cid: j.city, uf: j.state } : null; } },
  { url: function(d){ return 'https://cep.awesomeapi.com.br/json/' + d; }, le: function(j){ return j && j.city ? { log: j.address, bai: j.district, cid: j.city, uf: j.state } : null; } }
];
function cfqConsultarCep(d, k, rede, cb){
  if (k >= CFQ_CEP_FONTES.length){ cb(null, rede); return; }
  var f = CFQ_CEP_FONTES[k], ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function(){ try{ if (ctl) ctl.abort(); }catch(e){} }, 6000), feito = false;
  var proximo = function(r){ if (feito) return; feito = true; clearTimeout(to); cfqConsultarCep(d, k + 1, rede || r, cb); };
  fetch(f.url(d), ctl ? { signal: ctl.signal } : {}).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
    var o = null; try{ o = f.le(j); }catch(e){}
    if (o){ if (feito) return; feito = true; clearTimeout(to); cb(o, false); } else proximo(false);
  }).catch(function(){ proximo(true); });
}
function cfqBuscarCep(cep, pre){
  pre = pre || 'cfq';
  var d = qlDigitos(cep); if (d.length !== 8 || (d === cfqUltimoCep[pre] && (qs(pre + '_cid') || {}).value) || cfqEmCurso[pre] === d || typeof fetch !== 'function') return; cfqEmCurso[pre] = d;
  var msg = qs(pre + '_cep_msg'); if (msg) msg.textContent = 'Buscando o endereço…';
  cfqConsultarCep(d, 0, false, function(o, rede){
    cfqEmCurso[pre] = '';
    if (!o){ if (msg) msg.textContent = rede ? 'Sem consulta de CEP agora: preencha o endereço à mão (ou toque fora do campo do CEP para tentar de novo).' : 'CEP não encontrado: preencha o endereço à mão.'; return; }
    cfqUltimoCep[pre] = d;
    var pr = function(k, v){ var e = qs(pre + '_' + k); if (e && !e.value && v) e.value = v; };
    pr('log', o.log); pr('bai', o.bai); pr('cid', o.cid); pr('uf', String(o.uf || '').toUpperCase());
    if (msg) msg.textContent = 'Endereço preenchido pelo CEP: confira o número e o complemento.'; if (pre === 'cfq') cfqAtualizarPrevia();
  });
}

/* ---------- central de honorários na ficha do cliente (passo 2) e "criar a Inicial deste contrato" (passo 3) ---------- */
function hnStatusUn(u, hoje){
  var rest = restanteUn(u);
  if (rest <= 0.004) return ['pok', '✓ pago'];
  if (u.parciais && u.parciais.length) return ['pam', 'parcial · falta ' + fmtMoeda(rest)];
  if (u.data && u.data < hoje) return ['pre', 'em atraso ' + diasEntreISO(u.data, hoje) + (diasEntreISO(u.data, hoje) === 1 ? ' dia' : ' dias')];
  return ['pcz', 'a vencer'];
}
function hnCardHtml(d, du, dr, hoje){
  var doc = d.doc, contrato = d.tipo === 'caso' && doc.doProcesso && doc.contrato, avulso = d.tipo === 'caso' && doc.doProcesso && !doc.contrato;
  var tit = d.tipo === 'caso' ? (doc.nomeAcao || tituloDoc(d)) : (d.tipo === 'acordo' ? 'Termo de acordo' : 'Alvará'), rotulo = contrato ? 'Contrato' : (avulso ? 'Honorários do processo' : TIPO_DOC_LABEL[d.tipo]);
  var mn = d.tipo === 'caso' ? (function(){ try{ return mnContratoDoCaso(doc.id); }catch(e){ return null; } })() : null, e = escapeHtml;
  var atraso = dr.atrasado > 0.004, quitado = dr.receber <= 0.004 && dr.contratado > 0.004, pct = dr.contratado > 0.004 ? Math.min(100, Math.round(dr.recebido / dr.contratado * 100)) : 0;
  var estado = quitado ? '<span class="cq-pill ok">✓ tudo recebido</span>' : (atraso ? '<span class="cq-pill hn-atr">em atraso ' + fmtMoeda(dr.atrasado) + '</span>' : '<span class="cq-pill falta">a receber ' + fmtMoeda(dr.receber) + '</span>');
  var ord = du.slice().sort(function(a, b){ return String(a.data || '9999').localeCompare(String(b.data || '9999')) || (a.numero || 0) - (b.numero || 0); });
  var linhas = ord.slice(0, 8).map(function(u){ var st = hnStatusUn(u, hoje); return '<div class="hn-pa"><span>' + e(u.label || 'Pagamento') + (u.data ? ' · ' + e(fmtData(u.data)) : '') + '<b>' + fmtMoeda(u.valor) + '</b></span><span class="hn-pd"><span class="cq-pill ' + (st[0] === 'pre' ? 'hn-atr' : (st[0] === 'pok' ? 'ok' : (st[0] === 'pam' ? 'falta' : 'hn-cz'))) + '">' + e(st[1]) + '</span>' + (st[0] === 'pok' ? '<button type="button" class="btn-text hn-rec" data-pf="recibo" data-v="' + e(encodeURIComponent(JSON.stringify({ v: Number(u.valor) || 0, d: /^\d{4}-\d{2}-\d{2}$/.test(u.dataRec || '') ? u.dataRec : '', l: u.label || 'Pagamento', a: tit }))) + '">Recibo</button>' : '') + '</span></div>'; }).join('') + (ord.length > 8 ? '<div class="s" style="color:var(--ink-soft)">e mais ' + (ord.length - 8) + ' parcela(s): abra para ver todas.</div>' : '');
  return '<div class="hn-card' + (quitado ? ' q' : (atraso ? ' a' : '')) + '"><div class="hn-t"><b>' + e(tit) + '</b><span class="badge">' + e(rotulo) + '</span></div>' +
    '<div class="s">' + fmtMoeda(dr.contratado) + (ord.length > 1 ? ' · ' + ord.length + ' parcelas' : '') + (doc.numeroProcesso ? ' · Proc. ' + e(doc.numeroProcesso) : '') + (mn ? ' · contrato ' + (mn.geradoEm ? 'gerado em ' + e(fmtData(String(mn.geradoEm).slice(0, 10))) : 'em rascunho') : '') + '</div>' +
    '<div class="hn-barra"><i style="width:' + pct + '%"></i></div><div class="hn-res">' + estado + '<span class="s">recebido ' + fmtMoeda(dr.recebido) + '</span></div>' + linhas +
    '<div class="hn-b">' + (dr.receber > 0.004 ? '<button type="button" class="btn btn-primary hn-bt" data-pf="docbaixa" data-v="' + d.tipo + '|' + e(doc.id) + '">Registrar pagamento</button>' : '') +
    ((dr.receber > 0.004 && (function(){ try{ return ppPodeCobrar(); }catch(x){ return false; } })()) ? '<button type="button" class="btn btn-ghost hn-bt" data-pf="doccobrar" data-v="' + d.tipo + '|' + e(doc.id) + '">Cobrar</button>' : '') +
    (mn ? '<button type="button" class="btn btn-ghost hn-bt" data-pf="mn-abrir" data-v="' + e(mn.id) + '">Contrato (PDF)</button>' : '') +
    '<button type="button" class="btn btn-ghost hn-bt" data-pf="doc" data-v="' + tipoNav(d.tipo) + '|' + e(doc.id) + '">' + ((contrato || avulso) ? 'Editar honorários' : 'Abrir') + '</button>' +
    (contrato ? '<button type="button" class="btn btn-ghost hn-bt" data-pf="hon-inicial" data-v="' + e(doc.id) + '">Criar a Inicial</button>' : '') + '</div></div>';
}
function hnSecaoHtml(c, docs, us, hoje){
  var itens = docs.map(function(d){ return { d: d, du: us.filter(function(u){ return u.docTipo === d.tipo && u.docId === d.doc.id; }) }; }).filter(function(x){ return x.du.length; });
  var corpo = '<div class="lc-acts"><button type="button" class="btn btn-primary" data-pf="hon-novo">Novo contrato de honorários</button>' + (itens.length ? '<button type="button" class="btn btn-ghost" data-pf="relfin">Relatório de honorários</button>' : '') + '</div>' +
    (itens.length ? itens.map(function(x){ return hnCardHtml(x.d, x.du, resumoDeUnidades(x.du), hoje); }).join('') : '<div class="s" style="color:var(--ink-soft);font-size:var(--t3);">Nenhum honorário cadastrado para este cliente ainda. Ao gerar o contrato em Minutas, o app pergunta se quer cadastrar os honorários aqui.</div>');
  return { n: itens.length, html: corpo };
}
/* o contrato cadastrado (registro só de honorários) vira Inicial: o mesmo registro passa a aparecer na aba Iniciais, com os mesmos valores e pagamentos */
function honCriarInicial(id){
  var c = casos.filter(function(x){ return x.id === id; })[0]; if (!c) return;
  try{ fecharPerfil(); }catch(e){}
  window.__promoverContrato = id; abrirEdicao(id);
  qs('modalTitle').textContent = 'Nova inicial (do contrato)';
  try{ toast('Complete os dados da petição. Os honorários e pagamentos do contrato continuam os mesmos.'); }catch(e){}
}
function honContratosSemInicial(ids){
  return casos.filter(function(c){ return c.doProcesso && c.contrato && !c.arquivado && (c.clienteIds || []).some(function(i){ return ids.indexOf(i) >= 0; }); });
}
/* Nova inicial: se o cliente já tem contrato cadastrado sem Inicial, oferece usar o contrato (não digita os honorários duas vezes) */
function honUsarContratoAtualizar(){
  var ov = qs('overlay'), box = qs('honUsarBox'); if (!ov) return;
  var alvo = qs('segModalidade') && qs('segModalidade').closest ? qs('segModalidade').closest('.f-sec') : null; if (!alvo) return;
  if (!box){ box = document.createElement('div'); box.id = 'honUsarBox'; box.className = 'f-sec'; alvo.parentNode.insertBefore(box, alvo); }
  var ids = (typeof pickState !== 'undefined' && pickState.caso && pickState.caso.ids) ? pickState.caso.ids : [], lista = (editingId || prModoHon || !ids.length) ? [] : honContratosSemInicial(ids);
  if (!lista.length){ box.style.display = 'none'; box.innerHTML = ''; return; }
  box.style.display = '';
  box.innerHTML = '<div class="f-sec-t">Este cliente já tem contrato de honorários cadastrado</div><div class="saldo-data" style="margin-bottom:8px">Para não digitar os honorários de novo, use o contrato: ele vira esta Inicial, com os mesmos valores e pagamentos.</div>' + lista.map(function(c){
    var tot = c.formaPagamento === 'parcelado' && c.parcelas ? c.parcelas.reduce(function(t, p){ return t + (Number(p.valor) || 0); }, 0) : (Number(c.valorHonorarios) || 0), n = c.formaPagamento === 'parcelado' && c.parcelas ? c.parcelas.length : 1;
    return '<div class="esq-card"><div><b>' + escapeHtml(c.nomeAcao || 'Contrato') + '</b><small>' + fmtMoeda(tot) + ' em ' + n + (n === 1 ? ' pagamento' : ' parcelas') + '</small></div><button type="button" class="btn btn-ghost pb-b" data-hon-usar="' + escapeHtml(c.id) + '">Usar este contrato</button></div>';
  }).join('');
}
(function(){
  var st = document.createElement('style');
  st.textContent = '.hn-card{background:var(--surface);border:1.5px solid var(--border);border-left:5px solid #2a78d6;border-radius:14px;padding:10px 12px;margin:0 0 10px}.hn-card.q{border-left-color:#1F8A4C}.hn-card.a{border-left-color:#d93b3b}.hn-t{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.hn-t b{font-size:var(--t4);line-height:1.3;overflow-wrap:anywhere}' +
    '.hn-barra{height:7px;border-radius:99px;background:var(--surface-2,#e6e9f0);margin:8px 0 6px;overflow:hidden}.hn-barra i{display:block;height:100%;background:#1F8A4C}.hn-res{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px}' +
    '.hn-pa{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--border);padding:6px 0;font-size:var(--t3)}.hn-pa>span:first-child{display:flex;flex-direction:column;gap:1px}.hn-pa b{font-weight:700}' +
    '.cq-pill.hn-atr{background:#fde8e8;color:#b42318}.cq-pill.hn-cz{background:#eceef3;color:#59627a}.hn-pd{display:flex;align-items:center;gap:6px;flex-shrink:0}.hn-rec{min-height:44px;padding:0 8px;font-weight:700}.hn-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.hn-bt{flex:1 1 auto;min-width:120px;justify-content:center}';
  document.head.appendChild(st);
  var ov = qs('overlay'); if (!ov) return;
  var atualizar = function(){ try{ honUsarContratoAtualizar(); }catch(e){} };
  ov.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('[data-hon-usar]') : null;
    if (b){ var id = b.getAttribute('data-hon-usar'); fecharModal(); honCriarInicial(id); return; }
    setTimeout(atualizar, 60);
  });
  ov.addEventListener('input', function(){ setTimeout(atualizar, 80); }); ov.addEventListener('change', function(){ setTimeout(atualizar, 80); });
  if (window.MutationObserver) new MutationObserver(function(){ if (ov.classList.contains('show')) setTimeout(atualizar, 120); }).observe(ov, { attributes: true, attributeFilter: ['class'] });
})();

/* ---------- a ficha do cliente em abas (como a ficha do processo): cabeçalho com os números, barra de abas e um assunto por aba ---------- */
function pfKpi(t, v, sub, cls){ return '<div class="pr-kpi"><span>' + t + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
function pfResumoHtml(c, r, us, hoje, P){
  var e = escapeHtml, aten = [];
  var verTot = (typeof ppVerTotais !== 'function' || ppVerTotais());
  if (r.atrasado > 0.004) aten.push('<button type="button" class="pf-lk" data-pf="aba" data-v="hon">' + (verTot ? fmtMoeda(r.atrasado) + ' em atraso' + (r.diasAtraso ? ' (há ' + r.diasAtraso + (r.diasAtraso === 1 ? ' dia' : ' dias') + ')' : '') : 'Há parcela em atraso') + ' ›</button>');
  var sem = []; try{ sem = mnContratosSemCadastro(c.id); }catch(x){}
  if (sem.length) aten.push('<button type="button" class="pf-lk" data-pf="mn-lancar" data-v="' + e(sem[0].id) + '">' + sem.length + (sem.length === 1 ? ' contrato de honorários sem os honorários cadastrados' : ' contratos de honorários sem os honorários cadastrados') + ' · cadastrar ›</button>');
  var pv = promessasAbertas(c).filter(function(p){ return p.data && p.data < hoje; });
  if (pv.length) aten.push('<button type="button" class="pf-lk" data-pf="aba" data-v="cobr">' + pv.length + (pv.length === 1 ? ' promessa de pagamento vencida' : ' promessas de pagamento vencidas') + ' ›</button>');
  var proximos = us.filter(function(u){ return restanteUn(u) > 0.004 && u.data; }).map(function(u){ return { data: u.data, txt: '<b>' + e(u.label || 'Pagamento') + '</b>' + (u.acao ? ' · ' + e(u.acao) : '') + ' · ' + fmtMoeda(restanteUn(u)), atr: u.data < hoje }; })
    .concat(promessasAbertas(c).filter(function(p){ return p.data; }).map(function(p){ return { data: p.data, txt: '<b>Promessa de pagamento</b>' + (p.obs ? ' · ' + e(p.obs) : ''), atr: p.data < hoje }; }))
    .sort(function(a, b){ return String(a.data).localeCompare(String(b.data)); }).slice(0, 5);
  var ev = [], evN = 0; try{ prComMemo(function(){ var todos = lcEventos(c.id); evN = todos.length; ev = todos.filter(function(x){ return x.data <= hoje; }).sort(function(a, b){ return String(b.data).localeCompare(String(a.data)); }).slice(0, 4); }); }catch(x){}
  var ln = function(d, html, cor){ return '<div class="pf-ln"><span class="pf-d">' + e(fmtData(d).slice(0, 5)) + '</span><span>' + (cor ? '<i class="pf-dot" style="background:' + cor + '"></i>' : '') + html + '</span></div>'; };
  return '<div class="pf-aten"><b>Precisa de atenção</b>' + (aten.length ? aten.join('') : '<div class="saldo-data" style="margin-top:4px">Nada pendente por aqui.</div>') + '</div>' +
    '<div class="cli-box"><div class="pf-st" style="margin-top:0">Próximos passos</div>' + (proximos.length ? proximos.map(function(p){ return ln(p.data, p.txt + (p.atr ? ' <span class="cq-pill hn-atr">vencido</span>' : '')); }).join('') : '<div class="saldo-data">Nenhum vencimento nem promessa em aberto.</div>') + '</div>' +
    '<div class="cli-box"><div class="pf-st" style="margin-top:0">Linha do tempo recente</div>' + (ev.length ? ev.map(function(x){ var t = (typeof LC_TIPOS !== 'undefined' && LC_TIPOS[x.tipo]) || ['', '#8A93AD']; return ln(x.data, e(x.titulo || t[0]) + (x.sub ? ' <span class="s">' + e(x.sub) + '</span>' : ''), t[1]); }).join('') : '<div class="saldo-data">Nada registrado ainda.</div>') +
    '<button type="button" class="lc-abrir" data-pf="linha"><span><b>Expandir a linha do tempo</b><small>' + evN + (evN === 1 ? ' acontecimento' : ' acontecimentos') + ' · publicações, prazos, audiências, dinheiro e contatos</small></span><span aria-hidden="true">›</span></button></div>' + (P && P.hist ? P.hist : '');
}
function pfMontarFicha(c, r, us, docs, P, aba, hoje){
  var e = escapeHtml, murilo = c.pagador === 'murilo';
  var prox = us.filter(function(u){ return restanteUn(u) > 0.004 && u.data && u.data >= hoje; }).sort(function(a, b){ return String(a.data).localeCompare(String(b.data)); })[0];
  var meta = '<div class="pf-meta"><span class="badge' + (murilo ? ' pg-murilo' : '') + '">' + (murilo ? 'Cliente do Murilo' : 'Cliente próprio') + '</span>' + (c.arquivado ? '<span class="badge arq">Arquivado</span>' : '') +
    (c.telefone ? '<a href="https://wa.me/' + foneWa(c.telefone) + '" target="_blank" rel="noopener">' + e(c.telefone) + '</a>' : '') + (c.email ? '<a href="mailto:' + e(c.email) + '">' + e(c.email) + '</a>' : '') + '</div>';
  var acoes = '<div class="cli-acoes pf-acts"><button type="button" class="btn btn-primary" data-pf="baixa"' + (r.receber > 0.004 ? '' : ' disabled') + '>Registrar pagamento</button>' + (function(){ try{ return mnBotaoPerfil(); }catch(x){ return ''; } })() +
    (ppPodeCobrar() ? '<button type="button" class="btn btn-ghost" data-pf="cobrar">' + (murilo ? 'Relatório do Murilo' : 'Cobrar') + '</button>' : '') +
    '<details class="pf-mais"><summary aria-label="Mais ações" title="Mais ações">⋯</summary><div class="pf-menu"><button type="button" data-pf="editar">Editar cadastro</button><button type="button" data-pf="relfin">Relatório de honorários deste cliente</button></div></details></div>';
  var kpis = !(typeof ppVerTotais !== 'function' || ppVerTotais()) ? '' : '<div class="pr-kpis">' + pfKpi('A receber', fmtMoeda(r.receber), '', '') + pfKpi('Em atraso', r.atrasado > 0.004 ? fmtMoeda(r.atrasado) : '—', r.atrasado > 0.004 && r.diasAtraso ? 'há ' + r.diasAtraso + (r.diasAtraso === 1 ? ' dia' : ' dias') : '', r.atrasado > 0.004 ? 'urg' : '') + pfKpi('Próx. vencimento', prox ? e(fmtData(prox.data).slice(0, 5)) : '—', prox ? fmtMoeda(restanteUn(prox)) : '', '') + '</div>';
  var nProc = docs.filter(function(d){ return !(d.tipo === 'caso' && d.doc.doProcesso && d.doc.contrato); }).length;
  try{ var mp = prMapa(); nProc += mp.ordem.map(function(n){ return mp.m[n]; }).filter(function(x){ return x.doc && prClienteIds(x).indexOf(c.id) >= 0; }).length; }catch(x){}
  var nMin = 0, nAt = 0, nCobr = promessasAbertas(c).length;
  try{ if (mnT.ok) nMin = mnDocsDoCliente(c.id).length; }catch(x){}
  try{ if (atL.itens) nAt = atDoCliente(c.id).length; }catch(x){}
  var abas = [['resumo', 'Resumo'], ['hon', 'Honorários'], ['proc', 'Processos', nProc || ''], ['doc', 'Documentos', (typeof dkContagem === 'function' ? dkContagem(dkEscCli(c.id)) : 0) || ''], ['atend', 'Atendimentos', nAt || ''], ['cobr', 'Cobrança', nCobr || ''], ['dados', 'Dados']];
  var nNf = 0, comNf = false; try{ comNf = typeof nfPode === 'function' && nfPode(); if (comNf) nNf = nfClienteContagem(c); }catch(x){}
  if (comNf) abas.splice(2, 0, ['notas', 'Notas fiscais', nNf || '']);
  if (!abas.some(function(a){ return a[0] === aba; })) aba = 'resumo';
  var pane = function(k, html){ return '<div class="prp' + (aba === k ? ' on' : '') + '" data-pn="' + k + '">' + html + '</div>'; };
  return '<div class="pr-cab pf-cab">' + meta + '</div>' + acoes + kpis + '<div id="pfAbas">' + mdBarraHtml(abas, aba, function(k){ return 'data-pf="aba" data-v="' + k + '"'; }) + '</div>' +
    pane('resumo', pfResumoHtml(c, r, us, hoje, P)) + pane('hon', P.hon) + (comNf ? pane('notas', nfClienteHtml(c)) : '') + pane('proc', P.proc + P.calc) + pane('doc', (typeof dkAreaHtml === 'function' ? dkAreaHtml(dkEscCli(c.id)) : '') + (P.min ? '<div class="pf-st">Gerados pelo Horus</div>' + P.min : '')) + pane('atend', P.atend) + pane('cobr', P.cobr) +
    pane('dados', P.dados + '<div class="lc-acts"><button type="button" class="btn btn-ghost" data-pf="editar">Editar cadastro</button></div>') ;
}
(function(){
  var st = document.createElement('style');
  st.textContent = '.pf-cab{padding-bottom:0}.pf-meta{display:flex;flex-wrap:wrap;gap:2px 14px;align-items:center;margin:2px 0 8px;font-size:var(--t3)}.pf-meta a{color:var(--accent);font-weight:600;text-decoration:none;display:inline-block;padding:6px 0;min-height:24px;box-sizing:border-box;overflow-wrap:anywhere}' +
    '.pf-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}.pf-acts>.btn{flex:1 1 auto;min-height:44px}.pf-mais{position:relative}.pf-mais summary{list-style:none;cursor:pointer;min-width:44px;min-height:44px;display:flex;align-items:center;justify-content:center;border:1.5px solid var(--border);border-radius:var(--radius-sm,12px);font-size:20px;font-weight:700;background:var(--surface)}.pf-mais summary::-webkit-details-marker{display:none}' +
    '.pf-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:30;background:var(--surface);border:1px solid var(--border);border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:6px;min-width:250px;display:flex;flex-direction:column}.pf-menu button{min-height:44px;border:0;background:transparent;text-align:left;font:inherit;padding:8px 12px;border-radius:10px;cursor:pointer;color:var(--ink);display:flex;align-items:center;gap:8px}.pf-menu button:hover{background:var(--surface-2)}' +
    '.pf-st{font-size:var(--t1);font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-soft);margin:14px 2px 8px}.pf-aten{background:#fff7e6;border:1px solid #f0d9a8;border-radius:14px;padding:10px 12px;color:#6b4500}.pf-aten b{display:block;margin-bottom:2px}' +
    '.pf-lk{display:block;width:100%;border:0;background:transparent;font:inherit;font-weight:700;color:inherit;text-align:left;padding:6px 0;min-height:36px;cursor:pointer;text-decoration:underline}' +
    '.pf-ln{display:flex;gap:10px;padding:8px 0;border-top:1px solid var(--border);font-size:var(--t3);line-height:1.35}.pf-st+.pf-ln{border-top:0}.pf-d{min-width:44px;font-weight:700;color:var(--ink-soft)}.pf-dot{display:inline-block;width:9px;height:9px;border-radius:99px;margin-right:6px}#pfAbas{margin-top:6px}';
  document.head.appendChild(st);
})();

/* Cobrar só um contrato/registro: abre a cobrança do cliente já com as parcelas dos outros registros desmarcadas (dá para marcar de volta na própria tela) */
function hnCobrarDoc(cid, tipo, docId){
  var c = clienteById(cid); if (!c || !ppPodeCobrar()) return;
  if (c.pagador === 'murilo'){ cobrarCliente(cid); return; }
  var chaves = {}; listarUnidades().forEach(function(u){ if (u.docTipo === tipo && u.docId === docId) chaves[u.chave] = true; });
  try{ fecharPerfil(); }catch(e){}
  abrirRelMurilo(mesSelecionado, 'proprio', 'c:' + cid);
  var dc = relDCompleto; if (!dc) return;
  relExcl = {}; relIncl = {};
  [dc.itens, dc.prox, dc.outros || []].forEach(function(l){ l.forEach(function(it){ if (!chaves[it.chave]) relExcl[relChaveItem(it)] = true; }); });
  (dc.recebidos || []).forEach(function(it){ if (!chaves[it.chave]) relExcl[relChaveItem(it, true)] = true; });
  regenerarRelMurilo();
}
