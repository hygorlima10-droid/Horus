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
  var q = (c && c.qual) || {}, f = [];
  if (!qlSexo(q)) f.push('sexo');
  if (!qlTitulo(q.nacionalidade)) f.push('nacionalidade');
  if (!qlEstadoCivilTexto(q)) f.push('estado civil');
  if (!qlTitulo(q.profissao)) f.push('profissão');
  if (!qlCpfValido(q.cpf)) f.push('CPF');
  if (!qlTitulo(q.rg)) f.push('RG');
  if (!qlTitulo(q.logradouro) || !qlTitulo(q.cidade) || qlDigitos(q.cep).length !== 8) f.push('endereço completo');
  return f;
}
/* o formato que o motor de minutas espera (docs/poc-minutas): { nome, nacionalidade, estadoCivil, profissao, sexo, rg, cpf } e o endereço em uma linha */
function qlParaMinuta(c){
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
