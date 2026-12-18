/* ============================================================
   O APLICATIVO POR PAPEL (prefixo pp) — Fase 5, etapa 5.7.
   O app marca a página (<html>) com o papel de quem entrou (public/shim.js): "so-central" (não é o proprietário), "papel-advogado",
   "papel-estagiario" e "sem-totais" (sem a permissão "Ver totais"). Aqui fica o que depende disso:
   - Finanças, Análises, Construção, Extratos, Recebi R$, Fechamento, Relatório do Murilo, Backup e Exportar SOMEM para quem não é o proprietário
     (e as telas não abrem nem pela barra, nem por atalho, nem pelo endereço);
   - Cobrança de clientes: só o advogado, e só com os clientes dos processos em que ele está (o servidor já entrega só esses registros);
   - Central de atenção e avisos do sistema: o que é financeiro ou do proprietário (relatório do Murilo, obra, despesas, backup) não aparece;
   - totais e indicadores de honorários somem de quem não tem "Ver totais";
   - barra de baixo do celular: "Finanças" dá lugar a "Agenda";
   - "Configurações" vira "Minha conta" (senha e aparelhos).
   O servidor continua sendo quem decide o que cada pessoa pode ler e gravar; isto aqui só tira da tela o que a pessoa não pode usar.
   ============================================================ */
/* Caixas de permissão (perfis personalizados): o servidor devolve em /api/eu o mapa "caixa → ligada?" (public/shim.js guarda em __horusEu.caps).
   O proprietário tem todas; o familiar não usa caixas (só os módulos dele). As telas, as ferramentas e os avisos perguntam à caixa, não ao papel. */
var PP_TAB_CAP = { peticoes: 'iniciais.ver', acordos: 'acordos.ver', alvaras: 'alvaras.ver', clientes: 'clientes.ver', processos: 'processos.ver', agenda: 'agenda.ver', minutas: 'minutas.ver', publicacoes: 'publicacoes.ver', revisoes: 'revisoes.ver', passos: 'passos.ver', atualizacao: 'atualizacao.ver', delegadas: 'delegadas.ver', conversas: 'conversas.ver', arquivados: 'arquivados.ver' };
function ppSecretaria(){ return ppPapel() === 'secretaria'; }
function ppPapel(){ return window.__papel || 'proprietario'; }
function ppDono(){ return ppPapel() === 'proprietario'; }
function ppCap(id){ if (ppDono()) return true; if (ppPapel() === 'familiar') return false; var e = window.__horusEu; return !!(e && e.caps && e.caps[id]); }
function ppNc(id){ return '.nc-' + String(id).replace(/\./g, '-'); }   /* classe que a página recebe quando a caixa está DESLIGADA (public/shim.js) */
function ppVerTotais(){ return ppCap('totais.ver'); }
/* registrar ou desfazer recebimento: sem a caixa some o botão e os quadradinhos de "pago" ficam só para ver (o servidor também recusa) */
function ppPodeReceber(){ return ppCap('recebimento.marcar'); }
/* cobrar clientes: lembrar e anotar (o servidor entrega só os clientes que a pessoa pode ver) */
function ppPodeCobrar(){ return ppCap('cobrar'); }
/* texto da busca global de quem não é o proprietário */
function ppBuscaTexto(){ return 'Buscar em tudo: clientes, processos, ' + (ppCap('publicacoes.ver') ? 'publicações' : 'minutas') + '…'; }
function ppFamiliar(){ return ppPapel() === 'familiar'; }
function ppFamModulos(){ var e = window.__horusEu; return (e && e.modulos) || []; }
function ppFamTela(tab){ var m = ppFamModulos(); if (tab === 'configuracoes') return true; if (tab === 'inicio') return m.length > 0; if (tab === 'obra') return m.indexOf('obra') >= 0; if (tab === 'financeiro' || tab === 'analises' || tab === 'extratos') return m.indexOf('financas') >= 0; return false; }
function ppFamInicial(){ return ppFamTela('inicio') ? 'inicio' : (ppFamTela('obra') ? 'obra' : (ppFamTela('financeiro') ? 'financeiro' : 'configuracoes')); }
function ppTelaPermitida(tab){
  if (ppFamiliar()) return ppFamTela(tab);
  if (ppDono()) return true;
  if (tab === 'notasfiscais') return ppPapel() === 'advogado' && ppCap('notas.emitir');   /* o proprietário já passou acima; o advogado só com a caixa "Notas fiscais" (as notas dele ficam no cofre dele) */
  if (PP_TAB_CAP[tab]) return ppCap(PP_TAB_CAP[tab]);
  if (tab === 'atendimentos') return ppCap('atendimentos.ver') || ppCap('visitas.ver');
  if (tab === 'financeiro' || tab === 'analises' || tab === 'extratos') return ppPapel() === 'advogado';   /* o advogado tem as finanças dele (cofre próprio) */
  return tab !== 'obra';
}
/* nome da PJ no menu e nos textos: o da pessoa logada (o proprietário continua "Hygor") */
function ppNomePj(){ var e = window.__horusEu, n = e && e.papel !== 'proprietario' && e.nome ? String(e.nome).trim().split(/\s+/)[0] : 'Hygor'; return n + ' (PJ)'; }
/* a aba de quem pediu: devolve uma aba que a pessoa pode abrir (usada ao trocar de aba) */
/* espera o servidor dizer quem é a pessoa; resolve true só para o proprietário (quem não é nunca pede o que é do proprietário) */
function ppDonoP(){
  var e = window.__horusEu;
  if (e && e.pronto) return Promise.resolve(e.papel === 'proprietario');
  return new Promise(function(res){ window.addEventListener('horus-eu', function(){ res(window.__horusEu.papel === 'proprietario'); }, { once: true }); });
}
function ppAbaValida(tab){ return ppTelaPermitida(tab) ? tab : (ppFamiliar() ? ppFamInicial() : 'inicio'); }
/* itens da Central de atenção que a pessoa pode ver: cada origem depende de uma caixa de "Avisos" (o proprietário vê tudo) */
var PP_AVISO_ORIGEM = { visita: 'aviso.visitas', atend: 'aviso.atendimentos', fixa: 'aviso.fixas', tfixa: 'aviso.prazos', despesa: 'aviso.contas', promessa: 'aviso.cobrancas', parado: 'aviso.prazos', exito: 'aviso.acordos', pet: 'aviso.pecas', revpar: 'aviso.pecas', passo: 'aviso.passos', conf: 'aviso.conferencia', dkass: 'aviso.documentos' };
function ppItemAtencaoOk(x){
  if (ppDono()) return true;
  var o = x.origem;
  if (o === 'relatorio' || o === 'obra' || o === 'murilo' || o === 'petuso') return false;   /* finanças e avisos do proprietário */
  if (o === 'upcoming') return ppCap(x.ehPrazo ? 'aviso.prazos' : 'aviso.cobrancas');   /* prazos e audiências × vencimentos de clientes */
  if (PP_AVISO_ORIGEM[o]) return ppCap(PP_AVISO_ORIGEM[o]);
  return true;
}

/* ---------- "Honorários dos seus processos" (advogado com "Ver totais"): a parte dele, pela divisão cadastrada em cada registro ---------- */
/* a fração que cabe a esta pessoa no registro: pela divisão; sem divisão e com um só advogado, tudo; sem divisão e com vários, não dá para saber (null) */
function ppFracaoMinha(doc){
  if (!doc) return null;
  var ks = esMinhasChaves(), partes = doc.divisao && Array.isArray(doc.divisao.partes) ? doc.divisao.partes : [];
  if (partes.length){ var s = 0, achou = false; partes.forEach(function(p){ if (p.oab && ks.indexOf(p.oab) >= 0){ s += Number(p.pct) || 0; achou = true; } }); return achou ? Math.max(0, Math.min(1, s / 100)) : null; }
  var adv = Array.isArray(doc.advogados) ? doc.advogados.length : 0;
  return adv <= 1 ? 1 : null;
}
function ppHonorariosMeus(){
  var mes = (typeof mesSelecionado !== 'undefined' && mesSelecionado) ? mesSelecionado : todayISO().slice(0, 7), aReceber = 0, recebido = 0, sem = {};
  listarUnidades().forEach(function(u){
    if (u.arquivado) return;
    if (u.direto){ aReceber += restanteUn(u); recebido += recebidoNoMesUn(u, mes); return; }   /* pagamento separado: a parcela já é só a parte dele */
    var doc = rcDocDe(u), f = ppFracaoMinha(doc);
    if (f === null){ sem[u.docTipo + '|' + u.docId] = 1; return; }
    aReceber += restanteUn(u) * f; recebido += recebidoNoMesUn(u, mes) * f;
  });
  return { aReceber: aReceber, recebido: recebido, sem: Object.keys(sem).length, mes: mes };
}
function ppDesenharHon(){
  var el = document.getElementById('ppHon'); if (!el) return;
  if (ppPapel() !== 'advogado' || !ppVerTotais()){ el.innerHTML = ''; return; }
  var h = ppHonorariosMeus();
  el.innerHTML = '<div class="ini-card"><div class="lbl">Honorários dos seus processos</div><div class="hero-val" style="font-size:var(--t7,22px)">' + fmtMoeda(h.aReceber) + ' <span class="saldo-data" style="font-weight:600">sua parte a receber</span></div>' +
    '<div class="saldo-data">recebido em ' + mesLabel(h.mes) + ': ' + fmtMoeda(h.recebido) + ' · só os processos em que você está' + (h.sem ? ' · ' + h.sem + (h.sem === 1 ? ' registro sem divisão definida não entra' : ' registros sem divisão definida não entram') : '') + '</div></div>';
}
/* rótulo "recebida por X" nas parcelas pagas de processos com divisão */
function ppPor(n){
  var pago = n && (n.pago || n.status === 'recebido' || n.status === 'recebida');   /* parcela/à vista (pago) ou acordo e alvará inteiros (status recebido) */
  var s = pago && n.divisaoRec && n.divisaoRec.por ? String(n.divisaoRec.por).split(' ')[0] : '';
  return s ? ' <span class="pp-por">recebida por ' + escapeHtml(s) + '</span>' : '';
}
(function(){
  var st = document.createElement('style');
  /* some para todos que não são o proprietário (advogado inclusive): Construção, Relatório do Murilo, backup, leitura por IA (foto/PDF) e o aviso do sistema */
  var finTodos = ['[data-tab="obra"]', '#bodyObra', '#abrirRelMuriloBtn2', '#backupBtn', '#exportBtn', '#abrirLerDocBtn', '#avisoSistema', '#relModoSeg', '#inicioAbrirDivisao', '#inicioAbrirExtratos'];
  /* e só o estagiário perde o resto das Finanças (o advogado usa o cofre dele) */
  var finEst = ['[data-tab="financeiro"]', '[data-tab="analises"]', '[data-tab="extratos"]', '#drGrpFin', '#abrirRecebiBtn', '#abrirFechamentoBtn', '#finFabMenu', '#bodyFinanceiro', '#bodyAnalises', '#bodyExtratos'];
  st.textContent = finTodos.map(function(s){ return (/obra/i.test(s) ? '.so-central:not(.fam-obra) ' : '.so-central ') + s; }).concat(finEst.map(function(s){ return '.papel-estagiario ' + s + ',.papel-secretaria ' + s; })).join(',') + '{display:none!important}' +
    '.so-central:not(.pd-murilo) #abrirRelMuriloBtn,.papel-estagiario #abrirRelMuriloBtn,.papel-secretaria #abrirRelMuriloBtn{display:none!important}' +
    ppNc('recebimento.marcar') + ' [data-baixa-doc],' + ppNc('recebimento.marcar') + ' [data-pf="baixa"],' + ppNc('recebimento.marcar') + ' [data-pf="docbaixa"],' + ppNc('recebimento.marcar') + ' [data-arq-act="baixa"],' + ppNc('recebimento.marcar') + ' [data-acordo-status],' + ppNc('recebimento.marcar') + ' [data-alvara-status],' + ppNc('recebimento.marcar') + ' [data-receita-receber]{display:none!important}' +
    ['input[data-avista]', 'input[data-parcela]', 'input[data-acordo-parcela]', 'input[data-exavista]', 'input[data-exparcela]'].map(function(x){ return ppNc('recebimento.marcar') + ' ' + x; }).join(',') + '{pointer-events:none;opacity:.55}' +
    '.papel-secretaria #drGrpPecas,.papel-secretaria .pd-chip{display:none!important}' +
    ppNc('iniciais.ver') + ppNc('revisoes.ver') + ppNc('passos.ver') + ' #drGrpPecas{display:none!important}' +
    ['#abrirCobrancaMenuBtn', '#abrirCobrancaProprioBtn', '[data-cli-cobrar]', '[data-pf="cobrar"]'].map(function(x){ return ppNc('cobrar') + ' ' + x; }).join(',') + '{display:none!important}' +
    ppNc('aviso.prazos') + ' #inicioPrazos{display:none!important}' +
    ppNc('documentos.enviar') + ' .dk-bar{display:none!important}' +
    ppNc('atendimentos.ver') + ppNc('visitas.ver') + ' [data-tab="atendimentos"],' + ppNc('atendimentos.ver') + ppNc('visitas.ver') + ' #bodyAtendimentos{display:none!important}' +
    Object.keys(PP_TAB_CAP).map(function(t){ return ppNc(PP_TAB_CAP[t]) + ' [data-tab="' + t + '"]'; }).join(',') + '{display:none!important}' +
    '.sem-totais .ini-hero,.sem-totais .ini-kpi,.sem-totais #rsPainel,.sem-totais .rs-wrap,.sem-totais #stats{display:none!important}' +
    '#inicioAcoes{display:flex;flex-wrap:wrap;gap:8px;max-width:none}#inicioAcoes .acao{flex:0 0 auto;min-width:104px;padding:9px 16px}' +
    /* familiar: o menu e a barra de baixo mostram só o que foi liberado; o resto do escritório não aparece */
    '.papel-familiar #drawer .dr-it,.papel-familiar #drawer .dr-grp,.papel-familiar #btbar .bt-it:not(#btMais):not(.bt-fam):not(.bt-fam-i):not(.bt-fam-f),.papel-familiar #fabNew,.papel-familiar #finFabMenu,.papel-familiar #menuNav .dr-n{display:none!important}' +
    '.papel-familiar.fam-obra #drawer .dr-it[data-tab="obra"],.papel-familiar #drawer .dr-it[data-tab="configuracoes"],.papel-familiar #drawer #sairBtn,.papel-familiar.fam-obra #btbar .bt-fam{display:flex!important}' +
    '.papel-familiar.fam-fin #drawer .dr-it[data-tab="financeiro"],.papel-familiar.fam-fin #drawer .dr-it[data-tab="analises"],.papel-familiar.fam-fin #drawer .dr-it[data-tab="extratos"],.papel-familiar.fam-fin #btbar .bt-it[data-tab="financeiro"]{display:flex!important}' +
    '.papel-familiar.fam-fin #drawer .dr-it[data-tab="financeiro"][data-fin="pj"],.papel-familiar #drawer #abrirRecebiBtn,.papel-familiar [data-transferir-pf],.papel-familiar #finTransfNota,.papel-familiar #finTransfDesp{display:none!important}' +
    '.papel-familiar .cat-pk-lk{display:none!important}' +
    '.papel-familiar.fam-obra #drawer .dr-it[data-tab="inicio"],.papel-familiar.fam-fin #drawer .dr-it[data-tab="inicio"],.papel-familiar.fam-obra #btbar .bt-fam-i,.papel-familiar.fam-fin #btbar .bt-fam-i,.papel-familiar.fam-fin #btbar .bt-fam-f{display:flex!important}' +
    '.papel-familiar #bodyInicio>*:not(#iniSauda):not(#fmiCentral){display:none!important}' +
    '.bt-fam{display:none}' +
    '.papel-familiar [data-atualizar-saldo],.papel-familiar [data-ver-historico-saldo]{display:none!important}' +
    '.papel-familiar #btbar .bt-fam-i,.papel-familiar #btbar .bt-fam-f{display:none}' +
    '.so-central .ini-grid{row-gap:0}.so-central .ini-grid>*{margin-bottom:12px}.so-central #inicioAcoes{display:none!important}.bt-so,.bt-sec,.bt-pa{display:none!important}.papel-estagiario .bt-so,.papel-secretaria .bt-so,.papel-secretaria .bt-sec{display:flex!important}' +
    /* barra de baixo do proprietário e do advogado (13/12): Início, Agenda, Processos, Publicações, Finanças, Mais */
    'html:not(.papel-estagiario):not(.papel-secretaria):not(.papel-familiar) #btbar .bt-so,html:not(.papel-estagiario):not(.papel-secretaria):not(.papel-familiar) #btbar .bt-pa{display:flex!important}html:not(.papel-estagiario):not(.papel-secretaria):not(.papel-familiar) #btbar .bt-oa{display:none!important}html:not(.papel-estagiario):not(.papel-secretaria):not(.papel-familiar) #btbar .bt-it{font-size:calc(var(--t1) - 1px);letter-spacing:-.01em}html:not(.papel-estagiario):not(.papel-secretaria):not(.papel-familiar) #btbar .bt-it>span:not(.bt-n){max-width:100%;overflow:hidden;text-overflow:clip;white-space:nowrap}';
  document.head.appendChild(st);
  /* quando o servidor responde quem é a pessoa: sai de uma tela que não é dela e ajusta os rótulos */
  function aplicar(){
    if (ppDono()) return;
    try{ if (typeof activeTab !== 'undefined' && !ppTelaPermitida(activeTab)) setActiveTab(ppFamiliar() ? ppFamInicial() : 'inicio'); }catch(e){}
    var cf = document.querySelector('#drawer [data-tab="configuracoes"] .lab'); if (cf) cf.textContent = 'Minha conta';
    try{ if (typeof TITULOS_TELA !== 'undefined') TITULOS_TELA.configuracoes = 'Minha conta'; if (typeof atualizarTituloTela === 'function') atualizarTituloTela(); }catch(e){}
    try{ if (typeof renderPainelAtencao === 'function') renderPainelAtencao(); }catch(e){}
    try{ if (typeof MD_DEF !== 'undefined' && MD_DEF[activeTab]) mdRedesenhar(activeTab); }catch(e){}
    if (!ppPodeReceber() && !ppDono()){ try{ var ft = document.getElementById('filtroClienteTipo'); if (ft) Array.prototype.slice.call(ft.options).forEach(function(o){ if (o.value === 'receber' || o.value === 'atraso') ft.removeChild(o); }); }catch(e){} }
    try{ var nPj = ppNomePj(); document.querySelectorAll('[data-fin="pj"],.seg-btn[data-value="pj"]').forEach(function(el){ var l = el.querySelector('.lab') || el; if (l.textContent.trim() === 'Hygor (PJ)') l.textContent = nPj; if (el.title === 'Hygor (PJ)') el.title = nPj; }); }catch(e){}
    try{ var bg = document.getElementById('buscaGlobalInput'); if (bg) bg.placeholder = ppBuscaTexto(); }catch(e){}
    try{ var m = document.getElementById('relModoSeg'); if (m && typeof relModo !== 'undefined') relModo = 'proprio'; }catch(e){}
  }
  window.addEventListener('horus-eu', function(){ aplicar(); try{ ppDesenharHon(); }catch(e){} });
  if (window.__horusEu && window.__horusEu.pronto) aplicar();
  window.__horusTeste = Object.assign(window.__horusTeste || {}, { extAcharMov: (typeof extAcharMov === 'function' ? extAcharMov : null), ppPodeReceber: ppPodeReceber, ppPodeCobrar: ppPodeCobrar, ppPor: ppPor, ppHonorariosMeus: ppHonorariosMeus, ppDesenharHon: ppDesenharHon, ppItemAtencaoOk: ppItemAtencaoOk, ppTelaPermitida: ppTelaPermitida });
})();
