/* Extrator de dados pessoais a partir do texto lido de um documento (RG/CIN, CNH, CPF, comprovante de residência). Módulo PURO (sem tela, sem rede, sem IA):
   recebe o texto como o OCR/PDF entregou (com quebras de linha, de preferência) e devolve os campos que a ficha do cliente já tem:
   nome, cpf, rg, rgOrgao, sexo, nacionalidade, cep, logradouro, numero, bairro, cidade, uf.
   Cada campo vem com um selo de confiança: 'provado' (CPF com dígitos verificadores certos), 'lido' (achado depois de um rótulo do documento) ou 'incerto'.
   Quem usa (cliente/ler-documento.js) mostra tudo numa folha de conferência: nada é gravado sem a pessoa marcar. Depende de qualificacao.js (qlCpfValido, QL_UFS, QL_ORGAOS). */
function exSemAcento(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function exNorm(s){ return exSemAcento(s).toUpperCase(); }
/* "JOAO DA SILVA" → "João da Silva" (partículas em minúscula); a conferência é da pessoa */
function exNomeProprio(s){
  var peq = { DE: 1, DA: 1, DO: 1, DAS: 1, DOS: 1, E: 1 };
  return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase().split(' ').map(function(p, i){
    if (i && peq[p.toUpperCase()]) return p;
    return p.replace(/(^|['’-])([a-zà-ÿ])/g, function(m, a, b){ return a + b.toUpperCase(); });
  }).join(' ');
}
/* O↔0 e I/l↔1 só dentro de um trecho que já tem a cara de CPF/CEP */
function exDigitosOcr(s){ return String(s).replace(/[OoQD]/g, '0').replace(/[Il|!]/g, '1').replace(/[Ss]/g, '5').replace(/B/g, '8').replace(/[Zz]/g, '2'); }
function exCpfs(texto){
  var out = [], re = /(?<![\dA-Za-z\/])[\dOoQDIl|!SsBZz]{3}[.,\s]{0,2}[\dOoQDIl|!SsBZz]{3}[.,\s]{0,2}[\dOoQDIl|!SsBZz]{3}[\-.\s]{0,2}[\dOoQDIl|!SsBZz]{2}(?![\dA-Za-z\/]|[\-.]\d)/g, m;
  while ((m = re.exec(texto))){
    var d = exDigitosOcr(m[0]).replace(/\D/g, ''); if (d.length !== 11) continue;
    out.push({ d: d, ok: qlCpfValido(d), i: m.index, raw: m[0] });
  }
  return out;
}
var EX_ORGAOS = ['SSP', 'SESP', 'SEJUSP', 'SJS', 'SDS', 'DGPC', 'DETRAN', 'DETRAN-GO', 'IFP', 'IGP', 'ITEP', 'PC', 'PM', 'PF', 'DPF', 'CBM', 'MAER', 'MEX', 'MD', 'MRE', 'SPTC', 'SSPDS', 'SESEG', 'POLITEC'];
function exUf(s){ s = exNorm(s).replace(/[^A-Z]/g, ''); return QL_UFS.indexOf(s) >= 0 ? s : ''; }
function exLinhas(texto){ return String(texto || '').split(/\r?\n/).map(function(l){ return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean); }

/* qual é o documento: pontua palavras do próprio documento */
function exTipo(n){
  var pts = { cnh: 0, rg: 0, cpf: 0, comp: 0 };
  [[/CARTEIRA NACIONAL DE HABILITACAO|HABILITACAO|PERMISSAO PARA DIRIGIR|DETRAN|CNH/, 'cnh', 3], [/REGISTRO GERAL|CARTEIRA DE IDENTIDADE|DOCUMENTO DE IDENTIDADE|SECRETARIA DE SEGURANCA|INSTITUTO DE IDENTIFICACAO|CEDULA DE IDENTIDADE|DIRETORIA GERAL DE POLICIA|IDENTIDADE NACIONAL/, 'rg', 3],
    [/CADASTRO DE PESSOAS FISICAS|COMPROVANTE DE INSCRICAO|RECEITA FEDERAL|SITUACAO CADASTRAL/, 'cpf', 3],
    [/ENERGIA ELETRICA|UNIDADE CONSUMIDORA|KWH|FATURA|VENCIMENTO|VALOR A PAGAR|SANEAMENTO|CONSUMO|CONTA DE (LUZ|AGUA)|COMPROVANTE DE (RESIDENCIA|ENDERECO)|TOTAL A PAGAR|NOTA FISCAL|BOLETO|CLIENTE:/, 'comp', 1]].forEach(function(r){ if (r[0].test(n)) pts[r[1]] += r[2]; });
  var melhor = '', max = 0; Object.keys(pts).forEach(function(k){ if (pts[k] > max){ max = pts[k]; melhor = k; } });
  /* "DETRAN" aparece também como órgão emissor de RG: sem "habilitação" fica RG */
  if (melhor === 'cnh' && !/HABILITACAO|CNH/.test(n) && pts.rg) melhor = 'rg';
  return melhor;
}
var EX_TIPO_NOME = { cnh: 'CNH', rg: 'RG / identidade', cpf: 'CPF', comp: 'comprovante de residência' };

/* valor de um campo por rótulo: na mesma linha depois do rótulo, ou na linha seguinte (nl = linhas sem acento e em maiúsculas, mesmo tamanho de linhas) */
function exAposRotulo(linhas, nl, rot, ok){
  for (var i = 0; i < nl.length; i++){
    var m = rot.exec(nl[i]); if (!m) continue;
    var resto = linhas[i].slice(m.index + m[0].length).replace(/^[\s:\-\/.]+/, '').trim();
    var v = (resto && ok(resto)) || (linhas[i + 1] && ok(linhas[i + 1])); if (v) return v;
  }
  return '';
}
var EX_PROIBIDAS = /\b(FILIACAO|NATURALIDADE|NASCIMENTO|DATA|CPF|REGISTRO|VALIDADE|EMISSAO|EXPEDICAO|ASSINATURA|PAI|MAE|DOC|ORGAO|CATEGORIA|HABILITACAO|IDENTIDADE|NACIONALIDADE|SEXO|OBSERVACOES|REPUBLICA|FEDERATIVA|MINISTERIO|SECRETARIA|ESTADO|BRASIL)\b/;
function exCortaNome(v){
  var ps = String(v || '').replace(/[|_\[\]{}()<>*#@=+~^`"\\\/.,;:!?]/g, ' ').split(/\s+/).filter(Boolean), out = [];
  for (var i = 0; i < ps.length; i++){ if (/\d/.test(ps[i]) || EX_PROIBIDAS.test(exNorm(ps[i]))) break; out.push(ps[i]); }
  return out.join(' ');
}
function exNomeValido(v){
  v = exCortaNome(v); var s = String(v || '').replace(/[|_\[\]{}()<>*#@=+~^`"\\\/0-9.,;:!?]/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return '';
  if (EX_PROIBIDAS.test(exNorm(s))) return '';
  var ps = s.split(' ').filter(Boolean); if (ps.length < 2 || ps.length > 9) return '';
  var peq = /^(DE|DA|DO|DAS|DOS|E|D|DI|DEL|VAN|VON)$/i;
  if (ps.filter(function(p){ return !peq.test(p) && p.length >= 2; }).length < 2) return '';
  if (ps.some(function(p){ return p.length === 1 && !peq.test(p); })) return '';
  if (s !== s.toUpperCase() && s !== exNomeProprio(s) && !/^[A-ZÀ-Ý]/.test(s)) return '';
  return s.length <= 80 ? s : '';
}
function exNome(linhas, nl){
  var rot = /(?:^|\s)NOME(?: E SOBRENOME| SOCIAL| COMPLETO)?(?:\s*\/\s*NAME)?(?![A-Z])(?!\s+(?:DO|DA|DE)\s+(?:PAI|MAE))/;
  for (var i = 0; i < nl.length; i++){
    if (/FILIACAO|\bPAI\b|\bMAE\b|NOME DA MAE|NOME DO PAI/.test(nl[i]) && !/^NOME/.test(nl[i])) continue;
    var m = rot.exec(nl[i]); if (!m) continue;
    var resto = linhas[i].slice(m.index + m[0].length).replace(/^[\s:\-\/.]+/, '').trim();
    var v = exNomeValido(resto) || exNomeValido(linhas[i + 1]) || exNomeValido(linhas[i + 2]);
    if (v) return v;
  }
  /* comprovantes: "CLIENTE: NOME", "TITULAR", "PAGADOR", "CONSUMIDOR" */
  var r2 = /(?:CLIENTE|TITULAR|PAGADOR|CONSUMIDOR|SACADO|DESTINATARIO)\s*[:\-]?\s*/;
  for (var j = 0; j < nl.length; j++){
    var m2 = r2.exec(nl[j]); if (!m2) continue;
    var v2 = exNomeValido(linhas[j].slice(m2.index + m2[0].length)) || exNomeValido(linhas[j + 1]); if (v2) return v2;
  }
  return '';
}
function exRg(linhas, nl, cpfDigitos, cpfs){
  var rot = /REGISTRO GERAL|DOC(?:UMENTO)?\.? ?(?:DE )?IDENTIDADE|CARTEIRA DE IDENTIDADE|\bRG\b|\bIDENTIDADE\b|\bREGISTRO\b/;
  var num = /(?<![\d.\/])(\d{1,2}\.?\d{3}\.?\d{3}(?:[\-.]?[\dXx])?|\d{5,10}(?:[\-.]?[\dXx])?)(?![\dA-Za-z\/])/g;
  for (var i = 0; i < nl.length; i++){
    if (!rot.test(nl[i])) continue;
    var janela = [linhas[i], linhas[i + 1], linhas[i + 2]].filter(Boolean).join(' | ');
    (cpfs || []).forEach(function(c){ janela = janela.split(c.raw).join(' ## '); });   /* o CPF (mesmo mal lido) não é o RG */
    var m; num.lastIndex = 0;
    while ((m = num.exec(janela))){
      var d = m[1].replace(/\D/g, '');
      if (d.length < 5 || d === cpfDigitos || /^\d{2}[.\/]\d{2}[.\/]\d{2,4}$/.test(m[1])) continue;
      if (d.length === 11 && qlCpfValido(d)) continue;                              /* é um CPF, não um RG */
      if (d.length >= 8 && /(^|[^\d])\d{2}[\/.]\d{2}[\/.]\d{4}/.test(janela.slice(Math.max(0, m.index - 1), m.index + m[1].length + 8))) continue;   /* data */
      return m[1].replace(/\s+/g, '');
    }
  }
  return '';
}
function exOrgao(linhas, nl){
  var re = new RegExp('(?:^|[^A-Z0-9])(' + EX_ORGAOS.join('|').replace(/-/g, '\\-') + ')\\s*[\\/\\-\\s]?\\s*([A-Z]{2})?(?![A-Z0-9])');
  for (var i = 0; i < nl.length; i++){
    if (/ORGAO|EMISSOR|\bRG\b|REGISTRO|IDENTIDADE|SSP|SESP|SJS/.test(nl[i]) || /ORGAO|EMISSOR|IDENTIDADE|REGISTRO/.test(nl[i - 1] || '')){
      var m = re.exec(nl[i]); if (!m) continue;
      var uf = exUf(m[2] || ''); var o = m[1].replace(/-.*/, '');
      if (!uf){ var m3 = /(?:\/|-)\s*([A-Z]{2})\b/.exec(nl[i].slice(m.index + m[0].length - 1)); if (m3) uf = exUf(m3[1]); }
      return o + (uf ? '/' + uf : '');
    }
  }
  return '';
}
function exSexo(nl){
  for (var i = 0; i < nl.length; i++){
    var m = /\bSEXO\b(?:\s*\/\s*SEX)?\s*[:\-]?\s*([MF])\b/.exec(nl[i]) || (/\bSEXO\b/.test(nl[i]) && nl[i + 1] ? /^\s*([MF])\s*$/.exec(nl[i + 1]) : null);
    if (m) return m[1];
  }
  return '';
}
function exNacionalidade(nl){
  for (var i = 0; i < nl.length; i++){
    if (!/NACIONALIDADE/.test(nl[i])) continue;
    var t = nl[i].replace(/.*NACIONALIDADE(?:\s*\/\s*NATIONALITY)?/, '') + ' ' + (nl[i + 1] || '');
    var m = /\b(BRASILEIR[OA]|[A-Z]{4,}(?:EIR[OA]|ANO|ANA|ENSE|ES|ESA|ENHO|ENHA))\b/.exec(t.replace(/\s+/g, ' '));
    if (m) return m[1];
  }
  return '';
}
function exCep(texto, nl){
  var re = /(?<![\d\/])([\dOoIl|]{2})[.\s]?([\dOoIl|]{3})\s?[\-.]?\s?([\dOoIl|]{3})(?![\d\/])/g, m, achados = [];
  var t = String(texto);
  while ((m = re.exec(t))){
    var d = exDigitosOcr(m[1] + m[2] + m[3]); if (!/^\d{8}$/.test(d)) continue;
    var perto = exNorm(t.slice(Math.max(0, m.index - 12), m.index)).indexOf('CEP') >= 0;
    var ehData = /\d{2}\/\d{2}\/\d{4}/.test(t.slice(Math.max(0, m.index - 3), m.index + m[0].length + 6));
    if (ehData) continue;
    achados.push({ d: d, rot: perto, i: m.index });
  }
  var a = achados.filter(function(x){ return x.rot; })[0];
  if (!a){ var f = /(?<![\d\/.])(\d{2})\.?(\d{3})-(\d{3})(?![\d\/])/.exec(t); if (f) return f[1] + f[2] + f[3]; }   /* sem a palavra CEP: só no formato 00000-000 */
  return a ? a.d : '';
}
/* rua/avenida/fazenda e número: "RUA DAS FLORES, 123", "AV. BRASIL N° 45", "FAZENDA SAO JOSE S/N" */
var EX_VIA = '(?:RUA|R\\.|AV\\.?|AVENIDA|ALAMEDA|AL\\.|TRAVESSA|TV\\.|PRACA|RODOVIA|ROD\\.|ESTRADA|FAZENDA|FAZ\\.|CHACARA|SITIO|LOTEAMENTO|BECO)';
function exVia(linhas){
  var re = new RegExp('(?:^|[^A-Za-z])(' + EX_VIA + '\\s+[A-Za-z0-9][A-Za-z0-9 .\'\u00ba\u00aa\u00b0\\-]{2,60}?)\\s*(?:,|\\s-)?\\s*(?:[Nn][\u00ba\u00b0o.]*\\s*)?(\\d{1,5}|[Ss]\\/?[Nn])\\b', 'i');
  for (var i = 0; i < linhas.length; i++){
    var sem = exSemAcento(linhas[i]), m = re.exec(sem); if (!m) continue;
    var ini = m.index + m[0].indexOf(m[1]), logr = linhas[i].substr(ini, m[1].length).replace(/\s+/g, ' ').replace(/[,\-\s]+$/, '');
    var resto = linhas[i].slice(ini + m[0].length - (m[0].indexOf(m[1])) ).replace(/^[\s,]*/, ''), mb = /^[\-,]\s*([A-Za-z\u00c0-\u00ff][A-Za-z\u00c0-\u00ff ]{2,40})$/.exec(resto);
    return { logradouro: logr, numero: /^s\/?n$/i.test(m[2]) ? 's/n' : m[2], bairro: mb ? mb[1].trim() : '' };
  }
  return null;
}
function exBairro(linhas, nl){ return exAposRotulo(linhas, nl, /\b(?:BAIRRO|SETOR|DISTRITO)\b/, function(v){ v = String(v).replace(/[^A-Za-zÀ-ÿ0-9 .'\-]/g, ' ').replace(/\s+/g, ' ').trim(); return /^[A-Za-zÀ-ÿ]/.test(v) && v.length >= 3 && v.length <= 50 && !/\b(CEP|CIDADE|MUNICIPIO|CPF|CNPJ)\b/.test(exNorm(v)) ? v : ''; }); }
/* "GOIANIA - GO" / "MORRINHOS/GO", de preferência na linha do CEP */
function exCidadeUf(linhas, nl, cep){
  var re = /([A-Z][A-Z ']{2,40}?)\s*[\-\/,]\s*([A-Z]{2})\b/;
  var alvo = [];
  for (var i = 0; i < nl.length; i++){ if (/CEP/.test(nl[i]) || (cep && nl[i].replace(/\D/g, '').indexOf(cep) >= 0)) alvo.push(i); }
  var cand = alvo.concat(nl.map(function(_, i){ return i; }));
  for (var k = 0; k < cand.length; k++){
    var i2 = cand[k], m = re.exec(nl[i2].replace(/CEP[:\s]*[\d.\-]+/, '').replace(/\d/g, '').replace(/\s+/g, ' ').trim()); if (!m) continue;
    var uf = exUf(m[2]); if (!uf) continue;
    var cid = m[1].trim(); if (/\b(RUA|AV|AVENIDA|BAIRRO|CEP|CPF|CNPJ|SSP|DETRAN|SESP|PC)\b/.test(cid) || cid.length < 3) continue;
    return { cidade: exNomeProprio(cid), uf: uf };
  }
  return null;
}
/* Devolve { tipo, tipoNome, campos: [{ k, rot, v, sel, obs }], cpfs: [...] }.  ctx: { sexo } (sexo já conhecido da ficha, para escolher brasileiro/brasileira) */
function exAnalisar(texto, ctx){
  texto = String(texto || ''); ctx = ctx || {};
  var linhas = exLinhas(texto), nl = linhas.map(exNorm), n = exNorm(texto), tipo = exTipo(n), campos = [], ja = {};
  function add(k, rot, v, sel, obs){ if (v === '' || v == null || ja[k]) return; ja[k] = 1; campos.push({ k: k, rot: rot, v: v, sel: sel, obs: obs || '' }); }
  var cpfs = exCpfs(texto), validos = cpfs.filter(function(c){ return c.ok; }), cpf = null;
  var distintos = validos.filter(function(c, i){ return validos.findIndex(function(o){ return o.d === c.d; }) === i; });
  if (distintos.length){
    var perto = distintos.filter(function(c){ return /CPF/.test(exNorm(texto.slice(Math.max(0, c.i - 20), c.i))); })[0];
    cpf = perto || distintos[0];
  }
  var nome = exNome(linhas, nl);
  add('nome', 'Nome', nome ? exNomeProprio(nome) : '', 'lido', 'conferir a grafia');
  if (cpf) add('cpf', 'CPF', qlCpfMascara(cpf.d), 'provado', distintos.length > 1 ? 'há ' + distintos.length + ' CPFs no documento; este fica junto da palavra CPF' : 'dígitos verificadores conferem');
  else if (cpfs.length) add('cpf', 'CPF', qlCpfMascara(cpfs[0].d), 'incerto', 'os dígitos verificadores não conferem; provável erro de leitura');
  var rg = tipo === 'comp' ? '' : exRg(linhas, nl, cpf ? cpf.d : '', cpfs);
  add('rg', 'RG (número)', rg, 'lido', 'não existe conta para provar o RG: confira com o documento');
  var org = tipo === 'comp' || tipo === 'cpf' ? '' : exOrgao(linhas, nl);
  if (rg) add('rgOrgao', 'Órgão emissor', org, 'lido', '');
  var sexo = tipo === 'rg' ? exSexo(nl) : '';
  add('sexo', 'Sexo', sexo, 'lido', 'só entra quando o documento traz o campo');
  var nac = exNacionalidade(nl);
  if (nac){
    var sx = sexo || ctx.sexo || '';
    if (/^BRASILEIR/.test(nac)){ if (sx) add('nacionalidade', 'Nacionalidade', qlNacionalidadePadrao(sx), 'lido', ''); }
    else add('nacionalidade', 'Nacionalidade', nac.toLowerCase(), 'incerto', 'conferir');
  }
  var cep = tipo === 'cnh' || tipo === 'cpf' ? '' : exCep(texto, nl);
  if (cep) add('cep', 'CEP', qlCepMascara(cep), 'lido', 'será conferido na base dos Correios');
  if (cep || tipo === 'comp'){
    var via = exVia(linhas);
    if (via){ add('logradouro', 'Rua, avenida ou fazenda', via.logradouro === via.logradouro.toUpperCase() ? exNomeProprio(via.logradouro) : via.logradouro, 'lido', ''); add('numero', 'Número', via.numero, 'lido', ''); }
    var bai = exBairro(linhas, nl) || (via && via.bairro) || ''; if (bai && bai === bai.toUpperCase()) bai = exNomeProprio(bai); add('bairro', 'Bairro ou setor', bai, 'lido', '');
    var cu = exCidadeUf(linhas, nl, cep); if (cu){ add('cidade', 'Cidade', cu.cidade, 'lido', ''); add('uf', 'UF', cu.uf, 'lido', ''); }
  }
  return { tipo: tipo, tipoNome: EX_TIPO_NOME[tipo] || '', campos: campos, cpfs: distintos.length };
}
/* Aplica os campos marcados sobre o cliente.qual atual. marcados: { k: valor }. Devolve o novo qual (cópia). Campos vazios no cliente entram; preenchidos só se marcados (o chamador decide quais marcar). */
function exAplicarQual(qual, marcados){
  var q = Object.assign({}, qual || {});
  Object.keys(marcados || {}).forEach(function(k){
    if (['sexo', 'nacionalidade', 'cpf', 'rg', 'rgOrgao', 'cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'].indexOf(k) < 0) return;
    var v = marcados[k]; if (v == null || v === '') return;
    q[k] = v;
  });
  if (q.nacionalidade && !q.sexo) { /* mantém como está */ }
  return typeof qlLimpar === 'function' ? qlLimpar(q) : q;
}
