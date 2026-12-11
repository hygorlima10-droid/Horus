/* Rodapé do papel timbrado, montado com os dados do cadastro do escritório (documento "firma" da coleção `escritorio`):
   "Av. Doutor Gumercindo Otero, Qd. I, Lt. 119, Centro, Morrinhos/GO, CEP: 75.650-079  |  (64) 3513-1414  |  contato@exemplo.com  |  exemplo.com.br"
   Se o escritório escrever o texto à mão (campo "rodape"), vale o texto dele. Sem nenhum dado, devolve '' e o papel timbrado usa a imagem original do rodapé.
   A mesma regra existe no navegador (qlRodapeTexto, cliente/qualificacao.js), para a prévia nas Configurações; um teste confere que as duas dão o mesmo texto. */
const t = (s) => String(s == null ? '' : s).trim().replace(/\s+/g, ' ');
const dig = (s) => String(s == null ? '' : s).replace(/\D/g, '');
const cep = (s) => { const d = dig(s).slice(0, 8); return d.length === 8 ? d.replace(/^(\d{2})(\d{3})(\d{3})$/, '$1.$2-$3') : ''; };

export function enderecoRodape(end) {
  end = end || {}; const p = [];
  if (t(end.logradouro)) p.push(t(end.logradouro));
  if (t(end.numero)) p.push(/^s\/?n/i.test(t(end.numero)) ? 's/n.º' : 'n.º ' + t(end.numero));
  if (t(end.complemento)) p.push(t(end.complemento));
  if (t(end.bairro)) p.push(t(end.bairro));
  const cid = t(end.cidade), uf = t(end.uf).toUpperCase();
  if (cid) p.push(cid + (uf ? '/' + uf : '')); else if (uf) p.push(uf);
  if (cep(end.cep)) p.push('CEP: ' + cep(end.cep));
  return p.join(', ');
}
export function itensRodape(firma) {
  firma = firma || {};
  const itens = [enderecoRodape(firma.end), t(firma.telefone), t(firma.email), t(firma.site).replace(/^https?:\/\//i, '').replace(/\/$/, '')];
  return itens.filter(Boolean);
}
export function textoRodape(firma) {
  const livre = t(firma && firma.rodape);
  return (livre || itensRodape(firma).join('  |  ')).slice(0, 300);
}
