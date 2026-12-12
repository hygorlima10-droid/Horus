/* ============================================================
   USUÁRIOS E CONVITES (prefixo us): Configurações › Usuários (só o proprietário)
   Lista de pessoas e convites pendentes, convidar (link de 48 h, uso único), ficha da pessoa (permissões, OABs, aparelhos, desativar).
   O servidor decide tudo (/api/usuarios); a tela só mostra e pede. O proprietário nunca vê nem define a senha de ninguém.
   ============================================================ */
var usS = { tela: 'lista', dados: null, perfis: null, pf: null, abertos: { abas: true }, oabsCad: [], sel: null, form: null, link: null, ocupado: false, sessoes: [], msg: '' };
var US_PAPEL = { proprietario: 'proprietário', advogado: 'advogado', estagiario: 'estagiário', secretaria: 'secretária', familiar: 'familiar' };
var US_MODULOS = [['obra', 'Construção', 'orçamento, gastos, etapas, consórcio/financiamento e calculadora da obra dele'], ['financas', 'Finanças pessoais', 'salário, gastos, extratos, orçamento, metas e análises (sem PJ nem jurídico)']];
function usModulosTxt(m){ return (m || []).map(function(x){ return (US_MODULOS.filter(function(y){ return y[0] === x; })[0] || [x, x])[1]; }).join(', ') || 'nenhum'; }
function usModulosHtml(sel, atr){ return US_MODULOS.map(function(m){ return '<label class="ad-it" style="border:0;padding:4px 0"><input type="checkbox" ' + atr + '="' + m[0] + '"' + (sel.indexOf(m[0]) >= 0 ? ' checked' : '') + '><span class="ad-t"><b>' + m[1] + '</b><br><span class="saldo-data">' + m[2] + '</span></span></label>'; }).join(''); }
/* papéis dos quais um perfil pode partir (a pessoa parte das caixas já marcadas do papel; o proprietário ajusta o resto) */
var US_BASES = [['advogado', 'Advogado', 'vê os processos em que está (pela OAB), lança e cobra'], ['estagiario', 'Estagiário', 'vê o escritório todo, sem dinheiro nem apagar'], ['secretaria', 'Secretária', 'agenda, clientes, processos, minutas e visitas']];
/* uma caixa "editar" precisa da caixa "ver" da mesma área: ligar uma liga a outra, desligar a de ver desliga as dependentes */
var US_DEP = { 'iniciais.editar': 'iniciais.ver', 'acordos.editar': 'acordos.ver', 'alvaras.editar': 'alvaras.ver', 'clientes.editar': 'clientes.ver', 'processos.editar': 'processos.ver', 'agenda.editar': 'agenda.ver', 'atualizacao.editar': 'atualizacao.ver', 'passos.escrever': 'passos.ver', 'passos.conferir': 'passos.ver', 'visitas.registrar': 'visitas.ver', 'conversas.decidir': 'conversas.ver', 'publicacoes.todas': 'publicacoes.ver', 'agenda.todas': 'agenda.ver' };
function usCat(){ return usS.perfis && usS.perfis.catalogo; }
function usCopia(o){ return JSON.parse(JSON.stringify(o || {})); }
function usPadroes(base){ var c = usCat(); return usCopia(c && c.padroes && c.padroes[base]); }
function usPerfilPor(id){ return ((usS.perfis && usS.perfis.perfis) || []).filter(function(x){ return x.id === id; })[0] || null; }
function usCapSet(caps, id, v){
  var mud = [id]; caps[id] = !!v;
  if (v){ var d = US_DEP[id]; if (d && !caps[d]){ caps[d] = true; mud.push(d); } }
  else Object.keys(US_DEP).forEach(function(k){ if (US_DEP[k] === id && caps[k]){ caps[k] = false; mud.push(k); } });
  return mud;
}
/* as caixas por grupo (Abas, O que cria e altera, Dinheiro, Alcance, Ferramentas, Avisos); `ref` = de onde a pessoa parte (as que mudaram ganham o selo "mudou") */
function usCaixasHtml(caps, ref){
  var cat = usCat(); if (!cat) return '<div class="saldo-data">Carregando as caixas…</div>';
  return cat.grupos.map(function(g){
    var gid = g[0], its = cat.caixas.filter(function(c){ return c.grupo === gid; }), n = its.filter(function(c){ return caps[c.id]; }).length, aberto = !!usS.abertos[gid];
    return '<div class="us-gr"><button type="button" class="us-gr-h" data-us="grupo" data-k="' + gid + '" aria-expanded="' + (aberto ? 'true' : 'false') + '"><span><b>' + escapeHtml(g[1]) + '</b><br><span class="saldo-data">' + n + ' de ' + its.length + ' marcadas</span></span><span class="us-gr-s">' + (aberto ? '⌄' : '›') + '</span></button>' +
      (aberto ? '<div class="us-gr-b">' + its.map(function(c){
        return '<label class="ad-it" style="border:0;padding:5px 0;align-items:flex-start"><input type="checkbox" data-usc="' + c.id + '"' + (caps[c.id] ? ' checked' : '') + '><span class="ad-t">' + escapeHtml(c.rotulo) + (ref && !!ref[c.id] !== !!caps[c.id] ? ' ' + usChip('mudou', 'at') : '') + (c.ajuda ? '<br><span class="saldo-data">' + escapeHtml(c.ajuda) + '</span>' : '') + '</span></label>';
      }).join('') + '</div>' : '') + '</div>';
  }).join('');
}
function usAbrir(){
  var ov = sgMontar('overlayUsuarios', 'Usuários');
  if (!ov.getAttribute('data-us')){
    ov.setAttribute('data-us', '1');
    ov.addEventListener('click', function(e){ var b = e.target.closest ? e.target.closest('[data-us]') : null; if (b && b !== ov) usClique(b.getAttribute('data-us'), b.getAttribute('data-k'), b); });
    ov.addEventListener('input', function(e){ var t = e.target; if (!t || !t.getAttribute) return; if (t.getAttribute('data-usn') !== null && t.getAttribute('data-usn') !== undefined && usS.pf){ usS.pf.nome = t.value; return; } if (t.getAttribute('data-usf') && usS.form){ usS.form[t.getAttribute('data-usf')] = t.value; } });
    ov.addEventListener('change', function(e){ var t = e.target; if (!t || !t.getAttribute) return;
      var cx = t.getAttribute('data-usc'); if (cx){ usCaixaMudou(cx, t.checked); return; }
      if (t.getAttribute('data-usf') === 'perfil-convite'){ usEscolherPerfilConvite(t.value); return; }
      if (t.getAttribute('data-usf') === 'perfil-ficha'){ usPut({ perfilId: t.value }, t.value ? 'Perfil aplicado.' : 'Perfil retirado.'); return; }
      var mn = t.getAttribute('data-usmn'); if (mn && usS.form){ var ix = usS.form.modulos.indexOf(mn); if (t.checked && ix < 0) usS.form.modulos.push(mn); if (!t.checked && ix >= 0) usS.form.modulos.splice(ix, 1); return; }
      var um = t.getAttribute('data-usm'); if (um){ var pu = usPessoa(usS.sel); if (pu){ var ms = (pu.modulos || []).filter(function(x){ return x !== um; }); if (t.checked) ms.push(um); if (!ms.length){ t.checked = true; toast('O familiar precisa de ao menos um módulo. Para tirar o acesso, desative a pessoa.'); return; } usPut({ modulos: ms }, 'Módulos atualizados.'); } return; }
      var o = t.getAttribute('data-uso'); if (o){ usOabMarcou(o, t.checked); return; }
      if (t.getAttribute('data-usf') === 'papel-ficha') usPapelFicha(t.value);
    });
  }
  usS.tela = 'lista'; usS.msg = ''; ov.classList.add('show'); usCarregar();
}
function usCarregar(){
  qs('overlayUsuariosC').innerHTML = usS.dados ? '' : '<div class="saldo-data">Carregando…</div>';
  return Promise.all([sgApi('/api/usuarios'), sgApi('/api/djen/estado').catch(function(){ return { oabs: [] }; }), sgApi('/api/usuarios/perfis').catch(function(){ return null; })]).then(function(r){
    usS.dados = r[0]; usS.perfis = r[2] || usS.perfis; usS.oabsCad = (r[1].oabs || []).filter(function(o){ return o.numero && o.uf; }); usDesenhar();
  }).catch(function(e){
    qs('overlayUsuariosC').innerHTML = '<div class="pb-aviso">' + (/individual|404/.test(e.message) ? 'Esta tela fica disponível quando o acesso individual (e-mail e senha) está ativo.' : 'Não consegui abrir: ' + escapeHtml(e.message)) + '</div>';
  });
}
function usChave(o){ return String(o.numero).replace(/\D/g, '').replace(/^0+/, '') + '/' + String(o.uf).toUpperCase().slice(0, 2); }
function usChip(t, c){ return '<span class="pb-tg ' + (c || '') + '">' + escapeHtml(t) + '</span>'; }
function usHoras(iso){ var h = Math.max(0, Math.ceil((new Date(iso) - Date.now()) / 36e5)); return h >= 1 ? 'vence em ' + h + ' h' : 'vence em menos de 1 h'; }
function usVoltar(txt){ return '<div class="pb-acts" style="justify-content:flex-start;margin:0 0 6px"><button type="button" class="btn btn-ghost pb-b" data-us="voltar">‹ ' + (txt || 'Usuários') + '</button></div>'; }
function usDesenhar(){
  var el = qs('overlayUsuariosC'); if (!el || !usS.dados) return;
  el.innerHTML = usS.tela === 'convidar' ? usHtmlConvidar() : usS.tela === 'link' ? usHtmlLink() : usS.tela === 'ficha' ? usHtmlFicha() : usS.tela === 'perfil' ? usHtmlPerfil() : usS.tela === 'convite' ? usHtmlConvitePendente() : usHtmlLista();
}
function usHtmlLista(){
  var d = usS.dados, h = '<div class="pb-sec"><div class="pb-sec-t">Pessoas com acesso (' + d.usuarios.length + ')</div></div>';
  h += d.usuarios.map(function(u){
    var info = u.emUso ? 'em uso agora' : (u.ultimoAcesso ? 'último acesso ' + sgDataHora(u.ultimoAcesso) + (u.aparelho ? ' · ' + u.aparelho : '') : 'ainda não entrou');
    var pfn = u.perfilId && usPerfilPor(u.perfilId), linha2 = (pfn ? pfn.nome + ' (' + US_PAPEL[u.papel] + ')' : US_PAPEL[u.papel]) + (u.papel === 'advogado' ? ' · OAB ' + (u.oabs.length ? u.oabs.join(', ') : 'não indicada') : (u.papel === 'proprietario' ? ' · todas as OABs' : (u.papel === 'familiar' ? ' · módulos: ' + usModulosTxt(u.modulos) : '')));
    return '<div class="pb-card" style="--pb-bar:' + (u.papel === 'proprietario' ? '#C98500' : u.ativo ? '#2A78D6' : '#8A93AD') + '"><div class="pb-l1"><span><b>' + escapeHtml(u.nome) + '</b>' + (u.emUso ? ' <span class="saldo-data">(você)</span>' : '') + '</span><span>' + usChip(US_PAPEL[u.papel], u.papel === 'proprietario' ? 'at' : '') + (u.ativo ? '' : usChip('desativado', 'at')) + '</span></div>' +
      '<div class="pb-proc">' + escapeHtml(u.email) + '</div><div class="pb-proc">' + escapeHtml(linha2) + '</div><div class="pb-proc">' + escapeHtml(info) + '</div>' +
      (u.papel === 'proprietario' ? '' : '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-us="abrir" data-k="' + escapeHtml(u.id) + '">Abrir</button></div>') + '</div>';
  }).join('');
  if (d.convites.length){
    h += '<div class="pb-sec" style="margin-top:12px"><div class="pb-sec-t">Convites pendentes (' + d.convites.length + ')</div></div>' + d.convites.map(function(c){
      return '<div class="pb-card" style="--pb-bar:#C98500"><div class="pb-l1"><span><b>' + escapeHtml(c.nome) + '</b></span><span>' + usChip((c.perfilId && usPerfilPor(c.perfilId) ? usPerfilPor(c.perfilId).nome + ' · ' : '') + US_PAPEL[c.papel]) + usChip('convite pendente', 'at') + '</span></div><div class="pb-proc">' + escapeHtml(c.email) + ' · ' + escapeHtml(usHoras(c.expira)) + '</div>' +
        '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-us="abrir-convite" data-k="' + escapeHtml(c.id) + '">Abrir</button></div></div>';
    }).join('');
  }
  var ps = (usS.perfis && usS.perfis.perfis) || [];
  h += '<div class="pb-sec" style="margin-top:12px"><div class="pb-sec-t">Perfis de acesso (' + ps.length + ')</div><div class="pb-aviso" data-ii>Um perfil é um modelo: você escolhe de onde ele parte (advogado, estagiário ou secretária) e marca as abas, ferramentas e avisos. Depois é só dar o perfil a quem entrar, e ainda dá para ajustar caixa por caixa em cada pessoa.</div></div>' + ps.map(function(pf){
    return '<div class="pb-card" style="--pb-bar:#7A4FD6"><div class="pb-l1"><span><b>' + escapeHtml(pf.nome) + '</b></span><span>' + usChip('parte de ' + US_PAPEL[pf.base]) + '</span></div><div class="pb-proc">' + (pf.usuarios ? pf.usuarios + (pf.usuarios === 1 ? ' pessoa usa' : ' pessoas usam') : 'ninguém usa ainda') + '</div>' +
      '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-us="abrir-perfil" data-k="' + escapeHtml(pf.id) + '">Abrir</button></div></div>';
  }).join('');
  h += '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-us="convidar">Convidar pessoa</button><button type="button" class="btn btn-ghost pb-b" data-us="novo-perfil">Criar perfil</button></div>' +
    '<div class="pb-aviso" style="margin:8px 4px" data-ii>Cada pessoa cria a própria senha pelo link. Você nunca vê nem define a senha de ninguém.</div>';
  return h;
}
/* ---------- convidar ---------- */
function usNovoForm(){ usS.form = { modulos: ['obra'], nome: '', email: '', papel: 'estagiario', perfilId: '', oabs: [], outraNum: '', outraUf: 'GO', caps: usPadroes('estagiario'), erro: '' }; }
function usOabsCampo(sel, prefixo){
  var cad = usS.oabsCad.map(function(o){ return { k: usChave(o), t: (o.nome ? o.nome.split(' ')[0] + ' · ' : '') + o.numero + '/' + o.uf }; }), chaves = cad.map(function(c){ return c.k; });
  var extra = sel.filter(function(k){ return chaves.indexOf(k) < 0; }).map(function(k){ return { k: k, t: k }; });
  var h = cad.concat(extra).map(function(c){ return '<label class="ad-it" style="border:0;padding:3px 0"><input type="checkbox" data-uso="' + escapeHtml(c.k) + '"' + (sel.indexOf(c.k) >= 0 ? ' checked' : '') + '><span class="ad-t">' + escapeHtml(c.t) + '</span></label>'; }).join('');
  return h + '<div class="saldo-data" style="margin:6px 0 2px">Outra OAB (sem limite de OABs por pessoa):</div><div style="display:flex;gap:6px;align-items:center"><input type="text" inputmode="numeric" placeholder="Número" data-usf="outraNum" value="' + escapeHtml(usS.form && usS.form.outraNum || '') + '" style="flex:1;min-width:0"><input type="text" maxlength="2" data-usf="outraUf" value="' + escapeHtml(usS.form && usS.form.outraUf || 'GO') + '" style="width:56px;text-transform:uppercase"><button type="button" class="btn btn-ghost pb-b" data-us="' + prefixo + '-outra-oab">Adicionar OAB</button></div>';
}
function usHtmlConvidar(){
  var f = usS.form;
  return usVoltar() + '<div class="pb-sec"><div class="pb-sec-t">Convidar pessoa</div><div class="pb-aviso" data-ii>Ela recebe um link e cria a própria senha. O e-mail que você informar será o login dela, e ela não consegue trocá-lo.</div></div>' +
    fSec('Quem é', '<div class="field"><label class="field-label" for="usNome">Nome</label><input type="text" id="usNome" data-usf="nome" maxlength="80" value="' + escapeHtml(f.nome) + '" autocomplete="off"></div>' +
    '<div class="field"><label class="field-label" for="usEmail">E-mail (será o login)</label><input type="email" id="usEmail" data-usf="email" maxlength="120" value="' + escapeHtml(f.email) + '" autocomplete="off"></div>' +
    '<div class="field"><label class="field-label">Papel</label><div class="pb-acts" style="justify-content:flex-start;margin:0"><button type="button" class="btn ' + (f.papel === 'advogado' ? 'btn-primary' : 'btn-ghost') + ' pb-b" data-us="papel" data-k="advogado">Advogado</button><button type="button" class="btn ' + (f.papel === 'estagiario' ? 'btn-primary' : 'btn-ghost') + ' pb-b" data-us="papel" data-k="estagiario">Estagiário</button><button type="button" class="btn ' + (f.papel === 'secretaria' ? 'btn-primary' : 'btn-ghost') + ' pb-b" data-us="papel" data-k="secretaria">Secretária</button><button type="button" class="btn ' + (f.papel === 'familiar' ? 'btn-primary' : 'btn-ghost') + ' pb-b" data-us="papel" data-k="familiar">Familiar</button></div></div>' + (f.papel === 'familiar' || !((usS.perfis && usS.perfis.perfis) || []).length ? '' : '<div class="field"><label class="field-label" for="usPerfilConv">Perfil (opcional)</label><select id="usPerfilConv" class="filter-select" data-usf="perfil-convite" style="width:100%"><option value="">Padrão do papel</option>' + usS.perfis.perfis.map(function(pf){ return '<option value="' + escapeHtml(pf.id) + '"' + (f.perfilId === pf.id ? ' selected' : '') + '>' + escapeHtml(pf.nome) + ' (' + US_PAPEL[pf.base] + ')</option>'; }).join('') + '</select></div>')) +
    (f.papel === 'familiar' ? fSec('Módulos liberados', usModulosHtml(f.modulos, 'data-usmn') + '<div class="saldo-data" style="margin-top:4px" data-ii>Os dados dele ficam separados dos seus e você não os vê pelo app. Você liga ou desliga cada módulo quando quiser.</div>') : '') +
    (f.papel === 'advogado' ? fSec('OAB', '<div class="field"><label class="field-label">De quem é a OAB?</label>' + usOabsCampo(f.oabs, 'novo') + '<div class="saldo-data" style="margin-top:4px" data-ii>É o que decide quais processos ele enxerga. Marque quantas forem necessárias.</div></div>') : '') +
    (f.papel === 'familiar' ? '' : fSec('O que ' + (f.papel === 'advogado' ? 'o advogado' : (f.papel === 'secretaria' ? 'a secretária' : 'o estagiário')) + ' pode', '<div class="saldo-data" style="margin-bottom:6px" data-ii>Já vêm marcadas as caixas do ' + (f.perfilId ? 'perfil escolhido' : 'papel') + '. Marque ou desmarque o que quiser: vale só para esta pessoa.</div>' + usCaixasHtml(f.caps, usS.form.perfilId && usPerfilPor(f.perfilId) ? usPerfilPor(f.perfilId).caps : usPadroes(f.papel)))) +
    '<div class="pb-aviso" style="margin:6px 4px" data-ii>' + (f.papel === 'familiar' ? 'O familiar não abre nada do escritório (clientes, processos, publicações, agenda) nem as suas finanças: só os módulos marcados acima, com os dados dele.' : f.papel === 'advogado' ? 'O advogado vê, lança e cobra só os processos em que está cadastrado e marca o recebimento dos honorários deles.' : f.papel === 'secretaria' ? 'A secretária cuida da agenda, dos clientes, dos processos (cadastro e arquivos), das minutas, da cobrança (só <b>lembrar e anotar</b>) e das visitas ao escritório. <b>Não marca recebimento</b> e não abre publicações, Iniciais, acordos, alvarás, próximos passos, atualização, finanças, configurações nem backup.' : 'O estagiário lança e edita Iniciais, Acordos e Alvarás e faz cobrança, mas <b>não marca recebimento</b> de honorários e <b>não abre</b> finanças, configurações nem backup.') + (f.papel === 'familiar' ? '' : ' Nenhum deles abre as suas finanças pessoais.') + '</div>' +
    (f.erro ? '<div class="form-error">' + escapeHtml(f.erro) + '</div>' : '') +
    '<div class="f-rod-in"><button type="button" class="btn btn-primary" data-us="gerar">Gerar link de convite</button></div>';
}
function usGerar(){
  var f = usS.form; if (usS.ocupado) return;
  if (f.nome.trim().length < 2) { f.erro = 'Informe o nome da pessoa.'; return usDesenhar(); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) { f.erro = 'Informe um e-mail válido.'; return usDesenhar(); }
  if (f.papel === 'advogado' && !f.oabs.length) { f.erro = 'Marque ao menos uma OAB para o advogado.'; return usDesenhar(); }
  if (f.papel === 'familiar' && !f.modulos.length) { f.erro = 'Libere ao menos um módulo para o familiar.'; return usDesenhar(); }
  usS.ocupado = true;
  sgApi('/api/usuarios', 'POST', { nome: f.nome.trim(), email: f.email.trim(), papel: f.papel, perfilId: f.papel !== 'familiar' && f.perfilId ? f.perfilId : undefined, oabs: f.papel === 'advogado' ? f.oabs : [], caps: f.papel === 'familiar' ? undefined : f.caps, modulos: f.papel === 'familiar' ? f.modulos : undefined }).then(function(r){
    usS.ocupado = false; usS.link = { link: r.link, expira: r.expira, nome: f.nome.trim(), papel: f.papel, copiado: false }; usS.tela = 'link'; usS.dados = null; usDesenhar0(); usCarregar0();
  }).catch(function(e){ usS.ocupado = false; f.erro = e.message; usDesenhar(); });
}
function usDesenhar0(){ var el = qs('overlayUsuariosC'); if (el && usS.tela === 'link') el.innerHTML = usHtmlLink(); }
function usCarregar0(){ sgApi('/api/usuarios').then(function(r){ usS.dados = r; }); sgApi('/api/usuarios/perfis').then(function(r){ usS.perfis = r; }).catch(function(){}); }
function usHtmlLink(){
  var l = usS.link, txt = 'Olá! Segue o seu convite para o Horus. Abra o link, confira seus dados e crie a sua senha (vale por 48 horas e só pode ser usado uma vez): ' + l.link;
  return usVoltar() + '<div class="pb-sec"><div class="pb-sec-t">Convite criado · ' + escapeHtml(l.nome) + ' (' + US_PAPEL[l.papel] + ')</div></div>' +
    '<div class="field"><label class="field-label" for="usLink">Link de convite</label><input type="text" id="usLink" readonly value="' + escapeHtml(l.link) + '" style="font-family:ui-monospace,monospace;font-size:var(--t2)"></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-us="copiar">' + (l.copiado ? 'Link copiado' : 'Copiar link') + '</button><a class="btn btn-ghost pb-b" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txt) + '" style="text-decoration:none">Enviar pelo WhatsApp</a></div>' +
    '<div class="pb-aviso" style="margin:8px 4px">Vale por <b>48 horas</b> e <b>só pode ser usado uma vez</b>. Este link aparece só agora: se perder, abra o convite na lista e gere outro.</div>';
}
/* ---------- ficha de uma pessoa ---------- */
function usPessoa(id){ return (usS.dados.usuarios || []).filter(function(u){ return u.id === id; })[0]; }
function usAbrirFicha(id){ usS.sel = id; usS.tela = 'ficha'; usS.sessoes = []; usS.msg = ''; usDesenhar(); sgApi('/api/usuarios/' + encodeURIComponent(id) + '/sessoes').then(function(r){ usS.sessoes = r.sessoes || []; if (usS.tela === 'ficha' && usS.sel === id) usDesenhar(); }).catch(function(){}); }
function usHtmlFicha(){
  var u = usPessoa(usS.sel); if (!u) return usVoltar() + '<div class="pb-aviso">Pessoa não encontrada.</div>';
  var h = usVoltar() + '<div class="pb-sec"><div class="pb-sec-t">' + escapeHtml(u.nome) + '</div><div class="pb-aviso">' + escapeHtml(u.email) + ' · ' + US_PAPEL[u.papel] + (u.ativo ? '' : ' · <b>desativado</b>') + (u.criadoEm ? ' · entrou em ' + escapeHtml(new Date(u.criadoEm).toLocaleDateString('pt-BR')) : '') + '</div></div>';
  if (u.papel === 'familiar') h += fSec('Módulos liberados', usModulosHtml(u.modulos || [], 'data-usm') + '<div class="saldo-data" style="margin-top:4px" data-ii>Marcar ou desmarcar vale na hora. Os dados dele continuam guardados mesmo com o módulo desligado.</div>');
  else h += fSec('Papel e OAB', '<div class="field"><label class="field-label" for="usPapelFicha">Papel</label><select id="usPapelFicha" class="filter-select" data-usf="papel-ficha" style="width:100%"><option value="advogado"' + (u.papel === 'advogado' ? ' selected' : '') + '>Advogado</option><option value="estagiario"' + (u.papel === 'estagiario' ? ' selected' : '') + '>Estagiário</option><option value="secretaria"' + (u.papel === 'secretaria' ? ' selected' : '') + '>Secretária</option></select></div>' + (u.papel === 'advogado' ? '<div class="field"><label class="field-label">OABs vinculadas</label>' + usOabsCampo(u.oabs, 'ficha') + '</div>' : ''));
  if (u.papel !== 'familiar'){
    var perfs = (usS.perfis && usS.perfis.perfis) || [];
    if (perfs.length) h += fSec('Perfil', '<div class="field"><label class="field-label" for="usPerfilFicha">Perfil de acesso</label><select id="usPerfilFicha" class="filter-select" data-usf="perfil-ficha" style="width:100%"><option value="">Nenhum (padrão do papel)</option>' + perfs.map(function(pf){ return '<option value="' + escapeHtml(pf.id) + '"' + (u.perfilId === pf.id ? ' selected' : '') + '>' + escapeHtml(pf.nome) + ' (' + US_PAPEL[pf.base] + ')</option>'; }).join('') + '</select><div class="saldo-data" style="margin-top:4px" data-ii>Trocar o perfil recomeça as caixas do ponto de partida do perfil novo.</div></div>');
    h += fSec('Abas, ferramentas e avisos', '<div class="saldo-data" style="margin-bottom:6px" data-ii>Marque o que esta pessoa pode usar. As caixas com o selo <b>mudou</b> são ajustes só dela; o resto vem do ' + (u.perfilId ? 'perfil' : 'papel') + '. Vale na hora, no próximo acesso dela.</div>' + usCaixasHtml(u.caps || {}, u.capsBase) + '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-us="caixas-padrao">Voltar ao padrão do ' + (u.perfilId ? 'perfil' : 'papel') + '</button></div>');
  }
 h += fSec('Aparelhos conectados', (usS.sessoes.length ? usS.sessoes.map(function(s){
    return '<div class="pb-card" style="--pb-bar:#8A93AD"><div class="pb-l1"><span>' + sgSegIcone(s.rotulo) + ' ' + escapeHtml(s.rotulo) + '</span></div><div class="pb-proc">' + (s.lugar ? escapeHtml(s.lugar) + ' · ' : '') + 'último uso ' + escapeHtml(sgDataHora(s.ultimo)) + '</div><div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-us="encerrar" data-k="' + escapeHtml(s.id) + '">Encerrar</button></div></div>';
  }).join('') : '<div class="saldo-data">Nenhum aparelho conectado agora.</div>'));
  h += '<div class="pb-acts">' + (usS.sessoes.length > 1 ? '<button type="button" class="btn btn-ghost pb-b" data-us="encerrar-todas">Encerrar todas as sessões</button>' : '') +
    (u.ativo ? (usS.msg === 'desativar' ? '<button type="button" class="btn btn-primary pb-b" data-us="desativar-ok">Confirmar: desativar agora</button><button type="button" class="btn btn-ghost pb-b" data-us="desativar-nao">Cancelar</button>' : '<button type="button" class="btn btn-ghost pb-b" data-us="desativar">Desativar acesso</button>') : '<button type="button" class="btn btn-primary pb-b" data-us="reativar">Reativar acesso</button>') + '</div>' +
    '<div class="pb-aviso" style="margin:6px 4px" data-ii>Desativar tira o acesso na hora e encerra as sessões, mas guarda o histórico do que a pessoa fez. Dá para reativar. Não existe “excluir pessoa”.</div>';
  return h;
}
function usHtmlConvitePendente(){
  var c = (usS.dados.convites || []).filter(function(x){ return x.id === usS.sel; })[0]; if (!c) return usVoltar() + '<div class="pb-aviso">Convite não encontrado (já usado, vencido ou cancelado).</div>';
  return usVoltar() + '<div class="pb-sec"><div class="pb-sec-t">' + escapeHtml(c.nome) + '</div><div class="pb-aviso">' + escapeHtml(c.email) + ' · ' + US_PAPEL[c.papel] + (c.papel === 'advogado' ? ' · OAB ' + escapeHtml(c.oabs.join(', ')) : '') + ' · ' + escapeHtml(usHoras(c.expira)) + '</div></div>' +
    '<div class="pb-aviso">O link anterior não pode ser mostrado de novo (o servidor guarda só o resumo dele). Gere outro: o anterior deixa de valer.</div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-us="novo-link" data-k="' + escapeHtml(c.id) + '">Gerar outro link</button><button type="button" class="btn btn-ghost pb-b" data-us="cancelar-convite" data-k="' + escapeHtml(c.id) + '">Cancelar convite</button></div>';
}
/* ---------- ações ---------- */
function usPut(corpo, ok){
  var u = usPessoa(usS.sel); if (!u || usS.ocupado) return Promise.resolve(); usS.ocupado = true;
  return sgApi('/api/usuarios/' + encodeURIComponent(u.id), 'PUT', corpo).then(function(r){ usS.ocupado = false; Object.keys(r).forEach(function(k){ u[k] = r[k]; }); if (ok) toast(ok); usS.msg = ''; usDesenhar(); return usCarregar0(); })
    .catch(function(e){ usS.ocupado = false; toast('Não consegui salvar: ' + e.message); usDesenhar(); });
}
/* uma caixa marcada ou desmarcada: no convite e no perfil só guarda e redesenha; na ficha de uma pessoa grava na hora */
function usCapsAtuais(){
  if (usS.tela === 'perfil') return usS.pf.caps;
  if (usS.tela === 'convidar') return usS.form.caps;
  var u = usPessoa(usS.sel); return u ? usCopia(u.caps) : null;
}
function usCaixaMudou(id, v){
  var caps = usCapsAtuais(); if (!caps) return;
  usCapSet(caps, id, v);
  if (usS.tela === 'ficha') usPut({ caps: caps }, 'Caixa atualizada.'); else usDesenhar();
}
function usEscolherPerfilConvite(id){
  var f = usS.form, pf = id ? usPerfilPor(id) : null; f.perfilId = pf ? pf.id : '';
  if (pf){ f.papel = pf.base; f.caps = usCopia(pf.caps); } else f.caps = usPadroes(f.papel);
  usDesenhar();
}
/* ---------- perfis de acesso ---------- */
function usHtmlPerfil(){
  var pf = usS.pf, novo = !pf.id, cat = usCat();
  var base = novo ? '<div class="field"><label class="field-label">Parte de</label><div class="pb-acts" style="justify-content:flex-start;margin:0">' + US_BASES.map(function(b){ return '<button type="button" class="btn ' + (pf.base === b[0] ? 'btn-primary' : 'btn-ghost') + ' pb-b" data-us="pf-base" data-k="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '</div><div class="saldo-data" style="margin-top:4px" data-ii>' + escapeHtml(US_BASES.filter(function(b){ return b[0] === pf.base; })[0][2]) + '. As caixas abaixo já vêm marcadas assim; ajuste do jeito que quiser.</div></div>'
    : '<div class="saldo-data" data-ii>Parte de <b>' + US_PAPEL[pf.base] + '</b> (não muda depois; para outro ponto de partida, crie outro perfil).</div>';
  var qtd = (usPerfilPor(pf.id) || {}).usuarios || 0;
  return usVoltar() + '<div class="pb-sec"><div class="pb-sec-t">' + (novo ? 'Criar perfil' : 'Perfil: ' + escapeHtml(pf.nome)) + '</div></div>' +
    fSec('Nome e ponto de partida', '<div class="field"><label class="field-label" for="usPfNome">Nome do perfil (por exemplo: Advogado júnior, Gerente)</label><input type="text" id="usPfNome" data-usn="1" maxlength="60" value="' + escapeHtml(pf.nome) + '" autocomplete="off"></div>' + base) +
    fSec('O que este perfil pode', cat ? usCaixasHtml(pf.caps, usPadroes(pf.base)) + '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-us="pf-padrao">Voltar ao padrão de ' + US_PAPEL[pf.base] + '</button></div>' : '<div class="saldo-data">Carregando as caixas…</div>') +
    (pf.erro ? '<div class="form-error">' + escapeHtml(pf.erro) + '</div>' : '') +
    '<div class="f-rod-in"><button type="button" class="btn btn-primary" data-us="pf-salvar">' + (novo ? 'Criar perfil' : 'Salvar perfil') + '</button></div>' +
    (novo ? '' : '<div class="pb-acts">' + (usS.msg === 'excluir-perfil' ? '<button type="button" class="btn btn-primary pb-b" data-us="pf-excluir-ok">Confirmar: excluir o perfil</button><button type="button" class="btn btn-ghost pb-b" data-us="pf-excluir-nao">Cancelar</button>' : '<button type="button" class="btn btn-ghost pb-b" data-us="pf-excluir">Excluir perfil</button>') + '</div>' +
      '<div class="pb-aviso" style="margin:6px 4px" data-ii>' + (qtd ? qtd + (qtd === 1 ? ' pessoa usa' : ' pessoas usam') + ' este perfil: ao salvar, elas recebem as caixas novas (ajustes pessoais continuam). Ao excluir, voltam ao padrão do papel.' : 'Ninguém usa este perfil ainda.') + '</div>');
}
function usPerfilNovo(){ usS.pf = { id: '', nome: '', base: 'estagiario', caps: usPadroes('estagiario'), erro: '' }; usS.tela = 'perfil'; usS.msg = ''; usDesenhar(); }
function usPerfilAbrir(id){ var p = usPerfilPor(id); if (!p) return; usS.pf = { id: p.id, nome: p.nome, base: p.base, caps: usCopia(p.caps), erro: '' }; usS.tela = 'perfil'; usS.msg = ''; usDesenhar(); }
function usPerfilSalvar(){
  var pf = usS.pf; if (usS.ocupado) return;
  if (String(pf.nome).trim().length < 2){ pf.erro = 'Dê um nome ao perfil.'; return usDesenhar(); }
  usS.ocupado = true;
  sgApi('/api/usuarios/perfis' + (pf.id ? '/' + encodeURIComponent(pf.id) : ''), pf.id ? 'PUT' : 'POST', { nome: String(pf.nome).trim(), base: pf.base, caps: pf.caps }).then(function(){
    usS.ocupado = false; toast(pf.id ? 'Perfil salvo.' : 'Perfil criado.'); usS.tela = 'lista'; usS.pf = null; usCarregar();
  }).catch(function(e){ usS.ocupado = false; pf.erro = e.message; usDesenhar(); });
}
function usPerfilExcluir(){
  var pf = usS.pf; if (usS.ocupado || !pf || !pf.id) return; usS.ocupado = true;
  sgApi('/api/usuarios/perfis/' + encodeURIComponent(pf.id), 'DELETE').then(function(){ usS.ocupado = false; toast('Perfil excluído.'); usS.tela = 'lista'; usS.pf = null; usS.msg = ''; usCarregar(); })
    .catch(function(e){ usS.ocupado = false; toast('Não consegui excluir: ' + e.message); });
}
function usOabMarcou(k, v){
  if (usS.tela === 'convidar') { var l = usS.form.oabs, i = l.indexOf(k); if (v && i < 0) l.push(k); if (!v && i >= 0) l.splice(i, 1); return; }
  var u = usPessoa(usS.sel); if (!u) return; var n = u.oabs.filter(function(x){ return x !== k; }); if (v) n.push(k);
  if (!n.length){ toast('Advogado precisa de ao menos uma OAB.'); usDesenhar(); return; }
  usPut({ oabs: n }, 'OABs atualizadas.');
}
function usOutraOab(onde){
  var f = usS.form || {}, num = String(f.outraNum || '').replace(/\D/g, '').replace(/^0+/, ''), uf = String(f.outraUf || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (num.length < 3 || uf.length !== 2){ toast('Informe o número da OAB e a UF (duas letras).'); return; }
  var k = num + '/' + uf; f.outraNum = '';
  if (onde === 'novo'){ if (f.oabs.indexOf(k) < 0) f.oabs.push(k); usDesenhar(); }
  else { var u = usPessoa(usS.sel); if (u && u.oabs.indexOf(k) < 0) usPut({ oabs: u.oabs.concat([k]) }, 'OAB acrescentada.'); }
}
function usPapelFicha(p){ var u = usPessoa(usS.sel); if (!u || u.papel === p) return; usPut(u.perfilId ? { papel: p, perfilId: '' } : { papel: p, caps: {} }, 'Papel alterado.'); }   /* trocar o papel recomeça as caixas (as de antes eram de outro ponto de partida) */
function usClique(a, k, b){
  if (a === 'voltar'){ usS.tela = 'lista'; usS.msg = ''; usDesenhar(); usCarregar(); }
  else if (a === 'convidar'){ usNovoForm(); usS.tela = 'convidar'; usDesenhar(); }
  else if (a === 'papel'){ usS.form.papel = k; usS.form.perfilId = ''; usS.form.caps = k === 'familiar' ? {} : usPadroes(k); usDesenhar(); }
  else if (a === 'grupo'){ usS.abertos[k] = !usS.abertos[k]; usDesenhar(); }
  else if (a === 'novo-perfil') usPerfilNovo();
  else if (a === 'abrir-perfil') usPerfilAbrir(k);
  else if (a === 'pf-base'){ if (usS.pf && !usS.pf.id){ usS.pf.base = k; usS.pf.caps = usPadroes(k); usDesenhar(); } }
  else if (a === 'pf-padrao'){ if (usS.pf){ usS.pf.caps = usPadroes(usS.pf.base); usDesenhar(); } }
  else if (a === 'pf-salvar') usPerfilSalvar();
  else if (a === 'pf-excluir'){ usS.msg = 'excluir-perfil'; usDesenhar(); }
  else if (a === 'pf-excluir-nao'){ usS.msg = ''; usDesenhar(); }
  else if (a === 'pf-excluir-ok') usPerfilExcluir();
  else if (a === 'caixas-padrao') usPut({ caps: {} }, 'Caixas no padrão.');
  else if (a === 'novo-outra-oab') usOutraOab('novo');
  else if (a === 'ficha-outra-oab') usOutraOab('ficha');
  else if (a === 'gerar') usGerar();
  else if (a === 'copiar'){
    var l = usS.link, fim = function(){ l.copiado = true; qs('overlayUsuariosC').innerHTML = usHtmlLink(); };
    try { navigator.clipboard.writeText(l.link).then(fim, function(){ var i = qs('usLink'); i.select(); document.execCommand('copy'); fim(); }); } catch (e) { var i2 = qs('usLink'); if (i2){ i2.select(); try { document.execCommand('copy'); } catch (x) {} } fim(); }
  }
  else if (a === 'abrir') usAbrirFicha(k);
  else if (a === 'abrir-convite'){ usS.sel = k; usS.tela = 'convite'; usDesenhar(); }
  else if (a === 'novo-link'){ if (usS.ocupado) return; usS.ocupado = true; var c = (usS.dados.convites || []).filter(function(x){ return x.id === k; })[0]; sgApi('/api/usuarios/convites/' + encodeURIComponent(k) + '/novo-link', 'POST', {}).then(function(r){ usS.ocupado = false; usS.link = { link: r.link, expira: r.expira, nome: c ? c.nome : '', papel: c ? c.papel : 'estagiario', copiado: false }; usS.tela = 'link'; usDesenhar0(); usCarregar0(); }).catch(function(e){ usS.ocupado = false; toast('Não consegui gerar: ' + e.message); }); }
  else if (a === 'cancelar-convite'){ if (usS.ocupado) return; usS.ocupado = true; sgApi('/api/usuarios/convites/' + encodeURIComponent(k), 'DELETE').then(function(){ usS.ocupado = false; toast('Convite cancelado.'); usS.tela = 'lista'; usCarregar(); }).catch(function(e){ usS.ocupado = false; toast('Não consegui cancelar: ' + e.message); }); }
  else if (a === 'encerrar' || a === 'encerrar-todas'){
    if (usS.ocupado) return; usS.ocupado = true; var id = usS.sel;
    sgApi('/api/usuarios/' + encodeURIComponent(id) + '/sessoes' + (a === 'encerrar' ? '/' + encodeURIComponent(k) : ''), 'DELETE').then(function(){ usS.ocupado = false; toast('Sessão encerrada.'); usAbrirFicha(id); usCarregar0(); }).catch(function(e){ usS.ocupado = false; toast('Não consegui encerrar: ' + e.message); });
  }
  else if (a === 'desativar'){ usS.msg = 'desativar'; usDesenhar(); }
  else if (a === 'desativar-nao'){ usS.msg = ''; usDesenhar(); }
  else if (a === 'desativar-ok') usPut({ ativo: false }, 'Acesso desativado.').then(function(){ usAbrirFicha(usS.sel); });
  else if (a === 'reativar') usPut({ ativo: true }, 'Acesso reativado.');
}
window.__horusTeste = Object.assign(window.__horusTeste || {}, { usAbrir: usAbrir });
(function(){
  var st = document.createElement('style');
  st.textContent = '#overlayUsuariosC>*{flex-shrink:0}#overlayUsuariosC .ad-it input[type=checkbox]{flex:none}' +
    '.us-gr{border:1px solid var(--border);border-radius:12px;margin:6px 0}.us-gr-h{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;min-height:48px;padding:8px 12px;background:none;border:0;text-align:left;font:inherit;color:inherit;cursor:pointer}.us-gr-s{font-size:var(--t5,18px);color:var(--ink-soft)}.us-gr-b{padding:0 12px 8px}';
  document.head.appendChild(st);
})();
