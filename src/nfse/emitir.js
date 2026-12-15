/* Emissão da NFS-e Nacional pelo Worker: monta a DPS, assina com o certificado do cofre, compacta (gzip + base64) e envia ao Sefin Nacional.
   A conversa com o governo exige o certificado também na CONEXÃO (mTLS): o Worker só consegue isso por um "binding" de certificado da Cloudflare (env.NFSE_CERT),
   criado uma vez com o atalho do Windows (ver docs/NFSE-COFRE.md). Sem ele, a emissão para antes de enviar e explica o que falta. */
import { montarDps, conferir } from './dps.js';
import { assinarDps, paraB64, deB64 } from './xmldsig.js';

export const URLS = {
  2: 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional/nfse',   // ambiente de testes (a nota não vale)
  1: 'https://sefin.nfse.gov.br/SefinNacional/nfse',                    // produção (a nota vale)
};
const DECL = '<?xml version="1.0" encoding="UTF-8"?>';

async function fluxo(tipo, entrada) {
  const s = new Response(entrada).body.pipeThrough(new (tipo === 'gz' ? CompressionStream : DecompressionStream)('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export const gzip = (u8) => fluxo('gz', u8);
export const gunzip = (u8) => fluxo('un', u8);

/* tira as mensagens de erro do governo, qualquer que seja o formato da resposta */
export function erosDoGoverno(texto) {
  const achados = [];
  const visitar = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(visitar); return; }
    const cod = o.codigo || o.Codigo || o.code, desc = o.descricao || o.Descricao || o.mensagem || o.Mensagem || o.message;
    if (cod || desc) achados.push({ codigo: String(cod || ''), descricao: String(desc || '').slice(0, 400) });
    Object.values(o).forEach((v) => { if (v && typeof v === 'object') visitar(v); });
  };
  try { visitar(JSON.parse(texto)); } catch (e) { /* não era JSON */ }
  const vistos = new Set();
  return achados.filter((a) => { const k = a.codigo + '|' + a.descricao; if (vistos.has(k)) return false; vistos.add(k); return true; });
}

/* dados: { prestador, tomador, servico, nDPS, serie?, retencao?, ambiente (1|2) }; cofre: { pkcs8, cert } (já aberto);
   enviar(url, init) → Response (o binding de certificado, ou um falso nos testes) */
export async function emitirNota({ dados, cofre, enviar, agora }) {
  const falta = conferir(dados);
  if (falta.length) return { ok: false, etapa: 'conferir', erros: [{ codigo: '', descricao: 'Falta ou está errado: ' + falta.join(', ') + '.' }] };
  const amb = Number(dados.ambiente) === 1 ? 1 : 2;
  const { xml, id } = montarDps({ ...dados, ambiente: amb, verAplic: 'Horus-1', dhEmi: agora });
  const assinado = DECL + await assinarDps(xml, deB64(cofre.pkcs8), cofre.cert);
  const corpo = JSON.stringify({ dpsXmlGZipB64: paraB64(await gzip(new TextEncoder().encode(assinado))) });
  let r, texto;
  try {
    r = await enviar(URLS[amb], { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: corpo });
    texto = await r.text();
  } catch (e) { return { ok: false, etapa: 'rede', idDps: id, erros: [{ codigo: '', descricao: 'Não consegui falar com o governo: ' + String(e.message || e).slice(0, 200) }] }; }
  let j = null; try { j = JSON.parse(texto); } catch (e) { /* segue com o texto */ }
  if (r.status >= 200 && r.status < 300 && j && (j.nfseXmlGZipB64 || j.chaveAcesso)) {
    let nfseXml = '';
    try { if (j.nfseXmlGZipB64) nfseXml = new TextDecoder().decode(await gunzip(deB64(j.nfseXmlGZipB64))); } catch (e) { /* a nota existe mesmo sem o XML legível */ }
    const chave = String(j.chaveAcesso || '').replace(/\D/g, '');
    return { ok: true, status: r.status, idDps: j.idDps || id, chave, nNFSe: (nfseXml.match(/<nNFSe>(\d+)<\/nNFSe>/) || [])[1] || '', nfseXml, dhProc: j.dataHoraProcessamento || '', ambiente: amb, dpsXml: assinado };
  }
  const erros = erosDoGoverno(texto);
  return { ok: false, etapa: 'governo', status: r.status, idDps: id, erros: erros.length ? erros : [{ codigo: '', descricao: 'O governo recusou (HTTP ' + r.status + ').' }], bruto: String(texto || '').slice(0, 1500) };
}
