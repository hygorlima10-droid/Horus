/* Qualificação do cliente para procurações, declarações e contratos (parte pura, sem tela: testada em Node).
   Os dados ficam em cliente.qual = { sexo, nacionalidade, estadoCivil, profissao, cpf, rg, rgOrgao, cep, logradouro, numero, complemento, bairro, cidade, uf }.
   O sexo é uma escolha de quem cadastra (nunca é deduzido do nome): serve só para concordar o texto (brasileiro/brasileira, casado/casada, portador/portadora). */
var QL_ESTADOS = [
  ['solteiro', 'solteiro', 'solteira'], ['casado', 'casado', 'casada'], ['uniao', 'em união estável', 'em união estável'],
  ['divorciado', 'divorciado', 'divorciada'], ['separado', 'separado judicialmente', 'separada judicialmente'], ['viuvo', 'viúvo', 'viúva']
];
var QL_UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
var QL_ORGAOS = ['SSP', 'DGPC', 'PC', 'SJS', 'IFP', 'CNH', 'OAB', 'MD', 'MAER', 'MEX'];

function qlDigitos(s){ return String(s == null ? '' : s).replace(/\D/g, ''); }
function qlCpfValido(s){
  var d = qlDigitos(s); if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (var t = 9; t < 11; t++){ var soma = 0; for (var i = 0; i < t; i++) soma += Number(d[i]) * (t + 1 - i); var dv = (soma * 10) % 11; if (dv === 10) dv = 0; if (dv !== Number(d[t])) return false; }
  return true;
}
function qlCpfMascara(s){ var d = qlDigitos(s).slice(0, 11); return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2'); }
function qlCepMascara(s){ var d = qlDigitos(s).slice(0, 8); return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/\.(\d{3})(\d)/, '.$1-$2'); }
function qlSexo(q){ return q && (q.sexo === 'F' || q.sexo === 'M') ? q.sexo : ''; }
/* a palavra concordada: ql('F', 'brasileiro', 'brasileira') */
function qlGen(sexo, m, f){ return sexo === 'F' ? f : m; }
function qlNacionalidadePadrao(sexo){ return sexo === 'F' ? 'brasileira' : (sexo === 'M' ? 'brasileiro' : ''); }
function qlEstadoCivilTexto(q){
  var sx = qlSexo(q); var e = QL_ESTADOS.filter(function(x){ return x[0] === (q && q.estadoCivil); })[0];
  return e ? (sx === 'F' ? e[2] : e[1]) : '';
}
function qlTitulo(s){ return String(s || '').trim().replace(/\s+/g, ' '); }
/* "Rua Exemplo, n.º 100, Qd. 1, Centro, Cidade-GO, CEP: 00.000-000" (mesmo formato das minutas) */
function qlEnderecoLinha(q){
  q = q || {}; var p = [];
  if (qlTitulo(q.logradouro)) p.push(qlTitulo(q.logradouro));
  if (qlTitulo(q.numero)) p.push(/^s\/?n/i.test(qlTitulo(q.numero)) ? 's/n.º' : 'n.º ' + qlTitulo(q.numero));
  if (qlTitulo(q.complemento)) p.push(qlTitulo(q.complemento));
  if (qlTitulo(q.bairro)) p.push(qlTitulo(q.bairro));
  var cid = qlTitulo(q.cidade), uf = qlTitulo(q.uf).toUpperCase();
  if (cid) p.push(cid + (uf ? '-' + uf : '')); else if (uf) p.push(uf);
  if (qlDigitos(q.cep).length === 8) p.push('CEP: ' + qlCepMascara(q.cep));
  return p.join(', ');
}
function qlRgTexto(q){ q = q || {}; var n = qlTitulo(q.rg), o = qlTitulo(q.rgOrgao).toUpperCase().replace(/\s*\/\s*/, '/'); return n ? (o ? n + ' ' + o : n) : ''; }
/* o que falta para a procuração/contrato sair completa */
function qlFaltando(c){
  if (qlEhPJ(c)) return qlPJFaltando(c);
  var q = (c && c.qual) || {}, f = [];
  if (!qlSexo(q)) f.push('sexo');
  if (!qlTitulo(q.nacionalidade)) f.push('nacionalidade');
  if (!qlCpfValido(q.cpf)) f.push('CPF');
  if (!qlTitulo(q.logradouro) || !qlTitulo(q.cidade) || qlDigitos(q.cep).length !== 8) f.push('endereço completo');
  return f;
}
/* o formato que o motor de minutas espera (docs/poc-minutas): { nome, nacionalidade, estadoCivil, profissao, sexo, rg, cpf } e o endereço em uma linha */
function qlParaMinuta(c, idx){   // idx: quais representantes assinam (só para pessoa jurídica)
  if (qlEhPJ(c)) return qlPJParaMinuta(c, idx);
  var q = (c && c.qual) || {};
  return { pessoa: { nome: qlTitulo(c && c.nome), nacionalidade: qlTitulo(q.nacionalidade), estadoCivil: qlEstadoCivilTexto(q), profissao: qlTitulo(q.profissao), sexo: qlSexo(q), rg: qlRgTexto(q), cpf: qlCpfMascara(q.cpf) }, endereco: qlEnderecoLinha(q), faltando: qlFaltando(c) };
}
/* lê o que veio do campo de texto livre e devolve só o que vale guardar (sem lixo): usado ao salvar a ficha */
function qlLimpar(q){
  q = q || {}; var o = {};
  o.sexo = qlSexo(q); o.nacionalidade = qlTitulo(q.nacionalidade); o.estadoCivil = QL_ESTADOS.some(function(x){ return x[0] === q.estadoCivil; }) ? q.estadoCivil : '';
  o.profissao = qlTitulo(q.profissao); o.cpf = qlDigitos(q.cpf).length ? qlCpfMascara(q.cpf) : ''; o.rg = qlTitulo(q.rg); o.rgOrgao = qlTitulo(q.rgOrgao).toUpperCase();
  o.cep = qlDigitos(q.cep).length ? qlCepMascara(q.cep) : ''; o.logradouro = qlTitulo(q.logradouro); o.numero = qlTitulo(q.numero); o.complemento = qlTitulo(q.complemento);
  o.bairro = qlTitulo(q.bairro); o.cidade = qlTitulo(q.cidade); o.uf = QL_UFS.indexOf(qlTitulo(q.uf).toUpperCase()) >= 0 ? qlTitulo(q.uf).toUpperCase() : '';
  return o;
}

/* ---------- advogados e escritório (coleção `escritorio`: documento "firma" e um "adv-<número>-<UF>" por advogado) ---------- */
function qlOabNum(n){ return qlDigitos(n).replace(/^0+/, ''); }
function qlOabPontos(n){ var d = qlOabNum(n); return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }   /* 60456 → 60.456 (como nas minutas) */
function qlAdvDocId(numero, uf){ return 'adv-' + qlOabNum(numero) + '-' + String(uf || '').toUpperCase().slice(0, 2); }
function qlCnpjValido(s){
  var d = qlDigitos(s); if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  for (var t = 12; t < 14; t++){ var soma = 0, peso = t - 7; for (var i = 0; i < t; i++){ soma += Number(d[i]) * peso--; if (peso < 2) peso = 9; } var dv = soma % 11 < 2 ? 0 : 11 - soma % 11; if (dv !== Number(d[t])) return false; }
  return true;
}
function qlCnpjMascara(s){ var d = qlDigitos(s).slice(0, 14); return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2'); }
/* o perfil do advogado: o endereço profissional vem do escritório quando não for próprio */
function qlAdvEndereco(adv, firma){ var e = qlEnderecoLinha((adv && adv.end) || {}); return (adv && adv.usaEnderecoDoEscritorio === false && e) ? e : qlEnderecoLinha((firma && firma.end) || {}) || e; }
function qlAdvFaltando(adv, firma){
  adv = adv || {}; var f = [];
  if (!qlTitulo(adv.nome)) f.push('nome');
  if (!qlSexo(adv)) f.push('sexo');
  if (!qlTitulo(adv.nacionalidade)) f.push('nacionalidade');
  if (!qlEstadoCivilTexto(adv)) f.push('estado civil');
  if (!qlOabNum(adv.oab && adv.oab.numero) || !String((adv.oab && adv.oab.uf) || '').trim()) f.push('OAB');
  if (!qlAdvEndereco(adv, firma)) f.push('endereço profissional');
  if (adv.sociedade && (qlTitulo(adv.sociedade.nome) || qlDigitos(adv.sociedade.cnpj)) && !qlCnpjValido(adv.sociedade.cnpj)) f.push('CNPJ da sociedade');
  if (!adv.assinatura) f.push('assinatura');
  return f;
}
/* no formato do motor de minutas (docs/poc-minutas/exemplos: "outorgados"): a assinatura vai à parte (imagem) */
function qlAdvParaMinuta(adv, firma){
  adv = adv || {}; var soc = adv.sociedade || {}, end = qlAdvEndereco(adv, firma);
  var o = { nome: qlTitulo(adv.nome), nacionalidade: qlTitulo(adv.nacionalidade), estadoCivil: qlEstadoCivilTexto(adv), sexo: qlSexo(adv), oab: { uf: String((adv.oab && adv.oab.uf) || '').toUpperCase(), numero: qlOabPontos(adv.oab && adv.oab.numero) }, escritorio: end };
  if (qlTitulo(soc.nome)) o.sociedade = { nome: qlTitulo(soc.nome), cnpj: qlCnpjMascara(soc.cnpj), sede: qlEnderecoLinha(soc.end || {}) || end };
  return { advogado: o, assinatura: adv.assinatura || '', whatsapp: qlTitulo(adv.whatsapp), faltando: qlAdvFaltando(adv, firma) };
}
/* limpa o que veio do formulário do advogado */
function qlAdvLimpar(a){
  a = a || {}; var q = qlLimpar({ sexo: a.sexo, nacionalidade: a.nacionalidade, estadoCivil: a.estadoCivil }), soc = a.sociedade || {};
  var o = { tipo: 'advogado', nome: qlTitulo(a.nome), sexo: q.sexo, nacionalidade: q.nacionalidade, estadoCivil: q.estadoCivil, oab: { numero: qlOabNum(a.oab && a.oab.numero), uf: String((a.oab && a.oab.uf) || '').toUpperCase().slice(0, 2) },
    whatsapp: qlTitulo(a.whatsapp), email: qlTitulo(a.email), usaEnderecoDoEscritorio: a.usaEnderecoDoEscritorio !== false, end: qlLimpar(a.end || {}), assinatura: typeof a.assinatura === 'string' && a.assinatura.indexOf('data:image/png;base64,') === 0 ? a.assinatura : '' };
  var end = qlLimpar(a.end || {}); o.end = { cep: end.cep, logradouro: end.logradouro, numero: end.numero, complemento: end.complemento, bairro: end.bairro, cidade: end.cidade, uf: end.uf };
  if (qlTitulo(soc.nome) || qlDigitos(soc.cnpj)){ var se = qlLimpar(soc.end || {}); o.sociedade = { nome: qlTitulo(soc.nome), cnpj: qlDigitos(soc.cnpj) ? qlCnpjMascara(soc.cnpj) : '', end: { cep: se.cep, logradouro: se.logradouro, numero: se.numero, complemento: se.complemento, bairro: se.bairro, cidade: se.cidade, uf: se.uf } }; }
  return o;
}
function qlFirmaLimpar(f){
  f = f || {}; var e = qlLimpar(f.end || {});
  return { tipo: 'firma', nome: qlTitulo(f.nome), telefone: qlTitulo(f.telefone), whatsapp: qlTitulo(f.whatsapp), email: qlTitulo(f.email), site: qlTitulo(f.site), local: qlTitulo(f.local), rodape: qlTitulo(f.rodape).slice(0, 300), end: { cep: e.cep, logradouro: e.logradouro, numero: e.numero, complemento: e.complemento, bairro: e.bairro, cidade: e.cidade, uf: e.uf } };
}

/* ---------- montar os dados de uma minuta (o que a tela "Gerar minuta" envia a /api/minutas/pdf) ---------- */
var QL_MODELOS = [
  { id: 'procuracao', t: 'Procuração', s: 'poderes gerais (ad judicia et extra)', pessoas: 'outorgantes', max: 4 },
  { id: 'vistas', t: 'Procuração para vistas', s: 'poderes limitados a ver os autos', pessoas: 'outorgantes', max: 4 },
  { id: 'declaracao', t: 'Declaração de hipossuficiência', s: 'gratuidade da justiça', pessoas: 'declarante', max: 1 },
  { id: 'contrato', t: 'Contrato de honorários', s: 'prestação de serviços de advocacia', pessoas: 'contratantes', max: 4 },
  { id: 'recibo', t: 'Recibo de honorários', s: 'quitação de um pagamento recebido', pessoas: 'pagadores', max: 4, leve: true },
  { id: 'substabelecimento', t: 'Substabelecimento', s: 'com ou sem reserva de poderes', pessoas: 'cliente', max: 1, leve: true },
  { id: 'residencia', t: 'Declaração de residência', s: 'Lei 7.115/83 (pessoa física)', pessoas: 'declarante', max: 1 },
  { id: 'notificacao', t: 'Notificação extrajudicial', s: 'aviso simples com prazo', pessoas: 'notificantes', max: 4, leve: true },
  { id: 'acordo', t: 'Termo de acordo', s: 'acordo judicial para homologação', pessoas: 'partes', max: 4, leve: true }
];
/* documentos simples (recibo, substabelecimento, notificação): a parte só precisa de nome, sexo e CPF (ou CNPJ), sem a qualificação completa */
function qlFaltandoLeve(c){
  var f = [];
  if (qlEhPJ(c)){ if (!qlCnpjValido((c.pj || {}).cnpj)) f.push('CNPJ'); return f; }
  var q = (c && c.qual) || {};
  if (!qlSexo(q)) f.push('sexo'); if (!qlCpfValido(q.cpf)) f.push('CPF');
  return f;
}
function qlParaLeve(c){
  if (qlEhPJ(c)){ var p = c.pj || {}; return { pessoa: { tipo: 'pj', nome: qlTitulo(c.nome), cnpj: qlCnpjMascara(p.cnpj), sexo: p.genero === 'M' ? 'M' : 'F' }, faltando: qlFaltandoLeve(c) }; }
  var q = (c && c.qual) || {};
  return { pessoa: { nome: qlTitulo(c && c.nome), cpf: qlCpfMascara(q.cpf), sexo: qlSexo(q) }, faltando: qlFaltandoLeve(c) };
}
function qlPrimeiroNome(n){ return qlTitulo(n).split(' ')[0] || ''; }
function qlDinheiro(v){ var s = String(v == null ? '' : v).trim(); if (!s) return NaN; if (/,/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, ''); var n = Number(s.replace(/[^\d.\-]/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : NaN; }
/* ent: { principal, outros: [cliente], advogados: [perfil], titular: perfil, firma, form: { data, local, endereco, especial, autos, acao, objetoResumo, foro, total, parcelas, primeiroVencimento, pagamento, chavePix } }
   Devolve { dados, faltando: [texto…] }: "faltando" impede de gerar (a tela mostra); o servidor confere tudo de novo. */
function qlMontarMinuta(modelo, ent){
  var f = ent.form || {}, firma = ent.firma || {}, faltando = [], pessoas = [], c, k, m;
  var lista = [ent.principal].concat(ent.outros || []).filter(Boolean), mod = QL_MODELOS.filter(function(x){ return x.id === modelo; })[0];
  if (!mod) return { dados: null, faltando: ['modelo'] };
  lista = lista.slice(0, mod.max);
  lista.forEach(function(cl){
    var idx = (ent.assinam || {})[cl.id], r = mod.leve ? qlParaLeve(cl) : qlParaMinuta(cl, idx); pessoas.push(r.pessoa);
    if (mod.id === 'acordo'){ var fa0 = typeof acPessoaFaltando === 'function' ? acPessoaFaltando(cl) : []; if (fa0.length) faltando.push(qlTitulo(cl.nome) + ': ' + fa0.join(', ')); }   /* termo de acordo: nome e sexo bastam */
    else if (!mod.leve && qlEhPJ(cl) && Array.isArray(idx) && !idx.length) faltando.push(qlTitulo(cl.nome) + ': escolha quem assina pela empresa');
    else if (r.faltando.length) faltando.push(qlTitulo(cl.nome) + ': ' + r.faltando.join(', '));
  });
  var primeiraPF = lista.filter(function(cl){ return !qlEhPJ(cl); })[0];   // o endereço de residência só vale para pessoa física (a pessoa jurídica tem a sede)
  var endereco = qlTitulo(f.endereco) || (primeiraPF ? qlEnderecoLinha(primeiraPF.qual || {}) : '');
  if (primeiraPF && !endereco && !mod.leve) faltando.push('endereço do cliente');
  var local = qlTitulo(f.local) || qlTitulo(firma.local); if (!local) faltando.push('cidade da assinatura');
  var data = f.data; if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) faltando.push('data');
  var d = { data: data, local: local, endereco: endereco };
  var advs = (ent.advogados || []).map(function(a){ return qlAdvParaMinuta(a, firma); });
  advs.forEach(function(a, i){ var fa = a.faltando.filter(function(x){ return x !== 'assinatura'; }); if (fa.length) faltando.push(qlTitulo(a.advogado.nome || 'advogado') + ': ' + fa.join(', ')); });
  if (modelo === 'acordo') return qlMontarAcordo(f, pessoas, advs, d, faltando);   /* cliente/acordo-ficha.js */
  if (modelo === 'declaracao'){ d.declarante = pessoas[0]; return { dados: d, faltando: faltando }; }
  if (modelo === 'residencia'){
    if (lista[0] && qlEhPJ(lista[0])) faltando.push('a declaração de residência é só para pessoa física');
    d.declarante = pessoas[0]; d.comprovanteDe = qlTitulo(f.comprovanteDe); return { dados: d, faltando: faltando };
  }
  if (modelo === 'recibo'){
    d.pagadores = pessoas;
    var tit0 = ent.titular ? qlAdvParaMinuta(ent.titular, firma) : null;
    if (!tit0) faltando.push('advogado que recebe'); else { d.advogado = tit0.advogado; }
    var vl = qlDinheiro(f.valor); if (!(vl > 0)) faltando.push('valor recebido'); d.valor = vl;
    d.forma = f.forma || 'pix'; d.referencia = qlTitulo(f.referencia); if (!d.referencia) faltando.push('a que se refere o pagamento');
    if (f.dataPagamento) d.dataPagamento = f.dataPagamento;
    return { dados: d, faltando: faltando };
  }
  if (modelo === 'substabelecimento'){
    d.cliente = pessoas[0]; d.reserva = f.reserva === 'sem' ? 'sem' : 'com'; d.autos = qlTitulo(f.autos); d.observacao = qlTitulo(f.observacao);
    d.substabelecentes = advs.map(function(a){ return a.advogado; }); if (!d.substabelecentes.length) faltando.push('escolha quem substabelece');
    var subs = (ent.subs || []).map(function(a){ return qlAdvParaMinuta(a, firma); });
    subs.forEach(function(a){ var fa = a.faltando.filter(function(x){ return x !== 'assinatura'; }); if (fa.length) faltando.push(qlTitulo(a.advogado.nome || 'substabelecido') + ': ' + fa.join(', ')); });
    d.substabelecidos = subs.map(function(a){ return a.advogado; });
    if (f.extNome || f.extOabNumero){   /* advogado de fora do escritório: digitado aqui */
      var ex = { nome: qlTitulo(f.extNome), nacionalidade: qlTitulo(f.extNac) || qlNacionalidadePadrao(f.extSexo), estadoCivil: qlTitulo(f.extEC), sexo: f.extSexo === 'F' ? 'F' : (f.extSexo === 'M' ? 'M' : ''), oab: { numero: qlOabNum(f.extOabNumero), uf: qlTitulo(f.extOabUf).toUpperCase() }, escritorio: qlTitulo(f.extEnd) };
      var fx = []; if (!ex.nome) fx.push('nome'); if (!ex.sexo) fx.push('sexo'); if (!ex.estadoCivil) fx.push('estado civil'); if (!ex.oab.numero || ex.oab.uf.length !== 2) fx.push('OAB'); if (!ex.escritorio) fx.push('endereço profissional');
      if (fx.length) faltando.push('advogado substabelecido de fora: ' + fx.join(', ')); else d.substabelecidos.push(ex);
    }
    if (!d.substabelecidos.length && !faltando.some(function(x){ return /substabelecido de fora/.test(x); })) faltando.push('escolha ou informe quem recebe o substabelecimento');
    return { dados: d, faltando: faltando };
  }
  if (modelo === 'notificacao'){
    d.notificantes = pessoas; d.advogados = advs.map(function(a){ return a.advogado; }); if (!d.advogados.length) faltando.push('escolha ao menos um advogado');
    d.notificado = { nome: qlTitulo(f.notNome), documento: qlTitulo(f.notDoc), endereco: qlTitulo(f.notEnd), sexo: f.notSexo === 'F' ? 'F' : 'M' };
    if (!d.notificado.nome) faltando.push('nome do notificado'); if (!d.notificado.endereco) faltando.push('endereço do notificado');
    d.assunto = qlTitulo(f.assunto); if (!d.assunto) faltando.push('assunto');
    d.fatos = String(f.fatos || '').trim(); if (!d.fatos) faltando.push('fatos'); else if (d.fatos.length > 1900) faltando.push('fatos (máximo de 1.900 letras)');
    d.exigencia = String(f.exigencia || '').trim(); if (!d.exigencia) faltando.push('o que o notificado deve fazer'); else if (d.exigencia.length > 900) faltando.push('o que deve fazer (máximo de 900 letras)');
    var pz = parseInt(f.prazo, 10); if (!(pz >= 1 && pz <= 90)) faltando.push('prazo (1 a 90 dias)'); d.prazo = pz;
    d.consequencia = String(f.consequencia || '').trim(); d.via = qlTitulo(f.via);
    return { dados: d, faltando: faltando };
  }
  if (modelo === 'procuracao' || modelo === 'vistas'){
    d.outorgantes = pessoas; d.outorgados = advs.map(function(a){ return a.advogado; });
    if (!d.outorgados.length) faltando.push('escolha ao menos um advogado');
    if (modelo === 'procuracao'){ d.especial = qlTitulo(f.especial); d.objeto = qlTitulo(f.acao); }
    else { d.autos = qlTitulo(f.autos); if (!d.autos) faltando.push('número dos autos'); }
    return { dados: d, faltando: faltando };
  }
  /* contrato */
  d.contratantes = pessoas; d.foro = qlTitulo(f.foro) || local; d.acao = qlTitulo(f.acao); d.objetoResumo = qlTitulo(f.objetoResumo); d.pagamento = f.pagamento;
  if (!d.acao) faltando.push('ação'); if (!d.objetoResumo) faltando.push('resumo do objeto');
  var tits = (ent.titulares && ent.titulares.length ? ent.titulares : (ent.titular ? [ent.titular] : []));   /* um ou mais advogados contratados, cada um com a sua sociedade */
  if (!tits.length) faltando.push('advogado titular');
  else {
    d.contratados = tits.map(function(a){
      var x = qlAdvParaMinuta(a, firma), t = x.advogado, nm = qlTitulo(t.nome || 'advogado');
      var fa = x.faltando.filter(function(y){ return y !== 'assinatura'; }); if (fa.length) faltando.push(nm + ': ' + fa.join(', '));
      if (!t.sociedade) faltando.push('sociedade do titular ' + nm + ' (nome e CNPJ no cadastro do advogado)');
      return { titular: { nome: t.nome, nacionalidade: t.nacionalidade, estadoCivil: t.estadoCivil, sexo: t.sexo, oab: t.oab, escritorio: t.escritorio }, sociedade: t.sociedade || null, assinaturaDe: qlOabNum(t.oab.numero) + '-' + t.oab.uf };
    });
    if (tits.length > 1 && f.pagamento === 'pix'){ var px = parseInt(f.pixTitular, 10); d.pixTitular = px >= 0 && px < tits.length ? px : 0; }
  }
  /* honorários: valor fixo em parcelas (boleto, Pix ou cartão) e/ou êxito (a CONTRATADA recebe e destaca; sem boleto, Pix ou cartão) */
  var modal = f.modalidade || 'fixo', fixo = modal === 'fixo' || modal === 'fixo_exito';
  var pct = parseFloat(String(f.percentual == null ? '' : f.percentual).replace(',', '.'));
  var hon = { modalidade: modal };
  if (f.bloqueioHon === 'sem_honorarios') faltando.push('honorários (este caso está marcado “Sem honorários”: não há contrato a gerar)');
  else if (f.bloqueioHon === 'aguardando_murilo') faltando.push('honorários (ainda a confirmar com o Murilo)');
  if (fixo){
    var total = qlDinheiro(f.total), parc = parseInt(f.parcelas, 10);
    if (!(total > 0)) faltando.push(modal === 'fixo_exito' ? 'valor dos honorários fixos' : 'valor dos honorários'); if (!(parc >= 1 && parc <= 120)) faltando.push('número de parcelas'); if (!/^\d{4}-\d{2}-\d{2}$/.test(f.primeiroVencimento || '')) faltando.push('primeiro vencimento');
    hon.total = total; hon.parcelas = parc; hon.primeiroVencimento = f.primeiroVencimento;
    if (['boleto', 'pix', 'cartao'].indexOf(f.pagamento) < 0) faltando.push('forma de pagamento');
    if (f.pagamento === 'pix'){ d.chavePix = qlTitulo(f.chavePix); if (!d.chavePix) faltando.push('chave Pix'); }
  }
  if (modal === 'fixo_exito' || modal === 'exito'){ if (!(pct > 0 && pct <= 100)) faltando.push('percentual de êxito (entre 0 e 100)'); hon.percentual = pct; }
  if (modal === 'fixo_no_exito'){ var ve = qlDinheiro(f.valorExito); if (!(ve > 0)) faltando.push('valor dos honorários de êxito'); hon.valorExito = ve; }
  if (modal === 'desfecho'){
    var cen = function(t, v, rot){ var tp = t === 'fixo' ? 'fixo' : 'pct', n = tp === 'fixo' ? qlDinheiro(v) : parseFloat(String(v == null ? '' : v).replace(',', '.')); if (!(n > 0) || (tp === 'pct' && n > 100)) faltando.push(rot); return { tipo: tp, valor: n }; };
    hon.desfecho = { acordo: cen(f.dAcordoTipo, f.dAcordoValor, 'o que se paga se houver acordo'), acao: cen(f.dAcaoTipo, f.dAcaoValor, 'o que se paga se a ação prosseguir') };
  }
  d.honorarios = hon;
  var wz = qlTitulo(firma.whatsapp) || qlTitulo(firma.telefone), em = qlTitulo(firma.email);
  if (!wz || !em) faltando.push('WhatsApp e e-mail do escritório (Configurações › Advogados e escritório)');
  var cont = (ent.advogados && ent.advogados.length ? ent.advogados : (ent.titular ? [ent.titular] : [])).filter(function(a){ return qlTitulo(a.whatsapp); });
  d.canais = { geral: { telefone: wz, email: em }, advogados: cont.map(function(a){ return { tratamento: qlSexo(a) === 'F' ? 'Dra.' : 'Dr.', nome: qlPrimeiroNome(a.nome), whatsapp: qlTitulo(a.whatsapp) }; }) };
  return { dados: d, faltando: faltando };
}

/* ---------- rodapé do papel timbrado (a mesma regra de src/minutas/rodape.js; um teste confere que dão o mesmo texto) ---------- */
function qlRodapeEndereco(end){
  end = end || {}; var p = [];
  if (qlTitulo(end.logradouro)) p.push(qlTitulo(end.logradouro));
  if (qlTitulo(end.numero)) p.push(/^s\/?n/i.test(qlTitulo(end.numero)) ? 's/n.º' : 'n.º ' + qlTitulo(end.numero));
  if (qlTitulo(end.complemento)) p.push(qlTitulo(end.complemento));
  if (qlTitulo(end.bairro)) p.push(qlTitulo(end.bairro));
  var cid = qlTitulo(end.cidade), uf = qlTitulo(end.uf).toUpperCase();
  if (cid) p.push(cid + (uf ? '/' + uf : '')); else if (uf) p.push(uf);
  if (qlDigitos(end.cep).length === 8) p.push('CEP: ' + qlCepMascara(end.cep));
  return p.join(', ');
}
function qlRodapeTexto(f){
  f = f || {}; var livre = qlTitulo(f.rodape);
  var itens = [qlRodapeEndereco(f.end), qlTitulo(f.telefone), qlTitulo(f.email), qlTitulo(f.site).replace(/^https?:\/\//i, '').replace(/\/$/, '')].filter(Boolean);
  return (livre || itens.join('  |  ')).slice(0, 300);
}

/* ---------- pessoa jurídica: CNPJ, sede, tratamento (A/O) e um ou mais representantes legais (cliente.pj) ----------
   cliente.tipoPessoa = 'pj'; cliente.pj = { cnpj, end: {…sede}, genero: 'F'|'M', assinatura: 'conjunta'|'isolada', representantes: [{ cargo, nome, sexo, nacionalidade, estadoCivil, profissao, cpf, rg, rgOrgao, endereco? }] }
   O nome do cliente é a razão social. "Em conjunto" = os representantes escolhidos assinam todos juntos (ex.: presidente e vice-presidente); "isolada" = qualquer um, e a minuta usa só o primeiro, a menos que se escolha outro. */
var QL_CARGOS = ['Presidente', 'Vice-Presidente', 'Diretor', 'Diretor-Presidente', 'Sócio-Administrador', 'Administrador', 'Gerente', 'Procurador', 'Representante legal'];
function qlEhPJ(c){ return !!c && c.tipoPessoa === 'pj'; }
function qlRepFaltando(r){
  r = r || {}; var f = [];
  if (!qlTitulo(r.cargo)) f.push('cargo'); if (!qlTitulo(r.nome)) f.push('nome'); if (!qlSexo(r)) f.push('sexo');
  if (!qlTitulo(r.nacionalidade)) f.push('nacionalidade');
  if (!qlCpfValido(r.cpf)) f.push('CPF');
  return f;
}
/* idx: só confere os representantes escolhidos (sem idx, todos) */
function qlPJFaltando(c, idx){
  var p = (c && c.pj) || {}, f = [], e = p.end || {}, reps = p.representantes || [];
  if (!qlCnpjValido(p.cnpj)) f.push('CNPJ');
  if (!qlTitulo(e.logradouro) || !qlTitulo(e.cidade) || qlDigitos(e.cep).length !== 8) f.push('sede completa');
  if (!reps.length) f.push('representante legal');
  reps.forEach(function(r, i){ if (Array.isArray(idx) && idx.indexOf(i) < 0) return; var x = qlRepFaltando(r); if (x.length) f.push('representante ' + (i + 1) + (qlTitulo(r.nome) ? ' (' + qlPrimeiroNome(r.nome) + ')' : '') + ': ' + x.join(', ')); });
  return f;
}
function qlPJParaMinuta(c, idx){
  var p = (c && c.pj) || {}, reps = p.representantes || [];
  var sel = Array.isArray(idx) ? idx : (p.assinatura === 'isolada' ? [0] : reps.map(function(r, i){ return i; }));
  var rs = sel.filter(function(i){ return reps[i]; }).map(function(i){ return reps[i]; });
  var pessoa = { tipo: 'pj', nome: qlTitulo(c && c.nome), cnpj: qlCnpjMascara(p.cnpj), sede: qlEnderecoLinha(p.end || {}), sexo: p.genero === 'M' ? 'M' : 'F', conjunta: p.assinatura !== 'isolada' && rs.length > 1,
    representantes: rs.map(function(r){
      var o = { cargo: qlTitulo(r.cargo), nome: qlTitulo(r.nome), nacionalidade: qlTitulo(r.nacionalidade), estadoCivil: qlEstadoCivilTexto(r), profissao: qlTitulo(r.profissao), sexo: qlSexo(r), rg: qlRgTexto(r), cpf: qlCpfMascara(r.cpf) };
      if (qlTitulo(r.endereco)) o.endereco = qlTitulo(r.endereco); return o;
    }) };
  return { pessoa: pessoa, endereco: pessoa.sede, faltando: qlPJFaltando(c, Array.isArray(idx) ? idx : null) };
}
function qlRepLimpar(r){
  r = r || {}; var q = qlLimpar({ sexo: r.sexo, nacionalidade: r.nacionalidade, estadoCivil: r.estadoCivil, profissao: r.profissao, cpf: r.cpf, rg: r.rg, rgOrgao: r.rgOrgao });
  return { cargo: qlTitulo(r.cargo), nome: qlTitulo(r.nome), sexo: q.sexo, nacionalidade: q.nacionalidade, estadoCivil: q.estadoCivil, profissao: q.profissao, cpf: q.cpf, rg: q.rg, rgOrgao: q.rgOrgao, endereco: qlTitulo(r.endereco).slice(0, 300) };
}
function qlPJLimpar(p){
  p = p || {}; var e = qlLimpar(p.end || {});
  return { cnpj: qlDigitos(p.cnpj).length ? qlCnpjMascara(p.cnpj) : '', genero: p.genero === 'M' ? 'M' : 'F', assinatura: p.assinatura === 'isolada' ? 'isolada' : 'conjunta',
    end: { cep: e.cep, logradouro: e.logradouro, numero: e.numero, complemento: e.complemento, bairro: e.bairro, cidade: e.cidade, uf: e.uf },
    representantes: (p.representantes || []).map(qlRepLimpar).filter(function(r){ return r.nome || r.cargo || r.cpf || r.rg; }).slice(0, 8) };
}
