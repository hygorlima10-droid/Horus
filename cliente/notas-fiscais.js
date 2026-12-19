/* ============================================================
   NOTAS FISCAIS (NFS-e Nacional) — Fase 1 (prefixo nf). O proprietário e cada advogado com a caixa "Notas fiscais" (notas.emitir) usam; cada um só vê as próprias notas.
   - O dono prepara a nota aqui (dados prontos para copiar no Emissor Nacional), registra a nota emitida (número, chave, PDF) e envia por WhatsApp/e-mail.
   - Todo recebimento (honorários cadastrados e receitas avulsas da PJ) depois da data de início do controle aparece como "sem nota" na Central de atenção,
     até ter nota registrada ou ser DISPENSADO pelo advogado (a critério e responsabilidade dele; fica gravado quem, quando e por quê).
   - Coleção `notasFiscais` (proprietário; cada advogado com a caixa notas.emitir tem a sua em `notasFiscais@<id>`, como as finanças: src/colecoes.js): documento `cfg` (prestador, tomador fixo "Murilo", data de início) e um documento `r-<hash>` por recebimento.
   - A emissão direta na Receita (API com certificado digital) é a Fase 3 (docs/ESTUDO-NFSE.md); aqui só se guarda o que já foi emitido.
   Parte pura no começo (testada em Node: test/notas-fiscais.test.mjs); telas abaixo.
   ============================================================ */
var NF_COD_ADVOCACIA = '171401', NF_COD_ROTULO = '17.14.01 — Advocacia', NF_MUNICIPIO = 'Morrinhos-GO', NF_IBGE = '5213806';
var NF_FAIXAS_IV = [[180000, 0.045, 0], [360000, 0.09, 8100], [720000, 0.102, 12420], [1800000, 0.14, 39780], [3600000, 0.22, 183780], [4800000, 0.33, 828000]];
var NF_MOTIVOS = [['outro-sistema', 'Nota já emitida em outro sistema'], ['sem-servico', 'Não é serviço de advocacia (reembolso, aluguel, repasse…)'], ['coberto', 'Já coberto por outra nota'], ['outro', 'Outro motivo']];

/* ---------- parte pura ---------- */
/* Tabelas do Anexo IV por ano (advocacia). faixas = [limite RBT12, alíquota nominal, parcela a deduzir]; rep = repartição do DAS em % (IRPJ, CSLL, Cofins, PIS, ISS). A CPP patronal fica FORA do DAS no Anexo IV.
   Fase 6 (17/12): 2026 conferido com a LC 123; 2027 repete a de 2026 até a regra nova ser revista (decisão do dono: "em 2027 revemos"). Para 2027+ o RBT12 muda de regra (ver nfRbt12). */
var NF_REP_IV = [[18.8, 15.2, 17.67, 3.83, 44.5], [19.8, 15.2, 20.55, 4.45, 40], [20.8, 15.2, 19.73, 4.27, 40], [17.8, 19.2, 18.9, 4.1, 40], [18.8, 19.2, 18.08, 3.92, 40], [53.5, 21.5, 20.55, 4.45, 0]];
var NF_ANEXO_IV = { 2026: { faixas: NF_FAIXAS_IV, rep: NF_REP_IV }, 2027: { faixas: NF_FAIXAS_IV, rep: NF_REP_IV } };
var NF_ISS_TETO = 5;   // pontos percentuais: o ISS dentro do DAS nunca passa de 5% do valor (o que passar vai para os federais)
function nfAnexoIV(ano){
  ano = Number(ano) || 2026; var ks = Object.keys(NF_ANEXO_IV).map(Number).sort(function(a, b){ return a - b; }), k = ks[0];
  ks.forEach(function(x){ if (x <= ano) k = x; });
  return NF_ANEXO_IV[k];
}
/* alíquota do Simples Nacional, Anexo IV (advocacia): nominal da faixa e efetiva = (RBT12 × nominal − parcela a deduzir) ÷ RBT12. O valor é uma AJUDA: o contador confirma.
   `exata` = a efetiva sem arredondar (usada nas contas de dinheiro); `efetiva` = arredondada a 2 casas (vai na nota e na tela). */
function nfAliqIV(rbt12, ano){
  rbt12 = Number(rbt12) || 0; var t = nfAnexoIV(ano).faixas;
  if (rbt12 <= 0) return { faixa: 1, nominal: 4.5, deduzir: 0, efetiva: 4.5, exata: 4.5, limite: t[0][0] };
  for (var i = 0; i < t.length; i++){
    var f = t[i];
    if (rbt12 <= f[0]){ var ex = ((rbt12 * f[1] - f[2]) / rbt12) * 100; return { faixa: i + 1, nominal: Math.round(f[1] * 10000) / 100, deduzir: f[2], efetiva: Math.round(ex * 100) / 100, exata: ex, limite: f[0] }; }
  }
  return null;   // acima de R$ 4,8 milhões: fora do Simples
}
function nfC(v){ return Math.round((Number(v) || 0) * 100) / 100; }
/* quanto de imposto cai sobre `valor` recebido, dada a receita dos 12 meses (RBT12): total do DAS, parte do ISS de Morrinhos (teto de 5 pontos) e parte federal (IRPJ, CSLL, Cofins, PIS). Estimativa por valor:
   o boleto de verdade é sobre o total do mês. Na 6ª faixa o ISS sai do DAS (pago ao município); `issForaDas` avisa. */
function nfImpostoMes(valor, rbt12, ano){
  valor = Number(valor) || 0; var a = nfAliqIV(rbt12, ano); if (!a) return null;
  var rep = nfAnexoIV(ano).rep[a.faixa - 1], e = a.exata, issPts = Math.min(e * rep[4] / 100, NF_ISS_TETO), fedPts = e - issPts, somaFed = rep[0] + rep[1] + rep[2] + rep[3];
  var imposto = nfC(valor * e / 100), iss = nfC(valor * issPts / 100), fed = nfC(imposto - iss);
  var irpj = nfC(fed * rep[0] / somaFed), csll = nfC(fed * rep[1] / somaFed), cofins = nfC(fed * rep[2] / somaFed);
  return { faixa: a.faixa, nominal: a.nominal, deduzir: a.deduzir, efetiva: a.efetiva, exata: e, valor: nfC(valor), imposto: imposto, iss: iss, federais: fed, irpj: irpj, csll: csll, cofins: cofins, pis: nfC(fed - irpj - csll - cofins),
    issPct: e > 0 ? Math.round(issPts / e * 10000) / 100 : rep[4], issTeto: e * rep[4] / 100 > NF_ISS_TETO + 1e-9, issForaDas: rep[4] === 0, sobra: nfC(valor - imposto) };
}
/* "Quanto cobrar para sobrar X": X = líquido ÷ (1 − alíquota efetiva). A alíquota vem da receita dos 12 meses, não do valor cobrado. */
function nfCobrarParaSobrar(liquido, rbt12, ano){
  liquido = Number(liquido) || 0; var a = nfAliqIV(rbt12, ano); if (!a || a.exata >= 100) return null;
  var cobrar = nfC(liquido / (1 - a.exata / 100)), r = nfImpostoMes(cobrar, rbt12, ano); if (r) r.sobra = nfC(cobrar - r.imposto);
  return r;
}
/* efeito no boleto (DAS) do mês: o DAS é a receita do mês × a efetiva; `jaEntrou` é o que já entrou no mês antes deste valor */
function nfEfeitoBoleto(jaEntrou, valor, rbt12, ano){
  var a = nfAliqIV(rbt12, ano); if (!a) return null; jaEntrou = Number(jaEntrou) || 0; valor = Number(valor) || 0;
  var antes = nfC(jaEntrou * a.exata / 100), depois = nfC((jaEntrou + valor) * a.exata / 100);
  return { antes: antes, depois: depois, diferenca: nfC(depois - antes) };
}
/* quanto falta para a próxima faixa e se vale avisar (faltando menos de 10% do limite da faixa). Na 6ª faixa o "limite" é o teto do Simples (R$ 4,8 mi). */
function nfFaltaFaixa(rbt12, ano){
  var a = nfAliqIV(rbt12, ano); if (!a) return null; var t = nfAnexoIV(ano).faixas, falta = nfC(a.limite - (Number(rbt12) || 0)), prox = a.faixa < t.length ? nfAliqIV(a.limite, ano) : null;
  return { faixa: a.faixa, limite: a.limite, falta: falta, avisar: falta / a.limite < 0.1, proxima: a.faixa < t.length ? a.faixa + 1 : 0, efetivaNoLimite: prox ? prox.efetiva : null, foraDoSimples: a.faixa === t.length };
}
/* receita dos 12 meses (RBT12) para o mês `mesAlvo` (AAAA-MM), somando por DATA DE RECEBIMENTO os `itens` [{data, v}] e, para meses antes do Horus, os valores informados à mão `extra` {AAAA-MM: valor}.
   Regra de 2026: os 12 meses anteriores ao mês. Para 2027 em diante (LC 123 art. 18 §1º, redação da LC 214 art. 517): os 12 meses anteriores ao MÊS ANTERIOR (um mês a mais de defasagem).
   `inicio` = primeiro mês com dados no Horus: meses antes dele sem valor informado entram como "falta" (valem 0 e o app avisa). */
function nfRbt12(itens, mesAlvo, extra, inicio){
  var ano = Number(String(mesAlvo).slice(0, 4)) || 2026, desl = ano >= 2027 ? 2 : 1, por = {}, meses = [], total = 0, faltam = [];
  (itens || []).forEach(function(it){ var m = String(it.data || '').slice(0, 7); por[m] = (por[m] || 0) + (Number(it.v) || 0); });
  extra = extra || {};
  for (var k = 12 + desl - 1; k >= desl; k--){
    var m = nfMesSomar(mesAlvo, -k), v, origem;
    if (extra[m] != null && extra[m] !== '' && isFinite(Number(extra[m]))){ v = Number(extra[m]); origem = 'informado'; }
    else if (inicio && m < inicio){ v = 0; origem = 'falta'; faltam.push(m); }
    else { v = por[m] || 0; origem = 'horus'; }
    total += v; meses.push({ mes: m, valor: nfC(v), origem: origem });
  }
  return { total: nfC(total), meses: meses, faltam: faltam, desl: desl };
}
/* dia 20 do mês seguinte ao da receita: vencimento do DAS (se cair em fim de semana ou feriado, vale o próximo dia útil) */
function nfVencDas(mes){ var m = nfMesSomar(mes, 1); return '20/' + m.slice(5) + '/' + m.slice(0, 4); }
function nfHash(s){   /* cyrb53: 2 números → texto curto e fixo; serve de nome do documento (o texto original fica dentro do registro) */
  var h1 = 0xdeadbeef, h2 = 0x41c6ce57; s = String(s);
  for (var i = 0, ch; i < s.length; i++){ ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}
function nfRkSistema(chave, data, valor){ return String(chave) + '|' + String(data || '').slice(0, 10) + '|' + Math.round((Number(valor) || 0) * 100); }
function nfRkReceita(id, mes){ return 'rm|' + id + '|' + mes; }
function nfDocId(rk){ return 'r-' + nfHash(rk); }
function nfDigitos(s){ return String(s == null ? '' : s).replace(/\D/g, ''); }
/* a chave de acesso da NFS-e tem 50 caracteres e PODE ter letras (ex.: …1U07S1): nunca descartar as letras (17/12, nota nº 1) */
function nfChaveLimpa(s){ var c = String(s == null ? '' : s).toUpperCase().replace(/[^0-9A-Z]/g, ''); return (c.length === 53 && c.slice(0, 3) === 'NFS') ? c.slice(3) : c; }
function nfChaveOk(s){ return /^[0-9]{9}[0-9A-Z]{14}[0-9]{22}[0-9A-Z]{4}[0-9]$/.test(nfChaveLimpa(s)); }
function nfChaveMascara(s){ return nfChaveLimpa(s).slice(0, 50).replace(/([0-9A-Z]{4})(?=[0-9A-Z])/g, '$1 '); }
function nfMoeda(v){ return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function nfDataBr(iso){ var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
function nfDescricao(it){
  var base = 'Prestação de serviços advocatícios';
  var qual = String(it.acao || it.rot || '').trim();
  if (qual && !/^honor[aá]rios?\b/i.test(qual)) base += ' — ' + qual; else if (qual) base = 'Honorários advocatícios';
  if (it.processo) base += ' — Processo nº ' + it.processo;
  return base;
}
function nfMotivoRotulo(k){ var m = NF_MOTIVOS.filter(function(x){ return x[0] === k; })[0]; return m ? m[1] : 'Outro motivo'; }
/* texto para mandar a nota ao cliente (WhatsApp ou e-mail) */
function nfTextoEnvio(reg, prest){
  var l = ['Segue a nota fiscal de serviços (NFS-e)' + (reg.numero ? ' nº ' + reg.numero : '') + ', no valor de ' + nfMoeda(reg.valor) + (reg.cliente ? ', referente aos honorários advocatícios de ' + reg.cliente : '') + '.'];
  if (reg.chave) l.push('Chave de acesso: ' + nfChaveMascara(reg.chave));
  if (prest && prest.nome) l.push(prest.nome + (prest.cnpj ? ' — CNPJ ' + prest.cnpj : ''));
  return l.join('\n');
}
/* CEP 00000-000 */
function nfCepMascara(s){ var d = nfDigitos(s).slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; }
/* endereço em uma linha a partir das partes {logradouro, numero, bairro, cidade, uf, cep} */
function nfEndTexto(c){
  c = c || {};
  return [c.logradouro, c.numero, c.bairro, c.cidade && c.uf ? c.cidade + '-' + c.uf : (c.cidade || ''), c.cep ? 'CEP ' + c.cep : ''].filter(Boolean).join(', ');
}
/* dados do tomador (quem paga): cliente cadastrado ou o pagador fixo (Murilo). t.c = endereço em partes */
function nfTomadorDe(it, clientesLista, cfg){
  var t = { nome: it.cliente || '', doc: '', end: '', c: {}, email: '', fone: '', falta: [] };
  if (it.origem === 'murilo' && cfg && cfg.murilo && (cfg.murilo.nome || cfg.murilo.cnpj)){
    var m = cfg.murilo; t.nome = m.nome || t.nome; t.doc = m.cnpj || ''; t.email = m.email || ''; t.fone = m.fone || '';
    t.c = { logradouro: m.logradouro || '', numero: m.numero || '', bairro: m.bairro || '', cidade: m.cidade || 'Morrinhos', uf: m.uf || 'GO', cep: m.cep || '' };
  } else {
    var ids = (it.clienteIds || []).map(String), c = (clientesLista || []).filter(function(x){ return x && (ids.indexOf(String(x.id)) >= 0); })[0];
    if (!c && it.cliente){ var alvo = String(it.cliente).trim().toLowerCase(); c = (clientesLista || []).filter(function(x){ return x && String(x.nome || '').trim().toLowerCase() === alvo; })[0]; }
    if (c){
      var q = c.qual || {}, pj = c.tipoPessoa === 'pj' ? (c.pj || {}) : null, e = pj ? (pj.end || {}) : q;
      t.nome = c.nome || t.nome; t.doc = pj ? (pj.cnpj || '') : (q.cpf || ''); t.email = c.email || ''; t.fone = c.telefone || '';
      t.c = { logradouro: e.logradouro || '', numero: e.numero || '', bairro: e.bairro || '', cidade: e.cidade || '', uf: e.uf || '', cep: e.cep || '' };
      t.clienteId = c.id;
    }
  }
  t.end = nfEndTexto(t.c);
  if (!nfDigitos(t.doc)) t.falta.push('CPF/CNPJ');
  if (!t.end) t.falta.push('endereço');
  return t;
}
/* aplica o que o advogado editou na nota (campos preenchidos mandam; vazio = mantém o cadastro) */
function nfMesclarTomador(t, o){
  if (!o) return t;
  var r = { nome: t.nome, doc: t.doc, end: t.end, c: Object.assign({}, t.c), email: t.email, fone: t.fone, falta: [], clienteId: t.clienteId };
  ['nome', 'doc', 'email', 'fone'].forEach(function(k){ if (o[k] != null && String(o[k]).trim() !== '') r[k] = String(o[k]).trim(); });
  ['logradouro', 'numero', 'bairro', 'cidade', 'uf', 'cep'].forEach(function(k){ if (o[k] != null && String(o[k]).trim() !== '') r.c[k] = String(o[k]).trim(); });
  r.end = nfEndTexto(r.c);
  if (!nfDigitos(r.doc)) r.falta.push('CPF/CNPJ');
  if (!r.end) r.falta.push('endereço');
  return r;
}

/* Cancelar e substituir (Fase 5): motivos oficiais (XSD 1.02) e conferência dos campos antes de ir ao governo */
var NF_MOT_CANC = [['1', 'Erro na emissão (dados errados na nota)'], ['2', 'Serviço não prestado'], ['9', 'Outro motivo']];
var NF_MOT_SUBST = [['99', 'Outro motivo'], ['01', 'Desenquadramento do Simples Nacional'], ['02', 'Enquadramento no Simples Nacional'], ['03', 'Inclusão retroativa de imunidade ou isenção'], ['04', 'Exclusão retroativa de imunidade ou isenção'], ['05', 'Rejeição da nota pelo tomador']];
function nfExplicacaoErro(txt, obrigatoria){
  var t = String(txt || '').trim();
  if (!t) return obrigatoria ? 'Explique o motivo (de 15 a 255 letras).' : '';
  return t.length < 15 ? 'A explicação precisa ter pelo menos 15 letras.' : (t.length > 255 ? 'A explicação passa de 255 letras.' : '');
}
function nfCancErro(cMotivo, txt){ return ['1', '2', '9'].indexOf(String(cMotivo)) < 0 ? 'Escolha o motivo do cancelamento.' : nfExplicacaoErro(txt, true); }
function nfSubstErro(cMotivo, txt){ return NF_MOT_SUBST.every(function(m){ return m[0] !== String(cMotivo); }) ? 'Escolha o motivo da substituição.' : nfExplicacaoErro(txt, false); }
function nfMotivoRotulo2(lista, c){ var m = lista.filter(function(x){ return x[0] === String(c); })[0]; return m ? m[1] : ''; }
/* só se cancela/substitui pelo Horus a nota que o próprio Horus emitiu, com chave de 50 caracteres, ainda válida (emitida ou de teste) */
function nfNotaCancelavel(d){ return !!(d && d.emitidaPeloHorus && nfChaveOk(d.chave) && (d.status === 'emitida' || d.status === 'teste')); }
function nfCanceladaTexto(d){ return d && d.substituidaPor ? 'Substituída pela nota nº ' + (d.substituidaPor.numero || '—') : 'Cancelada: ' + ((d && d.cancelamento && d.cancelamento.motivo) || 'sem motivo'); }

/* ---------- estado e dados ---------- */
var nfS = { semXml: {}, ok: false, carregando: false, erro: '', docs: {}, cfg: null, aba: 'pend', sub: 'emit', mes: '', avPre: '', ficha: '', modo: '', msg: '', p: null, emi: { st: null, erro: '', enviando: false, res: null, prod: false, msg: '' }, av: null, cc: { enviando: false, res: null, mot: '', txt: '' }, sb: { enviando: false, res: null, v: null }, fichaC: '', filtro: false };
/* o proprietário e o advogado com a caixa "Notas fiscais" (notas.emitir), e só depois de o servidor confirmar o papel (antes disso o app presume proprietário e faria um pedido que o servidor recusa).
   Cada um enxerga só as próprias notas: o servidor entrega o cofre da pessoa (notasFiscais@<id>) e o certificado dela. */
function nfPode(){ try{ var e = window.__horusEu; return !!(e && e.pronto && (e.papel === 'proprietario' || e.papel === 'advogado')) && ppCap('notas.emitir'); }catch(x){ return false; } }
function nfCfg(){ return nfS.cfg || {}; }
function nfAtivo(){ return !!(nfS.cfg && nfS.cfg.desde); }
function nfCarregar(forcar){
  if (!nfPode()) return Promise.resolve();
  if (nfS.carregando) return nfS.p;
  if (nfS.ok && !forcar) return Promise.resolve();
  nfS.carregando = true;
  nfS.p = pbApi('/api/db/notasFiscais').then(function(r){
    nfS.docs = {}; (r.docs || []).forEach(function(d){ var x = d.data || {}; x.id = d.id; nfS.docs[d.id] = x; });
    nfS.cfg = nfS.docs.cfg || null; nfS.ok = true; nfS.erro = '';
  }).catch(function(e){ nfS.erro = e.message || 'erro'; }).then(function(){
    nfS.carregando = false;
    try{ if (typeof renderPainelAtencao === 'function') renderPainelAtencao(); }catch(e){}
    try{ if (typeof entAplicar === 'function' && activeTab === 'financeiro') entAplicar(); }catch(e){}
    nfBadge(); nfRefazerFichaCliente();
    nfDesenhar();
  });
  return nfS.p;
}
function nfSalvar(id, doc){
  doc.id = id; doc.atualizadoEm = new Date().toISOString();
  var antes = nfS.docs[id]; if (!antes) doc.criadoEm = doc.atualizadoEm;
  return pbApi('/api/db/notasFiscais/' + encodeURIComponent(id), 'PUT', doc).then(function(){
    nfS.docs[id] = doc; if (id === 'cfg') nfS.cfg = doc;
    try{ if (typeof renderPainelAtencao === 'function') renderPainelAtencao(); }catch(e){}
    nfBadge();
  });
}
function nfApagar(id){
  return pbApi('/api/db/notasFiscais/' + encodeURIComponent(id), 'DELETE').then(function(){
    delete nfS.docs[id];
    try{ if (typeof renderPainelAtencao === 'function') renderPainelAtencao(); }catch(e){}
    nfBadge();
  });
}
/* todos os recebimentos que pedem nota: honorários cadastrados (a parte do escritório) e receitas avulsas da PJ */
function nfItens(todas){
  var out = [];
  try{
    listarUnidades().forEach(function(u){
      if (ehObraUn(u)) return;
      recebimentosUn(u).forEach(function(x){
        var v = meuValor(u, x.valor); if (!(v > 0.004)) return;
        var d = String(x.data || '').slice(0, 10); if (!d) return;
        out.push({ rk: nfRkSistema(u.chave, d, x.valor), data: d, v: v, cliente: u.cliente || 'Sem nome', rot: u.label || '', acao: u.acao || '', processo: u.processo || '', origem: u.origem || '',
          clienteIds: u.clienteIds || [], docTipo: u.docTipo, docId: u.docId, tag: u.docTipo === 'acordo' ? 'Acordo' : (u.docTipo === 'alvara' ? 'Alvará' : (u.grupo === 'processo' ? 'Processo' : 'Inicial')) });
      });
    });
  }catch(e){ console.error('notas: honorários', e); }
  try{
    receitasManuais.forEach(function(r){
      if (!r || r.transferenciaId || r.semDivisao || (!todas && r.coluna !== 'pj')) return;
      var add = function(mes, data, valor){
        valor = Number(valor) || 0; if (!(valor > 0.004)) return;
        out.push({ rk: nfRkReceita(r.id, mes), data: String(data || (mes + '-01')).slice(0, 10), v: valor, cliente: r.descricao || r.nome || 'Receita avulsa', rot: 'Receita avulsa', acao: '', processo: '', origem: '', clienteIds: [], tag: 'Avulsa', rid: r.id });
      };
      if (r.recorrente){ Object.keys(r.recebimentos || {}).forEach(function(mes){ var g = r.recebimentos[mes]; if (g && g.recebido) add(mes, g.data, g.valor); }); }
      else add(r.mesReferencia || String(r.data || '').slice(0, 7), r.data, r.valor);
    });
  }catch(e){ console.error('notas: receitas avulsas', e); }
  return out;
}
function nfItemPorRk(rk){ return nfItens(true).filter(function(x){ return x.rk === rk; })[0] || null; }
function nfReg(rk){ var d = nfS.docs[nfDocId(rk)]; return d && d.rk === rk && (d.status === 'emitida' || d.status === 'dispensada') ? d : null; }
/* ajustes feitos à mão na ficha (tomador, descrição, data, valor…), guardados como rascunho enquanto a nota não foi emitida */
function nfAjuste(rk){ var d = nfS.docs[nfDocId(rk)]; return d && d.rk === rk && d.aj ? d.aj : {}; }
function nfEfetivo(it){
  var aj = nfAjuste(it.rk), v = aj.valor != null && aj.valor !== '' ? Number(aj.valor) : it.v;
  return { aj: aj, t: nfMesclarTomador(nfTomadorDe(it, clientes, nfCfg()), aj.tomador), desc: aj.descricao || nfDescricao(it), comp: aj.comp || it.data, valor: v, local: aj.local || NF_MUNICIPIO, cod: aj.cod || NF_COD_ROTULO, editado: !!(aj.tomador || aj.descricao || aj.comp || aj.valor != null || aj.local || aj.cod) };
}
function nfPendentes(){
  if (!nfAtivo()) return [];
  var desde = nfS.cfg.desde;
  return nfItens(false).filter(function(it){ return it.data >= desde && !nfReg(it.rk); }).sort(function(a, b){ return String(b.data).localeCompare(String(a.data)); });
}
function nfPorStatus(st){
  return Object.keys(nfS.docs).map(function(k){ return nfS.docs[k]; }).filter(function(d){ return d && d.rk && d.status === st && !d.avulsa; }).sort(function(a, b){ return String(b.data || '').localeCompare(String(a.data || '')); });
}

/* notas já canceladas no governo (arquivo c-<chave>), as mais recentes primeiro */
function nfCanceladas(){
  return Object.keys(nfS.docs).map(function(k){ return nfS.docs[k]; }).filter(function(d){ return d && d.status === 'cancelada' && d.chave; }).sort(function(a, b){ return String(b.canceladaEm || '').localeCompare(String(a.canceladaEm || '')); });
}
function nfAvulsas(){
  return Object.keys(nfS.docs).map(function(k){ return nfS.docs[k]; }).filter(function(d){ return d && d.avulsa && d.rk && d.status !== 'cancelada'; }).sort(function(a, b){ return String(b.emissao || b.data || '').localeCompare(String(a.emissao || a.data || '')); });
}
/* nota de TESTE (ambiente de testes do governo) já emitida para este recebimento: não vale e não tira o aviso de "sem nota" */
function nfTeste(rk){ var d = nfS.docs[nfDocId(rk)]; return d && d.rk === rk && d.status === 'teste' ? d : null; }

/* ---------- Central de atenção ---------- */
function nfAtencao(){
  if (!nfPode()) return [];
  if (!nfS.ok){ nfCarregar(); return []; }
  var n = nfPendentes().length; return n ? [{ n: n }] : [];
}
function nfCentralChip(x){
  return '<div class="stall-chip nf-central" data-nf="lista" data-aba="pend">' + upData(todayISO(), '') + '<div class="up-top"><span>' + x.n + (x.n === 1 ? ' recebimento sem nota fiscal' : ' recebimentos sem nota fiscal') +
    ' <span class="est est-breve">Notas</span></span></div><div class="up-when">emitir, registrar a nota ou dispensar · toque para ver</div></div>';
}
/* botão pequeno de status em cada recebimento (Entradas e outros) */
function nfBotaoHtml(rk){
  if (!nfPode() || !rk) return '';
  if (!nfS.ok) nfCarregar();
  var r = nfS.ok ? nfReg(rk) : null, rot = r ? (r.status === 'emitida' ? 'Nota nº ' + (r.numero || '—') + ' ✓' : 'Dispensada') : (nfS.ok && nfAtivo() ? 'Sem nota ›' : 'Nota ›'),
      cls = 'nf-bt' + (r ? (r.status === 'emitida' ? ' ok' : ' disp') : (nfS.ok && nfAtivo() ? ' falta' : ''));
  return '<button type="button" class="' + cls + '" data-nf="abrir" data-rk="' + escapeHtml(rk) + '" title="Abrir esta nota na aba Notas fiscais">' + rot + '</button>';
}

/* ---------- telas ---------- */
function nfCopiar(txt){
  var ok = function(){ toast('Copiado.'); };
  try{ if (navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(ok, function(){ nfCopiarVelho(txt); ok(); }); return; } }catch(e){}
  nfCopiarVelho(txt); ok();
}
function nfCopiarVelho(txt){ var t = document.createElement('textarea'); t.value = txt; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try{ document.execCommand('copy'); }catch(e){} document.body.removeChild(t); }
function nfCampo(id, rot, valor, extra){ return '<div class="field"><label class="field-label" for="' + id + '">' + rot + '</label><input type="text" id="' + id + '" ' + (extra || '') + ' autocomplete="off" value="' + escapeHtml(valor || '') + '"></div>'; }
function nfLinha(rot, valor, copia){
  valor = String(valor == null ? '' : valor);
  return '<div class="nf-lin"><div class="nf-lin-t"><span>' + rot + '</span><b>' + (valor ? escapeHtml(valor) : '<em>falta preencher</em>') + '</b></div>' +
    (valor && copia !== false ? '<button type="button" class="nf-cp" data-nfa="copiar" data-v="' + escapeHtml(valor) + '">Copiar</button>' : '') + '</div>';
}
/* 'emit', 'av', 'disp' e 'canc' são filtros da aba Arquivadas (as Emitidas foram unificadas nela em 17/12) */
function nfAbaValida(k){ if (k === 'emit' || k === 'av' || k === 'disp' || k === 'canc'){ nfS.sub = k; return 'arq'; } return ['pend', 'arq', 'imp', 'cfg'].indexOf(k) >= 0 ? k : 'pend'; }
function nfTopoHtml(){
  var pn = nfPendentes().length;
  return mdBarraHtml([['pend', 'Emissão', pn || ''], ['arq', 'Arquivadas'], ['imp', 'Impostos'], ['cfg', 'Dados']], nfS.aba, function(k){ return 'data-nfa="aba" data-k="' + k + '"'; });
}
function nfFiltroAtual(){ return nfS.sub === 'av' || nfS.sub === 'disp' || nfS.sub === 'canc' ? nfS.sub : 'emit'; }
/* botão "Nova nota avulsa" em todas as sub-abas; em Arquivadas ganha ao lado o funil que reúne os filtros Emitidas / Avulsas / Dispensadas / Canceladas */
function nfAcoesTopoHtml(){
  var b = '<button type="button" class="btn btn-primary pb-b" data-nfa="avnova">Nova nota avulsa</button>';
  if (nfS.aba !== 'arq') return '<div class="pb-acts">' + b + '</div>';
  var f = nfFiltroAtual(), ab = !!nfS.filtro, ro = { emit: 'Emitidas', av: 'Avulsas', disp: 'Dispensadas', canc: 'Canceladas' }, n = { emit: nfEmitidasDoMes(nfMesAtual()).length, av: nfAvulsas().length, disp: nfPorStatus('dispensada').length, canc: nfCanceladas().length };
  var h = '<div class="pb-acts nf-topo">' + b + '<button type="button" class="btn btn-ghost pb-b nf-filt-b' + (ab ? ' active' : '') + '" data-nfa="filtro" aria-label="Filtrar as notas arquivadas" aria-expanded="' + (ab ? 'true' : 'false') + '" title="Filtrar"><svg aria-hidden="true"><use href="#ic-funil"/></svg>' + (f !== 'emit' ? '<i class="nf-filt-dot"></i>' : '') + '</button></div>' +
    '<div class="nf-mostrando">Mostrando: <b>' + ro[f] + ' (' + n[f] + ')</b></div>';
  if (ab) h += '<div class="nf-filt-menu" role="radiogroup" aria-label="Filtrar">' + ['emit', 'av', 'disp', 'canc'].map(function(k){ return '<button type="button" class="nf-filt-op' + (f === k ? ' active' : '') + '" role="radio" aria-checked="' + (f === k ? 'true' : 'false') + '" data-nfa="sub" data-k="' + k + '">' + ro[k] + ' (' + n[k] + ')</button>'; }).join('') + '</div>';
  return h;
}
function nfBadge(){ try{ var e = qs('menuNNotas'); if (!e) return; var n = nfPode() && nfS.ok && nfAtivo() ? nfPendentes().length : 0; e.textContent = n > 0 ? String(n) : ''; }catch(x){} }
/* mês das Emitidas e o relatório para o contador */
function nfMesAtual(){ return /^\d{4}-\d{2}$/.test(nfS.mes) ? nfS.mes : todayISO().slice(0, 7); }
function nfMesRotulo(m){ var p = String(m).split('-'); return p.length === 2 ? p[1] + '/' + p[0] : String(m); }
function nfMesSomar(m, n){ var p = String(m).split('-'), a = Number(p[0]), me = Number(p[1]) - 1 + n; a += Math.floor(me / 12); me = ((me % 12) + 12) % 12; return a + '-' + ('0' + (me + 1)).slice(-2); }
function nfEmitidasDoMes(mes){
  return Object.keys(nfS.docs).map(function(k){ return nfS.docs[k]; }).filter(function(d){ return d && d.rk && d.status === 'emitida' && String(d.emissao || d.data || '').slice(0, 7) === mes; })
    .sort(function(a, b){ return String(b.emissao || b.data || '').localeCompare(String(a.emissao || a.data || '')); });
}
function nfNomeDe(d){ return String((d.tomador && d.tomador.nome) || d.cliente || ''); }
function nfCsvMes(mes){
  var q = function(v){ v = String(v == null ? '' : v); return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var linhas = ['Número;Emissão;Tomador;Tipo;Valor (R$);Chave de acesso'];
  nfEmitidasDoMes(mes).slice().reverse().forEach(function(d){
    linhas.push([d.numero || '', nfDataBr(d.emissao || d.data), nfNomeDe(d), d.avulsa ? 'Avulsa' : (d.tag || 'Honorários'), (Number(d.valor) || 0).toFixed(2).replace('.', ','), nfChaveLimpa(d.chave)].map(q).join(';'));
  });
  return '\ufeff' + linhas.join('\r\n') + '\r\n';
}
function nfRelatorioMes(){
  var mes = nfMesAtual(), n = nfEmitidasDoMes(mes).length;
  if (!n) return toast('Nenhuma nota emitida neste mês.');
  nfEntregarArquivo(new Blob([nfCsvMes(mes)], { type: 'text/csv;charset=utf-8' }), 'notas-emitidas-' + mes + '.csv');
}
function nfLinhaItemHtml(it, reg){
  var st = reg ? (reg.status === 'emitida' ? '<span class="nf-tag ok">Nota nº ' + escapeHtml(reg.numero || '—') + '</span>' : '<span class="nf-tag disp">Dispensada</span>') : '<span class="nf-tag falta">Sem nota</span>';
  return '<div class="esq-card nf-card"><div style="min-width:0"><b>' + escapeHtml(it.cliente) + '</b><small>' + nfDataBr(it.data) + ' · ' + escapeHtml(it.tag || '') + ' · ' + nfMoeda(it.v) + '</small>' + st + '</div>' +
    '<div class="nf-acts">' + (reg ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="abrir" data-rk="' + escapeHtml(it.rk) + '">Abrir</button>' :
      '<button type="button" class="btn btn-primary pb-b" data-nfa="abrir" data-rk="' + escapeHtml(it.rk) + '">Emitir nota</button><button type="button" class="btn btn-ghost pb-b" data-nfa="disp" data-rk="' + escapeHtml(it.rk) + '">Dispensar</button>') + '</div></div>';
}
function nfAvulsaCardHtml(r){
  if (r.status === 'rascunho'){   /* nota avulsa preenchida e ainda não emitida (guardada para não perder o preenchimento) */
    return '<div class="esq-card nf-card"><div style="min-width:0"><b>' + escapeHtml(nfNomeDe(r) || 'Nota avulsa') + '</b><small>' + nfDataBr(r.data) + ' · ' + (Number(r.valor) > 0 ? nfMoeda(r.valor) : 'valor a definir') + '</small><span class="nf-tag disp">Rascunho</span></div>' +
      '<div class="nf-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="abrir" data-rk="' + escapeHtml(r.rk) + '">Continuar</button><button type="button" class="btn btn-ghost pb-b" data-nfa="avrascapagar" data-rk="' + escapeHtml(r.rk) + '">Apagar</button></div></div>';
  }
  var tag = r.status === 'emitida' ? '<span class="nf-tag ok">Nota nº ' + escapeHtml(r.numero || '—') + '</span>' : (r.status === 'teste' ? '<span class="nf-tag disp">TESTE nº ' + escapeHtml(r.numero || '—') + ' (não vale)</span>' : '<span class="nf-tag falta">Sem nota</span>');
  return '<div class="esq-card nf-card"><div style="min-width:0"><b>' + escapeHtml(nfNomeDe(r) || 'Nota avulsa') + '</b><small>' + nfDataBr(r.emissao || r.data) + ' · ' + escapeHtml(r.tag || 'Avulsa') + ' · ' + nfMoeda(r.valor) + '</small>' + tag + '</div>' +
    '<div class="nf-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="abrir" data-rk="' + escapeHtml(r.rk) + '">Abrir</button></div></div>';
}
function nfListaHtml(){
  var itens = nfItens(true), h = nfAcoesTopoHtml();
  if (nfS.aba === 'pend'){
    var l = nfPendentes();
    try{ h += nfAvisoFaixaHtml(nfRbtDe(todayISO().slice(0, 7)).total, nfAnoDe(todayISO())); }catch(e){}
    h += l.length ? l.map(function(it){ return nfLinhaItemHtml(it, null); }).join('') : '<div class="financeiro-vazio">Nenhum recebimento sem nota. 🎉</div>';
  } else {
    var av = nfAvulsas(), dp = nfPorStatus('dispensada'), cn = nfCanceladas(), f = nfFiltroAtual();
    if (f === 'emit'){
      var mes = nfMesAtual(), todas = nfEmitidasDoMes(mes), cad = todas.filter(function(d){ return !d.avulsa; }), nAv = todas.length - cad.length, tot = 0;
      todas.forEach(function(d){ tot += Number(d.valor) || 0; });
      h += '<div class="nf-mes"><button type="button" class="btn btn-ghost pb-b" data-nfa="mes" data-v="-1" aria-label="Mês anterior">‹</button><b>' + nfMesRotulo(mes) + '</b><button type="button" class="btn btn-ghost pb-b" data-nfa="mes" data-v="1" aria-label="Próximo mês">›</button></div>' +
        '<div class="esq-card nf-resumo"><div><b>' + todas.length + (todas.length === 1 ? ' nota emitida' : ' notas emitidas') + ' · ' + nfMoeda(tot) + '</b><small>' + cad.length + ' de recebimentos cadastrados e ' + nAv + (nAv === 1 ? ' avulsa' : ' avulsas') + '</small></div>' +
        '<button type="button" class="btn btn-ghost pb-b" data-nfa="csv"' + (todas.length ? '' : ' disabled') + '>Relatório do mês para o contador</button></div>';
      h += todas.length ? todas.map(function(r){
        if (r.avulsa) return nfAvulsaCardHtml(r);
        var it = itens.filter(function(x){ return x.rk === r.rk; })[0] || { rk: r.rk, cliente: r.cliente, data: r.data, v: r.valor, tag: r.tag };
        return nfLinhaItemHtml(it, r);
      }).join('') : '<div class="financeiro-vazio">Nenhuma nota emitida neste mês.</div>';
    } else if (f === 'av'){
      h += av.length ? av.map(nfAvulsaCardHtml).join('') : '<div class="financeiro-vazio">Nenhuma nota avulsa ainda.</div>';
    } else if (f === 'canc'){
      h += cn.length ? cn.map(nfCanceladaCardHtml).join('') : '<div class="financeiro-vazio">Nenhuma nota cancelada.</div>';
    } else {
      h += dp.length ? dp.map(function(r){
        var it = itens.filter(function(x){ return x.rk === r.rk; })[0] || { rk: r.rk, cliente: r.cliente, data: r.data, v: r.valor, tag: r.tag };
        return nfLinhaItemHtml(it, r);
      }).join('') : '<div class="financeiro-vazio">Nenhum recebimento dispensado.</div>';
    }
  }
  return h;
}
function nfDadosHtml(){
  var c = nfCfg(), p = c.prest || {}, m = c.murilo || {};
  return '<div class="f-sec"><div class="f-sec-t">Quem emite (prestador)</div>' +
    nfCampo('nfc_pn', 'Nome ou razão social', p.nome, 'maxlength="150"') + '<div class="pb-dois">' + nfCampo('nfc_pc', 'CNPJ', p.cnpj, 'inputmode="numeric" maxlength="18"') + nfCampo('nfc_pi', 'Inscrição municipal (se tiver)', p.im, 'maxlength="15"') + '</div>' +
    '<div class="pb-dois">' + nfCampo('nfc_pe', 'E-mail', p.email, 'maxlength="80"') + nfCampo('nfc_pf', 'Telefone', p.fone, 'maxlength="20"') + '</div>' +
    '<div class="pb-dois">' + nfCampo('nfc_pcep', 'CEP (preenche o endereço)', p.cep, 'inputmode="numeric" maxlength="9"') + nfCampo('nfc_pnum', 'Número', p.numero, 'maxlength="20"') + '</div><div class="saldo-data" id="nfp_cep_msg"></div>' +
    nfCampo('nfp_log', 'Rua / logradouro', p.logradouro, 'maxlength="120"') + nfCampo('nfp_bai', 'Bairro', p.bairro, 'maxlength="60"') + '<div class="pb-dois">' + nfCampo('nfp_cid', 'Cidade', p.cidade || 'Morrinhos', 'maxlength="60"') + nfCampo('nfp_uf', 'UF', p.uf || 'GO', 'maxlength="2"') + '</div>' +
    '<div class="saldo-data" style="margin:-2px 0 8px">Município: ' + NF_MUNICIPIO + ' (código IBGE ' + NF_IBGE + '). Regime: Simples Nacional (ME/EPP), ISS pelo Simples, sem regime especial. Código do serviço: ' + NF_COD_ROTULO + '.</div>' +
    '</div>' + nfAliqDadosHtml() +
    '<div class="f-sec"><div class="f-sec-t">Pagador fixo — Murilo (CNPJ)</div><div class="saldo-data" style="margin-bottom:6px">Usado nas notas dos honorários que o Murilo paga (origem “Murilo”).</div>' +
    nfCampo('nfc_mn', 'Razão social', m.nome, 'maxlength="150"') + '<div class="pb-dois">' + nfCampo('nfc_mc', 'CNPJ', m.cnpj, 'inputmode="numeric" maxlength="18"') + nfCampo('nfc_mf', 'Telefone (WhatsApp)', m.fone, 'maxlength="20"') + '</div>' +
    nfCampo('nfc_me', 'E-mail', m.email, 'maxlength="80"') + '<div class="pb-dois">' + nfCampo('nfc_mcep', 'CEP (preenche o endereço)', m.cep, 'inputmode="numeric" maxlength="9"') + nfCampo('nfc_mnum', 'Número', m.numero, 'maxlength="20"') + '</div><div class="saldo-data" id="nfm_cep_msg"></div>' +
    nfCampo('nfm_log', 'Rua / logradouro', m.logradouro, 'maxlength="120"') + nfCampo('nfm_bai', 'Bairro', m.bairro, 'maxlength="60"') + '<div class="pb-dois">' + nfCampo('nfm_cid', 'Cidade', m.cidade || 'Morrinhos', 'maxlength="60"') + nfCampo('nfm_uf', 'UF', m.uf || 'GO', 'maxlength="2"') + '</div></div>' +
    '<div class="f-sec"><div class="f-sec-t">Controle de recebimentos sem nota</div>' + '<div class="field"><label class="field-label" for="nfc_desde">Controlar os recebimentos a partir de</label><input type="date" id="nfc_desde" value="' + escapeHtml(nfCfg().desde || '') + '"></div>' +
    '<div class="saldo-data">Só os recebimentos desta data em diante entram no alerta da Central. Os anteriores não aparecem.</div></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="cfgsalvar">Salvar dados</button></div><div class="saldo-data" id="nfc_msg">' + escapeHtml(nfS.msg || '') + '</div>' + nfEmiDadosHtml();
}
function nfFichaHtml(){
  var rk = nfS.ficha, it = nfItemPorRk(rk), reg = nfReg(rk), c = nfCfg(), p = c.prest || {};
  if (String(rk).indexOf('av|') === 0 && !reg) return nfFichaAvulsaHtml(rk);
  if (!it && !reg) return '<div class="pb-aviso">Não achei este recebimento (a data ou o valor foi alterado depois). Volte à lista.</div>';
  it = it || { rk: rk, cliente: reg.cliente, data: reg.data, v: reg.valor, tag: reg.tag, clienteIds: [], processo: '', acao: '', rot: '' };
  var ef = nfEfetivo(it), t = ef.t, comp = ef.comp, desc = (reg && reg.descricao) || ef.desc, valorNota = reg && reg.valor != null ? reg.valor : ef.valor;
  var h = '<button type="button" class="btn-text" data-nfa="voltar">‹ Voltar à lista</button>' +
    '<div class="esq-card" style="flex-direction:column;align-items:stretch;gap:2px"><b>' + escapeHtml(it.cliente) + '</b><small>' + nfDataBr(it.data) + ' · ' + escapeHtml(it.tag || '') + ' · ' + nfMoeda(it.v) + '</small></div>';
  if (nfS.modo === 'canc') return h + nfCancHtml();
  if (nfS.modo === 'recx') return h + nfRecxHtml();
  if (nfS.modo === 'subst') return h + nfSubstHtml();
  if (reg && reg.status === 'emitida'){
    h += '<div class="f-sec"><div class="f-sec-t">Nota emitida ✓</div>' + nfLinha('Número da NFS-e', reg.numero) + (reg.chave ? nfLinha('Chave de acesso', nfChaveMascara(reg.chave)) : '') + nfLinha('Data de emissão', nfDataBr(reg.emissao)) +
      '<div class="pb-acts">' + (reg.arquivoId ? '<button type="button" class="btn btn-primary pb-b" data-nfa="ver">Abrir PDF</button>' : '') +
      '<button type="button" class="btn btn-ghost pb-b" data-nfa="zap">Enviar por WhatsApp</button><button type="button" class="btn btn-ghost pb-b" data-nfa="mail">Enviar por e-mail</button>' + (reg.emitidaPeloHorus ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="pdf">Baixar o PDF da nota</button><button type="button" class="btn btn-ghost pb-b" data-nfa="xml">Baixar o XML</button>' + (nfS.semXml[nfDocId(reg.rk || nfS.ficha)] ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="recx">Buscar o XML no governo</button>' : '') : '') +
      (reg.arquivoId && navigator.share ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="share">Compartilhar o PDF</button>' : '') + '</div>' +
      '<div class="saldo-data">' + (reg.arquivoId ? 'O WhatsApp e o e-mail abrem com o texto pronto; para mandar o PDF junto, use “Compartilhar o PDF” e escolha o aplicativo.' : (reg.emitidaPeloHorus ? 'Nota emitida pelo Horus. “Baixar o PDF da nota” gera o DANFSe (no celular, abre o Compartilhar para mandar pelo WhatsApp ou e-mail); o WhatsApp e o e-mail daqui levam o texto com número e chave.' : 'Sem PDF guardado: o WhatsApp e o e-mail levam só o texto com número e chave. Para anexar, edite o registro e envie o PDF.')) + '</div>' +
      (reg.envios && reg.envios.length ? '<div class="saldo-data">Envios: ' + reg.envios.slice(-3).map(function(e){ return e.via + ' em ' + nfDataBr(e.em); }).join(' · ') + '</div>' : '') +
      '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="regform">Editar registro</button>' + (reg.emitidaPeloHorus ? '' : '<button type="button" class="btn btn-ghost pb-b" data-nfa="desfazer">Desfazer (voltar para “sem nota”)</button>') + '</div>' +
      (nfNotaCancelavel(reg) ? nfAcoesNotaHtml(reg) + '<div class="saldo-data">Cancelar avisa a Receita e não tem volta' + (reg.avulsa ? '' : '; o recebimento volta para “Sem nota”') + '. Substituir emite uma nota nova e a Receita cancela esta.</div>' : (reg.emitidaPeloHorus ? '' : '<div class="saldo-data">Registro feito à mão: “Desfazer” só tira do Horus. Para cancelar na Receita, use o Emissor Nacional.</div>')) + '</div>';
    return h;
  }
  if (reg && reg.status === 'dispensada'){
    h += '<div class="f-sec"><div class="f-sec-t">Dispensada</div><div class="saldo-data">' + escapeHtml(nfMotivoRotulo(reg.motivo)) + (reg.obs ? ' — ' + escapeHtml(reg.obs) : '') + '<br>Dispensada em ' + nfDataBr(reg.dispensadaEm) + ' (decisão e responsabilidade do advogado).</div>' +
      '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="desfazer">Desfazer a dispensa</button></div></div>';
    return h;
  }
  if (nfS.modo === 'disp'){
    return h + '<div class="f-sec"><div class="f-sec-t">Dispensar a nota deste recebimento</div><div class="saldo-data" style="margin-bottom:6px">O alerta some. Fica registrado quando e por quê. É decisão e responsabilidade do advogado.</div>' +
      '<div class="field"><label class="field-label" for="nfd_m">Motivo</label><select id="nfd_m" class="filter-select" style="width:100%">' + NF_MOTIVOS.map(function(m){ return '<option value="' + m[0] + '">' + m[1] + '</option>'; }).join('') + '</select></div>' +
      nfCampo('nfd_o', 'Observação (opcional)', '', 'maxlength="200"') + '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="dispsalvar">Dispensar</button><button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar">Cancelar</button></div></div>';
  }
  if (nfS.modo === 'reg'){
    return h + '<div class="f-sec"><div class="f-sec-t">Registrar a nota que você emitiu</div>' + nfCampo('nfr_n', 'Número da NFS-e', '', 'inputmode="numeric" maxlength="15"') +
      nfCampo('nfr_k', 'Chave de acesso (50 caracteres, se tiver)', '', 'maxlength="70" autocapitalize="characters" placeholder="Opcional"') +
      '<div class="field"><label class="field-label" for="nfr_d">Data da emissão</label><input type="date" id="nfr_d" value="' + todayISO() + '"></div>' +
      '<div class="field"><label class="field-label" for="nfr_f">PDF da nota (opcional)</label><input type="file" id="nfr_f" accept="application/pdf,.pdf"></div>' +
      '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="regsalvar">Salvar</button><button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar">Cancelar</button></div><div class="saldo-data" id="nfr_msg"></div></div>';
  }
  if (nfS.modo === 'edit'){
    var tc = t.c || {};
    return h + '<div class="f-sec"><div class="f-sec-t">Editar os dados desta nota</div><div class="saldo-data" style="margin-bottom:6px">Vale só para esta nota; o cadastro do cliente não muda. Deixe em branco o que quiser manter como está no cadastro.</div>' +
      '<div class="f-sec-t" style="margin-top:6px">Tomador (quem paga)</div>' +
      nfCampo('nfe_nome', 'Nome ou razão social', t.nome, 'maxlength="150"') + '<div class="pb-dois">' + nfCampo('nfe_doc', 'CPF ou CNPJ', t.doc, 'inputmode="numeric" maxlength="18"') + nfCampo('nfe_fone', 'Telefone (WhatsApp)', t.fone, 'maxlength="20"') + '</div>' +
      nfCampo('nfe_email', 'E-mail', t.email, 'maxlength="80"') +
      '<div class="pb-dois">' + nfCampo('nfe_cep', 'CEP (preenche o endereço)', tc.cep, 'inputmode="numeric" maxlength="9"') + nfCampo('nfe_num', 'Número', tc.numero, 'maxlength="20"') + '</div><div class="saldo-data" id="nfe_cep_msg"></div>' +
      nfCampo('nfe_log', 'Rua / logradouro', tc.logradouro, 'maxlength="120"') + nfCampo('nfe_bai', 'Bairro', tc.bairro, 'maxlength="60"') +
      '<div class="pb-dois">' + nfCampo('nfe_cid', 'Cidade', tc.cidade, 'maxlength="60"') + nfCampo('nfe_uf', 'UF', tc.uf, 'maxlength="2"') + '</div>' +
      '<div class="f-sec-t" style="margin-top:10px">Serviço e valor</div>' +
      nfCampo('nfe_loc', 'Local da prestação', ef.local, 'maxlength="80"') + nfCampo('nfe_cod', 'Código do serviço', ef.cod, 'maxlength="80"') +
      '<div class="field"><label class="field-label" for="nfe_desc">Descrição do serviço</label><textarea id="nfe_desc" rows="3" maxlength="600">' + escapeHtml(desc) + '</textarea></div>' +
      '<div class="pb-dois"><div class="field"><label class="field-label" for="nfe_comp">Competência (data do serviço)</label><input type="date" id="nfe_comp" value="' + escapeHtml(comp || '') + '"></div>' +
      nfCampo('nfe_val', 'Valor da nota (R$)', String(valorNota == null ? '' : valorNota).replace('.', ','), 'inputmode="decimal" maxlength="14"') + '</div>' +
      '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="editsalvar">Salvar</button><button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar">Cancelar</button>' + (ef.editado ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="editlimpar">Voltar ao cadastro</button>' : '') + '</div><div class="saldo-data" id="nfe_msg"></div></div>';
  }
  if (nfS.modo !== 'manual'){
    /* padrão: conferir e emitir pelo Horus; o Emissor Nacional fica como caminho secundário */
    return h + nfEmitirBlocoHtml(rk) + '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="editar">Editar dados da nota</button>' + (ef.editado ? '<span class="nf-tag ok" style="align-self:center">editada à mão</span>' : '') + '</div>' +
      nfConfHtml({ prest: p, t: t, desc: desc, valor: valorNota, comp: comp, local: ef.local, data: it.data }) +
      '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="disp" data-rk="' + escapeHtml(rk) + '">Dispensar</button><button type="button" class="btn btn-ghost pb-b" data-nfa="manual">Emitir pelo Emissor Nacional (manual)</button></div>';
  }
  /* manual: tudo pronto para copiar no Emissor Nacional */
  var alN = nfAliqNota(it.data).aliq, falta = [];
  if (!p.cnpj) falta.push('o CNPJ de quem emite (aba Dados)');
  if (t.falta.length) falta.push(t.falta.join(' e ') + ' do ' + (it.origem === 'murilo' ? 'Murilo (aba Dados)' : 'tomador (use “Editar dados da nota”)'));
  var tudo = ['Prestador: ' + (p.nome || '') + ' — CNPJ ' + (p.cnpj || ''), 'Tomador: ' + t.nome + ' — ' + (t.doc || 'sem CPF/CNPJ') + (t.end ? ' — ' + t.end : ''), 'Local da prestação: ' + ef.local,
    'Código do serviço: ' + ef.cod, 'Descrição: ' + desc, 'Competência: ' + nfDataBr(comp), 'Valor: ' + nfMoeda(valorNota), 'ISS: operação tributável, não retido (Simples Nacional)', 'Alíquota do Simples: ' + (alN == null ? '—' : String(alN).replace('.', ',') + '%')].join('\n');
  h += (falta.length ? '<div class="pb-aviso">Falta ' + escapeHtml(falta.join('; ')) + '.</div>' : '') +
    '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="editar">Editar dados da nota</button>' + (ef.editado ? '<span class="nf-tag ok" style="align-self:center">editada à mão</span>' : '') + '</div>' +
    '<div class="f-sec"><div class="f-sec-t">1 · Pessoas</div>' + nfLinha('Prestador (quem emite)', (p.nome || '') + (p.cnpj ? ' — CNPJ ' + p.cnpj : ''), false) +
    nfLinha('Tomador', t.nome) + nfLinha('CPF/CNPJ do tomador', t.doc) + nfLinha('Endereço do tomador', t.end) + (t.email ? nfLinha('E-mail do tomador', t.email) : '') + (t.fone ? nfLinha('Telefone do tomador', t.fone) : '') + '</div>' +
    '<div class="f-sec"><div class="f-sec-t">2 · Serviço</div>' + nfLinha('Local da prestação', ef.local) + nfLinha('Código do serviço', ef.cod) + nfLinha('Descrição', desc) + nfLinha('Competência (data do serviço)', nfDataBr(comp)) + '</div>' +
    '<div class="f-sec"><div class="f-sec-t">3 · Valores</div>' + nfLinha('Valor do serviço', nfMoeda(valorNota).replace(/\s/g, ' ')) + nfLinha('ISS', 'Operação tributável · não retido · apurado pelo Simples Nacional', false) +
    nfLinha('Alíquota do Simples (informativa)', alN == null ? '' : String(alN).replace('.', ',') + '%') + '</div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="copiar" data-v="' + escapeHtml(tudo) + '">Copiar tudo</button><a class="btn btn-primary pb-b" href="https://www.nfse.gov.br/EmissorNacional" target="_blank" rel="noopener">Abrir o Emissor Nacional</a></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="regform">Já emiti: registrar a nota</button><button type="button" class="btn btn-ghost pb-b" data-nfa="disp" data-rk="' + escapeHtml(rk) + '">Dispensar</button><button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar">Voltar a emitir pelo Horus</button></div>' +
    '<div class="saldo-data">No Emissor Nacional os passos são: Pessoas → Serviço → Valores → Emitir. Depois de emitir, volte aqui e registre o número e o PDF.</div>';
  return h;
}
function nfDesenhar(){
  var corpo = qs('nfWrap'); if (!corpo || (typeof activeTab !== 'undefined' && activeTab !== 'notasfiscais')) return;
  if (!nfS.ok){ corpo.innerHTML = nfS.erro ? '<div class="pb-aviso">Não consegui abrir: ' + escapeHtml(nfS.erro) + '</div>' : '<div class="saldo-data">Carregando…</div>'; return; }
  if (nfS.fichaC){ corpo.innerHTML = nfCanceladaFichaHtml(); return; }
  if (nfS.ficha){ corpo.innerHTML = nfFichaHtml(); nfPreencherAvulsa(); return; }
  if (!nfAtivo() && nfS.aba !== 'cfg'){
    corpo.innerHTML = '<div class="f-sec"><div class="f-sec-t">Notas fiscais</div><div class="saldo-data">Aqui você prepara cada nota fiscal, registra a emitida e envia ao cliente. Para o Horus avisar os recebimentos sem nota, escolha a partir de que data controlar e preencha os seus dados.</div>' +
      '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="aba" data-k="cfg">Começar: preencher os dados</button></div></div>'; return;
  }
  corpo.innerHTML = nfTopoHtml() + (nfS.aba === 'cfg' ? nfDadosHtml() : (nfS.aba === 'imp' ? nfImpostosHtml() : nfListaHtml()));
  try{ mdRolarAtivas(); }catch(e){}
}
/* "Nova nota para este cliente": a ficha da nota avulsa já com os dados do cliente */
function nfPreencherAvulsa(){
  if (!nfS.avPre) return;
  var id = nfS.avPre, sel = qs('nfv_cli'); nfS.avPre = '';
  if (sel){ sel.value = id; nfAvEscolher(id); }
}
function nfTopoDaPagina(){ try{ window.scrollTo(0, 0); }catch(e){} }
function nfTabLigar(){
  var w = qs('nfWrap'); if (!w || w.getAttribute('data-nf-ok')) return;
  w.setAttribute('data-nf-ok', '1'); w.addEventListener('click', nfCliqueFolha); w.addEventListener('input', nfEntrada);
}
function nfTabAbrir(){
  if (!nfPode()){ nfDesenhar(); nfCarregar(); return; }
  nfTabLigar(); nfDesenhar(); nfCarregar(!nfS.ok); nfEmiCarregar(false);
}
function nfAbrir(aba, rk, modo){
  if (!nfPode()) return;
  nfS.aba = nfAbaValida(aba || nfS.aba || 'pend'); nfS.ficha = rk || ''; nfS.modo = modo || ''; nfS.msg = '';
  try{ fecharPerfil(); }catch(e){}
  if (activeTab !== 'notasfiscais') setActiveTab('notasfiscais'); else nfTabAbrir();
}
/* nota avulsa já com o tomador de um cliente cadastrado (ficha do cliente › Notas fiscais) */
function nfAbrirAvulsaDoCliente(cid){
  nfS.avPre = cid || '';
  nfAbrir('arq', 'av|' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
  nfS.av = null; nfS.cepAnt = {}; nfS.emi.res = null; nfS.avId = nfS.ficha; nfDesenhar();
}
/* a ficha do cliente (aba Notas fiscais): o que está sem nota, as notas dele e o botão de emitir */
function nfDoCliente(c){
  var cid = String(c.id), nome = String(c.nome || '').trim().toLowerCase(), doc = nfDigitos(c.tipoPessoa === 'pj' ? (c.pj && c.pj.cnpj) : (c.qual && c.qual.cpf));
  var itens = nfItens(true), porRk = {}; itens.forEach(function(it){ porRk[it.rk] = it; });
  var dele = function(it, d){
    if (it && (it.clienteIds || []).map(String).indexOf(cid) >= 0) return true;
    var n = String((d && nfNomeDe(d)) || (it && it.cliente) || '').trim().toLowerCase();
    if (n && n === nome) return true;
    var dd = d && d.tomador ? nfDigitos(d.tomador.doc) : '';
    return !!(doc && dd && dd === doc);
  };
  var pend = nfPendentes().filter(function(it){ return dele(it, null); });
  var regs = Object.keys(nfS.docs).map(function(k){ return nfS.docs[k]; }).filter(function(d){ return d && d.rk && ['emitida', 'teste', 'dispensada'].indexOf(d.status) >= 0 && dele(d.avulsa ? null : porRk[d.rk], d); })
    .sort(function(a, b){ return String(b.emissao || b.data || '').localeCompare(String(a.emissao || a.data || '')); });
  return { pend: pend, regs: regs };
}
function nfClienteContagem(c){ try{ if (!nfPode() || !nfS.ok) return 0; var x = nfDoCliente(c); return x.pend.length + x.regs.length; }catch(e){ return 0; } }
function nfClienteHtml(c){
  if (!nfPode()) return '';
  if (!nfS.ok){ nfCarregar(); return '<div class="saldo-data">Carregando as notas…</div>'; }
  var x = nfDoCliente(c), h = '<div class="pf-st" style="margin-top:0">Notas fiscais deste cliente</div>';
  h += '<div class="lc-acts"><button type="button" class="btn btn-primary" data-nf="avcliente" data-cid="' + escapeHtml(c.id) + '">Emitir nova nota para este cliente</button></div>';
  if (!nfAtivo()) h += '<div class="saldo-data">As notas só aparecem aqui depois de preencher os dados na aba Notas fiscais › Dados.</div>';
  h += x.pend.map(function(it){
    return '<div class="cli-item"><div class="t"><span>' + nfDataBr(it.data) + ' · ' + escapeHtml(it.tag || '') + '</span><span>' + nfMoeda(it.v) + '</span></div><div class="s"><span class="nf-tag falta">Sem nota</span></div>' +
      '<div class="bt"><button type="button" data-nf="abrir" data-rk="' + escapeHtml(it.rk) + '">Emitir nota ›</button></div></div>';
  }).join('');
  h += x.regs.map(function(r){
    var tag = r.status === 'emitida' ? '<span class="nf-tag ok">Nota nº ' + escapeHtml(r.numero || '—') + '</span>' : (r.status === 'teste' ? '<span class="nf-tag disp">TESTE nº ' + escapeHtml(r.numero || '—') + ' (não vale)</span>' : '<span class="nf-tag disp">Dispensada</span>');
    return '<div class="cli-item"><div class="t"><span>' + nfDataBr(r.emissao || r.data) + ' · ' + escapeHtml(r.avulsa ? 'Avulsa' : (r.tag || '')) + '</span><span>' + nfMoeda(r.valor) + '</span></div><div class="s">' + tag + '</div>' +
      '<div class="bt"><button type="button" data-nf="abrir" data-rk="' + escapeHtml(r.rk) + '">Ver ›</button></div></div>';
  }).join('');
  if (!x.pend.length && !x.regs.length) h += '<div class="saldo-data" style="margin-top:6px">Nenhuma nota para este cliente ainda.</div>';
  h += '<div class="lc-acts"><button type="button" class="btn btn-ghost" data-nf="lista" data-aba="emit">Ver todas as notas fiscais ›</button></div>';
  return h;
}
function nfRefazerFichaCliente(){
  try{ if (typeof perfilClienteId !== 'undefined' && perfilClienteId && qs('overlayClientePerfil') && qs('overlayClientePerfil').classList.contains('show')) renderPerfil(); }catch(e){}
}
function nfLer(id){ var e = qs(id); return e ? String(e.value || '').trim() : ''; }
function nfCfgDoForm(){
  var cnpj = nfLer('nfc_pc'), mc = nfLer('nfc_mc'), antes = nfCfg(), aliq = nfLer('nfc_pal').replace(',', '.');
  if (cnpj && !qlCnpjValido(cnpj)) return { erro: 'O CNPJ de quem emite não confere.' };
  if (mc && !qlCnpjValido(mc)) return { erro: 'O CNPJ do Murilo não confere.' };
  var am = !!(qs('nfc_pam') && qs('nfc_pam').checked);
  if (aliq && !(Number(aliq) >= 0 && Number(aliq) < 34)) return { erro: 'A alíquota do Simples parece errada.' };
  if (am && aliq === '') return { erro: 'Digite a alíquota do ajuste à mão, ou desligue o ajuste.' };
  return { doc: { prest: { nome: nfLer('nfc_pn'), cnpj: cnpj ? qlCnpjMascara(cnpj) : '', im: nfLer('nfc_pi'), email: nfLer('nfc_pe'), fone: nfLer('nfc_pf'), cep: nfCepMascara(nfLer('nfc_pcep')), numero: nfLer('nfc_pnum'), logradouro: nfLer('nfp_log'), bairro: nfLer('nfp_bai'), cidade: nfLer('nfp_cid'), uf: nfLer('nfp_uf').toUpperCase(),
      aliq: aliq === '' ? null : Number(aliq), aliqManual: am, nbs: nfLer('nfc_nbs') || NF_NBS, assinatura: 'A1' },
    murilo: { nome: nfLer('nfc_mn'), cnpj: mc ? qlCnpjMascara(mc) : '', fone: nfLer('nfc_mf'), email: nfLer('nfc_me'), cep: nfCepMascara(nfLer('nfc_mcep')), numero: nfLer('nfc_mnum'), logradouro: nfLer('nfm_log'), bairro: nfLer('nfm_bai'), cidade: nfLer('nfm_cid'), uf: nfLer('nfm_uf').toUpperCase() },
    desde: nfLer('nfc_desde') || antes.desde || '', rbtMeses: antes.rbtMeses || {} } };
}
/* CEP → rua, bairro, cidade e UF (reaproveita a consulta do cadastro do cliente). Trocou o CEP: limpa o endereço antigo e preenche o novo. */
nfS.cepAnt = {};
function nfBuscarCep(cep, pre){
  var d = nfDigitos(cep); if (d.length !== 8){ nfS.cepAnt[pre] = ''; return; }
  if (nfS.cepAnt[pre] === d || typeof cfqBuscarCep !== 'function') return;
  nfS.cepAnt[pre] = d;
  ['log', 'bai', 'cid', 'uf'].forEach(function(k){ var e = qs(pre + '_' + k); if (e) e.value = ''; });
  if (typeof cfqUltimoCep === 'object') cfqUltimoCep[pre] = '';
  cfqBuscarCep(d, pre);
}
function nfEntrada(ev){
  var t = ev.target; if (!t || !t.getAttribute) return;
  if (t.id === 'nfc_pc' || t.id === 'nfc_mc') t.value = qlCnpjMascara(t.value);
  if (t.id === 'nfr_k') t.value = nfChaveMascara(t.value);
  if (t.id === 'nfv_cli') nfAvEscolher(t.value);
  if (t.id === 'nfv_tipo' && t.value && qs('nfv_desc')) qs('nfv_desc').value = t.value;
  if (t.id === 'nfv_doc'){ var dd = nfDigitos(t.value); t.value = dd.length > 11 ? qlCnpjMascara(dd) : (dd.length === 11 ? qlCpfMascara(dd) : t.value); }
  var pc = { nfc_pcep: 'nfp', nfc_mcep: 'nfm', nfe_cep: 'nfe', nfv_cep: 'nfv' }[t.id];
  if (pc){ t.value = nfCepMascara(t.value); nfBuscarCep(t.value, pc); }
  if (t.id === 'nfc_pam'){ var w = qs('nfc_palw'); if (w) w.hidden = !t.checked; }
  if (t.getAttribute('data-nfa-in') === 'cal'){
    nfS.cal[t.getAttribute('data-cal')] = t.value;
    var rs = qs('nfCalRes'); if (rs) rs.innerHTML = nfCalResHtml();
    var vv = qs('nfcal_volta'); if (vv) vv.hidden = String(nfS.cal.rbt).trim() === '';
  }
}
function nfEnviarPdf(arquivo, it, regId){
  var cab = { 'x-nome': encodeURIComponent('Nota fiscal ' + (it.cliente || '') + ' ' + (it.data || '') + '.pdf'), 'x-categoria': 'notas', 'x-ref': 'nf:' + regId, 'content-type': 'application/pdf' };
  var t = nfEfetivo(it).t; if (t.clienteId) cab['x-cliente'] = t.clienteId;
  return dkApi('', 'POST', arquivo, cab).then(function(r){ return r && r.id ? r.id : ''; });
}
function nfSalvarAjuste(rk){
  var it = nfItemPorRk(rk), msg = qs('nfe_msg'); if (!it){ if (msg) msg.textContent = 'Não achei o recebimento.'; return; }
  var doc = nfLer('nfe_doc'), d = nfDigitos(doc), erro = '';
  if (d && d.length !== 11 && d.length !== 14) erro = 'O CPF tem 11 números e o CNPJ, 14.';
  else if (d.length === 11 && !qlCpfValido(d)) erro = 'O CPF não confere.';
  else if (d.length === 14 && !qlCnpjValido(d)) erro = 'O CNPJ não confere.';
  var vs = nfLer('nfe_val').replace(/\./g, '').replace(',', '.'), val = vs === '' ? null : Number(vs);
  if (!erro && val != null && !(val > 0)) erro = 'O valor da nota precisa ser maior que zero.';
  if (erro){ if (msg) msg.textContent = erro; return; }
  var base = nfTomadorDe(it, clientes, nfCfg()), t = { nome: nfLer('nfe_nome'), doc: d ? (d.length === 14 ? qlCnpjMascara(d) : qlCpfMascara(d)) : '', fone: nfLer('nfe_fone'), email: nfLer('nfe_email'), cep: nfCepMascara(nfLer('nfe_cep')), numero: nfLer('nfe_num'), logradouro: nfLer('nfe_log'), bairro: nfLer('nfe_bai'), cidade: nfLer('nfe_cid'), uf: nfLer('nfe_uf').toUpperCase() };
  /* guarda só o que difere do cadastro */
  var dif = {}; Object.keys(t).forEach(function(k){ var b = (k in base.c) ? base.c[k] : base[k]; if (t[k] && String(t[k]) !== String(b || '')) dif[k] = t[k]; });
  var aj = {}; if (Object.keys(dif).length) aj.tomador = dif;
  var desc = nfLer('nfe_desc'), loc = nfLer('nfe_loc'), cod = nfLer('nfe_cod'), comp = nfLer('nfe_comp');
  if (desc && desc !== nfDescricao(it)) aj.descricao = desc;
  if (loc && loc !== NF_MUNICIPIO) aj.local = loc;
  if (cod && cod !== NF_COD_ROTULO) aj.cod = cod;
  if (comp && comp !== it.data) aj.comp = comp;
  if (val != null && Math.abs(val - it.v) > 0.004) aj.valor = val;
  var id = nfDocId(rk);
  var salvar = Object.keys(aj).length ? nfSalvar(id, { rk: rk, status: 'rascunho', aj: aj, valor: it.v, cliente: it.cliente, data: it.data, tag: it.tag, criadoEm: (nfS.docs[id] || {}).criadoEm }) : (nfS.docs[id] ? nfApagar(id) : Promise.resolve());
  salvar.then(function(){ nfS.modo = ''; toast('Dados da nota salvos.'); nfDesenhar(); }).catch(function(e){ if (msg) msg.textContent = 'Não consegui salvar: ' + (e.message || 'erro'); });
}
function nfRegistrar(rk){
  var it = nfItemPorRk(rk), n = nfLer('nfr_n'), k = nfChaveLimpa(nfLer('nfr_k')), d = nfLer('nfr_d'), f = qs('nfr_f') && qs('nfr_f').files && qs('nfr_f').files[0], msg = qs('nfr_msg');
  var erro = function(m){ if (msg) msg.textContent = m; };
  if (!it) return erro('Não achei o recebimento.');
  if (!nfDigitos(n)) return erro('Informe o número da nota.');
  if (k && !nfChaveOk(k)) return erro('A chave de acesso tem 50 caracteres (números e letras). Confira ou deixe em branco.');
  if (!d) return erro('Informe a data da emissão.');
  if (f && !/\.pdf$/i.test(f.name)) return erro('O arquivo precisa ser PDF.');
  var id = nfDocId(rk), antes = nfS.docs[id] || {};
  erro(f ? 'Guardando o PDF…' : 'Salvando…');
  var envio = f ? nfEnviarPdf(f, it, id) : Promise.resolve(antes.arquivoId || '');
  envio.then(function(arq){
    var ef = nfEfetivo(it);
    return nfSalvar(id, { rk: rk, status: 'emitida', numero: nfDigitos(n), chave: k, emissao: d, valor: ef.valor, cliente: ef.t.nome || it.cliente, data: it.data, tag: it.tag, descricao: ef.desc, arquivoId: arq || '', envios: antes.envios || [], aj: antes.aj, criadoEm: antes.criadoEm });
  }).then(function(){ nfS.modo = ''; toast('Nota registrada.'); nfDesenhar(); }).catch(function(e){ erro('Não consegui salvar: ' + (e.message || 'erro')); });
}
function nfDispensar(rk){
  var it = nfItemPorRk(rk), id = nfDocId(rk), m = nfLer('nfd_m') || 'outro', o = nfLer('nfd_o');
  nfSalvar(id, { rk: rk, status: 'dispensada', motivo: m, obs: o, dispensadaEm: todayISO(), valor: it ? it.v : 0, cliente: it ? it.cliente : '', data: it ? it.data : '', tag: it ? it.tag : '', envios: [] })
    .then(function(){ nfS.modo = ''; toast('Dispensada.', 'Desfazer', function(){ nfApagar(id).then(nfDesenhar); }); nfDesenhar(); }).catch(function(e){ toast('Não consegui: ' + (e.message || 'erro')); });
}
function nfRegistrarEnvio(reg, via){
  var l = (reg.envios || []).concat([{ via: via, em: todayISO() }]); var d = Object.assign({}, reg, { envios: l.slice(-20) });
  nfSalvar(reg.id, d).then(nfDesenhar).catch(function(){});
}
function nfEnviar(via){
  var reg = nfReg(nfS.ficha); if (!reg) return;
  var it = nfItemPorRk(nfS.ficha) || { rk: nfS.ficha, cliente: reg.cliente, origem: '', clienteIds: [], data: reg.data, v: reg.valor }, t = nfEfetivo(it).t, txt = 'Olá! ' + nfTextoEnvio(reg, nfCfg().prest);
  if (via === 'WhatsApp'){
    var fone = typeof foneWa === 'function' ? foneWa(t.fone) : nfDigitos(t.fone);
    window.open('https://wa.me/' + (fone || '') + '?text=' + encodeURIComponent(txt), '_blank');
  } else {
    window.location.href = 'mailto:' + encodeURIComponent(t.email || '') + '?subject=' + encodeURIComponent('Nota fiscal' + (reg.numero ? ' nº ' + reg.numero : '')) + '&body=' + encodeURIComponent(txt);
  }
  nfRegistrarEnvio(reg, via);
}
function nfCompartilhar(){
  var reg = nfReg(nfS.ficha); if (!reg || !reg.arquivoId || !navigator.share) return;
  fetch('/api/documentos/' + encodeURIComponent(reg.arquivoId) + '/arquivo', { credentials: 'same-origin' }).then(function(r){ if (!r.ok) throw new Error('arquivo'); return r.blob(); }).then(function(b){
    var f = new File([b], 'Nota fiscal ' + (reg.numero || '') + '.pdf', { type: 'application/pdf' });
    var dados = { title: 'Nota fiscal', text: nfTextoEnvio(reg, nfCfg().prest) };
    if (navigator.canShare && navigator.canShare({ files: [f] })) dados.files = [f];
    return navigator.share(dados).then(function(){ nfRegistrarEnvio(reg, 'Compartilhar'); });
  }).catch(function(e){ if (e && e.name !== 'AbortError') toast('Não consegui compartilhar o PDF.'); });
}
function nfEntregarArquivo(b, nome){   // no celular abre a folha de compartilhar/salvar em Arquivos; no computador baixa (em página nova o arquivo aparecia em branco)
  var f = new File([b], nome, { type: b.type || 'application/octet-stream' });
  /* a folha de compartilhar só faz sentido no celular (tela de toque); no Windows/Mac o Chrome também a oferece e atrapalhava o "Baixar" (18/12) */
  var toque = false; try{ toque = (navigator.maxTouchPoints || 0) > 0 && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches; }catch(e){}
  if (toque && navigator.canShare && navigator.share && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: nome }).catch(function(e){ if (e && e.name !== 'AbortError') toast('Não consegui entregar o arquivo: ' + (e.message || 'erro')); });
  var u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = nome; document.body.appendChild(l); l.click(); l.remove();
  setTimeout(function(){ URL.revokeObjectURL(u); }, 4000);
}
function nfBaixarXml(id, numero){
  var nome = 'nfse-' + (numero || id) + '.xml';
  fetch('/api/nfse/xml/' + encodeURIComponent(id), { credentials: 'same-origin' }).then(function(r){
    if (r.status === 404){ nfS.semXml[id] = true; nfDesenhar(); }
    if (!r.ok) throw new Error(r.status === 404 ? 'esta nota não tem o XML guardado (use “Buscar o XML no governo”)' : 'erro ' + r.status);
    return r.blob();
  }).then(function(b){ return nfEntregarArquivo(new Blob([b], { type: 'application/xml' }), nome); })
  .catch(function(e){ if (e && e.name !== 'AbortError') toast('Não consegui baixar o XML: ' + (e.message || 'erro')); });
}
function nfBaixarPdf(id, numero){
  var nome = 'nfse-' + (numero || id) + '.pdf';
  fetch('/api/nfse/danfse/' + encodeURIComponent(id), { credentials: 'same-origin' }).then(function(r){
    if (r.status === 404){ nfS.semXml[id] = true; nfDesenhar(); }
    if (!r.ok) throw new Error(r.status === 404 ? 'esta nota não tem o XML guardado (use “Buscar o XML no governo”)' : 'erro ' + r.status);
    return r.blob();
  }).then(function(b){ return nfEntregarArquivo(new Blob([b], { type: 'application/pdf' }), nome); })
  .catch(function(e){ if (e && e.name !== 'AbortError') toast('Não consegui baixar o PDF: ' + (e.message || 'erro')); });
}
function nfCliqueFolha(ev){
  var b = ev.target.closest ? ev.target.closest('[data-nfa]') : null; if (!b) return;
  var a = b.getAttribute('data-nfa'), rk = b.getAttribute('data-rk') || nfS.ficha;
  if (a === 'aba'){ nfS.aba = nfAbaValida(b.getAttribute('data-k')); nfS.filtro = false; nfS.ficha = ''; nfS.fichaC = ''; nfS.modo = ''; nfS.msg = ''; nfDesenhar(); }
  else if (a === 'filtro'){ nfS.filtro = !nfS.filtro; nfDesenhar(); }
  else if (a === 'sub'){ var kk = b.getAttribute('data-k'); nfS.sub = kk === 'av' || kk === 'disp' || kk === 'canc' ? kk : 'emit'; nfS.filtro = false; nfDesenhar(); }
  else if (a === 'mes'){ nfS.mes = nfMesSomar(nfMesAtual(), Number(b.getAttribute('data-v')) || 0); nfDesenhar(); }
  else if (a === 'csv') nfRelatorioMes();
  else if (a === 'voltar' || a === 'cancelar'){ if (a === 'voltar'){ nfS.ficha = ''; nfS.fichaC = ''; } nfS.modo = ''; nfS.cc.res = null; nfDesenhar(); }
  else if (a === 'abrir'){
    nfS.ficha = rk; nfS.modo = ''; nfS.emi.res = null;
    var dr = nfS.docs[nfDocId(rk)];
    if (dr && dr.avulsa && dr.status === 'rascunho' && dr.av){ nfS.av = JSON.parse(JSON.stringify(dr.av)); nfS.avId = rk; nfS.cepAnt = {}; }   /* continua a nota avulsa de onde parou */
    nfEmiCarregar(false); nfDesenhar(); nfTopoDaPagina();
  }
  else if (a === 'disp'){ nfS.ficha = rk; nfS.modo = 'disp'; nfDesenhar(); nfTopoDaPagina(); }
  else if (a === 'editar'){ nfS.modo = 'edit'; nfS.cepAnt = {}; nfDesenhar(); }
  else if (a === 'editsalvar') nfSalvarAjuste(nfS.ficha);
  else if (a === 'editlimpar'){ nfApagar(nfDocId(nfS.ficha)).then(function(){ nfS.modo = ''; toast('Voltou aos dados do cadastro.'); nfDesenhar(); }).catch(function(e){ toast('Não consegui: ' + (e.message || 'erro')); }); }
  else if (a === 'dispsalvar') nfDispensar(nfS.ficha);
  else if (a === 'regform'){ nfS.modo = 'reg'; nfDesenhar(); var reg = nfReg(nfS.ficha); if (reg){ if (qs('nfr_n')) qs('nfr_n').value = reg.numero || ''; if (qs('nfr_k')) qs('nfr_k').value = nfChaveMascara(reg.chave || ''); if (qs('nfr_d')) qs('nfr_d').value = reg.emissao || todayISO(); } }
  else if (a === 'regsalvar') nfRegistrar(nfS.ficha);
  else if (a === 'copiar') nfCopiar(b.getAttribute('data-v') || '');
  else if (a === 'desfazer'){ nfApagar(nfDocId(nfS.ficha)).then(function(){ nfS.modo = ''; toast('Voltou para “sem nota”.'); nfDesenhar(); }).catch(function(e){ toast('Não consegui: ' + (e.message || 'erro')); }); }
  else if (a === 'ver'){ var r2 = nfReg(nfS.ficha); if (r2 && r2.arquivoId) window.open('/api/documentos/' + encodeURIComponent(r2.arquivoId) + '/arquivo', '_blank'); }
  else if (a === 'zap') nfEnviar('WhatsApp');
  else if (a === 'mail') nfEnviar('E-mail');
  else if (a === 'share') nfCompartilhar();
  else if (a === 'emistatus') nfEmiCarregar(true);
  else if (a === 'certenviar') nfCertEnviar();
  else if (a === 'certapagar'){ if (window.confirm('Apagar o certificado guardado? Para emitir de novo será preciso enviá-lo outra vez.')) pbApi('/api/nfse/certificado', 'DELETE').then(function(){ toast('Certificado apagado do cofre.'); nfEmiCarregar(true); }).catch(function(e){ toast('Não consegui: ' + (e.message || 'erro')); }); }
  else if (a === 'identapagar'){ if (window.confirm('Esquecer a identidade do site do governo? Use só se o governo trocou o certificado do site dele; na próxima nota ela é guardada de novo.')) pbApi('/api/nfse/identidade', 'DELETE').then(function(){ toast('Identidade esquecida.'); nfEmiCarregar(true); }).catch(function(x){ nfS.emi.msg = x.message || 'Não consegui.'; nfDesenhar(); }); }
  else if (a === 'verificar') nfVerificar();
  else if (a === 'manual'){ nfS.modo = 'manual'; nfDesenhar(); nfTopoDaPagina(); }
  else if (a === 'emitirok') nfEmitirAgora();
  else if (a === 'pdf'){ var rp = nfS.docs[nfDocId(nfS.ficha)]; if (rp) nfBaixarPdf(rp.id || nfDocId(nfS.ficha), rp.numero); }
  else if (a === 'pdfc'){ var rpc = nfS.docs[b.getAttribute('data-id')]; if (rpc) nfBaixarPdf(rpc.id, rpc.numero); }
  else if (a === 'xml'){ var rx = nfS.docs[nfDocId(nfS.ficha)]; if (rx) nfBaixarXml(rx.id || nfDocId(nfS.ficha), rx.numero); }
  else if (a === 'recx'){ nfS.modo = 'recx'; nfS.rx = { enviando: false, res: null }; nfDesenhar(); nfTopoDaPagina(); }
  else if (a === 'recxok'){ nfRecxAgora(); }
  else if (a === 'canc'){ nfS.modo = 'canc'; nfS.cc = { enviando: false, res: null, mot: '', txt: '' }; nfDesenhar(); nfTopoDaPagina(); }
  else if (a === 'cancok') nfCancelarAgora();
  else if (a === 'subst'){ nfS.modo = 'subst'; nfS.sb = { enviando: false, res: null, v: null }; nfDesenhar(); nfTopoDaPagina(); }
  else if (a === 'substok') nfSubstituirAgora();
  else if (a === 'abrirc'){ nfS.fichaC = b.getAttribute('data-id') || ''; nfS.ficha = ''; nfS.modo = ''; nfDesenhar(); nfTopoDaPagina(); }
  else if (a === 'xmlc'){ var rc = nfS.docs[b.getAttribute('data-id')]; if (rc) nfBaixarXml(rc.id, rc.numero); }
  else if (a === 'apagarteste') nfApagarTeste(b.getAttribute('data-id') || '');
  else if (a === 'avnova'){ nfS.avPre = ''; nfS.avId = 'av|' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); nfS.av = null; nfS.ficha = nfS.avId; nfS.modo = ''; nfS.cepAnt = {}; nfS.emi.res = null; nfDesenhar(); }
  else if (a === 'avconf') nfAvConferir();
  else if (a === 'avrasc'){
    var msgR = qs('nfv_msg'), lido = nfAvLerForm();
    if (!lido.t.nome && !nfDigitos(lido.t.doc) && !(Number(lido.valor) > 0)){ if (msgR) msgR.textContent = 'Preencha ao menos o tomador ou o valor para guardar o rascunho.'; return; }
    nfAvRascunhoSalvar(lido).then(function(ok){ if (!ok) return; nfS.av = lido; toast('Rascunho guardado em Arquivadas › Avulsas.'); }).catch(function(e){ if (msgR) msgR.textContent = 'Não consegui guardar: ' + (e.message || 'erro'); });
  }
  else if (a === 'avrascapagar'){
    var idR = nfDocId(rk), docR = nfS.docs[idR]; if (!docR || docR.status !== 'rascunho') return;
    nfApagar(idR).then(function(){ toast('Rascunho apagado.', 'Desfazer', function(){ nfSalvar(idR, docR).then(nfDesenhar); }); nfDesenhar(); }).catch(function(e){ toast('Não consegui apagar: ' + (e.message || 'erro')); });
  }
  else if (a === 'avvoltar'){ nfS.modo = ''; nfDesenhar(); }
  else if (a === 'impsub'){ nfS.imp.sub = b.getAttribute('data-k') === 'calc' ? 'calc' : 'resumo'; nfDesenhar(); }
  else if (a === 'impmes'){ nfS.imp.mes = nfMesSomar(nfImpMes(), Number(b.getAttribute('data-v')) || 0); nfDesenhar(); }
  else if (a === 'calmodo'){ nfS.cal.modo = b.getAttribute('data-k') === 'cobrar' ? 'cobrar' : 'pagar'; nfDesenhar(); }
  else if (a === 'calvolta'){ nfS.cal.rbt = ''; nfDesenhar(); }
  else if (a === 'rbtusar') nfRbtUsar();
  else if (a === 'rbtsalvar') nfRbtSalvarMeses();
  else if (a === 'rbtmeses'){ nfS.rbtv = qs('nfc_rbtv') ? qs('nfc_rbtv').value : nfS.rbtv; nfS.rbtAberto = !nfS.rbtAberto; nfDesenhar(); }
  else if (a === 'cfgsalvar'){
    var r = nfCfgDoForm(), msg = qs('nfc_msg'); if (r.erro){ if (msg) msg.textContent = r.erro; return; }
    if (!r.doc.desde){ r.doc.desde = todayISO().slice(0, 8) + '01'; }
    nfSalvar('cfg', r.doc).then(function(){ nfS.msg = 'Dados salvos.'; toast('Dados salvos.'); nfDesenhar(); }).catch(function(e){ if (msg) msg.textContent = 'Não consegui salvar: ' + (e.message || 'erro'); });
  }
}

/* ============================================================
   EMISSÃO PELO HORUS (Fase 3) — o servidor (src/nfse.js) assina com o certificado A1 do cofre e envia ao governo.
   No app de verdade a nota é sempre real (produção): não há ambiente de testes nem palavra de confirmação; a senha do certificado digitada já confirma.
   O botão "Verificar" (Dados) confere certificado, CNPJ e a conversa com o governo sem emitir nada.
   ============================================================ */
var NF_FALTAS = { certificado: 'enviar o certificado A1', 'dados-prestador': 'o CNPJ (aba Dados)' };
var NF_DICAS = { E0240: 'O CEP do tomador não confere com a cidade. Corrija em “Editar dados da nota” ou apague o CEP.', E0207: 'O CPF/CNPJ do tomador não existe na Receita. Confira os números.', E0121: 'O prestador não pode informar nome ou endereço quando é ele quem emite.' };
function nfEmiCarregar(forcar){
  var e = nfS.emi; if (!nfPode() || e.carregando || (e.st && !forcar)) return;
  e.carregando = true;
  pbApi('/api/nfse/status').then(function(r){ e.st = r; e.erro = ''; }).catch(function(x){ e.erro = x.message || 'erro'; }).then(function(){ e.carregando = false; nfDesenhar(); });
}
function nfIbge(cep){   // código IBGE da cidade do CEP (o governo confere o CEP com a cidade)
  var d = nfDigitos(cep); if (d.length !== 8 || typeof fetch !== 'function') return Promise.resolve('');
  var ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function(){ try{ if (ctl) ctl.abort(); }catch(e){} }, 6000);
  return fetch('https://viacep.com.br/ws/' + d + '/json/', ctl ? { signal: ctl.signal } : {}).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ clearTimeout(to); return j && j.ibge ? String(j.ibge) : ''; }).catch(function(){ clearTimeout(to); return ''; });
}
function nfFileB64(f){
  return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok(String(r.result).split(',')[1] || ''); }; r.onerror = function(){ no(new Error('Não consegui ler o arquivo.')); }; r.readAsDataURL(f); });
}
function nfCertEnviar(){
  var f = qs('nfx_pfx') && qs('nfx_pfx').files && qs('nfx_pfx').files[0], sn = qs('nfx_senha') ? qs('nfx_senha').value : '', e = nfS.emi;
  if (!f){ e.msg = 'Escolha o arquivo do certificado (.pfx ou .p12).'; nfDesenhar(); return; }
  if (!sn){ e.msg = 'Digite a senha do certificado.'; nfDesenhar(); return; }
  e.msg = 'Enviando…'; nfDesenhar();
  nfFileB64(f).then(function(b){ return pbApi('/api/nfse/certificado', 'POST', { pfx: b, senha: sn }); }).then(function(r){
    e.st = r.status; e.msg = 'Certificado guardado ✓'; toast('Certificado guardado.'); nfDesenhar();
  }).catch(function(x){ e.msg = x.message || 'Não consegui guardar o certificado.'; nfDesenhar(); });
}
function nfVerificar(){
  var e = nfS.emi, sn = qs('nfx_vsen') ? qs('nfx_vsen').value : '';
  if (e.verificando) return;
  if (!sn){ e.ver = { ok: false, itens: [{ ok: false, texto: 'Digite a senha do certificado para verificar.' }] }; nfDesenhar(); return; }
  if (qs('nfx_vsen')) qs('nfx_vsen').value = '';
  e.verificando = true; e.ver = null; nfDesenhar();
  pbApi('/api/nfse/verificar', 'POST', { senha: sn }).then(function(r){
    e.verificando = false;
    e.ver = r && r.itens ? r : { ok: false, itens: (r && r.erros || [{ descricao: 'Não consegui verificar.' }]).map(function(x){ return { ok: false, texto: x.descricao || 'Não consegui verificar.' }; }) };
    nfDesenhar();
  }).catch(function(x){ e.verificando = false; e.ver = { ok: false, itens: [{ ok: false, texto: x.message || 'Não consegui verificar.' }] }; nfDesenhar(); });
}
function nfEmiDadosHtml(){
  var e = nfS.emi, st = e.st;
  var h = '<div class="f-sec"><div class="f-sec-t">Emissão de notas (certificado A1 do CNPJ)</div>';
  if (e.erro) return h + '<div class="pb-aviso">Não consegui consultar: ' + escapeHtml(e.erro) + '</div><div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="emistatus">Tentar de novo</button></div></div>';
  if (!st) return h + '<div class="saldo-data">Verificando…</div></div>';
  var lin = function(ok, t, extra){ return '<div class="nf-lin"><div class="nf-lin-t"><b>' + (ok ? '✓ ' : '✗ ') + t + '</b>' + (extra ? '<span>' + extra + '</span>' : '') + '</div></div>'; };
  var cert = st.certificado;
  h += '<div class="saldo-data" style="margin-bottom:6px">Com tudo pronto, o botão “Emitir nota” funciona em cada recebimento e na aba Avulsas. O arquivo do certificado fica guardado, protegido pela própria senha dele; a senha NÃO é guardada: você digita a cada nota.</div>' +
    lin(!!cert, 'Certificado A1 do CNPJ', cert ? escapeHtml(cert.nome) + ' — CNPJ ' + escapeHtml(cert.doc) + ' — vale até ' + nfDataBr(cert.validoAte) : 'Escolha o arquivo .pfx abaixo.') +
    lin(st.falta.indexOf('dados-prestador') < 0, 'CNPJ e alíquota do prestador', 'Os campos “Quem emite” e “Alíquota do Simples” acima, salvos.');
  if (!cert) h += '<div class="field"><label class="field-label" for="nfx_pfx">Arquivo do certificado A1 (.pfx ou .p12)</label><input type="file" id="nfx_pfx" accept=".pfx,.p12,application/x-pkcs12"></div>' +
    '<div class="field"><label class="field-label" for="nfx_senha">Senha do certificado</label><input type="password" id="nfx_senha" autocomplete="off"></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="certenviar">Guardar o certificado</button></div>';
  if (cert) h += '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="certapagar">Apagar o certificado guardado</button>' + (st.identidadeGoverno ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="identapagar">Esquecer a identidade do governo</button>' : '') + '</div>';
  h += '<div class="f-sec-t" style="margin-top:10px">Verificar a conexão com o governo</div><div class="saldo-data" style="margin-bottom:6px">Confere a senha, a validade e o CNPJ do certificado e se o governo aceita o Horus. Não emite nenhuma nota.</div>' +
    '<div class="field"><label class="field-label" for="nfx_vsen">Senha do certificado (não fica guardada)</label><input type="password" id="nfx_vsen" autocomplete="off"' + (e.verificando || !cert ? ' disabled' : '') + '></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="verificar"' + (e.verificando || !cert ? ' disabled' : '') + '>' + (e.verificando ? 'Verificando…' : 'Verificar') + '</button></div>';
  if (e.ver){
    h += '<div id="nfx_ver">' + e.ver.itens.map(function(i){ return lin(!!i.ok, escapeHtml(i.texto)); }).join('') + '</div>' +
      (e.ver.ok ? '<div class="pb-aviso" style="border-color:#1B7F3B;color:#1B7F3B"><b>Tudo certo.</b> O Horus está pronto para emitir suas notas.</div>' : '<div class="pb-aviso">Algo precisa de atenção (veja os itens com ✗ acima).</div>');
  }
  h += (e.msg ? '<div class="saldo-data">' + escapeHtml(e.msg) + '</div>' : '') + '</div>';
  return h;
}
/* na ficha do recebimento: se já existe uma nota de TESTE antiga (feita quando havia ambiente de testes), o aviso e os botões dela */
function nfEmitirBlocoHtml(rk){
  var t = nfTeste(rk); if (!t) return '';
  return '<div class="pb-aviso">Existe uma nota de TESTE antiga (nº ' + escapeHtml(t.numero || '—') + ', não vale). O recebimento continua “sem nota”.' + (t.emitidaPeloHorus ? ' <button type="button" class="btn-text" data-nfa="xml">Baixar o XML</button>' : '') + '</div>' + (nfNotaCancelavel(t) ? nfAcoesNotaHtml(t) : '');
}
/* tela de conferência antes de emitir (recebimento e avulsa usam a mesma) */
function nfConfHtml(m){
  var st = nfS.emi.st, e = nfS.emi, t = m.t, p = m.prest || {};
  var av = String(nfS.ficha).indexOf('av|') === 0;
  var h = '<div class="f-sec"><div class="f-sec-t">Conferir e emitir</div>' +
    nfLinha('Prestador', (p.nome || '') + (p.cnpj ? ' — CNPJ ' + p.cnpj : ''), false) + nfLinha('Tomador', t.nome, false) + nfLinha('CPF/CNPJ do tomador', t.doc, false) +
    nfLinha('Endereço do tomador', t.end || nfEndTexto(t.c || {}), false) + nfLinha('Serviço', m.desc, false) + nfLinha('Competência', nfDataBr(m.comp), false) + nfLinha('Valor', nfMoeda(m.valor).replace(/\s/g, ' '), false) +
    nfLinha('ISS', 'Simples Nacional · município Morrinhos-GO · ' + NF_COD_ROTULO + ' · tributável, não retido', false) + nfNotaImpostoHtml(m.data || m.comp, m.valor) + '</div>';
  if (st && !st.pronto) h += '<div class="pb-aviso">Para emitir pelo Horus falta ' + st.falta.map(function(f){ return NF_FALTAS[f] || f; }).join('; ') + ' (aba Dados).</div>';
  if (!nfDigitos(t.doc)) h += '<div class="pb-aviso">Falta o CPF ou CNPJ do tomador.' + (av ? ' Volte e preencha.' : ' Use “Editar dados da nota”.') + '</div>';
  if (e.res && e.res.ok === false) h += '<div class="pb-aviso"><b>O governo não aceitou:</b><br>' + (e.res.erros || []).map(function(x){ return escapeHtml((x.codigo ? x.codigo + ' — ' : '') + x.descricao) + (NF_DICAS[x.codigo] ? '<br><i>' + escapeHtml(NF_DICAS[x.codigo]) + '</i>' : ''); }).join('<br>') + '</div>';
  h += '<div class="field"><label class="field-label" for="nfx_sen">Senha do certificado (digite a cada nota; não fica guardada)</label><input type="password" id="nfx_sen" autocomplete="off"' + (e.enviando ? ' disabled' : '') + '></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="emitirok"' + (e.enviando || !st || !st.pronto || !nfDigitos(t.doc) ? ' disabled' : '') + '>' + (e.enviando ? 'Emitindo…' : 'Emitir nota') + '</button>' +
    '<button type="button" class="btn btn-ghost pb-b" data-nfa="' + (av ? 'avvoltar' : 'voltar') + '"' + (e.enviando ? ' disabled' : '') + '>Voltar</button></div>';
  return h;
}
/* os dados da nota que está na ficha (recebimento ou avulsa), no formato único usado para emitir */
function nfDadosEmissao(rk){
  if (String(rk).indexOf('av|') === 0){ var a = nfS.av; if (!a) return null; return { rk: rk, avulsa: true, t: a.t, desc: a.desc, valor: a.valor, comp: a.comp, data: a.comp, base: { cliente: a.t.nome, data: a.comp, tag: 'Avulsa' } }; }
  var it = nfItemPorRk(rk); if (!it) return null; var ef = nfEfetivo(it);
  return { rk: rk, avulsa: false, t: ef.t, desc: ef.desc, valor: ef.valor, comp: ef.comp, data: it.data, base: { cliente: ef.t.nome || it.cliente, data: it.data, tag: it.tag } };
}
function nfEmitirAgora(){
  var e = nfS.emi; if (e.enviando) return;
  var rk = nfS.ficha, m = nfDadosEmissao(rk); if (!m){ e.res = { ok: false, erros: [{ codigo: '', descricao: 'Não achei os dados da nota.' }] }; nfDesenhar(); return; }
  var senha = qs('nfx_sen') ? qs('nfx_sen').value : '';
  if (!senha){ e.res = { ok: false, etapa: 'senha', erros: [{ codigo: '', descricao: 'Digite a senha do certificado.' }] }; nfDesenhar(); return; }
  var an = nfAliqNota(m.data || m.comp);
  if (an.aliq == null){ e.res = { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: 'A receita dos 12 meses passa de R$ 4,8 milhões (fora do Simples): não consigo calcular a alíquota. Fale com o contador.' }] }; nfDesenhar(); return; }
  if (qs('nfx_sen')) qs('nfx_sen').value = '';
  e.enviando = true; e.res = null; nfDesenhar();
  var c = m.t.c || {}, id = nfDocId(rk);
  nfIbge(c.cep).then(function(ibge){
    var end = ibge && nfDigitos(c.cep).length === 8 && c.logradouro && c.bairro ? { cep: nfDigitos(c.cep), cMun: ibge, logradouro: c.logradouro, numero: c.numero || 'S/N', bairro: c.bairro } : undefined;
    return pbApi('/api/nfse/emitir', 'POST', { docId: id, rk: rk, senha: senha, avulsa: m.avulsa, base: m.base, aliq: an.aliq,
      tomador: { doc: nfDigitos(m.t.doc), nome: m.t.nome, fone: nfDigitos(m.t.fone), email: m.t.email || '', endereco: end },
      servico: { descricao: m.desc, valor: Number(m.valor), competencia: String(m.comp || '').slice(0, 10) } });
  }).then(function(r){
    e.enviando = false;
    if (!r.ok){ e.res = r; nfDesenhar(); return; }
    var doc = r.doc; doc.id = id; nfS.docs[id] = doc;
    var fim = function(){
      nfS.modo = ''; e.res = null;
      toast(doc.status === 'teste' ? 'Nota de TESTE nº ' + doc.numero + ' emitida (não vale).' : 'Nota nº ' + doc.numero + ' emitida.');
      try{ if (typeof renderPainelAtencao === 'function') renderPainelAtencao(); }catch(x){}
      nfDesenhar();
    };
    if (r.gravou === false) nfSalvar(id, doc).then(fim, fim); else fim();
  }).catch(function(x){ e.enviando = false; e.res = { ok: false, erros: [{ codigo: '', descricao: x.message || 'Não consegui emitir.' }] }; nfDesenhar(); });
}

/* ============================================================
   CANCELAR E SUBSTITUIR (Fase 5) — vale para quem emite (proprietário e advogados com a caixa notas.emitir), sempre nas notas da própria pessoa.
   A senha do certificado digitada é a confirmação; a tela só pergunta "tem certeza?". Cancelar = evento oficial e101101 enviado pelo servidor
   (src/nfse/evento.js); substituir = nota nova que aponta a antiga (a Receita cancela a antiga sozinha). O recebimento sempre volta para "Sem nota".
   ============================================================ */
function nfNotaAtual(){ var d = nfS.docs[nfDocId(nfS.ficha)]; return d && d.rk === nfS.ficha && nfNotaCancelavel(d) ? d : null; }
function nfAcoesNotaHtml(d){
  var teste = d.status === 'teste';
  return '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="canc">' + (teste ? 'Cancelar o teste' : 'Cancelar nota') + '</button>' +
    '<button type="button" class="btn btn-ghost pb-b" data-nfa="subst">Substituir nota</button>' +
    (teste ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="apagarteste" data-id="' + escapeHtml(nfDocId(d.rk)) + '">Apagar teste</button>' : '') + '</div>';
}
function nfErrosGovHtml(res, dica){
  if (!res || res.ok !== false) return '';
  return '<div class="pb-aviso"><b>' + (res.etapa === 'senha' ? 'Senha do certificado:' : 'O governo não aceitou:') + '</b><br>' + (res.erros || []).map(function(x){ return escapeHtml((x.codigo ? x.codigo + ' — ' : '') + x.descricao); }).join('<br>') +
    (dica && res.etapa === 'governo' ? '<br><i>' + escapeHtml(dica) + '</i>' : '') + '</div>';
}
var NF_DICA_PRAZO = 'Se o motivo for o prazo vencido: cada prefeitura define o prazo; depois dele só se cancela com pedido de análise fiscal no Emissor Nacional.';
function nfCancHtml(){
  var d = nfNotaAtual(), cc = nfS.cc, back = '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar">Voltar</button></div>';
  if (!d) return '<div class="pb-aviso">Não achei a nota para cancelar (só notas emitidas pelo Horus e ainda válidas).</div>' + back;
  var teste = d.status === 'teste', av = !!d.avulsa, ocup = !!cc.enviando;
  return '<div class="f-sec"><div class="f-sec-t">Cancelar a nota nº ' + escapeHtml(d.numero || '—') + (teste ? ' (teste)' : '') + '</div>' +
    nfLinha('Tomador', nfNomeDe(d), false) + nfLinha('Valor', nfMoeda(d.valor).replace(/\s/g, ' '), false) + nfLinha('Emitida em', nfDataBr(d.emissao), false) + '</div>' +
    '<div class="pb-aviso" style="border-color:#B3261E;color:#B3261E"><b>Tem certeza que quer cancelar esta nota?</b><br>' +
    (teste ? 'É uma nota de TESTE: o cancelamento vai só para o ambiente de testes do governo.' : 'O cancelamento vai para a Receita e não tem volta.') +
    (av ? ' A nota passa para Arquivadas › Canceladas.' : ' O recebimento volta para “Sem nota” e a nota passa para Arquivadas › Canceladas.') + '</div>' +
    '<div class="f-sec"><div class="field"><label class="field-label" for="nfc_mot">Motivo</label><select id="nfc_mot" class="filter-select" style="width:100%;max-width:100%;box-sizing:border-box"' + (ocup ? ' disabled' : '') + '><option value="">— escolher —</option>' +
    NF_MOT_CANC.map(function(m){ return '<option value="' + m[0] + '"' + (String(cc.mot) === m[0] ? ' selected' : '') + '>' + escapeHtml(m[1]) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label class="field-label" for="nfc_txt">Explique em poucas palavras (de 15 a 255 letras)</label><textarea id="nfc_txt" rows="3" maxlength="255"' + (ocup ? ' disabled' : '') + '>' + escapeHtml(cc.txt || '') + '</textarea></div>' +
    '<div class="saldo-data">O prazo para cancelar é definido pela prefeitura de Morrinhos. Fora do prazo o governo recusa e é preciso pedir análise fiscal no Emissor Nacional.</div>' +
    nfErrosGovHtml(cc.res, NF_DICA_PRAZO) +
    '<div class="field"><label class="field-label" for="nfc_sen">Senha do certificado (digite agora; não fica guardada)</label><input type="password" id="nfc_sen" autocomplete="off"' + (ocup ? ' disabled' : '') + '></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b nf-perigo" data-nfa="cancok"' + (ocup ? ' disabled' : '') + '>' + (ocup ? 'Cancelando…' : 'Sim, cancelar a nota') + '</button>' +
    '<button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar"' + (ocup ? ' disabled' : '') + '>Voltar</button></div></div>';
}
function nfCancelarAgora(){
  var cc = nfS.cc; if (cc.enviando) return;
  var d = nfNotaAtual(); if (!d) return;
  var mot = nfLer('nfc_mot'), txt = nfLer('nfc_txt'), senha = qs('nfc_sen') ? qs('nfc_sen').value : '';
  cc.mot = mot; cc.txt = txt;
  var er = nfCancErro(mot, txt) || (!senha ? 'Digite a senha do certificado.' : '');
  if (er){ cc.res = { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: er }] }; nfDesenhar(); return; }
  if (qs('nfc_sen')) qs('nfc_sen').value = '';
  cc.enviando = true; cc.res = null; nfDesenhar();
  pbApi('/api/nfse/cancelar', 'POST', { docId: nfDocId(d.rk), senha: senha, cMotivo: Number(mot), xMotivo: txt }).then(function(r){
    cc.enviando = false;
    if (!r.ok){ cc.res = r; nfDesenhar(); return; }
    cc.mot = ''; cc.txt = '';
    return nfCarregar(true).then(function(){
      nfS.ficha = ''; nfS.fichaC = ''; nfS.modo = ''; nfS.aba = 'arq'; nfS.sub = 'canc';
      toast('Nota nº ' + (r.doc && r.doc.numero || '') + ' cancelada.'); nfDesenhar(); nfTopoDaPagina();
    });
  }).catch(function(x){ cc.enviando = false; cc.res = { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: x.message || 'Não consegui cancelar.' }] }; nfDesenhar(); });
}
/* nota sem XML guardado (uma regravação antiga do app o apagou): busca de novo no governo, com a senha do certificado */
function nfNotaEmitida(){ var d = nfS.docs[nfDocId(nfS.ficha)]; return d && d.rk === nfS.ficha && d.emitidaPeloHorus ? d : null; }
function nfRecxHtml(){
  var d = nfNotaEmitida(), rx = nfS.rx || {}, ocup = !!rx.enviando, back = '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar">Voltar</button></div>';
  if (!d) return '<div class="pb-aviso">Não achei a nota (só notas emitidas pelo Horus).</div>' + back;
  return '<div class="f-sec"><div class="f-sec-t">Buscar o XML da nota nº ' + escapeHtml(d.numero || '—') + ' no governo</div>' +
    '<div class="saldo-data">O Horus pede ao governo o XML desta nota pela chave de acesso e o guarda de novo. Nada é emitido nem cobrado. Se a chave estiver sem as letras, ela também é corrigida.</div>' +
    nfErrosGovHtml(rx.res) +
    '<div class="field"><label class="field-label" for="nfx_rs">Senha do certificado (digite agora; não fica guardada)</label><input type="password" id="nfx_rs" autocomplete="off"' + (ocup ? ' disabled' : '') + '></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="recxok"' + (ocup ? ' disabled' : '') + '>' + (ocup ? 'Buscando…' : 'Buscar o XML') + '</button>' +
    '<button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar"' + (ocup ? ' disabled' : '') + '>Voltar</button></div></div>';
}
function nfRecxAgora(){
  var rx = nfS.rx || (nfS.rx = {}); if (rx.enviando) return;
  var d = nfNotaEmitida(); if (!d) return;
  var senha = qs('nfx_rs') ? qs('nfx_rs').value : '';
  if (!senha){ rx.res = { ok: false, etapa: 'senha', erros: [{ codigo: '', descricao: 'Digite a senha do certificado.' }] }; nfDesenhar(); return; }
  if (qs('nfx_rs')) qs('nfx_rs').value = '';
  rx.enviando = true; rx.res = null; nfDesenhar();
  pbApi('/api/nfse/recuperar', 'POST', { docId: nfDocId(d.rk), senha: senha }).then(function(r){
    rx.enviando = false;
    if (!r.ok){ rx.res = r; nfDesenhar(); return; }
    return nfCarregar(true).then(function(){ delete nfS.semXml[nfDocId(d.rk)]; nfS.modo = ''; toast(r.xmlRecuperado ? 'XML da nota recuperado.' : 'Nota conferida.'); nfDesenhar(); });
  }).catch(function(x){ rx.enviando = false; rx.res = { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: x.message || 'Não consegui buscar o XML.' }] }; nfDesenhar(); });
}
function nfSubstHtml(){
  var d = nfNotaAtual(), sb = nfS.sb, back = '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar">Voltar</button></div>';
  if (!d) return '<div class="pb-aviso">Não achei a nota para substituir (só notas emitidas pelo Horus e ainda válidas).</div>' + back;
  var teste = d.status === 'teste', t = d.tomador || {}, dd = nfDigitos(t.doc), ocup = !!sb.enviando;
  var v = sb.v || { nome: t.nome || nfNomeDe(d), doc: dd.length === 14 ? qlCnpjMascara(dd) : (dd.length === 11 ? qlCpfMascara(dd) : ''), desc: d.descricao || '', comp: d.competencia || d.data || todayISO(), valor: d.valor, mot: '99', txt: '' };
  var dis = ocup ? ' disabled' : '';
  return '<div class="pb-aviso" style="border-color:#B3261E;color:#B3261E"><b>Tem certeza que quer substituir esta nota?</b><br>' + (teste ? 'É uma nota de TESTE (ambiente de testes do governo). ' : '') +
    'A nota nova é emitida agora e a Receita cancela a nº ' + escapeHtml(d.numero || '—') + ' sozinha. O recebimento continua com nota (a nova).</div>' +
    '<div class="nf-dois"><div class="f-sec"><div class="f-sec-t">Nota atual (nº ' + escapeHtml(d.numero || '—') + ')</div>' + nfLinha('Tomador', nfNomeDe(d), false) + nfLinha('CPF/CNPJ', t.doc, false) + nfLinha('Valor', nfMoeda(d.valor).replace(/\s/g, ' '), false) +
    nfLinha('Competência', nfDataBr(d.competencia), false) + nfLinha('Serviço', d.descricao, false) + '</div>' +
    '<div class="f-sec"><div class="f-sec-t">Nota nova</div>' + nfCampo('nfs_nome', 'Nome ou razão social', v.nome, 'maxlength="150"' + dis) + nfCampo('nfs_doc', 'CPF ou CNPJ', v.doc, 'inputmode="numeric" maxlength="18"' + dis) +
    '<div class="field"><label class="field-label" for="nfs_desc">Descrição do serviço</label><textarea id="nfs_desc" rows="3" maxlength="600"' + dis + '>' + escapeHtml(v.desc || '') + '</textarea></div>' +
    '<div class="pb-dois"><div class="field"><label class="field-label" for="nfs_comp">Data do serviço</label><input type="date" id="nfs_comp" value="' + escapeHtml(v.comp || '') + '"' + dis + '></div>' +
    nfCampo('nfs_val', 'Valor (R$)', typeof v.valor === 'number' ? v.valor.toFixed(2).replace('.', ',') : String(v.valor == null ? '' : v.valor), 'inputmode="decimal" maxlength="14"' + dis) + '</div></div></div>' +
    '<div class="f-sec"><div class="field"><label class="field-label" for="nfs_mot">Motivo da substituição</label><select id="nfs_mot" class="filter-select" style="width:100%;max-width:100%;box-sizing:border-box"' + dis + '>' +
    NF_MOT_SUBST.map(function(m){ return '<option value="' + m[0] + '"' + (String(v.mot) === m[0] ? ' selected' : '') + '>' + escapeHtml(m[1]) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label class="field-label" for="nfs_txt">Explicação (opcional; de 15 a 255 letras)</label><textarea id="nfs_txt" rows="2" maxlength="255"' + dis + '>' + escapeHtml(v.txt || '') + '</textarea></div>' +
    nfErrosGovHtml(sb.res, NF_DICA_PRAZO) +
    '<div class="field"><label class="field-label" for="nfs_sen">Senha do certificado (digite agora; não fica guardada)</label><input type="password" id="nfs_sen" autocomplete="off"' + dis + '></div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b nf-perigo" data-nfa="substok"' + dis + '>' + (ocup ? 'Emitindo…' : 'Sim, emitir a nota nova') + '</button>' +
    '<button type="button" class="btn btn-ghost pb-b" data-nfa="cancelar"' + dis + '>Voltar</button></div></div>';
}
function nfSubstituirAgora(){
  var sb = nfS.sb; if (sb.enviando) return;
  var d = nfNotaAtual(); if (!d) return;
  var av = !!d.avulsa, doc = nfDigitos(nfLer('nfs_doc')), nome = nfLer('nfs_nome'), desc = nfLer('nfs_desc'), comp = nfLer('nfs_comp'), vtxt = nfLer('nfs_val'), val = Number(vtxt.replace(/\./g, '').replace(',', '.')), mot = nfLer('nfs_mot') || '99', txt = nfLer('nfs_txt'), senha = qs('nfs_sen') ? qs('nfs_sen').value : '';
  sb.v = { nome: nome, doc: nfLer('nfs_doc'), desc: desc, comp: comp, valor: vtxt, mot: mot, txt: txt };
  var er = !nome ? 'Informe o nome do tomador.' : (doc.length !== 11 && doc.length !== 14 ? 'O CPF tem 11 números e o CNPJ, 14.' : (doc.length === 11 && !qlCpfValido(doc) ? 'O CPF não confere.' : (doc.length === 14 && !qlCnpjValido(doc) ? 'O CNPJ não confere.' :
    (!desc ? 'Descreva o serviço.' : (!(val > 0) ? 'Informe o valor da nota.' : (!comp ? 'Informe a data do serviço.' : (nfSubstErro(mot, txt) || (!senha ? 'Digite a senha do certificado.' : ''))))))));
  if (er){ sb.res = { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: er }] }; nfDesenhar(); return; }
  if (qs('nfs_sen')) qs('nfs_sen').value = '';
  sb.enviando = true; sb.res = null; nfDesenhar();
  var rkVelho = nfS.ficha, idVelho = nfDocId(rkVelho), rkNovo = av ? 'av|' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) : rkVelho, idNovo = nfDocId(rkNovo);
  var m = av ? null : nfDadosEmissao(rkVelho), mesmo = !!(m && m.t && nfDigitos(m.t.doc) === doc), c = mesmo ? (m.t.c || {}) : {}, anS = nfAliqNota((m && m.data) || d.data || comp);
  nfIbge(c.cep).then(function(ibge){
    var end = ibge && nfDigitos(c.cep).length === 8 && c.logradouro && c.bairro ? { cep: nfDigitos(c.cep), cMun: ibge, logradouro: c.logradouro, numero: c.numero || 'S/N', bairro: c.bairro } : undefined;
    return pbApi('/api/nfse/emitir', 'POST', { docId: idNovo, rk: rkNovo, senha: senha, avulsa: av, aliq: anS.aliq, base: { cliente: nome, data: d.data || comp, tag: d.tag || (av ? 'Avulsa' : '') },
      tomador: { doc: doc, nome: nome, fone: mesmo ? nfDigitos(m.t.fone) : '', email: mesmo ? (m.t.email || '') : '', endereco: end },
      servico: { descricao: desc, valor: val, competencia: comp.slice(0, 10) }, substitui: { docId: idVelho, cMotivo: mot, xMotivo: txt } });
  }).then(function(r){
    sb.enviando = false;
    if (!r.ok){ sb.res = r; nfDesenhar(); return; }
    var nova = r.doc; nova.id = idNovo; nfS.docs[idNovo] = nova;
    if (r.arquivada) nfS.docs[r.arquivada.id] = r.arquivada;
    if (av && idVelho !== idNovo) delete nfS.docs[idVelho];
    var fim = function(){
      sb.v = null; sb.res = null; nfS.ficha = rkNovo; nfS.modo = '';
      toast('Nota nº ' + nova.numero + ' emitida no lugar da nº ' + (d.numero || '—') + '.');
      try{ if (typeof renderPainelAtencao === 'function') renderPainelAtencao(); }catch(x){}
      nfDesenhar(); nfTopoDaPagina();
    };
    if (r.gravou === false) nfSalvar(idNovo, nova).then(fim, fim); else fim();
  }).catch(function(x){ sb.enviando = false; sb.res = { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: x.message || 'Não consegui emitir a nota nova.' }] }; nfDesenhar(); });
}
function nfCanceladaCardHtml(d){
  var teste = Number(d.ambiente) === 2;
  return '<div class="esq-card nf-card"><div style="min-width:0"><b>' + escapeHtml(nfNomeDe(d) || 'Nota') + '</b><small>Nota nº ' + escapeHtml(d.numero || '—') + ' · ' + nfMoeda(d.valor) + ' · ' + escapeHtml(nfCanceladaTexto(d)) + '</small>' +
    '<span class="nf-tag disp">' + (teste ? 'TESTE · ' : '') + 'Cancelada em ' + nfDataBr(d.canceladaEm) + '</span></div>' +
    '<div class="nf-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="abrirc" data-id="' + escapeHtml(d.id) + '">Abrir</button></div></div>';
}
function nfCanceladaFichaHtml(){
  var d = nfS.docs[nfS.fichaC], voltar = '<button type="button" class="btn-text" data-nfa="voltar">‹ Voltar à lista</button>';
  if (!d || d.status !== 'cancelada') return voltar + '<div class="pb-aviso">Não achei esta nota cancelada.</div>';
  var c = d.cancelamento || {}, teste = Number(d.ambiente) === 2, t = d.tomador || {};
  return voltar + '<div class="f-sec"><div class="f-sec-t">Nota nº ' + escapeHtml(d.numero || '—') + (teste ? ' (teste)' : '') + ' — ' + (d.substituidaPor ? 'substituída' : 'cancelada') + '</div>' +
    nfLinha('Tomador', nfNomeDe(d), false) + nfLinha('CPF/CNPJ', t.doc, false) + nfLinha('Valor', nfMoeda(d.valor).replace(/\s/g, ' '), false) + nfLinha('Chave de acesso', nfChaveMascara(d.chave)) + nfLinha('Emitida em', nfDataBr(d.emissao), false) +
    nfLinha('Cancelada em', nfDataBr(d.canceladaEm) + (c.por ? ' por ' + c.por : ''), false) + nfLinha('Motivo', (c.motivo || '') + (c.xMotivo ? ' — ' + c.xMotivo : ''), false) +
    (d.substituidaPor ? nfLinha('Substituída pela nota', 'nº ' + (d.substituidaPor.numero || '—'), false) : '') +
    '<div class="pb-acts">' + (d.xmlGz ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="pdfc" data-id="' + escapeHtml(d.id) + '">Baixar o PDF da nota</button><button type="button" class="btn btn-ghost pb-b" data-nfa="xmlc" data-id="' + escapeHtml(d.id) + '">Baixar o XML da nota</button>' : '') +
    (teste ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="apagarteste" data-id="' + escapeHtml(d.id) + '">Apagar teste</button>' : '') + '</div>' +
    '<div class="saldo-data">' + (d.substituidaPor ? 'A Receita cancelou esta nota junto com a emissão da nova.' : 'O governo já registrou o cancelamento.') + (d.docIdOrigem && !d.avulsa ? ' O recebimento voltou para “Sem nota”.' : '') + '</div></div>';
}
function nfApagarTeste(id){
  var d = nfS.docs[id], ok = d && (d.status === 'teste' || (d.status === 'cancelada' && Number(d.ambiente) === 2));
  if (!ok){ toast('Só notas de TESTE podem ser apagadas.'); return; }
  if (!window.confirm('Apagar esta nota de TESTE do Horus? Ela não vale e a Receita não é avisada. Fica na lixeira por 30 dias.')) return;
  nfApagar(id).then(function(){ nfS.fichaC = ''; if (String(nfS.ficha) && nfDocId(nfS.ficha) === id) nfS.ficha = ''; nfS.modo = ''; toast('Nota de teste apagada.'); nfDesenhar(); }).catch(function(e){ toast('Não consegui: ' + (e.message || 'erro')); });
}

/* ---------- nota avulsa (outros serviços: consulta, extrajudicial, Murilo…) ---------- */
var NF_TIPOS_AV = ['Honorários advocatícios', 'Consulta jurídica', 'Serviço extrajudicial', 'Parecer jurídico', 'Assessoria jurídica', 'Outro serviço'];
function nfAvEscolher(v){
  var o;
  if (v === 'murilo'){ var m = nfCfg().murilo || {}; o = { nome: m.nome || '', doc: m.cnpj || '', fone: m.fone || '', email: m.email || '', c: { cep: m.cep || '', numero: m.numero || '', logradouro: m.logradouro || '', bairro: m.bairro || '', cidade: m.cidade || '', uf: m.uf || '' } }; }
  else if (v){ var t = nfTomadorDe({ cliente: '', clienteIds: [v], origem: '' }, clientes, nfCfg()); o = { nome: t.nome, doc: t.doc, fone: t.fone, email: t.email, c: t.c }; }
  else return;
  var pr = function(id, val){ var x = qs(id); if (x) x.value = val || ''; };
  pr('nfv_nome', o.nome); pr('nfv_doc', o.doc); pr('nfv_fone', o.fone); pr('nfv_email', o.email);
  pr('nfv_cep', nfCepMascara(o.c.cep)); pr('nfv_num', o.c.numero); pr('nfv_log', o.c.logradouro); pr('nfv_bai', o.c.bairro); pr('nfv_cid', o.c.cidade); pr('nfv_uf', o.c.uf);
}
/* lê a ficha da nota avulsa como está, sem exigir nada (serve para guardar o rascunho) */
function nfAvLerForm(){
  var d = nfDigitos(nfLer('nfv_doc')), vs = nfLer('nfv_val').replace(/\./g, '').replace(',', '.'), n = Number(vs);
  var c = { cep: nfCepMascara(nfLer('nfv_cep')), numero: nfLer('nfv_num'), logradouro: nfLer('nfv_log'), bairro: nfLer('nfv_bai'), cidade: nfLer('nfv_cid'), uf: nfLer('nfv_uf') };
  return { t: { nome: nfLer('nfv_nome'), doc: d.length === 14 ? qlCnpjMascara(d) : (d.length === 11 ? qlCpfMascara(d) : nfLer('nfv_doc')), fone: nfLer('nfv_fone'), email: nfLer('nfv_email'), c: c, end: nfEndTexto(c) }, desc: nfLer('nfv_desc'), valor: vs !== '' && n > 0 ? n : '', comp: nfLer('nfv_comp') };
}
/* guarda a nota avulsa preenchida (ainda não emitida) em Arquivadas › Avulsas; a emissão grava a nota por cima, no mesmo registro */
function nfAvRascunhoSalvar(a){
  var rk = nfS.ficha, id = nfDocId(rk);
  if (String(rk).indexOf('av|') !== 0 || !a) return Promise.resolve(false);
  if (!a.t.nome && !nfDigitos(a.t.doc) && !(Number(a.valor) > 0)) return Promise.resolve(false);
  var antes = nfS.docs[id];
  if (antes && antes.status !== 'rascunho') return Promise.resolve(false);   /* já emitida: nunca sobrescreve */
  return nfSalvar(id, { rk: rk, status: 'rascunho', avulsa: true, av: { t: a.t, desc: a.desc, valor: a.valor, comp: a.comp }, valor: Number(a.valor) || 0, cliente: a.t.nome, data: a.comp, tag: 'Avulsa', criadoEm: antes && antes.criadoEm }).then(function(){ return true; });
}
function nfAvConferir(){
  var msg = qs('nfv_msg'), er = function(m){ if (msg) msg.textContent = m; };
  var d = nfDigitos(nfLer('nfv_doc')), vs = nfLer('nfv_val').replace(/\./g, '').replace(',', '.'), val = Number(vs), comp = nfLer('nfv_comp'), desc = nfLer('nfv_desc'), nome = nfLer('nfv_nome');
  if (!nome) return er('Informe o nome do tomador (quem paga).');
  if (d.length !== 11 && d.length !== 14) return er('O CPF tem 11 números e o CNPJ, 14.');
  if (d.length === 11 && !qlCpfValido(d)) return er('O CPF não confere.');
  if (d.length === 14 && !qlCnpjValido(d)) return er('O CNPJ não confere.');
  if (!desc) return er('Descreva o serviço.');
  if (!(val > 0)) return er('Informe o valor da nota.');
  if (!comp) return er('Informe a data do serviço.');
  var c = { cep: nfCepMascara(nfLer('nfv_cep')), numero: nfLer('nfv_num'), logradouro: nfLer('nfv_log'), bairro: nfLer('nfv_bai'), cidade: nfLer('nfv_cid'), uf: nfLer('nfv_uf') };
  nfS.av = { t: { nome: nome, doc: d.length === 14 ? qlCnpjMascara(d) : qlCpfMascara(d), fone: nfLer('nfv_fone'), email: nfLer('nfv_email'), c: c, end: nfEndTexto(c) }, desc: desc, valor: val, comp: comp };
  nfAvRascunhoSalvar(nfS.av).catch(function(){});   /* guarda sozinho: se o governo recusar ou a página fechar, o preenchimento fica */
  nfS.modo = 'emitir'; nfS.emi.res = null; nfEmiCarregar(true); nfDesenhar();
}
function nfFichaAvulsaHtml(rk){
  var v = nfS.av, t = nfTeste(rk), h = '<button type="button" class="btn-text" data-nfa="voltar">‹ Voltar à lista</button>';
  if (nfS.modo === 'canc') return h + nfCancHtml();
  if (nfS.modo === 'recx') return h + nfRecxHtml();
  if (nfS.modo === 'subst') return h + nfSubstHtml();
  if (nfS.modo === 'emitir' && v) return h + nfConfHtml({ prest: nfCfg().prest || {}, t: v.t, desc: v.desc, valor: v.valor, comp: v.comp, data: v.comp });
  if (t){
    return h + '<div class="f-sec"><div class="f-sec-t">Nota de TESTE emitida (não vale)</div>' + nfLinha('Número', t.numero) + nfLinha('Tomador', t.tomador && t.tomador.nome, false) + nfLinha('Valor', nfMoeda(t.valor), false) +
      '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="pdf">Baixar o PDF da nota</button><button type="button" class="btn btn-ghost pb-b" data-nfa="xml">Baixar o XML</button>' + (nfS.semXml[nfDocId(t.rk || nfS.ficha)] ? '<button type="button" class="btn btn-ghost pb-b" data-nfa="recx">Buscar o XML no governo</button>' : '') + '</div>' + (nfNotaCancelavel(t) ? nfAcoesNotaHtml(t) : '') + '</div>';
  }
  var st = nfS.emi.st, a = v || { t: { nome: '', doc: '', fone: '', email: '', c: {} }, desc: NF_TIPOS_AV[1], valor: '', comp: todayISO() }, c = a.t.c || {};
  var opCli = '<option value="">— escolher quem paga —</option><option value="murilo">Murilo (cadastro das notas)</option>' + (clientes || []).filter(function(x){ return x && x.id && x.nome; }).sort(function(x, y){ return String(x.nome).localeCompare(String(y.nome)); }).map(function(x){ return '<option value="' + escapeHtml(x.id) + '">' + escapeHtml(x.nome) + '</option>'; }).join('');
  h += '<div class="f-sec"><div class="f-sec-t">Nota avulsa</div><div class="saldo-data" style="margin-bottom:6px">Para serviços que não vêm de um recebimento cadastrado: consulta, serviço extrajudicial, notas para o Murilo e afins.</div>' +
    (st && !st.pronto ? '<div class="pb-aviso">Para emitir direto pelo Horus falta ' + st.falta.map(function(f){ return NF_FALTAS[f] || f; }).join('; ') + ' (aba Dados).</div>' : '') +
    '<div class="f-sec-t" style="margin-top:6px">Tomador (quem paga)</div><div class="field"><label class="field-label" for="nfv_cli">Preencher com os dados de</label><select id="nfv_cli" class="filter-select" style="width:100%">' + opCli + '</select></div>' +
    nfCampo('nfv_nome', 'Nome ou razão social', a.t.nome, 'maxlength="150"') + '<div class="pb-dois">' + nfCampo('nfv_doc', 'CPF ou CNPJ', a.t.doc, 'inputmode="numeric" maxlength="18"') + nfCampo('nfv_fone', 'Telefone (WhatsApp)', a.t.fone, 'maxlength="20"') + '</div>' +
    nfCampo('nfv_email', 'E-mail', a.t.email, 'maxlength="80"') + '<div class="pb-dois">' + nfCampo('nfv_cep', 'CEP (preenche o endereço; opcional)', c.cep, 'inputmode="numeric" maxlength="9"') + nfCampo('nfv_num', 'Número', c.numero, 'maxlength="20"') + '</div><div class="saldo-data" id="nfv_cep_msg"></div>' +
    nfCampo('nfv_log', 'Rua / logradouro', c.logradouro, 'maxlength="120"') + nfCampo('nfv_bai', 'Bairro', c.bairro, 'maxlength="60"') + '<div class="pb-dois">' + nfCampo('nfv_cid', 'Cidade', c.cidade, 'maxlength="60"') + nfCampo('nfv_uf', 'UF', c.uf, 'maxlength="2"') + '</div>' +
    '<div class="f-sec-t" style="margin-top:10px">Serviço e valor</div><div class="field"><label class="field-label" for="nfv_tipo">Tipo de serviço</label><select id="nfv_tipo" class="filter-select" style="width:100%"><option value="">— escolher —</option>' + NF_TIPOS_AV.map(function(x){ return '<option value="' + escapeHtml(x) + '">' + escapeHtml(x) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label class="field-label" for="nfv_desc">Descrição na nota</label><textarea id="nfv_desc" rows="3" maxlength="600">' + escapeHtml(a.desc || '') + '</textarea></div>' +
    '<div class="pb-dois"><div class="field"><label class="field-label" for="nfv_comp">Data do serviço</label><input type="date" id="nfv_comp" value="' + escapeHtml(a.comp || todayISO()) + '"></div>' + nfCampo('nfv_val', 'Valor da nota (R$)', String(a.valor == null ? '' : a.valor).replace('.', ','), 'inputmode="decimal" maxlength="14"') + '</div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="avconf">Conferir e emitir</button><button type="button" class="btn btn-ghost pb-b" data-nfa="avrasc">Salvar rascunho</button>' +
      infoHtml('Guarda o que você preencheu sem emitir a nota. Para continuar depois: Arquivadas › Avulsas › Continuar. Ao conferir para emitir, o Horus também guarda o rascunho sozinho, então nada se perde se o governo recusar ou a página fechar.', 'Sobre o rascunho') + '</div><div class="saldo-data" id="nfv_msg"></div></div>';
  return h;
}

/* ============================================================
   FASE 6 — IMPOSTOS (17/12): alíquota automática por nota, receita de 12 meses calculada pelo Horus, aba Impostos (Resumo do mês + Calculadora livre).
   Regras do dono: ISS dentro do boleto do Simples (sem retenção do cliente); Anexo IV; imposto pela DATA DE RECEBIMENTO; na nota vai a alíquota EFETIVA.
   As contas puras estão no começo do arquivo (nfAliqIV, nfImpostoMes, nfRbt12…); aqui só ficam os dados do app e as telas. É ESTIMATIVA: o boleto oficial sai do PGDAS-D do contador.
   ============================================================ */
function nfNum(s){ s = String(s == null ? '' : s).replace(/[^\d,.\-]/g, ''); if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); var n = Number(s); return isFinite(n) ? n : 0; }
function nfPct(v){ return (Number(v) || 0).toFixed(2).replace('.', ',') + '%'; }
function nfMoedaN(v){ return nfMoeda(v).replace(/\s/g, ' '); }
function nfAnoDe(mes){ return Number(String(mes).slice(0, 4)) || 2026; }
function nfPjItens(){ return nfItens(false); }
/* primeiro mês com recebimento no Horus: antes dele a receita só existe se o dono informar */
function nfInicioHorus(){ var m = ''; nfPjItens().forEach(function(it){ var x = String(it.data || '').slice(0, 7); if (x && (!m || x < m)) m = x; }); return m; }
/* receita para a faixa do Simples: os recebimentos (como sempre) MAIS as notas AVULSAS emitidas, que não vêm de recebimento nenhum e por isso ficavam de fora (18/12). Cada avulsa conta no mês da emissão. */
function nfRbtItens(){
  var l = nfPjItens().slice();
  nfAvulsas().forEach(function(d){ if (d.status !== 'emitida') return; var v = Number(d.valor) || 0, dt = String(d.emissao || d.data || '').slice(0, 10); if (v > 0.004 && dt) l.push({ data: dt, v: v }); });
  return l;
}
function nfRbtDe(mes){ return nfRbt12(nfRbtItens(), mes, nfCfg().rbtMeses || {}, nfInicioHorus() || mes); }
/* a alíquota que vale para uma nota recebida em `data`: a efetiva do mês do recebimento, ou o ajuste à mão de Dados (só se o dono ligou) */
function nfAliqNota(data){
  var mes = String(data || todayISO()).slice(0, 7), p = nfCfg().prest || {}, rb = nfRbtDe(mes), a = nfAliqIV(rb.total, nfAnoDe(mes));
  var manual = !!p.aliqManual && p.aliq != null && p.aliq !== '' && isFinite(Number(p.aliq));
  return { mes: mes, rb: rb, a: a, manual: manual, aliq: manual ? Number(p.aliq) : (a ? a.efetiva : null) };
}
function nfFaltamTxt(rb){
  var f = rb.faltam; if (!f.length) return '';
  var m = function(x){ return x.slice(5) + '/' + x.slice(0, 4); };
  return f.length === 1 ? m(f[0]) : m(f[0]) + ' a ' + m(f[f.length - 1]);
}
function nfJanelaTxt(rb){ return rb.meses.length ? nfMesRotulo(rb.meses[0].mes) + ' a ' + nfMesRotulo(rb.meses[rb.meses.length - 1].mes) : ''; }
/* aviso de faixa (faltando menos de 10% do limite) */
/* "sobe aos poucos até X%" só quando a alíquota de fato sobe até o limite da faixa (na faixa 1 ela fica parada em 4,5%) */
function nfSobeTxt(f, ano, rbt){ var a = nfAliqIV(rbt, ano); return a && f.efetivaNoLimite > a.efetiva + 0.004 ? 'A alíquota sobe <b>aos poucos</b> até ' + nfPct(f.efetivaNoLimite) + ', sem salto na virada da faixa.' : 'Até lá a alíquota fica em ' + nfPct(a ? a.efetiva : 0) + '.'; }
function nfAvisoFaixaHtml(rbtTotal, ano){
  var f = nfFaltaFaixa(rbtTotal, ano); if (!f || !f.avisar) return '';
  return '<div class="nf-nota av"><b>Atenção à faixa:</b> faltam ' + nfMoedaN(f.falta) + ' de receita ' + (f.foraDoSimples ? 'para passar do limite do Simples (R$ 4,8 milhões)' : 'para a faixa ' + f.proxima) + '. ' +
    (f.foraDoSimples ? 'Acima dele o escritório sai do Simples.' : nfSobeTxt(f, ano, rbtTotal)) + '</div>';
}
/* linha da ficha de emissão: alíquota desta nota, imposto estimado e o que sobra */
function nfNotaImpostoHtml(data, valor){
  var an = nfAliqNota(data), v = Number(valor) || 0, ano = nfAnoDe(an.mes);
  if (!an.a && !an.manual) return '<div class="nf-nota av"><b>Receita dos 12 meses acima de R$ 4,8 milhões:</b> o escritório sai do Simples e o Horus não calcula a alíquota. Fale com o contador.</div>';
  var h = '';
  if (an.manual){
    h += '<div class="nf-nota"><b>Alíquota desta nota: ' + nfPct(an.aliq) + '</b> (ajuste à mão em Dados). A calculada pelo Horus seria ' + (an.a ? nfPct(an.a.efetiva) : '—') + '.</div>';
  } else {
    var r = nfImpostoMes(v, an.rb.total, ano);
    h += '<div class="nf-nota"><b>Alíquota desta nota: ' + nfPct(an.a.efetiva) + '</b> (faixa ' + an.a.faixa + ', receita dos 12 meses ' + nfMoedaN(an.rb.total) + '). Imposto estimado <b>' + nfMoedaN(r.imposto) + '</b> · sobra <b>' + nfMoedaN(r.sobra) + '</b>.</div>';
  }
  if (an.rb.faltam.length) h += '<div class="nf-nota av">Faltam recebimentos de <b>' + nfFaltamTxt(an.rb) + '</b> (antes do Horus) na receita de 12 meses, então a alíquota pode estar menor que a real. Informe em <b>Dados</b>.</div>';
  return h + nfAvisoFaixaHtml(an.rb.total, ano);
}

/* ---------- Dados: bloco da alíquota ---------- */
function nfAliqDadosHtml(){
  var p = nfCfg().prest || {}, hoje = nfAliqNota(todayISO()), a = hoje.a, man = hoje.manual, rb = hoje.rb;
  var h = '<div class="f-sec"><div class="f-sec-t">Alíquota do Simples Nacional (Anexo IV)</div>' +
    '<div class="nf-dois"><div><div class="saldo-data" style="margin:0">Calculada pelo Horus hoje</div><div class="nf-grande">' + (a ? nfPct(a.efetiva) : '—') + '</div><div class="saldo-data" style="margin:0">' + (a ? 'faixa ' + a.faixa + ' · receita de 12 meses ' + nfMoedaN(rb.total) : 'acima de R$ 4,8 milhões: fora do Simples') + '</div></div>' +
    '<div><div class="saldo-data" style="margin:0">Vai na nota</div><div class="nf-grande">' + (hoje.aliq == null ? '—' : nfPct(hoje.aliq)) + '</div><div class="saldo-data" style="margin:0">' + (man ? 'o ajuste à mão que você ligou' : 'a efetiva, calculada por nota (pela data do recebimento)') + '</div></div></div>';
  if (rb.faltam.length){
    h += '<div class="nf-nota av" style="margin-top:10px">Faltam recebimentos de <b>' + nfFaltamTxt(rb) + '</b> (antes do Horus). Informe a receita desses meses:' +
      '<div class="field" style="margin:8px 0 0"><input type="text" id="nfc_rbtv" inputmode="decimal" placeholder="Ex.: 118.000,00" aria-label="Receita dos meses antes do Horus (R$)" value="' + escapeHtml(nfS.rbtv || '') + '"></div>' +
      '<div class="pb-acts" style="margin-top:8px"><button type="button" class="btn btn-primary pb-b" data-nfa="rbtusar">Usar este valor</button><button type="button" class="btn btn-ghost pb-b" data-nfa="rbtmeses">' + (nfS.rbtAberto ? 'Fechar o mês a mês' : 'Ver mês a mês') + '</button></div></div>';
  } else {
    h += '<div class="saldo-data" style="margin-top:8px">A receita dos 12 meses (' + nfJanelaTxt(rb) + ') está completa. <button type="button" class="btn-text" data-nfa="rbtmeses">' + (nfS.rbtAberto ? 'Fechar o mês a mês' : 'Ver mês a mês') + '</button></div>';
  }
  if (nfS.rbtAberto){
    h += '<div class="nf-meses">' + rb.meses.map(function(m){
      var edit = m.origem !== 'horus';
      return '<div class="nf-mes-l"><span>' + nfMesRotulo(m.mes) + '</span>' + (edit ? '<input type="text" inputmode="decimal" id="nfc_rm_' + m.mes + '" value="' + (m.origem === 'informado' ? escapeHtml(String(m.valor).replace('.', ',')) : '') + '" placeholder="0,00" aria-label="Receita de ' + nfMesRotulo(m.mes) + ' (R$)">' : '<b>' + nfMoedaN(m.valor) + '</b>') +
        '<small>' + (m.origem === 'horus' ? 'do Horus' : (m.origem === 'informado' ? 'informado por você' : 'antes do Horus: informe')) + '</small></div>';
    }).join('') + '<div class="pb-acts"><button type="button" class="btn btn-primary pb-b" data-nfa="rbtsalvar">Salvar os meses</button></div></div>';
  }
  h += '<div class="field" style="margin-top:12px"><label class="field-label" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="nfc_pam"' + (p.aliqManual ? ' checked' : '') + '> Ajustar a alíquota à mão (só se o contador mandar)</label></div>' +
    '<div id="nfc_palw"' + (p.aliqManual ? '' : ' hidden') + '>' + nfCampo('nfc_pal', 'Alíquota que vai em todas as notas (%)', p.aliq == null ? '' : String(p.aliq).replace('.', ','), 'inputmode="decimal" maxlength="6" placeholder="Ex.: 6,5"') + '</div>' +
    '<div class="saldo-data">Advocacia = Anexo IV do Simples: o ISS de Morrinhos já vai dentro do boleto (DAS) e <b>não há retenção</b> pelo cliente. A contribuição patronal fica fora do boleto. É uma ajuda: o contador confirma.</div></div>' +
    '<div class="f-sec"><div class="f-sec-t">Serviço (igual ao sistema da Prefeitura)</div>' + nfLinha('Serviço no município', NF_COD_ROTULO, false) +
    '<div class="saldo-data">É o mesmo código que o Horus já envia (171401): não precisa digitar outro. CNAE 6911701.</div>' +
    nfCampo('nfc_nbs', 'NBS do serviço (guardar para 2027)', p.nbs || NF_NBS, 'maxlength="16"') + '<div class="saldo-data">Como na Prefeitura (1.1301.20.00 — serviços de representação e consultoria jurídica). Passa a ir na nota quando o governo exigir, em 2027.</div></div>';
  return h;
}
var NF_NBS = '1.1301.20.00';
/* grava a Dados atual (se válida) com campos extras; usado pelos botões da receita de 12 meses, que não podem perder o que foi digitado */
function nfSalvarCfgCom(extra, aviso){
  var r = nfCfgDoForm(), msg = qs('nfc_msg'); if (r.erro){ if (msg) msg.textContent = r.erro; return; }
  var doc = r.doc; Object.keys(extra || {}).forEach(function(k){ doc[k] = extra[k]; });
  if (!doc.desde) doc.desde = todayISO().slice(0, 8) + '01';
  nfSalvar('cfg', doc).then(function(){ nfS.msg = aviso || 'Dados salvos.'; toast(aviso || 'Dados salvos.'); nfDesenhar(); }).catch(function(e){ if (msg) msg.textContent = 'Não consegui salvar: ' + (e.message || 'erro'); });
}
function nfRbtUsar(){
  var v = nfNum(qs('nfc_rbtv') ? qs('nfc_rbtv').value : ''), rb = nfRbtDe(todayISO().slice(0, 7)), n = rb.faltam.length, msg = qs('nfc_msg');
  if (!(v >= 0) || !n || (qs('nfc_rbtv') && !String(qs('nfc_rbtv').value).trim())){ if (msg) msg.textContent = 'Digite a receita total desses meses.'; return; }
  var cent = Math.round(v * 100), base = Math.floor(cent / n), meses = Object.assign({}, nfCfg().rbtMeses || {});
  rb.faltam.forEach(function(m, i){ meses[m] = (i === n - 1 ? cent - base * (n - 1) : base) / 100; });
  nfS.rbtv = ''; nfSalvarCfgCom({ rbtMeses: meses }, 'Receita dos meses anteriores guardada.');
}
function nfRbtSalvarMeses(){
  var rb = nfRbtDe(todayISO().slice(0, 7)), meses = Object.assign({}, nfCfg().rbtMeses || {});
  rb.meses.forEach(function(m){ if (m.origem === 'horus') return; var e = qs('nfc_rm_' + m.mes); if (!e) return; var t = String(e.value || '').trim(); if (t === '') delete meses[m.mes]; else meses[m.mes] = nfNum(t); });
  nfSalvarCfgCom({ rbtMeses: meses }, 'Meses guardados.');
}

/* ---------- aba Impostos ---------- */
nfS.imp = { sub: 'resumo', mes: '' };
nfS.cal = { modo: 'pagar', valor: '', rbt: '', ja: '' };
function nfImpMes(){ return /^\d{4}-\d{2}$/.test(nfS.imp.mes) ? nfS.imp.mes : todayISO().slice(0, 7); }
function nfImpSegsHtml(){
  var a = function(k, t){ return '<button type="button" class="nf-seg' + (nfS.imp.sub === k ? ' on' : '') + '" data-nfa="impsub" data-k="' + k + '" aria-pressed="' + (nfS.imp.sub === k) + '">' + t + '</button>'; };
  return '<div class="nf-segs" role="group" aria-label="Impostos">' + a('resumo', 'Resumo do mês') + a('calc', 'Calculadora') + '</div>';
}
function nfCalLin(rot, v, tot, sub){ return '<div class="nf-cal' + (tot ? ' tot' : '') + (sub ? ' sub' : '') + '"><span>' + rot + '</span><b>' + v + '</b></div>'; }
/* totais do mês pelas NOTAS EMITIDAS (data de emissão): as de recebimentos cadastrados e as avulsas; e o que ficou fora delas (dispensado ou ainda sem nota) */
function nfResumoMes(mes){
  var notas = nfEmitidasDoMes(mes), o = { notas: notas, tot: 0, dRec: 0, dAv: 0, nRec: 0, nAv: 0, disp: 0, nDisp: 0, sem: 0, nSem: 0 }, desde = (nfS.cfg && nfS.cfg.desde) || '';
  notas.forEach(function(d){ var v = Number(d.valor) || 0; o.tot += v; if (d.avulsa){ o.dAv += v; o.nAv++; } else { o.dRec += v; o.nRec++; } });
  nfPjItens().forEach(function(it){
    if (String(it.data).slice(0, 7) !== mes) return;
    var reg = nfReg(it.rk); if (reg && reg.status === 'emitida') return;
    if (reg){ o.disp += it.v; o.nDisp++; } else if (!desde || it.data >= desde){ o.sem += it.v; o.nSem++; }
  });
  ['tot', 'dRec', 'dAv', 'disp', 'sem'].forEach(function(k){ o[k] = nfC(o[k]); });
  return o;
}
function nfNotaLinhaHtml(d){
  return '<button type="button" class="nf-nlin" data-nfa="abrir" data-rk="' + escapeHtml(d.rk) + '"><span><b>Nota nº ' + escapeHtml(d.numero || '—') + ' · ' + escapeHtml(nfNomeDe(d) || 'Sem nome') + '</b>' + (d.avulsa ? ' <i class="nf-tag disp">Avulsa</i>' : '') +
    '<small>' + escapeHtml(d.tag || (d.avulsa ? 'Avulsa' : 'Honorários')) + ' · ' + nfDataBr(d.emissao || d.data) + '</small></span><b class="nf-v">' + nfMoedaN(d.valor) + '</b></button>';
}
/* Regra do "i" (10/12): o que ensina vira bolha, o que repete o título some; o texto que carrega valor fica. */
function nfImpResumoHtml(){
  var mes = nfImpMes(), ano = nfAnoDe(mes), m = nfResumoMes(mes), rb = nfRbtDe(mes), r = nfImpostoMes(m.tot, rb.total, ano), p = nfCfg().prest || {};
  var plural = function(n, a, b){ return n + ' ' + (n === 1 ? a : b); };
  var h = '<div class="nf-mes"><button type="button" class="btn btn-ghost pb-b" data-nfa="impmes" data-v="-1" aria-label="Mês anterior">‹</button><b>' + nfMesRotulo(mes) + '</b><button type="button" class="btn btn-ghost pb-b" data-nfa="impmes" data-v="1" aria-label="Próximo mês">›</button></div>';
  var comoCalcula = 'O imposto é a alíquota efetiva do Anexo IV (tabela de ' + ano + ') sobre as notas emitidas no mês, pela data de emissão; canceladas e de teste não entram. ' +
    'O ISS de Morrinhos já vai dentro do boleto do Simples: o cliente não retém e você não paga ISS à parte. <br><br>É uma estimativa: o valor oficial sai do PGDAS-D do contador. ' +
    'Fora do boleto (o Horus não calcula): contribuição patronal, INSS do pró-labore e imposto de renda dos sócios.' +
    (r && r.issTeto ? '<br><br>O ISS dentro do boleto tem teto de 5 pontos; o que passa disso vai para os tributos federais.' : '') +
    (p.aliqManual ? '<br><br>Você ligou o ajuste à mão em Dados (' + nfPct(p.aliq) + '): as notas usam ele; este resumo usa a alíquota calculada pelo Horus.' : '');
  var c1 = '<div class="md-card"><div class="md-h"><span class="md-k">' + nfMesRotulo(mes) + ' · notas e imposto</span>' + infoHtml(comoCalcula, 'Como o imposto é calculado') + '</div>';
  if (!r){ c1 += '<div class="pb-aviso">A receita dos 12 meses passa de R$ 4,8 milhões: o escritório sai do Simples e o Horus não calcula o boleto.</div></div>'; }
  else {
    c1 += '<div class="nf-kv"><div><b>' + nfMoedaN(m.tot) + '</b><span>' + plural(m.notas.length, 'nota emitida', 'notas emitidas') + '</span></div>' +
      '<div><b>' + nfPct(r.efetiva) + '</b><span>alíquota (faixa ' + r.faixa + ')</span></div>' +
      '<div><b>' + nfMoedaN(r.imposto) + '</b><span>imposto · vence ' + nfVencDas(mes) + '</span></div>' +
      '<div><b class="nf-ok">' + nfMoedaN(r.sobra) + '</b><span>sobra</span></div></div>';
    if (r.imposto > 0){
      var seg = [['ISS', r.iss, '#4453D6'], ['IRPJ', r.irpj, '#6C7BFF'], ['CSLL', r.csll, '#8FA0FF'], ['Cofins', r.cofins, '#C98500'], ['PIS', r.pis, '#E3A400']].filter(function(x){ return x[1] > 0; });
      c1 += '<div class="nf-bar">' + seg.map(function(x){ return '<i style="width:' + (x[1] / r.imposto * 100).toFixed(2) + '%;background:' + x[2] + '"></i>'; }).join('') + '</div>' +
        '<div class="nf-leg">' + seg.map(function(x){ return '<span><s style="background:' + x[2] + '"></s>' + x[0] + ' ' + nfMoedaN(x[1]) + '</span>'; }).join('') + '</div>';
    }
    if (r.issForaDas) c1 += '<div class="nf-nota av"><b>Faixa 6:</b> o ISS sai do boleto e é pago ao município. O valor acima é só a parte federal.</div>';
    c1 += '</div>';
  }
  var fora = '';
  if (r && (m.nDisp || m.nSem)){
    var extra = nfImpostoMes(m.tot + m.disp + m.sem, rb.total, ano), mais = extra ? nfC(extra.imposto - r.imposto) : 0;
    fora = '<div class="md-card"><div class="md-h"><span class="md-k">Ficou fora das notas</span>' + infoHtml('Se esse dinheiro entrou, o contador pode precisar declará-lo no PGDAS-D mesmo sem nota. O valor abaixo mostra o imposto caso ele entrasse na conta; o contador confirma.', 'Por que isto importa') + '</div>' +
      (m.nDisp ? '<div class="nf-cal"><span>Dispensados (' + m.nDisp + ')</span><b>' + nfMoedaN(m.disp) + ' <button type="button" class="btn btn-ghost pb-b" data-nfa="aba" data-k="disp">Ver</button></b></div>' : '') +
      (m.nSem ? '<div class="nf-cal"><span>Ainda sem nota (' + m.nSem + ')</span><b>' + nfMoedaN(m.sem) + ' <button type="button" class="btn btn-ghost pb-b" data-nfa="aba" data-k="pend">Ver</button></b></div>' : '') +
      '<div class="nf-cal sub"><span>Com tudo, o imposto iria a</span><b>' + nfMoedaN(extra ? extra.imposto : r.imposto) + ' (+ ' + nfMoedaN(mais) + ')</b></div></div>';
  }
  var lista = '<div class="md-card"><div class="md-h"><span class="md-k">Notas do mês</span></div>' + (m.notas.length ? '<div class="nf-nlist">' + m.notas.map(nfNotaLinhaHtml).join('') + '</div>' +
    '<div class="pb-acts"><button type="button" class="btn btn-ghost pb-b" data-nfa="csv">Relatório do mês para o contador</button></div>' : '<div class="saldo-data">Nenhuma nota emitida neste mês.</div>') + '</div>';
  var f = nfFaltaFaixa(rb.total, ano), c2 = '<div class="md-card"><div class="md-h"><span class="md-k">Sua faixa no Simples</span>' +
    infoHtml('Receita dos últimos 12 meses (' + nfJanelaTxt(rb) + '): recebimentos da PJ mais as notas avulsas. A alíquota sobe aos poucos conforme a receita cresce, sem salto na virada da faixa.' + (f && !f.foraDoSimples ? '<br><br>' + nfSobeTxt(f, ano, rb.total) : ''), 'Como a faixa é calculada') + '</div>' + nfCalLin('Receita dos últimos 12 meses', nfMoedaN(rb.total), false);
  if (f){
    var ini = f.faixa > 1 ? nfAnexoIV(ano).faixas[f.faixa - 2][0] : 0, pc = Math.max(0, Math.min(100, (rb.total - ini) / (f.limite - ini) * 100));
    c2 += '<div class="nf-prog"><i style="width:' + pc.toFixed(1) + '%"></i></div><div class="nf-prog-l"><span>' + (ini ? 'R$ ' + (ini / 1000) + ' mil' : 'R$ 0') + '</span><span>faixa ' + f.faixa + '</span><span>R$ ' + (f.limite / 1000) + ' mil</span></div>' +
      '<div class="saldo-data">' + (f.foraDoSimples ? 'Faltam <b>' + nfMoedaN(f.falta) + '</b> para o limite do Simples.' : 'Faltam <b>' + nfMoedaN(f.falta) + '</b> para a faixa ' + f.proxima + '.') + '</div>' + nfAvisoFaixaHtml(rb.total, ano);
  }
  c2 += '</div>';
  return h + '<div class="nf-dois">' + c1 + c2 + '</div>' + fora + lista;
}
function nfCalRbtBase(){ return nfRbtDe(todayISO().slice(0, 7)); }
function nfCalValores(){
  var c = nfS.cal, base = nfCalRbtBase(), temRbt = String(c.rbt).trim() !== '';
  return { valor: nfNum(c.valor), rbt: temRbt ? nfNum(c.rbt) : base.total, ja: nfNum(c.ja), base: base, mudou: temRbt, ano: nfAnoDe(todayISO()) };
}
function nfCalResHtml(){
  var c = nfS.cal, v = nfCalValores(), h = '', r;
  var a = nfAliqIV(v.rbt, v.ano);
  if (!a) return '<div class="md-card"><div class="md-h"><span class="md-k">Estimativa de hoje</span></div><div class="pb-aviso">Receita acima de R$ 4,8 milhões: fora do Simples. Sem conta.</div></div>';
  var est = '<div class="md-card"><div class="md-h"><span class="md-k">Estimativa de hoje</span></div>';
  if (!(v.valor > 0)) est += '<div class="md-vazio">' + (c.modo === 'cobrar' ? 'Digite quanto você quer que sobre para ver o valor a cobrar.' : 'Digite o valor que vai cobrar para ver o imposto.') + '</div>';
  else {
    r = c.modo === 'cobrar' ? nfCobrarParaSobrar(v.valor, v.rbt, v.ano) : nfImpostoMes(v.valor, v.rbt, v.ano);
    var eb = nfEfeitoBoleto(v.ja, r.valor, v.rbt, v.ano);
    if (c.modo === 'cobrar') est += nfCalLin('Para sobrar ' + nfMoedaN(v.valor) + ', cobre', nfMoedaN(r.valor), true);
    est += nfCalLin('Alíquota efetiva (Anexo IV, faixa ' + r.faixa + ')', nfPct(r.efetiva)) + nfCalLin('Imposto sobre ' + nfMoedaN(r.valor), nfMoedaN(r.imposto), c.modo !== 'cobrar') +
      nfCalLin('ISS de Morrinhos' + (r.issForaDas ? ' (fora do boleto)' : ' (' + String(r.issPct).replace('.', ',') + '%)'), nfMoedaN(r.iss), false, true) + nfCalLin('Federais (IRPJ, CSLL, Cofins, PIS)', nfMoedaN(r.federais), false, true) +
      nfCalLin('Sobra', '<span class="nf-ok">' + nfMoedaN(r.sobra) + '</span>') +
      '<div class="nf-nota">No boleto do mês: de <b>' + nfMoedaN(eb.antes) + '</b> para <b>' + nfMoedaN(eb.depois) + '</b> (+ ' + nfMoedaN(eb.diferenca) + ')' + (v.ja > 0 ? ', já contando os ' + nfMoedaN(v.ja) + ' que entraram' : '') + '.</div>';
    if (r.issForaDas) est += '<div class="nf-nota av">Faixa 6: o ISS sai do boleto e é pago ao município. O imposto acima é só o federal.</div>';
    else if (r.issTeto) est += '<div class="nf-nota">O ISS tem teto de 5 pontos dentro do boleto; o que passa disso vai para os federais.</div>';
  }
  est += nfAvisoFaixaHtml(v.rbt, v.ano) + '</div>';
  var lim = [180000, 360000, 720000, 1800000], lin = lim.map(function(x){ var q = nfAliqIV(x, v.ano); return [x, q.efetiva, q.faixa, false]; });
  lin.push([v.rbt, a.efetiva, a.faixa, true]); lin.sort(function(x, y){ return x[0] - y[0] || (x[3] ? 1 : -1); });
  var com = '<div class="md-card"><div class="md-h"><span class="md-k">Como a alíquota muda com a receita</span></div>' + lin.map(function(x){
    return '<div class="nf-cal' + (x[3] ? ' tot' : '') + '"><span>' + (x[3] ? 'A sua: ' + nfMoedaN(x[0]) : 'Receita de R$ ' + (x[0] >= 1000000 ? String(x[0] / 1000000).replace('.', ',') + ' milhão' : (x[0] / 1000) + ' mil')) + ' <small>faixa ' + x[2] + '</small></span><b>' + nfPct(x[1]) + '</b></div>';
  }).join('') + '<div class="saldo-data">Na virada de uma faixa a alíquota não dá salto: ela sobe aos poucos conforme a receita cresce.</div></div>';
  return est + com;
}
function nfCalHtml(){
  var c = nfS.cal, v = nfCalValores(), campo = function(rot, campoK, valor, un, dica, extra){
    return '<div class="field"><label class="field-label" for="nfcal_' + campoK + '">' + rot + '</label><div style="display:flex;gap:8px;align-items:center"><input type="text" inputmode="decimal" id="nfcal_' + campoK + '" data-nfa-in="cal" data-cal="' + campoK + '" value="' + escapeHtml(valor) + '" style="flex:1" placeholder="0,00"><span class="saldo-data" style="margin:0;white-space:nowrap">' + un + '</span></div>' + (dica ? '<div class="saldo-data" style="margin:4px 0 0">' + dica + '</div>' : '') + (extra || '') + '</div>';
  };
  var modo = function(k, t){ return '<button type="button" class="nf-seg' + (c.modo === k ? ' on' : '') + '" data-nfa="calmodo" data-k="' + k + '" aria-pressed="' + (c.modo === k) + '">' + t + '</button>'; };
  var h = '<div class="aviso-sis" style="background:var(--surface-2,#f3f1ea)"><span class="as-txt"><b>Tabela do Anexo IV (' + v.ano + ') já carregada.</b> A alíquota sai da receita dos últimos 12 meses; o app preenche com a do Horus e você pode trocar à vontade. Não grava nada e não lança nota.</span></div>' +
    '<div class="md-card"><div class="md-h"><span class="md-k">Seus dados</span></div><div class="nf-segs" role="group" aria-label="O que calcular">' + modo('pagar', 'Quanto vou pagar') + modo('cobrar', 'Quanto cobrar') + '</div>' +
    campo(c.modo === 'cobrar' ? 'Quanto quero que sobre' : 'Valor a cobrar', 'valor', c.valor, 'R$', c.modo === 'cobrar' ? 'o Horus diz quanto cobrar para sobrar isso depois do imposto' : 'qualquer valor: não precisa ser um honorário cadastrado') +
    campo('Receita dos últimos 12 meses', 'rbt', c.rbt === '' ? String(v.base.total.toFixed(2)).replace('.', ',') : c.rbt, 'R$', 'Do Horus (recebimentos da PJ e notas avulsas). Troque para simular outra faixa.', '<div class="saldo-data" style="margin:2px 0 0"' + (c.rbt === '' ? ' hidden' : '') + ' id="nfcal_volta"><button type="button" class="btn-text" data-nfa="calvolta">Voltar ao do Horus</button></div>') +
    campo('Já entrou neste mês (opcional)', 'ja', c.ja, 'R$', 'para ver o efeito no boleto do mês') + '</div>' +
    '<div id="nfCalRes">' + nfCalResHtml() + '</div>' +
    '<div class="nf-nota"><b>É uma estimativa.</b> O boleto de verdade é sobre o total do mês e o valor oficial sai do PGDAS-D do contador. Não inclui contribuição patronal nem imposto de renda dos sócios.</div>';
  return h;
}
function nfImpostosHtml(){ return nfImpSegsHtml() + '<div class="nf-imp">' + (nfS.imp.sub === 'calc' ? nfCalHtml() : nfImpResumoHtml()) + '</div>'; }

/* aberturas fora da folha: botão de status do recebimento, chip da Central, botão no topo de Entradas */
if (typeof document !== 'undefined') document.addEventListener('click', function(ev){
  var b = ev.target.closest ? ev.target.closest('[data-nf]') : null; if (!b) return;
  ev.preventDefault(); ev.stopPropagation();
  var k = b.getAttribute('data-nf');
  if (k === 'abrir') nfAbrir('pend', b.getAttribute('data-rk'));
  else if (k === 'avcliente') nfAbrirAvulsaDoCliente(b.getAttribute('data-cid'));
  else if (k === 'lista') nfAbrir(b.getAttribute('data-aba') || 'pend');
}, true);
if (typeof window !== 'undefined') window.addEventListener('horus-eu', function(){ try{ if (nfPode()) nfCarregar(); }catch(e){} });
if (typeof document !== 'undefined') (function(){
  var st = document.createElement('style');
  st.textContent = '.nf-bt{border:1px solid var(--line,#D8DDE3);background:var(--surface,#fff);color:var(--ink-soft,#5B6670);border-radius:999px;padding:3px 10px;font-size:12px;line-height:1.3;min-height:28px;cursor:pointer;flex:0 0 auto}' +
    '.nf-bt.falta{border-color:#E0A526;color:#946000;background:#FDF0D8}.nf-bt.ok{border-color:#17703C;color:#17703C;background:#E6F4EA}.nf-bt.disp{color:#6B7580}' +
    '.nf-tag{display:inline-block;margin-top:4px;padding:2px 8px;border-radius:999px;font-size:12px}.nf-tag.falta{background:#FDF0D8;color:#946000}.nf-tag.ok{background:#E6F4EA;color:#17703C}.nf-tag.disp{background:#EEF0F2;color:#5B6670}' +
    '#nfWrap select,#nfWrap input,#nfWrap textarea{max-width:100%;box-sizing:border-box}#nfWrap .field{min-width:0}#nfWrap .f-sec{overflow-wrap:anywhere}' +
    '.nf-card{flex-wrap:nowrap;align-items:center;gap:8px}.nf-card>div:first-child{flex:1 1 auto;min-width:0}.nf-acts{display:flex;flex-direction:column;gap:6px;flex:0 0 auto;align-items:stretch;min-width:104px}.nf-topo{align-items:center}.nf-filt-b{position:relative;min-width:42px;min-height:40px;display:inline-flex;align-items:center;justify-content:center;padding:8px}.nf-filt-b svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.nf-filt-b.active{border-color:var(--accent,currentColor)}.nf-filt-dot{position:absolute;top:5px;right:5px;width:8px;height:8px;border-radius:50%;background:var(--accent,#c0392b)}.nf-mostrando{margin:8px 0 10px;font-size:var(--t3)}.nf-filt-menu{display:flex;flex-direction:column;gap:4px;margin:0 0 10px;padding:6px;border:1px solid var(--line,#ddd);border-radius:10px;background:var(--card,transparent)}.nf-filt-op{text-align:left;padding:10px 12px;min-height:40px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;cursor:pointer}.nf-filt-op.active{font-weight:700;background:rgba(127,127,127,.15)}' +
    '.nf-mes{display:flex;align-items:center;justify-content:center;gap:14px;margin:4px 0 10px}.nf-mes b{min-width:72px;text-align:center}.nf-resumo{flex-wrap:wrap;gap:8px;margin-bottom:10px}.nf-resumo small{display:block}' +
    '.papel-estagiario #drawer .nf-menu,.papel-secretaria #drawer .nf-menu,.papel-familiar #drawer .nf-menu,.nc-notas-emitir #drawer .nf-menu{display:none!important}' +
    '.nf-lin{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--line,#E6E9ED)}.nf-lin-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.nf-lin-t span{font-size:12px;color:var(--ink-soft,#5B6670)}.nf-lin-t b{overflow-wrap:anywhere;font-weight:600}.nf-lin-t em{color:#B3261E;font-weight:400}' +
    '.nf-perigo{background:#B3261E!important;border-color:#B3261E!important;color:#fff!important}.nf-dois{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}@media(max-width:760px){.nf-dois{grid-template-columns:1fr}}' +
    '.nf-segs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}.nf-seg{border:1.5px solid var(--line,#D8DDE3);background:var(--surface,#fff);color:inherit;border-radius:999px;padding:8px 14px;font:inherit;font-size:14px;min-height:40px;cursor:pointer}.nf-seg.on{border-color:var(--accent,#4453D6);background:rgba(68,83,214,.10);font-weight:700}' +
    '.nf-imp .md-card{margin-bottom:10px}.nf-kv{display:grid;grid-template-columns:1fr 1fr;gap:12px}.nf-kv b{display:block;font-size:1.15rem;font-variant-numeric:tabular-nums;white-space:nowrap}.nf-kv span{display:block;font-size:12px;color:var(--ink-soft,#5B6670)}.nf-ok{color:#17703C}' +
    '.nf-nota{margin:10px 0 0;padding:9px 11px;border-radius:12px;font-size:13px;line-height:1.45;background:rgba(68,83,214,.10)}.nf-nota.ok{background:rgba(23,112,60,.12)}.nf-nota.av{background:rgba(224,165,38,.18)}' +
    '.nf-bar{display:flex;height:12px;border-radius:99px;overflow:hidden;background:var(--line,#E6E9ED)}.nf-bar i{display:block;height:100%}.nf-leg{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px;font-size:12px}.nf-leg s{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;text-decoration:none}' +
    '.nf-prog{height:10px;border-radius:99px;background:var(--line,#E6E9ED);overflow:hidden;margin-top:8px}.nf-prog i{display:block;height:100%;background:var(--accent,#4453D6)}.nf-prog-l{display:flex;justify-content:space-between;font-size:12px;color:var(--ink-soft,#5B6670);margin:2px 0 4px}' +
    '.nf-nlin{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line,#E6E9ED);padding:9px 0;font:inherit;color:inherit;cursor:pointer;min-height:44px}.nf-nlin:first-child{border-top:0}.nf-nlin small{display:block;color:var(--muted,#6B7280);font-size:12px}.nf-nlin .nf-v{white-space:nowrap;font-variant-numeric:tabular-nums}.nf-nlin>span{min-width:0}' +
    '.nf-cal{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:5px 0;font-size:14px;border-top:1px solid var(--line,#E6E9ED)}.nf-cal b{font-variant-numeric:tabular-nums;white-space:nowrap;display:inline-flex;align-items:center;gap:10px}.nf-cal.sub{padding-left:14px;font-size:13px;color:var(--ink-soft,#5B6670)}.nf-cal.tot{border-top:2px solid var(--accent,#4453D6);font-weight:800}.nf-cal small{color:var(--ink-soft,#5B6670);font-weight:400}' +
    '.nf-grande{font-size:1.5rem;font-weight:800;font-variant-numeric:tabular-nums}.nf-meses{margin:8px 0}.nf-mes-l{display:grid;grid-template-columns:70px 1fr;align-items:center;gap:2px 10px;padding:5px 0;border-bottom:1px solid var(--line,#E6E9ED)}.nf-mes-l small{grid-column:2;font-size:11px;color:var(--ink-soft,#5B6670)}#nfc_palw[hidden]{display:none!important}' +
    '.nf-cp{border:1px solid var(--line,#D8DDE3);background:transparent;color:inherit;border-radius:8px;padding:6px 10px;font-size:13px;min-height:34px;flex:0 0 auto}.nf-ajuda{margin:6px 0 10px;padding:8px 10px;border:1px dashed var(--line,#D8DDE3);border-radius:10px;font-size:13px}';
  document.head.appendChild(st);
})();
