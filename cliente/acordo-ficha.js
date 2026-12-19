/* TERMO DE ACORDO na ficha de minutas (Fase 2 do plano docs/PLANO-TERMOS-ACORDO.md).
   Duas partes neste arquivo:
   1) LÓGICA PURA (sem tela): transforma o que foi preenchido (mnS.f.ac) nos dados que o servidor espera (src/minutas/acordo.js) e confere
      a soma dos pagamentos. `acValidar` é cópia fiel de `validarAcordo` do servidor (um teste compara as duas) para a ficha mostrar o que falta
      sem esperar o servidor. O servidor confere tudo de novo.
   2) TELA: a ficha em seções que recolhem (Modelo, Processo, Partes, Pagamento, Honorários, Contas, Cláusulas); só a seção em edição fica aberta
      e as fechadas mostram um resumo. Chamada por mnDesenhar (cliente/minutas.js) quando o modelo é "acordo"; os campos usam data-acf="caminho"
      (ex.: hon.valor) e os botões data-mna="ac-…". Dinheiro: texto digitado → centavos inteiros; nunca soma de decimais. */
var AC_TIPOS = [['judicial', 'Judicial'], ['extrajudicial', 'Extrajudicial']];   /* Judicial = petição para homologar (o padrão); Extrajudicial = instrumento particular com 2 testemunhas */
var AC_FASES = [['conhecimento', 'Conhecimento'], ['cumprimento', 'Cumprimento de sentença'], ['execucao', 'Execução']];
var AC_PARES = [['exequente', 'Exequente / Executado'], ['autor', 'Autor / Réu'], ['requerente', 'Requerente / Requerido'], ['credor', 'Credor / Devedor']];
var AC_TERMO_FASE = { conhecimento: 'autor', cumprimento: 'exequente', execucao: 'exequente' };
var AC_UNID = [['saca', 'sacas'], ['kg', 'kg'], ['tonelada', 'toneladas'], ['arroba', 'arrobas'], ['cabeca', 'cabeças'], ['litro', 'litros'], ['unidade', 'unidades']];
var AC_BLOCOS = [['entrada', 'Entrada'], ['parcelas', 'Parcelas'], ['unica', 'Parcela única futura'], ['dacao', 'Entrega de bem (dação em pagamento)'], ['compra', 'Compra e venda do bem, com compensação']];
var AC_MODOS = [['adicionais', 'Adicionais ao acordo', 'direto ao advogado'], ['inclusos_repassados', 'Inclusos no total', 'repassados pelo credor com nota fiscal'], ['inclusos_diretos', 'Inclusos no total', 'pagos direto ao advogado'], ['sem', 'Sem honorários', 'cada parte paga os seus']];
var AC_MEIOS = [['pix', 'Pix ou transferência'], ['penhora', 'Penhora já feita (SISBAJUD)'], ['deposito', 'Depósito judicial']];

/* ================= 1) LÓGICA PURA ================= */
function acContaVazia(){ return { banco: '', agencia: '', conta: '', tipo: 'corrente', pix: '', titular: '', doc: '' }; }
function acContraVazia(){ return { nome: '', tipo: 'pf', sexo: 'M', doc: '' }; }
function acBlocoNovo(tipo){
  if (tipo === 'entrada') return { tipo: tipo, valor: '', meio: 'pix', data: '', subsidiaria: false, subsidiariaData: '' };
  if (tipo === 'parcelas') return { tipo: tipo, quantidade: '', modo: 'cada', valor: '', primeiroVencimento: '', intervalo: '1', rotulo: '' };
  if (tipo === 'unica') return { tipo: tipo, valor: '', data: '' };
  var b = { tipo: tipo, bem: '', quantidade: '', unidade: 'saca', valor: '', local: '', dataEntrega: '', despesas: 'devedor', tradicaoAntecipada: false, revenda: true, mostrarSacas: true };
  if (tipo === 'compra'){ b.repasseValor = ''; b.repasseData = ''; }
  return b;
}
function acEhExt(){ return !!mnS.f.ac && mnS.f.ac.tipo === 'extrajudicial'; }
function acTestVazias(){ return [{ nome: '', cpf: '' }, { nome: '', cpf: '' }]; }
function acNovo(){
  return { tipo: 'judicial', foro: '', objeto: '', testemunhas: acTestVazias(), fase: 'cumprimento', termos: 'exequente', lado: 'credor', autos: '', vara: '', total: '', ajustar: false,
    contras: [acContraVazia()], advContra: { ativo: false, nome: '', sexo: 'M', oabNumero: '', oabUf: 'GO' },
    blocos: [acBlocoNovo('parcelas')], desc: { on: false, pct: '', ate: '' }, juros: { on: false, taxa: '', coop: false },
    hon: { modo: 'adicionais', valor: '', parcelas: '1', vencimento: '' },
    contas: { credor: acContaVazia(), advogado: acContaVazia(), devedor: acContaVazia() },
    cl: { quitacao: true, baixa: true, baixaDias: '', multa: true, multaPct: '20', custas: true, custasResp: 'devedor', renuncia: true },
    pedido: 'suspender', esp: [] };
}
function acCents(v){ var n = qlDinheiro(v); return isFinite(n) ? Math.round(n * 100) : NaN; }
function acNum(v){ var n = qlDinheiro(v); return isFinite(n) ? n : NaN; }
function acBrl(c){ return 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function acDividir(totalCents, n){ var base = Math.floor(totalCents / n), r = []; for (var i = 0; i < n; i++) r.push(i === n - 1 ? totalCents - base * (n - 1) : base); return r; }
function acDataOk(s){ return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T12:00:00Z')); }
function acCt(v){ return Math.round(Number(v) * 100 + (Number(v) < 0 ? -1e-7 : 1e-7)); }   /* igual ao cents do servidor */

/* soma dos pagamentos (espelho de planoPagamento do servidor) */
function acPlano(d){
  var total = acCt(d.total), itens = [], soma = 0;
  (d.blocos || []).forEach(function(b){
    if (b.tipo === 'entrada' || b.tipo === 'unica' || b.tipo === 'dacao'){ var v = acCt(b.valor); itens.push({ b: b, tipo: b.tipo, v: v }); soma += v; }
    else if (b.tipo === 'parcelas'){
      var valores = b.valorTotal != null ? acDividir(acCt(b.valorTotal), b.quantidade) : (function(){ var a = [], x = acCt(b.valor); for (var i = 0; i < b.quantidade; i++) a.push(x); return a; })();
      itens.push({ b: b, tipo: 'parcelas', valores: valores }); soma += valores.reduce(function(a, x){ return a + x; }, 0);
    } else if (b.tipo === 'compra'){ var preco = acCt(b.valor), repasse = acCt(b.repasseValor || 0); itens.push({ b: b, tipo: 'compra', preco: preco, repasse: repasse, abate: preco - repasse }); soma += preco - repasse; }
  });
  var dif = total - soma, ajustado = false;
  if (dif !== 0 && d.ajustarCentavos){
    var ult = null; itens.slice().reverse().forEach(function(i){ if (!ult && i.tipo === 'parcelas') ult = i; });
    if (ult && ult.valores[ult.valores.length - 1] + dif > 0){ ult.valores[ult.valores.length - 1] += dif; soma += dif; dif = 0; ajustado = true; }
  }
  return { itens: itens, soma: soma, total: total, dif: dif, ajustado: ajustado };
}
function acContaPreenchida(c){ return !!c && typeof c === 'object' && !!((c.pix && String(c.pix).trim()) || (c.banco && c.conta)); }

/* ---- cópia fiel de validarAcordo (src/minutas/acordo.js); o teste test/termo-acordo-ficha.test.mjs compara as duas ---- */
var AC_FASES_OK = ['conhecimento', 'cumprimento', 'execucao'], AC_MEIOS_OK = ['pix', 'penhora', 'deposito'], AC_MODOS_OK = ['adicionais', 'inclusos_repassados', 'inclusos_diretos', 'sem'];
function acTxt(s, max){ return typeof s === 'string' && s.trim().length > 0 && s.length <= (max || 300); }
function acOpc(s, max){ return s == null || s === '' || (typeof s === 'string' && s.length <= (max || 300)); }
function acSex(s){ return s === 'M' || s === 'F'; }
function acValorOk(v){ return typeof v === 'number' && isFinite(v) && v > 0 && v < 1e9; }
function acParteOk(p, rot){ return (p && typeof p === 'object' && acTxt(p.nome, 160) && acSex(p.sexo) && acOpc(p.cpf, 20) && acOpc(p.cnpj, 20)) ? null : 'Faltam dados de ' + rot + ' (nome e sexo; o CPF ou CNPJ é opcional).'; }
function acAdvOk(a, rot){ return (a && typeof a === 'object' && acTxt(a.nome, 120) && acSex(a.sexo) && a.oab && acTxt(a.oab.uf, 2) && acTxt(a.oab.numero, 12)) ? null : 'Faltam dados de ' + rot + ' (nome, sexo e OAB).'; }
function acContaOk(c, rot){
  if (!acContaPreenchida(c)) return 'Informe a conta de ' + rot + ' (banco, conta e agência, ou a chave Pix).';
  var ks = ['banco', 'agencia', 'conta', 'pix', 'titular', 'doc']; for (var i = 0; i < ks.length; i++) if (!acOpc(c[ks[i]], 120)) return 'O campo ' + ks[i] + ' da conta de ' + rot + ' é longo demais.';
  return null;
}
function acBlocoOk(b, n){
  var r = 'no pagamento ' + n;
  if (!b || typeof b !== 'object') return 'Confira o pagamento ' + n + '.';
  var dtOk = function(x, rot, obrig){ return (!x && obrig === false) || acDataOk(x) ? null : 'Informe a data ' + rot + ' ' + r + '.'; };
  if (b.tipo === 'entrada'){
    if (!acValorOk(b.valor)) return 'Informe o valor da entrada (pagamento ' + n + ').';
    if (AC_MEIOS_OK.indexOf(b.meio) < 0) return 'Escolha como a entrada será paga (pagamento ' + n + ').';
    var e = dtOk(b.data, 'da entrada', b.meio === 'pix'); if (e) return e;
    if (b.subsidiaria && !acDataOk(b.subsidiariaData)) return 'Informe até quando o devedor paga diretamente se o valor não for liberado (pagamento ' + n + ').';
    return null;
  }
  if (b.tipo === 'parcelas'){
    if (!(typeof b.quantidade === 'number' && b.quantidade % 1 === 0) || b.quantidade < 1 || b.quantidade > 120) return 'A quantidade de parcelas do pagamento ' + n + ' deve ser de 1 a 120.';
    if (!acValorOk(b.valorTotal != null ? b.valorTotal : b.valor)) return 'Informe o valor das parcelas (pagamento ' + n + ').';
    if (!acDataOk(b.primeiroVencimento)) return 'Informe o primeiro vencimento (pagamento ' + n + ').';
    if (b.intervalo != null && !(typeof b.intervalo === 'number' && b.intervalo % 1 === 0 && b.intervalo >= 1 && b.intervalo <= 12)) return 'O intervalo entre as parcelas deve ser de 1 a 12 meses (pagamento ' + n + ').';
    if (!acOpc(b.rotulo, 60)) return 'O título do pagamento ' + n + ' é longo demais.';
    return null;
  }
  if (b.tipo === 'unica') return acValorOk(b.valor) ? (acDataOk(b.data) ? null : 'Informe a data do pagamento ' + n + '.') : 'Informe o valor do pagamento ' + n + '.';
  if (b.tipo === 'dacao' || b.tipo === 'compra'){
    if (!acTxt(b.bem, 200)) return 'Descreva o bem do pagamento ' + n + '.';
    if (!(typeof b.quantidade === 'number' && b.quantidade > 0 && b.quantidade < 1e9)) return 'Informe a quantidade do bem (pagamento ' + n + ').';
    var okU = false; AC_UNID.forEach(function(u){ if (u[0] === b.unidade) okU = true; }); if (!okU) return 'Escolha a unidade do bem (pagamento ' + n + ').';
    if (!acValorOk(b.valor)) return 'Informe o valor do bem (pagamento ' + n + ').';
    if (!acOpc(b.local, 200)) return 'O local do bem é longo demais (pagamento ' + n + ').';
    if (b.dataEntrega && !acDataOk(b.dataEntrega)) return 'A data de entrega do bem é inválida (pagamento ' + n + ').';
    if (b.tipo === 'compra'){
      if (b.repasseValor != null && !(typeof b.repasseValor === 'number' && b.repasseValor >= 0 && acCt(b.repasseValor) < acCt(b.valor))) return 'O valor repassado deve ser menor que o preço (pagamento ' + n + ').';
      if (b.repasseValor > 0 && b.repasseData && !acDataOk(b.repasseData)) return 'A data do repasse é inválida (pagamento ' + n + ').';
    }
    return null;
  }
  return 'Tipo de pagamento desconhecido (pagamento ' + n + ').';
}
function acValidar(d){
  if (d.tipo != null && d.tipo !== 'judicial' && d.tipo !== 'extrajudicial') return 'Escolha se o termo é judicial ou extrajudicial.';
  var ext = d.tipo === 'extrajudicial';
  if (!ext && AC_FASES_OK.indexOf(d.fase) < 0) return 'Escolha a fase do processo (conhecimento, cumprimento de sentença ou execução).';
  if (!ext && !acTxt(d.autos, 60)) return 'Informe o número dos autos.';
  if (!ext && !acOpc(d.juizo, 200)) return 'O endereçamento ao juízo é longo demais.';
  var okPar = false; AC_PARES.forEach(function(p){ if (p[0] === d.termos) okPar = true; });
  if (!okPar) return 'Escolha o tratamento das partes (Exequente/Executado, Autor/Réu, Requerente/Requerido ou Credor/Devedor).';
  if (d.nossoLado !== 'credor' && d.nossoLado !== 'devedor') return 'Diga se o cliente é o credor ou o devedor.';
  var ls = [[d.credores, 'credor'], [d.devedores, 'devedor']];
  for (var i = 0; i < ls.length; i++){
    var lista = ls[i][0], rot = ls[i][1];
    if (!Array.isArray(lista) || lista.length < 1 || lista.length > 4) return 'Informe de um a quatro ' + (rot === 'credor' ? 'credores' : 'devedores') + '.';
    for (var j = 0; j < lista.length; j++){
      var p = lista[j], e = acParteOk(p, (p && p.nome ? p.nome : 'um ' + rot)); if (e) return e;
      if (ext && !acTxt(p.tipo === 'pj' ? p.cnpj : p.cpf, 20)) return 'Informe o ' + (p.tipo === 'pj' ? 'CNPJ' : 'CPF') + ' de ' + p.nome + ': no termo extrajudicial as partes são identificadas por ele.';
    }
  }
  if (!Array.isArray(d.advogados) || d.advogados.length < 1 || d.advogados.length > 4) return 'Escolha de um a quatro advogados que assinam.';
  for (var k = 0; k < d.advogados.length; k++){ var a = d.advogados[k], e2 = acAdvOk(a, ('o advogado ' + (a && a.nome ? a.nome : '')).trim()); if (e2) return e2; }
  if (d.advogadoContrario){ var e3 = acAdvOk(d.advogadoContrario, 'o advogado da outra parte'); if (e3) return e3; }
  if (ext){
    if (!acOpc(d.foro, 120)) return 'O foro é longo demais.';
    if (!acOpc(d.objeto, 300)) return 'A descrição do que se trata é longa demais.';
    var ts = d.testemunhas;
    if (!Array.isArray(ts) || ts.length !== 2 || ts.some(function(t){ return !t || typeof t !== 'object' || !acTxt(t.nome, 120) || !acTxt(t.cpf, 20); })) return 'Informe as duas testemunhas (nome e CPF).';
  }
  if (!acValorOk(d.total)) return 'Informe o valor total do acordo.';
  if (!Array.isArray(d.blocos) || d.blocos.length < 1 || d.blocos.length > 8) return 'Informe de um a oito pagamentos.';
  for (var m = 0; m < d.blocos.length; m++){ if (ext && d.blocos[m] && d.blocos[m].tipo === 'entrada' && d.blocos[m].meio !== 'pix') return 'No termo extrajudicial a entrada só pode ser paga por Pix ou transferência (pagamento ' + (m + 1) + ').'; var e4 = acBlocoOk(d.blocos[m], m + 1); if (e4) return e4; }
  var pl = acPlano(d);
  if (pl.dif !== 0) return 'A soma dos pagamentos (' + acBrl(pl.soma) + ') não fecha com o valor total do acordo (' + acBrl(pl.total) + '): ' + (pl.dif > 0 ? 'faltam' : 'sobram') + ' ' + acBrl(Math.abs(pl.dif)) + '. Ajuste os valores ou marque para ajustar na última parcela.';
  if (d.desconto != null && !(typeof d.desconto === 'object' && Number(d.desconto.percentual) > 0 && Number(d.desconto.percentual) < 100 && acDataOk(d.desconto.ate))) return 'Confira o desconto (percentual entre 0 e 100 e a data limite).';
  if (d.juros != null && !(typeof d.juros === 'object' && Number(d.juros.taxaMensal) > 0 && Number(d.juros.taxaMensal) <= 20)) return 'Confira os juros (taxa ao mês entre 0 e 20%).';
  var h = d.honorarios; if (!h || AC_MODOS_OK.indexOf(h.modo) < 0) return 'Escolha como ficam os honorários.';
  var contas = d.contas || {};
  if (h.modo !== 'sem'){
    if (!acValorOk(h.valor)) return 'Informe o valor dos honorários.';
    if (h.modo !== 'adicionais' && acCt(h.valor) >= pl.total) return 'Os honorários inclusos devem ser menores que o valor total do acordo.';
    if (!(typeof h.parcelas === 'number' && h.parcelas % 1 === 0) || h.parcelas < 1 || h.parcelas > 60) return 'Os honorários podem ser pagos em 1 a 60 parcelas (1 = parcela única).';
    if (!acDataOk(h.primeiroVencimento)) return 'Informe o vencimento dos honorários (ou da primeira parcela).';
    var benef = d.nossoLado === 'credor' ? d.advogados : (d.advogadoContrario ? [d.advogadoContrario] : []);
    if (!benef.length) return 'Informe o advogado da outra parte, que recebe os honorários.';
    var e5 = acContaOk(contas.advogado, 'honorários'); if (e5) return e5;
  }
  if (pl.itens.some(function(i){ return (i.tipo === 'entrada' && (i.b.meio === 'pix' || i.b.subsidiaria)) || i.tipo === 'parcelas' || i.tipo === 'unica'; })){ var e6 = acContaOk(contas.credor, 'quem recebe o acordo'); if (e6) return e6; }
  if (contas.devedor != null && typeof contas.devedor !== 'object') return 'Confira a conta de quem recebe o repasse.';
  var cl = d.clausulas || {};
  if (cl.multa && cl.multa.ativa !== false && cl.multa.percentual != null && !(Number(cl.multa.percentual) > 0 && Number(cl.multa.percentual) <= 100)) return 'A multa deve ser de 1 a 100%.';
  if (cl.baixaDias != null && !(typeof cl.baixaDias === 'number' && cl.baixaDias % 1 === 0 && cl.baixaDias >= 1 && cl.baixaDias <= 60)) return 'O prazo para a baixa de restrições deve ser de 1 a 60 dias.';
  if (cl.custasResponsavel != null && ['devedor', 'credor', 'metade'].indexOf(cl.custasResponsavel) < 0) return 'Escolha quem paga as custas.';
  if (!ext && d.pedido !== 'suspender' && d.pedido !== 'extinguir') return 'Escolha o pedido final (suspender até o cumprimento ou extinguir o processo).';
  if (d.especificas != null){
    if (!Array.isArray(d.especificas) || d.especificas.length > 8) return 'Use no máximo oito disposições específicas.';
    for (var n = 0; n < d.especificas.length; n++){ var es = d.especificas[n]; if (!es || !acTxt(es.texto, 1900) || !acOpc(es.titulo, 100)) return 'Cada disposição específica precisa de um texto (até 1.900 letras) e, se quiser, um título curto.'; }
  }
  return null;
}

/* o que foi preenchido → dados do servidor. pessoas = nossos clientes já convertidos (qlParaLeve); advs = advogados que assinam (qlAdvParaMinuta) */
function acDoc(v, tipo){ var t = qlTitulo(v), n = qlDigitos(t).length; return tipo === 'pj' ? (n === 14 ? qlCnpjMascara(t) : t) : (n === 11 ? qlCpfMascara(t) : t); }   /* CPF/CNPJ com a máscara quando está completo */
function acConta(c){
  c = c || {}; var o = {};
  ['banco', 'agencia', 'conta', 'pix', 'titular', 'doc'].forEach(function(k){ var v = qlTitulo(c[k]); if (v) o[k] = v; });
  if (o.conta) o.tipo = c.tipo === 'poupanca' ? 'poupanca' : 'corrente';
  return o;
}
function acBlocoDados(b){
  var o = { tipo: b.tipo };
  if (b.tipo === 'entrada'){ o.valor = acNum(b.valor); o.meio = b.meio; if (b.data) o.data = b.data; if (b.subsidiaria){ o.subsidiaria = true; o.subsidiariaData = b.subsidiariaData; } }
  else if (b.tipo === 'parcelas'){
    o.quantidade = parseInt(b.quantidade, 10); if (b.modo === 'total') o.valorTotal = acNum(b.valor); else o.valor = acNum(b.valor);
    o.primeiroVencimento = b.primeiroVencimento; o.intervalo = parseInt(b.intervalo, 10) || 1; if (qlTitulo(b.rotulo)) o.rotulo = qlTitulo(b.rotulo);
    if (isNaN(o.quantidade)) o.quantidade = 0;
  } else if (b.tipo === 'unica'){ o.valor = acNum(b.valor); o.data = b.data; }
  else {
    o.bem = qlTitulo(b.bem); o.quantidade = acNum(b.quantidade); o.unidade = b.unidade; o.valor = acNum(b.valor); if (qlTitulo(b.local)) o.local = qlTitulo(b.local); if (b.dataEntrega) o.dataEntrega = b.dataEntrega;
    o.despesas = b.despesas === 'credor' ? 'credor' : 'devedor'; o.tradicaoAntecipada = !!b.tradicaoAntecipada; o.revenda = b.revenda !== false; o.mostrarSacas = b.mostrarSacas !== false;
    if (b.tipo === 'compra'){ var rv = acNum(b.repasseValor); o.repasseValor = isFinite(rv) ? rv : 0; if (b.repasseData) o.repasseData = b.repasseData; }
  }
  return o;
}
function acDados(f, pessoas, advs, base){
  var ac = f.ac || acNovo(), d = base || {};
  var vara = qlTitulo(ac.vara), ext = ac.tipo === 'extrajudicial';
  d.termos = ext ? 'credor' : ac.termos; d.nossoLado = ac.lado === 'devedor' ? 'devedor' : 'credor';
  if (ext){
    d.tipo = 'extrajudicial'; if (qlTitulo(ac.foro)) d.foro = qlTitulo(ac.foro); if (qlTitulo(ac.objeto)) d.objeto = qlTitulo(ac.objeto);
    d.testemunhas = (ac.testemunhas || acTestVazias()).map(function(t){ return { nome: qlTitulo(t.nome), cpf: acDoc(t.cpf, 'pf') }; });
  } else { d.fase = ac.fase; d.autos = qlTitulo(ac.autos); }
  if (vara && !ext) d.juizo = 'EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO ' + (/^d[aoe]s?\s/i.test(vara) ? '' : 'DA ') + vara;
  var contras = (ac.contras || []).map(function(c){
    var p = { nome: qlTitulo(c.nome), sexo: c.sexo === 'F' ? 'F' : (c.sexo === 'M' ? 'M' : ''), tipo: c.tipo === 'pj' ? 'pj' : 'pf' };
    var dc = acDoc(c.doc, p.tipo); if (dc){ if (p.tipo === 'pj') p.cnpj = dc; else p.cpf = dc; } return p;
  });
  var nossos = pessoas.map(function(p){ var q = { nome: p.nome, sexo: p.sexo, tipo: p.tipo === 'pj' ? 'pj' : 'pf' }; if (p.cnpj) q.cnpj = p.cnpj; if (p.cpf) q.cpf = p.cpf; return q; });
  d.credores = d.nossoLado === 'credor' ? nossos : contras; d.devedores = d.nossoLado === 'credor' ? contras : nossos;
  d.advogados = advs.map(function(a){ return { nome: a.nome, sexo: a.sexo, oab: a.oab }; });
  if (ac.advContra && ac.advContra.ativo){ d.advogadoContrario = { nome: qlTitulo(ac.advContra.nome), sexo: ac.advContra.sexo === 'F' ? 'F' : 'M', oab: { numero: qlOabNum(ac.advContra.oabNumero), uf: qlTitulo(ac.advContra.oabUf).toUpperCase() } }; }
  d.total = acNum(ac.total); if (ac.ajustar) d.ajustarCentavos = true;
  d.blocos = (ac.blocos || []).map(acBlocoDados);
  if (ac.desc && ac.desc.on) d.desconto = { percentual: acNum(ac.desc.pct), ate: ac.desc.ate };
  if (ac.juros && ac.juros.on){ d.juros = { taxaMensal: acNum(ac.juros.taxa) }; if (ac.juros.coop) d.juros.atoCooperativo = true; }
  var h = ac.hon || {};
  d.honorarios = h.modo === 'sem' ? { modo: 'sem' } : { modo: h.modo, valor: acNum(h.valor), parcelas: parseInt(h.parcelas, 10) || 0, primeiroVencimento: h.vencimento };
  d.contas = {}; var cs = ac.contas || {};
  ['credor', 'advogado', 'devedor'].forEach(function(k){ var c = acConta(cs[k]); if (Object.keys(c).length) d.contas[k] = c; });
  var cl = ac.cl || {}, bd = parseInt(cl.baixaDias, 10);
  d.clausulas = { quitacao: cl.quitacao !== false, baixaRestricoes: cl.baixa !== false, multa: { ativa: cl.multa !== false, percentual: acNum(cl.multaPct) }, custas: cl.custas !== false, custasResponsavel: cl.custasResp || 'devedor', renuncia: cl.renuncia !== false };
  if (bd) d.clausulas.baixaDias = bd;
  if (d.clausulas.multa.ativa === false) d.clausulas.multa = { ativa: false };
  if (!ext) d.pedido = ac.pedido === 'extinguir' ? 'extinguir' : 'suspender';
  var es = (ac.esp || []).filter(function(e){ return qlTitulo(e.titulo) || String(e.texto || '').trim(); }).map(function(e){ var o = { texto: String(e.texto || '').trim() }; if (qlTitulo(e.titulo)) o.titulo = qlTitulo(e.titulo); return o; });
  if (es.length) d.especificas = es;
  return d;
}
/* chamado por qlMontarMinuta (cliente/qualificacao.js): d já traz data e local; faltando já traz o que a parte comum encontrou */
function qlMontarAcordo(f, pessoas, advs, d, faltando){
  acDados(f, pessoas, advs.map(function(a){ return a.advogado; }), d);
  var contraSemNome = (d.credores.concat(d.devedores)).some(function(p){ return !p.nome; });
  if (!faltando.length){ var e = acValidar(d); if (e) faltando.push(e); }
  else if (contraSemNome) faltando.push('nome da parte contrária');
  return { dados: d, faltando: faltando };
}
function acPessoaFaltando(c){ if (qlEhPJ(c)) return []; var q = (c && c.qual) || {}; return qlSexo(q) ? [] : ['sexo']; }   /* termo de acordo: nome e sexo bastam (os autos já qualificam as partes) */

/* ================= 2) TELA ================= */
function acE(){
  if (!mnS.f.ac){ var n = acNovo(); if (mnS.f.autos) n.autos = mnS.f.autos; mnS.f.ac = n; if (n.autos) acPreencherDeProcesso(n.autos); }   /* vindo de um processo: já preenche vara, fase e parte contrária */
  var a = mnS.f.ac; if (!a.tipo) a.tipo = 'judicial'; if (a.foro == null) a.foro = ''; if (a.objeto == null) a.objeto = ''; if (!Array.isArray(a.testemunhas) || a.testemunhas.length !== 2) a.testemunhas = acTestVazias();   /* termo salvo antes do extrajudicial: continua judicial */
  return a;
}
function acGet(path){ var o = acE(), p = path.split('.'); for (var i = 0; i < p.length; i++){ if (o == null) return undefined; o = o[p[i]]; } return o; }
function acSetPath(path, val){ var o = acE(), p = path.split('.'); for (var i = 0; i < p.length - 1; i++){ if (o[p[i]] == null) o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = val; }
function acId(path){ return 'ac_' + path.replace(/\./g, '_'); }
function acIn(path, rot, o){
  o = o || {}; var id = acId(path), v = acGet(path);
  return '<div class="field"><label class="field-label" for="' + id + '">' + rot + (o.info ? ' ' + infoHtml(o.info, rot) : '') + '</label><input type="' + (o.tipo || 'text') + '" id="' + id + '" data-acf="' + path + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.list ? ' list="' + o.list + '"' : '') + ' maxlength="' + (o.max || 200) + '" autocomplete="off" value="' + escapeHtml(v == null ? '' : v) + '"' + (o.ph ? ' placeholder="' + escapeHtml(o.ph) + '"' : '') + '></div>';
}
function acSel(path, rot, opcoes, o){
  o = o || {}; var id = acId(path), v = acGet(path);
  return '<div class="field"><label class="field-label" for="' + id + '">' + rot + (o.info ? ' ' + infoHtml(o.info, rot) : '') + '</label><select id="' + id + '" class="filter-select" style="width:100%" data-acf="' + path + '"' + (o.redesenha ? ' data-acr="1"' : '') + '>' + opcoes.map(function(x){ return '<option value="' + escapeHtml(x[0]) + '"' + (String(v) === x[0] ? ' selected' : '') + '>' + escapeHtml(x[1]) + '</option>'; }).join('') + '</select></div>';
}
function acChk(path, rot, o){
  o = o || {}; return '<label class="ad-it" style="border:0;padding:5px 0"><input type="checkbox" data-acf="' + path + '"' + (o.redesenha ? ' data-acr="1"' : '') + (acGet(path) ? ' checked' : '') + '><span class="ad-t">' + rot + (o.info ? ' ' + infoHtml(o.info, rot) : '') + '</span></label>';
}
function acSeg(path, opcoes, o){
  o = o || {}; var v = String(acGet(path));
  return '<div class="ac-seg' + (o.cols ? ' c' + o.cols : '') + '"' + (o.aria ? ' role="group" aria-label="' + escapeHtml(o.aria) + '"' : '') + '>' + opcoes.map(function(x){ return '<button type="button" class="' + (v === x[0] ? 'on' : '') + '" data-mna="ac-seg" data-p="' + path + '" data-v="' + escapeHtml(x[0]) + '">' + escapeHtml(x[1]) + '</button>'; }).join('') + '</div>';
}
function acLbl(t, info){ return '<div class="ac-lbl">' + t + (info ? ' ' + infoHtml(info, t) : '') + '</div>'; }

/* o que cada seção mostra quando está fechada */
function acNossos(){ return [mnCliente()].concat(mnS.outros.map(clienteById)).filter(Boolean); }
function acLadoTxt(){ var a = acE(); return a.lado === 'devedor' ? 'devedor' : 'credor'; }
function acDadosAtuais(){
  var ent = mnEntrada(), lista = [ent.principal].concat(ent.outros || []).filter(Boolean);
  var pessoas = lista.map(function(c){ return qlParaLeve(c).pessoa; });
  var advs = (ent.advogados || []).map(function(a){ return qlAdvParaMinuta(a, ent.firma || {}).advogado; });
  return acDados(mnS.f, pessoas, advs, { local: mnS.f.local, data: mnS.f.data });
}
function acPrimeiroErroSecao(){
  /* devolve { sec: id da primeira seção que ainda precisa de algo, ok: {id: true/false} } */
  var a = acE(), ok = {}, d = acDadosAtuais(), pl = null;
  ok.modelo = true;
  ok.processo = !!((acEhExt() || qlTitulo(a.autos)) && qlTitulo(mnS.f.local) && /^\d{4}-\d{2}-\d{2}$/.test(mnS.f.data || ''));
  var nossosOk = acNossos().every(function(c){ return acPessoaFaltando(c).length === 0; });
  ok.partes = nossosOk && (a.contras || []).length > 0 && (a.contras || []).every(function(c){ return qlTitulo(c.nome) && (c.sexo === 'M' || c.sexo === 'F'); }) && mnS.advs.length > 0 && (!a.advContra.ativo || !acAdvOk(d.advogadoContrario, 'x')) && (!acEhExt() || ((a.contras || []).every(function(c){ return qlTitulo(c.doc); }) && (a.testemunhas || []).every(function(t){ return qlTitulo(t.nome) && qlTitulo(t.cpf); })));
  var blocosOk = (d.blocos || []).length > 0 && d.blocos.every(function(b, i){ return !acBlocoOk(b, i + 1); });
  if (blocosOk && acValorOk(d.total)) pl = acPlano(d);
  ok.pagamento = !!(pl && pl.dif === 0) && (!a.desc.on || !(d.desconto && (!(Number(d.desconto.percentual) > 0) || !acDataOk(d.desconto.ate)))) && (!a.juros.on || Number(acNum(a.juros.taxa)) > 0);
  var h = d.honorarios; ok.honorarios = !!h && (h.modo === 'sem' || (acValorOk(h.valor) && h.parcelas >= 1 && acDataOk(h.primeiroVencimento)));
  var need = acContasNecessarias(d); ok.contas = need.every(function(k){ return acContaPreenchida(d.contas[k]); });
  ok.clausulas = true;
  var ordem = ['modelo', 'processo', 'partes', 'pagamento', 'honorarios', 'contas', 'clausulas'], prim = '';
  for (var i = 0; i < ordem.length; i++) if (!ok[ordem[i]]){ prim = ordem[i]; break; }
  return { sec: prim, ok: ok, d: d, plano: pl };
}
function acContasNecessarias(d){
  var need = [], pl = (d.blocos || []).length ? acPlano(d) : { itens: [] };
  if (pl.itens.some(function(i){ return (i.tipo === 'entrada' && (i.b.meio === 'pix' || i.b.subsidiaria)) || i.tipo === 'parcelas' || i.tipo === 'unica'; })) need.push('credor');
  if (d.honorarios && d.honorarios.modo !== 'sem') need.push('advogado');
  return need;
}
function acResumo(id, info){
  var a = acE(), d = info.d, pl = info.plano, t = '';
  var dinheiro = function(v){ var c = acCents(v); return isFinite(c) && c > 0 ? acBrl(c) : ''; };
  if (id === 'modelo') t = 'Termo de acordo';
  else if (id === 'processo'){
    if (acEhExt()) t = '<b>Extrajudicial</b>' + (qlTitulo(a.foro) || qlTitulo(mnS.f.local) ? ' · ' + escapeHtml(qlTitulo(a.foro) || qlTitulo(mnS.f.local)) : '');
    else { var fz = AC_FASES.filter(function(x){ return x[0] === a.fase; })[0]; t = (qlTitulo(a.autos) ? '<b>' + escapeHtml(qlTitulo(a.autos)) + '</b> · ' : '') + escapeHtml(fz ? fz[1] : ''); }
  }
  else if (id === 'partes'){ var c0 = mnCliente(), ct = (a.contras || []).filter(function(c){ return qlTitulo(c.nome); })[0]; t = escapeHtml(((c0 ? qlPrimeiroNome(c0.nome) : '') + ' (' + acLadoTxt() + ')') + (ct ? ' × ' + qlTitulo(ct.nome).split(' ').slice(0, 2).join(' ') : '')); }
  else if (id === 'pagamento'){ var tot = dinheiro(a.total); t = escapeHtml((tot ? tot + ' · ' : '') + (a.blocos.length === 1 ? '1 pagamento' : a.blocos.length + ' pagamentos') + (pl && pl.dif !== 0 ? ' · confira a soma' : '')); }
  else if (id === 'honorarios'){ var h = a.hon; t = h.modo === 'sem' ? 'sem honorários' : escapeHtml((dinheiro(h.valor) ? dinheiro(h.valor) + ' · ' : '') + (parseInt(h.parcelas, 10) === 1 ? 'parcela única' : (parseInt(h.parcelas, 10) || '') + ' parcelas')); }
  else if (id === 'contas'){ var need = acContasNecessarias(d), ok = need.filter(function(k){ return acContaPreenchida(d.contas[k]); }).length; t = need.length ? (ok === need.length ? ok + (ok === 1 ? ' conta' : ' contas') : 'faltam contas') : 'nenhuma necessária'; }
  else if (id === 'clausulas'){ var cl = a.cl, desl = (acEhExt() ? ['quitacao', 'baixa', 'multa'] : ['quitacao', 'baixa', 'multa', 'custas', 'renuncia']).filter(function(k){ return cl[k] === false; }).length; t = (desl || (a.esp || []).length) ? escapeHtml(desl + ' desligada' + (desl === 1 ? '' : 's') + ((a.esp || []).length ? ' · ' + a.esp.length + ' específica' + (a.esp.length === 1 ? '' : 's') : '')) : 'padrão do escritório'; }
  return t;
}
function acTitulo(id){ return id === 'processo' && acEhExt() ? 'Foro e data' : AC_TITULOS[id]; }
var AC_TITULOS = { modelo: 'Modelo', processo: 'Processo', partes: 'Partes', pagamento: 'Valor e forma de pagamento', honorarios: 'Honorários do advogado', contas: 'Contas para depósito', clausulas: 'Cláusulas' };
var AC_SETA = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function acSecao(id, info, aberta, corpo){
  var ok = info.ok[id], r = acResumo(id, info);
  return '<div class="ac-sec' + (aberta ? ' on' : '') + '" data-acsec="' + id + '"><button type="button" class="ac-h" data-mna="ac-sec" data-v="' + id + '" aria-expanded="' + (aberta ? 'true' : 'false') + '"><span class="ac-t">' + acTitulo(id) + '</span>' +
    (aberta ? '' : '<span class="ac-r">' + (ok ? '<i class="ac-ok">✓</i>' : '<i class="ac-pend">!</i>') + '<span>' + r + '</span></span>') + '<span class="ac-seta">' + AC_SETA + '</span></button>' + (aberta ? '<div class="ac-b">' + corpo + '</div>' : '') + '</div>';
}

/* ----- corpo de cada seção ----- */
function acCorpoModelo(){
  return '<div class="mn-modelos">' + QL_MODELOS.map(function(m){ return '<button type="button" class="mn-mod' + (m.id === mnS.modelo ? ' on' : '') + '" data-mna="modelo" data-v="' + m.id + '"><b>' + escapeHtml(m.t) + '</b><small>' + escapeHtml(m.s) + '</small></button>'; }).join('') + '</div>';
}
function acProcessosDosClientes(){
  var vistos = {}, out = [];
  acNossos().forEach(function(c){ try{ auProcsDoCliente(c.id).forEach(function(r){ if (!vistos[r.num]){ vistos[r.num] = 1; out.push(r); } }); }catch(e){} });
  return out;
}
function acCorpoProcesso(){
  var a = acE(), procs = acProcessosDosClientes(), cur = '';
  try{ procs.forEach(function(r){ if (a.autos && prNum(a.autos) === r.num) cur = r.num; }); }catch(e){}
  var op = '<option value="">Digitar à mão</option>' + procs.map(function(r){ var tt = ''; try{ tt = prTitulo(r); }catch(e){} return '<option value="' + escapeHtml(r.num) + '"' + (cur === r.num ? ' selected' : '') + '>' + escapeHtml(r.numero + (tt ? ' · ' + tt : '')) + '</option>'; }).join('');
  var tipo = acSeg('tipo', AC_TIPOS, { cols: 2, aria: 'Tipo do termo' });
  if (acEhExt()) return tipo + acIn('foro', 'Foro', { max: 120, ph: qlTitulo(mnS.f.local) || 'Cidade/UF' }) + acIn('objeto', 'Origem do débito (opcional)', { max: 300, ph: 'contrato de fornecimento de leite, de 10/03/2025' }) +
    '<div class="pb-dois">' + mnIn('local', 'Cidade', { max: 60 }) + mnIn('data', 'Data', { tipo: 'date' }) + '</div>';
  return tipo + (procs.length ? '<div class="field"><label class="field-label" for="ac_proc">Processo cadastrado ' + infoHtml('Escolher um processo já cadastrado preenche autos, vara e fase, e tenta achar a parte contrária. Tudo pode ser corrigido depois.', 'Processo cadastrado') + '</label><select id="ac_proc" class="filter-select" style="width:100%" data-acv="proc">' + op + '</select></div>' : '') +
    '<div class="pb-dois">' + acIn('autos', 'Autos', { max: 60, ph: '0000000-00.0000.0.00.0000' }) + acIn('vara', 'Vara / comarca', { max: 160, ph: '1ª Vara Cível de Rio Verde' }) + '</div>' +
    acLbl('Fase') + acSeg('fase', AC_FASES, { cols: 3 }) +
    acSel('termos', 'Tratamento das partes', AC_PARES, { info: 'Muda só as palavras do texto (Exequente/Executado, Autor/Réu…). O sugerido segue a fase.' }) +
    '<div class="pb-dois">' + mnIn('local', 'Cidade', { max: 60 }) + mnIn('data', 'Data', { tipo: 'date' }) + '</div>';
}
function acCorpoPartes(){
  var a = acE(), c = mnCliente(), mod = QL_MODELOS.filter(function(x){ return x.id === 'acordo'; })[0], perfis = mnPerfisLista();
  var h = acLbl('Nosso cliente é o', 'Credor recebe o acordo; devedor paga. O texto concorda sozinho com o gênero e o número das partes.') + acSeg('lado', [['credor', 'Credor'], ['devedor', 'Devedor']], { cols: 2 });
  h += mnPessoaHtml(c, true) + mnS.outros.map(function(id){ var o = clienteById(id); return o ? mnPessoaHtml(o, false) : ''; }).join('') +
    (mod.max > 1 && mnS.outros.length + 1 < mod.max ? '<div id="mn_add_box"><button type="button" class="btn btn-ghost pb-b" data-mna="addabrir">Incluir outra pessoa (cônjuge, sócio…)</button></div>' : '');
  h += acLbl('Parte contrária');
  var cads = clientes.filter(function(x){ return !x.arquivado; }).sort(function(p, q){ return String(p.nome).localeCompare(String(q.nome), 'pt-BR'); });
  h += (a.contras || []).map(function(ct, i){
    var p = 'contras.' + i;
    return '<div class="ac-card"><div class="pb-dois">' + acIn(p + '.nome', 'Nome', { max: 160 }) + acSel(p + '.tipo', 'Tipo', [['pf', 'Pessoa física'], ['pj', 'Pessoa jurídica']]) + '</div>' +
      '<div class="pb-dois">' + acSel(p + '.sexo', ct.tipo === 'pj' ? 'Tratamento' : 'Sexo', ct.tipo === 'pj' ? [['M', 'o (empresa “o”)'], ['F', 'a (empresa “a”)']] : [['M', 'Masculino'], ['F', 'Feminino']]) + acIn(p + '.doc', (ct.tipo === 'pj' ? 'CNPJ' : 'CPF') + (acEhExt() ? '' : ' (opcional)'), { max: 20 }) + '</div>' +
      '<div class="ac-acoes"><select class="filter-select" data-acv="contra" data-i="' + i + '" aria-label="Preencher com um cliente cadastrado"><option value="">Preencher com um cliente cadastrado…</option>' + cads.map(function(x){ return '<option value="' + escapeHtml(x.id) + '">' + escapeHtml(x.nome) + '</option>'; }).join('') + '</select>' +
      (a.contras.length > 1 ? '<button type="button" class="btn-text" data-mna="ac-contra-" data-v="' + i + '">Tirar</button>' : '') + '</div></div>';
  }).join('') + (a.contras.length < 4 ? '<button type="button" class="btn btn-ghost pb-b" data-mna="ac-contra+">Incluir outra parte contrária</button>' : '');
  h += acLbl('Advogados do escritório que assinam') + (perfis.length ? perfis.map(function(p){ var f = qlAdvFaltando(p, mnS.firma).filter(function(x){ return x !== 'assinatura'; }); return '<label class="ad-it" style="border:0;padding:5px 0"><input type="checkbox" data-mna="adv" value="' + escapeHtml(p._id) + '"' + (mnS.advs.indexOf(p._id) >= 0 ? ' checked' : '') + '><span class="ad-t"><b>' + escapeHtml(p.nome) + '</b> <small class="saldo-data">' + (f.length ? 'falta: ' + escapeHtml(f.join(', ')) : 'completo') + '</small></span></label>'; }).join('') : mnSemPerfis());
  if (acEhExt()) h += [0, 1].map(function(i){ return '<div class="pb-dois">' + acIn('testemunhas.' + i + '.nome', 'Testemunha ' + (i + 1), { max: 120 }) + acIn('testemunhas.' + i + '.cpf', 'CPF', { mode: 'numeric', max: 20 }) + '</div>'; }).join('');
  h += acChk('advContra.ativo', 'Há advogado da parte contrária que também assina', { redesenha: true });
  if (a.advContra.ativo) h += '<div class="ac-card"><div class="pb-dois">' + acIn('advContra.nome', 'Nome do advogado', { max: 120 }) + acSel('advContra.sexo', 'Sexo', [['M', 'Masculino'], ['F', 'Feminino']]) + '</div><div class="pb-dois">' + acIn('advContra.oabNumero', 'OAB n.º', { mode: 'numeric', max: 12 }) + acIn('advContra.oabUf', 'UF', { max: 2, ph: 'GO' }) + '</div></div>';
  return h;
}
function acBlocoHtml(b, i, n){
  var p = 'blocos.' + i, tip = AC_BLOCOS.filter(function(x){ return x[0] === b.tipo; })[0], h = '';
  var cab = '<div class="ac-bh"><b>' + (i + 1) + '. ' + escapeHtml(tip ? tip[1] : '') + '</b>' + (n > 1 ? '<button type="button" class="btn-text" data-mna="ac-bloco-" data-v="' + i + '">Tirar</button>' : '') + '</div>';
  if (b.tipo === 'entrada'){
    h = '<div class="pb-dois">' + acIn(p + '.valor', 'Valor (R$)', { mode: 'decimal', max: 16 }) + acIn(p + '.data', b.meio === 'pix' ? 'Data' : 'Data (opcional)', { tipo: 'date' }) + '</div>' + (acEhExt() ? '' : acSel(p + '.meio', 'Como será paga', AC_MEIOS, { redesenha: true }) +
      acChk(p + '.subsidiaria', 'Se o valor não for liberado, o devedor paga direto até uma data', { redesenha: true, info: 'Para entrada por penhora ou depósito: prevê o que acontece se o dinheiro não for liberado a tempo.' }) + (b.subsidiaria ? acIn(p + '.subsidiariaData', 'Pagar direto até', { tipo: 'date' }) : ''));
  } else if (b.tipo === 'parcelas'){
    h = '<div class="pb-dois">' + acIn(p + '.quantidade', 'Quantas parcelas', { mode: 'numeric', max: 3 }) + acIn(p + '.primeiroVencimento', '1º vencimento', { tipo: 'date' }) + '</div>' +
      '<div class="pb-dois">' + acIn(p + '.valor', b.modo === 'total' ? 'Valor total (R$)' : 'Valor de cada parcela (R$)', { mode: 'decimal', max: 16 }) + acSel(p + '.modo', 'O valor é', [['cada', 'Por parcela'], ['total', 'Do total']], { redesenha: true }) + '</div>' +
      '<div class="pb-dois">' + acIn(p + '.intervalo', 'De quantos em quantos meses', { mode: 'numeric', max: 2 }) + acIn(p + '.rotulo', 'Título (opcional)', { max: 60, ph: 'Parcelas mensais' }) + '</div>';
  } else if (b.tipo === 'unica'){
    h = '<div class="pb-dois">' + acIn(p + '.valor', 'Valor (R$)', { mode: 'decimal', max: 16 }) + acIn(p + '.data', 'Vencimento', { tipo: 'date' }) + '</div>';
  } else {
    var un = AC_UNID.map(function(u){ return [u[0], u[1]]; });
    h = acIn(p + '.bem', 'Bem', { max: 200, ph: 'Milho em grãos' }) + '<div class="pb-dois">' + acIn(p + '.quantidade', 'Quantidade', { mode: 'decimal', max: 12 }) + acSel(p + '.unidade', 'Unidade', un, { redesenha: true }) + '</div>' +
      '<div class="pb-dois">' + acIn(p + '.valor', b.tipo === 'compra' ? 'Preço total (R$)' : 'Valor do bem (R$)', { mode: 'decimal', max: 16 }) + acIn(p + '.dataEntrega', 'Entrega até', { tipo: 'date' }) + '</div>' + acIn(p + '.local', 'Local de entrega (armazém, depositário)', { max: 200 }) +
      acSel(p + '.despesas', 'Despesas e riscos até a entrega', [['devedor', 'por conta do devedor'], ['credor', 'por conta do credor']]) +
      acChk(p + '.tradicaoAntecipada', 'Credor pode exigir a entrega antecipada') + acChk(p + '.revenda', 'Credor pode revender o bem') + (b.unidade === 'kg' ? acChk(p + '.mostrarSacas', 'Mostrar também em sacas de 60 kg') : '');
    if (b.tipo === 'compra') h += '<div class="pb-dois">' + acIn(p + '.repasseValor', 'Parte repassada ao devedor (R$)', { mode: 'decimal', max: 16, info: 'O credor compra o bem e repassa parte do preço ao devedor; o restante abate a dívida.' }) + acIn(p + '.repasseData', 'Repasse até', { tipo: 'date' }) + '</div>';
  }
  return '<div class="ac-card">' + cab + h + '</div>';
}
function acCorpoPagamento(info){
  var a = acE(), h = acIn('total', 'Valor total do acordo (R$)', { mode: 'decimal', max: 16, ph: '12.700,05' });
  h += a.blocos.map(function(b, i){ return acBlocoHtml(b, i, a.blocos.length); }).join('');
  if (a.blocos.length < 8) h += '<div class="ac-add"><select class="filter-select" data-acv="bloco" aria-label="Incluir um pagamento"><option value="">Incluir um pagamento…</option>' + AC_BLOCOS.map(function(x){ return '<option value="' + x[0] + '">' + escapeHtml(x[1]) + '</option>'; }).join('') + '</select></div>';
  h += '<div id="ac_conf">' + acConferenciaHtml(info) + '</div>';
  h += acChk('desc.on', 'Desconto se pagar tudo até uma data', { redesenha: true }) + (a.desc.on ? '<div class="pb-dois">' + acIn('desc.pct', 'Desconto (%)', { mode: 'decimal', max: 6 }) + acIn('desc.ate', 'Se pagar até', { tipo: 'date' }) + '</div>' : '');
  h += acChk('juros.on', 'Juros sobre o saldo parcelado', { redesenha: true }) + (a.juros.on ? acIn('juros.taxa', 'Taxa ao mês (%)', { mode: 'decimal', max: 6 }) + acChk('juros.coop', 'Ressalvar que é ato cooperativo', { info: 'Usado quando o credor é cooperativa e a cobrança é entre cooperativa e cooperado.' }) : '');
  return h;
}
function acConferenciaHtml(info){
  var a = acE(), d = info.d; if (!acValorOk(d.total)) return '';
  var okB = d.blocos.length && d.blocos.every(function(b, i){ return !acBlocoOk(b, i + 1); }); if (!okB) return '<div class="ac-conf">Preencha os pagamentos para conferir a soma.</div>';
  var pl = acPlano(d);
  if (pl.dif === 0) return '<div class="ac-conf ok">' + (pl.ajustado ? 'Soma fecha com ' + acBrl(pl.total) + ' (última parcela ajustada).' : 'A soma dos pagamentos fecha com ' + acBrl(pl.total) + '.') + '</div>' + (a.ajustar ? acChk('ajustar', 'Ajustar a diferença na última parcela', { redesenha: true }) : '');
  var temParcelas = d.blocos.some(function(b){ return b.tipo === 'parcelas'; });
  return '<div class="ac-conf erro"><b>A soma não fecha:</b> pagamentos ' + acBrl(pl.soma) + ' · total ' + acBrl(pl.total) + ' · ' + (pl.dif > 0 ? 'faltam ' : 'sobram ') + acBrl(Math.abs(pl.dif)) + '.</div>' +
    (temParcelas && Math.abs(pl.dif) < 100 * 100 ? acChk('ajustar', 'Ajustar a diferença na última parcela', { redesenha: true, info: 'Põe os centavos que sobram ou faltam na última parcela, para a soma fechar exatamente.' }) : '');
}
function acCorpoHonorarios(){
  var a = acE(), h = a.hon, d = acDadosAtuais(), benef = a.lado === 'credor' ? 'dos advogados do escritório' : 'do advogado da parte contrária';
  var cards = '<div class="ac-modos">' + AC_MODOS.map(function(m){ return '<button type="button" class="' + (h.modo === m[0] ? 'on' : '') + '" data-mna="ac-seg" data-p="hon.modo" data-v="' + m[0] + '"><b>' + m[1] + '</b><small>' + m[2] + '</small></button>'; }).join('') + '</div>';
  var out = acLbl('Como ficam os honorários', 'Adicionais: somam ao acordo e o devedor paga direto ao advogado. Inclusos: já estão dentro do total (repassados pelo credor mediante nota fiscal, ou pagos direto ao advogado). Sem honorários: cada parte paga os seus.') + cards;
  if (h.modo !== 'sem'){
    var np = parseInt(h.parcelas, 10), outro = [1, 2, 3].indexOf(np) < 0;
    out += '<div class="pb-dois">' + acIn('hon.valor', 'Valor (R$)', { mode: 'decimal', max: 16 }) + acIn('hon.vencimento', np === 1 ? 'Vencimento' : '1º vencimento', { tipo: 'date' }) + '</div>' +
      acLbl('Em quantas parcelas?', 'Com 1 parcela, o texto sai “em parcela única, com vencimento em…”.') +
      '<div class="ac-seg c4">' + [['1', '1 (parcela única)'], ['2', '2'], ['3', '3']].map(function(x){ return '<button type="button" class="' + (!outro && String(np) === x[0] ? 'on' : '') + '" data-mna="ac-seg" data-p="hon.parcelas" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '<button type="button" class="' + (outro ? 'on' : '') + '" data-mna="ac-seg" data-p="hon.parcelas" data-v="4">Outro</button></div>' +
      (outro ? acIn('hon.parcelas', 'Número de parcelas (1 a 60)', { mode: 'numeric', max: 2 }) : '') +
      '<div class="saldo-data" id="ac_hontxt"></div>';
  }
  return out;
}
function acHonFrase(){
  var a = acE(), h = a.hon; if (h.modo === 'sem') return '';
  var c = acCents(h.valor), np = parseInt(h.parcelas, 10); if (!(c > 0) || !(np >= 1) || !acDataOk(h.vencimento)) return '';
  var dt = h.vencimento.split('-').reverse().join('/');
  return np === 1 ? 'Sai no texto: parcela única de ' + acBrl(c) + ', com vencimento em ' + dt + '.' : 'Sai no texto: ' + np + ' parcelas, a primeira de ' + acBrl(acDividir(c, np)[0]) + ' com vencimento em ' + dt + '.';
}
function acContaHtml(k, rot, info){
  var p = 'contas.' + k;
  return '<div class="ac-card"><div class="ac-bh"><b>' + rot + '</b>' + (info ? infoHtml(info, rot) : '') + '</div>' +
    '<div class="pb-dois">' + acIn(p + '.banco', 'Banco', { max: 60 }) + acIn(p + '.agencia', 'Agência', { max: 20 }) + '</div>' +
    '<div class="pb-dois">' + acIn(p + '.conta', 'Conta', { max: 30 }) + acSel(p + '.tipo', 'Tipo', [['corrente', 'Corrente'], ['poupanca', 'Poupança']]) + '</div>' +
    acIn(p + '.pix', 'Chave Pix', { max: 100 }) + '<div class="pb-dois">' + acIn(p + '.titular', 'Titular', { max: 120 }) + acIn(p + '.doc', 'CPF/CNPJ do titular', { max: 20 }) + '</div></div>';
}
function acUltimoTermo(chave){
  var docs = (typeof mnT !== 'undefined' && mnT && mnT.docs) ? mnT.docs : [], ult = null;
  docs.forEach(function(x){
    if (x.modelo !== 'acordo' || x.id === mnS.docId || !x.f || !x.f.ac || !x.f.ac.contas) return;
    var c = x.f.ac.contas[chave]; if (!acContaPreenchida(c)) return;
    if (chave === 'credor' && x.cid !== mnS.cid) return;
    if (!ult || String(x.atualizadoEm || '') > String(ult.atualizadoEm || '')) ult = x;
  });
  return ult;
}
function acCorpoContas(info){
  var a = acE(), d = info.d, need = acContasNecessarias(d), h = '';
  var temRepasse = a.blocos.some(function(b){ return b.tipo === 'compra' && acCents(b.repasseValor) > 0; });
  if (!need.length && !temRepasse) return '<div class="saldo-data">Com estes pagamentos não é preciso informar conta.</div>';
  var botoes = '';
  need.forEach(function(k){ if (acUltimoTermo(k)) botoes += '<button type="button" class="btn btn-ghost pb-b" data-mna="ac-conta-ult" data-v="' + k + '">Usar a conta ' + (k === 'credor' ? 'do credor' : 'dos honorários') + ' do último termo</button>'; });
  if (need.indexOf('credor') >= 0) h += acContaHtml('credor', 'Conta de quem recebe o acordo', 'Onde o devedor deposita as parcelas. Preencha banco, agência e conta, ou só a chave Pix.');
  if (need.indexOf('advogado') >= 0) h += acContaHtml('advogado', 'Conta dos honorários', 'Conta ou Pix do advogado (ou da sociedade) que recebe os honorários.');
  if (temRepasse) h += acContaHtml('devedor', 'Conta de quem recebe o repasse (devedor)');
  return (botoes ? '<div class="ac-add">' + botoes + '</div>' : '') + h;
}
function acCorpoClausulas(){
  var a = acE(), cl = a.cl, h = '';
  h += acChk('cl.quitacao', 'Quitação ao final do cumprimento');
  h += acChk('cl.baixa', 'Baixa de restrições (SPC, Serasa, protesto)', { redesenha: true }) + (cl.baixa ? acIn('cl.baixaDias', 'Prazo para a baixa (dias, em branco = padrão)', { mode: 'numeric', max: 2, ph: '5' }) : '');
  h += acChk('cl.multa', 'Multa e vencimento antecipado se não pagar', { redesenha: true }) + (cl.multa ? acIn('cl.multaPct', 'Multa (%)', { mode: 'decimal', max: 6 }) : '');
  if (!acEhExt()) h += acChk('cl.custas', 'Custas e despesas', { redesenha: true }) + (cl.custas ? acSel('cl.custasResp', 'Quem paga as custas', [['devedor', 'O devedor'], ['credor', 'O credor'], ['metade', 'Metade cada um']]) : '') +
    acChk('cl.renuncia', 'Renúncia a recurso e embargos');
  if (!acEhExt()) h += acLbl('Pedido ao juízo', 'Suspender: o processo fica parado até o cumprimento. Extinguir: o juiz extingue o processo já com a homologação.') + acSeg('pedido', [['suspender', 'Homologar e suspender até o cumprimento'], ['extinguir', 'Homologar e extinguir']], { cols: 2 });
  h += acLbl('Disposições específicas', 'Cláusulas livres para o que é particular deste acordo. Entram numeradas no final.');
  h += (a.esp || []).map(function(e, i){ return '<div class="ac-card"><div class="ac-bh"><b>Disposição ' + (i + 1) + '</b><button type="button" class="btn-text" data-mna="ac-esp-" data-v="' + i + '">Tirar</button></div>' + acIn('esp.' + i + '.titulo', 'Título (opcional)', { max: 100 }) +
    '<div class="field"><label class="field-label" for="ac_esp_' + i + '_texto">Texto</label><textarea id="ac_esp_' + i + '_texto" rows="4" maxlength="1900" data-acf="esp.' + i + '.texto">' + escapeHtml(e.texto || '') + '</textarea></div></div>'; }).join('');
  if ((a.esp || []).length < 8) h += '<button type="button" class="btn btn-ghost pb-b" data-mna="ac-esp+">Incluir disposição específica</button>';
  return h;
}
function acFicha(){
  var a = acE(), info = acPrimeiroErroSecao();
  if (mnS.acAberta === undefined) mnS.acAberta = info.sec;   /* ao abrir: a primeira seção que ainda precisa de algo */
  var ab = mnS.acAberta, corpos = { modelo: acCorpoModelo, processo: acCorpoProcesso, partes: acCorpoPartes, pagamento: function(){ return acCorpoPagamento(info); }, honorarios: acCorpoHonorarios, contas: function(){ return acCorpoContas(info); }, clausulas: acCorpoClausulas };
  return ['modelo', 'processo', 'partes', 'pagamento', 'honorarios', 'contas', 'clausulas'].map(function(id){ return acSecao(id, info, ab === id, ab === id ? corpos[id]() : ''); }).join('');
}
/* chamado por mnPendencias a cada letra digitada: atualiza o que muda com o que se digita */
function acAtualizar(){
  var el = qs('ac_conf'); if (el){ var info = { d: acDadosAtuais() }; el.innerHTML = acConferenciaHtml(info); }
  var ht = qs('ac_hontxt'); if (ht) ht.textContent = acHonFrase();
  var fo = qs('ac_foro'); if (fo) fo.placeholder = qlTitulo(mnS.f.local) || 'Cidade/UF';   /* o foro em branco usa a cidade: a sugestão acompanha o que se digita */
}

/* ----- ações ----- */
function acPreencherDeProcesso(num){
  var a = acE(), r = null; try{ r = auAcharProc(num)[0]; }catch(e){}
  if (!r) return;
  a.autos = r.numero || a.autos;
  var org = r.doc && r.doc.orgao ? String(r.doc.orgao).split(' · ').pop() : ''; if (org) a.vara = org;
  var classe = r.doc && r.doc.classe ? String(r.doc.classe) : '';
  if (/cumprimento/i.test(classe)) a.fase = 'cumprimento'; else if (/execu/i.test(classe)) a.fase = 'execucao'; else if (classe && /conhecimento|procedimento|a[cç][aã]o/i.test(classe)) a.fase = 'conhecimento';
  a.termos = AC_TERMO_FASE[a.fase] || a.termos;
  /* parte contrária: "A x B" do cadastro, o lado que não é do nosso cliente */
  var partes = ''; try{ partes = prPartes(r); }catch(e){}
  var seg = String(partes || '').split(/\s+x\s+/i);
  if (seg.length === 2 && a.contras.length === 1 && !qlTitulo(a.contras[0].nome)){
    var norm = function(t){ try{ return auNorm(t); }catch(e){ return String(t).toLowerCase(); } }, nossos = acNossos().map(function(c){ return norm(String(c.nome).split(' ')[0]); });
    var meu = seg.map(function(s){ return nossos.some(function(n){ return n && norm(s).indexOf(n) >= 0; }); });
    if (meu[0] !== meu[1]){ a.contras[0].nome = qlTitulo(meu[0] ? seg[1] : seg[0]); if (/\b(ltda|s\/a|s\.a\.|me|epp|eireli|cooperativa|banco|associa)/i.test(a.contras[0].nome)) a.contras[0].tipo = 'pj'; }
  }
}
function acPreencherContra(i, cid){
  var c = clienteById(cid), a = acE(); if (!c || !a.contras[i]) return;
  var pj = qlEhPJ(c), q = c.qual || {}, p = c.pj || {};
  a.contras[i] = { nome: qlTitulo(c.nome), tipo: pj ? 'pj' : 'pf', sexo: pj ? (p.genero === 'M' ? 'M' : 'F') : (qlSexo(q) || 'M'), doc: pj ? qlCnpjMascara(p.cnpj) : qlCpfMascara(q.cpf) };
}
function acMudou(t){
  var acv = t.getAttribute('data-acv'), a = acE();
  if (acv === 'proc'){ if (t.value) acPreencherDeProcesso(t.value); mnS.acAberta = 'processo'; mnDesenhar(); return; }
  if (acv === 'contra'){ if (t.value) acPreencherContra(parseInt(t.getAttribute('data-i'), 10), t.value); mnDesenhar(); return; }
  if (acv === 'bloco'){ if (t.value && a.blocos.length < 8) a.blocos.push(acBlocoNovo(t.value)); mnDesenhar(); return; }
  var p = t.getAttribute('data-acf'); if (!p) return;
  acSetPath(p, t.type === 'checkbox' ? t.checked : t.value);
  if (p === 'fase') a.termos = AC_TERMO_FASE[a.fase] || a.termos;
  if (t.getAttribute('data-acr')) mnDesenhar(); else mnPendencias();
}
function acClique(a, v, b){
  var e = acE();
  if (a === 'ac-sec'){ mnS.acAberta = mnS.acAberta === v ? '' : v; mnDesenhar(); try{ var s = document.querySelector('[data-acsec="' + v + '"]'); if (s && mnS.acAberta === v) s.scrollIntoView({ block: 'nearest' }); }catch(x){} }
  else if (a === 'ac-seg'){
    var p = b.getAttribute('data-p'); acSetPath(p, v);
    if (p === 'fase') e.termos = AC_TERMO_FASE[v] || e.termos;
    if (p === 'tipo'){   /* extrajudicial: tratamento Credor/Devedor e entrada só por Pix (penhora e depósito são do processo) */
      if (v === 'extrajudicial'){ e.termos = 'credor'; e.blocos.forEach(function(x){ if (x.tipo === 'entrada'){ x.meio = 'pix'; x.subsidiaria = false; } }); }
      else e.termos = AC_TERMO_FASE[e.fase] || e.termos;
    }
    if (p === 'hon.parcelas' && v === '4') acSetPath(p, '4');
    mnDesenhar();
  }
  else if (a === 'ac-bloco-'){ e.blocos.splice(parseInt(v, 10), 1); if (!e.blocos.length) e.blocos.push(acBlocoNovo('parcelas')); mnDesenhar(); }
  else if (a === 'ac-contra+'){ if (e.contras.length < 4) e.contras.push(acContraVazia()); mnDesenhar(); }
  else if (a === 'ac-contra-'){ e.contras.splice(parseInt(v, 10), 1); mnDesenhar(); }
  else if (a === 'ac-esp+'){ if (e.esp.length < 8) e.esp.push({ titulo: '', texto: '' }); mnDesenhar(); }
  else if (a === 'ac-esp-'){ e.esp.splice(parseInt(v, 10), 1); mnDesenhar(); }
  else if (a === 'ac-conta-ult'){ var u = acUltimoTermo(v); if (u){ e.contas[v] = JSON.parse(JSON.stringify(u.f.ac.contas[v])); mnDesenhar(); } }
}
(function(){
  if (typeof document === 'undefined') return;
  var st = document.createElement('style');
  st.textContent = '.ac-sec{border:1px solid var(--line,#e3e5ea);border-radius:14px;background:var(--surface,#fff);margin:0 0 10px;overflow:hidden}' +
    '.ac-h{display:flex;align-items:center;gap:10px;width:100%;padding:14px 14px;background:transparent;border:0;font:inherit;color:inherit;text-align:left;cursor:pointer;min-height:52px}' +
    '.ac-t{font-size:var(--t1);font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--ink-soft);flex-shrink:0}' +
    '.ac-r{flex:1;min-width:0;display:flex;align-items:center;gap:6px;justify-content:flex-end;font-size:var(--t2);color:var(--ink-soft);text-align:right}.ac-r>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ac-r b{color:var(--ink)}' +
    '.ac-ok{font-style:normal;color:#1F8A4C;font-weight:800}.ac-pend{font-style:normal;color:#b26a00;font-weight:800;border:1.5px solid #e3b253;border-radius:50%;width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;font-size:11px}' +
    '.ac-seta{margin-left:auto;display:flex;color:var(--ink-soft);transition:transform .15s}.ac-r+.ac-seta{margin-left:0}.ac-sec.on .ac-seta{transform:rotate(180deg)}' +
    '.ac-b{padding:2px 14px 14px;display:flex;flex-direction:column;gap:10px}.ac-b .field{margin:0}' +
    '.ac-lbl{font-weight:700;font-size:var(--t2);margin-top:4px}' +
    '.ac-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.ac-seg.c2{grid-template-columns:repeat(2,minmax(0,1fr))}.ac-seg.c4{grid-template-columns:repeat(4,minmax(0,1fr))}' +
    '.ac-seg button{border:1.5px solid var(--line,#d6d9e0);border-radius:12px;background:var(--surface-2,#f1f2f5);color:inherit;font:inherit;font-size:var(--t2);overflow-wrap:anywhere;padding:10px 4px;min-height:46px;cursor:pointer;line-height:1.2}.ac-seg button.on{background:#111;color:#fff;border-color:#111}' +
    '.ac-modos{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ac-modos button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:1.5px solid var(--line,#d6d9e0);border-radius:12px;background:transparent;color:inherit;font:inherit;padding:10px 12px;min-height:64px;cursor:pointer}.ac-modos button small{font-size:var(--t1);color:var(--ink-soft)}.ac-modos button.on{background:#fdf1d8;border-color:#e3b253}' +
    '.ac-card{border:1px solid var(--line,#e3e5ea);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}.ac-bh{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
    '.ac-acoes,.ac-add{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ac-acoes select,.ac-add select{flex:1;min-width:0}' +
    '.ac-conf{border-radius:12px;padding:10px 12px;font-size:var(--t2);background:var(--surface-2,#f1f2f5)}.ac-conf.ok{background:#e8f5ec;color:#17623a}.ac-conf.erro{background:#fff7e6;border:1px solid #f0d9a8;color:#6b4500}' +
    '@media(max-width:600px){.ac-t{flex-basis:100%}.ac-h{flex-wrap:wrap;padding:12px 14px}.ac-r{flex:1 1 100%;justify-content:flex-start;text-align:left;order:3}.ac-seta{position:absolute;right:26px}.ac-sec{position:relative}.ac-modos{grid-template-columns:1fr}.ac-seg.c4{grid-template-columns:1fr 1fr}}';
  document.head.appendChild(st);
})();
