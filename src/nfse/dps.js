// (cópia de prototipo-nfse/dps.mjs para o Worker; o teste test/nfse-emissao.test.mjs confere que as duas dão o mesmo XML)
// Monta a DPS (Declaração de Prestação de Serviços) da NFS-e Nacional, leiaute 1.02. Parte pura: sem rede e sem certificado.
// Os dados de entrada têm o mesmo formato que o Horus já guarda (prestador, tomador, serviço, valor).
export const NS = 'http://www.sped.fazenda.gov.br/nfse';
export const COD_ADVOCACIA = '171401', MORRINHOS = '5213806';
export const CHAVE_OK = /^[0-9]{9}[0-9A-Z]{14}[0-9]{22}[0-9A-Z]{4}[0-9]$/;   // chave de acesso (50): confere com o XSD oficial
export const MOTIVOS_SUBST = ['01', '02', '03', '04', '05', '99'];   // 01 desenquadramento do Simples · 02 enquadramento · 03 inclusão e 04 exclusão retroativa de imunidade/isenção · 05 rejeição pelo tomador · 99 outros

const dig = (s) => String(s == null ? '' : s).replace(/\D/g, '');
const esc = (s) => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');   // CR vira LF e controles somem: o leitor de XML faria o mesmo e a assinatura deixaria de conferir
const dec2 = (n) => { const v = Math.round((Number(n) || 0) * 100) / 100; return v === 0 ? '0' : v.toFixed(2); };   // sempre 2 casas, com ponto
const tag = (nome, valor) => (valor === undefined || valor === null || valor === '' ? '' : `<${nome}>${esc(valor)}</${nome}>`);
const cortar = (s, n) => String(s == null ? '' : s).trim().slice(0, n);

/* Id da DPS: "DPS" + município emissor (7) + tipo de inscrição (1 = CPF, 2 = CNPJ) + inscrição (14) + série (5) + número (15) = 45 caracteres */
export function idDps({ cLocEmi, cnpj, serie, nDPS }) {
  const doc = dig(cnpj);
  const tipo = doc.length === 14 ? '2' : '1';
  return 'DPS' + String(cLocEmi).padStart(7, '0') + tipo + doc.padStart(14, '0') + String(serie).padStart(5, '0') + String(nDPS).padStart(15, '0');
}

/* data-hora com fuso fixo de Brasília (-03:00), como o leiaute exige */
export function dhBrasilia(d = new Date()) {
  const b = new Date(d.getTime() - 3 * 3600 * 1000), p = (n) => String(n).padStart(2, '0');
  return `${b.getUTCFullYear()}-${p(b.getUTCMonth() + 1)}-${p(b.getUTCDate())}T${p(b.getUTCHours())}:${p(b.getUTCMinutes())}:${p(b.getUTCSeconds())}-03:00`;
}

function enderecoNac(e, cMunPadrao) {
  const cep = dig(e.cep);
  return `<end><endNac><cMun>${esc(e.cMun || cMunPadrao)}</cMun><CEP>${cep}</CEP></endNac>` +
    tag('xLgr', cortar(e.logradouro, 255)) + tag('nro', cortar(e.numero || 'S/N', 60)) + tag('xCpl', cortar(e.complemento, 156)) + tag('xBairro', cortar(e.bairro, 60)) + '</end>';
}

/* entrada:
   ambiente: 1 produção | 2 produção restrita (testes)
   prestador: { cnpj, im?, nome, fone?, email?, endereco:{cep, logradouro, numero, bairro, cMun}, aliqSimples }
   tomador:   { doc (CPF ou CNPJ), nome, fone?, email?, endereco?:{...} }
   servico:   { descricao, valor, competencia: 'AAAA-MM-DD', cTribNac?, cLocPrestacao? }
   serie, nDPS, dhEmi?, verAplic? */
export function montarDps(x) {
  const p = x.prestador, t = x.tomador, sv = x.servico;
  const cLocEmi = p.endereco && p.endereco.cMun ? p.endereco.cMun : MORRINHOS;
  const serie = x.serie == null ? 1 : x.serie, nDPS = x.nDPS;
  const id = idDps({ cLocEmi, cnpj: p.cnpj, serie, nDPS });
  const tdoc = dig(t.doc);
  const tomaId = tdoc.length === 14 ? `<CNPJ>${tdoc}</CNPJ>` : (tdoc.length === 11 ? `<CPF>${tdoc}</CPF>` : '');
  const toma = tomaId ? `<toma>${tomaId}${tag('xNome', cortar(t.nome, 300))}${t.endereco && dig(t.endereco.cep) ? enderecoNac(t.endereco, cLocEmi) : ''}${tag('fone', dig(t.fone))}${tag('email', cortar(t.email, 80))}</toma>` : '';
  const aliq = p.aliqSimples == null || p.aliqSimples === '' ? '' : `<pTotTribSN>${dec2(p.aliqSimples)}</pTotTribSN>`;
  const xml =
    `<DPS xmlns="${NS}" versao="1.02"><infDPS Id="${id}">` +
    `<tpAmb>${x.ambiente || 2}</tpAmb><dhEmi>${x.dhEmi || dhBrasilia()}</dhEmi><verAplic>${esc(x.verAplic || 'Horus-proto-1')}</verAplic>` +
    `<serie>${serie}</serie><nDPS>${nDPS}</nDPS><dCompet>${esc(sv.competencia)}</dCompet><tpEmit>1</tpEmit><finNFSe>0</finNFSe><cLocEmi>${cLocEmi}</cLocEmi>` +
    /* substituição: a DPS nova aponta a nota antiga; o governo cancela a antiga sozinho (evento e105102) */
    (x.substituicao ? `<subst><chSubstda>${esc(x.substituicao.chave)}</chSubstda><cMotivo>${esc(x.substituicao.cMotivo)}</cMotivo>${tag('xMotivo', cortar(x.substituicao.xMotivo, 255))}</subst>` : '') +
    `<prest><CNPJ>${dig(p.cnpj)}</CNPJ>${tag('IM', cortar(p.im, 15))}` +
      /* quando o emitente é o próprio prestador (tpEmit 1) o governo recusa nome, endereço, fone e e-mail (E0121): ele usa o cadastro da Receita */
      `<regTrib><opSimpNac>3</opSimpNac><regApTribSN>1</regApTribSN><regEspTrib>0</regEspTrib></regTrib></prest>` +
    toma + `<indDest>0</indDest>` +
    `<serv><locPrest><cLocPrestacao>${sv.cLocPrestacao || cLocEmi}</cLocPrestacao></locPrest><cServ><cTribNac>${sv.cTribNac || COD_ADVOCACIA}</cTribNac>${tag('cTribMun', sv.cTribMun)}<xDescServ>${esc(cortar(sv.descricao, 2000))}</xDescServ></cServ></serv>` +
    `<valores><vServPrest><vServ>${dec2(sv.valor)}</vServ></vServPrest><trib><tribMun><tribISSQN>1</tribISSQN><tpRetISSQN>${x.retencao ? 2 : 1}</tpRetISSQN></tribMun><totTrib>${aliq || '<indTotTrib>0</indTotTrib>'}</totTrib></trib></valores>` +
    `</infDPS></DPS>`;
  return { xml, id };
}

/* conferência antes de gerar: devolve a lista do que falta ou está errado (texto simples) */
export function conferir(x) {
  const falta = [], p = x.prestador || {}, t = x.tomador || {}, s = x.servico || {};
  if (dig(p.cnpj).length !== 14) falta.push('CNPJ do prestador');
  if (p.aliqSimples == null || p.aliqSimples === '') falta.push('alíquota do Simples do prestador');
  if (![11, 14].includes(dig(t.doc).length)) falta.push('CPF ou CNPJ do tomador');
  if (!t.nome) falta.push('nome do tomador');
  if (!(Number(s.valor) > 0)) falta.push('valor do serviço');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.competencia || '')) falta.push('data de competência');
  if (!String(s.descricao || '').trim()) falta.push('descrição do serviço');
  if (!x.nDPS || !/^[1-9]\d{0,14}$/.test(String(x.nDPS))) falta.push('número da DPS');
  if (x.substituicao) {
    const u = x.substituicao;
    if (!CHAVE_OK.test(String(u.chave || ''))) falta.push('chave da nota que será substituída');
    if (!MOTIVOS_SUBST.includes(String(u.cMotivo))) falta.push('motivo da substituição');
    if (u.xMotivo && (String(u.xMotivo).trim().length < 15 || String(u.xMotivo).length > 255)) falta.push('explicação da substituição (de 15 a 255 letras)');
  }
  return falta;
}
